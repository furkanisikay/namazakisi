import SwiftUI
import UIKit
import WidgetKit

// KEDILI ANA EKRAN WIDGET'I (orta boy): Android `NamazKediWidget` ikizi.
//
// Solda vaktin isiginda kedi (vakit kilininca seccadeli oda), sagda namazda soylenen gunun sozu,
// kalan sure ve "Kildim". Seri ya da sayi gostermez. Resimler Android'in `drawable-nodpi`
// dosyalaridir; eklenti (`withNamazWidget`, `KEDI_RESIMLERI`) uzantiya kopyalar.

/// Ana ekrandaki sahnenin renkleri (`SAHNE_RENKLERI`): resmin yaninda temadan bagimsiz koyu zemin.
private enum KediRenk {
    static let zemin = Color(red: 0x0B / 255.0, green: 0x10 / 255.0, blue: 0x20 / 255.0)
    static let altin = Color(red: 0xF4 / 255.0, green: 0xCD / 255.0, blue: 0x84 / 255.0)
}

struct NamazKediWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NamazKediWidget", provider: VakitSaglayici()) { girdi in
            KediGorunumu(girdi: girdi)
                .nkoVarsayilanYaziTipi()
                .rakamYerelAyari()
                .widgetURL(WidgetSabitleri.acilis)
        }
        .configurationDisplayName(WidgetMetin.m.galeriAdi)
        .description(WidgetMetin.m.galeriAciklama)
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

private struct KediGorunumu: View {
    let girdi: VakitGirdisi

    private var aktif: SiriVakitAni? { girdi.gorunum?.aktif }
    private var giris: SiriVakitAni? { aktif ?? girdi.gorunum?.sonraki }
    private var bekliyor: Bool { aktif != nil && girdi.gorunum?.kilindi == false }

    private var resimAdi: String {
        let kod = giris?.vakit ?? "ogle"
        if bekliyor { return "widget_kedi_\(kod)" }
        return kod == "ogle" || kod == "ikindi" ? "widget_kedi_oda_gunduz" : "widget_kedi_oda_gece"
    }

    var body: some View {
        GeometryReader { alan in
            HStack(spacing: 0) {
                resim
                    .frame(width: alan.size.width * 0.4, height: alan.size.height)
                    .clipped()
                    .overlay(alignment: .trailing) {
                        LinearGradient(colors: [KediRenk.zemin.opacity(0), KediRenk.zemin], startPoint: .leading, endPoint: .trailing)
                            .frame(width: 40)
                    }
                    .accessibilityHidden(true)
                metin
                    .padding(EdgeInsets(top: 14, leading: 8, bottom: 14, trailing: 16))
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        }
        .kediZemini()
    }

    @ViewBuilder private var resim: some View {
        if let yol = Bundle.main.path(forResource: resimAdi, ofType: "webp"), let gorsel = UIImage(contentsOfFile: yol) {
            Image(uiImage: gorsel).resizable().scaledToFill()
        } else {
            KediRenk.zemin
        }
    }

    private var metin: some View {
        VStack(alignment: .leading, spacing: 4) {
            if let soz = girdi.soz {
                Text(soz.an)
                    .font(YaziTipi.stil(.caption))
                    .foregroundStyle(KediRenk.altin)
                    .lineLimit(1)
                Text(soz.anlam)
                    .font(YaziTipi.stil(.headline))
                    .foregroundStyle(.white)
                    .minimumScaleFactor(0.55)
            } else if giris == nil {
                Text(girdi.veriEski ? WidgetMetin.m.veriEski : WidgetMetin.m.konumYok)
                    .font(YaziTipi.stil(.headline))
                    .foregroundStyle(.white)
                    .minimumScaleFactor(0.6)
            }
            Spacer(minLength: 4)
            if let giris {
                HStack(spacing: 8) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(aktif == nil
                            ? WidgetMetin.m.bicim(WidgetMetin.m.siradakiAdSaat, ["ad": WidgetMetin.ad(giris.vakit), "saat": WidgetMetin.saat(giris.ms)])
                            : WidgetMetin.ad(giris.vakit))
                            .font(YaziTipi.stil(.caption))
                            .foregroundStyle(.white.opacity(0.85))
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                        Text(timerInterval: girdi.date...VakitSaglayici.tarih(max(hedefMs, SiriDeposu.simdiMs(girdi.date))), countsDown: true)
                            .font(YaziTipi.stil(.subheadline))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    if bekliyor, let aktif, let kayit = VakitKarari.kayitVakti(aktif.vakit) {
                        KildimDugmesi(tarih: aktif.tarih, kayitVakti: kayit, ad: WidgetMetin.ad(aktif.vakit), renk: KediRenk.altin)
                            .fixedSize()
                    } else if aktif != nil {
                        Image(systemName: "checkmark.circle.fill")
                            .foregroundStyle(KediRenk.altin)
                            .accessibilityLabel(WidgetMetin.vm.kilindi)
                    }
                }
            }
        }
    }

    /// Aktif vaktin cikisi; gunes ile ogle arasinda siradaki vaktin girisi.
    private var hedefMs: Int64 { girdi.gorunum?.bitisMs ?? giris?.ms ?? 0 }
}

private extension View {
    @ViewBuilder func kediZemini() -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { KediRenk.zemin }
        } else {
            background(KediRenk.zemin)
        }
    }
}
