import SwiftUI
import WatchKit

// APPLE WATCH ANA EKRANI (Wear `ui/AnaEkran.kt` ikizi): gunun gokyuzu, kenarda bes vaktin
// halkasi, ortada tek bilgi, altta tek is. Karar saf `SaatSahne`'dedir.
//
//  - "Kildim" tek dokunustur; ardindan bes saniye "Geri al" durur (onay sorusu yok).
//  - Digital Crown ve dikey kaydirma gunun alti vaktini gezdirir; birakinca simdiye doner.
//  - Ortaya dokununca gun ekrani acilir (`GunEkrani`). Kible ve tesbihat kisayolla acilir.
//
// Her zaman acik ekranda (`isLuminanceReduced`) siyah zemin, ince gri halka ve yazi kalir.
// Dil telefondan gelir ve CIZIM aninda okunur (`SaatDili`).

enum SaatSayfa: Hashable {
    case gun, kible, tesbihat
    #if NAMAZ_SAAT_REKAT
    case rekat
    #endif
}

struct AnaEkran: View {
    @EnvironmentObject private var baglanti: SaatBaglantisi
    @EnvironmentObject private var uyandirici: SaatUyandirici
    @Environment(\.scenePhase) private var evre
    @ObservedObject private var yonlendirici = SaatYonlendirici.paylasilan
    @State private var yol: [SaatSayfa] = SaatSimulatorTohumu.acilisYolu

    var body: some View {
        Group {
            // Simulator uyandirma karesi KOK olarak cizilir, kapak olarak DEGIL: ilk cizimde
            // sunulan `fullScreenCover` simulatoru acilis ekraninda birakiyordu (kare hatti:
            // 06-uyandirma cogu denemede acilis simgesi, ardindan gelen kareleri de takiyordu);
            // gecikmeli sunum ise gecis sirasinda sistemin kapatma dugmesini kareye katiyordu.
            // Cihazda `uyandirmaKaydi()` daima nil → bu dal hic secilmez.
            if SaatSimulatorTohumu.acilisEkrani == .kart {
                SaatVerisi { KartOnizleme(veri: $0, simdi: $1) }
            } else if uyandirici.calan == nil, let kayit = SaatSimulatorTohumu.uyandirmaKaydi() {
                UyandirmaEkrani(kayit: kayit)
                    .environmentObject(uyandirici)
            } else {
                NavigationStack(path: $yol) {
                    SaatVerisi { veri, simdi in
                        SimdiEkrani(veri: veri, simdi: simdi) { yol.append($0) }
                    }
                    .navigationDestination(for: SaatSayfa.self) { sayfa in
                        switch sayfa {
                        case .gun: SaatVerisi { GunEkrani(veri: $0, simdi: $1) }
                        case .kible: SaatVerisi { veri, _ in KibleEkrani(konum: veri?.yuk.konum) }
                        case .tesbihat: TesbihatEkrani()
                        #if NAMAZ_SAAT_REKAT
                        case .rekat: RekatEkrani()
                        #endif
                        }
                    }
                }
            }
        }
        .fullScreenCover(isPresented: uyandirmaAcik) {
            if let kayit = uyandirici.calan {
                UyandirmaEkrani(kayit: kayit)
                    .environmentObject(uyandirici)
                    // Sunum ayri bir kok: ortam aktarimina guvenmeden kapi burada da.
                    .nkoVarsayilanYaziTipi()
            }
        }
        // Kadrandan, akilli desteden ya da Denetim Merkezi'nden gelen istek.
        .onOpenURL { yonlendirici.istek = SaatIstek($0.absoluteString) }
        .onChange(of: yonlendirici.istek, initial: true) { _, istek in
            switch istek {
            case .kible: yol = [.kible]
            case .tesbihat: yol = [.tesbihat]
            case .kildim: yol = [] // `SimdiEkrani` isaretler
            case nil: return
            }
            if yol != [] { yonlendirici.istek = nil }
        }
        .onChange(of: evre) { _, yeni in
            guard yeni == .active else { return }
            baglanti.baslat()
            SaatHatirlatici.paylasilan.tazele()
            // watchOS: akilli alarm oturumu YALNIZ etkin uygulamada kurulabilir.
            uyandirici.kur()
        }
    }

    private var uyandirmaAcik: Binding<Bool> {
        Binding(
            get: { uyandirici.calan != nil },
            set: { _ in }
        )
    }
}

/// Saatteki son yuk ve o andaki durum.
struct SaatVeri {
    let yuk: SaatYuku
    let durum: SaatEkranDurumu
}

/// Dakikada bir ve her degisiklikte (telefon, "Kildim") yeniden okunur.
struct SaatVerisi<Icerik: View>: View {
    @EnvironmentObject private var baglanti: SaatBaglantisi
    @ViewBuilder let icerik: (SaatVeri?, Date) -> Icerik

    var body: some View {
        let yenileme = baglanti.yenileme
        TimelineView(.everyMinute) { baglam in
            icerik(Self.oku(baglam.date, yenileme), baglam.date)
        }
    }

    private static func oku(_ simdi: Date, _: Int) -> SaatVeri? {
        if SaatSimulatorTohumu.acilisEkrani == .bos { return nil }
        let depo = SaatDeposu.varsayilan
        return depo.yuk().map {
            SaatVeri(yuk: $0, durum: SaatKarari.ekranDurumu(
                yuk: $0, bekleyenler: depo.bekleyenler(), simdiMs: SaatDeposu.simdiMs(simdi), dil: SaatDili.kod
            ))
        }
    }
}

// MARK: - Simdi

private struct SimdiEkrani: View {
    let veri: SaatVeri?
    let simdi: Date
    let ac: (SaatSayfa) -> Void
    @EnvironmentObject private var baglanti: SaatBaglantisi
    @ObservedObject private var yonlendirici = SaatYonlendirici.paylasilan
    @Environment(\.isLuminanceReduced) private var sistemSonuk
    @Environment(\.accessibilityReduceMotion) private var hareketAzalt
    /// Tacla gezilen vaktin sirasi; nil = simdi
    @State private var secim: Int?
    /// Az once isaretlenen vakit: dua ve "Geri al" bu surede durur
    @State private var kabul: SaatSahneSatiri?
    /// Bildirim izni hic sorulmadi: sistem penceresinden once aciklama durur
    @State private var izinSor = false
    @Environment(\.scenePhase) private var evre
    @State private var tac = 0.0
    @State private var biriktirici = TacBiriktirici(esik: 1)

    private static let secimSaniye = 9.0, kabulSaniye = 5.0

    private var sonuk: Bool { sistemSonuk || SaatSimulatorTohumu.sonuk }
    private var dil: String { SaatDili.kod }
    private var m: SaatMetinleri { SaatMetinleri.dil(dil) }
    private var vm: VakitMetinleri { VakitMetinleri.dil(dil) }
    private var sm: SaatSahneMetinleri { SaatSahneMetinleri.dil(dil) }

    private var ekran: SaatSahneEkrani? {
        veri.flatMap { SaatSahne.kur(yuk: $0.yuk, durum: $0.durum, simdiMs: SaatDeposu.simdiMs(simdi), secim: sonuk ? nil : secim, dil: dil) }
    }

    var body: some View {
        let e = ekran
        TamEkran {
            if sonuk {
                Color.black
                if let e { GunHalkasi(dilimler: e.halka, nokta: e.nokta, sonuk: true) }
                if let e { SonukYazi(e: e, dil: dil) }
            } else {
                SahneZemini(
                    gokyuzu: kabul?.vakit ?? e?.gokyuzu ?? "yatsi", kandil: kabul != nil || e == nil, fener: kabul == nil && e?.fener == true
                )
                if let e {
                    GunHalkasi(dilimler: e.halka, nokta: e.nokta)
                    if kabul == nil {
                        Color.clear
                            .contentShape(Rectangle())
                            .onTapGesture { ac(.gun) }
                            .accessibilityHidden(true)
                        if baglanti.telefonUzakta {
                            Image(systemName: "iphone.slash")
                                .font(.system(size: Olcu.en(7.5)))
                                .foregroundStyle(SahneRengi.alt)
                                .accessibilityLabel(sm.telefonUzakta)
                                .padding(.leading, Olcu.en(12))
                                .padding(.top, Olcu.en(9))
                                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                                .allowsHitTesting(false)
                        }
                    }
                }
                Group {
                    if let kabul {
                        kabulIcerigi(kabul)
                    } else if izinSor, e != nil {
                        izinIcerigi
                    } else if let e {
                        anIcerigi(e)
                    } else {
                        bilgi
                    }
                }
                .transition(.opacity)
            }
        }
        .focusable(!sonuk)
        .digitalCrownRotation(
            $tac, from: -1_000_000, through: 1_000_000, by: 1, sensitivity: .low, isContinuous: true, isHapticFeedbackEnabled: false
        )
        .onChange(of: tac) { eski, yeni in
            switch biriktirici.olay(yeni - eski, zamanMs: SaatDeposu.simdiMs()) {
            case .say: gez(1)
            case .geriAl: gez(-1)
            case .yok: break
            }
        }
        .simultaneousGesture(
            DragGesture(minimumDistance: 20).onEnded { g in
                let d = g.translation
                if abs(d.height) > abs(d.width) { gez(d.height < 0 ? 1 : -1) }
            }
        )
        .animation(hareketAzalt ? nil : .easeOut(duration: 0.22), value: kabul)
        .onChange(of: yonlendirici.istek, initial: true) { _, istek in
            guard case let .kildim(tarih, vakit) = istek else { return }
            yonlendirici.istek = nil
            let satir = veri.flatMap { v in
                SaatSahne.satirlar(v.durum, simdiMs: SaatDeposu.simdiMs()).first { $0.tarih == tarih && $0.vakit == vakit }
            }
            if let satir, satir.isaretlenebilir { isaretle(satir) } else { WKInterfaceDevice.current().play(.failure) }
        }
        .task(id: evre) {
            if evre == .active { izinSor = await SaatHatirlatici.paylasilan.izinSorulacakMi() }
        }
        .task(id: secim) {
            guard secim != nil, await bekle(Self.secimSaniye) else { return }
            secim = nil
        }
        .task(id: kabul) {
            guard kabul != nil, SaatSimulatorTohumu.acilisEkrani != .onay, await bekle(Self.kabulSaniye) else { return }
            kabul = nil
        }
        // Yalniz simulator kare cekimi (cihazda acilisEkrani daima nil).
        .task {
            guard let bekleme = SaatSimulatorTohumu.kildimBeklemesi, await bekle(bekleme), let s = ekran?.satir else { return }
            isaretle(s)
        }
    }

    /// Iptal edildiyse false (secim o arada degisti).
    private func bekle(_ saniye: Double) async -> Bool {
        try? await Task.sleep(nanoseconds: UInt64(saniye * 1_000_000_000))
        return !Task.isCancelled
    }

    private func gez(_ yon: Int) {
        guard let veri, !veri.durum.veriEski else { return }
        let sira = SaatSahne.simdikiSira(veri.yuk, simdiMs: SaatDeposu.simdiMs())
        let yeni = SaatSahne.gez(secim: secim, simdikiSira: sira, yon: yon)
        if yeni != secim ?? sira { WKInterfaceDevice.current().play(.click) }
        kabul = nil
        secim = yeni
    }

    private func isaretle(_ s: SaatSahneSatiri) {
        // Dokunus aninda yeniden dogrulanir: arada telefon isaretlediyse yazilmaz, ekran yeni hali gosterir.
        guard baglanti.kildimKayit(tarih: s.tarih, vakit: s.vakit) else {
            WKInterfaceDevice.current().play(.failure)
            secim = nil
            return
        }
        WKInterfaceDevice.current().play(.success)
        secim = nil
        kabul = s
    }

    private func geriAl(_ s: SaatSahneSatiri) {
        WKInterfaceDevice.current().play(baglanti.geriAl(tarih: s.tarih, vakit: s.vakit) ? .click : .failure)
        kabul = nil
        secim = nil
    }

    // MARK: Icerik

    @ViewBuilder
    private func anIcerigi(_ e: SaatSahneEkrani) -> some View {
        let renk = e.acil ? SahneRengi.acil : SahneRengi.vakit(e.renk)
        YaziBlogu(
            aciklama: e.aciklama,
            deger: e.hedefMs.map { SaatSure.sesli(kalanMs: $0 - SaatDeposu.simdiMs(simdi), saniyesiz: true, dil: dil) } ?? ""
        ) {
            SahneYazisi(metin: e.ust, boy: 9.8, renk: renk)
            if let hedef = e.hedefMs {
                BirimliSure(hedefMs: hedef, saniyeRengi: e.acil ? SahneRengi.acil : .white, dil: dil)
            } else {
                SahneYazisi(metin: e.saat, boy: 23).monospacedDigit()
            }
            if let alt = e.alt {
                SahneYazisi(metin: alt, boy: 8.4, renk: SahneRengi.alt, agirlik: .medium, satir: e.kerahat ? 2 : 1)
            }
        }
        // Dokunma alttaki alana gecer; ekran okuyucu gun ekranini bu dugumden acar.
        .allowsHitTesting(false)
        .accessibilityAddTraits(.isButton)
        .accessibilityHint(m.bugun)
        .accessibilityAction { ac(.gun) }

        switch e.tus {
        case .kildim:
            if let s = e.satir {
                AltSira {
                    SahneDugmesi(
                        simge: "checkmark", etiket: vm.kildim, tur: .ana, aciklama: m.bicim(m.kildimErisim, ["ad": s.ad])
                    ) { isaretle(s) }
                    // Gezilen vakitte tek is isaretlemektir; simdiki vakitte yaninda kible durur.
                    if e.hedefMs != nil {
                        SahneDugmesi(simge: "location.north.fill", aciklama: m.kible) { ac(.kible) }
                    }
                }
            }
        case .geriAl:
            if let s = e.satir { geriAlSirasi(s) }
        case .kisayollar:
            AltSira {
                SahneDugmesi(simge: "circle.dotted", altEtiket: m.tesbihat, aciklama: m.tesbihat) { ac(.tesbihat) }
                SahneDugmesi(simge: "location.north.fill", altEtiket: m.kible, aciklama: m.kible) { ac(.kible) }
            }
        case .yok:
            EmptyView()
        }
    }

    @ViewBuilder
    private func kabulIcerigi(_ s: SaatSahneSatiri) -> some View {
        YaziBlogu(aciklama: m.bicim(m.kilindiErisim, ["ad": s.ad, "dua": vm.kabulDuasi])) {
            SahneYazisi(metin: s.ad, boy: 9.8, renk: SahneRengi.vakit(s.vakit))
            SahneYazisi(metin: vm.kabulDuasi, boy: 12, satir: 2).padding(.top, Olcu.en(1.5))
        }
        if veri?.yuk.geriAlinir == true { geriAlSirasi(s) }
    }

    private func geriAlSirasi(_ s: SaatSahneSatiri) -> some View {
        AltSira {
            SahneDugmesi(simge: "arrow.uturn.backward", etiket: sm.geriAl, aciklama: sm.geriAl) { geriAl(s) }
                .frame(width: Olcu.en(60))
        }
    }

    /// Apple kurali: pencereden onceki ekranda tek dugme, o da pencereyi acar.
    @ViewBuilder
    private var izinIcerigi: some View {
        YaziBlogu(aciklama: sm.izinBaslik) { SahneYazisi(metin: sm.izinBaslik, boy: 11, satir: 4) }
        AltSira {
            SahneDugmesi(simge: "bell.fill", etiket: sm.izinDevam, tur: .ana, aciklama: sm.izinDevam) {
                izinSor = false
                SaatHatirlatici.paylasilan.izinIste()
            }
        }
    }

    /// Veri yok ya da bitti: ne yapilacagi tek cumle.
    private var bilgi: some View {
        let metin = veri != nil ? m.veriEski : (SaatDeposu.varsayilan.surumYeniMi() ? m.saatiGuncelleyin : m.iphonedaBirKezAcin)
        return YaziBlogu(aciklama: metin) { SahneYazisi(metin: metin, boy: 9.4, satir: 5) }
    }
}

/// Yalniz simulator karesi: akilli destedeki kart, kendi gorunumuyle.
private struct KartOnizleme: View {
    let veri: SaatVeri?
    let simdi: Date

    var body: some View {
        if let veri, let aktif = veri.durum.gorunum.aktif, let bitis = veri.durum.gorunum.bitisMs {
            let m = SaatDili.metin, ad = SaatDili.vakit.vakitAdi(aktif.vakit), vakit = SaatSahne.kayitKodu(aktif.vakit)
            DesteKarti(
                ad: ad, simge: "sun.haze.fill", renk: SahneRengi.vakit(vakit), simdi: simdi, bitis: SaatDeposu.tarih(bitis),
                alt: m.bicim(m.cikisSaat, ["saat": SaatDeposu.saatMetni(bitis)]),
                kildim: .kildim(tarih: aktif.tarih, vakit: vakit), kildimAciklama: ad, dugme: true
            )
            .padding(.horizontal, 12)
            .frame(width: Olcu.en(94), height: Olcu.en(42))
            .background(DesteZemini(gokyuzu: vakit))
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
    }
}

/// Her zaman acik ekran: yalniz yazi, saniye ve dugme yok.
private struct SonukYazi: View {
    let e: SaatSahneEkrani
    let dil: String

    var body: some View {
        let gri = Color(hex: 0xC6CBD2)
        YaziBlogu(aciklama: e.aciklama) {
            SahneYazisi(metin: e.ust, boy: 9.8, renk: gri, agirlik: .medium)
            if let hedef = e.hedefMs {
                BirimliSure(hedefMs: hedef, sonuk: true, renk: gri, saniyeRengi: gri, dil: dil)
            }
            if let alt = e.alt { SahneYazisi(metin: alt, boy: 8.4, renk: Color(hex: 0x8F959C), agirlik: .regular) }
        }
    }
}
