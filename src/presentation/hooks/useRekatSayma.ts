/**
 * Rekât sayma sayfasının verisi. Kaynak native sayaç ve disktir (Redux yok). Servis tembel
 * yüklenir: native köprüler Ayarlar yığınını açan testlere sızmasın (`useSaatAyarlari` dersi).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { LocalRekatAyarlariServisi } from '../../data/local/LocalRekatAyarlariServisi';
import { koordinatGecerliMi } from '../../core/nafile/gunVakitleri';
import type { RekatAyarlari } from '../../core/rekat/rekatAyarlari';
import type { RekatVakti } from '../../core/rekat/rekatPlani';
import type { RekatYuku } from '../../domain/services/RekatServisi';
import { Logger } from '../../core/utils/Logger';
import { useAppSelector } from '../store/hooks';

const servis = () => require('../../domain/services/RekatServisi') as typeof import('../../domain/services/RekatServisi');
const bildirim = () =>
    (require('../../domain/services/BildirimServisi') as typeof import('../../domain/services/BildirimServisi')).BildirimServisi.getInstance();

interface Ortam {
    ayarlar: RekatAyarlari;
    sayar: boolean;
    bilinen: RekatVakti[];
    yolculukta: boolean;
    saatVar: boolean;
}

export function useRekatSayma() {
    const koordinatlar = useAppSelector((s) => s.konum.koordinatlar);
    const [ortam, setOrtam] = useState<Ortam | null>(null);
    const [yuk, setYuk] = useState<RekatYuku>({ durum: null, soru: null });
    const k = useRef(koordinatlar);
    k.current = koordinatlar;

    useEffect(() => {
        let iptal = false;
        const s = servis();
        const tazele = () => {
            s.RekatSayaci.durum()
                .then((y) => !iptal && setYuk(y))
                .catch(() => undefined);
        };
        (async () => {
            const konumVar = koordinatGecerliMi(koordinatlar);
            const { alaniOku } = require('../../domain/services/CihazDurumOkuyucu') as typeof import('../../domain/services/CihazDurumOkuyucu');
            const [ayarlar, yetenek, bilinen, yolculukta, saat] = await Promise.all([
                LocalRekatAyarlariServisi.oku(),
                s.RekatSayaci.yetenek().catch(() => ({ sayar: false })),
                konumVar ? s.bilinenVakitler(koordinatlar).catch(() => []) : [],
                konumVar ? s.yolculuktaMi(koordinatlar).catch(() => false) : false,
                alaniOku('esliSaat'),
            ]);
            if (!iptal) setOrtam({ ayarlar, sayar: yetenek.sayar, bilinen, yolculukta, saatVar: saat === 'esli' });
        })().catch((e) => Logger.warn('useRekatSayma', 'Rekat sayma okunamadi', e));
        tazele();
        const birak = s.RekatSayaci.dinle((y) => !iptal && setYuk(y));
        // Uygulama uyurken biten sayımın olayı kaçmış olabilir.
        const on = AppState.addEventListener('change', (d) => d === 'active' && tazele());
        return () => {
            iptal = true;
            birak();
            on.remove();
        };
    }, [koordinatlar]);

    const guncelle = useCallback(async (degisim: Partial<RekatAyarlari>) => {
        setOrtam((o) => o && { ...o, ayarlar: { ...o.ayarlar, ...degisim } });
        // iPhone'da "kendiliğinden" bir hatırlatmadır, bildirim izni ister.
        if (Platform.OS === 'ios' && degisim.oto) await bildirim().izinIste();
        await servis().rekatAyariniDegistir(degisim, k.current);
    }, []);

    const basla = useCallback(() => servis().RekatSayaci.basla(k.current), []);
    const durdur = useCallback(() => servis().RekatSayaci.durdur(), []);
    const soruyuKapat = useCallback(() => servis().RekatSayaci.soruyuKapat(), []);
    const { soru } = yuk;
    const soruKildim = useCallback(async () => {
        if (!soru) return;
        await bildirim().kuyruktanKildimIsle(soru.vakit, soru.tarih, 'uygulama');
        await soruyuKapat();
    }, [soru, soruyuKapat]);

    return { ortam, konumVar: koordinatGecerliMi(koordinatlar), durum: yuk.durum, soru, kabul: yuk.kabul, guncelle, basla, durdur, soruKildim, soruyuKapat };
}
