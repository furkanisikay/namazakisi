import AppIntents
import SwiftUI

// KART, KADRAN VE DENETIM MERKEZI → SAAT UYGULAMASI.
//
// "Kildim" uzanti surecinde YAZILMAZ: telefona giden yol (WatchConnectivity) ve bekleyenlerin
// tek yazicisi uygulamadir. `openAppWhenRun` uygulamayi one getirir ve niyeti ORADA calistirir;
// kisi duayi ve "Geri al"i gorur.
struct SaatNiyeti: AppIntent {
    static var title: LocalizedStringResource = "Namaz Akışı"
    static var isDiscoverable = false
    static var openAppWhenRun = true
    static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    @Parameter(title: "Namaz Akışı")
    var adres: String

    init() {}
    init(_ istek: SaatIstek?) { adres = istek?.adres ?? "" }

    @MainActor
    func perform() async throws -> some IntentResult {
        SaatYonlendirici.paylasilan.istek = SaatIstek(adres)
        return .result()
    }
}

/// Bekleyen istek; ana ekran okuyup siler.
final class SaatYonlendirici: ObservableObject {
    static let paylasilan = SaatYonlendirici()
    @Published var istek: SaatIstek?
}

extension View {
    /// Iki parmagi iki kez birlestirme (watchOS 11, Series 9 ve sonrasi): ekrandaki ana dugme.
    @ViewBuilder func parmakKisayolu(_ acik: Bool = true) -> some View {
        if #available(watchOS 11.0, *) {
            handGestureShortcut(.primaryAction, isEnabled: acik)
        } else {
            self
        }
    }
}
