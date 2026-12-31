import SwiftUI
import WatchKit

// TESBIHAT SAYACI (issue #285, Wear #293 ikizi). Saatte BAGIMSIZDIR: telefona, yuke ve
// yedege girmez. Durum tek tamsayidir (`Tesbihat.Durum`); her dokunusta saatin deposuna
// yazilir, 90 dk'dan eski oturum acilista sifirdan baslar.
//
// Kenarda otuz uc taneli tesbih: cekilen tane yanar. Ekranin tamami dokunma hedefidir.
// Taç `TacBiriktirici`'den gecer (ayni yonde esik, olay basina en cok bir adim, iki adim
// arasi >= 120 ms). YON ANLAMLIDIR: pozitif donus sayar, ters donus son sayimi geri alir.
struct TesbihatEkrani: View {
    @State private var durum = Tesbihat.Durum()
    @State private var tac: Double = 0
    @State private var biriktirici = TacBiriktirici(esik: 1.0)
    @Environment(\.isLuminanceReduced) private var sistemSonuk
    /// Cizim anindaki dil. Zikir adlari ve tehlil o dilin Musluman toplulugunun yaygin
    /// okunusuyla (ceviri degil; `Tesbihat.Faz.ad(dil:)`, bilinmeyen dil Turkce).
    private var dil: String { SaatDili.kod }
    private var m: SaatMetinleri { SaatMetinleri.dil(dil) }

    var body: some View {
        TamEkran {
            RadialGradient(colors: [Color(hex: 0x3A2413), Color(hex: 0x120A06)], center: .center, startRadius: 0, endRadius: Olcu.boy(60))
            TesbihDizisi(cekilen: cekilen)
            Color.clear
                .contentShape(Rectangle())
                .onTapGesture { say() }
                .accessibilityHidden(true)
            if durum.tamamMi { tamam } else { sayim }
        }
        .opacity(sistemSonuk || SaatSimulatorTohumu.sonuk ? 0.5 : 1)
        .focusable()
        .digitalCrownRotation(
            $tac, from: -1_000_000, through: 1_000_000, by: 1, sensitivity: .low, isContinuous: true, isHapticFeedbackEnabled: false
        )
        .onChange(of: tac) { eski, yeni in
            switch biriktirici.olay(yeni - eski, zamanMs: SaatDeposu.simdiMs()) {
            case .say: say()
            case .geriAl: geriAl()
            case .yok: break
            }
        }
        .onAppear {
            durum = SaatDeposu.varsayilan.tesbihatOku(simdiMs: SaatDeposu.simdiMs())
        }
    }

    /// Dizide yanan tane: tur bitince dolu kalir (33), sonraki zikirde yeniden baslar.
    private var cekilen: Int {
        durum.tamamMi || durum.faz == .tehlil ? Tesbihat.fazHedefi : durum.fazSayisi
    }

    @ViewBuilder
    private var sayim: some View {
        let tehlil = durum.faz == .tehlil
        VStack(spacing: 0) {
            SahneYazisi(metin: durum.faz.ad(dil: dil), boy: 8.6, renk: Color(hex: 0xFFE2B8))
                .frame(width: Olcu.en(50))
            if tehlil {
                SahneYazisi(metin: Tesbihat.tehlilMetni(dil: dil), boy: 6.4, agirlik: .medium, satir: 5)
                SahneYazisi(metin: "\(durum.toplam) / \(Tesbihat.toplamHedef)", boy: 7, renk: SahneRengi.alt, agirlik: .medium).monospacedDigit()
            } else {
                SahneYazisi(metin: "\(durum.fazSayisi)", boy: 32).monospacedDigit().padding(.vertical, -Olcu.en(5))
                SahneYazisi(metin: "/ \(durum.faz.hedef)", boy: 7, renk: SahneRengi.alt, agirlik: .medium).monospacedDigit()
            }
        }
        .multilineTextAlignment(.center)
        .frame(width: Olcu.en(58))
        .padding(.top, Olcu.boy(27))
        .allowsHitTesting(false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Tesbihat.kisaMetin(durum, dil: dil))
        .accessibilityHint(m.saymaIpucu)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { say() }
        if durum.toplam > 0 {
            SahneDugmesi(simge: "arrow.uturn.backward", aciklama: m.sonSayimiGeriAlin) { geriAl() }
                .scaleEffect(0.8)
                .padding(.bottom, Olcu.boy(16))
                .frame(maxHeight: .infinity, alignment: .bottom)
        }
    }

    @ViewBuilder
    private var tamam: some View {
        VStack(spacing: Olcu.boy(2)) {
            Image(systemName: "checkmark")
                .font(.system(size: Olcu.en(15), weight: .bold))
                .foregroundStyle(SahneRengi.eylem)
            SahneYazisi(metin: Samimiyet.kabulDuasi(dil), boy: 10, satir: 2)
        }
        .multilineTextAlignment(.center)
        .frame(width: Olcu.en(60))
        .padding(.top, Olcu.boy(29))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(Samimiyet.kabulDuasi(dil)), \(Tesbihat.toplamHedef)/\(Tesbihat.toplamHedef)")
        SahneDugmesi(simge: "arrow.counterclockwise", etiket: m.yenidenBaslayin, aciklama: m.yenidenBaslayin) { kaydet(Tesbihat.Durum()) }
            .frame(width: Olcu.en(60))
            .padding(.bottom, Olcu.boy(15))
            .frame(maxHeight: .infinity, alignment: .bottom)
    }

    private func say() {
        let sonuc = Tesbihat.say(durum)
        guard sonuc.olay != .yok else { return }
        kaydet(sonuc.durum)
        hisset(sonuc.olay)
    }

    private func geriAl() {
        let sonuc = Tesbihat.geriAl(durum)
        guard sonuc.olay != .yok else { return }
        kaydet(sonuc.durum)
        hisset(sonuc.olay)
    }

    private func kaydet(_ yeni: Tesbihat.Durum) {
        durum = yeni
        SaatDeposu.varsayilan.tesbihatYaz(yeni, simdiMs: SaatDeposu.simdiMs())
    }

    private func hisset(_ olay: Tesbihat.Olay) {
        let cihaz = WKInterfaceDevice.current()
        switch olay {
        case .tik: cihaz.play(.click)
        case .fazTamam: cihaz.play(.success)
        case .bitti: cihaz.play(.notification)
        case .geriAlindi: cihaz.play(.directionDown)
        case .yok: break
        }
    }
}

/// Otuz uc tane, ip, imame ve puskul. Birim: ekran yuksekliginin 200'de biri. Dekoratif.
private struct TesbihDizisi: View {
    let cekilen: Int

    /// Tanelerin dizildigi yuvarlatilmis dikdortgen; alt ortadan sola baslar.
    private static let ip: Path = {
        let k = CGRect(x: 20, y: 46, width: 124, height: 134), q: CGFloat = 30
        var p = Path()
        p.move(to: CGPoint(x: k.midX, y: k.maxY))
        p.addArc(tangent1End: CGPoint(x: k.minX, y: k.maxY), tangent2End: CGPoint(x: k.minX, y: k.midY), radius: q)
        p.addArc(tangent1End: CGPoint(x: k.minX, y: k.minY), tangent2End: CGPoint(x: k.midX, y: k.minY), radius: q)
        p.addArc(tangent1End: CGPoint(x: k.maxX, y: k.minY), tangent2End: CGPoint(x: k.maxX, y: k.midY), radius: q)
        p.addArc(tangent1End: CGPoint(x: k.maxX, y: k.maxY), tangent2End: CGPoint(x: k.midX, y: k.maxY), radius: q)
        p.addLine(to: CGPoint(x: k.midX, y: k.maxY))
        return p
    }()

    private static let taneler: [CGPoint] = {
        let n = Tesbihat.fazHedefi
        return (0 ..< n).map { i in
            let u = (Double(i) + 1.4) / (Double(n) + 1.8)
            return ip.trimmedPath(from: 0, to: CGFloat(u)).currentPoint ?? .zero
        }
    }()

    var body: some View {
        Canvas { c, boyut in
            let b = boyut.height / 200
            c.translateBy(x: boyut.width / 2 - 82 * b, y: 0)
            c.scaleBy(x: b, y: b)
            c.stroke(Self.ip, with: .color(Color(hex: 0x7A5A35)), lineWidth: 1)
            for (i, t) in Self.taneler.enumerated() {
                let dolu = i < cekilen
                if i == cekilen - 1 {
                    c.fill(Self.daire(t, 15), with: .radialGradient(
                        Gradient(colors: [Color(hex: 0xFFCF7A, 0.8), Color(hex: 0xFFCF7A, 0)]), center: t, startRadius: 0, endRadius: 15
                    ))
                }
                let renkler = dolu ? [Color(hex: 0xFFE2A8), Color(hex: 0xE79A3C), Color(hex: 0x8A4A12)] : [Color(hex: 0x7A5A3C), Color(hex: 0x3A2716)]
                c.fill(Self.daire(t, 5.4), with: .radialGradient(
                    Gradient(colors: renkler), center: CGPoint(x: t.x - 1.5, y: t.y - 1.8), startRadius: 0, endRadius: 7
                ))
                c.fill(Self.daire(CGPoint(x: t.x - 1.8, y: t.y - 2), 1.3), with: .color(.white.opacity(dolu ? 0.8 : 0.2)))
            }
            Self.imame(&c)
        }
        .accessibilityHidden(true)
    }

    private static func daire(_ m: CGPoint, _ r: CGFloat) -> Path {
        Path(ellipseIn: CGRect(x: m.x - r, y: m.y - r, width: 2 * r, height: 2 * r))
    }

    private static func imame(_ c: inout GraphicsContext) {
        let x: CGFloat = 82, y: CGFloat = 180
        var puskul = Path()
        for (dx, boy) in [(CGFloat(-2), CGFloat(13)), (0, 15), (2, 13)] {
            puskul.move(to: CGPoint(x: x + dx, y: y + 5))
            puskul.addLine(to: CGPoint(x: x + dx, y: y + boy))
        }
        c.stroke(puskul, with: .color(Color(hex: 0xC23B3B)), lineWidth: 1.3)
        var govde = Path()
        govde.addLines([CGPoint(x: x - 4, y: y - 9), CGPoint(x: x + 4, y: y - 9), CGPoint(x: x + 3, y: y + 5), CGPoint(x: x - 3, y: y + 5)])
        govde.closeSubpath()
        c.fill(govde, with: .color(Color(hex: 0xE8B94A)))
        c.fill(daire(CGPoint(x: x, y: y - 10), 4.4), with: .color(Color(hex: 0xC98A2C)))
    }
}
