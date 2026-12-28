/**
 * Ayeti hikâye görseli (1080 × 1920) olarak paylaşma: Instagram, WhatsApp ve Facebook hikâyesi aynı
 * orandadır. Arka plan uygulamadaki bütün duvar kâğıdı zeminleri ve sahneleri ya da kullanıcının
 * fotoğrafıdır; çizim duvar kâğıdıyla aynı bileşendir (`DuvarOnizleme`), künye ve meal kaynağı hep durur.
 *
 * Yazı ve logo hikâyenin güvenli alanındadır (`HIKAYE_BANDI`): üstte profil satırı,
 * altta yanıt kutusu görselin üstüne biner. Fotoğraf kopyalanmaz ve saklanmaz.
 */
import * as React from 'react';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  PanResponder,
  PixelRatio,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type ImageSourcePropType,
  type ViewInstance,
} from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { useRenkler } from '../../core/theme';
import { Logger } from '../../core/utils/Logger';
import { anDurumYazisi, type AnIcerigi, type AnResmi, type DuvarAni } from '../../core/icerik/duvarAnlari';
import { duvarRenkleri, fotoKaydir } from '../../core/icerik/duvarCizimi';
import { anAyetiGorunumu, isoGun, type GununAyetiGorunumu } from '../../core/icerik/gununAyeti';
import { VARSAYILAN_DUVAR_AYARI, type DuvarKagidiAyari, type DuvarZemini } from '../../core/icerik/gununAyetiYuku';
import { VARSAYILAN_FOTO, type DuvarFotoAyari } from '../../core/icerik/duvarTasarimi';
import { ozelGunBul, ramazanGunuMu } from '../../core/samimiyet/ozelGunler';
import type { Sozluk } from '../../core/dil/sozluk/tr';
import { Depolama } from '../../data/local/Depolama';
import type { AyarlarStackParamList } from '../../navigation/ayarlarEkranlari';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { NotSatiri } from '../components/ortak/NotSatiri';
import { ayetGorseliniPaylas } from '../components/gununAyeti/AyetGorseli';
import { DuvarOnizleme } from '../components/gununAyeti/duvar/DuvarOnizleme';
import { DuvarSahnesi, type FotoKaynagi } from '../components/gununAyeti/duvar/DuvarSahnesi';
import { useDuvarYaziTipleri } from '../components/gununAyeti/duvar/DuvarYazisi';
import { Kaydirici } from '../components/gununAyeti/duvar/Kaydirici';
import { ZEMIN_SIRASI, zeminEtiketi } from '../components/gununAyeti/duvar/duvarEtiketleri';
import { fotografSec } from '../components/gununAyeti/duvar/duvarFotografi';
import { useSonAyetler } from '../components/gununAyeti/duvar/useBugununAyeti';
import { useAktifDil, useMetin } from '../hooks/useMetin';

/** Görselin piksel genişliği; yüksekliği `ORAN` katı (1080 × 1920). */
const GORSEL_GENISLIGI = 1080;
const ORAN = 16 / 9;
/**
 * Yazının güvenli aralığı (yükseklik kesri): üst %14 profil satırı, alt %20 yanıt kutusu. Logo aralığın dışında,
 * güvenli alanın içindedir: düz zemin, gök ve fotoğrafta altta, sahnede üstte (altta camiyi, mihrabı kapatırdı).
 */
const HIKAYE_BANDI = [[0.14, 0.735]] as const;
const SAHNE_BANDI = [[0.195, 0.735]] as const;
const LOGO_MERKEZI = 0.775;
const SAHNE_LOGO_MERKEZI = 0.16;
/** Gök, düz zemin ve fotoğrafta yazının istenen merkezi; sahnede yazı konunun üstüne kendisi oturur. */
const YAZI_MERKEZI = 0.44;
/** Güneşin ve hilalin kendi konumları yazıya değerse buraya, yazının üstüne çizilir (küçük karede görünen görselde de olsun). */
const CISIM_YERI = [0.76, 0.17] as const;
const ONCEKI_SAYISI = 30;
const AYET_G = 220;
const KARE_G = 54;
const KARE_Y = KARE_G * ORAN;
const SERIT_ARALIK = 8;
const SERIT_KENAR = 14;

/** Paylaşılan sahneler (`duvarAnlari.ts` resimleri); küçük kareler ayrı ve küçük dosyadır (tam boy çözmek kare başına ~10 MB). */
const SAHNELER: readonly { resim: AnResmi; an: DuvarAni; kucuk: ImageSourcePropType }[] = [
  { resim: 'cuma', an: 'cuma', kucuk: require('../../../assets/duvar-anlar-kucuk/cuma.webp') },
  { resim: 'camide', an: 'camide', kucuk: require('../../../assets/duvar-anlar-kucuk/camide.webp') },
  { resim: 'camide-gece', an: 'camide', kucuk: require('../../../assets/duvar-anlar-kucuk/camide-gece.webp') },
  { resim: 'namazda-imsak', an: 'namazda', kucuk: require('../../../assets/duvar-anlar-kucuk/namazda-imsak.webp') },
  { resim: 'namazda', an: 'namazda', kucuk: require('../../../assets/duvar-anlar-kucuk/namazda.webp') },
  { resim: 'namazda-aksam', an: 'namazda', kucuk: require('../../../assets/duvar-anlar-kucuk/namazda-aksam.webp') },
  { resim: 'namazda-yatsi', an: 'namazda', kucuk: require('../../../assets/duvar-anlar-kucuk/namazda-yatsi.webp') },
  { resim: 'iftar', an: 'iftar', kucuk: require('../../../assets/duvar-anlar-kucuk/iftar.webp') },
  { resim: 'bayram', an: 'bayram', kucuk: require('../../../assets/duvar-anlar-kucuk/bayram.webp') },
  { resim: 'bayram-imsak', an: 'bayram', kucuk: require('../../../assets/duvar-anlar-kucuk/bayram-imsak.webp') },
];
/** Bu sahnelerin selamı görselde durur; "Namazdasın" ve "Camidesin" paylaşana ait değildir, yazılmaz. */
const SELAMLI: readonly DuvarAni[] = ['cuma', 'iftar', 'bayram'];
/** Ayet listesindeki sahne ayetleri; seçilince sahnesi de gelir. */
const SAHNE_AYETLERI: readonly Exclude<DuvarAni, 'cikis'>[] = ['cuma', 'camide', 'namazda', 'iftar', 'bayram'];

/** Selam başta yalnız günündeyse açıktır: salı günü "Hayırlı cumalar" paylaşılmasın. */
const selamGunuMu = (an: DuvarAni, gun: Date): boolean => {
  if (an === 'cuma') return gun.getDay() === 5;
  if (an === 'iftar') return ramazanGunuMu(isoGun(gun));
  const tur = ozelGunBul(isoGun(gun))?.tur;
  return tur === 'ramazanBayrami' || tur === 'kurbanBayrami';
};

interface AyetSecenegi {
  ayet: GununAyetiGorunumu;
  an: DuvarAni | null;
}

type ArkaPlan = DuvarZemini | AnResmi;
const ZEMINLER = ZEMIN_SIRASI.filter((z) => z !== 'foto');
const sahneBul = (arka: ArkaPlan) => SAHNELER.find((x) => x.resim === arka);

interface Secim {
  arka: ArkaPlan;
  arapca: boolean;
  logo: boolean;
}
const VARSAYILAN_SECIM: Secim = { arka: 'aksam', arapca: false, logo: true };

/** Bozuk ya da eksik kayıt varsayılanla tamamlanır; fotoğraf saklanmadığı için arka plan olarak geri gelmez. */
export function secimNormalize(ham: unknown): Secim {
  const k = (ham && typeof ham === 'object' ? ham : {}) as Partial<Record<keyof Secim, unknown>>;
  const arka = [...ZEMINLER, ...SAHNELER.map((x) => x.resim)].find((a) => a === k.arka);
  return { arka: arka ?? VARSAYILAN_SECIM.arka, arapca: k.arapca === true, logo: k.logo !== false };
}

const anAdi = (an: DuvarAni, s: Sozluk): string =>
  an === 'cuma' || an === 'cikis' ? s.vakit.cuma : an === 'camide' ? s.cami.harita.lejantCami : an === 'namazda' ? s.ayarlar.aramaGruplari.namaz : an === 'iftar' ? s.nowBar.adlar.iftar : s.oruc.isaretBayram;

const parmakMesafesi = (e: GestureResponderEvent): number | null => {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : null;
};

/** Küçük marka satırı; fotoğrafın üstünde koyu zeminli. */
const Logo: React.FC<{ genislik: number; merkez: number; renk: string; zeminli: boolean; marka: string }> = ({ genislik, merkez, renk, zeminli, marka }) => {
  const b = genislik / 412;
  return (
    <View testID="ayet-paylas-logo" style={{ position: 'absolute', left: 0, right: 0, top: genislik * ORAN * merkez - 20 * b, height: 40 * b, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 36 * b, borderRadius: 18 * b, paddingLeft: 7 * b, paddingRight: 13 * b, backgroundColor: zeminli ? 'rgba(0,0,0,0.42)' : 'transparent' }}>
        <Image source={require('../../../assets/logo-kucuk.webp')} fadeDuration={0} style={{ width: 24 * b, height: 24 * b, borderRadius: 6 * b }} />
        <Text allowFontScaling={false} style={{ marginLeft: 7 * b, fontSize: 14 * b, fontWeight: '600', color: renk }}>
          {marka}
        </Text>
      </View>
    </View>
  );
};

export const AyetPaylasSayfasi: React.FC = () => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const dil = useAktifDil();
  const { width: ekranG, height: ekranY } = useWindowDimensions();
  const yaziTipleri = useDuvarYaziTipleri();
  const route = useRoute<RouteProp<AyarlarStackParamList, 'AyetPaylas'>>();
  const sonAyetler = useSonAyetler(ONCEKI_SAYISI);

  const ayetler = useMemo(() => {
    const [suanki, ...onceki] = sonAyetler.map((x): AyetSecenegi => ({ ayet: x.ayet, an: null }));
    const sahneler = SAHNE_AYETLERI.map((an): AyetSecenegi => ({ ayet: anAyetiGorunumu(an, dil), an }));
    const liste = [suanki, ...sahneler, ...onceki].filter((x, i, hepsi) => hepsi.findIndex((y) => y.ayet.ref === x.ayet.ref) === i);
    return liste;
  }, [sonAyetler, dil]);
  const [ayetRef, setAyetRef] = useState(() => route.params?.ayetRef ?? ayetler[0].ayet.ref);
  const ayet = (ayetler.find((x) => x.ayet.ref === ayetRef) ?? ayetler[0]).ayet;

  const [secim, setSecim] = useState<Secim>(VARSAYILAN_SECIM);
  const [foto, setFoto] = useState<FotoKaynagi | null>(null);
  const [fotoAyari, setFotoAyari] = useState<DuvarFotoAyari>(VARSAYILAN_FOTO);
  const [fotoHatasi, setFotoHatasi] = useState(false);
  const [paylasiliyor, setPaylasiliyor] = useState(false);
  const gorselRef = useRef<ViewInstance>(null);
  const seritRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const dokunuldu = useRef(false);
  /** Kişinin bu açılışta seçtiği arka plan ayet değişince korunur. */
  const arkaSecildi = useRef(false);
  const [selam, setSelam] = useState<boolean | null>(null);

  useEffect(() => {
    Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.GUNUN_AYETI_PAYLASIM)
      .then((ham) => {
        if (!dokunuldu.current) setSecim(secimNormalize(ham));
      })
      .catch(() => undefined);
  }, []);

  const sec = (degisen: Partial<Secim>) => {
    dokunuldu.current = true;
    const yeni = { ...secim, ...degisen };
    setSecim(yeni);
    // Fotoğraf saklanmaz: kayıtta son hazır arka plan kalır.
    Depolama.guncelle<Partial<Secim>>(DEPOLAMA_ANAHTARLARI.GUNUN_AYETI_PAYLASIM, (eski) => ({ ...yeni, arka: yeni.arka === 'foto' ? eski?.arka : yeni.arka })).catch(() => undefined);
  };

  const fotoSec = async () => {
    setFotoHatasi(false);
    try {
      const f = await fotografSec();
      if (!f) return;
      setFoto(f);
      setFotoAyari(VARSAYILAN_FOTO);
      sec({ arka: 'foto' });
    } catch (e) {
      Logger.warn('AyetPaylas', 'Fotoğraf seçilemedi', e);
      setFotoHatasi(true);
    }
  };

  const ayetSec = (ref: string) => {
    setAyetRef(ref);
    const an = ayetler.find((x) => x.ayet.ref === ref)?.an;
    if (an && an !== 'cikis' && !arkaSecildi.current) sec({ arka: an });
  };

  // Seçili kare şeridin ortasına gelir; hatırlanan ya da ayetle gelen seçim ekran dışında kalmasın.
  useEffect(() => {
    const sira = secim.arka === 'foto' ? 0 : 1 + [...SAHNELER.map((x) => x.resim as ArkaPlan), ...ZEMINLER].indexOf(secim.arka);
    seritRef.current?.scrollTo({ x: Math.max(0, SERIT_KENAR + sira * (KARE_G + 6 + SERIT_ARALIK) - (ekranG - 32 - KARE_G) / 2), animated: true });
  }, [secim.arka, ekranG]);

  const sahne = sahneBul(secim.arka);
  const selamAcik = !!sahne && SELAMLI.includes(sahne.an) && (selam ?? selamGunuMu(sahne.an, new Date()));
  const fotoKipi = secim.arka === 'foto' && foto !== null;
  const ayar = useMemo<DuvarKagidiAyari>(
    () => ({
      ...VARSAYILAN_DUVAR_AYARI,
      zemin: sahne ? 'yatsi' : (secim.arka as DuvarZemini),
      arapca: secim.arapca,
      paletRenk: renkler.birincil,
      foto: fotoAyari,
      yazi: { ...VARSAYILAN_DUVAR_AYARI.yazi, anaY: sahne ? null : YAZI_MERKEZI },
      sus: { ...VARSAYILAN_DUVAR_AYARI.sus, tur: sahne || secim.arka === 'foto' ? 'yok' : 'girih' },
      an: { ...VARSAYILAN_DUVAR_AYARI.an, durum: selamAcik },
    }),
    [sahne, secim, selamAcik, renkler.birincil, fotoAyari]
  );
  const an = useMemo<(AnIcerigi & { resim: AnResmi }) | null>(
    () => (sahne ? { ...ayet, gun: sahne.an, baslangicMs: 0, durum: anDurumYazisi(sahne.an, dil), resim: sahne.resim } : null),
    [sahne, ayet, dil]
  );

  const gorsel = (genislik: number, kimlik: string) => (
    <DuvarOnizleme
      genislik={genislik}
      yukseklik={genislik * ORAN}
      ayar={ayar}
      ayet={ayet}
      ekran="ana"
      platform="android"
      foto={foto}
      yaziTipleri={yaziTipleri}
      kimlik={kimlik}
      an={an}
      bantlar={sahne && secim.logo ? SAHNE_BANDI : HIKAYE_BANDI}
      cisimYeri={CISIM_YERI}
    >
      {secim.logo ? <Logo genislik={genislik} merkez={sahne ? SAHNE_LOGO_MERKEZI : LOGO_MERKEZI} renk={sahne || fotoKipi ? '#FFFFFF' : duvarRenkleri(ayar).metin} zeminli={fotoKipi} marka={s.ortak.marka} /> : null}
    </DuvarOnizleme>
  );

  const onizlemeG = Math.round(Math.min((ekranY * 0.35) / ORAN, ekranG - 64));

  // Fotoğraf: tek parmakla kayar, iki parmakla yaklaşır (duvar kâğıdı düzenleyicisiyle aynı).
  const anlik = useRef({ foto, fotoAyari, fotoKipi, onizlemeG, b: null as { foto: DuvarFotoAyari; mesafe: number | null } | null });
  anlik.current = { ...anlik.current, foto, fotoAyari, fotoKipi, onizlemeG };
  const birak = useCallback(() => {
    anlik.current.b = null;
  }, []);
  const yanit = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => anlik.current.fotoKipi,
      onMoveShouldSetPanResponder: () => anlik.current.fotoKipi,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        anlik.current.b = { foto: anlik.current.fotoAyari, mesafe: parmakMesafesi(e) };
      },
      onPanResponderMove: (e, g) => {
        const { b, foto: f, onizlemeG: gen } = anlik.current;
        if (!b || !f) return;
        const simdi = parmakMesafesi(e);
        if (simdi === null && b.mesafe !== null) return; // iki parmaktan biri kalktı: fotoğraf sıçramasın
        if (simdi !== null && b.mesafe === null) {
          b.mesafe = simdi;
          return;
        }
        const yakinlik = simdi !== null && b.mesafe !== null ? Math.min(4, Math.max(1, (b.foto.yakinlik * simdi) / Math.max(1, b.mesafe))) : b.foto.yakinlik;
        const konum = fotoKaydir(gen, gen * ORAN, f.genislik, f.yukseklik, { ...b.foto, yakinlik }, simdi === null ? g.dx : 0, simdi === null ? g.dy : 0);
        setFotoAyari((t) => ({ ...t, yakinlik, ...konum }));
      },
      onPanResponderRelease: birak,
      onPanResponderTerminate: birak,
    })
  ).current;

  const paylas = async () => {
    if (paylasiliyor) return;
    setPaylasiliyor(true);
    try {
      if (!(await ayetGorseliniPaylas(gorselRef.current, m.baslik))) kisaBildirimGoster(m.sayfa.paylasilamadi);
    } catch (e) {
      Logger.warn('AyetPaylas', 'Görsel paylaşılamadı', e);
      kisaBildirimGoster(m.sayfa.paylasilamadi);
    } finally {
      setPaylasiliyor(false);
    }
  };

  const kare = (ad: ArkaPlan, etiket: string, erisim: string, ic: React.ReactNode, onPress: () => void) => {
    const secili = secim.arka === ad;
    return (
      <TouchableOpacity
        key={ad}
        testID={`ayet-paylas-arka-${ad}`}
        onPress={() => {
          arkaSecildi.current = true;
          setSelam(null);
          onPress();
        }}
        accessibilityRole="radio" accessibilityLabel={erisim} accessibilityState={{ selected: secili }} activeOpacity={0.8} style={{ width: KARE_G + 6, alignItems: 'center' }}>
        <View style={{ borderRadius: 14, padding: 2, borderWidth: 2, borderColor: secili ? renkler.birincil : 'transparent' }}>
          <View style={{ width: KARE_G, height: KARE_Y, borderRadius: 10, borderWidth: 1, borderColor: renkler.sinir, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.arkaplan }}>{ic}</View>
        </View>
        <Text numberOfLines={1} style={{ fontSize: 11, marginTop: 4, fontWeight: secili ? '700' : '400', color: secili ? renkler.birincil : renkler.metinIkincil }}>
          {etiket}
        </Text>
      </TouchableOpacity>
    );
  };

  const cip = (baslik: string, acik: boolean, onDegistir: (d: boolean) => void, testID: string) => (
    <TouchableOpacity
      testID={testID}
      onPress={() => onDegistir(!acik)}
      accessibilityRole="switch"
      accessibilityLabel={baslik}
      accessibilityState={{ checked: acik }}
      activeOpacity={0.8}
      style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', borderColor: acik ? renkler.birincil : renkler.sinir, backgroundColor: acik ? `${renkler.birincil}14` : renkler.kartArkaplan }}
    >
      <FontAwesome5 name={acik ? 'check' : 'plus'} size={12} color={acik ? renkler.birincil : renkler.metinIkincil} />
      <Text style={{ marginStart: 8, fontSize: 14, fontWeight: '600', color: acik ? renkler.metin : renkler.metinIkincil }}>{baslik}</Text>
    </TouchableOpacity>
  );

  const ayetKarti = ({ item: { ayet: a } }: { item: AyetSecenegi }) => {
    const secili = a.ref === ayet.ref;
    return (
      <TouchableOpacity
        testID={`ayet-paylas-ayet-${a.ref}`}
        onPress={() => ayetSec(a.ref)}
        accessibilityRole="radio"
        accessibilityLabel={`${a.kisaKunye}. ${a.meal ?? a.ar}`}
        accessibilityState={{ selected: secili }}
        activeOpacity={0.8}
        style={{ width: AYET_G, height: 92, marginEnd: SERIT_ARALIK, padding: 12, borderRadius: 16, borderWidth: 1.5, borderColor: secili ? renkler.birincil : renkler.sinir, backgroundColor: renkler.kartArkaplan }}
      >
        <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: secili ? renkler.birincil : renkler.metinIkincil }}>{a.kisaKunye}</Text>
        <Text numberOfLines={2} style={{ marginTop: 4, fontSize: 14, lineHeight: 20, color: renkler.metin }}>{a.meal ?? a.ar}</Text>
      </TouchableOpacity>
    );
  };

  const kart = { backgroundColor: renkler.kartArkaplan, borderRadius: 24, padding: 16, marginTop: 12 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: renkler.arkaplan }}>
      {/* Paylaşılan görsel: ekran dışında tam boyda çizilir, yalnız yakalanır. */}
      <View style={{ position: 'absolute', left: -10000, top: 0 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View ref={gorselRef} collapsable={false}>
          {gorsel(GORSEL_GENISLIGI / PixelRatio.get(), 'paylas-tam')}
        </View>
      </View>

      {/* Önizleme kaymaz: ayet, logo ya da arka plan değişince sonuç hep görünür. */}
      <View style={{ paddingTop: 12, paddingBottom: 4 }}>
        <View
          testID="ayet-paylas-onizleme"
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${m.sayfa.gorselPaylasin}. ${ayet.meal ?? ayet.ar} ${ayet.kisaKunye}`}
          style={{ alignSelf: 'center', width: onizlemeG, height: onizlemeG * ORAN, borderRadius: 22, overflow: 'hidden' }}
          {...yanit.panHandlers}
        >
          {gorsel(onizlemeG, 'paylas-onizleme')}
        </View>
        {fotoKipi ? <Text style={{ marginTop: 8, textAlign: 'center', fontSize: 12, color: renkler.metinIkincil }}>{m.duvar.fotoIpucu}</Text> : null}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={{ ...kart, paddingHorizontal: 0 }}>
          <ScrollView ref={seritRef} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={m.ayar.zemin} contentContainerStyle={{ gap: SERIT_ARALIK, paddingHorizontal: SERIT_KENAR }}>
            {kare(
              'foto',
              m.duvar.foto,
              fotoKipi ? `${m.duvar.foto}. ${m.duvar.degistirin}` : m.duvar.foto,
              foto ? <Image source={{ uri: foto.uri }} resizeMethod="resize" style={{ width: KARE_G, height: KARE_Y }} /> : <FontAwesome5 name="image" size={20} color={renkler.birincil} />,
              () => (foto && secim.arka !== 'foto' ? sec({ arka: 'foto' }) : void fotoSec())
            )}
            {SAHNELER.map((x) =>
              kare(x.resim, anAdi(x.an, s), `${anAdi(x.an, s)} ${SAHNELER.filter((y) => y.an === x.an).indexOf(x) + 1}`, <Image source={x.kucuk} style={{ width: KARE_G, height: KARE_Y }} />, () => sec({ arka: x.resim }))
            )}
            {ZEMINLER.map((z) =>
              kare(z, zeminEtiketi(z, s), zeminEtiketi(z, s), <DuvarSahnesi genislik={KARE_G} yukseklik={KARE_Y} ayar={{ ...ayar, zemin: z }} kutu={null} susGoster={false} kimlik={`paylas-${z}`} />, () => sec({ arka: z }))
            )}
          </ScrollView>
          {fotoHatasi ? <NotSatiri testID="ayet-paylas-foto-hata" metin={m.duvar.fotoKaydedilemedi} tip="uyari" style={{ marginTop: 12, marginHorizontal: 16 }} /> : null}
          {fotoKipi ? (
            <View style={{ marginTop: 10, paddingHorizontal: 16 }}>
              <Kaydirici testID="ayet-paylas-karartma" etiket={m.duvar.karartma} deger={fotoAyari.karartma} min={0} max={0.85} onDegistir={(karartma) => setFotoAyari((t) => ({ ...t, karartma }))} />
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {cip(m.sayfa.logoGoster, secim.logo, (logo) => sec({ logo }), 'ayet-paylas-logo-anahtar')}
          {ayet.meal ? cip(s.rehber.sayfa.secim.arapca, secim.arapca, (arapca) => sec({ arapca }), 'ayet-paylas-arapca') : null}
          {sahne && SELAMLI.includes(sahne.an) ? cip(anDurumYazisi(sahne.an, dil), selamAcik, setSelam, 'ayet-paylas-selam') : null}
        </View>

        <FlatList
          horizontal
          data={ayetler}
          extraData={ayet.ref}
          keyExtractor={(x) => x.ayet.ref}
          renderItem={ayetKarti}
          getItemLayout={(_, index) => ({ length: AYET_G + SERIT_ARALIK, offset: (AYET_G + SERIT_ARALIK) * index, index })}
          initialScrollIndex={Math.max(0, ayetler.findIndex((x) => x.ayet.ref === ayet.ref))}
          initialNumToRender={4}
          showsHorizontalScrollIndicator={false}
          accessibilityRole="radiogroup"
          accessibilityLabel={m.baslik}
          style={{ marginTop: 12, marginHorizontal: -16 }}
          contentContainerStyle={{ paddingHorizontal: 16 }}
        />
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderTopWidth: 1, borderTopColor: renkler.sinir, backgroundColor: renkler.kartArkaplan }}>
        <TouchableOpacity
          testID="ayet-paylas-dugme"
          onPress={paylas}
          disabled={paylasiliyor}
          accessibilityRole="button"
          accessibilityState={{ disabled: paylasiliyor, busy: paylasiliyor }}
          activeOpacity={0.8}
          style={{ minHeight: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.birincil, opacity: paylasiliyor ? 0.7 : 1 }}
        >
          {paylasiliyor ? <ActivityIndicator color="#FFFFFF" /> : <FontAwesome5 name="share-alt" size={15} color="#FFFFFF" />}
          <Text style={{ marginStart: 10, fontSize: 16, fontWeight: '700', color: '#FFFFFF' }}>{s.seri.kutlama.paylasin}</Text>
        </TouchableOpacity>
        <Text style={{ marginTop: 6, textAlign: 'center', fontSize: 12, color: renkler.metinIkincil }}>{m.sayfa.hikayeNotu}</Text>
      </View>
    </View>
  );
};

export default AyetPaylasSayfasi;
