import UIKit

/// 盤子、盤子左邊的餓圖示、草莓（網頁 CAREFX.draw、foodBerry）。蓋在身體和碗上面。
/// 整層用世界座標畫，鏡頭的平移縮放放在最外面那層的 transform 上。呼叫的人（SlimeView.redraw）已經關掉隱含動畫。
final class CareArt {
    let layer = CALayer()
    private let plateShadow = CAShapeLayer(), plate = CAShapeLayer(), plateInner = CAShapeLayer()
    private let icon = CALayer(), iconDisc = CAShapeLayer(), iconBowl = CAShapeLayer()
    private let contact = CAShapeLayer()
    private let berry = CALayer()
    private let hearts = [CAShapeLayer(), CAShapeLayer(), CAShapeLayer()]   // 熟度第四段撒嬌
    private var builtR = -1.0

    private static func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor { UIColor(hex: hex, alpha: a).cgColor }
    private static let shade = UIColor(red: 120 / 255, green: 70 / 255, blue: 40 / 255, alpha: 1)

    init() {
        layer.anchorPoint = .zero
        layer.position = .zero
        layer.zPosition = 4.5
        layer.isHidden = true
        plateShadow.fillColor = Self.shade.withAlphaComponent(0.16).cgColor
        plate.fillColor = Self.rgb(0xFBF6EE); plate.strokeColor = Self.rgb(0xD8C7B0); plate.lineWidth = 1.5
        plateInner.fillColor = Self.rgb(0xEFE5D6)
        iconDisc.path = CGPath(ellipseIn: CGRect(x: -12, y: -12, width: 24, height: 24), transform: nil)
        iconDisc.lineWidth = 1.5
        let bowl = CGMutablePath()
        bowl.addArc(center: CGPoint(x: 0, y: -0.5), radius: 6.2, startAngle: 0, endAngle: .pi, clockwise: false)   // y 往下：0 到 π 是下半圓
        bowl.closeSubpath()
        bowl.addRect(CGRect(x: -2.6, y: 5, width: 5.2, height: 1.6))
        iconBowl.path = bowl
        icon.addSublayer(iconDisc); icon.addSublayer(iconBowl)
        contact.fillColor = Self.shade.withAlphaComponent(0.2).cgColor
        contact.path = CGPath(ellipseIn: CGRect(x: -CareLayer.rad * 0.9, y: -CareLayer.rad * 0.22, width: CareLayer.rad * 1.8, height: CareLayer.rad * 0.44), transform: nil)
        berry.contents = Self.berryImage()
        berry.bounds = CGRect(x: 0, y: 0, width: CareLayer.rad * 3, height: CareLayer.rad * 3)
        for l in [plateShadow, plate, plateInner, icon, contact, berry] as [CALayer] { layer.addSublayer(l) }
        for h in hearts {
            h.fillColor = Self.rgb(0xFF6F91); h.strokeColor = Self.rgb(0xFFFFFF); h.lineWidth = 2; h.lineJoin = .round; h.isHidden = true
            layer.addSublayer(h)
        }
    }

    /// 草莓畫一次，半徑 CareLayer.rad，四周留半個半徑給葉子
    private static func berryImage() -> CGImage? {
        let r = CGFloat(CareLayer.rad)
        let fmt = UIGraphicsImageRendererFormat()
        fmt.scale = 3
        let img = UIGraphicsImageRenderer(size: CGSize(width: r * 3, height: r * 3), format: fmt).image { ctx in
            let g = ctx.cgContext
            g.translateBy(x: r * 1.5, y: r * 1.5)
            let body = CGMutablePath()
            body.move(to: CGPoint(x: 0, y: r))
            body.addCurve(to: CGPoint(x: 0, y: -r * 0.72), control1: CGPoint(x: -r * 1.25, y: r * 0.35), control2: CGPoint(x: -r * 1.05, y: -r * 0.95))
            body.addCurve(to: CGPoint(x: 0, y: r), control1: CGPoint(x: r * 1.05, y: -r * 0.95), control2: CGPoint(x: r * 1.25, y: r * 0.35))
            body.closeSubpath()
            g.saveGState()
            g.addPath(body); g.clip()
            if let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [Self.rgb(0xFF9A8A), Self.rgb(0xEE5B55), Self.rgb(0xC93F45)] as CFArray, locations: [0, 0.55, 1]) {
                g.drawRadialGradient(grad, startCenter: CGPoint(x: -r * 0.3, y: -r * 0.35), startRadius: r * 0.1,
                                     endCenter: .zero, endRadius: r * 1.05, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
            }
            g.restoreGState()
            // 亮點
            g.saveGState()
            g.translateBy(x: -r * 0.36, y: -r * 0.22); g.rotate(by: -0.6)
            g.setFillColor(UIColor(white: 1, alpha: 0.75).cgColor)
            g.fillEllipse(in: CGRect(x: -r * 0.2, y: -r * 0.12, width: r * 0.4, height: r * 0.24))
            g.restoreGState()
            // 籽
            g.setFillColor(Self.rgb(0xFFE9B8))
            let seeds: [(CGFloat, CGFloat)] = [(0.28, 0.05), (-0.05, 0.38), (0.38, 0.42), (-0.42, 0.22)]
            for (x, y) in seeds { g.fillEllipse(in: CGRect(x: x * r - r * 0.06, y: y * r - r * 0.09, width: r * 0.12, height: r * 0.18)) }
            // 葉子
            let leaf = CGMutablePath()
            leaf.addLines(between: [CGPoint(x: 0, y: -r * 0.62), CGPoint(x: -r * 0.55, y: -r * 0.98), CGPoint(x: -r * 0.12, y: -r * 0.84),
                                    CGPoint(x: 0, y: -r * 1.2), CGPoint(x: r * 0.12, y: -r * 0.84), CGPoint(x: r * 0.55, y: -r * 0.98)])
            leaf.closeSubpath()
            g.setFillColor(Self.rgb(0x6FA85A))
            g.addPath(leaf); g.fillPath()
        }
        return img.cgImage
    }

    private func placeBerry(_ x: Double, _ y: Double, scale: Double, alpha: Double, rot: Double) {
        berry.isHidden = false
        berry.position = CGPoint(x: x, y: y)
        berry.setAffineTransform(CGAffineTransform(rotationAngle: rot).scaledBy(x: scale, y: scale))
        berry.opacity = Float(alpha)
    }

    /// 頭上三顆小愛心（網頁 famDraw），2.2 秒
    private func drawHearts(_ rig: SlimeRig, _ care: CareLayer) {
        let u = rig.careNow - care.heartT
        var top = 1e9
        for p in rig.boundaryPoints() { top = min(top, p.y) }
        let R = rig.R, x = rig.careCentre?.x
        let spec: [(d: Double, dx: Double, r: Double)] = [(0, -0.24, 11), (0.3, 0.3, 8), (0.65, 0.04, 9.5)]
        for (h, s) in zip(hearts, spec) {
            let q = (u - s.d) / 1.5
            guard u >= 0, u < 2.2, q > 0, q < 1, let x else { h.isHidden = true; continue }
            let hx: Double = x + s.dx * R + sin(q * 6) * 4, hy: Double = top - 12 - q * R * 0.6, r: Double = s.r * min(1, q * 5)
            let path = CGMutablePath()
            path.move(to: CGPoint(x: hx, y: hy + r))
            path.addCurve(to: CGPoint(x: hx, y: hy - r * 0.4), control1: CGPoint(x: hx - r * 1.6, y: hy - r * 0.1), control2: CGPoint(x: hx - r * 0.9, y: hy - r * 1.25))
            path.addCurve(to: CGPoint(x: hx, y: hy + r), control1: CGPoint(x: hx + r * 0.9, y: hy - r * 1.25), control2: CGPoint(x: hx + r * 1.6, y: hy - r * 0.1))
            h.isHidden = false
            h.path = path
            h.opacity = Float(min(1, (1 - q) * 2.5))
        }
    }

    func update(_ rig: SlimeRig) {
        guard let care = rig.care, care.isLive(rig), let g = rig.sillG else { layer.isHidden = true; return }
        layer.isHidden = false
        let z = rig.camZ, v = rig.viewV
        layer.setAffineTransform(CGAffineTransform(a: z, b: 0, c: 0, d: z, tx: v.x - z * rig.camX, ty: v.y - z * rig.camY))
        let p = care.tray(rig, g), R = rig.R, rad = CareLayer.rad
        // 盤子
        if R != builtR {
            builtR = R
            func oval(_ dy: Double, _ rx: Double, _ ry: Double) -> CGPath { CGPath(ellipseIn: CGRect(x: -rx, y: dy - ry, width: rx * 2, height: ry * 2), transform: nil) }
            plateShadow.path = oval(7, R * 0.4, R * 0.075)
            plate.path = oval(0, R * 0.38, R * 0.085)
            plateInner.path = oval(1, R * 0.25, R * 0.048)
        }
        for l in [plateShadow, plate, plateInner] { l.position = CGPoint(x: p.x, y: p.y) }
        // 餓圖示：盤子左邊一個小圓牌，裡面一個空碗。餓了亮起來、慢慢一脹一縮；不餓只剩淡淡的框
        let on = care.icon, k: Double = on ? 1 + 0.07 * sin(care.now * 3.2) : 1
        icon.position = CGPoint(x: p.x - R * 0.62, y: p.y - 2)
        icon.setAffineTransform(CGAffineTransform(scaleX: k, y: k))
        icon.opacity = on ? 1 : 0.28
        iconDisc.fillColor = on ? Self.rgb(0xE2764F) : UIColor(white: 1, alpha: 0.6).cgColor
        iconDisc.strokeColor = on ? Self.rgb(0xB9552F) : Self.rgb(0xB9A58D)
        iconBowl.fillColor = on ? Self.rgb(0xFFFFFF) : Self.rgb(0xB9A58D)
        drawHearts(rig, care)
        // 食物
        let it = care.food, u = care.now - it.t0
        contact.isHidden = true
        switch it.st {
        case .tray:
            placeBerry(p.x, p.y - rad, scale: 1, alpha: min(1, max(0, u / 0.25)), rot: 0)
        case .eat:
            let e = max(0, min(1, u / 0.35))
            placeBerry(it.x, it.y, scale: 1 - 0.75 * e, alpha: 1 - 0.5 * e, rot: it.rot)
        case .gone:
            berry.isHidden = true
        case .held, .fall, .rest, .sniff, .flick, .back:
            if it.st == .rest || it.st == .sniff {
                contact.isHidden = false
                contact.position = CGPoint(x: it.x, y: g.fl + 1)
            }
            placeBerry(it.x, it.y, scale: it.st == .held ? 1.12 : 1, alpha: 1, rot: it.rot)
        }
    }
}

/// 身上的髒斑（網頁 CAREFX.paint）：整隻蒙一層灰、6 塊斑、洗乾淨那一刻的白光。掛在 litGroup 裡，跟著身體的外框裁切，蓋在果凍皮上面、腮紅和眼睛下面。座標是畫面點
final class CareDirtArt {
    let layer = CALayer()
    private let flash = CAGradientLayer(), dull = CAShapeLayer()
    private let blobs: [[CAGradientLayer]] = (0..<Care.spots).map { _ in [CAGradientLayer(), CAGradientLayer(), CAGradientLayer()] }
    private let dots: [CAShapeLayer] = (0..<Care.spots).map { _ in CAShapeLayer() }

    private static func color(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: Double) -> CGColor {
        UIColor(red: r / 255, green: g / 255, blue: b / 255, alpha: CGFloat(a)).cgColor
    }

    init() {
        layer.isHidden = true
        for l in [flash] + blobs.flatMap({ $0 }) {
            l.type = .radial; l.startPoint = CGPoint(x: 0.5, y: 0.5); l.endPoint = CGPoint(x: 1, y: 1); l.locations = [0, 0.55, 1]
        }
        layer.addSublayer(flash)
        layer.addSublayer(dull)
        for k in 0..<Care.spots {
            for l in blobs[k] { layer.addSublayer(l) }
            layer.addSublayer(dots[k])
        }
    }

    private func soft(_ l: CAGradientLayer, _ x: Double, _ y: Double, _ r: Double, _ c: (CGFloat, CGFloat, CGFloat), _ a: Double) {
        l.isHidden = false
        l.bounds = CGRect(x: 0, y: 0, width: 2 * r, height: 2 * r)
        l.position = CGPoint(x: x, y: y)
        l.colors = [Self.color(c.0, c.1, c.2, a), Self.color(c.0, c.1, c.2, a * 0.5), Self.color(c.0, c.1, c.2, 0)]
    }

    func update(_ rig: SlimeRig, body: CGPath, z: Double) {
        guard let care = rig.care, care.isLive(rig), care.dirtPts.count == care.dirt.count, let c = rig.careCentre else { layer.isHidden = true; return }
        let d = care.dirt, u = rig.careNow - care.cleanT
        let shine: Double = u >= 0 && u < CareLayer.flashT ? sin(.pi * u / CareLayer.flashT) : 0
        if shine == 0 && !d.contains(where: { $0 >= 0.05 }) { layer.isHidden = true; return }
        layer.isHidden = false
        let R = rig.R
        if shine > 0 {
            let p = rig.toScreen(c.x - R * 0.15, c.y - R * 0.2)
            soft(flash, p.x, p.y, R * 1.5 * z, (255, 255, 255), 0.6 * shine)
        } else { flash.isHidden = true }
        // 整隻蒙一層灰灰的：越髒越暗，洗掉就亮回來
        var sum = 0.0
        for v in d { sum += v }
        dull.path = body
        dull.fillColor = Self.color(104, 92, 78, 0.16 * sum / Double(d.count))
        for k in 0..<Care.spots {
            let v = d[k], p = care.dirtPts[k]
            guard v >= 0.05, p.allSatisfy({ $0 < rig.N }) else {
                for l in blobs[k] { l.isHidden = true }
                dots[k].isHidden = true
                continue
            }
            let at = p.map { i -> (x: Double, y: Double) in let q = rig.careParticle(i); return rig.toScreen(q.x, q.y) }
            let r: Double = R * CareLayer.spotR * (0.8 + 0.2 * v) * z
            soft(blobs[k][0], at[0].x, at[0].y, r, (118, 88, 56), 0.85 * v)
            soft(blobs[k][1], at[1].x, at[1].y, r * 0.66, (118, 88, 56), 0.7 * v)
            soft(blobs[k][2], at[2].x, at[2].y, r * 0.5, (118, 88, 56), 0.7 * v)
            let path = CGMutablePath()
            let spec: [(i: Int, j: Int, q: Double, w: Double)] = [(0, 1, 0.45, 0.2), (0, 2, 0.7, 0.14), (1, 2, 0.3, 0.17), (0, 1, 1.25, 0.11)]
            for s in spec {
                let x: Double = at[s.i].x + (at[s.j].x - at[s.i].x) * s.q
                let y: Double = at[s.i].y + (at[s.j].y - at[s.i].y) * s.q
                let rr: Double = r * s.w
                path.addEllipse(in: CGRect(x: x - rr, y: y - rr, width: 2 * rr, height: 2 * rr))
            }
            dots[k].isHidden = false
            dots[k].path = path
            dots[k].fillColor = Self.color(88, 62, 38, 0.55 * v)
        }
    }
}
