/** Sabah sorusu (`useDunEksik`): dünden işaretsiz kalan vakit, tek tek ve tek dokunuşla. */
import * as React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRenkler } from '../../../core/theme';
import { namazAdiGoster } from '../../../core/constants/UygulamaSabitleri';
import { kabulDuasi } from '../../../core/samimiyet/kabulDuasi';
import { bicim } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import type { DunEksikDurumu, useDunEksik } from '../../hooks/useDunEksik';
import { DurumSeridi } from './DurumAlani';

interface Dugme {
    testID: string;
    metin: string;
    onPress: () => void;
}

const DugmeCifti: React.FC<{ birincil: Dugme; ikincil: Dugme }> = ({ birincil, ikincil }) => {
    const renkler = useRenkler();
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
            <TouchableOpacity
                testID={birincil.testID}
                onPress={birincil.onPress}
                accessibilityRole="button"
                style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: renkler.birincil, justifyContent: 'center', marginRight: 10 }}
            >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }}>{birincil.metin}</Text>
            </TouchableOpacity>
            <TouchableOpacity
                testID={ikincil.testID}
                onPress={ikincil.onPress}
                accessibilityRole="button"
                style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}
            >
                <Text style={{ color: renkler.metinIkincil, fontSize: 14 }}>{ikincil.metin}</Text>
            </TouchableOpacity>
        </View>
    );
};

export const DunEksikKarti: React.FC<{ durum: DunEksikDurumu; dunEksik: ReturnType<typeof useDunEksik> }> = ({ durum, dunEksik }) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.anaEkran.dunEksik;
    const { vakit } = durum;
    const gun = metinler.gununAyeti.sayfa.dun;
    const vakitAdi = namazAdiGoster(vakit);

    if (durum.tur === 'tamam') {
        return (
            <DurumSeridi
                testID="durum-dun-eksik-tamam"
                ikon="check"
                renk={renkler.birincil}
                baslik={kabulDuasi(dunEksik.dun, vakit)}
                metin={durum.gunTamam ? bicim(m.gunTamam, { gun }) : `${gun} · ${vakitAdi}`}
            />
        );
    }
    if (durum.tur === 'kaza') {
        return (
            <DurumSeridi
                testID="durum-dun-eksik-kaza"
                ikon="book"
                renk={renkler.birincil}
                baslik={`${gun} · ${bicim(metinler.kaza.oneri.kazasi, { kaza: vakitAdi })}`}
                alt={
                    <DugmeCifti
                        birincil={{ testID: 'dun-eksik-kazaya-ekle', metin: metinler.bildirim.eylem.kazayaEkle, onPress: () => void dunEksik.kazayaEkle(vakit) }}
                        ikincil={{ testID: 'dun-eksik-kapat', metin: metinler.anaEkran.durumAlani.simdiDegil, onPress: dunEksik.kapat }}
                    />
                }
            />
        );
    }
    return (
        <DurumSeridi
            testID="durum-dun-eksik"
            ikon="hourglass-half"
            renk={renkler.dikkat}
            baslik={bicim(metinler.bildirim.gunSonu.tekBaslik, { gun, vakit: vakitAdi })}
            metin={bicim(m.soru, { saat: dunEksik.kapanisSaati })}
            alt={
                <DugmeCifti
                    birincil={{ testID: 'dun-eksik-kildim', metin: metinler.vakit.eylem.kildim, onPress: () => void dunEksik.kildim(vakit).catch(() => undefined) }}
                    ikincil={{ testID: 'dun-eksik-kilmadim', metin: m.kilmadim, onPress: () => dunEksik.kilmadim(vakit) }}
                />
            }
        />
    );
};
