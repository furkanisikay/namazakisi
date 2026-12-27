/**
 * Kıble ekranı kapanınca (sekme değişti ya da uygulamadan çıkıldı) kapanış anını yazar ve
 * hatırlatmaları yeniden kurar: ara hatırlatma namazın ortasına düşmez (`core/muhafiz/kibleSonrasi.ts`).
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { Logger } from '../../core/utils/Logger';
import { kibleKapanisiniYaz } from '../../data/local/LocalKibleKapanisi';

/** Sekmeler arasında geçerken bir an görünmesi kıbleye bakmak sayılmaz. */
const EN_AZ_BAKIS_MS = 3000;

async function kapandi(): Promise<void> {
  try {
    await kibleKapanisiniYaz(Date.now());
    // Native köprü çeken servis tembel yüklenir (ekran testleri köprüsüz koşar).
    const { ArkaplanMuhafizServisi } =
      require('../../domain/services/ArkaplanMuhafizServisi') as typeof import('../../domain/services/ArkaplanMuhafizServisi');
    await ArkaplanMuhafizServisi.getInstance().yenidenPlanla();
  } catch (e) {
    Logger.warn('KibleSonrasi', 'Hatırlatmalar ileri alınamadı', e);
  }
}

export function useKibleSonrasi(odakta: boolean): void {
  useEffect(() => {
    if (!odakta) return;
    let acilis: number | null = Date.now();
    const kapat = () => {
      if (acilis !== null && Date.now() - acilis >= EN_AZ_BAKIS_MS) void kapandi();
      acilis = null;
    };
    const abonelik = AppState.addEventListener('change', (durum) => {
      if (durum === 'active') acilis ??= Date.now();
      else if (durum === 'background') kapat();
    });
    return () => {
      abonelik.remove();
      kapat();
    };
  }, [odakta]);
}
