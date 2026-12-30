/**
 * Arayüz sesleri: her dokunuşta çalar, sessiz kipe uyar, başka uygulamanın sesini kesmez;
 * kip uygulama geneli olduğu için süren içerik sesini (Dinle, rehber, sesli okuma) bozmaz.
 */
import { Platform } from 'react-native';

jest.mock('../../../../modules/expo-countdown-notification/src', () => ({
  rehberAnlat: jest.fn(),
  rehberSus: jest.fn(),
  kulaklikVarMi: jest.fn(),
  planlaAnons: jest.fn(),
}));

const ARAYUZ = expect.objectContaining({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
const ICERIK = expect.objectContaining({ playsInSilentMode: true });

const kur = () => {
  let audio!: { createAudioPlayer: jest.Mock; setAudioModeAsync: jest.Mock };
  let ses!: typeof import('../SesServisi').SesServisi;
  let kip!: typeof import('../sesKipi');
  let sesliOku!: typeof import('../../../domain/services/SesliOkumaServisi').sesliOku;
  let rehberAnlat!: typeof import('../../../domain/services/RehberAnlatimServisi').rehberAnlat;
  let anons!: Record<string, jest.Mock>;
  jest.isolateModules(() => {
    audio = require('expo-audio');
    anons = require('../../../../modules/expo-muhafiz-anons/src');
    ses = require('../SesServisi').SesServisi;
    kip = require('../sesKipi');
    sesliOku = require('../../../domain/services/SesliOkumaServisi').sesliOku;
    rehberAnlat = require('../../../domain/services/RehberAnlatimServisi').rehberAnlat;
  });
  return { audio, ses, kip, sesliOku, rehberAnlat, anons, calar: () => audio.createAudioPlayer.mock.results[0].value };
};

describe('arayüz sesi', () => {
  it('biten ses sonraki dokunuşta başa sarılıp yeniden çalar', async () => {
    const { ses, calar, audio } = kur();
    await ses.tiklamaSesiCal();
    calar().playing = false; // ses bitti, çalar sonda kaldı
    await ses.tiklamaSesiCal();
    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(calar().seekTo).toHaveBeenCalledWith(0);
    expect(calar().play).toHaveBeenCalledTimes(2);
  });

  it('sessiz kipe uyar ve başka uygulamanın sesiyle birlikte çalar', async () => {
    const { ses, audio } = kur();
    await ses.hazirla();
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith(ARAYUZ);
  });

  it('kip kurulamazsa ses çalınmaz (müziği kesmesin)', async () => {
    const { ses, audio } = kur();
    audio.setAudioModeAsync.mockRejectedValueOnce(new Error('kip'));
    await ses.tiklamaSesiCal();
    expect(audio.createAudioPlayer).not.toHaveBeenCalled();
  });

  it('içerik sesi sürerken susar ve kipe dokunmaz; bitince kendi kipini yeniden kurar', async () => {
    const { ses, kip, audio } = kur();
    let suruyor = true;
    await kip.icerikSesKipiniKur(() => suruyor);
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith(ICERIK);
    await ses.tiklamaSesiCal();
    expect(audio.setAudioModeAsync).toHaveBeenCalledTimes(1);
    expect(audio.createAudioPlayer).not.toHaveBeenCalled();

    suruyor = false;
    await ses.tiklamaSesiCal();
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith(ARAYUZ);
    expect(audio.createAudioPlayer).toHaveBeenCalledTimes(1);
  });
});

describe('içerik sesi', () => {
  it.each([['android', 'doNotMix'], ['ios', 'mixWithOthers']] as const)('%s: kesme kipi açıkça yazılır', async (os, kesme) => {
    jest.replaceProperty(Platform, 'OS', os);
    jest.spyOn(Platform, 'select').mockImplementation((s) => {
      const secenek = s as Record<string, unknown>;
      return (os in secenek ? secenek[os] : secenek.default) as never;
    });
    const { kip, audio } = kur();
    await kip.icerikSesKipiniKur(() => true);
    expect(audio.setAudioModeAsync).toHaveBeenCalledWith(expect.objectContaining({ playsInSilentMode: true, interruptionMode: kesme }));
    jest.restoreAllMocks();
  });

  it('iPhone sesli okuması konuşmadan önce kendi kipini kurar', () => {
    const { sesliOku, audio, anons } = kur();
    anons.anonsModuluVarMi.mockReturnValue(true);
    sesliOku('Şimdi ikindi vakti.');
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith(ICERIK);
    expect(audio.setAudioModeAsync.mock.invocationCallOrder[0]).toBeLessThan(anons.anonsuKonus.mock.invocationCallOrder[0]);
  });

  it('rehber anlatımı sürerken dokunma sesi kipi değiştirmez', async () => {
    const { rehberAnlat, ses, audio, anons } = kur();
    let bitir!: (s: string) => void;
    anons.rehberAnlat.mockImplementation(() => new Promise((c) => (bitir = c)));
    const is = rehberAnlat('Ellerinizi kaldırın.', false);
    await ses.tiklamaSesiCal();
    expect(audio.setAudioModeAsync).not.toHaveBeenCalled();
    bitir('bitti');
    await expect(is).resolves.toBe('bitti');
    await ses.tiklamaSesiCal();
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith(ARAYUZ);
  });
});
