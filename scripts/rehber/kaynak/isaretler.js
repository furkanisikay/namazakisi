// Yön işaretleri: bakış, el, ayak ve göğüs. Noktalar iskeletten gelir, sahnenin üstündeki 2B tuvale çizilir.
import { Vector3 } from './uc.js';
import { ayar } from './metin.js';
export const RENK = { goz: '#0b7a82', el: '#c04f12', ayak: '#6547b5', gov: '#2c7a3f' };
const v = () => new Vector3(), kis = (x, a, b) => Math.min(b, Math.max(a, x)), YAZI = p => `500 ${p}px Rehber,system-ui,-apple-system,sans-serif`;
const segman = (p, a, b, g) => { g.subVectors(b, a); const t = kis(((p.x - a.x) * g.x + (p.y - a.y) * g.y + (p.z - a.z) * g.z) / g.lengthSq(), 0, 1); return Math.hypot(p.x - a.x - g.x * t, p.y - a.y - g.y * t, p.z - a.z - g.z * t); };
/** düğmelerin arasına sığmayan yazı, ortasına en yakın boşluktan iki satıra bölünür */
const bol = (c, m, en) => { if (c.measureText(m).width <= en) return [m]; let k = -1; for (let i = 0; i < m.length; i++) if (m[i] === ' ' && Math.abs(i - m.length / 2) < Math.abs(k - m.length / 2)) k = i; return k < 0 ? [m] : [m.slice(0, k), m.slice(k + 1)]; };
const BOY = ayar.tv ? 18 : 13, K = BOY / 13; // yazı boyu: televizyonda odanın öbür ucundan okunur
export class Isaretler {
  constructor(tuval) { this.t = tuval; this.c = tuval.getContext('2d'); this.g = { goz: 0, el: 0, ayak: 0, gov: 0 }; this.et = {}; }
  /** cemaatte kim kim: başın üstünde küçük ad */
  adlar(kam, w, h, bos) {
    const { c } = this, q = v(), d = document.getElementById('namazsec').getBoundingClientRect(), t = this.t.getBoundingClientRect(), sol = d.left - t.left - 6, sag = d.right - t.left + 6, alt = d.bottom - t.top; c.globalAlpha = 1; c.font = `600 ${BOY}px Rehber,system-ui,-apple-system,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    this.kisiler.forEach(([ad, k], i) => {
      const i_ = k.i || k; k.nokta(i_.h.bas, i_.h.nok.bas, q); q.z += .2; if (q.z < .8) { const g = k.nokta(i_.h.yon.gov[0], i_.h.yon.gov[1], v()); g.z += .16; q.lerp(g, kis((.8 - q.z) / .35, 0, 1)); } q.project(kam); const en = c.measureText(ad).width + 18 * K; let x = kis((q.x + 1) / 2 * w, bos[0] + en / 2, w - bos[1] - en / 2); let y = (1 - q.y) / 2 * h - 12;
      if (y - 12 < alt && y + 16 > alt) y = alt + 14; // az biniyorsa düğmenin hemen altına iner, kişinin başında kalır
      if (y - 12 < alt && x + en / 2 > sol && x - en / 2 < sag) x = sol > w - sag ? sol - en / 2 : sag + en / 2; // ad, namaz düğmesinin altında kalmaz
      c.shadowColor = '#0006'; c.shadowBlur = 6; c.shadowOffsetY = 1; c.fillStyle = i ? '#26302e' : RENK.goz; c.beginPath(); c.roundRect(x - en / 2, y - 12 * K, en, 24 * K, 12 * K); c.moveTo(x - 5 * K, y + 11 * K); c.lineTo(x, y + 17 * K); c.lineTo(x + 5 * K, y + 11 * K); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = '#fff'; c.fillText(ad, x, y + 1);
    });
  }
  /** acik: {goz,el,ayak,gov}; tarif: adımın işaretleri; durgun: yazılar görünsün mü (bütün görünümde, figür yerine oturunca); bos: yazıların girmeyeceği kenar payı [sol, sağ, alt] */
  ciz(insan, kam, acik, tarif, durgun, dt, bos, tane) {
    const { t, c, g } = this, w = t.clientWidth, h = t.clientHeight, o = Math.min(devicePixelRatio, 2); if (t.width !== Math.round(w * o) || t.height !== Math.round(h * o)) { t.width = Math.round(w * o); t.height = Math.round(h * o); }
    const f = dt > 1 ? 1 : 1 - Math.exp(-dt * 14); let var_ = false; for (const k in g) { g[k] += ((acik[k] && tarif[k] ? 1 : 0) - g[k]) * f; if (g[k] < .01) g[k] = 0; else var_ = true; }
    const onde = tarif.onde; for (const k in g) if (tarif[k]) this.et[k + '_'] = tarif[k]; tarif = { goz: this.et.goz_, el: this.et.el_, ayak: this.et.ayak_, gov: this.et.gov_ }; // kalkan işaret son hâliyle söner
    c.setTransform(o, 0, 0, o, 0, 0); c.clearRect(0, 0, w, h); const Y = insan.h.yon; if (this.kisiler) this.adlar(kam, w, h, bos); if (!var_ || !Y) return; c.lineCap = c.lineJoin = 'round';
    // ark: arkadan bakınca bedenin örttüğü bakış ve el işaretleri soluklaşır
    const q = v(), px = p => { q.copy(p).project(kam); return [(q.x + 1) / 2 * w, (1 - q.y) / 2 * h]; }, cift = n => [insan.nokta(n[0], n[1], v()), insan.nokta(n[2], n[3], v())], yazi = [];
    const olcu = (a, b, r) => { const A = px(a), B = px(b), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x = (B[0] - A[0]) / L * 7, z = (B[1] - A[1]) / L * 7; for (const [k, s] of [[7, '#fff'], [3, r]]) { c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(...A); c.lineTo(...B); for (const P of [A, B]) { c.moveTo(P[0] - z, P[1] + x); c.lineTo(P[0] + z, P[1] - x); } c.stroke(); } };
    const ok = (a, y, uz, r) => { // 3B ok: a noktasından y yönünde uz metre
      const A = px(a), B = px(v().copy(y).multiplyScalar(uz).add(a)), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      if (L < 9) { for (const [r2, s] of [[9, '#fff'], [7, r], [3, '#fff']]) { c.fillStyle = s; c.beginPath(); c.arc(...A, r2, 0, 7); c.fill(); } return B; } // ok izleyene bakıyor
      const x = dx / L, z = dy / L, bs = Math.min(12, L * .6), uc = (P, e) => { c.beginPath(); c.moveTo(P[0] + x * (2 + e), P[1] + z * (2 + e)); c.lineTo(P[0] - x * (bs + e) - z * (7 + e), P[1] - z * (bs + e) + x * (7 + e)); c.lineTo(P[0] - x * (bs + e) + z * (7 + e), P[1] - z * (bs + e) - x * (7 + e)); c.closePath(); c.fill(); };
      for (const [k, s, e] of [[8, '#fff', 2.2], [4, r, 0]]) { c.strokeStyle = c.fillStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(...A); c.lineTo(B[0] - x * bs, B[1] - z * bs); c.stroke(); uc(B, e); }
      return B;
    };
    const ark = onde ? 1 : kis(1 - (kam.position.y - .25) * 2.5, .3, 1), yon = ([a, b]) => v().subVectors(b, a).normalize(), S = { L: Y.L, R: Y.R };
    if (g.gov) { c.globalAlpha = g.gov; const [a, b] = cift(Y.gov), y = yon([a, b]); if (Math.abs(y.z) < .6) { y.z = 0; y.normalize(); a.addScaledVector(y, .17); const B = ok(a, y, .34, RENK.gov); yazi.push(['gov', tarif.gov, B, RENK.gov]); } }
    if (g.ayak) {
      c.globalAlpha = g.ayak; const [tur, ek, ad] = tarif.ayak; let B;
      if (tur === 'ara') { const a = cift(S.L.ayak)[1], b = cift(S.R.ayak)[1]; a.x -= .045; b.x += .045; a.z = b.z = .02; a.y -= .03; b.y = a.y; olcu(a, b, RENK.ayak); B = px(a.lerp(b, .5)); }
      else for (const s of ek) { const [a, b] = cift(S[s][tur]), y = yon([a, b]); y.z *= .15; y.normalize(); b.addScaledVector(y, .015); b.z = Math.max(b.z, .02); B = ok(b, y, .16, RENK.ayak); }
      yazi.push(['ayak', ad, B, RENK.ayak]);
    }
    if (g.goz) {
      c.globalAlpha = g.goz * ark; const a = v(), y = v(); for (const s of 'LR') { const n = cift(S[s].goz); a.addScaledVector(n[0], .5); y.add(yon(n)); } y.normalize();
      const kap = []; for (const s of 'LR') { const [k, d] = cift(S[s].uyluk), [e, p] = cift(S[s].ayak), [om, di] = cift(S[s].omuz); kap.push([k, d, .1], [d, e, .06], [e, p, .035], [om, om.clone().lerp(di, .15), .11]); }
      { const [k, d] = cift(S.L.uyluk), [k2, d2] = cift(S.R.uyluk); kap.push([k.lerp(k2, .5), d.lerp(d2, .5), .1]); } // iki uyluğun arasını örten kumaş: kucak
      const p = v(), tm = v(); let i = .03; for (; i < 2.6; i += .01) { p.copy(a).addScaledVector(y, i); if (p.z <= .012 || (i > .14 && kap.some(([m, n, r]) => segman(p, m, n, tm) < r))) break; }
      if (p.z <= .05 && p.y < -1.12) { p.set(p.x, -1.12, .012); y.copy(p).sub(a).normalize(); } // ayakta bakış secde yerindedir, seccadenin dışına taşmaz
      const yer = p.z < .1, r = kis(i * .055, .018, .085), bas = a.clone().addScaledVector(y, Math.min(.03, i * .3)), A = px(bas), T = px(p), hal = [], dik = v().crossVectors(y, tm.set(0, 0, 1)).normalize(), ust = yer ? v().crossVectors(tm, dik).normalize() : v().crossVectors(dik, y).normalize();
      for (let k = 0; k < 40; k++) { const u = k / 40 * 6.28318; hal.push(px(v().copy(p).addScaledVector(dik, Math.cos(u) * r).addScaledVector(ust, Math.sin(u) * r))); }
      const L = Math.hypot(T[0] - A[0], T[1] - A[1]);
      if (L > 14) { // ışık demeti: gözden halkanın iki kenarına
        const nx = -(T[1] - A[1]) / L, ny = (T[0] - A[0]) / L, iz = hal.map(P => (P[0] - T[0]) * nx + (P[1] - T[1]) * ny), P1 = hal[iz.indexOf(Math.max(...iz))], P2 = hal[iz.indexOf(Math.min(...iz))], gr = c.createLinearGradient(...A, ...T); gr.addColorStop(0, '#fff0'); gr.addColorStop(.2, '#ffffff4d'); gr.addColorStop(1, '#ffffff8c');
        c.fillStyle = gr; c.beginPath(); c.moveTo(...A); c.lineTo(...P1); c.lineTo(...P2); c.closePath(); c.fill();
        for (const [k, s] of [[5, '#fff'], [2.5, RENK.goz]]) { c.setLineDash([7, 7]); c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(...A); c.lineTo(...T); c.stroke(); } c.setLineDash([]);
      }
      c.beginPath(); hal.forEach((P, k) => k ? c.lineTo(...P) : c.moveTo(...P)); c.closePath(); c.fillStyle = RENK.goz + '40'; c.fill(); for (const [k, s] of [[6, '#fff'], [3, RENK.goz]]) { c.strokeStyle = s; c.lineWidth = k; c.stroke(); }
      yazi.push(['goz', tarif.goz, [T[0], Math.max(...hal.map(P => P[1]))], RENK.goz]); this.bakis = p.clone();
    }
    if (tarif.el?.[0] !== 'say' || !tane) this.say = null; else if (this.say?.n !== tane) this.say = { n: tane, t: this.say ? 0 : 1 };
    if (g.el && this.say) { // başparmağın değdiği boğum: her sayıda bir halka yayılır
      const P = px(cift(S.R.basp)[1]), k = kis(((this.say.t += dt) - .25) / .5, 0, 1), r = kis(7.2 / kam.position.distanceTo(insan.nokta(...S.R.avuc.slice(0, 2), q)), 4, 15), e_ = Math.min(2.5, r * .4);
      for (const [y, e, s, a] of [[r, e_ * 2, '#fff', 1], [r, e_, RENK.el, 1], [r + 16 * k, 2.5, RENK.el, k && 1 - k]]) { c.globalAlpha = g.el * ark * a; c.strokeStyle = s; c.lineWidth = e; c.beginPath(); c.arc(...P, y, 0, 7); c.stroke(); }
    }
    if (g.el) { c.globalAlpha = g.el * ark; const [tur, ek, ad] = tarif.el; let B, alt = 0; for (const s of ek) { const [a, b] = cift(S[s][/say|tane/.test(tur) ? 'avuc' : tur]), y = yon([a, b]); B = tur === 'say' ? px(a) : tur === 'tane' ? px(insan.tes.alt) : ok(tur === 'avuc' ? a : b.addScaledVector(y, .012), y, tur === 'avuc' ? .2 : .11, RENK.el); alt = Math.max(alt, B[1]); } if (tur !== 'par') B = [B[0], Math.max(alt, ...[...ek].flatMap(s => [cift(S[s].avuc)[0], ...cift(S[s].par)]).map(P => px(P)[1] + 6))]; yazi.push(['el', ad, B, RENK.el]); } // avuç ya da parmak gösterilirken yazı elin altında durur, eli kapatmaz
    // yazılar: figür yerine oturunca belirir, birbirinin üstüne binmez
    { const [z, e] = ['goz', 'el'].map(k => yazi.find(x => x[0] === k)?.[2]); if (z && e && e[1] > z[1] && e[1] - z[1] < 60 && e[1] + 70 < h - bos[2]) z[1] = e[1]; } // bakılan yer ellerin hizasındaysa yazısı okların altına iner
    c.textBaseline = 'middle'; const rtl = document.documentElement.dir === 'rtl'; c.textAlign = rtl ? 'right' : 'left'; const kon = []; const once = x => x[0] === 'el' && tarif.el[0] === 'isa' ? 0 : x[2][1]; yazi.sort((a, b) => once(a) - once(b)); // ikisine yer yoksa kalkan parmağın yazısı kalır
   
    for (const [k, yeni, B, r] of yazi) { // eski yazı sönmeden yenisi yazılmaz
      if (B[0] < 0 || B[1] < 0 || B[0] > w || B[1] > h || (ark < .6 && (k === 'goz' || k === 'el'))) continue; // işaret kadrajda yoksa yazısı da yok
      const e = this.et[k] ||= { a: 0 }; if (dt > 1 || e.a < .02) e.m = yeni; const m = e.m; e.a += ((durgun && m === yeni ? 1 : 0) - e.a) * (dt > 1 ? 1 : 1 - Math.exp(-dt * 10)); if (e.a < .02) continue;
      c.font = YAZI(BOY); const acik = w - bos[0] - bos[1] - 32 * K, st = bol(c, m, acik); c.font = YAZI(kis(Math.floor(BOY * acik / Math.max(...st.map(s => c.measureText(s).width))), 10 * K, BOY)); const boy = 11 + st.length * 17 * K, en = Math.max(...st.map(s => c.measureText(s).width)) + 32 * K, x = kis(B[0] - en / 2, bos[0], Math.max(bos[0], w - bos[1] - en)); let y = kis(B[1] + 12, 8, h - bos[2] - boy); for (const [x2, y2, e2, b2] of kon) if (x < x2 + e2 + 4 && x2 < x + en + 4 && y < y2 + b2 + 5 && y2 < y + boy + 5) y = y2 + b2 + 5; if (y > h - bos[2] - boy + 8) continue; kon.push([x, y, en, boy]);
      c.globalAlpha = g[k] * e.a; c.shadowColor = '#0006'; c.shadowBlur = 8; c.shadowOffsetY = 2; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x, y, en, boy, 9); c.fill(); c.shadowColor = 'transparent';
      c.fillStyle = r; c.beginPath(); c.arc(rtl ? x + en - 13 * K : x + 13 * K, y + 5.5 + 8.5 * K, 4 * K, 0, 7); c.fill(); c.fillStyle = '#0f2a2f'; st.forEach((s, i) => c.fillText(s, rtl ? x + en - 23 * K : x + 23 * K, y + 5.5 + 9.5 * K + i * 17 * K));
    }
    c.globalAlpha = 1;
  }
}
