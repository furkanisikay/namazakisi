import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { LocalOrucServisi } from '../../data/local/LocalOrucServisi';
import { orucAyarlariniBirlestir, varsayilanOrucAyarlari, type OrucAyarlari } from '../../core/oruc/orucAyarlari';
import { OrucHatirlatmaServisi } from '../../domain/services/OrucHatirlatmaServisi';
import type { RootState } from './store';
import { ayarKaydedici } from './ayarKaydedici';
import { metin } from '../../core/dil/aktifDil';

/** Oruç günleri + sahura kaldırma (issue #426). Kalıcılık ve yeniden planlama thunk içinde. */
interface OrucState {
    ayarlar: OrucAyarlari;
    /** Diskten yüklendi mi? (`initialState` gerçek veri sanılmasın — hidrasyon kuralı) */
    yuklendi: boolean;
    hata: string | null;
}

const initialState: OrucState = {
    ayarlar: varsayilanOrucAyarlari(),
    yuklendi: false,
    hata: null,
};

const { kaydedildi, kaydet } = ayarKaydedici<OrucAyarlari>('oruc');

export const orucAyarlariniYukle = createAsyncThunk('oruc/yukle', async () => LocalOrucServisi.getAyarlar());

/** Kaydeder ve sahur hatırlatmalarını YENİDEN PLANLAR (koordinat store'dan). */
export const orucAyariniGuncelle = createAsyncThunk(
    'oruc/guncelle',
    async (degisiklik: Partial<OrucAyarlari>, { getState, dispatch }) => {
        const state = getState() as RootState;
        await kaydet(dispatch, async () => {
            const { oruc } = getState() as RootState;
            const mevcut = oruc.yuklendi ? oruc.ayarlar : await LocalOrucServisi.getAyarlar();
            const yeni = orucAyarlariniBirlestir(mevcut, degisiklik);
            if (!(await LocalOrucServisi.saveAyarlar(yeni))) throw new Error('Oruç ayarı kaydedilemedi');
            return yeni;
        });
        const koordinatlar = state.konum.koordinatlar;
        await OrucHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(koordinatlar ?? null);
        // İftar/sahur sayacı oruç günlerine bağlı (#427): gün değişince onlar da yeniden kurulur.
        if (koordinatlar && degisiklik.gunler) {
            // Tembel: sayaç servisleri notifee yükler; slice'ı içe aktaran ekran testleri köprüsüz kalsın.
            const { IftarSayacBildirimServisi } = require('../../domain/services/IftarSayacBildirimServisi') as typeof import('../../domain/services/IftarSayacBildirimServisi');
            const { SahurSayacBildirimServisi } = require('../../domain/services/SahurSayacBildirimServisi') as typeof import('../../domain/services/SahurSayacBildirimServisi');
            await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: state.iftarSayac.ayarlar.aktif, koordinatlar });
            await SahurSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: state.sahurSayac.ayarlar.aktif, koordinatlar });
        }
        return LocalOrucServisi.getAyarlar();
    }
);

const orucSlice = createSlice({
    name: 'oruc',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(orucAyarlariniYukle.fulfilled, (state, action) => {
                state.ayarlar = action.payload;
                state.yuklendi = true;
            })
            .addCase(orucAyarlariniYukle.rejected, (state, action) => {
                state.yuklendi = true;
                state.hata = action.error.message || metin().muhafizAyar.hata.yuklenemedi;
            })
            .addCase(kaydedildi, (state, action) => {
                state.ayarlar = action.payload;
                state.yuklendi = true;
            })
            .addCase(orucAyariniGuncelle.fulfilled, (state, action) => {
                state.ayarlar = action.payload;
                state.yuklendi = true;
            })
            .addCase(orucAyariniGuncelle.rejected, (state, action) => {
                state.hata = action.error.message || metin().muhafizAyar.hata.guncellenemedi;
            });
    },
});

export default orucSlice.reducer;
