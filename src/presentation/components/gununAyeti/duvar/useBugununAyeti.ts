/**
 * Şu an gösterilen ayet ve öncekiler; widget ve duvar kâğıdıyla aynı seçimden (`sonDilimler`,
 * kullanıcının sıklığıyla); konum yoksa gün sınırı 05:00.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { aktifNamazGunu, gununAyetiGorunumu, sonDilimler, type AyetSikligi, type GununAyetiGorunumu } from '../../../../core/icerik/gununAyeti';
import { anIcerigi, anResmi, type AnIcerigi, type AnResmi, type DuvarAni } from '../../../../core/icerik/duvarAnlari';
import { koordinatImsakKaynagi, koordinatVakitBaslangiclari, koordinatVakitKaynagi } from '../../../../core/icerik/gununAyetiYuku';
import type { GununAyetiServisi as ServisTipi } from '../../../../domain/services/GununAyetiServisi';
import { useAppSelector } from '../../../store/hooks';
import { useAktifDil, useMetin } from '../../../hooks/useMetin';

/** Native köprüyü (siri modülü) jest'te ve açılışta yüklememek için tembel. */
const servis = (): ServisTipi =>
  (require('../../../../domain/services/GununAyetiServisi') as typeof import('../../../../domain/services/GununAyetiServisi')).GununAyetiServisi.getInstance();

/** Ayetin değişme sıklığı; ayar değişince bütün açık ekranlar yenilenir. */
export function useAyetSikligi(): AyetSikligi {
  const siklik = useSyncExternalStore(servis().siklikDinle, servis().siklikAnlik);
  useEffect(() => {
    if (siklik === null) void servis().siklikOku();
  }, [siklik]);
  return siklik ?? 'gun';
}

export interface GosterilenAyet {
  /** Namaz günü (YYYY-MM-DD). */
  gun: string;
  /** Gösterilmeye başladığı an. */
  baslangic: Date;
  /** Vakitle başladıysa vaktin sırası (`AyetDilimi.vakit`). */
  vakit?: number;
  ayet: GununAyetiGorunumu;
}

/** İlki şu anki ayet, ardından `onceki` kadar eski ayet. Ekran açıkken ayet değişirse yenilenir. */
export function useSonAyetler(onceki: number): GosterilenAyet[] {
  const sozlukler = useMetin();
  const dil = useAktifDil();
  const siklik = useAyetSikligi();
  const koordinat = useAppSelector((state) => state.konum.koordinatlar);
  const lat = koordinat?.lat ?? 0;
  const lng = koordinat?.lng ?? 0;
  const [dakika, setDakika] = useState(() => Math.floor(Date.now() / 60000));
  useEffect(() => {
    const z = setInterval(() => setDakika(Math.floor(Date.now() / 60000)), 60000);
    return () => clearInterval(z);
  }, []);
  const dilimler = useMemo(
    () => sonDilimler(new Date(dakika * 60000), koordinatImsakKaynagi({ lat, lng }), siklik, koordinatVakitBaslangiclari({ lat, lng }), onceki, dil),
    [dakika, lat, lng, siklik, onceki, dil]
  );
  // Ayet aynıysa aynı nesne döner: önizlemeler dakikada bir yeniden çizilmez.
  const anahtar = `${dil}|${dilimler.map((d) => `${d.baslangicMs}:${d.vakit}:${d.kayit.ref}`).join()}`;
  return useMemo(
    () => dilimler.map((d) => ({ gun: d.gun, baslangic: new Date(d.baslangicMs), vakit: d.vakit, ayet: gununAyetiGorunumu(d.kayit, dil) })),
    // `sozlukler`: alfabe (Latin/Kiril) değişince meal yeniden çevrilir; dil aynı kalır, sözlük referansı değişir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [anahtar, sozlukler]
  );
}

export const useBugununAyeti = (): GununAyetiGorunumu => useSonAyetler(0)[0].ayet;

/** Anın ayeti, durum yazısı ve şu anki ışıkla resmi (düzenleyicinin önizlemesi); `null` = günlük görünüm. */
export function useAnIcerigi(an: DuvarAni | null): (AnIcerigi & { resim: AnResmi }) | null {
  const sozlukler = useMetin();
  const dil = useAktifDil();
  const koordinat = useAppSelector((state) => state.konum.koordinatlar);
  const lat = koordinat?.lat ?? 0;
  const lng = koordinat?.lng ?? 0;
  return useMemo(() => {
    if (!an) return null;
    const simdi = new Date();
    const vakitler = koordinatVakitKaynagi({ lat, lng })(aktifNamazGunu(simdi, koordinatImsakKaynagi({ lat, lng })));
    return { ...anIcerigi(an, dil), resim: anResmi(an, simdi.getTime(), vakitler) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [an, dil, sozlukler, lat, lng]);
}
