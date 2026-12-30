import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { LocalYatisHatirlatmaServisi } from '../../data/local/LocalYatisHatirlatmaServisi';
import { YatisHatirlatmaServisi } from '../../domain/services/YatisHatirlatmaServisi';
import {
    varsayilanYatisAyarlari,
    yatisAyarlariniBirlestir,
    type YatisAyarlari,
} from '../../core/yatis/yatisAyarlari';
import type { RootState } from './store';
import { ayarKaydedici } from './ayarKaydedici';
import { metin } from '../../core/dil/aktifDil';

/**
 * Yatış saatine göre yatsı hatırlatması + gün sonu muhasebesi (issue #290).
 * Desen: `cumaHatirlatmaSlice` (`*Yukle` / `*Guncelle`).
 */
interface YatisHatirlatmaState {
    ayarlar: YatisAyarlari;
    yukleniyor: boolean;
    hata: string | null;
}

const initialState: YatisHatirlatmaState = {
    // VARSAYILAN KAPALI: yatış saati kişiseldir, ayardan açılır.
    ayarlar: varsayilanYatisAyarlari(),
    yukleniyor: false,
    hata: null,
};

const { kaydedildi, kaydet } = ayarKaydedici<YatisAyarlari>('yatisHatirlatma');

export const yatisHatirlatmaAyarlariniYukle = createAsyncThunk('yatisHatirlatma/yukle', async () =>
    LocalYatisHatirlatmaServisi.getAyarlar()
);

/**
 * Ayarı kaydeder ve hatırlatmaları YENİDEN PLANLAR (koordinat store'dan).
 * Disk yazımı başarısızsa planlamaya devam edilmez (cuma deseni). Kısmi değişiklik
 * (adımlar, rızalar ya da eski `onceDk`) `yatisAyarlariniBirlestir`'den geçer: türev alan
 * adımlardan yeniden yazılır, rızalar yalnız ekranın açıkça geçtiği değerle değişir.
 */
export const yatisHatirlatmaAyariniGuncelle = createAsyncThunk(
    'yatisHatirlatma/guncelle',
    async (degisiklik: Partial<YatisAyarlari>, { getState, dispatch }) => {
        const state = getState() as RootState;
        await kaydet(dispatch, async () => {
            const yeni = yatisAyarlariniBirlestir((getState() as RootState).yatisHatirlatma.ayarlar, degisiklik);
            if (!(await LocalYatisHatirlatmaServisi.saveAyarlar(yeni))) throw new Error('Yatış hatırlatması ayarı kaydedilemedi');
            return yeni;
        });

        await YatisHatirlatmaServisi.getInstance().hatirlatmalariGuncelle(
            state.konum.koordinatlar ?? null,
            await LocalYatisHatirlatmaServisi.getAyarlar()
        );
        // Planlama sürerken yazılmış olabilir: store'a diskin SON hâli döner.
        return LocalYatisHatirlatmaServisi.getAyarlar();
    }
);

const yatisHatirlatmaSlice = createSlice({
    name: 'yatisHatirlatma',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(yatisHatirlatmaAyarlariniYukle.pending, (state) => {
                state.yukleniyor = true;
                state.hata = null;
            })
            .addCase(yatisHatirlatmaAyarlariniYukle.fulfilled, (state, action) => {
                state.yukleniyor = false;
                state.ayarlar = action.payload;
            })
            .addCase(yatisHatirlatmaAyarlariniYukle.rejected, (state, action) => {
                state.yukleniyor = false;
                state.hata = action.error.message || metin().muhafizAyar.hata.yuklenemedi;
            })
            .addCase(kaydedildi, (state, action) => {
                state.ayarlar = action.payload;
            })
            .addCase(yatisHatirlatmaAyariniGuncelle.fulfilled, (state, action) => {
                state.ayarlar = action.payload;
            })
            .addCase(yatisHatirlatmaAyariniGuncelle.rejected, (state, action) => {
                state.hata = action.error.message || metin().muhafizAyar.hata.guncellenemedi;
            });
    },
});

export default yatisHatirlatmaSlice.reducer;
