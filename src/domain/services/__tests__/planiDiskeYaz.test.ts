/**
 * İçe aktarma/eşitleme yazımı GERÇEK depolama kuyruğuyla: plan toplandıktan sonra
 * cihazda değişen kayıt (bildirimden "Kıldım", geri alma) yazımda kaybolmamalıdır.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { KategoriSecimleri, KategoriStratejisi, YedekPayload } from '../../../core/types';
import { Depolama } from '../../../data/local/Depolama';
import { birlestirmePlaniOlustur } from '../YedekBirlestirmeServisi';
import { planiDiskeYaz } from '../YedeklemeServisi';

jest.mock('expo-file-system/legacy', () => ({}));
jest.mock('expo-sharing', () => ({}));
jest.mock('expo-crypto', () => ({}));
jest.mock('../KazaDefteriServisi', () => ({ defteriHesapla: jest.fn() }));
jest.mock('../../../data/local/LocalKazaServisi', () => ({ hareketleriEkle: jest.fn(async () => undefined) }));

const GUN = `${DEPOLAMA_ANAHTARLARI.NAMAZ_GUN_ONEK}2026-06-14`;
const KILINAN = `${DEPOLAMA_ANAHTARLARI.MUHAFIZ_AYARLARI}_kilinan_2026-06-14`;

const yuk = (kismi: Partial<YedekPayload>): YedekPayload => ({
  namazGunleri: {},
  kilinanVakitler: {},
  seri: null,
  rozetler: [],
  seviye: null,
  bonusPuan: 0,
  istatistik: { toplamKilinan: 0, mukemmelGun: 0, toparlanma: 0 },
  kaza: null,
  kazaTempo: {},
  ayarlar: {},
  ...kismi,
});
const secimler = (s: KategoriStratejisi): KategoriSecimleri => ({ namaz: s, puan: s, kaza: s, ayarlar: s });

describe('planiDiskeYaz — yazma anında birleştirme', () => {
  beforeEach(() => AsyncStorage.clear());

  const gelen = yuk({
    namazGunleri: { '2026-06-14': { Sabah: true } },
    kilinanVakitler: { '2026-06-14': ['imsak'] },
    seri: { mevcutSeri: 1, enUzunSeri: 9 },
    bonusPuan: 20,
    kazaTempo: { '2026-06-14': 1 },
  });

  it('akilli: plan toplandıktan sonra işaretlenen vakit, artan bonus ve tempo korunur', async () => {
    const plan = birlestirmePlaniOlustur(yuk({}), gelen, secimler('akilli'));
    await Depolama.yaz(GUN, { 'Öğle': true });
    await Depolama.yaz(KILINAN, ['ogle']);
    await Depolama.yaz(DEPOLAMA_ANAHTARLARI.BONUS_PUAN, 50);
    await Depolama.yaz(DEPOLAMA_ANAHTARLARI.SERI_DURUMU, { mevcutSeri: 4, enUzunSeri: 4 });
    await Depolama.yaz(DEPOLAMA_ANAHTARLARI.KAZA_TEMPO_GECMIS, { '2026-06-14': 3 });

    await planiDiskeYaz(plan, { gelen, secimler: secimler('akilli') });

    expect(await Depolama.oku(GUN)).toEqual({ 'Öğle': true, Sabah: true });
    expect(await Depolama.oku(KILINAN)).toEqual(['ogle', 'imsak']);
    expect(await Depolama.oku(DEPOLAMA_ANAHTARLARI.BONUS_PUAN)).toBe(50);
    expect(await Depolama.oku(DEPOLAMA_ANAHTARLARI.SERI_DURUMU)).toEqual({ mevcutSeri: 4, enUzunSeri: 9 });
    expect(await Depolama.oku(DEPOLAMA_ANAHTARLARI.KAZA_TEMPO_GECMIS)).toEqual({ '2026-06-14': 3 });
  });

  it('akilli: plan toplandıktan sonra geri alınan işaret dirilmez', async () => {
    const mevcut = yuk({ namazGunleri: { '2026-06-14': { 'Öğle': true } } });
    const plan = birlestirmePlaniOlustur(mevcut, gelen, secimler('akilli'));
    await Depolama.yaz(GUN, { 'Öğle': false });

    await planiDiskeYaz(plan, { gelen, secimler: secimler('akilli') });

    expect(await Depolama.oku(GUN)).toEqual({ 'Öğle': false, Sabah: true });
  });

  it('eksikleriEkle: arada oluşan gün kaydı ezilmez', async () => {
    const plan = birlestirmePlaniOlustur(yuk({}), gelen, secimler('eksikleriEkle'));
    await Depolama.yaz(GUN, { 'Öğle': true });
    await planiDiskeYaz(plan, { gelen, secimler: secimler('eksikleriEkle') });
    expect(await Depolama.oku(GUN)).toEqual({ 'Öğle': true });
  });

  it('uzerineYaz: kullanıcının seçimi gereği gelen kayıt yazılır', async () => {
    const plan = birlestirmePlaniOlustur(yuk({}), gelen, secimler('uzerineYaz'));
    await Depolama.yaz(GUN, { 'Öğle': true });
    await planiDiskeYaz(plan, { gelen, secimler: secimler('uzerineYaz') });
    expect(await Depolama.oku(GUN)).toEqual({ Sabah: true });
  });

  it('birleşim cihazdakiyle aynıysa gün plana girmez', () => {
    const mevcut = yuk({ namazGunleri: { '2026-06-14': { Sabah: true } }, kilinanVakitler: { '2026-06-14': ['imsak'] } });
    const plan = birlestirmePlaniOlustur(mevcut, gelen, secimler('akilli'));
    expect(plan).not.toHaveProperty([GUN]);
    expect(plan).not.toHaveProperty([KILINAN]);
  });
});
