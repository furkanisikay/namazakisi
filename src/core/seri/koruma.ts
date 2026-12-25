/**
 * Seri koruması: her 7 tam günde bir koruma birikir, en çok 2 tane durur. Eksik gün kapanınca
 * (`gunKapanisi`) koruma varsa kendiliğinden harcanır; seri olduğu sayıda bekler, gün seriye eklenmez.
 */
export const KORUMA_BIRIKIM_GUNU = 7;
export const KORUMA_AZAMI = 2;

export interface KorumaDurumu {
  korumaSayisi: number;
  korumaBirikimi: number;
}

/** Kayıtta alan yoksa (güncelleme öncesi) süren serinin hak ettiği koruma sayılır. */
export const korumaOku = (durum: Partial<KorumaDurumu> & { mevcutSeri: number }): KorumaDurumu => {
  if (typeof durum.korumaSayisi === 'number') {
    return { korumaSayisi: durum.korumaSayisi, korumaBirikimi: durum.korumaBirikimi ?? 0 };
  }
  const korumaSayisi = Math.min(KORUMA_AZAMI, Math.floor(durum.mevcutSeri / KORUMA_BIRIKIM_GUNU));
  return {
    korumaSayisi,
    korumaBirikimi: korumaSayisi === KORUMA_AZAMI ? 0 : durum.mevcutSeri % KORUMA_BIRIKIM_GUNU,
  };
};

/** Bir tam gün eklenince. */
export const korumayiBiriktir = ({ korumaSayisi, korumaBirikimi }: KorumaDurumu): KorumaDurumu => {
  if (korumaSayisi >= KORUMA_AZAMI) return { korumaSayisi, korumaBirikimi: 0 };
  return korumaBirikimi + 1 >= KORUMA_BIRIKIM_GUNU
    ? { korumaSayisi: korumaSayisi + 1, korumaBirikimi: 0 }
    : { korumaSayisi, korumaBirikimi: korumaBirikimi + 1 };
};
