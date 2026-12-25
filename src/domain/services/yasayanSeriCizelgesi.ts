/**
 * YAŞAYAN SERİ ÇİZELGESİ — serinin önümüzdeki günlerdeki hâli. Widget, uygulama simgesi ve
 * koruma/buz bildirimleri aynı çizelgeden beslenir; native taraf yalnız çizer, karar vermez.
 *
 * Her an için motor DİSKTEKİ durumdan yeniden koşturulur (`seriyiGunceleGetir`); ileri günlerin
 * kaydı boştur, yani çizelge "kişi hiç dokunmazsa ne olur"u anlatır. Kayıt değişince yeniden yazılır.
 */
import { NamazAdi } from '../../core/constants/UygulamaSabitleri';
import { bicim, metin, sayili } from '../../core/dil/aktifDil';
import { gunVakitleriniHesapla, koordinatGecerliMi, type NafileKoordinat } from '../../core/nafile/gunVakitleri';
import { gunKapanisAni } from '../../core/seri/gunKapanisi';
import type { GunlukNamazlar, VakitAdi } from '../../core/types';
import type { OzelGunAyarlari, SeriAyarlari, SeriDurumu } from '../../core/types/SeriTipleri';
import { gunEkle, ISOTarihiDateNesnesiNeCevir } from '../../core/utils/TarihYardimcisi';
import {
  gunTamMi,
  islenmemisGunleriBul,
  oncekiGunuAl,
  ozelGunAktifMi,
  seriOzetiniOlustur,
  seriyiGunceleGetir,
} from './SeriHesaplayiciServisi';

export type SeriHali = 'canli' | 'aksam' | 'korundu' | 'buzlu' | 'cozuluyor';

export interface SeriGirisi {
  /** Bu hâlin başladığı an (epoch ms). */
  an: number;
  hal: SeriHali;
  /** Büyük sayı; buzlu ve çözülürken donan eski seri. */
  sayi: number;
  /** O gün işaretli vakit sayısı (0-5). */
  kilinan: number;
  satir: string;
  altSatir?: string;
}

export interface SeriBildirimi {
  kimlik: string;
  an: Date;
  baslik: string;
  govde: string;
}

export const SERI_KORUMA_ID_ONEKI = 'seri_koruma_';
/** Kapanış öğle girişidir; bildirim öğle hatırlatmasına karışmasın. */
const BILDIRIM_GECIKMESI_DK = 20;
/** Kaç gün ileri: en çok 2 koruma + buz tutma + pay. */
export const YASAYAN_SERI_GUN_SAYISI = 5;

export interface CizelgeGirdisi {
  simdi: Date;
  /** `simdi`nin namaz günü. */
  bugun: string;
  koordinat: NafileKoordinat | null;
  durum: SeriDurumu | null;
  ayarlar: SeriAyarlari;
  ozelGun: OzelGunAyarlari;
  /** Son işlenen günden bugüne kadarki kayıtlar. */
  kayitlar: Readonly<Record<string, GunlukNamazlar>>;
}

const VAKIT_NAMAZI: Readonly<Partial<Record<VakitAdi, NamazAdi>>> = { aksam: NamazAdi.Aksam, yatsi: NamazAdi.Yatsi };

const kayit = (g: CizelgeGirdisi, gun: string): GunlukNamazlar => g.kayitlar[gun] ?? { tarih: gun, namazlar: [] };

/** `gun` sürerken serinin görünen özeti; `dunKapandi` = önceki günün işaretleme süresi doldu mu. */
const ozetle = (g: CizelgeGirdisi, gun: string, dunKapandi: boolean) => {
  const { seriDurumu } = seriyiGunceleGetir(
    g.durum,
    islenmemisGunleriBul(g.durum, gun, g.ozelGun).map((x) => kayit(g, x)),
    kayit(g, gun),
    gun,
    g.ayarlar,
    g.ozelGun,
    dunKapandi
  );
  const { mevcutSeri, toparlanmaDurumu } = seriOzetiniOlustur(seriDurumu, g.ayarlar);
  return {
    sayi: toparlanmaDurumu?.oncekiSeri ?? mevcutSeri,
    buz: !toparlanmaDurumu ? null : toparlanmaDurumu.tamamlananGun > 0 ? ('cozuluyor' as const) : ('buzlu' as const),
    korunan: seriDurumu.sonKorunanGun ?? null,
    koruma: seriDurumu.korumaSayisi ?? 0,
  };
};

const girisOlustur = (
  g: CizelgeGirdisi,
  an: Date,
  gun: string,
  dunKapandi: boolean,
  vakit: 'aksam' | 'yatsi' | null
): SeriGirisi => {
  const { namazlar } = kayit(g, gun);
  const ozet = ozetle(g, gun, dunKapandi);
  const ortak = { an: an.getTime(), sayi: ozet.sayi, kilinan: namazlar.filter((n) => n.tamamlandi && !n.gec).length };
  const m = metin().yasayanSeri;
  if (ozet.buz) return { ...ortak, hal: ozet.buz, satir: m[ozet.buz] };

  const satir = sayili(metin().anaEkran.genis.seriEtiketi, ozet.sayi);
  if (gunTamMi(kayit(g, gun), g.ayarlar.tamGunEsigi) || ozelGunAktifMi(gun, g.ozelGun)) {
    return { ...ortak, hal: 'canli', satir };
  }
  if (vakit) {
    const kilindi = namazlar.some((n) => n.namazAdi === VAKIT_NAMAZI[vakit] && n.tamamlandi);
    return { ...ortak, hal: 'aksam', satir: kilindi ? satir : bicim(m.bekliyor, { vakit: metin().vakit.adlar[vakit] }) };
  }
  if (ozet.korunan === oncekiGunuAl(gun)) {
    return { ...ortak, hal: 'korundu', satir: m.korundu, altSatir: bicim(m.kalanKoruma, { n: ozet.koruma }) };
  }
  return { ...ortak, hal: 'canli', satir };
};

/** `gun`ün başlangıcından (imsak) itibaren hâlin değişebileceği anlar. */
const gununAnlari = (g: CizelgeGirdisi, gun: string) => {
  const kapanis = gunKapanisAni(oncekiGunuAl(gun), g.koordinat);
  if (koordinatGecerliMi(g.koordinat)) {
    const { imsak, aksam, yatsi } = gunVakitleriniHesapla(g.koordinat, gun);
    return { imsak, kapanis, aksam, yatsi };
  }
  const imsak = ISOTarihiDateNesnesiNeCevir(gun);
  imsak.setHours(5, 0, 0, 0);
  return { imsak, kapanis, aksam: null, yatsi: null };
};

export const seriCizelgesiOlustur = (g: CizelgeGirdisi): SeriGirisi[] => {
  const girisler: SeriGirisi[] = [];
  for (let i = 0; i < YASAYAN_SERI_GUN_SAYISI; i++) {
    const gun = gunEkle(g.bugun, i);
    const { imsak, kapanis, aksam, yatsi } = gununAnlari(g, gun);
    girisler.push(girisOlustur(g, imsak, gun, false, null), girisOlustur(g, kapanis, gun, true, null));
    if (aksam) girisler.push(girisOlustur(g, aksam, gun, true, 'aksam'));
    if (yatsi) girisler.push(girisOlustur(g, yatsi, gun, true, 'yatsi'));
  }
  const simdiki = girisler.filter((x) => x.an <= g.simdi.getTime()).length - 1;
  return girisler
    .slice(Math.max(0, simdiki))
    .filter((x, i, d) => i === 0 || JSON.stringify({ ...x, an: 0 }) !== JSON.stringify({ ...d[i - 1], an: 0 }));
};

/**
 * Kapanan güne koruma harcandıysa ya da seri buz tuttuysa o gün tek bildirim. Buz tuttuktan sonra
 * (yarım kalan çözülme dahil) bu konuda bir daha yazılmaz; özel günde susulur.
 */
export const seriBildirimleriOlustur = (g: CizelgeGirdisi): SeriBildirimi[] => {
  const sonuc: SeriBildirimi[] = [];
  const m = metin().yasayanSeri;
  for (let i = 0; i < YASAYAN_SERI_GUN_SAYISI; i++) {
    const gun = gunEkle(g.bugun, i);
    const kapanan = oncekiGunuAl(gun);
    const an = new Date(gunKapanisAni(kapanan, g.koordinat).getTime() + BILDIRIM_GECIKMESI_DK * 60_000);
    if (an <= g.simdi || ozelGunAktifMi(gun, g.ozelGun)) continue;
    const sonra = ozetle(g, gun, true);
    const kimlik = `${SERI_KORUMA_ID_ONEKI}${kapanan}`;
    if (sonra.korunan === kapanan) {
      const seri = sayili(metin().anaEkran.genis.seriErisim, sonra.sayi);
      const kalan = sonra.koruma > 0 ? bicim(m.kalanKoruma, { n: sonra.koruma }) : metin().seri.toparlanma.bugun;
      sonuc.push({ kimlik, an, baslik: bicim(m.duruyor, { seri }), govde: `${m.korunduGovde} ${kalan}` });
    } else if (sonra.buz === 'buzlu' && !ozetle(g, gun, false).buz) {
      sonuc.push({ kimlik, an, baslik: m.buzBaslik, govde: m.buzGovde });
      break;
    }
  }
  return sonuc;
};
