// Sahne: insan, kumaş, oda ve ışık. Ölçüler metre, z yukarı, kıble -y yönünde.
import * as T0 from './uc.js';
import { Ip, RT, TANE, TUR } from './tesbih.js';
const T = { ...T0, wb(d) { const h = d.type === 1016, A = d.data, f = [.87, 1, 1.18]; for (let i = 0; i < A.length; i += 4) for (let j = 0; j < 3; j++) A[i + j] = h ? T0.DataUtils.toHalfFloat(T0.DataUtils.fromHalfFloat(A[i + j]) * f[j]) : A[i + j] * f[j]; } };
const U = { goz: { value: 0 }, otur: { value: 0 } };
const kis = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- veri ---------- */
// `file://`'da fetch çalışmaz: veri, kendini window.V3B[ad]'a yazan klasik bir betiktir.
const betik = (ad, adres) => new Promise((tamam, olmadi) => {
  const b = document.createElement('script'), bitir = () => { b.remove(); const s = window.V3B?.[ad]; if (window.V3B) delete window.V3B[ad]; s ? tamam(s) : olmadi(Error(ad)); };
  b.src = adres; b.onload = b.onerror = bitir; document.head.append(b);
});
/** duz: sıkıştırılmış JSON (âyet paketi), figür verisi değil */
export async function oku(ad, adres, duz) {
  const s = await betik(ad, adres);
  let ham; if (Uint8Array.fromBase64) ham = Uint8Array.fromBase64(s);
  else { const q = atob(s); ham = new Uint8Array(q.length); for (let i = 0; i < q.length; i++) ham[i] = q.charCodeAt(i); } // düz döngü: Uint8Array.from eski WebView'de saniyeler sürer
  const b = await new Response(new Blob([ham]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (duz) return JSON.parse(new TextDecoder().decode(b));
  const hn = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hn))), t0 = 4 + hn;
  const TIP = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, f4: Float32Array };
  const al = k => {
    const m = h.m[k]; if (!m) return null; const [o, tip, sh, lo, rr] = m;
    if (tip === 'ham') return new Uint8Array(b, t0 + o, sh);
    const adet = sh.reduce((a, c) => a * c, 1);
    if (tip === 'zam') { // zaman ekseninde ikinci fark, bayt düzlemlerine ayrılmış
      const N = sh[0], K = adet / N, u = new Uint8Array(b, t0 + o, adet * 2), c = new Int16Array(adet);
      for (let j = 0; j < K; j++) { let x = 0, d = 0; for (let i = 0, q = j * N; i < N; i++, q++) { const e = (u[q] << 8 | u[q + adet]) << 16 >> 16; if (i === 0) x = e; else { d = i === 1 ? e : d + e; x += d; } c[i * K + j] = x; } }
      return c;
    }
    const a = new TIP[tip](b, t0 + o, adet); if (!lo) return a;
    const d = lo.length, f = new Float32Array(adet); for (let i = 0; i < adet; i++) f[i] = lo[i % d] + a[i] / 65535 * rr[i % d]; return f;
  };
  return { ...h, al };
}
async function resim(ham, tip, srgb = true, tekrar = false) {
  const im = await createImageBitmap(new Blob([ham], { type: tip }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const t = new T.Texture(im); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.LinearSRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
  if (tekrar) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
}

/* ---------- gölgelendirici parçaları ---------- */
const GUR = `
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gu(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float cz(float x,float w){return 1.-smoothstep(w,w+fwidth(x)+.0004,abs(x));}`;
// gerçek pencere ışığı köşeyi sert kesmez: yüzey ışığını hafifçe sar, kapanmayı doğrudan ışığa da uygula
const SAR = (renk) => `
#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS>0
{vec3 L_=directionalLights[0].direction;float nl=dot(normal,L_);float sar=max(0.,(nl+.45)/1.45)-max(0.,nl);
 reflectedLight.directDiffuse+=sar*sar*${renk}*directionalLights[0].color*BRDF_Lambert(material.diffuseColor)*mix(.25,1.,AO_);}
#endif`;
const AOSON = `
#include <lights_fragment_end>
{float a_=clamp(AO_,0.,1.);vec3 r_=diffuseColor.rgb;vec3 ao3=max(vec3(a_),((a_*(2.0404*r_-.3324)+(-4.7951*r_+.6417))*a_+(2.7552*r_+.6903))*a_);
 reflectedLight.indirectDiffuse*=ao3;reflectedLight.indirectSpecular*=a_*a_;reflectedLight.directDiffuse*=mix(.45,1.,a_);reflectedLight.directSpecular*=a_;}`;
function yama(m, ad, ek) { // ek: {vs0,vs,fs0,renk,son}
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ek.u || {});
    s.vertexShader = (ek.vs0 || '') + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (ek.vs || ''));
    if (ek.vsSon) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', ek.vsSon + '\n#include <project_vertex>');
    if (ek.geri) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 g_=projectionMatrix*(mvPosition-vec4(0.,0.,${typeof ek.geri === 'string' ? ek.geri : ek.geri.toFixed(4)},0.));gl_Position.z=g_.z/g_.w*gl_Position.w;}`);
    let f = s.fragmentShader; f = f.replace('#include <common>', '#include <common>\n' + GUR + (ek.fs0 || ''));
    f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + (ek.renk || '')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (ek.puruz || ''));
    if (ek.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + ek.normal);
    f = f.replace('#include <lights_fragment_begin>', SAR(ek.sar || 'vec3(.55)')).replace('#include <lights_fragment_end>', AOSON);
    s.fragmentShader = '#define AO_ (gl_FrontFacing?vAo:max(vAo,.6))\n' + f; // kapanma dış yüz için hesaplı; kıvrılan ucun içi karanlık kalmasın
  };
  m.customProgramCacheKey = () => ad; return m;
}
const KABART = `vec3 kabart(vec3 n,vec3 vp,float h,float g){vec3 sx=dFdx(vp),sy=dFdy(vp);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 gr=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g*gr);}`;

/* ---------- kumaş ---------- */
class Kumas {
  constructor(h, ad, mal) {
    this.BI = h.al(ad + '_BI'); this.BW = h.al(ad + '_BW'); const g = h.giysi[ad], n = g.n, nk = g.nk, tam = n + nk; Object.assign(this, { ad, n, nk, k: g.k, am: g.am, A: h.al(ad + '_A'), M: h.al(ad + '_M'), K: h.al(ad + '_K') });
    const B = new Float32Array(g.k * n * 3), a = h.al(ad + '_B'), b = h.al(ad + '_b'); B.set(a); B.set(b, a.length); this.B = B;
    this.F = h.al(ad + '_F'); const nf = this.F.length / 12, C = new Uint16Array(nf * 3);
    for (let i = 0; i < nf; i++) { C[i * 3] = this.F[i * 12]; C[i * 3 + 1] = this.F[i * 12 + 3]; C[i * 3 + 2] = this.F[i * 12 + 6]; } this.C = C;
    this.p = new Float32Array(tam * 3); this.no = new Float32Array(tam * 3); this.ao = new Uint8Array(tam).fill(255);
    const R = h.al(ad + '_R'), rp = new Float32Array(tam * 3), k8 = h.al(ad + '_kn'), kn = new Uint8Array(tam); this.R = R; rp.set(R); kn.set(k8); for (let i = 0; i < nk; i++) kn[n + i] = (k8[this.K[i * 2]] + k8[this.K[i * 2 + 1]]) >> 1;
    for (let i = 0; i < nk; i++) for (let j = 0; j < 3; j++) rp[(n + i) * 3 + j] = (R[this.K[i * 2] * 3 + j] + R[this.K[i * 2 + 1] * 3 + j]) / 2;
    const q = new T.BufferGeometry(), at = (x, d, nr) => { const z = new T.BufferAttribute(x, d, nr); z.setUsage(T.DynamicDrawUsage); return z; };
    q.setAttribute('position', at(this.p, 3)); q.setAttribute('normal', at(this.no, 3)); q.setAttribute('ao', at(this.ao, 1, true)); q.setAttribute('rp', new T.BufferAttribute(rp, 3)); q.setAttribute('kn', new T.BufferAttribute(kn, 1, true)); q.setIndex(new T.BufferAttribute(this.F, 1));
    q.boundingSphere = new T.Sphere(new T.Vector3(0, -.3, .8), 3);
    this.mesh = new T.Mesh(q, mal); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    if (g.ok) Object.assign(this, { ok: g.ok, oam: g.oam, oA: h.al(ad + '_oA'), oB: h.al(ad + '_oB'), oM: h.al(ad + '_oM'), oy: new Float32Array(n) });
  }
  /** c: sonucun yazıldığı yer ({p, no, ao}); kenar ortaları `orta` ile eklenir */
  coz(S, bq, bt, c_ = this) {
    const { n, k, A, B, M, C, am, R, BI, BW } = this, { p, no } = c_, m = n * 3; p.set(M);
    const s = []; for (let j = 0; j < k; j++) { let c = 0; for (const [i, w] of S) c += A[i * k + j] * w; c *= am[j]; if (Math.abs(c) * (j < 24 ? 32767 : 90) > 2e-4) s.push(j * m, c); }
    let q = 0; for (; q + 7 < s.length; q += 8) { const a = s[q], x = s[q + 1], b = s[q + 2], y = s[q + 3], c = s[q + 4], z = s[q + 5], d = s[q + 6], w = s[q + 7]; for (let v = 0; v < m; v++) p[v] += B[a + v] * x + B[b + v] * y + B[c + v] * z + B[d + v] * w; }
    for (; q < s.length; q += 2) { const a = s[q], x = s[q + 1]; for (let v = 0; v < m; v++) p[v] += B[a + v] * x; }
    for (let v = 0; v < n; v++) { // kemiklerle taşı, sapmayı yerel eksende ekle
      const o = v * 3, rx = R[o], ry = R[o + 1], rz = R[o + 2]; let X = 0, Y = 0, Z = 0, qx = 0, qy = 0, qz = 0, qw = 0; const b0 = BI[v * 4] * 4;
      for (let j = 0; j < 4; j++) {
        const w = BW[v * 4 + j] / 255; if (!w) continue; const b = BI[v * 4 + j], c = b * 4, x = bq[c], y = bq[c + 1], z = bq[c + 2], u = bq[c + 3], sg = x * bq[b0] + y * bq[b0 + 1] + z * bq[b0 + 2] + u * bq[b0 + 3] < 0 ? -w : w;
        qx += x * sg; qy += y * sg; qz += z * sg; qw += u * sg; const tx = 2 * (y * rz - z * ry), ty = 2 * (z * rx - x * rz), tz = 2 * (x * ry - y * rx);
        X += w * (rx + u * tx + y * tz - z * ty + bt[b * 3]); Y += w * (ry + u * ty + z * tx - x * tz + bt[b * 3 + 1]); Z += w * (rz + u * tz + x * ty - y * tx + bt[b * 3 + 2]);
      }
      const l = 1 / Math.hypot(qx, qy, qz, qw); qx *= l; qy *= l; qz *= l; qw *= l; const dx = p[o], dy = p[o + 1], dz = p[o + 2], tx = 2 * (qy * dz - qz * dy), ty = 2 * (qz * dx - qx * dz), tz = 2 * (qx * dy - qy * dx);
      p[o] = X + dx + qw * tx + qy * tz - qz * ty; p[o + 1] = Y + dy + qw * ty + qz * tx - qx * tz; p[o + 2] = kis(Z + dz + qw * tz + qx * ty - qy * tx, .004, 9); // yere girmez
    }
    no.fill(0);
    for (let t = 0; t < C.length; t += 3) {
      const a = C[t] * 3, b = C[t + 1] * 3, c = C[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      no[a] += x; no[a + 1] += y; no[a + 2] += z; no[b] += x; no[b + 1] += y; no[b + 2] += z; no[c] += x; no[c + 1] += y; no[c + 2] += z;
    }
    for (let v = 0; v < m; v += 3) { const l = 1 / (Math.hypot(no[v], no[v + 1], no[v + 2]) || 1); no[v] *= l; no[v + 1] *= l; no[v + 2] *= l; }
    if (this.ok) {
      const { ok, oA, oB, oM, oam, oy } = this, { ao } = c_; for (let v = 0; v < n; v++) oy[v] = oM[v];
      for (let j = 0; j < ok; j++) { let c = 0; for (const [i, w] of S) c += oA[i * ok + j] * w; c *= oam[j] * 255; if (Math.abs(c) * 127 < 1.2) continue; const o = j * n; for (let v = 0; v < n; v++) oy[v] += oB[o + v] * c; }
      for (let v = 0; v < n; v++) ao[v] = kis(oy[v], 0, 255);
    }
  }
  orta() {
    const { n, nk, p, no, ao, K } = this;
    for (let e = 0, o = n * 3; e < nk; e++, o += 3) { // kenar ortası: iki uçtaki yüzey yönüne uyan eğri
      const a = K[e * 2] * 3, b = K[e * 2 + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], w1 = (dx * no[a] + dy * no[a + 1] + dz * no[a + 2]) / 8, w2 = -(dx * no[b] + dy * no[b + 1] + dz * no[b + 2]) / 8;
      for (let j = 0; j < 3; j++) { p[o + j] = (p[a + j] + p[b + j]) / 2 - w1 * no[a + j] - w2 * no[b + j]; no[o + j] = (no[a + j] + no[b + j]) / 2; }
    }
    if (this.ok) for (let e = 0; e < nk; e++) ao[n + e] = (ao[K[e * 2]] + ao[K[e * 2 + 1]]) >> 1;
    const a = this.mesh.geometry.attributes; a.position.needsUpdate = a.normal.needsUpdate = a.ao.needsUpdate = true;
  }
}
const kumasMal = (ad, renk, desen, parlak = .35, geri = 0) => yama(new T.MeshPhysicalMaterial({ color: renk, roughness: .92, side: T.DoubleSide, sheen: parlak, sheenRoughness: .55, sheenColor: new T.Color(renk).lerp(new T.Color(1, 1, 1), .5), specularIntensity: .25, envMapIntensity: 1 }), 'k_' + ad, {
  vs0: 'attribute vec3 rp;attribute float ao,kn;varying vec3 vRp;varying float vAo,vKn;', vs: 'vRp=rp;vAo=ao;vKn=kn*30.;', geri,
  fs0: 'varying vec3 vRp;varying float vAo,vKn;' + KABART + `
   float iplik(vec3 p){vec2 q=vec2(p.x+p.y*.7,p.z)*1000./1.1;float f=max(fwidth(q.x),fwidth(q.y));float s=1.-smoothstep(.12,.32,f);return s*(sin(q.x*3.14159)*sin(q.y*3.14159));}
   float dikis=0.;`,
  renk: `float ip=iplik(vRp);float lif=gu(vRp*vec3(260.,260.,46.))*.55+gu(vRp*vec3(60.,60.,900.))*.45;diffuseColor.rgb*=.955+.09*lif+.05*ip;\n` + desen + '\ndiffuseColor.rgb*=1.-.33*dikis;if(!gl_FrontFacing)diffuseColor.rgb*=.72;',
  normal: 'normal=kabart(normal,-vViewPosition,(ip*.00012+lif*.00016-dikis*.0011),1.);', sar: 'vec3(.7)'
});

/* ---------- insan ---------- */
const D3 = [0, 0, 0];
/** (x, y, z, w) dönüşünü `v`nin o. noktasına uygular, sonuç D3'te */
function dondur(x, y, z, w, v, o) {
  const a = v[o], b = v[o + 1], c = v[o + 2], p = 2 * (y * c - z * b), q = 2 * (z * a - x * c), r = 2 * (x * b - y * a);
  D3[0] = a + w * p + y * r - z * q; D3[1] = b + w * q + z * p - x * r; D3[2] = c + w * r + x * q - y * p;
}
export class Insan {
  static async kur(h, cins) {
    const s = new Insan(); s.h = h; s.cins = cins; s.kok = new T.Mesh(); s.kok.visible = true; s.N = h.N; s.kq = h.al('kq'); s.kt = h.al('kt'); s.kao = h.al('kao');
    const e = cins === 'erkek', nb = h.kemik, kem = Array.from({ length: nb }, () => new T.Bone()); s.isk = new T.Skeleton(kem, kem.map(() => new T.Matrix4())); s.isk.update = () => { if (s.isk.boneTexture) s.isk.boneTexture.needsUpdate = true; };
    const geo = ad => {
      const g = new T.BufferGeometry(), N8 = h.al(ad + '_N'), n = h.parca[ad], N = new Float32Array(n * 3); N.forEach((_, i) => N[i] = N8[i] / 127);
      g.setAttribute('position', new T.BufferAttribute(h.al(ad + '_V'), 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(h.al(ad + '_BI'), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(h.al(ad + '_BW'), 4, true));
      const uv = h.al(ad + '_UV'), k = h.uvk[ad], U2 = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const u = uv[i * 2] / 65535, v = uv[i * 2 + 1] / 65535; U2[i * 2] = k ? (u - k[0]) / k[2] : u; U2[i * 2 + 1] = k ? 1 - (v - k[1]) / k[3] : 1 - v; } g.setAttribute('uv', new T.BufferAttribute(U2, 2));
      for (const a of ['sakal', 'sac', 'tir', 'onc']) { const x = h.al(ad + '_' + a); if (x) g.setAttribute(a, new T.BufferAttribute(x, 1, true)); } const kp = h.al(ad + '_kap'); if (kp) g.setAttribute('kap', new T.BufferAttribute(kp, 3)); g.setIndex(new T.BufferAttribute(h.al(ad + '_F'), 1)); return g;
    };
    const koy = (ad, g, m, golge = true) => { const x = new T.SkinnedMesh(g, m); x.name = ad; x.bind(s.isk, new T.Matrix4()); x.frustumCulled = false; x.castShadow = golge; x.receiveShadow = true; s.kok.add(x); return x; };
    const AO = 'vAo=skinMatrix[0][3];', kirp = 'transformed+=kap*goz;';
    const tex = {}; for (const q of ['bas', 'el', 'ayak', 'goz', 'kas', 'kirpik']) { const d = h.al('d_' + q); if (d) tex[q] = await resim(d, q[0] === 'k' ? 'image/png' : 'image/jpeg'); }
    const deri = (ad, ek) => yama(new T.MeshPhysicalMaterial({ map: tex[ad], roughness: .56, specularIntensity: .5, envMapIntensity: 1, sheen: .12, sheenRoughness: .4, sheenColor: new T.Color(1, .75, .62) }), 'd_' + cins + ad, {
      u: { goz: U.goz }, geri: ek.one ? '-(' + ek.one + ')' : 0, sar: 'vec3(1.,.58,.44)', vs0: 'varying float vAo;varying vec3 vRp;' + (ek.v || ''), vs: 'vRp=position;' + AO + (ek.vs || ''), fs0: 'varying float vAo;varying vec3 vRp;' + KABART + (ek.f || ''),
      renk: 'float gf=1.-smoothstep(.25,.9,length(fwidth(vRp))*1500.);float gz=mix(.5,gu(vRp*2600.)*.6+gu(vRp*1200.)*.4,gf);{float l_=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vec3(l_),diffuseColor.rgb,.78)*vec3(1.16,1.15,1.15);}' + (ek.renk || ''), puruz: 'roughnessFactor+=.10*(gz-.5);' + (ek.puruz || ''), normal: 'normal=kabart(normal,-vViewPosition,gz*.00016,1.);' + (ek.normal || '')
    });
    const TIR = { v: 'attribute float tir,onc;varying float vT;', vs: 'vT=tir;', one: '.024*onc', f: 'varying float vT;', renk: 'float tk=smoothstep(.45,.75,vT);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.10,.98,.97)+vec3(.05,.03,.03),tk);', puruz: 'roughnessFactor=mix(roughnessFactor,.32,tk);' };
    const bg = geo('bas');
    koy('bas', bg, deri('bas', e ? { v: 'uniform float goz;attribute vec3 kap;attribute float sakal,sac;varying float vK;', vs: kirp + 'vK=max(sakal,sac);', f: 'varying float vK;', renk: 'float sb=smoothstep(.02,1.,vK+(gu(vRp*230.)-.5)*.30*step(.01,vK)+(gu(vRp*900.)-.5)*.25*step(.01,vK)),kl_=gu(vec3(vRp.x*2600.,vRp.y*2600.,vRp.z*620.)),kg=1.-smoothstep(.3,1.1,length(fwidth(vRp))*1300.),kt_=mix(.62,smoothstep(.28,.62,kl_),kg);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.040,.030),sb*mix(.46,1.,kt_)*.80);', puruz: 'roughnessFactor=mix(roughnessFactor,.9,sb);', normal: 'normal=kabart(normal,-vViewPosition,kt_*sb*.0009*kg,1.);' } : { v: 'uniform float goz;attribute vec3 kap;', vs: kirp }));
    koy('el', geo('el'), deri('el', TIR)); if (h.parca.ayak) koy('ayak', geo('ayak'), deri('ayak', { ...TIR, v: 'attribute float tir;varying float vT;', one: '-.017*smoothstep(.07,.13,position.z)-.060*smoothstep(.14,.36,position.z)' }));
    if (h.parca.corap) koy('corap', geo('corap'), yama(new T.MeshPhysicalMaterial({ color: 0xd9d2c6, roughness: .95, sheen: .4, sheenRoughness: .6 }), 'corap', { geri: '(.009+.085*otur)', u: { otur: U.otur }, vs0: 'uniform float otur;varying float vAo;varying vec3 vRp;', vs: 'vRp=position;' + AO, fs0: 'varying float vAo;varying vec3 vRp;' + KABART, renk: 'float rb=sin((vRp.x+vRp.y*.6)*1800.)*(1.-smoothstep(.3,1.2,fwidth(vRp.x+vRp.y*.6)*1800.));diffuseColor.rgb*=.96+.05*rb;', normal: 'normal=kabart(normal,-vViewPosition,rb*.0002,1.);' }));
    koy('goz', geo('goz'), yama(new T.MeshPhysicalMaterial({ map: tex.goz, roughness: .22, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .9 }), 'goz', { vs0: 'varying float vAo;', vs: 'vAo=skinMatrix[0][3]*.72;', fs0: 'varying float vAo;' }), false);
    for (const ad of ['kas', 'kirpik']) koy(ad, geo(ad), yama(new T.MeshPhysicalMaterial({ map: tex[ad], color: ad === 'kas' ? 0x6a564a : 0x1a1410, roughness: .8, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), ad, { u: { goz: U.goz }, vs0: 'uniform float goz;attribute vec3 kap;varying float vAo;', vs: kirp + AO, fs0: 'varying float vAo;', renk: ad === 'kas' ? 'diffuseColor.a*=.9;' : '' }), false).renderOrder = 3;
    if (e) { // takke
      const tg = new T.BufferGeometry(), V = h.al('takke_V'), n2 = V.length / 3, u = h.al('takke_UV'), U2 = new Float32Array(n2 * 2), si = new Uint8Array(n2 * 4), sw = new Uint8Array(n2 * 4); for (let i = 0; i < n2; i++) { U2[i * 2] = u[i * 2] / 65535; U2[i * 2 + 1] = u[i * 2 + 1] / 65535; si[i * 4] = h.bas; sw[i * 4] = 255; }
      tg.setAttribute('position', new T.BufferAttribute(V, 3)); tg.setAttribute('uv', new T.BufferAttribute(U2, 2)); tg.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); tg.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); tg.setIndex(new T.BufferAttribute(h.al('takke_F'), 1)); tg.computeVertexNormals();
      { const N = tg.attributes.normal.array, w = 73; for (let i = 0; i + w <= n2; i += w) for (let j = 0; j < 3; j++) { const a = i * 3 + j, b = (i + w - 1) * 3 + j; N[a] = N[b] = (N[a] + N[b]) / 2; } } // dikiş yeri tek yüzey gibi
      koy('takke', tg, yama(new T.MeshPhysicalMaterial({ color: 0xf1ece1, roughness: .95, sheen: .5, sheenRoughness: .6, side: T.DoubleSide }), 'takke', { vs0: 'varying float vAo;varying vec2 vU;varying vec3 vRp;', vs: 'vU=uv;vRp=position;' + AO + 'vAo=mix(vAo,1.,.5);', fs0: 'varying float vAo;varying vec2 vU;varying vec3 vRp;' + KABART,
        renk: `float a1=vU.x*150.,b1=vU.y*46.;float sf=1.-smoothstep(.12,.34,max(fwidth(a1),fwidth(b1)));float og=sin(a1*6.28318+mod(floor(b1),2.)*3.14159)*sin(fract(b1)*3.14159)*sf;
          float ay=vU.y;float bant=smoothstep(.0,.012,ay-.12)*smoothstep(.0,.012,.42-ay);vec2 m=vec2(fract(vU.x*18.)-.5,(ay-.27)/.15*.5);float yl=abs(m.x)+abs(m.y);float mt=bant*(cz(yl-.38,.028)+cz(yl-.22,.02)+cz(min(abs(m.x),abs(m.y))+max(0.,yl-.2)*9.,.02));float cg=cz(ay-.125,.006)+cz(ay-.415,.006)+cz(ay-.02,.012);diffuseColor.rgb*=.93+.07*og;diffuseColor.rgb*=1.-.16*clamp(mt+cg,0.,1.);`,
        normal: 'normal=kabart(normal,-vViewPosition,og*.0003+clamp(mt+cg,0.,1.)*.0007,1.);' }));
    }
    const m = e ? {
      pantolon: kumasMal('pan', 0x4b4a48, 'float px=abs(vRp.x);dikis=cz(vRp.z-.075,.0010)*.6;', .35, '(.015*smoothstep(.14,.34,vRp.z)+.022*smoothstep(.40,.48,vRp.z))'),
      gomlek: kumasMal('gom', 0xefece4, `float ox=vRp.x,on=step(vRp.y,-.01);float pt=smoothstep(1.13,1.135,vRp.z);dikis=on*pt*(cz(abs(ox)-.0165,.0009)+cz(abs(ox)-.0135,.0004)*.5)+on*cz(vRp.z-1.133,.0009)*step(abs(ox),.017);
        for(int i=0;i<4;i++){vec2 b=vec2(ox,vRp.z-(1.20+float(i)*.075));float r=length(b);if(on>.5){float dg=1.-smoothstep(.0052,.0058+fwidth(r),r);float dl=1.-smoothstep(.0007,.0012+fwidth(r),abs(length(abs(b)-.0011)-.0));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.76,.66),dg*.9);dikis+=cz(r-.0057,.0005)*1.6+dl*dg*1.3;}}
        dikis+=cz(vKn-12.,.7)*.8*(1.-step(1.42,vRp.z)*step(abs(vRp.x),.12));dikis=min(dikis,1.6);`, .35, '-.004+.014*smoothstep(0.,.3,dot(normalize(transformedNormal),normalize(mvPosition.xyz)))')
    } : {
      elbise: kumasMal('elb', 0x6d8790, 'dikis=cz(vKn-16.,.8)*.8;', .35, '.018*smoothstep(1.08,1.16,vRp.z)'),
      ortu: kumasMal('ort', 0xeee6da, 'dikis=cz(vKn-7.,.7)*.7*(1.-step(1.33,vRp.z));', .5, -.007)
    };
    s.kumas = Object.entries(m).map(([ad, x]) => { const k = new Kumas(h, ad, x); s.kok.add(k.mesh); return k; });
    s.yer = null; if (h.yer) { const y = h.yer; s.yer = { ...y, A: h.al('yer_oA'), B: h.al('yer_oB'), M: h.al('yer_oM') }; }
    s.cikti = { get bm() { return s.isk.boneMatrices; }, k: s.kumas, yer: new Uint8Array(48 * 60).fill(255), otur: 0 };
    return s;
  }
  /** ornek: [[kare, ağırlık], …] ya da tek kare. Ağırlıklar 1'e toplanır; geçişte iki ayrı hareketin kareleri karışır. */
  kare(ornek, yerDoku) { this.poz(ornek, this.cikti); this.yaz(yerDoku); }
  /** Alt çenenin açıklığı (radyan): bütün figürlerde ortak, çünkü cemaat aynı zikri birlikte okur. */
  static agiz = 0;
  /** Duruşu hesaplar: kemikler, kumaş ve yer gölgesi `c`ye yazılır. */
  poz(ornek, c_) {
    const S = []; for (const [t0, w] of typeof ornek === 'number' ? [[ornek, 1]] : ornek) { const t = kis(t0, 0, this.N - 1.001), i = Math.floor(t), f = t - i; S.push([i, w * (1 - f)], [i + 1, w * f]); }
    const nb = this.h.kemik, bm = c_.bm, q = this.kq, tt = this.kt, [lo, r] = this.h.kt, kao = this.kao, Q_ = this.bq ||= new Float32Array(nb * 4), P_ = this.bt ||= new Float32Array(nb * 3), n0 = S[0][0] * nb, E = S.length > 2 && this.h.mafsal; // E: birbirinden uzak duruşlar karışırken yer, kemiğin mafsalında karışır (yoksa parmak dönerken uzar)
    for (let b = 0; b < nb; b++) {
      let x = 0, y = 0, z = 0, w = 0, X = 0, Y = 0, Z = 0, K = 0; const a0 = (n0 + b) * 4;
      for (const [i, g0] of S) {
        const a = (i * nb + b) * 4, u = (i * nb + b) * 3, g = q[a] * q[a0] + q[a + 1] * q[a0 + 1] + q[a + 2] * q[a0 + 2] + q[a + 3] * q[a0 + 3] < 0 ? -g0 : g0; // uzak karelerin dörteyi ters işaretli olabilir
        x += q[a] * g; y += q[a + 1] * g; z += q[a + 2] * g; w += q[a + 3] * g; X += tt[u] * g0; Y += tt[u + 1] * g0; Z += tt[u + 2] * g0; if (E) { dondur(q[a] / 8191, q[a + 1] / 8191, q[a + 2] / 8191, q[a + 3] / 8191, E, b * 3); X += D3[0] * g0 / r; Y += D3[1] * g0 / r; Z += D3[2] * g0 / r; } if (kao) K += kao[i * nb + b] * g0;
      }
      const l = 1 / Math.hypot(x, y, z, w), o = b * 16, c = b * 4; x *= l; y *= l; z *= l; w *= l; Q_[c] = x; Q_[c + 1] = y; Q_[c + 2] = z; Q_[c + 3] = w; if (E) { dondur(x, y, z, w, E, b * 3); X -= D3[0] / r; Y -= D3[1] / r; Z -= D3[2] / r; }
      bm[o] = 1 - 2 * (y * y + z * z); bm[o + 1] = 2 * (x * y + w * z); bm[o + 2] = 2 * (x * z - w * y); bm[o + 3] = kao ? K / 255 : 1;
      bm[o + 4] = 2 * (x * y - w * z); bm[o + 5] = 1 - 2 * (x * x + z * z); bm[o + 6] = 2 * (y * z + w * x); bm[o + 7] = 0; bm[o + 8] = 2 * (x * z + w * y); bm[o + 9] = 2 * (y * z - w * x); bm[o + 10] = 1 - 2 * (x * x + y * y); bm[o + 11] = 0;
      bm[o + 12] = P_[b * 3] = lo + X * r; bm[o + 13] = P_[b * 3 + 1] = lo + Y * r; bm[o + 14] = P_[b * 3 + 2] = lo + Z * r; bm[o + 15] = 1;
    }
    if (Insan.agiz > .001) { // okurken alt çene kendi mafsalında hafifçe açılıp kapanır
      const [kem, my, mz] = this.h.cene, co = Math.cos(Insan.agiz), si = Math.sin(Insan.agiz), ty = my - co * my + si * mz, tz = mz - si * my - co * mz;
      for (const b of kem) for (let o = b * 16, j = 0; j < 3; j++, o++) { const y = bm[o + 4], z = bm[o + 8]; bm[o + 12] += y * ty + z * tz; bm[o + 4] = y * co + z * si; bm[o + 8] = z * co - y * si; }
    }
    c_.otur = kis((1.05 - bm[this.h.bas * 16 + 2] * this.h.nok.bas[0] - bm[this.h.bas * 16 + 6] * this.h.nok.bas[1] - bm[this.h.bas * 16 + 10] * this.h.nok.bas[2] - bm[this.h.bas * 16 + 14]) / .15, 0, 1); // otururken çorap eteğin altında kalır
    this.kumas.forEach((k, j) => k.coz(S, this.bq, this.bt, c_.k[j]));
    if (this.yer) { const { k, A, B, M, am } = this.yer, n = M.length, d = c_.yer, y = this.yerY ||= new Float32Array(n); y.set(M); for (let j = 0; j < k; j++) { let c = 0; for (const [i, w] of S) c += A[i * k + j] * w; c *= am[j] * 255; const o = j * n; for (let v = 0; v < n; v++) y[v] += B[o + v] * c; } for (let v = 0; v < n; v++) d[v] = kis(y[v], 0, 255); }
  }
  yaz(yerDoku) { this.kumas.forEach(k => k.orta()); U.otur.value = this.cikti.otur; if (yerDoku) { yerDoku.image.data.set(this.cikti.yer); yerDoku.needsUpdate = true; } }
  bosCikti() { return { z: 0, otur: 0, bm: new Float32Array(this.h.kemik * 16), k: this.kumas.map(k => ({ p: new Float32Array(k.n * 3), no: new Float32Array(k.n * 3), ao: new Uint8Array(k.n) })), yer: new Uint8Array(48 * 60).fill(255) }; }
  nokta(b, p, c) { const m = this.isk.boneMatrices, o = b * 16, [x, y, z] = p; return c.set(m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12], m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13], m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14]); }
}

/* ---------- tesbih ---------- */
/** Noktalardan geçen, yarıçapı boyunca değişen boru: imame ve püskül. kesit: [[boyunca 0-1, yarıçap], …], tel: püskülün iplik dişi */
class Boru {
  constructor(kesit, mal, tel = 0) {
    const Y = this.Y = tel ? 28 : 14, n = kesit.length, F = []; Object.assign(this, { kesit, tel, p: new Float32Array((n * Y + 1) * 3) });
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < Y; j++) { const a = i * Y + j, b = i * Y + (j + 1) % Y; F.push(a, b, a + Y, b, b + Y, a + Y); } for (let j = 0; j < Y; j++) F.push((n - 1) * Y + j, (n - 1) * Y + (j + 1) % Y, n * Y);
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setIndex(F); this.mesh = new T.Mesh(g, mal); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  ciz(d) { // d: Vector3 dizisi
    const { p, Y, kesit, tel } = this, m = d.length - 1, c = new T.Vector3(), t = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3(), yer = (x, o) => { x *= m; const i = Math.min(m - 1, Math.floor(x)), f = x - i, [a, b, e, h] = [d[Math.max(0, i - 1)], d[i], d[i + 1], d[Math.min(m, i + 2)]]; for (const k of ['x', 'y', 'z']) o[k] = b[k] + .5 * f * (e[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * e[k] - h[k] + f * (3 * (b[k] - e[k]) + h[k] - a[k]))); return o; };
    kesit.forEach(([x, r], i) => { yer(x, c); yer(Math.min(1, x + .04), t).sub(yer(Math.max(0, x - .04), u)).normalize(); u.set(-.95, .31, 0).cross(t).normalize(); w.crossVectors(t, u); for (let j = 0; j < Y; j++) { const a = j / Y * 6.28319, q = r * (tel && j % 2 ? 1 - tel : 1), o = (i * Y + j) * 3; for (const [k, ad] of ['x', 'y', 'z'].entries()) p[o + k] = c[ad] + (u[ad] * Math.cos(a) + w[ad] * Math.sin(a)) * q; } });
    c.toArray(p, kesit.length * Y * 3); this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}
/** Seccadede duran, tesbihatta sağ elin çektiği tesbih. Yerleri figür verisindedir (`tes`), ipi `tesbih.js` hesaplar. */
export class Tesbih {
  constructor(insan) {
    const v = this.v = insan.h.tes, mal = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: .3, envMapIntensity: 1, ...o }); this.i = insan; this.ip = new Ip(v.yer); this.ilk = true; this.alt = new T.Vector3(); this.kok = new T.Mesh();
    this.tane = new T.InstancedMesh(new T.SphereGeometry(RT, 18, 12), mal(0x8e1f14, { roughness: .22, clearcoat: 1, clearcoatRoughness: .08 }), TANE); this.tane.frustumCulled = false; this.tane.castShadow = this.tane.receiveShadow = true;
    this.imame = new Boru([[0, .0012], [.03, .0040], [.16, .0046], [.28, .0044], [.34, .0030], [.40, .0036], [.52, .0040], [.68, .0033], [.84, .0023], [.90, .0030], [.97, .0028], [1, .0012]], mal(0xc9cccf, { metalness: 1, roughness: .28 }));
    this.puskul = new Boru([[0, .0009], [.28, .0010], [.33, .0026], [.40, .0034], [.44, .0026], [.55, .0034], [.75, .0042], [.95, .0049], [1, .0047]], mal(0x5a120d, { roughness: .7, sheen: .8, sheenRoughness: .4, sheenColor: new T.Color(0xc06050) }), .3);
    this.iplik = new Boru([.12, .25, .375, .5, .625, .75, .88].map(x => [x, .0009]), this.puskul.mesh.material); // imamenin iki yanında ip görünür
    this.kok.add(this.tane, this.imame.mesh, this.puskul.mesh, this.iplik.mesh); insan.kok.add(this.kok);
    this.serbest = insan.kumas.map(k => Uint8Array.from({ length: k.n }, (_, a) => { let kol = 0; for (let j = 0; j < 4; j++) if (v.kol.includes(k.BI[a * 4 + j])) kol += k.BW[a * 4 + j]; return kol < 90; })); // elin üstünden sarkan yen zemin sayılmaz
  }
  /** Tesbihin çevresindeki kumaşın yüksekliği: kucağa değen taneler etekte durur. Karnın önü gibi dik duran kumaş taneyi taşımaz. */
  zemin() {
    const p = this.ip.p, k = [9, -9, 9, -9], N = []; for (let i = 0; i < p.length; i += 3) { k[0] = Math.min(k[0], p[i]); k[1] = Math.max(k[1], p[i]); k[2] = Math.min(k[2], p[i + 1]); k[3] = Math.max(k[3], p[i + 1]); }
    this.i.kumas.forEach(({ p: q, no, n }, j) => { const s = this.serbest[j]; for (let a = 0, o = 0; a < n; a++, o += 3) if (s[a] && no[o + 2] ** 2 > .36 * (no[o] ** 2 + no[o + 1] ** 2 + no[o + 2] ** 2) && q[o] > k[0] - .02 && q[o] < k[1] + .02 && q[o + 1] > k[2] - .02 && q[o + 1] < k[3] + .02) N.push(q[o], q[o + 1], q[o + 2]); });
    return (x, y, z) => { let e = 0; for (let i = 0; i < N.length; i += 3) if (N[i + 2] > e && N[i + 2] < z + .012 && (N[i] - x) ** 2 + (N[i + 1] - y) ** 2 < 4e-4) e = N[i + 2]; return e; };
  }
  /** s: çekilen tane sayısı (kesirli); ani: duruş atlandı, tesbih de yerine geçer */
  kare(dt, tut, s, ani) {
    const { v, i, ip } = this, n = (b, p) => i.nokta(b, p, new T.Vector3()).toArray(), O = n(v.uc, [0, 0, 0]);
    const el = tut ? { tut, q: n(v.uc, v.q), p: n(v.uc, v.p).map((x, j) => x - O[j]), kap: v.kap.map(([b, a1, a2, a3, b1, b2, b3, r]) => [n(b, [a1, a2, a3]), n(b, [b1, b2, b3]), r]), yol: v.yol.map(y => y.map(p => n(v.uc, p))) } : { tut };
    if (ani || this.ilk) ip.kur(el, s, this.zemin()); else { if (ip.uyku && !tut) return; ip.adim(dt, el, s, tut ? this.zemin() : null); } this.ilk = false;
    const m = this.tane.instanceMatrix.array, d = a => new T.Vector3().fromArray(ip.p, a * 3); this.alt.z = 9; for (let a = 0; a < TANE; a++) { const o = a * 16; m[o] = m[o + 5] = m[o + 10] = m[o + 15] = 1; m.set(ip.p.subarray(a * 3, a * 3 + 3), o + 12); if (m[o + 14] < this.alt.z) this.alt.fromArray(m, o + 12); } this.tane.instanceMatrix.needsUpdate = true;
    this.imame.ciz([d(TANE), d(TUR)]); this.puskul.ciz([d(TUR), d(TUR + 1), d(TUR + 2), d(TUR + 3)]); this.iplik.ciz([d(TANE - 2), d(TANE - 1), d(TANE), d(0), d(1)]);
  }
}

/* ---------- cemaat ---------- */
/** Bir figürün son bir saniyesi. Cemaat aynı hareketi buradan geriden okur: her kişi için kumaş yeniden hesaplanmaz, kimse imamın önüne geçemez. */
export class Iz {
  constructor(insan) { this.i = insan; this.h = []; this.bos = []; }
  get son() { return this.h.at(-1)?.z ?? -9; }
  ekle(z, ornek) { const r = this.bos.pop() || this.i.bosCikti(); r.z = z; this.i.poz(ornek, r); this.h.push(r); while (this.h.length > 2 && this.h[1].z < z - 1.3) this.bos.push(this.h.shift()); }
  sifirla() { this.bos.push(...this.h.splice(0)); }
  oku(z, c_) {
    const h = this.h; let i = h.length - 1; while (i > 0 && h[i].z > z) i--; const a = h[i], b = h[i + 1] || a, f = b === a ? 0 : kis((z - a.z) / (b.z - a.z), 0, 1);
    const ara = (x, y, d) => { for (let v = 0, n = x.length; v < n; v++) d[v] = x[v] + (y[v] - x[v]) * f; };
    ara(a.bm, b.bm, c_.bm); ara(a.yer, b.yer, c_.yer); c_.otur = a.otur + (b.otur - a.otur) * f; a.k.forEach((x, j) => { ara(x.p, b.k[j].p, c_.k[j].p); ara(x.no, b.k[j].no, c_.k[j].no); c_.k[j].ao.set(f < .5 ? x.ao : b.k[j].ao); });
  }
}
/** Uzaktan bakılan figür için seyrek üçgenler: aynı küçük gözeye düşen noktalar birleşir, nokta verisi ortaktır. */
function seyrek(g, boy) {
  if (g.seyrek) return g.seyrek; const V = g.attributes.position.array, U_ = g.attributes.uv?.array, F = g.index.array, n = V.length / 3, es = new Uint32Array(n), goze = new Map(), y = [];
  for (let v = 0; v < n; v++) { const k = [0, 1, 2].map(j => Math.round(V[v * 3 + j] / boy)).join() + (U_ ? ',' + Math.floor(U_[v * 2] * 6) + ',' + Math.floor(U_[v * 2 + 1] * 6) : ''); if (!goze.has(k)) goze.set(k, v); es[v] = goze.get(k); }
  for (let i = 0; i < F.length; i += 3) { const a = es[F[i]], b = es[F[i + 1]], c = es[F[i + 2]]; if (a !== b && b !== c && a !== c) y.push(a, b, c); }
  const q = new T.BufferGeometry(); for (const ad in g.attributes) q.setAttribute(ad, g.attributes[ad]); q.setIndex(y); return g.seyrek = q;
}
const boya = (m, renk) => { const y = m.clone(); y.onBeforeCompile = m.onBeforeCompile; y.customProgramCacheKey = m.customProgramCacheKey; y.color.set(renk); if (y.sheenColor && m.sheen > .3) y.sheenColor.set(renk).lerp(new T.Color(1, 1, 1), .5); return y; };
const SEYREK = { bas: .009, el: .006, ayak: .009, corap: .012, takke: .006 };
/** Aynı kişinin başka kıyafetle, başka yerde duran eşi. */
export class Es {
  constructor(insan, { renk = {}, boy = 1, x = 0, y = 0, don = 0 }) {
    this.i = insan; const kok = this.kok = new T.Mesh(), nb = insan.h.kemik, kem = Array.from({ length: nb }, () => new T.Bone()), isk = this.isk = new T.Skeleton(kem, kem.map(() => new T.Matrix4())); isk.update = () => { if (isk.boneTexture) isk.boneTexture.needsUpdate = true; };
    const koy = (m, golge) => { m.frustumCulled = false; m.castShadow = golge; m.receiveShadow = true; kok.add(m); return m; };
    for (const a of insan.kok.children) if (a.isSkinnedMesh && a.name !== 'kirpik') { const m = koy(new T.SkinnedMesh(SEYREK[a.name] ? seyrek(a.geometry, SEYREK[a.name]) : a.geometry, renk[a.name] ? boya(a.material, renk[a.name]) : a.material), a.name === 'bas'); m.bindMode = 'detached'; m.bind(isk, new T.Matrix4()); m.renderOrder = a.renderOrder; }
    this.k = insan.kumas.map(k => {
      const g = new T.BufferGeometry(), at = (d, b, nr) => { const z = new T.BufferAttribute(d, b, nr); z.setUsage(T.DynamicDrawUsage); return z; }, c = { p: new Float32Array(k.n * 3), no: new Float32Array(k.n * 3), ao: new Uint8Array(k.n) };
      g.setAttribute('position', at(c.p, 3)); g.setAttribute('normal', at(c.no, 3)); g.setAttribute('ao', at(c.ao, 1, true)); for (const ad of ['rp', 'kn']) g.setAttribute(ad, k.mesh.geometry.attributes[ad]); g.setIndex(k.seyrekF ||= new T.BufferAttribute(k.C, 1));
      koy(new T.Mesh(g, renk[k.ad] ? boya(k.mesh.material, renk[k.ad]) : k.mesh.material), true); c.g = g; return c;
    });
    this.yer = new Uint8Array(48 * 60).fill(255); kok.position.set(x, y, 0); kok.rotation.z = don; kok.scale.setScalar(boy); kok.updateMatrixWorld(true);
  }
  get bm() { return this.isk.boneMatrices; }
  kare(iz, z) { iz.oku(z, this); for (const { g } of this.k) for (const a of ['position', 'normal', 'ao']) g.attributes[a].needsUpdate = true; if (this.yerDoku) { this.yerDoku.image.data.set(this.yer); this.yerDoku.needsUpdate = true; } }
  nokta(b, p, c) { return Insan.prototype.nokta.call(this, b, p, c).applyMatrix4(this.kok.matrixWorld); }
}

/* ---------- oda ---------- */
const RENK = { kible: [.80, .755, .68], nis: [.84, .80, .73], sove: [.84, .80, .73], sove2: [.84, .80, .73], sag: [.80, .755, .68], sol: [.80, .755, .68], arka: [.80, .755, .68], tavan: [.82, .80, .76], pervaz: [.84, .80, .73], kafes: [.20, .115, .06], supurge: [.20, .115, .06] };
const DOKU = { zemin: 'mese', seccade: 'seccade', cini: 'cini' };
export async function odaKur(h, cizer) {
  const oda = new T.Mesh(), dk = {}; for (const n of ['mese', 'seccade', 'cini']) dk[n] = await resim(h.al('d_' + n), 'image/jpeg', true, n !== 'seccade');
  for (const ad in h.p) {
    const v = h.al('v_' + ad); if (ad === 'seccade') for (let i = 1; i < v.length; i += 10) if (v[i] < -1) v[i] = -1.3; // alın ve eller seccadede kalsın
    const g = new T.BufferGeometry(), n = v.length / 10, ay = (o, d) => { const x = new Float32Array(n * d); for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) x[i * d + j] = v[i * 10 + o + j]; return new T.BufferAttribute(x, d); };
    g.setAttribute('position', ay(0, 3)); g.setAttribute('uv', ay(3, 2)); g.setAttribute('uv1', ay(5, 2)); g.setAttribute('normal', ay(7, 3)); g.setIndex(new T.BufferAttribute(h.al('f_' + ad), 1));
    const isik = await resim(h.al('i_' + ad), 'image/jpeg', false), d = DOKU[ad];
    const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { kat: { value: new T.Vector4() }, alt: { value: -9 }, isik: { value: isik }, ma: { value: h.p[ad] }, doku: { value: d ? dk[d] : null }, renk: { value: new T.Vector3(...(RENK[ad] || [1, 1, 1])) } },
      vertexShader: 'attribute vec2 uv1;varying vec2 a,b;varying vec3 n,p,kam;void main(){a=uv;b=uv1;n=normal;p=position;kam=cameraPosition-modelMatrix[3].xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position-vec3(0.,0.,.006),1.);}',
      fragmentShader: `uniform vec4 kat;uniform float alt;uniform sampler2D isik,doku;uniform float ma;uniform vec3 renk;varying vec2 a,b;varying vec3 n,p,kam;${GUR}
       void main(){vec3 g=kam-p;${ad === 'kafes' || ad === 'pervaz' ? 'if(kam.x>3.0)discard;' : /cini|sove/.test(ad) ? 'if(kam.y<-2.5)discard;' : ad === 'supurge' ? 'if((p.x>2.9&&kam.x>3.)||(p.x<-2.9&&kam.x<-3.)||(p.y>3.1&&kam.y>3.2)||(p.y<-2.4&&kam.y<-2.5))discard;' : 'if(dot(n,g)<0.)discard;'}
       vec2 a_=a;${ad === 'zemin' ? 'if(kat.z>0.){a_-=2.*max(p.xy-kat.zw,0.)*kat.xy;a_.y+=2.*max(alt-p.y,0.)*kat.y;}' : ''}vec3 l=texture2D(isik,vec2(a_.x,1.-a_.y)).rgb;l=l*l*ma*vec3(.87,1.,1.18);vec3 c=${d ? (ad === 'zemin' ? 'texture2D(doku,vec2(b.x,1.-b.y)).rgb' : 'texture2D(doku,vec2(b.x,1.-b.y)).rgb') : 'renk'};
       ${d === 'seccade' ? 'float f_=fwidth(p.x)*900.;float hv=gu(vec3(p.xy*900.,1.))*(1.-smoothstep(.4,1.6,f_));c*=mix(1.,.72+.56*hv,1.-smoothstep(.4,1.6,f_));c*=.93+.14*gu(vec3(p.xy*vec2(40.,300.),2.));' : ''}${!d && !/kafes|supurge/.test(ad) ? 'c*=.97+.06*(gu(p*9.)*.6+gu(p*55.)*.4);' : ''}
       ${ad === 'zemin' ? 'float fr=pow(1.-max(normalize(g).z,0.),5.);l+=vec3(1.,.93,.82)*fr*.18;' : ''}${ad === 'cini' ? 'c*=1.05;' : ''}
       gl_FragColor=vec4(c*l,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    if (ad === 'zemin') { // cemaatte duvar dibinin karanlığı zeminin devamına çizgi olarak düşmesin: ışık kenardan içeri yansıtılır
      let q = [0, 0, 0, 0]; for (let i = 0; i < n; i++) for (const j of [0, 1]) { if (v[i * 10 + j] < v[q[j * 2] * 10 + j]) q[j * 2] = i; if (v[i * 10 + j] > v[q[j * 2 + 1] * 10 + j]) q[j * 2 + 1] = i; }
      oda.egim = [0, 1].map(j => (v[q[j * 2 + 1] * 10 + 3 + j] - v[q[j * 2] * 10 + 3 + j]) / (v[q[j * 2 + 1] * 10 + j] - v[q[j * 2] * 10 + j])); oda.kat = m.uniforms.kat.value; oda.alt = m.uniforms.alt;
    }
    const x = new T.Mesh(g, m); x.name = ad; x.frustumCulled = false; oda.add(x);
  }
  { // dışarının aydınlığı ve seccade saçağı
    const g = new T.PlaneGeometry(6.5, 3.2); g.rotateY(-Math.PI / 2); g.rotateX(Math.PI / 2); const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float z,kx;void main(){z=position.z;kx=cameraPosition.x-modelMatrix[3].x;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: 'varying float z,kx;void main(){if(kx>3.)discard;gl_FragColor=vec4(vec3(1.,.96,.88)*2.6,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    const P = new T.BufferGeometry(); P.setAttribute('position', new T.BufferAttribute(new Float32Array([3.9, -3.5, .2, 3.9, 4.2, .2, 3.9, 4.2, 3.6, 3.9, -3.5, 3.6]), 3)); P.setIndex([0, 1, 2, 0, 2, 3]); m.geometry = P; m.frustumCulled = false; oda.add(m);
    const vv = [], cc = []; let r = 7; const rs = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const [y0, s] of [[.22, 1], [-1.30, -1]]) for (let i = 0; i < 150; i++) { const x = -.416 + .832 * i / 149, e = (rs() - .5) * .012, u = .026 + rs() * .012, w = .0011; vv.push(x - w, y0, .005, x + w, y0, .005, x + e + w * .6, y0 + s * u, .0015, x - w, y0, .005, x + e + w * .6, y0 + s * u, .0015, x + e - w * .6, y0 + s * u, .0015); const k = .75 + rs() * .3; for (let j = 0; j < 6; j++) cc.push(k * .74, k * .62, k * .42); }
    const S = new T.BufferGeometry(); S.setAttribute('position', new T.BufferAttribute(new Float32Array(vv), 3)); S.setAttribute('color', new T.BufferAttribute(new Float32Array(cc), 3)); const sc = new T.Mesh(S, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); sc.position.z = -.006; oda.add(sc); oda.seccade = [oda.children.find(x => x.name === 'seccade'), sc];
  }
  const hdr = new HDR(h.al('cevre')); const pm = new T.PMREMGenerator(cizer); const env = pm.fromEquirectangular(hdr.t).texture; pm.dispose();
  return { oda, env };
}
class HDR { constructor(ham) { const l = new T.HDRLoader(), d = l.parse(ham.slice().buffer); T.wb(d); const t = new T.DataTexture(d.data, d.width, d.height, d.format || T.RGBAFormat, d.type); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.LinearSRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.flipY = true; t.needsUpdate = true; this.t = t; } }

/* ---------- sahne ---------- */
export class Sahne {
  constructor(tuval, ayar = {}) {
    const c = this.c = new T.WebGLRenderer({ canvas: tuval, antialias: true, preserveDrawingBuffer: !!ayar.sakla, alpha: !!ayar.saydam }); c.toneMapping = T.AgXToneMapping; c.toneMappingExposure = 1.72; c.shadowMap.enabled = true; c.shadowMap.type = T.PCFShadowMap; c.outputColorSpace = T.SRGBColorSpace;
    this.s = new T.Scene(); this.s.background = ayar.saydam ? null : new T.Color(0x0c1a1d); if (ayar.saydam) c.setClearAlpha(0); this.kam = new T.PerspectiveCamera(28, 1, .05, 40); this.kam.up.set(0, 0, 1);
    const g = this.gunes = new T.DirectionalLight(0xfff6ea, 3.3); g.position.set(2.7, -2.15, 2.5); g.target.position.set(0, -.35, .6); g.castShadow = true; g.shadow.mapSize.setScalar(ayar.tv ? 1024 : 2048); Object.assign(g.shadow.camera, { left: -1.25, right: 1.25, top: 1.35, bottom: -1.15, near: .5, far: 7 }); g.shadow.bias = -.0006; g.shadow.normalBias = .006; g.shadow.radius = 7; this.s.add(g, g.target);
    this.s.environmentIntensity = 1; this.insan = null;
    this.yerG = this.yerGolgesi(); this.yerDoku = this.yerG.doku; this.s.add(this.yerG);
    const q = new T.PlaneGeometry(5.9, 5.6); q.translate(0, .35, .0020); this.golge = new T.Mesh(q, new T.ShadowMaterial({ opacity: .20, color: 0x140a06, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); this.golge.receiveShadow = true; this.golge.renderOrder = 2; this.s.add(this.golge);
  }
  yerGolgesi() {
    const yd = new T.DataTexture(new Uint8Array(48 * 60).fill(255), 48, 60, T.RedFormat, T.UnsignedByteType); yd.minFilter = yd.magFilter = T.LinearFilter; yd.unpackAlignment = 1; yd.needsUpdate = true;
    const p = new T.PlaneGeometry(2, 2.5); p.translate(0, -.45, .0016); const ym = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, uniforms: { t: { value: yd } }, vertexShader: 'varying vec2 u;void main(){u=vec2((position.x+1.)/2.,(position.y+1.7)/2.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){float a=texture2D(t,u).r;vec2 e=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.12),1.-u);gl_FragColor=vec4(.05,.02,.01,(1.-a)*.86*e.x*e.y);}' });
    const m = new T.Mesh(p, ym); m.renderOrder = 1; m.frustumCulled = false; m.doku = yd; return m;
  }
  async oda(h) { const { oda, env } = await odaKur(h, this.c); this.odaM = oda; this.s.add(oda); this.s.environment = env; }
  derle() { return this.c.compileAsync(this.s, this.kam); } // gölgelendiriciler arka planda derlenir, açılış perdesi donmaz
  /**
   * Cemaat: figür (kişi) hep başlangıç noktasındadır, oda onun saftaki yerine göre kayar.
   * d: { yer: [x, y] kişinin odadaki yeri, en: seccade eni, es: [{ insan, x, y, renk, boy, don }] } ya da null (tek başına)
   */
  cemaat(d) {
    if (this.saf) { for (const e of this.saf.es) { for (const m of e.yeni) m.dispose(); e.yerG.doku.dispose(); e.yerG.geometry.dispose(); e.yerG.material.dispose(); e.isk.dispose(); e.k.forEach(k => k.g.dispose()); } for (const m of this.saf.kok.children) if (m.ozel) m.geometry.dispose(); this.s.remove(this.saf.kok); this.saf = null; }
    const [x, y] = d?.yer || [0, 0], c = this.gunes.shadow.camera; this.odaM.position.set(-x, -y, 0); this.golge.position.set(-x, -y, 0); for (const m of this.odaM.seccade) m.scale.x = d?.en || 1; for (const m of this.odaM.seccade) m.position.x = x; for (const m of this.odaM.seccade) m.position.y = y;
    this.odaM.kat.set(...this.odaM.egim, d ? 2.5 : 0, 2.7); this.odaM.alt.value = d?.onden ? -2.3 : -9; this.s.background?.set(d ? 0xb9afa4 : 0x0c1a1d);
    // güneş kadrajı saf genişliğine açılır
    const g = d ? 2.6 : 1; Object.assign(c, { left: -1.25 * g, right: 1.25 * g, top: 1.35 * g, bottom: -1.15 * g, near: .5 - (d ? 2 : 0), far: d ? 11 : 7 }); c.updateProjectionMatrix(); this.gunes.target.position.set(d ? -.7 : 0, d ? -.9 : -.35, .6); this.gunes.position.set(2.7, -2.15, 2.5).add(this.gunes.target.position).sub(new T.Vector3(0, -.35, .6)); this.gunes.shadow.radius = 7 / g; this.gunes.shadow.normalBias = .006 * g;
    if (!d) return null; const kok = new T.Mesh();
    const es = d.es.map(o => { const e = new Es(o.insan, o), yg = e.yerG = this.yerGolgesi(); e.yerDoku = yg.doku; yg.position.set(o.x, o.y, 0); yg.rotation.z = o.don || 0; e.halilar = this.odaM.seccade.map(m => { const k = new T.Mesh(m.geometry, m.material); k.frustumCulled = false; k.scale.x = d.en; k.position.set(o.x, o.y, m.position.z); kok.add(k); return k; }); kok.add(e.kok, yg); e.yeni = e.kok.children.map(m => m.material).filter(m => !o.insan.kok.children.some(a => a.material === m)); return e; });
    { // kişinin seccadesinin çevresi ince bir ışık çizgisiyle ayrılır
      const a = .416 * d.en + .03, b = [-1.35, .27], e = .022, V = [], dik = (x0, y0, x1, y1) => V.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0); dik(-a - e, b[0] - e, a + e, b[0]); dik(-a - e, b[1], a + e, b[1] + e); dik(-a - e, b[0], -a, b[1]); dik(a, b[0], a + e, b[1]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(V), 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x3fd0c4, side: T.DoubleSide, toneMapped: false })); m.ozel = true; m.position.z = .003; m.frustumCulled = false; kok.add(m);
    }
    const zemin = this.odaM.children.find(m => m.name === 'zemin'); zemin.geometry.computeBoundingBox(); const alt = zemin.geometry.boundingBox.min.y * 2; for (const [kx, ky] of [[1, 0], [0, 1], [1, 1], [0, -1], [1, -1]]) { const m = new T.Mesh(zemin.geometry, zemin.material); m.scale.set(kx ? -1 : 1, ky ? -1 : 1, 1); m.position.set(kx * 6 - x, (ky < 0 ? alt : ky * 6.4) - y, 0); m.frustumCulled = false; kok.add(m); } // uzaktan bakınca zemin duvarın yerinde kesilmesin
    if (d.onden) for (const ad of ['sol', 'supurge']) { // imamın önünden bakınca yan duvar kıble duvarının yerinde bitmesin: ayna eşi sürdürür
      const a = this.odaM.children.find(m => m.name === ad), P = a.geometry.attributes.position, g = a.geometry.clone(), I = [...g.index.array], J = []; for (let i = 0; i < I.length; i += 3) if (I.slice(i, i + 3).every(j => P.getX(j) < -2.9)) J.push(I[i], I[i + 1], I[i + 2]);
      g.setIndex(J); const m = new T.Mesh(g, a.material); m.ozel = true; m.scale.y = -1; m.position.set(-x, alt - y, 0); m.frustumCulled = false; kok.add(m);
    }
    this.s.add(kok); return this.saf = { kok, es };
  }
  sec(insan) { if (this.insan) this.s.remove(this.insan.kok); this.insan = insan; this.s.add(insan.kok); }
  ciz(t, sn) { if (t !== null) this.insan.kare(t, this.yerDoku); const g = sn % 4.3; U.goz.value = g < .22 ? Math.sin(g / .22 * Math.PI) : 0; this.c.render(this.s, this.kam); }
}
