/**
 * Dünün kaydı ve sabah sorusu. Kayıt diskten okunur (ekran yalnız gösterilen günü tutar);
 * bildirimden, widget'tan ya da saatten gelen işaret de dinleyiciyle yansır.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { GunlukNamazlar } from '../../core/types';
import type { NamazAdi } from '../../core/constants/UygulamaSabitleri';
import { DEPOLAMA_ANAHTARLARI, namazAdiGoster } from '../../core/constants/UygulamaSabitleri';
import { dunEksikVakitler } from '../../core/anaEkran/dunEksik';
import { saatMetni } from '../../core/anaEkran/vakitAraligi';
import { KAZA_ADINDAN_VAKTE } from '../../core/kaza/kazaHareketi';
import { gunKapanisAni } from '../../core/seri/gunKapanisi';
import { ozelGunAktifMi } from '../../core/seri/ozelGunKapisi';
import { gunEkle } from '../../core/utils/TarihYardimcisi';
import { bicim, metin } from '../../core/dil/aktifDil';
import { Depolama } from '../../data/local/Depolama';
import { kayitDegistiDinleyicisiEkle, localNamazlariGetir } from '../../data/local/LocalNamazServisi';
import { localKazayaBorcEkle } from '../../data/local/LocalKazaServisi';
import { BildirimServisi, vakitAdiToNamazAdi } from '../../domain/services/BildirimServisi';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { namazDurumunuDegistir } from '../store/namazSlice';
import { kazaVerileriniYukle } from '../store/kazaSlice';
import { useFeedback } from '../../core/feedback';
import { useHesapSurumu } from './useHesapSurumu';

/** "Allah kabul etsin" satırının ekranda kaldığı süre. */
const SONUC_SURESI_MS = 4000;

export type DunEksikDurumu =
    | { tur: 'soru' | 'kaza'; vakit: NamazAdi }
    | { tur: 'tamam'; vakit: NamazAdi; gunTamam: boolean };

/** Süresi geçmiş günün işaretinde gösterilen açıklama (kayıt düzelir, seri değişmez). */
export const gecIsaretBildir = (vakit: NamazAdi): void =>
    kisaBildirimGoster(bicim(metin().anaEkran.dunEksik.gec, { vakit: namazAdiGoster(vakit) }), true);

const KILMADIM_AYRACI = '|';

export function useDunEksik(aktifGun: string, koordinat: { lat: number; lng: number } | null | undefined) {
    const dispatch = useAppDispatch();
    const ozelGunAyarlari = useAppSelector((s) => s.seri.ozelGunAyarlari);
    const kazaDurumu = useAppSelector((s) => s.kaza?.kazaDurumu);
    const hesapSurumu = useHesapSurumu();
    const { namazTamamlandiFeedback } = useFeedback();
    const dun = gunEkle(aktifGun, -1);
    const [okunan, setOkunan] = useState<GunlukNamazlar | null>(null);
    // Okunana dek `null`: "Kılmadım" denmiş kart açılışta yanıp sönmesin.
    const [kilmadimKaydi, setKilmadimKaydi] = useState<string | null>(null);
    const [sonuc, setSonuc] = useState<DunEksikDurumu | null>(null);
    const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        let bagli = true;
        const oku = () => {
            void localNamazlariGetir(dun)
                .catch(() => undefined)
                .then((yanit) => {
                    if (!bagli) return;
                    const yeni = yanit?.veri ?? { tarih: dun, namazlar: [] };
                    // Aynı içerikte aynı nesne kalır: seri kontrolü boşuna koşmasın.
                    setOkunan((eski) => (JSON.stringify(eski) === JSON.stringify(yeni) ? eski : yeni));
                });
        };
        oku();
        kayitDegistiDinleyicisiEkle('dunEksik', oku);
        const abonelik = AppState.addEventListener('change', (d) => {
            if (d === 'active') oku();
        });
        return () => {
            bagli = false;
            kayitDegistiDinleyicisiEkle('dunEksik', null);
            abonelik?.remove();
        };
    }, [dun]);

    useEffect(() => {
        let bagli = true;
        Depolama.ham(DEPOLAMA_ANAHTARLARI.DUN_KILMADIM)
            .catch(() => null)
            .then((d) => bagli && setKilmadimKaydi(d ?? ''));
        return () => {
            bagli = false;
            if (zamanlayici.current) clearTimeout(zamanlayici.current);
        };
    }, []);

    useEffect(() => setSonuc(null), [dun]);

    const lat = koordinat?.lat;
    const lng = koordinat?.lng;
    const kapanis = useMemo(
        () => gunKapanisAni(dun, lat !== undefined && lng !== undefined ? { lat, lng } : null),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- hesapSurumu: hesap yöntemi değişince öğle kayar
        [dun, lat, lng, hesapSurumu]
    );
    const kayit = okunan?.tarih === dun ? okunan : null;
    // Öğle girince vakit değişir ve ekran yeniden çizilir; ayrı zamanlayıcı gerekmez.
    const kapandi = new Date() >= kapanis;
    const [kilmadimGunu, kilmadimVakitler = ''] = (kilmadimKaydi ?? '').split(KILMADIM_AYRACI);
    const kilmadim = kilmadimGunu === dun ? kilmadimVakitler.split(',').filter(Boolean) : [];
    const eksikler =
        kilmadimKaydi === null
            ? []
            : dunEksikVakitler({ kayit, kapandi, ozelGun: ozelGunAktifMi(dun, ozelGunAyarlari), kilmadim });
    const durum: DunEksikDurumu | null = sonuc ?? (eksikler.length > 0 ? { tur: 'soru', vakit: eksikler[0] } : null);
    const kalanEksik = kayit?.namazlar.filter((n) => !n.tamamlandi).length ?? 0;

    const kildim = useCallback(
        async (vakit: NamazAdi) => {
            setSonuc({ tur: 'tamam', vakit, gunTamam: kalanEksik === 1 });
            if (zamanlayici.current) clearTimeout(zamanlayici.current);
            zamanlayici.current = setTimeout(() => setSonuc(null), SONUC_SURESI_MS);
            void namazTamamlandiFeedback();
            const yazilan = await dispatch(namazDurumunuDegistir({ tarih: dun, namazAdi: vakit, tamamlandi: true, kaynak: 'dun' }))
                .unwrap()
                .catch(() => null);
            if (!yazilan) {
                // Kaydedilemedi: soru geri gelir, hatırlatmalar yerinde kalır.
                setSonuc(null);
                kisaBildirimGoster(metin().kaza.ayrinti.hata);
                return;
            }
            if (yazilan.gec) {
                setSonuc(null);
                gecIsaretBildir(vakit);
            }
            const vakitAdi = Object.keys(vakitAdiToNamazAdi).find((v) => vakitAdiToNamazAdi[v] === vakit);
            if (vakitAdi) await BildirimServisi.getInstance().vakitKilindiTemizle(vakitAdi, dun);
        },
        [dispatch, dun, kalanEksik, namazTamamlandiFeedback]
    );

    const kilmadimDe = (vakit: NamazAdi) => {
        const yeni = `${dun}${KILMADIM_AYRACI}${[...kilmadim, vakit].join(',')}`;
        setKilmadimKaydi(yeni);
        void Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.DUN_KILMADIM, yeni).catch(() => undefined);
        // Otomatik ekleme bu vakti zaten saydıysa yeniden sorulmaz.
        const kazaVakti = KAZA_ADINDAN_VAKTE[vakit];
        const zatenKazada = !!kazaDurumu?.otomatikKayitlar?.some((k) => k.gun === dun && k.vakit === kazaVakti);
        setSonuc(zatenKazada ? null : { tur: 'kaza', vakit });
    };

    const kazayaEkle = async (vakit: NamazAdi) => {
        setSonuc(null);
        const yanit = await localKazayaBorcEkle([{ gun: dun, vakit: KAZA_ADINDAN_VAKTE[vakit] }]);
        kisaBildirimGoster(yanit.basarili ? `${bicim(metin().kaza.oneri.kazasi, { kaza: namazAdiGoster(vakit) })} +1` : metin().kaza.ayrinti.hata);
        if (yanit.basarili) void dispatch(kazaVerileriniYukle());
    };

    return {
        dun,
        /** Dünün kaydı (okunana dek `null`; okunamazsa boş). İçerik değişmedikçe aynı nesne. */
        kayit,
        kapandi,
        kapanisSaati: saatMetni(kapanis),
        durum,
        kildim,
        kilmadim: kilmadimDe,
        kazayaEkle,
        kapat: () => setSonuc(null),
    };
}
