import Foundation
#if canImport(ActivityKit)
import ActivityKit
#endif
#if canImport(WidgetKit)
import WidgetKit
#endif

/**
 * CANLI ETKINLIK + WIDGET KOPRUSU (issue #295) — uygulama surecinde.
 *
 * Android Now Bar planlayicisinin aksine iOS'ta ZAMANLANMIS baslatma YOKTUR: canli
 * etkinlik ancak uygulama ON PLANDAYKEN `Activity.request` ile baslar (arka planda
 * baslatmak push-to-start ister, bunun icin sunucumuz yok). Bu yuzden JS her one
 * gelişte ve her degisiklikte "su an hangi etkinlik gorunmeli?" sorusunu cevaplar
 * (`src/core/sayac/iosCanliEtkinlik.ts`) ve buraya ISTENEN durumu verir; kopru
 * mevcut etkinlikleri ona esitler (baslat / guncelle / bitir). Bitis sistemdedir:
 * `staleDate = hedef`, uygulama acilmasa da sayac hedefte durur.
 */
public enum CanliEtkinlikKoprusu {
    /// JS'in gonderdigi istenen etkinlik (`IosCanliEtkinlik` ile ayni alanlar).
    struct Istek: Decodable {
        let id: String
        let baslik: String
        let ad: String
        let baslangicMs: Int64
        let hedefMs: Int64
        let tema: String
        let kildimTarih: String?
        let kildimVakit: String?
        /// Zamanlanmis baslangic uyarisinin govdesi (iOS 26 uyariyi ZORUNLU kilar).
        let govde: String?
    }

    /// Bu build canli etkinlik tasiyor mu? Widget uzantisi (bayrak) kapaliysa
    /// `NamazAkisiCanliEtkinlikUzantisi` yazilmaz → `false` (JS ekrani gostermez).
    /// `NSSupportsLiveActivities` ARTIK SINYAL DEGIL: AlarmKit (issue #74) icin uzantidan
    /// bagimsiz yazilir (`plugins/withMuhafizAlarmKit.js`); ona bakilsaydi uzantisiz build
    /// cizecek gorunumu olmayan etkinlik baslatirdi.
    public static var destekleniyor: Bool {
        guard #available(iOS 16.2, *) else { return false }
        return (Bundle.main.object(forInfoDictionaryKey: "NamazAkisiCanliEtkinlikUzantisi") as? Bool) == true
    }

    /// Kullanici Ayarlar > Namaz Akışı > Canli Etkinlikler'i kapatmis olabilir.
    public static func izinAcik() -> Bool {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *), destekleniyor {
            return ActivityAuthorizationInfo().areActivitiesEnabled
        }
        #endif
        return false
    }

    /// Esitleme baglami (JS: `CanliEtkinlikSecenegi`). Yoksa eski davranis (on plan, bilinmiyor).
    struct Secenek: Decodable {
        /// Uygulama on planda mi (`AppState === 'active'`)? Arka planda `Activity.request`
        /// BASARISIZ olur (push-to-start ister) → denenmez.
        let onPlanda: Bool?
        /// Su an penceresi suren (kendi basina gecerli) adaylarin kimlikleri; `nil` = bilinmiyor
        /// (ör. konum okunamadi).
        let korunacaklar: [String]?
        /// iOS 26+: baslangicina ZAMANLANACAK siradaki etkinlik (iftar/sahur/seri, #249).
        /// `nil` = zamanlanmis etkinlik kalmasin.
        let siradaki: Istek?
    }

    /// Mevcut etkinlikleri istenene esitler. Sonuc: `baslatildi` | `guncellendi` | `ayni` |
    /// `bitirildi` | `korundu` | `yok` | `izinYok` | `desteklenmiyor` | `hata`. ASLA firlatmaz.
    public static func esitle(json: String?, secenekJson: String? = nil) async -> String {
        #if canImport(ActivityKit)
        guard #available(iOS 16.2, *), destekleniyor else { return "desteklenmiyor" }
        var istek: Istek? = nil
        if let json, let veri = json.data(using: .utf8) {
            istek = try? JSONDecoder().decode(Istek.self, from: veri)
        }
        var secenek: Secenek? = nil
        if let secenekJson, let veri = secenekJson.data(using: .utf8) {
            secenek = try? JSONDecoder().decode(Secenek.self, from: veri)
        }
        let simdiMs = Int64((Date().timeIntervalSince1970 * 1000).rounded())
        let sonuc = await esitleIc(
            istek,
            onPlanda: secenek?.onPlanda ?? true,
            korunacaklar: secenek?.korunacaklar.map(Set.init),
            simdiMs: simdiMs
        )
        // Eski JS secenek gondermezse zamanlanmislara DOKUNULMAZ.
        guard let secenek, #available(iOS 26.0, *) else { return sonuc }
        let zaman = await siradakiniZamanla(secenek.siradaki, simdiMs: simdiMs)
        return "\(sonuc),\(zaman)"
        #else
        return "desteklenmiyor"
        #endif
    }

    #if canImport(ActivityKit)
    /// SIRA: once istenen etkinlik GOSTERILIR (eslesen guncellenir ya da yenisi istenir),
    /// digerleri ANCAK ondan sonra bitirilir (ayni anda TEK etkinlik — Android "tek one
    /// cikan" kurali). Istenen gosterilemediyse (arka plan, izin yok, request hatasi)
    /// yalniz KENDI BASINA GECERSIZ olanlar bitirilir (`korunacaklar` disi; bilinmiyorsa
    /// yalniz on planda): arka planda (background fetch, konum yaymasi, headless Kildim)
    /// "once bitir, sonra iste" kilit ekranini BOSALTIYORDU — request arka planda basarisiz.
    @available(iOS 16.2, *)
    private static func esitleIc(
        _ istek: Istek?,
        onPlanda: Bool,
        korunacaklar: Set<String>?,
        simdiMs: Int64
    ) async -> String {
        let gecerli = istek.flatMap { $0.hedefMs > simdiMs ? $0 : nil }
        // Zamanlanmis (henuz baslamamis) etkinlikler esitlemeye GIRMEZ: `siradakiniZamanla` yonetir.
        let mevcutlar = Activity<NamazCanliNitelikleri>.activities.filter { !bekliyorMu($0) }
        let eslesen = gecerli.flatMap { g in
            mevcutlar.first {
                ($0.activityState == .active || $0.activityState == .stale) && $0.attributes.kimlik == g.id
            }
        }

        var gosterildi: String? = nil
        if let g = gecerli {
            let durum = durumu(g)
            let icerik = icerigi(g)
            if let mevcut = eslesen {
                if mevcut.content.state == durum {
                    gosterildi = "ayni"
                } else {
                    await mevcut.update(icerik)
                    gosterildi = "guncellendi"
                }
            } else if !onPlanda {
                // Arka planda yeni etkinlik istenmez (basarisiz olur); asagida korunur.
            } else if !ActivityAuthorizationInfo().areActivitiesEnabled {
                return await digerleriniBitir(mevcutlar, korunacaklar: korunacaklar, onPlanda: onPlanda, sonuc: "izinYok")
            } else {
                do {
                    _ = try Activity.request(
                        attributes: NamazCanliNitelikleri(kimlik: g.id),
                        content: icerik,
                        pushType: nil
                    )
                    gosterildi = "baslatildi"
                } catch {
                    return await digerleriniBitir(mevcutlar, korunacaklar: korunacaklar, onPlanda: onPlanda, sonuc: "hata")
                }
            }
        }

        if let sonuc = gosterildi {
            // Istenen ekranda: geri kalan HER etkinlik biter (tek etkinlik kurali).
            for etkinlik in mevcutlar where etkinlik.id != eslesen?.id {
                await etkinlik.end(nil, dismissalPolicy: .immediate)
            }
            return sonuc
        }
        let varsayilan = gecerli == nil ? "yok" : "korundu"
        return await digerleriniBitir(mevcutlar, korunacaklar: korunacaklar, onPlanda: onPlanda, sonuc: varsayilan)
    }

    @available(iOS 16.2, *)
    private static func durumu(_ g: Istek) -> NamazCanliNitelikleri.ContentState {
        NamazCanliNitelikleri.ContentState(
            baslik: g.baslik,
            ad: g.ad,
            baslangicMs: g.baslangicMs,
            hedefMs: g.hedefMs,
            tema: g.tema,
            kildimTarih: g.kildimTarih,
            kildimVakit: g.kildimVakit
        )
    }

    @available(iOS 16.2, *)
    private static func icerigi(_ g: Istek) -> ActivityContent<NamazCanliNitelikleri.ContentState> {
        ActivityContent(
            state: durumu(g),
            staleDate: Date(timeIntervalSince1970: TimeInterval(g.hedefMs) / 1000)
        )
    }

    @available(iOS 16.2, *)
    private static func bekliyorMu(_ etkinlik: Activity<NamazCanliNitelikleri>) -> Bool {
        if #available(iOS 26.0, *) { return etkinlik.activityState == .pending }
        return false
    }

    /// iOS 26+: SIRADAKI etkinligi baslangicina zamanlar; uygulama acilmasa da sistem baslatir
    /// (ornegin gece sahur sayaci). Ayni anda TEK zamanlanmis etkinlik: istenenden farkli
    /// bekleyenler iptal edilir, ayni olan korunur. Apple zamanlamada uyari ister
    /// (`AlertConfiguration`): baslik + sayacin govdesi. Sonuc: `zamanlandi` | `zamanAyni` |
    /// `zamanYok` | `zamanIzinYok` | `zamanHata`.
    @available(iOS 26.0, *)
    private static func siradakiniZamanla(_ siradaki: Istek?, simdiMs: Int64) async -> String {
        let hedef = siradaki.flatMap { $0.baslangicMs > simdiMs && $0.hedefMs > $0.baslangicMs ? $0 : nil }
        var korundu = false
        for etkinlik in Activity<NamazCanliNitelikleri>.activities where etkinlik.activityState == .pending {
            if let h = hedef, !korundu, etkinlik.attributes.kimlik == h.id, etkinlik.content.state == durumu(h) {
                korundu = true
                continue
            }
            await etkinlik.end(nil, dismissalPolicy: .immediate)
        }
        guard let h = hedef else { return "zamanYok" }
        if korundu { return "zamanAyni" }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return "zamanIzinYok" }
        do {
            let uyari = AlertConfiguration(
                title: LocalizedStringResource(stringLiteral: h.baslik),
                body: LocalizedStringResource(stringLiteral: h.govde ?? h.ad),
                sound: .default
            )
            // `startDate:` iOS 26 SDK'sinda var; iOS 27 SDK'si `start:` adini getirdi ve bunu
            // kullanimdan kaldirdi (calismaya devam eder). Xcode 26 ile derlenebilsin diye bu ad.
            _ = try Activity.request(
                attributes: NamazCanliNitelikleri(kimlik: h.id),
                content: icerigi(h),
                pushType: nil,
                style: .standard,
                alertConfiguration: uyari,
                startDate: Date(timeIntervalSince1970: TimeInterval(h.baslangicMs) / 1000)
            )
            return "zamanlandi"
        } catch {
            return "zamanHata"
        }
    }

    /// Istenen gosterilemediginde: yalniz kendi basina gecersiz olanlari bitirir.
    @available(iOS 16.2, *)
    private static func digerleriniBitir(
        _ mevcutlar: [Activity<NamazCanliNitelikleri>],
        korunacaklar: Set<String>?,
        onPlanda: Bool,
        sonuc: String
    ) async -> String {
        var bitirilen = 0
        for etkinlik in mevcutlar {
            let bitir = korunacaklar.map { !$0.contains(etkinlik.attributes.kimlik) } ?? onPlanda
            guard bitir else { continue }
            await etkinlik.end(nil, dismissalPolicy: .immediate)
            bitirilen += 1
        }
        if sonuc == "yok" && bitirilen > 0 { return "bitirildi" }
        return sonuc
    }
    #endif

    /// Widget zaman cizelgelerini tazeler (veri yazildiginda). Uygulama on plandayken
    /// sistem butcesine sayilmaz.
    public static func widgetlariTazele() {
        #if canImport(WidgetKit)
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        // Kontrol Merkezi "Kildim" kontrolu (iOS 18 ControlWidget) de ayni veriyi okur.
        if #available(iOS 18.0, *) {
            ControlCenter.shared.reloadAllControls()
        }
        #endif
    }

    /// Yalniz gunun ayeti widget'ini tazeler (vakit widget'i ve kontrol bu yuku okumaz;
    /// `reloadAllTimelines` onlarin WidgetKit butcesini bosuna harcardi).
    public static func gununAyetiWidgetiniTazele() {
        tekTuruTazele(GununAyetiKarari.widgetTuru)
    }

    public static func seriWidgetiniTazele() {
        tekTuruTazele(SeriKarari.widgetTuru)
    }

    private static func tekTuruTazele(_ tur: String) {
        #if canImport(WidgetKit)
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadTimelines(ofKind: tur)
        }
        #endif
    }
}
