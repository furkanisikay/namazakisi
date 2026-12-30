/**
 * Adim onizlemesi — MOD BASINA hangi seslerin calacagi ve SIRASI.
 *
 * Native TTS koprusu (`requireNativeModule`) jest'te yoktur → mock zorunlu
 * (AGENTS.md tuzagi). Ses calar da mock'lanir ki cagri sayisi olculebilsin.
 */
const mockPlanlaAnons = jest.fn();
const mockIptalEtAnons = jest.fn();
jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
  planlaAnons: (...args: unknown[]) => mockPlanlaAnons(...args),
  iptalEtAnons: (...args: unknown[]) => mockIptalEtAnons(...args),
}));

const mockBildirimSesiniCal = jest.fn().mockResolvedValue(undefined);
// `bitisiniBekle` GERCEKTE sesin bitisini yoklar (ust sinirli). Testte aninda
// coz: olculen sey SIRA (once ses, sonra anons), bekleme suresi degil.
const mockBitisiniBekle = jest.fn().mockResolvedValue(undefined);
jest.mock('../OnizlemeSesServisi', () => ({
  OnizlemeSesServisi: {
    bildirimSesiniCal: (...args: unknown[]) => mockBildirimSesiniCal(...args),
    bitisiniBekle: (...args: unknown[]) => mockBitisiniBekle(...args),
    temizle: jest.fn(),
  },
}));

import {
  adimiOnizle,
  anonsuOnizle,
  onizlemeyiBitir,
  ONIZLEME_ANONS_ID,
  ONIZLEME_GECIKMESI_MS,
  BILDIRIM_SONRASI_ANONS_GECIKMESI_MS,
} from '../AnonsOnizlemeServisi';

const METIN = 'İkindi vakti çıkıyor, son 10 dakika.';

/** planlaAnons(id, zaman, metin) → butona basildiktan sonraki gecikme (ms). */
const anonsGecikmesi = () => mockPlanlaAnons.mock.calls[0][1] - Date.now();

describe('onizlemeyiBitir (ekran kapanınca)', () => {
  beforeEach(() => {
    onizlemeyiBitir();
    jest.clearAllMocks();
  });

  it('zil sesi beklenirken kapanırsa okuma hiç başlamaz', async () => {
    let zilBitti!: () => void;
    mockBitisiniBekle.mockReturnValueOnce(new Promise<void>((c) => { zilBitti = c; }));
    const suren = adimiOnizle({ kanallar: { bildirim: true, sesli: true }, bildirimSesi: 'can', cozulmusMetin: METIN });
    await new Promise((c) => setTimeout(c, 0));
    onizlemeyiBitir();
    zilBitti();
    await suren;
    expect(mockPlanlaAnons).not.toHaveBeenCalled();
  });

  it('kurulmuş okumayı iptal eder; okuma yoksa hiçbir şeye dokunmaz', () => {
    onizlemeyiBitir();
    expect(mockIptalEtAnons).not.toHaveBeenCalled();
    anonsuOnizle(METIN);
    onizlemeyiBitir();
    expect(mockIptalEtAnons).toHaveBeenCalledWith(ONIZLEME_ANONS_ID);
  });
});

describe('adimiOnizle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("hicbir kanal acik degilse hicbir sey calmaz", async () => {
    await adimiOnizle({ kanallar: {}, bildirimSesi: 'can', cozulmusMetin: METIN });

    expect(mockBildirimSesiniCal).not.toHaveBeenCalled();
    expect(mockPlanlaAnons).not.toHaveBeenCalled();
  });

  it("'bildirim' modunda YALNIZ bildirim sesi calar (TTS yok)", async () => {
    await adimiOnizle({ kanallar: { bildirim: true }, bildirimSesi: 'melodi', cozulmusMetin: METIN });

    expect(mockBildirimSesiniCal).toHaveBeenCalledWith('melodi');
    expect(mockPlanlaAnons).not.toHaveBeenCalled();
  });

  it("yalniz SESLI kanal acikken YALNIZ TTS calar (bildirim sesi yok)", async () => {
    await adimiOnizle({ kanallar: { sesli: true }, bildirimSesi: 'can', cozulmusMetin: METIN });

    expect(mockBildirimSesiniCal).not.toHaveBeenCalled();
    expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
    const [id, , metin] = mockPlanlaAnons.mock.calls[0];
    expect(id).toBe(ONIZLEME_ANONS_ID);
    expect(metin).toBe(METIN);
  });

  it("iki kanal da acikken IKISI DE calar; anons bildirim sesinin ARDINDAN gelir", async () => {
    await adimiOnizle({ kanallar: { bildirim: true, sesli: true }, bildirimSesi: 'alarm', cozulmusMetin: METIN });

    expect(mockBildirimSesiniCal).toHaveBeenCalledWith('alarm');
    expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);
    // ANONS SESIN BITISINI BEKLER — sabit pay DEGIL. Sabit 1800 ms'lik eski
    // gerekce ("palet sesleri kisa") palet kalkinca gecersizlesti: kullanici
    // 3 dakikalik bir muzik secebilir ve anons ustune binerdi.
    expect(mockBitisiniBekle).toHaveBeenCalledWith('alarm');
    expect(anonsGecikmesi()).toBeCloseTo(BILDIRIM_SONRASI_ANONS_GECIKMESI_MS, -2);
  });

  it("bekleme yalniz-TTS'te YAPILMAZ (beklenecek bir ses yok)", async () => {
    await adimiOnizle({ kanallar: { sesli: true }, bildirimSesi: 'can', cozulmusMetin: METIN });

    expect(mockBitisiniBekle).not.toHaveBeenCalled();
  });

  it("yalniz-TTS'te gecikme kisa tutulur (gereksiz sessizlik olmasin)", async () => {
    await adimiOnizle({ kanallar: { sesli: true }, bildirimSesi: 'can', cozulmusMetin: METIN });

    expect(anonsGecikmesi()).toBeCloseTo(ONIZLEME_GECIKMESI_MS, -2);
  });

  it("SESLI kanal acik ama metin bossa konusma yapilmaz", async () => {
    await adimiOnizle({ kanallar: { sesli: true }, bildirimSesi: 'can', cozulmusMetin: '   ' });

    expect(mockPlanlaAnons).not.toHaveBeenCalled();
    expect(mockBildirimSesiniCal).not.toHaveBeenCalled();
  });

  it("varsayilani TELEFONUN sesi olan yuzeyde (iPhone ek yuzeyi) varsayilan ses CALINMAZ, yalniz anons; secilen ses calar", async () => {
    await adimiOnizle({
      kanallar: { bildirim: true, sesli: true },
      bildirimSesi: 'varsayilan',
      cozulmusMetin: METIN,
      varsayilanSesDinlenir: false,
    });
    expect(mockBildirimSesiniCal).not.toHaveBeenCalled();
    expect(mockBitisiniBekle).not.toHaveBeenCalled();
    expect(mockPlanlaAnons).toHaveBeenCalledTimes(1);

    mockBildirimSesiniCal.mockClear();
    // Android sesi (cekirdek platformu varsayilan Android) secilmisse yine calar.
    await adimiOnizle({
      kanallar: { bildirim: true },
      bildirimSesi: 'content://media/1',
      cozulmusMetin: '',
      varsayilanSesDinlenir: false,
    });
    expect(mockBildirimSesiniCal).toHaveBeenCalledWith('content://media/1');
  });

  it("iki kanal acik ama metin bossa yalniz bildirim sesi calar", async () => {
    await adimiOnizle({ kanallar: { bildirim: true, sesli: true }, bildirimSesi: 'can', cozulmusMetin: '' });

    expect(mockBildirimSesiniCal).toHaveBeenCalledWith('can');
    expect(mockPlanlaAnons).not.toHaveBeenCalled();
  });

  it('ust uste basmak yeni alarm EKLEMEZ — id SABIT kalir (native ezer)', async () => {
    await adimiOnizle({ kanallar: { sesli: true }, bildirimSesi: 'can', cozulmusMetin: METIN });
    await adimiOnizle({ kanallar: { sesli: true }, bildirimSesi: 'can', cozulmusMetin: METIN });

    expect(mockPlanlaAnons).toHaveBeenCalledTimes(2);
    expect(mockPlanlaAnons.mock.calls.every((c) => c[0] === ONIZLEME_ANONS_ID)).toBe(true);
  });

  it('native planlama patlarsa UI dusmez', async () => {
    mockPlanlaAnons.mockImplementationOnce(() => {
      throw new Error('native yok');
    });

    await expect(
      adimiOnizle({ kanallar: { sesli: true }, bildirimSesi: 'can', cozulmusMetin: METIN })
    ).resolves.toBeUndefined();
  });
});

describe('anonsuOnizle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('bos metni sessizce yok sayar', async () => {
    anonsuOnizle('');
    anonsuOnizle('   ');

    expect(mockPlanlaAnons).not.toHaveBeenCalled();
  });

  it('gecikme verilmezse varsayilani kullanir', async () => {
    anonsuOnizle(METIN);

    expect(anonsGecikmesi()).toBeCloseTo(ONIZLEME_GECIKMESI_MS, -2);
  });
});

/**
 * iOS (Faz 2): cihaz-ici anons modulu VARSA onizleme dogrudan konusur —
 * bildirim klibini ureten AYNI ses. Karar platforma degil YETENEGE bagli:
 * jest'in varsayilan Platform.OS'u 'ios' olsa da mock modul yoktur, yukaridaki
 * Android testleri bu dala kaymaz.
 */
describe('anonsuOnizle — cihaz-ici anons modulu (iOS)', () => {
  const kopru = require('../../../../modules/expo-muhafiz-anons/src') as {
    anonsModuluVarMi: jest.Mock;
    anonsuKonus: jest.Mock;
    anonsuSustur: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    kopru.anonsModuluVarMi.mockReturnValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
    kopru.anonsModuluVarMi.mockReturnValue(false);
  });

  it('Android alarm koprusu kullanilmaz; gecikme sonunda dogrudan konusulur', () => {
    anonsuOnizle(`  ${METIN}  `, 500);

    expect(mockPlanlaAnons).not.toHaveBeenCalled();
    expect(kopru.anonsuSustur).toHaveBeenCalledTimes(1);
    expect(kopru.anonsuKonus).not.toHaveBeenCalled();

    jest.advanceTimersByTime(500);
    expect(kopru.anonsuKonus).toHaveBeenCalledWith(METIN);
  });

  it('bos metinde hicbir sey yapilmaz', () => {
    anonsuOnizle('   ');
    jest.runAllTimers();
    expect(kopru.anonsuKonus).not.toHaveBeenCalled();
    expect(kopru.anonsuSustur).not.toHaveBeenCalled();
  });
});
