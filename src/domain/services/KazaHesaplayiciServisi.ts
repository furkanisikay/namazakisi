/**
 * Kaza Defteri hesaplama servisi
 * Sihirbaz hesabı, motivasyon önerileri, tempo analizi ve mekruh vakit kontrolü
 */

import { Coordinates } from 'adhan';
import { aktifPrayerTimes } from '../../core/vakit/aktifHesap';
import {
  HesaplamaSihirbazGirdisi,
  MotivasyonOnerisi,
  KazaIstatistik,
  KAZA_NAMAZ_LISTESI,
} from '../../core/types/KazaTipleri';
import { KAZA_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { gunEkle, ISOTarihiDateNesnesiNeCevir, tarihiISOFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import { gurubKerahatiBaslangiciMs } from '../../core/vakit/kerahat';
import { bicim, metin, sayili } from '../../core/dil/aktifDil';
import { KAZA_ADINDAN_VAKTE, type KazaVakti } from '../../core/kaza/kazaHareketi';

// ==================== SİHİRBAZ HESABI ====================

/**
 * Doğum tarihi ve ergenlik yaşına göre toplam kaza borcu tahminini hesaplar.
 * Sonuç her vakitten eşit dağıtılmak üzere toplam namaz sayısıdır.
 *
 * @returns Tahmini toplam namaz borcu (6 vakitle çarpılmış, ergenlikten bugüne kadar)
 */
export const hesaplaTahminiBorcMiktari = (girdi: HesaplamaSihirbazGirdisi): number => {
  const { dogumTarihi, ergenlikYasi, kildigiTahminiYuzdesi } = girdi;

  const dogumDate = new Date(dogumTarihi);
  const ergenlikDate = new Date(dogumDate);
  ergenlikDate.setFullYear(dogumDate.getFullYear() + ergenlikYasi);

  const bugun = new Date();

  // Ergenlik tarihi henüz gelmediyse borç yok
  if (ergenlikDate > bugun) return 0;

  const msPerGun = 1000 * 60 * 60 * 24;
  const ergenliktenBugüneGun = Math.floor(
    (bugun.getTime() - ergenlikDate.getTime()) / msPerGun
  );

  // 6 vakit: Sabah, Öğle, İkindi, Akşam, Yatsı, Vitir
  const toplamVakitSayisi = KAZA_NAMAZ_LISTESI.length;
  const toplamBorcNamaz = ergenliktenBugüneGun * toplamVakitSayisi;

  // Kılınan yüzdeyi düş
  const kildigiOran = Math.min(100, Math.max(0, kildigiTahminiYuzdesi)) / 100;
  const kalinanBorc = Math.round(toplamBorcNamaz * (1 - kildigiOran));

  return kalinanBorc;
};

/**
 * Toplam borcu 6 vakite eşit böler (her vakit için kaza sayısı)
 */
export const borcuVakitlerePaylaştır = (toplamBorc: number): Record<string, number> => {
  const vakitSayisi = KAZA_NAMAZ_LISTESI.length;
  const perVakit = Math.floor(toplamBorc / vakitSayisi);
  const kalan = toplamBorc % vakitSayisi;

  const dagılım: Record<string, number> = {};
  KAZA_NAMAZ_LISTESI.forEach((ad, index) => {
    dagılım[ad] = perVakit + (index < kalan ? 1 : 0);
  });
  return dagılım;
};

/**
 * Sihirbaz girdisinden YENİ TABAN (Kaza Defteri 2.0): vakit kodu → borç.
 * Defter bunu tek bir `taban` hareketi olarak yazar; kılınanlar ve eklemeler
 * ayrı hareketlerdir ve yeni tabana kendiliğinden uygulanır.
 */
export const sihirbazTabani = (girdi: HesaplamaSihirbazGirdisi): Record<KazaVakti, number> => {
  const dagilim = borcuVakitlerePaylaştır(hesaplaTahminiBorcMiktari(girdi));
  const taban = { sabah: 0, ogle: 0, ikindi: 0, aksam: 0, yatsi: 0, vitir: 0 } as Record<KazaVakti, number>;
  for (const [ad, adet] of Object.entries(dagilim)) {
    const v = KAZA_ADINDAN_VAKTE[ad];
    if (v) taban[v] = adet;
  }
  return taban;
};

// ==================== MOTİVASYON ÖNERİLERİ ====================

/**
 * "Her vakitten sonra X kaza kılarsanız Y günde biter" önerilerini üretir
 */
export const motivasyonOnerileriHesapla = (toplamKalan: number): MotivasyonOnerisi[] => {
  if (toplamKalan <= 0) return [];

  const vakitSayisi = KAZA_NAMAZ_LISTESI.length;

  return KAZA_SABITLERI.MOTIVASYON_SENARYOLARI.map((kazaAdediPerVakit) => {
    const toplamGunlukKaza = kazaAdediPerVakit * vakitSayisi;
    const tamamlanmaGunSayisi = Math.ceil(toplamKalan / toplamGunlukKaza);
    const tamamlanmaAySayisi = parseFloat((tamamlanmaGunSayisi / 30).toFixed(1));

    const m = metin().kaza.motivasyon;
    let aciklama: string;
    if (tamamlanmaGunSayisi <= 30) {
      aciklama = sayili(m.gun, tamamlanmaGunSayisi, { adet: kazaAdediPerVakit });
    } else if (tamamlanmaAySayisi <= 12) {
      aciklama = sayili(m.ay, Math.ceil(tamamlanmaAySayisi), { adet: kazaAdediPerVakit });
    } else {
      const yil = parseFloat((tamamlanmaAySayisi / 12).toFixed(1));
      aciklama = sayili(m.yil, yil, { adet: kazaAdediPerVakit });
    }

    return {
      kazaAdediPerVakit,
      toplamGunlukKaza,
      tamamlanmaGunSayisi,
      tamamlanmaAySayisi,
      aciklama,
    };
  });
};

// ==================== TEMPO & TAHMİN ====================

/** Bundan uzun süren tahmin gösterilmez. */
const TAHMIN_UST_GUN = 36_500;

/**
 * Son bir ayın hızından bitiş günü. Toplam, GEÇEN güne bölünür (kılınmayan gün de sayılır; defter bir
 * aydan yeniyse ilk kazadan bu yana, en az bir hafta) ve deftere kendiliğinden eklenen kazalar hızdan düşer.
 */
export const kazaIstatistikHesapla = (
  toplamKalan: number,
  tempoGecmis: Record<string, number>,
  eklenenGunler: readonly string[] = []
): KazaIstatistik => {
  const bugun = tarihiISOFormatinaCevir(new Date());
  const pencereBasi = gunEkle(bugun, 1 - KAZA_SABITLERI.TEMPO_HESAP_GUNLERI);
  const pencerede = (gun: string) => gun >= pencereBasi && gun <= bugun;

  let gunSayisi = 7;
  while (gunSayisi < KAZA_SABITLERI.TEMPO_HESAP_GUNLERI && Object.keys(tempoGecmis).some((g) => tempoGecmis[g] > 0 && g <= gunEkle(bugun, -gunSayisi))) {
    gunSayisi++;
  }
  const kilinan = Object.entries(tempoGecmis).reduce((t, [gun, adet]) => (pencerede(gun) ? t + adet : t), 0) / gunSayisi;
  const eklenen = eklenenGunler.filter(pencerede).length / gunSayisi;

  const bitis = (gunluk: number): string | null => {
    const gun = Math.ceil(toplamKalan / (gunluk - eklenen));
    return gunluk > eklenen && gun <= TAHMIN_UST_GUN ? gunEkle(bugun, gun) : null;
  };
  const olculdu = toplamKalan > 0 && kilinan > 0;
  const hedef = Math.floor(kilinan) + 1;
  const hedefTarihi = olculdu ? bitis(hedef) : null;
  return {
    gunlukOrtalama: olculdu ? kilinan : 0,
    tahminiTamamlanmaTarihi: olculdu ? bitis(kilinan) : null,
    birFazla: hedefTarihi ? { hedef, tarih: hedefTarihi } : null,
    motivasyonOnerileri: motivasyonOnerileriHesapla(toplamKalan),
  };
};

/**
 * Tahmini bitiş tarihini insan dostu formatta döner
 * Örn: "14 Temmuz 2026" veya "~3 ay sonra"
 */
export const tahminiTarihiFormatla = (tarihStr: string): string => {
  const tarih = ISOTarihiDateNesnesiNeCevir(tarihStr);
  const t = metin().tarih;
  return bicim(t.uzun, { gun: tarih.getDate(), ay: t.aylar[tarih.getMonth()], yil: tarih.getFullYear() });
};

// ==================== MEKRUH VAKİT KONTROLÜ ====================

export interface MekruhVakitBilgisi {
  mekruhMu: boolean;
  aciklama: string | null;
  bitis: Date | null; // mekruh bitiş zamanı
  /** Hangi kerahat (yalnız `mekruhMu` iken): metni duruma göre seçmek için (`core/anaEkran/kerahatNotu`). */
  tur?: 'suruk' | 'istiva' | 'gurub';
}

/**
 * Verilen koordinatlar için mevcut anın mekruh vakit olup olmadığını kontrol eder.
 *
 * Hanefî mezhebine göre 3 mekruh vakit:
 * 1. Güneş doğarken (şuruk): Güneş doğumundan ~20 dakika sonrasına kadar
 * 2. Güneş tam tepede (istiwa): Öğle ezanından ~5 dakika önce (süre çok kısa)
 * 3. Güneş batarken (gurub): İkindi namazı kılındıktan sonra güneş batana kadar
 *
 * Not: Bu uygulama pratik bir uyarı verir; tam fıkhi taklit yerine geçmez.
 */
export const mekruhVakitKontrolEt = (
  latitude: number,
  longitude: number,
  namazTipi: 'kaza' | 'farz' = 'kaza'
): MekruhVakitBilgisi => {
  try {
    const coordinates = new Coordinates(latitude, longitude);
    const now = new Date();
    const prayerTimes = aktifPrayerTimes(coordinates, now);

    const sunrise = prayerTimes.sunrise;
    const dhuhr = prayerTimes.dhuhr;
    const sunset = prayerTimes.maghrib; // Akşam = Gün batımı

    const toleransMs = KAZA_SABITLERI.MEKRUH_TOLERANS_DK * 60 * 1000;
    const istiwaToleransMs = KAZA_SABITLERI.ISTIVA_TOLERANS_DK * 60 * 1000;

    const k = metin().anaEkran.kerahat;
    const namazTuru = namazTipi === 'farz' ? k.turNamaz : k.turKaza;

    // 1. Şuruk: Güneş doğumundan 20 dakika sonrasına kadar
    const surukBitis = new Date(sunrise.getTime() + toleransMs);
    if (now >= sunrise && now <= surukBitis) {
      return {
        mekruhMu: true,
        aciklama: bicim(k.suruk, { tur: namazTuru }),
        bitis: surukBitis,
        tur: 'suruk',
      };
    }

    // 2. İstiwa: Öğle ezanından 5 dakika önce
    const istawaBasi = new Date(dhuhr.getTime() - istiwaToleransMs);
    if (now >= istawaBasi && now <= dhuhr) {
      return {
        mekruhMu: true,
        aciklama: bicim(k.istiva, { tur: namazTuru }),
        bitis: dhuhr,
        tur: 'istiva',
      };
    }

    // 3. Gurub: Güneş batmadan önceki ~20 dakika (pratik yaklaşım).
    // Fıkhi kural: İkindi kılındıktan sonra güneş batana kadar mekruhtur.
    // Ancak İkindi vakti bilgisi olmadan bu sınırı belirlemek mümkün değil;
    // gün batımından 20 dakika geriye bakarak yaklaşık bir uyarı veriliyor.
    // TEK KAYNAK: takvim çakışmasının ikindi son anı (#291) da aynı fonksiyonu
    // kullanır (`core/vakit/kerahat.ts`).
    const gurubBasi = new Date(gurubKerahatiBaslangiciMs(sunset.getTime()));
    if (now >= gurubBasi && now <= sunset) {
      return {
        mekruhMu: true,
        aciklama: bicim(k.gurub, { tur: namazTuru }),
        bitis: sunset,
        tur: 'gurub',
      };
    }

    return { mekruhMu: false, aciklama: null, bitis: null };
  } catch {
    // Koordinat yoksa uyarı verme
    return { mekruhMu: false, aciklama: null, bitis: null };
  }
};
