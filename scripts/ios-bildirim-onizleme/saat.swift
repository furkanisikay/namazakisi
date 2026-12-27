// Bilekteki bildirimin gercek gorunusu icin kucuk saat uygulamasi (yalniz simulator; magazaya GIRMEZ).
// Telefondan yonlenen bildirimi de ayni sistem ekrani cizer: baslik, alt baslik, govde, resim ve dugme.
import SwiftUI
import UserNotifications

func gonder() async {
    let o = ProcessInfo.processInfo.environment
    let merkez = UNUserNotificationCenter.current()
    guard (try? await merkez.requestAuthorization(options: [.alert, .sound])) == true else { return }
    let eylem = UNNotificationAction(identifier: "kildim", title: o["DUGME"] ?? "Kıldım", options: [])
    merkez.setNotificationCategories([UNNotificationCategory(identifier: "muhafiz", actions: [eylem], intentIdentifiers: [])])
    let icerik = UNMutableNotificationContent()
    icerik.title = o["BASLIK"] ?? ""
    icerik.subtitle = o["ALT"] ?? ""
    icerik.body = o["GOVDE"] ?? ""
    icerik.categoryIdentifier = "muhafiz"
    if let adres = Bundle.main.url(forResource: o["RESIM"], withExtension: "jpg"),
       let ek = try? UNNotificationAttachment(identifier: "resim", url: adres) { icerik.attachments = [ek] }
    let tetik = UNTimeIntervalNotificationTrigger(timeInterval: 15, repeats: false)
    try? await merkez.add(UNNotificationRequest(identifier: UUID().uuidString, content: icerik, trigger: tetik))
    NSLog("ONIZLEME saat kuruldu")
}

@main
struct SaatOnizleme: App {
    init() { Task { await gonder() } }
    var body: some Scene { WindowGroup { Color.black } }
}
