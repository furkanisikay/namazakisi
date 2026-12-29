/** Ayarlar'daki "Size göre" kartı: vakitleri toplu işaretleyene ana ekran kutusu. */
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { metin } from '../../core/dil/aktifDil';
import { bugunuAl } from '../../core/utils/TarihYardimcisi';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';

// Tembel: yerel modül köprülerini taşır (testte yok).
const servis = () => require('../../domain/services/KocOneriServisi') as typeof import('../../domain/services/KocOneriServisi');

export function useKutuOnerisi(): { goster: boolean; ekle: () => void; kapat: () => void } {
  const [goster, setGoster] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let iptal = false;
      void servis().kutuKartiGosterilsinMi().then((d) => !iptal && setGoster(d));
      return () => {
        iptal = true;
      };
    }, [])
  );
  const kapat = () => {
    setGoster(false);
    void servis().kutuKartiKapatildi(bugunuAl());
  };
  const ekle = () => {
    // iPhone kutuyu uygulamadan ekletmez; kart durur, yolu söylenir.
    if (Platform.OS === 'ios') {
      kisaBildirimGoster(metin().gununAyeti.ayar.widgetEkleyinAciklamaIos, true);
      return;
    }
    const { namazKutusunuEkle } = require('../../domain/services/namazKutusu') as typeof import('../../domain/services/namazKutusu');
    void namazKutusunuEkle();
  };
  return { goster, ekle, kapat };
}
