/**
 * Guncelleme Servisi
 *
 * Uygulama guncelleme kontrolu icin provider tabanli mimari.
 * Su an GitHub Releases destekler, ileride Google Play ve App Store
 * kaynaklari kolayca eklenebilir.
 *
 * Ozellikler:
 * - Provider pattern ile genisletilebilir kaynak destegi
 * - Offline-aware: ag baglantisi yoksa sessizce atlar
 * - Akilli onbellekleme: gereksiz API cagrilarindan kacinir
 * - Erteleme destegi: kullanici "Sonra" dedikten sonra belirli sure gostermez
 */

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { guncellemeKontroluErtelensinMi } from '../../core/sistem/sistemDurumu';
import { sistemKosullariniOku } from './SistemKosullariServisi';
import { Logger } from '../../core/utils/Logger';
import { metin } from '../../core/dil/aktifDil';
import { versiyonKarsilastir } from '../../core/utils/versiyonKarsilastir';
import {
  UYGULAMA,
  GUNCELLEME_SABITLERI,
  GuncellemeKaynagiTipi,
} from '../../core/constants/UygulamaSabitleri';
import { PlayStoreModulu } from './PlayStoreGuncellemeModulu';
import { PlayStoreGuncellemeKaynagi } from './PlayStoreGuncellemeKaynagi';

// ==================== TIPLER ====================

/**
 * Guncelleme bilgisi
 */
export interface GuncellemeBilgisi {
  /** Yeni versiyon numarasi (mantik/erteleme icin; Play Store'da versionCode) */
  yeniVersiyon: string;
  /**
   * Kullaniciya gosterilecek temiz surum etiketi (opsiyonel).
   * Play Store gibi semantik surum adi alinamayan kaynaklarda "Yeni sürüm" gibi
   * bir metin tutulur; UI bunu varsa `v{yeniVersiyon}` yerine gosterir.
   */
  yeniVersiyonEtiketi?: string;
  /** Mevcut versiyon numarasi */
  mevcutVersiyon: string;
  /** Degisiklik notlari */
  degisiklikNotlari: string;
  /** Indirme/guncelleme baglantisi */
  indirmeBaglantisi: string;
  /** Yayinlanma tarihi */
  yayinTarihi: string;
  /** Guncelleme kaynagi */
  kaynak: GuncellemeKaynagiTipi;
  /** Zorunlu guncelleme mi */
  zorunluMu: boolean;
}

/**
 * Guncelleme kontrol sonucu
 */
export interface GuncellemeKontrolSonucu {
  /** Guncelleme mevcut mu */
  guncellemeMevcut: boolean;
  /** Guncelleme bilgisi (mevcut ise) */
  bilgi: GuncellemeBilgisi | null;
  /** Kullanici bu surume "Sonra" dedi ve sure dolmadi: surum bilinir ama kart acilmaz */
  ertelendi?: boolean;
  /** Kaynaga ulasilamadi: "guncel" DEMEK DEGILDIR, onbellege yazilmaz */
  basarisiz?: boolean;
}

/**
 * Onbellek durumu (AsyncStorage'da saklanir)
 */
interface GuncellemeOnbellek {
  /** Son kontrol zamani (timestamp) */
  sonKontrolZamani: number;
  /** Son kontrol sonucu */
  sonSonuc: GuncellemeKontrolSonucu;
  /** Kullanicinin erteledigi versiyon */
  ertelenenVersiyon: string | null;
  /** Erteleme zamani (timestamp) */
  ertelemeZamani: number | null;
}

// ==================== GUNCELLEME KAYNAGI ARAYUZU ====================

/**
 * Guncelleme kaynagi arayuzu
 * Yeni kaynaklar (Play Store, App Store) bu arayuzu uygulayarak eklenir
 */
export interface GuncellemeKaynagi {
  /** Kaynak tipi */
  readonly tip: GuncellemeKaynagiTipi;
  /** Bu platformda destekleniyor mu */
  destekleniyor(): boolean;
  /** En son surumu kontrol et */
  enSonSurumuKontrolEt(): Promise<GuncellemeKontrolSonucu>;
}

// ==================== GITHUB GUNCELLEME KAYNAGI ====================

/**
 * GitHub Releases API uzerinden guncelleme kontrolu
 */
export class GitHubGuncellemeKaynagi implements GuncellemeKaynagi {
  readonly tip: GuncellemeKaynagiTipi = 'github';
  private readonly repoAdresi: string;

  constructor(repoAdresi: string = UYGULAMA.GITHUB_REPO) {
    this.repoAdresi = repoAdresi;
  }

  destekleniyor(): boolean {
    // iOS'TA KAPALI — App Store reddi sebebi (yaşanmadan önce kapatıldı).
    // Bu kaynak release varliklarindan APK baglantisi ya da GitHub release
    // sayfasi sunar; iOS'ta uygulamanin kendi disinda bir dagitim kanalina
    // yonlendirmek App Review'da reddedilir ve zaten calismaz (iOS APK
    // kuramaz). iOS'ta guncelleme App Store'un isidir; yerine bir sey KONMAZ.
    return Platform.OS === 'android';
  }

  async enSonSurumuKontrolEt(): Promise<GuncellemeKontrolSonucu> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GUNCELLEME_SABITLERI.API_ZAMAN_ASIMI);

    try {
      const yanit = await fetch(
        `https://api.github.com/repos/${this.repoAdresi}/releases/latest`,
        {
          headers: {
            'Accept': 'application/vnd.github.v3+json',
          },
          signal: controller.signal,
        }
      );

      if (!yanit.ok) {
        clearTimeout(timeoutId);
        Logger.warn('GuncellemeServisi', `GitHub API hatasi: ${yanit.status}`);
        return { guncellemeMevcut: false, bilgi: null, basarisiz: true };
      }

      const veri = await yanit.json();
      clearTimeout(timeoutId);
      const yeniVersiyon = (veri.tag_name || '').replace(/^v/, '');
      const mevcutVersiyon = UYGULAMA.VERSIYON;

      if (!yeniVersiyon) {
        return { guncellemeMevcut: false, bilgi: null };
      }

      const guncellemeMevcut = versiyonKarsilastir(yeniVersiyon, mevcutVersiyon) > 0;

      if (!guncellemeMevcut) {
        return { guncellemeMevcut: false, bilgi: null };
      }

      // Platform'a uygun indirme baglantisi bul
      const indirmeBaglantisi = this.indirmeBaglantisiBul(veri);

      return {
        guncellemeMevcut: true,
        bilgi: {
          yeniVersiyon,
          mevcutVersiyon,
          degisiklikNotlari: this.degisiklikNotlariniDuzenle(veri.body || ''),
          indirmeBaglantisi,
          yayinTarihi: veri.published_at || '',
          kaynak: 'github',
          zorunluMu: false,
        },
      };
    } catch (hata: any) {
      clearTimeout(timeoutId);

      if (hata?.name === 'AbortError') {
        Logger.warn('GuncellemeServisi', 'GitHub API zaman asimi');
      } else {
        Logger.warn('GuncellemeServisi', 'GitHub API hatasi:', hata?.message);
      }

      return { guncellemeMevcut: false, bilgi: null, basarisiz: true };
    }
  }

  /**
   * Platform'a uygun APK/IPA indirme baglantisi bul
   * Bulamazsa veya baglanti guvenilir degilse release sayfasina yonlendir
   *
   * Guvenlik: API'den gelen tum URL'ler guvenilirSurumBaglantisiMi() ile dogrulanir
   * (ana bilgisayar + BU deponun `/releases` yolu). Dogrulamayi gecemeyen URL'ler
   * (manipule edilmis/phishing, baska deponun APK'si) otomatik olarak sabit release
   * sayfasi fallback'ine dusuler.
   */
  private indirmeBaglantisiBul(releaseVeri: any): string {
    const assets = releaseVeri.assets || [];
    // html_url da guvenilir olmayabilir — fallback olarak sabit URL kullan
    const sabitFallback = `https://github.com/${this.repoAdresi}/releases/latest`;
    const releaseSayfasi = releaseVeri.html_url || sabitFallback;

    if (Platform.OS === 'android') {
      const apk = assets.find(
        (a: any) => a.name?.toLowerCase().endsWith('.apk')
      );
      if (apk?.browser_download_url) {
        // APK baglantisini dogrula: yalniz bu deponun release yolu kabul edilir
        if (guvenilirSurumBaglantisiMi(apk.browser_download_url, this.repoAdresi)) {
          return apk.browser_download_url;
        }
        // Guvenilmez APK baglantisi — sabit fallback'e dus
        Logger.warn('GuncellemeServisi', 'APK baglantisi guvenilmez, release sayfasina yonlendiriliyor');
        return sabitFallback;
      }
    }

    // Release sayfasini da dogrula; guvenilmezse sabit fallback kullan
    if (guvenilirSurumBaglantisiMi(releaseSayfasi, this.repoAdresi)) {
      return releaseSayfasi;
    }
    Logger.warn('GuncellemeServisi', 'Release sayfasi baglantisi guvenilmez, sabit URL kullaniliyor');
    return sabitFallback;
  }

  /**
   * GitHub release notlarini temizle ve kisalt
   * Yeni ozellikleri ve bug fixleri anlamli sekilde formatla
   */
  private degisiklikNotlariniDuzenle(ham: string): string {
    if (!ham) return '';

    const satirlar = ham.split('\n');
    const yeniOzellikler: string[] = [];
    const hatalar: string[] = [];
    let aktifBolum: 'added' | 'fixed' | 'changed' | null = null;

    // Gereksiz satirlari filtrelemek icin pattern'ler (satirin basindan kontrol edilir)
    const gereksizPatternler = [
      /^merge pull request/i,
      /^merge pr/i,
      /^pr bot/i,
    ];

    // Bolum basligini tespit et (### ile baslayan satirlarda anahtar kelime ara)
    const bolumTespitEt = (satir: string): 'added' | 'fixed' | 'changed' | null => {
      const alt = satir.toLowerCase();
      if (!alt.startsWith('###')) return null;
      if (alt.includes('added') || alt.includes('yeni özellik')) return 'added'; // dil-haric: sürüm notu ayrıştırma anahtarı
      if (alt.includes('fixed') || alt.includes('hata')) return 'fixed';
      if (alt.includes('changed') || alt.includes('refactor')) return 'changed';
      return null;
    };

    for (const satir of satirlar) {
      const temizSatir = satir.trim();

      // Bolum basliklarini tespit et
      const tespit = bolumTespitEt(temizSatir);
      if (tespit !== null) {
        aktifBolum = tespit;
        continue;
      }

      // Liste elemanlarini isle ("- " / "* "); ayirici cizgi ("---") madde degildir
      if (/^[-*]\s/.test(temizSatir)) {
        // Ekip ici izler ekrana cikmaz: "**kapsam**: " on eki, "(#123)" istek numarasi, kalin isareti
        const icerik = temizSatir
          .substring(1)
          .trim()
          .replace(/^\*\*[^*]+\*\*:\s*/, '')
          .replace(/\s*\(#\d+\)/g, '')
          .replace(/\*\*/g, '');
        if (!icerik) continue;

        // Gereksiz satirlari atla (satirin basindan kontrol et)
        const gereksizMi = gereksizPatternler.some(pattern =>
          pattern.test(icerik)
        );
        if (gereksizMi) continue;

        if (aktifBolum === 'added') {
          yeniOzellikler.push(icerik);
        } else if (aktifBolum === 'fixed') {
          hatalar.push(icerik);
        }
      }
    }

    // Sonuc metnini olustur
    const parcalar: string[] = [];

    if (yeniOzellikler.length > 0) {
      parcalar.push(metin().genel.guncelleme.yeniOzellikler);
      yeniOzellikler.forEach(ozellik => {
        parcalar.push(`• ${ozellik}`);
      });
    }

    if (hatalar.length > 0) {
      if (parcalar.length > 0) parcalar.push(''); // Bos satir ekle
      parcalar.push(metin().genel.guncelleme.hatalarGiderildi);
    }

    const sonuc = parcalar.join('\n').trim();

    // Hala bos ise, ham metni temizleyerek dondur (fallback)
    if (!sonuc) {
      return ham
        .replace(/^#+\s*/gm, '')
        .replace(/\*\*/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, 500);
    }

    return sonuc.slice(0, 500);
  }
}

// ==================== ANA SERVIS ====================

/** Basarisiz denetimden sonra otomatik denetimin bekledigi sure (elle denetim beklemez) */
const BASARISIZ_BEKLEME_MS = 15 * 60 * 1000;

/**
 * Guncelleme Servisi (Singleton)
 *
 * Kullanim:
 * ```typescript
 * const servis = GuncellemeServisi.getInstance();
 * const sonuc = await servis.guncellemeKontrolEt();
 * ```
 */
export class GuncellemeServisi {
  private static instance: GuncellemeServisi | null = null;
  private kaynaklar: GuncellemeKaynagi[] = [];
  private onbellek: GuncellemeOnbellek | null = null;
  /** Kurulum kaynağı tespit edildi mi (lazy init) */
  private kurulumKaynagiTespitEdildi: boolean = false;
  /** Son basarisiz denetim (yalniz bellekte): otomatik denetim kaynagi pes pese yoklamasin */
  private sonBasarisizZamani: number | null = null;

  private constructor() {
    // Varsayilan olarak GitHub kaynagini ekle
    // guncellemeKontrolEt() ilk cagrildiginda Play Store tespiti yapilir
    this.kaynaklar.push(new GitHubGuncellemeKaynagi());
  }

  public static getInstance(): GuncellemeServisi {
    if (GuncellemeServisi.instance === null) {
      GuncellemeServisi.instance = new GuncellemeServisi();
    }
    return GuncellemeServisi.instance;
  }

  /**
   * Test icin instance'i sifirla
   */
  public static resetInstance(): void {
    GuncellemeServisi.instance = null;
  }

  /**
   * Yeni guncelleme kaynagi ekle
   * Ileride Play Store veya App Store kaynagi eklenebilir
   */
  public kaynakEkle(kaynak: GuncellemeKaynagi): void {
    // Ayni tipte kaynak varsa degistir
    this.kaynaklar = this.kaynaklar.filter(k => k.tip !== kaynak.tip);
    this.kaynaklar.push(kaynak);
  }

  /**
   * Kurulum kaynağını tespit ederek uygun provider'ı seç (lazy, sadece bir kez çalışır)
   *
   * Play Store'dan kurulduysa: PlayStoreGuncellemeKaynagi aktif, GitHub kaldırılır
   * Sideload/APK ile kurulduysa: GitHub provider korunur
   */
  private async kurulumKaynagiTespitEt(): Promise<void> {
    if (this.kurulumKaynagiTespitEdildi) return;
    this.kurulumKaynagiTespitEdildi = true;

    try {
      const kaynak = await PlayStoreModulu.kurulumKaynagiGetir();
      Logger.info('GuncellemeServisi', `Kurulum kaynağı: ${kaynak}`);

      if (kaynak === 'play_store') {
        // GitHub provider'ı kaldır, Play Store provider'ını ekle
        this.kaynaklar = [new PlayStoreGuncellemeKaynagi()];
        Logger.info('GuncellemeServisi', 'Play Store provider aktif edildi');
      } else if (kaynak === 'baska_magaza') {
        // Öbür mağazalar uygulamanın kendini mağaza dışından güncellemesini yasaklar.
        this.kaynaklar = [];
      }
      // sideload veya unknown → mevcut GitHub provider korunur
    } catch (hata) {
      Logger.warn('GuncellemeServisi', 'Kurulum kaynağı tespit hatası:', hata);
      // Hata durumunda GitHub provider korunur
    }
  }

  /**
   * Guncelleme kontrol et
   * Onbellek, erteleme ve ag durumunu otomatik yonetir
   *
   * @param zorla - Onbellek ve ertelemeyi atlayarak zorla kontrol et
   */
  public async guncellemeKontrolEt(zorla: boolean = false): Promise<GuncellemeKontrolSonucu> {
    try {
      // Kurulum kaynağını tespit et (ilk çalışmada Play Store/GitHub seçimi yapılır)
      await this.kurulumKaynagiTespitEt();
      if (this.kaynaklar.length === 0) return { guncellemeMevcut: false, bilgi: null };

      // Onbellegi yukle
      await this.onbellegiYukle();

      // Play Store provider'i Play Core'un YEREL ve GUNCEL durumunu kullanir.
      // Onbellek "bayat" tespiti yapilamadigindan (versionCode semantik degil,
      // guncelleme sonrasi tespit edilemiyor) eski "guncelleme var" sonucu takilip
      // kalabiliyordu. Cozum: Play Store aktifken onbellek kisa devresini ATLA ve
      // her zaman taze sorgula. GitHub icin ag maliyetli oldugundan onbellek korunur.
      const playStoreAktif = this.kaynaklar.some(
        (k) => k.tip === 'playstore' && k.destekleniyor()
      );

      if (!playStoreAktif && !zorla) {
        // Erteleme kontrolu: erteleme sureci devam ediyorsa VE cache bayat degilse
        if (this.ertelemeSurecindeMi() && !this.onbellekBayatMi()) {
          const sonSonuc = this.onbellek?.sonSonuc || { guncellemeMevcut: false, bilgi: null };
          return { ...sonSonuc, ertelendi: this.onbellek?.ertelenenVersiyon === sonSonuc.bilgi?.yeniVersiyon };
        }

        // Onbellek gecerli mi kontrol et
        if (this.onbellekGecerliMi()) {
          return this.onbellek!.sonSonuc;
        }

        if (this.sonBasarisizZamani !== null && Date.now() - this.sonBasarisizZamani < BASARISIZ_BEKLEME_MS) {
          return this.basarisizSonuc();
        }
      }

      // Ag baglantisi kontrolu yalnizca GitHub icin (Play Core kendi baglantisini yonetir)
      if (!playStoreAktif) {
        const agDurumu = await NetInfo.fetch();
        if (!agDurumu.isConnected) {
          Logger.info('GuncellemeServisi', 'Cevrimdisi - kontrol atlaniyor');
          return this.basarisizSonuc();
        }

        // Ölçülen ağda / Veri Tasarrufu ya da Düşük Veri Modu açıkken otomatik kontrol
        // Wi-Fi'ye ertelenir (elle kontrol ve bir haftadan eski önbellek ERTELENMEZ).
        const sistem = await sistemKosullariniOku();
        if (
          guncellemeKontroluErtelensinMi({
            sistem,
            zorla,
            sonKontrolMs: this.onbellek?.sonKontrolZamani ?? null,
            simdiMs: Date.now(),
          })
        ) {
          Logger.info('GuncellemeServisi', 'Kisitli/olculen ag - kontrol Wi-Fi icin ertelendi');
          return this.onbellek?.sonSonuc || { guncellemeMevcut: false, bilgi: null };
        }
      }

      // Desteklenen kaynaklardan kontrol et
      const sonuc = await this.kaynaklardanKontrolEt();
      if (sonuc.basarisiz) {
        this.sonBasarisizZamani = Date.now();
        return this.basarisizSonuc();
      }
      this.sonBasarisizZamani = null;

      // Gercek durumu onbellege kaydet
      await this.onbellegeKaydet(sonuc);

      // Play Store: kullanici bu surumu "Sonra" dediyse ve erteleme suresi dolmadiysa
      // banner'i bastir (gercek durum cache'e yazildi; manuel/zorla kontrol gosterir)
      if (
        playStoreAktif &&
        !zorla &&
        sonuc.guncellemeMevcut &&
        this.ertelemeSurecindeMi() &&
        this.onbellek?.ertelenenVersiyon === sonuc.bilgi?.yeniVersiyon
      ) {
        return { guncellemeMevcut: false, bilgi: null };
      }

      return sonuc;
    } catch (hata) {
      Logger.error('GuncellemeServisi', 'Guncelleme kontrol hatasi:', hata);
      return { guncellemeMevcut: false, bilgi: null, basarisiz: true };
    }
  }

  /** Denetlenemedi: daha once bulunan (bayat olmayan) guncelleme korunur. */
  private basarisizSonuc(): GuncellemeKontrolSonucu {
    const eski = this.onbellekBayatMi() ? null : this.onbellek?.sonSonuc;
    return { guncellemeMevcut: false, bilgi: null, ...eski, basarisiz: true };
  }

  /**
   * Kullanici guncellemeyi ertelediginde cagrilir
   */
  public async guncellemeErtele(versiyon: string): Promise<void> {
    await this.onbellegiYukle();

    if (this.onbellek) {
      this.onbellek.ertelenenVersiyon = versiyon;
      this.onbellek.ertelemeZamani = Date.now();
    } else {
      this.onbellek = {
        sonKontrolZamani: Date.now(),
        sonSonuc: { guncellemeMevcut: false, bilgi: null },
        ertelenenVersiyon: versiyon,
        ertelemeZamani: Date.now(),
      };
    }

    await this.onbellegiSakla();
  }

  // ==================== YARDIMCI METODLAR ====================

  /**
   * Desteklenen kaynaklardan sirasyla kontrol et
   * Ilk basarili sonucu dondurur
   */
  private async kaynaklardanKontrolEt(): Promise<GuncellemeKontrolSonucu> {
    let basarisiz = false;
    for (const kaynak of this.kaynaklar) {
      if (!kaynak.destekleniyor()) {
        continue;
      }

      try {
        const sonuc = await kaynak.enSonSurumuKontrolEt();
        if (sonuc.guncellemeMevcut) {
          return sonuc;
        }
        if (sonuc.basarisiz) basarisiz = true;
      } catch (hata) {
        basarisiz = true;
        Logger.warn('GuncellemeServisi', `${kaynak.tip} kaynagi hatasi:`, hata);
      }
    }

    return basarisiz ? { guncellemeMevcut: false, bilgi: null, basarisiz } : { guncellemeMevcut: false, bilgi: null };
  }

  /**
   * Erteleme sureci devam ediyor mu?
   */
  private ertelemeSurecindeMi(): boolean {
    if (!this.onbellek?.ertelemeZamani || !this.onbellek?.ertelenenVersiyon) {
      return false;
    }

    const gecenSure = Date.now() - this.onbellek.ertelemeZamani;
    return gecenSure < GUNCELLEME_SABITLERI.ERTELEME_SURESI;
  }

  /**
   * Onbellekteki guncelleme sonucu bayat mi?
   *
   * Cache'deki "yeni versiyon" mevcut uygulama versiyonuna esit veya
   * daha eskiyse bayat kabul edilir (kullanici uygulamayi guncelledi).
   *
   * Not: Play Store guncellemeleri "versionCode:XX" formatinda yeniVersiyon
   * dondurur; semantik versiyon karsilastirmasi yapilamaz. Bu durumda
   * onbellek hic zaman bayat sayilmaz (6 saatlik TTL ile yonetilir).
   */
  private onbellekBayatMi(): boolean {
    const bilgi = this.onbellek?.sonSonuc?.bilgi;
    if (!bilgi) return false;
    // Play Store guncelleme versiyonu versionCode tabanlidir — semantik karsilastirma yapma
    if (bilgi.kaynak === 'playstore') return false;
    return versiyonKarsilastir(bilgi.yeniVersiyon, UYGULAMA.VERSIYON) <= 0;
  }

  /**
   * Onbellek hala gecerli mi?
   *
   * Cache gecersiz kabul edilir eger:
   * 1. Zaman asimi gectiyse (6 saat)
   * 2. Cache'deki "yeni versiyon" artik mevcut uygulama versiyonu ise
   *    (kullanici uygulamayi guncelledi)
   */
  private onbellekGecerliMi(): boolean {
    if (!this.onbellek?.sonKontrolZamani) {
      return false;
    }

    const gecenSure = Date.now() - this.onbellek.sonKontrolZamani;
    const zamanGecerli = gecenSure < GUNCELLEME_SABITLERI.KONTROL_ARALIGI;

    // Eger cache'de bir guncelleme bilgisi varsa ve bu guncelleme
    // mevcut uygulama versiyonuna esit veya daha eskiyse, cache'i gecersiz kil.
    if (this.onbellekBayatMi()) {
      return false;
    }

    return zamanGecerli;
  }

  /**
   * Onbellegi AsyncStorage'dan yukle
   */
  private async onbellegiYukle(): Promise<void> {
    if (this.onbellek) return;

    try {
      const veri = await AsyncStorage.getItem(GUNCELLEME_SABITLERI.DEPOLAMA_ANAHTARI);
      if (veri) {
        this.onbellek = JSON.parse(veri);
      }
    } catch (hata) {
      Logger.warn('GuncellemeServisi', 'Onbellek yuklenemedi:', hata);
    }
  }

  /**
   * Sonucu onbellege kaydet
   */
  private async onbellegeKaydet(sonuc: GuncellemeKontrolSonucu): Promise<void> {
    this.onbellek = {
      sonKontrolZamani: Date.now(),
      sonSonuc: sonuc,
      ertelenenVersiyon: this.onbellek?.ertelenenVersiyon || null,
      ertelemeZamani: this.onbellek?.ertelemeZamani || null,
    };

    await this.onbellegiSakla();
  }

  /**
   * Onbellegi AsyncStorage'a yaz
   */
  private async onbellegiSakla(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        GUNCELLEME_SABITLERI.DEPOLAMA_ANAHTARI,
        JSON.stringify(this.onbellek)
      );
    } catch (hata) {
      Logger.warn('GuncellemeServisi', 'Onbellek kaydedilemedi:', hata);
    }
  }
}

// ==================== YARDIMCI FONKSIYONLAR ====================

// Saf sürüm karşılaştırıcı çekirdekte yaşar (Neler Yeni de kullanır); eski içe aktarma yolu korunur.
export { versiyonKarsilastir };

/** Guncelleme indirme baglantilari icin guvenilir domainler */
const GUVENILIR_DOMAINLER = [
  'github.com',
  'objects.githubusercontent.com',
  'play.google.com',
  'apps.apple.com',
];

/**
 * Kesin sözdizimli `https://<ana bilgisayar>[:443]<yol>` biçimi: ana bilgisayar
 * yalnız küçük harf, rakam, `-` ve `.` içerir ve ardından ya bitiş ya da `/`, `?`,
 * `#` gelir. `URL` sınıfı BİLEREK kullanılmaz: çalışma anındaki RN polyfill'i
 * (`react-native/Libraries/Blob/URL.js`) ana bilgisayarı `(?:[^@]+@)?` ile ayrıştırır
 * ve `https://evil.com/@github.com/a.apk` için `github.com` döndürür, oysa sistem
 * tarayıcısı `evil.com`'u açar. Jest Node'un WHATWG `URL`'ini kullandığı için bu
 * fark testte görünmezdi (denetim D-22).
 */
const GUVENILIR_URL_DESENI = /^https:\/\/([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::443)?(?:[/?#]|$)/;

/** Görünür ASCII (0x21–0x7E); boşluk, kontrol ve ASCII dışı karakter içermez. */
const GORUNUR_ASCII = /^[\x21-\x7e]+$/;

/**
 * Indirme baglantisinin guvenilir bir domaine ait olup olmadigini kontrol et
 * API'den gelen URL'lerin phishing icin manipule edilmediginden emin olur.
 *
 * Kullanıcı bilgisi (`@`), ters eğik çizgi, boşluk/kontrol ve ASCII dışı karakter
 * taşıyan bağlantı KOŞULSUZ reddedilir: hiçbir meşru indirme bağlantısı bunları
 * taşımaz, ayrıştırıcılar arası farkların hepsi de buradan doğar.
 */
export function guvenilirBaglantiMi(url: string): boolean {
  if (typeof url !== 'string' || url.length > 2048) return false;
  if (!GORUNUR_ASCII.test(url) || url.includes('@') || url.includes('\\')) return false;
  const eslesme = GUVENILIR_URL_DESENI.exec(url);
  if (!eslesme) return false;
  // Alt alan adı KABUL EDİLMEZ (denetim B-6): `kotu.github.com` gibi adlar listedeki
  // hizmetin kendisi değildir; meşru bağlantıların hepsi tam bu ana bilgisayarları taşır.
  return GUVENILIR_DOMAINLER.includes(eslesme[1]);
}

/** Yol parçası: harf, rakam ve `. _ + ~ -`. Yüzde kodlaması (`%2e`, `%2f`) BİLEREK yok. */
const GUVENLI_YOL_PARCASI = /^[A-Za-z0-9._+~-]+$/;
/** `https://<ana bilgisayar>[:443]` ardından yol, sorgu ve parça (ayrıştırma `URL` sınıfı olmadan). */
const SURUM_URL_DESENI = /^https:\/\/([a-z0-9.-]+)(?::443)?(\/[^?#]*)?(\?[^#]*)?(#.*)?$/;
/** App Store uygulama sayfası: `/app/...` ya da `/tr/app/...`. */
const APP_STORE_YOLU = /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?app\//;

/** ASCII harfleri küçültür (A–Z → a–z); `toLowerCase` Türkçe İ/ı tuzağı yüzünden kullanılmaz. */
function asciiKucuk(metinDegeri: string): string {
  let sonuc = '';
  for (let i = 0; i < metinDegeri.length; i++) {
    const kod = metinDegeri.charCodeAt(i);
    sonuc += kod >= 65 && kod <= 90 ? String.fromCharCode(kod + 32) : metinDegeri[i];
  }
  return sonuc;
}

/**
 * Güncelleme "indir / sürüm sayfası" bağlantısı güvenilir mi? `guvenilirBaglantiMi`
 * yalnız ana bilgisayara bakar; `github.com` ise herkesin dosya barındırabildiği bir
 * yerdir. Burada YOL da sabitlenir (denetim B-6):
 * - `github.com` → yalnız `/<depo>/releases` ve altı (sürüm sayfası, `releases/download/…`
 *   APK'sı). Sorgu, parça, yüzde kodlaması, boş ya da `.`/`..` yol parçası reddedilir;
 *   depo adı ASCII harf duyarsız karşılaştırılır (GitHub da öyle çözer).
 * - `play.google.com` → yalnız `/store/apps/…` (`/url?q=` yönlendiricisi değil).
 * - `apps.apple.com` → yalnız uygulama sayfası.
 * - `objects.githubusercontent.com` reddedilir: depoya bağlanamayan imzalı yönlendirme
 *   hedefidir; API'nin `browser_download_url`'i hep `github.com/<depo>/releases/download/…`
 *   verir ve o adrese tarayıcı kendisi yönlenir.
 */
export function guvenilirSurumBaglantisiMi(url: string, depo: string = UYGULAMA.GITHUB_REPO): boolean {
  if (!guvenilirBaglantiMi(url)) return false;
  const eslesme = SURUM_URL_DESENI.exec(url);
  if (!eslesme) return false;
  const [, anaBilgisayar, yol = '', sorgu = '', parca = ''] = eslesme;

  if (anaBilgisayar === 'play.google.com') {
    return yol.startsWith('/store/apps/') && !yol.includes('..');
  }
  if (anaBilgisayar === 'apps.apple.com') {
    return APP_STORE_YOLU.test(yol) && !yol.includes('..');
  }
  if (anaBilgisayar !== 'github.com' || sorgu !== '' || parca !== '') return false;

  const parcalar = yol.split('/').slice(1);
  // Sondaki tek `/` zararsızdır (`…/releases/`); aradaki boş parça (`//`) değildir.
  if (parcalar.length > 0 && parcalar[parcalar.length - 1] === '') parcalar.pop();
  if (parcalar.some((p) => !GUVENLI_YOL_PARCASI.test(p) || p === '.' || p === '..')) return false;

  const depoParcalari = depo.split('/');
  if (depoParcalari.length !== 2 || depoParcalari.some((p) => !GUVENLI_YOL_PARCASI.test(p))) return false;
  return (
    parcalar.length >= 3 &&
    asciiKucuk(parcalar[0]) === asciiKucuk(depoParcalari[0]) &&
    asciiKucuk(parcalar[1]) === asciiKucuk(depoParcalari[1]) &&
    parcalar[2] === 'releases'
  );
}

/**
 * Yayinlanma tarihini okunabilir formata cevir
 */
export function yayinTarihiniFormatla(isoTarih: string): string {
  if (!isoTarih) return '';

  try {
    const tarih = new Date(isoTarih);
    if (isNaN(tarih.getTime())) return '';
    const gun = tarih.getDate().toString().padStart(2, '0');
    const ay = (tarih.getMonth() + 1).toString().padStart(2, '0');
    const yil = tarih.getFullYear();
    return `${gun}.${ay}.${yil}`;
  } catch {
    return '';
  }
}
