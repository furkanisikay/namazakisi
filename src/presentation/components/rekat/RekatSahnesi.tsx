/**
 * Rekât sayma sahnesi: seccadesinde duran kişi, cebindeki telefon ve titreşim halkaları.
 * Altındaki dört kutu kuralı sözsüz anlatır: birinci rekâtta bir, ikincide iki… titreşim.
 *
 * Sayım yokken sahne sırayla dört rekâtı oynatır; sürerken geçilenler dolar, gelinen çerçevelenir;
 * bitince kılınan farzın kutuları yanık durur.
 * Döngü kapısı `hareket/dongu.ts`; yalnız ölçek/opaklık, native sürücü. Dinlenme pozu eksiksiz.
 */
import * as React from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useRenkler } from '../../../core/theme';
import { useDonguAcik, useDonguAnimasyonu } from '../hareket/dongu';

const G = 200;
const Y = 176;
/** Telefonun (cebin) sahnedeki ortası. */
const CEP = { x: 118, y: 104 };
const HALKA = 64;
const KUTULAR = [1, 2, 3, 4] as const;

export interface RekatSahnesiProps {
    /** Süren sayımda gelinen rekât; sayım yoksa null. */
    rekat: number | null;
    /** Namazın rekât sayısı (sayım sürerken). */
    beklenen?: number;
    /** Az önce kılınan farzın rekât sayısı: kutuları yanık durur, sahne oynamaz. */
    sonuc?: number;
}

export const RekatSahnesi: React.FC<RekatSahnesiProps> = ({ rekat, beklenen = 4, sonuc }) => {
    const renkler = useRenkler();
    const acik = useDonguAcik() && rekat === null && !sonuc;
    const halka = React.useRef(new Animated.Value(0.5)).current;
    const kutu = React.useRef(KUTULAR.map(() => new Animated.Value(1))).current;

    useDonguAnimasyonu(
        acik,
        () => {
            const titre = () =>
                Animated.sequence([
                    Animated.timing(halka, { toValue: 0, duration: 1, useNativeDriver: true }),
                    Animated.timing(halka, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
                ]);
            const yak = (i: number, deger: number, sure: number) =>
                Animated.timing(kutu[i], { toValue: deger, duration: sure, useNativeDriver: true });
            return Animated.sequence([
                Animated.parallel(KUTULAR.map((_, i) => yak(i, 0.3, 240))),
                ...KUTULAR.map((n, i) =>
                    Animated.sequence([yak(i, 1, 160), ...Array.from({ length: n }, titre), Animated.delay(620)])
                ),
                Animated.delay(900),
            ]);
        },
        () => {
            halka.setValue(0.5);
            kutu.forEach((k) => k.setValue(1));
        }
    );

    const { birincil, metinIkincil, arkaplan, sinir } = renkler;
    const kutular = rekat === null ? KUTULAR.slice(0, sonuc || 4) : KUTULAR.slice(0, Math.max(1, Math.min(4, Math.max(beklenen, rekat))));

    return (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ alignItems: 'center' }}>
            <View style={{ width: G, height: Y }}>
                <Svg width={G} height={Y} viewBox={`0 0 ${G} ${Y}`}>
                    {/* Mihrap */}
                    <Path d="M38 160V74C38 40 72 22 100 8c28 14 62 32 62 66v86z" fill={birincil} opacity={0.1} />
                    <Path d="M38 160V74C38 40 72 22 100 8c28 14 62 32 62 66v86" fill="none" stroke={birincil} strokeWidth={2} opacity={0.35} />
                    {/* Seccade */}
                    <Ellipse cx={100} cy={161} rx={76} ry={10} fill={birincil} opacity={0.3} />
                    <Ellipse cx={100} cy={161} rx={60} ry={6.5} fill="none" stroke={birincil} strokeWidth={1.5} opacity={0.6} />
                    {/* Ayaklar */}
                    <Path d="M84 160v-7a7 7 0 0 1 14 0v7zM102 160v-7a7 7 0 0 1 14 0v7z" fill="#D9A47C" />
                    {/* Pantolon */}
                    <Path d="M80 96h40l-3 56h-14l-3-38-3 38H83z" fill="#4A5568" />
                    {/* Gömlek */}
                    <Path d="M100 48c14 0 24 6 26 18l3 34c0 3-2 5-5 5H76c-3 0-5-2-5-5l3-34c2-12 12-18 26-18z" fill="#F7F3EA" stroke="#D8D0BF" strokeWidth={1.2} />
                    {/* Bağlı eller */}
                    <Path d="M76 66c-4 10-3 17 4 20l22 1M124 66c4 10 3 15-4 18l-22 1" fill="none" stroke="#D8D0BF" strokeWidth={9} strokeLinecap="round" />
                    <Rect x={88} y={79} width={24} height={11} rx={5.5} fill="#D9A47C" />
                    {/* Baş, sakal, takke */}
                    <Path d="M94 40h12v10a6 6 0 0 1-12 0z" fill="#C98F66" />
                    <Circle cx={100} cy={32} r={13} fill="#D9A47C" />
                    <Path d="M87 33c0 10 5 14 13 14s13-4 13-14c-3 5-7 6-13 6s-10-1-13-6z" fill="#3B2F2A" />
                    <Path d="M87 29c0-9 5-14 13-14s13 5 13 14c-8-3-18-3-26 0z" fill="#FFFFFF" stroke="#D8D0BF" strokeWidth={1.2} />
                    {/* Cepteki telefon */}
                    <Rect x={CEP.x - 7} y={CEP.y - 3} width={14} height={24} rx={3} fill={birincil} stroke="#FFFFFF" strokeWidth={1.5} />
                </Svg>
                {[1, 0.62].map((boy) => (
                    <Animated.View
                        key={boy}
                        style={{
                            position: 'absolute',
                            left: CEP.x - (HALKA * boy) / 2,
                            top: CEP.y + 9 - (HALKA * boy) / 2,
                            width: HALKA * boy,
                            height: HALKA * boy,
                            borderRadius: HALKA,
                            borderWidth: 2.5,
                            borderColor: birincil,
                            opacity: halka.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0.15] }),
                            transform: [{ scale: halka.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.15] }) }],
                        }}
                    />
                ))}
            </View>
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
                {kutular.map((n, i) => {
                    const simdiki = rekat === null || n === Math.min(rekat, 4);
                    // Geçilen rekâtlar dolu kalır, yalnız gelinenin çerçevesi yanar.
                    const yanik = simdiki || n < (rekat ?? 0);
                    return (
                        <Animated.View
                            key={n}
                            testID={`rekat-kutu-${n}`}
                            style={{
                                width: 56,
                                marginHorizontal: 5,
                                paddingVertical: 7,
                                borderRadius: 14,
                                alignItems: 'center',
                                backgroundColor: yanik ? birincil + '20' : arkaplan,
                                borderWidth: 1,
                                borderColor: simdiki ? birincil : sinir,
                                // Hep bağlı kalır: sabit 1'e geçince native sürücünün son solukluğu ekranda kalıyordu.
                                opacity: kutu[i],
                            }}
                        >
                            <Text style={{ fontSize: 16, fontWeight: '700', color: yanik ? renkler.metin : metinIkincil }}>{n}</Text>
                            <View style={{ flexDirection: 'row', marginTop: 4 }}>
                                {Array.from({ length: n }, (_, j) => (
                                    <View
                                        key={j}
                                        style={{ width: 6, height: 6, borderRadius: 3, marginHorizontal: 1.5, backgroundColor: yanik ? birincil : metinIkincil }}
                                    />
                                ))}
                            </View>
                        </Animated.View>
                    );
                })}
            </View>
        </View>
    );
};
