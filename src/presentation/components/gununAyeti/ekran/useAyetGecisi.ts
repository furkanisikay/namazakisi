/** Önceki ayetlere geçiş: ayet yana kaydırılır (öne doğru = daha eski), gök yerinde kalır. */
import { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder } from 'react-native';
import { useHareketAzalt } from '../../../hooks/useHareketAzalt';
import { yatayIsaret } from '../../common/yon';

const ESIK = 70;
const EGRI = Easing.bezier(0.23, 1, 0.32, 1);

export function useAyetGecisi(sayi: number) {
  const azalt = useHareketAzalt();
  const [i, setI] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const opaklik = useRef(new Animated.Value(1)).current;
  const surem = useRef({ i, sayi, azalt, gecis: false });
  surem.current = { ...surem.current, i, sayi, azalt };

  /** `d`: 1 = bir önceki (eski) ayet, -1 = bir sonraki. */
  const git = useCallback(
    (d: 1 | -1) => {
      const { i: su, sayi: n, azalt: durgun, gecis } = surem.current;
      const hedef = su + d;
      if (gecis || hedef < 0 || hedef >= n) return;
      if (durgun) {
        x.setValue(0);
        setI(hedef);
        return;
      }
      surem.current.gecis = true;
      const yon = d * yatayIsaret();
      Animated.parallel([
        Animated.timing(x, { toValue: yon * 140, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(opaklik, { toValue: 0, duration: 130, useNativeDriver: true }),
      ]).start(() => {
        surem.current.gecis = false;
        setI(hedef);
        x.setValue(-yon * ESIK);
        Animated.parallel([
          Animated.timing(x, { toValue: 0, duration: 320, easing: EGRI, useNativeDriver: true }),
          Animated.timing(opaklik, { toValue: 1, duration: 320, easing: EGRI, useNativeDriver: true }),
        ]).start();
      });
    },
    [x, opaklik]
  );

  const yanit = useMemo(() => {
    const birak = () => Animated.timing(x, { toValue: 0, duration: 260, easing: EGRI, useNativeDriver: true }).start();
    const eskiye = (dx: number): 1 | -1 => (dx * yatayIsaret() > 0 ? 1 : -1);
    return PanResponder.create({
      // Kenardan başlayan hareket sistemin geri hareketidir. Yatay hareket yakalanır; dokunuş, dikey kaydırma ve düğmeler alttaki öğelerde kalır.
      onMoveShouldSetPanResponderCapture: (_e, g) => !surem.current.gecis && g.x0 > 24 && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_e, g) => {
        const hedef = surem.current.i + eskiye(g.dx);
        x.setValue(hedef < 0 || hedef >= surem.current.sayi ? g.dx * 0.25 : g.dx);
      },
      onPanResponderRelease: (_e, g) => {
        const d = eskiye(g.dx);
        const hedef = surem.current.i + d;
        if ((Math.abs(g.dx) > ESIK || (Math.abs(g.vx) > 0.4 && Math.abs(g.dx) > 12)) && hedef >= 0 && hedef < surem.current.sayi) git(d);
        else birak();
      },
      onPanResponderTerminate: birak,
    });
  }, [git, x]);

  const basaDon = useCallback(() => setI(0), []);
  return { i: Math.min(i, sayi - 1), git, basaDon, stil: { opacity: opaklik, transform: [{ translateX: x }] }, panHandlers: yanit.panHandlers };
}
