/**
 * Bir ekranın (kilit/ana) duvar kâğıdı önizlemesi: sahne + yazı. Yerleşim native çiziciyle AYNI
 * kuralla (`DuvarKagidiCizici.duzenBul`): blok ölçülür, `yaziYerlesimi` ile istenen merkeze en yakın
 * izinli banda (`izinliBantlar`: kilit ekranında ayardaki saat alanına göre) oturur; sığmazsa
 * yazı boyu `KUCULTME_ADIMLARI` ile küçültülüp satırlar YENİDEN kırılır,
 * en küçükte de sığmazsa Arapça düşer ve küçültme baştan denenir; yine sığmazsa son blok en geniş
 * bandın üstüne yaslanır. "İkisi"nde bilgi önce ayetle denenir, sığmazsa düşer. Ölçüm görünmeyen bir kopyada yapılır (görünen yazı denemeler sırasında
 * yanıp sönmez). Ayar sayfasındaki küçük önizlemeler ve düzenleyicinin tuvali aynı bileşendir.
 */
import * as React from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import type { GununAyetiGorunumu } from '../../../../core/icerik/gununAyeti';
import { izinliBantlar, yaziYerlesimi, type DuvarEkrani, type DuvarPlatformu } from '../../../../core/icerik/duvarTasarimi';
import { duvarRenkleri, etkinSaatAlani, istenenMerkez, KUCULTME_ADIMLARI } from '../../../../core/icerik/duvarCizimi';
import { anBantlari, anSaatAlani, durumYeri, konuyaDegiyor, konuUstu, konuUstuBantlar, yerlesimAsamalari, type AnIcerigi, type AnResmi, type DuvarAni } from '../../../../core/icerik/duvarAnlari';
import { VARSAYILAN_DUVAR_AYARI, type DuvarKagidiAyari } from '../../../../core/icerik/gununAyetiYuku';
import { SOLDAN_SAGA } from '../../common/yon';
import { telefonSaatiUstte } from './kilitSaati';
import { DuvarSahnesi, type FotoKaynagi, type YaziKutusu } from './DuvarSahnesi';
import { DurumYazisi, DuvarYazisi, yaziYanPayi } from './DuvarYazisi';

export interface DuvarOnizlemeProps {
  genislik: number;
  yukseklik: number;
  ayar: DuvarKagidiAyari;
  ayet: GununAyetiGorunumu;
  ekran: DuvarEkrani;
  platform: DuvarPlatformu;
  foto: FotoKaynagi | null;
  yaziTipleri: { arapca?: string; klasik?: string; zarif?: string };
  kimlik: string;
  /** Yerleşen blok (ekran kesri: üst, yükseklik) değişince; `durum` yalnız ayrı taşınan durum yazısında. */
  onYerlesim?: (yer: DuvarYerlesimi) => void;
  /** Doluysa anın sahnesi, ayeti ve durum yazısı çizilir (`ayet` yerine). */
  an?: (AnIcerigi & { resim?: AnResmi }) | null;
  /** Yazının oturabileceği dikey aralıklar (ekran kesri); verilmezse platformun ve ekranın kuralı. */
  bantlar?: readonly (readonly [number, number])[];
  /** Gök cisminin son çare konumu (`DuvarSahnesi`). */
  cisimYeri?: readonly [number, number];
  /** Sahnenin üstüne çizilen katman (düzenleyicinin saat hayaleti, kılavuzlar). */
  children?: React.ReactNode;
}

export interface DuvarYerlesimi {
  ust: number;
  yukseklik: number;
  durum: { ust: number; yukseklik: number } | null;
  /** Arapça istendi ama sığmadığı için düştü. */
  arapcaDustu: boolean;
}

interface Aday {
  carpan: number;
  arapca: boolean;
  ek?: boolean;
  merkez: number;
  bantlar: readonly (readonly [number, number])[];
}
const adayAdi = (a: Aday, durum: boolean) => `${a.carpan}|${a.arapca ? 1 : 0}|${durum ? 1 : 0}|${a.ek ? 1 : 0}`;
/** Ayrı durum yazısının ölçü anahtarı. */
const DURUM = 'durum';
const AN_RENKLERI = duvarRenkleri({ ...VARSAYILAN_DUVAR_AYARI, zemin: 'yatsi' });

interface Secim {
  aday: Aday;
  h: number;
  ust: number;
  /** Durum yazısı ayetin bloğunda mı? */
  blokta: boolean;
  /** Ayrı durum yazısının üst kenarı ve yüksekliği (px). */
  durum: { ust: number; h: number } | null;
}

export const DuvarOnizleme: React.FC<DuvarOnizlemeProps> = ({
  genislik: g,
  yukseklik: y,
  ayar,
  ayet: gunAyeti,
  ekran,
  platform,
  foto,
  yaziTipleri,
  kimlik,
  onYerlesim,
  an = null,
  bantlar: verilenBantlar,
  cisimYeri,
  children,
}) => {
  const etkin = React.useMemo<DuvarKagidiAyari>(
    () => (an ? { ...ayar, sus: { ...ayar.sus, tur: 'yok' } } : ayar.zemin === 'foto' && !foto ? { ...ayar, zemin: 'gece' } : ayar),
    [an, ayar, foto]
  );
  const ayet: GununAyetiGorunumu = an ?? gunAyeti;
  const durumMetni = an && ayar.an.durum ? an.durum : null;
  const durumMerkezi = ekran === 'kilit' ? ayar.an.kilitY : ayar.an.anaY;
  const ayetTasindi = (ekran === 'kilit' ? ayar.yazi.kilitY : ayar.yazi.anaY) !== null;
  const renk = an ? AN_RENKLERI : duvarRenkleri(etkin);
  const merkez = istenenMerkez(ayar, ekran, platform);
  const bantlar = verilenBantlar ?? (an ? anBantlari(platform, ekran, ayar.saatAlani, telefonSaatiUstte()) : izinliBantlar(platform, ekran, ayar.saatAlani));
  const saatAlani = etkinSaatAlani(an ? { ...ayar, saatAlani: anSaatAlani(platform, ekran, ayar.saatAlani, telefonSaatiUstte()) } : ayar, ekran, platform);

  // Native sırası (`yerlesimAsamalari`).
  const ayetAdaylari: Aday[] = yerlesimAsamalari({
    arapca: ayar.arapca && !!ayet.ar,
    mealVar: !!ayet.meal,
    merkez,
    bantlar,
    adimlar: KUCULTME_ADIMLARI,
    darBantlar: an && !ayetTasindi && g > 0 && y > 0 ? konuUstuBantlar(bantlar, konuUstu(g, y)) : [],
  }).flatMap((a) => a.adimlar.map((carpan) => ({ carpan, arapca: a.arapca, merkez: a.merkez, bantlar: a.bantlar })));
  // Bilgi, meal okunur kaldıkça denenir: ×0,7 (17 birim); Arapçalı meal zaten küçüktür, ×0,94 (native ile aynı).
  const adaylar = !an && ayet.ek ? [...ayetAdaylari.slice(0, ayetAdaylari[0].arapca ? 2 : 6).map((a) => ({ ...a, ek: true })), ...ayetAdaylari] : ayetAdaylari;

  // Blok yüksekliği yalnız yazının kırılışına bağlıdır (merkez/ekran/yükseklik DEĞİL): ölçüler bu
  // anahtarla saklanır, yerleşim her çizimde ölçülerden hesaplanır (sürüklemede yeniden ölçüm yok).
  const metinAnahtari = [g, ayar.yazi.olcek, ayar.yazi.tip, etkin.sus.tur, ayet.ar, ayet.meal, ayet.kisaKunye, ayet.ek?.cumle, durumMetni, yaziTipleri.arapca, yaziTipleri.klasik, yaziTipleri.zarif].join('|');
  const [olcumler, setOlcumler] = React.useState<{ anahtar: string; h: Record<string, number> }>({ anahtar: metinAnahtari, h: {} });
  const olculen = olcumler.anahtar === metinAnahtari ? olcumler.h : {};

  /** İlk sığan aday; ölçüsü eksik olana gelince o döner. */
  const yerlestir = (blokta: boolean): { secim: Secim } | { olculecek: Aday; blokta: boolean } => {
    for (const aday of adaylar) {
      const h = olculen[adayAdi(aday, blokta)];
      if (h === undefined) return { olculecek: aday, blokta };
      const yer = yaziYerlesimi(aday.merkez, h / y, aday.bantlar);
      if (yer) return { secim: { aday, h, ust: yer.ust, blokta, durum: null } };
    }
    const son = adaylar[adaylar.length - 1];
    const enGenis = son.bantlar.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    return { secim: { aday: son, h: olculen[adayAdi(son, blokta)], ust: enGenis[0], blokta, durum: null } };
  };

  let secim: Secim | null = null;
  let olculecek: Aday | typeof DURUM | null = null;
  let olculenBlokta = false;
  if (y > 0) {
    const ayri = durumMetni !== null && durumMerkezi !== null;
    let sonuc = yerlestir(durumMetni !== null && !ayri);
    if (ayri && 'secim' in sonuc) {
      const h = olculen[DURUM];
      if (h === undefined) olculecek = DURUM;
      else {
        const { ust, h: ayetH } = sonuc.secim;
        const yer = durumYeri(durumMerkezi, h / y, bantlar, ust, ust + ayetH / y);
        if (yer !== null) sonuc.secim.durum = { ust: yer, h };
        else sonuc = yerlestir(true);
      }
    }
    if ('olculecek' in sonuc) {
      olculecek = sonuc.olculecek;
      olculenBlokta = sonuc.blokta;
    } else if (!olculecek) secim = sonuc.secim;
  }
  // Ölçüm sürerken (yazı değişti) son yerleşen blok görünür kalır.
  const sonSecim = React.useRef(secim);
  if (secim) sonSecim.current = secim;
  const gorunen = secim ?? sonSecim.current;

  const olc = React.useCallback(
    (ad: string, anahtar: string) => (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      setOlcumler((o) => {
        const temel = o.anahtar === anahtar ? o.h : {};
        return temel[ad] === h ? o : { anahtar, h: { ...temel, [ad]: h } };
      });
    },
    []
  );

  const [yUst, yBoy, dUst, dBoy] = secim && y > 0 ? [secim.ust, secim.h / y, secim.durum?.ust ?? null, secim.durum ? secim.durum.h / y : null] : [null, null, null, null];
  const arapcaDustu = ayar.arapca && !!ayet.ar && !!ayet.meal && !!secim && !secim.aday.arapca;
  React.useEffect(() => {
    if (yUst !== null) onYerlesim?.({ ust: yUst, yukseklik: yBoy, durum: dUst !== null && dBoy !== null ? { ust: dUst, yukseklik: dBoy } : null, arapcaDustu });
  }, [yUst, yBoy, dUst, dBoy, arapcaDustu, onYerlesim]);

  const pay = yaziYanPayi(etkin);
  const kutuKur = (ust: number, h: number): YaziKutusu => [pay, ust, 1 - pay, ust + h / y];
  const kutu = gorunen && y > 0 ? kutuKur(gorunen.ust, gorunen.h) : null;
  const yaziOrtak = { ayet, ayar: etkin, genislik: g, renk, yaziTipleri };
  const olculecekAd = olculecek === null ? '' : olculecek === DURUM ? DURUM : adayAdi(olculecek, olculenBlokta);

  return (
    <View style={[SOLDAN_SAGA, { width: g, height: y, overflow: 'hidden' }]}>
      <DuvarSahnesi genislik={g} yukseklik={y} ayar={ayar} kutu={kutu} foto={foto} kimlik={kimlik} saatAlani={saatAlani} an={(an?.gun as DuvarAni | undefined) ?? null} anResim={an?.resim} cisimYeri={cisimYeri} />
      {/* Ölçüm kopyası: görünmez; her aday için yeniden kurulur (anahtar), böylece onLayout hep gelir. */}
      {olculecek ? (
        <View
          key={`${metinAnahtari}#${olculecekAd}`}
          pointerEvents="none"
          style={{ position: 'absolute', left: pay * g, top: 0, opacity: 0 }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {olculecek === DURUM ? (
            <DurumYazisi metin={durumMetni ?? ''} ayar={etkin} genislik={g} onLayout={olc(DURUM, metinAnahtari)} testID="duvar-durum-olcum" />
          ) : (
            <DuvarYazisi
              {...yaziOrtak}
              carpan={olculecek.carpan}
              arapca={olculecek.arapca}
              ek={olculecek.ek}
              durum={olculenBlokta ? durumMetni : null}
              onLayout={olc(olculecekAd, metinAnahtari)}
              testID="duvar-yazi-olcum"
            />
          )}
        </View>
      ) : null}
      {gorunen ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: pay * g, top: gorunen.ust * y }}>
          <DuvarYazisi {...yaziOrtak} carpan={gorunen.aday.carpan} arapca={gorunen.aday.arapca} ek={gorunen.aday.ek} durum={gorunen.blokta ? durumMetni : null} />
        </View>
      ) : null}
      {gorunen?.durum && durumMetni ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: pay * g, top: gorunen.durum.ust * y }}>
          <DurumYazisi metin={durumMetni} ayar={etkin} genislik={g} testID="duvar-durum" perdeli={konuyaDegiyor(gorunen.durum.ust + gorunen.durum.h / y, konuUstu(g, y))} />
        </View>
      ) : null}
      {children}
    </View>
  );
};
