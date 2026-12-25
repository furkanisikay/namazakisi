import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { kibleKapanisiniOku } from '../../../data/local/LocalKibleKapanisi';
import { Depolama } from '../../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';

const mockPlanla = jest.fn(() => Promise.resolve());
jest.mock('../../../domain/services/ArkaplanMuhafizServisi', () => ({
  ArkaplanMuhafizServisi: { getInstance: () => ({ yenidenPlanla: mockPlanla }) },
}));
import { useKibleSonrasi } from '../useKibleSonrasi';

let simdi = 1_800_000_000_000;
let durumDegisti: (d: string) => void;
const bekle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeEach(async () => {
  mockPlanla.mockClear();
  await Depolama.sil(DEPOLAMA_ANAHTARLARI.KIBLE_KAPANISI);
  jest.spyOn(Date, 'now').mockImplementation(() => simdi);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
    durumDegisti = fn as never;
    return { remove: jest.fn() } as never;
  });
});
afterEach(() => jest.restoreAllMocks());

it('sekme değişince kapanış yazılır ve plan bir kez yenilenir', async () => {
  const h = await renderHook(({ o }: { o: boolean }) => useKibleSonrasi(o), { initialProps: { o: true } });
  simdi += 5000;
  await h.rerender({ o: false });
  await bekle();
  expect(await kibleKapanisiniOku()).toBe(simdi);
  expect(mockPlanla).toHaveBeenCalledTimes(1);
});

it('uygulamadan çıkınca da çalışır; sonraki sekme değişimi yinelemez', async () => {
  const h = await renderHook(({ o }: { o: boolean }) => useKibleSonrasi(o), { initialProps: { o: true } });
  simdi += 5000;
  durumDegisti('background');
  await h.rerender({ o: false });
  await bekle();
  expect(mockPlanla).toHaveBeenCalledTimes(1);
});

it('3 saniyeden kısa bakış sayılmaz', async () => {
  const h = await renderHook(({ o }: { o: boolean }) => useKibleSonrasi(o), { initialProps: { o: true } });
  simdi += 1000;
  await h.rerender({ o: false });
  await bekle();
  expect(mockPlanla).not.toHaveBeenCalled();
});
