/**
 * Etkin dildeki BÜTÜN bildirim türlerinin gerçek üreticilerden çıkan metni ve kartı.
 * `kartSigma.test.ts` ölçer; `KART_OLCUM_DOSYASI` verilirse telefonda ölçülmek üzere dosyaya yazılır.
 */
import { VAKIT_BILDIRIM_ICERIKLERI, type VakitBildirimTipi } from '../../data/VakitBildirimIcerikleri';
import { aktifDil, bicim, metin } from '../../dil/aktifDil';
import { dakikaKisa } from '../../dil/sure';
import { kartaSigar } from '../../icerik/kartSigma';
import { konumDegisimBildirimMetni } from '../../konum/konumDegisimBildirimi';
import { kocMetni } from '../../koc/oneriMetni';
import { muhafizGovdesiSec } from '../../muhafiz/muhafizGovdesi';
import { NAFILE_ADLARI } from '../../nafile/nafileTipleri';
import { nafileBildirimMetni } from '../../nafile/nafileMetinleri';
import { orucBildirimMetni } from '../../oruc/orucMetinleri';
import { gunSonuBasligi, gunSonuGovdesi, gunSonuIcerigi } from '../../seri/gunSonuPlani';
import type { VakitAdi } from '../../types';
import { cumaBildirimMetni } from '../../utils/cumaYardimcisi';
import { vakitGirdiBasligi } from '../../otomasyon/anahtarKelimeler';
import { basligiOlustur, geceCapasiBasligi, geceCapasiGovdesi, type MuhafizSeviye } from '../../utils/muhafizMetinYardimcisi';
import { yatisIcerigiOlustur } from '../../yatis/yatisPlani';
import { camiyeGitMetniOlustur } from '../camiyeGitPlani';
import {
  geceSorusuKarti,
  gunSonuKarti,
  iftarGirdiKarti,
  camiKarti,
  iosGovdesi,
  kartResmi,
  kocKarti,
  konumKarti,
  sahurBittiKarti,
  sahurTeheccuduKarti,
  uyariKarti,
  vakitGirdiKarti,
  type BildirimKarti,
  type KartUyarisi,
} from '../bildirimKarti';
import { takvimCakismaMetniOlustur } from '../takvimCakismaPlani';

export interface OrnekBildirim {
  ad: string;
  dil: string;
  baslik: string;
  govde: string;
  kart: BildirimKarti;
  /** iPhone'a eklenen resmin adı ve "Kıldım" düğmesinin o dildeki yazısı (`simulator-bildirim-cek.js`). */
  resim: string;
  iosGovde: string;
  kildim: string;
  /** "Kıldım"ın yanındaki ikinci düğme (iPhone cami bildiriminde "Cami değil"). */
  ikinciDugme?: string;
}

const t = (saat: number, dk = 0, gun = 25) => new Date(2026, 11, gun, saat, dk);
const VAKITLER: VakitBildirimTipi[] = ['imsak', 'ogle', 'ikindi', 'aksam', 'yatsi'];
const FARZLAR = {
  imsak: { giris: t(6, 48), cikis: t(8, 20) },
  ogle: { giris: t(12, 55), cikis: t(15, 27) },
  ikindi: { giris: t(15, 27), cikis: t(17, 47) },
  aksam: { giris: t(17, 47), cikis: t(19, 12) },
  yatsi: { giris: t(19, 12), cikis: t(6, 48, 26) },
};

/** Havuzdaki her öğe bir kez: oran kaynağı küçük adımlarla taranır. */
const havuz = (uret: (oran: number) => string): string[] => [...new Set(Array.from({ length: 120 }, (_, i) => uret(i / 120)))];

export function tumBildirimler(): OrnekBildirim[] {
  const dil = aktifDil();
  const cikti: OrnekBildirim[] = [];
  const ekle = (ad: string, baslik: string, govde: string, kart: BildirimKarti) => cikti.push({ ad: `${dil}-${ad}-${cikti.length}`, dil, baslik, govde, kart, resim: kartResmi(kart), iosGovde: iosGovdesi(kart, govde), kildim: metin().bildirim.eylem.kildim });
  const uyari = (ad: string, m: { baslik: string; govde: string }, u: Partial<KartUyarisi> & { tip?: string; tur?: string }) => {
    const vakit = u.vakit ?? 'ikindi';
    const pencere = FARZLAR[vakit as keyof typeof FARZLAR];
    ekle(ad, m.baslik, m.govde, uyariKarti({
      vakit, zaman: t(17, 28), yon: 'cikisaDogru', uyari: { kalanDk: 45, olcuDk: 45 }, ...pencere, ...u,
      baslik: m.baslik, mesaj: m.govde, ...(u.tip && { ozel: { veri: { tip: u.tip, tur: u.tur } } }),
    }));
  };

  for (const vakit of VAKITLER) {
    for (const i of VAKIT_BILDIRIM_ICERIKLERI[vakit].filter((x) => kartaSigar(x.metin, x.kaynak))) {
      ekle(`vakit-girdi-${vakit}`, vakitGirdiBasligi(vakit), i.kaynak ? `${i.metin}\n- ${i.kaynak}` : i.metin, vakitGirdiKarti(vakit, FARZLAR[vakit].giris));
    }
    for (const seviye of [1, 2, 3, 4] as MuhafizSeviye[]) {
      for (const yon of ['cikisaDogru', 'girisindenItibaren'] as const) {
        const dk = yon === 'cikisaDogru' ? 25 : 45;
        for (const govde of havuz((o) => muhafizGovdesiSec(vakit, seviye, yon, () => o, dk))) {
          uyari(`muhafiz-${vakit}-${seviye}-${yon === 'cikisaDogru' ? 'cikis' : 'giris'}`, { baslik: basligiOlustur(vakit, seviye, dk, yon), govde },
            { vakit, yon, uyari: { kalanDk: 25, olcuDk: dk }, zaman: new Date(yon === 'cikisaDogru' ? FARZLAR[vakit].cikis.getTime() - dk * 60000 : FARZLAR[vakit].giris.getTime() + dk * 60000) });
        }
      }
    }
    if (vakit !== 'imsak') {
      const kayit = { vakit, girisMs: FARZLAR[vakit].giris.getTime(), sonAnMs: FARZLAR[vakit].cikis.getTime(), blokBaslangicMs: t(12).getTime(), blokBitisMs: t(17).getTime(), tekBaslik: 'Proje değerlendirme toplantısı' };
      for (const tur of ['once', 'kaplar'] as const) {
        for (const [etkinlikSayisi, baslikGoster] of [[1, false], [1, true], [3, false]] as const) {
          uyari(`takvim-${tur}-${vakit}`, takvimCakismaMetniOlustur({ ...kayit, tur, etkinlikSayisi } as never, { baslikGoster }), { vakit, tip: 'takvim_cakisma' });
        }
      }
    }
    for (const kalan of [15, 30]) {
      uyari(`camiye-${vakit}`, camiyeGitMetniOlustur(vakit as never, kalan, { yurumeDk: 15, hazirlikDk: 15 } as never), { vakit, tip: 'camiye_git' });
    }
  }
  uyari('gece-capasi', { baslik: geceCapasiBasligi('yatsi'), govde: geceCapasiGovdesi(30) }, { vakit: 'yatsi' });
  for (const ilk of [true, false]) {
    uyari('cuma', cumaBildirimMetni(45, ilk, t(12)), { vakit: 'ogle', tip: 'cuma_hatirlatma' });
    uyari('sahur', orucBildirimMetni(45, ilk, t(6)), { vakit: 'imsak', tip: 'oruc_sahur' });
    for (const [tur, son] of [['kusluk', t(12, 45)], ['evvabin', t(19, 12)], ['teheccud', t(6, 48)]] as const) {
      for (const yon of ['girisindenItibaren', 'cikisaDogru'] as const) {
        for (const uyandirma of tur === 'teheccud' ? [true, false] : [false]) {
          uyari(`nafile-${tur}`, nafileBildirimMetni({ tur, son, ilk, yon, kalanDk: 45, uyandirma }), { zaman: t(2), cikis: son, tip: 'nafile', tur });
        }
      }
    }
  }
  for (const kilinan of [['imsak', 'aksam'], ['imsak', 'ogle', 'ikindi', 'aksam'], ['imsak', 'ikindi', 'aksam', 'yatsi'], ['yatsi']] as VakitAdi[][]) {
    for (const oto of [null, { baslangic: '2026-01-01', kayitsizSor: true }]) {
      for (const yatsiHatirlatmasi of [true, false]) {
        const i = yatisIcerigiOlustur('2026-12-25', FARZLAR, kilinan, t(22, 30).getTime(), { yatsiHatirlatmasi, muhasebe: true }, oto);
        if (i) uyari(`yatis-${i.tur}`, i, { vakit: 'yatsi', tip: String(i.data.tip) });
      }
    }
  }
  ekle('gun-sonu', gunSonuBasligi(), gunSonuGovdesi(), gunSonuKarti(gunSonuBasligi(), 25));
  const iki = gunSonuIcerigi('2026-12-24', ['imsak', 'ogle', 'ikindi']);
  ekle('gun-sonu', iki.baslik, iki.govde, gunSonuKarti(iki.baslik, 25));
  ekle('gece-sorusu', metin().bildirim.geceSorusu.baslik, metin().bildirim.yatis.tekSuruyor, geceSorusuKarti());
  for (const [id, vakit] of [['sabahAlarmi', 'imsak'], ['sesliOkuma', 'yatsi'], ['hafifDuzey', 'ogle'], ['erkenHatirlatma', 'ikindi'], ['gunKisaliyor', 'ikindi'], ['erkenYatsi', 'yatsi'], ['bayramSonrasi', 'imsak'], ['kildimDugmesi', 'ogle'], ['kusluk', 'kusluk']] as const) {
    const m = kocMetni(id, vakit === 'kusluk' ? undefined : vakit, { cikis: t(18, 10).getTime() });
    ekle(`koc-${id}`, m.baslik, m.govde, kocKarti({ ...m, vakit, an: t(18, 48).getTime() }));
  }
  const s = metin().sayac;
  ekle('iftar', s.iftar.girdiBaslik, s.iftar.girdiUzun, iftarGirdiKarti(t(17, 47).getTime()));
  ekle('oruc-basladi', s.sahur.girdiBaslik, s.sahur.girdiUzun, sahurBittiKarti(t(6, 48).getTime()));
  const konum = konumDegisimBildirimMetni({ ilce: 'Palandöken', il: 'Erzurum' } as never);
  ekle('konum', konum.baslik, konum.govde, konumKarti('Palandöken, Erzurum'));
  const fark = `${bicim(metin().anlar.erken, { vakit: metin().vakit.adlar.imsak, sure: dakikaKisa(50) })} · 05:58`;
  ekle('konum', konum.baslik, fark, konumKarti('Palandöken, Erzurum', fark));
  ekle('sahur-teheccud', NAFILE_ADLARI.teheccud, metin().anlar.teheccudVar, sahurTeheccuduKarti());
  // iPhone camiye giriş/çıkış (`IosCamiBildirimServisi`): aynı kart ve düğmeler.
  const camiAdi = 'Mihrimah Sultan Camii';
  const camiGovde = metin().cami.sessiz.kildimSorAciklama;
  const camiDegil = metin().cami.yer.camiDegilDugme;
  const camidesiniz = metin().cami.sessiz.camidesinizKisa;
  ekle('ios-cami-giris', camidesiniz, camiGovde, camiKarti(camiAdi, camidesiniz));
  ekle('ios-cami-cikis', metin().cami.kildinizMi.ikindi, camiGovde, camiKarti(camiAdi, metin().cami.kildinizMi.ikindi));
  for (const o of cikti) if (o.ad.includes('-ios-cami-')) o.ikinciDugme = camiDegil;
  const sabahGirdi = bicim(metin().otomasyon.vakitGirdiBasligi, { ad: metin().vakit.adlar.imsak });
  ekle('sahur-sabah', sabahGirdi, metin().anlar.yatmadan, vakitGirdiKarti('imsak', t(6, 48), { baslik: metin().anlar.yatmadan, cumle: sabahGirdi }));
  return cikti;
}
