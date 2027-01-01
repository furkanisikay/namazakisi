/**
 * Koçun önerisinin penceresi: bildirime dokununca açılır. Önerilen özellik buradan tek dokunuşla
 * açılır, açıldıktan sonra aynı pencereden kapanır.
 *
 * Alarmın ve sesli okumanın ne yaptığını (sessizde çalar, yüksek sesle söyler) pencere kendisi
 * yazdığı için birincil düğme ortak rızadır (`useGenelRiza`); ayrı onay penceresi açılmaz.
 */
import * as React from 'react';
import { Animated, Easing, Image, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bicim, sayili } from '../../../core/dil/aktifDil';
import { dakikaKisa } from '../../../core/dil/sure';
import type { KocOneriId } from '../../../core/koc/oneriHafizasi';
import { cikisParcalari, saatYaz } from '../../../core/koc/oneriMetni';
import { ERKEN_YATSI_ONCE_DK, girisYonluMu, hatirlatmayiOneAl, ilkSesliOkuma, type KocOneriEki, sesliAcikMi, sesliOkumayiAc, sesliOkumayiKapat, siradakiPlan, yatsiyiErkeneAl } from '../../../core/koc/oneriler';
import type { YatisAyarlari } from '../../../core/yatis/yatisAyarlari';
import { ilkSabahAlarmi } from '../../../core/koc/sabahAlarmiOnerisi';
import { presetUygula, sabahAlarminiAc, sabahAlarminiKapat, vaktinYonunuDegistir } from '../../../core/muhafiz/matrisIslemleri';
import type { MuhafizMatrisi, MuhafizVakti } from '../../../core/muhafiz/matrisTipleri';
import { muhafizMatrisiniCoz } from '../../../core/muhafiz/motorAdaptoru';
import { NAFILE_ADLARI } from '../../../core/nafile/nafileTipleri';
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
import { HATIRLATMA_PRESETLERI, matrisiGuncelle, muhafizAyarlariniGuncelle } from '../../store/muhafizSlice';
import { nafileAyariniGuncelle } from '../../store/nafileSlice';
import { yatisHatirlatmaAyariniGuncelle, yatisHatirlatmaAyarlariniYukle } from '../../store/yatisHatirlatmaSlice';

export interface KocPenceresiOnerisi {
    id: Exclude<KocOneriId, 'kildimDugmesi' | 'kutu'>;
    vakit: MuhafizVakti;
    ek?: KocOneriEki;
}

const alarmMi = ({ id }: KocPenceresiOnerisi) => id === 'sabahAlarmi' || id === 'bayramSonrasi';

const RESIMLER = {
    imsak: require('../../../../assets/bildirim/imsak.jpg'),
    kusluk: require('../../../../assets/bildirim/kusluk.jpg'),
    ogle: require('../../../../assets/bildirim/ogle.jpg'),
    ikindi: require('../../../../assets/bildirim/ikindi.jpg'),
    aksam: require('../../../../assets/bildirim/aksam.jpg'),
    yatsi: require('../../../../assets/bildirim/yatsi.jpg'),
} as const;
const IKONLAR = { bayramSonrasi: 'bell', hafifDuzey: 'bell-slash', gunKisaliyor: 'clock', erkenYatsi: 'moon', sabahAlarmi: 'bell', sesliOkuma: 'volume-up', erkenHatirlatma: 'clock', kusluk: 'sun' } as const;

/** Bildirimin resmi; simge bir kez çalar gibi sallanır. */
const Sahne: React.FC<{ kuruldu: boolean; resim: number; ikon: string }> = ({ kuruldu, resim, ikon }) => {
    const renkler = useRenkler();
    const azalt = useHareketAzalt();
    const { width } = useWindowDimensions();
    const t = React.useRef(new Animated.Value(0)).current;
    React.useEffect(() => {
        if (azalt) return;
        t.setValue(0);
        const a = Animated.timing(t, { toValue: 1, duration: 900, delay: 250, easing: Easing.linear, useNativeDriver: true });
        a.start();
        return () => a.stop();
    }, [azalt, kuruldu, t]);
    return (
        <View testID="koc-sahne" style={[s.sahne, { height: Math.min(260, (Math.min(width, 560) - 32) / 1.5) }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Image source={resim} style={s.resim} resizeMode="cover" />
            <Animated.View
                style={[
                    s.saat,
                    { backgroundColor: renkler.kartArkaplan },
                    { transform: [{ rotate: t.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: ['0deg', '-14deg', '12deg', '-9deg', '5deg', '0deg'] }) }] },
                ]}
            >
                <FontAwesome5 name={kuruldu ? 'check' : ikon} size={26} color={renkler.birincil} solid />
            </Animated.View>
        </View>
    );
};

const matrisAcik = (o: KocPenceresiOnerisi, m: MuhafizMatrisi): boolean =>
    alarmMi(o)
        ? m.imsak.seviyeler.some((x) => x.kanallar.alarm === true)
        : o.id === 'sesliOkuma'
          ? sesliAcikMi(m, o.vakit)
          : girisYonluMu(m, o.vakit);

function matrisiCevir(o: KocPenceresiOnerisi, m: MuhafizMatrisi, ac: boolean, yogunluk: string): MuhafizMatrisi {
    const { id, vakit } = o;
    if (alarmMi(o)) return ac ? sabahAlarminiAc(m) : sabahAlarminiKapat(m);
    if (id === 'sesliOkuma') return ac ? sesliOkumayiAc(m, vakit) : sesliOkumayiKapat(m, vakit);
    if (ac) return hatirlatmayiOneAl(m, vakit, yogunluk);
    const cikis = HATIRLATMA_PRESETLERI[yogunluk as keyof typeof HATIRLATMA_PRESETLERI] ?? HATIRLATMA_PRESETLERI.normal;
    return { ...m, [vakit]: vaktinYonunuDegistir(m[vakit], vakit, 'cikisaDogru', cikis.seviyeler, yogunluk) };
}

export const KocPenceresi: React.FC<{ oneri: KocPenceresiOnerisi; onKapat: () => void; onTakvim: () => void }> = ({ oneri, onKapat, onTakvim }) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const alt = useSafeAreaInsets().bottom;
    const dispatch = useAppDispatch();
    const muhafiz = useAppSelector((d) => d.muhafiz);
    const nafile = useAppSelector((d) => d.nafile);
    const koordinatlar = useAppSelector((d) => d.konum.koordinatlar);
    const matris = React.useMemo(() => muhafizMatrisiniCoz(muhafiz), [muhafiz]);
    const { planlamayiKuyrugaAl } = useMuhafizPlanlama();
    const izinler = useAlarmIzinleri(alarmMi(oneri), Platform.OS === 'ios' ? 'ios' : 'android');
    const riza = useGenelRiza();
    const [izinYok, setIzinYok] = React.useState(false);

    // Bildirimden soğuk açılışta ayarlar henüz okunmamıştır (`aktif: false` başlangıç hâli): varsayılan
    // matris üzerine yazılırsa kişinin ayarı silinir. Öneri zaten yalnız muhafız açıkken gelir.
    const kusluk = oneri.id === 'kusluk';
    const hafif = oneri.id === 'hafifDuzey';
    /** Geri alınca dönülecek düzey. */
    const oncekiDuzey = React.useRef<Pick<typeof muhafiz, 'yogunluk' | 'matris'> | null>(null);
    const yatsi = oneri.id === 'erkenYatsi';
    const yatis = useAppSelector((d) => d.yatisHatirlatma.ayarlar);
    /** Geri alınca dönülecek ayar; diskten okunana kadar pencere çizilmez. */
    const [oncekiYatis, setOncekiYatis] = React.useState<YatisAyarlari | null>(null);
    React.useEffect(() => {
        if (yatsi) void dispatch(yatisHatirlatmaAyarlariniYukle()).unwrap().then(setOncekiYatis, onKapat);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- pencere açılınca bir kez
    }, [yatsi, dispatch]);
    const hazir = kusluk ? nafile.yuklendi : yatsi ? oncekiYatis !== null : muhafiz.aktif;
    useDonanimGeriTusu(hazir, onKapat);

    const kuruldu = kusluk ? nafile.ayarlar.hatirlatmalar.kusluk.aktif : yatsi ? yatis.aktif : hafif ? muhafiz.yogunluk === 'hafif' : matrisAcik(oneri, matris);

    /** İlk çalacağı ya da söyleyeceği an; kapalı hâli açılmış gibi hesaplanır. */
    const ilk = React.useMemo(() => {
        const simdi = new Date();
        if (alarmMi(oneri)) {
            const a = ilkSabahAlarmi(sabahAlarminiKapat(matris), koordinatlar, simdi);
            return a && { gun: a.gun, an: a.alarm, son: a.gunes };
        }
        if (oneri.id !== 'sesliOkuma') return null;
        const o = ilkSesliOkuma(sesliAcikMi(matris, oneri.vakit) ? matris : sesliOkumayiAc(matris, oneri.vakit), oneri.vakit, koordinatlar, simdi);
        return o && { gun: o.gun, an: o.an, son: o.cikis };
    }, [oneri, matris, koordinatlar]);

    /** Öne alınan hatırlatmalar hangi saatlerde gelecek? */
    const oneAlma = oneri.id === 'gunKisaliyor' || oneri.id === 'erkenHatirlatma';
    const plan = React.useMemo(
        () => (oneAlma ? siradakiPlan(hatirlatmayiOneAl(matris, oneri.vakit, muhafiz.yogunluk), oneri.vakit, koordinatlar, new Date()) : null),
        [oneAlma, matris, oneri.vakit, muhafiz.yogunluk, koordinatlar]
    );

    if (!hazir) return null;

    const cevir = (ac: boolean) => {
        if (kusluk) {
            void dispatch(nafileAyariniGuncelle({ gosterge: { kusluk: ac }, hatirlatmalar: { kusluk: { aktif: ac } } }));
            return;
        }
        if (yatsi) {
            const onceki = oncekiYatis as YatisAyarlari;
            void dispatch(yatisHatirlatmaAyariniGuncelle(ac ? yatsiyiErkeneAl(onceki, oneri.ek?.esikDk ?? 0) : onceki));
            return;
        }
        if (hafif) {
            if (ac) oncekiDuzey.current = { yogunluk: muhafiz.yogunluk, matris };
            const hedef = ac ? { yogunluk: 'hafif' as const, matris: presetUygula(matris, HATIRLATMA_PRESETLERI.hafif.seviyeler, riza.sesli, 'hafif') } : oncekiDuzey.current;
            // Pencere yeniden açıldıysa eski düzey bilinmez: varsayılana dönülür.
            dispatch(matrisiGuncelle(hedef?.matris ?? presetUygula(matris, HATIRLATMA_PRESETLERI.normal.seviyeler, riza.sesli, 'normal')));
            dispatch(muhafizAyarlariniGuncelle({ yogunluk: hedef?.yogunluk ?? 'normal' }));
            planlamayiKuyrugaAl();
            return;
        }
        dispatch(matrisiGuncelle(matrisiCevir(oneri, matris, ac, muhafiz.yogunluk)));
        planlamayiKuyrugaAl();
    };
    const kur = async () => {
        if (alarmMi(oneri)) {
            if (Platform.OS === 'ios' ? (await izinler.izinIste(false)) !== 'izinli' : izinler.tamAlarm === false) {
                setIzinYok(true);
                return;
            }
            riza.ver({ alarmOnayi: true });
        }
        if (oneri.id === 'sesliOkuma') riza.ver({ sesliOnayi: true });
        cevir(true);
        void kocOnerisiKabulEdildi(oneri.id, bugunuAl());
    };

    const k = metinler.koc;
    const { esikDk = 0, gece = 0, sabah = 0, gecGece = 0, gecSabah = 0, alisilan = 0 } = oneri.ek ?? {};
    const m: { baslik: string; satir: string; kur?: string } = alarmMi(oneri)
        ? k.sabahAlarmi
        : oneri.id === 'gunKisaliyor'
          ? { ...k.erkenHatirlatma, satir: `${bicim(k.gunKisaliyor.alisilan, { saat: saatYaz(new Date(alisilan)) })} ${k.gunKisaliyor.bildirimGovde}` }
          : oneri.id === 'erkenYatsi'
            ? { baslik: k.erkenYatsi.bildirimBaslik, satir: `${k.erkenYatsi.satir} ${k.erkenYatsi.gec}`, kur: metinler.gununAyeti.acin }
            : hafif
              ? { baslik: k.hafifDuzey.bildirimBaslik, satir: k.hafifDuzey.bildirimGovde, kur: metinler.ortak.evet }
              : k[oneri.id as 'sesliOkuma' | 'erkenHatirlatma' | 'kusluk'];
    const izinAc = () => void (Platform.OS === 'ios' ? izinler.ayariAc() : izinler.tamAlarmAyariAc()).then(() => setIzinYok(false));
    const kurEtiketi = m.kur ?? metinler.muhafizAyar.sesliOnay.acin;
    const [etiket, eylem] = kuruldu
        ? [metinler.seri.paylasim.tamam, onKapat]
        : izinYok
          ? [metinler.cihaz.eylemEtiketleri.alarmIzni, izinAc]
          : [kurEtiketi, () => void kur()];

    const serit = metinler.muhafizAyar.serit;
    const planCumlesi = plan && bicim(serit.girisSon, { ilk: saatYaz(plan.ilk), son: saatYaz(plan.son), sayi: sayili(serit.toplam, plan.sayi) });
    const satir = ilk
        ? bicim(m.satir, {
              gun: ilk.gun === bugunuAl() ? metinler.genel.sekmeler.bugun : metinler.ozelGun.yarin,
              saat: saatYaz(ilk.an),
              sure: dakikaKisa(Math.round((ilk.son.getTime() - ilk.an.getTime()) / 60_000)),
          })
        : alarmMi(oneri) || oneri.id === 'sesliOkuma'
          ? null
          : oneri.id === 'erkenHatirlatma' && planCumlesi
            ? planCumlesi
            : bicim(m.satir, { ...cikisParcalari(oneri.ek), gece, sabah, gecGece, gecSabah });
    const sesli = metinler.muhafizAyar.sesliOnay;
    const ek =
        alarmMi(oneri)
            ? izinYok && !kuruldu
                ? metinler.cihaz.durum.tamAlarm
                : k.sabahAlarmi.ek
            : oneri.id === 'sesliOkuma'
              ? Platform.OS === 'ios'
                  ? sesli.iosSessiz
                  : sesli.alarmGibi
              : yatsi
                ? bicim(k.erkenYatsi.ek, { saat: saatYaz(new Date(2000, 0, 1, 0, esikDk - ERKEN_YATSI_ONCE_DK)) })
                : oneri.id === 'gunKisaliyor'
                  ? (planCumlesi ?? k.erkenHatirlatma.satir)
                  : hafif
                    ? `${metinler.hatirlatma.secici.erisimEtiketi}: ${metinler.hatirlatma.duzeyAdlari.hafif}`
                    : null;
    const ikincil = (testID: string, metin: string, onPress: () => void) => (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            activeOpacity={0.7}
            accessibilityRole="button"
            className="items-center justify-center mt-1 px-4"
            style={{ minHeight: 48 }}
        >
            <Text className="text-base font-semibold text-center" style={{ color: renkler.metinIkincil }}>{metin}</Text>
        </TouchableOpacity>
    );

    return (
        <Modal visible animationType="fade" transparent statusBarTranslucent onRequestClose={onKapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} onPress={onKapat} accessible={false} />
                <View testID="koc-penceresi" style={[s.sayfa, { backgroundColor: renkler.kartArkaplan, paddingBottom: 16 + alt }]}>
                    <Sahne kuruldu={kuruldu} resim={RESIMLER[kusluk ? 'kusluk' : oneri.vakit]} ikon={IKONLAR[oneri.id]} />
                    <Text className="text-xl font-bold mt-4" style={{ color: renkler.metin }} accessibilityRole="header">
                        {kuruldu ? k.kuruldu : bicim(m.baslik, { vakit: metinler.vakit.adlar[oneri.vakit], ad: NAFILE_ADLARI.kusluk })}
                    </Text>
                    {satir ? <Text className="text-base mt-1.5" style={{ color: renkler.metin }}>{satir}</Text> : null}
                    {ek ? (
                        <Text className="text-sm mt-1" style={{ color: renkler.metinIkincil }} accessibilityLiveRegion="polite">{ek}</Text>
                    ) : null}
                    <TouchableOpacity
                        testID="koc-birincil"
                        onPress={eylem}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        className="items-center justify-center rounded-2xl mt-5 px-4 py-3.5"
                        style={{ backgroundColor: renkler.birincil }}
                    >
                        <Text className="text-base font-bold text-center" style={{ color: renkler.birincilMetin }}>{etiket}</Text>
                    </TouchableOpacity>
                    {oneri.id === 'erkenHatirlatma' && !kuruldu
                        ? ikincil('koc-takvim', k.erkenHatirlatma.takvim, () => {
                              onKapat();
                              onTakvim();
                          })
                        : null}
                    {kuruldu ? ikincil('koc-ikincil', metinler.kaza.temizlik.geriAlin, () => cevir(false)) : ikincil('koc-ikincil', k.gerekYok, onKapat)}
                </View>
            </View>
        </Modal>
    );
};

const s = StyleSheet.create({
    sayfa: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
    // `aspectRatio` + `maxHeight` geniş telefonda eni de daraltır (resim düğmeden kısa kalır); boy elle hesaplanır.
    sahne: { width: '100%', borderRadius: 18, overflow: 'hidden' },
    // Yerel resim kendi ölçüsünü taşır; ölçü verilmezse çerçeveye sığdırılmaz, sol üst köşesi görünür.
    resim: { width: '100%', height: '100%' },
    saat: { position: 'absolute', right: 18, bottom: 18, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
