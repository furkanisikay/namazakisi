import Foundation
import UIKit

/**
 * Uygulama simgesi serinin haliyle degisir (`SeriHali.simge`; simgeler `plugins/withSeriSimgeleri.js`).
 *
 * Apple'in acik API'si (`setAlternateIconName`) yalniz uygulama ON PLANDAYKEN calisir ve her
 * degisimde sistemin kendi "simge degisti" penceresini gosterir → yalniz hal gercekten
 * degistiyse cagrilir. Widget ise uygulama acilmadan degisir.
 */
enum SeriSimgesi {
    static func uygula() {
        DispatchQueue.main.async {
            let uygulama = UIApplication.shared
            guard uygulama.supportsAlternateIcons, uygulama.applicationState == .active,
                  let yuk = SiriDeposu.varsayilan.seri(),
                  let girdi = SeriKarari.simdiki(yuk.girisler, simdiMs: SiriDeposu.simdiMs()) else { return }
            let hedef = girdi.hal.simge
            guard uygulama.alternateIconName != hedef, hedef.map(simgeVar) ?? true else { return }
            uygulama.setAlternateIconName(hedef, completionHandler: nil)
        }
    }

    /// Pakette olmayan ad API'yi hataya dusurur (eklenti kapali yerel derleme).
    private static func simgeVar(_ ad: String) -> Bool {
        let simgeler = Bundle.main.object(forInfoDictionaryKey: "CFBundleIcons") as? [String: Any]
        let secenekler = simgeler?["CFBundleAlternateIcons"] as? [String: Any]
        return secenekler?[ad] != nil
    }
}
