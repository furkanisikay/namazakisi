// Bildirim kareleri icin kucuk deneme uygulamasi (yalniz simulator; magazaya GIRMEZ).
// `ORNEK` ortam degiskenindeki tek bildirimi uygulamanin `iosGorunusu` ciktisiyla ayni
// alanlarla kurar: baslik, alt baslik, govde, ek resim ve "Kildim" kategorisi.
import SwiftUI
import UserNotifications

/// Uygulama on plandayken de bildirim listeye dussun (kilit ekraninda uygulama on plan sayilir).
final class Vekil: NSObject, UNUserNotificationCenterDelegate {
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        // Onceki ornegin gecikmis bildirimi bu ornegin karesine girmesin.
        guard notification.request.content.body == beklenenGovde else { return [] }
        // Betik bu dosyayi bekler: bant ekranda ~5 sn durur, erisilebilirlik agaci okumak ondan yavas.
        try? Data().write(to: URL.documentsDirectory.appendingPathComponent("geldi"))
        return [.banner, .list, .sound]
    }
}

let vekil = Vekil()
nonisolated(unsafe) var beklenenGovde = ""

struct Ornek: Decodable {
    let baslik: String
    let altBaslik: String?
    let govde: String
    let resim: String
    let dugme: String?
    /// "Kildim"in yanindaki ikinci dugme (cami bildiriminde "Cami degil").
    let dugme2: String?
    /// Verilirse resim paketten dogrudan eklenir (varsayilan: uygulamadaki gibi onbellek kopyasi).
    let paketten: Bool?
    /// Vaktin gecen yuzdesi (`iosBildirimGorunusu.ts` ekin adina yazar).
    let gecen: Int?
}

func ek(_ ornek: Ornek) throws -> [UNNotificationAttachment] {
    guard let adres = Bundle.main.url(forResource: ornek.resim, withExtension: "jpg") else { return [] }
    var url = adres
    if ornek.paketten != true {
        url = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).jpg")
        try FileManager.default.copyItem(at: adres, to: url)
    }
    return [try UNNotificationAttachment(identifier: ornek.resim + (ornek.gecen.map { "@\($0)" } ?? ""), url: url)]
}

func gonder() async {
    guard let ham = ProcessInfo.processInfo.environment["ORNEK"]?.data(using: .utf8) else { return }
    do {
        let ornek = try JSONDecoder().decode(Ornek.self, from: ham)
        beklenenGovde = ornek.govde
        let merkez = UNUserNotificationCenter.current()
        merkez.delegate = vekil
        let izin = try await merkez.requestAuthorization(options: [.alert, .sound])
        merkez.removeAllPendingNotificationRequests()
        merkez.removeAllDeliveredNotifications()
        if let dugme = ornek.dugme {
            let eylem = UNNotificationAction(identifier: "kildim", title: dugme, options: [.foreground])
            let ikinci = ornek.dugme2.map { UNNotificationAction(identifier: "ikinci", title: $0, options: [.foreground]) }
            merkez.setNotificationCategories([
                UNNotificationCategory(identifier: "muhafiz_category", actions: [eylem] + (ikinci.map { [$0] } ?? []), intentIdentifiers: []),
            ])
        }
        let icerik = UNMutableNotificationContent()
        icerik.title = ornek.baslik
        icerik.subtitle = ornek.altBaslik ?? ""
        icerik.body = ornek.govde
        icerik.sound = .default
        icerik.categoryIdentifier = ornek.dugme == nil ? "resimli_category" : "muhafiz_category"
        // Betik bandi acana dek yinelenir, kilitlenince kilit ekranina duser. Eki sistem tasidigi icin her istege taze kopya.
        for saniye in stride(from: 5.0, through: 205.0, by: 20.0) {
            let kopya = icerik.mutableCopy() as! UNMutableNotificationContent
            kopya.attachments = try ek(ornek)
            let tetik = UNTimeIntervalNotificationTrigger(timeInterval: saniye, repeats: false)
            try await merkez.add(UNNotificationRequest(identifier: UUID().uuidString, content: kopya, trigger: tetik))
        }
        let bekleyen = await merkez.pendingNotificationRequests().last?.content.attachments.first?.url
        NSLog("ONIZLEME kuruldu izin=\(izin) depo=\(bekleyen?.path ?? "YOK")")
    } catch {
        NSLog("ONIZLEME HATA \(error)")
    }
}

@main
struct Onizleme: App {
    init() { Task { await gonder() } }
    var body: some Scene { WindowGroup { Color(uiColor: .secondarySystemBackground).ignoresSafeArea() } }
}
