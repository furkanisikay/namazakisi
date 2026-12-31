#!/usr/bin/env python3
"""Diyanet cuma hutbelerinden uygulamanın okuduğu JSON'u üretir (yalnız stdlib + poppler `pdftohtml`).

  hutbe_uret.py uret <veri-dizini>   Diyanet'ten son hutbeleri alır, özleriyle <dil>.json yazar (duran özü korur)
  hutbe_uret.py denetle <veri-dizini> özdeki her söz hutbede harfi harfine var mı
  hutbe_uret.py sina                 ağsız öz denetim

Ağ çıktısı güvenilmezdir: ana bilgisayar sabit, metin yalnız düz yazı olarak taşınır.
"""
import html
import json
import re
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

TABAN = 'https://dinhizmetleri.diyanet.gov.tr'
LISTE = '/kategoriler/yayinlarimiz/hutbeler/'
# Arapça PDF'lerde harfler metin olarak bozuk çıkıyor (yazı tipi eşlemesi); o yüzden listede yok.
DILLER = {'tr': 'türkçe', 'en': 'english-(ingilizce)'}
SAKLANAN = 8
AZAMI_BAYT = 3_000_000
SURUM = 1

ARAPCA = re.compile('[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]')
USTSIMGE = str.maketrans('0123456789', '⁰¹²³⁴⁵⁶⁷⁸⁹')
USTLER = '⁰¹²³⁴⁵⁶⁷⁸⁹'


def al(yol):
    """Diyanet'ten bir adres okur; üç kez dener."""
    adres = TABAN + urllib.parse.quote(urllib.parse.unquote(yol), safe="/()'-")
    for deneme in range(3):
        try:
            istek = urllib.request.Request(adres, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(istek, timeout=40) as y:
                return y.read(AZAMI_BAYT + 1)
        except OSError:
            if deneme == 2:
                raise
            time.sleep(5 * (deneme + 1))


def liste_coz(sayfa):
    """Liste sayfasının içine gömülü SharePoint satırları."""
    i = sayfa.index('"Row" :') + len('"Row" :')
    satirlar = json.JSONDecoder().raw_decode(sayfa[i:].lstrip())[0]
    sonuc = []
    for s in satirlar:
        yol = s.get('PDF') or ''
        if not yol.startswith('/') or yol.startswith('//'):
            continue
        ses = s.get('Ses') or ''
        sonuc.append({
            'tarih': datetime.strptime(s['Tarih'], '%d.%m.%Y').strftime('%Y-%m-%d'),
            'baslik': re.sub(r'\s+', ' ', re.sub(r' - Eng$', '', html.unescape(s['Title']).strip())),
            'belge': yol,
            'ses': ses if ses.startswith('/') and not ses.startswith('//') else None,
        })
    return sorted(sonuc, key=lambda s: s['tarih'], reverse=True)


def pdf_coz(xml):
    """pdftohtml -xml çıktısı → (paragraflar, dipnotlar). İki sütun, girinti = yeni paragraf."""
    # pdftohtml <b>/<i> etiketlerini bazen iç içe yanlış kapatır; biçim gerekmiyor.
    kok = ET.fromstring(re.sub(r'</?[bi]>', '', xml))
    paragraflar, dipnotlar, dipte, basladi = [], [], False, False
    for sayfa in kok.iter('page'):
        orta = int(sayfa.get('width')) / 2
        boy = {f.get('id'): int(f.get('size')) for f in kok.iter('fontspec')}
        parcalar = []
        for t in sayfa.iter('text'):
            yazi = ''.join(t.itertext())
            if not yazi.strip() or ARAPCA.search(yazi):
                continue
            sol, ust, yuk = int(t.get('left')), int(t.get('top')), int(t.get('height'))
            parcalar.append((sol >= orta, ust, ust + yuk, sol, boy[t.get('font')], sol + int(t.get('width')), yazi))
        for sutun in (False, True):
            satirlar = []
            for _, ust, alt, sol, b, sag, yazi in sorted((p for p in parcalar if p[0] == sutun), key=lambda p: p[1]):
                # Üst simge satırın içinde durur: dikey örtüşme aynı satır demektir.
                orta_y = (ust + alt) / 2
                if satirlar and satirlar[-1]['ust'] - 2 <= orta_y <= satirlar[-1]['alt'] + 2:
                    s = satirlar[-1]
                    s['p'].append((sol, b, sag, yazi))
                    if b >= 16:
                        s['ust'], s['alt'] = min(s['ust'], ust), max(s['alt'], alt)
                else:
                    satirlar.append({'ust': ust, 'alt': alt, 'p': [(sol, b, sag, yazi)]})
            if not satirlar:
                continue
            kenar = min(p[0] for s in satirlar for p in s['p'])
            for s in satirlar:
                s['p'].sort()
                buyuk = max(p[1] for p in s['p'])
                ham, onceki_sag = '', 10_000
                for sol, b, sag, yazi in s['p']:
                    # Yalnız boşluktan oluşan parça elenmişti: aralık varsa sözcükler yapışmasın.
                    ham += ' ' if sol > onceki_sag + 2 else ''
                    onceki_sag = sag
                    rakam = yazi.strip()
                    if rakam.isdigit() and b < buyuk - 2:
                        ham = ham.rstrip() + rakam.translate(USTSIMGE) + ' '
                    else:
                        ham += yazi
                yazi = re.sub(r'\s+', ' ', ham).strip()
                if not basladi:
                    # Selamlama satırına kadar olan (tarih, başlık) metne girmez.
                    basladi = bool(re.match(r'(Muhterem|Aziz|Kıymetli|Değerli|Honou?rable|Dear)\b.*!$', yazi))
                    if not basladi:
                        continue
                if re.match(r'(Din Hizmetleri Genel|Directorate General|General Directorate)', yazi):
                    continue
                if not dipte and buyuk <= 15 and re.match(f'[{USTLER}\\d]', yazi):
                    dipte = True
                if dipte:
                    if re.match(f'[{USTLER}]+|\\d+ ', yazi):
                        dipnotlar.append(re.sub(f'^([{USTLER}]+|\\d+)\\s*', '', yazi))
                    elif dipnotlar:
                        dipnotlar[-1] += ' ' + yazi
                    continue
                girintili = s['p'][0][0] > kenar + 25
                if girintili or not paragraflar:
                    paragraflar.append(yazi)
                elif paragraflar[-1].endswith('-') and yazi[:1].islower() and not re.search(r'\W-$', paragraflar[-1]):
                    paragraflar[-1] = paragraflar[-1][:-1] + yazi
                else:
                    paragraflar[-1] += ' ' + yazi
    def temiz(p):
        p = re.sub(f' +([{USTLER},.;:!?”])', r'\1', p).strip()
        return re.sub(r'([a-zçğıöşü][.!?])(?=[A-ZÇĞİÖŞÜ][a-zçğıöşü])', r'\1 ', p)
    return [temiz(p) for p in paragraflar if p.strip()], [d.strip() for d in dipnotlar]


def yalin(paragraflar):
    """Denetim için tek satır: dipnot işaretleri düşer."""
    return re.sub(f'[{USTLER}]', '', ' '.join(paragraflar))


def oz_gecerli(h):
    """Özdeki her söz hutbede bir kez ve harfi harfine geçiyor mu?"""
    metin, oz = yalin(h['metin']), h['oz']
    sozler = [*oz['sozler'], *(oz[k]['metin'] for k in ('ayet', 'hadis') if oz.get(k))]
    if oz.get('soru'):
        sozler.append(oz['soru'])
    return bool(sozler) and all(s.strip() and s in metin for s in sozler)


# Onaysız yayımlandığı için yalnız tek başına anlaşılan, öğüt veren cümle alınır; yoksa ayet ve hadis yeter.
OGUT = re.compile(r'(\w[ae]l[ıi]m|m[ae]l[ıi]y[ıi]z)\.$|^(Mümin|Müslüman|Önceliğimiz|Görevimiz)\b.*m[ae]l[ıi]d[ıi]r\.$|^(Let us|We must|We should|A (believer|Muslim) (must|should)|Believers (must|should)|Muslims (must|should))\b')
# Önceki cümleye yaslanan bağlaç ya da işaret sözü.
YASLANAN = re.compile(
    r'^(o hâlde|öyleyse|zira|çünkü|nitekim|üstelik|oysa|dolayısıyla|kaldı ki|ancak|fakat|ama|ne var ki|neredeyse|hâl|peki|yoksa|yeter ki|ayrıca|aynı|bilakis|aksine|yine|hatta|so|but|or|and|then|thus|however|yet|therefore|also|instead|rather)\b'
    r'|\b(bu|şu|o|ona|onu|onun|onlar\w*|buna|bunu|bunun|bunlar\w*|böyle\w*|öyle\w*|şöyle\w*|hutbe\w*|this|that is|these|those|he|him|his|she|her|they|them|it|its|such|sermon|khutbah|likewise|also)\b', re.I)
# Haftanın sorusu kişinin kendine soracağıdır: gelecek zamanlı soru yalnız "biz" diye sorarsa alınır.
GELECEK = re.compile(r'[ae]c[ae]([kğ])(?!ız|iz)|\b(will (?!we\b)|shall|going to)\b', re.I)

# Bağlamından ayrılınca yanlış anlaşılan ya da çocuğa gönderilemeyecek söz: savaş, zina, azap, güncel siyaset,
# tek kişiye söylenmiş ya da hutbedeki bir şeyi gösteren söz.
UYGUNSUZ = re.compile(
    r'^\W*(Bunlar|Onlar|These|They|And—)|cihad|savaş|çarpış|düşman karşı|\bzina|iffet|\bateş|cehennem|\bazap|vay hal|saptır|bozguncu|boykot|kavmi|böyle|senin (kalb|için)'
    r'|jihad|\bfight|strive with|\bwar\b|adulter|chast|\bfire\b|\bhell|torment|\bwoe\b|astray|misled|corrupt|boycott|people of|like this|for you if', re.I)
PEYGAMBER = re.compile(r'Peygamber|Resûl|Elçi|nebev|hadis|Prophet|Messenger|hadith|s\.a\.s|pbuh', re.I)


def aday_oz(h):
    """Öz: tırnaklı ve dipnotlu sözden ayet ile hadis, tek başına anlaşılan en çok üç öğüt cümlesi, bir soru."""
    metin = ' '.join(h['metin'])
    adaylar = []
    for m in re.finditer(f'“([^“”]{{20,420}})”\\s*([{USTLER}]+)', metin):
        no = int(m[2].translate({ord(u): str(i) for i, u in enumerate(USTLER)}))
        if no > len(h['dipnot']) or UYGUNSUZ.search(m[1]):
            continue
        kunye = h['dipnot'][no - 1].rstrip('. ')
        ayet_mi = bool(re.search(r'\d+/\d+', kunye)) and not re.search(r'Müstedrek|Mustadrak', kunye)
        once = metin[max(0, m.start() - 160):m.start()]
        # Künye söyleyeni göstermez: Peygamberimize ait olduğu hutbede yazmayan söz hadis diye çıkmaz.
        if not ayet_mi and (re.search(r'\bHz\.', once) or not PEYGAMBER.search(once + metin[m.end():m.end() + 60])):
            continue
        adaylar.append((ayet_mi, not metin[m.end():].strip(), {'metin': re.sub(f'[{USTLER}]', '', m[0][:m[0].index('”') + 1]).strip(), 'kunye': kunye}))
    # Hutbenin kapanışında okunan söz önce gelir: tek başına durması için seçilmiştir. Virgülle biten en sona.
    adaylar.sort(key=lambda a: (a[2]['metin'].endswith(',”'), not a[1]))
    ayet, hadis = (next((soz for tur, _, soz in adaylar if tur == t), None) for t in (True, False))
    duz = re.sub(r'“[^”]*”', ' ⟂ ', yalin(h['metin']))
    cumleler = [c.strip() for c in re.split(r'(?<=[.!?…])\s+', duz) if '⟂' not in c]
    # "Şu soruları soralım: En son ... mı?": tek başına okunan kısmı alınır.
    sorular = [s for c in cumleler if c.endswith('?') and 25 <= len(s := c.split(': ')[-1]) <= 110 and not YASLANAN.search(s) and not GELECEK.search(s)]
    uygun = [c for c in cumleler if 45 <= len(c) <= 170 and OGUT.search(c) and c.endswith('.') and not YASLANAN.search(c) and not UYGUNSUZ.search(c)]
    secilen = sorted(uygun, key=lambda c: abs(len(c) - 95))[:3]
    oz = {'sozler': sorted(secilen, key=metin.find), 'ayet': ayet, 'hadis': hadis, 'soru': sorular[0] if sorular else None}
    return oz if oz['sozler'] or ayet or hadis else None


def oku(dosya):
    return json.loads(dosya.read_text('utf8')) if dosya.exists() else {'surum': SURUM, 'hutbeler': []}


def yaz(dosya, veri):
    dosya.write_text(json.dumps(veri, ensure_ascii=False, indent=1) + '\n', 'utf8')


def uret(dizin):
    for dil, ad in DILLER.items():
        dosya = dizin / f'{dil}.json'
        eski = {h['tarih']: h for h in oku(dosya)['hutbeler']}
        liste = liste_coz(al(LISTE + ad).decode('utf8', 'replace'))[:SAKLANAN]
        if not liste:
            raise SystemExit(f'{dil}: liste boş')
        hutbeler = []
        for s in liste:
            # Kurum metni sonradan düzeltebiliyor: son iki hafta her turda yeniden okunur.
            if s['tarih'] in eski and len(hutbeler) >= 2:
                hutbeler.append(eski[s['tarih']])
                continue
            with tempfile.NamedTemporaryFile(suffix='.pdf') as g:
                g.write(al(s['belge']))
                g.flush()
                xml = subprocess.run(['pdftohtml', '-xml', '-i', '-stdout', g.name], capture_output=True, check=True).stdout
            metin, dipnot = pdf_coz(xml.decode('utf8', 'replace'))
            sozcuk = len(yalin(metin).split())
            if not 150 <= sozcuk <= 1500:
                print(f"::warning::{dil} {s['tarih']} atlandı: {sozcuk} sözcük")
                continue
            h = {'tarih': s['tarih'], 'baslik': s['baslik'], 'metin': metin, 'dipnot': dipnot,
                 'belge': TABAN + urllib.parse.quote(urllib.parse.unquote(s['belge']), safe="/()'-"),
                 'ses': TABAN + urllib.parse.quote(urllib.parse.unquote(s['ses']), safe="/()'-") if s['ses'] else None}
            duran = eski.get(s['tarih'], {}).get('oz')
            if duran and oz_gecerli({**h, 'oz': duran}):
                h['oz'] = duran
            hutbeler.append(h)
            print(dil, s['tarih'], s['baslik'], sozcuk, 'sözcük', len(metin), 'paragraf', len(dipnot), 'dipnot')
        # Hak sahibi itiraz ederse veri dalına KAPALI adlı dosya konur: tam metin ve ses kalkar,
        # uygulama telefondaki eski metinleri de gizler; konu, kaynak bağlantısı ve duran öz kalır, yenisi çıkmaz.
        kapali = (dizin / 'KAPALI').exists()
        if kapali:
            hutbeler = [{**h, 'metin': [], 'dipnot': [], 'ses': None} for h in hutbeler]
        for h in hutbeler:
            if h['metin'] and not h.get('oz') and (oz := aday_oz(h)) and oz_gecerli({**h, 'oz': oz}):
                h['oz'] = oz
        yaz(dosya, {'surum': SURUM, 'kapali': kapali, 'hutbeler': hutbeler})


def denetle(dizin):
    bozuk = [(d, h['tarih']) for d in DILLER for h in oku(dizin / f'{d}.json')['hutbeler'] if h['metin'] and h.get('oz') and not oz_gecerli(h)]
    if bozuk:
        raise SystemExit(f'Hutbede birebir geçmeyen söz var: {bozuk}')
    print('Özdeki bütün sözler hutbede birebir var.')


def sina():
    t = lambda ust, sol, yazi, f=1, y=20, g=9: f'<text top="{ust}" left="{sol}" width="{g}" height="{y}" font="{f}">{yazi}</text>'
    xml = ('<pdf2xml><page number="1" width="892"><fontspec id="1" size="18"/><fontspec id="2" size="12"/><fontspec id="3" size="15"/>'
           + t(10, 55, '<b>Tarih: 01.01.2027</b>') + t(40, 51, 'بسم الله') + t(70, 98, '<b>BAŞLIK</b>')
           + t(100, 98, '<b>Muhterem Müslümanlar! </b>') + t(130, 98, 'Zaman  akıp gidi-') + t(157, 55, 'yor. Şöyle buyrulur: <b>“Yarın için ne</b>')
           + t(184, 55, '<b>gönderdiğinize bakın.”</b>') + t(183, 200, '1', 2, 11) + t(184, 210, ' Bu bir', g=40) + t(184, 260, 'uyarıdır.')
           + t(100, 510, 'Birbirimizin kapısını çalalım, hâl hatır soralım.') + t(127, 468, 'Şunu soralım: En son kimin kapısını çaldık acaba?')
           + t(200, 468, '1', 2, 9) + t(201, 473, 'Haşr, 59/18.', 3, 13) + '</page></pdf2xml>')
    metin, dipnot = pdf_coz(xml)
    assert metin == ['Muhterem Müslümanlar!', 'Zaman akıp gidiyor. Şöyle buyrulur: “Yarın için ne gönderdiğinize bakın.”¹ Bu bir uyarıdır.',
                     'Birbirimizin kapısını çalalım, hâl hatır soralım. Şunu soralım: En son kimin kapısını çaldık acaba?'], metin
    assert dipnot == ['Haşr, 59/18.'], dipnot
    h = {'metin': metin, 'dipnot': dipnot}
    h['oz'] = aday_oz(h)
    assert h['oz']['ayet'] == {'metin': '“Yarın için ne gönderdiğinize bakın.”', 'kunye': 'Haşr, 59/18'}
    assert h['oz']['sozler'] == ['Birbirimizin kapısını çalalım, hâl hatır soralım.'] and h['oz']['soru'].startswith('En son')
    assert oz_gecerli(h)
    h['oz']['sozler'][0] = h['oz']['sozler'][0].replace('kapısını', 'gönlünü')
    assert not oz_gecerli(h)
    assert liste_coz('x "Row" : [{"Tarih":"01.01.2027","Title":"A &amp; B","PDF":"//kotu.example/a.pdf"},{"Tarih":"08.01.2027","Title":" C ","PDF":"/D/c.pdf"}], y') == [
        {'tarih': '2027-01-08', 'baslik': 'C', 'belge': '/D/c.pdf', 'ses': None}]
    print('sina: tamam')


if __name__ == '__main__':
    komutlar = {'uret': uret, 'denetle': denetle}
    if sys.argv[1:] == ['sina']:
        sina()
    elif len(sys.argv) == 3 and sys.argv[1] in komutlar:
        komutlar[sys.argv[1]](Path(sys.argv[2]))
    else:
        raise SystemExit(__doc__)
