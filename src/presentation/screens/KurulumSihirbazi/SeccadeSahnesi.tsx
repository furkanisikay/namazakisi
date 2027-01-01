/**
 * Kurulumun sahnesi: rulo hâlinde seccade parmakla çekilip serilir, konum bilinince kıbleye döner.
 * Pusula çalışıyorsa (konum izni + sensör) telefon çevrildikçe seccade kıblede kalır; pusula yoksa
 * çizim "telefonunuz güneye bakarken" diye söylenen sabit yönü gösterir.
 * Elle çekmek zorunlu değildir: alttaki düğmeler de aynı seccadeyi serer (`ser`).
 */
import * as React from 'react';
import { Animated, Easing, PanResponder, Platform, Text, useWindowDimensions, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { aciFarki } from '../../../core/kible/acilar';
import { useRenkler } from '../../../core/theme';
import type { KucukPoz } from '../../components/acilis/acilisDurumu';
import { RULO_HALI, Seccade } from '../../components/acilis/Seccade';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { useKible } from '../../hooks/useKible';
import { useMetin } from '../../hooks/useMetin';
import { KabeSimgesi } from '../KibleSayfasi/KabeSimgesi';

/** Çekilen yol / sahne yüksekliği → açıklık: ilk santimde direnir, sonra akar. */
export const cekmeAcikligi = (oran: number): number =>
    Math.min(0.97, RULO_HALI + (oran < 0.12 ? oran * 0.4 : 0.048 + (oran - 0.12) * 1.1));

const SECCADE_ORANI = 0.623;
const KABE = 46;
/** Kâbe ile seccadenin kıble ucu arasındaki boşluk. */
const KABE_ARALIGI = 6;
const YAZI_PAYI = 44;

/** Sahne alanına sığan seccade boyu; her açıya döndüğünde Kâbe ile birlikte alanda kalır. */
export function seccadeBoyu(alan: number, genislik: number): number {
    const halka = 2 * (KABE + KABE_ARALIGI);
    return Math.max(90, Math.min(300, genislik - halka, alan - halka - YAZI_PAYI));
}

export interface SeccadeSahnesiKolu {
    ser: () => void;
    /** Tam ekrana büyümeye başlayacağı duruş. */
    poz: () => KucukPoz;
}

interface SeccadeSahnesiProps {
    /** Sahnenin üst sınırı (durum çubuğunun altı) ve alt sınırı (soru bölümünün üstü). */
    ust: number;
    alt: number;
    /** Kıble açısı (kuzeyden); `null` = konum henüz yok. */
    kible: number | null;
    /** Konum izni var: pusula okunabilir. */
    pusula: boolean;
    /** Rulo resmi çizilmeye hazır. */
    onYuklendi?: () => void;
}

const CanliYon: React.FC<{ onYon: (baslik: number) => void }> = ({ onYon }) => {
    const { abone } = useKible();
    React.useEffect(() => abone((k) => onYon(k.surekliBaslik)), [abone, onYon]);
    return null;
};

export const SeccadeSahnesi = React.forwardRef<SeccadeSahnesiKolu, SeccadeSahnesiProps>(({ ust, alt, kible, pusula, onYuklendi }, kol) => {
    const renkler = useRenkler();
    const metin = useMetin();
    const azalt = useHareketAzalt();
    const { width, height } = useWindowDimensions();

    const alan = alt - ust;
    const boy = seccadeBoyu(alan, width);
    const dar = alan < 200;
    const merkez = ust + (alan - (kible === null || dar ? 0 : YAZI_PAYI)) / 2;
    // Seccade tam ekran ölçüsünde çizilip küçültülür: bitişte aynı resim ekrana büyür (`AcilisKatmani` ile aynı en).
    const en = Math.min(width, height * 0.8);
    const poz = React.useMemo(
        () => ({ y: merkez - height * 0.487, olcekX: (boy * SECCADE_ORANI) / en, olcekY: boy / height }),
        [boy, en, height, merkez],
    );

    const serim = React.useRef(new Animated.Value(RULO_HALI)).current;
    const aci = React.useRef(new Animated.Value(0)).current;
    const y = React.useRef(new Animated.Value(poz.y)).current;
    const olcekX = React.useRef(new Animated.Value(poz.olcekX)).current;
    const olcekY = React.useRef(new Animated.Value(poz.olcekY)).current;
    const ipucu = React.useRef(new Animated.Value(1)).current;
    const okKaymasi = React.useRef(new Animated.Value(0)).current;

    const [serildi, setSerildi] = React.useState(false);
    const [canli, setCanli] = React.useState(false);
    const aciklik = React.useRef(RULO_HALI);
    const sonAci = React.useRef(0);
    /** Dönüş sürerken pusula okuması beklesin (iki hareket birbirine girmesin). */
    const donuyor = React.useRef(true);

    // Alttaki bölüm değişince (yeni soru, büyük yazı) seccade yeni yerine kayar.
    const yerlesti = React.useRef(false);
    React.useEffect(() => {
        const hedefler: [Animated.Value, number][] = [
            [y, poz.y],
            [olcekX, poz.olcekX],
            [olcekY, poz.olcekY],
        ];
        if (!yerlesti.current || azalt) hedefler.forEach(([d, h]) => d.setValue(h));
        else {
            Animated.parallel(
                hedefler.map(([d, h]) => Animated.timing(d, { toValue: h, duration: 320, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: true })),
            ).start();
        }
        yerlesti.current = true;
    }, [azalt, olcekX, olcekY, poz, y]);

    const ser = React.useCallback(() => {
        if (serildi) return;
        setSerildi(true);
        const kalan = 1 - aciklik.current;
        aciklik.current = 1;
        ipucu.setValue(0);
        if (azalt) serim.setValue(1);
        else Animated.timing(serim, { toValue: 1, duration: 420 * kalan + 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }, [azalt, ipucu, serildi, serim]);

    React.useImperativeHandle(kol, () => ({ ser, poz: () => ({ ...poz, aci: aciFarki(sonAci.current, 0), vakit: 'ogle' }) }), [poz, ser]);

    // "Animasyonları azalt"ta çekilecek bir şey yok: seccade serili durur.
    React.useEffect(() => {
        if (azalt) ser();
    }, [azalt, ser]);

    React.useEffect(() => {
        if (azalt || serildi) return;
        const adim = (toValue: number, duration: number) =>
            Animated.timing(okKaymasi, { toValue, duration, easing: Easing.bezier(0.45, 0, 0.2, 1), useNativeDriver: true });
        const oyna = Animated.loop(Animated.sequence([Animated.delay(500), adim(18, 650), adim(0, 450)]), { iterations: 2 });
        oyna.start();
        return () => oyna.stop();
    }, [azalt, okKaymasi, serildi]);

    const cekme = React.useMemo(() => {
        const birak = (hiz: number) => {
            if (aciklik.current > 0.3 || hiz > 0.4) {
                ser();
                return;
            }
            aciklik.current = RULO_HALI;
            ipucu.setValue(1);
            Animated.timing(serim, { toValue: RULO_HALI, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
        };
        return PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onPanResponderGrant: () => ipucu.setValue(0),
            onPanResponderMove: (_, g) => {
                aciklik.current = cekmeAcikligi(Math.max(0, g.dy) / (height * 0.4));
                serim.setValue(aciklik.current);
            },
            onPanResponderRelease: (_, g) => birak(g.vy),
            onPanResponderTerminate: () => birak(0),
        });
    }, [height, ipucu, ser, serim]);

    React.useEffect(() => {
        if (kible === null) return;
        const hedef = sonAci.current + aciFarki(kible - 180, sonAci.current);
        sonAci.current = hedef;
        donuyor.current = true;
        if (azalt) {
            aci.setValue(hedef);
            donuyor.current = false;
            return;
        }
        Animated.timing(aci, { toValue: hedef, duration: 620, easing: Easing.bezier(0.34, 1.35, 0.5, 1), useNativeDriver: true }).start(() => {
            donuyor.current = false;
        });
    }, [aci, azalt, kible]);

    const yonOku = React.useCallback(
        (baslik: number) => {
            if (kible === null || donuyor.current) return;
            setCanli(true);
            sonAci.current += aciFarki(kible - baslik, sonAci.current) * 0.2;
            aci.setValue(sonAci.current);
        },
        [aci, kible],
    );

    const derece = (yon: 1 | -1) => aci.interpolate({ inputRange: [-36000, 36000], outputRange: [`${-36000 * yon}deg`, `${36000 * yon}deg`] });
    const halka = boy / 2 + KABE_ARALIGI + KABE / 2;
    return (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: alt }} {...(serildi ? {} : cekme.panHandlers)} testID="seccade-sahnesi">
            <Seccade
                vakit="ogle"
                genislik={en}
                yukseklik={height}
                serim={serim}
                dolguOpakligi={DOLU}
                onYuklendi={onYuklendi}
                donusum={[{ translateY: y }, { rotate: derece(1) }, { scaleX: olcekX }, { scaleY: olcekY }]}
                style={{ position: 'absolute', top: 0, left: (width - en) / 2 }}
            />
            {serildi ? null : (
                <Animated.View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{ position: 'absolute', top: merkez - 24, left: 24, right: 24, alignItems: 'center', opacity: ipucu }}
                >
                    <Text style={{ fontSize: 17, textAlign: 'center', color: renkler.metinIkincil }}>{metin.kurulum.seccade.serin}</Text>
                    <Animated.View style={{ marginTop: 10, transform: [{ translateY: okKaymasi }] }}>
                        <FontAwesome5 name="chevron-down" size={20} color={renkler.metinIkincil} />
                    </Animated.View>
                </Animated.View>
            )}
            {kible === null || dar ? null : (
                <>
                    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: width / 2, top: merkez, width: 0, height: 0, transform: [{ rotate: derece(1) }] }}>
                        <Animated.View
                            testID="kabe"
                            style={{
                                position: 'absolute',
                                left: -KABE / 2,
                                top: -halka - KABE / 2,
                                width: KABE,
                                height: KABE,
                                borderRadius: KABE / 2,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: renkler.kartArkaplan,
                                transform: [{ rotate: derece(-1) }],
                            }}
                        >
                            <KabeSimgesi boyut={36} kontur={renkler.metinIkincil} />
                        </Animated.View>
                    </Animated.View>
                    <Text
                        testID="kible-aciklamasi"
                        maxFontSizeMultiplier={1.3}
                        style={{ position: 'absolute', left: 24, right: 24, bottom: 4, textAlign: 'center', fontSize: 13, color: renkler.metinIkincil }}
                    >
                        {/* bilgisayar çevrilmez: yalnız "Kıble" */}
                        {canli || Platform.OS === 'web' ? metin.kible.baslik : metin.kurulum.seccade.kible}
                    </Text>
                </>
            )}
            {kible !== null && pusula ? <CanliYon onYon={yonOku} /> : null}
        </View>
    );
});
SeccadeSahnesi.displayName = 'SeccadeSahnesi';

/** Mihrabın içi dolu (arkasında girilecek ekran yok). */
const DOLU = new Animated.Value(1);
