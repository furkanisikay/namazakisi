/**
 * "Ana ekranınıza ekleyin": ana ekrana gelecek kutuların kendisi yan yana, her birinin altında
 * "Ekleyin" (telefonun ekleme penceresi). Başlatıcı desteklemiyorsa ve iPhone'da çizilmez.
 */
import * as React from 'react';
import { Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import { Logger } from '../../../core/utils/Logger';
import { useMetin } from '../../hooks/useMetin';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { kisaBildirimGoster } from '../common/KisaBildirim';
import { kutuEkle, kutuKartiGosterilsinMi, kutuOnizlemesi, type KutuAdi } from '../../../domain/services/namazKutusu';

const YUKSEKLIK = 128;
/** En/boy native çizimle aynıdır (`KutuOnizleme.kt`). */
const KUTULAR: { ad: KutuAdi; oran: number }[] = [
    { ad: 'genis', oran: 360 / 172 },
    { ad: 'kucuk', oran: 1 },
    { ad: 'ayet', oran: 300 / 180 },
];

/** Son çizim: sayfaya dönünce kutu boş başlamaz, yenisi gelince değişir. */
const sonResim: Partial<Record<KutuAdi, string>> = {};

const KutuResmi: React.FC<{ ad: KutuAdi; oran: number; etiket: string }> = ({ ad, oran, etiket }) => {
    const renkler = useRenkler();
    const azalt = useHareketAzalt();
    const [adres, setAdres] = React.useState<string | null>(sonResim[ad] ?? null);
    React.useEffect(() => {
        let iptal = false;
        kutuOnizlemesi(ad)
            .then((a) => {
                if (a) sonResim[ad] = a;
                if (!iptal && a) setAdres(a);
            })
            .catch((e) => Logger.warn('AnaEkranaEkle', 'Kutu resmi alinamadi', e));
        return () => {
            iptal = true;
        };
    }, [ad]);
    return (
        <View
            testID={adres ? `kutu-resmi-${ad}` : undefined}
            accessible
            accessibilityRole="image"
            accessibilityLabel={etiket}
            style={{ height: YUKSEKLIK, width: YUKSEKLIK * oran, borderRadius: 16, overflow: 'hidden', backgroundColor: renkler.arkaplan, alignItems: 'center', justifyContent: 'center' }}
        >
            <FontAwesome5 name={ad === 'ayet' ? 'quran' : 'globe-asia'} size={28} color={renkler.sinir} solid />
            {adres ? (
                <Image source={{ uri: adres }} fadeDuration={azalt ? 0 : 240} style={{ position: 'absolute', width: '100%', height: '100%' }} />
            ) : null}
        </View>
    );
};

export const AnaEkranaEkleKarti: React.FC = () => {
    const renkler = useRenkler();
    const s = useMetin();
    const m = s.saat.sayfa;
    const { butonTiklandiFeedback } = useFeedback();
    const [goster, setGoster] = React.useState(false);
    React.useEffect(() => {
        let iptal = false;
        kutuKartiGosterilsinMi()
            .then((g) => {
                if (!iptal && g) setGoster(true);
            })
            .catch(() => undefined);
        return () => {
            iptal = true;
        };
    }, []);
    if (!goster) return null;

    const adlar: Record<KutuAdi, string> = { genis: m.genis, kucuk: m.kucuk, ayet: s.gununAyeti.baslik };
    const ekle = async (ad: KutuAdi) => {
        await butonTiklandiFeedback();
        const acildi = await kutuEkle(ad).catch(() => false);
        // Pencere açılmadıysa elle ekleme yolu söylenir; dokunuş karşılıksız kalmaz.
        if (!acildi) kisaBildirimGoster(s.gununAyeti.ayar.widgetEkleyinAciklama, true);
    };

    return (
        <View testID="ana-ekrana-ekle" style={{ borderRadius: 24, backgroundColor: renkler.kartArkaplan, paddingVertical: 16, marginBottom: 16 }}>
            <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700', color: renkler.metin, paddingHorizontal: 16 }}>
                {s.gununAyeti.ayar.widgetEkleDugme}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingTop: 12 }}>
                {KUTULAR.map(({ ad, oran }) => (
                    <View key={ad}>
                        <KutuResmi ad={ad} oran={oran} etiket={adlar[ad]} />
                        <Text style={{ fontSize: 13, fontWeight: '500', color: renkler.metin, textAlign: 'center', marginTop: 8 }}>{adlar[ad]}</Text>
                        <TouchableOpacity
                            testID={`kutu-ekle-${ad}`}
                            onPress={() => ekle(ad)}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityLabel={`${s.cihaz.ekle.ekleyin}: ${adlar[ad]}`}
                            style={{ marginTop: 8, minHeight: 44, borderRadius: 16, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.birincil }}
                        >
                            <FontAwesome5 name="plus" size={12} color={renkler.birincilMetin} />
                            <Text style={{ marginLeft: 8, fontSize: 14, fontWeight: '700', color: renkler.birincilMetin }}>{s.cihaz.ekle.ekleyin}</Text>
                        </TouchableOpacity>
                    </View>
                ))}
            </ScrollView>
        </View>
    );
};
