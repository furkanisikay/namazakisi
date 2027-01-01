/**
 * Namaz modu (issue #277) ekran durumu + Rahatsız Etmeyin erişim rehberi akışı.
 *
 * Erişim ortak karttan alınır (`izinAl('dnd')`): kart yalnız taze okunan durum erişimin
 * gerçekten YOK olduğunu söylerse çıkar. Erişim varken kural kurulamazsa kısa bir bilgi
 * verilir, Ayarlar'a yönlendirilmez (v0.31.0 iç testi, Samsung: gereksiz yönlendirme
 * Ayarlar'ı çökertmişti). Kaynak native'dir (`NamazModu` SharedPreferences); Redux'a yazılmaz.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAppSelector } from '../store/hooks';
import { izinAl } from '../components/izin/izinAl';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { metin } from '../../core/dil/aktifDil';
import {
    namazModuAyarlariniNormalize,
    VARSAYILAN_NAMAZ_MODU_AYARLARI,
    type NamazModuAyarlari,
} from '../../core/namazModu/namazModuPlani';
import { CamideyimServisi } from '../../domain/services/CamideyimServisi';
import * as kopru from '../../../modules/expo-cami-geofence/src';

export interface NamazModuEkranDurumu {
    kullanilabilir: boolean;
    yuklendi: boolean;
    ayarlar: NamazModuAyarlari;
    durum: kopru.NamazModuDurumu | null;
    /** Rahatsız Etmeyin erişimini ortak karttan alır; erişim varsa kart çıkmaz. */
    erisimAl: () => Promise<void>;
    modAyarlariniAc: () => Promise<void>;
    guncelle: (d: Partial<NamazModuAyarlari>) => Promise<void>;
    /** Native'den yeniden oku (başka ekrandan dönünce). */
    yenile: () => Promise<kopru.NamazModuDurumu | null>;
}

export function useNamazModu(): NamazModuEkranDurumu {
    const kullanilabilir = kopru.camiModuluVarMi();
    const koordinat = useAppSelector((s) => s.konum.koordinatlar);
    // Yalnız değer değişince yeniden kur: koordinat nesnesinin kimliği her
    // render'da değişebilir (seçici yeni nesne döndürürse) → effect döngüsü olmasın.
    const koordinatRef = useRef(koordinat);
    koordinatRef.current = koordinat;
    const [durum, setDurum] = useState<kopru.NamazModuDurumu | null>(null);
    const [ayarlar, setAyarlar] = useState<NamazModuAyarlari>(VARSAYILAN_NAMAZ_MODU_AYARLARI);
    const [yuklendi, setYuklendi] = useState(false);
    const ayarlarRef = useRef(ayarlar);
    ayarlarRef.current = ayarlar;

    const yenile = useCallback(async (): Promise<kopru.NamazModuDurumu | null> => {
        if (!kullanilabilir) {
            setYuklendi(true);
            return null;
        }
        const d = await kopru.namazModuDurumu();
        setDurum(d);
        setAyarlar(namazModuAyarlariniNormalize(d?.ayarlar));
        setYuklendi(true);
        return d;
    }, [kullanilabilir]);

    const yaz = useCallback(
        async (yeni: NamazModuAyarlari) => {
            setAyarlar(yeni);
            let sonuc = await kopru.namazModuAyarlariniYaz(yeni);
            await CamideyimServisi.getInstance().planlariGonder(koordinatRef.current);
            const d = await yenile();
            if (sonuc === 'erisimYok' && d?.erisim !== true) {
                if (!(await izinAl('dnd'))) return;
                sonuc = await kopru.namazModuAyarlariniYaz(yeni);
                await CamideyimServisi.getInstance().planlariGonder(koordinatRef.current);
                await yenile();
            }
            if (yeni.etkin && (sonuc === 'erisimYok' || sonuc === 'hata')) {
                // Erişim var ama telefon modu kurmadı: Ayarlar'a göndermek çözmez.
                kisaBildirimGoster(metin().cami.namazModu.kurulamadi, true);
            }
        },
        [yenile]
    );

    useEffect(() => {
        yenile().catch(() => setYuklendi(true));
        const abonelik = AppState.addEventListener('change', async (s) => {
            if (s !== 'active') return;
            await yenile().catch(() => null);
        });
        return () => abonelik.remove();
    }, [yenile]);

    const erisimAl = useCallback(async () => {
        if (!(await izinAl('dnd'))) return;
        // Etkinse kural şimdi kurulabilir (kurulamazsa `yaz` kendi bilgisini verir).
        if (ayarlarRef.current.etkin) await yaz(ayarlarRef.current).catch(() => undefined);
        else await yenile().catch(() => null);
    }, [yenile, yaz]);

    const modAyarlariniAc = useCallback(async () => {
        const acildi = await kopru.modAyarlariniAc();
        if (!acildi) kisaBildirimGoster(metin().cami.namazModu.modAyariAcilamadi, true);
    }, []);

    return {
        kullanilabilir,
        yuklendi,
        ayarlar,
        durum,
        erisimAl,
        modAyarlariniAc,
        guncelle: useCallback((d: Partial<NamazModuAyarlari>) => yaz({ ...ayarlarRef.current, ...d }), [yaz]),
        yenile,
    };
}
