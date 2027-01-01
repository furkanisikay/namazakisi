import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { store } from './presentation/store/store';
import { TemaProvider } from './core/theme';
import { FeedbackProvider } from './core/feedback';
import { metin } from './core/dil/aktifDil';
import { DEPOLAMA_ANAHTARLARI } from './core/constants/UygulamaSabitleri';
import { EsitlemeSayfasi } from './presentation/screens/Yedekleme/EsitlemeSayfasi';
import { EsitlemeAkisModali } from './presentation/components/esitleme/EsitlemeAkisModali';
import { IceAktarmaSihirbaziSayfasi } from './presentation/screens/Yedekleme/IceAktarmaSihirbazi/IceAktarmaSihirbaziSayfasi';
import naclUtil from 'tweetnacl-util';
import { File, Paths } from 'expo-file-system';
import { base64Coz, coz, sifrele } from './core/cihazAgi/kanal';
import { anahtarTuret } from './core/esitleme/anahtarTuretme';
import { zarfiAc, zarfiAyristir, zarfOlustur } from './core/esitleme/esitlemeZarfi';
import * as yedek from './core/utils/yedekSifreleme';
import f from '../tv/app/src/test/resources/esitleme-ornekleri.json';

export async function sifreOzTest(): Promise<void> {
  const r: Record<string, unknown> = {};
  const dene = async (ad: string, is: () => Promise<unknown>) => {
    try { r[ad] = await is(); } catch (e) { r[ad] = `HATA ${String(e)}`; }
  };
  const k = base64Coz(f.anahtar);
  await dene('kanalSifrele', async () => (await sifrele(k, base64Coz(f.kanal.iv), f.kanal.aad, f.kanal.duz)) === f.kanal.ct);
  await dene('kanalCoz', async () => (await coz(k, f.kanal.iv, f.kanal.aad, f.kanal.ct)) === f.kanal.duz);
  await dene('kanalRed', async () => (await Promise.all(f.redler.map((x) => coz(k, x.iv, x.aad, x.ct)))).every((x) => x === null));
  await dene('yedek', async () => { const y = await yedek.sifrele('{"\u015f":1}'); return (await yedek.coz(y.nonce, y.veri)) === '{"\u015f":1}'; });
  await dene('yedekBuyuk', async () => { const b = '\u011f1'.repeat(700000); const t = Date.now(); const y = await yedek.sifrele(b); const ok = (await yedek.coz(y.nonce, y.veri)) === b; r.yedekBuyukMs = Date.now() - t; return ok; });
  await dene('pbkdf2VeZarf', async () => {
    const kdf = { ad: 'pbkdf2' as const, tur: 600000, tuz: naclUtil.encodeBase64(new Uint8Array(16).fill(7)) };
    const t = Date.now();
    const a = await anahtarTuret('\u015fifre g\u00fc\u00e7l\u00fcd\u00fcr', kdf);
    r.pbkdf2Ms = Date.now() - t;
    if (naclUtil.encodeBase64(a) !== 'SVS0xU/HQfsVSj47Vi07L7IHGqeVCTuUE58JVl0JkEM=') return 'anahtar farkl\u0131';
    const ayr = zarfiAyristir(await zarfOlustur('gizli', a, kdf));
    return ayr.tur === 'gecerli' && ayr.zarf.surum === 2 && (await zarfiAc(ayr.zarf, a)) === 'gizli' && (await zarfiAc(ayr.zarf, new Uint8Array(32))) === null;
  });
  const d = new File(Paths.document, 'sifre-oz-test.json');
  if (!d.exists) d.create();
  d.write(JSON.stringify(r));
}

(globalThis as { ozEski?: boolean }).ozEski = true;
const Yigin = createNativeStackNavigator();

export function OzTestKoku() {
  const [faz, setFaz] = React.useState(-1);
  React.useEffect(() => {
    (async () => {
      await AsyncStorage.setItem(DEPOLAMA_ANAHTARLARI.ESITLEME_DURUMU, JSON.stringify({ aktif: true, saglayici: 'icloud', sonEtiket: '0', sonOzet: 'x', sonZarfSurumu: 1, sonEsitleme: new Date(Date.now() - 7200000).toISOString(), sonHata: 'surumEski', sonDeneme: null, sonBekleme: null }));
      await sifreOzTest();
      await SplashScreen.hideAsync();
      for (const f of [0, 1, 2]) { setFaz(f); await new Promise((c) => setTimeout(c, 24000)); }
    })();
  }, []);
  const Ekran = faz === 2 ? IceAktarmaSihirbaziSayfasi : EsitlemeSayfasi;
  if (faz < 0) return null;
  return (
    <Provider store={store}><SafeAreaProvider><TemaProvider><FeedbackProvider>
      <NavigationContainer>
        <Yigin.Navigator key={String(faz === 2)} screenOptions={{ headerShown: faz !== 2 }}>
          <Yigin.Screen name="X" component={Ekran} options={{ title: metin().genel.ekranlar.EsitlemeAyarlari }} />
        </Yigin.Navigator>
      </NavigationContainer>
      {faz === 1 && <EsitlemeAkisModali {...({ adim: { tur: 'parola', kip: 'sifirla' }, saglayicilar: [], mesgul: false, hata: null, onVazgec() {} } as unknown as React.ComponentProps<typeof EsitlemeAkisModali>)} />}
    </FeedbackProvider></TemaProvider></SafeAreaProvider></Provider>
  );
}
