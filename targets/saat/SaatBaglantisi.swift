import Foundation
import WatchConnectivity
import WidgetKit

// APPLE WATCH ↔ IPHONE BAGLANTISI — saat tarafi (issue #285).
//
//  - iPhone → saat: `updateApplicationContext` ("son durum"; kuyruk degil). Yuk Wear OS
//    saatine giden yukun AYNISIDIR; `SaatDeposu.yeniYukuIsle` yalniz gecerli yuku saklar.
//  - saat → iPhone: "Kildim" (`SaatIletisi.kildimIletisi`). Telefon erisilebilirse
//    `sendMessage` (iPhone uygulamasini arka planda uyandirir, aninda islenir), degilse
//    `transferUserInfo` (kuyruklu, sistem teslimi garanti eder). Telefon ayni tarih+vakit
//    iki kez gelirse kuyrukta TEK tutar.
//    Sisteme verilemeden uygulama kapanirsa kayit depoda isaretli kalir, sonraki
//    etkinlesmede gider (`SaatDeposu.teslimBekleyenler`).
//  - Gonderilen "Kildim" yuk onu tasiyana kadar IYIMSER gosterilir (`SaatBekleyen`).
//  - saat → iPhone: sessiz uyandirma cevabi (`SaatIletisi.uyandirmaIletisi`) — telefon
//    yedegini iptal eder; ayni kuyruklu/anlik teslim yolu.
//
// Her degisiklikten sonra komplikasyonlar tazelenir (`reloadAllTimelines`).
final class SaatBaglantisi: NSObject, ObservableObject, WCSessionDelegate, @unchecked Sendable {
    static let paylasilan = SaatBaglantisi()

    /// Gorunumleri yeniden cizdirmek icin sayac (degeri anlamsiz).
    @Published private(set) var yenileme = 0
    /// Telefon ulasilabilir degil: isaret saatte bekler, ana ekrandaki kucuk simge bunu soyler.
    @Published private(set) var telefonUzakta = SaatSimulatorTohumu.telefonUzakta

    private let depo = SaatDeposu.varsayilan
    private let kilit = NSLock()
    /// Oturum etkinlesmeden once istenen iletiler (etkinlesince gonderilir).
    private var bekleyenIletiler: [[String: Any]] = []

    func baslat() {
        guard WCSession.isSupported() else { return }
        let oturum = WCSession.default
        if oturum.delegate !== self { oturum.delegate = self }
        if oturum.activationState != .activated { oturum.activate() }
    }

    /// Arka plan gorevi: oturum etkinlesip bekleyen teslimler bitene kadar (en cok ~10 sn).
    func bekleyenTeslimleriBekle() async {
        baslat()
        for _ in 0..<40 {
            let oturum = WCSession.default
            if oturum.activationState == .activated && !oturum.hasContentPending { break }
            try? await Task.sleep(nanoseconds: 250_000_000)
        }
    }

    /**
     * "Kildim": karar dokunus aninda YENIDEN degerlendirilir (onay penceresi acikken vakit
     * degismis olabilir — Siri ve iPhone widget'iyla ayni kural). Yalniz hala ayni vaktin
     * adayi ise isaretlenir.
     * - Returns: isaretlendi mi
     */
    @discardableResult
    func kildim(beklenen: SiriVakitAni) -> Bool {
        guard let yuk = depo.yuk() else { return false }
        let karar = SaatKarari.ekranDurumu(yuk: yuk, bekleyenler: depo.bekleyenler(), simdiMs: SaatDeposu.simdiMs()).kildim
        guard case .aday(let vakit, let kayitVakti, _) = karar, vakit == beklenen else { return false }
        return kildimKayit(tarih: vakit.tarih, vakit: kayitVakti)
    }

    /**
     * Belirli bir vakti "kilindi" isaretler (saatin kendi bildirimindeki ve uyandirma
     * ekranindaki "Kildim"). Vakit KAYIT kodudur (`imsak`...). Zaten kilinmissa false.
     * O vaktin saatteki kalan hatirlatmalari hemen susar (telefon kaydi sonra gelir).
     */
    @discardableResult
    func kildimKayit(tarih: String, vakit: String, baslangic: Int64? = nil) -> Bool {
        guard SaatIletisi.kayitVakitleri.contains(vakit), SaatIletisi.isoTarihMi(tarih) else { return false }
        if let yuk = depo.yuk(), SaatHatirlatmaPlani.kilinmisMi(yuk, depo.bekleyenler(), tarih: tarih, vakit: vakit) {
            return false
        }
        isle(SaatBekleyen(tarih: tarih, vakit: vakit, ms: SaatDeposu.simdiMs(), baslangic: baslangic))
        SaatHatirlatici.paylasilan.vaktiSustur(tarih: tarih, vakit: vakit)
        return true
    }

    /**
     * Kilindi isaretini geri alir (vakit KAYIT kodu). Telefon bu istegi taniyorsa calisir
     * (`SaatYuku.geriAlinir`): eski telefon onu yeni bir "Kildim" sanardi.
     */
    @discardableResult
    func geriAl(tarih: String, vakit: String) -> Bool {
        guard SaatIletisi.kayitVakitleri.contains(vakit), SaatIletisi.isoTarihMi(tarih),
              let yuk = depo.yuk(), yuk.geriAlinir,
              SaatHatirlatmaPlani.kilinmisMi(yuk, depo.bekleyenler(), tarih: tarih, vakit: vakit) else { return false }
        isle(SaatBekleyen(tarih: tarih, vakit: vakit, ms: SaatDeposu.simdiMs(), geri: true))
        // Susturulan hatirlatmalar geri kurulur.
        SaatHatirlatici.paylasilan.tazele()
        return true
    }

    private func isle(_ b: SaatBekleyen) {
        depo.bekleyenEkle(b)
        // Oturum hazir degilse kayit depoda isaretli durur, etkinlesince gonderilir.
        if WCSession.default.activationState == .activated { kildimYolla(b) } else { baslat() }
        yuzeyleriTazele()
        degisti()
    }

    /// Sessiz uyandirma kapatildi / Kildim: telefon YEDEGINI iptal etsin (kalici kayit).
    func uyandirmaCevabi(_ kayit: SaatUyandirmaKaydi, islem: String) {
        gonder(SaatIletisi.uyandirmaIletisi(SaatIletisi.Uyandirma(
            id: kayit.id, islem: islem, tur: kayit.tur, tarih: kayit.tarih, sonMs: kayit.sonMs
        )))
        degisti()
    }

    #if NAMAZ_SAAT_REKAT
    /// Rekat sayimi basladi/bitti (yalniz anlik; bayat ileti sonraki sayimi durdururdu).
    func rekatBildir(sayiyor: Bool) {
        guard WCSession.default.activationState == .activated, WCSession.default.isReachable else { return }
        WCSession.default.sendMessage(SaatIletisi.rekatIletisi(sayiyor: sayiyor), replyHandler: nil, errorHandler: nil)
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        if SaatIletisi.rekatCoz(message) == true { DispatchQueue.main.async { SaatRekat.paylasilan.esBasladi() } }
    }
    #endif

    // MARK: - Ic

    private func kildimYolla(_ b: SaatBekleyen) {
        gonder(SaatIletisi.kildimIletisi(tarih: b.tarih, vakit: b.vakit, ms: b.ms, geri: b.geri == true, baslangic: b.baslangic)) {
            self.depo.teslimEdildi(b)
        }
    }

    /// `verildi`: ileti kuyruga girdi ya da telefon cevapladi (artik kaybolmaz).
    private func gonder(_ ileti: [String: Any], verildi: @escaping () -> Void = {}) {
        let oturum = WCSession.default
        guard oturum.activationState == .activated else {
            kilit.lock()
            bekleyenIletiler.append(ileti)
            kilit.unlock()
            baslat()
            return
        }
        if oturum.isReachable {
            oturum.sendMessage(ileti, replyHandler: { _ in verildi() }, errorHandler: { _ in
                // Anlik teslim olmadi → kuyruklu teslime dus (telefon tekrar gelirse tekil tutar).
                WCSession.default.transferUserInfo(ileti)
                verildi()
            })
        } else {
            oturum.transferUserInfo(ileti)
            verildi()
        }
    }

    private func yukuIsle(_ baglam: [String: Any]) {
        // Arayuz dili (W5) yukun kardesidir: yuk ayni kalsa da dil degismis olabilir →
        // gorunumler, komplikasyonlar ve bildirim eylemi yeni dille yeniden cizilir.
        if let dil = SaatIletisi.dil(baglam), depo.diliYaz(dil) {
            yuzeyleriTazele()
            SaatHatirlatici.paylasilan.kategorileriKur()
            degisti()
        }
        guard let json = SaatIletisi.yukJson(baglam) else { return }
        if depo.yeniYukuIsle(json, simdiMs: SaatDeposu.simdiMs()) {
            yuzeyleriTazele()
            // Telefonun hazir plani degisti: bilekteki yerel hatirlatmalar esitlenir; uygulama
            // etkinse siradaki sessiz uyandirma da yeniden kurulur (arka planda kurulamaz).
            SaatHatirlatici.paylasilan.tazele()
            SaatUyandirici.paylasilan.kur()
            degisti()
        }
    }

    /// Kadran yuvalari, akilli deste ve Denetim Merkezi.
    private func yuzeyleriTazele() {
        WidgetCenter.shared.reloadAllTimelines()
        if #available(watchOS 26.0, *) { ControlCenter.shared.reloadAllControls() }
    }

    private func degisti() {
        DispatchQueue.main.async { self.yenileme &+= 1 }
    }

    // MARK: - WCSessionDelegate

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        guard activationState == .activated else { return }
        yakinligiOku(session)
        // Uygulama kapaliyken gelmis son yuk.
        yukuIsle(session.receivedApplicationContext)
        kilit.lock()
        let iletiler = bekleyenIletiler
        bekleyenIletiler.removeAll()
        kilit.unlock()
        for ileti in iletiler { gonder(ileti) }
        for b in depo.teslimBekleyenler() { kildimYolla(b) }
    }

    func sessionReachabilityDidChange(_ session: WCSession) { yakinligiOku(session) }

    private func yakinligiOku(_ session: WCSession) {
        guard SaatSimulatorTohumu.acilisEkrani == nil else { return }
        let uzakta = session.activationState == .activated && !session.isReachable
        DispatchQueue.main.async { self.telefonUzakta = uzakta }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        yukuIsle(applicationContext)
    }
}
