// Ortak fikstur kosucusu (`rekat-ornekleri.json`): Kotlin `RekatSayaciTest` ile ayni beklentiler.
//   swiftc -swift-version 5 -O ios/RekatSayaci.swift test-rekat/main.swift && ./main <fikstur>
import Foundation

struct Fikstur: Decodable {
    struct Ornek: Decodable { let ad: String; let yer: String; let beklenen: Int; let sira: [Int]; let olaylar: [[Hucre]]; let veri: String }
    enum Hucre: Decodable {
        case sayi(Int), metin(String)
        init(from d: Decoder) throws {
            let k = try d.singleValueContainer()
            if let n = try? k.decode(Int.self) { self = .sayi(n) } else { self = .metin(try k.decode(String.self)) }
        }
        var yazi: String { switch self { case let .sayi(n): return String(n); case let .metin(s): return s } }
    }
    let hz: Int
    let ornekler: [Ornek]
}

var hata = 0
func esitMi<T: Equatable>(_ a: T, _ b: T, _ ad: String) { if a != b { hata += 1; print("HATA \(ad): \(a) != \(b)") } }

let f = try JSONDecoder().decode(Fikstur.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let dt = 1.0 / Double(f.hz)

func satirlar(_ o: Fikstur.Ornek) -> [[Double]] {
    let b = [UInt8](Data(base64Encoded: o.veri)!)
    var s: [[Double]] = []
    for i in stride(from: 0, to: b.count, by: 12) {
        var v: [Double] = []
        for k in 0..<6 {
            let ham = UInt16(b[i + k * 2]) | (UInt16(b[i + k * 2 + 1]) << 8)
            v.append(Double(Int16(bitPattern: ham)) / (k < 3 ? 1000.0 : 2000.0))
        }
        s.append(v)
    }
    return s
}
func yer(_ o: Fikstur.Ornek) -> SayacYeri { o.yer == "bilek" ? .bilek : .cep }
func kos(_ s: ArraySlice<[Double]>, _ o: RekatOturumu) -> [OturumCiktisi] { s.compactMap { o.ornek(dt, $0[0], $0[1], $0[2], $0[3], $0[4], $0[5]) } }

for o in f.ornekler {
    let s = RekatSayaci(beklenen: o.beklenen, sira: o.sira, yer: yer(o))
    var gelen: [String] = []
    for (i, v) in satirlar(o).enumerated() {
        if let e = s.ornek(dt, v[0], v[1], v[2], v[3], v[4], v[5]) { gelen.append("\(i) \(e.tur.rawValue) \(e.rekat)") }
    }
    esitMi(gelen, o.olaylar.map { $0.map(\.yazi).joined(separator: " ") }, o.ad)
}

func bul(_ ad: String) -> Fikstur.Ornek { f.ornekler.first { $0.ad == ad }! }
for ad in ["cep-3-2", "bilek-3-2"] {
    let k = bul(ad)
    let c = kos(satirlar(k)[...], RekatOturumu(bolumler: RekatOturumu.bolumler("aksam", sunnetler: true, seferi: false, cuma: false), yer: yer(k)))
    esitMi(c.map(\.titresim), [1, 2, 3, -1, 2, -1], "\(ad) titresim")
    esitMi(c.map(\.farzTamam), [false, false, false, true, false, false], "\(ad) farz")
    esitMi(c.last?.son, .tamam, "\(ad) son")
}
do {
    let k = bul("cep-fazla"), o = RekatOturumu(bolumler: [NamazBolumu(2, true)], yer: .cep)
    let c = kos(satirlar(k)[...], o)
    esitMi(c.map(\.titresim), [1, 2, -2], "fazla titresim")
    esitMi(c.contains { $0.farzTamam }, false, "fazla isaretlenmez")
    esitMi(o.bitir().son, .fazla, "fazla sorulur")
}
do {
    let v = satirlar(bul("cep-3-2")), o = RekatOturumu(bolumler: [NamazBolumu(3, true)], yer: .cep, yakinlikVar: true)
    o.yakinlik(true)
    _ = kos(v[..<(v.count / 4)], o)
    o.yakinlik(false)
    esitMi(kos(v[(v.count / 4)..<(v.count / 4 + 200)], o).map(\.son), [.yarim], "cepten cikti: yarim")
}
for ad in ["cep-tilavet", "bilek-tilavet"] {
    let k = bul(ad), v = satirlar(k), o = RekatOturumu(bolumler: [NamazBolumu(2, true)], yer: yer(k))
    _ = kos(v[...], o)
    let s = v.last!
    let c = (0..<120 * f.hz).compactMap { _ in o.ornek(dt, s[0], s[1], s[2], 0, 0, 0) }
    esitMi(c.map(\.farzTamam), [true], "\(ad) tesbihat")
    esitMi(c.map(\.son), [.tamam], "\(ad) tesbihat son")
}
func sira(_ v: String, _ s: Bool = true, _ sef: Bool = false, _ c: Bool = false) -> String {
    RekatOturumu.bolumler(v, sunnetler: s, seferi: sef, cuma: c).map { "\($0.rekat)\($0.farz ? "f" : "s")" }.joined(separator: " ")
}
esitMi([sira("imsak"), sira("ogle"), sira("ogle", true, false, true), sira("aksam"), sira("yatsi"), sira("ikindi", true, true), sira("aksam", true, true), sira("gunes")],
       ["2s 2f", "4s 4f 2s", "4s 2f 4s", "3f 2s", "4s 4f 2s 3s", "2f", "3f", ""], "kilinis sirasi")
let plan = RekatPlani.coz(#"{"cihaz":"telefon","oto":true,"sunnet":false,"yanilinca":false,"seferi":false,"cuma":true,"pencereler":[],"sifir":"٠","m":{"rekat":"{vakit} {n}"},"vakit":{"ogle":"Öğle"}}"#)!
esitMi(plan.metin("rekat", vakit: "ogle", n: 12), "Öğle ١٢", "yerel rakam")
esitMi(plan.sayimMetni(vakit: "ogle", rekat: 2, beklenen: 4, farz: true), "Öğle ٢", "yalniz farzda bolum adi yok")
let tam = RekatPlani.coz(#"{"sunnet":true,"yanilinca":false,"seferi":false,"cuma":true,"m":{"rekat":"{n}. rekât","farz":"Farz","sunnet":"Sünnet","vitir":"Vitir"},"vakit":{}}"#)!
esitMi([(4, true), (2, false), (3, false)].map { tam.sayimMetni(vakit: "yatsi", rekat: 1, beklenen: $0.0, farz: $0.1) },
       ["Farz: 1. rekât", "Sünnet: 1. rekât", "Vitir: 1. rekât"], "bolum adi")
esitMi(plan.bolumler(tarih: "2027-01-01", vakit: "ogle"), [NamazBolumu(2, true)], "cuma iki rekat")
esitMi(plan.bolumler(tarih: "2027-01-02", vakit: "ogle"), [NamazBolumu(4, true)], "cumartesi dort rekat")
print(hata == 0 ? "TAMAM (\(f.ornekler.count) kayit)" : "\(hata) HATA")
exit(hata == 0 ? 0 : 1)
