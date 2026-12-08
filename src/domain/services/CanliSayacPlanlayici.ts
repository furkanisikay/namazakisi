/**
 * Now Bar / canlı sayaç PLANLAYICISI (issue #282 ikinci aşama).
 *
 * Kullanıcının Now Bar seçimine göre hangi öğenin NE ZAMAN öne çıkacağını
 * (`core/sayac/canliSayacPlani.ts`, saf) hesaplar ve native'e (`CanliPlan.kt`)
 * olay listesi olarak verir; native taraf tek alarm zinciriyle uygular (yoklama
 * YOK, uygulama kapalıyken de).
 *
 * KAYNAKLAR:
 *  - Sayaç servisleri (vakit/iftar/sahur/seri) pencerelerini `kaynakBildir` ile
 *    bildirir. Planlayıcı devraldığında (`devralirMi`: Android 16 + izin + öğe açık)
 *    sayaç KENDİ bildirimini kurmaz — tek sahip planlayıcıdır, çift bildirim yok.
 *  - Vakit "girince/son N dk", cuma ve nafileler planlayıcının kendi adaylarıdır.
 *
 * Bildirimler mutlak zaman taşıdığı için kaynaklar diskte saklanır: arka plan
 * görevi yalnız seri sayacını tazeler, diğer kaynakların son bildirimi oradan okunur.
 *
 * STORE'SUZ: arka plan görevinde Redux yoktur; her şey ham AsyncStorage'dan.
 * Saate (Wear OS) giden pay da burada üretilir ve diske yazılır;
 * `WearSenkronServisi` onu okuyup yüke koyar (`canliSaatGozlemcisi` haber verir).
 *
 * iOS (#295): aynı seçim CANLI ETKİNLİK (Live Activity) olarak gösterilir. iOS'ta
 * zamanlanmış başlatma yoktur → plan yerine "şu an hangisi?" (`iosCanliEtkinlikSec`)
 * hesaplanır ve köprü mevcut etkinliği ona eşitler. Tetikler: açılış + her ön plana
 * geliş (`App.tsx`), kılınmışlık değişimi (`iosBaslat`), Now Bar seçimi
 * (`nowBarDegistiUygula`). Widget uzantısı bayrağı kapalı build'de köprü
 * "desteklenmiyor" der ve hiçbir şey yapılmaz. ARKA PLANDA (background fetch, konum
 * yayması, bildirimden "Kıldım") yeni etkinlik istenemez → köprüye `onPlanda: false` +
 * geçerli kimlikler gider; native yalnız geçersizleşenleri bitirir, ekrandakini korur.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { Logger } from '../../core/utils/Logger';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { bugunuAl, gunEkle } from '../../core/utils/TarihYardimcisi';
import { gunVakitleriniHesapla, koordinatGecerliMi } from '../../core/nafile/gunVakitleri';
import {
  canliPlanJsonuOlustur,
  canliZamanCizelgesiOlustur,
  nowBarAdaylariniOlustur,
  saatPencereleriniOlustur,
  saatVakitSecimi,
  type CanliAday,
  type PlanGunu,
  type SaatCanliPenceresi,
} from '../../core/sayac/canliSayacPlani';
import { nowBarEtkinAyarlari, nowBarVaktiMi, type NowBarAyarlari, type NowBarOgesi, type NowBarVakti } from '../../core/sayac/nowBar';
import type { VakitAdi } from '../../core/types';
import { LocalNowBarServisi } from '../../data/local/LocalNowBarServisi';
import {
  kayitDegistiDinleyicisiEkle,
  kilinanVakitleriAl,
  localTarihAraligindakiNamazlariGetir,
} from '../../data/local/LocalNamazServisi';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { canliDurumu, canliOlcumuSifirla, canliPlaniKur, canliTaniHam, type CanliDurum } from '../../../modules/expo-countdown-notification/src';
import {
  canliTaniCoz,
  canliTaniSatirlari,
  canliTeshisi,
  yedekGosterilsinMi,
  type CanliTani,
} from '../../core/sayac/canliTani';
import { canliSaatPayiDegisti } from './canliSaatGozlemcisi';
import { iosCanliEtkinlikDurumu } from '../../core/sayac/iosCanliEtkinlik';
import { widgetKilinanlariOlustur, widgetKoduVakitAdina } from '../../core/widget/widgetYuku';
import { canliEtkinlikDestekli, canliEtkinlikEsitle } from '../../../modules/expo-siri-kisayollari/src';

/** `LocalNamazServisi` dinleyici yuvası (iOS canlı etkinlik). */
export const CANLI_ETKINLIK_DINLEYICI_ADI = 'canliEtkinlik';

export type CanliSayacKaynagi = 'vakitSayac' | 'iftarSayac' | 'sahurSayac' | 'seriSayac';

type KaynakKaydi = Partial<Record<CanliSayacKaynagi, CanliAday[]>>;

/** Saate (Wear OS) giden pay — `src/core/wear/wearYuku.ts > WearCanli`. */
export interface CanliSaatVerisi {
  vakitler: Record<NowBarVakti, boolean>;
  pencereler: SaatCanliPenceresi[];
}

/** Sayaç servisinin tek sorusu: bu öğe için kendi bildirimimi kurayım mı, öne çıkarayım mı? */
export interface CanliOgeKarari {
  /** Planlayıcı devraldı → sayaç kendi bildirimini KURMAZ (yalnız bildirir). */
  devralir: boolean;
  /** Devralmadıysa eski yolda öne çıkarma isteği gönderilsin mi (ilk aşama davranışı). */
  oneCikar: boolean;
}

const adayGecerliMi = (a: unknown): a is CanliAday => {
  const o = a as Partial<CanliAday> | null;
  return (
    !!o &&
    typeof o.id === 'string' &&
    typeof o.oge === 'string' &&
    typeof o.hedefMs === 'number' &&
    typeof o.baslangicMs === 'number' &&
    !!o.canli &&
    typeof o.canli === 'object'
  );
};

export class CanliSayacPlanlayici {
  private static instance: CanliSayacPlanlayici;
  /** Planlamalar SIRALI: açılışta dört sayaç peş peşe bildirir, eski plan yenisini ezmesin. */
  private zincir: Promise<void> = Promise.resolve();
  /** Son saate giden pay (değişmediyse saat yeniden gönderilmez). */
  private sonSaatJson: string | null = null;
  /** Son loglanan Now Bar teşhisi (aynısı tekrar yazılmaz). */
  private sonTeshis: string | null = null;

  private constructor() { }

  public static getInstance(): CanliSayacPlanlayici {
    if (!CanliSayacPlanlayici.instance) {
      CanliSayacPlanlayici.instance = new CanliSayacPlanlayici();
    }
    return CanliSayacPlanlayici.instance;
  }

  /**
   * Sayaç servisinin kararı. Devralma YALNIZ öne çıkarma gerçekten açıkken olur
   * (Android 16 + kullanıcı izni + yeni native ikili); aksi halde sayaç ilk
   * aşamadaki gibi kendi bildirimini kurar.
   */
  public async ogeKarari(oge: NowBarOgesi): Promise<CanliOgeKarari> {
    const [ayarlar, durum] = await Promise.all([LocalNowBarServisi.getAyarlar(), this.durum()]);
    const ayar = ayarlar.ogeler[oge];
    return {
      devralir: durum === 'acik' && ayar.acik,
      oneCikar: ayar.acik && ayar.baslangic === 'sayacla',
    };
  }

  /**
   * Bir sayaç servisinin GÜNCEL pencerelerini kaydeder ve planı yeniler. Boş dizi
   * = o kaynakta aday yok (ayar kapandı, gün tamamlandı...). Sayaç, devralınmayan
   * yolda kendi bildirimini kurmadan ÖNCE bunu beklemeli: plan önceki turdan kalan
   * aynı kimlikli bildirimi kaldırırken sayacın taze bildirimini silmesin.
   */
  public kaynakBildir(kaynak: CanliSayacKaynagi, adaylar: CanliAday[]): Promise<void> {
    const ios = Platform.OS === 'ios';
    if (!ios && Platform.OS !== 'android') return Promise.resolve();
    // iOS (#249): iftar/sahur/seri penceresi canlı etkinliğe girer (servis bildirim kurmaz).
    if (ios && !canliEtkinlikDestekli()) return Promise.resolve();
    return this.sirala(async () => {
      const kayit = await this.kaynaklariOku();
      kayit[kaynak] = adaylar;
      await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.CANLI_SAYAC_KAYNAKLARI, JSON.stringify(kayit));
      await (ios ? this.iosEsitle() : this.planla());
    });
  }

  /** Ayar değişti / konum değişti / arka plan turu: planı baştan kur. */
  public yenidenPlanla(): Promise<void> {
    if (Platform.OS === 'ios') return this.sirala(() => this.iosEsitle());
    if (Platform.OS !== 'android') return Promise.resolve();
    return this.sirala(() => this.planla());
  }

  /**
   * iOS (#295): kılınmışlık değişince canlı etkinlik tazelensin ("Kıldım" denen vaktin
   * etkinliği kapanır). İdempotent (adlı yuva). Destek yoksa kurulmaz.
   */
  public iosBaslat(): void {
    if (Platform.OS !== 'ios' || !canliEtkinlikDestekli()) return;
    kayitDegistiDinleyicisiEkle(CANLI_ETKINLIK_DINLEYICI_ADI, () => {
      this.yenidenPlanla().catch(() => undefined);
    });
  }

  /** iOS: şu an görünmesi gereken TEK canlı etkinliği hesaplar ve köprüye eşitletir. */
  private async iosEsitle(): Promise<void> {
    if (!canliEtkinlikDestekli()) return;
    const simdi = Date.now();
    const [ayarlar, koordinat, ozelGundeMi, kaynaklar] = await Promise.all([
      LocalNowBarServisi.getAyarlar(),
      this.koordinatOku(),
      ozelGunSuzgeciniOku(),
      this.kaynaklariOku(),
    ]);
    const bugun = bugunuAl();
    const dun = gunEkle(bugun, -1);
    // Kılınmışlık = muhafız diski ∪ namaz kaydı: kayıt dinleyicisi muhafız diski
    // yazılmadan önce tetiklenebilir; kayıt tek başına da yeterli olmalı.
    const kilinan: Record<string, Set<string>> = { [dun]: new Set(), [bugun]: new Set() };
    for (const t of [dun, bugun]) {
      for (const v of await kilinanVakitleriAl(t).catch(() => [] as VakitAdi[])) kilinan[t].add(v);
    }
    const kayit = await localTarihAraligindakiNamazlariGetir(dun, bugun).catch(() => null);
    if (kayit?.basarili && kayit.veri) {
      for (const [tarih, kodlar] of Object.entries(widgetKilinanlariOlustur(kayit.veri))) {
        for (const kod of kodlar) {
          const ad = widgetKoduVakitAdina(kod);
          if (ad) (kilinan[tarih] ??= new Set()).add(ad);
        }
      }
    }
    const gunler: PlanGunu[] = koordinat
      ? [-1, 0, 1, 2].map((ofset) => {
          const tarih = gunEkle(bugun, ofset);
          return { tarih, vakitler: gunVakitleriniHesapla(koordinat, tarih) };
        })
      : [];
    const durum = gunler.length
      ? iosCanliEtkinlikDurumu({
          ayarlar,
          simdiMs: simdi,
          gunler,
          kilinmisMi: (tarih, vakit) => kilinan[tarih]?.has(vakit) ?? false,
          ozelGundeMi,
          sayacAdaylari: Object.values(kaynaklar).flat(),
        })
      : null;
    const istek = durum?.istek ?? null;
    // Arka planda `Activity.request` başarısız olur; önce bitirip sonra istemek kilit
    // ekranını boşaltıyordu. Konum yoksa geçerlilik bilinmez (`null`): arka planda korunur.
    const sonuc = await canliEtkinlikEsitle(istek, {
      onPlanda: AppState.currentState === 'active',
      korunacaklar: durum ? durum.gecerliKimlikler : null,
      // iOS 26+: sıradaki iftar/sahur/seri başlangıcına zamanlanır (uygulama açılmasa da başlar).
      siradaki: durum?.siradaki ?? null,
    });
    Logger.info('CanliSayac', `iOS canli etkinlik: ${sonuc}${istek ? ` (${istek.id})` : ''}`);
  }

  private sirala(is: () => Promise<void>): Promise<void> {
    const tur = this.zincir.then(is).catch((e) => {
      Logger.warn('CanliSayac', 'Plan kurulamadi', e);
    });
    this.zincir = tur;
    return tur;
  }

  /**
   * Köprü fonksiyonu yoksa (eski ikili ya da köprüyü dar mock'layan test) de
   * "desteklenmiyor": sayaçlar ilk aşamadaki yolunda kalır.
   */
  private async durum(): Promise<CanliDurum> {
    if (Platform.OS !== 'android' || typeof canliDurumu !== 'function') return 'desteklenmiyor';
    try {
      return await canliDurumu();
    } catch {
      return 'desteklenmiyor';
    }
  }

  private async planla(): Promise<void> {
    const simdi = Date.now();
    const [ayarlar, kaynaklar, koordinat, ozelGundeMi, durum] = await Promise.all([
      LocalNowBarServisi.getAyarlar(),
      this.kaynaklariOku(),
      this.koordinatOku(),
      ozelGunSuzgeciniOku(),
      this.durum(),
    ]);

    const bugun = bugunuAl();
    const dun = gunEkle(bugun, -1);
    const kilinan: Record<string, VakitAdi[]> = {
      [dun]: await kilinanVakitleriAl(dun).catch(() => [] as VakitAdi[]),
      [bugun]: await kilinanVakitleriAl(bugun).catch(() => [] as VakitAdi[]),
    };
    const kilinmisMi = (tarih: string, vakit: NowBarVakti) => (kilinan[tarih] ?? []).includes(vakit);

    const gunler: PlanGunu[] = koordinat
      ? [-1, 0, 1, 2].map((ofset) => {
          const tarih = gunEkle(bugun, ofset);
          return { tarih, vakitler: gunVakitleriniHesapla(koordinat, tarih) };
        })
      : [];
    // Vakit sayacı KAPALIYKEN "Sayaçla" etkin olarak "Vakit girince"dir (görsel inceleme):
    // dayandığı sayaç yok, aksi halde o vakit telefonda hiç görünmezdi. Saat ham seçimi kullanır.
    const telefonAyarlari = nowBarEtkinAyarlari(ayarlar, await this.vakitSayacAktifOku());
    const kendi = gunler.length
      ? nowBarAdaylariniOlustur({ ayarlar: telefonAyarlari, simdiMs: simdi, gunler, kilinmisMi, ozelGundeMi })
      : [];
    // Muhafız bastırmasından gelen yedekler yalnız ölçüm izin verirse (sahip kararı,
    // `yedekGosterilsinMi`). Tanı yalnız öne çıkarma AÇIKKEN okunur (binder turu).
    const tani = durum === 'acik' ? await this.taniOku() : null;
    const yedekIzni = durum === 'acik' && yedekGosterilsinMi(tani, await this.yeniDenemeOku());
    const sayaclar = Object.values(kaynaklar)
      .flat()
      .filter((a) => a.hedefMs > simdi)
      .filter((a) => yedekIzni || a.sayacYedegi !== true)
      // Kılınmış vaktin sayaç penceresi (bildirildikten sonra kılındıysa) düşer.
      .filter((a) => !(nowBarVaktiMi(a.oge) && a.canli.kildim && kilinmisMi(a.canli.kildim.tarih, a.oge)));
    const adaylar = [...sayaclar, ...kendi];

    // Telefon: yalnız öne çıkarma AÇIKKEN plan kurulur; değilse eski plan temizlenir
    // (sayaçlar bu durumda devralınmaz, kendi yollarındadır).
    if (durum !== 'desteklenmiyor' && typeof canliPlaniKur === 'function') {
      const olaylar = durum === 'acik' ? canliZamanCizelgesiOlustur(adaylar, telefonAyarlari, simdi) : [];
      await canliPlaniKur(canliPlanJsonuOlustur(olaylar));
      Logger.info('CanliSayac', `Now Bar plani kuruldu: ${olaylar.length} olay`);
      this.taniyiLogla(durum, tani, yedekIzni);
    }

    await this.saatPayiniYaz(adaylar, ayarlar, simdi);
  }

  /**
   * Tanı raporu bu satırı taşır (saha: "saatte görünüyor, telefonda görünmüyor").
   * Yalnız teşhis DEĞİŞİNCE yazılır: plan sık yenilenir, 500 satırlık tampon dolmasın.
   */
  private taniyiLogla(durum: CanliDurum, tani: CanliTani | null, yedekIzni: boolean): void {
    try {
      const teshis = canliTeshisi(durum, tani);
      const anahtar = `${teshis.tip}|${yedekIzni}`;
      if (anahtar === this.sonTeshis) return;
      this.sonTeshis = anahtar;
      Logger.info(
        'CanliSayac',
        `Now Bar tanisi: ${teshis.tip} · yedek ${yedekIzni ? 'acik' : 'kapali'} | ${canliTaniSatirlari(durum, tani).join(' | ')}`
      );
    } catch {
      // Tanı hiçbir zaman planlamayı bozmaz.
    }
  }

  private async taniOku(): Promise<CanliTani | null> {
    if (typeof canliTaniHam !== 'function') return null;
    try {
      return canliTaniCoz(await canliTaniHam());
    } catch {
      return null;
    }
  }

  /** Vakit sayacı açık mı (ham depo; arka planda Redux yok). Okunamazsa bilinmiyor (`null`). */
  private async vakitSayacAktifOku(): Promise<boolean | null> {
    try {
      const ham = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.VAKIT_SAYAC_AYARLARI);
      if (!ham) return null;
      const aktif = (JSON.parse(ham) as { aktif?: unknown } | null)?.aktif;
      return typeof aktif === 'boolean' ? aktif : null;
    } catch {
      return null;
    }
  }

  private async yeniDenemeOku(): Promise<number | null> {
    try {
      const ham = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.CANLI_YEDEK_YENI_DENEME);
      const n = ham === null ? NaN : Number(ham);
      return Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  }

  /**
   * Kullanıcı ayarlardan döndü / tanıyı yeniledi: "öne çıkarmadı" ölçümünden sonra
   * Now Bar yedeği BİR KEZ daha denensin (yeni ölçüm gelince kural yine karar verir).
   */
  public yedekYenidenDene(): Promise<void> {
    if (Platform.OS !== 'android') return Promise.resolve();
    return this.sirala(async () => {
      await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.CANLI_YEDEK_YENI_DENEME, String(Date.now()));
      // Native "öne çıkarmadı" iken sayaçları tema görünümünde tutar; ölçüm silinince
      // sonraki geri sayım Now Bar'ı yeniden dener.
      if (typeof canliOlcumuSifirla === 'function') await canliOlcumuSifirla();
      await this.planla();
    });
  }

  /** Saatin payı telefonun desteğinden BAĞIMSIZDIR (saat kendi yüzeyini çizer). */
  private async saatPayiniYaz(adaylar: CanliAday[], ayarlar: NowBarAyarlari, simdi: number): Promise<void> {
    const veri: CanliSaatVerisi = {
      vakitler: saatVakitSecimi(ayarlar),
      pencereler: saatPencereleriniOlustur(adaylar, ayarlar, simdi),
    };
    const json = JSON.stringify(veri);
    if (json === this.sonSaatJson) return;
    await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.CANLI_SAAT_VERISI, json);
    this.sonSaatJson = json;
    canliSaatPayiDegisti();
  }

  private async kaynaklariOku(): Promise<KaynakKaydi> {
    try {
      const ham = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.CANLI_SAYAC_KAYNAKLARI);
      if (!ham) return {};
      const o = JSON.parse(ham) as Record<string, unknown> | null;
      if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
      const sonuc: KaynakKaydi = {};
      for (const k of ['vakitSayac', 'iftarSayac', 'sahurSayac', 'seriSayac'] as const) {
        const dizi = o[k];
        if (Array.isArray(dizi)) sonuc[k] = dizi.filter(adayGecerliMi);
      }
      return sonuc;
    } catch {
      return {};
    }
  }

  /** Konum anahtarı birincil, eski kayıtlar için muhafız blob'u yedek (`arkaplandaKoordinatOku` ile aynı). */
  public async koordinatOku(): Promise<{ lat: number; lng: number } | null> {
    for (const anahtar of [DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI, DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI]) {
      try {
        const ham = await AsyncStorage.getItem(anahtar);
        if (!ham) continue;
        const k = (JSON.parse(ham) as { koordinatlar?: { lat: number; lng: number } } | null)?.koordinatlar;
        if (koordinatGecerliMi(k)) return k;
      } catch {
        // bozuk kayıt: sıradaki kaynağa geç
      }
    }
    return null;
  }

  /** Yalnız testler için. */
  public __testIcinSifirla(): void {
    this.zincir = Promise.resolve();
    this.sonSaatJson = null;
    this.sonTeshis = null;
  }
}
