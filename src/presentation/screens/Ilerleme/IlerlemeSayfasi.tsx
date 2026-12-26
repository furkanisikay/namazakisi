/**
 * İlerleme sekmesi (sade tasarım Dalga 4) — tek kaydırmalı sayfada:
 *
 *   1. Anlam kapıları (namazda söylenen sözler) — sayıdan önce anlam,
 *   2. Seri (gök paneli + tesbih + söz) — kayıt,
 *   3. Kılma oranı (Haftalık · Aylık, tek basit seçici; hedef seri eşiğinden türer),
 *   4. Seviye ve rozetler.
 *
 * Eskiden: İstatistik sekmesi (Günlük/Haftalık/Aylık/Seri iç sekme çubuğu) + ayrı
 * Rozetler sekmesi. Sayfa kendi başlığını taşır (sekme kökü istisnası).
 *
 * ODAK: sekmeler mount kalır (`detachInactiveScreens={false}`); seri bölümü de mount
 * KALIR. Sekmeden çıkınca süren animasyonlar son karesine atlar (`gokHareketi`), geri
 * dönünce gök paneli yeniden kurulmaz ve açılış yeniden oynamaz; yalnız günün kayıtları
 * diskten tazelenir, değişmediyse hiçbir şey yeniden çizilmez. Eskiden her girişte panel
 * baştan kuruluyordu, geri dönüş takılmasının kaynağı buydu. İstatistik her odakta
 * tazelenir (`useFocusEffect`).
 *
 * BOŞTA SIFIR HAREKET: gök panelinin nabız/parıltısı sonludur (bir nefes) ve kaydırma
 * başlayınca (`onScrollBeginDrag`) hemen durur — `gokHareketi` bağlamı.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { haftalikIstatistikleriYukle, aylikIstatistikleriYukle } from '../../store/namazSlice';
import { useRenkler } from '../../../core/theme';
import { KapilarBolumu } from '../../components/namazSozu/KapilarBolumu';
import { SeriSekmesi } from '../Seri/SeriSekmesi';
import { KilmaOraniBolumu, type KilmaOraniDonemi } from './KilmaOraniBolumu';
import { RozetlerBolumu } from './RozetlerBolumu';
import { GokHareketiBaglami } from '../Seri/gokHareketi';
import { useMetin } from '../../hooks/useMetin';
import { localIlkKayitTarihi } from '../../../data/local/LocalNamazServisi';
import { bugunuAl } from '../../../core/utils/TarihYardimcisi';
import { anahtardanAyBasi, ayGezinmesiHesapla, tarihtenAyAnahtari } from '../../../core/seri/ayGezinmesi';
import type { AyGezinmeIslemleri } from '../Seri/AyOklari';

export const IlerlemeSayfasi: React.FC = () => {
  const dispatch = useAppDispatch();
  const renkler = useRenkler();
  const m = useMetin().ilerleme;
  const [donem, setDonem] = useState<KilmaOraniDonemi>('haftalik');
  const { haftalikIstatistik, aylikIstatistik, yukleniyor } = useAppSelector((state) => state.namaz);
  const tamGunEsigi = useAppSelector((state) => state.seri.ayarlar?.tamGunEsigi ?? 5);

  // Geçmiş aylar: gök paneli ve aylık kılma oranı AYNI ayı gösterir. `null` = bu ay.
  const [gorunenAy, setGorunenAy] = useState<number | null>(null);
  const [enEskiAy, setEnEskiAy] = useState<number | null>(null);
  const buAy = tarihtenAyAnahtari(bugunuAl());
  const ayBasi = gorunenAy === null ? undefined : anahtardanAyBasi(gorunenAy);

  const istatistikYukle = useCallback(
    (d: KilmaOraniDonemi) => {
      if (d === 'haftalik') return dispatch(haftalikIstatistikleriYukle());
      return dispatch(aylikIstatistikleriYukle(ayBasi));
    },
    [dispatch, ayBasi]
  );

  useFocusEffect(
    useCallback(() => {
      istatistikYukle(donem);
    }, [istatistikYukle, donem])
  );

  // Alt sınır (ilk kaydın ayı) her odakta tazelenir: yedekten dönen eski kayıtlar da görünsün.
  useFocusEffect(
    useCallback(() => {
      let iptal = false;
      localIlkKayitTarihi().then((t) => {
        if (!iptal) setEnEskiAy(t ? tarihtenAyAnahtari(t) : null);
      });
      return () => {
        iptal = true;
      };
    }, [])
  );

  const gezinmeDurumu = ayGezinmesiHesapla(gorunenAy ?? buAy, { enEski: enEskiAy ?? buAy, buAy });
  const { onceki: oncekiAy, sonraki: sonrakiAy, buAydaMi } = gezinmeDurumu;
  const gezinme: AyGezinmeIslemleri = useMemo(
    () => ({
      onceki: oncekiAy === null ? undefined : () => setGorunenAy(oncekiAy),
      // Bu aya varınca `null`a döner: gün/ay sınırı geçince ekran kendiliğinden yeni aya geçsin.
      sonraki: sonrakiAy === null ? undefined : () => setGorunenAy(sonrakiAy >= buAy ? null : sonrakiAy),
      buAya: buAydaMi ? undefined : () => setGorunenAy(null),
    }),
    [oncekiAy, sonrakiAy, buAydaMi, buAy]
  );

  // Yenileme göstergesi yalnız kullanıcı aşağı çektiğinde döner. Slice'ın `yukleniyor`'una
  // bağlıyken her odakta ve her yüklemede kendiliğinden açılıp kapanıyor, yükleme sırasında
  // kaydırmayı bölüyordu.
  const [yenileniyor, setYenileniyor] = useState(false);
  const yenile = useCallback(() => {
    setYenileniyor(true);
    Promise.resolve(istatistikYukle(donem)).finally(() => setYenileniyor(false));
  }, [istatistikYukle, donem]);

  const donemSec = useCallback((d: KilmaOraniDonemi) => setDonem(d), []);
  // Kaydırma başlayınca ve sekmeden çıkınca gök panelinin animasyonları durur.
  const [gokDurdurma, setGokDurdurma] = useState(0);
  const kaydirmaBasladi = useCallback(() => setGokDurdurma((n) => n + 1), []);
  // Her girişte seri kayıtları diskten tazelenir (başka ekrandan "Kıldım" denmiş olabilir).
  const [odakSayaci, setOdakSayaci] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setOdakSayaci((n) => n + 1);
      return kaydirmaBasladi;
    }, [kaydirmaBasladi])
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: renkler.arkaplan }} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: renkler.sinir }}>
        <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700', color: renkler.metin }}>
          {m.baslik}
        </Text>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        onScrollBeginDrag={kaydirmaBasladi}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl refreshing={yenileniyor} onRefresh={yenile} colors={[renkler.birincil]} />
        }
      >
        <KapilarBolumu />
        <View style={{ height: 12 }} />
        <GokHareketiBaglami.Provider value={gokDurdurma}><SeriSekmesi gomulu gorunenAy={gorunenAy ?? undefined} gezinme={gezinme} tazeleme={odakSayaci} /></GokHareketiBaglami.Provider>
        <View style={{ height: 24 }} />
        <KilmaOraniBolumu
          donem={donem}
          onDonemSec={donemSec}
          haftalik={haftalikIstatistik}
          aylik={aylikIstatistik}
          yukleniyor={yukleniyor}
          tamGunEsigi={tamGunEsigi}
          ayGezinme={gezinme}
        />
        <View style={{ height: 12 }} />
        <RozetlerBolumu />
      </ScrollView>
    </SafeAreaView>
  );
};
