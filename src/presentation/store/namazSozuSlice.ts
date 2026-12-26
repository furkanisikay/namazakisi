import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { gorulenleriNormalize } from '../../core/namazSozu/namazSozu';
import { Depolama } from '../../data/local/Depolama';

/** Anlamı görülen namaz sözleri (`core/namazSozu`). `yuklendi` olmadan ana ekran söz seçmez. */
export interface NamazSozuState {
  gorulen: Record<string, string>;
  yuklendi: boolean;
}

const initialState: NamazSozuState = { gorulen: {}, yuklendi: false };

export const namazSozleriniYukle = createAsyncThunk('namazSozu/yukle', async () =>
  gorulenleriNormalize(await Depolama.oku<unknown>(DEPOLAMA_ANAHTARLARI.NAMAZ_SOZLERI)),
);

/** Sözü o günle kaydeder; daha önce görüldüyse ilk günü korunur. */
export const sozGoruldu = createAsyncThunk('namazSozu/goruldu', async ({ id, gun }: { id: string; gun: string }) =>
  Depolama.guncelle<Record<string, string>>(DEPOLAMA_ANAHTARLARI.NAMAZ_SOZLERI, (mevcut) => ({
    [id]: gun,
    ...gorulenleriNormalize(mevcut),
  })),
);

const namazSozuSlice = createSlice({
  name: 'namazSozu',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(namazSozleriniYukle.fulfilled, (state, action) => {
        state.gorulen = action.payload;
        state.yuklendi = true;
      })
      // Okunamayan kayıt ana ekranı sözsüz bırakmasın.
      .addCase(namazSozleriniYukle.rejected, (state) => {
        state.yuklendi = true;
      })
      .addCase(sozGoruldu.fulfilled, (state, action) => {
        state.gorulen = action.payload;
      });
  },
});

export default namazSozuSlice.reducer;
