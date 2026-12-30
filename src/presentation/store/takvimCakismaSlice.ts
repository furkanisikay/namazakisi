import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { LocalTakvimCakismaServisi } from '../../data/local/LocalTakvimCakismaServisi';
import { TakvimCakismaServisi } from '../../domain/services/TakvimCakismaServisi';
import {
    takvimCakismaAyarlariniBirlestir,
    varsayilanTakvimCakismaAyarlari,
    type TakvimCakismaAyarlari,
} from '../../core/takvimCakisma/takvimCakismaAyarlari';
import type { RootState } from './store';
import { ayarKaydedici } from './ayarKaydedici';
import { metin } from '../../core/dil/aktifDil';

interface TakvimCakismaState {
    ayarlar: TakvimCakismaAyarlari;
    yukleniyor: boolean;
    hata: string | null;
}

const initialState: TakvimCakismaState = {
    ayarlar: varsayilanTakvimCakismaAyarlari(),
    yukleniyor: false,
    hata: null,
};

const { kaydedildi, kaydet } = ayarKaydedici<TakvimCakismaAyarlari>('takvimCakisma');

export const takvimCakismaAyarlariniYukle = createAsyncThunk('takvimCakisma/yukle', async () =>
    LocalTakvimCakismaServisi.getAyarlar()
);

/**
 * Ayarı kaydeder ve uyarıları YENİDEN PLANLAR (issue #291). Koordinat
 * store'dan okunup servise PARAMETRE geçilir (cuma deseni).
 *
 * RIZA: `aktif: true` yalnız `rizaZamani` ile birlikte anlamlıdır (normalize
 * rızasız açık kaydı kapatır). Kapatmak YALNIZ takvim rıza kaydını SİLER — yeniden açan
 * kullanıcı açıklamayı yeniden görür; sesli/alarm rızası (`sesliOnayi`, `alarmOnayi`)
 * ayardır, kalır (nafile emsali). Birleştirme + göç saf modülde
 * (`takvimCakismaAyarlariniBirlestir`): eski `oncedenDk` değişikliği ilk adıma yazılır.
 */
export const takvimCakismaAyariniGuncelle = createAsyncThunk(
    'takvimCakisma/guncelle',
    async (degisiklik: Partial<TakvimCakismaAyarlari>, { getState, dispatch }) => {
        const state = getState() as RootState;
        await kaydet(dispatch, async () => {
            const yeni = takvimCakismaAyarlariniBirlestir((getState() as RootState).takvimCakisma.ayarlar, degisiklik);
            if (!(await LocalTakvimCakismaServisi.saveAyarlar(yeni))) throw new Error('Takvim çakışması ayarı kaydedilemedi');
            return yeni;
        });

        await TakvimCakismaServisi.getInstance().hatirlatmalariGuncelle(state.konum.koordinatlar ?? null);
        return LocalTakvimCakismaServisi.getAyarlar();
    }
);

const takvimCakismaSlice = createSlice({
    name: 'takvimCakisma',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(takvimCakismaAyarlariniYukle.pending, (state) => {
                state.yukleniyor = true;
                state.hata = null;
            })
            .addCase(takvimCakismaAyarlariniYukle.fulfilled, (state, action) => {
                state.yukleniyor = false;
                state.ayarlar = action.payload;
            })
            .addCase(takvimCakismaAyarlariniYukle.rejected, (state, action) => {
                state.yukleniyor = false;
                state.hata = action.error.message || metin().muhafizAyar.hata.yuklenemedi;
            })
            .addCase(kaydedildi, (state, action) => {
                state.ayarlar = action.payload;
            })
            .addCase(takvimCakismaAyariniGuncelle.fulfilled, (state, action) => {
                state.ayarlar = action.payload;
            })
            .addCase(takvimCakismaAyariniGuncelle.rejected, (state, action) => {
                state.hata = action.error.message || metin().muhafizAyar.hata.guncellenemedi;
            });
    },
});

export default takvimCakismaSlice.reducer;
