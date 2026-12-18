# Shun Home iOS 0.6

iOS 16 trở lên. SwiftUI và WKWebView tải trang Shun Home riêng tư. Cần Internet khi mở ứng dụng. Mã Web được cập nhật qua bản triển khai Web. Thay đổi mã Swift cần build và ký lại.

- GitHub Actions chạy khi đẩy thay đổi iOS lên nhánh ios. Mở lần chạy thành công, tải artifact, giải nén và ký ShunHome-unsigned.ipa bằng chứng chỉ và provisioning profile của bạn trước khi cài.
- Trên Mac có Xcode và XcodeGen, chạy `bash ios/build.sh` từ thư mục gốc hoặc chạy `cd ios && xcodegen generate && open ShunHome.xcodeproj`, chọn Team trong Signing & Capabilities.
- Đăng nhập bằng tài khoản có quyền xem Web. Bật đồng bộ trên máy đang có dữ liệu trước, chờ xác nhận, rồi chọn kho cá nhân và bật đồng bộ trên iPhone. Không tự gộp hai kho khác nhau.
- Nếu nhà cung cấp đăng nhập từ chối trình duyệt nhúng, dùng mục Mở trong Safari. Phiên Safari tách biệt với phiên trong app.
- Khóa ứng dụng là tùy chọn trong menu trên cùng. Face ID, Touch ID hoặc mã khóa máy được dùng để mở lại khi chuyển về từ nền. Khóa này chỉ áp dụng trong ứng dụng iOS.

## Xem ví dạng thẻ (SwiftUI)

Trong Tài chính, chọn **Xem ví dạng thẻ** (hoặc từ menu tùy chọn iOS). Chạm hoặc kéo thẻ lên để xem số dư và hai giao dịch mới nhất của ví; kéo xuống để thu gọn. Danh sách dài được chia thành nhóm tối đa ba ví. Dữ liệu là ảnh chụp đọc từ đúng kho đang mở, không tạo kho khác và không thay đổi giao dịch. Chế độ ẩn tiền, mẫu/thật, khóa ứng dụng và Reduce Motion được tôn trọng. Các nút chọn ví hỗ trợ thao tác không dùng kéo.

Chuyển động dựa trên [tham chiếu Wallet Stack Card Peek](https://stringers.io/motion/code/swiftui/wallet-stack-card-peek.swift): giữ các hệ số spring, easing, timing, ngưỡng và phản hồi vận tốc; bỏ vòng lặp tự diễn của bản ghi, dùng giao diện Shun Home riêng. iOS 16/17 dùng tốc độ đo giữa các sự kiện kéo, iOS 18+ đọc vận tốc gesture. Không thêm thư viện hoặc nâng deployment target. `ios/build.sh` chạy kiểm tra bridge và motion trước khi build.
