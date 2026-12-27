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
}
