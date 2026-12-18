import Foundation

// Motion equations and coefficients based on the user-supplied Stringers
// Wallet Stack Card Peek reference. Three cards per page retain its stage
// dimensions; smaller pages use the same geometry and spring constants.
// https://stringers.io/motion/code/swiftui/wallet-stack-card-peek.swift
enum WalletPeekLayout {
    static let width = 360.0
    static let height = 354.0
    static let cardWidth = 328.0
    static let cardHeight = 128.0
    static let openY = 97.0
    static let frameInterval = 1.0 / 60.0
    static let settleInterval = 3.2
}

// MARK: - Motion

func walletUnit(_ x: Double) -> Double { min(1, max(0, x)) }

func walletMix(_ a: Double, _ b: Double, _ x: Double) -> Double {
    a + (b - a) * x
}

func walletRamp(_ x: Double) -> Double {
    let t = walletUnit(x)
    return t * t * (3 - 2 * t)
}

struct WalletPeekSpring {
    let value: Double
    let velocity: Double

    // Closed-form underdamped oscillator. A missed display refresh never
    // changes the trajectory or the release velocity of the next frame.
    init(_ t: Double, from x: Double = 0, to goal: Double = 1,
         speed v: Double = 0, frequency w: Double = 18, damping z: Double = 0.76) {
        if t <= 0 {
            value = x
            velocity = v
        } else if t * w * z >= 10 {
            value = goal
            velocity = 0
        } else {
            let a = w * z
            let b = w * sqrt(1 - z * z)
            let dx = x - goal
            let c = cos(b * t), s = sin(b * t), e = exp(-a * t)
            value = goal + e * (dx * c + (v + a * dx) / b * s)
            velocity = e * (v * c - (a * v + w * w * dx) / b * s)
        }
    }
}

struct WalletPeekPose {
    var y: Double
    var width: Double
    var light: Double
    var lift: Double
    var dim: Double
    var velocity = 0.0
    var bank = 0.0
    var push = 0.0

    static func rest(_ i: Int, _ selected: Int?, count: Int) -> WalletPeekPose {
        guard let selected else {
            let depth = Double(count - 1 - i)
            return WalletPeekPose(y: 100 + 52 * Double(i), width: 1 - depth * 0.029,
                        light: 0.29 + depth * 0.115, lift: 0.24 + 0.12 * Double(i),
                        dim: depth * 0.055)
        }
        if i == selected {
            return WalletPeekPose(y: WalletPeekLayout.openY, width: 1, light: 0.71, lift: 0.72, dim: 0)
        }
        let rank = Double(i > selected ? i - 1 : i)
        return WalletPeekPose(y: 321 + rank * 16, width: 0.912 + rank * 0.048,
                    light: -0.23 + rank * 0.18, lift: 0.09 + rank * 0.1,
                    dim: 0.37 - 0.14 * rank)
    }

    func toward(_ end: WalletPeekPose, by p: Double) -> WalletPeekPose {
        WalletPeekPose(y: walletMix(y, end.y, p), width: walletMix(width, end.width, p),
             light: walletMix(light, end.light, p), lift: walletMix(lift, end.lift, p),
             dim: walletMix(dim, end.dim, p), velocity: velocity * (1 - p),
             bank: bank * (1 - p), push: push * (1 - p))
    }

    var speed: Double { tanh(velocity / 1210) }
    var height: Double { walletUnit(lift + 0.56 * abs(speed)) }
}

// A second cue can be queued while the first set of digit drums finishes.
struct WalletPeekCue {
    let from, to: Int?
    let start: Double
    func elapsed(_ time: Double) -> Double { time - start }
}

struct WalletPeekFrame {
    var poses: [WalletPeekPose]
    let selected: Int?
    let cue: WalletPeekCue
}

struct WalletPeekMove {
    let start: Double
    let from: Int?
    let to: Int?
    var captured: WalletPeekFrame? = nil
    let count: Int

    func frame(at time: Double) -> WalletPeekFrame {
        let elapsed = time - start
        let automatic = captured == nil
        let lead = automatic ? 0.18 : 0
        let prep = automatic ? walletRamp(elapsed / lead) : 0
        let t = elapsed - lead
        let source = from
        var cards: [WalletPeekPose] = []
        cards.reserveCapacity(count)
        for i in 0..<count {
            var p = captured?.poses[i] ?? WalletPeekPose.rest(i, source, count: count)
            let end = WalletPeekPose.rest(i, to, count: count)
            var delay = 0.0
            if automatic {
                if to == nil {
                    delay = i == source ? 0 : 0.018 + 0.046 * Double(i)
                    p.y += (i == source ? -6 : 3) * prep
                } else if i == to {
                    // Draw the next edge out of the pocket before it passes
                    // the lower transaction. The first card presses into the stack.
                    p.y += (source == nil ? 10 : -24) * prep
                    p.lift += 0.35 * prep
                    p.dim *= 1 - 0.72 * prep
                    p.bank = (i == 1 ? -0.85 : 0.85) * prep
                } else if source == nil {
                    delay = 0.018 + 0.036 * Double(count - 1 - i)
                    p.y -= 2.5 * prep
                } else if i == source {
                    delay = 0.073
                    p.y -= 5 * prep
                } else {
                    delay = 0.04
                }
                if i == (source ?? to) {
                    p.push = prep
                    p.light += 0.05 * prep
                }
            }
            let u = t - delay
            let isHero = i == to || (to == nil && i != source)
            let travel = WalletPeekSpring(u, from: p.y, to: end.y, speed: p.velocity,
                                frequency: isHero ? 14.6 : 16.4,
                                damping: isHero ? 0.72 : 0.79)
            let shape = WalletPeekSpring(u, frequency: 19, damping: 0.78).value
            var q = p.toward(end, by: shape)
            q.y = max(87, min(345, travel.value))
            q.velocity = travel.velocity
            let reflection = WalletPeekSpring(u, frequency: 11.8, damping: 0.82).value
            q.light = walletMix(p.light, end.light, reflection)
            if automatic && i == to {
                // Let the window travel across the stationary metal after
                // landing. Match the resting reflection before the next cue.
                let pass = walletRamp((t - 0.10) / 0.91)
                q.light -= 0.54 * reflection * (1 - pass)
            }
            if automatic && to == nil {
                q = q.toward(end, by: walletRamp((t - 0.50) / 0.14))
            }
            cards.append(q)
        }

        var cue = WalletPeekCue(from: source, to: to, start: start + lead)
        if let previous = captured?.cue {
            if previous.to == to {
                cue = previous
            } else {
                let next = max(start, previous.start + 0.34)
                cue = time < next ? previous : WalletPeekCue(from: previous.to, to: to, start: next)
            }
        }
        return WalletPeekFrame(poses: cards, selected: to, cue: cue)
    }
}

struct WalletPeekTouch {
    let start: Double
    let initial: WalletPeekFrame
    let index: Int?
    let side: Double
    var dy = 0.0
    var dx = 0.0
    var vy = 0.0
    var lastInput = 0.0

    var destination: Int? {
        guard let index else { return nil }
        if abs(dy) < 7 && abs(dx) < 7 {
            return initial.selected == index ? nil : index
        }
        let intent = dy + vy * 0.105
        if intent < -24 { return index }
        if intent > 24 && initial.selected == index { return nil }
        return initial.selected
    }

    func frame(at time: Double) -> WalletPeekFrame {
        var frame = initial
        guard let index else { return frame }
        let down = initial.selected == index
        let target = down ? nil : Optional(index)
        let t = max(0, time - start)
        let fingerSpeed = vy * exp(-24 * max(0, time - lastInput - 0.021))
        let press = WalletPeekSpring(t, frequency: 29, damping: 0.72).value
        let origin = initial.poses[index]
        let count = initial.poses.count
        let goal = WalletPeekPose.rest(index, target, count: count)
        let distance = max(72, abs(origin.y - goal.y))
        let progress = walletUnit((down ? dy : -dy) / distance)
        for i in 0..<count {
            let rest = WalletPeekPose.rest(i, target, count: count)
            var p = initial.poses[i].toward(rest, by: walletRamp(progress))
            p.velocity *= exp(-20 * t)
            if i == index {
                let raw = origin.y + dy + (down ? 1.5 : -9) * press * (1 - progress)
                let lo = min(origin.y, WalletPeekLayout.openY)
                let hi = max(origin.y, min(339, max(origin.y, goal.y) + 9))
                if raw < lo {
                    let room = max(0.01, lo - 87)
                    p.y = lo - room * tanh((lo - raw) / room)
                } else if raw > hi {
                    let room = max(0.01, min(8, 345 - hi))
                    p.y = hi + room * tanh((raw - hi) / room)
                } else {
                    p.y = raw
                }
                p.bank = walletMix(p.bank, side * 1.5 + tanh(dx / 65) * 1.9, press)
                p.push = walletMix(p.push, 0.65, press)
                p.light = min(1.1, p.light + (0.16 + 0.25 * tanh(dx / 70)) * press)
                p.lift = walletMix(p.lift, 1, walletUnit(press))
                p.dim *= 1 - walletUnit(press)
                p.velocity += fingerSpeed * 0.55
            }
            frame.poses[i] = p
        }
        return frame
    }
}

// Only the demo's automatic recording loop is omitted: real wallets remain
// selected until the user closes them. Release still uses the reference's
// captured pose, velocity clamp, spring trajectory and 3.2 s settling window.
struct WalletPeekPlayer {
    let count: Int
    var selected: Int?
    var release: WalletPeekMove?
    var touch: WalletPeekTouch?
    var feedback = 0

    func frame(at time: Double) -> WalletPeekFrame {
        if let touch { return touch.frame(at: time) }
        if let release { return release.frame(at: time) }
        return WalletPeekFrame(poses: (0..<count).map { WalletPeekPose.rest($0, selected, count: count) },
                               selected: selected,
                               cue: WalletPeekCue(from: selected, to: selected, start: time - 3))
    }

    mutating func update(x: Double, y: Double, dx: Double, dy: Double, vy: Double, time: Double) {
        if touch == nil {
            let state = frame(at: time)
            let centered = x - WalletPeekLayout.width / 2
            let hit = state.poses.indices.reversed().first { i in
                let p = state.poses[i]
                return abs(centered) <= WalletPeekLayout.cardWidth * p.width / 2 + 3 &&
                    y >= p.y - 2 && y <= p.y + WalletPeekLayout.cardHeight * p.width
            }
            guard let hit else { return }
            touch = WalletPeekTouch(start: time, initial: state, index: hit, side: centered / 164)
            release = nil
        }
        touch?.dy = dy
        touch?.dx = dx
        touch?.vy = max(-1700, min(1700, vy))
        touch?.lastInput = time
    }

    mutating func finish(at time: Double, cancelled: Bool = false) {
        guard let held = touch else { return }
        let current = held.initial.selected
        let target = cancelled ? current : held.destination
        var snapshot = held.frame(at: time)
        if let index = held.index {
            let delta = WalletPeekPose.rest(index, target, count: count).y - snapshot.poses[index].y
            let limit = min(1450, 130 + abs(delta) * 12)
            snapshot.poses[index].velocity = max(-limit, min(limit, held.vy))
        }
        release = WalletPeekMove(start: time, from: current, to: target, captured: snapshot, count: count)
        selected = target
        if current != target { feedback += 1 }
        touch = nil
    }

    mutating func select(_ target: Int?, at time: Double, reduceMotion: Bool) {
        guard target == nil || (0..<count).contains(target!) else { return }
        guard target != selected else { return }
        let prior = selected
        let snapshot = release == nil && touch == nil ? nil : frame(at: time)
        touch = nil
        selected = target
        feedback += 1
        release = reduceMotion ? nil : WalletPeekMove(start: time, from: prior, to: target, captured: snapshot, count: count)
    }

    mutating func settle() { release = nil }
}
