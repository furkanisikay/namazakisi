/**
 * Rekât sayma: tek düğmeyle başlar, telefon cepteyken sayar (`docs/ajan/rekat-sayma.md`).
 * Sayma, titreşim ve "Kıldım" native'dedir; bu sayfa başlatır, süren sayımı gösterir ve seçimleri tutar.
 */
import * as React from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../core/theme';
import { bicim } from '../../core/dil/aktifDil';
import { etkinVakitAyari, vakitFarki, type RekatVakti } from '../../core/rekat/rekatAyarlari';
import { REKAT_VAKITLERI } from '../../core/rekat/rekatPlani';
import { kabulCumlesi, kabulDuasi } from '../../core/samimiyet/kabulDuasi';
import { useMetin } from '../hooks/useMetin';
import { useRekatSayma } from '../hooks/useRekatSayma';
import { AnahtarSatiri } from '../components/ortak/AnahtarSatiri';
import { IkonCipi } from '../components/ortak/IkonCipi';
import { YonluIkon } from '../components/common/YonluIkon';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { RekatSahnesi } from '../components/rekat/RekatSahnesi';
import { BaslamaSecimi } from '../components/rekat/BaslamaSecimi';
import { TitresimSecimi } from '../components/rekat/TitresimSecimi';

interface Ozellikler {
    route?: { params?: { basla?: unknown } };
    navigation?: { setParams?: (p: { basla?: boolean }) => void; navigate?: (ekran: 'RekatAyrinti') => void };
}

export const RekatAyarlariSayfasi: React.FC<Ozellikler> = ({ route, navigation }) => {
    const renkler = useRenkler();
    const s = useMetin();
    const alt = useSafeAreaInsets().bottom;
    const m = s.rekat;
    const { sayfa } = s.rehber;
    const kildim = s.vakit.eylem.kildim;
    const { ortam, konumVar, durum, soru, kabul, guncelle, dene, geriAl, basla, durdur, soruKildim, soruyuKapat } = useRekatSayma();

    /** Titreşim seçildikçe artar: sahne örneği yeniden oynar. */
    const [oyun, setOyun] = React.useState(0);

    const baslat = React.useCallback(async () => {
        if (!(await basla().catch(() => false))) kisaBildirimGoster(konumVar ? s.genel.kildim.sonuc.vakitYok : s.genel.kildim.sonuc.konumYok, true);
    }, [basla, konumVar, s]);

    // Hatırlatmadan ya da Kontrol Merkezi'nden gelindi: ikinci dokunuş istenmez.
    // Yalnız uygulama içinden `true` gelir: dış bağlantının sorgusu dizedir, sayma başlatamaz.
    const istek = route?.params?.basla === true;
    const hazir = ortam?.sayar === true;
    React.useEffect(() => {
        if (!istek || !hazir) return;
        navigation?.setParams?.({ basla: undefined });
        void baslat();
    }, [istek, hazir, baslat, navigation]);

    if (!ortam) return null;
    const { ayarlar, saatler, yolculukta, saatVar } = ortam;
    const ios = Platform.OS === 'ios';
    const kart = { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir };
    const cizgi = <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: renkler.sinir }} />;
    const etkin = (v: RekatVakti) => etkinVakitAyari(ayarlar, v, saatler[v]?.ogrenilenDk !== undefined);
    const adlar = (olcut: (v: RekatVakti) => boolean) =>
        REKAT_VAKITLERI.filter(([v]) => olcut(v))
            .map(([v]) => s.vakit.adlar[v])
            .join(s.kaza.defter.listeAyirici);
    const haric = (olcut: (v: RekatVakti) => boolean) => {
        const vakitler = adlar(olcut);
        return vakitler ? bicim(m.haric, { vakitler }) : undefined;
    };
    const baslayan = adlar((v) => etkin(v).oto);
    const ayri = adlar((v) => !!vakitFarki(ayarlar, v));
    /** Camide telefon sayar; algılayıcısı olmayan telefonda (ya da iPhone'da) seçilecek bir şey yok. */
    const secimli = !ios && ortam.sayar && ayarlar.oto;
    const otoOzet = secimli
        ? undefined
        : ayarlar.oto
        ? baslayan || bicim(m.otoYok, { kildim })
        : baslayan
          ? bicim(m.yalniz, { vakitler: baslayan })
          : ios
            ? undefined
            : m.alisilan;

    const dugme = (etiket: string, ikon: string, onPress: () => void, dolu: boolean) => (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={etiket}
            style={[
                styles.dugme,
                dolu
                    ? { backgroundColor: renkler.birincil, borderColor: renkler.birincil }
                    : { backgroundColor: renkler.arkaplan, borderColor: renkler.sinir },
            ]}
        >
            <FontAwesome5 name={ikon} size={15} color={dolu ? '#FFFFFF' : renkler.metin} solid />
            <Text style={{ marginStart: 10, fontSize: 17, fontWeight: '700', color: dolu ? '#FFFFFF' : renkler.metin }}>{etiket}</Text>
        </TouchableOpacity>
    );
    const baglanti = (etiket: string, onPress: () => void) => (
        <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={etiket} style={styles.baglanti}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{etiket}</Text>
        </TouchableOpacity>
    );

    // Farz dışında üç rekâtlı tek namaz vitirdir.
    const sayimAdi = durum && (durum.farz ? sayfa.bolum.farz : durum.beklenen === 3 ? s.kaza.adlar.vitir : sayfa.bolum.sunnet);
    const sonuc = soru
        ? { baslik: `${s.vakit.adlar[soru.vakit]}: ${bicim(sayfa.rekatSayi, { n: soru.rekat })}`, tik: false }
        : !durum && kabul
          ? { baslik: `${s.vakit.adlar[kabul.vakit]}: ${s.vakit.durumKucuk.kilindi}`, alt: kabulDuasi(kabul.tarih, kabul.vakit), tik: true }
          : undefined;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: renkler.arkaplan }} edges={['left', 'right']}>
            <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 24 + alt }}>
                <View style={[styles.sahne, kart]}>
                    <RekatSahnesi
                        sayim={durum && !soru ? { rekat: durum.sayiyor ? durum.rekat : null, beklenen: durum.beklenen, ad: `${s.vakit.adlar[durum.vakit]}: ${sayimAdi}` } : null}
                        yanilinca={durum ? etkin(durum.vakit).yanilinca : ayarlar.yanilinca}
                        yazi={durum ? m.cebe : ayarlar.yanilinca ? m.fazlaOzet : m.ozet}
                        sonuc={sonuc}
                        oyun={oyun}
                        onTitre={() => dene(ayarlar.yanilinca, ayarlar.guc)}
                    />
                    {soru ? (
                        <View testID="rekat-sorusu">
                            <Text style={[styles.aciklama, { color: renkler.metin, textAlign: 'center', marginTop: 10 }]}>
                                {bicim(soru.tam ? m.sorTamam : m.sor, { kildim })}
                            </Text>
                            {dugme(kildim, 'check', () => void soruKildim().then(() => kisaBildirimGoster(kabulCumlesi(soru.tarih, soru.vakit))), true)}
                            {baglanti(s.genel.ortak.kapat, () => void soruyuKapat())}
                        </View>
                    ) : ortam.sayar ? (
                        <>
                            {durum ? dugme(m.durdur, 'stop', () => void durdur(), false) : dugme(m.say, 'play', () => void baslat(), true)}
                            {!durum && kabul ? baglanti(s.genel.ortak.geriAl, () => void geriAl().catch(() => undefined)) : null}
                            {ios ? <Text style={[styles.not, { color: renkler.metinIkincil }]}>{m.kilit}</Text> : null}
                        </>
                    ) : (
                        <Text style={[styles.aciklama, { color: renkler.metin, textAlign: 'center', marginTop: 12 }]}>{m.algilayiciYok}</Text>
                    )}
                </View>

                {ortam.sayar || (saatVar && !ios) ? (
                    // Sayım sürerken yalnız "Durdur" kalır: cepteki dokunuş ayarı değiştirmesin.
                    <View
                        pointerEvents={durum ? 'none' : 'auto'}
                        accessibilityElementsHidden={!!durum}
                        importantForAccessibility={durum ? 'no-hide-descendants' : 'auto'}
                        style={durum ? { opacity: 0.32 } : null}
                    >
                        <View style={styles.baslik}>
                            <Text accessibilityRole="header" style={{ flexGrow: 1, fontSize: 14, fontWeight: '600', color: renkler.metinIkincil }}>
                                {m.zaman}
                            </Text>
                            <Text style={{ fontSize: 13, color: renkler.metinIkincil }}>{haric((v) => etkin(v).yanilinca !== ayarlar.yanilinca)}</Text>
                        </View>
                        <TitresimSecimi
                            yanilinca={ayarlar.yanilinca}
                            onSec={(yanilinca) => {
                                setOyun((n) => n + 1);
                                if (yanilinca !== ayarlar.yanilinca) void guncelle({ yanilinca });
                            }}
                        />

                        <View style={[styles.liste, kart]}>
                            <AnahtarSatiri
                                ikon="pray"
                                baslik={m.sunnet}
                                ozet={haric((v) => !!vakitFarki(ayarlar, v)?.ek)}
                                deger={ayarlar.sunnet}
                                onDegistir={(sunnet) => void guncelle({ sunnet })}
                            />
                            {cizgi}
                            <AnahtarSatiri
                                ikon={ios ? 'bell' : ayarlar.cihaz === 'saat' ? 'stopwatch' : 'clock'}
                                baslik={ios ? m.otoIos : m.oto}
                                ozet={otoOzet}
                                deger={ayarlar.oto}
                                onDegistir={(oto) => void guncelle({ oto })}
                                testID="rekat-oto"
                            />
                            {secimli ? <BaslamaSecimi ayarlar={ayarlar} vakitler={baslayan} onDegistir={(d) => void guncelle(d)} /> : null}
                            {yolculukta ? (
                                <>
                                    {cizgi}
                                    <AnahtarSatiri
                                        ikon="route"
                                        baslik={sayfa.namaz.yolculuk}
                                        ozet={bicim(sayfa.rekatSayi, { n: 2 })}
                                        deger={ayarlar.seferi}
                                        onDegistir={(seferi) => void guncelle({ seferi })}
                                    />
                                </>
                            ) : null}
                            {cizgi}
                            <TouchableOpacity
                                testID="rekat-ayrinti"
                                onPress={() => navigation?.navigate?.('RekatAyrinti')}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel={`${m.ayrinti}. ${ayri ? `${m.ayri}: ${ayri}` : m.ayrintiOzet}`}
                                style={styles.ayrinti}
                            >
                                <IkonCipi ikon="sliders-h" />
                                <View style={{ flex: 1, marginStart: 14 }}>
                                    <Text style={{ fontSize: 16, fontWeight: '600', color: renkler.metin }}>{m.ayrinti}</Text>
                                    <Text style={{ fontSize: 14, marginTop: 2, color: renkler.metinIkincil }}>{ayri ? `${m.ayri}: ${ayri}` : m.ayrintiOzet}</Text>
                                </View>
                                <YonluIkon name="chevron-right" size={13} color={renkler.metinIkincil} />
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : null}

                <Text style={[styles.not, { color: renkler.metinIkincil }]}>{m.gizlilik}</Text>
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    sahne: { borderRadius: 24, borderWidth: 1, padding: 12 },
    dugme: { minHeight: 52, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 10 },
    baglanti: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginBottom: -8 },
    baslik: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, marginTop: 16, marginBottom: 8, marginHorizontal: 6 },
    liste: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, marginTop: 10 },
    ayrinti: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10 },
    aciklama: { fontSize: 15, lineHeight: 21 },
    not: { fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 10, marginHorizontal: 8 },
});
