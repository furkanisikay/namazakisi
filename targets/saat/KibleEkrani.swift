import CoreLocation
import SwiftUI
import WatchKit

// KIBLE (Apple Watch, #285 cilasi; Wear W2 ikizi). Aci telefonun yaklasik konumundan
// (`SaatYuku.konum`, ~11 km) SAF `Kible.aci` ile hesaplanir; yon CoreLocation pusulasindan.
//
// Pusula: `CLLocationManager.startUpdatingHeading()` (watchOS 2+, `headingAvailable` olan
// saatlerde — Series 5 ve sonrasi). Konum IZNI ISTENMEZ: saat konumu telefondan bilir.
// `trueHeading` gecerliyse (konum servisi acik) gercek kuzey kullanilir, degilse manyetik
// kuzeye telefonun konumundan hesaplanan sapma eklenir (`ManyetikSapma`; Turkiye'de ~6°).
// Pusulanin izin isteyip istemedigi ve dogrulugu cihazda DOGRULANMADI.
//
// Hareket: ok yalniz SENSOR OLAYIYLA doner (en kisa yay, asmasiz yay animasyonu); ekran
// gorunmezken pusula durur. Hizaya giriste TEK titresim (histerezis: giris 5°, cikis 8°).
//
// Cizim (Wear `ui/KibleEkrani.kt` ikizi): ortadaki seccade altin bir okun govdesidir ve Kabe'yi
// gosterir. Tepedeki mihrap baktiginiz yondur; aradaki sari yol ne kadar ve hangi yone
// doneceginizi gosterir. Kabe mihraba gelince ekran bir kez yesile doner. Pusula guvenilmezken
// ok yerine genis alan cizilir ve yesil YANMAZ (kesin olmayan yon kesin gosterilmez).
final class SaatPusulasi: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published private(set) var yon: Double?
    @Published private(set) var dogrulukDusuk = false
    let destekleniyor: Bool
    /// Manyetik kuzeyden gercek kuzeye (derece); konum gelince ekran yazar.
    var manyetikSapma = 0.0

    private let yonetici = CLLocationManager()

    override init() {
        destekleniyor = CLLocationManager.headingAvailable() || SaatSimulatorTohumu.kibleYonu != nil
        super.init()
        yonetici.delegate = self
        yonetici.headingFilter = 2
    }

    func baslat() {
        if let sabit = SaatSimulatorTohumu.kibleYonu {
            // Gorunum guncellemesi icinde yayin yapma: bir sonraki turda yaz.
            DispatchQueue.main.async { self.yon = sabit }
            return
        }
        guard CLLocationManager.headingAvailable() else { return }
        yonetici.startUpdatingHeading()
    }

    func durdur() {
        yonetici.stopUpdatingHeading()
    }

    func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        let deger = newHeading.trueHeading >= 0
            ? newHeading.trueHeading
            : Kible.dereceSar(newHeading.magneticHeading + manyetikSapma)
        DispatchQueue.main.async {
            self.dogrulukDusuk = newHeading.headingAccuracy < 0 || newHeading.headingAccuracy > 25
            self.yon = deger
        }
    }
}

struct KibleEkrani: View {
    let konum: SaatKonum?
    @StateObject private var pusula = SaatPusulasi()
    @State private var cizimAcisi: Double = 0
    @State private var hizali = false
    /// "8 cizin" anlatimi: uc tur atar, sonra durur (0 → 3).
    @State private var sekiz: Double = 0
    @Environment(\.accessibilityReduceMotion) private var hareketAzalt
    @Environment(\.isLuminanceReduced) private var sistemSonuk

    /// Cizim anindaki dil (telefondan gelir).
    private var dil: String { SaatDili.kod }
    private var m: SaatMetinleri { SaatMetinleri.dil(dil) }

    private var kibleAcisi: Double? {
        konum.map { Kible.aci(enlem: $0.lat, boylam: $0.lng) }
    }

    var body: some View {
        TamEkran {
            SahneRengi.gece
            if let kibleAcisi, let konum {
                if pusula.destekleniyor {
                    pusulaGorunumu(kibleAcisi, konum)
                } else {
                    let derece = String(Int(kibleAcisi.rounded()))
                    engel(m.kuzeyeCevirin, alt: "\(derece)°", aciklama: m.bicim(m.kuzeydenErisim, ["derece": derece]), igne: false)
                }
            } else {
                engel(m.kibleKonumYok, alt: nil, aciklama: m.kibleKonumYok, igne: true)
            }
        }
        .opacity(sistemSonuk || SaatSimulatorTohumu.sonuk ? 0.5 : 1)
        .onAppear {
            NSLog("[NamazSaat] Kible acildi (konum: %@, pusula: %@)", konum == nil ? "yok" : "var", pusula.destekleniyor ? "var" : "yok")
            sapmayiYaz()
            pusula.baslat()
        }
        .onChange(of: konum) { _, _ in sapmayiYaz() }
        .onDisappear { pusula.durdur() }
        .onChange(of: pusula.dogrulukDusuk) { _, dusuk in
            sekiz = 0
            guard dusuk else { return }
            hizali = false
            if !hareketAzalt { withAnimation(.linear(duration: 6)) { sekiz = 3 } }
        }
        .onChange(of: pusula.yon) { _, yeni in
            guard let yeni, let kibleAcisi else { return }
            let hedef = Kible.hedefAcisi(kibleAcisi: kibleAcisi, yon: yeni)
            let yeniCizim = Kible.enKisaYol(onceki: cizimAcisi, yeni: hedef)
            withAnimation(hareketAzalt ? nil : .spring(response: 0.35, dampingFraction: 1)) { cizimAcisi = yeniCizim }
            guard !pusula.dogrulukDusuk else { return }
            let h = Kible.hiza(oncekiHizali: hizali, hedef: hedef)
            if h.titret { WKInterfaceDevice.current().play(.success) }
            if h.hizali != hizali {
                withAnimation(hareketAzalt ? nil : Animation.timingCurve(0.23, 1, 0.32, 1, duration: 0.3)) { hizali = h.hizali }
            }
        }
    }

    private func sapmayiYaz() {
        guard let konum else { return }
        pusula.manyetikSapma = ManyetikSapma.derece(enlem: konum.lat, boylam: konum.lng, tarih: Date())
    }

    // MARK: Pusula

    @ViewBuilder
    private func pusulaGorunumu(_ kibleAcisi: Double, _ konum: SaatKonum) -> some View {
        let hal: KibleCizimi.Hal = pusula.yon == nil ? .bekliyor : (pusula.dogrulukDusuk ? .genis : .kesin)
        KibleCizimi(hal: hal, aci: cizimAcisi, hiza: hizali ? 1 : 0, sekiz: sekiz)
            .accessibilityHidden(true)
        if let yon = pusula.yon {
            let hedef = Kible.hedefAcisi(kibleAcisi: kibleAcisi, yon: yon)
            let erisim = Kible.erisimMetni(hedef, hizali: hizali, dil: dil)
            switch hal {
            case .genis:
                YaziBlogu(aciklama: "\(m.sekizCizin). \(erisim)", ust: 75, genislik: 88) {
                    SahneYazisi(metin: m.sekizCizin, boy: 10.5, satir: 2)
                }
            case _ where hizali:
                YaziBlogu(aciklama: erisim, ust: 76, genislik: 84) {
                    SahneYazisi(metin: erisim, boy: 11.5)
                    SahneYazisi(metin: Kible.mesafeMetni(Kible.mesafeKm(enlem: konum.lat, boylam: konum.lng), dil: dil), boy: 7.6, agirlik: .medium)
                }
            default:
                YaziBlogu(aciklama: erisim, ust: 84, genislik: 80) {
                    SahneYazisi(metin: Kible.donusMetni(hedef, dil: dil), boy: 13.5).monospacedDigit()
                }
            }
        } else {
            YaziBlogu(aciklama: m.pusulaHazirlaniyor, ust: 84, genislik: 80) { SahneYazisi(metin: m.pusulaHazirlaniyor, boy: 9) }
        }
    }

    // MARK: Yon gosterilemiyor

    @ViewBuilder
    private func engel(_ metin: String, alt: String?, aciklama: String, igne: Bool) -> some View {
        if igne {
            Image(systemName: "mappin.circle.fill")
                .font(.system(size: Olcu.en(27)))
                .foregroundStyle(SahneRengi.altin)
                .padding(.top, Olcu.boy(20))
                .accessibilityHidden(true)
        } else {
            sahneResmi("sahne_seccade.png")
                .resizable()
                .scaledToFit()
                .frame(height: Olcu.boy(27))
                .rotationEffect(.degrees(-16))
                .padding(.top, Olcu.boy(18))
                .accessibilityHidden(true)
        }
        YaziBlogu(aciklama: aciklama, ust: 48) {
            SahneYazisi(metin: metin, boy: 9, satir: 4)
            if let alt { SahneYazisi(metin: alt, boy: 13.5, renk: SahneRengi.altin).monospacedDigit() }
        }
    }
}

// MARK: - Cizim

/// Birim: ekran yuksekliginin 200'de biri; baslangic noktasi seccadenin ortasi. `aci` sarilmamistir.
private struct KibleCizimi: View, Animatable {
    enum Hal { case bekliyor, kesin, genis }

    let hal: Hal
    var aci: Double
    var hiza: Double
    var sekiz: Double

    var animatableData: AnimatablePair<Double, AnimatablePair<Double, Double>> {
        get { AnimatablePair(aci, AnimatablePair(hiza, sekiz)) }
        set {
            aci = newValue.first
            hiza = newValue.second.first
            sekiz = newValue.second.second
        }
    }

    private static let R: CGFloat = 52, kr: CGFloat = 14, kw: CGFloat = 11
    private static let krem = Color(hex: 0xFFF3D2), koyu = Color(hex: 0x3A2600)

    var body: some View {
        Canvas { c, boyut in
            let b = boyut.height / 200
            let h = hal == .kesin ? hiza : 0
            if h > 0 {
                var y = c
                y.opacity = h
                y.fill(Path(CGRect(origin: .zero, size: boyut)), with: .radialGradient(
                    Gradient(colors: [Color(hex: 0x2F9A5B), Color(hex: 0x0B4A28)]),
                    center: CGPoint(x: boyut.width / 2, y: boyut.height / 2), startRadius: 0, endRadius: boyut.height * 0.6
                ))
                y.stroke(
                    HalkaYolu(solUstBos: true, pay: 0.026).path(in: CGRect(origin: .zero, size: boyut)),
                    with: .color(Color(hex: 0xB9F7CB)), style: StrokeStyle(lineWidth: 7 * b, lineCap: .round)
                )
            }
            c.translateBy(x: boyut.width / 2, y: (hal == .genis ? 84 : 98) * b)
            c.scaleBy(x: b, y: b)
            let z = Self.isaretli(aci)
            switch hal {
            case .bekliyor:
                Self.yuva(c, 1)
                Self.seccade(c, olcek: 0.2, y: 5, alfa: 0.9)
            case .genis:
                Self.yuva(c, 1)
                Self.genisAlan(c, z)
                Self.kabe(c, z, hale: 0)
                Self.sekizCiz(c, sekiz.truncatingRemainder(dividingBy: 1))
            case .kesin:
                if h < 1 {
                    Self.yuva(c, 1 - h)
                    Self.yol(c, z, 1 - h)
                }
                var d = c
                d.rotate(by: .degrees(z * (1 - h)))
                if h < 1 { Self.ok(d, 1 - h) }
                Self.seccade(d, olcek: 0.225 + 0.215 * h, y: 10.5 + 5.5 * h, alfa: 1)
                Self.kabe(c, z * (1 - h), hale: h)
            }
        }
    }

    /// Sarilmamis aci → en kisa yol: + sag, − sol.
    private static func isaretli(_ aci: Double) -> Double {
        let d = Kible.dereceSar(aci)
        return d > 180 ? d - 360 : d
    }

    private static func daire(_ m: CGPoint, _ r: CGFloat) -> Path {
        Path(ellipseIn: CGRect(x: m.x - r, y: m.y - r, width: 2 * r, height: 2 * r))
    }

    /// Halka izi ve tepedeki mihrap: baktiginiz yer, Kabe'nin oturacagi yuva.
    private static func yuva(_ baglam: GraphicsContext, _ alfa: Double) {
        var c = baglam
        c.opacity = alfa
        c.stroke(daire(.zero, R), with: .color(.white.opacity(0.14)), lineWidth: 3)
        c.fill(daire(CGPoint(x: 0, y: 1 - R), kw + 5), with: .color(SahneRengi.gece))
        c.fill(kemer(-R + kw, kw, kw * 2.1), with: .color(.white))
        c.fill(kemer(-R + kw + 0.5, kw - 3.4, kw * 1.62), with: .color(SahneRengi.gece))
        c.stroke(kemer(-R + kw + 0.5, kw - 6.6, kw * 1.16), with: .color(.white), lineWidth: 1.4)
        var uc = Path()
        uc.addLines([CGPoint(x: -6, y: -R - kw - 8.5), CGPoint(x: 6, y: -R - kw - 8.5), CGPoint(x: 0, y: -R - kw - 2)])
        uc.closeSubpath()
        c.fill(uc, with: .color(.white))
    }

    /// Sivri kemer (mihrap): alt orta (0, y), yari en w, boy h.
    private static func kemer(_ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> Path {
        let t = y - h
        let u = t + w * 1.15
        var p = Path()
        p.move(to: CGPoint(x: -w, y: y))
        p.addLine(to: CGPoint(x: -w, y: u))
        p.addCurve(to: CGPoint(x: 0, y: t), control1: CGPoint(x: -w, y: u - w * 0.62), control2: CGPoint(x: -w * 0.42, y: u - w * 0.92))
        p.addCurve(to: CGPoint(x: w, y: u), control1: CGPoint(x: w * 0.42, y: u - w * 0.92), control2: CGPoint(x: w, y: u - w * 0.62))
        p.addLine(to: CGPoint(x: w, y: y))
        p.closeSubpath()
        return p
    }

    /// Mihraptan Kabe'ye en kisa yol: kalin sari yay, ustunde donus yonunu gosteren ok baslari.
    private static func yol(_ baglam: GraphicsContext, _ z: Double, _ alfa: Double) {
        let son = abs(z) - 18
        guard son > 19 else { return }
        let yon: Double = z >= 0 ? 1 : -1
        var c = baglam
        c.opacity = alfa
        // Yay noktalardan kurulur: `addArc`'in ters cevrilmis yon kurali burada yaniltici.
        var yay = Path()
        for (i, q) in stride(from: 16.0, through: son, by: 1).enumerated() {
            let r = q * yon * Double.pi / 180
            let n = CGPoint(x: Double(R) * sin(r), y: -Double(R) * cos(r))
            if i == 0 { yay.move(to: n) } else { yay.addLine(to: n) }
        }
        c.stroke(yay, with: .color(SahneRengi.altin), style: StrokeStyle(lineWidth: 9.5, lineCap: .round, lineJoin: .round))
        for q in stride(from: 21.0, to: son - 1, by: 15) {
            var d = c
            d.rotate(by: .degrees(yon * q))
            d.translateBy(x: 0, y: -R)
            d.scaleBy(x: CGFloat(yon), y: 1)
            var bas = Path()
            bas.move(to: CGPoint(x: -2, y: -3))
            bas.addLine(to: CGPoint(x: 1.5, y: 0))
            bas.addLine(to: CGPoint(x: -2, y: 3))
            d.stroke(bas, with: .color(koyu), style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round))
        }
    }

    private static func ok(_ baglam: GraphicsContext, _ alfa: Double) {
        var c = baglam
        c.opacity = alfa
        var p = Path()
        p.addLines([
            CGPoint(x: -16.5, y: 31.4), CGPoint(x: -16.5, y: -10.5), CGPoint(x: -28, y: -10.5), CGPoint(x: 0, y: -33.5),
            CGPoint(x: 28, y: -10.5), CGPoint(x: 16.5, y: -10.5), CGPoint(x: 16.5, y: 31.4),
        ])
        p.closeSubpath()
        c.fill(p, with: .color(SahneRengi.altin))
        c.stroke(p, with: .color(SahneRengi.altin), style: StrokeStyle(lineWidth: 3, lineJoin: .round))
    }

    private static func seccade(_ baglam: GraphicsContext, olcek: Double, y: Double, alfa: Double) {
        var c = baglam
        c.opacity = alfa
        let en = 116 * olcek, boy = 176 * olcek
        c.draw(sahneResmi("sahne_seccade.png"), in: CGRect(x: -en / 2, y: y - boy / 2, width: en, height: boy))
    }

    private static func kabe(_ c: GraphicsContext, _ z: Double, hale: Double) {
        let a = z * Double.pi / 180
        let m = CGPoint(x: Double(R) * sin(a), y: -Double(R) * cos(a))
        if hale > 0 {
            let isik = Color(hex: 0xFFF2B8)
            c.fill(daire(m, 46), with: .radialGradient(
                Gradient(stops: [
                    .init(color: isik.opacity(0.9 * hale), location: 0),
                    .init(color: isik.opacity(0.315 * hale), location: 0.45),
                    .init(color: isik.opacity(0), location: 1),
                ]), center: m, startRadius: 0, endRadius: 46
            ))
        }
        c.fill(daire(m, kr + 2.5), with: .color(SahneRengi.gece.opacity(1 - hale)))
        c.fill(daire(m, kr), with: .color(krem))
        c.draw(sahneResmi("sahne_kabe.png"), in: CGRect(x: m.x - 12.6, y: m.y - 10.4, width: 25.2, height: 22.2))
    }

    /// Pusula guvenilmezken kible tek cizgi degil genis bir alandir.
    private static func genisAlan(_ c: GraphicsContext, _ z: Double) {
        let r = Double(R) + 7
        var p = Path()
        p.move(to: .zero)
        for q in stride(from: z - 32, through: z + 32, by: 2) {
            let a = q * Double.pi / 180
            p.addLine(to: CGPoint(x: r * sin(a), y: -r * cos(a)))
        }
        p.closeSubpath()
        let altin = SahneRengi.altin
        c.fill(p, with: .radialGradient(
            Gradient(stops: [
                .init(color: altin.opacity(0.1), location: 0), .init(color: altin.opacity(0.35), location: 0.45), .init(color: altin.opacity(0.95), location: 1),
            ]), center: .zero, startRadius: 0, endRadius: CGFloat(r)
        ))
    }

    /// Havada cizilecek 8 ve ustunde ilerleyen kucuk saat.
    private static func sekizCiz(_ baglam: GraphicsContext, _ oran: Double) {
        var c = baglam
        c.scaleBy(x: 0.8, y: 0.8)
        c.fill(daire(.zero, 34), with: .color(SahneRengi.gece.opacity(0.9)))
        var p = Path()
        p.move(to: .zero)
        p.addCurve(to: CGPoint(x: -26, y: 0), control1: CGPoint(x: -7, y: -13), control2: CGPoint(x: -26, y: -13))
        p.addCurve(to: .zero, control1: CGPoint(x: -26, y: 13), control2: CGPoint(x: -7, y: 13))
        p.addCurve(to: CGPoint(x: 26, y: 0), control1: CGPoint(x: 7, y: -13), control2: CGPoint(x: 26, y: -13))
        p.addCurve(to: .zero, control1: CGPoint(x: 26, y: 13), control2: CGPoint(x: 7, y: 13))
        c.stroke(p, with: .color(.white.opacity(0.45)), lineWidth: 3)
        let n = oran > 0 ? (p.trimmedPath(from: 0, to: CGFloat(oran)).currentPoint ?? .zero) : .zero
        c.fill(Path(roundedRect: CGRect(x: n.x - 7, y: n.y - 8, width: 14, height: 16), cornerRadius: 4.5), with: .color(.white))
        c.fill(Path(roundedRect: CGRect(x: n.x - 4.5, y: n.y - 5.5, width: 9, height: 11), cornerRadius: 2.5), with: .color(SahneRengi.gece))
    }
}
