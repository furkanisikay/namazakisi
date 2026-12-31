/**
 * Oruç günleri ve sahura kaldırma (issue #426) — Hatırlatmalar > "Oruç ve sahur" sayfası.
 *
 * Cuma deseni (`CumaHatirlatmaBolumu`): birleşik hatırlatma modülü, taslak + debounce'lu yazma,
 * bildirim sınırı denetimi. Fark: günler kullanıcının (Ramazan, her hafta, takvimden seçilen) ve
 * pencere imsağa kadardır. Gün kuralları saf çekirdekte (`core/oruc`).
 */
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useNavigation } from '@react-navigation/native';
import { Coordinates } from 'adhan';
import { useRenkler } from '../../../core/theme';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { orucAyariniGuncelle } from '../../store/orucSlice';
import { Anahtar } from '../common/Anahtar';
import { HatirlatmaModulu, ekAdimIslemleri } from '../hatirlatma/HatirlatmaModulu';
import { ekHatirlatmaPencereTanimi } from '../hatirlatma/pencereTanimi';
import type { AdimRizasi } from '../hatirlatma/AdimDetayModal';
import { useGenelRiza } from '../../hooks/useGenelRiza';
import { usePlatformYetenekleri } from '../../hooks/usePlatformYetenekleri';
import { useTurkceTtsDestegi } from '../../hooks/useTurkceTtsDestegi';
import { useBildirimButcesi } from '../../hooks/useBildirimButcesi';
import { useButceRehberi } from '../../hooks/useButceRehberi';
import {
    ORUC_ADIM_KISITLARI,
    ORUC_ESIK_ADIM_DK,
    ORUC_ESIK_MAX_DK,
    ORUC_ESIK_MIN_DK,
    ORUC_TEKRAR_MAX_DK,
    ORUC_TEKRAR_MIN_DK,
    ORUC_VARSAYILAN_TEKRAR_DK,
    orucAyarlariniBirlestir,
    type HaftaGunuNo,
    type OrucAyarlari,
    type OrucGunleri,
} from '../../../core/oruc/orucAyarlari';
import { siradakiOrucGunleri, siradakiRamazan } from '../../../core/oruc/orucGunleri';
import { orucGunuDokun, orucGunuEkleniyorMu, orucTakvimHucreleri } from '../../../core/oruc/orucTakvimi';
import { orucAnonsMetni, orucBildirimMetni } from '../../../core/oruc/orucMetinleri';
import { adimYukuArtiyorMu } from '../../../core/hatirlatma/adimDizisi';
import { aktifPrayerTimes } from '../../../core/vakit/aktifHesap';
import { ISOTarihiDateNesnesiNeCevir, tarihiISOFormatinaCevir } from '../../../core/utils/TarihYardimcisi';
import { bicim, metin, sayili } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { OrucTakvimi } from './OrucTakvimi';
import { AyarCapasi } from '../ayar/AyarCapasi';
import type { CapaId } from '../../../core/ayarlar/capalar';
import { useRamazanSayaclari } from '../../hooks/useRamazanSayaclari';

export const ORUC_YAZMA_GECIKMESI_MS = 1200;

type AyarNavigasyonu = { navigate: (ekran: string) => void };

/** Rehberin önerileri muhafızı değiştirir; bu bölüm yalnız orucu yazar (cuma gerekçesi). */
const oneriUygulanmaz = (): boolean => false;

const ORUC_ISLEMLERI = ekAdimIslemleri<OrucAyarlari>(ORUC_ADIM_KISITLARI);

/** Haftalık çipler pazartesiyle başlar (`Date.getDay()` numaralarıyla). */
const HAFTA_SIRASI: readonly HaftaGunuNo[] = [1, 2, 3, 4, 5, 6, 0];

const iki = (n: number) => String(n).padStart(2, '0');
const saatMetni = (t: Date) => `${iki(t.getHours())}:${iki(t.getMinutes())}`;

const kisaTarih = (iso: string): string => {
    const t = metin().tarih;
    return `${Number(iso.slice(8, 10))} ${t.aylarKisa[Number(iso.slice(5, 7)) - 1]}`;
};

const gecerliKoordinat = (k: { lat: number; lng: number } | null | undefined) =>
    k && !(k.lat === 0 && k.lng === 0) ? k : null;

export const OrucBolumu: React.FC = () => {
    const renkler = useRenkler();
    const sozluk = useMetin();
    const m = sozluk.oruc;
    const mr = sozluk.muhafizAyar.ramazan;
    const sayaclar = useRamazanSayaclari();
    const mh = sozluk.hatirlatma;
    const dispatch = useAppDispatch();
    const kayitli = useAppSelector((s) => s.oruc.ayarlar);
    const koordinat = gecerliKoordinat(useAppSelector((s) => s.konum?.koordinatlar));
    const yetenekler = usePlatformYetenekleri();
    const ttsDestekli = useTurkceTtsDestegi();
    const genelRiza = useGenelRiza();
    const bugun = tarihiISOFormatinaCevir(new Date());

    // ── Taslak + debounce'lu yazma (cuma deseni) ──
    const [taslak, setTaslak] = useState<OrucAyarlari | null>(null);
    const bekleyenRef = useRef<Partial<OrucAyarlari> | null>(null);
    const zamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const ayarlar = taslak ?? kayitli;

    const hemenYaz = useCallback(() => {
        if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
        zamanlayiciRef.current = null;
        const bekleyen = bekleyenRef.current;
        bekleyenRef.current = null;
        if (bekleyen) dispatch(orucAyariniGuncelle(bekleyen));
    }, [dispatch]);

    const yaz = useCallback(
        (degisiklik: Partial<OrucAyarlari>, hemen = false) => {
            setTaslak((onceki) => orucAyarlariniBirlestir(onceki ?? kayitli, degisiklik));
            bekleyenRef.current = { ...(bekleyenRef.current ?? {}), ...degisiklik };
            if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
            if (hemen) {
                hemenYaz();
                return;
            }
            zamanlayiciRef.current = setTimeout(hemenYaz, ORUC_YAZMA_GECIKMESI_MS);
        },
        [kayitli, hemenYaz]
    );

    useEffect(() => () => hemenYaz(), [hemenYaz]);

    useEffect(() => {
        if (taslak && !bekleyenRef.current && JSON.stringify(kayitli) === JSON.stringify(taslak)) setTaslak(null);
    }, [kayitli, taslak]);

    // ── Bildirim sınırı ──
    const navigation = useNavigation() as unknown as AyarNavigasyonu | undefined;
    const butce = useBildirimButcesi();
    const rehber = useButceRehberi<OrucAyarlari>(
        butce,
        { yaz: () => undefined, yedekAl: () => ayarlar, geriYukle: (yedek) => yaz(yedek, true) },
        {
            oneriFiltresi: oneriUygulanmaz,
            ekYol: navigation ? { etiket: mh.ek.ekYol, onPress: () => navigation.navigate('MuhafizAyarlari') } : undefined,
        }
    );

    /** Sığmazsa yazılmaz (rehber açılır). */
    const sigarMi = useCallback(
        (yeni: OrucAyarlari) => !yeni.aktif || rehber.degisikligiDene({ oruc: yeni }, { once: { oruc: ayarlar } }),
        [ayarlar, rehber]
    );

    const guncelle = useCallback(
        (yeni: OrucAyarlari, hemen = false): boolean => {
            const artiyor = (yeni.aktif && !ayarlar.aktif) || adimYukuArtiyorMu(ayarlar, yeni);
            if (artiyor && !sigarMi(yeni)) return false;
            yaz({ aktif: yeni.aktif, adimlar: yeni.adimlar }, hemen);
            return true;
        },
        [ayarlar, sigarMi, yaz]
    );

    const gunleriYaz = useCallback(
        (gunler: OrucGunleri, artiyor: boolean) => {
            const yeni = { ...ayarlar, gunler };
            if (artiyor && !sigarMi(yeni)) return;
            yaz({ gunler });
        },
        [ayarlar, sigarMi, yaz]
    );

    // ── Günler ──
    const hucreler = useMemo(() => orucTakvimHucreleri(bugun, ayarlar.gunler), [bugun, ayarlar.gunler]);
    const ramazan = useMemo(() => siradakiRamazan(bugun), [bugun]);
    const bayramVar = hucreler.some((h) => h.durum === 'bayram');
    const yalnizCumaVar = hucreler.some((h) => h.yalnizCuma);

    const gunDokun = useCallback(
        (iso: string) => {
            const yeni = orucGunuDokun(iso, ayarlar.gunler, bugun);
            if (yeni) gunleriYaz(yeni, orucGunuEkleniyorMu(ayarlar.gunler, yeni, iso));
        },
        [ayarlar.gunler, bugun, gunleriYaz]
    );

    const haftaGunuDegistir = (g: HaftaGunuNo) => {
        const secili = ayarlar.gunler.haftaGunleri.includes(g);
        const haftaGunleri = secili ? ayarlar.gunler.haftaGunleri.filter((x) => x !== g) : [...ayarlar.gunler.haftaGunleri, g];
        gunleriYaz({ ...ayarlar.gunler, haftaGunleri }, !secili);
    };

    // ── Sıradaki oruç ve imsak penceresi ──
    const siradaki = useMemo(() => {
        const gun = siradakiOrucGunleri(bugun, ayarlar.gunler, 2);
        if (gun.length === 0) return null;
        if (!koordinat) return { iso: gun[0], imsak: null as Date | null };
        const coordinates = new Coordinates(koordinat.lat, koordinat.lng);
        for (const iso of gun) {
            try {
                const imsak = aktifPrayerTimes(coordinates, ISOTarihiDateNesnesiNeCevir(iso)).fajr;
                if (imsak.getTime() > Date.now()) return { iso, imsak };
            } catch {
                return { iso, imsak: null };
            }
        }
        return null;
    }, [bugun, ayarlar.gunler, koordinat]);

    const enBuyukEsik = Math.max(...ayarlar.adimlar.map((a) => a.esikDk));
    const siradakiCumle = (() => {
        if (!siradaki) return m.siradakiYok;
        const g = ISOTarihiDateNesnesiNeCevir(siradaki.iso);
        const gun = `${sozluk.tarih.gunler[g.getDay()]}, ${kisaTarih(siradaki.iso)}`;
        if (!siradaki.imsak) return bicim(m.siradakiSade, { gun, imsak: '—' });
        const imsak = saatMetni(siradaki.imsak);
        if (!ayarlar.aktif) return bicim(m.siradakiSade, { gun, imsak });
        const ilk = new Date(siradaki.imsak.getTime() - enBuyukEsik * 60000);
        return bicim(m.siradaki, { gun, imsak, saat: saatMetni(ilk) });
    })();

    // ── Pencere tanımı ──
    const pencere = siradaki?.imsak
        ? { baslangic: new Date(siradaki.imsak.getTime() - ORUC_ESIK_MAX_DK * 60000), bitis: siradaki.imsak }
        : undefined;
    const seritGunu = siradaki ? sozluk.tarih.gunler[ISOTarihiDateNesnesiNeCevir(siradaki.iso).getDay()] : '';
    const pencereAnahtari = pencere?.bitis.getTime();
    const tanim = useMemo(
        () =>
            ekHatirlatmaPencereTanimi({
                kaynak: 'oruc',
                yuzey: 'oruc',
                anonsVakitAdi: metin().oruc.alarmAdi,
                baslik: metin().oruc.baslik,
                baslikKucuk: metin().oruc.baslikKucuk,
                ikon: 'cloud-moon',
                // Kimlik imsaktır; "Sahur" salt görünüm.
                vakit: 'imsak',
                yonSabitGerekcesi: metin().oruc.yonGerekce,
                adimSayisi: ayarlar.adimlar.length,
                maksAdim: ORUC_ADIM_KISITLARI.maksAdim,
                esikSinirlari: { min: ORUC_ESIK_MIN_DK, max: ORUC_ESIK_MAX_DK },
                esikAdimDk: ORUC_ESIK_ADIM_DK,
                tekrarMinDk: ORUC_TEKRAR_MIN_DK,
                tekrarMaxDk: ORUC_TEKRAR_MAX_DK,
                varsayilanTekrarDk: ORUC_VARSAYILAN_TEKRAR_DK,
                esikBasligi: metin().hatirlatma.ek.neKadarOnce,
                esikAciklamasi: metin().oruc.esikAciklamasi,
                esikErisimAdi: metin().oruc.esikErisimAdi,
                esikBirimi: metin().hatirlatma.ek.dkKala,
                pencere,
                seritGunEtiketi: seritGunu ? bicim(metin().oruc.seritGunu, { gun: seritGunu }) : undefined,
                yetenekler,
                otomatikAnons: (s) => orucAnonsMetni(s.esikDk),
                onizlemeMetni: (adim, ilk) => ({ ...orucBildirimMetni(adim.kalanDk, ilk), anons: orucAnonsMetni(adim.kalanDk) }),
                onizlemeOzeti: (adet) => sayili(metin().oruc.onizlemeOzeti, adet),
            }),
        // Dil değişince tanım yeniden kurulur; pencere anahtarı tarih nesnesinin yerine.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [ayarlar.adimlar.length, pencereAnahtari, seritGunu, yetenekler, sozluk]
    );

    const modulYaz = useCallback(
        (yeni: OrucAyarlari, riza: AdimRizasi): boolean => {
            const rizaVar = riza.sesliOnayi === true || riza.alarmOnayi === true;
            const yazildi = guncelle(yeni, rizaVar);
            if (yazildi && rizaVar) genelRiza.ver(riza);
            return yazildi;
        },
        [guncelle, genelRiza]
    );

    const kartStili = { backgroundColor: renkler.kartArkaplan, borderRadius: 24 };

    return (
        <View className="mb-6">
            {/* ── Oruç günleri ── */}
            <Text className="text-xs font-bold tracking-wider mb-3" style={{ color: renkler.metinIkincil }}>
                {m.gunlerBaslik}
            </Text>
            <View className="overflow-hidden shadow-sm" style={kartStili}>
                <View className="flex-row items-center p-4">
                    <View
                        className="w-10 h-10 rounded-full items-center justify-center mr-3"
                        style={{ backgroundColor: `${renkler.birincil}20` }}
                    >
                        <FontAwesome5 name="moon" size={17} color={renkler.birincil} solid />
                    </View>
                    <View className="flex-1">
                        <Text className="text-base font-semibold" style={{ color: renkler.metin }}>
                            {m.ramazan}
                        </Text>
                        <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                            {ramazan
                                ? bicim(m.ramazanAraligi, { baslangic: kisaTarih(ramazan.baslangic), bitis: kisaTarih(ramazan.bitis) })
                                : m.ramazanBilinmiyor}
                        </Text>
                    </View>
                    <Anahtar
                        value={ayarlar.gunler.ramazan}
                        onValueChange={(v) => gunleriYaz({ ...ayarlar.gunler, ramazan: v }, v)}
                        trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                        thumbColor={ayarlar.gunler.ramazan ? renkler.birincil : '#f4f3f4'}
                        accessibilityLabel={m.ramazan}
                    />
                </View>

                <View className="px-4 pb-4 pt-3 border-t" style={{ borderTopColor: `${renkler.sinir}50` }}>
                    <Text className="text-sm font-semibold mb-2" style={{ color: renkler.metin }}>
                        {m.herHafta}
                    </Text>
                    <View className="flex-row" style={{ gap: 4 }}>
                        {HAFTA_SIRASI.map((g) => {
                            const secili = ayarlar.gunler.haftaGunleri.includes(g);
                            return (
                                <TouchableOpacity
                                    key={g}
                                    testID={`oruc-hafta-${g}`}
                                    onPress={() => haftaGunuDegistir(g)}
                                    accessibilityRole="checkbox"
                                    accessibilityLabel={sozluk.tarih.gunler[g]}
                                    accessibilityState={{ checked: secili }}
                                    style={{
                                        flex: 1,
                                        minHeight: 44,
                                        borderRadius: 12,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: secili ? renkler.birincil : renkler.arkaplan,
                                        borderWidth: 1,
                                        borderColor: secili ? renkler.birincil : renkler.sinir,
                                    }}
                                >
                                    <Text
                                        numberOfLines={1}
                                        adjustsFontSizeToFit
                                        style={{ color: secili ? '#FFFFFF' : renkler.metin, fontSize: 12, fontWeight: secili ? '700' : '500' }}
                                    >
                                        {sozluk.tarih.gunlerKisa[g]}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <Text className="text-xs mt-5 mb-2" style={{ color: renkler.metinIkincil }}>
                        {m.takvimAciklama}
                    </Text>
                    <OrucTakvimi hucreler={hucreler} onDokun={gunDokun} />

                    {(bayramVar || yalnizCumaVar) && (
                        <View className="mt-4" style={{ gap: 6 }}>
                            {bayramVar && <BilgiSatiri metin={m.bayramNotu} testID="oruc-bayram-notu" />}
                            {yalnizCumaVar && <BilgiSatiri metin={m.yalnizCuma} testID="oruc-yalniz-cuma" />}
                        </View>
                    )}
                </View>
            </View>

            {/* ── Sahura kaldır ── */}
            <View className="overflow-hidden shadow-sm mt-6" style={kartStili}>
                <View className="flex-row items-center p-4">
                    <View
                        className="w-10 h-10 rounded-full items-center justify-center mr-3"
                        style={{ backgroundColor: `${renkler.birincil}20` }}
                    >
                        <FontAwesome5 name="cloud-moon" size={17} color={renkler.birincil} solid />
                    </View>
                    <View className="flex-1">
                        <Text className="text-base font-semibold" style={{ color: renkler.metin }}>
                            {m.sahurAnahtari}
                        </Text>
                        <Text testID="oruc-siradaki" className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                            {ayarlar.aktif ? siradakiCumle : m.sahurAlt}
                        </Text>
                    </View>
                    <Anahtar
                        value={ayarlar.aktif}
                        onValueChange={(v) => {
                            guncelle({ ...ayarlar, aktif: v }, true);
                        }}
                        trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                        thumbColor={ayarlar.aktif ? renkler.birincil : '#f4f3f4'}
                        accessibilityLabel={m.sahurAnahtari}
                    />
                </View>

                {ayarlar.aktif && (
                    <View className="px-4 pb-4 pt-3 border-t" style={{ borderTopColor: `${renkler.sinir}50` }}>
                        <HatirlatmaModulu<OrucAyarlari>
                            tanim={tanim}
                            deger={ayarlar}
                            islemler={ORUC_ISLEMLERI}
                            yaz={modulYaz}
                            ttsDestekli={ttsDestekli}
                            sesliOnayiVar={genelRiza.sesli}
                            alarmOnayiVar={genelRiza.alarm}
                            sesliOnayMetinleri={{ altBaslik: m.sesliAltBaslik, kapatmaNotu: mh.adim.sesliKapatmaNotu }}
                            silinebilirMi={(a) => a.adimlar.length > 1}
                            onDetayKapandi={hemenYaz}
                            stil="gomulu"
                        />
                    </View>
                )}
            </View>

            {/* ── Geri sayım (Android bildirimi, iPhone canlı etkinliği; oruç günlerine bağlı, #427) ── */}
            {sayaclar.kullanilabilir && (
                <>
                    <Text className="text-xs font-bold tracking-wider mt-6 mb-3" style={{ color: renkler.metinIkincil }}>
                        {m.sayacBaslik}
                    </Text>
                    <View className="overflow-hidden shadow-sm" style={kartStili}>
                        <SayacSatiri
                            capa="iftarSayaci"
                            ikon="hourglass-half"
                            baslik={mr.iftarSayaci}
                            aciklama={mr.iftarAciklama}
                            deger={sayaclar.iftar}
                            onDegistir={sayaclar.iftarDegistir}
                            testID="oruc-sayac-iftar"
                        />
                        <View className="border-t" style={{ borderTopColor: `${renkler.sinir}50` }} />
                        <SayacSatiri
                            capa="sahurSayaci"
                            ikon="hourglass-end"
                            baslik={mr.sahurSayaci}
                            aciklama={mr.sahurAciklama}
                            deger={sayaclar.sahur}
                            onDegistir={sayaclar.sahurDegistir}
                            testID="oruc-sayac-sahur"
                        />
                    </View>
                    <View className="mt-3 px-1">
                        <BilgiSatiri metin={siradaki ? m.sayacNot : m.siradakiYok} testID="oruc-sayac-not" />
                    </View>
                </>
            )}

            {rehber.ogeler}
        </View>
    );
};

const SayacSatiri: React.FC<{
    capa: CapaId;
    ikon: string;
    baslik: string;
    aciklama: string;
    deger: boolean;
    onDegistir: (v: boolean) => void;
    testID: string;
}> = ({ capa, ikon, baslik, aciklama, deger, onDegistir, testID }) => {
    const renkler = useRenkler();
    return (
        <AyarCapasi id={capa}>
            <View className="flex-row items-center p-4">
                <View
                    className="w-10 h-10 rounded-full items-center justify-center mr-3"
                    style={{ backgroundColor: `${renkler.birincil}20` }}
                >
                    <FontAwesome5 name={ikon} size={17} color={renkler.birincil} solid />
                </View>
                <View className="flex-1">
                    <Text className="text-base font-semibold" style={{ color: renkler.metin }}>
                        {baslik}
                    </Text>
                    <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                        {aciklama}
                    </Text>
                </View>
                <Anahtar
                    testID={testID}
                    value={deger}
                    onValueChange={onDegistir}
                    trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                    thumbColor={deger ? renkler.birincil : '#f4f3f4'}
                    accessibilityLabel={baslik}
                />
            </View>
        </AyarCapasi>
    );
};

const BilgiSatiri: React.FC<{ metin: string; testID: string }> = ({ metin: yazi, testID }) => {
    const renkler = useRenkler();
    return (
        <View className="flex-row items-start gap-2">
            <FontAwesome5 name="info-circle" size={12} color={renkler.metinIkincil} style={{ marginTop: 2 }} />
            <Text testID={testID} className="text-xs flex-1" style={{ color: renkler.metinIkincil }}>
                {yazi}
            </Text>
        </View>
    );
};

export default OrucBolumu;
