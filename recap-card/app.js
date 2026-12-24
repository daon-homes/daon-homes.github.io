/* ============================================================
   2026 RECAP — 움직이는 연말 회고 스토리 카드
   · 5개 씬 자동 재생 스토리 플레이어 (진행 바·좌우 탭·스와이프·일시정지)
   · Web Audio API 배경음악 (신스 + 오르골 사운드)
   · 내 사진으로 리캡 카드 만들기 → Supabase bk_rooms 저장 → ?cid= 링크 공유
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- 설정 ---------------- */
  var SB_URL = 'https://oqzutbnktgqsfunapanu.supabase.co/rest/v1/bk_rooms';
  var SB_KEY = 'sb_publishable_Y96Wvi8Wom6BHNKGd4idnQ_rDImlVyK';
  var PREFIX = 'RECAP_2026_';
  var DEFAULT_PHRASE = '올 한 해, 참 수고 많았어요!';
  var DEFAULT_DATE = '10월 14일';
  var DEMO_COUNT = 12;
  var MIN_PHOTOS = 3;
  var MAX_PHOTOS = 30;
  var DEMO_PHOTOS = [];
  for (var di = 1; di <= 12; di++) DEMO_PHOTOS.push('assets/demo/demo_' + (di < 10 ? '0' + di : di) + '.jpg');

  var DURATIONS = [6000, 6000, 5000, 6200, 7000];
  var S1_BURST_MS = 1000;
  var S4_PHASE_MS = 1700;
  var TOTAL_MS = DURATIONS.reduce(function (a, b) { return a + b; }, 0);

  var params = new URLSearchParams(location.search);
  var cidParam = (params.get('cid') || '').trim().toLowerCase();
  var CID = /^[a-z0-9]{6,16}$/.test(cidParam) ? cidParam : '';

  /* ---------------- DOM ---------------- */
  var stage = $('stage');
  var scenes = Array.prototype.slice.call(document.querySelectorAll('.scene'));
  var segs = Array.prototype.slice.call(document.querySelectorAll('.seg'));
  var segFills = segs.map(function (s) { return s.querySelector('i'); });
  var soundBtn = $('soundBtn');
  var prevBtn = $('prevBtn');
  var nextBtn = $('nextBtn');
  var pauseBtn = $('pauseBtn');
  var pauseBadge = $('pauseBadge');
  var hintEl = $('hint');
  var toastEl = $('toast');
  var loadingEl = $('loading');
  var loadingTxt = $('loadingTxt');
  var overlay = $('createOverlay');
  var sheetBody = $('sheetBody');
  var makeBtn = $('makeBtn');
  var shareBtn = $('shareBtn');
  var topPhotoBtn = $('topPhotoBtn');
  var step2NameVal = $('step2NameVal');

  /* ---------------- 상태 ---------------- */
  var S = {
    ready: false,
    mode: 'demo',
    started: false,
    cid: '',
    scene: 0,
    elapsed: 0,
    paused: false,
    finished: false,
    panelOpen: false,
    soundOn: true,
    lastTs: 0,
    running: false,
    s1Frame: false,
    s4Phase: false,
    s2: { els: [], deck: [], photos: [], order: [], dealPos: 0, nextDealAt: 0, shuffleAt: 0, nextPhoto: 0, fly: null, built: false }
  };
  var currentData = null;
  var gestureSeen = false;
  var toastTimer = null;
  var pillShown = null;

  /* ============================================================
     유틸
     ============================================================ */
  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2400);
  }
  function hideHint() { hintEl.classList.add('hide'); }
  function setUnits() {
    var w = stage.clientWidth || window.innerWidth;
    stage.style.setProperty('--u', (w / 100) + 'px');
  }
  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }).catch(function () { return legacyCopy(txt); });
    }
    return Promise.resolve(legacyCopy(txt));
  }
  function legacyCopy(txt) {
    try {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function seeded(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function shuffled(arr, seed) {
    var r = seeded(seed); var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function fmtDateLabel(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return DEFAULT_DATE;
    return parseInt(m[2], 10) + '월 ' + parseInt(m[3], 10) + '일';
  }
  function fmtCount(n) {
    try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); }
  }

  /* ============================================================
     Supabase bk_rooms (RECAP_2026_{cid} 메타 + _P{n} 사진 청크)
     ============================================================ */
  var SB = {
    headers: function (extra) {
      var h = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };
      if (extra) for (var k in extra) h[k] = extra[k];
      return h;
    },
    getEq: function (code) {
      return fetch(SB_URL + '?select=code,data&code=eq.' + encodeURIComponent(code), { headers: this.headers(), cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    },
    getLike: function (prefix) {
      return fetch(SB_URL + '?select=code,data&code=like.' + encodeURIComponent(prefix) + '*', { headers: this.headers(), cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    },
    insertRows: function (rows) {
      return fetch(SB_URL, { method: 'POST', headers: this.headers({ Prefer: 'return=minimal' }), body: JSON.stringify(rows) })
        .then(function (r) {
          if (!r.ok) return r.text().then(function (t) { throw new Error('HTTP ' + r.status + ' ' + (t || '').slice(0, 160)); });
          return true;
        });
    },
    deleteEq: function (code) {
      return fetch(SB_URL + '?code=eq.' + encodeURIComponent(code), { method: 'DELETE', headers: this.headers() }).catch(function () {});
    },
    deleteLike: function (prefix) {
      return fetch(SB_URL + '?code=like.' + encodeURIComponent(prefix) + '*', { method: 'DELETE', headers: this.headers() }).catch(function () {});
    }
  };

  function makeCid() {
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    var out = '';
    var arr = new Uint32Array(10);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(arr);
    else for (var i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 4294967296);
    for (var k = 0; k < 10; k++) out += chars[arr[k] % 36];
    return out;
  }

  function loadCard(cid) {
    var base = PREFIX + cid;
    return SB.getEq(base).then(function (metas) {
      if (!metas || !metas.length) return null;
      var m = metas[0].data || {};
      return SB.getLike(base + '_P').then(function (rows) {
        rows.sort(function (a, b) { return ((a.data && a.data.i) || 0) - ((b.data && b.data.i) || 0); });
        var photos = [];
        rows.forEach(function (row) {
          var arr = (row.data && row.data.photos) || [];
          for (var i = 0; i < arr.length; i++) if (typeof arr[i] === 'string') photos.push(arr[i]);
        });
        if (!photos.length) return null;
        return {
          name: (m.name || '익명').toString().slice(0, 20),
          title: (m.title || '2026 RECAP').toString().slice(0, 30),
          dateLabel: (m.dateLabel || DEFAULT_DATE).toString().slice(0, 20),
          phrase: (m.phrase || DEFAULT_PHRASE).toString().slice(0, 80),
          count: parseInt(m.count, 10) > 0 ? parseInt(m.count, 10) : photos.length,
          photos: photos.slice(0, MAX_PHOTOS)
        };
      });
    });
  }

  function saveCard(meta, onProgress) {
    var photos = meta.photos;
    var chunks = [], cur = [], curLen = 0;
    for (var i = 0; i < photos.length; i++) {
      if (cur.length && curLen + photos[i].length > 260000) { chunks.push(cur); cur = []; curLen = 0; }
      cur.push(photos[i]); curLen += photos[i].length;
    }
    if (cur.length) chunks.push(cur);

    var attempt = 0;
    function tryOnce() {
      var cid = makeCid();
      var base = PREFIX + cid;
      var now = new Date().toISOString();
      var metaRow = {
        code: base,
        data: {
          v: 1, n: photos.length, chunks: chunks.length,
          name: meta.name, title: meta.title, dateLabel: meta.dateLabel,
          phrase: meta.phrase, count: meta.count, at: now
        },
        updated_at: now
      };
      return SB.insertRows([metaRow]).then(function () {
        // 사진 청크는 4개씩 묶어서 저장 — 30장(청크 30개)이어도 왕복 횟수를 줄여 빠르고 안정적으로 올린다
        var idx = 0, sentPhotos = 0;
        function nextBatch() {
          if (idx >= chunks.length) return Promise.resolve();
          var batch = [];
          for (var b = 0; b < 4 && idx < chunks.length; b++, idx++) {
            batch.push({ code: base + '_P' + (idx + 1), data: { i: idx + 1, n: chunks.length, photos: chunks[idx] }, updated_at: now });
          }
          return SB.insertRows(batch).then(function () {
            for (var q = 0; q < batch.length; q++) sentPhotos += batch[q].data.photos.length;
            if (onProgress) onProgress(sentPhotos, photos.length);
            return nextBatch();
          });
        }
        return nextBatch();
      }).then(function () {
        return cid;
      }).catch(function (err) {
        return SB.deleteLike(base + '_P').then(function () { return SB.deleteEq(base); }).then(function () {
          if (attempt++ < 2 && /409|duplicate/i.test(String(err && err.message))) return tryOnce();
          throw err;
        });
      });
    }
    return tryOnce();
  }

  /* ============================================================
     Web Audio API — 연말 신스 + 오르골 루프
     ============================================================ */
  var Sound = (function () {
    var ctx = null, master = null, reverb = null, timer = null;
    var on = true, started = false;
    var BPM = 112, STEP = 60 / BPM / 2; // 8분음표
    var NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
    var BARS = [
      { bass: 'C3', chord: ['C4', 'E4', 'G4', 'B4'], mel: ['E5', 'G5', 'C6', 'G5', 'E5', 'G5', 'A5', 'G5'] },
      { bass: 'C3', chord: ['C4', 'E4', 'G4', 'B4'], mel: ['E5', 'G5', 'C6', 'D6', 'E6', 'D6', 'C6', null] },
      { bass: 'A2', chord: ['A3', 'C4', 'E4', 'G4'], mel: ['A5', 'C6', 'E6', 'C6', 'A5', 'C6', 'D6', 'C6'] },
      { bass: 'A2', chord: ['A3', 'C4', 'E4', 'G4'], mel: ['A5', 'C6', 'E6', 'G6', 'E6', 'C6', 'A5', null] },
      { bass: 'F2', chord: ['F3', 'A3', 'C4', 'E4'], mel: ['F5', 'A5', 'C6', 'A5', 'F5', 'A5', 'G5', 'A5'] },
      { bass: 'F2', chord: ['F3', 'A3', 'C4', 'E4'], mel: ['F5', 'A5', 'C6', 'D6', 'C6', 'A5', 'F5', null] },
      { bass: 'G2', chord: ['G3', 'B3', 'D4', 'G4'], mel: ['G5', 'B5', 'D6', 'B5', 'G5', 'B5', 'D6', 'E6'] },
      { bass: 'G2', chord: ['G3', 'B3', 'D4', 'G4'], mel: ['D6', 'B5', 'G5', 'B5', 'D6', 'B5', 'G5', null] }
    ];
    var curStep = 0, nextTime = 0, VOL = 0.62;

    function freq(name) {
      var m = /^([A-G]#?)(-?\d)$/.exec(name);
      if (!m) return 440;
      var midi = NOTE[m[1]] + (parseInt(m[2], 10) + 1) * 12;
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    function init() {
      if (ctx) return true;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try { ctx = new AC(); } catch (e) { ctx = null; return false; }
      master = ctx.createGain(); master.gain.value = 0;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 22; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.25;
      master.connect(comp); comp.connect(ctx.destination);

      // 잔향(따뜻한 공간감)
      try {
        var len = Math.floor(ctx.sampleRate * 1.7);
        var ir = ctx.createBuffer(2, len, ctx.sampleRate);
        for (var ch = 0; ch < 2; ch++) {
          var d = ir.getChannelData(ch);
          for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8) * 0.55;
        }
        reverb = ctx.createConvolver(); reverb.buffer = ir;
        var wet = ctx.createGain(); wet.gain.value = 0.3;
        reverb.connect(wet); wet.connect(master);
      } catch (e) { reverb = null; }
      return true;
    }

    function bell(t, f, vol, dur) {
      dur = dur || 0.85;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      var o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.setValueAtTime(f, t);
      var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(f * 2.002, t);
      var g2 = ctx.createGain(); g2.gain.value = 0.22; o2.connect(g2); g2.connect(g);
      o1.connect(g);
      g.connect(master);
      if (reverb) { try { g.connect(reverb); } catch (e) {} }
      o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }

    function pad(t, notes, dur) {
      for (var i = 0; i < notes.length; i++) {
        var o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(freq(notes[i]) * (1 + (i - 1.5) * 0.0018), t);
        var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1050; f.Q.value = 0.4;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.032, t + 0.5);
        g.gain.setValueAtTime(0.032, Math.max(t + 0.5, t + dur - 0.35));
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(f); f.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.05);
      }
    }

    function bass(t, name, dur) {
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq(name), t);
      var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(freq(name) * 2, t);
      var g2 = ctx.createGain(); g2.gain.value = 0.16;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.15, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }

    function noise(t, dur, vol, hp) {
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 5600;
      var g = ctx.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t);
    }

    function scheduleStep(step, t) {
      var bar = Math.floor(step / 8) % BARS.length;
      var pos = step % 8;
      var B = BARS[bar];
      if (pos === 0) {
        pad(t, B.chord, STEP * 8);
        bass(t, B.bass, STEP * 3.6);
        bell(t, freq('C7'), 0.045, 1.4);
      }
      if (pos === 4) bass(t, B.bass, STEP * 3.2);
      if (pos % 2 === 0) {
        var arp = B.chord[(step + bar) % B.chord.length];
        bell(t, freq(arp) * 2, 0.032, 0.5);
      }
      var m = B.mel[pos];
      if (m) bell(t, freq(m), 0.125, 0.9);
      if (pos % 2 === 1) noise(t, 0.055, 0.018, 6400);
      if (pos === 2 || pos === 6) noise(t, 0.11, 0.032, 4200);
    }

    function scheduler() {
      if (!ctx) return;
      while (nextTime < ctx.currentTime + 0.14) {
        scheduleStep(curStep, nextTime);
        curStep = (curStep + 1) % (BARS.length * 8);
        nextTime += STEP;
      }
    }

    function start() {
      if (!init()) return;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      if (timer) return;
      nextTime = ctx.currentTime + 0.08;
      curStep = 0;
      timer = setInterval(scheduler, 30);
      started = true;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(on ? VOL : 0, ctx.currentTime + 0.9);
    }

    return {
      ensure: function () { start(); },
      setOn: function (v) {
        on = !!v;
        if (on) {
          if (!started) start();
          else if (ctx) { if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} } master.gain.setTargetAtTime(VOL, ctx.currentTime, 0.08); }
        } else if (ctx) {
          master.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        }
      },
      isOn: function () { return on; },
      isStarted: function () { return started; },
      state: function () { return ctx ? ctx.state : 'none'; }
    };
  })();

  /* ============================================================
     데이터 렌더링 (5개 씬)
     ============================================================ */
  function demoData() {
    return {
      name: '마영철', title: '2026 RECAP', dateLabel: DEFAULT_DATE,
      phrase: DEFAULT_PHRASE, count: DEMO_COUNT, photos: DEMO_PHOTOS.slice()
    };
  }

  function applyData(d) {
    currentData = d;
    var photos = (d.photos && d.photos.length) ? d.photos : DEMO_PHOTOS;
    var n = photos.length;
    var count = (d.count && d.count > 0) ? d.count : n;
    var countTxt = fmtCount(count);

    // 씬 1
    $('s1img').src = photos[0];
    $('s1cover').src = photos[0];
    $('s1name').textContent = d.name || '';

    // 씬 2
    $('s2num').textContent = countTxt;
    buildS2(photos);

    // 씬 3
    $('s3img').src = photos[1 % n];
    renderDate(d.dateLabel || DEFAULT_DATE);

    // 씬 4
    buildS4(photos, countTxt);

    // 씬 5
    buildS5(photos);
    $('s5name').textContent = d.name || '마영철';
    $('s5phrase').textContent = '“' + (d.phrase || DEFAULT_PHRASE) + '”';

    // 만들기 패널: 예시(데모) 카드에서는 보낸 사람 이름 기본값을 미리 채워 둔다
    if (S.mode === 'demo' && d.name && !$('inName').value) $('inName').value = d.name;

    var title = (d.name ? d.name + '님의 ' : '') + '2026 RECAP — 나의 2026년 돌아보기';
    document.title = title;
  }

  function renderDate(label) {
    var el = $('s3date');
    el.innerHTML = '';
    var m = /^(\d{1,2})월\s*(\d{1,2})일$/.exec((label || '').trim());
    var a = document.createElement('i'), b = document.createElement('i');
    if (m) { a.textContent = m[1] + '월'; b.textContent = m[2] + '일'; }
    else { a.textContent = label || DEFAULT_DATE; }
    el.appendChild(a);
    if (m) el.appendChild(b);
  }

  /* ---------- 씬 2 · 사진 스택 ---------- */
  // 씬 2는 8장 스택 + 약 7장 교체로 최대 15장만 보여 줄 수 있어서,
  // 사진이 많을 때(30장)도 골고루 보이도록 황금비 간격으로 전체 사진을 고루 훑는 순서를 만든다.
  function spreadOrder(n) {
    var out = [];
    if (n <= 14) {
      for (var i = 0; i < n; i++) out.push(i);
      return out;
    }
    var used = {}, k, idx;
    for (k = 0; k < n; k++) {
      idx = Math.floor(((k * 0.6180339887) % 1) * n);
      while (used[idx]) idx = (idx + 1) % n;
      used[idx] = true; out.push(idx);
    }
    return out;
  }
  function buildS2(photos) {
    var stackEl = $('s2stack');
    stackEl.innerHTML = '';
    var n = photos.length;
    var m = Math.min(8, n);
    var order = spreadOrder(n);
    S.s2.els = [];
    S.s2.photos = photos.slice();
    S.s2.order = order;
    S.s2.built = true;
    for (var i = 0; i < m; i++) {
      var card = document.createElement('div');
      card.className = 's2-card';
      var img = document.createElement('img');
      img.src = photos[order[i % n]]; img.alt = ''; img.draggable = false;
      card.appendChild(img);
      stackEl.appendChild(card);
      S.s2.els.push(card);
    }
  }
  function pose(p) {
    var base = [
      [0, -2.5, -2.2, 1.04],
      [9, 0.5, 6.5, 0.985],
      [-10, 3, -8, 0.955],
      [15, 7, 12.5, 0.93],
      [-16, 9, -13.5, 0.905],
      [3, 11, 3, 0.885],
      [19, 13, 16.5, 0.865],
      [-21, 14, -16.5, 0.845]
    ];
    var q = base[Math.min(p, base.length - 1)];
    var extra = p >= base.length ? p - base.length + 1 : 0;
    var dx = q[0] + (p >= 8 ? (p % 2 ? 4 : -4) : 0);
    var dy = q[1] + (p >= 8 ? 2.4 * extra : 0);
    var rot = q[2] + (p >= 8 ? (p % 2 ? 5 : -5) : 0);
    var sc = q[3] - (p >= 8 ? 0.02 * extra : 0);
    return 'translate(-50%,-50%) translate(' + dx + 'cqw,' + dy + 'cqw) rotate(' + rot + 'deg) scale(' + sc + ')';
  }
  function s2Enter() {
    var s = S.s2;
    var m = s.els.length;
    if (!m) return;
    s.deck = s.els.slice();
    s.dealPos = m - 1;
    s.nextDealAt = 0.05;
    s.shuffleAt = 0.05 + 0.07 * m + 0.55;
    s.nextPhoto = m;
    s.fly = null;
    s.deck.forEach(function (el, i) {
      el.style.transition = 'none';
      el.style.transform = 'translate(-50%,-50%) translate(' + (14 + i * 3) + 'cqw,' + (20 + i * 2) + 'cqw) rotate(' + (18 + i * 4) + 'deg) scale(.5)';
      el.style.opacity = '0';
    });
    void $('s2stack').offsetWidth;
  }
  function updateS2(t) {
    var s = S.s2;
    var deck = s.deck;
    while (s.dealPos >= 0 && t >= s.nextDealAt) {
      var el = deck[s.dealPos];
      el.style.transition = '';
      el.style.transform = pose(s.dealPos);
      el.style.opacity = '1';
      s.dealPos--;
      s.nextDealAt += 0.07;
    }
    if (s.dealPos >= 0) return;
    if (s.fly) {
      if (t >= s.fly.at + s.fly.dur) {
        var f = s.fly.el;
        deck.shift(); deck.push(f);
        f.style.transition = 'none';
        f.style.transform = 'translate(-50%,-50%) translate(' + (8 + deck.length * 1.3) + 'cqw,' + (13 + deck.length * 1.9) + 'cqw) rotate(' + (11 + deck.length * 2.6) + 'deg) scale(.72)';
        f.style.opacity = '0';
        var img = f.firstChild;
        img.src = s.photos[s.order[s.nextPhoto % s.photos.length]];
        s.nextPhoto++;
        void f.offsetWidth;
        s.fly = null;
        deck.forEach(function (c, idx) {
          c.style.transition = '';
          c.style.transform = pose(idx);
          c.style.opacity = '1';
        });
      }
    } else if (t >= s.shuffleAt) {
      var top = deck[0];
      top.style.transition = 'transform .42s cubic-bezier(.45,0,.75,.35), opacity .42s ease';
      top.style.transform = 'translate(-50%,-50%) translate(60cqw,-112cqw) rotate(28deg) scale(1.06)';
      top.style.opacity = '0';
      s.fly = { el: top, at: t, dur: 0.42 };
      s.shuffleAt = t + 0.72;
    }
  }

  /* ---------- 씬 4 · 그리드 몽타주 & 카운터 ---------- */
  function buildS4(photos, countTxt) {
    var n = photos.length;
    var gridEl = $('s4grid');
    gridEl.innerHTML = '';
    var COLS = 5, PER_HALF = 10;
    // 전체 사진을 한 번 섞은 뒤, 열마다 다른 위치에서 10장씩 가져가 사진이 많아도(30장) 모든 사진이 고루 보이게 한다
    var baseOrder = shuffled(Array.from({ length: n }, function (_, i) { return i; }), 71);
    for (var c = 0; c < COLS; c++) {
      var col = document.createElement('div');
      col.className = 's4-col ' + (c % 2 ? 'down' : 'up');
      col.style.setProperty('--dur', (20 + ((c * 3.7) % 9)).toFixed(1) + 's');
      var track = document.createElement('div');
      track.className = 's4-track';
      var start = Math.floor(c * n / COLS);
      var seq = [];
      for (var k = 0; k < PER_HALF; k++) seq.push(photos[baseOrder[(start + k) % n]]);
      for (var h = 0; h < 2; h++) {
        var half = document.createElement('div');
        half.className = 's4-half';
        for (var q = 0; q < seq.length; q++) {
          var im = document.createElement('img');
          im.src = seq[q]; im.alt = ''; im.draggable = false; im.decoding = 'async';
          half.appendChild(im);
        }
        track.appendChild(half);
      }
      col.appendChild(track);
      gridEl.appendChild(col);
    }

    var tk = $('s4ticker');
    tk.innerHTML = '';
    var parts = [['365일', 'kor'], ['12달', 'kor'], [countTxt + '장의 추억', 'num']];
    for (var t = 0; t < 2; t++) {
      var th = document.createElement('div');
      th.className = 's4-tk-half';
      for (var rep = 0; rep < 2; rep++) {
        for (var pi = 0; pi < parts.length; pi++) {
          var sp = document.createElement('span');
          sp.className = parts[pi][1];
          sp.textContent = parts[pi][0];
          th.appendChild(sp);
          var st = document.createElement('span');
          st.className = 'star';
          st.textContent = '✦';
          th.appendChild(st);
        }
      }
      tk.appendChild(th);
    }
  }

  /* ---------- 씬 5 · 콜라주 ---------- */
  var S5_SLOTS = [
    { x: 47, y: 32.5, w: 29, r: 2, d: 0.06 },
    { x: 32, y: 21, w: 25, r: -4, d: 0.12 },
    { x: 65, y: 24, w: 24, r: 5, d: 0.2 },
    { x: 18, y: 36, w: 23, r: 4, d: 0.28 },
    { x: 78, y: 39, w: 24, r: -5, d: 0.36 },
    { x: 30, y: 49, w: 23, r: -6, d: 0.44 },
    { x: 66, y: 50, w: 24, r: 5, d: 0.5 },
    { x: 48, y: 52, w: 20, r: -2, d: 0.58 },
    { x: 11, y: 24.5, w: 17, r: -9, d: 0.64 },
    { x: 88, y: 25.5, w: 17, r: 8, d: 0.7 }
  ];
  function buildS5(photos) {
    var box = $('s5collage');
    box.innerHTML = '';
    var n = photos.length;
    for (var i = 0; i < S5_SLOTS.length; i++) {
      var sl = S5_SLOTS[i];
      var item = document.createElement('div');
      item.className = 's5-item';
      item.style.left = sl.x + '%';
      item.style.top = sl.y + '%';
      item.style.setProperty('--r', sl.r + 'deg');
      item.style.setProperty('--d', sl.d + 's');
      var inner = document.createElement('div');
      inner.className = 's5-item-in';
      inner.style.setProperty('--w', sl.w + 'cqw');
      inner.style.animationDelay = (i * 0.37) + 's';
      inner.style.animationDuration = (4.4 + (i % 4) * 0.45) + 's';
      var im = document.createElement('img');
      // 사진이 슬롯(10개)보다 많으면 전체에서 고르게 10장을 고른다
      var pick = n >= S5_SLOTS.length ? Math.floor(i * n / S5_SLOTS.length) : i % n;
      im.src = photos[pick]; im.alt = ''; im.draggable = false; im.decoding = 'async';
      inner.appendChild(im);
      item.appendChild(inner);
      box.appendChild(item);
    }
  }

  /* ============================================================
     스토리 플레이어
     ============================================================ */
  function updateProgressUI(force) {
    var scene = S.scene;
    var pct = scene < 4 && S.finished ? 1 : Math.min(1, S.elapsed / DURATIONS[scene]);
    for (var k = 0; k < segs.length; k++) {
      var v = k < scene ? 1 : (k === scene ? pct : 0);
      segFills[k].style.transform = 'scaleX(' + v.toFixed(4) + ')';
    }
    var overall = 0;
    for (var j = 0; j < scene; j++) overall += DURATIONS[j];
    overall += Math.min(S.elapsed, DURATIONS[scene]);
    var p100 = Math.round((overall / TOTAL_MS) * 100);
    if (force || p100 !== S.lastPct) {
      S.lastPct = p100;
      var prog = $('progress');
      if (prog) prog.setAttribute('aria-valuenow', String(p100));
    }
  }

  /* 상단 사진 넣기 알약 버튼: 데모 첫 화면(재생 전)에만 보이고, 재생이 시작되면 끝까지 숨김 */
  function updateTopPill() {
    var show = (S.mode === 'demo' && !S.started);
    if (show === pillShown) return;
    pillShown = show;
    topPhotoBtn.hidden = !show;
    topPhotoBtn.setAttribute('aria-hidden', show ? 'false' : 'true');
    topPhotoBtn.tabIndex = show ? 0 : -1;
  }
  /* 모드별 문구: 공유받은 카드(?cid=)에서는 '내 카드 만들기'라는 점과 새 카드임을 안내 */
  function applyModeUI() {
    var shared = S.mode === 'cid';
    var ico = $('topPhotoIco'), txt = $('topPhotoTxt');
    if (ico) ico.textContent = shared ? '✨' : '📷';
    if (txt) txt.textContent = shared ? '내 카드 만들기' : '내 사진 넣기';
    topPhotoBtn.setAttribute('aria-label', shared ? '이 카드와 따로 내 사진으로 새 리캡 카드 만들기' : '내 사진 넣고 나만의 리캡 카드 만들기');
    if ($('sheetSub')) $('sheetSub').hidden = !shared;
    if ($('nameHelper')) $('nameHelper').textContent = shared
      ? '카드 끝에 “from. 이름”으로 표시돼요. 이 카드를 받은 사람에게 보여 줄 내 이름을 적어 주세요.'
      : '카드 끝에 “from. 이름”으로 표시돼요. 미리 적힌 기본 이름 그대로도 괜찮고, 바꾸려면 이 칸을 고쳐 주세요.';
    if ($('step1Lead')) $('step1Lead').innerHTML = shared
      ? '새로 만드는 <b>내 카드</b>예요. 받은 카드는 그대로 두고, 먼저 <b>내 이름</b>부터 적어 주세요.'
      : '먼저, 카드에 보여 줄 <b>이름</b>을 확인해 주세요.';
  }

  function gotoScene(i) {
    i = Math.max(0, Math.min(scenes.length - 1, i | 0));
    for (var k = 0; k < scenes.length; k++) scenes[k].classList.toggle('active', k === i);
    S.scene = i;
    S.elapsed = 0;
    S.finished = false;
    S.s1Frame = false;
    S.s4Phase = false;
    stage.classList.remove('finished');
    $('s1').classList.remove('frame-on');
    $('s4').classList.remove('phase-b');
    if (i === 1) s2Enter();
    updateProgressUI(true);
    updateTopPill();
  }
  function next() {
    if (S.scene < scenes.length - 1) gotoScene(S.scene + 1);
  }
  function prev() {
    if (S.scene > 0) gotoScene(S.scene - 1);
    else gotoScene(0);
  }
  function setPauseBadge(mode) {
    // mode: 'standby' | 'paused'
    pauseBadge.innerHTML = mode === 'standby'
      ? '<span aria-hidden="true">▶</span> 재생을 누르거나 화면을 탭하면 시작해요'
      : '<span aria-hidden="true">⏸</span> 일시정지됨 · 가운데를 탭하면 계속';
  }
  function startPlayback() {
    if (S.started) return;
    S.started = true;
    S.paused = false;
    stage.classList.remove('paused', 'standby');
    pauseBadge.hidden = true;
    S.lastTs = 0;
    updateTopPill();
  }
  function togglePause() {
    if (S.finished) { gotoScene(0); return; }
    if (!S.started) { startPlayback(); return; }
    S.paused = !S.paused;
    stage.classList.toggle('paused', S.paused);
    if (S.paused) setPauseBadge('paused');
    pauseBadge.hidden = !S.paused;
    updateTopPill();
  }
  function finishStory() {
    S.elapsed = DURATIONS[S.scene];
    S.finished = true;
    stage.classList.add('finished');
    updateProgressUI(true);
    updateTopPill();
  }

  function tick(ts) {
    if (!S.running) return;
    requestAnimationFrame(tick);
    if (!S.lastTs) S.lastTs = ts;
    var dt = ts - S.lastTs;
    S.lastTs = ts;
    if (dt < 0) dt = 0;
    if (dt > 120) dt = 120;
    if (!S.started || S.paused || S.finished || S.panelOpen) { updateTopPill(); return; }

    S.elapsed += dt;
    var dur = DURATIONS[S.scene];

    if (S.scene === 0) {
      if (!S.s1Frame && S.elapsed >= S1_BURST_MS) {
        S.s1Frame = true;
        $('s1').classList.add('frame-on');
      }
    } else if (S.scene === 1) {
      updateS2(S.elapsed / 1000);
    } else if (S.scene === 3) {
      if (!S.s4Phase && S.elapsed >= S4_PHASE_MS) {
        S.s4Phase = true;
        $('s4').classList.add('phase-b');
      }
    }

    if (S.elapsed >= dur) {
      if (S.scene < scenes.length - 1) { gotoScene(S.scene + 1); return; }
      finishStory();
    }
    updateProgressUI();
  }

  /* ============================================================
     제스처 · 키보드 · 버튼
     ============================================================ */
  function onFirstGesture() {
    if (!gestureSeen) { gestureSeen = true; hideHint(); }
    if (S.soundOn) Sound.ensure();
  }

  var ptr = null;
  function isUiTarget(t) {
    return !!(t && t.closest && t.closest('button, a, input, textarea, label, .sheet, .overlay, .progress, .link-box, .chips'));
  }
  function onPointerDown(e) {
    onFirstGesture();
    if (!overlay.hidden) return;
    if (isUiTarget(e.target)) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    ptr = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId };
  }
  function onPointerUp(e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    var adx = Math.abs(dx), ady = Math.abs(dy);
    var dt = Date.now() - ptr.t;
    ptr = null;
    if (!overlay.hidden) return;
    // 데모 모드 첫 화면(재생 전): 화면을 탭하면 어느 위치든 재생을 시작한다
    if (!S.started) { startPlayback(); return; }
    if (Math.max(adx, ady) > 34) {
      if (adx >= ady) { if (dx < 0) next(); else prev(); }
      else { if (dy < 0) next(); else prev(); }
      return;
    }
    if (dt > 750) return;
    var rect = stage.getBoundingClientRect();
    var rx = (e.clientX - rect.left) / rect.width;
    if (rx < 0.3) prev();
    else if (rx > 0.7) next();
    else togglePause();
  }

  function toggleSound() {
    S.soundOn = !S.soundOn;
    soundBtn.classList.toggle('off', !S.soundOn);
    soundBtn.setAttribute('aria-pressed', String(S.soundOn));
    soundBtn.setAttribute('aria-label', S.soundOn ? '배경음악 끄기' : '배경음악 켜기');
    Sound.setOn(S.soundOn);
    if (S.soundOn) { gestureSeen = true; hideHint(); }
    toast(S.soundOn ? '🔊 배경음악을 켰어요' : '🔇 배경음악을 껐어요', 1500);
  }

  function shareCard() {
    var url = location.origin + location.pathname + (S.mode === 'cid' && S.cid ? '?cid=' + S.cid : '');
    var name = currentData && currentData.name ? currentData.name : '';
    var title = name ? name + '님의 2026 RECAP' : '2026 RECAP — 나의 2026년 돌아보기';
    if (navigator.share) {
      navigator.share({ title: title, text: '나의 2026년 돌아보기 🎬', url: url }).then(function () {}).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyText(url).then(function (ok) { toast(ok ? '🔗 링크를 복사했어요! 친구에게 보내 보세요' : '주소창의 링크를 복사해 보내 보세요'); });
      });
      return;
    }
    copyText(url).then(function (ok) {
      toast(ok ? '🔗 링크를 복사했어요! 친구에게 보내 보세요' : '주소창의 링크를 복사해 보내 보세요');
    });
  }

  /* ============================================================
     만들기 패널
     ============================================================ */
  var F = { step: 1, photos: [], createdUrl: '', openTimer: null, busy: false };

  function gotoStep(n) {
    n = Math.max(1, Math.min(4, n | 0));
    F.step = n;
    Array.prototype.forEach.call(document.querySelectorAll('.fstep'), function (el) {
      el.classList.toggle('on', parseInt(el.getAttribute('data-step'), 10) === n);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.step-dot'), function (el) {
      var s = parseInt(el.getAttribute('data-s'), 10);
      el.classList.toggle('on', s === n);
      el.classList.toggle('done', s < n);
      if (s === n) el.setAttribute('aria-selected', 'true');
      else el.setAttribute('aria-selected', 'false');
    });
    if (step2NameVal) {
      var nm = readName();
      step2NameVal.textContent = nm || '아직 안 적었어요';
      var note = step2NameVal.parentNode;
      if (note) note.classList.toggle('empty', !nm);
    }
    if (n === 4) renderSummary();
    sheetBody.scrollTop = 0;
  }

  function prefillName() {
    // 예시(데모)에서 시작할 때는 보낸 사람 이름 기본값을 미리 채워 둠 (사용자가 바꿀 수 있음)
    if (!$('inName').value && S.mode === 'demo' && currentData && currentData.name) {
      $('inName').value = currentData.name;
    }
  }

  // 단계 탭·다음 버튼 공통: 조건이 안 되면 필요한 단계로 안내하고 막는다
  function tryGotoStep(n) {
    n = Math.max(1, Math.min(4, n | 0));
    if (n >= 2 && !readName()) {
      toast('1단계에서 보낸 사람 이름을 먼저 적어 주세요!');
      gotoStep(1); $('inName').focus();
      return false;
    }
    if (n >= 3 && F.photos.length < MIN_PHOTOS) {
      toast('사진을 ' + MIN_PHOTOS + '장 이상 골라 주세요');
      gotoStep(2);
      return false;
    }
    gotoStep(n);
    return true;
  }

  function openCreate(startStep) {
    prefillName();
    overlay.hidden = false;
    S.panelOpen = true;
    var target = parseInt(startStep, 10) || F.step || 1;
    // '📷 내 사진 넣기'로 열면 사진(2단계)부터 — 이름이 비어 있으면 1단계(이름)부터
    if (target === 2 && !readName()) target = 1;
    gotoStep(target);
  }
  function closeCreate() {
    overlay.hidden = true;
    S.panelOpen = false;
    if (F.openTimer) { /* 자동 열기 예약은 바로 열기 버튼 대신 */ }
  }

  function readName() { return ($('inName').value || '').trim().slice(0, 16); }
  function readTitle() { return ($('inTitle').value || '').trim().slice(0, 24) || '2026 RECAP'; }
  function readPhrase() { return ($('inPhrase').value || '').trim().slice(0, 60) || DEFAULT_PHRASE; }
  function readDateLabel() { return $('inDate').value ? fmtDateLabel($('inDate').value) : DEFAULT_DATE; }
  function readCount() {
    var v = parseInt($('inCount').value, 10);
    return (v > 0) ? Math.min(99999, v) : F.photos.length;
  }

  function updatePickUI() {
    var n = F.photos.length;
    var pc = $('pickCount');
    pc.textContent = n === 0 ? '아직 고른 사진이 없어요 (0 / ' + MAX_PHOTOS + '장)' : n + '장 골랐어요 (' + n + ' / ' + MAX_PHOTOS + '장)';
    pc.classList.toggle('ok', n >= MIN_PHOTOS && n <= MAX_PHOTOS);
    pc.classList.toggle('bad', n > 0 && n < MIN_PHOTOS);
    $('toStep3').disabled = !(n >= MIN_PHOTOS && n <= MAX_PHOTOS);
  }

  function mkTBtn(sym, label, fn, disabled, extraCls) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 't-btn' + (extraCls ? ' ' + extraCls : '');
    b.textContent = sym; b.setAttribute('aria-label', label);
    b.disabled = !!disabled;
    b.addEventListener('click', function (ev) { ev.stopPropagation(); fn(); });
    return b;
  }

  function renderThumbs() {
    var box = $('thumbs');
    box.innerHTML = '';
    F.photos.forEach(function (src, i) {
      var d = document.createElement('div');
      d.className = 'thumb';
      var im = document.createElement('img');
      im.src = src; im.alt = '고른 사진 ' + (i + 1); im.draggable = false;
      var num = document.createElement('span');
      num.className = 't-num'; num.textContent = String(i + 1);
      d.appendChild(im); d.appendChild(num);
      if (i === 0) {
        var first = document.createElement('span');
        first.className = 't-first'; first.textContent = '대표';
        d.appendChild(first);
      }
      var ctl = document.createElement('div');
      ctl.className = 't-ctl';
      ctl.appendChild(mkTBtn('◀', '앞으로 옮기기', function () { movePhoto(i, -1); }, i === 0));
      ctl.appendChild(mkTBtn('▶', '뒤로 옮기기', function () { movePhoto(i, 1); }, i === F.photos.length - 1));
      ctl.appendChild(mkTBtn('✕', '이 사진 지우기', function () { delPhoto(i); }, false, 'del'));
      d.appendChild(ctl);
      box.appendChild(d);
    });
    updatePickUI();
  }
  function movePhoto(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= F.photos.length) return;
    var t = F.photos[i]; F.photos[i] = F.photos[j]; F.photos[j] = t;
    renderThumbs();
  }
  function delPhoto(i) {
    F.photos.splice(i, 1);
    renderThumbs();
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
          if (!w0 || !h0) throw new Error('bad size');
          var sc = Math.min(1, 800 / w0, 1200 / h0);
          var w = Math.max(1, Math.round(w0 * sc)), h = Math.max(1, Math.round(h0 * sc));
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          var cx = cv.getContext('2d');
          cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, w, h);
          cx.drawImage(img, 0, 0, w, h);
          var data = cv.toDataURL('image/jpeg', 0.78);
          URL.revokeObjectURL(url);
          resolve(data);
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('load fail')); };
      img.src = url;
    });
  }

  function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(f.name || '');
    });
    if (!files.length) { toast('사진 파일을 골라 주세요'); return; }
    var room = MAX_PHOTOS - F.photos.length;
    var take = files.slice(0, Math.max(0, room));
    var skipped = files.length - take.length;
    if (!take.length) { toast('사진은 최대 ' + MAX_PHOTOS + '장까지 고를 수 있어요'); return; }
    var pc = $('pickCount');
    pc.textContent = '사진을 가볍게 줄이고 있어요… (' + take.length + '장)';
    var chain = Promise.resolve();
    take.forEach(function (f) {
      chain = chain.then(function () {
        return compressImage(f).then(function (dataUrl) {
          if (F.photos.length < MAX_PHOTOS) F.photos.push(dataUrl);
        }).catch(function () { skipped++; }).then(function () {
          renderThumbs();
        });
      });
    });
    chain.then(function () {
      if (skipped > 0) toast(skipped + '장은 읽지 못했거나 ' + MAX_PHOTOS + '장을 넘어 넣지 못했어요', 2800);
      updatePickUI();
    });
  }

  function renderSummary() {
    var box = $('summary');
    box.innerHTML = '';
    var rows = [
      ['보낸 사람', readName() || '마영철'],
      ['제목', readTitle()],
      ['사진', F.photos.length + '장 (첫 번째 사진이 대표)'],
      ['특별한 날', $('inDate').value ? readDateLabel() : DEFAULT_DATE + ' (기본)'],
      ['한마디', '“' + readPhrase() + '”'],
      ['남긴 순간', fmtCount(readCount()) + '개']
    ];
    rows.forEach(function (r) {
      var row = document.createElement('div'); row.className = 'sum-row';
      var k = document.createElement('span'); k.className = 'sum-k'; k.textContent = r[0];
      var v = document.createElement('span'); v.className = 'sum-v'; v.textContent = r[1];
      row.appendChild(k); row.appendChild(v);
      box.appendChild(row);
    });
  }

  function doCreate() {
    if (F.busy) return;
    if (!readName()) { toast('보낸 사람 이름을 먼저 적어 주세요!'); gotoStep(1); $('inName').focus(); return; }
    if (F.photos.length < MIN_PHOTOS) { toast('사진을 ' + MIN_PHOTOS + '장 이상 골라 주세요'); gotoStep(2); return; }
    if (F.photos.length > MAX_PHOTOS) { toast('사진은 ' + MAX_PHOTOS + '장까지 넣을 수 있어요'); gotoStep(2); return; }
    var statusEl = $('createStatus');
    var linkBox = $('linkBox');
    var btn = $('createBtn');
    F.busy = true;
    btn.disabled = true;
    linkBox.hidden = true;
    statusEl.textContent = '카드를 만들고 있어요… 잠시만요!';
    var meta = {
      name: readName() || '마영철',
      title: readTitle(),
      dateLabel: readDateLabel(),
      phrase: readPhrase(),
      count: readCount(),
      photos: F.photos.slice()
    };
    saveCard(meta, function (done, total) {
      statusEl.textContent = '카드를 만들고 있어요… 사진 ' + done + '/' + total + '장 저장됨';
    }).then(function (cid) {
      var url = location.origin + location.pathname + '?cid=' + cid;
      F.createdUrl = url;
      $('linkInput').value = url;
      linkBox.hidden = false;
      return copyText(url).then(function (ok) {
        statusEl.textContent = ok ? '✅ 링크를 복사했어요!\n잠시 후 카드가 열려요…' : '✅ 카드가 만들어졌어요!\n아래 링크를 눌러 열어 보세요.';
        clearTimeout(F.openTimer);
        F.openTimer = setTimeout(function () {
          if (!overlay.hidden && F.createdUrl === url) location.href = url;
        }, 1700);
      });
    }).catch(function (err) {
      statusEl.textContent = '앗, 링크를 만들지 못했어요.\n잠시 후 다시 눌러 주세요.';
      F.failMsg = String(err && err.message || err);
    }).then(function () {
      F.busy = false;
      btn.disabled = false;
    });
  }

  /* ============================================================
     이벤트 바인딩
     ============================================================ */
  function bindUI() {
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointerup', onPointerUp);
    stage.addEventListener('pointercancel', function () { ptr = null; });
    soundBtn.addEventListener('click', function (e) { e.stopPropagation(); onFirstGesture(); toggleSound(); });
    prevBtn.addEventListener('click', function (e) { e.stopPropagation(); onFirstGesture(); if (!S.started) { startPlayback(); return; } prev(); });
    nextBtn.addEventListener('click', function (e) { e.stopPropagation(); onFirstGesture(); if (!S.started) { startPlayback(); return; } next(); });
    pauseBtn.addEventListener('click', function (e) { e.stopPropagation(); onFirstGesture(); togglePause(); });
    makeBtn.addEventListener('click', function (e) { e.stopPropagation(); onFirstGesture(); openCreate(1); });
    topPhotoBtn.addEventListener('click', function (e) { e.stopPropagation(); onFirstGesture(); openCreate(2); });
    shareBtn.addEventListener('click', function (e) { e.stopPropagation(); onFirstGesture(); shareCard(); });

    segs.forEach(function (seg, k) {
      seg.addEventListener('click', function (e) { e.stopPropagation(); if (!S.started) { startPlayback(); return; } gotoScene(k); });
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !overlay.hidden) { closeCreate(); return; }
      if (!overlay.hidden) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onFirstGesture(); if (!S.started) { startPlayback(); return; } next(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onFirstGesture(); if (!S.started) { startPlayback(); return; } prev(); }
      else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); onFirstGesture(); togglePause(); }
      else if (e.key === 'm' || e.key === 'M') { onFirstGesture(); toggleSound(); }
    });

    // 만들기 패널
    $('sheetClose').addEventListener('click', closeCreate);
    overlay.addEventListener('click', function (e) { if (e.target === overlay && !F.busy) closeCreate(); });

    Array.prototype.forEach.call(document.querySelectorAll('.step-next'), function (b) {
      b.addEventListener('click', function () {
        tryGotoStep(parseInt(b.getAttribute('data-to'), 10));
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.step-dot'), function (dot) {
      dot.addEventListener('click', function () {
        tryGotoStep(parseInt(dot.getAttribute('data-s'), 10));
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.step-prev'), function (b) {
      b.addEventListener('click', function () { gotoStep(parseInt(b.getAttribute('data-to'), 10)); });
    });

    $('fileInput').addEventListener('change', function (e) {
      handleFiles(e.target.files);
      e.target.value = '';
    });
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) {
      c.addEventListener('click', function () {
        $('inPhrase').value = c.textContent;
      });
    });
    $('createBtn').addEventListener('click', doCreate);
    $('openLinkBtn').addEventListener('click', function () {
      var url = $('linkInput').value;
      if (url) { clearTimeout(F.openTimer); location.href = url; }
    });
    $('linkInput').addEventListener('focus', function () { this.select(); });
  }

  /* ============================================================
     시작
     ============================================================ */
  function preloadFirst(photos) {
    var list = photos.slice(0, 6);
    var jobs = list.map(function (src) {
      return new Promise(function (res) {
        var im = new Image();
        im.onload = function () { res(); };
        im.onerror = function () { res(); };
        im.src = src;
      });
    });
    return Promise.race([
      Promise.all(jobs),
      new Promise(function (res) { setTimeout(res, 2600); })
    ]);
  }

  function boot() {
    setUnits();
    if (window.ResizeObserver) {
      try { new ResizeObserver(setUnits).observe(stage); } catch (e) {}
    }
    window.addEventListener('resize', setUnits);
    window.addEventListener('orientationchange', function () { setTimeout(setUnits, 250); });
    bindUI();

    var p = Promise.resolve(null);
    var missing = false;
    if (CID) {
      loadingTxt.textContent = '리캡 카드를 불러오는 중이에요…';
      p = loadCard(CID).catch(function () { return null; });
    }
    p.then(function (data) {
      if (CID && data) { S.mode = 'cid'; S.started = true; S.cid = CID; }
      else {
        S.mode = 'demo'; S.cid = '';
        if (CID) missing = true;
        data = demoData();
      }
      applyModeUI();
      applyData(data);
      return preloadFirst(data.photos);
    }).then(function () {
      loadingEl.classList.add('hide');
      setTimeout(function () { loadingEl.hidden = true; }, 520);
      S.ready = true;
      window.__recap.ready = true;
      if (S.mode === 'demo' && !S.started) {
        // 처음 연 데모 화면: 바로 재생하지 않고, 상단 '📷 내 사진 넣기'로 사진을 먼저 고를 수 있게 둔다
        S.paused = true;
        stage.classList.add('standby');
        setPauseBadge('standby');
        pauseBadge.hidden = false;
        hintEl.classList.add('hide');
      }
      gotoScene(0);
      updateTopPill();
      S.running = true;
      S.lastTs = 0;
      requestAnimationFrame(tick);
      if (missing) toast('카드를 찾을 수 없어서 예시 카드로 보여드려요', 3200);
      if (S.started) setTimeout(function () { hideHint(); }, 6000);
    });
  }

  window.__recap = {
    ready: false,
    state: function () {
      return {
        scene: S.scene, elapsed: Math.round(S.elapsed), paused: S.paused, finished: S.finished,
        mode: S.mode, started: S.started, topPillHidden: topPhotoBtn.hidden, cid: S.cid, panelOpen: !overlay.hidden, soundOn: S.soundOn,
        audioStarted: Sound.isStarted(),
        photos: currentData ? currentData.photos.length : 0,
        name: currentData ? currentData.name : '',
        count: currentData ? currentData.count : 0,
        dateLabel: currentData ? currentData.dateLabel : '',
        phrase: currentData ? currentData.phrase : ''
      };
    },
    goto: gotoScene, next: next, prev: prev, togglePause: togglePause, start: startPlayback,
    openCreate: openCreate, closeCreate: closeCreate
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
