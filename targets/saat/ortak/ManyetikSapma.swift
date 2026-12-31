import Foundation

/**
 * MANYETIK SAPMA (gercek kuzey - manyetik kuzey, derece, dogu +) — SAF.
 *
 * Saatte konum izni istenmez, bu yuzden `CLHeading.trueHeading` cogunlukla gecersizdir ve pusula
 * manyetik kuzeyi verir (Turkiye'de ~6° kayik). Wear OS'ta bunu `GeomagneticField` duzeltir;
 * Apple'da karsiligi yok, sapma Dunya Manyetik Modeli'nden (WMM2025, NOAA/NCEI, kamu mali)
 * burada hesaplanir. Model 2025-2030 icindir; sonrasinda 2030 degeri kullanilir.
 */
public enum ManyetikSapma {
    public static func derece(enlem: Double, boylam: Double, tarih: Date) -> Double {
        let yil = 1970.0 + tarih.timeIntervalSince1970 / 31_556_952.0
        return derece(enlem: enlem, boylam: boylam, yil: yil)
    }

    public static func derece(enlem: Double, boylam: Double, yil: Double) -> Double {
        // shortcut: WMM2025 2030'da biter, NOAA yeni katsayilari yayinlayinca tablo yenilenir.
        let gecen = min(max(yil, 2025.0), 2030.0) - 2025.0
        let f = enlem * Double.pi / 180.0
        let l = boylam * Double.pi / 180.0
        // Cografi enlem -> yer merkezli enlem (WGS84 elipsoidi, deniz seviyesi).
        let a = 6378.137
        let b = 6356.7523142
        let aCos = a * cos(f)
        let bSin = b * sin(f)
        let n0 = a * a / (aCos * aCos + bSin * bSin).squareRoot()
        let x0 = n0 * cos(f)
        let z0 = n0 * b * b / (a * a) * sin(f)
        let r = (x0 * x0 + z0 * z0).squareRoot()
        let s = max(x0 / r, 1e-9) // kutupta sifira bolme olmasin
        let c = z0 / r

        // Schmidt yari normalize Legendre (P) ve kutup acisina gore turevi (d).
        var p = [[Double]](repeating: [Double](repeating: 0, count: 13), count: 13)
        var d = p
        p[0][0] = 1
        var kuzey = 0.0
        var dogu = 0.0
        var asagi = 0.0
        var i = 0
        for n in 1...12 {
            let oran = pow(6371.2 / r, Double(n + 2))
            for m in 0...n {
                if n == m {
                    let k = n == 1 ? 1.0 : (Double(2 * n - 1) / Double(2 * n)).squareRoot()
                    p[n][n] = k * s * p[n - 1][n - 1]
                    d[n][n] = k * (s * d[n - 1][n - 1] + c * p[n - 1][n - 1])
                } else {
                    let u = Double((n - 1) * (n - 1) - m * m).squareRoot()
                    let v = Double(n * n - m * m).squareRoot()
                    let k = Double(2 * n - 1)
                    // m == n - 1 iken P[n-2][m] tanimsizdir ve u zaten 0'dir.
                    let p2 = m <= n - 2 ? u * p[n - 2][m] : 0.0
                    let d2 = m <= n - 2 ? u * d[n - 2][m] : 0.0
                    p[n][m] = (k * c * p[n - 1][m] - p2) / v
                    d[n][m] = (k * (c * d[n - 1][m] - s * p[n - 1][m]) - d2) / v
                }
                let g = katsayilar[i] + gecen * katsayilar[i + 2]
                let h = katsayilar[i + 1] + gecen * katsayilar[i + 3]
                i += 4
                let ml = Double(m) * l
                let cosToplam = g * cos(ml) + h * sin(ml)
                let sinToplam = g * sin(ml) - h * cos(ml)
                kuzey += oran * cosToplam * d[n][m]
                dogu += oran * Double(m) * sinToplam * p[n][m] / s
                asagi -= oran * Double(n + 1) * cosToplam * p[n][m]
            }
        }
        let egim = atan2(c, s) - f
        return atan2(dogu, kuzey * cos(egim) - asagi * sin(egim)) * 180.0 / Double.pi
    }

    /// WMM2025: n = 1...12, m = 0...n sirasiyla g, h (nT) ve yillik degisimleri g', h'.
    private static let katsayilar: [Double] = [
        -29351.8, 0, 12, 0, -1410.8, 4545.4, 9.7, -21.5, -2556.6, 0, -11.6, 0,
        2951.1, -3133.6, -5.2, -27.7, 1649.3, -815.1, -8, -12.1, 1361, 0, -1.3, 0,
        -2404.1, -56.6, -4.2, 4, 1243.8, 237.5, 0.4, -0.3, 453.6, -549.5, -15.6, -4.1,
        895, 0, -1.6, 0, 799.5, 278.6, -2.4, -1.1, 55.7, -133.9, -6, 4.1,
        -281.1, 212, 5.6, 1.6, 12.1, -375.6, -7, -4.4, -233.2, 0, 0.6, 0,
        368.9, 45.4, 1.4, -0.5, 187.2, 220.2, 0, 2.2, -138.7, -122.9, 0.6, 0.4,
        -142, 43, 2.2, 1.7, 20.9, 106.1, 0.9, 1.9, 64.4, 0, -0.2, 0,
        63.8, -18.4, -0.4, 0.3, 76.9, 16.8, 0.9, -1.6, -115.7, 48.8, 1.2, -0.4,
        -40.9, -59.8, -0.9, 0.9, 14.9, 10.9, 0.3, 0.7, -60.7, 72.7, 0.9, 0.9,
        79.5, 0, 0, 0, -77, -48.9, -0.1, 0.6, -8.8, -14.4, -0.1, 0.5,
        59.3, -1, 0.5, -0.8, 15.8, 23.4, -0.1, 0, 2.5, -7.4, -0.8, -1,
        -11.1, -25.1, -0.8, 0.6, 14.2, -2.3, 0.8, -0.2, 23.2, 0, -0.1, 0,
        10.8, 7.1, 0.2, -0.2, -17.5, -12.6, 0, 0.5, 2, 11.4, 0.5, -0.4,
        -21.7, -9.7, -0.1, 0.4, 16.9, 12.7, 0.3, -0.5, 15, 0.7, 0.2, -0.6,
        -16.8, -5.2, 0, 0.3, 0.9, 3.9, 0.2, 0.2, 4.6, 0, 0, 0,
        7.8, -24.8, -0.1, -0.3, 3, 12.2, 0.1, 0.3, -0.2, 8.3, 0.3, -0.3,
        -2.5, -3.3, -0.3, 0.3, -13.1, -5.2, 0, 0.2, 2.4, 7.2, 0.3, -0.1,
        8.6, -0.6, -0.1, -0.2, -8.7, 0.8, 0.1, 0.4, -12.9, 10, -0.1, 0.1,
        -1.3, 0, 0.1, 0, -6.4, 3.3, 0, 0, 0.2, 0, 0.1, 0,
        2, 2.4, 0.1, -0.2, -1, 5.3, 0, 0.1, -0.6, -9.1, -0.3, -0.1,
        -0.9, 0.4, 0, 0.1, 1.5, -4.2, -0.1, 0, 0.9, -3.8, -0.1, -0.1,
        -2.7, 0.9, 0, 0.2, -3.9, -9.1, 0, 0, 2.9, 0, 0, 0,
        -1.5, 0, 0, 0, -2.5, 2.9, 0, 0.1, 2.4, -0.6, 0, 0,
        -0.6, 0.2, 0, 0.1, -0.1, 0.5, -0.1, 0, -0.6, -0.3, 0, 0,
        -0.1, -1.2, 0, 0.1, 1.1, -1.7, -0.1, 0, -1, -2.9, -0.1, 0,
        -0.2, -1.8, -0.1, 0, 2.6, -2.3, -0.1, 0, -2, 0, 0, 0,
        -0.2, -1.3, 0, 0, 0.3, 0.7, 0, 0, 1.2, 1, 0, -0.1,
        -1.3, -1.4, 0, 0.1, 0.6, 0, 0, 0, 0.6, 0.6, 0.1, 0,
        0.5, -0.1, 0, 0, -0.1, 0.8, 0, 0, -0.4, 0.1, 0, 0,
        -0.2, -1, -0.1, 0, -1.3, 0.1, 0, 0, -0.7, 0.2, -0.1, -0.1,
    ]
}
