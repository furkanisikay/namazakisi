/**
 * Ana navigasyon yapisi
 * Tab navigator ile sayfa gecisleri
 * Tema destekli
 */

import * as React from 'react';
import { useState, useEffect, useCallback } from 'react';
import { createBottomTabNavigator, BottomTabBar, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer, getFocusedRouteNameFromRoute, useNavigationContainerRef, type NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { Dimensions, Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { loadAsync } from 'expo-font';
import { KenarGezinme } from '../presentation/components/gezinme/KenarGezinme';
import {
  SEKME_ETIKETI_STILI,
  sigdirilanBaslikSecenegi,
  sigdirilanSekmeTanimlari,
} from '../presentation/components/gezinme/SigdirilanEtiketler';
import { gezinmeTuruSec } from '../core/utils/ekranSinifi';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ekranYukle } from '../presentation/screens';
import type { AyarlarEkranAdi, AyarlarStackParamList } from './ayarlarEkranlari';
import { KAZA_EKRAN_BASLIKLARI, type KazaStackParamList } from './kazaEkranlari';
import { DEPOLAMA_ANAHTARLARI } from '../core/constants/UygulamaSabitleri';
import { useRenkler, useTema } from '../core/theme';
import { iosDurumCubugu } from './iosDurumCubugu';
import { canli, metin } from '../core/dil/aktifDil';
import type { Sozluk } from '../core/dil/sozluk/tr';
import { useMetin } from '../presentation/hooks/useMetin';
import { etkilesimSonrasi } from '../presentation/components/ortak/etkilesimSonrasi';
import { useAppDispatch, useAppSelector } from '../presentation/store/hooks';
import { useEvEkraniAyari } from '../presentation/hooks/useEvEkraniAyari';
import { EvEkraniPanosu } from '../presentation/components/evEkrani/EvEkraniPanosu';
import { evEkraniGosterilsinMi } from '../core/evEkrani/evEkrani';
import { konumMetniHesapla } from '../core/ayarlar/konumMetni';
import { ozellikleriYukle } from '../presentation/store/ozelliklerSlice';
import { useYeniOzellikler } from '../presentation/hooks/useYeniOzellikler';
import { acilisEkraniHazir } from '../presentation/components/acilis/acilisDurumu';
import { Logger } from '../core/utils/Logger';
import { GuncellemeBildirimi } from '../presentation/components/guncelleme/GuncellemeBildirimi';
import ErrorBoundary from '../presentation/components/common/ErrorBoundary';
import {
  useKildimDerinBaglantisi,
  kildimOnayBasligi,
  kildimOnayMesaji,
} from '../presentation/hooks/useKildimDerinBaglantisi';
import { KildimIzinModali } from '../presentation/components/kildim/KildimIzinModali';
import { useSiriEkranIstegi } from '../presentation/hooks/useSiriEkranIstegi';
import { useBildirimGezinmesi } from '../presentation/hooks/useBildirimGezinmesi';
import { useYedekDosyasi } from '../presentation/hooks/useYedekDosyasi';
import { useKocOnerisiIstegi } from '../presentation/hooks/useKocOnerisiIstegi';
import { SorunKarti } from '../presentation/components/Tani/SorunKarti';
import { KocPenceresi } from '../presentation/components/koc/KocPenceresi';
import { derinBaglantiYapilandirmasi, type AnaSekmeParamList } from './derinBaglantilar';
import { anaAyrintiYerlesimiOlustur } from '../presentation/components/common/AnaAyrintiDuzeni';
import { CihazRoluSorusu } from '../presentation/components/cihaz/CihazRoluSorusu';
import { OkunabilirGenislik } from '../presentation/components/common/OkunabilirGenislik';
import { useSadeGorunum } from '../presentation/hooks/useSadeGorunum';
import { anaAyrintiMi } from '../core/utils/ekranSinifi';

/**
 * Root stack navigation parameter list.
 * Defines all top-level screens and their params.
 */
export type RootStackParamList = {
  KurulumSihirbazi: undefined;
  /** Parametre yalnız derin bağlantı içindir (`namazakisi://kaza`, issue #276). */
  MainTabs: NavigatorScreenParams<AnaSekmeParamList> | undefined;
};

/** Navigation prop type for screens inside root stack. */
export type RootNavigationProp = NativeStackNavigationProp<RootStackParamList>;

// İkon yazı tipi yükleme ekranı dururken iner; yoksa her ikon önce boş çizilip sonra belirir.
loadAsync(FontAwesome5.font).catch(() => undefined);

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<AyarlarStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();
const KazaStackNav = createNativeStackNavigator<KazaStackParamList>();

/**
 * Ayarlar stack'indeki ekran tanımları — `Record<AyarlarEkranAdi, …>` her
 * adı ZORUNLU kılar: `ayarlarEkranlari.ts`'teki liste ile burası ayrışırsa
 * (biri eksik/fazlaysa) `npm run typecheck` düşer. Nöbetçi test yerine
 * derleme zamanı garantisi (task-1-brief.md).
 *
 * Başlıklar ve `headerShown` değerleri eski satır-satır tanımlardan BİREBİR
 * korunmuştur — davranış değişmez. Başlık metni sözlükte (`genel.ekranlar`).
 */
type EkranBasliklari = Sozluk['genel']['ekranlar'];

const AYARLAR_EKRAN_TANIMLARI: Record<
  AyarlarEkranAdi,
  {
    getComponent: () => React.ComponentType;
    options?: NativeStackNavigationOptions;
    /** Başlık etkin dilin sözlüğünden (dil değişince `AyarlarStack` yeniden çizer). */
    baslik?: (e: EkranBasliklari) => string;
  }
> = {
  // `title` baslik icin degil (header gizli): iOS geri dugmesinin erisilebilirlik
  // etiketi ve uzun basista acilan gecmis menusu onceki ekranin basligini okur.
  AyarlarAna: { getComponent: ekranYukle.AyarlarSayfasi, options: { headerShown: false }, baslik: (e) => e.AyarlarAna },
  // Sade tasarım (Dalga 3): tek Hatırlatmalar sayfası + ayrıntıları.
  Hatirlatmalar: { getComponent: ekranYukle.HatirlatmalarSayfasi, baslik: (e) => e.Hatirlatmalar },
  VakitGirinceAyarlari: { getComponent: ekranYukle.VakitGirinceSayfasi, baslik: (e) => e.VakitGirinceAyarlari },
  CumaHatirlatmaAyarlari: { getComponent: ekranYukle.CumaHatirlatmaSayfasi, baslik: (e) => e.CumaHatirlatmaAyarlari },
  OrucAyarlari: { getComponent: ekranYukle.OrucSayfasi, baslik: () => metin().oruc.baslik },
  CamiyeGitAyarlari: { getComponent: ekranYukle.CamiyeGitSayfasi, baslik: (e) => e.CamiyeGitAyarlari },
  YatisHatirlatmaAyarlari: { getComponent: ekranYukle.YatisHatirlatmaSayfasi, baslik: (e) => e.YatisHatirlatmaAyarlari },
  TakvimCakismaAyarlari: { getComponent: ekranYukle.TakvimCakismaSayfasi, baslik: (e) => e.TakvimCakismaAyarlari },
  GunSonuAyarlari: { getComponent: ekranYukle.GunSonuSayfasi, baslik: (e) => e.GunSonuAyarlari },
  OzelGunAyarlari: { getComponent: ekranYukle.OzelGunSayfasi, baslik: (e) => e.OzelGunAyarlari },
  NamazVakitleriAyarlari: { getComponent: ekranYukle.NamazVakitleriSayfasi, baslik: (e) => e.NamazVakitleriAyarlari },
  SaatVeWidgetAyarlari: { getComponent: ekranYukle.SaatVeWidgetSayfasi, baslik: (e) => e.SaatVeWidgetAyarlari },
  // Ekranın kendisi duvar kâğıdıdır: üst çubuğunu kendisi çizer.
  GununAyeti: { getComponent: ekranYukle.GununAyetiSayfasi, baslik: (e) => e.GununAyeti, options: { headerShown: false } },
  AyetPaylas: { getComponent: ekranYukle.AyetPaylasSayfasi, baslik: () => metin().gununAyeti.sayfa.gorselPaylasin },
  // Duvar kâğıdı düzenleyicisi kendi üst çubuğunu taşır (Vazgeçin / Uygulayın); kaydırma
  // hareketi yazıyı taşıdığı için iOS'ta kenardan geri kaydırma kapalı.
  DuvarDuzenleyici: { getComponent: ekranYukle.DuvarDuzenleyiciSayfasi, options: { headerShown: false, gestureEnabled: false } },
  CumaHutbesi: { getComponent: ekranYukle.CumaHutbesiSayfasi, options: { headerShown: false, ...iosDurumCubugu(true) } },
  HutbeMetni: { getComponent: ekranYukle.HutbeMetniSayfasi, baslik: () => metin().hutbe.baslik },
  NamazRehberi: { getComponent: ekranYukle.NamazRehberiSayfasi, baslik: () => metin().rehber.baslik },
  RekatAyarlari: { getComponent: ekranYukle.RekatAyarlariSayfasi, baslik: () => metin().rekat.baslik },
  RekatAyrinti: { getComponent: ekranYukle.RekatAyrintiSayfasi, baslik: () => metin().rekat.ayrinti },
  Yardim: { getComponent: ekranYukle.YardimSayfasi, baslik: (e) => e.Yardim },
  Camilerim: { getComponent: ekranYukle.CamilerimSayfasi, baslik: (e) => e.Camilerim },
  KonumAyarlari: { getComponent: ekranYukle.KonumAyarlariSayfasi, baslik: (e) => e.KonumAyarlari },
  GorünumAyarlari: { getComponent: ekranYukle.GorunumAyarlariSayfasi, baslik: (e) => e.GorunumAyarlari }, // dil-haric: kimlik (rota adı)
  DilAyarlari: { getComponent: ekranYukle.DilAyarlariSayfasi, baslik: (e) => e.DilAyarlari },
  // Eski "Bildirimler" rotası (Neler Yeni, eski bağlantılar) Hatırlatmalar sayfasını açar.
  BildirimAyarlari: { getComponent: ekranYukle.HatirlatmalarSayfasi, baslik: (e) => e.BildirimAyarlari },
  SeriHedefAyarlari: { getComponent: ekranYukle.SeriHedefAyarlariSayfasi, baslik: (e) => e.SeriHedefAyarlari },
  MuhafizAyarlari: { getComponent: ekranYukle.MuhafizAyarlariSayfasi, baslik: (e) => e.MuhafizAyarlari },
  Hakkinda: { getComponent: ekranYukle.HakkindaSayfasi, baslik: (e) => e.Hakkinda },
  NafileAyarlari: { getComponent: ekranYukle.NafileAyarlariSayfasi, baslik: (e) => e.NafileAyarlari },
  // iOS (#295): ayni secim canli etkinlik (Dinamik Ada / kilit ekrani) olarak calisir.
  NowBarAyarlari: {
    getComponent: ekranYukle.NowBarAyarlariSayfasi,
    // Ad marka terimi DEĞİL (Now Bar yalnız Samsung'da); kök satırıyla aynı ad.
    baslik: (e) => (Platform.OS === 'ios' ? e.NowBarIos : e.NowBarAndroid),
  },
  // Camideyim + Namaz modu TEK sayfa ("Namazda sessiz"); iki eski rota da onu açar
  // (derin bağlantı `namazakisi://camideyim` ve saat W3 çalışmaya devam eder).
  // iPhone'da Camideyim modülü yok; aynı rota Odak + Kısayollar kurulum rehberini açar.
  CamideyimAyarlari: { getComponent: Platform.OS === 'ios' ? ekranYukle.NamazdaSessizIosSayfasi : ekranYukle.NamazdaSessizSayfasi, baslik: (e) => e.CamideyimAyarlari },
  NamazModuAyarlari: { getComponent: Platform.OS === 'ios' ? ekranYukle.NamazdaSessizIosSayfasi : ekranYukle.NamazdaSessizSayfasi, baslik: (e) => e.NamazModuAyarlari },
  // Wear OS saati ile iş bölümü (saat W3) — listede yalnız Android'de görünür.
  SaatAyarlari: { getComponent: ekranYukle.SaatAyarlariSayfasi, baslik: (e) => e.SaatAyarlari },
  Cihazlarim: { getComponent: ekranYukle.CihazlarimSayfasi, baslik: (e) => e.Cihazlarim },
  CihazEkle: { getComponent: ekranYukle.CihazEkleSayfasi, baslik: (e) => e.CihazEkle },
  // TV ekranı "Ayarlar › Cihazlarım › TV ekleyin" der; başlık bu yolla birebir aynı kalmalı.
  TelevizyonAyarlari: { getComponent: ekranYukle.TelevizyonSayfasi, baslik: (e) => e.TelevizyonAyarlari },
  KildimUygulamalari: { getComponent: ekranYukle.KildimUygulamalariSayfasi, baslik: (e) => e.KildimUygulamalari },
  OtomasyonRehberi: { getComponent: ekranYukle.OtomasyonRehberiSayfasi, baslik: (e) => e.OtomasyonRehberi },
  DebugLogs: { getComponent: ekranYukle.DebugLogsSayfasi, baslik: (e) => e.DebugLogs },
  TakvimAyarlari: { getComponent: ekranYukle.TakvimAyarlariSayfasi, baslik: (e) => e.TakvimAyarlari },
  SeferilikAyarlari: { getComponent: ekranYukle.SeferilikAyarlariSayfasi, baslik: (e) => e.SeferilikAyarlari },
  HesapYontemiAyarlari: { getComponent: ekranYukle.HesapYontemiSayfasi, baslik: (e) => e.HesapYontemiAyarlari },
  NelerYeni: { getComponent: ekranYukle.NelerYeniSayfasi, baslik: (e) => e.NelerYeni },
  YedeklemeAktarim: { getComponent: ekranYukle.YedeklemeSayfasi, baslik: (e) => e.YedeklemeAktarim },
  IceAktarmaSihirbazi: { getComponent: ekranYukle.IceAktarmaSihirbaziSayfasi, options: { headerShown: false } },
  EsitlemeAyarlari: { getComponent: ekranYukle.EsitlemeSayfasi, baslik: (e) => e.EsitlemeAyarlari },
  TaniGeriBildirim: { getComponent: ekranYukle.TaniGeriBildirimSayfasi, baslik: (e) => e.TaniGeriBildirim },
};

/**
 * Tablet / iPad geniş pencerede Ayarlar ana-ayrıntı: solda ayar listesi, sağda sayfa
 * (kökteyken Hatırlatmalar). Dar pencerede okunabilir sütun (eski davranış).
 * Modül düzeyi: `screenLayout` referansı sabit kalsın.
 */
/** Kıble ve İlerleme sekmelerinin sarmalayıcısı (modül düzeyi: referansı sabit): geniş pencerede okunabilir sütun. */
const ayarEkraniYerlesimi = ({ children }: { children: React.ReactElement }) => (
  <OkunabilirGenislik>{children}</OkunabilirGenislik>
);

/**
 * Her ekranın kendi hata sınırı: çizilemeyen ekran başlığı ve sekmeleri götürmez, "Bize yazın"
 * bu konu seçili açılır. Bize yazın sayfasının kendisi açılmıyorsa mektup doğrudan e-postada açılır.
 */
type EkranYerlesimi = React.ComponentProps<typeof Tab.Navigator>['screenLayout'];
type YerlesimProps = Parameters<NonNullable<EkranYerlesimi>>[0];
const ekranSiniri = ({ children, route, navigation }: { children: React.ReactElement; route: { name: string }; navigation: unknown }) => (
  <ErrorBoundary
    name={route.name}
    onBizeYazin={
      route.name === 'TaniGeriBildirim'
        ? undefined
        : () => (navigation as YerlesimProps['navigation']).navigate('Ayarlar', { screen: 'TaniGeriBildirim', params: { konu: 'takildi' }, initial: false })
    }
  >
    {children}
  </ErrorBoundary>
);

const ayarlarYerlesimi = anaAyrintiYerlesimiOlustur(
  {
    anaRota: 'AyarlarAna',
    get Ana() {
      return ekranYukle.AyarlarSayfasi();
    },
    get Varsayilan() {
      return ekranYukle.HatirlatmalarSayfasi();
    },
    varsayilanRota: 'Hatirlatmalar',
    // Etkin dilde okunur (getter + canlı görünüm); `AnaAyrintiCercevesi` dile abonedir.
    get varsayilanBaslik() {
      return metin().genel.ekranlar.Hatirlatmalar;
    },
    basliklar: canli((s) =>
      Object.fromEntries(
        Object.entries(AYARLAR_EKRAN_TANIMLARI).map(([ad, t]) => [ad, t.baslik?.(s.genel.ekranlar)])
      )
    ),
  },
  ['IceAktarmaSihirbazi', 'DuvarDuzenleyici', 'GununAyeti', 'CumaHutbesi']
);

/** Kaza ana-ayrıntı: solda defter, sağda (kökteyken) geçmiş. */
const kazaYerlesimi = anaAyrintiYerlesimiOlustur({
  anaRota: 'KazaDefteriAna',
  get Ana() {
    return ekranYukle.KazaDefteriSayfasi();
  },
  get Varsayilan() {
    return ekranYukle.KazaGecmisiSayfasi();
  },
  varsayilanRota: 'KazaGecmisi',
  get varsayilanBaslik() {
    return KAZA_EKRAN_BASLIKLARI.KazaGecmisi;
  },
  basliklar: KAZA_EKRAN_BASLIKLARI,
});

/**
 * Ayarlar Alt Navigasyonu
 * Tum ayar sayfalari burada tanimlanir
 */
const AyarlarStack: React.FC = () => {
  const renkler = useRenkler();
  const { koyuMu } = useTema();
  // Dil değişince başlıklar yeniden kurulsun (options her çizimde sözlükten okunur).
  const ekranlar = useMetin().genel.ekranlar;
  // Ana-ayrıntıda başlık yalnız ayrıntının üstünde çizilir (native başlık tam genişlikti).
  const anaAyrinti = anaAyrintiMi(useWindowDimensions().width);

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: renkler.birincil,
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        // Android: uzun dilde başlık kesilmez, tek satırda küçülür (`title` kalır: geri düğmesi/a11y).
        ...sigdirilanBaslikSecenegi(),
        // iOS: bos `headerBackTitle` YOK SAYILIR ve geri dugmesine onceki ekranin
        // basligi yazilir — Ayarlar kokunun basligi olmadigi icin ROTA ADI
        // ("AyarlarAna") gorunuyordu. Yalniz ok gosterilir.
        headerBackButtonDisplayMode: 'minimal',
        headerShown: !anaAyrinti,
        // Yeşil başlığın üstünde saat hep beyaz; başlıksız ekranda temaya uyar.
        ...iosDurumCubugu(koyuMu || !anaAyrinti),
      }}
      // Katlanabilir/tablet (issue #283): orta pencerede okunabilir sütun, geniş
      // pencerede ana-ayrıntı; telefonda etkisizdir.
      screenLayout={(p) => ekranSiniri({ ...p, children: ayarlarYerlesimi(p) })}
    >
      {(Object.entries(AYARLAR_EKRAN_TANIMLARI) as Array<
        [AyarlarEkranAdi, (typeof AYARLAR_EKRAN_TANIMLARI)[AyarlarEkranAdi]]
      >).map(([ad, tanim]) => (
        <Stack.Screen
          key={ad}
          name={ad}
          getComponent={tanim.getComponent}
          options={{
            ...(tanim.options?.headerShown === false ? iosDurumCubugu(koyuMu) : {}),
            ...tanim.options,
            ...(tanim.baslik ? { title: tanim.baslik(ekranlar) } : {}),
          }}
        />
      ))}
    </Stack.Navigator>
  );
};

/**
 * Kaza Defteri sekmesi (Kaza Defteri 2.0): kök kendi başlığını taşır, alt
 * ekranların başlığı yalnız burada (navigasyon header'ı) durur.
 */
const KazaStack: React.FC = () => {
  const renkler = useRenkler();
  const { koyuMu } = useTema();
  const m = useMetin().genel;
  const anaAyrinti = anaAyrintiMi(useWindowDimensions().width);
  return (
    <KazaStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: renkler.birincil },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: 'bold' },
        ...sigdirilanBaslikSecenegi(),
        headerBackButtonDisplayMode: 'minimal',
        headerShown: !anaAyrinti,
        // Yeşil başlığın üstünde saat hep beyaz; başlıksız ekranda temaya uyar.
        ...iosDurumCubugu(koyuMu || !anaAyrinti),
      }}
      screenLayout={(p) => ekranSiniri({ ...p, children: kazaYerlesimi(p) })}
    >
      <KazaStackNav.Screen
        name="KazaDefteriAna"
        getComponent={ekranYukle.KazaDefteriSayfasi}
        options={{ headerShown: false, title: m.sekmeler.kazaDefteri, ...iosDurumCubugu(koyuMu) }}
      />
      <KazaStackNav.Screen name="KazaGecmisi" getComponent={ekranYukle.KazaGecmisiSayfasi} options={{ title: KAZA_EKRAN_BASLIKLARI.KazaGecmisi }} />
      <KazaStackNav.Screen
        name="KazaOtomatikAyar"
        getComponent={ekranYukle.KazaOtomatikAyarSayfasi}
        options={{ title: KAZA_EKRAN_BASLIKLARI.KazaOtomatikAyar }}
      />
      <KazaStackNav.Screen name="KazaTemizlik" getComponent={ekranYukle.KazaTemizlikSayfasi} options={{ title: KAZA_EKRAN_BASLIKLARI.KazaTemizlik }} />
      <KazaStackNav.Screen
        name="KazaYenidenHesapla"
        getComponent={ekranYukle.KazaYenidenHesaplaSayfasi}
        options={{ title: KAZA_EKRAN_BASLIKLARI.KazaYenidenHesapla }}
      />
    </KazaStackNav.Navigator>
  );
};

/**
 * Ana Tab Navigasyonu — sade tasarım (Dalga 4): Bugün · Kıble · Kaza · İlerleme · Ayarlar.
 * Kıble kök yığından sekmeye taşındı (eski `KibleSayfasi` rotası yok; Siri ve
 * `namazakisi://kible` sekmeyi açar). Rozetler + İstatistik + Seri tek "İlerleme"
 * sekmesinde.
 */
const MainTabs: React.FC = () => {
  const renkler = useRenkler();
  const sekme = useMetin().genel.sekmeler;
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { okunmamisVarMi } = useYeniOzellikler();
  // Sade görünüm (issue #295): ana ekranda sekme çubuğu GİZLİ — tek ekran, gezinme yok.
  // Koşullu yayma şart: `tabBarStyle: undefined` screenOptions'taki stili EZERDİ.
  const sade = useSadeGorunum();

  // Yeni özellik duyuru durumunu uygulama açılışında yükle (tab rozeti için)
  useEffect(() => {
    dispatch(ozellikleriYukle());
  }, [dispatch]);

  // Sekmelerin kodu açılışta değil, ilk çizimden sonra boş anda yüklenir: hem açılış kısa kalır
  // hem de sekmeye ilk dokunuş beklemez.
  useEffect(() => {
    const isler = [ekranYukle.KibleSayfasi, ekranYukle.KazaDefteriSayfasi, ekranYukle.IlerlemeSayfasi, ekranYukle.AyarlarSayfasi].map(
      (yukle) => etkilesimSonrasi(yukle)
    );
    return () => isler.forEach((is) => is.cancel());
  }, []);

  // Tablet / iPad: alt çubuk yerine ray (orta) ya da kalıcı kenar çubuğu (geniş).
  const pencere = useWindowDimensions();
  const gezinme = gezinmeTuruSec(pencere.width);
  const kenarCubugu = useCallback(
    (props: BottomTabBarProps) =>
      gezinme === 'alt' ? (
        // Uzun dilde etiket kesilmesin: alt çubuğa küçülebilen etiketli kopya (seçenekler dize kalır).
        <BottomTabBar {...props} descriptors={sigdirilanSekmeTanimlari(props.descriptors, props.state.routes)} />
      ) : (
        <KenarGezinme {...props} tur={gezinme} />
      ),
    [gezinme]
  );

  // Tablet ev ekranı (ayardan açılır): yatay tam ekranda pano tüm gezinmenin üstüne çizilir.
  const evEkrani = useEvEkraniAyari();
  const konum = useAppSelector((s) => s.konum);
  const [evEkraniKapatildi, setEvEkraniKapatildi] = useState(false);
  useEffect(() => {
    if (!evEkrani.acik) setEvEkraniKapatildi(false);
  }, [evEkrani.acik]);
  const panoGoster =
    !evEkraniKapatildi &&
    !!konum?.koordinatlar &&
    !(konum.koordinatlar.lat === 0 && konum.koordinatlar.lng === 0) &&
    evEkraniGosterilsinMi({
      ayarAcik: evEkrani.acik,
      sadeEtkin: sade.etkin,
      pencere,
      ekran: Dimensions.get('screen'),
    });

  return (
    <View style={{ flex: 1 }}>
    <Tab.Navigator
      initialRouteName="AnaSayfa"
      detachInactiveScreens={false}
      tabBar={kenarCubugu}
      screenLayout={ekranSiniri}
      screenOptions={{
        tabBarPosition: gezinme === 'alt' ? 'bottom' : 'left',
        // Yan gezinmede alt çubuk yok → alttaki sistem çubuğu (Android tablet görev çubuğu,
        // iPad ana çubuğu) inset'ini sahne alır. Yoksa ekranın altına sabitlenmiş öğeler
        // (kamera kıblesinin yön cümlesi, kalibrasyon rehberi) görev çubuğunun altında kalıyordu.
        ...(gezinme === 'alt' ? {} : { sceneStyle: { paddingBottom: insets.bottom } }),
        headerStyle: {
          backgroundColor: renkler.birincil,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: 'bold',
          fontSize: 18,
        },
        tabBarStyle: {
          backgroundColor: renkler.kartArkaplan,
          borderTopColor: renkler.sinir,
          borderTopWidth: 1,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 8,
          height: 65 + insets.bottom,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
        },
        tabBarActiveTintColor: renkler.birincil,
        tabBarInactiveTintColor: renkler.metinIkincil,
        tabBarLabelStyle: SEKME_ETIKETI_STILI,
        // react-freeze Suspense mekanizmasinin NavigationStateContext'i kaybetmesini engeller
        freezeOnBlur: false,
      }}
    >
      <Tab.Screen
        name="AnaSayfa"
        getComponent={ekranYukle.AnaSayfa}
        options={{
          title: 'Namaz Akışı', // dil-haric: marka adı
          // Rota adı `AnaSayfa` KALIR (derin bağlantı `ana`, testler); görünen ad "Bugün".
          tabBarLabel: sekme.bugun,
          headerShown: false,
          ...(sade.etkin ? { tabBarStyle: { display: 'none' as const } } : {}),
          tabBarIcon: ({ focused }) => (
            <FontAwesome5 name="mosque" size={20} color={focused ? renkler.birincil : renkler.metinIkincil} />
          ),
        }}
      />
      <Tab.Screen
        name="Kible"
        getComponent={ekranYukle.KibleSayfasi}
        // Tablet/açık katlanabilirde okunabilir sütun (Ayarlar/Kaza yığınlarıyla aynı sarmalayıcı).
        layout={ayarEkraniYerlesimi}
        options={{
          title: sekme.kible,
          tabBarLabel: sekme.kible,
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <FontAwesome5 name="compass" size={20} color={focused ? renkler.birincil : renkler.metinIkincil} />
          ),
        }}
      />
      <Tab.Screen
        name="KazaDefteri"
        component={KazaStack}
        options={{
          title: sekme.kazaDefteri,
          headerShown: false,
          tabBarLabel: sekme.kaza,
          tabBarIcon: ({ focused }) => (
            <FontAwesome5 name="book" size={20} color={focused ? renkler.birincil : renkler.metinIkincil} />
          ),
        }}
      />
      <Tab.Screen
        name="Ilerleme"
        getComponent={ekranYukle.IlerlemeSayfasi}
        // Tablet/açık katlanabilirde okunabilir sütun (Ayarlar/Kaza yığınlarıyla aynı sarmalayıcı).
        layout={ayarEkraniYerlesimi}
        options={{
          title: sekme.ilerleme,
          tabBarLabel: sekme.ilerleme,
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <FontAwesome5 name="star" solid size={20} color={focused ? renkler.birincil : renkler.metinIkincil} />
          ),
        }}
      />
      <Tab.Screen
        name="Ayarlar"
        component={AyarlarStack}
        options={({ route }) => ({
          headerShown: false,
          // Rehber ve günün ayeti dikey alanın tamamını kullanır; kısa telefonda sekme çubuğu figürü küçültüyordu.
          ...(gezinme === 'alt' && ['NamazRehberi', 'GununAyeti'].includes(getFocusedRouteNameFromRoute(route) ?? '')
            ? { tabBarStyle: { display: 'none' as const } }
            : {}),
          tabBarLabel: sekme.ayarlar,
          // Okunmamış yeni özellik varsa küçük nokta rozeti (anasayfa akışını bozmaz)
          tabBarBadge: okunmamisVarMi ? '' : undefined,
          tabBarBadgeStyle: {
            backgroundColor: renkler.birincil,
            minWidth: 10,
            maxHeight: 10,
            borderRadius: 5,
            fontSize: 1,
            lineHeight: 10,
            alignSelf: 'center',
            marginTop: 4,
          },
          tabBarIcon: ({ focused }) => (
            <FontAwesome5 name="cog" size={20} color={focused ? renkler.birincil : renkler.metinIkincil} />
          ),
        })}
      />
    </Tab.Navigator>
    {/* Gezinmenin ÜSTÜNDE (kardeş, sonra çizilir); Split View'da gösterilmez. */}
    {panoGoster ? (
      <EvEkraniPanosu
        lat={konum.koordinatlar.lat}
        lng={konum.koordinatlar.lng}
        konumMetni={konumMetniHesapla(konum)}
        onKapat={() => setEvEkraniKapatildi(true)}
      />
    ) : null}
    {/* Tek beyin: geniş ekranda bir kez "ana telefonunuz mu?" (yeni kurulum sihirbazda görür). */}
    <CihazRoluSorusu />
    </View>
  );
};

/**
 * Ana navigator - Root Stack
 * Tema destekli, ilk kurulum kontrollu
 */
export const AppNavigator: React.FC = () => {
  const [ilkKurulum, setIlkKurulum] = useState<boolean | null>(null);
  const { koyuMu } = useTema();
  const renkler = useRenkler();
  // Dile abone: kök düzeyindeki onay metinleri (Kıldım bağlantısı) dil değişince tazelensin.
  useMetin();

  useEffect(() => {
    AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.ILK_KURULUM_TAMAMLANDI).then(
      (deger) => setIlkKurulum(deger === null),
      // Okunamadıysa kurulum bitmiş sayılır: boş ekranda kalınmaz, sihirbaz kayıtlı ayarı ezmez.
      (e: unknown) => {
        Logger.error('AppNavigator', 'Kurulum kaydı okunamadı', e);
        setIlkKurulum(false);
      },
    );
  }, []);

  // Kurulum sihirbazı sürerken derin bağlantı sihirbazı atlatmasın (issue #276).
  // Bağlantı dışarıdan gelebilir → güven listesi karar verir (issue #299).
  const kildimOnayi = useKildimDerinBaglantisi(ilkKurulum === false);
  // iOS Siri / Kısayollar "Kıbleyi aç" (issue #279): intent ekran isteği bırakır,
  // gezinme kabı hazır olunca tüketilir (soğuk açılışta bağlantı olayı kaybolurdu).
  const navRef = useNavigationContainerRef<RootStackParamList>();
  const siriEkranIstegiIsle = useSiriEkranIstegi(ilkKurulum === false, navRef);
  const bildirimGezinmesiIsle = useBildirimGezinmesi(ilkKurulum === false, navRef);
  const yedekDosyasiniAc = useYedekDosyasi(navRef);
  const [geriYukleniyor, setGeriYukleniyor] = useState(false);
  const kocOnerisi = useKocOnerisiIstegi(ilkKurulum === false);

  if (ilkKurulum === null) {
    return <View style={{ flex: 1, backgroundColor: renkler.arkaplan }} />;
  }

  return (
    <NavigationContainer
      ref={navRef}
      onReady={() => {
        siriEkranIstegiIsle();
        bildirimGezinmesiIsle();
        yedekDosyasiniAc();
        // Ana sayfa kendi içeriği çizilince haber verir; bağlantıyla başka ekrana açıldıysa beklenmez.
        const rota = navRef.getCurrentRoute()?.name;
        if (rota && rota !== 'AnaSayfa' && rota !== 'KurulumSihirbazi') acilisEkraniHazir();
      }}
      onStateChange={() => {
        yedekDosyasiniAc();
        setGeriYukleniyor(navRef.getCurrentRoute()?.name === 'IceAktarmaSihirbazi');
      }}
      linking={ilkKurulum ? undefined : derinBaglantiYapilandirmasi}
    >
      <ErrorBoundary name="NavigatorBoundary">
        <RootStack.Navigator
          screenOptions={{ headerShown: false, ...iosDurumCubugu(koyuMu) }}
          initialRouteName={ilkKurulum ? 'KurulumSihirbazi' : 'MainTabs'}
        >
          <RootStack.Screen name="KurulumSihirbazi" getComponent={ekranYukle.KurulumSihirbaziSayfasi} />
          <RootStack.Screen name="MainTabs" component={MainTabs} />
        </RootStack.Navigator>
      </ErrorBoundary>
      <ErrorBoundary name="GuncellemeBoundary">
        {/* Kurulum açılışında ve geri yüklemede çıkmaz: kart sihirbazın ana düğmesini örter. */}
        {ilkKurulum ? null : <GuncellemeBildirimi gizli={geriYukleniyor} />}
      </ErrorBoundary>
      <KildimIzinModali
        vakitAdi={kildimOnayi.onayAdayi?.vakitAdi ?? null}
        baslatan={kildimOnayi.baslatan}
        kimliksizBaslik={kildimOnayi.onayAdayi ? kildimOnayBasligi(kildimOnayi.onayAdayi) : ''}
        kimliksizMesaj={kildimOnayMesaji()}
        onHerZaman={kildimOnayi.herZamanIzinVer}
        onBuSefer={kildimOnayi.onayla}
        onEngelle={kildimOnayi.engelle}
        onVazgec={kildimOnayi.vazgec}
      />
      {kocOnerisi.oneri ? (
        <KocPenceresi
          oneri={kocOnerisi.oneri}
          onKapat={kocOnerisi.kapat}
          onTakvim={() => navRef.navigate('MainTabs', { screen: 'Ayarlar', params: { screen: 'TakvimCakismaAyarlari', initial: false } })}
        />
      ) : null}
      <SorunKarti
        etkin={!ilkKurulum && !kocOnerisi.oneri}
        onGoster={(konu) => navRef.navigate('MainTabs', { screen: 'Ayarlar', params: { screen: 'TaniGeriBildirim', params: { konu }, initial: false } })}
      />
    </NavigationContainer>
  );
};
