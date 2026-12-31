/**
 * Koordinat hangi ilçenin ya da ülkenin sınırları içinde (SAF, çevrimdışı).
 *
 * Veri: `assets/konum/ilceler.bin` (OSM, ODbL) ve `ulkeler.bin` (Natural Earth, kamu malı);
 * üretici ve biçim `scripts/konum/sinir-verisi-uret.py`. Yer adı böylece hiçbir hizmete
 * sorulmadan bulunur: konum izni metni "yalnızca cihazınızda işlenir" der.
 *
 * İlçe merkezine yakınlık bunun yerine GEÇMEZ: ölçümde (12.000 nokta) en yakın merkez
 * %71, sınır verisi %99,8 doğru ilçeyi verdi.
 */

export interface SinirSonucu {
    ad: string;
    /** 0 = sınırın içinde; değilse en yakın sınıra uzaklık (km). */
    km: number;
}

const KM_DERECE = 111.2;

/** Noktayı içeren alan; hiçbiri içermiyorsa (kıyı, deniz) en yakını. Veri bozuksa `null`. */
export function sinirdaBul(bayt: Uint8Array, lat: number, lng: number): SinirSonucu | null {
    if (bayt.length < 4 || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const baslikSonu = 4 + (bayt[0] | (bayt[1] << 8) | (bayt[2] << 16) | (bayt[3] << 24));
    if (baslikSonu < 4 || baslikSonu > bayt.length) return null;
    let baslik = '';
    for (let i = 4; i < baslikSonu; i++) baslik += String.fromCharCode(bayt[i]);
    const { olcek, adlar } = JSON.parse(baslik) as { olcek: number; adlar: string[] };

    let p = baslikSonu;
    const oku = () => {
        let v = 0;
        let kaydir = 0;
        let b: number;
        do {
            b = bayt[p++];
            v |= (b & 127) << kaydir;
            kaydir += 7;
        } while (b & 128);
        return v;
    };
    const fark = () => {
        const v = oku();
        return v & 1 ? -((v + 1) >> 1) : v >> 1;
    };

    // Nokta başlangıç alınır; boylam enlemin kosinüsüyle daralır (yalnız uzaklık için).
    const nx = lng * olcek;
    const ny = lat * olcek;
    const daralma = Math.cos((lat * Math.PI) / 180);
    const icinde = new Set<number>();
    let enYakin = -1;
    let enAzKare = Infinity;

    while (p < bayt.length) {
        const sira = oku();
        const sayi = oku();
        let x = fark() - nx;
        let y = fark() - ny;
        let tek = false;
        for (let i = 1; i < sayi; i++) {
            const x2 = x + fark();
            const y2 = y + fark();
            if (y > 0 !== y2 > 0 && x + ((x2 - x) * -y) / (y2 - y) > 0) tek = !tek;
            const ax = x * daralma;
            const dx = (x2 - x) * daralma;
            const dy = y2 - y;
            const t = Math.max(0, Math.min(1, -(ax * dx + y * dy) / (dx * dx + dy * dy)));
            const kare = (ax + t * dx) ** 2 + (y + t * dy) ** 2;
            if (kare < enAzKare) {
                enAzKare = kare;
                enYakin = sira;
            }
            x = x2;
            y = y2;
        }
        // Delik de halkadır: ikinci kez içinde bulunmak alanın dışında demektir.
        if (tek && !icinde.delete(sira)) icinde.add(sira);
    }

    const [ic] = icinde;
    if (ic !== undefined) return { ad: adlar[ic], km: 0 };
    return enYakin < 0 ? null : { ad: adlar[enYakin], km: (Math.sqrt(enAzKare) / olcek) * KM_DERECE };
}
