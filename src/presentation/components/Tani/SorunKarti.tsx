/**
 * Sorun kartı: uygulama kendiliğinden kapandıysa sonraki açılışta (ya da veri okunamayınca)
 * altta bir kez çıkar. Arkadaki ekran değişmez; hiçbir şey kendiliğinden gönderilmez, "Görüp
 * gönderin" kaydı hazır "Bize yazın" sayfasını açar. Gezinme kabının içinde çizilir.
 */
import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SorunKonusu } from '../../../core/tani/mektup';
import { useRenkler } from '../../../core/theme';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useMetin } from '../../hooks/useMetin';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { hatirlatmayiGuncelle, taniModaliKapat } from '../../store/taniSlice';
import { IkonCipi } from '../ortak/IkonCipi';
import { Dugme } from './Dugme';

export const SorunKarti: React.FC<{ etkin: boolean; onGoster: (konu: SorunKonusu) => void }> = ({ etkin, onGoster }) => {
    const dispatch = useAppDispatch();
    const { sorunAlgilandi, hatirlatmaAcik, tur, baglam } = useAppSelector((s) => s.tani);
    const renkler = useRenkler();
    const m = useMetin().genel.tani;
    const alt = useSafeAreaInsets().bottom;
    const gorunur = etkin && sorunAlgilandi && hatirlatmaAcik;

    const kapat = React.useCallback(() => {
        dispatch(taniModaliKapat());
    }, [dispatch]);
    useDonanimGeriTusu(gorunur, kapat);

    if (!gorunur) return null;
    const kapandi = tur === 'kapanma';
    const aciklama = kapandi ? m.kapanma.aciklama : baglam;

    const ikincil = (etiket: string, onPress: () => void) => (
        <TouchableOpacity onPress={onPress} accessibilityRole="button" className="flex-1 items-center justify-center px-2" style={{ minHeight: 48 }}>
            <Text className="text-sm font-semibold text-center" style={{ color: renkler.metinIkincil }}>{etiket}</Text>
        </TouchableOpacity>
    );

    return (
        <Modal visible animationType="fade" transparent statusBarTranslucent onRequestClose={kapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end', padding: 12, paddingBottom: 12 + alt }}>
                <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} onPress={kapat} accessible={false} />
                <View
                    testID="sorun-karti"
                    style={{
                        // Genişlik açık verilir: `alignSelf` tek başına kartı içeriğe daraltır, Android metni kırpar.
                        width: '100%',
                        padding: 16,
                        paddingBottom: 8,
                        borderRadius: 24,
                        maxWidth: 560,
                        alignSelf: 'center',
                        backgroundColor: renkler.kartArkaplan,
                        borderWidth: 1,
                        borderColor: renkler.sinir,
                    }}
                >
                    <View className="flex-row items-center">
                        <IkonCipi ikon="envelope" />
                        <View className="flex-1 ml-3">
                            <Text className="text-base font-bold" style={{ color: renkler.metin }} accessibilityRole="header">
                                {kapandi ? m.kapanma.baslik : m.bildir.baslik}
                            </Text>
                            {aciklama ? <Text className="text-sm mt-0.5" style={{ color: renkler.metinIkincil }}>{aciklama}</Text> : null}
                        </View>
                    </View>
                    <View className="mt-2">
                        <Dugme
                            etiket={m.kapanma.gor}
                            onPress={() => {
                                kapat();
                                onGoster(kapandi ? 'kapandi' : 'takildi');
                            }}
                        />
                    </View>
                    <View className="flex-row mt-1">
                        {ikincil(m.bildir.simdiDegil, kapat)}
                        {ikincil(m.bildir.birDahaSorma, () => {
                            void dispatch(hatirlatmayiGuncelle(false));
                            kapat();
                        })}
                    </View>
                </View>
            </View>
        </Modal>
    );
};
