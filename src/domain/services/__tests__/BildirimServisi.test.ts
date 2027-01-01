import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NamazAdi, BILDIRIM_SABITLERI, DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import * as LocalNamazServisi from '../../../data/local/LocalNamazServisi';
import { ArkaplanMuhafizServisi } from '../ArkaplanMuhafizServisi';
import { VakitSayacBildirimServisi } from '../VakitSayacBildirimServisi';

// BildirimServisi modülünü import etmeden önce mock'ları ayarla
jest.mock('expo-notifications');
jest.mock('../../../data/local/LocalNamazServisi');
// ArkaplanMuhafizServisi automock'u bile gercek modulu YUKLER (sekli cikarmak icin)
// -> native TTS koprusu (`requireNativeModule`) jest'te yok, once o mock'lanmali.
jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
    planlaAnons: jest.fn(),
    iptalEtAnons: jest.fn(),
    iptalEtTumAnonslar: jest.fn(),
    trDestekleniyorMu: jest.fn().mockResolvedValue(true),
}));
jest.mock('../ArkaplanMuhafizServisi');
const mockNafileKildimIsle = jest.fn();
jest.mock('../NafileHatirlatmaServisi', () => ({
  NafileHatirlatmaServisi: { getInstance: () => ({ kildimIsle: (...a: unknown[]) => mockNafileKildimIsle(...a) }) },
}));
jest.mock('@notifee/react-native', () => ({
    __esModule: true,
    default: {
    getNotificationSettings: jest.fn(() => Promise.resolve({ android: { alarm: 1 } })),
        createChannel: jest.fn(),
        displayNotification: jest.fn(),
        cancelNotification: jest.fn(),
        cancelTriggerNotification: jest.fn(),
        getTriggerNotificationIds: jest.fn().mockResolvedValue([]),
        getDisplayedNotifications: jest.fn().mockResolvedValue([]),
        createTriggerNotification: jest.fn(),
        onForegroundEvent: jest.fn(() => jest.fn()),
        onBackgroundEvent: jest.fn(),
    },
    TriggerType: { TIMESTAMP: 0 },
  AlarmType: { SET_AND_ALLOW_WHILE_IDLE: 1, SET_EXACT_AND_ALLOW_WHILE_IDLE: 3 },
  AndroidNotificationSetting: { NOT_SUPPORTED: -1, DISABLED: 0, ENABLED: 1 },
    AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
    EventType: { ACTION_PRESS: 1, DISMISSED: 2 },
}));
jest.mock('../VakitSayacBildirimServisi', () => ({
    VakitSayacBildirimServisi: {
        getInstance: jest.fn().mockReturnValue({
            vakitSayaciniIptalEt: jest.fn().mockResolvedValue(undefined),
            yapilandirVePlanla: jest.fn().mockResolvedValue(undefined),
            yenidenPlanla: jest.fn().mockResolvedValue(undefined),
            tumSayacBildirimleriniTemizle: jest.fn().mockResolvedValue(undefined),
        }),
    },
}));
jest.mock('../../../core/utils/TarihYardimcisi', () => ({
  gunEkle: jest.fn((tarih: string, gun: number) => {
    // Basit timezone-safe implementasyon (test icin)
    const parcalar = tarih.split('-').map(Number);
    const d = new Date(parcalar[0], parcalar[1] - 1, parcalar[2] + gun);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }),
}));

const mockKazayaBorcEkle = jest.fn().mockResolvedValue({ basarili: true });
jest.mock('../../../data/local/LocalKazaServisi', () => ({
  localKazayaBorcEkle: (...a: unknown[]) => mockKazayaBorcEkle(...a),
}));

// ArkaplanMuhafizServisi mock singleton
const mockVakitBildirimleriniIptalEt = jest.fn().mockResolvedValue(undefined);
const mockVakitKilindisiniGeriAl = jest.fn().mockResolvedValue(undefined);
(ArkaplanMuhafizServisi.getInstance as jest.Mock).mockReturnValue({
  vakitBildirimleriniIptalEt: mockVakitBildirimleriniIptalEt,
  vakitKilindisiniGeriAl: mockVakitKilindisiniGeriAl,
});

import { BildirimServisi } from '../BildirimServisi';

// ==================== MODUL-YUKLEME ANINDA YAKALANAN HANDLER ====================
//
// BildirimServisi modulu yuklenirken (yukaridaki import) bir kez
// Notifications.setNotificationHandler({ handleNotification }) cagrilir.
// Bu cagri TUM testlerden ve beforeEach'teki jest.clearAllMocks()'tan ONCE,
// dosya degerlendirme aninda gerceklesir. handleNotification icindeki
// oncekiMuhafizBildirimleriniTemizle modul-yerel (export edilmemis) oldugundan
// ona ancak handler referansini burada yakalayarak ulasabiliriz.
// (clearAllMocks mock.calls'u sildigi icin testin icinde okumak mumkun degildir.)
const yakalananHandleNotification: (
  bildirim: { request: { identifier: string } }
) => Promise<unknown> = (Notifications.setNotificationHandler as jest.Mock).mock.calls[0][0]
  .handleNotification;

// ==================== YARDIMCI FONKSIYONLAR ====================

/**
 * Bildirim yanit nesnesi olustur (NotificationResponse mock)
 */
function muhafizYanitiOlustur(
  vakit: string,
  tarih: string,
  actionIdentifier: string = BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM,
  seviye: number = 2
) {
  const bildirimId = `${BILDIRIM_SABITLERI.ONEKLEME.MUHAFIZ}${tarih}${BILDIRIM_SABITLERI.ONEKLEME.VAKIT}${vakit}${BILDIRIM_SABITLERI.ONEKLEME.SEVIYE}${seviye}${BILDIRIM_SABITLERI.ONEKLEME.DAKIKA}30`;
  return {
    actionIdentifier,
    notification: {
      request: {
        identifier: bildirimId,
        content: {
          data: {
            tip: 'muhafiz',
            vakit,
            tarih,
            seviye,
          },
        },
      },
    },
  };
}

/**
 * Bildirim merkezi icin sahte bildirim nesnesi olustur
 */
function sunulanBildirimOlustur(id: string) {
  return {
    request: {
      identifier: id,
      content: { title: 'Test', body: 'Test', data: {} },
    },
    date: Date.now(),
  };
}

describe('kuyruktanGeriAl (saatteki "Geri al")', () => {
  const TARIH = '2026-10-13';
  const izYaz = (an: number) =>
    AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.KILDIM_IZI, JSON.stringify({ [TARIH]: { [NamazAdi.Ogle]: { an, kaynak: 'wear' } } }));
  beforeEach(() => jest.clearAllMocks());

  it('işareti kaldırır, hatırlatmayı yeniden kurar ve açık ekranı tazeler', async () => {
    await izYaz(1000);
    const callback = jest.fn();
    const servis = BildirimServisi.getInstance();
    servis.setOnKildimCallback(callback);
    await servis.kuyruktanGeriAl('ogle', TARIH, 2000);
    expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith(TARIH, NamazAdi.Ogle, false);
    expect(mockVakitKilindisiniGeriAl).toHaveBeenCalledWith('ogle', TARIH);
    expect(callback).toHaveBeenCalledWith(TARIH, NamazAdi.Ogle);
  });

  it('telefonda SONRADAN konmuş işarete dokunmaz (geç ulaşan geri alma)', async () => {
    await izYaz(3000);
    await BildirimServisi.getInstance().kuyruktanGeriAl('ogle', TARIH, 2000);
    expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    expect(mockVakitKilindisiniGeriAl).not.toHaveBeenCalled();
  });
});

// ==================== TEST SUITE ====================

describe('BildirimServisi', () => {
  let servis: BildirimServisi;

  beforeEach(async () => {
    jest.clearAllMocks();
    // Islenmis yanit kimligi DISKTE tutulur; testler birbirine sizmasin.
    await AsyncStorage.clear();
    // Singleton'u sifirla
    (BildirimServisi as any).instance = undefined;
    servis = BildirimServisi.getInstance();
  });

  // ==================== ARKA PLAN YANITI (Android, uygulama kapali) ====================

  describe('arkaplanYanitiniIsle (saatten / kapali uygulamadan "Kıldım")', () => {
    it('arka plan gorevi yukunu isler: namaz isaretlenir', async () => {
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);
      await servis.arkaplanYanitiniIsle(muhafizYanitiOlustur('ogle', '2026-02-13'));
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith('2026-02-13', NamazAdi.Ogle, true, undefined, undefined, 'bildirim', undefined);
    });

    it('veri JSON dizesi (dataString) olarak gelirse de cozulur', async () => {
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);
      const yanit = muhafizYanitiOlustur('ikindi', '2026-02-13');
      const { data } = yanit.notification.request.content;
      const yuk = {
        actionIdentifier: yanit.actionIdentifier,
        notification: { request: { identifier: yanit.notification.request.identifier, content: { dataString: JSON.stringify(data) } } },
      };
      await servis.arkaplanYanitiniIsle(yuk);
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith('2026-02-13', NamazAdi.Ikindi, true, undefined, undefined, 'bildirim', undefined);
    });

    it('NÖBETÇİ: arka planda islenen yanit acilista (yeni surec) TEKRAR islenmez — tekillestirme diskte', async () => {
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);
      const yanit = muhafizYanitiOlustur('aksam', '2026-02-13');
      await servis.arkaplanYanitiniIsle(yanit);
      // Headless surec bitti, uygulama acildi: bellek-ici koruma sifirlanir.
      (BildirimServisi as any).instance = undefined;
      const yeni = BildirimServisi.getInstance();
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(yanit);
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockReturnValue({ remove: jest.fn() });
      await yeni.baslatBildirimDinleyicisi();
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledTimes(1);
    });

    it('NÖBETÇİ: Android\'de "Kıldım" telefonu ÖNE ACMAZ (saatten basınca cepteki telefon acilmasin)', async () => {
      const { Platform } = require('react-native');
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);
      jest.replaceProperty(Platform, 'OS', 'android');
      await servis.baslatBildirimDinleyicisi();
      const secenek = (Notifications.setNotificationCategoryAsync as jest.Mock).mock.calls[0][1][0].options;
      expect(secenek.opensAppToForeground).toBe(false);
      jest.restoreAllMocks();
    });

    it('tanınmayan yuk sessizce yok sayilir', async () => {
      await servis.arkaplanYanitiniIsle({ notification: null });
      await servis.arkaplanYanitiniIsle(undefined);
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });
  });

  // ==================== COLD-START TESTLERI ====================

  describe('Cold-start bildirim yaniti isleme', () => {
    it('baslatBildirimDinleyicisi getLastNotificationResponseAsync cagirmali', async () => {
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();

      expect(Notifications.getLastNotificationResponseAsync).toHaveBeenCalledTimes(1);
    });

    it('cold-start yaniti varsa kildim aksiyonunu islemeli', async () => {
      const yanit = muhafizYanitiOlustur('ikindi', '2026-02-13');
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(yanit);
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      await servis.baslatBildirimDinleyicisi();

      // LocalNamazServisi guncellenmeli
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith(
        '2026-02-13',
        NamazAdi.Ikindi,
        true, undefined, undefined, 'bildirim', undefined
      );
    });

    it('cold-start yaniti yoksa (null) hicbir islem yapmamali', async () => {
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();

      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });

    it('cold-start hatasi diger islemleri engellemememeli', async () => {
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockRejectedValue(
        new Error('API hatasi')
      );

      // Hata firlatmamali
      await expect(servis.baslatBildirimDinleyicisi()).resolves.not.toThrow();

      // Listener yine de kaydedilmis olmali
      expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalled();
    });

    it('listener her zaman kaydedilmeli (cold-start sonucundan bagimsiz)', async () => {
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();

      expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
    });
  });

  // ==================== DEDUPLIKASYON TESTLERI ====================

  describe('Bildirim yaniti deduplikasyonu', () => {
    it('ayni yanit iki kez islenmemeli (cold-start + listener cift tetikleme)', async () => {
      const yanit = muhafizYanitiOlustur('ogle', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      // Listener callback'ini yakala
      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );

      // Cold-start yaniti ayarla
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(yanit);

      await servis.baslatBildirimDinleyicisi();

      // Cold-start ile 1 kez islendi
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledTimes(1);

      // Ayni yanit listener uzerinden tekrar gelirse
      await listenerCallback!(yanit);

      // Hala 1 kez (deduplicate edildi)
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledTimes(1);
    });

    it('farkli yanitlar ayri ayri islenmeli', async () => {
      const yanit1 = muhafizYanitiOlustur('ogle', '2026-02-13');
      const yanit2 = muhafizYanitiOlustur('ikindi', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();

      await listenerCallback!(yanit1);
      await listenerCallback!(yanit2);

      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledTimes(2);
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith(
        '2026-02-13', NamazAdi.Ogle, true, undefined, undefined, 'bildirim', undefined
      );
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith(
        '2026-02-13', NamazAdi.Ikindi, true, undefined, undefined, 'bildirim', undefined
      );
    });

    it('basarisiz islem sonrasi ayni yanit tekrar denenebilmeli', async () => {
      const yanit = muhafizYanitiOlustur('aksam', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();

      // Ilk deneme basarisiz (LocalNamazServisi hata firlatiyor)
      (LocalNamazServisi.localNamazDurumunuGuncelle as jest.Mock).mockRejectedValueOnce(
        new Error('AsyncStorage hatasi')
      );
      await listenerCallback!(yanit);

      // Ikinci deneme basarili
      (LocalNamazServisi.localNamazDurumunuGuncelle as jest.Mock).mockResolvedValueOnce(undefined);
      await listenerCallback!(yanit);

      // 2 kez cagirilmali (retry basarili)
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledTimes(2);
    });
  });

  // ==================== HEDEFLI BILDIRIM TEMIZLEME TESTLERI ====================

  describe('Vakit bazli bildirim temizleme (dismissAllNotificationsAsync kullanilmamali)', () => {
    it('sadece ilgili vaktin bildirimlerini kapatmali', async () => {
      const yanit = muhafizYanitiOlustur('ikindi', '2026-02-13');

      // Bildirim merkezinde farkli vakitlerin bildirimleri var
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ikindi_seviye_2_dk_30'),
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ikindi_seviye_3_dk_15'),
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_aksam_seviye_1_dk_45'),
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_yatsi_seviye_1_dk_60'),
      ]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      // Sadece ikindi bildirimleri dismiss edilmeli
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith(
        'muhafiz_2026-02-13_vakit_ikindi_seviye_2_dk_30'
      );
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith(
        'muhafiz_2026-02-13_vakit_ikindi_seviye_3_dk_15'
      );

      // Aksam ve yatsi bildirimleri dismiss edilMEMELI
      const dismissCalls = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls
        .map((c: any[]) => c[0]);
      expect(dismissCalls).not.toContain('muhafiz_2026-02-13_vakit_aksam_seviye_1_dk_45');
      expect(dismissCalls).not.toContain('muhafiz_2026-02-13_vakit_yatsi_seviye_1_dk_60');
    });

    it('dismissAllNotificationsAsync CAGIRILMAMALI', async () => {
      const yanit = muhafizYanitiOlustur('ogle', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_20'),
      ]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      expect(Notifications.dismissAllNotificationsAsync).not.toHaveBeenCalled();
    });

    it('bildirim merkezi bossa hata firlatmamali', async () => {
      const yanit = muhafizYanitiOlustur('imsak', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await expect(listenerCallback!(yanit)).resolves.not.toThrow();
    });

    it('dun tarihli eski bildirimler de temizlenmeli', async () => {
      const yanit = muhafizYanitiOlustur('imsak', '2026-02-14');

      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-02-14_vakit_imsak_seviye_2_dk_10'),
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_imsak_seviye_4_dk_2'), // dun
      ]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      // Hem bugun hem dun dismiss edilmeli
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith(
        'muhafiz_2026-02-14_vakit_imsak_seviye_2_dk_10'
      );
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith(
        'muhafiz_2026-02-13_vakit_imsak_seviye_4_dk_2'
      );
    });
  });

  // ==================== CALLBACK PATTERN TESTLERI ====================

  describe('Kildim callback pattern (circular dependency cozumu)', () => {
    it('callback ayarlanmissa kildim sonrasi cagrilmali', async () => {
      const mockCallback = jest.fn();
      servis.setOnKildimCallback(mockCallback);

      const yanit = muhafizYanitiOlustur('aksam', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      expect(mockCallback).toHaveBeenCalledWith('2026-02-13', NamazAdi.Aksam);
    });

    it('callback ayarlanmamissa hata firlatmamali', async () => {
      // Callback ayarlanmadi (null)
      const yanit = muhafizYanitiOlustur('ogle', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await expect(listenerCallback!(yanit)).resolves.not.toThrow();

      // LocalNamazServisi yine de guncellenmeli
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith(
        '2026-02-13', NamazAdi.Ogle, true, undefined, undefined, 'bildirim', undefined
      );
    });

    it('callback hata firlatirsa diger islemler devam etmeli', async () => {
      const mockCallback = jest.fn().mockImplementation(() => {
        throw new Error('Redux hatasi');
      });
      servis.setOnKildimCallback(mockCallback);

      const yanit = muhafizYanitiOlustur('yatsi', '2026-02-13');
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      // Callback cagrildi ama hataya ragmen bildirim iptal islemi de yapildi
      expect(mockCallback).toHaveBeenCalled();
      expect(mockVakitBildirimleriniIptalEt).toHaveBeenCalledWith('yatsi', '2026-02-13');
    });

    it('callback dogru tarih ve namazAdi ile cagrilmali (tum vakitler)', async () => {
      const mockCallback = jest.fn();
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);

      const vakitNamazEslesmeleri: [string, NamazAdi][] = [
        ['imsak', NamazAdi.Sabah],
        ['ogle', NamazAdi.Ogle],
        ['ikindi', NamazAdi.Ikindi],
        ['aksam', NamazAdi.Aksam],
        ['yatsi', NamazAdi.Yatsi],
      ];

      for (const [vakit, beklenenNamaz] of vakitNamazEslesmeleri) {
        // Her iterasyonda singleton'u sifirla
        (BildirimServisi as any).instance = undefined;
        const yeniServis = BildirimServisi.getInstance();
        yeniServis.setOnKildimCallback(mockCallback);
        mockCallback.mockClear();

        const yanit = muhafizYanitiOlustur(vakit, '2026-02-13');
        let listenerCallback: Function;
        (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
          (cb: Function) => {
            listenerCallback = cb;
            return { remove: jest.fn() };
          }
        );
        (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

        await yeniServis.baslatBildirimDinleyicisi();
        await listenerCallback!(yanit);

        expect(mockCallback).toHaveBeenCalledWith('2026-02-13', beklenenNamaz);
      }
    });
  });

  // ==================== MUHAFIZ BILDIRIMI FILTRELEME TESTLERI ====================

  describe('Nafile "Kıldım" (issue #273)', () => {
    const nafileYaniti = (tur: string, tarih: string, aksiyon: string = BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM) => ({
      actionIdentifier: aksiyon,
      notification: {
        request: {
          identifier: `nafile_${tarih}_${tur}_120`,
          content: { data: { tip: 'nafile', tur, tarih } },
        },
      },
    });

    it('yalnız o nafilenin kalan hatırlatmalarını iptal eder; FARZ kaydı YAZILMAZ', async () => {
      await servis.arkaplanYanitiniIsle(nafileYaniti('kusluk', '2026-02-13'));
      expect(mockNafileKildimIsle).toHaveBeenCalledWith('2026-02-13', 'kusluk');
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });

    it('Kıldım dışı eylem ve geçersiz tür yok sayılır', async () => {
      await servis.arkaplanYanitiniIsle(nafileYaniti('kusluk', '2026-02-13', 'expo.modules.notifications.actions.DEFAULT'));
      await servis.arkaplanYanitiniIsle(nafileYaniti('ogle', '2026-02-13'));
      expect(mockNafileKildimIsle).not.toHaveBeenCalled();
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });

    it('aynı yanıt iki kez işlenmez (tekilleştirme diskte)', async () => {
      await servis.arkaplanYanitiniIsle(nafileYaniti('teheccud', '2026-02-12'));
      (BildirimServisi as unknown as { instance?: BildirimServisi }).instance = undefined;
      await BildirimServisi.getInstance().arkaplanYanitiniIsle(nafileYaniti('teheccud', '2026-02-12'));
      expect(mockNafileKildimIsle).toHaveBeenCalledTimes(1);
    });
  });

  describe('Muhafiz olmayan bildirim yanitlari', () => {
    it('tip muhafiz degilse hicbir islem yapmamali', async () => {
      const yanit = {
        actionIdentifier: BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM,
        notification: {
          request: {
            identifier: 'vakit_bildirim_ogle',
            content: {
              data: { tip: 'vakit_bildirim', vakit: 'ogle', tarih: '2026-02-13' },
            },
          },
        },
      };

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });

    it('vakit veya tarih eksikse islem yapmamali', async () => {
      const yanitEksikVakit = {
        actionIdentifier: BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM,
        notification: {
          request: {
            identifier: 'muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_30',
            content: {
              data: { tip: 'muhafiz', tarih: '2026-02-13' }, // vakit yok
            },
          },
        },
      };

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanitEksikVakit);

      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });

    it('gecersiz vakit adinda islem yapmamali', async () => {
      const yanit = {
        actionIdentifier: BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM,
        notification: {
          request: {
            identifier: 'muhafiz_2026-02-13_vakit_gecersiz_seviye_2_dk_30',
            content: {
              data: { tip: 'muhafiz', vakit: 'gecersiz', tarih: '2026-02-13' },
            },
          },
        },
      };

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });
  });

  // ==================== KILDIM AKSIYON ISLEM SIRASI TESTLERI ====================

  describe('Kildim aksiyonu islem sirasi', () => {
    // Üretim sözleşmesi (kildimAksiyonunuIsle):
    //   1) Namaz durumu AsyncStorage'a yazılır (localNamazDurumunuGuncelle) — await edilir
    //   2) SONRA presentation katmanı callback ile bilgilendirilir (onKildimCallback)
    //   3) SONRA temizleme yapılır: vakitKilindiTemizle içinde
    //      vakitBildirimleriniIptalEt + dismissNotificationAsync Promise.allSettled ile
    //      EŞZAMANLI (paralel) koşar → bu ikisinin BİRBİRİNE GÖRE tamamlanma sırası
    //      bir sözleşme DEĞİLDİR, sadece ikisinin de çağrılması garanti edilir.
    it('AsyncStorage callback\'ten, callback ise her iki temizlemeden ÖNCE çalışır (paralel temizlemede sıra iddia edilmez)', async () => {
      const mockCallback = jest.fn();
      servis.setOnKildimCallback(mockCallback);

      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_20'),
      ]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(muhafizYanitiOlustur('ogle', '2026-02-13'));

      // Tüm sözleşme adımları tam olarak bir kez gerçekleşmeli
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledTimes(1);
      expect(mockCallback).toHaveBeenCalledTimes(1);
      expect(mockVakitBildirimleriniIptalEt).toHaveBeenCalledTimes(1);
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledTimes(1);

      // jest invocationCallOrder ile çağrı sırasını mikrotask zamanlamasına
      // bağlı kalmadan doğrula (her mock çağrısı için artan global bir sıra numarası)
      const guncelleOrder = (LocalNamazServisi.localNamazDurumunuGuncelle as jest.Mock).mock
        .invocationCallOrder[0];
      const callbackOrder = mockCallback.mock.invocationCallOrder[0];
      const iptalOrder = mockVakitBildirimleriniIptalEt.mock.invocationCallOrder[0];
      const dismissOrder = (Notifications.dismissNotificationAsync as jest.Mock).mock
        .invocationCallOrder[0];

      // Sözleşme 1: namaz AsyncStorage'a yazılması, callback'ten ÖNCE olmalı
      // (UI, kalıcı yazma başarılı olmadan tetiklenmemeli)
      expect(guncelleOrder).toBeLessThan(callbackOrder);

      // Sözleşme 2: callback, temizleme işlemlerinin İKİSİNDEN de ÖNCE başlamalı
      // (önce kullanıcıya/UI'ya kıldı bilgisi, sonra arka temizlik)
      expect(callbackOrder).toBeLessThan(iptalOrder);
      expect(callbackOrder).toBeLessThan(dismissOrder);

      // bildirim_iptal ve dismiss Promise.allSettled ile paraleldir;
      // aralarında sıra İDDİA EDİLMEZ — davranış-koruyan refactor'larda
      // (allSettled sırası değişse bile) test kırılmamalı.
    });

    it('AsyncStorage yazımı başarısız olursa callback ve temizleme HİÇ çalışmamalı (kısmi tamamlama olmaz)', async () => {
      // Üretim: localNamazDurumunuGuncelle throw ederse hata kildimAksiyonunuIsle'de
      // yakalanıp yukarı iletilir; callback ve vakitKilindiTemizle'ye HİÇ ulaşılmaz.
      const mockCallback = jest.fn();
      servis.setOnKildimCallback(mockCallback);

      // Once: yalnızca bu test içindeki tek guncelle çağrısını reddet,
      // sonraki testlere sızmaması için mockRejectedValueOnce kullan
      (LocalNamazServisi.localNamazDurumunuGuncelle as jest.Mock).mockRejectedValueOnce(
        new Error('AsyncStorage yazma hatasi')
      );
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_20'),
      ]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      // bildirimYanitiniIsle hatayı yutar (retry için yanitId set edilmez), çökmemeli
      await expect(listenerCallback!(muhafizYanitiOlustur('ogle', '2026-02-13'))).resolves
        .not.toThrow();

      // Kalıcı yazma başarısızsa hiçbir alt adım çalıştırılmamalı
      expect(mockCallback).not.toHaveBeenCalled();
      expect(mockVakitBildirimleriniIptalEt).not.toHaveBeenCalled();
      expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalled();
    });
  });

  // ==================== KATEGORI TESTLERI ====================

  describe('Sahur bildirimi', () => {
    const sahurYaniti = (aksiyon: string) => ({
      actionIdentifier: aksiyon,
      notification: {
        request: { identifier: 'oruc_sahur_2026-02-13_1', content: { data: { tip: 'oruc_sahur', tarih: '2026-02-13' } } },
      },
    });

    it('"Teheccüdü kıldım" nafileyi önceki namaz gününe yazar, farz sabaha dokunmaz', async () => {
      await servis.arkaplanYanitiniIsle(sahurYaniti(BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM));
      expect(mockNafileKildimIsle).toHaveBeenCalledWith('2026-02-12', 'teheccud');
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });

    it('"Nasıl kılınır" hiçbir kayıt yazmaz', async () => {
      await servis.arkaplanYanitiniIsle(sahurYaniti(BILDIRIM_SABITLERI.AKSIYONLAR.NASIL_KILINIR));
      expect(mockNafileKildimIsle).not.toHaveBeenCalled();
    });
  });

  describe('Bildirim kategorisi ayarlari', () => {
    it('iPhone\'da da "Kıldım" uygulamayı açmaz (yanıtı native BildirimKildimAboneligi kuyruğa yazar)', async () => {
      const { Platform } = require('react-native');
      jest.replaceProperty(Platform, 'OS', 'ios');
      await servis.baslatBildirimDinleyicisi();

      expect(Notifications.setNotificationCategoryAsync).toHaveBeenCalledWith(
        BILDIRIM_SABITLERI.KATEGORI.MUHAFIZ,
        expect.arrayContaining([
          expect.objectContaining({
            identifier: BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM,
            options: expect.objectContaining({
              opensAppToForeground: false,
            }),
          }),
        ])
      );
      jest.restoreAllMocks();
    });
  });

  describe('sayacKildimIsle (notifee sayac "Kıldım")', () => {
    it('sayac_<tarih>_<vakit> ID\'sini ayrıştırıp namazı işaretler', async () => {
      await servis.sayacKildimIsle('sayac_2026-02-15_ogle');
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith(
        '2026-02-15',
        NamazAdi.Ogle,
        true, undefined, undefined, 'sayac', undefined
      );
    });

    it('sayac_ önekiyle başlamayan ID yok sayılır', async () => {
      await servis.sayacKildimIsle('iftar_sayac_2026-02-15');
      expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
    });
  });

  // ==================== HANDLER: ONCEKI MUHAFIZ BILDIRIMI TEMIZLEME ====================
  //
  // setNotificationHandler.handleNotification, yeni bir muhafiz bildirimi
  // gosterilmeden once oncekiMuhafizBildirimleriniTemizle'yi cagirir.
  // Bu fonksiyon SADECE ayni vakit onekine sahip ESKI bildirimleri dismiss eder;
  // farkli vakitleri korur ve gelmekte olan yeni bildirimin KENDISINI dismiss ETMEZ.
  // (Aksi halde bildirimler yiginlanir veya yeni bildirim kendini iptal eder.)
  describe('Handler: onceki muhafiz bildirimlerini temizleme (spam onleme)', () => {
    it('ayni vaktin eskisini dismiss eder, farkli vakti korur, yeni bildirimi dismiss ETMEZ', async () => {
      const yeniBildirimId = 'muhafiz_2026-02-13_vakit_ikindi_seviye_3_dk_15';

      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        // Ayni vaktin (ikindi) eski bildirimi -> dismiss EDILMELI
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ikindi_seviye_2_dk_30'),
        // Yeni gelen bildirimin kendisi -> dismiss EDILMEMELI (identifier === yeniBildirimId)
        sunulanBildirimOlustur(yeniBildirimId),
        // Farkli vakit (aksam) -> KORUNMALI
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_aksam_seviye_1_dk_45'),
        // Farkli vakit (yatsi) -> KORUNMALI
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_yatsi_seviye_1_dk_60'),
      ]);

      const sonuc = await yakalananHandleNotification({
        request: { identifier: yeniBildirimId },
      });

      // Handler dogru sunum bayraklarini dondurmeli (muhafiz akisi calismis)
      expect(sonuc).toEqual(
        expect.objectContaining({ shouldShowBanner: true, shouldPlaySound: true })
      );

      const dismissCalls = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls
        .map((c: any[]) => c[0]);

      // Ayni vaktin eskisi dismiss edilmeli
      expect(dismissCalls).toContain('muhafiz_2026-02-13_vakit_ikindi_seviye_2_dk_30');
      // Yeni bildirimin kendisi dismiss EDILMEMELI
      expect(dismissCalls).not.toContain(yeniBildirimId);
      // Farkli vakitler korunmali
      expect(dismissCalls).not.toContain('muhafiz_2026-02-13_vakit_aksam_seviye_1_dk_45');
      expect(dismissCalls).not.toContain('muhafiz_2026-02-13_vakit_yatsi_seviye_1_dk_60');
      // Toplamda sadece 1 dismiss (yalniz ikindi eskisi)
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledTimes(1);
    });

    it('NOBETCI (plan §4.5): yatis tekrari muhafizin AYNI gunku yatsi uyarisini KAPATMAZ (ve tersi)', async () => {
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_yatsi_seviye_1_dk_45'),
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_yatsi_yatis'),
      ]);
      await yakalananHandleNotification({ request: { identifier: 'muhafiz_2026-02-13_vakit_yatsi_yatis_20' } });
      let kapatilan = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls.map((c: unknown[]) => c[0]);
      // Yatisin onceki tetigi yerini yeniye birakir; muhafizin yatsi uyarisi DURUR.
      expect(kapatilan).toEqual(['muhafiz_2026-02-13_vakit_yatsi_yatis']);

      (Notifications.dismissNotificationAsync as jest.Mock).mockClear();
      await yakalananHandleNotification({ request: { identifier: 'muhafiz_2026-02-13_vakit_yatsi_seviye_2_dk_25' } });
      kapatilan = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls.map((c: unknown[]) => c[0]);
      expect(kapatilan).toEqual(['muhafiz_2026-02-13_vakit_yatsi_seviye_1_dk_45']);
    });

    it('muhafiz olmayan bir bildirimde temizleme YAPMAZ (getPresentedNotificationsAsync cagrilmaz)', async () => {
      // muhafiz_ onekiyle baslamayan bir bildirim -> oncekiMuhafizBildirimleriniTemizle atlanir
      const sonuc = await yakalananHandleNotification({
        request: { identifier: 'vakit_sayac_v2_2026-02-13_ogle' },
      });

      expect(Notifications.getPresentedNotificationsAsync).not.toHaveBeenCalled();
      expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalled();
      // Bildirim yine de gosterilmeli
      expect(sonuc).toEqual(
        expect.objectContaining({ shouldShowBanner: true })
      );
    });
  });

  // ==================== ESKI MUHAFIZ BILDIRIMLERINI TEMIZLEME (GRUP BASINA 1) ====================
  //
  // sunulanEskiMuhafizBildirimleriniTemizle vakit onekine ("muhafiz_TARIH_vakit_VAKIT",
  // seviye/dk ekleri HARIC) gore gruplar; b.date'e gore buyukten kucuge siralar ve
  // SADECE en yeni (en buyuk date) bildirimi tutar, daha eskileri dismiss eder.
  // Onek TARIHI icerdiginden ayni gun + ayni vaktin escalation kademeleri
  // (seviye 2/dk 30, seviye 3/dk 15, seviye 4/dk 2) ayni grupta toplanir.
  describe('sunulanEskiMuhafizBildirimleriniTemizle', () => {
    it('ayni gun+vaktin 3 escalation bildiriminden yalniz en yenisini (en buyuk date) tutar', async () => {
      // Ayni vakit oneki (muhafiz_2026-02-13_vakit_ogle), farkli seviye/dk ekleri.
      // date alanini deterministik ez: en yeni gosterilen kademe = en buyuk date.
      const seviye2 = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_30'), date: 100 };
      const seviye3 = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_3_dk_15'), date: 200 };
      const seviye4 = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_4_dk_2'), date: 300 };

      // Karisik sirayla ver (siralamanin kodda yapildigini ispatla)
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        seviye3,
        seviye4,
        seviye2,
      ]);

      await servis.sunulanEskiMuhafizBildirimleriniTemizle();

      const dismissCalls = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls
        .map((c: any[]) => c[0]);

      // En yeni (date=300, seviye 4) korunmali
      expect(dismissCalls).not.toContain('muhafiz_2026-02-13_vakit_ogle_seviye_4_dk_2');
      // Iki eski kademe dismiss edilmeli
      expect(dismissCalls).toContain('muhafiz_2026-02-13_vakit_ogle_seviye_3_dk_15');
      expect(dismissCalls).toContain('muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_30');
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledTimes(2);
    });

    it('yatis/muhasebe KENDI grubunda: muhafizin yatsi grubunu bolmez; yatis tekrarlari tek kalir', async () => {
      const muhafiz = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_yatsi_seviye_1_dk_45'), date: 100 };
      const yatis1 = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_yatsi_yatis'), date: 200 };
      const yatis2 = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_yatsi_yatis_20'), date: 300 };
      const coklu1 = { ...sunulanBildirimOlustur('muhasebe_2026-02-13'), date: 210 };
      const coklu2 = { ...sunulanBildirimOlustur('muhasebe_2026-02-13_10'), date: 310 };
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([muhafiz, yatis2, yatis1, coklu2, coklu1]);

      await servis.sunulanEskiMuhafizBildirimleriniTemizle();

      const kapatilan = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls.map((c: unknown[]) => c[0]);
      expect(kapatilan.sort()).toEqual(['muhafiz_2026-02-13_vakit_yatsi_yatis', 'muhasebe_2026-02-13']);
    });

    it('farkli vakitleri ayri gruplar; tek elemanli gruba ve muhafiz olmayana dokunmaz', async () => {
      // ogle: iki kademe (eski dismiss, yeni tut)
      const ogleEski = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_30'), date: 100 };
      const ogleYeni = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_3_dk_15'), date: 200 };
      // ikindi: tek eleman -> dokunulmamali
      const ikindiTek = { ...sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ikindi_seviye_2_dk_30'), date: 150 };
      // Muhafiz olmayan bir bildirim -> hic dokunulmamali (gruplama disinda kalir)
      const sayac = { ...sunulanBildirimOlustur('vakit_sayac_v2_2026-02-13_ogle'), date: 999 };

      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        ogleYeni,
        ogleEski,
        ikindiTek,
        sayac,
      ]);

      await servis.sunulanEskiMuhafizBildirimleriniTemizle();

      const dismissCalls = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls
        .map((c: any[]) => c[0]);

      // ogle grubunda yalniz en eskisi dismiss
      expect(dismissCalls).toEqual(['muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_30']);
      // ikindi tek elemanli grup -> dokunulmaz; yeni ogle ve sayac korunur
      expect(dismissCalls).not.toContain('muhafiz_2026-02-13_vakit_ikindi_seviye_2_dk_30');
      expect(dismissCalls).not.toContain('vakit_sayac_v2_2026-02-13_ogle');
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledTimes(1);
    });
  });

  // ==================== GUN/AY SINIRINDA DUN-TARIHLI TEMIZLEME ====================
  //
  // vakitBildirimleriniKapat, hem bugunun hem de gunEkle(tarih, -1) ile
  // hesaplanan DUNUN ayni vakit bildirimlerini dismiss eder. Ay sinirini
  // gecen tarihlerde (ornek: 2026-03-01 -> 2026-02-28) dun onekinin dogru
  // hesaplandigi ve eski bildirimin temizlendigi dogrulanir.
  // Not: bu dosyada gunEkle, timezone-safe (yerel Date kurucusu) bir mock'la
  // degistirildigi icin ay/yil sinir aritmetigi mock uzerinden dogrulanir;
  // gercek gunEkle implementasyonunun sinir dogrulugu TarihYardimcisi.test.ts'e aittir.
  describe('Ay sinirinda dun-tarihli muhafiz bildirimi temizleme', () => {
    it('tarih ayin ilk gunuyse (2026-03-01) dunun (2026-02-28) bildirimini de temizler', async () => {
      const yanit = muhafizYanitiOlustur('imsak', '2026-03-01');

      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-03-01_vakit_imsak_seviye_2_dk_10'), // bugun
        sunulanBildirimOlustur('muhafiz_2026-02-28_vakit_imsak_seviye_4_dk_2'), // dun (onceki ay)
        // Ayni gunun farkli vakti -> KORUNMALI (imsak temizleniyor)
        sunulanBildirimOlustur('muhafiz_2026-03-01_vakit_ogle_seviye_1_dk_45'),
      ]);

      let listenerCallback: Function;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
        (cb: Function) => {
          listenerCallback = cb;
          return { remove: jest.fn() };
        }
      );
      (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);

      await servis.baslatBildirimDinleyicisi();
      await listenerCallback!(yanit);

      const dismissCalls = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls
        .map((c: any[]) => c[0]);

      // Bugun (mart 1) imsak temizlenmeli
      expect(dismissCalls).toContain('muhafiz_2026-03-01_vakit_imsak_seviye_2_dk_10');
      // Dun (subat 28) imsak da temizlenmeli — ay sinir aritmetigi dogru olmali
      expect(dismissCalls).toContain('muhafiz_2026-02-28_vakit_imsak_seviye_4_dk_2');
      // Ayni gunun farkli vakti korunmali
      expect(dismissCalls).not.toContain('muhafiz_2026-03-01_vakit_ogle_seviye_1_dk_45');
    });
  });

  // ==================== vakitKilindiTemizle HATA IZOLASYONU ====================
  //
  // vakitKilindiTemizle alt temizleme islemlerini Promise.allSettled ile kosar.
  // Biri (or. ArkaplanMuhafizServisi.vakitBildirimleriniIptalEt) reject etse bile
  // digerleri (vakit sayaci iptali + bildirim merkezinden dismiss) calismali ve
  // metodun kendisi throw ETMEMELI. 'bir temizleme cokerse digerleri etkilenmesin'.
  describe('vakitKilindiTemizle hata izolasyonu (Promise.allSettled)', () => {
    it('ArkaplanMuhafizServisi.vakitBildirimleriniIptalEt reject etse de sayac iptali + dismiss calisir, throw olmaz', async () => {
      // ArkaplanMuhafiz iptali bu cagride reddetsin
      mockVakitBildirimleriniIptalEt.mockRejectedValueOnce(new Error('muhafiz iptal hatasi'));

      // VakitSayac mock instance'ini yakala (calisip calismadigini dogrulamak icin)
      const vakitSayacInstance = (
        VakitSayacBildirimServisi.getInstance as jest.Mock
      )();
      const mockSayacIptal = vakitSayacInstance.vakitSayaciniIptalEt as jest.Mock;
      mockSayacIptal.mockClear();

      // Bildirim merkezinde dismiss edilecek aktif bir bildirim olsun
      (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
        sunulanBildirimOlustur('muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_20'),
      ]);

      // Metot kendisi reject ETMEMELI
      await expect(servis.vakitKilindiTemizle('ogle', '2026-02-13')).resolves.toBeUndefined();

      // Muhafiz iptali cagrildi (ve reddetti) — yine de. Tarih = isaretlenen namaz gunu (bugun DEGIL).
      expect(mockVakitBildirimleriniIptalEt).toHaveBeenCalledWith('ogle', '2026-02-13');
      // Sayac iptali izole sekilde calisti
      expect(mockSayacIptal).toHaveBeenCalledWith('ogle', '2026-02-13');
      // Bildirim merkezindeki ogle bildirimi yine de dismiss edildi
      expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith(
        'muhafiz_2026-02-13_vakit_ogle_seviye_2_dk_20'
      );
    });
  });
});

// ==================== ESKİ ERTELE (göç) + GÜN SONU MUHASEBESİ (#290) ====================

describe('BildirimServisi — eski Ertele ve muhasebe eylemleri', () => {
  let servis: BildirimServisi;

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    (BildirimServisi as unknown as { instance?: unknown }).instance = undefined;
    servis = BildirimServisi.getInstance();
    (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);
    mockKazayaBorcEkle.mockResolvedValue({ basarili: true });
  });

  const yuk = (kimlik: string, eylem: string, data: Record<string, unknown>, date = 1000) => ({
    actionIdentifier: eylem,
    notification: { date, request: { identifier: kimlik, content: { title: 'Başlık', body: 'Gövde', data } } },
  });

  it('GÖÇ: güncelleme öncesi bildirimdeki "Ertele" yalnız bildirimi kapatır — erteleme kurulmaz, namaz İŞARETLENMEZ', async () => {
    await servis.arkaplanYanitiniIsle(
      yuk('muhafiz_2026-10-13_vakit_ogle_seviye_1_dk_45', 'ertele_10', { tip: 'muhafiz', vakit: 'ogle', tarih: '2026-10-13' })
    );
    await servis.arkaplanYanitiniIsle(
      yuk('muhafiz_2026-10-13_vakit_ogle_ertele', 'ertele_20', { tip: 'muhafiz', vakit: 'ogle', tarih: '2026-10-13' })
    );
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('muhafiz_2026-10-13_vakit_ogle_seviye_1_dk_45');
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('muhafiz_2026-10-13_vakit_ogle_ertele');
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
  });

  it('yatış hatırlatmasındaki "Kıldım" yatsıyı işaretler', async () => {
    await servis.arkaplanYanitiniIsle(
      yuk('muhafiz_2026-10-13_vakit_yatsi_yatis', BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM, { tip: 'yatis', vakit: 'yatsi', tarih: '2026-10-13' })
    );
    expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith('2026-10-13', NamazAdi.Yatsi, true, undefined, undefined, 'bildirim', undefined);
  });

  it('gün sonu ve gece sorusundaki "Kıldım" vakti KENDİ gününe işaretler ve o günün sorularını kapatır', async () => {
    const sorular = ['gun_sonu_hatirlatici_2026-10-13', 'gun_sonu_hatirlatici_gece_2026-10-13', 'gun_sonu_hatirlatici_2026-10-14'];
    (Notifications.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue(
      sorular.map((identifier) => ({ request: { identifier, content: { data: {} } } }))
    );
    await servis.arkaplanYanitiniIsle(
      yuk(sorular[0], BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM, { tip: 'gunSonu', vakit: 'yatsi', tarih: '2026-10-13' })
    );
    expect(LocalNamazServisi.localNamazDurumunuGuncelle).toHaveBeenCalledWith('2026-10-13', NamazAdi.Yatsi, true, undefined, undefined, 'bildirim', undefined);
    const kapanan = (Notifications.dismissNotificationAsync as jest.Mock).mock.calls.map((c) => c[0]);
    expect(kapanan).toEqual(expect.arrayContaining(sorular.slice(0, 2)));
    expect(kapanan).not.toContain(sorular[2]);
  });

  it('muhasebedeki "Kazaya ekle" eksik vakti kaza defterine ekler ve UI\'ı bilgilendirir', async () => {
    const cb = jest.fn();
    servis.setOnKazaEklendiCallback(cb);
    await servis.arkaplanYanitiniIsle(
      yuk('muhafiz_2026-10-13_vakit_ogle_muhasebe', BILDIRIM_SABITLERI.AKSIYONLAR.KAZAYA_EKLE, {
        tip: 'muhasebe',
        tarih: '2026-10-13',
        vakit: 'ogle',
        kazayaEklenebilir: ['ogle'],
      })
    );
    expect(mockKazayaBorcEkle).toHaveBeenCalledWith([{ gun: '2026-10-13', vakit: 'ogle' }]);
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('muhafiz_2026-10-13_vakit_ogle_muhasebe');
    expect(cb).toHaveBeenCalled();
    // Kazaya eklemek namazı "kıldım" yapmaz.
    expect(LocalNamazServisi.localNamazDurumunuGuncelle).not.toHaveBeenCalled();
  });

  it('"Kazaya ekle" aynı yanıt ikinci kez gelirse (açılış) TEKRAR eklemez', async () => {
    const y = yuk('muhafiz_2026-10-13_vakit_ogle_muhasebe', BILDIRIM_SABITLERI.AKSIYONLAR.KAZAYA_EKLE, {
      tip: 'muhasebe',
      tarih: '2026-10-13',
      kazayaEklenebilir: ['ogle'],
    });
    await servis.arkaplanYanitiniIsle(y);
    await servis.arkaplanYanitiniIsle(y);
    expect(mockKazayaBorcEkle).toHaveBeenCalledTimes(1);
  });

  it('kategoriler: muhafız yalnız "Kıldım"; eski ertele kategorileri yalnız "Kıldım" ile yeniden tanımlanır; muhasebe (tek/çoklu)', async () => {
    (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);
    await servis.baslatBildirimDinleyicisi();
    const kategoriler = Object.fromEntries(
      (Notifications.setNotificationCategoryAsync as jest.Mock).mock.calls.map((c) => [c[0], c[1]])
    );
    const kimlikler = (ad: string) => kategoriler[ad].map((a: { identifier: string }) => a.identifier);
    expect(kimlikler('muhafiz_category')).toEqual(['kildim_action']);
    expect(kimlikler('muhafiz_ertele1_category')).toEqual(['kildim_action']);
    expect(kimlikler('muhafiz_ertele2_category')).toEqual(['kildim_action']);
    // Hiçbir kategoride ertele düğmesi YOK (sahip kararı 2026-10-19).
    for (const eylemler of Object.values(kategoriler) as Array<Array<{ identifier: string }>>) {
      expect(eylemler.some((a) => a.identifier.startsWith('ertele'))).toBe(false);
    }
    expect(kategoriler.muhasebe_tek_category.map((a: { identifier: string }) => a.identifier)).toEqual(['kildim_action', 'kazaya_ekle_action']);
    expect(kategoriler.muhasebe_coklu_category[0].options.opensAppToForeground).toBe(true);
  });
});
