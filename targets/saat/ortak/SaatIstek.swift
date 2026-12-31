import Foundation

/**
 * Karttan, kadrandan ya da Denetim Merkezi'nden saat uygulamasina gelen istek. SAF.
 *
 * "Kildim" istegi hangi vaktin dugmesine basildigini TASIR: vakit o arada degistiyse yeni
 * vakit yanlislikla isaretlenmesin.
 */
public enum SaatIstek: Equatable, Sendable {
    case kible
    case tesbihat
    /// Vakit KAYIT kodudur (`imsak`...)
    case kildim(tarih: String, vakit: String)

    /// `namazsaat://kible`, `namazsaat://kildim/2026-10-12/ikindi`
    public init?(_ adres: String) {
        guard let u = URL(string: adres), u.scheme == "namazsaat" else { return nil }
        let p = u.pathComponents.filter { $0 != "/" }
        switch (u.host, p.count) {
        case ("kible", 0): self = .kible
        case ("tesbihat", 0): self = .tesbihat
        case ("kildim", 2): self = .kildim(tarih: p[0], vakit: p[1])
        default: return nil
        }
    }

    public var adres: String {
        switch self {
        case .kible: return "namazsaat://kible"
        case .tesbihat: return "namazsaat://tesbihat"
        case let .kildim(tarih, vakit): return "namazsaat://kildim/\(tarih)/\(vakit)"
        }
    }
}
