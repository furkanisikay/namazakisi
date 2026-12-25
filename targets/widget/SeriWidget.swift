import SwiftUI
import WidgetKit

// iOS SERI WIDGET'I (yasayan seri): ana ekran kucuk / orta + kilit ekrani dairesel / dikdortgen.
//
// Native karar VERMEZ: JS gunlerin cizelgesini App Group'a yazar (`seriKaydet`), her girdi kendi
// aninda cizilir; hal uygulama acilmadan degisir (ogle girince buz, aksamustu renk). Android ikizi
// `widget/SeriGuncelleyici.kt`. Gorseller `scripts/seri/gorseller.py`.
// Kilit ekraninda sistem tek renk cizer → resim yerine SF Symbol.

struct SeriWidgetGirdisi: TimelineEntry {
    let date: Date
    /// nil → JS henuz yazmadi.
    let seri: SeriGirdisi?

    static func ornek(_ tarih: Date) -> SeriWidgetGirdisi {
        SeriWidgetGirdisi(
            date: tarih,
            seri: SeriGirdisi(an: 0, hal: .canli, sayi: 25, kilinan: 3, satir: SeriSaglayici.ad, altSatir: nil)
        )
    }
}

struct SeriSaglayici: TimelineProvider {
    /// Ad yukten gelir (78 dil); uygulama hic acilmadiysa Turkce ya da Ingilizce.
    static var ad: String {
        SiriDeposu.varsayilan.seri()?.ad ?? (WidgetMetin.dil == "tr" ? "Günlük seri" : "Day streak")
    }

    func placeholder(in context: Context) -> SeriWidgetGirdisi { .ornek(Date()) }

    func getSnapshot(in context: Context, completion: @escaping (SeriWidgetGirdisi) -> Void) {
        let girdi = Self.girdiler(simdi: Date())[0]
        completion(context.isPreview && girdi.seri == nil ? .ornek(Date()) : girdi)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SeriWidgetGirdisi>) -> Void) {
        completion(Timeline(entries: Self.girdiler(simdi: Date()), policy: .never))
    }

    static func girdiler(simdi: Date) -> [SeriWidgetGirdisi] {
        let ms = SiriDeposu.simdiMs(simdi)
        let girisler = SiriDeposu.varsayilan.seri()?.girisler ?? []
        return [SeriWidgetGirdisi(date: simdi, seri: SeriKarari.simdiki(girisler, simdiMs: ms))]
            + SeriKarari.sonrakiler(girisler, simdiMs: ms).map {
                SeriWidgetGirdisi(date: VakitSaglayici.tarih($0.an), seri: $0)
            }
    }
}

struct SeriWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: SeriKarari.widgetTuru, provider: SeriSaglayici()) { girdi in
            SeriWidgetGorunumu(seri: girdi.seri)
                .nkoVarsayilanYaziTipi()
        }
        .configurationDisplayName(SeriSaglayici.ad)
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}

private struct SeriWidgetGorunumu: View {
    let seri: SeriGirdisi?
    @Environment(\.widgetFamily) private var aile

    var body: some View {
        icerik
            .widgetURL(URL(string: "namazakisi://ilerleme"))
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(erisim)
    }

    private var erisim: String {
        guard let s = seri else { return SeriSaglayici.ad }
        return "\(s.sayi) \(s.satir) \(s.altSatir ?? ""), \(s.kilinan)/5"
    }

    @ViewBuilder private var icerik: some View {
        switch aile {
        case .accessoryCircular:
            SeriDairesel(seri: seri).widgetArkaplani(aile)
        case .accessoryRectangular:
            SeriDikdortgen(seri: seri).widgetArkaplani(aile)
        default:
            SeriAnaEkran(seri: seri, genis: aile == .systemMedium)
                .seriZemini(seri?.hal ?? .canli, genis: aile == .systemMedium)
        }
    }
}

// MARK: - Ana ekran

private struct SeriAnaEkran: View {
    let seri: SeriGirdisi?
    let genis: Bool

    var body: some View {
        ZStack(alignment: genis ? .bottomTrailing : .topTrailing) {
            SeriGorseli(ad: alev)
                .scaledToFit()
                .frame(maxHeight: genis ? .infinity : 74)
            VStack(alignment: .leading, spacing: 2) {
                Text(WidgetMetin.rakam(String(seri?.sayi ?? 0)))
                    .font(YaziTipi.boy(genis ? 50 : 42, agirlik: .black, tasarim: .rounded))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                Text(WidgetMetin.rakam(metin))
                    .font(YaziTipi.stil(genis ? .subheadline : .footnote).weight(.semibold))
                    .lineLimit(3)
                    .minimumScaleFactor(0.75)
                    .padding(.trailing, genis ? 110 : 0)
                Spacer(minLength: 4)
                HStack(spacing: genis ? 5 : 4) {
                    ForEach(0..<5, id: \.self) { i in
                        Circle()
                            .strokeBorder(.white, lineWidth: 2)
                            .background(Circle().fill(.white.opacity(i < (seri?.kilinan ?? 0) ? 1 : 0)))
                            .frame(width: genis ? 12 : 10, height: genis ? 12 : 10)
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
        .foregroundStyle(.white)
    }

    private var metin: String {
        guard let s = seri else { return SeriSaglayici.ad }
        return [s.satir, s.altSatir].compactMap { $0 }.joined(separator: "\n")
    }

    private var alev: String {
        switch seri?.hal ?? .canli {
        case .buzlu: return "seri_alev_buzlu"
        case .cozuluyor: return "seri_alev_cozulen"
        default: return "seri_alev"
        }
    }
}

/// Uzanti paketindeki PNG. Renkli (tinted) ana ekranda da kendi renginde kalir (iOS 18);
/// yoksa alev tek renk lekeye doner.
private struct SeriGorseli: View {
    let ad: String

    var body: some View {
        if let resim = UIImage(named: ad) {
            if #available(iOS 18.0, *) {
                Image(uiImage: resim).resizable().widgetAccentedRenderingMode(.fullColor)
            } else {
                Image(uiImage: resim).resizable()
            }
        }
    }
}

private struct SeriZemini: View {
    let hal: SeriHali
    let genis: Bool

    var body: some View {
        LinearGradient(
            colors: renkler,
            startPoint: hal == .cozuluyor ? .top : .topLeading,
            endPoint: hal == .cozuluyor ? .bottom : .bottomTrailing
        )
        .overlay(alignment: .trailing) {
            if let buz {
                GeometryReader { g in
                    SeriGorseli(ad: buz)
                        .frame(width: g.size.width * (genis ? 0.55 : 0.7), height: g.size.height)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        // Buz sag kenar icin cizildi; sagdan sola dillerde sola gecince aynalanir.
                        .flipsForRightToLeftLayoutDirection(true)
                        .opacity(hal == .korundu ? 0.7 : 1)
                }
            }
        }
    }

    private var buz: String? {
        switch hal {
        case .korundu, .buzlu: return "seri_buz"
        case .cozuluyor: return "seri_buz_ust"
        default: return nil
        }
    }

    /// Android `seri_zemin_*.xml` ile ayni; beyaz yazi 4,5:1 tutar.
    private var renkler: [Color] {
        switch hal {
        case .canli, .korundu: return [renk(0x258A41), renk(0x0C6A3F)]
        case .aksam: return [renk(0xB45A12), renk(0x6B2B3F)]
        case .buzlu: return [renk(0x55738A), renk(0x2F4657)]
        case .cozuluyor: return [renk(0x557487), renk(0x3F7A6A), renk(0x147A44)]
        }
    }

    private func renk(_ onalti: UInt32) -> Color {
        Color(
            red: Double((onalti >> 16) & 0xFF) / 255,
            green: Double((onalti >> 8) & 0xFF) / 255,
            blue: Double(onalti & 0xFF) / 255
        )
    }
}

private extension View {
    @ViewBuilder
    func seriZemini(_ hal: SeriHali, genis: Bool) -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { SeriZemini(hal: hal, genis: genis) }
        } else {
            padding(16).background(SeriZemini(hal: hal, genis: genis))
        }
    }
}

// MARK: - Kilit ekrani (tek renk)

private func seriSembolu(_ hal: SeriHali) -> String {
    switch hal {
    case .buzlu: return "snowflake"
    case .cozuluyor: return "drop.fill"
    default: return "flame.fill"
    }
}

private struct SeriDairesel: View {
    let seri: SeriGirdisi?

    var body: some View {
        // Halka gunun isaretli vakitleri; ortada hal + sayi.
        Gauge(value: Double(seri?.kilinan ?? 0), in: 0...5) {
            Image(systemName: seriSembolu(seri?.hal ?? .canli))
        } currentValueLabel: {
            Text(WidgetMetin.rakam(String(seri?.sayi ?? 0))).nkoYaziTipi(.title3)
        }
        .gaugeStyle(.accessoryCircular)
    }
}

private struct SeriDikdortgen: View {
    let seri: SeriGirdisi?

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 5) {
                Image(systemName: seriSembolu(seri?.hal ?? .canli))
                Text(WidgetMetin.rakam(String(seri?.sayi ?? 0)))
            }
            .font(YaziTipi.stil(.title3, tasarim: .rounded).weight(.bold))
            .widgetAccentable()
            Text(WidgetMetin.rakam(seri?.satir ?? SeriSaglayici.ad))
                .font(YaziTipi.stil(.footnote))
                .lineLimit(2)
                .minimumScaleFactor(0.75)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
