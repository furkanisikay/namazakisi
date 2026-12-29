/**
 * Ayarlar kökü — görev bazlı gruplar (sade tasarım, Dalga 3).
 *
 *   Namaz              · Hatırlatmalar · Namazda sessiz · Namaz vakitleri · Seri hedefi
 *   Ekran ve cihazlar  · Görünüm · Saat ve widget · Dokunma titreşimi · Dokunma sesleri
 *   Hesap              · Yedek ve eşitleme · Yardım
 *
 * Her satırın ikinci satırı o ayarın CANLI özetidir (`useAyarOzetleri`,
 * `core/hatirlatma/hatirlatmaOzetleri`); en üstteki `KurulumSagligiKarti` durumu tek
 * bakışta söyler. Taşınanlar (envanter 4.3): Bildirimler → Hatırlatmalar sayfasına
 * dağıldı; Camideyim + Namaz modu → "Namazda sessiz"; mezhep → Namaz vakitleri; özel gün →
 * Hatırlatmalar; kurulumu yeniden başlatma → Yardım; vakit sayacı, canlı sayaçlar,
 * bileklik rehberi, otomasyon → Saat ve widget. Ayar verisi/anahtarları DEĞİŞMEDİ.
 *
 * Arama açıkken (sorgu boş değilken) gruplar ve sağlık kartı gizlenir, yalnız
 * `AramaSonuclari` görünür. Yapışkan üst blok (kompakt başlık + arama) giriş
 * animasyonu sarmalayıcısının DIŞINDA, `ScrollView`'ün ilk çocuğudur
 * (`stickyHeaderIndices` yalnız doğrudan çocuğa işler). Büyük → kompakt başlık
 * geçişi `fontSize` animasyonu yapmaz (native driver), iki ayrı `Text` çapraz geçer.
 */
import * as React from 'react';
import { useRef, useEffect, useState, useMemo } from 'react';
import { Text, Animated, Easing, Linking, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRenkler } from '../../core/theme';
import { useFeedback } from '../../core/feedback';
import { useKutuOnerisi } from '../hooks/useKutuOnerisi';
import { useYeniOzellikler } from '../hooks/useYeniOzellikler';
import { useAyarOzetleri } from '../hooks/useAyarOzetleri';
import { useSistemDurumu } from '../hooks/useSistemDurumu';
import { usePilRehberi } from '../hooks/usePilRehberi';
import { useCamideyimOzeti } from '../hooks/useCamideyimOzeti';
import { useNowBarOzeti } from '../hooks/useNowBarOzeti';
import { PilRehberModal } from '../components/pil/PilRehberi';
import { SistemDurumuCipi } from './Ayarlar/SistemDurumuCipi';
import { alarmIzniAyariniAc } from '../../domain/services/SistemDurumuOkuyucu';
import { useKonumYenile } from '../hooks/useKonumYenile';
import { useSeferilik } from '../hooks/useSeferilik';
import { MEZHEP_ADLARI } from '../../core/seferilik/seferilikAyarlari';
import { konumMetniHesapla } from '../../core/ayarlar/konumMetni';
import { useAppSelector } from '../store/hooks';
import { KonumYenileButonu } from '../components/common/KonumYenileButonu';
import { YeniOzellikKarti } from '../components/YeniOzellikKarti';
import { AyarGrubu } from './Ayarlar/AyarGrubu';
import { AyarSatiri } from './Ayarlar/AyarSatiri';
import { KurulumSagligiKarti } from './Ayarlar/KurulumSagligiKarti';
import { AramaAlani } from './Ayarlar/AramaAlani';
import { AramaSonuclari } from './Ayarlar/AramaSonuclari';
import { AYAR_INDEKSI } from '../../core/ayarlar/aramaIndeksi';
import { ayarAra } from '../../core/ayarlar/ayarAra';
import type { AyarlarEkranAdi, AyarlarStackParamList } from '../../navigation/ayarlarEkranlari';
import type { Sorun } from '../../core/ayarlar/kurulumSagligi';
import { useAnaAyrintiSecimi } from '../components/common/anaAyrintiSecimi';
import { saatUygulamasiDestekli } from '../../../modules/expo-siri-kisayollari/src';
import { cihazRoluAyarla, useCihazRolu } from '../hooks/useHatirlatmaKapisi';
import { useEvEkraniAyari } from '../hooks/useEvEkraniAyari';
import { useAktifDil, useMetin } from '../hooks/useMetin';
import { DILLER, dilSeciciGorunur } from '../../core/dil/diller';
import { bicim } from '../../core/dil/aktifDil';

/** Kompakt başlığın belirmeye başlayıp tamamen görünür olduğu kaydırma mesafesi (dp). */
const KOMPAKT_BASLIK_GECIS_ARALIGI = 32;

/**
 * Bir kök satırın altında kalan sayfalar — "Yeni" rozeti ve görüldü işareti grup
 * bazındadır (duyuru `hedefSayfa`sı alt sayfayı gösterebilir).
 */
const HATIRLATMA_SAYFALARI: readonly AyarlarEkranAdi[] = [
  'Hatirlatmalar',
  'BildirimAyarlari',
  'MuhafizAyarlari',
  'VakitGirinceAyarlari',
  'CumaHatirlatmaAyarlari',
  'CamiyeGitAyarlari',
  'YatisHatirlatmaAyarlari',
  'TakvimCakismaAyarlari',
  'GunSonuAyarlari',
  'OzelGunAyarlari',
  'NafileAyarlari',
];
const SESSIZ_SAYFALARI: readonly AyarlarEkranAdi[] = ['CamideyimAyarlari', 'NamazModuAyarlari', 'Camilerim'];
const VAKIT_SAYFALARI: readonly AyarlarEkranAdi[] = [
  'NamazVakitleriAyarlari',
  'KonumAyarlari',
  'SeferilikAyarlari',
  'TakvimAyarlari',
];
const CIHAZ_SAYFALARI: readonly AyarlarEkranAdi[] = [
  'SaatVeWidgetAyarlari',
  'SaatAyarlari',
  'NowBarAyarlari',
  'OtomasyonRehberi',
  'KildimUygulamalari',
];
const GUNUN_AYETI_SAYFALARI: readonly AyarlarEkranAdi[] = ['GununAyeti', 'GununAyetiAyarlari'];
const YARDIM_SAYFALARI: readonly AyarlarEkranAdi[] = ['Yardim', 'TaniGeriBildirim', 'Hakkinda'];

export const AyarlarSayfasi: React.FC = () => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.ayarlar.ana;
  const e = s.genel.ekranlar;
  const etkinDil = useAktifDil();
  const navigation = useNavigation<NativeStackNavigationProp<AyarlarStackParamList>>();
  const { ayarlar, titresimDurumunuDegistir, sesDurumunuDegistir } = useFeedback();
  const { kart, okunmamisVarMi, sayfaOkunmamisMi, sayfayiGorulduIsaretle, kartiKapat } = useYeniOzellikler();
  // Koçun kutu önerisi duyuru kartının YERİNE geçer; ikisi birden durmaz.
  const kutuOnerisi = useKutuOnerisi();
  // Pil muafiyeti + tam alarm: uygulamaya dönüşte de tazelenir (ayar ekranından geri gelince).
  const sistem = useSistemDurumu();
  // Camideyim + Namaz modu (#297/#277): Android'de köprü varken; iPhone'da daima (Odak rehberi).
  const camideyim = useCamideyimOzeti();
  // Now Bar ve canlı sayaçlar (#282): Android; iOS'ta canlı etkinlik taşıyan build.
  const nowBar = useNowBarOzeti();
  const pilRehberi = usePilRehberi(sistem);
  const { ozetler, sorunlar, saglikOzetSatiri } = useAyarOzetleri(sistem);
  const konumYenile = useKonumYenile();
  // Mezhep (ortak ayar) seferîlik diliminde yaşar; dilim yoksa (eski test mock'u) Hanefî.
  const seferilik = useSeferilik().durum;
  const konum = useAppSelector((s) => s.konum);
  // Tablet ana-ayrıntı: sağda açık sayfanın satırı seçili görünür (telefonda null).
  const seciliAyrinti = useAnaAyrintiSecimi();
  // Tek beyin: ikinci cihaz hatırlatma kurmaz (rol seçilmediyse ana sayılır).
  const cihazRolu = useCihazRolu();
  const evEkrani = useEvEkraniAyari();
  const buCihazdaKur = cihazRolu !== 'ikincil';
  const buCihazdaKurOzeti = evEkrani.acik
    ? m.buCihazdaEvEkrani
    : buCihazdaKur
      ? m.buCihazdaCalar
      : m.buCihazdaYalnizGosterir;
  const grupSecili = (grup: readonly AyarlarEkranAdi[]) =>
    seciliAyrinti !== null && grup.includes(seciliAyrinti as AyarlarEkranAdi);

  const [sorgu, setSorgu] = useState('');
  const sorguTemiz = sorgu.trim();
  // Dizin metinleri etkin dilden okunur (getter): dil değişince arama yeniden yapılsın.
  const sonuclar = useMemo(
    () => (sorguTemiz ? ayarAra(AYAR_INDEKSI, sorgu) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sorgu, sorguTemiz, s]
  );

  // Giriş animasyonu (KORUNUR — spec §1 "KORUNACAK davranışlar")
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  // Büyük başlık → kompakt başlık geçişi.
  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true }
  );
  const kompaktBaslikOpaklik = scrollY.interpolate({
    inputRange: [0, KOMPAKT_BASLIK_GECIS_ARALIGI],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const kompaktBaslikKaymasi = scrollY.interpolate({
    inputRange: [0, KOMPAKT_BASLIK_GECIS_ARALIGI],
    outputRange: [8, 0],
    extrapolate: 'clamp',
  });

  // Bir satıra dokununca ilgili özelliği (varsa) görüldü işaretle, sonra geç.
  // "Neler yeni" hariç — o sayfanın kendi rozet semantiği var (okunmamisVarMi).
  const menuyeGit = (sayfa: AyarlarEkranAdi) => {
    if (sayfa !== 'NelerYeni') sayfayiGorulduIsaretle(sayfa);
    // Rota birleşimi büyük (35 ekran): TS aşırı yük çıkarımı bölünmüyor → tek imza.
    (navigation.navigate as (ekran: AyarlarEkranAdi) => void)(sayfa);
  };

  /** Grup satırı: alt sayfaların duyurularını da görüldü sayar. */
  const grubaGit = (sayfa: AyarlarEkranAdi, grup: readonly AyarlarEkranAdi[]) => {
    grup.forEach((g) => sayfayiGorulduIsaretle(g));
    menuyeGit(sayfa);
  };
  const grupOkunmamisMi = (grup: readonly AyarlarEkranAdi[]) => grup.some((g) => sayfaOkunmamisMi(g));

  // ── Canlı özetler ──
  const hatirlatmaOzeti = ozetler.hatirlatmalar;
  // Kapalı durumu özet metninden değil hook'un bayrağından (metin etkin dildedir).
  const camiKapali = camideyim.camiKapali ?? false;
  const namazdaSessizOzeti = camideyim.iosOzeti ??
    (camiKapali && (camideyim.namazModuKapali ?? false)
      ? s.ayarlar.ozet.kapali
      : !camiKapali
        ? bicim(m.camide, { durum: camideyim.cami })
        : bicim(m.vakitlerde, { durum: camideyim.namazModu }));
  const mezhep = seferilik?.ayarlar.mezhep ?? 'hanefi';
  const namazVakitleriOzeti = `${konumMetniHesapla({
    konumModu: konum.konumModu,
    gpsAdres: konum.gpsAdres,
    seciliIlceAdi: konum.seciliIlceAdi,
    seciliIlAdi: konum.seciliIlAdi,
  })} · ${MEZHEP_ADLARI[mezhep]}`;
  // Saat ve widget: Android'de her zaman (saat, sayaç, bileklik); iOS'ta yalnız canlı
  // etkinlik taşıyan build'de (başka bir şey yoksa sayfa "bu telefonda yok"tan ibaret olurdu).
  const appleWatchVar = Platform.OS === 'ios' && saatUygulamasiDestekli();
  const saatVeWidgetVar = Platform.OS === 'android' || nowBar.kullanilabilir || appleWatchVar;
  const canliEtkinlik = appleWatchVar ? m.saatWidgetIosWatch : m.saatWidgetIos;
  const saatVeWidgetOzeti =
    Platform.OS === 'android'
      ? m.saatWidgetAndroid
      : appleWatchVar && !nowBar.kullanilabilir
        ? 'Apple Watch'
        : nowBar.ozet
          ? `${canliEtkinlik} · ${nowBar.ozet}`
          : canliEtkinlik;

  const saglikEylemi = (sorun: Sorun) => {
    if (sorun.eylem?.tip === 'sistemAyarlari') {
      Linking.openSettings();
    } else if (sorun.eylem?.tip === 'sayfa') {
      menuyeGit(sorun.eylem.sayfa as AyarlarEkranAdi);
    } else if (sorun.eylem?.tip === 'pilAyarlari') {
      pilRehberi.rehberiAc();
    } else if (sorun.eylem?.tip === 'alarmIzni') {
      void alarmIzniAyariniAc();
    }
  };

  const ikonRengi = renkler.birincil;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: renkler.arkaplan }} edges={['top', 'left', 'right']}>
      <Animated.ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={[0]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {/* Yapışkan üst blok — ScrollView'ün DOĞRUDAN çocuğu (bkz. dosya başı notu). */}
        <Animated.View style={{ backgroundColor: renkler.arkaplan, paddingTop: 8, paddingBottom: 12 }}>
          <Animated.View
            style={{
              opacity: kompaktBaslikOpaklik,
              transform: [{ translateY: kompaktBaslikKaymasi }],
            }}
          >
            <Text
              className="text-base font-bold mx-4 mb-2"
              style={{ color: renkler.metin }}
              numberOfLines={1}
            >
              {e.AyarlarAna}
            </Text>
          </Animated.View>
          <AramaAlani deger={sorgu} onDegistir={setSorgu} />
        </Animated.View>

        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          <Text className="text-3xl font-bold mx-4 mb-4 mt-2" style={{ color: renkler.metin }}>
            {e.AyarlarAna}
          </Text>

          {sorguTemiz ? (
            <AramaSonuclari sonuclar={sonuclar} />
          ) : (
            <>
              {/* Yeni Özellik Tanıtım Kartı (yalnızca Ayarlar'da; anasayfaya dokunmaz) — KORUNUR */}
              {kutuOnerisi.goster ? (
                <YeniOzellikKarti
                  rozet={s.koc.kutu.rozet}
                  ozellik={{ ikon: 'th-large', baslik: bicim(s.koc.kutu.baslik, { kildim: s.bildirim.eylem.kildim }), aciklama: s.koc.kutu.aciklama, ctaEtiketi: s.gununAyeti.ayar.widgetEkleDugme }}
                  onAc={kutuOnerisi.ekle}
                  onKapat={kutuOnerisi.kapat}
                />
              ) : kart && (
                <YeniOzellikKarti
                  ozellik={kart}
                  onAc={() => {
                    if (kart.hedefSayfa) menuyeGit(kart.hedefSayfa as AyarlarEkranAdi);
                  }}
                  onKapat={() => kartiKapat(kart.id)}
                />
              )}

              <KurulumSagligiKarti sorunlar={sorunlar} onEylem={saglikEylemi} ozetSatiri={saglikOzetSatiri} />
              <SistemDurumuCipi
                pilMuaf={sistem.pil?.muaf}
                onPilRehberi={pilRehberi.rehberiAc}
                pilUyarisiGosteriliyor={sorunlar.some((x) => x.id === 'pilKisiti' || x.id === 'arkaPlanKisiti')}
              />

              <AyarGrubu baslik={s.ayarlar.aramaGruplari.namaz}>
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="bell" size={20} color={ikonRengi} solid />}
                  baslik={e.Hatirlatmalar}
                  ozet={hatirlatmaOzeti}
                  yeniRozetGoster={grupOkunmamisMi(HATIRLATMA_SAYFALARI)}
                  secili={grupSecili(HATIRLATMA_SAYFALARI)}
                  onPress={() => grubaGit('Hatirlatmalar', HATIRLATMA_SAYFALARI)}
                />
                {/* Dizi (Fragment değil): AyarGrubu ayraçları Children.toArray ile sayar. */}
                {camideyim.kullanilabilir && [
                  <AyarSatiri
                    key="namazda-sessiz"
                    varyant="navigasyon"
                    ikon={<FontAwesome5 name="volume-mute" size={20} color={ikonRengi} solid />}
                    baslik={e.CamideyimAyarlari}
                    ozet={namazdaSessizOzeti}
                    yeniRozetGoster={grupOkunmamisMi(SESSIZ_SAYFALARI)}
                    secili={grupSecili(SESSIZ_SAYFALARI)}
                    onPress={() => grubaGit('CamideyimAyarlari', SESSIZ_SAYFALARI)}
                  />,
                ]}
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="map-marker-alt" size={20} color={ikonRengi} solid />}
                  baslik={e.NamazVakitleriAyarlari}
                  ozet={namazVakitleriOzeti}
                  yeniRozetGoster={grupOkunmamisMi(VAKIT_SAYFALARI)}
                  secili={grupSecili(VAKIT_SAYFALARI)}
                  onPress={() => grubaGit('NamazVakitleriAyarlari', VAKIT_SAYFALARI)}
                  // Otomatik modda konum bayat kalabilir (bölge olayı düşmemişse);
                  // sayfaya girmeden tek dokunuşla tazelenebilsin.
                  ekEylem={
                    konumYenile.yenilenebilir ? (
                      <KonumYenileButonu
                        onPress={konumYenile.yenile}
                        yenileniyor={konumYenile.yenileniyor}
                      />
                    ) : undefined
                  }
                />
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="bullseye" size={20} color={ikonRengi} solid />}
                  baslik={e.SeriHedefAyarlari}
                  ozet={ozetler.seri}
                  yeniRozetGoster={sayfaOkunmamisMi('SeriHedefAyarlari')}
                  secili={seciliAyrinti === 'SeriHedefAyarlari'}
                  onPress={() => menuyeGit('SeriHedefAyarlari')}
                />
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="pray" size={20} color={ikonRengi} />}
                  baslik={s.rehber.baslik}
                  ozet={s.rehber.ozet}
                  yeniRozetGoster={sayfaOkunmamisMi('NamazRehberi')}
                  secili={seciliAyrinti === 'NamazRehberi'}
                  onPress={() => menuyeGit('NamazRehberi')}
                />
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="mobile-alt" size={20} color={ikonRengi} solid />}
                  baslik={s.rekat.baslik}
                  ozet={s.rekat.ozet}
                  yeniRozetGoster={sayfaOkunmamisMi('RekatAyarlari')}
                  secili={seciliAyrinti === 'RekatAyarlari'}
                  onPress={() => menuyeGit('RekatAyarlari')}
                />
              </AyarGrubu>

              <AyarGrubu baslik={s.ayarlar.aramaGruplari.ekranCihazlar}>
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="palette" size={20} color={ikonRengi} solid />}
                  baslik={e.GorunumAyarlari}
                  ozet={ozetler.gorunum}
                  yeniRozetGoster={sayfaOkunmamisMi('GorünumAyarlari')} // dil-haric: kimlik (rota adı)
                  secili={seciliAyrinti === 'GorünumAyarlari'} // dil-haric: kimlik (rota adı)
                  onPress={() => menuyeGit('GorünumAyarlari')} // dil-haric: kimlik (rota adı)
                />
                {dilSeciciGorunur() ? (
                  <AyarSatiri
                    varyant="navigasyon"
                    ikon={<FontAwesome5 name="language" size={20} color={ikonRengi} solid />}
                    baslik={e.DilAyarlari}
                    ozet={DILLER.find((d) => d.kod === etkinDil)?.yerelAd ?? etkinDil}
                    yeniRozetGoster={sayfaOkunmamisMi('DilAyarlari')}
                    secili={seciliAyrinti === 'DilAyarlari'}
                    onPress={() => menuyeGit('DilAyarlari')}
                  />
                ) : null}
                {saatVeWidgetVar && [
                  <AyarSatiri
                    key="saat-widget"
                    varyant="navigasyon"
                    ikon={<FontAwesome5 name="clock" size={20} color={ikonRengi} />}
                    baslik={e.SaatVeWidgetAyarlari}
                    ozet={saatVeWidgetOzeti}
                    yeniRozetGoster={grupOkunmamisMi(CIHAZ_SAYFALARI)}
                    secili={grupSecili(CIHAZ_SAYFALARI)}
                    onPress={() => grubaGit('SaatVeWidgetAyarlari', CIHAZ_SAYFALARI)}
                  />,
                ]}
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="book-open" size={18} color={ikonRengi} />}
                  baslik={e.GununAyeti}
                  ozet={s.gununAyeti.sayfa.widgetVeDuvarAciklama}
                  yeniRozetGoster={grupOkunmamisMi(GUNUN_AYETI_SAYFALARI)}
                  secili={grupSecili(GUNUN_AYETI_SAYFALARI)}
                  onPress={() => grubaGit('GununAyeti', GUNUN_AYETI_SAYFALARI)}
                />
                {/* Cihaz ağı (TV'ler + saat). TV ekranı "Ayarlar › Cihazlarım › TV ekleyin" der;
                    yol bu satırla ve sayfadaki düğmeyle birebir aynı kalmalı (persona testi bulgusu). */}
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="tv" size={18} color={ikonRengi} />}
                  baslik={e.Cihazlarim}
                  ozet={m.cihazlarimOzet}
                  yeniRozetGoster={sayfaOkunmamisMi('Cihazlarim') || sayfaOkunmamisMi('TelevizyonAyarlari')}
                  secili={seciliAyrinti === 'Cihazlarim'}
                  onPress={() => menuyeGit('Cihazlarim')}
                />
                <AyarSatiri
                  varyant="toggle"
                  ikon={<FontAwesome5 name="mobile-alt" size={20} color={ikonRengi} solid />}
                  baslik={m.buCihazdaKur}
                  ozet={buCihazdaKurOzeti}
                  deger={buCihazdaKur && !evEkrani.acik}
                  onDegistir={(acik) => void cihazRoluAyarla(acik ? 'ana' : 'ikincil')}
                />
                <AyarSatiri
                  varyant="toggle"
                  ikon={<MaterialIcons name="vibration" size={22} color={ikonRengi} />}
                  baslik={m.titresim}
                  ozet={m.titresimOzet}
                  deger={ayarlar.titresimAktif}
                  onDegistir={titresimDurumunuDegistir}
                />
                <AyarSatiri
                  varyant="toggle"
                  ikon={<FontAwesome5 name="volume-up" size={20} color={ikonRengi} solid />}
                  baslik={m.ses}
                  ozet={m.sesOzet}
                  deger={ayarlar.sesAktif}
                  onDegistir={sesDurumunuDegistir}
                />
              </AyarGrubu>

              <AyarGrubu baslik={s.ayarlar.aramaGruplari.hesap}>
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="cloud-download-alt" size={20} color={ikonRengi} solid />}
                  baslik={e.YedeklemeAktarim}
                  ozet={ozetler.yedekleme}
                  yeniRozetGoster={sayfaOkunmamisMi('YedeklemeAktarim')}
                  secili={seciliAyrinti === 'YedeklemeAktarim'}
                  onPress={() => menuyeGit('YedeklemeAktarim')}
                />
                <AyarSatiri
                  varyant="navigasyon"
                  ikon={<FontAwesome5 name="life-ring" size={20} color={ikonRengi} solid />}
                  baslik={e.Yardim}
                  ozet={m.yardimOzet}
                  yeniRozetGoster={okunmamisVarMi}
                  secili={grupSecili(YARDIM_SAYFALARI)}
                  onPress={() => grubaGit('Yardim', YARDIM_SAYFALARI)}
                />
              </AyarGrubu>
            </>
          )}
        </Animated.View>
      </Animated.ScrollView>
      <PilRehberModal
        gorunur={pilRehberi.rehberGorunur}
        samsung={pilRehberi.samsung}
        onAc={pilRehberi.ayarlariAc}
        onKapat={pilRehberi.rehberiKapat}
      />
    </SafeAreaView>
  );
};
