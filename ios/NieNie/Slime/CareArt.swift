import UIKit

/// 盤子、盤子左邊的餓圖示、草莓（網頁 CAREFX.draw、foodBerry）。蓋在身體和碗上面。
/// 整層用世界座標畫，鏡頭的平移縮放放在最外面那層的 transform 上。呼叫的人（SlimeView.redraw）已經關掉隱含動畫。
final class CareArt {
    let layer = CALayer()
    private let plateShadow = CAShapeLayer(), plate = CAShapeLayer(), plateInner = CAShapeLayer()
    private let icon = CALayer(), iconDisc = CAShapeLayer(), iconBowl = CAShapeLayer()
    private let contact = CAShapeLayer()
    private let berry = CALayer()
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
