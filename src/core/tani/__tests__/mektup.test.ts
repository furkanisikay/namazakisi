import { githubAdresi, mektupGovdesi } from '../mektup';

const mektup = { baslik: 'Vakit yanlış', selam: 'Selamün aleyküm,', yazi: 'ikindi & akşam', ekler: ['Sürüm 1', 'Pixel 8, Android 16', 'İstanbul'] };

it('GitHub sayfası herkese açık: telefon, şehir ve ek satırlar adrese KONMAZ', () => {
  const adres = githubAdresi(mektup, 'Sürüm 1');
  const u = new URL(adres);
  expect(u.origin + u.pathname).toBe('https://github.com/furkanisikay/namazakisi/issues/new');
  expect(u.searchParams.get('title')).toBe('Vakit yanlış');
  expect(u.searchParams.get('body')).toBe('ikindi & akşam\n\nSürüm 1');
});

it('boş mektupta seçilen konu gövdeye geçer', () => {
  expect(mektupGovdesi({ ...mektup, yazi: ' ', ekler: [] })).toBe('Selamün aleyküm,\n\nVakit yanlış');
});
