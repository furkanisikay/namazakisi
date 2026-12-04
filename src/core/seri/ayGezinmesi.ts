/**
 * İlerleme ekranında geçmiş aylar arasında gezinme. Ay "anahtar" olarak tutulur:
 * `yil * 12 + ay` (ay 0 tabanlı), böylece önceki/sonraki ay tek çıkarma/toplamadır.
 * SAF: tarih dışarıdan verilir.
 */
export const ayAnahtari = (yil: number, ay: number): number => yil * 12 + ay;

/** ISO tarihin (yyyy-MM-dd) ay anahtarı. Saat dilimine bakmaz (metinden okur). */
export const tarihtenAyAnahtari = (iso: string): number =>
  ayAnahtari(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1);

export const anahtardanAy = (anahtar: number): { yil: number; ay: number } => ({
  yil: Math.floor(anahtar / 12),
  ay: ((anahtar % 12) + 12) % 12,
});

/** Ayın ilk günü, ISO. */
export const anahtardanAyBasi = (anahtar: number): string => {
  const { yil, ay } = anahtardanAy(anahtar);
  return `${yil}-${String(ay + 1).padStart(2, '0')}-01`;
};

export interface AySiniri {
  /** Gidilebilecek en eski ay (ilk kaydın ayı; kayıt yoksa bu ay). */
  enEski: number;
  /** Bu ay — gelecek aylara gidilmez. */
  buAy: number;
}

export interface AyGezinmesi {
  onceki: number | null;
  sonraki: number | null;
  buAydaMi: boolean;
}

export function ayGezinmesiHesapla(gorunen: number, sinir: AySiniri): AyGezinmesi {
  const enEski = Math.min(sinir.enEski, sinir.buAy);
  return {
    onceki: gorunen > enEski ? gorunen - 1 : null,
    sonraki: gorunen < sinir.buAy ? gorunen + 1 : null,
    buAydaMi: gorunen >= sinir.buAy,
  };
}
