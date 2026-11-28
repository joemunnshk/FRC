// Measures, for each card image, how much of the frame the card actually fills
// and how straight it sits — so "this one needs zooming in" and "this one is
// crooked" become numbers instead of something a person has to spot.
//
// Method: sample the border pixels to learn the background colour (my padding,
// or a photo's carpet/desk), then find the bounding box of everything that is
// not that colour. Fill ratio is that box against the frame. Skew is estimated
// from how the first non-background pixel drifts across the top rows.
import Foundation
import CoreGraphics
import ImageIO

let args = CommandLine.arguments
guard args.count >= 2 else { FileHandle.standardError.write("usage: inspect <img...>\n".data(using: .utf8)!); exit(2) }

struct Px { let r: Int; let g: Int; let b: Int }

for path in args.dropFirst() {
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { continue }
    let w = cg.width, h = cg.height
    let bytesPerRow = w * 4
    var buf = [UInt8](repeating: 0, count: bytesPerRow * h)
    guard let cs = CGColorSpace(name: CGColorSpace.sRGB) else { continue }
    buf.withUnsafeMutableBytes { raw in
        if let ctx = CGContext(data: raw.baseAddress, width: w, height: h, bitsPerComponent: 8,
                               bytesPerRow: bytesPerRow, space: cs,
                               bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) {
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
        }
    }
    func px(_ x: Int, _ y: Int) -> Px {
        let i = y * bytesPerRow + x * 4
        return Px(r: Int(buf[i]), g: Int(buf[i + 1]), b: Int(buf[i + 2]))
    }
    // Background = median of the four corners' neighbourhoods.
    var samples: [Px] = []
    for (sx, sy) in [(2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3)] {
        for dx in 0..<6 { for dy in 0..<6 {
            samples.append(px(min(max(sx + dx - 3, 0), w - 1), min(max(sy + dy - 3, 0), h - 1)))
        } }
    }
    let br = samples.map { $0.r }.sorted()[samples.count / 2]
    let bg = samples.map { $0.g }.sorted()[samples.count / 2]
    let bb = samples.map { $0.b }.sorted()[samples.count / 2]
    let tol = 34
    func isBg(_ p: Px) -> Bool { abs(p.r - br) < tol && abs(p.g - bg) < tol && abs(p.b - bb) < tol }

    var minX = w, maxX = -1, minY = h, maxY = -1
    let step = max(1, min(w, h) / 420)
    var y = 0
    while y < h { var x = 0
        while x < w {
            if !isBg(px(x, y)) { if x < minX { minX = x }; if x > maxX { maxX = x }
                                 if y < minY { minY = y }; if y > maxY { maxY = y } }
            x += step }
        y += step }
    guard maxX > minX, maxY > minY else { print("\((path as NSString).lastPathComponent)\tNO-CONTENT"); continue }

    let cw = maxX - minX, ch = maxY - minY
    let fill = Double(cw * ch) / Double(w * h)

    // Skew: where the content starts on each of several rows near the top edge.
    var firsts: [(Int, Int)] = []
    var ry = minY
    while ry < minY + max(8, ch / 6) {
        var x = minX
        while x <= maxX { if !isBg(px(x, ry)) { firsts.append((ry, x)); break }; x += step }
        ry += max(1, step)
    }
    var skew = 0.0
    if firsts.count > 4 {
        let dy = Double(firsts.last!.0 - firsts.first!.0)
        let dx = Double(firsts.last!.1 - firsts.first!.1)
        if dy != 0 { skew = atan(dx / dy) * 180 / .pi }
    }
    print(String(format: "%@\tfill=%.3f\tbox=%dx%d\tframe=%dx%d\tskew=%.1f",
                 (path as NSString).lastPathComponent, fill, cw, ch, w, h, skew))
}
