import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { sablonlar } from '../../../core/hatirlatma/anonsSablonlari';
import { LocalOzelAnonsServisi } from '../LocalOzelAnonsServisi';

it('yalnız sahura yazılmış metin de sayılır ve hazır cümleyle değişir', async () => {
    const kayit = (anonsMetni: string) => JSON.stringify({ aktif: true, adimlar: [{ esikDk: 45, anonsMetni }] });
    await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.ORUC_AYARLARI, kayit('Kalk oğlum, sahur vakti'));
    expect(await LocalOzelAnonsServisi.say()).toBe(1);
    expect(await LocalOzelAnonsServisi.sablonlaDegistir()).toEqual(['oruc']);
    expect(await AsyncStorage.getItem(DEPOLAMA_ANAHTARLARI.ORUC_AYARLARI)).toBe(kayit(sablonlar('oruc')[0]));
    expect(await LocalOzelAnonsServisi.say()).toBe(0);
});
