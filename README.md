# CSDL thôn, tổ dân phố và trường học – 10 xã, phường (Sở Nội vụ TP Đà Nẵng)

Web nhập liệu dùng chung cho 10 xã, phường: Phường An Hải, Phường Sơn Trà, Xã Tây Giang, Xã Hùng Sơn, Xã Khâm Đức, Xã Avương, Xã Phước Thành, Xã Phước Hiệp, Xã Phước Chánh, Xã Phước Năng.

Nội dung thu thập:

- **Phụ lục I**: Bí thư chi bộ, Trưởng ban công tác Mặt trận, Trưởng thôn/Tổ trưởng TDP của từng thôn, tổ dân phố (kèm hình thức bầu, số đại diện hộ tán thành, tỷ lệ tán thành tự tính).
- **Phụ lục II**: Phó Trưởng thôn, Tổ phó và người tham gia hoạt động ở thôn, tổ dân phố.
- **Phụ lục III**: thôn, tổ dân phố chưa bầu được, lâm thời, điều chỉnh nhiệm kỳ.
- **Rà soát trường học**: số phân hiệu, điểm trường, số lớp, số học sinh của 32 trường (đối chiếu số liệu ngày 16/10/2026).

Danh mục nạp sẵn: 141 thôn, tổ dân phố (theo kết quả sắp xếp) và 32 trường. Xã, phường được sửa, thêm.

## Cổng và máy chủ

- Cổng nhập liệu (GitHub Pages): https://sonoivudanang.github.io/csdl-thon-truong/
- Máy chủ: Google Apps Script "CSDL thon TDP truong hoc 10 xa - may chu" trên tài khoản Google của Sở; địa chỉ Web app ghi trong `config.js`.
- Dữ liệu: thư mục `CSDL_ThonTDP_10xa` trong Google Drive của tài khoản đó.

## Cấu trúc

| Thư mục, file | Nội dung |
|---|---|
| `index.html` | Giao diện (được tạo từ `src/App.src.html` bằng `src/build.py`) |
| `config.js` | Địa chỉ Web app của Apps Script |
| `maps/` | Bản đồ hành chính 10 xã, phường và ảnh thu nhỏ |
| `apps-script/Code.gs` | Một file duy nhất dán vào Apps Script (ghép từ `src/server/`) |
| `src/` | Mã nguồn: `App.src.html`, `server/*.gs`, `seed.json`, `build.py` |

## Cập nhật

- Sửa giao diện: sửa `src/`, chạy `python3 src/build.py`, đẩy lên GitHub (trang tự cập nhật sau 1–2 phút).
- Sửa máy chủ: dán lại `apps-script/Code.gs` vào Apps Script → Triển khai → Quản lý tùy chọn triển khai → Sửa → Phiên bản mới → Triển khai (giữ nguyên địa chỉ Web app).

## Phân quyền

- Mỗi xã, phường có một link riêng `…?k=<mã>`; máy chủ chỉ trả và chỉ cho ghi dữ liệu của xã đó.
- Tài khoản Sở Nội vụ xem, sửa toàn bộ, lấy link các xã, đổi mã, xuất Excel và Google Sheet tổng hợp.
- Mã lưu trong Script Properties của dự án Apps Script, không nằm trong mã nguồn.

## Lưu trữ

Dữ liệu là một file JSON trong thư mục Drive `CSDL_ThonTDP_10xa` của tài khoản triển khai; mỗi ngày có một bản sao lưu trong `SaoLuu` (giữ 30 bản). Ghi dữ liệu có khóa (`LockService`) để hai xã lưu cùng lúc không ghi đè nhau.

## Bản đồ thôn, tổ dân phố

- Mục **Bầu thôn, TDP** của mỗi xã mở bản đồ hành chính; bấm tên thôn, tổ dân phố trên bản đồ để xem Phụ lục I, II, III của thôn đó và mở trang nhập liệu.
- Vị trí đặt sẵn theo nhãn tên trên bản đồ PDF (95/141 thôn, TDP). Thôn, TDP chưa có vị trí (toàn bộ Phường Sơn Trà vì bản đồ chỉ ghi số tổ cũ, 3 thôn mới của Hùng Sơn, Mỹ Khê, Chung cư An Trung của An Hải): xã bấm **Gắn** rồi bấm vào đúng chỗ trên bản đồ; có thể **Dời vị trí** bất cứ lúc nào.
- Thay bản đồ: thay file `maps/<MÃ XÃ>.jpg` (giữ nguyên khung ảnh nếu không muốn gắn lại vị trí).
