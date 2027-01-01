/**
 * İzin açıklama kartı: telefonun penceresinden önce işin ne olduğunu bir sahne, bir başlık ve
 * bir cümleyle söyler. Yalnız `izinAl()` açar; kendiliğinden çıkmaz.
 *
 * - Pencere açılabiliyorsa tek düğme "Devam". iPhone'da vazgeçme yolu YOKTUR (Apple HIG: pencereden
 *   önceki ekran yalnız pencereye götürür), Android'de "Şimdi değil" durur.
 * - Pencere açılamıyorsa düğme ayar sayfasını açar, altındaki satır orada neye dokunulacağını gösterir;
 *   dönüşte izin yeniden okunur.
 * - Pencere, kart AÇIKKEN istenir: kapanan modalla aynı anda istemek bazı telefonlarda pencereyi yutar.
 */
import * as React from 'react';
import { Animated, AppState, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IzinTuru } from '../../../core/cihaz/izinTurleri';
import { metin } from '../../../core/dil/aktifDil';
import { useRenkler } from '../../../core/theme';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { useMetin } from '../../hooks/useMetin';
import { kisaBildirimGoster } from '../common/KisaBildirim';
import { EGRI } from '../hareket/sureler';
import { izinHostuBagla, type IzinIstegi } from './izinAl';
import { IzinSahnesi } from './IzinSahnesi';

const GIRIS_MS = 420;
const CIKIS_MS = 260;
/** "İzin verildi" onayının görünme süresi. */
const ONAY_MS = 1400;
/** iOS, kapanmakta olan pencere bitmeden yenisini sunamaz (kod okuyucu kartın ardından açılır). */
const KAPANIS_MS = Platform.OS === 'ios' ? 400 : 50;

const ios = () => Platform.OS === 'ios';
const servis = () => require('../../../domain/services/IzinServisi') as typeof import('../../../domain/services/IzinServisi');

/** Ayar sayfasında dokunulacak satır: adı ve görünüşü (anahtar ya da seçim). */
function useAyarSatiri(tur: IzinTuru): { ad: string; secim: boolean } {
    const m = useMetin();
    const a = m.ortak.izin.ayar;
    switch (tur) {
        case 'bildirim':
            return { ad: a.bildirim, secim: false };
        case 'konum':
            return { ad: a.kullanirken, secim: true };
        case 'cami':
        case 'yol':
            return { ad: a.herZaman, secim: true };
        case 'dnd':
            return { ad: a.dnd, secim: false };
        case 'kible':
        case 'qr':
            return ios() ? { ad: m.kible.sekme.kamera, secim: false } : { ad: a.kullanirken, secim: true };
        case 'takvim':
        case 'takvimEkle':
            return { ad: ios() ? a.takvimIos : a.takvim, secim: true };
        case 'alarm':
            return { ad: ios() ? a.alarmIos : a.alarm, secim: false };
        case 'tamEkran':
            return { ad: a.tamEkran, secim: false };
        case 'sayac':
            return { ad: a.sayac, secim: false };
        case 'yerelAg':
            return { ad: m.ortak.izin.kart.yerelAg.baslik, secim: false };
    }
}

const Kart: React.FC<{ istek: IzinIstegi; onKapandi: (verildi: boolean) => void }> = ({ istek, onKapandi }) => {
    const { tur } = istek;
    const m = useMetin();
    const kart = m.ortak.izin.kart[tur];
    const satir = useAyarSatiri(tur);
    const renkler = useRenkler();
    const azalt = useHareketAzalt();
    const { bottom: alt } = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const en = Math.min(width, 560);
    const [pencere, setPencere] = React.useState(() => servis().pencereAcilir(tur, istek.durum));
    const ayarda = !pencere || servis().ayardaBiter(tur);
    const [mesgul, setMesgul] = React.useState(false);
    const [verildi, setVerildi] = React.useState(false);
    const y = React.useRef(new Animated.Value(0)).current;
    const kapaniyor = React.useRef(false);
    const isteniyor = React.useRef(false);
    const ayardaBekliyor = React.useRef(false);
    const zamanlayici = React.useRef<ReturnType<typeof setTimeout> | null>(null);
    const azaltRef = React.useRef(azalt);
    azaltRef.current = azalt;

    React.useEffect(() => {
        if (azaltRef.current) y.setValue(1);
        else Animated.timing(y, { toValue: 1, duration: GIRIS_MS, easing: EGRI.giris, useNativeDriver: true }).start();
        return () => {
            if (zamanlayici.current) clearTimeout(zamanlayici.current);
        };
    }, [y]);

    const kapat = React.useCallback(
        (sonuc: boolean) => {
            if (kapaniyor.current) return;
            kapaniyor.current = true;
            if (azaltRef.current) onKapandi(sonuc);
            else Animated.timing(y, { toValue: 0, duration: CIKIS_MS, easing: EGRI.cikis, useNativeDriver: true }).start(() => onKapandi(sonuc));
        },
        [onKapandi, y],
    );

    const sonucla = React.useCallback(async () => {
        const durum = await servis().izinOku(tur);
        if (durum !== 'verildi') return kapat(false);
        // Yerel ağın sonucu okunamaz; "verildi" demek yalnız "anlatıldı"dır, onay gösterilmez.
        if (tur === 'yerelAg') return kapat(true);
        setVerildi(true);
        zamanlayici.current = setTimeout(() => kapat(true), ONAY_MS);
    }, [kapat, tur]);

    React.useEffect(() => {
        const abonelik = AppState.addEventListener('change', (d) => {
            if (d !== 'active' || !ayardaBekliyor.current || isteniyor.current) return;
            ayardaBekliyor.current = false;
            void sonucla();
        });
        return () => abonelik.remove();
    }, [sonucla]);

    const ayariAc = async () => {
        ayardaBekliyor.current = true;
        if (await servis().izinAyariniAc(tur)) return;
        ayardaBekliyor.current = false;
        kisaBildirimGoster(metin().genel.ortak.ayarEkraniAcilamadi, true);
    };

    const devam = async () => {
        if (mesgul || verildi) return;
        setMesgul(true);
        try {
            if (!pencere) return await ayariAc();
            isteniyor.current = true;
            let acildi = false;
            const abonelik = AppState.addEventListener('change', (d) => {
                if (d !== 'active') acildi = true;
            });
            await servis().izinIste(tur);
            abonelik.remove();
            isteniyor.current = false;
            if (acildi || tur === 'yerelAg' || (await servis().izinOku(tur)) === 'verildi') return await sonucla();
            // Telefon pencereyi göstermedi (bir daha soramıyor): doğru ayar sayfası açılır.
            setPencere(false);
            await ayariAc();
        } finally {
            setMesgul(false);
        }
    };

    const vazgec = React.useCallback(() => {
        if (!isteniyor.current && !verildi) kapat(false);
    }, [kapat, verildi]);
    useDonanimGeriTusu(true, vazgec);

    const vazgecilir = !ios() || ayarda;
    return (
        <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={vazgec}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }} accessibilityViewIsModal>
                <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)', opacity: y }]}>
                    <Pressable style={{ flex: 1 }} onPress={vazgecilir ? vazgec : undefined} accessible={false} />
                </Animated.View>
                <Animated.View
                    testID={`izin-karti-${tur}`}
                    style={[
                        st.kart,
                        { width: en, maxHeight: height * 0.94, backgroundColor: renkler.kartArkaplan, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] },
                    ]}
                >
                    <ScrollView bounces={false} contentContainerStyle={{ paddingBottom: 16 + alt }}>
                        <IzinSahnesi tur={tur} en={en} verildi={verildi} />
                        <View style={{ paddingHorizontal: 24, paddingTop: 20 }}>
                            <Text accessibilityRole="header" style={[st.baslik, { color: renkler.metin }]}>{kart.baslik}</Text>
                            <Text style={[st.cumle, { color: renkler.metinIkincil }]}>{kart.cumle}</Text>
                            {ayarda && !verildi ? (
                                <View style={[st.satir, { borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }]} testID="izin-ayar-satiri">
                                    <FontAwesome5 name="hand-point-up" size={17} color={renkler.birincil} solid />
                                    <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: renkler.metin }}>{satir.ad}</Text>
                                    <FontAwesome5 name={satir.secim ? 'dot-circle' : 'toggle-on'} size={satir.secim ? 20 : 24} color={renkler.birincil} />
                                </View>
                            ) : null}
                            <TouchableOpacity
                                testID="izin-devam"
                                onPress={() => void devam()}
                                disabled={mesgul || verildi}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: mesgul || verildi, busy: mesgul }}
                                style={[st.dugme, { backgroundColor: renkler.birincil }]}
                            >
                                <Text style={{ fontSize: 17, fontWeight: '700', textAlign: 'center', color: renkler.birincilMetin }}>
                                    {ayarda ? m.ortak.ayarlariAcin : m.ortak.izin.devam}
                                </Text>
                            </TouchableOpacity>
                            {vazgecilir ? (
                                <TouchableOpacity testID="izin-vazgec" onPress={vazgec} disabled={verildi} accessibilityRole="button" style={st.ikincil}>
                                    <Text style={{ fontSize: 16, fontWeight: '600', textAlign: 'center', color: renkler.metinIkincil }}>{m.kurulum.haber.simdiDegil}</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    </ScrollView>
                </Animated.View>
            </View>
        </Modal>
    );
};

export const IzinKartiKatmani: React.FC = () => {
    const [istek, setIstek] = React.useState<IzinIstegi | null>(null);
    const bekleyen = React.useRef<IzinIstegi | null>(null);

    React.useEffect(() => {
        const ayir = izinHostuBagla((yeni) => {
            bekleyen.current = yeni;
            setIstek(yeni);
        });
        return () => {
            ayir();
            // Ekran kartla birlikte kalktıysa bekleyen iş askıda kalmasın.
            bekleyen.current?.bitir(false);
        };
    }, []);

    const kapandi = React.useCallback((verildi: boolean) => {
        const biten = bekleyen.current;
        bekleyen.current = null;
        setIstek(null);
        setTimeout(() => biten?.bitir(verildi), KAPANIS_MS);
    }, []);

    return istek ? <Kart istek={istek} onKapandi={kapandi} /> : null;
};

const st = StyleSheet.create({
    kart: { alignSelf: 'center', borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' },
    baslik: { fontSize: 22, lineHeight: 28, fontWeight: '700', textAlign: 'center' },
    cumle: { fontSize: 15.5, lineHeight: 22, textAlign: 'center', marginTop: 8 },
    satir: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, paddingVertical: 8, marginTop: 18 },
    dugme: { minHeight: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, marginTop: 20 },
    ikincil: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
