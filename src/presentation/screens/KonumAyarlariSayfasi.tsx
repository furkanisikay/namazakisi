/**
 * Konum Ayarları Sayfası — konumu GPS (otomatik) ya da il/ilçe (manuel) ile belirler.
 *
 * Sade tasarım Dalga 4:
 *   - Gövdedeki tanıtım kartı kalktı; sayfanın kahramanı DURUM KARTI: konum ne, ne zaman
 *     güncellendi, tek "Yenile" (otomatik modda; `useKonumYenile` — metinler tek yerde).
 *   - Takip hassasiyeti ve koordinatlar "Gelişmiş" katında (varsayılan kapalı).
 *   - Damga bayatlığı "konumunuz eski" DEĞİLDİR (nabız konum almadan tazeler; bayatlık
 *     arka plan görevinin koşmadığını gösterir) → kartta yalnız zaman yazılır, "konumunuzu
 *     yenileyin" uyarısı ÜRETİLMEZ.
 */

import * as React from 'react';
import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Modal,
    TextInput,
    Linking,
    Platform,
} from 'react-native';
import { Anahtar } from '../components/common/Anahtar';
import * as Location from 'expo-location';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../core/theme';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { konumAyarlariniGuncelle, konumAyarlariniYukle, GpsAdres } from '../store/konumSlice';
import type { Koordinatlar, KonumState, TakipHassasiyeti } from '../store/konumSlice';
import { konumuYay } from '../store/konumYayma';
import { VARSAYILAN_TAKIP_HASSASIYETI } from '../../core/constants/UygulamaSabitleri';
import { NamazVaktiHesaplayiciServisi } from '../../domain/services/NamazVaktiHesaplayiciServisi';
import { Il, Ilce } from '../../domain/services/TurkiyeKonumServisi';
import { ilceKoordinatiBul } from '../../core/konum/ilceKoordinati';
import { KonumTakipServisi } from '../../domain/services/KonumTakipServisi';
import { useFeedback } from '../../core/feedback';
import { Logger } from '../../core/utils/Logger';
import { KonumIzniDisclosureModali, IzinTipi } from '../components/KonumIzniDisclosureModali';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { useKonumMetni } from '../hooks/useKonumMetni';
import { IlIlceSecici } from '../components/IlIlceSecici';
import { DunyaSehirSecici } from '../components/DunyaSehirSecici';
import type { DunyaSehri } from '../../core/konum/dunyaSehirleri';
import { BildirimModali, BildirimTipi } from '../components/common/BildirimModali';
import { VurguSaglayici } from '../components/ayar/VurguSaglayici';
import { useVurguKurulumu } from '../components/ayar/useVurguKurulumu';
import { AyarCapasi } from '../components/ayar/AyarCapasi';
import { useKonumYenile } from '../hooks/useKonumYenile';
import { BolumBasligi } from '../components/ortak/BolumBasligi';
import { useMetin } from '../hooks/useMetin';
import { bicim, metin, sayili } from '../../core/dil/aktifDil';
import { yerAdi } from '../../core/konum/yerAdi';
import { adresSorguKoordinati } from '../../core/konum/adresSorgusu';
import { ADRES_ZAMAN_ASIMI_MS, GPS_ZAMAN_ASIMI_MS, zamanAsimiyla } from '../../core/utils/zamanAsimi';

/**
 * Bildirim modalı durumu — Alert.alert yerine tema-uyumlu BildirimModali ile gösterilir.
 * İsteğe bağlı birincil eylem (ör. "Ayarlara Git") ve etiket/ikon taşır.
 */
interface KonumBildirimi {
    gorunur: boolean;
    tip: BildirimTipi;
    baslik: string;
    mesaj: string;
    birincilEtiket?: string;
    birincilIkon?: string;
    onBirincil?: () => void;
    kapatEtiketi?: string;
}



/**
 * Konum Ayarlari Sayfasi
 */
export const KonumAyarlariSayfasi: React.FC = () => {
    return (
        <VurguSaglayici>
            <KonumAyarlariIcerik />
        </VurguSaglayici>
    );
};

/**
 * İçerik bileşeni `VurguSaglayici` altında yaşar — `useVurguKurulumu()`
 * yalnızca sağlayıcı içinde çağrılabilir (bkz. task-4 entegrasyon örneği).
 */
const KonumAyarlariIcerik: React.FC = () => {
    const renkler = useRenkler();
    const s = useMetin();
    const m = s.konum.ayarlar;
    const scrollRef = useVurguKurulumu();
    const dispatch = useAppDispatch();
    const { butonTiklandiFeedback } = useFeedback();
    const konumAyarlari = useAppSelector((state) => state.konum);
    const konumYenile = useKonumYenile();
    const [gelismisAcik, setGelismisAcik] = useState(false);
    // Manuel seçimde Türkiye (il/ilçe) mi başka ülke (dünya şehirleri) mi; açılışta kayda göre.
    const [manuelBolge, setManuelBolge] = useState<'turkiye' | 'dunya'>(konumAyarlari.dunyaSehri ? 'dunya' : 'turkiye');
    const saatDilimiFarkli = useMemo(() => {
        const sehirTz = konumAyarlari.dunyaSehri?.saatDilimi;
        if (!sehirTz) return false;
        try {
            const cihazTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
            return !!cihazTz && cihazTz !== sehirTz;
        } catch {
            return false;
        }
    }, [konumAyarlari.dunyaSehri?.saatDilimi]);
    const konumMetni = useKonumMetni(konumAyarlari);
    const [yukleniyor, setYukleniyor] = useState(false);
    const [takipDurumuYukleniyor, setTakipDurumuYukleniyor] = useState(false);
    const [takipAktif, setTakipAktif] = useState(konumAyarlari.akilliTakipAktif);
    const [seciliHassasiyet, setSeciliHassasiyet] = useState<TakipHassasiyeti>(
        konumAyarlari.takipHassasiyeti || VARSAYILAN_TAKIP_HASSASIYETI
    );
    const [disclosureGorunur, setDisclosureGorunur] = useState(false);
    const [disclosureTipi, setDisclosureTipi] = useState<IzinTipi>('onPlan');
    const disclosureKabulRef = useRef<(() => void) | null>(null);

    // Alert.alert yerine tema-uyumlu bildirim modalı
    const [bildirim, setBildirim] = useState<KonumBildirimi>({
        gorunur: false,
        tip: 'hata',
        baslik: '',
        mesaj: '',
    });
    const bildirimKapat = useCallback(
        () => setBildirim((onceki) => ({ ...onceki, gorunur: false })),
        []
    );
    // Arka plan izni verilemediğinde: kullanıcıyı sistem ayarlarına yönlendiren onay modalı
    const izinGerekliBildiriminiGoster = useCallback(() => {
        setBildirim({
            gorunur: true,
            tip: 'bilgi',
            // iPhone'da ret hata değil: konum açılışta yenilenmeye devam eder (#249).
            baslik: Platform.OS === 'ios' ? metin().konum.ayarlar.yolculuktaGuncelle : metin().konum.ayarlar.izinGerekli,
            mesaj: Platform.OS === 'ios' ? metin().konum.ayarlar.izinYokIos : metin().konum.ayarlar.izinGerekliMesaj,
            birincilEtiket: metin().konum.ayarlar.ayarlaraGit,
            birincilIkon: 'cog',
            onBirincil: () => {
                setBildirim((onceki) => ({ ...onceki, gorunur: false }));
                Linking.openSettings();
            },
            kapatEtiketi: metin().genel.ortak.vazgec,
        });
    }, []);

    const disclosureGoster = useCallback((tip: IzinTipi, onKabul: () => void) => {
        setDisclosureTipi(tip);
        disclosureKabulRef.current = onKabul;
        setDisclosureGorunur(true);
    }, []);

    const disclosureKabulEt = useCallback(() => {
        setDisclosureGorunur(false);
        const devam = disclosureKabulRef.current;
        disclosureKabulRef.current = null;
        if (devam) devam();
    }, []);

    const disclosureReddet = useCallback(() => {
        setDisclosureGorunur(false);
        disclosureKabulRef.current = null;
    }, []);

    useEffect(() => {
        const takipDurumunuKontrolEt = async () => {
            const aktifMi = await KonumTakipServisi.getInstance().aktifMi();
            setTakipAktif(aktifMi);
            if (aktifMi !== konumAyarlari.akilliTakipAktif) {
                dispatch(konumAyarlariniGuncelle({ akilliTakipAktif: aktifMi }));
            }
        };
        takipDurumunuKontrolEt();
    }, []);

    useEffect(() => {
        const takibiDurdur = async () => {
            if (konumAyarlari.konumModu === 'manuel' && takipAktif) {
                await KonumTakipServisi.getInstance().durdur();
                setTakipAktif(false);
                dispatch(konumAyarlariniGuncelle({ akilliTakipAktif: false }));
            }
        };
        takibiDurdur();
    }, [konumAyarlari.konumModu]);

    /** Takip taze konumu diske işler: ekran ve sonraki yazımlar eski koordinatla sürmesin. */
    const takibiBaslat = async (): Promise<boolean> => {
        const basarili = await KonumTakipServisi.getInstance().baslat();
        if (basarili) await dispatch(konumAyarlariniYukle());
        return basarili;
    };

    /** Üç seçim yolunun (GPS, il/ilçe, dünya şehri) ortak yazımı: hesaplayıcı, kayıt, yayma. */
    const konumuKaydet = (degisiklik: Partial<KonumState> & { koordinatlar: Koordinatlar }) => {
        NamazVaktiHesaplayiciServisi.getInstance().guncelleKonumManuel(degisiklik.koordinatlar);
        dispatch(konumAyarlariniGuncelle(degisiklik));
        void dispatch(konumuYay());
    };

    const handleHassasiyetDegistir = async (yeniHassasiyet: TakipHassasiyeti) => {
        await butonTiklandiFeedback();
        setSeciliHassasiyet(yeniHassasiyet);
        dispatch(konumAyarlariniGuncelle({ takipHassasiyeti: yeniHassasiyet }));

        // Takip aktifse profili hemen uygula (durdur + yeniden baslat)
        if (takipAktif) {
            try {
                await KonumTakipServisi.getInstance().durdur();
                await takibiBaslat();
            } catch (e) {
                Logger.error('KonumAyarlariSayfasi', 'Hassasiyet degistirme hatasi', e);
            }
        }
    };

    const handleAkilliTakipDegistir = async (aktif: boolean) => {
        await butonTiklandiFeedback();
        setTakipDurumuYukleniyor(true);

        try {
            const servis = KonumTakipServisi.getInstance();

            if (aktif) {
                const arkaPlanIzniVar = await servis.arkaPlanIzniVarMi();
                if (!arkaPlanIzniVar) {
                    setTakipDurumuYukleniyor(false);
                    disclosureGoster('arkaPlan', async () => {
                        setTakipDurumuYukleniyor(true);
                        try {
                            const basarili = await takibiBaslat();
                            if (basarili) {
                                setTakipAktif(true);
                                dispatch(konumAyarlariniGuncelle({ akilliTakipAktif: true }));
                            } else {
                                izinGerekliBildiriminiGoster();
                            }
                        } finally {
                            setTakipDurumuYukleniyor(false);
                        }
                    });
                    return;
                }

                const basarili = await takibiBaslat();
                if (basarili) {
                    setTakipAktif(true);
                    dispatch(konumAyarlariniGuncelle({ akilliTakipAktif: true }));
                } else {
                    izinGerekliBildiriminiGoster();
                }
            } else {
                await servis.durdur();
                setTakipAktif(false);
                dispatch(konumAyarlariniGuncelle({ akilliTakipAktif: false }));
            }
        } catch (hata) {
            Logger.error('KonumAyarlariSayfasi', 'Konum takibi hatasi', hata);
            setBildirim({
                gorunur: true,
                tip: 'hata',
                baslik: m.hataBaslik,
                mesaj: m.takipHatasi,
            });
        } finally {
            setTakipDurumuYukleniyor(false);
        }
    };

    /** GPS turu: elle seçim ya da yeni tur sayacı artırır, eski turun geç gelen sonucu yazılmaz. */
    const konumTuru = useRef(0);
    const gpsTurunuBitir = () => {
        konumTuru.current += 1;
        setYukleniyor(false);
    };

    const guncelleKonumOtoInternal = async () => {
        const tur = ++konumTuru.current;
        const gecersizMi = () => tur !== konumTuru.current;
        setYukleniyor(true);
        try {
            const izin = await Location.requestForegroundPermissionsAsync();
            if (gecersizMi()) return;
            if (izin.status !== 'granted') {
                setBildirim({
                    gorunur: true,
                    tip: 'bilgi',
                    baslik: m.izinGerekli,
                    mesaj: s.konum.yenile.izinYok,
                    birincilEtiket: m.ayarlaraGit,
                    birincilIkon: 'cog',
                    onBirincil: () => {
                        bildirimKapat();
                        Linking.openSettings();
                    },
                    kapatEtiketi: s.genel.ortak.vazgec,
                });
                return;
            }
            const { coords } = await zamanAsimiyla(
                Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
                GPS_ZAMAN_ASIMI_MS,
            );
            if (gecersizMi()) return;
            const koordinatlar = { lat: coords.latitude, lng: coords.longitude };
            let gpsAdres: GpsAdres | null = null;
            let ulkeKodu: string | undefined;

            try {
                const adres = (await zamanAsimiyla(Location.reverseGeocodeAsync(adresSorguKoordinati(koordinatlar.lat, koordinatlar.lng)), ADRES_ZAMAN_ASIMI_MS))?.[0];
                if (adres) {
                    gpsAdres = { semt: '', ...yerAdi(adres) };
                    if (adres.isoCountryCode && /^[A-Z]{2}$/.test(adres.isoCountryCode)) ulkeKodu = adres.isoCountryCode;
                }
            } catch (geoError) {
                Logger.warn('KonumAyarlariSayfasi', 'Reverse geocoding basarisiz', geoError);
            }
            if (gecersizMi()) return;

            konumuKaydet({
                konumModu: 'oto',
                koordinatlar,
                gpsAdres,
                seciliSehirId: '',
                sonGpsGuncellemesi: new Date().toISOString(),
                ulkeKodu,
                dunyaSehri: null,
            });
        } catch (hata) {
            if (gecersizMi()) return;
            Logger.warn('KonumAyarlariSayfasi', 'Konum alinamadi', hata);
            setBildirim({ gorunur: true, tip: 'hata', baslik: m.hataBaslik, mesaj: s.kurulum.konum.bulunamadi });
        } finally {
            if (!gecersizMi()) setYukleniyor(false);
        }
    };

    const handleKonumOto = async () => {
        await butonTiklandiFeedback();

        // Prominent Disclosure: sistem izin diyaloğu açılmadan önce konum
        // verisinin neden istendiği, nasıl kullanıldığı ve paylaşılmadığı
        // açıkça bildirilir (Google Play User Data policy gereği).
        const mevcutIzin = await Location.getForegroundPermissionsAsync();
        if (mevcutIzin.status !== 'granted') {
            disclosureGoster('onPlan', () => {
                guncelleKonumOtoInternal();
            });
            return;
        }

        await guncelleKonumOtoInternal();
    };

    const handleKonumSecimi = async (il: Il, ilce?: Ilce) => {
        gpsTurunuBitir();
        await butonTiklandiFeedback();
        // İlçe merkezi çevrimdışı tablodan (API ilçe koordinatı vermez); yoksa il merkezi.
        const ilceMerkezi = ilce ? ilceKoordinatiBul(il.id, ilce.ad, ilce.id) : null;
        const lat = ilceMerkezi?.lat ?? (ilce?.lat || il.lat);
        const lng = ilceMerkezi?.lng ?? (ilce?.lng || il.lng);

        konumuKaydet({
            konumModu: 'manuel',
            seciliSehirId: il.plakaKodu,
            seciliIlId: il.id,
            seciliIlceId: ilce?.id || null,
            seciliIlAdi: il.ad,
            seciliIlceAdi: ilce?.ad || '',
            koordinatlar: { lat, lng },
            ulkeKodu: 'TR',
            dunyaSehri: null,
        });
    };

    const handleDunyaSehriSecimi = async (sehir: DunyaSehri) => {
        gpsTurunuBitir();
        await butonTiklandiFeedback();
        konumuKaydet({
            konumModu: 'manuel',
            seciliSehirId: '',
            seciliIlId: null,
            seciliIlceId: null,
            seciliIlAdi: sehir.ad,
            seciliIlceAdi: '',
            koordinatlar: { lat: sehir.lat, lng: sehir.lng },
            ulkeKodu: sehir.ulke,
            dunyaSehri: { ad: sehir.ad, ulke: sehir.ulke, bolge: sehir.bolge, saatDilimi: sehir.saatDilimi },
        });
    };

    const sonGuncellemeMetniOlustur = (): string | null => {
        if (konumAyarlari.konumModu !== 'oto' || !konumAyarlari.sonGpsGuncellemesi) {
            return null;
        }

        const guncellemeTarihi = new Date(konumAyarlari.sonGpsGuncellemesi);
        const simdi = new Date();
        const farkMs = simdi.getTime() - guncellemeTarihi.getTime();
        const farkDakika = Math.floor(farkMs / (1000 * 60));
        const farkSaat = Math.floor(farkMs / (1000 * 60 * 60));
        const farkGun = Math.floor(farkMs / (1000 * 60 * 60 * 24));

        if (farkDakika < 1) return m.azOnce;
        if (farkDakika < 60) return sayili(m.dakikaOnce, farkDakika);
        if (farkSaat < 24) return sayili(m.saatOnce, farkSaat);
        if (farkGun === 1) return m.dun;
        if (farkGun < 7) return sayili(m.gunOnce, farkGun);

        return bicim(s.tarih.uzun, {
            gun: guncellemeTarihi.getDate(),
            ay: s.tarih.aylar[guncellemeTarihi.getMonth()],
            yil: guncellemeTarihi.getFullYear(),
        });
    };

    const sonGuncellemeMetni = sonGuncellemeMetniOlustur();

    return (
        <>
        <ScrollView ref={scrollRef} className="flex-1 p-4" style={{ backgroundColor: renkler.arkaplan }}>
            {/* DURUM KARTI — konum ne, ne zaman güncellendi, tek "Yenile" */}
            <View
                testID="konum-durum-karti"
                className="p-4 border mb-4 mt-2"
                style={{ backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir, borderRadius: 24 }}
            >
                <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center flex-1">
                        <View
                            className="w-12 h-12 rounded-full items-center justify-center mr-3"
                            style={{ backgroundColor: `${renkler.birincil}15` }}
                        >
                            <FontAwesome5
                                name={konumAyarlari.konumModu === 'oto' ? 'satellite-dish' : 'city'}
                                size={20}
                                color={renkler.birincil}
                                solid
                            />
                        </View>
                        <View className="flex-1">
                            <Text className="text-xs font-medium mb-0.5" style={{ color: renkler.metinIkincil }}>
                                {m.vakitlerBuKonuma}
                            </Text>
                            <Text className="text-base font-semibold" style={{ color: renkler.metin }}>
                                {konumMetni}
                            </Text>
                        </View>
                    </View>
                    <View
                        className="px-3 py-1.5 rounded-full"
                        style={{ backgroundColor: konumAyarlari.konumModu === 'oto' ? `${renkler.durum.basarili}20` : `${renkler.durum.bilgi}20` }}
                    >
                        <Text
                            className="text-xs font-bold"
                            style={{ color: konumAyarlari.konumModu === 'oto' ? renkler.durum.basarili : renkler.durum.bilgi }}
                        >
                            {konumAyarlari.konumModu === 'oto' ? m.otomatik : m.elle}
                        </Text>
                    </View>
                </View>
                {(sonGuncellemeMetni || konumYenile.yenilenebilir) && (
                    <View className="flex-row items-center mt-3 pt-3 border-t" style={{ borderTopColor: renkler.sinir }}>
                        <FontAwesome5 name="clock" size={12} color={renkler.metinIkincil} />
                        <Text className="text-sm ml-1.5 flex-1" style={{ color: renkler.metinIkincil }}>
                            {sonGuncellemeMetni ?? m.henuzGuncellenmedi}
                        </Text>
                        {konumYenile.yenilenebilir && (
                            <TouchableOpacity
                                testID="konum-yenile"
                                onPress={konumYenile.yenile}
                                disabled={konumYenile.yenileniyor}
                                accessibilityRole="button"
                                accessibilityLabel={m.yenileErisim}
                                accessibilityState={{ disabled: konumYenile.yenileniyor, busy: konumYenile.yenileniyor }}
                                className="flex-row items-center px-4 rounded-2xl"
                                style={{ minHeight: 44, backgroundColor: `${renkler.birincil}15` }}
                            >
                                {konumYenile.yenileniyor ? (
                                    <ActivityIndicator size="small" color={renkler.birincil} />
                                ) : (
                                    <FontAwesome5 name="sync-alt" size={13} color={renkler.birincil} />
                                )}
                                <Text className="text-sm font-semibold ml-2" style={{ color: renkler.birincil }}>
                                    {m.yenile}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </View>

            {/* Konum Secim Secenekleri */}
            <AyarCapasi id="konumModu">
            <View
                className="rounded-2xl border p-4 mb-4"
                style={{ backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }}
            >
                <View className="flex-row items-center mb-4">
                    <FontAwesome5 name="cog" size={16} color={renkler.metinIkincil} />
                    <Text className="text-xs font-semibold tracking-wider ml-2" style={{ color: renkler.metinIkincil }}>
                        {m.yontemBaslik}
                    </Text>
                </View>

                {/* GPS Secenegi */}
                <TouchableOpacity
                    className="flex-row items-center p-3.5 rounded-xl border-2 mb-2.5"
                    style={{
                        backgroundColor: konumAyarlari.konumModu === 'oto' ? `${renkler.birincil}15` : 'transparent',
                        borderColor: konumAyarlari.konumModu === 'oto' ? renkler.birincil : renkler.sinir,
                    }}
                    onPress={handleKonumOto}
                    disabled={yukleniyor}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={konumAyarlari.konumModu === 'oto' ? m.otoSecili : m.otoSec}
                >
                    <View
                        className="w-5.5 h-5.5 rounded-full border-2 items-center justify-center mr-3"
                        style={{ borderColor: konumAyarlari.konumModu === 'oto' ? renkler.birincil : renkler.sinir }}
                    >
                        {konumAyarlari.konumModu === 'oto' && (
                            <View className="w-3 h-3 rounded-full" style={{ backgroundColor: renkler.birincil }} />
                        )}
                    </View>
                    <View className="flex-1">
                        <View className="flex-row items-center">
                            <FontAwesome5 name="satellite-dish" size={14} color={renkler.metin} />
                            <Text className="text-base font-semibold ml-2" style={{ color: renkler.metin }}>
                                {m.otoBaslik}
                            </Text>
                        </View>
                        <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                            {m.otoAciklama}
                        </Text>
                    </View>
                    {yukleniyor && <ActivityIndicator size="small" color={renkler.birincil} />}
                </TouchableOpacity>

                {/* Manuel Secenegi */}
                <TouchableOpacity
                    className="flex-row items-center p-3.5 rounded-xl border-2"
                    style={{
                        backgroundColor: konumAyarlari.konumModu === 'manuel' ? `${renkler.birincil}15` : 'transparent',
                        borderColor: konumAyarlari.konumModu === 'manuel' ? renkler.birincil : renkler.sinir,
                    }}
                    onPress={() => dispatch(konumAyarlariniGuncelle({ konumModu: 'manuel' }))}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={konumAyarlari.konumModu === 'manuel' ? m.manuelSecili : m.manuelSec}
                >
                    <View
                        className="w-5.5 h-5.5 rounded-full border-2 items-center justify-center mr-3"
                        style={{ borderColor: konumAyarlari.konumModu === 'manuel' ? renkler.birincil : renkler.sinir }}
                    >
                        {konumAyarlari.konumModu === 'manuel' && (
                            <View className="w-3 h-3 rounded-full" style={{ backgroundColor: renkler.birincil }} />
                        )}
                    </View>
                    <View className="flex-1">
                        <View className="flex-row items-center">
                            <FontAwesome5 name="city" size={14} color={renkler.metin} />
                            <Text className="text-base font-semibold ml-2" style={{ color: renkler.metin }}>
                                {m.manuelBaslik}
                            </Text>
                        </View>
                        <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                            {m.manuelAciklama}
                        </Text>
                    </View>
                </TouchableOpacity>

                {/* Sehir Secici - Sadece Manuel Modda */}
                {konumAyarlari.konumModu === 'manuel' && (
                    <View className="mt-2">
                        <View
                            className="flex-row rounded-xl p-1 mb-2"
                            style={{ backgroundColor: renkler.kartArkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                            accessibilityRole="tablist"
                        >
                            {(['turkiye', 'dunya'] as const).map((bolge) => {
                                const secili = manuelBolge === bolge;
                                return (
                                    <TouchableOpacity
                                        key={bolge}
                                        className="flex-1 items-center justify-center rounded-lg"
                                        style={{ minHeight: 44, backgroundColor: secili ? renkler.birincil : 'transparent' }}
                                        onPress={() => setManuelBolge(bolge)}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected: secili }}
                                        testID={`manuel-bolge-${bolge}`}
                                    >
                                        <Text className="text-sm font-bold" style={{ color: secili ? '#FFFFFF' : renkler.metin }}>
                                            {bolge === 'turkiye' ? m.turkiye : m.baskaUlke}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        {manuelBolge === 'turkiye' ? (
                            <IlIlceSecici
                                seciliIlId={konumAyarlari.seciliIlId}
                                seciliIlceId={konumAyarlari.seciliIlceId}
                                seciliIlAdi={konumAyarlari.dunyaSehri ? '' : konumAyarlari.seciliIlAdi}
                                seciliIlceAdi={konumAyarlari.dunyaSehri ? '' : konumAyarlari.seciliIlceAdi}
                                onKonumSec={handleKonumSecimi}
                            />
                        ) : (
                            <DunyaSehirSecici secili={konumAyarlari.dunyaSehri} onSec={handleDunyaSehriSecimi} />
                        )}
                        {manuelBolge === 'dunya' && saatDilimiFarkli && (
                            <Text className="text-xs mt-2" style={{ color: renkler.metinIkincil }}>
                                {m.saatDilimiFarkli}
                            </Text>
                        )}
                    </View>
                )}
            </View>
            </AyarCapasi>

            {/* Seyahatte Otomatik Güncelleme - Sadece GPS modunda */}
            {konumAyarlari.konumModu === 'oto' && (
                <AyarCapasi id="akilliTakip">
                <View
                    className="p-4 rounded-2xl border mb-4"
                    style={{ backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }}
                >
                    <View className="flex-row items-center mb-3">
                        <FontAwesome5 name="route" size={16} color={renkler.metinIkincil} />
                        <Text className="text-xs font-semibold tracking-wider ml-2" style={{ color: renkler.metinIkincil }}>
                            {m.seyahatBaslik}
                        </Text>
                    </View>

                    <View className="flex-row items-center justify-between">
                        <View className="flex-1 mr-3">
                            <Text className="text-base font-semibold" style={{ color: renkler.metin }}>
                                {m.yolculuktaGuncelle}
                            </Text>
                            <Text className="text-sm mt-0.5" style={{ color: renkler.metinIkincil }}>
                                {m.yolculuktaAciklama}
                            </Text>
                        </View>
                        {takipDurumuYukleniyor ? (
                            <ActivityIndicator size="small" color={renkler.birincil} />
                        ) : (
                            <Anahtar
                                value={takipAktif}
                                accessibilityLabel={m.yolculuktaGuncelle}
                                onValueChange={handleAkilliTakipDegistir}
                                trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                                thumbColor={takipAktif ? renkler.birincil : '#f4f3f4'}
                            />
                        )}
                    </View>

                    {takipAktif && (
                        <>
                            {/* Konum değişince bildir (bölge takibi iki platformda da arka planda çalışır). */}
                                <View
                                    className="flex-row items-center justify-between mt-4 pt-4 border-t"
                                    style={{ borderTopColor: renkler.sinir }}
                                >
                                    <View className="flex-1 mr-3">
                                        <Text className="text-base font-semibold" style={{ color: renkler.metin }}>
                                            {m.degisinceBildir}
                                        </Text>
                                        <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                                            {m.degisinceBildirAciklama}
                                        </Text>
                                    </View>
                                    <Anahtar
                                        value={konumAyarlari.konumDegisimBildirimi !== false}
                                        onValueChange={(acik) => { dispatch(konumAyarlariniGuncelle({ konumDegisimBildirimi: acik })); }}
                                        trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                                        thumbColor={konumAyarlari.konumDegisimBildirimi !== false ? renkler.birincil : '#f4f3f4'}
                                        accessibilityLabel={m.degisinceBildir}
                                    />
                                </View>
                        </>
                    )}
                </View>
                </AyarCapasi>
            )}

            {/* GELİŞMİŞ — takip mesafesi ve koordinatlar (varsayılan kapalı) */}
            <TouchableOpacity
                testID="konum-gelismis"
                onPress={() => setGelismisAcik((a) => !a)}
                accessibilityRole="button"
                accessibilityLabel={m.gelismis}
                accessibilityState={{ expanded: gelismisAcik }}
                className="flex-row items-center justify-between px-4 border"
                style={{ minHeight: 52, backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir, borderRadius: 24 }}
            >
                <Text className="text-base font-semibold" style={{ color: renkler.metin }}>{m.gelismis}</Text>
                <FontAwesome5 name={gelismisAcik ? 'chevron-up' : 'chevron-down'} size={13} color={renkler.metinIkincil} />
            </TouchableOpacity>
            {gelismisAcik && (
                <View
                    className="p-4 border mt-2"
                    style={{ backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir, borderRadius: 24 }}
                >
                    {/* Takip mesafesi: yalnız otomatik modda ve yolculuk takibi açıkken anlamlı. */}
                    {konumAyarlari.konumModu === 'oto' && takipAktif && (
                            <View className="mb-4">
                                <BolumBasligi metin={m.neKadarUzak} ikon="sliders-h" />

                                {/* Pil Dostu */}
                                <TouchableOpacity
                                    className="flex-row items-center p-3 rounded-xl border-2 mb-2"
                                    style={{
                                        backgroundColor: seciliHassasiyet === 'pil_dostu' ? `${renkler.durum.basarili}10` : 'transparent',
                                        borderColor: seciliHassasiyet === 'pil_dostu' ? renkler.durum.basarili : renkler.sinir,
                                    }}
                                    onPress={() => handleHassasiyetDegistir('pil_dostu')}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={bicim(seciliHassasiyet === 'pil_dostu' ? m.hassasiyetSecili : m.hassasiyetSec, { ad: m.pilDostu })}
                                >
                                    <View
                                        className="w-10 h-10 rounded-lg items-center justify-center mr-3"
                                        style={{ backgroundColor: seciliHassasiyet === 'pil_dostu' ? `${renkler.durum.basarili}20` : renkler.sinir }}
                                    >
                                        <FontAwesome5 name="battery-full" size={16} color={seciliHassasiyet === 'pil_dostu' ? renkler.durum.basarili : renkler.metinIkincil} />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>{m.pilDostu}</Text>
                                        <Text className="text-sm mt-0.5" style={{ color: renkler.metinIkincil }}>
                                            {m.pilDostuAciklama}
                                        </Text>
                                    </View>
                                    {seciliHassasiyet === 'pil_dostu' && (
                                        <FontAwesome5 name="check-circle" size={16} color={renkler.durum.basarili} solid />
                                    )}
                                </TouchableOpacity>

                                {/* Dengeli */}
                                <TouchableOpacity
                                    className="flex-row items-center p-3 rounded-xl border-2 mb-2"
                                    style={{
                                        backgroundColor: seciliHassasiyet === 'dengeli' ? `${renkler.durum.bilgi}10` : 'transparent',
                                        borderColor: seciliHassasiyet === 'dengeli' ? renkler.durum.bilgi : renkler.sinir,
                                    }}
                                    onPress={() => handleHassasiyetDegistir('dengeli')}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={bicim(seciliHassasiyet === 'dengeli' ? m.hassasiyetSecili : m.hassasiyetSec, { ad: m.dengeli })}
                                >
                                    <View
                                        className="w-10 h-10 rounded-lg items-center justify-center mr-3"
                                        style={{ backgroundColor: seciliHassasiyet === 'dengeli' ? `${renkler.durum.bilgi}20` : renkler.sinir }}
                                    >
                                        <FontAwesome5 name="balance-scale" size={16} color={seciliHassasiyet === 'dengeli' ? renkler.durum.bilgi : renkler.metinIkincil} />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>{m.dengeli}</Text>
                                        <Text className="text-sm mt-0.5" style={{ color: renkler.metinIkincil }}>
                                            {m.dengeliAciklama}
                                        </Text>
                                    </View>
                                    {seciliHassasiyet === 'dengeli' && (
                                        <FontAwesome5 name="check-circle" size={16} color={renkler.durum.bilgi} solid />
                                    )}
                                </TouchableOpacity>

                                {/* Hassas */}
                                <TouchableOpacity
                                    className="flex-row items-center p-3 rounded-xl border-2"
                                    style={{
                                        backgroundColor: seciliHassasiyet === 'hassas' ? `${renkler.durum.uyari}10` : 'transparent',
                                        borderColor: seciliHassasiyet === 'hassas' ? renkler.durum.uyari : renkler.sinir,
                                    }}
                                    onPress={() => handleHassasiyetDegistir('hassas')}
                                    activeOpacity={0.7}
                                    accessibilityRole="button"
                                    accessibilityLabel={bicim(seciliHassasiyet === 'hassas' ? m.hassasiyetSecili : m.hassasiyetSec, { ad: m.hassas })}
                                >
                                    <View
                                        className="w-10 h-10 rounded-lg items-center justify-center mr-3"
                                        style={{ backgroundColor: seciliHassasiyet === 'hassas' ? `${renkler.durum.uyari}20` : renkler.sinir }}
                                    >
                                        <FontAwesome5 name="crosshairs" size={16} color={seciliHassasiyet === 'hassas' ? renkler.durum.uyari : renkler.metinIkincil} />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>{m.hassas}</Text>
                                        <Text className="text-sm mt-0.5" style={{ color: renkler.metinIkincil }}>
                                            {m.hassasAciklama}
                                        </Text>
                                    </View>
                                    {seciliHassasiyet === 'hassas' && (
                                        <FontAwesome5 name="check-circle" size={16} color={renkler.durum.uyari} solid />
                                    )}
                                </TouchableOpacity>
                            </View>

                    )}
                    <BolumBasligi metin={m.koordinatlar} ikon="globe" />
                    <View>
                <View className="flex-row items-center">
                    <View className="flex-1 items-center">
                        <Text className="text-xs mb-1" style={{ color: renkler.metinIkincil }}>{m.enlem}</Text>
                        <Text className="text-lg font-bold" style={{ color: renkler.metin }}>
                            {`${konumAyarlari.koordinatlar.lat.toFixed(4)}°${m.kuzey}`}
                        </Text>
                    </View>
                    <View className="w-px h-10 mx-4" style={{ backgroundColor: renkler.sinir }} />
                    <View className="flex-1 items-center">
                        <Text className="text-xs mb-1" style={{ color: renkler.metinIkincil }}>{m.boylam}</Text>
                        <Text className="text-lg font-bold" style={{ color: renkler.metin }}>
                            {`${konumAyarlari.koordinatlar.lng.toFixed(4)}°${m.dogu}`}
                        </Text>
                    </View>
                </View>
            </View>

                </View>
            )}

            <View className="h-10" />
        </ScrollView>
        <KonumIzniDisclosureModali
            gorunur={disclosureGorunur}
            tip={disclosureTipi}
            onKabul={disclosureKabulEt}
            onReddet={disclosureReddet}
        />
        {/* Bilgi/hata bildirimi — Alert.alert yerine tema-uyumlu modal */}
        <BildirimModali
            gorunur={bildirim.gorunur}
            tip={bildirim.tip}
            baslik={bildirim.baslik}
            mesaj={bildirim.mesaj}
            birincilEtiket={bildirim.birincilEtiket}
            birincilIkon={bildirim.birincilIkon}
            onBirincil={bildirim.onBirincil}
            kapatEtiketi={bildirim.kapatEtiketi}
            onKapat={bildirimKapat}
        />
        </>
    );
};
