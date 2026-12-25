/**
 * Kıble anı: kıble ekranını kapatan kişi büyük ihtimalle namaza durdu. Kapanıştan sonraki
 * 10 dakikaya düşen ara hatırlatmalar tek ve SESSİZ hatırlatma olarak bu sürenin sonuna alınır.
 * Vaktin son hatırlatmasına ve gerçek alarma dokunulmaz (saf).
 */
export const KIBLE_SONRASI_MS = 10 * 60 * 1000;

export const kibleSonrasiSuruyorMu = (kapanisMs: number | null | undefined, simdiMs: number): kapanisMs is number =>
    typeof kapanisMs === 'number' && simdiMs >= kapanisMs && simdiMs < kapanisMs + KIBLE_SONRASI_MS;

/** `adaylar` tek vaktin kronolojik listesidir ve `kapanisMs` anına göre üretilmiştir. */
export function kibleSonrasiDuzenle<T extends { zaman: Date; uyari: { alarm?: boolean } }>(
    adaylar: readonly T[],
    kapanisMs: number,
    sessizlestir: (aday: T, zaman: Date) => T | null
): T[] {
    const sonMs = kapanisMs + KIBLE_SONRASI_MS;
    const ertelenir = (a: T, i: number) =>
        i < adaylar.length - 1 && a.uyari.alarm !== true && a.zaman.getTime() < sonMs;
    const kalan = adaylar.filter((a, i) => !ertelenir(a, i));
    const ertelenen = adaylar.filter(ertelenir).pop();
    // Vaktin son hatırlatması zaten o ana kadar gelecekse araya bir tane daha girmez.
    if (!ertelenen || adaylar[adaylar.length - 1].zaman.getTime() <= sonMs) return kalan;
    const sessiz = sessizlestir(ertelenen, new Date(sonMs));
    return sessiz ? [...kalan, sessiz].sort((a, b) => a.zaman.getTime() - b.zaman.getTime()) : kalan;
}
