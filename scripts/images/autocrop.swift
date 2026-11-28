// Crops a card photograph down to the card.
//
// Finds the background colour from the frame's corners, takes the bounding box
// of everything that is not that colour, adds a small margin, and writes the
// crop. Refuses when the box covers nearly the whole frame (nothing to gain) or
// when it collapses to almost nothing (the detection failed) — a bad crop is
// far worse than no crop, so the safe move on doubt is to leave the file alone.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
guard a.count >= 3 else {
    FileHandle.standardError.write("usage: autocrop <in.jpg> <out.jpg> [marginPct]\n".data(using: .utf8)!)
    exit(2)
}
let inPath = a[1], outPath = a[2]
let margin = a.count > 3 ? (Double(a[3]) ?? 0.03) : 0.03

guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: inPath) as CFURL, nil),
      let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { exit(1) }
let w = cg.width, h = cg.height
let bpr = w * 4
var buf = [UInt8](repeating: 0, count: bpr * h)
guard let cs = CGColorSpace(name: CGColorSpace.sRGB) else { exit(1) }
buf.withUnsafeMutableBytes { raw in
    if let ctx = CGContext(data: raw.baseAddress, width: w, height: h, bitsPerComponent: 8,
                           bytesPerRow: bpr, space: cs,
                           bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) {
        ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
    }
}
func at(_ x: Int, _ y: Int) -> (Int, Int, Int) {
    let i = y * bpr + x * 4
    return (Int(buf[i]), Int(buf[i + 1]), Int(buf[i + 2]))
}
var sr: [Int] = [], sg: [Int] = [], sb: [Int] = []
for (cx, cy) in [(3, 3), (w - 4, 3), (3, h - 4), (w - 4, h - 4)] {
    for dx in -3...3 { for dy in -3...3 {
        let (r, g, b) = at(min(max(cx + dx, 0), w - 1), min(max(cy + dy, 0), h - 1))
        sr.append(r); sg.append(g); sb.append(b)
    } }
}
sr.sort(); sg.sort(); sb.sort()
let br = sr[sr.count / 2], bg = sg[sg.count / 2], bb = sb[sb.count / 2]
let tol = 38

var minX = w, maxX = -1, minY = h, maxY = -1
let step = max(1, min(w, h) / 500)
var y = 0
while y < h {
    var x = 0
    while x < w {
        let (r, g, b) = at(x, y)
        if abs(r - br) >= tol || abs(g - bg) >= tol || abs(b - bb) >= tol {
            if x < minX { minX = x }; if x > maxX { maxX = x }
            if y < minY { minY = y }; if y > maxY { maxY = y }
        }
        x += step
    }
    y += step
}
// A textured background - carpet, wood, fabric - is not one colour, so the
// test above calls the whole frame "content". Cards are saturated and bright;
// those surfaces are not. Where the colour test finds nothing to trim, fall
// back to picking out the saturated/bright region instead.
func sat(_ r: Int, _ g: Int, _ b: Int) -> Int {
    let mx = max(r, max(g, b)), mn = min(r, min(g, b))
    return mx == 0 ? 0 : (mx - mn) * 255 / mx
}
let firstCover = (maxX > minX && maxY > minY)
    ? Double((maxX - minX) * (maxY - minY)) / Double(w * h) : 1.0
if firstCover > 0.92 {
    var sx0 = w, sx1 = -1, sy0 = h, sy1 = -1
    var yy = 0
    while yy < h {
        var xx = 0
        while xx < w {
            let (r, g, b) = at(xx, yy)
            if sat(r, g, b) > 58 || (r > 205 && g > 205 && b > 205) {
                if xx < sx0 { sx0 = xx }; if xx > sx1 { sx1 = xx }
                if yy < sy0 { sy0 = yy }; if yy > sy1 { sy1 = yy }
            }
            xx += step
        }
        yy += step
    }
    if sx1 > sx0, sy1 > sy0 {
        let c2 = Double((sx1 - sx0) * (sy1 - sy0)) / Double(w * h)
        if c2 < 0.90 && c2 > 0.08 { minX = sx0; maxX = sx1; minY = sy0; maxY = sy1 }
    }
}
guard maxX > minX, maxY > minY else { FileHandle.standardError.write("SKIP no-content \(inPath)\n".data(using: .utf8)!); exit(3) }

let bw = maxX - minX, bh = maxY - minY
let cover = Double(bw * bh) / Double(w * h)
if cover > 0.92 { FileHandle.standardError.write("SKIP already-tight \(inPath)\n".data(using: .utf8)!); exit(3) }
if cover < 0.08 { FileHandle.standardError.write("SKIP suspicious-box \(inPath)\n".data(using: .utf8)!); exit(3) }

let mx = Int(Double(bw) * margin), my = Int(Double(bh) * margin)
let x0 = max(0, minX - mx), y0 = max(0, minY - my)
let x1 = min(w, maxX + mx), y1 = min(h, maxY + my)
guard let crop = cg.cropping(to: CGRect(x: x0, y: y0, width: x1 - x0, height: y1 - y0)) else { exit(1) }

guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: outPath) as CFURL,
                                                 UTType.jpeg.identifier as CFString, 1, nil) else { exit(1) }
CGImageDestinationAddImage(dest, crop, [kCGImageDestinationLossyCompressionQuality: 0.94] as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print(String(format: "CROP %@  %dx%d -> %dx%d  (was %.0f%% of frame)",
             (inPath as NSString).lastPathComponent, w, h, x1 - x0, y1 - y0, cover * 100))
