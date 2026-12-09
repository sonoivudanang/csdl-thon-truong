/**
 * CSDL THÔN, TỔ DÂN PHỐ VÀ TRƯỜNG HỌC – 10 XÃ, PHƯỜNG (Sở Nội vụ TP Đà Nẵng)
 * Máy chủ Google Apps Script (chỉ là API lưu dữ liệu vào Google Drive). Giao diện ở GitHub Pages.
 * File Code.gs này được ghép từ Code.gs, Rules.gs, Core.gs, Seed.gs bằng src/build.py.
 *
 * Lần đầu: chạy hàm caiDat() trong trình soạn thảo (cấp quyền Drive, Sheets), xem Nhật ký thực thi để lấy MÃ SỞ.
 * Mã từng xã xem trong giao diện (đăng nhập bằng mã Sở → mục "Link các xã").
 * Không ghi mã vào mã nguồn: mã nằm trong Script Properties.
 */
var DATA_FOLDER = 'CSDL_ThonTDP_10xa';
var DATA_FILE = 'csdl_thon_tdp_10xa.json';
var BACKUP_KEEP = 30;
var P = PropertiesService.getScriptProperties();

/* ---------------- lưu trữ ---------------- */
function folder_() {
  var id = P.getProperty('FOLDER_ID');
  if (id) try { return DriveApp.getFolderById(id); } catch (e) { }
  var f = DriveApp.createFolder(DATA_FOLDER);
  P.setProperty('FOLDER_ID', f.getId());
  return f;
}
function dataFile_() {
  var id = P.getProperty('FILE_ID');
  if (id) try { return DriveApp.getFileById(id); } catch (e) { }
  var f = folder_().createFile(DATA_FILE, JSON.stringify(Core.emptyDb(SEED)), 'application/json');
  P.setProperty('FILE_ID', f.getId());
  return f;
}
function readDb_() {
  var db = JSON.parse(dataFile_().getBlob().getDataAsString('UTF-8'));
  if (Core.migrate(db, SEED)) writeDb_(db);   // chuyển phần trường học sang mẫu TT 100 (một lần)
  return db;
}
function writeDb_(db) {
  var content = JSON.stringify(db);
  dataFile_().setContent(content);
  backup_(content);
}
function backup_(content) {
  var root = folder_(), it = root.getFoldersByName('SaoLuu');
  var bk = it.hasNext() ? it.next() : root.createFolder('SaoLuu');
  var name = 'saoluu_' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') + '.json';
  var old = bk.getFilesByName(name);
  if (old.hasNext()) old.next().setContent(content); else bk.createFile(name, content, 'application/json');
  var files = [], all = bk.getFiles();
  while (all.hasNext()) files.push(all.next());
  files.sort(function (a, b) { return b.getName().localeCompare(a.getName()); });
  files.slice(BACKUP_KEEP).forEach(function (f) { f.setTrashed(true); });
}

/* ---------------- mã truy cập ---------------- */
function newKey_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 20); }
function keys_() { return JSON.parse(P.getProperty('KEYS') || '{}'); }   // { maXa: key }
function roleOf_(key) {
  key = String(key || '');
  if (key.length < 12) return null;
  if (key === P.getProperty('ADMIN_KEY')) return { role: 'admin', xa: null };
  var k = keys_();
  for (var xa in k) if (k[xa] === key) return { role: 'xa', xa: xa };
  return null;
}

/** Chạy một lần sau khi dán mã: tạo file dữ liệu, mã Sở và mã 10 xã. */
function caiDat() {
  dataFile_();
  if (!P.getProperty('ADMIN_KEY')) P.setProperty('ADMIN_KEY', newKey_());
  var k = keys_();
  SEED.xa.forEach(function (x) { if (!k[x.ma]) k[x.ma] = newKey_(); });
  P.setProperty('KEYS', JSON.stringify(k));
  Logger.log('MÃ SỞ NỘI VỤ (giữ kín): ' + P.getProperty('ADMIN_KEY'));
  Logger.log('Thư mục dữ liệu: ' + folder_().getUrl());
}
/** Đổi mã Sở khi nghi bị lộ (mã xã giữ nguyên). */
function doiMaSo() { P.setProperty('ADMIN_KEY', newKey_()); Logger.log('MÃ SỞ MỚI: ' + P.getProperty('ADMIN_KEY')); }

/* ---------------- API (giao diện nằm trên GitHub Pages) ---------------- */
var APP_URL = 'https://sonoivudanang.github.io/csdl-thon-truong/';
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  var p = e.parameter || {};
  if (p.action === 'load') {
    var who = roleOf_(p.k);
    if (!who) return json_({ ok: false, error: 'Mã truy cập không đúng hoặc đã bị đổi. Liên hệ Sở Nội vụ để nhận link mới.' });
    return json_({ ok: true, state: Core.view(readDb_(), who.role, who.xa) });
  }
  var url = APP_URL + (p.k ? '?k=' + encodeURIComponent(String(p.k).slice(0, 40)) : '');
  return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">Máy chủ CSDL thôn, TDP đang chạy. Mở cổng nhập liệu: <a target="_top" href="' + url + '">' + APP_URL + '</a></p>');
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Dữ liệu gửi lên không đọc được' }); }
  var who = roleOf_(req.k);
  if (!who) return json_({ ok: false, error: 'Mã truy cập không đúng hoặc đã bị đổi.' });

  if (req.action === 'save') {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) return json_({ ok: false, error: 'Máy chủ đang bận, vui lòng bấm Lưu lại sau ít giây.' });
    try {
      var db = readDb_();
      var res = Core.apply(db, req.ops, who.role, who.xa, who.role === 'admin' ? 'Sở Nội vụ' : who.xa);
      if (!res.ok) return json_({ ok: false, errors: res.errors });
      writeDb_(db);
      return json_({ ok: true, state: Core.view(db, who.role, who.xa) });
    } catch (err) {
      return json_({ ok: false, error: 'Lỗi máy chủ: ' + err });
    } finally { lock.releaseLock(); }
  }

  if (who.role !== 'admin') return json_({ ok: false, error: 'Chức năng chỉ dành cho Sở Nội vụ' });
  if (req.action === 'keys') return json_({ ok: true, keys: keys_() });
  if (req.action === 'resetKey') {
    var k = keys_();
    if (!k[req.xa]) return json_({ ok: false, error: 'Không có xã này' });
    k[req.xa] = newKey_(); P.setProperty('KEYS', JSON.stringify(k));
    return json_({ ok: true, keys: k });
  }
  if (req.action === 'sheet') return json_({ ok: true, url: xuatSheet_() });
  return json_({ ok: false, error: 'Chức năng không hợp lệ' });
}

/* ---------------- Google Sheet tổng hợp (Sở xem, lọc, in) ---------------- */
function xuatSheet_() {
  var db = readDb_(), id = P.getProperty('SHEET_ID'), ss = null;
  if (id) try { ss = SpreadsheetApp.openById(id); } catch (e) { }
  if (!ss) {
    ss = SpreadsheetApp.create('CSDL thôn, TDP và trường học – 10 xã (tổng hợp)');
    DriveApp.getFileById(ss.getId()).moveTo(folder_());
    P.setProperty('SHEET_ID', ss.getId());
  }
  var xaTen = {}; db.dm.xa.forEach(function (x) { xaTen[x.ma] = x.ten; });
  var thon = {}; db.data.thon.forEach(function (t) { thon[t.id] = t; });
  var cdTen = {}; R.CD1.forEach(function (c) { cdTen[c.ma] = c.ten; });
  var ord = function (a, b) {
    var xa = db.dm.xa.map(function (x) { return x.ma; });
    var ta = thon[a.thon] || {}, tb = thon[b.thon] || {};
    return xa.indexOf(a.xa) - xa.indexOf(b.xa) || (ta.stt || 0) - (tb.stt || 0) || (a.stt || 0) - (b.stt || 0) || String(a.id).localeCompare(String(b.id));
  };
  var person = function (r) { return [r.hoTen, r.namSinh, r.gioiTinh, r.dangVien ? 'x' : '', r.trinhDo, r.ngheNghiep, r.kiemNhiem]; };

  var tabs = {
    'PL I – Bí thư, Trưởng ban, Trưởng thôn': [['Xã, phường', 'Thôn, TDP', 'Tổng số đại diện hộ GĐ', 'Chức danh', 'Họ và tên', 'Năm sinh', 'Giới tính', 'Đảng viên', 'Trình độ', 'Nghề nghiệp', 'Kiêm nhiệm', 'Tái cử/Mới', 'SĐT', 'Ghi chú', 'Hình thức bầu', 'Số ĐD tán thành', 'Tỷ lệ tán thành', 'Cập nhật']]
      .concat(db.data.pl1.slice().sort(ord).map(function (r) {
        var t = thon[r.thon] || {};
        return [xaTen[r.xa], t.ten, t.soDaiDien, cdTen[r.cd]].concat(person(r), [r.taiCu, r.sdt, r.ghiChu, r.hinhThuc, r.soTanThanh, R.tyLe(r, t), r.capNhat]);
      })),
    'PL II – Phó, người tham gia': [['Xã, phường', 'Thôn, TDP', 'Chức danh', 'Họ và tên', 'Năm sinh', 'Giới tính', 'Đảng viên', 'Trình độ', 'Nghề nghiệp', 'Kiêm nhiệm', 'SĐT', 'Ghi chú', 'Cập nhật']]
      .concat(db.data.pl2.slice().sort(ord).map(function (r) {
        return [xaTen[r.xa], (thon[r.thon] || {}).ten, r.chucDanh].concat(person(r), [r.sdt, r.ghiChu, r.capNhat]);
      })),
    'PL III – Chưa bầu, lâm thời': [['Xã, phường', 'Thôn, TDP', 'Tình trạng', 'Nguyên nhân', 'Người được chỉ định lâm thời', 'Dự kiến thời gian bầu / bầu lại', 'Đề xuất, kiến nghị', 'Cập nhật']]
      .concat(db.data.pl3.slice().sort(ord).map(function (r) {
        return [xaTen[r.xa], (thon[r.thon] || {}).ten, r.tinhTrang, r.nguyenNhan, r.lamThoi, r.duKien, r.deXuat, r.capNhat];
      })),
    'Thôn, TDP': [['Xã, phường', 'STT', 'Thôn, TDP', 'Quy mô hộ GĐ', 'Tổng số đại diện hộ GĐ']]
      .concat(db.data.thon.slice().sort(function (a, b) { return ord({ xa: a.xa, thon: a.id }, { xa: b.xa, thon: b.id }); })
        .map(function (t) { return [xaTen[t.xa], t.stt, t.ten, t.soHo, t.soDaiDien]; }))
  };
  Object.keys(R.KK).forEach(function (L) {   // mỗi loại trường một tab, cột theo mẫu TT 100
    var sc = R.KK[L];
    tabs['Trường ' + sc.sheet] = [['Xã, phường', 'Tên trường'].concat(sc.cols.map(function (c) { return '(' + c[0] + ') ' + c[1]; }), ['Đã rà soát', 'Ghi chú', 'Cập nhật'])]
      .concat(db.data.truong.filter(function (r) { return r.loai === L; }).sort(ord).map(function (r) {
        return [xaTen[r.xa], r.ten].concat(sc.cols.map(function (c) { return c[3] === 'calc' ? R.tongDiem(r) : r.kk[c[0]]; }), [r.daRS ? 'x' : '', r.ghiChu, r.capNhat]);
      }));
  });
  ['Trường – rà soát'].forEach(function (n) { var old = ss.getSheetByName(n); if (old) ss.deleteSheet(old); });
  Object.keys(tabs).forEach(function (name) {
    var rows = tabs[name].map(function (r) { return r.map(function (v) { return v === null || v === undefined ? '' : v; }); });
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.clear();
    sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    sh.getRange(1, 1, 1, rows[0].length).setFontWeight('bold').setBackground('#d9e2f3').setWrap(true);
    sh.setFrozenRows(1);
  });
  var s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Trang tính1');
  if (s1 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  return ss.getUrl();
}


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

  function tongDiem(r) { var kr = KR[r.loai], k = r.kk || {}; return kr ? 1 + (k[kr.ph] || 0) + (k[kr.le] || 0) : null; }
  function tyLe(r, thon) {
    var t = thon && thon.soDaiDien;
    return t > 0 && r && r.soTanThanh !== null && r.soTanThanh !== undefined ? r.soTanThanh / t : null;
  }

  return { NAM_CHOT: NAM_CHOT, CD1: CD1, CD2: CD2, HINH_THUC: HINH_THUC, TINH_TRANG: TINH_TRANG, GIOI: GIOI, TAI_CU: TAI_CU,
    COLLS: COLLS, KK: KK, KR: KR, LOAI_HINH: LOAI_HINH, LOAI_TEN: LOAI_TEN, tongDiem: tongDiem, clean: clean, validate: validate, tyLe: tyLe, toInt: toInt, blank: blank };
})();


/**
 * XỬ LÝ DỮ LIỆU THUẦN (không đụng Drive) – dùng chung cho máy chủ và chế độ chạy thử trên trình duyệt.
 * db = { rev, updated, dm: { xa: [] }, data: { thon, truong, pl1, pl2, pl3, ttxa } }
 */
var Core = (function () {
  function emptyDb(seed) {
    var db = { rev: 0, updated: new Date().toISOString(), dm: { xa: seed.xa }, data: {} };
    R.COLLS.forEach(function (c) { db.data[c] = []; });
    seed.thon.forEach(function (t) { db.data.thon.push(R.clean('thon', t)); });
    seedTruong(db, seed);
    return db;
  }
  // Danh sách trường theo mẫu TT 100: số liệu trong file mẫu là số đầu kỳ (goc), xã rà soát sửa trực tiếp (kk)
  function seedTruong(db, seed) {
    db.data.truong = seed.truong.map(function (t) {
      var r = R.clean('truong', t); r.goc = JSON.parse(JSON.stringify(r.kk)); r.tam = t.tam || []; return r;
    });
    db.migr = db.migr || {}; db.migr.tt100 = 1;
  }
  /**
   * Chuyển dữ liệu trường học kiểu cũ sang mẫu TT 100 (chạy một lần khi máy chủ đọc dữ liệu).
   * Bản ghi cũ được cất nguyên vào db.truongCu; số liệu xã đã nhập (phân hiệu, điểm trường, số học sinh,
   * số người làm việc) được chép sang trường trùng tên và ghi lại ở r.cu để xã đối chiếu.
   */
  function migrate(db, seed) {
    if (db.migr && db.migr.tt100) return false;
    var cu = db.data.truong || [];
    db.truongCu = (db.truongCu || []).concat(cu);
    seedTruong(db, seed);
    var norm = function (s) { return String(s || '').toLowerCase().replace(/tiểu học/g, 'th').replace(/\s+/g, ' ').trim(); };
    var MAP = { MN: { phanHieu: 'D', diemTruong: 'E', nguoiLV: 'S' }, TH: { phanHieu: 'E', diemTruong: 'F', soHS: 'K', nguoiLV: 'P' },
      THCS: { phanHieu: 'E', diemTruong: 'F', soHS: 'J', nguoiLV: 'O' }, THTHCS: { phanHieu: 'E', diemTruong: 'F', soHS: 'M', nguoiLV: 'R' } };
    cu.forEach(function (o) {
      var rs = o.rs || {};
      if (!Object.keys(rs).some(function (k) { return rs[k] !== null && rs[k] !== undefined; })) return;
      var t = db.data.truong.filter(function (x) { return x.xa === o.xa && norm(x.ten) === norm(o.ten); })[0];
      if (!t) return;
      var m = MAP[t.loai];
      Object.keys(m).forEach(function (k) { if (rs[k] !== null && rs[k] !== undefined) t.kk[m[k]] = rs[k]; });
      t.cu = { rs: rs, capNhat: o.capNhat };
      t.capNhat = o.capNhat; t.nguoi = o.nguoi;
    });
    return true;
  }

  // Phần dữ liệu một vai trò được xem: Sở xem tất cả, xã chỉ xem xã mình
  function view(db, role, xa) {
    var out = { rev: db.rev, updated: db.updated, role: role, xa: xa || null,
      dm: { xa: role === 'admin' ? db.dm.xa : db.dm.xa.filter(function (x) { return x.ma === xa; }) }, data: {} };
    R.COLLS.forEach(function (c) {
      out.data[c] = role === 'admin' ? db.data[c] : db.data[c].filter(function (r) { return r.xa === xa; });
    });
    return out;
  }

  function find(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return i; return -1; }

  /**
   * Áp dụng một lô thay đổi: kiểm tra hết rồi mới ghi (có lỗi thì không ghi gì).
   * ops = [{ coll, type: 'put' | 'del', rec }]
   * Trả về { ok, errors: [{ i, ten, errs }] }
   */
  function apply(db, ops, role, xa, who) {
    var errors = [], todo = [];
    if (!Array.isArray(ops) || !ops.length) return { ok: false, errors: [{ i: -1, ten: '', errs: [{ msg: 'Không có thay đổi' }] }] };
    if (ops.length > 500) return { ok: false, errors: [{ i: -1, ten: '', errs: [{ msg: 'Quá nhiều thay đổi trong một lần lưu' }] }] };
    // thôn mới/đổi trong cùng lô (để PL I kiểm tra số tán thành theo số đại diện vừa nhập)
    var pendingThon = {};
    ops.forEach(function (op) { if (op && op.coll === 'thon' && op.type === 'put' && op.rec) pendingThon[op.rec.id] = R.clean('thon', op.rec); });

    ops.forEach(function (op, i) {
      var bad = function (msg, ten) { errors.push({ i: i, ten: ten || '', errs: [{ msg: msg }] }); };
      if (!op || R.COLLS.indexOf(op.coll) < 0 || !op.rec || (op.type !== 'put' && op.type !== 'del')) return bad('Thao tác không hợp lệ');
      var arr = db.data[op.coll], idx = find(arr, op.rec.id), old = idx >= 0 ? arr[idx] : null;
      var useXa = role === 'admin' ? (op.rec.xa || (old && old.xa)) : xa;
      if (!db.dm.xa.some(function (x) { return x.ma === useXa; })) return bad('Xã, phường không hợp lệ');
      if (old && old.xa !== useXa) return bad('Bản ghi thuộc xã, phường khác');

      if (op.type === 'del') {
        if (!old) return; // đã xóa rồi
        if (op.coll === 'truong' && old.goc && role !== 'admin') return bad('Trường có trong danh sách gốc: không xóa; nếu đã sáp nhập, giải thể thì ghi vào ô Ghi chú', old.ten);
        todo.push({ op: op, idx: idx });
        return;
      }
      var rec = R.clean(op.coll, op.rec);
      rec.xa = useXa;
      if (op.coll === 'truong') {
        // số liệu đầu kỳ, ô tạm tính và số liệu cũ do máy chủ giữ; trường đã có thì không đổi loại
        rec.goc = old ? old.goc : null; rec.tam = old ? old.tam : []; rec.cu = old ? old.cu : null;
        if (old) rec.loai = old.loai;
      }
      var thon = null;
      if (op.coll === 'pl1' || op.coll === 'pl2' || op.coll === 'pl3') {
        thon = pendingThon[rec.thon] || db.data.thon[find(db.data.thon, rec.thon)];
        if (!thon || thon.xa !== useXa) return bad('Thôn, tổ dân phố không thuộc xã, phường này', rec.hoTen);
        if (op.coll === 'pl1' && rec.id !== rec.thon + '|' + rec.cd) return bad('Mã bản ghi Phụ lục I không hợp lệ', rec.hoTen);
        if (op.coll === 'pl3' && rec.id !== rec.thon) return bad('Mã bản ghi Phụ lục III không hợp lệ');
      }
      if (op.coll === 'ttxa' && rec.id !== useXa) return bad('Mã bản ghi không hợp lệ');
      var errs = R.validate(op.coll, rec, { thon: thon });
      if (errs.length) return errors.push({ i: i, ten: rec.hoTen || rec.ten || '', errs: errs });
      rec.capNhat = new Date().toISOString();
      rec.nguoi = who || role;
      todo.push({ op: op, rec: rec });
    });
    if (errors.length) return { ok: false, errors: errors };

    todo.forEach(function (t) {
      var arr = db.data[t.op.coll];
      if (t.op.type === 'del') {
        var i = find(arr, t.op.rec.id);
        if (i < 0) return;
        var gone = arr.splice(i, 1)[0];
        if (t.op.coll === 'thon') ['pl1', 'pl2', 'pl3'].forEach(function (c) {
          db.data[c] = db.data[c].filter(function (r) { return r.thon !== gone.id; });
        });
      } else {
        var j = find(arr, t.rec.id);
        if (j >= 0) arr[j] = t.rec; else arr.push(t.rec);
      }
    });
    db.rev = (db.rev || 0) + 1;
    db.updated = new Date().toISOString();
    return { ok: true, errors: [] };
  }

  return { emptyDb: emptyDb, view: view, apply: apply, migrate: migrate };
})();


/** Danh mục ban đầu: 10 xã, phường; 141 thôn, TDP (file ds thôn.TDP theo từng xã, vị trí theo bản đồ hành chính); 32 trường theo mẫu kê khai TT 100/2026 (file Ra_soat_dia_phuong.xlsx). */
var SEED = {"xa": [{"ma": "XA_ANHAI", "ten": "Phường An Hải"}, {"ma": "XA_SONTRA", "ten": "Phường Sơn Trà"}, {"ma": "XA_TAYGIANG", "ten": "Xã Tây Giang"}, {"ma": "XA_HUNGSON", "ten": "Xã Hùng Sơn"}, {"ma": "XA_KHAMDUC", "ten": "Xã Khâm Đức"}, {"ma": "XA_AVUONG", "ten": "Xã Avương"}, {"ma": "XA_PHUOCTHANH", "ten": "Xã Phước Thành"}, {"ma": "XA_PHUOCHIEP", "ten": "Xã Phước Hiệp"}, {"ma": "XA_PHUOCCHANH", "ten": "Xã Phước Chánh"}, {"ma": "XA_PHUOCNANG", "ten": "Xã Phước Năng"}], "thon": [{"id": "anhai-t01", "xa": "XA_ANHAI", "stt": 1, "ten": "Tổ dân phố Phước Trường", "soHo": 497, "mapX": 65.38, "mapY": 33.19}, {"id": "anhai-t02", "xa": "XA_ANHAI", "stt": 2, "ten": "Tổ dân phố Mỹ Thạnh", "soHo": 450, "mapX": 63.58, "mapY": 49.98}, {"id": "anhai-t03", "xa": "XA_ANHAI", "stt": 3, "ten": "Tổ dân phố Mỹ Hiệp", "soHo": 547, "mapX": 66.29, "mapY": 64.82}, {"id": "anhai-t04", "xa": "XA_ANHAI", "stt": 4, "ten": "Tổ dân phố Mỹ An", "soHo": 462, "mapX": 57.99, "mapY": 55.82}, {"id": "anhai-t05", "xa": "XA_ANHAI", "stt": 5, "ten": "Tổ dân phố Mỹ Khê", "soHo": 521, "mapX": null, "mapY": null}, {"id": "anhai-t06", "xa": "XA_ANHAI", "stt": 6, "ten": "Tổ dân phố Mỹ Quang", "soHo": 529, "mapX": 55.17, "mapY": 67.06}, {"id": "anhai-t07", "xa": "XA_ANHAI", "stt": 7, "ten": "Tổ dân phố Mỹ Tân", "soHo": 628, "mapX": 66.08, "mapY": 71.42}, {"id": "anhai-t08", "xa": "XA_ANHAI", "stt": 8, "ten": "Tổ dân phố An Hiệp 1", "soHo": 586, "mapX": 44.17, "mapY": 74.53}, {"id": "anhai-t09", "xa": "XA_ANHAI", "stt": 9, "ten": "Tổ dân phố An Hiệp 2", "soHo": 542, "mapX": 49.11, "mapY": 74.96}, {"id": "anhai-t10", "xa": "XA_ANHAI", "stt": 10, "ten": "Tổ dân phố An Cư 4", "soHo": 594, "mapX": 52.2, "mapY": 73.51}, {"id": "anhai-t11", "xa": "XA_ANHAI", "stt": 11, "ten": "Tổ dân phố An Cư 5", "soHo": 609, "mapX": 58.74, "mapY": 73.72}, {"id": "anhai-t12", "xa": "XA_ANHAI", "stt": 12, "ten": "Tổ dân phố An Trung Đông 2", "soHo": 485, "mapX": 41.84, "mapY": 67.93}, {"id": "anhai-t13", "xa": "XA_ANHAI", "stt": 13, "ten": "Tổ dân phố An Trung Đông 1", "soHo": 586, "mapX": 46.95, "mapY": 67.93}, {"id": "anhai-t14", "xa": "XA_ANHAI", "stt": 14, "ten": "Tổ dân phố An Thành 2", "soHo": 623, "mapX": 38.53, "mapY": 57.73}, {"id": "anhai-t15", "xa": "XA_ANHAI", "stt": 15, "ten": "Tổ dân phố An Thành 1", "soHo": 697, "mapX": 45.77, "mapY": 59.42}, {"id": "anhai-t16", "xa": "XA_ANHAI", "stt": 16, "ten": "Tổ dân phố An Thị", "soHo": 497, "mapX": 27.77, "mapY": 54.42}, {"id": "anhai-t17", "xa": "XA_ANHAI", "stt": 17, "ten": "Tổ dân phố An Mỹ 1", "soHo": 514, "mapX": 31.92, "mapY": 57.65}, {"id": "anhai-t18", "xa": "XA_ANHAI", "stt": 18, "ten": "Tổ dân phố An Mỹ 2", "soHo": 477, "mapX": 29.43, "mapY": 61.15}, {"id": "anhai-t19", "xa": "XA_ANHAI", "stt": 19, "ten": "Tổ dân phố An Trung 1", "soHo": 670, "mapX": 34.51, "mapY": 69.48}, {"id": "anhai-t20", "xa": "XA_ANHAI", "stt": 20, "ten": "Tổ dân phố An Trung 2", "soHo": 1150, "mapX": 38.79, "mapY": 78.45}, {"id": "anhai-t21", "xa": "XA_ANHAI", "stt": 21, "ten": "Tổ dân phố An Trung 3", "soHo": 554, "mapX": 31.62, "mapY": 77.03}, {"id": "anhai-t22", "xa": "XA_ANHAI", "stt": 22, "ten": "Tổ dân phố An Nhơn 1", "soHo": 603, "mapX": 42.56, "mapY": 52.68}, {"id": "anhai-t23", "xa": "XA_ANHAI", "stt": 23, "ten": "Tổ dân phố An Nhơn 2", "soHo": 771, "mapX": 37.49, "mapY": 48.17}, {"id": "anhai-t24", "xa": "XA_ANHAI", "stt": 24, "ten": "Tổ dân phố An Đồn 2", "soHo": 644, "mapX": 40.17, "mapY": 39.79}, {"id": "anhai-t25", "xa": "XA_ANHAI", "stt": 25, "ten": "Tổ dân phố An Đồn 1", "soHo": 526, "mapX": 26.8, "mapY": 40.99}, {"id": "anhai-t26", "xa": "XA_ANHAI", "stt": 26, "ten": "Tổ dân phố An Tân 2", "soHo": 548, "mapX": 27.31, "mapY": 34.5}, {"id": "anhai-t27", "xa": "XA_ANHAI", "stt": 27, "ten": "Tổ dân phố An Tân 1", "soHo": 632, "mapX": 29.62, "mapY": 32.29}, {"id": "anhai-t28", "xa": "XA_ANHAI", "stt": 28, "ten": "Tổ dân phố An Hòa 5", "soHo": 469, "mapX": 32.23, "mapY": 25.42}, {"id": "anhai-t29", "xa": "XA_ANHAI", "stt": 29, "ten": "Tổ dân phố An Hòa 4", "soHo": 541, "mapX": 36.81, "mapY": 29.49}, {"id": "anhai-t30", "xa": "XA_ANHAI", "stt": 30, "ten": "Tổ dân phố An Hoà 3", "soHo": 533, "mapX": 40.25, "mapY": 22.2}, {"id": "anhai-t31", "xa": "XA_ANHAI", "stt": 31, "ten": "Tổ dân phố An Hòa 2", "soHo": 465, "mapX": 45.74, "mapY": 20.51}, {"id": "anhai-t32", "xa": "XA_ANHAI", "stt": 32, "ten": "Tổ dân phố An Hòa 1", "soHo": 468, "mapX": 44.54, "mapY": 16.26}, {"id": "anhai-t33", "xa": "XA_ANHAI", "stt": 33, "ten": "Tổ dân phố An Hòa 6", "soHo": 536, "mapX": 48.96, "mapY": 27.24}, {"id": "anhai-t34", "xa": "XA_ANHAI", "stt": 34, "ten": "Tổ dân phố An Hòa 7", "soHo": 488, "mapX": 58.49, "mapY": 26.42}, {"id": "anhai-t35", "xa": "XA_ANHAI", "stt": 35, "ten": "Tổ dân phố An Cư 1", "soHo": 603, "mapX": 50.53, "mapY": 34.49}, {"id": "anhai-t36", "xa": "XA_ANHAI", "stt": 36, "ten": "Tổ dân phố An Cư 2", "soHo": 491, "mapX": 54.37, "mapY": 45.21}, {"id": "anhai-t37", "xa": "XA_ANHAI", "stt": 37, "ten": "Tổ dân phố An Cư 3", "soHo": 591, "mapX": 50.1, "mapY": 53.61}, {"id": "anhai-t38", "xa": "XA_ANHAI", "stt": 38, "ten": "Tổ dân phố Chung cư An Trung", "soHo": 324, "mapX": null, "mapY": null}, {"id": "sontra-t01", "xa": "XA_SONTRA", "stt": 1, "ten": "Tổ dân phố Mân Quang 1", "soHo": 576, "mapX": 62.66, "mapY": 15.67}, {"id": "sontra-t02", "xa": "XA_SONTRA", "stt": 2, "ten": "Tổ dân phố Thành Vinh 1", "soHo": 547, "mapX": 83.97, "mapY": 25.86}, {"id": "sontra-t03", "xa": "XA_SONTRA", "stt": 3, "ten": "Tổ dân phố Thành Vinh 2", "soHo": 537, "mapX": 79.9, "mapY": 19.14}, {"id": "sontra-t04", "xa": "XA_SONTRA", "stt": 4, "ten": "Tổ dân phố Thành Vinh 3", "soHo": 492, "mapX": 73.77, "mapY": 30.19}, {"id": "sontra-t05", "xa": "XA_SONTRA", "stt": 5, "ten": "Tổ dân phố Thành Vinh 4", "soHo": 465, "mapX": 70.34, "mapY": 22.33}, {"id": "sontra-t06", "xa": "XA_SONTRA", "stt": 6, "ten": "Tổ dân phố Thành Vinh 5", "soHo": 517, "mapX": 67.58, "mapY": 28.38}, {"id": "sontra-t07", "xa": "XA_SONTRA", "stt": 7, "ten": "Tổ dân phố Thành Vinh 6", "soHo": 549, "mapX": 70.4, "mapY": 35.67}, {"id": "sontra-t08", "xa": "XA_SONTRA", "stt": 8, "ten": "Tổ dân phố Lộc Phước 1", "soHo": 500, "mapX": 68.32, "mapY": 44.38}, {"id": "sontra-t09", "xa": "XA_SONTRA", "stt": 9, "ten": "Tổ dân phố Lộc Phước 2", "soHo": 496, "mapX": 64.41, "mapY": 39.43}, {"id": "sontra-t10", "xa": "XA_SONTRA", "stt": 10, "ten": "Tổ dân phố Thọ Quang", "soHo": 473, "mapX": 59.7, "mapY": 38.19}, {"id": "sontra-t11", "xa": "XA_SONTRA", "stt": 11, "ten": "Tổ dân phố Mân Quang 2", "soHo": 456, "mapX": 49.97, "mapY": 37.19}, {"id": "sontra-t12", "xa": "XA_SONTRA", "stt": 12, "ten": "Tổ dân phố Thọ An 1", "soHo": 506, "mapX": 64.48, "mapY": 51.05}, {"id": "sontra-t13", "xa": "XA_SONTRA", "stt": 13, "ten": "Tổ dân phố Thọ An 2", "soHo": 598, "mapX": 62.49, "mapY": 47.67}, {"id": "sontra-t14", "xa": "XA_SONTRA", "stt": 14, "ten": "Tổ dân phố Quang Cư 1", "soHo": 554, "mapX": 57.95, "mapY": 50.24}, {"id": "sontra-t15", "xa": "XA_SONTRA", "stt": 15, "ten": "Tổ dân phố Nam Thọ", "soHo": 530, "mapX": 62.29, "mapY": 60.14}, {"id": "sontra-t16", "xa": "XA_SONTRA", "stt": 16, "ten": "Tổ dân phố Quang Cư 2", "soHo": 513, "mapX": 55.29, "mapY": 55.86}, {"id": "sontra-t17", "xa": "XA_SONTRA", "stt": 17, "ten": "Tổ dân phố Tân Thái", "soHo": 543, "mapX": 61.31, "mapY": 66.33}, {"id": "sontra-t18", "xa": "XA_SONTRA", "stt": 18, "ten": "Tổ dân phố Mân Lập Đông", "soHo": 501, "mapX": 53.0, "mapY": 61.43}, {"id": "sontra-t19", "xa": "XA_SONTRA", "stt": 19, "ten": "Tổ dân phố Mân Quang 3", "soHo": 450, "mapX": 48.62, "mapY": 56.24}, {"id": "sontra-t20", "xa": "XA_SONTRA", "stt": 20, "ten": "Tổ dân phố Mân Lập Tây", "soHo": 473, "mapX": 47.91, "mapY": 64.86}, {"id": "sontra-t21", "xa": "XA_SONTRA", "stt": 21, "ten": "Tổ dân phố Tân An", "soHo": 485, "mapX": 57.37, "mapY": 70.14}, {"id": "sontra-t22", "xa": "XA_SONTRA", "stt": 22, "ten": "Tổ dân phố Mân Thái", "soHo": 549, "mapX": 49.76, "mapY": 70.86}, {"id": "sontra-t23", "xa": "XA_SONTRA", "stt": 23, "ten": "Tổ dân phố Tân Thuận", "soHo": 518, "mapX": 57.88, "mapY": 81.1}, {"id": "sontra-t24", "xa": "XA_SONTRA", "stt": 24, "ten": "Tổ dân phố Tân Phú", "soHo": 500, "mapX": 49.7, "mapY": 75.86}, {"id": "sontra-t25", "xa": "XA_SONTRA", "stt": 25, "ten": "Tổ dân phố Tân Lập", "soHo": 474, "mapX": 46.6, "mapY": 79.38}, {"id": "sontra-t26", "xa": "XA_SONTRA", "stt": 26, "ten": "Tổ dân phố Cổ Mân", "soHo": 507, "mapX": 42.83, "mapY": 66.71}, {"id": "sontra-t27", "xa": "XA_SONTRA", "stt": 27, "ten": "Tổ dân phố Vũng Thùng 1", "soHo": 459, "mapX": 42.73, "mapY": 57.67}, {"id": "sontra-t28", "xa": "XA_SONTRA", "stt": 28, "ten": "Tổ dân phố Vũng Thùng 2", "soHo": 593, "mapX": 33.03, "mapY": 63.76}, {"id": "sontra-t29", "xa": "XA_SONTRA", "stt": 29, "ten": "Tổ dân phố Nại Hưng 1", "soHo": 503, "mapX": 29.19, "mapY": 64.24}, {"id": "sontra-t30", "xa": "XA_SONTRA", "stt": 30, "ten": "Tổ dân phố Nại Thịnh 2", "soHo": 570, "mapX": 29.73, "mapY": 71.19}, {"id": "sontra-t31", "xa": "XA_SONTRA", "stt": 31, "ten": "Tổ dân phố Nại Hiên Đông", "soHo": 495, "mapX": 24.71, "mapY": 76.67}, {"id": "sontra-t32", "xa": "XA_SONTRA", "stt": 32, "ten": "Tổ dân phố Nại Thịnh 1", "soHo": 521, "mapX": 37.1, "mapY": 66.86}, {"id": "sontra-t33", "xa": "XA_SONTRA", "stt": 33, "ten": "Tổ dân phố Nại Hưng 2", "soHo": 457, "mapX": 26.23, "mapY": 66.95}, {"id": "sontra-t34", "xa": "XA_SONTRA", "stt": 34, "ten": "Tổ dân phố Nại Hưng 3", "soHo": 489, "mapX": 20.84, "mapY": 61.38}, {"id": "sontra-t35", "xa": "XA_SONTRA", "stt": 35, "ten": "Tổ dân phố Vũng Thùng 3", "soHo": 572, "mapX": 27.74, "mapY": 58.1}, {"id": "sontra-t36", "xa": "XA_SONTRA", "stt": 36, "ten": "Tổ dân phố Vũng Thùng 4", "soHo": 476, "mapX": 32.19, "mapY": 54.1}, {"id": "sontra-t37", "xa": "XA_SONTRA", "stt": 37, "ten": "Tổ dân phố Nại Hưng 4", "soHo": 478, "mapX": 22.83, "mapY": 58.05}, {"id": "sontra-t38", "xa": "XA_SONTRA", "stt": 38, "ten": "Tổ dân phố Nại Hưng 5", "soHo": 454, "mapX": 23.7, "mapY": 52.52}, {"id": "sontra-t39", "xa": "XA_SONTRA", "stt": 39, "ten": "Tổ dân phố Nại Hưng 6", "soHo": 579, "mapX": 27.31, "mapY": 48.52}, {"id": "sontra-t40", "xa": "XA_SONTRA", "stt": 40, "ten": "Tổ dân phố Nại Hưng 7", "soHo": 531, "mapX": 21.25, "mapY": 45.81}, {"id": "sontra-t41", "xa": "XA_SONTRA", "stt": 41, "ten": "Tổ dân phố Nại Hưng 8", "soHo": 457, "mapX": 22.26, "mapY": 28.24}, {"id": "avuong-t01", "xa": "XA_AVUONG", "stt": 1, "ten": "Thôn Xơ Ơi", "soHo": 112, "mapX": 60.81, "mapY": 61.03}, {"id": "avuong-t02", "xa": "XA_AVUONG", "stt": 2, "ten": "Thôn Galâu", "soHo": 156, "mapX": 51.26, "mapY": 62.15}, {"id": "avuong-t03", "xa": "XA_AVUONG", "stt": 3, "ten": "Thôn Tơghêy", "soHo": 72, "mapX": 57.93, "mapY": 69.89}, {"id": "avuong-t04", "xa": "XA_AVUONG", "stt": 4, "ten": "Thôn Chơrlang", "soHo": 181, "mapX": 39.84, "mapY": 59.58}, {"id": "avuong-t05", "xa": "XA_AVUONG", "stt": 5, "ten": "Thôn Aréc", "soHo": 128, "mapX": 52.94, "mapY": 51.15}, {"id": "avuong-t06", "xa": "XA_AVUONG", "stt": 6, "ten": "Thôn Bhloóc", "soHo": 71, "mapX": 46.36, "mapY": 74.28}, {"id": "avuong-t07", "xa": "XA_AVUONG", "stt": 7, "ten": "Thôn Apát", "soHo": 101, "mapX": 54.78, "mapY": 79.55}, {"id": "avuong-t08", "xa": "XA_AVUONG", "stt": 8, "ten": "Thôn Aur", "soHo": 24, "mapX": 59.86, "mapY": 37.78}, {"id": "avuong-t09", "xa": "XA_AVUONG", "stt": 9, "ten": "Thôn Azứt", "soHo": 159, "mapX": 43.45, "mapY": 68.16}, {"id": "avuong-t10", "xa": "XA_AVUONG", "stt": 10, "ten": "Thôn Atêếp", "soHo": 72, "mapX": 34.83, "mapY": 49.32}, {"id": "avuong-t11", "xa": "XA_AVUONG", "stt": 11, "ten": "Thôn Đang", "soHo": 70, "mapX": 37.23, "mapY": 36.24}, {"id": "avuong-t12", "xa": "XA_AVUONG", "stt": 12, "ten": "Thôn Agiốc", "soHo": 218, "mapX": 37.56, "mapY": 69.71}, {"id": "hungson-t01", "xa": "XA_HUNGSON", "stt": 1, "ten": "Thôn Ch'ơm", "soHo": 210, "mapX": null, "mapY": null}, {"id": "hungson-t02", "xa": "XA_HUNGSON", "stt": 2, "ten": "Thôn Cha'nốc", "soHo": 165, "mapX": 24.82, "mapY": 41.14}, {"id": "hungson-t03", "xa": "XA_HUNGSON", "stt": 3, "ten": "Thôn Atu", "soHo": 124, "mapX": 27.35, "mapY": 53.81}, {"id": "hungson-t04", "xa": "XA_HUNGSON", "stt": 4, "ten": "Thôn Gari", "soHo": 176, "mapX": 33.99, "mapY": 57.07}, {"id": "hungson-t05", "xa": "XA_HUNGSON", "stt": 5, "ten": "Thôn Glao", "soHo": 122, "mapX": 36.77, "mapY": 78.17}, {"id": "hungson-t06", "xa": "XA_HUNGSON", "stt": 6, "ten": "Thôn Arooi", "soHo": 206, "mapX": 41.14, "mapY": 64.45}, {"id": "hungson-t07", "xa": "XA_HUNGSON", "stt": 7, "ten": "Thôn Ki'nonh", "soHo": 256, "mapX": 41.21, "mapY": 44.67}, {"id": "hungson-t08", "xa": "XA_HUNGSON", "stt": 8, "ten": "Thôn Arâng", "soHo": 271, "mapX": 50.12, "mapY": 43.22}, {"id": "hungson-t09", "xa": "XA_HUNGSON", "stt": 9, "ten": "Thôn Axan", "soHo": 177, "mapX": null, "mapY": null}, {"id": "hungson-t10", "xa": "XA_HUNGSON", "stt": 10, "ten": "Thôn Abanh", "soHo": 121, "mapX": 60.88, "mapY": 39.53}, {"id": "hungson-t11", "xa": "XA_HUNGSON", "stt": 11, "ten": "Thôn Tr'hy", "soHo": 192, "mapX": null, "mapY": null}, {"id": "hungson-t12", "xa": "XA_HUNGSON", "stt": 12, "ten": "Thôn Dầm", "soHo": 92, "mapX": 70.65, "mapY": 65.32}, {"id": "khamduc-t01", "xa": "XA_KHAMDUC", "stt": 1, "ten": "Thôn 1", "soHo": 489, "mapX": 60.67, "mapY": 74.56}, {"id": "khamduc-t02", "xa": "XA_KHAMDUC", "stt": 2, "ten": "Thôn 2", "soHo": 810, "mapX": 62.45, "mapY": 60.73}, {"id": "khamduc-t03", "xa": "XA_KHAMDUC", "stt": 3, "ten": "Thôn 3", "soHo": 346, "mapX": 64.35, "mapY": 71.25}, {"id": "khamduc-t04", "xa": "XA_KHAMDUC", "stt": 4, "ten": "Thôn 4", "soHo": 334, "mapX": 71.67, "mapY": 70.35}, {"id": "khamduc-t05", "xa": "XA_KHAMDUC", "stt": 5, "ten": "Thôn Lao Mưng", "soHo": 173, "mapX": 80.53, "mapY": 61.11}, {"id": "khamduc-t06", "xa": "XA_KHAMDUC", "stt": 6, "ten": "Thôn Lao Đu", "soHo": 202, "mapX": 50.49, "mapY": 39.49}, {"id": "phuocchanh-t01", "xa": "XA_PHUOCCHANH", "stt": 1, "ten": "Thôn Tà Dê", "soHo": 159, "mapX": 50.77, "mapY": 23.06}, {"id": "phuocchanh-t02", "xa": "XA_PHUOCCHANH", "stt": 2, "ten": "Thôn Nước Non", "soHo": 389, "mapX": 48.92, "mapY": 31.42}, {"id": "phuocchanh-t03", "xa": "XA_PHUOCCHANH", "stt": 3, "ten": "Thôn Xà Bau", "soHo": 246, "mapX": 54.98, "mapY": 39.7}, {"id": "phuocchanh-t04", "xa": "XA_PHUOCCHANH", "stt": 4, "ten": "Thôn Phước Công", "soHo": 224, "mapX": 44.73, "mapY": 50.76}, {"id": "phuochiep-t01", "xa": "XA_PHUOCHIEP", "stt": 1, "ten": "Thôn Làng Hồi", "soHo": 302, "mapX": 45.01, "mapY": 47.66}, {"id": "phuochiep-t02", "xa": "XA_PHUOCHIEP", "stt": 2, "ten": "Thôn Gia Ngàn", "soHo": 268, "mapX": 53.01, "mapY": 39.18}, {"id": "phuochiep-t03", "xa": "XA_PHUOCHIEP", "stt": 3, "ten": "Thôn Tân Hiệp", "soHo": 277, "mapX": 59.83, "mapY": 45.72}, {"id": "phuochiep-t04", "xa": "XA_PHUOCHIEP", "stt": 4, "ten": "Thôn Phước Hòa", "soHo": 231, "mapX": 32.35, "mapY": 47.66}, {"id": "phuocnang-t01", "xa": "XA_PHUOCNANG", "stt": 1, "ten": "Thôn Kong Năng", "soHo": 394, "mapX": 70.1, "mapY": 38.73}, {"id": "phuocnang-t02", "xa": "XA_PHUOCNANG", "stt": 2, "ten": "Thôn Ka Tôi", "soHo": 312, "mapX": 53.99, "mapY": 40.21}, {"id": "phuocnang-t03", "xa": "XA_PHUOCNANG", "stt": 3, "ten": "Thôn 4", "soHo": 339, "mapX": 55.95, "mapY": 29.43}, {"id": "phuocnang-t04", "xa": "XA_PHUOCNANG", "stt": 4, "ten": "Thôn 5", "soHo": 341, "mapX": 69.97, "mapY": 35.84}, {"id": "phuocnang-t05", "xa": "XA_PHUOCNANG", "stt": 5, "ten": "Thôn Ngok Ta Vak", "soHo": 301, "mapX": 58.96, "mapY": 47.15}, {"id": "phuocnang-t06", "xa": "XA_PHUOCNANG", "stt": 6, "ten": "Thôn Long Viên", "soHo": 186, "mapX": 51.62, "mapY": 58.01}, {"id": "phuocthanh-t01", "xa": "XA_PHUOCTHANH", "stt": 1, "ten": "Thôn Phước Sơn", "soHo": 548, "mapX": 63.8, "mapY": 65.5}, {"id": "phuocthanh-t02", "xa": "XA_PHUOCTHANH", "stt": 2, "ten": "Thôn Phước Kim", "soHo": 296, "mapX": 51.03, "mapY": 38.87}, {"id": "phuocthanh-t03", "xa": "XA_PHUOCTHANH", "stt": 3, "ten": "Thôn Phước Lộc", "soHo": 156, "mapX": 29.53, "mapY": 59.72}, {"id": "phuocthanh-t04", "xa": "XA_PHUOCTHANH", "stt": 4, "ten": "Thôn Phước Long", "soHo": 60, "mapX": 42.51, "mapY": 73.91}, {"id": "taygiang-t01", "xa": "XA_TAYGIANG", "stt": 1, "ten": "Thôn Aching", "soHo": 202, "mapX": 49.38, "mapY": 31.91}, {"id": "taygiang-t02", "xa": "XA_TAYGIANG", "stt": 2, "ten": "Thôn Ađâu", "soHo": 97, "mapX": 74.11, "mapY": 56.5}, {"id": "taygiang-t03", "xa": "XA_TAYGIANG", "stt": 3, "ten": "Thôn Agrồng", "soHo": 238, "mapX": 45.93, "mapY": 41.57}, {"id": "taygiang-t04", "xa": "XA_TAYGIANG", "stt": 4, "ten": "Thôn Ahu", "soHo": 199, "mapX": 54.49, "mapY": 38.52}, {"id": "taygiang-t05", "xa": "XA_TAYGIANG", "stt": 5, "ten": "Thôn Anông", "soHo": 256, "mapX": 39.66, "mapY": 23.21}, {"id": "taygiang-t06", "xa": "XA_TAYGIANG", "stt": 6, "ten": "Thôn Aró", "soHo": 176, "mapX": 34.87, "mapY": 44.25}, {"id": "taygiang-t07", "xa": "XA_TAYGIANG", "stt": 7, "ten": "Thôn Chavi", "soHo": 62, "mapX": 48.35, "mapY": 61.75}, {"id": "taygiang-t08", "xa": "XA_TAYGIANG", "stt": 8, "ten": "Thôn Dang", "soHo": 191, "mapX": 73.52, "mapY": 64.36}, {"id": "taygiang-t09", "xa": "XA_TAYGIANG", "stt": 9, "ten": "Thôn Lăng", "soHo": 285, "mapX": 43.63, "mapY": 53.74}, {"id": "taygiang-t10", "xa": "XA_TAYGIANG", "stt": 10, "ten": "Thôn Nal", "soHo": 170, "mapX": 21.29, "mapY": 56.86}, {"id": "taygiang-t11", "xa": "XA_TAYGIANG", "stt": 11, "ten": "Thôn Rabhượp", "soHo": 133, "mapX": 63.3, "mapY": 43.5}, {"id": "taygiang-t12", "xa": "XA_TAYGIANG", "stt": 12, "ten": "Thôn Trlêê", "soHo": 34, "mapX": 30.61, "mapY": 35.76}, {"id": "taygiang-t13", "xa": "XA_TAYGIANG", "stt": 13, "ten": "Thôn Tưr", "soHo": 148, "mapX": 78.2, "mapY": 48.58}, {"id": "taygiang-t14", "xa": "XA_TAYGIANG", "stt": 14, "ten": "Thôn Zlao", "soHo": 46, "mapX": 87.6, "mapY": 56.94}], "truong": [{"id": "anhai-mn-1", "xa": "XA_ANHAI", "loai": "MN", "ten": "Trường Mầm non An Hải", "kk": {"D": 4, "E": 3, "J": 66, "S": 152}, "tam": ["J"], "stt": 1}, {"id": "sontra-mn-2", "xa": "XA_SONTRA", "loai": "MN", "ten": "Trường Mầm non Sơn Trà", "kk": {"D": 2, "E": 3, "J": 51, "S": 115}, "tam": ["J"], "stt": 1}, {"id": "avuong-mn-3", "xa": "XA_AVUONG", "loai": "MN", "ten": "Trường Mầm non Avương", "kk": {"D": 1, "E": 9, "J": 17, "S": 40}, "tam": ["J"], "stt": 1}, {"id": "taygiang-mn-4", "xa": "XA_TAYGIANG", "loai": "MN", "ten": "Trường Mầm non Tơ Viêng", "kk": {"D": 4, "E": 11, "J": 30, "S": 65}, "tam": ["J"], "stt": 1}, {"id": "hungson-mn-5", "xa": "XA_HUNGSON", "loai": "MN", "ten": "Trường Mầm non Hùng Sơn", "kk": {"D": 1, "E": 0, "J": 13, "S": 54}, "tam": ["J"], "stt": 1}, {"id": "khamduc-mn-6", "xa": "XA_KHAMDUC", "loai": "MN", "ten": "Trường Mầm non Khâm Đức", "kk": {"D": 1, "E": 2, "J": 0, "S": 56}, "tam": ["J"], "stt": 1}, {"id": "phuocnang-mn-7", "xa": "XA_PHUOCNANG", "loai": "MN", "ten": "Trường Mầm non Ban Mai", "kk": {"D": 1, "E": 4, "J": 16, "S": 38}, "tam": ["J"], "stt": 1}, {"id": "phuocchanh-mn-8", "xa": "XA_PHUOCCHANH", "loai": "MN", "ten": "Trường Mẫu giáo Phước Chánh", "kk": {"D": 0, "E": 5, "J": 10, "S": 25}, "tam": [], "stt": 1}, {"id": "phuocthanh-mn-9", "xa": "XA_PHUOCTHANH", "loai": "MN", "ten": "Trường Mẫu giáo Kim Thành Lộc", "kk": {"D": 0, "E": 0, "J": 10, "S": 24}, "tam": [], "stt": 1}, {"id": "phuochiep-mn-10", "xa": "XA_PHUOCHIEP", "loai": "MN", "ten": "Trường Mẫu giáo Hiệp Hòa", "kk": {"D": 0, "E": 0, "J": 9, "S": 24}, "tam": [], "stt": 1}, {"id": "anhai-th-1", "xa": "XA_ANHAI", "loai": "TH", "ten": "Trường Tiểu học Ngô Gia Tự", "kk": {"D": "Thường", "E": 1, "F": 0, "H": 55, "K": 1926, "P": 94}, "tam": [], "stt": 2}, {"id": "anhai-th-2", "xa": "XA_ANHAI", "loai": "TH", "ten": "Trường Tiểu học Ngô Mây", "kk": {"D": "Thường", "E": 1, "F": 0, "H": 60, "K": 2047, "P": 98}, "tam": [], "stt": 3}, {"id": "anhai-th-3", "xa": "XA_ANHAI", "loai": "TH", "ten": "Trường Tiểu học Tiểu La", "kk": {"D": "Thường", "E": 1, "F": 1, "H": 59, "K": 2062, "P": 96}, "tam": [], "stt": 4}, {"id": "sontra-th-4", "xa": "XA_SONTRA", "loai": "TH", "ten": "Trường Tiểu học Hai Bà Trưng", "kk": {"D": "Thường", "E": 1, "F": 1, "H": 70, "K": 2575, "P": 115}, "tam": [], "stt": 2}, {"id": "sontra-th-5", "xa": "XA_SONTRA", "loai": "TH", "ten": "Trường Tiểu học Quang Trung", "kk": {"D": "Thường", "E": 1, "F": 0, "H": 62, "K": 2074, "P": 106}, "tam": [], "stt": 3}, {"id": "sontra-th-6", "xa": "XA_SONTRA", "loai": "TH", "ten": "Trường Tiểu học Nguyễn Tri Phương", "kk": {"D": "Thường", "E": 1, "F": 1, "H": 61, "K": 2286, "P": 103}, "tam": [], "stt": 4}, {"id": "phuocchanh-th-7", "xa": "XA_PHUOCCHANH", "loai": "TH", "ten": "Trường Tiểu học Phước Chánh", "kk": {"D": "Thường", "E": 0, "F": 4, "H": 21, "K": 489, "P": 41}, "tam": [], "stt": 2}, {"id": "anhai-thcs-1", "xa": "XA_ANHAI", "loai": "THCS", "ten": "Trường THCS Nguyễn Văn Cừ", "kk": {"D": "Thường", "E": 1, "F": 0, "H": 45, "J": 1714, "O": 98}, "tam": [], "stt": 5}, {"id": "anhai-thcs-2", "xa": "XA_ANHAI", "loai": "THCS", "ten": "Trường THCS Phan Bội Châu", "kk": {"D": "Thường", "E": 0, "F": 0, "H": 24, "J": 926, "O": 53}, "tam": [], "stt": 6}, {"id": "anhai-thcs-3", "xa": "XA_ANHAI", "loai": "THCS", "ten": "Trường THCS Lê Độ", "kk": {"D": "Thường", "E": 0, "F": 0, "H": 53, "J": 2279, "O": 103}, "tam": [], "stt": 7}, {"id": "sontra-thcs-4", "xa": "XA_SONTRA", "loai": "THCS", "ten": "Trường THCS Nguyễn Chí Thanh", "kk": {"D": "Thường", "E": 1, "F": 0, "H": 64, "J": 2603, "O": 136}, "tam": [], "stt": 5}, {"id": "sontra-thcs-5", "xa": "XA_SONTRA", "loai": "THCS", "ten": "Trường THCS Hoàng Sa", "kk": {"D": "Thường", "E": 1, "F": 0, "H": 69, "J": 2753, "O": 132}, "tam": [], "stt": 6}, {"id": "taygiang-thcs-6", "xa": "XA_TAYGIANG", "loai": "THCS", "ten": "Trường PTDTNT THCS Tây Giang", "kk": {"D": "PTDT nội trú", "E": 0, "F": 0, "H": 10, "J": 349, "K": "C", "O": 29}, "tam": [], "stt": 2}, {"id": "phuocchanh-thcs-7", "xa": "XA_PHUOCCHANH", "loai": "THCS", "ten": "Trường PTDTBT THCS Phước Chánh", "kk": {"D": "PTDT bán trú", "E": 0, "F": 0, "H": 11, "J": 388, "K": "C", "O": 32}, "tam": [], "stt": 3}, {"id": "avuong-ththcs-1", "xa": "XA_AVUONG", "loai": "THTHCS", "ten": "Trường PTNT TH và THCS Avương", "kk": {"D": "PTDT nội trú", "E": 0, "F": 0, "H": 17, "J": 13, "M": 929, "N": "C", "R": 85}, "tam": ["H", "J"], "stt": 2}, {"id": "taygiang-ththcs-2", "xa": "XA_TAYGIANG", "loai": "THTHCS", "ten": "Trường PTNT TH và THCS Tây Giang", "kk": {"D": "PTDT nội trú", "E": 0, "F": 0, "H": 17, "J": 13, "M": 1052, "N": "C", "R": 78}, "tam": ["H", "J"], "stt": 3}, {"id": "taygiang-ththcs-3", "xa": "XA_TAYGIANG", "loai": "THTHCS", "ten": "Trường PTDTBT Tiểu học và Trung học cơ sở Dang", "kk": {"D": "PTDT bán trú", "E": 1, "F": 7, "H": 18, "J": 14, "M": 757, "N": "C", "R": 66}, "tam": ["H", "J"], "stt": 4}, {"id": "hungson-ththcs-4", "xa": "XA_HUNGSON", "loai": "THTHCS", "ten": "Trường PTNT TH và THCS Hùng Sơn", "kk": {"D": "PTDT nội trú", "E": 0, "F": 0, "H": 22, "J": 18, "M": 1257, "N": "C", "R": 122}, "tam": ["H", "J"], "stt": 2}, {"id": "khamduc-ththcs-5", "xa": "XA_KHAMDUC", "loai": "THTHCS", "ten": "Trường TH và THCS Khâm Đức", "kk": {"D": "Thường", "E": 2, "F": 1, "H": 0, "J": 0, "M": 0, "R": 110}, "tam": ["H", "J"], "stt": 2}, {"id": "phuocnang-ththcs-6", "xa": "XA_PHUOCNANG", "loai": "THTHCS", "ten": "Trường TH và THCS Phước Năng", "kk": {"D": "Thường", "E": 2, "F": 4, "H": 31, "J": 24, "M": 1263, "R": 109}, "tam": ["H", "J"], "stt": 2}, {"id": "phuocthanh-ththcs-7", "xa": "XA_PHUOCTHANH", "loai": "THTHCS", "ten": "Trường PTDTBT TH và THCS Phước Thành", "kk": {"D": "PTDT bán trú", "E": 2, "F": 0, "H": 21, "J": 17, "M": 894, "N": "C", "R": 83}, "tam": ["H", "J"], "stt": 2}, {"id": "phuochiep-ththcs-8", "xa": "XA_PHUOCHIEP", "loai": "THTHCS", "ten": "Trường TH và THCS Phước Hiệp", "kk": {"D": "Thường", "E": 1, "F": 1, "H": 17, "J": 14, "M": 874, "R": 69}, "tam": ["H", "J"], "stt": 2}]};
