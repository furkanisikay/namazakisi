/**
 * "Vakit size geliyor" dünya kutusunun yükü (saf). Vakit yükünün `dunya` alanıdır; Android ve iOS
 * aynı alanı okur. Native metin ve şehir vakti HESAPLAMAZ, yalnız dünyayı ve ışığı çizer.
 */
import { Coordinates, PrayerTimes } from 'adhan';
import { KUTU_SEHIRLERI, KUTU_TURKCE } from '../data/dunyaSehirleriKutu';
import { aktifDil, aktifVakitTakimi, bicim, metin } from '../dil/aktifDil';
import { aktifPrayerTimes } from '../vakit/aktifHesap';
import { hesapParametreleriOlustur } from '../vakit/hesapProfilleri';
import { ulkeVarsayilani } from '../vakit/ulkeProfilleri';
import { yonuYalit } from '../dil/yon';
import type { WidgetVakitKodu } from '../widget/widgetYuku';

/** Sıra sözleşmedir: native `f` dizisini bu sırayla okur. */
const VAKITLER = [
  ['sabah', 'imsak', 'fajr'],
  ['gunes', 'gunes', 'sunrise'],
  ['ogle', 'ogle', 'dhuhr'],
  ['ikindi', 'ikindi', 'asr'],
  ['aksam', 'aksam', 'maghrib'],
  ['yatsi', 'yatsi', 'isha'],
] as const;

export interface DunyaVakitMetni {
  ad: string;
  /** Kılınmamış vaktin üst satırı: "İkindi için kalan". */
  icin: string;
  /** Sıradaki vaktin üst satırı: "Akşama kalan". */
  kalan: string;
  kildim: string;
  kilindi: string;
}

export interface DunyaYuku {
  /** Bir ondalık: çizime yeter. */
  enlem: number;
  boylam: number;
  siz: string;
  dua: string;
  metin: Record<WidgetVakitKodu, DunyaVakitMetni>;
  /** Vakit adının ardına eklenir ("Akşam Tahran’da", "Maghrib · Tehran"). `f`: şehrin vakti kullanıcınınkinden kaç dk sonra (doğuda eksi). */
  sehirler: { ad: string; e: number; b: number; f: number[] }[];
}

/** Ufkun ötesindeki şehir kutuda hiç görünmez. */
const AZAMI_BOYLAM_FARKI = 90;
/** Yakın şehir "Siz" işaretinin altında kalır. */
const ASGARI_BOYLAM_FARKI = 1;
const boylamFarki = (a: number, b: number) => ((((a - b + 180) % 360) + 360) % 360) - 180;
const onda = (x: number) => Math.round(x * 10) / 10;

function metinler(): DunyaYuku['metin'] {
  const m = metin();
  // Kendi vakit adlarını seçen kullanıcıda Türkçe ek türetilemez; ad çekimsiz kalıba girer.
  const turkce = aktifDil() === 'tr' && !aktifVakitTakimi();
  return Object.fromEntries(
    VAKITLER.map(([kod, anahtar]) => {
      const ad = m.vakit.adlar[anahtar];
      return [
        kod,
        turkce
          ? { ad, icin: bicim(KUTU_TURKCE.icin, { ad }), kalan: KUTU_TURKCE.kalan[kod], kildim: KUTU_TURKCE.kildim[kod], kilindi: bicim(KUTU_TURKCE.kilindi, { ad }) }
          : { ad, icin: `${ad} · ${m.sade.cikmasina}`, kalan: `${ad} · ${m.sade.girmesine}`, kildim: m.vakit.eylem.kildim, kilindi: `${ad} · ${m.vakit.durum.kilindi}` },
      ];
    }),
  ) as DunyaYuku['metin'];
}

export function dunyaYukuOlustur(konum: { lat: number; lng: number }, gun: Date): DunyaYuku {
  const ben = aktifPrayerTimes(new Coordinates(konum.lat, konum.lng), gun);
  const turkce = aktifDil() === 'tr';
  const sehirler: DunyaYuku['sehirler'] = [];
  for (const [tr, ad, ulke, e, b] of KUTU_SEHIRLERI) {
    const uzak = Math.abs(boylamFarki(b, konum.lng));
    if (uzak > AZAMI_BOYLAM_FARKI || uzak < ASGARI_BOYLAM_FARKI) continue;
    const { profil, ikindi } = ulkeVarsayilani(ulke);
    const v = new PrayerTimes(new Coordinates(e, b), gun, hesapParametreleriOlustur({ profil, ikindi }, { tarih: gun, enlem: e }));
    // Tarih çizgisinin iki yanında gün kayar: fark ±12 saate indirilir.
    const f = VAKITLER.map(([, , x]) => Math.round(boylamFarki((v[x].getTime() - ben[x].getTime()) / 240000, 0) * 4));
    // Kutup yazında vakit oluşmayabilir.
    if (f.every(Number.isFinite)) sehirler.push({ ad: turkce ? tr : `· ${yonuYalit(ad)}`, e, b, f });
  }
  return { enlem: onda(konum.lat), boylam: onda(konum.lng), siz: metin().rehber.sayfa.kisi.siz, dua: metin().samimiyet.kabulDuasi, metin: metinler(), sehirler };
}
