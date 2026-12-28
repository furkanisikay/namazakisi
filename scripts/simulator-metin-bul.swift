// Karedeki yazilari satir satir yazar: "<x> <y> <metin>" (piksel, satirin ortasi).
// Bildirim ve kilit ekrani idb agacina girmez; yerleri buradan bulunur.
import AppKit
import Vision

let resim = NSImage(contentsOfFile: CommandLine.arguments[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let istek = VNRecognizeTextRequest()
istek.recognitionLanguages = ["tr-TR", "en-US"]
try VNImageRequestHandler(cgImage: resim).perform([istek])
for g in istek.results ?? [] {
    guard let metin = g.topCandidates(1).first?.string else { continue }
    let x = Int(g.boundingBox.midX * CGFloat(resim.width))
    let y = Int((1 - g.boundingBox.midY) * CGFloat(resim.height))
    print(x, y, metin)
    if metin.contains("Add Widget") || metin.contains("Widget Ekle") || metin.contains("Araç Takımı Ekle") { sayfaYaz(dugmeY: y) }
}

/// Kutu galerisinin acik sayfasi: dugmenin 43 nokta ustundeki sayfa beneklerinden en koyusu ("0 0 SAYFA 2").
func sayfaYaz(dugmeY: Int) {
    let en = resim.width
    let alan = CGContext(data: nil, width: en, height: 1, bitsPerComponent: 8, bytesPerRow: en,
                         space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)!
    let y = dugmeY - 43 * 3
    alan.draw(resim.cropping(to: CGRect(x: 0, y: y, width: en, height: 1))!, in: CGRect(x: 0, y: 0, width: en, height: 1))
    let satir = UnsafeBufferPointer(start: alan.data!.assumingMemoryBound(to: UInt8.self), count: en)
    var benekler: [UInt8] = []
    var acik = false
    for p in satir[(en / 5) ..< (en * 4 / 5)] {
        if p < 190 { if acik { benekler[benekler.count - 1] = min(benekler[benekler.count - 1], p) } else { benekler.append(p); acik = true } } else { acik = false }
    }
    if let k = benekler.indices.min(by: { benekler[$0] < benekler[$1] }) { print(0, 0, "SAYFA \(k)") }
}
