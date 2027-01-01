/**
 * Android TV panosu (issue #286) — telefon ↔ TV paritesi, JS tarafı.
 *
 * TV vakitleri cihazda adhan2 (Kotlin) ile hesaplar; telefonun yolu adhan JS +
 * `CalculationMethod.Turkey()`. İki taraf AYNI fikstürü kabul etmek zorundadır:
 *  - Kotlin: `tv/app/src/test/.../VakitHesabiTest.kt`
 *  - JS (bu dosya): fikstür telefonun GERÇEK servis yolundan yeniden hesaplanır.
 * Fikstür üreticisi: `node scripts/tv/tv-verisi-uret.js`.
 */
import * as fs from 'fs';
import * as path from 'path';
import { NamazVaktiHesaplayiciServisi } from '../NamazVaktiHesaplayiciServisi';
import { TURKIYE_ILLERI_OFFLINE } from '../TurkiyeKonumServisi';
import { mekruhVakitKontrolEt } from '../KazaHesaplayiciServisi';
import { KAZA_SABITLERI } from '../../../core/constants/UygulamaSabitleri';
import { aktifHesapAyariniKur, aktifHesapSifirla } from '../../../core/vakit/aktifHesap';
import { tvHesapOzeti } from '../../../core/vakit/tvHesapOzeti';
import { OZEL_GUNLER, RAMAZAN_ARALIKLARI } from '../../../core/samimiyet/ozelGunler';
import { bayramNamaziGunuMu, bayramNamaziSaati } from '../../../core/ozelGun/bayramNamazi';
import { SURE_ADLARI_TR } from '../../../core/data/sureAdlari';
import { ayetMealiOku, gununAyetiKaydi } from '../../../core/icerik/gununAyeti';
import type { DilKodu } from '../../../core/dil/diller';
import type { HesapAyari } from '../../../core/vakit/hesapProfilleri';

const KOK = path.resolve(__dirname, '../../../..');

interface Pencere {
  tur: string;
  baslangic: number;
  bitis: number;
}
interface Ornek {
  plaka: string;
  il: string;
  lat: number;
  lng: number;
  tarih: string;
  vakitler: Record<'imsak' | 'gunes' | 'ogle' | 'ikindi' | 'aksam' | 'yatsi', number>;
  kerahat: Pencere[];
}
interface Fikstur {
  kerahat: { surukDk: number; istivaDk: number; gurubDk: number };
  ornekler: Ornek[];
}

const fikstur: Fikstur = JSON.parse(
  fs.readFileSync(path.join(KOK, 'tv/app/src/test/resources/vakit-fiksturu.json'), 'utf8'),
);

const yerelTarih = (ms: number): string => {
  const d = new Date(ms);
  const iki = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
};

describe('Android TV panosu — telefonla vakit paritesi', () => {
  it('fikstür telefonun hesap yolundan (NamazVaktiHesaplayiciServisi) birebir çıkar', () => {
    const servis = NamazVaktiHesaplayiciServisi.getInstance();
    expect(fikstur.ornekler.length).toBeGreaterThanOrEqual(30);
    for (const o of fikstur.ornekler) {
      servis.yapilandir({ latitude: o.lat, longitude: o.lng });
      const [y, a, g] = o.tarih.split('-').map(Number);
      const v = servis.getGunlukVakitler(new Date(y, a - 1, g));
      expect(v).not.toBeNull();
      expect({
        imsak: v!.imsak.getTime(),
        gunes: v!.gunes.getTime(),
        ogle: v!.ogle.getTime(),
        ikindi: v!.ikindi.getTime(),
        aksam: v!.aksam.getTime(),
        yatsi: v!.yatsi.getTime(),
      }).toEqual(o.vakitler);
    }
  });

  it('kerahat sabitleri kaza ekranıyla aynı', () => {
    expect(fikstur.kerahat.surukDk).toBe(KAZA_SABITLERI.MEKRUH_TOLERANS_DK);
    expect(fikstur.kerahat.gurubDk).toBe(KAZA_SABITLERI.MEKRUH_TOLERANS_DK);
    expect(fikstur.kerahat.istivaDk).toBe(KAZA_SABITLERI.ISTIVA_TOLERANS_DK);
  });

  describe('kerahat pencereleri mekruhVakitKontrolEt ile aynı sınırda', () => {
    afterEach(() => jest.useRealTimers());

    it('başlangıç ve bitiş dahil, bir dakika dışı hariç', () => {
      let denetlenen = 0;
      for (const o of fikstur.ornekler) {
        for (const p of o.kerahat) {
          // Telefon fonksiyonu "şimdi"nin YEREL gününü hesaplar → yalnız yerel günü
          // fikstür günüyle çakışan pencereler karşılaştırılabilir (TZ'den bağımsız test).
          if (yerelTarih(p.baslangic) !== o.tarih || yerelTarih(p.bitis + 60_000) !== o.tarih) continue;
          const sor = (ms: number) => {
            jest.useFakeTimers({ now: ms });
            return mekruhVakitKontrolEt(o.lat, o.lng).mekruhMu;
          };
          expect(sor(p.baslangic)).toBe(true);
          expect(sor(p.bitis)).toBe(true);
          expect(sor(p.bitis + 60_000)).toBe(false);
          denetlenen++;
        }
      }
      expect(denetlenen).toBeGreaterThan(0);
    });
  });

  describe('Türkiye dışı yöntemler (vakit-fiksturu-dunya.json)', () => {
    const dunya: {
      ornekler: { ad: string; lat: number; lng: number; tarih: string; ayar: HesapAyari; hesap: unknown; vakitler: Ornek['vakitler'] }[];
    } = JSON.parse(fs.readFileSync(path.join(KOK, 'tv/app/src/test/resources/vakit-fiksturu-dunya.json'), 'utf8'));
    afterEach(() => aktifHesapSifirla());

    it('TV özeti telefonun yüke koyduğu özetle aynı', () => {
      expect(dunya.ornekler.length).toBeGreaterThanOrEqual(60);
      for (const o of dunya.ornekler) {
        const [y, a, g] = o.tarih.split('-').map(Number);
        expect(tvHesapOzeti(o.ayar, o.lat, new Date(y, a - 1, g))).toEqual(o.hesap);
      }
    });

    it('vakitler telefonun gerçek servis yolundan (etkin hesap ayarıyla) birebir çıkar', () => {
      const servis = NamazVaktiHesaplayiciServisi.getInstance();
      for (const o of dunya.ornekler) {
        aktifHesapAyariniKur(o.ayar);
        servis.yapilandir({ latitude: o.lat, longitude: o.lng });
        const [y, a, g] = o.tarih.split('-').map(Number);
        const v = servis.getGunlukVakitler(new Date(y, a - 1, g));
        expect({
          imsak: v!.imsak.getTime(),
          gunes: v!.gunes.getTime(),
          ogle: v!.ogle.getTime(),
          ikindi: v!.ikindi.getTime(),
          aksam: v!.aksam.getTime(),
          yatsi: v!.yatsi.getTime(),
        }).toEqual(o.vakitler);
      }
    });

    it('dokunulmamış Diyanet ayarında özet yok (TV Türkiye yolunu kullanır)', () => {
      expect(tvHesapOzeti({ profil: 'diyanet' }, 41, new Date(2026, 9, 24))).toBeNull();
    });
  });

  it('TV il listesi (assets/iller.json) telefonun çevrimdışı listesiyle aynı', () => {
    const tvIller = JSON.parse(
      fs.readFileSync(path.join(KOK, 'tv/app/src/main/assets/iller.json'), 'utf8'),
    );
    expect(tvIller).toEqual(
      TURKIYE_ILLERI_OFFLINE.map((i) => ({ plaka: i.plakaKodu, ad: i.ad, lat: i.lat, lng: i.lng })),
    );
  });

  it('TV ilçe listesi ve ülke hesapları telefonla aynı (tv-verisi-uret.js yeniden koşulmalı)', () => {
    const { ilceMetni, ulkeHesaplari } = require('../../../../scripts/tv/tv-verisi-uret.js');
    expect(fs.readFileSync(path.join(KOK, 'tv/app/src/main/assets/ilceler.txt'), 'utf8')).toBe(ilceMetni());
    expect(JSON.parse(fs.readFileSync(path.join(KOK, 'tv/app/src/main/assets/ulke-hesap.json'), 'utf8'))).toEqual(
      JSON.parse(JSON.stringify(ulkeHesaplari())),
    );
  });

  it('ezan, teşrik, ezber sûreleri ve bilgiler telefonla aynı (tv-verisi-uret.js yeniden koşulmalı)', () => {
    const { okumalar } = require('../../../../scripts/tv/tv-verisi-uret.js');
    expect(JSON.parse(fs.readFileSync(path.join(KOK, 'tv/app/src/main/assets/tv-okuma.json'), 'utf8'))).toEqual(okumalar());
  });

  it('Ramazan, bayram, bayram namazı ve günün ayeti telefonla aynı (tv-verisi-uret.js yeniden koşulmalı)', () => {
    const oku = (yol: string) => JSON.parse(fs.readFileSync(path.join(KOK, yol), 'utf8'));
    expect(oku('tv/app/src/main/assets/tv-tablo.json')).toEqual({
      ramazanlar: RAMAZAN_ARALIKLARI.map((r) => [r.baslangic, r.bitis]),
      bayramlar: OZEL_GUNLER.map((g) => g.tarih).filter(bayramNamaziGunuMu),
      sureler: SURE_ADLARI_TR,
      gunler: Object.fromEntries(OZEL_GUNLER.map((g) => [g.tarih, g.tur])),
    });
    const f: {
      ayetler: { gun: string; dil: DilKodu; ref: string; meal: string }[];
      bayram: { gun: string; lat: number; lng: number; ms: number }[];
    } = oku('tv/app/src/test/resources/tv-ayet-fiksturu.json');
    for (const o of f.ayetler) {
      const k = gununAyetiKaydi(o.gun, o.dil);
      expect({ ref: k.ref, meal: ayetMealiOku(k, o.dil) }).toEqual({ ref: o.ref, meal: o.meal });
    }
    for (const o of f.bayram) expect(bayramNamaziSaati(o, o.gun)?.getTime()).toBe(o.ms);
  });
});
