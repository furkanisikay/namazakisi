/**
 * iPhone'da camiye giriş/çıkış bildirimi (Android Camideyim'in "Camidesiniz" ve
 * "Kıldınız mı?" bildirimlerinin karşılığı).
 *
 * Yakındaki camiler seyahat bölgesiyle AYNI görevin bölge listesine eklenir
 * (`KonumTakipServisi.bolgeyiKaydet`): iOS bölgeleri uygulama genelinde ortaktır ve
 * expo her yeniden kurulumda hepsini siler, ikinci bir görev birinciyi silerdi.
 * Olay uygulama kapalıyken de gelir (iOS uygulamayı arka planda uyandırır).
 * Bildirimdeki "Kıldım" native temsilciyle uygulamayı açmadan işlenir
 * (`BildirimKildimAboneligi.swift`); kayıt çıkışta kuyruktan okunur.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Depolama } from '../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI, BILDIRIM_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { Logger } from '../../core/utils/Logger';
import { metin } from '../../core/dil/aktifDil';
import { koordinatGecerliMi } from '../../core/nafile/gunVakitleri';
import { bugunuAl, ISOTarihiDateNesnesiNeCevir } from '../../core/utils/TarihYardimcisi';
import { cumaMi } from '../../core/utils/cumaYardimcisi';
import { widgetKoduNamazAdina, widgetKoduVakitAdina, widgetVerisiOlustur, type WidgetVakitKodu } from '../../core/widget/widgetYuku';
import {
    IOS_EN_AZ_KALMA_MS,
    IOS_KAYIT_SESSIZ_MS,
    iosCamiBolgeleri,
    iosCamiKimligi,
    iosCamideKaydiBayatMi,
    iosCamiVakti,
    iosCikisKarari,
    type IosCamiBolgesi,
    type IosCamideKaydi,
} from '../../core/cami/iosCamiKarari';
import { localNamazlariGetir } from '../../data/local/LocalNamazServisi';
import { yerDurumunuAyarla } from '../../core/cami/camideyimAyarlari';
import type { YerKaydi } from '../../core/cami/camiTipleri';
import { iosGorunusu } from './iosBildirimGorunusu';
import { camiKarti } from '../../core/bildirim/bildirimKarti';

const AYAR = DEPOLAMA_ANAHTARLARI.IOS_CAMI_BILDIRIMI;
const DURUM = DEPOLAMA_ANAHTARLARI.IOS_CAMI_DURUMU;
const YERLER = DEPOLAMA_ANAHTARLARI.IOS_CAMI_YERLERI;
const GIRIS_ID = 'ios_cami_giris';
const CIKIS_ID = 'ios_cami_cikis';

interface IosCamiAyari {
    aktif: boolean;
}

/** Kurulan bölgelerin adları (olay yalnız kimliği taşır) + kurulum anı + camide kaydı. */
interface IosCamiDurumu {
    adlar: Record<string, string>;
    kayitMs: number;
    camide: IosCamideKaydi | null;
}

type Yerler = Record<string, YerKaydi>;

export interface IosCamiHarici {
    id: string;
    ad: string;
}

const BOS_DURUM: IosCamiDurumu = { adlar: {}, kayitMs: 0, camide: null };

export async function iosCamiBildirimiAcikMi(): Promise<boolean> {
    if (Platform.OS !== 'ios') return false;
    return (await Depolama.oku<IosCamiAyari>(AYAR).catch(() => null))?.aktif === true;
}

export async function iosCamiBildiriminiYaz(aktif: boolean): Promise<void> {
    await Depolama.yaz<IosCamiAyari>(AYAR, { aktif });
    if (!aktif) await Depolama.guncelle<IosCamiDurumu>(DURUM, () => BOS_DURUM);
}

/** Kullanıcının yerleri (harita ve "Cami değil"); anahtar kapanıp açılsa da korunur. */
export async function iosCamiYerleriniOku(): Promise<Yerler> {
    return (await Depolama.oku<Yerler>(YERLER).catch(() => null)) ?? {};
}

export async function iosCamiYeriniGuncelle(id: string, degisiklik: Partial<YerKaydi> | null): Promise<Yerler> {
    let sonuc: Yerler = {};
    await Depolama.guncelle<Yerler>(YERLER, (y) => {
        const yerler = { ...(y ?? {}) };
        if (degisiklik === null) delete yerler[id];
        sonuc = degisiklik === null ? yerler : yerDurumunuAyarla(yerler, id, degisiklik);
        return sonuc;
    });
    return sonuc;
}

export async function iosCamiHaricleriniOku(): Promise<IosCamiHarici[]> {
    return Object.entries(await iosCamiYerleriniOku())
        .filter(([, y]) => y.durum === 'haric')
        .map(([id, y]) => ({ id, ad: y.ad ?? '' }));
}

/**
 * Bildirimdeki "Cami değil": yer bir daha izlenmez ve sorulmaz (evi, işi caminin dibinde olan
 * her vakit yanlış soru almasın). Açık camide hâli ve bildirimler kalkar. Yerin adını döner.
 */
export async function iosCamiHaricTut(yer: string): Promise<string> {
    let ad = '';
    await Depolama.guncelle<IosCamiDurumu>(DURUM, (d) => {
        const durum = d ?? BOS_DURUM;
        ad = durum.adlar[yer] ?? durum.camide?.ad ?? '';
        return { ...durum, camide: durum.camide?.yer === yer ? null : durum.camide };
    });
    const onceki = (await iosCamiYerleriniOku())[yer];
    await iosCamiYeriniGuncelle(yer, { durum: 'haric', ad: onceki?.ad ?? (ad || undefined) });
    await girisBildiriminiKaldir();
    await Notifications.dismissNotificationAsync(CIKIS_ID).catch(() => undefined);
    return onceki?.ad ?? ad;
}

export async function iosCamiHaricindenCikar(id: string): Promise<void> {
    await iosCamiYeriniGuncelle(id, { durum: 'normal' });
}

/** Seyahat bölgesinin yanına eklenecek cami bölgeleri (kapalıysa boş). Hata bölge kurulumunu düşürmez. */
export async function iosCamiBolgeleriniHazirla(lat: number, lng: number): Promise<IosCamiBolgesi[]> {
    try {
        if (!(await iosCamiBildirimiAcikMi())) return [];
        const { yakinCamileriBul } = require('./IosCamiAramaServisi') as typeof import('./IosCamiAramaServisi');
        const camiler = await yakinCamileriBul(lat, lng, 30);
        const yerler = await iosCamiYerleriniOku();
        const bolgeler = iosCamiBolgeleri(camiler, yerler, { lat, lng });
        const adlar = {
            ...Object.fromEntries(camiler.map((c) => [c.id, c.ad])),
            ...Object.fromEntries(Object.entries(yerler).flatMap(([id, y]) => (y.ad ? [[id, y.ad]] : []))),
        };
        await Depolama.guncelle<IosCamiDurumu>(DURUM, (d) => ({ ...(d ?? BOS_DURUM), adlar, kayitMs: Date.now() }));
        return bolgeler;
    } catch (e) {
        Logger.warn('IosCami', 'Cami bolgeleri hazirlanamadi', e);
        return [];
    }
}

async function koordinatOku(): Promise<{ lat: number; lng: number } | null> {
    try {
        const ham = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI);
        const k = ham ? (JSON.parse(ham) as { koordinatlar?: { lat: number; lng: number } }) : null;
        return k && koordinatGecerliMi(k.koordinatlar) ? (k.koordinatlar as { lat: number; lng: number }) : null;
    } catch {
        return null;
    }
}

async function kilindiMi(tarih: string, vakit: WidgetVakitKodu): Promise<boolean> {
    const namazAdi = widgetKoduNamazAdina(vakit);
    const gun = await localNamazlariGetir(tarih);
    return !!(gun.basarili && gun.veri?.namazlar.some((n) => n.namazAdi === namazAdi && n.tamamlandi));
}

async function gonder(id: string, baslik: string, kayit: IosCamideKaydi, sesli: boolean, gecikmeSn = 0): Promise<void> {
    const govde = metin().cami.sessiz.kildimSorAciklama;
    await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
            ...iosGorunusu(baslik, govde, () => camiKarti(kayit.ad, baslik)),
            // "Kıldım" + "Cami değil" düğmeleri; kart uzantısı bu kategoriyi de çizer (`withBildirimKarti`).
            categoryIdentifier: BILDIRIM_SABITLERI.KATEGORI.IOS_CAMI,
            sound: sesli ? 'default' : undefined,
            interruptionLevel: sesli ? 'active' : 'passive',
            data: { tip: 'muhafiz', vakit: widgetKoduVakitAdina(kayit.vakit as WidgetVakitKodu), tarih: kayit.tarih, yer: kayit.yer },
        },
        trigger: gecikmeSn > 0 ? { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: gecikmeSn } : null,
    });
}

async function girisBildiriminiKaldir(): Promise<void> {
    await Notifications.cancelScheduledNotificationAsync(GIRIS_ID).catch(() => undefined);
    await Notifications.dismissNotificationAsync(GIRIS_ID).catch(() => undefined);
}

async function girisIsle(yer: string, simdiMs: number): Promise<void> {
    const durum = (await Depolama.oku<IosCamiDurumu>(DURUM)) ?? BOS_DURUM;
    if (durum.camide && !iosCamideKaydiBayatMi(durum.camide, simdiMs)) return;
    const koordinat = await koordinatOku();
    if (!koordinat) return;
    const vakitler = widgetVerisiOlustur(koordinat, bugunuAl()).vakitler;
    const v = iosCamiVakti(vakitler, simdiMs, (t) => cumaMi(ISOTarihiDateNesnesiNeCevir(t)));
    if (!v || !widgetKoduVakitAdina(v.vakit)) return;
    if (await kilindiMi(v.tarih, v.vakit)) return;
    const cuma = v.vakit === 'ogle' && cumaMi(ISOTarihiDateNesnesiNeCevir(v.tarih));
    const kayit: IosCamideKaydi = { yer, ad: durum.adlar[yer] ?? '', vakit: v.vakit, tarih: v.tarih, cuma, girisMs: simdiMs };
    // Önce bildirim: kapalı uygulama arka planda uyandığında iOS kısa süre verir, kayıttan önce kurulsun.
    // Kalma eşiği dolunca görünür; önünden geçen eşik dolmadan çıkar ve bildirim iptal olur.
    // Caminin adı kartın üst satırında (alt başlık): büyük satırda yinelenmez.
    await gonder(GIRIS_ID, metin().cami.sessiz.camidesinizKisa, kayit, false, IOS_EN_AZ_KALMA_MS / 1000);
    await Depolama.guncelle<IosCamiDurumu>(DURUM, (d) => ({ ...(d ?? BOS_DURUM), camide: kayit }));
    Logger.info('IosCami', `Camide: ${v.vakit}`);
}

async function cikisIsle(yer: string, simdiMs: number): Promise<void> {
    const durum = (await Depolama.oku<IosCamiDurumu>(DURUM)) ?? BOS_DURUM;
    const karar = iosCikisKarari(durum.camide, yer, simdiMs);
    if (karar === 'yok' || !durum.camide) return;
    const kayit = durum.camide;
    await Depolama.guncelle<IosCamiDurumu>(DURUM, (d) => ({ ...(d ?? BOS_DURUM), camide: null }));
    await girisBildiriminiKaldir();
    if (karar !== 'sor') return;
    // Girişteki bildirimden basılan "Kıldım" native kuyrukta bekliyor olabilir.
    const { KildimKuyruguServisi } = require('./KildimKuyruguServisi') as typeof import('./KildimKuyruguServisi');
    await KildimKuyruguServisi.getInstance().bekleyenleriIsle().catch(() => undefined);
    if (await kilindiMi(kayit.tarih, kayit.vakit as WidgetVakitKodu)) return;
    const k = metin().cami.kildinizMi;
    await gonder(CIKIS_ID, kayit.cuma ? k.cuma : k[kayit.vakit as keyof typeof k], kayit, true);
    Logger.info('IosCami', `Camiden cikis: ${kayit.vakit}`);
}

/** Bölge görevinden gelen cami olayı. Kurulumun hemen ardından gelen durum bildirimleri sayılmaz. */
export async function iosCamiOlayiniIsle(giris: boolean, bolgeKimligi: string, simdiMs: number = Date.now()): Promise<void> {
    try {
        if (!(await iosCamiBildirimiAcikMi())) return;
        const durum = (await Depolama.oku<IosCamiDurumu>(DURUM)) ?? BOS_DURUM;
        if (simdiMs - durum.kayitMs < IOS_KAYIT_SESSIZ_MS) return;
        const yer = iosCamiKimligi(bolgeKimligi);
        if ((await iosCamiYerleriniOku())[yer]?.durum === 'haric') return;
        if (giris) await girisIsle(yer, simdiMs);
        else await cikisIsle(yer, simdiMs);
    } catch (e) {
        Logger.error('IosCami', 'Cami olayi islenemedi', e);
    }
}
