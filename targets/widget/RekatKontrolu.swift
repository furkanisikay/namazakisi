import AppIntents
import SwiftUI
import WidgetKit

/// Kontrol Merkezi / Eylem dugmesi "Rekat say" (Android `RekatKutusuServisi` ikizi). Adi arayuz
/// dilinde, uygulamanin yazdigi plandan gelir; plan yazilmadan once Turkcedir.
@available(iOS 18.0, *)
struct NamazRekatKontrolu: ControlWidget {
    var body: some ControlWidgetConfiguration {
        let ad = SiriDeposu.varsayilan.rekatMetni("say") ?? "Rekât say"
        StaticControlConfiguration(kind: "NamazRekatKontrolu") {
            ControlWidgetButton(action: RekatSayIntent()) {
                Label(ad, systemImage: "figure.mind.and.body")
            }
        }
        .displayName("\(ad)")
    }
}
