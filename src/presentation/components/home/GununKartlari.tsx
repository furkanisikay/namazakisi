/**
 * Güne özel ibadet kartları: bayram namazının saati, teşrik tekbirinin sözleri, teravih.
 * Uyarı değildir (uyarılar `DurumAlani`nda). `one` olan kart vakit kartının üstünde, dolu düğmeyle;
 * öbürü altında, "Kıldım" ile yarışmayan ikincil düğmeyle çizilir. Hangi kartın ne zaman görüneceği saf çekirdektedir (`core/ozelGun/gununKartlari`); burası yalnız çizer.
 */
import * as React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { bicim } from '../../../core/dil/aktifDil';
import { KOYU_METIN_ADAYI } from '../../../core/anaEkran/kildimDugmesiRenkleri';
import { okunurMetinRengi } from '../../../core/sade/sadeGorunum';
import { OKUMALAR, satirSesi } from '../../../core/rehber/okumalar';
import { diyanetTakvimiMi, tesrikOkunusu, type GununKarti } from '../../../core/ozelGun/gununKartlari';
import { TESRIK_VAKIT_SAYISI } from '../../../core/ozelGun/tesrik';
import { useMetin } from '../../hooks/useMetin';
import { BildirimModali } from '../common/BildirimModali';
import { harekePayi } from '../metin/harekePayi';
import { BayramSahnesi, TeravihSahnesi, TesrikSahnesi } from './GunSahneleri';

// Ses köprüsü tembel: ana ekran expo-audio'yu yalnız dinlenince yükler.
const sesServisi = () => require('../../../domain/services/RehberSesServisi') as typeof import('../../../domain/services/RehberSesServisi');

const Dugme: React.FC<{ ikon: string; metin: string; birincil: boolean; onPress: () => void; testID?: string }> = ({ ikon, metin, birincil, onPress, testID }) => {
    const renkler = useRenkler();
    const yazi = birincil ? okunurMetinRengi(renkler.birincil, [renkler.birincilMetin, KOYU_METIN_ADAYI]) : renkler.metin;
    return (
        <TouchableOpacity
            testID={testID}
            onPress={onPress}
            accessibilityRole="button"
            className="flex-row items-center justify-center rounded-xl px-4 py-2.5"
            style={{
                flex: 1,
                minHeight: 44,
                borderWidth: 1,
                borderColor: birincil ? renkler.birincil : renkler.sinir,
                backgroundColor: birincil ? renkler.birincil : renkler.arkaplan,
            }}
        >
            <FontAwesome5 name={ikon} size={14} color={birincil ? yazi : renkler.birincil} solid />
            <Text className="font-bold ml-2 shrink" style={{ fontSize: 15, color: yazi }}>
                {metin}
            </Text>
        </TouchableOpacity>
    );
};

const Kart: React.FC<{ children: React.ReactNode; testID: string }> = ({ children, testID }) => {
    const renkler = useRenkler();
    return (
        <View
            testID={testID}
            style={{ marginBottom: 16, padding: 16, borderRadius: 24, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.kartArkaplan }}
        >
            {children}
        </View>
    );
};

const NamazKarti: React.FC<{
    testID: string;
    baslik: string;
    saat?: string;
    gun?: string;
    notlar: string[];
    sahne: React.ReactNode;
    one: boolean;
    onAc: () => void;
}> = ({ testID, baslik, saat, gun, notlar, sahne, one, onAc }) => {
    const renkler = useRenkler();
    const m = useMetin().ozelGun;
    return (
        <Kart testID={testID}>
            <View className="flex-row items-center">
                <View style={{ flex: 1, marginEnd: 12 }}>
                    <Text accessibilityRole="header" style={{ fontSize: saat ? 15 : 18, fontWeight: '700', color: renkler.metin }}>
                        {baslik}
                    </Text>
                    {saat ? (
                        <View className="flex-row flex-wrap items-center" style={{ columnGap: 8 }}>
                            <Text style={{ fontSize: 34, fontWeight: '800', color: renkler.metin, fontVariant: ['tabular-nums'] }}>{saat}</Text>
                            {gun ? (
                                <View className="px-2.5 py-1 rounded-full" style={{ backgroundColor: renkler.birincil + '20' }}>
                                    <Text style={{ fontSize: 13, fontWeight: '700', color: renkler.metin }}>{gun}</Text>
                                </View>
                            ) : null}
                        </View>
                    ) : null}
                </View>
                {sahne}
            </View>
            {notlar.map((n) => (
                <Text key={n} style={{ fontSize: 14, lineHeight: 20, marginTop: 8, color: renkler.metin }}>
                    {n}
                </Text>
            ))}
            <View className="flex-row" style={{ marginTop: 12 }}>
                <Dugme testID={`${testID}-ac`} ikon="pray" birincil={one} metin={m.nasilKilinir} onPress={onAc} />
            </View>
        </Kart>
    );
};

const TesrikKarti: React.FC<{ sira: number; one: boolean }> = ({ sira, one }) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.ozelGun;
    const sayfa = metinler.rehber.sayfa;
    const [caliyor, setCaliyor] = React.useState(false);
    const [bilgi, setBilgi] = React.useState(false);
    const surum = React.useRef(0);
    const okunus = tesrikOkunusu();

    const sus = React.useCallback(() => {
        if (!surum.current) return;
        surum.current = 0;
        sesServisi().rehberKaydiSus();
    }, []);
    React.useEffect(() => sus, [sus]);

    const dinle = async () => {
        if (caliyor) {
            sus();
            setCaliyor(false);
            return;
        }
        const no = (surum.current = Date.now());
        setCaliyor(true);
        for (const satir of OKUMALAR.tesrik) {
            const sonuc = await sesServisi().rehberKaydiCal(satirSesi(satir));
            if (surum.current !== no) return; // kullanıcı durdurdu ya da kart kapandı
            if (sonuc !== 'bitti') break;
        }
        surum.current = 0;
        setCaliyor(false);
    };

    return (
        <Kart testID="gunun-karti-tesrik">
            <View className="flex-row items-center">
                <View style={{ flex: 1, marginEnd: 12 }}>
                    <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700', color: renkler.metin }}>
                        {m.tesrik}
                    </Text>
                    <Text style={{ fontSize: 14, lineHeight: 20, marginTop: 4, color: renkler.metin }}>{m.tesrikNeZaman}</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                    <TesrikSahnesi sira={sira} />
                    <Text style={{ fontSize: 12, fontWeight: '700', marginTop: 4, color: renkler.metin, fontVariant: ['tabular-nums'] }}>
                        {`${sira} / ${TESRIK_VAKIT_SAYISI}`}
                    </Text>
                </View>
            </View>
            <Text
                testID="tesrik-arapca"
                accessibilityLanguage="ar"
                style={{ fontSize: 23, lineHeight: 44, ...harekePayi(23), marginTop: 8, textAlign: 'center', writingDirection: 'rtl', color: renkler.metin }}
            >
                {OKUMALAR.tesrik.map((s) => s.ar).join(' ')}
            </Text>
            {okunus.length ? (
                <Text style={{ fontSize: 16, lineHeight: 24, marginTop: 4, fontWeight: '600', textAlign: 'center', color: renkler.metin }}>{okunus.join(', ')}</Text>
            ) : null}
            <View className="flex-row items-center" style={{ marginTop: 12, columnGap: 8 }}>
                <Dugme
                    testID="tesrik-dinle"
                    birincil={one}
                    ikon={caliyor ? 'stop' : 'volume-up'}
                    metin={caliyor ? sayfa.dugme.durdur : metinler.hatirlatma.akis.dinle}
                    onPress={() => void dinle()}
                />
                <TouchableOpacity
                    testID="tesrik-bilgi"
                    onPress={() => setBilgi(true)}
                    accessibilityRole="button"
                    accessibilityLabel={m.tesrik}
                    accessibilityHint={metinler.ortak.ayrintilariAcar}
                    className="w-11 h-11 rounded-xl items-center justify-center"
                    style={{ borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}
                >
                    <FontAwesome5 name="info-circle" size={18} color={renkler.birincil} />
                </TouchableOpacity>
            </View>
            <BildirimModali
                gorunur={bilgi}
                tip="bilgi"
                baslik={m.tesrik}
                mesaj={[
                    bicim(m.tesrikKural, { toplam: TESRIK_VAKIT_SAYISI }),
                    [sayfa.anlam.tekbir, sayfa.anlam.ilahYok, sayfa.anlam.elhamdulillah].join(' '),
                    ...(diyanetTakvimiMi() ? [] : [m.takvimNotu]),
                ].join('\n\n')}
                onKapat={() => setBilgi(false)}
            />
        </Kart>
    );
};

const GununKartlariIc: React.FC<{ kartlar: readonly GununKarti[]; onNamaz: (namaz: 'bayram' | 'teravih') => void }> = ({ kartlar, onNamaz }) => {
    const { ozelGun: m, rehber } = useMetin();
    return (
        <>
            {kartlar.map((k) => {
                if (k.tur === 'tesrik') return <TesrikKarti key={k.tur} sira={k.sira} one={k.one} />;
                const bayram = k.tur === 'bayram';
                return (
                    <NamazKarti
                        key={k.tur}
                        testID={`gunun-karti-${k.tur}`}
                        baslik={bayram ? m.bayramNamazi : rehber.sayfa.namaz.teravih}
                        saat={bayram ? k.saat : undefined}
                        gun={bayram && k.yarin ? m.yarin : undefined}
                        notlar={bayram ? [m.cemaatSaati, ...(diyanetTakvimiMi() ? [] : [m.takvimNotu])] : [rehber.sayfa.not.teravih]}
                        sahne={bayram ? <BayramSahnesi /> : <TeravihSahnesi />}
                        one={k.one}
                        onAc={() => onNamaz(k.tur)}
                    />
                );
            })}
        </>
    );
};

export const GununKartlari = React.memo(GununKartlariIc);
