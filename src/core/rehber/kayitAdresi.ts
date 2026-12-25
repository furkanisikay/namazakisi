/**
 * Rehberdeki âyetlerin hafız kaydı: Mahmûd Halîl el-Husarî, tane tane (murattal) okuyuş.
 * Kayıt uygulamaya konmaz, ilk dinleyişte telefona iner. Kaynak ve şartlar: docs/ajan/namaz-rehberi.md
 */
const KOK = 'https://cdn.islamic.network/quran/audio/64/ar.husary/';

/** Rehberde geçen sûrelerden önceki âyetlerin sayısı (kayıtlar mushaf sırasıyla numaralı, 1-6236). */
export const ONCEKI_AYETLER: Readonly<Record<number, number>> = {
  1: 0, 2: 7, 14: 1750, 33: 3533, 47: 4545, 48: 4583, 59: 5126, 78: 5672, 103: 6176, 105: 6188, 106: 6193, 107: 6197, 108: 6204, 109: 6207, 110: 6213, 111: 6216, 112: 6221, 113: 6225, 114: 6230,
};

/** Âyetin yalnız bir parçası okunuyorsa kayıttaki yeri, saniye: "Rabbenâ âtinâ…", "Fa'lem ennehû", "Gufrâneke…" ("2:285+"). */
const KESIT: Readonly<Record<string, { bas: number; son?: number }>> = { '2:201': { bas: 5.5 }, '47:19': { bas: 0, son: 3.65 }, '2:285+': { bas: 44.7 } };

/** "112:1" → kaydın mushaf sırası, adresi, başlayıp (varsa) biteceği saniye. Tanınmayan âyette `null`. */
export function ayetKaydi(ayet: string): { no: number; adres: string; bas: number; son?: number } | null {
  const [sure, sira] = ayet.split(':').map((x) => parseInt(x, 10));
  const no = ONCEKI_AYETLER[sure] + sira;
  return no > 0 ? { no, adres: `${KOK}${no}.mp3`, ...(KESIT[ayet] ?? { bas: 0 }) } : null;
}
