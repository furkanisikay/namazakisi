/**
 * Ekranların tembel yükleyicileri (tek kayıt yeri).
 *
 * Gezinme bunları `getComponent` ile verir: ekranın kodu ilk açıldığında çalışır, açılışta değil.
 * Buraya düz `import`/`export … from` ekleme: o ekranın bütün bağımlılıkları her açılışa eklenir.
 * Nöbetçi: `tembelEkranlar.test.ts`.
 */
export const ekranYukle = {
  // Kurulum sihirbazi
  KurulumSihirbaziSayfasi: () => (require('./KurulumSihirbaziSayfasi') as typeof import('./KurulumSihirbaziSayfasi')).KurulumSihirbaziSayfasi,

  // Ana sayfalar
  AnaSayfa: () => (require('./AnaSayfa') as typeof import('./AnaSayfa')).AnaSayfa,
  IlerlemeSayfasi: () => (require('./Ilerleme/IlerlemeSayfasi') as typeof import('./Ilerleme/IlerlemeSayfasi')).IlerlemeSayfasi,
  KibleSayfasi: () => (require('./KibleSayfasi/KibleSayfasi') as typeof import('./KibleSayfasi/KibleSayfasi')).KibleSayfasi,
  KazaDefteriSayfasi: () => (require('./KazaDefteriSayfasi') as typeof import('./KazaDefteriSayfasi')).KazaDefteriSayfasi,

  // Ayarlar sayfalari
  AyarlarSayfasi: () => (require('./AyarlarSayfasi') as typeof import('./AyarlarSayfasi')).AyarlarSayfasi,
  KonumAyarlariSayfasi: () => (require('./KonumAyarlariSayfasi') as typeof import('./KonumAyarlariSayfasi')).KonumAyarlariSayfasi,
  GorunumAyarlariSayfasi: () => (require('./GorunumAyarlariSayfasi') as typeof import('./GorunumAyarlariSayfasi')).GorunumAyarlariSayfasi,
  DilAyarlariSayfasi: () => (require('./DilAyarlariSayfasi') as typeof import('./DilAyarlariSayfasi')).DilAyarlariSayfasi,
  HatirlatmalarSayfasi: () => (require('./Hatirlatmalar/HatirlatmalarSayfasi') as typeof import('./Hatirlatmalar/HatirlatmalarSayfasi')).HatirlatmalarSayfasi,
  VakitGirinceSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).VakitGirinceSayfasi,
  CumaHatirlatmaSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).CumaHatirlatmaSayfasi,
  OrucSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).OrucSayfasi,
  CamiyeGitSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).CamiyeGitSayfasi,
  YatisHatirlatmaSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).YatisHatirlatmaSayfasi,
  TakvimCakismaSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).TakvimCakismaSayfasi,
  GunSonuSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).GunSonuSayfasi,
  OzelGunSayfasi: () => (require('./Hatirlatmalar/HatirlatmaAyrintiSayfalari') as typeof import('./Hatirlatmalar/HatirlatmaAyrintiSayfalari')).OzelGunSayfasi,
  NamazVakitleriSayfasi: () => (require('./NamazVakitleriSayfasi') as typeof import('./NamazVakitleriSayfasi')).NamazVakitleriSayfasi,
  SaatVeWidgetSayfasi: () => (require('./SaatVeWidgetSayfasi') as typeof import('./SaatVeWidgetSayfasi')).SaatVeWidgetSayfasi,
  GununAyetiSayfasi: () => (require('./GununAyetiSayfasi') as typeof import('./GununAyetiSayfasi')).GununAyetiSayfasi,
  DuvarDuzenleyiciSayfasi: () => (require('./DuvarDuzenleyiciSayfasi') as typeof import('./DuvarDuzenleyiciSayfasi')).DuvarDuzenleyiciSayfasi,
  AyetPaylasSayfasi: () => (require('./AyetPaylasSayfasi') as typeof import('./AyetPaylasSayfasi')).AyetPaylasSayfasi,
  CumaHutbesiSayfasi: () => (require('./CumaHutbesiSayfasi') as typeof import('./CumaHutbesiSayfasi')).CumaHutbesiSayfasi,
  HutbeMetniSayfasi: () => (require('./HutbeMetniSayfasi') as typeof import('./HutbeMetniSayfasi')).HutbeMetniSayfasi,
  YardimSayfasi: () => (require('./YardimSayfasi') as typeof import('./YardimSayfasi')).YardimSayfasi,
  CamilerimSayfasi: () => (require('./CamilerimSayfasi') as typeof import('./CamilerimSayfasi')).CamilerimSayfasi,
  SeriHedefAyarlariSayfasi: () => (require('./SeriHedefAyarlariSayfasi') as typeof import('./SeriHedefAyarlariSayfasi')).SeriHedefAyarlariSayfasi,
  MuhafizAyarlariSayfasi: () => (require('./MuhafizAyarlariSayfasi') as typeof import('./MuhafizAyarlariSayfasi')).MuhafizAyarlariSayfasi,
  HakkindaSayfasi: () => (require('./HakkindaSayfasi') as typeof import('./HakkindaSayfasi')).HakkindaSayfasi,
  NafileAyarlariSayfasi: () => (require('./NafileAyarlariSayfasi') as typeof import('./NafileAyarlariSayfasi')).NafileAyarlariSayfasi,
  NowBarAyarlariSayfasi: () => (require('./NowBarAyarlariSayfasi') as typeof import('./NowBarAyarlariSayfasi')).NowBarAyarlariSayfasi,
  NamazdaSessizSayfasi: () => (require('./NamazdaSessizSayfasi') as typeof import('./NamazdaSessizSayfasi')).NamazdaSessizSayfasi,
  NamazdaSessizIosSayfasi: () => (require('./NamazdaSessizIosSayfasi') as typeof import('./NamazdaSessizIosSayfasi')).NamazdaSessizIosSayfasi,
  SeferilikAyarlariSayfasi: () => (require('./SeferilikAyarlariSayfasi') as typeof import('./SeferilikAyarlariSayfasi')).SeferilikAyarlariSayfasi,
  HesapYontemiSayfasi: () => (require('./HesapYontemiSayfasi') as typeof import('./HesapYontemiSayfasi')).HesapYontemiSayfasi,
  KildimUygulamalariSayfasi: () => (require('./KildimUygulamalariSayfasi') as typeof import('./KildimUygulamalariSayfasi')).KildimUygulamalariSayfasi,
  OtomasyonRehberiSayfasi: () => (require('./OtomasyonRehberiSayfasi') as typeof import('./OtomasyonRehberiSayfasi')).OtomasyonRehberiSayfasi,
  DebugLogsSayfasi: () => (require('./DebugLogsSayfasi') as typeof import('./DebugLogsSayfasi')).DebugLogsSayfasi,
  TakvimAyarlariSayfasi: () => (require('./TakvimAyarlariSayfasi') as typeof import('./TakvimAyarlariSayfasi')).TakvimAyarlariSayfasi,
  NamazRehberiSayfasi: () => (require('./NamazRehberiSayfasi') as typeof import('./NamazRehberiSayfasi')).NamazRehberiSayfasi,
  RekatAyarlariSayfasi: () => (require('./RekatAyarlariSayfasi') as typeof import('./RekatAyarlariSayfasi')).RekatAyarlariSayfasi,
  RekatAyrintiSayfasi: () => (require('./RekatAyrintiSayfasi') as typeof import('./RekatAyrintiSayfasi')).RekatAyrintiSayfasi,
  NelerYeniSayfasi: () => (require('./NelerYeniSayfasi') as typeof import('./NelerYeniSayfasi')).NelerYeniSayfasi,
  YedeklemeSayfasi: () => (require('./Yedekleme/YedeklemeSayfasi') as typeof import('./Yedekleme/YedeklemeSayfasi')).YedeklemeSayfasi,
  IceAktarmaSihirbaziSayfasi: () => (require('./Yedekleme/IceAktarmaSihirbazi/IceAktarmaSihirbaziSayfasi') as typeof import('./Yedekleme/IceAktarmaSihirbazi/IceAktarmaSihirbaziSayfasi')).IceAktarmaSihirbaziSayfasi,
  EsitlemeSayfasi: () => (require('./Yedekleme/EsitlemeSayfasi') as typeof import('./Yedekleme/EsitlemeSayfasi')).EsitlemeSayfasi,
  TaniGeriBildirimSayfasi: () => (require('./TaniGeriBildirimSayfasi') as typeof import('./TaniGeriBildirimSayfasi')).TaniGeriBildirimSayfasi,
  SaatAyarlariSayfasi: () => (require('./SaatAyarlariSayfasi') as typeof import('./SaatAyarlariSayfasi')).SaatAyarlariSayfasi,
  TelevizyonSayfasi: () => (require('./TelevizyonSayfasi') as typeof import('./TelevizyonSayfasi')).TelevizyonSayfasi,
  CihazlarimSayfasi: () => (require('./CihazlarimSayfasi') as typeof import('./CihazlarimSayfasi')).CihazlarimSayfasi,
  CihazEkleSayfasi: () => (require('./CihazEkleSayfasi') as typeof import('./CihazEkleSayfasi')).CihazEkleSayfasi,
  KazaGecmisiSayfasi: () => (require('./Kaza/KazaGecmisiSayfasi') as typeof import('./Kaza/KazaGecmisiSayfasi')).KazaGecmisiSayfasi,
  KazaOtomatikAyarSayfasi: () => (require('./Kaza/KazaOtomatikAyarSayfasi') as typeof import('./Kaza/KazaOtomatikAyarSayfasi')).KazaOtomatikAyarSayfasi,
  KazaTemizlikSayfasi: () => (require('./Kaza/KazaTemizlikSayfasi') as typeof import('./Kaza/KazaTemizlikSayfasi')).KazaTemizlikSayfasi,
  KazaYenidenHesaplaSayfasi: () => (require('./Kaza/KazaYenidenHesaplaSayfasi') as typeof import('./Kaza/KazaYenidenHesaplaSayfasi')).KazaYenidenHesaplaSayfasi,
};
