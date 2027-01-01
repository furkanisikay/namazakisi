/** Cuma sayfasındaki hutbe satırları: açma, dil, haftanın sorusu ve (Android) hutbede telefon hatırlatması. */
import * as React from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useRenkler } from '../../../core/theme';
import type { AyarlarStackParamList } from '../../../navigation/ayarlarEkranlari';
import { useCamideyim } from '../../hooks/useCamideyim';
import { useHutbe } from '../../hooks/useHutbe';
import { useMetin } from '../../hooks/useMetin';
import { AnahtarSatiri } from '../ortak/AnahtarSatiri';
import { SecenekListesi } from '../ortak/SecenekListesi';

/** Diller kendi adıyla yazılır; Diyanet haftanın hutbesini bu dillerde de yayımlar. */
const DILLER = [
  { deger: 'tr', etiket: 'Türkçe' }, // dil-haric: dilin kendi adı
  { deger: 'en', etiket: 'English' },
] as const;

export const HutbeAyarKarti: React.FC = () => {
  const renkler = useRenkler();
  const s = useMetin();
  const m = s.hutbe;
  const navigation = useNavigation<NativeStackNavigationProp<AyarlarStackParamList>>();
  const { veri, ayarla } = useHutbe();
  const camideyim = useCamideyim();
  if (!veri) return null;
  const { acik, dil, ayarlar } = veri.durum;
  const camiAcik = camideyim.ayarlar.aktif;

  return (
    <View testID="hutbe-ayarlari" style={{ marginTop: 8, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 4, backgroundColor: renkler.kartArkaplan }}>
      <AnahtarSatiri testID="satir-hutbe" ikon="book-open" baslik={m.baslik} ozet={m.ayar.ozet} deger={acik} onDegistir={(d) => void ayarla({ acik: d })} onPress={() => navigation.navigate('CumaHutbesi')} />
      {acik ? (
        <>
          <View style={{ paddingVertical: 10 }}>
            <Text style={{ marginBottom: 8, fontSize: 14, color: renkler.metinIkincil }}>{m.ayar.dil}</Text>
            <SecenekListesi gorunum="cip" erisimEtiketi={m.ayar.dil} secenekler={DILLER} secili={dil} onSec={(d) => void ayarla({ dil: d })} />
          </View>
          <AnahtarSatiri testID="satir-hutbe-soru" ikon="comment-dots" baslik={m.soru} ozet={`${s.tarih.gunler[3]} 20:15. ${m.ayar.soruOzeti}`} deger={ayarlar.soru === true} onDegistir={(d) => void ayarla({ soru: d })} />
        </>
      ) : null}
      {camideyim.kullanilabilir ? (
        <AnahtarSatiri
          testID="satir-hutbe-telefon"
          ikon="mobile-alt"
          baslik={m.ayar.telefon}
          ozet={m.ayar.telefonOzeti}
          // Camide olunduğunu Camideyim bilir: kapalıysa anahtar onu açma sayfasına götürür.
          deger={camiAcik && ayarlar.telefon !== false}
          onDegistir={(d) => {
            void ayarla({ telefon: d });
            if (d && !camiAcik) navigation.navigate('CamideyimAyarlari');
          }}
        />
      ) : null}
    </View>
  );
};
