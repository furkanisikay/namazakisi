/** Günün namaz sözü, anlam kapıları ve ilk "Kıldım"dan sonra açılan ekranlar. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hadisGosterilir } from '../../core/icerik/nassDili';
import { gununSozu, kapilariHesapla, namazSozleri, type KapiId } from '../../core/namazSozu/namazSozu';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { namazSozleriniYukle, sozGoruldu } from '../store/namazSozuSlice';
import { useMetin } from './useMetin';

/** Fâtiha konuşmasının görüldüğünü aynı kayıtta tutan anahtar (hiçbir kapının sözü değil). */
const KONUSMA_ID = 'konusma';
/** Önce düğmedeki dua görünsün, ekran sonra açılsın. */
const ACILMA_MS = 1600;

export function useNamazKapilari() {
  const dispatch = useAppDispatch();
  const metinler = useMetin();
  const { gorulen, yuklendi } = useAppSelector((s) => s.namazSozu);
  useEffect(() => {
    if (!yuklendi) void dispatch(namazSozleriniYukle());
  }, [dispatch, yuklendi]);
  // `metinler`: sözler etkin dilde kurulur.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sozler = useMemo(() => namazSozleri(), [metinler]);
  const kapilar = useMemo(() => kapilariHesapla(sozler, gorulen), [sozler, gorulen]);
  return { sozler, kapilar, gorulen, yuklendi };
}

/** @param kilindi Aktif günde en az bir vakit kılındı mı (söz o zaman görülmüş sayılır). `etkin`: sahne ekranda mı. */
export function useNamazSozu(gun: string, kilindi: boolean, etkin: boolean) {
  const dispatch = useAppDispatch();
  const { sozler, kapilar, gorulen, yuklendi } = useNamazKapilari();
  const soz = useMemo(() => (yuklendi ? gununSozu(sozler, gorulen, gun) : null), [yuklendi, sozler, gorulen, gun]);
  const [konusma, setKonusma] = useState<'bekliyor' | 'acik' | null>(null);
  const [acikKapi, setAcikKapi] = useState<{ id: KapiId; yeni: boolean } | null>(null);
  const konusmaRef = useRef(konusma);
  konusmaRef.current = konusma;
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (zamanlayici.current) clearTimeout(zamanlayici.current); }, []);

  useEffect(() => {
    if (!etkin || !kilindi || !soz || gorulen[soz.id]) return;
    void dispatch(sozGoruldu({ id: soz.id, gun }));
    // Kapının son sözüyse açılışı göster; Fâtiha ekranının açıldığı gün ikinci ekran üst üste gelmez.
    const kapi = kapilar.find((k) => k.id === soz.kapi);
    const ilkKonusma = konusmaRef.current !== null || (hadisGosterilir() && !gorulen[KONUSMA_ID]);
    if (kapi && kapi.gorulen === kapi.sozler.length - 1 && !ilkKonusma) {
      zamanlayici.current = setTimeout(() => setAcikKapi({ id: kapi.id, yeni: true }), ACILMA_MS);
    }
  }, [etkin, kilindi, soz, gorulen, kapilar, gun, dispatch]);

  /** "Kıldım"dan sonra: ilk kez ise Fâtiha konuşması kendiliğinden açılır, sonra sahneden açılır. */
  const kildimdanSonra = useCallback(() => {
    if (!etkin || !yuklendi || gorulen[KONUSMA_ID] || !hadisGosterilir()) return;
    void dispatch(sozGoruldu({ id: KONUSMA_ID, gun }));
    setKonusma('bekliyor');
    zamanlayici.current = setTimeout(() => setKonusma('acik'), ACILMA_MS);
  }, [etkin, yuklendi, gorulen, dispatch, gun]);

  return {
    soz,
    gorulen,
    konusma,
    /** Ekran açık ya da açılmak üzere: öbür pencereler bekler. */
    mesgul: konusma !== null || acikKapi !== null,
    acikKapi: acikKapi && { kapi: kapilar.find((k) => k.id === acikKapi.id) ?? null, yeni: acikKapi.yeni },
    siradakiKapi: kapilar.find((k) => !k.acik) ?? null,
    kildimdanSonra,
    konusmayiAc: useCallback(() => setKonusma('acik'), []),
    konusmayiKapat: useCallback(() => setKonusma(null), []),
    kapiyiAc: useCallback(() => soz && setAcikKapi({ id: soz.kapi, yeni: false }), [soz]),
    kapiyiKapat: useCallback(() => setAcikKapi(null), []),
  };
}
