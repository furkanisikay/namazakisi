/**
 * Dünya kutusunda ışığın üstünde olduğu yer: [Türkçe bulunma hâli, öbür dillerdeki ad, ülke, enlem, boylam].
 * Türkçe yalnız Türkçe arayüzde görünür; öbür diller Latin harfli uluslararası adı gösterir.
 */
export type KutuSehri = readonly [tr: string, ad: string, ulke: string, enlem: number, boylam: number];

export const KUTU_SEHIRLERI: readonly KutuSehri[] = [
  ['İstanbul’da', 'Istanbul', 'TR', 41, 29], ['Kars’ta', 'Kars', 'TR', 40.6, 43.1], ['Van’da', 'Van', 'TR', 38.5, 43.4],
  ['Erzurum’da', 'Erzurum', 'TR', 39.9, 41.3], ['Diyarbakır’da', 'Diyarbakir', 'TR', 37.9, 40.2], ['Trabzon’da', 'Trabzon', 'TR', 41, 39.7],
  ['Şanlıurfa’da', 'Sanliurfa', 'TR', 37.2, 38.8], ['Sivas’ta', 'Sivas', 'TR', 39.8, 37], ['Kayseri’de', 'Kayseri', 'TR', 38.7, 35.5],
  ['Ankara’da', 'Ankara', 'TR', 39.9, 32.9], ['Konya’da', 'Konya', 'TR', 37.9, 32.5], ['Bursa’da', 'Bursa', 'TR', 40.2, 29.1],
  ['Edirne’de', 'Edirne', 'TR', 41.7, 26.6], ['İzmir’de', 'Izmir', 'TR', 38.4, 27.1],
  ['Medine’de', 'Madinah', 'SA', 24.5, 39.6], ['Mekke’de', 'Makkah', 'SA', 21.4, 39.8], ['Riyad’da', 'Riyadh', 'SA', 24.7, 46.7],
  ['Kudüs’te', 'Jerusalem', 'PS', 31.8, 35.2], ['Halep’te', 'Aleppo', 'SY', 36.2, 37.2], ['Bağdat’ta', 'Baghdad', 'IQ', 33.3, 44.4],
  ['Musul’da', 'Mosul', 'IQ', 36.3, 43.1], ['Dubai’de', 'Dubai', 'AE', 25.2, 55.3], ['San’a’da', 'Sanaa', 'YE', 15.4, 44.2],
  ['Tahran’da', 'Tehran', 'IR', 35.7, 51.4], ['Meşhed’de', 'Mashhad', 'IR', 36.3, 59.6], ['Tebriz’de', 'Tabriz', 'IR', 38.1, 46.3],
  ['Bakü’de', 'Baku', 'AZ', 40.4, 49.9], ['Buhara’da', 'Bukhara', 'UZ', 39.8, 64.4], ['Semerkant’ta', 'Samarkand', 'UZ', 39.7, 67],
  ['Taşkent’te', 'Tashkent', 'UZ', 41.3, 69.2], ['Almatı’da', 'Almaty', 'KZ', 43.2, 76.9], ['Kaşgar’da', 'Kashgar', 'CN', 39.5, 76],
  ['Kâbil’de', 'Kabul', 'AF', 34.5, 69.2], ['Karaçi’de', 'Karachi', 'PK', 24.9, 67], ['Lahor’da', 'Lahore', 'PK', 31.6, 74.4],
  ['Delhi’de', 'Delhi', 'IN', 28.7, 77.2], ['Haydarabad’da', 'Hyderabad', 'IN', 17.4, 78.5], ['Dakka’da', 'Dhaka', 'BD', 23.7, 90.4],
  ['Yangon’da', 'Yangon', 'MM', 16.8, 96.2], ['Kuala Lumpur’da', 'Kuala Lumpur', 'MY', 3.1, 101.7], ['Cakarta’da', 'Jakarta', 'ID', -6.2, 106.8],
  ['Makassar’da', 'Makassar', 'ID', -5.1, 119.4], ['Manila’da', 'Manila', 'PH', 14.6, 121], ['Pekin’de', 'Beijing', 'CN', 39.9, 116.4],
  ['Seul’de', 'Seoul', 'KR', 37.6, 127], ['Tokyo’da', 'Tokyo', 'JP', 35.7, 139.7], ['Perth’te', 'Perth', 'AU', -32, 115.9],
  ['Sidney’de', 'Sydney', 'AU', -33.9, 151.2], ['Auckland’da', 'Auckland', 'NZ', -36.8, 174.8], ['Suva’da', 'Suva', 'FJ', -18.1, 178.4],
  ['Kahire’de', 'Cairo', 'EG', 30.1, 31.2], ['Hartum’da', 'Khartoum', 'SD', 15.6, 32.5], ['Mogadişu’da', 'Mogadishu', 'SO', 2, 45.3],
  ['Nairobi’de', 'Nairobi', 'KE', -1.3, 36.8], ['Darüsselam’da', 'Dar es Salaam', 'TZ', -6.8, 39.3], ['Cape Town’da', 'Cape Town', 'ZA', -33.9, 18.4],
  ['Trablus’ta', 'Tripoli', 'LY', 32.9, 13.2], ['Tunus’ta', 'Tunis', 'TN', 36.8, 10.2], ['Cezayir’de', 'Algiers', 'DZ', 36.7, 3.1],
  ['Rabat’ta', 'Rabat', 'MA', 34, -6.8], ['Kano’da', 'Kano', 'NG', 12, 8.5], ['Timbuktu’da', 'Timbuktu', 'ML', 16.8, -3], ['Dakar’da', 'Dakar', 'SN', 14.7, -17.4],
  ['Sofya’da', 'Sofia', 'BG', 42.7, 23.3], ['Üsküp’te', 'Skopje', 'MK', 42, 21.4], ['Saraybosna’da', 'Sarajevo', 'BA', 43.9, 18.4],
  ['Roma’da', 'Rome', 'IT', 41.9, 12.5], ['Viyana’da', 'Vienna', 'AT', 48.2, 16.4], ['Berlin’de', 'Berlin', 'DE', 52.5, 13.4],
  ['Paris’te', 'Paris', 'FR', 48.9, 2.4], ['Londra’da', 'London', 'GB', 51.5, -0.1], ['Madrid’de', 'Madrid', 'ES', 40.4, -3.7],
  ['Moskova’da', 'Moscow', 'RU', 55.8, 37.6], ['Kazan’da', 'Kazan', 'RU', 55.8, 49.1],
  ['Reykjavik’te', 'Reykjavik', 'IS', 64.1, -21.9], ['São Paulo’da', 'Sao Paulo', 'BR', -23.6, -46.6], ['Buenos Aires’te', 'Buenos Aires', 'AR', -34.6, -58.4],
  ['New York’ta', 'New York', 'US', 40.7, -74], ['Toronto’da', 'Toronto', 'CA', 43.7, -79.4], ['Chicago’da', 'Chicago', 'US', 41.9, -87.6],
  ['Houston’da', 'Houston', 'US', 29.8, -95.4], ['Mexico City’de', 'Mexico City', 'MX', 19.4, -99.1], ['Bogota’da', 'Bogota', 'CO', 4.7, -74.1],
  ['Denver’da', 'Denver', 'US', 39.7, -105], ['Los Angeles’ta', 'Los Angeles', 'US', 34.1, -118.2], ['Vancouver’da', 'Vancouver', 'CA', 49.3, -123.1],
  ['Anchorage’da', 'Anchorage', 'US', 61.2, -149.9], ['Honolulu’da', 'Honolulu', 'US', 21.3, -157.9],
];

/** Kutunun Türkçe cümleleri: hâl eki ada göre değişir, kalıptan türetilemez. */
export const KUTU_TURKCE = {
  icin: '{ad} için kalan',
  kilindi: '{ad} kılındı',
  kalan: { sabah: 'Sabaha kalan', gunes: 'Güneşe kalan', ogle: 'Öğleye kalan', ikindi: 'İkindiye kalan', aksam: 'Akşama kalan', yatsi: 'Yatsıya kalan' },
  kildim: { sabah: 'Sabahı kıldım', gunes: '', ogle: 'Öğleyi kıldım', ikindi: 'İkindiyi kıldım', aksam: 'Akşamı kıldım', yatsi: 'Yatsıyı kıldım' },
} as const;
