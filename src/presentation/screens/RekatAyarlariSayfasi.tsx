/**
 * Rekât sayma: tek düğmeyle başlar, telefon cepteyken sayar (`docs/ajan/rekat-sayma.md`).
 * Sayma, titreşim ve "Kıldım" native'dedir; bu sayfa başlatır, süren sayımı gösterir ve seçimleri tutar.
 */
import * as React from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../core/theme';
import { bicim } from '../../core/dil/aktifDil';
import { kabulCumlesi, kabulDuasi } from '../../core/samimiyet/kabulDuasi';
import { useMetin } from '../hooks/useMetin';
import { useRekatSayma } from '../hooks/useRekatSayma';
import { AnahtarSatiri } from '../components/ortak/AnahtarSatiri';
import { SecenekListesi } from '../components/ortak/SecenekListesi';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { RekatSahnesi } from '../components/rekat/RekatSahnesi';

interface Ozellikler {
    route?: { params?: { basla?: unknown } };
    navigation?: { setParams?: (p: { basla?: boolean }) => void };
}

export const RekatAyarlariSayfasi: React.FC<Ozellikler> = ({ route, navigation }) => {
    const renkler = useRenkler();
    const s = useMetin();
    const m = s.rekat;
    const { sayfa } = s.rehber;
    const kildim = s.vakit.eylem.kildim;
    const { ortam, konumVar, durum, soru, kabul, guncelle, basla, durdur, soruKildim, soruyuKapat } = useRekatSayma();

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
    const { ayarlar, bilinen, yolculukta, saatVar } = ortam;
    const ios = Platform.OS === 'ios';
    const kart = [styles.kart, { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }];
    const ikiRekat = bicim(sayfa.rekatSayi, { n: 2 });
    const cizgi = <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: renkler.sinir }} />;
    const vakitler = bilinen.map((v) => s.vakit.adlar[v]).join(s.kaza.defter.listeAyirici);

    const dugme = (etiket: string, ikon: string, onPress: () => void, dolu: boolean) => (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={etiket}
            style={[
                styles.dugme,
                dolu
                    ? { backgroundColor: renkler.birincil }
                    : { backgroundColor: renkler.arkaplan, borderWidth: 1, borderColor: renkler.sinir },
            ]}
        >
            <FontAwesome5 name={ikon} size={15} color={dolu ? '#FFFFFF' : renkler.metin} solid />
            <Text style={{ marginLeft: 10, fontSize: 16, fontWeight: '700', color: dolu ? '#FFFFFF' : renkler.metin }}>{etiket}</Text>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: renkler.arkaplan }} edges={['bottom', 'left', 'right']}>
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
                {soru ? (
                    <View style={kart} testID="rekat-sorusu">
                        <Text style={[styles.baslik, { color: renkler.metin }]}>
                            {`${s.vakit.adlar[soru.vakit]}: ${bicim(sayfa.rekatSayi, { n: soru.rekat })}`}
                        </Text>
                        <Text style={[styles.aciklama, { color: renkler.metinIkincil, marginBottom: 14 }]}>{bicim(m.sor, { kildim })}</Text>
                        {dugme(kildim, 'check', () => void soruKildim().then(() => kisaBildirimGoster(kabulCumlesi(soru.tarih, soru.vakit))), true)}
                        <View style={{ height: 8 }} />
                        {dugme(s.genel.ortak.kapat, 'times', () => void soruyuKapat(), false)}
                    </View>
                ) : null}

                <View style={kart}>
                    <RekatSahnesi rekat={durum ? durum.rekat : null} beklenen={durum?.beklenen} sonuc={durum ? undefined : kabul?.rekat} />
                    {ortam.sayar ? (
                        <>
                            <View accessibilityLiveRegion="polite" style={{ marginTop: 16, marginBottom: 14 }}>
                                {durum?.sayiyor ? (
                                    <>
                                        {/* Sünnetler de sayılıyorsa hangisinde olduğu yazar; farz dışında üç rekâtlı tek namaz vitirdir. */}
                                        {ayarlar.sunnet ? (
                                            <Text style={[styles.bolum, { color: renkler.birincil }]}>
                                                {durum.farz ? sayfa.bolum.farz : durum.beklenen === 3 ? s.kaza.adlar.vitir : sayfa.bolum.sunnet}
                                            </Text>
                                        ) : null}
                                        <Text style={[styles.rekat, { color: renkler.metin }]}>{bicim(sayfa.rekat, { n: durum.rekat })}</Text>
                                    </>
                                ) : !durum && kabul ? (
                                    <>
                                        <Text style={[styles.dua, { color: renkler.metin }]}>{kabulDuasi(kabul.tarih, kabul.vakit)}</Text>
                                        <Text style={[styles.aciklama, { color: renkler.metinIkincil, textAlign: 'center' }]}>
                                            {`${s.vakit.adlar[kabul.vakit]}: ${s.vakit.durumKucuk.kilindi}`}
                                        </Text>
                                    </>
                                ) : (
                                    <Text style={[styles.aciklama, { color: renkler.metin, textAlign: 'center' }]}>{durum ? m.cebe : m.ozet}</Text>
                                )}
                            </View>
                            {durum
                                ? dugme(s.rekat.durdur, 'stop', () => void durdur(), false)
                                : dugme(m.say, 'play', () => void baslat(), true)}
                            {ios ? <Text style={[styles.not, { color: renkler.metinIkincil }]}>{m.kilit}</Text> : null}
                        </>
                    ) : (
                        <Text style={[styles.aciklama, { color: renkler.metin, textAlign: 'center', marginTop: 16 }]}>{m.algilayiciYok}</Text>
                    )}
                </View>

                {ortam.sayar || (saatVar && !ios) ? (
                    <View style={[kart, { paddingVertical: 6 }]}>
                        <AnahtarSatiri
                            ikon="clock"
                            baslik={ios ? m.otoIos : m.oto}
                            ozet={vakitler || (ayarlar.oto ? bicim(m.otoYok, { kildim }) : undefined)}
                            deger={ayarlar.oto}
                            onDegistir={(oto) => void guncelle({ oto })}
                            testID="rekat-oto"
                        />
                        {/* Apple Watch kendiliğinden sayma başlatamaz. */}
                        {ayarlar.oto && saatVar && !ios ? (
                            <View style={{ paddingBottom: 12 }}>
                                <SecenekListesi
                                    gorunum="cip"
                                    erisimEtiketi={ios ? m.otoIos : m.oto}
                                    secili={ayarlar.cihaz}
                                    onSec={(cihaz) => void guncelle({ cihaz })}
                                    secenekler={[
                                        { deger: 'telefon', etiket: s.cihaz.cihazlarim.buTelefon, ikon: 'mobile-alt' },
                                        { deger: 'saat', etiket: s.cihaz.cihazlarim.akilliSaat, ikon: 'stopwatch' },
                                    ]}
                                />
                            </View>
                        ) : null}
                        {cizgi}
                        <AnahtarSatiri
                            ikon="bell"
                            baslik={m.yanilinca}
                            deger={ayarlar.yanilinca}
                            onDegistir={(yanilinca) => void guncelle({ yanilinca })}
                        />
                        {cizgi}
                        <AnahtarSatiri
                            ikon="pray"
                            baslik={m.sunnet}
                            deger={ayarlar.sunnet}
                            onDegistir={(sunnet) => void guncelle({ sunnet })}
                        />
                        {cizgi}
                        <AnahtarSatiri
                            ikon="mosque"
                            baslik={sayfa.namaz.cuma}
                            ozet={ikiRekat}
                            deger={ayarlar.cuma}
                            onDegistir={(cuma) => void guncelle({ cuma })}
                        />
                        {yolculukta ? (
                            <>
                                {cizgi}
                                <AnahtarSatiri
                                    ikon="route"
                                    baslik={sayfa.namaz.yolculuk}
                                    ozet={ikiRekat}
                                    deger={ayarlar.seferi}
                                    onDegistir={(seferi) => void guncelle({ seferi })}
                                />
                            </>
                        ) : null}
                    </View>
                ) : null}

                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
                    <FontAwesome5 name="lock" size={13} color={renkler.metinIkincil} />
                    <Text style={[styles.aciklama, { flex: 1, marginLeft: 10, color: renkler.metinIkincil }]}>{m.gizlilik}</Text>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    kart: { borderRadius: 24, borderWidth: 1, padding: 16, marginBottom: 16 },
    dugme: { minHeight: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    baslik: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
    rekat: { fontSize: 34, fontWeight: '800', textAlign: 'center' },
    bolum: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
    dua: { fontSize: 24, fontWeight: '800', textAlign: 'center', marginBottom: 2 },
    aciklama: { fontSize: 14, lineHeight: 20 },
    not: { fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 10 },
});
