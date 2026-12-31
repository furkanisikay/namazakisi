/**
 * Duvar kâğıdının ZEMİNİ ve SÜSÜ: vakit göğü (`GOK_SAHNELERI` verisinden), düz zemin ya da
 * kullanıcının fotoğrafı; üstüne süs (mihrap, yıldız, girih). Yazı ayrı katmandır
 * (`DuvarYazisi`); gök cismi yazı kutusuna ve kilit ekranının saat alanına değmeyen ilk adaya konur
 * (`cisimKonumuSec`). Mihrap kemeri saat alanında `saatSolmasi` ile solar (dikey geçiş maskesi),
 * kemerin yıldızı saat alanına değiyorsa çizilmez (`saateDegiyor`).
 *
 * Sahne fiziksel bir resimdir: sağdan sola arayüzde aynalanmaz (`SOLDAN_SAGA`).
 */
import * as React from 'react';
import { Image, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Mask, Path, Pattern, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import { GOK_SAHNELERI, cisimKonumuSec, saateDegiyor, type GokSahnesi, type SaatAlani } from '../../../../core/icerik/duvarTasarimi';
import {
  PERDE_GEOMETRISI,
  SUS_GEOMETRISI,
  besKoseliYildiz,
  duvarRenkleri,
  fotoYerlesimi,
  gokMu,
  saatSolmasiDuraklari,
  susCarpani,
  type DuvarRenkleri,
} from '../../../../core/icerik/duvarCizimi';
import { AN_PERDESI, anResmi, anResmiYerlesimi, konuUstu, konuyaDegiyor, type AnResmi, type DuvarAni } from '../../../../core/icerik/duvarAnlari';
import { VARSAYILAN_DUVAR_AYARI, type DuvarKagidiAyari } from '../../../../core/icerik/gununAyetiYuku';
import { SOLDAN_SAGA } from '../../common/yon';

/** Yazı kutusu (ekran kesri): x1, y1, x2, y2. */
export type YaziKutusu = readonly [number, number, number, number];

export interface FotoKaynagi {
  uri: string;
  genislik: number;
  yukseklik: number;
}

interface Props {
  genislik: number;
  yukseklik: number;
  ayar: DuvarKagidiAyari;
  /** Gök cisminin son çare konumu (ekran kesri): sahnenin kendi konumlarının hepsi yazıya değerse. */
  cisimYeri?: readonly [number, number];
  /** Yıldız çizilmeyen şerit (üst, alt; ekran kesri): nokta, Arapça harfin noktası sanılmasın. */
  yildizsiz?: readonly [number, number];
  /** Yazının kutusu; `null` = yazı yok (küçük tema karesi). */
  kutu: YaziKutusu | null;
  /** Fotoğraf zemini için çözülmüş dosya; yoksa gece zeminine düşer (native ile aynı). */
  foto?: FotoKaynagi | null;
  /** Süs çizilsin mi (küçük tema karelerinde hayır). */
  susGoster?: boolean;
  /** Ayrı tanımlar (aynı ekranda birden çok sahne varsa çakışmasın). */
  kimlik: string;
  /** Kilit ekranının saat alanı (`etkinSaatAlani`); `null` = saat yok (ana ekran, küçük kareler). */
  saatAlani?: SaatAlani | null;
  /** Doluysa zemin ve süs yerine anın sahnesi çizilir (`duvarAnlari.ts`). */
  an?: DuvarAni | null;
  /** Sahnenin o anki ışıkla resmi; verilmezse gündüz. */
  anResim?: AnResmi;
}

/** Anların sahneleri (Android ve iPhone aynı dosyaları paketler). */
const AN_RESIMLERI: Record<AnResmi, number> = {
  namazda: require('../../../../../assets/duvar-anlar/namazda.webp'),
  'namazda-imsak': require('../../../../../assets/duvar-anlar/namazda-imsak.webp'),
  'namazda-aksam': require('../../../../../assets/duvar-anlar/namazda-aksam.webp'),
  'namazda-yatsi': require('../../../../../assets/duvar-anlar/namazda-yatsi.webp'),
  'camide-gece': require('../../../../../assets/duvar-anlar/camide-gece.webp'),
  'bayram-imsak': require('../../../../../assets/duvar-anlar/bayram-imsak.webp'),
  camide: require('../../../../../assets/duvar-anlar/camide.webp'),
  cuma: require('../../../../../assets/duvar-anlar/cuma.webp'),
  iftar: require('../../../../../assets/duvar-anlar/iftar.webp'),
  bayram: require('../../../../../assets/duvar-anlar/bayram.webp'),
};

const yuzde = (v: number) => Math.min(1, Math.max(0, v));

function GokKatmani({
  sahne,
  g,
  y,
  kutu,
  kimlik,
  saatAlani,
  cisimYeri,
  yildizsiz,
}: {
  sahne: GokSahnesi;
  cisimYeri?: readonly [number, number];
  yildizsiz?: readonly [number, number];
  g: number;
  y: number;
  kutu: YaziKutusu | null;
  kimlik: string;
  saatAlani: SaatAlani | null;
}) {
  const konum = sahne.cisim ? cisimKonumuSec(cisimYeri ? { ...sahne.cisim, konumlar: [...sahne.cisim.konumlar, cisimYeri] } : sahne.cisim, kutu, y / Math.max(1, g), saatAlani) : null;
  const c = sahne.cisim;
  const cx = konum ? konum[0] * g : 0;
  const cy = konum ? konum[1] * y : 0;
  return (
    <>
      <Defs>
        <LinearGradient id={`${kimlik}-gok`} x1="0" y1="0" x2="0" y2="1">
          {sahne.gradyan.map((d) => (
            <Stop key={d.konum} offset={d.konum} stopColor={d.renk} />
          ))}
        </LinearGradient>
        {c && konum && c.isimaR ? (
          <RadialGradient id={`${kimlik}-isima`} cx={cx} cy={cy} r={c.isimaR * g} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={c.isimaRenk ?? c.renk} stopOpacity={c.isimaOpaklik ?? 1} />
            <Stop offset={1} stopColor={c.isimaRenk ?? c.renk} stopOpacity={0} />
          </RadialGradient>
        ) : null}
        {c && konum && c.tur === 'hilal' ? (
          <Mask id={`${kimlik}-hilal`} maskUnits="userSpaceOnUse" x={0} y={0} width={g} height={y}>
            <Rect x={0} y={0} width={g} height={y} fill="#000000" />
            <Circle cx={cx} cy={cy} r={c.r * g} fill="#FFFFFF" />
            <Circle cx={cx + (c.kesX ?? 0) * g} cy={cy + (c.kesY ?? 0) * y} r={(c.kesR ?? 0) * g} fill="#000000" />
          </Mask>
        ) : null}
      </Defs>
      <Rect x={0} y={0} width={g} height={y} fill={`url(#${kimlik}-gok)`} />
      {sahne.yildizlar.map((s, i) =>
        yildizsiz && s.y > yildizsiz[0] && s.y < yildizsiz[1] ? null : <Circle key={i} cx={s.x * g} cy={s.y * y} r={Math.max(0.4, s.r * g)} fill="#FFFFFF" opacity={s.opaklik} />
      )}
      {c && konum ? (
        <>
          {c.isimaR ? <Circle cx={cx} cy={cy} r={c.isimaR * g} fill={`url(#${kimlik}-isima)`} /> : null}
          {sahne.huzmeler.map((h, i) => (
            <Line key={i} x1={cx} y1={cy} x2={h.x * g} y2={h.y * y} stroke={h.renk} strokeOpacity={h.opaklik} strokeWidth={h.kalinlik * g} />
          ))}
          {c.tur === 'gunes' ? (
            <Circle testID="duvar-cisim" cx={cx} cy={cy} r={c.r * g} fill={c.renk} opacity={c.opaklik} />
          ) : (
            <Circle testID="duvar-cisim" cx={cx} cy={cy} r={c.r * g} fill={c.renk} opacity={c.opaklik} mask={`url(#${kimlik}-hilal)`} />
          )}
        </>
      ) : null}
      {sahne.ufuk.map((u, i) => (
        <Polygon key={i} points={u.noktalar.map(([px, py]) => `${px * g},${py * y}`).join(' ')} fill={u.renk} opacity={u.opaklik} />
      ))}
    </>
  );
}

function SusKatmani({
  ayar,
  renk,
  g,
  y,
  kutu,
  kimlik,
  saatAlani,
}: {
  ayar: DuvarKagidiAyari;
  renk: DuvarRenkleri;
  g: number;
  y: number;
  kutu: YaziKutusu | null;
  kimlik: string;
  saatAlani: SaatAlani | null;
}) {
  const carpan = susCarpani(ayar.sus.belirginlik);
  const tur = ayar.sus.tur;
  if (tur === 'yok' || carpan <= 0) return null;
  if (tur === 'girih') {
    const k = SUS_GEOMETRISI.girih;
    const karo = k.karo * g;
    return (
      <>
        <Defs>
          <Pattern id={`${kimlik}-girih`} x={0} y={0} width={karo} height={karo} patternUnits="userSpaceOnUse">
            <G scale={karo / 48}>
              <Path d={k.yol} fill="none" stroke={renk.metin} strokeWidth={k.yildizKalinlik} />
              <Circle cx={24} cy={24} r={k.daireR} fill="none" stroke={renk.metin} strokeWidth={k.daireKalinlik} />
            </G>
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width={g} height={y} fill={`url(#${kimlik}-girih)`} opacity={yuzde(k.opaklik * carpan)} />
      </>
    );
  }
  if (tur === 'yildiz') {
    const k = SUS_GEOMETRISI.yildiz;
    const b = k.birim * g;
    const [ox, oy] = ayar.zemin === 'gece' ? k.konum.gece : ayar.zemin === 'kagit' ? k.konum.kagit : ayar.zemin === 'palet' ? k.konum.palet : k.konum.diger;
    const cx = ox * g;
    const cy = oy * y;
    const ortak = { fill: 'none', stroke: renk.sus, strokeWidth: k.kalinlik * b, strokeLinejoin: 'round' as const };
    return (
      <G opacity={yuzde(renk.susOpaklik * carpan)}>
        <Rect x={cx - k.yariKenar * b} y={cy - k.yariKenar * b} width={2 * k.yariKenar * b} height={2 * k.yariKenar * b} {...ortak} />
        <Polygon points={`${cx},${cy - k.kosegen * b} ${cx + k.kosegen * b},${cy} ${cx},${cy + k.kosegen * b} ${cx - k.kosegen * b},${cy}`} {...ortak} />
        <Circle cx={cx} cy={cy} r={k.daireR * b} {...ortak} />
      </G>
    );
  }
  // Mihrap: yazı kutusunu çevreleyen kemer (kutu yoksa çizilmez).
  if (!kutu) return null;
  const m = SUS_GEOMETRISI.mihrap;
  const ust = kutu[1] * y;
  const kemer = (k: { yanPay: number; merkezAlti: number; r: number }) => {
    const sol = k.yanPay * g;
    const sag = g - k.yanPay * g;
    const my = ust + k.merkezAlti * g;
    return `M${sol} ${y} V${my} A${k.r * g} ${k.r * g} 0 0 1 ${sag} ${my} V${y}`;
  };
  // Kemer saat alanına girerken solar: maske, `saatSolmasi`'nı kırılma noktalarında örnekleyen dikey geçiştir.
  const duraklar = saatSolmasiDuraklari(saatAlani);
  const yildizY = ust - m.yildiz.merkezUstu * g;
  // Kapsam çokgenin GERÇEK dikey aralığı (tepe köşe → en alt köşe; native ile aynı), sınır dairesi değil.
  const kose = besKoseliYildiz(g / 2, yildizY, m.yildiz.disR * g, m.yildiz.icR * g)
    .split(' ')
    .map((n) => Number(n.split(',')[1]));
  const yildizVar = y > 0 && !saateDegiyor(Math.min(...kose) / y, Math.max(...kose) / y, saatAlani);
  return (
    <>
      {duraklar ? (
        <Defs>
          <LinearGradient id={`${kimlik}-solma`} x1={0} y1={0} x2={0} y2={y} gradientUnits="userSpaceOnUse">
            {duraklar.map((d) => (
              <Stop key={d.konum} offset={d.konum} stopColor="#FFFFFF" stopOpacity={d.opaklik} />
            ))}
          </LinearGradient>
          <Mask id={`${kimlik}-saat`} maskUnits="userSpaceOnUse" x={0} y={0} width={g} height={y}>
            <Rect x={0} y={0} width={g} height={y} fill={`url(#${kimlik}-solma)`} />
          </Mask>
        </Defs>
      ) : null}
      <G mask={duraklar ? `url(#${kimlik}-saat)` : undefined} testID="duvar-mihrap-kemer">
        <Path d={kemer(m.dis)} fill="none" stroke={renk.metin} strokeOpacity={yuzde(m.dis.opaklik * carpan)} strokeWidth={m.dis.kalinlik * g} />
        <Path d={kemer(m.ic)} fill="none" stroke={renk.metin} strokeOpacity={yuzde(m.ic.opaklik * carpan)} strokeWidth={m.ic.kalinlik * g} />
      </G>
      {yildizVar ? (
        <Polygon
          testID="duvar-mihrap-yildiz"
          points={besKoseliYildiz(g / 2, yildizY, m.yildiz.disR * g, m.yildiz.icR * g)}
          fill={renk.metin}
          opacity={yuzde(m.yildiz.opaklik * carpan)}
        />
      ) : null}
    </>
  );
}

export const DuvarSahnesi: React.FC<Props> = React.memo(({ genislik: g, yukseklik: y, ayar, kutu, foto, susGoster = true, kimlik, saatAlani = null, an = null, anResim, cisimYeri, yildizsiz }) => {
  // Fotoğraf dosyası yoksa (silinmiş, başka cihazdan) native gibi gece zeminine düşülür.
  const etkin: DuvarKagidiAyari = ayar.zemin === 'foto' && !foto ? { ...ayar, zemin: 'gece' } : ayar;
  const renk = duvarRenkleri(etkin);
  const fotoYeri = etkin.zemin === 'foto' && foto ? fotoYerlesimi(g, y, foto.genislik, foto.yukseklik, etkin.foto) : null;
  const pay = PERDE_GEOMETRISI.pay * g;
  const perde = (k: YaziKutusu, dolgu: string, opaklik: number) => (
    <Rect
      testID="duvar-perde"
      x={k[0] * g - pay}
      y={k[1] * y - pay}
      width={(k[2] - k[0]) * g + 2 * pay}
      height={(k[3] - k[1]) * y + 2 * pay}
      rx={PERDE_GEOMETRISI.yaricap * g}
      fill={dolgu}
      opacity={opaklik}
    />
  );
  if (an) {
    const yer = anResmiYerlesimi(g, y);
    const konu = konuUstu(g, y);
    return (
      <View style={[SOLDAN_SAGA, { width: g, height: y, overflow: 'hidden', backgroundColor: '#000000' }]} pointerEvents="none">
        <Image testID={`duvar-an-${an}`} source={AN_RESIMLERI[anResim ?? anResmi(an, 0, null)]} fadeDuration={0} style={{ position: 'absolute', left: yer.sol, top: yer.ust, width: yer.genislik, height: yer.yukseklik }} />
        <Svg width={g} height={y} style={{ position: 'absolute', left: 0, top: 0 }}>
          {kutu && konuyaDegiyor(kutu[3], konu) ? perde(kutu, '#000000', AN_PERDESI) : null}
        </Svg>
      </View>
    );
  }
  return (
    <View style={[SOLDAN_SAGA, { width: g, height: y, overflow: 'hidden', backgroundColor: renk.zemin ?? '#000000' }]} pointerEvents="none">
      {fotoYeri && foto ? (
        <>
          <Image
            source={{ uri: foto.uri }}
            blurRadius={etkin.foto.bulaniklik * 0.04 * Math.min(g, y)}
            style={{ position: 'absolute', left: fotoYeri.sol, top: fotoYeri.ust, width: fotoYeri.genislik, height: fotoYeri.yukseklik }}
          />
          <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#000000', opacity: etkin.foto.karartma }} />
        </>
      ) : null}
      {/* Bir dp taşar (kap keser): küsuratlı ölçüde son piksele arkadaki siyah karışmasın. */}
      <Svg width={g + 1} height={y + 1} viewBox={`0 0 ${g} ${y}`} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0 }}>
        {gokMu(etkin.zemin) ? <GokKatmani sahne={GOK_SAHNELERI[etkin.zemin]} g={g} y={y} kutu={kutu} kimlik={kimlik} saatAlani={saatAlani} cisimYeri={cisimYeri} yildizsiz={yildizsiz} /> : null}
        {susGoster ? <SusKatmani ayar={etkin} renk={renk} g={g} y={y} kutu={kutu} kimlik={kimlik} saatAlani={saatAlani} /> : null}
        {renk.perde && kutu ? perde(kutu, renk.perde.renk, renk.perde.opaklik) : null}
      </Svg>
    </View>
  );
});
DuvarSahnesi.displayName = 'DuvarSahnesi';

/** Seçim şeridindeki küçük zemin karesi: yalnız göründüğü değerleri alır, yazı sürüklenirken yeniden çizilmez. */
export const ZeminKaresi: React.FC<{
  zemin: DuvarKagidiAyari['zemin'];
  paletRenk: string;
  genislik: number;
  yukseklik: number;
  kimlik: string;
  fotoAyari?: DuvarKagidiAyari['foto'];
  foto?: FotoKaynagi | null;
}> = React.memo(({ zemin, paletRenk, genislik, yukseklik, kimlik, fotoAyari, foto = null }) => (
  <DuvarSahnesi
    genislik={genislik}
    yukseklik={yukseklik}
    ayar={{ ...VARSAYILAN_DUVAR_AYARI, zemin, paletRenk, foto: fotoAyari ?? VARSAYILAN_DUVAR_AYARI.foto }}
    kutu={null}
    foto={foto}
    susGoster={false}
    kimlik={kimlik}
  />
));
ZeminKaresi.displayName = 'ZeminKaresi';
