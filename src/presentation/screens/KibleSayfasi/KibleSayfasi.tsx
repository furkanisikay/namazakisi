import { izinAl } from '../../components/izin';
import { Yukleniyor } from '../../components/ortak/BosDurum';
import { useKibleSonrasi } from '../../hooks/useKibleSonrasi';
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { Camera } from 'expo-camera';
import { useRenkler } from '../../../core/theme';
import { useKible } from '../../hooks/useKible';
import { useKibleGeriBildirimi } from '../../hooks/useKibleGeriBildirimi';
import { useHareketAzalt } from '../../hooks/useHareketAzalt';
import { DurumSatiri } from '../../components/ortak/DurumSatiri';
import { Depolama } from '../../../data/local/Depolama';
import { useAppSelector } from '../../store/hooks';
import { useMetin } from '../../hooks/useMetin';
import { DEPOLAMA_ANAHTARLARI } from '../../../core/constants/UygulamaSabitleri';
import { PusulaGorunumu } from './PusulaGorunumu';
import { KameraGorunumu } from './KameraGorunumu';
import { KalibrasyonRehberi } from './KalibrasyonRehberi';
import { kalibrasyonNedeni } from '../../../core/kible/kalibrasyon';

type Mod = 'pusula' | 'kamera';

/**
 * İki mod, farkı TEK cümle. Etiketler ekranda görünenle birebir (Maestro/simülatör
 * betikleri "Kıble" sekmesine metinle gider; varsayılan mod Pusula — emülatörde kamera yok).
 * Metinler sözlükten (`kible.sekme`).
 */
const MODLAR: readonly Mod[] = ['pusula', 'kamera'];

/**
 * Ekranda gösterilecek gerçek yer adı; yoksa `null` (yer tutucu metinler — "Konum seçilmedi"
 * vb. — gösterilmez). Yer tutucuya dizeyle bakmak dil değişince kırılırdı → kayıttan karar.
 */
function gercekYerAdi(k: { konumModu: 'oto' | 'manuel'; gpsAdres: { ilce: string; il: string } | null; seciliIlceAdi: string; seciliIlAdi: string }): string | null {
  if (k.konumModu === 'oto') {
    if (!k.gpsAdres) return null;
    const { ilce, il } = k.gpsAdres;
    return ilce && il ? `${ilce}, ${il}` : ilce || il || null;
  }
  if (k.seciliIlceAdi && k.seciliIlAdi) return `${k.seciliIlceAdi}, ${k.seciliIlAdi}`;
  return k.seciliIlAdi || null;
}

/**
 * Kıble sekmesi. Yön tek kaynaktan (`useKible`) gelir; iki mod aynı aboneliği paylaşır,
 * mod değiştirmek sensörleri yeniden başlatmaz.
 *
 * ODAK KAPISI: sekmeler mount kalır (`detachInactiveScreens={false}`). Sensörler ve kamera
 * YALNIZ sekme odaktayken (ve uygulama ön plandayken — `useKible`) çalışır. Pusula bir kez
 * görüldükten sonra sekmeden çıkınca da mount KALIR (sensörsüz, hareketsiz): kaldırılsaydı
 * her dönüşte kadran baştan kurulur, sekmeye geçiş takılırdı. Kamera görünümü ise çıkışta
 * kaldırılır (kamerayı bırakır).
 */
export const KibleSayfasi = () => {
  const [mod, setModHam] = useState<Mod>('pusula');
  const renkler = useRenkler();
  const odakta = useIsFocused();
  const hareketAzalt = useHareketAzalt();
  const kible = useKible(odakta);
  useKibleSonrasi(odakta);
  // Sekme hiç açılmadıysa hiçbir şey çizilmez (açılışta gizli sekme iş yapmasın).
  const [goruldu, setGoruldu] = useState(odakta);
  useEffect(() => {
    if (odakta) setGoruldu(true);
  }, [odakta]);
  const m = useMetin().kible;
  const konumKaydi = useAppSelector((s) => s.konum);
  const yerAdi = konumKaydi ? gercekYerAdi(konumKaydi) : null;
  const sekmeler = MODLAR.map((key) =>
    key === 'pusula'
      ? { key, label: m.sekme.pusula, a11yLabel: m.sekme.pusulaErisim, aciklama: m.sekme.pusulaAciklama }
      : { key, label: m.sekme.kamera, a11yLabel: m.sekme.kameraErisim, aciklama: m.sekme.kameraAciklama },
  );
  const pusulaYok = kible.pusulaVar === false;
  const kalibrasyonNedeniHesapla = kalibrasyonNedeni({
    dogruluk: kible.pusulaDogrulugu,
    alanBozuk: kible.teshis?.alanBozuk ?? false,
    tutarsiz: kible.teshis?.tutarsiz ?? false,
  });
  const aktifSekme = sekmeler.find((t) => t.key === mod) ?? sekmeler[0];
  useKibleGeriBildirimi(kible.ozet, odakta && kible.izinVerildi);

  // Son seçilen görünüm hatırlanır (yol haritası 3.4: kamera birincil yol). İlk açılış
  // daima Pusula — emülatör/simülatör kare hatları ve kamerasız cihazlar bunu görür; Kamera
  // ancak kullanıcı onu seçtiyse VE kamera izni zaten verilmişse açılışta geri gelir
  // (izin diyaloğu ekrana kendiliğinden fırlamaz).
  const kameraKullanilmaz = kible.pusulaVar === false || kible.vektorGuvenilir === false;
  const setMod = useCallback((yeni: Mod) => {
    setModHam(yeni);
    void Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.KIBLE_MODU, yeni).catch(() => undefined);
  }, []);
  /** Kamera izni sekmeye dokununca, ortak karttan alınır; verilmezse pusulada kalınır. Konum yokken sorulmaz: önce o gerekir. */
  const moduSec = useCallback(
    async (yeni: Mod) => {
      if (yeni === 'kamera' && !kible.hata && !kameraKullanilmaz && !(await izinAl('kible'))) return;
      setMod(yeni);
    },
    [kible.hata, kameraKullanilmaz, setMod],
  );
  useEffect(() => {
    let iptal = false;
    void (async () => {
      try {
        if ((await Depolama.ham(DEPOLAMA_ANAHTARLARI.KIBLE_MODU)) !== 'kamera') return;
        const izin = await Camera.getCameraPermissionsAsync();
        if (!iptal && izin?.granted) setModHam('kamera');
      } catch {
        // okunamadı → Pusula
      }
    })();
    return () => {
      iptal = true;
    };
  }, []);

  const pusulaya = useCallback(() => setMod('pusula'), [setMod]);
  const kameraya = useCallback(() => void moduSec('kamera'), [moduSec]);

  let govde: React.ReactNode;
  if (!goruldu || (!odakta && mod === 'kamera')) {
    govde = null;
  } else if (kible.yukleniyor) {
    govde = (
      <View style={styles.orta}>
        <Yukleniyor metin={m.sayfa.baslatiliyor} />
      </View>
    );
  } else if (kible.hata) {
    const izinSorunu = !kible.izinVerildi && kible.izinTekrarSorulabilir !== null;
    govde = (
      <View style={styles.orta}>
        {!izinSorunu && <Text style={[styles.hataMetni, { color: renkler.metin }]}>{kible.hata}</Text>}
        {izinSorunu && (
          <DurumSatiri
            testID="kible-izin-satiri"
            style={{ marginTop: 16, alignSelf: 'stretch' }}
            durum={{
              tip: 'uyari',
              metin: m.sayfa.izinKapali,
              eylem: 'konumIzni',
            }}
            onSonra={() => void kible.izinIste()}
          />
        )}
      </View>
    );
  } else if (mod === 'kamera') {
    govde = (
      <KameraGorunumu
        aktif={odakta}
        kibleAcisi={kible.kibleAcisi}
        konum={kible.konum}
        ozet={kible.ozet}
        abone={kible.abone}
        vektorGuvenilir={kible.pusulaVar === false ? false : kible.vektorGuvenilir}
        hareketAzalt={hareketAzalt}
        onPusulaya={pusulaya}
      />
    );
  } else {
    govde = (
      <PusulaGorunumu
        kibleAcisi={kible.kibleAcisi}
        konum={kible.konum}
        ozet={kible.ozet}
        abone={kible.abone}
        pusulaDogrulugu={kible.pusulaDogrulugu}
        hareketAzalt={hareketAzalt}
        onKameraya={pusulaYok ? undefined : kameraya}
        statik={pusulaYok}
        yerAdi={yerAdi}
        kalibrasyonAcik={kalibrasyonNedeniHesapla !== null}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: renkler.arkaplan }]} edges={['top', 'left', 'right']}>
      <View style={[styles.header, { borderBottomColor: renkler.sinir }]}>
        <Text style={[styles.title, { color: renkler.metin }]} accessibilityRole="header">
          {m.baslik}
        </Text>
      </View>

      <View style={styles.tabWrapper}>
        <View style={[styles.tabContainer, { backgroundColor: renkler.kartArkaplan, borderColor: renkler.sinir }]}>
          {sekmeler.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabButton, mod === tab.key && { backgroundColor: renkler.birincil }]}
              onPress={() => void moduSec(tab.key)}
              accessibilityLabel={tab.a11yLabel}
              accessibilityRole="tab"
              accessibilityState={{ selected: mod === tab.key }}
            >
              <FontAwesome5
                name={tab.key === 'pusula' ? 'compass' : 'camera'}
                size={13}
                color={mod === tab.key ? renkler.birincilMetin : renkler.metinIkincil}
                style={{ marginRight: 8 }}
              />
              <Text style={[styles.tabText, { color: mod === tab.key ? renkler.birincilMetin : renkler.metin }]}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Tek satır, yalnız işe yaradığında: yükleme/hata/izin ekranında ve pusulasız cihazda
            (statik kadran kendi bilgi satırını taşır) gizli — duruma uymayan yönerge yalan olurdu. */}
        {goruldu && !kible.yukleniyor && !kible.hata && !(pusulaYok && mod === 'pusula') && (
          <Text
            testID="kible-mod-aciklamasi"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.modAciklama, { color: renkler.metinIkincil }]}
          >
            {aktifSekme.aciklama}
          </Text>
        )}
      </View>

      <View style={styles.content}>
        {govde}
        {/* Kalibrasyon rehberi: iki modda da AYNI bileşen, yalnız yön güvenilmezken. */}
        {odakta && kible.izinVerildi && !kible.yukleniyor && !kible.hata && !pusulaYok && (
          <KalibrasyonRehberi neden={kalibrasyonNedeniHesapla} abone={kible.abone} hareketAzalt={hareketAzalt} />
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: { fontSize: 18, fontWeight: 'bold' },
  tabWrapper: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  tabContainer: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  tabButton: { flex: 1, flexDirection: 'row', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontWeight: '600', fontSize: 14 },
  modAciklama: { fontSize: 14, lineHeight: 20, marginTop: 10 },
  content: { flex: 1 },
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  hataMetni: { textAlign: 'center', fontSize: 14, marginBottom: 10 },
});
