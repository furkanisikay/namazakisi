/**
 * "Günün ayeti" ekranının ve Ayarlar kartının duvar kâğıdı ayarı: okur, yazar, Android'de hemen uygular.
 * Art arda seçimler sırayla yazılır; duvar kâğıdına yalnız SON seçim çizilir.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Logger } from '../../../../core/utils/Logger';
import { VARSAYILAN_DUVAR_AYARI, type DuvarKagidiAyari } from '../../../../core/icerik/gununAyetiYuku';
import type { DuvarKagidiDurumu, GununAyetiServisi as ServisTipi } from '../../../../domain/services/GununAyetiServisi';

/** Native köprüyü (siri modülü) jest'te ve açılışta yüklememek için tembel. */
export const ayetServisi = (): ServisTipi =>
  (require('../../../../domain/services/GununAyetiServisi') as typeof import('../../../../domain/services/GununAyetiServisi')).GununAyetiServisi.getInstance();

export interface DuvarAyariKancasi {
  /** İlk okuma bitene kadar `null`. */
  ayar: DuvarKagidiAyari | null;
  /** Sistem duvar kâğıdını değiştirmeye izin vermiyor (iş ya da okul yönetimi). */
  engelli: boolean;
  /** Son görsel yerleştirilemedi. */
  yazilamadi: boolean;
  /** Yalnız ekranda değiştirir (sürükleme sırasında). */
  goster: (yeni: DuvarKagidiAyari) => void;
  /** Kaydeder; açıksa ve `uygula` ise duvar kâğıdını hemen yeniler. Uygulandıysa `true`. */
  kaydet: (yeni: DuvarKagidiAyari, uygula?: boolean) => Promise<boolean>;
}

export function useDuvarAyari(): DuvarAyariKancasi {
  const android = Platform.OS === 'android';
  const navigation = useNavigation();
  const gezinme = useRef(navigation);
  gezinme.current = navigation;
  const [ayar, setAyar] = useState<DuvarKagidiAyari | null>(null);
  const [durum, setDurum] = useState<DuvarKagidiDurumu | null>(null);
  const [yazilamadi, setYazilamadi] = useState(false);
  const sira = useRef<Promise<unknown>>(Promise.resolve());
  const son = useRef(0);

  const yukle = useCallback(async () => {
    const no = son.current;
    const sv = ayetServisi();
    const [a, d] = await Promise.all([sv.duvarAyariOku(), android ? sv.duvarKagidiDurumu() : null]);
    if (no !== son.current) return; // okurken yeni seçim yapıldı
    setAyar(a);
    setDurum(d);
    setYazilamadi(a.acik && d?.sonHataVar === true);
  }, [android]);

  useEffect(() => {
    let iptal = false;
    yukle().catch(() => {
      if (!iptal) setAyar((a) => a ?? VARSAYILAN_DUVAR_AYARI);
    });
    // Düzenleyiciden dönünce yeniden okunur. Abonelik bir kez kurulur (gezinme nesnesi her çizimde yeni olabilir).
    const kaldir = gezinme.current.addListener?.('focus', () => {
      yukle().catch(() => undefined);
    });
    return () => {
      iptal = true;
      kaldir?.();
    };
  }, [yukle]);

  const goster = useCallback((yeni: DuvarKagidiAyari) => {
    son.current++;
    setAyar(yeni);
  }, []);

  const kaydet = useCallback(
    (yeni: DuvarKagidiAyari, uygula = true): Promise<boolean> => {
      goster(yeni);
      const no = son.current;
      const is = sira.current.then(async () => {
        try {
          const sv = ayetServisi();
          await sv.duvarAyariKaydet(yeni);
          if (!uygula || !yeni.acik || !android || no !== son.current) return false;
          const tamam = await sv.duvarKagidiniSimdiUygula();
          setYazilamadi(!tamam);
          return tamam;
        } catch (e) {
          Logger.warn('GununAyeti', 'Duvar kâğıdı ayarı yazılamadı', e);
          setYazilamadi(true);
          return false;
        }
      });
      sira.current = is;
      return is;
    },
    [android, goster]
  );

  return { ayar, engelli: durum?.engelli === true, yazilamadi, goster, kaydet };
}
