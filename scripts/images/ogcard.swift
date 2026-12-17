// The social preview card, 1200x630.
//
// It used to be a card photograph straight out of public/cards — 800x1120,
// portrait. Every platform crops an og:image to about 1.91:1, so what people
// actually saw when the site was shared was a horizontal slice through the
// middle of one card. This draws the real thing at the real proportion: the
// brand ramp, the wordmark, and a row of the oldest cards in the collection.
//
//   swiftc -O -o ogcard ogcard.swift
//   ./ogcard <out.jpg> <card.jpg...>
//
// Since 17 Dec (Joe) the four cards come from the home page highlights:
// Mickey Mouse, Superman, Luke Skywalker and Blue-Eyes White Dragon, from
// apps/web/public/cards. When og.jpg changes, bump ?v= on every og.jpg
// link in apps/web/scripts/prerender.mjs so link previews fetch it again.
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

// The brand ramp, same stops as --brand-ramp in index.css.
let ramp: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
    (0.00, 0.051, 0.341, 0.984), (0.12, 0.043, 0.510, 0.976), (0.24, 0.286, 0.733, 0.957),
    (0.38, 0.953, 0.961, 0.910), (0.48, 0.992, 0.961, 0.839), (0.62, 0.953, 0.765, 0.035),
    (0.72, 0.969, 0.718, 0.051), (0.86, 0.925, 0.471, 0.031), (1.00, 0.831, 0.035, 0.043),
]
var locs = ramp.map { $0.0 }
let comps = ramp.flatMap { [$0.1, $0.2, $0.3, CGFloat(1)] }
if let g = CGGradient(colorSpace: cs, colorComponents: comps, locations: &locs, count: ramp.count) {
    ctx.saveGState()
    ctx.clip(to: CGRect(x: 0, y: CGFloat(H) - 6, width: CGFloat(W), height: 6))
    ctx.drawLinearGradient(g, start: CGPoint(x: 0, y: 0), end: CGPoint(x: W, y: 0), options: [])
    ctx.restoreGState()
}

func draw(_ text: String, font: String, size: CGFloat, x: CGFloat, y: CGFloat,
          r: CGFloat, g: CGFloat, b: CGFloat, tracking: CGFloat = 0) {
    let f = CTFontCreateWithName(font as CFString, size, nil)
    // CoreText keys rather than NSAttributedString.Key: this builds against
    // CoreGraphics and CoreText alone, with no AppKit.
    let attrs: [CFString: Any] = [
        kCTFontAttributeName: f,
        kCTForegroundColorAttributeName: CGColor(red: r, green: g, blue: b, alpha: 1),
        kCTKernAttributeName: tracking,
    ]
    let attributed = CFAttributedStringCreate(nil, text as CFString, attrs as CFDictionary)!
    let line = CTLineCreateWithAttributedString(attributed)
    ctx.textPosition = CGPoint(x: x, y: y)
    CTLineDraw(line, ctx)
}

draw("Fictional Rookie Cards", font: "Georgia", size: 62, x: 64, y: CGFloat(H) - 110,
     r: 1, g: 1, b: 1)
draw("THE FIRST CARD FOR EVERY CHARACTER", font: "Menlo", size: 21,
     x: 66, y: CGFloat(H) - 152, r: 0.969, g: 0.718, b: 0.051, tracking: 3)

// A row of cards along the bottom, letterboxed into equal cells.
let cardH: CGFloat = 330, pad: CGFloat = 64, bottom: CGFloat = 40
let cellW = (CGFloat(W) - pad * 2 - CGFloat(max(inputs.count - 1, 0)) * 18) / CGFloat(inputs.count)
for (i, p) in inputs.enumerated() {
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
          let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { continue }
    let scale = min(cellW / CGFloat(cg.width), cardH / CGFloat(cg.height))
    let w = CGFloat(cg.width) * scale, h = CGFloat(cg.height) * scale
    let x = pad + CGFloat(i) * (cellW + 18) + (cellW - w) / 2
    ctx.draw(cg, in: CGRect(x: x, y: bottom, width: w, height: h))
}

guard let img = ctx.makeImage(),
      let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: outPath) as CFURL,
                                                 UTType.jpeg.identifier as CFString, 1, nil)
else { exit(1) }
CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: 0.88] as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print("wrote \(outPath)")
