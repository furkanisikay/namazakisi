/**
 * İzin istemenin TEK yolu. İzin yetiyorsa kart hiç çıkmadan `true` döner; yetmiyorsa önce
 * açıklama kartı (`IzinKartiKatmani`), sonra telefonun penceresi ya da ayar sayfası açılır.
 *
 *   if (await izinAl('takvim')) …
 *
 * Söz, kart TAMAMEN kapandıktan sonra çözülür: hemen ardından başka bir pencere açılabilir.
 * Hostlar yığındır (`GeriAlBandi` deseni): kart en son bağlanan hostta çıkar. Kökte bir host
 * vardır; RN `<Modal>` içinden çağrılan yerde o modalın ağacına da bir `<IzinKartiKatmani />` koyun.
 */
import { Platform } from 'react-native';
import type { IzinDurumu } from '../../../core/cihaz/durumNotlari';
import type { IzinTuru } from '../../../core/cihaz/izinTurleri';

/** Kart, kapanmakta olan bir modalın ardından istenecekse önce bunu bekleyin (iOS iki pencereyi aynı anda sunamaz). */
export const modalKapansin = (): Promise<void> => new Promise((bitti) => setTimeout(bitti, Platform.OS === 'ios' ? 400 : 0));

export interface IzinIstegi {
    tur: IzinTuru;
    durum: IzinDurumu;
    /** "Her zaman" konum iki adımdır: önce telefonun konum penceresi, sonra ayar sayfası. */
    onceKonum: boolean;
    bitir: (verildi: boolean) => void;
}

type Host = (istek: IzinIstegi) => void;
const hostlar: Host[] = [];
let acik: { tur: IzinTuru; soz: Promise<boolean> } | null = null;

export function izinHostuBagla(host: Host): () => void {
    hostlar.push(host);
    return () => {
        const i = hostlar.indexOf(host);
        if (i >= 0) hostlar.splice(i, 1);
    };
}

async function karar(tur: IzinTuru): Promise<boolean> {
    const { ayardaBiter, izinOku } = require('../../../domain/services/IzinServisi') as typeof import('../../../domain/services/IzinServisi');
    const durum = await izinOku(tur);
    // Okunamayan izinde kart çıkmaz: izin belki var. İşi yapan yer kendi hatasını gösterir.
    if (durum === 'verildi' || durum === null) return true;
    const host = hostlar[hostlar.length - 1];
    if (!host) return false;
    const onceKonum = ayardaBiter(tur) && (await izinOku('konum')) === 'sorulabilir';
    return new Promise<boolean>((bitir) => host({ tur, durum, onceKonum, bitir }));
}

export function izinAl(tur: IzinTuru): Promise<boolean> {
    // Aynı anda tek kart: çift dokunuş aynı sözü alır, başka izin sırasını beklemez.
    if (acik) return acik.tur === tur ? acik.soz : Promise.resolve(false);
    const soz = karar(tur).finally(() => {
        acik = null;
    });
    acik = { tur, soz };
    return soz;
}
