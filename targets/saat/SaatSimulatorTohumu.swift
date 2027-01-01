import Foundation

// MAGAZA EKRAN GORUNTULERI ICIN SIMULATOR TOHUMU (issue #285).
//
// App Store Apple Watch kareleri CI'da simulatorde cekilir
// (`.github/workflows/ios-ekran-goruntuleri.yml`, `tur: saat`). Saat veriyi normalde
// iPhone'dan WatchConnectivity ile alir; simulator ciftinde bu teslim zamanlamaya bagli
// ve dogrulanamaz oldugu icin hat ornek yuku (Wear yuk bicimi,
// `scripts/saat-tohum-yuku.js`) baslatma ortamindan verir. `simctl launch`,
// `SIMCTL_CHILD_` onekli degiskenleri uygulamaya gecirir.
//
// Simulatorde pusula verisi yoktur ve akilli alarm oturumu tetiklenmez → kible karesi
// sabit yonle (`NAMAZ_SAAT_TOHUM_YON`), uyandirma karesi yukun ilk uyandirma kaydiyla
// (oturumsuz, yalniz gorunum) cizilir.
//
// Kod YALNIZ simulator derlemesinde vardir (`targetEnvironment(simulator)`): cihaz
// ikilisinde ortam okunmaz, `acilisEkrani` daima nil → uretim davranisi degismez.
enum SaatAcilisEkrani: String {
    /// `ana` = ana ekran, `vakitler` = gun ekrani, `kilindi` = ana ekranda suren vakit
    /// kilinmis, `onay` = az once "Kildim" denmis hal (dua ve "Geri al") sabit durur,
    /// `kildimDemo` = ana ekran acilir ve 1,5 sn sonra "Kildim" kendiliginden islenir (video).
    case ana, vakitler, onay, kilindi, kildimDemo, tesbihat, kible, uyandirma
    /// Telefondan henuz veri gelmemis ilk acilis.
    case bos
    /// Akilli destedeki kart.
    case kart
}

enum SaatSimulatorTohumu {
    /// Kare cekimi icin acilista gosterilecek ekran (cihazda daima nil).
    static let acilisEkrani: SaatAcilisEkrani? = {
        #if targetEnvironment(simulator)
        guard let ham = ProcessInfo.processInfo.environment["NAMAZ_SAAT_EKRAN"] else { return nil }
        return SaatAcilisEkrani(rawValue: ham)
        #else
        return nil
        #endif
    }()

    /// Acilista ana ekranin ustune acilacak ekran (cihazda daima bos).
    static var acilisYolu: [SaatSayfa] {
        switch acilisEkrani {
        case .vakitler: return [.gun]
        case .kible: return [.kible]
        case .tesbihat: return [.tesbihat]
        default: return []
        }
    }

    /// "Kildim"in kendiliginden islenecegi an (saniye; cihazda daima nil).
    static var kildimBeklemesi: Double? {
        switch acilisEkrani {
        case .onay: return 0.6
        case .kildimDemo: return 1.5
        default: return nil
        }
    }

    /// Her zaman acik (sonuk) varyantin karesi: `NAMAZ_SAAT_SONUK=1` (cihazda daima false;
    /// cihazda `isLuminanceReduced` kullanilir).
    static let sonuk: Bool = {
        #if targetEnvironment(simulator)
        return ProcessInfo.processInfo.environment["NAMAZ_SAAT_SONUK"] == "1"
        #else
        return false
        #endif
    }()

    /// "Telefon uzakta" isaretinin karesi: `NAMAZ_SAAT_UZAKTA=1` (cihazda daima false).
    static let telefonUzakta: Bool = {
        #if targetEnvironment(simulator)
        return ProcessInfo.processInfo.environment["NAMAZ_SAAT_UZAKTA"] == "1"
        #else
        return false
        #endif
    }()

    /// Kible karesi icin sabit pusula yonu (derece, cihazda daima nil).
    static let kibleYonu: Double? = {
        #if targetEnvironment(simulator)
        guard let ham = ProcessInfo.processInfo.environment["NAMAZ_SAAT_TOHUM_YON"] else { return nil }
        return Double(ham)
        #else
        return nil
        #endif
    }()

    /// Uyandirma karesi: yukun ilk uyandirma kaydi (cihazda daima nil).
    static func uyandirmaKaydi() -> SaatUyandirmaKaydi? {
        #if targetEnvironment(simulator)
        guard acilisEkrani == .uyandirma else { return nil }
        // Sabah tohumunda bitis yukten gelir (07:16); baska vakitte kayit yarinindir, en cok 34 dk yazilir.
        return SaatDeposu.varsayilan.yuk()?.uyandirma.first.map {
            SaatUyandirmaKaydi(
                id: $0.id, ms: $0.ms, sonMs: min($0.sonMs, SaatDeposu.simdiMs() + 34 * 60_000 + 30_000), tarih: $0.tarih, tur: $0.tur, baslik: $0.baslik, govde: $0.govde
            )
        }
        #else
        return nil
        #endif
    }

    /// Ortamdaki ornek yuku ve tesbihat sayisini depoya yazar (cihazda hicbir sey yapmaz).
    static func uygula(_ depo: SaatDeposu) {
        #if targetEnvironment(simulator)
        let ortam = ProcessInfo.processInfo.environment
        let simdi = SaatDeposu.simdiMs()
        if let yuk = ortam["NAMAZ_SAAT_TOHUM_YUK"], !yuk.isEmpty {
            depo.yeniYukuIsle(yuk, simdiMs: simdi)
        }
        // Dil basina kare turu (W5): telefonun gonderecegi arayuz dili. Verilmezse kayitli
        // dil kalir (ilk kurulumda Turkce).
        if let dil = ortam["NAMAZ_SAAT_TOHUM_DIL"], !dil.isEmpty {
            depo.diliYaz(dil)
        }
        if let ham = ortam["NAMAZ_SAAT_TOHUM_TESBIHAT"], let toplam = Int(ham) {
            depo.tesbihatYaz(Tesbihat.Durum(toplam: toplam), simdiMs: simdi)
        }
        // Kareler BAGIMSIZ: onceki acilisin (kilindi / Kildim sahnesi) iyimser isareti silinir.
        depo.bekleyenleriSifirla()
        // "Kilindi" karesi: suren vakit iyimser bekleyen olarak isaretlenir (telefon yok).
        if acilisEkrani == .kilindi, let yuk = depo.yuk(),
           case .aday(_, let kayitVakti, _) = SaatKarari.ekranDurumu(yuk: yuk, bekleyenler: [], simdiMs: simdi).kildim,
           let aktif = SaatKarari.ekranDurumu(yuk: yuk, bekleyenler: [], simdiMs: simdi).gorunum.aktif {
            depo.bekleyenEkle(SaatBekleyen(tarih: aktif.tarih, vakit: kayitVakti, ms: simdi))
        }
        #endif
    }
}
