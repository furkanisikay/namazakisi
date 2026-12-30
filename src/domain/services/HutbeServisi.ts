/**
 * Cuma hutbesi — indirme, telefonda saklama ve haftanın sorusu. Kurallar `core/hutbe/hutbe.ts`'te.
 *
 * Store'suzdur: açılış, arka plan görevi ve ekran aynı kapıdan geçer. Ağ yalnız `hutbeyiTazele`dedir;
 * istek kişiye ait hiçbir şey taşımaz (yalnız dilin dosya adı). Hiçbiri fırlatmaz: ağ yoksa telefondaki
 * hutbe olduğu gibi kalır.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { hutbeSorusuKarti } from '../../core/bildirim/bildirimKarti';
import { BILDIRIM_SABITLERI, DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { aktifDil, metin } from '../../core/dil/aktifDil';
import {
  arsiveKat,
  BOS_ARSIV,
  hutbeAcikMi,
  hutbeDili,
  hutbeIndirilsinMi,
  hutbePaketiniCoz,
  soruZamani,
  type Hutbe,
  type HutbeArsivi,
  type HutbeAyarlari,
  type HutbeDili,
} from '../../core/hutbe/hutbe';
import { kayitliUlkeKodu } from '../../core/konum/ulkeTespiti';
import { Logger } from '../../core/utils/Logger';
import { Depolama } from '../../data/local/Depolama';
import { hatirlatmaKurulabilirMi } from '../../data/local/LocalCihazRoluServisi';
import { iosGorunusu } from './iosBildirimGorunusu';
import { sessizKanaliKur } from './sessizKanal';

/** `.github/workflows/hutbe.yml` her hafta bu dala yazar. */
const KAYNAK = 'https://cdn.jsdelivr.net/gh/furkanisikay/namazakisi@hutbe-verisi';
/** Arka plan görevinin süresi kısıtlıdır; takılan indirme öbür hatırlatmaları bekletmesin. */
const AG_SINIRI_MS = 8_000;
const SORU_ID_ONEKI = 'hutbe_soru_';
export const HUTBE_SORU_TIPI = 'hutbe_soru';

const arsivAnahtari = (dil: HutbeDili) => `${DEPOLAMA_ANAHTARLARI.HUTBE_ARSIVI}_${dil}`;

export interface HutbeDurumu {
  acik: boolean;
  dil: HutbeDili;
  ayarlar: HutbeAyarlari;
}

export async function hutbeDurumunuOku(): Promise<HutbeDurumu> {
  const [ayarlar, konum] = await Promise.all([
    Depolama.oku<HutbeAyarlari>(DEPOLAMA_ANAHTARLARI.HUTBE_AYARLARI).catch(() => null),
    Depolama.oku<Parameters<typeof kayitliUlkeKodu>[0]>(DEPOLAMA_ANAHTARLARI.KONUM_AYARLARI).catch(() => null),
  ]);
  const a = ayarlar ?? {};
  return { ayarlar: a, acik: hutbeAcikMi(a, konum ? kayitliUlkeKodu(konum) : null), dil: hutbeDili(a, aktifDil()) };
}

export async function hutbeAyariniYaz(degisen: Partial<HutbeAyarlari>): Promise<void> {
  await Depolama.guncelle<HutbeAyarlari>(DEPOLAMA_ANAHTARLARI.HUTBE_AYARLARI, (a) => ({ ...a, ...degisen }));
}

/** Diskteki birikim de ağdan gelen kadar doğrulanır (elle bozulmuş kayıt ekranı düşürmesin). */
function arsiviCoz(ham: HutbeArsivi | null): HutbeArsivi {
  const paket = hutbePaketiniCoz(ham && { ...ham, surum: 1 });
  return paket ? { ...paket, sonDeneme: Number(ham?.sonDeneme) || 0 } : BOS_ARSIV;
}

export async function hutbeArsiviniOku(dil: HutbeDili): Promise<HutbeArsivi> {
  return arsiviCoz(await Depolama.oku<HutbeArsivi>(arsivAnahtari(dil)).catch(() => null));
}

async function paketiIndir(dil: HutbeDili) {
  const kes = new AbortController();
  const sure = setTimeout(() => kes.abort(), AG_SINIRI_MS);
  try {
    const cevap = await fetch(`${KAYNAK}/${dil}.json`, { signal: kes.signal });
    return cevap.ok ? hutbePaketiniCoz(await cevap.json()) : null;
  } catch {
    return null; // ağ yok: telefondaki hutbe kalır
  } finally {
    clearTimeout(sure);
  }
}

/**
 * Gerekiyorsa haftanın hutbesini indirir. `elle`: kişi düğmeye bastı, bekleme süresi sorulmaz.
 * Döner: ağa çıkıldı da paket alınamadıysa `false`.
 */
export async function hutbeyiTazele(elle = false): Promise<boolean> {
  try {
    const { acik, dil } = await hutbeDurumunuOku();
    if (!acik && !elle) return true;
    const simdi = new Date();
    if (!elle && !hutbeIndirilsinMi(await hutbeArsiviniOku(dil), simdi)) return true;
    const paket = await paketiIndir(dil);
    await Depolama.guncelle<HutbeArsivi>(arsivAnahtari(dil), (ham) => {
      const arsiv = arsiviCoz(ham);
      return paket ? arsiveKat(arsiv, paket, simdi) : { ...arsiv, sonDeneme: simdi.getTime() };
    });
    await hutbeSorusunuPlanla();
    return paket !== null;
  } catch (e) {
    Logger.error('Hutbe', 'Hutbe tazelenemedi', e);
    return false;
  }
}

/** Cuma hatırlatmasının söyleyeceği konu; kapalıysa ya da hutbe henüz inmediyse `null`. */
export async function hutbeKonusuBulucu(): Promise<(iso: string) => string | null> {
  try {
    const { acik, dil } = await hutbeDurumunuOku();
    if (!acik) return () => null;
    const { hutbeler } = await hutbeArsiviniOku(dil);
    return (iso) => hutbeler.find((h) => h.tarih === iso)?.baslik ?? null;
  } catch {
    return () => null;
  }
}

/** Çarşamba akşamı tek sessiz bildirim; yalnız kişi istediyse ve sorusu olan son hutbe için. */
export async function hutbeSorusunuPlanla(): Promise<void> {
  try {
    const { acik, dil, ayarlar } = await hutbeDurumunuOku();
    const [yeni] = acik && ayarlar.soru && (await hatirlatmaKurulabilirMi()) ? (await hutbeArsiviniOku(dil)).hutbeler : [];
    const kurulacak = yeni?.oz?.soru && soruZamani(yeni.tarih) > new Date() ? SORU_ID_ONEKI + yeni.tarih : null;
    for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
      if (identifier.startsWith(SORU_ID_ONEKI) && identifier !== kurulacak) await Notifications.cancelScheduledNotificationAsync(identifier);
    }
    if (kurulacak) await soruyuKur(kurulacak, yeni, yeni.oz?.soru ?? '');
  } catch (e) {
    Logger.error('Hutbe', 'Haftanın sorusu planlanamadı', e);
  }
}

async function soruyuKur(kimlik: string, h: Hutbe, soru: string): Promise<void> {
  await sessizKanaliKur();
  const baslik = metin().hutbe.soru;
  const kart = () => hutbeSorusuKarti(h.baslik, soru);
  await Notifications.scheduleNotificationAsync({
    identifier: kimlik,
    content: {
      ...(Platform.OS === 'ios' ? iosGorunusu(baslik, soru, kart) : { title: baslik, body: soru }),
      sound: false,
      interruptionLevel: 'passive',
      data: { tip: HUTBE_SORU_TIPI, tarih: h.tarih, ...(Platform.OS === 'android' && { kart: kart() }) },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: soruZamani(h.tarih),
      channelId: BILDIRIM_SABITLERI.KANALLAR.SESSIZ_SORU,
    },
  });
}
