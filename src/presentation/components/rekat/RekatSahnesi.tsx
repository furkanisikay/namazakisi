/**
 * Rekât sayma sahnesi: 3B rehberin kişisi, cebindeki telefon ve o anki sayı.
 *
 * Boştayken girişte ve titreşim seçilince BİR KEZ kısa örnek oynar (secdeden kalkar, sayı artar, telefon
 * titrer), sonra tek cümleyle durur. Gerçek sayımda kişi ayakta durur: hangi duruşta olduğu ekrana gelmez.
 * Hareket kapısı `hareket/dongu.ts`; yalnız dönüşüm/opaklık, native sürücü. Kare sayfası (~16 MB açık
 * bellek) yalnız örnek oynarken bağlıdır. Kareler: `docs/ajan/rekat-sayma.md > Sahne`.
 */
import * as React from 'react';
import { Animated, Easing, I18nManager, Image, PixelRatio, StyleSheet, Text, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { LinearGradient } from 'expo-linear-gradient';
import { useRenkler } from '../../../core/theme';
import { useMetin } from '../../hooks/useMetin';
import { useDonguAcik } from '../hareket/dongu';
import { EGRI } from '../hareket/sureler';

const px = PixelRatio.roundToNearestPixel;
/** Kişinin kutusu; kare oranı 280:291. */
const G = px(212);
const Y = px(220);
const SUTUN = 7;
const SON_KARE = 48;
const KARE_MS = 30;
/** Kalkış boyunca cebin yeri (kutunun oranı) ve telefonun eğimi. */
const ANLAR = [0, 12, 24, 36, SON_KARE];
const CEP_X = [0.4029, 0.4448, 0.5419, 0.664, 0.6702];
const CEP_Y = [0.6967, 0.6814, 0.6998, 0.4815, 0.4571];
const kareler = Array.from({ length: SON_KARE + 1 }, (_, i) => i);
/** Native sürücüde kare atlatma: aralık boyunca sabit, sınırda sıçrar. */
const basamak = (deger: Animated.Value, yer: (i: number) => number) =>
    deger.interpolate({
        inputRange: kareler.flatMap((i) => [i, i + 0.999]),
        outputRange: kareler.flatMap((i) => [yer(i), yer(i)]),
        extrapolate: 'clamp',
    });

export interface RekatSahnesiProps {
    /** Süren sayım; `rekat: null` namaza durulması bekleniyor. */
    sayim?: { rekat: number | null; beklenen: number; /** Hangi namaz (sünnetler de sayılıyorsa). */ ad?: string } | null;
    /** Yalnız fazla rekâtta titrer. */
    yanilinca: boolean;
    /** Boştayken ve beklerken yazan cümle. */
    yazi: string;
    /** Biten sayım: işaretlendi (`tik`) ya da soruluyor. */
    sonuc?: { baslik: string; alt?: string; tik: boolean };
    /** Arttıkça örnek yeniden oynar ve `onTitre` çağrılır (kişi titreşimi seçti). */
    oyun?: number;
    onTitre?: () => void;
}

type Ornek = 'yukle' | 'once' | 'sonra' | null;

export const RekatSahnesi: React.FC<RekatSahnesiProps> = ({ sayim, yanilinca, yazi, sonuc, oyun = 0, onTitre }) => {
    const renkler = useRenkler();
    const m = useMetin().rekat;
    const acik = useDonguAcik();
    const [ornek, setOrnek] = React.useState<Ornek>(null);
    const [yanan, setYanan] = React.useState(0);
    const kare = React.useRef(new Animated.Value(SON_KARE)).current;
    const halka = React.useRef(new Animated.Value(1)).current;
    const oynanan = React.useRef(-1);
    const titreRef = React.useRef(onTitre);
    titreRef.current = onTitre;

    const bos = !sayim && !sonuc;
    React.useEffect(() => {
        if (oynanan.current === oyun) return;
        if (!bos || !acik) {
            // Hareket azaltılmışsa seçilen titreşim yine hissedilir.
            if (oyun > 0) titreRef.current?.();
            if (oyun > 0 || !bos) oynanan.current = oyun;
            return;
        }
        oynanan.current = oyun;
        setYanan(0);
        setOrnek('yukle');
    }, [acik, bos, oyun]);
    React.useEffect(() => {
        if (acik && bos) return;
        kare.stopAnimation();
        setOrnek(null);
    }, [acik, bos, kare]);

    const oyna = () => {
        kare.setValue(0);
        setOrnek('once');
        Animated.sequence([
            Animated.delay(350),
            Animated.timing(kare, { toValue: SON_KARE, duration: SON_KARE * KARE_MS, easing: Easing.linear, useNativeDriver: true }),
        ]).start(({ finished }) => {
            if (!finished) return;
            setOrnek('sonra');
            if (oynanan.current > 0) titreRef.current?.();
        });
    };

    // Örnekte 1'den 2'ye, fazla kipinde 4'ten 5'e kalkar.
    const ilk = yanilinca ? 4 : 1;
    const sayi = sayim ? sayim.rekat : ornek === 'once' ? ilk : ornek === 'sonra' ? ilk + 1 : null;
    const fazla = sayi !== null && sayi > (sayim ? sayim.beklenen : 4);
    const cizgi = sayi === null ? 0 : fazla ? 3 : yanilinca ? 0 : sayi;
    const titrer = cizgi > 0 && ornek !== 'once';
    const renk = fazla ? renkler.durum.tehlike : renkler.birincil;

    React.useEffect(() => {
        if (!titrer) return;
        if (!acik) return setYanan(cizgi);
        let dur = false;
        const vur = (j: number) => {
            if (dur) return;
            if (j === cizgi) {
                if (ornek === 'sonra') son = setTimeout(() => setOrnek(null), 1100);
                return;
            }
            setYanan(j + 1);
            halka.setValue(0);
            // Süreler telefonun vuruş + aralığıdır (`RekatOturumu.desen`): görülen ile hissedilen birlikte biter.
            Animated.timing(halka, { toValue: 1, duration: fazla ? 850 : 450, easing: EGRI.giris, useNativeDriver: true }).start(
                ({ finished }) => finished && vur(j + 1)
            );
        };
        let son: ReturnType<typeof setTimeout> | undefined;
        setYanan(0);
        vur(0);
        return () => {
            dur = true;
            clearTimeout(son);
            halka.stopAnimation();
            halka.setValue(1);
        };
    }, [titrer, cizgi, sayi, fazla, acik, ornek, halka]);

    const oynuyor = ornek === 'once';
    const cep = {
        transform: [
            { translateX: kare.interpolate({ inputRange: ANLAR, outputRange: CEP_X.map((x) => x * G) }) },
            { translateY: kare.interpolate({ inputRange: ANLAR, outputRange: CEP_Y.map((y) => y * Y) }) },
        ],
    };
    const egim = kare.interpolate({
        inputRange: [0, 5.5, 11, 16.5, 22, SON_KARE],
        outputRange: ['-105deg', '-89deg', '-52deg', '-16deg', '0deg', '0deg'],
    });
    const ust = sayim?.ad ?? sonuc?.baslik ?? (ornek === 'once' || ornek === 'sonra' ? m.ornek : undefined);

    return (
        <LinearGradient colors={[renkler.birincil + '12', renkler.birincil + '33']} style={styles.pano}>
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[styles.yer, I18nManager.isRTL && styles.yerSagda]}>
                <View style={styles.kisi}>
                    <Image
                        source={require('../../../../assets/rekat/durus.webp')}
                        style={{ width: G, height: Y, opacity: oynuyor ? 0 : 1 }}
                        fadeDuration={0}
                    />
                    {ornek ? (
                        <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', opacity: oynuyor ? 1 : 0 }]}>
                            <Animated.Image
                                testID="rekat-kareler"
                                source={require('../../../../assets/rekat/kalkis.webp')}
                                onLoad={oyna}
                                fadeDuration={0}
                                style={{
                                    width: G * SUTUN,
                                    height: Y * SUTUN,
                                    transform: [
                                        { translateX: basamak(kare, (i) => -(i % SUTUN) * G) },
                                        { translateY: basamak(kare, (i) => -Math.floor(i / SUTUN) * Y) },
                                    ],
                                }}
                            />
                        </View>
                    ) : null}
                    <Animated.View style={[styles.cep, cep]}>
                        {[36, 55].map((boy) => (
                            <Animated.View
                                key={boy}
                                style={{
                                    position: 'absolute',
                                    left: -boy / 2,
                                    top: -boy / 2,
                                    width: boy,
                                    height: boy,
                                    borderRadius: boy,
                                    borderWidth: 2,
                                    borderColor: renk,
                                    opacity: halka.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
                                    transform: [{ scale: halka.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1.25] }) }],
                                }}
                            />
                        ))}
                        <Animated.View style={[styles.telefon, { backgroundColor: renk, transform: [{ rotate: egim }] }]} />
                    </Animated.View>
                </View>
            </View>

            <View style={styles.yan} accessibilityLiveRegion={sayim || sonuc ? 'polite' : 'none'}>
                {ust ? (
                    <Text style={[styles.ust, { color: renkler.metin }]} maxFontSizeMultiplier={1.3}>
                        {ust}
                    </Text>
                ) : null}
                {sonuc ? (
                    <>
                        <FontAwesome5 name={sonuc.tik ? 'check' : 'question'} size={52} color={renkler.birincil} solid style={{ marginVertical: 12 }} />
                        <Text style={[styles.yazi, { color: renkler.metin }]} maxFontSizeMultiplier={1.3}>
                            {sonuc.alt}
                        </Text>
                    </>
                ) : sayi === null ? (
                    <Text style={[styles.yazi, { color: renkler.metin }]} maxFontSizeMultiplier={1.3}>
                        {yazi}
                    </Text>
                ) : (
                    <>
                        <Sayi key={sayi} n={sayi} renk={fazla ? renk : renkler.metin} acik={acik} />
                        <View style={styles.cizgiler}>
                            {Array.from({ length: cizgi }, (_, j) => (
                                <View
                                    key={j}
                                    testID={j < yanan ? 'rekat-titresim-yanik' : 'rekat-titresim'}
                                    style={{ width: fazla ? 20 : 6, height: 18, borderRadius: 4, backgroundColor: renk, opacity: j < yanan ? 1 : 0.28 }}
                                />
                            ))}
                        </View>
                    </>
                )}
            </View>
        </LinearGradient>
    );
};

/** Sayı değişince alttan yerine oturur. */
const Sayi: React.FC<{ n: number; renk: string; acik: boolean }> = ({ n, renk, acik }) => {
    const giris = React.useRef(new Animated.Value(acik ? 0 : 1)).current;
    React.useEffect(() => {
        Animated.timing(giris, { toValue: 1, duration: 260, easing: EGRI.giris, useNativeDriver: true }).start();
    }, [giris]);
    return (
        <Animated.Text
            testID="rekat-sayi"
            maxFontSizeMultiplier={1.1}
            style={[
                styles.sayi,
                { color: renk, opacity: giris, transform: [{ translateY: giris.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
            ]}
        >
            {n}
        </Animated.Text>
    );
};

const styles = StyleSheet.create({
    pano: { height: 206, borderRadius: 16, overflow: 'hidden', flexDirection: 'row' },
    // Resim aynalanmaz: cebin yeri sağdan sola dillerde de sol kenardan ölçülür.
    // Yer dış kutudadır: `direction` verilen kutunun kendi başlangıç/bitiş boşluğu da o yöne döner.
    kisi: { direction: 'ltr', width: G, height: Y },
    yer: { marginStart: -8, marginEnd: -36 },
    yerSagda: { marginStart: 0, marginEnd: -42 },
    cep: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
    telefon: { position: 'absolute', left: -5, top: -9.5, width: 10, height: 19, borderRadius: 2, borderWidth: 1, borderColor: '#FFFFFF' },
    yan: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingEnd: 12 },
    ust: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
    yazi: { fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
    sayi: { fontSize: 88, lineHeight: 96, fontWeight: '800', fontVariant: ['tabular-nums'] },
    cizgiler: { flexDirection: 'row', gap: 6, height: 20, alignItems: 'center' },
});
