/**
 * CSDL THÔN, TỔ DÂN PHỐ VÀ TRƯỜNG HỌC – 93 XÃ, PHƯỜNG (Sở Nội vụ TP Đà Nẵng)
 * Máy chủ Google Apps Script (chỉ là API lưu dữ liệu vào Google Drive). Giao diện ở GitHub Pages.
 * File Code.gs này được ghép từ Code.gs, Rules.gs, Core.gs, Seed.gs bằng src/build.py.
 *
 * Lần đầu: chạy hàm caiDat() trong trình soạn thảo (cấp quyền Drive, Sheets), xem Nhật ký thực thi để lấy MÃ SỞ.
 * Mã từng xã xem trong giao diện (đăng nhập bằng mã Sở → mục "Link các xã").
 * Không ghi mã vào mã nguồn: mã nằm trong Script Properties.
 */
var DATA_FOLDER = 'CSDL_ThonTDP_83xa';
var DATA_FILE = 'csdl_thon_tdp_83xa.json';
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

/** Chạy một lần sau khi dán mã: tạo file dữ liệu, mã Sở và mã 93 xã. */
function caiDat() {
  dataFile_();
  if (!P.getProperty('ADMIN_KEY')) P.setProperty('ADMIN_KEY', newKey_());
  var k = keys_();
  SEED.xa.forEach(function (x) { if (!k[x.ma]) k[x.ma] = newKey_(); });
  P.setProperty('KEYS', JSON.stringify(k));
  Logger.log('MÃ SỞ NỘI VỤ (giữ kín): ' + P.getProperty('ADMIN_KEY'));
  Logger.log('Thư mục dữ liệu: ' + folder_().getUrl());
  // mở tạm (6 giờ) chức năng đọc bản đồ PDF trong thư mục bản đồ để GitHub chuyển thành ảnh
  P.setProperty('MAPS_EXPORT_UNTIL', String(Date.now() + 6 * 3600 * 1000));
}
/** Đổi mã Sở khi nghi bị lộ (mã xã giữ nguyên). */
function doiMaSo() { P.setProperty('ADMIN_KEY', newKey_()); Logger.log('MÃ SỞ MỚI: ' + P.getProperty('ADMIN_KEY')); }

/* ---------------- API (giao diện nằm trên GitHub Pages) ---------------- */
var APP_URL = 'https://sonoivudanang.github.io/csdl-thon-truong/';
// Thư mục "3. PDF 93 XA, PHUONG_TP DA NANG": chỉ đọc file PDF bản đồ trong thư mục này, chỉ trong thời gian mở tạm
var MAPS_FOLDER_ID = '1V9xfj-ib0Au8KH0uDgw-koGTXtyUnEDv';
function mapsExport_(p) {
  if (Date.now() > Number(P.getProperty('MAPS_EXPORT_UNTIL') || 0)) return json_({ ok: false, error: 'Đã đóng' });
  var folder = DriveApp.getFolderById(MAPS_FOLDER_ID);
  if (p.action === 'pdflist') {
    var out = [], it = folder.getFilesByType(MimeType.PDF);
    while (it.hasNext()) { var f = it.next(); out.push({ id: f.getId(), name: f.getName(), size: f.getSize() }); }
    return json_({ ok: true, files: out });
  }
  var file = DriveApp.getFileById(String(p.id || ''));
  var parents = file.getParents(), inFolder = false;
  while (parents.hasNext()) if (parents.next().getId() === MAPS_FOLDER_ID) inFolder = true;
  if (!inFolder || file.getMimeType() !== MimeType.PDF) return json_({ ok: false, error: 'Không phải bản đồ' });
  return json_({ ok: true, name: file.getName(), b64: Utilities.base64Encode(file.getBlob().getBytes()) });
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  var p = e.parameter || {};
  if (p.action === 'pdflist' || p.action === 'pdf') return mapsExport_(p);
  if (p.action === 'dsdv') {   // danh sách đơn vị cho màn hình đăng nhập (tên công khai)
    var dm = readDb_().dm.xa.map(function (x) { return { ma: x.ma, ten: x.ten }; });
    return json_({ ok: true, ds: dm });
  }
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
  if (req.action === 'login') return json_(dangNhap_(req));
  var who = roleOf_(req.k);
  if (!who) return json_({ ok: false, error: 'Phiên đăng nhập đã hết hạn hoặc mật khẩu đã được đổi. Vui lòng đăng nhập lại.', relogin: true });
  if (req.action === 'doiMK') return json_(doiMK_(who, req));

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
  if (req.action === 'tk') return json_({ ok: true, coMK: Object.keys(pws_()) });
  if (req.action === 'capMK') return json_(capMK_(req));
  if (req.action === 'sheet') return json_({ ok: true, url: xuatSheet_() });
  return json_({ ok: false, error: 'Chức năng không hợp lệ' });
}

/**
 * Gộp dữ liệu CSDL 10 xã (file csdl_thon_tdp_10xa.json trong cùng Drive) vào CSDL này.
 * Chỉ chép thêm: bản ghi chưa có thì thêm, đã có thì chỉ thay khi bản bên 10 xã mới hơn. File 10 xã giữ nguyên.
 * req.keys: mã truy cập cũ của 10 xã (để link cũ của các xã vẫn dùng được).
 */
function gop_(req) {
  var it = DriveApp.getFilesByName('csdl_thon_tdp_10xa.json'), src = null;
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed() && (!src || f.getLastUpdated() > src.getLastUpdated())) src = f; }
  if (!src) return { ok: false, error: 'Không tìm thấy file csdl_thon_tdp_10xa.json' };
  var s = JSON.parse(src.getBlob().getDataAsString('UTF-8'));
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: 'Máy chủ đang bận' };
  try {
    var db = readDb_(), n = { xa: 0 }, thay = 0;
    var co = {}; db.dm.xa.forEach(function (x) { co[x.ma] = 1; });
    s.dm.xa.forEach(function (x) { if (!co[x.ma]) { db.dm.xa.push(x); n.xa++; } });
    var ord = {}; SEED.xa.forEach(function (x, i) { ord[x.ma] = i; });
    db.dm.xa.sort(function (a, b) { return (ord[a.ma] === undefined ? 999 : ord[a.ma]) - (ord[b.ma] === undefined ? 999 : ord[b.ma]); });
    R.COLLS.forEach(function (c) {
      var idx = {}; (db.data[c] || []).forEach(function (r, i) { idx[r.id] = i; });
      n[c] = 0;
      (s.data[c] || []).forEach(function (r) {
        if (idx[r.id] === undefined) { db.data[c].push(r); n[c]++; }
        else if (String(r.capNhat || '') > String(db.data[c][idx[r.id]].capNhat || '')) { db.data[c][idx[r.id]] = r; thay++; }
      });
    });
    if (s.truongCu && s.truongCu.length) {
      var cu = {}; (db.truongCu || []).forEach(function (r) { cu[r.id] = 1; });
      db.truongCu = (db.truongCu || []).concat(s.truongCu.filter(function (r) { return !cu[r.id]; }));
    }
    if (req.keys) {
      var k = keys_();
      Object.keys(req.keys).forEach(function (ma) { if (co[ma] === undefined && /^[0-9a-f]{20}$/.test(req.keys[ma])) k[ma] = req.keys[ma]; });
      s.dm.xa.forEach(function (x) { if (!k[x.ma]) k[x.ma] = newKey_(); });
      P.setProperty('KEYS', JSON.stringify(k));
    }
    db.rev = (db.rev || 0) + 1; db.updated = new Date().toISOString();
    writeDb_(db);
    return { ok: true, them: n, thay: thay, nguon: s.updated, soXa: db.dm.xa.length };
  } finally { lock.releaseLock(); }
}

/* ---------------- mật khẩu đơn vị ----------------
 * PW = { maXa | 'ADMIN': { s: muối, h: băm } } – chỉ lưu bản băm, không lưu mật khẩu.
 * Đăng nhập đúng thì trả về mã phiên (KEYS/ADMIN_KEY, máy chủ tự sinh, người dùng không thấy).
 * Đổi hoặc cấp lại mật khẩu thì sinh mã phiên mới: các máy đang đăng nhập bằng mật khẩu cũ phải đăng nhập lại.
 */
function pws_() { return JSON.parse(P.getProperty('PW') || '{}'); }
function bam_(salt, pw) {
  var h = salt + '|' + pw;
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + '|' + salt, Utilities.Charset.UTF_8));
  return h;
}
function taoMK_() {
  var a = 'abcdefghjkmnpqrstuvwxyz23456789', b = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''), out = '';
  for (var i = 0; out.length < 10; i += 2) out += a.charAt(parseInt(b.substr(i, 2), 16) % a.length);
  return out;
}
function datMK_(dv, mk) {
  var pw = pws_(), s = newKey_();
  pw[dv] = { s: s, h: bam_(s, mk) }; P.setProperty('PW', JSON.stringify(pw));
  var tok = newKey_();
  if (dv === 'ADMIN') P.setProperty('ADMIN_KEY', tok);
  else { var k = keys_(); k[dv] = tok; P.setProperty('KEYS', JSON.stringify(k)); }
  return tok;
}
function dangNhap_(req) {
  var dv = String(req.dv || ''), mk = String(req.mk || '');
  var cache = CacheService.getScriptCache(), ck = 'sai_' + dv, sai = Number(cache.get(ck) || 0);
  if (sai >= 8) return { ok: false, error: 'Nhập sai mật khẩu quá nhiều lần. Thử lại sau 15 phút hoặc liên hệ Sở Nội vụ.' };
  var r = pws_()[dv];
  if (!r) return { ok: false, error: dv ? 'Đơn vị này chưa được cấp mật khẩu. Liên hệ Sở Nội vụ.' : 'Chọn đơn vị' };
  if (bam_(r.s, mk) !== r.h) { cache.put(ck, String(sai + 1), 900); return { ok: false, error: 'Mật khẩu không đúng.' }; }
  cache.remove(ck);
  var tok = dv === 'ADMIN' ? P.getProperty('ADMIN_KEY') : keys_()[dv];
  if (!tok) tok = datMK_(dv, mk);
  return { ok: true, k: tok };
}
function doiMK_(who, req) {
  var dv = who.role === 'admin' ? 'ADMIN' : who.xa, r = pws_()[dv], moi = String(req.moi || '');
  if (r && bam_(r.s, String(req.cu || '')) !== r.h) return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
  if (moi.length < 8) return { ok: false, error: 'Mật khẩu mới phải có ít nhất 8 ký tự.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return { ok: true, k: datMK_(dv, moi) }; } finally { lock.releaseLock(); }
}
/** Sở cấp (lại) mật khẩu: req.dv = mã một đơn vị, 'ADMIN', hoặc 'chuaCo' (mọi đơn vị chưa có mật khẩu). Mật khẩu chỉ hiện một lần. */
function capMK_(req) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ds = readDb_().dm.xa.map(function (x) { return x.ma; }).concat(['ADMIN']), pw = pws_(), out = {};
    var chon = req.dv === 'chuaCo' ? ds.filter(function (d) { return !pw[d]; }) : (ds.indexOf(req.dv) >= 0 ? [req.dv] : []);
    if (!chon.length) return { ok: false, error: req.dv === 'chuaCo' ? 'Mọi đơn vị đã có mật khẩu' : 'Không có đơn vị này' };
    var tokAdmin = null;
    chon.forEach(function (d) { var mk = taoMK_(); var t = datMK_(d, mk); out[d] = mk; if (d === 'ADMIN') tokAdmin = t; });
    return { ok: true, mk: out, k: tokAdmin };
  } finally { lock.releaseLock(); }
}

/* ---------------- Google Sheet tổng hợp (Sở xem, lọc, in) ---------------- */
function xuatSheet_() {
  var db = readDb_(), id = P.getProperty('SHEET_ID'), ss = null;
  if (id) try { ss = SpreadsheetApp.openById(id); } catch (e) { }
  if (!ss) {
    ss = SpreadsheetApp.create('CSDL thôn, TDP và trường học – 93 xã (tổng hợp)');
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
    'PL I – Bí thư, Trưởng ban, Trưởng thôn': [['Xã, phường', 'Thôn, TDP', 'Quy mô hộ GĐ', 'Chức danh', 'Họ và tên', 'Năm sinh', 'Giới tính', 'Đảng viên', 'Trình độ', 'Nghề nghiệp', 'Kiêm nhiệm', 'Tái cử/Mới', 'SĐT', 'Ghi chú', 'Hình thức bầu', 'Số ĐD tán thành', 'Tỷ lệ tán thành', 'Cập nhật']]
      .concat(db.data.pl1.slice().sort(ord).map(function (r) {
        var t = thon[r.thon] || {};
        return [xaTen[r.xa], t.ten, t.soHo, cdTen[r.cd]].concat(person(r), [r.taiCu, r.sdt, r.ghiChu, r.hinhThuc, r.soTanThanh, R.tyLe(r, t), r.capNhat]);
      })),
    'PL II – Phó, người tham gia': [['Xã, phường', 'Thôn, TDP', 'Chức danh', 'Họ và tên', 'Năm sinh', 'Giới tính', 'Đảng viên', 'Trình độ', 'Nghề nghiệp', 'Kiêm nhiệm', 'SĐT', 'Ghi chú', 'Cập nhật']]
      .concat(db.data.pl2.slice().sort(ord).map(function (r) {
        return [xaTen[r.xa], (thon[r.thon] || {}).ten, r.chucDanh].concat(person(r), [r.sdt, r.ghiChu, r.capNhat]);
      })),
    'PL III – Chưa bầu, lâm thời': [['Xã, phường', 'Thôn, TDP', 'Tình trạng', 'Nguyên nhân', 'Người được chỉ định lâm thời', 'Dự kiến thời gian bầu / bầu lại', 'Đề xuất, kiến nghị', 'Cập nhật']]
      .concat(db.data.pl3.slice().sort(ord).map(function (r) {
        return [xaTen[r.xa], (thon[r.thon] || {}).ten, r.tinhTrang, r.nguyenNhan, r.lamThoi, r.duKien, r.deXuat, r.capNhat];
      })),
    'Thôn, TDP': [['Xã, phường', 'STT', 'Thôn, TDP', 'Quy mô hộ GĐ']]
      .concat(db.data.thon.slice().sort(function (a, b) { return ord({ xa: a.xa, thon: a.id }, { xa: b.xa, thon: b.id }); })
        .map(function (t) { return [xaTen[t.xa], t.stt, t.ten, t.soHo]; }))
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
