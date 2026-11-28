// Whole-image contact sheet, 5 across, for reviewing every card at a glance.
//
// The top-crop sheet was built to read slab labels. This one exists for a
// different question: does the photograph show one card, filling the frame,
// the right way up? That is not something a fill ratio can answer - Dora's
// photo scores well because four sticker packets fill it nicely.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("usage: grid <out.jpg> <in...>\n".data(using: .utf8)!)
    exit(2)
}
let outPath = args[1]
let inputs = Array(args.dropFirst(2))

let cols = 5
let cell = 300
let gap = 8
let rows = (inputs.count + cols - 1) / cols
let sheetW = cols * cell + (cols + 1) * gap
let sheetH = rows * cell + (rows + 1) * gap

guard let cs = CGColorSpace(name: CGColorSpace.sRGB),
      let ctx = CGContext(data: nil, width: sheetW, height: sheetH, bitsPerComponent: 8,
                          bytesPerRow: 0, space: cs,
                          bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { exit(1) }
ctx.setFillColor(CGColor(red: 0.35, green: 0.35, blue: 0.38, alpha: 1))
ctx.fill(CGRect(x: 0, y: 0, width: sheetW, height: sheetH))

for (i, p) in inputs.enumerated() {
    let c = i % cols, r = i / cols
    let x = gap + c * (cell + gap)
    let y = sheetH - gap - (r + 1) * cell - r * gap
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
          let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { continue }
    // letterbox into the cell so nothing is cropped away in review
    let s = min(Double(cell) / Double(cg.width), Double(cell) / Double(cg.height))
    let dw = Double(cg.width) * s, dh = Double(cg.height) * s
    ctx.draw(cg, in: CGRect(x: Double(x) + (Double(cell) - dw) / 2,
                            y: Double(y) + (Double(cell) - dh) / 2,
                            width: dw, height: dh))
    print("\(r * cols + c + 1): \((p as NSString).lastPathComponent)")
}

guard let img = ctx.makeImage(),
      let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: outPath) as CFURL,
                                                 UTType.jpeg.identifier as CFString, 1, nil) else { exit(1) }
CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: 0.88] as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
FileHandle.standardError.write("wrote \(outPath) (\(inputs.count) cells)\n".data(using: .utf8)!)
