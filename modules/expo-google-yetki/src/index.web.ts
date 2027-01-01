/**
 * Google Drive yetkisinin tarayıcı karşılığı: Google Identity Services belirteç akışı. Telefonla aynı Cloud
 * projesindeki "Web" istemcisini ister; kimliği derlemede EXPO_PUBLIC_GOOGLE_WEB_ISTEMCI ile verilir, yoksa
 * eşitleme hiç sunulmaz. Google'ın betiği yalnız kullanıcı bağlanırken yüklenir.
 */
import * as Depo from 'expo-secure-store';

import { GoogleYetkiSonucu, yetkiSonucunuCoz } from './yetkiSonucu';

export type { GoogleYetkiSonucu };
export { yetkiSonucunuCoz };

interface GisYaniti {
    access_token?: string;
    expires_in?: number | string;
    scope?: string;
    error?: string;
}
interface Gis {
    initTokenClient(a: {
        client_id: string;
        scope: string;
        callback: (y: GisYaniti) => void;
        error_callback: (h: { type?: string }) => void;
    }): { requestAccessToken(): void };
}
type Pencere = { google?: { accounts?: { oauth2?: Gis } } };

const ISTEMCI = process.env.EXPO_PUBLIC_GOOGLE_WEB_ISTEMCI ?? '';
const KAYIT = 'namaz_esitleme_drive_web_belirteci';
const gis = () => (globalThis as Pencere).google?.accounts?.oauth2;

const betigiYukle = async (): Promise<Gis | undefined> => {
    if (!gis()) {
        await new Promise<void>((coz) => {
            const betik = document.createElement('script');
            betik.src = 'https://accounts.google.com/gsi/client';
            betik.onload = betik.onerror = () => coz();
            document.head.appendChild(betik);
        });
    }
    return gis();
};

export const googleYetkisiKullanilabilirMi = (): boolean => ISTEMCI !== '';

/**
 * Tarayıcıda belirteç yalnız kullanıcının dokunuşuyla alınır ve yaklaşık bir saat yaşar. Sessiz kip kayıtlı
 * belirteci verir; süresi dolduysa `cozumGerekli` döner ve ekran "Yeniden bağlanın" der.
 */
export async function googleYetkiAl(kapsamlar: string[], etkilesimli: boolean): Promise<GoogleYetkiSonucu> {
    if (!etkilesimli) {
        const ham = await Depo.getItemAsync(KAYIT).catch(() => null);
        const k = ham ? (JSON.parse(ham) as { belirtec: string; kapsamlar: string[]; bitis: number }) : null;
        return k && k.bitis > Date.now() ? { durum: 'izin', ...k } : { durum: 'cozumGerekli' };
    }
    const oauth2 = await betigiYukle();
    if (!oauth2) return { durum: 'agYok' };
    const yanit = await new Promise<GisYaniti>((coz) =>
        oauth2
            .initTokenClient({
                client_id: ISTEMCI,
                scope: kapsamlar.join(' '),
                callback: coz,
                error_callback: (h) => coz({ error: h.type }),
            })
            .requestAccessToken()
    );
    if (yanit.error === 'access_denied' || yanit.error === 'popup_closed') return { durum: 'iptal' };
    if (!yanit.access_token) return { durum: 'hata', mesaj: yanit.error };
    const verilen = (yanit.scope ?? '').split(' ');
    // Bir dakika pay: istek yoldayken süresi dolmasın.
    const bitis = Date.now() + (Number(yanit.expires_in) - 60) * 1000;
    await Depo.setItemAsync(KAYIT, JSON.stringify({ belirtec: yanit.access_token, kapsamlar: verilen, bitis }));
    return { durum: 'izin', belirtec: yanit.access_token, kapsamlar: verilen };
}

export async function googleBelirteciTemizle(_belirtec: string): Promise<boolean> {
    await Depo.deleteItemAsync(KAYIT);
    return true;
}

/** `false`: izni sağlayıcı HTTP ile geri alır. */
export const googleErisimiGeriAl = async (_kapsamlar: string[]): Promise<boolean> => false;
