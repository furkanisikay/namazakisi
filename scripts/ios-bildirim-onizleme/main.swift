// Bildirim kareleri icin kucuk deneme uygulamasi (yalniz simulator; magazaya GIRMEZ).
// `ORNEK` ortam degiskenindeki tek bildirimi uygulamanin `iosGorunusu` ciktisiyla ayni
// alanlarla kurar: baslik, alt baslik, govde, ek resim ve "Kildim" kategorisi.
import SwiftUI
import QuickLookThumbnailing
import UserNotifications

/// Uygulama on plandayken de bildirim listeye dussun (kilit ekraninda uygulama on plan sayilir).
final class Vekil: NSObject, UNUserNotificationCenterDelegate {
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }
}

let vekil = Vekil()

struct Ornek: Decodable {
    let baslik: String
    let altBaslik: String?
    let govde: String
    let resim: String
    let dugme: String?
    /// Verilirse resim paketten dogrudan eklenir (varsayilan: uygulamadaki gibi onbellek kopyasi).
    let paketten: Bool?
    /// Ek dosyasinin turu (varsayilan jpg).
    let tur: String?
}

/// Bildirimin kucuk resmini sistem QuickLook'a cizdirir; bu ortamda o servis calisiyor mu, gunluge yazilir.
func kucukResimDene(_ url: URL) async {
    let istek = QLThumbnailGenerator.Request(fileAt: url, size: CGSize(width: 60, height: 60), scale: 3, representationTypes: .thumbnail)
    do {
        let r = try await QLThumbnailGenerator.shared.generateBestRepresentation(for: istek)
        NSLog("ONIZLEME kucukresim TAMAM \(r.uiImage.size)")
    } catch {
        NSLog("ONIZLEME kucukresim HATA \(error)")
    }
}

func gonder() async {
    guard let ham = ProcessInfo.processInfo.environment["ORNEK"]?.data(using: .utf8) else { return }
    do {
        let ornek = try JSONDecoder().decode(Ornek.self, from: ham)
        let merkez = UNUserNotificationCenter.current()
        merkez.delegate = vekil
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
            await kucukResimDene(adres)
            var url = adres
            if ornek.paketten != true {
                url = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).\(ornek.tur ?? "jpg")")
                if ornek.tur == "png" {
                    try UIImage(contentsOfFile: adres.path)?.pngData()?.write(to: url)
                } else {
                    try FileManager.default.copyItem(at: adres, to: url)
                }
            }
            icerik.attachments = [try UNNotificationAttachment(identifier: "resim", url: url)]
        }
        let tetik = UNTimeIntervalNotificationTrigger(timeInterval: 14, repeats: false)
        try await merkez.add(UNNotificationRequest(identifier: UUID().uuidString, content: icerik, trigger: tetik))
        let bekleyen = await merkez.pendingNotificationRequests().last?.content.attachments.first?.url
        NSLog("ONIZLEME kuruldu izin=\(izin) ek=\(icerik.attachments.count) depo=\(bekleyen?.path ?? "YOK")")
    } catch {
        NSLog("ONIZLEME HATA \(error)")
    }
}

@main
struct Onizleme: App {
    init() { Task { await gonder() } }
    var body: some Scene { WindowGroup { Color(white: 0.1).ignoresSafeArea() } }
}
