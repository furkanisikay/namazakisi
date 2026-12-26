import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { tarihiGorunumFormatinaCevir, gunAdiniAl, ISOTarihiDateNesnesiNeCevir } from '../../../core/utils/TarihYardimcisi';
import { bicim } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { sozlerBasligi } from '../../../core/namazSozu/namazSozu';

/**
 * Home page header component props.
 */
interface HomeHeaderProps {
    tarih: string;
    bugunMu: boolean;
    aktifGunMu?: boolean;
    onTarihTikla: () => void;
    /** Anlam kapılarını açar (İlerleme). */
    onKapilar?: () => void;
    /** Sıradaki anlam kapısı ("Fâtiha"); hepsi açıksa `null`, düğme yalnız ikon kalır. */
    kapiAdi?: string | null;
    /**
     * Günün selamı ("Hayırlı cumalar", "Kandiliniz mübarek olsun" — `core/samimiyet/selam`).
     * Yalnız bugün/aktif gün gösterilirken "Bugün" etiketinin yerine geçer; geçmiş günde yok.
     */
    selam?: string | null;
}

/**
 * Home page header component.
 * Displays current date and the next meaning door (Kıble Dalga 4'ten beri kendi sekmesinde;
 * header'daki kısayol kaldırıldı).
 * @param {HomeHeaderProps} props - Component props.
 * @returns {React.JSX.Element} Header with date info and door button.
 */
export const HomeHeader = React.memo<HomeHeaderProps>(({
    tarih,
    bugunMu,
    aktifGunMu,
    onTarihTikla,
    onKapilar,
    kapiAdi,
    selam,
}) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.anaEkran.baslik;
    const gosterilenSelam = (aktifGunMu || bugunMu) && selam ? selam : null;

    // Takvim yaprağı parçaları doğrudan tarihten (dile göre değişen biçimi bölmeden).
    const formatliTarih = tarihiGorunumFormatinaCevir(tarih);
    const tarihNesnesi = ISOTarihiDateNesnesiNeCevir(tarih);
    const gun = tarihNesnesi.getDate();
    const ay = metinler.tarih.aylarKisa[tarihNesnesi.getMonth()]; // "Oca"
    const yil = tarihNesnesi.getFullYear();
    const gunAdi = gunAdiniAl(tarih); // "Pazar"

    return (
        <View
            className="flex-row justify-between items-center px-6 py-4 border-b w-full z-50 backdrop-blur-md"
            style={{
                backgroundColor: renkler.kartArkaplan + 'E6', // %90 opacity
                borderColor: renkler.sinir
            }}
        >
            <TouchableOpacity
                className="flex-row items-center gap-3"
                onPress={onTarihTikla}
                activeOpacity={0.7}
                accessibilityRole="button"
                // Kısaltılmış ay ("Oca") yerine tam tarih okunur.
                accessibilityLabel={`${gosterilenSelam ? `${gosterilenSelam}. ` : ''}${bicim(m.tarihErisim, {
                    etiket: aktifGunMu ? m.aktifGunErisim : bugunMu ? m.bugun : m.seciliTarihErisim,
                    tarih: formatliTarih,
                    gun: gunAdi,
                })}`}
                accessibilityHint={m.tarihIpucu}
            >
                <View
                    className="p-2 rounded-lg items-center min-w-[3.5rem] border"
                    style={{
                        backgroundColor: renkler.arkaplan,
                        borderColor: renkler.sinir
                    }}
                >
                    <Text className="text-xs font-bold uppercase" style={{ color: renkler.durum.hata }}>
                        {ay}
                    </Text>
                    <Text className="text-lg font-bold leading-none" style={{ color: renkler.metin }}>
                        {gun}
                    </Text>
                </View>

                <View>
                    {gosterilenSelam ? (
                        <Text className="text-xs font-semibold" style={{ color: renkler.metin }} numberOfLines={1} testID="baslik-gun-selami">
                            {gosterilenSelam}
                        </Text>
                    ) : (
                        <Text className="text-xs font-medium" style={{ color: renkler.metinIkincil }}>
                            {aktifGunMu ? m.aktifGun : (bugunMu ? m.bugun : m.seciliTarih)}
                        </Text>
                    )}
                    {/* Sıra ve ayraç dile göre sözlükten ("Cumartesi, 2026" · "2026년 토요일"). */}
                    <Text testID="baslik-gun-yil" className="text-sm font-bold" style={{ color: renkler.metin }}>
                        {bicim(metinler.tarih.gunAdiYil, { gunAdi, yil })}
                    </Text>
                </View>
            </TouchableOpacity>

            <TouchableOpacity
                className="flex-row items-center gap-2 px-3 rounded-full border"
                style={{ minHeight: 44, flexShrink: 1, backgroundColor: renkler.birincil + '14', borderColor: renkler.birincil + '40' }}
                onPress={onKapilar}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={[sozlerBasligi(), kapiAdi].filter(Boolean).join(': ')}
                testID="baslik-kapi"
            >
                <FontAwesome5 name="door-open" size={14} color={renkler.birincil} />
                {kapiAdi ? (
                    <Text className="font-bold text-sm" style={{ color: renkler.metin, flexShrink: 1 }} numberOfLines={1}>
                        {kapiAdi}
                    </Text>
                ) : null}
            </TouchableOpacity>
        </View>
    );
});
HomeHeader.displayName = 'HomeHeader';
