/**
 * Kaza Defteri Sayfası (Kaza Defteri 2.0 — sekme kökü, kendi başlığını taşır).
 *
 * Sade tasarım Dalga 4: kökte YALNIZ büyük "kalan" kartı, uyarı bantları ve vakit
 * satırları (her satırda tek eylem adı: "Kıldım"; borç ekleme küçük "+"). Seyrek
 * kullanılanlar — günlük hedef, tempo, yeniden hesaplama, hareket geçmişi, kaza
 * ayarları (otomatik ekleme + "her farzla bir kaza"), temizlik — tek "Diğer"
 * menüsünde (`KazaDigerMenusu`). Yalnız SUNUM değişti: thunk'lar ve defter modeli aynı.
 * Sayılar diskteki hareket defterinden TÜRER (slice).
 */

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Modal,
  TextInput,
  StyleSheet,
  Animated,
  KeyboardAvoidingView,
  Platform,
  AccessibilityInfo,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { useHesapSurumu } from '../hooks/useHesapSurumu';
import {
  kazaVerileriniYukle,
  borcEkle,
  kazaTamamla,
  fazlayiSifirla,
  gunlukHedefiGuncelle,
  gizlemeToggle,
} from '../store/kazaSlice';
import { useRenkler } from '../../core/theme';
import { KazaNamazAdi } from '../../core/types/KazaTipleri';
import {
  mekruhVakitKontrolEt,
  tahminiTarihiFormatla,
  motivasyonOnerileriHesapla,
} from '../../domain/services/KazaHesaplayiciServisi';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { useHareketAzalt } from '../hooks/useHareketAzalt';
import { SayiGirisModali } from '../components/common/SayiGirisModali';
import { BildirimModali } from '../components/common/BildirimModali';
import { KazaBekleyenGunlerModal } from '../components/kaza/KazaBekleyenGunlerModal';
import { KazaBant } from '../components/kaza/KazaOrtak';
import { KazaDigerMenusu, type KazaDigerSatiri } from '../components/kaza/KazaDigerMenusu';
import { BolumBasligi } from '../components/ortak/BolumBasligi';
import { gunMetni, saatMetni } from '../components/kaza/kazaMetinleri';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { tekKabulDuasi } from '../../core/samimiyet/kabulDuasi';
import { KAZA_ADLARI } from '../../core/kaza/farzSonrasiKazaOnerisi';
import { bicim, metin, sayili, sayiYaz } from '../../core/dil/aktifDil';
import { gunBasi } from '../../core/koc/aliskanlik';
import { rakamlariNormallestir } from '../../core/dil/rakam';
import { useMetin } from '../hooks/useMetin';
import { KAZA_SABITLERI } from '../../core/constants/UygulamaSabitleri';
import { useFeedback } from '../../core/feedback';
import type { KazaStackParamList } from '../../navigation/kazaEkranlari';
import { EN_KUCUK_OLCEK } from '../components/gezinme/SigdirilanEtiketler';

// ==================== TİPLER ====================

type ModalTipi =
  | { tip: 'borcEkle'; namazAdi: KazaNamazAdi }
  | { tip: 'topluTamamla'; namazAdi: KazaNamazAdi }
  | { tip: 'gunlukHedef' }
  | { tip: 'sihirbaz'; adim: 1 | 2 | 3 }
  | { tip: 'bekleyenGunler' }
  | { tip: 'fazlaSifirla' }
  | { tip: 'diger' };

// ==================== NAMAZ SIRASI & İKON ====================

const NAMAZ_IKONLARI: Record<KazaNamazAdi, string> = {
  Sabah: 'sun',
  'Öğle': 'cloud-sun', // dil-haric: kimlik
  'İkindi': 'cloud', // dil-haric: kimlik
  'Akşam': 'moon', // dil-haric: kimlik
  'Yatsı': 'star', // dil-haric: kimlik
  Vitir: 'star-half-alt',
};


/** '201 kılındı · 30 elle, 12 otomatik eklendi' */
function kaynakOzetiMetni(ozet: { kilinan: number; elle: number; otomatik: number; bildirim: number }): string {
  const m = metin().kaza.defter;
  const eklemeler = [
    ozet.elle ? bicim(m.ozetElle, { n: ozet.elle }) : null,
    ozet.otomatik ? bicim(m.ozetOtomatik, { n: ozet.otomatik }) : null,
    ozet.bildirim ? bicim(m.ozetBildirim, { n: ozet.bildirim }) : null,
  ].filter(Boolean);
  const kilinan = bicim(m.ozetKilindi, { n: sayiYaz(ozet.kilinan) });
  return eklemeler.length > 0 ? bicim(m.ozetEklendi, { kilinan, liste: eklemeler.join(m.listeAyirici) }) : kilinan;
}

function otomatikCipMetni(aktif: boolean, sonTarama: string | null): string {
  const m = metin().kaza.defter;
  if (!aktif) return m.otoKapali;
  return sonTarama ? bicim(m.otoAcikTarama, { saat: saatMetni(sonTarama) }) : m.otoAcik;
}

/** "Diğer"den açılan modal, menü TAMAMEN kapandıktan sonra açılır (iOS iki modalı üst üste sunamaz). */
const MENU_KAPANIS_MS = Platform.OS === 'ios' ? 450 : 250;

function bekleyenGunlerMetni(gunler: readonly string[]): string {
  const m = metin().kaza.defter;
  if (gunler.length === 1) return bicim(m.bekleyenTek, { gun: gunMetni(gunler[0]) });
  return bicim(m.bekleyenAralik, { ilk: gunMetni(gunler[0]), son: gunMetni(gunler[gunler.length - 1]) });
}

// ==================== ANA BİLEŞEN ====================

export const KazaDefteriSayfasi: React.FC = () => {
  const dispatch = useAppDispatch();
  const renkler = useRenkler();
  const navigation = useNavigation<NativeStackNavigationProp<KazaStackParamList>>();
  const metinler = useMetin();
  const sozluk = metinler.kaza;
  const m = sozluk.defter;

  const { kazaDurumu, istatistik } = useAppSelector((s) => s.kaza);
  const bitisGunleri = [istatistik?.tahminiTamamlanmaTarihi, istatistik?.birFazla?.tarih].map((t) => (t ? gunBasi(t) : NaN));
  const erkenGun = Math.round((bitisGunleri[0] - bitisGunleri[1]) / 86_400_000);
  const hesapSurumu = useHesapSurumu();
  // Eski test/mock state'lerinde bu alanlar olmayabilir → güvenli varsayılan.
  const bozukAylar = useAppSelector((s) => s.kaza.bozukAylar) ?? [];
  const eskiKayitBozuk = useAppSelector((s) => s.kaza.eskiKayitBozuk) === true;
  const sonTarama = useAppSelector((s) => s.kaza.sonTarama) ?? null;
  const koordinatlar = useAppSelector((s) => s.konum.koordinatlar);

  // Modal state
  const [aktifModal, setAktifModal] = useState<ModalTipi | null>(null);
  const [modalGirdi, setModalGirdi] = useState('');

  // Alert.alert yerine tema-uyumlu hata bildirimi (tek-butonlu validasyon uyarıları)
  const [hataModali, setHataModali] = useState<{ gorunur: boolean; mesaj: string }>({
    gorunur: false,
    mesaj: '',
  });
  const hataGoster = useCallback((mesaj: string) => {
    setHataModali({ gorunur: true, mesaj });
  }, []);
  const hataKapat = useCallback(() => {
    setHataModali((onceki) => ({ ...onceki, gorunur: false }));
  }, []);

  // Sihirbaz state
  const [sihirbazDogumYili, setSihirbazDogumYili] = useState('');
  const [sihirbazErgenlikYasi, setSihirbazErgenlikYasi] = useState(14);
  const [sihirbazKildigiYuzde, setSihirbazKildigiYuzde] = useState(0);

  // Seçili motivasyon senaryosu
  const [motivasyonIndex, setMotivasyonIndex] = useState(2); // Varsayılan 3/vakit

  // Mekruh vakit
  const [mekruhBilgi, setMekruhBilgi] = useState<{ mekruhMu: boolean; aciklama: string | null }>({
    mekruhMu: false,
    aciklama: null,
  });

  // Animasyon: tamamlama flash
  const flashAnim = useRef(new Animated.Value(1)).current;

  // Donanım geri tuşu: sihirbazda önceki adıma dön, değilse aktif modalı kapat.
  // Bekleyen günler sayfası kendi geri tuşu kancasını taşır.
  const handleModalGeri = useCallback(() => {
    if (aktifModal?.tip === 'sihirbaz' && aktifModal.adim > 1) {
      setAktifModal({ tip: 'sihirbaz', adim: (aktifModal.adim - 1) as 1 | 2 | 3 });
    } else {
      setAktifModal(null);
    }
  }, [aktifModal]);
  // Bekleyen günler ve "Diğer" menüsü kendi geri tuşu kancasını taşır.
  useDonanimGeriTusu(
    aktifModal !== null && aktifModal.tip !== 'bekleyenGunler' && aktifModal.tip !== 'diger',
    handleModalGeri
  );

  // "Diğer" menüsünden bir modala geçiş: menü kapanır, modal kapanış bittikten sonra açılır.
  const menuZamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (menuZamanlayici.current) clearTimeout(menuZamanlayici.current);
  }, []);
  const menudenModalAc = useCallback((sonraki: ModalTipi) => {
    setAktifModal(null);
    if (menuZamanlayici.current) clearTimeout(menuZamanlayici.current);
    menuZamanlayici.current = setTimeout(() => setAktifModal(sonraki), MENU_KAPANIS_MS);
  }, []);

  // ==================== YÜKLEME ====================

  useEffect(() => {
    dispatch(kazaVerileriniYukle());
  }, [dispatch]);

  // Mekruh vakit kontrolü — her dakika güncelle
  useEffect(() => {
    const kontrol = () => {
      if (koordinatlar?.lat && koordinatlar?.lng) {
        const sonuc = mekruhVakitKontrolEt(koordinatlar.lat, koordinatlar.lng);
        setMekruhBilgi({ mekruhMu: sonuc.mekruhMu, aciklama: sonuc.aciklama });
      }
    };
    kontrol();
    const interval = setInterval(kontrol, 60 * 1000);
    return () => clearInterval(interval);
    // Nesne yerine primitive bağımlılık: koordinatlar referansı değişse de (ör. her
    // render yeni nesne) yalnız gerçek lat/lng değişiminde yeniden kur → render döngüsü olmaz.
  }, [koordinatlar?.lat, koordinatlar?.lng, hesapSurumu]);

  // ==================== MOTİVASYON ====================

  const motivasyonOnerileri = useMemo(
    () => (kazaDurumu ? motivasyonOnerileriHesapla(kazaDurumu.toplamKalan) : []),
    // `sozluk`: öneri metinleri etkin dilde yeniden kurulsun.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kazaDurumu?.toplamKalan, sozluk]
  );
  const aktifOneri = motivasyonOnerileri[motivasyonIndex] ?? motivasyonOnerileri[0];

  // ==================== FLASH ANİMASYON ====================

  // "Animasyonları azalt" açıksa sayı yalnız güncellenir (bilgi hareketle verilmez).
  const hareketAzalt = useHareketAzalt();
  const { namazTamamlandiFeedback } = useFeedback();
  const tamamlamaFlash = useCallback(() => {
    if (hareketAzalt) return;
    Animated.sequence([
      Animated.timing(flashAnim, { toValue: 0.3, duration: 80, useNativeDriver: true }),
      Animated.timing(flashAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  }, [flashAnim, hareketAzalt]);

  // ==================== AKSİYONLAR ====================

  const handleTekTikTamamla = useCallback(
    (namazAdi: KazaNamazAdi) => {
      if (!kazaDurumu) return;
      const namaz = kazaDurumu.namazlar.find((n) => n.namazAdi === namazAdi);
      if (!namaz || namaz.kalanBorc <= 0) return;
      dispatch(kazaTamamla({ namazAdi, sayi: 1 }));
      tamamlamaFlash();
      // Samimiyet: kısa onay dokusu + ekran okuyucuya dua. Tek tık art arda basılabildiği için
      // kısa bildirim YOK (Android'de kuyruklanıp dakikalarca sürerdi).
      void namazTamamlandiFeedback();
      AccessibilityInfo.announceForAccessibility?.(bicim(m.kazaDusuldu, { dua: tekKabulDuasi() }));
    },
    [dispatch, kazaDurumu, tamamlamaFlash, namazTamamlandiFeedback, m]
  );

  const handleTopluTamamlaGonder = useCallback(() => {
    const sayi = parseInt(modalGirdi, 10);
    if (!sayi || sayi <= 0) {
      hataGoster(m.gecersizSayi);
      return;
    }
    const modal = aktifModal as { tip: 'topluTamamla'; namazAdi: KazaNamazAdi };
    dispatch(kazaTamamla({ namazAdi: modal.namazAdi, sayi }));
    tamamlamaFlash();
    void namazTamamlandiFeedback();
    kisaBildirimGoster(sayili(m.topluDusuldu, sayi, { dua: tekKabulDuasi() }));
    setAktifModal(null);
    setModalGirdi('');
  }, [dispatch, aktifModal, modalGirdi, tamamlamaFlash, hataGoster, namazTamamlandiFeedback, m]);

  const handleBorcEkleGonder = useCallback(() => {
    const sayi = parseInt(modalGirdi, 10);
    if (!sayi || sayi <= 0) {
      hataGoster(m.gecersizSayi);
      return;
    }
    const modal = aktifModal as { tip: 'borcEkle'; namazAdi: KazaNamazAdi };
    dispatch(borcEkle({ namazAdi: modal.namazAdi, sayi }));
    setAktifModal(null);
    setModalGirdi('');
  }, [dispatch, aktifModal, modalGirdi, hataGoster, m]);

  const handleGunlukHedefGonder = useCallback(() => {
    const hedef = parseInt(modalGirdi, 10);
    if (isNaN(hedef) || hedef < 0) {
      hataGoster(m.gecersizHedef);
      return;
    }
    dispatch(gunlukHedefiGuncelle({ hedef }));
    setAktifModal(null);
    setModalGirdi('');
  }, [dispatch, modalGirdi, hataGoster, m]);

  const handleSihirbazTamamla = useCallback(() => {
    const dogumYili = parseInt(sihirbazDogumYili, 10);
    const bugunYili = new Date().getFullYear();
    if (!dogumYili || dogumYili < 1900 || dogumYili > bugunYili - 5) {
      hataGoster(m.gecersizYil);
      return;
    }
    // Sihirbazın son adımı ÖNİZLEMEDİR: yeni taban yazılmadan önce neyin değişip
    // neyin kaldığı gösterilir (Kaza Defteri 2.0, ekran 4).
    setAktifModal(null);
    setSihirbazDogumYili('');
    navigation.navigate('KazaYenidenHesapla', {
      girdi: {
        dogumTarihi: `${dogumYili}-01-01`,
        ergenlikYasi: sihirbazErgenlikYasi,
        kildigiTahminiYuzdesi: sihirbazKildigiYuzde,
      },
    });
  }, [navigation, sihirbazDogumYili, sihirbazErgenlikYasi, sihirbazKildigiYuzde, hataGoster, m]);

  // ==================== YARDIMCI ====================

  const gunlukIlerlemeYuzdesi =
    kazaDurumu && kazaDurumu.gunlukHedef > 0
      ? Math.min(1, kazaDurumu.gunlukTamamlanan / kazaDurumu.gunlukHedef)
      : 0;

  const toplamIlerlemeYuzdesi =
    kazaDurumu && kazaDurumu.toplamTamamlanan + kazaDurumu.toplamKalan > 0
      ? Math.min(
          1,
          kazaDurumu.toplamTamamlanan /
            (kazaDurumu.toplamTamamlanan + kazaDurumu.toplamKalan)
        )
      : 0;

  const sayiGoster = useCallback(
    (sayi: number) => (kazaDurumu?.toplamGizleMi ? '••••' : sayiYaz(sayi)),
    [kazaDurumu?.toplamGizleMi]
  );

  // ==================== RENDER ====================

  // Yükleniyor ekranı YALNIZ ilk okumada: arka plandaki tazelemeler (ana ekrandaki "Kıldım"
  // önerisi, hareket ayrıntısı, seferîlik, yedek) sayfayı söküp baştan kurmasın, kaydırma
  // en üste sıçramasın, açık modal kapanmasın.
  if (!kazaDurumu) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: renkler.arkaplan }]}>
        <View style={styles.yukleniyorKonteyner}>
          <Text style={[styles.yukleniyorMetin, { color: renkler.metinIkincil }]}>
            {sozluk.yukleniyor}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // "Diğer" menüsü: en sık kullanılan üstte, geri dönüşlü işlem (temizlik) en altta.
  // Sayfa geçişi de menü TAMAMEN kapandıktan sonra (açık modal üstüne itilen ekran iOS'ta
  // modalın arkasında kalabiliyor / geri dönüşte menü yeniden görünüyordu).
  const sayfayaGit = (ad: 'KazaGecmisi' | 'KazaOtomatikAyar' | 'KazaTemizlik') => {
    setAktifModal(null);
    if (menuZamanlayici.current) clearTimeout(menuZamanlayici.current);
    menuZamanlayici.current = setTimeout(() => navigation.navigate(ad), MENU_KAPANIS_MS);
  };
  const digerSatirlari: KazaDigerSatiri[] = [
    {
      anahtar: 'hedef',
      ikon: 'flag',
      baslik: m.gunlukHedef,
      alt: kazaDurumu.gunlukHedef > 0 ? sayili(m.gundeKaza, kazaDurumu.gunlukHedef) : m.belirlenmedi,
      onPress: () => {
        setModalGirdi(kazaDurumu.gunlukHedef > 0 ? String(kazaDurumu.gunlukHedef) : '');
        menudenModalAc({ tip: 'gunlukHedef' });
      },
    },
    {
      anahtar: 'hesapla',
      ikon: 'calculator',
      baslik: kazaDurumu.taban ? m.yenidenHesaplayin : m.kazamiHesaplayin,
      alt: m.hesaplaAlt,
      onPress: () => menudenModalAc({ tip: 'sihirbaz', adim: 1 }),
    },
    { anahtar: 'gecmis', ikon: 'history', baslik: m.hareketGecmisi, onPress: () => sayfayaGit('KazaGecmisi') },
    {
      anahtar: 'ayarlar',
      ikon: 'cog',
      baslik: sozluk.ekranlar.ayarlar,
      alt: kazaDurumu.otomatik ? otomatikCipMetni(kazaDurumu.otomatik.aktif, sonTarama) : undefined,
      onPress: () => sayfayaGit('KazaOtomatikAyar'),
    },
    { anahtar: 'temizlik', ikon: 'broom', baslik: sozluk.kayitlariTemizleyin, tehlikeli: true, onPress: () => sayfayaGit('KazaTemizlik') },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: renkler.arkaplan }]} edges={['top']}>
      {/* BAŞLIK */}
      <View style={[styles.baslik, { backgroundColor: renkler.birincil }]}>
        <View style={styles.baslikIcerik}>
          <FontAwesome5 name="book" size={20} color="#fff" />
          <Text style={styles.baslikMetin} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={EN_KUCUK_OLCEK}>
            {m.baslik}
          </Text>
        </View>
        <View style={styles.baslikSagButonlar}>
          <TouchableOpacity
            onPress={() => dispatch(gizlemeToggle())}
            style={styles.ikonButon}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={kazaDurumu.toplamGizleMi ? m.toplamGoster : m.toplamGizle}
          >
            <FontAwesome5
              name={kazaDurumu.toplamGizleMi ? 'eye-slash' : 'eye'}
              size={18}
              color="#fff"
            />
          </TouchableOpacity>
          <TouchableOpacity
            testID="kaza-diger-dugmesi"
            onPress={() => setAktifModal({ tip: 'diger' })}
            style={styles.ikonButon}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={m.digerErisim}
          >
            <FontAwesome5 name="ellipsis-h" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollIcerik}
        showsVerticalScrollIndicator={false}
      >
        {/* MEKRUH VAKİT UYARISI */}
        {mekruhBilgi.mekruhMu && mekruhBilgi.aciklama && (
          <View style={[styles.mekruhBanner, { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }]}>
            <FontAwesome5 name="exclamation-triangle" size={14} color={renkler.metinIkincil} />
            <Text style={[styles.mekruhMetin, { color: renkler.metinIkincil }]}>
              {mekruhBilgi.aciklama}
            </Text>
          </View>
        )}

        {/* BOZUK KAYIT UYARILARI — sayfa asla sonsuz yüklemede kalmaz */}
        {bozukAylar.length > 0 && (
          <KazaBant
            testID="kaza-bozuk-ay-bandi"
            ikon="exclamation-triangle"
            renk={renkler.dikkat}
            metin={sayili(m.bozukAy, bozukAylar.length)}
          />
        )}
        {eskiKayitBozuk && (
          <KazaBant
            testID="kaza-eski-kayit-bandi"
            ikon="exclamation-triangle"
            renk={renkler.dikkat}
            metin={m.eskiBozuk}
          />
        )}

        {/* TOPLAM KART */}
        <Animated.View
          style={[
            styles.toplamKart,
            { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir },
            { opacity: flashAnim },
          ]}
        >
          <View style={styles.toplamKartUst}>
            <View style={styles.toplamKartSol}>
              <Text style={[styles.toplamEtiket, { color: renkler.metinIkincil }]}>
                {m.toplamKalan}
              </Text>
              <Text style={[styles.toplamSayi, { color: renkler.birincil }]}>
                {sayiGoster(kazaDurumu.toplamKalan)}
              </Text>
            </View>
            <View style={styles.toplamKartSag}>
              <Text style={[styles.tamamlananKucuk, { color: renkler.metinIkincil }]}>
                {m.tamamlanan}
              </Text>
              <Text style={[styles.tamamlananSayi, { color: renkler.basarili || '#4CAF50' }]}>
                {sayiGoster(kazaDurumu.toplamTamamlanan)}
              </Text>
              {toplamIlerlemeYuzdesi > 0 && (
                <Text style={[styles.yuzdeMetin, { color: renkler.metinIkincil }]}>
                  {bicim(m.yuzde, { n: Math.round(toplamIlerlemeYuzdesi * 100) })}
                </Text>
              )}
            </View>
          </View>

          {/* Toplam ilerleme çubuğu */}
          {toplamIlerlemeYuzdesi > 0 && (
            <View style={[styles.progressKonteyner, { backgroundColor: renkler.sinir }]}>
              <View
                style={[
                  styles.progressDolgu,
                  {
                    backgroundColor: renkler.birincil,
                    width: `${toplamIlerlemeYuzdesi * 100}%`,
                  },
                ]}
              />
            </View>
          )}

          {/* Kaynak özeti: kılınan · elle · otomatik · bildirim */}
          {kazaDurumu.ozet && (
            <Text style={[styles.tahminiMetin, styles.kaynakOzeti, { color: renkler.metinIkincil }]}>
              {kaynakOzetiMetni(kazaDurumu.ozet)}
            </Text>
          )}

          {/* Fazla kılınan: AYRI gösterilir, sonradan eklenen borçtan düşülmez */}
          {(kazaDurumu.toplamFazla ?? 0) > 0 && (
            <TouchableOpacity
              onPress={() => setAktifModal({ tip: 'fazlaSifirla' })}
              accessibilityRole="button"
              accessibilityLabel={bicim(m.fazlaErisim, { n: kazaDurumu.toplamFazla ?? 0 })}
              style={[styles.tahminiSatir, styles.fazlaSatir]}
            >
              <FontAwesome5 name="info-circle" size={12} color={renkler.bilgi} />
              <Text style={[styles.tahminiMetin, { color: renkler.metin }]}>
                {bicim(m.fazlaKilinmis, { n: kazaDurumu.toplamFazla ?? 0 })}{' '}
                <Text style={styles.altiCizili}>{m.sifirlayin}</Text>
              </Text>
            </TouchableOpacity>
          )}

          {/* Biteceği gün ve günde bir kaza fazlasının kazandırdığı */}
          {istatistik?.tahminiTamamlanmaTarihi ? (
            <View testID="kaza-bitis" style={[styles.bitisSatiri, { borderTopColor: renkler.sinir }]}>
              <FontAwesome5 name="flag-checkered" size={14} color={renkler.birincil} />
              <Text style={[styles.bitisEtiket, { color: renkler.metin }]}>{m.tempoBitis}</Text>
              <Text style={[styles.bitisTarih, { color: renkler.metin }]}>
                {tahminiTarihiFormatla(istatistik.tahminiTamamlanmaTarihi)}
              </Text>
            </View>
          ) : null}
          {/* Kendi seçtiği başka bir hedef varsa araya girmez. */}
          {istatistik?.birFazla && [0, KAZA_SABITLERI.VARSAYILAN_GUNLUK_HEDEF, istatistik.birFazla.hedef].includes(kazaDurumu.gunlukHedef) ? (
            <View testID="kaza-bir-fazla" style={[styles.bitisSatiri, { borderTopColor: renkler.sinir }]}>
              <FontAwesome5 name="bullseye" size={14} color={renkler.birincil} />
              <View style={styles.bitisEtiket}>
                <Text style={{ fontSize: 14, color: renkler.metin }}>{sayili(m.gundeKaza, istatistik.birFazla.hedef)}</Text>
                <Text style={[styles.bitisTarih, { color: renkler.birincil }]}>{tahminiTarihiFormatla(istatistik.birFazla.tarih)}</Text>
                {erkenGun > 0 && (
                  <Text style={{ fontSize: 13, color: renkler.metinIkincil }}>{bicim(m.erkenBiter, { sure: sayili(metinler.takvim.temizle.gunDeger, erkenGun) })}</Text>
                )}
              </View>
              {kazaDurumu.gunlukHedef !== istatistik.birFazla.hedef && (
                <TouchableOpacity
                  testID="kaza-hedef-ekle"
                  onPress={() => dispatch(gunlukHedefiGuncelle({ hedef: istatistik.birFazla?.hedef ?? 1 }))}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.gunlukHedef}: ${sayili(m.gundeKaza, istatistik.birFazla.hedef)}`}
                  style={[styles.inceleButon, { borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }]}
                >
                  <Text style={[styles.inceleMetin, { color: renkler.metin }]}>{m.hedefYapin}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          {/* Günlük hedef (yalnız belirlenmişse; dokununca düzenlenir) */}
          {kazaDurumu.gunlukHedef > 0 && (
            <TouchableOpacity
              testID="kaza-gunluk-hedef"
              onPress={() => {
                setModalGirdi(String(kazaDurumu.gunlukHedef));
                setAktifModal({ tip: 'gunlukHedef' });
              }}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={bicim(m.bugunHedef, { yapilan: kazaDurumu.gunlukTamamlanan, hedef: kazaDurumu.gunlukHedef })}
              style={styles.gunlukHedefOzet}
            >
              <View style={styles.gunlukHedefSatir}>
                <Text style={[styles.gunlukHedefSayilar, { color: renkler.metin }]}>
                  {bicim(m.bugunHedef, { yapilan: kazaDurumu.gunlukTamamlanan, hedef: kazaDurumu.gunlukHedef })}
                </Text>
                {kazaDurumu.gunlukTamamlanan >= kazaDurumu.gunlukHedef && (
                  <FontAwesome5 name="check-circle" size={14} color={renkler.birincil} solid />
                )}
              </View>
              <View style={[styles.progressKonteyner, { backgroundColor: renkler.sinir }]}>
                <View
                  style={[
                    styles.progressDolgu,
                    {
                      backgroundColor: gunlukIlerlemeYuzdesi >= 1 ? renkler.basarili : renkler.birincil,
                      width: `${gunlukIlerlemeYuzdesi * 100}%`,
                    },
                  ]}
                />
              </View>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* KONTROL BEKLEYEN GÜNLER ("Bana sorun") */}
        {(kazaDurumu.bekleyenGunler?.length ?? 0) > 0 && (
          <View
            testID="kaza-bekleyen-gunler"
            style={[styles.oneriKart, { backgroundColor: renkler.kartArkaplan, borderColor: renkler.dikkat }]}
          >
            <View style={[styles.oneriIkon, { backgroundColor: `${renkler.dikkat}20` }]}>
              <FontAwesome5 name="calendar-check" size={14} color={renkler.dikkat} />
            </View>
            <View style={styles.oneriMetinler}>
              <Text style={[styles.gunlukHedefEtiket, { color: renkler.metin }]}>
                {sayili(sozluk.bekleyenBaslik, kazaDurumu.bekleyenGunler.length)}
              </Text>
              <Text style={[styles.hedefsizMetin, { color: renkler.metinIkincil }]}>
                {bekleyenGunlerMetni(kazaDurumu.bekleyenGunler)}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setAktifModal({ tip: 'bekleyenGunler' })}
              accessibilityRole="button"
              accessibilityLabel={m.inceleErisim}
              style={[styles.inceleButon, { borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }]}
            >
              <Text style={[styles.inceleMetin, { color: renkler.metin }]}>{m.inceleyin}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* NAMAZ KARTLARI */}
        <BolumBasligi metin={m.vakitVakit} ikon="list" style={{ marginTop: 8, marginBottom: 8 }} />

        {kazaDurumu.namazlar.map((namaz) => (
          <View
            key={namaz.namazAdi}
            style={[
              styles.namazKart,
              { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir },
            ]}
          >
            <View style={styles.namazKartSol}>
              <View
                style={[
                  styles.namazIkonKonteyner,
                  { backgroundColor: renkler.birincil + '15' },
                ]}
              >
                <FontAwesome5
                  name={NAMAZ_IKONLARI[namaz.namazAdi]}
                  size={16}
                  color={renkler.birincil}
                />
              </View>
              {/* flex: 1 → ad ve kalan sayısı soldaki alana sığar, sağdaki düğmelerin altına binmez. */}
              <View style={{ flex: 1 }}>
                <Text style={[styles.namazAdi, { color: renkler.metin }]}>
                  {KAZA_ADLARI[namaz.namazAdi]}
                </Text>
                <Text
                  testID={`kaza-kalan-${namaz.namazAdi}`}
                  numberOfLines={2}
                  style={[styles.namazKalanMetin, { color: renkler.metinIkincil }]}
                >
                  {namaz.kalanBorc > 0 ? sayili(m.kaldi, namaz.kalanBorc) : m.borcYok}
                </Text>
              </View>
            </View>

            <View style={styles.namazKartSag}>
              {/* Borç Ekle */}
              <TouchableOpacity
                onPress={() => {
                  setModalGirdi('');
                  setAktifModal({ tip: 'borcEkle', namazAdi: namaz.namazAdi });
                }}
                style={[styles.namazButon, { borderColor: renkler.sinir }]}
                // 32 dp kutu + 6 dp pay = 44 dp dokunma hedefi
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={bicim(m.borcEkleErisim, { ad: KAZA_ADLARI[namaz.namazAdi] })}
              >
                <FontAwesome5 name="plus" size={12} color={renkler.metinIkincil} />
              </TouchableOpacity>

              {/* Tek Tık Tamamla */}
              <TouchableOpacity
                onPress={() => handleTekTikTamamla(namaz.namazAdi)}
                onLongPress={() => {
                  setModalGirdi('');
                  setAktifModal({ tip: 'topluTamamla', namazAdi: namaz.namazAdi });
                }}
                disabled={namaz.kalanBorc <= 0}
                accessibilityRole="button"
                accessibilityLabel={bicim(m.kildimErisim, { ad: KAZA_ADLARI[namaz.namazAdi] })}
                accessibilityHint={m.kildimIpucu}
                style={[
                  styles.namazTamamlaButon,
                  {
                    backgroundColor:
                      namaz.kalanBorc > 0 ? renkler.birincil : renkler.sinir,
                  },
                ]}
              >
                <FontAwesome5
                  name="check"
                  size={12}
                  color={namaz.kalanBorc > 0 ? '#fff' : renkler.metinIkincil}
                />
                <Text
                  style={[
                    styles.namazTamamlaMetin,
                    {
                      color: namaz.kalanBorc > 0 ? '#fff' : renkler.metinIkincil,
                    },
                  ]}
                >
                  {m.kildim}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* ==================== MODALLER ==================== */}

      {/* BORÇ EKLE MODAL */}
      <SayiGirisModali
        gorunur={aktifModal?.tip === 'borcEkle'}
        baslik={bicim(m.ekleBaslik, { ad: aktifModal?.tip === 'borcEkle' ? KAZA_ADLARI[aktifModal.namazAdi] : '' })}
        aciklama={m.ekleAciklama}
        placeholder={bicim(m.ornek, { n: 100 })}
        onayMetni={m.ekleyin}
        deger={modalGirdi}
        onDegisim={setModalGirdi}
        onIptal={() => { setAktifModal(null); setModalGirdi(''); }}
        onOnay={handleBorcEkleGonder}
      />

      {/* TOPLU TAMAMLA MODAL */}
      <SayiGirisModali
        gorunur={aktifModal?.tip === 'topluTamamla'}
        baslik={aktifModal?.tip === 'topluTamamla' ? bicim(m.kildimBaslik, { ad: KAZA_ADLARI[aktifModal.namazAdi] }) : m.kildim}
        aciklama={m.kacKildiniz}
        placeholder={bicim(m.ornek, { n: 5 })}
        onayMetni={m.kildim}
        deger={modalGirdi}
        onDegisim={setModalGirdi}
        onIptal={() => { setAktifModal(null); setModalGirdi(''); }}
        onOnay={handleTopluTamamlaGonder}
      />

      {/* GÜNLÜK HEDEF MODAL */}
      <SayiGirisModali
        gorunur={aktifModal?.tip === 'gunlukHedef'}
        baslik={m.gunlukHedef}
        aciklama={m.hedefAciklama}
        placeholder={bicim(m.ornek, { n: 3 })}
        onayMetni={m.kaydet}
        deger={modalGirdi}
        onDegisim={setModalGirdi}
        onIptal={() => { setAktifModal(null); setModalGirdi(''); }}
        onOnay={handleGunlukHedefGonder}
      />

      {/* SİHİRBAZ MODAL */}
      <Modal
        visible={aktifModal?.tip === 'sihirbaz'}
        transparent
        animationType="slide"
        onRequestClose={() => setAktifModal(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalArkaPlan}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Backdrop: içeriği saran değil, absoluteFill ile kardeş → scroll/etkileşim bozulmaz */}
          <TouchableWithoutFeedback
            onPress={() => setAktifModal(null)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.sihirbazKonteyner, { backgroundColor: renkler.kartArkaplan }]}>
            <View style={styles.sihirbazBaslikSatir}>
              <FontAwesome5 name="magic" size={18} color={renkler.birincil} />
              <Text style={[styles.modalBaslik, { color: renkler.metin, marginLeft: 8 }]}>
                {m.kazamiHesaplayin}
              </Text>
            </View>

            <Text style={[styles.sihirbazAdimMetin, { color: renkler.metinIkincil }]}>
              {aktifModal?.tip === 'sihirbaz' ? bicim(m.adim, { n: aktifModal.adim }) : ''}
            </Text>

            {/* ADIM 1: Doğum Yılı */}
            {aktifModal?.tip === 'sihirbaz' && aktifModal.adim === 1 && (
              <>
                <Text style={[styles.sihirbazSoru, { color: renkler.metin }]}>
                  {m.dogumYili}
                </Text>
                <TextInput
                  style={[
                    styles.modalInput,
                    { borderColor: renkler.sinir, color: renkler.metin, backgroundColor: renkler.arkaplan },
                  ]}
                  keyboardType="number-pad"
                  placeholder={bicim(m.ornek, { n: 1995 })}
                  placeholderTextColor={renkler.metinIkincil}
                  value={sihirbazDogumYili}
                  onChangeText={(t) => setSihirbazDogumYili(rakamlariNormallestir(t))}
                  autoFocus
                  maxLength={4}
                />
                <View style={styles.modalButonlar}>
                  <TouchableOpacity
                    onPress={() => setAktifModal(null)}
                    style={[styles.modalIptalButon, { borderColor: renkler.sinir }]}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.modalIptalMetin, { color: renkler.metinIkincil }]}>{m.iptal}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      const yil = parseInt(sihirbazDogumYili, 10);
                      if (!yil || yil < 1900 || yil > new Date().getFullYear() - 5) {
                        hataGoster(m.gecersizYil);
                        return;
                      }
                      setAktifModal({ tip: 'sihirbaz', adim: 2 });
                    }}
                    style={[styles.modalOnayButon, { backgroundColor: renkler.birincil }]}
                    accessibilityRole="button"
                    accessibilityLabel={m.ileri}
                  >
                    <Text style={styles.modalOnayMetin}>{m.ileri}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* ADIM 2: Ergenlik Yaşı */}
            {aktifModal?.tip === 'sihirbaz' && aktifModal.adim === 2 && (
              <>
                <Text style={[styles.sihirbazSoru, { color: renkler.metin }]}>
                  {m.ergenlik}
                </Text>
                <Text style={[styles.sihirbazAciklama, { color: renkler.metinIkincil }]}>
                  {m.ergenlikAlt}
                </Text>
                <View style={styles.ergenlikButonlar}>
                  {[12, 13, 14, 15, 16].map((yas) => (
                    <TouchableOpacity
                      key={yas}
                      onPress={() => setSihirbazErgenlikYasi(yas)}
                      accessibilityRole="button"
                      accessibilityLabel={bicim(m.yas, { n: yas })}
                      accessibilityState={{ selected: sihirbazErgenlikYasi === yas }}
                      style={[
                        styles.ergenlikButon,
                        {
                          backgroundColor:
                            sihirbazErgenlikYasi === yas ? renkler.birincil : renkler.arkaplan,
                          borderColor: renkler.birincil,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.ergenlikButonMetin,
                          { color: sihirbazErgenlikYasi === yas ? '#fff' : renkler.birincil },
                        ]}
                      >
                        {yas}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={styles.modalButonlar}>
                  <TouchableOpacity
                    onPress={() => setAktifModal({ tip: 'sihirbaz', adim: 1 })}
                    style={[styles.modalIptalButon, { borderColor: renkler.sinir }]}
                    accessibilityRole="button"
                    accessibilityLabel={m.geri}
                  >
                    <Text style={[styles.modalIptalMetin, { color: renkler.metinIkincil }]}>{m.geri}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setAktifModal({ tip: 'sihirbaz', adim: 3 })}
                    style={[styles.modalOnayButon, { backgroundColor: renkler.birincil }]}
                    accessibilityRole="button"
                    accessibilityLabel={m.ileri}
                  >
                    <Text style={styles.modalOnayMetin}>{m.ileri}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* ADIM 3: Kılınan Tahmini Yüzde */}
            {aktifModal?.tip === 'sihirbaz' && aktifModal.adim === 3 && (
              <>
                <Text style={[styles.sihirbazSoru, { color: renkler.metin }]}>
                  {m.yuzdeSoru}
                </Text>
                <View style={styles.yuzdeButonlar}>
                  {[0, 10, 25, 50, 75, 90].map((yuzde) => (
                    <TouchableOpacity
                      key={yuzde}
                      onPress={() => setSihirbazKildigiYuzde(yuzde)}
                      accessibilityRole="button"
                      accessibilityLabel={bicim(m.yuzdeErisim, { n: yuzde })}
                      accessibilityState={{ selected: sihirbazKildigiYuzde === yuzde }}
                      style={[
                        styles.yuzdeButon,
                        {
                          backgroundColor:
                            sihirbazKildigiYuzde === yuzde ? renkler.birincil : renkler.arkaplan,
                          borderColor: renkler.birincil,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.yuzdeButonMetin,
                          {
                            color:
                              sihirbazKildigiYuzde === yuzde ? '#fff' : renkler.birincil,
                          },
                        ]}
                      >
                        {bicim(m.yuzde, { n: yuzde })}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={[styles.sihirbazNot, { color: renkler.metinIkincil }]}>
                  {m.sihirbazNot}
                </Text>
                <View style={styles.modalButonlar}>
                  <TouchableOpacity
                    onPress={() => setAktifModal({ tip: 'sihirbaz', adim: 2 })}
                    style={[styles.modalIptalButon, { borderColor: renkler.sinir }]}
                    accessibilityRole="button"
                    accessibilityLabel={m.geri}
                  >
                    <Text style={[styles.modalIptalMetin, { color: renkler.metinIkincil }]}>{m.geri}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSihirbazTamamla}
                    style={[styles.modalOnayButon, { backgroundColor: renkler.birincil }]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.modalOnayMetin}>{m.onizleyin}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* DİĞER MENÜSÜ — seyrek kullanılan her şey tek yerde */}
      <KazaDigerMenusu
        gorunur={aktifModal?.tip === 'diger'}
        onKapat={() => setAktifModal(null)}
        ust={
          kazaDurumu.toplamKalan > 0 && motivasyonOnerileri.length > 0 ? (
            <View testID="kaza-tempo" style={[styles.motivasyonKart, { backgroundColor: renkler.arkaplan, borderColor: renkler.sinir }]}>
              <BolumBasligi metin={m.tempo} ikon="bullseye" />
              {istatistik?.tahminiTamamlanmaTarihi ? (
                <Text style={[styles.motivasyonAciklama, { color: renkler.metin }]}>
                  {m.tempoBitis}{' '}
                  <Text style={{ fontWeight: '700' }}>{tahminiTarihiFormatla(istatistik.tahminiTamamlanmaTarihi)}</Text>
                </Text>
              ) : null}
              {aktifOneri && (
                <Text style={[styles.motivasyonAciklama, { color: renkler.metin }]}>{aktifOneri.aciklama}</Text>
              )}
              <View style={styles.senaryoButonlar}>
                {motivasyonOnerileri.map((oneri, index) => (
                  <TouchableOpacity
                    key={oneri.kazaAdediPerVakit}
                    onPress={() => setMotivasyonIndex(index)}
                    accessibilityRole="button"
                    accessibilityLabel={bicim(m.vakitBasinaErisim, { n: oneri.kazaAdediPerVakit })}
                    accessibilityState={{ selected: motivasyonIndex === index }}
                    style={[
                      styles.senaryoButon,
                      {
                        backgroundColor: motivasyonIndex === index ? renkler.birincil : renkler.kartArkaplan,
                        borderColor: renkler.birincil,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.senaryoButonMetin,
                        { color: motivasyonIndex === index ? renkler.birincilMetin : renkler.metin },
                      ]}
                    >
                      {bicim(m.vakitBasina, { n: oneri.kazaAdediPerVakit })}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null
        }
        satirlar={digerSatirlari}
      />

      {/* KONTROL BEKLEYEN GÜNLER */}
      <KazaBekleyenGunlerModal
        gorunur={aktifModal?.tip === 'bekleyenGunler'}
        gunler={kazaDurumu.bekleyenGunler ?? []}
        onKapat={() => setAktifModal(null)}
      />

      {/* FAZLA KILINANI SIFIRLA — kalan DEĞİŞMEZ, yalnız fazla göstergesi */}
      <BildirimModali
        gorunur={aktifModal?.tip === 'fazlaSifirla'}
        tip="bilgi"
        baslik={m.fazlaBaslik}
        mesaj={bicim(m.fazlaMesaj, { n: kazaDurumu.toplamFazla ?? 0 })}
        birincilEtiket={m.sifirlayin}
        birincilIkon="eraser"
        onBirincil={() => {
          dispatch(fazlayiSifirla());
          setAktifModal(null);
        }}
        kapatEtiketi={metinler.ortak.vazgecin}
        onKapat={() => setAktifModal(null)}
      />

      {/* Hata bildirimi — Alert.alert yerine tema-uyumlu modal */}
      <BildirimModali
        gorunur={hataModali.gorunur}
        tip="hata"
        baslik={m.gecersizGiris}
        mesaj={hataModali.mesaj}
        birincilEtiket={m.tamam}
        birincilIkon="check"
        onBirincil={hataKapat}
        onKapat={hataKapat}
      />
    </SafeAreaView>
  );
};

// ==================== STİLLER ====================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  yukleniyorKonteyner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yukleniyorMetin: {
    fontSize: 16,
  },

  // BAŞLIK
  baslik: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  // Uzun dilde (Makedonca) başlık sağdaki düğmeleri ekran dışına itmez: kalan genişliğe sığar, küçülür.
  baslikIcerik: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 12,
  },
  baslikMetin: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  baslikSagButonlar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  ikonButon: {
    padding: 4,
  },

  // SCROLL
  scrollIcerik: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },

  // MEKRUH BANNER
  mekruhBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  mekruhMetin: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },

  // TOPLAM KART
  toplamKart: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  toplamKartUst: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  toplamEtiket: {
    fontSize: 13,
    marginBottom: 4,
  },
  toplamSayi: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
  },
  // Uzun dilde (Yunanca) sol etiket sağdaki "Tamamlanan"a binmez; alt satıra sarılır.
  toplamKartSol: {
    flex: 1,
    marginRight: 12,
  },
  toplamKartSag: {
    alignItems: 'flex-end',
  },
  tamamlananKucuk: {
    fontSize: 12,
    marginBottom: 2,
  },
  tamamlananSayi: {
    fontSize: 24,
    fontWeight: '700',
  },
  yuzdeMetin: {
    fontSize: 12,
    marginTop: 2,
  },
  bitisSatiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bitisEtiket: { flex: 1, fontSize: 14 },
  bitisTarih: { fontSize: 15, fontWeight: '700' },
  tahminiSatir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  tahminiMetin: {
    fontSize: 13,
  },

  // PROGRESS BAR
  progressKonteyner: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressDolgu: {
    height: '100%',
    borderRadius: 3,
  },

  // MOTİVASYON
  motivasyonKart: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 12,
  },
  motivasyonBaslik: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  motivasyonBaslikMetin: {
    fontSize: 13,
    fontWeight: '700',
  },
  motivasyonAciklama: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
    marginBottom: 12,
  },
  senaryoButonlar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  senaryoButon: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  senaryoButonMetin: {
    fontSize: 13,
    fontWeight: '600',
  },

  // GÜNLÜK HEDEF
  gunlukHedefKart: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  gunlukHedefOzet: {
    marginTop: 12,
  },
  gunlukHedefUst: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  gunlukHedefEtiket: {
    fontSize: 15,
    fontWeight: '700',
  },
  gunlukHedefSatir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  gunlukHedefSayilar: {
    fontSize: 14,
  },
  hedefTamamBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  hedefTamamMetin: {
    fontSize: 12,
    fontWeight: '600',
  },
  hedefsizMetin: {
    fontSize: 13,
    lineHeight: 18,
  },

  // KAZA ÖNERİSİ
  oneriKart: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  oneriIkon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  oneriMetinler: {
    flex: 1,
    gap: 4,
  },

  // NAMAZ KARTLARI
  namazKartlarBaslik: {
    marginBottom: 8,
    marginTop: 4,
  },
  bolumBasligi: {
    fontSize: 15,
    fontWeight: '700',
  },
  namazKart: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
  },
  namazKartSol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  namazIkonKonteyner: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  namazAdi: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  namazKalanMetin: {
    fontSize: 12,
  },
  namazKartSag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  namazButon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  namazTamamlaButon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  namazTamamlaMetin: {
    fontSize: 13,
    fontWeight: '600',
  },

  // SİHİRBAZ BUTONU
  sihirbazButon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 8,
  },
  kaynakOzeti: {
    marginTop: 8,
  },
  fazlaSatir: {
    minHeight: 44,
  },
  altiCizili: {
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  otoCip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    minHeight: 52,
    gap: 12,
  },
  otoCipMetin: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  inceleButon: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inceleMetin: {
    fontSize: 14,
    fontWeight: '700',
  },
  sihirbazButonMetin: {
    fontSize: 15,
    fontWeight: '600',
  },

  // MODALLER — ORTAK
  modalArkaPlan: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalKonteyner: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  modalBaslik: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalAciklama: {
    fontSize: 14,
    marginBottom: 16,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 18,
    marginBottom: 16,
    textAlign: 'center',
    fontWeight: '600',
  },
  modalButonlar: {
    flexDirection: 'row',
    gap: 12,
  },
  modalIptalButon: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  modalIptalMetin: {
    fontSize: 15,
    fontWeight: '600',
  },
  modalOnayButon: {
    flex: 1,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  modalOnayMetin: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },

  // SİHİRBAZ MODAL
  sihirbazKonteyner: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  sihirbazBaslikSatir: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  sihirbazAdimMetin: {
    fontSize: 13,
    marginBottom: 16,
  },
  sihirbazSoru: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    lineHeight: 22,
  },
  sihirbazAciklama: {
    fontSize: 13,
    marginBottom: 16,
  },
  sihirbazNot: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
  },
  ergenlikButonlar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  ergenlikButon: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  ergenlikButonMetin: {
    fontSize: 16,
    fontWeight: '700',
  },
  yuzdeButonlar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  yuzdeButon: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  yuzdeButonMetin: {
    fontSize: 15,
    fontWeight: '700',
  },
});
