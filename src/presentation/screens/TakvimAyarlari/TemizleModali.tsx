/**
 * TakvimAyarlari — Etkinlik temizleme modalı (4 aşamalı: kriter/taranıyor/onay/tamamlandı).
 * (Ana ekran dosyasından ayrıldı.)
 */
import * as React from 'react';
import { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    Modal,
    ScrollView,
    FlatList,
    ActivityIndicator,
    StyleSheet,
    Dimensions,
} from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { YonluIkon } from '../../components/common/YonluIkon';
import { useRenkler } from '../../../core/theme';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { TakvimServisi } from '../../../domain/services/TakvimServisi';
import { Logger } from '../../../core/utils/Logger';
import type { TakvimVakitAdi } from '../../store/takvimSlice';
import { VAKIT_SIRASI, VAKIT_GORUNTU_ADLARI, vakitEtkinlikBasligi, vakitTemizleBasliklari, saatFormatla } from './sabitler';
import { bicim, metin, sayili } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { OzetSatir, takvimUygulamasiniAc, BasariIcerigi } from './bilesenler';
import { SayisalSecici } from '../../components/common/SayisalSecici';

const { height: EKRAN_YUKSEKLIGI } = Dimensions.get('window');

type TemizleAdim = 'kriter' | 'taraniyor' | 'onay' | 'tamamlandi';
type TakvimModTipi = 'secili' | 'tumu';

interface BulunanEtkinlik {
    id: string;
    title: string;
    startDate: Date;
    takvimId: string;
}

interface TemizleModaliProps {
    gorunur: boolean;
    onKapat: () => void;
    secilenTakvimId: string | null;
    secilenTakvimAdi: string | null;
    cihazTakvimleri: Array<{ id: string; title: string; color: string }>;
    /** Silme başarılı olunca (bekleyen değişiklik özetini temizlemek için). */
    onSilindi?: () => void;
}

const ARALIK_PRESETLER: { gun: number; anahtar: 'hafta' | 'ay' | 'ucAy' }[] = [
    { gun: 7, anahtar: 'hafta' },
    { gun: 30, anahtar: 'ay' },
    { gun: 90, anahtar: 'ucAy' },
];

export const TemizleModali: React.FC<TemizleModaliProps> = ({
    gorunur, onKapat,
    secilenTakvimId, secilenTakvimAdi, cihazTakvimleri, onSilindi,
}) => {
    const renkler = useRenkler();
    const mt = useMetin().takvim.temizle;
    /** Silme akışının üç adımı (tarama ikinci adımın parçası). */
    const ADIM_ADLARI = mt.adimlar;

    const [adim, setAdim] = useState<TemizleAdim>('kriter');
    const [takvimMod, setTakvimMod] = useState<TakvimModTipi>('secili');
    const [aralikGun, setAralikGun] = useState<number>(30);
    const [ozelAralikAktif, setOzelAralikAktif] = useState(false);
    const [secilenVakitler, setSecilenVakitler] = useState<Set<TakvimVakitAdi>>(
        new Set<TakvimVakitAdi>(VAKIT_SIRASI)
    );
    const [bulunanEtkinlikler, setBulunanEtkinlikler] = useState<BulunanEtkinlik[]>([]);
    const [siliniyor, setSiliniyor] = useState(false);
    const [silinenSayi, setSilinenSayi] = useState(0);
    const [hata, setHata] = useState<string | null>(null);

    useEffect(() => {
        if (!gorunur) {
            setHata(null);
            setAdim('kriter');
            setTakvimMod('secili');
            setAralikGun(30);
            setOzelAralikAktif(false);
            setSecilenVakitler(new Set<TakvimVakitAdi>(VAKIT_SIRASI));
            setBulunanEtkinlikler([]);
            setSiliniyor(false);
            setSilinenSayi(0);
        }
    }, [gorunur]);

    const toggleVakit = (vakit: TakvimVakitAdi) => {
        setSecilenVakitler(prev => {
            const yeni = new Set(prev);
            if (yeni.has(vakit)) {
                if (yeni.size > 1) yeni.delete(vakit);
            } else {
                yeni.add(vakit);
            }
            return yeni;
        });
    };

    const tumunuSec = () => {
        if (secilenVakitler.size === VAKIT_SIRASI.length) {
            setSecilenVakitler(new Set([VAKIT_SIRASI[0]]));
        } else {
            setSecilenVakitler(new Set<TakvimVakitAdi>(VAKIT_SIRASI));
        }
    };

    const handleTara = async () => {
        const takvimIds = takvimMod === 'secili'
            ? (secilenTakvimId ? [secilenTakvimId] : [])
            : cihazTakvimleri.map(t => t.id);

        if (takvimIds.length === 0) return;

        setAdim('taraniyor');

        try {
            const baslangic = new Date();
            baslangic.setHours(0, 0, 0, 0);
            const bitis = new Date(baslangic);
            bitis.setDate(bitis.getDate() + aralikGun);

            const tumVakitlerSecili = secilenVakitler.size === VAKIT_SIRASI.length;
            const vakitBasliklari = tumVakitlerSecili
                ? undefined
                : Array.from(secilenVakitler).flatMap(v => vakitTemizleBasliklari(v));

            const etkinlikler = await TakvimServisi.getInstance().etkinlikleriGetir(
                takvimIds, baslangic, bitis, vakitBasliklari
            );

            setBulunanEtkinlikler(etkinlikler);
            setHata(null);
            setAdim('onay');
        } catch (error) {
            Logger.error('TakvimAyarlari', 'Etkinlikler getirilemedi', error);
            // Hata YUTULMAZ: kriter adımına dönülür ve sebep yazılır.
            setHata(metin().takvim.temizle.okunamadi);
            setAdim('kriter');
        }
    };

    const handleSil = async () => {
        setHata(null);
        setSiliniyor(true);
        try {
            const ids = bulunanEtkinlikler.map(e => e.id);
            const silinemeyen = await TakvimServisi.getInstance().etkinlikleriSil(ids);
            setSiliniyor(false);
            if (silinemeyen.length > 0) {
                // Listede yalnız kalanlar durur; aynı düğme yeniden dener.
                setBulunanEtkinlikler(bulunanEtkinlikler.filter(e => silinemeyen.includes(e.id)));
                setHata(metin().takvim.temizle.silinemedi);
                return;
            }
            setSilinenSayi(ids.length);
            setAdim('tamamlandi');
            onSilindi?.();
        } catch (error) {
            Logger.error('TakvimAyarlari', 'Etkinlikler silinemedi', error);
            setSiliniyor(false);
            setHata(metin().takvim.temizle.silinemedi);
        }
    };

    const handleTakvimiAc = async () => {
        await takvimUygulamasiniAc();
    };

    const temizlemeOzetSatirlari: OzetSatir[] = [
        { ikon: 'trash-alt', etiket: mt.silinen, deger: sayili(mt.silinenDeger, silinenSayi) },
        {
            ikon: takvimMod === 'tumu' ? 'layer-group' : 'bookmark',
            etiket: mt.takvim,
            deger: takvimMod === 'tumu' ? mt.tumTakvimler : (secilenTakvimAdi ?? mt.seciliTakvim),
        },
        { ikon: 'clock', etiket: mt.aralikEtiketi, deger: sayili(mt.gunDeger, aralikGun) },
        {
            ikon: 'list-ul',
            etiket: mt.vakitler,
            deger: secilenVakitler.size === VAKIT_SIRASI.length
                ? mt.tumVakitler
                : Array.from(secilenVakitler).map(v => VAKIT_GORUNTU_ADLARI[v]).join(', '),
        },
    ];

    const takvimRengi = (tid: string) =>
        cihazTakvimleri.find(t => t.id === tid)?.color ?? '#007AFF';

    const renderEtkinlik = ({ item }: { item: BulunanEtkinlik }) => (
        <View className="flex-row items-center py-2.5 px-1" style={{ borderBottomWidth: 1, borderBottomColor: renkler.sinir }}>
            <View
                className="w-2.5 h-2.5 rounded-full mr-3"
                style={{ backgroundColor: takvimRengi(item.takvimId) }}
            />
            <Text className="text-sm mr-2 font-medium tabular-nums" style={{ color: renkler.metinIkincil, minWidth: 44 }}>
                {`${item.startDate.getDate().toString().padStart(2,'0')}.${(item.startDate.getMonth()+1).toString().padStart(2,'0')}`}
            </Text>
            <Text className="flex-1 text-sm" style={{ color: renkler.metin }}>
                {item.title}
            </Text>
            <Text className="text-xs tabular-nums" style={{ color: renkler.metinIkincil }}>
                {saatFormatla(item.startDate)}
            </Text>
        </View>
    );

    const adimNo = adim === 'kriter' ? 1 : adim === 'tamamlandi' ? 3 : 2;

    const taraButonuAktif = takvimMod === 'secili' ? !!secilenTakvimId : cihazTakvimleri.length > 0;

    // Android donanim geri tusu + backdrop dokunusu: adima gore akilli davranis
    const handleGeriIstegi = useCallback(() => {
        if (siliniyor) return;
        if (adim === 'onay') setAdim('kriter');
        else if (adim === 'taraniyor') { /* tarama suruyor, yok say */ }
        else onKapat();
    }, [siliniyor, adim, onKapat]);

    // New Architecture'da Modal onRequestClose guvenilir degil → BackHandler ile garanti
    useDonanimGeriTusu(gorunur, handleGeriIstegi);

    return (
        <Modal visible={gorunur} animationType="slide" transparent statusBarTranslucent onRequestClose={handleGeriIstegi}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                {/* Backdrop — absolute sibling: FlatList/ScrollView gesture'larini engellemez */}
                <TouchableWithoutFeedback onPress={adim === 'kriter' ? onKapat : undefined}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                </TouchableWithoutFeedback>

                <View
                    style={{
                        backgroundColor: renkler.kartArkaplan,
                        borderTopLeftRadius: 24,
                        borderTopRightRadius: 24,
                        height: EKRAN_YUKSEKLIGI * 0.87,
                        paddingBottom: 32,
                    }}
                >
                            {/* Handle */}
                            <View className="items-center pt-3 pb-2">
                                <View
                                    style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: renkler.sinir }}
                                />
                            </View>

                            {/* Aşama göstergesi: kaç adım kaldığı görünür (tarama ikinci adımın parçası) */}
                            <View
                                testID="temizle-adim-gostergesi"
                                accessible
                                accessibilityLabel={bicim(mt.adimEtiketi, { no: adimNo, ad: ADIM_ADLARI[adimNo - 1] })}
                                className="flex-row items-center justify-center mb-3"
                            >
                                {ADIM_ADLARI.map((ad, i) => (
                                    <View key={ad} className="flex-row items-center">
                                        <View
                                            style={{
                                                width: i + 1 === adimNo ? 22 : 8,
                                                height: 8,
                                                borderRadius: 4,
                                                backgroundColor: i + 1 <= adimNo ? renkler.hata : renkler.sinir,
                                                marginHorizontal: 3,
                                            }}
                                        />
                                    </View>
                                ))}
                                <Text className="text-xs ml-2" style={{ color: renkler.metinIkincil }}>
                                    {bicim(mt.adimMetni, { no: adimNo, ad: ADIM_ADLARI[adimNo - 1] })}
                                </Text>
                            </View>
                            {hata && (
                                <View className="flex-row items-center mx-5 mb-3 p-3" style={{ borderRadius: 12, borderLeftWidth: 3, borderLeftColor: renkler.hata, backgroundColor: renkler.arkaplan }}>
                                    <FontAwesome5 name="exclamation-circle" size={13} color={renkler.hata} style={{ marginRight: 8 }} />
                                    <Text className="flex-1 text-sm" style={{ color: renkler.metin }}>{hata}</Text>
                                </View>
                            )}

                            {/* ── Aşama 1: Kriter Seçimi ── */}
                            {adim === 'kriter' && (
                                <ScrollView
                                    showsVerticalScrollIndicator={false}
                                    contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }}
                                >
                                    {/* Başlık */}
                                    <View className="flex-row items-center mb-4">
                                        <View
                                            className="w-10 h-10 rounded-xl items-center justify-center mr-3"
                                            style={{ backgroundColor: `${renkler.hata}15` }}
                                        >
                                            <FontAwesome5 name="broom" size={16} color={renkler.hata} />
                                        </View>
                                        <View className="flex-1">
                                            <Text className="text-base font-bold" style={{ color: renkler.metin }}>
                                                {mt.baslik}
                                            </Text>
                                            <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                                                {mt.altBaslik}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Takvim Seçimi */}
                                    <Text className="text-xs font-bold tracking-wider mb-2" style={{ color: renkler.metinIkincil }}>
                                        {mt.hangiTakvim}
                                    </Text>
                                    <View
                                        className="rounded-2xl overflow-hidden mb-4"
                                        style={{ borderWidth: 1, borderColor: renkler.sinir }}
                                    >
                                        {[
                                            {
                                                mod: 'secili' as TakvimModTipi,
                                                baslik: secilenTakvimAdi ?? mt.seciliTakvimBaslik,
                                                aciklama: secilenTakvimAdi ? mt.sadeceBu : mt.onceSecin,
                                                ikon: 'bookmark',
                                                disabled: !secilenTakvimId,
                                            },
                                            {
                                                mod: 'tumu' as TakvimModTipi,
                                                baslik: mt.tumTakvimlerBaslik,
                                                aciklama: sayili(mt.takvimdeAra, cihazTakvimleri.length),
                                                ikon: 'layer-group',
                                                disabled: false,
                                            },
                                        ].map(({ mod, baslik, aciklama, ikon, disabled }) => {
                                            const secili = takvimMod === mod;
                                            return (
                                                <TouchableOpacity
                                                    key={mod}
                                                    className="flex-row items-center p-3.5"
                                                    style={{
                                                        backgroundColor: secili ? `${renkler.birincil}10` : 'transparent',
                                                        opacity: disabled ? 0.4 : 1,
                                                        borderBottomWidth: mod === 'secili' ? 1 : 0,
                                                        borderBottomColor: renkler.sinir,
                                                    }}
                                                    onPress={() => !disabled && setTakvimMod(mod)}
                                                    disabled={disabled}
                                                    activeOpacity={0.7}
                                                >
                                                    <View
                                                        className="w-8 h-8 rounded-lg items-center justify-center mr-3"
                                                        style={{ backgroundColor: secili ? `${renkler.birincil}20` : renkler.arkaplan }}
                                                    >
                                                        <FontAwesome5 name={ikon} size={14} color={secili ? renkler.birincil : renkler.metinIkincil} />
                                                    </View>
                                                    <View className="flex-1">
                                                        <Text className="text-sm font-semibold" style={{ color: secili ? renkler.birincil : renkler.metin }}>
                                                            {baslik}
                                                        </Text>
                                                        <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                                                            {aciklama}
                                                        </Text>
                                                    </View>
                                                    <View
                                                        className="w-5 h-5 rounded-full items-center justify-center"
                                                        style={{ borderWidth: 2, borderColor: secili ? renkler.birincil : renkler.sinir, backgroundColor: secili ? renkler.birincil : 'transparent' }}
                                                    >
                                                        {secili && <FontAwesome5 name="check" size={9} color={renkler.birincilMetin} />}
                                                    </View>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>

                                    {/* Zaman Aralığı */}
                                    <Text className="text-xs font-bold tracking-wider mb-2" style={{ color: renkler.metinIkincil }}>
                                        {mt.zamanAraligi}
                                    </Text>
                                    <View className="flex-row gap-2 mb-2">
                                        {ARALIK_PRESETLER.map(({ gun, anahtar }) => {
                                            const { etiket, aciklama } = mt.aralik[anahtar];
                                            const secili = !ozelAralikAktif && aralikGun === gun;
                                            return (
                                                <TouchableOpacity
                                                    key={gun}
                                                    className="flex-1 py-3 rounded-2xl items-center"
                                                    style={{
                                                        backgroundColor: secili ? renkler.birincil : renkler.arkaplan,
                                                        borderWidth: 1,
                                                        borderColor: secili ? renkler.birincil : renkler.sinir,
                                                    }}
                                                    onPress={() => { setAralikGun(gun); setOzelAralikAktif(false); }}
                                                    activeOpacity={0.7}
                                                >
                                                    <Text className="text-sm font-bold" style={{ color: secili ? renkler.birincilMetin : renkler.metin }}>
                                                        {etiket}
                                                    </Text>
                                                    <Text className="text-xs mt-0.5" style={{ color: secili ? `${renkler.birincilMetin}C0` : renkler.metinIkincil }}>
                                                        {aciklama}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                        <TouchableOpacity
                                            className="flex-1 py-3 rounded-2xl items-center"
                                            style={{
                                                backgroundColor: ozelAralikAktif ? renkler.birincil : renkler.arkaplan,
                                                borderWidth: 1,
                                                borderColor: ozelAralikAktif ? renkler.birincil : renkler.sinir,
                                            }}
                                            onPress={() => {
                                                if (!ozelAralikAktif) {
                                                    const presetler = ARALIK_PRESETLER.map(p => p.gun);
                                                    if (presetler.includes(aralikGun)) setAralikGun(60);
                                                }
                                                setOzelAralikAktif(true);
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text className="text-sm font-bold" style={{ color: ozelAralikAktif ? renkler.birincilMetin : renkler.metin }}>
                                                {mt.ozel}
                                            </Text>
                                            <Text className="text-xs mt-0.5" style={{ color: ozelAralikAktif ? `${renkler.birincilMetin}C0` : renkler.metinIkincil }}>
                                                {mt.gunGirin}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                    {ozelAralikAktif && (
                                        <View className="flex-row items-center justify-between mt-1 mb-2">
                                            <Text className="text-sm" style={{ color: renkler.metin }}>{mt.gunSayisi}</Text>
                                            <SayisalSecici
                                                deger={aralikGun}
                                                min={1}
                                                max={365}
                                                adim={1}
                                                birim={mt.gunBirim}
                                                onChange={setAralikGun}
                                                renk={renkler.birincil}
                                                aciklama={mt.gunAraligi}
                                            />
                                        </View>
                                    )}
                                    <View className="mb-1" />

                                    {/* Vakitler */}
                                    <View className="flex-row items-center justify-between mb-2">
                                        <Text className="text-xs font-bold tracking-wider" style={{ color: renkler.metinIkincil }}>
                                            {mt.vakitlerBuyuk}
                                        </Text>
                                        <TouchableOpacity onPress={tumunuSec}>
                                            <Text className="text-xs font-semibold" style={{ color: renkler.birincil }}>
                                                {secilenVakitler.size === VAKIT_SIRASI.length ? mt.secimiKaldir : mt.tumunuSec}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                    <View
                                        className="rounded-2xl overflow-hidden mb-5"
                                        style={{ borderWidth: 1, borderColor: renkler.sinir }}
                                    >
                                        {VAKIT_SIRASI.map((vakit, idx) => {
                                            const secili = secilenVakitler.has(vakit);
                                            return (
                                                <TouchableOpacity
                                                    key={vakit}
                                                    className="flex-row items-center px-4 py-3"
                                                    style={{
                                                        backgroundColor: secili ? `${renkler.birincil}08` : 'transparent',
                                                        borderBottomWidth: idx < VAKIT_SIRASI.length - 1 ? 1 : 0,
                                                        borderBottomColor: renkler.sinir,
                                                    }}
                                                    onPress={() => toggleVakit(vakit)}
                                                    activeOpacity={0.7}
                                                >
                                                    <View
                                                        className="w-5 h-5 rounded items-center justify-center mr-3"
                                                        style={{
                                                            backgroundColor: secili ? renkler.birincil : 'transparent',
                                                            borderWidth: 2,
                                                            borderColor: secili ? renkler.birincil : renkler.sinir,
                                                        }}
                                                    >
                                                        {secili && <FontAwesome5 name="check" size={10} color={renkler.birincilMetin} />}
                                                    </View>
                                                    <Text className="text-sm" style={{ color: renkler.metin, fontWeight: secili ? '600' : '400' }}>
                                                        {vakitEtkinlikBasligi(vakit)}
                                                    </Text>
                                                    <Text className="ml-auto text-xs" style={{ color: renkler.metinIkincil }}>
                                                        {vakitEtkinlikBasligi(vakit)}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>

                                    {/* Tara Butonu */}
                                    <TouchableOpacity
                                        className="flex-row items-center justify-center p-4 rounded-2xl"
                                        style={{
                                            backgroundColor: taraButonuAktif ? renkler.hata : renkler.sinir,
                                        }}
                                        onPress={handleTara}
                                        disabled={!taraButonuAktif}
                                        activeOpacity={0.8}
                                    >
                                        <FontAwesome5 name="search" size={14} color={renkler.birincilMetin} style={{ marginRight: 8 }} />
                                        <Text className="text-base font-semibold" style={{ color: renkler.birincilMetin }}>
                                            {mt.tara}
                                        </Text>
                                    </TouchableOpacity>

                                    {!taraButonuAktif && (
                                        <Text className="text-xs text-center mt-2" style={{ color: renkler.metinIkincil }}>
                                            {mt.takvimSecin}
                                        </Text>
                                    )}
                                </ScrollView>
                            )}

                            {/* ── Aşama: Taranıyor ── */}
                            {adim === 'taraniyor' && (
                                <View className="items-center justify-center py-16">
                                    <ActivityIndicator size="large" color={renkler.hata} />
                                    <Text className="text-sm mt-4" style={{ color: renkler.metinIkincil }}>
                                        {mt.taraniyor}
                                    </Text>
                                </View>
                            )}

                            {/* ── Aşama 2: Onay ── */}
                            {adim === 'onay' && (
                                <View style={{ flex: 1, minHeight: 0 }}>
                                    {/* Özet */}
                                    <View className="px-5 pb-3">
                                        <View className="flex-row items-center mb-1">
                                            <Text className="text-base font-bold" style={{ color: renkler.metin }}>
                                                {mt.silinecekler}
                                            </Text>
                                            <View
                                                className="ml-2 px-2 py-0.5 rounded-full"
                                                style={{ backgroundColor: bulunanEtkinlikler.length > 0 ? `${renkler.hata}20` : `${renkler.birincil}20` }}
                                            >
                                                <Text className="text-xs font-bold" style={{ color: bulunanEtkinlikler.length > 0 ? renkler.hata : renkler.birincil }}>
                                                    {bulunanEtkinlikler.length}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text className="text-xs leading-4" style={{ color: renkler.metinIkincil }}>
                                            {takvimMod === 'tumu' ? mt.tumTakvimler : (secilenTakvimAdi ?? mt.seciliTakvim)}
                                            {'  ·  '}{sayili(mt.ozetGun, aralikGun)}
                                            {'  ·  '}{secilenVakitler.size === VAKIT_SIRASI.length ? mt.tumVakitler : Array.from(secilenVakitler).map(v => VAKIT_GORUNTU_ADLARI[v]).join(', ')}
                                        </Text>
                                    </View>

                                    {bulunanEtkinlikler.length === 0 ? (
                                        <View className="flex-1 items-center justify-center py-10 px-5">
                                            <FontAwesome5 name="calendar-check" size={40} color={renkler.metinIkincil} />
                                            <Text className="text-sm font-semibold mt-3 text-center" style={{ color: renkler.metin }}>
                                                {mt.bulunamadi}
                                            </Text>
                                            <Text className="text-xs text-center mt-1.5 leading-5" style={{ color: renkler.metinIkincil }}>
                                                {mt.bulunamadiAciklama}
                                            </Text>
                                        </View>
                                    ) : (
                                        <FlatList
                                            data={bulunanEtkinlikler}
                                            keyExtractor={item => item.id}
                                            renderItem={renderEtkinlik}
                                            style={{ flex: 1 }}
                                            contentContainerStyle={{ paddingHorizontal: 20 }}
                                            showsVerticalScrollIndicator={false}
                                        />
                                    )}

                                    {/* Alt Butonlar */}
                                    <View className="flex-row gap-3 px-5 pt-3" style={{ borderTopWidth: 1, borderTopColor: renkler.sinir }}>
                                        <TouchableOpacity
                                            className="flex-1 flex-row items-center justify-center py-3.5 rounded-2xl"
                                            style={{ backgroundColor: renkler.arkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                                            onPress={() => setAdim('kriter')}
                                            disabled={siliniyor}
                                            activeOpacity={0.7}
                                        >
                                            <YonluIkon name="arrow-left" size={13} color={renkler.metinIkincil} style={{ marginRight: 6 }} />
                                            <Text className="text-sm font-semibold" style={{ color: renkler.metinIkincil }}>
                                                {mt.geri}
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            className="flex-[2] flex-row items-center justify-center py-3.5 rounded-2xl"
                                            style={{
                                                backgroundColor: bulunanEtkinlikler.length > 0 ? renkler.hata : renkler.sinir,
                                            }}
                                            onPress={handleSil}
                                            disabled={siliniyor || bulunanEtkinlikler.length === 0}
                                            activeOpacity={0.8}
                                        >
                                            {siliniyor ? (
                                                <ActivityIndicator size="small" color={renkler.birincilMetin} />
                                            ) : (
                                                <>
                                                    <FontAwesome5 name="trash-alt" size={14} color={renkler.birincilMetin} style={{ marginRight: 8 }} />
                                                    <Text className="text-base font-semibold" style={{ color: renkler.birincilMetin }}>
                                                        {bulunanEtkinlikler.length > 0
                                                            ? sayili(mt.sil, bulunanEtkinlikler.length)
                                                            : mt.silinecekYok}
                                                    </Text>
                                                </>
                                            )}
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}

                            {/* ── Aşama: Tamamlandı (başarı) ── */}
                            {adim === 'tamamlandi' && (
                                <ScrollView
                                    showsVerticalScrollIndicator={false}
                                    contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
                                >
                                    <BasariIcerigi
                                        tip="temizleme"
                                        baslik={mt.temizlendi}
                                        altBaslik={silinenSayi > 0 ? mt.silindi : mt.kalmadi}
                                        satirlar={temizlemeOzetSatirlari}
                                        onTakvimiAc={handleTakvimiAc}
                                        onKapat={onKapat}
                                    />
                                </ScrollView>
                            )}
                </View>
            </View>
        </Modal>
    );
};
