/**
 * Rekât sayma sayfasının verisi. Kaynak native sayaç ve disktir (Redux yok). Servis tembel
 * yüklenir: native köprüler Ayarlar yığınını açan testlere sızmasın (`useSaatAyarlari` dersi).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { LocalRekatAyarlariServisi } from '../../data/local/LocalRekatAyarlariServisi';
import { koordinatGecerliMi } from '../../core/nafile/gunVakitleri';
import { rekatAyarlariniNormalize, type RekatAyarlari } from '../../core/rekat/rekatAyarlari';
import { REKAT_VAKITLERI } from '../../core/rekat/rekatPlani';
import type { RekatYuku, vakitSaatleri } from '../../domain/services/RekatServisi';
import { Logger } from '../../core/utils/Logger';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { namazDurumunuDegistir } from '../store/namazSlice';
import { useEkranCanli } from '../components/hareket/dongu';
import { izinAl } from '../components/izin';

const servis = () => require('../../domain/services/RekatServisi') as typeof import('../../domain/services/RekatServisi');
const bildirim = () =>
    (require('../../domain/services/BildirimServisi') as typeof import('../../domain/services/BildirimServisi')).BildirimServisi.getInstance();

interface Ortam {
    ayarlar: RekatAyarlari;
    sayar: boolean;
    /** Konum yoksa boş. */
    saatler: Awaited<ReturnType<typeof vakitSaatleri>>;
    yolculukta: boolean;
    saatVar: boolean;
}

export function useRekatSayma() {
    const koordinatlar = useAppSelector((s) => s.konum.koordinatlar);
    const [ortam, setOrtam] = useState<Ortam | null>(null);
    const [yuk, setYuk] = useState<RekatYuku>({ durum: null, soru: null });
    const canli = useEkranCanli();
    const dispatch = useAppDispatch();
    const k = useRef(koordinatlar);
    k.current = koordinatlar;

    // Ayrıntılı ayarlardan ya da arka plandan dönünce yeniden okunur; uyurken biten sayımın olayı kaçmış olabilir.
    useEffect(() => {
        if (!canli) return;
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
            const [ayarlar, yetenek, saatler, yolculukta, saat] = await Promise.all([
                LocalRekatAyarlariServisi.oku(),
                s.RekatSayaci.yetenek().catch(() => ({ sayar: false })),
                konumVar ? s.vakitSaatleri(koordinatlar).catch(() => ({})) : {},
                konumVar ? s.yolculuktaMi(koordinatlar).catch(() => false) : false,
                alaniOku('esliSaat'),
            ]);
            if (!iptal) setOrtam({ ayarlar, sayar: yetenek.sayar, saatler, yolculukta, saatVar: saat === 'esli' });
        })().catch((e) => Logger.warn('useRekatSayma', 'Rekat sayma okunamadi', e));
        tazele();
        const birak = s.RekatSayaci.dinle((y) => !iptal && setYuk(y));
        return () => {
            iptal = true;
            birak();
        };
    }, [koordinatlar, canli]);

    const guncelle = useCallback(async (degisim: Partial<RekatAyarlari>) => {
        // iPhone'da "kendiliğinden" bir hatırlatmadır, bildirim izni ister.
        if (Platform.OS === 'ios' && (degisim.oto || Object.values(degisim.vakitler ?? {}).some((v) => v.oto)) && !(await izinAl('bildirim'))) return;
        setOrtam((o) => o && { ...o, ayarlar: rekatAyarlariniNormalize({ ...o.ayarlar, ...degisim }) });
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

    const { kabul } = yuk;
    const geriAl = useCallback(async () => {
        if (!kabul) return;
        const namazAdi = REKAT_VAKITLERI.find(([v]) => v === kabul.vakit)![1];
        await dispatch(namazDurumunuDegistir({ tarih: kabul.tarih, namazAdi, tamamlandi: false })).unwrap();
        await soruyuKapat();
    }, [kabul, soruyuKapat, dispatch]);
    const dene = useCallback((yanilinca: boolean, guc: RekatAyarlari['guc']) => {
        const s = servis();
        void s.RekatSayaci.dene(yanilinca ? s.FAZLA_REKAT : 2, guc).catch(() => undefined);
    }, []);

    return { ortam, konumVar: koordinatGecerliMi(koordinatlar), durum: yuk.durum, soru, kabul, guncelle, dene, geriAl, basla, durdur, soruKildim, soruyuKapat };
}
