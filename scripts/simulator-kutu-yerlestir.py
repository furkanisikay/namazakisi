#!/usr/bin/env python3
"""Kutulari simulatorun ana ekranina galeriye dokunmadan yerlestirir.

Kullanim: simulator-kutu-yerlestir.py <IconState.plist> <uygulama kimligi> <eklenti kimligi> <kutu turu>
Simulator KAPALIYKEN calistirilir (acikken SpringBoard dosyayi kendi haliyle ezer).
Tek tur verilirse ilk sayfa buyuk + orta, ikinci sayfa kucuk; `boy:tur,boy:tur/boy:tur` ile sayfalar acikca
yazilir. Kayit bicimi sistemin kendi kutusundan kopyalanir.
"""
import copy
import plistlib
import sys
import uuid


def ornek_bul(dugum):
    """Tek ogeli bir sistem kutusunun kaydi."""
    if isinstance(dugum, dict):
        ogeler = dugum.get("elements")
        if ogeler and any(isinstance(o, dict) and "widgetIdentifier" in o for o in ogeler):
            return dugum
    alt = dugum.values() if isinstance(dugum, dict) else dugum if isinstance(dugum, list) else ()
    return next((b for b in map(ornek_bul, alt) if b), None)


def kutu(ornek, boy, uygulama, eklenti, tur):
    kayit = copy.deepcopy(ornek)
    oge = next(o for o in kayit["elements"] if "widgetIdentifier" in o)
    for anahtar in ("intent", "configurationData", "intentData"):
        oge.pop(anahtar, None)
    oge.update(widgetIdentifier=tur, bundleIdentifier=eklenti, containerBundleIdentifier=uygulama)
    if "uniqueIdentifier" in oge:
        oge["uniqueIdentifier"] = str(uuid.uuid4()).upper()
    kayit["elements"] = [oge]
    kayit["gridSize"] = boy
    # Ayni kimlikli ikinci kutuyu SpringBoard atar.
    kayit["displayIdentifier"] = str(uuid.uuid4()).upper()
    return kayit


def yerlestir(durum, uygulama, eklenti, tur):
    ornek = ornek_bul(durum["iconLists"])
    if not ornek:
        raise SystemExit("ornek kutu yok")
    duzen = tur if ":" in tur else f"large:{tur},medium:{tur}/small:{tur}"
    yeni = [[kutu(ornek, b, uygulama, eklenti, t) for b, t in (k.split(":") for k in sayfa.split(","))] for sayfa in duzen.split("/")]
    durum["iconLists"] = yeni + durum["iconLists"]
    # Sayfa kimlikleri sayfa sayisiyla ayni olmali.
    if "listUniqueIdentifiers" in durum:
        durum["listUniqueIdentifiers"] = [str(uuid.uuid4()).upper() for _ in yeni] + durum["listUniqueIdentifiers"]


if __name__ == "__main__":
    yol, *kimlikler = sys.argv[1:]
    with open(yol, "rb") as f:
        durum = plistlib.load(f)
    print("  ana ekran anahtarları:", sorted(durum), "\n  örnek kutu:", ornek_bul(durum["iconLists"]))
    yerlestir(durum, *kimlikler)
    with open(yol, "wb") as f:
        plistlib.dump(durum, f, fmt=plistlib.FMT_BINARY)
