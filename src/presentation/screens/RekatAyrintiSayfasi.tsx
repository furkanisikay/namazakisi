/** Rekât saymanın ayrıntılı ayarları: vakit vakit seçimler ve bütün vakitlerde geçerli olanlar. */
import * as React from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRenkler } from '../../core/theme';
import { bicim } from '../../core/dil/aktifDil';
import { saatMetni } from '../../core/anaEkran/vakitAraligi';
import { etkinVakitAyari, vakitAyariniDegistir, vakitFarki, VAKIT_NAMAZLARI, VARSAYILAN_OTO_DK, type RekatVakti } from '../../core/rekat/rekatAyarlari';
import { useMetin } from '../hooks/useMetin';
import { useRekatSayma } from '../hooks/useRekatSayma';
import { VakitIkonu } from '../components/ortak/VakitIkonu';
import { YonluIkon } from '../components/common/YonluIkon';
import { ParcaliSecici, type ParcaliSecenek } from '../components/hatirlatma/ParcaliSecici';
import { namazAdi, VakitPenceresi } from '../components/rekat/VakitPenceresi';

export const RekatAyrintiSayfasi: React.FC = () => {
    const renkler = useRenkler();
    const s = useMetin();
    const alt = useSafeAreaInsets().bottom;
    const m = s.rekat;
    const { ortam, guncelle, dene } = useRekatSayma();
    const [acik, setAcik] = React.useState<RekatVakti | null>(null);
    if (!ortam) return null;
    const { ayarlar, saatler, saatVar } = ortam;
    const ios = Platform.OS === 'ios';
    const ayirici = s.kaza.defter.listeAyirici;
    const kart = [styles.kart, { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }];
    const ust = (i: number) => (i ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: renkler.sinir } : null);

    const secim = <T extends string>(i: number, baslik: string, secili: T, onSec: (d: T) => void, secenekler: ParcaliSecenek<T>[]) => (
        <View style={[styles.secim, ust(i)]}>
            <Text style={[styles.ad, { color: renkler.metin, marginBottom: 8 }]}>{baslik}</Text>
            <ParcaliSecici boyut="buyuk" secili={secili} onSec={onSec} secenekler={secenekler} />
        </View>
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: renkler.arkaplan }} edges={['left', 'right']}>
            <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 28 + alt }}>
                <View style={kart}>
                    {(Object.keys(VAKIT_NAMAZLARI) as RekatVakti[]).map((v, i) => {
                        const saat = saatler[v];
                        const e = etkinVakitAyari(ayarlar, v, saat?.ogrenilenDk !== undefined);
                        const an = saat && saatMetni(new Date(saat.giris + (e.dk ?? saat.ogrenilenDk ?? VARSAYILAN_OTO_DK) * 60_000));
                        const satirlar = [
                            VAKIT_NAMAZLARI[v]
                                .filter(([ad]) => e.sayilir(ad))
                                .map(([ad, n]) => `${namazAdi(v, ad, s)} ${n}`)
                                .join(ayirici),
                            !e.oto ? null : an ? bicim(ios ? m.hatirlatir : m.kendi, { saat: an }) : null,
                            e.camide ? m.camide : e.oto ? null : m.siz,
                            e.yanilinca !== ayarlar.yanilinca ? (e.yanilinca ? m.fazla : m.her) : null,
                        ].filter((x): x is string => !!x);
                        const ayri = !!vakitFarki(ayarlar, v);
                        return (
                            <TouchableOpacity
                                key={v}
                                testID={`rekat-vakit-${v}`}
                                onPress={() => setAcik(v)}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel={[s.vakit.adlar[v], ...satirlar, ...(ayri ? [m.ayri] : [])].join('. ')}
                                style={[styles.satir, ust(i)]}
                            >
                                <View style={[styles.cip, { backgroundColor: renkler.birincil + '20' }]}>
                                    <VakitIkonu kod={v} boyut={21} renk={renkler.birincil} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.ad, { color: renkler.metin }]}>{s.vakit.adlar[v]}</Text>
                                    {satirlar.map((x) => (
                                        <Text key={x} style={{ fontSize: 14, lineHeight: 19, color: renkler.metinIkincil }}>
                                            {x}
                                        </Text>
                                    ))}
                                </View>
                                {ayri ? (
                                    <View style={[styles.rozet, { backgroundColor: renkler.birincil + '20' }]}>
                                        <Text style={{ fontSize: 13, fontWeight: '600', color: renkler.metin }}>{m.ayri}</Text>
                                    </View>
                                ) : null}
                                <YonluIkon name="chevron-right" size={13} color={renkler.metinIkincil} />
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <Text accessibilityRole="header" style={[styles.baslik, { color: renkler.metinIkincil }]}>
                    {m.ortak}
                </Text>
                <View style={kart}>
                    {secim(
                        0,
                        m.guc,
                        ayarlar.guc,
                        (guc) => {
                            dene(false, guc);
                            void guncelle({ guc });
                        },
                        [
                            { deger: 'hafif', etiket: s.hatirlatma.duzeyAdlari.hafif },
                            { deger: 'orta', etiket: m.orta },
                            { deger: 'guclu', etiket: m.guclu },
                        ]
                    )}
                    {/* Apple Watch kendiliğinden sayma başlatamaz. */}
                    {saatVar && !ios
                        ? secim(1, m.cihaz, ayarlar.cihaz, (cihaz) => void guncelle({ cihaz }), [
                              { deger: 'telefon', etiket: s.cihaz.cihazlarim.buTelefon, ikon: 'mobile-alt' },
                              { deger: 'saat', etiket: s.cihaz.cihazlarim.akilliSaat, ikon: 'stopwatch' },
                          ])
                        : null}
                    {secim(2, m.bitince, ayarlar.sor ? 'sor' : 'kildim', (d) => void guncelle({ sor: d === 'sor' }), [
                        { deger: 'kildim', etiket: m.kildimOlsun },
                        { deger: 'sor', etiket: m.sorsun },
                    ])}
                </View>
            </ScrollView>
            {acik ? (
                <VakitPenceresi
                    vakit={acik}
                    ayarlar={ayarlar}
                    saat={saatler[acik]}
                    onDegistir={(d) => {
                        if (d?.yanilinca !== undefined) dene(d.yanilinca, ayarlar.guc);
                        void guncelle({ vakitler: vakitAyariniDegistir(ayarlar, acik, d) });
                    }}
                    onCuma={(cuma) => void guncelle({ cuma })}
                    onKapat={() => setAcik(null)}
                />
            ) : null}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    kart: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 14 },
    satir: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
    secim: { paddingTop: 11, paddingBottom: 13 },
    cip: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    ad: { fontSize: 16, fontWeight: '600' },
    rozet: { borderRadius: 9, paddingHorizontal: 9, paddingVertical: 4 },
    baslik: { fontSize: 14, fontWeight: '600', marginTop: 18, marginBottom: 8, marginHorizontal: 6 },
});
