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
