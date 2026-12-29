/**
 * Koçun önerileri: kararı saf katman verir (`core/koc`), bu servis bildirimi kurar ve hafızayı yazar.
 *
 * Aynı anda en çok BİR öneri bildirimi beklemede durur (`kocKimligi`). Muhafız planı her
 * tazelendiğinde (açılış, 15 dk görevi, konum ve ayar değişimi) yeniden bakılır: alarmı kendi
 * açan, sabahını işaretleyen ya da özel güne giren kişinin bekleyen önerisi kalkar.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { kocKarti } from '../../core/bildirim/bildirimKarti';
import { BILDIRIM_SABITLERI, DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { gosterimEkle, hafizayiCoz, kendiSirasiMi, type KocOneriHafizasi, type KocOneriId } from '../../core/koc/oneriHafizasi';
import { kocMetni } from '../../core/koc/oneriMetni';
import { KOC_KAYIT_GUNU, kocOnerisiSec, kutuOnerilirMi, type KocOneriGirdisi } from '../../core/koc/oneriler';
import { Logger } from '../../core/utils/Logger';
import { tarihiISOFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import { Depolama } from '../../data/local/Depolama';
import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import { geceSessizliginiOku } from '../../data/local/LocalGeceSessizligiOkuyucu';
import { hamKoordinatOku } from '../../data/local/LocalKoordinatOkuyucu';
import { hatirlatmaIzleriniOku, kildimIzleriniOku } from '../../data/local/LocalKildimIziServisi';
import { LocalNafileServisi } from '../../data/local/LocalNafileServisi';
import { kayitDegistiDinleyicisiEkle } from '../../data/local/LocalNamazServisi';
import { LocalYatisHatirlatmaServisi } from '../../data/local/LocalYatisHatirlatmaServisi';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { muhafizDurumunuOku } from '../../data/local/LocalMuhafizOkuyucu';
import { kilinanVakitleriOku } from './GunSonuHatirlaticiServisi';
import { iosGorunusu } from './iosBildirimGorunusu';
import { namazKutusuEklenebilirMi } from './namazKutusu';
import { muhafizPlaniDinleyicisiniAyarla } from './muhafizPlaniGozlemcisi';

/**
 * Kimlik günlüdür: aynı kimlikle haftalar sonra gelen yanıt "işlendi" sanılıp atlanırdı. Kıldım'ı öğreten
 * bildirim öğle vaktinin kimliğini taşır; native Kıldım vakti kimlikten okur ve bildirimi o önekle kaldırır.
 */
export const kocKimligi = ({ id, gun }: { id: KocOneriId; gun: string }): string =>
  id === 'kildimDugmesi' ? `muhafiz_${gun}_vakit_ogle_koc` : `koc_oneri_${gun}`;
export const KOC_ONERI_TIPI = 'koc_oneri';

/** iPhone'da gerçek alarm yalnız AlarmKit'le var; izni reddeden kişiye önerilmez. */
async function gercekAlarmVarMi(): Promise<boolean> {
  if (Platform.OS !== 'ios') return true;
  const { alarmKitDurumu } = require('../../../modules/expo-muhafiz-alarmkit/src') as typeof import('../../../modules/expo-muhafiz-alarmkit/src');
  const durum = await alarmKitDurumu();
  return durum === 'izinli' || durum === 'belirsiz';
}

const guncelle = (fn: (h: KocOneriHafizasi) => KocOneriHafizasi): Promise<unknown> =>
  Depolama.guncelle<KocOneriHafizasi>(DEPOLAMA_ANAHTARLARI.KOC_ONERILERI, (ham) => fn(hafizayiCoz(ham, Date.now())));

const hafizayiOku = async (simdiMs: number): Promise<KocOneriHafizasi> =>
  hafizayiCoz(await Depolama.oku(DEPOLAMA_ANAHTARLARI.KOC_ONERILERI), simdiMs);

async function girdi(simdi: Date, hafiza: KocOneriHafizasi): Promise<KocOneriGirdisi | null> {
  const koordinat = await hamKoordinatOku();
  if (!koordinat || !(await hatirlatmaKurulabilirMi())) return null;
  const nafile = await LocalNafileServisi.getAyarlar();
  return {
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    koordinat,
    simdi,
    muhafiz: await muhafizDurumunuOku(),
    alarmVar: await gercekAlarmVarMi(),
    kuslukAcik: nafile.gosterge.kusluk || nafile.hatirlatmalar.kusluk.aktif,
    yatisAcik: (await LocalYatisHatirlatmaServisi.getAyarlar()).aktif,
    geceSessizligi: await geceSessizliginiOku(),
    kilinanlar: await kilinanVakitleriOku(tarihiISOFormatinaCevir(simdi), KOC_KAYIT_GUNU),
    kildimIzleri: await kildimIzleriniOku(),
    hatirlatmaIzleri: await hatirlatmaIzleriniOku(),
    ozelGundeMi: await ozelGunSuzgeciniOku(),
    hafiza,
  };
}

async function planla(simdi: Date): Promise<void> {
  const hafiza = await hafizayiOku(simdi.getTime());
  const g = await girdi(simdi, hafiza);
  const oneri = g && kocOnerisiSec(g);

  const eski = hafiza.planli;
  if (!oneri) {
    if (!eski) return;
    await Notifications.cancelScheduledNotificationAsync(kocKimligi(eski));
    await guncelle((h) => ({ ...h, planli: undefined }));
    return;
  }
  if (eski?.id === oneri.id && eski.anMs === oneri.an.getTime()) return;
  if (eski && kocKimligi(eski) !== kocKimligi(oneri)) await Notifications.cancelScheduledNotificationAsync(kocKimligi(eski));
  const { baslik, govde } = kocMetni(oneri.id, oneri.vakit, oneri.ek);
  const kart = () => kocKarti({ baslik, govde, vakit: oneri.vakit ?? 'kusluk', an: oneri.vakitAni?.getTime() });
  // Kıldım düğmesini öğreten bildirimin düğmesi gerçektir: vaktin sorusuyla aynı yoldan işaretler.
  const kildim = oneri.id === 'kildimDugmesi';
  await Notifications.scheduleNotificationAsync({
    identifier: kocKimligi(oneri),
    content: {
      ...(Platform.OS === 'ios' ? iosGorunusu(baslik, govde, kart) : { title: baslik, body: govde }),
      sound: true,
      ...(kildim && { categoryIdentifier: BILDIRIM_SABITLERI.KATEGORI.MUHAFIZ }),
      data: {
        ...(kildim ? { tip: 'gunSonu', tarih: oneri.gun } : { tip: KOC_ONERI_TIPI, oneri: oneri.id }),
        ...(oneri.vakit && { vakit: oneri.vakit }),
        ...(oneri.ek && { ek: oneri.ek }),
        ...(Platform.OS === 'android' && { kart: kart() }),
      },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: oneri.an },
  });
  await guncelle((h) => ({ ...h, planli: { id: oneri.id, gun: oneri.gun, anMs: oneri.an.getTime() } }));
}

/** Ayarlar'da "Kutuyu ekleyin" kartı gösterilsin mi? ASLA fırlatmaz. */
export async function kutuKartiGosterilsinMi(simdi: Date = new Date()): Promise<boolean> {
  try {
    const hafiza = await hafizayiOku(simdi.getTime());
    const bugun = tarihiISOFormatinaCevir(simdi);
    if (!kendiSirasiMi(hafiza, 'kutu', bugun)) return false;
    const g = await girdi(simdi, hafiza);
    return !!g && kutuOnerilirMi({ ...g, bugun }) && (Platform.OS === 'ios' || (await namazKutusuEklenebilirMi()));
  } catch (e) {
    Logger.warn('KocOneri', 'Kutu karti sorulamadi', e);
    return false;
  }
}

/** Ayarlar'daki kart kapatıldı (`×` = Gerek yok). */
export const kutuKartiKapatildi = (gun: string): Promise<unknown> =>
  guncelle((h) => gosterimEkle(h, 'kutu', gun)).catch((e: unknown) => Logger.warn('KocOneri', 'Kapatma yazilamadi', e));

let suren: Promise<void> = Promise.resolve();

/** ASLA fırlatmaz; art arda gelen çağrılar sıraya girer. */
export function kocOnerisiniTazele(simdi: Date = new Date()): Promise<void> {
  suren = suren.then(() => planla(simdi)).catch((e: unknown) => Logger.warn('KocOneri', 'Oneri planlanamadi', e));
  return suren;
}

/** Kişi öneriyi kabul etti: bir daha gelmez. */
export async function kocOnerisiKabulEdildi(id: KocOneriId, gun: string): Promise<void> {
  await guncelle((h) => ({ ...h, kabuller: { ...h.kabuller, [id]: gun } })).catch((e: unknown) =>
    Logger.warn('KocOneri', 'Kabul yazilamadi', e)
  );
}

/** Her JS bağlamında çağrılır; aynı adla yeniden kayıt çoğaltmaz. */
export function kocDinleyicisiniBaslat(): void {
  const tazele = () => void kocOnerisiniTazele();
  kayitDegistiDinleyicisiEkle('koc', tazele);
  muhafizPlaniDinleyicisiniAyarla(tazele, 'koc');
}
