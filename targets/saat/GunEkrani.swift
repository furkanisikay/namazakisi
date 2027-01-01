import SwiftUI
import WatchKit

// GUN EKRANI (Wear `ui/GunEkrani.kt` ikizi): ana ekranin ortasina dokununca acilir. Gunun
// bes vakti tek ekranda; dokununca isaretlenir, bir daha dokununca geri alinir. Altta (varsa)
// kurulu sessiz uyandirma ve guncelleme bilgisi. "Kildi mi" karari ana ekranla aynidir.
struct GunEkrani: View {
    let veri: SaatVeri?
    let simdi: Date
    @EnvironmentObject private var baglanti: SaatBaglantisi
    @EnvironmentObject private var uyandirici: SaatUyandirici
    @Environment(\.isLuminanceReduced) private var sistemSonuk

    private var m: SaatMetinleri { SaatDili.metin }

    var body: some View {
        let satirlar = veri.map { SaatSahne.satirlar($0.durum, simdiMs: SaatDeposu.simdiMs(simdi)) } ?? []
        GeometryReader { geo in
            let ara = Olcu.boy(1.5)
            // Bes satir ekrani tam doldurur; dokunma alani satirin tam enidir.
            let boy = max((geo.size.height - 4 * ara) / 5, Olcu.boy(14))
            ScrollView {
                VStack(spacing: ara) {
                    ForEach(satirlar, id: \.vakit) { satir($0, boy: boy) }
                    #if NAMAZ_SAAT_REKAT
                    NavigationLink(value: SaatSayfa.rekat) { Image(systemName: "figure.mind.and.body") }
                    #endif
                    if let u = uyandirici.kurulu {
                        Label {
                            Text(SaatDeposu.saatMetni(u.ms)).monospacedDigit()
                        } icon: {
                            Image(systemName: u.nafile ? "moon.zzz.fill" : "alarm.fill")
                        }
                        .font(SaatYaziTipi.stil(.footnote))
                        .foregroundStyle(SahneRengi.alt)
                        .padding(.top, ara * 2)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(m.bicim(m.sessizUyandirma, ["saat": SaatDeposu.saatMetni(u.ms)]))
                    }
                    if SaatDeposu.varsayilan.surumYeniMi() {
                        Label(m.guncelleyin, systemImage: "arrow.down.app")
                            .font(SaatYaziTipi.stil(.footnote))
                            .foregroundStyle(SahneRengi.alt)
                            .padding(.top, ara)
                    }
                }
            }
        }
        .padding(.horizontal, Olcu.en(3))
        .opacity(sistemSonuk || SaatSimulatorTohumu.sonuk ? 0.7 : 1)
    }

    private func satir(_ s: SaatSahneSatiri, boy: CGFloat) -> some View {
        let geriAlinabilir = s.kilindi && veri?.yuk.geriAlinir == true
        let belirgin = s.kilindi || s.isaretlenebilir
        return Button {
            guard s.isaretlenebilir || geriAlinabilir else { return }
            let oldu = s.kilindi
                ? baglanti.geriAl(tarih: s.tarih, vakit: s.vakit)
                : baglanti.kildimKayit(tarih: s.tarih, vakit: s.vakit)
            WKInterfaceDevice.current().play(oldu ? (s.kilindi ? .click : .success) : .failure)
        } label: {
            HStack(spacing: Olcu.en(3)) {
                Capsule().fill(SahneRengi.vakit(s.vakit)).opacity(belirgin ? 1 : 0.6).frame(width: Olcu.en(3), height: boy * 0.6)
                Text(s.ad).fontWeight(.semibold)
                Spacer(minLength: 0)
                Text(SaatDeposu.saatMetni(s.ms)).monospacedDigit().fontWeight(.medium)
                isaret(s).frame(width: Olcu.en(9), height: Olcu.en(9))
            }
            .font(SaatYaziTipi.boy(Olcu.en(9), tasarim: .rounded))
            // Girmemis vakit soluk ama okunur: listeye cogu zaman siradaki vakte bakmak icin girilir.
            .foregroundStyle(belirgin ? .white : Color(hex: 0xA9B3C1))
            .lineLimit(1)
            .minimumScaleFactor(0.5)
            .padding(.horizontal, Olcu.en(3.5))
            .frame(height: boy)
            .background(Color(hex: 0x141A24), in: RoundedRectangle(cornerRadius: Olcu.en(6), style: .continuous))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        // `disabled` satiri bir kez daha soldururdu.
        .allowsHitTesting(s.isaretlenebilir || geriAlinabilir)
        .accessibilityLabel(m.bicim(m.noktaErisim, [
            "ad": s.ad, "saat": SaatDeposu.saatMetni(s.ms), "durum": s.kilindi ? m.kilindiKucuk : m.kilinmadiKucuk,
        ]))
        .accessibilityHint(geriAlinabilir ? SaatSahneMetinleri.dil(SaatDili.kod).geriAl : "")
    }

    @ViewBuilder
    private func isaret(_ s: SaatSahneSatiri) -> some View {
        if s.kilindi {
            Image(systemName: "checkmark")
                .font(.system(size: Olcu.en(5), weight: .heavy))
                .foregroundStyle(SahneRengi.eylemUstu)
                .frame(width: Olcu.en(8), height: Olcu.en(8))
                .background(SahneRengi.eylem, in: Circle())
        } else if s.isaretlenebilir {
            Circle().strokeBorder(Color(hex: 0x7F8B9B), lineWidth: Olcu.en(0.9)).frame(width: Olcu.en(8), height: Olcu.en(8))
        } else {
            Color.clear
        }
    }
}
