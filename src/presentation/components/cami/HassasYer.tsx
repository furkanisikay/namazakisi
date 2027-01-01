/**
 * Eklenen yerin "Hassas algılama" seçeneği: anahtar + telefonun neye bakacağı (Konum, Wi-Fi, Kat)
 * ve yerin tanıtılması. Seçimlerin sonucunu üstteki `BinaSahnesi` gösterir.
 *
 * Karar ve ölçüm native'dedir (`HassasIzleyici`); burada yalnız seçim yazılır, durum okunur.
 */
import * as React from 'react';
import { Animated, Linking, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import type { HassasSecimi } from '../../../core/cami/camiTipleri';
import { bicim } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { Anahtar } from '../common/Anahtar';
import { DurumSatiri } from '../ortak/DurumSatiri';
import { hassasHatirlat, hassasTanit, hassasUnut, type HassasTanitmaSonucu, type HassasYerDurumu } from '../../../../modules/expo-cami-geofence/src';

export const HASSAS_VARSAYILAN: HassasSecimi = { wifi: true, kat: true };
/** Tanıtma en çok bu kadar sürer (basınç + ağ taraması); düğmenin dolumu buna göredir. */
const TANITMA_MS = 8500;
const OGRENME_GIRISI = 3;

interface SecimProps {
    secim: HassasSecimi | undefined;
    basincVar: boolean;
    onDegistir: (yeni: HassasSecimi | undefined) => void;
}

/** Anahtar satırı + üç kutu + seçimin tek cümlelik sonucu. */
export const HassasSecici: React.FC<SecimProps> = ({ secim, basincVar, onDegistir }) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.cami.hassas;
    const kat = !!secim?.kat && basincVar;
    const kutular: { id: 'konum' | 'wifi' | 'kat'; ikon: string; ad: string; is: string; acik: boolean; yok?: boolean }[] = [
        { id: 'konum', ikon: 'map-marker-alt', ad: metinler.ayarlar.aramaGruplari.konum, is: m.konumIs, acik: true },
        { id: 'wifi', ikon: 'wifi', ad: 'Wi-Fi', is: m.wifiIs, acik: !!secim?.wifi },
        { id: 'kat', ikon: 'layer-group', ad: m.kat, is: basincVar ? m.katIs : m.katYok, acik: kat, yok: !basincVar },
    ];
    return (
        <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56 }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: renkler.metin }}>{m.baslik}</Text>
                    <Text style={{ fontSize: 14, marginTop: 2, color: renkler.metinIkincil }}>{basincVar ? m.aciklama : m.wifiIs}</Text>
                </View>
                <Anahtar
                    testID="hassas-anahtar"
                    value={!!secim}
                    onValueChange={(v) => onDegistir(v ? HASSAS_VARSAYILAN : undefined)}
                    trackColor={{ false: renkler.sinir, true: renkler.birincil + '80' }}
                    thumbColor={secim ? renkler.birincil : renkler.kartArkaplan}
                    accessibilityLabel={m.baslik}
                />
            </View>
            {secim ? (
                <>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                        {kutular.map((k) => {
                            const sabit = k.id === 'konum';
                            return (
                                <TouchableOpacity
                                    key={k.id}
                                    testID={`hassas-${k.id}`}
                                    disabled={sabit || k.yok}
                                    activeOpacity={0.7}
                                    onPress={() => (k.id === 'wifi' ? onDegistir({ ...secim, wifi: !secim.wifi }) : onDegistir({ ...secim, kat: !secim.kat }))}
                                    accessibilityRole={sabit ? 'text' : 'checkbox'}
                                    accessibilityState={sabit ? undefined : { checked: k.acik, disabled: !!k.yok }}
                                    accessibilityLabel={`${k.ad}, ${k.is}`}
                                    style={{
                                        flex: 1,
                                        alignItems: 'center',
                                        paddingVertical: 11,
                                        paddingHorizontal: 6,
                                        borderRadius: 18,
                                        borderWidth: 1.5,
                                        borderStyle: k.yok ? 'dashed' : 'solid',
                                        // Konum kapatılamaz: dolu ama çerçevesiz durur, basılabilir görünmez.
                                        borderColor: sabit ? 'transparent' : k.acik ? renkler.birincil : renkler.sinir,
                                        backgroundColor: k.acik ? renkler.birincil + '1F' : 'transparent',
                                    }}
                                >
                                    <FontAwesome5 name={k.ikon} size={19} color={k.acik ? renkler.birincil : renkler.metinIkincil} solid />
                                    <Text style={{ fontSize: 15, fontWeight: '600', marginTop: 6, textAlign: 'center', color: k.yok ? renkler.metinIkincil : renkler.metin }}>{k.ad}</Text>
                                    <Text style={{ fontSize: 13, textAlign: 'center', color: renkler.metinIkincil }}>{k.is}</Text>
                                    {k.acik ? (
                                        <FontAwesome5 name="check" size={11} color={renkler.birincil} solid style={{ position: 'absolute', right: 9, top: 9 }} />
                                    ) : null}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                    <Text accessibilityLiveRegion="polite" testID="hassas-sonuc" style={{ fontSize: 14, marginTop: 10, color: renkler.metinIkincil }}>
                        {secim.wifi && kat ? m.sonucTam : `${secim.wifi ? m.sonucWifi : kat ? m.sonucKat : m.sonucHic} ${m.vakitteBir}`}
                    </Text>
                </>
            ) : null}
        </View>
    );
};

const AnaDugme: React.FC<{ ikon?: string; etiket: string; onPress: () => void; mesgul?: boolean; testID?: string }> = ({ ikon, etiket, onPress, mesgul, testID }) => {
    const renkler = useRenkler();
    const azalt = useHareketAzalt();
    const dolum = React.useRef(new Animated.Value(0)).current;
    React.useEffect(() => {
        if (!mesgul || azalt) return;
        dolum.setValue(0);
        const a = Animated.timing(dolum, { toValue: 1, duration: TANITMA_MS, useNativeDriver: true });
        a.start();
        return () => a.stop();
    }, [mesgul, azalt, dolum]);
    return (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            disabled={mesgul}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={etiket}
            accessibilityState={{ disabled: !!mesgul, busy: !!mesgul }}
            style={{ minHeight: 52, borderRadius: 16, marginTop: 12, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: renkler.birincil }}
        >
            {mesgul && !azalt ? (
                <Animated.View
                    style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.2)', transformOrigin: 'left', transform: [{ scaleX: dolum }] }}
                />
            ) : null}
            {ikon ? <FontAwesome5 name={ikon} size={16} color={renkler.birincilMetin} solid style={{ marginRight: 10 }} /> : null}
            <Text style={{ fontSize: 16, fontWeight: '700', color: renkler.birincilMetin }}>{etiket}</Text>
        </TouchableOpacity>
    );
};

const YanDugme: React.FC<{ ikon: string; etiket: string; onPress: () => void; testID?: string }> = ({ ikon, etiket, onPress, testID }) => {
    const renkler = useRenkler();
    return (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={etiket}
            style={{ minHeight: 48, marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
        >
            <FontAwesome5 name={ikon} size={14} color={renkler.birincil} solid style={{ marginRight: 9 }} />
            <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{etiket}</Text>
        </TouchableOpacity>
    );
};

interface TanitmaProps {
    yerId: string;
    ad: string;
    secim: HassasSecimi;
    basincVar: boolean;
    durum: HassasYerDurumu | undefined;
    /** Kişi belli ki uzakta: "Şu an içindeyim" önerilmez. */
    uzak: boolean;
    /** Native durum değişti: ekran yeniden okusun. */
    onDegisti: () => Promise<unknown>;
    onMesgul?: (mesgul: boolean) => void;
}

/** Yerin tanıtılması: içindeyken tek dokunuş ya da gidince hatırlatma. Tanınmış yerde "Yeniden tanıtın". */
export const HassasTanitma: React.FC<TanitmaProps> = ({ yerId, ad, secim, basincVar, durum, uzak, onDegisti, onMesgul }) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.cami.hassas;
    const [mesgul, setMesgul] = React.useState(false);
    const [sonuc, setSonuc] = React.useState<HassasTanitmaSonucu | null>(null);
    const [taze, setTaze] = React.useState(false);
    /** Tanınmış yer yeniden tanıtılıyor: eski bilgi, yenisi öğrenilene dek durur. */
    const [yeniden, setYeniden] = React.useState(false);

    const tanit = async () => {
        setMesgul(true);
        onMesgul?.(true);
        setSonuc(null);
        const s = await hassasTanit(yerId);
        await onDegisti().catch(() => undefined);
        setMesgul(false);
        onMesgul?.(false);
        setSonuc(s);
        setTaze(s === 'tamam');
        if (s === 'tamam') setYeniden(false);
    };
    const hatirlat = async (acik: boolean) => {
        await hassasHatirlat(yerId, acik);
        await onDegisti().catch(() => undefined);
    };
    const unut = async () => {
        await hassasUnut(yerId);
        setTaze(false);
        setSonuc(null);
        await onDegisti().catch(() => undefined);
    };

    if (mesgul) {
        return (
            <View>
                <AnaDugme testID="hassas-taniniyor" etiket={m.taniniyor} onPress={() => undefined} mesgul />
                <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, marginTop: 10, textAlign: 'center', color: renkler.metinIkincil }}>{m.cebinize}</Text>
            </View>
        );
    }

    if (durum?.tanitildi && !yeniden) {
        const tam = secim.wifi && secim.kat && basincVar;
        const giris = Math.min(durum.girisSayisi, OGRENME_GIRISI);
        // Kendiliğinden açılana dek ne beklendiği görünür kalır; öğrenme bitince satır da kalkar.
        const satir = taze || (tam && giris < OGRENME_GIRISI);
        return (
            <View>
                {satir ? (
                    <View testID="hassas-tanindi" accessibilityLiveRegion="polite" style={{ marginTop: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <FontAwesome5 name="check" size={15} color={renkler.birincil} solid style={{ marginRight: 9 }} />
                            <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: renkler.metin }}>{bicim(m.tanindi, { ad })}</Text>
                            {tam ? (
                                <View style={{ flexDirection: 'row', gap: 6 }} importantForAccessibility="no-hide-descendants">
                                    {[0, 1, 2].map((i) => (
                                        <View
                                            key={i}
                                            style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: renkler.birincil, backgroundColor: i < giris ? renkler.birincil : 'transparent' }}
                                        />
                                    ))}
                                </View>
                            ) : null}
                        </View>
                        {tam ? <Text style={{ fontSize: 14, marginTop: 4, color: renkler.metinIkincil }}>{m.ilkUc}</Text> : null}
                    </View>
                ) : null}
                {taze ? (
                    <>
                        <AnaDugme testID="hassas-tamam" etiket={metinler.takvim.bilesen.tamam} onPress={() => setTaze(false)} />
                        <YanDugme testID="hassas-degildim" ikon="undo" etiket={m.icindeDegilim} onPress={() => void unut()} />
                    </>
                ) : (
                    <YanDugme testID="hassas-yeniden" ikon="redo" etiket={m.yeniden} onPress={() => setYeniden(true)} />
                )}
            </View>
        );
    }

    return (
        <View>
            {sonuc === 'wifiYok' ? (
                <DurumSatiri
                    testID="hassas-wifi-yok"
                    style={{ marginTop: 10 }}
                    durum={{ tip: 'uyari', metin: m.wifiAcin, eylem: 'uygulamaAyarlari', eylemEtiketi: metinler.ortak.ayarlariAcin }}
                    // Panel uygulamanın üstünde açılır, kişi ekrandan çıkmaz; yoksa ayar sayfası.
                    onEylem={() => Linking.sendIntent('android.settings.panel.action.WIFI')
                        .catch(() => Linking.sendIntent('android.settings.WIFI_SETTINGS'))
                        .catch(() => undefined)}
                />
            ) : sonuc === 'hata' ? (
                <Text accessibilityLiveRegion="assertive" style={{ fontSize: 14, marginTop: 10, color: renkler.metin }}>{bicim(m.taninmadi, { ad })}</Text>
            ) : null}
            {durum?.hatirlat ? (
                <View testID="hassas-hatirlatacak" style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
                    <FontAwesome5 name="bell" size={16} color={renkler.birincil} solid style={{ marginRight: 12 }} />
                    <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '600', color: renkler.metin }}>{m.hatirlatacak}</Text>
                        <Text style={{ fontSize: 14, color: renkler.metinIkincil }}>{m.dokunun}</Text>
                    </View>
                </View>
            ) : (
                <Text style={{ fontSize: 14, marginTop: 4, color: renkler.metinIkincil }}>{m.dokunun}</Text>
            )}
            {uzak && !yeniden ? null : <AnaDugme testID="hassas-icindeyim" ikon="mosque" etiket={m.icindeyim} onPress={() => void tanit()} />}
            {yeniden ? (
                <YanDugme testID="hassas-yeniden-vazgec" ikon="undo" etiket={metinler.ortak.vazgecin} onPress={() => setYeniden(false)} />
            ) : durum?.hatirlat ? (
                <YanDugme testID="hassas-hatirlatma-vazgec" ikon="undo" etiket={metinler.ortak.vazgecin} onPress={() => void hatirlat(false)} />
            ) : uzak ? (
                <AnaDugme testID="hassas-hatirlat" ikon="bell" etiket={m.hatirlatin} onPress={() => void hatirlat(true)} />
            ) : (
                <YanDugme testID="hassas-hatirlat" ikon="bell" etiket={m.hatirlatin} onPress={() => void hatirlat(true)} />
            )}
        </View>
    );
};
