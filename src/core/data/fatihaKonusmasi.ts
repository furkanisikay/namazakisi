/**
 * Fâtiha'nın karşılıklı konuşması (kudsî hadis; Müslim, Salât 38) ve namaz sözlerinin Türkçe sahne adları.
 * Metin hadeethenc.com/tr/browse/hadith/65099 çevirisinden BİREBİR; yalnız Türkçede gösterilir
 * (`hadisGosterilir`). Alıntıdır: ekranda künyesiyle durur, "namazınız kabul oldu" anlamı verilmez.
 */
export const FATIHA_KONUSMASI: readonly { siz: string; karsilik: string }[] = [
  { siz: 'Hamt âlemlerin Rabbi Allah’a mahsustur', karsilik: 'Kulum bana hamdetti' },
  { siz: 'er-Rahmân er-Rahîm', karsilik: 'Kulum beni övdü' },
  { siz: 'Ceza gününün tek sahibi', karsilik: 'Kulum benim yüceliğimi dile getirdi' },
  { siz: 'Ancak sana ibadet eder ve yalnız senden yardım dileriz', karsilik: 'Bu, kulumla benim aramda ortak olan kısımdır' },
  { siz: 'Bizi dosdoğru yola ilet', karsilik: 'Kuluma istediği verilecektir' },
];
export const FATIHA_KONUSMASI_KAYNAK = 'Kudsî hadis. Müslim, Salât 38';

/** Fâtiha 2-7'nin Türkçe anlamı: ilk beşi yukarıdaki çeviriden, sonuncusu QuranEnc `turkish_rwwad` 1.0.4. */
export const FATIHA_ANLAM_TR: readonly string[] = [
  'Hamt âlemlerin Rabbi Allah’a mahsustur.',
  'O Rahmân’dır, Rahîm’dir.',
  'Ceza gününün tek sahibi.',
  'Ancak sana ibadet eder ve yalnız senden yardım dileriz.',
  'Bizi dosdoğru yola ilet.',
  'Nimet verdiğin kimselerin yoluna. Gazaba uğrayanların ve sapanların değil.',
];

/** Sözün namazdaki yeri; öbür diller duruşun sözlükteki adını kullanır. */
export const AN_TR: Readonly<Record<string, string>> = {
  secde: 'Secdede',
  ruku: 'Rükûda',
  semi: 'Rükûdan kalkarken',
  rabbena: 'Doğrulunca',
  tahiyyat: 'Oturuşta',
  sehadet: 'Oturuşta',
  salli: 'Son oturuşta',
  barik: 'Son oturuşta',
  rabbenaAtina: 'Selamdan önce',
  tekbir: 'Namaza başlarken',
  subhaneke: 'Namaza başlarken',
  euzuBesmele: 'Fâtiha’dan önce',
  selam: 'Namazdan çıkarken',
};

/** Söz sahnelerinin Türkçe cümleleri; öbür diller sözlükteki yalın karşılığa düşer (`namazSozu.ts`). */
export const SAHNE_TR = {
  baslik: 'Namazda söyledikleriniz',
  konusma: 'Siz Fâtiha’yı okurken Allah ne buyuruyor',
  dunEksik: 'Dün eksik kaldı',
  kapiAcik: 'Kapı açık',
  kapiAcildi: 'Artık ne söylediğinizi biliyorsunuz',
};
