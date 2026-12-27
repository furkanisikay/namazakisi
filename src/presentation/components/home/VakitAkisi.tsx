import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { VakitIkonu, vakitIkonKodu } from '../ortak/VakitIkonu';
import { TAM_GUN_METNI } from '../../../core/samimiyet/kabulDuasi';
import { useRenkler } from '../../../core/theme';
import { Namaz } from '../../../core/types';
import { NamazAdi } from '../../../core/constants/UygulamaSabitleri';
import { PUAN_DEGERLERI } from '../../../core/types/SeriTipleri';
import { namazGorunenAdi } from '../../../core/utils/cumaYardimcisi';
import { NAMAZ_DURUMLARI, NAMAZ_DURUMLARI_KUCUK, namazDurumuSec } from '../../../core/vakit/durumSozlugu';
import { bicim, sayili } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { vakitGectiMi } from '../../../core/utils/gunNavigasyonYardimcisi';
import { ISOTarihiDateNesnesiNeCevir } from '../../../core/utils/TarihYardimcisi';
import type { NafileZincirSatiri as NafileSatiri } from '../../../core/nafile/nafileZinciri';
import { NafileZincirSatiri } from './NafileZincirSatiri';

interface VakitAkisiProps {
    namazlar: (Namaz & { saat: string })[];
    suankiVakitAdi: string;
    tamamlananSayisi: number;
    toplamSayi: number;
    onVakitTikla: (namazAdi: string, tamamlandi: boolean) => void;
    aktifGunMu?: boolean;
    /** İleriki bir gün: vakitler yalnız görünür, hiçbiri işaretlenemez ("Henüz girmedi"). */
    gelecekGunMu?: boolean;
    /** Aktif vakit kilitli mi (orn: gunes/kerahat vaktinde ogle kilitleniyor) */
    kilitli?: boolean;
    /**
     * GOSTERILEN gunun YEREL tarihi, ISO dizesi (`YYYY-MM-DD`). ZORUNLU: hem cuma
     * etiketi hem de "vakit girdi mi" hesabi buna gore yapilir (`new Date()` DEGIL).
     * Gece yarisindan sonra yatsi surerken aktif gun DUNDUR — bu prop atlanirsa
     * dunun vakitleri "gelecek" sanilir ve isaretleme kilitlenir (yasanmis bug).
     *
     * Neden `Date` degil dize: ana ekran geri sayim yuzunden SANIYEDE BIR cizilir;
     * her render'da yeni bir `Date` nesnesi gecmek React.memo'nun sig karsilastirmasini
     * her seferinde kiriyordu. Dize degerce karsilastirilir, Date'e donusum icerde
     * `useMemo` ile yapilir.
     */
    gunTarihiIso: string;
    /** Cuma hatirlatmasi acikken cuma gunu ogle "Cuma" olarak GOSTERILIR (salt etiket). */
    cumaEtiketi?: boolean;
    /**
     * Nafile vakitleri (issue #77): her biri kendi farzının ARDINA girer. Dizi
     * çağıranda DAKİKA anahtarıyla `useMemo`'lanmalı (ana ekran saniyede bir çizilir).
     */
    nafileSatirlari?: NafileSatiri[];
    /** Verilirse başlık satırında "Namaz rehberi" bağlantısı görünür; süren vakit kılınınca "Tesbihat" olur (sabit referans verin). */
    onRehber?: (namaz?: 'tesbihat') => void;
}

const getVakitIkonu = (vakit: string): string => {
    switch (vakit) {
        case NamazAdi.Sabah: return 'cloud-sun';
        case NamazAdi.Gunes: return 'sun';
        case NamazAdi.Ogle: return 'sun';
        case NamazAdi.Ikindi: return 'cloud-sun';
        case NamazAdi.Aksam: return 'moon';
        case NamazAdi.Yatsi: return 'star';
        default: return 'mosque';
    }
};

export const VakitAkisi = React.memo<VakitAkisiProps>(({
    namazlar,
    suankiVakitAdi,
    tamamlananSayisi,
    toplamSayi,
    onVakitTikla,
    aktifGunMu = false,
    gelecekGunMu = false,
    kilitli = false,
    gunTarihiIso,
    cumaEtiketi = false,
    nafileSatirlari,
    onRehber
}) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.anaEkran.akis;
    // Yerel tarih (UTC degil) — `new Date('YYYY-MM-DD')` kullanma (AGENTS.md).
    const gunTarihi = React.useMemo(() => ISOTarihiDateNesnesiNeCevir(gunTarihiIso), [gunTarihiIso]);

    // Güneş bir namaz vakti değildir, akışta gösterilmez. Zincirin ilk/son halkası ve
    // bağlantı komşuları bu GÖRÜNEN listeye göre hesaplanır.
    const gorunenNamazlar = namazlar.filter(n => (n.namazAdi as string) !== NamazAdi.Gunes);
    const tesbihatSirasi = gorunenNamazlar.some(n => n.namazAdi === suankiVakitAdi && n.tamamlandi === true);
    const ulasildiMi = (n: Namaz) => n.tamamlandi === true || n.namazAdi === suankiVakitAdi;
    /**
     * i ile i+1 arasındaki bağlantı dolu (yeşil) mu: i kılındı VE i+1'e ulaşıldı
     * (kılındı ya da şu anki vakit). Aynı bağlantının iki yarısı (i'nin altı, i+1'in
     * üstü) bu tek kuraldan beslenir; yarı yeşil yarı gri bağlantı oluşamaz.
     */
    const baglantiDoluMu = (i: number) =>
        i + 1 < gorunenNamazlar.length &&
        gorunenNamazlar[i].tamamlandi === true &&
        ulasildiMi(gorunenNamazlar[i + 1]);

    return (
        <View className="flex-1">
            {/* Başlık ve İlerleme: çoğu dilde üçü bir satıra sığmaz, bağlantı alt satıra iner */}
            <View className="flex-row flex-wrap items-center gap-x-3 mb-4 px-2">
                <Text className="font-bold text-lg grow shrink" style={{ color: renkler.metin }}>
                    {m.baslik}
                </Text>
                <View className="px-2 py-1 rounded" style={{ backgroundColor: renkler.arkaplan }}>
                    <Text className="text-xs font-bold" style={{ color: renkler.metinIkincil }}>
                        {bicim(m.ilerleme, { kilinan: tamamlananSayisi, toplam: toplamSayi })}
                    </Text>
                </View>
                {onRehber ? (
                    <TouchableOpacity
                        onPress={() => onRehber(tesbihatSirasi ? 'tesbihat' : undefined)}
                        accessibilityRole="button"
                        className="flex-row items-center min-h-[44px] shrink"
                    >
                        <FontAwesome5 name="pray" size={14} color={renkler.birincil} />
                        <Text className="text-sm font-semibold ml-2 shrink" style={{ color: renkler.birincil }}>
                            {tesbihatSirasi ? metinler.rehber.sayfa.namaz.tesbihat : metinler.rehber.baslik}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            {/* Zincir: solda giriş saati, ortada halka + bağlantı çizgisi, sağda kart.
                Çizgi TEK parça değil — her satır halkasının üstünü ve altını kendi çizer.
                Böylece kart yüksekliği ne olursa olsun çizgi halkanın ortasından geçer. */}
            <View>
                {gorunenNamazlar.map((namaz, index) => {
                    const aktifMi = namaz.namazAdi === suankiVakitAdi;
                    const tamamlandi = namaz.tamamlandi === true; // undefined veya false durumunda false
                    const vakitIkonu = getVakitIkonu(namaz.namazAdi);
                    const ikonKodu = vakitIkonKodu(namaz.namazAdi);

                    // Vakit gecti mi kontrolu (sadece aktif gun icin) — saat GOSTERILEN
                    // gunun takvim gunune kurulur, `new Date()`in gunune DEGIL.
                    const gecmisMi = aktifGunMu ? vakitGectiMi(namaz.saat, gunTarihi, new Date()) : !gelecekGunMu;
                    const gelecekMi = !gecmisMi && !aktifMi;
                    // Aktif vakit kilitliyse (orn: gunes/kerahat vaktinde ogle) de pasif olarak isaretle
                    const pasifMi = gelecekMi || (aktifMi && kilitli);
                    const aktifVeAcik = aktifMi && !pasifMi;

                    let opacity = 1;
                    if (pasifMi) {
                        opacity = 0.4;
                    } else if (tamamlandi) {
                        opacity = 0.6;
                    }

                    const ustBaglantiDolu = index > 0 && baglantiDoluMu(index - 1);
                    const altBaglantiDolu = baglantiDoluMu(index);
                    const sonMu = index === gorunenNamazlar.length - 1;
                    const ardindakiNafileler = (nafileSatirlari ?? []).filter((n) => n.ardindan === namaz.namazAdi);

                    // SALT GORUNUM: kimlik (`namaz.namazAdi`) her yerde ayni kalir —
                    // key, aktif-vakit eslesmesi ve toggle ham adi kullanir.
                    const gorunenAd = namazGorunenAdi(namaz.namazAdi, gunTarihi, cumaEtiketi);
                    // Durum dili tek sözlükten (Kılındı / Vakti geldi / Henüz girmedi): vakti gelmemiş
                    // ya da şu an kilitli (güneş → öğle) olan "henüz girmedi", girmiş/geçmiş olan "vakti geldi".
                    // Vakti ÇIKMIŞ: geçmiş günün her vakti; aktif günde girişi geçmiş ama şu anki
                    // olmayan vakit (ör. öğle sürerken sabah). → "Kılınmadı".
                    const vaktiCikti = !aktifMi && gecmisMi;
                    const durum = namazDurumuSec(tamamlandi, !pasifMi, vaktiCikti);
                    // Cemaatle kılınan satır durumunu öyle söyler (simge saf olur).
                    const cemaatli = tamamlandi && namaz.cemaatle === true;
                    const durumMetni = cemaatli ? metinler.vakit.cemaatleKilindi : NAMAZ_DURUMLARI[durum].etiket;
                    const durumEtiketi = cemaatli ? metinler.vakit.cemaatleKilindi : NAMAZ_DURUMLARI_KUCUK[durum];

                    return (
                        <React.Fragment key={namaz.namazAdi}>
                            <TouchableOpacity
                                className="flex-row items-stretch"
                                activeOpacity={0.7}
                                onPress={() => onVakitTikla(namaz.namazAdi, !namaz.tamamlandi)}
                                disabled={pasifMi}
                                accessibilityRole="button"
                                accessibilityLabel={
                                    namaz.saat
                                        ? bicim(m.vakitSaatErisim, { ad: gorunenAd, saat: namaz.saat, durum: durumEtiketi })
                                        : bicim(m.vakitErisim, { ad: gorunenAd, durum: durumEtiketi })
                                }
                            >
                                {/* Giriş saati — sağa hizalı, eşit genişlikli rakam: iki nokta alt alta durur */}
                                <View className="w-12 justify-center items-end" style={{ opacity }}>
                                    <Text
                                        className="text-base font-bold"
                                        style={{ color: renkler.metin, fontVariant: ['tabular-nums'] }}
                                    >
                                        {namaz.saat}
                                    </Text>
                                </View>

                                {/* Halka + bağlantı çizgisi */}
                                <View className="w-10 mx-2 items-center justify-center">
                                    {index > 0 && (
                                        <View
                                            testID={`baglanti-ust-${namaz.namazAdi}`}
                                            className="absolute top-0 w-0.5"
                                            style={{ height: '50%', backgroundColor: ustBaglantiDolu ? renkler.durum.basarili : renkler.sinir }} />
                                    )}
                                    {(!sonMu || ardindakiNafileler.length > 0) && (
                                        <View
                                            testID={`baglanti-alt-${namaz.namazAdi}`}
                                            className="absolute bottom-0 w-0.5"
                                            style={{ height: '50%', backgroundColor: altBaglantiDolu ? renkler.durum.basarili : renkler.sinir }} />
                                    )}
                                    <View className="w-10 h-10 rounded-full items-center justify-center"
                                        style={{ backgroundColor: aktifVeAcik ? renkler.birincil + '33' : 'transparent' }}>
                                        <View className="w-8 h-8 rounded-full items-center justify-center"
                                            style={tamamlandi
                                                ? { backgroundColor: renkler.durum.basarili }
                                                : aktifVeAcik
                                                    ? { backgroundColor: renkler.birincil }
                                                    : { backgroundColor: renkler.kartArkaplan, borderWidth: 2, borderColor: renkler.sinir }}>
                                            {tamamlandi ? (
                                                <FontAwesome5 name={cemaatli ? 'users' : 'check'} size={cemaatli ? 11 : 13} color="#fff" />
                                            ) : aktifVeAcik ? (
                                                <FontAwesome5 name="hourglass-half" size={13} color="#fff" />
                                            ) : (
                                                <FontAwesome5 name="clock" size={12} color={renkler.metinIkincil} />
                                            )}
                                        </View>
                                    </View>
                                </View>

                                {/* Kart */}
                                <View
                                    className={`flex-1 flex-row items-center gap-3 my-1.5 p-3 rounded-xl ${aktifMi ? 'shadow-md' : 'shadow-sm'}`}
                                    style={{
                                        backgroundColor: renkler.kartArkaplan,
                                        opacity,
                                        borderWidth: 1.5,
                                        borderColor: aktifVeAcik ? renkler.birincil : 'transparent',
                                        minHeight: 56,
                                    }}
                                >
                                    <View className="flex-1">
                                        <Text
                                            className={`font-bold ${aktifMi ? 'text-lg' : ''}`}
                                            style={{
                                                color: renkler.metin,
                                                textDecorationLine: tamamlandi ? 'line-through' : 'none',
                                                textDecorationColor: renkler.metinIkincil
                                            }}>
                                            {gorunenAd}
                                        </Text>
                                        <Text className="text-xs font-medium"
                                            style={{
                                                color: pasifMi ? renkler.metinIkincil : (tamamlandi ? renkler.durum.basarili : (aktifMi ? renkler.birincil : renkler.metinIkincil))
                                            }}>
                                            {durumMetni}
                                        </Text>
                                    </View>

                                    {/* Sağ Kısım: Puan Göstergesi ve İkon */}
                                    {!tamamlandi && !pasifMi && (
                                        <View className="px-1.5 py-0.5 rounded-full"
                                            style={{ backgroundColor: renkler.birincil + '15' }}>
                                            <Text className="text-[10px] font-bold" style={{ color: renkler.birincil }}>
                                                +{PUAN_DEGERLERI.namaz_kilindi}
                                            </Text>
                                        </View>
                                    )}
                                    {ikonKodu ? (
                                        <VakitIkonu
                                            kod={ikonKodu}
                                            boyut={aktifMi ? 22 : 18}
                                            renk={aktifMi ? renkler.birincil : renkler.sinir}
                                            opaklik={tamamlandi ? 0.5 : 1}
                                        />
                                    ) : (
                                        <FontAwesome5
                                            name={vakitIkonu}
                                            size={aktifMi ? 20 : 16}
                                            color={aktifMi ? renkler.birincil : renkler.sinir}
                                            style={{ opacity: tamamlandi ? 0.5 : 1 }}
                                        />
                                    )}
                                </View>
                            </TouchableOpacity>
                            {ardindakiNafileler.map((nafile, nIndex) => (
                                <NafileZincirSatiri
                                    key={nafile.tur}
                                    satir={nafile}
                                    ustCizgi
                                    altCizgi={!sonMu || nIndex < ardindakiNafileler.length - 1}
                                    cizgiDolu={altBaglantiDolu}
                                />
                            ))}
                        </React.Fragment>
                    );
                })}
            </View>

            {/* Günlük Bonus Bilgisi */}
            {tamamlananSayisi === toplamSayi && toplamSayi > 0 ? (
                <View className="flex-row items-center justify-center gap-2 mt-4 py-2 px-3 rounded-xl"
                    style={{ backgroundColor: renkler.durum.basarili + '15' }}>
                    <FontAwesome5 name="check-circle" size={14} color={renkler.durum.basarili} solid />
                    {/* Samimiyet: kupa/ünlem yerine dua; puan bilgisi sakin bir ek olarak kalır. */}
                    <Text className="text-sm font-bold" style={{ color: renkler.durum.basarili }}>
                        {TAM_GUN_METNI.ana}
                        <Text className="font-medium">{` · ${sayili(m.tamGunEki, PUAN_DEGERLERI.tam_gun)}`}</Text>
                    </Text>
                </View>
            ) : null}
        </View>
    );
});

VakitAkisi.displayName = 'VakitAkisi';
