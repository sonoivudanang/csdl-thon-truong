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
      o.ten = str(r.ten, 200); o.stt = toInt(r.stt); o.goc = r.goc || null; o.ghiChu = str(r.ghiChu, 300);
      o.rs = {};
      ['phanHieu', 'diemTruong', 'soLop', 'soHS', 'nguoiLV', 'lopNT', 'lopMG', 'lopTH', 'lopTHCS'].forEach(function (k) { o.rs[k] = toInt((r.rs || {})[k]); });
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
      var L = { phanHieu: 'Số phân hiệu', diemTruong: 'Số điểm trường', soLop: 'Số lớp', soHS: 'Số học sinh', nguoiLV: 'Số người làm việc được giao',
        lopNT: 'Số lớp nhà trẻ', lopMG: 'Số lớp mẫu giáo', lopTH: 'Số lớp tiểu học', lopTHCS: 'Số lớp THCS' };
      for (var k in L) nonNeg(errs, k, L[k], r.rs[k]);
      if (r.rs.soLop === null) errs.push({ f: 'soLop', msg: 'Số lớp: bắt buộc nhập' });
      if (r.rs.soHS === null) errs.push({ f: 'soHS', msg: 'Số học sinh: bắt buộc nhập' });
      if (r.rs.soLop === 0 && r.rs.soHS > 0) errs.push({ f: 'soLop', msg: 'Số lớp bằng 0 nhưng có học sinh' });
      var tach = loaiTach(r.ten);
      if (tach) {
        var a = r.rs[tach[0]], b = r.rs[tach[1]];
        if ((a !== null || b !== null) && r.rs.soLop !== null && (a || 0) + (b || 0) !== r.rs.soLop)
          errs.push({ f: tach[0], msg: 'Số lớp tách (' + (a || 0) + ' + ' + (b || 0) + ') không khớp tổng số lớp ' + r.rs.soLop });
      }
    } else if (coll === 'pl1' || coll === 'pl2') {
      if (!r.thon) errs.push({ f: 'thon', msg: 'Thiếu thôn, tổ dân phố' });
      if (coll === 'pl1' && !CD1.some(function (c) { return c.ma === r.cd; })) errs.push({ f: 'cd', msg: 'Chức danh không hợp lệ' });
      if (coll === 'pl2' && blank(r.chucDanh)) errs.push({ f: 'chucDanh', msg: 'Chức danh: bắt buộc nhập' });
      checkPerson(errs, r);
      if (coll === 'pl1') {
        if (r.taiCu && TAI_CU.indexOf(r.taiCu) < 0) errs.push({ f: 'taiCu', msg: 'Tái cử / Mới: chọn trong danh sách' });
        if (r.hinhThuc && HINH_THUC.indexOf(r.hinhThuc) < 0) errs.push({ f: 'hinhThuc', msg: 'Hình thức bầu: chọn trong danh sách' });
        nonNeg(errs, 'soTanThanh', 'Số đại diện hộ tán thành', r.soTanThanh);
        var tong = ctx.thon ? ctx.thon.soDaiDien : null;
        if (r.soTanThanh > 0 && tong !== null && tong !== undefined && r.soTanThanh > tong)
          errs.push({ f: 'soTanThanh', msg: 'Số tán thành (' + r.soTanThanh + ') lớn hơn tổng số đại diện hộ gia đình (' + tong + ')' });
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

  // Trường mầm non / liên cấp cần tách số lớp: trả về cặp trường dữ liệu
  function loaiTach(ten) {
    var t = String(ten || '').toLowerCase();
    if (/mầm non/.test(t)) return ['lopNT', 'lopMG'];
    if (/(th|tiểu học)\s*(và|-|&)\s*(thcs|trung học cơ sở)|liên cấp/.test(t)) return ['lopTH', 'lopTHCS'];
    return null;
  }
  function tyLe(r, thon) {
    var t = thon && thon.soDaiDien;
    return t > 0 && r && r.soTanThanh !== null && r.soTanThanh !== undefined ? r.soTanThanh / t : null;
  }

  return { NAM_CHOT: NAM_CHOT, CD1: CD1, CD2: CD2, HINH_THUC: HINH_THUC, TINH_TRANG: TINH_TRANG, GIOI: GIOI, TAI_CU: TAI_CU,
    COLLS: COLLS, clean: clean, validate: validate, loaiTach: loaiTach, tyLe: tyLe, toInt: toInt, blank: blank };
})();
