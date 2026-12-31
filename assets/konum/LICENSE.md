# assets/konum/dunya.bin

Dünya şehirleri (Türkiye hariç) — GeoNames (https://www.geonames.org) verisinden türetilmiştir.
Lisans: Creative Commons Attribution 4.0 International (CC BY 4.0),
https://creativecommons.org/licenses/by/4.0/

Değişiklikler: Türkiye çıkarıldı; yalnız ad, ASCII ad, koordinat (3 ondalık), ülke, yönetim
bölgesi, saat dilimi ve nüfus (bin) alanları alındı; nüfusu 15.000 altındaki küçük ülkeler
için cities5000'den en kalabalık şehirler eklendi. Üretici: `scripts/konum/dunya-sehirleri-uret.js`.
Veri "olduğu gibi" sunulur, doğruluk garantisi yoktur.

# assets/konum/ilceler.bin

Türkiye ilçe sınırları — © OpenStreetMap katkıcıları, geoBoundaries (gbOpen, TUR ADM2, 2021) üzerinden.
Lisans: Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/
(metin: `assets/camiler/LICENSE.ODbL`).

Değişiklikler: sınırlar sadeleştirildi (0,005°) ve 0,001°'ye yuvarlandı; ilçe ve il adları
`src/core/konum/ilceMerkezleriVerisi.ts` ile eşitlendi; küçük adalar en yakın ilçeye bağlandı.
Üretici: `scripts/konum/sinir-verisi-uret.py`.

# assets/konum/ulkeler.bin

Ülke sınırları — Natural Earth 1:10m v5.1.2 (kamu malı, https://www.naturalearthdata.com).
Değişiklikler: sadeleştirildi (0,02°); denizaşırı bölgeler ve Kırım çıkarıldı (orada en yakın
şehrin ülkesi geçerli). Üretici: `scripts/konum/sinir-verisi-uret.py`.
