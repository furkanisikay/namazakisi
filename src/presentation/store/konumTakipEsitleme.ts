import type { UnknownAction, ThunkDispatch } from '@reduxjs/toolkit';
import { KonumTakipServisi } from '../../domain/services/KonumTakipServisi';
import { konumAyarlariniYukle, type KonumState } from './konumSlice';

interface KonumStore {
  getState: () => { konum: KonumState };
  dispatch: ThunkDispatch<unknown, unknown, UnknownAction>;
}

/**
 * Açılışta ve öne gelişte: arka planda değişen konumu store'a alır, takibi canlandırır.
 * Kayıt DİSKTEN okunur; açılışta store henüz varsayılan (elle, takip kapalı) olabilir ve
 * alan alan kopyalamak ülke gibi yeni alanları düşürür.
 */
export async function konumTakibiniEsitle(store: KonumStore): Promise<void> {
  await store.dispatch(konumAyarlariniYukle()).unwrap();
  const { konumModu, akilliTakipAktif } = store.getState().konum;
  if (konumModu !== 'oto' || !akilliTakipAktif) return;
  // Takip taze konumu diske işler → ekran da yeni konumu görsün.
  if (await KonumTakipServisi.getInstance().yenidenBaslat()) await store.dispatch(konumAyarlariniYukle());
}

/** Her öne gelişte (ucuz): arka planda yazılan yeni şehir, ağır tazeleme beklemeden ekrana gelir. */
export async function arkaPlanKonumunuAl(store: KonumStore): Promise<void> {
  const kayit = await KonumTakipServisi.getInstance().sonKonumBilgisiniGetir();
  if (kayit && kayit.sonGpsGuncellemesi !== store.getState().konum.sonGpsGuncellemesi) await store.dispatch(konumAyarlariniYukle());
}
