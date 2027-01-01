/**
 * İlk kurulum: iki soru, form yok ("Seccade serilsin", sahip onaylı 2026-12-31).
 *   1. Konum: seccade parmakla serilir ya da düğmeyle; konum bulununca kıbleye döner.
 *   2. Haber: beş vaktin saati ve "haber verelim mi?". Cevap verilince mihraptan ana ekrana girilir.
 *
 * Geri kalan her şey VARSAYILANLARIYLA yazılır (düzey Normal, sesli okuma ve sabah alarmı kapalı,
 * gece sessizliği açık); ayarlara hiç girmeyecek kişi için en iyi hâl budur. Kurallar:
 *  - Sesli okuma ve alarm rızası burada YAZILMAZ: rıza yalnız kendi açıklaması görülüp açılınca doğar.
 *  - İzin akışı `useIzinAkisi` (istek → durum YENİDEN okunur). İzin zaten varsa sistem sorusu açılmaz.
 *  - Konum alınınca/seçilince yazılır; geri kalan ayarlar son cevapta. Yalnız
 *    `ILK_KURULUM_TAMAMLANDI` yazımı ölümcüldür (hata ekranda, yeniden denenir); vakit bildirimi
 *    yazılamazsa loglanıp geçilir, kullanıcı kurulumda takılı kalmasın.
 *  - "Şimdi değil" denirse bu, ana ekranda "Açın" düğmeli bantla söylenir (sessiz sapma yok).
 *  - Tablette "ana cihaz mı" sorusu burada değil ana ekranda sorulur (`CihazRoluSorusu`).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Linking, ScrollView, StatusBar, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Coordinates, Qibla } from 'adhan';
import { useDispatch, useSelector } from 'react-redux';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useRenkler, useTema } from '../../core/theme';
import { saatMetni } from '../../core/anaEkran/vakitAraligi';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Logger } from '../../core/utils/Logger';
import { tumVakitBildirimAyarlariniGuncelle } from '../store/vakitBildirimSlice';
import { muhafizAyarlariniGuncelle, presetAyarlariniOlustur } from '../store/muhafizSlice';
import { konumAyarlariniGuncelle } from '../store/konumSlice';
import { konumuYay } from '../store/konumYayma';
import { NamazVaktiHesaplayiciServisi } from '../../domain/services/NamazVaktiHesaplayiciServisi';
import { hesapAyariniKaydet } from '../store/hesapSlice';
import { aktifPrayerTimes } from '../../core/vakit/aktifHesap';
import { bolgeOnerisi } from '../../core/vakit/ulkeProfilleri';
import { HESAP_PROFILLERI, VARSAYILAN_HESAP_AYARI } from '../../core/vakit/hesapProfilleri';
import { IKINDI_ADLARI } from '../../core/vakit/profilAdlari';
import type { DunyaSehri } from '../../core/konum/dunyaSehirleri';
import { useMetin } from '../hooks/useMetin';
import { bicim, metin } from '../../core/dil/aktifDil';
import type { AppDispatch, RootState } from '../store/store';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import type { Il } from '../../domain/services/TurkiyeKonumServisi';
import { alaniOku } from '../../domain/services/CihazDurumOkuyucu';
import { geriAlBandiGoster, useIzinAkisi } from '../components/ortak';
import { EGRI, SURE } from '../components/hareket';
import { acilisiGec, seccadedenGir } from '../components/acilis/acilisDurumu';
import { useHareketAzalt } from '../hooks/useHareketAzalt';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { SeccadeSahnesi, type SeccadeSahnesiKolu } from './KurulumSihirbazi/SeccadeSahnesi';
import { SehirListesi } from './KurulumSihirbazi/SehirListesi';
import { VARSAYILAN_GECE_SESSIZLIGI } from '../../core/muhafiz/geceSessizligi';
import { DilSecimModali } from '../components/dil/DilSecimModali';
import { cihazYerelAyari, DilServisi } from '../../domain/services/DilServisi';
import { dilSeciciGorunur } from '../../core/dil/diller';
import { yerAdi } from '../../core/konum/yerAdi';
import { adresSorguKoordinati } from '../../core/konum/adresSorgusu';
import { ADRES_ZAMAN_ASIMI_MS, GPS_ZAMAN_ASIMI_MS, zamanAsimiyla } from '../../core/utils/zamanAsimi';

type Props = NativeStackScreenProps<RootStackParamList, 'KurulumSihirbazi'>;

const VAKITLER = [
    ['imsak', 'fajr'],
    ['ogle', 'dhuhr'],
    ['ikindi', 'asr'],
    ['aksam', 'maghrib'],
    ['yatsi', 'isha'],
] as const;
/** Ana ekrandaki kartla aynı vakit işaretlenir; güneş doğduktan sonra o da öğleyi gösterir. */
export function isaretliVakit(v: Record<(typeof VAKITLER)[number][1] | 'sunrise', Date>, simdi: Date): (typeof VAKITLER)[number][0] {
    const giren = VAKITLER.filter(([, alan]) => v[alan] <= simdi).pop()?.[0] ?? 'yatsi';
    return giren === 'imsak' && v.sunrise <= simdi ? 'ogle' : giren;
}
/** Bant, ana ekrana giriş bittikten sonra görünsün. */
const BANT_GECIKMESI_MS = 900;
const SECCADE_BEKLEME_MS = 500;
const konumIzniOku = () => alaniOku('konumIzni');
const konumIzniIste = () => Location.requestForegroundPermissionsAsync();
const bildirimIzniOku = () => alaniOku('bildirimIzni');
const bildirimIzniIste = () => Notifications.requestPermissionsAsync();

interface Yer {
    ad: string;
    lat: number;
    lng: number;
}

/** Hatırlatmaları açar ya da kapatır (kurulumun cevabı ve sonradan "Açın"). */
const hatirlatmalariYaz = (dispatch: AppDispatch, acik: boolean): Promise<unknown> => {
    dispatch(
        muhafizAyarlariniGuncelle({
            aktif: acik,
            yogunluk: 'normal',
            gelismisMod: false,
            ...presetAyarlariniOlustur('normal', false),
            geceSessizligi: { ...VARSAYILAN_GECE_SESSIZLIGI, aktif: true },
            // Yeni kurulum zaten önerilen ayarlarla başlar → öneri kartı gösterilmez.
            varsayilanOnerisiGoruldu: true,
        }),
    );
    return dispatch(
        tumVakitBildirimAyarlariniGuncelle({ imsak: acik, ogle: acik, ikindi: acik, aksam: acik, yatsi: acik }),
    ).unwrap();
};

/** "Haber vermeyeceğiz. Açın": sihirbaz kapandıktan sonra ana ekranın üstünde çalışır. */
const vazgecisBandi = (dispatch: AppDispatch): void => {
    const s = metin();
    geriAlBandiGoster({
        mesaj: s.kurulum.haber.vermeyecegiz,
        ikon: 'bell-slash',
        dugme: s.anaEkran.genis.acin,
        sureMs: 10000,
        geriAl: async () => {
            await hatirlatmalariYaz(dispatch, true);
            if ((await bildirimIzniOku()) !== 'verildi') {
                await bildirimIzniIste();
                if ((await bildirimIzniOku()) === 'reddedildi') await Linking.openSettings();
            }
            await dispatch(konumuYay());
        },
    });
};

export const KurulumSihirbaziSayfasi: React.FC<Props> = ({ navigation }) => {
    const dispatch = useDispatch<AppDispatch>();
    const renkler = useRenkler();
    const m = useMetin();
    const mk = m.kurulum;
    const { koyuMu } = useTema();
    const azalt = useHareketAzalt();
    const kenar = useSafeAreaInsets();
    const { height } = useWindowDimensions();

    const [asama, setAsama] = useState<'konum' | 'haber'>('konum');
    const [liste, setListe] = useState(false);
    const [aliniyor, setAliniyor] = useState(false);
    const [uyari, setUyari] = useState<string | null>(null);
    const [yer, setYer] = useState<Yer | null>(null);
    const [mesgul, setMesgul] = useState(false);
    const [kayitHatasi, setKayitHatasi] = useState(false);
    const [soruUstu, setSoruUstu] = useState(height * 0.68);
    const seccade = useRef<SeccadeSahnesiKolu>(null);

    const konumIzin = useIzinAkisi({ oku: konumIzniOku, iste: konumIzniIste, kapanisBeklemeMs: 0 });
    const bildirimIzin = useIzinAkisi({ oku: bildirimIzniOku, iste: bildirimIzniIste, kapanisBeklemeMs: 0 });
    const hesap = useSelector((s: RootState) => s.hesap);
    /** Yöntemi bu kurulumda kurulan ülkeler: şehir değiştirip geri dönen kişide yeniden kurulur. */
    const kurulanUlkeler = useRef(new Set<string>());

    // Açılış sahnesi oynamaz: ilk açılışta seccadeyi kullanıcı serer.
    // Logo, seccade resmi hazır olunca kalkar: ekran parça parça belirmez (haber gelmezse de beklenmez).
    useEffect(() => {
        const yedek = setTimeout(acilisiGec, SECCADE_BEKLEME_MS);
        return () => clearTimeout(yedek);
    }, []);

    // Dil bağlantısı: cihaz dili Türkçe değilse ve seçilebilir birden çok dil varsa (sahip kararı).
    const yerel = useMemo(() => cihazYerelAyari(), []);
    const dilBaglantisi = useMemo(() => !!yerel && yerel.split(/[-_]/)[0] !== 'tr' && dilSeciciGorunur(), [yerel]);
    const [dilModali, setDilModali] = useState(false);
    const [dilSecimVar, setDilSecimVar] = useState<boolean | null>(null);
    const dilModaliniAc = useCallback(() => {
        setDilModali(true);
        void DilServisi.secimVar().then(setDilSecimVar);
    }, []);
    const dilModaliniKapat = useCallback(() => setDilModali(false), []);
    const dilDegisti = useCallback((secim: string) => setDilSecimVar(secim !== 'cihaz'), []);

    // Soru bölümü değişince yumuşakça gelir.
    const gorunum = useRef(new Animated.Value(1)).current;
    const ilkAsama = useRef(asama);
    useEffect(() => {
        // İlk soru zaten görünürdür: söndürüp yeniden getirmek titreme olur.
        if (azalt || ilkAsama.current === asama) return;
        ilkAsama.current = asama;
        gorunum.setValue(0);
        Animated.timing(gorunum, { toValue: 1, duration: SURE.giris, easing: EGRI.giris, useNativeDriver: true }).start();
    }, [asama, azalt, gorunum]);

    // ─── Konum ───────────────────────────────────────────────────────────────
    const konumTuru = useRef(0);
    const listeyiAc = useCallback((neden: string | null) => {
        // Süren konum okuması varsa sonucu artık istenmiyor.
        konumTuru.current += 1;
        setAliniyor(false);
        setUyari(neden);
        setListe(true);
    }, []);
    const listeyiKapat = useCallback(() => {
        setListe(false);
        setUyari(null);
    }, []);
    const yeriKur = useCallback((yeni: Yer) => {
        setYer(yeni);
        setAliniyor(false);
        setListe(false);
        setUyari(null);
        setAsama('haber');
        seccade.current?.ser();
    }, []);
    const geri = useCallback(() => {
        if (liste) listeyiKapat();
        else if (!mesgul) setAsama('konum');
    }, [liste, listeyiKapat, mesgul]);
    useDonanimGeriTusu(liste || asama === 'haber', geri);

    /**
     * İlk kurulumda Türkiye dışı ülke seçilince o ülkenin yöntemi DOĞRUDAN kurulur ve saatlerin
     * altında söylenir (ana ekranda ayrıca sorulmaz: ülke `sorulanUlkeler`'e yazılır).
     * Hesap ayarı yüklenmediyse ya da ülkede eşit iki takvim varsa (Azerbaycan) karar ana
     * ekrandaki tek seferlik soruya kalır: uygulama orada takvim seçmez.
     */
    const ulkeHesabiniKur = useCallback(
        (ulke: string) => {
            const ayar = hesap?.ayar;
            if (!hesap?.yuklendi || !ayar) return;
            const oneri = bolgeOnerisi(ulke, { ...ayar, sorulanUlkeler: ayar.sorulanUlkeler?.filter((u) => !kurulanUlkeler.current.has(u)) });
            if (!oneri || oneri.alternatif) return;
            kurulanUlkeler.current.add(ulke);
            void dispatch(
                hesapAyariniKaydet({
                    ...ayar,
                    profil: oneri.profil,
                    ikindi: oneri.ikindi,
                    ofsetler: undefined,
                    aci: undefined,
                    sorulanUlkeler: [...new Set([...(ayar.sorulanUlkeler ?? []), ulke])],
                }),
            );
        },
        [hesap, dispatch],
    );

    const konumuAl = useCallback(async () => {
        setUyari(null);
        setAliniyor(true);
        const tur = ++konumTuru.current;
        try {
            const konum = await zamanAsimiyla(
                Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
                GPS_ZAMAN_ASIMI_MS,
            );
            if (tur !== konumTuru.current) return; // Kullanıcı vazgeçti.
            const { latitude: lat, longitude: lng } = konum.coords;
            let gpsAdres = { il: '', ilce: '', semt: '' };
            let ulkeKodu: string | undefined;
            try {
                const g = (await zamanAsimiyla(Location.reverseGeocodeAsync(adresSorguKoordinati(lat, lng)), ADRES_ZAMAN_ASIMI_MS))[0];
                if (g) gpsAdres = { semt: '', ...yerAdi(g) };
                ulkeKodu = g?.isoCountryCode || undefined;
            } catch (error) {
                // Ters geocode isteğe bağlı; koordinat yine kullanılır.
                Logger.warn('KurulumSihirbazi', 'Ters geocode başarısız', error);
            }
            if (tur !== konumTuru.current) return;
            dispatch(
                konumAyarlariniGuncelle({
                    konumModu: 'oto',
                    koordinatlar: { lat, lng },
                    gpsAdres,
                    sonGpsGuncellemesi: new Date().toISOString(),
                    ulkeKodu,
                    dunyaSehri: null,
                }),
            );
            if (ulkeKodu) ulkeHesabiniKur(ulkeKodu);
            yeriKur({ ad: gpsAdres.ilce || gpsAdres.il || metin().kurulum.konum.bulunduguYer, lat, lng });
        } catch (error) {
            if (tur !== konumTuru.current) return;
            Logger.warn('KurulumSihirbazi', 'Konum alınamadı', error);
            listeyiAc(metin().kurulum.konum.bulunamadi);
        }
    }, [dispatch, listeyiAc, ulkeHesabiniKur, yeriKur]);

    const { istekBaslat: konumIstekBaslat, durum: konumIzinDurumu } = konumIzin;
    const konumBul = useCallback(async () => {
        seccade.current?.ser();
        if (konumIzinDurumu !== 'verildi') {
            // Kalıcı red: sistem sorusu zaten açılmaz, doğrudan listeye geçilir.
            const sonuc = konumIzinDurumu === 'reddedildi' ? 'ayarlar' : await konumIstekBaslat();
            if (sonuc === null) {
                listeyiAc(metin().kurulum.konum.izinOkunamadi);
                return;
            }
            if (sonuc === 'ayarlar') {
                listeyiAc(metin().kurulum.konum.izinKapali);
                return;
            }
            if (sonuc !== 'verildi') {
                setUyari(metin().kurulum.konum.izinYok);
                return;
            }
        }
        await konumuAl();
    }, [konumIzinDurumu, konumIstekBaslat, konumuAl, listeyiAc]);

    const ilSec = useCallback(
        (il: Il) => {
            dispatch(
                konumAyarlariniGuncelle({
                    konumModu: 'manuel',
                    seciliIlId: il.id,
                    seciliIlAdi: il.ad,
                    seciliSehirId: String(il.id),
                    koordinatlar: { lat: il.lat, lng: il.lng },
                    seciliIlceId: null,
                    seciliIlceAdi: '',
                    ulkeKodu: 'TR',
                    dunyaSehri: null,
                }),
            );
            ulkeHesabiniKur('TR');
            yeriKur({ ad: il.ad, lat: il.lat, lng: il.lng });
        },
        [dispatch, ulkeHesabiniKur, yeriKur],
    );

    const dunyaSehriSec = useCallback(
        (s: DunyaSehri) => {
            dispatch(
                konumAyarlariniGuncelle({
                    konumModu: 'manuel',
                    seciliSehirId: '',
                    seciliIlId: null,
                    seciliIlceId: null,
                    seciliIlAdi: s.ad,
                    seciliIlceAdi: '',
                    koordinatlar: { lat: s.lat, lng: s.lng },
                    ulkeKodu: s.ulke,
                    dunyaSehri: { ad: s.ad, ulke: s.ulke, bolge: s.bolge, saatDilimi: s.saatDilimi },
                }),
            );
            ulkeHesabiniKur(s.ulke);
            yeriKur({ ad: s.ad, lat: s.lat, lng: s.lng });
        },
        [dispatch, ulkeHesabiniKur, yeriKur],
    );

    const kible = useMemo(() => (yer ? Qibla(new Coordinates(yer.lat, yer.lng)) : null), [yer]);
    const hesapAyari = hesap?.ayar;
    const saatler = useMemo(() => {
        if (!yer) return [];
        const simdi = new Date();
        const v = aktifPrayerTimes(new Coordinates(yer.lat, yer.lng), simdi);
        const suanki = isaretliVakit(v, simdi);
        return VAKITLER.map(([ad, alan]) => ({ ad, saat: saatMetni(v[alan]), suanki: ad === suanki }));
        // Ülkenin yöntemi kurulunca saatler yeniden hesaplanır.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [yer, hesapAyari]);
    const yontem = useMemo(() => {
        if (!hesapAyari || hesapAyari.profil === VARSAYILAN_HESAP_AYARI.profil) return null;
        const profil = HESAP_PROFILLERI[hesapAyari.profil];
        return `${profil.kisaAd} · ${IKINDI_ADLARI[hesapAyari.ikindi ?? profil.ikindi]}`;
    }, [hesapAyari]);

    // ─── Tamamla ─────────────────────────────────────────────────────────────
    const { istekBaslat: bildirimIstekBaslat, durum: bildirimIzinDurumu } = bildirimIzin;
    const tamamla = useCallback(
        async (istedi: boolean) => {
            setMesgul(true);
            setKayitHatasi(false);
            try {
                let izinli = bildirimIzinDurumu === 'verildi';
                if (istedi && !izinli) izinli = (await bildirimIstekBaslat()) === 'verildi';
                // İzin yokken ayar açık kalır: izin sonradan verilince hatırlatma kendiliğinden başlar.
                await hatirlatmalariYaz(dispatch, istedi || !izinli).catch((error) =>
                    Logger.error('KurulumSihirbazi', 'Vakit bildirimi ayarı yazılamadı', error),
                );
                // "Şimdi değil" cevabı ana ekranda sayılır: izin kartı aynı şeyi hemen yeniden sormaz.
                if (!istedi) await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.KURULUM_ONARIM_ERTELEME, JSON.stringify({ bildirimIzni: Date.now() }));
                // Bayrak EN SON: yarıda kalan kurulum bir sonraki açılışta yeniden sorulsun.
                await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.ILK_KURULUM_TAMAMLANDI, 'true');
                if (seccade.current) await seccadedenGir(seccade.current.poz());
                // Ana ekran seçilen yerin saatleriyle açılsın; bildirimlerin planı aşağıda yenilenir.
                if (yer) NamazVaktiHesaplayiciServisi.getInstance().yapilandir({ latitude: yer.lat, longitude: yer.lng });
                navigation.replace('MainTabs');
                // Açılış planlaması sihirbazdan önce varsayılan konumla koştu. Ana ekran çizildikten
                // sonra yenilenir: aynı anda koşarsa seccade ekranda saniyelerce bekler.
                setTimeout(() => void dispatch(konumuYay()), BANT_GECIKMESI_MS);
                if (!istedi || !izinli) setTimeout(() => vazgecisBandi(dispatch), BANT_GECIKMESI_MS);
            } catch (error) {
                Logger.error('KurulumSihirbazi', 'Kurulum tamamlanamadı', error);
                setKayitHatasi(true);
                setMesgul(false);
            }
        },
        [bildirimIstekBaslat, bildirimIzinDurumu, dispatch, navigation, yer],
    );

    // ─── Görünüm ─────────────────────────────────────────────────────────────
    const birincil = (etiket: string, ikon: string, onPress: () => void, testID: string, bekliyor: boolean) => (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            disabled={bekliyor}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={etiket}
            accessibilityState={{ disabled: bekliyor, busy: bekliyor }}
            style={{
                minHeight: 54,
                borderRadius: 18,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 18,
                paddingVertical: 10,
                backgroundColor: renkler.birincil,
                opacity: bekliyor ? 0.75 : 1,
            }}
        >
            {bekliyor ? <ActivityIndicator color={renkler.birincilMetin} /> : <FontAwesome5 name={ikon} size={16} color={renkler.birincilMetin} solid />}
            <Text style={{ flexShrink: 1, marginLeft: 10, fontSize: 17, fontWeight: '700', color: renkler.birincilMetin }}>{etiket}</Text>
        </TouchableOpacity>
    );
    const ikincil = (etiket: string, onPress: () => void, testID: string, kapali = false) => (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            disabled={kapali}
            accessibilityRole="button"
            accessibilityLabel={etiket}
            style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}
        >
            <Text style={{ fontSize: 16, fontWeight: '600', textAlign: 'center', color: renkler.metin }}>{etiket}</Text>
        </TouchableOpacity>
    );
    const soru = (yazi: string) => (
        <Text accessibilityRole="header" style={{ fontSize: 23, lineHeight: 30, fontWeight: '800', textAlign: 'center', color: renkler.metin }}>
            {yazi}
        </Text>
    );

    return (
        <View style={{ flex: 1, backgroundColor: renkler.arkaplan }}>
            <StatusBar barStyle={koyuMu ? 'light-content' : 'dark-content'} />
            <SeccadeSahnesi ref={seccade} ust={kenar.top + (dilBaglantisi ? 48 : 12)} alt={soruUstu} kible={kible} pusula={konumIzin.durum === 'verildi'} onYuklendi={acilisiGec} />

            {dilBaglantisi && asama === 'konum' ? (
                <TouchableOpacity
                    testID="kurulum-dil-baglantisi"
                    onPress={dilModaliniAc}
                    accessibilityRole="button"
                    accessibilityLabel={m.dilAyar.sihirbazBaglantisi}
                    accessibilityHint={m.dilAyar.sihirbazBaglantisiAciklama}
                    style={{ position: 'absolute', top: kenar.top + 4, right: 16 + kenar.right, flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 8 }}
                >
                    <FontAwesome5 name="language" size={16} color={renkler.metinIkincil} />
                    <Text style={{ marginLeft: 8, fontSize: 14, fontWeight: '600', color: renkler.metinIkincil }}>{m.dilAyar.sihirbazBaglantisi}</Text>
                </TouchableOpacity>
            ) : null}

            <Animated.View
                onLayout={(e) => setSoruUstu(e.nativeEvent.layout.y)}
                style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '66%', opacity: gorunum }}
            >
                <ScrollView
                    bounces={false}
                    contentContainerStyle={{ width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: kenar.bottom + 14 }}
                >
                    {asama === 'konum' ? (
                        <>
                            {soru(mk.konum.soru)}
                            <Text
                                accessibilityLiveRegion="polite"
                                style={{ marginTop: 8, marginBottom: 18, fontSize: 15, lineHeight: 21, textAlign: 'center', color: uyari ? renkler.metin : renkler.metinIkincil }}
                            >
                                {uyari ?? mk.konum.gizlilik}
                            </Text>
                            {birincil(aliniyor ? mk.dugme.konumBulunuyor : mk.dugme.konumumuBulun, 'crosshairs', () => void konumBul(), 'konum-bul', aliniyor || konumIzin.istiyor)}
                            {ikincil(mk.dugme.sehrimiKendimSecerim, () => listeyiAc(null), 'konum-manuel')}
                        </>
                    ) : (
                        <>
                            <TouchableOpacity
                                testID="yer"
                                onPress={() => listeyiAc(null)}
                                disabled={mesgul}
                                accessibilityRole="button"
                                accessibilityLabel={yer?.ad}
                                accessibilityHint={mk.konum.sehirBaslik}
                                style={{ flexDirection: 'row', alignSelf: 'center', alignItems: 'center', minHeight: 44, paddingHorizontal: 12 }}
                            >
                                <FontAwesome5 name="map-marker-alt" size={14} color={renkler.birincil} />
                                <Text style={{ marginHorizontal: 8, fontSize: 16, fontWeight: '700', color: renkler.metin }}>{yer?.ad}</Text>
                                <FontAwesome5 name="chevron-down" size={11} color={renkler.metinIkincil} />
                            </TouchableOpacity>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginHorizontal: -8 }}>
                                {saatler.map((v) => (
                                    <View
                                        key={v.ad}
                                        accessible
                                        testID={`vakit-${v.ad}`}
                                        style={{ flexGrow: 1, minWidth: 58, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12, backgroundColor: v.suanki ? renkler.birincil + '20' : 'transparent' }}
                                    >
                                        <Text maxFontSizeMultiplier={1.6} style={{ fontSize: 13, color: v.suanki ? renkler.metin : renkler.metinIkincil }}>{m.vakit.adlar[v.ad]}</Text>
                                        <Text maxFontSizeMultiplier={1.6} style={{ marginTop: 2, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'], color: renkler.metin }}>{v.saat}</Text>
                                    </View>
                                ))}
                            </View>
                            {yontem ? (
                                <Text style={{ marginTop: 6, fontSize: 13, textAlign: 'center', color: renkler.metinIkincil }}>{bicim(mk.konum.yontem, { yontem })}</Text>
                            ) : null}
                            <View style={{ marginTop: 14, marginBottom: 18 }}>{soru(mk.haber.soru)}</View>
                            {kayitHatasi ? (
                                <Text testID="kurulum-hata" accessibilityLiveRegion="polite" style={{ marginBottom: 12, fontSize: 15, textAlign: 'center', color: renkler.metin }}>
                                    {mk.kayitHatasi}
                                </Text>
                            ) : null}
                            {birincil(mk.haber.verin, 'bell', () => void tamamla(true), 'haber-verin', mesgul)}
                            {ikincil(mk.haber.simdiDegil, () => void tamamla(false), 'simdi-degil', mesgul)}
                        </>
                    )}
                </ScrollView>
            </Animated.View>

            {liste ? (
                <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
                    <SehirListesi
                        uyari={uyari}
                        onAyarlar={uyari && konumIzin.durum === 'reddedildi' ? () => void konumIzin.ayarlariAc() : undefined}
                        onKapat={listeyiKapat}
                        onIl={ilSec}
                        onDunya={dunyaSehriSec}
                    />
                </View>
            ) : null}
            <DilSecimModali gorunur={dilModali} onKapat={dilModaliniKapat} secimVar={dilSecimVar} cihazYerelAyari={yerel} onDegisti={dilDegisti} />
        </View>
    );
};
