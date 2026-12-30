/**
 * Aynı kaynağa "temizle + kur" yapan turları tek sıraya dizer: ikinci tur birincinin
 * temizliği ile kurulumu arasına giremez. Hata sıradakini durdurmaz, çağırana döner.
 * Sıradaki işin İÇİNDEN aynı sırayı bekleme (kilitlenir).
 */
export function siraliCalistirici(): <T>(is: () => Promise<T>) => Promise<T> {
    let son: Promise<unknown> = Promise.resolve();
    return (is) => {
        const bu = son.then(is, is);
        son = bu;
        return bu;
    };
}
