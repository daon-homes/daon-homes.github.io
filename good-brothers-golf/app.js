/* 굿브라더스 골프동호회 공용 앱
   - 원 앱(https://goodbrothers-club-shared.springaura6.chatgpt.site/club)의 화면·기능·자료를 이식
   - Supabase 공용 DB(bk_rooms)로 회원 모두가 같은 자료를 봄
   - 관리자(PIN 0707) 인증 후에만 회원·회비·장부·라운딩 수정
*/
(function () {
  'use strict';

  /* ---------------------------------------------------------------- 설정 */
  var CFG = {
    url: 'https://oqzutbnktgqsfunapanu.supabase.co',
    key: 'sb_publishable_Y96Wvi8Wom6BHNKGd4idnQ_rDImlVyK',
    code: 'GOOD_BROTHERS_GOLF_STATE',
    receiptsCode: 'GOOD_BROTHERS_GOLF_RECEIPTS',
    teeCode: 'GOOD_BROTHERS_GOLF_TEE'
  };
  var ADMIN_PIN = '0707';
  var XMAS_UNTIL = new Date('2026-12-26T00:00:00+09:00');   // 크리스마스 효과 종료 시각 (KST)
  var CACHE_KEY = 'gb-golf-state-v2';
  var ADMIN_KEY = 'gb-golf-admin';

  var REGIONS = ['순천·여수권', '화순·곡성·보성·장흥·영암·나주권', '사천권', '담양·함평권', '남원권'];

  /* 원 앱 골프장 목록(2026-12-04 공유자료 + 2026-12-06 공식 연락처) */
  var COURSES = [
    ['포라이즌CC', 0, 'https://sjcc.co.kr/', 145, 195, 100, 150],
    ['파인힐스CC', 0, 'https://www.pinehills.co.kr/pinehills/pagesite/use/reservation.asp', 155, 205, 100, 150],
    ['골프존카운티 순천', 0, 'https://www.golfzoncounty.com/', 140, 190, 100, 150],
    ['순천CC', 0, 'https://www.suncheoncc.co.kr/', 120, 165, 90, 140],
    ['순천부영CC', 0, 'https://www.scbooyoungcc.co.kr/index.asp', 115, 165, 90, 140],
    ['여수시티파크CC', 0, 'https://www.citypark.co.kr/field/main', 145, 195, 100, 150],
    ['디오션CC', 0, 'https://theoceanresort.co.kr/main/golfMain.do?PID=04', 165, 220, 100, 150],
    ['세이지우드 여수경도', 0, 'https://www.sagewood.co.kr/yeosu/main', 185, 245, 100, 150],
    ['르오네뜨CC', 1, 'https://www.lehonnetecc.com/index.asp', 145, 195, 100, 150],
    ['광주CC', 1, 'https://www.kjcc.co.kr/', 155, 205, 100, 150],
    ['보성CC', 1, 'https://www.bosungcc.co.kr/', 120, 165, 90, 140],
    ['JNJ 골프리조트', 1, 'https://www.jnjgolfresort.co.kr/', 135, 185, 100, 150],
    ['골프존카운티 사천', 2, 'https://www.golfzoncounty.com/', 140, 190, 100, 150],
    ['서경타니CC', 2, 'https://www.tanicc.co.kr/Mobile/', 145, 195, 100, 150],
    ['보성에덴CC', 1, 'https://inwon.kr/c/k523'],
    ['화순엘리체CC', 1, 'https://inwon.kr/c/k347'],
    ['영암 아크로CC', 1, 'https://inwon.kr/c/k351'],
    ['골드레이크CC (36홀)', 1, 'https://inwon.kr/c/k350'],
    ['골드레이크CC (티스캐너 18홀)', 1, 'https://inwon.kr/c/t305'],
    ['화순CC', 1, 'https://inwon.kr/c/k346'],
    ['조아밸리CC', 1, 'https://inwon.kr/c/k420'],
    ['골프존카운티 드래곤', 4, 'https://inwon.kr/c/k343'],
    ['담양레이나CC', 3, 'https://inwon.kr/c/k317'],
    ['죽향CC', 3, 'https://inwon.kr/c/k440'],
    ['창평CC', 3, 'https://cppc.co.kr/reserve/index.asp'],
    ['베르힐CC', 3, 'https://inwon.kr/c/k672'],
    ['함평엘리체CC', 3, 'https://inwon.kr/c/k320'],
    ['함평천지CC', 3, 'https://inwon.kr/c/k444']
  ].map(function (row, id) {
    return { id: id, name: row[0], region: row[1], href: row[2], weekday: row[3], weekend: row[4], cart: row[5], caddie: row[6] };
  });
  var CONTACTS = [
    ['0617408181'], ['0617509000'], ['0617298888'], ['0617200001'], ['0618165533'], ['0618088034'], ['15880377'], ['0616601000'],
    ['0613639251'], ['0613397191'], ['0618041000'], ['0618609000'], ['0558515001'], ['0558317007'], ['0618522200'], ['0613737733'],
    ['0614707700'], ['0613393000'], ['0613393000'], ['0613739955'], ['0613709033'], ['0636303000'], ['0613807500'], ['0613827200'],
    ['0613808888'], ['0613206000'], ['0613207700'], ['0613220000']
  ];
  COURSES.forEach(function (c) { c.phone = (CONTACTS[c.id] || [''])[0]; });
  var NINE_HOLE = [3, 23, 24, 27];

  var EXEC_ROLES = ['회장', '부회장', '사무국장', '사무차장', '경기이사'];
  var DAY = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------------------------------------------------------------- 상태 */
  var state = normalize(JSON.parse(JSON.stringify(window.GB_SEED || { meta: {}, members: [] })));
  var ui = {
    tab: 'home', year: 2026, ledgerView: 'detail', search: '', start: '', end: '',
    galleryYear: '', galleryDate: '',
    golfView: 'tee', golfRegion: '', golfCourse: '', golfDate: '', golfDatePicked: false, golfProvider: ''
  };
  var receipts = null;         // { rcptId: dataURL }  — 필요할 때만 불러옴
  var golfLive = null;         // 잔여티 스냅샷 (별도 행)
  var remoteUpdatedAt = '';
  var admin = false;
  var pendingWrites = 0;
  var golfLoadPromise = null;

  /* ---------------------------------------------------------------- 도우미 */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function won(v) { return Number(v || 0).toLocaleString('ko-KR') + '원'; }
  function todayISO() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function yearOf(dateStr) { return String(dateStr || '').slice(0, 4); }
  function dayName(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return '';
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? '' : DAY[d.getDay()];
  }
  function prettyDate(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return iso || '';
    return Number(p[1]) + '월 ' + Number(p[2]) + '일';
  }
  function stampText(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      try {
        var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
        ta.select(); document.execCommand('copy'); document.body.removeChild(ta); res();
      } catch (e) { rej(e); }
    });
  }
  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---------------------------------------------------------------- 자료 정리 */
  function normalize(d) {
    d = d || {};
    var meta = d.meta || {};
    meta.duesAnnual = num(meta.duesAnnual) || 240000;
    meta.buddyUnit = num(meta.buddyUnit) || 20000;
    meta.openingBalance = meta.openingBalance || { 2026: 14466649 };
    meta.opening = meta.opening || { 2026: { general: 4145517, deposit: 10321132 } };
    meta.banks = meta.banks || [
      { kind: 'general', label: '일반회계 운영 통장', bank: '카카오뱅크', account: '3333-38-8774421', holder: '마영철' },
      { kind: 'deposit', label: '정기예금 · 예치금', bank: '농협', account: '353-8164-3330-04', holder: '김찬혁' }
    ];
    return {
      version: d.version || 2,
      meta: meta,
      members: (d.members || []).map(function (m) {
        return { no: num(m.no), name: String(m.name || ''), role: String(m.role || '회원'), phone: String(m.phone || ''), photo: m.photo || '' };
      }).filter(function (m) { return m.name; }),
      duesByYear: d.duesByYear || {},
      ledgers: d.ledgers || { 2026: [], 2027: [] },
      bankTransfers: d.bankTransfers || [],
      roundSchedule: d.roundSchedule || {},
      roundPhotos: d.roundPhotos || {},
      buddyRecords: d.buddyRecords || [],
      memberRoleHistory: d.memberRoleHistory || [],
      savedAt: d.savedAt || null
    };
  }

  function years() {
    var set = { 2026: 1, 2027: 1 };
    Object.keys(state.ledgers || {}).forEach(function (y) { set[y] = 1; });
    Object.keys(state.duesByYear || {}).forEach(function (y) { set[y] = 1; });
    Object.keys(state.roundSchedule || {}).forEach(function (d) { set[yearOf(d)] = 1; });
    var now = Number(todayISO().slice(0, 4));
    set[now] = 1;
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }

  function ledgerOf(year) {
    year = String(year);
    if (!Array.isArray(state.ledgers[year])) state.ledgers[year] = [];
    return state.ledgers[year];
  }
  function duesOf(year) {
    year = String(year);
    if (!Array.isArray(state.duesByYear[year])) state.duesByYear[year] = [];
    return state.duesByYear[year];
  }

  function yearTotals(year) {
    var rows = ledgerOf(year);
    var income = 0, expense = 0;
    rows.forEach(function (r) { income += num(r.income); expense += num(r.expense); });
    return { income: income, expense: expense, net: income - expense };
  }
  function openingOf(year) {
    year = Number(year);
    if (year <= 2026) return year === 2026 ? num(state.meta.openingBalance['2026']) : 0;
    var prev = yearTotals(year - 1);
    var prevOpen = openingOf(year - 1);
    return prevOpen + prev.income - prev.expense;
  }
  function yearSummary(year) {
    var t = yearTotals(year), opening = openingOf(year);
    return { opening: opening, income: opening + t.income, rawIncome: t.income, expense: t.expense, balance: opening + t.income - t.expense };
  }
  function transfersOf(year) {
    return (state.bankTransfers || []).filter(function (t) { return yearOf(t.date) === String(year); });
  }
  function bankBalances(year) {
    year = Number(year);
    var base;
    if (year <= 2026) base = state.meta.opening['2026'] || { general: 4145517, deposit: 10321132 };
    else base = bankBalances(year - 1);
    var t = yearTotals(year);
    var general = num(base.general) + t.net;
    var deposit = num(base.deposit);
    transfersOf(year).forEach(function (tr) {
      if (tr.direction === 'generalToDeposit') { general -= num(tr.amount); deposit += num(tr.amount); }
      else { general += num(tr.amount); deposit -= num(tr.amount); }
    });
    return { general: general, deposit: deposit };
  }

  function memberByName(name) {
    var found = null;
    state.members.forEach(function (m) { if (m.name === name) found = m; });
    return found;
  }
  function roleRank(role) {
    role = String(role || '');
    if (role === '회장') return 0;
    if (role === '부회장') return 1;
    if (role === '사무국장') return 2;
    if (role === '사무차장') return 3;
    if (role === '경기이사') return 4;
    if (role === '초대회장') return 10;
    var m = role.match(/^(\d+)대\s*회장$/);
    if (m) return 10 + Number(m[1]);
    if (role === '직전회장') return 20;
    if (role === '고문') return 25;
    if (role === '명예회원') return 90;
    if (role === '입회예정' || role === '신입회원') return 31;
    return 30;
  }
  function sortedMembers() {
    return state.members.slice().sort(function (a, b) {
      var ra = roleRank(a.role), rb = roleRank(b.role);
      if (ra !== rb) return ra - rb;
      return num(a.no) - num(b.no);
    });
  }
  function plainName(p) { return String(p || '').replace(/\(.*?\)/g, '').trim(); }
  function roundsOf(year) {
    return Object.keys(state.roundSchedule || {})
      .filter(function (d) { return yearOf(d) === String(year) && !(state.roundSchedule[d] || {}).deleted; })
      .sort();
  }
  function attendance(name, year) {
    var n = 0;
    roundsOf(year).forEach(function (d) {
      (state.roundSchedule[d].groups || []).forEach(function (g) {
        (g.players || []).forEach(function (p) {
          // "허종선(설진안)" 처럼 게스트가 함께 앉은 자리는 회원 참석으로 세지 않습니다.
          if (String(p).indexOf('(') >= 0) return;
          if (plainName(p) === name) n++;
        });
      });
    });
    return n;
  }
  function attendanceDetail(name, year) {
    var out = [];
    roundsOf(year).forEach(function (d) {
      (state.roundSchedule[d].groups || []).forEach(function (g) {
        if ((g.players || []).some(function (p) { return String(p).indexOf('(') < 0 && plainName(p) === name; })) {
          out.push({ date: d, venue: state.roundSchedule[d].venue || '', group: g.name || '', course: g.course || '', tee: g.tee || '' });
        }
      });
    });
    return out;
  }
  function buddyTotal(name, year) {
    var n = 0;
    (state.buddyRecords || []).forEach(function (b) {
      if (String(b.year) === String(year) && b.name === name && !b.guest) n += num(b.count);
    });
    return n;
  }
  function buddyDetail(name, year) {
    return (state.buddyRecords || []).filter(function (b) { return String(b.year) === String(year) && b.name === name; });
  }
  function duesStatus(row) {
    if (!row) return 'none';
    if (row.paid === true || (row.paid === undefined && num(row.amount) > 0)) return 'paid';
    if (String(row.note || '').indexOf('회비없음') >= 0) return 'exempt';
    if (row.role === '직전회장') return 'pause';
    return 'unpaid';
  }
  var STATUS_TEXT = { paid: '납부', unpaid: '미납', exempt: '면제', pause: '휴회', none: '미정' };

  function photosOf(year) {
    var out = [];
    Object.keys(state.roundPhotos || {}).forEach(function (d) {
      if (yearOf(d) !== String(year)) return;
      (state.roundPhotos[d] || []).forEach(function (p) { out.push({ date: d, id: p.id, name: p.name, file: p.file }); });
    });
    return out;
  }

  /* ---------------------------------------------------------------- DB */
  function headers(extra) {
    var h = { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json' };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }
  function setSync(text, kind) {
    var chip = $('syncChip'); if (!chip) return;
    chip.textContent = text;
    chip.className = 'chip' + (kind ? ' ' + kind : '');
  }
  function pullRemote(silent) {
    return fetch(CFG.url + '/rest/v1/bk_rooms?select=data,updated_at&code=eq.' + encodeURIComponent(CFG.code), { headers: headers(), cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (rows) {
        var row = rows && rows[0];
        if (!row || !row.data || !Array.isArray(row.data.members) || !row.data.members.length) {
          setSync('⚠️ 서버 자료 없음 · 기기 저장본', 'warn');
          return;
        }
        var incoming = normalize(row.data);
        if (incoming.version < 2) { setSync('⚠️ 이전 형식 자료 · 기기 저장본', 'warn'); return; }
        if (remoteUpdatedAt && row.updated_at === remoteUpdatedAt) { setSync('🟢 실시간 DB 연동', 'ok'); return; }
        // 관리자가 저장 중이면 덮어쓰지 않음
        if (pendingWrites > 0) return;
        var prevStamp = state.savedAt || '';
        state = incoming;
        remoteUpdatedAt = row.updated_at || '';
        cacheLocal();
        renderAll();
        setSync('🟢 실시간 DB 연동', 'ok');
        if (!silent && prevStamp && state.savedAt && state.savedAt !== prevStamp) toast('공용 DB의 새 자료를 불러왔어요.');
      })
      .catch(function () { setSync('⚠️ 오프라인 · 기기 저장본', 'warn'); });
  }
  function pushRemote() {
    pendingWrites++;
    state.savedAt = new Date().toISOString();
    state.version = 2;
    setSync('⏳ DB 저장 중...', '');
    return fetch(CFG.url + '/rest/v1/bk_rooms?code=eq.' + encodeURIComponent(CFG.code), {
      method: 'PATCH',
      headers: headers({ Prefer: 'return=representation' }),
      body: JSON.stringify({ data: state, updated_at: new Date().toISOString() })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (rows) {
      if (rows && rows[0] && rows[0].updated_at) remoteUpdatedAt = rows[0].updated_at;
      pendingWrites--;
      cacheLocal();
      paintSavedAt();
      setSync('🟢 실시간 DB 연동', 'ok');
    }).catch(function (e) {
      pendingWrites--;
      cacheLocal();
      paintSavedAt();
      setSync('⚠️ 저장 실패 · 이 기기에만 저장됨', 'warn');
      toast('공용 DB 저장에 실패했어요. 잠시 뒤 다시 시도해 주세요.');
    });
  }
  function cacheLocal() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(state)); } catch (e) { }
  }
  function loadLocal() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.members) || !d.members.length) return null;
      return normalize(d);
    } catch (e) { return null; }
  }
  function paintSavedAt() {
    var el = $('savedAt'); if (!el) return;
    el.textContent = state.savedAt ? '마지막 저장: ' + stampText(state.savedAt) + ' · 공용 DB(모든 기기 공유)' : '';
  }
  function commit(message) {
    cacheLocal();
    paintSavedAt();
    renderAll();
    if (message) toast(message);
    pushRemote();
  }
  function loadReceipts() {
    if (receipts) return Promise.resolve(receipts);
    return fetch(CFG.url + '/rest/v1/bk_rooms?select=data&code=eq.' + encodeURIComponent(CFG.receiptsCode), { headers: headers(), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) { receipts = (rows[0] && rows[0].data && rows[0].data.items) || {}; return receipts; })
      .catch(function () { receipts = {}; return receipts; });
  }
  function receiptFor(id) {
    if (!id) return Promise.resolve('');
    if (receipts && receipts[id]) return Promise.resolve(receipts[id]);
    return fetch(CFG.url + '/rest/v1/bk_rooms?select=data&code=eq.' + encodeURIComponent('GOOD_BROTHERS_GOLF_RECEIPT_' + String(id).toUpperCase()), { headers: headers(), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var url = (rows[0] && rows[0].data && rows[0].data.image) || '';
        if (url) { receipts = receipts || {}; receipts[id] = url; return url; }
        // 각 건별 행이 없을 때만 모음 행(초기 이식 자료)을 찾습니다.
        return loadReceipts().then(function (map) { return (map && map[id]) || ''; });
      }).catch(function () { return ''; });
  }
  function saveNewReceipt(id, dataUrl) {
    return fetch(CFG.url + '/rest/v1/bk_rooms', {
      method: 'POST',
      headers: headers({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ code: 'GOOD_BROTHERS_GOLF_RECEIPT_' + String(id).toUpperCase(), data: { image: dataUrl, at: new Date().toISOString() } })
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return true; }).catch(function () { return false; });
  }
  function loadGolfLive() {
    if (golfLive) return Promise.resolve(golfLive);
    if (golfLoadPromise) return golfLoadPromise;
    golfLoadPromise = fetch(CFG.url + '/rest/v1/bk_rooms?select=data,updated_at&code=eq.' + encodeURIComponent(CFG.teeCode + '_SUMMARY'), { headers: headers(), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var row = rows && rows[0];
        golfLive = (row && row.data && row.data.courses) ? row.data : null;
        if (golfLive && !golfLive.checkedAt && row.updated_at) golfLive.checkedAt = row.updated_at;
        return golfLive;
      })
      .catch(function () { golfLive = null; return null; }).then(function (v) { golfLoadPromise = null; return v; });
    return golfLoadPromise;
  }
  var courseCache = {};
  function loadCourseDetail(id) {
    if (courseCache[id]) return Promise.resolve(courseCache[id]);
    return fetch(CFG.url + '/rest/v1/bk_rooms?select=data&code=eq.' + encodeURIComponent(CFG.teeCode + '_' + id), { headers: headers(), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var d = (rows[0] && rows[0].data) || null;
        if (d) courseCache[id] = d;
        return d;
      }).catch(function () { return null; });
  }

  /* ---------------------------------------------------------------- 공용 UI */
  function isAdmin() { return admin; }
  function applyAdmin() {
    var nodes = document.querySelectorAll('[data-admin-only]');
    for (var i = 0; i < nodes.length; i++) nodes[i].hidden = !admin;
    var chip = $('adminChip');
    if (chip) {
      chip.textContent = admin ? '🔓 관리자 모드 · 로그아웃' : '🔒 관리자 로그인';
      chip.className = 'chip' + (admin ? ' admin' : '');
    }
  }
  function askPin() {
    if (admin) {
      admin = false;
      try { sessionStorage.removeItem(ADMIN_KEY); localStorage.removeItem(ADMIN_KEY); } catch (e) { }
      applyAdmin(); renderAll(); toast('관리자 모드를 끝냈어요.');
      return;
    }
    openModal({
      title: '관리자 로그인',
      desc: '집행부 PIN 4자리를 넣어 주세요. 열람은 누구나 할 수 있고, 수정·삭제·회계·회원 관리만 인증이 필요합니다.',
      fields: [{ key: 'pin', label: 'PIN', type: 'password', placeholder: '••••', inputmode: 'numeric' }],
      submitText: '들어가기',
      onSubmit: function (v) {
        if (String(v.pin || '').trim() !== ADMIN_PIN) return 'PIN이 맞지 않습니다.';
        admin = true;
        try { sessionStorage.setItem(ADMIN_KEY, '1'); } catch (e) { }
        applyAdmin(); renderAll();
        toast('관리자 모드로 들어왔어요.');
        return null;
      }
    });
  }

  function openModal(opt) {
    var dlg = $('modal');
    $('modalTitle').textContent = opt.title || '';
    $('modalDesc').textContent = opt.desc || '';
    $('modalError').textContent = '';
    var host = $('modalFields');
    host.innerHTML = '';
    (opt.fields || []).forEach(function (f) {
      var wrap = document.createElement('div');
      if (f.full) wrap.className = 'full';
      var lab = document.createElement('label');
      lab.className = 'field';
      lab.textContent = f.label || '';
      lab.setAttribute('for', 'mf_' + f.key);
      var el;
      if (f.type === 'select') {
        el = document.createElement('select');
        (f.options || []).forEach(function (o) {
          var op = document.createElement('option');
          op.value = o.v; op.textContent = o.t;
          if (String(o.v) === String(f.value == null ? '' : f.value)) op.selected = true;
          el.appendChild(op);
        });
      } else if (f.type === 'textarea') {
        el = document.createElement('textarea');
        el.rows = f.rows || 3;
        el.value = f.value == null ? '' : f.value;
      } else {
        el = document.createElement('input');
        el.type = f.type || 'text';
        if (f.inputmode) el.inputMode = f.inputmode;
        if (f.type === 'number') { el.step = f.step || 'any'; if (f.min != null) el.min = f.min; }
        el.value = f.value == null ? '' : f.value;
        if (f.placeholder) el.placeholder = f.placeholder;
      }
      el.id = 'mf_' + f.key;
      el.dataset.fieldKey = f.key;
      if (f.hint) { el.setAttribute('aria-describedby', 'mh_' + f.key); }
      wrap.appendChild(lab); wrap.appendChild(el);
      if (f.hint) {
        var h = document.createElement('p'); h.className = 'lead'; h.id = 'mh_' + f.key;
        h.style.margin = '4px 0 0'; h.textContent = f.hint; wrap.appendChild(h);
      }
      host.appendChild(wrap);
    });
    var submit = $('modalSubmit');
    submit.textContent = opt.submitText || '저장';
    var old = $('modalDelete');
    if (old) old.remove();
    if (opt.onDelete) {
      var del = document.createElement('button');
      del.type = 'button'; del.id = 'modalDelete'; del.className = 'btn danger'; del.textContent = '삭제';
      del.addEventListener('click', function () {
        if (!confirm('정말 삭제할까요? 되돌릴 수 없습니다.')) return;
        opt.onDelete(); dlg.close();
      });
      submit.parentNode.insertBefore(del, submit);
    }
    $('modalForm').onsubmit = function (e) {
      e.preventDefault();
      var values = {};
      (opt.fields || []).forEach(function (f) {
        var el = $('mf_' + f.key);
        values[f.key] = el ? el.value : '';
      });
      var err = opt.onSubmit(values);
      if (err) { $('modalError').textContent = err; return; }
      dlg.close();
    };
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var first = host.querySelector('input,select,textarea');
    if (first) setTimeout(function () { first.focus(); }, 80);
  }
  function openInfo(title, html) {
    $('infoTitle').textContent = title;
    $('infoBody').innerHTML = html;
    var d = $('info');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }

  /* ---------------------------------------------------------------- 렌더 */
  function renderAll() {
    var ys = $('yearSel');
    var list = years();
    if (!list.length || list.indexOf(ui.year) < 0) ui.year = list[list.length - 1];
    ys.innerHTML = list.map(function (y) { return '<option value="' + y + '"' + (y === ui.year ? ' selected' : '') + '>' + y + '년</option>'; }).join('');
    renderNav();
    renderHome();
    renderMembers();
    renderDues();
    renderLedger();
    renderRounds();
    renderGallery();
    if (ui.tab === 'golf') {
      renderGolf();
      if (!golfLive) loadGolfLive().then(function () { if (ui.tab === 'golf') renderGolf(); });
    }
    paintSavedAt();
  }
  function renderNav() {
    var btns = document.querySelectorAll('.gb-nav .tab');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-tab') === ui.tab;
      btns[i].className = 'tab' + (on ? ' on' : '');
      btns[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    var pages = document.querySelectorAll('.page');
    for (var j = 0; j < pages.length; j++) {
      pages[j].className = 'page' + (pages[j].id === 'page-' + ui.tab ? ' on' : '');
    }
  }

  /* ---- 대시보드 ---- */
  function renderHome() {
    var y = ui.year, s = yearSummary(y), b = bankBalances(y);
    $('dashYear').textContent = y + '년';
    $('summaryYear').textContent = y + '년 회계 현황';
    $('summaryCaption').textContent = y + '년 장부 잔액 (이월금 포함)';
    $('statIncome').textContent = won(s.income);
    $('statExpense').textContent = won(s.expense);
    $('ledgerBalance').textContent = won(s.balance);

    $('bankCards').innerHTML = state.meta.banks.map(function (bank) {
      var amount = bank.kind === 'deposit' ? b.deposit : b.general;
      return '<article class="bank-card ' + (bank.kind === 'deposit' ? 'deposit' : 'general') + '">'
        + '<div class="bc-top"><span class="bc-pill">' + esc(bank.label) + '</span><span class="bc-bank">' + esc(bank.kind === 'deposit' ? '정기예금' : '일반회계') + '</span></div>'
        + '<div><div class="bc-account">' + esc(bank.bank) + ' · ' + esc(bank.account) + '</div>'
        + '<div class="bc-holder">예금주 ' + esc(bank.holder) + '</div>'
        + '<div class="bc-caption">' + (bank.kind === 'deposit' ? '현재 정기예금 잔액' : '일반회계 잔액') + '</div>'
        + '<div class="bc-amount">' + won(amount) + '</div></div></article>';
    }).join('');

    var ts = transfersOf(y);
    $('transferRows').innerHTML = ts.length ? ts.map(function (t) {
      var dir = t.direction === 'generalToDeposit' ? '일반회계 → 정기예금' : '정기예금 → 일반회계';
      return '<tr><td>' + esc(t.date) + '</td><td>' + esc(dir) + '</td><td>' + esc(t.memo || '') + '</td>'
        + '<td class="num">' + won(t.amount) + '</td>'
        + (admin ? '<td><button class="btn tiny danger" type="button" data-transfer-del="' + esc(t.id) + '">삭제</button></td>' : '')
        + '</tr>';
    }).join('') : '<tr><td colspan="' + (admin ? 5 : 4) + '" class="muted">등록된 이체 내역이 없습니다.</td></tr>';
  }

  /* ---- 회원 ---- */
  function renderMembers() {
    var y = ui.year;
    $('execYear').textContent = y + '년 집행부';
    var execs = sortedMembers().filter(function (m) { return EXEC_ROLES.indexOf(m.role) >= 0; });
    $('execRows').innerHTML = execs.length ? execs.map(function (m) {
      return '<div class="exec-row"><div class="exec-role">' + esc(m.role) + '</div><div class="exec-name">' + esc(m.name) + '</div></div>';
    }).join('') : '<div class="exec-row"><div class="exec-role">—</div><div class="exec-name">등록 없음</div></div>';

    var q = (ui.search || '').trim();
    var list = sortedMembers().filter(function (m) {
      if (!q) return true;
      return (m.name + ' ' + m.role).indexOf(q) >= 0;
    });
    $('memberCount').textContent = list.length + '명';
    $('memberBasis').textContent = '오늘까지 등록된 조편성 기준입니다. 횟수를 누르면 날짜와 골프장이 나옵니다.';
    $('memberAttendanceHead').textContent = y + '년 라운딩';
    $('memberRows').innerHTML = list.map(function (m, idx) {
      var n = attendance(m.name, y);
      var avatar = m.photo
        ? '<span class="avatar"><img src="' + esc(m.photo) + '" alt="" loading="lazy" onerror="this.remove()" /></span>'
        : '<span class="avatar">' + esc(m.name.slice(0, 1)) + '</span>';
      var roleCls = EXEC_ROLES.indexOf(m.role) >= 0 ? ' exec' : (/회장|고문/.test(m.role) ? ' past' : '');
      var phone = String(m.phone || '').replace(/[^0-9]/g, '');
      var contact = phone
        ? '<span class="contact-links">'
        + '<a href="tel:' + phone + '" aria-label="' + esc(m.name) + ' 전화" title="전화">' + ICON_PHONE + '</a>'
        + '<a href="sms:' + phone + '" aria-label="' + esc(m.name) + ' 문자" title="문자">' + ICON_SMS + '</a></span>'
        : '<span class="muted">—</span>';
      return '<tr>'
        + '<td>' + (idx + 1) + '</td>'
        + '<td><span class="role-tag' + roleCls + '">' + esc(m.role) + '</span></td>'
        + '<td><span class="who">' + avatar + '<b>' + esc(m.name) + '</b></span></td>'
        + '<td>' + contact + '</td>'
        + '<td><button class="count-badge" type="button" data-attendance="' + esc(m.name) + '">' + n + '회</button></td>'
        + (admin ? '<td><button class="btn tiny" type="button" data-member-edit="' + (num(m.no) || '') + '">수정</button></td>' : '')
        + '</tr>';
    }).join('');
  }
  var ICON_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 18 18 0 0 1-7.9-2.8 18 18 0 0 1-5.9-6 18 18 0 0 1-2.8-7.9A2 2 0 0 1 5.2 3h3a2 2 0 0 1 2 1.7l.5 2.9a2 2 0 0 1-.5 2.1l-1.3 1.3a14 14 0 0 0 5.9 5.9l1.3-1.3a2 2 0 0 1 2.1-.5l2.1.5a2 2 0 0 1 1.7 1.3z"></path></svg>';
  var ICON_SMS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 4H3v13h4v4l5-4h9z"></path><path d="M7 9h10M7 12h7"></path></svg>';

  /* ---- 회비 ---- */
  function renderDues() {
    var y = ui.year;
    var sorted = duesOf(y).map(function (r, i) { return { r: r, i: i }; });
    sorted.sort(function (a, b) {
      var ra = roleRank(a.r.role), rb = roleRank(b.r.role);
      if (ra !== rb) return ra - rb;
      return a.i - b.i;
    });
    var annual = num(state.meta.duesAnnual);
    var paid = 0, unpaid = 0, exempt = 0, pause = 0;
    sorted.forEach(function (x) {
      var st = duesStatus(x.r);
      if (st === 'paid') paid++;
      else if (st === 'exempt') exempt++;
      else if (st === 'pause') pause++;
      else unpaid++;
    });
    $('duesYearPill').textContent = y + '년';
    $('duesBuddyHead').textContent = '버디 개수';
    $('duesSummary').innerHTML =
      statHtml(y + '년 납부 합계 (정액 기준)', won(paid * annual)) +
      statHtml('연회비', won(annual)) +
      statHtml('납부 인원', paid + '명') +
      statHtml('미납 인원', unpaid + '명') +
      statHtml('면제 인원', exempt + '명') +
      statHtml('휴회 인원', pause + '명');

    $('duesRows').innerHTML = sorted.length ? sorted.map(function (x, n) {
      var r = x.r, idx = x.i;
      var st = duesStatus(r);
      var buddy = buddyTotal(r.name, y);
      var roleCls = EXEC_ROLES.indexOf(r.role) >= 0 ? ' exec' : (/회장|고문/.test(r.role) ? ' past' : '');
      return '<tr>'
        + '<td>' + (n + 1) + '</td>'
        + '<td><span class="role-tag' + roleCls + '">' + esc(r.role || '회원') + '</span></td>'
        + '<td><b>' + esc(r.name) + '</b></td>'
        + '<td><button class="state-btn ' + st + '" type="button" data-dues="' + idx + '" aria-label="' + esc(r.name) + ' ' + STATUS_TEXT[st] + '">' + STATUS_TEXT[st] + '</button></td>'
        + '<td><button class="count-badge" type="button" data-buddy="' + idx + '">' + buddy + '개</button></td>'
        + (admin ? '<td><button class="btn tiny" type="button" data-dues-edit="' + idx + '">수정</button></td>' : '')
        + '</tr>';
    }).join('') : '<tr><td colspan="' + (admin ? 6 : 5) + '" class="muted">이 연도의 회비 명단이 없습니다. 관리자 로그인 후 추가할 수 있어요.</td></tr>';
  }
  function statHtml(label, value, cls) {
    return '<div class="stat"><small>' + label + '</small><strong' + (cls ? ' class="' + cls + '"' : '') + '>' + value + '</strong></div>';
  }

  /* ---- 수입·지출 ---- */
  function renderLedger() {
    var y = ui.year, s = yearSummary(y);
    $('ledgerYearPill').textContent = y + '년';
    $('ledgerSummary').innerHTML =
      statHtml((y - 1) + '년 이월금', won(s.opening)) +
      statHtml('총수입 (이월금 포함)', won(s.income), 'inc') +
      statHtml('총지출', won(s.expense), 'exp') +
      statHtml('차액 (이월금 포함)', won(s.balance));

    var rows = ledgerOf(y).map(function (r, i) { return Object.assign({ _i: i }, r); });
    var q = (ui.search || '').trim();
    if (q) rows = rows.filter(function (r) { return (r.memo + ' ' + r.type + ' ' + r.date).indexOf(q) >= 0; });
    if (ui.start) rows = rows.filter(function (r) { return r.date >= ui.start; });
    if (ui.end) rows = rows.filter(function (r) { return r.date <= ui.end; });

    // 기간 합계
    var ps = $('periodSummary');
    if (ui.start || ui.end) {
      var pi = 0, pe = 0;
      rows.forEach(function (r) { pi += num(r.income); pe += num(r.expense); });
      ps.innerHTML = statHtml('기간 수입', won(pi), 'inc') + statHtml('기간 지출', won(pe), 'exp')
        + statHtml('기간 차액', won(pi - pe)) + statHtml('기간 건수', rows.length + '건');
    } else { ps.innerHTML = ''; }

    if (ui.ledgerView === 'daily') {
      $('ledgerHead').innerHTML = '<tr><th>날짜</th><th class="num">수입</th><th class="num">지출</th><th class="num">차액</th><th>건수</th></tr>';
      var byDate = {};
      rows.forEach(function (r) {
        var d = byDate[r.date] = byDate[r.date] || { date: r.date, income: 0, expense: 0, n: 0 };
        d.income += num(r.income); d.expense += num(r.expense); d.n++;
      });
      var days = Object.keys(byDate).sort().reverse();
      $('ledgerRows').innerHTML = days.length ? days.map(function (d) {
        var v = byDate[d];
        return '<tr><td>' + esc(d) + ' <span class="muted">(' + dayName(d) + ')</span></td>'
          + '<td class="num inc">' + (v.income ? '+' + won(v.income) : '') + '</td>'
          + '<td class="num exp">' + (v.expense ? '−' + won(v.expense) : '') + '</td>'
          + '<td class="num">' + won(v.income - v.expense) + '</td><td>' + v.n + '건</td></tr>';
      }).join('') : '<tr><td colspan="5" class="muted">자료가 없습니다.</td></tr>';
      return;
    }

    $('ledgerHead').innerHTML = '<tr><th>일자·구분</th><th>내용</th><th class="num">금액</th>' + (admin ? '<th>관리</th>' : '') + '</tr>';
    var html = '';
    if (!q && !ui.start && !ui.end) {
      html += '<tr class="opening-row"><td>' + y + '-01-01 <span class="pill">이월금</span></td>'
        + '<td><button class="ledger-open" type="button" data-entry="-1"><span>(자동 반영) ' + (y - 1) + '년 이월금</span><span class="ledger-more">›</span></button></td>'
        + '<td class="num inc">+' + won(s.opening) + '</td>' + (admin ? '<td></td>' : '') + '</tr>';
    }
    html += rows.length ? rows.map(function (r) {
      var amt = '';
      if (num(r.income)) amt += '<span class="inc">+' + won(r.income) + '</span>';
      if (num(r.income) && num(r.expense)) amt += ' ';
      if (num(r.expense)) amt += '<span class="exp">−' + won(r.expense) + '</span>';
      if (!amt) amt = '<span class="muted">0원</span>';
      return '<tr><td>' + esc(r.date) + ' <span class="muted">' + esc(r.type || '') + '</span></td>'
        + '<td><button class="ledger-open" type="button" data-entry="' + r._i + '">' + esc(r.memo || '(내용 없음)') + '<span class="ledger-more">›</span></button></td>'
        + '<td class="num">' + amt + '</td>'
        + (admin ? '<td><button class="btn tiny" type="button" data-entry-edit="' + r._i + '">수정</button></td>' : '')
        + '</tr>';
    }).join('') : '<tr><td colspan="' + (admin ? 4 : 3) + '" class="muted">자료가 없습니다.</td></tr>';
    $('ledgerRows').innerHTML = html;
  }

  /* ---- 라운딩 ---- */
  function renderRounds() {
    var y = ui.year, dates = roundsOf(y), today = todayISO();
    var upcoming = dates.filter(function (d) { return d >= today; });
    var target = upcoming.length ? upcoming[0] : dates[dates.length - 1];
    var notice = $('roundNotice');
    if (target) {
      var r = state.roundSchedule[target];
      var teeRows = (r.groups || []).map(function (g) {
        return '<span><b>' + esc(g.name || '') + '</b> ' + esc(g.course || '') + ' ' + esc(g.tee || '') + '</span>';
      });
      notice.innerHTML = '<div class="round-notice"><strong>📢 ' + (target >= today ? '정기 라운딩 한 달 전 공지' : '최근 라운딩 안내') + '</strong>'
        + '<div class="notice-meta"><time datetime="' + target + '">' + esc(target) + ' (' + dayName(target) + ')</time>'
        + '<span class="pill">' + esc(r.venue || '') + '</span></div>'
        + '<div class="notice-tee">' + (r.tee ? '<span>티업 ' + esc(r.tee) + '</span>' : '') + (teeRows.length ? teeRows.join('') : '') + '</div></div>';
    } else {
      notice.innerHTML = '<p class="lead">' + y + '년 라운딩 일정이 아직 없습니다.</p>';
    }

    var list = dates.slice().reverse();
    $('roundGroups').innerHTML = list.map(function (d) {
      var r = state.roundSchedule[d];
      var groups = (r.groups || []);
      var people = 0;
      groups.forEach(function (g) { people += (g.players || []).length; });
      var cards = groups.map(function (g) {
        var players = (g.players || []).map(function (p) {
          var isGuest = plainName(p) !== String(p) || (g.guests || []).indexOf(p) >= 0 || !memberByName(plainName(p));
          return '<li><span>' + esc(String(p)) + '</span>' + (isGuest ? '<span class="guest-badge">게스트</span>' : '') + '</li>';
        }).join('');
        return '<div class="team"><strong>' + esc(g.name || '') + '</strong>'
          + '<div class="course">' + esc(g.course || '') + (g.tee ? ' · 티업 ' + esc(g.tee) : '') + '</div>'
          + '<ul class="players">' + players + '</ul></div>';
      }).join('');
      var mealHtml = '';
      if (r.mealFee) {
        var mf = r.mealFee;
        var per = Number(mf.perGroup || 100000);
        var confirmed = Array.isArray(mf.confirmedGroups) ? mf.confirmedGroups : [];
        var totalGroups = groups.length || 3;
        var doneCnt = confirmed.length;
        var mealItems = groups.map(function (g) {
          var isDone = confirmed.indexOf(g.name) !== -1;
          return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;margin-top:6px;">'
            + '<div style="font-size:12.5px"><strong>' + esc(g.name || '') + '</strong> <span style="color:#64748b">· ' + esc(g.course || '') + ' ' + esc(g.tee || '') + '</span></div>'
            + '<div style="display:flex;align-items:center;gap:6px">'
            + '<span style="font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;' + (isDone ? 'background:#dcfce7;color:#15803d' : 'background:#fef3c7;color:#b45309') + '">' + (isDone ? '장부 기록 완료' : '미확인') + '</span>'
            + (admin ? '<button class="btn tiny" type="button" data-meal-toggle="' + d + '|' + esc(g.name || '') + '">' + (isDone ? '확인 취소' : '납부 확인') + '</button>' : '')
            + '</div></div>';
        }).join('');
        mealHtml = '<div class="memo" style="background:#f8fafc;border-color:#cbd5e1;margin-top:10px">'
          + '<b>' + esc(mf.title || '조별 식대 납부 현황') + '</b>'
          + (mf.note ? '<div style="font-size:12px;color:#475569;margin:4px 0 6px">' + esc(mf.note) + '</div>' : '')
          + '<div style="font-size:12.5px;font-weight:700;color:#0f5132">확인 ' + doneCnt + '/' + totalGroups + '조 · ' + won(doneCnt * per) + ' / ' + won(totalGroups * per) + '</div>'
          + mealItems + '</div>';
      }
      return '<article class="round-card" id="round-' + d + '">'
        + '<h4><time datetime="' + d + '">' + esc(d) + ' (' + dayName(d) + ')</time><span class="venue">' + esc(r.venue || '') + '</span></h4>'
        + '<small>' + groups.length + '개 조 · ' + people + '명' + (r.tee ? ' · ' + esc(r.tee) : '') + '</small>'
        + (groups.length ? '<div class="group-grid">' + cards + '</div>' : '<p class="lead">조편성이 아직 없습니다.</p>')
        + (r.groupMemo ? '<div class="memo"><b>공지사항</b>' + esc(r.groupMemo) + '</div>' : '')
        + mealHtml
        + (admin ? '<div class="actions" style="margin-top:10px"><button class="btn tiny" type="button" data-round-edit="' + d + '">일정·조편성 수정</button>'
          + '<button class="btn tiny danger" type="button" data-round-del="' + d + '">일정 삭제</button></div>' : '')
        + '</article>';
    }).join('') || '<p class="lead">아직 라운딩 일정이 없습니다.</p>';

    $('annualCount').textContent = y + '년 · 총 ' + dates.length + '회';
    $('annualRows').innerHTML = dates.slice().reverse().map(function (d) {
      var r = state.roundSchedule[d];
      var photos = (state.roundPhotos[d] || []).length;
      var stateTxt = d >= today ? '공지 중' : '종료';
      return '<tr><td><b>' + esc(d) + ' (' + dayName(d) + ')</b></td>'
        + '<td>' + esc(r.venue || '') + '</td>'
        + '<td>' + esc(r.tee || '') + '</td>'
        + '<td><span class="pill' + (d >= today ? '' : ' warn') + '">' + (d >= today ? '' : '🔒 ') + stateTxt + '</span></td>'
        + '<td>' + (photos ? '<button class="btn tiny" type="button" data-goto-gallery="' + d + '">첨부 사진 ' + photos + '장</button>' : '<span class="muted">—</span>') + '</td>'
        + (admin ? '<td><button class="btn tiny" type="button" data-round-edit="' + d + '">수정</button></td>' : '')
        + '</tr>';
    }).join('') || '<tr><td colspan="' + (admin ? 6 : 5) + '" class="muted">등록된 일정이 없습니다.</td></tr>';
  }

  /* ---- 갤러리 ---- */
  function renderGallery() {
    var yearsList = Object.keys(state.roundPhotos || {}).sort();
    if (!yearsList.length) {
      $('galleryYear').innerHTML = '<option value="">—</option>';
      $('galleryDate').innerHTML = '<option value="">—</option>';
      $('galleryGrid').innerHTML = '<p class="lead">아직 등록된 사진이 없습니다.</p>';
      return;
    }
    var yearsSet = [];
    yearsList.forEach(function (d) { var y = yearOf(d); if (yearsSet.indexOf(y) < 0) yearsSet.push(y); });
    if (!ui.galleryYear || yearsSet.indexOf(ui.galleryYear) < 0) ui.galleryYear = yearsSet[yearsSet.length - 1];
    $('galleryYear').innerHTML = yearsSet.map(function (y) { return '<option value="' + y + '"' + (y === ui.galleryYear ? ' selected' : '') + '>' + y + '년</option>'; }).join('');
    var dates = yearsList.filter(function (d) { return yearOf(d) === ui.galleryYear; });
    if (!ui.galleryDate || dates.indexOf(ui.galleryDate) < 0) ui.galleryDate = dates[dates.length - 1];
    $('galleryDate').innerHTML = dates.map(function (d) { return '<option value="' + d + '"' + (d === ui.galleryDate ? ' selected' : '') + '>' + d + ' (' + dayName(d) + ')</option>'; }).join('');

    var items = state.roundPhotos[ui.galleryDate] || [];
    $('galleryGrid').innerHTML = items.length ? items.map(function (p) {
      return '<figure class="gal-item">'
        + '<button type="button" style="border:0;padding:0;background:none;width:100%" data-photo="' + esc(p.file) + '" aria-label="' + esc(p.name) + ' 크게 보기">'
        + '<img src="' + esc(p.file) + '" alt="' + esc(ui.galleryDate) + ' 라운딩 사진" loading="lazy" /></button>'
        + '<figcaption class="cap">' + esc(ui.galleryDate) + '</figcaption>'
        + (admin ? '<button class="del" type="button" data-photo-del="' + esc(p.id) + '">삭제</button>' : '')
        + '</figure>';
    }).join('') : '<p class="lead">이 날짜에 등록된 사진이 없습니다.</p>';
  }

  /* ---- 골프장 비교 ---- */
  function renderGolf() {
    var selR = $('golfRegion'), selC = $('golfCourse'), selD = $('golfDate');
    if (selR.options.length === 0) {
      selR.innerHTML = '<option value="">전체 지역</option>' + REGIONS.map(function (r, i) { return '<option value="' + i + '">' + esc(r) + '</option>'; }).join('');
    }
    var listCourses = COURSES.filter(function (c) { return ui.golfRegion === '' || c.region === Number(ui.golfRegion); })
      .slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ko', { numeric: true }); });
    selC.innerHTML = '<option value="">전체 골프장</option>' + listCourses.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + (NINE_HOLE.indexOf(c.id) >= 0 ? ' · 9홀' : '') + '</option>'; }).join('');
    if (ui.golfCourse !== '') selC.value = ui.golfCourse;

    var dates = (golfLive && golfLive.dates) || [];
    if (!dates.length) {
      var t = todayISO(), d = new Date(t + 'T00:00:00+09:00');
      for (var i = 1; i <= 3; i++) {
        var n = new Date(d.getTime() + i * 86400000);
        dates.push(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(n));
      }
    }
    if (!ui.golfDatePicked || dates.indexOf(ui.golfDate) < 0) {
      ui.golfDate = dates.indexOf(todayISO()) >= 0 ? todayISO() : dates[0];
    }
    selD.innerHTML = dates.map(function (d) { return '<option value="' + d + '"' + (d === ui.golfDate ? ' selected' : '') + '>' + d.slice(5).replace('-', '/') + ' (' + dayName(d) + ')</option>'; }).join('');
    $('golfDateWrap').style.display = ui.golfView === 'fee' ? 'none' : '';

    var meta = $('golfStatus');
    if (!golfLive) meta.textContent = '잔여티 자료를 불러오는 중입니다… (처음 한 번만 내려받습니다)';
    else meta.textContent = '확인 시각 ' + stampText(golfLive.checkedAt) + ' · 공개 비교자료 기준 · 예약처에서 최종 확인';

    var host = $('golfList');
    if (ui.golfView === 'fee') {
      var fees = COURSES.filter(function (c) { return Number.isFinite(c.weekday) && (ui.golfRegion === '' || c.region === Number(ui.golfRegion)) && (ui.golfCourse === '' || c.id === Number(ui.golfCourse)); });
      fees.sort(function (a, b) { return perPerson(a) - perPerson(b); });
      host.innerHTML = fees.map(function (c) {
        return '<button class="golf-row" type="button" data-golf-course="' + c.id + '">'
          + '<span class="nm"><b>' + esc(c.name) + '</b><small>' + esc(REGIONS[c.region]) + '</small></span>'
          + '<span class="stat-mini"><b>' + won(perPerson(c)) + '</b><small>주중 1인 · 주말 ' + won(perPerson(c, true)) + '</small></span>'
          + '</button>';
      }).join('') || '<p class="lead">요금표가 있는 골프장이 없습니다.</p>';
      return;
    }

    var shown = listCourses.filter(function (c) { return ui.golfCourse === '' || c.id === Number(ui.golfCourse); });
    var scored = shown.map(function (c) {
      var d = golfLive && golfLive.courses ? golfLive.courses[String(c.id)] : null;
      var count = d && d.counts ? num(d.counts[ui.golfDate]) : 0;
      var min = d && d.mins ? num(d.mins[ui.golfDate]) : 0;
      var row = d && d.rows ? (d.rows[ui.golfDate] || null) : null;
      return { c: c, d: d, count: count, min: min, row: row };
    }).filter(function (x) {
      if (!ui.golfProvider) return true;
      return x.count > 0;
    });
    scored.sort(function (a, b) {
      var ka = a.min || 99999999, kb = b.min || 99999999;
      return ka - kb || a.c.name.localeCompare(b.c.name, 'ko');
    });
    host.innerHTML = scored.map(function (x) {
      var sub = '잔여 정보 없음';
      var big = '확인 불가';
      var cur = x.row || {};
      if (x.count) {
        sub = x.count + '개 시간 · ' + (x.d.source || '비교자료');
        big = x.min ? won(x.min) + '~' : '요금 확인';
      } else if (cur.green || cur.teams != null) {
        sub = (cur.teams != null ? '잔여 ' + cur.teams + '팀' : '공식 달력') + ' · 예약처 확인';
        big = cur.green ? won(cur.green) + '~' : '전화 문의';
      } else if (x.d && x.d.status === 'unavailable') {
        sub = '비교자료 없음 · 홈페이지 확인';
      }
      return '<button class="golf-row" type="button" data-golf-course="' + x.c.id + '">'
        + '<span class="nm"><b>' + esc(x.c.name) + (NINE_HOLE.indexOf(x.c.id) >= 0 ? ' · 9홀' : '') + '</b><small>' + esc(sub) + '</small></span>'
        + '<span class="stat-mini"><b>' + big + '</b><small>1인 그린피</small></span></button>';
    }).join('') || '<p class="lead">조건에 맞는 골프장이 없습니다.</p>';
  }
  function perPerson(c, weekend) {
    var green = weekend ? c.weekend : c.weekday;
    if (!Number.isFinite(green)) return 0;
    return green * 1000 + (num(c.cart) + num(c.caddie)) / 4 * 1000;
  }
  function wonFromThousand(v) { return (v * 1000).toLocaleString('ko-KR') + '원'; }

  function openGolfCourse(id) {
    var c = COURSES[id];
    if (!c) return;
    $('golfDlgTitle').textContent = c.name + (NINE_HOLE.indexOf(id) >= 0 ? ' · 9홀 골프장' : '');
    $('golfDlgBody').innerHTML = '<p class="lead">이 골프장의 잔여티·요금을 불러오는 중입니다…</p>';
    var dlg = $('golfDlg');
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
    loadCourseDetail(id).then(function (d) {
      $('golfDlgBody').innerHTML = golfCourseHtml(c, d);
    });
  }

  function golfCourseHtml(c, d) {
    var id = c.id;
    var html = '';
    if (Number.isFinite(c.weekday)) {
      html += '<p class="lead">주중 1인 ' + wonFromThousand(c.weekday + (num(c.cart) + num(c.caddie)) / 4) + ' / 주말 1인 '
        + wonFromThousand(c.weekend + (num(c.cart) + num(c.caddie)) / 4) + ' (그린피 기준 · 카트·캐디 4인 분담)</p>';
    }
    if (!d) {
      html += '<p class="lead">잔여티 자료를 불러오지 못했습니다. 아래 예약처에서 확인해 주세요.</p>';
    } else {
      var dates = (golfLive && golfLive.dates) ? golfLive.dates.slice() : Object.keys(d.teeTimes || {});
      var have = dates.filter(function (dt) { return (d.teeTimes && d.teeTimes[dt] && d.teeTimes[dt].length) || (d.rows || []).some(function (r) { return r.date === dt; }); });
      if (have.length) dates = have;
      if (dates.indexOf(ui.golfDate) < 0 && dates.length) ui.golfDate = dates[0];
      html += '<div class="dates-row">' + dates.map(function (dt) {
        return '<button type="button" class="' + (dt === ui.golfDate ? 'on' : '') + '" data-golf-date="' + dt + '">' + dt.slice(5).replace('-', '/') + ' (' + dayName(dt) + ')</button>';
      }).join('') + '</div>';

      var slots = (d.teeTimes && d.teeTimes[ui.golfDate]) || [];
      var offers = [];
      slots.forEach(function (s) { (s.offers || []).forEach(function (o) { if (!ui.golfProvider || o.provider === ui.golfProvider) offers.push(o); }); });
      if (offers.length) {
        html += '<div class="tablewrap" style="margin-top:8px"><table class="tee-table"><thead><tr><th>시간</th><th>코스</th><th class="num">그린피</th><th>예약</th></tr></thead><tbody>';
        slots.forEach(function (s) {
          var os = (s.offers || []).filter(function (o) { return !ui.golfProvider || o.provider === ui.golfProvider; });
          if (!os.length) return;
          os.sort(function (a, b) { return (b.provider === '카카오골프') - (a.provider === '카카오골프') || num(a.green) - num(b.green); });
          var links = os.map(function (o) {
            return '<a class="provider-link' + (o.provider === '카카오골프' ? ' kakao' : '') + '" href="' + esc(o.url) + '" target="_blank" rel="noreferrer">'
              + esc(o.provider === '카카오골프' ? '카카오골프예약' : o.provider) + ' ' + won(o.green) + '</a>';
          }).join('');
          html += '<tr><td><b>' + esc(s.time) + '</b></td><td>' + esc(s.layout || '') + '</td><td class="num">' + won(os[0].green) + '</td><td>' + links + '</td></tr>';
        });
        html += '</tbody></table></div>';
      } else if (d.rows && d.rows.length) {
        html += '<div class="tablewrap" style="margin-top:8px"><table><thead><tr><th>날짜</th><th class="num">잔여</th><th class="num">그린피</th></tr></thead><tbody>';
        d.rows.slice(0, 14).forEach(function (r) {
          html += '<tr><td>' + esc(r.date) + ' (' + dayName(r.date) + ')</td><td class="num">' + (r.teams != null ? r.teams + '팀' : '—') + '</td>'
            + '<td class="num">' + (r.green ? won(r.green) + '~' : '예약처 확인') + '</td></tr>';
        });
        html += '</tbody></table></div>';
        html += '<p class="lead" style="margin-top:6px">' + esc(d.basis || '공개 비교자료 기준') + ' · ' + esc(d.source || '') + '</p>';
      } else {
        html += '<p class="lead">이 날짜는 직접 연결 가능한 시간이 없습니다. 다른 날짜를 고르거나 예약실로 전화하세요.</p>';
      }
      if (d.checkedAt || (golfLive && golfLive.checkedAt)) html += '<p class="lead">확인 시각 ' + stampText(d.checkedAt || golfLive.checkedAt) + '</p>';
    }
    html += '<div class="actions" style="margin-top:10px">'
      + (d && (d.bookingUrl || d.sourceUrl) ? '<a class="btn secondary" href="' + esc(d.bookingUrl || d.sourceUrl) + '" target="_blank" rel="noreferrer">다른 예약정보 보기</a>' : '')
      + '<a class="btn secondary" href="' + esc(c.href) + '" target="_blank" rel="noreferrer">공식 홈페이지</a>'
      + (c.phone ? '<a class="btn secondary" href="tel:' + c.phone + '">예약실 전화</a>' : '')
      + '</div>';
    return html;
  }

  /* ---------------------------------------------------------------- 관리자 동작 */
  function editMember(no, isNew) {
    var m = null;
    if (!isNew) state.members.forEach(function (x) { if (num(x.no) === num(no)) m = x; });
    openModal({
      title: isNew ? '회원 추가' : '회원 수정',
      desc: '직책은 집행부 명단에도 그대로 반영됩니다.',
      fields: [
        { key: 'name', label: '성명', value: m ? m.name : '' },
        { key: 'role', label: '직책', type: 'select', value: m ? m.role : '회원', options: ['회장', '부회장', '사무국장', '사무차장', '경기이사', '고문', '초대회장', '2대 회장', '3대 회장', '4대 회장', '5대 회장', '6대 회장', '7대 회장', '직전회장', '회원', '입회예정', '명예회원'].map(function (r) { return { v: r, t: r }; }) },
        { key: 'phone', label: '연락처', value: m ? m.phone : '', placeholder: '010-0000-0000' },
        { key: 'no', label: '번호', type: 'number', value: m ? m.no : (Math.max.apply(null, state.members.map(function (x) { return num(x.no); }).concat([0])) + 1) }
      ],
      onDelete: m ? function () {
        state.members = state.members.filter(function (x) { return x !== m; });
        commit(m.name + ' 회원을 지웠어요.');
      } : null,
      onSubmit: function (v) {
        if (!String(v.name || '').trim()) return '성명을 적어 주세요.';
        var row = { no: num(v.no), name: String(v.name).trim(), role: String(v.role || '회원'), phone: String(v.phone || '').trim(), photo: m ? m.photo : '' };
        if (m) {
          state.members = state.members.map(function (x) { return x === m ? row : x; });
          Object.keys(state.duesByYear || {}).forEach(function (y) {
            (state.duesByYear[y] || []).forEach(function (d) { if (d.name === m.name) { d.name = row.name; d.role = row.role; } });
          });
        } else {
          state.members.push(row);
        }
        commit(isNew ? row.name + ' 회원을 추가했어요.' : '회원 정보를 고쳤어요.');
        return null;
      }
    });
  }

  function editDues(index, isNew) {
    var rows = duesOf(ui.year);
    var r = isNew ? null : rows[index];
    var names = state.members.map(function (m) { return { v: m.name, t: m.name + ' (' + m.role + ')' }; });
    openModal({
      title: isNew ? '회비 명단 추가' : '회비 납부 수정',
      desc: ui.year + '년 · 연회비 ' + won(state.meta.duesAnnual),
      fields: isNew
        ? [
          { key: 'name', label: '회원', type: 'select', options: names, value: names.length ? names[0].v : '' },
          { key: 'role', label: '직책', value: '회원' },
          { key: 'amount', label: '납부 금액 (원)', type: 'number', value: 0 },
          { key: 'note', label: '납부일 메모', value: '' }
        ]
        : [
          { key: 'name', label: '성명', value: r.name },
          { key: 'role', label: '직책', value: r.role },
          { key: 'amount', label: '납부 금액 (원)', type: 'number', value: num(r.amount) },
          { key: 'note', label: '납부일 메모', value: r.note || '' },
          { key: 'status', label: '납부 상태', type: 'select', value: duesStatus(r), options: [{ v: 'paid', t: '납부' }, { v: 'unpaid', t: '미납' }, { v: 'exempt', t: '면제' }, { v: 'pause', t: '휴회' }] }
        ],
      onDelete: r ? function () {
        state.duesByYear[String(ui.year)] = rows.filter(function (x) { return x !== r; });
        commit('회비 명단에서 뺐어요.');
      } : null,
      onSubmit: function (v) {
        var amount = num(v.amount);
        var status = v.status || 'paid';
        if (isNew) {
          rows.push({ role: String(v.role || '회원'), name: String(v.name || '').trim(), amount: amount, note: String(v.note || ''), paid: amount > 0 });
        } else {
          r.amount = amount;
          r.note = String(v.note || '');
          r.name = String(v.name || r.name).trim();
          r.role = String(v.role || r.role);
          if (status === 'paid') r.paid = true;
          else if (status === 'unpaid') r.paid = false;
          else { r.paid = false; if (status === 'exempt') r.note = r.note || '회비없음'; }
        }
        commit('회비 정보를 저장했어요.');
        return null;
      }
    });
  }

  function toggleDues(index) {
    var rows = duesOf(ui.year), r = rows[index];
    if (!r) return;
    var st = duesStatus(r);
    if (st === 'paid') {
      r.paid = false; r.amount = 0; if (!r.note) r.note = '';
      commit(r.name + ' → 미납으로 바꿨어요.');
    } else {
      r.paid = true; if (!num(r.amount)) r.amount = num(state.meta.duesAnnual);
      if (!r.note) {
        var t = new Date();
        r.note = String(t.getMonth() + 1).padStart(2, '0') + '월 ' + String(t.getDate()).padStart(2, '0') + '일';
      }
      commit(r.name + ' → 납부완료로 바꿨어요.');
    }
  }

  function showDuesHistory(index) {
    var r = duesOf(ui.year)[index];
    if (!r) return;
    var rows = [];
    Object.keys(state.duesByYear || {}).forEach(function (y) {
      (state.duesByYear[y] || []).forEach(function (x) {
        if (x.name === r.name) rows.push('<tr><td>' + y + '년</td><td>' + esc(STATUS_TEXT[duesStatus(x)]) + '</td><td class="num">' + (num(x.amount) ? won(x.amount) : '—') + '</td><td>' + esc(x.note || '') + '</td></tr>');
      });
    });
    openInfo(r.name + ' 회비 납부 내역',
      '<div class="tablewrap"><table><thead><tr><th>연도</th><th>상태</th><th class="num">금액</th><th>메모</th></tr></thead><tbody>'
      + rows.join('') + '</tbody></table></div>');
  }
  function showBuddy(index) {
    var r = duesOf(ui.year)[index];
    if (!r) return;
    var list = buddyDetail(r.name, ui.year);
    var total = buddyTotal(r.name, ui.year);
    var rows = list.map(function (b) {
      return '<tr><td>' + esc(b.date) + ' (' + dayName(b.date) + ')</td><td class="num">' + num(b.count) + '개</td><td>' + esc(b.venue || '') + '</td><td>' + esc(b.memo || '') + '</td></tr>';
    }).join('');
    openInfo(r.name + ' 버디 ' + total + '개 (' + won(total * num(state.meta.buddyUnit)) + ')',
      rows ? '<div class="tablewrap"><table><thead><tr><th>날짜</th><th class="num">개수</th><th>골프장</th><th>메모</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="muted">' + ui.year + '년 버디 기록이 없습니다.</p>');
  }
  function addBuddy() {
    var names = state.members.map(function (m) { return { v: m.name, t: m.name }; });
    openModal({
      title: '버디 기록 등록',
      desc: '버디 1개당 ' + won(state.meta.buddyUnit) + ' · 회비 탭의 버디 합계에 반영됩니다.',
      fields: [
        { key: 'name', label: '회원', type: 'select', options: names, value: names.length ? names[0].v : '' },
        { key: 'date', label: '날짜', type: 'date', value: todayISO() },
        { key: 'count', label: '버디 개수', type: 'number', value: 1 },
        { key: 'venue', label: '골프장', value: '' },
        { key: 'memo', label: '메모', value: '' }
      ],
      onSubmit: function (v) {
        if (!String(v.name || '').trim()) return '회원을 골라 주세요.';
        state.buddyRecords.push({
          id: uid('buddy'), year: String(ui.year), date: v.date || todayISO(), name: String(v.name).trim(),
          count: Math.max(1, num(v.count)), memo: String(v.memo || ''), venue: String(v.venue || '')
        });
        commit('버디 기록을 추가했어요.');
        return null;
      }
    });
  }

  function editEntry(index) {
    var rows = ledgerOf(ui.year);
    var isNew = index == null;
    var r = isNew ? null : rows[index];
    var types = ['회비', '입회비', '버디기금', '행사비', '경조비', '스폰금', '물품스폰', '식대 스폰', '식대', '이자', '기타', '차량주유지원', '찬조금'];
    openModal({
      title: isNew ? '거래 등록' : '거래 수정',
      desc: ui.year + '년 장부 · 대시보드·통장 합계에 함께 반영됩니다.',
      fields: [
        { key: 'date', label: '날짜', type: 'date', value: r ? r.date : todayISO() },
        { key: 'type', label: '구분', type: 'select', value: r ? r.type : '회비', options: types.map(function (t) { return { v: t, t: t }; }) },
        { key: 'memo', label: '내용', value: r ? r.memo : '', full: true },
        { key: 'income', label: '수입 (원)', type: 'number', value: r ? num(r.income) : 0 },
        { key: 'expense', label: '지출 (원)', type: 'number', value: r ? num(r.expense) : 0 }
      ],
      onDelete: r ? function () {
        state.ledgers[String(ui.year)] = rows.filter(function (x) { return x !== r; });
        commit('거래를 지웠어요.');
      } : null,
      onSubmit: function (v) {
        if (!v.date) return '날짜를 넣어 주세요.';
        var row = { date: v.date, type: String(v.type || ''), memo: String(v.memo || ''), income: num(v.income), expense: num(v.expense) };
        if (r) Object.keys(r).forEach(function (k) { if (k !== '_i') row[k] = r[k]; });  // receiptId 유지
        Object.keys(row).forEach(function (k) {
          if (k === 'date' || k === 'type' || k === 'memo') row[k] = String(row[k]);
          else if (k === 'income' || k === 'expense') row[k] = num(row[k]);
        });
        if (isNew) rows.push(row);
        else state.ledgers[String(ui.year)] = rows.map(function (x, i) { return i === index ? row : x; });
        commit(isNew ? '거래를 등록했어요.' : '거래를 고쳤어요.');
        return null;
      }
    });
  }

  function showEntry(index) {
    if (index < 0) {
      var s = yearSummary(ui.year);
      openInfo(ui.year + '년 이월금', '<p><b>' + won(s.opening) + '</b></p><p class="muted">' + (ui.year - 1) + '년 장부 잔액이 그대로 이월됩니다. 직접 고칠 수는 없고 장부 거래로만 바뀝니다.</p>');
      return;
    }
    var r = ledgerOf(ui.year)[index];
    if (!r) return;
    var html = '<p class="muted" style="margin:0">' + esc(r.date) + ' (' + dayName(r.date) + ') · ' + esc(r.type || '') + '</p>'
      + '<p style="font-size:15px; margin:8px 0">' + esc(r.memo || '(내용 없음)') + '</p>'
      + '<p style="margin:0">' + (num(r.income) ? '<span class="inc">수입 +' + won(r.income) + '</span> ' : '')
      + (num(r.expense) ? '<span class="exp">지출 −' + won(r.expense) + '</span>' : '') + '</p>'
      + '<div id="entryReceipt" style="margin-top:10px"></div>';
    openInfo('거래 상세', html);
    if (r.receiptId) {
      $('entryReceipt').innerHTML = '<p class="lead" style="margin:0">증빙 사진을 불러오는 중…</p>';
      receiptFor(r.receiptId).then(function (url) {
        var host = $('entryReceipt');
        if (!host) return;
        host.innerHTML = url
          ? '<p class="lead" style="margin:0 0 6px">증빙 사진</p><a href="' + esc(url) + '" target="_blank" rel="noreferrer"><img src="' + esc(url) + '" alt="증빙 사진" style="max-width:100%; border-radius:10px" /></a>'
          : '<p class="lead">증빙 사진을 불러오지 못했습니다.</p>';
      });
    }
  }

  function editTransfer(id) {
    var isNew = !id;
    var t = null;
    if (!isNew) state.bankTransfers.forEach(function (x) { if (x.id === id) t = x; });
    openModal({
      title: isNew ? '통장 간 이체 등록' : '이체 수정',
      desc: '이체는 수입·지출 합계에 포함되지 않고 통장 잔액만 옮깁니다.',
      fields: [
        { key: 'date', label: '이체 날짜', type: 'date', value: t ? t.date : todayISO() },
        { key: 'direction', label: '방향', type: 'select', value: t ? t.direction : 'generalToDeposit', options: [{ v: 'generalToDeposit', t: '일반회계 → 정기예금' }, { v: 'depositToGeneral', t: '정기예금 → 일반회계' }] },
        { key: 'amount', label: '금액 (원)', type: 'number', value: t ? num(t.amount) : 0 },
        { key: 'memo', label: '내용', value: t ? t.memo : '', placeholder: '예: 정기예금 신규 예치' }
      ],
      onSubmit: function (v) {
        var row = { id: t ? t.id : uid('tr'), date: v.date, direction: v.direction, amount: num(v.amount), memo: String(v.memo || '') };
        if (!row.amount) return '금액을 넣어 주세요.';
        if (t) state.bankTransfers = state.bankTransfers.map(function (x) { return x === t ? row : x; });
        else state.bankTransfers.push(row);
        commit('이체 내역을 저장했어요.');
        return null;
      }
    });
  }

  function editRound(date) {
    var isNew = !date;
    var r = isNew ? { venue: '', tee: '', groups: [], groupMemo: '' } : state.roundSchedule[date];
    var groupsText = (r.groups || []).map(function (g) {
      return (g.name || '') + '|' + (g.course || '') + '|' + (g.tee || '') + '|' + (g.players || []).join(',');
    }).join('\n');
    openModal({
      title: isNew ? '라운딩 일정 추가' : '라운딩 일정 수정',
      desc: '조 편성은 한 줄에 한 조씩 “조이름|코스|티업|이름,이름,이름” 형식으로 적습니다.',
      fields: [
        { key: 'date', label: '날짜', type: 'date', value: isNew ? todayISO() : date },
        { key: 'venue', label: '골프장', value: r.venue || '', placeholder: '예: 서경타니CC' },
        { key: 'tee', label: '티업 안내', value: r.tee || '', full: true, placeholder: '예: 백호 11시46분, 청룡 11:53' },
        { key: 'groups', label: '조 편성', type: 'textarea', value: groupsText, rows: 6, full: true, placeholder: '1조|청룡|11:46|송수종,채규동,김민석\n2조|백호|11:46|허종선,유성우' },
        { key: 'memo', label: '공지사항', type: 'textarea', value: r.groupMemo || '', rows: 3, full: true }
      ],
      onDelete: isNew ? null : function () {
        delete state.roundSchedule[date];
        commit('라운딩 일정을 지웠어요.');
      },
      onSubmit: function (v) {
        if (!v.date) return '날짜를 넣어 주세요.';
        var groups = String(v.groups || '').split('\n').map(function (line) {
          line = line.trim();
          if (!line) return null;
          var parts = line.split('|');
          var players = (parts[3] || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
          var guests = players.filter(function (p) { return !memberByName(plainName(p)); });
          return { name: (parts[0] || '').trim(), course: (parts[1] || '').trim(), tee: (parts[2] || '').trim(), players: players, guests: guests };
        }).filter(Boolean);
        var target = v.date;
        if (!isNew && target !== date) delete state.roundSchedule[date];
        state.roundSchedule[target] = { venue: String(v.venue || '').trim(), tee: String(v.tee || '').trim(), deleted: false, groups: groups, groupMemo: String(v.memo || '') };
        commit(isNew ? '라운딩 일정을 추가했어요.' : '라운딩 일정을 저장했어요.');
        return null;
      }
    });
  }

  function addPhoto() {
    openModal({
      title: '사진 주소 등록',
      desc: '사진 파일을 assets/photos 폴더에 올렸다면 그 주소를 넣어 주세요.',
      fields: [
        { key: 'file', label: '사진 주소(URL)', value: '', full: true, placeholder: 'assets/photos/내사진.jpg 또는 https://…' },
        { key: 'date', label: '라운딩 날짜', type: 'date', value: (state.roundPhotos && Object.keys(state.roundPhotos).sort().pop()) || todayISO() }
      ],
      onSubmit: function (v) {
        if (!v.file) return '사진 주소를 넣어 주세요.';
        var d = v.date || todayISO();
        var name = String(v.file).split('/').pop();
        var list = state.roundPhotos[d] = state.roundPhotos[d] || [];
        list.push({ id: uid('photo'), name: name, file: String(v.file) });
        ui.galleryYear = yearOf(d); ui.galleryDate = d;
        commit('사진을 등록했어요.');
        return null;
      }
    });
  }

  /* ---------------------------------------------------------------- 앱 공유 · 링크 복사
     상단 로고를 누르면 여는 창 — 새 앱 웹 주소와 기존 운영 앱 주소를
     복사하거나 카카오톡·문자(시스템 공유창)로 바로 보낸다. */
  var SHARE_URLS = {
    new: 'https://daon-homes.github.io/good-brothers-golf/',
    old: 'https://goodbrothers-club-shared.springaura6.chatgpt.site/club'
  };
  function gbShareText(kind) {
    var head = '[굿브라더스 골프동호회]\n회원·회비·장부·라운딩 조 편성·갤러리·골프장 잔여티 비교를 한곳에서 보는 동호회 공용 앱이에요.\n\n';
    if (kind === 'old') {
      return head + '⛳ 기존 운영 앱: ' + SHARE_URLS.old + '\n🌐 새 앱(웹 바로 열기): ' + SHARE_URLS.new;
    }
    return head + '🌐 새 앱(웹 바로 열기): ' + SHARE_URLS.new + '\n⛳ 기존 운영 앱: ' + SHARE_URLS.old;
  }
  function shareCopyFallback(text) {
    return copyText(text).catch(function () {
      try {
        var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
        ta.select(); var ok = document.execCommand('copy'); document.body.removeChild(ta);
        if (!ok) throw new Error('copy failed');
      } catch (e) { throw e; }
    });
  }
  function openShareDlg() {
    var dlg = $('shareDlg'); if (!dlg) return;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /* ---------------------------------------------------------------- 이벤트 */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tab],[data-view],[data-entry],[data-entry-edit],[data-member-edit],[data-attendance],[data-dues],[data-dues-edit],[data-buddy],[data-round-edit],[data-round-del],[data-meal-toggle],[data-transfer-del],[data-photo],[data-photo-del],[data-goto-gallery],[data-golf-course],[data-golf-date],[data-golfview],[data-close]') : null;
    if (!t) return;

    if (t.hasAttribute('data-close')) { $('modal').close(); return; }
    if (t.getAttribute('data-tab')) {
      ui.tab = t.getAttribute('data-tab');
      renderNav();
      if (ui.tab === 'golf') { renderGolf(); loadGolfLive().then(renderGolf); }
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    if (t.hasAttribute('data-view')) {
      ui.ledgerView = t.getAttribute('data-view');
      var vb = document.querySelectorAll('[data-view]');
      for (var i = 0; i < vb.length; i++) vb[i].className = 'btn' + (vb[i].getAttribute('data-view') === ui.ledgerView ? ' on' : '');
      renderLedger();
      return;
    }
    if (t.hasAttribute('data-golfview')) {
      ui.golfView = t.getAttribute('data-golfview');
      var gb = document.querySelectorAll('[data-golfview]');
      for (var k = 0; k < gb.length; k++) gb[k].className = gb[k].getAttribute('data-golfview') === ui.golfView ? 'on' : '';
      renderGolf();
      return;
    }
    if (t.hasAttribute('data-entry')) { showEntry(Number(t.getAttribute('data-entry'))); return; }
    if (t.hasAttribute('data-entry-edit')) { editEntry(Number(t.getAttribute('data-entry-edit'))); return; }
    if (t.hasAttribute('data-member-edit')) { editMember(Number(t.getAttribute('data-member-edit')), false); return; }
    if (t.hasAttribute('data-attendance')) {
      var nm = t.getAttribute('data-attendance');
      var det = attendanceDetail(nm, ui.year);
      openInfo(nm + ' · ' + ui.year + '년 라운딩 ' + det.length + '회',
        det.length ? '<div class="tablewrap"><table><thead><tr><th>날짜</th><th>골프장</th><th>조</th><th>코스/티업</th></tr></thead><tbody>'
          + det.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.venue) + '</td><td>' + esc(x.group) + '</td><td>' + esc((x.course || '') + ' ' + (x.tee || '')) + '</td></tr>'; }).join('')
          + '</tbody></table></div>' : '<p class="muted">기록이 없습니다.</p>');
      return;
    }
    if (t.hasAttribute('data-dues')) { showDuesHistory(Number(t.getAttribute('data-dues'))); return; }
    if (t.hasAttribute('data-dues-edit')) { editDues(Number(t.getAttribute('data-dues-edit')), false); return; }
    if (t.hasAttribute('data-buddy')) { showBuddy(Number(t.getAttribute('data-buddy'))); return; }
    if (t.hasAttribute('data-round-edit')) { editRound(t.getAttribute('data-round-edit')); return; }
    if (t.hasAttribute('data-round-del')) {
      var d = t.getAttribute('data-round-del');
      if (confirm(d + ' 라운딩 일정을 지울까요? 조편성도 함께 지워집니다.')) {
        delete state.roundSchedule[d];
        commit('라운딩 일정을 지웠어요.');
      }
      return;
    }
    if (t.hasAttribute('data-meal-toggle')) {
      var parts = t.getAttribute('data-meal-toggle').split('|');
      var md = parts[0], mg = parts[1];
      var mr = state.roundSchedule[md];
      if (mr && mr.mealFee) {
        var arr = Array.isArray(mr.mealFee.confirmedGroups) ? mr.mealFee.confirmedGroups : [];
        var idx = arr.indexOf(mg);
        if (idx === -1) arr.push(mg);
        else arr.splice(idx, 1);
        mr.mealFee.confirmedGroups = arr;
        commit(mg + ' 식대 납부 상태를 바꿨어요.');
      }
      return;
    }
    if (t.hasAttribute('data-transfer-del')) {
      var id = t.getAttribute('data-transfer-del');
      if (confirm('이체 내역을 지울까요?')) {
        state.bankTransfers = state.bankTransfers.filter(function (x) { return x.id !== id; });
        commit('이체 내역을 지웠어요.');
      }
      return;
    }
    if (t.hasAttribute('data-photo')) {
      $('lightboxImg').src = t.getAttribute('data-photo');
      $('lightboxImg').alt = '라운딩 사진';
      $('lightbox').classList.add('on');
      return;
    }
    if (t.hasAttribute('data-photo-del')) {
      var pid = t.getAttribute('data-photo-del');
      if (confirm('사진을 목록에서 지울까요?')) {
        var arr = state.roundPhotos[ui.galleryDate] || [];
        state.roundPhotos[ui.galleryDate] = arr.filter(function (p) { return p.id !== pid; });
        commit('사진을 지웠어요.');
      }
      return;
    }
    if (t.hasAttribute('data-goto-gallery')) {
      ui.tab = 'gallery'; ui.galleryYear = yearOf(t.getAttribute('data-goto-gallery')); ui.galleryDate = t.getAttribute('data-goto-gallery');
      renderNav(); renderGallery(); window.scrollTo({ top: 0 });
      return;
    }
    if (t.hasAttribute('data-golf-course')) { openGolfCourse(Number(t.getAttribute('data-golf-course'))); return; }
    if (t.hasAttribute('data-golf-date')) {
      ui.golfDate = t.getAttribute('data-golf-date');
      var btns = document.querySelectorAll('[data-golf-date]');
      for (var m = 0; m < btns.length; m++) btns[m].className = btns[m].getAttribute('data-golf-date') === ui.golfDate ? 'on' : '';
      $('golfDlg').close();
      setTimeout(function () { openGolfCourse(lastGolfCourse); }, 30);
      return;
    }
  });

  var lastGolfCourse = 0;
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-golf-course]') : null;
    if (t) lastGolfCourse = Number(t.getAttribute('data-golf-course'));
  }, true);

  $('lightboxClose').addEventListener('click', function () { $('lightbox').classList.remove('on'); });
  $('lightbox').addEventListener('click', function (e) { if (e.target === $('lightbox')) $('lightbox').classList.remove('on'); });

  $('brandShareBtn').addEventListener('click', openShareDlg);
  var shareDlgEl = $('shareDlg');
  if (shareDlgEl) {
    shareDlgEl.addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('[data-share-copy],[data-share-send]') : null;
      if (!c) return;
      var kind = c.getAttribute('data-share-copy') || c.getAttribute('data-share-send');
      var url = SHARE_URLS[kind] || SHARE_URLS.new;
      var label = kind === 'old' ? '기존 운영 앱' : '새 앱';
      if (c.hasAttribute('data-share-copy')) {
        shareCopyFallback(url).then(function () { toast(label + ' 링크를 복사했어요. 카톡에 붙여넣기 하세요.'); },
          function () { toast('복사할 수 없어요. 주소를 길게 눌러 복사해 주세요.'); });
        return;
      }
      var txt = gbShareText(kind);
      shareCopyFallback(txt).catch(function () {});
      if (navigator.share) {
        navigator.share({ title: '굿브라더스 골프동호회 앱', text: txt, url: url }).then(function () { toast('공유 창을 열었어요.'); },
          function (err) { if (!err || err.name !== 'AbortError') toast('공유 문구를 복사했어요! 카톡·문자에 붙여넣어 보세요.'); });
      } else {
        toast('공유 문구를 복사했어요! 카톡·문자에 붙여넣어 보세요.');
      }
    });
  }
  $('shareCopyAll').addEventListener('click', function () {
    shareCopyFallback(gbShareText('new')).then(function () { toast('안내 문구를 한 번에 복사했어요! 카톡방에 붙여넣기 하세요.'); },
      function () { toast('복사할 수 없어요. 주소를 길게 눌러 복사해 주세요.'); });
  });
  $('adminChip').addEventListener('click', function (e) { e.preventDefault(); askPin(); });
  $('yearSel').addEventListener('change', function () { ui.year = Number(this.value); renderAll(); });
  $('memberSearch').addEventListener('input', function () { ui.search = this.value; renderMembers(); });
  $('ledgerSearch').addEventListener('input', function () { ui.search = this.value; renderLedger(); });
  $('periodApply').addEventListener('click', function () { ui.start = $('ledgerStart').value; ui.end = $('ledgerEnd').value; renderLedger(); });
  $('periodClear').addEventListener('click', function () { ui.start = ui.end = ''; $('ledgerStart').value = ''; $('ledgerEnd').value = ''; renderLedger(); });
  $('galleryYear').addEventListener('change', function () { ui.galleryYear = this.value; ui.galleryDate = ''; renderGallery(); });
  $('galleryDate').addEventListener('change', function () { ui.galleryDate = this.value; renderGallery(); });
  $('golfRegion').addEventListener('change', function () { ui.golfRegion = this.value; ui.golfCourse = ''; renderGolf(); });
  $('golfCourse').addEventListener('change', function () { ui.golfCourse = this.value; renderGolf(); });
  $('golfDate').addEventListener('change', function () { ui.golfDate = this.value; ui.golfDatePicked = true; renderGolf(); });
  $('golfProvider').addEventListener('change', function () { ui.golfProvider = this.value; renderGolf(); });
  $('copyAccount').addEventListener('click', function () {
    copyText(state.meta.banks[0].account).then(function () { toast('계좌번호를 복사했어요.'); }, function () { toast('복사할 수 없어요. 길게 눌러 복사해 주세요.'); });
  });
  $('memberAdd').addEventListener('click', function () { editMember(null, true); });
  $('duesAdd').addEventListener('click', function () { editDues(null, true); });
  $('buddyAdd').addEventListener('click', addBuddy);
  $('entryAdd').addEventListener('click', function () { editEntry(null); });
  $('roundAdd').addEventListener('click', function () { editRound(null); });
  $('photoAdd').addEventListener('click', addPhoto);
  $('transferAdd').addEventListener('click', function () { editTransfer(null); });
  $('backupBtn').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'goodbrothers-backup-' + todayISO() + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('백업 파일을 저장했어요.');
  });
  $('restoreBtn').addEventListener('click', function () { $('restoreFile').click(); });
  $('restoreFile').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    f.text().then(function (txt) {
      var d;
      try { d = JSON.parse(txt); } catch (err) { toast('백업 파일을 읽을 수 없어요.'); return; }
      if (!d || !Array.isArray(d.members)) { toast('백업 파일 형식이 아니에요.'); return; }
      if (!confirm('백업 파일로 바꿀까요? 지금 자료는 사라집니다.')) return;
      state = normalize(d);
      commit('백업을 복원했어요.');
    });
    e.target.value = '';
  });

  /* ---------------------------------------------------------------- 크리스마스 */
  function initChristmas() {
    var now = new Date();
    if (!(now < XMAS_UNTIL)) { document.body.classList.add('no-xmas'); return; }
    var c = document.getElementById('gb-snow-canvas');
    if (!c) return;
    var ctx = c.getContext('2d');
    if (!ctx) return;
    var w = 0, h = 0;
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });
    var flakes = [];
    for (var i = 0; i < 26; i++) {
      flakes.push({
        x: Math.random() * (w || 400), y: Math.random() * (h || 800),
        r: 1.5 + Math.random() * 2.5, vy: 0.45 + Math.random() * 0.85,
        vx: -0.25 + Math.random() * 0.5, a: 0.35 + Math.random() * 0.5, gold: i % 7 === 0
      });
    }
    function tick() {
      if (!document.hidden) {
        ctx.clearRect(0, 0, w, h);
        for (var j = 0; j < flakes.length; j++) {
          var f = flakes[j];
          f.y += f.vy; f.x += f.vx + Math.sin(f.y * 0.015) * 0.25;
          if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
          if (f.x > w + 6) f.x = -6; else if (f.x < -6) f.x = w + 6;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = f.gold ? 'rgba(253,224,71,' + (f.a * 0.75) + ')' : 'rgba(255,255,255,' + f.a + ')';
          ctx.shadowColor = f.gold ? 'rgba(250,204,21,0.55)' : 'rgba(186,230,253,0.65)';
          ctx.shadowBlur = 4; ctx.fill();
        }
        ctx.shadowBlur = 0;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------------------------------------------------------------- 시작 */
  function boot() {
    try { admin = (sessionStorage.getItem(ADMIN_KEY) === '1') || (localStorage.getItem(ADMIN_KEY) === '1'); } catch (e) { admin = false; }
    try {
      var params = new URLSearchParams(location.search);
      var tab = params.get('tab'), year = Number(params.get('year'));
      var tabs = ['home', 'members', 'dues', 'ledger', 'rounds', 'gallery', 'golf'];
      if (tab && tabs.indexOf(tab) >= 0) ui.tab = tab;
      if (year) ui.year = year;
    } catch (e) { }
    var cached = loadLocal();
    if (cached) state = cached;
    applyAdmin();
    renderAll();
    initChristmas();
    setSync('🔄 DB 연결 중', '');
    pullRemote(true);
    setInterval(function () { if (!document.hidden) pullRemote(true); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pullRemote(true); });
    window.addEventListener('focus', function () { pullRemote(true); });
  }
  boot();
})();
