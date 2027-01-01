/**
 * İzin kartının üst yarısı: iznin açtığı işin kendisi (bildirimin düşmesi, telefonun susması).
 * Resim dışında yeni metin yoktur; yazılar sözlükte zaten olan vakit adları ve kısa etiketlerdir.
 * Dekoratiftir: ekran okuyucu başlıkla cümleyi okur. Girişte BİR KEZ oynar.
 */
import * as React from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import type { IzinTuru } from '../../../core/cihaz/izinTurleri';
import { bicim } from '../../../core/dil/aktifDil';
import { dakikaKisa } from '../../../core/dil/sure';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { useMetin } from '../../hooks/useMetin';
import { KabeSimgesi } from '../../screens/KibleSayfasi/KabeSimgesi';
import { EGRI, YAY } from '../hareket/sureler';

/** Sahne 360×240 birimle çizilir, kartın enine göre ölçeklenir. */
const EN = 360;
const BOY = 240;
const YESIL = '#2e7d32';
const KOYU = '#1d2420';

const RESIMLER: Partial<Record<IzinTuru, ImageSourcePropType>> = {
    bildirim: require('../../../../assets/bildirim/ikindi.jpg'),
    konum: require('../../../../assets/bildirim/konum.jpg'),
    cami: require('../../../../assets/bildirim/yol_ikindi.jpg'),
    yol: require('../../../../assets/bildirim/kusluk.jpg'),
    dnd: require('../../../../assets/duvar-anlar/namazda.webp'),
    kible: require('../../../../assets/bildirim/kusluk.jpg'),
    takvim: require('../../../../assets/bildirim/ogle.jpg'),
    takvimEkle: require('../../../../assets/bildirim/ogle.jpg'),
    alarm: require('../../../../assets/bildirim/sahur.jpg'),
    tamEkran: require('../../../../assets/bildirim/teheccud.jpg'),
    sayac: require('../../../../assets/bildirim/aksam.jpg'),
};
const ZEMIN: Partial<Record<IzinTuru, string>> = { qr: '#1e5160', yerelAg: '#2c3d63' };

/** Kodun noktaları (7×7, okunabilir bir kod değildir). */
const KOD = ['1110111', '1010101', '1110111', '0001000', '1110101', '1010011', '1110110'];

const KOSELER = 'M0 18V0h18M82 0h18v18M100 82v18H82M18 100H0V82';

/** TV, masası ve ekranındaki içerik. */
const Televizyon: React.FC<{ kaydir?: number; children?: React.ReactNode }> = ({ kaydir = 0, children }) => (
    <G x={kaydir}>
        <Rect x={78} y={42} width={204} height={122} rx={9} fill="#0b1116" />
        <Rect x={85} y={49} width={190} height={108} rx={4} fill="#eaf2ec" />
        <Path d="M130 164l-8 14M230 164l8 14" stroke="#0b1116" strokeWidth={6} strokeLinecap="round" />
        <Path d="M40 181h280" stroke="#7b5536" strokeWidth={7} strokeLinecap="round" />
        {children}
    </G>
);

export const IzinSahnesi: React.FC<{
    tur: IzinTuru;
    en: number;
    verildi: boolean;
    /** Kart yükselmeye başladı; hareket onunla başlar. */
    basla: boolean;
    /** Resim çizilmeye hazır (resmi olmayan sahne hemen hazırdır). */
    onHazir: () => void;
}> = ({ tur, en, verildi, basla, onHazir }) => {
    const m = useMetin();
    const azalt = useHareketAzalt();
    const b = (n: number) => (n * en) / EN;
    const t = React.useRef(new Animated.Value(azalt ? 1 : 0)).current;
    const onay = React.useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        if (!RESIMLER[tur]) onHazir();
    }, [onHazir, tur]);

    React.useEffect(() => {
        if (azalt) {
            t.setValue(1);
            return;
        }
        t.setValue(0);
        if (!basla) return;
        const a = Animated.timing(t, { toValue: 1, duration: 700, delay: 380, easing: EGRI.giris, useNativeDriver: true });
        a.start();
        return () => a.stop();
    }, [azalt, basla, t, tur]);

    React.useEffect(() => {
        if (!verildi) return;
        if (azalt) onay.setValue(1);
        else Animated.spring(onay, { toValue: 1, ...YAY }).start();
    }, [azalt, onay, verildi]);

    const gel = { opacity: t, transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] };
    const dus = { transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-b(110), 0] }) }] };
    const kay = { transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-b(240), 0] }) }] };
    const sira = (bas: number) => ({ opacity: t.interpolate({ inputRange: [bas, Math.min(1, bas + 0.25)], outputRange: [0, 1], extrapolate: 'clamp' as const }) });

    const yazi = (metin: string, boyut: number, renk = KOYU, kalin = true) => (
        <Text allowFontScaling={false} numberOfLines={1} style={{ fontSize: b(boyut), fontWeight: kalin ? '700' : '400', color: renk, flexShrink: 1 }}>
            {metin}
        </Text>
    );
    const hap = (ikon: string, metin: string, yer: ViewStyle, hareket: object = gel) => (
        <Animated.View style={[st.hap, st.golge, { maxWidth: b(330), gap: b(8), borderRadius: b(40), paddingVertical: b(8), paddingHorizontal: b(15) }, yer, hareket]}>
            <FontAwesome5 name={ikon} size={b(15)} color={YESIL} solid />
            {yazi(metin, 15)}
        </Animated.View>
    );
    const kartcik = (ikon: string, baslik: string, alt: string, sag?: string) => (
        <Animated.View
            style={[st.hap, st.golge, { left: b(22), right: b(22), top: b(22), gap: b(11), borderRadius: b(18), paddingVertical: b(12), paddingHorizontal: b(14) }, dus]}
        >
            <View style={{ width: b(36), height: b(36), borderRadius: b(10), backgroundColor: YESIL, alignItems: 'center', justifyContent: 'center' }}>
                <FontAwesome5 name={ikon} size={b(18)} color="#fff" solid />
            </View>
            <View style={{ flex: 1 }}>
                {yazi(baslik, 15.5)}
                {yazi(alt, 14, '#525a55', false)}
            </View>
            {sag ? yazi(sag, 17) : null}
        </Animated.View>
    );
    const cizim = (icerik: React.ReactNode) => (
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${EN} ${BOY}`}>
            {icerik}
        </Svg>
    );
    const vakit = m.vakit.adlar;

    const toplanti = () => kartcik('calendar-alt', '13:00 - 15:30', vakit.ogle);
    const katmanlar: Record<IzinTuru, () => React.ReactNode> = {
        bildirim: () => kartcik('mosque', bicim(m.otomasyon.vakitGirdiBasligi, { ad: vakit.ikindi }), m.ortak.marka, '15:18'),
        // Resim gecedir (ay, ışıklı cami).
        konum: () => hap('map-marker-alt', `${vakit.yatsi} 20:15`, { left: b(22), top: b(22) }),
        cami: () => hap('bell-slash', m.cami.ios.telefonSessiz, { left: b(22), bottom: b(80) }, kay),
        yol: () => (
            <>
                {cizim(
                    <>
                        <Path d="M62 190C120 120 225 232 296 132" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
                        <Circle cx={62} cy={190} r={8} fill="#fff" />
                        <Circle cx={296} cy={132} r={8} fill="#ff5a4f" stroke="#fff" strokeWidth={4} />
                    </>,
                )}
                {hap('clock', `${vakit.ikindi} 15:18`, { left: b(18), bottom: b(68) }, sira(0))}
                {hap('map-marker-alt', `${vakit.ikindi} 15:30`, { right: b(18), top: b(58) }, sira(0.6))}
            </>
        ),
        dnd: () => hap('moon', m.cami.ios.telefonSessiz, { left: b(22), top: b(28) }),
        kible: () => (
            <>
                {cizim(
                    <G x={40} y={30} scaleX={2.8} scaleY={1.8}>
                        <Path d={KOSELER} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
                    </G>,
                )}
                <Animated.View
                    style={[{ position: 'absolute', left: b(135), top: b(75), width: b(90), height: b(90), borderRadius: b(45), backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }, gel]}
                >
                    <KabeSimgesi boyut={b(70)} kontur="#fff" />
                </Animated.View>
            </>
        ),
        qr: () => (
            <>
                {cizim(
                    <>
                        <Rect y={181} width={EN} height={59} fill="#173e4a" />
                        <Televizyon>
                            {KOD.flatMap((satir, y) =>
                                [...satir].map((n, x) => (n === '1' ? <Rect key={`${x}-${y}`} x={149 + x * 9} y={72 + y * 9} width={9} height={9} fill="#14202a" /> : null)),
                            )}
                        </Televizyon>
                        <G x={130} y={53}>
                            <Path d={KOSELER} fill="none" stroke={YESIL} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
                        </G>
                    </>,
                )}
                <Animated.View
                    style={{
                        position: 'absolute', left: b(138), top: b(101), width: b(84), height: b(4), borderRadius: b(2), backgroundColor: '#4caf50',
                        transform: [{ translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-b(34), b(34), 0], easing: Easing.inOut(Easing.quad) }) }],
                    }}
                />
            </>
        ),
        yerelAg: () => (
            <>
                {cizim(
                    <>
                        <Rect y={181} width={EN} height={59} fill="#212f4e" />
                        <Televizyon kaydir={36} />
                        <Rect x={26} y={104} width={38} height={74} rx={8} fill="#0b1116" />
                        <Rect x={30} y={109} width={30} height={64} rx={4} fill="#4caf50" />
                    </>,
                )}
                <View style={{ position: 'absolute', left: b(121), top: b(49), width: b(190), height: b(108), alignItems: 'center', justifyContent: 'center' }}>
                    {yazi(vakit.ikindi, 17, YESIL)}
                    {yazi('15:18', 31, '#14202a')}
                </View>
                {['M72 126q12 12 0 30', 'M84 114q24 24 0 54', 'M97 103q34 36 0 76'].map((d, i) => (
                    <Animated.View key={d} style={[StyleSheet.absoluteFill, sira(i * 0.3)]}>
                        {cizim(<Path d={d} fill="none" stroke="#ffd777" strokeWidth={6} strokeLinecap="round" />)}
                    </Animated.View>
                ))}
            </>
        ),
        takvim: toplanti,
        takvimEkle: toplanti,
        alarm: () => (
            <Animated.View style={[{ position: 'absolute', left: b(22), top: b(30) }, gel]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: b(8) }}>
                    <FontAwesome5 name="bell" size={b(18)} color="#fff" solid />
                    {yazi(m.oruc.alarmAdi, 19, '#fff', false)}
                </View>
                {yazi('05:15', 56, '#fff')}
            </Animated.View>
        ),
        tamEkran: () => (
            <Animated.View
                style={[{ position: 'absolute', left: b(122), top: b(16), width: b(116), height: b(240), borderRadius: b(18), backgroundColor: '#050a14', padding: b(7) }, gel]}
            >
                <View style={{ flex: 1, borderRadius: b(12), backgroundColor: YESIL, alignItems: 'center', paddingTop: b(38) }}>
                    <FontAwesome5 name="bell" size={b(18)} color="#fff" solid />
                    {yazi('04:30', 36, '#fff')}
                    <View style={{ marginTop: b(22), borderRadius: b(15), backgroundColor: '#fff', paddingVertical: b(6), paddingHorizontal: b(14), maxWidth: b(94) }}>
                        {yazi(m.kaza.defter.kildim, 14, '#1b5e20')}
                    </View>
                </View>
            </Animated.View>
        ),
        sayac: () => (
            <Animated.View
                style={[st.hap, { left: b(22), right: b(22), top: b(26), height: b(46), borderRadius: b(23), backgroundColor: '#07090d', justifyContent: 'space-between', paddingHorizontal: b(14), gap: b(8) }, gel]}
            >
                {yazi('17:58', 15, '#fff')}
                <View style={[st.sira, { flexShrink: 1, gap: b(6), borderRadius: b(16), backgroundColor: '#4caf50', paddingVertical: b(4), paddingHorizontal: b(13) }]}>
                    <FontAwesome5 name="mosque" size={b(13)} color="#0b210c" solid />
                    {yazi(`${vakit.aksam} ${dakikaKisa(66)}`, 14, '#0b210c')}
                </View>
                <FontAwesome5 name="battery-three-quarters" size={b(15)} color="#fff" solid />
            </Animated.View>
        ),
    };

    return (
        <View
            style={{ width: en, height: (en * BOY) / EN, overflow: 'hidden', backgroundColor: ZEMIN[tur] ?? '#17456a' }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
        >
            {RESIMLER[tur] ? <Image source={RESIMLER[tur]} style={tur === 'dnd' ? st.dikResim : st.resim} resizeMode="cover" fadeDuration={0} onLoadEnd={onHazir} /> : null}
            {katmanlar[tur]()}
            <Animated.View
                style={{
                    position: 'absolute', right: b(16), bottom: b(14), width: b(46), height: b(46), borderRadius: b(23), borderWidth: b(4), borderColor: '#fff',
                    backgroundColor: '#4caf50', alignItems: 'center', justifyContent: 'center', opacity: onay, transform: [{ scale: onay }],
                }}
            >
                <FontAwesome5 name="check" size={b(19)} color="#fff" />
            </Animated.View>
        </View>
    );
};

const st = StyleSheet.create({
    resim: { position: 'absolute', width: '100%', height: '100%' },
    // Dik duvar kâğıdı: pencere ve seccade alt uçtadır, ortadan kırpılınca sahne boş kalır.
    dikResim: { position: 'absolute', bottom: 0, width: '100%', height: undefined, aspectRatio: 1080 / 2400 },
    sira: { flexDirection: 'row', alignItems: 'center' },
    hap: { position: 'absolute', flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff' },
    golge: { elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
});
