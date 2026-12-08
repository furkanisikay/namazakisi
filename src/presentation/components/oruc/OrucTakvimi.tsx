/**
 * Oruç günleri takvimi (issue #426): sekiz haftalık, pazartesiyle başlayan ızgara.
 * Hücre durumları ve dokunma kuralı saf çekirdekte (`core/oruc/orucTakvimi.ts`).
 */
import * as React from 'react';
import { memo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRenkler } from '../../../core/theme';
import { bicim } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import type { OrucHucreDurumu, OrucHucresi } from '../../../core/oruc/orucTakvimi';

interface Props {
    hucreler: readonly OrucHucresi[];
    onDokun: (iso: string) => void;
}

export const OrucTakvimi: React.FC<Props> = memo(({ hucreler, onDokun }) => {
    const renkler = useRenkler();
    const sozluk = useMetin();
    const m = sozluk.oruc;
    const t = sozluk.tarih;

    const durumMetni: Record<OrucHucreDurumu, string> = {
        gecmis: m.durumYok,
        bayram: m.durumBayram,
        secilen: m.durumSecilen,
        otomatik: m.durumOtomatik,
        haric: m.durumHaric,
        yok: m.durumYok,
    };

    const haftalar: OrucHucresi[][] = [];
    for (let i = 0; i < hucreler.length; i += 7) haftalar.push(hucreler.slice(i, i + 7));

    return (
        <View testID="oruc-takvimi">
            <View className="flex-row mb-1">
                {t.haftaHarfleri.map((h) => (
                    <Text key={h} className="flex-1 text-center text-xs" style={{ color: renkler.metinIkincil }}>
                        {h}
                    </Text>
                ))}
            </View>
            {haftalar.map((hafta) => (
                <View key={hafta[0].iso} className="flex-row">
                    {hafta.map((h) => {
                        const pasif = h.durum === 'gecmis' || h.durum === 'bayram';
                        const dolu = h.durum === 'secilen';
                        const tonlu = h.durum === 'otomatik';
                        const metinRengi = dolu
                            ? '#FFFFFF'
                            : tonlu
                              ? renkler.birincil
                              : pasif || h.durum === 'haric'
                                ? renkler.metinIkincil
                                : renkler.metin;
                        const tarih = bicim(t.uzun, { gun: h.gun, ay: t.aylar[h.ay], yil: h.iso.slice(0, 4) });
                        return (
                            <TouchableOpacity
                                key={h.iso}
                                testID={`oruc-gun-${h.iso}`}
                                disabled={pasif}
                                onPress={() => onDokun(h.iso)}
                                accessibilityRole="button"
                                accessibilityLabel={bicim(m.gunErisim, { tarih, durum: durumMetni[h.durum] })}
                                accessibilityState={{ disabled: pasif, selected: dolu || tonlu }}
                                style={{ flex: 1, minHeight: 44, padding: 2 }}
                            >
                                <View
                                    style={{
                                        flex: 1,
                                        borderRadius: 12,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: dolu ? renkler.birincil : tonlu ? `${renkler.birincil}20` : 'transparent',
                                        borderWidth: h.bugunMu ? 2 : h.durum === 'haric' ? 1.5 : 0,
                                        borderStyle: h.durum === 'haric' && !h.bugunMu ? 'dashed' : 'solid',
                                        borderColor: h.bugunMu ? renkler.birincil : renkler.metinIkincil,
                                        opacity: h.durum === 'gecmis' ? 0.4 : 1,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: metinRengi,
                                            fontSize: 15,
                                            fontWeight: dolu || tonlu ? '700' : '400',
                                            textDecorationLine: h.durum === 'bayram' || h.durum === 'haric' ? 'line-through' : 'none',
                                        }}
                                    >
                                        {h.gun}
                                    </Text>
                                    {h.gun === 1 && (
                                        <Text style={{ color: metinRengi, fontSize: 9, marginTop: -2 }}>{t.aylarKisa[h.ay]}</Text>
                                    )}
                                    {h.durum === 'bayram' && (
                                        <View
                                            style={{ width: 4, height: 4, borderRadius: 2, marginTop: 1, backgroundColor: renkler.durum.dikkat }}
                                        />
                                    )}
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            ))}

            {/* İşaret açıklaması */}
            <View className="flex-row flex-wrap mt-3" style={{ gap: 12 }}>
                <Isaret renk={renkler.birincil} etiket={m.isaretSecilen} />
                <Isaret renk={`${renkler.birincil}20`} etiket={m.isaretOtomatik} />
                <Isaret renk="transparent" kenar={{ renk: renkler.metinIkincil, kesik: true }} etiket={m.isaretHaric} />
                <Isaret renk="transparent" kenar={{ renk: renkler.birincil, kesik: false }} etiket={sozluk.anaEkran.baslik.bugun} />
                <Isaret renk={renkler.durum.dikkat} etiket={m.isaretBayram} nokta />
            </View>
        </View>
    );
});
OrucTakvimi.displayName = 'OrucTakvimi';

const Isaret: React.FC<{ renk: string; etiket: string; nokta?: boolean; kenar?: { renk: string; kesik: boolean } }> = ({
    renk,
    etiket,
    nokta,
    kenar,
}) => {
    const renkler = useRenkler();
    return (
        <View className="flex-row items-center">
            <View
                style={{
                    width: nokta ? 6 : 14,
                    height: nokta ? 6 : 14,
                    borderRadius: nokta ? 3 : 4,
                    backgroundColor: renk,
                    borderWidth: kenar ? 1.5 : 0,
                    borderStyle: kenar?.kesik ? 'dashed' : 'solid',
                    borderColor: kenar?.renk,
                    marginRight: 6,
                }}
            />
            <Text className="text-xs" style={{ color: renkler.metinIkincil }}>
                {etiket}
            </Text>
        </View>
    );
};
