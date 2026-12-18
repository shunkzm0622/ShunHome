import SwiftUI
import Foundation

// The WebView remains the sole source of balances. Amounts arrive already
// formatted and masked by the current page; the native view never writes data.
struct WalletPeekEntry: Decodable, Identifiable {
    let id: Int
    let title: String
    let detail: String
    let amount: String
    let icon: String
}

struct WalletPeekAccount: Decodable, Identifiable {
    let id: Int
    let name: String
    let amount: String
    let color: Int
    let entries: [WalletPeekEntry]

    var tint: Color {
        let palette: [Color] = [.blue, .purple, .teal, .pink, .orange]
        return palette[max(0, color) % palette.count]
    }
}

struct WalletPeekSnapshot: Decodable, Identifiable {
    var id = UUID()
    let accounts: [WalletPeekAccount]
    let total: String
    let masked: Bool
    let demo: Bool

    private enum CodingKeys: String, CodingKey { case accounts, total, masked, demo }
}

struct WalletStackCardPeek: View {
    let snapshot: WalletPeekSnapshot
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var dynamicType
    @State private var page = 0

    private var pageCount: Int { max(1, (snapshot.accounts.count + 2) / 3) }
    private var accounts: [WalletPeekAccount] {
        Array(snapshot.accounts.dropFirst(page * 3).prefix(3))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    HStack {
                        Label(snapshot.demo ? "Dữ liệu mẫu" : "Kho gia đình",
                              systemImage: snapshot.demo ? "testtube.2" : "house")
                        Spacer()
                        if snapshot.masked { Label("Đang ẩn số tiền", systemImage: "eye.slash") }
                    }
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    if accounts.isEmpty {
                        Label("Chưa có ví. Hãy thêm ví trong mục Tài chính.", systemImage: "wallet.pass")
                            .padding()
                    } else {
                        WalletPeekStage(accounts: accounts, total: snapshot.total, masked: snapshot.masked,
                                        simplified: reduceMotion || dynamicType.isAccessibilitySize)
                            .id(page)
                        if pageCount > 1 {
                            HStack {
                                Button { page -= 1 } label: { Image(systemName: "chevron.left").frame(minWidth: 44, minHeight: 44) }
                                    .disabled(page == 0).accessibilityLabel("Nhóm ví trước")
                                Spacer()
                                Text("Nhóm \(page + 1) / \(pageCount)").font(.subheadline.monospacedDigit())
                                Spacer()
                                Button { page += 1 } label: { Image(systemName: "chevron.right").frame(minWidth: 44, minHeight: 44) }
                                    .disabled(page + 1 >= pageCount).accessibilityLabel("Nhóm ví tiếp theo")
                            }
                            .buttonStyle(.bordered)
                        }
                    }
                    Text("Số dư tại thời điểm mở. Chỉnh sửa hoặc chuyển ví trong mục Tài chính.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                .padding(18)
                .frame(maxWidth: 500)
                .frame(maxWidth: .infinity)
            }
            .background(Color.blue.opacity(0.045))
            .navigationTitle("Ví của tôi")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
    }
}

private struct WalletPeekStage: View {
    let accounts: [WalletPeekAccount]
    let total: String
    let masked: Bool
    let simplified: Bool
    @State private var player: WalletPeekPlayer
    @GestureState private var tracking = false
    @State private var lastSample: (dy: Double, time: Double, velocity: Double)?

    init(accounts: [WalletPeekAccount], total: String, masked: Bool, simplified: Bool) {
        self.accounts = accounts
        self.total = total
        self.masked = masked
        self.simplified = simplified
        _player = State(initialValue: WalletPeekPlayer(count: accounts.count))
    }

    var body: some View {
        VStack(spacing: 12) {
            if simplified {
                accessibleWallets
            } else {
                GeometryReader { proxy in
                    let scale = min(proxy.size.width / WalletPeekLayout.width,
                                    proxy.size.height / WalletPeekLayout.height)
                    TimelineView(.animation(minimumInterval: WalletPeekLayout.frameInterval,
                                            paused: player.touch == nil && player.release == nil)) { clock in
                        let time = clock.date.timeIntervalSinceReferenceDate
                        let frame = player.frame(at: time)
                        WalletPeekPanel(accounts: accounts, total: total, masked: masked,
                                        frame: frame, age: frame.cue.elapsed(time))
                            .frame(width: WalletPeekLayout.width, height: WalletPeekLayout.height)
                            .contentShape(Rectangle())
                            .highPriorityGesture(pan)
                            .scaleEffect(scale)
                            .frame(width: proxy.size.width, height: proxy.size.height)
                    }
                }
                .aspectRatio(WalletPeekLayout.width / WalletPeekLayout.height, contentMode: .fit)
                .accessibilityHidden(true)
                Text("Chạm hoặc vuốt lên để xem ví. Vuốt xuống để thu gọn.")
                    .font(.footnote).foregroundStyle(.secondary)
                selectionButtons
            }
        }
        .onChange(of: tracking) { isTracking in
            if !isTracking && player.touch != nil {
                player.finish(at: Date.timeIntervalSinceReferenceDate, cancelled: true)
                lastSample = nil
            }
        }
        .task(id: player.release?.start) {
            guard let start = player.release?.start else { return }
            try? await Task.sleep(nanoseconds: UInt64(WalletPeekLayout.settleInterval * 1_000_000_000))
            guard !Task.isCancelled, player.release?.start == start else { return }
            player.settle()
        }
        .modifier(WalletPeekHaptic(feedback: player.feedback))
    }

    private var selectionButtons: some View {
        HStack(spacing: 6) {
            ForEach(accounts.indices, id: \.self) { i in
                Button {
                    player.select(player.selected == i ? nil : i, at: Date.timeIntervalSinceReferenceDate, reduceMotion: simplified)
                } label: {
                    Text(accounts[i].name).lineLimit(2).font(.caption.weight(.medium))
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .padding(.horizontal, 4)
                        .background(player.selected == i ? accounts[i].tint.opacity(0.16) : Color.secondary.opacity(0.07),
                                    in: RoundedRectangle(cornerRadius: 12))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(accounts[i].name + ", " + accounts[i].amount)
                .accessibilityAddTraits(player.selected == i ? [.isSelected] : [])
            }
        }
    }

    private var accessibleWallets: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(player.selected.map { accounts[$0].name } ?? "Tổng số dư các ví").font(.headline)
            Text(player.selected.map { accounts[$0].amount } ?? total).font(.title2.bold().monospacedDigit())
            ForEach(accounts.indices, id: \.self) { i in
                Button {
                    player.select(player.selected == i ? nil : i, at: Date.timeIntervalSinceReferenceDate, reduceMotion: true)
                } label: {
                    HStack {
                        Image(systemName: "wallet.pass.fill").foregroundStyle(accounts[i].tint)
                        VStack(alignment: .leading) {
                            Text(accounts[i].name).font(.headline)
                            Text(accounts[i].amount).monospacedDigit()
                        }
                        Spacer()
                        Image(systemName: player.selected == i ? "chevron.up" : "chevron.down")
                    }
                    .frame(minHeight: 44)
                }.buttonStyle(.plain)
                .accessibilityAddTraits(player.selected == i ? [.isSelected] : [])
                if player.selected == i {
                    if accounts[i].entries.isEmpty { Text("Chưa có giao dịch").font(.footnote) }
                    ForEach(accounts[i].entries) { item in
                        HStack {
                            Image(systemName: item.icon)
                            VStack(alignment: .leading) {
                                Text(item.title)
                                Text(item.detail).font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Text(item.amount).monospacedDigit()
                        }
                        .font(.subheadline)
                    }
                }
            }
        }
        .padding(16)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 24))
    }

    private func readGesture(_ input: DragGesture.Value, time: Double) {
        let dy = Double(input.translation.height)
        // Native velocity on modern iOS. iOS 16/17 keep the same velocity
        // clamp and trajectory using consecutive gesture samples.
        let velocity: Double
        if #available(iOS 18.0, *) {
            velocity = Double(input.velocity.height)
        } else if let last = lastSample, time > last.time + 0.001 {
            velocity = dy == last.dy ? last.velocity : (dy - last.dy) / (time - last.time)
        } else {
            velocity = lastSample?.velocity ?? 0
        }
        lastSample = (dy, time, velocity)
        player.update(x: Double(input.startLocation.x), y: Double(input.startLocation.y),
                      dx: Double(input.translation.width), dy: dy, vy: velocity, time: time)
    }

    private var pan: some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .local)
            .updating($tracking) { _, state, _ in state = true }
            .onChanged { input in readGesture(input, time: Date.timeIntervalSinceReferenceDate) }
            .onEnded { input in
                let now = Date.timeIntervalSinceReferenceDate
                readGesture(input, time: now)
                player.finish(at: now)
                lastSample = nil
            }
    }
}

private struct WalletPeekHaptic: ViewModifier {
    let feedback: Int
    @ViewBuilder func body(content: Content) -> some View {
        if #available(iOS 17.0, *) { content.sensoryFeedback(.selection, trigger: feedback) }
        else { content }
    }
}

private struct WalletPeekPanel: View {
    let accounts: [WalletPeekAccount]
    let total: String
    let masked: Bool
    let frame: WalletPeekFrame
    let age: Double
    private var cue: WalletPeekCue { frame.cue }

    var body: some View {
        let wash = WalletPeekSpring(age, frequency: 10.8, damping: 0.9).value
        ZStack(alignment: .top) {
            RoundedRectangle(cornerRadius: 31).fill(.regularMaterial)
            ForEach(accounts.indices, id: \.self) { i in
                let weight = walletUnit(walletMix(cue.from == i ? 1 : 0, cue.to == i ? 1 : 0, wash))
                RadialGradient(colors: [accounts[i].tint.opacity(0.18), .clear],
                               center: .topTrailing, startRadius: 0, endRadius: 280)
                    .opacity(weight)
            }
            WalletPeekBalance(accounts: accounts, total: total, cue: cue, age: age)
                .frame(width: WalletPeekLayout.width, height: 90)
            indicator
            ForEach(0..<2, id: \.self) { row in
                activity(row).opacity(clearance(at: 248 + 42 * Double(row)))
            }
            ForEach(accounts.indices, id: \.self) { i in
                let pose = frame.poses[i]
                WalletPeekCard(account: accounts[i], index: i, pose: pose, printArea: printArea(i))
                    .offset(y: pose.y)
            }
        }
        .frame(width: WalletPeekLayout.width, height: WalletPeekLayout.height, alignment: .top)
        .clipShape(RoundedRectangle(cornerRadius: 31))
        .overlay { RoundedRectangle(cornerRadius: 31).strokeBorder(.white.opacity(0.65), lineWidth: 0.72) }
        .background { RoundedRectangle(cornerRadius: 31).fill(Color.blue.opacity(0.06)).shadow(color: .blue.opacity(0.12), radius: 17, y: 10) }
    }

    private var indicator: some View {
        let phase = WalletPeekSpring(age, frequency: 20, damping: 0.72).value
        return HStack(spacing: 4) {
            ForEach(accounts.indices, id: \.self) { i in
                let active = walletUnit(walletMix(cue.from == i ? 1 : 0, cue.to == i ? 1 : 0, phase))
                Capsule().fill(Color.secondary.opacity(0.20))
                    .overlay { Capsule().fill(accounts[i].tint).opacity(active) }
                    .frame(width: 5 + 12 * active, height: 5)
            }
        }
        .frame(width: WalletPeekLayout.width - 44, height: 54, alignment: .trailing)
    }

    private func clearance(at center: Double) -> Double {
        var visibility = 1.0
        for pose in frame.poses {
            let bottom = pose.y + WalletPeekLayout.cardHeight * pose.width
            let below = walletRamp((pose.y - center - 18) / 13)
            let above = walletRamp((center - 18 - bottom) / 5)
            visibility = min(visibility, max(below, above))
        }
        return visibility
    }

    private func printArea(_ i: Int) -> Double {
        let pose = frame.poses[i]
        var gap = WalletPeekLayout.height - pose.y
        for j in (i + 1)..<accounts.count {
            let next = frame.poses[j].y
            if next > pose.y { gap = min(gap, next - pose.y) }
            else { gap = min(gap, max(0, pose.y - next - 105)) }
        }
        let pocket = walletRamp((pose.y - 222) / 61)
        return gap / pose.width * (1 - pocket)
    }

    @ViewBuilder
    private func activity(_ row: Int) -> some View {
        let d = Double(row)
        let center = 248.0 + 42 * d
        let departure = walletRamp((age + 0.027 - d * 0.018) / 0.118)
        let t = age - 0.246 - d * 0.064
        if let i = cue.from, departure < 1 {
            entryRow(i, row: row).opacity(1 - departure).offset(y: center - 18 - 7 * departure)
        } else if let i = cue.to, t > 0 {
            let arrive = WalletPeekSpring(t, frequency: 22, damping: 0.81).value
            entryRow(i, row: row)
                .blur(radius: max(0, 1 - arrive) * 1.65)
                .opacity(walletUnit(arrive * 1.15))
                .offset(y: center - 18 + 14 * (1 - arrive))
        }
    }

    @ViewBuilder
    private func entryRow(_ i: Int, row: Int) -> some View {
        let account = accounts[i]
        if row < account.entries.count {
            let item = account.entries[row]
            HStack(spacing: 10) {
                Image(systemName: item.icon).font(.system(size: 15, weight: .medium))
                    .foregroundStyle(account.tint).frame(width: 34, height: 34)
                    .background(account.tint.opacity(0.10), in: RoundedRectangle(cornerRadius: 10))
                VStack(alignment: .leading, spacing: 2) {
                    Text(verbatim: item.title).font(.system(size: 14, weight: .medium))
                    Text(verbatim: item.detail).font(.system(size: 11)).foregroundStyle(.secondary)
                }
                Spacer(minLength: 4)
                Text(verbatim: item.amount).font(.system(size: 13.5, weight: .medium).monospacedDigit())
                    .minimumScaleFactor(0.65).layoutPriority(1)
            }
            .lineLimit(1).frame(width: 317, height: 36)
        } else if row == 0 {
            Text("Chưa có giao dịch").font(.subheadline).foregroundStyle(.secondary)
                .frame(width: 317, height: 36, alignment: .leading)
        }
    }
}

private struct WalletPeekBalance: View {
    let accounts: [WalletPeekAccount]
    let total: String
    let cue: WalletPeekCue
    let age: Double

    var body: some View {
        let old = cue.from.map { accounts[$0].amount } ?? total
        let new = cue.to.map { accounts[$0].amount } ?? total
        let count = max(9, max(old.count, new.count))
        let a = Array(String(repeating: " ", count: count - old.count) + old)
        let b = Array(String(repeating: " ", count: count - new.count) + new)
        let direction = cue.to == nil ? -1.0 : 1.0
        let slide = walletRamp((age - (b[0] == " " ? 0.085 : 0)) / 0.185)
        let inset = walletMix(a[0] == " " ? -24.0 : 0, b[0] == " " ? -24.0 : 0, slide)
        let titlePhase = walletRamp((age + 0.01) / 0.214)
        let outgoing = titlePhase < 0.5
        let current = outgoing ? cue.from : cue.to
        let offset = outgoing ? -titlePhase : 1 - titlePhase
        let width = min(24.0, 312.0 / Double(count))
        ZStack(alignment: .topLeading) {
            Text(verbatim: current.map { accounts[$0].name } ?? "Tổng số dư các ví")
                .font(.system(size: 13.3, weight: .medium)).foregroundStyle(.secondary)
                .lineLimit(1).frame(width: 255, alignment: .leading)
                .opacity(1 - 2 * abs(offset)).offset(x: 22, y: 19 + offset * 14 * direction)
            HStack(spacing: 0) {
                ForEach(0..<count, id: \.self) { i in
                    let lag = i == 0 && a[0] == " " ? 0.105 : Double(i) * 0.011
                    let phase = walletRamp((age - lag) / 0.218)
                    WalletPeekDrum(before: a[i], after: b[i], progress: phase, direction: direction, fontSize: min(39.5, width * 1.55))
                        .frame(width: width, height: 47)
                        .opacity(i == 0 ? walletRamp(1 + inset / 9) : 1)
                }
            }
            .offset(x: 22, y: 37.5)
        }
        .frame(width: WalletPeekLayout.width, height: 90, alignment: .topLeading)
    }
}

private struct WalletPeekDrum: View {
    let before: Character
    let after: Character
    let progress: Double
    let direction: Double
    let fontSize: Double
    var body: some View {
        let distance = before == after ? 0.0 : (progress < 0.5 ? -progress : 1 - progress)
        let fold = abs(distance) * 2
        Text(verbatim: String(progress < 0.5 ? before : after))
            .font(.system(size: fontSize, weight: .semibold, design: .rounded).monospacedDigit())
            .foregroundStyle(.primary)
            .fixedSize()
            .scaleEffect(x: 1, y: 1 - 0.82 * fold)
            .offset(y: 25 * distance * direction)
            .opacity(1 - walletRamp((fold - 0.52) / 0.48))
    }
}

private struct WalletPeekCard: View {
    let account: WalletPeekAccount
    let index: Int
    let pose: WalletPeekPose
    let printArea: Double
    private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: 20) }

    var body: some View {
        let v = pose.speed
        let h = pose.height
        let sway = index == 1 ? -1.0 : 1.0
        let w = pose.width * (1 - 0.022 * abs(v) - 0.018 * pose.push)
        let y = pose.width * (1 + 0.046 * abs(v) - 0.036 * pose.push)
        let tilt = pose.bank - sway * 1.85 * v
        let glint = pose.light - 0.1 * v + pose.bank * 0.036
        ZStack {
            shape.fill(LinearGradient(colors: [account.tint.opacity(0.87), account.tint, account.tint.opacity(0.66)],
                                      startPoint: .topLeading, endPoint: .bottomTrailing))
            LinearGradient(colors: [.clear, .white.opacity(0.30), .clear],
                           startPoint: UnitPoint(x: glint - 0.33, y: 0.03),
                           endPoint: UnitPoint(x: glint + 0.33, y: 0.97))
                .opacity(0.065 + 0.19 * h + 0.13 * abs(v))
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 9) {
                    Image(systemName: "wallet.pass.fill").font(.system(size: 17))
                    Text(account.name).font(.system(size: 17, weight: .semibold)).lineLimit(1)
                    Spacer()
                    Image(systemName: "chevron.up").font(.system(size: 12, weight: .semibold))
                }
                .opacity(walletRamp((printArea - 36) / 13))
                Spacer(minLength: 0)
                Text(account.amount).font(.system(size: 25, weight: .semibold, design: .rounded).monospacedDigit())
                    .lineLimit(1).minimumScaleFactor(0.55)
                    .opacity(0.94 * walletRamp((printArea - 115) / 14))
            }
            .foregroundStyle(.white).padding(16)
            Color.black.opacity(walletUnit(pose.dim))
        }
        .frame(width: WalletPeekLayout.cardWidth, height: WalletPeekLayout.cardHeight)
        .clipShape(shape)
        .overlay { shape.strokeBorder(.white.opacity(0.4), lineWidth: 0.85) }
        .background {
            shape.fill(account.tint)
                .offset(y: 1.2)
                .shadow(color: .black.opacity(0.19), radius: 2.4, y: 1)
                .shadow(color: .black.opacity(0.22 + 0.15 * h), radius: 3 + h * 11, x: -tilt * 0.85, y: 1 + h * 8)
        }
        .blur(radius: 0.62 * walletUnit((pose.dim - 0.14) / 0.22) + 1.15 * max(0, v))
        .scaleEffect(x: w, y: y, anchor: .top)
        .rotation3DEffect(.degrees(-v * 12 + 3.6 * pose.push), axis: (x: 1, y: 0, z: 0), perspective: 0.36)
        .rotationEffect(.degrees(tilt))
        .offset(x: tilt * 1.6)
    }
}
