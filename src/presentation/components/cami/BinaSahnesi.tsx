/**
 * Örnek binanın kesiti: hassas algılama seçimlerinin SONUCU burada görünür. Parlak odalar
 * telefonun mescit sayacağı yerlerdir; Wi-Fi açılınca yan odalar, Kat açılınca öbür katlar söner.
 *
 * Çizim (SVG) durağandır ve bir kez kurulur; hareket yalnız üstündeki katmanların opaklığıdır
 * (native sürücü). Dört katlı, üç odalı bina gerçek binayı göstermez, seçimin farkını anlatır.
 */
import * as React from 'react';
import { Animated, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useRenkler } from '../../../core/theme';
import { useMetin } from '../../hooks/useMetin';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { SOLDAN_SAGA } from '../common/yon';
import { EGRI } from '../hareket/sureler';

const EN = 390;
const BOY = 236;
const ZEMIN = 158;
const KAT = 4;
const ODA = 3;
const ODA_EN = 104;
const ODA_BOY = 43.7;
const odaX = (o: number) => 36 + o * 107.1;
const odaY = (k: number) => 18 + k * 46.8;

const GECIS_MS = 320;
/** Anahtar açılınca: önce bütün bina parlar, Wi-Fi odayı, basınç katı eler. */
const WIFI_ELER_MS = 850;
const KAT_ELER_MS = 1650;

/** Mescidin gerçek eşyaları (halı, çini, mihrap, ayakkabılık): temadan bağımsız nesne renkleri. */
const ESYA = { hali: '#A3423A', haliDesen: '#E7C27B', cini: '#2F7F86', nis: '#D9B871', raf: '#A77A4F', lamba: '#FFD27A', yaprak: '#6FAE73', saksi: '#B98055' };

interface Props {
    wifi: boolean;
    kat: boolean;
    /** Yer tanındı: mescidin ışığı yanar. */
    tanindi: boolean;
    /** Değeri değişince sahne baştan oynar (anahtar yeni açıldı); 0 → son hâl hemen. */
    oynat: number;
}

const Masa: React.FC<{ x: number; renk: string; ekran: string }> = ({ x, renk, ekran }) => (
    <G x={x}>
        <Rect y={62} width={52} height={3.4} rx={1.5} fill={renk} />
        <Path d="M4 65V84M48 65V84" stroke={renk} strokeWidth={2.4} />
        <Rect x={6} y={42} width={23} height={15} rx={2} fill={renk} />
        <Rect x={8} y={44} width={19} height={11} rx={1} fill={ekran} />
        <Path d="M17 57v5" stroke={renk} strokeWidth={3} />
    </G>
);

const Bitki: React.FC<{ x: number; y?: number }> = ({ x, y = 84 }) => (
    <G x={x} y={y}>
        <Path d="M0 -12c-9-5-9-15-6-22 6 4 8 12 6 22c-1-12 3-20 9-23 2 9-1 18-9 23c4-7 9-9 14-9-1 6-7 10-14 9" fill={ESYA.yaprak} />
        <Path d="M-6 -13h12l-2 13h-8z" fill={ESYA.saksi} />
    </G>
);

const Mescit: React.FC = () => (
    <G>
        <Rect y={50} width={200} height={34} fill={ESYA.cini} opacity={0.2} />
        {[14, 34, 54, 74, 94, 114, 134].map((x) => (
            <Path key={x} d={`M${x + 34} 57l4 4-4 4-4-4z`} fill={ESYA.cini} opacity={0.55} />
        ))}
        <Path d="M0 49H200" stroke={ESYA.cini} strokeWidth={2} opacity={0.6} />
        <Path d="M0 84V30c10 2 19 11 20 23v31z" fill={ESYA.nis} />
        <Path d="M0 84V37c7 2 14 9 15 18v29z" fill={ESYA.cini} />
        <Rect x={20} y={79} width={132} height={5} fill={ESYA.hali} />
        {[30, 64, 98].map((x) => (
            <Path key={x} d={`M${x} 84v-5h20v5`} stroke={ESYA.haliDesen} strokeWidth={1.6} fill="none" />
        ))}
        <Rect x={158} y={52} width={32} height={32} rx={2} fill={ESYA.raf} />
        <Path d="M163 60.6h9M176 60.6h9M163 71.6h9" stroke="#2B2F36" strokeWidth={3.6} strokeLinecap="round" />
        <Path d="M110 0v12M90 19h40M110 12l-20 7M110 12l20 7" stroke={ESYA.nis} strokeWidth={1.7} fill="none" />
    </G>
);

export const BinaSahnesi: React.FC<Props> = React.memo(({ wifi, kat, tanindi, oynat }) => {
    const renkler = useRenkler();
    const m = useMetin().cami.hassas;
    const azalt = useHareketAzalt();
    const [olcu, setOlcu] = React.useState({ en: 0, boy: 0 });
    // Yan odalar (aynı kat), üst odalar (aynı sütun), çaprazdakiler: 1 = mescit sayılır.
    const yan = React.useRef(new Animated.Value(wifi ? 0 : 1)).current;
    const ust = React.useRef(new Animated.Value(kat ? 0 : 1)).current;
    const capraz = React.useRef(new Animated.Value(wifi || kat ? 0 : 1)).current;
    const isik = React.useRef(new Animated.Value(tanindi ? 1 : 0)).current;
    const oynatilan = React.useRef(0);

    React.useEffect(() => {
        const git = (w: boolean, k: boolean) =>
            Animated.parallel(
                ([[yan, w], [ust, k], [capraz, w || k]] as const).map(([d, elendi]) =>
                    Animated.timing(d, { toValue: elendi ? 0 : 1, duration: azalt ? 0 : GECIS_MS, easing: EGRI.giris, useNativeDriver: true })
                )
            ).start();
        if (oynat === oynatilan.current || azalt) {
            oynatilan.current = oynat;
            git(wifi, kat);
            return;
        }
        oynatilan.current = oynat;
        [yan, ust, capraz].forEach((d) => d.setValue(1));
        const z1 = setTimeout(() => git(wifi, false), WIFI_ELER_MS);
        const z2 = setTimeout(() => git(wifi, kat), KAT_ELER_MS);
        return () => {
            clearTimeout(z1);
            clearTimeout(z2);
        };
    }, [wifi, kat, oynat, azalt, yan, ust, capraz]);

    React.useEffect(() => {
        Animated.timing(isik, { toValue: tanindi ? 1 : 0, duration: azalt ? 0 : 700, easing: EGRI.giris, useNativeDriver: true }).start();
    }, [tanindi, azalt, isik]);

    const o = Math.min(olcu.en / EN, olcu.boy / BOY) || 0;
    const sol = (olcu.en - EN * o) / 2;
    const ustBosluk = (olcu.boy - BOY * o) / 2;

    const mobilya = renkler.metinIkincil + '99';
    const cizim = React.useMemo(
        () => (
            <>
                <Rect x={30} y={12} width={330} height={194} rx={5} fill={renkler.kartArkaplan} stroke={renkler.sinir} strokeWidth={1.5} />
                <Bitki x={17} y={ZEMIN} />
                <Bitki x={374} y={ZEMIN} />
                {Array.from({ length: KAT * ODA }, (_, i) => {
                    const k = Math.floor(i / ODA);
                    const s = i % ODA;
                    const cesit = (k * 2 + s) % 4;
                    return (
                        <G key={i} x={odaX(s)} y={odaY(k)} scale={0.52}>
                            <Rect width={200} height={84} rx={3} fill={renkler.arkaplan} stroke={renkler.sinir} strokeWidth={1.5} />
                            {k === KAT - 1 && s === 0 ? (
                                <Mescit />
                            ) : (
                                <>
                                    {k < KAT - 1 ? <Rect x={cesit % 2 ? 20 : 112} y={12} width={56} height={26} rx={2} fill={renkler.durum.bilgi + '33'} /> : null}
                                    <Masa x={cesit === 1 ? 84 : cesit === 0 ? 20 : 66} renk={mobilya} ekran={renkler.kartArkaplan} />
                                    {cesit === 0 ? <Masa x={108} renk={mobilya} ekran={renkler.kartArkaplan} /> : <Bitki x={cesit === 1 ? 172 : 24} />}
                                </>
                            )}
                        </G>
                    );
                })}
            </>
        ),
        [renkler, mobilya]
    );

    const oda = (k: number, s: number, parlak: boolean) => (
        <View
            key={`${k}-${s}`}
            style={{
                position: 'absolute',
                left: odaX(s) * o,
                top: odaY(k) * o,
                width: ODA_EN * o,
                height: ODA_BOY * o,
                borderRadius: 3,
                ...(parlak ? { backgroundColor: renkler.birincil + '4D', borderWidth: 2, borderColor: renkler.birincil } : { backgroundColor: renkler.kartArkaplan + 'BF' }),
            }}
        />
    );
    const grup = (d: Animated.Value, odalar: [number, number][]) => (
        <>
            <Animated.View style={{ position: 'absolute', opacity: d.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>{odalar.map(([k, s]) => oda(k, s, false))}</Animated.View>
            <Animated.View style={{ position: 'absolute', opacity: d }}>{odalar.map(([k, s]) => oda(k, s, true))}</Animated.View>
        </>
    );

    return (
        <View
            testID="bina-sahnesi"
            style={[{ flex: 1, backgroundColor: renkler.arkaplan, overflow: 'hidden' }, SOLDAN_SAGA]}
            onLayout={(e: LayoutChangeEvent) => {
                const { width, height } = e.nativeEvent.layout;
                setOlcu({ en: width, boy: height });
            }}
            accessible
            accessibilityRole="image"
            accessibilityLabel={m.binaErisim}
        >
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: renkler.durum.bilgi + '14' }} />
            <View
                style={{
                    position: 'absolute', left: 0, right: 0, bottom: 0, top: ustBosluk + ZEMIN * o,
                    backgroundColor: renkler.sinir, borderTopWidth: 2, borderTopColor: renkler.metinIkincil + '66',
                }}
            />
            {o > 0 ? (
                <View style={{ position: 'absolute', left: sol, top: ustBosluk, width: EN * o, height: BOY * o }}>
                    <Svg width={EN * o} height={BOY * o} viewBox={`0 0 ${EN} ${BOY}`}>
                        {cizim}
                    </Svg>
                    {grup(ust, [[0, 0], [1, 0], [2, 0]])}
                    {grup(yan, [[3, 1], [3, 2]])}
                    {grup(capraz, [[0, 1], [0, 2], [1, 1], [1, 2], [2, 1], [2, 2]])}
                    <Animated.View style={{ position: 'absolute', opacity: isik.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                        {oda(KAT - 1, 0, true)}
                    </Animated.View>
                    <Animated.View
                        style={{ position: 'absolute', left: odaX(0) * o, top: odaY(KAT - 1) * o, opacity: isik, borderWidth: 2, borderColor: renkler.birincil, borderRadius: 3, overflow: 'hidden' }}
                    >
                        <Svg width={ODA_EN * o - 4} height={ODA_BOY * o - 4} viewBox="0 0 200 84" preserveAspectRatio="xMidYMid slice">
                            <Defs>
                                <RadialGradient id="mescitIsigi" cx="110" cy="27" r="92" gradientUnits="userSpaceOnUse">
                                    <Stop offset="0" stopColor={ESYA.lamba} stopOpacity={0.9} />
                                    <Stop offset="1" stopColor={ESYA.lamba} stopOpacity={0} />
                                </RadialGradient>
                            </Defs>
                            <Circle cx={110} cy={27} r={92} fill="url(#mescitIsigi)" />
                            {[90, 110, 130].map((x) => (
                                <Line key={x} x1={x} y1={20} x2={x} y2={27} stroke={ESYA.lamba} strokeWidth={6} strokeLinecap="round" />
                            ))}
                        </Svg>
                    </Animated.View>
                </View>
            ) : null}
        </View>
    );
});
BinaSahnesi.displayName = 'BinaSahnesi';
