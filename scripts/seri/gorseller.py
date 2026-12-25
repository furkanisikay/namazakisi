"""Yaşayan serinin görselleri: buzlu ve çözülen uygulama simgesi, widget alevi ve buz kenarı.

Tek kaynak `assets/icon.png`; simge değişince yeniden koşulur:
    python3 scripts/seri/gorseller.py      (Pillow, numpy)
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

KOK = Path(__file__).resolve().parents[2]
RES = KOK / 'android/app/src/main/res'
IOS = KOK / 'targets/widget/gorseller'
SIMGE = KOK / 'assets/simge'
KARO = (169, 169, 855, 855)  # simgedeki yeşil karonun kutusu (1024'lük tuvalde)
KARO_YARICAP = 134
BOY = KARO[2] - KARO[0]

simge = Image.open(KOK / 'assets/icon.png').convert('RGB')
karo = simge.crop(KARO)


def dondur(resim, koyu, acik, orta):
    gri = ImageOps.autocontrast(ImageOps.grayscale(resim), cutoff=1)
    return ImageOps.colorize(gri, koyu, acik, orta).convert('RGBA')


def buz(s, dal_sayisi=34):
    """Kenarlardan içeri büyüyen kırağı dalları ve buğu; ortası saydam."""
    random.seed(7)
    t = s * 2
    kat = Image.new('L', (t, t), 0)
    cizim = ImageDraw.Draw(kat)
    kalinlik = s / 100

    def dal(x, y, aci, boy, w, derinlik):
        x2, y2 = x + math.cos(aci) * boy, y + math.sin(aci) * boy
        cizim.line((x, y, x2, y2), fill=int(120 + 30 * derinlik), width=max(1, round(w)))
        if derinlik:
            for i in range(1, 6):
                f = i / 6
                for yon in (-1, 1):
                    dal(x + (x2 - x) * f, y + (y2 - y) * f, aci + yon * 1.05, boy * .38 * (1 - f * .6), w * .6, derinlik - 1)

    for i in range(dal_sayisi):
        p = random.random()
        x, y, aci = [(p * t, 0, math.pi / 2), (t, p * t, math.pi), (p * t, t, -math.pi / 2), (0, p * t, 0)][i % 4]
        kose = abs(p - .5) * 2
        dal(x, y, aci + random.uniform(-.5, .5), t * (.07 + .19 * kose * random.uniform(.6, 1)), kalinlik, 2)
    kat = kat.resize((s, s), Image.LANCZOS)
    yy, xx = np.mgrid[0:s, 0:s] / (s - 1) * 2 - 1
    bugu = np.clip((np.maximum(abs(xx), abs(yy)) * .55 + np.hypot(xx, yy) * .45 - .62) / .55, 0, 1) ** 1.6
    bugu = Image.fromarray((bugu * 190).astype('uint8'))
    alfa = ImageChops.lighter(ImageChops.add(kat, bugu), kat.filter(ImageFilter.GaussianBlur(s / 170)))
    sonuc = Image.new('RGBA', (s, s), (240, 249, 255, 0))
    sonuc.putalpha(alfa)
    return sonuc


def erime_maskesi(s, bas, son):
    """Üstte 0 (buz), altta 255 (renk); sınır dalgalı."""
    satir, sutun = np.mgrid[0:s, 0:s]
    y = (satir + np.sin(sutun / s * 9) * s * .03) / s
    return Image.fromarray((np.clip((y - bas) / (son - bas), 0, 1) * 255).astype('uint8'))


def damla(cizim, x, y, r):
    acik = (214, 240, 255, 255)
    cizim.polygon([(x, y - r * 2.1), (x - r * .86, y - r * .45), (x + r * .86, y - r * .45)], fill=acik)
    cizim.ellipse((x - r, y - r, x + r, y + r), fill=acik)
    cizim.ellipse((x - r * .5, y - r * .1, x - r * .05, y + r * .45), fill=(255, 255, 255, 255))


def yuvarlak(s, yaricap, ice=0):
    m = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((ice * 4, ice * 4, (s - ice) * 4 - 1, (s - ice) * 4 - 1), yaricap * 4, fill=255)
    return m.resize((s, s), Image.LANCZOS)


def simgeye_koy(yeni_karo):
    tam = simge.convert('RGBA')
    tam.paste(yeni_karo.convert('RGB'), KARO[:2], yuvarlak(BOY, KARO_YARICAP))
    return tam


def simgeyi_yaz(ad, tam):
    SIMGE.mkdir(parents=True, exist_ok=True)
    tam.convert('RGB').save(SIMGE / f'{ad}.png', optimize=True)
    klasor = RES / 'mipmap-xxxhdpi'
    tam.resize((432, 432), Image.LANCZOS).save(klasor / f'ic_launcher_{ad}_foreground.webp', quality=92, method=6)
    kucuk = tam.resize((192, 192), Image.LANCZOS)
    kucuk.save(klasor / f'ic_launcher_{ad}.webp', quality=92, method=6)
    kucuk.putalpha(yuvarlak(192, 96))
    kucuk.save(klasor / f'ic_launcher_{ad}_round.webp', quality=92, method=6)


# ——— Simge: buzlu ve çözülen
donuk_karo = dondur(karo, '#3c5262', '#eef5fa', '#8fa6b6')
donuk_karo.alpha_composite(buz(BOY))
simgeyi_yaz('buzlu', simgeye_koy(donuk_karo))

cozulen_karo = donuk_karo.copy()
cozulen_karo.paste(karo.convert('RGBA'), (0, 0), erime_maskesi(BOY, .40, .56))
cizim = ImageDraw.Draw(cozulen_karo, 'RGBA')
for x, y, r in ((.137, .586, .059), (.869, .645, .066), (.781, .488, .035)):
    damla(cizim, x * BOY, y * BOY, r * BOY)
simgeyi_yaz('cozulen', simgeye_koy(cozulen_karo))

# ——— Widget: zeminsiz alev (yeşil atılır) üç hâlde ve buz kenarı
renk = np.asarray(karo).astype(float)
alev_maskesi = np.clip((renk[..., 0] - renk[..., 1] * .98 + 25) / 45, 0, 1)
alev_maskesi = Image.fromarray((alev_maskesi * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.6))
alev = karo.convert('RGBA')
alev.putalpha(ImageChops.multiply(alev_maskesi, yuvarlak(BOY, KARO_YARICAP, 10)))
alev_buzlu = dondur(alev.convert('RGB'), '#5f7688', '#e6eef4', '#a3b6c4')
alev_buzlu.putalpha(alev.getchannel('A'))


def kenar_buzu(yalniz_ust=False):
    """Widget'ın sağ kenarındaki buz: sola doğru (ve çözülürken aşağı doğru) söner, sağ köşeler yuvarlak."""
    b = buz(480)
    satir, sutun = np.mgrid[0:480, 0:480] / 479
    solma = np.clip((sutun - .05) / .4, 0, 1)
    if yalniz_ust:
        solma = solma * np.clip((.55 - satir) / .3, 0, 1)
    maske = Image.fromarray((solma * 255).astype('uint8'))
    b.putalpha(ImageChops.multiply(ImageChops.multiply(b.getchannel('A'), maske), yuvarlak(480, 62)))
    return b


gorseller = {
    'seri_alev': alev,
    'seri_alev_buzlu': alev_buzlu,
    'seri_alev_cozulen': Image.composite(alev, alev_buzlu, erime_maskesi(BOY, .42, .58)),
    'seri_buz': kenar_buzu(),
    'seri_buz_ust': kenar_buzu(yalniz_ust=True),
}
IOS.mkdir(parents=True, exist_ok=True)
(RES / 'drawable-nodpi').mkdir(exist_ok=True)
for ad, resim in gorseller.items():
    resim = resim if ad.startswith('seri_buz') else resim.resize((420, 420), Image.LANCZOS)
    resim.save(RES / 'drawable-nodpi' / f'{ad}.webp', quality=90, method=6)
    resim.save(IOS / f'{ad}.png', optimize=True)
