import AppIntents
import SwiftUI
import UIKit
import WidgetKit

// AKILLI DESTE KARTI: vaktin gokyuzu, kalan sure ve tek dokunus "Kildim". Uzanti cizer; saat
// uygulamasi yalniz simulator karesinde cizer (ayni gorunum denetlenebilsin diye ortaktir).

func sahneResmi(_ dosya: String) -> Image { Image(uiImage: UIImage(named: dosya) ?? UIImage()) }

struct DesteKarti: View {
    let ad: String
    let simge: String
    let renk: Color
    let simdi: Date
    let bitis: Date
    /// "çıkış 16:00"
    let alt: String
    let kildim: SaatIstek
    let kildimAciklama: String
    /// Kadranda dugme calismaz (dokunus uygulamayi acar) → yalniz destede cizilir.
    let dugme: Bool

    var body: some View {
        HStack(spacing: 6) {
            VStack(alignment: .leading, spacing: 0) {
                Label(ad, systemImage: simge)
                    .font(SaatYaziTipi.stil(.headline))
                    .foregroundStyle(renk)
                    .widgetAccentable()
                Text(timerInterval: min(simdi, bitis)...bitis, countsDown: true)
                    .font(SaatYaziTipi.stil(.title2, tasarim: .rounded).weight(.semibold))
                    .monospacedDigit()
                Text(alt).font(SaatYaziTipi.stil(.caption2)).opacity(0.85)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .frame(maxWidth: .infinity, alignment: .leading)
            if dugme {
                Button(intent: SaatNiyeti(kildim)) {
                    Image(systemName: "checkmark")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(Color(.sRGB, red: 0.02, green: 0.13, blue: 0.04))
                        .frame(width: 44, height: 44)
                        .background(Color(.sRGB, red: 0.4, green: 0.73, blue: 0.42), in: Circle())
                }
                .buttonStyle(.plain)
                .parmakKisayolu()
                .accessibilityLabel(kildimAciklama)
            }
        }
        .foregroundStyle(.white)
    }
}

/// Kartin zemini: KAYIT kodundaki vaktin gokyuzu, yazi tarafi koyu.
struct DesteZemini: View {
    let gokyuzu: String

    var body: some View {
        let koyu = Color(.sRGB, red: 0.02, green: 0.035, blue: 0.09)
        Color.clear
            .overlay { sahneResmi("sahne_\(gokyuzu).jpg").resizable().scaledToFill() }
            .overlay { LinearGradient(colors: [koyu.opacity(0.65), koyu.opacity(0.2)], startPoint: .leading, endPoint: .trailing) }
            .clipped()
    }
}
