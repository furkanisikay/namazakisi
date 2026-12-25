// Sahne: insan, kumaş, oda ve ışık. Ölçüler metre, z yukarı, kıble -y yönünde.
import * as T0 from './uc.js';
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
  coz(S, bq, bt) {
    const { n, nk, k, A, B, M, p, no, K, C, am, R, BI, BW } = this, m = n * 3; p.set(M);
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
    for (let e = 0, o = m; e < nk; e++, o += 3) { // kenar ortası: iki uçtaki yüzey yönüne uyan eğri
      const a = K[e * 2] * 3, b = K[e * 2 + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], w1 = (dx * no[a] + dy * no[a + 1] + dz * no[a + 2]) / 8, w2 = -(dx * no[b] + dy * no[b + 1] + dz * no[b + 2]) / 8;
      for (let j = 0; j < 3; j++) { p[o + j] = (p[a + j] + p[b + j]) / 2 - w1 * no[a + j] - w2 * no[b + j]; no[o + j] = (no[a + j] + no[b + j]) / 2; }
    }
    if (this.ok) {
      const { ok, oA, oB, oM, oam, oy, ao } = this; for (let v = 0; v < n; v++) oy[v] = oM[v];
      for (let j = 0; j < ok; j++) { let c = 0; for (const [i, w] of S) c += oA[i * ok + j] * w; c *= oam[j] * 255; if (Math.abs(c) * 127 < 1.2) continue; const o = j * n; for (let v = 0; v < n; v++) oy[v] += oB[o + v] * c; }
      for (let v = 0; v < n; v++) ao[v] = kis(oy[v], 0, 255); for (let e = 0; e < nk; e++) ao[n + e] = (ao[K[e * 2]] + ao[K[e * 2 + 1]]) >> 1;
    }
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
    koy('el', geo('el'), deri('el', TIR)); if (h.parca.ayak) koy('ayak', geo('ayak'), deri('ayak', { ...TIR, v: 'attribute float tir;varying float vT;', one: '-.017*smoothstep(.07,.13,position.z)' }));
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
      pantolon: kumasMal('pan', 0x4b4a48, 'float px=abs(vRp.x);dikis=cz(vRp.z-.075,.0010)*.6;', .35, '(.015+.022*smoothstep(.40,.48,vRp.z))'),
      gomlek: kumasMal('gom', 0xefece4, `float ox=vRp.x,on=step(vRp.y,-.01);float pt=smoothstep(1.13,1.135,vRp.z);dikis=on*pt*(cz(abs(ox)-.0165,.0009)+cz(abs(ox)-.0135,.0004)*.5)+on*cz(vRp.z-1.133,.0009)*step(abs(ox),.017);
        for(int i=0;i<4;i++){vec2 b=vec2(ox,vRp.z-(1.20+float(i)*.075));float r=length(b);if(on>.5){float dg=1.-smoothstep(.0052,.0058+fwidth(r),r);float dl=1.-smoothstep(.0007,.0012+fwidth(r),abs(length(abs(b)-.0011)-.0));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.76,.66),dg*.9);dikis+=cz(r-.0057,.0005)*1.6+dl*dg*1.3;}}
        dikis+=cz(vKn-12.,.7)*.8*(1.-step(1.42,vRp.z)*step(abs(vRp.x),.12));dikis=min(dikis,1.6);`, .35, -.004)
    } : {
      elbise: kumasMal('elb', 0x6d8790, 'dikis=cz(vKn-16.,.8)*.8;', .35, '.018*smoothstep(1.08,1.16,vRp.z)'),
      ortu: kumasMal('ort', 0xeee6da, 'dikis=cz(vKn-7.,.7)*.7*(1.-step(1.33,vRp.z));', .5, -.007)
    };
    s.kumas = Object.entries(m).map(([ad, x]) => { const k = new Kumas(h, ad, x); s.kok.add(k.mesh); return k; });
    s.yer = null; if (h.yer) { const y = h.yer; s.yer = { ...y, A: h.al('yer_oA'), B: h.al('yer_oB'), M: h.al('yer_oM') }; }
    return s;
  }
  /** ornek: [[kare, ağırlık], …] ya da tek kare. Ağırlıklar 1'e toplanır; geçişte iki ayrı hareketin kareleri karışır. */
  kare(ornek, yerDoku) {
    const S = []; for (const [t0, w] of typeof ornek === 'number' ? [[ornek, 1]] : ornek) { const t = kis(t0, 0, this.N - 1.001), i = Math.floor(t), f = t - i; S.push([i, w * (1 - f)], [i + 1, w * f]); }
    const nb = this.h.kemik, bm = this.isk.boneMatrices, q = this.kq, tt = this.kt, [lo, r] = this.h.kt, kao = this.kao, Q_ = this.bq ||= new Float32Array(nb * 4), P_ = this.bt ||= new Float32Array(nb * 3), n0 = S[0][0] * nb;
    for (let b = 0; b < nb; b++) {
      let x = 0, y = 0, z = 0, w = 0, X = 0, Y = 0, Z = 0, K = 0; const a0 = (n0 + b) * 4;
      for (const [i, g0] of S) {
        const a = (i * nb + b) * 4, u = (i * nb + b) * 3, g = q[a] * q[a0] + q[a + 1] * q[a0 + 1] + q[a + 2] * q[a0 + 2] + q[a + 3] * q[a0 + 3] < 0 ? -g0 : g0; // uzak karelerin dörteyi ters işaretli olabilir
        x += q[a] * g; y += q[a + 1] * g; z += q[a + 2] * g; w += q[a + 3] * g; X += tt[u] * g0; Y += tt[u + 1] * g0; Z += tt[u + 2] * g0; if (kao) K += kao[i * nb + b] * g0;
      }
      const l = 1 / Math.hypot(x, y, z, w), o = b * 16, c = b * 4; x *= l; y *= l; z *= l; w *= l; Q_[c] = x; Q_[c + 1] = y; Q_[c + 2] = z; Q_[c + 3] = w;
      bm[o] = 1 - 2 * (y * y + z * z); bm[o + 1] = 2 * (x * y + w * z); bm[o + 2] = 2 * (x * z - w * y); bm[o + 3] = kao ? K / 255 : 1;
      bm[o + 4] = 2 * (x * y - w * z); bm[o + 5] = 1 - 2 * (x * x + z * z); bm[o + 6] = 2 * (y * z + w * x); bm[o + 7] = 0; bm[o + 8] = 2 * (x * z + w * y); bm[o + 9] = 2 * (y * z - w * x); bm[o + 10] = 1 - 2 * (x * x + y * y); bm[o + 11] = 0;
      bm[o + 12] = P_[b * 3] = lo + X * r; bm[o + 13] = P_[b * 3 + 1] = lo + Y * r; bm[o + 14] = P_[b * 3 + 2] = lo + Z * r; bm[o + 15] = 1;
    }
    U.otur.value = kis((1.05 - bm[this.h.bas * 16 + 2] * this.h.nok.bas[0] - bm[this.h.bas * 16 + 6] * this.h.nok.bas[1] - bm[this.h.bas * 16 + 10] * this.h.nok.bas[2] - bm[this.h.bas * 16 + 14]) / .15, 0, 1); // otururken çorap eteğin altında kalır
    this.kumas.forEach(k => k.coz(S, this.bq, this.bt));
    if (this.yer && yerDoku) { const { k, A, B, M, am } = this.yer, n = M.length, d = yerDoku.image.data, y = new Float32Array(M); for (let j = 0; j < k; j++) { let c = 0; for (const [i, w] of S) c += A[i * k + j] * w; c *= am[j] * 255; const o = j * n; for (let v = 0; v < n; v++) y[v] += B[o + v] * c; } for (let v = 0; v < n; v++) d[v] = kis(y[v], 0, 255); yerDoku.needsUpdate = true; }
  }
  nokta(b, p, c) { const m = this.isk.boneMatrices, o = b * 16, [x, y, z] = p; return c.set(m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12], m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13], m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14]); }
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
    const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { isik: { value: isik }, ma: { value: h.p[ad] }, doku: { value: d ? dk[d] : null }, renk: { value: new T.Vector3(...(RENK[ad] || [1, 1, 1])) } },
      vertexShader: 'attribute vec2 uv1;varying vec2 a,b;varying vec3 n,p;void main(){a=uv;b=uv1;n=normal;p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position-vec3(0.,0.,.006),1.);}',
      fragmentShader: `uniform sampler2D isik,doku;uniform float ma;uniform vec3 renk;varying vec2 a,b;varying vec3 n,p;${GUR}
       void main(){vec3 g=cameraPosition-p;${ad === 'kafes' || ad === 'pervaz' ? 'if(cameraPosition.x>3.0)discard;' : /cini|sove/.test(ad) ? 'if(cameraPosition.y<-2.5)discard;' : ad === 'supurge' ? 'if((p.x>2.9&&cameraPosition.x>3.)||(p.x<-2.9&&cameraPosition.x<-3.)||(p.y>3.1&&cameraPosition.y>3.2)||(p.y<-2.4&&cameraPosition.y<-2.5))discard;' : 'if(dot(n,g)<0.)discard;'}
       vec3 l=texture2D(isik,vec2(a.x,1.-a.y)).rgb;l=l*l*ma*vec3(.87,1.,1.18);vec3 c=${d ? (ad === 'zemin' ? 'texture2D(doku,vec2(b.x,1.-b.y)).rgb' : 'texture2D(doku,vec2(b.x,1.-b.y)).rgb') : 'renk'};
       ${d === 'seccade' ? 'float f_=fwidth(p.x)*900.;float hv=gu(vec3(p.xy*900.,1.))*(1.-smoothstep(.4,1.6,f_));c*=mix(1.,.72+.56*hv,1.-smoothstep(.4,1.6,f_));c*=.93+.14*gu(vec3(p.xy*vec2(40.,300.),2.));' : ''}${!d && !/kafes|supurge/.test(ad) ? 'c*=.97+.06*(gu(p*9.)*.6+gu(p*55.)*.4);' : ''}
       ${ad === 'zemin' ? 'float fr=pow(1.-max(normalize(g).z,0.),5.);l+=vec3(1.,.93,.82)*fr*.18;' : ''}${ad === 'cini' ? 'c*=1.05;' : ''}
       gl_FragColor=vec4(c*l,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const x = new T.Mesh(g, m); x.name = ad; x.frustumCulled = false; oda.add(x);
  }
  { // dışarının aydınlığı ve seccade saçağı
    const g = new T.PlaneGeometry(6.5, 3.2); g.rotateY(-Math.PI / 2); g.rotateX(Math.PI / 2); const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float z;void main(){z=position.z;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: 'varying float z;void main(){if(cameraPosition.x>3.)discard;gl_FragColor=vec4(vec3(1.,.96,.88)*2.6,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    const P = new T.BufferGeometry(); P.setAttribute('position', new T.BufferAttribute(new Float32Array([3.9, -3.5, .2, 3.9, 4.2, .2, 3.9, 4.2, 3.6, 3.9, -3.5, 3.6]), 3)); P.setIndex([0, 1, 2, 0, 2, 3]); m.geometry = P; m.frustumCulled = false; oda.add(m);
    const vv = [], cc = []; let r = 7; const rs = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const [y0, s] of [[.22, 1], [-1.30, -1]]) for (let i = 0; i < 150; i++) { const x = -.416 + .832 * i / 149, e = (rs() - .5) * .012, u = .026 + rs() * .012, w = .0011; vv.push(x - w, y0, .005, x + w, y0, .005, x + e + w * .6, y0 + s * u, .0015, x - w, y0, .005, x + e + w * .6, y0 + s * u, .0015, x + e - w * .6, y0 + s * u, .0015); const k = .75 + rs() * .3; for (let j = 0; j < 6; j++) cc.push(k * .74, k * .62, k * .42); }
    const S = new T.BufferGeometry(); S.setAttribute('position', new T.BufferAttribute(new Float32Array(vv), 3)); S.setAttribute('color', new T.BufferAttribute(new Float32Array(cc), 3)); const sc = new T.Mesh(S, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); sc.position.z = -.006; oda.add(sc);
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
    const g = this.gunes = new T.DirectionalLight(0xfff6ea, 3.3); g.position.set(2.7, -2.15, 2.5); g.target.position.set(0, -.35, .6); g.castShadow = true; g.shadow.mapSize.set(2048, 2048); Object.assign(g.shadow.camera, { left: -1.25, right: 1.25, top: 1.35, bottom: -1.15, near: .5, far: 7 }); g.shadow.bias = -.0006; g.shadow.normalBias = .006; g.shadow.radius = 7; this.s.add(g, g.target);
    this.s.environmentIntensity = 1; this.insan = null;
    const yd = this.yerDoku = new T.DataTexture(new Uint8Array(48 * 60).fill(255), 48, 60, T.RedFormat, T.UnsignedByteType); yd.minFilter = yd.magFilter = T.LinearFilter; yd.unpackAlignment = 1; yd.needsUpdate = true;
    const p = new T.PlaneGeometry(2, 2.5); p.translate(0, -.45, .0016); const ym = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, uniforms: { t: { value: yd } }, vertexShader: 'varying vec2 u;void main(){u=vec2((position.x+1.)/2.,(position.y+1.7)/2.5);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){float a=texture2D(t,u).r;vec2 e=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.12),1.-u);gl_FragColor=vec4(.05,.02,.01,(1.-a)*.86*e.x*e.y);}' });
    this.yerG = new T.Mesh(p, ym); this.yerG.renderOrder = 1; this.s.add(this.yerG);
    const q = new T.PlaneGeometry(5.9, 5.6); q.translate(0, .35, .0020); this.golge = new T.Mesh(q, new T.ShadowMaterial({ opacity: .20, color: 0x140a06, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); this.golge.receiveShadow = true; this.golge.renderOrder = 2; this.s.add(this.golge);
  }
  async oda(h) { const { oda, env } = await odaKur(h, this.c); this.odaM = oda; this.s.add(oda); this.s.environment = env; }
  derle() { return this.c.compileAsync(this.s, this.kam); } // gölgelendiriciler arka planda derlenir, açılış perdesi donmaz
  sec(insan) { if (this.insan) this.s.remove(this.insan.kok); this.insan = insan; this.s.add(insan.kok); }
  ciz(t, sn) { if (t !== null) this.insan.kare(t, this.yerDoku); const g = sn % 4.3; U.goz.value = g < .22 ? Math.sin(g / .22 * Math.PI) : 0; this.c.render(this.s, this.kam); }
}
