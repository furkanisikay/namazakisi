import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { VakitBilgisi } from '../../../domain/services/NamazVaktiHesaplayiciServisi';
import { namazAdiGoster } from '../../../core/constants/UygulamaSabitleri';
import { bicim } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { NAMAZ_DURUMLARI } from '../../../core/vakit/durumSozlugu';
import { KildimDugmesi, KILDIM_DUGMESI_YUKSEKLIK } from '../hareket/KildimDugmesi';
import { KabulEkSatiri } from '../hareket/KabulEkSatiri';
import { SozSahnesi, type SahneEylemi } from '../namazSozu/SozSahnesi';
import { SAHNE_RENKLERI, type KediSahnesi } from '../namazSozu/kediGorselleri';
import type { NamazSozu } from '../../../core/namazSozu/namazSozu';
import { kildimDugmesiRenkleri } from '../../../core/anaEkran/kildimDugmesiRenkleri';
import { GeriSayimBirimli } from './GeriSayimMetni';

interface VakitKartiProps {
    /** Sayaç hedefi `vakitBilgisi.sonrakiVakitGiris`; saniyelik çizim yalnız `GeriSayimMetni`nde (D-03). */
    vakitBilgisi: VakitBilgisi | null;
    /** Sayaç sıfıra inince (vakit sınırı) bir kez; ana ekran vakit bilgisini tazeler. */
    onSayacBitti?: () => void;
    suankiVakitAdi: string; // "İkindi"
    vakitAraligi: string; // "15:15 - 17:42"
    tamamlandi: boolean;
    /**
     * Namaz kaydı GÖSTERİLEN güne ait mi? Değilse (gün değişirken bayat kayıt) Kıldım
     * düğmesi HİÇ doğmaz: bayat "kılınmadı" ile doğup kayıt gelince "Kılındı"ya geçseydi
     * dönüşüm animasyonu ve "Kılındı" duyurusu yanlış yere oynardı (sade görünümdeki
     * `kayitHazir` deseni). Varsayılan `true`.
     */
    kayitHazir?: boolean;
    onTamamla: () => void;
    /**
     * Kılınmışken düğmeye dokununca (geri alma — kartın kendisinden, listeye inmeden).
     * Verilmezse kılınmış düğme dokunulmaz.
     */
    onGeriAl?: () => void;
    /** Gösterilen kaydın kimliği ("<gün>_<vakit>"); değişince düğme animasyonsuz güncellenir. */
    kayitKimligi?: string;
    kilitli?: boolean;
    konumModu?: 'oto' | 'manuel';
    konumMetni?: string; // "Nilüfer, Bursa"
    /**
     * Verilirse (ve mod 'oto' ise) konum çipi basılabilir olur ve sonuna yenileme
     * simgesi eklenir. Manuel modda konum kullanıcının seçimidir — yenilenecek bir
     * şey yoktur, çip düz metin kalır.
     */
    onKonumYenile?: () => void;
    /** Yenileme sürerken çip beklemeye geçer (metin "Güncelleniyor…", tekrar basılamaz) */
    konumYenileniyor?: boolean;
    /** Hesap yönteminin kısa adı ("Diyanet", "JAKIM"); verilirse konum çipinin yanında çip olur. */
    yontemAdi?: string;
    /** Yöntem çipine dokununca (yöntem sayfası). */
    onYontem?: () => void;
    /**
     * Basligta gosterilecek ad. Verilmezse `suankiVakitAdi` kullanilir.
     * Cuma gunu ogle icin "Cuma" olur — SALT GORUNUM; ikon ve tum kimlik
     * karsilastirmalari `suankiVakitAdi` uzerinden surer.
     */
    gorunenVakitAdi?: string;
    /**
     * Geniş ekran (tablet / iPad iki bölme): kart daha ferah, başlık ve geri sayım daha
     * büyük çizilir. Telefonda verilmez; düzen birebir eskisi kalır.
     */
    genis?: boolean;
    /**
     * Kılınınca düğmede yazan dua ("Allah kabul etsin" — `core/samimiyet/kabulDuasi`,
     * gün + vakitle deterministik). Verilmezse durum adı "Kılındı".
     */
    kabulMetni?: string;
    /** Kılınınca düğmenin altındaki kısa selam ("Hayırlı sabahlar"); yalnız sabah ve yatsı. */
    kabulEki?: string | null;
    /** Kılınan kayıt cemaatle mi. */
    cemaatle?: boolean;
    /** Basılı tutunca (cemaatle işaretle / cemaati değiştir). Verilmezse basılı tutma yok. */
    onCemaatle?: () => void;
    /** "Basılı tutun: cemaatle" ipucu (ilk cemaat işaretine kadar). */
    cemaatIpucu?: boolean;
    /** Camideyken teşvik satırı cemaati hatırlatır (kendiliğinden işaretlemez). */
    camide?: boolean;
    /** Üstteki resim: kedi kapıda, oda ya da uyuyan kedi. */
    sahne?: KediSahnesi;
    /** Günün namaz sözü; kayıt okunana dek `null`. */
    soz?: Pick<NamazSozu, 'an' | 'anlam' | 'okunus'> | null;
    onSoz?: () => void;
    sahneEylemi?: SahneEylemi;
}

export const VakitKarti: React.FC<VakitKartiProps> = ({
    vakitBilgisi,
    onSayacBitti,
    suankiVakitAdi,
    vakitAraligi,
    tamamlandi,
    kayitHazir = true,
    onTamamla,
    onGeriAl,
    kayitKimligi,
    kilitli = false,
    konumModu,
    konumMetni,
    onKonumYenile,
    konumYenileniyor = false,
    yontemAdi,
    onYontem,
    gorunenVakitAdi,
    genis = false,
    kabulMetni,
    kabulEki,
    cemaatle = false,
    onCemaatle,
    cemaatIpucu = false,
    camide = false,
    sahne = 'otur',
    soz = null,
    onSoz,
    sahneEylemi,
}) => {
    const renkler = useRenkler();
    const metinler = useMetin();
    const m = metinler.anaEkran.kart;
    const mv = metinler.vakit;
    // Gri "Henüz girmedi" düğmesinin metni zemine göre ölçülür (koyu temada gri açıktır).
    const { girmediMetin } = kildimDugmesiRenkleri({
        birincil: renkler.birincil,
        basarili: renkler.basarili,
        metinIkincil: renkler.metinIkincil,
        birincilMetin: renkler.birincilMetin,
    });
    // Kılınınca düğmenin altı: cemaatle kılındıysa önce o, sonra (varsa) sabah/yatsı selamı.
    const cemaatEki = tamamlandi && cemaatle ? mv.cemaatleKilindi : null;
    const ekMetni = [cemaatEki, kabulEki].filter(Boolean).join(' · ') || null;
    const baslikAdi = gorunenVakitAdi ?? namazAdiGoster(suankiVakitAdi);
    const konumYenilenebilir = konumModu === 'oto' && !!onKonumYenile;

    return (
        <View className="mb-6 relative overflow-hidden rounded-3xl shadow-lg border"
            style={{
                backgroundColor: renkler.kartArkaplan,
                borderColor: renkler.sinir,
                // Geniş düzende ebeveyn alan verirse (üç sütun) kart sütunu doldurur;
                // içerik içinde dikey ortalanır. Ebeveyn içerik boyundaysa etkisiz.
                ...(genis ? { flexGrow: 1 } : null),
            }}>

            <SozSahnesi sahne={sahne} vakit={suankiVakitAdi} soz={soz} onSoz={onSoz} eylem={sahneEylemi}>
                    {/* Eski kartın rozeti. Nokta STATİK: boşta sıfır hareket (eski `animate-ping`
                        sonsuz döngüydü). Kılındı bilgisini düğme taşır; rozet tekrar etmez. */}
                    <View className="flex-row items-center gap-2 px-3 py-1 rounded-full"
                        style={{ backgroundColor: SAHNE_RENKLERI.cip }}>
                        {!kilitli && (
                            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: SAHNE_RENKLERI.altin }} />
                        )}
                        <Text className="text-xs font-bold" style={{ color: SAHNE_RENKLERI.metin }}>
                            {kilitli ? m.siradakiVakit : m.suankiVakit}
                        </Text>
                    </View>

                    {konumMetni && (() => {
                        const cipIcerigi = (
                            <>
                                <FontAwesome5
                                    name={konumModu === 'oto' ? 'satellite-dish' : 'map-marker-alt'}
                                    size={10}
                                    color={SAHNE_RENKLERI.ikincil}
                                />
                                <Text className="text-xs font-semibold" style={{ color: SAHNE_RENKLERI.metin }}>
                                    {konumYenileniyor ? m.guncelleniyor : konumMetni}
                                </Text>
                                {konumYenilenebilir && (
                                    <FontAwesome5
                                        name="sync-alt"
                                        size={9}
                                        color={SAHNE_RENKLERI.altin}
                                        style={{ opacity: konumYenileniyor ? 0.5 : 1 }}
                                    />
                                )}
                            </>
                        );

                        const cipStili = 'flex-row items-center gap-1 px-3 py-1 rounded-full';
                        const cipRengi = { backgroundColor: SAHNE_RENKLERI.cip };

                        if (!konumYenilenebilir) {
                            return <View className={cipStili} style={cipRengi}>{cipIcerigi}</View>;
                        }

                        return (
                            // Çip küçük kalmalı (ana kartın baş köşesi) ama dokunma hedefi
                            // 44dp'ye ulaşmalı -> hitSlop. Böylece görsel yer kaplamadan
                            // erişilebilirlik tabanı korunur.
                            <TouchableOpacity
                                className={cipStili}
                                style={cipRengi}
                                onPress={onKonumYenile}
                                disabled={konumYenileniyor}
                                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                accessibilityRole="button"
                                accessibilityLabel={m.konumuYenile}
                                accessibilityHint={m.konumuYenileIpucu}
                                accessibilityState={{ disabled: konumYenileniyor, busy: konumYenileniyor }}
                            >
                                {cipIcerigi}
                            </TouchableOpacity>
                        );
                    })()}

                    {yontemAdi ? (
                        <TouchableOpacity
                            className="flex-row items-center gap-1 px-3 py-1 rounded-full"
                            style={{ backgroundColor: SAHNE_RENKLERI.cip }}
                            onPress={onYontem}
                            disabled={!onYontem}
                            hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                            accessibilityRole="button"
                            accessibilityLabel={bicim(m.yontemErisim, { ad: yontemAdi })}
                            accessibilityHint={m.yontemIpucu}
                            testID="yontem-cipi"
                        >
                            <FontAwesome5 name="mosque" size={9} color={SAHNE_RENKLERI.ikincil} />
                            <Text className="text-xs font-semibold" style={{ color: SAHNE_RENKLERI.metin }}>
                                {yontemAdi}
                            </Text>
                        </TouchableOpacity>
                    ) : null}
            </SozSahnesi>

            <View className="px-5 pt-4 pb-5 items-center" style={genis ? stiller.genisIcerik : undefined}>
                <View style={stiller.bilgi}>
                    <View style={{ flexShrink: 1 }}>
                        <Text className="font-black tracking-tight" style={[stiller.baslik, { color: renkler.metin }, genis && stiller.genisBaslik]}>
                            {baslikAdi}
                        </Text>
                        <Text className="font-medium text-sm mt-1" style={{ color: renkler.metinIkincil }}>
                            {vakitAraligi}
                        </Text>
                    </View>
                    <View style={stiller.sayac}>
                        {/* Birimli: "01:09:09" duvar saati gibi okunuyordu (saat/TV ile aynı dil). */}
                        <GeriSayimBirimli
                            hedefIso={vakitBilgisi?.sonrakiVakitGiris}
                            onBitti={onSayacBitti}
                            rakamBoyu={genis ? 52 : 30}
                            birimRengi={renkler.metinIkincil}
                            style={{ color: renkler.metin, fontWeight: '800', letterSpacing: -0.5 }}
                            adjustsFontSizeToFit
                            minimumFontScale={0.6}
                        />
                        <Text className="text-sm font-medium mt-1" style={{ color: renkler.metinIkincil }}>
                            {m.kalanSure}
                        </Text>
                    </View>
                </View>

                {/* Eski kartın düğmesi: "Kılındı olarak işaretle" ⇄ "✓ Kılındı", dönüşerek.
                    Geri alma da buradan (tek dokunuş; namazToggle yolu). Vakit girmediyse
                    eski gri düğme (dokunulmaz); metni durum sözlüğünden ("Henüz girmedi"). */}
                {kilitli ? (
                    <View
                        className="w-full rounded-2xl flex-row items-center justify-center gap-3"
                        style={{ height: KILDIM_DUGMESI_YUKSEKLIK, backgroundColor: renkler.metinIkincil }}
                        accessible
                        accessibilityRole="button"
                        accessibilityLabel={NAMAZ_DURUMLARI.girmedi.etiket}
                        accessibilityState={{ disabled: true }}
                        testID="vakit-karti-girmedi"
                    >
                        <FontAwesome5 name="clock" size={20} color={girmediMetin} />
                        <Text className="font-bold text-lg" style={{ color: girmediMetin }}>
                            {NAMAZ_DURUMLARI.girmedi.etiket}
                        </Text>
                    </View>
                ) : !kayitHazir ? (
                    <View testID="vakit-karti-kayit-bekleniyor" style={{ alignSelf: 'stretch', height: KILDIM_DUGMESI_YUKSEKLIK }} />
                ) : (
                    <KildimDugmesi
                        kilindi={tamamlandi}
                        onKildim={onTamamla}
                        onGeriAl={onGeriAl}
                        kimlik={kayitKimligi}
                        vakitAdi={baslikAdi}
                        kilindiMetni={kabulMetni}
                        cemaatle={cemaatle}
                        onCemaatle={onCemaatle}
                        testID="vakit-karti-kildim"
                    />
                )}

                {/* Kılınınca sessiz ek selam (sabah/yatsı) — teşvik satırının yerinde, kayma yok. */}
                {!kilitli && kayitHazir && (!!kabulEki || !!onCemaatle) && (
                    <KabulEkSatiri
                        metin={ekMetni ?? ''}
                        gorunur={tamamlandi && !!ekMetni}
                        kimlik={kayitKimligi}
                        testID="vakit-karti-kabul-eki"
                    />
                )}

                {/* Tek satır ipucu: camide cemaat hatırlatması ya da ilk cemaat işaretine kadar basılı tutma. */}
                {!tamamlandi && !kilitli && kayitHazir && !!onCemaatle && (camide || cemaatIpucu) && (
                    <View className="flex-row items-center justify-center mt-3 gap-2 px-2" testID="vakit-karti-ipucu">
                        <FontAwesome5 name="mosque" size={10} color={renkler.birincil} />
                        <Text className="text-xs text-center" style={{ color: renkler.metinIkincil, flexShrink: 1 }}>
                            {camide ? m.camideIpucu : bicim(m.cemaatIpucu, { puan: '' }).trim()}
                        </Text>
                    </View>
                )}
            </View>
        </View>
    );
};

// Geniş ekran ölçüleri (tablet / iPad). Telefonda hiçbiri uygulanmaz.
const stiller = StyleSheet.create({
    bilgi: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, marginBottom: 16 },
    baslik: { fontSize: 30, lineHeight: 36 },
    sayac: { alignItems: 'flex-end' },
    genisIcerik: { paddingHorizontal: 32, paddingVertical: 28, flexGrow: 1, justifyContent: 'center' },
    genisBaslik: { fontSize: 44, lineHeight: 52 },
});
