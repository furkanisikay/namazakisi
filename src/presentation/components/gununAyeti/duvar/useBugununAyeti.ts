/**
 * Şu an gösterilen ayet ve öncekiler; widget ve duvar kâğıdıyla aynı seçimden (`sonDilimler`,
 * kullanıcının sıklığıyla); konum yoksa gün sınırı 05:00.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { aktifNamazGunu, dilimGorunumu, siradakiBilgi, sonDilimler, suankiSira, type AyetSikligi, type GununAyetiGorunumu, type GunlukIcerik } from '../../../../core/icerik/gununAyeti';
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

/** Ne gösterilsin (ayet, bilgi, ikisi, sırayla)? Sıklıkla aynı yayından yenilenir. */
export function useGunlukIcerik(): GunlukIcerik {
  const icerik = useSyncExternalStore(servis().siklikDinle, servis().icerikAnlik);
  useEffect(() => {
    if (icerik === null) void servis().icerikOku();
  }, [icerik]);
  return icerik ?? 'ayet';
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

function useDakika(): number {
  const [dakika, setDakika] = useState(() => Math.floor(Date.now() / 60000));
  useEffect(() => {
    const z = setInterval(() => setDakika(Math.floor(Date.now() / 60000)), 60000);
    return () => clearInterval(z);
  }, []);
  return dakika;
}

/** İlki şu anki ayet ya da bilgi, ardından `onceki` kadar eskisi. `zorla` kişinin seçiminin yerine geçer. */
export function useSonAyetler(onceki: number, zorla?: GunlukIcerik): GosterilenAyet[] {
  const sozlukler = useMetin();
  const dil = useAktifDil();
  const siklik = useAyetSikligi();
  const secilen = useGunlukIcerik();
  const icerik = zorla ?? secilen;
  const koordinat = useAppSelector((state) => state.konum.koordinatlar);
  const lat = koordinat?.lat ?? 0;
  const lng = koordinat?.lng ?? 0;
  const dakika = useDakika();
  const dilimler = useMemo(
    () => sonDilimler(new Date(dakika * 60000), koordinatImsakKaynagi({ lat, lng }), siklik, koordinatVakitBaslangiclari({ lat, lng }), onceki, dil),
    [dakika, lat, lng, siklik, onceki, dil]
  );
  // Ayet aynıysa aynı nesne döner: önizlemeler dakikada bir yeniden çizilmez.
  const anahtar = `${dil}|${icerik}|${dilimler.map((d) => `${d.baslangicMs}:${d.vakit}:${d.sira}:${d.kayit.ref}`).join()}`;
  return useMemo(
    () => dilimler.map((d) => ({ gun: d.gun, baslangic: new Date(d.baslangicMs), vakit: d.vakit, ayet: dilimGorunumu(d, icerik, dil) })),
    // `sozlukler`: alfabe (Latin/Kiril) değişince meal yeniden çevrilir; dil aynı kalır, sözlük referansı değişir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [anahtar, sozlukler]
  );
}

export const useBugununAyeti = (): GununAyetiGorunumu => useSonAyetler(0)[0].ayet;

/** Sıradaki bilginin sorusu; hangi seçim yapılmış olursa olsun (ana sayfa satırı). */
export function useBugununSorusu(): string {
  const sozlukler = useMetin();
  const dil = useAktifDil();
  const siklik = useAyetSikligi();
  const koordinat = useAppSelector((state) => state.konum.koordinatlar);
  const lat = koordinat?.lat ?? 0;
  const lng = koordinat?.lng ?? 0;
  const dakika = useDakika();
  const sira = useMemo(
    () => suankiSira(new Date(dakika * 60000), koordinatImsakKaynagi({ lat, lng }), siklik, koordinatVakitBaslangiclari({ lat, lng })),
    [dakika, lat, lng, siklik]
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => siradakiBilgi(sira, dil).soru, [sira, dil, sozlukler]);
}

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
