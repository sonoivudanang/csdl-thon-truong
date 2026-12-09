/**
 * QUY TẮC DỮ LIỆU DÙNG CHUNG cho máy chủ (Apps Script) và giao diện (App.html).
 * File này được chép nguyên văn vào App.html khi đóng gói (build.py), nên chỉ sửa ở đây.
 */
var R = (function () {
  var NAM_CHOT = 2026;               // năm tính tuổi (số liệu tính đến 30/11/2026)
  var TUOI_MIN = 18, NAM_MIN = 1930;

  // Phụ lục I: 3 chức danh mỗi thôn, tổ dân phố
  var CD1 = [
    { ma: 'BT', ten: 'Bí thư chi bộ' },
    { ma: 'MT', ten: 'Trưởng ban công tác Mặt trận' },
    { ma: 'TT', ten: 'Trưởng thôn / Tổ trưởng TDP' }
  ];
  // Phụ lục II: chức danh phó và người tham gia hoạt động (theo mẫu)
  var CD2 = [
    'Phó Bí thư chi bộ',
    'Phó Trưởng thôn / Tổ phó TDP',
    'Phó Trưởng ban công tác Mặt trận',
    'Chi hội trưởng Hội Nông dân',
    'Chi hội trưởng Hội Cựu chiến binh',
    'Bí thư Chi đoàn thanh niên',
    'Chi hội trưởng Hội Người cao tuổi',
    'Chi hội trưởng Hội Phụ nữ'
  ];
  var HINH_THUC = ['Giơ tay', 'Bỏ phiếu kín', 'Phát phiếu lấy ý kiến hộ gia đình'];
  var TINH_TRANG = ['Chưa tổ chức bầu', 'Bầu lại', 'Phát phiếu lấy ý kiến chưa đạt', 'Lâm thời', 'Điều chỉnh nhiệm kỳ'];
  var GIOI = ['Nam', 'Nữ'];
  var TAI_CU = ['Tái cử', 'Mới'];
  var COLLS = ['thon', 'truong', 'pl1', 'pl2', 'pl3', 'ttxa'];

  // Mẫu kê khai trường học theo TT 100/2026 (file Ra_soat_dia_phuong.xlsx): mỗi loại trường một sheet.
  // cols: [cột Excel, tiêu đề, nhóm, kiểu (int | ck = C/K | sel = loại hình | calc = tự tính), ghi chú]
  var KK = {"MN": {"sheet": "MN", "title": "KÊ KHAI VÀ TÍNH ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC – CƠ SỞ GIÁO DỤC MẦM NON (TT 100/2026, Chương II)", "cols": [["D", "Số phân hiệu", "THÔNG TIN CHUNG", "int", "Nhập 0 nếu không có phân hiệu"], ["E", "Số điểm trường lẻ (KHÔNG tính trường chính và phân hiệu)", "THÔNG TIN CHUNG", "int", "Chỉ kê điểm trường lẻ; trường chính và phân hiệu đã tính riêng"], ["F", "Tổng số điểm trường (tự cộng: 1 trường chính + số phân hiệu + số điểm lẻ)", "THÔNG TIN CHUNG", "calc", "Tự tính – không nhập"], ["G", "Số nhóm 03–12 tháng", "NHÓM TRẺ", "int", ""], ["H", "Số nhóm 13–24 tháng", "NHÓM TRẺ", "int", ""], ["I", "Số nhóm 25–36 tháng", "NHÓM TRẺ", "int", ""], ["J", "Số lớp 3–4 tuổi", "LỚP MẪU GIÁO", "int", ""], ["K", "Số lớp 4–5 tuổi", "LỚP MẪU GIÁO", "int", ""], ["L", "Số lớp 5–6 tuổi", "LỚP MẪU GIÁO", "int", ""], ["M", "Số nhóm/lớp ở điểm trường chỉ có 01 nhóm/lớp không đủ trẻ", "LỚP MẪU GIÁO", "int", "Đ6 k5: mỗi nhóm/lớp này được 2,0 GV. KHÔNG kê nhóm/lớp này vào các cột số nhóm, số lớp ở trên"], ["N", "Trong đó: số nhóm/lớp ghép", "LỚP MẪU GIÁO", "int", "Chỉ để theo dõi"], ["O", "Có tổ chức cho trẻ học bán trú (C/K)", "ĐIỀU KIỆN KHÁC", "ck", "Đ7 k1b: điều kiện để trường có PH, ≥40 nhóm/lớp được 02 kế toán"], ["P", "Số trẻ ăn bán trú buổi trưa", "ĐIỀU KIỆN KHÁC", "int", ""], ["Q", "Số trẻ khuyết tật học hòa nhập", "ĐIỀU KIỆN KHÁC", "int", ""], ["R", "Số điểm (trường chính, phân hiệu) có trẻ KT hòa nhập", "ĐIỀU KIỆN KHÁC", "int", "Chỉ dùng khi trường có phân hiệu (Đ7 k2b)"], ["S", "Số lượng người làm việc được giao năm 2026 (viên chức)", "HIỆN TRẠNG", "int", "Theo QĐ giao SLNLV năm 2026 của UBND xã/phường"], ["T", "Số viên chức có mặt đến 01/12/2026", "HIỆN TRẠNG", "int", ""], ["U", "Số HĐ theo NĐ 111/NĐ 235 đang làm chuyên môn (GV, NV hỗ trợ)", "HIỆN TRẠNG", "int", "Không kể HĐ bảo vệ, phục vụ, cấp dưỡng theo khối lượng"]]}, "TH": {"sheet": "TH", "title": "KÊ KHAI VÀ TÍNH ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC – TRƯỜNG TIỂU HỌC (TT 100/2026, Chương III)", "cols": [["D", "Loại hình trường", "THÔNG TIN CHUNG", "sel", "Chọn trong danh sách"], ["E", "Số phân hiệu", "THÔNG TIN CHUNG", "int", "Nhập 0 nếu không có phân hiệu"], ["F", "Số điểm trường lẻ (KHÔNG tính trường chính và phân hiệu)", "THÔNG TIN CHUNG", "int", "Chỉ kê điểm trường lẻ; trường chính và phân hiệu đã tính riêng"], ["G", "Tổng số điểm trường (tự cộng: 1 trường chính + số phân hiệu + số điểm lẻ)", "THÔNG TIN CHUNG", "calc", "Tự tính – không nhập"], ["H", "Số lớp học 2 buổi/ngày", "LỚP HỌC", "int", ""], ["I", "Số lớp học 1 buổi/ngày", "LỚP HỌC", "int", ""], ["J", "Số lớp dành cho người khuyết tật (lớp chuyên biệt, KHÔNG tính trong các cột lớp trên)", "LỚP HỌC", "int", "Đ3 k4: GV theo trường KT cấp TH (1,65/lớp); trường có lớp KT được cấp dưỡng (Đ11 k7)"], ["K", "Tổng số học sinh", "ĐIỀU KIỆN KHÁC", "int", ""], ["L", "Có tổ chức ăn, ở tập trung cho HS bán trú/nội trú (C/K)", "ĐIỀU KIỆN KHÁC", "ck", ""], ["M", "Số HS bán trú, nội trú", "ĐIỀU KIỆN KHÁC", "int", ""], ["N", "Số HS khuyết tật (học hòa nhập, hoặc HS của trường KT)", "ĐIỀU KIỆN KHÁC", "int", ""], ["O", "Số điểm (trường chính, phân hiệu) có HS KT hòa nhập", "ĐIỀU KIỆN KHÁC", "int", "Chỉ dùng khi trường có phân hiệu"], ["P", "Số lượng người làm việc được giao năm 2026 (viên chức)", "HIỆN TRẠNG", "int", "Theo QĐ giao SLNLV năm 2026 của UBND xã/phường"], ["Q", "Số viên chức có mặt đến 01/12/2026", "HIỆN TRẠNG", "int", ""], ["R", "Số HĐ theo NĐ 111/NĐ 235 đang làm chuyên môn (GV, NV hỗ trợ)", "HIỆN TRẠNG", "int", "Không kể HĐ bảo vệ, phục vụ, cấp dưỡng theo khối lượng"]]}, "THCS": {"sheet": "THCS", "title": "KÊ KHAI VÀ TÍNH ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC – TRƯỜNG THCS (TT 100/2026, Chương IV)", "cols": [["D", "Loại hình trường", "THÔNG TIN CHUNG", "sel", "Chọn trong danh sách"], ["E", "Số phân hiệu", "THÔNG TIN CHUNG", "int", "Nhập 0 nếu không có phân hiệu"], ["F", "Số điểm trường lẻ (KHÔNG tính trường chính và phân hiệu)", "THÔNG TIN CHUNG", "int", "Chỉ kê điểm trường lẻ; trường chính và phân hiệu đã tính riêng"], ["G", "Tổng số điểm trường (tự cộng: 1 trường chính + số phân hiệu + số điểm lẻ)", "THÔNG TIN CHUNG", "calc", "Tự tính – không nhập"], ["H", "Số lớp", "LỚP HỌC", "int", ""], ["I", "Số lớp dành cho người khuyết tật (lớp chuyên biệt, KHÔNG tính trong các cột lớp trên)", "LỚP HỌC", "int", "Đ3 k4: GV theo trường KT cấp THCS (2,2/lớp); trường có lớp KT được cấp dưỡng (Đ15 k8)"], ["J", "Tổng số học sinh", "ĐIỀU KIỆN KHÁC", "int", ""], ["K", "Có tổ chức ăn, ở tập trung cho HS bán trú/nội trú (C/K)", "ĐIỀU KIỆN KHÁC", "ck", ""], ["L", "Số HS bán trú, nội trú (PTDTBT: số HS hưởng chính sách bán trú)", "ĐIỀU KIỆN KHÁC", "int", ""], ["M", "Số HS khuyết tật (học hòa nhập, hoặc HS của trường KT)", "ĐIỀU KIỆN KHÁC", "int", ""], ["N", "Số điểm (trường chính, phân hiệu) có HS KT hòa nhập", "ĐIỀU KIỆN KHÁC", "int", "Chỉ dùng khi trường có phân hiệu"], ["O", "Số lượng người làm việc được giao năm 2026 (viên chức)", "HIỆN TRẠNG", "int", "Theo QĐ giao SLNLV năm 2026 của UBND xã/phường"], ["P", "Số viên chức có mặt đến 01/12/2026", "HIỆN TRẠNG", "int", ""], ["Q", "Số HĐ theo NĐ 111/NĐ 235 đang làm chuyên môn (GV, NV hỗ trợ)", "HIỆN TRẠNG", "int", "Không kể HĐ bảo vệ, phục vụ, cấp dưỡng theo khối lượng"]]}, "THTHCS": {"sheet": "TH-THCS", "title": "KÊ KHAI VÀ TÍNH ĐỊNH MỨC SỐ LƯỢNG NGƯỜI LÀM VIỆC – TRƯỜNG TH&THCS (nhiều cấp học, TT 100/2026 Đ3 k5)", "cols": [["D", "Loại hình trường", "THÔNG TIN CHUNG", "sel", "Chọn trong danh sách"], ["E", "Số phân hiệu", "THÔNG TIN CHUNG", "int", "Nhập 0 nếu không có phân hiệu"], ["F", "Số điểm trường lẻ (KHÔNG tính trường chính và phân hiệu)", "THÔNG TIN CHUNG", "int", "Chỉ kê điểm trường lẻ; trường chính và phân hiệu đã tính riêng"], ["G", "Tổng số điểm trường (tự cộng: 1 trường chính + số phân hiệu + số điểm lẻ)", "THÔNG TIN CHUNG", "calc", "Tự tính – không nhập"], ["H", "Số lớp TH học 2 buổi/ngày", "LỚP HỌC", "int", ""], ["I", "Số lớp TH học 1 buổi/ngày", "LỚP HỌC", "int", ""], ["J", "Số lớp THCS", "LỚP HỌC", "int", ""], ["K", "Số lớp dành cho người KT cấp TH (không tính trong cột lớp TH)", "LỚP HỌC", "int", "Đ3 k4: 1,65 GV/lớp"], ["L", "Số lớp dành cho người KT cấp THCS (không tính trong cột lớp THCS)", "LỚP HỌC", "int", "Đ3 k4: 2,2 GV/lớp"], ["M", "Tổng số học sinh", "ĐIỀU KIỆN KHÁC", "int", ""], ["N", "Có tổ chức ăn, ở tập trung cho HS bán trú/nội trú (C/K)", "ĐIỀU KIỆN KHÁC", "ck", ""], ["O", "Số HS bán trú, nội trú (cả 2 cấp)", "ĐIỀU KIỆN KHÁC", "int", ""], ["P", "Số HS khuyết tật (học hòa nhập, hoặc HS của trường KT)", "ĐIỀU KIỆN KHÁC", "int", ""], ["Q", "Số điểm (trường chính, phân hiệu) có HS KT hòa nhập", "ĐIỀU KIỆN KHÁC", "int", "Chỉ dùng khi trường có phân hiệu"], ["R", "Số lượng người làm việc được giao năm 2026 (viên chức)", "HIỆN TRẠNG", "int", "Theo QĐ giao SLNLV năm 2026 của UBND xã/phường"], ["S", "Số viên chức có mặt đến 01/12/2026", "HIỆN TRẠNG", "int", ""], ["T", "Số HĐ theo NĐ 111/NĐ 235 đang làm chuyên môn (GV, NV hỗ trợ)", "HIỆN TRẠNG", "int", "Không kể HĐ bảo vệ, phục vụ, cấp dưỡng theo khối lượng"]]}};
  var LOAI_HINH = ['Thường', 'PTDT bán trú', 'PTDT nội trú'];
  var LOAI_TEN = { MN: 'Mầm non, mẫu giáo', TH: 'Tiểu học', THCS: 'Trung học cơ sở', THTHCS: 'TH và THCS' };
  // cột theo vai trò trong từng loại: phân hiệu, điểm lẻ, tự cộng, có bán trú (C/K), số HS bán trú, HS khuyết tật, số điểm có HS KT, HĐ
  var KR = {
    MN: { ph: 'D', le: 'E', tong: 'F', ck: 'O', bt: 'P', kt: 'Q', ktd: 'R', ghep: ['M', 'N'], tuyChon: ['U'] },
    TH: { ph: 'E', le: 'F', tong: 'G', ck: 'L', bt: 'M', kt: 'N', ktd: 'O', tuyChon: ['R'] },
    THCS: { ph: 'E', le: 'F', tong: 'G', ck: 'K', bt: 'L', kt: 'M', ktd: 'N', tuyChon: ['Q'] },
    THTHCS: { ph: 'E', le: 'F', tong: 'G', ck: 'N', bt: 'O', kt: 'P', ktd: 'Q', tuyChon: ['T'] }
  };

  function blank(v) { return v === null || v === undefined || String(v).trim() === ''; }
  function toInt(v) {
    if (blank(v)) return null;
    var s = String(v).replace(/[\s.,]/g, '');
    return /^-?\d+$/.test(s) ? parseInt(s, 10) : NaN;
  }
  function toPct(v) {
    if (blank(v)) return null;
    var n = Number(v);
    return isNaN(n) ? NaN : Math.round(n * 100) / 100;
  }
  function normPhone(v) { return blank(v) ? '' : String(v).replace(/[\s.\-()]/g, '').replace(/^\+84/, '0'); }
  function str(v, max) { return blank(v) ? '' : String(v).trim().slice(0, max || 300); }

  // Chuẩn hóa bản ghi trước khi kiểm tra và lưu (cả hai phía làm như nhau)
  function clean(coll, r) {
    var o = { id: str(r.id, 80), xa: str(r.xa, 40) };
    var person = function () {
      o.thon = str(r.thon, 80); o.hoTen = str(r.hoTen, 100); o.namSinh = toInt(r.namSinh);
      o.gioiTinh = str(r.gioiTinh, 5); o.dangVien = r.dangVien === true || r.dangVien === 'x' || r.dangVien === 'X';
      o.trinhDo = str(r.trinhDo, 200); o.ngheNghiep = str(r.ngheNghiep, 200); o.kiemNhiem = str(r.kiemNhiem, 200);
      o.sdt = normPhone(r.sdt); o.ghiChu = str(r.ghiChu, 300);
    };
    if (coll === 'thon') {
      o.ten = str(r.ten, 150); o.stt = toInt(r.stt); o.soHo = toInt(r.soHo); o.soDaiDien = toInt(r.soDaiDien);
      o.mapX = toPct(r.mapX); o.mapY = toPct(r.mapY);  // vị trí trên bản đồ của xã (% chiều rộng, chiều cao ảnh)
    } else if (coll === 'truong') {
      o.ten = str(r.ten, 200); o.stt = toInt(r.stt); o.loai = str(r.loai, 10); o.ghiChu = str(r.ghiChu, 500);
      o.goc = r.goc || null; o.tam = Array.isArray(r.tam) ? r.tam.slice(0, 30) : []; o.cu = r.cu || null;
      o.daRS = r.daRS === true; o.kk = {};
      var sch = KK[o.loai];
      if (sch) sch.cols.forEach(function (c) {
        var v = (r.kk || {})[c[0]];
        if (c[3] === 'int') o.kk[c[0]] = toInt(v);
        else if (c[3] === 'ck' || c[3] === 'sel') o.kk[c[0]] = blank(v) ? '' : String(v).trim().toUpperCase() === 'C' || String(v).trim().toUpperCase() === 'K' ? String(v).trim().toUpperCase() : String(v).trim();
      });
    } else if (coll === 'pl1') {
      person(); o.cd = str(r.cd, 5); o.taiCu = str(r.taiCu, 10);
      o.hinhThuc = str(r.hinhThuc, 60); o.soTanThanh = toInt(r.soTanThanh);
    } else if (coll === 'pl2') {
      person(); o.chucDanh = str(r.chucDanh, 120); o.stt = toInt(r.stt);
    } else if (coll === 'pl3') {
      o.thon = str(r.thon, 80); o.tinhTrang = str(r.tinhTrang, 60); o.nguyenNhan = str(r.nguyenNhan, 500);
      o.lamThoi = str(r.lamThoi, 300); o.duKien = str(r.duKien, 300); o.deXuat = str(r.deXuat, 500);
    } else if (coll === 'ttxa') {
      o.nguoiLap = str(r.nguoiLap, 100); o.chucVu = str(r.chucVu, 100); o.sdt = normPhone(r.sdt);
      o.hoanThanh = r.hoanThanh === true; o.ghiChu = str(r.ghiChu, 500);
    }
    return o;
  }

  function nonNeg(errs, f, label, v) {
    if (v === null) return;
    if (isNaN(v)) errs.push({ f: f, msg: label + ': phải là số nguyên' });
    else if (v < 0) errs.push({ f: f, msg: label + ': không được âm' });
  }
  function checkPerson(errs, r) {
    if (blank(r.hoTen)) errs.push({ f: 'hoTen', msg: 'Họ và tên: bắt buộc nhập' });
    if (r.namSinh === null) errs.push({ f: 'namSinh', msg: 'Năm sinh: bắt buộc nhập' });
    else if (isNaN(r.namSinh) || r.namSinh < NAM_MIN || r.namSinh > NAM_CHOT - TUOI_MIN)
      errs.push({ f: 'namSinh', msg: 'Năm sinh: phải từ ' + NAM_MIN + ' đến ' + (NAM_CHOT - TUOI_MIN) + ' (đủ 18 tuổi)' });
    if (GIOI.indexOf(r.gioiTinh) < 0) errs.push({ f: 'gioiTinh', msg: 'Giới tính: chọn Nam hoặc Nữ' });
    if (r.sdt && !/^0\d{9}$/.test(r.sdt)) errs.push({ f: 'sdt', msg: 'Số điện thoại: phải gồm 10 chữ số, bắt đầu bằng 0' });
  }

  /**
   * Kiểm tra một bản ghi đã chuẩn hóa. ctx = { thon: bản ghi thôn (với pl1, pl2, pl3) }.
   * Trả về mảng lỗi [{f, msg}]; rỗng là hợp lệ.
   */
  function validate(coll, r, ctx) {
    var errs = [];
    ctx = ctx || {};
    if (COLLS.indexOf(coll) < 0) return [{ f: '', msg: 'Loại dữ liệu không hợp lệ' }];
    if (!r.id) errs.push({ f: 'id', msg: 'Thiếu mã bản ghi' });
    if (coll === 'thon') {
      if (blank(r.ten)) errs.push({ f: 'ten', msg: 'Tên thôn, tổ dân phố: bắt buộc nhập' });
      nonNeg(errs, 'soHo', 'Quy mô hộ gia đình', r.soHo);
      nonNeg(errs, 'soDaiDien', 'Tổng số đại diện hộ gia đình', r.soDaiDien);
      [['mapX', r.mapX], ['mapY', r.mapY]].forEach(function (p) {
        if (p[1] !== null && (isNaN(p[1]) || p[1] < 0 || p[1] > 100)) errs.push({ f: p[0], msg: 'Vị trí trên bản đồ không hợp lệ' });
      });
    } else if (coll === 'truong') {
      if (blank(r.ten)) errs.push({ f: 'ten', msg: 'Tên trường: bắt buộc nhập' });
      var sc = KK[r.loai], kr = KR[r.loai];
      if (!sc) { errs.push({ f: 'loai', msg: 'Loại trường không hợp lệ' }); return errs; }
      var lab = function (col) { for (var x = 0; x < sc.cols.length; x++) if (sc.cols[x][0] === col) return sc.cols[x][1].replace(/\s*\(.*$/, ''); return col; };
      var k = r.kk;
      sc.cols.forEach(function (c) {
        var col = c[0], v = k[col];
        if (c[3] === 'int') nonNeg(errs, col, lab(col), v);
        if (c[3] === 'ck' && v && v !== 'C' && v !== 'K') errs.push({ f: col, msg: lab(col) + ': ghi C (có) hoặc K (không)' });
        if (c[3] === 'sel' && v && LOAI_HINH.indexOf(v) < 0) errs.push({ f: col, msg: lab(col) + ': chọn trong danh sách' });
        // xác nhận đã rà soát: các ô phải được nhập (được nhập 0); ô điều kiện xét bên dưới
        if (r.daRS && c[3] !== 'calc' && (v === null || v === '') && col !== kr.bt && col !== kr.ktd && kr.tuyChon.indexOf(col) < 0)
          errs.push({ f: col, msg: lab(col) + ': cần nhập trước khi xác nhận đã rà soát (không có thì ghi 0' + (c[3] === 'ck' ? ', hoặc K' : '') + ')' });
      });
      if (k[kr.ck] === 'K' && k[kr.bt] > 0) errs.push({ f: kr.bt, msg: lab(kr.bt) + ': trường không tổ chức bán trú, nội trú (K) thì không có học sinh bán trú' });
      if (r.daRS && k[kr.ck] === 'C' && k[kr.bt] === null) errs.push({ f: kr.bt, msg: lab(kr.bt) + ': cần nhập vì trường có tổ chức bán trú, nội trú' });
      if (k[kr.kt] > 0 && !(k[kr.ktd] > 0)) errs.push({ f: kr.ktd, msg: lab(kr.ktd) + ': có học sinh khuyết tật thì phải có ít nhất 1 điểm' });
      if (k[kr.ktd] > 1 + (k[kr.ph] || 0)) errs.push({ f: kr.ktd, msg: lab(kr.ktd) + ': không vượt quá 1 trường chính + số phân hiệu (' + (1 + (k[kr.ph] || 0)) + ')' });
      if (kr.ghep && k[kr.ghep[1]] > (k[kr.ghep[0]] || 0)) errs.push({ f: kr.ghep[1], msg: 'Số nhóm/lớp ghép không vượt quá số nhóm/lớp ở điểm trường chỉ có 01 nhóm/lớp' });
    } else if (coll === 'pl1' || coll === 'pl2') {
      if (!r.thon) errs.push({ f: 'thon', msg: 'Thiếu thôn, tổ dân phố' });
      if (coll === 'pl1' && !CD1.some(function (c) { return c.ma === r.cd; })) errs.push({ f: 'cd', msg: 'Chức danh không hợp lệ' });
      if (coll === 'pl2' && blank(r.chucDanh)) errs.push({ f: 'chucDanh', msg: 'Chức danh: bắt buộc nhập' });
      checkPerson(errs, r);
      if (coll === 'pl1') {
        if (r.taiCu && TAI_CU.indexOf(r.taiCu) < 0) errs.push({ f: 'taiCu', msg: 'Tái cử / Mới: chọn trong danh sách' });
        if (r.hinhThuc && HINH_THUC.indexOf(r.hinhThuc) < 0) errs.push({ f: 'hinhThuc', msg: 'Hình thức bầu: chọn trong danh sách' });
        nonNeg(errs, 'soTanThanh', 'Số đại diện hộ tán thành', r.soTanThanh);
        var tong = ctx.thon ? ctx.thon.soHo : null;   // tỷ lệ tán thành tính theo quy mô hộ gia đình
        if (r.soTanThanh > 0 && tong !== null && tong !== undefined && r.soTanThanh > tong)
          errs.push({ f: 'soTanThanh', msg: 'Số tán thành (' + r.soTanThanh + ') lớn hơn quy mô hộ gia đình của thôn (' + tong + ' hộ)' });
      }
    } else if (coll === 'pl3') {
      if (!r.thon) errs.push({ f: 'thon', msg: 'Thiếu thôn, tổ dân phố' });
      if (TINH_TRANG.indexOf(r.tinhTrang) < 0) errs.push({ f: 'tinhTrang', msg: 'Tình trạng: chọn trong danh sách' });
      if (r.tinhTrang === 'Lâm thời' && blank(r.lamThoi)) errs.push({ f: 'lamThoi', msg: 'Lâm thời: nhập người được chỉ định' });
    } else if (coll === 'ttxa') {
      if (r.sdt && !/^0\d{9}$/.test(r.sdt)) errs.push({ f: 'sdt', msg: 'Số điện thoại: phải gồm 10 chữ số, bắt đầu bằng 0' });
      if (r.hoanThanh && (blank(r.nguoiLap) || blank(r.sdt))) errs.push({ f: 'nguoiLap', msg: 'Xác nhận hoàn thành: cần nhập người lập biểu và số điện thoại' });
    }
    return errs;
  }

  function tongDiem(r) { var kr = KR[r.loai], k = r.kk || {}; return kr ? 1 + (k[kr.ph] || 0) + (k[kr.le] || 0) : null; }
  function tyLe(r, thon) {
    var t = thon && thon.soHo;
    return t > 0 && r && r.soTanThanh !== null && r.soTanThanh !== undefined ? r.soTanThanh / t : null;
  }

  return { NAM_CHOT: NAM_CHOT, CD1: CD1, CD2: CD2, HINH_THUC: HINH_THUC, TINH_TRANG: TINH_TRANG, GIOI: GIOI, TAI_CU: TAI_CU,
    COLLS: COLLS, KK: KK, KR: KR, LOAI_HINH: LOAI_HINH, LOAI_TEN: LOAI_TEN, tongDiem: tongDiem, clean: clean, validate: validate, tyLe: tyLe, toInt: toInt, blank: blank };
})();
