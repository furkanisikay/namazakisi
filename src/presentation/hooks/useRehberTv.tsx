/**
 * Namaz rehberini televizyonda gösterme: başlıktaki televizyon düğmesi yalnız eşleşik televizyon
 * varsa çizilir. Açıkken telefondaki duruş değiştikçe televizyondaki büyük resim de değişir.
 */
import * as React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TouchableOpacity } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { tvKomutMetni } from '../../core/cihazAgi/cihazlarimMetni';
import { tvDurusu } from '../../core/cihazAgi/yuk';
import { TvSenkronServisi } from '../../domain/services/TvSenkronServisi';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { useMetin } from './useMetin';

type Yer = { durus: string; kadin: boolean };
type Baslik = { setOptions?: (o: { headerRight?: () => React.ReactNode }) => void };

export function useRehberTv(navigation: Baslik | undefined): (yer: Partial<Yer>) => void {
  const m = useMetin();
  const [varMi, setVarMi] = useState(false);
  const [acik, setAcik] = useState(false);
  const yer = useRef<Yer>({ durus: 'niyet', kadin: false });
  /** Gösteren televizyon; null = gösterilmiyor. */
  const alici = useRef<string | null>(null);
  const suren = useRef(false);
  const giden = useRef('');

  useEffect(() => {
    let iptal = false;
    void TvSenkronServisi.getInstance().tvVarMi().then((v) => !iptal && setVarMi(v));
    return () => {
      iptal = true;
      if (alici.current) void TvSenkronServisi.getInstance().komutGonder({ tur: 'rehberKapat' }, alici.current);
      alici.current = null;
    };
  }, []);

  /** Yalnız son duruş gider: ağ yavaşken aradaki duruşlar sıraya dizilmez. */
  const izle = useCallback(async () => {
    if (suren.current) return;
    suren.current = true;
    while (alici.current) {
      const durus = tvDurusu(yer.current.durus);
      const { kadin } = yer.current;
      const imza = `${durus}${kadin}`;
      if (imza === giden.current) break;
      const hedef = alici.current;
      const s = await TvSenkronServisi.getInstance().komutGonder({ tur: 'rehber', durus, kadin }, hedef);
      if (s.sonuc === 'tamam') {
        giden.current = imza;
      } else if (alici.current) {
        alici.current = null;
        setAcik(false);
        kisaBildirimGoster(tvKomutMetni(s), true);
      }
    }
    suren.current = false;
  }, []);

  const degistir = useCallback(async () => {
    if (suren.current) return;
    const tv = TvSenkronServisi.getInstance();
    if (alici.current) {
      const kapanan = alici.current;
      alici.current = null;
      setAcik(false);
      await tv.komutGonder({ tur: 'rehberKapat' }, kapanan);
      return;
    }
    suren.current = true;
    const { durus, kadin } = yer.current;
    const s = await tv.komutGonder({ tur: 'rehber', durus: tvDurusu(durus), kadin });
    suren.current = false;
    if (s.sonuc !== 'tamam' || !s.tv) return kisaBildirimGoster(tvKomutMetni(s), true);
    giden.current = `${tvDurusu(durus)}${kadin}`;
    alici.current = s.tv.aliciKimlik;
    setAcik(true);
    kisaBildirimGoster(`${s.tv.aliciAdi}: ${m.rehber.baslik}`);
    void izle();
  }, [izle, m]);

  useLayoutEffect(() => {
    if (!varMi) return;
    navigation?.setOptions?.({
      headerRight: () => (
        <TouchableOpacity
          testID="rehber-tv"
          onPress={() => void degistir()}
          accessibilityRole="switch"
          accessibilityState={{ checked: acik }}
          accessibilityLabel={`${m.cihaz.tv.tvVarsayilan}, ${m.rehber.baslik}`}
          className="w-11 h-11 rounded-xl items-center justify-center"
          style={{ backgroundColor: acik ? '#FFFFFF' : 'transparent' }}
        >
          <FontAwesome5 name="tv" size={18} color={acik ? '#1B1B1B' : '#FFFFFF'} />
        </TouchableOpacity>
      ),
    });
  }, [varMi, acik, degistir, navigation, m]);

  return useCallback(
    (yeni) => {
      yer.current = { ...yer.current, ...yeni };
      if (alici.current) void izle();
    },
    [izle]
  );
}
