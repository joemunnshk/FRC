// One card's link preview, 1200x630: the card on the left; the name, year,
// price and one surprising line on the right. Reads one tab-separated row per
// image on stdin: out, photo, name, year, price, hook. Run through
// apps/web/scripts/sharecards.py, which builds the rows.
import Foundation
import CoreGraphics
import ImageIO
import CoreText
import UniformTypeIdentifiers

let W: CGFloat = 1200, H: CGFloat = 630
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) -> CGColor { CGColor(colorSpace: cs, components: [r, g, b, 1])! }

// The brand ramp, same stops as --brand-ramp in index.css.
let ramp: [(CGFloat, CGColor)] = [
    (0.00, rgb(0.051, 0.341, 0.984)), (0.12, rgb(0.043, 0.510, 0.976)), (0.24, rgb(0.286, 0.733, 0.957)),
    (0.38, rgb(0.953, 0.961, 0.910)), (0.48, rgb(0.992, 0.961, 0.839)), (0.62, rgb(0.953, 0.765, 0.035)),
    (0.72, rgb(0.969, 0.718, 0.051)), (0.86, rgb(0.925, 0.471, 0.031)), (1.00, rgb(0.831, 0.035, 0.043)),
]
let gradient = CGGradient(colorsSpace: cs, colors: ramp.map { $0.1 } as CFArray, locations: ramp.map { $0.0 })!

func text(_ s: String, _ font: String, _ size: CGFloat, _ color: CGColor, leading: CGFloat = 1.2) -> CFAttributedString {
    var lh = size * leading
    let style = withUnsafeBytes(of: &lh) { p in
        CTParagraphStyleCreate([
            CTParagraphStyleSetting(spec: .minimumLineHeight, valueSize: MemoryLayout<CGFloat>.size, value: p.baseAddress!),
            CTParagraphStyleSetting(spec: .maximumLineHeight, valueSize: MemoryLayout<CGFloat>.size, value: p.baseAddress!),
        ], 2)
    }
    return CFAttributedStringCreate(nil, s as CFString, [
        kCTFontAttributeName: CTFontCreateWithName(font as CFString, size, nil),
        kCTForegroundColorAttributeName: color,
        kCTParagraphStyleAttributeName: style,
    ] as CFDictionary)!
}
func height(_ a: CFAttributedString, _ w: CGFloat) -> CGFloat {
    let f = CTFramesetterCreateWithAttributedString(a)
    return ceil(CTFramesetterSuggestFrameSizeWithConstraints(f, CFRange(), nil, CGSize(width: w, height: 2000), nil).height)
}

var n = 0
while let row = readLine() {
    let f = row.components(separatedBy: "\t")
    guard f.count == 6 else { continue }
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: f[1]) as CFURL, nil),
          let card = CGImageSourceCreateImageAtIndex(src, 0, nil),
          let ctx = CGContext(data: nil, width: Int(W), height: Int(H), bitsPerComponent: 8, bytesPerRow: 0,
                              space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
    else { FileHandle.standardError.write("cannot read \(f[1])\n".data(using: .utf8)!); exit(1) }
    ctx.interpolationQuality = .high
    // --bg-surface, the colour card photos are padded with.
    ctx.setFillColor(rgb(0x16 / 255, 0x16 / 255, 0x1a / 255))
    ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
    ctx.saveGState()
    ctx.clip(to: CGRect(x: 0, y: H - 8, width: W, height: 8))
    ctx.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: W, y: 0), options: [])
    ctx.restoreGState()

    let boxW: CGFloat = 396, boxH: CGFloat = 554
    let s = min(boxW / CGFloat(card.width), boxH / CGFloat(card.height))
    let cw = CGFloat(card.width) * s, ch = CGFloat(card.height) * s
    ctx.draw(card, in: CGRect(x: 48 + (boxW - cw) / 2, y: (H - 8 - ch) / 2, width: cw, height: ch))

    let x: CGFloat = 500, w: CGFloat = W - x - 60
    let white = rgb(1, 1, 1), soft = rgb(0.78, 0.78, 0.81), gold = rgb(0.969, 0.718, 0.051)
    // The name shrinks until it fits in two lines.
    var size: CGFloat = 72
    var name = text(f[2], "Georgia", size, white, leading: 1.08)
    while size > 40 && height(name, w) > size * 1.08 * 2 + 4 { size -= 4; name = text(f[2], "Georgia", size, white, leading: 1.08) }
    let facts = text(f[4].isEmpty ? "First card: \(f[3])" : "First card: \(f[3])  ·  \(f[4])", "HelveticaNeue-Medium", 28, gold)
    let hook = text(f[5], "HelveticaNeue", 40, white, leading: 1.25)
    let blocks: [(CFAttributedString, CGFloat)] = [(name, 18), (facts, 30), (hook, 0)]
    let total = blocks.reduce(0) { $0 + height($1.0, w) + $1.1 }
    var y = (H - 8 + 50 + total) / 2
    for (a, gap) in blocks {
        let h = height(a, w)
        let path = CGPath(rect: CGRect(x: x, y: y - h, width: w, height: h + 2), transform: nil)
        CTFrameDraw(CTFramesetterCreateFrame(CTFramesetterCreateWithAttributedString(a), CFRange(), path, nil), ctx)
        y -= h + gap
    }
    ctx.textPosition = CGPoint(x: x, y: 44)
    CTLineDraw(CTLineCreateWithAttributedString(text("fictionalrookiecards.com", "HelveticaNeue-Medium", 24, soft)), ctx)

    guard let img = ctx.makeImage(),
          let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: f[0]) as CFURL, UTType.jpeg.identifier as CFString, 1, nil)
    else { exit(1) }
    CGImageDestinationAddImage(d, img, [kCGImageDestinationLossyCompressionQuality: 0.86] as CFDictionary)
    guard CGImageDestinationFinalize(d) else { exit(1) }
    n += 1
}
print("drew \(n) share images")
