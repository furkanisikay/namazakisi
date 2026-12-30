/**
 * Cuma hutbesi: haftanın hutbesinin özü (kendi cümleleri), tam metni, sesi ve sorusu. İnternetsiz açılır.
 *
 * `tarih` verilmezse telefondaki son hutbe açılır. Cuma günü hutbe okunurken son hutbenin yerine dinleme
 * çağrısı çıkar; duymayan ya da dili bilmeyen okuyabilsin diye geçilebilir.
 */
import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, ScrollView, StatusBar, Text, TouchableOpacity, View } from 'react-native';
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { Coordinates } from 'adhan';
import { bicim } from '../../core/dil/aktifDil';
import { dakikaKisa } from '../../core/dil/sure';
import { hutbeOkunuyorMu, okumaDakikasi, ozKartlari, sonCuma, type Hutbe } from '../../core/hutbe/hutbe';
import { useRenkler } from '../../core/theme';
import { tarihiGorunumFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import { aktifPrayerTimes } from '../../core/vakit/aktifHesap';
import { hamKoordinatOku } from '../../data/local/LocalKoordinatOkuyucu';
import { hutbeSesiHazirMi, hutbeSesiniBirak, hutbeSesiniCal, hutbeSesiniDuraklat } from '../../domain/services/HutbeSesServisi';
import type { AyarlarStackParamList } from '../../navigation/ayarlarEkranlari';
import { YonluIkon } from '../components/common/YonluIkon';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { useDuvarYaziTipleri } from '../components/gununAyeti/duvar/DuvarYazisi';
import { HutbeDugmesi } from '../components/hutbe/HutbeDugmesi';
import { HutbePaylasModali } from '../components/hutbe/HutbePaylasModali';
import { HutbeSahnesi, SAHNE_KAYMASI } from '../components/hutbe/HutbeSahnesi';
import { hutbeYazisi } from '../components/hutbe/hutbeYazisi';
import { useHareketAzalt } from '../hooks/useHareketAzalt';
import { useHutbe } from '../hooks/useHutbe';
import { useMetin } from '../hooks/useMetin';

const KENAR = 20;
/** Sahnenin göğünün üst kenarı. */
const UST_RENK = '#3F9863';
const ARALIK = 10;
/** Kartlar sahnenin üstüne bu kadar biner. */
const BINME = 34;

/** Hutbe şu anda okunuyor olabilir mi? Koordinat ham depodan (sayfa bildirimden de açılır). */
function useHutbeOkunuyor(): boolean {
  const [okunuyor, setOkunuyor] = useState(false);
  useEffect(() => {
    let iptal = false;
    const bak = async () => {
      const simdi = new Date();
      const k = simdi.getDay() === 5 ? await hamKoordinatOku().catch(() => null) : null;
      const ogle = k ? aktifPrayerTimes(new Coordinates(k.lat, k.lng), simdi).dhuhr : null;
      if (!iptal) setOkunuyor(hutbeOkunuyorMu(simdi, ogle));
    };
    void bak();
    const sayac = setInterval(() => void bak(), 60_000);
    return () => {
      iptal = true;
      clearInterval(sayac);
    };
  }, []);
  return okunuyor;
}

/** Kişinin hafta boyu taşıyacağı tek soru. */
const Soru: React.FC<{ soru: string; hatirlatilacak: boolean; onDegis: (acik: boolean) => void; hatirlatilabilir: boolean; yaziTipi?: string }> = ({ soru, hatirlatilacak, onDegis, hatirlatilabilir, yaziTipi }) => {
  const renkler = useRenkler();
  const m = useMetin().hutbe;
  const etiket = hatirlatilacak ? m.hatirlatilacak : m.hatirlat;
  return (
    <View style={{ marginHorizontal: KENAR, marginTop: 14, padding: 18, borderRadius: 24, backgroundColor: renkler.birincil + '20' }}>
      {/* Eski hutbede "bu haftanın" denmez. */}
      {hatirlatilabilir ? <Text style={{ fontSize: 13, fontWeight: '700', color: renkler.metin }}>{m.soru}</Text> : null}
      <Text rakamKoru style={[hutbeYazisi(yaziTipi), { marginTop: 4, fontSize: 20, lineHeight: 28, color: renkler.metin }]}>{soru}</Text>
      {hatirlatilabilir ? (
        <TouchableOpacity
          testID="hutbe-soru-hatirlat"
          onPress={() => onDegis(!hatirlatilacak)}
          activeOpacity={0.8}
          accessibilityRole="switch"
          accessibilityLabel={etiket}
          accessibilityState={{ checked: hatirlatilacak }}
          style={{ marginTop: 12, minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderRadius: 14, backgroundColor: renkler.kartArkaplan }}
        >
          <FontAwesome5 name={hatirlatilacak ? 'check-circle' : 'plus'} size={16} color={renkler.birincil} solid />
          <Text style={{ marginStart: 8, flexShrink: 1, fontSize: 15, fontWeight: '700', color: renkler.metin }}>{etiket}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

/** Özdeki sözler yana kayar; kaydıkça cami geriden gelir. */
const OzSeridi: React.FC<{ hutbe: Hutbe; genislik: number; kayma: Animated.Value; onYer: (soz: number) => void; onSira: (sira: number) => void; sira: number; yaziTipi?: string }> = ({ hutbe, genislik, kayma, onYer, onSira, sira, yaziTipi }) => {
  const renkler = useRenkler();
  const m = useMetin().hutbe;
  const kartlar = useMemo(() => (hutbe.oz ? ozKartlari(hutbe.oz) : [{ metin: hutbe.metin.find((p) => p.length > 80) ?? '', tur: 'soz' as const, kunye: undefined }]).filter((k) => k.metin), [hutbe]);
  const kartG = kartlar.length > 1 ? Math.min(420, genislik - 2 * KENAR - 28) : genislik - 2 * KENAR;
  const adim = kartG + ARALIK;
  return (
    <View style={{ marginTop: -BINME }}>
      <Animated.ScrollView
        testID="hutbe-oz"
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={adim}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: kayma } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          const sonda = contentOffset.x + layoutMeasurement.width > contentSize.width - 4;
          onSira(sonda ? kartlar.length - 1 : Math.round(contentOffset.x / adim));
        }}
        contentContainerStyle={{ paddingHorizontal: KENAR, gap: ARALIK, paddingBottom: 10 }}
      >
        {kartlar.map((k, i) => (
          <View
            key={k.metin}
            style={{ width: kartG, minHeight: 200, padding: 20, borderRadius: 24, backgroundColor: renkler.kartArkaplan, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}
          >
            {/* Özü onaylanmamış hutbede metnin başı görünür, gerisi "Tamamı"ndadır. */}
            <Text rakamKoru numberOfLines={hutbe.oz ? undefined : 5} style={[hutbeYazisi(yaziTipi), { flexGrow: 1, fontSize: k.metin.length > 150 ? 16 : 20, lineHeight: k.metin.length > 150 ? 24 : 28, color: renkler.metin }]}>{k.metin}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: -10 }}>
              <Text rakamKoru style={{ flex: 1, fontSize: 13, color: renkler.metinIkincil }}>{k.kunye ?? ''}</Text>
              {hutbe.oz && hutbe.metin.length ? (
                <TouchableOpacity onPress={() => onYer(i)} accessibilityRole="button" accessibilityLabel={m.yerini} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: renkler.metin }}>{m.yerini}</Text>
                  <YonluIkon name="arrow-right" size={12} color={renkler.birincil} style={{ marginStart: 6 }} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ))}
      </Animated.ScrollView>
      {kartlar.length > 1 ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 2 }}>
          {kartlar.map((k, i) => (
            <View key={k.metin} style={{ width: i === sira ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === sira ? renkler.birincil : renkler.sinir }} />
          ))}
        </View>
      ) : null}
    </View>
  );
};

export const CumaHutbesiSayfasi: React.FC = () => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.hutbe;
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AyarlarStackParamList>>();
  const { params } = useRoute<RouteProp<AyarlarStackParamList, 'CumaHutbesi'>>();
  const odakta = useIsFocused();
  const azalt = useHareketAzalt();
  const { klasik } = useDuvarYaziTipleri();
  const { veri, iniyor, indir, ayarla } = useHutbe();
  const okunuyor = useHutbeOkunuyor();

  const [{ genislik, yukseklik }, setBoyut] = useState({ genislik: 0, yukseklik: 0 });
  const [sira, setSira] = useState(0);
  const [kaydi, setKaydi] = useState(false);
  const [paylas, setPaylas] = useState(false);
  const [yineDe, setYineDe] = useState(false);
  const [ses, setSes] = useState<'sustu' | 'iniyor' | 'caliyor'>('sustu');
  const kayma = useRef(new Animated.Value(0)).current;
  const sahneKaymasi = useMemo(() => kayma.interpolate({ inputRange: [0, 1200], outputRange: [0, -SAHNE_KAYMASI], extrapolate: 'clamp' }), [kayma]);
  useEffect(() => hutbeSesiniBirak, []);
  // Camide duyulmasın: hutbe vakti girince süren ses (ya da indirme) kesilir.
  useEffect(() => {
    if (okunuyor) hutbeSesiniBirak();
  }, [okunuyor]);

  const arsiv = veri?.arsiv.hutbeler ?? [];
  const hutbe = arsiv.find((h) => h.tarih === params?.tarih) ?? arsiv.at(0);
  const sonMu = hutbe === arsiv.at(0);
  const sesAdi = `${veri?.durum.dil}-${hutbe?.tarih}`;

  const indirVeSoyle = async () => {
    if (!(await indir())) kisaBildirimGoster(m.inmedi, true);
  };
  const sesiDegistir = async () => {
    if (!hutbe?.ses || ses === 'iniyor') return;
    if (ses === 'caliyor') return hutbeSesiniDuraklat();
    setSes('iniyor');
    const caldi = await hutbeSesiniCal(sesAdi, hutbe.ses, () => setSes('sustu'));
    setSes(caldi ? 'caliyor' : 'sustu');
    if (caldi === false) kisaBildirimGoster(m.inmedi, true);
  };

  const ustYukseklik = insets.top + Math.max(300, genislik * 0.62);
  const cubuk = (rozet?: { ikon: string; metin: string }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: insets.top + 4 }}>
      <TouchableOpacity testID="hutbe-geri" onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel={s.genel.ortak.geri} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <YonluIkon name="chevron-left" size={18} color="#FFFFFF" />
      </TouchableOpacity>
      {rozet ? (
        <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 5, backgroundColor: 'rgba(11,61,42,0.8)' }}>
          <FontAwesome5 name={rozet.ikon} size={11} color="#FFFFFF" solid />
          <Text style={{ marginStart: 6, flexShrink: 1, fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>{rozet.metin}</Text>
        </View>
      ) : null}
      {hutbe?.oz && !(okunuyor && sonMu && !yineDe) ? (
        <TouchableOpacity testID="hutbe-paylas" onPress={() => setPaylas(true)} accessibilityRole="button" accessibilityLabel={m.gonderin} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <FontAwesome5 name="share-alt" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      ) : (
        <View style={{ width: 44 }} />
      )}
    </View>
  );

  const kok = (icerik: React.ReactNode) => (
    <View testID="hutbe-sayfasi" style={{ flex: 1, backgroundColor: renkler.arkaplan }} onLayout={({ nativeEvent: { layout } }) => setBoyut({ genislik: layout.width, yukseklik: layout.height })}>
      {odakta ? <StatusBar barStyle="light-content" /> : null}
      {genislik ? icerik : null}
    </View>
  );

  if (!veri) return kok(<HutbeSahnesi genislik={genislik} yukseklik={ustYukseklik}>{cubuk()}</HutbeSahnesi>);

  if (!hutbe) {
    return kok(
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <HutbeSahnesi genislik={genislik} yukseklik={ustYukseklik}>{cubuk()}</HutbeSahnesi>
        <View style={{ padding: KENAR }}>
          <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: '700', color: renkler.metin }}>{m.ilk.baslik}</Text>
          <Text style={{ marginTop: 8, marginBottom: 20, fontSize: 16, lineHeight: 23, color: renkler.metinIkincil }}>{m.ilk.aciklama}</Text>
          <HutbeDugmesi testID="hutbe-indir" ana ikon="download" etiket={s.genel.hakkinda.indir} mesgul={iniyor} onPress={() => void indirVeSoyle()} />
        </View>
      </ScrollView>
    );
  }

  if (okunuyor && sonMu && !yineDe) {
    return kok(
      <HutbeSahnesi genislik={genislik} yukseklik={yukseklik}>
        {cubuk()}
        <View style={{ margin: KENAR, marginTop: 24, padding: 22, borderRadius: 24, backgroundColor: 'rgba(11,61,42,0.92)' }}>
          <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: '700', color: '#FFFFFF' }}>{m.okunuyor.baslik}</Text>
          <Text style={{ marginTop: 6, fontSize: 17, lineHeight: 24, color: '#FFFFFF' }}>{m.okunuyor.aciklama}</Text>
          <TouchableOpacity testID="hutbe-yine-de" onPress={() => setYineDe(true)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 8 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#FFFFFF', textDecorationLine: 'underline' }}>{m.okunuyor.yineDe}</Text>
          </TouchableOpacity>
        </View>
      </HutbeSahnesi>
    );
  }

  const gelmedi = sonMu && hutbe.tarih < sonCuma(new Date());
  const kartlar = hutbe.oz ? ozKartlari(hutbe.oz) : [];
  const secili = kartlar[sira];
  const oncekiler = arsiv.filter((h) => h.tarih < hutbe.tarih);
  const hutbeKunyesi = `${hutbe.baslik}, ${tarihiGorunumFormatinaCevir(hutbe.tarih)}`;

  return kok(
    <>
      {/* Kayan kartlar saatin ve pilin altına girmesin. */}
      {kaydi ? <View pointerEvents="none" style={{ position: 'absolute', zIndex: 1, top: 0, left: 0, right: 0, height: insets.top, backgroundColor: UST_RENK }} /> : null}
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => setKaydi(e.nativeEvent.contentOffset.y > ustYukseklik - BINME - insets.top)}
      >
        <HutbeSahnesi genislik={genislik} yukseklik={ustYukseklik} kayma={azalt ? undefined : sahneKaymasi}>
          {cubuk(gelmedi ? { ikon: 'clock', metin: m.gelmedi } : { ikon: 'check', metin: m.hazir })}
          <View style={{ paddingHorizontal: KENAR, paddingTop: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#FFFFFF' }}>{tarihiGorunumFormatinaCevir(hutbe.tarih)}</Text>
            <Text rakamKoru accessibilityRole="header" numberOfLines={3} style={{ marginTop: 2, fontSize: hutbe.baslik.length > 22 ? 26 : 34, fontWeight: '700', color: '#FFFFFF', writingDirection: 'ltr' }}>{hutbe.baslik}</Text>
          </View>
        </HutbeSahnesi>

        <OzSeridi hutbe={hutbe} genislik={genislik} kayma={kayma} sira={sira} onSira={setSira} yaziTipi={klasik} onYer={(vurgu) => navigation.navigate('HutbeMetni', { tarih: hutbe.tarih, vurgu })} />
        <Text style={{ marginTop: 10, marginBottom: 14, marginHorizontal: KENAR, textAlign: 'center', fontSize: 13, color: renkler.metinIkincil }}>{m.kaynak}</Text>

        <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: KENAR }}>
          {hutbe.metin.length ? (
            <HutbeDugmesi testID="hutbe-tamami" ana ikon="book-open" etiket={bicim(m.tamami, { sure: dakikaKisa(okumaDakikasi(hutbe)) })} onPress={() => navigation.navigate('HutbeMetni', { tarih: hutbe.tarih })} style={{ flex: 1 }} />
          ) : null}
          {gelmedi ? (
            <HutbeDugmesi testID="hutbe-yenile" ikon="sync-alt" etiket={s.ortak.tekrarDeneyin} mesgul={iniyor} onPress={() => void indirVeSoyle()} style={{ flex: 1 }} />
          ) : hutbe.ses ? (
            <HutbeDugmesi testID="hutbe-dinle" ikon={ses === 'caliyor' ? 'pause' : 'headphones'} etiket={ses === 'caliyor' ? s.rehber.sayfa.dugme.durdur : `${s.kurulum.duzey.dinleyin}${hutbeSesiHazirMi(sesAdi) ? '' : ', ~10 MB'}`} mesgul={ses === 'iniyor'} onPress={() => void sesiDegistir()} style={{ flex: 1 }} />
          ) : null}
        </View>

        {hutbe.oz?.soru ? <Soru soru={hutbe.oz.soru} hatirlatilabilir={sonMu && !gelmedi} hatirlatilacak={veri.durum.ayarlar.soru === true} onDegis={(soru) => void ayarla({ soru })} yaziTipi={klasik} /> : null}

        {oncekiler.length ? (
          <View style={{ marginHorizontal: KENAR, marginTop: 22 }}>
            <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: '700', marginBottom: 6, color: renkler.metin }}>{m.oncekiler}</Text>
            {oncekiler.map((h) => (
              <TouchableOpacity
                key={h.tarih}
                onPress={() => navigation.push('CumaHutbesi', { tarih: h.tarih })}
                activeOpacity={0.7}
                accessibilityRole="button"
                style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: renkler.sinir }}
              >
                <FontAwesome5 name="book-open" size={16} color={renkler.birincil} style={{ width: 30 }} />
                <View style={{ flex: 1, paddingVertical: 8 }}>
                  <Text rakamKoru style={{ fontSize: 16, color: renkler.metin }}>{h.baslik}</Text>
                  <Text style={{ marginTop: 2, fontSize: 13, color: renkler.metinIkincil }}>{tarihiGorunumFormatinaCevir(h.tarih)}</Text>
                </View>
                <YonluIkon name="chevron-right" size={13} color={renkler.metinIkincil} />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>
      {secili ? <HutbePaylasModali gorunur={paylas} onKapat={() => setPaylas(false)} soz={secili.metin} kunye={`${secili.kunye ?? hutbeKunyesi}\n${m.baslik}, Diyanet`} yaziTipi={klasik} /> : null}
    </>
  );
};
