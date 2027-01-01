#!/usr/bin/env python3
"""
İlçe ve ülke sınırlarını üretir → assets/konum/ilceler.bin, assets/konum/ulkeler.bin

Bulunulan yerin adı (ilçe, il, ülke) telefonun içinde bu dosyalardan bulunur
(`src/core/konum/sinirVerisi.ts`); konum hiçbir hizmete sorulmaz.

Kaynaklar (çalıştırma anında indirilir, depoya ham hâli GİRMEZ):
 1) geoBoundaries TUR ADM2 "simplified" (OpenStreetMap, ODbL 1.0):
    https://www.geoboundaries.org/api/current/gbOpen/TUR/ADM2/ > simplifiedGeometryGeoJSON
 2) Natural Earth 1:10m ülkeler, v5.1.2 (kamu malı):
    https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson

Biçim: u32le başlık uzunluğu, ASCII JSON başlık {"olcek", "adlar"}, ardından halkalar:
varint ad sırası, varint nokta sayısı, zigzag varint (dx, dy) çiftleri; ilk çift 0,0'dan.
Delik de halkadır: bir ada ait halkaların tek sayıda içinde olan nokta o ada aittir.

Kullanım: python3 scripts/konum/sinir-verisi-uret.py <ilce.geojson> <ulke.geojson>   (shapely >= 2.1)
"""
import json, re, struct, sys
from pathlib import Path
from shapely import coverage_simplify, make_valid
from shapely.geometry import Point, shape

KOK = Path(__file__).resolve().parents[2]
HARF = str.maketrans('çğıİöşüÇĞÖŞÜâîûÂÎÛ', 'cgiiosucgosuaiuaiu')


def anahtar(ad):
    return re.sub('[^a-z0-9]', '', ad.translate(HARF).lower())


def varint(buf, v):
    while v > 127:
        buf.append(v & 127 | 128)
        v >>= 7
    buf.append(v)


def yaz(dosya, kayitlar, tolerans, olcek):
    """kayitlar: [(ad, geometri)]; komşu sınırlar birlikte sadeleşir, aralarında boşluk kalmaz."""
    adlar = sorted({ad for ad, _ in kayitlar})
    govde = bytearray()
    for (ad, _), g in zip(kayitlar, coverage_simplify([g for _, g in kayitlar], tolerans)):
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type != 'Polygon':
                continue
            for halka in [p.exterior, *p.interiors]:
                noktalar = []
                for x, y in halka.coords:
                    n = (round(x * olcek), round(y * olcek))
                    if not noktalar or noktalar[-1] != n:
                        noktalar.append(n)
                if len(noktalar) < 4:
                    continue
                varint(govde, adlar.index(ad))
                varint(govde, len(noktalar))
                ox = oy = 0
                for x, y in noktalar:
                    for d in (x - ox, y - oy):
                        varint(govde, d << 1 if d >= 0 else (-d << 1) - 1)
                    ox, oy = x, y
    baslik = json.dumps({'olcek': olcek, 'adlar': adlar}, separators=(',', ':')).encode()
    (KOK / 'assets/konum' / dosya).write_bytes(struct.pack('<I', len(baslik)) + baslik + govde)
    print(dosya, len(adlar), 'ad', 4 + len(baslik) + len(govde), 'bayt')


def ilceler(yol):
    ts = (KOK / 'src/core/konum/ilceMerkezleriVerisi.ts').read_text()
    iller = dict(re.findall(r"id: (\d+), ad: '([^']+)'", (KOK / 'src/domain/services/TurkiyeKonumServisi.ts').read_text()))
    merkezler = []
    for il, satir in re.findall(r"'(\d+)': \[(.*)\],\n", ts):
        for ad, lat, lng in re.findall(r'\[\d+, "([^"]+)", ([\d.]+), ([\d.]+)\]', satir):
            # Tek başına "Merkez" bir yer adı değildir: "Erzincan Merkez".
            gorunen = f'{iller[il]} Merkez' if ad == 'Merkez' else ad
            merkezler.append((ad, f'{gorunen}\t{iller[il]}', Point(float(lng), float(lat))))
    assert len(merkezler) == 973 and len(iller) == 81, (len(merkezler), len(iller))

    ozellikler = [(f['properties']['shapeName'], make_valid(shape(f['geometry']))) for f in json.load(open(yol))['features']]
    adlar, adacik = {}, []
    for i, (ham, g) in enumerate(ozellikler):
        # Önce aynı adlı ve merkezi sınırın içinde/yanında olan ilçe, yoksa içine düşen TEK merkez.
        ayni = [m for m in merkezler if anahtar(m[0]) == anahtar(ham) and g.distance(m[2]) < 0.05]
        icinde = [m for m in merkezler if g.covers(m[2])]
        aday = ayni or icinde
        if len(aday) == 1:
            adlar[i] = aday[0][1]
        else:
            assert not aday, (ham, aday)
            adacik.append(i)
    for i in adacik:  # adıyla ayrı yazılmış küçük adalar: en yakın ilçe
        assert ozellikler[i][1].area < 0.002, ozellikler[i][0]
        adlar[i] = adlar[min((j for j in range(len(ozellikler)) if j not in adacik), key=lambda j: ozellikler[j][1].distance(ozellikler[i][1]))]
    eksik = {m[1] for m in merkezler} - set(adlar.values())
    assert not eksik, eksik
    yaz('ilceler.bin', [(adlar[i], g) for i, (_, g) in enumerate(ozellikler)], 0.005, 1000)


def ulkeler(yol):
    EK = {'N. Cyprus': 'CY', 'Kosovo': 'XK', 'Somaliland': 'SO'}

    def kod(p):
        return next((p[a] for a in ('ISO_A2_EH', 'ISO_A2') if re.fullmatch('[A-Z]{2}', p[a])), EK.get(p['NAME']))

    def ayri(k, p):
        """Kendi ülke kodu olan denizaşırı parçalar ve Kırım: en yakın şehrin kodu geçerli (dunya.bin)."""
        c = p.representative_point()
        return (k == 'FR' and not (-10 < c.x < 20)) or (k == 'NL' and c.x < 0) or (k == 'RU' and 32 < c.x < 36.7 and 44 < c.y < 46.3)

    kayitlar = []
    for f in json.load(open(yol))['features']:
        k = kod(f['properties'])
        if not k:
            continue
        g = make_valid(shape(f['geometry']))
        kayitlar += [(k, p) for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not ayri(k, p)]
    yaz('ulkeler.bin', kayitlar, 0.02, 100)


if __name__ == '__main__':
    ilceler(sys.argv[1])
    ulkeler(sys.argv[2])
