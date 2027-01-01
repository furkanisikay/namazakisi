/**
 * Camilerim — Namazda sessiz'in harita alt sayfası (sade tasarım, Dalga 3). Eskiden
 * Camideyim sayfasının iç "Harita" sekmesiydi; iç sekme çubuğu kalktı. Harita bileşeni
 * ve yazma yolu (`useCamideyim` → native) aynıdır.
 */
import * as React from 'react';
import { Platform, Text, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../core/theme';
import { useCamideyim, type CamideyimDurumu } from '../hooks/useCamideyim';
import { CamiHaritasi } from '../components/cami/CamiHaritasi';
import * as kopru from '../../../modules/expo-cami-geofence/src';
import { useMetin } from '../hooks/useMetin';

// iPhone'da native Camideyim yok: yerler uygulamada tutulur, cami bildirimiyle izlenir.
// Seçim süreç boyunca sabit (kanca sırası değişmez); iPhone kancası tembel yüklenir.
const useCamiDurumu = (): CamideyimDurumu =>
    (Platform.OS === 'ios' && !kopru.camiModuluVarMi()
        ? (require('../hooks/useIosCamideyim') as typeof import('../hooks/useIosCamideyim')).useIosCamideyim
        : useCamideyim)();

export const CamilerimSayfasi: React.FC<{ route?: { params?: { yerId?: string } } }> = ({ route }) => {
    const renkler = useRenkler();
    const c = useCamiDurumu();
    const m = useMetin().cami.camilerim;
    if (!c.kullanilabilir) {
        return (
            <View style={{ flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.arkaplan }}>
                <FontAwesome5 name="mosque" size={28} color={renkler.metinIkincil} solid />
                <Text style={{ fontSize: 14, textAlign: 'center', marginTop: 12, color: renkler.metinIkincil }}>
                    {m.yok}
                </Text>
            </View>
        );
    }
    return (
        <View style={{ flex: 1, backgroundColor: renkler.arkaplan }}>
            <CamiHaritasi c={c} ilkYerId={route?.params?.yerId} />
        </View>
    );
};

export default CamilerimSayfasi;
