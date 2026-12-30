/**
 * iPhone camiye giriş/çıkış bildirimi anahtarı. Açınca konum izni ("Her zaman") istenir
 * ve bölgeler camilerle yeniden kurulur; izin yoksa ekran bunu bir satırla söyler.
 */
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { iosCamiBildirimiAcikMi, iosCamiBildiriminiYaz } from '../../domain/services/IosCamiBildirimServisi';
import { KonumTakipServisi } from '../../domain/services/KonumTakipServisi';

export function useIosCamiBildirimi(): { acik: boolean; izinVar: boolean; degistir: (acik: boolean) => void } {
    const [acik, setAcik] = useState(false);
    const [izinVar, setIzinVar] = useState(true);

    const yukle = useCallback(async () => {
        setAcik(await iosCamiBildirimiAcikMi());
        setIzinVar(await KonumTakipServisi.getInstance().arkaPlanIzniVarMi());
    }, []);

    useEffect(() => {
        yukle().catch(() => undefined);
        const abonelik = AppState.addEventListener('change', (s) => {
            if (s === 'active') yukle().catch(() => undefined);
        });
        return () => abonelik.remove();
    }, [yukle]);

    const degistir = useCallback((yeni: boolean) => {
        setAcik(yeni);
        (async () => {
            await iosCamiBildiriminiYaz(yeni);
            const takip = KonumTakipServisi.getInstance();
            // Açarken izin istenir ve bölgeler camilerle kurulur; kapatırken camiler listeden düşer.
            if (yeni) setIzinVar(await takip.baslat());
            else await takip.yenidenBaslat();
        })().catch(() => undefined);
    }, []);

    return { acik, izinVar, degistir };
}
