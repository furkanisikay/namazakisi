/**
 * Namaz state yonetimi
 * Sadece Local veri kaynaklarini yonetir (Offline-only)
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import {
  GunlukNamazlar,
  HaftalikIstatistik,
  AylikIstatistik,
  GunlukIstatistik,
} from '../../core/types';
import { NamazAdi, NAMAZ_ISIMLERI } from '../../core/constants/UygulamaSabitleri';
import * as LocalNamazServisi from '../../data/local/LocalNamazServisi';
import {
  bugunuAl,
  gunEkle,
  gunKisaAdiniAl,
  haftaninBaslangiciniAl,
  ayinIlkGunuAl,
  ayinSonGunuAl,
  ayAdiniAl,
  tarihAraliginiAl,
  ISOTarihiDateNesnesiNeCevir,
} from '../../core/utils/TarihYardimcisi';

interface NamazState {
  mevcutTarih: string;
  gunlukNamazlar: GunlukNamazlar | null;
  haftalikIstatistik: HaftalikIstatistik | null;
  aylikIstatistik: AylikIstatistik | null;
  yukleniyor: boolean;
  guncelleniyor: boolean;
  hata: string | null;
  /** Son gün okuması: hızlı gün gezerken geride kalan okuma ekranı eski güne çekmesin. */
  sonYuklemeIstegi?: string;
}

const baslangicDurumu: NamazState = {
  mevcutTarih: bugunuAl(),
  gunlukNamazlar: null,
  haftalikIstatistik: null,
  aylikIstatistik: null,
  yukleniyor: false,
  guncelleniyor: false,
  hata: null,
};

/**
 * Istatistik hesaplama yardimci fonksiyonu
 */
const istatistikHesapla = (namazlar: GunlukNamazlar): { toplam: number; tamamlanan: number; yuzde: number } => {
  const toplam = namazlar.namazlar.length;
  const tamamlanan = namazlar.namazlar.filter(n => n.tamamlandi).length;
  const yuzde = toplam > 0 ? Math.round((tamamlanan / toplam) * 100) : 0;
  return { toplam, tamamlanan, yuzde };
};

/**
 * Belirli bir tarihe ait namazlari yukler
 */
export const namazlariYukle = createAsyncThunk(
  'namaz/namazlariYukle',
  async ({ tarih }: { tarih: string }) => {
    const yanit = await LocalNamazServisi.localNamazlariGetir(tarih);
    if (!yanit.basarili || !yanit.veri) {
      throw new Error(yanit.hata || 'Namazlar yuklenemedi');
    }
    return yanit.veri;
  }
);

/**
 * Namaz durumunu degistirir
 */
export const namazDurumunuDegistir = createAsyncThunk(
  'namaz/namazDurumunuDegistir',
  async (
    { tarih, namazAdi, tamamlandi, cemaatle, kaynak }:
      { tarih: string; namazAdi: NamazAdi; tamamlandi: boolean; cemaatle?: boolean; kaynak?: string }
  ) => {
    const yanit = await LocalNamazServisi.localNamazDurumunuGuncelle(tarih, namazAdi, tamamlandi, cemaatle, undefined, kaynak);
    return { tarih, namazAdi, tamamlandi, cemaatle, gec: yanit?.veri?.gec === true };
  }
);

/**
 * Tum namazlari tamamlandi olarak isaretler
 */
export const tumNamazlariTamamla = createAsyncThunk(
  'namaz/tumNamazlariTamamla',
  async ({ tarih }: { tarih: string }) => {
    await LocalNamazServisi.localTumNamazlariGuncelle(tarih, true);
    return tarih;
  }
);

/**
 * Tum namazlari tamamlanmadi olarak isaretler
 */
export const tumNamazlariSifirla = createAsyncThunk(
  'namaz/tumNamazlariSifirla',
  async ({ tarih }: { tarih: string }) => {
    await LocalNamazServisi.localTumNamazlariGuncelle(tarih, false);
    return tarih;
  }
);

/**
 * Haftalik istatistikleri yukler
 */
export const haftalikIstatistikleriYukle = createAsyncThunk(
  'namaz/haftalikIstatistikleriYukle',
  async () => {
    const bugun = bugunuAl();
    const haftaninBaslangici = haftaninBaslangiciniAl(bugun);
    const haftaninBitisi = gunEkle(haftaninBaslangici, 6);

    const yanit = await LocalNamazServisi.localTarihAraligindakiNamazlariGetir(
      haftaninBaslangici,
      haftaninBitisi
    );
    const gunlukVeriler = yanit.veri || [];

    // Eksik gunleri tamamla
    const tumTarihler = tarihAraliginiAl(haftaninBaslangici, haftaninBitisi);
    const mevcutTarihler = new Set(gunlukVeriler.map(g => g.tarih));

    tumTarihler.forEach(tarih => {
      if (!mevcutTarihler.has(tarih)) {
        gunlukVeriler.push({
          tarih,
          namazlar: NAMAZ_ISIMLERI.map(namazAdi => ({
            namazAdi,
            tamamlandi: false,
            tarih,
          })),
        });
      }
    });

    // Tarihe gore sirala
    gunlukVeriler.sort((a, b) => a.tarih.localeCompare(b.tarih));

    // Istatistikleri hesapla
    const gunlukIstatistikler: GunlukIstatistik[] = gunlukVeriler.map(gun => {
      const stats = istatistikHesapla(gun);
      return {
        tarih: gun.tarih,
        gunAdi: gunKisaAdiniAl(gun.tarih),
        toplamNamaz: stats.toplam,
        tamamlananNamaz: stats.tamamlanan,
        tamamlanmaYuzdesi: stats.yuzde,
      };
    });

    const toplamNamaz = gunlukIstatistikler.reduce((acc, g) => acc + g.toplamNamaz, 0);
    const tamamlananNamaz = gunlukIstatistikler.reduce((acc, g) => acc + g.tamamlananNamaz, 0);
    const enIyiGun = gunlukIstatistikler.reduce((max, g) =>
      g.tamamlanmaYuzdesi > (max?.tamamlanmaYuzdesi || 0) ? g : max,
      gunlukIstatistikler[0] || null
    );

    const haftalikIstatistik: HaftalikIstatistik = {
      baslangicTarihi: haftaninBaslangici,
      bitisTarihi: haftaninBitisi,
      toplamNamaz,
      tamamlananNamaz,
      tamamlanmaYuzdesi: toplamNamaz > 0 ? Math.round((tamamlananNamaz / toplamNamaz) * 100) : 0,
      gunlukVeriler: gunlukIstatistikler,
      enIyiGun,
    };

    return haftalikIstatistik;
  }
);

/**
 * Aylik istatistikleri yukler
 */
export const aylikIstatistikleriYukle = createAsyncThunk(
  'namaz/aylikIstatistikleriYukle',
  /** `ayBasi`: gösterilecek ayın herhangi bir günü (ISO); yoksa bu ay. */
  async (ayBasi: string | undefined) => {
    const bugun = bugunuAl();
    const ayinBaslangici = ayinIlkGunuAl(ayBasi ?? bugun);
    // Bu ayda gelecek günler sayılmaz (kılınmamış gibi oranı düşürüyordu).
    const sonGun = ayinSonGunuAl(ayinBaslangici);
    const ayinBitisi = sonGun > bugun ? bugun : sonGun;
    // `new Date('YYYY-MM-DD')` UTC okur; batıdaki saat diliminde önceki aya kayardı.
    const tarihObj = ISOTarihiDateNesnesiNeCevir(ayinBaslangici);

    const yanit = await LocalNamazServisi.localTarihAraligindakiNamazlariGetir(
      ayinBaslangici,
      ayinBitisi
    );
    const gunlukVeriler = yanit.veri || [];

    // Namaz bazinda sayilari hesapla
    const namazSayilari: Record<string, { tamamlanan: number; toplam: number }> = {};
    NAMAZ_ISIMLERI.forEach(namazAdi => {
      namazSayilari[namazAdi] = { tamamlanan: 0, toplam: 0 };
    });

    let toplamNamaz = 0;
    let tamamlananNamaz = 0;
    let cemaatleNamaz = 0;
    const aktifGunler = new Set<string>();

    gunlukVeriler.forEach(gun => {
      gun.namazlar.forEach(namaz => {
        toplamNamaz++;
        namazSayilari[namaz.namazAdi].toplam++;

        if (namaz.tamamlandi) {
          tamamlananNamaz++;
          if (namaz.cemaatle) cemaatleNamaz++;
          namazSayilari[namaz.namazAdi].tamamlanan++;
          aktifGunler.add(gun.tarih);
        }
      });
    });

    const namazBazindaYuzdeler: Record<NamazAdi, number> = {} as Record<NamazAdi, number>;
    NAMAZ_ISIMLERI.forEach(namazAdi => {
      const { tamamlanan, toplam } = namazSayilari[namazAdi];
      namazBazindaYuzdeler[namazAdi] = toplam > 0 ? Math.round((tamamlanan / toplam) * 100) : 0;
    });

    const aylikIstatistik: AylikIstatistik = {
      ay: tarihObj.getMonth(),
      yil: tarihObj.getFullYear(),
      ayAdi: ayAdiniAl(tarihObj.getMonth()),
      toplamNamaz,
      tamamlananNamaz,
      tamamlanmaYuzdesi: toplamNamaz > 0 ? Math.round((tamamlananNamaz / toplamNamaz) * 100) : 0,
      aktifGunSayisi: aktifGunler.size,
      namazBazindaYuzdeler,
      cemaatleNamaz,
    };

    return aylikIstatistik;
  }
);

const namazSlice = createSlice({
  name: 'namaz',
  initialState: baslangicDurumu,
  reducers: {
    tarihiDegistir: (state, action: PayloadAction<string>) => {
      state.mevcutTarih = action.payload;
    },
    hataTemizle: (state) => {
      state.hata = null;
    },
  },
  extraReducers: (builder) => {
    // Namazlari yukle
    builder
      .addCase(namazlariYukle.pending, (state, action) => {
        state.sonYuklemeIstegi = action.meta?.requestId;
        state.yukleniyor = true;
        state.hata = null;
      })
      .addCase(namazlariYukle.fulfilled, (state, action) => {
        if (state.sonYuklemeIstegi && state.sonYuklemeIstegi !== action.meta?.requestId) return;
        state.yukleniyor = false;
        state.gunlukNamazlar = action.payload;
        state.mevcutTarih = action.payload.tarih;
      })
      .addCase(namazlariYukle.rejected, (state, action) => {
        state.yukleniyor = false;
        state.hata = action.error.message || 'Namazlar yuklenemedi';
      });

    // Namaz durumu degistir
    builder
      .addCase(namazDurumunuDegistir.pending, (state) => {
        state.guncelleniyor = true;
      })
      .addCase(namazDurumunuDegistir.fulfilled, (state, action) => {
        state.guncelleniyor = false;
        if (state.gunlukNamazlar && state.gunlukNamazlar.tarih === action.payload.tarih) {
          const namaz = state.gunlukNamazlar.namazlar.find(
            n => n.namazAdi === action.payload.namazAdi
          );
          if (namaz) {
            const { tamamlandi, cemaatle, gec } = action.payload;
            namaz.tamamlandi = tamamlandi;
            if (gec) namaz.gec = true;
            else delete namaz.gec;
            // Servisle aynı kural: verilmezse korunur, kılınmadı olunca düşer.
            if (!tamamlandi || cemaatle === false) delete namaz.cemaatle;
            else if (cemaatle) namaz.cemaatle = true;
          }
        }
      })
      .addCase(namazDurumunuDegistir.rejected, (state, action) => {
        state.guncelleniyor = false;
        state.hata = action.error.message || 'Namaz durumu guncellenemedi';
      });

    // Tum namazlari tamamla
    builder
      .addCase(tumNamazlariTamamla.fulfilled, (state, action) => {
        if (state.gunlukNamazlar && state.gunlukNamazlar.tarih === action.payload) {
          state.gunlukNamazlar.namazlar.forEach(namaz => {
            namaz.tamamlandi = true;
          });
        }
      });

    // Tum namazlari sifirla
    builder
      .addCase(tumNamazlariSifirla.fulfilled, (state, action) => {
        if (state.gunlukNamazlar && state.gunlukNamazlar.tarih === action.payload) {
          state.gunlukNamazlar.namazlar.forEach(namaz => {
            namaz.tamamlandi = false;
          });
        }
      });

    // Haftalik istatistikler
    builder
      .addCase(haftalikIstatistikleriYukle.pending, (state) => {
        state.yukleniyor = true;
      })
      .addCase(haftalikIstatistikleriYukle.fulfilled, (state, action) => {
        state.yukleniyor = false;
        state.haftalikIstatistik = action.payload;
      })
      .addCase(haftalikIstatistikleriYukle.rejected, (state, action) => {
        state.yukleniyor = false;
        state.hata = action.error.message || 'Haftalik istatistikler yuklenemedi';
      });

    // Aylik istatistikler
    builder
      .addCase(aylikIstatistikleriYukle.pending, (state) => {
        state.yukleniyor = true;
      })
      .addCase(aylikIstatistikleriYukle.fulfilled, (state, action) => {
        state.yukleniyor = false;
        state.aylikIstatistik = action.payload;
      })
      .addCase(aylikIstatistikleriYukle.rejected, (state, action) => {
        state.yukleniyor = false;
        state.hata = action.error.message || 'Aylik istatistikler yuklenemedi';
      });
  },
});

export const { tarihiDegistir, hataTemizle } = namazSlice.actions;
export default namazSlice.reducer;

