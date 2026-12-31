import SwiftUI
import WidgetKit

// GUNUN ILERLEMESI, KIBLE ve TESBIHAT kadran yuvalari (Wear komplikasyonlarinin ikizi).
// Kible yuvasi ACI YAZMAZ ve ok dondurmez: kadran pusula okuyamaz, yon gosteriyormus gibi
// duran bir cizim yaniltirdi. Dokunus ekranin kendisini acar.

struct NamazSaatIlerleme: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NamazSaatIlerleme", provider: SaatSaglayici()) { girdi in
            Ilerleme(kilinan: girdi.kilinan)
                .containerBackground(.clear, for: .widget)
                .nkoVarsayilanYaziTipi()
        }
        .configurationDisplayName(SaatSahneMetinleri.dil(SaatDili.kod).ilerleme)
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline])
    }
}

private struct Ilerleme: View {
    /// nil → iPhone henuz veri gondermedi
    let kilinan: Int?
    @Environment(\.widgetFamily) private var aile

    var body: some View {
        let metin = kilinan.map { "\($0)/5" } ?? "–"
        Group {
            switch aile {
            case .accessoryInline:
                Label(metin, systemImage: "checkmark.circle")
            case .accessoryCorner:
                Text(metin).monospacedDigit().widgetAccentable()
                    .widgetLabel { Gauge(value: Double(kilinan ?? 0), in: 0...5) { EmptyView() }.tint(KomplikasyonMetin.yesil) }
            default:
                Gauge(value: Double(kilinan ?? 0), in: 0...5) {
                    EmptyView()
                } currentValueLabel: {
                    Text(metin).monospacedDigit()
                }
                .gaugeStyle(.accessoryCircularCapacity)
                .tint(KomplikasyonMetin.yesil)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(SaatSahneMetinleri.dil(SaatDili.kod).ilerleme), \(metin)")
    }
}

struct SabitGirdi: TimelineEntry { let date: Date }

/// Icerigi degismeyen yuvalar (kible, tesbihat).
struct SabitSaglayici: TimelineProvider {
    func placeholder(in context: Context) -> SabitGirdi { SabitGirdi(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (SabitGirdi) -> Void) { completion(SabitGirdi(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<SabitGirdi>) -> Void) {
        completion(Timeline(entries: [SabitGirdi(date: Date())], policy: .never))
    }
}

struct NamazSaatKible: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NamazSaatKible", provider: SabitSaglayici()) { _ in
            Kisayol(simge: "location.north.fill", ad: KomplikasyonMetin.m.kible, istek: .kible)
        }
        .configurationDisplayName(KomplikasyonMetin.m.kible)
        .supportedFamilies([.accessoryCircular, .accessoryCorner])
    }
}

struct NamazSaatTesbihat: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NamazSaatTesbihat", provider: SabitSaglayici()) { _ in
            Kisayol(simge: "circle.dotted", ad: KomplikasyonMetin.m.tesbihat, istek: .tesbihat)
        }
        .configurationDisplayName(KomplikasyonMetin.m.tesbihat)
        .supportedFamilies([.accessoryCircular, .accessoryCorner])
    }
}

private struct Kisayol: View {
    let simge: String
    let ad: String
    let istek: SaatIstek
    @Environment(\.widgetFamily) private var aile

    var body: some View {
        Group {
            if aile == .accessoryCorner {
                Image(systemName: simge).font(.title3).widgetAccentable().widgetLabel { Text(ad).nkoYaziTipi(.caption2) }
            } else {
                ZStack {
                    AccessoryWidgetBackground()
                    Image(systemName: simge).font(.system(size: 20, weight: .semibold)).widgetAccentable()
                }
            }
        }
        .containerBackground(.clear, for: .widget)
        .widgetURL(URL(string: istek.adres))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(ad)
    }
}
