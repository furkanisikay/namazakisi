// Tesbihin ipi: 33 tane, imame ve püskül. Küçük bir ip hesabı; three.js'e bağlı değildir. Ölçüler metre, z yukarı.
export const TANE = 33, RT = .0042, ARA = .0088, TUR = TANE + 1; // tane yarıçapı, iki tane arası, bir turdaki düğüm (imame dahil)
const IM = TANE, N = 38, KUY = [.019, .009, .017, .018]; // imame düğümü; imameden püskülün ucuna aralıklar
const YC = Float32Array.from({ length: N }, (_, i) => (i < TANE ? RT : i === IM ? .0046 : i === IM + 1 ? .003 : .0042));
const BAG = [...Array.from({ length: TUR }, (_, i) => [i, (i + 1) % TUR, i >= TANE - 1 ? ARA + .0014 : ARA]), ...KUY.map((b, i) => [IM + i, IM + i + 1, b])];
/** i düğümünün tutma noktasına ip boyunca uzaklığı (tane): + çekilmiş, avuç yanındaki kol. */
const uzak = (i, s) => { const k = ((s - i - .5) % TUR + TUR) % TUR; return k > TUR / 2 ? k - TUR : k; };
const kis = (x, a, b) => Math.min(b, Math.max(a, x)), yum = (x) => (x = kis(x, 0, 1), x * x * (3 - 2 * x));
/** Seccadede duran tesbih: tutulacak yerden öne uzanan söbe halka, püskülü kişiye bakar. */
export function serili([x, y]) {
  const d = new Float32Array(N * 3), n = 400, e = []; let u = 0;
  for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, r = 1 + .06 * Math.sin(2 * a + .8) + .035 * Math.sin(3 * a), p = [x + .037 * r * Math.sin(a) + .004 * Math.sin(2 * a), y - .057 * (1 - Math.cos(a) * r)]; if (i) u += Math.hypot(p[0] - e[i - 1][0], p[1] - e[i - 1][1]); e.push([...p, u]); }
  const boy = TANE * ARA + .0116, k = boy / u, cy = e[0][1]; let j = 0;
  for (let i = 0; i < TUR; i++) { const s = (i === IM ? 0 : .0102 + i * ARA) / k; while (e[j + 1][2] < s) j++; if (i === IM) j = 0; const f = (s - e[j][2]) / (e[j + 1][2] - e[j][2]); d[i * 3] = x + (e[j][0] + (e[j + 1][0] - e[j][0]) * f - x) * k; d[i * 3 + 1] = cy + (e[j][1] + (e[j + 1][1] - e[j][1]) * f - cy) * k; d[i * 3 + 2] = YC[i]; }
  let ux = d[IM * 3], uy = d[IM * 3 + 1], a = 1.25; for (let i = 0; i < 4; i++) { ux += Math.cos(a) * KUY[i]; uy += Math.sin(a) * KUY[i]; a += .22; d.set([ux, uy, YC[IM + 1 + i]], (IM + 1 + i) * 3); }
  return d;
}
/** Tutulan yerden u metre ötedeki ip noktası: önce tane yönünde, sonra işaret parmağının ucunu saran yoldan. u > 0 avuç yanı. */
function sar({ q, p, yol }, u, c) {
  const n = Math.abs(u), D = .0052; if (n <= D) { for (let j = 0; j < 3; j++) c[j] = q[j] + p[j] * u; return true; }
  let k = n - D, a = q.map((v, j) => v + p[j] * D * Math.sign(u)); for (const b of yol[u > 0 ? 0 : 1]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (k <= l) { for (let j = 0; j < 3; j++) c[j] = a[j] + (b[j] - a[j]) * k / l; return true; } k -= l; a = b; }
  c[0] = a[0]; c[1] = a[1]; c[2] = a[2] - k; return false;
}
/**
 * el: { tut, q, p, kap: [[A, B, r], …], yol: [avuç yanı, dış yan] }: tutulan nokta, tanenin çekildiği yön, parmak boğumları, ipin parmağı sardığı noktalar.
 * s: çekilen tane sayısı (kesirli). zemin(x, y, z): o noktanın altındaki kumaşın yüksekliği.
 */
export class Ip {
  constructor(yer) { this.L = serili(yer); this.p = this.L.slice(); this.o = this.p.slice(); this.tutuldu = false; this.uyku = true; }
  /** Bir yerden öbürüne atlanınca: tesbih ya seccadede durur ya da elden sarkar. */
  kur(el, s, zemin) {
    this.p.set(this.L); this.uyku = true; this.tutuldu = el.tut; this.q0 = null;
    if (el.tut) {
      const c = [0, 0, 0]; for (let i = 0; i < TUR; i++) { sar(el, uzak(i, s) * ARA, c); this.p.set(c, i * 3); }
      for (let i = IM + 1; i < N; i++) this.p.set([this.p[(i - 1) * 3] + .002, this.p[(i - 1) * 3 + 1] - .002, this.p[(i - 1) * 3 + 2] - KUY[i - IM - 1]], i * 3);
      this.o.set(this.p); for (let i = 0; i < 40; i++) this.adim(1 / 30, el, s, zemin);
    }
    this.o.set(this.p);
  }
  adim(dt, el, s, zemin) {
    const P = this.p, O = this.o, L = this.L; if (dt <= 0) return;
    if (!el.tut) { // bırakılınca seccadedeki yerine yayılır
      if (this.tutuldu) { this.tutuldu = false; this.uyku = false; } if (this.uyku) return;
      const k = 1 - Math.exp(-dt * 7); let en = 0; for (let i = 0; i < N * 3; i++) { const d = L[i] - P[i]; P[i] += d * k; en = Math.max(en, Math.abs(d)); } O.set(P); if (en < 2e-4) this.uyku = true; return;
    }
    this.tutuldu = true; this.uyku = false; const A = 5, h = Math.min(dt, 1 / 24) / A, { q, kap } = el, q0 = this.q0 && Math.hypot(...q.map((v, j) => v - this.q0[j])) < .1 ? this.q0 : q, zm = zemin ? Float32Array.from({ length: N }, (_, i) => zemin(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])) : null, son = Math.exp(-h * 5), Q = [0, 0, 0]; this.q0 = [...q];
    const alcak = 1 - yum((q[2] - .03) / .12), c = [0, 0, 0], V = new Float32Array(N * 3), el_ = { ...el, q: Q }, m = Float32Array.from({ length: TUR }, (_, i) => uzak(i, s));
    for (let a = 1; a <= A; a++) {
      for (let j = 0; j < 3; j++) Q[j] = q0[j] + (q[j] - q0[j]) * a / A;
      // komşu taneler birbirinin hızını paylaşır: çarpışmanın verdiği ani hız ipi büzüştürmez
      for (let i = 0; i < N * 3; i++) V[i] = kis((P[i] - O[i]) * son, -.007, .007);
      for (let i = 0; i < N; i++) { const g = i < TUR ? (i + TUR - 1) % TUR : i - 1, e = i < TUR ? (i + 1) % TUR : Math.min(N - 1, i + 1); for (let j = 0; j < 3; j++) { const x = i * 3 + j; O[x] = P[x]; P[x] += V[x] * .4 + (V[g * 3 + j] + V[e * 3 + j]) * .3 - (j === 2 ? 9.81 * h * h : 0); } }
      for (let t = 0; t < 16; t++) {
        for (const [i, j, b] of BAG) { const x = i * 3, y = j * 3, dx = P[y] - P[x], dy = P[y + 1] - P[x + 1], dz = P[y + 2] - P[x + 2], m = Math.hypot(dx, dy, dz) || 1e-9, f = (m - b) / m * .5; P[x] += dx * f; P[x + 1] += dy * f; P[x + 2] += dz * f; P[y] -= dx * f; P[y + 1] -= dy * f; P[y + 2] -= dz * f; }
        if (t % 4 === 1) for (let i = 0; i < N; i++) for (let j = i + 2; j < N; j++) { if (i === 0 && j === IM) continue; const x = i * 3, y = j * 3, dx = P[y] - P[x], dy = P[y + 1] - P[x + 1], dz = P[y + 2] - P[x + 2], r = YC[i] + YC[j], m2 = dx * dx + dy * dy + dz * dz; if (m2 >= r * r || (i >= IM && j >= IM)) continue; const m = Math.sqrt(m2) || 1e-9, f = (m - r) / m * .5; P[x] += dx * f; P[x + 1] += dy * f; P[x + 2] += dz * f; P[y] -= dx * f; P[y + 1] -= dy * f; P[y + 2] -= dz * f; }
        for (let i = 0; i < N; i++) {
          const x = i * 3, r = YC[i];
          if (i < TUR && Math.abs(m[i]) < 5 && sar(el_, m[i] * ARA, c)) { for (let j = 0; j < 3; j++) P[x + j] = c[j]; continue; } // parmağı saran taneler parmakla gider
          for (const [a_, b_, R] of kap) { const ux = b_[0] - a_[0], uy = b_[1] - a_[1], uz = b_[2] - a_[2], f = kis(((P[x] - a_[0]) * ux + (P[x + 1] - a_[1]) * uy + (P[x + 2] - a_[2]) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), dx = P[x] - a_[0] - ux * f, dy = P[x + 1] - a_[1] - uy * f, dz = P[x + 2] - a_[2] - uz * f, d = Math.hypot(dx, dy, dz) || 1e-9, g = R + r - d; if (g > 0) { const w = Math.min(g, .002) / d; P[x] += dx * w; P[x + 1] += dy * w; P[x + 2] += dz * w; } }
          const alt = Math.max(0, zm ? Math.min(zm[i], P[x + 2] + .003) : 0) + r; if (P[x + 2] < alt) { P[x + 2] = O[x + 2] = alt; for (let j = 0; j < 2; j++) { O[x + j] = P[x + j] - (P[x + j] - O[x + j]) * .5; if (alcak > 0 && alt < .02) P[x + j] += (L[x + j] - P[x + j]) * .004 * alcak; } }
        }
      }
    }
  }
}
