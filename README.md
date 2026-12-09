# CSDL thôn, tổ dân phố và trường học – 93 xã, phường (Sở Nội vụ TP Đà Nẵng)

Web nhập liệu dùng chung cho 93 xã, phường của thành phố (trừ 93 xã, phường dùng CSDL riêng tại sonoivudanang/csdl-thon-truong).

Nội dung thu thập:

- **Phụ lục I**: Bí thư chi bộ, Trưởng ban công tác Mặt trận, Trưởng thôn/Tổ trưởng TDP của từng thôn, tổ dân phố (kèm hình thức bầu, số đại diện hộ tán thành, tỷ lệ tán thành tự tính).
- **Phụ lục II**: Phó Trưởng thôn, Tổ phó và người tham gia hoạt động ở thôn, tổ dân phố.
- **Phụ lục III**: thôn, tổ dân phố chưa bầu được, lâm thời, điều chỉnh nhiệm kỳ.
- **Rà soát trường học**: 350 trường theo mẫu kê khai TT 100/2026 (MN, TH, THCS, TH&THCS).

Danh mục nạp sẵn: 1.311 thôn, tổ dân phố (theo kết quả sắp xếp) và 350 trường. Xã, phường được sửa, thêm.

## Cổng và máy chủ

- Cổng nhập liệu (GitHub Pages): https://sonoivudanang.github.io/csdl-thon-truong/
- Máy chủ: Google Apps Script "CSDL thon TDP truong hoc 93 xa - may chu (truoc day 83 xa)" trên tài khoản Google của Sở; địa chỉ Web app ghi trong `config.js`.
- Dữ liệu: thư mục `CSDL_ThonTDP_83xa` trong Google Drive của tài khoản đó.

## Cấu trúc

| Thư mục, file | Nội dung |
|---|---|
| `index.html` | Giao diện (được tạo từ `src/App.src.html` bằng `src/build.py`) |
| `config.js` | Địa chỉ Web app của Apps Script |
| `maps/` | Bản đồ hành chính 93 xã, phường và ảnh thu nhỏ |
| `apps-script/Code.gs` | Một file duy nhất dán vào Apps Script (ghép từ `src/server/`) |
| `src/` | Mã nguồn: `App.src.html`, `server/*.gs`, `seed.json`, `build.py` |

## Cập nhật

- Sửa giao diện: sửa `src/`, chạy `python3 src/build.py`, đẩy lên GitHub (trang tự cập nhật sau 1–2 phút).
- Sửa máy chủ: dán lại `apps-script/Code.gs` vào Apps Script → Triển khai → Quản lý tùy chọn triển khai → Sửa → Phiên bản mới → Triển khai (giữ nguyên địa chỉ Web app).

## Phân quyền

- Mỗi xã, phường (và Sở Nội vụ) đăng nhập bằng tên đơn vị + mật khẩu. Máy chủ chỉ lưu bản băm của mật khẩu (Script Properties `PW`), đăng nhập đúng thì cấp mã phiên ẩn; sai quá 8 lần thì khóa 15 phút. Sở cấp, cấp lại mật khẩu ở mục “Tài khoản & Google Sheet”; đơn vị tự đổi mật khẩu bằng nút “Đổi mật khẩu”. Link có mã `?k=` không còn dùng.
- Tài khoản Sở Nội vụ xem, sửa toàn bộ, lấy link các xã, đổi mã, xuất Excel và Google Sheet tổng hợp.
- Mã lưu trong Script Properties của dự án Apps Script, không nằm trong mã nguồn.

## Lưu trữ

Dữ liệu là một file JSON trong thư mục Drive `CSDL_ThonTDP_83xa` của tài khoản triển khai; mỗi ngày có một bản sao lưu trong `SaoLuu` (giữ 30 bản). Ghi dữ liệu có khóa (`LockService`) để hai xã lưu cùng lúc không ghi đè nhau.

## Bản đồ thôn, tổ dân phố

- Mục **Bầu thôn, TDP** của mỗi xã mở bản đồ hành chính; bấm tên thôn, tổ dân phố trên bản đồ để xem Phụ lục I, II, III của thôn đó và mở trang nhập liệu.
- Vị trí đặt sẵn theo nhãn tên trên bản đồ PDF; thôn, TDP chưa có vị trí thì xã bấm **Gắn** rồi bấm vào đúng chỗ trên bản đồ; có thể **Dời vị trí** bất cứ lúc nào.
- Thay bản đồ: thay file `maps/<MÃ XÃ>.jpg` (giữ nguyên khung ảnh nếu không muốn gắn lại vị trí).
