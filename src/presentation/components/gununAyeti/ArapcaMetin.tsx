/**
 * Harekeli Arapça metin: son satırın altına taşan kesra kesilmesin diye kutu son satırdan sonra
 * biraz uzatılır, fazlası eksi boşlukla geri alınır (yerleşim değişmez).
 *
 * Yalnız `overflow: 'visible'` yetmez: Android `Text`'i yerinde güncellerken (renk, komşu metin)
 * kutuyla yeniden kesiyor. `paddingBottom` da yetmez: TextView iç boşluğa çizmiyor.
 */
import * as React from 'react';
import { Text, type TextProps } from 'react-native';

/** Son satırın yüksekliğine göre fazladan yer. */
const KESRA_PAYI = 0.3;

export const ArapcaMetin: React.FC<TextProps> = ({ style, ...kalan }) => {
  const [son, setSon] = React.useState<{ alt: number; pay: number } | null>(null);
  return (
    <Text
      {...kalan}
      onTextLayout={(e) => {
        const satir = e.nativeEvent.lines.at(-1);
        if (!satir) return;
        const alt = satir.y + satir.height;
        const pay = Math.ceil(satir.height * KESRA_PAYI);
        setSon((o) => (o?.alt === alt && o.pay === pay ? o : { alt, pay }));
      }}
      style={[style, { overflow: 'visible', writingDirection: 'rtl' }, son && { minHeight: son.alt + son.pay, marginBottom: -son.pay }]}
    />
  );
};
