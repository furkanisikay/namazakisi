import Foundation

/**
 * ANA EKRAN SAHNESININ KARARI (Apple Watch) — SAF (yalniz Foundation).
 *
 * Wear `cekirdek/SahneKarari.kt` ikizi: hangi gokyuzu, ortada hangi yazi, altta hangi dugme.
 * Kilinmamis vakit surerken soru "ne kadar kaldi?"dir; kilindiktan sonra ve gunes ile ogle
 * arasinda "siradaki namaza ne kadar var?"dir. Taç cevrilince (`secim`) gunun alti vakti tek
 * tek gezilir. Vakit kodlari KAYIT kodudur (`imsak`...).
 */
public struct SaatSahneDilimi: Equatable {
    public let vakit: String
    /// Halkadaki yay parcalari (gunun kesri, 0 = gece yarisi); gece yarisini asan vakit iki parca.
    public let yaylar: [ClosedRange<Double>]
    public let kilindi: Bool
}

public struct SaatSahneSatiri: Equatable {
    public let tarih: String
    public let vakit: String
    public let ad: String
    public let ms: Int64
    public let kilindi: Bool
    /// Girmis ve kilinmamis
    public let isaretlenebilir: Bool
}

public struct SaatSahneEkrani: Equatable {
    public enum Tus: Equatable { case kildim, geriAl, kisayollar, yok }

    public let gokyuzu: String
    public let ust: String
    /// Sayilan an; nil iken ortada `saat` yazar.
    public let hedefMs: Int64?
    public let saat: String
    public let alt: String?
    public let kerahat: Bool
    /// Ust satirin rengi (KAYIT kodu)
    public let renk: String
    /// Vaktin son dakikalari
    public let acil: Bool
    public let tus: Tus
    public let satir: SaatSahneSatiri?
    public let halka: [SaatSahneDilimi]
    /// Halkadaki noktanin yeri: su an ya da gezilen vakit
    public let nokta: Double
    public let fener: Bool
    /// Tek dugum ekran okuyucu metni; sureyi gorunum ekler.
    public let aciklama: String
}

public enum SaatSahne {
    public static let acilEsikDk: Int64 = 15
    /// Komsu vakitlerin yaylari arasindaki boslugun yarisi.
    private static let boslukMs = 16.0 * 60_000
    private static let dk: Int64 = 60_000

    /// Widget kodu → KAYIT kodu.
    public static func kayitKodu(_ kod: String) -> String { kod == "sabah" ? "imsak" : kod }

    /// Su an icinde bulunulan vakit (gunes dahil); ilk vakitten once nil.
    public static func simdiki(_ yuk: SaatYuku, simdiMs: Int64) -> String? {
        yuk.vakitAnlari.last { $0.ms <= simdiMs }.map { kayitKodu($0.vakit) }
    }

    public static func simdikiSira(_ yuk: SaatYuku, simdiMs: Int64) -> Int {
        simdiki(yuk, simdiMs: simdiMs).flatMap { SaatSabitleri.vakitler.firstIndex(of: $0) } ?? 0
    }

    /// Gezinme gunun iki ucunda durur, basa sarmaz.
    public static func gez(secim: Int?, simdikiSira: Int, yon: Int) -> Int {
        min(max((secim ?? simdikiSira) + yon, 0), SaatSabitleri.vakitler.count - 1)
    }

    /// Kerahat UYARIDIR, engel degil (Wear `VakitHesabi.kerahatMi`).
    public static func kerahatMi(_ yuk: SaatYuku, simdiMs: Int64) -> Bool {
        yuk.gunler.contains { g in
            guard let gunes = g.vakitler["gunes"], let ogle = g.vakitler["ogle"], let aksam = g.vakitler["aksam"] else { return false }
            let k = yuk.kerahat
            return (gunes...(gunes + Int64(k.suruk) * dk)).contains(simdiMs)
                || ((ogle - Int64(k.istiva) * dk)...ogle).contains(simdiMs)
                || ((aksam - Int64(k.gurub) * dk)...aksam).contains(simdiMs)
        }
    }

    public static func satirlar(_ durum: SaatEkranDurumu, simdiMs: Int64) -> [SaatSahneSatiri] {
        guard let tarih = durum.gorunum.gunTarihi else { return [] }
        return durum.satirlar.map {
            SaatSahneSatiri(
                tarih: tarih, vakit: kayitKodu($0.kod), ad: $0.ad, ms: $0.ms, kilindi: $0.kilindi,
                isaretlenebilir: !$0.kilindi && $0.ms <= simdiMs
            )
        }
    }

    static func halka(_ yuk: SaatYuku, satirlar: [SaatSahneSatiri], saatDilimi: TimeZone) -> [SaatSahneDilimi] {
        guard let tarih = satirlar.first?.tarih else { return [] }
        return SaatKadran.dilimler(yuk: yuk, tarih: tarih, saatDilimi: saatDilimi).map { d in
            // Cok kisa vakitte (yuksek enlem) bosluk yayi yutmasin.
            let b = Int64(min(boslukMs, Double(d.bitisMs - d.basMs) * 0.2))
            let ic = SaatKadranDilimi(kod: d.kod, basMs: d.basMs + b, bitisMs: d.bitisMs - b)
            let vakit = kayitKodu(d.kod)
            return SaatSahneDilimi(
                vakit: vakit, yaylar: SaatKadran.yaylar(ic, saatDilimi: saatDilimi),
                kilindi: satirlar.first { $0.vakit == vakit }?.kilindi ?? false
            )
        }
    }

    /// - Parameter secim: taçla gezilen vaktin `SaatSabitleri.vakitler` sirasi; nil = simdi
    /// - Returns: yuk bittiyse nil
    public static func kur(
        yuk: SaatYuku,
        durum: SaatEkranDurumu,
        simdiMs: Int64,
        secim: Int? = nil,
        dil: String = ArayuzDili.varsayilan,
        saatDilimi: TimeZone = .current
    ) -> SaatSahneEkrani? {
        if durum.veriEski { return nil }
        let m = SaatMetinleri.dil(dil), sm = SaatSahneMetinleri.dil(dil), vm = VakitMetinleri.dil(dil)
        let satirlar = satirlar(durum, simdiMs: simdiMs)
        let halka = halka(yuk, satirlar: satirlar, saatDilimi: saatDilimi)
        let saat = { (ms: Int64) in SaatDeposu.saatMetni(ms, saatDilimi: saatDilimi) }
        let sure = { (ms: Int64) -> String in
            let t = SaatSureMetinleri.dil(dil)
            return SaatSure.parcalar(kalanMs: ms, saniyesiz: true, dil: dil)
                .map { $0.sayi + t.birimAyirici + $0.birim }.joined(separator: t.parcaAyirici)
        }
        let simdikiVakit = simdiki(yuk, simdiMs: simdiMs) ?? durum.gorunum.sonraki.map { kayitKodu($0.vakit) } ?? "imsak"

        if let secim, SaatSabitleri.vakitler.indices.contains(secim), let tarih = durum.gorunum.gunTarihi,
           let ms = yuk.gunler.first(where: { $0.tarih == tarih })?.vakitler[SaatSabitleri.vakitler[secim]] {
            let vakit = SaatSabitleri.vakitler[secim]
            let ad = vm.vakitAdi(SaatYukCozucu.widgetKodu(vakit))
            let satir = satirlar.first { $0.vakit == vakit }
            let alt: String?
            if let satir, satir.kilindi {
                alt = vm.kilindi
            } else if ms > simdiMs {
                alt = VakitMetinleri.bicim(sm.sonra, ["sure": sure(ms - simdiMs)])
            } else if satir == nil {
                alt = "\(sm.kerahat) \(sure(Int64(yuk.kerahat.suruk) * dk))"
            } else {
                alt = nil
            }
            return SaatSahneEkrani(
                gokyuzu: vakit, ust: ad, hedefMs: nil, saat: saat(ms), alt: alt, kerahat: false, renk: vakit, acil: false,
                tus: satir?.isaretlenebilir == true ? .kildim : (satir?.kilindi == true && yuk.geriAlinir ? .geriAl : .yok),
                satir: satir, halka: halka, nokta: SaatKadran.kesir(ms, saatDilimi: saatDilimi), fener: false,
                aciklama: [ad, saat(ms), alt].compactMap { $0 }.joined(separator: ", ")
            )
        }

        let nokta = SaatKadran.kesir(simdiMs, saatDilimi: saatDilimi)
        let g = durum.gorunum
        if let aktif = g.aktif, let bitis = g.bitisMs, !g.kilindi {
            let vakit = kayitKodu(aktif.vakit)
            let kerahat = kerahatMi(yuk, simdiMs: simdiMs)
            let cikis = m.bicim(m.cikisSaat, ["saat": saat(bitis)])
            return SaatSahneEkrani(
                gokyuzu: vakit, ust: vm.ad(aktif.vakit), hedefMs: bitis, saat: "",
                alt: kerahat ? sm.kerahatVakti : cikis, kerahat: kerahat, renk: vakit,
                acil: bitis - simdiMs <= acilEsikDk * dk, tus: .kildim, satir: satirlar.first { $0.vakit == vakit },
                halka: halka, nokta: nokta, fener: false,
                aciklama: "\(vm.ad(aktif.vakit)), \(cikis). \(kerahat ? sm.kerahatVakti : m.cikisaKalan)"
            )
        }
        // Oruc gununde aksama dogru soru iftardir; ikindi kilinmadiysa vakit yukarida one gecti.
        if let iftar = yuk.iftar.first(where: { simdiMs >= $0.bas && simdiMs < $0.bitis }) {
            return SaatSahneEkrani(
                gokyuzu: "aksam", ust: iftar.ad, hedefMs: iftar.bitis, saat: "", alt: saat(iftar.bitis), kerahat: false,
                renk: "ikindi", acil: false, tus: .kisayollar, satir: nil, halka: halka, nokta: nokta, fener: true,
                aciklama: "\(iftar.ad), \(saat(iftar.bitis))"
            )
        }
        guard let sirada = yuk.vakitAnlari.first(where: { $0.ms > simdiMs && $0.vakit != "gunes" }) else { return nil }
        let vakit = kayitKodu(sirada.vakit)
        return SaatSahneEkrani(
            gokyuzu: simdikiVakit, ust: sm.girise(vakit), hedefMs: sirada.ms, saat: "", alt: saat(sirada.ms), kerahat: false,
            renk: vakit, acil: false, tus: .kisayollar, satir: nil, halka: halka, nokta: nokta, fener: false,
            aciklama: m.bicim(m.siradakiErisim, ["ad": vm.ad(sirada.vakit), "saat": saat(sirada.ms)]) + ". " + m.giriseKalan
        )
    }
}
