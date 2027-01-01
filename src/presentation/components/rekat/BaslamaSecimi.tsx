/** "Kendiliğinden başlasın" açıkken neyle başlayacağı: alışılan saat, camide olmak ya da ikisi. */
import * as React from 'react';
import { Linking, Modal, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { bicim } from '../../../core/dil/aktifDil';
import { OKUNABILIR_MAKS_GENISLIK_DP } from '../../../core/utils/ekranSinifi';
import type { RekatAyarlari } from '../../../core/rekat/rekatAyarlari';
import { useMetin } from '../../hooks/useMetin';
import { useCamideyim } from '../../hooks/useCamideyim';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { BildirimModali } from '../common/BildirimModali';
import { KonumIzniDisclosureModali } from '../KonumIzniDisclosureModali';
import { IkonCipi } from '../ortak/IkonCipi';

interface Ozellikler {
    ayarlar: RekatAyarlari;
    /** Alışılan saatte başlayacak vakitlerin adları; hiçbiri bilinmiyorsa boş. */
    vakitler: string;
    onDegistir: (d: Partial<RekatAyarlari>) => void;
}

export const BaslamaSecimi: React.FC<Ozellikler> = ({ ayarlar, vakitler, onDegistir }) => {
    const renkler = useRenkler();
    const s = useMetin();
    const m = s.rekat;
    const c = useCamideyim();
    const [adim, setAdim] = React.useState<'kapali' | 'tanitim' | 'riza' | 'izinYok'>('kapali');

    // Camideyim sonradan kapatıldıysa seçim işlemez: işaretli görünmez, dokununca yeniden açtırır.
    const taniyor = c.ayarlar.aktif && c.durum?.izin === 'tamam';
    const camide = ayarlar.cami && taniyor;

    /** Son kalan seçim kapatılınca ana anahtar kapanır; seçim yerinde durur, yeniden açınca aynısı gelir. */
    const sec = (ad: 'alisilan' | 'cami', acik: boolean, obur: boolean) => onDegistir(acik || obur ? { [ad]: acik } : { oto: false });

    const camideyimiAc = async () => {
        const sonuc = await c.guncelle({ aktif: true });
        if (sonuc === 'izinYok') return setAdim('izinYok');
        setAdim('kapali');
        onDegistir({ cami: true });
    };
    const tanitimiKabul = async () => {
        const arka = await Location.getBackgroundPermissionsAsync().catch(() => null);
        if (arka?.status === 'granted') await camideyimiAc();
        else setAdim('riza');
    };
    const izniIste = async () => {
        setAdim('kapali');
        try {
            const on = await Location.requestForegroundPermissionsAsync();
            const arka = on?.status === 'granted' ? await Location.requestBackgroundPermissionsAsync() : null;
            if (arka?.status === 'granted') await camideyimiAc();
            else setAdim('izinYok');
        } catch {
            setAdim('izinYok');
        }
    };

    const cip = (ikon: string, ad: string, alt: string, secili: boolean, onPress: () => void, testID: string) => (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            activeOpacity={0.8}
            accessibilityRole="checkbox"
            accessibilityLabel={alt ? `${ad}. ${alt}` : ad}
            accessibilityState={{ checked: secili }}
            style={[styles.cip, { borderColor: secili ? renkler.birincil : renkler.sinir, backgroundColor: secili ? renkler.birincil + '1A' : renkler.kartArkaplan }]}
        >
            <FontAwesome5 name={ikon} size={14} color={secili ? renkler.birincil : renkler.metinIkincil} solid />
            <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: renkler.metin }}>{ad}</Text>
                {alt ? <Text style={{ fontSize: 12, color: renkler.metinIkincil }}>{alt}</Text> : null}
            </View>
            {/* Yer tutmaz: seçilince yazı alt satıra kaymasın. */}
            {secili ? <FontAwesome5 name="check" size={9} color={renkler.birincil} solid style={{ position: 'absolute', top: 6, end: 7 }} /> : null}
        </TouchableOpacity>
    );

    return (
        <View style={{ paddingBottom: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {cip('clock', m.alisilan, vakitler, ayarlar.alisilan, () => sec('alisilan', !ayarlar.alisilan, camide), 'rekat-alisilan')}
                {c.kullanilabilir
                    ? cip(
                          'mosque',
                          m.camide,
                          // Saat seçili olsa da camide telefon sayar.
                          ayarlar.cihaz === 'saat' ? s.cihaz.cihazlarim.buTelefon : m.camideYer,
                          camide,
                          () => (camide ? sec('cami', false, ayarlar.alisilan) : taniyor ? onDegistir({ cami: true }) : setAdim('tanitim')),
                          'rekat-camide'
                      )
                    : null}
            </View>
            {ayarlar.alisilan && !vakitler ? (
                <Text style={{ fontSize: 13, lineHeight: 18, marginTop: 8, marginHorizontal: 4, color: renkler.metinIkincil }}>
                    {bicim(m.otoYok, { kildim: s.vakit.eylem.kildim })}
                </Text>
            ) : null}

            {adim === 'tanitim' ? <Tanitim onKabul={() => void tanitimiKabul()} onKapat={() => setAdim('kapali')} /> : null}
            <KonumIzniDisclosureModali gorunur={adim === 'riza'} tip="camideyim" onKabul={() => void izniIste()} onReddet={() => setAdim('kapali')} />
            <BildirimModali
                gorunur={adim === 'izinYok'}
                tip="bilgi"
                baslik={s.cami.sessiz.herZamanBaslik}
                mesaj={s.cami.sessiz.herZamanMesaj}
                birincilEtiket={s.cami.sessiz.ayarlariAcin}
                birincilIkon="external-link-alt"
                onBirincil={() => {
                    setAdim('kapali');
                    Linking.openSettings().catch(() => undefined);
                }}
                onKapat={() => setAdim('kapali')}
            />
        </View>
    );
};

const Tanitim: React.FC<{ onKabul: () => void; onKapat: () => void }> = ({ onKabul, onKapat }) => {
    const renkler = useRenkler();
    const s = useMetin();
    const alt = useSafeAreaInsets().bottom;
    useDonanimGeriTusu(true, onKapat);
    return (
        <Modal visible animationType="slide" transparent statusBarTranslucent onRequestClose={onKapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                <TouchableWithoutFeedback onPress={onKapat} accessible={false}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                </TouchableWithoutFeedback>
                <View testID="rekat-camideyim" style={[styles.pencere, { backgroundColor: renkler.arkaplan, paddingBottom: alt + 20 }]} accessibilityViewIsModal>
                    <IkonCipi ikon="mosque" boyut="buyuk" />
                    <Text accessibilityRole="header" style={[styles.baslik, { color: renkler.metin }]}>
                        {s.rekat.camideyimAnlar}
                    </Text>
                    <Text style={[styles.aciklama, { color: renkler.metinIkincil }]}>{s.rekat.camideyimAcinca}</Text>
                    <TouchableOpacity testID="rekat-camideyim-ac" onPress={onKabul} activeOpacity={0.8} accessibilityRole="button" style={[styles.dugme, { backgroundColor: renkler.birincil }]}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: '#FFFFFF' }}>{s.rekat.camideyimiAcin}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={onKapat} activeOpacity={0.7} accessibilityRole="button" style={styles.baglanti}>
                        <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{s.kaza.oneri.simdiDegil}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    cip: { flexGrow: 1, flexBasis: '45%', minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1.5, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 9 },
    pencere: { width: '100%', maxWidth: OKUNABILIR_MAKS_GENISLIK_DP, alignSelf: 'center', alignItems: 'center', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 24, paddingHorizontal: 22 },
    baslik: { fontSize: 20, fontWeight: '700', textAlign: 'center', marginTop: 14 },
    aciklama: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 8 },
    dugme: { alignSelf: 'stretch', minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
    baglanti: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 20, marginTop: 4 },
});
