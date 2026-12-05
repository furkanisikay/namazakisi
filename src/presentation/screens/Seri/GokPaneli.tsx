/**
 * GokPaneli — ayın takımyıldızı.
 *
 * Faz 2 / Task 2: açılış animasyonu eklendi — zincir bağları sırayla örülür
 * (`AnimasyonluBag`, `strokeDashoffset`), yıldızlar kademeli girer
 * (`AnimasyonluYildiz`, opacity). Zamanlama `acilisCizelgesi` (SAF, core) ile
 * hesaplanır; `GokPaneli` yalnız `oynatildiRef`'i (bir kez oynatma sentinel'i,
 * spec 2c) yönetir ve çocuklara geçirir. `useAnimatedProps`/`useSharedValue`
 * `.map()` içinde çağrılamadığı için (React Hooks kuralı) her bağ/yıldız
 * kendi child bileşenine çıkarıldı — bkz. o dosyaların doc-block'ları.
 *
 * Faz 2 / Task 3: SÜREKLİ hareket eklendi. (1) 5/5 günlerin parıltısı
 * (`Parilti`) — Svg'nin DIŞINDA, ayrı bir Animated.View overlay katmanı
 * (bkz. `Parilti.tsx` doc-block, mimari gerekçe). (2) Bugünün nabzı
 * (`BugununNabzi`) — Faz 1'deki statik "bugün" karesinin YERİNE geçti; o da
 * Svg'nin DIŞINDA bir Animated.View'dir (zemin Svg'si ile içerik Svg'si
 * ARASINDA). KURAL: sonsuz döngülü HİÇBİR animasyon bir Svg'nin içine
 * konmaz — react-native-svg Android'de tek bir alt düğüm güncellemesinde
 * tüm Svg'nin önbellek bitmap'ini atıp ağacın tamamını yeniden çizer; nabız
 * önceden Svg PROP animasyonuydu ve İlerleme ekranında kaydırmayı takılttı
 * (bkz. `BugununNabzi.tsx`; nöbetçi `GokPaneli.test.tsx > TAKILMA`). (3) Azaltılmış hareket
 * (`useReducedMotion`, senkron) her üç animasyon türünde de (giriş + parıltı
 * + nabız) aynı kuralla uygulanır: hiçbiri kurulmaz, ekran doğrudan Faz 1'in
 * nihai görünümünde render olur.
 *
 * Ayın tamamı TEK bir içerik `<Svg>`'sinde çizilir (35 ayrı bileşen DEĞİL;
 * zemin ayrı ve statik bir Svg'dedir) — hücre
 * merkezleri `gokYerlesimi` ile panel genişliğinden HESAPLANIR, ölçülmez.
 * Panel genişliği yalnız BİR KEZ `onLayout` ile alınır; genişlik gelmeden
 * (0 iken) Svg hiç çizilmez.
 *
 * Görsel referans BAĞLAYICIDIR:
 * `docs/tasarim/2026-07-29-seri-sekmesi-takimyildizi-referans.html`
 * (`yildiz()`, `cizgileriCiz()`). Referansın yıldızı kendi -24..24 (48
 * birimlik) viewBox'ında, 34px'lik sabit bir kutuda çiziliyor; burada aynı
 * ham sayısal sabitler `<G transform="translate(merkez) scale(olcek)">` ile
 * yeniden kullanılıyor — `olcek = (hucreGenislik * YILDIZ_OLCEK_PAYI) / 48`
 * referanstaki 48-birim viewBox'ı responsive hücre genişliğine ölçekler.
 *
 * Katman sırası (alttan üste, spec §1 "Gök paneli" + brief):
 *   1. gök zemini (Defs + RadialGradient×2 + LinearGradient) — HEADER dahil
 *      panelin TÜM yüksekliğini kaplar
 *   2. zincir bağları (Path, `bagYolu`'ndan)
 *   3. yıldızlar (durum tablosuna göre, spec §1)
 *   4. gün numaraları (aynı tuvalde Text, dy ile elle hizalanmış)
 *   5. ay adı + gün harfleri (aynı tuvalde Text, header payında)
 *
 * Ay adı/gün harfleri (5. katman) BİLİNÇLİ olarak aynı Svg'nin İÇİNDE, koyu
 * zeminin üstünde çizilir — panelin DIŞINDA (RN View/Text ile) ayrı bir
 * header denenmişti ve açık temada okunamıyordu (kontrast tuzağı: `#E8EDF8`
 * neredeyse beyaz zeminde ~1:1 kontrast). Referansta da `.gok-ust`/
 * `.gun-adlari` `.gok`'un koyu zemininin İÇİNDEDİR.
 *
 * PARLAMA: `filter`/`FeGaussianBlur` KULLANILMAZ (Android'de yaklaşık ve
 * sınırlı — deprecated RenderScript, yarıçap 25'e sabit). Hâle `RadialGradient`
 * dolgulu daire ile kurulur (merkezde renk -> kenarda şeffaf); ışın parlaması
 * parlak ince çizginin ALTINA kalın + düşük opaklıklı ikinci çizgi ile.
 *
 * CİHAZ DOĞRULAMASI (2026-07-29) — yıldız anatomisi referanstan sapmıştı,
 * dört düzeltme uygulandı (bkz. `.superpowers/sdd/2026-07-29-seri-faz1/
 * cihaz-fix-report.md`): (1) halka çemberleri artık EN ALTTA (bloom/hüzme/
 * ışından ÖNCE) ve tek katman — dış aksan halkası kaldırıldı, kalan halka
 * düşük opaklıkta; önceden EN ÜSTTE çizilip ışınları/hüzmeleri kesen bir
 * "jeton konturu" gibi okunuyordu. (2) ışının altındaki sahte-parlama çizgisi
 * artık MERKEZDEN DEĞİL, ışının dış yarısından (`ISIN_PARLAMA_IC_YARICAP`)
 * başlıyor — merkezden başlarsa beş ışın orada üst üste binip opak bir kütle
 * oluşturuyordu. (3) `RadialGradient` durakları merkeze yoğunlaşıp kenara
 * doğru ERKEN sönümlenecek şekilde üç-duraklı yapıldı (doğrusal iki-durak
 * geniş bir alanı görünür opaklıkta bırakıp doygun bir disk gibi okunuyordu).
 *
 * 5/5 (`tam`) ile hedef-tuttu arasındaki fark CİNS farkıdır — 5/5'te
 * hüzmeler + yumuşak halka + beyaz-sıcak çekirdek + hâle; hedef-tuttu'da
 * yalnız halka VAR, IŞIMA YOK. İkisini yaklaştırmak tasarımın ana fikrini
 * yok eder (spec §1).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, LayoutChangeEvent, Animated, Easing, PanResponder, Dimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, LinearGradient, Stop, Rect, G, Use, Text as SvgText } from 'react-native-svg';
import { useRenkler } from '../../../core/theme';
import { GOK_TONLARI, GOK_ZAMANLAMA } from './sabitler';
import { gokYerlesimi, bagYolu, GokOlculeri, Nokta, SUTUN_SAYISI } from '../../../core/seri/gokGeometrisi';
import { IzgaraGunu } from '../../../core/seri/aylikIzgara';
import { ZincirBagi, besTeBesMi } from '../../../core/seri/zincir';
import { gokErisimEtiketi } from '../../../core/seri/gokErisimEtiketi';
import { acilisCizelgesi } from '../../../core/seri/acilisCizelgesi';
import { AnimasyonluBag } from './AnimasyonluBag';
import { AnimasyonluYildiz, YildizIcerigi, yildizAnahtari, yildizOpakligi } from './AnimasyonluYildiz';
import { Parilti } from './Parilti';
import { BugununNabzi } from './BugununNabzi';
import { useMetin } from '../../hooks/useMetin';
import { useRakamCevir } from '../../components/metin/useRakamCevir';
import { sagdanSolaCiziliyor, yatayIsaret } from '../../components/common/yon';
import { AyOklari, type AyGezinmeIslemleri } from './AyOklari';

export interface GokPaneliProps {
  /** `aylikIzgaraOlustur` çıktısı — 28/35/42 hücre. */
  izgara: IzgaraGunu[];
  /** `zincirBaglari` çıktısı. */
  zincirler: ZincirBagi[];
  /** Görüntülenen ayın adı (ör. "Temmuz 2026"). */
  ayAdi: string;
  /** `namazGunuHesapla`'dan gelen ISO tarih — "gelecek" işaretlemesi ve
   * bugünün karesi bu değere göre belirlenir. */
  bugun: string;
  /** Tam gün eşiği (`seriSlice.ayarlar.tamGunEsigi`). */
  tamGunEsigi: number;
  /** Motorun güncel seri sayısı — yalnız erişim etiketinde kullanılır. */
  mevcutSeri: number;
  /** Verilirse başlıkta ay okları çizilir ve panel yana kaydırılarak ay değişir. */
  gezinme?: AyGezinmeIslemleri;
  /** Çizilen ayın anahtarı; değişince yeni ay kayma yönünden süzülerek girer. */
  ayAnahtari?: number;
  /** Zincir ilk hücreden önceki güne / son hücreden sonraki güne uzanıyorsa kenara kuyruk çizilir. */
  oncesiBagli?: boolean;
  sonrasiBagli?: boolean;
  /** Veri okunurken: gök zemini ve başlık çizilir, yıldızlar gelmez (yer tutucu; sayfa zıplamaz). */
  bos?: boolean;
}

// Yana kaydırma: bu kadar dp'den sonra ay değişir; dikey kaydırmadan ayırmak için
// hareket önce yatayda `KAYDIRMA_SAHIPLIK_DP`'yi aşmalı ve dikeyin iki katı olmalı.
const KAYDIRMA_ESIK_DP = 56;
const KAYDIRMA_SAHIPLIK_DP = 14;
// Başlıkta ay okları için ay adından ayrılan pay (iki 44 dp ok; "Bu ay" çipiyle daha geniş).
const OK_PAYI = 92;
const OK_PAYI_CIPLI = 160;
// Ay geçişi: yeni ay bu kadar dp kayarak, saydamlıktan gelir (yalnız transform/opaklık).
const GECIS_KAYMA_DP = 28;
const GECIS_MS = 220;
// İlk çizimde panel genişliği tahmini (sayfanın yatay iç payı 2×16): ölçüm gelene kadar
// sıfır yükseklikte bekleyip sonra sayfayı aşağı itmesin. shortcut: gerçek ölçüm `onLayout`
// ile gelir ve farklıysa düzeltir; panel başka paylı bir yere taşınırsa bu sayı güncellenmeli.
const TAHMINI_SAYFA_PAYI = 32;
// Ay sınırını aşan zincirin kenara uzanan kuyruğu.
const KUYRUK_KALINLIK = 1.4;
const KUYRUK_OPAKLIK = 0.55;

// ── Geometri sabitleri ───────────────────────────────────────────────────
// SUTUN_SAYISI artık `core/seri/gokGeometrisi.ts`'den import edilir (tek
// kaynak — önceden burada, zincir.ts'te ve gokGeometrisi.ts'te ayrı ayrı
// tanımlıydı, inceleme bulgusu).
const PANEL_UST_PAY = 14;
const PANEL_YATAY_PAY = 10;
const SATIR_ARALIGI = 16;
const PANEL_KOSE_YARICAPI = 16;

// Ay adı + gün harfleri satırları için ayrılan pay — KOYU PANELİN İÇİNDE
// (aynı Svg'de) çizilir. İnceleme bulgusu: bu iki satır önceden panelin
// DIŞINDA, tema arkaplanı üzerindeydi — açık temada #E8EDF8/#6E7897 neredeyse
// beyaz zeminde okunamıyordu (AGENTS.md'de kayıtlı kontrast tuzağı; referansta
// `.gok-ust`/`.gun-adlari` `.gok`'un koyu zemininin İÇİNDEDİR). Izgara
// katmanı (zincir/yıldız/gün-no) bu kadar aşağı kaydırılır.
const HEADER_YUKSEKLIK = 46;

// Yıldızın referanstaki 48 birimlik (-24..24) viewBox'ı hücrenin bu oranını
// kaplar (referansta 34px'lik yıldız kutusu ~47px'lik hücre içinde, ~%72
// dolulukla; burada nefes payı biraz daha cömert bırakıldı — kesin px
// eşleşmesi bu fazın kapsamı dışında, bkz. global-constraints.md).
const YILDIZ_OLCEK_PAYI = 0.8;

// Zincir bağının satır-sarması eğrisinde kontrol noktası uzaklığı, hücre
// genişliğine oranla (referans ~47px hücrede 13/11px -> ~0.28/0.24).
const BOSLUK_TAM_ORANI = 0.28;
const BOSLUK_NORMAL_ORANI = 0.24;

// Bugünün karesi.
const BUGUN_CERCEVE_INSET_ORANI = 0.06;
const BUGUN_CERCEVE_KOSE_ORANI = 0.2;

// 5/5 parıltı overlay'inin çapı, hücre genişliğine oranla (Parilti.tsx).
const PARILTI_CAP_ORANI = 1.3;

// Gün numarası.
const GUN_NUMARASI_FONT_ORANI = 0.18;
const GUN_NUMARASI_ALT_PAY_ORANI = 0.08;


/** Yıldız (halesinin dışı) ile panel kenarı arasında yatay kuyruk; `kenardan` iken çizim
 * kenardan yıldıza akar (önceki aydan gelen seri), değilse yıldızdan kenara (sonraki aya). */
function kuyrukYolu(merkez: Nokta, kenarX: number, bosluk: number, kenardan: boolean): string {
  const yildizX = merkez.x + (kenarX < merkez.x ? -1 : 1) * bosluk;
  const [x1, x2] = kenardan ? [kenarX, yildizX] : [yildizX, kenarX];
  return `M ${x1} ${merkez.y} L ${x2} ${merkez.y}`;
}

export const GokPaneli: React.FC<GokPaneliProps> = ({
  izgara,
  zincirler,
  ayAdi,
  bugun,
  tamGunEsigi,
  mevcutSeri,
  gezinme,
  ayAnahtari,
  oncesiBagli = false,
  sonrasiBagli = false,
  bos = false,
}) => {
  const renkler = useRenkler();
  const azaltilmisHareket = useReducedMotion();
  // Haftanın günleri, pazartesiden başlar (ızgara pazartesi başlıyor); etkin dilde.
  const sozluk = useMetin();
  // SVG metni metin kapısından geçmez: Arapçada rakamlar burada çevrilir.
  const rakam = useRakamCevir();
  const gunHarfleri = sozluk.seri.gok.gunHarfleri;
  const [panelGenislik, setPanelGenislik] = useState(() => Math.max(0, Dimensions.get('window').width - TAHMINI_SAYFA_PAYI));

  // Açılış animasyonu bir kez oynatma sentinel'i (spec 2c). `AnimasyonluBag`/
  // `AnimasyonluYildiz` kendi mount anında bu ref'i okur (lazy state
  // initializer, RENDER sırasında). DİKKAT: bu ref `GokPaneli`'nin KENDİ
  // mount'unda (`useEffect(..., [])`) DEĞİL, `panelGenislik` ilk kez pozitif
  // olduğu commit'te işaretlenir — `Svg` (ve dolayısıyla tüm bağ/yıldız
  // çocukları) yalnız `panelGenislik > 0` iken doğar (`onLayout` asenkron
  // gelir), GokPaneli'nin kendisi ise `panelGenislik` HÂLÂ 0'ken zaten mount
  // olmuş olur. Ref'i erken (GokPaneli'nin kendi mount'unda) işaretlemek,
  // gerçek çocuklar doğduğunda ref'i ÇOKTAN `true` bulmalarına ve HİÇBİRİNİN
  // animasyon oynatmamasına yol açıyordu (jest'te yakalandı — GokPaneli.test.tsx
  // "oynatıldı nöbetçisi"). React aynı commit'te ÖNCE çocukların, SONRA
  // ebeveynin effect'ini çalıştırır — bu yüzden `panelGenislik` bağımlılığı
  // bu ref'in `true`ya dönüşünü, çocukların o commit'teki RENDER'ından (ki ref
  // hâlâ `false` görürler) ve kendi effect'lerinden (withTiming/withDelay
  // kurulumu) SONRAYA erteler; sonraki bir commit'te (veri değişimiyle) yeni
  // doğan bir çocuk ise ref'i çoktan `true` bulup nihai durumda doğar.
  const oynatildiRef = useRef(false);
  // Yer tutucu (`bos`) çizimi açılışı tüketmez: yıldızlar veri gelince doğup oynar.
  useEffect(() => {
    if (panelGenislik > 0 && !bos) {
      oynatildiRef.current = true;
    }
  }, [panelGenislik, bos]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const genislik = e.nativeEvent.layout.width;
    setPanelGenislik((onceki) => (Math.abs(onceki - genislik) < 0.5 ? onceki : genislik));
  }, []);

  // ── Ay gezintisi: yana kaydırma + geçiş ─────────────────────────────────
  // Sürükleme parmağı izler (sınırda direnç), bırakınca eşiği geçtiyse ay değişir.
  const surukle = useRef(new Animated.Value(0)).current;
  const giris = useRef(new Animated.Value(1)).current;
  const gezinmeRef = useRef(gezinme);
  gezinmeRef.current = gezinme;
  const kaydirici = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          !!gezinmeRef.current && Math.abs(g.dx) > KAYDIRMA_SAHIPLIK_DP && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        // Yatay hareketi aldıktan sonra dikey kaydırmaya bırakma (yarım kalan sürükleme takılır).
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_e, g) => {
          // Mantıksal yön: + = geçmişe (soldan sağa dilde sağa sürükleme).
          const mantiksal = g.dx * yatayIsaret();
          const g2 = gezinmeRef.current;
          const gidilebilir = mantiksal > 0 ? !!g2?.onceki : !!g2?.sonraki;
          surukle.setValue(g.dx * (gidilebilir ? 0.5 : 0.15));
        },
        onPanResponderRelease: (_e, g) => {
          const mantiksal = g.dx * yatayIsaret();
          const g2 = gezinmeRef.current;
          if (mantiksal > KAYDIRMA_ESIK_DP && g2?.onceki) g2.onceki();
          else if (mantiksal < -KAYDIRMA_ESIK_DP && g2?.sonraki) g2.sonraki();
          Animated.spring(surukle, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 18 }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(surukle, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 18 }).start();
        },
      }),
    [surukle]
  );

  // Ay değişince yeni ay geldiği yönden süzülür (geçmiş: soldan; sağdan sola dilde sağdan).
  const oncekiAy = useRef(ayAnahtari);
  const gecisYonu = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const onceki = oncekiAy.current;
    oncekiAy.current = ayAnahtari;
    if (onceki === undefined || ayAnahtari === undefined || onceki === ayAnahtari) return;
    if (azaltilmisHareket) return;
    gecisYonu.setValue((ayAnahtari < onceki ? -1 : 1) * yatayIsaret());
    giris.setValue(0);
    const a = Animated.timing(giris, { toValue: 1, duration: GECIS_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [ayAnahtari, azaltilmisHareket, giris, gecisYonu]);
  const gecisKaymasi = giris.interpolate({
    inputRange: [0, 1],
    outputRange: [GECIS_KAYMA_DP, 0],
  });
  const kaymaStili = {
    opacity: giris,
    transform: [
      { translateX: Animated.add(surukle, Animated.multiply(gecisKaymasi, gecisYonu)) },
    ],
  };

  const satirSayisi = Math.max(1, Math.ceil(izgara.length / SUTUN_SAYISI));
  // Panel soldan sağa çizilir (koordinatlar fiziksel); takvim sırası burada aynalanır.
  const sagdanSola = sagdanSolaCiziliyor();

  const olculer: GokOlculeri = useMemo(
    () => ({
      panelGenislik,
      satirSayisi,
      yatayPay: PANEL_YATAY_PAY,
      ustPay: PANEL_UST_PAY,
      satirAraligi: SATIR_ARALIGI,
      sagdanSola,
    }),
    [panelGenislik, satirSayisi, sagdanSola]
  );

  const yerlesim = useMemo(() => gokYerlesimi(olculer), [olculer]);

  const erisimEtiketi = useMemo(
    () => gokErisimEtiketi(izgara, ayAdi, mevcutSeri, tamGunEsigi),
    // `sozluk`: etiket etkin dilde yeniden kurulsun.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [izgara, ayAdi, mevcutSeri, tamGunEsigi, sozluk]
  );

  // Açılış zaman çizelgesi — SAF (core/seri/acilisCizelgesi), zamanlama
  // sabitleri burada (sunum katmanı) enjekte edilir (bkz. dosya doc-block'u).
  const cizelge = useMemo(
    () =>
      acilisCizelgesi(izgara, zincirler, {
        cizgiOnce: GOK_ZAMANLAMA.CIZGI_ONCE_MS,
        segNormal: GOK_ZAMANLAMA.SEG_NORMAL_MS,
        segVurgu: GOK_ZAMANLAMA.SEG_VURGU_MS,
        kopukBosluk: GOK_ZAMANLAMA.KOPUK_BOSLUK_MS,
      }),
    [izgara, zincirler]
  );

  // Ayda görünen her yıldız görseli bir kez (`<Defs>`); hücreler `<Use>` ile çağırır.
  const varyantlar = useMemo(() => {
    const harita = new Map<string, IzgaraGunu['durum']>();
    for (const gun of izgara) {
      const anahtar = yildizAnahtari(gun.durum);
      if (!harita.has(anahtar)) harita.set(anahtar, gun.durum);
    }
    return [...harita];
  }, [izgara]);

  const olcek = (yerlesim.hucreGenislik * YILDIZ_OLCEK_PAYI) / 48;
  const govdeYukseklik = HEADER_YUKSEKLIK + yerlesim.toplamYukseklik;
  const bugunInset = yerlesim.hucreGenislik * BUGUN_CERCEVE_INSET_ORANI;
  const bugunKenar = yerlesim.hucreGenislik - 2 * bugunInset;

  const okPayi = gezinme ? (gezinme.buAya ? OK_PAYI_CIPLI : OK_PAYI) : 0;

  return (
    <View testID="gok-paneli" {...(gezinme ? kaydirici.panHandlers : null)}>
    <Animated.View style={kaymaStili}>
    <View
      testID="gok-paneli-govde"
      onLayout={onLayout}
      // Paneli tek dokuya önbellekle: kaydırmada iki Svg + 30'a yakın katman her karede
      // yeniden rasterlenmez, doku yalnız kaydırılır. Animasyonlar sonlu olduğu için
      // doku açılıştan kısa süre sonra sabitlenir.
      renderToHardwareTextureAndroid
      accessible
      accessibilityRole="image"
      accessibilityLabel={erisimEtiketi}
      // SVG gök (ızgara + yıldızlar) aynalanmaz; üstündeki `left:` katmanları (Parilti,
      // BugununNabzi) SVG koordinatıyla örtüşsün diye sahne soldan sağa sabit.
      style={
        panelGenislik > 0
          ? { direction: 'ltr', height: govdeYukseklik, borderRadius: PANEL_KOSE_YARICAPI, overflow: 'hidden' }
          : { direction: 'ltr', borderRadius: PANEL_KOSE_YARICAPI, overflow: 'hidden' }
      }
    >
      {panelGenislik > 0 && (
        <>
        {/* 1) Gök zemini — AYRI Svg (İlerleme takılması kök nedeni, bkz.
            `BugununNabzi.tsx`): nabız katmanı zemin ile içerik ARASINA girer;
            böylece nabız ana Svg'nin dışında kalır ama yıldız/bağ/gün numarası
            eskisi gibi onun ÜSTÜNDE çizilir. HEADER dahil TÜM panel
            yüksekliğini kaplar (inceleme bulgusu: ay adı/gün harfleri önceden
            bu zeminin DIŞINDAYDI, açık temada okunamıyordu). */}
        <Svg testID="gok-zemin" width={panelGenislik} height={govdeYukseklik} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            {/* Gök zemini — CSS radial-gradient'in RN karşılığı (spec §3.3). */}
            <LinearGradient id="zeminTaban" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={GOK_TONLARI.ZEMIN_ORTA} />
              <Stop offset="1" stopColor={GOK_TONLARI.ZEMIN_KOYU} />
            </LinearGradient>
            <RadialGradient id="zeminSolUst" cx="22%" cy="8%" r="85%">
              <Stop offset="0" stopColor={GOK_TONLARI.ZEMIN_VURGU_SOL_UST} stopOpacity={1} />
              <Stop offset="1" stopColor={GOK_TONLARI.ZEMIN_VURGU_SOL_UST} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="zeminSagAlt" cx="88%" cy="95%" r="75%">
              <Stop offset="0" stopColor={GOK_TONLARI.ZEMIN_VURGU_SAG_ALT} stopOpacity={1} />
              <Stop offset="1" stopColor={GOK_TONLARI.ZEMIN_VURGU_SAG_ALT} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={panelGenislik} height={govdeYukseklik} fill="url(#zeminTaban)" />
          <Rect x={0} y={0} width={panelGenislik} height={govdeYukseklik} fill="url(#zeminSolUst)" />
          <Rect x={0} y={0} width={panelGenislik} height={govdeYukseklik} fill="url(#zeminSagAlt)" />
        </Svg>

        {/* Bugünün nabzı — sonsuz animasyon Svg'nin DIŞINDA (zemin ile içerik
            arasında). Hücrenin gerçek (ölçeklenmemiş) boyutuna göre; `merkezY`'ye
            `HEADER_YUKSEKLIK` eklenir (`Parilti` ile aynı sözleşme). */}
        {!bos && izgara.map((gun, i) => {
          if (gun.tarih !== bugun) {
            return null;
          }
          const merkez = yerlesim.merkez(i);
          return (
            <BugununNabzi
              key={`nabiz-${gun.tarih}`}
              merkezX={merkez.x}
              merkezY={merkez.y + HEADER_YUKSEKLIK}
              kenar={bugunKenar}
              koseOrani={BUGUN_CERCEVE_KOSE_ORANI}
              renk={renkler.birincil}
            />
          );
        })}

        {/* İçerik — açılış animasyonu bitince hiç geçersiz kılınmaz (önbellek
            bitmap'i kaydırmada yalnız kopyalanır). Zemini YOK (şeffaf). */}
        {!bos && (
        <Svg testID="gok-icerik" width={panelGenislik} height={govdeYukseklik} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            {/* Yıldız hâlesi — merkezde renk, kenarda şeffaf (blur DEĞİL, spec §3.2).
                Üç duraklı: merkeze yoğunlaşıp kenara doğru ERKEN sönümlenir —
                iki-duraklı doğrusal geçiş (0.5 -> 0) geniş bir alanı görünür
                opaklıkta bırakıp doygun bir disk gibi okunuyordu (cihaz
                doğrulaması: özellikle `disBloom`'un yeşil/palet rengi). */}
            <RadialGradient id="disBloom">
              <Stop offset="0" stopColor={renkler.birincil} stopOpacity={0.35} />
              <Stop offset="0.55" stopColor={renkler.birincil} stopOpacity={0.1} />
              <Stop offset="1" stopColor={renkler.birincil} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="icBloom">
              <Stop offset="0" stopColor={GOK_TONLARI.ISIK} stopOpacity={0.5} />
              <Stop offset="0.55" stopColor={GOK_TONLARI.ISIK} stopOpacity={0.14} />
              <Stop offset="1" stopColor={GOK_TONLARI.ISIK} stopOpacity={0} />
            </RadialGradient>
            {varyantlar.map(([anahtar, durum]) => (
              <G key={anahtar} id={`y-${anahtar}`}>
                <YildizIcerigi durum={durum} tamGunEsigi={tamGunEsigi} birincil={renkler.birincil} />
              </G>
            ))}
            {/* Kuyruk degradesi: kenarda görünmez, yıldıza doğru belirir ("öncesi de var"). */}
            {oncesiBagli && (
              <LinearGradient
                id="kuyrukOnce"
                gradientUnits="userSpaceOnUse"
                x1={sagdanSola ? panelGenislik : 0}
                y1={0}
                x2={yerlesim.merkez(0).x}
                y2={0}
              >
                <Stop offset="0" stopColor={GOK_TONLARI.ISIK} stopOpacity={0} />
                <Stop offset="1" stopColor={GOK_TONLARI.ISIK} stopOpacity={1} />
              </LinearGradient>
            )}
            {sonrasiBagli && (
              <LinearGradient
                id="kuyrukSonra"
                gradientUnits="userSpaceOnUse"
                x1={sagdanSola ? 0 : panelGenislik}
                y1={0}
                x2={yerlesim.merkez(izgara.length - 1).x}
                y2={0}
              >
                <Stop offset="0" stopColor={GOK_TONLARI.ISIK} stopOpacity={0} />
                <Stop offset="1" stopColor={GOK_TONLARI.ISIK} stopOpacity={1} />
              </LinearGradient>
            )}
          </Defs>

          {/* Izgara katmanları (zincir/yıldız/gün-no) HEADER_YUKSEKLIK kadar aşağı
              kaydırılır — header için ayrılan payın altına düşerler. */}
          <G transform={`translate(0 ${HEADER_YUKSEKLIK})`}>
            {/* 2) Zincir bağları — stil (brief'ten birebir): ikisiTam kalın (1.9) ve
                parlak (0.62); normal ince (0.9/0.3); satır sarması ince (0.9/0.16).
                `bosluk` HER İKİ dalda da geçiliyor: uçlar yıldızın halka/bloom
                bölgesinin dışında kalacak şekilde merkezden içeri çekilir
                (inceleme bulgusu: düz bağda önceden 0 geçiliyordu, bağ 5/5
                yıldızının içinden geçiyordu). */}
            {/* Kuyruklar: zincir ay sınırını aşıyorsa ilk/son yıldızdan panel kenarına uzanır. */}
            {oncesiBagli && (
              <AnimasyonluBag
                testID="gok-kuyruk-once"
                yol={kuyrukYolu(yerlesim.merkez(0), sagdanSola ? panelGenislik : 0, yerlesim.hucreGenislik * BOSLUK_NORMAL_ORANI, true)}
                kalinlik={KUYRUK_KALINLIK}
                opaklik={KUYRUK_OPAKLIK}
                renk="url(#kuyrukOnce)"
                zaman={{ gecikme: 0, sure: GOK_ZAMANLAMA.SEG_NORMAL_MS, vurgulu: false }}
                oynatildiRef={oynatildiRef}
              />
            )}
            {sonrasiBagli && (
              <AnimasyonluBag
                testID="gok-kuyruk-sonra"
                yol={kuyrukYolu(yerlesim.merkez(izgara.length - 1), sagdanSola ? 0 : panelGenislik, yerlesim.hucreGenislik * BOSLUK_NORMAL_ORANI, false)}
                kalinlik={KUYRUK_KALINLIK}
                opaklik={KUYRUK_OPAKLIK}
                renk="url(#kuyrukSonra)"
                zaman={{ gecikme: cizelge.toplam, sure: GOK_ZAMANLAMA.SEG_NORMAL_MS, vurgulu: false }}
                oynatildiRef={oynatildiRef}
              />
            )}
            {zincirler.map((bag) => {
              const a: Nokta = yerlesim.merkez(bag.indeks);
              const b: Nokta = yerlesim.merkez(bag.indeks + 1);
              const bosluk = yerlesim.hucreGenislik * (bag.ikisiTam ? BOSLUK_TAM_ORANI : BOSLUK_NORMAL_ORANI);

              let yol: string;
              let kalinlik: number;
              let opaklik: number;
              if (bag.satirSarmasi) {
                const satirA = Math.floor(bag.indeks / SUTUN_SAYISI);
                const satirB = satirA + 1;
                const altA =
                  olculer.ustPay + (yerlesim.hucreGenislik + olculer.satirAraligi) * satirA + yerlesim.hucreGenislik;
                const ustB = olculer.ustPay + (yerlesim.hucreGenislik + olculer.satirAraligi) * satirB;
                const seritY = (altA + ustB) / 2;
                yol = bagYolu(a, b, true, seritY, bosluk);
                kalinlik = 0.9;
                opaklik = 0.16;
              } else {
                yol = bagYolu(a, b, false, 0, bosluk);
                kalinlik = bag.ikisiTam ? 1.9 : 0.9;
                opaklik = bag.ikisiTam ? 0.62 : 0.3;
              }

              return (
                <AnimasyonluBag
                  key={`bag-${bag.indeks}`}
                  yol={yol}
                  kalinlik={kalinlik}
                  opaklik={opaklik}
                  zaman={cizelge.bagZamani.get(bag.indeks)}
                  oynatildiRef={oynatildiRef}
                />
              );
            })}

            {/* 3) Yıldızlar. Bugünün karesi BİLEREK yıldızın kendi ölçekli `<G>`'sinin
                DIŞINDA, hücrenin gerçek (ölçeklenmemiş) boyutuna göre çizilir —
                önceden yıldızın `scale(olcek)` (%80) uygulanan iç koordinat
                sisteminde çizildiği için referanstaki hücre-inset kareden ~%20
                küçük kalıyordu (inceleme bulgusu). */}
            {izgara.map((gun, i) => {
              const merkez = yerlesim.merkez(i);
              const transform = `translate(${merkez.x} ${merkez.y}) scale(${olcek})`;
              const href = `#y-${yildizAnahtari(gun.durum)}`;
              // Gelecek günün noktası animasyonsuz: boş gök hemen görünür, ayda ~25 animasyonlu
              // düğüm eksilir (Reanimated düşük cihazda ~100 animasyonlu bileşenden sonra zorlanır).
              if (gun.durum.tip === 'gelecek') {
                return <Use key={gun.tarih} href={href} transform={transform} opacity={yildizOpakligi(gun, tamGunEsigi)} />;
              }
              return (
                <AnimasyonluYildiz
                  key={gun.tarih}
                  gun={gun}
                  transform={transform}
                  tamGunEsigi={tamGunEsigi}
                  href={href}
                  gecikme={cizelge.yildizGecikme[i]}
                  oynatildiRef={oynatildiRef}
                />
              );
            })}

            {/* 4) Gün numaraları — dikey hizalama dy ile ELLE yapılır (alignmentBaseline
                Android'de atipik/kısmi). y hücrenin alt kenarına yakın hedef noktayı verir,
                dy o noktadan taban çizgisini fontun ~%35'i kadar aşağı iterek metni görsel
                olarak ortalar (SVG text varsayılan olarak taban çizgisine hizalanır). */}
            {izgara.map((gun, i) => {
              const merkez = yerlesim.merkez(i);
              const isGelecek = gun.durum.tip === 'gelecek';
              const opaklik = gun.digerAy ? 0.4 : isGelecek ? 0.45 : 1;
              const fontBoyutu = yerlesim.hucreGenislik * GUN_NUMARASI_FONT_ORANI;
              return (
                <SvgText
                  key={`gun-no-${gun.tarih}`}
                  x={merkez.x}
                  y={merkez.y + yerlesim.hucreGenislik / 2 - yerlesim.hucreGenislik * GUN_NUMARASI_ALT_PAY_ORANI}
                  dy={fontBoyutu * 0.35}
                  fontSize={fontBoyutu}
                  fill={GOK_TONLARI.GUN_NUMARASI}
                  opacity={opaklik}
                  textAnchor="middle"
                >
                  {rakam(gun.gunNo)}
                </SvgText>
              );
            })}
          </G>

        </Svg>
        )}

        {/* 5) Ay adı + gün harfleri — koyu zeminin İÇİNDE (header payında), ama SVG'nin
            DIŞINDA RN `Text` ile: react-native-svg `Text` Arap harflerini birbirine bağlamaz
            (Pencapça/Sindhçe "نومبر" harf harf çiziliyordu). Gün harfleri ızgaranın sütun
            merkezleriyle (satır 0) birebir hizalanır (`yerlesim.merkez(i).x`, i=0..6).
            `rakamKoru`: rakam `rakam()` ile çevrildi; SVG'deki gibi sistem yazı tipi kalır
            (Nestalik yüksekliği başlık payına sığmaz), yazı ölçeği de SVG gibi uygulanmaz. */}
        <Text
          testID="gok-ay-adi"
          rakamKoru
          allowFontScaling={false}
          numberOfLines={1}
          style={{
            position: 'absolute',
            top: 4,
            left: PANEL_YATAY_PAY + (sagdanSola ? okPayi : 0),
            right: PANEL_YATAY_PAY + (sagdanSola ? 0 : okPayi),
            textAlign: sagdanSola ? 'right' : 'left',
            fontSize: 13,
            lineHeight: 20,
            fontWeight: '600',
            color: GOK_TONLARI.AY_ADI,
          }}
        >
          {rakam(ayAdi)}
        </Text>
        {gunHarfleri.map((harf, i) => (
          <Text
            key={`gun-adi-${i}`}
            testID={`gok-gun-adi-${i}`}
            rakamKoru
            allowFontScaling={false}
            numberOfLines={1}
            style={{
              position: 'absolute',
              top: 28,
              left: yerlesim.merkez(i).x - yerlesim.hucreGenislik / 2,
              width: yerlesim.hucreGenislik,
              textAlign: 'center',
              fontSize: 9.5,
              lineHeight: 15,
              color: GOK_TONLARI.GUN_ADI,
            }}
          >
            {harf}
          </Text>
        ))}

        {/* 5/5 parıltısı — Svg'nin DIŞINDA, ayrı bir overlay katmanı (bkz.
            `Parilti.tsx` doc-block, mimari gerekçe). `ust` hesabına
            `HEADER_YUKSEKLIK` eklenir — `yerlesim.merkez(i)` header'sız
            koordinat verir, ızgara katmanı Svg içinde o kadar aşağı
            kaydırılmıştır (panel `overflow: hidden` olduğu için taşma
            sorunu yok). */}
        {!bos && izgara.map((gun, i) => {
          // 5/5 kuralı `core/seri/zincir.ts > besTeBesMi`'de PAYLAŞILAN.
          if (!besTeBesMi(gun.durum)) {
            return null;
          }
          const merkez = yerlesim.merkez(i);
          const pariltiBoyut = yerlesim.hucreGenislik * PARILTI_CAP_ORANI;
          return (
            <Parilti
              key={`parilti-${gun.tarih}`}
              sol={merkez.x - pariltiBoyut / 2}
              ust={merkez.y + HEADER_YUKSEKLIK - pariltiBoyut / 2}
              boyut={pariltiBoyut}
              renk={renkler.birincil}
              indeks={i}
              cizelgeToplam={cizelge.toplam}
            />
          );
        })}
        </>
      )}
    </View>
    </Animated.View>
    {/* Ay okları panelin KARDEŞİ (paneldeki `accessible` grubun dışında kalsın, ekran okuyucu
        ayrı düğme olarak bulsun); başlık payının sağ üstüne, sağdan sola dilde sola oturur. */}
    {gezinme && panelGenislik > 0 ? (
      <View style={{ position: 'absolute', top: -8, end: 0 }}>
        <AyOklari gezinme={gezinme} renk={GOK_TONLARI.AY_ADI} />
      </View>
    ) : null}
    </View>
  );
};
