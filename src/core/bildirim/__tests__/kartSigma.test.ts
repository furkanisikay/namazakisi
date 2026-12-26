import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { aktifDiliKur, aktifDilSifirla } from '../../dil/aktifDil';
import { DILLER } from '../../dil/diller';
import { KARTA_SIGAN_ALAN, kartaSigar, metinAlani } from '../../icerik/kartSigma';
import { iosGovdesi, kartResmi } from '../bildirimKarti';
import { tumBildirimler, type OrnekBildirim } from './tumBildirimler';

/** `KartVerisi.kisaltmalar`'ın ulaşabildiği en kısa hâl: cümlede sondaki çağrı, künyede ilk cümle. */
const cumleler = (s: string): string[] => s.split(/(?<=[.!?؟۔।။።។])\s+(?=[^\p{Ll}])|(?<=[。！？])(?=.)/u);

const kartMetni = ({ kart, govde }: OrnekBildirim): { cumle: string; kunye: string } => {
  if (kart.cumle) return { cumle: kart.cumle, kunye: kart.kunye ?? '' };
  const [ilk, ...kalan] = govde.trim().split('\n');
  return { cumle: ilk, kunye: kalan.join('\n').trim().replace(/^[—-]\s*/, '') };
};

afterEach(() => aktifDilSifirla());

describe('bildirim her dilde Türkçe boyunda', () => {
  const hepsi = DILLER.flatMap((d) => {
    aktifDiliKur(d.kod);
    return tumBildirimler();
  });

  it('bütün türler üretildi', () => {
    expect(new Set(hepsi.map((o) => o.dil)).size).toBe(DILLER.length);
    expect(hepsi.length / DILLER.length).toBeGreaterThan(100);
    // Telefondaki kesin ölçüm (`scripts/android-bildirim-kartlari.sh`): her dil ve türün en uzunu.
    const dosya = process.env.KART_OLCUM_DOSYASI;
    if (!dosya) return;
    const enUzun = new Map<string, OrnekBildirim>();
    for (const o of hepsi) {
      const tur = o.ad.replace(/-\d+$/, '').replace(/-(imsak|ogle|ikindi|aksam|yatsi)/, '');
      const { cumle, kunye } = kartMetni(o);
      const olculer: [string, number][] = [['govde', metinAlani(cumle + kunye)], ['buyuk', metinAlani(o.kart.buyuk)], ['ust', metinAlani(o.kart.ust)]];
      for (const [olcu, alan] of olculer) {
        const onceki = enUzun.get(`${tur}:${olcu}`);
        const oncekiAlan = onceki && { govde: metinAlani(Object.values(kartMetni(onceki)).join('')), buyuk: metinAlani(onceki.kart.buyuk), ust: metinAlani(onceki.kart.ust) }[olcu];
        if (oncekiAlan === undefined || alan > oncekiAlan) enUzun.set(`${tur}:${olcu}`, o);
      }
    }
    writeFileSync(dosya, JSON.stringify([...new Set(enUzun.values())]));
    // Android karelerinin örnekleri iPhone alanlarıyla: iki telefon AYNI bildirimle yan yana konur.
    const pano = process.env.KART_PANO_DOSYASI;
    if (!pano) return;
    const ornekler = (JSON.parse(readFileSync('scripts/bildirim-karti-ornekleri.json', 'utf8')) as (OrnekBildirim & { dugme?: string })[]).filter((o) => o.kart);
    writeFileSync(pano, JSON.stringify(ornekler.map((o) => ({ ...o, resim: kartResmi(o.kart), iosGovde: iosGovdesi(o.kart, o.govde), kildim: o.dugme }))));
  });

  it('en kısa hâli açık karta kesilmeden sığar', () => {
    const tasan = hepsi.filter((o) => {
      const { cumle, kunye } = kartMetni(o);
      const alan = kunye ? metinAlani(cumle) + metinAlani(cumleler(kunye)[0]) * 0.85 : metinAlani(cumleler(cumle).at(-1) ?? '');
      // Künyesiz sözde ve altı şeritli kartta (şerit kalkabilir) üç satır daha yer vardır.
      const ekYer = !kunye || ['takvim', 'bes'].includes(o.kart.sekil ?? '') ? 60 : 0;
      return alan > KARTA_SIGAN_ALAN + ekYer || metinAlani(o.kart.buyuk) > 60;
    });
    expect(tasan.map((o) => `${o.ad}: ${o.kart.buyuk} | ${o.govde}`)).toEqual([]);
  });

  it('resim çizemeyen cihazda başlık ve gövde tek başına anlamlı', () => {
    const eksik = hepsi.filter((o) => o.baslik.trim().length < 2 || o.govde.trim().length < 6 || /[{}]|undefined|NaN/.test(o.baslik + o.govde));
    expect(eksik.map((o) => `${o.ad}: ${o.baslik} | ${o.govde}`)).toEqual([]);
  });

  it('uzun meal seçilmez, kısa meal kalır', () => {
    expect(kartaSigar('Haltet die Gebete ein, und (besonders) das mittlere Gebet, und steht demütig ergeben vor Allah.', 'Koran 2:238 · Frank Bubenheim, QuranEnc 1.1.4')).toBe(true);
    expect(kartaSigar('ஆ'.repeat(170), 'குர்ஆன் 11:114')).toBe(false);
  });
});

/**
 * Saat, bileklik ve bilgisayardaki Telefon Bağlantısı bildirimin yalnız KENDİ düğmelerini görür.
 * Düğmeyi karta taşıyıp bildirimden silmek onu öbür cihazların hepsinde yok eder.
 */
it('resimli kart bildirimin kendi düğmelerine dokunmaz', () => {
  const kod = readFileSync(join(__dirname, '../../../../modules/expo-countdown-notification/android/src/main/java/expo/modules/countdownnotification/BildirimKarti.kt'), 'utf8');
  expect(kod).toContain('recoverBuilder(context, bildirim)');
  expect(kod).not.toMatch(/setActions|clearActions|\bactions\s*=|setOnClickPendingIntent/);
});
