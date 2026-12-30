import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { LocalCamiyeGitServisi } from '../../data/local/LocalCamiyeGitServisi';
import { CamiyeGitHatirlatmaServisi } from '../../domain/services/CamiyeGitHatirlatmaServisi';
import {
    camiyeGitAyarlariniBirlestir,
    varsayilanCamiyeGitAyarlari,
    type CamiyeGitAyarlari,
} from '../../core/camiyeGit/camiyeGitAyarlari';
import type { RootState } from './store';
import { ayarKaydedici } from './ayarKaydedici';
import { metin } from '../../core/dil/aktifDil';

interface CamiyeGitState {
    ayarlar: CamiyeGitAyarlari;
    yukleniyor: boolean;
    hata: string | null;
}

const initialState: CamiyeGitState = {
    ayarlar: varsayilanCamiyeGitAyarlari(),
    yukleniyor: false,
    hata: null,
};

const { kaydedildi, kaydet } = ayarKaydedici<CamiyeGitAyarlari>('camiyeGit');

export const camiyeGitAyarlariniYukle = createAsyncThunk('camiyeGit/yukle', async () =>
    LocalCamiyeGitServisi.getAyarlar()
);

/**
 * Ayarı kaydeder ve hatırlatmaları YENİDEN PLANLAR (issue #292).
 * Koordinat store'dan okunup servise PARAMETRE geçilir (cuma deseni).
 *
 * Kısmi değişiklik `camiyeGitAyarlariniBirlestir`'den geçer: yürüme/hazırlık değişince
 * adımların TÜMÜ aynı farkla kayar (plan §5.2), rıza alanları (`sesliOnayi`, `alarmOnayi`)
 * yalnız ekranın açıkça geçtiği değerle değişir.
 */
export const camiyeGitAyariniGuncelle = createAsyncThunk(
    'camiyeGit/guncelle',
    async (degisiklik: Partial<CamiyeGitAyarlari>, { getState, dispatch }) => {
        const state = getState() as RootState;
        await kaydet(dispatch, async () => {
            const yeni = camiyeGitAyarlariniBirlestir((getState() as RootState).camiyeGit.ayarlar, degisiklik);
            if (!(await LocalCamiyeGitServisi.saveAyarlar(yeni))) throw new Error('Camiye gitme hatırlatması kaydedilemedi');
            return yeni;
        });

        await CamiyeGitHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(
            state.konum.koordinatlar ?? null
        );
        return LocalCamiyeGitServisi.getAyarlar();
    }
);

const camiyeGitSlice = createSlice({
    name: 'camiyeGit',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(camiyeGitAyarlariniYukle.pending, (state) => {
                state.yukleniyor = true;
                state.hata = null;
            })
            .addCase(camiyeGitAyarlariniYukle.fulfilled, (state, action) => {
                state.yukleniyor = false;
                state.ayarlar = action.payload;
            })
            .addCase(camiyeGitAyarlariniYukle.rejected, (state, action) => {
                state.yukleniyor = false;
                state.hata = action.error.message || metin().muhafizAyar.hata.yuklenemedi;
            })
            .addCase(kaydedildi, (state, action) => {
                state.ayarlar = action.payload;
            })
            .addCase(camiyeGitAyariniGuncelle.fulfilled, (state, action) => {
                state.ayarlar = action.payload;
            })
            .addCase(camiyeGitAyariniGuncelle.rejected, (state, action) => {
                state.hata = action.error.message || metin().muhafizAyar.hata.guncellenemedi;
            });
    },
});

export default camiyeGitSlice.reducer;
