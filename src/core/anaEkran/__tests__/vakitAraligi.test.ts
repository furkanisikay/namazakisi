import { vakitAraligiMetni } from '../vakitAraligi';

const saat = (s: number, d: number) => new Date(2026, 11, 2, s, d);

describe('vakitAraligiMetni', () => {
  it('sabahın çıkışı öğle girişi değil, güneşin doğuşudur', () => {
    expect(vakitAraligiMetni({ vakit: 'imsak', girisSaati: '06:31', sonrakiGirisSaati: '13:02', cikis: saat(8, 3) })).toBe('06:31 - 08:03');
  });

  it('güneş ile öğle arasında kart öğleyi gösterir: öğle - ikindi', () => {
    expect(vakitAraligiMetni({ vakit: 'gunes', girisSaati: '13:02', sonrakiGirisSaati: '15:24', cikis: saat(13, 2) })).toBe('13:02 - 15:24');
  });

  it('yatsının çıkışı ertesi imsaktır', () => {
    expect(vakitAraligiMetni({ vakit: 'yatsi', girisSaati: '19:10', cikis: saat(6, 32) })).toBe('19:10 - 06:32');
  });
});
