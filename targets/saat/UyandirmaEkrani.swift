import SwiftUI
import WatchKit

// SESSIZ UYANDIRMA EKRANI (Wear `ui/UyandirmaAktivite.kt` ikizi). Bilek titrerken uygulama
// acilinca (sistem alarm uyarisindaki "Ac") ya da uygulama zaten acikken gosterilir: vaktin
// gokyuzu, iri saat, vaktin sonuna kalan. Iki dugme: "Kildim" ve kapat. ERTELE YOK (sahip
// karari 2026-10-19).
struct UyandirmaEkrani: View {
    let kayit: SaatUyandirmaKaydi
    @EnvironmentObject private var uyandirici: SaatUyandirici

    /// Cizim anindaki dil (telefondan gelir).
    private var dil: String { SaatDili.kod }
    private var m: SaatMetinleri { SaatMetinleri.dil(dil) }
    private var vm: VakitMetinleri { VakitMetinleri.dil(dil) }
    private var ad: String { kayit.nafile ? m.teheccud : vm.ad("sabah") }
    private var vakit: String { kayit.nafile ? "yatsi" : "imsak" }

    var body: some View {
        TamEkran {
            SahneZemini(gokyuzu: vakit, kandil: true)
            TimelineView(.everyMinute) { baglam in
                let simdi = SaatDeposu.simdiMs(baglam.date)
                let saat = SaatDeposu.saatMetni(simdi)
                let kalan = kalanMetni(simdi)
                YaziBlogu(aciklama: "\(ad), \(saat). \(kalan)") {
                    SahneYazisi(metin: ad, boy: 9.8, renk: SahneRengi.vakit(vakit))
                    SahneYazisi(metin: saat, boy: 23).monospacedDigit()
                    SahneYazisi(metin: kalan, boy: 8.4, renk: SahneRengi.alt, agirlik: .medium)
                }
            }
            AltSira {
                SahneDugmesi(simge: "checkmark", etiket: vm.kildim, tur: .ana, aciklama: m.bicim(m.kildimErisim, ["ad": ad])) {
                    uyandirici.kildim()
                }
                SahneDugmesi(simge: "xmark", aciklama: m.uyandirmayiKapatin) { uyandirici.kapat() }
            }
        }
        // Tam ekran kapagin sistem "X"i uyandirmayi cevapsiz kapatirdi: kapatmanin tek yolu
        // buradaki dugme (telefonun yedegini de susturur).
        .toolbar(.hidden, for: .navigationBar)
        .interactiveDismissDisabled()
    }

    /// "Güneşe 25 dk": sabahin sonu gunes, teheccudun sonu imsaktir.
    private func kalanMetni(_ simdi: Int64) -> String {
        let ara = SaatSureMetinleri.dil(dil)
        let sure = SaatSure.parcalar(kalanMs: kayit.sonMs - simdi, saniyesiz: true, dil: dil)
            .map { $0.sayi + ara.birimAyirici + $0.birim }
            .joined(separator: ara.parcaAyirici)
        return SaatSahneMetinleri.dil(dil).girise(kayit.nafile ? "imsak" : "gunes") + " " + sure
    }
}
