/** "Bize yazın" ailesinin çizimleri: zarf ve cami kapısı. Dekoratiftir, anlamı yanındaki metin taşır. */
import * as React from 'react';
import { Animated } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useRenkler } from '../../../core/theme';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { YAY } from '../hareket/sureler';

/** Resim bir kez yayla oturur. */
const Giris: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const azalt = useHareketAzalt();
    const t = React.useRef(new Animated.Value(0)).current;
    React.useEffect(() => {
        if (azalt) {
            t.setValue(1);
            return;
        }
        const a = Animated.spring(t, { toValue: 1, ...YAY });
        a.start();
        return () => a.stop();
    }, [azalt, t]);
    return (
        <Animated.View
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={{ opacity: t, transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}
        >
            {children}
        </Animated.View>
    );
};

export const ZarfResmi: React.FC<{ onayli?: boolean }> = ({ onayli = false }) => {
    const { birincil, birincilAcik, birincilKoyu, birincilMetin } = useRenkler();
    return (
        <Giris>
            <Svg width={170} height={120} viewBox="0 0 170 120">
                <Rect x={5} y={24} width={160} height={92} rx={14} fill={birincilAcik} />
                <Path d="M8 32 85 86 162 32" fill="none" stroke={birincil} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                {onayli ? (
                    <>
                        <Circle cx={138} cy={24} r={22} fill={birincilKoyu} />
                        <Path d="m128 24 7 8 13-15" fill="none" stroke={birincilMetin} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
                    </>
                ) : null}
            </Svg>
        </Giris>
    );
};

/** Ahşap ve pirinç: kapının kendi malzemesi, temayla değişmez. */
const KAPI = { ahsap: '#6D4C41', ahsapKoyu: '#4E342E', ahsapAcik: '#8D6E63', pirinc: '#FFD54F' };

export const KapiResmi: React.FC = () => {
    const { birincil, birincilAcik } = useRenkler();
    return (
        <Giris>
            <Svg width={171} height={189} viewBox="0 0 190 210">
                <Path d="M20 204V92C20 48 58 22 95 6c37 16 75 42 75 86v112z" fill={birincilAcik} />
                <Path d="M36 204V96c0-34 30-55 59-69 29 14 59 35 59 69v108z" fill={KAPI.ahsap} />
                <Path d="M95 27v177" stroke={KAPI.ahsapKoyu} strokeWidth={4} />
                <Path d="M50 108c0-22 15-34 33-44v52H50zM140 108c0-22-15-34-33-44v52h33zM50 132h33v54H50zM107 132h33v54h-33z" fill={KAPI.ahsapAcik} />
                <Circle cx={88} cy={126} r={4.5} fill={KAPI.pirinc} />
                <Circle cx={102} cy={126} r={4.5} fill={KAPI.pirinc} />
                <Path d="M8 204h174" stroke={birincil} strokeWidth={8} strokeLinecap="round" />
            </Svg>
        </Giris>
    );
};
