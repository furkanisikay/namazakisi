import Foundation

/**
 * iOS WIDGET GORUNUM KARARI (issue #295) — SAF (yalniz Foundation).
 *
 * `src/core/widget/iosWidgetKarari.ts`'in Swift IKIZIDIR. Ortak fikstur:
 * `modules/expo-siri-kisayollari/test/widget-ios-ornek.json` (JS + `test/main.swift`).
 * Bu dosya pod'da derlenir VE widget uzantisina kopyalanir
 * (`plugins/withNamazWidget.js`); uzanti pod'a baglanmaz, bu yuzden UIKit/SwiftUI/
 * WidgetKit IMPORT ETMEZ.
 *
 * Kural ya da fikstur degisirse TS + Swift + fikstur BIRLIKTE degisir.
 */

public struct WidgetGorunumu: Equatable {
    /// Icinde bulunulan KILINABILIR vakit; gunes→ogle arasi / veri yok / tukenmisse nil.
    public let aktif: SiriVakitAni?
    /// Aktif vaktin cikisi (bir sonraki girisin ani).
    public let bitisMs: Int64?
    /// Kayit ∪ kuyrukta bekleyen "Kildim".
    public let kilindi: Bool
    /// Siradaki kilinabilir vakit (gunes atlanir).
    public let sonraki: SiriVakitAni?
    /// Gosterilen NAMAZ gunu (orta boy widget'in bes vakti).
    public let gunTarihi: String?
}

/// Widget / canli etkinlik "Kildim" dugmesine dokunus aninin karari (issue #295).
public enum WidgetDugmeKarari: Equatable {
    /// Dugmenin tasidigi vakit HALA kilinacak aday → kuyruga yaz, etkinligi kapat.
    case isaretle
    /// O vakit zaten kayitli ya da kuyrukta → yazma, etkinligi kapat (gorev bitmis).
    case zatenKilindi
    /// Vakit cikti / cizim bayat / veri yok → YAZMA ve etkinligi KAPATMA (yalniz tazele).
    case gecersiz
}

/// Kontrol Merkezi "Kildim" kontrolunun gorunumu (iOS 18 ControlWidget; Android hizli ayar
/// kutusu `KildimKutusuServisi` ikizi). `tarih`/`vakit` KAYIT kodudur; aday yoksa bostur
/// (dokunus `dugmeKarari`'nda `gecersiz` olur, hicbir sey yazilmaz).
public struct WidgetKontrolDurumu: Equatable, Sendable {
    public enum Tur: Equatable, Sendable { case kilinabilir, kilindi, vakitYok }
    public let tur: Tur
    public let baslik: String
    public let tarih: String
    public let vakit: String
}

public enum WidgetKarari {
    /// Kontrol Merkezi kontrolunun o anki durumu. Karar Siri "Kildim" ile AYNI
    /// (`VakitKarari.kildimKarari`); dokunusta `dugmeKarari` yeniden degerlendirir.
    /// `dil`: arayuz dili (`ArayuzDili.coz`); baslik CIZIM aninda bu dilde kurulur.
    public static func kontrolDurumu(
        vakitler: [SiriVakitAni]?,
        kilinanlar: [String: [String]],
        bekleyenler: [SiriBekleyenKildim],
        simdiMs: Int64,
        dil: String = ArayuzDili.varsayilan
    ) -> WidgetKontrolDurumu {
        let m = VakitMetinleri.dil(dil)
        guard let vakitler, !vakitler.isEmpty else {
            return WidgetKontrolDurumu(tur: .vakitYok, baslik: m.uygulamayiAcin, tarih: "", vakit: "")
        }
        switch VakitKarari.kildimKarari(
            vakitler: vakitler, kilinanlar: kilinanlar, bekleyenler: bekleyenler, simdiMs: simdiMs, dil: dil
        ) {
        case let .aday(v, kayit, ad):
            return WidgetKontrolDurumu(
                tur: .kilinabilir, baslik: VakitMetinleri.bicim(m.kontrolKildim, ["ad": ad]), tarih: v.tarih, vakit: kayit
            )
        case let .zatenKilindi(ad):
            return WidgetKontrolDurumu(tur: .kilindi, baslik: VakitMetinleri.bicim(m.kontrolKilindi, ["ad": ad]), tarih: "", vakit: "")
        case .vakitYok:
            return WidgetKontrolDurumu(tur: .vakitYok, baslik: m.kontrolVakitYok, tarih: "", vakit: "")
        }
    }

    /// Bir zaman cizelgesinde en fazla bu kadar sinir girdisi (~2 gun).
    public static let azamiSinir = 12

    /// Kilinmislik: kaydedilmis (widget kodu) ∪ kuyrukta bekleyen (KAYIT kodu).
    public static func kilindiMi(
        _ vakit: SiriVakitAni,
        kilinanlar: [String: [String]],
        bekleyenler: [SiriBekleyenKildim]
    ) -> Bool {
        return VakitKarari.kilindiMi(vakit, kilinanlar: kilinanlar, bekleyenler: bekleyenler)
    }

    public static func gorunum(
        vakitler: [SiriVakitAni],
        kilinanlar: [String: [String]],
        bekleyenler: [SiriBekleyenKildim],
        simdiMs: Int64
    ) -> WidgetGorunumu {
        let durum = VakitKarari.aktifVakitBul(vakitler, simdiMs: simdiMs)
        let sonGecen = vakitler.filter { $0.ms <= simdiMs }.max { $0.ms < $1.ms }
        let gun = durum.aktif?.tarih ?? sonGecen?.tarih ?? durum.sonraki?.tarih
        let kilindi = durum.aktif.map { kilindiMi($0, kilinanlar: kilinanlar, bekleyenler: bekleyenler) } ?? false
        return WidgetGorunumu(
            aktif: durum.aktif,
            bitisMs: durum.bitisMs,
            kilindi: kilindi,
            sonraki: durum.sonraki,
            gunTarihi: gun
        )
    }

    /// Simdiden SONRAKI vakit girisleri (gunes dahil), sirali ve tekil — zaman cizelgesi girdileri.
    /// Dakikalik girdi YOK: geri sayimi sistem cizer (`Text(timerInterval:)`).
    public static func sinirlar(_ vakitler: [SiriVakitAni], simdiMs: Int64, azami: Int = azamiSinir) -> [Int64] {
        let anlar = Set(vakitler.map { $0.ms }.filter { $0 > simdiMs }).sorted()
        return Array(anlar.prefix(max(0, azami)))
    }

    /// Bir namaz gununun bes kilinabilir vakti, sirali.
    public static func gunVakitleri(_ vakitler: [SiriVakitAni], tarih: String) -> [SiriVakitAni] {
        return vakitler
            .filter { $0.tarih == tarih && VakitKarari.kilinabilir.contains($0.vakit) }
            .sorted { $0.ms < $1.ms }
    }

    /// Dokunus aninda karar YENIDEN degerlendirilir (Android `dokunusGecerliMi` ikizi):
    /// zaman cizelgesi bayat bir vakti cizmis olabilir. `vakit` KAYIT kodudur (`imsak`).
    /// "Gecersiz"de etkinlik KAPATILMAZ: kullanici "bastim, kapandi ama isaretlenmedi"
    /// yasamasin; dogru durumu bir sonraki esitleme (one gelis) kurar.
    public static func dugmeKarari(
        tarih: String,
        vakit: String,
        vakitler: [SiriVakitAni]?,
        kilinanlar: [String: [String]],
        bekleyenler: [SiriBekleyenKildim],
        simdiMs: Int64
    ) -> WidgetDugmeKarari {
        let kayitta = (kilinanlar[tarih] ?? []).contains { VakitKarari.kayitVakti($0) == vakit }
        let kuyrukta = bekleyenler.contains { $0.tarih == tarih && $0.vakit == vakit }
        if kayitta || kuyrukta { return .zatenKilindi }
        guard let vakitler else { return .gecersiz }
        let karar = VakitKarari.kildimKarari(
            vakitler: vakitler, kilinanlar: kilinanlar, bekleyenler: bekleyenler, simdiMs: simdiMs
        )
        if case let .aday(aday, kayitVakti, _) = karar, aday.tarih == tarih, kayitVakti == vakit {
            return .isaretle
        }
        return .gecersiz
    }
}

// MARK: - Gunun ayeti (#380 iOS ikizi) — yuk v1 ve "su anki kayit" karari

/**
 * GUNUN AYETI YUKU (v1) — sozlesme `docs/ajan/gunun-ayeti.md`. JS (`GununAyetiServisi`)
 * plani (sikliga gore 7-14 gun) App Group'a yazar (`SiriDeposu.gununAyetiYaz`); native ayet SECMEZ ve
 * namaz vakti HESAPLAMAZ: `baslangicMs <= simdi` olan SON kaydi cizer, plan biterse son
 * kaydi gostermeye devam eder. Metinler JS'te etkin dilde cozulmus gelir (native ek
 * ceviri tasimaz). Bu tip `duvar`, `sahneler` ve plan `vakitler`'ini OKUMAZ (widget ve saat
 * kullanmaz; Codable bilinmeyen anahtari atlar): duvar kagidi bunlari ayri ve hosgorulu
 * cozer (`GununAyetiKarari.duvarEki`, asagida) — bozuk duvar alani widget'i bosaltmaz.
 *
 * Bu bolum bilincli olarak `WidgetKarari.swift` icindedir: dosya zaten pod'da derlenir,
 * widget uzantisina kopyalanir ve CI Swift testinin derleme listesindedir (yeni bir dosya
 * hepsine ayrica eklenmek zorunda kalirdi).
 */
public struct GununAyetiMetinleri: Codable, Equatable, Sendable {
    /// Ust etiket ("GÜNÜN AYETİ").
    public let etiket: String
    /// Sigmayan boyutta gosterilen "dokunun" metni.
    public let sigmiyor: String
    public let acin: String
    /// Arapca cizildiginde kaynak ("Arapça: Tanzil").
    public let arapcaKaynagi: String
    public var bilgiEtiketi: String? = nil
    public var bilgiIpucu: String? = nil
}

/// "Ikisi": ayetin altindaki bilgi. Widget `soru`yu, duvar kagidi `cumle`yi gosterir. Kotlin `BilgiEki` ikizi.
public struct BilgiEki: Codable, Equatable, Sendable {
    public let soru: String
    public let cumle: String
    public let kunye: String
}

public struct KutuAyeti: Codable, Equatable, Sendable {
    public let ref: String
    public let ar: String
    public let meal: String?
    public let kisaKunye: String
    public let mealKaynagi: String?
}

/// Ayet ailesinin widget'lari: icerigi tur belirler, uygulamadaki secim yalniz ekrani ve kilit ekranini
/// yonetir. Ham deger derin baglantinin `icerik` alanidir. Kotlin `AyetWidgetTuru` ikizi.
public enum AyetWidgetTuru: String, CaseIterable, Sendable {
    case ayet, bilgi, ikisi

    /// WidgetKit `kind`; yayimlandiktan sonra DEGISTIRILMEZ (ana ekrandaki widget'lar duser).
    public var kind: String {
        switch self {
        case .ayet: return "GununAyetiWidget"
        case .bilgi: return "GununBilgisiWidget"
        case .ikisi: return "AyetVeBilgiWidget"
        }
    }
}

public struct GununAyetiKaydi: Codable, Equatable, Sendable {
    /// Namaz gunu (`YYYY-MM-DD`).
    public let gun: String
    /// Kaydin gecerli oldugu an (imsak; sik degisen ayette gun ici an), epoch ms.
    public let baslangicMs: Int64
    public let ref: String
    /// Tanzil Uthmani, birebir.
    public let ar: String
    /// Etkin dildeki meal; meali olmayan dilde nil (yalniz Arapca cizilir).
    public let meal: String?
    /// "İnşirâh 94:6" / "Quran 94:6".
    public let kisaKunye: String
    /// "Rowwad Translation Center, QuranEnc 1.0.4"; meal yoksa nil.
    public let mealKaynagi: String?
    /// Doluysa kayit bir bilgidir: `ar` bos, `meal` cevaptir.
    public let soru: String?
    public let ek: BilgiEki?
    /// Bilgi widget'larinin sorusu.
    public let kutuSoru: String?
    /// Ayet widget'inin ayeti; yalniz kaydin kendisi gunun ayeti degilse.
    public let kutuAyet: KutuAyeti?

    public init(
        gun: String, baslangicMs: Int64, ref: String, ar: String, meal: String?, kisaKunye: String, mealKaynagi: String?,
        soru: String? = nil, ek: BilgiEki? = nil, kutuSoru: String? = nil, kutuAyet: KutuAyeti? = nil
    ) {
        self.gun = gun
        self.baslangicMs = baslangicMs
        self.ref = ref
        self.ar = ar
        self.meal = meal
        self.kisaKunye = kisaKunye
        self.mealKaynagi = mealKaynagi
        self.soru = soru
        self.ek = ek
        self.kutuSoru = kutuSoru
        self.kutuAyet = kutuAyet
    }
}

public struct GununAyetiYuku: Codable, Equatable, Sendable {
    public let v: Int
    public let dil: String
    public let metin: GununAyetiMetinleri
    public let plan: [GununAyetiKaydi]
}

/// Zaman cizelgesi girdisi: `ms` aninda `kayit` gosterilir.
public struct GununAyetiGirdisi: Equatable, Sendable {
    public let ms: Int64
    public let kayit: GununAyetiKaydi
}

public enum GununAyetiKarari {
    /// Desteklenen yuk surumu; baska surum okunmaz (bos durum cizilir).
    public static let surum = 1

    /// Bir zaman cizelgesindeki en cok girdi (saatlik ayette yaklasik iki gun).
    static let girdiSiniri = 48

    /// Ham JSON → yuk. Bozuk / baska surum / bos plan → nil.
    public static func coz(_ ham: String?) -> GununAyetiYuku? {
        guard let ham, let veri = ham.data(using: .utf8),
              let yuk = try? JSONDecoder().decode(GununAyetiYuku.self, from: veri),
              yuk.v == surum, !yuk.plan.isEmpty else { return nil }
        return yuk
    }

    /// Baslangica gore sirali (JS sirali yazar; savunma). Esit baslangicta yazim sirasi korunur.
    static func sirali(_ plan: [GununAyetiKaydi]) -> [GununAyetiKaydi] {
        return plan.enumerated()
            .sorted {
                $0.element.baslangicMs != $1.element.baslangicMs
                    ? $0.element.baslangicMs < $1.element.baslangicMs
                    : $0.offset < $1.offset
            }
            .map { $0.element }
    }

    /// Simdi gosterilecek kayit: `baslangicMs <= simdi` olan SON kayit. Plan bittiyse bu
    /// zaten son kayittir (bayat ama bos ekrandan iyi); hicbiri baslamadiysa (cihaz saati
    /// geri, plan erken yazildi) ILK kayit. Bos plan → nil.
    public static func gecerliKayit(_ plan: [GununAyetiKaydi], simdiMs: Int64) -> GununAyetiKaydi? {
        let liste = sirali(plan)
        return liste.last(where: { $0.baslangicMs <= simdiMs }) ?? liste.first
    }

    /// Zaman cizelgesi: simdiki kayit `simdiMs` aninda + baslangici gelecekte olan her kayit
    /// kendi `baslangicMs`'inde. Plan bittiyse tek girdi (son kayit). En cok `girdiSiniri` girdi:
    /// saatlik ayette plan 170'i asar, WidgetKit her girdiyi onceden cizer; kalani `.atEnd` ister.
    public static func girdiler(_ plan: [GununAyetiKaydi], simdiMs: Int64) -> [GununAyetiGirdisi] {
        guard let simdiki = gecerliKayit(plan, simdiMs: simdiMs) else { return [] }
        let gelecek = sirali(plan).filter { $0.baslangicMs > simdiMs && $0.baslangicMs > simdiki.baslangicMs }
        return [GununAyetiGirdisi(ms: simdiMs, kayit: simdiki)]
            + gelecek.prefix(girdiSiniri - 1).map { GununAyetiGirdisi(ms: $0.baslangicMs, kayit: $0) }
    }

    /// Serif tasarimda (New York; Android'de Noto Serif) OLMAYAN yazilar: Ibrani, N'Ko, Gurcu, Devanagari, Bengal, Gucarati, Tamil,
    /// Telugu, Kannada, Malayalam, Sinhala, Tay, Khmer, Hangil, Ge'ez, Han (CJK), kana (Hiragana, Katakana) ve
    /// CJK/tam genislik noktalama. Kotlin ikizi
    /// `GununAyetiKurallari.SERIFSIZ_ARALIKLAR` (ayni araliklar, ayni sira).
    public static let serifsizAraliklar: [ClosedRange<UInt32>] = [
        0x0590...0x05FF, 0x07C0...0x07FF, 0x0900...0x097F, 0x0980...0x09FF, 0x0A80...0x0AFF, 0x0B80...0x0BFF,
        0x0C00...0x0C7F, 0x0C80...0x0CFF, 0x0D00...0x0D7F, 0x0D80...0x0DFF, 0x0E00...0x0E7F, 0x10A0...0x10FF,
        0x1100...0x11FF, 0x1200...0x139F, 0x1780...0x17FF, 0x1C90...0x1CBF, 0x2D00...0x2D2F, 0x2D80...0x2DDF,
        0x3000...0x303F, 0x3040...0x30FF, 0x3130...0x318F, 0x31F0...0x31FF, 0x3400...0x4DBF, 0x4E00...0x9FFF,
        0xA960...0xA97F, 0xAB00...0xAB2F, 0xAC00...0xD7FF, 0xF900...0xFAFF, 0xFB1D...0xFB4F, 0xFF00...0xFFEF,
    ]

    /// Meal serif yazi tipiyle mi cizilir? Ibrani, N'Ko, Gurcu, Ge'ez (Amharca), Devanagari, Bengal, Gucarati, Tamil, Telugu, Kannada, Malayalam,
    /// Sinhala, Tay, Khmer, Korece, Cince ve Japonca (kanji, kana)
    /// yazilarinda serif tasarim yok → sistem tasarimi; aksi halde Latin noktalama serif, harfler
    /// sistem yedeginden karisik cizilirdi. Vietnamca (Latin + yigilmis ses isareti) serif kalir.
    /// Kotlin ikizi `GununAyetiKurallari.mealSerifMi`.
    public static func mealSerifMi(_ meal: String) -> Bool {
        return !meal.unicodeScalars.contains { s in serifsizAraliklar.contains { $0.contains(s.value) } }
    }

    /// Arapcasiz govde: meal; meali olmayan dilde (ar ve mealsiz diller ku, tk, tt, sd, pl) kisa kunye.
    /// Kisayollar gorseli kisisellestirmeden (taslak 2) beri bunu KULLANMAZ: meali olmayan dilde
    /// Arapca cizer (`duvardaArapca`).
    public static func gorselGovdesi(_ kayit: GununAyetiKaydi) -> String {
        kayit.meal ?? kayit.kisaKunye
    }

    /// Widget ve erisim etiketinin govdesi: meal; meali olmayan dilde Arapca metin.
    public static func widgetGovdesi(_ kayit: GununAyetiKaydi) -> String {
        kayit.meal ?? kayit.ar
    }

    /// Kaydin bu widget turundeki hali; tur icin icerik yoksa (eski yuk) nil → "uygulamayi acin". Bilgide yalniz
    /// soru gorunur, cevap dokununca acilir (duvar kagidina dokunulamaz: orada cevap yazar).
    /// Kotlin `widgetKaydi` / `widgetMetni` ikizi.
    public static func widgetKaydi(_ k: GununAyetiKaydi, tur: AyetWidgetTuru, metin: GununAyetiMetinleri) -> GununAyetiKaydi? {
        if tur == .bilgi {
            guard let soru = k.kutuSoru else { return nil }
            return GununAyetiKaydi(
                gun: k.gun, baslangicMs: k.baslangicMs, ref: k.ref, ar: "", meal: soru, kisaKunye: metin.bilgiIpucu ?? "", mealKaynagi: nil, soru: soru
            )
        }
        if k.kutuAyet == nil, k.soru != nil { return nil }
        let a = k.kutuAyet ?? KutuAyeti(ref: k.ref, ar: k.ar, meal: k.meal, kisaKunye: k.kisaKunye, mealKaynagi: k.mealKaynagi)
        let ek = tur == .ikisi ? k.kutuSoru.map { BilgiEki(soru: $0, cumle: "", kunye: "") } : nil
        return GununAyetiKaydi(
            gun: k.gun, baslangicMs: k.baslangicMs, ref: a.ref, ar: a.ar, meal: a.meal, kisaKunye: a.kisaKunye, mealKaynagi: a.mealKaynagi, ek: ek
        )
    }

    public static func widgetMetni(_ tur: AyetWidgetTuru, metin: GununAyetiMetinleri) -> GununAyetiMetinleri {
        guard tur == .bilgi, let etiket = metin.bilgiEtiketi else { return metin }
        return GununAyetiMetinleri(etiket: etiket, sigmiyor: metin.sigmiyor, acin: metin.acin, arapcaKaynagi: metin.arapcaKaynagi)
    }

    /// Kunye satiri: "kisaKunye · mealKaynagi" (+ Arapca cizildiyse " · Arapça: Tanzil").
    /// Meal kaynagi gosterildigi her yuzeyde ZORUNLU (QuranEnc kosulu).
    public static func kunyeSatiri(_ kayit: GununAyetiKaydi, metin: GununAyetiMetinleri, arapcaVar: Bool) -> String {
        var parcalar = [kayit.kisaKunye]
        if let k = kayit.mealKaynagi, !k.isEmpty { parcalar.append(k) }
        if arapcaVar { parcalar.append(metin.arapcaKaynagi) }
        return parcalar.joined(separator: " · ")
    }

    /// Duvar kagidinda Arapca cizilir mi? Ayar acik ya da meal yok (Kotlin `duvardaArapca` ikizi).
    public static func duvardaArapca(_ kayit: GununAyetiKaydi, ayar: DuvarAyari) -> Bool {
        (ayar.arapca || kayit.meal == nil) && !kayit.ar.isEmpty
    }

    /// Duvar kagidinin ATIF satiri (kunyenin altinda, her gorselde): meal kaynagi + Arapca
    /// gorunuyorsa (ya da meal yoksa) Arapca kaynagi. Kotlin `atifSatiri` ikizi.
    public static func atifSatiri(_ kayit: GununAyetiKaydi, metin: GununAyetiMetinleri, arapcaGorunuyor: Bool) -> String {
        var parcalar: [String] = []
        if kayit.meal != nil, let k = kayit.mealKaynagi, !k.isEmpty { parcalar.append(k) }
        if arapcaGorunuyor || kayit.meal == nil, !metin.arapcaKaynagi.trimmingCharacters(in: .whitespaces).isEmpty {
            parcalar.append(metin.arapcaKaynagi)
        }
        return parcalar.joined(separator: " · ")
    }

    /// Yukun duvar kagidi eki: `duvar` ayari (JS `duvarAyariNormalize` ile AYNI varsayilanlar),
    /// vakit gokleri ve plan kayitlarinin vakitleri. Hicbir zaman nil degil: yuk yok ya da bozuksa
    /// varsayilan ayar + bos gokler (cizici gece zeminine duser).
    public static func duvarEki(_ ham: String?) -> GununAyetiDuvarEki {
        guard let ham, let veri = ham.data(using: .utf8),
              let e = try? JSONDecoder().decode(DuvarEkiHam.self, from: veri) else {
            return GununAyetiDuvarEki(duvar: DuvarAyari.normalize(nil), sahneler: [:], vakitler: [:])
        }
        var vakitler: [String: [Int64]] = [:]
        for kayit in e.plan ?? [] {
            guard let gun = kayit["gun"]?.metin, let dizi = kayit["vakitler"]?.dizi, dizi.count == 5 else { continue }
            let ms = dizi.compactMap { $0.sayi }.filter { abs($0) < 9e15 }.map { Int64($0) }
            if ms.count == 5 { vakitler[gun] = ms }
        }
        return GununAyetiDuvarEki(duvar: DuvarAyari.normalize(e.duvar), sahneler: e.sahneler ?? [:], vakitler: vakitler, anlar: DuvarAnlari.yukCoz(e.anlar))
    }
}

// MARK: - Gunun ayeti duvar kagidi kisisellestirme (taslak 2) — `src/core/icerik/duvarTasarimi.ts` ikizi

/*
 * DUVAR KAGIDI TASARIM SOZLESMESI (SAF, yalniz Foundation): JS `src/core/icerik/duvarTasarimi.ts`
 * + `gununAyetiYuku.duvarAyariNormalize` ve Kotlin `cekirdek/GununAyeti.kt` ikizi. Eslik ornegi
 * `android/app/src/test/resources/duvar-tasarim-ornek.json` (Swift testi `test/main.swift` §14).
 * Kural ya da ornek degisirse JS + Kotlin + Swift BIRLIKTE degisir. Bu dosya widget ve saat
 * hedeflerine de kopyalanir: CoreGraphics/UIKit YOK, yalniz Double. Cizici
 * `targets/siri-kisayollari/GununAyetiGorseliIntent.swift`.
 */

/// Hosgorulu JSON degeri: JS'in `typeof` denetimlerini birebir taklit etmek icin. JSON `true`
/// SAYI DEGILDIR (`JSONSerialization` Darwin'de onu NSNumber yapar ve `as? Double`'dan gecirirdi;
/// `JSONDecoder` Bool ile sayiyi ayirir).
public enum DuvarJson: Decodable, Equatable, Sendable {
    case mantik(Bool)
    case sayi(Double)
    case metin(String)
    case dizi([DuvarJson])
    case nesne([String: DuvarJson])
    case bos

    public init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() {
            self = .bos
        } else if let b = try? c.decode(Bool.self) {
            self = .mantik(b)
        } else if let d = try? c.decode(Double.self) {
            self = .sayi(d)
        } else if let s = try? c.decode(String.self) {
            self = .metin(s)
        } else if let a = try? c.decode([DuvarJson].self) {
            self = .dizi(a)
        } else if let o = try? c.decode([String: DuvarJson].self) {
            self = .nesne(o)
        } else {
            self = .bos
        }
    }

    public subscript(_ anahtar: String) -> DuvarJson? {
        if case let .nesne(o) = self { return o[anahtar] }
        return nil
    }

    /// Sonlu sayi (JS `typeof v === 'number' && Number.isFinite(v)`).
    public var sayi: Double? {
        if case let .sayi(d) = self, d.isFinite { return d }
        return nil
    }

    public var metin: String? {
        if case let .metin(s) = self { return s }
        return nil
    }

    public var mantik: Bool? {
        if case let .mantik(b) = self { return b }
        return nil
    }

    public var dizi: [DuvarJson]? {
        if case let .dizi(a) = self { return a }
        return nil
    }
}

/// JS `sinirla`: sonlu sayi → [alt, ust]; degilse varsayilan.
private func duvarSinirla(_ v: DuvarJson?, _ alt: Double, _ ust: Double, _ varsayilan: Double) -> Double {
    guard let d = v?.sayi else { return varsayilan }
    return min(ust, max(alt, d))
}

private func duvarSecim(_ v: DuvarJson?, _ secenekler: [String], _ varsayilan: String) -> String {
    guard let s = v?.metin, secenekler.contains(s) else { return varsayilan }
    return s
}

public struct DuvarYaziAyari: Equatable, Sendable {
    /// Yazi blogunun DIKEY MERKEZI (ekran kesri); nil = ekranin varsayilani. Kilit ve ana ayri.
    public var kilitY: Double?
    public var anaY: Double?
    /// Yazi boyutu carpani (0,7–1,6).
    public var olcek: Double
    /// `bas` | `orta` | `son`.
    public var hiza: String
    /// `klasik` | `zarif` | `sade`.
    public var tip: String

    public init(kilitY: Double?, anaY: Double?, olcek: Double, hiza: String, tip: String) {
        self.kilitY = kilitY
        self.anaY = anaY
        self.olcek = olcek
        self.hiza = hiza
        self.tip = tip
    }

    public static let varsayilan = DuvarYaziAyari(kilitY: nil, anaY: nil, olcek: 1, hiza: "orta", tip: "klasik")

    /// JS `yaziAyariNormalize` ikizi.
    public static func normalize(_ ham: DuvarJson?) -> DuvarYaziAyari {
        let yKes: (DuvarJson?) -> Double? = { v in v?.sayi.map { min(1, max(0, $0)) } }
        return DuvarYaziAyari(
            kilitY: yKes(ham?["kilitY"]),
            anaY: yKes(ham?["anaY"]),
            olcek: duvarSinirla(ham?["olcek"], 0.7, 1.6, varsayilan.olcek),
            hiza: duvarSecim(ham?["hiza"], ["bas", "orta", "son"], varsayilan.hiza),
            tip: duvarSecim(ham?["tip"], ["klasik", "zarif", "sade"], varsayilan.tip)
        )
    }
}

/// Ozel anlarin ayari (`duvar.an`). `durum`: durum yazisi gorunsun mu; `kilitY`/`anaY`: yazinin dikey
/// merkezi, nil = ayetin hemen ustunde. JS `DuvarAnAyari` ikizi.
public struct DuvarAnAyari: Equatable, Sendable {
    public var acik: Bool
    public var durum: Bool
    public var kilitY: Double?
    public var anaY: Double?

    public init(acik: Bool = true, durum: Bool = true, kilitY: Double? = nil, anaY: Double? = nil) {
        self.acik = acik
        self.durum = durum
        self.kilitY = kilitY
        self.anaY = anaY
    }

    public static func normalize(_ ham: DuvarJson?) -> DuvarAnAyari {
        let yKes: (DuvarJson?) -> Double? = { v in v?.sayi.map { min(1, max(0, $0)) } }
        return DuvarAnAyari(
            acik: ham?["acik"]?.mantik != false, durum: ham?["durum"]?.mantik != false, kilitY: yKes(ham?["kilitY"]), anaY: yKes(ham?["anaY"])
        )
    }
}

public struct DuvarSusAyari: Equatable, Sendable {
    /// `yildiz` | `mihrap` | `girih` | `yok`.
    public var tur: String
    /// 0–1.
    public var belirginlik: Double

    public init(tur: String, belirginlik: Double) {
        self.tur = tur
        self.belirginlik = belirginlik
    }

    public static let varsayilan = DuvarSusAyari(tur: "yildiz", belirginlik: 0.5)

    /// JS `susAyariNormalize` ikizi.
    public static func normalize(_ ham: DuvarJson?) -> DuvarSusAyari {
        DuvarSusAyari(
            tur: duvarSecim(ham?["tur"], ["yildiz", "mihrap", "girih", "yok"], varsayilan.tur),
            belirginlik: duvarSinirla(ham?["belirginlik"], 0, 1, varsayilan.belirginlik)
        )
    }
}

public struct DuvarFotoAyari: Equatable, Sendable {
    /// Uygulamanin kendi kopyasinin adi (`duvar-foto-<ozet>.jpg`); nil = secilmedi.
    public var dosya: String?
    /// Siyah ortu 0–0,85.
    public var karartma: Double
    /// 0–1 (cizicide yaricap: kisa kenarin %0–%4'u).
    public var bulaniklik: Double
    /// Kirpma merkezi (gorsel kesri) ve yakinlik (1–4).
    public var x: Double
    public var y: Double
    public var yakinlik: Double
    /// Acikken yazi rengi ve yazi arkasi perde fotografa gore secilir (`okunurlukKarari`).
    public var okunurluk: Bool

    public init(dosya: String?, karartma: Double, bulaniklik: Double, x: Double, y: Double, yakinlik: Double, okunurluk: Bool) {
        self.dosya = dosya
        self.karartma = karartma
        self.bulaniklik = bulaniklik
        self.x = x
        self.y = y
        self.yakinlik = yakinlik
        self.okunurluk = okunurluk
    }

    public static let varsayilan = DuvarFotoAyari(dosya: nil, karartma: 0.4, bulaniklik: 0.15, x: 0.5, y: 0.5, yakinlik: 1, okunurluk: true)

    /// JS `fotoAyariNormalize` ikizi.
    public static func normalize(_ ham: DuvarJson?) -> DuvarFotoAyari {
        let ad = ham?["dosya"]?.metin
        return DuvarFotoAyari(
            dosya: ad.flatMap { DuvarAyari.fotoAdiGecerliMi($0) ? $0 : nil },
            karartma: duvarSinirla(ham?["karartma"], 0, 0.85, varsayilan.karartma),
            bulaniklik: duvarSinirla(ham?["bulaniklik"], 0, 1, varsayilan.bulaniklik),
            x: duvarSinirla(ham?["x"], 0, 1, varsayilan.x),
            y: duvarSinirla(ham?["y"], 0, 1, varsayilan.y),
            yakinlik: duvarSinirla(ham?["yakinlik"], 1, 4, varsayilan.yakinlik),
            okunurluk: ham?["okunurluk"]?.mantik != false
        )
    }
}

/// Duvar kagidi ayari (yuk `duvar`). JS `DuvarKagidiAyari` ikizi.
public struct DuvarAyari: Equatable, Sendable {
    public var acik: Bool
    /// `kilit` | `ana` | `ikisi`.
    public var yer: String
    /// `gece` | `kagit` | `palet` | gok (`imsak`…`yatsi`) | `foto`.
    public var zemin: String
    public var arapca: Bool
    public var paletRenk: String
    public var vakteUysun: Bool
    public var yazi: DuvarYaziAyari
    public var sus: DuvarSusAyari
    public var foto: DuvarFotoAyari
    /// Kilit ekraninda saatin kapladigi dikey alan (bu cihazda olculen/ayarlanan); nil = platform
    /// varsayilani (`DuvarTasarimi.varsayilanSaatAlani`). JS `saatAlani` ikizi.
    public var saatAlani: DuvarBandi?
    public var an: DuvarAnAyari

    public init(
        acik: Bool, yer: String, zemin: String, arapca: Bool, paletRenk: String, vakteUysun: Bool,
        yazi: DuvarYaziAyari, sus: DuvarSusAyari, foto: DuvarFotoAyari, saatAlani: DuvarBandi?, an: DuvarAnAyari = DuvarAnAyari()
    ) {
        self.acik = acik
        self.yer = yer
        self.zemin = zemin
        self.arapca = arapca
        self.paletRenk = paletRenk
        self.vakteUysun = vakteUysun
        self.yazi = yazi
        self.sus = sus
        self.foto = foto
        self.saatAlani = saatAlani
        self.an = an
    }

    public static let varsayilanZemin = "imsak"
    public static let varsayilanPalet = "#2E7D32"

    /// JS `duvarAyariNormalize` ikizi: bozuk ya da eksik kayit varsayilanla tamamlanir; eski (v1
    /// alanli) kayit zeminini korur.
    public static func normalize(_ ham: DuvarJson?) -> DuvarAyari {
        let palet = ham?["paletRenk"]?.metin
        return DuvarAyari(
            acik: ham?["acik"]?.mantik == true,
            yer: duvarSecim(ham?["yer"], ["kilit", "ana", "ikisi"], "kilit"),
            zemin: duvarSecim(ham?["zemin"], DuvarTasarimi.zeminler, varsayilanZemin),
            arapca: ham?["arapca"]?.mantik == true,
            paletRenk: palet.flatMap { DuvarTasarimi.rgb($0) != nil ? $0 : nil } ?? varsayilanPalet,
            vakteUysun: ham?["vakteUysun"]?.mantik != false,
            yazi: DuvarYaziAyari.normalize(ham?["yazi"]),
            sus: DuvarSusAyari.normalize(ham?["sus"]),
            foto: DuvarFotoAyari.normalize(ham?["foto"]),
            saatAlani: DuvarTasarimi.saatAlaniNormalize(ham?["saatAlani"]),
            an: (ham?["an"]).map { DuvarAnAyari.normalize($0) } ?? DuvarAnAyari(acik: ham?["zemin"]?.metin != "foto")
        )
    }

    /// `^duvar-foto-[0-9a-z]{4,40}\.(jpg|png)$` (JS `fotoAyariNormalize`): yol tasinmaz, yalniz ad.
    public static func fotoAdiGecerliMi(_ ad: String) -> Bool {
        let u = Array(ad.unicodeScalars)
        let onEk = Array("duvar-foto-".unicodeScalars)
        guard u.count >= onEk.count + 4 + 4, Array(u.prefix(onEk.count)) == onEk else { return false }
        let son = Array(u.suffix(4))
        guard son == Array(".jpg".unicodeScalars) || son == Array(".png".unicodeScalars) else { return false }
        let govde = u[onEk.count ..< (u.count - 4)]
        guard (4 ... 40).contains(govde.count) else { return false }
        return govde.allSatisfy { (0x30 ... 0x39).contains($0.value) || (0x61 ... 0x7A).contains($0.value) }
    }
}

// MARK: Gok sahneleri (VERI; JS `GOK_SAHNELERI` yukte `sahneler` olarak gelir)

public struct DuvarRenkDuragi: Decodable, Equatable, Sendable {
    public let konum: Double
    public let renk: String
}

/// Gok cismi. `hilal`: (x,y,r) dairesinden (x+kesX, y+kesY, kesR) dairesi CIKARILIR (kesX/kesR
/// genislik, kesY yukseklik kesri). `konumlar` sirali adaylar (`cisimKonumuSec`).
public struct DuvarGokCismi: Decodable, Equatable, Sendable {
    public let tur: String
    public let konumlar: [[Double]]
    public let r: Double
    public let renk: String
    public let opaklik: Double
    public let kesX: Double?
    public let kesY: Double?
    public let kesR: Double?
    public let isimaR: Double?
    public let isimaRenk: String?
    public let isimaOpaklik: Double?
}

public struct DuvarYildizi: Decodable, Equatable, Sendable {
    public let x: Double
    public let y: Double
    public let r: Double
    public let opaklik: Double
}

/// Cismin merkezinden (x, y) ucuna uzanan isik huzmesi.
public struct DuvarHuzmesi: Decodable, Equatable, Sendable {
    public let x: Double
    public let y: Double
    public let kalinlik: Double
    public let renk: String
    public let opaklik: Double
}

public struct DuvarCokgeni: Decodable, Equatable, Sendable {
    public let noktalar: [[Double]]
    public let renk: String
    public let opaklik: Double
}

public struct DuvarGokSahnesi: Decodable, Equatable, Sendable {
    public let gradyan: [DuvarRenkDuragi]
    public let yildizlar: [DuvarYildizi]
    public let cisim: DuvarGokCismi?
    public let huzmeler: [DuvarHuzmesi]
    /// Ufuk/zemin cokgenleri (en son, cisimden SONRA cizilir).
    public let ufuk: [DuvarCokgeni]
    /// Yazi rengi. Kunye ve atif ayni rengin %72 ve %55 opakligi.
    public let metin: String
}

/// Yukun duvar kagidi eki (`GununAyetiKarari.duvarEki`).
public struct GununAyetiDuvarEki: Equatable, Sendable {
    public let duvar: DuvarAyari
    /// Gok adi (`imsak`…`yatsi`) → sahne; yok/bozuksa bos (cizici gece zeminine duser).
    public let sahneler: [String: DuvarGokSahnesi]
    /// Namaz gunu (`YYYY-MM-DD`) → [imsak, gunes, ikindi, aksam, yatsi] ms (konum yoksa yok).
    public let vakitler: [String: [Int64]]
    public let anlar: DuvarAnlariYuku

    public init(duvar: DuvarAyari, sahneler: [String: DuvarGokSahnesi], vakitler: [String: [Int64]], anlar: DuvarAnlariYuku = DuvarAnlariYuku()) {
        self.duvar = duvar
        self.sahneler = sahneler
        self.vakitler = vakitler
        self.anlar = anlar
    }
}

/// Her alan ayri ve hosgorulu cozulur: bozuk `sahneler` ayari, bozuk `duvar` gokleri dusurmez.
struct DuvarEkiHam: Decodable {
    let duvar: DuvarJson?
    let sahneler: [String: DuvarGokSahnesi]?
    let plan: [DuvarJson]?
    let anlar: DuvarJson?

    enum Anahtar: String, CodingKey { case duvar, sahneler, plan, anlar }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Anahtar.self)
        duvar = try? c.decodeIfPresent(DuvarJson.self, forKey: .duvar)
        sahneler = try? c.decodeIfPresent([String: DuvarGokSahnesi].self, forKey: .sahneler)
        plan = try? c.decodeIfPresent([DuvarJson].self, forKey: .plan)
        anlar = try? c.decodeIfPresent(DuvarJson.self, forKey: .anlar)
    }
}

// MARK: Kurallar

public struct DuvarBandi: Equatable, Sendable, CustomStringConvertible {
    public let ust: Double
    public let alt: Double
    public init(ust: Double, alt: Double) {
        self.ust = ust
        self.alt = alt
    }
    public var description: String { "[\(ust), \(alt)]" }
}

public struct DuvarYerlesimi: Equatable, Sendable {
    /// Blogun ust kenari (ekran kesri).
    public let ust: Double
    public let bant: DuvarBandi
}

public struct DuvarOkunurluk: Equatable, Sendable {
    public let metin: String
    public let perde: String
    public let perdeOpakligi: Double
}

/// gece/kagit/palet zemininin renkleri (RGB, 0xRRGGBB). Kotlin `DuvarRenkleri` ikizi.
public struct DuvarZeminRenkleri: Equatable, Sendable {
    public let zemin: UInt32
    public let metin: UInt32
    public let kunye: UInt32
    public let atif: UInt32
    public let sus: UInt32
    public let susOpakligi: Double
}

public struct DuvarDikdortgen: Equatable, Sendable {
    public let x: Double
    public let y: Double
    public let genislik: Double
    public let yukseklik: Double
}

public enum DuvarHizasi: Equatable, Sendable { case sol, orta, sag }

public enum DuvarYazitipi: Equatable, Sendable {
    /// Sistem serif tasarimi (New York).
    case serif
    case sistem
    /// Amiri (OFL; "Zarif").
    case amiri
}

public enum DuvarTasarimi {
    public static let goklar = ["imsak", "kusluk", "ikindi", "aksam", "yatsi"]
    public static let zeminler = ["gece", "kagit", "palet"] + goklar + ["foto"]

    // --- Gok secimi ---------------------------------------------------------------------

    /// O anin gogu: imsak ≤ t < gunes → imsak; gunes ≤ t < ikindi → kusluk; ikindi ≤ t < aksam →
    /// ikindi; aksam ≤ t < yatsi → aksam; yatsidan sonra ve imsaktan once → yatsi. `v` = 5 an.
    public static func vaktinGogu(_ simdiMs: Int64, _ v: [Int64]) -> String {
        guard v.count >= 5 else { return "yatsi" }
        if simdiMs >= v[0] && simdiMs < v[1] { return "imsak" }
        if simdiMs >= v[1] && simdiMs < v[2] { return "kusluk" }
        if simdiMs >= v[2] && simdiMs < v[3] { return "ikindi" }
        if simdiMs >= v[3] && simdiMs < v[4] { return "aksam" }
        return "yatsi"
    }

    /// `simdiMs`'den sonraki ilk gok siniri (yoksa nil).
    public static func sonrakiGokSiniri(_ simdiMs: Int64, _ v: [Int64]) -> Int64? {
        v.first { $0 > simdiMs }
    }

    /// Cizilecek gok ya da nil (zemin gok degil). Vakte uyan gok, kaydin vakitleri yoksa (konum
    /// yok) secilen gokte kalir.
    public static func cizilecekGok(zemin: String, vakteUysun: Bool, simdiMs: Int64, vakitler: [Int64]?) -> String? {
        guard goklar.contains(zemin) else { return nil }
        if vakteUysun, let v = vakitler, v.count == 5 { return vaktinGogu(simdiMs, v) }
        return zemin
    }

    // --- Guvenli alan ve yerlesim -------------------------------------------------------

    /// Yazinin girebilecegi dikey bantlar (ekran kesri), yukaridan asagi. JS `IZINLI_BANTLAR`.
    public static let izinliBantlar: [String: [String: [DuvarBandi]]] = [
        "android": [
            "kilit": [DuvarBandi(ust: 0.08, alt: 0.26), DuvarBandi(ust: 0.64, alt: 0.825)],
            "ana": [DuvarBandi(ust: 0.07, alt: 0.88)],
        ],
        "ios": [
            "kilit": [DuvarBandi(ust: 0.34, alt: 0.85)],
            "ana": [DuvarBandi(ust: 0.07, alt: 0.86)],
        ],
    ]

    /// Ekranin varsayilan yazi merkezi. JS `VARSAYILAN_MERKEZ`.
    public static let varsayilanMerkez: [String: [String: Double]] = [
        "android": ["kilit": 0.73, "ana": 0.215],
        "ios": ["kilit": 0.58, "ana": 0.25],
    ]

    /// Ayarin `yer`'inden cizilecek ekran: `ana` → ana, digerleri (`kilit`, `ikisi`) → kilit.
    public static func ekran(_ yer: String) -> String { yer == "ana" ? "ana" : "kilit" }

    /// Kullanicinin tasidigi merkez ya da ekranin varsayilani.
    public static func yaziMerkezi(_ yazi: DuvarYaziAyari, ekran: String, platform: String = "ios") -> Double {
        let secilen = ekran == "ana" ? yazi.anaY : yazi.kilitY
        return secilen ?? varsayilanMerkez[platform]?[ekran] ?? 0.5
    }

    /// Istenen merkeze EN YAKIN, blogun SIGDIGI bant ici yerlesim; esitlikte USTTEKI bant (kesin
    /// `<`). Hicbir banda sigmiyorsa nil (cizici yaziyi kucultup yeniden dener). JS `yaziYerlesimi`.
    public static func yaziYerlesimi(_ istenenMerkez: Double, _ blok: Double, _ bantlar: [DuvarBandi]) -> DuvarYerlesimi? {
        var enIyi: DuvarYerlesimi?
        var enIyiFark = 0.0
        for b in bantlar {
            if b.alt - b.ust < blok { continue }
            let ust = min(b.alt - blok, max(b.ust, istenenMerkez - blok / 2))
            let fark = abs(ust + blok / 2 - istenenMerkez)
            if enIyi == nil || fark < enIyiFark {
                enIyi = DuvarYerlesimi(ust: ust, bant: b)
                enIyiFark = fark
            }
        }
        return enIyi
    }

    /// Sigmayan yazinin kucultme adimlari (Kotlin `DuvarKagidiCizici.sigdir`: ×1'den %6 adimla,
    /// carpan 0,6'nin ustundeyken bir adim daha → son adim ~0,58).
    public static func kucultmeAdimlari() -> [Double] {
        var adimlar = [1.0]
        var carpan = 1.0
        while carpan > 0.6 {
            carpan -= 0.06
            adimlar.append(carpan)
        }
        return adimlar
    }

    /// Yazi kutusunun cisimle kesisme denetiminde kenar payi (genislik kesri).
    public static let cisimPayi = 0.04
    /// Saatten kacan cismin (pay dahil) dikey sinirlari: durum cubugu, fener ve kamera dugmesi. JS `CISIM_SINIRI`.
    static let cisimUstSinir = 0.06
    static let cisimAltSinir = 0.9

    /// Cisim diski (+ pay, `r`) yazi kutusuna degiyor mu? (y kesri `oran` ile genislik birimine.) JS `kutuyaDeger`.
    private static func kutuyaDeger(_ k: [Double], r: Double, kutu: [Double]?, oran: Double) -> Bool {
        guard let kutu, kutu.count >= 4 else { return false }
        let cx = k[0]
        let cy = k[1] * oran
        let yakX = min(kutu[2], max(kutu[0], cx))
        let yakY = min(kutu[3] * oran, max(kutu[1] * oran, cy))
        return (cx - yakX) * (cx - yakX) + (cy - yakY) * (cy - yakY) <= r * r
    }

    /// Gok cisminin yeri. JS `cisimKonumuSec` ikizi: (1) yazi kutusuna (x1,y1,x2,y2 kesir; nil = yazi
    /// yok) ve saat alanina (nil = yok, or. ana ekran) degmeyen ilk aday; (2) yoksa kutuya degmeyen ilk
    /// adayin x'inde saat alaninin hemen USTUNE (sigmazsa hemen altina) kaydirilmis konum (4 haneye
    /// yuvarlanir); (3) yoksa en soldaki adayin x'inde yazinin hemen alti. (2) ve (3) kutuya ve saate
    /// degmez, sinirlarda kalir; hicbiri olmazsa nil (cisim, isimasi ve huzmeleri cizilmez). `oran` = yukseklik/genislik.
    public static func cisimKonumuSec(_ cisim: DuvarGokCismi, kutu: [Double]?, oran: Double, saatAlani: DuvarBandi? = nil) -> [Double]? {
        let r = cisim.r + cisimPayi
        let ry = r / oran
        let adaylar = cisim.konumlar.filter { $0.count >= 2 }
        let saateDeger: (Double) -> Bool = { y in
            guard let s = saatAlani else { return false }
            return y + ry > s.ust && y - ry < s.alt
        }
        for k in adaylar where !kutuyaDeger(k, r: r, kutu: kutu, oran: oran) && !saateDeger(k[1]) {
            return k
        }
        guard let s = saatAlani else { return nil }
        var yerler: [(x: Double, y: Double)] = []
        if let temel = adaylar.first(where: { !kutuyaDeger($0, r: r, kutu: kutu, oran: oran) }) {
            yerler = [(temel[0], s.ust - ry), (temel[0], s.alt + ry)]
        }
        if let kutu = kutu, let sol = adaylar.map({ $0[0] }).min() {
            yerler.append((sol, kutu[3] + ry + 0.005))
        }
        for (x, y) in yerler {
            let aday = [x, dortHane(y)]
            let saatte = y + ry > s.ust + 1e-9 && y - ry < s.alt - 1e-9
            if !saatte && y - ry >= cisimUstSinir && y + ry <= cisimAltSinir && !kutuyaDeger(aday, r: r, kutu: kutu, oran: oran) { return aday }
        }
        return nil
    }

    /// JS `Math.round(v * 1e4) / 1e4` (`Math.round` = floor(x + 0,5)).
    public static func dortHane(_ v: Double) -> Double {
        (v * 10000 + 0.5).rounded(.down) / 10000
    }

    // --- Kilit ekrani saat alani (JS "Kilit ekrani saat alani") ---------------------------
    // Saatin yerini veren genel API YOK (iOS 26'da saat boyutlanir). Varsayilan tahmindir; kullanici
    // kilit ekrani goruntusunden olcer (`kilitProfili` → JS `saatAlaniBul`) ya da elle ayarlar.

    /// Olculmemisse: Android 14+ buyuk saat, iPhone saati ustte. JS `VARSAYILAN_SAAT_ALANI`.
    public static let varsayilanSaatAlani: [String: DuvarBandi] = [
        "android": DuvarBandi(ust: 0.26, alt: 0.64),
        "ios": DuvarBandi(ust: 0.08, alt: 0.34),
    ]

    /// Kilit ekraninda yazinin dis sinirlari (ustte durum cubugu/tarih, altta kilit simgesi/fener). JS `KILIT_DIS_SINIR`.
    public static let kilitDisSinir: [String: DuvarBandi] = [
        "android": DuvarBandi(ust: 0.08, alt: 0.825),
        "ios": DuvarBandi(ust: 0.08, alt: 0.85),
    ]

    /// Saatin ustunde/altinda kalan serit bundan inceyse yaziya bant sayilmaz. JS `EN_DAR_BANT`.
    public static let enDarBant = 0.05
    /// Saat alaninin en az ve en cok yuksekligi. JS `SAAT_ALANI_EN_AZ` / `SAAT_ALANI_EN_COK`.
    public static let saatAlaniEnAz = 0.04
    public static let saatAlaniEnCok = 0.6

    /// JS `saatAlaniNormalize`: iki sonlu sayili dizi degilse nil (varsayilan kullanilir); gecerliyse
    /// sinirlanir ve 4 haneye yuvarlanir.
    public static func saatAlaniNormalize(_ ham: DuvarJson?) -> DuvarBandi? {
        guard let d = ham?.dizi, d.count == 2, let u = d[0].sayi, let a = d[1].sayi else { return nil }
        let ust = min(0.9 - saatAlaniEnAz, max(0, u))
        let alt = min(min(0.95, ust + saatAlaniEnCok), max(ust + saatAlaniEnAz, a))
        return DuvarBandi(ust: dortHane(ust), alt: dortHane(alt))
    }

    /// Yazinin girebilecegi bantlar. JS `izinliBantlar(platform, ekran, saatAlani)` ikizi: ana ekran
    /// sabit (`izinliBantlar` tablosu); kilit ekrani = dis sinir eksi saat alani (nil → platform
    /// varsayilani → tabloyla birebir ayni). En az bir bant doner: iki serit de darsa buyugu.
    public static func bantlar(_ platform: String, _ ekran: String, saatAlani: DuvarBandi?) -> [DuvarBandi] {
        if ekran == "ana" { return izinliBantlar[platform]?["ana"] ?? [] }
        guard let dis = kilitDisSinir[platform], let saat = saatAlani ?? varsayilanSaatAlani[platform] else {
            return izinliBantlar[platform]?["kilit"] ?? []
        }
        let ustSerit = DuvarBandi(ust: dis.ust, alt: max(dis.ust, min(saat.ust, dis.alt)))
        let altSerit = DuvarBandi(ust: min(dis.alt, max(saat.alt, dis.ust)), alt: dis.alt)
        let genis = [ustSerit, altSerit].filter { $0.alt - $0.ust >= enDarBant }
        if !genis.isEmpty { return genis }
        return [ustSerit.alt - ustSerit.ust >= altSerit.alt - altSerit.ust ? ustSerit : altSerit]
    }

    /// Kilit gorselinin cizildigi saat alani: kilitte ayardaki ya da platform varsayilani, anada nil.
    public static func etkinSaatAlani(_ ayar: DuvarAyari, ekran: String, platform: String = "ios") -> DuvarBandi? {
        ekran == "kilit" ? (ayar.saatAlani ?? varsayilanSaatAlani[platform]) : nil
    }

    /// Sus solmasi: alanin icinde `solmaIc` derinlikten sonra 0, disina `solmaDis` cikinca 1. JS `SOLMA_IC/SOLMA_DIS`.
    public static let solmaIc = 0.05
    public static let solmaDis = 0.0125

    /// Susun saat alaninda gorunurlugu (0–1); alan yoksa her yerde 1. JS `saatSolmasi` ikizi.
    public static func saatSolmasi(_ y: Double, _ saatAlani: DuvarBandi?) -> Double {
        guard let s = saatAlani else { return 1 }
        let disarida: Double
        if y < s.ust {
            disarida = s.ust - y
        } else if y > s.alt {
            disarida = y - s.alt
        } else {
            disarida = -min(y - s.ust, s.alt - y)
        }
        return min(1, max(0, (disarida + solmaIc) / (solmaIc + solmaDis)))
    }

    /// `saatSolmasi`'nin ekran yuksekligi boyunca DOGRUSAL parcalarinin uclari ([konum, deger], konum
    /// 0–1, artan, tekrarsiz): aralarinda dogrusal ara degerleme `saatSolmasi`'ni BIREBIR verir (cizici
    /// bununla dikey renk gecisi maskesi kurar). Alan yoksa bos.
    public static func solmaDuraklari(_ saatAlani: DuvarBandi?) -> [[Double]] {
        guard let s = saatAlani else { return [] }
        let kirilmalar = [0, 1, s.ust - solmaDis, s.ust, s.ust + solmaIc, (s.ust + s.alt) / 2, s.alt - solmaIc, s.alt, s.alt + solmaDis]
        var konumlar: [Double] = []
        for k in kirilmalar.map({ min(1, max(0, $0)) }).sorted() where konumlar.last.map({ k - $0 > 1e-9 }) ?? true {
            konumlar.append(k)
        }
        return konumlar.map { [$0, saatSolmasi($0, s)] }
    }

    /// [y1, y2] dikey araligi (ekran kesri) saat alanina degiyor mu? (Mihrap yildizi degiyorsa cizilmez.) JS ikizi.
    public static func saateDegiyor(_ y1: Double, _ y2: Double, _ saatAlani: DuvarBandi?) -> Bool {
        guard let s = saatAlani else { return false }
        return y2 > s.ust && y1 < s.alt
    }

    // --- Saat alanini kilit ekrani goruntusunden olcme (satir profili) ----------------------
    // Kullanicinin kilit ekrani goruntusu, Kisayollar gorselinin SON kilit kopyasiyla (`duvar/son-kilit.png`)
    // ayni boyuta kucultulup karsilastirilir. Karar (profil → alan) JS `saatAlaniBul`'dadir; burasi
    // yalniz satir basina "ustte cizilmis" piksel oranini verir. Android ikiziyle ayni kural (yazili sozlesme).

    /// Karsilastirma genisligi (piksel); yukseklik `olcumYuksekligi`.
    public static let olcumGenisligi = 108
    /// Iki gorselin yukseklik/genislik oranlari (referansa gore) bundan fazla farkliysa olculmez ("oran").
    public static let olcumOranToleransi = 0.03
    /// Parlaklik esinden bu kadar sapan piksel "degismis" sayilir.
    public static let olcumFarkEsigi = 0.10
    /// Ikinci uydurmada disarida birakilan en buyuk artik orani.
    public static let olcumAykiriOrani = 0.2

    /// round(108 · yukseklik / genislik) (JS `Math.round`), en az 1.
    public static func olcumYuksekligi(genislik: Double, yukseklik: Double) -> Int {
        guard genislik > 0, yukseklik > 0 else { return 1 }
        return max(1, Int((Double(olcumGenisligi) * yukseklik / genislik + 0.5).rounded(.down)))
    }

    /// |(ekranY/ekranG) / (refY/refG) − 1| ≤ %3 mu?
    public static func olcumOranlariUyumlu(ekranG: Double, ekranY: Double, refG: Double, refY: Double) -> Bool {
        guard ekranG > 0, ekranY > 0, refG > 0, refY > 0 else { return false }
        return abs((ekranY / ekranG) / (refY / refG) - 1) <= olcumOranToleransi
    }

    /// RGBA (8 bit) → piksel basina parlaklik 0,2126·r + 0,7152·g + 0,0722·b (kanallar 0–1, dogrusallastirma YOK).
    public static func parlakliklar(rgba: [UInt8]) -> [Double] {
        var sonuc: [Double] = []
        sonuc.reserveCapacity(rgba.count / 4)
        var i = 0
        while i + 3 < rgba.count {
            sonuc.append(0.2126 * Double(rgba[i]) / 255 + 0.7152 * Double(rgba[i + 1]) / 255 + 0.0722 * Double(rgba[i + 2]) / 255)
            i += 4
        }
        return sonuc
    }

    /// En kucuk kareler s ≈ a·r + b (`secili` indisler); referans duzse (varyans ~0) a = 0, b = ortalama s.
    private static func dogruUydur(_ ekran: [Double], _ referans: [Double], _ secili: [Int]) -> (a: Double, b: Double) {
        guard !secili.isEmpty else { return (1, 0) }
        let n = Double(secili.count)
        var ortR = 0.0
        var ortS = 0.0
        for i in secili {
            ortR += referans[i]
            ortS += ekran[i]
        }
        ortR /= n
        ortS /= n
        var sxx = 0.0
        var sxy = 0.0
        for i in secili {
            let dr = referans[i] - ortR
            sxx += dr * dr
            sxy += dr * (ekran[i] - ortS)
        }
        // Duz referans: varyans <= 1e-12 (Android `DuvarOlcumu.eslestir` ile ayni olcut).
        guard sxx > 1e-12 * n else { return (0, ortS) }
        let a = sxy / sxx
        return (a, ortS - a * ortR)
    }

    /// Satir profili: her satirda "ustte cizilmis" piksel orani (0–1), yukaridan asagi `yukseklik` deger.
    /// Kilit ekrani gorseli karartir/renk kaydirir: ekran parlakligi referansa s ≈ a·r + b ile eslenir
    /// (en kucuk kareler), en buyuk artikli %20 atilip BIR KEZ yeniden uydurulur; |s − (a·r + b)| > 0,10
    /// olan piksel degismistir. Dizi boyu tutmazsa bos.
    public static func kilitProfili(ekran: [Double], referans: [Double], genislik: Int, yukseklik: Int) -> [Double] {
        let n = genislik * yukseklik
        guard genislik > 0, yukseklik > 0, ekran.count >= n, referans.count >= n else { return [] }
        let hepsi = Array(0 ..< n)
        let ilk = dogruUydur(ekran, referans, hepsi)
        let artiklar = hepsi.map { i in abs(ekran[i] - (ilk.a * referans[i] + ilk.b)) }
        let tut = n - Int((Double(n) * olcumAykiriOrani).rounded(.down))
        // Esit artikta kucuk indis once (siralama kararli olsun; Android ikiziyle ayni secim).
        let secili = hepsi.sorted { artiklar[$0] < artiklar[$1] || (artiklar[$0] == artiklar[$1] && $0 < $1) }.prefix(tut)
        let son = dogruUydur(ekran, referans, Array(secili))
        var profil: [Double] = []
        profil.reserveCapacity(yukseklik)
        for satir in 0 ..< yukseklik {
            var degisen = 0
            for sutun in 0 ..< genislik {
                let i = satir * genislik + sutun
                if abs(ekran[i] - (son.a * referans[i] + son.b)) > olcumFarkEsigi { degisen += 1 }
            }
            profil.append(Double(degisen) / Double(genislik))
        }
        return profil
    }

    // --- Renk ve okunurluk --------------------------------------------------------------

    /// `#RRGGBB` → 0xRRGGBB; baska bicim nil (JS `/^#[0-9A-Fa-f]{6}$/`).
    public static func rgb(_ renk: String) -> UInt32? {
        let u = Array(renk.unicodeScalars)
        guard u.count == 7, u[0] == "#" else { return nil }
        let onaltilik = u.dropFirst().allSatisfy {
            (0x30 ... 0x39).contains($0.value) || (0x41 ... 0x46).contains($0.value) || (0x61 ... 0x66).contains($0.value)
        }
        return onaltilik ? UInt32(String(renk.dropFirst()), radix: 16) : nil
    }

    /// sRGB kanal (0–1) → dogrusal (WCAG).
    private static func dogrusal(_ s: Double) -> Double {
        s <= 0.03928 ? s / 12.92 : pow((s + 0.055) / 1.055, 2.4)
    }

    /// sRGB bagil parlaklik (WCAG), kanallar 0–1.
    public static func bagilParlaklik(r: Double, g: Double, b: Double) -> Double {
        0.2126 * dogrusal(r) + 0.7152 * dogrusal(g) + 0.0722 * dogrusal(b)
    }

    public static func bagilParlaklik(rgb n: UInt32) -> Double {
        bagilParlaklik(r: Double((n >> 16) & 255) / 255, g: Double((n >> 8) & 255) / 255, b: Double(n & 255) / 255)
    }

    /// JS `bagilParlaklik(renk)`.
    public static func bagilParlaklik(_ renk: String) -> Double {
        bagilParlaklik(rgb: rgb(renk) ?? 0)
    }

    private static func kontrast(_ a: Double, _ b: Double) -> Double {
        (max(a, b) + 0.05) / (min(a, b) + 0.05)
    }

    public static let acikMetin = "#FFFFFF"
    public static let koyuMetin = "#1F2A22"

    /// Fotograf zemininde yazi kutusunun ORTALAMA bagil parlakligina gore yazi rengi ve perde
    /// (hedef 4,5:1; 0,05 adim, en cok 0,6). JS `okunurlukKarari` ikizi.
    public static func okunurlukKarari(_ ortalamaParlaklik: Double) -> DuvarOkunurluk {
        let L = min(1, max(0, ortalamaParlaklik))
        let acikla = kontrast(1, L)
        let koyuL = bagilParlaklik(koyuMetin)
        let koyuyla = kontrast(koyuL, L)
        let acik = acikla >= koyuyla
        let metinL = acik ? 1.0 : koyuL
        let perdeL = acik ? 0.0 : 1.0
        var opaklik = 0.0
        while opaklik < 0.6 - 1e-9 {
            let zemin = L * (1 - opaklik) + perdeL * opaklik
            if kontrast(metinL, zemin) >= 4.5 { break }
            // JS `Math.round(x)` = floor(x + 0,5).
            opaklik = ((opaklik + 0.05) * 100 + 0.5).rounded(.down) / 100
        }
        return DuvarOkunurluk(metin: acik ? acikMetin : koyuMetin, perde: acik ? "#000000" : "#FFFFFF", perdeOpakligi: opaklik)
    }

    /// Yazi kutusunun altindaki fotograf piksellerinin (RGBA, 8 bit, opak, sRGB) ortalama bagil
    /// parlakligi; siyah ortu (`karartma`) her kanala uygulanarak. Bos → 0.
    public static func ortalamaParlaklik(rgba: [UInt8], karartma: Double) -> Double {
        let kalan = 1 - min(1, max(0, karartma))
        var toplam = 0.0
        var sayi = 0
        var i = 0
        while i + 3 < rgba.count {
            toplam += bagilParlaklik(
                r: Double(rgba[i]) / 255 * kalan, g: Double(rgba[i + 1]) / 255 * kalan, b: Double(rgba[i + 2]) / 255 * kalan
            )
            sayi += 1
            i += 4
        }
        return sayi == 0 ? 0 : toplam / Double(sayi)
    }

    // --- gece / kagit / palet (Kotlin `DuvarKagidiKurallari` ikizi) ------------------------

    private static let acikZeminMetni: UInt32 = 0xF1F8E9
    private static let koyuZeminMetni: UInt32 = 0x1F2A22

    /// a → b dogrusal karisim, JS `duvarCizimi.karistir` ile BIREBIR: round(a·(1−t) + b·t)
    /// (`Math.round` = floor(x + 0,5); eslik ornegi `cizim.renkler`).
    public static func karistir(_ a: UInt32, _ b: UInt32, _ oran: Double) -> UInt32 {
        func kanal(_ kaydir: UInt32) -> UInt32 {
            let x = Double((a >> kaydir) & 0xFF)
            let y = Double((b >> kaydir) & 0xFF)
            return UInt32(min(255, max(0, (x * (1 - oran) + y * oran + 0.5).rounded(.down))))
        }
        return (kanal(16) << 16) | (kanal(8) << 8) | kanal(0)
    }

    public static func kontrastOrani(_ a: UInt32, _ b: UInt32) -> Double {
        kontrast(bagilParlaklik(rgb: a), bagilParlaklik(rgb: b))
    }

    /// Orta tonlu palet: zemin acik ya da koyu metinle 4,5:1'i tutana kadar %10 adimla koyulasir.
    public static func okunurPaletZemini(_ palet: UInt32) -> UInt32 {
        var zemin = palet & 0xFFFFFF
        for _ in 0 ..< 10 {
            let enIyi = max(kontrastOrani(acikZeminMetni, zemin), kontrastOrani(koyuZeminMetni, zemin))
            if enIyi >= 4.5 { return zemin }
            zemin = karistir(zemin, 0x000000, 0.1)
        }
        return zemin
    }

    public static func acikMetinSecilsinMi(_ zemin: UInt32) -> Bool {
        kontrastOrani(acikZeminMetni, zemin) >= kontrastOrani(koyuZeminMetni, zemin)
    }

    /// Metni zemine dogru en cok %35 karistirir; 4,5:1 altina dusmeden durur (adim JS gibi yuvarlanir).
    public static func ikincilTon(_ metin: UInt32, _ zemin: UInt32) -> UInt32 {
        var oran = 0.35
        while oran > 0 {
            let aday = karistir(metin, zemin, oran)
            if kontrastOrani(aday, zemin) >= 4.5 { return aday }
            oran = (((oran - 0.05) * 100) + 0.5).rounded(.down) / 100
        }
        return metin
    }

    /// Duz zeminlerin renkleri; gok/foto icin cagrilmaz (gece doner).
    public static func zeminRenkleri(_ zemin: String, paletRenk: String) -> DuvarZeminRenkleri {
        switch zemin {
        case "kagit":
            return DuvarZeminRenkleri(zemin: 0xF3F1EA, metin: 0x1F2A22, kunye: 0x2E7D32, atif: 0x4E5B52, sus: 0x1B5E20, susOpakligi: 0.07)
        case "palet":
            let zeminRengi = okunurPaletZemini(rgb(paletRenk) ?? 0x2E7D32)
            let acik = acikMetinSecilsinMi(zeminRengi)
            let metin = acik ? acikZeminMetni : koyuZeminMetni
            let ikincil = ikincilTon(metin, zeminRengi)
            return DuvarZeminRenkleri(
                zemin: zeminRengi, metin: metin, kunye: ikincil, atif: ikincil, sus: acik ? 0xFFFFFF : 0x000000, susOpakligi: 0.09
            )
        default:
            return DuvarZeminRenkleri(zemin: 0x14211A, metin: 0xF1F8E9, kunye: 0xA5D6A7, atif: 0x81C784, sus: 0xFFFFFF, susOpakligi: 0.08)
        }
    }

    // --- Yazi ---------------------------------------------------------------------------

    /// Ilk guclu yon karakteri sagdan sola mi? (Ibrani, Arap, Suryani, Tana, N'Ko ve sunum bicimleri.)
    public static func sagdanSolaMi(_ metin: String) -> Bool {
        for s in metin.unicodeScalars {
            let v = s.value
            if (0x0590 ... 0x08FF).contains(v) || (0xFB1D ... 0xFDFF).contains(v) || (0xFE70 ... 0xFEFF).contains(v)
                || (0x10800 ... 0x10FFF).contains(v) {
                return true
            }
            if s.properties.isAlphabetic { return false }
        }
        return false
    }

    /// `bas`/`son` yazinin YONUNE gore: sagdan sola metinde bas = sag.
    public static func hiza(_ ayar: String, sagdanSola: Bool) -> DuvarHizasi {
        switch ayar {
        case "bas": return sagdanSola ? .sag : .sol
        case "son": return sagdanSola ? .sol : .sag
        default: return .orta
        }
    }

    /// Amiri'nin (Zarif) kapsadigi yazi: Temel Latin, Latin-1, Latin Genisletilmis-A, genel
    /// noktalama ve Arap bloklari (fontTools cmap, Amiri 1.002). Disi → klasik kural.
    static let amiriAraliklari: [ClosedRange<UInt32>] = [
        0x0000 ... 0x017F, 0x0600 ... 0x06FF, 0x0750 ... 0x077F, 0x2000 ... 0x206F, 0xFB50 ... 0xFDFF, 0xFE70 ... 0xFEFF,
    ]

    public static func amiriKapsarMi(_ metin: String) -> Bool {
        metin.unicodeScalars.allSatisfy { s in amiriAraliklari.contains { $0.contains(s.value) } }
    }

    /// Mealin yazi tipi: sade → sistem; zarif → Amiri (kapsamadigi yazida klasik kurala duser);
    /// klasik → serif (yazi serif tasarimda yoksa sistem, `mealSerifMi`).
    public static func mealYazitipi(_ tip: String, meal: String) -> DuvarYazitipi {
        if tip == "sade" { return .sistem }
        if tip == "zarif" && amiriKapsarMi(meal) { return .amiri }
        return GununAyetiKarari.mealSerifMi(meal) ? .serif : .sistem
    }

    // --- Fotograf -------------------------------------------------------------------------

    /// En-boy dolduran kirpma (gorsel pikseli, sol ust koken): olcek = max(G/g, Y/y) × yakinlik,
    /// merkez (x·g, y·y), gorselin icinde kalacak sekilde kaydirilir.
    public static func fotoKirpmasi(
        gorselG: Double, gorselY: Double, hedefG: Double, hedefY: Double, x: Double, y: Double, yakinlik: Double
    ) -> DuvarDikdortgen {
        guard gorselG > 0, gorselY > 0, hedefG > 0, hedefY > 0 else {
            return DuvarDikdortgen(x: 0, y: 0, genislik: max(0, gorselG), yukseklik: max(0, gorselY))
        }
        let olcek = max(hedefG / gorselG, hedefY / gorselY) * max(1, yakinlik)
        let g = min(gorselG, hedefG / olcek)
        let h = min(gorselY, hedefY / olcek)
        let sol = min(gorselG - g, max(0, x * gorselG - g / 2))
        let ust = min(gorselY - h, max(0, y * gorselY - h / 2))
        return DuvarDikdortgen(x: sol, y: ust, genislik: g, yukseklik: h)
    }

    /// Bulaniklik yaricapi (piksel): kisa kenarin bulaniklik × %4'u.
    public static func bulaniklikYaricapi(_ bulaniklik: Double, genislik: Double, yukseklik: Double) -> Double {
        min(1, max(0, bulaniklik)) * 0.04 * min(genislik, yukseklik)
    }
}

/// Mihrap kemeri (genislik kesri): bacaklar `yanPay`'dan ekranin altina iner, yarim daire merkezi
/// yazi kutusu ustunun `merkezAlti` altinda.
public struct DuvarKemeri: Equatable, Sendable {
    public let yanPay: Double
    public let r: Double
    public let merkezAlti: Double
    public let kalinlik: Double
    public let opaklik: Double
}

/// Duvar kagidi CIZIM SAYILARI — tek kaynak JS `src/core/icerik/duvarCizimi.ts` (uygulamadaki
/// duzenleyicinin onizlemesi = sahip onayli taslak 2; Kotlin ikizi `DuvarCizim`). Burada YENIDEN
/// TASARLANMAZ: her sayi ornek dosyanin `cizim` bolumuyle birebir denetlenir (test §14). Birimler:
/// sus/perde genislik kesri (tuval 330), yazi 412 tasarim pikseli (× ekran genisligi / 412).
public enum DuvarCizim {
    public static let tasarimGenisligi = 412.0
    static let tuval = 330.0

    // --- Yazi (412 tasarim px; satir yuksekligi ve harf araligi yazi boyunun kati) ---------
    public static let meal = 24.0
    public static let mealArapcali = 17.0
    public static let arapca = 28.0
    public static let kunye = 12.0
    public static let atif = 10.0
    public static let yanBosluk = 30.0
    public static let kucukYildiz = 22.0
    public static let arapcaSatir = 2.0
    public static let mealSatir = 1.4
    public static let kunyeHarfAraligi = 0.04
    public static let mealUstArapcali = 6.0
    public static let mealUstYildizli = 10.0
    public static let kunyeUstArapcali = 14.0
    public static let kunyeUst = 18.0
    public static let atifUst = 6.0
    public static let atifEnAzOlcek = 0.9
    /// "Ikisi": ayetin altindaki bilgi.
    public static let ek = 15.0
    public static let ekUst = 20.0

    // --- Sus --------------------------------------------------------------------------------
    public static let mihrapYaziYanPayi = 84.0 / tuval
    public static let mihrapDis = DuvarKemeri(yanPay: 58.0 / tuval, r: 107.0 / tuval, merkezAlti: 54.0 / tuval, kalinlik: 2.2 / tuval, opaklik: 0.28)
    public static let mihrapIc = DuvarKemeri(yanPay: 74.0 / tuval, r: 91.0 / tuval, merkezAlti: 58.0 / tuval, kalinlik: 1.3 / tuval, opaklik: 0.14)
    /// Kemer tepesindeki DOLU bes koseli yildiz: merkez kutu ustunun `mihrapYildizUst` yukarisinda.
    public static let mihrapYildizUst = 36.0 / tuval
    public static let mihrapYildizDisR = 14.0 / tuval
    public static let mihrapYildizIcR = 6.5 / tuval
    public static let mihrapYildizOpaklik = 0.3

    /// Girih: ekranin sol ustunden dosenen karo; karo icinde 48 birimlik dort koseli yildiz + daire.
    public static let girihKaro = 48.0 / tuval
    public static let girihYol = "M24 0l6 18 18 6-18 6-6 18-6-18-18-6 18-6z"
    public static let girihDaireR = 5.0
    public static let girihYildizKalinlik = 0.9
    public static let girihDaireKalinlik = 0.7
    public static let girihOpaklik = 0.06

    /// Buyuk silik yildiz: 24 birimlik cerceve (iki kare + daire), birim = genislik × `yildizBirim`.
    public static let yildizBirim = 420.0 / tasarimGenisligi / 24
    public static let yildizYariKenar = 7.0
    public static let yildizKosegen = 9.9
    public static let yildizDaireR = 4.2
    public static let yildizKalinlik = 0.12
    public static let yildizOpaklik = 0.08
    public static let kucukYildizKalinlik = 1.6

    /// Gok ve fotograf zemininde kunye ve atif: yazi renginin %72 ve %55'i.
    public static let kunyeOpakligi = 0.72
    public static let atifOpakligi = 0.55

    /// Fotograf okunurluk perdesi: yazi kutusunun her yanindan tasma ve kose yaricapi; kesin kenarli.
    public static let perdePay = 12.0 / tuval
    public static let perdeYaricap = 18.0 / tuval

    /// Sus opaklik carpani: belirginlik 0,5'te 1, 0'da gorunmez, 1'de iki kat.
    public static func susCarpani(_ belirginlik: Double) -> Double { max(0, belirginlik) / 0.5 }

    /// Yazi blogunun yan payi (genislik kesri): mihrapta kemerin icine daralir.
    public static func yaziYanPayi(_ susTuru: String) -> Double {
        susTuru == "mihrap" ? mihrapYaziYanPayi : yanBosluk / tasarimGenisligi
    }

    /// Buyuk yildizin merkezi (ekran kesri): kagit sol, palet sag; gece, gok ve fotograf sag alt.
    public static func yildizKonumu(_ zemin: String) -> [Double] {
        switch zemin {
        case "kagit": return [0.097, 0.64]
        case "palet": return [0.903, 0.693]
        default: return [0.855, 0.878]
        }
    }

    /// Bes koseli yildizin 10 kosesi ([x, y]; dis/ic sirayla, ilk kose tepede). JS `besKoseliYildiz`.
    public static func besKoseliYildiz(cx: Double, cy: Double, dis: Double, ic: Double) -> [[Double]] {
        (0 ..< 10).map { i -> [Double] in
            let r = i % 2 == 0 ? dis : ic
            let a = -Double.pi / 2 + Double(i) * Double.pi / 5
            return [cx + r * cos(a), cy + r * sin(a)]
        }
    }

    /// `girihYol`'un koseleri (karo birimi, [x, y]): ilk cift mutlak (`M`), sonrakiler goreli (`l`).
    public static func girihNoktalari() -> [[Double]] {
        var sayilar: [Double] = []
        var parca = ""
        for c in girihYol {
            if c == "-" || !(c.isNumber || c == ".") {
                if let d = Double(parca) { sayilar.append(d) }
                parca = c == "-" ? "-" : ""
            } else {
                parca.append(c)
            }
        }
        if let d = Double(parca) { sayilar.append(d) }
        var noktalar: [[Double]] = []
        var x = 0.0
        var y = 0.0
        for i in 0 ..< sayilar.count / 2 {
            x = i == 0 ? sayilar[0] : x + sayilar[2 * i]
            y = i == 0 ? sayilar[1] : y + sayilar[2 * i + 1]
            noktalar.append([x, y])
        }
        return noktalar
    }
}

// MARK: Duvar kagidi anlari — JS `src/core/icerik/duvarAnlari.ts`, Kotlin `cekirdek/DuvarAnlari.kt` ikizi

public enum DuvarAni: String, CaseIterable, Sendable {
    case namazda, camide, cuma, cikis, iftar, bayram

    /// Gunduz resmi (`assets/duvar-anlar/<ad>.webp`); cikis cumanin sahnesini kullanir.
    public var resim: String { self == .cikis ? DuvarAni.cuma.rawValue : rawValue }
}

/// Saatle bilinen an, [bas, bit) epoch ms.
public struct DuvarAnPenceresi: Equatable, Sendable {
    public let an: DuvarAni
    public let bas: Int64
    public let bit: Int64
    public init(an: DuvarAni, bas: Int64, bit: Int64) {
        self.an = an
        self.bas = bas
        self.bit = bit
    }
}

public struct DuvarAnIcerigi: Equatable, Sendable {
    public let an: DuvarAni
    public let kayit: GununAyetiKaydi
    public let durum: String
    /// Cizilecek dosyanin adi (o anki isikla, `DuvarAnlari.resim`).
    public let resim: String
}

public struct DuvarAnlariYuku: Equatable, Sendable {
    public let icerik: [DuvarAni: DuvarAnIcerigi]
    public let pencereler: [DuvarAnPenceresi]
    public init(icerik: [DuvarAni: DuvarAnIcerigi] = [:], pencereler: [DuvarAnPenceresi] = []) {
        self.icerik = icerik
        self.pencereler = pencereler
    }
}

/// Saatle bilinemeyen hallerin bitisi (epoch ms) ya da nil. iPhone'da kullanici Kisayollar'da secer.
public struct DuvarAnDurumu: Equatable, Sendable {
    public let namazda: Int64?
    public let camide: Int64?
    public let camideCuma: Bool
    public init(namazda: Int64? = nil, camide: Int64? = nil, camideCuma: Bool = false) {
        self.namazda = namazda
        self.camide = camide
        self.camideCuma = camideCuma
    }
}

public struct DuvarYerlesimAsamasi: Equatable, Sendable {
    public let adimlar: [Double]
    public let arapca: Bool
    public let merkez: Double
    public let bantlar: [DuvarBandi]
}

public enum DuvarAnlari {
    public static let resimGenislik = 1080.0
    public static let resimYukseklik = 2400.0
    /// Konunun (seccade, mihrap, cami) resimdeki ust siniri.
    public static let konuUst = 0.61
    public static let durumBoslugu = 0.012
    /// Yazi konuya deyince arkasina konan siyah perdenin opakligi.
    public static let perde = 0.5

    // Durum yazisi (412 tasarim px; satir yuksekligi boyun kati).
    public static let durumBoyut = 17.0
    public static let durumSatir = 1.3
    public static let durumAlt = 12.0
    public static let durumRenk = "#FFE3A6"

    /// Konunun ustunde kalirken izin verilen kucultme adimlari.
    public static let darAdimlar = [1, 0.94, 0.88, 0.82, 0.76, 0.7]

    static func yukCoz(_ ham: DuvarJson?) -> DuvarAnlariYuku {
        var icerik: [DuvarAni: DuvarAnIcerigi] = [:]
        for an in DuvarAni.allCases {
            guard let k = ham?["icerik"]?[an.rawValue], let ar = k["ar"]?.metin, let kunye = k["kisaKunye"]?.metin else { continue }
            let kayit = GununAyetiKaydi(
                gun: k["gun"]?.metin ?? an.rawValue, baslangicMs: 0, ref: k["ref"]?.metin ?? "", ar: ar, meal: k["meal"]?.metin,
                kisaKunye: kunye, mealKaynagi: k["mealKaynagi"]?.metin
            )
            icerik[an] = DuvarAnIcerigi(an: an, kayit: kayit, durum: k["durum"]?.metin ?? "", resim: an.resim)
        }
        return DuvarAnlariYuku(icerik: icerik, pencereler: pencerelerCoz(ham?["pencereler"]))
    }

    public static func pencerelerCoz(_ ham: DuvarJson?) -> [DuvarAnPenceresi] {
        (ham?.dizi ?? []).compactMap { p in
            guard let an = p["an"]?.metin.flatMap(DuvarAni.init(rawValue:)), let bas = p["bas"]?.sayi, let bit = p["bit"]?.sayi,
                  abs(bas) < 9e15, abs(bit) < 9e15 else { return nil }
            return DuvarAnPenceresi(an: an, bas: Int64(bas), bit: Int64(bit))
        }
    }

    /// Camide → namazda → pencereler (en son baslayan); cuma saatinde ilk ikisi de cuma sahnesidir.
    public static func sec(_ simdiMs: Int64, _ pencereler: [DuvarAnPenceresi], _ durum: DuvarAnDurumu) -> DuvarAni? {
        var secilen: DuvarAnPenceresi?
        for p in pencereler where simdiMs >= p.bas && simdiMs < p.bit {
            if let s = secilen, p.bas <= s.bas { continue }
            secilen = p
        }
        let cuma = secilen?.an == .cuma
        if let c = durum.camide, c > simdiMs { return durum.camideCuma || cuma ? .cuma : .camide }
        if let n = durum.namazda, n > simdiMs { return cuma ? .cuma : .namazda }
        return secilen?.an
    }

    /// Simdi cizilecek an; ayar kapaliysa, an yoksa ya da yukte icerigi yoksa nil (gunun ayeti).
    public static func etkin(_ ek: GununAyetiDuvarEki, simdiMs: Int64, durum: DuvarAnDurumu) -> DuvarAnIcerigi? {
        guard ek.duvar.an.acik, let an = sec(simdiMs, ek.anlar.pencereler, durum) else { return nil }
        guard let i = ek.anlar.icerik[an] else { return nil }
        // Gecerli namaz gununun vakitleri: imsagi gecmis en son gun.
        let v = ek.vakitler.values.filter { $0.count == 5 && $0[0] <= simdiMs }.max { $0[0] < $1[0] }
        return DuvarAnIcerigi(an: an, kayit: i.kayit, durum: i.durum, resim: resim(an, simdiMs, v))
    }

    /// Bu kadar eski vakitler (plan bitmis) gunesin yerini soyleyemez.
    static let vakitOmruMs: Int64 = 25 * 60 * 60_000

    /// Sahne resminin adi: pencereden gorunen gok o anin gogudur; vakit yoksa ya da eskiyse gunduz.
    /// JS `anResmi`, Kotlin `DuvarAnlari.resim` ikizi.
    public static func resim(_ an: DuvarAni, _ simdiMs: Int64, _ vakitler: [Int64]?) -> String {
        guard let v = vakitler, v.count == 5, simdiMs - v[0] < vakitOmruMs else { return an.resim }
        let gok = DuvarTasarimi.vaktinGogu(simdiMs, v)
        let gece = gok == "imsak" || gok == "aksam" || gok == "yatsi"
        switch an {
        case .namazda where gece: return "\(an.resim)-\(gok)"
        case .camide where gece: return "\(an.resim)-gece"
        case .bayram where gok == "imsak": return "\(an.resim)-imsak"
        default: return an.resim
        }
    }

    /// Resmin ekrandaki yeri: ekrani kaplar, ALTA yaslanir, yatayda ortalanir.
    public static func resimYeri(_ ekranG: Double, _ ekranY: Double) -> DuvarDikdortgen {
        let olcek = max(ekranG / resimGenislik, ekranY / resimYukseklik)
        let g = resimGenislik * olcek
        let y = resimYukseklik * olcek
        return DuvarDikdortgen(x: (ekranG - g) / 2, y: ekranY - y, genislik: g, yukseklik: y)
    }

    /// Konunun ekrandaki ust siniri (kesir).
    public static func konuUstu(_ ekranG: Double, _ ekranY: Double) -> Double {
        let yer = resimYeri(ekranG, ekranY)
        return (yer.y + konuUst * yer.yukseklik) / ekranY
    }

    public static func konuUstuBantlar(_ bantlar: [DuvarBandi], _ konu: Double) -> [DuvarBandi] {
        bantlar.map { DuvarBandi(ust: $0.ust, alt: min($0.alt, konu)) }.filter { $0.alt - $0.ust >= DuvarTasarimi.enDarBant }
    }

    /// Denenecek yerlesimler, sirayla; ilk sigan kazanir. JS `yerlesimAsamalari`.
    public static func asamalar(
        arapca: Bool, mealVar: Bool, merkez: Double, bantlar: [DuvarBandi], darBantlar: [DuvarBandi]
    ) -> [DuvarYerlesimAsamasi] {
        let arapcalar = arapca && mealVar ? [true, false] : [arapca || !mealVar]
        var dar: [DuvarYerlesimAsamasi] = []
        if let ilk = darBantlar.first {
            // En yuksek bant (esitlikte ustteki).
            let genis = darBantlar.dropFirst().reduce(ilk) { $1.alt - $1.ust > $0.alt - $0.ust ? $1 : $0 }
            dar = arapcalar.map { DuvarYerlesimAsamasi(adimlar: darAdimlar, arapca: $0, merkez: (genis.ust + genis.alt) / 2, bantlar: darBantlar) }
        }
        return dar + arapcalar.map {
            DuvarYerlesimAsamasi(adimlar: DuvarTasarimi.kucultmeAdimlari(), arapca: $0, merkez: merkez, bantlar: bantlar)
        }
    }

    /// Ayri tasinan durum yazisinin ust kenari: ayetin yeri (iki yanda `durumBoslugu` payla) cikarilmis
    /// bantlarda istenen merkeze en yakin yer; sigmiyorsa nil (yazi ayetin bloguna doner).
    public static func durumYeri(_ merkez: Double, _ yukseklik: Double, _ bantlar: [DuvarBandi], ayetUst: Double, ayetAlt: Double) -> Double? {
        let kalan = bantlar.flatMap {
            [DuvarBandi(ust: $0.ust, alt: min($0.alt, ayetUst - durumBoslugu)), DuvarBandi(ust: max($0.ust, ayetAlt + durumBoslugu), alt: $0.alt)]
        }.filter { $0.alt - $0.ust > 0 }
        return DuvarTasarimi.yaziYerlesimi(merkez, yukseklik, kalan)?.ust
    }

    public static func konuyaDegiyor(_ alt: Double, _ konu: Double) -> Bool { alt > konu + 0.005 }
}

// MARK: - Dunya kutusu ("vakit size geliyor")

/**
 * Dunya kutusunun saf cekirdegi: ne soylenir (`DunyaKarari`) ve dunya nasil gorunur
 * (`DunyaCizimi`). Kotlin ikizi `cekirdek/DunyaKutusu.kt`; ortak ornek
 * `android/app/src/test/resources/dunya-ornek.json` (haller, noktalar ve renkler birebir).
 */
public struct DunyaMetni: Decodable, Equatable {
    public let ad: String
    public let icin: String
    public let kalan: String
    public let kildim: String
    public let kilindi: String

    public init(ad: String, icin: String, kalan: String, kildim: String, kilindi: String) {
        self.ad = ad
        self.icin = icin
        self.kalan = kalan
        self.kildim = kildim
        self.kilindi = kilindi
    }
}

public struct DunyaSehri: Decodable, Equatable {
    public let ad: String
    public let enlem: Double
    public let boylam: Double
    /// Vaktin sehre, kullanicidan kac dakika sonra girdigi (`DunyaKarari.sira` sirasiyla; doguda eksi).
    public let farkDk: [Int]

    enum CodingKeys: String, CodingKey {
        case ad, enlem = "e", boylam = "b", farkDk = "f"
    }
}

public struct DunyaVerisi: Decodable, Equatable {
    public let enlem: Double
    public let boylam: Double
    public let siz: String
    public let dua: String
    public let metin: [String: DunyaMetni]
    public let sehirler: [DunyaSehri]

    public init(enlem: Double, boylam: Double, siz: String, dua: String, metin: [String: DunyaMetni], sehirler: [DunyaSehri]) {
        self.enlem = enlem
        self.boylam = boylam
        self.siz = siz
        self.dua = dua
        self.metin = metin
        self.sehirler = sehirler
    }
}

public struct DunyaHali: Equatable {
    /// Kilinmamis aktif vakit; varsa sayac onun cikisina sayar ve "Kildim" gorunur.
    public let kilinacak: SiriVakitAni?
    /// Kilinmis aktif vakit; dugmenin yerinde duayi gosterir.
    public let kilinan: SiriVakitAni?
    /// Sayacin saydigi giris.
    public let hedef: SiriVakitAni
    /// Isigin izledigi vakit girisi.
    public let isik: SiriVakitAni
    /// Isigin en son vardigi sehir.
    public let sehir: DunyaSehri?
}

public enum DunyaKarari {
    public static let sira = ["sabah", "gunes", "ogle", "ikindi", "aksam", "yatsi"]
    /// Yeni giren vaktin isigi bu kadar sure kullanicinin ustunden batiya izlenir.
    public static let izlemeDk = 30
    private static let batiSehriDk = 25.0
    private static let dk: Int64 = 60_000

    /// Vakit yukunun `dunya` alani. Ayri cozulur: bozuk alan diger widget'larin cizelgesini bozmaz.
    public static func coz(_ ham: String?) -> DunyaVerisi? {
        struct Zarf: Decodable { let dunya: DunyaVerisi? }
        guard let veri = ham?.data(using: .utf8),
              let d = (try? JSONDecoder().decode(Zarf.self, from: veri))?.dunya,
              d.sehirler.allSatisfy({ $0.farkDk.count == sira.count }) else { return nil }
        return d
    }

    public static func hal(
        _ vakitler: [SiriVakitAni], simdiMs: Int64, veri: DunyaVerisi?, kilindiMi: (SiriVakitAni) -> Bool
    ) -> DunyaHali? {
        let durum = VakitKarari.aktifVakitBul(vakitler, simdiMs: simdiMs)
        guard let sonrakiGiris = vakitler.filter({ $0.ms > simdiMs }).min(by: { $0.ms < $1.ms }) else { return nil }
        let aktif = durum.aktif
        let kilindi = aktif.map(kilindiMi) ?? false
        let kilinacak = kilindi ? nil : aktif
        guard let hedef = kilinacak != nil ? sonrakiGiris : durum.sonraki else { return nil }
        let isik = aktif.flatMap { simdiMs - $0.ms < Int64(izlemeDk) * dk ? $0 : nil } ?? sonrakiGiris
        return DunyaHali(
            kilinacak: kilinacak, kilinan: kilindi ? aktif : nil, hedef: hedef, isik: isik,
            sehir: veri.flatMap { sehir($0, isik: isik, simdiMs: simdiMs) }
        )
    }

    public static func doguda(_ s: DunyaSehri, _ veri: DunyaVerisi) -> Bool {
        normDerece(s.boylam - veri.boylam) > 0
    }

    private static func sehir(_ veri: DunyaVerisi, isik: SiriVakitAni, simdiMs: Int64) -> DunyaSehri? {
        guard let k = sira.firstIndex(of: isik.vakit) else { return nil }
        let girdi = simdiMs >= isik.ms
        var enYakin: (sehir: DunyaSehri, gecen: Double)?
        for s in veri.sehirler {
            let gecen = Double(simdiMs - isik.ms) / Double(dk) - Double(s.farkDk[k])
            let dogu = normDerece(s.boylam - veri.boylam)
            let uygun = girdi ? dogu < 0 && gecen < batiSehriDk : dogu > 1
            if gecen >= 0, uygun, gecen < enYakin?.gecen ?? .infinity { enYakin = (s, gecen) }
        }
        return enYakin?.sehir
    }
}

/// Kamera: `e`/`b` Istanbul'a gore ayar, `u` uzaklik (dunya yaricapi), `eg` egim, `f` dikey gorus (derece).
/// iPhone'da serit boy yoktur (ana ekranda 4x1 widget olmaz); ortak ornek icin durur.
public enum DunyaBoyu: String {
    case serit = "SERIT", kucuk = "KUCUK", genis = "GENIS", buyuk = "BUYUK"

    var kamera: (e: Double, b: Double, u: Double, eg: Double, f: Double) {
        switch self {
        case .serit: return (20, 4, 1.5, 40.5, 17)
        case .kucuk: return (20, -5, 1.5, 40.5, 33)
        case .genis: return (15, 0, 1.5, 40.5, 33)
        case .buyuk: return (17, -1, 1.6, 36, 46)
        }
    }
}

private let RD = Double.pi / 180

private func normDerece(_ x: Double) -> Double {
    let r = (x + 180).truncatingRemainder(dividingBy: 360)
    return (r < 0 ? r + 360 : r) - 180
}

@inline(__always) private func kirp(_ x: Double, _ a: Double, _ b: Double) -> Double { min(max(x, a), b) }

@inline(__always) private func yumusak(_ a: Double, _ b: Double, _ x: Double) -> Double {
    let t = kirp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
}

private typealias V3 = SIMD3<Double>

@inline(__always) private func nokta(_ a: V3, _ b: V3) -> Double { a.x * b.x + a.y * b.y + a.z * b.z }

private func yonu(_ enlem: Double, _ boylam: Double) -> V3 {
    V3(cos(enlem * RD) * cos(boylam * RD), cos(enlem * RD) * sin(boylam * RD), sin(enlem * RD))
}

/**
 * Bir anin dunyasi. Gunesin yeri o andan hesaplanir, isik kullanicinin GERCEK vaktinde ustunden
 * gececek bicimde hizalanir (`kayma`); hesap yontemi farki bu yuzden cizgiyi kaydirmaz.
 */
public struct DunyaCizimi {
    public static let karoSayisi = 16
    public static let karoEn = 258
    public static let karoBoy = 4096
    private static let yarim = karoBoy / 2
    private static let karoDerece = 360.0 / Double(karoSayisi)
    private static let ornekleme = 2

    private let boy: DunyaBoyu
    private let w: Int
    private let h: Int
    private let k: Int
    private let gunes: Gunes
    /// Gunesin, vakit kullaniciya girdigi andaki yuksekligi: cizginin bicimi hesap yonteminden bagimsiz kalir.
    private let yukseklik: Double
    private let kayma: Double
    private let goz: V3
    private let ileri: V3
    private let ust: V3
    private let sag: V3
    private let fov: Double

    public init(_ boy: DunyaBoyu, en w: Int, yukseklik h: Int, veri: DunyaVerisi, hal: DunyaHali, simdiMs: Int64) {
        self.boy = boy
        self.w = w
        self.h = h
        k = DunyaKarari.sira.firstIndex(of: hal.isik.vakit) ?? 0
        gunes = Gunes(simdiMs)
        let kam = boy.kamera
        fov = tan(kam.f * RD / 2)
        let vakitte = Gunes(hal.isik.ms)
        yukseklik = asin(nokta(vakitte.yon, yonu(veri.enlem, veri.boylam)))
        kayma = vakitte.saatAcisi(veri.boylam) - vakitte.vakitAcisi(k, veri.enlem * RD, yukseklik)
        let kalanDk = Double(hal.isik.ms - simdiMs) / 60_000
        let uzak = hal.sehir.map { normDerece($0.boylam - veri.boylam) } ?? 31
        let b = kam.b + veri.boylam + 8 + (kalanDk > 0 ? kirp((uzak - 17) * 0.6, 0, 19) : -min(12, -kalanDk * 0.2))
        let e = kirp(veri.enlem - 41 + kam.e, -55, 45)
        let y = yonu(e, b)
        let kuzey = V3(-sin(e * RD) * cos(b * RD), -sin(e * RD) * sin(b * RD), cos(e * RD))
        goz = y * kam.u
        ileri = y * -cos(kam.eg * RD) + kuzey * sin(kam.eg * RD)
        ust = y * sin(kam.eg * RD) + kuzey * cos(kam.eg * RD)
        sag = V3(-sin(b * RD), cos(b * RD), 0)
    }

    /// Yerin resimdeki noktasi; ufkun ardindaysa nil.
    public func yer(_ enlem: Double, _ boylam: Double) -> (x: Double, y: Double)? {
        let p = yonu(enlem, boylam)
        let v = p - goz
        if nokta(v, p) > 0 { return nil }
        let z = nokta(v, ileri) * fov / (Double(h) / 2)
        return (Double(w / 2) + nokta(v, sag) / z, Double(h / 2) - nokta(v, ust) / z)
    }

    /// 0xAARRGGBB noktalar. `karo`: dunya resminin i. dilimi (`karoEn`×`karoBoy`; ust yari gunduz, alt
    /// yari gece isiklari). Bellek icin dilimler tek tek istenir.
    public func ciz(_ karo: (Int) -> [UInt32]?) -> [UInt32] {
        let o = Self.ornekleme
        let sw = w * o
        let sh = h * o
        var dilim = [Int8](repeating: -1, count: sw * sh)
        var top = [Float](repeating: 0, count: w * h * 3)
        var gerekli = [Bool](repeating: false, count: Self.karoSayisi)
        for j in 0..<sh {
            for i in 0..<sw {
                let y = isin(i, j, sw, sh)
                if let p = kesisim(y) {
                    let d = min(max(Int(floor((atan2(p.y, p.x) / RD + 180) / Self.karoDerece)), 0), Self.karoSayisi - 1)
                    dilim[j * sw + i] = Int8(d)
                    gerekli[d] = true
                } else {
                    ekle(gok(y), &top, (j / o * w + i / o) * 3)
                }
            }
        }
        for d in 0..<Self.karoSayisi where gerekli[d] {
            guard let resim = karo(d), resim.count == Self.karoEn * Self.karoBoy else { continue }
            resim.withUnsafeBufferPointer { r in
                for j in 0..<sh {
                    for i in 0..<sw where dilim[j * sw + i] == Int8(d) {
                        let y = isin(i, j, sw, sh)
                        guard let p = kesisim(y) else { continue }
                        ekle(yuzey(y, p, d, r), &top, (j / o * w + i / o) * 3)
                    }
                }
            }
        }
        return (0..<w * h).map { n in
            let koyu = karartma((Double(n % w) + 0.5) / Double(w), (Double(n / w) + 0.5) / Double(h))
            func kanal(_ c: Int, _ zemin: Double) -> UInt32 {
                let renk = min(1, Double(top[n * 3 + c]) / Double(o * o))
                return UInt32((renk * (1 - koyu) + zemin * koyu) * 255 + 0.5)
            }
            return 0xFF00_0000 | kanal(0, 0.004) << 16 | kanal(1, 0.012) << 8 | kanal(2, 0.039)
        }
    }

    @inline(__always) private func ekle(_ renk: V3, _ t: inout [Float], _ n: Int) {
        t[n] += Float(renk.x)
        t[n + 1] += Float(renk.y)
        t[n + 2] += Float(renk.z)
    }

    /// Yazinin alti: sayac ve saat ufka degil koyu goge basar.
    private func karartma(_ x: Double, _ y: Double) -> Double {
        switch boy {
        case .serit: return x < 0.56 ? 0.85 * (1 - kirp((x - 0.22) / 0.24, 0, 1)) : 0.8 * kirp((x - 0.66) / 0.34, 0, 1)
        case .buyuk: return 0.7 * max(0, 1 - y / 0.35)
        case .genis: return 0.7 * max(0, 1 - y / 0.5)
        case .kucuk: return max(0.7 * max(0, 1 - y / 0.5), 0.8 * max(0, (y - 0.7) / 0.3))
        }
    }

    private func isin(_ i: Int, _ j: Int, _ sw: Int, _ sh: Int) -> V3 {
        let qx = (2 * (Double(i) + 0.5) / Double(sw) - 1) * Double(sw) / Double(sh) * fov
        let qy = (1 - 2 * (Double(j) + 0.5) / Double(sh)) * fov
        let v = ileri + sag * qx + ust * qy
        return v * (1 / nokta(v, v).squareRoot())
    }

    private func kesisim(_ y: V3) -> V3? {
        let b = nokta(goz, y)
        let d = b * b - nokta(goz, goz) + 1
        if d < 0 || -b - d.squareRoot() < 0 { return nil }
        return goz + y * (-b - d.squareRoot())
    }

    private func gok(_ y: V3) -> V3 {
        let b = nokta(goz, y)
        let en = max(0, nokta(goz, goz) - b * b).squareRoot()
        let hale = b < 0 ? exp(-(en - 1) * 34) : 0
        let u = goz - y * b
        let s = yumusak(-0.35, 0.4, nokta(u, gunes.yon) / nokta(u, u).squareRoot())
        let q: V3 = y * 210
        let h = V3(floor(q.x), floor(q.y), floor(q.z))
        let tohum: Double = nokta(h, V3(12.9, 78.2, 37.7))
        let n: Double = sin(tohum) * 43758.5
        // Yildiz gozun ortasindaki yuvarlak benektir; goz butunuyle boyanirsa ucgen gorunur.
        let m: V3 = q - h - V3(0.5, 0.5, 0.5)
        let benek: Double = 1 - yumusak(0.1, 0.5, nokta(m, m).squareRoot())
        let yildiz: Double = yumusak(0.997, 1, n - floor(n)) * benek * 0.9 * (1 - hale)
        let ufuk: V3 = (V3(0.05, 0.10, 0.26) + V3(0.25, 0.48, 0.74) * s) * hale
        return V3(0.008, 0.014, 0.035) + ufuk + V3(0.8, 0.85, 1) * yildiz
    }

    private func yuzey(_ y: V3, _ p: V3, _ d: Int, _ resim: UnsafeBufferPointer<UInt32>) -> V3 {
        let f = asin(kirp(p.z, -1, 1))
        let boylam = atan2(p.y, p.x) / RD
        let en = Self.karoEn
        let yarim = Double(Self.yarim)
        let px = 1 + (boylam + 180 - Double(d) * Self.karoDerece) / Self.karoDerece * Double(en - 2) - 0.5
        let py = kirp((90 - f / RD) / 180 * yarim - 0.5, 0, yarim - 1.001)
        let x0 = min(max(Int(px), 0), en - 2)
        let y0 = Int(py)
        let ax = px - Double(x0)
        let ay = py - Double(y0)
        func ornek(_ satir: Int, _ kaydir: UInt32) -> Double {
            let n = (satir + y0) * en + x0
            func v(_ q: Int) -> Double { Double(resim[q] >> kaydir & 0xFF) / 255 }
            let ustSatir = v(n) * (1 - ax) + v(n + 1) * ax
            let altSatir = v(n + en) * (1 - ax) + v(n + en + 1) * ax
            return ustSatir * (1 - ay) + altSatir * ay
        }
        let sn = nokta(p, gunes.yon)
        let gz = yumusak(-0.10, 0.16, sn)
        let gunduz = 0.25 + 1.15 * max(sn, 0) + 0.18 * gz
        let kirmizi = ornek(0, 16)
        let yesil = ornek(0, 8)
        let mavi = ornek(0, 0)
        let il = max(0, ornek(Self.yarim, 0) - 0.05)
        let sehirIsigi = pow(il, 1.15) * 2.2 * (1 - gz)
        let alaca = exp(-pow((sn - 0.015) / 0.055, 2)) * 0.10
        /// Gece ile gunduz arasi; parcalara bolunur cunku derleyici uzun ifadeyi cozemez.
        func taban(_ v: Double, _ egim: Double, _ taban: Double) -> Double {
            let gece: Double = (v * egim + taban) * (1 - gz)
            return gece + v * gunduz * gz
        }
        let isiklar: V3 = V3(1, 0.72, 0.38) * sehirIsigi + V3(0.95, 0.38, 0.12) * alaca
        let zemin: V3 = V3(taban(kirmizi, 0.035, 0.004), taban(yesil, 0.055, 0.008), taban(mavi, 0.12, 0.02)) + isiklar
        // Vaktin isigi: cizgi degil, onu yumusak giren ve ardinda sonen bir tan.
        let m = normDerece(gunes.saatAcisi(boylam) - gunes.vakitAcisi(k, f, yukseklik) - kayma) * 4
        let ty = yumusak(-16, 14, m) * exp(-max(m, 0) / 34)
        let on = exp(-pow((m - 5) / 9, 2))
        let yer: Double = 0.35 + 1.1 * 0.33 * zemin.sum()
        // Koyu suda turuncu isik kahverengi lekeye doner.
        let su = 1 - (0.55 + 0.4 * gz) * yumusak(1.1, 1.7, mavi / (kirmizi + 0.02))
        let tan: Double = ty * (0.17 + 0.36 * yer)
        let onu: Double = on * (0.15 + 0.20 * yer)
        let isik: Double = (tan + onu) * (1 - 0.1 * gz) * su
        let uyanan = pow(il, 0.85) * 2.6 * ty * (1 - gz)
        let hava = pow(kirp(1 + nokta(y, p), 0, 1), 4) * (0.10 + 0.45 * gz)
        let ek: V3 = V3(1, 0.70, 0.32) * isik + V3(1, 0.80, 0.46) * uyanan + V3(0.25, 0.5, 1) * hava
        let renk: V3 = zemin + ek
        return V3(pow(renk.x, 0.92), pow(renk.y, 0.92), pow(renk.z, 0.92))
    }

    /// Gunesin yeri (dusuk duyarlikli gok almanagi; resim icin bir dakikadan iyi).
    private struct Gunes {
        let dek: Double
        let altBoylam: Double
        let yon: V3

        init(_ ms: Int64) {
            let gunSayisi = Double(ms) / 86_400_000
            let gun = gunSayisi - 10957.5
            let g = (357.529 + 0.98560028 * gun) * RD
            let q = 280.459 + 0.98564736 * gun
            let l = (q + 1.915 * sin(g) + 0.020 * sin(2 * g)) * RD
            let egim = 23.439 * RD
            dek = asin(sin(egim) * sin(l))
            let zaman = normDerece(q - atan2(cos(egim) * sin(l), cos(l)) / RD)
            altBoylam = normDerece(180 - (gunSayisi - floor(gunSayisi)) * 360 - zaman)
            yon = yonu(dek / RD, altBoylam)
        }

        /// Gunesin ogleden bu yana aldigi yol (derece).
        func saatAcisi(_ boylam: Double) -> Double { normDerece(boylam - altBoylam) }

        /// Vaktin girdigi saat acisi; acilar yalniz cizginin bicimini verir, yerini `kayma`.
        func vakitAcisi(_ k: Int, _ enlem: Double, _ yukseklik: Double) -> Double {
            if k == 2 { return 0 }
            let a = k == 3 ? atan(1 / (1 + tan(abs(enlem - dek)))) : yukseklik
            let h = acos(kirp((sin(a) - sin(enlem) * sin(dek)) / (cos(enlem) * cos(dek)), -1, 1)) / RD
            return k < 2 ? -h : h
        }
    }
}
