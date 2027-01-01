/**
 * iPhone'da Camilerim haritasının durumu. Android'de kaynak native `CamiDepo`'dur
 * (`useCamideyim`); iPhone'da native modül yok, yerler AsyncStorage'da tutulur ve cami
 * bildirimi açıksa her değişiklikten sonra bölgeler yeniden kurulur (kendi yeriniz ve
 * favorileriniz izlenir, "Cami değil" dedikleriniz düşer). Algılama alanı ayarı
 * gösterilmez: iOS bölge izlemesi ~100 m ölçeğindedir.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { useAppSelector } from '../store/hooks';
import { kullaniciYeriKimligi, VARSAYILAN_CAMIDEYIM_AYARLARI, type CamideyimAyarlari } from '../../core/cami/camideyimAyarlari';
import { KULLANICI_YERI_ALAN_M, type YerKaydi } from '../../core/cami/camiTipleri';
import { bicim, metin } from '../../core/dil/aktifDil';
import {
    iosCamiBildirimiAcikMi,
    iosCamiBildiriminiYaz,
    iosCamiYeriniGuncelle,
    iosCamiYerleriniOku,
} from '../../domain/services/IosCamiBildirimServisi';
import { KonumTakipServisi } from '../../domain/services/KonumTakipServisi';
import type { YakinCami } from '../../../modules/expo-cami-geofence/src';
import { LISTE_CAMI_SAYISI, type CamideyimDurumu } from './useCamideyim';

/** Veri dosyası (expo-asset) tembel yüklenir: Android ekranları bu kancayı içe aktarsa da çözülmez. */
const yakinAra = async (lat: number, lng: number, k: number): Promise<YakinCami[]> => {
    const { yakinCamileriBul } = require('../../domain/services/IosCamiAramaServisi') as typeof import('../../domain/services/IosCamiAramaServisi');
    return (await yakinCamileriBul(lat, lng, k)).map((c) => ({ ...c, yaricapM: 0, poligonVar: false, poligon: null }));
};

/** Bölgeler güncel yerlerle kurulsun (yalnız cami bildirimi açıkken; izin zaten verilmiştir). */
async function bolgeleriTazele(): Promise<void> {
    if (await iosCamiBildirimiAcikMi()) await KonumTakipServisi.getInstance().camiIzlemesiniKur();
}

export function useIosCamideyim(): CamideyimDurumu {
    const koordinat = useAppSelector((s) => s.konum.koordinatlar);
    const lat = koordinat?.lat ?? 0;
    const lng = koordinat?.lng ?? 0;
    const merkez = useMemo(() => (lat === 0 && lng === 0 ? null : { lat, lng }), [lat, lng]);
    const [yerler, setYerler] = useState<Record<string, YerKaydi>>({});
    const [acik, setAcik] = useState(false);
    const [yakinlar, setYakinlar] = useState<YakinCami[]>([]);
    const [yuklendi, setYuklendi] = useState(false);

    const yenile = useCallback(async () => {
        setYerler(await iosCamiYerleriniOku());
        setAcik(await iosCamiBildirimiAcikMi());
        if (merkez) setYakinlar(await yakinAra(merkez.lat, merkez.lng, LISTE_CAMI_SAYISI));
        setYuklendi(true);
    }, [merkez]);

    useEffect(() => {
        yenile().catch(() => setYuklendi(true));
        const abonelik = AppState.addEventListener('change', (s) => {
            if (s === 'active') yenile().catch(() => undefined);
        });
        return () => abonelik.remove();
    }, [yenile]);

    const ayarlar = useMemo<CamideyimAyarlari>(() => ({ ...VARSAYILAN_CAMIDEYIM_AYARLARI, aktif: acik, yerler }), [acik, yerler]);

    const yerGuncelle = useCallback(async (id: string, d: Partial<YerKaydi>) => {
        setYerler(await iosCamiYeriniGuncelle(id, d));
        await bolgeleriTazele();
    }, []);

    const yerSil = useCallback(async (id: string) => {
        setYerler(await iosCamiYeriniGuncelle(id, null));
        await bolgeleriTazele();
    }, []);

    const yerEkle = useCallback(async (yer: { lat: number; lng: number; ad?: string }): Promise<string> => {
        const id = kullaniciYeriKimligi(Date.now());
        const sayi = Object.values(await iosCamiYerleriniOku()).filter((y) => y.kendi).length + 1;
        const ad = yer.ad?.trim() || (sayi === 1 ? metin().cami.eklenenYer : bicim(metin().cami.eklenenYerSirali, { n: sayi }));
        setYerler(await iosCamiYeriniGuncelle(id, { durum: 'normal', kendi: true, ad, lat: yer.lat, lng: yer.lng, alanM: KULLANICI_YERI_ALAN_M }));
        await bolgeleriTazele();
        return id;
    }, []);

    const bulundugumYeriEkle = useCallback(async (): Promise<boolean> => {
        try {
            const izin = await Location.getForegroundPermissionsAsync();
            if (izin?.status !== 'granted' && (await Location.requestForegroundPermissionsAsync())?.status !== 'granted') return false;
            const konum = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            if (!konum?.coords) return false;
            await yerEkle({ lat: konum.coords.latitude, lng: konum.coords.longitude });
            return true;
        } catch {
            return false;
        }
    }, [yerEkle]);

    const guncelle = useCallback(async (d: Partial<CamideyimAyarlari>): Promise<string> => {
        if (typeof d.aktif === 'boolean') {
            await iosCamiBildiriminiYaz(d.aktif);
            setAcik(d.aktif);
        }
        return 'kuruldu';
    }, []);

    const bos = useCallback(async () => undefined, []);

    return {
        kullanilabilir: true,
        yuklendi,
        merkez,
        ayarlar,
        durum: null,
        yakinlar,
        olaylar: [],
        yenile,
        guncelle,
        yerGuncelle,
        yerSil,
        bulundugumYeriEkle,
        yerEkle,
        soruyuCevapla: bos,
        gunluguTemizle: bos,
        yakinAra,
        sinirAyari: false,
        hassas: null,
    };
}
