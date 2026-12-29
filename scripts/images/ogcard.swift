// The social preview card, 1200x630.
//
// Run from the repository root with the four graded gallery scans:
// swiftc -O -o /tmp/ogcard scripts/images/ogcard.swift
// /tmp/ogcard apps/web/public/og.jpg apps/web/public/cards/{spiderman-1966-donruss-psa,batman-1966-topps-psa,star-wars-1977-topps-psa,tyrannosaurus-rex-1993-topps-jurassic-park-1-psa-165285616}.jpg
// Update the version and image description in prerender.mjs when the art changes.
import Foundation
import CoreGraphics
import ImageIO
import CoreText
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("usage: ogcard <out.jpg> <card.jpg...>\n".data(using: .utf8)!)
    exit(2)
}
let outPath = args[1]
let inputs = Array(args.dropFirst(2))

let W = 1200, H = 630
guard let cs = CGColorSpace(name: CGColorSpace.sRGB),
      let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8,
                          bytesPerRow: 0, space: cs,
                          bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { exit(1) }

// --bg-page
ctx.setFillColor(CGColor(red: 0.063, green: 0.063, blue: 0.063, alpha: 1))
ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))

// The archive header gradient.
let ramp: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
    (0, 0.32, 0.54, 1), (0.32, 0.57, 0.94, 1),
    (0.67, 0.81, 0.71, 1), (1, 1, 0.59, 0.49),
]
var locs = ramp.map { $0.0 }
let comps = ramp.flatMap { [$0.1, $0.2, $0.3, CGFloat(1)] }
if let g = CGGradient(colorSpace: cs, colorComponents: comps, locations: &locs, count: ramp.count) {
    ctx.saveGState()
    ctx.clip(to: CGRect(x: 0, y: CGFloat(H) - 6, width: CGFloat(W), height: 6))
    ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: 0), end: CGPoint(x: W, y: 0), options: [])
    ctx.restoreGState()
}

let title = NSAttributedString(string: "Fictional Rookie Cards", attributes: [
    NSAttributedString.Key(kCTFontAttributeName as String): CTFontCreateWithName("Georgia" as CFString, 76, nil),
    NSAttributedString.Key(kCTForegroundColorAttributeName as String): CGColor(gray: 1, alpha: 1),
])
let line = CTLineCreateWithAttributedString(title)
let bounds = CTLineGetImageBounds(line, ctx)
ctx.textPosition = CGPoint(x: CGFloat(W) / 2 - bounds.midX, y: 550 - bounds.midY)
CTLineDraw(line, ctx)
ctx.interpolationQuality = .high

// A row of cards along the bottom, letterboxed into equal cells.
let cardH: CGFloat = 448, pad: CGFloat = 36, bottom: CGFloat = 34
let cellW = (CGFloat(W) - pad * 2 - CGFloat(max(inputs.count - 1, 0)) * 8) / CGFloat(inputs.count)
for (i, p) in inputs.enumerated() {
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
          let scan = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fatalError("Cannot load card: \(p)") }
    // The four gallery scans have dark side gutters outside the slabs.
    let frame = CGRect(x: 0, y: 0, width: scan.width, height: scan.height)
    guard let cg = scan.cropping(to: frame.insetBy(dx: frame.width * 0.06, dy: 0))
        else { fatalError("Cannot trim card: \(p)") }
    let scale = min(cellW / CGFloat(cg.width), cardH / CGFloat(cg.height))
    let w = CGFloat(cg.width) * scale, h = CGFloat(cg.height) * scale
    let x = pad + CGFloat(i) * (cellW + 8) + (cellW - w) / 2
    ctx.draw(cg, in: CGRect(x: x, y: bottom, width: w, height: h))
}

guard let img = ctx.makeImage(),
      let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: outPath) as CFURL,
                                                 UTType.jpeg.identifier as CFString, 1, nil)
else { exit(1) }
CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: 0.88] as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print("wrote \(outPath)")
