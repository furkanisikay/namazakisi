/**
 * Muhafiz State Yonetimi
 * Namaz hatirlatma bildirimleri ayarlari
 * SOLID: Single Responsibility - Sadece hatirlatma ayarlari
 */

import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Logger } from '../../core/utils/Logger';
import { metin } from '../../core/dil/aktifDil';
import type { MuhafizMatrisi } from '../../core/muhafiz/matrisTipleri';
import {
    eskiAlarmSesiniGoc,
    eskidenMatriseGoc,
    esikTekilliginiGoc,
    kapaliVarsayilanAdimlariTemizle,
    modlariKanallaraGoc,
    yonEsiklerineGoc,
} from '../../core/muhafiz/muhafizGoc';
import type { PresetSeviyeAyari, PresetSeviyeleri } from '../../core/muhafiz/matrisIslemleri';
import {
    presetMatrisiOlustur,
    presetSesliIceriyorMu,
    presetZamanlamasiniUygula,
} from '../../core/muhafiz/matrisIslemleri';
import { matrisGecerliMi, matrisYapisiGecerliMi } from '../../core/muhafiz/motorAdaptoru';
import { geceSessizliginiNormalize, type GeceSessizligi } from '../../core/muhafiz/geceSessizligi';

/**
 * Hatirlatma yogunlugu preset tipleri
 * 'ozel' secilirse kullanici gelismis ayarlardan kendisi yapar
 */
export type HatirlatmaYogunlugu = 'hafif' | 'normal' | 'yogun' | 'ozel';

/** Eski (global) seviye-bazli deger sekli — geriye uyumluluk icin korunur. */
export interface EskiSeviyeDegerleri {
    seviye1: number;
    seviye2: number;
    seviye3: number;
    seviye4: number;
}

/**
 * PRESET TASARIMI — neden boyle (kanit temelli):
 *
 * - Her EK hatirlatmada kabul olasiligi ~%30 duser (PMC5387195; 112 klinisyen,
 *   1,26M uyari, 3,5 yil) → tekrar korlestirir.
 * - Kip (modalite) degisimi tekrardan cok daha etkili: tahliye deneyinde harekete
 *   gecme suresi yalniz ZIL ile 8 dk 15 sn, KONUSAN anons ile 1 dk 15 sn
 *   (Proulx & Sime, 1991, IAFSS).
 *
 * VARSAYILANLAR (persona calismasi 2026-10-19, sahip karari): uygulamayi kuran ve
 * ayarlara hic bakmayan kisi cogu zaman "Kildim"a da basmaz → uyarilar kesilmez.
 * Bu yuzden duzeyler TEKRARSIZDIR: hafif 1 · normal 3 · yogun 5 uyari/vakit
 * (motorla olculur, `duzeyOzeti.test.ts`). Normal ve yogunda titresim ACIK (sessizdeki
 * telefonda fark edilen tek kanal). Sesli okuma preset'te tanimli kalir ama yalniz
 * acik RIZAYLA (`sesliIzinVar`) acilir; sihirbaz onu ayri bir kartta sorar.
 *
 * 'hafif' KASTEN sessizdir: hafifi secen kullanici tam da sesin sorun oldugu
 * ortamdaki kisidir. Sesli adimlarda BILDIRIM kanali da acik birakilir — ses tek kanal
 * olmamali; TTS yoksa/sessizse gorsel iz kalmali.
 */
const HAFIF_SEVIYELERI: PresetSeviyeleri = [
    { kademe: 'uyari', esikDk: 15, siklik: 'birkez', kanallar: { bildirim: true }, acilKanal: false },
];

const NORMAL_SEVIYELERI: PresetSeviyeleri = [
    { kademe: 'uyari', esikDk: 25, siklik: 'birkez', kanallar: { bildirim: true, titresim: true }, acilKanal: false },
    { kademe: 'sert', esikDk: 10, siklik: 'birkez', kanallar: { bildirim: true, titresim: true }, acilKanal: false },
    { kademe: 'acil', esikDk: 3, siklik: 'birkez', kanallar: { bildirim: true, sesli: true, titresim: true }, acilKanal: false },
];

const YOGUN_SEVIYELERI: PresetSeviyeleri = [
    { kademe: 'nazik', esikDk: 45, siklik: 'birkez', kanallar: { bildirim: true, titresim: true }, acilKanal: false },
    { kademe: 'uyari', esikDk: 25, siklik: 'birkez', kanallar: { bildirim: true, titresim: true }, acilKanal: false },
    { kademe: 'sert', esikDk: 15, siklik: 'birkez', kanallar: { bildirim: true, titresim: true }, acilKanal: false },
    { kademe: 'acil', esikDk: 6, siklik: 'birkez', kanallar: { bildirim: true, sesli: true, titresim: true }, acilKanal: true },
    { kademe: 'acil', esikDk: 2, siklik: 'birkez', kanallar: { bildirim: true, sesli: true, titresim: true }, acilKanal: true },
];

/**
 * ESKI (v1) DUZEY TABLOLARI — DONDURULMUS. Yalniz bir kerelik preset gocu
 * (`presetGocunuUygula`, bayragi olmayan cok eski kayitlar) ve "eski duzey"
 * tanimasi okur: varsayilanlar degisti diye mevcut kullanicinin plani DEGISMEMELI
 * (sahip karari). Yeni bir yuzey bunlari YAZMAZ. Nobetci: `muhafizSlice.test.ts > ESKI KAYIT`.
 */
export const ESKI_PRESET_SEVIYELERI: Record<'hafif' | 'normal' | 'yogun', PresetSeviyeleri> = {
    hafif: [
        { kademe: 'nazik', esikDk: 30, siklik: 'birkez', kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'uyari', esikDk: 10, siklik: 'birkez', kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'sert', esikDk: 5, siklik: 'birkez', kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'acil', esikDk: 2, siklik: 'birkez', kanallar: { bildirim: true }, acilKanal: false },
    ],
    normal: [
        { kademe: 'nazik', esikDk: 45, siklik: 'birkez', kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'uyari', esikDk: 25, siklik: { herDk: 10 }, kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'sert', esikDk: 10, siklik: { herDk: 5 }, kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'acil', esikDk: 3, siklik: 'birkez', kanallar: { bildirim: true, sesli: true }, acilKanal: false },
    ],
    yogun: [
        { kademe: 'nazik', esikDk: 60, siklik: 'birkez', kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'uyari', esikDk: 30, siklik: { herDk: 10 }, kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'sert', esikDk: 15, siklik: { herDk: 5 }, kanallar: { bildirim: true }, acilKanal: false },
        { kademe: 'acil', esikDk: 6, siklik: { herDk: 3 }, kanallar: { bildirim: true, sesli: true }, acilKanal: true },
    ],
};

/**
 * Eski global `seviyeN` alanlari preset'in ILK DORT KRONOLOJIK adimindan
 * turetilir (eksikse son adim tekrarlanir). Yeni duzeyler 1/3/5 adimdir → hafif
 * [15,15,15,15] gibi tekrarli esikler uretir; bu alanlar yalniz eski surum okuyuculari
 * icindir (motor `matris`ten okur; matrissiz eski kayit `eskidenMatriseGoc` + tekillik
 * gocuyle cozulur).
 */
const eskiDegerler = (
    s: PresetSeviyeleri,
    deger: (p: PresetSeviyeAyari) => number
): EskiSeviyeDegerleri => {
    const al = (i: number) => deger(s[Math.min(i, s.length - 1)]);
    return { seviye1: al(0), seviye2: al(1), seviye3: al(2), seviye4: al(3) };
};

const eskiEsikler = (s: PresetSeviyeleri): EskiSeviyeDegerleri => eskiDegerler(s, (p) => p.esikDk);

const eskiSiklik = (p: PresetSeviyeAyari): number =>
    p.siklik === 'birkez' ? p.esikDk : p.siklik.herDk;

const eskiSikliklar = (s: PresetSeviyeleri): EskiSeviyeDegerleri => eskiDegerler(s, eskiSiklik);

export interface HatirlatmaPreseti {
    aciklama: string;
    ikon: string;
    /** Tek dogru kaynak: esik + siklik + kanallar + aciliyet. */
    seviyeler: PresetSeviyeleri;
    /** `seviyeler`den TURETILIR — eski global alanlar icin (geriye uyumluluk). */
    esikler: EskiSeviyeDegerleri;
    sikliklar: EskiSeviyeDegerleri;
}

const presetOlustur = (
    duzey: Exclude<HatirlatmaYogunlugu, 'ozel'>,
    ikon: string,
    seviyeler: PresetSeviyeleri
): HatirlatmaPreseti => ({
    // Görünen açıklama etkin dilde (okunduğu an).
    get aciklama() {
        return metin().muhafizAyar.preset[duzey];
    },
    ikon,
    seviyeler,
    esikler: eskiEsikler(seviyeler),
    sikliklar: eskiSikliklar(seviyeler),
});

/**
 * Preset ayarlari - kullanici basitce secsin
 */
export const HATIRLATMA_PRESETLERI: Record<Exclude<HatirlatmaYogunlugu, 'ozel'>, HatirlatmaPreseti> = {
    hafif: presetOlustur('hafif', '🔔', HAFIF_SEVIYELERI),
    normal: presetOlustur('normal', '🔔🔔', NORMAL_SEVIYELERI),
    yogun: presetOlustur('yogun', '🔔🔔🔔', YOGUN_SEVIYELERI),
};

/**
 * Muhafiz ayarlari arayuzu
 * Sadece hatirlatma ile ilgili alanlar
 */
export interface MuhafizAyarlari {
    /** Muhafiz aktif mi */
    aktif: boolean;
    /** Hatirlatma yogunlugu preset secimi */
    yogunluk: HatirlatmaYogunlugu;
    /** Gelismis mod acik mi */
    gelismisMod: boolean;
    /** Seviye esikleri (dakika) */
    esikler: {
        seviye1: number;
        seviye2: number;
        seviye3: number;
        seviye4: number;
    };
    /** Tekrar sikliklari (dakika) */
    sikliklar: {
        seviye1: number;
        seviye2: number;
        seviye3: number;
        seviye4: number;
    };
    /** Vakit x seviye matrisi (Faz 1+; eski alanlar Faz 3'e kadar paralel korunur) */
    matris?: MuhafizMatrisi;
    /**
     * Yoğunluk 'ozel' iken en son elle ayarlanan matrisin yedeği. Kullanıcı bir
     * preset'e (hafif/normal/yogun) geçtiğinde özel yapılandırma KAYBOLMASIN diye
     * burada saklanır; "Özel"e tekrar dönülünce buradan geri yüklenir.
     */
    ozelMatrisYedegi?: MuhafizMatrisi;
    /**
     * Sesli anonsun (TTS) sessiz modu ve Rahatsiz Etmeyin'i DELECEGI kullaniciya
     * anlatildi ve onaylandi mi? Onay verilmeden hazir yogunluklar sesli hucreleri
     * etkinlestirmez ('bildirim'e duser). Bir kez true olunca bir daha sorulmaz.
     */
    sesliOnayi?: boolean;
    /**
     * GERCEK ALARMIN (issue #74) sessiz modu/Rahatsiz Etmeyin'i delip kilit ekraninda
     * tam ekran calabilecegi kullaniciya anlatildi ve onaylandi mi? `sesliOnayi` gibi
     * bir RIZA KAYDIDIR — UYDURULAMAZ: yalniz `AlarmOnayModal` onayinda yazilir.
     * Hazir yogunluklar ve goc alarm kanalini ACMAZ.
     */
    alarmOnayi?: boolean;
    /**
     * Bir kerelik preset gocu (tekrar azaltma) bu kayda uygulandi mi?
     * `initialState`'te TRUE — taze kurulum zaten guncel preset'le baslar; yalnizca
     * diskteki ESKI kayitlar (bu alan yok) goce girer. Bkz. `presetGocunuUygula`.
     */
    presetGocuYapildi?: boolean;
    /**
     * Bir kerelik "içi boş kapalı adım" temizliği yapıldı mı? (Faz 2 — sahip: eski
     * preset'lerden kalan kapalı adımlar SİLİNMELİ, kapalı durmamalı.) `initialState`'te
     * TRUE (taze kurulumda temizlenecek bir şey yok); yalnız alanı olmayan eski kayıtlar
     * temizlenir, sonra kullanıcının bilerek kapattığı adım bir daha silinmez.
     */
    kapaliAdimTemizligiYapildi?: boolean;
    /**
     * GECE SESSİZLİĞİ (`core/muhafiz/geceSessizligi.ts`): başlangıçtan imsağa kadar muhafız
     * uyarısı gelmez (gerçek alarm hariç). Yeni kurulumda sihirbaz AÇIK yazar; alanı
     * olmayan mevcut kayıt KAPALI sayılır (göç yok — ekranda öneri var). Arka plan
     * servisleri aynı alanı diskten okur (`LocalGeceSessizligiOkuyucu`).
     */
    geceSessizligi?: GeceSessizligi;
    /** Alıştığı saat işaretsiz geçince sorulsun mu (`core/muhafiz/yoklama.ts`); yazılmamış = açık. */
    yoklama?: boolean;
    /**
     * "Daha az bildirim: önerilen ayarlar" kartı kapatıldı/uygulandı mı? Cihaza özgü bir
     * görüldü işaretidir; kart bir kez gösterilir.
     */
    varsayilanOnerisiGoruldu?: boolean;
}

type PresetliYogunluk = Exclude<HatirlatmaYogunlugu, 'ozel'>;

const presetliYogunlukMu = (yogunluk: HatirlatmaYogunlugu): yogunluk is PresetliYogunluk =>
    Object.prototype.hasOwnProperty.call(HATIRLATMA_PRESETLERI, yogunluk);

/**
 * BIR KERELIK PRESET GOCU — "tekrar azaltma herkese ulassin, geri kalan her sey
 * kullanicinin kalsin".
 *
 * NEDEN: preset'lerin asil kazanci etkisiz tekrari kesmekti (yogun 15 → 7 uyari/vakit;
 * her ek hatirlatmada kabul olasiligi ~%30 duser — PMC5387195). Goc olmasaydi bu kazanc
 * mevcut kullanicilarin HICBIRINE ulasmaz, herkes yogunluk butonuna yeniden dokunana
 * kadar gunde 75 bildirim almaya devam ederdi.
 *
 * GOC YALNIZ ZAMANLAMAYI (esik + siklik) TASIR. `kanallar`, `acilKanal`,
 * `bildirimSesi`, `anonsMetni` alanlarina DOKUNMAZ:
 *   - Bu projede kanal degisikligi yogunlugu 'ozel' YAPMAZ (`zamanlamaDegistiMi` yalniz
 *     esik+siklik bakar — spec 4.1). Yani "Yatsi'yi elle susturmus ama yogunlugu hala
 *     'normal'" bir kullanici `yogunluk !== 'ozel'` kapisindan GECER; kanallari ezseydik
 *     onun secimini sessizce geri alirdik ve goc `ozelMatrisYedegi` yazmadigi icin
 *     geri donus de olmazdi.
 *   - Ayni sebeple sesli hucreler goc yoluyla ACILMAZ: sesli anons `USAGE_ALARM` ile
 *     sessiz modu/DND'yi deler, riza gerektirir (`sesliOnayi`) ve o riza yalniz ekranda
 *     `SesliOnayModal` ile alinir. `sesliOnayi` goc tarafindan ne okunur ne yazilir.
 *
 * Tek istisna: diskteki matris YAPISAL OLARAK BOZUKSA korunacak bir sey yoktur →
 * preset'ten sifirdan kurulur (sesli hucreler yine kapali; riza uydurulmaz).
 */
function presetGocunuUygula(
    yogunluk: HatirlatmaYogunlugu,
    mevcutMatris: MuhafizMatrisi
): Partial<MuhafizAyarlari> {
    // 'ozel' (veya diskte bozuk/bilinmeyen yoğunluk): DOKUNMA.
    if (!presetliYogunlukMu(yogunluk)) return {};

    // DONDURULMUS v1 tablo: varsayilanlar sonradan degisti; eski kaydin plani degismemeli.
    const preset = presetOlustur(yogunluk, '', ESKI_PRESET_SEVIYELERI[yogunluk]);
    return {
        esikler: preset.esikler,
        sikliklar: preset.sikliklar,
        // `yogunluk` GECILIR: giris yonlu vakitler cikis tablosunu (45/25/10/3)
        // DEGIL kendi yon tablosunu almali, yoksa goc eskalasyonu tersine cevirir.
        matris: matrisGecerliMi(mevcutMatris)
            ? presetZamanlamasiniUygula(mevcutMatris, preset.seviyeler, yogunluk)
            : presetMatrisiOlustur(preset.seviyeler, false),
    };
}

/**
 * Hazir yogunlugu store'a yazilabilir TAM ayar parcasina cevirir (kurulum sihirbazi).
 *
 * TUZAK (duzeltildi): sihirbaz eskiden preset nesnesini dogrudan spread ediyordu
 * (`...HATIRLATMA_PRESETLERI[y]`) → store'a yalniz `esikler`/`sikliklar` (+ `aciklama`,
 * `ikon` cop alanlari) gidiyor, `matris` ise reducer icinde `eskidenMatriseGoc` ile
 * turetiliyordu; o goc YALNIZ bildirim kanalini acar. Sonuc: sihirbazdan gecen
 * kullanicida sesli preset'lerin anons adimi hic calismiyordu. Artik `matris`
 * preset'ten DOGRUDAN uretilir ve payload'da geldigi icin reducer onu yeniden
 * turetmez (bkz. `muhafizAyarlariniGuncelle`).
 *
 * `sesliOnayi` BIR RIZA KAYDIDIR — UYDURULAMAZ. Yalnizca kullanici sesli anonsun ne
 * yaptigini (sessiz mod/DND'yi deldigini) EKRANDA OKUDUYSA yazilir. Sihirbazin yogunluk
 * adimi bu bilgi kutusunu YALNIZ muhafiz aciksa render eder; muhafizi kapatan kullanici
 * o metni hic gormez → `sesliBilgilendirildi: false` gecilmelidir. Aksi halde kullanici
 * sonradan muhafizi acip preset sectiginde `SesliOnayModal` ATLANIR ve TTS
 * bilgilendirmesiz etkinlesir.
 *
 * @param sesliBilgilendirildi Sesli anons aciklamasi kullaniciya GOSTERILDI mi?
 */
export function presetAyarlariniOlustur(
    yogunluk: Exclude<HatirlatmaYogunlugu, 'ozel'>,
    sesliBilgilendirildi: boolean = true
): Partial<MuhafizAyarlari> {
    const preset = HATIRLATMA_PRESETLERI[yogunluk];
    const sesliVar = presetSesliIceriyorMu(preset.seviyeler);
    const onayVerildi = sesliVar && sesliBilgilendirildi;
    return {
        esikler: preset.esikler,
        sikliklar: preset.sikliklar,
        matris: presetMatrisiOlustur(preset.seviyeler, onayVerildi),
        ...(onayVerildi ? { sesliOnayi: true } : {}),
    };
}

/**
 * Varsayilan muhafiz ayarlari
 *
 * Matris 'normal' preset'inden uretilir ama `sesliIzinVar: false` ile — taze
 * kurulumda kullanici sesli anonsa henuz onay vermemistir.
 *
 * `presetGocuYapildi: true` — taze kurulum ZATEN guncel preset'le basladigi icin goc
 * gereksizdir. Bayrak initialState'te oldugundan, bu state'ten uretilen her disk kaydi
 * (sihirbaz dahil) bayragi tasir → goc yalnizca bayragi olmayan ESKI kayitlarda calisir.
 */
const initialState: MuhafizAyarlari = {
    aktif: false,
    yogunluk: 'normal',
    gelismisMod: false,
    esikler: HATIRLATMA_PRESETLERI.normal.esikler,
    sikliklar: HATIRLATMA_PRESETLERI.normal.sikliklar,
    matris: presetMatrisiOlustur(HATIRLATMA_PRESETLERI.normal.seviyeler, false),
    presetGocuYapildi: true,
    kapaliAdimTemizligiYapildi: true,
};

/**
 * Vakit sayacının başlangıç seçimi (`VAKIT_SAYAC_AYARLARI.sayacBaslangicSeviyesi`) —
 * bir kerelik kapalı adım temizliği sayacın eşiğini korumak için okur. Okunamazsa
 * `undefined` (= 1. hatırlatma; `vakitSayacSlice`'ın yedeğiyle aynı).
 */
async function sayacBaslangicSeviyesiniOku(): Promise<number | undefined> {
    try {
        const ham = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.VAKIT_SAYAC_AYARLARI);
        const seviye = ham ? (JSON.parse(ham) as { sayacBaslangicSeviyesi?: unknown } | null)?.sayacBaslangicSeviyesi : undefined;
        return typeof seviye === 'number' ? seviye : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Muhafiz ayarlarini AsyncStorage'dan yukle
 */
export const muhafizAyarlariniYukle = createAsyncThunk(
    'muhafiz/yukle',
    async () => {
        try {
            const veri = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI);
            if (veri) {
                const parsed = JSON.parse(veri);
                // Eski veriden sadece muhafiz ile ilgili alanlari al.
                // esikler/sikliklar ALAN-BAZLI birlestirilir: diskteki nesne mevcut ama
                // icindeki bir seviyeN eksikse (bozuk/kismi kayit), nesne-duzeyi `??`
                // devreye girmez ve undefined esik/siklik matrise sizardi -> initialState
                // ile spread ederek eksik alanlari doldur.
                const temel = {
                    aktif: parsed.aktif ?? initialState.aktif,
                    yogunluk: parsed.yogunluk ?? initialState.yogunluk,
                    gelismisMod: parsed.gelismisMod ?? initialState.gelismisMod,
                    esikler: { ...initialState.esikler, ...parsed.esikler },
                    sikliklar: { ...initialState.sikliklar, ...parsed.sikliklar },
                };
                // Yapısal olarak bozuk matris (null hücre, sayı olmayan eşik) motorun
                // gördüğüyle AYNI şekilde eski alanlardan türetilir
                // (`muhafizMatrisiniCoz` sözleşmesi) — yoksa ekran motorun hiç
                // kullanmadığı bozuk matrisi gösterir ve `seviyeler`de çöker.
                const hamMatris: MuhafizMatrisi = matrisYapisiGecerliMi(parsed.matris)
                    ? parsed.matris
                    : eskidenMatriseGoc(temel);
                // Eski 'alarm' ses id'si → görünür `acilKanal` alanına taşınır. Burada
                // yapılırsa sonuç DİSKE de yazılır (aşağıdaki `gocGerekli` dalı veya
                // sonraki herhangi bir reducer yazımı) → aciliyet ekranda görünür ve
                // değiştirilebilir olur. Değişiklik yoksa aynı referans döner.
                // FAZ 2: `mod` → `kanallar` göçü de BURADA yapılır. İkisi de
                // değişiklik yoksa AYNI referansı döndürür → gereksiz disk yazımı yok.
                // (`muhafizMatrisiniCoz` ham AsyncStorage okuyan arka plan
                // tüketicileri için aynı göçü ayrıca uygular; bu yol ise sonucu
                // DİSKE yazar → kanallar görünür/değiştirilebilir olur.)
                // Issue #274: eşik TEKİLLİĞİ göçü kanal göçünden SONRA (açık/kapalı
                // ayrımı `kanallar`a bakar); davranışı birebir korur.
                const semaGoclu = esikTekilliginiGoc(
                    modlariKanallaraGoc(eskiAlarmSesiniGoc(hamMatris))
                );
                const sesGocuGerekli = semaGoclu !== hamMatris;

                // Bir kerelik preset göçü: yalnız bayrağı OLMAYAN eski kayıtlarda.
                // 'ozel' yoğunlukta `presetGocunuUygula` boş döner → matris bire bir korunur,
                // ama bayrak yine işaretlenir ki her açılışta tekrar denenmesin (idempotent).
                const gocGerekli = parsed.presetGocuYapildi !== true;
                const goc = gocGerekli ? presetGocunuUygula(temel.yogunluk, semaGoclu) : {};

                // YÖN GÖÇÜ EN SONA: preset göçü de matrisi yazabilir, dolayısıyla
                // sıralama denetimi NİHAİ matris üzerinde yapılmalı. Sahadaki giriş
                // yönlü kayıtlar çıkış sırasındaki (azalan) eşiklerle duruyor →
                // eskalasyon tersine dönmüş durumda; bu göç onları düzeltir.
                const preGocMatris = goc.matris ?? semaGoclu;
                const yonGoclu = yonEsiklerineGoc(preGocMatris, temel.yogunluk);
                const yonGocuGerekli = yonGoclu !== preGocMatris;
                // İçi boş kapalı adımlar BİR KEZ silinir (tekillik göçü gölge adım
                // ürettiği için ondan SONRA). Motor planı değişmez; vakit sayacının
                // başlangıç eşiği kronolojik indeksten okunduğu için temizlik onu
                // KORUR — sayaç seviyesi diskten okunur (yalnız gerektiğinde).
                const temizlikGerekli = parsed.kapaliAdimTemizligiYapildi !== true;
                const sayacSeviyesi = temizlikGerekli ? await sayacBaslangicSeviyesiniOku() : undefined;
                const mevcutMatris = temizlikGerekli
                    ? kapaliVarsayilanAdimlariTemizle(yonGoclu, sayacSeviyesi)
                    : yonGoclu;

                // ÖZEL YEDEK DE GÖÇMELİ: "Özel"e dönmek bu matrisi doğrudan
                // `matris`e yazar. Eski şemada kalsaydı hücrelerde `kanallar`
                // bulunmaz, motor hepsini KAPALI sayar → kullanıcı tek dokunuşla
                // muhafızı sessizce tümden susturmuş olurdu.
                const hamYedek: MuhafizMatrisi | undefined = matrisYapisiGecerliMi(
                    parsed.ozelMatrisYedegi
                )
                    ? parsed.ozelMatrisYedegi
                    : undefined;
                // Yön göçü YEDEĞE DE uygulanmalı: "Özel"e dönmek bu matrisi doğrudan
                // `matris`e yazar → atlanırsa ters eskalasyon tek dokunuşla geri gelir.
                // Tekillik göçü de: tekilliği bozuk yedek `matrisGecerliMi`'den geçmez
                // ve "Özel" seçeneği sessizce kaybolurdu.
                const yedekGoclu = hamYedek
                    ? yonEsiklerineGoc(
                        esikTekilliginiGoc(modlariKanallaraGoc(hamYedek)),
                        temel.yogunluk
                    )
                    : undefined;
                // Temizlik YEDEĞE DE: "Özel"e dönmek boş kapalı adımları geri getirmesin.
                const yedekAday =
                    yedekGoclu && temizlikGerekli ? kapaliVarsayilanAdimlariTemizle(yedekGoclu, sayacSeviyesi) : yedekGoclu;
                const yedek = matrisGecerliMi(yedekAday) ? yedekAday : undefined;
                const yedekGocuGerekli = !!hamYedek && yedek !== hamYedek;

                const sonuc: MuhafizAyarlari = {
                    ...temel,
                    ...goc,
                    // `...goc`tan SONRA: yön göçü nihai matris üzerinde yapıldı.
                    matris: mevcutMatris,
                    // Opsiyonel alanlar AÇIKÇA taşınmalı: `temel`e eklenmezlerse
                    // diske yazılan değer uygulama yeniden açılınca sessizce kaybolur.
                    // ozelMatrisYedegi: `matris` gibi DOĞRULANIR — bozuk/kısmi yedek
                    // ekranda "Özel" butonunu gösterir, dokununca matrise yazılır ve
                    // sayfa `matris[vakit].seviyeler` ile her açılışta çöker.
                    ozelMatrisYedegi: yedek,
                    // sesliOnayi: undefined = henüz onay yok → sesli hücreler açılmaz.
                    sesliOnayi: parsed.sesliOnayi,
                    // alarmOnayi (issue #74): aynı tuzak — taşınmazsa onay her açılışta
                    // kaybolur ve alarm anahtarı her seferinde yeniden onay ister.
                    alarmOnayi: parsed.alarmOnayi === true ? true : undefined,
                    // Gece sessizliği: AÇIKÇA taşınır (opsiyonel alan tuzağı) ve doğrulanır;
                    // alan yoksa undefined = kapalı (mevcut kullanıcı göçle susturulmaz).
                    geceSessizligi: geceSessizliginiNormalize(parsed.geceSessizligi),
                    yoklama: parsed.yoklama === false ? false : undefined,
                    varsayilanOnerisiGoruldu: parsed.varsayilanOnerisiGoruldu === true ? true : undefined,
                    presetGocuYapildi: true,
                    kapaliAdimTemizligiYapildi: true,
                };

                if (gocGerekli || sesGocuGerekli || yedekGocuGerekli || yonGocuGerekli || temizlikGerekli) {
                    // Bayrağı HEMEN diske yaz — yoksa göç her açılışta yeniden çalışır ve
                    // kullanıcının elle yaptığı kanal/ses değişikliklerini sürekli geri alır.
                    // (Reducer'lar da bu anahtara aynı biçimde yazar; tek yazıcı yok.)
                    //
                    // `...parsed` ŞART: bu anahtar tarihsel olarak muhafız dışı alanlar da
                    // taşıyabiliyor (ör. eski kayıtlarda `koordinatlar` — bkz.
                    // `ArkaplanGorevServisi`'nin geriye uyumluluk dalı). Yalnız
                    // `MuhafizAyarlari` alanlarını yazsaydık göç, ilgisiz alanları SİLER;
                    // konumu yalnız burada olan eski kullanıcıda arka plan görevi
                    // varsayılan koordinata düşer → bildirimler yanlış vakitlere planlanır.
                    await AsyncStorage.setItem(
                        DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI,
                        JSON.stringify({ ...parsed, ...sonuc })
                    );
                }
                return sonuc;
            }
            return null;
        } catch (hata) {
            Logger.error('MuhafizSlice', 'Muhafiz ayarlari yuklenemedi', hata);
            return null;
        }
    }
);

/**
 * Muhafiz slice tanimlamasi
 */
const muhafizSlice = createSlice({
    name: 'muhafiz',
    initialState,
    reducers: {
        /**
         * Muhafiz ayarlarini guncelle
         */
        muhafizAyarlariniGuncelle: (state, action: PayloadAction<Partial<MuhafizAyarlari>>) => {
            const yeniState = { ...state, ...action.payload };
            // Faz 1'de matris eski alanlarin (esik/siklik) TUREVI'dir. Eski alanlar
            // degisip matris payload'da GELMEZSE matris'i yeniden turet; aksi halde
            // matris ilk ayar degisikliginde initialState degerlerinde BAYATLAR ve
            // yukleme migrasyonu (parsed.matris dolu oldugu icin) bir daha calismaz.
            // (Faz 2'de UI matris'i dogrudan matrisiGuncelle ile yazacak.)
            if ((action.payload.esikler || action.payload.sikliklar) && !action.payload.matris) {
                yeniState.matris = eskidenMatriseGoc(yeniState);
            }
            AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI, JSON.stringify(yeniState));
            return yeniState;
        },

        /**
         * Muhafiz state'ini sifirla
         */
        muhafizStateSifirla: () => {
            AsyncStorage.removeItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI);
            return initialState;
        },

        /**
         * Vakit x seviye matrisini guncelle
         */
        matrisiGuncelle: (state, action: PayloadAction<MuhafizMatrisi>) => {
            const yeniState = { ...state, matris: action.payload };
            AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI, JSON.stringify(yeniState));
            return yeniState;
        },

        /**
         * 'ozel' yogunluktaki en son matrisi yedekle. Preset'e gecmeden hemen once
         * cagrilir (guvenlik agi) ve kullanici zaten 'ozel' iken her matris
         * degisikliginde cagrilir ki yedek her zaman en guncel ozel hali tutsun.
         */
        ozelMatrisYedegiGuncelle: (state, action: PayloadAction<MuhafizMatrisi | undefined>) => {
            // `undefined` yedeği TEMİZLER: "Geri al" yedeği olmayan bir durumu geri
            // yüklerken değişikliğin yazdığı yedek kalsaydı, daha önce olmayan bir
            // "Özel" seçeneği belirir ve reddedilen matrisi geri getirirdi.
            const yeniState = { ...state, ozelMatrisYedegi: action.payload };
            AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI, JSON.stringify(yeniState));
            return yeniState;
        },

        /**
         * Yedeklenen ozel matrisi geri yukler + yogunlugu 'ozel' yapar. Yedek
         * yoksa VEYA yapisal olarak bozuksa no-op: bozuk yedegi matrise yazmak
         * ekrani (`matris[vakit].seviyeler`) her acilista coken bir duruma sokar
         * ve kurtarma yolu birakmaz.
         */
        ozelYogunluguGeriYukle: (state) => {
            if (!matrisGecerliMi(state.ozelMatrisYedegi)) return state;
            const yeniState: MuhafizAyarlari = {
                ...state,
                matris: state.ozelMatrisYedegi,
                yogunluk: 'ozel',
            };
            AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI, JSON.stringify(yeniState));
            return yeniState;
        },
    },
    extraReducers: (builder) => {
        builder.addCase(muhafizAyarlariniYukle.fulfilled, (state, action) => {
            if (action.payload) {
                return { ...state, ...action.payload };
            }
        });
    },
});

export const {
    muhafizAyarlariniGuncelle,
    muhafizStateSifirla,
    matrisiGuncelle,
    ozelMatrisYedegiGuncelle,
    ozelYogunluguGeriYukle,
} = muhafizSlice.actions;
export default muhafizSlice.reducer;
