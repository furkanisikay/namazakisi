// Acilmis bildirimin karti: Android'deki resimli kartin (`kart_genis.xml`) iPhone karsiligi.
// Yalniz bildirimin STANDART alanlarini okur (baslik, alt baslik, govde) ve ekin adini
// ("ikindi@62": sahne ve vaktin gecen yuzdesi, `iosBildirimGorunusu.ts` yazar). "Kildim" burada
// CIZILMEZ, sistemin dugmesi kalir: Apple Watch ve bagli cihazlar yalniz onu gorur.
import SwiftUI
import UIKit
import UserNotifications
import UserNotificationsUI

struct KartIcerigi {
    let ust: String
    let buyuk: String
    let cumle: String
    let kunye: String
    let sahne: String
    let ilerleme: Double?

    init(_ icerik: UNNotificationContent) {
        ust = icerik.subtitle
        buyuk = icerik.title
        // Kunye (kaynak, ek aciklama) her zaman ayri satirdadir.
        let satirlar = icerik.body.components(separatedBy: "\n").filter { !$0.isEmpty }
        cumle = satirlar.count > 1 ? satirlar.dropLast().joined(separator: "\n") : icerik.body
        kunye = satirlar.count > 1 ? satirlar.last ?? "" : ""
        let ad = (icerik.attachments.first?.identifier ?? "").split(separator: "@")
        sahne = ad.first.map(String.init) ?? "yesil"
        ilerleme = ad.count > 1 ? Double(ad[1]).map { min(1, max(0, $0 / 100)) } : nil
    }

    /// Yon uygulamanin dilinden gelir, telefonun dilinden degil: cumlenin ilk harfine
    /// bakilir (buyuk satir sehir adi gibi baska alfabeyle yazilmis olabilir).
    var sagdanSola: Bool {
        guard let harf = (cumle + ust + buyuk).unicodeScalars.first(where: { $0.properties.isAlphabetic }) else { return false }
        return (0x0590...0x08FF).contains(harf.value) || (0xFB1D...0xFEFC).contains(harf.value)
    }

    /// Android `kart_zemin_*` ile ayni.
    var gokyuzu: [Color] {
        let gokler: [String: [UInt32]] = [
            "imsak": [0x171A4A, 0x6A4F9C], "kusluk": [0x14506F, 0xB98245], "ogle": [0x0A4870, 0x3B97C6],
            "ikindi": [0x7C3209, 0xEE9A35], "aksam": [0x33124C, 0xCF4A58], "yatsi": [0x0A0F2E, 0x2B3A83],
            "yesil": [0x0C3D2A, 0x3F9E6C], "seri": [0x2A0D12, 0xA5351F],
        ]
        let konular: [String: String] = [
            "sahur": "yatsi", "teheccud": "yatsi", "bes": "yatsi", "iftar": "aksam", "konum": "ogle", "cami": "yesil", "tan": "imsak",
        ]
        // "yol_ikindi" gibi adlarda vakit ikinci parcadadir.
        for parca in sahne.components(separatedBy: "_") {
            if let gok = gokler[konular[parca] ?? parca] { return gok.map(Self.renk) }
        }
        return [Self.renk(0x0C3D2A), Self.renk(0x3F9E6C)]
    }

    private static func renk(_ r: UInt32) -> Color {
        let kirmizi = Double((r >> 16) & 255) / 255
        let yesil = Double((r >> 8) & 255) / 255
        let mavi = Double(r & 255) / 255
        return Color(red: kirmizi, green: yesil, blue: mavi)
    }
}

/// Yazi duzenleri, ferahtan sikisiga; tavana sigan ilki secilir (Android `BildirimKarti.BOYLAR`).
struct Duzen {
    let tamEn: Bool
    let cumle: CGFloat
    let kunye: CGFloat
    let buyukTavani: CGFloat
    static let hepsi = [
        Duzen(tamEn: false, cumle: 15, kunye: 12.5, buyukTavani: 28),
        Duzen(tamEn: true, cumle: 14, kunye: 12, buyukTavani: 28),
        Duzen(tamEn: true, cumle: 13, kunye: 11, buyukTavani: 21),
        Duzen(tamEn: true, cumle: 12, kunye: 10.5, buyukTavani: 18),
    ]
}

struct KartGorunumu: View {
    let icerik: KartIcerigi
    let duzen: Duzen
    let en: CGFloat
    let olcek: CGFloat
    var hareketli = true
    @State private var geldi = false

    private static let sari = Color(red: 1, green: 0.878, blue: 0.541)
    private var takvim: Bool { icerik.sahne.hasPrefix("takvim") }
    private var serit: Bool { icerik.sahne.hasPrefix("bes") }
    /// Sahneye birakilan pay: takvim yapragi yazinin altina girmez; buyuk satir gunesin ustune binmez.
    private var sahnePayi: CGFloat { takvim ? 116 : 84 }
    private var buyukPayi: CGFloat { serit ? 84 : 116 }
    private var solgun: Bool { duzen.tamEn && !serit }

    /// Tek satir icin 21'e kadar inilir, olmuyorsa iki satir; sozcuk ortasindan bolunmez.
    private var buyukPunto: CGFloat {
        let alan = en - 32 - buyukPayi
        func olc(_ s: String, _ p: CGFloat) -> CGFloat {
            (s as NSString).size(withAttributes: [.font: UIFont.systemFont(ofSize: p * olcek, weight: .bold)]).width
        }
        let boylar: [CGFloat] = [28, 24, 21, 18, 16, 14, 12].filter { $0 <= duzen.buyukTavani }
        func sigar(_ p: CGFloat, _ satir: CGFloat) -> Bool {
            let sinir: CGFloat = satir > 1 ? alan * satir * 0.9 : alan
            guard olc(icerik.buyuk, p) <= sinir else { return false }
            for sozcuk in icerik.buyuk.components(separatedBy: " ") where sozcuk.count <= 20 {
                if olc(sozcuk, p) > alan { return false }
            }
            return true
        }
        let tek: CGFloat? = boylar.first { $0 >= 21 && sigar($0, 1) }
        let cift: CGFloat? = boylar.first { $0 <= 21 && sigar($0, 2) }
        return (tek ?? cift ?? 12) * olcek
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !icerik.ust.isEmpty {
                Text(icerik.ust).font(.system(size: 15 * olcek, weight: .bold)).foregroundStyle(Self.sari)
                    .lineLimit(1).minimumScaleFactor(0.6)
            }
            Text(icerik.buyuk).font(.system(size: buyukPunto, weight: .bold)).padding(.top, 2).padding(.trailing, buyukPayi)
            Group {
                Text(icerik.cumle).font(.system(size: duzen.cumle * olcek)).padding(.top, 5)
                if !icerik.kunye.isEmpty {
                    Text(icerik.kunye).font(.system(size: duzen.kunye * olcek)).opacity(0.95).padding(.top, 5)
                }
            }
            .padding(.trailing, duzen.tamEn || serit ? 0 : sahnePayi)
        }
        .foregroundStyle(.white)
        .fixedSize(horizontal: false, vertical: true)
        .padding(EdgeInsets(top: 14, leading: 16, bottom: serit ? 52 : icerik.ilerleme == nil ? 16 : 30, trailing: 16))
        .frame(width: en, alignment: .leading)
        .frame(minHeight: 150, alignment: .top)
        .background(alignment: .bottomTrailing) { sahne }
        .background(LinearGradient(colors: icerik.gokyuzu, startPoint: .top, endPoint: .bottom))
        .overlay(alignment: .bottom) { cubuk }
        .environment(\.layoutDirection, icerik.sagdanSola ? .rightToLeft : .leftToRight)
        .environment(\.dynamicTypeSize, .large)
        .onAppear { withAnimation(hareketli ? .easeOut(duration: 0.8) : nil) { geldi = true } }
    }

    private var sahne: some View {
        ZStack(alignment: .bottomTrailing) {
            if let yol = Bundle.main.path(forResource: icerik.sahne, ofType: "webp"), let resim = UIImage(contentsOfFile: yol) {
                // Onay isareti sagdan sola yazida ters cizilmez.
                Image(uiImage: resim).resizable().frame(width: 200, height: 150)
                    .flipsForRightToLeftLayoutDirection(!takvim && !serit)
                    .opacity(solgun ? 0.35 : 1)
                    .offset(y: geldi || !hareketli ? 0 : 18)
                    .padding(.trailing, serit ? 10 : 0)
                    .accessibilityHidden(true)
            }
            if solgun {
                Color.black.opacity(0.42)
            } else {
                // `UnitPoint.leading` yaziyla birlikte DONMEZ: golge hep yazinin altinda kalsin.
                LinearGradient(colors: [.black.opacity(0.62), .black.opacity(0.4), .clear],
                               startPoint: icerik.sagdanSola ? .trailing : .leading, endPoint: icerik.sagdanSola ? .leading : .trailing)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
        .clipped()
    }

    /// Vaktin KALAN payi: acilinca dolu cubuk bugunku yerine iner.
    @ViewBuilder private var cubuk: some View {
        if let gecen = icerik.ilerleme {
            let tam = en - 32
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.28))
                Capsule().fill(Self.sari).frame(width: tam * (geldi || !hareketli ? 1 - gecen : 1))
            }
            .frame(width: tam, height: 5)
            .padding(.bottom, 13)
            .accessibilityHidden(true)
        }
    }
}

@objc(BildirimKartiKontrolcusu)
final class BildirimKartiKontrolcusu: UIViewController, UNNotificationContentExtension {
    /// Kart en cok bu kadar uzar (Android `BOY_TAVANI`): uzun dil ekrani kaplamaz.
    private static let boyTavani: CGFloat = 200
    private var icerik: KartIcerigi?
    private var ev: UIHostingController<KartGorunumu>?
    private var cizilenEn: CGFloat = 0

    func didReceive(_ bildirim: UNNotification) {
        icerik = KartIcerigi(bildirim.request.content)
        cizilenEn = 0
        ciz()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        ciz()
        ev?.view.frame = view.bounds
    }

    override func traitCollectionDidChange(_ onceki: UITraitCollection?) {
        super.traitCollectionDidChange(onceki)
        if onceki?.preferredContentSizeCategory != traitCollection.preferredContentSizeCategory {
            cizilenEn = 0
            ciz()
        }
    }

    private func ciz() {
        let en = view.bounds.width
        guard let icerik, en > 0, en != cizilenEn else { return }
        cizilenEn = en
        let olcek = min(1.4, max(0.9, UIFontMetrics(forTextStyle: .body).scaledValue(for: 100, compatibleWith: traitCollection) / 100))
        let tavan = Self.boyTavani * min(1.3, max(1, olcek))
        let sinirsiz = CGSize(width: en, height: .greatestFiniteMagnitude)
        var secilen: (KartGorunumu, CGFloat)?
        for duzen in Duzen.hepsi {
            let kart = KartGorunumu(icerik: icerik, duzen: duzen, en: en, olcek: olcek, hareketli: !UIAccessibility.isReduceMotionEnabled)
            let boy = UIHostingController(rootView: kart).sizeThatFits(in: sinirsiz).height
            secilen = (kart, boy)
            if boy <= tavan { break }
        }
        guard let (kart, boy) = secilen else { return }
        ev?.view.removeFromSuperview()
        ev?.removeFromParent()
        let yeni = UIHostingController(rootView: kart)
        if #available(iOS 16.4, *) { yeni.safeAreaRegions = [] }
        yeni.view.backgroundColor = .clear
        yeni.view.frame = CGRect(x: 0, y: 0, width: en, height: boy)
        addChild(yeni)
        view.addSubview(yeni.view)
        yeni.didMove(toParent: self)
        ev = yeni
        preferredContentSize = CGSize(width: en, height: boy)
    }
}
