import Foundation

@main
struct WalletStackMotionTests {
    static func close(_ a: Double, _ b: Double, tolerance: Double = 1e-9) {
        precondition(abs(a-b) <= tolerance, "\(a) != \(b)")
    }

    static func main() {
        // The three-card resting geometry matches the supplied reference.
        close(WalletPeekPose.rest(0, nil, count: 3).y, 100)
        close(WalletPeekPose.rest(1, nil, count: 3).y, 152)
        close(WalletPeekPose.rest(2, nil, count: 3).y, 204)
        close(WalletPeekPose.rest(0, nil, count: 3).width, 0.942)
        close(WalletPeekPose.rest(2, 2, count: 3).y, 97)
        close(WalletPeekSpring(0, from: 8, to: 97, speed: 4).value, 8)
        close(WalletPeekSpring(0, from: 8, to: 97, speed: 4).velocity, 4)
        close(WalletPeekSpring(3.2, from: 204, to: 97, frequency: 14.6, damping: 0.72).value, 97)

        for count in 1...3 {
            var player = WalletPeekPlayer(count: count)
            let index = count - 1
            let y = WalletPeekPose.rest(index, nil, count: count).y + 20
            player.update(x: 180, y: y, dx: 0, dy: 0, vy: 0, time: 10)
            player.finish(at: 10.1)
            precondition(player.selected == index)
            close(player.frame(at: 13.3).poses[index].y, 97)
            player.settle()
            player.update(x: 180, y: 117, dx: 0, dy: 65, vy: 400, time: 14)
            player.finish(at: 14.1)
            precondition(player.selected == nil)
            close(player.frame(at: 17.3).poses[index].y, WalletPeekPose.rest(index, nil, count: count).y)
            player.settle()
            player.select(index, at: 18, reduceMotion: true)
            precondition(player.release == nil && player.selected == index)
            player.select(nil, at: 19, reduceMotion: false)
            precondition(player.release != nil)
            for tick in 0...192 {
                let frame = player.frame(at: 19 + Double(tick) / 60)
                precondition(frame.poses.count == count)
                precondition(frame.poses.allSatisfy { $0.y.isFinite && $0.velocity.isFinite && $0.width.isFinite })
            }
            player.settle()
            player.update(x: 180, y: y, dx: 0, dy: -70, vy: -500, time: 30)
            player.finish(at: 30.1, cancelled: true)
            precondition(player.selected == nil)
        }
        print("Wallet stack motion checks passed")
    }
}
