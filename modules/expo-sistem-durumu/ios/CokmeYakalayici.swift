import Foundation
import MetricKit
import UIKit

/// Uygulamanın kendiliğinden kapanmasını TELEFONDA yazar; hiçbir şey göndermez.
///
/// Kaynak MetricKit: iOS, kapanma tanısını bir sonraki açılışta teslim eder. Tanı kişinin o
/// sırada uygulamaya bakıp bakmadığını söylemez → uygulama öndeyken bir işaret tutulur;
/// kişi uygulamayı arka plana alıp kapattıysa işaret düşmüştür ve kapanma sorulmaz.
final class CokmeYakalayici: NSObject, MXMetricManagerSubscriber {
  static let ortak = CokmeYakalayici()

  private let depo = UserDefaults.standard
  private let kayitAnahtari = "namazakisi.kapanmalar"
  private let onPlanAnahtari = "namazakisi.onPlanda"
  private let kilit = NSLock()
  private var kuruldu = false
  private var oncekiOnPlanda = false

  func kur() {
    kilit.lock()
    defer { kilit.unlock() }
    if kuruldu { return }
    kuruldu = true
    oncekiOnPlanda = depo.bool(forKey: onPlanAnahtari)
    depo.set(false, forKey: onPlanAnahtari)
    let merkez = NotificationCenter.default
    merkez.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [depo, onPlanAnahtari] _ in
      depo.set(true, forKey: onPlanAnahtari)
    }
    for ad in [UIApplication.didEnterBackgroundNotification, UIApplication.willTerminateNotification] {
      merkez.addObserver(forName: ad, object: nil, queue: .main) { [depo, onPlanAnahtari] _ in
        depo.set(false, forKey: onPlanAnahtari)
      }
    }
    DispatchQueue.main.async {
      // Modül ilk etkinleşmeden SONRA kurulduysa o bildirim kaçmıştır.
      if UIApplication.shared.applicationState == .active { self.depo.set(true, forKey: self.onPlanAnahtari) }
      MXMetricManager.shared.add(self)
    }
  }

  func didReceive(_ payloads: [MXMetricPayload]) {}

  func didReceive(_ payloads: [MXDiagnosticPayload]) {
    let yeniler: [[String: Any]] = payloads.flatMap { yuk -> [[String: Any]] in
      (yuk.crashDiagnostics ?? []).map { tani -> [String: Any] in
        let yigin = String(data: tani.callStackTree.jsonRepresentation(), encoding: .utf8) ?? ""
        let mesaj = [
          tani.terminationReason,
          tani.exceptionType.map { "exception \($0)" },
          tani.signal.map { "signal \($0)" },
        ].compactMap { $0 }.joined(separator: ", ")
        return [
          "tur": "kapanma",
          "zaman": yuk.timeStampEnd.timeIntervalSince1970 * 1000,
          "mesaj": String(mesaj.prefix(500)),
          "yigin": String(yigin.prefix(4000)),
          "onPlanda": oncekiOnPlanda,
          "surum": tani.applicationVersion,
        ]
      }
    }
    if yeniler.isEmpty { return }
    kilit.lock()
    let mevcut = depo.array(forKey: kayitAnahtari) as? [[String: Any]] ?? []
    depo.set(Array((mevcut + yeniler).suffix(5)), forKey: kayitAnahtari)
    kilit.unlock()
  }

  /// Yazılmış kayıtlar; okunan silinir.
  func al() -> [[String: Any]] {
    kilit.lock()
    defer { kilit.unlock() }
    let kayitlar = depo.array(forKey: kayitAnahtari) as? [[String: Any]] ?? []
    depo.removeObject(forKey: kayitAnahtari)
    return kayitlar
  }
}
