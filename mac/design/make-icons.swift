// Makes the app icon and the menu-bar glyph.
//   swift design/make-icons.swift [preview-dir]     (run from mac/; writes AppIcon.icns and Resources/)
//
// AppIcon.icns: design/icon-source.webp (transparent background), trimmed and centred on the macOS
// 1024 grid.
// Resources/MenuIcon*Template*.png: the same picture drawn as a line glyph (the app window with its
// three dots and app grid, the foil wrapper folded across its lower half), black + alpha so macOS
// tints it for light and dark menu bars. "MenuIconBusy" is the wrapper pulled down further: shown
// for a moment while a screenshot is taken.
import AppKit

let space = CGColorSpaceCreateDeviceRGB()
let info = CGImageAlphaInfo.premultipliedLast.rawValue
func canvas(_ size: Int) -> CGContext {
    CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: size * 4, space: space, bitmapInfo: info)!
}
func writePNG(_ img: CGImage, _ path: String) {
    try! NSBitmapImageRep(cgImage: img).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: path))
}
let preview = CommandLine.arguments.dropFirst().first

// MARK: app icon

let src = NSImage(contentsOfFile: "design/icon-source.webp")!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
do {
    let w = src.width, h = src.height
    let ctx = canvas(max(w, h))
    ctx.draw(src, in: CGRect(x: 0, y: 0, width: w, height: h))
    let px = ctx.data!.bindMemory(to: UInt8.self, capacity: w * h * 4)
    var minX = w, minY = h, maxX = 0, maxY = 0
    for y in 0..<h { for x in 0..<w where px[(y * w + x) * 4 + 3] > 24 {
        minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
    } }
    let crop = ctx.makeImage()!.cropping(to: CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1))!
    let set = "dist/AppIcon.iconset"
    try? FileManager.default.removeItem(atPath: set)
    try! FileManager.default.createDirectory(atPath: set, withIntermediateDirectories: true)
    for base in [16, 32, 128, 256, 512] { for scale in [1, 2] {
        let size = base * scale
        let out = canvas(size)
        out.interpolationQuality = .high
        // Content about 86% of the canvas, like Apple's icons with their shadow room.
        let box = CGFloat(size) * 0.86
        let k = box / CGFloat(max(crop.width, crop.height))
        let cw = CGFloat(crop.width) * k, ch = CGFloat(crop.height) * k
        out.draw(crop, in: CGRect(x: (CGFloat(size) - cw) / 2, y: (CGFloat(size) - ch) / 2, width: cw, height: ch))
        writePNG(out.makeImage()!, "\(set)/icon_\(base)x\(base)\(scale == 2 ? "@2x" : "").png")
    } }
    let p = Process()
    p.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
    p.arguments = ["-c", "icns", set, "-o", "AppIcon.icns"]
    try! p.run(); p.waitUntilExit()
    try? FileManager.default.removeItem(atPath: set)
    print("AppIcon.icns", p.terminationStatus == 0 ? "ok" : "FAILED")
}

// MARK: menu-bar glyph

/// Draws the glyph in an 18 × 18 point box (y up), scaled to `size` pixels.
/// `pulled`: 0 = wrapper as in the icon, 1 = pulled down to show the whole grid.
func glyph(size: Int, pulled: CGFloat) -> CGImage {
    let c = canvas(size)
    let s = CGFloat(size) / 18
    c.scaleBy(x: s, y: s)
    c.setFillColor(.black)
    c.setStrokeColor(.black)

    // The app window: an outline, wider than tall like the icon's body.
    let body = CGRect(x: 1.6, y: 2.2, width: 14.8, height: 13.6)
    let lw: CGFloat = 1.4
    let outline = CGPath(roundedRect: body.insetBy(dx: lw / 2, dy: lw / 2), cornerWidth: 3.6, cornerHeight: 3.6, transform: nil)
    c.addPath(outline); c.setLineWidth(lw); c.strokePath()

    // Three dots, top left.
    for i in 0..<3 {
        c.fillEllipse(in: CGRect(x: 3.9 + CGFloat(i) * 2.2, y: 12.1, width: 1.5, height: 1.5))
    }
    // The 2 × 2 app grid, right of centre; its lower row goes behind the wrapper.
    let cell: CGFloat = 2.7, gap: CGFloat = 0.8
    let gx: CGFloat = 7.9, gy: CGFloat = 4.9
    for (i, j) in [(0, 0), (1, 0), (0, 1), (1, 1)] {
        let r = CGRect(x: gx + CGFloat(i) * (cell + gap), y: gy + CGFloat(j) * (cell + gap), width: cell, height: cell)
        c.addPath(CGPath(roundedRect: r, cornerWidth: 0.8, cornerHeight: 0.8, transform: nil)); c.fillPath()
    }

    // The foil wrapper: rises from the left side, sags left of centre, climbs crinkled to the
    // right, and covers everything below that edge, a little proud of the body.
    let drop = pulled * 2.8
    let edge: [CGPoint] = [
        CGPoint(x: 0.6, y: 8.2), CGPoint(x: 2.4, y: 7.2), CGPoint(x: 4.4, y: 5.5), CGPoint(x: 6.4, y: 5.9),
        CGPoint(x: 8.6, y: 5.3), CGPoint(x: 11.0, y: 7.0), CGPoint(x: 13.4, y: 8.3), CGPoint(x: 15.4, y: 10.2),
        CGPoint(x: 17.4, y: 11.4),
    ].map { CGPoint(x: $0.x, y: $0.y - drop * (0.3 + 0.7 * $0.x / 18)) }
    let wrapper = CGMutablePath()
    wrapper.move(to: edge[0])
    for p in edge.dropFirst() { wrapper.addLine(to: p) }
    wrapper.addLine(to: CGPoint(x: 17.4, y: 4.2))
    wrapper.addQuadCurve(to: CGPoint(x: 13.0, y: 1.0), control: CGPoint(x: 17.4, y: 1.0))
    wrapper.addLine(to: CGPoint(x: 5.0, y: 1.0))
    wrapper.addQuadCurve(to: CGPoint(x: 0.6, y: 4.2), control: CGPoint(x: 0.6, y: 1.0))
    wrapper.closeSubpath()

    // A clear gap along the wrapper's edge, so it reads as a layer in front of the window.
    c.setBlendMode(.clear)
    c.addPath(wrapper); c.setLineWidth(2.0); c.setLineJoin(.round); c.strokePath()
    c.addPath(wrapper); c.fillPath()
    c.setBlendMode(.normal)
    c.addPath(wrapper); c.fillPath()
    return c.makeImage()!
}

for (name, pulled) in [("MenuIconTemplate", 0.0), ("MenuIconBusyTemplate", 1.0)] {
    writePNG(glyph(size: 18, pulled: pulled), "Resources/\(name).png")
    writePNG(glyph(size: 36, pulled: pulled), "Resources/\(name)@2x.png")
    if let preview { writePNG(glyph(size: 288, pulled: pulled), "\(preview)/\(name)-big.png") }
}
print("menu glyphs ok")
