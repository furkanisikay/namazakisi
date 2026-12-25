/**
 * Yaşayan seri: çizelgeyi (`yasayanSeriCizelgesi`) seri widget'ına ve uygulama simgesine yazar,
 * koruma/buz bildirimlerini kurar. `gunSonuHatirlatmalariniGuncelle` her turunun sonunda çağırır;
 * böylece açılış, konum, 15 dk görevi, yedek, ayar ve kayıt değişimi tetikleri ortaktır.
 *
 * Bildirim ayrı anahtar açmaz: "Günü tamamlamadıysam" kapalıysa gelmez. Store'a bağlı değildir.
 */
import * as Notifications from 'expo-notifications';
import { NativeModules, Platform } from 'react-native';
import { siriVeriYazici } from '../../../modules/expo-siri-kisayollari/src';
import { metin } from '../../core/dil/aktifDil';
import { Logger } from '../../core/utils/Logger';
import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import { hamKoordinatOku } from '../../data/local/LocalKoordinatOkuyucu';
import { localGunlerinNamazlariniGetir } from '../../data/local/LocalNamazServisi';
import {
  localOzelGunAyarlariniGetir,
  localSeriAyarlariniGetir,
  localSeriDurumunuGetir,
} from '../../data/local/LocalSeriServisi';
import { bildirimleriTopluIptalEt, tazePlanliBildirimOkuyucu, type PlanliBildirimOkuyucu } from './planliBildirimOkuyucu';
import { islenmemisGunleriBul, namazGunuHesapla } from './SeriHesaplayiciServisi';
import { koordinattanImsakSaglayici } from './SeriSayacHazirlayici';
import {
  SERI_KORUMA_ID_ONEKI,
  seriBildirimleriOlustur,
  seriCizelgesiOlustur,
  type CizelgeGirdisi,
  type SeriBildirimi,
} from './yasayanSeriCizelgesi';

interface SeriYazici {
  seriKaydet?(json: string): void | Promise<void>;
}

const yazici = (): SeriYazici | null => {
  if (Platform.OS === 'ios') return siriVeriYazici() as SeriYazici | null;
  return Platform.OS === 'android' ? ((NativeModules.WidgetVeri as SeriYazici | undefined) ?? null) : null;
};

/** Çizelgenin girdisini ham depodan okur; okunamayan kayıtla karar verilmez (`null`). */
export async function seriCizelgeGirdisiniOku(simdi: Date = new Date()): Promise<CizelgeGirdisi | null> {
  const [durum, ayarlar, ozelGun, koordinat] = await Promise.all([
    localSeriDurumunuGetir(),
    localSeriAyarlariniGetir(),
    localOzelGunAyarlariniGetir(),
    hamKoordinatOku(),
  ]);
  if (!durum.veri || !ayarlar.veri || !ozelGun.veri) return null;
  const bugun = namazGunuHesapla(
    simdi,
    ayarlar.veri.gunBitisSaati,
    koordinat ? koordinattanImsakSaglayici(koordinat) : () => null
  );
  const kayitlar = await localGunlerinNamazlariniGetir([
    ...islenmemisGunleriBul(durum.veri, bugun, ozelGun.veri),
    bugun,
  ]);
  if (!kayitlar.basarili || !kayitlar.veri) return null;
  return {
    simdi,
    bugun,
    koordinat,
    durum: durum.veri,
    ayarlar: ayarlar.veri,
    ozelGun: ozelGun.veri,
    kayitlar: Object.fromEntries(kayitlar.veri.map((k) => [k.tarih, k])),
  };
}

let sonYuk: string | null = null;

async function cizelgeyiYaz(girdi: CizelgeGirdisi): Promise<void> {
  const hedef = yazici();
  if (!hedef?.seriKaydet) return;
  const yuk = JSON.stringify({ surum: 1, ad: metin().seri.sekme.gunlukSeri, girisler: seriCizelgesiOlustur(girdi) });
  if (yuk === sonYuk) return;
  await hedef.seriKaydet(yuk);
  sonYuk = yuk;
}

const bildirimKur = (b: SeriBildirimi): Promise<string> =>
  Notifications.scheduleNotificationAsync({
    identifier: b.kimlik,
    content: { title: b.baslik, body: b.govde, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: b.an },
  });

async function bildirimleriKur(girdi: CizelgeGirdisi, okuyucu: PlanliBildirimOkuyucu): Promise<void> {
  const eskiler = (await okuyucu.oku()).map((b) => b.identifier).filter((k) => k.startsWith(SERI_KORUMA_ID_ONEKI));
  const plan =
    girdi.ayarlar.gunSonuBildirimAktif && (await hatirlatmaKurulabilirMi()) ? seriBildirimleriOlustur(girdi) : [];
  if (eskiler.length > 0) await bildirimleriTopluIptalEt(eskiler, 'YasayanSeri');
  for (const b of plan) await bildirimKur(b);
}

/** Çizelgeyi ve bildirimleri tazeler. ASLA reddetmez. */
export async function yasayanSeriyiGuncelle(
  simdi: Date = new Date(),
  okuyucu: PlanliBildirimOkuyucu = tazePlanliBildirimOkuyucu
): Promise<void> {
  try {
    const girdi = await seriCizelgeGirdisiniOku(simdi);
    if (!girdi) return;
    await cizelgeyiYaz(girdi).catch((e) => Logger.warn('YasayanSeri', 'Çizelge yazılamadı', e));
    await bildirimleriKur(girdi, okuyucu);
  } catch (e) {
    Logger.warn('YasayanSeri', 'Seri çizelgesi güncellenemedi', e);
  }
}

interface SeriWidgetKoprusu {
  widgetSabitlemeDestekleniyorMu?(): Promise<boolean>;
  seriWidgetiniSabitle?(): Promise<boolean>;
}
const widgetKoprusu = (): SeriWidgetKoprusu | undefined =>
  Platform.OS === 'android' ? (NativeModules.WidgetVeri as SeriWidgetKoprusu | undefined) : undefined;

/** Seri widget'ı uygulamadan eklenebilir mi (Android, başlatıcı destekliyorsa)? ASLA reddetmez. */
export const seriWidgetiEklenebilirMi = async (): Promise<boolean> => {
  const k = widgetKoprusu();
  if (!k?.seriWidgetiniSabitle || !k.widgetSabitlemeDestekleniyorMu) return false;
  return k.widgetSabitlemeDestekleniyorMu().catch(() => false);
};

/** Başlatıcının "ana ekrana ekle" penceresini açar. */
export const seriWidgetiniEkle = async (): Promise<void> => {
  await yasayanSeriyiGuncelle();
  await widgetKoprusu()?.seriWidgetiniSabitle?.().catch(() => false);
};

/** Yalnız testler için. */
export const yasayanSeriTestSifirla = (): void => {
  sonYuk = null;
};
