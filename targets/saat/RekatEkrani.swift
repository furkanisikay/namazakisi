#if NAMAZ_SAAT_REKAT
import CoreMotion
import HealthKit
import SwiftUI
import WatchKit

/**
 * Bilekte rekat sayma (yalniz deneme derlemesi, `plugins/withRekatDenemesi.js`). Karar iPhone ve
 * Android ile ortak `RekatOturumu`'ndadir. Ekran sonunce de olcum surmesi icin antrenman oturumu
 * acilir; Saglik'a kayit YAZILMAZ (kayit kurucusu yok).
 */
final class SaatRekat: NSObject, ObservableObject, HKWorkoutSessionDelegate {
    static let paylasilan = SaatRekat()

    @Published private(set) var oturum: RekatOturumu?
    @Published private(set) var rekat = 0
    @Published private(set) var sayiyor = false
    // shortcut: soru yalniz bellekte, Apple Watch sayimi denemeden cikinca telefondaki gibi kalici olmali.
    @Published private(set) var soru: String?
    private(set) var plan: RekatPlani?

    private let hareket = CMMotionManager()
    private let saglik = HKHealthStore()
    private var antrenman: HKWorkoutSession?
    private var tarih = ""
    private var vakit = ""
    private var sonAn = 0.0

    var sayar: Bool { hareket.isDeviceMotionAvailable }

    func planiOku() {
        guard let ham = SaatDeposu.varsayilan.yukHam()?.data(using: .utf8),
              let kok = try? JSONSerialization.jsonObject(with: ham) as? [String: Any],
              let r = kok["rekat"], let veri = try? JSONSerialization.data(withJSONObject: r) else { plan = nil; return }
        plan = RekatPlani.coz(String(data: veri, encoding: .utf8))
    }

    func basla() {
        planiOku()
        guard oturum == nil, sayar, let plan, let yuk = SaatDeposu.varsayilan.yuk(),
              let aktif = VakitKarari.aktifVakitBul(yuk.vakitAnlari, simdiMs: SaatDeposu.simdiMs()).aktif,
              let kayit = VakitKarari.kayitVakti(aktif.vakit) else { return }
        let bolumler = plan.bolumler(tarih: aktif.tarih, vakit: kayit)
        if bolumler.isEmpty { return }
        tarih = aktif.tarih
        vakit = kayit
        soru = nil
        sonAn = 0
        oturum = RekatOturumu(bolumler: bolumler, yer: .bilek, yalnizYanilinca: plan.yanilinca(kayit))
        antrenmaniAc()
        hareket.deviceMotionUpdateInterval = 1.0 / 50
        hareket.startDeviceMotionUpdates(to: .main) { [weak self] m, _ in if let m { self?.olcum(m) } }
        SaatBaglantisi.paylasilan.rekatBildir(sayiyor: true)
    }

    private func antrenmaniAc() {
        saglik.requestAuthorization(toShare: [HKObjectType.workoutType()], read: []) { [weak self] tamam, _ in
            DispatchQueue.main.async {
                guard let self, tamam, self.oturum != nil else { return }
                let y = HKWorkoutConfiguration()
                y.activityType = .mindAndBody
                y.locationType = .indoor
                self.antrenman = try? HKWorkoutSession(healthStore: self.saglik, configuration: y)
                self.antrenman?.delegate = self
                self.antrenman?.startActivity(with: Date())
            }
        }
    }

    /// watchOS ivmesi de yercekimi yonunde ve g birimindedir (bkz. `RekatTelefon.olcum`).
    private func olcum(_ m: CMDeviceMotion) {
        guard let o = oturum else { return }
        let fark = m.timestamp - sonAn
        let dt = sonAn == 0 || fark > 1 ? 0.02 : fark
        sonAn = m.timestamp
        let k = -9.81
        let c = o.ornek(
            dt, k * (m.gravity.x + m.userAcceleration.x), k * (m.gravity.y + m.userAcceleration.y),
            k * (m.gravity.z + m.userAcceleration.z), m.rotationRate.x, m.rotationRate.y, m.rotationRate.z)
        if let c { isle(c, o) }
    }

    private func isle(_ c: OturumCiktisi, _ o: RekatOturumu, elle: Bool = false) {
        titret(c.titresim)
        rekat = o.rekat
        sayiyor = o.sayiyor
        if c.farzTamam, let plan, plan.tamdaSor {
            soru = plan.metin("soru", vakit: vakit, n: plan.farzRekati(tarih: tarih, vakit: vakit))
        } else if c.farzTamam {
            let baslangic = SaatDeposu.simdiMs() - Int64((o.sure - o.farzBaslangic) * 1000)
            SaatBaglantisi.paylasilan.kildimKayit(tarih: tarih, vakit: vakit, baslangic: baslangic)
        }
        guard let son = c.son else { return }
        if !elle, son == .yarim || son == .fazla { soru = plan?.metin("soru", vakit: vakit, n: o.rekat) }
        kapat()
    }

    func durdur() {
        guard let o = oturum else { return }
        isle(o.bitir(), o, elle: true)
    }

    /// iPhone saymaya basladi: bu taraf sessizce birakir (ikisi birden saymaz).
    func esBasladi() {
        if oturum != nil { kapat(haberVer: false) }
    }

    private func kapat(haberVer: Bool = true) {
        hareket.stopDeviceMotionUpdates()
        antrenman?.end()
        antrenman = nil
        oturum = nil
        rekat = 0
        sayiyor = false
        if haberVer { SaatBaglantisi.paylasilan.rekatBildir(sayiyor: false) }
    }

    func soruKildim() {
        SaatBaglantisi.paylasilan.kildimKayit(tarih: tarih, vakit: vakit)
        soru = nil
    }

    func soruyuKapat() { soru = nil }

    private func titret(_ n: Int) {
        let tur: WKHapticType = n > 0 ? .start : n == RekatOturumu.bitti ? .success : .failure
        for d in RekatOturumu.desen(n) {
            DispatchQueue.main.asyncAfter(deadline: .now() + d.an * 1.3) { WKInterfaceDevice.current().play(tur) }
        }
    }

    func workoutSession(_ s: HKWorkoutSession, didChangeTo yeni: HKWorkoutSessionState, from eski: HKWorkoutSessionState, date: Date) {}
    func workoutSession(_ s: HKWorkoutSession, didFailWithError hata: Error) {}
}

struct RekatEkrani: View {
    @ObservedObject private var r = SaatRekat.paylasilan

    var body: some View {
        VStack(spacing: 10) {
            if let soru = r.soru {
                Text(soru).font(SaatYaziTipi.stil(.headline)).multilineTextAlignment(.center).minimumScaleFactor(0.6)
                Button(r.plan?.metin("kildim") ?? "") { r.soruKildim() }.tint(SaatGorunum.yesil)
                Button(role: .cancel) { r.soruyuKapat() } label: { Image(systemName: "xmark") }
            } else if r.oturum != nil {
                Text(r.sayiyor ? r.plan?.metin("rekat", n: r.rekat) ?? "" : r.plan?.metin("tekbir") ?? "")
                    .font(r.sayiyor ? SaatYaziTipi.boy(34, agirlik: .semibold, tasarim: .rounded) : SaatYaziTipi.stil(.body))
                    .multilineTextAlignment(.center)
                    .minimumScaleFactor(0.5)
                Button(r.plan?.metin("durdur") ?? "") { r.durdur() }
            } else {
                Image(systemName: "figure.mind.and.body").font(.system(size: 40)).foregroundStyle(SaatGorunum.yesil)
                Button(r.plan?.metin("say") ?? "") { r.basla() }
                    .tint(SaatGorunum.yesil)
                    .disabled(!r.sayar || r.plan == nil)
            }
        }
        .padding(.horizontal, 6)
        .navigationTitle(r.plan?.metin("say") ?? "")
        .containerBackground(SaatGorunum.yesil.opacity(0.22).gradient, for: .navigation)
        .onAppear { r.planiOku(); r.objectWillChange.send() }
    }
}
#endif
