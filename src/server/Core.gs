/**
 * XỬ LÝ DỮ LIỆU THUẦN (không đụng Drive) – dùng chung cho máy chủ và chế độ chạy thử trên trình duyệt.
 * db = { rev, updated, dm: { xa: [] }, data: { thon, truong, pl1, pl2, pl3, ttxa } }
 */
var Core = (function () {
  function emptyDb(seed) {
    var db = { rev: 0, updated: new Date().toISOString(), dm: { xa: seed.xa }, data: {} };
    R.COLLS.forEach(function (c) { db.data[c] = []; });
    seed.thon.forEach(function (t) { db.data.thon.push(R.clean('thon', t)); });
    seed.truong.forEach(function (t) { var r = R.clean('truong', t); r.rs = {}; db.data.truong.push(r); });
    return db;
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
        if (op.coll === 'truong' && old.goc && role !== 'admin') return bad('Trường có trong danh sách gốc: không xóa, ghi chú "Đã sáp nhập/giải thể" nếu có thay đổi', old.ten);
        todo.push({ op: op, idx: idx });
        return;
      }
      var rec = R.clean(op.coll, op.rec);
      rec.xa = useXa;
      if (op.coll === 'truong') {
        // xã chỉ sửa số liệu rà soát, tên và ghi chú; số liệu gốc và người làm việc được giao giữ nguyên
        rec.goc = old ? old.goc : (role === 'admin' ? op.rec.goc || null : null);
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

  return { emptyDb: emptyDb, view: view, apply: apply };
})();
