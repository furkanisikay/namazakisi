import { turkceBulunmaEki, turkceIyelikEki, turkceSaatBulunmaEki } from '../turkceSayiEki';

describe('turkceIyelikEki', () => {
  test('15 -> "i" (on beş)', () => {
    expect(turkceIyelikEki(15)).toBe('i');
  });

  test('3 -> "ü" (üç)', () => {
    expect(turkceIyelikEki(3)).toBe('ü');
  });

  test('40 -> "ı" (kırk)', () => {
    expect(turkceIyelikEki(40)).toBe('ı');
  });

  test('20 -> "si" (yirmi — ünlüyle biter, tampon "s" gerekir)', () => {
    expect(turkceIyelikEki(20)).toBe('si');
  });

  test('0 -> "ı" (sıfır)', () => {
    expect(turkceIyelikEki(0)).toBe('ı');
  });

  test('2 -> "si" (iki — ünlüyle biter)', () => {
    expect(turkceIyelikEki(2)).toBe('si');
  });

  test('21 -> "i" (yirmi bir — son sözcük "bir")', () => {
    expect(turkceIyelikEki(21)).toBe('i');
  });

  test('60 -> "ı" (altmış)', () => {
    expect(turkceIyelikEki(60)).toBe('ı');
  });

  test('90 -> "ı" (doksan)', () => {
    expect(turkceIyelikEki(90)).toBe('ı');
  });

  test('7 -> "si" (yedi — ünlüyle biter)', () => {
    expect(turkceIyelikEki(7)).toBe('si');
  });

  test('negatif ve NaN girdide güvenli varsayılana düşer', () => {
    expect(turkceIyelikEki(-15)).toBe('i');
    expect(turkceIyelikEki(NaN)).toBe('i');
  });
});

describe('turkceBulunmaEki — okunuşa göre de/da/te/ta', () => {
  test.each([
    [1, 'de'], [2, 'de'], [3, 'te'], [4, 'te'], [5, 'te'], [6, 'da'], [7, 'de'], [8, 'de'], [9, 'da'],
    [10, 'da'], [20, 'de'], [30, 'da'], [40, 'ta'], [50, 'de'], [0, 'da'], [47, 'de'], [15, 'te'],
  ])('%i -> %s', (n, ek) => {
    expect(turkceBulunmaEki(n)).toBe(ek);
  });

  test('saatte dakika okunur, tam saatte saat', () => {
    expect(turkceSaatBulunmaEki(17, 47)).toBe('de'); // kırk yedide
    expect(turkceSaatBulunmaEki(17, 45)).toBe('te'); // kırk beşte
    expect(turkceSaatBulunmaEki(17, 0)).toBe('de'); // on yedide
    expect(turkceSaatBulunmaEki(13, 30)).toBe('da'); // otuzda
    expect(turkceSaatBulunmaEki(0, 0)).toBe('da'); // sıfırda
  });
});
