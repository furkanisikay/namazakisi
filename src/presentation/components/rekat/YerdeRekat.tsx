/** Camilerim'de seçili yerin "Burada rekât sayılsın" anahtarı. Dokunulmayan yer genel seçimi izler. */
import * as React from 'react';
import { LocalRekatAyarlariServisi } from '../../../data/local/LocalRekatAyarlariServisi';
import { useMetin } from '../../hooks/useMetin';
import type { CamideyimDurumu } from '../../hooks/useCamideyim';
import { AnahtarSatiri } from '../ortak/AnahtarSatiri';

const servis = () => require('../../../domain/services/RekatServisi') as typeof import('../../../domain/services/RekatServisi');

export const YerdeRekat: React.FC<{ c: CamideyimDurumu; yerId: string }> = ({ c, yerId }) => {
    const m = useMetin().rekat;
    /** Genel seçim; telefon sayamıyorsa `null`. */
    const [genel, setGenel] = React.useState<boolean | null>(null);
    React.useEffect(() => {
        let iptal = false;
        Promise.all([LocalRekatAyarlariServisi.oku(), servis().RekatSayaci.yetenek()])
            .then(([a, y]) => !iptal && setGenel(y.sayar ? a.oto && a.cami : null))
            .catch(() => undefined);
        return () => {
            iptal = true;
        };
    }, []);
    // Camideyim kapalıyken camiye girildiği bilinmez: anahtar bir şey yapmazdı.
    if (genel === null || !c.ayarlar.aktif) return null;
    return (
        <AnahtarSatiri
            ikon="pray"
            baslik={m.burada}
            ozet={m.buradaNasil}
            deger={c.ayarlar.yerler[yerId]?.rekat ?? genel}
            onDegistir={(v) =>
                void c
                    .yerGuncelle(yerId, { rekat: v === genel ? undefined : v })
                    // Kişi o an oradaysa sayaç hemen beklemeye başlar ya da susar.
                    .then(() => servis().rekatPlaniniTazele(c.merkez))
                    .catch(() => undefined)
            }
            testID="yer-rekat"
        />
    );
};
