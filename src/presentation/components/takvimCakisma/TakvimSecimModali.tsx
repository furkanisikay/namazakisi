/**
 * Takvim çakışması — "Sayılan takvimler" seçimi.
 *
 * Kullanıcının telefonunda başkasının takvimi (aile, ekip, abone olunan takvim) de durabilir;
 * o takvimdeki etkinlik kişiyi namazdan alıkoymaz ama uyarı üretir. Her takvim bir onay
 * kutusudur; yanında önümüzdeki 7 günde SAYILACAK etkinlik sayısı durur — hangi takvimin
 * uyarı ürettiği bakınca görünür. Seçim taslakta tutulur, kapanışta TEK yazmaya iner
 * (her dokunuşta yeniden planlama yok). Dışlama listesi yazılır: sonradan eklenen takvim
 * kendiliğinden sayılır.
 */
import * as React from 'react';
import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TouchableWithoutFeedback, Modal, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useMetin } from '../../hooks/useMetin';
import { bicim } from '../../../core/dil/aktifDil';
import type { CakismaTakvimi } from '../../../domain/services/TakvimEtkinlikOkuyucu';

export interface TakvimSecimModaliProps {
    gorunur: boolean;
    /** null = okunuyor; 'hata' = okunamadı. */
    takvimler: CakismaTakvimi[] | null | 'hata';
    haric: readonly string[];
    /** Kapanışta yeni dışlama listesi (değişmediyse de çağrılır). */
    onKapat: (haric: string[]) => void;
    onTekrarDene: () => void;
}

export const TakvimSecimModali: React.FC<TakvimSecimModaliProps> = ({ gorunur, takvimler, haric, onKapat, onTekrarDene }) => {
    const renkler = useRenkler();
    const sozluk = useMetin();
    const mt = sozluk.takvim.cakisma;
    const [taslak, setTaslak] = useState<Set<string>>(() => new Set(haric));

    // Her açılışta kayıtlı seçimden başla.
    useEffect(() => {
        if (gorunur) setTaslak(new Set(haric));
    }, [gorunur, haric]);

    const kapat = React.useCallback(() => onKapat([...taslak]), [onKapat, taslak]);
    useDonanimGeriTusu(gorunur, kapat);

    const degistir = (id: string) =>
        setTaslak((once) => {
            const yeni = new Set(once);
            if (yeni.has(id)) yeni.delete(id);
            else yeni.add(id);
            return yeni;
        });

    const liste = Array.isArray(takvimler) ? takvimler : [];
    const hicbiri = liste.length > 0 && liste.every((t) => taslak.has(t.id));

    return (
        <Modal visible={gorunur} animationType="fade" transparent statusBarTranslucent onRequestClose={kapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                <TouchableWithoutFeedback onPress={kapat} accessibilityLabel={sozluk.ortak.kapatin}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                </TouchableWithoutFeedback>
                <View
                    testID="takvim-secim-modali"
                    style={{ backgroundColor: renkler.kartArkaplan, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32 }}
                >
                    <View className="flex-row items-center mb-1">
                        <View className="w-11 h-11 rounded-2xl items-center justify-center mr-3" style={{ backgroundColor: `${renkler.birincil}20` }}>
                            <FontAwesome5 name="layer-group" size={18} color={renkler.birincil} />
                        </View>
                        <Text className="flex-1 text-base font-bold" style={{ color: renkler.metin }} accessibilityRole="header">
                            {mt.takvimSecBaslik}
                        </Text>
                    </View>
                    <Text className="text-sm mb-4" style={{ color: renkler.metinIkincil }}>
                        {mt.takvimSecAciklama}
                    </Text>

                    {takvimler === null ? (
                        <ActivityIndicator color={renkler.birincil} style={{ marginVertical: 24 }} />
                    ) : takvimler === 'hata' ? (
                        <View className="flex-row items-center py-3">
                            <FontAwesome5 name="exclamation-circle" size={14} color={renkler.durum.dikkat} style={{ marginRight: 8 }} />
                            <Text className="flex-1 text-sm" style={{ color: renkler.metin }}>
                                {mt.takvimListeHata}
                            </Text>
                            <TouchableOpacity
                                onPress={onTekrarDene}
                                accessibilityRole="button"
                                className="flex-row items-center px-4 rounded-2xl"
                                style={{ minHeight: 44, backgroundColor: renkler.birincil }}
                            >
                                <FontAwesome5 name="redo" size={12} color={renkler.birincilMetin} style={{ marginRight: 6 }} />
                                <Text className="text-sm font-bold" style={{ color: renkler.birincilMetin }}>
                                    {sozluk.ortak.tekrarDeneyin}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <ScrollView style={{ maxHeight: 380 }}>
                            {liste.map((t) => {
                                const secili = !taslak.has(t.id);
                                const yakin = t.yakinEtkinlik > 0 ? bicim(mt.yakinEtkinlik, { n: t.yakinEtkinlik }) : mt.yakinEtkinlikYok;
                                return (
                                    <TouchableOpacity
                                        key={t.id}
                                        testID={`takvim-secim-${t.id}`}
                                        onPress={() => degistir(t.id)}
                                        activeOpacity={0.7}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: secili }}
                                        accessibilityLabel={`${t.ad}, ${yakin}`}
                                        className="flex-row items-center py-3"
                                        style={{ minHeight: 56, borderBottomWidth: 1, borderBottomColor: `${renkler.sinir}80` }}
                                    >
                                        <View
                                            className="w-6 h-6 rounded-md items-center justify-center mr-3"
                                            style={{ backgroundColor: secili ? t.renk : 'transparent', borderWidth: 2, borderColor: t.renk }}
                                        >
                                            {secili && <FontAwesome5 name="check" size={11} color="#FFFFFF" />}
                                        </View>
                                        <View className="flex-1">
                                            <Text
                                                className="text-sm font-semibold"
                                                style={{ color: secili ? renkler.metin : renkler.metinIkincil }}
                                                numberOfLines={1}
                                            >
                                                {t.ad}
                                            </Text>
                                            {t.hesap ? (
                                                <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }} numberOfLines={1}>
                                                    {t.hesap}
                                                </Text>
                                            ) : null}
                                        </View>
                                        <View
                                            className="flex-row items-center px-2 py-1 rounded-full ml-2"
                                            style={{ backgroundColor: secili && t.yakinEtkinlik > 0 ? `${renkler.birincil}20` : renkler.arkaplan }}
                                        >
                                            <FontAwesome5 name="calendar-day" size={10} color={renkler.metinIkincil} style={{ marginRight: 4 }} />
                                            <Text className="text-xs" style={{ color: renkler.metinIkincil }}>
                                                {yakin}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}

                    {hicbiri && (
                        <View className="flex-row items-center mt-3">
                            <FontAwesome5 name="exclamation-triangle" size={12} color={renkler.durum.dikkat} style={{ marginRight: 8 }} />
                            <Text className="flex-1 text-sm" style={{ color: renkler.metin }}>
                                {mt.takvimlerHicbiri}
                            </Text>
                        </View>
                    )}

                    <TouchableOpacity
                        testID="takvim-secim-tamam"
                        onPress={kapat}
                        accessibilityRole="button"
                        className="flex-row items-center justify-center p-4 rounded-2xl mt-5"
                        style={{ backgroundColor: renkler.birincil }}
                    >
                        <FontAwesome5 name="check" size={14} color={renkler.birincilMetin} style={{ marginRight: 8 }} />
                        <Text className="text-base font-semibold" style={{ color: renkler.birincilMetin }}>
                            {sozluk.takvim.sayfa.tamam}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};
