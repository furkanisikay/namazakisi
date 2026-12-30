import AppIntents
import SwiftUI
import WidgetKit

// SAATIN DENETIM MERKEZI (watchOS 26 ControlWidget; Ultra'da yan tusa da atanir). Durum iPhone
// kontroluyle ayni saf karardan gelir (`WidgetKarari.kontrolDurumu`).
@available(watchOS 26.0, *)
struct NamazSaatKildimKontrolu: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "NamazSaatKildimKontrolu", provider: SaatKontrolSaglayici()) { durum in
            ControlWidgetButton(action: SaatNiyeti(
                durum.tur == .kilinabilir ? .kildim(tarih: durum.tarih, vakit: durum.vakit) : nil
            )) {
                Label(durum.baslik, systemImage: durum.tur == .kilindi ? "checkmark.circle.fill" : durum.tur == .vakitYok ? "moon.stars" : "checkmark.circle")
            }
        }
        .displayName("\(SaatDili.vakit.kildim)")
    }
}

@available(watchOS 26.0, *)
struct SaatKontrolSaglayici: ControlValueProvider {
    var previewValue: WidgetKontrolDurumu {
        WidgetKontrolDurumu(tur: .kilinabilir, baslik: SaatDili.vakit.kildim, tarih: "", vakit: "")
    }

    func currentValue() async throws -> WidgetKontrolDurumu {
        let depo = SaatDeposu.varsayilan, yuk = depo.yuk()
        return WidgetKarari.kontrolDurumu(
            vakitler: yuk?.vakitAnlari,
            kilinanlar: yuk?.kilinanlar ?? [:],
            bekleyenler: depo.bekleyenler().map { SiriBekleyenKildim(tarih: $0.tarih, vakit: $0.vakit) },
            simdiMs: SaatDeposu.simdiMs(),
            dil: SaatDili.kod
        )
    }
}

@available(watchOS 26.0, *)
struct NamazSaatKibleKontrolu: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "NamazSaatKibleKontrolu") {
            ControlWidgetButton(action: SaatNiyeti(.kible)) {
                Label(KomplikasyonMetin.m.kible, systemImage: "location.north.fill")
            }
        }
        .displayName("\(KomplikasyonMetin.m.kible)")
    }
}
