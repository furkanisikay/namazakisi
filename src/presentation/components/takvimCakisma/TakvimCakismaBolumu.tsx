/**
 * Takvim çakışması uyarısı ayar bölümü (issue #291; ortak hatırlatma yüzeyleri plan §5.4) —
 * Hatırlatmalar > "Toplantı çakışırsa" ayrıntı sayfasında.
 *
 * ORTAK BİLEŞEN (AGENTS.md: "yeni hatırlatma yüzeyi için ayrı ekran YAZMA"): uyarının adımları
 * TEK `PencereKarti` (`stil="gomulu"`), adım detayı `AdimDetayModal`, önizleme
 * `AkisOnizlemeModal`, tanım `ekHatirlatmaPencereTanimi` — muhafız, nafile, cuma, camiye
 * gitme ve yatışla AYNI yetenekler (1–3 adım, kanal çipleri, ses, titreşim, gerçek alarm +
 * kapsamı, tekrar, akış önizlemesi). İstisnalar (gerekçe kartta yazılı): yön sabit, ton yok,
 * anons metni bağlamdan. Zaman şeridi ÇİZİLMEZ: olay tabanlıdır, sabit bir pencere yoktur.
 *
 * Açma akışı: anahtar → `TakvimCakismaRizaModal` (açık rıza) → sistem takvim
 * izni → ayar `aktif + rizaZamani` ile yazılır. İzin verilmezse ayar AÇILMAZ ve
 * kullanıcı sistem ayarlarına yönlendirilir (`BildirimModali`; sistem diyaloğu yeniden
 * açılabiliyorsa "Tekrar deneyin" sunulur). İzin, rıza modalı TAMAMEN kapandıktan
 * sonra istenir (`izniModalKapandiktanSonraIste`): v0.31.0 iç testinde (Samsung)
 * modal kapanırken aynı anda istenen izin verildiği hâlde "verilmedi" görünüyordu.
 * İzin sonradan geri alınırsa kart bunu söyler ve "İzin verin" düğmesi gösterir; servis o
 * sırada hiçbir şey planlamaz (eski plan temizlenir).
 *
 * ÜÇ RIZA AYRIDIR: takvim okuma (`rizaZamani`, modal), sesli anons (`sesliOnayi`,
 * `SesliOnayModal`) ve gerçek alarm (`alarmOnayi`, `AlarmOnayModal`) — sesli/alarm rızası
 * adım yazımıyla BİRLİKTE yazılır. Kapatmak yalnız takvim rızasını siler.
 *
 * YAZMA DEBOUNCE'LU (cuma deseni): adım değişikliği TEK yazmaya/planlamaya iner; ekrandan
 * çıkışta bekleyen yazma HEMEN uygulanır. Sayıyı YAPISAL artıran adım değişikliği bildirim
 * sınırı rehberinden (`degisikligiDene`) geçer; defter takvimi yalnız özellik AÇIKKEN okur.
 */
import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Linking, AppState, Platform } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useNavigation } from '@react-navigation/native';
import { useRenkler } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { takvimCakismaAyariniGuncelle, takvimCakismaAyarlariniYukle } from '../../store/takvimCakismaSlice';
import { Anahtar } from '../common/Anahtar';
import { BildirimModali } from '../common/BildirimModali';
import { HatirlatmaModulu, ekAdimIslemleri } from '../hatirlatma/HatirlatmaModulu';
import type { AdimRizasi } from '../hatirlatma/AdimDetayModal';
import { useGenelRiza } from '../../hooks/useGenelRiza';
import { ekHatirlatmaPencereTanimi } from '../hatirlatma/pencereTanimi';
import { usePlatformYetenekleri } from '../../hooks/usePlatformYetenekleri';
import { useTurkceTtsDestegi } from '../../hooks/useTurkceTtsDestegi';
import { useBildirimButcesi } from '../../hooks/useBildirimButcesi';
import { useButceRehberi } from '../../hooks/useButceRehberi';
import { TakvimCakismaRizaModal } from './TakvimCakismaRizaModal';
import { TakvimSecimModali } from './TakvimSecimModali';
import { bicim, metin, sayili } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { VAKIT_ADLARI } from '../../../core/utils/muhafizMetinYardimcisi';
import {
    TAKVIM_CAKISMA_ADIM_KISITLARI,
    TAKVIM_CAKISMA_ONCE_ADIM_DK,
    TAKVIM_CAKISMA_ONCE_MAX_DK,
    TAKVIM_CAKISMA_ONCE_MIN_DK,
    TAKVIM_CAKISMA_TEKRAR_MAX_DK,
    TAKVIM_CAKISMA_TEKRAR_MIN_DK,
    TAKVIM_CAKISMA_VARSAYILAN_TEKRAR_DK,
    takvimCakismaAyarlariniBirlestir,
    type TakvimCakismaAyarlari,
} from '../../../core/takvimCakisma/takvimCakismaAyarlari';
import {
    KILMA_PAYI_DK,
    takvimCakismaAnonsMetni,
    takvimCakismaTetigi,
    takvimCakismaMetniOlustur,
} from '../../../core/bildirim/takvimCakismaPlani';
import { adimYukuArtiyorMu } from '../../../core/hatirlatma/adimDizisi';
import {
    cakismaTakvimleriniListele,
    takvimIzinDurumunuOku,
    takvimIzniIste,
    type CakismaTakvimi,
    type TakvimIzinDurumu,
} from '../../../domain/services/TakvimEtkinlikOkuyucu';

/** "Sayılmayanlar" çipleri — süzgeç kuralıyla (`etkinlikleriSuz`) aynı üç küme. */
const SAYILMAYAN_IKONLARI = { tumGun: 'sun', bos: 'question-circle', namaz: 'pray' } as const;

/** Arka arkaya değişiklik TEK yazmaya insin (cuma/camiye gitme ile aynı gerekçe). */
const YAZMA_GECIKMESI_MS = 1200;

/**
 * Rıza modalının kapanış animasyonundan sonra izin isteğine kadar beklenen süre.
 * Android'de RN `Modal.onDismiss` çağrılmaz → süre esastır; iOS'ta `onDismiss`
 * önce gelirse beklemeden istenir, gelmezse bu süre güvenlik ağıdır.
 */
export const RIZA_KAPANIS_BEKLEMESI_MS = Platform.OS === 'ios' ? 1000 : 400;

/** Yön sabit gerekçesi (plan §3.3) — kartta seçici yerine yazılır. */
export const takvimCakismaYonGerekcesi = (): string => metin().takvim.cakisma.yonGerekce;

/** İzin reddinde gösterilecek yol: diyalog yeniden açılabiliyorsa tekrar dene, değilse ayarlar. */
type IzinHatasi = null | 'tekrar' | 'ayarlar';

type AyarNavigasyonu = { navigate: (ekran: string) => void };

/** Bu bölüm yalnız takvim çakışmasını yazar → muhafız/nafile önerisi burada UYGULANMAZ (cuma deseni). */
const oneriUygulanmaz = (): boolean => false;

/** Adım dönüşümleri (yüzey kısıtlarıyla) — modül düzeyinde, referans sabit. */
const TAKVIM_CAKISMA_ISLEMLERI = ekAdimIslemleri<TakvimCakismaAyarlari>(TAKVIM_CAKISMA_ADIM_KISITLARI);

/**
 * ÖRNEK çakışma (önizleme ve "Telefonunuz şöyle okur"): öğle vaktine denk gelen tek bir
 * etkinlik. Gerçek uyarının saatleri o günkü etkinlikten gelir; burada yalnız METİN gösterilir,
 * etkinlik adı GÖSTERİLMEZ.
 */
function ornekCakisma() {
    const gun = new Date();
    const an = (s: number, d: number) => new Date(gun.getFullYear(), gun.getMonth(), gun.getDate(), s, d).getTime();
    return {
        vakit: 'ogle' as const,
        tur: 'once' as const,
        girisMs: an(13, 0),
        sonAnMs: an(16, 30),
        blokBaslangicMs: an(14, 0),
        blokBitisMs: an(16, 45),
        etkinlikSayisi: 1,
        tekBaslik: null,
    };
}

export interface TakvimCakismaBolumuProps {
    /**
     * Hatırlatmalar sayfasındaki anahtar "açın" dediğinde (`ac` parametresi): bölüm açılır
     * açılmaz açma akışı başlar — açıklama (rıza) modalı + sistem izni. Özellik rızasız
     * AÇILAMAZ (normalize rızasız "açık"ı kapalı okur), bu yüzden anahtar doğrudan yazamaz.
     */
    acilistaAc?: boolean;
}

export const TakvimCakismaBolumu: React.FC<TakvimCakismaBolumuProps> = ({ acilistaAc = false }) => {
    const renkler = useRenkler();
    const sozluk = useMetin();
    const mt = sozluk.takvim.cakisma;
    const dispatch = useAppDispatch();
    const { butonTiklandiFeedback } = useFeedback();
    const kayitli = useAppSelector((s) => s.takvimCakisma.ayarlar);
    const yetenekler = usePlatformYetenekleri();
    const ttsDestekli = useTurkceTtsDestegi();
    const genelRiza = useGenelRiza();

    const [rizaAcik, setRizaAcik] = useState(false);
    const [izinHatasi, setIzinHatasi] = useState<IzinHatasi>(null);
    const [izin, setIzin] = useState<TakvimIzinDurumu>('bilinmiyor');
    // Sayılan takvimler: null = okunuyor, 'hata' = okunamadı.
    const [takvimler, setTakvimler] = useState<CakismaTakvimi[] | null | 'hata'>(null);
    const [secimAcik, setSecimAcik] = useState(false);

    useEffect(() => {
        dispatch(takvimCakismaAyarlariniYukle());
    }, [dispatch]);

    // İzin durumu: açılışta ve sistem ayarlarından dönüşte (sayfa odakta kalır).
    const izniTazele = useCallback(() => {
        void takvimIzinDurumunuOku().then(setIzin);
    }, []);
    useEffect(() => {
        izniTazele();
        const abonelik = AppState.addEventListener('change', (durum) => {
            if (durum === 'active') izniTazele();
        });
        return () => abonelik.remove();
    }, [izniTazele]);

    const takvimleriOku = useCallback(() => {
        setTakvimler(null);
        void cakismaTakvimleriniListele().then((s) => setTakvimler(s.durum === 'tamam' ? s.takvimler : 'hata'));
    }, []);
    useEffect(() => {
        if (kayitli.aktif && izin === 'verildi') takvimleriOku();
    }, [kayitli.aktif, izin, takvimleriOku]);

    // ── Taslak + debounce'lu yazma ──
    const [taslak, setTaslak] = useState<TakvimCakismaAyarlari | null>(null);
    const bekleyenRef = useRef<Partial<TakvimCakismaAyarlari> | null>(null);
    const zamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const ayarlar = taslak ?? kayitli;

    const hemenYaz = useCallback(() => {
        if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
        zamanlayiciRef.current = null;
        const bekleyen = bekleyenRef.current;
        bekleyenRef.current = null;
        if (bekleyen) dispatch(takvimCakismaAyariniGuncelle(bekleyen));
    }, [dispatch]);

    /** Değişikliği taslağa yazar ve debounce'lu dispatch'i kurar (`hemen` → beklemeden). */
    const yaz = useCallback(
        (degisiklik: Partial<TakvimCakismaAyarlari>, hemen = false) => {
            setTaslak(takvimCakismaAyarlariniBirlestir(taslak ?? kayitli, degisiklik));
            bekleyenRef.current = { ...(bekleyenRef.current ?? {}), ...degisiklik };
            if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
            if (hemen) {
                hemenYaz();
                return;
            }
            zamanlayiciRef.current = setTimeout(hemenYaz, YAZMA_GECIKMESI_MS);
        },
        [taslak, kayitli, hemenYaz]
    );

    // Ekrandan çıkışta bekleyen yazma HEMEN uygulanır (sessizce kaybolmasın).
    useEffect(() => () => hemenYaz(), [hemenYaz]);

    // Store taslağa eşitlenince taslak bırakılır (normalize edilmiş değer gösterilsin).
    useEffect(() => {
        if (taslak && !bekleyenRef.current && JSON.stringify(kayitli) === JSON.stringify(taslak)) setTaslak(null);
    }, [kayitli, taslak]);

    // ── Bildirim sınırı (issue #298) ──
    const navigation = useNavigation() as unknown as AyarNavigasyonu | undefined;
    const butce = useBildirimButcesi();
    const rehber = useButceRehberi<TakvimCakismaAyarlari>(
        butce,
        {
            yaz: () => undefined,
            yedekAl: () => ayarlar,
            geriYukle: (yedek) => yaz(yedek, true),
        },
        {
            oneriFiltresi: oneriUygulanmaz,
            ekYol: navigation
                ? { etiket: sozluk.hatirlatma.ek.ekYol, onPress: () => navigation.navigate('MuhafizAyarlari') }
                : undefined,
        }
    );

    /** Yapısal artışta sığma denetimi; sığmazsa YAZILMAZ (rehber açılır). */
    const guncelle = useCallback(
        (yeni: TakvimCakismaAyarlari, ek: Partial<TakvimCakismaAyarlari> = {}, hemen = false): boolean => {
            if (
                adimYukuArtiyorMu(ayarlar, yeni) &&
                !rehber.degisikligiDene({ takvimCakisma: yeni }, { once: { takvimCakisma: ayarlar } })
            ) {
                return false;
            }
            yaz({ adimlar: yeni.adimlar, ...ek }, hemen);
            return true;
        },
        [ayarlar, rehber, yaz]
    );

    const anaAnahtar = useCallback(
        async (deger: boolean) => {
            await butonTiklandiFeedback();
            if (deger) {
                // Açmak HER SEFERİNDE açıklamadan geçer (kapatmak rıza kaydını siler).
                setRizaAcik(true);
                return;
            }
            yaz({ aktif: false }, true);
        },
        [butonTiklandiFeedback, yaz]
    );

    // Hatırlatmalar sayfasından "aç" isteğiyle gelindiyse açıklamayı bir kez göster.
    const acilisIstegiIslendi = useRef(false);
    useEffect(() => {
        if (!acilistaAc || acilisIstegiIslendi.current || ayarlar.aktif) return;
        acilisIstegiIslendi.current = true;
        setRizaAcik(true);
    }, [acilistaAc, ayarlar.aktif]);

    /**
     * İzni ister; verilirse `verilince` çalışır, verilmezse doğru yolu gösterir.
     * `etkinlestir`: rıza akışında özelliği rıza kaydıyla açar.
     */
    const izinAkisi = useCallback(
        async (etkinlestir: boolean) => {
            const sonuc = await takvimIzniIste();
            setIzin(sonuc.verildi ? 'verildi' : 'verilmedi');
            if (!sonuc.verildi) {
                setIzinHatasi(sonuc.tekrarSorulabilir ? 'tekrar' : 'ayarlar');
                return;
            }
            if (etkinlestir) {
                yaz({ aktif: true, rizaZamani: new Date().toISOString() }, true);
            } else {
                // Planı izinle yeniden kur (ayar değişmez).
                dispatch(takvimCakismaAyariniGuncelle({}));
            }
        },
        [dispatch, yaz]
    );

    // ── Rıza modalı kapandıktan SONRA izin isteği ──
    /** null = bekleyen istek yok; true = rıza akışı (özelliği aç); false = yalnız izin. */
    const bekleyenIzinRef = useRef<boolean | null>(null);
    const kapanisZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const bekleyenIzniIste = useCallback(() => {
        if (kapanisZamanlayiciRef.current) clearTimeout(kapanisZamanlayiciRef.current);
        kapanisZamanlayiciRef.current = null;
        const etkinlestir = bekleyenIzinRef.current;
        bekleyenIzinRef.current = null;
        if (etkinlestir === null) return;
        void izinAkisi(etkinlestir);
    }, [izinAkisi]);

    useEffect(() => {
        if (rizaAcik || bekleyenIzinRef.current === null) return undefined;
        // InteractionManager RN 0.87'de kaldırıldı (0.86'da zaten Modal animasyonunu
        // "etkileşim" saymıyordu) → kapanış süresi kadar düz bekleme.
        if (kapanisZamanlayiciRef.current) clearTimeout(kapanisZamanlayiciRef.current);
        kapanisZamanlayiciRef.current = setTimeout(bekleyenIzniIste, RIZA_KAPANIS_BEKLEMESI_MS);
        return undefined;
    }, [rizaAcik, bekleyenIzniIste]);

    useEffect(
        () => () => {
            if (kapanisZamanlayiciRef.current) clearTimeout(kapanisZamanlayiciRef.current);
        },
        []
    );

    const rizaKabul = useCallback(() => {
        bekleyenIzinRef.current = true;
        setRizaAcik(false);
    }, []);

    const izinVer = useCallback(async () => {
        await butonTiklandiFeedback();
        await izinAkisi(false);
    }, [butonTiklandiFeedback, izinAkisi]);

    const baslikAnahtari = useCallback(
        async (deger: boolean) => {
            await butonTiklandiFeedback();
            yaz({ baslikGoster: deger }, true);
        },
        [butonTiklandiFeedback, yaz]
    );

    // ── Pencere tanımı (ortak kart) ──
    const ornek = useMemo(() => ornekCakisma(), []);
    const ornekAnons = useMemo(() => takvimCakismaAnonsMetni(ornek.vakit, ornek.tur), [ornek]);
    const tanim = useMemo(
        () =>
            ekHatirlatmaPencereTanimi({
                kaynak: 'takvimCakisma',
                yuzey: 'takvim',
                // Planlayıcıyla aynı ad (`takvimCakismaPlani`: `VAKIT_ADLARI[vakit]`).
                anonsVakitAdi: VAKIT_ADLARI[ornek.vakit],
                baslik: metin().takvim.cakisma.baslik,
                baslikKucuk: metin().takvim.cakisma.baslikKucuk,
                ikon: 'calendar-times',
                vakit: ornek.vakit,
                yonSabitGerekcesi: takvimCakismaYonGerekcesi(),
                adimSayisi: ayarlar.adimlar.length,
                maksAdim: TAKVIM_CAKISMA_ADIM_KISITLARI.maksAdim,
                esikSinirlari: { min: TAKVIM_CAKISMA_ONCE_MIN_DK, max: TAKVIM_CAKISMA_ONCE_MAX_DK },
                esikAdimDk: TAKVIM_CAKISMA_ONCE_ADIM_DK,
                tekrarMinDk: TAKVIM_CAKISMA_TEKRAR_MIN_DK,
                tekrarMaxDk: TAKVIM_CAKISMA_TEKRAR_MAX_DK,
                varsayilanTekrarDk: TAKVIM_CAKISMA_VARSAYILAN_TEKRAR_DK,
                esikBasligi: metin().hatirlatma.ek.neKadarOnce,
                esikAciklamasi: metin().takvim.cakisma.esikAciklamasi,
                esikErisimAdi: metin().takvim.cakisma.esikErisimAdi,
                esikBirimi: metin().takvim.cakisma.esikBirimi,
                yetenekler,
                // Anons ADSIZDIR — ayar ne olursa olsun (gizlilik).
                otomatikAnons: () => ornekAnons,
                onizlemeMetni: () => ({
                    ...takvimCakismaMetniOlustur(ornek, { baslikGoster: false }),
                    anons: ornekAnons,
                }),
                // `{süre}` planlayıcıyla AYNI kuraldan (örnek çakışma üzerinde).
                anonsSuresiDk: (kalanDk) => takvimCakismaTetigi(ornek, kalanDk).sureDk,
                onizlemeOzeti: (adet) => sayili(metin().takvim.cakisma.onizlemeOzeti, adet),
            }),
        // Dil değişince tanım (başlık, eşik metinleri) yeniden kurulur.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [ayarlar.adimlar.length, ornek, ornekAnons, yetenekler, sozluk]
    );

    /** Modülün yazıcısı: rıza İLK kez verildiyse adımla BİRLİKTE ve hemen yazılır. */
    const modulYaz = useCallback(
        (yeni: TakvimCakismaAyarlari, riza: AdimRizasi): boolean => {
            const rizaVar = riza.sesliOnayi === true || riza.alarmOnayi === true;
            const yazildi = guncelle(yeni, {}, rizaVar);
            // TEK RIZA (Dalga 3): onay yüzeyin kendi alanına değil ORTAK kayda yazılır.
            if (yazildi && rizaVar) genelRiza.ver(riza);
            return yazildi;
        },
        [guncelle, genelRiza]
    );
    const enErkenDk = Math.max(...ayarlar.adimlar.map((a) => a.esikDk));

    const haric = useMemo(() => ayarlar.haricTakvimler ?? [], [ayarlar.haricTakvimler]);
    const takvimOzeti = (() => {
        if (!Array.isArray(takvimler)) return null;
        const sayilan = takvimler.filter((t) => !haric.includes(t.id)).length;
        if (sayilan === 0) return mt.takvimlerHicbiri;
        if (sayilan === takvimler.length) return sozluk.genel.loglar.tumu;
        return bicim(mt.takvimlerKismi, { secili: sayilan, toplam: takvimler.length });
    })();
    const secimKapandi = useCallback(
        (yeni: string[]) => {
            setSecimAcik(false);
            const once = [...haric].sort().join('|');
            if ([...yeni].sort().join('|') !== once) yaz({ haricTakvimler: yeni }, true);
        },
        [haric, yaz]
    );

    return (
        <View>
            <View className="rounded-xl overflow-hidden shadow-sm" style={{ backgroundColor: renkler.kartArkaplan }}>
                <View className="flex-row items-center p-4">
                    <View
                        className="w-10 h-10 rounded-full items-center justify-center mr-3"
                        style={{ backgroundColor: `${renkler.birincil}20` }}
                    >
                        <FontAwesome5 name="calendar-times" size={18} color={renkler.birincil} solid />
                    </View>
                    <View className="flex-1">
                        <Text className="text-base font-semibold" style={{ color: renkler.metin }}>
                            {mt.uyari}
                        </Text>
                        <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                            {mt.altBaslik}
                        </Text>
                    </View>
                    <Anahtar
                        value={ayarlar.aktif}
                        onValueChange={anaAnahtar}
                        trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                        thumbColor={ayarlar.aktif ? renkler.birincil : '#f4f3f4'}
                        accessibilityLabel={mt.uyari}
                    />
                </View>

                {ayarlar.aktif && (
                    <View className="px-4 pb-4 border-t" style={{ borderTopColor: `${renkler.sinir}50` }}>
                        {izin === 'verilmedi' && (
                            <View
                                className="flex-row items-start mt-4 p-3 rounded-xl"
                                style={{ backgroundColor: renkler.arkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                            >
                                <FontAwesome5
                                    name="exclamation-triangle"
                                    size={13}
                                    color={renkler.durum.uyari}
                                    style={{ marginTop: 2, marginRight: 8 }}
                                />
                                <View className="flex-1">
                                    <Text className="text-sm" style={{ color: renkler.metin }}>
                                        {mt.izinKapali}
                                    </Text>
                                    <TouchableOpacity
                                        onPress={izinVer}
                                        className="flex-row items-center self-start mt-2 px-3 rounded-xl"
                                        style={{ minHeight: 44, backgroundColor: renkler.birincil }}
                                        accessibilityRole="button"
                                        accessibilityLabel={mt.izinVerinEtiketi}
                                    >
                                        <FontAwesome5
                                            name="unlock"
                                            size={12}
                                            color={renkler.birincilMetin}
                                            style={{ marginRight: 8 }}
                                        />
                                        <Text className="text-sm font-semibold" style={{ color: renkler.birincilMetin }}>
                                            {mt.izinVerin}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {izin === 'verildi' && (
                            <TouchableOpacity
                                testID="takvim-secim-satiri"
                                onPress={() => {
                                    void butonTiklandiFeedback();
                                    if (takvimler === 'hata') takvimleriOku();
                                    setSecimAcik(true);
                                }}
                                accessibilityRole="button"
                                accessibilityLabel={`${mt.takvimler}: ${takvimOzeti ?? ''}`}
                                className="flex-row items-center mt-4 p-3 rounded-xl"
                                style={{ minHeight: 56, backgroundColor: renkler.arkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                            >
                                <View className="flex-row mr-3" style={{ width: 34 }}>
                                    {(Array.isArray(takvimler) ? takvimler.slice(0, 3) : []).map((t, i) => (
                                        <View
                                            key={t.id}
                                            style={{
                                                width: 14,
                                                height: 14,
                                                borderRadius: 7,
                                                marginLeft: i === 0 ? 0 : -4,
                                                backgroundColor: haric.includes(t.id) ? renkler.sinir : t.renk,
                                                borderWidth: 2,
                                                borderColor: renkler.arkaplan,
                                            }}
                                        />
                                    ))}
                                    {!Array.isArray(takvimler) && (
                                        <FontAwesome5 name="layer-group" size={14} color={renkler.birincil} />
                                    )}
                                </View>
                                <View className="flex-1">
                                    <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>
                                        {mt.takvimler}
                                    </Text>
                                    {takvimOzeti ? (
                                        <Text className="text-xs mt-0.5" style={{ color: renkler.birincil }}>
                                            {takvimOzeti}
                                        </Text>
                                    ) : null}
                                </View>
                                <FontAwesome5 name="chevron-right" size={12} color={renkler.metinIkincil} />
                            </TouchableOpacity>
                        )}

                        <View className="flex-row items-center justify-between mt-4">
                            <View className="flex-1 mr-3">
                                <Text className="text-sm font-semibold" style={{ color: renkler.metin }}>
                                    {mt.adGoster}
                                </Text>
                                <Text className="text-xs mt-0.5" style={{ color: renkler.metinIkincil }}>
                                    {bicim(mt.adGosterKisa, { etkinlik: sozluk.bildirim.takvim.etkinlikBir })}
                                </Text>
                            </View>
                            <Anahtar
                                value={ayarlar.baslikGoster}
                                onValueChange={baslikAnahtari}
                                trackColor={{ false: renkler.sinir, true: `${renkler.birincil}60` }}
                                thumbColor={ayarlar.baslikGoster ? renkler.birincil : '#f4f3f4'}
                                accessibilityLabel={mt.adGosterEtiketi}
                            />
                        </View>

                        <View className="mt-4">
                            <HatirlatmaModulu<TakvimCakismaAyarlari>
                                tanim={tanim}
                                deger={ayarlar}
                                islemler={TAKVIM_CAKISMA_ISLEMLERI}
                                yaz={modulYaz}
                                ttsDestekli={ttsDestekli}
                                // Rızalar bu yüzeyin KENDİ kaydı (muhafızınki taşınmaz).
                                sesliOnayiVar={genelRiza.sesli}
                                alarmOnayiVar={genelRiza.alarm}
                                sesliOnayMetinleri={{
                                    altBaslik: mt.sesliAltBaslik,
                                    kapatmaNotu: sozluk.hatirlatma.adim.sesliKapatmaNotu,
                                }}
                                silinebilirMi={(a) => a.adimlar.length > 1}
                                // Modal kapanışında bekleyen yazma hemen uygulanır (planlama gecikmesin).
                                onDetayKapandi={hemenYaz}
                                stil="gomulu"
                            />
                        </View>

                        <View className="flex-row items-start mt-5 gap-2">
                            <FontAwesome5 name="info-circle" size={12} color={renkler.metinIkincil} style={{ marginTop: 2 }} />
                            <Text className="text-xs flex-1" style={{ color: renkler.metinIkincil }}>
                                {bicim(mt.kural, { pay: KILMA_PAYI_DK, dk: enErkenDk })}
                            </Text>
                        </View>
                        <Text className="text-xs font-semibold mt-3 mb-2" style={{ color: renkler.metinIkincil }}>
                            {mt.sayilmayanlar}
                        </Text>
                        <View className="flex-row flex-wrap gap-2">
                            {(Object.keys(SAYILMAYAN_IKONLARI) as (keyof typeof SAYILMAYAN_IKONLARI)[]).map((k) => (
                                <View
                                    key={k}
                                    className="flex-row items-center px-3 py-1.5 rounded-full"
                                    style={{ backgroundColor: renkler.arkaplan, borderWidth: 1, borderColor: renkler.sinir }}
                                >
                                    <FontAwesome5 name={SAYILMAYAN_IKONLARI[k]} size={11} color={renkler.metinIkincil} solid style={{ marginRight: 6 }} />
                                    <Text className="text-xs" style={{ color: renkler.metin }}>
                                        {mt.sayilmayan[k]}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}
            </View>

            <TakvimSecimModali
                gorunur={secimAcik}
                takvimler={takvimler}
                haric={haric}
                onKapat={secimKapandi}
                onTekrarDene={takvimleriOku}
            />
            <TakvimCakismaRizaModal
                gorunur={rizaAcik}
                onKabul={rizaKabul}
                onVazgec={() => setRizaAcik(false)}
                onKapandi={bekleyenIzniIste}
            />
            <BildirimModali
                gorunur={izinHatasi !== null}
                tip="bilgi"
                baslik={mt.izinYokBaslik}
                mesaj={
                    izinHatasi === 'tekrar'
                        ? mt.izinYokTekrar
                        : mt.izinYokAyarlar
                }
                birincilEtiket={izinHatasi === 'tekrar' ? sozluk.ortak.tekrarDeneyin : sozluk.ortak.ayarlariAcin}
                birincilIkon={izinHatasi === 'tekrar' ? 'redo' : 'cog'}
                onBirincil={() => {
                    const tekrar = izinHatasi === 'tekrar';
                    setIzinHatasi(null);
                    if (tekrar) {
                        // Bilgi modalı kapansın, sonra iste (aynı kapanış tuzağı).
                        bekleyenIzinRef.current = !ayarlar.aktif;
                        if (kapanisZamanlayiciRef.current) clearTimeout(kapanisZamanlayiciRef.current);
                        kapanisZamanlayiciRef.current = setTimeout(bekleyenIzniIste, RIZA_KAPANIS_BEKLEMESI_MS);
                        return;
                    }
                    Linking.openSettings().catch(() => undefined);
                }}
                onKapat={() => setIzinHatasi(null)}
            />

            {rehber.ogeler}
        </View>
    );
};
