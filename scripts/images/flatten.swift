// flatten in.jpg out.jpg                     find the card in the photo, square it up, crop to it
// flatten in.jpg out.jpg x1 y1 x2 y2 x3 y3 x4 y4   same, with the corners given in pixels from the
//                                            top left: top-left, top-right, bottom-right, bottom-left
// Build: swiftc -O flatten.swift -o flatten
import Foundation
import CoreImage
import Vision

let a = CommandLine.arguments
guard a.count == 3 || a.count == 11, let img = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true]) else {
  print("usage: flatten in out [8 corner values]"); exit(1)
}
let w = img.extent.width, h = img.extent.height
var q: [CGPoint]
if a.count == 11 {
  let v = a[3...].map { CGFloat(Double($0)!) }
  q = stride(from: 0, to: 8, by: 2).map { CGPoint(x: v[$0], y: h - v[$0 + 1]) }
} else {
  let r = VNDetectRectanglesRequest()
  r.minimumAspectRatio = 0.4; r.maximumAspectRatio = 0.95; r.minimumSize = 0.25
  r.quadratureTolerance = 20; r.maximumObservations = 8; r.minimumConfidence = 0.3
  try VNImageRequestHandler(ciImage: img).perform([r])
  func area(_ o: VNRectangleObservation) -> CGFloat {
    let p = [o.topLeft, o.topRight, o.bottomRight, o.bottomLeft]
    return abs((0..<4).reduce(0) { $0 + p[$1].x * p[($1 + 1) % 4].y - p[($1 + 1) % 4].x * p[$1].y }) / 2
  }
  guard let o = (r.results ?? []).max(by: { area($0) < area($1) }) else { print("NONE \(a[1])"); exit(2) }
  q = [o.topLeft, o.topRight, o.bottomRight, o.bottomLeft].map { CGPoint(x: $0.x * w, y: $0.y * h) }
}
let f = CIFilter(name: "CIPerspectiveCorrection")!
f.setValue(img, forKey: kCIInputImageKey)
for (k, p) in zip(["inputTopLeft", "inputTopRight", "inputBottomRight", "inputBottomLeft"], q) { f.setValue(CIVector(cgPoint: p), forKey: k) }
let out = f.outputImage!
try CIContext().writeJPEGRepresentation(of: out, to: URL(fileURLWithPath: a[2]), colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!, options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.93])
print("\(a[2].split(separator: "/").last!) \(Int(out.extent.width))x\(Int(out.extent.height)) ratio \(String(format: "%.2f", out.extent.width / out.extent.height))")
