/**
 * Nobetci: "ozellik turu" ekran goruntusu tohumu (scripts/ozellik-tohum-verisi.js).
 *
 * Betik TS'yi yukleyemedigi icin anahtar adlarini ve ayar sekillerini ELLE
 * yazar. Ayrisirsa zarar SESSIZDIR: uygulama bozuk/eksik kaydi varsayilana
 * dusurur (nafile kapali, yatis kapali...) ve ekran goruntuleri bos ekran
 * gosterir — hat yine "basarili" der. Bu test her degerin uygulamanin KENDI
 * okuma yolundan DEGISMEDEN gectigini dogrular.
 */
import * as fs from 'fs';
import * as path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { camideyimAyarlariniNormalize } from '../../cami/camideyimAyarlari';
import { orucAyarlariniNormalize } from '../../oruc/orucAyarlari';
import { DEPOLAMA_ANAHTARLARI, NamazAdi } from '../../constants/UygulamaSabitleri';
import { aliskanligiBul } from '../../koc/aliskanlik';
import { rekatAyarlariniNormalize } from '../../rekat/rekatAyarlari';
import { gunVakitleriniHesapla } from '../../nafile/gunVakitleri';
import { bugunuAl } from '../../utils/TarihYardimcisi';
import { LocalNafileServisi } from '../../../data/local/LocalNafileServisi';
import { LocalYatisHatirlatmaServisi } from '../../../data/local/LocalYatisHatirlatmaServisi';
import { LocalCamiyeGitServisi } from '../../../data/local/LocalCamiyeGitServisi';
import { LocalCumaHatirlatmaServisi } from '../../../data/local/LocalCumaHatirlatmaServisi';
import { LocalSadeGorunumServisi } from '../../../data/local/LocalSadeGorunumServisi';
import { LocalKazaOneriServisi } from '../../../data/local/LocalKazaOneriServisi';
import {
    matrisGecerliMi,
    muhafizMatrisiniCoz,
    vakitUyariPlaniOlustur,
    type MatrisKaynagi,
} from '../../muhafiz/motorAdaptoru';
import { MUHAFIZ_VAKITLERI, type MuhafizMatrisi } from '../../muhafiz/matrisTipleri';
import { muhafizTeslimPlaniOlustur, muhafizVakitleriniHesapla, vakitTeslimAdaylari } from '../../muhafiz/muhafizTeslimPlani';
import { yoklamaBul } from '../../koc/yoklama';

import { muhafizDurumunuOku } from '../../../data/local/LocalMuhafizOkuyucu';
import { hafizayiCoz } from '../../koc/oneriHafizasi';
import { kocOnerisiSec, kutuOnerilirMi, type KocOneriGirdisi } from '../../koc/oneriler';
import type { VakitAdi } from '..';
import { tarihiISOFormatinaCevir } from '../../utils/TarihYardimcisi';

const { ozellikTohumVerisi, VARYANTLAR, KOC_VARYANTLARI, kocGunu, kocYoklamaAni } = require('../../../../scripts/ozellik-tohum-verisi');
const { tohumVerisi } = require('../../../../scripts/magaza-tohum-verisi');

const yaz = async (depo: Record<string, string>) => {
    await AsyncStorage.clear();
    await AsyncStorage.multiSet(Object.entries(depo));
};

describe('ozellik turu tohumu', () => {
    it('magaza tohumunu DEGISTIRMEZ (magaza kareleri birebir ayni kalir)', () => {
        const once = tohumVerisi();
        ozellikTohumVerisi({ varyant: 'butce', tema: 'koyu' });
        const sonra = tohumVerisi();
        // Zaman damgali alanlar disinda ayni anahtar kumesi.
        expect(Object.keys(sonra).sort()).toEqual(Object.keys(once).sort());
        expect(sonra.muhafiz_ayarlari).toBe(once.muhafiz_ayarlari);
    });

    it('anahtar adlari uygulamanin depolama anahtarlariyla ayni', () => {
        const depo = ozellikTohumVerisi({ varyant: 'sade' });
        for (const anahtar of [
            DEPOLAMA_ANAHTARLARI.NAFILE_AYARLARI,
            DEPOLAMA_ANAHTARLARI.YATIS_HATIRLATMA_AYARLARI,
            DEPOLAMA_ANAHTARLARI.CAMIYE_GIT_AYARLARI,
            DEPOLAMA_ANAHTARLARI.CUMA_HATIRLATMA_AYARLARI,
            DEPOLAMA_ANAHTARLARI.KAZA_ONERI_AYARLARI,
            DEPOLAMA_ANAHTARLARI.SADE_GORUNUM_AYARLARI,
            DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI,
            DEPOLAMA_ANAHTARLARI.KAZA_DURUMU,
        ]) {
            expect(depo[anahtar]).toBeDefined();
        }
    });

    // `sahur`, `sehir` ve `koc*` öbür hatırlatmaları bilerek kapatır (panelde yalnız kendi bildirimi kalsın).
    it.each((VARYANTLAR as string[]).filter((v) => v !== 'sahur' && v !== 'sehir' && !KOC_VARYANTLARI.includes(v)))('%s: her ayar okuma yolundan DEGISMEDEN ve ACIK gecer', async (varyant) => {
        const depo = ozellikTohumVerisi({ varyant });
        await yaz(depo);
        const ham = (anahtar: string) => JSON.parse(depo[anahtar]);

        const nafile = await LocalNafileServisi.getAyarlar();
        expect(nafile).toEqual(ham(DEPOLAMA_ANAHTARLARI.NAFILE_AYARLARI));
        expect(nafile.gostergeAktif).toBe(true);

        const yatis = await LocalYatisHatirlatmaServisi.getAyarlar();
        expect(yatis).toEqual(ham(DEPOLAMA_ANAHTARLARI.YATIS_HATIRLATMA_AYARLARI));
        expect(yatis.aktif).toBe(true);

        const camiyeGit = await LocalCamiyeGitServisi.getAyarlar();
        expect(camiyeGit).toEqual(ham(DEPOLAMA_ANAHTARLARI.CAMIYE_GIT_AYARLARI));
        expect(camiyeGit.aktif).toBe(true);

        const cuma = await LocalCumaHatirlatmaServisi.getAyarlar();
        expect(cuma).toEqual(ham(DEPOLAMA_ANAHTARLARI.CUMA_HATIRLATMA_AYARLARI));
        expect(cuma.aktif).toBe(true);

        expect(await LocalKazaOneriServisi.ayarlariGetir()).toEqual({
            farzSonrasiOner: !['kildim', 'ikindi', 'bildirim', 'dunya', 'jakim', 'baku', 'duneksik', 'yatsieksik', 'rekat'].includes(varyant),
        });
        expect((await LocalSadeGorunumServisi.getAyarlar()).aktif).toBe(varyant === 'sade');
    });

    it('ses varyanti: sabah sesinin adi kare dilinde (her dilde ayri ad; bilinmeyen dil Turkce)', () => {
        const { SABAH_SESI_ADLARI, sabahSesiAdi } = require('../../../../scripts/ozellik-tohum-verisi');
        const { DILLER } = require('../../dil/diller');
        expect(Object.keys(SABAH_SESI_ADLARI).sort()).toEqual(DILLER.map((d: { kod: string }) => d.kod).sort());
        for (const d of DILLER as { kod: string }[]) {
            if (d.kod !== 'tr') expect([d.kod, SABAH_SESI_ADLARI[d.kod]]).not.toEqual([d.kod, SABAH_SESI_ADLARI.tr]);
        }
        expect(sabahSesiAdi('ko')).toBe('새벽 아잔');
        expect(sabahSesiAdi('xx')).toBe('Sabah ezanı');
    });

    it('ses varyanti: vakit bildirimi acik + sabah sesi uygulamanin okuma yolundan DEGISMEDEN gecer', async () => {
        const { LocalVakitBildirimServisi } = require('../../../data/local/LocalVakitBildirimServisi');
        const depo = ozellikTohumVerisi({ varyant: 'ses' });
        await yaz(depo);
        expect(depo[DEPOLAMA_ANAHTARLARI.VAKIT_BILDIRIM_SESLERI]).toBeDefined();
        expect(await LocalVakitBildirimServisi.getAyarlar()).toEqual(
            JSON.parse(depo[DEPOLAMA_ANAHTARLARI.VAKIT_BILDIRIM_AYARLARI])
        );
        expect(await LocalVakitBildirimServisi.getSesler()).toEqual(
            JSON.parse(depo[DEPOLAMA_ANAHTARLARI.VAKIT_BILDIRIM_SESLERI])
        );
    });

    it.each(['dunya', 'jakim'])('%s varyanti: dünya şehri ve hesap ayarı uygulamanın okuma yolundan geçer', async (varyant) => {
        const { localKonumAyarlariniGetir } = require('../../../data/local/LocalKonumServisi');
        const { HesapAyariServisi } = require('../../../domain/services/HesapAyariServisi');
        const { kayitliUlkeKodu } = require('../../konum/ulkeTespiti');
        const { bolgeOnerisi } = require('../../vakit/ulkeProfilleri');
        const depo = ozellikTohumVerisi({ varyant });
        await yaz(depo);
        const konum = (await localKonumAyarlariniGetir()).veri;
        expect(konum).toMatchObject(JSON.parse(depo[DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI]));
        expect(kayitliUlkeKodu(konum)).toBe('MY');
        const ayar = await HesapAyariServisi.yukle(true);
        if (varyant === 'dunya') {
            expect(depo[DEPOLAMA_ANAHTARLARI.HESAP_AYARI]).toBeUndefined();
            // Kart açılır: Diyanet'ten JAKIM'e öneri.
            expect(bolgeOnerisi('MY', ayar)).toMatchObject({ profil: 'jakim' });
        } else {
            expect(ayar).toEqual(JSON.parse(depo[DEPOLAMA_ANAHTARLARI.HESAP_AYARI]));
            expect(bolgeOnerisi('MY', ayar)).toBeNull();
        }
    });

    it('baku varyanti: Azerbaycan konumu okunur, hesap ayarı yok → kart iki takvimi eşit sorar', async () => {
        const { localKonumAyarlariniGetir } = require('../../../data/local/LocalKonumServisi');
        const { HesapAyariServisi } = require('../../../domain/services/HesapAyariServisi');
        const { kayitliUlkeKodu } = require('../../konum/ulkeTespiti');
        const { bolgeOnerisi } = require('../../vakit/ulkeProfilleri');
        const depo = ozellikTohumVerisi({ varyant: 'baku' });
        await yaz(depo);
        const konum = (await localKonumAyarlariniGetir()).veri;
        expect(konum).toMatchObject(JSON.parse(depo[DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI]));
        expect(kayitliUlkeKodu(konum)).toBe('AZ');
        expect(depo[DEPOLAMA_ANAHTARLARI.HESAP_AYARI]).toBeUndefined();
        expect(bolgeOnerisi('AZ', await HesapAyariServisi.yukle(true))).toMatchObject({ profil: 'mwl', alternatif: 'qmi' });
    });

    it('esitleme varyanti: durum ve tercihler uygulamanin normalize yolundan DEGISMEDEN gecer', () => {
        const { esitlemeDurumunuNormalizeEt } = require('../../esitleme/esitlemeTipleri');
        const { esitlemeTercihleriniNormalizeEt } = require('../../esitleme/esitlemePolitikasi');
        const depo = ozellikTohumVerisi({ varyant: 'esitleme' });
        const durum = JSON.parse(depo[DEPOLAMA_ANAHTARLARI.ESITLEME_DURUMU]);
        const tercih = JSON.parse(depo[DEPOLAMA_ANAHTARLARI.ESITLEME_TERCIHLERI]);
        expect(esitlemeDurumunuNormalizeEt(durum)).toEqual(durum);
        expect(esitlemeTercihleriniNormalizeEt(tercih)).toEqual(tercih);
    });

    it('cami varyanti: iPhone cami bildirimi anahtarlari uygulamanin kiyle ayni, hariç yer okunur', async () => {
        const depo = ozellikTohumVerisi({ varyant: 'cami' });
        expect(JSON.parse(depo[DEPOLAMA_ANAHTARLARI.IOS_CAMI_BILDIRIMI])).toEqual({ aktif: true });
        expect(JSON.parse(depo[DEPOLAMA_ANAHTARLARI.IOS_CAMI_YERLERI])).toEqual({ 'osm:n1': { durum: 'haric', ad: 'Sitenin mescidi' } });
    });

    it('tema tercihi acikca yazilir', () => {
        expect(JSON.parse(ozellikTohumVerisi({ tema: 'koyu' }).tema_tercihleri).mod).toBe('koyu');
        expect(JSON.parse(ozellikTohumVerisi().tema_tercihleri).mod).toBe('acik');
        expect(() => ozellikTohumVerisi({ varyant: 'yok' })).toThrow();
    });

    describe('butce varyanti', () => {
        const ayar = JSON.parse(ozellikTohumVerisi({ varyant: 'butce' }).muhafiz_ayarlari);
        const matris = ayar.matris as MuhafizMatrisi;

        it('matris gecerli ve goc gerektirmez (yukleme onu degistirmez)', () => {
            expect(matrisGecerliMi(matris)).toBe(true);
            expect(muhafizMatrisiniCoz({ matris, yogunluk: ayar.yogunluk } as MatrisKaynagi)).toBe(matris);
            expect(ayar.sesliOnayi).toBe(true);
            // Alarm onay modali karesi rizanin YOKLUGUNA baglidir.
            expect(ayar.alarmOnayi).toBeUndefined();
        });

        it('her vakit tam pencerede ~59 uyari uretir (seyreltilmez)', () => {
            for (const vakit of MUHAFIZ_VAKITLERI) {
                const plan = vakitUyariPlaniOlustur(matris[vakit], Number.MAX_SAFE_INTEGER, { pencereUzunluguDk: 90 });
                expect(plan.length).toBeGreaterThanOrEqual(55);
            }
        });
    });
});

describe('ozellik turu tohumu — Camideyim (native SharedPreferences)', () => {
    const { camideyimNativeAyarlari, camideyimTercihXml } = require('../../../../scripts/ozellik-tohum-verisi');

    it('Camideyim ACIK tohumlanir ve uygulamanin normalize yolundan DEGISMEDEN gecer', () => {
        const ham = camideyimNativeAyarlari();
        expect(ham.aktif).toBe(true);
        expect(camideyimAyarlariniNormalize(ham)).toEqual(ham);
    });

    it('XML: CamiDepo dosya/anahtar adlari tutar ve kacislanmis JSON geri cozulur', () => {
        const kok = path.join(__dirname, '../../../..');
        const kt = fs.readFileSync(
            path.join(kok, 'modules/expo-cami-geofence/android/src/main/java/expo/modules/camigeofence/CamiDepo.kt'),
            'utf8'
        );
        expect(kt).toContain('private const val DOSYA = "namazakisi_cami"');
        expect(kt).toContain('private const val AYARLAR = "ayarlar"');
        expect(fs.readFileSync(path.join(kok, 'scripts/android-ozellik-hatti.sh'), 'utf8')).toContain('shared_prefs/namazakisi_cami.xml');
        const xml: string = camideyimTercihXml();
        const m = xml.match(/<string name="ayarlar">([^<]*)<\/string>/);
        expect(m).not.toBeNull();
        const cozulmus = m![1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        expect(JSON.parse(cozulmus)).toEqual(camideyimNativeAyarlari());
    });
});

describe('ozellik turu tohumu — oruç ve sahur', () => {
    it('açık tohumlanır ve uygulamanın normalize yolundan DEĞİŞMEDEN geçer', () => {
        const ham = JSON.parse(ozellikTohumVerisi()[DEPOLAMA_ANAHTARLARI.ORUC_AYARLARI]);
        expect(ham.aktif).toBe(true);
        expect(orucAyarlariniNormalize(ham)).toEqual(ham);
    });
});

describe('ozellik turu tohumu — bildirim', () => {
    afterEach(() => jest.useRealTimers());

    // Seyrelen tekrar (adim basina 15) ya da gecmis pencere turu bildirimsiz birakir, hat yine "basarili" der.
    it.each(['2026-02-11T04:10:00Z', '2026-05-14T09:35:00Z', '2026-11-03T13:50:00Z', '2026-12-26T19:20:00Z'])(
        '%s: sonraki 20 dakikanın her dakikasında hatırlatma var',
        (an) => {
            jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout'] }).setSystemTime(new Date(an));
            const depo = ozellikTohumVerisi({ varyant: 'bildirim' });
            const { lat, lng } = JSON.parse(depo[DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI]).koordinatlar;
            const simdi = new Date();
            const plan = muhafizTeslimPlaniOlustur({
                matris: muhafizMatrisiniCoz(JSON.parse(depo[DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI]) as MatrisKaynagi),
                vakitler: muhafizVakitleriniHesapla({ lat, lng }, simdi),
                simdi,
            });
            const dakikalar = plan.map((p) => (p.zaman.getTime() - simdi.getTime()) / 60000).filter((dk) => dk <= 20);
            expect(dakikalar.length).toBeGreaterThanOrEqual(19);
        }
    );
});

describe('özellik turu tohumu: rekât sayma', () => {
    it('akşam bekliyor, alışılan saat akşamdan 45 dk sonra çıkıyor', () => {
        const depo = ozellikTohumVerisi({ varyant: 'rekat' });
        const ham = JSON.parse(depo[DEPOLAMA_ANAHTARLARI.REKAT_AYARLARI]);
        expect(rekatAyarlariniNormalize(ham)).toEqual(ham);
        expect(JSON.parse(depo[`namaz_gun_${bugunuAl()}`])['Akşam']).toBeUndefined();
        const { lat, lng } = JSON.parse(depo[DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI]).koordinatlar;
        const aksam = aliskanligiBul(JSON.parse(depo[DEPOLAMA_ANAHTARLARI.KILDIM_IZI]), NamazAdi.Aksam, bugunuAl(), (t) => {
            const g = gunVakitleriniHesapla({ lat, lng }, t);
            return { giris: g.aksam.getTime(), cikis: g.yatsi.getTime() };
        });
        expect(Math.abs((aksam?.ortancaDk ?? 0) - 45)).toBeLessThanOrEqual(10);
    });
});

describe('ozellik turu tohumu — koçun önerileri', () => {
    afterEach(() => jest.useRealTimers());

    const sec = async (varyant: string) => {
        const depo = ozellikTohumVerisi({ varyant });
        await yaz(depo);
        const oku = (a: string) => JSON.parse(depo[a] ?? 'null');
        const koordinat = oku(DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI).koordinatlar;
        const kilinanlar = Object.fromEntries(
            Object.keys(depo)
                .filter((k) => k.startsWith('namaz_gun_'))
                .map((k) => [k.slice(10), Object.keys(JSON.parse(depo[k])).map((ad) => ({ Sabah: 'imsak', 'Öğle': 'ogle', 'İkindi': 'ikindi', 'Akşam': 'aksam', 'Yatsı': 'yatsi' })[ad] as VakitAdi)])
        );
        const muhafiz = await muhafizDurumunuOku();
        return (simdi: Date): KocOneriGirdisi => ({
            platform: 'android', koordinat, simdi, kilinanlar, muhafiz,
            alarmVar: true,
            kuslukAcik: false,
            yatisAcik: false,
            kildimIzleri: oku(DEPOLAMA_ANAHTARLARI.KILDIM_IZI),
            hatirlatmaIzleri: oku(DEPOLAMA_ANAHTARLARI.HATIRLATMA_IZI),
            ozelGundeMi: () => false,
            hafiza: hafizayiCoz(oku(DEPOLAMA_ANAHTARLARI.KOC_ONERILERI), simdi.getTime()),
        });
    };

    it.each(['2026-12-28T09:00:00Z', '2027-01-02T20:00:00Z', '2027-01-03T06:00:00Z'])('%s: pazar sabahı her tohum kendi önerisini üretir', async (an) => {
        jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout'] }).setSystemTime(new Date(an));
        const sabahi = (v: string) => {
            const g: Date = kocGunu(v);
            g.setUTCHours(5, 30, 0, 0);
            return g;
        };
        const pazar = sabahi('kocsabah');
        const bulunan: Record<string, string | null> = {};
        for (const v of KOC_VARYANTLARI) bulunan[v] = kocOnerisiSec((await sec(v))(sabahi(v)))?.id ?? null;
        expect(bulunan).toEqual({
            kocsabah: 'sabahAlarmi', kocsesli: 'sesliOkuma', kocerken: 'erkenHatirlatma', kockildim: 'kildimDugmesi', kockusluk: 'kusluk', kockutu: null,
            kocgun: 'gunKisaliyor', kocyatsi: 'erkenYatsi', kocbayram: 'bayramSonrasi', kocyoklama: 'kusluk',
        });
        // Yoklama: bildirimin anı tohumun söylediği andır ve ilk hatırlatmanın yerine geçer.
        const y = (await sec('kocyoklama'))(pazar);
        const ogle = muhafizVakitleriniHesapla(y.koordinat, pazar).find((v) => v.vakit === 'ogle')!;
        const yoklama = yoklamaBul(y.kildimIzleri, ogle, y.koordinat)!;
        expect(Math.abs(yoklama.an - kocYoklamaAni())).toBeLessThan(2 * 60_000);
        expect(vakitTeslimAdaylari(y.muhafiz!.matris, ogle, ogle.giris, undefined, undefined, null, yoklama)[0].alisilan).toBeDefined();
        const bugun = tarihiISOFormatinaCevir(pazar);
        expect(kutuOnerilirMi({ ...(await sec('kockutu'))(pazar), bugun })).toBe(true);
    });
});
