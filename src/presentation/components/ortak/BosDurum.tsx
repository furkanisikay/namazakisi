/**
 * Boş ve yükleniyor durumları.
 *
 * `BosDurum`: büyük tonlu ikon + bir cümle NEDEN + (varsa) tek düğme NE YAPMALI.
 * Nedeni yanlış söylemeyin (izin yoksa "veri yok" demeyin — `DurumSatiri` kullanın).
 *
 * `Yukleniyor`: gerçek bekleme sırasında dokunan seccade şeridi + (varsa) fiil ("Konum alınıyor").
 * Uygulamadaki tek sayfa bekleme görüntüsü budur (düğme içindeki küçük çember ayrı).
 * Kısa işlerde FLAŞ etmesin diye `gecikmeMs` (400) dolmadan HİÇBİR ŞEY çizmez; sonsuz
 * döngü yalnız iş sürerken vardır (dürüst bekleme), iş bitince bileşen kalkar.
 */
import * as React from 'react';
import { Animated, Image, Text, TouchableOpacity, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { useDonguAcik, useDonguAnimasyonu } from '../hareket/dongu';
import { EGRI } from '../hareket/sureler';
import { IkonCipi } from './IkonCipi';
import { useMetin } from '../../hooks/useMetin';

export interface BosDurumProps {
    ikon: string;
    /** Bir cümle: neden boş. */
    baslik: string;
    aciklama?: string;
    eylemEtiketi?: string;
    eylemIkonu?: string;
    onEylem?: () => void;
    style?: StyleProp<ViewStyle>;
    testID?: string;
}

export const BosDurum: React.FC<BosDurumProps> = ({ ikon, baslik, aciklama, eylemEtiketi, eylemIkonu, onEylem, style, testID }) => {
    const renkler = useRenkler();
    return (
        <View testID={testID} style={[{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24 }, style]}>
            <IkonCipi ikon={ikon} boyut="buyuk" renk={renkler.metinIkincil} />
            <Text style={{ marginTop: 14, fontSize: 16, fontWeight: '600', textAlign: 'center', color: renkler.metin }}>{baslik}</Text>
            {aciklama ? (
                <Text style={{ marginTop: 6, fontSize: 14, textAlign: 'center', color: renkler.metinIkincil }}>{aciklama}</Text>
            ) : null}
            {eylemEtiketi && onEylem ? (
                <TouchableOpacity
                    onPress={onEylem}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={eylemEtiketi}
                    style={{
                        marginTop: 18,
                        minHeight: 48,
                        paddingHorizontal: 20,
                        borderRadius: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: renkler.birincil,
                    }}
                >
                    {eylemIkonu ? <FontAwesome5 name={eylemIkonu} size={13} color={renkler.birincilMetin} style={{ marginRight: 8 }} /> : null}
                    <Text style={{ fontSize: 15, fontWeight: '700', color: renkler.birincilMetin }}>{eylemEtiketi}</Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );
};

export const YUKLENIYOR_GECIKMESI_MS = 400;

export interface YukleniyorProps {
    /** Fiil: "Konum alınıyor". */
    metin?: string;
    gecikmeMs?: number;
    style?: StyleProp<ViewStyle>;
}

export const Yukleniyor: React.FC<YukleniyorProps> = ({ metin, gecikmeMs = YUKLENIYOR_GECIKMESI_MS, style }) => {
    const renkler = useRenkler();
    const varsayilanMetin = useMetin().genel.ortak.yukleniyor;
    const [gorunur, setGorunur] = React.useState(gecikmeMs <= 0);
    React.useEffect(() => {
        if (gecikmeMs <= 0) return;
        const z = setTimeout(() => setGorunur(true), gecikmeMs);
        return () => clearTimeout(z);
    }, [gecikmeMs]);
    if (!gorunur) return null;
    return (
        <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={metin ?? varsayilanMetin}
            accessibilityState={{ busy: true }}
            style={[{ alignItems: 'center', justifyContent: 'center', paddingVertical: 24 }, style]}
        >
            <Dokuma />
            {metin ? <Text style={{ marginTop: 12, fontSize: 14, textAlign: 'center', color: renkler.metinIkincil }}>{metin}</Text> : null}
        </View>
    );
};

const DOKUMA_ENI = 170;
const DOKUMA_BOYU = 60;
const ILMEK = 6;

/** Bekleme görüntüsü: seccade şeridi motif motif dokunur. Azaltılmış harekette şerit bütün durur. */
const Dokuma: React.FC = () => {
    const ilerleme = React.useRef(new Animated.Value(1)).current;
    useDonguAnimasyonu(
        useDonguAcik(),
        () => {
            ilerleme.setValue(1 / ILMEK);
            const adimlar = Array.from({ length: ILMEK - 1 }, (_, i) =>
                Animated.timing(ilerleme, { toValue: (i + 2) / ILMEK, duration: 170, delay: 170, easing: EGRI.giris, useNativeDriver: true }),
            );
            return Animated.sequence([Animated.timing(ilerleme, { toValue: 1 / ILMEK, duration: 0, useNativeDriver: true }), ...adimlar, Animated.delay(700)]);
        },
        () => ilerleme.setValue(1),
    );
    const kayma = (yon: 1 | -1) => ilerleme.interpolate({ inputRange: [0, 1], outputRange: [-DOKUMA_ENI * yon, 0] });
    return (
        <Animated.View style={{ width: DOKUMA_ENI, height: DOKUMA_BOYU, overflow: 'hidden', transform: [{ translateX: kayma(1) }] }}>
            <Animated.View style={{ transform: [{ translateX: kayma(-1) }] }}>
                <Image source={DOKUMA} style={{ width: DOKUMA_ENI, height: DOKUMA_BOYU }} fadeDuration={0} />
            </Animated.View>
        </Animated.View>
    );
};

const DOKUMA: ImageSourcePropType = require('../../../../assets/seccade/dokuma.webp');
