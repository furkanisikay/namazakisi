import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TouchableWithoutFeedback, Modal, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { yonluIkonStili } from '../common/yon';
import { BlurView } from 'expo-blur';
import { useTema } from '../../../core/theme';
import { PaylasimModal } from '../Sharing/PaylasimModal';
import { PaylasilabilirSeri } from '../Sharing/PaylasilabilirSeri';
import { bicim, sayili } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { KORUMA_AZAMI } from '../../../core/seri/koruma';
import type { ToparlanmaDurumu } from '../../../core/types/SeriTipleri';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';

interface SeriKartiModalProps {
    gorunur: boolean;
    onKapat: () => void;
    mevcutSeri: number;
    enUzunSeri: number;
    /** Elde duran koruma (0-2). */
    koruma?: number;
    /** Doluysa seri buz tutmuş: eski sayı buzun altında durur. */
    toparlanma?: ToparlanmaDurumu | null;
}

/** Native köprü çeken servis tembel yüklenir. */
const seriServisi = () =>
    require('../../../domain/services/YasayanSeriServisi') as typeof import('../../../domain/services/YasayanSeriServisi');

export const SeriKartiModal: React.FC<SeriKartiModalProps> = ({
    gorunur,
    onKapat,
    mevcutSeri,
    enUzunSeri,
    koruma = 0,
    toparlanma,
}) => {
    const { koyuMu } = useTema();
    const tumMetinler = useMetin();
    const metinler = tumMetinler.seri;
    const ys = tumMetinler.yasayanSeri;
    const buz = !toparlanma ? null : toparlanma.tamamlananGun > 0 ? ys.cozuluyor : ys.buzlu;
    const sayi = toparlanma ? toparlanma.oncekiSeri : mevcutSeri;
    const m = metinler.kart;
    const [paylasimModalGorunur, setPaylasimModalGorunur] = useState(false);
    const [widgetEklenebilir, setWidgetEklenebilir] = useState(false);
    useEffect(() => {
        if (!gorunur) return;
        let iptal = false;
        void seriServisi().seriWidgetiEklenebilirMi().then((d) => { if (!iptal && d) setWidgetEklenebilir(true); });
        return () => { iptal = true; };
    }, [gorunur]);
    // Paylaşım modalı açıkken geri tuşu önce onu kapatsın, değilse ana modalı
    useDonanimGeriTusu(gorunur && !paylasimModalGorunur, onKapat);

    // Hedef hesaplama (basit mantık: sonraki eşiği bul)
    const hedefler = [7, 21, 60];
    const sonrakiHedef = hedefler.find(h => h > mevcutSeri) || 60;
    const kalanGun = sonrakiHedef - mevcutSeri;

    const HedefCircle = ({ target, icon, color, label }: { target: number, icon: string, color: string, label?: string }) => {
        // Renk mapping
        const colorMap: Record<string, string> = {
            'green-300': '#86efac',
            'yellow-300': '#fde047',
            'blue-300': '#93c5fd',
        };
        const hexColor = colorMap[color] || '#ffffff';
        const isReached = mevcutSeri >= target;

        return (
            <View className="flex-col items-center">
                <View className={`w-12 h-12 rounded-full border-2 flex items-center justify-center bg-white/10 backdrop-blur-sm ${isReached ? 'border-white' : 'border-white/40'}`}>
                    <Text>
                        {/* MaterialIcons is not directly compatible with string name for all without mapping, but user asked for design replication */}
                        {/* Using FontAwesome5/MaterialIcons mapping based on look */}
                        {icon === 'eco' && <MaterialIcons name="eco" size={24} color={hexColor} />}
                        {icon === 'local_fire_department' && <MaterialIcons name="local-fire-department" size={24} color={hexColor} />}
                        {icon === 'diamond' && <FontAwesome5 name="gem" size={20} color={hexColor} />}
                    </Text>
                </View>
                <Text className="text-xs mt-1 font-medium text-white">{target}</Text>
                {/* {label && <Text className="text-[10px] text-white/70">{label}</Text>} */}
            </View>
        );
    };

    return (
        <Modal
            animationType="fade"
            transparent={true}
            visible={gorunur}
            onRequestClose={onKapat}
            statusBarTranslucent
        >
            <View className="flex-1 justify-center items-center p-4">
                {/* Backdrop: içeriği sarmaz, absoluteFill ile kardeş durur (AGENTS.md) */}
                <TouchableWithoutFeedback
                    onPress={onKapat}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <View style={StyleSheet.absoluteFill} className="bg-black/60" />
                </TouchableWithoutFeedback>

                <View className="w-full">
                    {/* Main Gradient Card */}
                    <LinearGradient
                        colors={buz ? ['#4b7f9f', '#2c5670'] : ['#fb923c', '#ea580c']} // buz mavisi / orange-400 to orange-600
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        // expo-linear-gradient className almaz (NativeWind sarmaz): kutu biçimi style'dan gelir.
                        style={{ borderRadius: 24, padding: 24, overflow: 'hidden', elevation: 10, shadowColor: buz ? '#4b7f9f' : '#fb923c', shadowOpacity: 0.5, shadowRadius: 20 }}
                    >
                        {/* Background Decor */}
                        <View className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full" style={{ transform: [{ scale: 1.5 }] }} />

                        {/* Header */}
                        <View className="flex-row justify-between items-start mb-2">
                            <View className="flex-1 mr-3">
                                <Text className="font-bold text-lg leading-tight tracking-wide text-white opacity-90">
                                    {buz ?? (mevcutSeri > 0 ? m.baslik : metinler.sekme.gunlukSeri)}
                                </Text>
                                <Text className="text-sm text-orange-100 mt-1">
                                    {sayili(m.enUzun, enUzunSeri)}
                                </Text>
                            </View>
                            {buz
                                ? <MaterialIcons name="ac-unit" size={40} color="#e6eef4" />
                                : <MaterialIcons name="local-fire-department" size={40} color={mevcutSeri > 0 ? '#fde047' : 'rgba(255,255,255,0.4)'} />}
                        </View>

                        {/* Main Count */}
                        <View className="items-center py-6">
                            <Text className="text-6xl font-bold text-white drop-shadow-sm">
                                {sayi}
                            </Text>
                            <Text className="text-xl font-medium tracking-widest text-white opacity-90 mt-1">
                                {sayili(m.gunBuyuk, sayi)}
                            </Text>
                        </View>

                        {buz ? (
                            <Text className="text-sm text-center text-white">{ys.buzGovde}</Text>
                        ) : (
                        <>
                        {/* Milestones */}
                        <View className="flex-row justify-center items-center gap-2 mb-6">
                            <HedefCircle target={7} icon="eco" color="green-300" />
                            <MaterialIcons name="arrow-forward" size={16} color="rgba(255,255,255,0.4)" style={yonluIkonStili('arrow-forward')} />
                            <HedefCircle target={21} icon="local_fire_department" color="yellow-300" />
                            <MaterialIcons name="arrow-forward" size={16} color="rgba(255,255,255,0.4)" style={yonluIkonStili('arrow-forward')} />
                            <HedefCircle target={60} icon="diamond" color="blue-300" />
                        </View>

                        {/* Footer Pill */}
                        <View className="items-center mb-4">
                            <View className="bg-black/10 px-4 py-1.5 rounded-full">
                                <Text className="text-xs text-orange-100 font-medium">
                                    {bicim(m.sonrakiHedef, {
                                        hedef: sonrakiHedef,
                                        durum: kalanGun > 0 ? sayili(m.kalanGun, kalanGun) : m.tamamlandi,
                                    })}
                                </Text>
                            </View>
                        </View>

                        <View
                            className="items-center mb-4"
                            accessible
                            accessibilityLabel={`${bicim(ys.kalanKoruma, { n: koruma })}. ${ys.kural}`}
                        >
                            <View className="flex-row items-center" style={{ gap: 6 }}>
                                {Array.from({ length: KORUMA_AZAMI }, (_, i) => (
                                    <FontAwesome5 key={i} name="shield-alt" size={16} color={i < koruma ? '#ffffff' : 'rgba(255,255,255,0.35)'} />
                                ))}
                                <Text className="text-sm font-medium text-white">{bicim(ys.kalanKoruma, { n: koruma })}</Text>
                            </View>
                            <Text className="text-xs text-center text-white mt-2">{ys.kural}</Text>
                        </View>
                        </>
                        )}

                        {widgetEklenebilir && (
                            <TouchableOpacity
                                testID="seri-widget-ekle"
                                onPress={() => void seriServisi().seriWidgetiniEkle()}
                                className="bg-white/20 py-3 mt-3 mb-3 rounded-xl flex-row items-center justify-center border border-white/30"
                                activeOpacity={0.8}
                                accessibilityRole="button"
                            >
                                <FontAwesome5 name="th-large" size={16} color="white" />
                                <Text className="text-white font-bold text-sm ml-2">{tumMetinler.gununAyeti.ayar.widgetEkleDugme}</Text>
                            </TouchableOpacity>
                        )}

                        {/* Paylas Butonu — seri 0 iken paylaşılacak başarı yok */}
                        {mevcutSeri > 0 && !buz && (
                            <TouchableOpacity
                                onPress={() => setPaylasimModalGorunur(true)}
                                className="bg-white/20 py-3 rounded-xl flex-row items-center justify-center space-x-2 border border-white/30"
                                activeOpacity={0.8}
                                accessibilityRole="button"
                                accessibilityLabel={m.paylasErisim}
                            >
                                <FontAwesome5 name="share-alt" size={16} color="white" style={{ marginRight: 8 }} />
                                {/* Sabit büyük harf: toUpperCase() Türkçe İ/ı'yı bozar (AGENTS.md) */}
                                <Text className="text-white font-bold text-sm">{m.paylasBuyuk}</Text>
                            </TouchableOpacity>
                        )}

                    </LinearGradient>
                </View>
            </View>

            {/* Paylasim Modali */}
            <PaylasimModal
                gorunur={paylasimModalGorunur}
                onKapat={() => setPaylasimModalGorunur(false)}
            >
                <PaylasilabilirSeri mevcutSeri={mevcutSeri} enUzunSeri={enUzunSeri} />
            </PaylasimModal>
        </Modal>
    );
};
