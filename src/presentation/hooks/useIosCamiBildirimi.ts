/**
 * iPhone camiye giriş/çıkış bildirimi anahtarı. Açınca konum izni ("Her zaman") istenir
 * ve cami bölgeleri kurulur; konum takibi ayarına dokunulmaz. Kurulamazsa ekran nedenini
 * (izin ya da konum) bir satırla söyler.
 */
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import {
    iosCamiBildirimiAcikMi,
    iosCamiBildiriminiYaz,
    iosCamiHaricleriniOku,
    iosCamiHaricindenCikar,
    type IosCamiHarici,
} from '../../domain/services/IosCamiBildirimServisi';
import { izinAl } from '../components/izin/izinAl';
import { KonumTakipServisi } from '../../domain/services/KonumTakipServisi';

export type IosCamiSorunu = 'izin' | 'konum' | null;

export function useIosCamiBildirimi(): {
    acik: boolean;
    sorun: IosCamiSorunu;
    haricler: IosCamiHarici[];
    degistir: (acik: boolean) => void;
    geriAl: (id: string) => void;
} {
    const [acik, setAcik] = useState(false);
    const [izinVar, setIzinVar] = useState(true);
    const [konumYok, setKonumYok] = useState(false);
    const [haricler, setHaricler] = useState<IosCamiHarici[]>([]);

    const yukle = useCallback(async () => {
        setAcik(await iosCamiBildirimiAcikMi());
        setIzinVar(await KonumTakipServisi.getInstance().arkaPlanIzniVarMi());
        setHaricler(await iosCamiHaricleriniOku());
    }, []);

    useEffect(() => {
        yukle().catch(() => undefined);
        const abonelik = AppState.addEventListener('change', (s) => {
            if (s === 'active') yukle().catch(() => undefined);
        });
        return () => abonelik.remove();
    }, [yukle]);

    const degistir = useCallback((yeni: boolean) => {
        (async () => {
            if (yeni && !(await izinAl('cami'))) return;
            setAcik(yeni);
            setKonumYok(false);
            await iosCamiBildiriminiYaz(yeni);
            const takip = KonumTakipServisi.getInstance();
            if (!yeni) return takip.camiIzlemesiniKapat();
            const sonuc = await takip.camiIzlemesiniKur();
            setIzinVar(sonuc !== 'izinYok');
            setKonumYok(sonuc === 'konumYok');
        })().catch(() => undefined);
    }, []);

    const geriAl = useCallback((id: string) => {
        setHaricler((l) => l.filter((h) => h.id !== id));
        (async () => {
            await iosCamiHaricindenCikar(id);
            // Yer yeniden izlensin: bölgeler güncel listeyle kurulur.
            if (await iosCamiBildirimiAcikMi()) await KonumTakipServisi.getInstance().camiIzlemesiniKur();
        })().catch(() => undefined);
    }, []);

    const sorun: IosCamiSorunu = !acik ? null : !izinVar ? 'izin' : konumYok ? 'konum' : null;
    return { acik, sorun, haricler, degistir, geriAl };
}
