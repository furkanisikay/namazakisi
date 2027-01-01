/**
 * Duvar kâğıdı düzenleyicisi (taslak 2, sahip onaylı 2026-11-07): telefonun kilit/ana ekranı
 * üzerinde canlı önizleme. Yazı sürüklenir (dikey konum + yatay hiza), iki parmakla büyür;
 * saat ve alt simge alanı kesik çizgiyle görünür ve yazı oraya GİREMEZ (sözleşme:
 * `izinliBantlar` + `yaziYerlesimi`). Alt tepside Zemin / Yazı / Süs / Özel anlar sekmeleri.
 * Özel anlar sekmesinde tuval seçilen anı gösterir ve sürükleme durum yazısını taşır (ayet yerinde kalır).
 *
 * Kilit ekranında saatin yeri cihaza göre değişir (genel API yok): Yazı sekmesinde kullanıcı onu
 * kilit ekranı görüntüsünden ölçer (`kilitEkraniProfili` → `saatAlaniBul`; görüntü saklanmaz) ya da
 * kenarlarını tuvalde elle sürükler; sonuç taslağın `saatAlani`'dır, "Uygulayın" ile kaydedilir.
 *
 * Taslak YEREL kalır: düzenlerken servis çağrılmaz (yük yazımı `acik: true` iken kilit ekranını
 * değiştirirdi). "Uygulayın" kaydeder; Android'de duvar kâğıdı açıksa hemen uygular, kapalıysa
 * yalnız kaydeder (`acik: true` yalnız ayar sayfasındaki onaydan sonra yazılır). "Vazgeçin"
 * ve geri tuşu taslağı atar; bu oturumda seçilip uygulanmayan fotoğraf kopyaları silinir.
 *
 * Kendi üst çubuğunu taşır (`headerShown: false`, sihirbaz istisnası gibi). Önizleme tuvali
 * alttaki tepsinin üstüne SIĞDIRILIR (tam ekran değil): Android kilit ekranında yazının
 * varsayılan yeri (%64–%84) tepsinin altında kalırdı.
 */
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, PanResponder, Platform, ScrollView, Text, TouchableOpacity, View, type GestureResponderEvent } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { Yukleniyor } from '../components/ortak/BosDurum';
import { useRenkler } from '../../core/theme';
import { bicim } from '../../core/dil/aktifDil';
import {
  VARSAYILAN_MERKEZ,
  VARSAYILAN_SAAT_ALANI,
  saatAlaniBul,
  saatAlaniNormalize,
  SAAT_ALANI_EN_AZ,
  SAAT_ALANI_EN_COK,
  type DuvarEkrani,
  type DuvarPlatformu,
  type SaatAlani,
  type SaatAlaniKaynagi,
  type SusTuru,
  type YaziHizasi,
  type YaziTipi,
} from '../../core/icerik/duvarTasarimi';
import {
  HIZA_ESIGI,
  duvarRenkleri,
  duvarYazisiYeri,
  etkinSaatAlani,
  fotoKaydir,
  gokMu,
  hizaSec,
  istenenMerkez,
  surukleMerkezi,
  YAZI_TASARIM_GENISLIGI,
} from '../../core/icerik/duvarCizimi';
import { DUVAR_ANLARI, DURUM_OLCULERI, anDurumYazisi, anSaatAlani, type DuvarAni } from '../../core/icerik/duvarAnlari';
import { VARSAYILAN_DUVAR_AYARI, type DuvarKagidiAyari, type DuvarZemini } from '../../core/icerik/gununAyetiYuku';
import type { GununAyetiServisi as ServisTipi } from '../../domain/services/GununAyetiServisi';
import type { AyarlarStackParamList } from '../../navigation/ayarlarEkranlari';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { Logger } from '../../core/utils/Logger';
import { useAktifDil, useMetin } from '../hooks/useMetin';
import { SecenekListesi } from '../components/ortak/SecenekListesi';
import { Anahtar } from '../components/common/Anahtar';
import { BildirimModali } from '../components/common/BildirimModali';
import { NotSatiri } from '../components/ortak/NotSatiri';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { sagdanSolaCiziliyor } from '../components/common/yon';
import { DuvarOnizleme, type DuvarYerlesimi } from '../components/gununAyeti/duvar/DuvarOnizleme';
import { ZeminKaresi, type FotoKaynagi } from '../components/gununAyeti/duvar/DuvarSahnesi';
import { DuvarHayaleti } from '../components/gununAyeti/duvar/DuvarHayaleti';
import { Kaydirici } from '../components/gununAyeti/duvar/Kaydirici';
import { fizikselHiza, useDuvarYaziTipleri, yaziTipiAdi } from '../components/gununAyeti/duvar/DuvarYazisi';
import { fotografSecVeKopyala, fotografiSil } from '../components/gununAyeti/duvar/duvarFotografi';
import { kilitEkraniGoruntusuSec, kilitEkraniGoruntusunuBirak } from '../components/gununAyeti/duvar/kilitEkraniGoruntusu';
import { useFotoKaynagiDurumu } from '../components/gununAyeti/duvar/useFotoKaynagi';
import { telefonSaatiUstte } from '../components/gununAyeti/duvar/kilitSaati';
import { useCamideyimOzeti } from '../hooks/useCamideyimOzeti';
import { useAnIcerigi, useBugununAyeti } from '../components/gununAyeti/duvar/useBugununAyeti';
import { ZEMIN_SIRASI, zeminEtiketi } from '../components/gununAyeti/duvar/duvarEtiketleri';

/** Native köprüyü (siri modülü) jest'te ve açılışta yüklememek için tembel. */
const servis = (): ServisTipi =>
  (require('../../domain/services/GununAyetiServisi') as typeof import('../../domain/services/GununAyetiServisi')).GununAyetiServisi.getInstance();

type Sekme = 'zemin' | 'yazi' | 'sus' | 'an';
/** Kilit ekranı ölçümünün kullanıcıya söylenen sonucu (`oran` okunamadıya iner). */
type OlcumSonucu = 'tamam' | 'uyusmadi' | 'bulunamadi' | 'referans-yok' | 'okunamadi';
/** Ekran okuyucuyla saat alanı kenarı adımı (ekran kesri). */
const KENAR_ADIMI = 0.01;

/** Yazı tipi örneği (dil-bağımsız harf örneği, çeviri değil). */
const YAZI_ORNEGI = 'Aa';
const TIPLER: readonly YaziTipi[] = ['klasik', 'zarif', 'sade'];
const HIZALAR: readonly YaziHizasi[] = ['bas', 'orta', 'son'];
const SUSLER: readonly SusTuru[] = ['mihrap', 'yildiz', 'girih', 'yok'];

const sinirla = (v: number, alt: number, ust: number) => Math.min(ust, Math.max(alt, v));
const iki = (n: number) => String(n).padStart(2, '0');

interface Baslangic {
  merkez: number;
  kayma: number;
  olcek: number;
  foto: DuvarKagidiAyari['foto'];
  mesafe: number | null;
  /** Elle saat ayarında sürüklenen kenar (0 üst, 1 alt) ve başlangıçtaki alan. */
  saat: { kenar: 0 | 1; alan: SaatAlani } | null;
  /** Özel anlar sekmesinde durum yazısının merkezi (ayet taşınmaz). */
  durum: number | null;
}

/** Saat alanının bir kenarını `yeni`ye taşır; alan sözleşmeyle sınırlanır (en az/en çok yükseklik). */
/** Yalnız tutulan kenar oynar: öteki kenarı sabit tutacak aralığa kıstırılır (normalize öteki kenarı itmesin). */
/** Ölçüm penceresinin kapanma solması (BildirimModali `fade`); seçici bundan sonra açılır. */
const PENCERE_SOLMA_MS = 350;

const kenariTasi = (alan: SaatAlani, kenar: 0 | 1, yeni: number): SaatAlani | null => {
  if (kenar === 0) {
    const ust = Math.min(alan[1] - SAAT_ALANI_EN_AZ, Math.max(0, alan[1] - SAAT_ALANI_EN_COK, yeni));
    return saatAlaniNormalize([ust, alan[1]]);
  }
  const alt = Math.max(alan[0] + SAAT_ALANI_EN_AZ, Math.min(0.95, alan[0] + SAAT_ALANI_EN_COK, yeni));
  return saatAlaniNormalize([alan[0], alt]);
};

const yuvarla4 = (v: number) => Math.round(sinirla(v, 0, 1) * 10000) / 10000;

/** Durum yazısının tuvaldeki yeri: ayrı duruyorsa kendi kutusu, değilse ayet bloğunun ilk satırı. */
const durumKonumu = (yer: DuvarYerlesimi | null, olcek: number, oran: number): { merkez: number; boy: number } => {
  if (yer?.durum) return { merkez: yer.durum.ust + yer.durum.yukseklik / 2, boy: yer.durum.yukseklik };
  const boy = (DURUM_OLCULERI.boyut * DURUM_OLCULERI.satir * olcek) / YAZI_TASARIM_GENISLIGI / oran;
  return { merkez: (yer?.ust ?? 0) + boy / 2, boy };
};
/** Durum yazısı ayetin üstüne bu kadar yakın bırakılırsa yeniden onunla birlikte durur (ekran kesri). */
const DURUM_MIKNATISI = 0.02;

const mesafe = (e: GestureResponderEvent): number | null => {
  const t = e.nativeEvent.touches;
  if (!t || t.length < 2) return null;
  return Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
};

const bosIs = () => undefined;

export const DuvarDuzenleyiciSayfasi: React.FC = () => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const d = m.duvar;
  const navigation = useNavigation<NativeStackNavigationProp<AyarlarStackParamList>>();
  const insets = useSafeAreaInsets();
  const platform: DuvarPlatformu = Platform.OS === 'ios' ? 'ios' : 'android';
  const yaziTipleri = useDuvarYaziTipleri();
  const ayet = useBugununAyeti();

  const [kayitli, setKayitli] = useState<DuvarKagidiAyari | null>(null);
  const [taslak, setTaslak] = useState<DuvarKagidiAyari | null>(null);
  const [sekme, setSekme] = useState<Sekme>('zemin');
  const [ekranSecimi, setEkranSecimi] = useState<DuvarEkrani>('kilit');
  const [yeniFoto, setYeniFoto] = useState<FotoKaynagi | null>(null);
  const [fotoHatasi, setFotoHatasi] = useState(false);
  const [iosAktarilamadi, setIosAktarilamadi] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [alan, setAlan] = useState({ g: 0, y: 0 });
  const [kilavuz, setKilavuz] = useState<{ dikey: boolean; yatay: number | null } | null>(null);
  const [saatKipi, setSaatKipi] = useState(false);
  const [olcumPenceresi, setOlcumPenceresi] = useState(false);
  const [olcumSonucu, setOlcumSonucu] = useState<OlcumSonucu | null>(null);
  // Saat alanının kaynağı (taslak): durum satırı için; "Uygulayın" ile cihaza özgü anahtara yazılır.
  const [saatKaynagi, setSaatKaynagi] = useState<SaatAlaniKaynagi | null>(null);
  const olcuyorRef = useRef(false);
  const blok = useRef(0);
  const yerlesim = useRef<DuvarYerlesimi | null>(null);
  const [anSecimi, setAnSecimi] = useState<DuvarAni>('namazda');
  const geciciDosyalar = useRef(new Set<string>());
  const kayitliRef = useRef<DuvarKagidiAyari | null>(null);
  const uygulandi = useRef(false);
  // Çift dokunuş kapısı eşzamanlı olmalı: state yeniden çizimden önce güncellenmez.
  const kaydediliyorRef = useRef(false);

  const fotoSec = useCallback(async () => {
    setFotoHatasi(false);
    try {
      const f = await fotografSecVeKopyala();
      if (!f) return;
      // iPhone'da Kısayollar görseli fotoğrafı göremiyorsa kullanılmaz: önizleme fotoğraf gösterirken
      // kilit ekranı gece zeminine düşerdi (sessiz sapma). Kopya silinir, uyarı satırı kalır.
      setIosAktarilamadi(f.iosAktarilamadi);
      if (f.iosAktarilamadi) {
        await fotografiSil(f.dosya);
        return;
      }
      geciciDosyalar.current.add(f.dosya);
      setYeniFoto({ uri: f.uri, genislik: f.genislik, yukseklik: f.yukseklik });
      setTaslak((t) => (t ? { ...t, zemin: 'foto', foto: { ...t.foto, dosya: f.dosya, x: 0.5, y: 0.5, yakinlik: 1 } } : t));
      setSekme('zemin');
    } catch (e) {
      Logger.warn('DuvarDuzenleyici', 'Fotoğraf seçilemedi', e);
      setFotoHatasi(true);
    }
  }, []);

  useEffect(() => {
    let iptal = false;
    const sv = servis();
    Promise.all([sv.duvarAyariOku().catch(() => VARSAYILAN_DUVAR_AYARI), sv.saatAlaniKaynagiOku().catch(() => null)])
      .then(([a, kaynak]) => {
        if (iptal) return;
        kayitliRef.current = a;
        setKayitli(a);
        setSaatKaynagi(kaynak);
        setTaslak(a);
      });
    return () => {
      iptal = true;
    };
  }, []);

  // Uygulanmadan çıkılırsa bu oturumda kopyalanan fotoğraflar silinir.
  useEffect(
    () => () => {
      if (uygulandi.current) return;
      const kalici = kayitliRef.current?.foto.dosya ?? null;
      geciciDosyalar.current.forEach((dosya) => {
        if (dosya !== kalici) fotografiSil(dosya).catch(() => undefined);
      });
    },
    []
  );

  const { kaynak: foto, okunamadi: fotoOkunamadi } = useFotoKaynagiDurumu(taslak?.foto.dosya ?? null, yeniFoto);
  const ekran: DuvarEkrani = !taslak || taslak.yer === 'ikisi' ? ekranSecimi : taslak.yer;
  // Elle saat ayarı yalnız Yazı sekmesinde ve kilit ekranında; başka yere geçilince kapanır (alan taslakta kalır).
  const anAcik = sekme === 'an' && taslak?.an.acik === true;
  const anIcerik = useAnIcerigi(anAcik ? anSecimi : null);
  const saatKipiEtkin = saatKipi && sekme === 'yazi' && ekran === 'kilit';
  useEffect(() => {
    if (saatKipi && !(sekme === 'yazi' && ekran === 'kilit')) setSaatKipi(false);
  }, [saatKipi, sekme, ekran]);

  // Tuval: ekran oranında, tepsinin üstündeki alana sığar.
  const ekranOrani = useMemo(() => {
    const { width, height } = Dimensions.get('screen');
    return height / Math.max(1, width);
  }, []);
  const tuvalY = alan.g > 0 ? Math.min(alan.y - 16, (alan.g - 32) * ekranOrani) : 0;
  const tuvalG = tuvalY / ekranOrani;
  const tepsiY = sinirla(Dimensions.get('window').height * 0.4, 280, 380);

  const anlik = useRef({ taslak, ekran, sekme, anAcik, tuvalG, tuvalY, foto, platform, saatKipi: saatKipiEtkin, b: null as Baslangic | null });
  anlik.current = { ...anlik.current, taslak, ekran, sekme, anAcik, tuvalG, tuvalY, foto, platform, saatKipi: saatKipiEtkin };

  const yanit = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => anlik.current.taslak !== null,
      onMoveShouldSetPanResponder: () => anlik.current.taslak !== null,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const a = anlik.current;
        if (!a.taslak) return;
        const merkez = duvarYazisiYeri(istenenMerkez(a.taslak, a.ekran, a.platform), blok.current, a.platform, a.ekran, a.taslak.saatAlani).merkez;
        const fiz = fizikselHiza(a.taslak.yazi.hiza, sagdanSolaCiziliyor());
        const kayma = fiz === 'center' ? 0 : (fiz === 'left' ? -1 : 1) * HIZA_ESIGI * 1.5;
        // Elle saat ayarı: dokunulan yere en yakın kenar sürüklenir (tuvalin içindeki katmanlar dokunuş almaz,
        // `locationY` tuvale göredir).
        const alan = a.saatKipi ? etkinSaatAlani(a.taslak, 'kilit', a.platform) : null;
        const dokunus = a.tuvalY > 0 ? e.nativeEvent.locationY / a.tuvalY : 0;
        const saat = alan ? { kenar: (Math.abs(dokunus - alan[0]) <= Math.abs(dokunus - alan[1]) ? 0 : 1) as 0 | 1, alan } : null;
        a.b = { merkez, kayma, olcek: a.taslak.yazi.olcek, foto: a.taslak.foto, mesafe: mesafe(e), saat, durum: a.anAcik ? durumKonumu(yerlesim.current, a.taslak.yazi.olcek, a.tuvalY / Math.max(1, a.tuvalG)).merkez : null };
      },
      onPanResponderMove: (e, g) => {
        const a = anlik.current;
        const b = a.b;
        if (!a.taslak || !b || a.tuvalY <= 0) return;
        if (b.saat) {
          if (mesafe(e) !== null) return; // iki parmak: saat ayarında yok
          const { kenar, alan } = b.saat;
          const yeni = kenariTasi(alan, kenar, alan[kenar] + g.dy / a.tuvalY);
          if (yeni) {
            setTaslak((t) => (t ? { ...t, saatAlani: yeni } : t));
            setSaatKaynagi('elle');
          }
          return;
        }
        const fotoKipi = a.sekme === 'zemin' && a.taslak.zemin === 'foto' && a.foto !== null;
        const simdi = mesafe(e);
        if (simdi !== null) {
          // İki parmak: yazı boyutu ya da fotoğraf yakınlığı.
          if (b.mesafe === null) {
            b.mesafe = simdi;
            return;
          }
          const oran = simdi / Math.max(1, b.mesafe);
          if (fotoKipi && a.foto) {
            const yakinlik = sinirla(b.foto.yakinlik * oran, 1, 4);
            const konum = fotoKaydir(a.tuvalG, a.tuvalY, a.foto.genislik, a.foto.yukseklik, { ...b.foto, yakinlik }, 0, 0);
            setTaslak((t) => (t ? { ...t, foto: { ...t.foto, yakinlik, ...konum } } : t));
          } else {
            const olcek = Math.round(sinirla(b.olcek * oran, 0.7, 1.6) * 100) / 100;
            setTaslak((t) => (t ? { ...t, yazi: { ...t.yazi, olcek } } : t));
          }
          return;
        }
        if (b.mesafe !== null) return; // iki parmak bırakıldı: kalan parmak yazıyı kaydırmasın
        if (fotoKipi && a.foto) {
          const konum = fotoKaydir(a.tuvalG, a.tuvalY, a.foto.genislik, a.foto.yukseklik, b.foto, g.dx, g.dy);
          setTaslak((t) => (t ? { ...t, foto: { ...t.foto, ...konum } } : t));
          return;
        }
        if (b.durum !== null) {
          const alanAdi = a.ekran === 'kilit' ? 'kilitY' : 'anaY';
          if (a.taslak.an.durum && Math.abs(g.dy) > 2) {
            const y = yuvarla4(b.durum + g.dy / a.tuvalY);
            setTaslak((t) => (t ? { ...t, an: { ...t.an, [alanAdi]: y } } : t));
          }
          return;
        }
        const { merkez, oturdu } = surukleMerkezi(b.merkez + g.dy / a.tuvalY, blok.current, a.platform, a.ekran, a.taslak.saatAlani);
        const hiza = hizaSec(b.kayma + g.dx / Math.max(1, a.tuvalG), sagdanSolaCiziliyor());
        const alanAdi = a.ekran === 'kilit' ? 'kilitY' : 'anaY';
        setTaslak((t) => (t ? { ...t, yazi: { ...t.yazi, [alanAdi]: merkez, hiza } } : t));
        const dikey = hiza === 'orta';
        const yatay = oturdu ? VARSAYILAN_MERKEZ[a.platform][a.ekran] : null;
        setKilavuz((k) => (k && k.dikey === dikey && k.yatay === yatay ? k : { dikey, yatay }));
      },
      onPanResponderRelease: () => {
        const a = anlik.current;
        const yer = yerlesim.current;
        if (a.b?.durum != null && yer?.durum && Math.abs(yer.ust - (yer.durum.ust + yer.durum.yukseklik)) < DURUM_MIKNATISI) {
          setTaslak((t) => (t ? { ...t, an: { ...t.an, [a.ekran === 'kilit' ? 'kilitY' : 'anaY']: null } } : t));
        }
        anlik.current.b = null;
        setKilavuz(null);
      },
      onPanResponderTerminate: () => {
        anlik.current.b = null;
        setKilavuz(null);
      },
    })
  ).current;

  const yerlesti = useCallback((yer: DuvarYerlesimi) => {
    yerlesim.current = yer;
    if (!anlik.current.anAcik) blok.current = yer.yukseklik;
  }, []);

  const guncelle = useCallback((f: (t: DuvarKagidiAyari) => DuvarKagidiAyari) => setTaslak((t) => (t ? f(t) : t)), []);

  const durumMerkeziYaz = (y: number | null) => guncelle((t) => ({ ...t, an: { ...t.an, [ekran === 'kilit' ? 'kilitY' : 'anaY']: y } }));
  const durumuKaydir = (fark: number) => {
    if (taslak?.an.durum) durumMerkeziYaz(yuvarla4(durumKonumu(yerlesim.current, taslak.yazi.olcek, ekranOrani).merkez + fark));
  };

  const zeminSec = (zemin: DuvarZemini) => {
    if (zemin === 'foto') {
      // Kayıtlı kopya okunamıyorsa (silinmiş, başka cihazdan) yeniden seçtirilir; yoksa kullanıcı takılırdı.
      // Boyut okuması sürerken (açılış) kayıtlı fotoğrafa dönülür; yalnız okunamadıysa seçici açılır.
      if (taslak?.foto.dosya && !fotoOkunamadi) guncelle((t) => ({ ...t, zemin }));
      else fotoSec().catch(() => undefined);
      return;
    }
    guncelle((t) => ({ ...t, zemin, paletRenk: zemin === 'palet' ? renkler.birincil : t.paletRenk }));
  };

  // Kayıt sürerken çıkılmaz: bitince ekran kendisi kapanır, ikinci `goBack` alttaki sayfayı da kapatırdı.
  const vazgec = () => {
    if (!kaydediliyorRef.current) navigation.goBack();
  };
  useDonanimGeriTusu(kaydediliyor, bosIs);

  /**
   * Kilit ekranı görüntüsünü seçtirir, son uygulanan görselle ölçtürür; görüntü saklanmaz.
   * Pencere ÖNCE kapanır, sistem seçicisi solma bittikten sonra açılır: iOS'ta açık bir RN
   * Modal'ın üstünde (ya da kapanırken) sunulan seçici görünmeyebilir.
   */
  const kilitEkraniniOlc = async () => {
    if (olcuyorRef.current) return;
    olcuyorRef.current = true;
    setOlcumPenceresi(false);
    let uri: string | null = null;
    try {
      await new Promise<void>((tamam) => setTimeout(tamam, PENCERE_SOLMA_MS));
      uri = await kilitEkraniGoruntusuSec();
      if (!uri) return; // vazgeçildi
      const ham = await servis().kilitEkraniProfili(uri);
      let sonuc: OlcumSonucu;
      if ('profil' in ham) {
        const olcum = saatAlaniBul(ham.profil, VARSAYILAN_SAAT_ALANI[platform]);
        if (olcum.sonuc === 'tamam') {
          guncelle((t) => ({ ...t, saatAlani: olcum.alan }));
          setSaatKaynagi('olcum');
        }
        sonuc = olcum.sonuc;
      } else {
        sonuc = ham.hata === 'referans-yok' ? 'referans-yok' : 'okunamadi';
      }
      setOlcumSonucu(sonuc);
    } catch (e) {
      Logger.warn('DuvarDuzenleyici', 'Kilit ekranı ölçülemedi', e);
      setOlcumSonucu('okunamadi');
    } finally {
      // Seçicinin geçici kopyası her yolda silinir ("Görüntü saklanmaz").
      if (uri) kilitEkraniGoruntusunuBirak(uri).catch(() => undefined);
      olcuyorRef.current = false;
    }
  };

  const uygula = async () => {
    if (!taslak || !kayitli || kaydediliyorRef.current) return;
    kaydediliyorRef.current = true;
    setKaydediliyor(true);
    let kaydedildi = false;
    try {
      const sv = servis();
      // Kayıttan ÖNCE işaretlenir: kayıt sürerken ekran kapanırsa temizlik yeni fotoğrafı silmesin.
      uygulandi.current = true;
      await sv.duvarAyariKaydet(taslak);
      kaydedildi = true;
      // Kaynak yalnız durum satırı içindir: yazılamazsa kayıt yine başarılıdır.
      await sv.saatAlaniKaynagiKaydet(taslak.saatAlani ? saatKaynagi : null).catch((e: unknown) => {
        Logger.warn('DuvarDuzenleyici', 'Saat alanı kaynağı kaydedilemedi', e);
      });
      // Değiştirilen ve kullanılmayan kopyalar silinir (yeni kopya kaydedildikten SONRA).
      const silinecek = new Set([...geciciDosyalar.current, kayitli.foto.dosya]);
      silinecek.delete(taslak.foto.dosya);
      await Promise.all([...silinecek].map((dosya) => fotografiSil(dosya)));
      if (Platform.OS === 'android' && taslak.acik) {
        const tamam = await sv.duvarKagidiniSimdiUygula();
        kisaBildirimGoster(tamam ? m.ayar.yerlestirildi : m.ayar.yazilamadi, !tamam);
      } else {
        kisaBildirimGoster(d.kaydedildi);
      }
      navigation.goBack();
    } catch (e) {
      Logger.warn('DuvarDuzenleyici', 'Görünüm kaydedilemedi', e);
      if (!kaydedildi) uygulandi.current = false;
      kaydediliyorRef.current = false;
      setKaydediliyor(false);
    }
  };

  const simdi = useMemo(() => new Date(), []);
  const saat = `${iki(simdi.getHours())}:${iki(simdi.getMinutes())}`;
  const tarih = bicim(m.sayfa.tarih, { gunAdi: s.tarih.gunler[simdi.getDay()], gun: simdi.getDate(), ay: s.tarih.aylar[simdi.getMonth()] });

  if (!taslak) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.arkaplan }}>
        <Yukleniyor />
      </View>
    );
  }

  // Anda ölçülmemiş saat markaya göre tahmin edilir; hayalet de yazının kaçındığı yerde durur.
  const hayaletAyari = anAcik ? { ...taslak, saatAlani: anSaatAlani(platform, ekran, taslak.saatAlani, telefonSaatiUstte()) } : taslak;
  const renk = duvarRenkleri(taslak.zemin === 'foto' && !foto ? { ...taslak, zemin: 'gece' } : taslak);
  const sekmeler: { ad: Sekme; etiket: string }[] = [
    { ad: 'zemin', etiket: m.ayar.zemin },
    { ad: 'yazi', etiket: d.sekmeler.yazi },
    { ad: 'sus', etiket: d.sekmeler.sus },
    { ad: 'an', etiket: m.an.baslik },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: renkler.arkaplan }}>
      {/* Üst çubuk: Vazgeçin · (Kilit/Ana) · Uygulayın */}
      <View style={{ paddingTop: insets.top, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', minHeight: 56 + insets.top }}>
        <TouchableOpacity
          testID="duvar-vazgec"
          onPress={vazgec}
          disabled={kaydediliyor}
          accessibilityRole="button"
          accessibilityState={{ disabled: kaydediliyor }}
          style={{ opacity: kaydediliyor ? 0.5 : 1, minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 8 }}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{s.ortak.vazgecin}</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center' }}>
          {taslak.yer === 'ikisi' ? (
            <View accessibilityRole="radiogroup" accessibilityLabel={d.duzenlenenEkran} style={{ flexDirection: 'row', backgroundColor: renkler.kartArkaplan, borderRadius: 14, padding: 3 }}>
              {(['kilit', 'ana'] as const).map((e) => {
                const secili = ekranSecimi === e;
                return (
                  <TouchableOpacity
                    key={e}
                    testID={`duvar-ekran-${e}`}
                    onPress={() => setEkranSecimi(e)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: secili }}
                    style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 11, backgroundColor: secili ? renkler.birincil : 'transparent' }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: secili ? '#FFFFFF' : renkler.metinIkincil }}>{m.ayar.yerler[e]}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>
        <TouchableOpacity
          testID="duvar-uygula"
          onPress={() => {
            uygula().catch(() => undefined);
          }}
          disabled={kaydediliyor}
          accessibilityRole="button"
          accessibilityState={{ disabled: kaydediliyor, busy: kaydediliyor }}
          style={{
            minHeight: 44,
            paddingHorizontal: 16,
            borderRadius: 22,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: renkler.birincil,
            opacity: kaydediliyor ? 0.7 : 1,
          }}
        >
          {kaydediliyor ? <ActivityIndicator size="small" color="#FFFFFF" /> : <FontAwesome5 name="check" size={13} color="#FFFFFF" />}
          <Text style={{ marginStart: 8, fontSize: 15, fontWeight: '600', color: '#FFFFFF' }}>{d.uygulayin}</Text>
        </TouchableOpacity>
      </View>

      {/* Tuval */}
      <View
        testID="duvar-alan"
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
        onLayout={(e) => setAlan({ g: e.nativeEvent.layout.width, y: e.nativeEvent.layout.height })}
      >
        {tuvalY > 0 ? (
          <View
            testID="duvar-tuval"
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={anAcik ? `${m.ayar.onizlemeErisim}. ${m.an.durumYazisi}` : `${m.ayar.onizlemeErisim}. ${d.yaziErisim}`}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => {
              // Ekran okuyucu: yukarı/aşağı kaydırma yazıyı %3 taşır (izinli banda kıstırılır).
              const yon = e.nativeEvent.actionName === 'increment' ? -1 : 1;
              if (anAcik) {
                durumuKaydir(yon * 0.03);
                return;
              }
              const mevcut = duvarYazisiYeri(istenenMerkez(taslak, ekran, platform), blok.current, platform, ekran, taslak.saatAlani).merkez;
              const { merkez } = surukleMerkezi(mevcut + yon * 0.03, blok.current, platform, ekran, taslak.saatAlani);
              guncelle((t) => ({ ...t, yazi: { ...t.yazi, [ekran === 'kilit' ? 'kilitY' : 'anaY']: merkez } }));
            }}
            style={{ width: tuvalG, height: tuvalY, borderRadius: 24, overflow: 'hidden' }}
            {...yanit.panHandlers}
          >
            <DuvarOnizleme
              genislik={tuvalG}
              yukseklik={tuvalY}
              ayar={taslak}
              ayet={ayet}
              ekran={ekran}
              platform={platform}
              foto={foto}
              yaziTipleri={yaziTipleri}
              kimlik="duzenleyici"
              onYerlesim={yerlesti}
              an={anIcerik}
            >
              <DuvarHayaleti
                genislik={tuvalG}
                yukseklik={tuvalY}
                platform={platform}
                ekran={ekran}
                ayarSaatAlani={hayaletAyari.saatAlani}
                saatAlani={etkinSaatAlani(hayaletAyari, ekran, platform)}
                saatKipi={saatKipiEtkin}
                renk={anIcerik ? '#FFFFFF' : renk.metin}
                saat={saat}
                tarih={tarih}
                saatEtiketi={d.saat}
                dikeyKilavuz={kilavuz?.dikey === true}
                yatayKilavuz={kilavuz?.yatay ?? null}
              />
            </DuvarOnizleme>
          </View>
        ) : null}
      </View>

      {/* Tepsi */}
      <View
        style={{
          height: tepsiY + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: renkler.kartArkaplan,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingTop: 10,
        }}
      >
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: renkler.sinir, alignSelf: 'center', marginBottom: 10 }} />
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingHorizontal: 16, gap: 6 }}>
          {sekmeler.map((k) => {
            const secili = sekme === k.ad;
            return (
              <TouchableOpacity
                key={k.ad}
                testID={`duvar-sekme-${k.ad}`}
                onPress={() => setSekme(k.ad)}
                accessibilityRole="tab"
                accessibilityState={{ selected: secili }}
                style={{ flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: secili ? renkler.birincil : renkler.arkaplan }}
              >
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 14, fontWeight: '600', paddingHorizontal: 4, color: secili ? '#FFFFFF' : renkler.metinIkincil }}>
                  {k.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          {sekme === 'zemin' ? (
            <ZeminSekmesi
              taslak={taslak}
              foto={foto}
              fotoHatasi={fotoHatasi}
              iosAktarilamadi={iosAktarilamadi}
              onZemin={zeminSec}
              onFotoDegistir={() => {
                fotoSec().catch(() => undefined);
              }}
              guncelle={guncelle}
            />
          ) : sekme === 'yazi' ? (
            <>
              <YaziSekmesi taslak={taslak} mealVar={ayet.meal !== null} yaziTipleri={yaziTipleri} guncelle={guncelle} />
              {ekran === 'kilit' ? (
                <SaatAlaniBolumu
                  taslak={taslak}
                  kaynak={saatKaynagi}
                  platform={platform}
                  saatKipi={saatKipiEtkin}
                  sonuc={olcumSonucu}
                  onOlcun={() => setOlcumPenceresi(true)}
                  onSaatKipi={() => {
                    setOlcumSonucu(null);
                    setSaatKipi((k) => !k);
                  }}
                  onVarsayilan={() => {
                    setOlcumSonucu(null);
                    setSaatKaynagi(null);
                    guncelle((t) => ({ ...t, saatAlani: null }));
                  }}
                  onElle={() => setSaatKaynagi('elle')}
                  guncelle={guncelle}
                />
              ) : null}
            </>
          ) : sekme === 'an' ? (
            <AnSekmesi taslak={taslak} secili={anSecimi} onSec={setAnSecimi} konum={ekran === 'kilit' ? taslak.an.kilitY : taslak.an.anaY} onAdim={(yon) => durumuKaydir(yon * KENAR_ADIMI)} onVarsayilan={() => durumMerkeziYaz(null)} guncelle={guncelle} />
          ) : (
            <SusSekmesi taslak={taslak} foto={foto} guncelle={guncelle} />
          )}
        </ScrollView>
      </View>

      <BildirimModali
        gorunur={olcumPenceresi}
        tip="bilgi"
        baslik={d.saatAlani.olcumBaslik}
        mesaj={d.saatAlani.olcumAciklama}
        icerik={<OlcumAdimlari platform={platform} />}
        birincilEtiket={d.saatAlani.goruntuSecin}
        birincilIkon="image"
        onBirincil={() => {
          kilitEkraniniOlc().catch(() => undefined);
        }}
        onKapat={() => setOlcumPenceresi(false)}
        kapatEtiketi={s.ortak.vazgecin}
      />
    </View>
  );
};

// --- Sekmeler -----------------------------------------------------------------------------

type Guncelle = (f: (t: DuvarKagidiAyari) => DuvarKagidiAyari) => void;

const AnahtarSatir: React.FC<{ baslik: string; aciklama?: string; deger: boolean; onDegistir: (d: boolean) => void; testID: string; ilk?: boolean }> = ({
  baslik,
  aciklama,
  deger,
  onDegistir,
  testID,
  ilk = false,
}) => {
  const renkler = useRenkler();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, marginTop: ilk ? 0 : 12, paddingTop: ilk ? 0 : 12, borderTopWidth: ilk ? 0 : 1, borderTopColor: renkler.sinir }}>
      <View style={{ flex: 1, marginEnd: 12 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{baslik}</Text>
        {aciklama ? <Text style={{ fontSize: 13, lineHeight: 18, marginTop: 2, color: renkler.metinIkincil }}>{aciklama}</Text> : null}
      </View>
      <Anahtar
        testID={testID}
        value={deger}
        onValueChange={onDegistir}
        trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
        thumbColor={deger ? renkler.birincil : undefined}
        accessibilityRole="switch"
        accessibilityLabel={baslik}
        accessibilityState={{ checked: deger }}
      />
    </View>
  );
};

const ZeminSekmesi: React.FC<{
  taslak: DuvarKagidiAyari;
  foto: FotoKaynagi | null;
  fotoHatasi: boolean;
  iosAktarilamadi: boolean;
  onZemin: (z: DuvarZemini) => void;
  onFotoDegistir: () => void;
  guncelle: Guncelle;
}> = ({ taslak, foto, fotoHatasi, iosAktarilamadi, onZemin, onFotoDegistir, guncelle }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const d = s.gununAyeti.duvar;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={s.gununAyeti.ayar.zemin} contentContainerStyle={{ gap: 10 }}>
        {ZEMIN_SIRASI.map((z) => {
          const secili = taslak.zemin === z;
          const etiket = zeminEtiketi(z, s);
          return (
            <TouchableOpacity
              key={z}
              testID={`duvar-zemin-${z}`}
              onPress={() => onZemin(z)}
              accessibilityRole="radio"
              accessibilityLabel={etiket}
              accessibilityState={{ selected: secili }}
              style={{ width: 58, alignItems: 'center' }}
            >
              <View
                style={{
                  width: 54,
                  height: 82,
                  borderRadius: 12,
                  overflow: 'hidden',
                  borderWidth: 2,
                  borderColor: secili ? renkler.birincil : 'transparent',
                  borderStyle: z === 'foto' && !foto ? 'dashed' : 'solid',
                  backgroundColor: renkler.arkaplan,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {z === 'foto' && !foto ? (
                  <FontAwesome5 name="image" size={18} color={renkler.birincil} />
                ) : (
                  <ZeminKaresi
                    zemin={z}
                    paletRenk={z === 'palet' && taslak.zemin !== 'palet' ? renkler.birincil : taslak.paletRenk}
                    genislik={50}
                    yukseklik={78}
                    fotoAyari={z === 'foto' ? taslak.foto : undefined}
                    foto={z === 'foto' ? foto : null}
                    kimlik={`kare-${z}`}
                  />
                )}
              </View>
              <Text numberOfLines={1} style={{ fontSize: 11, marginTop: 5, color: secili ? renkler.birincil : renkler.metinIkincil, fontWeight: secili ? '700' : '400' }}>
                {etiket}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {fotoHatasi ? <NotSatiri testID="duvar-foto-hata" metin={d.fotoKaydedilemedi} tip="uyari" style={{ marginTop: 12 }} /> : null}
      {iosAktarilamadi ? <NotSatiri testID="duvar-foto-ios" metin={d.fotoAktarilamadi} tip="uyari" style={{ marginTop: 12 }} /> : null}

      {taslak.zemin === 'foto' && foto ? (
        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 44, height: 58, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: renkler.birincil }}>
              <ZeminKaresi zemin="foto" paletRenk={taslak.paletRenk} fotoAyari={taslak.foto} foto={foto} genislik={40} yukseklik={54} kimlik="foto-kucuk" />
            </View>
            <View style={{ flex: 1, marginStart: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: renkler.metin }}>{d.fotografiniz}</Text>
              <Text style={{ fontSize: 12, marginTop: 2, color: renkler.metinIkincil }}>{d.fotoIpucu}</Text>
            </View>
            <TouchableOpacity testID="duvar-foto-degistir" onPress={onFotoDegistir} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: renkler.birincil }}>{d.degistirin}</Text>
            </TouchableOpacity>
          </View>
          <View style={{ marginTop: 8 }}>
            <Kaydirici
              testID="duvar-karartma"
              etiket={d.karartma}
              deger={taslak.foto.karartma}
              min={0}
              max={0.85}
              onDegistir={(karartma) => guncelle((t) => ({ ...t, foto: { ...t.foto, karartma } }))}
            />
            <Kaydirici
              testID="duvar-bulaniklik"
              etiket={d.bulaniklik}
              deger={taslak.foto.bulaniklik}
              min={0}
              max={1}
              onDegistir={(bulaniklik) => guncelle((t) => ({ ...t, foto: { ...t.foto, bulaniklik } }))}
            />
          </View>
          <AnahtarSatir
            testID="duvar-okunurluk"
            baslik={d.okunurluk}
            aciklama={d.okunurlukAciklama}
            deger={taslak.foto.okunurluk}
            onDegistir={(okunurluk) => guncelle((t) => ({ ...t, foto: { ...t.foto, okunurluk } }))}
          />
        </View>
      ) : null}

      {gokMu(taslak.zemin) ? (
        <AnahtarSatir
          testID="duvar-vakte-uysun"
          baslik={d.vakteUysun}
          aciklama={Platform.OS === 'android' ? `${d.vakteUysunAciklama} ${d.vakteUysunAndroid}` : d.vakteUysunAciklama}
          deger={taslak.vakteUysun}
          onDegistir={(vakteUysun) => guncelle((t) => ({ ...t, vakteUysun }))}
        />
      ) : null}
    </View>
  );
};

const HizaIkonu: React.FC<{ hiza: 'left' | 'center' | 'right'; renk: string }> = ({ hiza, renk }) => {
  const satirlar: [number, number][] =
    hiza === 'left' ? [[1, 15], [1, 10], [1, 13]] : hiza === 'right' ? [[1, 15], [6, 15], [3, 15]] : [[1, 15], [4, 12], [2, 14]];
  return (
    <Svg width={16} height={14} viewBox="0 0 16 14">
      {satirlar.map(([a, b], i) => (
        <Path key={i} d={`M${a} ${2 + i * 5}H${b}`} stroke={renk} strokeWidth={2} strokeLinecap="round" />
      ))}
    </Svg>
  );
};

const YaziSekmesi: React.FC<{ taslak: DuvarKagidiAyari; mealVar: boolean; yaziTipleri: { klasik?: string; zarif?: string }; guncelle: Guncelle }> = ({
  taslak,
  mealVar,
  yaziTipleri,
  guncelle,
}) => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const d = m.duvar;
  const rtl = sagdanSolaCiziliyor();
  return (
    <View>
      <View accessibilityRole="radiogroup" accessibilityLabel={d.sekmeler.yazi} style={{ flexDirection: 'row', gap: 8 }}>
        {TIPLER.map((tip) => {
          const secili = taslak.yazi.tip === tip;
          return (
            <TouchableOpacity
              key={tip}
              testID={`duvar-tip-${tip}`}
              onPress={() => guncelle((t) => ({ ...t, yazi: { ...t.yazi, tip } }))}
              accessibilityRole="radio"
              accessibilityLabel={d.yaziTipleri[tip]}
              accessibilityState={{ selected: secili }}
              style={{
                flex: 1,
                minHeight: 64,
                borderRadius: 14,
                borderWidth: secili ? 2 : 1,
                borderColor: secili ? renkler.birincil : renkler.sinir,
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 8,
              }}
            >
              <Text style={{ fontSize: 24, color: renkler.metin, fontFamily: yaziTipiAdi(tip, yaziTipleri) }}>{YAZI_ORNEGI}</Text>
              <Text style={{ fontSize: 12, marginTop: 2, color: secili ? renkler.birincil : renkler.metinIkincil, fontWeight: secili ? '700' : '400' }}>{d.yaziTipleri[tip]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={{ marginTop: 10 }}>
        <Kaydirici
          testID="duvar-boyut"
          etiket={d.boyut}
          deger={taslak.yazi.olcek}
          min={0.7}
          max={1.6}
          onDegistir={(olcek) => guncelle((t) => ({ ...t, yazi: { ...t.yazi, olcek } }))}
        />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={d.hiza} style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        {HIZALAR.map((hiza) => {
          const secili = taslak.yazi.hiza === hiza;
          return (
            <TouchableOpacity
              key={hiza}
              testID={`duvar-hiza-${hiza}`}
              onPress={() => guncelle((t) => ({ ...t, yazi: { ...t.yazi, hiza } }))}
              accessibilityRole="radio"
              accessibilityLabel={d.hizalar[hiza]}
              accessibilityState={{ selected: secili }}
              style={{
                width: 48,
                height: 44,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: secili ? `${renkler.birincil}20` : renkler.arkaplan,
                borderWidth: secili ? 2 : 0,
                borderColor: renkler.birincil,
              }}
            >
              <HizaIkonu hiza={fizikselHiza(hiza, rtl)} renk={secili ? renkler.birincil : renkler.metinIkincil} />
            </TouchableOpacity>
          );
        })}
      </View>
      {mealVar ? (
        <>
          <AnahtarSatir testID="duvar-arapca" baslik={m.ayar.arapca} deger={taslak.arapca} onDegistir={(arapca) => guncelle((t) => ({ ...t, arapca }))} />
          <NotSatiri metin={m.ayar.arapcaNot} style={{ marginTop: 8 }} />
        </>
      ) : (
        <NotSatiri metin={m.sayfa.mealYok} style={{ marginTop: 12 }} />
      )}
    </View>
  );
};

/** Ölçüm penceresinin üç adımı (pencere içeriği yalnız anlatır, eylem almaz). */
const OlcumAdimlari: React.FC<{ platform: DuvarPlatformu }> = ({ platform }) => {
  const renkler = useRenkler();
  const sa = useMetin().gununAyeti.duvar.saatAlani;
  const adimlar = [platform === 'ios' ? sa.adimIos : sa.adimAndroid, sa.adimGoruntu, sa.adimSecin];
  return (
    <View testID="duvar-saat-adimlar">
      {adimlar.map((adim, i) => (
        <View key={i} style={{ flexDirection: 'row', marginTop: i === 0 ? 0 : 10 }}>
          <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: renkler.birincil + '20', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: renkler.birincil }}>{i + 1}</Text>
          </View>
          <Text style={{ flex: 1, marginStart: 10, fontSize: 14, lineHeight: 20, color: renkler.metin }}>{adim}</Text>
        </View>
      ))}
    </View>
  );
};

/** Ekran okuyucu ve göz için saat alanının bir kenarı: değer yüzde, artır/azalt %1 (aşağı/yukarı). */
const KenarSatiri: React.FC<{ etiket: string; deger: number; testID: string; onAdim: (yon: 1 | -1) => void }> = ({ etiket, deger, testID, onAdim }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const yuzde = bicim(s.ilerleme.kilma.yuzde, { n: Math.round(deger * 100) });
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={etiket}
      accessibilityValue={{ text: yuzde }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onAdim(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}
    >
      <Text style={{ flex: 1, fontSize: 14, color: renkler.metinIkincil }}>{etiket}</Text>
      <Text style={{ fontSize: 14, fontWeight: '600', color: renkler.metin }}>{yuzde}</Text>
    </View>
  );
};

/**
 * Yazı sekmesi, kilit ekranı: saatin kapladığı alan (tahmini/ölçülmüş/elle), ölçüm, elle ayar, varsayılan.
 * Alan varken kaynağı bilinmiyorsa (eski kayıt) "Elle ayarlandı" denir: "ölçüldü" yanıltırdı.
 */
const SaatAlaniBolumu: React.FC<{
  taslak: DuvarKagidiAyari;
  kaynak: SaatAlaniKaynagi | null;
  platform: DuvarPlatformu;
  saatKipi: boolean;
  sonuc: OlcumSonucu | null;
  onOlcun: () => void;
  onSaatKipi: () => void;
  onVarsayilan: () => void;
  onElle: () => void;
  guncelle: Guncelle;
}> = ({ taslak, kaynak, platform, saatKipi, sonuc, onOlcun, onSaatKipi, onVarsayilan, onElle, guncelle }) => {
  const renkler = useRenkler();
  const sa = useMetin().gununAyeti.duvar.saatAlani;
  const alan = etkinSaatAlani(taslak, 'kilit', platform) as SaatAlani;
  const sonucMetni: Record<OlcumSonucu, string> = {
    tamam: sa.sonuc.tamam,
    uyusmadi: sa.sonuc.uyusmadi,
    bulunamadi: sa.sonuc.bulunamadi,
    'referans-yok': platform === 'ios' ? sa.sonuc.referansYokIos : sa.sonuc.referansYokAndroid,
    okunamadi: sa.sonuc.okunamadi,
  };
  const kenarAdimi = (kenar: 0 | 1) => (yon: 1 | -1) => {
    guncelle((t) => {
      const mevcut = etkinSaatAlani(t, 'kilit', platform) as SaatAlani;
      return { ...t, saatAlani: kenariTasi(mevcut, kenar, mevcut[kenar] + yon * KENAR_ADIMI) ?? t.saatAlani };
    });
    onElle();
  };
  const durum = !taslak.saatAlani ? sa.tahmini : kaynak === 'olcum' ? sa.olculdu : sa.elleAyarlandi;
  const ikincilStil = {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    paddingHorizontal: 10,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
  };
  return (
    <View testID="duvar-saat-bolumu" style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: renkler.sinir }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: renkler.birincil + '20', alignItems: 'center', justifyContent: 'center' }}>
          <FontAwesome5 name="clock" size={18} color={renkler.birincil} />
        </View>
        <View style={{ flex: 1, marginStart: 12 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{sa.baslik}</Text>
          <Text testID="duvar-saat-durum" style={{ fontSize: 13, marginTop: 2, color: renkler.metinIkincil }}>
            {durum}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        testID="duvar-saat-olcun"
        onPress={onOlcun}
        accessibilityRole="button"
        activeOpacity={0.85}
        style={{ marginTop: 12, minHeight: 48, borderRadius: 16, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.birincil }}
      >
        <FontAwesome5 name="mobile-alt" size={14} color="#FFFFFF" />
        <Text style={{ marginStart: 8, flexShrink: 1, textAlign: 'center', fontSize: 15, fontWeight: '600', color: '#FFFFFF' }}>{sa.olcun}</Text>
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <TouchableOpacity
          testID="duvar-saat-elle"
          onPress={onSaatKipi}
          accessibilityRole="button"
          accessibilityState={{ selected: saatKipi }}
          activeOpacity={0.8}
          style={{ ...ikincilStil, backgroundColor: saatKipi ? renkler.birincil + '20' : renkler.arkaplan, borderColor: saatKipi ? renkler.birincil : renkler.sinir }}
        >
          <FontAwesome5 name="arrows-alt-v" size={13} color={saatKipi ? renkler.birincil : renkler.metinIkincil} />
          <Text style={{ marginStart: 8, flexShrink: 1, textAlign: 'center', fontSize: 14, fontWeight: '600', color: saatKipi ? renkler.birincil : renkler.metin }}>{sa.elle}</Text>
        </TouchableOpacity>
        {taslak.saatAlani ? (
          <TouchableOpacity
            testID="duvar-saat-varsayilan"
            onPress={onVarsayilan}
            accessibilityRole="button"
            activeOpacity={0.8}
            style={{ ...ikincilStil, backgroundColor: renkler.arkaplan, borderColor: renkler.sinir }}
          >
            <FontAwesome5 name="undo" size={12} color={renkler.metinIkincil} />
            <Text style={{ marginStart: 8, flexShrink: 1, textAlign: 'center', fontSize: 14, fontWeight: '600', color: renkler.metin }}>{sa.varsayilan}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {saatKipi ? (
        <View style={{ marginTop: 8 }}>
          <NotSatiri testID="duvar-saat-ipucu" metin={sa.ipucu} ikon="hand-pointer" />
          <KenarSatiri testID="duvar-saat-ust" etiket={sa.ustKenar} deger={alan[0]} onAdim={kenarAdimi(0)} />
          <KenarSatiri testID="duvar-saat-alt" etiket={sa.altKenar} deger={alan[1]} onAdim={kenarAdimi(1)} />
        </View>
      ) : null}
      {sonuc ? (
        <NotSatiri
          testID="duvar-saat-sonuc"
          metin={sonucMetni[sonuc]}
          tip={sonuc === 'tamam' ? 'basari' : sonuc === 'bulunamadi' ? 'bilgi' : 'uyari'}
          style={{ marginTop: 10 }}
        />
      ) : null}
    </View>
  );
};

/** Özel anlar: aç/kapat, önizlenecek an, durum yazısı ve yeri. */
const AnSekmesi: React.FC<{
  taslak: DuvarKagidiAyari;
  secili: DuvarAni;
  onSec: (an: DuvarAni) => void;
  /** Durum yazısının kayıtlı yeri; `null` = ayetin üstünde. */
  konum: number | null;
  onAdim: (yon: 1 | -1) => void;
  onVarsayilan: () => void;
  guncelle: Guncelle;
}> = ({ taslak, secili, onSec, konum, onAdim, onVarsayilan, guncelle }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.gununAyeti;
  const dil = useAktifDil();
  const { acik, durum } = taslak.an;
  // Bu iki an saatle bilinmez, başka bir özelliğe bağlıdır; kapalıysa sahne hiç gelmez, ekran bunu söyler.
  const navigation = useNavigation<NativeStackNavigationProp<AyarlarStackParamList>>();
  const { camiKapali, namazModuKapali, yenile } = useCamideyimOzeti();
  useEffect(() => navigation.addListener('focus', () => void yenile().catch(() => undefined)), [navigation, yenile]);
  const camiGerek = secili === 'camide' && camiKapali === true;
  const modGerek = secili === 'namazda' && namazModuKapali === true;
  return (
    <View>
      <AnahtarSatir ilk testID="duvar-an-acik" baslik={m.an.baslik} deger={acik} onDegistir={(d) => guncelle((t) => ({ ...t, an: { ...t.an, acik: d } }))} />
      {acik ? (
        <>
          {/* Çiplerin üstünde: altta olsaydı ekranın dışında kalırdı. */}
          {camiGerek ? <NotSatiri testID="duvar-an-cami-notu" metin={s.otomasyon.camide} style={{ marginTop: 12 }} /> : null}
          {camiGerek || modGerek ? (
            <TouchableOpacity
              testID="duvar-an-gerekli"
              onPress={() => navigation.navigate(camiGerek ? 'CamideyimAyarlari' : 'NamazModuAyarlari')}
              accessibilityRole="button"
              activeOpacity={0.8}
              style={{ minHeight: 44, marginTop: camiGerek ? 6 : 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}
            >
              <FontAwesome5 name={camiGerek ? 'mosque' : 'moon'} size={13} color={renkler.birincil} />
              <Text style={{ marginStart: 8, fontSize: 14, fontWeight: '600', color: renkler.metin }}>{camiGerek ? m.onay.acin : s.cami.sessiz.namazModunuAcin}</Text>
            </TouchableOpacity>
          ) : null}
          <View style={{ marginTop: 12 }}>
            <Text style={{ marginBottom: 8, fontSize: 14, color: renkler.metinIkincil }}>{s.kaza.defter.onizleyin}</Text>
            <SecenekListesi
              gorunum="cip"
              erisimEtiketi={m.ayar.onizlemeErisim}
              secenekler={DUVAR_ANLARI.map((an) => ({ deger: an, etiket: anDurumYazisi(an, dil) }))}
              secili={secili}
              onSec={onSec}
            />
          </View>
          <AnahtarSatir testID="duvar-an-durum" baslik={m.an.durumYazisi} deger={durum} onDegistir={(d) => guncelle((t) => ({ ...t, an: { ...t.an, durum: d } }))} />
          {durum && konum !== null ? (
            <>
              <KenarSatiri testID="duvar-an-konum" etiket={m.an.durumYazisi} deger={konum} onAdim={onAdim} />
              <TouchableOpacity
                testID="duvar-an-varsayilan"
                onPress={onVarsayilan}
                accessibilityRole="button"
                activeOpacity={0.8}
                style={{ minHeight: 44, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}
              >
                <FontAwesome5 name="undo" size={12} color={renkler.metinIkincil} />
                <Text style={{ marginStart: 8, fontSize: 14, fontWeight: '600', color: renkler.metin }}>{m.duvar.saatAlani.varsayilan}</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </>
      ) : null}
    </View>
  );
};

const SusIkonu: React.FC<{ tur: SusTuru; renk: string }> = ({ tur, renk }) => {
  if (tur === 'yok') return null;
  return (
    <Svg width={30} height={30} viewBox="0 0 30 30">
      {tur === 'mihrap' ? <Path d="M7 30V15a8 8 0 0 1 16 0v15" fill="none" stroke={renk} strokeOpacity={0.8} strokeWidth={1.8} /> : null}
      {tur === 'yildiz' ? (
        <>
          <Rect x={8} y={8} width={14} height={14} fill="none" stroke={renk} strokeOpacity={0.8} strokeWidth={1.6} />
          <Polygon points="15,5.1 24.9,15 15,24.9 5.1,15" fill="none" stroke={renk} strokeOpacity={0.8} strokeWidth={1.6} />
        </>
      ) : null}
      {tur === 'girih' ? (
        <>
          <Path d="M15 3l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="none" stroke={renk} strokeOpacity={0.8} strokeWidth={1.3} />
          <Circle cx={15} cy={15} r={3} fill="none" stroke={renk} strokeOpacity={0.8} strokeWidth={1.1} />
        </>
      ) : null}
    </Svg>
  );
};

const SusSekmesi: React.FC<{ taslak: DuvarKagidiAyari; foto: FotoKaynagi | null; guncelle: Guncelle }> = ({ taslak, foto, guncelle }) => {
  const renkler = useRenkler();
  const s = useMetin();
  const d = s.gununAyeti.duvar;
  const renk = duvarRenkleri(taslak.zemin === 'foto' && !foto ? { ...taslak, zemin: 'gece' } : taslak);
  return (
    <View>
      <View accessibilityRole="radiogroup" accessibilityLabel={d.sekmeler.sus} style={{ flexDirection: 'row', gap: 8 }}>
        {SUSLER.map((tur) => {
          const secili = taslak.sus.tur === tur;
          return (
            <TouchableOpacity
              key={tur}
              testID={`duvar-sus-${tur}`}
              onPress={() => guncelle((t) => ({ ...t, sus: { ...t.sus, tur } }))}
              accessibilityRole="radio"
              accessibilityLabel={d.susler[tur]}
              accessibilityState={{ selected: secili }}
              style={{ flex: 1, alignItems: 'center' }}
            >
              <View
                style={{
                  width: '100%',
                  height: 60,
                  borderRadius: 12,
                  overflow: 'hidden',
                  borderWidth: 2,
                  borderColor: secili ? renkler.birincil : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View style={{ position: 'absolute', left: 0, top: 0 }}>
                  <ZeminKaresi zemin={taslak.zemin} paletRenk={taslak.paletRenk} fotoAyari={taslak.foto} foto={foto} genislik={90} yukseklik={60} kimlik={`sus-${tur}`} />
                </View>
                <SusIkonu tur={tur} renk={renk.metin} />
              </View>
              <Text style={{ fontSize: 12, marginTop: 5, color: secili ? renkler.birincil : renkler.metinIkincil, fontWeight: secili ? '700' : '400' }}>{d.susler[tur]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={{ marginTop: 10 }}>
        <Kaydirici
          testID="duvar-belirginlik"
          etiket={d.belirginlik}
          deger={taslak.sus.belirginlik}
          min={0}
          max={1}
          devreDisi={taslak.sus.tur === 'yok'}
          onDegistir={(belirginlik) => guncelle((t) => ({ ...t, sus: { ...t.sus, belirginlik } }))}
        />
      </View>
    </View>
  );
};

export default DuvarDuzenleyiciSayfasi;
