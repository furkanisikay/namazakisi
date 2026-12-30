/** Ana sayfadaki "Bunu biliyor muydunuz?" satırı: günün sorusu; dokununca cevabı "Günün ayeti" ekranında açılır. */
import * as React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRenkler } from '../../../core/theme';
import { useMetin } from '../../hooks/useMetin';
import { YonluIkon } from '../common/YonluIkon';
import { useBugununSorusu } from '../gununAyeti/duvar/useBugununAyeti';

export const BilgiSatiri = React.memo<{ onAc: () => void }>(({ onAc }) => {
    const renkler = useRenkler();
    const m = useMetin().gununAyeti.bilgi;
    const soru = useBugununSorusu();
    return (
        <TouchableOpacity
            testID="ana-bilgi-satiri"
            onPress={onAc}
            accessibilityRole="button"
            accessibilityLabel={`${m.baslik} ${soru}`}
            accessibilityHint={m.cevap}
            activeOpacity={0.8}
            style={{ marginBottom: 16, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 24, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.kartArkaplan, flexDirection: 'row', alignItems: 'center' }}
        >
            <View style={{ flex: 1, marginEnd: 12 }}>
                <Text style={{ fontSize: 13, color: renkler.metinIkincil }}>{m.baslik}</Text>
                <Text style={{ marginTop: 3, fontSize: 16, lineHeight: 22, fontWeight: '600', color: renkler.metin }}>{soru}</Text>
            </View>
            <YonluIkon name="chevron-right" size={14} color={renkler.metinIkincil} />
        </TouchableOpacity>
    );
});
BilgiSatiri.displayName = 'BilgiSatiri';
