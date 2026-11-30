// Cuts a round headshot of the character out of a card photograph.
//
// The problem this solves: a card is a picture of a character, but at tile
// size it is mostly border, set name, slab label and background. Beside a
// name in a list, 48 pixels of the character's face says what the card is of;
// 48 pixels of the whole card says nothing.
//
// Three detectors, tried in order, because the collection is not photographs
// of people. It is drawings, menko, a sticker of a cartoon dog, a Digimon.
//
//   1. Human faces (Vision). Works on Spock, Han Solo, Sean Connery.
//   2. Animal faces (Vision). Works on a surprising number of these.
//   3. Attention saliency (Vision). What a person's eye goes to first. This
//      is the one that carries the cartoons, and the reason the tool is Swift
//      rather than a crop expressed as fractions.
//
// Where all three refuse, it writes nothing and exits 3. A wrong headshot is
// worse than none: a crop of Pikachu's foot beside the word Pikachu is a
// mistake a reader notices immediately, where an absent one is just an
// absence. The site falls back to the monogram it already draws.
//
//   headshot <in.jpg> <out.png> [size]
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
import Vision
import CoreVideo

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("usage: headshot <in.jpg> <out.png> [size]\n".data(using: .utf8)!)
    exit(2)
}
let inPath = args[1], outPath = args[2]
let size = args.count > 3 ? (Int(args[3]) ?? 160) : 160
/// "whole": the input is already the face, cut by hand. Detecting again
/// inside it found a feature of the face and zoomed in a second time, which
/// turned Mario into an unreadable blob of red and yellow.
let whole = args.count > 4 && args[4] == "whole"
/// "art": the input is a picture of the character, not a card. A face or an
/// animal face is used if one is found; otherwise the square from the top of
/// the picture, which on character art is where the head is. The card mode's
/// saliency step skips the top of the frame to avoid grading labels, and on a
/// full-length drawing that is exactly where the head is.
let art = args.count > 4 && args[4] == "art"

guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: inPath) as CFURL, nil),
      let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { exit(1) }

let W = CGFloat(cg.width), H = CGFloat(cg.height)
let handler = VNImageRequestHandler(cgImage: cg, options: [:])

/// Vision reports normalised rects with the origin at the bottom left.
/// Everything below works in pixels with the origin at the top left, which is
/// what CGContext draws in.
func pixels(_ r: CGRect) -> CGRect {
    CGRect(x: r.minX * W, y: (1 - r.maxY) * H, width: r.width * W, height: r.height * H)
}

var found: CGRect?
var how = "none"

if whole {
    found = CGRect(x: 0, y: 0, width: W, height: H)
    how = "manual"
}

// 1. A human face.
let faces = VNDetectFaceRectanglesRequest()
if found == nil {
try? handler.perform([faces])
if let best = (faces.results ?? []).max(by: { $0.boundingBox.area < $1.boundingBox.area }) {
    found = pixels(best.boundingBox)
    how = "face"
}
}

// 2. An animal's.
if found == nil {
    let animals = VNRecognizeAnimalsRequest()
    try? handler.perform([animals])
    if let best = (animals.results ?? []).max(by: { $0.boundingBox.area < $1.boundingBox.area }) {
        found = pixels(best.boundingBox)
        how = "animal"
    }
}

// 3a. Character art with no face found: the square at the top.
if found == nil && art {
    let side = min(W, H)
    found = CGRect(x: (W - side) / 2, y: 0, width: side, height: side)
    how = "top"
}

// 3. Whatever the eye goes to.
//
//    Not the observation's bounding box: on a card photograph that box is
//    reliably "the card", which is the one answer this tool exists to avoid.
//    The heat map underneath it is the useful part. Take the brightest
//    region's weighted centre and crop a square around that, which on a
//    drawing lands on the face because that is where a person looks.
if found == nil {
    let salient = VNGenerateAttentionBasedSaliencyImageRequest()
    try? handler.perform([salient])
    if let obs = salient.results?.first as? VNSaliencyImageObservation,
       let peak = hotspot(obs.pixelBuffer) {
        let side = min(W, H) * 0.46
        found = CGRect(x: peak.x * W - side / 2, y: peak.y * H - side / 2, width: side, height: side)
        how = "saliency"
    }
}

guard var box = found else {
    FileHandle.standardError.write("no subject: \(inPath)\n".data(using: .utf8)!)
    exit(3)
}

// A face box is the face alone, which crops the top of the head off and reads
// as a mugshot. Saliency usually returns the whole figure, which at 48px is a
// smudge. Both are pulled towards the same thing: a square centred on the
// subject, generous around a face and tight around a figure.
let grow: CGFloat = (how == "saliency" || how == "manual" || how == "top") ? 0 : 0.55
let centre = CGPoint(x: box.midX, y: box.midY)
var side = max(box.width, box.height) * (1 + grow)

// A face sits in the upper part of a figure, so when the box is the whole
// character the square is lifted towards the head rather than the middle.
let lift: CGFloat = 0
var cx = centre.x
var cy = centre.y - lift

// The card photograph is padded onto a 5:7 canvas, so a square that runs off
// the art picks up flat background. Keep it inside the frame.
side = min(side, min(W, H))
cx = min(max(cx, side / 2), W - side / 2)
cy = min(max(cy, side / 2), H - side / 2)
box = CGRect(x: cx - side / 2, y: cy - side / 2, width: side, height: side)

guard let cropped = cg.cropping(to: box) else { exit(1) }

// One last check on the pixels themselves. A crop with almost no colour in it
// is a grading label, a white border or one of the bars a landscape card is
// centred between, whatever the detector believed. The collection is drawings
// and printed card stock; a real headshot has colour in it. Black and white
// cards are the exception, so the test is deliberately weak: it rejects only
// the nearly colourless.
if how == "saliency", colourfulness(cropped) < 0.055 {
    FileHandle.standardError.write("crop has no colour in it: \(inPath)\n".data(using: .utf8)!)
    exit(3)
}

// Drawn round here rather than in CSS, so the file itself is the headshot and
// a transparent corner never shows a slab's black backdrop.
guard let cs = CGColorSpace(name: CGColorSpace.sRGB),
      let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8,
                          bytesPerRow: 0, space: cs,
                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { exit(1) }
let square = CGRect(x: 0, y: 0, width: CGFloat(size), height: CGFloat(size))
ctx.addEllipse(in: square)
ctx.clip()
ctx.interpolationQuality = .high
ctx.draw(cropped, in: square)

guard let out = ctx.makeImage(),
      let dest = CGImageDestinationCreateWithURL(
        URL(fileURLWithPath: outPath) as CFURL, UTType.png.identifier as CFString, 1, nil)
else { exit(1) }
CGImageDestinationAddImage(dest, out, nil)
guard CGImageDestinationFinalize(dest) else { exit(1) }

print("\(how)\t\(Int(side))")

extension CGRect {
    var area: CGFloat { width * height }
}

/// Mean saturation, sampled. Cheap, and all this needs to know is whether a
/// crop is a printed picture or a white label.
func colourfulness(_ image: CGImage) -> Double {
    let n = 48
    guard let cs = CGColorSpace(name: CGColorSpace.sRGB),
          let ctx = CGContext(data: nil, width: n, height: n, bitsPerComponent: 8,
                              bytesPerRow: n * 4, space: cs,
                              bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue),
          let data = ctx.data
    else { return 1 }
    ctx.draw(image, in: CGRect(x: 0, y: 0, width: n, height: n))
    let p = data.assumingMemoryBound(to: UInt8.self)
    var total = 0.0
    for i in stride(from: 0, to: n * n * 4, by: 4) {
        let r = Double(p[i]), g = Double(p[i + 1]), b = Double(p[i + 2])
        let hi = max(r, g, b), lo = min(r, g, b)
        total += hi == 0 ? 0 : (hi - lo) / hi
    }
    return total / Double(n * n)
}

/// The weighted centre of the brightest part of a saliency map, in normalised
/// coordinates with the origin at the top left.
///
/// A plain argmax lands on one pixel of a 68x68 map, which jitters between
/// two cards of the same character. Weighting everything above three quarters
/// of the peak gives the middle of the bright region instead, which is
/// stable and is usually a face.
func hotspot(_ buffer: CVPixelBuffer) -> CGPoint? {
    CVPixelBufferLockBaseAddress(buffer, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
    guard let base = CVPixelBufferGetBaseAddress(buffer) else { return nil }
    let w = CVPixelBufferGetWidth(buffer)
    let h = CVPixelBufferGetHeight(buffer)
    let stride = CVPixelBufferGetBytesPerRow(buffer)
    let p = base.assumingMemoryBound(to: UInt8.self)

    func at(_ x: Int, _ y: Int) -> Float {
        (p + y * stride).withMemoryRebound(to: Float.self, capacity: w) { $0[x] }
    }

    var peak: Float = 0
    for y in 0..<h {
        for x in 0..<w {
            if Double(y) / Double(h) < 0.17 { continue }
            peak = max(peak, at(x, y))
        }
    }
    guard peak > 0 else { return nil }

    let floorValue = peak * 0.75
    var sx: Double = 0, sy: Double = 0, total: Double = 0
    for y in 0..<h {
        for x in 0..<w {
            // Skip the top of the frame. On a slabbed card that is the
            // grading label, and a white panel of black text is the most
            // salient thing in the picture by a distance: the Donkey Kong
            // menko came back as a crop of CGC's barcode.
            if Double(y) / Double(h) < 0.17 { continue }
            let v = at(x, y)
            guard v >= floorValue else { continue }
            let weight = Double(v)
            sx += Double(x) * weight
            sy += Double(y) * weight
            total += weight
        }
    }
    guard total > 0 else { return nil }
    // The map's origin is top left, the same as the drawing context's.
    return CGPoint(x: (sx / total + 0.5) / Double(w), y: (sy / total + 0.5) / Double(h))
}
