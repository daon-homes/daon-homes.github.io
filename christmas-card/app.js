/* ============================================================
   NOËL 2026 — Interactive Christmas Card for 마영철
   - Three.js 3D scene (CDN) → graceful 2D canvas fallback
   - Web Audio music-box carol (no external mp3)
   - URL params: ?from=마영철&to=OO&msg=...&theme=midnight|rose|aurora
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- helpers ---------------- */
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- content ---------------- */
  const PRESETS = {
    friends: '메리 크리스마스! 올 한 해 정말 수고 많으셨습니다. 따뜻한 불빛처럼 포근하고 평안한 연말 보내시고, 새해에는 웃을 일만 가득하길 진심으로 바랍니다. 🎄',
    business: '성탄절을 맞아 늘 베풀어 주신 관심과 신뢰에 깊이 감사드립니다. 남은 한 해 따뜻하고 평안하게 마무리하시고, 다가오는 새해에는 하시는 일마다 번창하시길 기원합니다.'
  };
  const THEME_NAMES = ['midnight', 'rose', 'aurora'];

  /* ---------------- 2027 fortune draws ---------------- */
  const FORTUNES = [
    { title: '💎 2027 재물 대박운', line: '지갑이 웃으면 얼굴도 웃어요! 새해엔 들어오는 돈은 굵게, 나가는 돈은 얇게 — 통장에 봄꽃이 피는 한 해예요.' },
    { title: '🌟 귀인 상봉운', line: '길을 가다 바람이 데려다준 귀인을 만나요. 인사 한마디가 큰 기회로 돌아오니, 오늘도 미소를 아껴 두지 마세요.' },
    { title: '🍀 만사형통 건강운', line: '밥 잘 먹고 잠 잘 자면 만사형통! 계단 한 층이 가볍게 느껴질 만큼 몸이 튼튼해지는 복이 함께 와요.' },
    { title: '🚀 승승장구 성공운', line: '하던 일이 슬슬 풀리기 시작해요. 한 걸음 내디딜 때마다 바람이 등 뒤에서 밀어 주는, 승승장구의 한 해!' },
    { title: '💖 가족 행복 만점운', line: '가족끼리 웃음소리가 끊이지 않아요. 저녁 밥상이 꿀처럼 달콤해지는, 집안에 복이 가득 차는 한 해예요.' },
    { title: '🎯 소원 성취 대운', line: '작년에 미뤄 둔 그 소원, 올해는 꼭 이뤄져요. 손가락 걸고 약속한 일이 하나둘 현실이 되는 대운이 찾아와요.' },
    { title: '💰 횡재수 깜짝운', line: '외투 주머니에서 천 원이 나오는 정도가 아니라, 생각지 못한 곳에서 반가운 소식이 짠 하고 온다니까요!' },
    { title: '🧭 새로운 도전 출발운', line: '새해엔 새로운 문이 열려요. 겁내지 말고 문을 톡톡 두드려 보세요 — 그 안에 기회와 멋진 풍경이 같이 있어요.' },
    { title: '🌸 인연과 사랑 충만운', line: '마음이 따뜻해지는 인연이 가까이에 있어요. 먼저 건넨 인사 한마디에 봄꽃 같은 관계가 활짝 피어나요.' },
    { title: '🏆 명예와 인정 상승운', line: '수고한 만큼 박수 받는 한 해예요. 이름이 오르내릴수록 웃음도 커지니, 당당하게 앞으로 나와 보세요!' }
  ];
  function pickLuckyNumbers() {
    const pool = [];
    for (let i = 1; i <= 45; i++) pool.push(i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    return pool.slice(0, 6).sort((a, b) => a - b);
  }

  /* ---------------- URL params & card ownership ---------------- */
  const params = new URLSearchParams(location.search);
  const IS_OG = params.has('og');

  /* 마영철님 전용 커피 쿠폰 이벤트는 '마영철님이 보낸 원본 카드'(from=마영철 또는 from 없음, 재공유 플래그 없음)에서만 동작.
     다른 사람이 자기 이름으로 새 공유 카드를 만들면(from=다른이름 / shared=1 / mode=card) 운세·덕담만 열립니다.
     단, 누군가 기프티콘을 직접 등록해 만든 카드(?from=이름&cid=xxxxxxxx)는 그 cid 전용 쿠폰 이벤트가 열립니다. */
  const CARD_OWNER = '마영철';
  const RESHARE_KEYS = ['shared', 'reshare', 'repost'];
  function hasReshareFlag() {
    for (const k of RESHARE_KEYS) {
      const v = params.get(k);
      if (v === '1' || v === 'true') return true;
    }
    return params.get('mode') === 'card';
  }
  const CID_RE = /^[a-z0-9]{6,16}$/;
  const CID_CAMPAIGN = (function () {
    const raw = (params.get('cid') || '').trim().toLowerCase();
    return CID_RE.test(raw) ? raw : '';
  })();
  const OWNER_CARD = (function () {
    if (CID_CAMPAIGN) return false;
    const fromParam = (params.get('from') || '').trim();
    return (fromParam === '' || fromParam === CARD_OWNER) && !hasReshareFlag();
  })();
  const HAS_COUPON = !!(CID_CAMPAIGN || OWNER_CARD); // 이 카드에 열려 있는 기프티콘 추첨 이벤트가 있는지

  /* ---------------- 🎁 크리스마스 기프티콘 추첨 이벤트 (Supabase bk_rooms 공용 저장소) ---------------- */
  const GIFT_CFG = {
    url: 'https://oqzutbnktgqsfunapanu.supabase.co',
    key: 'sb_publishable_Y96Wvi8Wom6BHNKGd4idnQ_rDImlVyK',
    prefix: 'XMAS_CARD_2026_GIFT_SLOT_',
    total: 10,
    winRate: 0.45,
    prize: '메가MGC커피 (ICE)아메리카노',
    value: '2,000원 이하',
    prizePrefix: 'XMAS_CARD_2026_GIFT_PRIZE_',
    localKey: 'xmas_card_2026_gift_v1',
    deviceKey: 'xmas_card_2026_device',
    defaultPrize: '메가MGC커피 (ICE)아메리카노'
  };
  /* 현재 카드의 이벤트 설정 — cid 카드면 그 cid 전용 SLOT/PRIZE 행을, 아니면 마영철님 원본 10잔 이벤트를 씁니다. */
  const campaign = CID_CAMPAIGN ? {
    kind: 'cid',
    cid: CID_CAMPAIGN,
    prefix: 'XMAS_GIFT_' + CID_CAMPAIGN + '_SLOT_',
    prizePrefix: 'XMAS_GIFT_' + CID_CAMPAIGN + '_PRIZE_',
    localKey: 'xmas2026_gift_' + CID_CAMPAIGN,
    winRate: 1,                                 // 직접 등록한 쿠폰 카드는 남은 쿠폰이 있으면 먼저 뽑은 사람이 바로 받아요 (선착순)
    prize: GIFT_CFG.defaultPrize,
    value: '',
    total: 0                                    // fetchSlots 로 확인
  } : {
    kind: 'owner',
    cid: '',
    prefix: GIFT_CFG.prefix,
    prizePrefix: GIFT_CFG.prizePrefix,
    localKey: GIFT_CFG.localKey,
    winRate: GIFT_CFG.winRate,                  // 45% 확률 (10잔 소진 시 자동 0%)
    prize: GIFT_CFG.prize,
    value: GIFT_CFG.value,
    total: GIFT_CFG.total
  };
  const campaignMeta = { total: campaign.total, name: campaign.kind === 'owner' ? GIFT_CFG.prize : '' };

  const Gift = (function () {
    let deviceId = '';
    try {
      deviceId = localStorage.getItem(GIFT_CFG.deviceKey) || '';
      if (!deviceId) {
        deviceId = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(GIFT_CFG.deviceKey, deviceId);
      }
    } catch (e) { deviceId = 'dev-' + Math.random().toString(36).slice(2, 10); }

    function readRecord() {
      try { return JSON.parse(localStorage.getItem(campaign.localKey) || 'null'); } catch (e) { return null; }
    }
    function writeRecord(rec) {
      try { localStorage.setItem(campaign.localKey, JSON.stringify(rec)); } catch (e) {}
    }
    function headers(extra) {
      const h = { apikey: GIFT_CFG.key, Authorization: 'Bearer ' + GIFT_CFG.key, 'Content-Type': 'application/json' };
      if (extra) for (const k in extra) h[k] = extra[k];
      return h;
    }
    function slotCode(n) { return campaign.prefix + n; }
    function prizeCode(n) { return campaign.prizePrefix + n; }
    function slotNoFromCode(code) {
      const m = /_SLOT_(\d+)$/.exec(code || '');
      return m ? parseInt(m[1], 10) : 0;
    }
    // 슬롯 현황(메타)만 읽음 — 기프티콘 이미지·바코드는 포함되지 않음
    async function fetchSlots() {
      if (campaign.kind === 'cid') {
        const url = GIFT_CFG.url + '/rest/v1/bk_rooms?select=code,data&code=like.' + campaign.prefix + '*';
        const r = await fetch(url, { headers: headers(), cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const rows = await r.json();
        const out = [];
        for (const row of rows) {
          const n = slotNoFromCode(row.code);
          if (n > 0) out.push({ slot: n, code: row.code, data: row.data || null });
        }
        out.sort(function (a, b) { return a.slot - b.slot; });
        if (out.length) {
          campaignMeta.total = out.length;
          const named = out.find(function (s) { return s.data && s.data.prize; });
          if (named) campaignMeta.name = named.data.prize;
        }
        return out;
      }
      const codes = [];
      for (let i = 1; i <= GIFT_CFG.total; i++) codes.push(slotCode(i));
      const url = GIFT_CFG.url + '/rest/v1/bk_rooms?select=code,data&code=in.(' + codes.join(',') + ')';
      const r = await fetch(url, { headers: headers(), cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rows = await r.json();
      const out = [];
      for (let i = 1; i <= GIFT_CFG.total; i++) {
        const row = rows.find(function (x) { return x.code === slotCode(i); });
        out.push({ slot: i, code: slotCode(i), data: (row && row.data) || null });
      }
      return out;
    }
    // 당첨된 그 1장의 기프티콘(이미지 + 바코드 번호)만 가져옴
    async function fetchPrize(n) {
      const url = GIFT_CFG.url + '/rest/v1/bk_rooms?select=code,data&code=eq.' + encodeURIComponent(prizeCode(n));
      const r = await fetch(url, { headers: headers(), cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rows = await r.json();
      return (rows[0] && rows[0].data) || null;
    }
    async function claimSlot(slot) {
      const base = slot.data || {};
      const next = Object.assign({}, base, {
        slot: slot.slot,
        prize: base.prize || campaignMeta.name || campaign.prize || GIFT_CFG.defaultPrize,
        claimed: { at: new Date().toISOString(), device: deviceId }
      });
      if (campaign.kind === 'owner') next.value = base.value || GIFT_CFG.value;
      // 조건부 PATCH: claimed 가 비어 있을 때만 원자적으로 성공 (한 장은 한 사람만)
      const url = GIFT_CFG.url + '/rest/v1/bk_rooms?code=eq.' + encodeURIComponent(slot.code) + '&data->>claimed=is.null';
      const r = await fetch(url, {
        method: 'PATCH',
        headers: headers({ Prefer: 'return=representation' }),
        body: JSON.stringify({ data: next, updated_at: new Date().toISOString() })
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rows = await r.json();
      if (rows && rows.length) return Object.assign({}, next, { slot: slot.slot, code: slot.code });
      return null;
    }
    async function attachPrize(win) {
      if (!win) return win;
      if (win.status !== 'ready') return win;
      try {
        const pz = await fetchPrize(win.slot);
        if (pz) {
          if (pz.name) win.prize = pz.name;
          if (typeof pz.barcode === 'string') win.barcode = pz.barcode;
          if (pz.image) win.image = pz.image;
        }
      } catch (e) {}
      return win;
    }
    async function tryClaim() {
      if (!HAS_COUPON) return null; // 쿠폰 이벤트가 없는 공유 카드: 운세·행운 숫자만
      const rec = readRecord();
      if (rec && rec.won) {
        // 이미 이 기기에서 당첨됨 → 다시 시도하지 않고, 그 슬롯 1장의 기프티콘만 다시 불러옴
        let win = { slot: rec.slot, prize: rec.prize || campaign.prize, value: rec.value || campaign.value, status: 'pending_upload', total: rec.total || campaignMeta.total };
        try {
          const slots = await fetchSlots();
          const mine = slots.find(function (s) { return s.slot === rec.slot; });
          if (mine && mine.data) win = Object.assign({ slot: rec.slot, total: campaignMeta.total }, mine.data);
        } catch (e) {}
        win.total = campaignMeta.total || rec.total || win.total;
        return await attachPrize(win);
      }
      if (campaign.winRate < 1 && Math.random() >= campaign.winRate) return null; // 마영철님 원본 카드: 45% 확률
      let slots;
      try { slots = await fetchSlots(); } catch (e) { return null; }
      const free = slots.filter(function (s) { return s.data && s.data.status === 'ready' && !s.data.claimed; });
      if (!free.length) return null; // 선착순 마감
      for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = free[i]; free[i] = free[j]; free[j] = t; }
      for (const s of free) {
        try {
          const win = await claimSlot(s);
          if (win) {
            writeRecord({ won: true, slot: s.slot, at: new Date().toISOString(), device: deviceId, prize: win.prize || campaign.prize, value: win.value || '', total: campaignMeta.total || campaign.total });
            const out = await attachPrize(win);
            out.total = campaignMeta.total || campaign.total;
            return out;
          }
        } catch (e) { /* 다음 슬롯 시도 */ }
      }
      return null;
    }
    /* ----- 내가 산 기프티콘을 카드에 등록하기 위한 저장 도우미 (bk_rooms 공용 저장소) ----- */
    async function codeExists(code) {
      const url = GIFT_CFG.url + '/rest/v1/bk_rooms?select=code&code=eq.' + encodeURIComponent(code);
      const r = await fetch(url, { headers: headers(), cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rows = await r.json();
      return rows.length > 0;
    }
    async function insertRows(rows) {
      const r = await fetch(GIFT_CFG.url + '/rest/v1/bk_rooms', {
        method: 'POST',
        headers: headers({ Prefer: 'return=minimal' }),
        body: JSON.stringify(rows)
      });
      if (!r.ok) {
        let detail = '';
        try { detail = (await r.text()).slice(0, 200); } catch (e) {}
        throw new Error('HTTP ' + r.status + (detail ? ' ' + detail : ''));
      }
      return true;
    }
    async function insertRow(code, data) {
      return insertRows([{ code: code, data: data, updated_at: new Date().toISOString() }]);
    }
    async function removeByPrefix(pfx) { // 실패 시 방금 만든 임시 행 정리 (XMAS_GIFT_{cid}_*)
      const r = await fetch(GIFT_CFG.url + '/rest/v1/bk_rooms?code=like.' + pfx + '*', { method: 'DELETE', headers: headers() });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return true;
    }
    return {
      tryClaim: tryClaim, readRecord: readRecord, writeRecord: writeRecord,
      fetchSlots: fetchSlots, fetchPrize: fetchPrize, slotCode: slotCode, prizeCode: prizeCode,
      codeExists: codeExists, insertRow: insertRow, insertRows: insertRows, removeByPrefix: removeByPrefix
    };
  })();

  const state = {
    from: params.get('from') || '마영철',
    to: (params.get('to') || '').slice(0, 20),
    style: 'friends',
    msg: PRESETS.friends,
    theme: 'midnight'
  };
  if (params.has('theme') && THEME_NAMES.indexOf(params.get('theme')) !== -1) state.theme = params.get('theme');
  if (params.has('msg') && params.get('msg')) {
    state.msg = params.get('msg').slice(0, 260);
    if (state.msg === PRESETS.friends) state.style = 'friends';
    else if (state.msg === PRESETS.business) state.style = 'business';
    else state.style = 'custom';
  }
  state.from = state.from.slice(0, 20) || '마영철';

  /* ---------------- DOM ---------------- */
  const app = $('app');
  const canvas = $('scene');
  const cardWrap = $('cardWrap');
  const card = $('card');
  const cardTo = $('cardTo');
  const cardMsg = $('cardMsg');
  const signName = $('signName');
  const npName = $('npName');
  const nameplate = $('nameplate');
  const openBtn = $('openBtn');
  const openBtnText = openBtn.querySelector('.btn-open-text');
  const fromInput = $('fromInput');
  const toInput = $('toInput');
  const msgInput = $('msgInput');
  const chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  const copyBtn = $('copyBtn');
  const shareBtn = $('shareBtn');
  const closeBtn = $('closeBtn');
  const soundBtn = $('soundBtn');
  const soundIcon = $('soundIcon');
  const toastEl = $('toast');
  const loader = $('loader');
  const brandEl = $('brand');
  const fortuneBtn = $('fortuneBtn');
  const fortuneBox = $('fortuneBox');
  const fortuneTitle = $('fortuneTitle');
  const fortuneLine = $('fortuneLine');
  const lottoRow = $('lottoRow');
  const fortuneAgain = $('fortuneAgain');
  const prizeBox = $('prizeBox');
  const prizeBanner = $('prizeBanner');
  const prizeSub = $('prizeSub');
  const prizeImg = $('prizeImg');
  const prizeImgWrap = $('prizeImgWrap');
  const prizePending = $('prizePending');
  const prizeCode = $('prizeCode');
  const prizeBarcode = $('prizeBarcode');
  const prizeCopyBtn = $('prizeCopyBtn');
  const prizeNote = $('prizeNote');
  const giftStock = $('giftStock');

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(text, ms) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms || 3200);
  }

  /* ---------------- FX overlay: confetti · fireworks · shooting stars · sparkles · snow ---------------- */
  const FX = (function () {
    const fxCanvas = document.getElementById('fx');
    let fc = null;
    try { fc = fxCanvas ? fxCanvas.getContext('2d') : null; } catch (e) { fc = null; }
    let W = 0, H = 0, DPR = 1;
    const parts = [], shooters = [];
    let timers = [], running = false, lastT = 0;
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    function resize() {
      if (!fxCanvas) return;
      W = window.innerWidth; H = window.innerHeight;
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      fxCanvas.width = Math.max(1, Math.round(W * DPR));
      fxCanvas.height = Math.max(1, Math.round(H * DPR));
    }
    if (fxCanvas) { resize(); window.addEventListener('resize', resize); }

    function rand(a, b) { return a + Math.random() * (b - a); }
    function ensureLoop() {
      if (running || !fc) return;
      running = true; lastT = performance.now();
      requestAnimationFrame(tick);
    }
    function later(ms, fn) {
      const id = setTimeout(function () { timers = timers.filter(function (t) { return t !== id; }); if (fc) fn(); }, ms);
      timers.push(id);
    }

    const CONFETTI_COLS = ['#ffd166', '#ffe9a8', '#f0b033', '#d22b3f', '#e85a6a', '#1faa7c', '#63d6a8', '#ffffff'];
    const FIRE_COLS = ['255,176,46', '255,120,80', '232,48,74', '30,180,130', '255,214,120', '255,90,140'];

    function addConfetti(cx, cy, n, power) {
      if (!fc) return;
      const k = reduce ? Math.round(n * 0.45) : n;
      for (let i = 0; i < k; i++) {
        const a = rand(-Math.PI * 0.94, -Math.PI * 0.06);
        const sp = rand(260, 760) * (power || 1);
        parts.push({
          kind: 'confetti', x: cx + rand(-40, 40), y: cy + rand(-14, 14),
          vx: Math.cos(a) * sp * rand(.5, 1), vy: Math.sin(a) * sp * rand(.6, 1),
          w: rand(5, 11), h: rand(8, 16), rot: rand(0, 6.28), vr: rand(-9, 9),
          col: CONFETTI_COLS[(Math.random() * CONFETTI_COLS.length) | 0],
          life: 0, max: rand(2.3, 3.9), ph: rand(0, 6.28), sway: rand(25, 85),
          shape: Math.random() < 0.35 ? 'circle' : 'rect'
        });
      }
      ensureLoop();
    }

    function addFirework(x, y, opts) {
      if (!fc) return;
      opts = opts || {};
      const n = reduce ? 30 : (opts.n || 70);
      const cs = opts.cols || FIRE_COLS;
      const power = opts.power || 320;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + rand(-0.06, 0.06);
        const sp = rand(60, power) * (Math.random() < 0.5 ? 1 : 0.7);
        const c = cs[(Math.random() * cs.length) | 0];
        parts.push({ kind: 'firework', x: x, y: y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rand(0.95, 1.75), col: c, size: rand(1.6, 3.3) });
      }
      parts.push({ kind: 'flash', x: x, y: y, life: 0, max: 0.3, size: opts.flash || 92, col: '255,236,180' });
      ensureLoop();
    }

    function addShootingStar(x0, y0, dir) {
      if (!fc) return;
      shooters.push({
        x: x0, y: y0, vx: dir * rand(540, 780), vy: rand(190, 290),
        life: 0, max: rand(0.8, 1.15), len: rand(120, 210),
        col: Math.random() < 0.5 ? '255,170,40' : '255,120,100'
      });
      ensureLoop();
    }

    function addSparkle(x, y, n) {
      if (!fc) return;
      const k = reduce ? Math.round(n * 0.5) : n;
      for (let i = 0; i < k; i++) {
        const a = rand(0, 6.283), sp = rand(60, 260);
        parts.push({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0, max: rand(.45, .95), size: rand(2, 5), col: Math.random() < .7 ? '255,215,130' : '160,255,220', tw: rand(0, 6.28) });
      }
      ensureLoop();
    }

    function addSnowFlurry(x, y) {
      if (!fc) return;
      const k = reduce ? 24 : 58;
      for (let i = 0; i < k; i++) {
        parts.push({ kind: 'snow', x: rand(0, W), y: rand(-30, H * 0.12), vx: rand(-18, 30), vy: rand(60, 190), life: 0, max: rand(1.6, 3.0), r: rand(1.5, 4.2), ph: rand(0, 6.28), flake: Math.random() < 0.35 });
      }
      const p = reduce ? 10 : 24;
      for (let i = 0; i < p; i++) {
        const a = rand(0, 6.283), sp = rand(30, 190);
        parts.push({ kind: 'snow', x: x + rand(-14, 14), y: y + rand(-10, 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0, max: rand(1.1, 2.3), r: rand(1.4, 3.6), ph: rand(0, 6.28), flake: Math.random() < 0.3 });
      }
      ensureLoop();
    }

    function tick(now) {
      if (!fc) { running = false; return; }
      const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      fc.setTransform(DPR, 0, 0, DPR, 0, 0);
      fc.clearRect(0, 0, W, H);

      // confetti
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.kind === 'confetti') {
          p.life += dt;
          if (p.life >= p.max || p.y > H + 40) { parts.splice(i, 1); continue; }
          p.vy += 620 * dt; if (p.vy > 190) p.vy = 190;
          p.vx *= (1 - 1.4 * dt);
          p.x += (p.vx + Math.sin(p.life * 5 + p.ph) * p.sway) * dt;
          p.y += p.vy * dt; p.rot += p.vr * dt;
          const a = Math.min(1, p.life * 14) * Math.min(1, (p.max - p.life) / 0.55);
          fc.save(); fc.globalAlpha = Math.max(0, a);
          fc.translate(p.x, p.y); fc.rotate(p.rot);
          fc.fillStyle = p.col;
          if (p.shape === 'circle') { fc.beginPath(); fc.arc(0, 0, p.w * 0.55, 0, 6.283); fc.fill(); }
          else { fc.fillRect(-p.w / 2, -p.h / 2 * (0.5 + 0.5 * Math.abs(Math.sin(p.life * 7 + p.ph))), p.w, p.h); }
          fc.restore();
        }
      }
      // glowing kinds
      fc.save(); fc.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.kind === 'firework') {
          p.life += dt;
          if (p.life >= p.max) { parts.splice(i, 1); continue; }
          p.px = p.x; p.py = p.y;
          p.vy += 150 * dt;
          const drag = Math.max(0, 1 - 1.5 * dt); p.vx *= drag; p.vy *= drag;
          p.x += p.vx * dt; p.y += p.vy * dt;
          const f = p.life / p.max;
          const a = Math.pow(1 - f, 1.4) * Math.min(1, p.life * 18);
          fc.strokeStyle = 'rgba(' + p.col + ',' + (a * 0.85).toFixed(3) + ')';
          fc.lineWidth = p.size; fc.lineCap = 'round';
          fc.beginPath(); fc.moveTo(p.px, p.py); fc.lineTo(p.x, p.y); fc.stroke();
          fc.fillStyle = 'rgba(255,250,235,' + (a * 0.9).toFixed(3) + ')';
          fc.beginPath(); fc.arc(p.x, p.y, p.size * 0.55, 0, 6.283); fc.fill();
        } else if (p.kind === 'flash') {
          p.life += dt;
          if (p.life >= p.max) { parts.splice(i, 1); continue; }
          const f = p.life / p.max;
          const r = p.size * (0.35 + f * 0.9);
          const g = fc.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          g.addColorStop(0, 'rgba(' + p.col + ',' + (0.5 * (1 - f)).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(' + p.col + ',0)');
          fc.fillStyle = g; fc.beginPath(); fc.arc(p.x, p.y, r, 0, 6.283); fc.fill();
        } else if (p.kind === 'spark') {
          p.life += dt;
          if (p.life >= p.max) { parts.splice(i, 1); continue; }
          p.vy += 140 * dt; p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt);
          p.x += p.vx * dt; p.y += p.vy * dt;
          const f = p.life / p.max;
          const tw = 0.55 + 0.45 * Math.sin(p.life * 26 + p.tw);
          const a = Math.sin(f * Math.PI) * tw;
          const s = p.size * (0.6 + (1 - f) * 0.9);
          fc.strokeStyle = 'rgba(' + p.col + ',' + a.toFixed(3) + ')';
          fc.lineWidth = 1.4; fc.lineCap = 'round';
          fc.beginPath();
          fc.moveTo(p.x - s * 2.4, p.y); fc.lineTo(p.x + s * 2.4, p.y);
          fc.moveTo(p.x, p.y - s * 2.4); fc.lineTo(p.x, p.y + s * 2.4);
          fc.moveTo(p.x - s * 1.2, p.y - s * 1.2); fc.lineTo(p.x + s * 1.2, p.y + s * 1.2);
          fc.moveTo(p.x - s * 1.2, p.y + s * 1.2); fc.lineTo(p.x + s * 1.2, p.y - s * 1.2);
          fc.stroke();
          const gl = fc.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 2.6);
          gl.addColorStop(0, 'rgba(255,246,220,' + (a * 0.85).toFixed(3) + ')');
          gl.addColorStop(1, 'rgba(255,215,130,0)');
          fc.fillStyle = gl; fc.beginPath(); fc.arc(p.x, p.y, s * 2.6, 0, 6.283); fc.fill();
        }
      }
      fc.restore();
      // snow (normal blend, bright white)
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.kind !== 'snow') continue;
        p.life += dt;
        if (p.life >= p.max) { parts.splice(i, 1); continue; }
        p.vy += 40 * dt;
        p.x += (p.vx + Math.sin(p.life * 3.2 + p.ph) * 34) * dt; p.y += p.vy * dt;
        const a = Math.min(1, p.life * 8) * Math.min(1, (p.max - p.life) / 0.6);
        fc.fillStyle = 'rgba(242,249,255,' + (a * 0.92).toFixed(3) + ')';
        if (p.flake) {
          fc.save(); fc.translate(p.x, p.y); fc.rotate(p.life * 1.6 + p.ph);
          fc.strokeStyle = fc.fillStyle; fc.lineWidth = 1.1; fc.lineCap = 'round';
          fc.beginPath();
          for (let k = 0; k < 3; k++) { const an = (k / 3) * Math.PI; const dx = Math.cos(an) * p.r * 1.7, dy = Math.sin(an) * p.r * 1.7; fc.moveTo(-dx, -dy); fc.lineTo(dx, dy); }
          fc.stroke(); fc.restore();
        } else {
          fc.beginPath(); fc.arc(p.x, p.y, p.r, 0, 6.283); fc.fill();
        }
      }
      // shooting stars
      for (let i = shooters.length - 1; i >= 0; i--) {
        const s = shooters[i];
        s.life += dt;
        if (s.life >= s.max) { shooters.splice(i, 1); continue; }
        s.x += s.vx * dt; s.y += s.vy * dt;
        const f = s.life / s.max;
        const a = Math.sin(f * Math.PI);
        const mag = Math.hypot(s.vx, s.vy) || 1;
        const tx = s.x - (s.vx / mag) * s.len, ty = s.y - (s.vy / mag) * s.len;
        fc.save(); fc.globalCompositeOperation = 'lighter';
        const g = fc.createLinearGradient(s.x, s.y, tx, ty);
        g.addColorStop(0, 'rgba(' + s.col + ',' + (0.95 * a).toFixed(3) + ')');
        g.addColorStop(0.4, 'rgba(' + s.col + ',' + (0.35 * a).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + s.col + ',0)');
        fc.strokeStyle = g; fc.lineWidth = 2.6; fc.lineCap = 'round';
        fc.beginPath(); fc.moveTo(s.x, s.y); fc.lineTo(tx, ty); fc.stroke();
        const gl = fc.createRadialGradient(s.x, s.y, 0, s.x, s.y, 16);
        gl.addColorStop(0, 'rgba(255,252,240,' + (a).toFixed(3) + ')');
        gl.addColorStop(0.3, 'rgba(' + s.col + ',' + (0.6 * a).toFixed(3) + ')');
        gl.addColorStop(1, 'rgba(' + s.col + ',0)');
        fc.fillStyle = gl; fc.beginPath(); fc.arc(s.x, s.y, 16, 0, 6.283); fc.fill();
        fc.restore();
      }

      if (parts.length || shooters.length) requestAnimationFrame(tick);
      else { running = false; fc.clearRect(0, 0, W, H); }
    }

    function openCelebration() {
      if (!fc) return;
      const w = W || window.innerWidth, h = H || window.innerHeight;
      // shooting stars (3)
      later(120, function () { addShootingStar(w * rand(0.04, 0.32), h * rand(0.04, 0.15), 1); });
      later(520, function () { addShootingStar(w * rand(0.56, 0.94), h * rand(0.03, 0.12), -1); });
      later(900, function () { addShootingStar(w * rand(0.10, 0.50), h * rand(0.06, 0.2), 1); });
      // golden firework bursts in the night sky
      later(220, function () { addFirework(w * rand(0.2, 0.8), h * rand(0.14, 0.3), { n: 70, power: 300, cols: ['255,176,46', '255,214,120', '232,48,74', '255,120,80'] }); });
      later(560, function () { addFirework(w * rand(0.15, 0.85), h * rand(0.10, 0.26), { n: 60, power: 260, cols: ['232,48,74', '255,120,140', '255,176,46', '30,180,130'] }); });
      later(880, function () { addFirework(w * rand(0.25, 0.75), h * rand(0.12, 0.28), { n: 80, power: 330, cols: ['255,176,46', '255,214,120', '30,180,130', '232,48,74'] }); });
      // light confetti wave rising from the gift
      later(150, function () { addConfetti(w * 0.5, h * 0.74, reduce ? 30 : 64, 1); });
    }

    function celebrateFortune(el) {
      if (!fc) return;
      const w = W || window.innerWidth, h = H || window.innerHeight;
      let cx = w / 2, cy = h * 0.42;
      try {
        if (el && el.getBoundingClientRect) {
          const r = el.getBoundingClientRect();
          cx = r.left + r.width / 2;
          cy = r.top + Math.min(r.height * 0.3, 150);
        }
      } catch (e) {}
      addConfetti(w / 2, h * 0.62, 130, 1.15);
      addConfetti(w / 2, h * 0.5, 56, 0.85);
      addFirework(w * rand(0.18, 0.82), h * rand(0.12, 0.3), { n: 70, power: 320, cols: ['255,176,46', '232,48,74', '255,214,120', '30,180,130'] });
      later(220, function () { addFirework(w * rand(0.2, 0.8), h * rand(0.1, 0.26), { n: 60, power: 260, cols: ['232,48,74', '255,120,140', '255,176,46', '255,120,80'] }); });
      addSparkle(cx, cy, 26);
    }

    function skyTouch(x, y) {
      addSparkle(x, y, 18);
      addSnowFlurry(x, y);
    }

    return { openCelebration: openCelebration, celebrateFortune: celebrateFortune, skyTouch: skyTouch, sparkle: addSparkle, firework: addFirework };
  })();

  /* ---------------- sound (Web Audio music box) ---------------- */
  let soundOn = true;
  const AudioBox = (function () {
    let ctx = null, master = null, timer = null, playing = false;
    const nodes = new Set();

    function makeIR(c, seconds, decay) {
      const len = Math.floor(c.sampleRate * seconds);
      const buf = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return buf;
    }
    function ensure() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0;
        const conv = ctx.createConvolver();
        conv.buffer = makeIR(ctx, 2.2, 2.8);
        const wet = ctx.createGain(); wet.gain.value = 0.34;
        const dry = ctx.createGain(); dry.gain.value = 0.82;
        master.connect(dry); dry.connect(ctx.destination);
        master.connect(conv); conv.connect(wet); wet.connect(ctx.destination);
      } catch (e) { ctx = null; }
      return ctx;
    }
    function freq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

    // "We Wish You a Merry Christmas" — key of C, music-box register (G4–C6)
    const MELODY = [
      [67, .40], [72, .40], [72, .40], [74, .26], [72, .26], [77, .52], [76, .82], [null, .22],
      [67, .40], [72, .40], [72, .40], [74, .26], [72, .26], [79, .52], [77, .82], [null, .22],
      [67, .40], [72, .40], [72, .40], [74, .26], [72, .26], [84, .52], [81, .40], [77, .40], [76, .40], [74, .50],
      [null, .14],
      [82, .26], [82, .26], [81, .40], [77, .40], [79, .40], [77, 1.10]
    ];

    function playNote(f, t, dur, vel) {
      const partials = [
        { mul: 1, gain: 0.55, decay: Math.min(2.4, 0.95 + dur * 0.9) },
        { mul: 2, gain: 0.15, decay: 0.55 },
        { mul: 3.01, gain: 0.05, decay: 0.30 },
        { mul: 4.02, gain: 0.03, decay: 0.20 }
      ];
      for (const p of partials) {
        try {
          const o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = f * p.mul;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel * p.gain), t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
          o.connect(g); g.connect(master);
          o.start(t); o.stop(t + p.decay + 0.06);
          nodes.add(o);
          o.onended = () => nodes.delete(o);
        } catch (e) { /* ignore */ }
      }
      if (dur >= 0.5) {
        try {
          const o = ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.value = f / 2;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel * 0.13), t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.4 + 0.45);
          o.connect(g); g.connect(master);
          o.start(t); o.stop(t + dur * 1.4 + 0.55);
          nodes.add(o);
          o.onended = () => nodes.delete(o);
        } catch (e) { /* ignore */ }
      }
    }
    function scheduleLoop() {
      if (!ctx || !playing) return;
      const t0 = ctx.currentTime + 0.14;
      let t = t0;
      for (const item of MELODY) {
        const m = item[0], d = item[1];
        if (m !== null) {
          const vel = m >= 82 ? 0.62 : 0.86;
          playNote(freq(m), t, d, vel);
        }
        t += d;
      }
      const total = (t - t0) + 2.8;
      timer = setTimeout(() => { if (playing) scheduleLoop(); }, Math.max(1000, total * 1000 - 60));
    }
    function start() {
      const c = ensure();
      if (!c) return;
      try { if (c.state === 'suspended') c.resume(); } catch (e) {}
      if (playing) return;
      playing = true;
      try {
        master.gain.cancelScheduledValues(c.currentTime);
        master.gain.setTargetAtTime(0.62, c.currentTime, 0.35);
      } catch (e) {}
      scheduleLoop();
    }
    function stop() {
      if (!ctx) return;
      playing = false;
      clearTimeout(timer);
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
      } catch (e) {}
      setTimeout(() => {
        if (!playing) {
          for (const o of nodes) { try { o.stop(); } catch (e) {} }
          nodes.clear();
        }
      }, 550);
    }
    // short sparkly ding-dong for the fortune draw (follows the music-box on/off switch)
    function chime() {
      const c = ensure();
      if (!c || !playing) return;
      try { if (c.state === 'suspended') c.resume(); } catch (e) {}
      const t0 = c.currentTime + 0.03;
      const seq = [[84, 0], [88, 0.11], [91, 0.22], [96, 0.36], [91, 0.52], [96, 0.64], [100, 0.80], [96, 1.0]];
      for (const it of seq) playNote(freq(it[0]), t0 + it[1], 0.55, it[1] === 0 || it[1] === 0.36 || it[1] === 0.8 ? 0.8 : 0.62);
    }
    return { start, stop, chime, isPlaying: () => playing, isReady: () => !!ctx };
  })();

  function renderSound() {
    soundIcon.textContent = soundOn ? '🔊' : '🔇';
    soundBtn.classList.toggle('off', !soundOn);
    soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', soundOn ? '오르골 소리 끄기' : '오르골 소리 켜기');
  }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    renderSound();
    if (soundOn) {
      if (openedOnce) AudioBox.start();
    } else {
      AudioBox.stop();
    }
  });
  document.addEventListener('visibilitychange', () => {
    // let scheduled timers continue; nothing to do
  });

  /* ---------------- state ⇄ UI ---------------- */
  function displayMsg() {
    const m = (state.msg || '').trim();
    return m || PRESETS.friends;
  }
  function syncUI(opts) {
    opts = opts || {};
    const fromName = (state.from || '').trim() || '마영철';
    npName.textContent = fromName;
    signName.textContent = fromName;
    const toName = (state.to || '').trim();
    cardTo.textContent = toName ? toName + '님께' : '소중한 분께';
    cardMsg.textContent = displayMsg();
    if (document.activeElement !== fromInput) fromInput.value = state.from;
    if (document.activeElement !== toInput) toInput.value = state.to;
    for (const c of chips) {
      const on = c.dataset.style === state.style;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    const custom = state.style === 'custom';
    msgInput.classList.toggle('show', custom);
    if (custom && document.activeElement !== msgInput) msgInput.value = state.msg;
    app.dataset.theme = state.theme;
    if (!IS_OG) updateUrl();
  }
  function buildShareUrl(opts) {
    opts = opts || {};
    const p = new URLSearchParams();
    const fromName = (state.from || '').trim() || CARD_OWNER;
    p.set('from', fromName);
    const to = (state.to || '').trim();
    if (to) p.set('to', to);
    const msg = displayMsg();
    if (msg !== PRESETS.friends) p.set('msg', msg);
    if (state.theme !== 'midnight') p.set('theme', state.theme);
    if (opts.keepCid && CID_CAMPAIGN) {
      // 기프티콘을 직접 등록해 만든 카드(?cid=...)는 주소창에서도 그 쿠폰 카드 그대로 유지
      p.set('cid', CID_CAMPAIGN);
    } else if (fromName !== CARD_OWNER || !OWNER_CARD) {
      // 다른 사람이 자기 이름으로 만든 카드(또는 이미 재공유된 카드)에서 공유하면 재공유 플래그를 붙여
      // 받는 사람에게는 커피 쿠폰 이벤트가 열리지 않게 합니다. (공유 링크 복사 = 쿠폰 없는 일반 운세·덕담 카드)
      p.set('shared', '1');
    }
    let base;
    try {
      base = (location.origin && location.origin !== 'null') ? location.origin + location.pathname : location.href.split('?')[0];
    } catch (e) { base = location.href.split('?')[0]; }
    return base + '?' + p.toString().replace(/\+/g, '%20');
  }
  function updateUrl() {
    try { history.replaceState(null, '', buildShareUrl({ keepCid: true })); } catch (e) {}
  }

  fromInput.addEventListener('input', () => { state.from = fromInput.value.slice(0, 20); syncUI(); });
  toInput.addEventListener('input', () => { state.to = toInput.value.slice(0, 20); syncUI(); });
  msgInput.addEventListener('input', () => { state.msg = msgInput.value.slice(0, 260); syncUI(); });

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      const style = chip.dataset.style;
      if (style === state.style) { if (style === 'custom') msgInput.focus(); return; }
      if (style === 'custom') {
        const cur = displayMsg();
        state.style = 'custom';
        state.msg = cur;
        syncUI();
        setTimeout(() => {
          msgInput.focus();
          try { msgInput.setSelectionRange(msgInput.value.length, msgInput.value.length); } catch (e) {}
        }, 50);
      } else {
        state.style = style;
        state.msg = PRESETS[style];
        syncUI();
      }
    });
  }

  /* ---------------- copy / share ---------------- */
  function legacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  async function copyLink() {
    const url = buildShareUrl();
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { ok = false; }
    }
    if (!ok) ok = legacyCopy(url);
    toast(ok ? '공유 링크를 복사했어요! 카카오톡에 붙여넣어 보내 보세요 🎄' : '복사가 막혀 있어요. 주소창의 주소를 길게 눌러 복사해 주세요.', 3400);
    return ok;
  }
  copyBtn.addEventListener('click', copyLink);

  if (typeof navigator.share === 'function') shareBtn.hidden = false;
  shareBtn.addEventListener('click', async () => {
    const url = buildShareUrl();
    try {
      await navigator.share({
        title: '크리스마스 깜짝 선물이 도착했어요 🎄',
        text: displayMsg(),
        url: url
      });
    } catch (e) {
      if (!e || e.name !== 'AbortError') copyLink();
    }
  });

  /* ---------------- 🎁 나도 기프티콘 넣어 선물하기 (내가 산 쿠폰 등록 → 내 카드 링크 만들기) ---------------- */
  const giftToggleBtn = $('giftToggleBtn');
  const giftPanel = $('giftPanel');
  const giftNameInput = $('giftNameInput');
  const giftFileInput = $('giftFileInput');
  const giftPreviewList = $('giftPreviewList');
  const giftPreviewCount = $('giftPreviewCount');
  const giftBarcodeInput = $('giftBarcodeInput');
  const giftCreateBtn = $('giftCreateBtn');
  const giftCreateStatus = $('giftCreateStatus');
  const giftResult = $('giftResult');
  const giftResultCount = $('giftResultCount');
  const giftLinkInput = $('giftLinkInput');
  const giftCopyBtn = $('giftCopyBtn');
  const giftShareBtn = $('giftShareBtn');
  const giftOpenLink = $('giftOpenLink');

  const REG_MAX = 20;
  const REG_DEFAULT_NAME = '메가MGC커피 (ICE)아메리카노';
  const REG_CID_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
  const regImages = []; // [{ dataUrl, w, h }]
  let regBusy = false;

  function makeCampaignCid() { // 9자 소문자 영숫자 캠페인 ID
    let out = '';
    try {
      const arr = new Uint32Array(9);
      const cr = window.crypto || window.msCrypto;
      if (cr && cr.getRandomValues) cr.getRandomValues(arr);
      else for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 4294967296);
      for (let i = 0; i < arr.length; i++) out += REG_CID_CHARS.charAt(arr[i] % REG_CID_CHARS.length);
    } catch (e) {
      for (let i = 0; i < 9; i++) out += REG_CID_CHARS.charAt(Math.floor(Math.random() * REG_CID_CHARS.length));
    }
    return out;
  }
  function buildCampaignUrl(cid) {
    const p = new URLSearchParams();
    const fromName = (state.from || '').trim() || CARD_OWNER;
    p.set('from', fromName);
    const to = (state.to || '').trim();
    if (to) p.set('to', to);
    const msg = displayMsg();
    if (msg !== PRESETS.friends) p.set('msg', msg);
    if (state.theme !== 'midnight') p.set('theme', state.theme);
    p.set('cid', cid);
    let base;
    try {
      base = (location.origin && location.origin !== 'null') ? location.origin + location.pathname : location.href.split('?')[0];
    } catch (e) { base = location.href.split('?')[0]; }
    return base + '?' + p.toString().replace(/\+/g, '%20');
  }
  function regSizeText(bytes) {
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + 'KB';
    return (bytes / 1024 / 1024).toFixed(1) + 'MB';
  }
  function compressGiftImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('not-image')); return; }
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('read-failed')); };
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          try {
            const MAX_W = 900, MAX_H = 1600; // 가로 최대 900px (세로는 너무 길지 않게)
            const nw = img.naturalWidth || img.width || 1;
            const nh = img.naturalHeight || img.height || 1;
            const scale = Math.min(1, MAX_W / nw, MAX_H / nh);
            const cw = Math.max(1, Math.round(nw * scale));
            const ch = Math.max(1, Math.round(nh * scale));
            const cv = document.createElement('canvas');
            cv.width = cw; cv.height = ch;
            const g = cv.getContext('2d');
            g.fillStyle = '#ffffff'; g.fillRect(0, 0, cw, ch);
            g.drawImage(img, 0, 0, cw, ch);
            let dataUrl = '';
            try { dataUrl = cv.toDataURL('image/jpeg', 0.82); } catch (e) {}
            if (!dataUrl || dataUrl.indexOf('data:image/') !== 0) dataUrl = String(reader.result || '');
            if (!dataUrl) { reject(new Error('convert-failed')); return; }
            resolve({ dataUrl: dataUrl, w: cw, h: ch });
          } catch (e) { reject(e); }
        };
        img.onerror = function () { reject(new Error('decode-failed')); };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }
  function renderRegPreview() {
    if (!giftPreviewList) return;
    giftPreviewList.innerHTML = '';
    regImages.forEach(function (it, idx) {
      const li = document.createElement('li');
      li.className = 'gift-thumb';
      const im = document.createElement('img');
      im.src = it.dataUrl;
      im.alt = '고른 기프티콘 사진 ' + (idx + 1);
      im.loading = 'lazy';
      const no = document.createElement('span');
      no.className = 'gift-thumb-no';
      no.textContent = String(idx + 1);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'gift-thumb-del';
      del.setAttribute('aria-label', (idx + 1) + '번째 사진 빼기');
      del.title = '이 사진 빼기';
      del.textContent = '✕';
      del.addEventListener('click', function () {
        regImages.splice(idx, 1);
        renderRegPreview();
      });
      li.appendChild(im); li.appendChild(no); li.appendChild(del);
      giftPreviewList.appendChild(li);
    });
    if (giftPreviewCount) {
      if (regImages.length) {
        const totalB = regImages.reduce(function (a, it) { return a + Math.round(it.dataUrl.length * 0.75); }, 0);
        giftPreviewCount.textContent = '🎁 ' + regImages.length + '장 골랐어요 (사진 합계 약 ' + regSizeText(totalB) + ') · 최대 ' + REG_MAX + '장';
      } else {
        giftPreviewCount.textContent = '아직 고른 사진이 없어요. 위 버튼을 눌러 기프티콘 사진을 골라 주세요.';
      }
    }
  }
  function setCreateStatus(text) {
    if (!giftCreateStatus) return;
    if (!text) { giftCreateStatus.hidden = true; giftCreateStatus.textContent = ''; return; }
    giftCreateStatus.textContent = text;
    giftCreateStatus.hidden = false;
  }

  if (giftToggleBtn && giftPanel) {
    giftToggleBtn.addEventListener('click', function () {
      const open = giftPanel.hidden;
      giftPanel.hidden = !open;
      giftToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      giftToggleBtn.classList.toggle('open', open);
      if (open) {
        setTimeout(function () { try { giftPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 60);
      }
    });
  }
  if (giftFileInput) {
    giftFileInput.addEventListener('change', async function () {
      const files = Array.prototype.slice.call(giftFileInput.files || []);
      giftFileInput.value = '';
      if (!files.length) return;
      const room = REG_MAX - regImages.length;
      if (room <= 0) { toast('사진은 최대 ' + REG_MAX + '장까지 넣을 수 있어요 📷', 2800); return; }
      const take = files.slice(0, room);
      if (files.length > room) toast('사진은 최대 ' + REG_MAX + '장까지라서 앞의 ' + room + '장만 넣을게요.', 3200);
      let failed = 0;
      for (const f of take) {
        if (giftPreviewCount) giftPreviewCount.textContent = '사진을 작게 줄여서 준비하고 있어요… (' + (regImages.length + 1) + ' / ' + (regImages.length + take.length) + ')';
        try {
          const p = await compressGiftImage(f);
          regImages.push(p);
        } catch (e) { failed++; }
        renderRegPreview();
      }
      if (!regImages.length) toast('사진을 열지 못했어요. 다른 사진으로 다시 골라 주세요 📷', 3200);
      else if (failed) toast(failed + '장은 사진이 아니라서 넣지 못했어요.', 3000);
    });
  }

  if (giftCreateBtn) {
    giftCreateBtn.addEventListener('click', async function () {
      if (regBusy) return;
      if (!regImages.length) { toast('기프티콘 사진을 먼저 1장 이상 골라 주세요 📷', 3000); return; }
      regBusy = true;
      giftCreateBtn.disabled = true;
      const oldLabel = giftCreateBtn.innerHTML;
      giftCreateBtn.innerHTML = '<span aria-hidden="true">⏳</span> 쿠폰 등록하는 중이에요…';
      if (giftResult) giftResult.hidden = true;
      let cidTried = '';
      try {
        const productName = ((giftNameInput && giftNameInput.value) || '').trim().slice(0, 40) || REG_DEFAULT_NAME;
        const barcode = ((giftBarcodeInput && giftBarcodeInput.value) || '').trim().slice(0, 40);
        setCreateStatus('나만의 카드 주소를 만들고 있어요…');
        let cid = '';
        for (let attempt = 0; attempt < 4; attempt++) {
          const cand = makeCampaignCid();
          let exists = false;
          try { exists = await Gift.codeExists('XMAS_GIFT_' + cand + '_SLOT_1'); } catch (e) { exists = false; }
          if (!exists) { cid = cand; break; }
        }
        if (!cid) throw new Error('cid-failed');
        cidTried = cid;
        const nowIso = new Date().toISOString();
        // 1) 슬롯(상태) 행 — XMAS_GIFT_{cid}_SLOT_1..N : { status:'ready', claimed:null }
        const slotRows = [];
        for (let i = 1; i <= regImages.length; i++) {
          slotRows.push({
            code: 'XMAS_GIFT_' + cid + '_SLOT_' + i,
            data: { slot: i, status: 'ready', claimed: null, prize: productName, createdAt: nowIso },
            updated_at: nowIso
          });
        }
        await Gift.insertRows(slotRows);
        // 2) 당첨 기프티콘 행 — XMAS_GIFT_{cid}_PRIZE_1..N : { name, barcode, image } (이미지가 커서 한 장씩 저장)
        for (let i = 1; i <= regImages.length; i++) {
          setCreateStatus('기프티콘 사진을 저장하고 있어요… (' + i + ' / ' + regImages.length + ')');
          await Gift.insertRow('XMAS_GIFT_' + cid + '_PRIZE_' + i, {
            slot: i,
            name: productName,
            barcode: barcode,
            image: regImages[i - 1].dataUrl,
            uploadedAt: nowIso
          });
        }
        // 3) 내 카드 링크 만들기 + 클립보드 복사 + 화면 표시
        const link = buildCampaignUrl(cid);
        if (giftLinkInput) giftLinkInput.value = link;
        if (giftResultCount) giftResultCount.textContent = '총 ' + regImages.length + '장';
        if (giftOpenLink) giftOpenLink.href = link;
        if (giftResult) giftResult.hidden = false;
        let copied = false;
        if (navigator.clipboard && window.isSecureContext) {
          try { await navigator.clipboard.writeText(link); copied = true; } catch (e) { copied = false; }
        }
        if (!copied) copied = legacyCopy(link);
        setCreateStatus('');
        toast('총 ' + regImages.length + '장의 쿠폰이 등록된 나만의 카드가 만들어졌어요!' + (copied ? ' 링크도 복사했어요 🎁' : ' 아래 링크를 복사해 보내세요 🎁'), 4600);
        try { FX.sparkle(window.innerWidth / 2, window.innerHeight * 0.3, 22); } catch (e) {}
        AudioBox.chime();
        setTimeout(function () { try { giftResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 80);
      } catch (err) {
        // 중간에 실패하면 방금 만든 이 cid의 임시 행만 정리합니다 (다른 카드·원본 데이터는 건드리지 않음)
        if (cidTried) { try { await Gift.removeByPrefix('XMAS_GIFT_' + cidTried + '_'); } catch (e) {} }
        setCreateStatus('');
        toast('저장을 못 했어요. 인터넷 연결을 확인하고 다시 한 번 눌러 주세요 🙏', 3800);
      } finally {
        regBusy = false;
        giftCreateBtn.disabled = false;
        giftCreateBtn.innerHTML = oldLabel;
      }
    });
  }

  if (giftCopyBtn) {
    giftCopyBtn.addEventListener('click', async function () {
      const link = (giftLinkInput && giftLinkInput.value) || '';
      if (!link) return;
      let ok = false;
      if (navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(link); ok = true; } catch (e) { ok = false; }
      }
      if (!ok) ok = legacyCopy(link);
      giftCopyBtn.textContent = ok ? '✅ 복사됨!' : '길게 눌러 복사';
      toast(ok ? '내 카드 링크를 복사했어요! 카카오톡에 붙여넣어 보내 보세요 🎄' : '복사가 막혀 있어요. 링크를 길게 눌러 복사해 주세요.', 3200);
      setTimeout(function () { giftCopyBtn.textContent = '🔗 링크 복사'; }, 2200);
    });
  }
  if (giftShareBtn) {
    if (typeof navigator.share === 'function') giftShareBtn.hidden = false;
    giftShareBtn.addEventListener('click', async function () {
      const link = (giftLinkInput && giftLinkInput.value) || '';
      if (!link) return;
      try {
        await navigator.share({ title: '크리스마스 깜짝 선물이 도착했어요 🎄', text: displayMsg(), url: link });
      } catch (e) {
        if (!e || e.name !== 'AbortError') { if (legacyCopy(link)) toast('링크를 복사했어요!', 2200); }
      }
    });
  }

  /* ---------------- open / close card ---------------- */
  let openedOnce = false, cardVisible = false, openingTimer = null;
  function openCard() {
    if (IS_OG) return;
    if (cardVisible) return;
    if (!openedOnce) {
      openedOnce = true;
      document.body.classList.add('opened', 'opening');
      if (soundOn) AudioBox.start();
      if (sceneCtl && sceneCtl.open) sceneCtl.open();
      FX.openCelebration();
      clearTimeout(openingTimer);
      openingTimer = setTimeout(() => {
        document.body.classList.remove('opening');
        showCard();
      }, 1050);
    } else {
      showCard();
    }
  }
  function showCard() {
    cardVisible = true;
    cardWrap.classList.add('show');
    cardWrap.setAttribute('aria-hidden', 'false');
    document.body.classList.add('card-open');
    cardWrap.scrollTop = 0;
  }
  function closeCard() {
    if (!cardVisible) return;
    cardVisible = false;
    cardWrap.classList.remove('show');
    cardWrap.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('card-open');
    openBtnText.innerHTML = '카드 다시 열기 <span class="spark" aria-hidden="true">✨</span>';
  }
  openBtn.addEventListener('click', openCard);
  closeBtn.addEventListener('click', closeCard);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cardVisible) closeCard();
  });

  /* ---------------- fortune draw (🎁 크리스마스 행운 뽑기) ---------------- */
  let fortuneIdx = -1;
  function drawFortune() {
    let i = Math.floor(Math.random() * FORTUNES.length);
    if (i === fortuneIdx) i = (i + 1 + Math.floor(Math.random() * (FORTUNES.length - 1))) % FORTUNES.length;
    fortuneIdx = i;
    const f = FORTUNES[i];
    fortuneTitle.textContent = f.title;
    fortuneLine.textContent = f.line;
    const nums = pickLuckyNumbers();
    lottoRow.innerHTML = '';
    nums.forEach(function (n, k) {
      const b = document.createElement('span');
      b.className = 'lotto-ball';
      b.setAttribute('role', 'listitem');
      b.textContent = String(n);
      b.style.animationDelay = (0.08 + k * 0.09).toFixed(2) + 's';
      lottoRow.appendChild(b);
    });
    fortuneBox.classList.remove('pop');
    void fortuneBox.offsetWidth;
    fortuneBox.classList.add('pop');
  }
  /* ---------------- prize banner (기프티콘 추첨 — 마영철님 원본 10잔 / 내가 등록한 cid 카드 공용) ---------------- */
  function showPrize(win) {
    if (!prizeBox) return;
    if (!win) { prizeBox.hidden = true; return; }
    const isCid = !!CID_CAMPAIGN;
    const prizeName = win.prize || campaignMeta.name || GIFT_CFG.prize;
    if (prizeBanner) prizeBanner.textContent = '🎉 축하합니다! ' + prizeName + ' 당첨!';
    if (prizeSub) {
      if (isCid) {
        const total = win.total || campaignMeta.total || 0;
        prizeSub.textContent = '총 ' + total + '장 한정 이벤트 · ' + win.slot + '번째 당첨';
      } else {
        prizeSub.textContent = '메가MGC커피 기프티콘 ' + (win.value || GIFT_CFG.value) + ' · 총 ' + GIFT_CFG.total + '잔 한정 이벤트 · ' + win.slot + '번째 당첨';
      }
    }
    const img = typeof win.image === 'string' ? win.image : '';
    const bc = typeof win.barcode === 'string' ? win.barcode.trim() : '';
    if (win.status === 'ready' && img) {
      if (prizeImg) { prizeImg.src = img; prizeImg.alt = prizeName + ' 기프티콘'; }
      if (prizeImgWrap) prizeImgWrap.hidden = false;
      if (prizePending) prizePending.hidden = true;
      if (prizeBarcode) prizeBarcode.textContent = bc;
      if (prizeCode) prizeCode.hidden = !bc; // 바코드 번호를 안 적었으면 이미지와 안내만 표시
      if (prizeCopyBtn) { prizeCopyBtn.dataset.code = bc.replace(/\D/g, ''); prizeCopyBtn.textContent = '📋 번호 복사'; }
    } else {
      if (prizeImg) prizeImg.removeAttribute('src');
      if (prizeImgWrap) prizeImgWrap.hidden = true;
      if (prizeCode) prizeCode.hidden = true;
      if (prizePending) prizePending.hidden = false;
    }
    if (prizeNote) {
      if (isCid) prizeNote.textContent = bc ? '바코드 번호를 복사해 사용하거나, 당첨 화면을 캡처해 보관해 주세요.' : '위 기프티콘 이미지를 길게 눌러 저장한 뒤 사용해 주세요.';
      else prizeNote.textContent = '당첨 화면을 캡처해서 보낸 분에게 보여 주세요.';
    }
    prizeBox.hidden = false;
  }
  if (prizeCopyBtn) {
    prizeCopyBtn.addEventListener('click', async function () {
      const code = (prizeCopyBtn.dataset.code || '').replace(/\D/g, '');
      if (!code) return;
      let ok = false;
      if (navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { ok = false; }
      }
      if (!ok) ok = legacyCopy(code);
      prizeCopyBtn.textContent = ok ? '✅ 복사됨!' : '길게 눌러 복사';
      toast(ok ? ('바코드 번호를 복사했어요! ' + (CID_CAMPAIGN ? '기프티콘 앱' : '메가MGC커피 앱') + '에 붙여넣어 사용하세요 ☕') : '복사가 막혀 있어요. 번호를 길게 눌러 복사해 주세요.', 3200);
      setTimeout(function () { prizeCopyBtn.textContent = '📋 번호 복사'; }, 2400);
    });
  }
  function updateGiftStock() {
    if (!giftStock) return;
    if (IS_OG || !HAS_COUPON) { giftStock.hidden = true; return; }
    Gift.fetchSlots().then(function (slots) {
      const free = slots.filter(function (s) { return s.data && s.data.status === 'ready' && !s.data.claimed; }).length;
      if (CID_CAMPAIGN) {
        if (!slots.length) {
          giftStock.textContent = '🎁 이 카드의 기프티콘 이벤트가 마감되었어요';
          giftStock.hidden = false;
          return;
        }
        const name = campaignMeta.name || REG_DEFAULT_NAME;
        giftStock.textContent = '🎁 ' + name + ' 총 ' + slots.length + '장 한정 · ' + (free > 0 ? '남은 수량 ' + free + '장' : '선착순 마감');
      } else {
        giftStock.textContent = '☕ 메가MGC커피 기프티콘 총 ' + GIFT_CFG.total + '잔 한정 · ' + (free > 0 ? '남은 수량 ' + free + '잔' : '선착순 마감');
      }
      giftStock.hidden = false;
    }).catch(function () {});
  }
  let claimBusy = false, drawSeq = 0;
  function afterFortuneDraw() {
    if (!HAS_COUPON) { showPrize(null); return; } // 쿠폰 이벤트가 없는 공유 카드: 운세·행운 숫자만
    const seq = ++drawSeq;
    const rec = Gift.readRecord();
    if (rec && rec.won) {
      showPrize({ slot: rec.slot, prize: rec.prize || campaign.prize, value: rec.value || campaign.value, status: 'pending_upload', total: rec.total || campaignMeta.total });
      Gift.tryClaim().then(function (win) {
        if (seq === drawSeq && win) showPrize(win);
        updateGiftStock();
      }).catch(function () {});
      return;
    }
    showPrize(null);
    if (claimBusy) return;
    claimBusy = true;
    Gift.tryClaim().then(function (win) {
      claimBusy = false;
      updateGiftStock();
      if (!win) return;
      showPrize(win);
      if (fortuneBox && !fortuneBox.hidden) {
        FX.celebrateFortune(fortuneBox);
        AudioBox.chime();
        try { fortuneBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
      }
    }).catch(function () { claimBusy = false; });
  }
  if (fortuneBtn && fortuneBox) {
    fortuneBtn.addEventListener('click', function () {
      fortuneBtn.setAttribute('aria-expanded', 'true');
      fortuneBtn.hidden = true;
      fortuneBox.hidden = false;
      drawFortune();
      FX.celebrateFortune(fortuneBox);
      AudioBox.chime();
      afterFortuneDraw();
      setTimeout(function () {
        try { fortuneBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
      }, 120);
    });
    fortuneAgain.addEventListener('click', function () {
      drawFortune();
      FX.celebrateFortune(fortuneBox);
      AudioBox.chime();
      afterFortuneDraw();
    });
  }
  updateGiftStock();

  /* ---------------- sky touch events (NOËL 2026 · backdrop tap) ---------------- */
  if (brandEl) {
    brandEl.addEventListener('click', function () {
      const r = brandEl.getBoundingClientRect();
      FX.skyTouch(r.left + r.width / 2, r.bottom + 20);
    });
    brandEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); brandEl.click(); }
    });
  }
  cardWrap.addEventListener('click', function (e) {
    if (e.target === cardWrap) FX.skyTouch(e.clientX, e.clientY);
  });

  /* ---------------- scene hooks ---------------- */
  let sceneCtl = null;
  let anchorSet = false;
  const hooks = {
    onGiftTap() { openCard(); },
    onTreeTap(x, y) { FX.sparkle(x, y, 22); },
    onSkyTap(x, y) { FX.skyTouch(x, y); },
    updateAnchor(x, y) {
      if (IS_OG) return;
      const cx = clamp(x, 74, window.innerWidth - 74);
      const cy = clamp(y, 0, window.innerHeight - 150);
      nameplate.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%,0)';
      if (!anchorSet) { anchorSet = true; nameplate.classList.add('ready'); }
    },
    getTheme() { return state.theme; },
    isOpened() { return openedOnce; },
    isOg() { return IS_OG; }
  };

  /* ============================================================
     2D CANVAS FALLBACK SCENE (when WebGL / Three.js is unavailable)
     ============================================================ */
  function createScene2D(cv, hooks) {
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    let W = 0, H = 0, DPR = 1;
    let t0 = performance.now(), last = t0;
    let openStart = -1, opened = false;

    const THEMES2D = {
      midnight: {
        skyTop: '#a8d4f2', skyMid: '#d9edfb', skyHor: '#fffaf2',
        gold: '#d9a441', goldHi: '#fff1c9', goldDeep: '#9a6b22', emerald: '#2f9e76', ruby: '#d22b3f',
        giftA: '#e2495a', giftB: '#a91c2e', star: '#f2c14e',
        halo: '255,250,238', starCol: 'rgba(255,255,255,', starWarm: 'rgba(255,234,175,',
        ground0: 'rgba(255,255,255,0)', ground1: 'rgba(214,231,245,0.6)', ground2: 'rgba(176,202,226,0.92)',
        tier: ['#2aa673', '#3cbf88', '#17724f'], trunk: '#7a4b2c', ped: '#e6eef5',
        aurora: ['rgba(255,255,255,', 'rgba(255,224,160,', 'rgba(255,186,196,']
      },
      rose: {
        skyTop: '#f4bfca', skyMid: '#fde2df', skyHor: '#fff8f2',
        gold: '#d09a45', goldHi: '#fbe6ba', goldDeep: '#8f5f1f', emerald: '#c2566f', ruby: '#c92a4b',
        giftA: '#d63b5a', giftB: '#9b1f3a', star: '#f4c66a',
        halo: '255,246,236', starCol: 'rgba(255,255,255,', starWarm: 'rgba(255,222,196,',
        ground0: 'rgba(255,250,248,0)', ground1: 'rgba(248,214,214,0.6)', ground2: 'rgba(230,184,192,0.92)',
        tier: ['#1f8f6b', '#34ab80', '#147452'], trunk: '#7a4b32', ped: '#f6e9e6',
        aurora: ['rgba(255,236,240,', 'rgba(255,214,170,', 'rgba(255,190,200,']
      },
      aurora: {
        skyTop: '#aee1ec', skyMid: '#dff5f8', skyHor: '#ffffff',
        gold: '#8fb4cf', goldHi: '#eef9ff', goldDeep: '#4a7196', emerald: '#3fb6b0', ruby: '#2f86a8',
        giftA: '#3c9ec4', giftB: '#1f6f96', star: '#d8ecff',
        halo: '245,252,255', starCol: 'rgba(255,255,255,', starWarm: 'rgba(214,244,255,',
        ground0: 'rgba(255,255,255,0)', ground1: 'rgba(206,238,246,0.6)', ground2: 'rgba(166,212,226,0.92)',
        tier: ['#2a9aa0', '#45bcc0', '#176e78'], trunk: '#6b4a3c', ped: '#e6f2f6',
        aurora: ['rgba(255,255,255,', 'rgba(170,235,255,', 'rgba(220,246,255,']
      }
    };

    function hexA(hex, a) {
      const h = hex.replace('#', '');
      const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
      const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
    }

    const rnd = mulberry32(20261225);
    const stars = [], milky = [], snow = [], dust = [], burst = [];
    // deterministic tree decoration seeds
    const TREE_ORNS = [];
    for (let i = 0; i < 6; i++) {
      const orns = [], lights = [];
      for (let k = 0; k < 9; k++) orns.push({ x: rnd(), y: rnd(), r: rnd() });
      for (let k = 0; k < 7; k++) lights.push({ x: rnd(), y: rnd(), r: rnd() });
      TREE_ORNS.push({ orns, lights });
    }

    function seed() {
      stars.length = 0; milky.length = 0; snow.length = 0; dust.length = 0;
      const nStars = Math.round(Math.min(260, Math.max(90, W * H / 6200)));
      for (let i = 0; i < nStars; i++) {
        stars.push({ x: rnd() * W, y: rnd() * H * 0.8, r: 0.4 + rnd() * 1.25, ph: rnd() * 6.28, sp: 0.6 + rnd() * 1.9, a: 0.3 + rnd() * 0.6, warm: rnd() < 0.25 });
      }
      for (let i = 0; i < 240; i++) {
        const u = rnd();
        const off = (rnd() + rnd() + rnd() - 1.5) * H * 0.085;
        milky.push({ x: u * W, y: H * 0.04 + u * H * 0.40 + off, r: 0.3 + rnd() * 0.8, a: 0.1 + rnd() * 0.32, ph: rnd() * 6.28 });
      }
      const nSnow = Math.round(Math.min(140, Math.max(60, W / 5.5)));
      for (let i = 0; i < nSnow; i++) {
        snow.push({ x: rnd() * W, y: rnd() * H, r: 0.8 + rnd() * 2.0, sp: 16 + rnd() * 40, ph: rnd() * 6.28, dr: 0.4 + rnd() * 0.9, a: 0.4 + rnd() * 0.5 });
      }
      for (let i = 0; i < 36; i++) {
        dust.push({ x: rnd() * W, y: H * 0.22 + rnd() * H * 0.64, r: 0.7 + rnd() * 1.7, ph: rnd() * 6.28, sp: 0.4 + rnd() * 1.3 });
      }
    }

    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      DPR = Math.min(window.devicePixelRatio || 1, W > 900 ? 1.5 : 1.75);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      seed();
    }

    // pre-rendered sprites (far cheaper than creating gradients for every ornament on every frame)
    const spriteCache = {};
    function makeSprite(size, fn) {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const g = c.getContext('2d'); fn(g, size); return c;
    }
    function getSprites(pal) {
      const key = pal.gold + pal.goldHi + pal.goldDeep + pal.ruby;
      if (spriteCache[key]) return spriteCache[key];
      const orn = makeSprite(128, function (g, s) {
        const c = s / 2;
        const gl = g.createRadialGradient(c, c, 0, c, c, c);
        gl.addColorStop(0, hexA(pal.gold, 0.30)); gl.addColorStop(1, hexA(pal.gold, 0));
        g.fillStyle = gl; g.fillRect(0, 0, s, s);
        const r = s * 0.17;
        const bg = g.createRadialGradient(c - r * 0.35, c - r * 0.35, r * 0.08, c, c, r);
        bg.addColorStop(0, '#fffbe9'); bg.addColorStop(0.5, pal.gold); bg.addColorStop(1, pal.goldDeep);
        g.fillStyle = bg; g.beginPath(); g.arc(c, c, r, 0, 6.283); g.fill();
      });
      const ornR = makeSprite(128, function (g, s) {
        const c = s / 2;
        const gl = g.createRadialGradient(c, c, 0, c, c, c);
        gl.addColorStop(0, hexA(pal.ruby, 0.28)); gl.addColorStop(1, hexA(pal.ruby, 0));
        g.fillStyle = gl; g.fillRect(0, 0, s, s);
        const r = s * 0.17;
        const bg = g.createRadialGradient(c - r * 0.35, c - r * 0.35, r * 0.08, c, c, r);
        bg.addColorStop(0, '#fff0f0'); bg.addColorStop(0.45, pal.ruby); bg.addColorStop(1, '#6d1020');
        g.fillStyle = bg; g.beginPath(); g.arc(c, c, r, 0, 6.283); g.fill();
      });
      const light = makeSprite(64, function (g, s) {
        const c = s / 2;
        const gl = g.createRadialGradient(c, c, 0, c, c, c);
        gl.addColorStop(0, 'rgba(255,240,200,0.95)'); gl.addColorStop(0.25, 'rgba(255,225,160,0.55)'); gl.addColorStop(1, 'rgba(255,210,130,0)');
        g.fillStyle = gl; g.fillRect(0, 0, s, s);
      });
      const glow = makeSprite(192, function (g, s) {
        const c = s / 2;
        const gl = g.createRadialGradient(c, c, 0, c, c, c);
        gl.addColorStop(0, hexA(pal.goldHi, 0.55)); gl.addColorStop(0.35, hexA(pal.gold, 0.22)); gl.addColorStop(1, hexA(pal.gold, 0));
        g.fillStyle = gl; g.fillRect(0, 0, s, s);
      });
      const out = { orn: orn, ornR: ornR, light: light, glow: glow };
      spriteCache[key] = out; return out;
    }

    function geom() {
      const portrait = W / H < 0.8;
      const small = Math.min(W, H);
      return {
        portrait: portrait,
        treeX: W * (portrait ? 0.33 : 0.27),
        treeBase: H * (portrait ? 0.755 : 0.76),
        treeH: Math.min(H * (portrait ? 0.50 : 0.68), W * (portrait ? 0.98 : 0.58)),
        giftX: W * (portrait ? 0.70 : 0.63),
        giftBase: H * (portrait ? 0.76 : 0.775),
        giftS: Math.min(W * (portrait ? 0.24 : 0.25), H * 0.25, small * 0.42)
      };
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function drawSky(pal) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, pal.skyTop); g.addColorStop(0.46, pal.skyMid);
      g.addColorStop(0.84, pal.skyHor); g.addColorStop(1, pal.skyTop);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // soft winter sun glow
      const mx = W * 0.16, my = H * 0.14, mr = Math.max(W, H) * 0.42;
      const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
      mg.addColorStop(0, 'rgba(' + pal.halo + ',0.95)'); mg.addColorStop(0.28, 'rgba(' + pal.halo + ',0.5)'); mg.addColorStop(1, 'rgba(' + pal.halo + ',0)');
      ctx.fillStyle = mg; ctx.fillRect(0, 0, W, H);
    }

    function drawAurora(t, pal) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ribbons = [
        { y: 0.14, amp: 0.032, th: 0.13, sp: 0.22, col: pal.aurora[0], a: 0.30, f: 1.0 },
        { y: 0.19, amp: 0.028, th: 0.10, sp: -0.17, col: pal.aurora[1], a: 0.26, f: 0.8 },
        { y: 0.10, amp: 0.026, th: 0.08, sp: 0.13, col: pal.aurora[2], a: 0.20, f: 1.4 }
      ];
      for (const r of ribbons) {
        const topY = H * r.y - H * r.th * 0.2;
        const botY = topY + H * r.th * 1.5;
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        grad.addColorStop(0, r.col + '0)');
        grad.addColorStop(0.45, r.col + r.a + ')');
        grad.addColorStop(1, r.col + '0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        let first = true;
        for (let x = -40; x <= W + 40; x += 20) {
          const yy = H * r.y + Math.sin(x / W * 3.1 + t * r.sp * r.f * 3.0) * H * r.amp + Math.sin(x / W * 6.7 - t * r.sp * 2.0) * H * r.amp * 0.45;
          if (first) { ctx.moveTo(x, yy); first = false; } else ctx.lineTo(x, yy);
        }
        for (let x = W + 40; x >= -40; x -= 20) {
          const yy = H * r.y + H * r.th + Math.sin(x / W * 2.6 - t * r.sp * r.f * 2.6 + 1.4) * H * r.amp * 1.1;
          ctx.lineTo(x, yy);
        }
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    function drawStars(t, pal) {
      ctx.save();
      for (const s of milky) {
        const tw = 0.6 + 0.4 * Math.sin(t * 1.2 + s.ph);
        ctx.fillStyle = pal.starCol + Math.min(0.9, s.a * tw * 1.6).toFixed(3) + ')';
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      for (const s of stars) {
        const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
        ctx.fillStyle = (s.warm ? pal.starWarm : pal.starCol) + Math.min(1, s.a * tw * 1.9).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.8 + tw * 0.4), 0, 6.283); ctx.fill();
        if (s.r > 1.25 && tw > 0.72) {
          ctx.strokeStyle = (s.warm ? pal.starWarm : pal.starCol) + (0.5 * tw).toFixed(3) + ')';
          ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(s.x - s.r * 3, s.y); ctx.lineTo(s.x + s.r * 3, s.y);
          ctx.moveTo(s.x, s.y - s.r * 3); ctx.lineTo(s.x, s.y + s.r * 3); ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawGround(t, pal, G) {
      // soft snow field light
      const gy = G.treeBase - 4;
      const gg = ctx.createRadialGradient(W * 0.5, gy, 0, W * 0.5, gy, Math.max(W, H) * 0.6);
      gg.addColorStop(0, hexA(pal.emerald, 0.16));
      gg.addColorStop(0.5, hexA(pal.emerald, 0.05));
      gg.addColorStop(1, hexA(pal.emerald, 0));
      ctx.fillStyle = gg;
      ctx.fillRect(0, gy - H * 0.1, W, H);
      const dg = ctx.createLinearGradient(0, gy, 0, H);
      dg.addColorStop(0, pal.ground0); dg.addColorStop(0.38, pal.ground1); dg.addColorStop(1, pal.ground2);
      ctx.fillStyle = dg; ctx.fillRect(0, gy - 2, W, H - gy + 2);
    }

    function starPath(cx, cy, outer, inner, rot) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = -Math.PI / 2 + rot + i * Math.PI / 5;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    function drawSparkStar(x, y, r, pal, t, glowBoost) {
      const pulse = 0.8 + 0.2 * Math.sin(t * 2.2);
      const gb = glowBoost || 1;
      const spr = getSprites(pal).glow;
      const gs = r * 10.4 * pulse * gb;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(spr, x - gs / 2, y - gs / 2, gs, gs);
      ctx.restore();
      starPath(x, y, r * (0.92 + 0.08 * pulse), r * 0.42, t * 0.25);
      const sg = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      sg.addColorStop(0, '#fffbe8'); sg.addColorStop(0.5, pal.gold); sg.addColorStop(1, pal.goldDeep);
      ctx.fillStyle = sg; ctx.fill();
      ctx.strokeStyle = hexA(pal.goldHi, 0.6); ctx.lineWidth = Math.max(0.7, r * 0.05); ctx.stroke();
    }

    function drawOrnament(x, y, r, pal, ruby) {
      const sp = getSprites(pal);
      const spr = ruby ? sp.ornR : sp.orn;
      const sz = r * 6;
      ctx.drawImage(spr, x - sz / 2, y - sz / 2, sz, sz);
    }

    function drawTree(t, pal, G) {
      const px = view.rot * W * 0.055;
      const cx = G.treeX + px, base = G.treeBase, th = G.treeH;
      const tf = treeFlash > 0 ? clamp(treeFlash, 0, 1) : 0;
      const tint = TREE_TINTS[treeTapIdx];
      const bg = ctx.createRadialGradient(cx, base - th * 0.42, 0, cx, base - th * 0.42, th * 0.78);
      bg.addColorStop(0, hexA(pal.emerald, 0.16)); bg.addColorStop(1, hexA(pal.emerald, 0));
      ctx.fillStyle = bg; ctx.fillRect(cx - th, base - th * 1.25, th * 2, th * 1.5);
      // trunk
      ctx.fillStyle = pal.trunk;
      ctx.fillRect(cx - th * 0.032, base - th * 0.05, th * 0.064, th * 0.1);
      // tiers
      for (let i = 0; i < 6; i++) {
        const f = i / 5;
        const by = base - th * (0.03 + f * 0.64);
        const thh = th * (0.31 - f * 0.07);
        const hw = th * (0.305 - f * 0.047);
        const grd = ctx.createLinearGradient(cx - hw, by - thh, cx + hw, by);
        grd.addColorStop(0, pal.tier[1]); grd.addColorStop(0.45, pal.tier[0]); grd.addColorStop(1, pal.tier[2]);
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.moveTo(cx - hw, by); ctx.lineTo(cx + hw, by); ctx.lineTo(cx, by - thh); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = hexA(pal.gold, 0.5); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx - hw, by); ctx.lineTo(cx, by - thh); ctx.lineTo(cx + hw, by); ctx.stroke();
        // rim line
        ctx.strokeStyle = hexA(pal.gold, 0.34);
        ctx.beginPath(); ctx.moveTo(cx - hw, by); ctx.lineTo(cx + hw, by); ctx.stroke();
        const deco = TREE_ORNS[i];
        deco.orns.forEach(function (o, oi) {
          const oy = by - thh * 0.12 - o.y * thh * 0.56;
          const wHere = hw * (1 - (by - oy) / thh);
          const ox = cx + (o.x * 2 - 1) * wHere * 0.82;
          drawOrnament(ox, oy, th * (0.011 + o.r * 0.009), pal, oi % 3 === 1);
        });
        for (const l of deco.lights) {
          const oy = by - thh * 0.08 - l.y * thh * 0.62;
          const wHere = hw * (1 - (by - oy) / thh);
          const ox = cx + (l.x * 2 - 1) * wHere * 0.86;
          const tw = 0.45 + 0.55 * Math.sin(t * (1.4 + l.r * 1.8) + l.x * 22);
          const rr = th * (0.006 + tf * 0.004) + tw * th * 0.0045;
          const ls = rr * (14 + tf * 6);
          ctx.globalAlpha = 0.35 + 0.65 * (0.4 + 0.6 * tw) + tf * 0.2;
          ctx.drawImage(getSprites(pal).light, ox - ls / 2, oy - ls / 2, ls, ls);
          ctx.globalAlpha = 1;
          const lr = Math.round(255 + (tint[0] - 255) * tf), lg2 = Math.round(244 + (tint[1] - 244) * tf), lb = Math.round(214 + (tint[2] - 214) * tf);
          ctx.fillStyle = 'rgba(' + lr + ',' + lg2 + ',' + lb + ',' + Math.min(1, 0.45 + 0.5 * tw + tf * 0.35).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(ox, oy, rr, 0, 6.283); ctx.fill();
        }
      }
      const sx = cx, sy = base - th * 0.925;
      drawSparkStar(sx, sy, th * 0.043, pal, t, 1 + tf * 0.85);
      return {
        sx: sx, sy: sy, sr: th * 0.085,
        tree: { x: cx - th * 0.33, y: base - th * 0.99, w: th * 0.66, h: th * 0.99 }
      };
    }

    function drawGift(t, pal, G, openP) {
      const px = view.rot * W * 0.07;
      const cx = G.giftX + px, s = G.giftS, baseY = G.giftBase;
      const bw = s, bh = s * 0.80, lidH = bh * 0.20;
      // pedestal glow
      const pg = ctx.createRadialGradient(cx, baseY + s * 0.03, 0, cx, baseY + s * 0.03, s * 1.55);
      pg.addColorStop(0, hexA(pal.emerald, 0.34)); pg.addColorStop(1, hexA(pal.emerald, 0));
      ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(cx, baseY + s * 0.03, s * 1.55, s * 0.44, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = pal.ped; ctx.beginPath(); ctx.ellipse(cx, baseY + s * 0.03, s * 0.88, s * 0.21, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = hexA(pal.gold, 0.75); ctx.lineWidth = Math.max(1.2, s * 0.013);
      ctx.beginPath(); ctx.ellipse(cx, baseY + s * 0.03, s * 0.88, s * 0.21, 0, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = hexA(pal.gold, 0.32); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, baseY + s * 0.03, s * 1.18, s * 0.3, 0, 0, 6.283); ctx.stroke();

      const boxTop = baseY - bh;
      // light beam when opening
      if (openP > 0) {
        const k = easeOutCubic(clamp(openP * 1.25, 0, 1));
        const beamH = s * 3.2 * k;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const bgg = ctx.createLinearGradient(0, boxTop, 0, boxTop - beamH);
        bgg.addColorStop(0, hexA(pal.goldHi, 0.55 * k)); bgg.addColorStop(1, hexA(pal.goldHi, 0));
        ctx.fillStyle = bgg;
        ctx.beginPath(); ctx.moveTo(cx - bw * 0.36, boxTop + 2); ctx.lineTo(cx + bw * 0.36, boxTop + 2);
        ctx.lineTo(cx + bw * 0.14, boxTop - beamH); ctx.lineTo(cx - bw * 0.14, boxTop - beamH); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // box body
      const x0 = cx - bw / 2, y0 = boxTop;
      roundRect(x0, y0, bw, bh, s * 0.055);
      const bg = ctx.createLinearGradient(x0, y0, x0 + bw, y0 + bh);
      bg.addColorStop(0, pal.giftA); bg.addColorStop(0.5, pal.giftB); bg.addColorStop(1, pal.giftA);
      ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = hexA(pal.gold, 0.28); ctx.lineWidth = 1; ctx.stroke();
      // opening glow
      if (openP > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = hexA(pal.goldHi, 0.85 * openP);
        ctx.beginPath(); ctx.ellipse(cx, boxTop + 1, bw * 0.45, s * 0.06, 0, 0, 6.283); ctx.fill();
        ctx.restore();
      }
      // vertical ribbon
      const rw = bw * 0.14;
      const rg = ctx.createLinearGradient(cx - rw / 2, 0, cx + rw / 2, 0);
      rg.addColorStop(0, pal.goldDeep); rg.addColorStop(0.42, pal.goldHi); rg.addColorStop(0.58, pal.gold); rg.addColorStop(1, pal.goldDeep);
      ctx.fillStyle = rg; ctx.fillRect(cx - rw / 2, y0, rw, bh);
      // horizontal ribbon
      const rh = bh * 0.15, ry = y0 + bh * 0.28;
      const hg = ctx.createLinearGradient(0, ry, 0, ry + rh);
      hg.addColorStop(0, pal.goldHi); hg.addColorStop(0.5, pal.gold); hg.addColorStop(1, pal.goldDeep);
      ctx.fillStyle = hg; ctx.fillRect(x0, ry, bw, rh);
      // badge
      const bc = y0 + bh * 0.58;
      ctx.fillStyle = 'rgba(255,253,246,0.94)'; ctx.beginPath(); ctx.arc(cx, bc, s * 0.12, 0, 6.283); ctx.fill();
      ctx.strokeStyle = pal.goldDeep; ctx.lineWidth = Math.max(1, s * 0.012); ctx.beginPath(); ctx.arc(cx, bc, s * 0.12, 0, 6.283); ctx.stroke();
      ctx.lineWidth = Math.max(0.6, s * 0.005); ctx.beginPath(); ctx.arc(cx, bc, s * 0.098, 0, 6.283); ctx.stroke();
      ctx.fillStyle = pal.goldDeep; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 ' + Math.round(s * 0.085) + 'px Georgia, serif';
      ctx.fillText('2026', cx, bc + s * 0.008);

      // lid (animated when opening)
      const lidW = bw * 1.14;
      const lift = openP > 0 ? easeOutCubic(clamp((openP - 0.10) / 0.9, 0, 1)) : 0;
      const bob = lift < 1 ? 0 : Math.sin(t * 1.6) * s * 0.03;
      ctx.save();
      ctx.translate(cx + lift * bw * 0.9, boxTop - lidH / 2 - lift * s * 1.32 + bob);
      ctx.rotate(lift * 0.8);
      if (lift < 0.98) {
        roundRect(-lidW / 2, -lidH / 2, lidW, lidH, s * 0.035);
        const lg = ctx.createLinearGradient(-lidW / 2, -lidH / 2, lidW / 2, lidH / 2);
        lg.addColorStop(0, pal.giftA); lg.addColorStop(0.5, pal.giftB); lg.addColorStop(1, pal.giftA);
        ctx.fillStyle = lg; ctx.fill();
        ctx.strokeStyle = hexA(pal.gold, 0.3); ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = rg; ctx.fillRect(-rw / 2, -lidH / 2, rw, lidH);
        const lhg = ctx.createLinearGradient(0, -lidH / 2, 0, lidH / 2);
        lhg.addColorStop(0, pal.goldHi); lhg.addColorStop(0.5, pal.gold); lhg.addColorStop(1, pal.goldDeep);
        ctx.fillStyle = lhg; ctx.fillRect(-lidW / 2, -lidH * 0.09, lidW, lidH * 0.18);
        // bow loops
        ctx.strokeStyle = pal.gold; ctx.lineWidth = Math.max(2, s * 0.048); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.ellipse(-lidW * 0.12, -lidH * 0.95, lidW * 0.145, lidH * 0.62, -0.45, 0, 6.283); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(lidW * 0.12, -lidH * 0.95, lidW * 0.145, lidH * 0.62, 0.45, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = hexA(pal.goldHi, 0.75); ctx.lineWidth = Math.max(0.8, s * 0.012);
        ctx.beginPath(); ctx.ellipse(-lidW * 0.12, -lidH * 0.98, lidW * 0.145, lidH * 0.62, -0.45, 0, 6.283); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(lidW * 0.12, -lidH * 0.98, lidW * 0.145, lidH * 0.62, 0.45, 0, 6.283); ctx.stroke();
        ctx.fillStyle = pal.goldHi; ctx.beginPath(); ctx.arc(0, -lidH * 0.70, s * 0.046, 0, 6.283); ctx.fill();
        ctx.strokeStyle = pal.gold; ctx.lineWidth = Math.max(2, s * 0.042);
        ctx.beginPath(); ctx.moveTo(-s * 0.03, -lidH * 0.55); ctx.quadraticCurveTo(-s * 0.13, -lidH * 0.2, -s * 0.11, lidH * 0.1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * 0.03, -lidH * 0.55); ctx.quadraticCurveTo(s * 0.13, -lidH * 0.2, s * 0.11, lidH * 0.1); ctx.stroke();
      }
      ctx.restore();

      return {
        topX: cx, topY: boxTop,
        box: { x: x0 - bw * 0.18, y: boxTop - lidH * 2.2 - s * 0.1, w: bw * 1.36, h: bh + lidH * 2.2 + s * 0.16 },
        star: { x: cx, y: boxTop - s * 1.52, r: s * 0.40 }
      };
    }

    function spawnBurst(x, y, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283;
        const sp = 40 + Math.pow(Math.random(), 1.4) * 190;
        const em = Math.random() < 0.18;
        burst.push({
          x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(a) * sp * 0.75, vy: -40 - Math.random() * 190 + Math.sin(a) * sp * 0.4,
          life: 0, max: 1.2 + Math.random() * 1.8,
          size: 1.4 + Math.random() * 3.4,
          col: em ? '235,70,90' : (Math.random() < 0.35 ? '255,250,240' : '230,168,60')
        });
      }
    }

    function drawBurst(dt) {
      if (!burst.length) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = burst.length - 1; i >= 0; i--) {
        const b = burst[i];
        b.life += dt;
        if (b.life >= b.max) { burst.splice(i, 1); continue; }
        const f = b.life / b.max;
        b.vy += 120 * dt; b.vx *= (1 - 0.8 * dt); b.vy *= (1 - 0.4 * dt);
        b.x += b.vx * dt; b.y += b.vy * dt;
        const a = Math.pow(1 - f, 1.3) * Math.min(1, f * 14);
        const gl = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.size * 3);
        gl.addColorStop(0, 'rgba(' + b.col + ',' + (0.9 * a).toFixed(3) + ')');
        gl.addColorStop(1, 'rgba(' + b.col + ',0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, b.size * 3, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,252,240,' + a.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.size * 0.6, 0, 6.283); ctx.fill();
      }
      ctx.restore();
    }

    function drawSnow(dt, t) {
      ctx.save();
      for (const s of snow) {
        s.y += s.sp * dt;
        s.x += (Math.sin(t * 0.7 + s.ph) * 14 + 6) * dt * s.dr;
        if (s.y > H + 6) { s.y = -6; s.x = Math.random() * W; }
        if (s.x > W + 8) s.x = -8; else if (s.x < -8) s.x = W + 8;
        ctx.fillStyle = 'rgba(240,248,255,' + s.a.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      }
      ctx.restore();
    }

    function drawDust(t, pal) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const d of dust) {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * d.sp + d.ph));
        ctx.fillStyle = hexA(pal.goldHi, 0.35 * tw);
        ctx.beginPath(); ctx.arc(d.x + Math.sin(t * 0.3 + d.ph) * 10, d.y - ((t * 6 * d.sp) % 30), d.r, 0, 6.283); ctx.fill();
      }
      ctx.restore();
    }

    /* pointer interaction */
    const view = { rot: 0, target: 0, dragging: false, lastX: 0, downX: 0, downY: 0, downT: 0, moved: false };
    let hit = null;
    const TREE_TINTS = [[255, 205, 90], [120, 255, 205], [150, 200, 255], [255, 165, 210], [210, 175, 255]];
    let treeFlash = 0, treeTapIdx = 0;
    function triggerTreeTap2D() {
      treeTapIdx = (treeTapIdx + 1) % TREE_TINTS.length;
      treeFlash = 1;
    }
    function pointerDown(e) {
      view.dragging = true; view.moved = false;
      view.lastX = view.downX = e.clientX; view.downY = e.clientY; view.downT = performance.now();
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    }
    function pointerMove(e) {
      if (!view.dragging) return;
      const dx = e.clientX - view.lastX; view.lastX = e.clientX;
      if (Math.abs(e.clientX - view.downX) + Math.abs(e.clientY - view.downY) > 8) view.moved = true;
      view.target = clamp(view.target + dx * 0.004, -0.9, 0.9);
    }
    function pointerUp(e) {
      if (!view.dragging) return;
      view.dragging = false;
      if (!view.moved && performance.now() - view.downT < 650) {
        const x = e.clientX, y = e.clientY;
        let kind = '';
        if (hit) {
          const g = hit.gift, s = hit.star, tr = hit.tree;
          const inGift = x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h;
          const inStar = Math.hypot(x - s.x, y - s.y) <= s.r;
          if (inGift || inStar) kind = 'gift';
          else if (tr && y >= tr.y && y <= tr.y + tr.h) {
            const half = ((y - tr.y) / tr.h) * (tr.w * 0.48) + 10;
            if (Math.abs(x - (tr.x + tr.w / 2)) <= half) kind = 'tree';
          }
        }
        if (kind === 'gift') hooks.onGiftTap();
        else if (kind === 'tree') { triggerTreeTap2D(); if (hooks.onTreeTap) hooks.onTreeTap(x, y); }
        else if (hooks.onSkyTap) hooks.onSkyTap(x, y);
      }
    }
    cv.addEventListener('pointerdown', pointerDown);
    cv.addEventListener('pointermove', pointerMove);
    cv.addEventListener('pointerup', pointerUp);
    cv.addEventListener('pointercancel', () => { view.dragging = false; });

    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = (now - t0) / 1000;
      const pal = THEMES2D[hooks.getTheme()] || THEMES2D.midnight;
      view.rot += (view.target - view.rot) * Math.min(1, dt * 5);
      if (treeFlash > 0) treeFlash = Math.max(0, treeFlash - dt * 1.35);
      const openP = openStart >= 0 ? clamp((now - openStart) / 1200, 0, 1) : 0;
      const G = geom();

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawSky(pal);
      drawAurora(t, pal);
      drawStars(t, pal);
      drawGround(t, pal, G);
      const treeHit = drawTree(t, pal, G);
      const giftHit = drawGift(t, pal, G, openP);
      const lift = openP > 0 ? easeOutCubic(clamp(openP / 1.1, 0, 1)) : 0;
      const sky = giftHit.star;
      drawSparkStar(sky.x, sky.y - lift * G.giftS * 1.05 + Math.sin(t * 1.3) * G.giftS * 0.04, G.giftS * 0.2, pal, t, 1 + lift * 0.6);
      hit = {
        gift: giftHit.box,
        star: { x: sky.x, y: sky.y - lift * G.giftS * 1.05, r: G.giftS * 0.46 },
        tree: treeHit.tree
      };
      drawBurst(dt);
      drawSnow(dt, t);
      drawDust(t, pal);
      hooks.updateAnchor(giftHit.topX, Math.min(H - 150, G.giftBase + 8));
    }

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(frame);
    cv.__xmasLast = { G: geom };

    return {
      open() {
        if (openStart >= 0) return;
        openStart = performance.now(); opened = true;
        const G = geom();
        spawnBurst(G.giftX + view.rot * W * 0.07, G.giftBase - G.giftS * 0.8, 110);
        setTimeout(() => spawnBurst(G.giftX, G.giftBase - G.giftS * 0.8, 60), 320);
      },
      setTheme() { /* read per frame via hooks.getTheme */ }
    };
  }

  /* ============================================================
     3D SCENE (Three.js)
     ============================================================ */
  const CDN_LIST = [
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js',
    'https://unpkg.com/three@0.160.0/build/three.module.min.js',
    'https://esm.sh/three@0.160.0'
  ];
  function withTimeout(promise, ms) {
    return new Promise((resolve, reject) => {
      const tm = setTimeout(() => reject(new Error('timeout')), ms);
      promise.then((v) => { clearTimeout(tm); resolve(v); }, (e) => { clearTimeout(tm); reject(e); });
    });
  }
  async function loadThree() {
    for (const url of CDN_LIST) {
      try {
        const m = await withTimeout(import(/* webpackIgnore: true */ url), 6500);
        if (m && m.WebGLRenderer) return m;
      } catch (e) {
        console.warn('[xmas] Three.js load failed from', url, e && e.message);
      }
    }
    throw new Error('Three.js unavailable');
  }
  function webglOK() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      return !!gl;
    } catch (e) { return false; }
  }

  async function createScene3D(THREE, cv, hooks) {
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setClearColor(0xe8f3fb, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xeaf4fb, 0.018);

    // subtle environment map so gold foil & emerald velvet catch warm reflections
    try {
      const ec = document.createElement('canvas'); ec.width = 512; ec.height = 256;
      const eg = ec.getContext('2d');
      const gr = eg.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#eaf6ff'); gr.addColorStop(0.40, '#ffffff'); gr.addColorStop(0.50, '#ffdc8e');
      gr.addColorStop(0.58, '#ffe9e2'); gr.addColorStop(1, '#f4f9fe');
      eg.fillStyle = gr; eg.fillRect(0, 0, 512, 256);
      const spots = [[90, 80, 34, 'rgba(255,255,255,1)'], [210, 60, 22, 'rgba(255,230,170,0.95)'], [360, 95, 30, 'rgba(255,150,160,0.85)'], [460, 70, 16, 'rgba(200,240,255,0.9)']];
      for (const s of spots) {
        const rg = eg.createRadialGradient(s[0], s[1], 0, s[0], s[1], s[2] * 2.2);
        rg.addColorStop(0, s[3]); rg.addColorStop(1, 'rgba(0,0,0,0)');
        eg.fillStyle = rg; eg.beginPath(); eg.arc(s[0], s[1], s[2] * 2.2, 0, 6.283); eg.fill();
      }
      const et = new THREE.CanvasTexture(ec);
      et.mapping = THREE.EquirectangularReflectionMapping;
      et.colorSpace = THREE.SRGBColorSpace;
      const pm = new THREE.PMREMGenerator(renderer);
      pm.compileEquirectangularShader();
      scene.environment = pm.fromEquirectangular(et).texture;
      et.dispose(); pm.dispose();
    } catch (e) { console.warn('[xmas] env map skipped', e && e.message); }

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 320);
    const lookTarget = new THREE.Vector3(0, 2.4, 0);
    camera.position.set(0, 2.3, 10.2);

    const world = new THREE.Group(); scene.add(world);
    const skyGroup = new THREE.Group(); scene.add(skyGroup);

    const isCoarse = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || window.innerWidth < 760;
    const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    /* ---------- themes ---------- */
    const THEMES3D = {
      midnight: {
        skyTop: [0.60, 0.81, 0.95], skyMid: [0.83, 0.92, 0.99], skyHor: [0.995, 0.975, 0.94], glow: [1.0, 0.88, 0.68],
        aurA: [1.0, 0.95, 0.85], aurB: [1.0, 0.82, 0.86], aurC: [0.92, 0.98, 1.0],
        gold: 0xdc9c2e, goldHi: 0xfff1c9, gift: 0xd42b40, sheen: 0xffc9c9,
        warm: 0xfff0d4, cool: 0xbfe3ff, star: 0xffbe2e, starEm: 0xff8a00, fog: 0xeaf4fb, mist: 0xffffff
      },
      rose: {
        skyTop: [0.95, 0.76, 0.82], skyMid: [1.0, 0.90, 0.89], skyHor: [1.0, 0.97, 0.94], glow: [1.0, 0.78, 0.74],
        aurA: [1.0, 0.88, 0.9], aurB: [1.0, 0.82, 0.72], aurC: [1.0, 0.95, 0.93],
        gold: 0xd09a48, goldHi: 0xfbe6ba, gift: 0xc92f52, sheen: 0xffc6d2,
        warm: 0xffe8d8, cool: 0xffcfd8, star: 0xf7b83a, starEm: 0xff7a52, fog: 0xfdf0f0, mist: 0xffffff
      },
      aurora: {
        skyTop: [0.68, 0.88, 0.94], skyMid: [0.86, 0.96, 0.98], skyHor: [0.99, 1.0, 1.0], glow: [0.82, 0.96, 1.0],
        aurA: [0.86, 0.98, 1.0], aurB: [0.68, 0.86, 1.0], aurC: [1.0, 1.0, 1.0],
        gold: 0x9dbdd6, goldHi: 0xeef9ff, gift: 0x3c93ba, sheen: 0xc6ecff,
        warm: 0xe8f5ff, cool: 0xa9dcf0, star: 0xdcf0ff, starEm: 0x6fb6ff, fog: 0xe6f6fa, mist: 0xffffff
      }
    };
    let pal = THEMES3D[state.theme] || THEMES3D.midnight;
    const themeFns = [];
    const scaleMats = [];

    /* ---------- textures ---------- */
    function makeGlowTexture() {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.22, 'rgba(255,246,220,0.9)');
      gr.addColorStop(0.5, 'rgba(255,220,150,0.32)');
      gr.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    }
    function makeRadialTexture(inner, outer) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, inner); gr.addColorStop(1, outer);
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    }
    function makeBadgeTexture() {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d');
      g.clearRect(0, 0, 256, 256);
      g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff';
      g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 112, 0, 6.283); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(128, 128, 98, 0, 6.283); g.stroke();
      // star
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 21 : 9;
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const x = 128 + Math.cos(a) * r, y = 78 + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 46px Georgia, "Times New Roman", serif';
      g.fillText('2026', 128, 142);
      g.font = '600 17px Georgia, "Times New Roman", serif';
      g.fillText('M E R R Y', 128, 186);
      g.font = '500 12px Georgia, "Times New Roman", serif';
      g.fillText('C H R I S T M A S', 128, 206);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    }
    const glowTex = makeGlowTexture();

    /* ---------- sky dome ---------- */
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: {
        uTop: { value: new THREE.Vector3(1, 1, 1) },
        uMid: { value: new THREE.Vector3(1, 1, 1) },
        uHor: { value: new THREE.Vector3(1, 1, 1) },
        uGlow: { value: new THREE.Vector3(1, 1, 1) }
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'varying vec3 vDir; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uGlow;',
        'void main(){',
        '  vec3 d = normalize(vDir); float h = d.y;',
        '  vec3 col = mix(uHor, uMid, smoothstep(-0.03, 0.20, h));',
        '  col = mix(col, uTop, smoothstep(0.16, 0.72, h));',
        '  float band = exp(-pow((h - 0.015) * 7.0, 2.0));',
        '  col += uGlow * band * 0.10;',
        '  float gd = pow(max(0.0, dot(d, normalize(vec3(0.1, 0.06, -1.0)))), 6.0);',
        '  col += uGlow * gd * 0.10;',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    skyGroup.add(new THREE.Mesh(new THREE.SphereGeometry(170, 48, 24), skyMat));

    /* ---------- milky way & stars ---------- */
    {
      const N = isCoarse ? 1500 : 2400;
      const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
      const rnd = mulberry32(7788);
      const nrm = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
      const u = new THREE.Vector3().crossVectors(nrm, new THREE.Vector3(0, 0, 1)).normalize();
      const v = new THREE.Vector3().crossVectors(nrm, u).normalize();
      const dir = new THREE.Vector3();
      let i = 0, guard = 0;
      while (i < N && guard < N * 8) {
        guard++;
        let x, y, z, isBand = i < N * 0.62;
        if (isBand) {
          const th = rnd() * Math.PI * 2;
          const lat = (rnd() + rnd() + rnd() - 1.5) * 0.085;
          dir.copy(u).multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th)).addScaledVector(nrm, lat).normalize();
        } else {
          const zz = rnd() * 2 - 1, ph = rnd() * Math.PI * 2, rr = Math.sqrt(1 - zz * zz);
          dir.set(rr * Math.cos(ph), Math.abs(zz) * 0.95 + 0.03, rr * Math.sin(ph)).normalize();
        }
        if (dir.y < 0.02) continue;
        const R = 128 + rnd() * 22;
        pos[i * 3] = dir.x * R; pos[i * 3 + 1] = dir.y * R; pos[i * 3 + 2] = dir.z * R;
        const c = rnd();
        if (c < 0.62) { col[i * 3] = 0.86; col[i * 3 + 1] = 0.92; col[i * 3 + 2] = 1.0; }
        else if (c < 0.84) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.87; col[i * 3 + 2] = 0.66; }
        else { col[i * 3] = 0.70; col[i * 3 + 1] = 1.0; col[i * 3 + 2] = 0.88; }
        size[i] = isBand ? (0.55 + rnd() * 1.1) : (0.9 + rnd() * 2.0);
        if (rnd() < 0.02) size[i] *= 2.1;
        phase[i] = rnd();
        i++;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
        vertexShader: [
          'attribute vec3 aColor; attribute float aSize; attribute float aPhase;',
          'varying vec3 vC; varying float vA; uniform float uTime; uniform float uScale;',
          'void main(){',
          '  vC = aColor;',
          '  float tw = 0.6 + 0.4 * sin(uTime * 1.5 + aPhase * 6.2831);',
          '  vA = 0.55 + 0.45 * tw;',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_Position = projectionMatrix * mv;',
          '  gl_PointSize = clamp(aSize * uScale * (520.0 / max(20.0, -mv.z)) * (0.8 + 0.4 * tw), 0.8, 14.0 * uScale);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'varying vec3 vC; varying float vA;',
          'void main(){',
          '  vec2 p = gl_PointCoord - 0.5; float d = length(p);',
          '  float a = pow(smoothstep(0.5, 0.0, d), 2.2) * vA;',
          '  gl_FragColor = vec4(vC * (0.75 + 0.6 * vA), a);',
          '}'
        ].join('\n'),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false
      });
      scaleMats.push(mat);
      const pts = new THREE.Points(geo, mat);
      skyGroup.add(pts);
      themeFns.push((p) => { /* star colors stay neutral */ });
      skyGroup.userData.starMat = mat;
    }

    /* ---------- aurora curtains ---------- */
    const auroraMats = [];
    {
      const auroraVert = [
        'varying vec2 vUv; uniform float uTime; uniform float uSeed;',
        'void main(){',
        '  vUv = uv;',
        '  vec3 pos = position;',
        '  pos.z += sin(pos.x * 0.28 + uTime * 0.22 + uSeed) * 1.4 + sin(pos.x * 0.11 - uTime * 0.15 + uSeed * 2.0) * 2.0;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
        '}'
      ].join('\n');
      const auroraFrag = [
        'varying vec2 vUv; uniform float uTime; uniform float uSeed; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform float uOpacity;',
        'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }',
        'float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }',
        'void main(){',
        '  vec2 uv = vUv; float t = uTime * 0.045 + uSeed;',
        '  float n = fbm(vec2(uv.x * 5.0 + t, uv.y * 1.3 - t * 0.6));',
        '  float rays = fbm(vec2(uv.x * 20.0 - t * 1.6, uv.y * 0.5 + t * 0.8));',
        '  float curtain = smoothstep(0.26, 0.82, n) * (0.5 + 0.5 * rays);',
        '  float vfade = smoothstep(0.0, 0.16, uv.y) * (1.0 - smoothstep(0.38, 0.95, uv.y));',
        '  float edge = smoothstep(0.0, 0.2, uv.x) * (1.0 - smoothstep(0.8, 1.0, uv.x));',
        '  float a = curtain * vfade * edge * uOpacity;',
        '  vec3 col = mix(uC1, uC2, clamp(uv.y * 1.4 + 0.12 * sin(uv.x * 18.0 + t * 3.0), 0.0, 1.0));',
        '  col = mix(col, uC3, smoothstep(0.55, 1.0, rays) * 0.45);',
        '  gl_FragColor = vec4(col * a, a);',
        '}'
      ].join('\n');
      const defs = [
        { x: -9, y: 9.8, z: -40, rot: 0.12, op: 0.45, seed: 1.3, w: 46, h: 15 },
        { x: 2, y: 10.8, z: -44, rot: -0.08, op: 0.55, seed: 5.1, w: 52, h: 16 },
        { x: 12, y: 9.2, z: -38, rot: -0.2, op: 0.36, seed: 9.4, w: 40, h: 14 }
      ];
      for (const d of defs) {
        const m = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
          uniforms: {
            uTime: { value: 0 }, uSeed: { value: d.seed }, uOpacity: { value: d.op },
            uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() }, uC3: { value: new THREE.Vector3() }
          },
          vertexShader: auroraVert, fragmentShader: auroraFrag
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h, 56, 18), m);
        mesh.position.set(d.x, d.y, d.z);
        mesh.rotation.z = d.rot;
        skyGroup.add(mesh);
        auroraMats.push(m);
      }
    }

    /* ---------- moon halo ---------- */
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    moon.position.set(-34, 40, -75); moon.scale.set(54, 54, 1);
    skyGroup.add(moon);

    /* ---------- horizon mist (blends ground edge into the sky) ---------- */
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    mist.position.set(0, 1.4, -26); mist.scale.set(140, 24, 1);
    skyGroup.add(mist);

    /* ---------- lights (bright winter daylight) ---------- */
    const hemi = new THREE.HemisphereLight(0xffffff, 0xffe9dc, 0.98);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff2dc, 2.1);
    keyLight.position.set(4.5, 8.5, 6.5);
    scene.add(keyLight);
    const frontLight = new THREE.DirectionalLight(0xffffff, 0.95);
    frontLight.position.set(-2.5, 3.5, 9);
    scene.add(frontLight);
    const rimLight = new THREE.SpotLight(0xffd68a, 16, 40, 0.75, 1.0, 1.6);
    rimLight.position.set(-6, 8, -7);
    rimLight.target.position.set(0, 2, 0);
    scene.add(rimLight, rimLight.target);
    const fillLight = new THREE.PointLight(0xffe1b0, 6, 16, 2);
    fillLight.position.set(2.6, 3.2, 2.8);
    scene.add(fillLight);

    /* ---------- ground (snowfield) ---------- */
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xf6fafe, roughness: 0.86, metalness: 0.04 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 72), groundMat);
    ground.rotation.x = -Math.PI / 2;
    world.add(ground);
    const poolTex = makeRadialTexture('rgba(255,255,255,0.5)', 'rgba(255,255,255,0)');
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffd27a, transparent: true, opacity: 0.3, blending: THREE.NormalBlending, depthWrite: false, toneMapped: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(-0.4, 0.012, -0.6);
    world.add(pool);
    themeFns.push((p) => { pool.material.color.setHex(p.cool); });

    /* ---------- shared materials (theme-updatable) ---------- */
    const goldMats = [];
    const velvetMats = [];
    const starMats = [];
    function makeGoldMat() {
      const m = new THREE.MeshStandardMaterial({ color: pal.gold, metalness: 1, roughness: 0.22, emissive: 0x9a6a1e, emissiveIntensity: 0.3, envMapIntensity: 1.5 });
      goldMats.push(m); return m;
    }
    function makeVelvetMat() {
      const m = new THREE.MeshPhysicalMaterial({
        color: pal.gift, roughness: 0.42, metalness: 0.08,
        clearcoat: 0.6, clearcoatRoughness: 0.35,
        sheen: 0.7, sheenColor: new THREE.Color(pal.sheen), sheenRoughness: 0.4, envMapIntensity: 0.9
      });
      velvetMats.push(m); return m;
    }
    function makeStarMat() {
      const m = new THREE.MeshStandardMaterial({ color: pal.star, metalness: 0.8, roughness: 0.24, emissive: pal.starEm, emissiveIntensity: 1.25, envMapIntensity: 1.2 });
      starMats.push(m); return m;
    }

    /* ---------- geometry helpers ---------- */
    function starGeo(outer, inner, depth) {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = Math.PI / 2 + i * Math.PI / 5;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: depth * 0.35, bevelSize: depth * 0.35, bevelSegments: 2, curveSegments: 4 });
      geo.translate(0, 0, -depth / 2);
      return geo;
    }
    function roundedRectShape(w, h, r) {
      const s = new THREE.Shape();
      const x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }

    /* ---------- tree ---------- */
    const tree = new THREE.Group();
    const treeDecor = { topper: null, topperGlow: null, lightMat: null };
    const TREE_TAP_TINTS = [[1.0, 0.84, 0.56], [1.0, 0.32, 0.38], [0.55, 1.0, 0.82], [1.0, 0.9, 0.98], [0.62, 0.84, 1.0]];
    let treeTapIdx = 0, treeFlash = 0;
    function triggerTreeTap() {
      treeTapIdx = (treeTapIdx + 1) % TREE_TAP_TINTS.length;
      const c = TREE_TAP_TINTS[treeTapIdx];
      if (treeDecor.lightMat) treeDecor.lightMat.uniforms.uTapColor.value.set(c[0], c[1], c[2]);
      treeFlash = 1;
    }
    {
      const rnd = mulberry32(20261225);
      const matA = new THREE.MeshStandardMaterial({ color: 0x157a4f, roughness: 0.72, metalness: 0.1 });
      const matB = new THREE.MeshStandardMaterial({ color: 0x0e6040, roughness: 0.78, metalness: 0.08 });
      const goldMat = makeGoldMat();
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a4a2b, roughness: 0.8, metalness: 0.15 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.95, 14), trunkMat);
      trunk.position.y = 0.47; tree.add(trunk);

      const tiers = [
        { y: 0.55, r: 1.55, h: 1.55 },
        { y: 1.42, r: 1.30, h: 1.50 },
        { y: 2.26, r: 1.06, h: 1.45 },
        { y: 3.06, r: 0.84, h: 1.36 },
        { y: 3.82, r: 0.63, h: 1.26 },
        { y: 4.52, r: 0.43, h: 1.16 }
      ];
      const goldPos = [], pearlPos = [], rubyPos = [], lightPos = [], lightCol = [], lightSize = [], lightPhase = [];
      tiers.forEach((tr, i) => {
        const geo = new THREE.ConeGeometry(tr.r, tr.h, 26, 1, false);
        const pa = geo.attributes.position;
        for (let k = 0; k < pa.count; k++) {
          const x = pa.getX(k), z = pa.getZ(k);
          if (Math.hypot(x, z) > 0.01) {
            const s = 1 + (rnd() - 0.5) * 0.10;
            pa.setX(k, x * s); pa.setZ(k, z * s);
          }
        }
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, i % 2 ? matB : matA);
        m.position.y = tr.y + tr.h / 2;
        m.rotation.y = rnd() * Math.PI;
        tree.add(m);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(tr.r * 0.965, 0.013, 6, 72), goldMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = tr.y + 0.035;
        tree.add(rim);
        for (let k = 0; k < 8; k++) {
          const f = 0.07 + rnd() * 0.5, th = rnd() * Math.PI * 2;
          const rr = tr.r * (1 - f) * 1.04 + 0.03;
          goldPos.push([rr * Math.cos(th), tr.y + f * tr.h + 0.02, rr * Math.sin(th), 0.07 + rnd() * 0.055]);
        }
        for (let k = 0; k < 6; k++) {
          const f = 0.10 + rnd() * 0.55, th = rnd() * Math.PI * 2;
          const rr = tr.r * (1 - f) * 1.04 + 0.03;
          pearlPos.push([rr * Math.cos(th), tr.y + f * tr.h + 0.02, rr * Math.sin(th), 0.045 + rnd() * 0.03]);
        }
        for (let k = 0; k < 7; k++) {
          const f = 0.08 + rnd() * 0.52, th = rnd() * Math.PI * 2;
          const rr = tr.r * (1 - f) * 1.04 + 0.04;
          rubyPos.push([rr * Math.cos(th), tr.y + f * tr.h + 0.03, rr * Math.sin(th), 0.075 + rnd() * 0.055]);
        }
        for (let k = 0; k < 20; k++) {
          const f = 0.03 + rnd() * 0.72, th = rnd() * Math.PI * 2;
          const rr = tr.r * (1 - f) * 1.04 + 0.035;
          lightPos.push(rr * Math.cos(th), tr.y + f * tr.h + 0.02, rr * Math.sin(th));
          const w = rnd();
          if (w < 0.5) lightCol.push(1.0, 0.84, 0.56);
          else if (w < 0.78) lightCol.push(1.0, 0.32, 0.38);
          else if (w < 0.92) lightCol.push(1.0, 0.97, 0.9);
          else lightCol.push(0.6, 1.0, 0.82);
          lightSize.push(0.15 + rnd() * 0.22);
          lightPhase.push(rnd());
        }
      });

      const dummy = new THREE.Object3D();
      const goldInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 14), goldMat, goldPos.length);
      goldPos.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.scale.setScalar(p[3]); dummy.updateMatrix(); goldInst.setMatrixAt(i, dummy.matrix); });
      tree.add(goldInst);
      const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfff0d0, metalness: 0.55, roughness: 0.22, emissive: 0x6a5a3a, emissiveIntensity: 0.22, envMapIntensity: 1.1 });
      const pearlInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), pearlMat, pearlPos.length);
      pearlPos.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.scale.setScalar(p[3]); dummy.updateMatrix(); pearlInst.setMatrixAt(i, dummy.matrix); });
      tree.add(pearlInst);
      const rubyMat = new THREE.MeshStandardMaterial({ color: 0xc92036, metalness: 0.65, roughness: 0.22, emissive: 0x6a0d18, emissiveIntensity: 0.45, envMapIntensity: 1.3 });
      const rubyInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), rubyMat, rubyPos.length);
      rubyPos.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.scale.setScalar(p[3]); dummy.updateMatrix(); rubyInst.setMatrixAt(i, dummy.matrix); });
      tree.add(rubyInst);

      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lightPos, 3));
      lg.setAttribute('aColor', new THREE.Float32BufferAttribute(lightCol, 3));
      lg.setAttribute('aSize', new THREE.Float32BufferAttribute(lightSize, 1));
      lg.setAttribute('aPhase', new THREE.Float32BufferAttribute(lightPhase, 1));
      const lightMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uBoost: { value: 1 }, uTapColor: { value: new THREE.Vector3(1.0, 0.84, 0.56) }, uTapMix: { value: 0 } },
        vertexShader: [
          'attribute vec3 aColor; attribute float aSize; attribute float aPhase;',
          'varying vec3 vC; varying float vA; uniform float uTime; uniform float uScale; uniform float uBoost; uniform vec3 uTapColor; uniform float uTapMix;',
          'void main(){',
          '  vC = mix(aColor, uTapColor, uTapMix);',
          '  float tw = 0.55 + 0.45 * sin(uTime * 1.7 + aPhase * 6.2831);',
          '  vA = min(1.0, (0.45 + 0.55 * tw) * (1.0 + uTapMix * 0.8));',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_Position = projectionMatrix * mv;',
          '  gl_PointSize = aSize * uScale * uBoost * (480.0 / max(2.0, -mv.z)) * (0.75 + 0.35 * tw);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'varying vec3 vC; varying float vA;',
          'void main(){',
          '  vec2 p = gl_PointCoord - 0.5; float d = length(p);',
          '  float core = smoothstep(0.5, 0.0, d);',
          '  float a = pow(core, 1.6) * vA;',
          '  gl_FragColor = vec4(vC * (0.9 + core * 0.4), a);',
          '}'
        ].join('\n'),
        transparent: true, depthWrite: false, blending: THREE.NormalBlending, toneMapped: false
      });
      scaleMats.push(lightMat);
      tree.add(new THREE.Points(lg, lightMat));
      treeDecor.lightMat = lightMat;

      const topperMat = makeStarMat();
      const topper = new THREE.Mesh(starGeo(0.42, 0.18, 0.10), topperMat);
      topper.position.y = 5.92;
      const topperGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: pal.star, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      topperGlow.scale.set(1.9, 1.9, 1);
      topperGlow.position.y = 5.92;
      tree.add(topper, topperGlow);
      treeDecor.topper = topper;
      treeDecor.topperGlow = topperGlow;
    }
    world.add(tree);

    /* ---------- gift ---------- */
    const giftRig = new THREE.Group();
    const giftState = { lid: null, innerGlow: null, beamMat: null, giftLight: null, badgeMat: null, burstAnchor: null };
    {
      const goldMat = makeGoldMat();
      const velvet = makeVelvetMat();
      const darkMat = new THREE.MeshStandardMaterial({ color: 0xf0f5fa, roughness: 0.5, metalness: 0.15 });

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.42, 0.34, 72), darkMat);
      ped.position.y = 0.17; giftRig.add(ped);
      const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.04, 72), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2 }));
      pedTop.position.y = 0.35; giftRig.add(pedTop);
      const pedRim = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.035, 12, 96), goldMat);
      pedRim.rotation.x = Math.PI / 2; pedRim.position.y = 0.345; giftRig.add(pedRim);
      const pedRing = new THREE.Mesh(new THREE.RingGeometry(1.72, 1.77, 96), goldMat);
      pedRing.rotation.x = -Math.PI / 2; pedRing.position.y = 0.012; giftRig.add(pedRing);
      const pedRing2 = new THREE.Mesh(new THREE.RingGeometry(1.95, 1.965, 96), goldMat);
      pedRing2.rotation.x = -Math.PI / 2; pedRing2.position.y = 0.014; giftRig.add(pedRing2);

      const boxG = new THREE.Group();
      boxG.position.y = 0.37;
      giftRig.add(boxG);

      const innerGlow = new THREE.Mesh(new THREE.CircleGeometry(0.72, 40), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      innerGlow.rotation.x = -Math.PI / 2; innerGlow.position.y = 1.115; boxG.add(innerGlow);
      giftState.innerGlow = innerGlow;

      const boxGeo = new THREE.ExtrudeGeometry(roundedRectShape(1.45, 1.0, 0.07), { depth: 1.05, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 8 });
      boxGeo.translate(0, 0, -0.525);
      const boxMesh = new THREE.Mesh(boxGeo, velvet);
      boxMesh.position.y = 0.55;
      boxG.add(boxMesh);

      function rib(parent, w, h, d, x, y, z) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), goldMat);
        m.position.set(x, y, z); parent.add(m); return m;
      }
      rib(boxG, 0.18, 1.11, 0.03, 0, 0.55, 0.588);
      rib(boxG, 0.18, 1.11, 0.03, 0, 0.55, -0.588);
      rib(boxG, 0.03, 1.11, 0.18, 0.777, 0.55, 0);
      rib(boxG, 0.03, 1.11, 0.18, -0.777, 0.55, 0);
      rib(boxG, 1.56, 0.16, 0.03, 0, 0.40, 0.591);
      rib(boxG, 1.56, 0.16, 0.03, 0, 0.40, -0.591);
      rib(boxG, 0.03, 0.16, 1.16, 0.778, 0.40, 0);
      rib(boxG, 0.03, 0.16, 1.16, -0.778, 0.40, 0);

      const badgeMat = new THREE.MeshBasicMaterial({ map: makeBadgeTexture(), color: pal.gold, transparent: true, depthWrite: false, toneMapped: false });
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), badgeMat);
      badge.position.set(0, 0.55, 0.608);
      boxG.add(badge);
      giftState.badgeMat = badgeMat;

      const lid = new THREE.Group();
      lid.position.y = 1.1;
      boxG.add(lid);
      const lidBox = new THREE.Mesh(new THREE.BoxGeometry(1.67, 0.2, 1.27), velvet);
      lidBox.position.y = 0.1; lid.add(lidBox);
      rib(lid, 0.18, 0.025, 1.29, 0, 0.207, 0);
      rib(lid, 1.69, 0.025, 0.18, 0, 0.207, 0);
      rib(lid, 0.18, 0.205, 0.025, 0, 0.1, 0.641);
      rib(lid, 0.18, 0.205, 0.025, 0, 0.1, -0.641);
      rib(lid, 0.025, 0.205, 0.18, 0.841, 0.1, 0);
      rib(lid, 0.025, 0.205, 0.18, -0.841, 0.1, 0);

      const bow = new THREE.Group();
      bow.position.y = 0.215;
      lid.add(bow);
      const loopGeo = new THREE.TorusGeometry(0.2, 0.062, 12, 36);
      const loopL = new THREE.Mesh(loopGeo, goldMat);
      loopL.position.set(-0.2, 0.2, 0.02); loopL.rotation.z = 0.52; loopL.scale.set(1, 0.72, 1); bow.add(loopL);
      const loopR = new THREE.Mesh(loopGeo, goldMat);
      loopR.position.set(0.2, 0.2, 0.02); loopR.rotation.z = -0.52; loopR.scale.set(1, 0.72, 1); bow.add(loopR);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 14), goldMat);
      knot.position.set(0, 0.14, 0.08); knot.scale.set(1, 0.85, 0.9); bow.add(knot);
      const tailGeo = new THREE.BoxGeometry(0.11, 0.4, 0.03);
      const tailL = new THREE.Mesh(tailGeo, goldMat);
      tailL.position.set(-0.15, -0.05, 0.06); tailL.rotation.z = 0.42; bow.add(tailL);
      const tailR = new THREE.Mesh(tailGeo, goldMat);
      tailR.position.set(0.15, -0.05, 0.06); tailR.rotation.z = -0.42; bow.add(tailR);
      giftState.lid = lid;

      const beamMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
        uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Vector3(1.0, 0.85, 0.55) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'varying vec2 vUv; uniform float uOpacity; uniform vec3 uColor;',
          'void main(){',
          '  float y = vUv.y;',
          '  float a = pow(1.0 - y, 2.6) * smoothstep(0.0, 0.14, 1.0 - y) * uOpacity;',
          '  gl_FragColor = vec4(uColor, a);',
          '}'
        ].join('\n')
      });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.8, 32, 1, true), beamMat);
      beam.position.y = 1.11 + 2.4;
      boxG.add(beam);
      giftState.beamMat = beamMat;

      const giftLight = new THREE.PointLight(pal.warm, 0, 16, 2);
      giftLight.position.set(0, 1.5, 0.2);
      boxG.add(giftLight);
      giftState.giftLight = giftLight;

      const anchor = new THREE.Object3D();
      anchor.position.set(0, 1.1, 0);
      boxG.add(anchor);
      giftState.burstAnchor = anchor;

      const plateAnchor = new THREE.Object3D();
      plateAnchor.position.set(0, -0.02, 1.05);
      giftRig.add(plateAnchor);
      giftState.plateAnchor = plateAnchor;
    }
    world.add(giftRig);

    /* ---------- floating star above the gift ---------- */
    const starRig = new THREE.Group();
    const starState = { mesh: null, glow: null, light: null };
    {
      const sm = makeStarMat();
      const mesh = new THREE.Mesh(starGeo(0.36, 0.155, 0.10), sm);
      starRig.add(mesh);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: pal.star, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      glow.scale.set(2.0, 2.0, 1);
      starRig.add(glow);
      const light = new THREE.PointLight(pal.warm, 7, 9, 2);
      starRig.add(light);
      starState.mesh = mesh; starState.glow = glow; starState.light = light;
      themeFns.push((p) => { mesh.material.color.setHex(p.star); mesh.material.emissive.setHex(p.starEm); glow.material.color.setHex(p.star); light.color.setHex(p.warm); });
    }
    world.add(starRig);

    /* ---------- snow ---------- */
    const snowState = { n: 0, pos: null, vel: null, phase: null, geo: null, mat: null };
    {
      const N = isCoarse ? 520 : 900;
      const pos = new Float32Array(N * 3), vel = new Float32Array(N), phase = new Float32Array(N), size = new Float32Array(N), rnd = mulberry32(4242);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (rnd() - 0.5) * 32;
        pos[i * 3 + 1] = -2 + rnd() * 19;
        pos[i * 3 + 2] = -16 + rnd() * 24;
        vel[i] = 0.55 + rnd() * 1.25;
        phase[i] = rnd() * 6.283;
        size[i] = 0.05 + rnd() * 0.14;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 1 } },
        vertexShader: [
          'attribute float aSize; varying float vA; uniform float uScale;',
          'void main(){',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_Position = projectionMatrix * mv;',
          '  gl_PointSize = clamp(aSize * uScale * (520.0 / max(2.0, -mv.z)), 1.0, 26.0 * uScale);',
          '  vA = clamp(1.15 - (-mv.z) * 0.065, 0.18, 0.95);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'varying float vA;',
          'void main(){',
          '  vec2 p = gl_PointCoord - 0.5; float d = length(p);',
          '  float a = smoothstep(0.5, 0.05, d) * vA;',
          '  gl_FragColor = vec4(vec3(0.93, 0.97, 1.0), a);',
          '}'
        ].join('\n'),
        transparent: true, depthWrite: false, toneMapped: false
      });
      scaleMats.push(mat);
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      snowState.n = N; snowState.pos = pos; snowState.vel = vel; snowState.phase = phase; snowState.geo = geo; snowState.mat = mat;
    }

    /* ---------- gold ambient dust ---------- */
    let dustMat = null;
    {
      const N = isCoarse ? 60 : 100;
      const rnd = mulberry32(9191);
      const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (rnd() - 0.5) * 9;
        pos[i * 3 + 1] = 0.4 + rnd() * 5.6;
        pos[i * 3 + 2] = -4 + rnd() * 6;
        col[i * 3] = 1.0; col[i * 3 + 1] = 0.84; col[i * 3 + 2] = 0.52;
        size[i] = 0.05 + rnd() * 0.12;
        phase[i] = rnd();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
      dustMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uColor: { value: new THREE.Vector3(1, 0.84, 0.55) } },
        vertexShader: [
          'attribute vec3 aColor; attribute float aSize; attribute float aPhase;',
          'varying vec3 vC; varying float vA; uniform float uTime; uniform float uScale;',
          'void main(){',
          '  vec3 p = position; p.y += mod(uTime * (0.08 + aPhase * 0.09) + aPhase * 5.0, 6.0) - 3.0;',
          '  p.x += sin(uTime * 0.25 + aPhase * 20.0) * 0.25;',
          '  float tw = 0.45 + 0.55 * sin(uTime * (0.8 + aPhase * 1.4) + aPhase * 30.0);',
          '  vC = aColor; vA = 0.25 + 0.55 * tw;',
          '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
          '  gl_Position = projectionMatrix * mv;',
          '  gl_PointSize = clamp(aSize * uScale * (480.0 / max(2.0, -mv.z)) * (0.8 + 0.4 * tw), 0.8, 12.0 * uScale);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'varying vec3 vC; varying float vA;',
          'void main(){',
          '  vec2 p = gl_PointCoord - 0.5; float d = length(p);',
          '  float a = pow(smoothstep(0.5, 0.0, d), 2.2) * vA;',
          '  gl_FragColor = vec4(vC, a);',
          '}'
        ].join('\n'),
        transparent: true, depthWrite: false, blending: THREE.NormalBlending, toneMapped: false
      });
      scaleMats.push(dustMat);
      world.add(new THREE.Points(geo, dustMat));
      themeFns.push((p) => { dustMat.uniforms.uColor.value.set(p.skyTop[0] + 1, 0.84, 0.55); dustMat.uniforms.uColor.value.setRGB(1.0, 0.86, 0.6); });
    }

    /* ---------- burst particles ---------- */
    const BURST_N = isCoarse ? 380 : 560;
    const burstState = { pos: new Float32Array(BURST_N * 3), col: new Float32Array(BURST_N * 3), size: new Float32Array(BURST_N), alpha: new Float32Array(BURST_N), vel: new Float32Array(BURST_N * 3), life: new Float32Array(BURST_N), max: new Float32Array(BURST_N), geo: null, mat: null, active: false };
    {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(burstState.pos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(burstState.col, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(burstState.size, 1));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(burstState.alpha, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 1 } },
        vertexShader: [
          'attribute vec3 aColor; attribute float aSize; attribute float aAlpha;',
          'varying vec3 vC; varying float vA; uniform float uScale;',
          'void main(){',
          '  vC = aColor; vA = aAlpha;',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_Position = projectionMatrix * mv;',
          '  gl_PointSize = clamp(aSize * uScale * (420.0 / max(1.5, -mv.z)), 1.0, 42.0 * uScale);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'varying vec3 vC; varying float vA;',
          'void main(){',
          '  vec2 p = gl_PointCoord - 0.5; float d = length(p);',
          '  float core = smoothstep(0.5, 0.0, d);',
          '  float a = (pow(core, 1.9) * 0.62 + pow(core, 5.0) * 0.45) * vA;',
          '  gl_FragColor = vec4(vC * (1.0 + core * 0.45), a);',
          '}'
        ].join('\n'),
        transparent: true, depthWrite: false, blending: THREE.NormalBlending, toneMapped: false
      });
      scaleMats.push(mat);
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      world.add(pts);
      burstState.geo = geo; burstState.mat = mat;
    }
    const _burstVec = new THREE.Vector3();
    function spawnBurst(count) {
      giftState.burstAnchor.getWorldPosition(_burstVec);
      const cx = _burstVec.x, cy = _burstVec.y + 0.15, cz = _burstVec.z;
      const cols = [[1.0, 0.80, 0.42], [1.0, 0.97, 0.9], [0.95, 0.32, 0.38], [0.62, 0.9, 1.0]];
      let made = 0;
      for (let i = 0; i < BURST_N && made < count; i++) {
        if (burstState.life[i] > 0 && burstState.life[i] < burstState.max[i]) continue;
        const a = Math.random() * 6.283;
        const rad = 0.35 + Math.pow(Math.random(), 1.5) * 2.4;
        const up = 1.4 + Math.random() * 4.6;
        const sx = Math.sqrt(Math.random()) * 0.55;
        burstState.pos[i * 3] = cx + Math.cos(a) * sx;
        burstState.pos[i * 3 + 1] = cy + Math.random() * 0.2;
        burstState.pos[i * 3 + 2] = cz + Math.sin(a) * sx * 0.8;
        burstState.vel[i * 3] = Math.cos(a) * rad + (Math.random() - 0.5) * 0.4;
        burstState.vel[i * 3 + 1] = up;
        burstState.vel[i * 3 + 2] = Math.sin(a) * rad * 0.8 + (Math.random() - 0.5) * 0.4;
        const c = cols[Math.random() < 0.58 ? 0 : (Math.random() < 0.55 ? 1 : (Math.random() < 0.6 ? 2 : 3))];
        burstState.col[i * 3] = c[0]; burstState.col[i * 3 + 1] = c[1]; burstState.col[i * 3 + 2] = c[2];
        burstState.size[i] = 0.10 + Math.random() * 0.34;
        burstState.life[i] = 0.0001;
        burstState.max[i] = 1.3 + Math.random() * 1.9;
        burstState.alpha[i] = 0;
        made++;
      }
      burstState.active = true;
      burstState.geo.attributes.aColor.needsUpdate = true;
      burstState.geo.attributes.aSize.needsUpdate = true;
    }
    function updateBurst(dt) {
      if (!burstState.active) return;
      let any = false;
      for (let i = 0; i < BURST_N; i++) {
        const l = burstState.life[i];
        if (l <= 0) continue;
        if (l >= burstState.max[i]) { burstState.life[i] = 0; burstState.alpha[i] = 0; continue; }
        any = true;
        const nl = l + dt;
        burstState.life[i] = nl;
        const f = nl / burstState.max[i];
        const i3 = i * 3;
        burstState.vel[i3 + 1] -= 2.2 * dt;
        const drag = Math.max(0, 1 - 1.1 * dt);
        burstState.vel[i3] *= drag; burstState.vel[i3 + 1] *= drag; burstState.vel[i3 + 2] *= drag;
        burstState.pos[i3] += burstState.vel[i3] * dt + Math.sin(nl * 5 + i) * 0.12 * dt;
        burstState.pos[i3 + 1] += burstState.vel[i3 + 1] * dt;
        burstState.pos[i3 + 2] += burstState.vel[i3 + 2] * dt;
        burstState.alpha[i] = Math.pow(1 - f, 1.35) * Math.min(1, f * 14);
      }
      if (!any) burstState.active = false;
      burstState.geo.attributes.position.needsUpdate = true;
      burstState.geo.attributes.aAlpha.needsUpdate = true;
    }

    /* ---------- theme application ---------- */
    function applyTheme(name) {
      pal = THEMES3D[name] || THEMES3D.midnight;
      skyMat.uniforms.uTop.value.set(pal.skyTop[0], pal.skyTop[1], pal.skyTop[2]);
      skyMat.uniforms.uMid.value.set(pal.skyMid[0], pal.skyMid[1], pal.skyMid[2]);
      skyMat.uniforms.uHor.value.set(pal.skyHor[0], pal.skyHor[1], pal.skyHor[2]);
      skyMat.uniforms.uGlow.value.set(pal.glow[0], pal.glow[1], pal.glow[2]);
      auroraMats.forEach((m) => {
        m.uniforms.uC1.value.set(pal.aurA[0], pal.aurA[1], pal.aurA[2]);
        m.uniforms.uC2.value.set(pal.aurB[0], pal.aurB[1], pal.aurB[2]);
        m.uniforms.uC3.value.set(pal.aurC[0], pal.aurC[1], pal.aurC[2]);
      });
      goldMats.forEach((m) => { m.color.setHex(pal.gold); });
      velvetMats.forEach((m) => { m.color.setHex(pal.gift); m.sheenColor.setHex(pal.sheen); });
      starMats.forEach((m) => { m.color.setHex(pal.star); m.emissive.setHex(pal.starEm); });
      treeDecor.topperGlow.material.color.setHex(pal.star);
      keyLight.color.setHex(pal.warm);
      rimLight.color.setHex(pal.cool);
      fillLight.color.setHex(pal.warm);
      giftState.giftLight.color.setHex(pal.warm);
      giftState.badgeMat.color.setHex(pal.gold);
      giftState.beamMat.uniforms.uColor.value.set(1.0, 0.85, 0.55);
      frontLight.color.setHex(pal.warm);
      hemi.color.setHex(pal.cool);
      scene.fog.color.setHex(pal.fog);
      renderer.setClearColor(pal.fog, 1);
      moon.material.color.setHex(pal.star);
      mist.material.color.setHex(pal.mist);
      for (const fn of themeFns) { try { fn(pal); } catch (e) {} }
    }

    /* ---------- layout ---------- */
    let baseCamZ = 10.2, baseCamY = 2.3, baseLookY = 2.5, camOffset = 0, starBaseY = 3.5, baseLookX = 0;
    const OG_MODE = hooks.isOg();
    function layout() {
      const w = window.innerWidth, h = window.innerHeight, aspect = w / h;
      const pr = Math.min(window.devicePixelRatio || 1, aspect < 0.8 ? 1.8 : 1.5);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      camera.aspect = aspect;
      scaleMats.forEach((m) => { m.uniforms.uScale.value = pr; });
      if (OG_MODE) {
        camera.fov = 36; baseCamZ = 11.0; baseCamY = 2.2; baseLookX = 2.25; baseLookY = 2.0;
        camera.position.set(baseLookX, baseCamY, baseCamZ);
        tree.position.set(-2.7, 0, -2.9); tree.scale.setScalar(0.98);
        giftRig.position.set(0.55, 0, 0.95); giftRig.scale.setScalar(1.04);
        starRig.position.set(0.55, 3.55, 0.75); starRig.scale.setScalar(1.05);
      } else if (aspect < 0.8) {
        camera.fov = 42; baseCamZ = 13.2; baseCamY = 2.7; baseLookX = 0; baseLookY = 1.95;
        camera.position.set(0, baseCamY, baseCamZ);
        tree.position.set(-0.85, 0, -2.9); tree.scale.setScalar(0.78);
        giftRig.position.set(0.72, 0, 1.3); giftRig.scale.setScalar(0.9);
        starRig.position.set(0.72, 2.95, 1.05); starRig.scale.setScalar(0.9);
      } else if (aspect < 1.25) {
        camera.fov = 42; baseCamZ = 12.4; baseCamY = 2.5; baseLookX = 0; baseLookY = 1.85;
        camera.position.set(0, baseCamY, baseCamZ);
        tree.position.set(-1.7, 0, -2.9); tree.scale.setScalar(0.9);
        giftRig.position.set(0.7, 0, 1.15); giftRig.scale.setScalar(1.0);
        starRig.position.set(0.7, 3.2, 0.9); starRig.scale.setScalar(1.0);
      } else {
        camera.fov = 36; baseCamZ = 11.5; baseCamY = 2.25; baseLookX = 0; baseLookY = 1.72;
        camera.position.set(0, baseCamY, baseCamZ);
        tree.position.set(-2.45, 0, -2.9); tree.scale.setScalar(0.96);
        giftRig.position.set(1.15, 0, 0.9); giftRig.scale.setScalar(1.0);
        starRig.position.set(1.15, 3.45, 0.7); starRig.scale.setScalar(1.04);
      }
      starBaseY = starRig.position.y;
      camera.updateProjectionMatrix();
      camera.position.z = baseCamZ + camOffset;
      camera.position.x = baseLookX;
      camera.position.y = baseCamY;
      lookTarget.set(baseLookX, baseLookY, 0);
    }

    /* ---------- interaction ---------- */
    const view = { rotY: 0, rotX: 0, targetRotY: 0, targetRotX: 0, auto: 0 };
    const raycaster = new THREE.Raycaster();
    raycaster.params.Points.threshold = 0;
    const pointerNdc = new THREE.Vector2();
    let dragging = false, moved = false, downX = 0, downY = 0, lastX = 0, lastY = 0, downT = 0, hoverT = 0;

    function hitTest(clientX, clientY) {
      const r = cv.getBoundingClientRect();
      pointerNdc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const gh = raycaster.intersectObjects([giftRig, starRig], true);
      for (const h of gh) {
        if (h.object && h.object.isMesh && h.object.visible !== false) return 'gift';
      }
      const th = raycaster.intersectObject(tree, true);
      for (const h of th) {
        if (h.object && h.object.isMesh) return 'tree';
      }
      return '';
    }
    cv.addEventListener('pointerdown', (e) => {
      dragging = true; moved = false;
      downX = lastX = e.clientX; downY = lastY = e.clientY; downT = performance.now();
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cv.addEventListener('pointermove', (e) => {
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 8) moved = true;
        view.targetRotY = clamp(view.targetRotY + dx * 0.0032, -0.55, 0.55);
        view.targetRotX = clamp(view.targetRotX + dy * 0.0016, -0.12, 0.12);
      } else if (e.pointerType === 'mouse' && !IS_OG && performance.now() - hoverT > 90) {
        hoverT = performance.now();
        cv.style.cursor = hitTest(e.clientX, e.clientY) ? 'pointer' : 'grab';
      }
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      if (!moved && performance.now() - downT < 650) {
        const kind = hitTest(e.clientX, e.clientY);
        if (kind === 'gift') hooks.onGiftTap();
        else if (kind === 'tree') { triggerTreeTap(); if (hooks.onTreeTap) hooks.onTreeTap(e.clientX, e.clientY); }
        else if (hooks.onSkyTap) hooks.onSkyTap(e.clientX, e.clientY);
      }
    }
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', () => { dragging = false; });

    /* ---------- animation state ---------- */
    let openStart = -1, opened = false, burst1 = false, burst2 = false, raf = 0;
    let last = performance.now(), t0 = performance.now(), introStart = performance.now();
    const anchorVec = new THREE.Vector3();
    const nameVec = new THREE.Vector3();
    if (OG_MODE) {
      view.rotY = view.targetRotY = -0.10;
      view.rotX = view.targetRotX = 0.0;
    }

    function animate(now) {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = (now - t0) / 1000;

      // camera intro / open push
      let introP = 1;
      if (!OG_MODE && !reduceMotion) introP = clamp((now - introStart) / 2400, 0, 1);
      const introZ = (1 - easeOutCubic(introP)) * (hooks.isOg() ? 0 : 2.0);
      let openP = 0;
      if (openStart >= 0) openP = clamp((now - openStart) / 1200, 0, 1);
      const openE = easeOutCubic(openP);
      camOffset = -0.85 * openE;
      camera.position.z = baseCamZ + camOffset + introZ;
      camera.position.x = baseLookX;
      camera.position.y = baseCamY + 0.1 * openE;
      lookTarget.set(baseLookX, baseLookY + 0.18 * openE, 0);
      camera.lookAt(lookTarget);

      // gentle idle sway + drag inertia
      if (!reduceMotion && !OG_MODE) view.auto += dt * 0.16;
      const sway = (reduceMotion || OG_MODE) ? 0 : Math.sin(view.auto) * 0.055;
      const lerpK = Math.min(1, dt * (dragging ? 12 : 5));
      view.rotY += (view.targetRotY - view.rotY) * lerpK;
      view.rotX += (view.targetRotX - view.rotX) * lerpK;
      world.rotation.y = view.rotY + sway;
      world.rotation.x = view.rotX + 0.012 * Math.sin(t * 0.4);

      // uniforms
      skyGroup.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.uTime && o !== undefined) { o.material.uniforms.uTime.value = t; } });
      if (treeFlash > 0) treeFlash = Math.max(0, treeFlash - dt * 1.35);
      const tflash = clamp(treeFlash, 0, 1);
      if (treeDecor.lightMat) {
        treeDecor.lightMat.uniforms.uTime.value = t;
        treeDecor.lightMat.uniforms.uTapMix.value = clamp(tflash * 1.4, 0, 1);
        treeDecor.lightMat.uniforms.uBoost.value = 1 + 0.45 * openE + tflash * 1.1;
      }
      if (dustMat) dustMat.uniforms.uTime.value = t;

      // topper star
      if (treeDecor.topper) {
        treeDecor.topper.rotation.y = t * 0.5;
        const tp = 1 + 0.08 * Math.sin(t * 2.2) + 0.25 * openE + tflash * 0.6;
        treeDecor.topperGlow.scale.set(1.9 * tp, 1.9 * tp, 1);
        treeDecor.topper.scale.setScalar(1 + 0.12 * openE + tflash * 0.22);
      }

      // floating star above gift
      starRig.position.y = starBaseY + openE * 1.55 + Math.sin(t * 1.25) * 0.09;
      starState.mesh.rotation.y = t * 0.7 + openE * 2.2;
      const sp = 1 + 0.09 * Math.sin(t * 2.4) + 0.5 * openE;
      starState.glow.scale.set(2.0 * sp, 2.0 * sp, 1);
      starState.glow.material.opacity = 0.72 + 0.08 * Math.sin(t * 2.4) + 0.16 * openE;
      starState.light.intensity = 6 + 2 * Math.sin(t * 2.0) + 10 * openE;

      // gift opening animation
      if (openStart >= 0) {
        const lid = giftState.lid;
        if (openP < 0.16) {
          const sh = openP / 0.16;
          giftRig.rotation.z = Math.sin(sh * Math.PI * 3) * 0.022 * (1 - sh);
        } else {
          giftRig.rotation.z = 0;
          const u = easeOutCubic(clamp((openP - 0.16) / 0.84, 0, 1));
          lid.position.y = 1.1 + u * 2.15;
          lid.position.x = u * 1.25;
          lid.rotation.z = -u * 1.15;
          lid.rotation.x = -u * 0.55;
          lid.rotation.y = u * 1.4;
          lid.scale.setScalar(1 - u * 0.12);
          if (u >= 1) lid.visible = false;
        }
        const glowE = clamp(openP / 0.45, 0, 1);
        giftState.innerGlow.material.opacity = 0.8 * glowE;
        giftState.beamMat.uniforms.uOpacity.value = 0.26 * glowE * (1 - 0.4 * clamp((openP - 0.5) / 0.5, 0, 1));
        giftState.giftLight.intensity = 22 * glowE;
        if (!burst1 && openP > 0.14) { burst1 = true; spawnBurst(isCoarse ? 140 : 190); }
        if (!burst2 && openP > 0.42) { burst2 = true; spawnBurst(isCoarse ? 60 : 90); }
      }
      updateBurst(dt);

      // snow
      {
        const N = snowState.n, p = snowState.pos, v = snowState.vel, ph = snowState.phase;
        for (let i = 0; i < N; i++) {
          const i3 = i * 3;
          p[i3 + 1] -= v[i] * dt;
          p[i3] += (Math.sin(t * 0.55 + ph[i]) * 0.32 + 0.16) * dt;
          if (p[i3 + 1] < -2.2) { p[i3 + 1] = 17; p[i3] = (Math.random() - 0.5) * 32; p[i3 + 2] = -16 + Math.random() * 24; }
          if (p[i3] > 16) p[i3] = -16;
        }
        snowState.geo.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);

      // nameplate anchor
      if (!IS_OG) {
        giftState.plateAnchor.getWorldPosition(anchorVec);
        nameVec.copy(anchorVec).project(camera);
        const sx = (nameVec.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-nameVec.y * 0.5 + 0.5) * window.innerHeight;
        hooks.updateAnchor(sx, sy);
      }
    }

    layout();
    applyTheme(state.theme);
    window.addEventListener('resize', () => { layout(); });
    if (window.ResizeObserver) {
      try { new ResizeObserver(() => layout()).observe(document.getElementById('app')); } catch (e) {}
    }
    requestAnimationFrame(animate);

    return {
      open() {
        if (openStart >= 0) return;
        openStart = performance.now();
        opened = true;
      },
      setTheme(name) { applyTheme(name); }
    };
  }

  /* ============================================================
     BOOT
     ============================================================ */
  const xmas = {
    ready: false,
    mode: null,
    open: openCard,
    close: closeCard,
    shareUrl: buildShareUrl,
    copyLink: copyLink,
    audio: AudioBox,
    getState() { return JSON.parse(JSON.stringify(state)); }
  };
  window.__xmas = xmas;

  function hideLoader() {
    loader.classList.add('hide');
  }

  async function boot() {
    renderSound();
    syncUI();
    if (IS_OG) {
      document.body.classList.add('og');
      hideLoader();
    }
    let ctl = null;
    if (webglOK()) {
      try {
        const THREE = await loadThree();
        ctl = await createScene3D(THREE, canvas, hooks);
        xmas.mode = '3d';
      } catch (err) {
        console.warn('[xmas] 3D scene failed, switching to 2D fallback:', err && err.message);
        ctl = null;
      }
    }
    if (!ctl) {
      // fresh canvas so a failed WebGL context cannot block the 2D context
      const fresh = canvas.cloneNode(false);
      canvas.parentNode.replaceChild(fresh, canvas);
      fresh.id = 'scene';
      ctl = createScene2D(fresh, hooks);
      xmas.mode = '2d';
    }
    sceneCtl = ctl;
    if (ctl && ctl.setTheme) ctl.setTheme(state.theme);
    if (xmas.mode === '2d') {
      // let the first 2D frame paint before revealing the page
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    }
    hideLoader();
    xmas.ready = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
