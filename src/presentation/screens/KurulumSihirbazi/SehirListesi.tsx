/** Şehir seçimi: satıra dokunmak seçer ve kapatır (ayrıca "devam" istenmez). */
import * as React from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import type { DunyaSehri } from '../../../core/konum/dunyaSehirleri';
import { useRenkler } from '../../../core/theme';
import { TURKIYE_ILLERI_OFFLINE, type Il } from '../../../domain/services/TurkiyeKonumServisi';
import { YonluIkon } from '../../components/common/YonluIkon';
import { DunyaSehirSecici } from '../../components/DunyaSehirSecici';
import { useMetin } from '../../hooks/useMetin';

const kucukHarf = (s: string): string => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase(); // dil-haric: arama normalleştirme

export interface SehirListesiProps {
    /** Neden listeye düşüldü (konum bulunamadı, izin kapalı). */
    uyari: string | null;
    /** Konum izni kalıcı kapalıysa "Ayarları açın". */
    onAyarlar?: () => void;
    onKapat: () => void;
    onIl: (il: Il) => void;
    onDunya: (sehir: DunyaSehri) => void;
}

export const SehirListesi: React.FC<SehirListesiProps> = ({ uyari, onAyarlar, onKapat, onIl, onDunya }) => {
    const renkler = useRenkler();
    const metin = useMetin();
    const m = metin.kurulum.konum;
    const kenar = useSafeAreaInsets();
    const [bolge, setBolge] = React.useState<'turkiye' | 'dunya'>('turkiye');
    const [arama, setArama] = React.useState('');
    const iller = React.useMemo(() => {
        const a = kucukHarf(arama.trim());
        return a ? TURKIYE_ILLERI_OFFLINE.filter((il) => kucukHarf(il.ad).includes(a)) : TURKIYE_ILLERI_OFFLINE;
    }, [arama]);

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1, backgroundColor: renkler.arkaplan, paddingTop: kenar.top, paddingLeft: 20 + kenar.left, paddingRight: 20 + kenar.right }}
        >
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, marginLeft: -12 }}>
                <TouchableOpacity
                    testID="sehir-listesi-kapat"
                    onPress={onKapat}
                    accessibilityRole="button"
                    accessibilityLabel={metin.ortak.kapatin}
                    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
                >
                    <YonluIkon name="arrow-left" size={17} color={renkler.metin} />
                </TouchableOpacity>
                <Text accessibilityRole="header" style={{ flex: 1, fontSize: 22, fontWeight: '800', color: renkler.metin }}>
                    {m.sehirBaslik}
                </Text>
            </View>
            {uyari ? (
                <View testID="konum-uyari" style={{ borderRadius: 16, padding: 14, marginBottom: 12, backgroundColor: renkler.dikkat + '14' }}>
                    <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, lineHeight: 21, color: renkler.metin }}>
                        {uyari}
                    </Text>
                    {onAyarlar ? (
                        <TouchableOpacity testID="konum-ayarlar" onPress={onAyarlar} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
                            <Text style={{ fontSize: 15, fontWeight: '700', color: renkler.metin, textDecorationLine: 'underline' }}>{metin.ortak.ayarlariAcin}</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            ) : null}
            <View
                accessibilityRole="tablist"
                style={{ flexDirection: 'row', borderRadius: 16, padding: 4, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.kartArkaplan }}
            >
                {(['turkiye', 'dunya'] as const).map((b) => {
                    const secili = bolge === b;
                    return (
                        <TouchableOpacity
                            key={b}
                            testID={`kurulum-bolge-${b}`}
                            onPress={() => setBolge(b)}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: secili }}
                            style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: secili ? renkler.birincil : 'transparent' }}
                        >
                            <Text style={{ fontSize: 15, fontWeight: '700', color: secili ? renkler.birincilMetin : renkler.metin }}>
                                {b === 'turkiye' ? m.turkiye : m.baskaUlke}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
            {bolge === 'dunya' ? (
                <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 + kenar.bottom }}>
                    <DunyaSehirSecici secili={null} onSec={onDunya} />
                    <Text style={{ fontSize: 13, lineHeight: 19, marginTop: 12, color: renkler.metinIkincil }}>{m.yontemNotu}</Text>
                </ScrollView>
            ) : (
                <>
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            marginVertical: 12,
                            paddingHorizontal: 14,
                            minHeight: 48,
                            borderRadius: 16,
                            borderWidth: 1,
                            borderColor: renkler.sinir,
                            backgroundColor: renkler.kartArkaplan,
                        }}
                    >
                        <FontAwesome5 name="search" size={14} color={renkler.metinIkincil} style={{ marginRight: 10 }} />
                        <TextInput
                            value={arama}
                            onChangeText={setArama}
                            placeholder={m.sehirArayin}
                            placeholderTextColor={renkler.metinIkincil}
                            accessibilityLabel={m.sehirArayin}
                            style={{ flex: 1, fontSize: 16, color: renkler.metin, paddingVertical: 10 }}
                        />
                    </View>
                    <FlatList
                        data={iller}
                        keyExtractor={(il) => String(il.id)}
                        keyboardShouldPersistTaps="handled"
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingBottom: 24 + kenar.bottom }}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                onPress={() => onIl(item)}
                                accessibilityRole="button"
                                accessibilityLabel={item.ad}
                                style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: renkler.sinir }}
                            >
                                <Text style={{ fontSize: 16, color: renkler.metin }}>{item.ad}</Text>
                            </TouchableOpacity>
                        )}
                    />
                </>
            )}
        </KeyboardAvoidingView>
    );
};
