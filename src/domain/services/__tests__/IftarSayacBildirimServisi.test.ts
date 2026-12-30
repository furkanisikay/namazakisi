import notifee from '@notifee/react-native';
import * as Notifications from 'expo-notifications';
import { BILDIRIM_SABITLERI } from '../../../core/constants/UygulamaSabitleri';

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    getNotificationSettings: jest.fn(() => Promise.resolve({ android: { alarm: 1 } })),
    createChannel: jest.fn().mockResolvedValue('channel-id'),
    deleteChannel: jest.fn().mockResolvedValue(undefined),
    displayNotification: jest.fn().mockResolvedValue('notif-id'),
    cancelNotification: jest.fn().mockResolvedValue(undefined),
    cancelTriggerNotification: jest.fn().mockResolvedValue(undefined),
    getTriggerNotificationIds: jest.fn().mockResolvedValue([]),
    getDisplayedNotifications: jest.fn().mockResolvedValue([]),
    createTriggerNotification: jest.fn().mockResolvedValue('trigger-id'),
  },
  TriggerType: { TIMESTAMP: 0 },
  AlarmType: { SET_AND_ALLOW_WHILE_IDLE: 1, SET_EXACT_AND_ALLOW_WHILE_IDLE: 3 },
  AndroidNotificationSetting: { NOT_SUPPORTED: -1, DISABLED: 0, ENABLED: 1 },
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
  AndroidStyle: { BIGTEXT: 0 },
}));

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  scheduleNotificationAsync: jest.fn().mockResolvedValue('id'),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  getPresentedNotificationsAsync: jest.fn().mockResolvedValue([]),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../iosBildirimGorunusu', () => ({ iosGorunusu: jest.fn(() => ({ title: 'kart', categoryIdentifier: 'resimli' })) }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('adhan');
jest.mock('@react-native-async-storage/async-storage');

const mockStartCountdown = jest.fn();
const mockStopCountdown = jest.fn();
const mockStopAll = jest.fn();
jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
  startCountdown: (...args: any[]) => mockStartCountdown(...args),
  stopCountdown: (...args: any[]) => mockStopCountdown(...args),
  stopAll: (...args: any[]) => mockStopAll(...args),
}));

// Ozel gun kapisi (issue #272): deterministik suzgec; sorulan tarihler kaydedilir.
const mockOzelGundeMi = jest.fn((_t: string) => false);
jest.mock('../../../data/local/LocalOzelGunOkuyucu', () => ({
  ozelGunSuzgeciniOku: jest.fn(async () => (t: string) => mockOzelGundeMi(t)),
}));

import { Platform } from 'react-native';
import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import { IftarSayacBildirimServisi } from '../IftarSayacBildirimServisi';

const mockPrayerTimes = {
  fajr: new Date('2026-02-19T04:00:00'),
  sunrise: new Date('2026-02-19T06:00:00'),
  dhuhr: new Date('2026-02-19T12:00:00'),
  asr: new Date('2026-02-19T15:00:00'),
  maghrib: new Date('2026-02-19T18:00:00'),
  isha: new Date('2026-02-19T20:00:00'),
};

(PrayerTimes as unknown as jest.Mock).mockImplementation(() => mockPrayerTimes);
(Coordinates as unknown as jest.Mock).mockImplementation((lat: number, lng: number) => ({ lat, lng }));
(CalculationMethod as any).Turkey = jest.fn().mockReturnValue({});

// Orijinal Date'i sakla
const OriginalDate = global.Date;

/**
 * Sistem saatini SABIT bir ana dondurur: new Date() (argumansiz) bu ani verir,
 * argumanli new Date(...) ise orijinal kurucuya dusurur (uretim kodu aksam+10dk'yi
 * boyle hesaplar). Boylece zaman dallari deterministik test edilir, CI'da flaky olmaz.
 */
function saatiDondur(isoYerel: string): void {
  const simdi = new OriginalDate(isoYerel);
  const MockDate = function (...args: any[]) {
    if (args.length === 0) return simdi;
    return new (Function.prototype.bind.apply(OriginalDate, [null, ...args] as any))();
  } as any;
  MockDate.now = OriginalDate.now;
  MockDate.parse = OriginalDate.parse;
  MockDate.UTC = OriginalDate.UTC;
  MockDate.prototype = OriginalDate.prototype;
  global.Date = MockDate;
}

/** "Vakit girdi" bildirimi expo ile planlanır (resimli kartı native servis giydirir). */
const vakitGirdileri = () =>
  (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls
    .map((c) => c[0])
    .filter((b) => (b.identifier as string).endsWith('_vakitgirdi'));

describe('IftarSayacBildirimServisi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (IftarSayacBildirimServisi as any).instance = undefined;
    (notifee.getTriggerNotificationIds as jest.Mock).mockResolvedValue([]);
    (notifee.getDisplayedNotifications as jest.Mock).mockResolvedValue([]);
    global.Date = OriginalDate;
    (Platform as any).OS = 'android';
  });

  afterAll(() => {
    global.Date = OriginalDate;
    (Platform as any).OS = 'android';
  });

  it('kanal olusturma: eski kanal silinip yeni DEFAULT importance ile olusturulmali', async () => {
    // Zamani sabah ile aksam arasi ayarla
    const simdi = new OriginalDate('2026-02-19T10:00:00');
    const MockDate = function (...args: any[]) {
      if (args.length === 0) return simdi;
      return new (Function.prototype.bind.apply(OriginalDate, [null, ...args] as any))();
    } as any;
    MockDate.now = OriginalDate.now;
    MockDate.parse = OriginalDate.parse;
    MockDate.UTC = OriginalDate.UTC;
    MockDate.prototype = OriginalDate.prototype;
    global.Date = MockDate;

    const servis = IftarSayacBildirimServisi.getInstance();

    await servis.yapilandirVePlanla({
      aktif: true,
      koordinatlar: { lat: 41, lng: 29 },
    });

    expect(notifee.deleteChannel).toHaveBeenCalledWith('iftar_sayac');
    expect(notifee.createChannel).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'iftar_sayac_v2',
        importance: 3, // AndroidImportance.DEFAULT
      })
    );
  });

  it('trigger cakismasi: her asama farkli ID kullanmali', async () => {
    // Zamani sabah ile aksam arasi ayarla (simdi < aksamVakti dalina girmek icin)
    const simdi = new OriginalDate('2026-02-19T10:00:00');
    const MockDate = function (...args: any[]) {
      if (args.length === 0) return simdi;
      return new (Function.prototype.bind.apply(OriginalDate, [null, ...args] as any))();
    } as any;
    MockDate.now = OriginalDate.now;
    MockDate.parse = OriginalDate.parse;
    MockDate.UTC = OriginalDate.UTC;
    MockDate.prototype = OriginalDate.prototype;
    global.Date = MockDate;

    const servis = IftarSayacBildirimServisi.getInstance();

    await servis.yapilandirVePlanla({
      aktif: true,
      koordinatlar: { lat: 41, lng: 29 },
    });

    // Sabah-aksam arasi: native countdown DOGRUDAN aksam ezanina (maghrib) saymali.
    // targetTimeMs'i tam degere kilitle: yanlis hedef (ogle/yatsi karismasi) yakalanir.
    expect(mockStartCountdown).toHaveBeenCalledWith(
      expect.objectContaining({
        channelId: 'iftar_sayac_v2',
        targetTimeMs: mockPrayerTimes.maghrib.getTime(),
      })
    );

    // Live Update (issue #282): ilerleme gün boyu orucu gösterir — imsak → öğle →
    // ikindi → akşam (8 sa + 3 sa + 3 sa), son bölüm vurgulu. "Kıldım" YOK.
    const canli = mockStartCountdown.mock.calls[0][0].canli;
    expect(canli).toEqual({
      baslangicMs: mockPrayerTimes.fajr.getTime(),
      bolumler: [
        { uzunlukDk: 480, vurgulu: false },
        { uzunlukDk: 180, vurgulu: false },
        { uzunlukDk: 180, vurgulu: true },
      ],
      kart: expect.objectContaining({ baslik: '{kalan} kaldı', simge: 'iftar' }),
    });

    // vakitGirdi ve temizleme trigger'lari Notifee ile planlanmali
    const triggerCalls = (notifee.createTriggerNotification as jest.Mock).mock.calls;
    const triggerIds = triggerCalls.map((call: any[]) => call[0].id as string);

    const bitisIds = triggerIds.filter((id: string) => id.endsWith('_bitis'));

    expect(bitisIds.length).toBeGreaterThan(0);

    // Tum ID'ler birbirinden farkli olmali (asama cakismasi olmamali)
    const uniqueIds = new Set(triggerIds);
    expect(uniqueIds.size).toBe(triggerIds.length);

    // Trigger zamanlarini ID son-ekine gore esle (sira varsayma) ve fiziki kurali dogrula:
    // vakit-girdi bildirimi TAM ezan vaktinde (maghrib), temizleme ise ezandan 10 dk sonra planlanmali.
    const [vakitGirdi] = vakitGirdileri();
    const bitisCall = triggerCalls.find((c: any[]) => (c[0].id as string).endsWith('_bitis'));

    expect(vakitGirdi.trigger.date.getTime()).toBe(mockPrayerTimes.maghrib.getTime());
    expect(bitisCall?.[1]).toEqual(
      expect.objectContaining({ timestamp: mockPrayerTimes.maghrib.getTime() + 10 * 60 * 1000 })
    );
  });

  it('temizleme: expo tarafindaki vakit girdi bildirimleri (planli + gosterilen) yalniz bu servisinkilerse kalkar', async () => {
    (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValueOnce([
      { identifier: 'iftar_sayac_2026-02-19_vakitgirdi' },
      { identifier: 'muhafiz_ogle' },
    ]);
    (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValueOnce([
      { request: { identifier: 'iftar_sayac_2026-02-19_vakitgirdi' } },
      { request: { identifier: 'muhafiz_ogle' } },
    ]);

    await IftarSayacBildirimServisi.getInstance().tumBildirimleriniTemizle();

    expect((Notifications.cancelScheduledNotificationAsync as jest.Mock).mock.calls).toEqual([['iftar_sayac_2026-02-19_vakitgirdi']]);
    expect((Notifications.dismissNotificationAsync as jest.Mock).mock.calls).toEqual([['iftar_sayac_2026-02-19_vakitgirdi']]);
  });

  it('temizleme: tum iftar sayac bildirimleri temizlenmeli', async () => {
    const iftarTriggerIds = [
      'iftar_sayac_2026-02-19',
      'iftar_sayac_2026-02-19_vakitgirdi',
      'iftar_sayac_2026-02-19_bitis',
    ];
    const digerTriggerIds = ['sayac_2026-02-19_ogle'];

    (notifee.getTriggerNotificationIds as jest.Mock).mockResolvedValue([
      ...iftarTriggerIds,
      ...digerTriggerIds,
    ]);
    (notifee.getDisplayedNotifications as jest.Mock).mockResolvedValue([
      { id: 'iftar_sayac_2026-02-19', notification: {} },
      { id: 'sayac_2026-02-19_ikindi', notification: {} },
    ]);

    const servis = IftarSayacBildirimServisi.getInstance();
    await servis.tumBildirimleriniTemizle();

    // Iftar trigger'lari iptal edilmeli
    for (const id of iftarTriggerIds) {
      expect(notifee.cancelTriggerNotification).toHaveBeenCalledWith(id);
    }
    // Diger trigger'lar iptal edilMEMELI
    expect(notifee.cancelTriggerNotification).not.toHaveBeenCalledWith('sayac_2026-02-19_ogle');

    // Iftar goruntulenen bildirimi iptal edilmeli
    expect(notifee.cancelNotification).toHaveBeenCalledWith('iftar_sayac_2026-02-19');
    // Diger goruntulenen bildirim iptal edilMEMELI
    expect(notifee.cancelNotification).not.toHaveBeenCalledWith('sayac_2026-02-19_ikindi');
  });

  // ==================== Zaman dallari ====================

  it('sabah namazindan ONCE: countdown BASLATILMAZ, sadece vakit-girdi ve temizleme trigger planlanir', async () => {
    // simdi = 03:00, sabah (fajr) = 04:00 -> simdi < sabahVakti dali
    saatiDondur('2026-02-19T03:00:00');

    const servis = IftarSayacBildirimServisi.getInstance();
    await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });

    // Sabah'tan once GERI SAYIM henuz baslamamali (oruc baslamamis)
    expect(mockStartCountdown).not.toHaveBeenCalled();

    // Ama vakit-girdi ve temizleme trigger'lari ileride tetiklenmek uzere planlanmali
    const triggerCalls = (notifee.createTriggerNotification as jest.Mock).mock.calls;
    const [vakitGirdi] = vakitGirdileri();
    const bitisCall = triggerCalls.find((c: any[]) => (c[0].id as string).endsWith('_bitis'));

    expect(vakitGirdi).toBeDefined();
    expect(bitisCall).toBeDefined();

    // Vakit-girdi tam aksam (maghrib) aninda, temizleme aksam+10dk'da planlanmali
    expect(vakitGirdi.trigger.date.getTime()).toBe(mockPrayerTimes.maghrib.getTime());
    expect(bitisCall?.[1]).toEqual(
      expect.objectContaining({ timestamp: mockPrayerTimes.maghrib.getTime() + 10 * 60 * 1000 })
    );

    // Vakit-girdi bildirim ICERIGI: 10 dk sonra otomatik kaybolmali (is kurali)
    expect(vakitGirdi.content.title).toBe('🌙 İftar Vakti!');
    expect(vakitGirdi.content.data.kart).toEqual(expect.objectContaining({ sekil: 'iftar', omurDk: 10 }));
  });

  it('aksam ile aksam+10dk ARASI: vakit-girdi HEMEN gosterilir, countdown/trigger KULLANILMAZ', async () => {
    // simdi = 18:05; aksam = 18:00, aksam+10dk = 18:10 -> aksamVakti <= simdi < aksamArti10 dali
    saatiDondur('2026-02-19T18:05:00');

    const servis = IftarSayacBildirimServisi.getInstance();
    await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });

    // Bu dalda bildirim HEMEN gosterilir: tetikte tarih yok
    expect(vakitGirdileri()).toHaveLength(1);
    expect(vakitGirdileri()[0].content.title).toBe('🌙 İftar Vakti!');
    expect(vakitGirdileri()[0].trigger).toEqual({ channelId: 'iftar_sayac_v2' });

    // Vakit gectikten sonra geri sayim veya ileri tarihli trigger anlamsiz -> kullanilMAMALI
    expect(mockStartCountdown).not.toHaveBeenCalled();
    expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
  });

  it('aksam+10dk SONRASI: hicbir bildirim planlanmaz (sessizlik garantisi)', async () => {
    // simdi = 19:00; aksam+10dk = 18:10 -> simdi >= aksamArti10, hicbir dala girmez
    saatiDondur('2026-02-19T19:00:00');

    const servis = IftarSayacBildirimServisi.getInstance();
    await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });

    expect(mockStartCountdown).not.toHaveBeenCalled();
    expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
    expect(notifee.displayNotification).not.toHaveBeenCalled();
  });

  // ==================== Kisa devre (erken return) ====================

  it('aktif:false iken sadece temizleme yapilir; kanal/trigger/countdown olusturulmaz', async () => {
    saatiDondur('2026-02-19T10:00:00'); // sabah-aksam arasi olsa bile aktif:false erken doner

    const servis = IftarSayacBildirimServisi.getInstance();
    await servis.yapilandirVePlanla({ aktif: false, koordinatlar: { lat: 41, lng: 29 } });

    // Temizleme yine de calismali (eski plan iptal edilmeli)
    expect(notifee.getTriggerNotificationIds).toHaveBeenCalled();

    // Ama yeni hicbir sey kurulmamali
    expect(notifee.createChannel).not.toHaveBeenCalled();
    expect(mockStartCountdown).not.toHaveBeenCalled();
    expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
    expect(notifee.displayNotification).not.toHaveBeenCalled();
  });

  it('Platform Android degilken (iOS) sadece temizleme yapilir; kanal/trigger/countdown olusturulmaz', async () => {
    saatiDondur('2026-02-19T10:00:00');
    (Platform as any).OS = 'ios';

    const servis = IftarSayacBildirimServisi.getInstance();
    await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });

    // Temizleme yine de calismali
    expect(notifee.getTriggerNotificationIds).toHaveBeenCalled();

    // iOS'ta native countdown / kanal / trigger kurulmamali
    expect(notifee.createChannel).not.toHaveBeenCalled();
    expect(mockStartCountdown).not.toHaveBeenCalled();
    expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
    expect(notifee.displayNotification).not.toHaveBeenCalled();

    // iPhone'da yalnız "iftar vakti girdi" bildirimi, resimli iPhone görünüşüyle.
    const [girdi] = vakitGirdileri();
    expect(vakitGirdileri()).toHaveLength(1);
    expect(girdi.trigger.date.getTime()).toBe(mockPrayerTimes.maghrib.getTime());
    expect(girdi.content).toEqual(expect.objectContaining({ title: 'kart', categoryIdentifier: 'resimli' }));
  });

  it('iPhone: akşam geçtiyse iftar bildirimi yeniden çalınmaz', async () => {
    saatiDondur('2026-02-19T18:05:00');
    (Platform as any).OS = 'ios';
    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });
    expect(vakitGirdileri()).toHaveLength(0);
  });

  // ==================== Kanal onbellegi ====================

  it('ayni instance ile iki kez yapilandirilinca kanal yalnizca BIR kez olusturulur', async () => {
    saatiDondur('2026-02-19T10:00:00'); // countdown dali, kanalOlustur cagrilir

    const servis = IftarSayacBildirimServisi.getInstance();
    await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });
    await servis.yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });

    // kanalOlusturuldu onbellegi sayesinde createChannel sadece ilk seferde cagrilmali
    expect(notifee.createChannel).toHaveBeenCalledTimes(1);
  });
});

describe('IftarSayacBildirimServisi — ozel gun kapisi (issue #272)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (IftarSayacBildirimServisi as unknown as { instance?: unknown }).instance = undefined;
    (notifee.getTriggerNotificationIds as jest.Mock).mockResolvedValue([]);
    (notifee.getDisplayedNotifications as jest.Mock).mockResolvedValue([]);
    (Platform as { OS: string }).OS = 'android';
  });

  afterEach(() => {
    mockOzelGundeMi.mockImplementation(() => false);
    global.Date = OriginalDate;
  });

  it('ozel gunde (hayiz/nifas → oruc yok) iftar sayaci KURULMAZ ama eski plan temizlenir', async () => {
    saatiDondur('2026-02-19T10:00:00');
    mockOzelGundeMi.mockImplementation((t) => t === '2026-02-19');

    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({
      aktif: true,
      koordinatlar: { lat: 41, lng: 29 },
    });

    expect(mockOzelGundeMi).toHaveBeenCalledWith('2026-02-19');
    expect(notifee.getTriggerNotificationIds).toHaveBeenCalled();
    expect(mockStartCountdown).not.toHaveBeenCalled();
    expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
  });

  it('ozel gun DISINDA birebir eski akis (countdown + trigger)', async () => {
    saatiDondur('2026-02-19T10:00:00');
    mockOzelGundeMi.mockImplementation((t) => t === '2026-02-20');

    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({
      aktif: true,
      koordinatlar: { lat: 41, lng: 29 },
    });

    expect(mockStartCountdown).toHaveBeenCalledTimes(1);
    expect(notifee.createTriggerNotification).toHaveBeenCalled();
  });
});

describe('IftarSayacBildirimServisi — yalnız oruç günü (#427)', () => {
  const { LocalOrucServisi } = require('../../../data/local/LocalOrucServisi') as typeof import('../../../data/local/LocalOrucServisi');
  const { orucAyarlariniNormalize } = require('../../../core/oruc/orucAyarlari') as typeof import('../../../core/oruc/orucAyarlari');

  beforeEach(() => {
    jest.clearAllMocks();
    (IftarSayacBildirimServisi as unknown as { instance?: unknown }).instance = undefined;
    (notifee.getTriggerNotificationIds as jest.Mock).mockResolvedValue([]);
    (notifee.getDisplayedNotifications as jest.Mock).mockResolvedValue([]);
    (Platform as { OS: string }).OS = 'android';
  });
  afterEach(() => {
    jest.restoreAllMocks();
    global.Date = OriginalDate;
  });

  it('Ramazan dışında ve gün seçilmemişse sayaç KURULMAZ', async () => {
    saatiDondur('2026-12-09T10:00:00');
    jest.spyOn(LocalOrucServisi, 'getAyarlar').mockResolvedValue(orucAyarlariniNormalize({}));
    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });
    expect(notifee.createChannel).not.toHaveBeenCalled();
  });

  it('seçilen hafta gününde (çarşamba) sayaç kurulur', async () => {
    saatiDondur('2026-12-09T10:00:00');
    jest.spyOn(LocalOrucServisi, 'getAyarlar').mockResolvedValue(orucAyarlariniNormalize({ gunler: { haftaGunleri: [3] } }));
    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });
    // Kanal yalnız kapı geçilince kurulur (sahte vakitler şubat tarihli; zaman dalı burada ölçülmez).
    expect(notifee.createChannel).toHaveBeenCalled();
  });
});

describe('IftarSayacBildirimServisi — Now Bar planlayıcısı (issue #282 ikinci aşama)', () => {
  // Planlayıcı casuslarla yönetilir (gerçek planlama bu suite'te ölçülmez).
  const { CanliSayacPlanlayici } = require('../CanliSayacPlanlayici') as typeof import('../CanliSayacPlanlayici');
  let karar: jest.SpyInstance;
  let bildir: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    (IftarSayacBildirimServisi as unknown as { instance?: unknown }).instance = undefined;
    mockOzelGundeMi.mockImplementation(() => false);
    karar = jest.spyOn(CanliSayacPlanlayici.getInstance(), 'ogeKarari');
    bildir = jest.spyOn(CanliSayacPlanlayici.getInstance(), 'kaynakBildir').mockResolvedValue(undefined);
  });

  afterEach(() => {
    karar.mockRestore();
    bildir.mockRestore();
    global.Date = OriginalDate;
  });

  it('planlayıcı devraldıysa sayaç KENDİ bildirimini kurmaz ama penceresini bildirir', async () => {
    saatiDondur('2026-02-19T10:00:00');
    karar.mockResolvedValue({ devralir: true, oneCikar: true });

    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });

    expect(mockStartCountdown).not.toHaveBeenCalled();
    expect(bildir).toHaveBeenCalledWith('iftarSayac', [
      expect.objectContaining({
        oge: 'iftar',
        kaynak: 'sayac',
        baslangicMs: mockPrayerTimes.fajr.getTime(),
        hedefMs: mockPrayerTimes.maghrib.getTime(),
      }),
    ]);
  });

  it("Now Bar'da iftar kapalıysa eski yol öne çıkarma İSTEMEZ", async () => {
    saatiDondur('2026-02-19T10:00:00');
    karar.mockResolvedValue({ devralir: false, oneCikar: false });

    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });

    expect(mockStartCountdown).toHaveBeenCalledTimes(1);
    expect(mockStartCountdown.mock.calls[0][0].canli).toBeUndefined();
  });

  it('kapalı sayaç planlayıcıya "aday yok" der (önceki tur planda kalmasın)', async () => {
    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: false, koordinatlar: { lat: 41, lng: 29 } });
    expect(bildir).toHaveBeenCalledWith('iftarSayac', []);
  });

  it('bildirim, sayacın kendi gösteriminden ÖNCE yapılır (plan taze sayacı silmesin)', async () => {
    saatiDondur('2026-02-19T10:00:00');
    karar.mockResolvedValue({ devralir: false, oneCikar: true });
    await IftarSayacBildirimServisi.getInstance().yapilandirVePlanla({ aktif: true, koordinatlar: { lat: 41, lng: 29 } });
    expect(bildir.mock.invocationCallOrder[0]).toBeLessThan(mockStartCountdown.mock.invocationCallOrder[0]);
  });
});
