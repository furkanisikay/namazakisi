import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import { hatirlatmaPlanKapisi, hatirlatmaPlanKaydiniSil } from './hatirlatmaPlanKapisi';
import { bildirimleriTopluIptalEt, tazePlanliBildirimOkuyucu, type PlanliBildirimOkuyucu } from './planliBildirimOkuyucu';
import { Platform } from 'react-native';
import { Logger } from '../../core/utils/Logger';
import { LocalOrucServisi } from '../../data/local/LocalOrucServisi';
import { BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import * as Notifications from 'expo-notifications';
import { sahurTeheccuduKarti, vakitGirdiKarti } from '../../core/bildirim/bildirimKarti';
import { teheccudAnilirMi } from '../../core/oruc/orucMetinleri';
import { LocalVakitBildirimServisi } from '../../data/local/LocalVakitBildirimServisi';
import { bildirimKategorileriniGarantile } from './bildirimKategorileri';
import { iosGorunusu } from './iosBildirimGorunusu';
import { sessizKanaliKur } from './sessizKanal';
import { ORUC_ID_ONEKI, ORUC_UFKU_GUN, bugununSahuru, orucPlaniOlustur, sahurEkleriOlustur, type OrucPlanKaydi, type SahurEkKaydi } from '../../core/bildirim/orucPlani';
import { ANDROID_ORUC_PAYI, IOS_ALARMKIT_ORUC_PAYI } from '../../core/bildirim/butceSabitleri';
import { onekSahipligi } from '../../core/muhafiz/teslimSahipligi';
import type { OrucAyarlari } from '../../core/oruc/orucAyarlari';
import { metin } from '../../core/dil/aktifDil';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import type { MuhafizTeslimcisi, TeslimSonucu } from './MuhafizTeslimcisi';

/** Bildirim id öneki — temizlik bu önekle SÜZER (tek kaynak: `core/bildirim/orucPlani.ts`). */
const ID_ONEKI = ORUC_ID_ONEKI;

export interface OrucKoordinat {
    lat: number;
    lng: number;
}

/** Bildirim `data` yükü — muhafız yükü DEĞİL ("Kıldım" FARZ sabahı yazmasın). */
export const ORUC_BILDIRIM_VERISI = { tip: 'oruc_sahur' } as const;

/**
 * ORUÇ TESLİMCİSİ — cuma deseni: muhafızla AYNI teslim katmanı, AYRI örnek (tur bütçesi ve
 * iOS slot ölçümü karışmasın). Kanalları muhafız toplar (`ekHatirlatmaKaynaklari`).
 */
let _teslimci: MuhafizTeslimcisi | null = null;

export function orucTeslimcisiniAl(): MuhafizTeslimcisi {
    if (_teslimci) return _teslimci;
    if (Platform.OS === 'ios') {
        const { IosMuhafizTeslimcisi } =
            require('./IosMuhafizTeslimcisi') as typeof import('./IosMuhafizTeslimcisi');
        _teslimci = new IosMuhafizTeslimcisi({
            sahiplik: onekSahipligi(ID_ONEKI),
            matrissizAnons: true,
            alarmDestegi: true,
            alarmKitPayi: IOS_ALARMKIT_ORUC_PAYI,
        });
    } else {
        const { AndroidMuhafizTeslimcisi } =
            require('./AndroidMuhafizTeslimcisi') as typeof import('./AndroidMuhafizTeslimcisi');
        _teslimci = new AndroidMuhafizTeslimcisi({
            alarmButcesi: ANDROID_ORUC_PAYI,
            kanalHazirligi: async (m) => m,
            sahiplik: onekSahipligi(ID_ONEKI),
            alarmDestegi: true,
            alarmKanalTemizligi: false,
        });
    }
    return _teslimci;
}

/** Test / özel senaryo: teslimciyi ayarla (`null` → platformdan yeniden türet). */
export function orucTeslimcisiniAyarla(teslimci: MuhafizTeslimcisi | null): void {
    _teslimci = teslimci;
}

/** Native önekli anons iptali — tembel yüklenir (köprü grafiği testlere sızmasın). */
function anonslariOnekleIptalEt(onek: string): void {
    if (Platform.OS !== 'android') return;
    try {
        const { iptalEtOnekliAnonslar } =
            require('../../../modules/expo-countdown-notification/src') as typeof import('../../../modules/expo-countdown-notification/src');
        iptalEtOnekliAnonslar(onek);
    } catch (e) {
        Logger.error('OrucHatirlatma', 'Anons alarmlari iptal edilemedi', e);
    }
}

/**
 * Sahura kaldırma (issue #426). Oruç günlerinin imsağından önce, adım düzeniyle (bildirim,
 * sesli okuma, titreşim, gerçek alarm). Sahur bildiriminde farz "Kıldım" YOK: imsaka 30 dk ve
 * üstü varsa "Nasıl kılınır" ve "Teheccüdü kıldım" (nafile) taşır, yoksa düğmesizdir; gerçek
 * alarm BİLGİ türüdür (yalnız "Kapat"). İmsakta sessiz "Sabah vakti girdi" gelir. Erteleme yok.
 * Koordinat PARAMETREDİR (headless görevde bellek-içi konfig boştur).
 */
export class OrucHatirlatmaServisi {
    private static instance: OrucHatirlatmaServisi;
    /** Süren planlama — iç içe "temizle → planla" ayrışmasın (cuma deseni). */
    private surenPlanlama: Promise<void> | null = null;

    private constructor() { }

    public static getInstance(): OrucHatirlatmaServisi {
        if (!OrucHatirlatmaServisi.instance) {
            OrucHatirlatmaServisi.instance = new OrucHatirlatmaServisi();
        }
        return OrucHatirlatmaServisi.instance;
    }

    /** @param okuyucu 15 dk turunun paylaşılan okuyucusu (D-15); verilmezse taze okunur. */
    public async hatirlatmalariGuncelle(
        koordinatlar: OrucKoordinat | null,
        okuyucu: PlanliBildirimOkuyucu = tazePlanliBildirimOkuyucu
    ): Promise<void> {
        const onceki = this.surenPlanlama ?? Promise.resolve();
        const bu = onceki
            .catch(() => { /* onceki turun hatasi bu turu dusurmez */ })
            .then(() => this.planlamayiCalistir(koordinatlar, okuyucu));
        this.surenPlanlama = bu;
        try {
            await bu;
        } finally {
            if (this.surenPlanlama === bu) this.surenPlanlama = null;
        }
    }

    private async planlamayiCalistir(koordinatlar: OrucKoordinat | null, okuyucu: PlanliBildirimOkuyucu): Promise<void> {
        const ayarlar = await this.sesleriDogrula(await LocalOrucServisi.getAyarlar());

        if (!ayarlar.aktif || !(await hatirlatmaKurulabilirMi())) {
            // Kapalıyken plan boştur: bir kez temizlenir, sonraki 15 dk turları atlar.
            const teslimci = orucTeslimcisiniAl();
            const kapi = await hatirlatmaPlanKapisi({ yuzey: 'oruc', plan: [], kimlikBizimMi: (id) => id.startsWith(ID_ONEKI), okuyucu, teslimci });
            if (!kapi) return;
            await this.mevcutlariTemizle(okuyucu);
            // Bekleyen gerçek alarmları teslimcinin hazırlığı önekle siler.
            try {
                await teslimci.hazirla();
            } finally {
                await teslimci.tamamla?.();
            }
            await kapi.yaz();
            return;
        }

        // (0,0) = konum yüklenmemiş; bayat plan plansızlıktan iyidir.
        if (!koordinatlar || (koordinatlar.lat === 0 && koordinatlar.lng === 0)) {
            Logger.warn('OrucHatirlatma', 'Konum yok, mevcut plan korunuyor');
            return;
        }

        // Mazeret günü (özel gün kapısı): o gün oruç tutulmaz, sahur kurulmaz.
        const ozelGundeMi = await ozelGunSuzgeciniOku();
        const android = Platform.OS === 'android';
        const simdi = new Date();
        const plan = orucPlaniOlustur(koordinatlar, ayarlar, simdi, ozelGundeMi, {
            ufukGun: android ? ORUC_UFKU_GUN.android : ORUC_UFKU_GUN.ios,
            ...(android ? { alarmButcesi: ANDROID_ORUC_PAYI } : {}),
        });

        const vakitGirdiAcik = (await LocalVakitBildirimServisi.getAyarlar()).imsak;
        const bugun = bugununSahuru(koordinatlar, ayarlar, simdi, ozelGundeMi);

        const teslimci = orucTeslimcisiniAl();
        const kapi = await hatirlatmaPlanKapisi({
            yuzey: 'oruc',
            plan: [plan, sahurEkleriOlustur(plan, vakitGirdiAcik, bugun)],
            kimlikBizimMi: (id) => id.startsWith(ID_ONEKI),
            okuyucu,
            teslimci,
        });
        if (!kapi) return;

        await this.kanallariHazirla(ayarlar);
        await this.mevcutlariTemizle(okuyucu);
        try {
            await teslimci.hazirla();
            await bildirimKategorileriniGarantile();
            /** Alarm kurulamayıp bildirime düşen günler: düğmeler zaten o bildirimdedir. */
            const bildirimeDusen = new Set<string>();
            for (const kayit of plan) {
                const sonuc = await this.tekHatirlatmaPlanla(teslimci, kayit);
                kapi.ekle(kayit.id, kayit.zaman, sonuc);
                if (sonuc?.bildirim && kayit.ilkMi) bildirimeDusen.add(kayit.tarih);
            }
            const ekler = sahurEkleriOlustur(plan, vakitGirdiAcik, bugun).filter(
                (e) => e.tur !== 'teheccud' || !bildirimeDusen.has(e.tarih)
            );
            if (ekler.length > 0) await sessizKanaliKur();
            for (const ek of ekler) kapi.ekle(ek.id, ek.zaman, await this.sessizEkiPlanla(ek));
        } finally {
            await teslimci.tamamla?.();
        }
        await kapi.yaz();
    }

    private async sessizEkiPlanla(ek: SahurEkKaydi): Promise<TeslimSonucu> {
        const sabah = ek.tur === 'sabah';
        const ios = Platform.OS === 'ios';
        const kart = () => (sabah ? vakitGirdiKarti('imsak', ek.zaman, { baslik: ek.govde, cumle: ek.baslik }) : sahurTeheccuduKarti());
        try {
            await Notifications.scheduleNotificationAsync({
                identifier: ek.id,
                content: {
                    ...(ios ? iosGorunusu(ek.baslik, ek.govde, kart) : { title: ek.baslik, body: ek.govde }),
                    sound: false,
                    interruptionLevel: 'passive',
                    categoryIdentifier: sabah
                        ? BILDIRIM_SABITLERI.KATEGORI.MUHAFIZ
                        : BILDIRIM_SABITLERI.KATEGORI.SAHUR_TEHECCUD,
                    // `gunSonu` yükü: "Kıldım" sabahı o güne yazar (gece sorusuyla aynı yol).
                    data: {
                        ...(sabah ? { tip: 'gunSonu', vakit: 'imsak' } : ORUC_BILDIRIM_VERISI),
                        tarih: ek.tarih,
                        ...(!ios && { kart: kart() }),
                    },
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: ek.zaman,
                    channelId: BILDIRIM_SABITLERI.KANALLAR.SESSIZ_SORU,
                },
            });
            return { bildirim: true };
        } catch (e) {
            Logger.error('OrucHatirlatma', 'Sessiz ek planlanamadi', e);
            return { hata: true };
        }
    }

    private async tekHatirlatmaPlanla(teslimci: MuhafizTeslimcisi, kayit: OrucPlanKaydi): Promise<TeslimSonucu | void> {
        try {
            return await teslimci.uyariPlanla({
                id: kayit.id,
                baslik: kayit.baslik,
                mesaj: kayit.govde,
                zaman: kayit.zaman,
                uyari: kayit.uyari,
                // Pencere imsakta biter; kimlik sabah vaktidir ama yük muhafız yükü değildir.
                vakit: 'imsak',
                muhafizVakti: 'imsak',
                tarih: kayit.tarih,
                yon: 'cikisaDogru',
                cikis: kayit.imsak,
                ozel: {
                    veri: { ...ORUC_BILDIRIM_VERISI, tarih: kayit.tarih },
                    kategori: teheccudAnilirMi(kayit.oncedenDk, kayit.ilkMi)
                        ? BILDIRIM_SABITLERI.KATEGORI.SAHUR_TEHECCUD
                        : null,
                    varsayilanKanalId: BILDIRIM_SABITLERI.KANALLAR.VAKIT_BILDIRIM,
                    varsayilanSistemSesi: true,
                    alarmAdi: metin().oruc.alarmAdi,
                    alarmTuru: 'bilgi',
                },
            });
        } catch (e) {
            Logger.error('OrucHatirlatma', 'Planlama hatasi', e);
        }
    }

    private async sesleriDogrula(ayarlar: OrucAyarlari): Promise<OrucAyarlari> {
        if (Platform.OS !== 'android') return ayarlar;
        try {
            const { MuhafizKanalServisi } =
                require('./MuhafizKanalServisi') as typeof import('./MuhafizKanalServisi');
            return await MuhafizKanalServisi.adimSesleriniDogrula(ayarlar);
        } catch (e) {
            Logger.error('OrucHatirlatma', 'Sesler dogrulanamadi', e);
            return ayarlar;
        }
    }

    private async kanallariHazirla(ayarlar: OrucAyarlari): Promise<void> {
        if (Platform.OS !== 'android') return;
        try {
            const { MuhafizKanalServisi } =
                require('./MuhafizKanalServisi') as typeof import('./MuhafizKanalServisi');
            await MuhafizKanalServisi.ekKanallariHazirla([{ yon: 'cikisaDogru', seviyeler: ayarlar.adimlar }]);
        } catch (e) {
            Logger.error('OrucHatirlatma', 'Kanallar hazirlanamadi', e);
        }
    }

    private async mevcutlariTemizle(okuyucu: PlanliBildirimOkuyucu): Promise<void> {
        await hatirlatmaPlanKaydiniSil('oruc');
        try {
            const tumu = await okuyucu.oku();
            await bildirimleriTopluIptalEt(
                tumu.filter((b) => b.identifier.startsWith(ID_ONEKI)).map((b) => b.identifier),
                'OrucHatirlatma'
            );
        } catch (e) {
            Logger.error('OrucHatirlatma', 'Temizlik hatasi', e);
        }
        anonslariOnekleIptalEt(ID_ONEKI);
    }
}
