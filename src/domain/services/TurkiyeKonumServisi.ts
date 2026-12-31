/**
 * Türkiye il listesi. İl ve ilçeler uygulamanın İÇİNDEDİR (ilçeler `core/konum/ilceKoordinati.ts`
 * > `cevrimdisiIlceler`); seçilen yer hiçbir sunucuya sorulmaz, ağ çağrısı ekleme.
 */

export interface Il {
    /** İl kimliği = plaka numarası (1–81). */
    id: number;
    ad: string;
    plakaKodu: string;
    lat: number;
    lng: number;
}

export interface Ilce {
    id: number;
    ilId: number;
    ad: string;
    lat: number;
    lng: number;
}

/**
 * Çevrimdışı il listesi. Koordinat = il merkezinin (merkez ilçe / şehir) konumu.
 * Yedi il (Burdur, Muş, Hatay, Bilecik, Şırnak, Kocaeli, Nevşehir) eskiden şehir merkezinden
 * 8–35 km sapıyordu; OSM il `admin_centre` düğümüne çekildi (denetim 2026-10-21). TV
 * `iller.json` bu listeden üretilir: `node scripts/tv/tv-verisi-uret.js`.
 */
export const TURKIYE_ILLERI_OFFLINE: Il[] = [
    { id: 1, ad: 'Adana', plakaKodu: '01', lat: 37.0000, lng: 35.3213 },
    { id: 2, ad: 'Adıyaman', plakaKodu: '02', lat: 37.7648, lng: 38.2786 },
    { id: 3, ad: 'Afyonkarahisar', plakaKodu: '03', lat: 38.7507, lng: 30.5567 },
    { id: 4, ad: 'Ağrı', plakaKodu: '04', lat: 39.7191, lng: 43.0503 },
    { id: 5, ad: 'Amasya', plakaKodu: '05', lat: 40.6499, lng: 35.8353 },
    { id: 6, ad: 'Ankara', plakaKodu: '06', lat: 39.9334, lng: 32.8597 },
    { id: 7, ad: 'Antalya', plakaKodu: '07', lat: 36.8969, lng: 30.7133 },
    { id: 8, ad: 'Artvin', plakaKodu: '08', lat: 41.1828, lng: 41.8183 },
    { id: 9, ad: 'Aydın', plakaKodu: '09', lat: 37.8444, lng: 27.8458 },
    { id: 10, ad: 'Balıkesir', plakaKodu: '10', lat: 39.6484, lng: 27.8826 },
    { id: 11, ad: 'Bilecik', plakaKodu: '11', lat: 40.1435, lng: 29.9753 },
    { id: 12, ad: 'Bingöl', plakaKodu: '12', lat: 38.8854, lng: 40.4981 },
    { id: 13, ad: 'Bitlis', plakaKodu: '13', lat: 38.4004, lng: 42.1095 },
    { id: 14, ad: 'Bolu', plakaKodu: '14', lat: 40.7356, lng: 31.6061 },
    { id: 15, ad: 'Burdur', plakaKodu: '15', lat: 37.7248, lng: 30.2887 },
    { id: 16, ad: 'Bursa', plakaKodu: '16', lat: 40.1885, lng: 29.0610 },
    { id: 17, ad: 'Çanakkale', plakaKodu: '17', lat: 40.1553, lng: 26.4142 },
    { id: 18, ad: 'Çankırı', plakaKodu: '18', lat: 40.6013, lng: 33.6134 },
    { id: 19, ad: 'Çorum', plakaKodu: '19', lat: 40.5506, lng: 34.9556 },
    { id: 20, ad: 'Denizli', plakaKodu: '20', lat: 37.7765, lng: 29.0864 },
    { id: 21, ad: 'Diyarbakır', plakaKodu: '21', lat: 37.9144, lng: 40.2110 },
    { id: 22, ad: 'Edirne', plakaKodu: '22', lat: 41.6818, lng: 26.5623 },
    { id: 23, ad: 'Elazığ', plakaKodu: '23', lat: 38.6810, lng: 39.2264 },
    { id: 24, ad: 'Erzincan', plakaKodu: '24', lat: 39.7500, lng: 39.5000 },
    { id: 25, ad: 'Erzurum', plakaKodu: '25', lat: 39.9000, lng: 41.2708 },
    { id: 26, ad: 'Eskişehir', plakaKodu: '26', lat: 39.7767, lng: 30.5206 },
    { id: 27, ad: 'Gaziantep', plakaKodu: '27', lat: 37.0662, lng: 37.3833 },
    { id: 28, ad: 'Giresun', plakaKodu: '28', lat: 40.9128, lng: 38.3895 },
    { id: 29, ad: 'Gümüşhane', plakaKodu: '29', lat: 40.4386, lng: 39.5086 },
    { id: 30, ad: 'Hakkari', plakaKodu: '30', lat: 37.5833, lng: 43.7333 },
    { id: 31, ad: 'Hatay', plakaKodu: '31', lat: 36.2025, lng: 36.1603 },
    { id: 32, ad: 'Isparta', plakaKodu: '32', lat: 37.7648, lng: 30.5566 },
    { id: 33, ad: 'Mersin', plakaKodu: '33', lat: 36.8121, lng: 34.6415 },
    { id: 34, ad: 'İstanbul', plakaKodu: '34', lat: 41.0082, lng: 28.9784 },
    { id: 35, ad: 'İzmir', plakaKodu: '35', lat: 38.4237, lng: 27.1428 },
    { id: 36, ad: 'Kars', plakaKodu: '36', lat: 40.6167, lng: 43.1000 },
    { id: 37, ad: 'Kastamonu', plakaKodu: '37', lat: 41.3887, lng: 33.7827 },
    { id: 38, ad: 'Kayseri', plakaKodu: '38', lat: 38.7312, lng: 35.4787 },
    { id: 39, ad: 'Kırklareli', plakaKodu: '39', lat: 41.7333, lng: 27.2167 },
    { id: 40, ad: 'Kırşehir', plakaKodu: '40', lat: 39.1425, lng: 34.1709 },
    { id: 41, ad: 'Kocaeli', plakaKodu: '41', lat: 40.7654, lng: 29.9407 },
    { id: 42, ad: 'Konya', plakaKodu: '42', lat: 37.8667, lng: 32.4833 },
    { id: 43, ad: 'Kütahya', plakaKodu: '43', lat: 39.4167, lng: 29.9833 },
    { id: 44, ad: 'Malatya', plakaKodu: '44', lat: 38.3552, lng: 38.3095 },
    { id: 45, ad: 'Manisa', plakaKodu: '45', lat: 38.6191, lng: 27.4289 },
    { id: 46, ad: 'Kahramanmaraş', plakaKodu: '46', lat: 37.5858, lng: 36.9371 },
    { id: 47, ad: 'Mardin', plakaKodu: '47', lat: 37.3212, lng: 40.7245 },
    { id: 48, ad: 'Muğla', plakaKodu: '48', lat: 37.2153, lng: 28.3636 },
    { id: 49, ad: 'Muş', plakaKodu: '49', lat: 38.7322, lng: 41.4899 },
    { id: 50, ad: 'Nevşehir', plakaKodu: '50', lat: 38.6250, lng: 34.7151 },
    { id: 51, ad: 'Niğde', plakaKodu: '51', lat: 37.9667, lng: 34.6833 },
    { id: 52, ad: 'Ordu', plakaKodu: '52', lat: 40.9839, lng: 37.8764 },
    { id: 53, ad: 'Rize', plakaKodu: '53', lat: 41.0201, lng: 40.5234 },
    { id: 54, ad: 'Sakarya', plakaKodu: '54', lat: 40.7569, lng: 30.3783 },
    { id: 55, ad: 'Samsun', plakaKodu: '55', lat: 41.2928, lng: 36.3313 },
    { id: 56, ad: 'Siirt', plakaKodu: '56', lat: 37.9333, lng: 41.9500 },
    { id: 57, ad: 'Sinop', plakaKodu: '57', lat: 42.0231, lng: 35.1531 },
    { id: 58, ad: 'Sivas', plakaKodu: '58', lat: 39.7477, lng: 37.0179 },
    { id: 59, ad: 'Tekirdağ', plakaKodu: '59', lat: 40.9833, lng: 27.5167 },
    { id: 60, ad: 'Tokat', plakaKodu: '60', lat: 40.3167, lng: 36.5500 },
    { id: 61, ad: 'Trabzon', plakaKodu: '61', lat: 41.0027, lng: 39.7167 },
    { id: 62, ad: 'Tunceli', plakaKodu: '62', lat: 39.1079, lng: 39.5401 },
    { id: 63, ad: 'Şanlıurfa', plakaKodu: '63', lat: 37.1591, lng: 38.7969 },
    { id: 64, ad: 'Uşak', plakaKodu: '64', lat: 38.6823, lng: 29.4082 },
    { id: 65, ad: 'Van', plakaKodu: '65', lat: 38.4891, lng: 43.4089 },
    { id: 66, ad: 'Yozgat', plakaKodu: '66', lat: 39.8181, lng: 34.8147 },
    { id: 67, ad: 'Zonguldak', plakaKodu: '67', lat: 41.4564, lng: 31.7987 },
    { id: 68, ad: 'Aksaray', plakaKodu: '68', lat: 38.3687, lng: 34.0370 },
    { id: 69, ad: 'Bayburt', plakaKodu: '69', lat: 40.2552, lng: 40.2249 },
    { id: 70, ad: 'Karaman', plakaKodu: '70', lat: 37.1759, lng: 33.2287 },
    { id: 71, ad: 'Kırıkkale', plakaKodu: '71', lat: 39.8468, lng: 33.5153 },
    { id: 72, ad: 'Batman', plakaKodu: '72', lat: 37.8812, lng: 41.1351 },
    { id: 73, ad: 'Şırnak', plakaKodu: '73', lat: 37.5220, lng: 42.4570 },
    { id: 74, ad: 'Bartın', plakaKodu: '74', lat: 41.6344, lng: 32.3375 },
    { id: 75, ad: 'Ardahan', plakaKodu: '75', lat: 41.1105, lng: 42.7022 },
    { id: 76, ad: 'Iğdır', plakaKodu: '76', lat: 39.9167, lng: 44.0333 },
    { id: 77, ad: 'Yalova', plakaKodu: '77', lat: 40.6500, lng: 29.2667 },
    { id: 78, ad: 'Karabük', plakaKodu: '78', lat: 41.2061, lng: 32.6204 },
    { id: 79, ad: 'Kilis', plakaKodu: '79', lat: 36.7184, lng: 37.1212 },
    { id: 80, ad: 'Osmaniye', plakaKodu: '80', lat: 37.0742, lng: 36.2478 },
    { id: 81, ad: 'Düzce', plakaKodu: '81', lat: 40.8438, lng: 31.1565 },
];
