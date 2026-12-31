/**
 * Arka Plan Muhafiz Servisi
 * Uygulama kapali/arkaplanda olsa bile calisacak zamanlanmis bildirimler olusturur
 * 
 * Bu servis setInterval yerine Expo Notifications'in zamanlanmis bildirim
 * ozelligini kullanarak sistem seviyesinde bildirim gonderir.
 */

import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import * as Notifications from 'expo-notifications';
import { bugunuAl, dunuAl, gunEkle } from '../../core/utils/TarihYardimcisi';
import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../../core/vakit/aktifHesap';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Depolama } from '../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI, BILDIRIM_SABITLERI, UYGULAMA } from '../../core/constants/UygulamaSabitleri';
import { Logger } from '../../core/utils/Logger';
import type { VakitAdi } from '../../core/types';
import { kilinanVakitleriAl } from '../../data/local/LocalNamazServisi';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { basligiOlustur, type MuhafizSeviye } from '../../core/utils/muhafizMetinYardimcisi';
import { muhafizGovdesiSec } from '../../core/muhafiz/muhafizGovdesi';
import type { MuhafizMatrisi } from '../../core/muhafiz/matrisTipleri';
import { VARSAYILAN_PENCERE_YONU, type PencereYonu } from '../../core/muhafiz/pencereTipleri';
import {
    muhafizVakitleriniHesapla,
    yarininImsagiPlanlanirMi,
    butceArtigiMi,
    onceBilekOlcuDk,
    planlanacakMuhafizVakitleri,
    vakitTeslimAdaylari,
} from '../../core/muhafiz/muhafizTeslimPlani';
import { muhafizTeslimcisiniAl, type MuhafizTeslimcisi, type VakitZamani } from './MuhafizTeslimcisi';
import {
    MUHAFIZ_PLAN_KAYDI_SURUMU,
    muhafizPlanKaydiniCoz,
    muhafizPlaniAtlanabilirMi,
    muhafizPlanParmakIzi,
    type MuhafizPlanKaydi,
    type ParmakIziVakti,
    type PlanKaydiOgesi,
} from '../../core/muhafiz/planParmakIzi';
import { eskiErtelemeKimligiMi, muhafizPlanKimligiMi } from '../../core/muhafiz/planKimligi';
import { muhafizPlaniDegistiBildir } from './muhafizPlaniGozlemcisi';
import { siraliCalistirici } from '../../core/utils/siraliCalistirici';
import { bildirimleriTopluIptalEt } from './planliBildirimOkuyucu';
import { bildirimKategorileriniKaydet } from './bildirimKategorileri';
import { LocalSaatAyarlariServisi } from '../../data/local/LocalSaatAyarlariServisi';
import type { SaatTeslimBaglami } from '../../core/saat/saatAyarlari';
import type { GeceSessizligi } from '../../core/muhafiz/geceSessizligi';
import { geceSessizliginiOku } from '../../data/local/LocalGeceSessizligiOkuyucu';
import type { Yoklama } from '../../core/muhafiz/yoklama';
import { yoklamaAnahtari } from '../../core/koc/yoklama';
import { yoklamaMetni } from '../../core/koc/oneriMetni';
import { yoklamalariOku } from '../../data/local/LocalYoklamaOkuyucu';
import { kibleKapanisiniOku } from '../../data/local/LocalKibleKapanisi';
import { kibleSonrasiSuruyorMu } from '../../core/muhafiz/kibleSonrasi';
import { metin } from '../../core/dil/aktifDil';
import { sessizKanaliKur } from './sessizKanal';
import { geceCapasiBasligi, geceCapasiGovdesi } from '../../core/utils/muhafizMetinYardimcisi';

/** Muhafiz turunun SAHIPLENDIGI bekleyen kimlik: plan + eski `_ertele` artiklari (goc). */
const muhafizSahipliKimlikMi = (id: string): boolean => muhafizPlanKimligiMi(id) || eskiErtelemeKimligiMi(id);

/**
 * Muhafiz ayarlari arayuzu
 *
 * Faz 3: global `esikler`/`sikliklar` yerine vakit x seviye MATRISI okunur.
 * Cagiran taraf matrisi `muhafizMatrisiniCoz(state.muhafiz)` ile uretir
 * (matris yoksa/bozuksa eski alanlardan turetilir).
 */
export interface ArkaplanMuhafizAyarlari {
    aktif: boolean;
    koordinatlar: {
        lat: number;
        lng: number;
    };
    /** Her vaktin kendi 4 seviyesi (esik/siklik/mod/ses/anons) */
    matris: MuhafizMatrisi;
}

/**
 * Arka plan muhafiz servisini yoneten sinif
 * Singleton pattern kullanir
 */
export class ArkaplanMuhafizServisi {
    private static instance: ArkaplanMuhafizServisi;
    private ayarlar: ArkaplanMuhafizAyarlari | null = null;
    /** Bu turun plan kaydı (D-02) — teslim sonuçları buraya toplanır; kayıt desteği yoksa null. */
    private turKaydi: { parmakIzi: string; eksik: boolean; ogeler: PlanKaydiOgesi[] } | null = null;
    /** Bildirim kategorileri bu süreçte kaydedildi mi (L7 — düğmesiz bildirim olmasın). */
    private kategorilerKayitli = false;
    /** Bu turun saat iş bölümü ayarı (saat W3) — üreticiye geçer (defterle parite). */
    private saatAyarlari: SaatTeslimBaglami | undefined;
    /**
     * Bu turun gece sessizliği (diskten; ham okuyan tüketiciler alanı ayrıca geçmek
     * zorunda kalmasın). Defter aynı alanı store'dan geçer → parite.
     */
    private geceSessizligi: GeceSessizligi | undefined;
    /** Kıble ekranı son 10 dk içinde kapandıysa kapanış anı (`kibleSonrasi.ts`). */
    private kibleKapanisiMs: number | null = null;
    /** Bu turun yoklama anları (`yoklama.ts`). */
    private yoklamalar: Record<string, Yoklama> = {};
    /** Turlar sıraya girer: her tur önceki kurulumu siler, ortak tur alanlarını yazar. */
    private readonly sirala = siraliCalistirici();
    private bekleyenTur = 0;

    private constructor() { }

    /**
     * Singleton instance'i dondur
     */
    public static getInstance(): ArkaplanMuhafizServisi {
        if (!ArkaplanMuhafizServisi.instance) {
            ArkaplanMuhafizServisi.instance = new ArkaplanMuhafizServisi();
        }
        return ArkaplanMuhafizServisi.instance;
    }

    /**
     * Servisi yapilandir ve bildirimleri planla
     * @param ayarlar Muhafiz ayarlari
     * @param secenekler.degismediyseAtla YALNIZ 15 dk arka plan görevi geçer (D-02): girdiler
     *   ve cihazdaki kurulum son TAM kurulumla aynıysa sil-kur yapılmaz. Ön plan, ekran,
     *   kılınmışlık ve konum yolları her zaman tam kurar (ve kaydı tazeler).
     */
    public async yapilandirVePlanla(
        ayarlar: ArkaplanMuhafizAyarlari,
        secenekler: { degismediyseAtla?: boolean } = {}
    ): Promise<void> {
        await this.siradakiTur(() => this.turuCalistir(ayarlar, secenekler));
    }

    private async siradakiTur(tur: () => Promise<void>): Promise<void> {
        this.bekleyenTur++;
        try {
            await this.sirala(tur);
        } finally {
            this.bekleyenTur--;
        }
    }

    private async turuCalistir(
        ayarlar: ArkaplanMuhafizAyarlari,
        secenekler: { degismediyseAtla?: boolean } = {}
    ): Promise<void> {
        try {
            await this.planla(ayarlar, secenekler.degismediyseAtla === true);
        } finally {
            // Saat (Wear OS) hazir plani tasir → plan degisince o da tazelenir.
            // `hazirla` ile DOGRULANMIS matris gecer (kimlik paritesi).
            const son = this.ayarlar ?? ayarlar;
            const dinleyiciHatasi = muhafizPlaniDegistiBildir({ aktif: son.aktif, matris: son.matris });
            if (dinleyiciHatasi) {
                Logger.warn('ArkaplanMuhafiz', 'Plan dinleyicisi hata verdi', dinleyiciHatasi);
            }
            // Tur sonu isi (iOS: anons klibi GC). HER cikis yolunda calismali —
            // muhafiz kapaliyken ya da hic vakit kalmamisken de; aksi halde
            // kapatilan muhafizin klipleri cihazda sonsuza kadar kalirdi.
            try {
                await muhafizTeslimcisiniAl().tamamla?.();
            } catch (error) {
                Logger.error('ArkaplanMuhafiz', 'Teslimci tur sonu isi basarisiz', error);
            }
        }
    }

    /**
     * Son ayarlarla yeniden planlar (ayar degismeden TESLIM yetenegi degistiginde —
     * ör. iOS'ta AlarmKit izni verildi, issue #74). Hic yapilandirilmadiysa no-op:
     * acilis zinciri zaten planlayacak.
     */
    public async yenidenPlanla(): Promise<void> {
        // Ayar SIRASI GELİNCE okunur: önündeki tur muhafızı kapattıysa geri açılmasın.
        await this.siradakiTur(async () => {
            if (this.ayarlar) await this.turuCalistir(this.ayarlar);
        });
    }

    private async planla(ayarlar: ArkaplanMuhafizAyarlari, degismediyseAtla: boolean): Promise<void> {
        this.ayarlar = ayarlar;
        this.turKaydi = null;
        const teslimci = muhafizTeslimcisiniAl();

        Logger.info('ArkaplanMuhafiz', `Muhafiz yapilandiriliyor (aktif: ${ayarlar.aktif})`);

        // Ayarlar aktif degilse sadece temizle ve cik. Kanal COP TOPLAMA burada da
        // calisir (matris verilmeden): muhafiz kapatildiginda kullanicinin ozel sesli
        // kanallari aksi halde bildirim ayarlarinda sonsuza kadar oksuz kalirdi.
        if (!ayarlar.aktif || !(await hatirlatmaKurulabilirMi())) {
            await this.planKaydiniSil();
            await this.tumMuhafizBildirimleriniTemizle();
            await teslimci.hazirla();
            Logger.info('ArkaplanMuhafiz', 'Muhafiz devre disi, bildirimler temizlendi');
            return;
        }

        // Plan girdileri (saf üreticinin TÜM girdileri) TEMİZLİKTEN ÖNCE okunur: "atla" kapısı
        // (D-02) aynı değerlerden parmak izi çıkarır ve tam kurulum da AYNI değerlerle planlar.
        const simdi = new Date();
        // Yarının imsağı da (issue #74 M2): akşam kurulan plan sabahı da kapsasın — OEM
        // 15 dk görevini öldürse (Android) ya da background fetch hiç koşmasa (iOS) da
        // sabah uyarısı kurulu olsun. iOS'ta BÜTÇE ARTIĞI olarak (bkz. `yarininImsagiKipi`).
        const vakitler = muhafizVakitleriniHesapla(ayarlar.koordinatlar, simdi, {
            yarininImsagi: yarininImsagiPlanlanirMi(teslimci.ad),
        });
        // Kilinmis vakitleri al (bugun VE dun icin - gece yarisi gecisleri)
        const kilinanVakitlerMap: Record<string, VakitAdi[]> = {
            [bugunuAl()]: await kilinanVakitleriAl(bugunuAl()),
            [dunuAl()]: await kilinanVakitleriAl(dunuAl()),
        };
        // OZEL GUN (issue #272): aralik aktifken o gunun vakitleri icin ne
        // bildirim ne TTS anons alarmi kurulur. Eski plan asagida temizlenir;
        // aralik bitince ilk tur (acilis / 15 dk gorevi) planlamayi
        // kendiliginden geri getirir. Kapi VAKTIN GUNUNE bakar (gece yarisindan
        // sonraki yatsi DUNE aittir). Bes tuketici de bu fonksiyondan gectigi
        // icin kapi burada TEK yerde durur.
        const ozelGundeMi = await ozelGunSuzgeciniOku();
        // Saat iş bölümü (saat W3): sabah uyandırması saatteyse telefonda yedek, anons
        // "yalnız saatte" ise telefon TTS planlamaz. Okuyucu asla fırlatmaz.
        this.saatAyarlari = await LocalSaatAyarlariServisi.teslimBaglaminiOku();
        this.geceSessizligi = await geceSessizliginiOku();
        const kapanis = await kibleKapanisiniOku();
        this.kibleKapanisiMs = kibleSonrasiSuruyorMu(kapanis, simdi.getTime()) ? kapanis : null;
        this.yoklamalar = await yoklamalariOku(ayarlar.koordinatlar, vakitler);

        // PLAN PARMAK İZİ (D-02). Yalnız teslim bağlamını bildiren teslimcide (Android):
        // iOS'ta bütçe öteki tüketicilerin bekleyenlerine bağlıdır, kapı açılmaz.
        let hazirListe: Notifications.NotificationRequest[] | undefined;
        if (teslimci.planBaglamiImzasi) {
            const parmakIzi = await this.parmakIziHesapla(teslimci, ayarlar, vakitler, kilinanVakitlerMap, ozelGundeMi);
            if (degismediyseAtla) {
                const atlandi = await this.atlanabilirseAtla(teslimci, ayarlar, parmakIzi);
                if (atlandi === true) return;
                hazirListe = atlandi || undefined;
            }
            // Tam kurulumun BAŞINDA kayıt silinir: yarıda ölen süreç "plan tamam" diyen
            // bayat bir kayıt bırakmasın.
            await this.planKaydiniSil();
            this.turKaydi = { parmakIzi, eksik: false, ogeler: [] };
        }

        // Once tum eski muhafiz bildirimlerini temizle (kapının okuduğu liste paylaşılır).
        await this.tumMuhafizBildirimleriniTemizle(hazirListe);

        // Kategoriler (eylem dugmeleri) PLANLAMADAN ONCE garanti: guncelleme sonrasi
        // yeni/degisen kategori ancak kayit kosunca vardir ve dinleyici
        // kurulumu (index.ts dinamik import) bu turla YARISIR. Kayitsiz kategoriyle
        // gosterilen bildirim dugmesiz cikar. Surec basina bir kez; basarisizsa
        // sonraki turda yeniden denenir. Planlamayi ASLA dusurmez.
        await this.kategorileriGarantile();

        // Kanal id'leri artik SESIN fonksiyonu (bkz. core/muhafiz/sesKimligi.ts) →
        // planlamadan ONCE gerekli kanallar olusturulmali; var olmayan bir kanala
        // gonderilen bildirim Android 8+'ta hic gosterilmez. Ayni cagri oksuz
        // kalmis eski kanallari da toplar.
        //
        // DONEN MATRIS KULLANILIR: `hazirla` cozulemeyen `content://` seslerini
        // (baska cihazdan gelen yedek, silinmis dosya) varsayilana dusurur. Planlama
        // ham matrisle yapilirsa kanal id'si olusturulan kanalla ayrisir ve bildirim
        // VAR OLMAYAN kanala gider = hic gosterilmez.
        this.ayarlar = {
            ...ayarlar,
            matris:
                (await teslimci.hazirla(ayarlar.matris)) ?? ayarlar.matris,
        };

        // Vakitler + eleme + uyari uretimi SAF plan ureticisinde
        // (`core/muhafiz/muhafizTeslimPlani.ts`). Bildirim defteri (issue #298)
        // AYNI fonksiyonu kuru calistirir; burada ayri bir mantik YAZILMAZ,
        // yoksa rehber ekrani ile cihazdaki plan ayrisir.
        const planGirdisi = {
            matris: this.ayarlar.matris,
            vakitler,
            simdi,
            kilindiMi: (tarih: string, vakit: VakitAdi) => (kilinanVakitlerMap[tarih] || []).includes(vakit),
            ozelGundeMi,
            // Yatsı çapası: listedeki yatsı penceresi ETKİN çıkışla gelir (defterle aynı).
            geceSessizligi: this.geceSessizligi,
        };
        const gelecekVakitler = planlanacakMuhafizVakitleri(planGirdisi);

        if (gelecekVakitler.length === 0) {
            Logger.info('ArkaplanMuhafiz', 'Gelecek veya kilinmamis vakit bulunamadi');
            await this.planKaydiniYaz(teslimci);
            return;
        }

        for (const vakit of gelecekVakitler) {
            await this.vakitIcinBildirimPlanla(vakit);
        }

        Logger.info('ArkaplanMuhafiz', `Toplam ${gelecekVakitler.length} vakit icin bildirimler planlandi`);
        await this.planKaydiniYaz(teslimci);
    }

    // ============================================================
    // PLAN KAYDI / "ATLA" KAPISI (denetim D-02)
    // ============================================================

    private async parmakIziHesapla(
        teslimci: MuhafizTeslimcisi,
        ayarlar: ArkaplanMuhafizAyarlari,
        vakitler: readonly ParmakIziVakti[],
        kilinanlar: Record<string, VakitAdi[]>,
        ozelGundeMi: (tarih: string) => boolean
    ): Promise<string> {
        const ozelGunler: Record<string, boolean> = {};
        for (const v of vakitler) ozelGunler[v.tarih] = ozelGundeMi(v.tarih);
        let teslimBaglami: string;
        try {
            teslimBaglami = (await teslimci.planBaglamiImzasi?.()) ?? '';
        } catch {
            // Okunamayan bağlam kendine özgü bir değer olur → önceki kayıtla eşleşmez (kur).
            teslimBaglami = `okunamadi:${Date.now()}`;
        }
        return muhafizPlanParmakIzi({
            surum: UYGULAMA.VERSIYON,
            platform: teslimci.ad,
            aktif: ayarlar.aktif,
            matris: ayarlar.matris,
            vakitler,
            kilinanlar,
            ozelGunler,
            saatAyarlari: this.saatAyarlari,
            geceSessizligi: this.geceSessizligi,
            kibleKapanisiMs: this.kibleKapanisiMs,
            yoklamalar: this.yoklamalar,
            teslimBaglami,
        });
    }

    /**
     * Kapı: atlanırsa `true` (servis durumu son kurulumun doğrulanmış matrisiyle kurulur);
     * atlanmazsa kapının okuduğu bekleyen liste (temizlik onu yeniden kullanır) ya da
     * okunamadıysa `false`. ASLA fırlatmaz — şüphede kurulum yapılır.
     */
    private async atlanabilirseAtla(
        teslimci: MuhafizTeslimcisi,
        ayarlar: ArkaplanMuhafizAyarlari,
        parmakIzi: string
    ): Promise<true | Notifications.NotificationRequest[] | false> {
        let liste: Notifications.NotificationRequest[];
        let kayit: MuhafizPlanKaydi | null;
        let sayilar: { anons: number | null; alarm: number | null };
        try {
            [kayit, liste, sayilar] = await Promise.all([
                AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_PLAN_KAYDI).then(muhafizPlanKaydiniCoz),
                Notifications.getAllScheduledNotificationsAsync(),
                teslimci.kurulumSayilari?.() ?? Promise.resolve({ anons: null, alarm: null }),
            ]);
        } catch (error) {
            Logger.warn('ArkaplanMuhafiz', 'Plan kapisi okunamadi; tam kurulum yapiliyor', error);
            return false;
        }
        const karar = muhafizPlaniAtlanabilirMi({
            kayit,
            parmakIzi,
            simdiMs: Date.now(),
            kuruluKimlikler: liste.map((b) => b.identifier).filter(muhafizSahipliKimlikMi),
            bekleyenAnonsSayisi: sayilar.anons,
            bekleyenAlarmSayisi: sayilar.alarm,
        });
        if (!karar.atla || !kayit) {
            Logger.info('ArkaplanMuhafiz', `Plan yeniden kuruluyor (${karar.neden})`);
            return liste;
        }
        this.ayarlar = { ...ayarlar, matris: (kayit.dogrulanmisMatris as MuhafizMatrisi | undefined) ?? ayarlar.matris };
        Logger.info('ArkaplanMuhafiz', 'Plan girdileri ve kurulum degismedi; yeniden kurulum atlandi');
        return true;
    }

    private async planKaydiniSil(): Promise<void> {
        try {
            await AsyncStorage.removeItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_PLAN_KAYDI);
        } catch {
            // Silinemezse bile parmak izi bir sonraki turu yine korur.
        }
    }

    private async planKaydiniYaz(teslimci: MuhafizTeslimcisi): Promise<void> {
        const tur = this.turKaydi;
        this.turKaydi = null;
        if (!tur || !this.ayarlar) return;
        const kayit: MuhafizPlanKaydi = {
            s: MUHAFIZ_PLAN_KAYDI_SURUMU,
            parmakIzi: tur.parmakIzi,
            kurulumMs: Date.now(),
            eksik: tur.eksik,
            butceDoldu: teslimci.butceDolduMu?.() ?? true,
            ogeler: tur.ogeler,
            dogrulanmisMatris: this.ayarlar.matris,
        };
        try {
            await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_PLAN_KAYDI, JSON.stringify(kayit));
        } catch (error) {
            Logger.warn('ArkaplanMuhafiz', 'Plan kaydi yazilamadi', error);
        }
    }

    private async kategorileriGarantile(): Promise<void> {
        if (this.kategorilerKayitli) return;
        try {
            await bildirimKategorileriniKaydet();
            this.kategorilerKayitli = true;
        } catch (error) {
            Logger.warn('ArkaplanMuhafiz', 'Bildirim kategorileri kaydedilemedi', error);
        }
    }

    /**
     * Belirli bir vakit icin uyarilari teslimciye aktar.
     *
     * Hangi dakikada hangi adimin konusacagi SAF `vakitTeslimAdaylari`'ndan gelir
     * (motor: `vakitUyariPlaniOlustur`); burada yalniz METIN uretilir (rastgele
     * govde secimi) ve teslimci cagrilir.
     */
    private async vakitIcinBildirimPlanla(vakit: VakitZamani): Promise<void> {
        if (!this.ayarlar) return;

        const adaylar = vakitTeslimAdaylari(
            this.ayarlar.matris,
            vakit,
            new Date(),
            this.saatAyarlari,
            this.geceSessizligi,
            this.kibleKapanisiMs,
            this.yoklamalar[yoklamaAnahtari(vakit)]
        );
        if (adaylar.some((a) => a.sessiz)) await sessizKanaliKur();
        for (const aday of adaylar) {
            const { uyari, yon } = aday;
            const seviye = uyari.seviye as MuhafizSeviye;
            // METIN `olcuDk` ile uretilir (`kalanDk` ZAMANLAMA alanidir): giris
            // yonunde ikisi farklidir ve kalanDk verilirse basligi "YATSI ·
            // 655 dk · VAKİT ÇIKIYOR" gibi ters bir cumle olur.
            // Gece sessizliği çapası: vakit çıkmıyor, sessizlik başlıyor → çapa dili (tek kaynak).
            const yoklama = aday.alisilan && yoklamaMetni(vakit, aday.zaman, aday.alisilan);
            const baslik = yoklama
                ? yoklama.baslik
                : vakit.geceCapasi
                ? geceCapasiBasligi(vakit.vakit)
                : basligiOlustur(vakit.vakit, seviye, uyari.olcuDk, yon);
            const mesaj = yoklama
                ? yoklama.govde
                : aday.sessiz
                ? metin().muhafiz.govde.s4
                : vakit.geceCapasi
                ? geceCapasiGovdesi(uyari.kalanDk)
                : this.bildirimMesajiOlustur(vakit.vakit, seviye, yon, uyari.olcuDk);

            // TESLIM platforma gore ayrisir (Android: kanal + TTS alarmi,
            // iOS: kesinti seviyesi + paket sesi). Id paylasilan yardimcidan gelir
            // (`muhafizBildirimIdOlustur`) — on plan ayni anonsu ayni id ile
            // yeniden planlar; format sapmasi cift konusma uretir.
            const gecOlcuDk = onceBilekOlcuDk(aday, this.saatAyarlari);
            const sonuc = await muhafizTeslimcisiniAl().uyariPlanla({
                id: aday.id,
                baslik,
                mesaj,
                zaman: aday.zaman,
                uyari,
                vakit: vakit.vakit,
                muhafizVakti: aday.muhafizVakti,
                tarih: vakit.tarih,
                yon,
                cikis: vakit.cikis,
                ...(aday.sessiz ? { sessiz: true as const } : {}),
                giris: vakit.giris,
                ...(aday.erken
                    ? { erken: { zaman: aday.erken.zaman, baslik: basligiOlustur(vakit.vakit, seviye, aday.erken.olcuDk, yon), mesaj } }
                    : {}),
                ...(gecOlcuDk !== null
                    ? { gec: { olcuDk: gecOlcuDk, baslik: basligiOlustur(vakit.vakit, seviye, gecOlcuDk, yon) } }
                    : {}),
                ...(butceArtigiMi(vakit, muhafizTeslimcisiniAl().ad) ? { butceArtigi: true as const } : {}),
            });
            if (this.turKaydi) {
                // Sonuç bildirmeyen teslim (eski/el yapımı teslimci) ya da hata → kayıt güvenilmez.
                if (!sonuc || sonuc.hata) this.turKaydi.eksik = true;
                this.turKaydi.ogeler.push({
                    id: aday.id,
                    zamanMs: aday.zaman.getTime(),
                    ...(sonuc?.bildirim ? { bildirim: true as const } : {}),
                    ...(sonuc?.anons ? { anons: true as const } : {}),
                    ...(sonuc?.alarm ? { alarm: true as const } : {}),
                });
            }
        }

        Logger.info('ArkaplanMuhafiz', `${vakit.vakit} (${vakit.tarih}) icin ${adaylar.length} bildirim planlandi`);
    }

    /**
     * Bildirim govdesi.
     * Vakit adi ve kalan sure ALMAZ -> ikisi de baslikta (bkz. basligiOlustur).
     *
     * Govde mucadele havuzundan gelir; havuz VAKTE gore filtrelenir (vakte ozgu
     * nass yanlis vakitte cikmasin). Havuzda o (vakit, seviye) icin hicbir sey
     * yoksa yedek metne duser -> govde asla bos kalmaz.
     * Nass ise kunye de eklenir (icerikMetniOlustur).
     *
     * GIRIS YONUNDE MUCADELE HAVUZU KULLANILMAZ: o havuz vaktin SONUNA kuruludur
     * ("Vakit daralmaya basladi", "Son dakikalar") ve vakte ozgu nass tasir —
     * vakit yeni girmisken yanlis hedeftir (AGENTS.md: terk etme ≠ geciktirme).
     * Yerine notr `GIRIS_ICERIK_HAVUZU` kullanilir.
     */
    private bildirimMesajiOlustur(
        vakit: VakitAdi,
        seviye: MuhafizSeviye,
        yon: PencereYonu = VARSAYILAN_PENCERE_YONU,
        olcuDk?: number
    ): string {
        // Secim `core/muhafiz/muhafizGovdesi.ts`'te (saat yuku ayni secimi
        // deterministik oranla tekrarlar). Telefonda rastgelelik Math.random.
        // `olcuDk`: metin = (ton, olcu) kurali (issue #274).
        return muhafizGovdesiSec(vakit, seviye, yon, Math.random, olcuDk);
    }

    /**
     * Belirli bir vakit icin tum bildirimleri iptal et
     * (Namaz kilindigi zaman cagirilir)
     *
     * @param tarih Isaretlenen NAMAZ GUNU (YYYY-MM-DD; ana ekranda gosterilen gun,
     *   bildirim yolunda kimlikteki gun). VERILMELI: verilmezse tarih `new Date()`'ten
     *   tahmin edilir ve gecmis bir gunu isaretlemek BUGUNUN kilinmisligini yazar —
     *   bugunun muhafizi, saat plani ve gun sonu hatirlatmasi o vakti "kilinmis" sanir
     *   (yasanmis hata). Gece yarisindan sonra yatsi icin cagiran zaten DUNU verir.
     *   Iptal kumesi `[tarih, tarih-1]`: tarih bugunse eskisiyle birebir; gecmis bir
     *   gunde bugunun planli uyarilarina DOKUNMAZ.
     */
    public async vakitBildirimleriniIptalEt(vakit: VakitAdi, tarih?: string): Promise<void> {
        // Tarih yoksa hem bugun hem de dun icin iptal et (gece yarisi gecisleri icin)
        const tarihler = tarih ? [tarih, gunEkle(tarih, -1)] : [bugunuAl(), dunuAl()];

        // ÖNCE kayıt: bundan sonra başlayan tur bu vakti hiç kurmaz. Verilen namaz günü, yoksa tahmin.
        await this.kilinanVaktiKaydetTarihli(vakit, tarih ?? this.vakitIcinDogruTarihiAl(vakit, new Date()));

        await this.vaktinPlaniniSil(vakit, tarihler);
        // Kaydı eski hâliyle okumuş bir tur sürüyorsa sildiğimizi yeniden kurar → ardından bir kez daha.
        if (this.bekleyenTur > 0) await this.sirala(() => this.vaktinPlaniniSil(vakit, tarihler));
    }

    private async vaktinPlaniniSil(vakit: VakitAdi, tarihler: string[]): Promise<void> {
        // Gerçek alarmlar (issue #74) expo listesinde yoktur (alarm o tetiğin bildiriminin
        // YERİNE geçer) → önekle native kayıttan iptal edilir.
        for (const tarih of tarihler) {
            muhafizTeslimcisiniAl().vakitYanKanallariniIptalEt?.(
                `${BILDIRIM_SABITLERI.ONEKLEME.MUHAFIZ}${tarih}${BILDIRIM_SABITLERI.ONEKLEME.VAKIT}${vakit}`
            );
        }

        // Tum dakika ID'lerini de kapsayacak sekilde bildirimleri iptal et
        const tumBildirimler = await Notifications.getAllScheduledNotificationsAsync();
        const onekler = tarihler.map(
            (t) => `${BILDIRIM_SABITLERI.ONEKLEME.MUHAFIZ}${t}${BILDIRIM_SABITLERI.ONEKLEME.VAKIT}${vakit}`
        );
        const silinecekler = tumBildirimler
            .map((b) => b.identifier)
            .filter((id) => onekler.some((o) => id.startsWith(o)));
        // Bildirimle AYNI id ile planlanan sesli anonsu da iptal et (anonsu olmayan id
        // icin native tarafta no-op). Iptaller PARALEL (D-15); hata digerlerini durdurmaz.
        for (const id of silinecekler) muhafizTeslimcisiniAl().yanKanaliIptalEt(id);
        await bildirimleriTopluIptalEt(silinecekler, 'ArkaplanMuhafiz');
    }

    /**
     * Tum muhafiz bildirimlerini temizle
     *
     * Sesli anonslar AYRI bir alarm zinciridir (expo-notifications listesinde
     * gorunmezler) -> native tarafin kendi kayit defterinden topluca iptal edilir.
     * Muhafiz disinda anons kullanan yok; "tumunu iptal" burada dogru kapsamdir.
     */
    public async tumMuhafizBildirimleriniTemizle(
        /** Az once okunmus bekleyen liste (atla kapisi okudu — D-15); yoksa taze okunur. */
        hazirListe?: Notifications.NotificationRequest[]
    ): Promise<void> {
        muhafizTeslimcisiniAl().tumYanKanallariIptalEt();

        try {
            const tumBildirimler = hazirListe ?? (await Notifications.getAllScheduledNotificationsAsync());
            // Yalniz muhafiz PLANI temizlenir. Ayni `muhafiz_` uzayindaki
            // yatis/muhasebe hatirlatmalari (issue #290) baska bir servisindir.
            // GOC: kaldirilan "Ertele"nin (#289, sahip karari 2026-10-19) guncelleme
            // oncesi kurulmus `_ertele` kopyalari da her turda silinir.
            // Iptaller PARALEL (D-15): tek tek await kopru gidis-donusunu N kez bekletiyordu.
            await bildirimleriTopluIptalEt(
                tumBildirimler.map((b) => b.identifier).filter((id) => muhafizSahipliKimlikMi(id)),
                'ArkaplanMuhafiz'
            );

            Logger.info('ArkaplanMuhafiz', 'Tum muhafiz bildirimleri temizlendi');
        } catch (error) {
            Logger.error('ArkaplanMuhafiz', 'Bildirimler temizlenirken hata:', error);
        }
    }

    // ============================================================
    // TARIH YARDIMCI METOTLARI
    // ============================================================

    /**
     * Vakit icin dogru kayit tarihini belirler
     * Gece yarisi sonrasi (imsak oncesi) yatsi icin dunu dondurur
     * @param vakit Kontrol edilecek vakit
     * @param simdi Referans zaman
     * @returns Dogru tarih string'i
     */
    private vakitIcinDogruTarihiAl(vakit: VakitAdi, simdi: Date): string {
        if (!this.ayarlar) return bugunuAl();

        // Yatsi vakti ve imsak oncesi mi?
        if (vakit === 'yatsi') {
            const { lat, lng } = this.ayarlar.koordinatlar;
            const coordinates = new Coordinates(lat, lng);
            const bugunPrayerTimes = aktifPrayerTimes(coordinates, simdi);

            // Eger su an imsak vaktinden onceyse, bu yatsi dune aittir
            if (simdi < bugunPrayerTimes.fajr) {
                return dunuAl();
            }
        }

        return bugunuAl();
    }

    // ============================================================
    // KILINAN VAKIT YONETIMI
    // ============================================================

    /**
     * Kilinan vakti belirtilen tarihe kaydet
     * @param vakit Kaydedilecek vakit
     * @param tarih Kayit tarihi (YYYY-MM-DD)
     */
    private async kilinanVaktiKaydetTarihli(vakit: VakitAdi, tarih: string): Promise<void> {
        try {
            const anahtar = `${DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI}_kilinan_${tarih}`;

            // Kuyrukta oku-yaz: art arda iki "Kildim" birbirinin kaydini ezmesin.
            await Depolama.guncelle<string[]>(anahtar, (mevcut) => [...new Set([...(mevcut ?? []), vakit])]);

            Logger.info('ArkaplanMuhafiz', `Vakit kaydedildi: ${vakit} (${tarih})`);
        } catch (error) {
            Logger.error('ArkaplanMuhafiz', 'Kilinan vakit kaydedilemedi:', error);
        }
    }

    /**
     * Kilinan vakti listeden kaldir ve bildirimleri yeniden planla
     * Kullanici "kilmadim" sectiginde cagrilir
     * @param vakit Kaldirilacak vakit
     * @param gunTarihi Geri alinan NAMAZ GUNU (bkz. `vakitBildirimleriniIptalEt`):
     *   verilmezse tahmin edilir ve gecmis gunu geri almak BUGUNUN kilinmisligini silerdi.
     */
    public async vakitKilindisiniGeriAl(vakit: VakitAdi, gunTarihi?: string): Promise<void> {
        // Dogru tarihi bul
        const tarih = gunTarihi ?? this.vakitIcinDogruTarihiAl(vakit, new Date());

        try {
            const anahtar = `${DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI}_kilinan_${tarih}`;

            // Vakti listeden kaldir
            await Depolama.guncelle<string[]>(anahtar, (mevcut) => (mevcut ?? []).filter((v) => v !== vakit));

            Logger.info('ArkaplanMuhafiz', `Vakit kilindisi geri alindi: ${vakit} (${tarih})`);

            // Eger ayarlar varsa bildirimleri yeniden planla
            await this.yenidenPlanla();
        } catch (error) {
            Logger.error('ArkaplanMuhafiz', 'Vakit kilindisi geri alinamadi:', error);
        }
    }

    /**
     * Bugun kilinan vakitleri al (geriye uyumluluk icin)
     * @returns Bugun kilinan vakitler listesi
     */
    public async bugunKilinanVakitleriAl(): Promise<VakitAdi[]> {
        return kilinanVakitleriAl(bugunuAl());
    }

    /**
     * Planlanan bildirimleri listele (debug icin)
     */
    public async planlanmisBildirimleriListele(): Promise<void> {
        const bildirimler = await Notifications.getAllScheduledNotificationsAsync();
        const muhafizBildirimleri = bildirimler.filter(b => b.identifier.startsWith(BILDIRIM_SABITLERI.ONEKLEME.MUHAFIZ));
        Logger.info('ArkaplanMuhafiz', `Planlanan muhafiz bildirimleri: ${muhafizBildirimleri.length} adet`);

        for (const bildirim of muhafizBildirimleri) {
            Logger.debug('ArkaplanMuhafiz', `  - ${bildirim.identifier}: ${bildirim.content.title}`);
        }
    }
}
