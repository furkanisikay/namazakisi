import { canliKarti, kartSaati } from '../canliKart';

const an = (s: number, d: number) => new Date(2026, 11, 17, s, d).getTime();

describe('canliKart — Now Bar kartı (sahip kararı 2026-12-17)', () => {
  test('vakit: başlıkta {kalan} kalır (native doldurur), gövdede çıkış saati', () => {
    expect(canliKarti('ikindi', an(17, 47), 'tr')).toEqual({
      baslik: '{kalan} kaldı',
      metin: "İkindi vakti 17:47'de çıkıyor",
      simge: 'ikindi',
    });
  });

  test('iftar akşamın girişini, cuma öğlenin girişini söyler', () => {
    expect(canliKarti('iftar', an(17, 45), 'tr').metin).toBe("Akşam vakti 17:45'te giriyor");
    expect(canliKarti('cuma', an(12, 30), 'tr').metin).toBe("Öğle vakti 12:30'da giriyor");
  });

  test('sahur, seri ve nafile', () => {
    expect(canliKarti('sahur', an(5, 52), 'tr').metin).toBe("Sahur 05:52'de bitiyor");
    expect(canliKarti('seri', an(6, 4), 'tr').metin).toBe("Seri günü 06:04'te bitiyor");
    expect(canliKarti('kusluk', an(11, 40), 'tr').metin).toBe("Kuşluk vakti 11:40'ta çıkıyor");
  });

  test('Türkçe dışında saat eksiz yazılır', () => {
    expect(kartSaati(an(9, 5), 'en')).toBe('09:05');
    expect(kartSaati(an(9, 5), 'tr')).toBe("09:05'te");
  });
});
