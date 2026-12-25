// Bildirim kareleri icin kucuk deneme uygulamasi (yalniz simulator; magazaya GIRMEZ).
// `ORNEK` ortam degiskenindeki tek bildirimi uygulamanin `iosGorunusu` ciktisiyla ayni
// alanlarla kurar: baslik, alt baslik, govde, ek resim ve "Kildim" kategorisi.
import SwiftUI
import UserNotifications

struct Ornek: Decodable {
    let baslik: String
    let altBaslik: String?
    let govde: String
    let resim: String
    let dugme: String?
}

func gonder() async {
    guard let ham = ProcessInfo.processInfo.environment["ORNEK"]?.data(using: .utf8) else { return }
    do {
        let ornek = try JSONDecoder().decode(Ornek.self, from: ham)
        let merkez = UNUserNotificationCenter.current()
        let izin = try await merkez.requestAuthorization(options: [.alert, .sound])
        merkez.removeAllDeliveredNotifications()
        if let dugme = ornek.dugme {
            let eylem = UNNotificationAction(identifier: "kildim", title: dugme, options: [.foreground])
            merkez.setNotificationCategories([
                UNNotificationCategory(identifier: "muhafiz", actions: [eylem], intentIdentifiers: []),
            ])
        }
        let icerik = UNMutableNotificationContent()
        icerik.title = ornek.baslik
        icerik.subtitle = ornek.altBaslik ?? ""
        icerik.body = ornek.govde
        icerik.sound = .default
        if ornek.dugme != nil { icerik.categoryIdentifier = "muhafiz" }
        if let adres = Bundle.main.url(forResource: ornek.resim, withExtension: "jpg") {
            icerik.attachments = [try UNNotificationAttachment(identifier: "resim", url: adres)]
        }
        let tetik = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
        try await merkez.add(UNNotificationRequest(identifier: UUID().uuidString, content: icerik, trigger: tetik))
        NSLog("ONIZLEME kuruldu izin=\(izin) ek=\(icerik.attachments.count)")
    } catch {
        NSLog("ONIZLEME HATA \(error)")
    }
}

@main
struct Onizleme: App {
    init() { Task { await gonder() } }
    var body: some Scene { WindowGroup { Color(white: 0.1).ignoresSafeArea() } }
}
