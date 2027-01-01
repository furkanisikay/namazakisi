import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Logger } from '../../core/utils/Logger';
import { NamazVaktiHesaplayiciServisi } from './NamazVaktiHesaplayiciServisi';
import { LocalVakitBildirimServisi } from '../../data/local/LocalVakitBildirimServisi';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { vakitGirdiKarti } from '../../core/bildirim/bildirimKarti';
import { iosGorunusu } from './iosBildirimGorunusu';
import { VAKIT_BILDIRIM_ID_ONEKI, vakitBildirimPlaniOlustur } from '../../core/bildirim/vakitBildirimPlani';
import { davetSozu, ikiSatir } from '../../core/icerik/davetSozu';
import { VAKIT_BILDIRIM_ICERIKLERI, VakitBildirimTipi } from '../../core/data/VakitBildirimIcerikleri';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { vakitGirdiBasligi } from '../../core/otomasyon/anahtarKelimeler';
import { kartaSigar } from '../../core/icerik/kartSigma';
import { vakitBildirimKanalId, vakitIosSesi, type VakitBildirimSesleri } from '../../core/bildirim/vakitBildirimSesi';
import { sessizKanaliKur } from './sessizKanal';
import { vakitKanallariniHazirla } from './VakitKanalServisi';
import { siraliCalistirici } from '../../core/utils/siraliCalistirici';
import { hatirlatmaPlanKapisi, hatirlatmaPlanKaydiniSil } from './hatirlatmaPlanKapisi';
import type { TeslimSonucu } from './MuhafizTeslimcisi';
import { tazePlanliBildirimOkuyucu, type PlanliBildirimOkuyucu } from './planliBildirimOkuyucu';

export class VakitBildirimYoneticiServisi {
    private static instance: VakitBildirimYoneticiServisi;
    /** Her tur önce temizler; iki tur iç içe geçerse kapatılan vakit yeniden kurulabilir. */
    private readonly sirala = siraliCalistirici();

    private constructor() { }

    public static getInstance(): VakitBildirimYoneticiServisi {
        if (!VakitBildirimYoneticiServisi.instance) {
            VakitBildirimYoneticiServisi.instance = new VakitBildirimYoneticiServisi();
        }
        return VakitBildirimYoneticiServisi.instance;
    }

    /**
     * Tüm vakit bildirimlerini günceller ve planlar
     * Genellikle ayarlar değiştiğinde veya uygulama açıldığında çağrılır; 15 dk görevi de
     * tazeler (pencere yarında biter).
     *
     * @param koordinat Headless görev verir (orada hesaplayıcı yapılandırılmamıştır).
     */
    public bildirimleriGuncelle(
        koordinat?: { lat: number; lng: number },
        okuyucu: PlanliBildirimOkuyucu = tazePlanliBildirimOkuyucu
    ): Promise<void> {
        return this.sirala(() => this.planla(koordinat, okuyucu));
    }

    private async planla(
        verilenKoordinat: { lat: number; lng: number } | undefined,
        okuyucu: PlanliBildirimOkuyucu
    ): Promise<void> {
        Logger.info('VakitBildirim', 'Bildirimler güncelleniyor...');

        // 1. Mevcut ayarları al
        const ayarlar = await LocalVakitBildirimServisi.getAyarlar();

        // 2. Konum yapılandırmasını al
        const config = NamazVaktiHesaplayiciServisi.getInstance().getKonfig();
        const koordinat = verilenKoordinat ?? (config ? { lat: config.latitude, lng: config.longitude } : null);

        // 3. Plan SAF ureticiden (`core/bildirim/vakitBildirimPlani.ts`): bildirim
        // defteri (issue #298) ayni listeyi sayar. Pencere bugun + yarin.
        // Özel gün (issue #272): aralıktaki GÜN hiç planlanmaz. Eski plan 4. adımda
        // temizlenir; pencere bugün+yarın olduğu için aralığın son günü açılan
        // uygulama ertesi günün bildirimlerini zaten kurar.
        const ozelGundeMi = await ozelGunSuzgeciniOku();
        // Tek beyin: ikinci cihaz (tablet/iPad) ve ev ekranı modu hatırlatma kurmaz.
        const plan =
            koordinat && (await hatirlatmaKurulabilirMi())
                ? vakitBildirimPlaniOlustur(koordinat, ayarlar, new Date(), ozelGundeMi)
                : [];
        if (!koordinat) {
            Logger.warn('VakitBildirim', 'Namaz hesaplayıcı yapılandırılmamış (Konum yok), bildirim planlanamıyor.');
        }

        // 4. Önceki planlanmış vakit bildirimlerini temizle (kurulu plan aynıysa dokunma).
        const kayitliSesler = (await LocalVakitBildirimServisi.getSesler()) ?? {};
        // Bilekliğe yalnız hatırlatmalar: sessiz kanaldaki bildirimi bilekliklerin çoğu aktarmaz.
        const sessiz = Platform.OS === 'android' && (await LocalVakitBildirimServisi.getBileklikYalniz());
        const kapi = await hatirlatmaPlanKapisi({
            yuzey: 'vakitBildirim',
            plan: sessiz ? [plan, kayitliSesler, 'sessiz'] : [plan, kayitliSesler],
            kimlikBizimMi: (id) => id.startsWith(VAKIT_BILDIRIM_ID_ONEKI),
            okuyucu,
        });
        if (!kapi) return;
        await hatirlatmaPlanKaydiniSil('vakitBildirim');
        await this.mevcutBildirimleriTemizle(okuyucu);

        // Vakit başına ses: kanal hazırlığı (Android) / dosya doğrulaması (iPhone) planlamadan
        // ÖNCE, plan DOĞRULANMIŞ kayıtla kurulur. Ses seçilmemiş vakit taban `vakit_bildirim`
        // kanalında (iPhone'da `sound: true`) kalır.
        let sesler: VakitBildirimSesleri = {};
        try {
            sesler = await vakitKanallariniHazirla(kayitliSesler);
        } catch (e) {
            Logger.warn('VakitBildirim', 'Vakit sesleri hazırlanamadı; varsayılan ses kullanılacak', e);
        }
        if (sessiz) await sessizKanaliKur();
        for (const kayit of plan) {
            const sonuc = await this.tekBildirimPlanla(
                kayit.vakit,
                kayit.zaman,
                kayit.id,
                sessiz
                    ? BILDIRIM_SABITLERI.KANALLAR.SESSIZ_SORU
                    : vakitBildirimKanalId(sesler[kayit.vakit]?.bildirimSesi),
                // Android'de ses kanalın özelliğidir → `sound: true` birebir korunur.
                Platform.OS === 'ios' ? vakitIosSesi(sesler[kayit.vakit]) : null,
                kayit.govde
            );
            kapi.ekle(kayit.id, kayit.zaman, sonuc);
        }
        await kapi.yaz();

        Logger.info('VakitBildirim', 'Bildirim planlama tamamlandı.');
    }

    /**
     * Tek bir bildirim planlar
     */
    private async tekBildirimPlanla(
        vakit: VakitBildirimTipi,
        zaman: Date,
        bildirimId: string,
        kanalId: string = BILDIRIM_SABITLERI.KANALLAR.VAKIT_BILDIRIM,
        /** iPhone: seçilen sesin dosya adı; `null` = telefonun sesi (Android'de daima `null`). */
        iosSesi: string | null = null,
        /** Bayram, teşrik ya da teravih gününün metni; havuzdaki çağrının yerine geçer. */
        ozelGovde?: string
    ): Promise<TeslimSonucu> {
        const simdi = new Date();

        // Geçmiş zaman için planlama yapma
        if (zaman.getTime() <= simdi.getTime()) {
            return {};
        }

        // İçerik seç
        // Bildirime sığmayan meal seçilmez: ayet yarıda kesilmesin.
        // Dört günde bir ayet ya da hadis; öbür günler o günün sözü (yalnız Türkçe, yoksa hep havuz).
        const soz = ozelGovde || zaman.getDate() % 4 === 0 ? null : davetSozu(vakit, zaman);
        const icerikHavuzu = VAKIT_BILDIRIM_ICERIKLERI[vakit].filter((i) => kartaSigar(i.metin, i.kaynak));
        const icerik = icerikHavuzu[Math.floor(Math.random() * icerikHavuzu.length)];

        // Başlık SABİT önekli: Samsung Rutinler "Bildirim alındığında" koşulunun
        // anahtar kelimesi (issue #278) — metni yalnız `vakitGirdiBasligi`'nda değiştirin.
        const baslik = vakitGirdiBasligi(vakit);

        let govde = ozelGovde ?? (soz ? ikiSatir(soz) : icerik.metin);
        if (!ozelGovde && !soz && icerik.kaynak) {
            govde += `\n- ${icerik.kaynak}`;
        }

        try {
            await Notifications.scheduleNotificationAsync({
                identifier: bildirimId,
                content: {
                    ...(Platform.OS === 'ios'
                        ? iosGorunusu(baslik, govde, () => vakitGirdiKarti(vakit, zaman, soz))
                        : { title: baslik, body: govde }),
                    // Standart ses; iPhone'da seçilen ses dosyası (Android'de ses KANALIN özelliğidir).
                    sound: iosSesi ?? true,
                    data: {
                        tip: 'vakit_bildirim',
                        vakit: vakit,
                        ...(Platform.OS === 'android' ? { kart: vakitGirdiKarti(vakit, zaman, soz) } : {}),
                    },
                    categoryIdentifier: BILDIRIM_SABITLERI.KANALLAR.VAKIT_BILDIRIM,
                    // Not: Category identifier genellikle aksiyonlar içindir,
                    // channelId Android kanalı içindir. Expo SDK'da Android kanalı
                    // "channelId" opsiyonu ile belirtilir mi?
                    // Evet, 'channelId' notification request input'ta olmayabilir ama
                    // channel management 'setNotificationChannelAsync' ile yapildi.
                    // NotificationContentInput'ta 'color' vs var ama channelId yok?
                    // Expo documentation check: channelId is set in NotificationContentInput (Android only)??
                    // Hayır, Expo'da channelId scheduleNotificationAsync'te değil,
                    // setNotificationChannelAsync ile oluşturulur ve
                    // Android'de notification gönderilirken priority/channel uyumu önemlidir.
                    // Fakat spesifik bir kanala göndermek için content içinde channelId belirtmek gerekebilir
                    // ya da channel'ın id'sini kullanmak gerekir.
                    // Tip tanımlarında 'channelId' yoksa 'data' veya 'categoryIdentifier' karıştırılmamalı.
                    // Expo Notifications docs: "On Android, notifications are sent to a notification channel."
                    // Eğer 'channelId' belirtmezsek default kanala gider.
                    // Ancak type tanımında channelId var mı kontrol etmeliyim.
                    // (Bu ortamda type check yok ama standart Expo SDK'da var)
                    // Genellikle 'channelId' key'i content içinde olmalı.
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: zaman,
                    // Seçilen ses kanalın özelliğidir (`vakit_bildirim_<hash8>`); ses
                    // seçilmemişse taban kanal — bugünkü davranış birebir.
                    channelId: kanalId,
                },
            });
            Logger.info('VakitBildirim', `Planlandı: ${baslik} @ ${zaman.toLocaleTimeString()}`);
            return { bildirim: true };
        } catch (e) {
            Logger.error('VakitBildirim', `Planlama hatası (${vakit}):`, e);
            return { hata: true };
        }
    }

    /**
     * Vakit bildirimlerini temizler
     */
    private async mevcutBildirimleriTemizle(okuyucu: PlanliBildirimOkuyucu): Promise<void> {
        const tumBildirimler = await okuyucu.oku();
        const silinecekler = tumBildirimler.filter(b =>
            b.identifier.startsWith(VAKIT_BILDIRIM_ID_ONEKI)
        );

        for (const bildirim of silinecekler) {
            await Notifications.cancelScheduledNotificationAsync(bildirim.identifier);
        }
        if (silinecekler.length > 0) {
            Logger.info('VakitBildirim', `${silinecekler.length} adet eski bildirim temizlendi.`);
        }
    }
}
