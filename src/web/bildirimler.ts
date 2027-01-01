/**
 * Tarayıcıda `expo-notifications`'ın yerine geçer (`metro.config.js` yönlendirir).
 * Plan localStorage'da durur, zamanlayıcıyı açık sayfa kurar: sayfa kapalıyken bildirim GELMEZ
 * (tarayıcıda sunucusuz zamanlı bildirim yok). Geçmiş vakitler yeniden açılışta düşer.
 */
// metro bu dosyadan gelen isteği asıl pakete bırakır
const asil = require('expo-notifications') as Record<string, unknown>;

type Tetik = { date?: number | string | Date; seconds?: number; hour?: number; minute?: number } | null | undefined;
type Istek = { identifier: string; content: { title?: string | null; body?: string | null }; trigger?: Tetik };

const ANAHTAR = '@namaz_akisi/web_bildirim_plani';
/** setTimeout bundan uzununu hemen çalıştırır. */
const EN_UZUN_MS = 2 ** 31 - 1;

export function tetikAni(tetik: Tetik, simdi: Date): number {
  if (!tetik) return simdi.getTime();
  if (tetik.date !== undefined) return new Date(tetik.date).getTime();
  if (tetik.seconds !== undefined) return simdi.getTime() + tetik.seconds * 1000;
  const an = new Date(simdi);
  an.setHours(tetik.hour ?? 0, tetik.minute ?? 0, 0, 0);
  if (an <= simdi) an.setDate(an.getDate() + 1);
  return an.getTime();
}

const plan = new Map<string, { an: number; istek: Istek }>();
const saatler = new Map<string, ReturnType<typeof setTimeout>>();

const yaz = () => {
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify([...plan.values()]));
  } catch {
    // Depo kapalı ya da dolu: plan yalnız bu sayfada yaşar.
  }
};

function kur(istek: Istek, an: number) {
  clearTimeout(saatler.get(istek.identifier));
  plan.set(istek.identifier, { an, istek });
  const kalan = an - Date.now();
  saatler.set(istek.identifier, setTimeout(() => (kalan > EN_UZUN_MS ? kur(istek, an) : goster(istek)), Math.min(Math.max(kalan, 0), EN_UZUN_MS)));
}

function goster(istek: Istek) {
  kaldir(istek.identifier);
  if (istek.trigger?.hour !== undefined) kur(istek, tetikAni(istek.trigger, new Date()));
  yaz();
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const ayrinti = { body: istek.content.body ?? '', tag: istek.identifier };
  try {
    const b = new Notification(istek.content.title ?? '', ayrinti);
    b.onclick = () => window.focus();
  } catch {
    // Android tarayıcıları sayfadan değil yalnız servis çalışanından gösterir.
    void navigator.serviceWorker
      ?.register('/bildirim.js')
      .then(() => navigator.serviceWorker.ready)
      .then((s) => s.showNotification(istek.content.title ?? '', ayrinti))
      .catch(() => undefined);
  }
}

function kaldir(id: string) {
  clearTimeout(saatler.get(id));
  saatler.delete(id);
  plan.delete(id);
}

try {
  for (const { an, istek } of JSON.parse(localStorage.getItem(ANAHTAR) ?? '[]')) if (an > Date.now()) kur(istek, an);
} catch {
  // Bozuk kayıt: plan açılışta yeniden kurulur.
}

const bosAbonelik = () => ({ remove() {} });
const bosDizi = async () => [];
const yok = async () => null;
const hicbirSey = async () => undefined;

module.exports = {
  ...asil,
  tetikAni,
  setNotificationHandler: () => undefined,
  setNotificationCategoryAsync: yok,
  setNotificationChannelAsync: yok,
  getNotificationChannelAsync: yok,
  getNotificationChannelsAsync: bosDizi,
  deleteNotificationChannelAsync: hicbirSey,
  registerTaskAsync: yok,
  getLastNotificationResponse: () => null,
  getLastNotificationResponseAsync: yok,
  clearLastNotificationResponse: () => undefined,
  clearLastNotificationResponseAsync: hicbirSey,
  addNotificationReceivedListener: bosAbonelik,
  addNotificationResponseReceivedListener: bosAbonelik,
  getPresentedNotificationsAsync: bosDizi,
  dismissNotificationAsync: hicbirSey,
  dismissAllNotificationsAsync: hicbirSey,
  getAllScheduledNotificationsAsync: async () => [...plan.values()].map((p) => p.istek),
  cancelScheduledNotificationAsync: async (id: string) => {
    kaldir(id);
    yaz();
  },
  cancelAllScheduledNotificationsAsync: async () => {
    [...plan.keys()].forEach(kaldir);
    yaz();
  },
  scheduleNotificationAsync: async (girdi: Omit<Istek, 'identifier'> & { identifier?: string }) => {
    const istek: Istek = { ...girdi, identifier: girdi.identifier ?? `web_${Date.now()}_${Math.random()}` };
    kur(istek, tetikAni(istek.trigger, new Date()));
    yaz();
    return istek.identifier;
  },
};
