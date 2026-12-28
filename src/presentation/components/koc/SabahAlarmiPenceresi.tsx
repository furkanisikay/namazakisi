/**
 * Koçun sabah alarmı penceresi: öneri bildirimine dokununca açılır. Alarm buradan kurulur,
 * kurulduktan sonra aynı pencereden tek dokunuşla kapanır.
 *
 * Pencere gerçek alarmın ne yaptığını (sessizde çalar) kendisi yazdığı için "Alarmı kurun"
 * ortak alarm rızasıdır (`useGenelRiza`); ayrı onay penceresi açılmaz.
 */
import * as React from 'react';
import { Animated, Easing, Image, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bicim } from '../../../core/dil/aktifDil';
import { dakikaKisa } from '../../../core/dil/sure';
import { ilkSabahAlarmi } from '../../../core/koc/sabahAlarmiOnerisi';
import { sabahAlarminiAc, sabahAlarminiKapat } from '../../../core/muhafiz/matrisIslemleri';
import { muhafizMatrisiniCoz } from '../../../core/muhafiz/motorAdaptoru';
import { useRenkler } from '../../../core/theme';
import { bugunuAl } from '../../../core/utils/TarihYardimcisi';
import { kocOnerisiKabulEdildi } from '../../../domain/services/KocOneriServisi';
import { useAlarmIzinleri } from '../../hooks/useAlarmIzinleri';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { useGenelRiza } from '../../hooks/useGenelRiza';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { useMetin } from '../../hooks/useMetin';
import { useMuhafizPlanlama } from '../../hooks/useMuhafizPlanlama';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { matrisiGuncelle } from '../../store/muhafizSlice';

const saatYaz = (t: Date) => `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;

/** Bildirimin resmi; saat bir kez çalar gibi sallanır. */
const Sahne: React.FC<{ kuruldu: boolean }> = ({ kuruldu }) => {
    const renkler = useRenkler();
    const azalt = useHareketAzalt();
    const t = React.useRef(new Animated.Value(0)).current;
    React.useEffect(() => {
        if (azalt) return;
        t.setValue(0);
        const a = Animated.timing(t, { toValue: 1, duration: 900, delay: 250, easing: Easing.linear, useNativeDriver: true });
        a.start();
        return () => a.stop();
    }, [azalt, kuruldu, t]);
    return (
        <View style={s.sahne} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Image source={require('../../../../assets/bildirim/imsak.jpg')} style={StyleSheet.absoluteFill as object} resizeMode="cover" />
            <Animated.View
                style={[
                    s.saat,
                    { backgroundColor: renkler.kartArkaplan },
                    { transform: [{ rotate: t.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: ['0deg', '-14deg', '12deg', '-9deg', '5deg', '0deg'] }) }] },
                ]}
            >
                <FontAwesome5 name={kuruldu ? 'check' : 'bell'} size={26} color={renkler.birincil} solid />
            </Animated.View>
        </View>
    );
};

export const SabahAlarmiPenceresi: React.FC<{ onKapat: () => void }> = ({ onKapat }) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.koc.sabah;
    const alt = useSafeAreaInsets().bottom;
    const dispatch = useAppDispatch();
    const muhafiz = useAppSelector((d) => d.muhafiz);
    const koordinatlar = useAppSelector((d) => d.konum.koordinatlar);
    const sayacAyarlari = useAppSelector((d) => d.vakitSayac.ayarlar);
    const matris = React.useMemo(() => muhafizMatrisiniCoz(muhafiz), [muhafiz]);
    const { planlamayiKuyrugaAl } = useMuhafizPlanlama({ aktif: muhafiz.aktif, matris, koordinatlar, sayacAyarlari });
    const izinler = useAlarmIzinleri(true, Platform.OS === 'ios' ? 'ios' : 'android');
    const riza = useGenelRiza();
    const [izinYok, setIzinYok] = React.useState(false);
    useDonanimGeriTusu(muhafiz.aktif, onKapat);

    // Kurulu alarmın saati de aynı hesaptan çıkar: kapalı hâli açılmış gibi hesaplanır.
    const alarm = React.useMemo(() => ilkSabahAlarmi(sabahAlarminiKapat(matris), koordinatlar, new Date()), [matris, koordinatlar]);
    const kuruldu = matris.imsak.seviyeler.some((x) => x.kanallar.alarm === true);

    const kur = async () => {
        if (Platform.OS === 'ios' ? (await izinler.izinIste(false)) !== 'izinli' : izinler.tamAlarm === false) {
            setIzinYok(true);
            return;
        }
        riza.ver({ alarmOnayi: true });
        dispatch(matrisiGuncelle(sabahAlarminiAc(matris)));
        planlamayiKuyrugaAl();
        void kocOnerisiKabulEdildi('sabahAlarmi', bugunuAl());
    };
    const kapat = () => {
        dispatch(matrisiGuncelle(sabahAlarminiKapat(matris)));
        // Pencere açık kalır: aynı anda kapansa planlayıcı yeni matrisi görmeden sökülür, alarm çalardı.
        planlamayiKuyrugaAl();
    };

    const [etiket, eylem] = kuruldu
        ? [metinler.koc.tamam, onKapat]
        : izinYok
          ? [metinler.cihaz.eylemEtiketleri.alarmIzni, () => void (Platform.OS === 'ios' ? izinler.ayariAc() : izinler.tamAlarmAyariAc()).then(() => setIzinYok(false))]
          : [m.kur, () => void kur()];

    // Bildirimden soğuk açılışta ayarlar henüz okunmamıştır (`aktif: false` başlangıç hâli): varsayılan
    // matris üzerine alarm yazılırsa kişinin ayarı silinir. Öneri zaten yalnız muhafız açıkken gelir.
    if (!muhafiz.aktif) return null;

    return (
        <Modal visible animationType="fade" transparent statusBarTranslucent onRequestClose={onKapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} onPress={onKapat} accessible={false} />
                <View testID="koc-sabah-penceresi" style={[s.sayfa, { backgroundColor: renkler.kartArkaplan, paddingBottom: 16 + alt }]}>
                    <Sahne kuruldu={kuruldu} />
                    <Text className="text-xl font-bold mt-4" style={{ color: renkler.metin }} accessibilityRole="header">
                        {kuruldu ? m.kuruldu : m.baslik}
                    </Text>
                    {alarm ? (
                        <Text className="text-base mt-1.5" style={{ color: renkler.metin }}>
                            {bicim(m.saat, {
                                gun: alarm.gun === bugunuAl() ? metinler.genel.sekmeler.bugun : metinler.ozelGun.yarin,
                                saat: saatYaz(alarm.alarm),
                                sure: dakikaKisa(Math.round((alarm.gunes.getTime() - alarm.alarm.getTime()) / 60_000)),
                            })}
                        </Text>
                    ) : null}
                    <Text className="text-sm mt-1" style={{ color: renkler.metinIkincil }} accessibilityLiveRegion="polite">
                        {izinYok && !kuruldu ? m.izinYok : m.sessizde}
                    </Text>
                    <TouchableOpacity
                        testID="koc-sabah-birincil"
                        onPress={eylem}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        className="items-center justify-center rounded-2xl mt-5 px-4 py-3.5"
                        style={{ backgroundColor: renkler.birincil }}
                    >
                        <Text className="text-base font-bold text-center" style={{ color: renkler.birincilMetin }}>{etiket}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        testID="koc-sabah-ikincil"
                        onPress={kuruldu ? kapat : onKapat}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        className="items-center justify-center mt-1 px-4"
                        style={{ minHeight: 48 }}
                    >
                        <Text className="text-base font-semibold text-center" style={{ color: renkler.metinIkincil }}>
                            {kuruldu ? m.kapat : metinler.koc.gerekYok}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const s = StyleSheet.create({
    sayfa: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
    sahne: { height: 170, borderRadius: 18, overflow: 'hidden' },
    saat: { position: 'absolute', right: 18, bottom: 18, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
