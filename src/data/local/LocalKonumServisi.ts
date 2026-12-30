/**
 * AsyncStorage ile konum verilerini yoneten servis
 * SOLID: Single Responsibility - Sadece konum persistence islemleri
 * 
 * Bu servis konumSlice'dan bagimsiz olarak konum verilerini
 * AsyncStorage'da saklamak icin kullanilir.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiYanit } from '../../core/types';
import { Logger } from '../../core/utils/Logger';
import { Depolama } from './Depolama';
import { manuelIlceKoordinatiniDuzelt } from '../../core/konum/ilceKoordinati';

// ==================== TIPLER ====================

/**
 * GPS adres bilgisi
 */
export interface GpsAdres {
    semt: string;
    ilce: string;
    il: string;
}

/**
 * Koordinat bilgisi
 */
export interface Koordinatlar {
    lat: number;
    lng: number;
}

/**
 * Konum modu tipi
 */
export type KonumModu = 'oto' | 'manuel';

/**
 * Konum ayarlari arayuzu
 * AsyncStorage'da saklanan veri yapisi
 */
export interface KonumAyarlari {
    /** Konum modu: oto (GPS) veya manuel (sehir secimi) */
    konumModu: KonumModu;
    /** @deprecated Eski sistem - seciliIlId ve seciliIlceId kullanin */
    seciliSehirId: string;
    /** Secili il ID'si (1-81) */
    seciliIlId: number | null;
    /** Secili ilce ID'si */
    seciliIlceId: number | null;
    /** Secili il adi (gosterim icin) */
    seciliIlAdi: string;
    /** Secili ilce adi (gosterim icin) */
    seciliIlceAdi: string;
    /** GPS konum icin adres bilgisi */
    gpsAdres: GpsAdres | null;
    /** Koordinat bilgisi */
    koordinatlar: Koordinatlar;
    /** Son GPS guncelleme zamani (ISO string) */
    sonGpsGuncellemesi: string | null;
    /** Akilli konum takibi aktif mi (arka plan) */
    akilliTakipAktif: boolean;
    /** Takip hassasiyet profili */
    takipHassasiyeti: TakipHassasiyeti;
    /**
     * Otomatik konum degisince (ilce/il adi degisirse) sessiz bildirim gonderilsin mi.
     * Opsiyonel: eski kayitlarda yoktur ve YOKLUGU "acik" demektir
     * (konumDegisimBildirimiGerekliMi yalniz acik false degerini kapali sayar).
     */
    konumDegisimBildirimi?: boolean;
    /**
     * Konumun ülkesi (ISO 3166-1 alfa-2). Opsiyonel: eski kayıtlarda yoktur; yokluğunda
     * manuel il seçimi Türkiye sayılır, GPS'te koordinattan bulunur (`core/konum/ulkeTespiti`).
     * Hesap yöntemi önerisi ("bölgenizin takvimi") buna bakar.
     */
    ulkeKodu?: string;
    /**
     * Türkiye DIŞINDA elle seçilen şehir (GeoNames). Varken `seciliIlId` null'dır ve
     * `seciliIlAdi` şehir adını taşır (eski ekranlar konumu adıyla göstersin diye).
     */
    dunyaSehri?: DunyaSehriKaydi | null;
}

/** Elle seçilen dünya şehrinin kalıcı özeti. */
export interface DunyaSehriKaydi {
    ad: string;
    ulke: string;
    bolge: string;
    saatDilimi: string;
}

// ==================== SABITLER ====================

import { DEPOLAMA_ANAHTARLARI, VARSAYILAN_TAKIP_HASSASIYETI } from '../../core/constants/UygulamaSabitleri';
import type { TakipHassasiyeti } from '../../core/constants/UygulamaSabitleri';

/** Depolama anahtari */
const KONUM_DEPOLAMA_ANAHTARI = DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI;

/**
 * Varsayilan konum ayarlari (Istanbul)
 */
export const VARSAYILAN_KONUM_AYARLARI: KonumAyarlari = {
    konumModu: 'manuel',
    seciliSehirId: '34',
    seciliIlId: 34,
    seciliIlceId: null,
    seciliIlAdi: 'Istanbul',
    seciliIlceAdi: '',
    gpsAdres: null,
    koordinatlar: {
        lat: 41.0082,
        lng: 28.9784,
    },
    sonGpsGuncellemesi: null,
    akilliTakipAktif: false,
    takipHassasiyeti: VARSAYILAN_TAKIP_HASSASIYETI,
    konumDegisimBildirimi: true,
};

// ==================== SERVIS FONKSIYONLARI ====================

/**
 * Konum ayarlarini AsyncStorage'dan getirir
 * @returns Konum ayarlari veya varsayilan degerler
 */
export const localKonumAyarlariniGetir = async (): Promise<ApiYanit<KonumAyarlari>> => {
    try {
        Logger.info('LocalKonumServisi', 'AsyncStorage\'dan yukleniyor...');
        const veri = await AsyncStorage.getItem(KONUM_DEPOLAMA_ANAHTARI);

        if (!veri) {
            Logger.info('LocalKonumServisi', 'Kayitli veri bulunamadi, varsayilan degerler donduruluyor');
            return {
                basarili: true,
                veri: null as unknown as KonumAyarlari, // null dondurup slice'in varsayilan kullanmasini sagliyoruz
            };
        }

        const parsed = JSON.parse(veri) as KonumAyarlari;
        Logger.info('LocalKonumServisi', 'Yuklenen veri:', { mod: parsed.konumModu, il: parsed.seciliIlAdi });

        // GÖÇ: eski sürümler manuel ilçe seçimine İL MERKEZİNİN koordinatını yazıyordu.
        // İdempotent (bayrak yok); düzeltme diske de yazılır ki ham AsyncStorage okuyan arka
        // plan tüketicileri (konum yayması, görevler) aynı koordinatı görsün.
        const duzeltilmis = manuelIlceKoordinatiniDuzelt(parsed);
        if (duzeltilmis !== parsed) {
            Logger.info('LocalKonumServisi', 'Ilce koordinati ilce merkezine duzeltildi', {
                il: parsed.seciliIlAdi,
                ilce: parsed.seciliIlceAdi,
            });
            try {
                // Arada yazan olduysa dokunma: düzeltme bir sonraki okumada yeniden denenir.
                await Depolama.hamGuncelle(KONUM_DEPOLAMA_ANAHTARI, (ham) => (ham === veri ? JSON.stringify(duzeltilmis) : null));
            } catch (yazmaHatasi) {
                // Yazılamasa da bu oturum doğru koordinatla çalışır; bir sonraki okumada yeniden denenir.
                Logger.warn('LocalKonumServisi', 'Ilce koordinat duzeltmesi diske yazilamadi:', yazmaHatasi);
            }
        }

        return {
            basarili: true,
            veri: duzeltilmis,
        };
    } catch (error) {
        Logger.error('LocalKonumServisi', 'Konum ayarlari yuklenemedi:', error);
        return {
            basarili: false,
            hata: error instanceof Error ? error.message : 'Bilinmeyen hata',
        };
    }
};

/**
 * Konum ayarlarini AsyncStorage'a kaydeder
 * @param ayarlar Kaydedilecek konum ayarlari
 */
export const localKonumAyarlariniKaydet = async (
    ayarlar: KonumAyarlari
): Promise<ApiYanit<void>> => {
    try {
        Logger.info('LocalKonumServisi', 'Kaydediliyor:', { mod: ayarlar.konumModu, il: ayarlar.seciliIlAdi });
        // ŞİMDİ dizeye çevrilir: reducer buraya Immer taslağı verir, kuyruk sırası gelince taslak ölmüş olur.
        await Depolama.hamYaz(KONUM_DEPOLAMA_ANAHTARI, JSON.stringify(ayarlar));
        Logger.info('LocalKonumServisi', 'Kayit basarili');

        return { basarili: true };
    } catch (error) {
        Logger.error('LocalKonumServisi', 'Kayit hatasi:', error);
        return {
            basarili: false,
            hata: error instanceof Error ? error.message : 'Bilinmeyen hata',
        };
    }
};

/**
 * OTOMATİK konum yazımı: `yama`yı kaydın yazım ANINDAKİ hâline uygular. Okuma ile yazma
 * arasında GPS/adres sorgusu saniyeler sürer; kullanıcı o arada elle şehir seçtiyse (ya da
 * kayıt silindiyse) HİÇBİR ŞEY yazılmaz, başka bir ayarı değiştirdiyse o ayar korunur.
 * @returns yazıldıysa true
 */
export const otoKonumKaydiniYamala = async (yama: Record<string, unknown>): Promise<boolean> => {
    const yazilan = await Depolama.hamGuncelle(KONUM_DEPOLAMA_ANAHTARI, (ham) => {
        const kayit = ham ? JSON.parse(ham) : null;
        return kayit?.konumModu === 'oto' ? JSON.stringify({ ...kayit, ...yama }) : null;
    });
    return yazilan !== null;
};

/**
 * Koordinattan bulunan ülkeyi kayda ekler (tespit pahalıdır, bir kez yapılsın). Konum arada
 * değiştiyse ya da ülke zaten yazıldıysa dokunmaz.
 * @returns yazıldıysa true
 */
export const tespitEdilenUlkeyiYaz = async (koordinat: Koordinatlar, ulkeKodu: string): Promise<boolean> => {
    const yazilan = await Depolama.hamGuncelle(KONUM_DEPOLAMA_ANAHTARI, (ham) => {
        const kayit = ham ? (JSON.parse(ham) as Partial<KonumAyarlari>) : null;
        const ayniKonum = kayit?.koordinatlar?.lat === koordinat.lat && kayit?.koordinatlar?.lng === koordinat.lng;
        return kayit?.konumModu === 'oto' && ayniKonum && !kayit.ulkeKodu ? JSON.stringify({ ...kayit, ulkeKodu }) : null;
    });
    return yazilan !== null;
};

/**
 * Konum verilerini tamamen temizler
 * Fabrika ayarlarina donmek icin kullanilir
 */
export const localKonumVerileriniTemizle = async (): Promise<ApiYanit<void>> => {
    try {
        await Depolama.sil(KONUM_DEPOLAMA_ANAHTARI);
        Logger.info('LocalKonumServisi', 'Konum verileri temizlendi');
        return { basarili: true };
    } catch (error) {
        Logger.error('LocalKonumServisi', 'Temizleme hatasi:', error);
        return {
            basarili: false,
            hata: error instanceof Error ? error.message : 'Bilinmeyen hata',
        };
    }
};
