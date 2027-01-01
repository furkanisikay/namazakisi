/**
 * "Bize yazın": istek ya da sorun, kişinin kendi e-postasıyla gider. Mektubun altında zarf durur;
 * zarfta yazmayan hiçbir şey gönderilmez, her parça tek dokunuşla çıkarılır.
 */
import * as React from 'react';
import { ActivityIndicator, Animated, AppState, Easing, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { izinAl } from '../components/izin';
import { UYGULAMA } from '../../core/constants/UygulamaSabitleri';
import { bicim } from '../../core/dil/aktifDil';
import { githubAdresi, SORUN_KONULARI, type Mektup, type MektupTuru, type SorunKonusu } from '../../core/tani/mektup';
import { useRenkler } from '../../core/theme';
import { HESAP_PROFILLERI } from '../../core/vakit/hesapProfilleri';
import { aktifHesapAyari } from '../../core/vakit/aktifHesap';
import { izinDurumunuOku } from '../../domain/services/BildirimIzinOkuyucu';
import { mektubuGonder, mektubuPaylas } from '../../domain/services/TaniGonderServisi';
import { teknikKayitMetni, telefonSatiri } from '../../domain/services/TaniRaporuServisi';
import type { AyarlarStackParamList } from '../../navigation/ayarlarEkranlari';
import { YonluIkon } from '../components/common/YonluIkon';
import { SecenekListesi } from '../components/ortak/SecenekListesi';
import { Dugme } from '../components/Tani/Dugme';
import { KayitSayfasi } from '../components/Tani/KayitSayfasi';
import { ZarfResmi } from '../components/Tani/Resimler';
import { useBaskaMagazadan } from '../hooks/useBaskaMagazadan';
import { useHareketAzalt } from '../hooks/useHareketAzalt';
import { useMetin } from '../hooks/useMetin';
import { useAppSelector } from '../store/hooks';

const MAGAZA =
    Platform.OS === 'ios'
        ? 'https://apps.apple.com/app/id6813061360?action=write-review'
        : 'https://play.google.com/store/apps/details?id=com.furkanisikay.namazakisi';
/** Huawei, Samsung gibi mağazaların hepsi bu adresi kendi sayfasında açar. */
const BASKA_MAGAZA = 'market://details?id=com.furkanisikay.namazakisi';

type Parca = 'surum' | 'telefon' | 'kayit' | 'sehir';

/** Zarfın üstündeki parça: dokununca çıkar, yeniden dokununca geri girer. */
const ParcaCipi: React.FC<{ etiket: string; ikon: string; icinde: boolean; ekle?: string; detay?: boolean; onPress: () => void }> = ({
    etiket,
    ikon,
    icinde,
    ekle,
    detay = false,
    onPress,
}) => {
    const renkler = useRenkler();
    const metin = icinde || !ekle ? etiket : ekle;
    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.8}
            accessibilityRole={detay ? 'button' : 'checkbox'}
            accessibilityLabel={metin}
            accessibilityState={detay ? undefined : { checked: icinde }}
            className="flex-row items-center rounded-xl px-3"
            style={{
                minHeight: 44,
                maxWidth: '100%',
                borderWidth: 1,
                borderStyle: icinde ? 'solid' : 'dashed',
                borderColor: icinde ? renkler.sinir : renkler.metinIkincil,
                backgroundColor: icinde ? renkler.kartArkaplan : 'transparent',
            }}
        >
            <FontAwesome5 name={ikon} size={13} color={icinde ? renkler.birincil : renkler.metinIkincil} solid />
            <Text
                className="text-sm font-semibold mx-2"
                rakamKoru
                style={{ flexShrink: 1, color: icinde ? renkler.metin : renkler.metinIkincil, textDecorationLine: icinde || ekle ? 'none' : 'line-through' }}
            >
                {metin}
            </Text>
            {detay ? (
                <YonluIkon name="chevron-right" size={11} color={renkler.metinIkincil} />
            ) : (
                <FontAwesome5 name={icinde ? 'times' : 'plus'} size={11} color={renkler.metinIkincil} />
            )}
        </TouchableOpacity>
    );
};

export const TaniGeriBildirimSayfasi: React.FC = () => {
    const renkler = useRenkler();
    const s = useMetin();
    const m = s.genel.tani.sayfa;
    const sonucM = s.genel.tani.sonuc;
    const azalt = useHareketAzalt();
    const baskaMagazadan = useBaskaMagazadan();
    const navigation = useNavigation<NativeStackNavigationProp<AyarlarStackParamList>>();
    const gelenKonu = useRoute<RouteProp<AyarlarStackParamList, 'TaniGeriBildirim'>>().params?.konu;
    const sehir = useAppSelector((d) => (d.konum.konumModu === 'oto' ? d.konum.gpsAdres?.il : d.konum.seciliIlAdi)) || '';

    const [tur, setTur] = React.useState<MektupTuru>(gelenKonu ? 'sorun' : 'istek');
    const [konu, setKonu] = React.useState<SorunKonusu | ''>(gelenKonu ?? '');
    const [yazi, setYazi] = React.useState('');
    // Şehir yalnız vakit sorununda işe yarar ve baştan zarfta DEĞİLDİR.
    const [zarfta, setZarfta] = React.useState<Record<Parca, boolean>>({ surum: true, telefon: true, kayit: true, sehir: false });
    const [kayit, setKayit] = React.useState<string | null>(null);
    const [kayitAcik, setKayitAcik] = React.useState(false);
    const [bildirimKapali, setBildirimKapali] = React.useState(false);
    const [gidiyor, setGidiyor] = React.useState(false);
    const [sonuc, setSonuc] = React.useState<'gitti' | 'postaYok' | null>(null);
    const ucus = React.useRef(new Animated.Value(0)).current;

    // Sayfa açıkken kapanma kartından yeniden gelinirse konu değişir.
    React.useEffect(() => {
        if (!gelenKonu) return;
        setTur('sorun');
        setKonu(gelenKonu);
        setSonuc(null);
    }, [gelenKonu]);

    // Kayıt bir kez üretilir: kişinin okuduğu metin ile giden metin aynıdır.
    const sorun = tur === 'sorun';
    React.useEffect(() => {
        if (sorun && kayit === null) teknikKayitMetni().then(setKayit).catch(() => setKayit(''));
    }, [sorun, kayit]);

    // Ayarlardan dönünce izin yeniden okunur, açıldıysa ipucu kendiliğinden gider.
    React.useEffect(() => {
        if (konu !== 'bildirim') return;
        const oku = () => void izinDurumunuOku().then((d) => setBildirimKapali(d === 'reddedildi' || d === 'sorulmadi'));
        oku();
        const abone = AppState.addEventListener('change', (d) => d === 'active' && oku());
        return () => abone.remove();
    }, [konu]);

    const surumSatiri = bicim(m.surum, { surum: UYGULAMA.VERSIYON });
    const sehirSorulur = sorun && konu === 'vakit' && sehir !== '';
    const mektup: Mektup = {
        baslik: !sorun ? m.istek : konu ? m.konular[konu] : m.sorun,
        selam: m.selam,
        yazi,
        ekler: [zarfta.surum ? surumSatiri : '', zarfta.telefon ? telefonSatiri() : '', sehirSorulur && zarfta.sehir ? sehir : ''].filter(Boolean),
    };
    const giden = sorun && zarfta.kayit ? kayit || null : null;
    const degistir = (p: Parca) => setZarfta((z) => ({ ...z, [p]: !z[p] }));

    const postayiAc = async () => {
        const r = await mektubuGonder(mektup, giden);
        ucus.setValue(0);
        setGidiyor(false);
        if (r !== 'iptal') setSonuc(r === 'acildi' ? 'gitti' : 'postaYok');
    };

    const gonder = () => {
        setGidiyor(true);
        if (azalt) {
            void postayiAc();
            return;
        }
        // Mektup zarfa iner (0-0,45), zarf uçup gider (0,45-1); e-posta ancak ondan sonra açılır.
        Animated.timing(ucus, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => void postayiAc());
    };

    const ara = (aralik: number[], cikti: number[]) => ucus.interpolate({ inputRange: aralik, outputRange: cikti, extrapolate: 'clamp' });
    const ucusStili = { opacity: ara([0.75, 1], [1, 0]), transform: [{ translateY: ara([0.45, 1], [0, -420]) }, { scale: ara([0.4, 1], [1, 0.25]) }] };
    const mektupStili = { opacity: ara([0.25, 0.45], [1, 0]), transform: [{ translateY: ara([0, 0.45], [0, 170]) }, { scaleY: ara([0, 0.45], [1, 0.35]) }] };
    const gerisi = { opacity: ara([0, 0.25], [1, 0]) };

    if (sonuc) {
        const gitti = sonuc === 'gitti';
        return (
            <SafeAreaView className="flex-1" style={{ backgroundColor: renkler.arkaplan }} edges={['bottom', 'left', 'right']}>
                <ScrollView contentContainerStyle={stil.sonuc}>
                    <ZarfResmi onayli={gitti} />
                    <Text className="text-xl font-bold text-center mt-6" style={{ color: renkler.metin }} accessibilityRole="header">
                        {gitti ? sonucM.tesekkur : sonucM.postaYok}
                    </Text>
                    <Text className="text-base text-center mt-2" style={{ color: renkler.metinIkincil }}>
                        {gitti ? sonucM.gitti : sonucM.postaYokAciklama}
                    </Text>
                    {gitti ? null : (
                        <Text selectable className="text-base font-semibold text-center mt-3" style={{ color: renkler.metin }}>
                            {UYGULAMA.DESTEK_EPOSTA}
                        </Text>
                    )}
                    <View className="w-full mt-4">
                        {gitti ? (
                            <Dugme etiket={s.seri.paylasim.tamam} onPress={() => navigation.goBack()} />
                        ) : (
                            <Dugme etiket={s.seri.kutlama.paylasin} ikon="share-alt" onPress={() => void mektubuPaylas(mektup, giden)} />
                        )}
                        <Dugme etiket={sonucM.yenidenAc} ikincil onPress={() => void postayiAc()} />
                    </View>
                </ScrollView>
            </SafeAreaView>
        );
    }

    const ipucu =
        !sorun ? null
        : konu === 'bildirim' && bildirimKapali ?
            { metin: s.anaEkran.onarim.bildirimBaslik, dugme: s.gununAyeti.acin, onPress: () => void izinAl('bildirim').then((v) => v && setBildirimKapali(false)) }
        : konu === 'vakit' ?
            {
                metin: [sehir, (HESAP_PROFILLERI[aktifHesapAyari().profil] ?? HESAP_PROFILLERI.diyanet).kisaAd].filter(Boolean).join(', '),
                dugme: s.gununAyeti.duvar.degistirin,
                onPress: () => navigation.navigate('HesapYontemiAyarlari'),
            }
        : null;

    const satir = (ikon: React.ReactNode, baslik: string, ozet: string | null, adres: () => string) => (
        <TouchableOpacity
            onPress={() => void Linking.openURL(adres()).catch(() => {})}
            activeOpacity={0.7}
            accessibilityRole="link"
            className="flex-row items-center px-4 py-2"
            style={{ minHeight: 60 }}
        >
            <View className="w-9 h-9 rounded-xl items-center justify-center mr-3" style={{ backgroundColor: `${renkler.birincil}20` }}>
                {ikon}
            </View>
            <View className="flex-1">
                <Text className="text-base font-semibold" style={{ color: renkler.metin }}>{baslik}</Text>
                {ozet ? <Text className="text-sm" style={{ color: renkler.metinIkincil }}>{ozet}</Text> : null}
            </View>
            <YonluIkon name="chevron-right" size={13} color={renkler.metinIkincil} />
        </TouchableOpacity>
    );

    return (
        <SafeAreaView className="flex-1" style={{ backgroundColor: renkler.arkaplan }} edges={['bottom', 'left', 'right']}>
            <ScrollView
                pointerEvents={gidiyor ? 'none' : 'auto'}
                contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
                showsVerticalScrollIndicator={false}
            >
                <Animated.View style={ucusStili}>
                    <Animated.View style={[stil.mektup, { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }, mektupStili]}>
                        <View className="flex-row rounded-2xl p-1" style={{ borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }} accessibilityRole="radiogroup">
                            {(['istek', 'sorun'] as const).map((t) => {
                                const acik = tur === t;
                                const renk = acik ? renkler.birincilMetin : renkler.metin;
                                return (
                                    <TouchableOpacity
                                        key={t}
                                        onPress={() => setTur(t)}
                                        activeOpacity={0.85}
                                        accessibilityRole="radio"
                                        accessibilityLabel={m[t]}
                                        accessibilityState={{ selected: acik, checked: acik }}
                                        className="flex-1 flex-row items-center justify-center rounded-xl px-2 py-1"
                                        style={{ minHeight: 44, backgroundColor: acik ? renkler.birincil : 'transparent' }}
                                    >
                                        <FontAwesome5 name={t === 'istek' ? 'lightbulb' : 'exclamation-triangle'} size={13} color={renk} solid />
                                        <Text className="text-sm font-semibold ml-2 text-center" style={{ color: renk, flexShrink: 1 }}>{m[t]}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        {sorun ? (
                            <View className="mt-3">
                                <SecenekListesi<SorunKonusu | ''>
                                    gorunum="cip"
                                    erisimEtiketi={m.sorun}
                                    secenekler={SORUN_KONULARI.map((k) => ({ deger: k, etiket: m.konular[k] }))}
                                    secili={konu}
                                    onSec={setKonu}
                                />
                            </View>
                        ) : null}
                        {ipucu ? (
                            <View className="flex-row items-center rounded-2xl pl-3 mt-3" style={{ backgroundColor: `${renkler.uyari}26` }}>
                                <FontAwesome5 name="lightbulb" size={14} color={renkler.metin} solid />
                                <Text className="flex-1 text-sm mx-2 py-2" style={{ color: renkler.metin }}>{ipucu.metin}</Text>
                                <TouchableOpacity onPress={ipucu.onPress} accessibilityRole="button" className="items-center justify-center px-3" style={{ minHeight: 44 }}>
                                    <Text className="text-sm font-bold underline" style={{ color: renkler.metin }}>{ipucu.dugme}</Text>
                                </TouchableOpacity>
                            </View>
                        ) : null}
                        <Text className="text-base font-semibold mt-4" style={{ color: renkler.metin }}>{m.selam}</Text>
                        <TextInput
                            value={yazi}
                            onChangeText={setYazi}
                            multiline
                            maxLength={4000}
                            placeholder={sorun ? m.sorunYer : m.istekYer}
                            placeholderTextColor={renkler.metinIkincil}
                            accessibilityLabel={sorun ? m.sorunYer : m.istekYer}
                            style={{ minHeight: sorun ? 64 : 112, paddingHorizontal: 0, paddingVertical: 8, fontSize: 16, lineHeight: 23, color: renkler.metin, textAlignVertical: 'top' }}
                        />
                    </Animated.View>

                    {/* Zarf: kapağı mektubun altından sarkar. */}
                    <View style={[stil.zarf, { backgroundColor: `${renkler.birincil}1F` }]}>
                        <View style={[stil.kapak, { borderTopColor: `${renkler.birincil}40` }]} importantForAccessibility="no" />
                        <Text className="text-sm mb-2" style={{ color: renkler.metin }}>{m.zarf}</Text>
                        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                            <ParcaCipi etiket={surumSatiri} ikon="tag" icinde={zarfta.surum} onPress={() => degistir('surum')} />
                            <ParcaCipi etiket={telefonSatiri()} ikon="mobile-alt" icinde={zarfta.telefon} onPress={() => degistir('telefon')} />
                            {sehirSorulur ? (
                                <ParcaCipi etiket={sehir} ekle={m.sehirEkle} ikon="map-marker-alt" icinde={zarfta.sehir} onPress={() => degistir('sehir')} />
                            ) : null}
                            {sorun ? <ParcaCipi detay etiket={m.kayit} ikon="file-alt" icinde={zarfta.kayit} onPress={() => setKayitAcik(true)} /> : null}
                        </View>
                        <View className="flex-row items-center mt-3">
                            <FontAwesome5 name="lock" size={12} color={renkler.metin} solid />
                            <Text className="flex-1 text-sm ml-2" style={{ color: renkler.metin }}>{m.gitmez}</Text>
                        </View>
                    </View>
                </Animated.View>

                <Animated.View style={gerisi}>
                    <Dugme etiket={m.gonder} ikon="envelope" kapali={gidiyor || (sorun && kayit === null)} onPress={gonder} />
                    <View className="mt-4" style={{ borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.kartArkaplan }}>
                        {satir(<FontAwesome5 name="star" size={15} color={renkler.birincil} solid />, m.yorum, null, () => (baskaMagazadan ? BASKA_MAGAZA : MAGAZA))}
                        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: renkler.sinir }} />
                        {satir(<FontAwesome5 name="github" size={17} color={renkler.birincil} brand />, m.github, m.githubOzet, () => githubAdresi(mektup, surumSatiri))}
                    </View>
                </Animated.View>
            </ScrollView>
            {/* Zarf uçarken üstüne binmesin: uçuş bitince görünür. */}
            {gidiyor ? (
                <Animated.View style={[stil.bekleme, { opacity: azalt ? 1 : ara([0.9, 1], [0, 1]) }]}>
                    <ActivityIndicator accessibilityLabel={m.gonder} color={renkler.birincil} />
                </Animated.View>
            ) : null}

            <KayitSayfasi
                gorunur={kayitAcik}
                kayit={kayit}
                zarfta={zarfta.kayit}
                onZarf={() => degistir('kayit')}
                onGunluk={() => {
                    setKayitAcik(false);
                    navigation.navigate('DebugLogs');
                }}
                onKapat={() => setKayitAcik(false)}
            />
        </SafeAreaView>
    );
};

const stil = StyleSheet.create({
    mektup: { borderRadius: 24, borderWidth: 1, padding: 12, zIndex: 1 },
    zarf: { borderRadius: 24, borderTopLeftRadius: 0, borderTopRightRadius: 0, marginTop: -24, paddingTop: 58, padding: 14 },
    // Üçgen: iki yanı saydam üst kenar.
    kapak: { position: 'absolute', top: 24, alignSelf: 'center', borderTopWidth: 26, borderLeftWidth: 110, borderRightWidth: 110, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
    sonuc: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, width: '100%', maxWidth: 480, alignSelf: 'center' },
    bekleme: { position: 'absolute', alignSelf: 'center', top: '45%' },
});
