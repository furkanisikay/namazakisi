/**
 * Koçun önerileri: kararı saf katman verir (`core/koc`), bu servis bildirimi kurar ve hafızayı yazar.
 *
 * Aynı anda en çok BİR öneri bildirimi beklemede durur (`KOC_ONERI_ID`). Muhafız planı her
 * tazelendiğinde (açılış, 15 dk görevi, konum ve ayar değişimi) yeniden bakılır: alarmı kendi
 * açan, sabahını işaretleyen ya da özel güne giren kişinin bekleyen önerisi kalkar.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { kocSabahKarti } from '../../core/bildirim/bildirimKarti';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { metin } from '../../core/dil/aktifDil';
import { hafizayiCoz, type KocOneriHafizasi, type KocOneriId } from '../../core/koc/oneriHafizasi';
import { SABAH_PENCERE_GUN, sabahAlarmiOnerisi } from '../../core/koc/sabahAlarmiOnerisi';
import { Logger } from '../../core/utils/Logger';
import { tarihiISOFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import { Depolama } from '../../data/local/Depolama';
import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import { geceSessizliginiOku } from '../../data/local/LocalGeceSessizligiOkuyucu';
import { hamKoordinatOku } from '../../data/local/LocalKoordinatOkuyucu';
import { kayitDegistiDinleyicisiEkle } from '../../data/local/LocalNamazServisi';
import { ozelGunSuzgeciniOku } from '../../data/local/LocalOzelGunOkuyucu';
import { muhafizDurumunuOku } from '../../data/local/LocalMuhafizOkuyucu';
import { kilinanVakitleriOku } from './GunSonuHatirlaticiServisi';
import { iosGorunusu } from './iosBildirimGorunusu';
import { muhafizPlaniDinleyicisiniAyarla } from './muhafizPlaniGozlemcisi';

export const KOC_ONERI_ID = 'koc_oneri';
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

async function planla(simdi: Date): Promise<void> {
  const hafiza = hafizayiCoz(await Depolama.oku(DEPOLAMA_ANAHTARLARI.KOC_ONERILERI), simdi.getTime());
  const koordinat = await hamKoordinatOku();
  const oneri =
    koordinat && (await hatirlatmaKurulabilirMi()) && (await gercekAlarmVarMi())
      ? sabahAlarmiOnerisi({
          koordinat,
          simdi,
          muhafiz: await muhafizDurumunuOku(),
          geceSessizligi: await geceSessizliginiOku(),
          kilinanlar: await kilinanVakitleriOku(tarihiISOFormatinaCevir(simdi), SABAH_PENCERE_GUN * 2),
          ozelGundeMi: await ozelGunSuzgeciniOku(),
          hafiza,
        })
      : null;

  const eski = hafiza.planli;
  if (!oneri) {
    if (!eski) return;
    await Notifications.cancelScheduledNotificationAsync(KOC_ONERI_ID);
    await guncelle((h) => ({ ...h, planli: undefined }));
    return;
  }
  if (eski?.anMs === oneri.an.getTime()) return;
  const m = metin().koc.sabah;
  const kart = () => kocSabahKarti(oneri.imsak.getTime());
  await Notifications.scheduleNotificationAsync({
    identifier: KOC_ONERI_ID,
    content: {
      ...(Platform.OS === 'ios' ? iosGorunusu(m.bildirimBaslik, m.bildirimGovde, kart) : { title: m.bildirimBaslik, body: m.bildirimGovde }),
      sound: true,
      data: { tip: KOC_ONERI_TIPI, oneri: 'sabahAlarmi', ...(Platform.OS === 'android' && { kart: kart() }) },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: oneri.an },
  });
  await guncelle((h) => ({ ...h, planli: { id: 'sabahAlarmi', gun: oneri.aksam, anMs: oneri.an.getTime() } }));
}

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
