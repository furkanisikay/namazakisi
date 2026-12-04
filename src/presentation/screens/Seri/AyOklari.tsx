/**
 * Ay okları — İlerleme ekranında geçmiş aylara gitme düğmeleri. Gök panelinin koyu
 * başlığında ve aylık kılma oranı kartında AYNI bileşen kullanılır (iki yer aynı ayı
 * gösterir). Sınırdaki ok gizlenmez, soluk ve devre dışı kalır: düğmeler yer değiştirmez.
 * "Bu ay" çipi yalnız geçmiş bir aydayken görünür.
 *
 * Sağdan sola dilde satır Yoga ile aynalanır, ok glifleri `YonluIkon` ile döner: geçmiş
 * sağda kalır.
 */
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { YonluIkon } from '../../components/common/YonluIkon';
import { useMetin } from '../../hooks/useMetin';

export interface AyGezinmeIslemleri {
  /** Yoksa ok devre dışı (ilk kaydın ayı). */
  onceki?: () => void;
  /** Yoksa ok devre dışı (bu ay). */
  sonraki?: () => void;
  /** Yalnız geçmiş bir aydayken verilir. */
  buAya?: () => void;
}

interface Props {
  gezinme: AyGezinmeIslemleri;
  /** Ok ve çip rengi (koyu panelde açık ton, kartta tema metni). */
  renk: string;
}

const Ok: React.FC<{ ikon: 'chevron-left' | 'chevron-right'; etiket: string; renk: string; onPress?: () => void; testID: string }> = ({
  ikon,
  etiket,
  renk,
  onPress,
  testID,
}) => (
  <TouchableOpacity
    testID={testID}
    onPress={onPress}
    disabled={!onPress}
    accessibilityRole="button"
    accessibilityLabel={etiket}
    accessibilityState={{ disabled: !onPress }}
    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: onPress ? 1 : 0.3 }}
  >
    <YonluIkon name={ikon} size={14} color={renk} />
  </TouchableOpacity>
);

export const AyOklari: React.FC<Props> = ({ gezinme, renk }) => {
  const m = useMetin().ilerleme.ayGezinme;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {gezinme.buAya ? (
        <TouchableOpacity
          testID="ay-bu-ay"
          onPress={gezinme.buAya}
          accessibilityRole="button"
          accessibilityLabel={m.buAy}
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}
        >
          <View style={{ borderWidth: 1, borderColor: renk + '66', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: renk }}>
              {m.buAy}
            </Text>
          </View>
        </TouchableOpacity>
      ) : null}
      <Ok testID="ay-onceki" ikon="chevron-left" etiket={m.onceki} renk={renk} onPress={gezinme.onceki} />
      <Ok testID="ay-sonraki" ikon="chevron-right" etiket={m.sonraki} renk={renk} onPress={gezinme.sonraki} />
    </View>
  );
};
