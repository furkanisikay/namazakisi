/** Tek vaktin seçimleri, alttan açılır. Yalnız dokunulan seçim ayrılır; gerisi ilk ekranı izler. */
import * as React from 'react';
import { Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { bicim } from '../../../core/dil/aktifDil';
import { saatMetni } from '../../../core/anaEkran/vakitAraligi';
import { OKUNABILIR_MAKS_GENISLIK_DP } from '../../../core/utils/ekranSinifi';
import {
    etkinVakitAyari,
    vakitFarki,
    VAKIT_NAMAZLARI,
    VARSAYILAN_OTO_DK,
    type EkNamaz,
    type RekatAyarlari,
    type RekatVakti,
    type VakitRekatAyari,
} from '../../../core/rekat/rekatAyarlari';
import type { VakitSaati } from '../../../domain/services/RekatServisi';
import { useMetin } from '../../hooks/useMetin';
import { useDonanimGeriTusu } from '../../hooks/useDonanimGeriTusu';
import { AnahtarSatiri } from '../ortak/AnahtarSatiri';
import { VakitIkonu } from '../ortak/VakitIkonu';
import { SayisalSecici } from '../common/SayisalSecici';
import { TitresimSecimi } from './TitresimSecimi';

export interface VakitPenceresiProps {
    vakit: RekatVakti;
    ayarlar: RekatAyarlari;
    saat?: VakitSaati;
    /** `null`: vakit yeniden öbürlerini izler. */
    onDegistir: (d: VakitRekatAyari | null) => void;
    onCuma: (cuma: boolean) => void;
    onKapat: () => void;
}

/** Vakitteki namazın adı: tek sünneti olan vakitte "ilk/son" denmez. */
export function namazAdi(vakit: RekatVakti, ad: EkNamaz | 'farz', s: ReturnType<typeof useMetin>): string {
    const { bolum } = s.rehber.sayfa;
    if (ad === 'farz') return bolum.farz;
    if (ad === 'vitir') return s.kaza.adlar.vitir;
    const tek = VAKIT_NAMAZLARI[vakit].filter(([a]) => a === 'ilk' || a === 'son').length === 1;
    return tek ? bolum.sunnet : ad === 'ilk' ? bolum.ilkSunnet : bolum.sonSunnet;
}

export const VakitPenceresi: React.FC<VakitPenceresiProps> = ({ vakit, ayarlar, saat, onDegistir, onCuma, onKapat }) => {
    const renkler = useRenkler();
    const s = useMetin();
    const m = s.rekat;
    const alt = useSafeAreaInsets().bottom;
    useDonanimGeriTusu(true, onKapat);

    const ogrenildi = saat?.ogrenilenDk !== undefined;
    const e = etkinVakitAyari(ayarlar, vakit, ogrenildi);
    /** Vakte dokunulmamışken kendiliğinden başlar mı? */
    const genel = etkinVakitAyari({ ...ayarlar, vakitler: {} }, vakit, ogrenildi);
    const genelOto = genel.oto || genel.camide;
    const dk = e.dk ?? saat?.ogrenilenDk ?? VARSAYILAN_OTO_DK;
    const rekat = (n: number) => bicim(s.rehber.sayfa.rekatSayi, { n });
    const kart = [styles.liste, { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }];
    const cizgi = <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: renkler.sinir }} />;
    const baslik = [styles.baslik, { color: renkler.metinIkincil }];

    return (
        <Modal visible animationType="slide" transparent statusBarTranslucent onRequestClose={onKapat}>
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                <TouchableWithoutFeedback onPress={onKapat} accessible={false}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                </TouchableWithoutFeedback>
                <View style={[styles.pencere, { backgroundColor: renkler.arkaplan }]} accessibilityViewIsModal>
                    <View style={[styles.tutamac, { backgroundColor: renkler.sinir }]} />
                    <View style={styles.ust}>
                        <View style={[styles.cip, { backgroundColor: renkler.birincil + '20' }]}>
                            <VakitIkonu kod={vakit} boyut={22} renk={renkler.birincil} />
                        </View>
                        <Text accessibilityRole="header" style={{ flex: 1, fontSize: 22, fontWeight: '700', color: renkler.metin }}>
                            {s.vakit.adlar[vakit]}
                        </Text>
                        <TouchableOpacity onPress={onKapat} activeOpacity={0.8} accessibilityRole="button" style={[styles.tamam, { backgroundColor: renkler.birincil }]}>
                            <Text style={{ fontSize: 15, fontWeight: '700', color: '#FFFFFF' }}>{s.takvim.sayfa.tamam}</Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: alt + 20 }}>
                        <Text style={baslik}>{m.zaman}</Text>
                        <TitresimSecimi yanilinca={e.yanilinca} onSec={(yanilinca) => onDegistir({ yanilinca })} />

                        <Text style={baslik}>{m.hangi}</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                            {VAKIT_NAMAZLARI[vakit].map(([ad, n]) => {
                                const secili = e.sayilir(ad);
                                const farz = ad === 'farz';
                                return (
                                    <TouchableOpacity
                                        key={ad}
                                        disabled={farz}
                                        onPress={() => !farz && onDegistir({ ek: { [ad]: !secili } })}
                                        activeOpacity={0.8}
                                        accessibilityRole="checkbox"
                                        accessibilityLabel={`${namazAdi(vakit, ad, s)}. ${rekat(n)}`}
                                        accessibilityState={{ checked: secili, disabled: farz }}
                                        style={[
                                            styles.namaz,
                                            {
                                                borderColor: farz ? 'transparent' : secili ? renkler.birincil : renkler.sinir,
                                                backgroundColor: secili ? renkler.birincil + '1A' : renkler.kartArkaplan,
                                            },
                                        ]}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            {secili ? <FontAwesome5 name="check" size={11} color={renkler.birincil} style={{ marginEnd: 5 }} /> : null}
                                            <Text style={[styles.namazAd, { color: secili ? renkler.metin : renkler.metinIkincil }]}>{namazAdi(vakit, ad, s)}</Text>
                                        </View>
                                        <Text style={{ fontSize: 13, textAlign: 'center', color: renkler.metinIkincil }}>
                                            {farz ? bicim(m.hep, { rekat: rekat(n) }) : rekat(n)}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <View style={kart}>
                            {vakit === 'ogle' ? (
                                <>
                                    <AnahtarSatiri
                                        ikon="mosque"
                                        baslik={s.rehber.sayfa.namaz.cuma}
                                        ozet={rekat(2)}
                                        deger={ayarlar.cuma}
                                        onDegistir={onCuma}
                                    />
                                    {cizgi}
                                </>
                            ) : null}
                            <AnahtarSatiri
                                ikon={Platform.OS === 'ios' ? 'bell' : 'clock'}
                                baslik={Platform.OS === 'ios' ? m.otoIos : m.oto}
                                deger={e.oto || e.camide}
                                onDegistir={(oto) =>
                                    onDegistir(oto ? { oto: genelOto ? undefined : true } : { oto: genelOto ? false : undefined, dk: undefined })
                                }
                                testID="rekat-vakit-oto"
                            />
                            {e.oto && saat ? (
                                <>
                                    {cizgi}
                                    <View style={styles.sure}>
                                        <View style={{ flex: 1, minWidth: 130 }}>
                                            <Text style={{ fontSize: 16, fontWeight: '600', color: renkler.metin }}>{m.sonra}</Text>
                                            <Text style={{ fontSize: 14, marginTop: 2, color: renkler.metinIkincil }}>
                                                {saatMetni(new Date(saat.giris + dk * 60_000))}
                                            </Text>
                                        </View>
                                        <SayisalSecici
                                            deger={dk}
                                            min={0}
                                            max={Math.max(0, saat.sureDk - 10)}
                                            adim={5}
                                            onChange={(yeni) => onDegistir({ dk: yeni })}
                                            renk={renkler.birincil}
                                            degerGenisligi={72}
                                            aciklama={m.sonra}
                                        />
                                    </View>
                                </>
                            ) : null}
                        </View>

                        {vakitFarki(ayarlar, vakit) ? (
                            <TouchableOpacity onPress={() => onDegistir(null)} activeOpacity={0.7} accessibilityRole="button" style={styles.ayni}>
                                <Text style={{ fontSize: 15, fontWeight: '600', textAlign: 'center', color: renkler.metin }}>{m.ayni}</Text>
                            </TouchableOpacity>
                        ) : null}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    pencere: {
        width: '100%',
        maxWidth: OKUNABILIR_MAKS_GENISLIK_DP,
        maxHeight: '90%',
        alignSelf: 'center',
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        paddingTop: 10,
    },
    tutamac: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
    ust: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
    cip: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    tamam: { minHeight: 44, borderRadius: 14, paddingHorizontal: 18, justifyContent: 'center' },
    baslik: { fontSize: 14, fontWeight: '600', marginTop: 16, marginBottom: 8, marginHorizontal: 6 },
    namaz: { flexGrow: 1, flexBasis: '22%', minWidth: 78, minHeight: 60, borderRadius: 16, borderWidth: 1.5, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
    namazAd: { fontSize: 14, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
    liste: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, marginTop: 14 },
    sure: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 10 },
    ayni: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, marginTop: 8 },
});
