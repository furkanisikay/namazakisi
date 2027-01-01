import SwiftUI
import WatchKit

// SAHNENIN PARCALARI: gunun gokyuzu, kenar halkasi, orta yazi, dugme (Wear `ui/Sahne.kt` ikizi).
// Resimler `scripts/saat/sahne-uret.js` ile uretilir (`targets/saat/sahne`), isik ve fener duruma
// bagli oldugu icin ustune cizilir. Olculer 164×200 birimlik cizimden gelir (`Olcu`).
// Hareket yalniz olayla baslar; bosta hicbir sey kipirdamaz.

extension Color {
    init(hex: UInt32, _ alfa: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255, opacity: alfa)
    }
}

enum SahneRengi {
    static let eylem = Color(hex: 0x66BB6A)
    static let eylemUstu = Color(hex: 0x06210A)
    static let acil = Color(hex: 0xFF7A6B)
    static let cam = Color(hex: 0x121A2A, 0.82)
    static let alt = Color(hex: 0xE6EAF2)
    static let altin = Color(hex: 0xFFD257)
    static let gece = Color(hex: 0x060A14)

    /// Vaktin rengi (KAYIT kodu); koyu gokyuzu ustunde metin olarak da okunur.
    static func vakit(_ kod: String) -> Color {
        switch kod {
        case "imsak": return Color(hex: 0x9FA8FF)
        case "gunes": return Color(hex: 0xFFCC80)
        case "ogle": return Color(hex: 0xFFE07A)
        case "ikindi": return Color(hex: 0xFFB37A)
        case "aksam": return Color(hex: 0xFF9E9E)
        default: return Color(hex: 0xC3AEFF)
        }
    }
}

/// Ekranin tamami (guvenli alan dahil) ve cizim birimi.
enum Olcu {
    static let ekran = WKInterfaceDevice.current().screenBounds.size
    /// Ekran genisliginin yuzdesi
    static func en(_ yuzde: CGFloat) -> CGFloat { ekran.width * yuzde / 100 }
    static func boy(_ yuzde: CGFloat) -> CGFloat { ekran.height * yuzde / 100 }
    /// 164×200 birimlik cizimin bir birimi
    static let birim = max(ekran.width / 164, ekran.height / 200)
    static let yavaslama = Animation.timingCurve(0.23, 1, 0.32, 1, duration: 0.6)
}

/// Icerigi butun ekrana yayar; saat ve geri dugmesi sistemin yerinde kalir.
struct TamEkran<Icerik: View>: View {
    @ViewBuilder let icerik: () -> Icerik

    var body: some View {
        ZStack(alignment: .top) { icerik() }
            .frame(width: Olcu.ekran.width, height: Olcu.ekran.height, alignment: .top)
            .clipped()
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .ignoresSafeArea()
    }
}

struct SahneZemini: View {
    let gokyuzu: String
    /// Minare isiklari: "Kildim" aninda yanar
    var kandil = false
    var fener = false
    @Environment(\.accessibilityReduceMotion) private var hareketAzalt

    var body: some View {
        let b = Olcu.birim, w = Olcu.ekran.width
        ZStack {
            sahneResmi("sahne_\(gokyuzu).jpg")
                .resizable()
                .scaledToFill()
                .frame(width: w, height: Olcu.ekran.height)
                .clipped()
                .id(gokyuzu)
                .transition(.opacity)
            Canvas { c, _ in
                for x in [w / 2 - 38 * b, w / 2 + 38 * b] {
                    for y in [131.8 * b, 113.8 * b] { Self.isik(&c, CGPoint(x: x, y: y), b) }
                }
            }
            .opacity(kandil ? 1 : 0)
            if fener {
                sahneResmi("sahne_fener.png")
                    .resizable()
                    .frame(width: 56.4 * b, height: 69 * b)
                    .position(x: w / 2 + 30 * b, y: 156 * b)
            }
            // Yazinin arkasindaki koyuluk: gokyuzu ne kadar parlak olursa olsun yazi okunur.
            EllipticalGradient(
                stops: [
                    .init(color: Color(hex: 0x050916, 0.62), location: 0),
                    .init(color: Color(hex: 0x050916, 0.34), location: 0.6),
                    .init(color: Color(hex: 0x050916, 0), location: 1),
                ],
                center: UnitPoint(x: 0.5, y: 0.37), startRadiusFraction: 0, endRadiusFraction: 0.64
            )
        }
        .animation(hareketAzalt ? nil : Olcu.yavaslama, value: gokyuzu)
        .animation(hareketAzalt ? nil : Olcu.yavaslama, value: kandil)
        .accessibilityHidden(true)
    }

    private static func isik(_ c: inout GraphicsContext, _ m: CGPoint, _ b: CGFloat) {
        let r = 15 * b
        c.fill(
            Path(ellipseIn: CGRect(x: m.x - r, y: m.y - r, width: 2 * r, height: 2 * r)),
            with: .radialGradient(Gradient(colors: [Color(hex: 0xFFD77E, 0.95), Color(hex: 0xFFD77E, 0)]), center: m, startRadius: 0, endRadius: r)
        )
        for q in [CGFloat(-3), 0, 3] {
            c.fill(Path(ellipseIn: CGRect(x: m.x + (q - 0.7) * b, y: m.y - 2.2 * b, width: 1.4 * b, height: 1.4 * b)), with: .color(Color(hex: 0xFFF3C4)))
        }
    }
}

// MARK: - Gunun halkasi

/// Ekranin kenarindaki yol: alt ortadan (gece yarisi) baslar, saat yonunde doner. Sag ust
/// kosede kesilir: orada sistemin saati durur ve gizlenemez, halka ile gunes ustune binerdi.
struct HalkaYolu: Shape {
    /// Geri dugmesi olan ekranda sol ust kose de bos kalir.
    var solUstBos = false
    var pay: CGFloat = 0.0305

    func path(in r: CGRect) -> Path {
        let k = r.insetBy(dx: r.width * pay, dy: r.width * pay), q = r.width * 0.232
        var p = Path()
        p.move(to: CGPoint(x: k.midX, y: k.maxY))
        p.addArc(tangent1End: CGPoint(x: k.minX, y: k.maxY), tangent2End: CGPoint(x: k.minX, y: k.midY), radius: q)
        if solUstBos {
            p.addLine(to: CGPoint(x: k.minX, y: k.minY + q))
            p.move(to: CGPoint(x: k.minX + q, y: k.minY))
        } else {
            p.addArc(tangent1End: CGPoint(x: k.minX, y: k.minY), tangent2End: CGPoint(x: k.midX, y: k.minY), radius: q)
        }
        p.addLine(to: CGPoint(x: k.maxX - q, y: k.minY))
        p.move(to: CGPoint(x: k.maxX, y: k.minY + q))
        p.addArc(tangent1End: CGPoint(x: k.maxX, y: k.maxY), tangent2End: CGPoint(x: k.midX, y: k.maxY), radius: q)
        p.addLine(to: CGPoint(x: k.midX, y: k.maxY))
        return p
    }
}

private struct HalkaNoktasi: Shape {
    var kesir: Double
    let yaricap: CGFloat
    var animatableData: Double {
        get { kesir }
        set { kesir = newValue }
    }

    func path(in r: CGRect) -> Path {
        let yol = HalkaYolu().path(in: r)
        let m = yol.trimmedPath(from: 0, to: min(max(kesir, 0.0005), 1)).currentPoint ?? CGPoint(x: r.midX, y: r.maxY)
        return Path(ellipseIn: CGRect(x: m.x - yaricap, y: m.y - yaricap, width: 2 * yaricap, height: 2 * yaricap))
    }
}

/// Bes vaktin yayi, kilinan parlak; nokta su ani (ya da gezilen vakti) gosterir. Dekoratif:
/// durum yazida ve gun ekraninda okunur.
struct GunHalkasi: View {
    let dilimler: [SaatSahneDilimi]
    let nokta: Double
    var sonuk = false
    @Environment(\.accessibilityReduceMotion) private var hareketAzalt

    var body: some View {
        let kalinlik = Olcu.en(sonuk ? 0.85 : 3.2)
        ZStack {
            ForEach(dilimler, id: \.vakit) { d in
                ForEach(Array(d.yaylar.enumerated()), id: \.offset) { _, yay in
                    HalkaYolu()
                        .trim(from: yay.lowerBound, to: yay.upperBound)
                        .stroke(sonuk ? Color(hex: 0x8F959C) : SahneRengi.vakit(d.vakit), style: StrokeStyle(lineWidth: kalinlik, lineCap: .round))
                }
                .opacity(d.kilindi ? 1 : (sonuk ? 0.45 : 0.3))
            }
            if !sonuk {
                HalkaNoktasi(kesir: nokta, yaricap: Olcu.en(3.7)).fill(Color(hex: 0x0B1020))
            }
            HalkaNoktasi(kesir: nokta, yaricap: Olcu.en(sonuk ? 1.5 : 2.6)).fill(sonuk ? .white : Color(hex: 0xFFF3CF))
        }
        .animation(hareketAzalt ? nil : Olcu.yavaslama, value: nokta)
        .animation(hareketAzalt ? nil : Olcu.yavaslama, value: dilimler)
        .accessibilityHidden(true)
    }
}

// MARK: - Yazi

/// Ortadaki yazi: ekran okuyucuda tek dugumdur.
struct YaziBlogu<Icerik: View>: View {
    let aciklama: String
    var deger = ""
    var ust: CGFloat = 19
    var genislik: CGFloat = 84
    @ViewBuilder let icerik: () -> Icerik

    var body: some View {
        VStack(spacing: 0) { icerik() }
            .multilineTextAlignment(.center)
            .frame(width: Olcu.en(genislik))
            .padding(.top, Olcu.boy(ust))
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(aciklama)
            .accessibilityValue(deger)
    }
}

/// Sigmazsa kuculen, kesilmeyen satir. `boy` ekran genisliginin yuzdesidir.
struct SahneYazisi: View {
    let metin: String
    let boy: CGFloat
    var renk: Color = .white
    var agirlik: Font.Weight = .semibold
    var satir = 1

    var body: some View {
        Text(metin)
            .font(SaatYaziTipi.boy(Olcu.en(boy), agirlik: agirlik, tasarim: .rounded))
            .foregroundStyle(renk)
            .lineLimit(satir)
            .minimumScaleFactor(0.45)
            .shadow(color: .black.opacity(0.55), radius: 2.5) // yazi minare ve kubbenin onune gelir
    }
}

/// Birimli geri sayim: iri rakam, ince birim ("1 sa 9 dk", "9 dk 05 sn"). Saniye yalniz bir
/// saatin altinda ve ekran tam parlakken yazilir; sonuk ekranda dakikada bir tazelenir.
struct BirimliSure: View {
    let hedefMs: Int64
    var sonuk = false
    var renk: Color = .white
    var saniyeRengi: Color = .white
    let dil: String

    var body: some View {
        let saniyeli = !sonuk && hedefMs - SaatDeposu.simdiMs() < 3_600_000
        TimelineView(saniyeli ? .periodic(from: Date(), by: 1) : .periodic(from: Date(), by: 60)) { baglam in
            yazi(SaatSure.parcalar(kalanMs: hedefMs - SaatDeposu.simdiMs(baglam.date), saniyesiz: sonuk, dil: dil))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.4)
        }
    }

    private func yazi(_ parcalar: [SaatSureParcasi]) -> Text {
        let ara = SaatSureMetinleri.dil(dil)
        let iri = SaatYaziTipi.boy(Olcu.en(sonuk ? 19 : 21), agirlik: sonuk ? .medium : .semibold, tasarim: .rounded)
        let ince = SaatYaziTipi.boy(Olcu.en(9), agirlik: .medium, tasarim: .rounded)
        var t = Text(verbatim: "")
        for (i, p) in parcalar.enumerated() {
            // Bosluksuz dilde (Cince) sayi ile birim ve parcalar arasina bosluk girmez.
            let on = Text(verbatim: i > 0 ? ara.parcaAyirici : "").font(ince)
            let sayi = Text(verbatim: p.sayi).font(iri).foregroundColor(i == 0 ? renk : saniyeRengi)
            let birim = Text(verbatim: (ara.birimAyirici.isEmpty ? "" : "\u{2009}") + p.birim).font(ince).foregroundColor(renk)
            t = t + on + sayi + birim
        }
        return t
    }
}

// MARK: - Dugme

struct SahneDugmesi: View {
    enum Tur { case ana, cam }
    let simge: String
    var etiket: String?
    /// Simgenin altina kucuk yazan etiket (kisayol)
    var altEtiket: String?
    var tur: Tur = .cam
    let aciklama: String
    let islem: () -> Void

    var body: some View {
        Button(action: islem) {
            Group {
                if let altEtiket {
                    VStack(spacing: Olcu.en(1.5)) {
                        Image(systemName: simge).font(.system(size: Olcu.en(9.5), weight: .semibold))
                        Text(altEtiket).font(SaatYaziTipi.boy(Olcu.en(6.2), agirlik: .semibold)).lineLimit(1).minimumScaleFactor(0.5)
                    }
                    .padding(.horizontal, Olcu.en(2))
                    .frame(width: Olcu.en(29), height: Olcu.en(25))
                    .background(tur.zemin, in: RoundedRectangle(cornerRadius: Olcu.en(9), style: .continuous))
                } else if let etiket {
                    HStack(spacing: Olcu.en(2)) {
                        Image(systemName: simge).font(.system(size: Olcu.en(8.5), weight: .bold))
                        Text(etiket).font(SaatYaziTipi.boy(Olcu.en(9.8), agirlik: .semibold, tasarim: .rounded)).lineLimit(1).minimumScaleFactor(0.5)
                    }
                    .padding(.horizontal, Olcu.en(4))
                    .frame(maxWidth: .infinity)
                    .frame(height: Olcu.en(22))
                    .background(tur.zemin, in: Capsule())
                } else {
                    Image(systemName: simge).font(.system(size: Olcu.en(9), weight: .semibold))
                        .frame(width: Olcu.en(22), height: Olcu.en(22))
                        .background(tur.zemin, in: Circle())
                }
            }
            .foregroundStyle(tur == .ana ? SahneRengi.eylemUstu : .white)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(BasmaBicimi())
        .parmakKisayolu(tur == .ana)
        .accessibilityLabel(aciklama)
    }
}

private extension SahneDugmesi.Tur {
    var zemin: Color { self == .ana ? SahneRengi.eylem : SahneRengi.cam }
}

private struct BasmaBicimi: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

/// Ekranin altindaki dugme sirasi.
struct AltSira<Icerik: View>: View {
    @ViewBuilder let icerik: () -> Icerik

    var body: some View {
        HStack(spacing: Olcu.en(2.5)) { icerik() }
            .padding(.horizontal, Olcu.en(8))
            .padding(.bottom, Olcu.boy(6.5))
            .frame(maxHeight: .infinity, alignment: .bottom)
    }
}
