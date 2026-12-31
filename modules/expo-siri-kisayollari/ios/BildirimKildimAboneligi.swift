import ExpoModulesCore
import ExpoMuhafizAlarmKit
import ExpoNotifications
import UIKit
import UserNotifications

/**
 * Bildirimdeki "Kildim" iPhone'da UYGULAMAYI ACMADAN islenir (Android `KildimOnayBildirimi`
 * + native kuyruk ikizi).
 *
 * NEDEN NATIVE: expo-notifications iOS'ta eylem yaniti icin arka plan gorevi kurmaz; dugme
 * `foreground` degilse sistem uygulamayi arka planda baslatir, yaniti teslim eder ve
 * `completionHandler` cagrilir cagrilmaz sureci askiya alabilir. JS paketi o arada
 * yuklenmeyebilir. Bu yuzden kayit, Siri/widget/alarm "Kildim"i ile AYNI kuyruga
 * (`SiriDeposu.kildimEkle`) senkron yazilir; JS kuyrugu acilis zincirinde ya da
 * `onSiriDegisikligi('kildim')` ile isler (kayit + puan + yeniden planlama).
 *
 * JS beklenmeden yapilanlar (ses susmali): vaktin bekleyen ve gosterilen muhafiz
 * bildirimleri (`muhafiz_<gun>_vakit_<vakit>`; plan + yatis) ve AlarmKit alarmlari kalkar,
 * 5 sn'lik sessiz "Allah kabul etsin" satiri gorunur ve kendiliginden kalkar.
 *
 * Delege `NotificationCenterManager`'a uygulama acilir acilmaz eklenir (JS'ten once);
 * `false` doner → yanit JS dinleyicisine de gider (uygulama aciksa ayni kayit; kuyruk ve
 * namaz kaydi ayni tarih+vakitte tekrar yazmaz).
 */
public class BildirimKildimAboneligi: ExpoAppDelegateSubscriber {
    public func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        NotificationCenterManager.shared.addDelegate(BildirimKildimDelegesi.paylasilan)
        return true
    }
}

final class BildirimKildimDelegesi: NotificationDelegate {
    static let paylasilan = BildirimKildimDelegesi()

    /// JS `BILDIRIM_SABITLERI.AKSIYONLAR.KILDIM`.
    static let kildimEylemi = "kildim_action"
    /// JS `BildirimServisi.KILDIM_TIPLERI` (farz vakti isaretleyen bildirimler).
    static let farzTipleri: Set<String> = ["muhafiz", "yatis", "muhasebe", "gunSonu"]
    static let nafileTurleri: Set<String> = ["kusluk", "evvabin", "teheccud"]
    static let gorunmeSn: TimeInterval = 5

    func didReceive(_ response: UNNotificationResponse, completionHandler: @escaping () -> Void) -> Bool {
        guard response.actionIdentifier == Self.kildimEylemi else { return false }
        isle(response.notification.request.content.userInfo)
        return false
    }

    private func isle(_ veri: [AnyHashable: Any]) {
        guard let tip = veri["tip"] as? String, let tarih = veri["tarih"] as? String,
              BildirimKildimKarari.gunMu(tarih) else { return }
        let depo = SiriDeposu.varsayilan

        if Self.farzTipleri.contains(tip) {
            guard let vakit = veri["vakit"] as? String, BildirimKildimKarari.kayitVaktiMi(vakit) else { return }
            depo.kildimEkle(tarih: tarih, vakit: vakit, kaynak: "bildirim", simdiMs: SiriDeposu.simdiMs())
            temizle(onek: AlarmKurallari.vakitOneki(tarih: tarih, vakit: vakit), onayVakti: vakit, tarih: tarih)
            return
        }

        // Nafile ve sahur bildirimindeki "Teheccudu kildim": FARZ kuyruguna ASLA girmez,
        // nafile susturma hafizasina (`NafileHatirlatmaServisi.alarmKildimleriniYaz`).
        let nafile: (tarih: String, tur: String)?
        if tip == "nafile", let tur = veri["tur"] as? String, Self.nafileTurleri.contains(tur) {
            nafile = (tarih, tur)
        } else if tip == "oruc_sahur", let dun = BildirimKildimKarari.oncekiGun(tarih) {
            // Teheccudun gunu gecesinin yatsisinin gunudur (JS `gunEkle(tarih, -1)`).
            nafile = (dun, "teheccud")
        } else {
            nafile = nil
        }
        guard let n = nafile else { return }
        depo.saatNafileKildimEkle(tarih: n.tarih, tur: n.tur)
        depo.saatUyandirmaDuyur()
        temizle(onek: AlarmKurallari.nafileOneki(tarih: n.tarih, tur: n.tur), onayVakti: nil, tarih: n.tarih)
    }

    /// Kalan bildirim + alarmlari kaldirir, farzda kisa onay gosterir. Uygulama arka planda
    /// uyandirildiysa sistem sureci askiya almasin diye arka plan gorevi icinde.
    private func temizle(onek: String, onayVakti: String?, tarih: String) {
        let uygulama = UIApplication.shared
        var gorev = UIBackgroundTaskIdentifier.invalid
        let bitir = {
            guard gorev != .invalid else { return }
            uygulama.endBackgroundTask(gorev)
            gorev = .invalid
        }
        gorev = uygulama.beginBackgroundTask(withName: "kildim-bildirim") { bitir() }

        SaatKoprusu.alarmKitYedekleriniIptalEt(AlarmDeposu.varsayilan.onekliKimlikler(onek))
        let merkez = UNUserNotificationCenter.current()
        merkez.getPendingNotificationRequests { bekleyen in
            let ids = bekleyen.map(\.identifier).filter { $0.hasPrefix(onek) }
            if !ids.isEmpty { merkez.removePendingNotificationRequests(withIdentifiers: ids) }
            merkez.getDeliveredNotifications { gosterilen in
                let ids = gosterilen.map(\.request.identifier).filter { $0.hasPrefix(onek) }
                if !ids.isEmpty { merkez.removeDeliveredNotifications(withIdentifiers: ids) }
                guard let vakit = onayVakti else {
                    DispatchQueue.main.async { bitir() }
                    return
                }
                self.onayGoster(merkez, tarih: tarih, vakit: vakit) {
                    DispatchQueue.main.async { bitir() }
                }
            }
        }
    }

    /// Sessiz, kisa "Ogle · Allah kabul etsin" (Android `KildimOnayBildirimi`). Izin yoksa
    /// ya da hata olursa sessizce vazgecilir: isaretleme zaten kuyruga yazildi.
    private func onayGoster(_ merkez: UNUserNotificationCenter, tarih: String, vakit: String, bitti: @escaping () -> Void) {
        let m = VakitMetinleri.dil(SiriDeposu.varsayilan.arayuzDili())
        let ad = m.ad(BildirimKildimKarari.widgetKodu(vakit))
        let icerik = UNMutableNotificationContent()
        icerik.title = ad.isEmpty ? m.kildim : ad
        icerik.body = VakitMetinleri.bicim(m.isaretlendi, ["ad": ad, "dua": m.kabulDuasi])
        icerik.sound = nil
        if #available(iOS 15.0, *) { icerik.interruptionLevel = .active }
        let kimlik = "kildim_onay_\(tarih)_\(vakit)"
        merkez.add(UNNotificationRequest(identifier: kimlik, content: icerik, trigger: nil)) { hata in
            guard hata == nil else { return bitti() }
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.gorunmeSn) {
                merkez.removeDeliveredNotifications(withIdentifiers: [kimlik])
                bitti()
            }
        }
    }
}
