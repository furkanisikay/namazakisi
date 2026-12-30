/**
 * Muhafiz adimi ONIZLEMESI (Faz 5) — kullanici "Dinle" dedigi anda o adim
 * GERCEKTE nasil duyulacaksa oyle calinir.
 *
 * Iki ayri ses yolu vardir ve ADIMIN KANALLARI hangilerini kullanacagini belirler:
 *   - BILDIRIM SESI -> `OnizlemeSesServisi` (uygulama ici, expo-audio; gercek
 *     bildirim GONDERILMEZ — aninda duyulur, bildirim golgeligi kirlenmez,
 *     sessiz modda bile calisir).
 *   - SESLI ANONS (TTS) -> native `planlaAnons`. Native taraf yalniz ZAMANLANMIS
 *     anons sunar (exact alarm -> AnonsReceiver -> TTS); "hemen konus" API'si
 *     yok. Bu yuzden onizleme, kisa bir sure sonrasina planlanan tek atislik bir
 *     alarmdir.
 *
 * Iki kanal da acikken sira GERCEK AKISLA AYNIDIR: once bildirim sesi, ardindan
 * anons. TTS gecikmesi bu durumda bilincli olarak uzatilir ki bildirim sesi
 * anonsun altinda kalmasin.
 *
 * CAKISMA YOK — TTS id'si SABIT ve muhafiz id uzayindan AYRI:
 *   - Gercek anons id'leri `muhafiz_<tarih>_vakit_<vakit>_seviye_<n>_dakika_<dk>`
 *     formatindadir; sabit onizleme id'si bunlarin hicbirine esit olamaz.
 *   - Ayni id ile ikinci `planlaAnons` cagrisi (kullanici ust uste "Dinle"ye
 *     basarsa) `FLAG_UPDATE_CURRENT` sayesinde mevcut alarmi DEGISTIRIR, yenisini
 *     EKLEMEZ -> ust uste konusma olmaz.
 *
 * Native cagri asla UI'i dusurmemeli -> hata yutulup loglanir.
 */
import { iptalEtAnons, planlaAnons } from '../../../modules/expo-countdown-notification/src';
import {
    anonsModuluVarMi,
    anonsuKonus,
    anonsuSustur,
} from '../../../modules/expo-muhafiz-anons/src';
import { icerikSesKipiniKur, konusmaSuruyorMu } from '../../core/feedback/sesKipi';
import { Logger } from '../../core/utils/Logger';
import { bildirimSesiGerekliMi, sesliAnonsGerekliMi } from '../../core/muhafiz/motorAdaptoru';
import { onizlemedeCalinirMi } from '../../core/muhafiz/sesKimligi';
import type { UyariKanallari } from '../../core/muhafiz/matrisTipleri';
import { adimKapaliMi } from '../../core/muhafiz/kanalKumesi';
import { OnizlemeSesServisi } from './OnizlemeSesServisi';

/** Onizleme anonslarinin sabit kimligi (gercek muhafiz id'leriyle carpismaz). */
export const ONIZLEME_ANONS_ID = 'muhafiz_anons_onizleme';

/** Kullanici butona bastiktan sonra konusmaya kadar birakilan pay. */
export const ONIZLEME_GECIKMESI_MS = 900;

/**
 * Iki kanal da acikken bildirim sesinden SONRA birakilan ek pay.
 *
 * DIKKAT — bu ARTIK tek basina "sesin suresi" degildir: eskiden sabit 1800 ms
 * kullaniliyordu ve gerekcesi "palet sesleri kisa (~1-2 sn)" idi. SABIT PALET
 * KALDIRILDI; ses artik kullanicinin sistem seciciden sectigi rastgele uzunlukta
 * bir dosya (3 dakikalik bir muzik olabilir) → sabit pay anonsu sesin USTUNE
 * bindiriyordu. Simdi once `OnizlemeSesServisi.bitisiniBekle` ile gercek bitis
 * (ust sinirli) beklenir, bu deger yalnizca aradaki nefes payidir.
 */
export const BILDIRIM_SONRASI_ANONS_GECIKMESI_MS = 400;

/** Suren onizlemenin numarasi; ekran kapaninca artar, bekleyen okuma devam etmez. */
let tur = 0;
/** Yalniz bu servisin baslattigi okuma susturulur (baska yuzeyin okumasina dokunulmaz). */
let okumaBasladi = false;
let zamanlayici: ReturnType<typeof setTimeout> | null = null;

/** "Dinle"yi bitirir: calan ses, bekleyen ve suren sesli okuma. Ekran kapanirken cagrilir. */
export function onizlemeyiBitir(): void {
    tur++;
    OnizlemeSesServisi.temizle();
    if (!okumaBasladi) return;
    okumaBasladi = false;
    if (zamanlayici) clearTimeout(zamanlayici);
    zamanlayici = null;
    if (anonsModuluVarMi()) {
        void anonsuSustur();
        return;
    }
    try {
        iptalEtAnons(ONIZLEME_ANONS_ID);
    } catch (error) {
        Logger.error('AnonsOnizleme', 'Onizleme anonsu iptal edilemedi:', error);
    }
}

/**
 * Verilen (yer tutuculari COZULMUS) metni kisa bir gecikmeyle okutur.
 * Bos metin sessizce yok sayilir.
 */
export function anonsuOnizle(
    cozulmusMetin: string,
    gecikmeMs: number = ONIZLEME_GECIKMESI_MS
): void {
    if (!cozulmusMetin || cozulmusMetin.trim().length === 0) return;
    okumaBasladi = true;

    // iOS (cihaz-ici anons modulu var): uygulama on plandayken dogrudan konusulur.
    // Ayni `AVSpeechSynthesizer` sesi bildirim klibini de uretir → kullanici
    // "Dinle"de duydugu sesi bildirimde de duyar. Karar PLATFORMA degil
    // YETENEGE bagli: jest'te varsayilan `Platform.OS` 'ios'tur ama mock modul
    // yoktur, Android testleri sessizce bu dala kaymaz.
    if (anonsModuluVarMi()) {
        void anonsuSustur();
        if (zamanlayici) clearTimeout(zamanlayici);
        zamanlayici = setTimeout(() => {
            // Beklenmez: iki cagri ayni native kuyrukta sirayla kosar.
            void icerikSesKipiniKur(konusmaSuruyorMu(cozulmusMetin));
            void anonsuKonus(cozulmusMetin.trim());
        }, gecikmeMs);
        return;
    }

    try {
        planlaAnons(ONIZLEME_ANONS_ID, Date.now() + gecikmeMs, cozulmusMetin);
    } catch (error) {
        Logger.error('AnonsOnizleme', 'Onizleme anonsu planlanamadi:', error);
    }
}

export interface AdimOnizlemeGirdisi {
    /** Adimin KANAL KUMESI — hangi seslerin calacagini bu belirler. */
    kanallar: UyariKanallari;
    /** Ses kimligi ('varsayilan' | 'content://...') */
    bildirimSesi: string;
    /** Yer tutuculari COZULMUS anons metni (sesli kanal kapaliyken kullanilmaz) */
    cozulmusMetin: string;
    /**
     * Yuzeyin VARSAYILAN sesi uygulama icinde dinletilebilir mi? (varsayilan: evet) iPhone'da
     * ek yuzeylerin varsayilani telefonun sesidir → bildirim sesi kismi CALINMAZ, yalniz anons
     * (`varsayilanSesGorunumu`). Android'de daima evet.
     */
    varsayilanSesDinlenir?: boolean;
}

/**
 * Bir adimi ACIK KANALLARINA gore onizler:
 *   hicbiri           -> hicbir sey
 *   bildirim          -> yalniz bildirim sesi
 *   sesli             -> yalniz TTS
 *   bildirim + sesli  -> once bildirim sesi, sonra TTS
 *
 * Sesli kanal acik olsa bile anons metni BOSSA konusma yapilmaz (gercek akisla
 * ayni: bos metin okunmaz) — bu durumda yalniz bildirim sesi calar ve TTS
 * gecikmesi de gereksiz yere uzatilmaz.
 *
 * Iki kanal birden acikken anons, bildirim sesinin BITISINI bekler (ust sinirli) — sabit
 * bir pay artik yeterli degil, cunku ses kullanicinin sectigi herhangi bir
 * uzunlukta olabilir. Cagiran taraf beklemez (`void`): dondugu an ses baslamistir.
 */
export async function adimiOnizle({
    kanallar,
    bildirimSesi,
    cozulmusMetin,
    varsayilanSesDinlenir = true,
}: AdimOnizlemeGirdisi): Promise<void> {
    if (adimKapaliMi(kanallar)) return;

    const bildirimVar = bildirimSesiGerekliMi(kanallar) && onizlemedeCalinirMi(bildirimSesi, varsayilanSesDinlenir);
    // `cozulmusMetin` tipte zorunlu ama DISKTEN gelir (matris hucresindeki
    // `anonsMetni`) — bozuk/eski kayitta undefined olabilir ve `.trim()` coker.
    // Ayni dosyadaki `anonsuOnizle` zaten ayni savunmayi yapiyor (satir 59).
    const anonsVar = sesliAnonsGerekliMi(kanallar) && !!cozulmusMetin?.trim();

    const benimTurum = tur;
    if (bildirimVar) {
        // Servis kendi hatalarini yutar, reddetmez.
        await OnizlemeSesServisi.bildirimSesiniCal(bildirimSesi);
    }

    if (!anonsVar) return;

    if (bildirimVar) {
        await OnizlemeSesServisi.bitisiniBekle(bildirimSesi);
        if (benimTurum !== tur) return;
        anonsuOnizle(cozulmusMetin, BILDIRIM_SONRASI_ANONS_GECIKMESI_MS);
        return;
    }

    anonsuOnizle(cozulmusMetin, ONIZLEME_GECIKMESI_MS);
}
