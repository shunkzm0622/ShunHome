# Web 0.6
Bản mã nguồn Web dùng chung với Shun Home. Chạy npm install và npm test trong thư mục web để tạo tài nguyên và kiểm thử. Dùng một máy chủ tĩnh trỏ vào public và mở /home.html cho bản cục bộ.

Đồng bộ và tìm ảnh trực tuyến cần máy chủ riêng đã triển khai trên ChatGPT Sites, với xác thực và D1. Thư mục app và db chứa mã tích hợp tương ứng. GitHub lưu phiên bản mã nguồn, đẩy commit lên đây không tự thay đổi bản đang chạy. Không đưa dữ liệu cá nhân hoặc thông tin đăng nhập vào kho mã nguồn.

## Ví dạng thẻ
Trong Tài chính, chạm hoặc kéo thẻ lên để xem số dư và hai giao dịch mới nhất, kéo xuống để thu gọn. Chọn ví rồi dùng nút Chỉnh sửa ví. Danh sách dài chia theo nhóm ba ví, hỗ trợ Reduce Motion và chế độ ẩn tiền. Component dùng dữ liệu hiện có, không thêm thư viện hoặc ghi dữ liệu. Kiểm tra bằng `node test-wallet-stack.cjs`.
