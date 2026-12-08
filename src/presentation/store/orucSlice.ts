import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { LocalOrucServisi } from '../../data/local/LocalOrucServisi';
import { orucAyarlariniBirlestir, varsayilanOrucAyarlari, type OrucAyarlari } from '../../core/oruc/orucAyarlari';
import { OrucHatirlatmaServisi } from '../../domain/services/OrucHatirlatmaServisi';
import type { RootState } from './store';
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

export const orucAyarlariniYukle = createAsyncThunk('oruc/yukle', async () => LocalOrucServisi.getAyarlar());

/** Kaydeder ve sahur hatırlatmalarını YENİDEN PLANLAR (koordinat store'dan). */
export const orucAyariniGuncelle = createAsyncThunk(
    'oruc/guncelle',
    async (degisiklik: Partial<OrucAyarlari>, { getState }) => {
        const state = getState() as RootState;
        const mevcut = state.oruc.yuklendi ? state.oruc.ayarlar : await LocalOrucServisi.getAyarlar();
        const yeni = orucAyarlariniBirlestir(mevcut, degisiklik);
        if (!(await LocalOrucServisi.saveAyarlar(yeni))) throw new Error('Oruç ayarı kaydedilemedi');
        await OrucHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(state.konum.koordinatlar ?? null);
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
