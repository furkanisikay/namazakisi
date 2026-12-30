/**
 * Namaz Akisi - React Native
 * Ana uygulama giris noktasi
 * Tema ve Feedback destekli
 */

import React, { useEffect, useState } from 'react';
import { StatusBar, View, ActivityIndicator, StyleSheet, Text, AppState, AppStateStatus, Platform, DeviceEventEmitter } from 'react-native';
import { WearSenkronServisi } from './src/domain/services/WearSenkronServisi';
import { TvSenkronServisi } from './src/domain/services/TvSenkronServisi';
import { CihazEsServisi } from './src/domain/services/CihazEsServisi';
import { KildimKuyruguServisi, KILDIM_KUYRUGU_OLAYI } from './src/domain/services/KildimKuyruguServisi';
import { CamideyimServisi } from './src/domain/services/CamideyimServisi';
import { camiOlayiniDinle } from './modules/expo-cami-geofence/src';
import { siriDegisikliginiDinle } from './modules/expo-siri-kisayollari/src';
import { alarmDegisikliginiDinle } from './modules/expo-muhafiz-alarmkit/src';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import notifee, { EventType } from '@notifee/react-native';
import { Provider } from 'react-redux';
import { store } from './src/presentation/store/store';
import { AppNavigator } from './src/navigation/AppNavigator';
import ErrorBoundary from './src/presentation/components/common/ErrorBoundary';
import { TemaProvider, useTema, useRenkler } from './src/core/theme';
import { FeedbackProvider } from './src/core/feedback';
import { ArkaplanMuhafizServisi } from './src/domain/services/ArkaplanMuhafizServisi';
import { BildirimServisi } from './src/domain/services/BildirimServisi';
import { VakitSayacBildirimServisi } from './src/domain/services/VakitSayacBildirimServisi';
import { IftarSayacBildirimServisi } from './src/domain/services/IftarSayacBildirimServisi';
import { SahurSayacBildirimServisi } from './src/domain/services/SahurSayacBildirimServisi';
import { SeriSayacBildirimServisi } from './src/domain/services/SeriSayacBildirimServisi';
import { seriSayacAyarlariniHazirla } from './src/domain/services/SeriSayacHazirlayici';
import { kocDinleyicisiniBaslat } from './src/domain/services/KocOneriServisi';
import { gunSonuDinleyicisiniBaslat, gunSonuHatirlatmalariniGuncelle } from './src/domain/services/GunSonuHatirlaticiServisi';
import { VakitBildirimYoneticiServisi } from './src/domain/services/VakitBildirimYoneticiServisi';
import { CumaHatirlatmaServisi } from './src/domain/services/CumaHatirlatmaServisi';
import { hutbeyiTazele } from './src/domain/services/HutbeServisi';
import { OrucHatirlatmaServisi } from './src/domain/services/OrucHatirlatmaServisi';
import { orucAyarlariniYukle } from './src/presentation/store/orucSlice';
import { cumaHatirlatmaAyarlariniYukle } from './src/presentation/store/cumaHatirlatmaSlice';
import { yatisHatirlatmaAyarlariniYukle } from './src/presentation/store/yatisHatirlatmaSlice';
import { YatisHatirlatmaServisi } from './src/domain/services/YatisHatirlatmaServisi';
import { kazaVerileriniYukle } from './src/presentation/store/kazaSlice';
import * as KazaDefteriServisi from './src/domain/services/KazaDefteriServisi';
import { CamiyeGitHatirlatmaServisi } from './src/domain/services/CamiyeGitHatirlatmaServisi';
import { camiyeGitAyarlariniYukle } from './src/presentation/store/camiyeGitSlice';
import { TakvimCakismaServisi } from './src/domain/services/TakvimCakismaServisi';
import { nafileAyarlariniYukle } from './src/presentation/store/nafileSlice';
import { hatirlatmaRizalariniYukle } from './src/presentation/store/hatirlatmaRizaSlice';
import { NafileHatirlatmaServisi } from './src/domain/services/NafileHatirlatmaServisi';
import { NamazVaktiHesaplayiciServisi } from './src/domain/services/NamazVaktiHesaplayiciServisi';
import { baglamHazir } from './src/domain/services/baglamHazir';
import { hesapAyariniYukle } from './src/presentation/store/hesapSlice';
import { diliKaydet, diliYukle } from './src/presentation/store/dilSlice';
import { DilServisi } from './src/domain/services/DilServisi';
import { YonServisi } from './src/domain/services/YonServisi';
import { YonDegisimiModali } from './src/presentation/components/dil/YonDegisimiModali';
import { muhafizAyarlariniYukle } from './src/presentation/store/muhafizSlice';
import { vakitSayacAyarlariniYukle } from './src/presentation/store/vakitSayacSlice';
import { sayacBaslangicEsikleriHesapla, muhafizUyarilanVakitleriBul } from './src/core/utils/vakitSayacYardimcisi';
import { muhafizMatrisiniCoz } from './src/core/muhafiz/motorAdaptoru';
import { iftarSayacAyarlariniYukle } from './src/presentation/store/iftarSayacSlice';
import { sahurSayacAyarlariniYukle } from './src/presentation/store/sahurSayacSlice';
import { konumAyarlariniYukle, konumAyarlariniGuncelle } from './src/presentation/store/konumSlice';
import { namazlariYukle } from './src/presentation/store/namazSlice';
import { KonumTakipServisi } from './src/domain/services/KonumTakipServisi';
import { onPlandaKonumuTazele } from './src/domain/services/KonumYenilemeServisi';
import { guncellemeKontrolEt, indirmeTamamlandiIsaretle } from './src/presentation/store/guncellemeSlice';
import { PlayStoreModulu } from './src/domain/services/PlayStoreGuncellemeModulu';
import { WidgetServisi } from './src/domain/services/WidgetServisi';
import { GununAyetiServisi } from './src/domain/services/GununAyetiServisi';
import { CanliSayacPlanlayici } from './src/domain/services/CanliSayacPlanlayici';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from './src/core/constants/UygulamaSabitleri';
import { Logger } from './src/core/utils/Logger';
import { TaniBildirModali } from './src/presentation/components/Tani/TaniBildirModali';
import { KisaBildirimKatmani } from './src/presentation/components/common/KisaBildirim';
import { GeriAlBandiKatmani } from './src/presentation/components/ortak/GeriAlBandi';
import { EsitlemeTetikleyici } from './src/presentation/components/esitleme/EsitlemeTetikleyici';
import { etkilesimSonrasi } from './src/presentation/components/ortak/etkilesimSonrasi';
import { hatirlatmaAyariniYukle } from './src/presentation/store/taniSlice';
import { nowBarDegistiUygula } from './src/domain/services/NowBarDegisikligiServisi';
import { metinKapisiniKur, NastalikYukleyici, NkoYukleyici } from './src/presentation/components/metin/MetinKapisi';
import { useAktifDil } from './src/presentation/hooks/useMetin';
import { iceAktarilanSesler } from './modules/expo-muhafiz-anons/src';
import { eklenmisSesleriAyarla } from './src/core/muhafiz/sesKimligi';

// Metin kapısı (rakam sistemi + Urduca Nestalik): RN `Text`'in çizim katmanı, ilk çizimden önce.
metinKapisiniKur();

// Bildirim aksiyonu callback'ini ayarla (domain → presentation koprusu)
// Kullanici bildirimden "Kildim" yaptiginda Redux store'u gunceller
try {
  BildirimServisi.getInstance().setOnKildimCallback((tarih, _namazAdi) => {
    try {
      const state = store.getState();
      // Sadece kullanici su an ayni tarihi goruntuluyorsa UI'yi guncelle
      // Farkli bir tarih goruntuluyorsa gereksiz veri yukleme ve tarih atlama riski onlenir
      if (state.namaz.mevcutTarih === tarih) {
        store.dispatch(namazlariYukle({ tarih }));
      }
      // NOT: arka planda SESSIZ reconcile YOK. Sessiz reconcile seviyeyi gizlice bumpler ve
      // foreground "seviye atladin" kutlamasini yutardi. Puan/seri foreground'da (AnaSayfa
      // useEffect: seriKontrolet -> reconcile) hesaplanir; veri kayittan TUREV oldugu icin
      // arka plan isaretleri foreground'da dogru sayilir (bug #2 hala kapali, kayip yok).
    } catch {
      // Callback icindeki hatayi sessizce yut
    }
  });
  // Gün sonu muhasebesindeki "Kazaya ekle" (issue #290) kaza defterini diskte
  // günceller; açık bir kaza ekranı varsa store tazelensin.
  BildirimServisi.getInstance().setOnKazaEklendiCallback(() => {
    if (store.getState().kaza.kazaDurumu) store.dispatch(kazaVerileriniYukle());
  });
} catch {
  // BildirimServisi başlatılamazsa uygulama çalışmaya devam etsin
}

/**
 * Yukleme ekrani
 */
const YuklemeEkrani: React.FC = () => {
  const renkler = useRenkler();

  return (
    <View style={[styles.yuklemeContainer, { backgroundColor: renkler.arkaplan }]}>
      <Text style={styles.yuklemeIkon}>🕌</Text>
      <ActivityIndicator size="large" color={renkler.birincil} />
      <Text style={[styles.yuklemeMetin, { color: renkler.metinIkincil }]}>
        Yukleniyor...
      </Text>
    </View>
  );
};

/** Yeniden başlatma isteği bu sürede sonuçlanmazsa açılış sürer (yükleme ekranında takılı kalma yok). */
const YON_YENIDEN_BASLATMA_ZAMAN_ASIMI_MS = 4000;

/**
 * Yazı yönü kapısı — İLK ÇİZİMDEN ÖNCE: dil yüklenince etkin dilin yönü native'e yazılır;
 * çizilen yön farklıysa (cihaz dili Arapça telefonda Türkçe arayüz, yedekten gelen dil…)
 * kullanıcı henüz bir şey görmeden sessizce yeniden başlatılır. Deneme sayacı diskte, en
 * fazla 2 (`YonServisi.acilistaDenetle`); açılış zinciri (AppIcerik) ancak kapı açılınca başlar.
 */
const YonKapisi: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hazir, setHazir] = useState(false);
  useEffect(() => {
    let iptal = false;
    let zamanAsimi: ReturnType<typeof setTimeout> | null = null;
    const ac = () => {
      if (!iptal) setHazir(true);
    };
    (async () => {
      try {
        await DilServisi.hazir();
        // Yalnız uyuşmazlıkta Logger'ı bekle (tükenen denemenin uyarısı tanı kaydına düşsün;
        // initialize tekildir). Olağan açılışta ilk çizim log okumasını beklemez (D-07).
        YonServisi.uygula();
        if (YonServisi.bekliyorMu()) await Logger.initialize().catch(() => undefined);
        if ((await YonServisi.acilistaDenetle()) === 'yenidenBaslatiliyor') {
          zamanAsimi = setTimeout(ac, YON_YENIDEN_BASLATMA_ZAMAN_ASIMI_MS);
          return;
        }
      } catch (e) {
        Logger.warn('App', 'Yazı yönü denetlenemedi', e);
      }
      ac();
    })();
    return () => {
      iptal = true;
      if (zamanAsimi) clearTimeout(zamanAsimi);
    };
  }, []);
  if (!hazir) return <YuklemeEkrani />;
  return <>{children}</>;
};

/**
 * Konum takibini yeniden baslat ve Redux state'ini senkronize et
 * Uygulama basladiginda ve on plana geldiginde cagrilir
 */
// iPhone yedeği: "Her zaman" izni yoksa şehir değişimi açılışta ve öne gelişte yakalanır (#249).
const iosKonumunuTazele = async () => {
  if (Platform.OS !== 'ios') return;
  try {
    if (await onPlandaKonumuTazele()) await store.dispatch(konumAyarlariniYukle());
  } catch (e) {
    Logger.warn('App', 'iOS konum tazeleme hatasi', e);
  }
};

const konumTakibiniSenkronizeEt = async () => {
  try {
    const konumState = store.getState().konum;

    // Sadece GPS modunda ve akilli takip aktifse
    if (konumState.konumModu !== 'oto' || !konumState.akilliTakipAktif) {
      return;
    }

    const servis = KonumTakipServisi.getInstance();

    // Arka plandan guncellenmis konum verisini Redux'a senkronize et
    const sonKonum = await servis.sonKonumBilgisiniGetir();
    if (sonKonum && sonKonum.sonGpsGuncellemesi) {
      // Sadece arka planda daha yeni bir guncelleme varsa Redux'i guncelle
      if (sonKonum.sonGpsGuncellemesi !== konumState.sonGpsGuncellemesi) {
        store.dispatch(konumAyarlariniGuncelle({
          koordinatlar: sonKonum.koordinatlar,
          gpsAdres: sonKonum.gpsAdres,
          sonGpsGuncellemesi: sonKonum.sonGpsGuncellemesi,
        }));
        Logger.info('App', 'Konum state arka plan verisinden senkronize edildi');
      }
    }

    // Konum takibini yeniden baslat (OS tarafindan durdurulan gorevi canlandir)
    await servis.yenidenBaslat();
  } catch (error) {
    Logger.error('App', 'Konum takip senkronizasyon hatasi', error);
  }
};

/**
 * Arka plan muhafiz bildirimlerini planla
 * Bu fonksiyon uygulama basladiginda ve on plana geldiginde cagrilir
 * Mutex guard: Eşzamanlı çalışmayı önler. Timeout guard: Asili kalan async
 * operasyonlar (orn. izin dialogu) mutex'i sonsuza kilitlememesi icin 30s'de sifirlar.
 */
let planlamaDevamEdiyor = false;
/**
 * Telefon ayarlarındaki uygulamaya özel dil değiştiyse uygulama içi seçimle AYNI yoldan uygular
 * (`diliKaydet`: planlar yeni dilde, yazı yönü değişirse yeniden başlatma). Asla fırlatmaz.
 */
let sistemDiliEsitleniyor: Promise<unknown> | null = null;
const sistemDiliniEsitle = (): void => {
  // Ön plana gelişte iki yoldan (doğrudan + planlama) çağrılır: tek uçuş, yoksa ikisi de eski izi
  // okuyup aynı dili iki kez `diliKaydet` ederdi.
  if (sistemDiliEsitleniyor) return;
  sistemDiliEsitleniyor = DilServisi.sistemDiliDegisimi()
    .then((hedef) => (hedef ? store.dispatch(diliKaydet(hedef)) : undefined))
    .catch(() => {})
    .finally(() => {
      sistemDiliEsitleniyor = null;
    });
};

const PLANLAMA_TIMEOUT_MS = 30_000;

const arkaplanMuhafiziBildirimleriniPlanla = async () => {
  if (planlamaDevamEdiyor) {
    return;
  }
  planlamaDevamEdiyor = true;

  const timeoutId = setTimeout(() => {
    if (planlamaDevamEdiyor) {
      Logger.warn('App', 'Bildirim planlama zaman asimina ugradi, mutex serbest birakiliyor');
      planlamaDevamEdiyor = false;
    }
  }, PLANLAMA_TIMEOUT_MS);

  try {
    // Kurulum bayragi konumdan BAGIMSIZ: okumayi konumla paralel baslat (denetim D-07; eskiden
    // konum yuklemesinin ardindan seri bekleniyordu). Hata davranisi ayni: asagidaki `await`
    // reddi yeniden firlatir; bu bos `catch` yalniz konum adimi once patlarsa "islenmemis
    // red" uyarisini onler.
    const kurulumOkumasi = AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.ILK_KURULUM_TAMAMLANDI);
    kurulumOkumasi.catch(() => undefined);

    // 0. Hesap ayarı (yöntem/ikindi) ve arayüz dili vakit/metin üreten her şeyden ÖNCE.
    await baglamHazir();
    store.dispatch(hesapAyariniYukle());
    store.dispatch(diliYukle());

    // 1. Konum en basta yuklenmeli (muhafiz, vakit sayaci ve iftar sayaci konuma bagimli)
    await store.dispatch(konumAyarlariniYukle()).unwrap();
    const konumState = store.getState().konum;

    // Telefon ayarlarındaki uygulama dili değiştiyse (Android 13+, iOS) bir kez benimsenir; konumdan
    // SONRA: `diliKaydet` planları konumla yeni dilde yeniden kurar.
    sistemDiliniEsitle();

    // Namaz hesaplayiciyi yapilandir (senkron, konum hazir olduktan sonra)
    if (konumState.koordinatlar.lat !== 0 && konumState.koordinatlar.lng !== 0) {
      NamazVaktiHesaplayiciServisi.getInstance().yapilandir({
        latitude: konumState.koordinatlar.lat,
        longitude: konumState.koordinatlar.lng,
      });
      // Widget verilerini güncelle (fire-and-forget, kritik değil)
      WidgetServisi.getInstance().vakitleriyaz(konumState.koordinatlar).catch(() => {});
      // Günün ayeti (widget + duvar kâğıdı): imsak sınırı konuma bağlı → `KonumDegisikligiServisi`
      // listesinde de var (ikiz liste).
      GununAyetiServisi.getInstance().yaz(konumState.koordinatlar).catch(() => {});
      // Wear OS saati (issue #269): 8 günlük vakit + kılınmışlık. Konuma bağlı
      // tüketicidir → `KonumDegisikligiServisi` listesinde de var (ikiz liste).
      WearSenkronServisi.getInstance().gonder().catch(() => {});
      // Eşleşik TV'ler (cihaz ağı): konum + kılınmışlık. Konuma bağlı → `KonumDegisikligiServisi`
      // listesinde de var (ikiz liste).
      TvSenkronServisi.getInstance().gonder().catch(() => {});
      // Camideyim + Namaz modu (#297/#277): vakit kapısı, mod planı, izlenen camiler.
      // Konuma bağlı tüketici → `KonumDegisikligiServisi` listesinde de var (ikiz liste).
      CamideyimServisi.getInstance().konumaBagliTazele(konumState.koordinatlar).catch(() => {});
    }

    // 2. Servis ayarlarini ve bildirim iznini paralel yukle (birbirinden bagimsiz)
    // Bildirim izni yalnizca kurulum tamamlandiktan sonra istenir;
    // sihirbaz acikken OS dialog'u gostermemek icin bu kontrol gereklidir.
    const kurulumTamamlandi = await kurulumOkumasi;
    await Promise.all([
      store.dispatch(muhafizAyarlariniYukle()).unwrap(),
      store.dispatch(vakitSayacAyarlariniYukle()),
      store.dispatch(iftarSayacAyarlariniYukle()),
      store.dispatch(sahurSayacAyarlariniYukle()),
      store.dispatch(cumaHatirlatmaAyarlariniYukle()),
      // Ana ekrandaki Ramazan hazırlık kartı bu slice'ı okur → açılışta hidrate edilir.
      store.dispatch(orucAyarlariniYukle()),
      store.dispatch(yatisHatirlatmaAyarlariniYukle()),
      store.dispatch(camiyeGitAyarlariniYukle()),
      // Ana ekran nafile şeridi bu slice'ı okur → açılışta HİDRATE edilmeli
      // (AGENTS.md: "HER slice açılışta yüklenmez").
      store.dispatch(nafileAyarlariniYukle()),
      // TEK RIZA (Dalga 3): onay modalı ikinci kez sorulmasın diye açılışta hidrate
      // edilir (eski yüzey onayları da bu okumada bir kez ortak kayda göç eder).
      store.dispatch(hatirlatmaRizalariniYukle()),
      kurulumTamamlandi ? BildirimServisi.getInstance().izinIste() : Promise.resolve(),
    ]);

    const state = store.getState();
    const muhafizAyarlari = state.muhafiz;
    const sayacState = state.vakitSayac;
    const iftarState = state.iftarSayac;
    const sahurState = state.sahurSayac;

    // Muhafiz matrisi TEK kaynak (Faz 3): ekran matrisi yazar, motor matristen okur.
    // Matris yoksa/bozuksa eski global esik/sikliklardan turetilir (savunmaci).
    const muhafizMatrisi = muhafizMatrisiniCoz(muhafizAyarlari);

    // 3. Uc servisi paralel yapilandir (hepsi yuklenen konum verisini kullanir, birbirinden bagimsiz)
    //
    // ⚠️ SENKRON TUTULMASI GEREKEN IKINCI LISTE: Konum DEGISTIGINDE ayni tuketiciler
    // `KonumDegisikligiServisi.konumDegistiUygula` uzerinden beslenir (arka planda
    // Redux olmadigi icin o taraf ham AsyncStorage okur). Buraya yeni bir konuma-bagli
    // tuketici eklersen ORAYA DA ekle — yoksa kullanici sehir degistirdiginde o tuketici
    // eski sehirde kalir (tam olarak bu yuzden geri sayim/iftar/sahur/widget bayatliyordu).
    // Nobetci test: `KonumDegisikligiServisi.test.ts > konuma bagli TUM tuketiciler cagrilmali`.
    await Promise.all([
      ArkaplanMuhafizServisi.getInstance().yapilandirVePlanla({
        aktif: muhafizAyarlari.aktif,
        koordinatlar: konumState.koordinatlar,
        matris: muhafizMatrisi,
      }),
      konumState.koordinatlar.lat !== 0 && konumState.koordinatlar.lng !== 0
        ? VakitBildirimYoneticiServisi.getInstance().bildirimleriGuncelle()
        : Promise.resolve(),
      // Cuma hatirlatmasi (issue #173) — dort haftalik pencere her acilista tazelenir.
      // Koordinat PARAMETRE gecilir: servis bellek-ici hesaplayici konfigine bagli
      // olsaydi arka plan/headless yollarinda sessizce hicbir sey planlamazdi.
      CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(konumState.koordinatlar),
      // Sahura kaldırma (issue #426) — 7/3 günlük pencere her açılışta tazelenir.
      OrucHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(konumState.koordinatlar),
      // "Camide kılacağım" (issue #292) — 7/3 günlük pencere her açılışta tazelenir.
      CamiyeGitHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(konumState.koordinatlar),
      // Nafile hatırlatmaları (issue #77) — 3 gün / 7 gece pencere her açılışta tazelenir.
      NafileHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(konumState.koordinatlar),
      VakitSayacBildirimServisi.getInstance().yapilandirVePlanla({
        aktif: sayacState.ayarlar.aktif,
        koordinatlar: konumState.koordinatlar,
        baslangicEsikleri: sayacBaslangicEsikleriHesapla(
          sayacState.ayarlar.sayacBaslangicSeviyesi,
          muhafizMatrisi
        ),
        muhafizAktif: muhafizAyarlari.aktif,
        muhafizUyarilanVakitler: muhafizUyarilanVakitleriBul(muhafizMatrisi),
      }),
      IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({
        aktif: iftarState.ayarlar.aktif,
        koordinatlar: konumState.koordinatlar,
      }),
      SahurSayacBildirimServisi.getInstance().yapilandirVePlanla({
        aktif: sahurState.ayarlar.aktif,
        koordinatlar: konumState.koordinatlar,
      }),
      // Seri sayaci: girdileri ham depolamadan gelir (arka plan goreviyle AYNI
      // yol) — bu liste ile `KonumDegisikligiServisi` ikizdir, biri guncellenirse
      // digeri de guncellenmeli (AGENTS.md).
      seriSayacAyarlariniHazirla(konumState.koordinatlar).then((seriSayacAyarlari) =>
        SeriSayacBildirimServisi.getInstance().yapilandirVePlanla(seriSayacAyarlari)
      ),
      // Gün sonu seri hatırlatması: TARİHLİ tetikler (özel gün atlanır), pencere
      // sonlu olduğu için her açılışta tazelenir. İkiz liste: KonumDegisikligiServisi.
      gunSonuHatirlatmalariniGuncelle(konumState.koordinatlar),
      // Yatış hatırlatması + gün sonu muhasebesi (issue #290): sonlu pencere,
      // her açılışta tazelenir. İkiz liste: KonumDegisikligiServisi.
      YatisHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(konumState.koordinatlar),
      // Takvim çakışması uyarısı (issue #291): sonlu pencere + takvim dışarıdan
      // değişir → her açılışta tazelenir. İkiz liste: KonumDegisikligiServisi.
      TakvimCakismaServisi.getInstance().hatirlatmalariGuncelle(konumState.koordinatlar),
    ]);

    // Haftanın hutbesi açılışı bekletmeden iner; cuma hatırlatması konusunu söylesin diye yeniden bakılır.
    hutbeyiTazele()
      .then(() => CumaHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(konumState.koordinatlar))
      .catch(() => undefined);

    Logger.info('App', 'Arka plan muhafiz, vakit bildirimleri ve sayac planlandi');
  } catch (error) {
    Logger.error('App', 'Arka plan muhafiz ayarlanamadi', error);
  } finally {
    clearTimeout(timeoutId);
    planlamaDevamEdiyor = false;
  }
};

/**
 * Uygulama icerik - Theme destekli
 */
const AppIcerik: React.FC = () => {
  const { yukleniyor, koyuMu } = useTema();
  const dil = useAktifDil();

  useEffect(() => {
    // Logger'i baslat; initialize tamamlanmadan once cagirilan Logger.info/error
    // cagrilari this.enabled = false olacagindan storage'a yazilmaz.
    // Bu nedenle arkaplanMuhafiziBildirimleriniPlanla initialize tamamlandiktan sonra baslatilir.
    Logger.initialize()
      .then(() => {
        Logger.info('App', 'Uygulama basladi');
        // Sadece yerel/misafir modu kullanildigi icin direkt giris yapmis sayiyoruz

        // Tanı hatırlatma ayarını diskten yükle (TaniBildirModali açılışta doğru durumu okusun)
        store.dispatch(hatirlatmaAyariniYukle());

        // Arkaplan muhafiz bildirimlerini planla (Logger hazir olduktan sonra)
        arkaplanMuhafiziBildirimleriniPlanla();
        // Arka planda birikmis eski muhafiz bildirimlerini temizle
        BildirimServisi.getInstance().sunulanEskiMuhafizBildirimleriniTemizle();
        // Wear OS (issue #269): kılınmışlık her değiştiğinde saati tazele ve
        // uygulama kapalıyken saatten gelmiş "Kıldım"ları işle.
        WearSenkronServisi.getInstance().baslat();
        // Eşleşik TV'ler: kılınmışlık değişince (adlı yuva 'tv') kısa beklemeyle gönderilir.
        TvSenkronServisi.getInstance().baslat();
        // Çift yönlü eşler (tablet ↔ telefon): kılınmışlık değişince eşitlenir (yuva 'cihazEs');
        // dinleyici YALNIZ ön planda (aşağıdaki AppState).
        CihazEsServisi.getInstance().baslat();
        CihazEsServisi.getInstance().dinlemeyiBaslat().then(() => CihazEsServisi.getInstance().esitle()).catch(() => {});
        // Widget + hızlı ayarlar (issue #275/#276): kılınmışlık değişince tazelenir;
        // uygulama kapalıyken saatten/widget'tan/kutudan gelmiş "Kıldım"lar işlenir.
        WidgetServisi.getInstance().baslat();
        WidgetServisi.getInstance().kilinanlariYaz().catch(() => {});
        KildimKuyruguServisi.getInstance().bekleyenleriIsle().catch(() => {});
        // Camideyim: "Kıldım deyince Namaz modu kapansın" dinleyicisi + çıkış sorusu kuyruğu.
        CamideyimServisi.getInstance().baslat();
        CamideyimServisi.getInstance().bekleyenKildimleriIsle().catch(() => {});
        // Yatış hatırlatması (issue #290): kılınmışlık değişince muhasebe içeriği tazelenir.
        YatisHatirlatmaServisi.getInstance().baslat();
        // Gün sonu seri hatırlatması: gün tamamlanınca o günün tetiği kalkar.
        gunSonuDinleyicisiniBaslat();
        kocDinleyicisiniBaslat();
        // iOS canlı etkinlik (#295): yalnız uygulama açıkken başlatılabilir → açılışta eşitle,
        // kılınmışlık değişince ("Kıldım") tazele. Android'de no-op (planı sayaçlar kurar).
        if (Platform.OS === 'ios') {
          CanliSayacPlanlayici.getInstance().iosBaslat();
          CanliSayacPlanlayici.getInstance().yenidenPlanla().catch(() => {});
          // Eklenen ses dosyaları: silinmiş dosyayı seçen adım ekranda varsayılan görünsün.
          iceAktarilanSesler()
            .then((liste) => {
              if (liste) eklenmisSesleriAyarla(liste.map((d) => d.dosya));
            })
            .catch(() => {});
        }
        // Takvim çakışması (issue #291): kılınan vaktin uyarısı iptal edilir.
        TakvimCakismaServisi.getInstance().baslat();
        // Kaza Defteri 2.0: kılınmışlık değişince otomatik kaza tarama günlüğü
        // tazelenir; açılışta kapanmış günler taranır. Açık bir kaza ekranı varsa
        // tarama sonrası görünüm de tazelenir.
        KazaDefteriServisi.baslat();
        KazaDefteriServisi.degisimDinleyicisiniAyarla(() => {
          if (store.getState().kaza.kazaDurumu) store.dispatch(kazaVerileriniYukle());
        });
        KazaDefteriServisi.taramaYap().catch(() => undefined);
      })
      .catch(err => Logger.error('App', 'Logger baslatilamadi', err));

    // Saatten/widget'tan/kutudan "Kıldım" uygulama AÇIKKEN gelirse native taraf headless
    // görev başlatmaz (ReactContext RESUMED iken izinsiz görev çöker), bu olayı yayar.
    const wearAbonelik = DeviceEventEmitter.addListener(KILDIM_KUYRUGU_OLAYI, () => {
      KildimKuyruguServisi.getInstance().bekleyenleriIsle().catch(() => {});
    });
    // iOS gerçek alarm (AlarmKit, #74): farz "Kıldım" Siri kuyruğuna yazar → aşağıdaki
    // Siri olayı işler.
    const alarmAboneligiKaldir = alarmDegisikliginiDinle((tur) => {
      // Nafile alarmındaki "Kıldım" (FARZ yazmaz): susturma hafızası hemen yazılsın.
      if (tur === 'nafileKildim') NafileHatirlatmaServisi.getInstance().alarmKildimleriniIsle().catch(() => {});
    });

    // Camideyim olayları (uygulama AÇIKKEN native yayar): camiye girişte/çıkışta
    // muhafız yeniden planlanır (camideyken acil kanal + sesli anons yok), "Kıldım"
    // kuyruğu hemen işlenir. Uygulama kapalıyken aynı işler açılışta/15 dk görevinde.
    const camiAbonelik = camiOlayiniDinle((tur) => {
      if (tur === 'kildim') {
        CamideyimServisi.getInstance().bekleyenKildimleriIsle().catch(() => {});
      } else if (tur === 'camide' || tur === 'cikis') {
        arkaplanMuhafiziBildirimleriniPlanla();
      }
    });

    // iOS Siri / Kısayollar / Odak (issue #279): intent uygulama AÇIKKEN çalışırsa "Kıldım"
    // kuyruğu hemen işlenir, Odak filtresi değişince hatırlatmalar yeni kesinti
    // seviyesiyle yeniden kurulur. Kapalıyken aynı işler açılış zincirinde yapılır.
    const siriAboneligiKaldir = siriDegisikliginiDinle((tur) => {
      if (tur === 'kildim') {
        KildimKuyruguServisi.getInstance().bekleyenleriIsle().catch(() => {});
      } else if (tur === 'odak') {
        arkaplanMuhafiziBildirimleriniPlanla();
      } else if (tur === 'saatUyandirma') {
        // Apple Watch'ta uyandırma kapatıldı / teheccüd kılındı: telefonun yedeği bir daha
        // kurulmasın (planlama turu saatin cevabını okur), teheccüd susturma hafızası yazılsın.
        // planlamayiCalistir saatin teheccüd Kıldım'larını da önce boşaltır.
        NafileHatirlatmaServisi.getInstance()
          .hatirlatmalariGuncelle(store.getState().konum.koordinatlar)
          .catch(() => {});
        arkaplanMuhafiziBildirimleriniPlanla();
      }
    });

    // Kritik olmayan islemleri UI animasyonlari tamamlandiktan sonra calistir
    const interactionHandle = etkilesimSonrasi(() => {
      // Konum takibini senkronize et ve yeniden baslat
      konumTakibiniSenkronizeEt();
      iosKonumunuTazele();

      // Guncelleme kontrolu (sessiz, arka planda)
      store.dispatch(guncellemeKontrolEt(false));
    });

    // Uygulama on plana geldiginde bildirimleri yeniden planla ve konum takibini senkronize et
    // Foreground'a kisa sureli donuslerde tum bildirimleri silip yeniden planlamayi
    // tekrarlamamak icin debounce (5 dk). Mount aninda init zaten calistigi icin
    // baslangic referansi simdi.
    let sonForegroundMs = Date.now();
    // Saat dilimi (uçakla başka dilime geçiş, elle değişen dilim): debounce BEKLENMEZ ve konuma
    // bağlı tüm tüketiciler (widget, sayaçlar, vakit bildirimleri, saat) TEK yayma noktasından
    // mevcut koordinatla yeniden kurulur. Gün sınırı ve gösterilen saatler dilime bağlıdır.
    let sonDilimOfseti = new Date().getTimezoneOffset();
    const FOREGROUND_DEBOUNCE_MS = 5 * 60 * 1000;
    const appStateListener = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        // "Kıldım" kuyruğu (saat/widget/kutu/kısayol) DEBOUNCE'SUZ boşaltılır: ucuzdur ve
        // headless görev OEM kısıtıyla başlatılamamışsa tek güvenlik ağı budur (#269/#275).
        KildimKuyruguServisi.getInstance().bekleyenleriIsle().catch(() => {});
        // Uygulama dili telefon ayarlarından değiştirilmiş olabilir (Android'de uygulama yeniden başlamaz).
        sistemDiliniEsitle();
        CamideyimServisi.getInstance().bekleyenKildimleriIsle().catch(() => {});
        // Eşleşik TV'ler: önceki gönderim TV kapalıyken düştüyse (özet yalnız başarıda yazılır)
        // şimdi tamamlanır; değişiklik yoksa hiçbir şey gönderilmez (ucuz).
        TvSenkronServisi.getInstance().gonder().catch(() => {});
        // Çift yönlü eşler: dinleyici yalnız ön planda açılır; açılınca eksikler alınıp verilir.
        CihazEsServisi.getInstance().dinlemeyiBaslat().then(() => CihazEsServisi.getInstance().esitle()).catch(() => {});
        // iOS canlı etkinlik (#295) DEBOUNCE'SUZ: arka planda başlatılamadığı için her ön
        // plana gelişte "şu an hangisi?" yeniden eşitlenir (ucuz; değişmediyse köprü dokunmaz).
        if (Platform.OS === 'ios') {
          CanliSayacPlanlayici.getInstance().yenidenPlanla().catch(() => {});
        }
        const simdiMs = Date.now();
        const dilimOfseti = new Date().getTimezoneOffset();
        const dilimDegisti = dilimOfseti !== sonDilimOfseti;
        sonDilimOfseti = dilimOfseti;
        if (dilimDegisti) {
          nowBarDegistiUygula().catch(() => {});
        } else if (simdiMs - sonForegroundMs < FOREGROUND_DEBOUNCE_MS) {
          return; // 5 dk icinde tekrar one geldi -> agir yeniden-planlama gerekmez
        }
        sonForegroundMs = simdiMs;
        // Uygulama on plana geldi, bildirimleri yenile
        arkaplanMuhafiziBildirimleriniPlanla();
        // Arka planda birikmis eski muhafiz bildirimlerini temizle
        // (her vakit icin yalnizca en son bildirimi bildirim merkezinde tut)
        BildirimServisi.getInstance().sunulanEskiMuhafizBildirimleriniTemizle();
        // Konum takibini senkronize et ve yeniden baslat
        konumTakibiniSenkronizeEt();
        iosKonumunuTazele();
        // Guncelleme kontrolu (onbellek gecerlilik surecine uyar)
        store.dispatch(guncellemeKontrolEt(false));
        // Play Store: arka planda indirilen bekleyen guncelleme varsa kullaniciya
        // "Yeniden baslat" onayi gosterilsin diye state'e isaretle.
        // ISSUE #91: burada OTOMATIK completeUpdate YOK (onaysiz ani restart +
        // cift tetikle acil-kapan dongusunu onler).
        if (Platform.OS === 'android') {
          PlayStoreModulu.bekleyenGuncellemeVarMi()
            .then((varMi) => {
              if (varMi) {
                store.dispatch(indirmeTamamlandiIsaretle());
              }
            })
            .catch(() => {});
        }
      } else if (nextAppState === 'background') {
        // Dinleyici (port + mDNS) ön plan dışında KAPALI: pil + saldırı yüzeyi.
        CihazEsServisi.getInstance().dinlemeyiDurdur().catch(() => {});
      }
    });

    // notifee foreground event handler (Android sayac icin)
    // Uygulama on plandayken "Kildim" aksiyonunu yakalar
    let notifeeUnsubscribe: (() => void) | undefined;
    if (Platform.OS === 'android') {
      notifeeUnsubscribe = notifee.onForegroundEvent(async ({ type, detail }) => {
        try {
          const bildirimId = detail.notification?.id;
          if (!bildirimId) {
            return;
          }

          // Sayac asama gecisi: onceki asama bildirimlerini iptal et
          if (type === EventType.DELIVERED) {
            await VakitSayacBildirimServisi.getInstance().asamaGecisiniIsle(bildirimId, detail.notification?.data);
          }

          // "Kildim": namaz isaretle + tam temizlik (arka plan/on plan ORTAK yol -> drift yok)
          if (type === EventType.ACTION_PRESS && detail.pressAction?.id === 'kildim') {
            await BildirimServisi.getInstance().sayacKildimIsle(bildirimId);
          }
        } catch (error) {
          Logger.error('App/notifee', 'Foreground event isleme hatasi', error);
        }
      });
    }

    return () => {
      appStateListener.remove();
      wearAbonelik.remove();
      camiAbonelik.remove();
      siriAboneligiKaldir();
      alarmAboneligiKaldir();
      interactionHandle.cancel();
      if (notifeeUnsubscribe) {
        notifeeUnsubscribe();
      }
    };
  }, []);

  // Tema yuklenirken bekle
  if (yukleniyor) {
    return <YuklemeEkrani />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ErrorBoundary name="AppRoot">
        <AppNavigator />
      </ErrorBoundary>
      {/* Tanı/sorun bildirme otomatik uyarı modalı — kök seviyede host edilir */}
      <TaniBildirModali />
      {/* Dil değişimi yazı yönünü değiştirdiyse "şimdi yeniden başlatılsın mı?" sorusu. */}
      <YonDegisimiModali />
      {/* Kısa bilgi mesajları (iOS). Android sistem toastını kullanır. */}
      <KisaBildirimKatmani />
      {/* "Geri al" bandı: şaşırtabilecek ama geri alınabilir eylemler (`geriAlBandiGoster`). */}
      <GeriAlBandiKatmani />
      {/* Cihazlar arası eşitleme (issue #288): açılış + öne geliş turu; kapalıyken etkisiz. */}
      <EsitlemeTetikleyici />
      {/* Urduca Nestalik yazı tipi yalnız Urducada yüklenir (metin kapısı kullanır). */}
      {dil === 'ur' ? <NastalikYukleyici /> : null}
      {/* N'Ko yazı tipi yalnız iOS'ta ve N'Ko'da (iOS sistemde taşımaz; Android 7+ taşır). */}
      {dil === 'nqo' && Platform.OS === 'ios' ? <NkoYukleyici /> : null}
    </View>
  );
};

/**
 * Provider sarmalayici
 * Tema ve Feedback provider'larini icerir
 */
const ProviderWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <TemaProvider>
      <FeedbackProvider>
        {children}
      </FeedbackProvider>
    </TemaProvider>
  );
};

/**
 * Ana uygulama komponenti
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <Provider store={store}>
          <ProviderWrapper>
            <YonKapisi>
              <AppIcerik />
            </YonKapisi>
          </ProviderWrapper>
        </Provider>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  yuklemeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  yuklemeIkon: {
    fontSize: 72,
    marginBottom: 24,
  },
  yuklemeMetin: {
    marginTop: 16,
    fontSize: 16,
  },
});
