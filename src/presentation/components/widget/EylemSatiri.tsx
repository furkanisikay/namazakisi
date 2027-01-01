/** Ayar satırı görünümünde, sağında TEK eylem düğmesi olan satır; iş bitince düğmenin yerini onay alır. */
import * as React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';

interface EylemSatiriProps {
    testID: string;
    ikon: string;
    baslik: string;
    ozet: string;
    dugme: string;
    /** Verilirse düğme yerine bu onay yazar. */
    bitti?: string | null;
    onPress: () => void;
}

export const EylemSatiri: React.FC<EylemSatiriProps> = ({ testID, ikon, baslik, ozet, dugme, bitti, onPress }) => {
    const renkler = useRenkler();
    return (
        // Dar ekranda ya da uzun dilde düğme metnin altına iner.
        <View testID={testID} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingHorizontal: 14, paddingVertical: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexShrink: 1, flexBasis: 190 }}>
                <View style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 12, backgroundColor: `${renkler.birincil}15` }}>
                    <FontAwesome5 name={ikon} size={18} color={renkler.birincil} solid />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{baslik}</Text>
                    <Text style={{ fontSize: 12, marginTop: 2, color: renkler.metinIkincil }}>{ozet}</Text>
                </View>
            </View>
            {bitti ? (
                <View accessible accessibilityLiveRegion="polite" accessibilityLabel={bitti} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
                    <FontAwesome5 name="check" size={13} color={renkler.birincil} />
                    <Text style={{ marginLeft: 6, fontSize: 14, fontWeight: '600', color: renkler.metin }}>{bitti}</Text>
                </View>
            ) : (
                <TouchableOpacity
                    testID={`${testID}-dugme`}
                    onPress={onPress}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`${dugme}: ${baslik}`}
                    style={{ minHeight: 44, borderRadius: 16, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: renkler.birincil }}
                >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: renkler.birincilMetin }}>{dugme}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
};
