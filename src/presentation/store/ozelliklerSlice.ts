/**
 * Yeni Özellik Duyuruları State Yönetimi
 *
 * İki seviyeli durum:
 *   - gorulenIdler:       kullanıcı özelliği açtı/gördü → rozet kalkar
 *   - kapatilanKartIdler: tanıtım kartı kapatıldı → kart bir daha gelmez (rozet kalır)
 */

import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { Logger } from '../../core/utils/Logger';
import type { RootState } from './store';

interface OzelliklerKalici {
    gorulenIdler: string[];
    kapatilanKartIdler: string[];
}

interface OzelliklerState extends OzelliklerKalici {
    yuklendi: boolean;
}

const initialState: OzelliklerState = {
    gorulenIdler: [],
    kapatilanKartIdler: [],
    yuklendi: false,
};

async function kaydet({ gorulenIdler, kapatilanKartIdler }: OzelliklerKalici): Promise<void> {
    await AsyncStorage.setItem(
        DEPOLAMA_ANAHTARLARI.GORULEN_OZELLIKLER,
        JSON.stringify({ gorulenIdler, kapatilanKartIdler })
    );
}

export const ozellikleriYukle = createAsyncThunk(
    'ozellikler/yukle',
    async () => {
        try {
            const veri = await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.GORULEN_OZELLIKLER);
            if (!veri) return { gorulenIdler: [], kapatilanKartIdler: [] } as OzelliklerKalici;
            const parsed = JSON.parse(veri) as Partial<OzelliklerKalici>;
            return {
                gorulenIdler: parsed.gorulenIdler ?? [],
                kapatilanKartIdler: parsed.kapatilanKartIdler ?? [],
            } as OzelliklerKalici;
        } catch (hata) {
            Logger.error('OzelliklerSlice', 'Görülen özellikler yüklenemedi', hata);
            return { gorulenIdler: [], kapatilanKartIdler: [] } as OzelliklerKalici;
        }
    }
);

/** Durum `pending`'de birleşmiştir (aynı anda gelen işaretler birbirini ezmesin); burada yalnız yazılır. */
export const ozellikGorulduIsaretle = createAsyncThunk(
    'ozellikler/gorulduIsaretle',
    async (_id: string | string[], { getState }) => {
        try {
            await kaydet((getState() as RootState).ozellikler);
        } catch (hata) {
            Logger.error('OzelliklerSlice', 'Görüldü işaretlenemedi', hata);
        }
    }
);

export const ozellikKartiKapat = createAsyncThunk(
    'ozellikler/kartiKapat',
    async (_id: string, { getState }) => {
        try {
            await kaydet((getState() as RootState).ozellikler);
        } catch (hata) {
            Logger.error('OzelliklerSlice', 'Kart kapatılamadı', hata);
        }
    }
);

const ozelliklerSlice = createSlice({
    name: 'ozellikler',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(ozellikleriYukle.fulfilled, (state, action) => {
                state.gorulenIdler = action.payload.gorulenIdler;
                state.kapatilanKartIdler = action.payload.kapatilanKartIdler;
                state.yuklendi = true;
            })
            .addCase(ozellikGorulduIsaretle.pending, (state, action) => {
                state.gorulenIdler = Array.from(new Set(state.gorulenIdler.concat(action.meta.arg)));
            })
            .addCase(ozellikKartiKapat.pending, (state, action) => {
                state.kapatilanKartIdler = Array.from(new Set(state.kapatilanKartIdler.concat(action.meta.arg)));
            });
    },
});

export default ozelliklerSlice.reducer;
