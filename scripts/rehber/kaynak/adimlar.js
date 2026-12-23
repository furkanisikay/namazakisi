// Adımlar ve metinler. Dinî ölçüler: Diyanet İlmihali, "Namazın sünnetleri" ve "Namazın kılınışı".
// e: erkek, k: kadın. m: ne yapılır. el / ayak / bas: yakından bakınca okunan tek cümle.
// kam: [yön°, yükseklik°, uzaklık m]; yön 0 karşıdan, 90 pencere yanından, 180 arkadan.
const SECDE = {
  oku: 'Sübhâne rabbiye’l-a‘lâ', kez: 'en az üç kere',
  e: { m: 'Yere önce dizlerinizi, sonra ellerinizi, sonra yüzünüzü koyun.', el: 'Baş iki elin arasında, avuçlar yere yapışık, parmaklar bitişik.', ayak: 'Karnınız uyluklarınızdan, dirsekleriniz yanlarınızdan, kollarınız yerden uzak durur.', bas: 'Bakışınız burnunuzun iki kanadında.' },
  k: { m: 'Yere önce dizlerinizi, sonra ellerinizi, sonra yüzünüzü koyun.', el: 'Baş iki elin arasında, avuçlar yere yapışık, parmaklar bitişik.', ayak: 'Alçalın. Kollarınız yanlarınıza, karnınız uyluklarınıza yapışık durur.', bas: 'Bakışınız burnunuzun iki kanadında.' },
  kam: { butun: [62, 12, 3.1], el: [28, 24, 1.25], ayak: [96, 7, 1.7], bas: [48, 5, 1.0] }, ayakAd: 'Beden'
};
const RUKU = {
  oku: 'Sübhâne rabbiye’l-azîm', kez: 'en az üç kere',
  e: { m: 'Sırtınız düz, dizleriniz dik olacak şekilde eğilin.', el: 'Parmaklarınız açık, dizlerinizi kavrayın.', ayak: 'Dizleriniz bükülmez.', bas: 'Başınız sırtınızla aynı hizada, bakışınız ayaklarınızın üzerinde.' },
  k: { m: 'Dizleriniz hafif bükük, sırtınız meyilli olacak şekilde eğilin.', el: 'Ellerinizi dizlerinizin üzerine koyun, kavramayın. Parmaklar bitişik kalır.', ayak: 'Dizleriniz bükük durur.', bas: 'Bakışınız ayaklarınızın üzerinde.' },
  kam: { butun: [78, 8, 4.1], el: [50, 10, 1.15], ayak: [70, 8, 1.7], bas: [75, 6, 1.2] }
};
const KAVME = {
  oku: 'Semiallâhü limen hamideh', kez: 'doğrulunca “Rabbenâ lekel-hamd”',
  e: { m: 'Doğrulup dimdik durun.', el: 'Eller iki yana salınır, bağlanmaz.', ayak: 'Ayakların arası dört parmak kadar açık.', bas: 'Bakışınız secde edeceğiniz yerde.' },
  kam: { butun: [48, 6, 4.5], el: [70, 5, 1.6], ayak: [40, 16, 1.4], bas: [40, 3, 1.1] }
};
const OTUR = {
  e: { el: 'Eller uylukların üzerinde.', ayak: 'Sol ayak yatık, üzerine oturulur. Sağ ayak dik, parmakları kıbleye bakar.', bas: 'Bakışınız kucağınızda.' },
  k: { el: 'Eller uylukların üzerinde.', ayak: 'İki ayağınızı da sağ yanınıza yatık çıkarıp yere oturun.', bas: 'Bakışınız kucağınızda.' },
  kam: { butun: [48, 10, 3.1], el: [24, 34, 1.25], ayak: [212, 16, 1.35], bas: [35, 3, 1.05] }
};
const otur = (m, ek, el) => ({ ...OTUR, ...ek, e: { ...OTUR.e, m, ...(el && { el }) }, k: { ...OTUR.k, m, ...(el && { el }) } });
export const ADIMLAR = [
  { ad: 'Niyet', id: 'niyet', oku: 'Niyet', kez: 'kalben edilir', e: { m: 'Kıbleye dönün, kılacağınız namaza kalbinizle niyet edin.', el: 'Eller iki yanda serbest.', ayak: 'Ayakların arası dört parmak kadar açık.', bas: 'Bakışınız secde edeceğiniz yerde.' }, kam: KAVME.kam },
  { ad: 'İftitah tekbiri', id: 'tekbir', oku: 'Allâhüekber', e: { m: 'Ellerinizi kulaklarınıza kadar kaldırın.', el: 'Avuçlar açık, içleri kıbleye bakar.', ayak: 'Ayakların arası dört parmak kadar açık.', bas: 'Bakışınız secde edeceğiniz yerde.' }, k: { m: 'Ellerinizi göğsünüzün hizasına kadar kaldırın.', el: 'Avuçlar açık, içleri kıbleye bakar.', ayak: 'Ayakların arası dört parmak kadar açık.', bas: 'Bakışınız secde edeceğiniz yerde.' }, kam: { butun: [34, 5, 4.5], el: [26, 4, 1.7], ayak: [40, 16, 1.4], bas: [30, 3, 1.3] } },
  { ad: 'Kıyam', id: 'kiyam', oku: 'Sübhâneke, Fâtiha ve bir sûre', e: { m: 'Ellerinizi göbeğinizin altında bağlayıp ayakta durun.', el: 'Sağ el sol elin üzerinde. Serçe ve başparmak sol bileği halka gibi sarar.', ayak: 'Ayakların arası dört parmak kadar açık.', bas: 'Bakışınız secde edeceğiniz yerde, gözleriniz açık.' }, k: { m: 'Ellerinizi göğsünüzün üstünde bağlayıp ayakta durun.', el: 'Sağ el sol elin üzerine düz konur, halka yapılmaz.', ayak: 'Ayakların arası dört parmak kadar açık.', bas: 'Bakışınız secde edeceğiniz yerde, gözleriniz açık.' }, kam: { butun: [36, 6, 4.5], el: [22, 10, 1.1], ayak: [40, 16, 1.4], bas: [35, 3, 1.1] } },
  { ad: 'Rükû', id: 'ruku', ...RUKU }, { ad: 'Doğrulma', id: 'kavme', ...KAVME }, { ad: 'Birinci secde', id: 'secde', ...SECDE },
  { ad: 'Ara oturuş', id: 'celse', ...otur('İki secde arasında kısa bir süre oturun.', { oku: 'Allâhüekber', kez: 'doğrulurken' }) }, { ad: 'İkinci secde', id: 'secde2', ...SECDE },
  { ad: 'Kıyama kalkış', id: 'kalkis', oku: 'Fâtiha ve bir sûre', kez: 'kalkarken “Allâhüekber”', e: { m: 'Yerden önce yüzünüzü, sonra ellerinizi, en son dizlerinizi kaldırıp ayağa kalkın.', el: 'Ayağa kalkınca eller yeniden göbek altında bağlanır.', ayak: 'Dizler yerden en son kalkar.', bas: 'Bakışınız secde edeceğiniz yerde.' }, k: { m: 'Yerden önce yüzünüzü, sonra ellerinizi, en son dizlerinizi kaldırıp ayağa kalkın.', el: 'Ayağa kalkınca eller yeniden göğüs üstünde bağlanır.', ayak: 'Dizler yerden en son kalkar.', bas: 'Bakışınız secde edeceğiniz yerde.' }, kam: { butun: [62, 8, 4.5], el: [22, 10, 1.1], ayak: [70, 10, 1.8], bas: [35, 3, 1.1] }, r2: 1 },
  { ad: 'Rükû', id: 'ruku', ...RUKU }, { ad: 'Doğrulma', id: 'kavme', ...KAVME }, { ad: 'Birinci secde', id: 'secde', ...SECDE },
  { ad: 'Ara oturuş', id: 'celse', ...otur('İki secde arasında kısa bir süre oturun.', { oku: 'Allâhüekber', kez: 'doğrulurken' }) }, { ad: 'İkinci secde', id: 'secde2', ...SECDE },
  { ad: 'Son oturuş', id: 'kade', ...otur('Tahiyyât’ı oturarak okuyun.', { oku: 'Et-Tahiyyâtü lillâhi…' }) },
  { ad: 'Şehadet parmağı', id: 'sehadet', ...otur('“Lâ ilâhe” derken sağ elin şehadet parmağını kaldırın, “illallâh” derken indirin.', { oku: 'Lâ ilâhe illallâh', poz: 42, kam: { ...OTUR.kam, butun: [-32, 16, 2.4], el: [-60, 24, .9] } }, 'Yalnız sağ elin şehadet parmağı kalkar.') },
  { ad: 'Sağa selam', id: 'selam_sag', ...otur('Salavat ve dualardan sonra başınızı önce sağa çevirin.', { oku: 'Es-selâmü aleyküm ve rahmetullâh', kam: { ...OTUR.kam, butun: [-24, 8, 2.9], bas: [-20, 3, 1.05] } }) },
  { ad: 'Sola selam', id: 'selam_sol', ...otur('Aynı selamı başınızı sola çevirerek verin.', { oku: 'Es-selâmü aleyküm ve rahmetullâh', poz: 100, kam: { ...OTUR.kam, butun: [24, 8, 2.9], bas: [20, 3, 1.05] } }) }
];
for (const a of ADIMLAR) { a.k ||= a.e; if (a.id.startsWith('selam')) for (const c of ['e', 'k']) a[c] = { ...a[c], bas: 'Yalnız başınız döner, göğsünüz kıblede kalır. Bakışınız omuz başınızda.' }; }

// Açılıp kapanan işaretler: bakış, göğüs, [tür, taraflar, kısa ad]. Türler sahnedeki noktalar: par parmak, avuc avuç içi, isa şehadet parmağı, ara iki ayak arası, parmak ayak parmağı.
const SECDE_YERI = 'Secde yerine', AYAKTA = { goz: SECDE_YERI, gov: 'Göğüs kıbleye', ayak: ['ara', 'LR', 'Dört parmak aralık'] };
const OTURMA = { goz: 'Kucağınıza', gov: 'Göğüs kıbleye', el: ['par', 'LR', 'Uylukların üzerinde'], e: { ayak: ['parmak', 'R', 'Parmaklar kıbleye'] }, k: { ayak: ['ayak', 'LR', 'İki ayak sağ yanda'] } };
const YON = {
  niyet: { ...AYAKTA, el: ['par', 'LR', 'Yanda serbest'] }, tekbir: { ...AYAKTA, el: ['avuc', 'LR', 'Avuç içi kıbleye'] }, kiyam: { ...AYAKTA, el: ['par', 'R', 'Sağ el üstte'] }, kavme: { ...AYAKTA, el: ['par', 'LR', 'Yanda serbest'] },
  ruku: { goz: 'Ayakların üzerine', ayak: AYAKTA.ayak, e: { el: ['par', 'LR', 'Dizleri kavrar'] }, k: { el: ['par', 'LR', 'Dizlerin üzerinde'] } },
  secde: { goz: 'Burnun iki yanına', el: ['par', 'LR', 'Parmaklar bitişik'] },
  celse: OTURMA, kade: OTURMA, sehadet: { ...OTURMA, el: ['isa', 'R', 'Şehadet parmağı kalkar'] }, selam_sag: { ...OTURMA, goz: 'Omuz başına', gov: 'Göğüs kıblede kalır' }
};
YON.kalkis = YON.kiyam; YON.secde2 = YON.secde; YON.selam_sol = YON.selam_sag;
export const isaret = (i, c) => { const y = YON[ADIMLAR[i].id]; return { ...y, ...y[c] }; };
ADIMLAR.find(a => a.id === 'sehadet').ses = 'Kelime-i şehadeti okurken sağ elin şehadet parmağını kaldırıp indirin.'; // cihaz sesi Arapça okumaz
