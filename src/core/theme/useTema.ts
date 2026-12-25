/**
 * Tema hook'u
 * Tema context'ine kolay erisim
 */

import { useContext, useMemo } from 'react';
import { TemaContext } from './TemaContext';

/**
 * Tema hook'u
 * @returns Tema context degerleri ve yardimci fonksiyonlar
 */
export const useTema = () => {
  const context = useContext(TemaContext);

  if (!context) {
    throw new Error('useTema hook\'u TemaProvider icinde kullanilmalidir');
  }

  return context;
};

/**
 * Renk hook'u
 * Kolay renk erisimi icin
 */
export const useRenkler = () => {
  const { tema, palet } = useTema();

  return useMemo(() => ({
    // Tema renkleri
    arkaplan: tema.renkler.arkaplan,
    kartArkaplan: tema.renkler.kartArkaplan,
    metin: tema.renkler.metin,
    metinIkincil: tema.renkler.metinIkincil,
    sinir: tema.renkler.sinir,
    // Durum renkleri (düz erişim için)
    basarili: tema.renkler.durum.basarili,
    uyari: tema.renkler.durum.uyari,
    hata: tema.renkler.durum.hata,
    bilgi: tema.renkler.durum.bilgi,
    dikkat: tema.renkler.durum.dikkat,
    // Durum renkleri (iç içe erişim için: renkler.durum.hata)
    durum: tema.renkler.durum,
    // Palet renkleri
    birincil: palet.birincil,
    birincilKoyu: palet.birincilKoyu,
    birincilAcik: palet.birincilAcik,
    vurgu: palet.vurgu,
    // Birincil renk üzerindeki metin rengi (butonlar, vb.)
    birincilMetin: '#FFFFFF',
  }), [tema, palet]);
};

