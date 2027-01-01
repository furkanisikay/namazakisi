/**
 * Camideyim haritası (issue #297 Faz 2) — MapLibre + OpenFreeMap (anahtarsız karolar).
 *
 * Gösterilen: haritanın ortasına en yakın 150 cami (cami ikonuyla; uzaklaştıkça
 * KÜMELENİR — kümeye dokununca yaklaşılır) ve kullanıcının kendi yerleri, her birinin
 * ALGILAMA ALANI (dolgu: (ölçekli) bina sınırı ya da daire; şehir ölçeğinde çizilmez),
 * seçili yerin 100 m'lik UYANDIRMA çemberi (kesikli) ve — sınırı değiştirilmişse —
 * ÖZGÜN bina sınırı (kesikli), kullanıcının konumu. Bir yere dokununca alt panel:
 * sınır biçimi (Bina sınırı %100–%300 / Daire 10–150 m) + "Özgün sınıra dönün",
 * Favori, Cami değil / Geri alın, (kendi yerinde) Sil. "Yer ekleyin": haritanın
 * ortasına iğne, ad girilir, eklenir.
 *
 * Çizilen şekiller saf `core/cami/haritaVerisi`'nden gelir — native karar katmanıyla
 * AYNI alan kuralı (kullanıcı dairesi > ölçekli bina poligonu > daire). Ayar yazımı
 * `useCamideyim` üzerinden native'e gider (tek doğru kaynak SharedPreferences).
 *
 * Konum İSTENMEZ: izin zaten verilmişse kullanıcının noktası çizilir, yoksa harita
 * ayarlı konumda açılır. "© OpenStreetMap katkıcıları" atfı her zaman görünür.
 */
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Keyboard, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import * as Location from 'expo-location';
import {
    Camera,
    GeoJSONSource,
    Images,
    Layer,
    Map as Harita,
    type CameraRef,
    type Expression,
    type GeoJSONSourceRef,
    type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import type { NativeSyntheticEvent } from 'react-native';
import { useRenkler, useTema } from '../../../core/theme';
import { kisaBildirimGoster } from '../common/KisaBildirim';
import { SOLDAN_SAGA } from '../common/yon';
import { KonumIzniDisclosureModali } from '../KonumIzniDisclosureModali';
import { DurumSatiri } from '../ortak/DurumSatiri';
import { geriAlBandiGoster } from '../ortak/GeriAlBandi';
import { EGRI } from '../hareket/sureler';
import { SinirAyari } from './SinirAyari';
import { BinaSahnesi } from './BinaSahnesi';
import { HassasSecici, HassasTanitma } from './HassasYer';
import { YerdeRekat } from '../rekat/YerdeRekat';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import {
    HARITA_ALAN_ASGARI_YAKINLIK,
    HARITA_BASLANGIC_YAKINLIGI,
    HARITA_CAMI_SAYISI,
    HARITA_KUME_AZAMI_YAKINLIK,
    HARITA_STILI_ACIK,
    HARITA_STILI_KOYU,
    basilanKume,
    basilanYerKimligi,
    haritaKatmanlariOlustur,
    haritaYerleriniBirlestir,
    type HaritaKaynakCami,
    type HaritaYeri,
} from '../../../core/cami/haritaVerisi';
import type { HassasSecimi, YerKaydi } from '../../../core/cami/camiTipleri';
import { yerDurumunuAyarla } from '../../../core/cami/camideyimAyarlari';
import { mesafeKmYaz, mesafeM } from '../../../core/cami/geometri';
import { bicim } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import type { CamideyimDurumu } from '../../hooks/useCamideyim';

/** Harita kaydırıldıktan sonra yakın camiler yeniden sorgulanmadan önce beklenen süre ve mesafe. */
const SORGU_GECIKMESI_MS = 600;
const SORGU_ESIK_M = 300;
/** Sınır stepper'ı: her basışta geofence yeniden kurulmasın diye yazım ertelenir. */
const ALAN_YAZIM_GECIKMESI_MS = 700;
/** Kip seçimi / "Özgün sınıra dönün" gibi tek dokunuşlu eylemler hemen yazılır. */
const ANINDA_YAZIM_MS = 0;
/** Sınır değişince alanın kısa süre solup yeniden belirmesi (MapLibre özellik geçişi). */
const SINIR_GECIS_MS = 220;
/** Harita ile örnek bina arasındaki geçiş; harita yere yaklaşırken bina öne gelir. */
const BINA_GECIS_MS = 420;
const BINA_YAKINLASMA = 2;
/** Yer eklerken bina kendiliğinden haritaya döner: iğne yeniden yerleştirilebilsin. */
const BINA_DONUS_MS = 3600;
/** Bu kadar uzaktaki yer için "Şu an içindeyim" önerilmez. */
const UZAK_M = 300;
/** Harita cami ikonu (beyaz siluet; renkli dairenin üstüne çizilir — `scripts/harita/cami-ikonu-uret.js`). */
const CAMI_IKONU = require('../../../../assets/harita/cami-ikonu.png');
/** Küme yazısı: OpenFreeMap stillerinin glif yığını (liberty + dark aynı yazı ailesini taşır). */
const KUME_YAZI_TIPI = ['Noto Sans Bold'];

export const mesafeYazisi = (m: number): string => mesafeKmYaz(m);

interface Nokta {
    lat: number;
    lng: number;
}

interface Props {
    c: CamideyimDurumu;
    /** Açılışta seçili gelecek yer (Namazda sessiz listesinden). */
    ilkYerId?: string;
}

export const CamiHaritasi: React.FC<Props> = ({ c, ilkYerId }) => {
    const renkler = useRenkler();
    const metinler = useMetin().cami;
    const izniAcin = useMetin().anaEkran.onarim.izniAcin;
    const mh = metinler.harita;
    const my = metinler.yer;
    const { koyuMu } = useTema();
    const kamera = useRef<CameraRef>(null);
    const [kullanici, setKullanici] = useState<Nokta | null>(null);
    const [sorguMerkezi, setSorguMerkezi] = useState<Nokta | null>(c.merkez);
    const [yakinlar, setYakinlar] = useState<HaritaKaynakCami[]>([]);
    const [seciliId, setSeciliId] = useState<string | null>(null);
    const [ekleme, setEkleme] = useState(false);
    const [eklemeAdi, setEklemeAdi] = useState('');
    const [ekleniyor, setEkleniyor] = useState(false);
    const [taslak, setTaslak] = useState<{ id: string; d: Partial<YerKaydi> } | null>(null);
    const taslakRef = useRef<{ id: string; d: Partial<YerKaydi> } | null>(null);
    const cRef = useRef(c);
    cRef.current = c;
    const [solgun, setSolgun] = useState(false);
    const [lejantAcik, setLejantAcik] = useState(false);
    const hareketAzalt = useHareketAzalt();
    const kumeKaynagi = useRef<GeoJSONSourceRef>(null);
    const yakinlik = useRef<number>(HARITA_BASLANGIC_YAKINLIGI);
    const gecisZamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
    const gorunumMerkezi = useRef<Nokta | null>(c.merkez);
    const sorguZamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
    const alanZamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { height: pencereBoyu } = useWindowDimensions();
    /** Yer eklenirken seçilen hassas algılama (kayıt henüz yok). */
    const [eklemeHassas, setEklemeHassas] = useState<HassasSecimi | undefined>(undefined);
    /** Yazılmayı bekleyen seçim: art arda dokunuşlar kayıttaki eski seçimin üstüne kurulmasın. */
    const [bekleyenHassas, setBekleyenHassas] = useState<{ id: string; secim: HassasSecimi | undefined } | null>(null);
    const [bina, setBina] = useState(false);
    const [oynat, setOynat] = useState(0);
    const [riza, setRiza] = useState(false);
    const binaGecisi = useRef(new Animated.Value(0)).current;
    const donusZamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
    const oncekiYakinlik = useRef<number | null>(null);
    const ilkMerkez = useRef<Nokta | null>(c.merkez);

    // Kullanıcının noktası — izin İSTENMEZ (yalnız verilmişse çizilir).
    useEffect(() => {
        let iptal = false;
        (async () => {
            try {
                const izin = await Location.getForegroundPermissionsAsync();
                if (izin?.status !== 'granted') return;
                const son = await Location.getLastKnownPositionAsync();
                if (!iptal && son?.coords) setKullanici({ lat: son.coords.latitude, lng: son.coords.longitude });
                const taze = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
                if (!iptal && taze?.coords) setKullanici({ lat: taze.coords.latitude, lng: taze.coords.longitude });
            } catch {
                // Konum yoksa harita ayarlı konumda kalır.
            }
        })();
        return () => {
            iptal = true;
        };
    }, []);

    // Ayarlı konum sonradan gelirse ilk sorgu merkezi olsun.
    useEffect(() => {
        if (!sorguMerkezi && c.merkez) {
            setSorguMerkezi(c.merkez);
            gorunumMerkezi.current = c.merkez;
        }
    }, [c.merkez, sorguMerkezi]);

    useEffect(() => {
        if (!sorguMerkezi) return;
        let iptal = false;
        cRef.current
            .yakinAra(sorguMerkezi.lat, sorguMerkezi.lng, HARITA_CAMI_SAYISI)
            .then((liste) => {
                if (!iptal) setYakinlar(liste);
            })
            .catch(() => undefined);
        return () => {
            iptal = true;
        };
    }, [sorguMerkezi]);

    useEffect(
        () => () => {
            if (sorguZamanlayici.current) clearTimeout(sorguZamanlayici.current);
            if (gecisZamanlayici.current) clearTimeout(gecisZamanlayici.current);
            if (donusZamanlayici.current) clearTimeout(donusZamanlayici.current);
        },
        []
    );

    const bolgeDegisti = useCallback((e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
        const merkez = e?.nativeEvent?.center;
        if (typeof e?.nativeEvent?.zoom === 'number') yakinlik.current = e.nativeEvent.zoom;
        if (!Array.isArray(merkez)) return;
        const yeni = { lat: merkez[1], lng: merkez[0] };
        gorunumMerkezi.current = yeni;
        if (sorguZamanlayici.current) clearTimeout(sorguZamanlayici.current);
        sorguZamanlayici.current = setTimeout(() => {
            setSorguMerkezi((onceki) =>
                !onceki || mesafeM(onceki.lat, onceki.lng, yeni.lat, yeni.lng) > SORGU_ESIK_M ? yeni : onceki
            );
        }, SORGU_GECIKMESI_MS);
    }, []);

    // Yazım ertelenirken haritada sonuç HEMEN görünsün: taslak, ayarlara aynı birleştirme
    // kuralıyla (`yerDurumunuAyarla`) uygulanır — native'e gidecek kayıtla birebir.
    const yerler = useMemo<HaritaYeri[]>(() => {
        const ayarlar = taslak ? yerDurumunuAyarla(c.ayarlar.yerler, taslak.id, taslak.d) : c.ayarlar.yerler;
        return haritaYerleriniBirlestir(yakinlar, ayarlar);
    }, [yakinlar, c.ayarlar.yerler, taslak]);

    /** Yer seçimi: hassas yer doğrudan örnek binasıyla açılır. */
    const sec = useCallback((id: string | null) => {
        setSeciliId(id);
        setBina(id != null && !!cRef.current.ayarlar.yerler[id]?.hassas);
    }, []);

    const ilkSecildi = useRef(false);
    const { yuklendi } = c;
    useEffect(() => {
        if (!yuklendi || ilkSecildi.current) return;
        ilkSecildi.current = true;
        if (ilkYerId) sec(ilkYerId);
    }, [yuklendi, ilkYerId, sec]);

    const katmanlar = useMemo(() => haritaKatmanlariOlustur(yerler, ekleme ? null : seciliId), [yerler, seciliId, ekleme]);
    const secili = ekleme ? undefined : yerler.find((y) => y.id === seciliId);

    const seciliHassas =
        secili?.tur !== 'kendi' || !c.hassas ? undefined : bekleyenHassas?.id === secili.id ? bekleyenHassas.secim : c.ayarlar.yerler[secili.id]?.hassas;
    const hassas = ekleme ? eklemeHassas : seciliHassas;
    const binaAcik = bina && !!hassas;

    // Bina açılırken harita yere yaklaşır, kapanınca eski yakınlığına döner.
    const seciliLat = secili?.lat;
    const seciliLng = secili?.lng;
    useEffect(() => {
        Animated.timing(binaGecisi, { toValue: binaAcik ? 1 : 0, duration: hareketAzalt ? 0 : BINA_GECIS_MS, easing: EGRI.giris, useNativeDriver: true }).start();
        const sure = hareketAzalt ? 0 : BINA_GECIS_MS;
        if (binaAcik) {
            const merkez = seciliLat != null && seciliLng != null ? { lat: seciliLat, lng: seciliLng } : gorunumMerkezi.current;
            if (oncekiYakinlik.current == null) oncekiYakinlik.current = yakinlik.current;
            if (merkez) kamera.current?.flyTo({ center: [merkez.lng, merkez.lat], zoom: oncekiYakinlik.current + BINA_YAKINLASMA, duration: sure });
        } else if (oncekiYakinlik.current != null) {
            const merkez = seciliLat != null && seciliLng != null ? { lat: seciliLat, lng: seciliLng } : gorunumMerkezi.current;
            if (merkez) kamera.current?.flyTo({ center: [merkez.lng, merkez.lat], zoom: oncekiYakinlik.current, duration: sure });
            oncekiYakinlik.current = null;
        }
    }, [binaAcik, seciliLat, seciliLng, hareketAzalt, binaGecisi]);

    const donusuDurdur = useCallback(() => {
        if (donusZamanlayici.current) clearTimeout(donusZamanlayici.current);
        donusZamanlayici.current = null;
    }, []);

    const hassasSec = useCallback(
        (yeni: HassasSecimi | undefined) => {
            Keyboard.dismiss();
            donusuDurdur();
            const yeniAcildi = !!yeni && !hassas;
            setBina(!!yeni);
            if (yeniAcildi) setOynat((o) => o + 1);
            if (ekleme) {
                setEklemeHassas(yeni);
                if (yeni) donusZamanlayici.current = setTimeout(() => setBina(false), BINA_DONUS_MS);
            } else if (secili) {
                const bekleyen = { id: secili.id, secim: yeni };
                setBekleyenHassas(bekleyen);
                c.yerGuncelle(secili.id, { hassas: yeni })
                    .catch(() => undefined)
                    .finally(() => setBekleyenHassas((b) => (b === bekleyen ? null : b)));
            }
        },
        [c, ekleme, hassas, secili, donusuDurdur]
    );

    const izniIste = useCallback(async () => {
        setRiza(false);
        try {
            const on = await Location.requestForegroundPermissionsAsync();
            const arka = on?.status === 'granted' ? await Location.requestBackgroundPermissionsAsync() : null;
            if (arka?.status !== 'granted') await Linking.openSettings();
            // İzleme izinle birlikte yeniden kurulur; ekran da güncel durumu okur.
            else await c.guncelle({ aktif: true });
        } catch {
            // Uyarı satırı ekranda kalır, yeniden denenebilir.
        }
    }, [c]);

    const kaynakBasildi = useCallback((e: NativeSyntheticEvent<{ features: { properties?: unknown }[] }>) => {
        const id = basilanYerKimligi(e?.nativeEvent?.features);
        if (id) sec(id);
    }, [sec]);

    // Kümeye dokunuş: kümenin açıldığı yakınlığa uç; tek camiye dokunuş seçer.
    const kumeBasildi = useCallback(
        async (e: NativeSyntheticEvent<{ features: { properties?: unknown; geometry?: unknown }[] }>) => {
            const kume = basilanKume(e?.nativeEvent?.features);
            if (!kume) {
                const id = basilanYerKimligi(e?.nativeEvent?.features);
                if (id) sec(id);
                return;
            }
            let hedef = Math.min(HARITA_KUME_AZAMI_YAKINLIK + 1, yakinlik.current + 2);
            try {
                const z = await kumeKaynagi.current?.getClusterExpansionZoom(kume.kumeId);
                if (typeof z === 'number' && Number.isFinite(z)) hedef = z + 0.5;
            } catch {
                // Native sorgu yoksa iki kademe yaklaşılır.
            }
            kamera.current?.flyTo({ center: [kume.lng, kume.lat], zoom: hedef, duration: hareketAzalt ? 0 : 500 });
        },
        [hareketAzalt, sec]
    );

    // Tema rengi ifadeleri (dekoratif dolgu/çizgi; metin daima tema token'ı).
    const turRengi = useMemo<Expression>(
        () => ['match', ['get', 'tur'], 'haric', renkler.metinIkincil, 'kendi', renkler.durum.bilgi, renkler.birincil],
        [renkler.metinIkincil, renkler.durum.bilgi, renkler.birincil]
    );
    const kullaniciVerisi = useMemo(
        () =>
            kullanici
                ? {
                      type: 'Feature' as const,
                      properties: {},
                      geometry: { type: 'Point' as const, coordinates: [kullanici.lng, kullanici.lat] },
                  }
                : null,
        [kullanici]
    );

    // Sınır değişince alan kısa süre solup yeniden belirir (geometri tween edilemez;
    // MapLibre yalnız boya özelliklerini geçişler). Hareket azaltılmışsa geçiş yok.
    const gecisiBaslat = useCallback(() => {
        if (hareketAzalt) return;
        setSolgun(true);
        if (gecisZamanlayici.current) clearTimeout(gecisZamanlayici.current);
        gecisZamanlayici.current = setTimeout(() => setSolgun(false), SINIR_GECIS_MS);
    }, [hareketAzalt]);

    /** Bekleyen taslağı HEMEN yazar (başka yere geçince / ekrandan çıkınca kaybolmasın). */
    const taslagiYaz = useCallback(() => {
        if (alanZamanlayici.current) {
            clearTimeout(alanZamanlayici.current);
            alanZamanlayici.current = null;
        }
        const t = taslakRef.current;
        if (!t) return;
        cRef.current
            .yerGuncelle(t.id, t.d)
            .finally(() => {
                // Yazım sürerken yeni bir değişiklik geldiyse onun taslağı kalır.
                if (taslakRef.current === t) {
                    taslakRef.current = null;
                    setTaslak(null);
                }
            })
            .catch(() => undefined);
    }, []);

    const sinirDegis = useCallback(
        (y: HaritaYeri, d: Partial<YerKaydi>, aninda: boolean) => {
            gecisiBaslat();
            const onceki = taslakRef.current;
            if (onceki && onceki.id !== y.id) taslagiYaz();
            // Aynı yere art arda gelen değişiklikler TEK yazımda birleşir.
            const t = { id: y.id, d: taslakRef.current?.id === y.id ? { ...taslakRef.current.d, ...d } : d };
            taslakRef.current = t;
            setTaslak(t);
            if (alanZamanlayici.current) clearTimeout(alanZamanlayici.current);
            alanZamanlayici.current = setTimeout(taslagiYaz, aninda ? ANINDA_YAZIM_MS : ALAN_YAZIM_GECIKMESI_MS);
        },
        [gecisiBaslat, taslagiYaz]
    );

    // Ekrandan çıkışta bekleyen sınır yazımı düşmesin (eskiden zamanlayıcı yalnız iptal ediliyordu).
    useEffect(() => () => taslagiYaz(), [taslagiYaz]);

    const favoriDegis = useCallback(
        (y: HaritaYeri) => {
            c.yerGuncelle(
                y.id,
                // Favori uzaktayken de izlenir → konum ve ad anlık görüntüsü saklanır.
                y.favori ? { durum: 'normal' } : { durum: 'favori', ad: y.ad, lat: y.lat, lng: y.lng }
            ).catch(() => undefined);
        },
        [c]
    );

    const haricDegis = useCallback(
        (y: HaritaYeri) => {
            c.yerGuncelle(y.id, y.tur === 'haric' ? { durum: 'normal' } : { durum: 'haric', ad: y.ad }).catch(() => undefined);
        },
        [c]
    );

    const sil = useCallback(
        (y: HaritaYeri) => {
            const eski = c.ayarlar.yerler[y.id];
            sec(null);
            c.yerSil(y.id).catch(() => undefined);
            if (eski) {
                geriAlBandiGoster({
                    mesaj: bicim(metinler.hassas.silindi, { ad: y.ad || metinler.eklenenYer }),
                    ikon: 'trash-alt',
                    geriAl: () => cRef.current.yerGuncelle(y.id, eski),
                });
            }
        },
        [c, sec, metinler]
    );

    const eklemeyiOnayla = useCallback(async () => {
        const merkez = gorunumMerkezi.current;
        if (!merkez) {
            kisaBildirimGoster(mh.ortaOkunamadi, true);
            return;
        }
        Keyboard.dismiss();
        setEkleniyor(true);
        try {
            const id = await c.yerEkle({ lat: merkez.lat, lng: merkez.lng, ad: eklemeAdi, ...(eklemeHassas ? { hassas: eklemeHassas } : {}) });
            donusuDurdur();
            setEkleme(false);
            setEklemeAdi('');
            setEklemeHassas(undefined);
            setBina(!!eklemeHassas);
            setSeciliId(id);
            kisaBildirimGoster(mh.yerEklendi);
        } catch {
            kisaBildirimGoster(mh.yerEklenemedi, true);
        } finally {
            setEkleniyor(false);
        }
    }, [c, eklemeAdi, eklemeHassas, donusuDurdur, mh]);

    const konumumaGit = useCallback(() => {
        const hedef = kullanici ?? c.merkez;
        if (!hedef) return;
        kamera.current?.flyTo({ center: [hedef.lng, hedef.lat], zoom: HARITA_BASLANGIC_YAKINLIGI, duration: 600 });
    }, [kullanici, c.merkez]);

    const baslangic = ilkMerkez.current ?? c.merkez;
    if (!baslangic) {
        return (
            <View className="flex-1 items-center justify-center p-6" style={{ backgroundColor: renkler.arkaplan }}>
                <FontAwesome5 name="map-marked-alt" size={28} color={renkler.metinIkincil} />
                <Text className="text-sm text-center mt-3" style={{ color: renkler.metinIkincil }}>
                    {mh.konumYok}
                </Text>
            </View>
        );
    }

    const etiketKutusu = { backgroundColor: renkler.kartArkaplan, borderRadius: 12 };
    const ikincilButon = {
        backgroundColor: renkler.arkaplan,
        borderWidth: 1,
        borderColor: renkler.sinir,
        minHeight: 44,
    };

    const panel = () => {
        if (ekleme) {
            return (
                <View testID="harita-ekleme-paneli">
                    <Text className="text-sm font-semibold mb-1" style={{ color: renkler.metin }}>
                        {mh.yerEkleyin}
                    </Text>
                    <Text className="text-xs mb-2" style={{ color: renkler.metinIkincil }}>
                        {mh.yerEkleAciklama}
                    </Text>
                    <TextInput
                        value={eklemeAdi}
                        onChangeText={setEklemeAdi}
                        placeholder={mh.yerAdiIpucu}
                        placeholderTextColor={renkler.metinIkincil}
                        maxLength={60}
                        accessibilityLabel={mh.yerAdi}
                        className="rounded-xl px-3 mb-2"
                        style={{ minHeight: 44, borderWidth: 1, borderColor: renkler.sinir, color: renkler.metin, backgroundColor: renkler.arkaplan }}
                    />
                    {c.hassas ? <HassasSecici secim={eklemeHassas} basincVar={c.hassas.basincVar} onDegistir={hassasSec} /> : null}
                    <View className="flex-row gap-2" style={{ marginTop: eklemeHassas ? 12 : 0 }}>
                        <TouchableOpacity
                            className="flex-1 items-center justify-center rounded-2xl"
                            style={ikincilButon}
                            onPress={() => {
                                donusuDurdur();
                                setEkleme(false);
                                setEklemeHassas(undefined);
                                setBina(false);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={mh.vazgecin}
                        >
                            <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>
                                {mh.vazgecin}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            testID="harita-yeri-ekle-onay"
                            className="flex-row items-center justify-center rounded-2xl"
                            style={{ flex: 1.3, minHeight: 44, backgroundColor: renkler.birincil, opacity: ekleniyor ? 0.6 : 1 }}
                            onPress={eklemeyiOnayla}
                            disabled={ekleniyor}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: ekleniyor, busy: ekleniyor }}
                            accessibilityLabel={mh.buraya}
                        >
                            <FontAwesome5 name="map-pin" size={13} color={renkler.birincilMetin} style={{ marginRight: 8 }} />
                            <Text className="text-sm font-bold" style={{ color: renkler.birincilMetin }}>
                                {mh.buraya}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            );
        }
        if (!secili) {
            // Bu sürümde cami verisi yoksa harita boş görünür; nedenini söyle (eksikti).
            if (c.durum?.veriVar === false) {
                return (
                    <View className="flex-row items-center" testID="harita-veri-yok">
                        <FontAwesome5 name="info-circle" size={14} color={renkler.bilgi} solid style={{ marginRight: 8 }} />
                        <Text className="text-sm flex-1" style={{ color: renkler.metin }}>
                            {my.veriYok}
                        </Text>
                    </View>
                );
            }
            return (
                <View className="flex-row items-center" testID="harita-ipucu">
                    <FontAwesome5 name="hand-pointer" size={14} color={renkler.metinIkincil} style={{ marginRight: 8 }} />
                    <Text className="text-sm flex-1" style={{ color: renkler.metinIkincil }}>
                        {mh.camiyeDokunun}
                    </Text>
                </View>
            );
        }
        const haric = secili.tur === 'haric';
        const kendi = secili.tur === 'kendi';
        const ad = secili.ad || (kendi ? metinler.eklenenYer : metinler.adsizCami);
        const referans = kullanici ?? c.merkez;
        const uzaklik = referans ? mesafeYazisi(mesafeM(referans.lat, referans.lng, secili.lat, secili.lng)) : null;
        const altYazi = [uzaklik ? bicim(mh.uzakta, { mesafe: uzaklik }) : null, kendi ? mh.sizinEklediginiz : 'OpenStreetMap', haric ? my.camiDegil : null, secili.favori ? my.favori : null]
            .filter(Boolean)
            .join(', ');
        const renk = haric ? renkler.metinIkincil : kendi ? renkler.durum.bilgi : renkler.birincil;
        return (
            <View testID="harita-yer-paneli">
                <View className="flex-row items-center mb-2">
                    <View className="w-9 h-9 rounded-full items-center justify-center mr-3" style={{ backgroundColor: `${renk}20` }}>
                        <FontAwesome5 name={haric ? 'ban' : kendi ? 'home' : 'mosque'} size={14} color={renk} solid />
                    </View>
                    <View className="flex-1 pr-2">
                        <Text className="text-sm font-semibold" style={{ color: renkler.metin }} numberOfLines={1}>
                            {ad}
                        </Text>
                        <Text className="text-xs" style={{ color: renkler.metinIkincil }} numberOfLines={1}>
                            {altYazi}
                        </Text>
                    </View>
                    <TouchableOpacity
                        className="w-11 h-11 items-center justify-center"
                        onPress={() => sec(null)}
                        accessibilityRole="button"
                        accessibilityLabel={mh.paneliKapatin}
                    >
                        <FontAwesome5 name="times" size={14} color={renkler.metinIkincil} />
                    </TouchableOpacity>
                </View>
                {haric ? (
                    <Text className="text-xs mb-2" style={{ color: renkler.metinIkincil }}>
                        {my.hicbirZaman}
                    </Text>
                ) : seciliHassas && c.hassas ? (
                    <View className="mb-2">
                        <HassasSecici secim={seciliHassas} basincVar={c.hassas.basincVar} onDegistir={hassasSec} />
                        <YerdeRekat c={c} yerId={secili.id} />
                        {c.durum != null && c.durum.izin !== 'tamam' ? (
                            <DurumSatiri
                                testID="hassas-izin"
                                style={{ marginTop: 10 }}
                                durum={{ tip: 'uyari', metin: metinler.sessiz.izinArkaPlan, eylem: 'uygulamaAyarlari', eylemEtiketi: izniAcin }}
                                onEylem={() => setRiza(true)}
                            />
                        ) : (
                            <HassasTanitma
                                key={secili.id}
                                yerId={secili.id}
                                ad={ad}
                                secim={seciliHassas}
                                basincVar={c.hassas.basincVar}
                                durum={c.hassas.yerler[secili.id]}
                                uzak={!!kullanici && !c.hassas.yerler[secili.id]?.cevrede && mesafeM(kullanici.lat, kullanici.lng, secili.lat, secili.lng) > UZAK_M}
                                onDegisti={c.yenile}
                            />
                        )}
                    </View>
                ) : !c.sinirAyari ? null : (
                    <View className="mb-2">
                        {kendi && c.hassas ? <HassasSecici secim={undefined} basincVar={c.hassas.basincVar} onDegistir={hassasSec} /> : null}
                        <SinirAyari
                            girdi={{
                                poligonVar: !!secili.poligon,
                                yaricapM: secili.yaricapM,
                                alanM: secili.alanM,
                                olcek: secili.olcek,
                                kendi,
                            }}
                            ad={ad}
                            // Stepper ertelenir; kip / özgün sınır tek dokunuştur, hemen yazılır.
                            onDegistir={(d, aninda) => sinirDegis(secili, d, aninda)}
                            testIDOnEki="harita-sinir"
                        />
                        <YerdeRekat c={c} yerId={secili.id} />
                    </View>
                )}
                <View className="flex-row gap-2">
                    {kendi ? (
                        <TouchableOpacity
                            className="flex-1 flex-row items-center justify-center rounded-2xl"
                            style={ikincilButon}
                            onPress={() => sil(secili)}
                            accessibilityRole="button"
                            accessibilityLabel={bicim(my.silErisim, { ad })}
                        >
                            <FontAwesome5 name="trash-alt" size={12} color={renkler.metin} style={{ marginRight: 6 }} />
                            <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>
                                {my.sil}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            className="flex-1 flex-row items-center justify-center rounded-2xl"
                            style={ikincilButon}
                            onPress={() => haricDegis(secili)}
                            accessibilityRole="button"
                            accessibilityLabel={bicim(haric ? my.geriAlErisim : my.camiDegilErisim, { ad })}
                        >
                            <FontAwesome5 name={haric ? 'undo' : 'ban'} size={12} color={renkler.metin} style={{ marginRight: 6 }} />
                            <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>
                                {haric ? my.geriAlin : my.camiDegilDugme}
                            </Text>
                        </TouchableOpacity>
                    )}
                    {!haric && (
                        <TouchableOpacity
                            className="flex-1 flex-row items-center justify-center rounded-2xl"
                            style={secili.favori ? { backgroundColor: renkler.birincil, minHeight: 44 } : ikincilButon}
                            onPress={() => favoriDegis(secili)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: secili.favori }}
                            accessibilityLabel={bicim(secili.favori ? my.favoridenCikarin : my.favorilereEkleyin, { ad })}
                        >
                            <FontAwesome5
                                name="star"
                                size={12}
                                color={secili.favori ? renkler.birincilMetin : renkler.metin}
                                solid
                                style={{ marginRight: 6 }}
                            />
                            <Text className="text-sm font-semibold" style={{ color: secili.favori ? renkler.birincilMetin : renkler.metin }}>
                                {secili.favori ? my.favoride : my.favoriDugme}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        );
    };

    return (
        <View className="flex-1" style={{ backgroundColor: renkler.arkaplan }}>
            <View className="flex-1">
                <Harita
                    testID="cami-haritasi"
                    // Harita coğrafidir: native süslemeler (atıf) sağdan sola arayüzde de yerinde kalsın.
                    style={[StyleSheet.absoluteFill, SOLDAN_SAGA]}
                    mapStyle={koyuMu ? HARITA_STILI_KOYU : HARITA_STILI_ACIK}
                    logo={false}
                    attribution
                    attributionPosition={{ bottom: 8, right: 8 }}
                    compass={false}
                    touchPitch={false}
                    onRegionDidChange={bolgeDegisti}
                >
                    <Camera
                        ref={kamera}
                        initialViewState={{ center: [baslangic.lng, baslangic.lat], zoom: HARITA_BASLANGIC_YAKINLIGI }}
                    />
                    <Images images={{ 'cami-ikonu': CAMI_IKONU }} />
                    <GeoJSONSource id="cami-alanlari" data={katmanlar.alanlar} onPress={kaynakBasildi}>
                        <Layer
                            id="cami-alan-dolgu"
                            type="fill"
                            minzoom={HARITA_ALAN_ASGARI_YAKINLIK}
                            style={{
                                fillColor: turRengi,
                                fillOpacity: [
                                    'case',
                                    ['==', ['get', 'tur'], 'haric'],
                                    0.08,
                                    ['==', ['get', 'secili'], 1],
                                    solgun ? 0.04 : 0.28,
                                    0.2,
                                ],
                                fillOpacityTransition: { duration: hareketAzalt ? 0 : SINIR_GECIS_MS, delay: 0 },
                            }}
                        />
                        <Layer
                            id="cami-alan-cizgi"
                            type="line"
                            minzoom={HARITA_ALAN_ASGARI_YAKINLIK}
                            style={{
                                lineColor: turRengi,
                                lineWidth: ['case', ['==', ['get', 'secili'], 1], solgun ? 1 : 2.5, 1],
                                lineWidthTransition: { duration: hareketAzalt ? 0 : SINIR_GECIS_MS, delay: 0 },
                            }}
                        />
                    </GeoJSONSource>
                    <GeoJSONSource id="cami-ozgun-sinir" data={katmanlar.ozgunSinir}>
                        <Layer
                            id="cami-ozgun-sinir-cizgi"
                            type="line"
                            minzoom={HARITA_ALAN_ASGARI_YAKINLIK}
                            style={{ lineColor: renkler.metin, lineWidth: 1.2, lineDasharray: [1, 2], lineOpacity: 0.7 }}
                        />
                    </GeoJSONSource>
                    <GeoJSONSource id="cami-uyandirma" data={katmanlar.uyandirma}>
                        <Layer
                            id="cami-uyandirma-cizgi"
                            type="line"
                            style={{ lineColor: renkler.metinIkincil, lineWidth: 1.2, lineDasharray: [2, 2] }}
                        />
                    </GeoJSONSource>
                    {/* Sıradaki camiler: uzaktan KÜMELENİR (sayılı daire), yakında tek tek ikonlu. */}
                    <GeoJSONSource
                        ref={kumeKaynagi}
                        id="cami-kumeleri"
                        data={katmanlar.kumeNoktalari}
                        cluster
                        clusterRadius={44}
                        clusterMaxZoom={HARITA_KUME_AZAMI_YAKINLIK}
                        onPress={kumeBasildi}
                        hitbox={{ top: 12, right: 12, bottom: 12, left: 12 }}
                    >
                        <Layer
                            id="cami-kume-daire"
                            type="circle"
                            filter={['has', 'point_count']}
                            style={{
                                circleRadius: ['step', ['get', 'point_count'], 15, 10, 18, 50, 22],
                                circleColor: renkler.kartArkaplan,
                                circleStrokeColor: renkler.birincil,
                                circleStrokeWidth: 3,
                            }}
                        />
                        <Layer
                            id="cami-kume-sayi"
                            type="symbol"
                            filter={['has', 'point_count']}
                            style={{
                                textField: ['get', 'point_count_abbreviated'],
                                textFont: KUME_YAZI_TIPI,
                                textSize: 13,
                                textColor: renkler.metin,
                                textAllowOverlap: true,
                                textIgnorePlacement: true,
                            }}
                        />
                        <Layer
                            id="cami-kume-tek"
                            type="circle"
                            filter={['!', ['has', 'point_count']]}
                            style={{ circleRadius: 11, circleColor: turRengi, circleStrokeColor: renkler.kartArkaplan, circleStrokeWidth: 2 }}
                        />
                        <Layer
                            id="cami-kume-tek-ikon"
                            type="symbol"
                            filter={['!', ['has', 'point_count']]}
                            style={{ iconImage: 'cami-ikonu', iconSize: 0.26, iconAllowOverlap: true, iconIgnorePlacement: true }}
                        />
                    </GeoJSONSource>
                    {/* Seçili / favori / hariç / kendi / sınırı ayarlı yerler: kümelenmez, hep görünür. */}
                    <GeoJSONSource id="cami-noktalari" data={katmanlar.noktalar} onPress={kaynakBasildi} hitbox={{ top: 12, right: 12, bottom: 12, left: 12 }}>
                        <Layer
                            id="cami-nokta"
                            type="circle"
                            style={{
                                circleRadius: ['case', ['==', ['get', 'secili'], 1], 14, 11],
                                circleColor: turRengi,
                                circleStrokeColor: renkler.kartArkaplan,
                                circleStrokeWidth: ['case', ['==', ['get', 'secili'], 1], 3, 2],
                            }}
                        />
                        <Layer
                            id="cami-nokta-ikon"
                            type="symbol"
                            filter={['!=', ['get', 'tur'], 'kendi']}
                            style={{
                                iconImage: 'cami-ikonu',
                                iconSize: ['case', ['==', ['get', 'secili'], 1], 0.32, 0.26],
                                iconOpacity: ['case', ['==', ['get', 'tur'], 'haric'], 0.6, 1],
                                iconAllowOverlap: true,
                                iconIgnorePlacement: true,
                            }}
                        />
                        <Layer
                            id="cami-favori"
                            type="circle"
                            filter={['==', ['get', 'favori'], 1]}
                            style={{
                                circleRadius: 4,
                                circleColor: renkler.durum.uyari,
                                circleTranslate: [9, -9],
                                circleStrokeColor: renkler.kartArkaplan,
                                circleStrokeWidth: 1,
                            }}
                        />
                    </GeoJSONSource>
                    {kullaniciVerisi ? (
                        <GeoJSONSource id="kullanici-konumu" data={kullaniciVerisi}>
                            <Layer
                                id="kullanici-hale"
                                type="circle"
                                style={{ circleRadius: 14, circleColor: renkler.durum.bilgi, circleOpacity: 0.18 }}
                            />
                            <Layer
                                id="kullanici-nokta"
                                type="circle"
                                style={{
                                    circleRadius: 6,
                                    circleColor: renkler.durum.bilgi,
                                    circleStrokeColor: renkler.kartArkaplan,
                                    circleStrokeWidth: 2.5,
                                }}
                            />
                        </GeoJSONSource>
                    ) : null}
                </Harita>

                {/* Lejant: varsayılan KAPALI ("?" düğmesi) — açık hâli haritanın çeyreğini kaplıyordu. */}
                {hassas ? null : <TouchableOpacity
                    testID="harita-lejant-dugmesi"
                    className="absolute left-3 top-3 w-11 h-11 rounded-full items-center justify-center"
                    style={{ backgroundColor: renkler.kartArkaplan }}
                    onPress={() => setLejantAcik((a) => !a)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: lejantAcik }}
                    accessibilityLabel={lejantAcik ? mh.lejantKapat : mh.lejantGoster}
                >
                    <FontAwesome5 name={lejantAcik ? 'times' : 'question'} size={14} color={renkler.metin} />
                </TouchableOpacity>}
                {lejantAcik && !hassas && (
                    <View testID="harita-lejant" className="absolute left-3 px-2.5 py-2" style={[etiketKutusu, { top: 64 }]} pointerEvents="none">
                        {[
                            { etiket: mh.lejantCami, renk: renkler.birincil },
                            { etiket: mh.lejantSizin, renk: renkler.durum.bilgi },
                            { etiket: mh.lejantCamiDegil, renk: renkler.metinIkincil },
                        ].map((l) => (
                            <View key={l.etiket} className="flex-row items-center" style={{ marginVertical: 1 }}>
                                <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: l.renk }} />
                                <Text className="text-[11px]" style={{ color: renkler.metin }}>
                                    {l.etiket}
                                </Text>
                            </View>
                        ))}
                        <View className="flex-row items-center" style={{ marginVertical: 1 }}>
                            <View
                                className="w-2.5 h-2.5 rounded-full mr-1.5"
                                style={{ borderWidth: 2, borderColor: renkler.birincil, backgroundColor: renkler.kartArkaplan }}
                            />
                            <Text className="text-[11px]" style={{ color: renkler.metin }}>
                                {mh.lejantKume}
                            </Text>
                        </View>
                        <View className="flex-row items-center" style={{ marginVertical: 1 }}>
                            <View
                                className="w-2.5 h-2.5 rounded-full mr-1.5"
                                style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: renkler.metinIkincil }}
                            />
                            <Text className="text-[11px]" style={{ color: renkler.metin }}>
                                {mh.lejantUyanma}
                            </Text>
                        </View>
                    </View>
                )}

                {/* Örnek bina: hassas algılama seçiminin sonucu. Haritanın üstünü örter, düğmeyle geri dönülür. */}
                {hassas ? (
                    <Animated.View
                        style={[
                            StyleSheet.absoluteFill,
                            { opacity: binaGecisi, transform: [{ scale: binaGecisi.interpolate({ inputRange: [0, 1], outputRange: [hareketAzalt ? 1 : 0.4, 1] }) }] },
                        ]}
                        pointerEvents={binaAcik ? 'auto' : 'none'}
                        importantForAccessibility={binaAcik ? 'auto' : 'no-hide-descendants'}
                    >
                        <BinaSahnesi
                            wifi={hassas.wifi}
                            kat={hassas.kat && !!c.hassas?.basincVar}
                            tanindi={!ekleme && !!secili && !!c.hassas?.yerler[secili.id]?.tanitildi}
                            oynat={oynat}
                        />
                    </Animated.View>
                ) : null}
                {hassas ? (
                    <TouchableOpacity
                        testID="harita-bina-dugmesi"
                        className="absolute top-3 rounded-full items-center justify-center"
                        style={{ width: 44, height: 44, left: 12, backgroundColor: renkler.kartArkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                        onPress={() => {
                            donusuDurdur();
                            setBina((b) => !b);
                        }}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: binaAcik }}
                        accessibilityLabel={metinler.hassas.binaErisim}
                    >
                        <FontAwesome5 name={binaAcik ? 'map-marked-alt' : 'building'} size={16} color={renkler.birincil} solid />
                    </TouchableOpacity>
                ) : null}

                {/* Eylemler */}
                {binaAcik ? null : <View className="absolute right-3 top-3 items-end">
                    {!ekleme && (
                        <TouchableOpacity
                            testID="harita-yer-ekle"
                            className="flex-row items-center px-3.5 rounded-full mb-2"
                            style={{ backgroundColor: renkler.birincil, minHeight: 44 }}
                            onPress={() => {
                                sec(null);
                                setEkleme(true);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={mh.yerEkleyin}
                        >
                            <FontAwesome5 name="plus" size={12} color={renkler.birincilMetin} style={{ marginRight: 6 }} />
                            <Text className="text-xs font-bold" style={{ color: renkler.birincilMetin }}>
                                {mh.yerEkleyin}
                            </Text>
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity
                        className="w-11 h-11 rounded-full items-center justify-center"
                        style={{ backgroundColor: renkler.kartArkaplan }}
                        onPress={konumumaGit}
                        accessibilityRole="button"
                        accessibilityLabel={mh.konumunuzaGidin}
                    >
                        <FontAwesome5 name="location-arrow" size={14} color={renkler.birincil} />
                    </TouchableOpacity>
                </View>}

                {/* Ekleme iğnesi: haritanın tam ortası */}
                {ekleme && !binaAcik && (
                    <View style={StyleSheet.absoluteFill} className="items-center justify-center" pointerEvents="none">
                        <View style={{ marginBottom: 30 }}>
                            <FontAwesome5 name="map-marker-alt" size={32} color={renkler.durum.bilgi} solid />
                        </View>
                    </View>
                )}

                {/* Atıf — MapLibre "i" düğmesine ek olarak daima görünür. Native "i" sağdan sola arayüzde de
                    sağ altta kalır (harita SOLDAN_SAGA); etiket de soldan sağa katmanda solda durur, üstüne binmez. */}
                <View style={[StyleSheet.absoluteFill, SOLDAN_SAGA]} pointerEvents="none">
                    <View className="absolute left-3 bottom-2 px-2 py-0.5" style={etiketKutusu}>
                        <Text className="text-[10px]" style={{ color: renkler.metinIkincil }}>
                            {mh.atif}
                        </Text>
                    </View>
                </View>
            </View>

            <View className="p-4" style={{ backgroundColor: renkler.kartArkaplan, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
                {/* Hassas algılama açıkken panel uzar; harita küçük telefonda da görünür kalsın diye kendi içinde kayar. */}
                <ScrollView style={{ maxHeight: pencereBoyu * 0.55 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    {panel()}
                </ScrollView>
            </View>
            <KonumIzniDisclosureModali gorunur={riza} tip="camideyim" onKabul={() => void izniIste()} onReddet={() => setRiza(false)} />
        </View>
    );
};

export default CamiHaritasi;
