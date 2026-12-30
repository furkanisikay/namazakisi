/** Hutbenin tam metni: öze giren sözler boyalıdır, "Yerini görün"le gelinen söz daha belirgindir. */
import * as React from 'react';
import { type ComponentRef, useMemo, useRef } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { ozKartlari, paragrafiBol } from '../../core/hutbe/hutbe';
import { useRenkler } from '../../core/theme';
import { tarihiGorunumFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import type { AyarlarStackParamList } from '../../navigation/ayarlarEkranlari';
import { useDuvarYaziTipleri } from '../components/gununAyeti/duvar/DuvarYazisi';
import { HutbeDugmesi } from '../components/hutbe/HutbeDugmesi';
import { hutbeYazisi } from '../components/hutbe/hutbeYazisi';
import { SecenekListesi } from '../components/ortak/SecenekListesi';
import { useHareketAzalt } from '../hooks/useHareketAzalt';
import { useHutbe } from '../hooks/useHutbe';
import { useMetin } from '../hooks/useMetin';

export const HutbeMetniSayfasi: React.FC = () => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.hutbe;
  const { params } = useRoute<RouteProp<AyarlarStackParamList, 'HutbeMetni'>>();
  const { klasik } = useDuvarYaziTipleri();
  const azalt = useHareketAzalt();
  const { veri, ayarla } = useHutbe();
  const kaydirici = useRef<ComponentRef<typeof ScrollView>>(null);
  const gidildi = useRef(false);
  const hutbe = veri?.arsiv.hutbeler.find((h) => h.tarih === params?.tarih);
  const paragraflar = useMemo(() => {
    const sozler = hutbe?.oz ? ozKartlari(hutbe.oz).map((k) => k.metin) : [];
    return (hutbe?.metin ?? []).map((p) => paragrafiBol(p, sozler));
  }, [hutbe]);
  if (!hutbe || !veri) return <View style={{ flex: 1, backgroundColor: renkler.arkaplan }} />;

  const { belge } = hutbe;
  const boy = veri.durum.ayarlar.buyukYazi ? 24 : 19;
  const yazi = [hutbeYazisi(klasik), { fontSize: boy, lineHeight: boy * 1.65, color: renkler.metin }];
  return (
    <ScrollView ref={kaydirici} testID="hutbe-metni" style={{ flex: 1, backgroundColor: renkler.arkaplan }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48 }}>
      <Text rakamKoru accessibilityRole="header" style={{ fontSize: 28, fontWeight: '700', color: renkler.metin, writingDirection: 'ltr' }}>{hutbe.baslik}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', marginTop: 6, marginBottom: 18 }}>
        <Text style={{ fontSize: 14, color: renkler.metinIkincil }}>{tarihiGorunumFormatinaCevir(hutbe.tarih)}</Text>
        <SecenekListesi
          gorunum="cip"
          erisimEtiketi={s.rehber.sayfa.secim.yaziBoyu}
          secenekler={[
            { deger: 0, etiket: 'A' },
            { deger: 1, etiket: 'A+' },
          ]}
          secili={veri.durum.ayarlar.buyukYazi ? 1 : 0}
          onSec={(d) => void ayarla({ buyukYazi: d === 1 })}
        />
      </View>
      {paragraflar.map((parcalar, i) => (
        <Text
          key={i}
          rakamKoru
          selectable
          style={[yazi, { marginBottom: 16 }]}
          onLayout={(e) => {
            if (gidildi.current || params?.vurgu === undefined || !parcalar.some((p) => p.soz === params.vurgu)) return;
            gidildi.current = true;
            kaydirici.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 80), animated: !azalt });
          }}
        >
          {parcalar.map((p, k) =>
            p.soz === null ? p.metin : (
              <Text key={k} rakamKoru style={{ backgroundColor: p.soz === params?.vurgu ? renkler.uyari + '66' : renkler.birincil + '30' }}>
                {p.metin}
              </Text>
            )
          )}
        </Text>
      ))}
      {hutbe.dipnot.length ? (
        <View style={{ borderTopWidth: 1, borderTopColor: renkler.sinir, paddingTop: 14, marginBottom: 18 }}>
          {hutbe.dipnot.map((d) => (
            <Text key={d} rakamKoru style={{ fontSize: 14, lineHeight: 21, color: renkler.metinIkincil, writingDirection: 'ltr' }}>{d}</Text>
          ))}
        </View>
      ) : null}
      {belge ? <HutbeDugmesi testID="hutbe-kaynak" ikon="external-link-alt" etiket={m.kaynagiAcin} onPress={() => void Linking.openURL(belge)} /> : null}
    </ScrollView>
  );
};
