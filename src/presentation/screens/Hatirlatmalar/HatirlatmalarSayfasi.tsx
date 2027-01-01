/**
 * Hatırlatmalar — tek sayfa (sade tasarım, Dalga 3).
 *
 * Eskiden "namazımı hatırlat" görevi beş sayfaya (Muhafız, Bildirimler, Nafile, Ramazan,
 * Seri) ve Bildirimler'in içindeki sekiz bölüme dağılıydı. Şimdi:
 *   Üst — "Ne kadar hatırlatalım?" düzey seçici (muhafız: Kapalı · Hafif · Normal · Yoğun
 *         · Kendi ayarınız). Çoğu kişi burada durur.
 *   Orta — her hatırlatma TEK satır: anahtar + bugün ne olacağını söyleyen tek cümle + "›"
 *         (dokununca o hatırlatmanın mevcut ayrıntısı açılır).
 *   Alt  — Özel gün (hatırlatmaları ve seriyi durdurur).
 *
 * Anahtarların yazma yolu her yüzeyin KENDİ yoludur (thunk + yeniden planlama); sayıyı
 * yapısal artıran açma (cuma, camiye gitme, yatış) bildirim sınırı simülasyonundan geçer
 * (`degisikligiDene`, ayrıntı sayfasıyla aynı kural). Takvim çakışması rızasız AÇILAMAZ →
 * anahtar ayrıntıya gider ve açma akışını orada başlatır.
 *
 * Eski "Bildirimler" rotası (`BildirimAyarlari`) bu sayfayı açar.
 */
import * as React from 'react';
import { useCallback } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { YonluIkon } from '../../components/common/YonluIkon';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useRenkler } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { vakitBildirimAyarlariniYukle, tumVakitBildirimAyarlariniGuncelle } from '../../store/vakitBildirimSlice';
import { cumaHatirlatmaAyariniGuncelle } from '../../store/cumaHatirlatmaSlice';
import { camiyeGitAyariniGuncelle } from '../../store/camiyeGitSlice';
import { yatisHatirlatmaAyariniGuncelle } from '../../store/yatisHatirlatmaSlice';
import { takvimCakismaAyarlariniYukle, takvimCakismaAyariniGuncelle } from '../../store/takvimCakismaSlice';
import { seriAyarlariniGuncelle } from '../../store/seriSlice';
import { tarihiISOFormatinaCevir } from '../../../core/utils/TarihYardimcisi';
import { orucAyariniGuncelle } from '../../store/orucSlice';
import { adimYukuArtiyorMu } from '../../../core/hatirlatma/adimDizisi';
import {
    camiyeGitOzeti,
    cumaOzeti,
    gunSonuOzeti,
    orucOzeti,
    ozelGunOzeti,
    takvimCakismaOzeti,
    vakitCikmadanOzeti,
    vakitGirinceOzeti,
    yatisOzeti,
} from '../../../core/hatirlatma/hatirlatmaOzetleri';
import { bayramTesrikBasligi, diyanetTakvimiMi } from '../../../core/ozelGun/gununKartlari';
import { nafileOzeti } from '../../../core/ayarlar/ozetler';
import { useRamazanSayaclari } from '../../hooks/useRamazanSayaclari';
import { useBildirimButcesi } from '../../hooks/useBildirimButcesi';
import { useButceRehberi } from '../../hooks/useButceRehberi';
import { useMuhafizPlanlama } from '../../hooks/useMuhafizPlanlama';
import { useMuhafizDuzeyi } from '../../hooks/useMuhafizDuzeyi';
import { useGenelRiza } from '../../hooks/useGenelRiza';
import { useCihazDurumu } from '../../hooks/useCihazDurumu';
import { durumNotu } from '../../../core/cihaz/durumNotlari';
import { muhafizMatrisiniCoz } from '../../../core/muhafiz/motorAdaptoru';
import { yoklamaIslerMi } from '../../../core/muhafiz/yoklama';
import { DuzeySecici } from '../../components/hatirlatma/DuzeySecici';
import { GeceSessizligiSatiri } from '../../components/hatirlatma/GeceSessizligiSatiri';
import { VarsayilanOneriKarti } from '../../components/hatirlatma/VarsayilanOneriKarti';
import { useVarsayilanOnerisi } from '../../hooks/useVarsayilanOnerisi';
import { muhafizAyarlariniGuncelle } from '../../store/muhafizSlice';
import { geceSessizliginiNormalize, type GeceSessizligi } from '../../../core/muhafiz/geceSessizligi';
import { DuzeyOnizlemesi } from '../../components/hatirlatma/DuzeyOnizlemesi';
import { AnahtarSatiri } from '../../components/ortak/AnahtarSatiri';
import { BolumBasligi } from '../../components/ortak/BolumBasligi';
import { DurumSatiri } from '../../components/ortak/DurumSatiri';
import { IkonCipi } from '../../components/ortak/IkonCipi';
import { BildirimButceKarti } from '../../components/bildirim/BildirimButceKarti';
import { VurguSaglayici } from '../../components/ayar/VurguSaglayici';
import { useVurguKurulumu } from '../../components/ayar/useVurguKurulumu';
import { AyarCapasi } from '../../components/ayar/AyarCapasi';
import { OZEL_GUN_RENGI } from '../../../core/constants/OzelGunRengi';
import { LocalKapatmaOncesiSecim } from '../../../data/local/LocalKapatmaOncesiSecim';
import { geriAlBandiGoster } from '../../components/ortak/GeriAlBandi';
import { metin } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';

type Navigasyon = { navigate: (ekran: string, params?: Record<string, unknown>) => void };

const CIHAZ_ALANLARI = ['bildirimIzni'] as const;

/** Anahtarsız gezinme satırı (nafile, özel gün): ikon + başlık + özet + "›". */
const GezinmeSatiri: React.FC<{
    ikon: string;
    renk?: string;
    baslik: string;
    ozet: string;
    onPress: () => void;
    testID?: string;
}> = ({ ikon, renk, baslik, ozet, onPress, testID }) => {
    const renkler = useRenkler();
    const ayrintilariAcar = useMetin().ortak.ayrintilariAcar;
    return (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${baslik}. ${ozet}`}
            accessibilityHint={ayrintilariAcar}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10 }}
        >
            <IkonCipi ikon={ikon} renk={renk} />
            <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: renkler.metin }}>{baslik}</Text>
                <Text numberOfLines={2} style={{ fontSize: 14, marginTop: 2, color: renkler.metinIkincil }}>
                    {ozet}
                </Text>
            </View>
            <YonluIkon name="chevron-right" size={13} color={renkler.metinIkincil} style={{ marginHorizontal: 8 }} />
        </TouchableOpacity>
    );
};

/** Satırları tek kartta, araları ince çizgiyle toplar (Fragment değil: dizi sayılır). */
const Kart: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const renkler = useRenkler();
    const cocuklar = React.Children.toArray(children);
    return (
        <View style={{ backgroundColor: renkler.kartArkaplan, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 4 }}>
            {cocuklar.map((c, i) => (
                <View key={i} style={i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: renkler.sinir } : undefined}>
                    {c}
                </View>
            ))}
        </View>
    );
};

export const HatirlatmalarSayfasi: React.FC = () => (
    <VurguSaglayici>
        <HatirlatmalarIcerik />
    </VurguSaglayici>
);

const HatirlatmalarIcerik: React.FC = () => {
    const renkler = useRenkler();
    const sozluk = useMetin();
    const ms = sozluk.hatirlatma.sayfa;
    const scrollRef = useVurguKurulumu();
    const dispatch = useAppDispatch();
    const navigation = useNavigation() as unknown as Navigasyon;
    const { butonTiklandiFeedback } = useFeedback();

    const muhafiz = useAppSelector((s) => s.muhafiz);
    // Düzey kartı "sesli" sözünü rızaya bağlar (rıza yoksa düzey sesliyi bildirimle kurar).
    const genelRiza = useGenelRiza();
    const vakitBildirim = useAppSelector((s) => s.vakitBildirim.ayarlar);
    const cuma = useAppSelector((s) => s.cumaHatirlatma.ayarlar);
    const camiyeGit = useAppSelector((s) => s.camiyeGit.ayarlar);
    const yatis = useAppSelector((s) => s.yatisHatirlatma.ayarlar);
    const takvimCakisma = useAppSelector((s) => s.takvimCakisma.ayarlar);
    const nafile = useAppSelector((s) => s.nafile.ayarlar);
    const oruc = useAppSelector((s) => s.oruc.ayarlar);
    const seriAyarlari = useAppSelector((s) => s.seri.ayarlar);
    const ozelGun = useAppSelector((s) => s.seri.ozelGunAyarlari);

    // `vakitBildirim` ve `takvimCakisma` açılışta YÜKLENMEZ (AGENTS.md hidrasyon kuralı):
    // initialState (hepsi kapalı) gerçek veri sanılmasın. İkisi de salt okuma.
    useFocusEffect(
        useCallback(() => {
            dispatch(vakitBildirimAyarlariniYukle());
            dispatch(takvimCakismaAyarlariniYukle());
        }, [dispatch])
    );

    const { durum: cihaz, yenile: cihazYenile } = useCihazDurumu(CIHAZ_ALANLARI);

    // ── Muhafız düzeyi (muhafız ayrıntısıyla AYNI kanca) ──
    const { planlamayiKuyrugaAl } = useMuhafizPlanlama();
    const duzey = useMuhafizDuzeyi(planlamayiKuyrugaAl);
    const oneri = useVarsayilanOnerisi(planlamayiKuyrugaAl);

    // ── Bildirim sınırı: yapısal artan açma burada da simüle edilir ──
    const butce = useBildirimButcesi();
    const rehber = useButceRehberi<null>(
        butce,
        { yaz: () => undefined, yedekAl: () => null, geriYukle: () => undefined },
        {
            // Öneriler muhafız/nafile ayarını yazar; bu sayfa yalnız anahtarları yazar.
            oneriFiltresi: () => false,
            ekYol: { etiket: ms.ekYol, onPress: () => navigation.navigate('MuhafizAyarlari') },
        }
    );

    const git = useCallback(
        (ekran: string, params?: Record<string, unknown>) => {
            void butonTiklandiFeedback();
            navigation.navigate(ekran, params);
        },
        [butonTiklandiFeedback, navigation]
    );

    // ── Anahtarlar ──
    const vakitGirinceAcik = Object.values(vakitBildirim).some(Boolean);
    const vakitGirinceDegistir = async (v: boolean) => {
        void butonTiklandiFeedback();
        // Tek anahtar: kapatmak hepsini kapatır ama kullanıcının VAKİT SEÇİMİNİ silmez —
        // önceki seçim saklanır, açınca geri gelir (yoksa beş vakit). Seçim ayrıntıda.
        if (!v) {
            const once = {
                imsak: vakitBildirim.imsak === true,
                ogle: vakitBildirim.ogle === true,
                ikindi: vakitBildirim.ikindi === true,
                aksam: vakitBildirim.aksam === true,
                yatsi: vakitBildirim.yatsi === true,
            };
            await LocalKapatmaOncesiSecim.yaz('vakitGirince', once);
            dispatch(tumVakitBildirimAyarlariniGuncelle({ ...vakitBildirim, imsak: false, ogle: false, ikindi: false, aksam: false, yatsi: false }));
            geriAlBandiGoster({
                mesaj: metin().hatirlatma.sayfa.vakitGirinceKapatildi,
                geriAl: () => dispatch(tumVakitBildirimAyarlariniGuncelle({ ...vakitBildirim, ...once })),
            });
            return;
        }
        const once = await LocalKapatmaOncesiSecim.oku('vakitGirince');
        const geri =
            once && Object.values(once).some(Boolean)
                ? once
                : { imsak: true, ogle: true, ikindi: true, aksam: true, yatsi: true };
        dispatch(tumVakitBildirimAyarlariniGuncelle({ ...vakitBildirim, ...geri }));
    };

    const bayramTesrikDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        const { bayramTesrik: _eski, ...vakitler } = vakitBildirim;
        dispatch(tumVakitBildirimAyarlariniGuncelle(v ? vakitler : { ...vakitler, bayramTesrik: false }));
    };

    const sabahAlarmiDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        const { sabahAlarmi: _eski, ...vakitler } = vakitBildirim;
        dispatch(tumVakitBildirimAyarlariniGuncelle(v ? vakitler : { ...vakitler, sabahAlarmi: false }));
    };

    const cumaDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        const yeni = { ...cuma, aktif: v };
        if (adimYukuArtiyorMu(cuma, yeni) && !rehber.degisikligiDene({ cuma: yeni }, { once: { cuma } })) return;
        dispatch(cumaHatirlatmaAyariniGuncelle({ aktif: v, adimlar: yeni.adimlar }));
    };

    // Satır bütün sayfayı temsil eder: kapatmak sahura kaldırmayı ve geri sayımı birlikte kapatır.
    const sayaclar = useRamazanSayaclari();
    const sayacAcik = sayaclar.kullanilabilir && (sayaclar.iftar || sayaclar.sahur);
    const orucDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        const yeni = { ...oruc, aktif: v };
        if (v && !rehber.degisikligiDene({ oruc: yeni }, { once: { oruc } })) return;
        dispatch(orucAyariniGuncelle({ aktif: v }));
        if (!v && sayacAcik) {
            void sayaclar.iftarDegistir(false);
            void sayaclar.sahurDegistir(false);
        }
    };

    const camiyeGitDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        const yeni = { ...camiyeGit, aktif: v };
        if (adimYukuArtiyorMu(camiyeGit, yeni) && !rehber.degisikligiDene({ camiyeGit: yeni }, { once: { camiyeGit } })) return;
        dispatch(camiyeGitAyariniGuncelle({ aktif: v, adimlar: yeni.adimlar }));
    };

    const yatisDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        const yeni = { ...yatis, aktif: v };
        if (adimYukuArtiyorMu(yatis, yeni) && !rehber.degisikligiDene({ yatis: yeni }, { once: { yatis } })) return;
        dispatch(yatisHatirlatmaAyariniGuncelle({ aktif: v, adimlar: yeni.adimlar }));
    };

    const takvimDegistir = (v: boolean) => {
        if (v) {
            // Rıza + sistem izni ayrıntıda (normalize rızasız "açık"ı KAPALI okur).
            git('TakvimCakismaAyarlari', { ac: true });
            return;
        }
        void butonTiklandiFeedback();
        dispatch(takvimCakismaAyariniGuncelle({ aktif: false }));
    };

    // Gece sessizliği muhafız kaydında yaşar; servisler aynı alanı diskten okur.
    const geceSessizligi = geceSessizliginiNormalize(muhafiz.geceSessizligi);
    const geceDegistir = (yeni: GeceSessizligi) => {
        void butonTiklandiFeedback();
        dispatch(muhafizAyarlariniGuncelle({ geceSessizligi: yeni }));
        planlamayiKuyrugaAl();
    };

    const yoklamaDegistir = (yoklama: boolean) => {
        void butonTiklandiFeedback();
        dispatch(muhafizAyarlariniGuncelle({ yoklama }));
        planlamayiKuyrugaAl();
    };

    const gunSonuDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        dispatch(seriAyarlariniGuncelle({ ayarlar: { gunSonuBildirimAktif: v } }));
    };

    const geceSorusuDegistir = (v: boolean) => {
        void butonTiklandiFeedback();
        dispatch(seriAyarlariniGuncelle({ ayarlar: { geceSorusuAktif: v } }));
    };

    const nafileAcik = {
        kusluk: nafile.hatirlatmalar.kusluk.aktif,
        evvabin: nafile.hatirlatmalar.evvabin.aktif,
        teheccud: nafile.teheccud.aktif,
        gosterge: nafile.gostergeAktif,
    };

    return (
        <>
            <ScrollView
                ref={scrollRef}
                style={{ flex: 1, backgroundColor: renkler.arkaplan }}
                contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
            >
                {Platform.OS === 'web' ? <DurumSatiri durum={{ tip: 'bilgi', metin: sozluk.genel.tarayici.hatirlatma }} style={{ marginBottom: 12 }} /> : null}
                <DurumSatiri durum={durumNotu('bildirimIzni', cihaz)} onSonra={cihazYenile} style={{ marginBottom: 12 }} />

                {oneri.goster ? <VarsayilanOneriKarti onUygula={oneri.uygula} onKapat={oneri.kapat} kendiAyari={muhafiz.yogunluk === 'ozel'} /> : null}

                <AyarCapasi id="muhafizYogunluk">
                    <BolumBasligi metin={ms.neKadar} />
                    <DuzeySecici
                        secili={duzey.secili}
                        onSec={duzey.sec}
                        ozelGoster={duzey.ozelVar}
                        sesliBilgiGoster={false}
                        sesliIzinVar={genelRiza.sesli}
                        eskiDuzey={duzey.eskiDuzey}
                        eskiSeviyeler={duzey.onizlemeSeviyeleri}
                        testID="hatirlatma-duzeyi"
                    />
                    {/* Görsel anlatı: girişte ve düzey değişince BİR KEZ (ayar ekranı — döngü yok).
                        Eski düzeyde kullanıcının GERÇEK adımlarını çizer (yeni tabloyu değil). */}
                    {duzey.secili !== 'ozel' ? <DuzeyOnizlemesi seviyeler={duzey.onizlemeSeviyeleri} duzey={duzey.secili} sesliAcik={duzey.sesliAcik} testID="hatirlatma-duzey-onizlemesi" /> : null}
                </AyarCapasi>

                <BildirimButceKarti ozet={butce.ozet} onPress={rehber.karttanAc} />

                <View style={{ marginTop: 24 }}>
                    <BolumBasligi metin={ms.hatirlatmalar} />
                    <Kart>
                        <AnahtarSatiri
                            ikon="bell"
                            kapaliIkon="bell-slash"
                            baslik={ms.vakitGirince}
                            ozet={vakitGirinceOzeti(vakitBildirim)}
                            deger={vakitGirinceAcik}
                            onDegistir={(v) => void vakitGirinceDegistir(v)}
                            onPress={() => git('VakitGirinceAyarlari')}
                            testID="satir-vakit-girince"
                        />
                        <AyarCapasi id="muhafizAnaSwitch">
                            <AnahtarSatiri
                                ikon="shield-alt"
                                baslik={ms.vakitCikmadan}
                                ozet={vakitCikmadanOzeti(muhafiz.aktif, muhafiz.yogunluk)}
                                deger={muhafiz.aktif}
                                onDegistir={duzey.aktifiDegistir}
                                onPress={() => git('MuhafizAyarlari')}
                                testID="satir-vakit-cikmadan"
                            />
                        </AyarCapasi>
                        <GeceSessizligiSatiri ayar={geceSessizligi} onDegistir={geceDegistir} />
                        {muhafiz.aktif && yoklamaIslerMi(muhafizMatrisiniCoz(muhafiz)) ? (
                            <AnahtarSatiri
                                ikon="user-clock"
                                baslik={sozluk.koc.yoklama.ayar}
                                ozet={sozluk.koc.yoklama.ayarOzet}
                                deger={muhafiz.yoklama !== false}
                                onDegistir={yoklamaDegistir}
                                testID="satir-yoklama"
                            />
                        ) : null}
                        <AnahtarSatiri
                            ikon="mosque"
                            baslik={ms.cuma}
                            ozet={cumaOzeti(cuma.aktif, cuma.adimlar)}
                            deger={cuma.aktif}
                            onDegistir={cumaDegistir}
                            onPress={() => git('CumaHatirlatmaAyarlari')}
                            testID="satir-cuma"
                        />
                        <AnahtarSatiri
                            ikon="moon"
                            baslik={bayramTesrikBasligi(sozluk)}
                            // Türkiye takvimi dışında gün oynayabilir: bildirim kurulmaz, satır nedenini söyler.
                            ozet={diyanetTakvimiMi() ? ms.vakitGirince : sozluk.ozelGun.takvimNotu}
                            deger={diyanetTakvimiMi() && vakitBildirim.bayramTesrik !== false}
                            devreDisi={!diyanetTakvimiMi()}
                            onDegistir={bayramTesrikDegistir}
                            testID="satir-bayram-tesrik"
                        />
                        <AnahtarSatiri
                            ikon="walking"
                            baslik={ms.camiye}
                            ozet={camiyeGitOzeti(camiyeGit.aktif, camiyeGit.vakitler, camiyeGit.adimlar)}
                            deger={camiyeGit.aktif}
                            onDegistir={camiyeGitDegistir}
                            onPress={() => git('CamiyeGitAyarlari')}
                            testID="satir-camiye-git"
                        />
                        <AnahtarSatiri
                            ikon="bed"
                            baslik={ms.yatis}
                            ozet={yatisOzeti(yatis.aktif, yatis.saat, yatis.dakika)}
                            deger={yatis.aktif}
                            onDegistir={yatisDegistir}
                            onPress={() => git('YatisHatirlatmaAyarlari')}
                            testID="satir-yatis"
                        />
                        {Platform.OS === 'android' ? (
                            <AnahtarSatiri
                                ikon="sun"
                                baslik={sozluk.hatirlatma.sabahAlarmi.baslik}
                                ozet={sozluk.hatirlatma.sabahAlarmi.ozet}
                                deger={vakitBildirim.sabahAlarmi !== false}
                                onDegistir={sabahAlarmiDegistir}
                                testID="satir-sabah-alarmi"
                            />
                        ) : null}
                        <AnahtarSatiri
                            ikon="calendar-times"
                            baslik={ms.takvim}
                            ozet={takvimCakismaOzeti(takvimCakisma.aktif)}
                            deger={takvimCakisma.aktif}
                            onDegistir={takvimDegistir}
                            onPress={() => git('TakvimCakismaAyarlari')}
                            testID="satir-takvim-cakisma"
                        />
                        <GezinmeSatiri
                            ikon="star-and-crescent"
                            baslik={ms.nafile}
                            ozet={nafileOzeti(nafileAcik)}
                            onPress={() => git('NafileAyarlari')}
                            testID="satir-nafile"
                        />
                        <AnahtarSatiri
                            ikon="cloud-moon"
                            baslik={sozluk.oruc.baslik}
                            ozet={orucOzeti(oruc, tarihiISOFormatinaCevir(new Date()), sayacAcik)}
                            deger={oruc.aktif || sayacAcik}
                            onDegistir={orucDegistir}
                            onPress={() => git('OrucAyarlari')}
                            testID="satir-oruc"
                        />
                        <AnahtarSatiri
                            ikon="fire-alt"
                            baslik={sozluk.hatirlatma.gunSonu.baslik}
                            ozet={gunSonuOzeti({
                                aktif: seriAyarlari.gunSonuBildirimAktif,
                                mod: seriAyarlari.gunSonuBildirimModu,
                                imsakOncesiDk: seriAyarlari.bildirimImsakOncesiDk || 30,
                                saat: seriAyarlari.bildirimSaati,
                                dakika: seriAyarlari.bildirimDakikasi,
                            })}
                            deger={seriAyarlari.gunSonuBildirimAktif}
                            onDegistir={gunSonuDegistir}
                            onPress={() => git('GunSonuAyarlari')}
                            testID="satir-gun-sonu"
                        />
                        {muhafiz.aktif ? (
                            <AnahtarSatiri
                                ikon="question-circle"
                                baslik={sozluk.bildirim.geceSorusu.baslik}
                                ozet={sozluk.hatirlatma.gunSonu.geceSorusuOzet}
                                deger={seriAyarlari.geceSorusuAktif}
                                onDegistir={geceSorusuDegistir}
                                testID="satir-gece-sorusu"
                            />
                        ) : null}
                    </Kart>
                </View>

                <View style={{ marginTop: 24 }}>
                    <BolumBasligi metin={ms.araVermek} />
                    <Kart>
                        <GezinmeSatiri
                            ikon="magic"
                            renk={OZEL_GUN_RENGI}
                            baslik={sozluk.hatirlatma.ozelGun.baslik}
                            ozet={ozelGunOzeti(ozelGun.ozelGunModuAktif, !!ozelGun.aktifOzelGun)}
                            onPress={() => git('OzelGunAyarlari')}
                            testID="satir-ozel-gun"
                        />
                    </Kart>
                </View>
            </ScrollView>

            {duzey.modal}
            {rehber.ogeler}
        </>
    );
};

export default HatirlatmalarSayfasi;
