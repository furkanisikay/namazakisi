/**
 * "Bilekliğinize ne gitsin?" (issue #287), yalnız Android.
 *
 * Galaxy Fit, Mi Band, Huawei Band üçüncü taraf uygulama çalıştırmaz; telefon bildirimlerini
 * AYNALAR ve seçimi uygulama bazında yapar. "Yalnız hatırlatmalar" seçilince "Vakit girdi"
 * sessiz kanaldan gönderilir; sessiz bildirimi bilekliklerin ÇOĞU almaz (her model için
 * doğrulanmadı, alttaki not bunu söyler). Geri sayım zaten hiç aktarılmaz (`setLocalOnly`),
 * bu yüzden sahnede yoktur.
 */
import * as React from 'react';
import { Animated, Linking, Platform, Text, TouchableOpacity, View } from 'react-native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRenkler } from '../../../core/theme';
import { useFeedback } from '../../../core/feedback';
import { Logger } from '../../../core/utils/Logger';
import { useCihazDurumu } from '../../hooks/useCihazDurumu';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { bicim } from '../../../core/dil/aktifDil';
import { useMetin } from '../../hooks/useMetin';
import { vakitGirdiEki } from '../../../core/otomasyon/anahtarKelimeler';
import { LocalVakitBildirimServisi } from '../../../data/local/LocalVakitBildirimServisi';

/** Uygulama kimliği (shortcuts.xml `targetPackage` gibi sabittir). */
const ANDROID_PAKET_ADI = 'com.furkanisikay.namazakisi';

/**
 * Uygulamanın bildirim kategorileri ekranını açar. API 26+ `APP_PACKAGE` ekini,
 * 24–25 eski `app_package` ekini okur; ikisi birlikte verilir. Başarısızsa
 * uygulama ayrıntıları açılır (oradan "Bildirimler"e bir dokunuş).
 */
export async function bildirimKategorileriniAc(): Promise<void> {
  try {
    await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
      { key: 'android.provider.extra.APP_PACKAGE', value: ANDROID_PAKET_ADI },
      { key: 'app_package', value: ANDROID_PAKET_ADI },
    ]);
  } catch {
    await Linking.openSettings().catch(() => undefined);
  }
}

const CIHAZ_ALANLARI = ['samsung'] as const;

/** Telefondan bilekliğe giden bildirimler; seçim değişince bir kez oynar, son karesi resmin kendisidir. */
const Sahne: React.FC<{ yalniz: boolean; satirlar: { ikon: string; ad: string; gider: boolean }[] }> = ({ yalniz, satirlar }) => {
  const renkler = useRenkler();
  const azalt = useHareketAzalt();
  const ilerleme = React.useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    if (azalt) {
      ilerleme.setValue(1);
      return;
    }
    ilerleme.setValue(0);
    const a = Animated.timing(ilerleme, { toValue: 1, duration: 520, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [yalniz, azalt, ilerleme]);
  const gidenler = satirlar.filter((s) => s.gider);
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 14, marginBottom: 6 }}>
      <View style={{ flex: 1, gap: 8 }}>
        {satirlar.map((s) => (
          <View
            key={s.ad}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: renkler.arkaplan, opacity: s.gider ? 1 : 0.55 }}
          >
            <FontAwesome5 name={s.ikon} size={14} color={renkler.birincil} solid />
            <Text style={{ flex: 1, fontSize: 13, color: renkler.metin }}>{s.ad}</Text>
            <FontAwesome5 name={s.gider ? 'bell' : 'bell-slash'} size={13} color={renkler.metinIkincil} solid />
          </View>
        ))}
      </View>
      {/* Bileklik: kayış, kapsül gövde, içinde gelen bildirimler. */}
      <View style={{ alignItems: 'center', marginRight: 8 }}>
        <View style={{ width: 30, height: 12, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: '#39433D' }} />
        <View style={{ width: 46, height: 92, borderRadius: 23, backgroundColor: '#14201A', borderWidth: 2, borderColor: '#39433D', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {gidenler.map((s) => (
            <Animated.View
              key={s.ad}
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: renkler.birincil,
                opacity: ilerleme,
                transform: [
                  { translateX: ilerleme.interpolate({ inputRange: [0, 1], outputRange: [-56, 0] }) },
                  { scale: ilerleme.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                ],
              }}
            >
              <FontAwesome5 name={s.ikon} size={12} color="#FFFFFF" solid />
            </Animated.View>
          ))}
        </View>
        <View style={{ width: 30, height: 12, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, backgroundColor: '#39433D' }} />
      </View>
    </View>
  );
};

export const BileklikRehberKarti: React.FC = () => {
  const renkler = useRenkler();
  const { butonTiklandiFeedback } = useFeedback();
  const sozluk = useMetin();
  const mb = sozluk.hatirlatma.bileklik;
  const [acik, setAcik] = React.useState(false);
  const [yalniz, setYalniz] = React.useState(false);
  const android = Platform.OS === 'android';
  const { durum: cihaz } = useCihazDurumu(CIHAZ_ALANLARI, android && yalniz);

  React.useEffect(() => {
    if (!android) return;
    let iptal = false;
    void LocalVakitBildirimServisi.getBileklikYalniz().then((y) => {
      if (!iptal && y) setYalniz(true);
    });
    return () => {
      iptal = true;
    };
  }, [android]);

  if (!android) return null;

  const sec = async (yeni: boolean) => {
    if (yeni === yalniz) return;
    setYalniz(yeni);
    await butonTiklandiFeedback();
    try {
      await LocalVakitBildirimServisi.saveBileklikYalniz(yeni);
      const { VakitBildirimYoneticiServisi } = require('../../../domain/services/VakitBildirimYoneticiServisi') as typeof import('../../../domain/services/VakitBildirimYoneticiServisi');
      await VakitBildirimYoneticiServisi.getInstance().bildirimleriGuncelle();
    } catch (e) {
      Logger.error('BileklikRehberKarti', 'Bileklik seçimi uygulanamadı', e);
    }
  };

  const secenekler = [
    { deger: false, ad: sozluk.kaza.kaynak.tumu, aciklama: null },
    { deger: true, ad: mb.yalniz, aciklama: mb.yalnizAciklama },
  ];

  return (
    <View testID="bileklik-rehberi" style={{ backgroundColor: renkler.kartArkaplan, borderRadius: 24, padding: 16, marginBottom: 20 }}>
      <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700', color: renkler.metin }}>
        {mb.soru}
      </Text>
      <Text style={{ fontSize: 12, marginTop: 2, color: renkler.metinIkincil }}>{mb.altBaslik}</Text>

      <Sahne
        yalniz={yalniz}
        satirlar={[
          { ikon: 'clock', ad: sozluk.hatirlatma.sinir.kaynak.vakitBildirimi, gider: !yalniz },
          { ikon: 'pray', ad: sozluk.genel.ekranlar.Hatirlatmalar, gider: true },
        ]}
      />

      <View accessibilityRole="radiogroup">
        {secenekler.map((s) => {
          const secili = s.deger === yalniz;
          return (
            <TouchableOpacity
              key={s.ad}
              testID={`bileklik-${s.deger ? 'yalniz' : 'hepsi'}`}
              onPress={() => {
                void sec(s.deger);
              }}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ checked: secili }}
              accessibilityLabel={s.aciklama ? `${s.ad}. ${s.aciklama}` : s.ad}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1.5, borderColor: secili ? renkler.birincil : renkler.sinir, backgroundColor: secili ? `${renkler.birincil}14` : 'transparent' }}
            >
              <FontAwesome5 name={secili ? 'dot-circle' : 'circle'} size={18} color={secili ? renkler.birincil : renkler.metinIkincil} solid={secili} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: renkler.metin }}>{s.ad}</Text>
                {s.aciklama ? <Text style={{ fontSize: 12, marginTop: 1, color: renkler.metinIkincil }}>{s.aciklama}</Text> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      {yalniz ? (
        <View style={{ marginTop: 10, gap: 6 }}>
          <Text style={{ fontSize: 12, lineHeight: 17, color: renkler.metinIkincil }}>{mb.sessizNotu}</Text>
          {/* Samsung DEĞİL ise Rutinler notu çıkar; bilinmiyorsa (null) kalır. Anahtar kelime dile göre değişir. */}
          {cihaz.samsung === false ? null : (
            <Text style={{ fontSize: 12, lineHeight: 17, color: renkler.metinIkincil }}>{bicim(mb.samsungNotu, { kelime: vakitGirdiEki() })}</Text>
          )}
        </View>
      ) : null}

      <TouchableOpacity
        testID="bileklik-rehberi-baslik"
        accessibilityRole="button"
        accessibilityState={{ expanded: acik }}
        onPress={() => setAcik((a) => !a)}
        style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, marginTop: 6, marginBottom: acik ? 0 : -8 }}
      >
        <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: renkler.metin }}>{mb.gelmiyorsa}</Text>
        <FontAwesome5 name={acik ? 'chevron-up' : 'chevron-down'} size={13} color={renkler.metinIkincil} />
      </TouchableOpacity>
      {acik ? (
        <View style={{ gap: 12 }}>
          <Text style={{ fontSize: 14, lineHeight: 20, color: renkler.metin }}>{mb.uygulamaAdimi}</Text>
          <TouchableOpacity
            testID="bileklik-rehberi-kategoriler"
            accessibilityRole="button"
            accessibilityLabel={mb.kategoriler}
            onPress={() => {
              void bildirimKategorileriniAc();
            }}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 48, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: renkler.sinir, backgroundColor: renkler.arkaplan }}
          >
            <FontAwesome5 name="sliders-h" size={14} color={renkler.birincil} />
            <Text style={{ marginLeft: 8, fontSize: 14, fontWeight: '600', color: renkler.metin, flexShrink: 1, textAlign: 'center' }}>{mb.kategoriler}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
};
