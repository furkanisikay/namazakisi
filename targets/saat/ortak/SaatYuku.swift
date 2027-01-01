import Foundation

/**
 * APPLE WATCH YUKU + EKRAN KARARI (issue #285) — SAF (yalniz Foundation).
 *
 * Saat YALNIZ GOSTERIR: vakitler telefonda hesaplanir ve Wear OS saatine giden yukun
 * AYNISI (`src/core/wear/wearYuku.ts`, Kotlin ikizi `wear/.../cekirdek/Yuk.kt`)
 * WatchConnectivity ile gelir. Saat ikinci bir vakit motoru KURMAZ: hatirlatmalar telefonun
 * HAZIR planidir (`plan`) ve telefondaki bildirimle AYNI kimlikle kurulur — watchOS ayni
 * kimlikli iki bildirimi tekillestirir (telefon yanindaysa yalniz etkin cihaz gosterir,
 * uzaktaysa saat kendisi calar). Bkz. `SaatHatirlatmaPlani.swift`.
 *
 * Karar, iPhone widget'iyla AYNI saf koddan gecer (`VakitKarari` + `WidgetKarari`, pod'dan
 * kopya): Wear yukunun `VakitAdi` uzayi (`imsak`) widget kod uzayina (`sabah`) cevrilir,
 * boylece "aktif vakit / kilindi mi / siradaki" iki yuzeyde ayni sonucu verir.
 *
 * Bu dosya saat uygulamasina VE saat widget uzantisina (komplikasyonlar) kopyalanir;
 * Linux'ta `targets/saat/test/main.swift` Wear'in ortak fiksturuyle
 * (`wear/app/src/test/resources/ornek-yuk.json`) dogrular.
 */

public enum SaatSabitleri {
    /// Saatin anladigi en yeni yuk surumu (JS `WEAR_YUK_SURUMU`, Kotlin `DESTEKLENEN_YUK_SURUMU`).
    public static let desteklenenYukSurumu = 2
    /// Telefona ulasmamis iyimser "Kildim" bu sureden eskiyse unutulur.
    public static let bekleyenOmruMs: Int64 = 48 * 3_600_000
    /// Sozlesme sirasi; `gunes` gosterilir ama asla "kilinmis" olmaz.
    public static let vakitler = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"]
}

public struct SaatGunu: Equatable {
    public let tarih: String
    /// vakit (`imsak`...) → giris ani (epoch ms)
    public let vakitler: [String: Int64]
    public let kilinan: Set<String>
}

/// Telefonun HAZIR muhafiz planinin bir kaydi (Kotlin `PlanKaydi` ikizi). Kimlik telefondaki
/// bildirimle AYNIDIR → saatin yerel bildirimi watchOS'ta telefonunkiyle tekillesir.
public struct SaatPlanKaydi: Equatable {
    public let id: String
    public let ms: Int64
    /// Vaktin gunu (gece yarisindan sonra suren yatsi DUNE aittir).
    public let tarih: String
    /// Wear `VakitAdi` (`imsak`, `ogle`...) — KAYIT kodu.
    public let vakit: String
    /// 1 nazik · 2 uyari · 3 sert · 4 acil
    public let seviye: Int
    public let baslik: String
    public let govde: String
    public let titresim: Bool
    public let acil: Bool
}

/// Sessiz uyandirma kaydi (saat W3, Kotlin `UyandirmaKaydi` ikizi).
public struct SaatUyandirmaKaydi: Equatable {
    public let id: String
    /// Ozgun tetik ani (telefonun yedegi bundan 3 dk sonra).
    public let ms: Int64
    /// Uyandirmanin anlamini yitirdigi an.
    public let sonMs: Int64
    public let tarih: String
    /// `imsak` | `teheccud`
    public let tur: String
    public let baslik: String
    public let govde: String

    public var nafile: Bool { tur == "teheccud" }
}

/// Kible icin YAKLASIK konum (~11 km; telefon 1 ondaliga yuvarlar).
public struct SaatKonum: Equatable {
    public let lat: Double
    public let lng: Double
}

/// Kerahat sureleri (dk): gunesten sonra, ogleden once, aksamdan once.
public struct SaatKerahat: Equatable {
    public let suruk: Int
    public let istiva: Int
    public let gurub: Int
}

/// Oruc gununun iftar penceresi (`canli.pencereler`, adi telefonun dilinde hazir gelir).
public struct SaatIftar: Equatable {
    public let ad: String
    public let bas: Int64
    public let bitis: Int64
}

public struct SaatYuku: Equatable {
    public let surum: Int
    public let konumAdi: String
    /// Tarihe gore sirali.
    public var gunler: [SaatGunu]
    /// Kronolojik hazir muhafiz plani (muhafiz kapaliysa bos).
    public var plan: [SaatPlanKaydi] = []
    /// Kronolojik sessiz uyandirmalar (kullanici "saatte"/"ikisi" secmediyse bos).
    public var uyandirma: [SaatUyandirmaKaydi] = []
    /// Kible (yoksa ya da bozuksa nil — yuk yine gecerli).
    public var konum: SaatKonum? = nil
    public var kerahat = SaatKerahat(suruk: 0, istiva: 0, gurub: 0)
    public var iftar: [SaatIftar] = []
    /// Telefon "Geri al" iletisini isleyebiliyor mu? (eski telefonda dugme cizilmez)
    public var geriAlinir = false

    /// Saatte geri alinan ama telefonun henuz islemedigi vakitler kilinmamis gorunur.
    public func geriAlinanlarsiz(_ geriler: [SaatBekleyen]) -> SaatYuku {
        if geriler.isEmpty { return self }
        var y = self
        y.gunler = gunler.map { g in
            let cikan = geriler.filter { $0.geri == true && $0.tarih == g.tarih }.map { $0.vakit }
            return SaatGunu(tarih: g.tarih, vakitler: g.vakitler, kilinan: g.kilinan.subtracting(cikan))
        }
        return y
    }
}

public enum SaatYukSonucu: Equatable {
    case basarili(SaatYuku)
    /// Telefon daha yeni bir sema gonderdi — saat eski veriyi gostermeye devam eder.
    case surumYeni(Int)
    case gecersiz
}

/// Telefona gonderilmis ama yukte henuz gorunmeyen "Kildim" (iyimser gosterim).
public struct SaatBekleyen: Codable, Equatable {
    public let tarih: String
    /// KAYIT kodu (`imsak`...).
    public let vakit: String
    public let ms: Int64
    /// Henuz sisteme verilmedi (uygulama o arada kapanirsa sonraki acilista yeniden gonderilir).
    /// nil: verildi ya da bu alandan once yazilmis kayit.
    public var teslimBekliyor: Bool?
    /// true: "Geri al" (isaret kaldirilacak); nil: "Kildim".
    public var geri: Bool?

    /// Namazin gercek baslangici; yalniz rekat sayimi yazar.
    public var baslangic: Int64?

    public init(tarih: String, vakit: String, ms: Int64, geri: Bool? = nil, baslangic: Int64? = nil) {
        self.baslangic = baslangic
        self.geri = geri
        self.tarih = tarih
        self.vakit = vakit
        self.ms = ms
    }
}

public enum SaatYukCozucu {
    private struct SurumBasligi: Decodable {
        let surum: Int
    }

    /// Plan kaydi — Kotlin `planiCoz` katiligi: tek bozuk kayit tum yuku reddeder.
    private struct HamPlan: Decodable {
        let id: String
        let ms: Int64
        let tarih: String
        let vakit: String
        let seviye: Int
        let baslik: String
        let govde: String
        let titresim: Bool
        let acil: Bool
        let adim: Int?
    }

    private struct HamUyandirma: Decodable {
        let id: String
        let ms: Int64
        let sonMs: Int64
        let tarih: String
        let tur: String
        let baslik: String
        let govde: String
    }

    /// `konum` GEVSEK cozulur (Kotlin `konumCoz`): bozuksa yuk reddedilmez, yalniz kible duser.
    private struct GevsekKonum: Decodable {
        let deger: SaatKonum?

        private enum Anahtar: String, CodingKey { case lat, lng }

        init(from decoder: Decoder) throws {
            guard let c = try? decoder.container(keyedBy: Anahtar.self),
                  let lat = try? c.decode(Double.self, forKey: .lat),
                  let lng = try? c.decode(Double.self, forKey: .lng),
                  lat.isFinite, lng.isFinite,
                  (-90.0...90.0).contains(lat), (-180.0...180.0).contains(lng),
                  !(lat == 0 && lng == 0) else {
                deger = nil
                return
            }
            deger = SaatKonum(lat: lat, lng: lng)
        }
    }

    /// GEVSEK: bozuk pencere yuku reddettirmez, yalniz iftar sayaci duser.
    private struct GevsekCanli: Decodable {
        private struct Pencere: Decodable {
            let oge: String
            let ad: String
            let bas: Int64
            let bitis: Int64
        }
        private enum Anahtar: String, CodingKey { case pencereler }
        let iftar: [SaatIftar]

        init(from decoder: Decoder) throws {
            let c = try? decoder.container(keyedBy: Anahtar.self)
            let liste = (try? c?.decode([Pencere].self, forKey: .pencereler)) ?? []
            iftar = liste.filter { $0.oge == "iftar" && $0.bitis > $0.bas }.map { SaatIftar(ad: $0.ad, bas: $0.bas, bitis: $0.bitis) }
        }
    }

    private struct HamGun: Decodable {
        let tarih: String
        let vakitler: [String: Int64]
        let kilinan: [String]
    }

    private struct HamKerahat: Decodable {
        let suruk: Int
        let istiva: Int
        let gurub: Int
    }

    private struct HamYuk: Decodable {
        let surum: Int
        let konumAdi: String
        let kerahatDk: HamKerahat
        let gunler: [HamGun]
        let muhafiz: [HamPlan]?
        let uyandirma: [HamUyandirma]?
        let konum: GevsekKonum?
        let canli: GevsekCanli?
        let geriAlinir: Bool?
    }

    /// Kotlin `MAKS_ADIM` (JS `MUHAFIZ_MAKS_ADIM`).
    static let azamiAdim = 6

    /// Kotlin `YukCozucu.coz` ile ayni katilik: eksik/yanlis alan → `gecersiz`.
    public static func coz(_ json: String?) -> SaatYukSonucu {
        guard let json, let veri = json.data(using: .utf8), !veri.isEmpty else { return .gecersiz }
        let cozucu = JSONDecoder()
        guard let baslik = try? cozucu.decode(SurumBasligi.self, from: veri) else { return .gecersiz }
        if baslik.surum > SaatSabitleri.desteklenenYukSurumu { return .surumYeni(baslik.surum) }
        guard baslik.surum >= 1, let ham = try? cozucu.decode(HamYuk.self, from: veri), !ham.gunler.isEmpty else {
            return .gecersiz
        }
        // v2+ yukte plan dizisi zorunludur (JS `muhafizPlaniGecerliMi`); v1'de yoktur.
        if ham.surum >= 2 && ham.muhafiz == nil { return .gecersiz }
        var gunler: [SaatGunu] = []
        for g in ham.gunler {
            guard SaatIletisi.isoTarihMi(g.tarih) else { return .gecersiz }
            var vakitler: [String: Int64] = [:]
            for ad in SaatSabitleri.vakitler {
                guard let ms = g.vakitler[ad] else { return .gecersiz }
                vakitler[ad] = ms
            }
            for k in g.kilinan where k == "gunes" || !SaatSabitleri.vakitler.contains(k) {
                return .gecersiz
            }
            gunler.append(SaatGunu(tarih: g.tarih, vakitler: vakitler, kilinan: Set(g.kilinan)))
        }
        var plan: [SaatPlanKaydi] = []
        for k in ham.muhafiz ?? [] {
            guard SaatIletisi.isoTarihMi(k.tarih),
                  k.vakit != "gunes", SaatSabitleri.vakitler.contains(k.vakit),
                  (1...4).contains(k.seviye) else { return .gecersiz }
            if let adim = k.adim, !(0..<azamiAdim).contains(adim) { return .gecersiz }
            plan.append(SaatPlanKaydi(
                id: k.id, ms: k.ms, tarih: k.tarih, vakit: k.vakit, seviye: k.seviye,
                baslik: k.baslik, govde: k.govde, titresim: k.titresim, acil: k.acil
            ))
        }
        var uyandirma: [SaatUyandirmaKaydi] = []
        for k in ham.uyandirma ?? [] {
            guard SaatIletisi.isoTarihMi(k.tarih), k.tur == "imsak" || k.tur == "teheccud", k.sonMs > k.ms else {
                return .gecersiz
            }
            uyandirma.append(SaatUyandirmaKaydi(
                id: k.id, ms: k.ms, sonMs: k.sonMs, tarih: k.tarih, tur: k.tur, baslik: k.baslik, govde: k.govde
            ))
        }
        return .basarili(SaatYuku(
            surum: ham.surum,
            konumAdi: ham.konumAdi,
            gunler: gunler.sorted { $0.tarih < $1.tarih },
            plan: plan.sorted { $0.ms < $1.ms },
            uyandirma: uyandirma.sorted { $0.ms < $1.ms },
            konum: ham.konum?.deger,
            kerahat: SaatKerahat(suruk: ham.kerahatDk.suruk, istiva: ham.kerahatDk.istiva, gurub: ham.kerahatDk.gurub),
            iftar: ham.canli?.iftar ?? [],
            geriAlinir: ham.geriAlinir == true
        ))
    }

    /// Wear `VakitAdi` → widget kodu (`imsak` → `sabah`; gerisi ayni).
    public static func widgetKodu(_ vakitAdi: String) -> String {
        return vakitAdi == "imsak" ? "sabah" : vakitAdi
    }
}

public extension SaatYuku {
    /// Widget kod uzayinda tum girisler (gunes dahil) — `VakitKarari`/`WidgetKarari` girdisi.
    var vakitAnlari: [SiriVakitAni] {
        var liste: [SiriVakitAni] = []
        for gun in gunler {
            for ad in SaatSabitleri.vakitler {
                if let ms = gun.vakitler[ad] {
                    liste.append(SiriVakitAni(vakit: SaatYukCozucu.widgetKodu(ad), ms: ms, tarih: gun.tarih))
                }
            }
        }
        return liste.sorted { $0.ms < $1.ms }
    }

    /// tarih → kilinmis vakitler (widget kodu, `VakitKarari.kilindiMi` sozlesmesi).
    var kilinanlar: [String: [String]] {
        var sozluk: [String: [String]] = [:]
        for gun in gunler where !gun.kilinan.isEmpty {
            sozluk[gun.tarih] = SaatSabitleri.vakitler.filter { gun.kilinan.contains($0) }.map(SaatYukCozucu.widgetKodu)
        }
        return sozluk
    }
}

/// Ana ekranin bir satiri (gunun bes kilinabilir vakti).
public struct SaatVakitSatiri: Equatable {
    /// Widget kodu (`sabah`...).
    public let kod: String
    public let ad: String
    public let ms: Int64
    public let kilindi: Bool
    public let aktif: Bool
}

public struct SaatEkranDurumu: Equatable {
    public let gorunum: WidgetGorunumu
    public let satirlar: [SaatVakitSatiri]
    /// "Kildim" dugmesinin karari (aday / zaten kilindi / vakit yok).
    public let kildim: SiriKildimKarari
    /// Veri var ama tukenmis (iPhone'da uygulama uzun suredir acilmadi).
    public let veriEski: Bool
}

public enum SaatKarari {
    static func bekleyenler(_ liste: [SaatBekleyen]) -> [SiriBekleyenKildim] {
        return liste.map { SiriBekleyenKildim(tarih: $0.tarih, vakit: $0.vakit) }
    }

    /// Ekranin tamami tek cagri: widget ile AYNI karar (`WidgetKarari.gorunum`,
    /// `VakitKarari.kildimKarari`). Kilinmislik = yuk ∪ iyimser bekleyen. Adlar `dil`de.
    public static func ekranDurumu(
        yuk: SaatYuku,
        bekleyenler liste: [SaatBekleyen],
        simdiMs: Int64,
        dil: String = ArayuzDili.varsayilan
    ) -> SaatEkranDurumu {
        let vakitler = yuk.vakitAnlari
        let kilinanlar = yuk.kilinanlar
        let bekleyen = bekleyenler(liste)
        let g = WidgetKarari.gorunum(vakitler: vakitler, kilinanlar: kilinanlar, bekleyenler: bekleyen, simdiMs: simdiMs)
        let satirlar = (g.gunTarihi.map { WidgetKarari.gunVakitleri(vakitler, tarih: $0) } ?? []).map { v in
            SaatVakitSatiri(
                kod: v.vakit,
                ad: VakitKarari.gorunenAd(v.vakit, dil: dil),
                ms: v.ms,
                kilindi: WidgetKarari.kilindiMi(v, kilinanlar: kilinanlar, bekleyenler: bekleyen),
                aktif: g.aktif == v
            )
        }
        let kildim = VakitKarari.kildimKarari(
            vakitler: vakitler, kilinanlar: kilinanlar, bekleyenler: bekleyen, simdiMs: simdiMs, dil: dil
        )
        return SaatEkranDurumu(gorunum: g, satirlar: satirlar, kildim: kildim, veriEski: g.aktif == nil && g.sonraki == nil)
    }

    /// Iyimser bekleyenleri ayiklar: yuk onu artik tasiyorsa (telefon isledi) ya da
    /// `bekleyenOmruMs`'ten eskiyse duser. Ayni tarih+vakit iki kez tutulmaz.
    public static func bekleyenleriSuz(_ liste: [SaatBekleyen], yuk: SaatYuku?, simdiMs: Int64) -> [SaatBekleyen] {
        var sonuc: [SaatBekleyen] = []
        for b in liste {
            if simdiMs - b.ms > SaatSabitleri.bekleyenOmruMs { continue }
            // Kildim: yuk onu artik tasiyorsa; Geri al: yuk artik tasimiyorsa telefon islemistir.
            if let yuk, yuk.gunler.contains(where: { $0.tarih == b.tarih && $0.kilinan.contains(b.vakit) }) != (b.geri == true) { continue }
            if sonuc.contains(where: { $0.tarih == b.tarih && $0.vakit == b.vakit }) { continue }
            sonuc.append(b)
        }
        return sonuc
    }
}
