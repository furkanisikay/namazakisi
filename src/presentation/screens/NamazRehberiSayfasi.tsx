/**
 * 3B namaz rehberi — sıradaki namazla açılır, bütün namazları niyetten selama döndürülebilen figürle gösterir.
 *
 * Görünen her şey `assets/rehber/sayfa.html`'dedir (kaynağı `scripts/rehber/`); burası sayfayı
 * açar ve yapamadıklarını üstlenir: tercihleri saklamak, seslendirmek, ekranı açık tutmak,
 * ekran görünmeyince durdurmak. Köprü sözleşmesi: docs/ajan/namaz-rehberi.md
 */
import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type DomWebViewRef } from '@expo/dom-webview';
import { useKeepAwake } from 'expo-keep-awake';
import { useRenkler, useTema } from '../../core/theme';
import { Logger } from '../../core/utils/Logger';
import { gezinmeTuruSec } from '../../core/utils/ekranSinifi';
import { aktifDil } from '../../core/dil/aktifDil';
import { sesliOkumaSesiYok } from '../../core/dil/sesliOkuma';
import { sagdanSolaMi } from '../../core/dil/yon';
import { useRakamCevir } from '../components/metin/useRakamCevir';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import type { RehberHedefi, RehberMesaji, RehberTercihi, RehberYeri } from '../../core/rehber/namazRehberi';
import { Depolama } from '../../data/local/Depolama';
import { DUA_SESLERI } from '../../data/local/rehberDuaSesleri';
import { rehberVarliklariniAl } from '../../data/local/rehberVarliklari';
import { useFeedback } from '../../core/feedback';
import { kabulDuasi, tekKabulDuasi } from '../../core/samimiyet/kabulDuasi';
import { kulaklikVarMi, rehberAnlat, rehberSus } from '../../domain/services/RehberAnlatimServisi';
import { rehberKaydiCal, rehberKaydiHazirla, rehberKaydiSus } from '../../domain/services/RehberSesServisi';
import { durumAl } from '../../../modules/expo-cami-geofence/src';
import { siradakiNamaziBul } from '../../domain/services/SiradakiNamazServisi';
import { useEkranCanli } from '../components/hareket/dongu';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { useMetin } from '../hooks/useMetin';
import { useRehberTv } from '../hooks/useRehberTv';

/** Hareket kaydının atfı (CC BY 4.0). Adres sayfadan alınmaz, sabittir. */
const KAYNAK_ADRESI = 'https://doi.org/10.48623/APERTA.252060';
/** Sayfa bu sürede "açıldı" demezse hata gösterilir. */
const ACILIS_SINIRI_MS = 12000;
/** Bu süre içinde geri dönen (ya da sistemin sayfasını kapattığı) kişi kaldığı adımdan sürdürür. */
const KALINAN_SURE_MS = 15 * 60_000;
let kalinan: { yer: RehberYeri; an: number } | null = null;

const EkraniAcikTut: React.FC = () => {
  useKeepAwake();
  return null;
};

const sus = () => {
  rehberKaydiSus();
  void rehberSus();
};

type Ozellikler = {
  route?: { params?: { anaEkrandan?: boolean } & RehberHedefi };
  navigation?: {
    addListener: (olay: 'beforeRemove', cagri: (e: { data: { action: { type: string } } }) => void) => () => void;
    getParent: () => { navigate: (ad: string) => void } | undefined;
    setOptions?: (o: { headerRight?: () => React.ReactNode }) => void;
  };
};

export const NamazRehberiSayfasi: React.FC<Ozellikler> = ({ route, navigation }) => {
  const renkler = useRenkler();
  const altMenu = gezinmeTuruSec(useWindowDimensions().width) === 'alt';
  const { koyuMu } = useTema();
  const m = useMetin();
  const canli = useEkranCanli();
  const { titret } = useFeedback();
  const web = useRef<DomWebViewRef>(null);
  const [deneme, setDeneme] = useState(0);
  const [durum, setDurum] = useState<'yukleniyor' | 'acik' | 'hata'>('yukleniyor');
  const [kaynak, setKaynak] = useState<{ uri: string; ayar: object } | null>(null);
  const [oynuyor, setOynuyor] = useState(false);
  const [bilgiAcik, setBilgiAcik] = useState(false);
  const { namaz, konu } = route?.params ?? {};
  const tvyeYaz = useRehberTv(navigation);
  const acilisSuresi = useRef<ReturnType<typeof setTimeout>>(undefined);

  const tema = {
    koyu: koyuMu,
    zemin: renkler.kartArkaplan,
    yazi: renkler.metin,
    soluk: renkler.metinIkincil,
    cizgi: renkler.sinir,
  };
  const temaRef = useRef(tema);
  temaRef.current = tema;
  const temaMetni = JSON.stringify(tema);

  // Sayfanın bütün yazıları buradan gider (köprü sözleşmesi: metin.js)
  const rakam = useRakamCevir();
  const rakamRef = useRef(rakam);
  rakamRef.current = rakam;
  const dil = aktifDil();
  const yazilar = {
    dil,
    rtl: sagdanSolaMi(dil),
    baslik: m.rehber.baslik,
    ayarlar: m.genel.sekmeler.ayarlar,
    metin: m.rehber.sayfa,
    rakamlar: rakam('0123456789'),
    adlar: { ...m.kaza.adlar, ...m.nafile.adlar },
    kucuk: m.kaza.kucuk,
    sesler: Object.keys(DUA_SESLERI),
    ses: sesliOkumaSesiYok(dil) ? '' : m.cihaz.durum.turkceTts,
    hata: m.genel.tani.bildir.baslik,
    kapat: m.ortak.kapatin,
    yeniden: m.ortak.tekrarDeneyin,
  };
  const yazilarRef = useRef(yazilar);
  yazilarRef.current = yazilar;

  const cagir = useCallback((ifade: string) => web.current?.injectJavaScript(`window.rehber?.${ifade};true;`), []);

  /** WebView'i baştan kurar (ilk açılış, "Tekrar deneyin", sistem sayfanın sürecini kapatınca). */
  const yenidenKur = useCallback(() => {
    setKaynak(null);
    setDurum('yukleniyor');
    setOynuyor(false);
    setBilgiAcik(false);
    setDeneme((n) => n + 1);
  }, []);

  // Sayfa açıkken başka bir hedefle yeniden çağrıldı (ana ekrandan "Tesbihat" gibi)
  const ilkHedef = useRef(true);
  useEffect(() => {
    if (!ilkHedef.current) yenidenKur();
    ilkHedef.current = false;
  }, [namaz, konu, yenidenKur]);

  /** Sürekli kapanan sayfa sonsuz döngüye girmesin: iki yeniden kurulumdan sonra hata gösterilir. */
  const kapanma = useRef(0);
  const surecKapandi = () => (++kapanma.current > 2 ? setDurum('hata') : yenidenKur());
  const tekrarDene = () => {
    kapanma.current = 0;
    yenidenKur();
  };

  useEffect(() => {
    let iptal = false;
    const hata = (e: unknown) => {
      if (iptal) return;
      Logger.warn('NamazRehberi', 'Rehber açılamadı', e);
      setDurum((d) => (d === 'yukleniyor' ? 'hata' : d));
    };
    acilisSuresi.current = setTimeout(() => hata('süre doldu'), ACILIS_SINIRI_MS); // dil-haric: günlük kaydı
    const tercih = Depolama.oku<RehberTercihi>(DEPOLAMA_ANAHTARLARI.NAMAZ_REHBERI_TERCIHI);
    // sıradaki namaz bulunamazsa rehber yine açılır
    const siradaki = tercih.then((t) => siradakiNamaziBul(t?.cins === 'kadin')).catch(() => null);
    const camide = Promise.resolve(durumAl()).then((d) => !!d?.camide).catch(() => false);
    Promise.all([rehberVarliklariniAl(), tercih, siradaki, camide])
      .then(([varlik, saklanan, s, cemaat]) => {
        if (iptal) return;
        tvyeYaz({ kadin: saklanan?.cins === 'kadin' });
        const ayar = {
          ...yazilarRef.current,
          veri: varlik.veri,
          yazi: varlik.yazi,
          tema: temaRef.current,
          saklanan: saklanan ?? {},
          simdi: s && { id: s.id, saat: s.saat && rakamRef.current(s.saat), saatler: Object.fromEntries(Object.entries(s.saatler).map(([v, saat]) => [v, rakamRef.current(saat)])) },
          tesrik: s?.tesrik,
          namaz,
          konu,
          camide: cemaat,
          yer: !konu && kalinan && Date.now() - kalinan.an < KALINAN_SURE_MS && (!namaz || namaz === kalinan.yer.namaz) ? kalinan.yer : undefined,
          kabul: s ? kabulDuasi(s.gun, s.id) : tekKabulDuasi(),
        };
        setKaynak({ uri: varlik.sayfa, ayar });
      })
      .catch(hata);
    return () => {
      iptal = true;
      clearTimeout(acilisSuresi.current);
    };
    // hedef değişince `yenidenKur` denemeyi artırır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deneme]);

  useEffect(() => {
    if (durum === 'acik') cagir(`gorunur(${canli})`);
    if (!canli) sus();
  }, [canli, durum, cagir]);
  useEffect(() => {
    if (durum === 'acik') cagir(`tema(${temaMetni})`);
  }, [temaMetni, durum, cagir]);
  useEffect(() => sus, []);

  // Ana ekrandan açıldıysa geri dönüş de oraya: sayfa Ayarlar yığınında yaşar, sekme elle değiştirilir.
  // POP_TO_TOP = kenar menüsünden Ayarlar'a basıldı, orada kalınır.
  const anaEkrandan = route?.params?.anaEkrandan;
  useEffect(
    () =>
      navigation?.addListener('beforeRemove', (e) => {
        if (anaEkrandan && e.data.action.type !== 'POP_TO_TOP') setTimeout(() => navigation.getParent()?.navigate('AnaSayfa'), 0);
      }),
    [navigation, anaEkrandan]
  );

  useDonanimGeriTusu(
    bilgiAcik && canli,
    useCallback(() => cagir('kapat()'), [cagir])
  );

  /** "Sesi yalnız kulaklıktan ver" açıksa hoparlöre hiç ses verilmez; sayfa kişiye söyler. */
  const seslendir = async (no: number, kulaklik: boolean | undefined, cal: () => Promise<string>) => {
    const sonuc = kulaklik && !(await kulaklikVarMi().catch(() => false)) ? 'kulaklik-yok' : await cal();
    cagir(`sozBitti(${no},'${sonuc}')`);
  };

  const mesajGeldi = (olay: { nativeEvent: { data: string } }) => {
    const mesaj = JSON.parse(olay.nativeEvent.data) as RehberMesaji;
    switch (mesaj.tur) {
      case 'acildi':
        clearTimeout(acilisSuresi.current);
        return setDurum('acik');
      case 'hazir': // yavaş cihaz şikâyetinde tanı raporundan okunur: oda, figür, derleme, ilk kare (ms)
        return Logger.info('NamazRehberi', `Sahne açıldı: ${mesaj.sureler.join(', ')} ms`);
      case 'sakla':
        if (mesaj.anahtar === 'cins') tvyeYaz({ kadin: mesaj.deger === 'kadin' });
        return void Depolama.guncelle<RehberTercihi>(DEPOLAMA_ANAHTARLARI.NAMAZ_REHBERI_TERCIHI, (t) => ({
          ...t,
          [mesaj.anahtar]: mesaj.deger,
        })).catch((e) => Logger.warn('NamazRehberi', 'Tercih saklanamadı', e));
      case 'soyle':
        return void seslendir(mesaj.no, mesaj.kulaklik, () => rehberAnlat(mesaj.metin, mesaj.yavas));
      case 'sus':
        return sus();
      case 'cal':
        return void seslendir(mesaj.no, mesaj.kulaklik, () => rehberKaydiCal(mesaj.ses, () => cagir(`sozBasladi(${mesaj.no})`)));
      case 'hazirla':
        return void rehberKaydiHazirla(mesaj.ayetler);
      case 'titre':
        return void titret(mesaj.son ? 'basari' : 'hafif');
      case 'yer':
        tvyeYaz({ durus: mesaj.durus });
        return void (kalinan = { yer: mesaj.yer, an: Date.now() });
      case 'oyna':
        return setOynuyor(mesaj.acik);
      case 'bilgi':
        return setBilgiAcik(mesaj.acik);
      case 'kaynak':
        return void Linking.openURL(KAYNAK_ADRESI).catch((e) => Logger.warn('NamazRehberi', 'Kaynak açılamadı', e));
    }
  };

  return (
    // Menü yandayken alt boşluğu sahne zaten bırakır (AppNavigator > sceneStyle)
    <SafeAreaView edges={altMenu ? ['bottom', 'left', 'right'] : ['left', 'right']} style={{ flex: 1, backgroundColor: renkler.kartArkaplan }}>
      {canli && oynuyor ? <EkraniAcikTut /> : null}
      {kaynak && durum !== 'hata' ? (
        <WebView
          key={deneme}
          ref={web}
          testID="rehber-web"
          accessibilityLabel={m.rehber.baslik}
          source={{ uri: kaynak.uri }}
          injectedJavaScriptObject={kaynak.ayar}
          onMessage={mesajGeldi}
          onRenderProcessGone={surecKapandi}
          onContentProcessDidTerminate={surecKapandi}
          bounces={false}
          contentInsetAdjustmentBehavior="never"
          style={{ flex: 1, backgroundColor: renkler.kartArkaplan }}
        />
      ) : null}
      {durum === 'yukleniyor' ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
          <ActivityIndicator size="large" color={renkler.birincil} />
        </View>
      ) : null}
      {durum === 'hata' ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-base text-center mb-4" style={{ color: renkler.metin }}>
            {m.genel.tani.bildir.baslik}
          </Text>
          <TouchableOpacity
            onPress={tekrarDene}
            accessibilityRole="button"
            className="px-6 min-h-[48px] rounded-xl items-center justify-center"
            style={{ backgroundColor: renkler.birincil }}
          >
            <Text className="font-bold" style={{ color: renkler.birincilMetin }}>
              {m.ortak.tekrarDeneyin}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </SafeAreaView>
  );
};
