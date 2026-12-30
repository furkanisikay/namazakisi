import SwiftUI
import WidgetKit

// APPLE WATCH KOMPLIKASYONU (issue #285): dairesel, kose, dikdortgen ve satir ici.
//
// Girdiler YALNIZ vakit sinirlarinda (`WidgetKarari.sinirlar`); kalan sureyi ve ilerlemeyi
// sistem cizer (`Text(timerInterval:)`, `ProgressView(timerInterval:)`) → dakikalik
// tazeleme yok, WidgetKit butcesi harcanmaz. Kadranda dokunus uygulamayi acar; akilli
// destede dikdortgenin "Kildim" dugmesi vardir (`DesteKarti`, `SaatNiyeti`).

struct SaatGirdisi: TimelineEntry {
    let date: Date
    /// nil → iPhone henuz veri gondermedi.
    let gorunum: WidgetGorunumu?
    let veriEski: Bool
    /// O gun kilinan farz sayisi; nil → veri yok
    var kilinan: Int?
    /// Zemin: icinde bulunulan vaktin gokyuzu (KAYIT kodu)
    var gokyuzu = "yatsi"
    /// Smart Stack (watchOS 10) onemi: suren ve kilinmamis vakit yukselir, cikisina 45 dk
    /// kala en yuksege cikar; kilininca duser. Ayrica sistem kendi sinyallerini ekler.
    var relevance: TimelineEntryRelevance? = nil

    static func bos(_ tarih: Date) -> SaatGirdisi {
        SaatGirdisi(date: tarih, gorunum: nil, veriEski: false)
    }
}

struct SaatSaglayici: TimelineProvider {
    func placeholder(in context: Context) -> SaatGirdisi {
        Self.ornek()
    }

    func getSnapshot(in context: Context, completion: @escaping (SaatGirdisi) -> Void) {
        if context.isPreview {
            completion(Self.ornek())
            return
        }
        completion(Self.girdiler(simdi: Date()).girdiler.first ?? .bos(Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SaatGirdisi>) -> Void) {
        let sonuc = Self.girdiler(simdi: Date())
        let politika: TimelineReloadPolicy = sonuc.sonSinir.map { .after($0) } ?? .never
        completion(Timeline(entries: sonuc.girdiler, policy: politika))
    }

    static func girdiler(simdi: Date) -> (girdiler: [SaatGirdisi], sonSinir: Date?) {
        let depo = SaatDeposu.varsayilan
        guard let yuk = depo.yuk() else { return ([.bos(simdi)], nil) }
        let vakitler = yuk.vakitAnlari
        let kilinanlar = yuk.kilinanlar
        let bekleyenler = depo.bekleyenler().map { SiriBekleyenKildim(tarih: $0.tarih, vakit: $0.vakit) }
        let simdiMs = SaatDeposu.simdiMs(simdi)
        let sinirlar = WidgetKarari.sinirlar(vakitler, simdiMs: simdiMs)

        func girdi(_ ms: Int64) -> SaatGirdisi {
            let g = WidgetKarari.gorunum(vakitler: vakitler, kilinanlar: kilinanlar, bekleyenler: bekleyenler, simdiMs: ms)
            return SaatGirdisi(
                date: SaatDeposu.tarih(ms), gorunum: g, veriEski: g.aktif == nil && g.sonraki == nil,
                kilinan: SaatKarari.ekranDurumu(yuk: yuk, bekleyenler: depo.bekleyenler(), simdiMs: ms).satirlar.filter(\.kilindi).count,
                gokyuzu: SaatSahne.simdiki(yuk, simdiMs: ms) ?? "yatsi",
                relevance: onem(g, ms: ms)
            )
        }

        // Cikisa 45 dk kala ayri bir girdi: Smart Stack o andan itibaren vakti one alir.
        let yakinlik = sinirlar.compactMap { s -> Int64? in
            let g = WidgetKarari.gorunum(vakitler: vakitler, kilinanlar: kilinanlar, bekleyenler: bekleyenler, simdiMs: s)
            guard let b = g.bitisMs, g.aktif != nil, !g.kilindi else { return nil }
            let an = b - 45 * 60_000
            return an > simdiMs ? an : nil
        }
        let anlar = Array(Set(sinirlar + yakinlik)).sorted()
        let liste = [girdi(simdiMs)] + anlar.map { girdi($0) }
        return (liste, sinirlar.last.map { SaatDeposu.tarih($0) })
    }

    /// Smart Stack onemi (saf kural, `girdiler` ile ayni gorunumden).
    static func onem(_ g: WidgetGorunumu, ms: Int64) -> TimelineEntryRelevance {
        guard g.aktif != nil, let b = g.bitisMs, !g.kilindi else {
            return TimelineEntryRelevance(score: 5)
        }
        let kalan = Double(max(b - ms, 0)) / 1000
        let skor: Float = b - ms <= 45 * 60_000 ? 100 : 50
        return TimelineEntryRelevance(score: skor, duration: kalan)
    }

    /// Galeri onizlemesi: sabit, gercekci bir ogle vakti.
    static func ornek() -> SaatGirdisi {
        let simdiMs = SaatDeposu.simdiMs()
        let saat: Int64 = 3_600_000
        let ogle = SiriVakitAni(vakit: "ogle", ms: simdiMs - saat, tarih: "2026-01-01")
        let ikindi = SiriVakitAni(vakit: "ikindi", ms: simdiMs + 2 * saat, tarih: ogle.tarih)
        return SaatGirdisi(
            date: Date(),
            gorunum: WidgetGorunumu(aktif: ogle, bitisMs: ikindi.ms, kilindi: false, sonraki: ikindi, gunTarihi: ogle.tarih),
            veriEski: false, kilinan: 2, gokyuzu: "ogle"
        )
    }
}

enum KomplikasyonMetin {
    /// Dekoratif yesil (#4CAF50); metin sistem rengidir.
    static let yesil = Color(red: 0x4C / 255.0, green: 0xAF / 255.0, blue: 0x50 / 255.0)

    /// Cizim anindaki dil (W5): saat uygulamasinin telefondan alip App Group'a yazdigi kod.
    static var m: SaatMetinleri { SaatDili.metin }

    /// Gorunen ad, gunes DAHIL, arayuz dilinde.
    static func ad(_ kod: String) -> String {
        SaatDili.vakit.vakitAdi(kod)
    }

    /// "{ad} vakti, çıkış {saat}" — ekran okuyucu.
    static func cikisErisim(_ kod: String, _ ms: Int64) -> String {
        m.bicim(m.vaktiCikisErisim, ["ad": ad(kod), "saat": SaatDeposu.saatMetni(ms)])
    }

    /// "Sıradaki {ad}, {saat}" — ekran okuyucu.
    static func siradakiErisim(_ kod: String, _ ms: Int64) -> String {
        m.bicim(m.siradakiErisim, ["ad": ad(kod), "saat": SaatDeposu.saatMetni(ms)])
    }

    static func ikon(_ kod: String) -> String {
        switch kod {
        case "sabah": return "sunrise.fill"
        case "ogle": return "sun.max.fill"
        case "ikindi": return "sun.haze.fill"
        case "aksam": return "sunset.fill"
        case "yatsi": return "moon.stars.fill"
        default: return "clock"
        }
    }

    /// Vaktin tonu (uygulamadaki `SahneRengi.vakit` ile ayni degerler; uzanti onu goremez).
    static func renk(_ girdi: SaatGirdisi) -> Color {
        let kod = girdi.gorunum?.aktif?.vakit ?? girdi.gorunum?.sonraki?.vakit ?? ""
        if let g = girdi.gorunum, g.aktif != nil, g.kilindi { return yesil }
        switch kod {
        case "sabah": return Color(red: 0x9F / 255.0, green: 0xA8 / 255.0, blue: 1)
        case "ogle": return Color(red: 1, green: 0xE0 / 255.0, blue: 0x7A / 255.0)
        case "ikindi": return Color(red: 1, green: 0xB3 / 255.0, blue: 0x7A / 255.0)
        case "aksam": return Color(red: 1, green: 0x9E / 255.0, blue: 0x9E / 255.0)
        case "yatsi": return Color(red: 0xC3 / 255.0, green: 0xAE / 255.0, blue: 1)
        default: return Color(red: 1, green: 0xCC / 255.0, blue: 0x80 / 255.0)
        }
    }

    /// Guvenli aralik: alt sinir ust siniri gecerse `ClosedRange` cokertirdi.
    static func aralik(_ simdi: Date, _ hedefMs: Int64) -> ClosedRange<Date> {
        let hedef = SaatDeposu.tarih(hedefMs)
        return min(simdi, hedef)...hedef
    }
}

struct NamazSaatKomplikasyonu: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NamazSaatKomplikasyonu", provider: SaatSaglayici()) { girdi in
            KomplikasyonGorunumu(girdi: girdi)
                .nkoVarsayilanYaziTipi()
        }
        .configurationDisplayName(KomplikasyonMetin.m.komplikasyonAdi)
        .description(KomplikasyonMetin.m.komplikasyonAciklama)
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryRectangular, .accessoryInline])
    }
}

struct KomplikasyonGorunumu: View {
    let girdi: SaatGirdisi
    @Environment(\.widgetFamily) private var aile

    var body: some View {
        icerik
            .containerBackground(for: .widget) {
                if aile == .accessoryRectangular {
                    DesteZemini(gokyuzu: girdi.gokyuzu)
                } else {
                    Color.clear
                }
            }
    }

    @ViewBuilder private var icerik: some View {
        switch aile {
        case .accessoryInline: SatirIci(girdi: girdi)
        case .accessoryCorner: Kose(girdi: girdi)
        case .accessoryRectangular: Dikdortgen(girdi: girdi)
        default: Dairesel(girdi: girdi)
        }
    }
}

/// Aktif ve kilinmamis vakit varsa onu doner (geri sayim gosterilecek).
private func surenVakit(_ girdi: SaatGirdisi) -> (aktif: SiriVakitAni, bitis: Int64)? {
    guard let g = girdi.gorunum, let aktif = g.aktif, let bitis = g.bitisMs, !g.kilindi else { return nil }
    return (aktif, bitis)
}

private struct SatirIci: View {
    let girdi: SaatGirdisi

    var body: some View {
        // Noktali ayrac yok: anlam ikonla verilir (kum saati = cikis, ok = siradakinin girisi).
        if let s = surenVakit(girdi) {
            Label {
                Text("\(KomplikasyonMetin.ad(s.aktif.vakit)) \(SaatDeposu.saatMetni(s.bitis))")
            } icon: {
                Image(systemName: "hourglass.bottomhalf.filled")
            }
            .accessibilityLabel(KomplikasyonMetin.cikisErisim(s.aktif.vakit, s.bitis))
        } else if let g = girdi.gorunum, let sonraki = g.sonraki {
            Label {
                Text("\(KomplikasyonMetin.ad(sonraki.vakit)) \(SaatDeposu.saatMetni(sonraki.ms))")
            } icon: {
                Image(systemName: KomplikasyonMetin.ikon(sonraki.vakit))
            }
            .accessibilityLabel(KomplikasyonMetin.siradakiErisim(sonraki.vakit, sonraki.ms))
        } else {
            Text("Namaz Akışı")
        }
    }
}

private struct Dairesel: View {
    let girdi: SaatGirdisi

    var body: some View {
        if let s = surenVakit(girdi) {
            ProgressView(
                timerInterval: SaatDeposu.tarih(s.aktif.ms)...SaatDeposu.tarih(max(s.aktif.ms, s.bitis)),
                countsDown: false,
                label: { Text(KomplikasyonMetin.ad(s.aktif.vakit)).nkoYaziTipi(.caption2) },
                currentValueLabel: {
                    Text(timerInterval: KomplikasyonMetin.aralik(girdi.date, s.bitis), countsDown: true, showsHours: false)
                        .font(SaatYaziTipi.boy(11, agirlik: .semibold))
                        .monospacedDigit()
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.5)
                }
            )
            .progressViewStyle(.circular)
            .tint(KomplikasyonMetin.yesil)
            .accessibilityLabel(KomplikasyonMetin.cikisErisim(s.aktif.vakit, s.bitis))
        } else if let g = girdi.gorunum, let sonraki = g.sonraki {
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 0) {
                    Image(systemName: KomplikasyonMetin.ikon(sonraki.vakit))
                        .font(.system(size: 11))
                        .widgetAccentable()
                    Text(SaatDeposu.saatMetni(sonraki.ms))
                        .font(SaatYaziTipi.boy(12, agirlik: .semibold))
                        .monospacedDigit()
                        .minimumScaleFactor(0.6)
                }
            }
            .accessibilityLabel(KomplikasyonMetin.siradakiErisim(sonraki.vakit, sonraki.ms))
        } else {
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: "moon.stars")
            }
            .accessibilityLabel("Namaz Akışı")
        }
    }
}

private struct Kose: View {
    let girdi: SaatGirdisi

    var body: some View {
        if let s = surenVakit(girdi) {
            Image(systemName: KomplikasyonMetin.ikon(s.aktif.vakit))
                .font(.title3)
                .widgetAccentable()
                .widgetLabel {
                    // `widgetLabel` metnini sistem kendi yazi tipiyle cizer (ortami yok sayar):
                    // N'Ko'da yazi tipi Text'in kendisine.
                    Text(timerInterval: KomplikasyonMetin.aralik(girdi.date, s.bitis), countsDown: true)
                        .monospacedDigit()
                        .nkoYaziTipi(.caption2)
                }
                .accessibilityLabel(KomplikasyonMetin.cikisErisim(s.aktif.vakit, s.bitis))
        } else if let g = girdi.gorunum, let sonraki = g.sonraki {
            Image(systemName: KomplikasyonMetin.ikon(sonraki.vakit))
                .font(.title3)
                .widgetAccentable()
                .widgetLabel {
                    Text("\(KomplikasyonMetin.ad(sonraki.vakit)) \(SaatDeposu.saatMetni(sonraki.ms))")
                        .nkoYaziTipi(.caption2)
                }
        } else {
            Image(systemName: "moon.stars")
                .font(.title3)
        }
    }
}

private struct Dikdortgen: View {
    let girdi: SaatGirdisi
    @Environment(\.showsWidgetContainerBackground) private var destede

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let s = surenVakit(girdi) {
                let m = KomplikasyonMetin.m, ad = KomplikasyonMetin.ad(s.aktif.vakit)
                DesteKarti(
                    ad: ad, simge: KomplikasyonMetin.ikon(s.aktif.vakit), renk: KomplikasyonMetin.renk(girdi),
                    simdi: girdi.date, bitis: SaatDeposu.tarih(s.bitis),
                    alt: m.bicim(m.cikisSaat, ["saat": SaatDeposu.saatMetni(s.bitis)]),
                    kildim: .kildim(tarih: s.aktif.tarih, vakit: SaatSahne.kayitKodu(s.aktif.vakit)),
                    kildimAciklama: m.bicim(m.kildimErisim, ["ad": ad]), dugme: destede
                )
            } else if let g = girdi.gorunum, let sonraki = g.sonraki {
                if let aktif = g.aktif, g.kilindi {
                    Label(KomplikasyonMetin.m.bicim(KomplikasyonMetin.m.kilindiBaslik, ["ad": KomplikasyonMetin.ad(aktif.vakit)]), systemImage: "checkmark.circle.fill")
                        .font(SaatYaziTipi.stil(.headline))
                        .widgetAccentable()
                } else {
                    Label(KomplikasyonMetin.m.siradaki, systemImage: "clock")
                        .font(SaatYaziTipi.stil(.headline))
                        .widgetAccentable()
                }
                Text("\(KomplikasyonMetin.ad(sonraki.vakit)) \(SaatDeposu.saatMetni(sonraki.ms))")
                    .font(SaatYaziTipi.stil(.title3, tasarim: .rounded).weight(.semibold))
                Text(timerInterval: KomplikasyonMetin.aralik(girdi.date, sonraki.ms), countsDown: true)
                    .font(SaatYaziTipi.stil(.caption2))
                    .monospacedDigit()
                    .foregroundStyle(.secondary)
            } else {
                Text(girdi.veriEski ? KomplikasyonMetin.m.komplikasyonVeriEski : KomplikasyonMetin.m.vakitlerIphonedan)
                    .font(SaatYaziTipi.stil(.caption2))
                    .foregroundStyle(.secondary)
                    .minimumScaleFactor(0.7)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
