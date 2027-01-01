/**
 * Seccade: tam ekran ölçüsünde kilim, mihrabı saydam (içeri oradan girilir). `serim` 0 → 1 rulodan açar;
 * `donusum` ile küçülür, döner, içeri girilir. Resimler `scripts/seccade-uret.cjs` ile üretilir.
 * Yalnız transform + opaklık (native driver): açılış, JS meşgulken de akar.
 */
import * as React from 'react';
import { Animated, Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';

export type SeccadeVakti = 'imsak' | 'ogle' | 'ikindi' | 'aksam' | 'yatsi';

const KILIM: Record<SeccadeVakti, ImageSourcePropType> = {
    imsak: require('../../../../assets/seccade/kilim-imsak.webp'),
    ogle: require('../../../../assets/seccade/kilim-ogle.webp'),
    ikindi: require('../../../../assets/seccade/kilim-ikindi.webp'),
    aksam: require('../../../../assets/seccade/kilim-aksam.webp'),
    yatsi: require('../../../../assets/seccade/kilim-yatsi.webp'),
};
const RULO: Record<SeccadeVakti, ImageSourcePropType> = {
    imsak: require('../../../../assets/seccade/rulo-imsak.webp'),
    ogle: require('../../../../assets/seccade/rulo-ogle.webp'),
    ikindi: require('../../../../assets/seccade/rulo-ikindi.webp'),
    aksam: require('../../../../assets/seccade/rulo-aksam.webp'),
    yatsi: require('../../../../assets/seccade/rulo-yatsi.webp'),
};
const MIHRAP: ImageSourcePropType = require('../../../../assets/seccade/mihrap.webp');

/** Resim ölçüsü 360 x 780; püskül alttan ve üstten 26 taşar. */
const PUSKUL_ORANI = 26 / 780;
const RULO_ORANI = 58 / 360;
/** Mihrabın ortası: büyütme ve dönme buradan, içeri girince ekranı boşluk kaplar. */
export const MIHRAP_ORTASI = '48.7%';
export const MIHRAP_GENISLIGI = 196 / 360;
/** Rulo hâlindeki açıklık (kapalıyken görünen dip). */
export const RULO_HALI = 0.03;

type Deger = number | string | Animated.Value | Animated.AnimatedInterpolation<number | string>;
type Donusum = Record<string, Deger>[];

interface SeccadeProps {
    vakit: SeccadeVakti;
    genislik: number;
    yukseklik: number;
    /** 0 rulo, 1 serili. */
    serim: Animated.Value;
    donusum?: Donusum;
    /** Mihrabın içi dolu mu (arkasında girilecek ekran yokken). */
    dolguOpakligi?: Animated.Value | Animated.AnimatedInterpolation<number>;
    onYuklendi?: () => void;
    style?: StyleProp<ViewStyle>;
}

export const Seccade: React.FC<SeccadeProps> = ({ vakit, genislik, yukseklik, serim, donusum, dolguOpakligi, onYuklendi, style }) => {
    const puskul = yukseklik * PUSKUL_ORANI;
    const boy = yukseklik + 2 * puskul;
    const rulo = genislik * RULO_ORANI;
    const resim = { position: 'absolute' as const, top: 0, left: 0, width: genislik, height: boy };
    return (
        <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
                { width: genislik, height: yukseklik, transformOrigin: ['50%', MIHRAP_ORTASI, 0] },
                style,
                donusum ? { transform: donusum } : null,
            ]}
        >
            {/* Dış kap yukarıdan kayar, içi aynı kadar geri kayar: kilim yerinde durur, alt kenarı iner. */}
            <Animated.View
                style={{
                    position: 'absolute',
                    top: -puskul,
                    left: 0,
                    width: genislik,
                    height: boy,
                    overflow: 'hidden',
                    transform: [{ translateY: serim.interpolate({ inputRange: [0, 1], outputRange: [-yukseklik, 0] }) }],
                }}
            >
                <Animated.View style={[resim, { transform: [{ translateY: serim.interpolate({ inputRange: [0, 1], outputRange: [yukseklik, 0] }) }] }]}>
                    <Image source={KILIM[vakit]} style={resim} resizeMode="stretch" fadeDuration={0} onLoad={onYuklendi} onError={onYuklendi} />
                    {dolguOpakligi !== undefined ? (
                        <Animated.View style={[StyleSheet.absoluteFill, { opacity: dolguOpakligi }]}>
                            <Image source={MIHRAP} style={resim} resizeMode="stretch" fadeDuration={0} />
                        </Animated.View>
                    ) : null}
                </Animated.View>
            </Animated.View>
            <Animated.View
                style={{
                    position: 'absolute',
                    top: 0,
                    left: -genislik * 0.015,
                    width: genislik * 1.03,
                    height: rulo,
                    transformOrigin: ['50%', '0%', 0],
                    opacity: serim.interpolate({ inputRange: [0, 0.985, 1], outputRange: [1, 1, 0] }),
                    transform: [
                        { translateY: serim.interpolate({ inputRange: [0, 1], outputRange: [-rulo * 0.25, yukseklik - rulo * 0.25] }) },
                        // Açıldıkça rulo incelir.
                        { scaleY: serim.interpolate({ inputRange: [0, 1], outputRange: [1.15, 0.4] }) },
                    ],
                }}
            >
                <View style={{ flex: 1 }}>
                    <Image source={RULO[vakit]} style={{ width: '100%', height: '100%' }} resizeMode="stretch" fadeDuration={0} />
                </View>
            </Animated.View>
        </Animated.View>
    );
};
