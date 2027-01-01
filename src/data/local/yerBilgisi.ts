/**
 * Koordinatın yer adı ve ülkesi, telefonun içindeki veriden. Konum hiçbir hizmete SORULMAZ
 * (`Location.reverseGeocodeAsync` Android'de Google'a, iPhone'da Apple'a gönderir; nöbetçi
 * `yerBilgisi.test.ts`). Asla fırlatmaz: ad bulunamazsa koordinat yine kullanılır.
 */
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { enYakinSehir } from '../../core/konum/dunyaSehirleri';
import { sinirdaBul } from '../../core/konum/sinirVerisi';
import { koordinatinUlkesi } from '../../core/konum/ulkeTespiti';
import { Logger } from '../../core/utils/Logger';
import { dunyaSehirVerisiniAl } from './dunyaSehirVerisi';

export interface YerBilgisi {
    gpsAdres: { semt: string; ilce: string; il: string } | null;
    ulkeKodu?: string;
}

async function sinirOku(varlikModulu: number): Promise<Uint8Array> {
    const varlik = Asset.fromModule(varlikModulu);
    await varlik.downloadAsync();
    return new Uint8Array(await new File(varlik.localUri ?? varlik.uri).arrayBuffer());
}

const turkiyeYeri = (ad: string): YerBilgisi => {
    const [ilce, il] = ad.split('\t');
    return { gpsAdres: { semt: '', ilce, il }, ulkeKodu: 'TR' };
};

export async function yerBilgisiniBul(lat: number, lng: number): Promise<YerBilgisi> {
    try {
        const ilce = sinirdaBul(await sinirOku(require('../../../assets/konum/ilceler.bin')), lat, lng);
        if (ilce?.km === 0) return turkiyeYeri(ilce.ad);

        const dunya = await dunyaSehirVerisiniAl();
        const ulke = sinirdaBul(await sinirOku(require('../../../assets/konum/ulkeler.bin')), lat, lng);
        // Kıyı ve deniz sınırların dışında kalır: orada en yakın yerleşimin ülkesi geçerli.
        const ulkeKodu = (ulke?.km === 0 ? ulke.ad : koordinatinUlkesi(lat, lng, dunya)) ?? undefined;
        if (ulkeKodu === 'TR' && ilce) return turkiyeYeri(ilce.ad);

        const sehir = dunya && ulkeKodu
            ? enYakinSehir({ ...dunya, sehirler: dunya.sehirler.filter((s) => s.ulke === ulkeKodu) }, lat, lng)
            : null;
        return { gpsAdres: sehir && { semt: '', ilce: '', il: sehir.ad }, ulkeKodu };
    } catch (e) {
        Logger.warn('YerBilgisi', 'Yer adı bulunamadı', e);
        return { gpsAdres: null };
    }
}
