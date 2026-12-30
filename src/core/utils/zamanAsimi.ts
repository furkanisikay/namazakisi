/** GPS bu sürede yanıt vermezse beklemeden vazgeçilir (kapalı alanda sonsuz bekleme yok). */
export const GPS_ZAMAN_ASIMI_MS = 15000;

/** Sözü `ms` içinde sonuçlanmazsa reddeder. */
export function zamanAsimiyla<T>(is: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((coz, reddet) => {
        const z = setTimeout(() => reddet(new Error('zaman aşımı')), ms); // dil-haric: iç hata, ekranda gösterilmez
        is.then(
            (d) => {
                clearTimeout(z);
                coz(d);
            },
            (e) => {
                clearTimeout(z);
                reddet(e);
            },
        );
    });
}
