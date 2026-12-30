/** "Günün ayeti" panelinin ortak parçaları: başlık, düğme, satır. */
import * as React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../../core/theme';
import { useMetin } from '../../../hooks/useMetin';
import { YonluIkon } from '../../common/YonluIkon';
import { IkonCipi } from '../../ortak/IkonCipi';

export const PanelBasligi: React.FC<{ metin: string; onKapat: () => void }> = ({ metin, onKapat }) => {
  const renkler = useRenkler();
  const kapatin = useMetin().ortak.kapatin;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingStart: 20, paddingEnd: 6 }}>
      <Text accessibilityRole="header" style={{ flex: 1, fontSize: 17, fontWeight: '700', color: renkler.metin }}>
        {metin}
      </Text>
      <TouchableOpacity testID="gunun-ayeti-panel-kapat" onPress={onKapat} accessibilityRole="button" accessibilityLabel={kapatin} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <FontAwesome5 name="times" size={17} color={renkler.metin} />
      </TouchableOpacity>
    </View>
  );
};

export const PanelDugmesi: React.FC<{ ikon: string; metin: string; onPress: () => void; ana?: boolean; mesgul?: boolean; testID?: string; genis?: boolean }> = ({
  ikon,
  metin,
  onPress,
  ana = false,
  mesgul = false,
  testID,
  genis = false,
}) => {
  const renkler = useRenkler();
  const renk = ana ? '#FFFFFF' : renkler.metin;
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={mesgul}
      accessibilityRole="button"
      accessibilityState={{ disabled: mesgul, busy: mesgul }}
      activeOpacity={0.8}
      style={{
        flex: genis ? undefined : 1,
        minHeight: 50,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: ana ? renkler.birincil : renkler.sinir,
        backgroundColor: ana ? renkler.birincil : renkler.arkaplan,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {mesgul ? <ActivityIndicator size="small" color={renk} /> : <FontAwesome5 name={ikon} size={15} color={renk} solid />}
      <Text style={{ marginStart: 9, flexShrink: 1, textAlign: 'center', fontSize: 15, fontWeight: '600', color: renk }}>{metin}</Text>
    </TouchableOpacity>
  );
};

/** İkonlu satır; `onPress` yoksa yalnız bilgi verir. */
export const PanelSatiri: React.FC<{ ikon: string; baslik: string; ozet?: string; sagIkon?: string; onPress?: () => void; testID?: string }> = ({ ikon, baslik, ozet, sagIkon, onPress, testID }) => {
  const renkler = useRenkler();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      activeOpacity={0.7}
      style={{ minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center' }}
    >
      <IkonCipi ikon={ikon} />
      <View style={{ flex: 1, marginStart: 14 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: renkler.metin }}>{baslik}</Text>
        {ozet ? <Text style={{ marginTop: 2, fontSize: 14, color: renkler.metinIkincil }}>{ozet}</Text> : null}
      </View>
      {onPress && sagIkon ? <YonluIkon name={sagIkon} size={15} color={renkler.birincil} style={{ marginStart: 10 }} /> : null}
    </TouchableOpacity>
  );
};
