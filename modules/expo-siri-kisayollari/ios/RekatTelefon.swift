#if os(iOS)
import AudioToolbox
import CoreHaptics
import CoreMotion
import UIKit
import UserNotifications

/**
 * iPhone'da rekat sayma — algilayici, titresim ve "Kildim" baglantisi (Android `RekatTelefon.kt`
 * + `RekatOlcer.kt` karsiligi). Karar `RekatOturumu`'ndadir.
 *
 * SINIR: iOS kilitli/arka plandaki uygulamaya hareket olcumu vermez. Uygulama ONDE kalir, yakinlik
 * algilayicisi cepte ekrani karartir (dokunma da kapanir). Ekran kilitlenir ya da uygulamadan
 * cikilirsa sayim DURUR ve bildirimle soylenir; sessizce eksik sayilmaz.
 *
 * KILITLI DENEME (`NAMAZ_KILITLI_SAYIM`, yalniz deneme derlemesi): iOS 26 antrenman oturumu kilitliyken
 * de olcum verebiliyor mu olculur. Magaza derlemesinde bu kod HIC derlenmez.
 *
 * Her sey ana is parcaciginda kosar (50 Hz hafif aritmetik; kilit gerekmez).
 */
final class RekatTelefon: NSObject {
    static let paylasilan = RekatTelefon()
    private static let g = 9.81

    /// JS'e giden durum: `{durum, soru}`.
    var degisti: (([String: Any]) -> Void)?

    private let hareket = CMMotionManager()
    private var oturum: RekatOturumu?
    private var plan: RekatPlani?
    private var tarih = ""
    private var vakit = ""
    private var sonAn = 0.0
    /// Cevap bekleyen soru kalicidir: uygulama bellekten atilsa da sayfada durur, uc saatte eskir.
    private var soru: [String: Any]? {
        get {
            guard let s = UserDefaults.standard.dictionary(forKey: "rekat_soru"), let an = s["an"] as? Double,
                  (0..<10_800).contains(Date().timeIntervalSince1970 - an) else { return nil }
            return s
        }
        set { UserDefaults.standard.set(newValue, forKey: "rekat_soru") }
    }
    /// Sayilip isaretlenen son vakit: telefon cepten cikinca sayfa sonucu gosterir.
    private var kabul: (an: Date, tarih: String, vakit: String)?
    private var gozlemciler: [NSObjectProtocol] = []
    private var motor: CHHapticEngine?

    #if targetEnvironment(simulator)
    /// Simulatorde algilayici yoktur: ekran turu kayitli namaz hareketini oynatir (`simulator-ozellik-cek.js`).
    private let ornekYolu = ProcessInfo.processInfo.environment["NAMAZ_REKAT_ORNEKLER"]
    private var besleme: Timer?
    var sayar: Bool { ornekYolu != nil }
    #else
    var sayar: Bool { hareket.isDeviceMotionAvailable }
    #endif

    func planYaz(_ json: String) { SiriDeposu.varsayilan.rekatPlaniYaz(json) }

    /// iPad'de yakinlik algilayicisi yoktur: acilamiyorsa `false` kalir.
    var yakinlikVar: Bool {
        let d = UIDevice.current
        if d.isProximityMonitoringEnabled { return true }
        d.isProximityMonitoringEnabled = true
        defer { d.isProximityMonitoringEnabled = false }
        return d.isProximityMonitoringEnabled
    }

    func basla() -> Bool {
        if oturum != nil { return true }
        let depo = SiriDeposu.varsayilan
        guard sayar, let plan = RekatPlani.coz(depo.rekatPlani()),
              let aktif = VakitKarari.aktifVakitBul(depo.cizelge()?.vakitler ?? [], simdiMs: SiriDeposu.simdiMs()).aktif,
              let kayit = VakitKarari.kayitVakti(aktif.vakit) else { return false }
        let bolumler = plan.bolumler(tarih: aktif.tarih, vakit: kayit)
        if bolumler.isEmpty { return false }
        self.plan = plan
        tarih = aktif.tarih
        vakit = kayit
        soru = nil
        durduBildiriminiKaldir()
        sonAn = 0
        let yakinlik = yakinlikVar
        oturum = RekatOturumu(bolumler: bolumler, yer: .cep, yalnizYanilinca: plan.yanilinca(kayit), yakinlikVar: yakinlik)

        UIApplication.shared.isIdleTimerDisabled = true
        UIDevice.current.isProximityMonitoringEnabled = yakinlik
        dinle(UIDevice.proximityStateDidChangeNotification) { [weak self] in self?.oturum?.yakinlik(UIDevice.current.proximityState) }
        dinle(UIApplication.didEnterBackgroundNotification) { [weak self] in self?.arkaPlanaGecti() }
        motoruKur()
        #if NAMAZ_KILITLI_SAYIM
        KilitliDeneme.paylasilan.basla()
        #endif
        #if targetEnvironment(simulator)
        ornekleriOynat()
        #else
        hareket.deviceMotionUpdateInterval = 1.0 / 50
        hareket.startDeviceMotionUpdates(to: .main) { [weak self] m, _ in if let m { self?.olcum(m) } }
        #endif
        SaatKoprusu.paylasilan.rekatBildir(sayiyor: true)
        haberVer()
        return true
    }

    private func dinle(_ ad: Notification.Name, _ yap: @escaping () -> Void) {
        gozlemciler.append(NotificationCenter.default.addObserver(forName: ad, object: nil, queue: .main) { _ in yap() })
    }

    #if targetEnvironment(simulator)
    private func ornekleriOynat() {
        guard let yol = ornekYolu, let ham = FileManager.default.contents(atPath: yol),
              let kok = try? JSONSerialization.jsonObject(with: ham) as? [String: Any],
              let kayit = (kok["ornekler"] as? [[String: Any]])?.first(where: { $0["ad"] as? String == "cep-3-2" }),
              let veri = (kayit["veri"] as? String).flatMap({ Data(base64Encoded: $0) }) else { return }
        let b = [UInt8](veri)
        let deger = { (i: Int, k: Int) -> Double in
            let j = i * 12 + k * 2
            return Double(Int16(bitPattern: UInt16(b[j]) | UInt16(b[j + 1]) << 8)) / (k < 3 ? 1000 : 2000)
        }
        let bas = Date()
        var i = -1
        besleme = Timer.scheduledTimer(withTimeInterval: 0.02, repeats: true) { [weak self] _ in
            // Ilk 5 sn bekler: cebe koyma ani.
            let hedef = min(b.count / 12 - 1, Int((Date().timeIntervalSince(bas) - 5) * 50))
            repeat {
                guard let self, let o = self.oturum else { return }
                if hedef > i { i += 1 }
                let n = max(0, i)
                if let c = o.ornek(0.02, deger(n, 0), deger(n, 1), deger(n, 2), deger(n, 3), deger(n, 4), deger(n, 5)) { self.isle(c, o) }
            } while i < hedef
        }
    }
    #endif

    /// iOS ivmesi yercekimi yonundedir ve g birimindedir; cekirdek Android isaretini (yukari, m/s²) bekler.
    private func olcum(_ m: CMDeviceMotion) {
        guard let o = oturum else { return }
        let fark = m.timestamp - sonAn
        let dt = sonAn == 0 || fark > 1 ? 0.02 : fark
        sonAn = m.timestamp
        let k = -Self.g
        let c = o.ornek(
            dt, k * (m.gravity.x + m.userAcceleration.x), k * (m.gravity.y + m.userAcceleration.y),
            k * (m.gravity.z + m.userAcceleration.z), m.rotationRate.x, m.rotationRate.y, m.rotationRate.z)
        if let c { isle(c, o) }
    }

    private func isle(_ c: OturumCiktisi, _ o: RekatOturumu, sorma: Bool = false) {
        if c.titresim != 0 { titret(c.titresim, plan?.titresimGucu ?? .orta) }
        let simdi = SiriDeposu.simdiMs()
        if c.farzTamam, plan?.tamdaSor == true {
            soruYaz(plan?.farzRekati(tarih: tarih, vakit: vakit) ?? 0, tam: true)
        } else if c.farzTamam {
            kabul = (Date(), tarih, vakit)
            SiriDeposu.varsayilan.kildimEkle(
                tarih: tarih, vakit: vakit, kaynak: SiriDeposu.rekatTelefonKaynagi, simdiMs: simdi,
                baslangic: simdi - Int64((o.sure - o.farzBaslangic) * 1000))
        }
        guard let son = c.son else { haberVer(); return }
        if !sorma, son == .yarim || son == .fazla {
            soruYaz(o.rekat, tam: false)
        }
        // Son titresim bitmeden motor kapanmasin.
        kapat(gecikme: c.titresim == 0 ? 0 : 2.5)
    }

    /// `tam`: sayim eksiksizdi, kisi sorulmasini istedi.
    private func soruYaz(_ rekat: Int, tam: Bool) {
        soru = ["rekat": rekat, "tarih": tarih, "vakit": vakit, "tam": tam, "an": Date().timeIntervalSince1970]
    }

    func durdur() {
        guard let o = oturum else { return }
        isle(o.bitir(), o, sorma: true)
    }

    /// Saat saymaya basladi: bu taraf sessizce birakir (ikisi birden saymaz).
    func esBasladi() {
        if oturum != nil { kapat(gecikme: 0, saateBildir: false) }
    }

    private func kapat(gecikme: Double, saateBildir: Bool = true) {
        #if targetEnvironment(simulator)
        besleme?.invalidate()
        #else
        hareket.stopDeviceMotionUpdates()
        #endif
        oturum = nil
        gozlemciler.forEach(NotificationCenter.default.removeObserver)
        gozlemciler = []
        UIDevice.current.isProximityMonitoringEnabled = false
        UIApplication.shared.isIdleTimerDisabled = false
        #if NAMAZ_KILITLI_SAYIM
        KilitliDeneme.paylasilan.bitir()
        #endif
        if saateBildir { SaatKoprusu.paylasilan.rekatBildir(sayiyor: false) }
        let eski = motor
        motor = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + gecikme) { eski?.stop() }
        haberVer()
    }

    private func arkaPlanaGecti() {
        guard let o = oturum else { return }
        #if NAMAZ_KILITLI_SAYIM
        if KilitliDeneme.paylasilan.suruyor { return }
        #endif
        let metin = plan?.metin("kilitlendi") ?? ""
        let baslik = plan?.metin("baslik") ?? ""
        let c = o.bitir()
        isle(c, o)
        if c.farzTamam || c.son == .tamam { return }
        let icerik = UNMutableNotificationContent()
        icerik.title = baslik
        icerik.body = metin
        icerik.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "rekat_durdu", content: icerik, trigger: nil))
    }

    // MARK: - Durum

    func yuk() -> [String: Any] {
        var y: [String: Any] = [:]
        if let o = oturum {
            y["durum"] = [
                "otomatik": false, "tarih": tarih, "vakit": vakit, "sayiyor": o.sayiyor,
                "rekat": o.rekat, "beklenen": o.beklenen, "farz": o.farzda,
            ] as [String: Any]
        }
        if let soru, let t = soru["tarih"] as? String, let v = soru["vakit"] as? String,
           SiriDeposu.varsayilan.kilinanlar()[t]?.contains(v == "imsak" ? "sabah" : v) != true { y["soru"] = soru }
        if let kabul, Date().timeIntervalSince(kabul.an) < 1800 {
            let farz = plan?.farzRekati(tarih: kabul.tarih, vakit: kabul.vakit) ?? 0
            y["kabul"] = ["tarih": kabul.tarih, "vakit": kabul.vakit, "rekat": farz] as [String: Any]
        }
        return y
    }

    /// Kisi soruyu cevapladi ya da isareti geri aldi.
    func soruyuKapat() { soru = nil; kabul = nil; durduBildiriminiKaldir(); haberVer() }

    private func durduBildiriminiKaldir() {
        UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: ["rekat_durdu"])
    }

    private func haberVer() { degisti?(yuk()) }

    // MARK: - Titresim (sessizde de hissedilir, ses cikarmaz)

    private func motoruKur() {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics, let m = try? CHHapticEngine() else { return }
        m.playsHapticsOnly = true
        m.isAutoShutdownEnabled = false
        m.resetHandler = { [weak m] in try? m?.start() }
        try? m.start()
        motor = m
    }

    private var denemeNo = 0

    /// Ayar ekrani: secilen titresimi bir kez hissettirir.
    func dene(_ n: Int, guc: String) {
        if motor == nil { motoruKur() }
        titret(n, TitresimGucu(rawValue: guc) ?? .orta)
        denemeNo += 1
        let no = denemeNo
        DispatchQueue.main.asyncAfter(deadline: .now() + 3.5) { [weak self] in
            guard let self, self.denemeNo == no, self.oturum == nil else { return }
            self.motor?.stop()
            self.motor = nil
        }
    }

    private func titret(_ n: Int, _ guc: TitresimGucu) {
        let desen = RekatOturumu.desen(n, guc: guc)
        if UIApplication.shared.applicationState != .background, let motor {
            let olaylar = desen.map {
                CHHapticEvent(eventType: .hapticContinuous, parameters: [
                    CHHapticEventParameter(parameterID: .hapticIntensity, value: guc.siddet),
                    CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.5),
                ], relativeTime: $0.an, duration: $0.sure)
            }
            do {
                try motor.start()
                try motor.makePlayer(with: CHHapticPattern(events: olaylar, parameters: [])).start(atTime: CHHapticTimeImmediate)
                return
            } catch {
                // Motor alinmissa sistem titresimine dusulur.
            }
        }
        for i in desen.indices {
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.75) { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }
        }
    }
}

#if NAMAZ_KILITLI_SAYIM
import HealthKit

/// Deneme: antrenman oturumu acikken kilitli iPhone olcum veriyor mu. Saglik'a hicbir sey YAZILMAZ
/// (kayit kurucusu yok). Magazaya sormadan konmaz.
final class KilitliDeneme {
    static let paylasilan = KilitliDeneme()
    private let depo = HKHealthStore()
    private var oturum: Any?
    /// Oturum temsilciyi zayif tutar.
    private var temsilci: Any?
    fileprivate(set) var suruyor = false

    func basla() {
        guard #available(iOS 26.0, *), HKHealthStore.isHealthDataAvailable() else { return }
        depo.requestAuthorization(toShare: [HKObjectType.workoutType()], read: []) { [weak self] tamam, _ in
            DispatchQueue.main.async {
                guard let self, tamam, RekatTelefon.paylasilan.yuk()["durum"] != nil else { return }
                let y = HKWorkoutConfiguration()
                y.activityType = .mindAndBody
                y.locationType = .indoor
                guard let o = try? HKWorkoutSession(healthStore: self.depo, configuration: y) else { return }
                let t = KilitliTemsilci()
                o.delegate = t
                self.temsilci = t
                o.startActivity(with: Date())
                self.oturum = o
                self.suruyor = true
            }
        }
    }

    func bitir() {
        if #available(iOS 26.0, *) { (oturum as? HKWorkoutSession)?.end() }
        oturum = nil
        temsilci = nil
        suruyor = false
    }
}

/// Ayri sinif: protokol iOS 17 ister, uygulama 16.4'e kadar iner.
@available(iOS 17.0, *)
private final class KilitliTemsilci: NSObject, HKWorkoutSessionDelegate {
    func workoutSession(_ s: HKWorkoutSession, didChangeTo yeni: HKWorkoutSessionState, from eski: HKWorkoutSessionState, date: Date) {}
    func workoutSession(_ s: HKWorkoutSession, didFailWithError hata: Error) { DispatchQueue.main.async { KilitliDeneme.paylasilan.suruyor = false } }
}
#endif
#endif
