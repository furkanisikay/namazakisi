import { ARA, Ip, RT, serili, TANE, TUR } from '../../../../scripts/rehber/kaynak/tesbih.js';

const zemin = () => 0;
const nokta = (p: Float32Array, i: number) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
const uzaklik = (p: Float32Array, i: number, j: number) => Math.hypot(...nokta(p, i).map((v, k) => v - nokta(p, j)[k]));
/** Yukarıda duran el: başparmak ile işaret parmağı taneyi tutar, ip iki yandan sarkar. */
const el = { tut: true, q: [0, 0, 0.3], p: [1, 0, 0], kap: [[[0, -0.02, 0.3], [0, 0.02, 0.3], 0.004]], yol: [[[0.008, 0, 0.294]], [[-0.008, 0, 0.294]]] };

test('tesbih 33 tane ve bir imamedir; seccadede dururken taneleri eşit aralıklı, iç içe değil', () => {
  const p = serili([0, 0]);
  expect(TUR).toBe(TANE + 1);
  for (let i = 0; i < TANE - 1; i++) expect(uzaklik(p, i, i + 1)).toBeCloseTo(ARA, 3);
  for (let i = 0; i < TANE; i++) for (let j = i + 2; j < TANE; j++) expect(uzaklik(p, i, j)).toBeGreaterThan(2 * RT);
});

test('tane çekilirken ip uzamaz, yere girmez; bırakılınca yerine döner', () => {
  const ip = new Ip([0, 0]);
  ip.kur(el, 0, zemin);
  for (let s = 0; s <= 34; s += 0.1) {
    ip.adim(1 / 30, el, s, zemin);
    for (let i = 0; i < TANE - 1; i++) expect(uzaklik(ip.p, i, i + 1)).toBeLessThan(ARA * 1.35);
    for (let i = 0; i < 38; i++) expect(ip.p[i * 3 + 2]).toBeGreaterThan(0);
  }
  for (let k = 0; k < 90; k++) ip.adim(1 / 30, { tut: false }, 0, null);
  expect(ip.uyku).toBe(true);
  ip.p.forEach((v, i) => expect(v).toBeCloseTo(ip.L[i], 3));
});
