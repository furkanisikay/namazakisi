/**
 * Rehberdeki âyetlerin hafız kaydı: Mahmûd Halîl el-Husarî, tane tane (murattal) okuyuş.
 * Kayıt uygulamaya konmaz, ilk dinleyişte telefona iner. Kaynak ve şartlar: docs/ajan/namaz-rehberi.md
 */
const KOK = 'https://cdn.islamic.network/quran/audio/64/ar.husary/';

/** Rehberde geçen sûrelerden önceki âyetlerin sayısı (kayıtlar mushaf sırasıyla numaralı, 1-6236). */
export const ONCEKI_AYETLER: Readonly<Record<number, number>> = {
  1: 0, 2: 7, 14: 1750, 103: 6176, 105: 6188, 106: 6193, 107: 6197, 108: 6204, 109: 6207, 110: 6213, 111: 6216, 112: 6221, 113: 6225, 114: 6230,
};

/** Âyetin içinden başlayan okuma, saniye: Bakara 201'in kaydı "Rabbenâ âtinâ"dan önceki sözle başlar. */
const BASLANGIC: Readonly<Record<string, number>> = { '2:201': 5.5 };

/** "112:1" → kaydın mushaf sırası, adresi ve başlayacağı saniye. Tanınmayan âyette `null`. */
export function ayetKaydi(ayet: string): { no: number; adres: string; bas: number } | null {
  const [sure, sira] = ayet.split(':').map(Number);
  const no = ONCEKI_AYETLER[sure] + sira;
  return no > 0 ? { no, adres: `${KOK}${no}.mp3`, bas: BASLANGIC[ayet] ?? 0 } : null;
}
