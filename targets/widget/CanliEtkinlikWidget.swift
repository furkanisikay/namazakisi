import ActivityKit
import AppIntents
import SwiftUI
import UIKit
import WidgetKit

// CANLI ETKINLIK (Live Activity) — kilit ekrani karti + Dinamik Ada (issue #295).
//
// Android Now Bar'in iOS ikizi: hangi ogenin gosterilecegini uygulama secer
// (`src/core/sayac/iosCanliEtkinlik.ts`) ve `Activity.request` ile baslatir
// (`CanliEtkinlikKoprusu`). Bu dosya yalniz CIZER. Geri sayimi ve ilerlemeyi sistem
// cizer; hedefe varinca `staleDate` dolar → kart "Vakit çıktı" der. Sabit metinler CIZIM
// aninda arayuz dilinde (`WidgetMetin`, W5).
//
// "Kildim" yalniz vakit ogesinde ve iOS 17+'da (`KildimDugmesiIntent`,
// `LiveActivityIntent`: uygulama surecinde, Siri kuyruguna yazar).

struct NamazCanliEtkinlikWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NamazCanliNitelikleri.self) { context in
            CanliKilitEkraniGorunumu(durum: context.state, eskidi: context.isStale)
                .nkoVarsayilanYaziTipi()
                .activityBackgroundTint(Color(.systemBackground).opacity(0.9))
                .widgetURL(WidgetSabitleri.acilis)
        } dynamicIsland: { context in
            let durum = context.state
            let eskidi = context.isStale
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(WidgetMetin.rakam(durum.ad), systemImage: CanliMetin.ikon(durum))
                        .font(YaziTipi.stil(.headline))
                        .foregroundStyle(WidgetSabitleri.yesil)
                        .lineLimit(1)
                        .nkoVarsayilanYaziTipi()
                }
                DynamicIslandExpandedRegion(.trailing) {
                    CanliSayac(durum: durum, eskidi: eskidi)
                        .font(YaziTipi.stil(.title3, tasarim: .rounded).weight(.semibold))
                        .frame(maxWidth: 90, alignment: .trailing)
                        .nkoVarsayilanYaziTipi()
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        if !CanliMetin.kabulMu(durum) { CanliIlerleme(durum: durum) }
                        HStack {
                            Text(CanliMetin.altSatir(durum))
                                .font(YaziTipi.stil(.caption))
                                .foregroundStyle(.secondary)
                            Spacer()
                            CanliKildimDugmesi(durum: durum, eskidi: eskidi)
                        }
                    }
                    .nkoVarsayilanYaziTipi()
                }
            } compactLeading: {
                Image(systemName: CanliMetin.ikon(durum))
                    .foregroundStyle(WidgetSabitleri.yesil)
            } compactTrailing: {
                CanliSayac(durum: durum, eskidi: eskidi)
                    .font(YaziTipi.stil(.caption2).weight(.semibold))
                    .frame(maxWidth: 48)
                    .nkoVarsayilanYaziTipi()
            } minimal: {
                Image(systemName: CanliMetin.ikon(durum))
                    .foregroundStyle(WidgetSabitleri.yesil)
            }
            .widgetURL(WidgetSabitleri.acilis)
            .keylineTint(WidgetSabitleri.yesil)
        }
    }
}

enum CanliMetin {
    static func ikon(_ d: NamazCanliNitelikleri.ContentState) -> String {
        switch d.tema {
        case "kabul": return "checkmark.circle.fill"
        case "cuma": return "building.columns.fill"
        case "nafile": return "sparkles"
        case "iftar": return "sunset.fill"
        case "sahur": return "moon.stars.fill"
        case "seri": return "flame.fill"
        default:
            if let v = d.kildimVakit { return WidgetMetin.ikon(v == "imsak" ? "sabah" : v) }
            return "timer"
        }
    }

    /// Kildim sonrasi son kare (`NamazCanliNitelikleri.kildimIleBitir`): sayac yerine dua.
    static func kabulMu(_ d: NamazCanliNitelikleri.ContentState) -> Bool { d.tema == "kabul" }

    static func hedef(_ d: NamazCanliNitelikleri.ContentState) -> Date {
        VakitSaglayici.tarih(d.hedefMs)
    }

    /// Alt satir CIZIM aninda arayuz dilinde (W5). `d.ad`/`d.baslik` JS'in yazdigi metindir
    /// (yazim anindaki dil); dil degisince JS etkinligi yeniden esitler. Rakamlar CIZIM aninda
    /// secilen sistemle (`WidgetMetin.rakam`; saat zaten `WidgetMetin.saat`'ten gelir).
    static func altSatir(_ d: NamazCanliNitelikleri.ContentState) -> String {
        let m = WidgetMetin.m
        if kabulMu(d) { return m.bicim(m.kabulAlt, ["ad": WidgetMetin.rakam(d.ad)]) }
        return m.bicim(d.tema == "vakit" ? m.cikisSaat : m.bitisSaat, ["saat": WidgetMetin.saat(d.hedefMs)])
    }

    /// Kart basligi: son karede (`kabul` temasi) yazilmis dua yerine cizim anindaki dilde dua.
    static func baslik(_ d: NamazCanliNitelikleri.ContentState) -> String {
        kabulMu(d) ? WidgetMetin.vm.kabulDuasi : WidgetMetin.rakam(d.baslik)
    }
}

/// Kalan sure (sistem cizer). Hedef gecmisse sabit metin — `timerInterval` alt siniri
/// ust sinirdan buyuk olamaz.
private struct CanliSayac: View {
    let durum: NamazCanliNitelikleri.ContentState
    let eskidi: Bool
    var body: some View {
        let hedef = CanliMetin.hedef(durum)
        if CanliMetin.kabulMu(durum) {
            Image(systemName: "checkmark")
                .foregroundStyle(WidgetSabitleri.yesil)
                .accessibilityLabel(WidgetMetin.vm.kilindi)
        } else if eskidi || hedef <= Date() {
            Text(WidgetMetin.m.bitti)
        } else {
            Text(timerInterval: Date()...hedef, countsDown: true)
                .monospacedDigit()
                .multilineTextAlignment(.trailing)
                // Sistem cizer: Arapcada secilen rakamla (yerel ayar), diger dillerde dokunulmaz.
                .rakamYerelAyari()
        }
    }
}

private struct CanliIlerleme: View {
    let durum: NamazCanliNitelikleri.ContentState
    var body: some View {
        let bas = VakitSaglayici.tarih(min(durum.baslangicMs, durum.hedefMs))
        ProgressView(
            timerInterval: bas...CanliMetin.hedef(durum),
            countsDown: false,
            label: { EmptyView() },
            currentValueLabel: { EmptyView() }
        )
        .tint(WidgetSabitleri.yesil)
    }
}

private struct CanliKildimDugmesi: View {
    let durum: NamazCanliNitelikleri.ContentState
    let eskidi: Bool
    var body: some View {
        if #available(iOS 17.0, *) {
            if !eskidi, let tarih = durum.kildimTarih, let vakit = durum.kildimVakit {
                Button(intent: KildimDugmesiIntent(tarih: tarih, vakit: vakit)) {
                    Label(WidgetMetin.vm.kildim, systemImage: "checkmark")
                        .font(YaziTipi.stil(.caption).weight(.semibold))
                }
                .tint(WidgetSabitleri.yesil)
                .accessibilityLabel(WidgetMetin.m.bicim(WidgetMetin.m.kildimErisim, ["ad": durum.ad]))
            }
        }
    }
}

private struct CanliKilitEkraniGorunumu: View {
    let durum: NamazCanliNitelikleri.ContentState
    let eskidi: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center, spacing: 10) {
                Image(systemName: CanliMetin.ikon(durum))
                    .font(.title3)
                    .foregroundStyle(WidgetSabitleri.yesil)
                VStack(alignment: .leading, spacing: 1) {
                    Text(CanliMetin.baslik(durum))
                        .font(YaziTipi.stil(.headline))
                        .foregroundStyle(.primary)
                        .lineLimit(1)
                    Text(eskidi ? WidgetMetin.m.vakitCikti : CanliMetin.altSatir(durum))
                        .font(YaziTipi.stil(.caption))
                        .foregroundStyle(.secondary)
                }
                Spacer(minLength: 8)
                CanliSayac(durum: durum, eskidi: eskidi)
                    .font(YaziTipi.stil(.title2, tasarim: .rounded).weight(.semibold))
                    .foregroundStyle(.primary)
                    .frame(maxWidth: 110, alignment: .trailing)
            }
            if !eskidi && !CanliMetin.kabulMu(durum) {
                HStack(spacing: 10) {
                    CanliIlerleme(durum: durum)
                    CanliKildimDugmesi(durum: durum, eskidi: eskidi)
                }
            }
        }
        .padding(16)
    }
}
