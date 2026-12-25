import ExpoModulesCore
import AVFoundation

/**
 * MUHAFIZ SESLI ANONSU — iOS tarafi.
 *
 * Android'de sesli anons CALISMA ANINDA uretilir: exact alarm tetiklenir,
 * `AnonsKonusucu` o anda TTS ile konusur. iOS'ta BELIRLI BIR SAATTE ARKA PLANDA
 * KOD CALISTIRILAMAZ -> tetik aninda konusacak bir sey yoktur. Ses cikarmanin
 * tek yolu bildirimin SESIDIR ve o da onceden var olan bir dosya olmalidir.
 *
 * Bu modul metni ONCEDEN, cihazda, `AVSpeechSynthesizer.write` ile (CEVRIMDISI,
 * Apple'in kendi sesiyle) sentezleyip `Library/Sounds` altina yazar. Bildirim
 * dosyayi adiyla ister.
 *
 * TASARIM KURALLARI (hepsi yasanmis/ongorulmus tuzaklara karsi):
 *
 * 1. TURKCE SES YOKSA SENTEZLEME. `AVSpeechUtterance.voice` nil birakilirsa iOS
 *    Turkce metni BASKA DILDEKI varsayilan sesle okur. Android'deki
 *    "LANG_MISSING_DATA -> sessizce vazgec" kuralinin aynasi: hic uretme, JS
 *    tarafi varsayilan bildirim sesine dussun. Ingiliz aksaniyla Turkce
 *    okumaktansa cani calmak yegdir.
 *
 * 2. SENTEZLEYICIYI CANLI TUT. `write` callback tabanlidir; `AVSpeechSynthesizer`
 *    ornegi ARC tarafindan erken birakilirsa callback HIC gelmez ve promise
 *    sonsuza kadar asili kalir. Ornek alanda tutulur.
 *
 * 3. TEK SERI KUYRUK — VE KUYRUK SENTEZIN BITISINI BEKLER. Ekran debounce'u,
 *    acilis zinciri ve arka plan gorevi ayni anda sentez isteyebilir; iki yazici
 *    ayni dosyaya yazarsa BOZUK dosya olusur ve iOS onu calmayip SISTEM varsayilan
 *    sesine duser (sessiz sapma). `write` ANINDA doner ve sonucu callback'le
 *    verir; kuyruk beklemeseydi ikinci is birincinin `sentezleyici` alanini
 *    ezer, birinci sentezleyici ARC ile birakilir, callback'i HIC gelmez ve JS
 *    tarafindaki planlama SONSUZA KADAR asili kalirdi (kural 2'nin ikizi). Bu
 *    yuzden kuyruk bir semaforla bitisi bekler; ust sinir asilirsa `false`.
 *
 * 4. ATOMIK YAZIM. Once `.tmp` dosyaya yazilir, bitince `moveItem` ile yerine
 *    alinir. Yarim dosya asla `varMi = true` dondurmemeli.
 *
 * 5. 30 SANIYE SINIRI. iOS uzun bildirim sesini KIRPMAZ; onun yerine SISTEMIN
 *    varsayilan sesini calar (Apple `UNNotificationSound`) — anons hic duyulmaz.
 *    Sure asilirsa dosya silinir ve `false` donulur (JS paket sesine duser).
 *
 * 6. YEDEKLEMEDEN HARIC. Klipler her an yeniden uretilebilir; iCloud'a
 *    yedeklenmeleri gereksiz (Apple veri saklama kilavuzu).
 *
 * 7. COP TOPLAMA AD KUMESINE DAYANIR, ZAMAN DAMGASINA DEGIL. Dosya
 *    `modificationDate` okumak iOS'ta *required-reason API*'dir
 *    (NSPrivacyAccessedAPICategoryFileTimestamp) ve PrivacyInfo beyani ister.
 */
public class ExpoMuhafizAnonsModule: Module {
    /// Kural 2: callback bitene kadar canli kalmali.
    private var sentezleyici: AVSpeechSynthesizer?

    /// On plan onizlemesi ("Dinle") icin ayri ornek — sentezle cakismasin.
    private var konusucu: AVSpeechSynthesizer?

    /// Rehber anlatiminin takibi (`delegate` zayif tutulur; yalniz ana kuyrukta dokunulur).
    private var anlatim: AnlatimTakibi?

    /// Kural 3: butun sentez isleri tek sirada.
    private let kuyruk = DispatchQueue(label: "muhafiz.anons.sentez")

    /// Kendi ses dosyasi donusumu (saniyeler surebilir) — sentezden AYRI sira.
    private let aktarmaKuyrugu = DispatchQueue(label: "muhafiz.ses.iceaktarma", qos: .userInitiated)

    /// Tek klibin sentez ust siniri. 300 karakterlik metin ~20-25 sn konusmadir;
    /// dosyaya yazim gercek zamandan cok hizlidir, 20 sn cok comert bir tavandir.
    private static let sentezZamanAsimi: TimeInterval = 20

    /// Anons dili tercihi (BCP-47, ör. "tr-TR"/"en-US"); JS etkin dil değişince yazar.
    private static let dilAnahtari = "namazakisi_anons_dil"

    /// Kayıtlı anons dilinin dil öneki ("tr", "en"); yazılmadıysa Türkçe (eski sürümle aynı).
    private static func dilOneki() -> String {
        let dil = UserDefaults.standard.string(forKey: dilAnahtari) ?? "tr-TR"
        return String(dil.split(separator: "-").first ?? "tr")
    }

    public func definition() -> ModuleDefinition {
        Name("ExpoMuhafizAnons")

        /** Anons dilini kaydeder; ses seçimi (sentez, önizleme) bundan sonra bu dildedir. */
        Function("anonsDiliniAyarla") { (dil: String) -> Void in
            UserDefaults.standard.set(dil, forKey: Self.dilAnahtari)
        }

        /**
         * Cihazda kullanilabilir Turkce sesin tanimlayicisi; yoksa nil.
         *
         * JS tarafi bunu iki yerde kullanir: (a) hash girdisi — ses degisince
         * klip adlari da degismeli, yoksa kullanici gelismis sesi indirdigi
         * halde eski robotik klipleri duyar; (b) ekrandaki bilgilendirme bandi.
         */
        AsyncFunction("trSesTanimlayici") { () -> String? in
            return Self.turkceSesBul()?.identifier
        }

        /** Klip zaten uretilmis mi? */
        AsyncFunction("varMi") { (dosyaAdi: String) -> Bool in
            guard let url = Self.klipUrl(dosyaAdi) else { return false }
            return FileManager.default.fileExists(atPath: url.path)
        }

        /**
         * Metni sentezleyip `Library/Sounds/<dosyaAdi>` olarak yaz.
         *
         * Basarisizlikta FIRLATMAZ, `false` doner — sentez bir planlamayi asla
         * durdurmamali; cagiran varsayilan bildirim sesine duser.
         */
        AsyncFunction("sentezle") { (metin: String, dosyaAdi: String, promise: Promise) in
            self.kuyruk.async {
                let bitti = DispatchSemaphore(value: 0)
                let kilit = NSLock()
                var cozuldu = false
                // Promise TAM BIR KEZ cozulur: callback ya da zaman asimi.
                let coz: (Bool) -> Void = { basarili in
                    kilit.lock()
                    defer { kilit.unlock() }
                    if cozuldu { return }
                    cozuldu = true
                    promise.resolve(basarili)
                    bitti.signal()
                }

                self.sentezleVeYaz(metin: metin, dosyaAdi: dosyaAdi, bitince: coz)

                // Callback'ler `AVSpeechSynthesizer`in kendi thread'inden gelir, bu
                // kuyruktan DEGIL → burada beklemek kilitlenme yaratmaz.
                if bitti.wait(timeout: .now() + Self.sentezZamanAsimi) == .timedOut {
                    self.sentezleyici?.stopSpeaking(at: .immediate)
                    self.sentezleyici = nil
                    coz(false)
                }
            }
        }

        /**
         * Korunacaklar disindaki TUM anons kliplerini sil.
         *
         * Yalniz kendi onekimizi tasiyan dosyalara dokunur; kullanicinin ya da
         * baska bir bilesenin `Library/Sounds` altindaki dosyalari korunur.
         */
        AsyncFunction("kullanilmayanlariSil") { (korunacak: [String], onek: String) -> Int in
            return Self.temizle(korunacak: Set(korunacak), onek: onek)
        }

        /**
         * ON PLAN onizlemesi: dosyaya yazmadan dogrudan konus.
         *
         * "Dinle" butonu icin. Uygulama on plandayken iOS konusabilir; dosya
         * uretmeye gerek yok.
         */
        AsyncFunction("konus") { (metin: String) -> Bool in
            guard let ses = Self.turkceSesBul() else { return false }
            let utterance = AVSpeechUtterance(string: metin)
            utterance.voice = ses

            let sentez = AVSpeechSynthesizer()
            self.konusucu = sentez
            sentez.speak(utterance)
            return true
        }

        /** Calan onizlemeyi durdur (idempotent). */
        AsyncFunction("sustur") { () -> Void in
            self.konusucu?.stopSpeaking(at: .immediate)
        }

        /**
         * Namaz rehberinin anlatimi: `konus` gibi on planda okur ama SOZ BITINCE cozulur
         * ("bitti" | "sustu" | "ses-yok"); rehber sonraki durusa o zaman gecer. Kullanici sesi
         * kendisi actigi icin sessiz anahtari asilir (`.playback`), calan muzik kisilir.
         */
        AsyncFunction("anlat") { (metin: String, yavas: Bool, promise: Promise) in
            self.anlatim?.bitir("sustu")
            self.konusucu?.stopSpeaking(at: .immediate)
            guard let ses = Self.turkceSesBul() else {
                promise.resolve("ses-yok")
                return
            }
            let oturum = AVAudioSession.sharedInstance()
            try? oturum.setCategory(.playback, mode: .spokenAudio, options: .duckOthers)
            try? oturum.setActive(true)

            let utterance = AVSpeechUtterance(string: metin)
            utterance.voice = ses
            utterance.rate = AVSpeechUtteranceDefaultSpeechRate * (yavas ? 0.8 : 1)
            let takip = AnlatimTakibi { promise.resolve($0) }
            let sentez = AVSpeechSynthesizer()
            sentez.delegate = takip
            takip.kulaklikCikinca { [weak self] in self?.konusucu?.stopSpeaking(at: .immediate) }
            self.anlatim = takip
            self.konusucu = sentez
            sentez.speak(utterance)
        }.runOnQueue(.main)

        /** Rehber anlatimini keser, kisilan muzigi geri acar (idempotent). */
        AsyncFunction("anlatimiSustur") { () -> Void in
            guard let takip = self.anlatim else { return }
            self.anlatim = nil
            self.konusucu?.stopSpeaking(at: .immediate)
            takip.bitir("sustu")
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }.runOnQueue(.main)

        /** Ses su an kisisel bir cihaza mi gider (kablolu, USB ya da Bluetooth kulaklik)? */
        AsyncFunction("kulaklikVarMi") { () -> Bool in
            let kulakliklar: Set<AVAudioSession.Port> = [.headphones, .bluetoothA2DP, .bluetoothLE, .bluetoothHFP, .usbAudio]
            return AVAudioSession.sharedInstance().currentRoute.outputs.contains { kulakliklar.contains($0.portType) }
        }

        // MARK: Kendi ses dosyaniz (bkz. `SesIceAktarici`)

        /**
         * Secilen dosyayi (belge secicinin onbellek kopyasi) <=29,5 sn LPCM CAF olarak
         * `Library/Sounds/kullanici_ses_<sha8>.caf`'a yazar. FIRLATMAZ: hata `["hata": ...]`.
         */
        AsyncFunction("sesIceAktar") { (kaynakUri: String, gorunenAd: String, promise: Promise) in
            self.aktarmaKuyrugu.async {
                promise.resolve(SesIceAktarici.iceAktar(kaynakUri: kaynakUri, gorunenAd: gorunenAd))
            }
        }

        /** Diskte duran ice aktarilmis sesler: `[{ dosya, ad }]`, eklenme sirasiyla. */
        AsyncFunction("iceAktarilanSesler") { () -> [[String: String]] in
            return SesIceAktarici.liste()
        }

        /** Ice aktarilmis sesi siler (yalniz `kullanici_ses_` adlari). */
        AsyncFunction("iceAktarilanSesiSil") { (dosyaAdi: String) -> Bool in
            return SesIceAktarici.sil(dosyaAdi)
        }

        /** Onizleme icin `file://` adresi; yoksa nil. */
        AsyncFunction("sesDosyasiUri") { (dosyaAdi: String) -> String? in
            return SesIceAktarici.uri(dosyaAdi)
        }
    }

    // MARK: - Sentez

    private func sentezleVeYaz(
        metin: String,
        dosyaAdi: String,
        bitince: @escaping (Bool) -> Void
    ) {
        // Kural 1: Turkce ses yoksa HIC uretme.
        guard let ses = Self.turkceSesBul() else {
            bitince(false)
            return
        }
        guard let hedef = Self.klipUrl(dosyaAdi) else {
            bitince(false)
            return
        }

        // Kural 4: once gecici dosya.
        let gecici = hedef.appendingPathExtension("tmp")
        try? FileManager.default.removeItem(at: gecici)

        let utterance = AVSpeechUtterance(string: metin)
        utterance.voice = ses

        var dosya: AVAudioFile?
        var toplamFrame: AVAudioFramePosition = 0
        var hata = false
        var bitti = false

        let sentez = AVSpeechSynthesizer()
        self.sentezleyici = sentez // Kural 2

        sentez.write(utterance) { [weak self] buffer in
            guard !bitti else { return }
            guard let pcm = buffer as? AVAudioPCMBuffer else { return }

            // Son cagri frameLength == 0 ile gelir.
            if pcm.frameLength == 0 {
                bitti = true
                dosya = nil // dosyayi kapat (ARC)
                self?.sentezleyici = nil
                Self.tamamla(
                    gecici: gecici,
                    hedef: hedef,
                    toplamFrame: toplamFrame,
                    ornekHizi: pcm.format.sampleRate,
                    hata: hata,
                    bitince: bitince
                )
                return
            }

            do {
                if dosya == nil {
                    // Bildirim sesi LINEAR PCM ister. Sentezci Float32 uretir;
                    // AVAudioFile'i Int16 ayarlariyla acinca donusumu kendisi
                    // yapar. Float32'yi dogrudan yazmak calismayabilir.
                    let ayarlar: [String: Any] = [
                        AVFormatIDKey: kAudioFormatLinearPCM,
                        AVSampleRateKey: pcm.format.sampleRate,
                        AVNumberOfChannelsKey: 1,
                        AVLinearPCMBitDepthKey: 16,
                        AVLinearPCMIsFloatKey: false,
                        AVLinearPCMIsBigEndianKey: false
                    ]
                    // ISLEME bicimi buffer'inkiyle AYNI olmali: `write(from:)`
                    // bicim uyusmazliginda hata verir. Varsayilan kurucu Float32
                    // isleme bicimi kurar; bazi Turkce sesler Int16 buffer uretir.
                    // Dosyanin DISK bicimi yine `ayarlar` (Int16 LinearPCM) olur,
                    // donusumu AVAudioFile yapar.
                    dosya = try AVAudioFile(
                        forWriting: gecici,
                        settings: ayarlar,
                        commonFormat: pcm.format.commonFormat,
                        interleaved: pcm.format.isInterleaved
                    )
                }
                try dosya?.write(from: pcm)
                toplamFrame += AVAudioFramePosition(pcm.frameLength)
            } catch {
                hata = true
            }
        }
    }

    private static func tamamla(
        gecici: URL,
        hedef: URL,
        toplamFrame: AVAudioFramePosition,
        ornekHizi: Double,
        hata: Bool,
        bitince: @escaping (Bool) -> Void
    ) {
        let fm = FileManager.default

        func vazgec() {
            try? fm.removeItem(at: gecici)
            bitince(false)
        }

        if hata || toplamFrame == 0 {
            vazgec()
            return
        }

        // Kural 5: 30 sn'yi asan dosyanin yerine iOS sistem sesini calar -> uretme.
        let saniye = ornekHizi > 0 ? Double(toplamFrame) / ornekHizi : 0
        if saniye > 29.5 {
            vazgec()
            return
        }

        do {
            try? fm.removeItem(at: hedef)
            try fm.moveItem(at: gecici, to: hedef) // Kural 4: atomik yerine koyma

            // Kural 6: yeniden uretilebilir veri, yedeklemeye girmesin.
            var kaynak = hedef
            var degerler = URLResourceValues()
            degerler.isExcludedFromBackup = true
            try? kaynak.setResourceValues(degerler)

            bitince(true)
        } catch {
            vazgec()
        }
    }

    // MARK: - Yardimcilar

    /**
     * Cihazdaki anons dilinin (kayıtlı tercih; varsayılan Türkçe) sesini bul. Ad geriye
     * uyumluluk için "turkce" kalır.
     *
     * Birden cok varsa GELISMIS (enhanced/premium) olani yegle: kullanici onu
     * indirdiyse duymak istedigi odur.
     */
    private static func turkceSesBul() -> AVSpeechSynthesisVoice? {
        let onek = dilOneki()
        let turkceler = AVSpeechSynthesisVoice.speechVoices().filter {
            $0.language.hasPrefix(onek)
        }
        if turkceler.isEmpty { return nil }

        if #available(iOS 16.0, *) {
            if let gelismis = turkceler.first(where: { $0.quality == .premium })
                ?? turkceler.first(where: { $0.quality == .enhanced }) {
                return gelismis
            }
        }
        return turkceler.first
    }

    /** `Library/Sounds/<dosyaAdi>` — bildirim sesinin okundugu dizin. */
    private static func klipUrl(_ dosyaAdi: String) -> URL? {
        // Yol enjeksiyonuna karsi: ad yalniz dosya adi olmali.
        guard !dosyaAdi.isEmpty, !dosyaAdi.contains("/"), !dosyaAdi.contains("..") else {
            return nil
        }
        guard let library = FileManager.default.urls(
            for: .libraryDirectory, in: .userDomainMask
        ).first else { return nil }

        let sounds = library.appendingPathComponent("Sounds", isDirectory: true)
        if !FileManager.default.fileExists(atPath: sounds.path) {
            try? FileManager.default.createDirectory(
                at: sounds, withIntermediateDirectories: true
            )
        }
        return sounds.appendingPathComponent(dosyaAdi)
    }

    /**
     * Kural 7: ad kumesine gore temizlik — zaman damgasi OKUNMAZ.
     *
     * Yarim kalmis `.tmp` dosyalari da suprulur.
     */
    private static func temizle(korunacak: Set<String>, onek: String) -> Int {
        guard let library = FileManager.default.urls(
            for: .libraryDirectory, in: .userDomainMask
        ).first else { return 0 }

        let sounds = library.appendingPathComponent("Sounds", isDirectory: true)
        guard let icerik = try? FileManager.default.contentsOfDirectory(
            atPath: sounds.path
        ) else { return 0 }

        var silinen = 0
        for ad in icerik {
            // YALNIZ kendi dosyalarimiz.
            guard ad.hasPrefix(onek) else { continue }
            if korunacak.contains(ad) { continue }
            try? FileManager.default.removeItem(
                at: sounds.appendingPathComponent(ad)
            )
            silinen += 1
        }
        return silinen
    }
}

/** Sozun bittigini ya da kesildigini BIR KEZ bildirir; yalniz ana kuyrukta sonuclanir. */
private final class AnlatimTakibi: NSObject, AVSpeechSynthesizerDelegate {
    private var bitince: ((String) -> Void)?

    init(_ bitince: @escaping (String) -> Void) {
        self.bitince = bitince
    }

    private var izleme: NSObjectProtocol?

    /** Kulaklik cikinca soz hoparlorden surmez; rehber "durdu" ile durur. */
    func kulaklikCikinca(_ sustur: @escaping () -> Void) {
        izleme = NotificationCenter.default.addObserver(
            forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main
        ) { [weak self] bildirim in
            let neden = bildirim.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
            guard neden == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue else { return }
            self?.bitir("durdu")
            sustur()
        }
    }

    func bitir(_ sonuc: String) {
        if let izleme { NotificationCenter.default.removeObserver(izleme) }
        izleme = nil
        let bildir = bitince
        bitince = nil
        bildir?(sonuc)
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { self.bitir("bitti") }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { self.bitir("sustu") }
    }
}
