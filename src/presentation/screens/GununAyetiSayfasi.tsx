/**
 * "Günün ayeti": widget'a dokununca (`namazakisi://gunun-ayeti`) ve Ayarlar'ın üstündeki karttan açılır.
 * Ekranın kendisi duvar kâğıdıdır; ayet onun üstünde okunur, görünüm, kilit ekranı, sıklık ve paylaşma
 * alttaki paneldedir. Kalem yazıyı düzenler, "Tüm ayarlar" `DuvarDuzenleyici`'yi açar.
 *
 * Ayet widget ve duvar kâğıdıyla AYNI seçimden gelir (`core/icerik/gununAyeti.ts`). Arapça Tanzil'den,
 * meal QuranEnc'ten birebir; tam künye ve Tanzil bağlantısı açılan panelde görünür (lisans/atıf şartı).
 */
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Linking, Platform, StatusBar, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRenkler, useTema } from '../../core/theme';
import { iosDurumCubugu } from '../../navigation/iosDurumCubugu';
import { Logger } from '../../core/utils/Logger';
import { kontrastOrani } from '../../core/utils/kontrastOrani';
import { GUNLUK_ICERIKLER } from '../../core/icerik/gununAyeti';
import { duvarRenkleri, gokMu } from '../../core/icerik/duvarCizimi';
import type { DuvarPlatformu } from '../../core/icerik/duvarTasarimi';
import { VARSAYILAN_DUVAR_AYARI, type DuvarKagidiAyari, type DuvarYeri } from '../../core/icerik/gununAyetiYuku';
import type { AyarlarStackParamList } from '../../navigation/ayarlarEkranlari';
import { useHareketAzalt } from '../hooks/useHareketAzalt';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { useMetin } from '../hooks/useMetin';
import { BildirimModali } from '../components/common/BildirimModali';
import { YonluIkon } from '../components/common/YonluIkon';
import { AnahtarSatiri } from '../components/ortak/AnahtarSatiri';
import { GeriAlBandiKatmani, geriAlBandiGoster, geriAlBandiniKapat } from '../components/ortak/GeriAlBandi';
import { NotSatiri } from '../components/ortak/NotSatiri';
import { SecenekListesi } from '../components/ortak/SecenekListesi';
import { surumuKoru } from '../components/metin/surumuKoru';
import { useDuvarYaziTipleri, yaziTipiAdi } from '../components/gununAyeti/duvar/DuvarYazisi';
import { fotografiSil, fotografSecVeKopyala } from '../components/gununAyeti/duvar/duvarFotografi';
import { useAnlikDuvarAyari } from '../components/gununAyeti/duvar/useAnlikDuvarAyari';
import { useAyetSikligi, useBugununAyeti, useGunlukIcerik, useSonAyetler } from '../components/gununAyeti/duvar/useBugununAyeti';
import { useFotoKaynagi } from '../components/gununAyeti/duvar/useFotoKaynagi';
import { AltPanel, CEKMECE, PANEL_SURESI } from '../components/gununAyeti/ekran/AltPanel';
import { ayetZamani, icerikEtiketi, siklikEtiketi } from '../components/gununAyeti/ekran/ayetEtiketleri';
import { DuzenlemePaneli } from '../components/gununAyeti/ekran/DuzenlemePaneli';
import { GokGecisi } from '../components/gununAyeti/ekran/GokGecisi';
import { GorunumSeridi, seciliGorunum, type Gorunum } from '../components/gununAyeti/ekran/GorunumSeridi';
import { KilitKurulumPaneli } from '../components/gununAyeti/ekran/KilitKurulumPaneli';
import { KilitOnizleme } from '../components/gununAyeti/ekran/KilitOnizleme';
import { OkunanAyet } from '../components/gununAyeti/ekran/OkunanAyet';
import { PanelDugmesi, PanelSatiri } from '../components/gununAyeti/ekran/PanelParcalari';
import { PaylasPaneli } from '../components/gununAyeti/ekran/PaylasPaneli';
import { SiklikPaneli } from '../components/gununAyeti/ekran/SiklikPaneli';
import { WidgetEkleme } from '../components/gununAyeti/ekran/WidgetEkleme';
import { useAyetGecisi } from '../components/gununAyeti/ekran/useAyetGecisi';
import { ayetServisi, useDuvarAyari } from '../components/gununAyeti/ekran/useDuvarAyari';

type Navigasyon = { navigate: (ekran: string, params?: object) => void; goBack: () => void; setOptions: (secenek: object) => void; getParent: () => { navigate: (ekran: string) => void } | undefined; addListener: (olay: 'beforeRemove', f: (e: { data: { action: { type: string } } }) => void) => () => void };
type Panel = 'ana' | 'ayrinti' | 'siklik' | 'paylas' | 'duzen' | 'kurulum';

/**
 * Sabit adres: dışarıdan gelmediği için `guvenilirBaglantiMi`'ye (güncelleme indirme listesi)
 * girmez; o listeyi genişletmek APK indirme güvenini de genişletirdi.
 */
const TANZIL_ADRESI = 'https://tanzil.net/';
const ONCEKI_SAYISI = 4;
const UST_BAR = 52;
/** Ayetin altındaki "‹ Bugün ›" satırı ve boşluğu. */
const GEZINME = 56;
/** Açılınca kilit ekranının kendiliğinden göründüğü süre. */
const ONIZLEME_MS = 2600;
/** Güneş ve hilal ayetin üstüne binmeyecekse sağ üstte durur. */
const CISIM_YERI = [0.745, 0.083] as const;

export const GununAyetiSayfasi: React.FC = () => {
  const renkler = useRenkler();
  const { koyuMu } = useTema();
  const s = useMetin();
  const m = s.gununAyeti;
  const navigation = useNavigation() as unknown as Navigasyon;
  const odakta = useIsFocused();
  const insets = useSafeAreaInsets();
  const azalt = useHareketAzalt();
  const android = Platform.OS === 'android';
  const platform: DuvarPlatformu = Platform.OS === 'ios' ? 'ios' : 'android';

  const [kap, setKap] = useState({ g: 0, y: 0 });
  const [panel, setPanel] = useState<Panel>('ana');
  const [panelY, setPanelY] = useState(0);
  /** `kisa` kendiliğinden kapanır (sonucu bir an gösterir); `acik` kişi istediği için kapatılana kadar durur. */
  const [onizle, setOnizle] = useState<'kisa' | 'acik' | null>(null);
  const [onayGorunur, setOnayGorunur] = useState(false);
  const [fotoHatasi, setFotoHatasi] = useState<string | null>(null);
  const [sabitlenebilir, setSabitlenebilir] = useState(false);

  const { ayar: kayitli, engelli, yazilamadi, goster, kaydet } = useDuvarAyari();
  const ayar = kayitli ?? VARSAYILAN_DUVAR_AYARI;
  const ayarRef = useRef(ayar);
  ayarRef.current = ayar;
  const anlikAyar = useAnlikDuvarAyari(kayitli) ?? ayar;
  const foto = useFotoKaynagi(ayar.foto.dosya);
  const yaziTipleri = useDuvarYaziTipleri();
  const siklik = useAyetSikligi();
  const icerik = useGunlukIcerik();
  const { params } = useRoute<RouteProp<AyarlarStackParamList, 'GununAyeti'>>();
  // Ana sayfadaki sorudan ya da widget'tan gelen, dokunduğu şeyi okur (seçimi başka olsa da); panelde seçim yapınca kendi seçimine döner.
  // Derin bağlantıdan gelen değer süzülür: tanınmayan içerik kişinin seçimini ezmez.
  const gelen = GUNLUK_ICERIKLER.find((x) => x === params?.icerik);
  const [gelenIcerik, setGelenIcerik] = useState(gelen);
  useEffect(() => setGelenIcerik(gelen), [params, gelen]);
  const [acilanCevap, setAcilanCevap] = useState<string | null>(null);
  const ayetler = useSonAyetler(ONCEKI_SAYISI, gelenIcerik);
  /** Kilit ekranında duran: ana sayfadan ya da widget'tan gelinse de kişinin kendi seçimi. */
  const kilitAyeti = useBugununAyeti();
  const gecis = useAyetGecisi(ayetler.length);
  const { basaDon } = gecis;
  const okunan = ayetler[gecis.i];
  const { ayet } = okunan;

  useEffect(basaDon, [siklik, icerik, gelenIcerik, basaDon]);

  // Ana sayfadan gelen, geri dönünce yine ana sayfayı görür (rehberle aynı yol).
  const anaEkrandan = params?.anaEkrandan;
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (anaEkrandan && e.data.action.type !== 'POP_TO_TOP') setTimeout(() => navigation.getParent()?.navigate('AnaSayfa'), 0);
      }),
    [navigation, anaEkrandan]
  );

  useEffect(() => {
    if (!android) return;
    let iptal = false;
    Promise.resolve()
      .then(() => ayetServisi().widgetSabitlenebilirMi())
      .then((d) => {
        if (!iptal) setSabitlenebilir(d);
      })
      .catch(() => undefined);
    return () => {
      iptal = true;
    };
  }, [android]);

  // Değiştirilen fotoğraflar "Geri al" için ekran kapanana kadar durur.
  const eskiFotolar = useRef(new Set<string>());
  useEffect(() => {
    const eskiler = eskiFotolar.current;
    return () => {
      geriAlBandiniKapat();
      eskiler.delete(ayarRef.current.foto.dosya ?? '');
      eskiler.forEach((d) => fotografiSil(d).catch(() => undefined));
    };
  }, []);

  // Okuma alanı hep ana panele göre: başka panel açılınca yazı yeniden kırılmaz, yalnız kayar.
  const anaY = useRef(0);
  if (panel === 'ana' && panelY) anaY.current = panelY;
  const ust = insets.top + UST_BAR;
  const alan = kap.y && anaY.current ? Math.max(120, kap.y - anaY.current - ust - GEZINME) : 0;
  const [blokY, setBlokY] = useState(0);
  const yaziUstu = ust + Math.max(0, alan - blokY) / 2;
  const kayma = useRef(new Animated.Value(0)).current;
  const olcek = useRef(new Animated.Value(1)).current;
  const gezinme = useRef(new Animated.Value(1)).current;
  // Büyük panelde ayet panelin altında yarım kalmaz: kalan yere ortalanır, sığmazsa bütünüyle küçülür.
  const gorunen = panel === 'ana' ? alan : Math.min(alan, kap.y - panelY - ust - 12);
  const hedefKayma = -(alan - gorunen) / 2;
  const hedefOlcek = blokY ? Math.min(1, Math.max(0, gorunen) / Math.min(blokY, alan)) : 1;
  useEffect(() => {
    const ayarla = [
      { deger: kayma, toValue: hedefKayma },
      { deger: olcek, toValue: hedefOlcek },
      { deger: gezinme, toValue: panel === 'ana' ? 1 : 0 },
    ];
    if (azalt) ayarla.forEach((a) => a.deger.setValue(a.toValue));
    else Animated.parallel(ayarla.map((a) => Animated.timing(a.deger, { toValue: a.toValue, duration: PANEL_SURESI, easing: CEKMECE, useNativeDriver: true }))).start();
  }, [hedefKayma, hedefOlcek, panel, azalt, kayma, olcek, gezinme]);

  /** Kalem açılırken yazı; çarpı ve geri buna döner. `null` = "Tüm ayarlar"dan geçildi, orası kendi kaydeder. */
  const ilkYazi = useRef<DuvarKagidiAyari['yazi'] | null>(null);
  const anaPaneleDon = useCallback(() => {
    const ilk = ilkYazi.current;
    ilkYazi.current = null;
    if (ilk && ilk !== ayarRef.current.yazi) void kaydet({ ...ayarRef.current, yazi: ilk }, false);
    setPanel('ana');
  }, [kaydet]);
  const onizlemeyiKapat = useCallback(() => setOnizle(null), []);
  useDonanimGeriTusu(
    odakta && (panel !== 'ana' || onizle !== null),
    useCallback(() => {
      if (onizle) setOnizle(null);
      else anaPaneleDon();
    }, [onizle, anaPaneleDon])
  );
  useEffect(() => {
    if (onizle !== 'kisa') return;
    const z = setTimeout(() => setOnizle(null), ONIZLEME_MS);
    return () => clearTimeout(z);
  }, [onizle]);

  /** Açık duvar kâğıdı hemen değişir; kapalıysa ekranın kendisi sonucu gösterir. */
  const gorunumYaz = (yeni: DuvarKagidiAyari) => {
    const eski = ayarRef.current;
    void kaydet(yeni);
    if (android && eski.acik && !engelli) geriAlBandiGoster({ mesaj: m.ekran.degisti, ikon: 'image', geriAl: () => kaydet({ ...ayarRef.current, zemin: eski.zemin, vakteUysun: eski.vakteUysun, paletRenk: eski.paletRenk, foto: eski.foto }) });
  };

  const fotoSec = async () => {
    try {
      const f = await fotografSecVeKopyala();
      if (!f) return;
      if (f.iosAktarilamadi) {
        fotografiSil(f.dosya).catch(() => undefined);
        setFotoHatasi(m.duvar.fotoAktarilamadi);
        return;
      }
      const eski = ayarRef.current;
      if (eski.foto.dosya) eskiFotolar.current.add(eski.foto.dosya);
      eskiFotolar.current.add(f.dosya);
      gorunumYaz({ ...eski, zemin: 'foto', foto: { ...eski.foto, dosya: f.dosya, x: 0.5, y: 0.5, yakinlik: 1 } });
    } catch (e) {
      Logger.warn('GununAyeti', 'Fotoğraf alınamadı', e);
      setFotoHatasi(m.duvar.fotoKaydedilemedi);
    }
  };

  const gorunumSec = (g: Gorunum) => {
    const a = ayarRef.current;
    setFotoHatasi(null);
    if (g === 'foto') {
      // Seçiliyken yeniden dokunmak fotoğrafı değiştirir; dosyası okunamıyorsa da yenisi istenir.
      if (a.zemin !== 'foto' && foto) gorunumYaz({ ...a, zemin: 'foto' });
      else void fotoSec();
      return;
    }
    if (g === seciliGorunum(a)) return;
    if (g === 'vakit') gorunumYaz({ ...a, vakteUysun: true, zemin: gokMu(a.zemin) ? a.zemin : 'imsak' });
    else gorunumYaz({ ...a, zemin: g, vakteUysun: gokMu(g) ? false : a.vakteUysun, paletRenk: g === 'palet' ? renkler.birincil : a.paletRenk });
  };
  const gorunumSecRef = useRef(gorunumSec);
  gorunumSecRef.current = gorunumSec;
  const seritSec = useCallback((g: Gorunum) => gorunumSecRef.current(g), []);

  const kilitAnahtari = (acik: boolean) => {
    if (acik) {
      setOnayGorunur(true);
      return;
    }
    void kaydet({ ...ayarRef.current, acik: false });
    geriAlBandiGoster({ mesaj: m.ekran.durdu, ikon: 'lock-open', geriAl: () => kaydet({ ...ayarRef.current, acik: true }) });
  };

  const yaziYaz = useCallback(
    (yazi: Partial<DuvarKagidiAyari['yazi']>, bitti: boolean) => {
      const yeni = { ...ayarRef.current, yazi: { ...ayarRef.current.yazi, ...yazi } };
      ayarRef.current = yeni;
      if (bitti) void kaydet(yeni, false);
      else goster(yeni);
    },
    [goster, kaydet]
  );
  const duzenlemeyiBitir = () => {
    const degisti = ilkYazi.current !== null && ilkYazi.current !== ayarRef.current.yazi;
    ilkYazi.current = null;
    // Yazı kilit ekranı içindir; orada durmuyorsa sonraki adım kurmaktır.
    setPanel(!android && degisti ? 'kurulum' : 'ana');
    if (!android || engelli) return;
    if (!ayarRef.current.acik) {
      if (degisti) setOnayGorunur(true);
      return;
    }
    void kaydet(ayarRef.current);
    setOnizle('kisa');
  };

  const duzenleyiciyiAc = () => {
    ilkYazi.current = null;
    geriAlBandiniKapat();
    navigation.navigate('DuvarDuzenleyici');
  };

  const cizilen = useMemo<DuvarKagidiAyari>(() => (anlikAyar.zemin === 'foto' && !foto ? { ...anlikAyar, zemin: 'gece' } : anlikAyar), [anlikAyar, foto]);
  const { metin: renk, perde } = duvarRenkleri(cizilen);
  const koyuYazi = kontrastOrani(renk, '#FFFFFF') > 4.5;
  const acikDurumYazisi = panel === 'duzen' ? koyuMu : !koyuYazi;
  React.useLayoutEffect(() => navigation.setOptions(iosDurumCubugu(acikDurumYazisi)), [navigation, acikDurumYazisi]);
  const yerler: { deger: DuvarYeri; etiket: string }[] = [
    { deger: 'kilit', etiket: m.ayar.yerler.kilit },
    { deger: 'ana', etiket: m.ayar.yerler.ana },
    { deger: 'ikisi', etiket: m.ayar.yerler.ikisi },
  ];
  const kilitOzeti = engelli ? m.ayar.kullanilamiyor : !ayar.acik ? m.ayar.duvarKapaliOzet : siklik === 'gun' ? m.ekran.herGunImsakta : m.ekran.yenilenir;
  const sahneGizli = onizle !== null || panel === 'duzen';
  const yildizsiz = useMemo(() => [yaziUstu / (kap.y || 1), (yaziUstu + blokY) / (kap.y || 1)] as const, [yaziUstu, blokY, kap.y]);
  const cizimOrtak = { ayar: cizilen, ayet, foto, yaziTipleri };

  const gezinmeDugmesi = (d: 1 | -1) => {
    const son = d === 1 ? gecis.i >= ayetler.length - 1 : gecis.i === 0;
    return (
      <TouchableOpacity
        testID={d === 1 ? 'gunun-ayeti-onceki' : 'gunun-ayeti-sonraki'}
        onPress={() => gecis.git(d)}
        disabled={son}
        accessibilityRole="button"
        accessibilityLabel={d === 1 ? s.gununAyeti.sayfa.onceki : s.gununAyeti.sayfa.sonraki}
        accessibilityState={{ disabled: son }}
        style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center', opacity: son ? 0.35 : 1 }}
      >
        <YonluIkon name={d === 1 ? 'chevron-left' : 'chevron-right'} size={15} color={renk} />
      </TouchableOpacity>
    );
  };

  const yalnizAna = ayar.yer === 'ana';
  const anaPanel = (
    <View>
      <GorunumSeridi secili={seciliGorunum(ayar)} foto={foto} onSec={seritSec} />
      <View style={{ paddingHorizontal: 18 }}>
        {fotoHatasi ? <NotSatiri testID="gunun-ayeti-foto-hata" metin={fotoHatasi} tip="uyari" style={{ marginTop: 8 }} /> : null}
        {android ? (
          <AnahtarSatiri testID="gunun-ayeti-duvar-anahtar" ikon={yalnizAna ? 'mobile-alt' : 'lock'} kapaliIkon={yalnizAna ? 'mobile-alt' : 'lock-open'} baslik={yalnizAna ? m.ayar.yerler.ana : m.ekran.kilitte} ozet={kilitOzeti} deger={ayar.acik && !engelli} devreDisi={engelli || !kayitli} onDegistir={kilitAnahtari} />
        ) : (
          <PanelSatiri testID="gunun-ayeti-kur" ikon="lock" baslik={m.ekran.kilitte} ozet={m.ekran.birKezKurulur} sagIkon="chevron-right" onPress={() => setPanel('kurulum')} />
        )}
        {engelli ? <NotSatiri metin={m.ayar.engelli} tip="uyari" style={{ marginBottom: 10 }} /> : null}
        {yazilamadi && ayar.acik && !engelli ? <NotSatiri testID="gunun-ayeti-yazilamadi" metin={m.ayar.yazilamadi} tip="uyari" style={{ marginBottom: 10 }} /> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PanelDugmesi testID="gunun-ayeti-siklik-ac" ikon="clock" metin={`${icerikEtiketi(icerik, s)} · ${siklikEtiketi(siklik, s)}`} onPress={() => setPanel('siklik')} />
          <PanelDugmesi testID="gunun-ayeti-paylas-ac" ana ikon="share-alt" metin={s.seri.kutlama.paylasin} onPress={() => setPanel('paylas')} />
        </View>
        <TouchableOpacity
          testID="gunun-ayeti-digerleri"
          onPress={() => setPanel(panel === 'ayrinti' ? 'ana' : 'ayrinti')}
          accessibilityRole="button"
          accessibilityState={{ expanded: panel === 'ayrinti' }}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: renkler.metinIkincil }}>{m.ekran.digerleri}</Text>
          <FontAwesome5 name={panel === 'ayrinti' ? 'chevron-down' : 'chevron-up'} size={11} color={renkler.metinIkincil} style={{ marginStart: 8 }} />
        </TouchableOpacity>
        {panel === 'ayrinti' ? (
          <View style={{ paddingBottom: 8 }}>
            {android && ayar.acik && !engelli ? (
              <View style={{ marginBottom: 8 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', marginBottom: 8, color: renkler.metin }}>{m.ayar.yer}</Text>
                <SecenekListesi gorunum="cip" erisimEtiketi={m.ayar.yer} secenekler={yerler} secili={ayar.yer} onSec={(yer) => void kaydet({ ...ayarRef.current, yer })} />
                <NotSatiri metin={m.ayar.kapatNotu} style={{ marginTop: 8 }} />
              </View>
            ) : null}
            <PanelSatiri
              testID="gunun-ayeti-widget-ekle"
              ikon="th-large"
              baslik={m.ayar.widgetEkleyin}
              ozet={sabitlenebilir ? undefined : android ? m.ayar.widgetEkleyinAciklama : m.ayar.widgetEkleyinAciklamaIos}
            />
            {sabitlenebilir ? <WidgetEkleme /> : null}
            {ayet.soru ? null : (
            <TouchableOpacity testID="gunun-ayeti-tanzil" onPress={() => void Linking.openURL(TANZIL_ADRESI).catch(() => undefined)} accessibilityRole="link" accessibilityHint={m.sayfa.tanzilBaglanti} style={{ minHeight: 44, marginTop: 4, flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ flex: 1, marginEnd: 12, fontSize: 12, lineHeight: 17, color: renkler.metinIkincil }}>{surumuKoru(ayet.tamKunye, ayet.mealSurumu)}</Text>
              <FontAwesome5 name="external-link-alt" size={13} color={renkler.birincil} />
            </TouchableOpacity>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );

  const panelIcerigi = () => {
    if (panel === 'siklik') return <SiklikPaneli onKapat={anaPaneleDon} onIcerik={() => setGelenIcerik(undefined)} />;
    if (panel === 'paylas')
      return <PaylasPaneli ayet={ayet} ayar={cizilen} foto={foto} yaziTipleri={yaziTipleri} onKapat={anaPaneleDon} onBaskaArkaPlan={() => navigation.navigate('AyetPaylas', { ayetRef: ayet.ref, gorunum: { arka: cizilen.zemin, foto, fotoAyari: cizilen.foto }, ...(gelenIcerik ? { icerik: gelenIcerik } : null) })} />;
    if (panel === 'duzen') return <DuzenlemePaneli ekran={yalnizAna ? 'ana' : 'kilit'} yazi={ayar.yazi} yaziTipleri={yaziTipleri} onYazi={yaziYaz} onTumAyarlar={duzenleyiciyiAc} onTamam={duzenlemeyiBitir} onVazgec={anaPaneleDon} />;
    if (panel === 'kurulum') return <KilitKurulumPaneli {...cizimOrtak} ayet={kilitAyeti} onKapat={anaPaneleDon} onNasilDuracak={() => setOnizle('acik')} />;
    return anaPanel;
  };

  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: renkler.arkaplan }} onLayout={(e) => setKap({ g: e.nativeEvent.layout.width, y: e.nativeEvent.layout.height })}>
      {odakta ? <StatusBar barStyle={acikDurumYazisi ? 'light-content' : 'dark-content'} /> : null}
      {kap.g > 0 && kayitli ? <GokGecisi genislik={kap.g} yukseklik={kap.y} ayar={cizilen} kutu={[0.08, ust / kap.y, 0.92, 1]} foto={foto} kimlik="ayet-ekrani" cisimYeri={CISIM_YERI} yildizsiz={yildizsiz} /> : null}

      <View style={{ flex: 1 }} accessibilityElementsHidden={sahneGizli} importantForAccessibility={sahneGizli ? 'no-hide-descendants' : 'auto'}>
        <View style={{ marginTop: insets.top, height: UST_BAR, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
          <TouchableOpacity
            testID="gunun-ayeti-geri"
            onPress={() => (panel === 'ana' ? navigation.goBack() : anaPaneleDon())}
            accessibilityRole="button"
            accessibilityLabel={s.genel.ortak.geri}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <YonluIkon name="arrow-left" size={18} color={renk} />
          </TouchableOpacity>
          <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: renk }}>
            {ayet.soru ? m.bilgi.baslik : m.baslik}
          </Text>
          <TouchableOpacity testID="gunun-ayeti-kalem" onPress={() => { ilkYazi.current = ayarRef.current.yazi; setPanel('duzen'); }} accessibilityRole="button" accessibilityLabel={m.duvar.duzenleyin} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <FontAwesome5 name="pen" size={16} color={renk} solid />
          </TouchableOpacity>
        </View>

        {alan > 0 && kayitli ? (
          <View style={{ height: alan + GEZINME }} {...gecis.panHandlers}>
            <Animated.View style={{ height: alan, transform: [{ translateY: kayma }, { scale: olcek }] }}>
              <Animated.View style={gecis.stil}>
                <OkunanAyet
                  ayet={ayet}
                  genislik={kap.g}
                  yukseklik={alan}
                  renk={renk}
                  perde={perde}
                  arapcaTipi={yaziTipleri.arapca}
                  mealTipi={yaziTipiAdi(ayar.yazi.tip, yaziTipleri)}
                  cevapAcik={acilanCevap === ayet.ref || (!!params?.cevap && gecis.i === 0)}
                  onCevap={() => setAcilanCevap(ayet.ref)}
                  onSecde={() => navigation.navigate('NamazRehberi', { namaz: 'tilavet' })}
                  onBoy={setBlokY}
                />
              </Animated.View>
            </Animated.View>
            <Animated.View pointerEvents={panel === 'ana' ? 'auto' : 'none'} style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', opacity: gezinme }}>
              {gezinmeDugmesi(1)}
              <TouchableOpacity onPress={basaDon} disabled={gecis.i === 0} accessibilityRole="button" accessibilityLiveRegion="polite" style={{ minWidth: 96, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Text testID="gunun-ayeti-zaman" style={{ fontSize: 14, fontWeight: '600', color: renk }}>
                  {ayetZamani(okunan, ayetler[0], siklik, s)}
                </Text>
              </TouchableOpacity>
              {gezinmeDugmesi(-1)}
            </Animated.View>
          </View>
        ) : null}
      </View>

      {kap.g > 0 && kayitli ? (
        <KilitOnizleme
          {...cizimOrtak}
          ayet={kilitAyeti}
          kip={panel === 'duzen' ? 'duzenle' : onizle ? 'tam' : 'kapali'}
          platform={platform}
          genislik={kap.g}
          yukseklik={kap.y}
          ustPay={insets.top + 12}
          altPay={panelY + 16}
          onKapat={onizlemeyiKapat}
          kapatmaGoster={onizle === 'acik'}
          onYazi={yaziYaz}
        />
      ) : null}

      <AltPanel
        icerik={panel === 'ayrinti' ? 'ana' : panel}
        gizli={onizle !== null}
        enCokYukseklik={kap.y ? kap.y * 0.74 : 600}
        altBosluk={Math.max(insets.bottom, 12) + 4}
        acik={panel !== 'ana'}
        tutamakEtiketi={panel === 'ana' ? m.ekran.digerleri : s.ortak.kapatin}
        onTutamak={(yon) => {
          if (panel === 'ana') {
            if (yon !== 'asagi') setPanel('ayrinti');
          } else if (yon !== 'yukari') anaPaneleDon();
        }}
        onYukseklik={setPanelY}
      >
        {panelIcerigi()}
      </AltPanel>
      <GeriAlBandiKatmani altBosluk={panelY + 12} />

      <BildirimModali
        gorunur={onayGorunur}
        tip="bilgi"
        baslik={m.onay.baslik}
        mesaj={siklik === 'gun' ? m.onay.metin : m.ayar.kapatNotu}
        icerik={<NotSatiri metin={m.ayar.arapcaNot} />}
        birincilEtiket={m.onay.acin}
        birincilIkon="image"
        onBirincil={() => {
          setOnayGorunur(false);
          geriAlBandiniKapat();
          void kaydet({ ...ayarRef.current, acik: true });
          setOnizle('kisa');
        }}
        kapatEtiketi={s.ortak.vazgecin}
        onKapat={() => setOnayGorunur(false)}
      />
    </View>
  );
};

export default GununAyetiSayfasi;
