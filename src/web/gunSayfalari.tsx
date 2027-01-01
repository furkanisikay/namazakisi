/** Tarayıcıda `react-native-pager-view`'in yerine geçer: yalnız seçili sayfayı gösterir, sol ve sağ ok tuşuyla gezilir. */
import * as React from 'react';
import { View, type ViewStyle } from 'react-native';

type Ozellikler = {
  children?: React.ReactNode;
  style?: ViewStyle;
  initialPage?: number;
  onPageSelected?: (e: { nativeEvent: { position: number } }) => void;
};

const yaziAlaniMi = (hedef: EventTarget | null) => hedef instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(hedef.tagName);

const GunSayfalari = React.forwardRef<unknown, Ozellikler>(({ children, style, initialPage = 0, onPageSelected }, ref) => {
  const [secili, setSecili] = React.useState(initialPage);
  const sayfalar = React.Children.toArray(children);
  const kok = React.useRef<React.ComponentRef<typeof View>>(null);

  const git = (sira: number) => {
    if (sira < 0 || sira >= sayfalar.length || sira === secili) return;
    setSecili(sira);
    onPageSelected?.({ nativeEvent: { position: sira } });
  };
  React.useImperativeHandle(ref, () => ({ setPage: git, setPageWithoutAnimation: git }));

  React.useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      const adim = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      // Başka sekmedeyken sayfa görünmezdir (genişliği 0).
      const gorunur = !!(kok.current as unknown as HTMLElement | null)?.offsetWidth;
      if (adim && gorunur && !e.altKey && !e.ctrlKey && !e.metaKey && !yaziAlaniMi(e.target)) git(secili + adim);
    };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  });

  return (
    <View ref={kok} style={style}>
      {sayfalar.map((sayfa, sira) => (
        <View key={sira} style={sira === secili ? { flex: 1 } : { display: 'none' }}>
          {sayfa}
        </View>
      ))}
    </View>
  );
});
GunSayfalari.displayName = 'GunSayfalari';
export default GunSayfalari;
