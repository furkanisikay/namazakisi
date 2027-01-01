import Foundation

/**
 * REKAT SAYACI — saf cekirdek (yalniz Foundation), Kotlin ikizi `android/ortak/rekat/`
 * (`RekatSayaci.kt`, `RekatOturumu.kt`, `RekatPlani.kt`); gerekceler orada. Ikisi de
 * `android/ortak-test/resources/rekat-ornekleri.json` kayitlarinda ayni olaylari ayni ornekte
 * uretir. Pod'da ve Apple Watch hedefinde (kopya) derlenir.
 *
 * iPhone ve Apple Watch'ta kendiliginden izleme YOKTUR (sistem arka planda baslatmaya izin
 * vermez) → Kotlin'deki `otomatik` / `kati` yolu buraya tasinmadi.
 */
public enum SayacYeri { case cep, bilek }

public enum SayacOlayTuru: String { case indi, tekSecde, rekat, fazla, bitti }

public struct SayacOlayi: Equatable {
    public let tur: SayacOlayTuru
    public let rekat: Int
}

public final class RekatSayaci {
    private static let azamiIz = 6000
    private static let aciFark = 7.0
    private static let zikzak = 0.09
    private static let oturusTavani = 0.6

    private var beklenen: Int
    private var sira: [Int]
    private let yer: SayacYeri
    private let esik: Double

    private var gx = 0.0, gy = 0.0, gz = 0.0
    private var gVar = false
    private var t = 0.0, taban = 0.0, ai = 0.0, wi = 0.0, sakin = 0.0
    private var hareket = false
    private var hs = 0.0
    private var izDt: [Double] = []
    private var izAv: [Double] = []
    private var kalkisBas = 0.0
    private var ayaktaMi = true
    public private(set) var rekat = 1
    private var indiAn = 0.0
    private var rx = 0.0, ry = 0.0, rz = 0.0
    private var refVar = false

    private var aciAn: [Double] = []
    private var aciDeger: [Double] = []
    private var sonrakiAci = 0.0
    private var parcalar: [(a: Double, s: Double)] = []

    private var y0 = 0.0, dip = 0.0, tepe = 0.0
    private var asama = 0
    private var ikiIndi = false
    private var oturBas = 0.0, yukari = 0.0, yukariAn = 0.0
    private var ilkOturus = 0.0

    public var yerde: Bool { !ayaktaMi }

    public init(beklenen: Int, sira: [Int] = [], yer: SayacYeri = .cep) {
        self.beklenen = beklenen
        self.sira = sira
        self.yer = yer
        esik = yer == .bilek ? 0.42 : 0.25
        izDt.reserveCapacity(Self.azamiIz)
        izAv.reserveCapacity(Self.azamiIz)
    }

    /// Ham olcum: ivme m/s² (yercekimi dahil, Android isareti: duran cihazda YUKARI), donus rad/s.
    public func ornek(_ dt: Double, _ ax: Double, _ ay: Double, _ az: Double, _ wx: Double, _ wy: Double, _ wz: Double) -> SayacOlayi? {
        let n = (ax * ax + ay * ay + az * az).squareRoot()
        if dt <= 0 || n < 1e-6 { return nil }
        let ux = ax / n, uy = ay / n, uz = az / n
        if !gVar {
            gx = ux; gy = uy; gz = uz; gVar = true
        } else {
            let cx = gy * wz - gz * wy
            let cy = gz * wx - gx * wz
            let cz = gx * wy - gy * wx
            gx += cx * dt; gy += cy * dt; gz += cz * dt
            let k = abs(n - 9.81) < 0.6 ? 0.02 : 0.001
            gx += (ux - gx) * k; gy += (uy - gy) * k; gz += (uz - gz) * k
            let m = (gx * gx + gy * gy + gz * gz).squareRoot()
            gx /= m; gy /= m; gz /= m
        }
        return ekle(dt, ax * gx + ay * gy + az * gz - 9.81, (wx * wx + wy * wy + wz * wz).squareRoot())
    }

    private func aci() -> Double { acos(max(-1.0, min(1.0, rx * gx + ry * gy + rz * gz))) * 57.2958 }

    private func ekle(_ dt: Double, _ hamAv: Double, _ w: Double) -> SayacOlayi? {
        // Algilayicinin olcek ve sapma hatasi yalniz durgunken ogrenilir; dusulmezse yukseklik kayar.
        if wi < 0.35 && abs(ai) < 0.8 { taban += (hamAv - taban) * min(1.0, dt) }
        let av = hamAv - taban
        t += dt
        let u = min(1.0, dt / 0.08)
        ai += (av - ai) * u
        wi += (w - wi) * u
        let gv = hareket && hs > 1.6 ? 2.0 : 1.0
        let durgun = abs(ai) < 0.4 * gv && wi < 0.45 * gv
        hs = hareket ? hs + dt : 0
        sakin = durgun ? sakin + dt : 0
        if !durgun && !hareket {
            hareket = true
            izDt.removeAll(keepingCapacity: true); izAv.removeAll(keepingCapacity: true)
            kalkisBas = t
        }
        if hareket && izDt.count < Self.azamiIz { izDt.append(dt); izAv.append(av) }
        if ayaktaMi && sakin > 1 {
            let k = min(1.0, dt)
            if refVar { rx += (gx - rx) * k; ry += (gy - ry) * k; rz += (gz - rz) * k } else { rx = gx; ry = gy; rz = gz; refVar = true }
        }
        if yer == .cep && !ayaktaMi && refVar { aciIzle(dt, durgun) }
        if !hareket || sakin < 0.25 { return nil }
        hareket = false
        if izDt.count >= Self.azamiIz { return nil }
        return hareketBitti()
    }

    private func aciIzle(_ dt: Double, _ durgun: Bool) {
        if t >= sonrakiAci && aciAn.count < 400 { sonrakiAci = t + 0.1; aciAn.append(t); aciDeger.append(aci()) }
        if !durgun { return }
        let a = aci()
        if let s = parcalar.last, abs(s.a - a) < Self.aciFark / 2 {
            parcalar[parcalar.count - 1] = (s.a + (a - s.a) * 0.02, s.s + dt)
        } else {
            if let s = parcalar.last, s.s < 0.2 { parcalar.removeLast() }
            parcalar.append((a, dt))
        }
    }

    private func hareketBitti() -> SayacOlayi? {
        var vv = 0.0, sure = 0.0
        for i in izDt.indices { vv += izAv[i] * izDt[i]; sure += izDt[i] }
        let oncekiAsama = asama, oncekiOtur = oturBas
        var x = 0.0, y = 0.0, ts = t - sure
        for i in izDt.indices {
            let d = izDt[i]
            x += (izAv[i] - vv / sure) * d
            y += x * d
            ts += d
            if yer == .bilek && !ayaktaMi { tara(x * d, ts) }
        }
        if yer == .bilek && ayaktaMi {
            // Tekbir: el kulaga kalkip iner; yere inis degildir.
            if y > 0.35 { yukari = y; yukariAn = t; return nil }
            if y < -esik && yukari > 0 && t - yukariAn < 8 {
                let net = y + yukari
                yukari = 0
                // El kaldirmadan sonra bile bu kadar derin inis secdedir (rukudan kalkarken el kaldiran).
                if net > -0.2 || (net > -esik && y > -0.65) { return nil }
            }
        }
        if ayaktaMi && y < -esik {
            ayaktaMi = false
            indiAn = t
            parcalar.removeAll(); aciAn.removeAll(keepingCapacity: true); aciDeger.removeAll(keepingCapacity: true)
            y0 = 0; dip = 0; asama = 0; ikiIndi = false; oturBas = t
            return SayacOlayi(tur: .indi, rekat: rekat)
        }
        if ayaktaMi || y <= esik { return nil }
        ayaktaMi = true
        let iki = yer == .bilek ? ikiIndi : ikiSecde(max(kalkisBas, t - 2.2))
        if !iki && t - indiAn < 14 { return SayacOlayi(tur: .tekSecde, rekat: rekat) }
        let otur = yer == .bilek ? (oncekiAsama >= 3 ? kalkisBas - oncekiOtur : 0) : cepteOturus()
        if beklenen > 0 && rekat >= beklenen && otur >= sonOturusEsigi() {
            let e = SayacOlayi(tur: .bitti, rekat: beklenen)
            rekat = 1
            ilkOturus = 0
            if !sira.isEmpty { beklenen = sira.removeFirst() }
            return e
        }
        if rekat == 2 && otur > 4 { ilkOturus = otur }
        rekat += 1
        return SayacOlayi(tur: beklenen >= 1 && beklenen < rekat ? .fazla : .rekat, rekat: rekat)
    }

    private func sonOturusEsigi() -> Double { beklenen == 2 ? 7 : ilkOturus > 0 ? 1.5 * ilkOturus : 15 }

    private func cepteOturus() -> Double { parcalar.reduce(0) { m, p in p.a > 30 && p.s > m ? p.s : m } }

    private func ikiSecde(_ son: Double) -> Bool {
        var enAz = Double.infinity, fark = 0.0, tp = -Double.infinity
        for i in aciAn.indices {
            if aciAn[i] > son { break }
            let a = aciDeger[i]
            if a - enAz > fark { fark = a - enAz; tp = a }
            if fark > Self.aciFark && tp - a > Self.aciFark { return true }
            if a < enAz { enAz = a }
        }
        return false
    }

    private func tara(_ x: Double, _ ts: Double) {
        y0 += x
        if asama % 2 == 0 {
            if y0 < dip { dip = y0 }
            if y0 - dip > Self.zikzak { asama += 1; tepe = y0; oturBas = ts }
        } else {
            if y0 > tepe { tepe = y0 }
            if tepe - y0 > Self.zikzak {
                // Ayaktaki boya cikip inen el oturmuyordur: secde izi bastan aranir.
                if tepe - dip > Self.oturusTavani { asama = 0 } else { asama += 1; if asama == 2 { ikiIndi = true } }
                dip = y0
            }
        }
    }

    public func oturaraktanTamamMi() -> Bool {
        !ayaktaMi && beklenen > 0 && rekat == beklenen && (yer == .bilek ? asama >= 3 : ikiSecde(t))
    }
}

// MARK: - Oturum

public struct NamazBolumu: Equatable {
    public let rekat: Int
    public let farz: Bool
    public init(_ rekat: Int, _ farz: Bool) { self.rekat = rekat; self.farz = farz }
}

/// Kisa vurusun suresi (sn) ve siddeti.
public enum TitresimGucu: String {
    case hafif, orta, guclu
    var kisa: Double { self == .hafif ? 0.14 : self == .orta ? 0.22 : 0.32 }
    public var siddet: Float { self == .hafif ? 0.55 : self == .orta ? 0.85 : 1 }
}

public enum OturumSonu: String { case tamam, yarim, fazla, bos }

public struct OturumCiktisi: Equatable {
    /// Titresecek sayi (1..n), `RekatOturumu.bitti` ya da `.fazla`; 0 = titreme.
    public var titresim = 0
    public var farzTamam = false
    public var son: OturumSonu?
}

public final class RekatOturumu {
    public static let bitti = -1
    public static let fazla = -2

    private let bolumler: [NamazBolumu]
    private let yer: SayacYeri
    private let yalnizYanilinca: Bool
    private let yakinlikVar: Bool

    private var sayac: RekatSayaci?
    private var t = 0.0
    private var bolum = 0
    private var cepte = false
    private var cepAn = 0.0
    private var hicYakin = false
    private var sonHareket = 0.0
    private var farzTamam = false
    private var fazlaMi = false
    private var sayildi = false
    private var kapandi = false
    public private(set) var farzBaslangic = 0.0

    public var rekat: Int { sayac?.rekat ?? 0 }
    public var beklenen: Int { bolum < bolumler.count ? bolumler[bolum].rekat : 0 }
    public var farzda: Bool { bolum < bolumler.count && bolumler[bolum].farz }
    public var sayiyor: Bool { sayac != nil }
    public var sure: Double { t }

    public init(bolumler: [NamazBolumu], yer: SayacYeri, yalnizYanilinca: Bool = false, yakinlikVar: Bool = false) {
        self.bolumler = bolumler
        self.yer = yer
        self.yalnizYanilinca = yalnizYanilinca
        self.yakinlikVar = yakinlikVar
    }

    public func yakinlik(_ yakin: Bool) {
        if yakin == cepte { return }
        cepte = yakin
        cepAn = t
        if yakin && !hicYakin {
            hicYakin = true
            if !sayildi { sayac = nil }
        }
    }

    public func ornek(_ dt: Double, _ ax: Double, _ ay: Double, _ az: Double, _ wx: Double, _ wy: Double, _ wz: Double) -> OturumCiktisi? {
        if kapandi || dt <= 0 { return nil }
        t += dt
        if t > 2 * 3600 { return bitir() }
        guard let s = sayac else { return basla() }
        // Cepten cikti: elde tutulan telefonun hareketi namaz hareketi degildir.
        if yer == .cep && hicYakin && !cepte && t - cepAn > 2 { return bitir() }
        guard let e = s.ornek(dt, ax, ay, az, wx, wy, wz) else { return zaman(s) }
        sonHareket = t
        switch e.tur {
        case .indi, .tekSecde: return nil
        case .rekat: sayildi = true; return titret(e.rekat)
        case .fazla:
            sayildi = true
            if farzda { fazlaMi = true }
            return OturumCiktisi(titresim: Self.fazla)
        case .bitti: return bolumBitti()
        }
    }

    private func titret(_ n: Int) -> OturumCiktisi { OturumCiktisi(titresim: yalnizYanilinca ? 0 : n) }

    private func basla() -> OturumCiktisi? {
        let hazir: Bool
        if yer == .cep && yakinlikVar { hazir = cepte ? t - cepAn > 1.5 : !hicYakin && t > 25 } else { hazir = t > 3 }
        if !hazir {
            if t < 5 * 60 { return nil }
            kapandi = true
            return OturumCiktisi(son: .bos)
        }
        sayac = RekatSayaci(beklenen: bolumler[0].rekat, sira: bolumler.dropFirst().map(\.rekat), yer: yer)
        sonHareket = t
        farzBaslangic = t
        return titret(1)
    }

    private func bolumBitti() -> OturumCiktisi {
        let farzdi = farzda
        if farzdi && fazlaMi { kapandi = true; return OturumCiktisi(titresim: Self.bitti, son: .fazla) }
        if farzdi { farzTamam = true }
        bolum += 1
        if bolum >= bolumler.count { kapandi = true; return OturumCiktisi(titresim: Self.bitti, farzTamam: farzdi, son: .tamam) }
        if farzda { farzBaslangic = t }
        return OturumCiktisi(titresim: Self.bitti, farzTamam: farzdi)
    }

    private func zaman(_ s: RekatSayaci) -> OturumCiktisi? {
        let sessiz = t - sonHareket
        if s.yerde && sessiz > 90 && s.oturaraktanTamamMi() { return oturarakBitti() }
        return sessiz > 8 * 60 ? bitir() : nil
    }

    private func oturarakBitti() -> OturumCiktisi {
        var c = bolumBitti()
        kapandi = true
        c.son = farzTamam ? .tamam : .bos
        return c
    }

    /// Cepten cikti, hareketsiz kaldi ya da kisi durdurdu.
    public func bitir() -> OturumCiktisi {
        if kapandi { return OturumCiktisi() }
        if let s = sayac, s.oturaraktanTamamMi(), !fazlaMi { return oturarakBitti() }
        kapandi = true
        if farzTamam { return OturumCiktisi(son: .tamam) }
        if fazlaMi { return OturumCiktisi(son: .fazla) }
        return OturumCiktisi(son: sayac != nil && farzda && sayildi ? .yarim : .bos)
    }

    /// Titresim vuruslari (baslangic sn, sure sn). Sayi kadar kisa; bitis tek uzun; fazla uc uzun.
    public static func desen(_ titresim: Int, guc: TitresimGucu = .orta) -> [(an: Double, sure: Double)] {
        if titresim > 0 { return (0..<titresim).map { (Double($0) * (guc.kisa + 0.23), guc.kisa) } }
        if titresim == bitti { return [(0, 0.8)] }
        return titresim == fazla ? (0..<3).map { (Double($0) * 0.85, 0.6) } : []
    }

}

// MARK: - Plan (JS `src/core/rekat/rekatPlani.ts`)

public struct RekatPlani: Decodable {
    /// Kilinis sirasiyla sayilacaklar; farz arti, oburleri eksi (`[-4, 4, -2]`). `c` cuma gunu `b` yerine gecer.
    struct Vakit: Decodable { let b: [Int]; let c: [Int]?; let y: Bool? }
    private let guc: String?
    private let sor: Bool?
    let v: [String: Vakit]?
    public let sifir: String?
    public let m: [String: String]
    public let vakit: [String: String]

    public static func coz(_ ham: String?) -> RekatPlani? {
        guard let v = ham?.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(RekatPlani.self, from: v)
    }

    public func bolumler(tarih: String, vakit: String) -> [NamazBolumu] {
        guard let p = v?[vakit] else { return [] }
        return ((Self.cumaGunuMu(tarih) ? p.c : nil) ?? p.b).filter { $0 != 0 }.map { NamazBolumu(abs($0), $0 > 0) }
    }

    public func farzRekati(tarih: String, vakit: String) -> Int { bolumler(tarih: tarih, vakit: vakit).first { $0.farz }?.rekat ?? 0 }
    /// Bu vakitte her rekatta degil, yalniz fazla rekatta titrer.
    public func yanilinca(_ vakit: String) -> Bool { v?[vakit]?.y ?? false }
    public var titresimGucu: TitresimGucu { guc.flatMap(TitresimGucu.init(rawValue:)) ?? .orta }
    /// Tam sayilan namaz da kendiliginden isaretlenmez, sorulur.
    public var tamdaSor: Bool { sor ?? false }

    public func metin(_ anahtar: String, vakit kod: String = "", n: Int = 0) -> String {
        (m[anahtar] ?? "")
            .replacingOccurrences(of: "{vakit}", with: vakit[kod] ?? "")
            .replacingOccurrences(of: "{n}", with: yerelRakam(n))
    }

    /// Gelinen rekat; vakitte baska namaz da sayiliyorsa basinda hangi namaz oldugu yazar (Kotlin `sayimMetni`).
    public func sayimMetni(vakit kod: String, rekat: Int, beklenen: Int, farz: Bool) -> String {
        // Farz disinda uc rekatli tek namaz vitirdir.
        let ad = (v?[kod]?.b.count ?? 0) > 1 ? metin(farz ? "farz" : beklenen == 3 ? "vitir" : "sunnet") : ""
        return (ad.isEmpty ? "" : "\(ad): ") + metin("rekat", vakit: kod, n: rekat)
    }

    private func yerelRakam(_ n: Int) -> String {
        guard let taban = sifir?.unicodeScalars.first?.value else { return String(n) }
        return String(String.UnicodeScalarView(String(n).unicodeScalars.compactMap { Unicode.Scalar(taban + $0.value - 48) }))
    }

    static func cumaGunuMu(_ tarih: String) -> Bool {
        let p = tarih.split(separator: "-").compactMap { Int($0) }
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(secondsFromGMT: 0)!
        guard p.count == 3, let g = c.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) else { return false }
        return c.component(.weekday, from: g) == 6
    }
}
