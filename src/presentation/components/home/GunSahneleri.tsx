/**
 * Güne özel kartların sahneleri. Kart açılınca BİR KEZ oynar (ana ekranda döngü yok):
 * bayram sabahı güneş caminin ardından doğar, teravihte minareler arasındaki mahya ışık ışık yanar,
 * teşrikte 23 vaktin sıradaki noktası belirir. Dekoratiftir; ekran okuyucudan gizlidir.
 */
import * as React from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useRenkler } from '../../../core/theme';
import { TESRIK_VAKIT_SAYISI } from '../../../core/ozelGun/tesrik';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';

const EN = 116;
const BOY = 88;

/** 0→1, bir kez; "Animasyonları azalt"ta doğrudan son kare. */
function useBirKez(sure: number): Animated.Value {
    const azalt = useHareketAzalt();
    const deger = React.useRef(new Animated.Value(0)).current;
    React.useEffect(() => {
        if (azalt) {
            deger.setValue(1);
            return;
        }
        const a = Animated.timing(deger, { toValue: 1, duration: sure, easing: Easing.out(Easing.cubic), useNativeDriver: true });
        a.start();
        return () => a.stop();
    }, [azalt, deger, sure]);
    return deger;
}

const Cerceve: React.FC<{ children: React.ReactNode; zemin: string }> = ({ children, zemin }) => (
    <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ width: EN, height: BOY, borderRadius: 16, overflow: 'hidden', backgroundColor: zemin }}
    >
        {children}
    </View>
);

/** Kubbe, iki yanında şerefeli ve külahlı minare. */
const Cami: React.FC<{ renk: string }> = ({ renk }) => (
    <Svg width={EN} height={BOY} style={{ position: 'absolute' }}>
        <Path
            fill={renk}
            d="M0 88V80H17V40H15.5V36H17V22L20 11L23 22V36H24.5V40H23V80H33V68Q33 63 38 62Q41 45 57 41.5V36H59V41.5Q75 45 78 62Q83 63 83 68V80H93V40H91.5V36H93V22L96 11L99 22V36H100.5V40H99V80H116V88Z"
        />
    </Svg>
);

export const BayramSahnesi: React.FC = () => {
    const renkler = useRenkler();
    const t = useBirKez(1600);
    return (
        <Cerceve zemin={renkler.uyari + '26'}>
            <Animated.View style={{ position: 'absolute', left: 36, top: 12, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [46, 0] }) }] }}>
                <Svg width={44} height={44}>
                    <Circle cx={22} cy={22} r={22} fill={renkler.uyari} opacity={0.35} />
                    <Circle cx={22} cy={22} r={15} fill={renkler.uyari} />
                </Svg>
            </Animated.View>
            <Cami renk={renkler.birincil} />
        </Cerceve>
    );
};

const ISIKLAR = Array.from({ length: 9 }, (_, i) => {
    const x = (i + 1) / 10;
    return { x: 23 + 70 * x, y: 26 + 10 * 4 * x * (1 - x) };
});

export const TeravihSahnesi: React.FC = () => {
    const renkler = useRenkler();
    const t = useBirKez(1800);
    return (
        <Cerceve zemin={renkler.birincil + '1F'}>
            <Svg width={EN} height={BOY} style={{ position: 'absolute' }}>
                <Path d="M62 5A8 8 0 1 0 66 17A6.5 6.5 0 1 1 62 5Z" fill={renkler.uyari} />
            </Svg>
            <Cami renk={renkler.birincil} />
            {ISIKLAR.map((i, k) => (
                <Animated.View
                    key={i.x}
                    style={{
                        position: 'absolute',
                        left: i.x - 2,
                        top: i.y - 2,
                        width: 4,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: renkler.uyari,
                        opacity: t.interpolate({ inputRange: [k / 10, (k + 1) / 10], outputRange: [0.15, 1], extrapolate: 'clamp' }),
                    }}
                />
            ))}
        </Cerceve>
    );
};

/** 5 gün × 5 vakit: geçen vakitler dolu, sıradaki halkalı. */
export const TesrikSahnesi: React.FC<{ sira: number }> = ({ sira }) => {
    const renkler = useRenkler();
    const t = useBirKez(700);
    return (
        <View
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={{ height: 70, flexDirection: 'column', flexWrap: 'wrap', width: 70 }}
        >
            {Array.from({ length: TESRIK_VAKIT_SAYISI }, (_, k) => {
                const simdi = k + 1 === sira;
                return (
                    <View key={k} style={{ width: 14, height: 14, alignItems: 'center', justifyContent: 'center' }}>
                        <Animated.View
                            style={{
                                width: simdi ? 14 : 8,
                                height: simdi ? 14 : 8,
                                borderRadius: 7,
                                borderWidth: simdi ? 3 : 0,
                                borderColor: renkler.birincil,
                                backgroundColor: simdi ? renkler.kartArkaplan : k + 1 < sira ? renkler.birincil : renkler.sinir,
                                transform: simdi ? [{ scale: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.3, 1.25, 1] }) }] : [],
                            }}
                        />
                    </View>
                );
            })}
        </View>
    );
};
