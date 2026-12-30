/** Hutbe sayfalarının verisi: telefondaki birikim hemen gelir, gerekiyorsa yenisi arkadan iner. */
import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import type { HutbeArsivi, HutbeAyarlari } from '../../core/hutbe/hutbe';
import { hutbeArsiviniOku, hutbeAyariniYaz, hutbeDurumunuOku, hutbeSorusunuPlanla, hutbeyiTazele, type HutbeDurumu } from '../../domain/services/HutbeServisi';
import { hutbeTelefonunuYaz } from '../../../modules/expo-cami-geofence/src';

export interface HutbeVerisi {
  durum: HutbeDurumu;
  arsiv: HutbeArsivi;
}

export function useHutbe() {
  const [veri, setVeri] = useState<HutbeVerisi | null>(null);
  const [iniyor, setIniyor] = useState(false);

  const oku = useCallback(async () => {
    const durum = await hutbeDurumunuOku();
    setVeri({ durum, arsiv: await hutbeArsiviniOku(durum.dil) });
  }, []);

  useFocusEffect(
    useCallback(() => {
      oku()
        .then(() => hutbeyiTazele())
        .then(oku)
        .catch(() => undefined);
    }, [oku])
  );

  /** Kişi düğmeye bastı. Döner: indi mi? */
  const indir = useCallback(async () => {
    setIniyor(true);
    const indi = await hutbeyiTazele(true);
    await oku();
    setIniyor(false);
    return indi;
  }, [oku]);

  const ayarla = useCallback(
    async (degisen: Partial<HutbeAyarlari>) => {
      await hutbeAyariniYaz(degisen);
      await oku();
      if (degisen.telefon !== undefined) await hutbeTelefonunuYaz({ acik: degisen.telefon });
      await hutbeSorusunuPlanla();
      if (degisen.acik || degisen.dil) await hutbeyiTazele().then(oku);
    },
    [oku]
  );

  return { veri, iniyor, indir, ayarla };
}
