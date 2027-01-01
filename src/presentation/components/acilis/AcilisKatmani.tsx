/**
 * Açılış: vaktin renginde seccade serilir, mihrabından ana ekrana girilir. App kökünde TEK katman;
 * eski "yükleniyor" ekranlarının ve aradaki boş karelerin yerini tutar.
 *
 * - Seccade uygulama hazırlanırken ağır ağır açılır, alttaki ekran `acilisEkraniHazir` deyince
 *   tamamlanır; hiç haber gelmezse `EN_UZUN_MS` sonra yine girilir (kimse kapıda kalmaz).
 * - İlk kurulumda sahne oynamaz (`acilisiGec`): sihirbaz kendi seccadesini serer, bitince
 *   `seccadedenGir` ile aynı seccade buradan tam ekrana büyür.
 * - Dokunan beklemez: sahne hemen solar (alttaki ekran hazırsa).
 * - Sistem açılış ekranının logosu aynı ölçüyle burada da durur: Android kendi ekranını kaldırırken
 *   logoyu bir kare söküp geri koyabiliyor, altında aynısı olduğu için göz bunu görmez.
 * - "Animasyonları azalt"ta seccade serili durur, yalnız solar.
 */
import * as React from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { useRenkler, useTema } from '../../../core/theme';
import { cumaMi } from '../../../core/utils/cumaYardimcisi';
import { hamKoordinatOku } from '../../../data/local/LocalKoordinatOkuyucu';
import { baglamHazir } from '../../../domain/services/baglamHazir';
import { NamazVaktiHesaplayiciServisi } from '../../../domain/services/NamazVaktiHesaplayiciServisi';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { useMetin } from '../../hooks/useMetin';
import { useAppSelector } from '../../store/hooks';
import { GeriSayimBirimli } from '../home/GeriSayimMetni';
import { acilisiDinle, type KucukPoz } from './acilisDurumu';
import { MIHRAP_GENISLIGI, RULO_HALI, Seccade, type SeccadeVakti } from './Seccade';

/** Vakit rengi için diske en çok bu kadar beklenir; yetişmezse yeşil seccade, yazısız. */
const HAZIRLIK_MS = 300;
/** Seccadenin serilmesi hızlı telefonda bile bundan kısa sürmez (göz seçsin). */
const EN_KISA_SERIM_MS = 600;
/** Hazırlık sürerken seccadenin ağır ağır açılması. */
const AGIR_SERIM_MS = 2400;
const EN_UZUN_MS = 7000;
const GIRIS_MS = 430;
/** Serili seccade bu kadar görünür, sonra içeri girilir. */
const DURUS_MS = 120;
/** Sistem açılış ekranının solması (App.tsx `SplashScreen.setOptions`). */
const LOGO_SOLMA_MS = 180;
const SAKIN_KARE_MS = 50;
const SAKIN_SINIR_MS = 600;
const RESIM_YEDEK_MS = 400;
const GECIS_MS = 150;
/** Sistem açılış ekranındaki logonun çapı: Android'de simge dairesi 192 dp, iOS'ta app.json `imageWidth`. */
const LOGO = Platform.OS === 'android' ? 192 : 120;

const EGRI_GIRIS = Easing.bezier(0.6, 0, 0.2, 1);
const EGRI_YERLES = Easing.bezier(0.45, 0, 0.55, 1);

/**
 * Native animasyon zamana bağlıdır: ana iş parçacığı meşgulken başlarsa kareler atlanır, seccade
 * serilmeden serili görünür. Kareler akmaya başlayınca (en geç sınırda) başlatılır.
 */
function kareAkinca(is: () => void, once = Date.now(), ilk = once, akan = 0): void {
    requestAnimationFrame(() => {
        const simdi = Date.now();
        const sayi = simdi - once <= SAKIN_KARE_MS ? akan + 1 : 0;
        if (sayi >= 2 || simdi - ilk >= SAKIN_SINIR_MS) is();
        else kareAkinca(is, simdi, ilk, sayi);
    });
}

interface Sahne {
    vakit: SeccadeVakti;
    /** Mihrabın içinde yazan vakit ve bitişi (yalnız açılışta). */
    sure?: { ad: SeccadeVakti; bitisIso: string };
    kurulum?: { poz: KucukPoz; kaplandi: () => void };
}

/** Süreç başına bir kez: etkinlik yeniden kurulsa da (Android) seccade ikinci kez serilmez. */
let oynadi = false;

async function sahneyiHazirla(): Promise<Sahne | null> {
    const [kurulum, koordinat] = await Promise.all([
        AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.ILK_KURULUM_TAMAMLANDI),
        hamKoordinatOku(),
        baglamHazir(),
    ]);
    if (kurulum === null) return null;
    if (!koordinat) return { vakit: 'ogle' };
    const servis = NamazVaktiHesaplayiciServisi.getInstance();
    servis.yapilandir({ latitude: koordinat.lat, longitude: koordinat.lng });
    const bilgi = servis.getSuankiVakitBilgisi();
    if (!bilgi) return { vakit: 'ogle' };
    // Güneş doğduktan sonra ana ekrandaki kart gibi sıradaki öğleyi gösterir.
    const vakit = bilgi.vakit === 'gunes' ? 'ogle' : bilgi.vakit;
    return { vakit, sure: { ad: vakit, bitisIso: bilgi.saat.toISOString() } };
}

export const AcilisKatmani: React.FC = () => {
    const renkler = useRenkler();
    const { yukleniyor: temaYukleniyor } = useTema();
    const azalt = useHareketAzalt();
    const m = useMetin();
    const cumaEtiketi = useAppSelector((s) => s.cumaHatirlatma.ayarlar.aktif);
    const { width, height } = useWindowDimensions();

    const [bitti, setBitti] = React.useState(oynadi);
    const [sahne, setSahne] = React.useState<Sahne | null>(null);
    const [giriyor, setGiriyor] = React.useState(false);

    const serim = React.useRef(new Animated.Value(RULO_HALI)).current;
    const tam = React.useRef(new Animated.Value(1)).current;
    const giris = React.useRef(new Animated.Value(0)).current;
    const opaklik = React.useRef(new Animated.Value(1)).current;
    const logo = React.useRef(new Animated.Value(1)).current;

    const azaltRef = React.useRef(azalt);
    azaltRef.current = azaltRef.current || azalt;
    /** Oynayan sahnenin durumu; her yeni sahnede baştan kurulur. */
    const akis = React.useRef({ hazir: false, basladi: 0, serimBasi: 0, serili: false, tamamlandi: false, atla: false, saat: undefined as ReturnType<typeof setTimeout> | undefined }).current;

    const kapat = React.useCallback(() => {
        clearTimeout(akis.saat);
        oynadi = true;
        setSahne(null);
        setBitti(true);
        SplashScreen.hide();
    }, [akis]);

    const sol = React.useCallback(
        (ms: number) => {
            setGiriyor(true);
            Animated.timing(opaklik, { toValue: 0, duration: ms, useNativeDriver: true }).start(kapat);
        },
        [kapat, opaklik],
    );

    /** Alttaki ekran hazır: seccade tamamlanır ve mihraptan içeri girilir. */
    const iceriGir = React.useCallback(() => {
        if (!akis.serimBasi || akis.tamamlandi) return;
        akis.tamamlandi = true;
        clearTimeout(akis.saat);
        if (azaltRef.current || akis.atla) {
            sol(akis.atla ? GECIS_MS : 200);
            return;
        }
        kareAkinca(() => {
            const serimMs = akis.serili ? 0 : Math.max(220, EN_KISA_SERIM_MS - (Date.now() - akis.serimBasi));
            const toplam = serimMs + DURUS_MS + GIRIS_MS;
            // İkisi birlikte başlar (giriş kendi süresinin başında bekler): arada JS'e dönülmez, meşgulse seccade donmaz.
            const bekleme = (toplam - GIRIS_MS) / toplam;
            // Dokunma ancak mihrap açılırken geçer: örtülü düğmeye kazara basılmasın.
            setTimeout(() => setGiriyor(true), toplam - GIRIS_MS);
            Animated.parallel([
                Animated.timing(serim, { toValue: 1, duration: serimMs, easing: Easing.out(Easing.quad), useNativeDriver: true }),
                Animated.timing(giris, {
                    toValue: 1,
                    duration: toplam,
                    easing: (t) => (t <= bekleme ? 0 : EGRI_GIRIS((t - bekleme) / (1 - bekleme))),
                    useNativeDriver: true,
                }),
            ]).start(kapat);
        });
    }, [akis, giris, kapat, serim, sol]);

    /** Dokunan beklemez; alttaki ekran hazır değilse hazır olur olmaz girilir. */
    const atla = React.useCallback(() => {
        if (akis.atla) return;
        akis.atla = true;
        if (akis.tamamlandi) sol(GECIS_MS);
        else if (akis.hazir) iceriGir();
    }, [akis, iceriGir, sol]);

    const basla = React.useCallback(
        (s: Sahne) => {
            if (akis.basladi) return;
            akis.basladi = Date.now();
            akis.saat = setTimeout(() => {
                akis.hazir = true;
                iceriGir();
            }, EN_UZUN_MS);
            SplashScreen.hide();
            if (s.kurulum) {
                akis.serimBasi = akis.basladi;
                akis.serili = true;
                const kaplandi = s.kurulum.kaplandi;
                Animated.timing(tam, { toValue: 1, duration: azaltRef.current ? 0 : GIRIS_MS, easing: EGRI_YERLES, useNativeDriver: true }).start(kaplandi);
                return;
            }
            if (azaltRef.current) serim.setValue(1);
            setTimeout(
                () =>
                    kareAkinca(() => {
                        akis.serimBasi = Date.now();
                        Animated.timing(logo, { toValue: 0, duration: LOGO_SOLMA_MS, useNativeDriver: true }).start();
                        if (akis.hazir) iceriGir();
                        else if (!azaltRef.current)
                            Animated.timing(serim, { toValue: 0.9, duration: AGIR_SERIM_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
                    }),
                LOGO_SOLMA_MS,
            );
        },
        [akis, iceriGir, logo, serim, tam],
    );

    React.useEffect(
        () =>
            acilisiDinle((olay) => {
                if (olay.tur === 'hazir') {
                    akis.hazir = true;
                    iceriGir();
                } else if (olay.tur === 'gec') {
                    kapat();
                } else {
                    Object.assign(akis, { hazir: false, basladi: 0, serimBasi: 0, serili: false, tamamlandi: false, atla: false });
                    logo.setValue(0);
                    serim.setValue(1);
                    tam.setValue(0);
                    giris.setValue(0);
                    opaklik.setValue(1);
                    setGiriyor(false);
                    setBitti(false);
                    setSahne({ vakit: olay.poz.vakit, kurulum: { poz: olay.poz, kaplandi: olay.kaplandi } });
                }
            }),
        [akis, giris, iceriGir, kapat, logo, opaklik, serim, tam],
    );

    React.useEffect(() => {
        if (oynadi || temaYukleniyor) return;
        let iptal = false;
        const sinir = new Promise<Sahne>((coz) => setTimeout(() => coz({ vakit: 'ogle' }), HAZIRLIK_MS));
        const azaltilmis = AccessibilityInfo.isReduceMotionEnabled().then(
            (d) => {
                azaltRef.current = azaltRef.current || d;
            },
            () => undefined,
        );
        const hazirlik = Promise.all([sahneyiHazirla().catch((): Sahne => ({ vakit: 'ogle' })), azaltilmis]).then(([s]) => s);
        void Promise.race([hazirlik, sinir]).then((s) => {
            // `null`: ilk kurulum; zemin durur, sihirbaz `acilisiGec` deyince kalkar.
            if (!iptal && !oynadi && s) setSahne(s);
        });
        return () => {
            iptal = true;
        };
    }, [temaYukleniyor]);

    // Resim yüklenmeden başlamasın; haber gelmezse de beklemesin.
    React.useEffect(() => {
        if (!sahne) return;
        const yedek = setTimeout(() => basla(sahne), RESIM_YEDEK_MS);
        return () => clearTimeout(yedek);
    }, [basla, sahne]);

    if (bitti) return null;
    const logoResmi = (
        <Animated.Image
            source={require('../../../../assets/seccade/logo.webp')}
            fadeDuration={0}
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={{ position: 'absolute', top: (height - LOGO) / 2, left: (width - LOGO) / 2, width: LOGO, height: LOGO, borderRadius: Platform.OS === 'android' ? LOGO / 2 : 0, opacity: logo }}
        />
    );
    if (!sahne) return <View style={[StyleSheet.absoluteFill, stil.ust, { backgroundColor: renkler.arkaplan }]}>{logoResmi}</View>;

    // Yatay tablette kilim gerilip bozulmasın: ortada durur, içeri girerken yine ekranı kaplar.
    const en = Math.min(width, height * 0.8);
    const buyut = Math.max(4.7, (2 * width) / en);
    const poz = sahne.kurulum?.poz;
    // Yazı önce söner, sonra zemin: ana ekrandaki aynı vakit ve süreyle üst üste binmez.
    // Serilirken de mihrap üstüne gelince belirir.
    const yaziOpakligi = Animated.multiply(
        serim.interpolate({ inputRange: [0.5, 0.75], outputRange: [0, 1], extrapolate: 'clamp' }),
        giris.interpolate({ inputRange: [0, 0.08], outputRange: [1, 0], extrapolate: 'clamp' }),
    );
    const acil = giris.interpolate({ inputRange: [0.08, 0.4], outputRange: [1, 0], extrapolate: 'clamp' });
    const zemin = poz ? Animated.multiply(tam, acil) : acil;
    const ara = (kucuk: number, buyuk: number) => tam.interpolate({ inputRange: [0, 1], outputRange: [kucuk, buyuk] });
    const olcek = giris.interpolate({ inputRange: [0, 0.92, 1], outputRange: [1, buyut, buyut * 1.08] });
    const icGenislik = en * MIHRAP_GENISLIGI - 20;
    const ad = sahne.sure && (sahne.sure.ad === 'ogle' && cumaEtiketi && cumaMi(new Date()) ? m.vakit.cuma : m.vakit.adlar[sahne.sure.ad]);

    return (
        <Animated.View testID="acilis-katmani" onTouchStart={poz ? undefined : atla} pointerEvents={giriyor ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, stil.ust, stil.kok, { opacity: opaklik }]}>
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: renkler.arkaplan, opacity: zemin }]} />
            {logoResmi}
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: Animated.subtract(1, logo) }]}>
                {sahne.sure ? (
                    <Animated.View style={[stil.yazi, { width: icGenislik, top: height * 0.4, opacity: yaziOpakligi }]}>
                        <Text numberOfLines={1} adjustsFontSizeToFit style={[stil.ad, { color: renkler.metin }]}>
                            {ad}
                        </Text>
                        <GeriSayimBirimli
                            hedefIso={sahne.sure.bitisIso}
                            rakamBoyu={30}
                            birimRengi={renkler.metinIkincil}
                            adjustsFontSizeToFit
                            style={{ color: renkler.metin, fontWeight: '800', textAlign: 'center' }}
                        />
                    </Animated.View>
                ) : null}
                <Seccade
                    vakit={sahne.vakit}
                    genislik={en}
                    yukseklik={height}
                    serim={serim}
                    dolguOpakligi={poz ? acil : undefined}
                    onYuklendi={() => basla(sahne)}
                    donusum={[
                        { translateY: ara(poz?.y ?? 0, 0) },
                        { rotate: tam.interpolate({ inputRange: [0, 1], outputRange: [`${poz?.aci ?? 0}deg`, '0deg'] }) },
                        { scaleX: ara(poz?.olcekX ?? 1, 1) },
                        { scaleY: ara(poz?.olcekY ?? 1, 1) },
                        { scale: olcek },
                    ]}
                    style={{ position: 'absolute', top: 0, left: (width - en) / 2 }}
                />
            </Animated.View>
        </Animated.View>
    );
};

const stil = StyleSheet.create({
    // Alttaki kartlar (güncelleme: zIndex 9999, elevation 16) açılışın üstüne çıkmasın.
    ust: { zIndex: 10000, elevation: 24 },
    kok: { overflow: 'hidden' },
    yazi: { position: 'absolute', alignSelf: 'center', alignItems: 'center' },
    ad: { fontSize: 26, fontWeight: '700', marginBottom: 4 },
});
