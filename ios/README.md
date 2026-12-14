# Shun Home iOS 0.6.1

Khi mở app, kho cá nhân trên iPhone hoạt động không cần tài khoản hay kết nối mạng. Mã giao diện, OCR tiếng Việt, quét mã và quản lý tài chính được đóng gói trong IPA. Tìm ảnh trên Open Food Facts cần mạng. Xuất dữ liệu JSON trước khi gỡ app.

Kho Web là tùy chọn trong menu •••, dùng tài khoản đã có quyền. Kho Web và kho trên iPhone độc lập. Không tự động chuyển hay gộp hai kho. Dữ liệu đã nhập ở phiên bản 0.6.0 vẫn thuộc phiên bản Web. Để xem lại bản cũ, giữ nguyên ứng dụng khi ký cập nhật và chọn Kho Web. Có thể mở Safari để đăng nhập vào kho đồng bộ.

GitHub Actions tạo IPA chưa ký khi đẩy mã iOS lên nhánh ios. Ký bằng chứng chỉ và provisioning profile của bạn trước khi cài. Cần iOS 16 trở lên. Khóa bằng Face ID, Touch ID hoặc mã khóa máy là tùy chọn.

Trên macOS có Xcode, Node.js 22+ và XcodeGen, chạy bash ios/build.sh từ gốc kho. Mỗi thay đổi của giao diện cục bộ cần bản build mới.
