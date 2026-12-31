/**
 * Zarftaki teknik kaydın AYNISI (alttan açılan sayfa). Kaydı zarftan çıkarma, kapanma sorusunu
 * açıp kapama ve geliştirici günlüğü de buradadır.
 */
import * as React from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRenkler } from '../../../core/theme';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useMetin } from '../../hooks/useMetin';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { hatirlatmayiGuncelle } from '../../store/taniSlice';
import { Anahtar } from '../common/Anahtar';

export const KayitSayfasi: React.FC<{
    gorunur: boolean;
    kayit: string | null;
    zarfta: boolean;
    onZarf: () => void;
    onGunluk: () => void;
    onKapat: () => void;
}> = ({ gorunur, kayit, zarfta, onZarf, onGunluk, onKapat }) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.genel.tani.sayfa;
    const alt = useSafeAreaInsets().bottom;
    const { height } = useWindowDimensions();
    const dispatch = useAppDispatch();
    const sorulsun = useAppSelector((s) => s.tani.hatirlatmaAcik);
    useDonanimGeriTusu(gorunur, onKapat);

    const baglanti = (etiket: string, onPress: () => void) => (
        <TouchableOpacity onPress={onPress} accessibilityRole="button" className="items-center justify-center px-3" style={{ minHeight: 48 }}>
            <Text className="text-base font-semibold text-center" style={{ color: renkler.metin }}>{etiket}</Text>
        </TouchableOpacity>
    );

    return (
        <Modal visible={gorunur} animationType="slide" transparent statusBarTranslucent onRequestClose={onKapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} onPress={onKapat} accessible={false} />
                <View
                    style={{
                        height: Math.min(640, height * 0.8),
                        width: '100%',
                        maxWidth: 560,
                        alignSelf: 'center',
                        padding: 16,
                        paddingBottom: 8 + alt,
                        borderTopLeftRadius: 24,
                        borderTopRightRadius: 24,
                        backgroundColor: renkler.arkaplan,
                    }}
                >
                    <View className="flex-row items-center mb-3">
                        <Text className="flex-1 text-xl font-bold" style={{ color: renkler.metin }} accessibilityRole="header">{m.kayit}</Text>
                        <TouchableOpacity
                            onPress={onKapat}
                            accessibilityRole="button"
                            className="items-center justify-center rounded-xl px-4"
                            style={{ minHeight: 44, backgroundColor: renkler.birincil }}
                        >
                            <Text className="text-base font-bold" style={{ color: renkler.birincilMetin }}>{metinler.seri.paylasim.tamam}</Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView
                        style={{ flex: 1, borderRadius: 16, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.kartArkaplan, opacity: zarfta ? 1 : 0.45 }}
                        contentContainerStyle={{ padding: 12 }}
                    >
                        {kayit === null ? (
                            <ActivityIndicator color={renkler.birincil} />
                        ) : (
                            <Text
                                selectable
                                rakamKoru
                                style={{ color: renkler.metin, fontSize: 12, lineHeight: 18, textAlign: 'left', writingDirection: 'ltr', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}
                            >
                                {kayit}
                            </Text>
                        )}
                    </ScrollView>
                    {baglanti(zarfta ? m.kayitCikar : m.kayitKoy, onZarf)}
                    <View className="flex-row items-center py-2" style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: renkler.sinir }}>
                        <Text className="flex-1 text-base mr-3" style={{ color: renkler.metin }}>{m.sorulsun}</Text>
                        <Anahtar
                            value={sorulsun}
                            onValueChange={(v) => void dispatch(hatirlatmayiGuncelle(v))}
                            trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                            thumbColor={sorulsun ? renkler.birincil : undefined}
                            accessibilityLabel={m.sorulsun}
                        />
                    </View>
                    {baglanti(m.tumKayitlar, onGunluk)}
                </View>
            </View>
        </Modal>
    );
};
