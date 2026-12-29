/** "Ne zaman titresin?" sorusunun iki resimli kartı; ilk ekran ve vakit penceresi ortak kullanır. */
import * as React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRenkler } from '../../../core/theme';
import { useMetin } from '../../hooks/useMetin';

export const TitresimSecimi: React.FC<{ yanilinca: boolean; onSec: (yanilinca: boolean) => void }> = ({ yanilinca, onSec }) => {
    const renkler = useRenkler();
    const m = useMetin().rekat;
    const cizgi = (n: number, w: number, renk: string) => (
        <View key={n} style={{ flexDirection: 'row', gap: 2.5 }}>
            {Array.from({ length: n }, (_, i) => (
                <View key={i} style={{ width: w, height: 17, borderRadius: 3, backgroundColor: renk }} />
            ))}
        </View>
    );
    const kart = (deger: boolean, etiket: string, resim: React.ReactNode) => {
        const secili = deger === yanilinca;
        return (
            <TouchableOpacity
                onPress={() => onSec(deger)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityLabel={etiket}
                accessibilityState={{ selected: secili, checked: secili }}
                style={[styles.kart, { backgroundColor: renkler.kartArkaplan, borderColor: secili ? renkler.birincil : renkler.sinir }]}
            >
                <View style={[StyleSheet.absoluteFill, { borderRadius: 18, backgroundColor: secili ? renkler.birincil + '1A' : 'transparent' }]} />
                <View style={styles.resim}>{resim}</View>
                <Text style={{ fontSize: 15, fontWeight: secili ? '700' : '600', textAlign: 'center', color: renkler.metin }}>{etiket}</Text>
            </TouchableOpacity>
        );
    };
    return (
        <View accessibilityRole="radiogroup" accessibilityLabel={m.zaman} style={{ flexDirection: 'row', gap: 10 }}>
            {kart(false, m.her, [1, 2, 3, 4].map((n) => cizgi(n, 4, renkler.birincil)))}
            {kart(
                true,
                m.fazla,
                <>
                    {[1, 2, 3, 4].map((n) => (
                        <View key={n} style={{ width: 7, height: 7, borderRadius: 4, marginBottom: 5, backgroundColor: renkler.metinIkincil, opacity: 0.45 }} />
                    ))}
                    {cizgi(2, 15, renkler.durum.tehlike)}
                </>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    kart: { flex: 1, borderWidth: 2, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center' },
    resim: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 9, height: 22, marginBottom: 8 },
});
