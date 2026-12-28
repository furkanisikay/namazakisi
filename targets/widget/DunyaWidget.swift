import SwiftUI
import UIKit
import WidgetKit

// DUNYA KUTUSU ("vakit size geliyor"; kucuk, orta, buyuk boy): Android `DunyaKutusuGuncelleyici` ikizi.
//
// Vaktin isigi uzaydan gorunen dunyada dogudan kullaniciya gelir. Karar ve cizim saf cekirdektedir
// (`DunyaKarari`, `DunyaCizimi`, Kotlin ile ortak ornek); burada resim uretilir ve yazi konur.
// Dunya resmi Android'in `res/raw/dunya_karolari.bin` dosyasidir (`withNamazWidget` kopyalar).

private enum DunyaRenk {
    static let zemin = renk(0x060A16)
    static let vurgu = renk(0xFFD98A)
    static let vurguUstu = renk(0x1A1405)
    static let dugme = renk(0x4CAF50)
    static let dugmeUstu = renk(0x071407)
    static let kilindi = renk(0x7EE787)
    static let sehir = renk(0xFFE2A6)

    private static func renk(_ v: Int) -> Color {
        Color(red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255)
    }
}

private let altSerit: CGFloat = 84

struct NamazDunyaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NamazDunyaWidget", provider: DunyaSaglayici()) { girdi in
            DunyaGorunumu(girdi: girdi)
                .nkoVarsayilanYaziTipi()
                .rakamYerelAyari()
                .widgetURL(WidgetSabitleri.acilis)
        }
        .configurationDisplayName(WidgetMetin.m.galeriAdi)
        .description(WidgetMetin.m.galeriAciklama)
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}

struct DunyaGirdisi: TimelineEntry {
    let date: Date
    var hal: DunyaHali? = nil
    var veri: DunyaVerisi? = nil
    var gunVakitleri: [GunSatiri] = []
    var veriEski = false
    /// Sikistirilmis resim: bir cizelgenin butun kareleri ayni anda bellekte durur (uzanti siniri ~30 MB).
    var resim: Data? = nil
    /// Resmin kesri olarak yerler (0-1).
    var sizYeri: CGPoint? = nil
    var sehirYeri: CGPoint? = nil

    func metin(_ kod: String) -> DunyaMetni {
        if let m = veri?.metin[kod] { return m }
        let ad = WidgetMetin.ad(kod)
        return DunyaMetni(ad: ad, icin: ad, kalan: ad, kildim: WidgetMetin.vm.kildim, kilindi: WidgetMetin.vm.kilindi)
    }
}

// MARK: - Zaman cizelgesi

struct DunyaSaglayici: TimelineProvider {
    private static let dk: Int64 = 60_000
    /// Isik bu aralikla yurur; `penceresi` dolunca sistem yeni cizelge ister.
    private static let adim = 30 * dk
    private static let penceresi = 180 * dk
    /// Sistem yenilemeyi geciktirirse kutu bir gun boyunca vakit sinirlarinda dogru kalir.
    private static let azamiSinir = 6

    func placeholder(in context: Context) -> DunyaGirdisi {
        DunyaGirdisi(date: Date())
    }

    func getSnapshot(in context: Context, completion: @escaping (DunyaGirdisi) -> Void) {
        let (boy, olcu) = (Self.boy(context.family), context.displaySize)
        let ornek = context.isPreview
        DispatchQueue.global(qos: .userInitiated).async {
            let kaynak = Self.kaynak() ?? (ornek ? Self.ornekKaynak() : nil)
            let simdi = SiriDeposu.simdiMs(Date())
            completion(kaynak.map { Self.girdi($0, simdi, boy, olcu) } ?? DunyaGirdisi(date: Date()))
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<DunyaGirdisi>) -> Void) {
        let (boy, olcu) = (Self.boy(context.family), context.displaySize)
        DispatchQueue.global(qos: .userInitiated).async {
            guard let kaynak = Self.kaynak() else {
                completion(Timeline(entries: [DunyaGirdisi(date: Date())], policy: .never))
                return
            }
            let simdi = SiriDeposu.simdiMs(Date())
            let son = simdi + Self.penceresi
            let adimlar = stride(from: (simdi / Self.adim + 1) * Self.adim, to: son, by: Int64.Stride(Self.adim))
            let anlar = Set(adimlar).union(WidgetKarari.sinirlar(kaynak.vakitler, simdiMs: simdi, azami: Self.azamiSinir))
            let girdiler = ([simdi] + anlar.sorted()).map { ms in autoreleasepool { Self.girdi(kaynak, ms, boy, olcu) } }
            DunyaResmi.eskileriSil()
            completion(Timeline(entries: girdiler, policy: .after(VakitSaglayici.tarih(son))))
        }
    }

    private struct Kaynak {
        let vakitler: [SiriVakitAni]
        let veri: DunyaVerisi?
        let kilinanlar: [String: [String]]
        let bekleyenler: [SiriBekleyenKildim]
    }

    private static func kaynak() -> Kaynak? {
        let depo = SiriDeposu.varsayilan
        guard let vakitler = depo.cizelge()?.vakitler, !vakitler.isEmpty else { return nil }
        return Kaynak(vakitler: vakitler, veri: depo.dunya(), kilinanlar: depo.kilinanlar(), bekleyenler: depo.bekleyenler())
    }

    /// Galeri onizlemesi (uygulama henuz acilmadiysa): Istanbul'un dunyasi.
    private static func ornekKaynak() -> Kaynak {
        Kaynak(
            vakitler: VakitSaglayici.ornek().gunVakitleri.map(\.vakit),
            veri: DunyaVerisi(enlem: 41, boylam: 29, siz: "", dua: "", metin: [:], sehirler: []),
            kilinanlar: [:], bekleyenler: []
        )
    }

    private static func boy(_ aile: WidgetFamily) -> DunyaBoyu {
        switch aile {
        case .systemSmall: return .kucuk
        case .systemLarge: return .buyuk
        default: return .genis
        }
    }

    private static func girdi(_ k: Kaynak, _ ms: Int64, _ boy: DunyaBoyu, _ olcu: CGSize) -> DunyaGirdisi {
        func kilindi(_ v: SiriVakitAni) -> Bool {
            WidgetKarari.kilindiMi(v, kilinanlar: k.kilinanlar, bekleyenler: k.bekleyenler)
        }
        var g = DunyaGirdisi(date: VakitSaglayici.tarih(ms), veri: k.veri)
        guard let hal = DunyaKarari.hal(k.vakitler, simdiMs: ms, veri: k.veri, kilindiMi: kilindi) else {
            g.veriEski = true
            return g
        }
        g.hal = hal
        let gun = WidgetKarari.gorunum(vakitler: k.vakitler, kilinanlar: k.kilinanlar, bekleyenler: k.bekleyenler, simdiMs: ms).gunTarihi
        g.gunVakitleri = (gun.map { WidgetKarari.gunVakitleri(k.vakitler, tarih: $0) } ?? [])
            .map { GunSatiri(vakit: $0, kilindi: kilindi($0)) }
        guard let veri = k.veri else { return g }

        let yukseklikPt = olcu.height - (boy == .buyuk ? altSerit : 0)
        let olcek = min(2, 720 / max(olcu.width, yukseklikPt))
        let en = Int(olcu.width * olcek)
        let yukseklik = Int(yukseklikPt * olcek)
        guard en > 0, yukseklik > 0 else { return g }
        let cizim = DunyaCizimi(boy, en: en, yukseklik: yukseklik, veri: veri, hal: hal, simdiMs: ms)
        func yer(_ enlem: Double, _ boylam: Double) -> CGPoint? {
            cizim.yer(enlem, boylam).map { CGPoint(x: $0.x / Double(en), y: $0.y / Double(yukseklik)) }
        }
        g.sizYeri = yer(veri.enlem, veri.boylam)
        g.sehirYeri = hal.sehir.flatMap { yer($0.enlem, $0.boylam) }
        let ad = "dunya-\(boy.rawValue)-\(en)x\(yukseklik)-\(veri.enlem)-\(veri.boylam)-\(hal.isik.ms)-\(hal.sehir?.boylam ?? 999)-\(ms / (10 * dk))"
        g.resim = DunyaResmi.getir(ad, en, yukseklik) { cizim.ciz($0) }
        return g
    }
}

/// Resmin uretimi ve onbellegi: "Kildim" butun cizelgeyi yeniden ister, ayni kareler yeniden cizilmesin.
private enum DunyaResmi {
    private static let dizin = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]

    static func getir(_ ad: String, _ en: Int, _ yukseklik: Int, ciz: ((Int) -> [UInt32]?) -> [UInt32]) -> Data? {
        let dosya = dizin.appendingPathComponent(ad + ".jpg")
        if let hazir = try? Data(contentsOf: dosya) { return hazir }
        guard let karolar = karolar() else { return nil }
        let noktalar = ciz(karolar)
        guard let saglayici = CGDataProvider(data: noktalar.withUnsafeBytes { Data($0) } as CFData),
              let resim = CGImage(
                  width: en, height: yukseklik, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: en * 4,
                  space: CGColorSpace(name: CGColorSpace.sRGB)!,
                  bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue),
                  provider: saglayici, decode: nil, shouldInterpolate: true, intent: .defaultIntent
              ),
              let veri = UIImage(cgImage: resim).jpegData(compressionQuality: 0.92) else { return nil }
        try? veri.write(to: dosya, options: .atomic)
        return veri
    }

    static func eskileriSil() {
        let fm = FileManager.default
        let dosyalar = (try? fm.contentsOfDirectory(at: dizin, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
        for d in dosyalar where d.lastPathComponent.hasPrefix("dunya-") {
            let tarih = (try? d.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate
            if let tarih, Date().timeIntervalSince(tarih) > 2 * 86_400 { try? fm.removeItem(at: d) }
        }
    }

    /// Dosya: 16 uzunluk (buyuk uclu UInt32), ardindan 16 WebP. Dilimler tek tek acilir.
    private static func karolar() -> ((Int) -> [UInt32]?)? {
        guard let yol = Bundle.main.url(forResource: "dunya_karolari", withExtension: "bin"),
              let ham = try? Data(contentsOf: yol, options: .mappedIfSafe) else { return nil }
        let n = DunyaCizimi.karoSayisi
        guard ham.count > 4 * n else { return nil }
        let uzunluk = (0..<n).map { i in ham[(4 * i)..<(4 * i + 4)].reduce(0) { $0 << 8 | Int($1) } }
        return { i in
            autoreleasepool {
                let bas = 4 * n + uzunluk[..<i].reduce(0, +)
                let (en, boy) = (DunyaCizimi.karoEn, DunyaCizimi.karoBoy)
                guard bas + uzunluk[i] <= ham.count,
                      let kaynak = CGImageSourceCreateWithData(ham.subdata(in: bas..<(bas + uzunluk[i])) as CFData, nil),
                      let resim = CGImageSourceCreateImageAtIndex(kaynak, 0, nil) else { return nil }
                var noktalar = [UInt32](repeating: 0, count: en * boy)
                let oldu = noktalar.withUnsafeMutableBytes { p -> Bool in
                    guard let t = CGContext(
                        data: p.baseAddress, width: en, height: boy, bitsPerComponent: 8, bytesPerRow: en * 4,
                        space: resim.colorSpace ?? CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
                    ) else { return false }
                    t.draw(resim, in: CGRect(x: 0, y: 0, width: en, height: boy))
                    return true
                }
                return oldu ? noktalar : nil
            }
        }
    }
}

// MARK: - Gorunum

private struct DunyaGorunumu: View {
    let girdi: DunyaGirdisi
    @Environment(\.widgetFamily) private var aile

    var body: some View {
        VStack(spacing: 0) {
            ZStack(alignment: .topLeading) {
                resim
                DunyaIsaretleri(girdi: girdi, adli: aile != .systemSmall)
                if aile == .systemSmall { kucukYazi } else { genisYazi }
            }
            if aile == .systemLarge { satirlar.frame(height: altSerit) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .foregroundStyle(.white)
        .dunyaZemini()
    }

    @ViewBuilder private var resim: some View {
        if let veri = girdi.resim, let gorsel = UIImage(data: veri) {
            Image(uiImage: gorsel).resizable().tamRenkli().accessibilityHidden(true)
        } else {
            DunyaRenk.zemin
        }
    }

    private var ust: String {
        guard let hal = girdi.hal else { return girdi.veriEski ? WidgetMetin.m.veriEski : WidgetMetin.m.konumYok }
        return hal.kilinacak.map { girdi.metin($0.vakit).icin } ?? girdi.metin(hal.hedef.vakit).kalan
    }

    private var bitis: String {
        girdi.hal.map { "\(girdi.metin($0.hedef.vakit).ad) \(WidgetMetin.saat($0.hedef.ms))" } ?? ""
    }

    private func sayac(_ ad: CGFloat, _ sayi: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(ust)
                .font(YaziTipi.boy(ad, agirlik: .bold))
                .foregroundStyle(DunyaRenk.vurgu)
                .lineLimit(girdi.hal == nil ? 3 : 1)
                .minimumScaleFactor(0.6)
            if let hal = girdi.hal {
                Text(timerInterval: girdi.date...max(girdi.date, VakitSaglayici.tarih(hal.hedef.ms)), countsDown: true)
                    .font(YaziTipi.boy(sayi, agirlik: .bold))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .multilineTextAlignment(.leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .golgeli()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(ust), \(bitis)")
    }

    private var saatYazisi: some View {
        Text(bitis)
            .font(YaziTipi.boy(15, agirlik: .bold))
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .golgeli()
            .accessibilityHidden(true)
    }

    private var kucukYazi: some View {
        VStack(alignment: .leading, spacing: 0) {
            sayac(15, 31)
            Spacer(minLength: 0)
            saatYazisi
        }
        .padding(14)
    }

    private var genisYazi: some View {
        HStack(alignment: .top, spacing: 8) {
            sayac(16, 38)
            VStack(alignment: .trailing, spacing: 4) {
                saatYazisi
                if let v = girdi.hal?.kilinacak, let kayit = VakitKarari.kayitVakti(v.vakit) {
                    if #available(iOS 17.0, *) {
                        DunyaDugmesi(tarih: v.tarih, kayitVakti: kayit, yazi: girdi.metin(v.vakit).kildim)
                    }
                } else if let v = girdi.hal?.kilinan {
                    Text(girdi.metin(v.vakit).kilindi)
                        .foregroundStyle(DunyaRenk.kilindi)
                        .golgeli()
                    Text(girdi.veri?.dua ?? "").golgeli()
                }
            }
            .font(YaziTipi.boy(14, agirlik: .bold))
            .lineLimit(1)
            .minimumScaleFactor(0.6)
        }
        .padding(EdgeInsets(top: 14, leading: 16, bottom: 0, trailing: 14))
    }

    private var satirlar: some View {
        HStack(spacing: 0) {
            ForEach(girdi.gunVakitleri) { s in
                let secili = s.vakit == (girdi.hal?.kilinacak ?? girdi.hal?.hedef)
                VStack(spacing: 1) {
                    Text(girdi.metin(s.vakit.vakit).ad).font(YaziTipi.boy(13))
                    Text(WidgetMetin.saat(s.vakit.ms)).font(YaziTipi.boy(17, agirlik: .bold)).monospacedDigit()
                    if s.kilindi {
                        Text(WidgetMetin.vm.kilindi).font(YaziTipi.boy(12)).foregroundStyle(DunyaRenk.kilindi)
                    }
                }
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .padding(.horizontal, 3)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .foregroundStyle(secili ? DunyaRenk.vurguUstu : .white)
                .background { if secili { RoundedRectangle(cornerRadius: 14).fill(DunyaRenk.vurgu) } }
                .accessibilityElement(children: .combine)
            }
        }
        .padding(8)
    }
}

/// "Siz" ve isigin vardigi sehir. Kucuk kutuda ad yazilmaz.
private struct DunyaIsaretleri: View {
    let girdi: DunyaGirdisi
    let adli: Bool

    var body: some View {
        GeometryReader { alan in
            let siz = girdi.sizYeri.map { CGPoint(x: $0.x * alan.size.width, y: $0.y * alan.size.height) }
            let sehirYeri = girdi.sehirYeri.map { CGPoint(x: $0.x * alan.size.width, y: $0.y * alan.size.height) }
            let sehir = girdi.hal?.sehir
            let dogu = sehir.flatMap { s in girdi.veri.map { DunyaKarari.doguda(s, $0) } } ?? false
            ZStack(alignment: .topLeading) {
                Color.clear
                if let sehir, let hal = girdi.hal, let p = sehirYeri, uzakMi(p, siz) {
                    isaret(p, "\(girdi.metin(hal.isik.vakit).ad) \(sehir.ad)", DunyaRenk.sehir, DunyaRenk.sehir, saga: dogu, alan.size)
                }
                if let siz {
                    isaret(siz, girdi.veri?.siz ?? "", DunyaRenk.kilindi, .white, saga: sehir != nil && !dogu, alan.size)
                }
            }
        }
        // Yerler resmin yerleridir; sagdan sola dilde aynalanmaz.
        .environment(\.layoutDirection, .leftToRight)
        .accessibilityHidden(true)
    }

    private func uzakMi(_ a: CGPoint, _ b: CGPoint?) -> Bool {
        b.map { hypot(a.x - $0.x, a.y - $0.y) > 18 } ?? true
    }

    @ViewBuilder
    private func isaret(_ p: CGPoint, _ ad: String, _ nokta: Color, _ yazi: Color, saga: Bool, _ alan: CGSize) -> some View {
        if p.x >= 8, p.x <= alan.width - 8, p.y <= alan.height - 8 {
            Circle()
                .fill(nokta)
                .overlay(Circle().stroke(DunyaRenk.zemin, lineWidth: 1))
                .frame(width: 9, height: 9)
                .position(p)
            if adli, !ad.isEmpty {
                Text(ad)
                    .font(YaziTipi.boy(13.5, agirlik: .bold))
                    .foregroundStyle(yazi)
                    .golgeli()
                    .fixedSize()
                    .alignmentGuide(.leading) { d in
                        if !saga { return d.width - (p.x - 9) }
                        return sigar(p, d.width, alan) ? -(p.x + 9) : -(alan.width - 10 - d.width)
                    }
                    .alignmentGuide(.top) { d in
                        d.height / 2 - p.y - (!saga || sigar(p, d.width, alan) ? 0 : 16)
                    }
            }
        }
    }

    private func sigar(_ p: CGPoint, _ en: CGFloat, _ alan: CGSize) -> Bool { p.x + en + 14 <= alan.width }
}

/// Kilit ekrani ve StandBy zemini gizler; orada dugme cizilmez (`KildimDugmesi` ile ayni kural).
@available(iOS 17.0, *)
private struct DunyaDugmesi: View {
    let tarih: String
    let kayitVakti: String
    let yazi: String
    @Environment(\.showsWidgetContainerBackground) private var zeminGorunur

    var body: some View {
        if zeminGorunur {
            Button(intent: KildimDugmesiIntent(tarih: tarih, vakit: kayitVakti)) {
                Text(yazi)
                    .foregroundStyle(DunyaRenk.dugmeUstu)
                    .padding(.horizontal, 14)
                    .frame(height: 44)
                    .background(DunyaRenk.dugme, in: RoundedRectangle(cornerRadius: 14))
            }
            .buttonStyle(.plain)
        }
    }
}

private extension Image {
    /// Renklendirilmis ana ekranda (iOS 18) resim duz lekeye donmesin.
    @ViewBuilder func tamRenkli() -> some View {
        if #available(iOS 18.0, *) {
            widgetAccentedRenderingMode(.fullColor)
        } else {
            self
        }
    }
}

private extension View {
    func golgeli() -> some View {
        shadow(color: .black.opacity(0.9), radius: 2, y: 1)
    }

    @ViewBuilder func dunyaZemini() -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { DunyaRenk.zemin }
        } else {
            background(DunyaRenk.zemin)
        }
    }
}
