/**
 * Vakit kartındaki cemaat ipucu: "Basılı tutun: cemaatle +8 puan" ilk cemaat işaretine kadar
 * görünür; camideyken (Android, Camideyim) "Camidesiniz…" hatırlatmasına döner. Uygulama
 * kendiliğinden cemaat işaretlemez: camide olmak cemaatle kılmak değildir.
 */
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as kopru from '../../../modules/expo-cami-geofence/src';
import { Depolama } from '../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';

export interface CemaatIpucu {
    /** İlk cemaat işaretinden önce true. Okuma bitene kadar false (yanıp sönmesin). */
    ipucu: boolean;
    camide: boolean;
    /** Cemaat işaretlenince bir kez çağrılır; ipucu kalıcı olarak kapanır. */
    kullanildi: () => void;
}

export function useCemaatIpucu(): CemaatIpucu {
    const [ipucu, setIpucu] = useState(false);
    const [camide, setCamide] = useState(false);

    useEffect(() => {
        let iptal = false;
        Depolama.oku<boolean>(DEPOLAMA_ANAHTARLARI.CEMAAT_IPUCU_KULLANILDI)
            .then((v) => { if (!iptal) setIpucu(v !== true); })
            .catch(() => undefined);
        if (!kopru.camiModuluVarMi()) return () => { iptal = true; };
        const yenile = () => {
            kopru.durumAl()
                .then((d) => { if (!iptal) setCamide(!!d?.camide); })
                .catch(() => undefined);
        };
        yenile();
        const abonelik = AppState.addEventListener('change', (s) => { if (s === 'active') yenile(); });
        return () => { iptal = true; abonelik.remove(); };
    }, []);

    const kullanildi = useCallback(() => {
        // Satır düğme dönüşürken zaten kalkar; hemen değişseydi bir an "Serinizi koruyun"a dönerdi.
        setTimeout(() => setIpucu(false), 1000);
        void Depolama.yaz(DEPOLAMA_ANAHTARLARI.CEMAAT_IPUCU_KULLANILDI, true).catch(() => undefined);
    }, []);

    return { ipucu, camide, kullanildi };
}
