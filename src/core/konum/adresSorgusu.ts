/**
 * Yer adı sorgusuna giden koordinat. Sorguyu telefonun ağ servisi cevaplar; ilçe adı için
 * ~1 km yeter, tam nokta cihazda kalır (vakit hesabı ve kayıt tam koordinatı kullanır).
 */
export function adresSorguKoordinati(lat: number, lng: number): { latitude: number; longitude: number } {
    return { latitude: Math.round(lat * 100) / 100, longitude: Math.round(lng * 100) / 100 };
}
