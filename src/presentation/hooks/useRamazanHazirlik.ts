/**
 * Ana ekrandaki Ramazan hazırlık kartının durumu ve tek dokunuşluk eylemi (karar saf:
 * `core/oruc/ramazanHazirlik`). "Sahura kaldırın" oruç günlerine Ramazan'ı ekler ve sahur
 * hatırlatmasını açar; "Şimdi değil" kartı o Ramazan için kapatır (cihaza özgü, yedeklenmez).
 */
import { useCallback, useEffect, useState } from 'react';
import { Depolama } from '../../data/local/Depolama';
import { DEPOLAMA_ANAHTARLARI } from '../../core/constants/UygulamaSabitleri';
import { ramazanHazirlikKarti } from '../../core/oruc/ramazanHazirlik';
import { tarihiISOFormatinaCevir } from '../../core/utils/TarihYardimcisi';
import type { RamazanAraligi } from '../../core/samimiyet/ozelGunler';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { orucAyariniGuncelle } from '../store/orucSlice';
import { kisaBildirimGoster } from '../components/common/KisaBildirim';
import { metin } from '../../core/dil/aktifDil';

export function useRamazanHazirlik(): { ramazan: RamazanAraligi | null; ac: () => void; kapat: () => void } {
    const dispatch = useAppDispatch();
    const oruc = useAppSelector((s) => s.oruc);
    // Kayıt okunana dek kart GÖSTERİLMEZ (kapatılmış kart açılışta bir an yanıp sönmesin).
    const [goruldu, setGoruldu] = useState<string | null | undefined>(undefined);

    useEffect(() => {
        let bagli = true;
        Depolama.ham(DEPOLAMA_ANAHTARLARI.RAMAZAN_KARTI_GORULDU)
            .then((d) => bagli && setGoruldu(d))
            .catch(() => bagli && setGoruldu(null));
        return () => {
            bagli = false;
        };
    }, []);

    const ramazan =
        goruldu === undefined || !oruc?.yuklendi
            ? null
            : ramazanHazirlikKarti({
                  bugun: tarihiISOFormatinaCevir(new Date()),
                  orucAktif: oruc.ayarlar.aktif,
                  ramazanSecili: oruc.ayarlar.gunler.ramazan,
                  goruldu,
              });
    const baslangic = ramazan?.baslangic ?? null;
    const gunler = oruc?.ayarlar.gunler;

    const kapat = useCallback(() => {
        if (!baslangic) return;
        setGoruldu(baslangic);
        void Depolama.hamYaz(DEPOLAMA_ANAHTARLARI.RAMAZAN_KARTI_GORULDU, baslangic).catch(() => undefined);
    }, [baslangic]);

    const ac = useCallback(() => {
        if (!gunler) return;
        kapat();
        void dispatch(orucAyariniGuncelle({ aktif: true, gunler: { ...gunler, ramazan: true } }))
            .unwrap()
            .then(() => kisaBildirimGoster(metin().oruc.hazirlikAcildi, true))
            .catch(() => kisaBildirimGoster(metin().muhafizAyar.hata.guncellenemedi));
    }, [dispatch, gunler, kapat]);

    return { ramazan, ac, kapat };
}
