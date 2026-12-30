/** Ana ekrana eklenebilen üç widget (yalnız Android; başlatıcı destekliyorsa): dokununca sistemin ekleme penceresi açılır. */
import * as React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRenkler } from '../../../../core/theme';
import type { AyetWidgetTuru } from '../../../../domain/services/GununAyetiServisi';
import { useMetin } from '../../../hooks/useMetin';
import { IcerikResmi } from './SiklikPaneli';
import { ayetServisi } from './useDuvarAyari';

const TURLER: readonly AyetWidgetTuru[] = ['ayet', 'bilgi', 'ikisi'];

export const WidgetEkleme: React.FC = () => {
  const m = useMetin().gununAyeti;
  const renkler = useRenkler();
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
      {TURLER.map((tur) => (
        <TouchableOpacity
          key={tur}
          testID={`gunun-ayeti-widget-${tur}`}
          onPress={() => void ayetServisi().widgetiSabitle(tur).catch(() => false)}
          accessibilityRole="button"
          accessibilityLabel={`${m.ayar.widgetEkleyin}, ${m.bilgi[tur]}`}
          activeOpacity={0.8}
          style={{ flex: 1, minHeight: 84, paddingVertical: 8, paddingHorizontal: 2, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'space-between', borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}
        >
          <View style={{ height: 42, justifyContent: 'center' }}>
            <IcerikResmi icerik={tur} renk={renkler.birincil} />
          </View>
          <Text style={{ textAlign: 'center', fontSize: 13, fontWeight: '600', color: renkler.metin }}>{m.bilgi[tur]}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};
