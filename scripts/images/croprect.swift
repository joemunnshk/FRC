// Crops an explicit rectangle, given as fractions of the image.
//
// sips has --cropOffset, but on this machine it is silently ignored and the
// crop is taken from the centre instead — which is how a "top-left quadrant"
// crop quietly became a centre crop earlier today. CoreGraphics does what it
// is told.
//
//   croprect <in> <out> <x> <y> <w> <h>      all fractions, 0..1, origin top-left
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
guard a.count == 7,
      let fx = Double(a[3]), let fy = Double(a[4]),
      let fw = Double(a[5]), let fh = Double(a[6]) else {
    FileHandle.standardError.write("usage: croprect <in> <out> <x> <y> <w> <h>  (fractions)\n".data(using: .utf8)!)
    exit(2)
}
guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1]) as CFURL, nil),
      let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { exit(1) }

let W = Double(cg.width), H = Double(cg.height)
// CGImage.cropping uses a top-left origin, matching how the fractions read.
let rect = CGRect(x: (fx * W).rounded(), y: (fy * H).rounded(),
                  width: (fw * W).rounded(), height: (fh * H).rounded())
    .intersection(CGRect(x: 0, y: 0, width: W, height: H))
guard !rect.isNull, rect.width > 8, rect.height > 8, let out = cg.cropping(to: rect) else {
    FileHandle.standardError.write("rect outside the image\n".data(using: .utf8)!)
    exit(3)
}
guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[2]) as CFURL,
                                                 UTType.jpeg.identifier as CFString, 1, nil) else { exit(1) }
CGImageDestinationAddImage(dest, out, [kCGImageDestinationLossyCompressionQuality: 0.95] as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print("cropped \(Int(W))x\(Int(H)) -> \(Int(rect.width))x\(Int(rect.height))")
