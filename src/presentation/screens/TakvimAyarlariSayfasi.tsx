/**
 * Takvim Entegrasyonu ("Vakitleri takvime ekleyin") — cihaz takvimine etkinlik yazar.
 *
 * Sade tasarım Dalga 4:
 *   - İZİN AKIŞI: ana anahtar açılırken izin yoksa önce açıklama (`RizaModali`, 3 madde),
 *     modal TAMAMEN kapanınca sistem diyaloğu (`useIzinAkisi`), sonra durum yeniden okunur.
 *     Takvim listesi yalnız izin VERİLMİŞKEN okunur (eskiden okuma izni açıklamasız
 *     istiyordu; red "takvim bulunamadı" diye yanlış teşhis ediliyordu).
 *   - BEKLEYEN DEĞİŞİKLİK: ayar değişikliği takvime kendiliğinden yazılmaz (uygulama
 *     dışına geri alınamaz yazım) → son aktarımdan beri ayar değiştiyse kalıcı bant
 *     "Takvime aktarılmayı bekleyen değişiklik · Şimdi aktarın" (`aktarimOzeti`).
 *   - SADE YERLEŞİM: takvim seçilince tek satıra katlanır ("Değiştirin" listeyi açar); vakit
 *     satırı bugünkü etkinlik saatini KENDİSİ gösterir (ayrı "Bugün böyle görünecek" kartı
 *     her vakti ikinci kez yazıyordu); silme ikincil düğmedir. Başarıda "Takvime ekle"
 *     sahnesi (`TakvimeEkleHareketi`). Silme akışı (önizleme listesi + sayılı düğme + özet)
 *     aynen korunur.
 */

import * as React from 'react';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    TouchableWithoutFeedback,
    ActivityIndicator,
    Modal,
    Animated,
    Easing,
    StyleSheet,
    Platform,
} from 'react-native';
import { Anahtar } from '../components/common/Anahtar';
import { SafeAreaView } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../core/theme';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
    takvimAyarlariniYukle,
    takvimAyarlariniGuncelle,
    takvimOlaylariniOlustur,
    type TakvimVakitAdi,
    type VakitTakvimAyari,
    type BaslangicTipi,
} from '../store/takvimSlice';
import { TakvimServisi } from '../../domain/services/TakvimServisi';
import { NamazVaktiHesaplayiciServisi } from '../../domain/services/NamazVaktiHesaplayiciServisi';
import { useFeedback } from '../../core/feedback';
import { useDonanimGeriTusu } from '../hooks/useDonanimGeriTusu';
import { SayisalSecici } from '../components/common/SayisalSecici';
import { takvimUygulamasiniAc, BildirimBanneri, OzellikBilgi, BasariIcerigi } from './TakvimAyarlari/bilesenler';
import { VAKIT_GORUNTU_ADLARI, VAKIT_SIRASI, saatFormatla } from './TakvimAyarlari/sabitler';
import { bicim, metin, sayili } from '../../core/dil/aktifDil';
import { useMetin } from '../hooks/useMetin';
import { TemizleModali } from './TakvimAyarlari/TemizleModali';
import { VurguSaglayici } from '../components/ayar/VurguSaglayici';
import { useVurguKurulumu } from '../components/ayar/useVurguKurulumu';
import { AyarCapasi } from '../components/ayar/AyarCapasi';
import { Depolama } from '../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { aktarimOzeti, bekleyenDegisiklikVarMi, ozettekiTakvim, TAKVIM_AZAMI_GUN } from '../../core/takvim/aktarimOzeti';
import { RizaModali } from '../components/ortak/RizaModali';
import { useIzinAkisi } from '../components/ortak/useIzinAkisi';
import { DurumSatiri } from '../components/ortak/DurumSatiri';
import { BolumBasligi } from '../components/ortak/BolumBasligi';
import { BOS_CIHAZ_DURUMU, durumNotu, type IzinDurumu } from '../../core/cihaz/durumNotlari';

/** Takvim izni yalnız OKUNUR (diyalog açmaz); `expo-calendar/legacy` (kök giriş fırlatır). */
const takvimIzniOku = async (): Promise<IzinDurumu | null> => {
    const { alaniOku } = require('../../domain/services/CihazDurumOkuyucu') as typeof import('../../domain/services/CihazDurumOkuyucu');
    return alaniOku('takvimIzni');
};
const takvimIzniIste = async (): Promise<void> => {
    const C = require('expo-calendar/legacy') as typeof import('expo-calendar/legacy');
    await C.requestCalendarPermissionsAsync();
};



// ─── SayisalSecici ────────────────────────────────────────────────────────────

// SayisalSecici artik ../components/common/SayisalSecici icinde (paylasilan).

// ─── VakitSatiri (kompakt satır) ──────────────────────────────────────────────

const BASLANGIC_TIPLERI: BaslangicTipi[] = ['vakit_oncesi', 'vakit_girisi', 'vakit_sonrasi'];

function vakitOzetMetni(ayar: VakitTakvimAyari): string {
    const m = metin().takvim.sayfa;
    if (!ayar.aktif) return m.ozetKapali;
    const baslangic =
        ayar.baslangicTipi === 'vakit_girisi' ? m.ozetVakitte
        : ayar.baslangicTipi === 'vakit_oncesi' ? bicim(m.ozetOnce, { dk: ayar.dakika })
        : bicim(m.ozetSonra, { dk: ayar.dakika });
    return bicim(m.ozet, { baslangic, sure: ayar.sureDakika });
}

/** Bugünkü etkinliğin başlangıç/bitişi — cihaz takvimine yazılanla aynı kural (`TakvimServisi`). */
function etkinlikAraligi(ayar: VakitTakvimAyari, giris: Date, cikis: Date): { baslangic: Date; bitis: Date } {
    const ofsetMs = (ayar.dakika || 0) * 60 * 1000;
    const baslangic =
        ayar.baslangicTipi === 'vakit_sonrasi' ? new Date(giris.getTime() + ofsetMs)
        : ayar.baslangicTipi === 'vakit_oncesi' ? new Date(cikis.getTime() - ofsetMs)
        : new Date(giris);
    return { baslangic, bitis: new Date(baslangic.getTime() + ayar.sureDakika * 60 * 1000) };
}

/** Etkinlik başlığı ("Öğle Namazı") — cihaz takvimine yazılanla aynı şablon. */
const etkinlikAdi = (gorununumAdi: string): string => bicim(metin().takvim.etkinlikBasligi, { ad: gorununumAdi });

interface VakitSatiriProps {
    gorununumAdi: string;
    ayar: VakitTakvimAyari;
    /** Bugünkü etkinlik aralığı ("12:59 – 13:19"); hesaplanamazsa null → ayar özeti. */
    aralik: string | null;
    onAc: () => void;
    onToggle: (v: boolean) => void;
    sonMu: boolean;
}

const VakitSatiri: React.FC<VakitSatiriProps> = ({ gorununumAdi, ayar, aralik, onAc, onToggle, sonMu }) => {
    const renkler = useRenkler();
    const ms = useMetin().takvim.sayfa;

    return (
        <TouchableOpacity
            className="flex-row items-center py-3"
            style={!sonMu ? { borderBottomWidth: 1, borderBottomColor: renkler.sinir } : undefined}
            onPress={onAc}
            activeOpacity={0.6}
            accessibilityRole="button"
            accessibilityLabel={bicim(ms.satirEtiketi, {
                ad: gorununumAdi,
                ozet: ayar.aktif && aralik ? `${aralik}, ${vakitOzetMetni(ayar)}` : vakitOzetMetni(ayar),
            })}
        >
            <View
                className="w-9 h-9 rounded-xl items-center justify-center mr-3"
                style={{ backgroundColor: ayar.aktif ? `${renkler.birincil}15` : renkler.arkaplan }}
            >
                <FontAwesome5
                    name={ayar.aktif ? 'check' : 'minus'}
                    size={13}
                    color={ayar.aktif ? renkler.birincil : renkler.metinIkincil}
                />
            </View>
            <View className="flex-1">
                <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>
                    {bicim(ms.vakti, { ad: gorununumAdi })}
                </Text>
                <Text
                    className="text-xs mt-0.5"
                    style={{ color: ayar.aktif ? renkler.birincil : renkler.metinIkincil }}
                    numberOfLines={1}
                >
                    {ayar.aktif && aralik ? aralik : vakitOzetMetni(ayar)}
                </Text>
            </View>
            <FontAwesome5
                name="sliders-h"
                size={13}
                color={renkler.metinIkincil}
                style={{ marginRight: 12, opacity: 0.55 }}
            />
            <Anahtar
                value={ayar.aktif}
                onValueChange={onToggle}
                trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                thumbColor={ayar.aktif ? renkler.birincil : '#f4f3f4'}
                accessibilityLabel={bicim(ms.anahtarEtiketi, { ad: gorununumAdi })}
            />
        </TouchableOpacity>
    );
};

// ─── Önizleme ─────────────────────────────────────────────────────────────────

interface OnizlemeSatiriProps {
    vakitAdi: TakvimVakitAdi;
    gorununumAdi: string;
    ayar: VakitTakvimAyari;
    bugunVakitler: Record<TakvimVakitAdi, Date> | null;
    bugunCikisVakitleri: Record<TakvimVakitAdi, Date> | null;
}



const OnizlemeSatiri: React.FC<OnizlemeSatiriProps> = ({
    vakitAdi, gorununumAdi, ayar, bugunVakitler, bugunCikisVakitleri,
}) => {
    const renkler = useRenkler();
    const mt = useMetin().takvim.sayfa;

    if (!bugunVakitler || !bugunCikisVakitleri) return null;

    const girisSaati = bugunVakitler[vakitAdi];
    const cikisSaati = bugunCikisVakitleri[vakitAdi];

    const { baslangic: startDate, bitis: endDate } = etkinlikAraligi(ayar, girisSaati, cikisSaati);

    const baslangicAciklamasi = (() => {
        switch (ayar.baslangicTipi) {
            case 'vakit_girisi':  return mt.onizlemeGirince;
            case 'vakit_sonrasi': return bicim(mt.onizlemeSonra, { dk: ayar.dakika || 0 });
            case 'vakit_oncesi':  return bicim(mt.onizlemeOnce, { dk: ayar.dakika || 0 });
        }
    })();

    return (
        <View
            className="flex-row items-start py-3 px-3 rounded-xl mb-2"
            style={{ backgroundColor: `${renkler.birincil}10` }}
        >
            <View
                className="w-8 h-8 rounded-full items-center justify-center mr-3 mt-0.5"
                style={{ backgroundColor: `${renkler.birincil}20` }}
            >
                <FontAwesome5 name="calendar-check" size={14} color={renkler.birincil} />
            </View>
            <View className="flex-1">
                <Text className="text-sm font-semibold mb-1" style={{ color: renkler.metin }}>
                    {etkinlikAdi(gorununumAdi)}
                </Text>
                <Text className="text-xs" style={{ color: renkler.metinIkincil }}>
                    {saatFormatla(startDate)} – {saatFormatla(endDate)}{'  '}{bicim(mt.onizlemeSure, { dk: ayar.sureDakika })}
                </Text>
                <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                    {baslangicAciklamasi}
                </Text>
            </View>
        </View>
    );
};

// ─── VakitEditorModali (bottom-sheet) ─────────────────────────────────────────

interface VakitEditorModaliProps {
    gorunur: boolean;
    onKapat: () => void;
    vakitAdi: TakvimVakitAdi | null;
    ayar: VakitTakvimAyari | null;
    onChange: (yeni: Partial<VakitTakvimAyari>) => void;
    bugunVakitler: Record<TakvimVakitAdi, Date> | null;
    bugunCikisVakitleri: Record<TakvimVakitAdi, Date> | null;
}

const VakitEditorModali: React.FC<VakitEditorModaliProps> = ({
    gorunur, onKapat, vakitAdi, ayar, onChange, bugunVakitler, bugunCikisVakitleri,
}) => {
    const renkler = useRenkler();
    const ms = useMetin().takvim.sayfa;
    useDonanimGeriTusu(gorunur, onKapat);

    // Kapanış slide-out'u sırasında içerik kaybolmasın diye son geçerli değeri tut
    const snapRef = useRef<{ vakitAdi: TakvimVakitAdi; ayar: VakitTakvimAyari } | null>(null);
    if (vakitAdi && ayar) snapRef.current = { vakitAdi, ayar };
    const snap = snapRef.current;

    const aktifVakit = vakitAdi ?? snap?.vakitAdi ?? null;
    const aktifAyar = ayar ?? snap?.ayar ?? null;
    const gorununumAdi = aktifVakit ? VAKIT_GORUNTU_ADLARI[aktifVakit] : '';

    return (
        <Modal visible={gorunur} animationType="slide" transparent statusBarTranslucent onRequestClose={onKapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                <TouchableWithoutFeedback onPress={onKapat}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                </TouchableWithoutFeedback>

                <View
                    style={{
                        backgroundColor: renkler.kartArkaplan,
                        borderTopLeftRadius: 24,
                        borderTopRightRadius: 24,
                        paddingBottom: 32,
                    }}
                >
                    {/* Handle */}
                    <View className="items-center pt-3 pb-1">
                        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: renkler.sinir }} />
                    </View>

                    {aktifVakit && aktifAyar && (
                        <View className="px-5 pt-2">
                            {/* Başlık + aktiflik */}
                            <View className="flex-row items-center mb-4">
                                <View
                                    className="w-11 h-11 rounded-2xl items-center justify-center mr-3"
                                    style={{ backgroundColor: `${renkler.birincil}15` }}
                                >
                                    <FontAwesome5 name="clock" size={18} color={renkler.birincil} solid />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-base font-bold" style={{ color: renkler.metin }}>
                                        {etkinlikAdi(gorununumAdi)}
                                    </Text>
                                    <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                                        {aktifAyar.aktif ? ms.eklenecek : ms.kapali}
                                    </Text>
                                </View>
                                <Anahtar
                                    value={aktifAyar.aktif}
                                    onValueChange={v => onChange({ aktif: v })}
                                    trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                                    thumbColor={aktifAyar.aktif ? renkler.birincil : '#f4f3f4'}
                                />
                            </View>

                            {aktifAyar.aktif ? (
                                <View className="gap-4">
                                    {/* Başlangıç tipi */}
                                    <View>
                                        <Text className="text-xs font-bold tracking-wider mb-2" style={{ color: renkler.metinIkincil }}>
                                            {ms.neZaman}
                                        </Text>
                                        <View className="flex-row gap-2">
                                            {BASLANGIC_TIPLERI.map((tip) => {
                                                const { etiket, aciklama } = ms.baslangicTipleri[tip];
                                                const secili = aktifAyar.baslangicTipi === tip;
                                                return (
                                                    <TouchableOpacity
                                                        key={tip}
                                                        onPress={() => onChange({ baslangicTipi: tip })}
                                                        className="flex-1 py-3 px-1 rounded-2xl items-center"
                                                        style={{
                                                            backgroundColor: secili ? renkler.birincil : `${renkler.birincil}10`,
                                                            borderWidth: 1,
                                                            borderColor: secili ? renkler.birincil : renkler.sinir,
                                                        }}
                                                        activeOpacity={0.7}
                                                        accessibilityRole="radio"
                                                        accessibilityState={{ selected: secili }}
                                                    >
                                                        <Text
                                                            className="text-xs font-bold text-center"
                                                            style={{ color: secili ? '#FFF' : renkler.metin }}
                                                            numberOfLines={2}
                                                        >
                                                            {etiket}
                                                        </Text>
                                                        <Text
                                                            className="text-[10px] text-center mt-1 leading-3"
                                                            style={{ color: secili ? 'rgba(255,255,255,0.8)' : renkler.metinIkincil }}
                                                            numberOfLines={2}
                                                        >
                                                            {aciklama}
                                                        </Text>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    </View>

                                    {/* Dakika (offset) */}
                                    {aktifAyar.baslangicTipi !== 'vakit_girisi' && (
                                        <View className="flex-row justify-between items-center">
                                            <Text className="text-sm" style={{ color: renkler.metin }}>
                                                {aktifAyar.baslangicTipi === 'vakit_oncesi' ? ms.kacOnce : ms.kacSonra}
                                            </Text>
                                            <SayisalSecici
                                                deger={aktifAyar.dakika}
                                                min={1}
                                                max={60}
                                                adim={5}
                                                birim={ms.dk}
                                                onChange={v => onChange({ dakika: v })}
                                                renk={renkler.birincil}
                                            />
                                        </View>
                                    )}

                                    {/* Süre */}
                                    <View className="flex-row justify-between items-center">
                                        <Text className="text-sm" style={{ color: renkler.metin }}>
                                            {ms.sure}
                                        </Text>
                                        <SayisalSecici
                                            deger={aktifAyar.sureDakika}
                                            min={5}
                                            max={120}
                                            adim={5}
                                            birim={ms.dk}
                                            onChange={v => onChange({ sureDakika: v })}
                                            renk={renkler.birincil}
                                        />
                                    </View>

                                    {/* Bugün için mini önizleme */}
                                    {bugunVakitler && bugunCikisVakitleri && (
                                        <View>
                                            <Text className="text-xs font-bold tracking-wider mb-2" style={{ color: renkler.metinIkincil }}>
                                                {ms.bugunOnizleme}
                                            </Text>
                                            <OnizlemeSatiri
                                                vakitAdi={aktifVakit}
                                                gorununumAdi={gorununumAdi}
                                                ayar={aktifAyar}
                                                bugunVakitler={bugunVakitler}
                                                bugunCikisVakitleri={bugunCikisVakitleri}
                                            />
                                        </View>
                                    )}
                                </View>
                            ) : (
                                <View className="items-center py-8">
                                    <FontAwesome5 name="bell-slash" size={28} color={renkler.metinIkincil} />
                                    <Text className="text-sm text-center mt-3 leading-5" style={{ color: renkler.metinIkincil }}>
                                        {ms.olusturulmayacak}
                                    </Text>
                                </View>
                            )}

                            {/* Tamam */}
                            <TouchableOpacity
                                className="items-center justify-center p-4 rounded-2xl mt-5"
                                style={{ backgroundColor: renkler.birincil }}
                                onPress={onKapat}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                            >
                                <Text className="text-base font-semibold" style={{ color: renkler.birincilMetin }}>
                                    {ms.tamam}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </View>
        </Modal>
    );
};

// ─── Ana Ekran ────────────────────────────────────────────────────────────────

interface Bildirim {
    mesaj: string;
    tip: 'basari' | 'hata' | 'bilgi';
}

export const TakvimAyarlariSayfasi: React.FC<any> = () => {
    return (
        <VurguSaglayici>
            <TakvimAyarlariIcerik />
        </VurguSaglayici>
    );
};

/**
 * İçerik bileşeni `VurguSaglayici` altında yaşar — `useVurguKurulumu()`
 * yalnızca sağlayıcı içinde çağrılabilir.
 */
const TakvimAyarlariIcerik: React.FC = () => {
    const renkler = useRenkler();
    const sozluk = useMetin();
    const ms = sozluk.takvim.sayfa;
    const scrollRef = useVurguKurulumu();
    const dispatch = useAppDispatch();
    const { butonTiklandiFeedback } = useFeedback();

    const { ayarlar, olayOlusturuluyor } = useAppSelector(state => state.takvim);
    const koordinatlar = useAppSelector(state => state.konum.koordinatlar);

    const [cihazTakvimleri, setCihazTakvimleri] = useState<Array<{ id: string; title: string; color: string; birincil?: boolean }>>([]);
    // Takvim seçiliyken liste tek satıra katlanır; "Değiştirin" açar.
    const [takvimListesiAcik, setTakvimListesiAcik] = useState(false);
    const [takvimYukleniyor, setTakvimYukleniyor] = useState(false);
    const [temizleModaliGorunur, setTemizleModaliGorunur] = useState(false);
    const [ozelGunAktif, setOzelGunAktif] = useState(false);
    const [aktifVakitEditor, setAktifVakitEditor] = useState<TakvimVakitAdi | null>(null);
    const [olusturmaSonucu, setOlusturmaSonucu] = useState<{ sayi: number } | null>(null);
    const [bildirim, setBildirim] = useState<Bildirim | null>(null);
    const bildirimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [rizaAcik, setRizaAcik] = useState(false);
    const izin = useIzinAkisi({ oku: takvimIzniOku, iste: takvimIzniIste });
    // Son başarılı aktarımın ayar özeti (cihaza özgü; yedeklenmez). null = hiç aktarılmadı.
    const [sonAktarim, setSonAktarim] = useState<string | null>(null);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    const bildirimGoster = useCallback((mesaj: string, tip: Bildirim['tip']) => {
        if (bildirimTimerRef.current) clearTimeout(bildirimTimerRef.current);
        setBildirim({ mesaj, tip });
        bildirimTimerRef.current = setTimeout(() => setBildirim(null), 5000);
    }, []);

    useEffect(() => {
        dispatch(takvimAyarlariniYukle());
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]).start();
        return () => { if (bildirimTimerRef.current) clearTimeout(bildirimTimerRef.current); };
    }, []);

    useEffect(() => {
        let iptal = false;
        Depolama.ham(DEPOLAMA_ANAHTARLARI.TAKVIM_SON_AKTARIM)
            .then((d) => { if (!iptal) setSonAktarim(d); })
            .catch(() => undefined);
        return () => { iptal = true; };
    }, []);

    // Takvim listesi YALNIZ izin verilmişken okunur: okuma yolu (`cihazTakvimleriniGetir`)
    // izin yoksa sistem diyaloğunu açıklamasız açardı.
    useEffect(() => {
        if (ayarlar.aktif && izin.durum === 'verildi') takvimleriniYenile();
    }, [ayarlar.aktif, izin.durum]);

    // İzin ilk okunuşu bitti mi? (`izin.durum === null` hem "okunuyor" hem "okunamadı"
    // demek; ikisini ayırmak için kendi okumamız.)
    const [izinOkundu, setIzinOkundu] = useState(false);
    const { yenidenOku: izinYenidenOku } = izin;
    const izinOku = useCallback(async () => {
        const d = await izinYenidenOku();
        setIzinOkundu(true);
        return d;
    }, [izinYenidenOku]);
    useEffect(() => {
        void izinOku();
    }, [izinOku]);

    /**
     * Ana anahtar. Açarken izin durumu önce OKUNUR (henüz okunmadıysa):
     *   verildi → doğrudan açılır · sorulabilir/bilinmiyor → açıklama (rıza) modalı ·
     *   kalıcı red → Ayarlar açılır, anahtar KAPALI kalır (izin satırı görünür).
     * `aktif: true` YALNIZ izin verilmişse yazılır.
     */
    const anaAnahtariDegistir = async (acik: boolean) => {
        if (!acik) {
            dispatch(takvimAyarlariniGuncelle({ aktif: false }));
            return;
        }
        const d = izin.durum ?? (await izinOku());
        if (d === 'verildi') {
            dispatch(takvimAyarlariniGuncelle({ aktif: true }));
        } else if (d === 'reddedildi') {
            void izin.ayarlariAc();
        } else {
            setRizaAcik(true);
        }
    };

    const rizaOnayla = async () => {
        setRizaAcik(false);
        // Sistem diyaloğu modal TAMAMEN kapandıktan sonra açılır (şablon bekler).
        const sonuc = await izin.istekBaslat();
        if (sonuc === 'verildi') dispatch(takvimAyarlariniGuncelle({ aktif: true }));
    };

    // Ayarlar'dan izin verip dönen kullanıcı: anahtarı açmak için tekrar dokunur (kendiliğinden
    // açılmaz — kullanıcının niyeti Ayarlar'a gitmekti, takvime yazmak değil).

    /** Silme sonrası: silinmiş etkinlikleri "güncellemeye" çağıran bant kalmasın. */
    const etkinliklerSilindi = useCallback(() => {
        setSonAktarim(null);
        Depolama.sil(DEPOLAMA_ANAHTARLARI.TAKVIM_SON_AKTARIM).catch(() => undefined);
    }, []);

    const takvimleriniYenile = async () => {
        setTakvimYukleniyor(true);
        const takvimler = await TakvimServisi.getInstance().cihazTakvimleriniGetir();
        setCihazTakvimleri(takvimler);
        setTakvimYukleniyor(false);
        // Sistemin bildiğini sordurma: tek takvim ya da hesabın ana takvimi kendiliğinden seçilir.
        const { takvimId } = ayarlar;
        if (!takvimId || !takvimler.some((t) => t.id === takvimId)) {
            const oneri = takvimler.length === 1 ? takvimler[0] : takvimler.filter((t) => t.birincil).length === 1 ? takvimler.find((t) => t.birincil) : undefined;
            if (oneri) dispatch(takvimAyarlariniGuncelle({ takvimId: oneri.id, takvimAdi: oneri.title }));
        }
    };

    const handleVakitAyarDegistir = (vakit: TakvimVakitAdi, yeni: Partial<VakitTakvimAyari>) => {
        dispatch(takvimAyarlariniGuncelle({
            vakitAyarlari: {
                ...ayarlar.vakitAyarlari,
                [vakit]: { ...ayarlar.vakitAyarlari[vakit], ...yeni },
            },
        }));
    };

    const handleOlaylariOlustur = async () => {
        await butonTiklandiFeedback();

        if (!ayarlar.takvimId || seciliTakvimSilinmis) {
            bildirimGoster(metin().takvim.sayfa.takvimSecin, 'bilgi');
            return;
        }
        if (!koordinatlar) {
            bildirimGoster(metin().takvim.sayfa.konumYok, 'hata');
            return;
        }

        const aktarilan = aktarimOzeti(ayarlar, koordinatlar);
        const result = await dispatch(takvimOlaylariniOlustur({ ayarlar, koordinatlar, oncekiTakvimId: ozettekiTakvim(sonAktarim) }));
        if (takvimOlaylariniOlustur.fulfilled.match(result)) {
            const { olusturulanSayi } = result.payload;
            // Bir kısmı yazılamadıysa başarı penceresi açılmaz.
            if (olusturulanSayi < aktifVakitler.length * ayarlar.kaciGunIlerisi) bildirimGoster(metin().takvim.sayfa.olusturmaHatasi, 'hata');
            else setOlusturmaSonucu({ sayi: olusturulanSayi });
            setSonAktarim(aktarilan);
            Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.TAKVIM_SON_AKTARIM, aktarilan).catch(() => undefined);
        } else {
            // Ham mesaj (Türkçe ya da native) yalnız logdadır (`takvimSlice`).
            bildirimGoster(metin().takvim.sayfa.olusturmaHatasi, 'hata');
        }
    };

    const bugunVakitler = useMemo(() => {
        const sonuclar = NamazVaktiHesaplayiciServisi.getInstance().getGunlukVakitler(new Date());
        if (!sonuclar) return null;
        return { imsak: sonuclar.imsak, ogle: sonuclar.ogle, ikindi: sonuclar.ikindi, aksam: sonuclar.aksam, yatsi: sonuclar.yatsi } as Record<TakvimVakitAdi, Date>;
    }, []);

    const bugunCikisVakitleri = useMemo(() => {
        if (!bugunVakitler) return null;
        const hesaplayici = NamazVaktiHesaplayiciServisi.getInstance();
        const bugunTum = hesaplayici.getGunlukVakitler(new Date());
        if (!bugunTum) return null;
        const yarinTarih = new Date();
        yarinTarih.setDate(yarinTarih.getDate() + 1);
        const yarinTum = hesaplayici.getGunlukVakitler(yarinTarih);
        return {
            imsak:  bugunTum.gunes,
            ogle:   bugunTum.ikindi,
            ikindi: bugunTum.aksam,
            aksam:  bugunTum.yatsi,
            yatsi:  yarinTum ? yarinTum.imsak : bugunTum.yatsi,
        } as Record<TakvimVakitAdi, Date>;
    }, [bugunVakitler]);

    const aktifVakitler = useMemo(
        () => VAKIT_SIRASI.filter(v => ayarlar.vakitAyarlari[v].aktif),
        [ayarlar.vakitAyarlari]
    );

    // Oluşturma başarı modalında donanım geri tuşu modalı kapatsın (ekrandan çıkmasın)
    const sonucModaliniKapat = useCallback(() => setOlusturmaSonucu(null), []);
    useDonanimGeriTusu(olusturmaSonucu !== null, sonucModaliniKapat);

    const seciliTakvim = cihazTakvimleri.find((t) => t.id === ayarlar.takvimId) ?? null;
    const listeGorunur = takvimListesiAcik || !seciliTakvim;
    // Hesabı kaldırılmış ya da başka telefonun yedeğinden gelmiş kimlik: seçilmemiş sayılır.
    const seciliTakvimSilinmis = cihazTakvimleri.length > 0 && !seciliTakvim;
    const bugunAraliklari = useMemo(() => {
        const sonuc = {} as Record<TakvimVakitAdi, string | null>;
        for (const v of VAKIT_SIRASI) {
            const giris = bugunVakitler?.[v];
            const cikis = bugunCikisVakitleri?.[v];
            if (!giris || !cikis) { sonuc[v] = null; continue; }
            const { baslangic, bitis } = etkinlikAraligi(ayarlar.vakitAyarlari[v], giris, cikis);
            sonuc[v] = `${saatFormatla(baslangic)} – ${saatFormatla(bitis)}`;
        }
        return sonuc;
    }, [ayarlar.vakitAyarlari, bugunVakitler, bugunCikisVakitleri]);

    const bekleyenDegisiklik = bekleyenDegisiklikVarMi(sonAktarim, ayarlar, koordinatlar);
    const izinNotu =
        izin.durum === 'sorulabilir' || izin.durum === 'reddedildi'
            ? durumNotu('takvimIzni', { ...BOS_CIHAZ_DURUMU, takvimIzni: izin.durum })
            : null;
    // Okuma bitti ama durum bilinmiyor → kart BOŞ kalmaz: sebep + "Tekrar deneyin".
    const izinOkunamadi = izinOkundu && izin.durum === null;
    // Anahtar kapalıyken son isteğin sonucu red ise izin satırı pasif görünümde de çıkar.
    const pasifIzinNotu = !ayarlar.aktif && (izin.sonuc === 'tekrarDene' || izin.sonuc === 'ayarlar') ? izinNotu : null;

    const olusturButonuMesaji = !ayarlar.takvimId || seciliTakvimSilinmis
        ? ms.takvimSecilmedi
        : !koordinatlar
            ? ms.konumBulunamadi
            : null;

    return (
        <SafeAreaView className="flex-1" style={{ backgroundColor: renkler.arkaplan }} edges={['bottom', 'left', 'right']}>
            <ScrollView
                ref={scrollRef}
                className="flex-1"
                contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

                    {/* Master Toggle */}
                    <AyarCapasi id="takvimSenkron">
                    <TouchableOpacity
                        className="flex-row items-center p-4 rounded-2xl mb-4"
                        style={{ backgroundColor: ayarlar.aktif ? renkler.birincil : renkler.kartArkaplan }}
                        onPress={() => void anaAnahtariDegistir(!ayarlar.aktif)}
                        activeOpacity={0.8}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: ayarlar.aktif }}
                        accessibilityLabel={ms.takvimeEkleme}
                    >
                        <View
                            className="w-11 h-11 rounded-xl items-center justify-center mr-3"
                            style={{ backgroundColor: ayarlar.aktif ? `${renkler.birincilMetin}33` : `${renkler.birincil}15` }}
                        >
                            <FontAwesome5
                                name="calendar-alt"
                                size={20}
                                color={ayarlar.aktif ? renkler.birincilMetin : renkler.birincil}
                                solid
                            />
                        </View>
                        <View className="flex-1">
                            <Text className="text-base font-semibold" style={{ color: ayarlar.aktif ? renkler.birincilMetin : renkler.metin }}>
                                {ms.takvimeEkleme}
                            </Text>
                            <Text className="text-sm mt-0.5" style={{ color: ayarlar.aktif ? `${renkler.birincilMetin}C0` : renkler.metinIkincil }}>
                                {ayarlar.aktif ? ms.acik : ms.kapaliKisa}
                            </Text>
                        </View>
                        <Anahtar
                            value={ayarlar.aktif}
                            onValueChange={(v) => void anaAnahtariDegistir(v)}
                            trackColor={{ false: renkler.sinir, true: `${renkler.birincilMetin}66` }}
                            thumbColor={renkler.birincilMetin}
                            accessibilityLabel={ms.takvimeEkleme}
                        />
                    </TouchableOpacity>
                    </AyarCapasi>

                    {/* ── Pasif ── */}
                    {pasifIzinNotu && (
                        <DurumSatiri
                            testID="takvim-izin-satiri"
                            style={{ marginBottom: 16 }}
                            durum={pasifIzinNotu}
                            onEylem={(e) => (e === 'takvimIzni' ? setRizaAcik(true) : izin.ayarlariAc())}
                        />
                    )}
                    {!ayarlar.aktif && <OzellikBilgi />}

                    {/* ── Aktif ── */}
                    {ayarlar.aktif && (
                        <>
                            {/* BEKLEYEN DEĞİŞİKLİK — ayar takvime kendiliğinden yazılmaz; ölü uç bırakma */}
                            {bekleyenDegisiklik && (
                                <View
                                    testID="takvim-bekleyen-degisiklik"
                                    className="flex-row items-center p-3 mb-4"
                                    style={{ borderRadius: 16, borderLeftWidth: 3, borderLeftColor: renkler.dikkat, backgroundColor: renkler.kartArkaplan }}
                                >
                                    <FontAwesome5 name="sync-alt" size={14} color={renkler.dikkat} style={{ marginRight: 10 }} />
                                    <Text className="flex-1 text-sm" style={{ color: renkler.metin }}>
                                        {ms.bekleyen}
                                    </Text>
                                    <TouchableOpacity
                                        onPress={handleOlaylariOlustur}
                                        disabled={olayOlusturuluyor}
                                        accessibilityRole="button"
                                        accessibilityLabel={ms.simdiAktarin}
                                        className="px-3 rounded-2xl items-center justify-center"
                                        style={{ minHeight: 44, backgroundColor: renkler.birincil, opacity: olayOlusturuluyor ? 0.6 : 1 }}
                                    >
                                        <Text className="text-sm font-bold" style={{ color: renkler.birincilMetin }}>{ms.simdiAktarin}</Text>
                                    </TouchableOpacity>
                                </View>
                            )}

                            {/* Takvim — seçiliyken tek satır */}
                            <View
                                className="rounded-2xl p-4 mb-4"
                                style={{ backgroundColor: renkler.kartArkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                            >
                                <BolumBasligi
                                    metin={ms.hangiTakvim}
                                    ikon="calendar-alt"
                                    sag={izin.durum === 'verildi' && listeGorunur ? (
                                    <TouchableOpacity
                                        onPress={takvimleriniYenile}
                                        className="flex-row items-center gap-1 px-3 rounded-lg"
                                        style={{ backgroundColor: `${renkler.birincil}15`, minHeight: 44 }}
                                        accessibilityRole="button"
                                        accessibilityLabel={ms.listeyiYenileyin}
                                    >
                                        {takvimYukleniyor
                                            ? <ActivityIndicator size="small" color={renkler.birincil} />
                                            : <FontAwesome5 name="sync-alt" size={12} color={renkler.birincil} />
                                        }
                                        <Text className="text-sm" style={{ color: renkler.birincil }}>{ms.yenile}</Text>
                                    </TouchableOpacity>
                                    ) : null}
                                />
                                {izinNotu ? (
                                    // İzin yoksa "takvim bulunamadı" DENMEZ (yanlış teşhis); sebep + tek düğme.
                                    <DurumSatiri
                                        testID="takvim-izin-satiri"
                                        durum={izinNotu}
                                        onEylem={(e) => (e === 'takvimIzni' ? setRizaAcik(true) : izin.ayarlariAc())}
                                    />
                                ) : izinOkunamadi ? (
                                    <View testID="takvim-izin-okunamadi" className="flex-row items-center py-2">
                                        <Text className="flex-1 text-sm" style={{ color: renkler.metin }}>
                                            {ms.izinOkunamadi}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => void izinOku()}
                                            accessibilityRole="button"
                                            accessibilityLabel={sozluk.ortak.tekrarDeneyin}
                                            className="px-4 rounded-2xl items-center justify-center"
                                            style={{ minHeight: 44, backgroundColor: renkler.birincil }}
                                        >
                                            <Text className="text-sm font-bold" style={{ color: renkler.birincilMetin }}>{sozluk.ortak.tekrarDeneyin}</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : izin.durum !== 'verildi' ? null : seciliTakvim && !listeGorunur ? (
                                    <View testID="takvim-secili-satir" className="flex-row items-center" style={{ minHeight: 44 }}>
                                        <View className="w-3 h-3 rounded-full mr-3" style={{ backgroundColor: seciliTakvim.color }} />
                                        <Text className="flex-1 text-base font-semibold" style={{ color: renkler.metin }} numberOfLines={1}>
                                            {seciliTakvim.title}
                                        </Text>
                                        <TouchableOpacity
                                            testID="takvim-degistir"
                                            onPress={() => setTakvimListesiAcik(true)}
                                            accessibilityRole="button"
                                            accessibilityLabel={`${ms.hangiTakvim} ${sozluk.gununAyeti.duvar.degistirin}`}
                                            className="flex-row items-center px-3 rounded-xl"
                                            style={{ minHeight: 44, backgroundColor: renkler.arkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                                        >
                                            <FontAwesome5 name="exchange-alt" size={12} color={renkler.birincil} style={{ marginRight: 6 }} />
                                            <Text className="text-sm font-semibold" style={{ color: renkler.birincil }}>{sozluk.gununAyeti.duvar.degistirin}</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : cihazTakvimleri.length === 0 ? (
                                    <View className="items-center py-5">
                                        <FontAwesome5 name="calendar-times" size={28} color={renkler.metinIkincil} />
                                        <Text className="text-sm text-center mt-2" style={{ color: renkler.metinIkincil }}>
                                            {ms.takvimYok}
                                        </Text>
                                        <Text className="text-xs text-center mt-1" style={{ color: renkler.metinIkincil }}>
                                            {Platform.OS === 'ios'
                                                ? ms.takvimYokIos
                                                : ms.takvimYokAndroid}
                                        </Text>
                                    </View>
                                ) : (
                                    cihazTakvimleri.map(takvim => {
                                        const secili = ayarlar.takvimId === takvim.id;
                                        return (
                                            <TouchableOpacity
                                                key={takvim.id}
                                                className="flex-row items-center py-2.5 px-3 rounded-xl mb-1"
                                                style={{
                                                    backgroundColor: secili ? `${renkler.birincil}15` : 'transparent',
                                                    borderWidth: 1,
                                                    borderColor: secili ? renkler.birincil : renkler.sinir,
                                                }}
                                                onPress={() => {
                                                    dispatch(takvimAyarlariniGuncelle({ takvimId: takvim.id, takvimAdi: takvim.title }));
                                                    setTakvimListesiAcik(false);
                                                }}
                                                activeOpacity={0.7}
                                                accessibilityRole="radio"
                                                accessibilityState={{ selected: secili, checked: secili }}
                                                accessibilityLabel={takvim.title}
                                            >
                                                <View className="w-3 h-3 rounded-full mr-3" style={{ backgroundColor: takvim.color }} />
                                                <Text
                                                    className="flex-1 text-sm"
                                                    style={{ color: secili ? renkler.birincil : renkler.metin, fontWeight: secili ? '600' : '400' }}
                                                >
                                                    {takvim.title}
                                                </Text>
                                                {secili && <FontAwesome5 name="check" size={12} color={renkler.birincil} />}
                                            </TouchableOpacity>
                                        );
                                    })
                                )}
                            </View>

                            {/* Vakit Ayarları */}
                            <View
                                className="rounded-2xl p-4 mb-4"
                                style={{ backgroundColor: renkler.kartArkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                            >
                                <BolumBasligi metin={ms.hangiVakitler} ikon="clock" />
                                {VAKIT_SIRASI.map((vakit, idx) => (
                                    <VakitSatiri
                                        key={vakit}
                                        gorununumAdi={VAKIT_GORUNTU_ADLARI[vakit]}
                                        ayar={ayarlar.vakitAyarlari[vakit]}
                                        aralik={bugunAraliklari[vakit]}
                                        onAc={() => setAktifVakitEditor(vakit)}
                                        onToggle={v => handleVakitAyarDegistir(vakit, { aktif: v })}
                                        sonMu={idx === VAKIT_SIRASI.length - 1}
                                    />
                                ))}
                            </View>

                            {/* Kaç Gün İlerisi */}
                            <View
                                className="rounded-2xl p-4 mb-4"
                                style={{ backgroundColor: renkler.kartArkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                            >
                                <BolumBasligi metin={ms.kacGun} ikon="calendar-week" />
                                <View className="flex-row gap-2 mb-2">
                                    {([7, 14, 30] as const).map(gun => {
                                        const secili = !ozelGunAktif && ayarlar.kaciGunIlerisi === gun;
                                        return (
                                            <TouchableOpacity
                                                key={gun}
                                                className="flex-1 py-2.5 rounded-xl items-center"
                                                style={{
                                                    backgroundColor: secili ? renkler.birincil : `${renkler.birincil}10`,
                                                    borderWidth: 1,
                                                    borderColor: secili ? renkler.birincil : renkler.sinir,
                                                }}
                                                onPress={() => { dispatch(takvimAyarlariniGuncelle({ kaciGunIlerisi: gun })); setOzelGunAktif(false); }}
                                                activeOpacity={0.7}
                                                accessibilityRole="radio"
                                                accessibilityState={{ selected: secili }}
                                            >
                                                <Text className="text-sm font-semibold" style={{ color: secili ? renkler.birincilMetin : renkler.metinIkincil }}>
                                                    {sayili(ms.gunSecenek, gun)}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                    <TouchableOpacity
                                        className="flex-1 py-2.5 rounded-xl items-center"
                                        style={{
                                            backgroundColor: ozelGunAktif ? renkler.birincil : `${renkler.birincil}10`,
                                            borderWidth: 1,
                                            borderColor: ozelGunAktif ? renkler.birincil : renkler.sinir,
                                        }}
                                        onPress={() => {
                                            if (!ozelGunAktif) {
                                                if ([7, 14, 30].includes(ayarlar.kaciGunIlerisi)) {
                                                    dispatch(takvimAyarlariniGuncelle({ kaciGunIlerisi: 60 }));
                                                }
                                            }
                                            setOzelGunAktif(true);
                                        }}
                                        activeOpacity={0.7}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: ozelGunAktif }}
                                    >
                                        <Text className="text-sm font-semibold" style={{ color: ozelGunAktif ? renkler.birincilMetin : renkler.metinIkincil }}>
                                            {ms.ozel}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                                {ozelGunAktif && (
                                    <View className="flex-row items-center justify-between mt-1">
                                        <Text className="text-sm" style={{ color: renkler.metin }}>{ms.gunSayisi}</Text>
                                        <SayisalSecici
                                            deger={ayarlar.kaciGunIlerisi}
                                            min={1}
                                            max={TAKVIM_AZAMI_GUN}
                                            adim={1}
                                            birim={ms.gunBirim}
                                            onChange={v => dispatch(takvimAyarlariniGuncelle({ kaciGunIlerisi: v }))}
                                            renk={renkler.birincil}
                                            aciklama={ms.kacGunIleri}
                                        />
                                    </View>
                                )}
                            </View>

                            {aktifVakitler.length === 0 && (
                                <View className="flex-row items-center mb-4 px-1">
                                    <FontAwesome5 name="calendar-minus" size={13} color={renkler.metinIkincil} style={{ marginRight: 8 }} />
                                    <Text className="flex-1 text-sm" style={{ color: renkler.metinIkincil }}>{ms.vakitSecmediniz}</Text>
                                </View>
                            )}

                            {/* Sonuç/hata bandı eylemin YANINDA (üstte kalsaydı en alttaki düğmeye basan görmezdi) */}
                            {bildirim && (
                                <BildirimBanneri
                                    mesaj={bildirim.mesaj}
                                    tip={bildirim.tip}
                                    onKapat={() => setBildirim(null)}
                                />
                            )}

                            {/* Takvime ekle düğmesi */}
                            <TouchableOpacity
                                testID="takvime-ekle-dugmesi"
                                accessibilityRole="button"
                                accessibilityLabel={sayili(ms.ekleyinEtiketi, ayarlar.kaciGunIlerisi)}
                                accessibilityState={{ disabled: olayOlusturuluyor, busy: olayOlusturuluyor }}
                                className="flex-row items-center justify-center p-4 rounded-2xl mb-2"
                                style={{ backgroundColor: olayOlusturuluyor ? `${renkler.birincil}80` : renkler.birincil }}
                                onPress={handleOlaylariOlustur}
                                disabled={olayOlusturuluyor}
                                activeOpacity={0.8}
                            >
                                {olayOlusturuluyor ? (
                                    <ActivityIndicator color={renkler.birincilMetin} />
                                ) : (
                                    <>
                                        <FontAwesome5 name="calendar-plus" size={16} color={renkler.birincilMetin} solid style={{ marginRight: 8 }} />
                                        <Text className="text-base font-semibold" style={{ color: renkler.birincilMetin }}>
                                            {sayili(ms.ekleyin, ayarlar.kaciGunIlerisi)}
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            {olusturButonuMesaji && (
                                <View className="flex-row items-center justify-center mb-2 gap-1.5">
                                    <FontAwesome5 name="info-circle" size={12} color={renkler.metinIkincil} />
                                    <Text className="text-sm" style={{ color: renkler.metinIkincil }}>
                                        {olusturButonuMesaji}
                                    </Text>
                                </View>
                            )}

                            <Text className="text-xs text-center mb-4 px-4" style={{ color: renkler.metinIkincil }}>
                                {ms.bilgi}
                            </Text>

                            {/* Silme — ikincil düğme, tehlike metni */}
                            <TouchableOpacity
                                className="flex-row items-center justify-center p-3.5 rounded-2xl mb-3 self-center px-6"
                                style={{ minHeight: 44, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}
                                onPress={async () => { await butonTiklandiFeedback(); setTemizleModaliGorunur(true); }}
                                disabled={olayOlusturuluyor}
                                activeOpacity={0.8}
                                accessibilityRole="button"
                                accessibilityLabel={ms.silin}
                            >
                                <FontAwesome5 name="broom" size={13} color={renkler.durum.tehlike} style={{ marginRight: 8 }} />
                                <Text className="text-sm font-semibold" style={{ color: renkler.durum.tehlike }}>
                                    {ms.silin}
                                </Text>
                            </TouchableOpacity>
                        </>
                    )}

                    <View className="h-10" />
                </Animated.View>
            </ScrollView>

            {/* Vakit Editör Modalı */}
            <VakitEditorModali
                gorunur={aktifVakitEditor !== null}
                onKapat={() => setAktifVakitEditor(null)}
                vakitAdi={aktifVakitEditor}
                ayar={aktifVakitEditor ? ayarlar.vakitAyarlari[aktifVakitEditor] : null}
                onChange={yeni => { if (aktifVakitEditor) handleVakitAyarDegistir(aktifVakitEditor, yeni); }}
                bugunVakitler={bugunVakitler}
                bugunCikisVakitleri={bugunCikisVakitleri}
            />

            {/* Temizle Modalı */}
            <TemizleModali
                gorunur={temizleModaliGorunur}
                onKapat={() => setTemizleModaliGorunur(false)}
                secilenTakvimId={ayarlar.takvimId}
                secilenTakvimAdi={ayarlar.takvimAdi}
                cihazTakvimleri={cihazTakvimleri}
                onSilindi={etkinliklerSilindi}
            />

            {/* İzin açıklaması (rıza) — kabulde sistem diyaloğu modal kapandıktan SONRA açılır */}
            <RizaModali
                gorunur={rizaAcik}
                ikon="calendar-alt"
                baslik={ms.rizaBaslik}
                maddeler={[
                    { ikon: 'calendar-plus', metin: ms.rizaMaddeler.ekler },
                    { ikon: 'shield-alt', metin: ms.rizaMaddeler.siler },
                    { ikon: 'mobile-alt', metin: ms.rizaMaddeler.cihaz },
                ]}
                onaylaEtiketi={sozluk.ortak.devamEdin}
                vazgecEtiketi={ms.simdiDegil}
                onOnayla={() => void rizaOnayla()}
                onVazgec={() => setRizaAcik(false)}
                onKapandi={izin.modalKapandi}
                testID="takvim-riza-modali"
            />

            {/* Oluşturma Başarı Modalı */}
            <Modal
                visible={olusturmaSonucu !== null}
                animationType="slide"
                transparent
                statusBarTranslucent
                onRequestClose={() => setOlusturmaSonucu(null)}
            >
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                    <TouchableWithoutFeedback onPress={() => setOlusturmaSonucu(null)}>
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                    </TouchableWithoutFeedback>
                    <View
                        style={{
                            backgroundColor: renkler.kartArkaplan,
                            borderTopLeftRadius: 24,
                            borderTopRightRadius: 24,
                            paddingBottom: 32,
                        }}
                    >
                        <View className="items-center pt-3 pb-1">
                            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: renkler.sinir }} />
                        </View>
                        {olusturmaSonucu && (
                            <BasariIcerigi
                                tip="olusturma"
                                baslik={ms.eklendi}
                                altBaslik={olusturmaSonucu.sayi > 0 ? ms.vakitlerinizTakvimde : ms.eklenecekYok}
                                sayi={olusturmaSonucu.sayi}
                                satirlar={[
                                    { ikon: 'calendar-check', etiket: ms.olusturulan, deger: sayili(ms.etkinlikSayisi, olusturmaSonucu.sayi) },
                                    { ikon: 'bookmark', etiket: ms.takvim, deger: ayarlar.takvimAdi ?? '—' },
                                    { ikon: 'clock', etiket: ms.sureEtiketi, deger: sayili(ms.gunSecenek, ayarlar.kaciGunIlerisi) },
                                    {
                                        ikon: 'list-ul',
                                        etiket: ms.vakitler,
                                        deger: aktifVakitler.length === VAKIT_SIRASI.length
                                            ? ms.tumVakitler
                                            : aktifVakitler.map(v => VAKIT_GORUNTU_ADLARI[v]).join(', ') || '—',
                                    },
                                ]}
                                onTakvimiAc={() => { takvimUygulamasiniAc(); }}
                                onKapat={() => setOlusturmaSonucu(null)}
                            />
                        )}
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};
