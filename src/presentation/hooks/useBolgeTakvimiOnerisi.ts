/**
 * "Bölgenizin takvimine geçelim mi?" — ülke değişince BİR KEZ sorulan öneri.
 *
 * Ülke: konum kaydından (elle seçim, GPS ters kodlaması) ya da GPS koordinatından
 * çevrimdışı tespit (`core/konum/ulkeTespiti`). Karar saf `bolgeOnerisi`'nde: yöntem asla
 * sessizce değişmez, aynı ülke için ikinci kez sorulmaz. Hesap ayarı yüklenmeden karar
 * verilmez (initialState Diyanet'i gerçek veri sanmamak için).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { hesapAyariniKaydet } from '../store/hesapSlice';
import { konumAyarlariniYukle } from '../store/konumSlice';
import { tespitEdilenUlkeyiYaz } from '../../data/local/LocalKonumServisi';
import { etkilesimSonrasi } from '../components/ortak/etkilesimSonrasi';
import { Logger } from '../../core/utils/Logger';
import { bolgeOnerisi, type BolgeOnerisi } from '../../core/vakit/ulkeProfilleri';
import { kayitliUlkeKodu, koordinatinUlkesi } from '../../core/konum/ulkeTespiti';

export interface BolgeTakvimiOnerisi {
  ulke: string;
  oneri: BolgeOnerisi;
  kabul: () => void;
  /** Resmî kurumun alternatif takvimine geçer (yalnız `oneri.alternatif` varken). */
  alternatifiKabul: () => void;
  reddet: () => void;
}

export function useBolgeTakvimiOnerisi(): BolgeTakvimiOnerisi | null {
  const dispatch = useAppDispatch();
  const hesap = useAppSelector((s) => s.hesap);
  const konum = useAppSelector((s) => s.konum);
  const [tespitEdilen, setTespitEdilen] = useState<string | null>(null);

  const kayitli = kayitliUlkeKodu(konum);
  const lat = konum.koordinatlar?.lat;
  const lng = konum.koordinatlar?.lng;

  // GPS'te ülke kayıtta yoksa koordinattan bul ve KAYDA yaz: 34 bin şehirlik veri her
  // açılışta yeniden çözülmesin. İlk çizimin arkasına bırakılır.
  const izgara = typeof lat === 'number' && typeof lng === 'number' ? `${lat.toFixed(1)},${lng.toFixed(1)}` : '';
  useEffect(() => {
    if (kayitli || !izgara || typeof lat !== 'number' || typeof lng !== 'number') {
      setTespitEdilen(null);
      return;
    }
    let iptal = false;
    // Tembel require: varlık okuyucusu expo-asset/expo-file-system yükler (native modül yoksa,
    // ör. jest, yükleme atlanır ve yalnız Türkiye ilçe tablosuyla karar verilir).
    let veriAl: () => Promise<import('../../core/konum/dunyaSehirleri').DunyaSehirVerisi | null>;
    try {
      veriAl = (require('../../data/local/dunyaSehirVerisi') as typeof import('../../data/local/dunyaSehirVerisi')).dunyaSehirVerisiniAl;
    } catch {
      veriAl = async () => null;
    }
    const tespitEt = async () => {
      const veri = await veriAl();
      if (iptal) return;
      const ulkeKodu = koordinatinUlkesi(lat, lng, veri);
      setTespitEdilen(ulkeKodu);
      // Liste okunamadıysa tespit yalnız Türkiye'ye bakar: kalıcı yazılmaz.
      if (ulkeKodu && veri && (await tespitEdilenUlkeyiYaz({ lat, lng }, ulkeKodu))) await dispatch(konumAyarlariniYukle());
    };
    const is = etkilesimSonrasi(() => {
      tespitEt().catch((e) => Logger.warn('BolgeTakvimi', 'Ülke tespiti yapılamadı', e));
    });
    return () => {
      iptal = true;
      is.cancel();
    };
    // lat/lng yalnız ızgara değişince okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kayitli, izgara]);

  const ulke = kayitli ?? tespitEdilen;
  const ayar = hesap?.ayar;
  const oneri = useMemo(
    () => (hesap?.yuklendi && ayar ? bolgeOnerisi(ulke, ayar) : null),
    [hesap?.yuklendi, ayar, ulke],
  );

  const kabul = useCallback(() => {
    if (!ayar || !ulke || !oneri) return;
    void dispatch(
      hesapAyariniKaydet({
        ...ayar,
        profil: oneri.profil,
        ikindi: oneri.ikindi,
        ofsetler: undefined,
        aci: undefined,
        sorulanUlkeler: [...(ayar.sorulanUlkeler ?? []), ulke],
      }),
    );
  }, [dispatch, ayar, ulke, oneri]);

  const alternatifiKabul = useCallback(() => {
    if (!ayar || !ulke || !oneri?.alternatif) return;
    void dispatch(
      hesapAyariniKaydet({
        ...ayar,
        profil: oneri.alternatif,
        ikindi: undefined,
        ofsetler: undefined,
        aci: undefined,
        sorulanUlkeler: [...(ayar.sorulanUlkeler ?? []), ulke],
      }),
    );
  }, [dispatch, ayar, ulke, oneri]);

  const reddet = useCallback(() => {
    if (!ayar || !ulke) return;
    void dispatch(hesapAyariniKaydet({ ...ayar, sorulanUlkeler: [...(ayar.sorulanUlkeler ?? []), ulke] }));
  }, [dispatch, ayar, ulke]);

  if (!oneri || !ulke) return null;
  return { ulke, oneri, kabul, alternatifiKabul, reddet };
}
