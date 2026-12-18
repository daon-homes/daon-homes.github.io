/* ==========================================================================
   BK TRAVEL · v155 — 🚕 공항 도착 카드
   --------------------------------------------------------------------------
   공항에 내리자마자 쓰는 세 가지를 한 창에 모았다 (해외여행일 때만 나온다).
     1) 입국신고 · QR  — 그 나라 공식 입국신고 링크 + 내가 저장한 입국 QR 사진
     2) 기사님께 보여 줄 호텔 큰 글씨 — 현지어 문구 + 숙소 이름·주소를 화면 가득
     3) 도착 3단계 — 유심 켜기 → QR 보여주기 → 택시·픽업 타기
   · 국내 여행이면 단추 자체가 나오지 않는다 (화면을 복잡하게 만들지 않는다).
   · QR 사진·숙소 이름은 이 폰(localStorage)에만 저장한다 — 인터넷이 없어도 보인다.
   · 서버(Supabase 방) 자료는 읽지도 쓰지도 않는다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "bkAptV1";
  var DB = load();
  var lastSig = "";
  var lastDest = "";
  /* v162 — 시트 위쪽 2탭(도착·기사님 카드 / 입·출국 가이드)과 가이드 상태 */
  var sheetView = "card"; // "card" | "guide"
  var gdir = "in";        // "in" 입국 | "out" 출국
  var gcode = "";         // "" = 내 여행지에 맞춰 자동, 아니면 직접 고른 공항 코드

  /* --------------------------------------------------------------- 도우미 */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || "{}");
      return o && typeof o === "object" ? o : {};
    } catch (e) {
      return {};
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(DB));
      return true;
    } catch (e) {
      toast("사진이 너무 커서 저장하지 못했어요. 더 작은 사진으로 해 주세요");
      return false;
    }
  }
  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("is-on"); }, 2600);
  }

  /* ------------------------------------------------------- 지금 여행 (해외) */
  function appState() {
    try {
      return window.BKTRIP && window.BKTRIP.state ? window.BKTRIP.state() : null;
    } catch (e) {
      return null;
    }
  }
  /* 해외여행일 때만 { dest ... } 를 돌려준다 (국내·여행지 없음 → null)
     모임방을 열어 두었으면 그 방의 여행이 먼저다 (방 자료의 region 을 그대로 믿는다). */
  function overTrip() {
    var roomFirst = false;
    try {
      roomFirst = !!(window.BKROOM && window.BKROOM.isList && !window.BKROOM.isList());
    } catch (e) {}
    if (roomFirst) {
      var rt = null;
      try { rt = window.BKROOM.trip(); } catch (e) {}
      if (!rt || !rt.dest || rt.region !== "overseas") return null;
      return {
        dest: rt.dest, area: "", nights: Number(rt.nights) || 0, date: rt.startDate || "",
        pax: Number(rt.pax) || 0, fromRoom: true, stay: null,
      };
    }
    var s = appState();
    if (s && s.region === "overseas" && s.dest) {
      return {
        dest: s.dest, area: s.area || "", nights: Number(s.nights) || 0, date: s.date || "",
        pax: Number(s.pax) || 0, fromRoom: false, stay: s.stay || null,
      };
    }
    /* 앱을 새로 열면 여행지가 비어 있는 때가 있다 (여행짜기 1단계부터 다시 시작).
       그때도 공항에서 바로 쓸 수 있게, 📋 내 여행에 저장된 해외 여행 중 가장 가까운 것을 쓴다. */
    return savedOverseas();
  }

  function todayYmd() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function savedOverseas() {
    var b = null;
    try { b = window.BKROOM_BRIDGE || null; } catch (e) {}
    if (!b || !b.savedTrips) return null;
    var list = [];
    try { list = b.savedTrips() || []; } catch (e) { return null; }
    var cands = list.filter(function (x) {
      return x && x.region === "overseas" && x.dest;
    });
    if (!cands.length) return null;
    var today = todayYmd();
    var soon = cands.filter(function (x) { return x.date && x.date >= today; });
    soon.sort(function (a, b2) { return a.date < b2.date ? -1 : a.date > b2.date ? 1 : 0; });
    var pick = soon[0] || cands[0];
    return {
      dest: String(pick.dest).slice(0, 20), area: "", nights: Number(pick.nights) || 0,
      date: pick.date || "", pax: Number(pick.pax) || 0, fromRoom: false, stay: null, fromSaved: true,
    };
  }

  /* ------------------------------------------------- 권역·도시 → 나라 코드 */
  var DEST_CC = {
    "도쿄": "jp", "오사카": "jp", "후쿠오카": "jp", "오키나와": "jp", "삿포로": "jp", "나고야": "jp",
    "다낭": "vn", "나트랑": "vn", "푸꾸옥": "vn", "하노이": "vn", "호치민": "vn",
    "방콕": "th", "푸켓": "th", "치앙마이": "th",
    "세부": "ph", "보홀": "ph", "마닐라": "ph", "클락": "ph",
    "싱가포르": "sg", "쿠알라룸푸르": "my", "코타키나발루": "my",
    "발리": "id", "자카르타": "id",
    "타이베이": "tw", "가오슝": "tw", "홍콩": "hk", "마카오": "mo",
    "상하이": "cn", "베이징": "cn", "칭다오": "cn", "장가계": "cn",
    "파리": "eu", "로마": "eu", "바르셀로나": "eu", "프라하": "eu", "부다페스트": "eu",
    "비엔나": "eu", "스위스": "eu", "런던": "gb",
  };
  var AREA_DEFAULT_CC = { japan: "jp", china: "cn", sea: "", europe: "eu" };
  function ccOf(t) {
    var dest = String((t && t.dest) || "").trim();
    if (DEST_CC[dest]) return DEST_CC[dest];
    var s = appState();
    var area = (s && s.area) || (t && t.area) || "";
    if (area && Object.prototype.hasOwnProperty.call(AREA_DEFAULT_CC, area)) return AREA_DEFAULT_CC[area];
    /* 직접 적은 도시 — 이름에 나라 말이 들어 있으면 알아본다 */
    if (/오사카|도쿄|교토|후쿠오카|오키나와|삿포로|나고야|일본/.test(dest)) return "jp";
    if (/방콕|푸켓|치앙|태국/.test(dest)) return "th";
    if (/다낭|하노이|호치민|나트랑|푸꾸옥|베트남/.test(dest)) return "vn";
    if (/세부|보홀|마닐라|클락|필리핀/.test(dest)) return "ph";
    if (/발리|자카르타|인도네시아/.test(dest)) return "id";
    if (/싱가포르/.test(dest)) return "sg";
    if (/쿠알라|코타키나발루|말레이/.test(dest)) return "my";
    if (/타이베이|가오슝|대만/.test(dest)) return "tw";
    if (/홍콩|마카오/.test(dest)) return "hk";
    if (/상하이|베이징|칭다오|장가계|중국/.test(dest)) return "cn";
    if (/런던|영국/.test(dest)) return "gb";
    if (/파리|로마|바르셀로나|프라하|부다페스트|비엔나|스위스|유럽/.test(dest)) return "eu";
    return area ? (AREA_DEFAULT_CC[area] || "") : "";
  }

  /* ------------------------------------------- 나라별 입국신고 · 공식 링크
     확인일 2026-12-18 (공식 사이트만 넣었다 · 바뀌면 [확인 필요]로 남긴다) */
  var DOC = {
    jp: {
      nm: "Visit Japan Web (입국·세관 QR)", em: "🇯🇵",
      url: "https://vjw-lp.digital.go.jp/ko/",
      note: "출발 2주 전부터 등록할 수 있어요. 등록을 마치면 나오는 QR을 사진으로 저장해 두면 공항에서 바로 보여 줄 수 있어요.",
    },
    ph: {
      nm: "필리핀 eTravel", em: "🇵🇭",
      url: "https://etravel.gov.ph/",
      note: "출발 72시간(3일) 안에 등록해요. 무료예요. QR을 꼭 사진으로 저장해 두세요.",
    },
    th: {
      nm: "태국 TDAC (입국카드)", em: "🇹🇭",
      url: "https://tdac.immigration.go.th/",
      note: "출발 3일 전부터 등록해요. 무료이고, 가족은 한 번에 10명까지 넣을 수 있어요.",
    },
    sg: {
      nm: "싱가포르 SG Arrival Card", em: "🇸🇬",
      url: "https://eservices.ica.gov.sg/sgarrivalcard/",
      note: "출발 3일 전부터 무료로 등록해요. QR을 사진으로 저장해 두세요.",
    },
    my: {
      nm: "말레이시아 MDAC (입국카드)", em: "🇲🇾",
      url: "https://imigresen-online.imi.gov.my/mdac/main",
      note: "도착 3일 전부터 무료로 등록해요. QR을 사진으로 저장해 두세요.",
    },
    id: {
      nm: "인도네시아 세관신고 (e-CD)", em: "🇮🇩",
      url: "https://ecd.beacukai.go.id/",
      note: "비행기에서 받는 세관신고서 대신 인터넷으로 미리 내요. 입국심사에서는 여권만 보여 주면 돼요.",
    },
    vn: {
      nm: "베트남 사전입국신고 (PAI)", em: "🇻🇳",
      url: "https://prearrival.immigration.gov.vn/",
      note: "출발 72시간 안에 무료로 등록해요. 나오는 QR을 사진으로 저장해 두면 입국심사 때 여권과 함께 보여 줄 수 있어요.",
    },
    tw: {
      nm: "대만 온라인 입국신고 (TWAC)", em: "🇹🇼",
      url: "https://twac.immigration.gov.tw/",
      note: "도착 7일 전부터 무료로 등록해요. 종이 입국신고서는 없어졌어요. 확인 메일을 휴대폰에 저장해 두세요.",
    },
    hk: {
      nm: "", em: "🇭🇰", url: "",
      note: "홍콩·마카오는 입국신고 QR이 없어요 — 여권만 보여 주면 돼요.",
    },
    cn: {
      nm: "중국 세관신고 (해관)", em: "🇨🇳",
      url: "https://npc.chinaport.gov.cn/npcdeclhome/home/pages/index/index.html",
      note: "살 것·현금 2만 위안(약 400만원)이 넘지 않으면 신고 없이 그냥 나오면 돼요. 입국 절차는 공항 안내를 따라 주세요.",
    },
    eu: {
      nm: "유럽 입국 안내 (ETIAS)", em: "🇪🇺",
      url: "https://travel-europe.europa.eu/en/etias",
      note: "유럽은 입국신고 QR이 없어요 — 여권만 보여 주면 돼요. ETIAS(전자허가)는 아직 시행 전이고 2027년 예정이에요. 출발 전에 공식 사이트에서 한 번만 확인하세요.",
    },
    gb: {
      nm: "영국 ETA (전자여행허가)", em: "🇬🇧",
      url: "https://www.gov.uk/guidance/apply-for-an-electronic-travel-authorisation-eta",
      note: "영국은 입국신고 QR이 없어요. ETA를 미리 받아 두면 돼요(‘UK ETA’ 앱). 여권만 보여 주고 들어가요.",
    },
  };

  /* --------------------------------------------- 현지어 문구 (택시 기사님께) */
  var PHRASE = {
    jp: { lang: "ja-JP", t: "このホテルまでお願いします", ko: "이 호텔까지 가 주세요" },
    cn: { lang: "zh-CN", t: "请带我去这家酒店", ko: "이 호텔로 가 주세요" },
    tw: { lang: "zh-TW", t: "請帶我到這家飯店", ko: "이 호텔로 가 주세요" },
    hk: { lang: "zh-HK", t: "請帶我去這間酒店", ko: "이 호텔로 가 주세요" },
    th: { lang: "th-TH", t: "กรุณาพาไปที่โรงแรมนี้ด้วย", ko: "이 호텔로 가 주세요" },
    vn: { lang: "vi-VN", t: "Vui lòng đưa tôi đến khách sạn này", ko: "이 호텔로 가 주세요" },
    id: { lang: "id-ID", t: "Tolong antar saya ke hotel ini", ko: "이 호텔로 가 주세요" },
    ph: { lang: "fil-PH", t: "Pakihatid po ako sa hotel na ito", ko: "이 호텔로 가 주세요" },
    my: { lang: "ms-MY", t: "Tolong hantar saya ke hotel ini", ko: "이 호텔로 가 주세요" },
    sg: { lang: "en-SG", t: "Please take me to this hotel", ko: "이 호텔로 가 주세요" },
    gb: { lang: "en-GB", t: "Please take me to this hotel", ko: "이 호텔로 가 주세요" },
    fr: { lang: "fr-FR", t: "Veuillez m'emmener à cet hôtel, s'il vous plaît", ko: "이 호텔로 가 주세요" },
    it: { lang: "it-IT", t: "Per favore, mi porti a questo hotel", ko: "이 호텔로 가 주세요" },
    es: { lang: "es-ES", t: "Por favor, lléveme a este hotel", ko: "이 호텔로 가 주세요" },
    cs: { lang: "cs-CZ", t: "Prosím, vezměte mě do tohoto hotelu", ko: "이 호텔로 가 주세요" },
    hu: { lang: "hu-HU", t: "Kérem, vigyen el ehhez a hotelhez", ko: "이 호텔로 가 주세요" },
    de: { lang: "de-DE", t: "Bitte bringen Sie mich zu diesem Hotel", ko: "이 호텔로 가 주세요" },
    en: { lang: "en-US", t: "Please take me to this hotel", ko: "이 호텔로 가 주세요" },
  };
  /* 유럽은 도시마다 그 나라 말로 (없으면 영어) */
  var EU_PHRASE = { "파리": "fr", "로마": "it", "바르셀로나": "es", "프라하": "cs", "부다페스트": "hu", "비엔나": "de", "스위스": "de" };
  function phraseKeyOf(t) {
    var cc = ccOf(t);
    var dest = String((t && t.dest) || "");
    var k = cc === "eu" ? (EU_PHRASE[dest] || "en") : cc;
    if (k === "sg" || k === "gb") return "en";
    return PHRASE[k] ? k : "en";
  }
  function phraseOf(t) {
    var cc = ccOf(t);
    var dest = String((t && t.dest) || "");
    if (cc === "eu") return PHRASE[EU_PHRASE[dest] || "en"];
    return PHRASE[cc] || PHRASE.en;
  }

  /* --------------------------------------------------------- 이 여행 저장칸 */
  function destKey(t) { return String((t && t.dest) || "").trim(); }
  function recOf(t) {
    var k = destKey(t);
    if (!k) return { hotel: "", addr: "", qr: "", qrAt: 0 };
    if (!DB[k] || typeof DB[k] !== "object") DB[k] = { hotel: "", addr: "", qr: "", qrAt: 0 };
    return DB[k];
  }

  /* ======================================================================
     내 여행 맨 위의 여는 단추
     ====================================================================== */
  function hostEl() { return $("#aptHost"); }
  function renderHost() {
    var host = hostEl();
    if (!host) return;
    var t = overTrip();
    if (!t) {
      if (!host.hidden) { host.hidden = true; host.innerHTML = ""; }
      lastSig = "";
      return;
    }
    var sig = [t.dest, t.nights, t.date, recOf(t).qr ? 1 : 0].join("|");
    host.hidden = false;
    if (sig === lastSig && host.firstChild) return;
    lastSig = sig;
    var r = recOf(t);
    var sub = t.dest + " · 입국 QR · 기사님 큰 글씨 · 입·출국 가이드";
    host.innerHTML =
      '<button class="apt-launch" type="button" data-apt="open" aria-label="공항 입출국·도착 카드 열기">' +
      '<span class="apt-launch-ic" aria-hidden="true">✈️</span>' +
      '<span class="apt-launch-tx"><b>공항 입출국 · 도착 카드</b><small>' + esc(sub) + "</small></span>" +
      '<span class="apt-launch-ar" aria-hidden="true">›</span></button>';
  }

  /* ======================================================================
     창 그리기
     ====================================================================== */
  function tripLine(t) {
    var parts = [];
    var cc = ccOf(t);
    var d = DOC[cc];
    if (d && d.em) parts.push(d.em);
    parts.push(t.dest);
    if (t.nights) parts.push(t.nights + "박 " + (t.nights + 1) + "일");
    if (t.date) parts.push(t.date);
    return '<div class="apt-trip">' + esc(parts.join(" · ")) + "</div>";
  }

  function qrHTML(t, r) {
    if (r.qr) {
      return (
        '<div class="apt-qr">' +
        '<div class="apt-qr-box"><img class="apt-qr-img" src="' + esc(r.qr) + '" alt="입국신고 QR 사진" /></div>' +
        '<div class="apt-qr-btns">' +
        '<button class="apt-mini" type="button" data-apt="qrpick">사진 바꾸기</button>' +
        '<button class="apt-mini warn" type="button" data-apt="qrdel">지우기</button>' +
        "</div>" +
        (r.qrAt ? '<p class="apt-qr-at">' + esc(stamp(r.qrAt)) + "에 저장했어요 · 이 폰에만 저장됩니다</p>" : '<p class="apt-qr-at">이 폰에만 저장돼요</p>') +
        "</div>"
      );
    }
    return (
      '<div class="apt-qr">' +
      '<button class="apt-qr-add" type="button" data-apt="qrpick"><span aria-hidden="true">📷</span> 입국 QR 사진 넣기</button>' +
      '<p class="apt-note">입국신고를 마치면 나오는 <b>QR 화면을 갈무리(스크린샷)</b>해서 넣어 두세요. 인터넷이 없어도 여기서 바로 보여 줄 수 있어요.</p>' +
      "</div>"
    );
  }
  function stamp(ms) {
    try {
      var d = new Date(Number(ms));
      var p = function (n) { return (n < 10 ? "0" : "") + n; };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    } catch (e) {
      return "";
    }
  }

  function bodyHTML(t) {
    var r = recOf(t);
    var cc = ccOf(t);
    var d = DOC[cc];
    var stayNm = r.hotel || (t.stay && t.stay.nm) || "";
    var ph = phraseOf(t);

    var entry;
    if (!cc) {
      entry =
        '<p class="apt-none">이 나라의 입국신고 방식은 <b>확인 필요</b>예요. 외교부 해외안전여행에서 출발 전에 확인해 주세요.</p>' +
        '<a class="apt-official" style="margin-top:9px" href="https://www.0404.go.kr" target="_blank" rel="noopener noreferrer">' +
        '<span class="apt-official-tx"><b>외교부 해외안전여행</b><small>입국 요건·비자 확인</small></span><span class="apt-official-go">↗</span></a>';
    } else if (d && d.url) {
      entry =
        '<a class="apt-official" href="' + esc(d.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="apt-official-tx"><b>' + esc(d.nm) + "</b><small>공식 사이트에서 등록해요</small></span>" +
        '<span class="apt-official-go" aria-hidden="true">↗</span></a>' +
        '<p class="apt-note">' + esc(d.note) + "</p>";
    } else {
      entry = '<p class="apt-none">' + esc((d && d.note) || "입국신고 QR이 없는 나라예요 — 여권만 보여 주면 돼요.") + "</p>";
    }

    return (
      tripLine(t) +
      '<section class="apt-sec">' +
      '<h3><span aria-hidden="true">1️⃣</span> 입국신고 · QR</h3>' +
      '<p class="apt-lead">공항에 내려 심사대에 서기 전에 QR을 화면에 띄워 두면 빨라요.</p>' +
      entry +
      qrHTML(t, r) +
      "</section>" +

      '<section class="apt-sec">' +
      '<h3><span aria-hidden="true">2️⃣</span> 기사님께 보여 줄 호텔 큰 글씨</h3>' +
      '<p class="apt-lead">숙소 이름과 주소를 적고 <b>큰 글씨로 보여주기</b>를 누르면 화면 가득 커져요.</p>' +
      '<label class="apt-field"><span>숙소 이름</span>' +
      '<input id="aptHotel" type="text" maxlength="60" autocomplete="off" placeholder="숙소 이름을 그대로 적어 주세요" value="' + esc(stayNm) + '" /></label>' +
      '<label class="apt-field"><span>주소 (현지어로 적으면 더 좋아요)</span>' +
      '<input id="aptAddr" type="text" maxlength="90" autocomplete="off" placeholder="예약 확인서에 있는 숙소 주소" value="' + esc(r.addr || "") + '" /></label>' +
      '<button class="apt-show" type="button" data-apt="big"><span aria-hidden="true">🚕</span> 큰 글씨로 보여주기</button>' +
      '<p class="apt-phrase">기사님께 보여 줄 말: <b>' + esc(ph.t) + "</b> (" + esc(ph.ko) + ")</p>" +
      "</section>" +

      '<section class="apt-sec">' +
      '<h3><span aria-hidden="true">3️⃣</span> 도착하면 이 순서로</h3>' +
      '<ol class="apt-steps">' +
      "<li><i>1</i><b>유심·eSIM 켜기</b><span>비행기 모드를 끄고 데이터를 켜요. 안 되면 공항 와이파이를 잡아요</span></li>" +
      "<li><i>2</i><b>입국 QR 보여주기</b><span>위 QR을 화면에 띄워요. 사진을 저장해 두면 인터넷 없어도 보여요</span></li>" +
      "<li><i>3</i><b>택시·픽업 타기</b><span>기사님께 호텔 큰 글씨를 보여 주고, 요금은 타기 전에 확인해요</span></li>" +
      "</ol>" +
      '<p class="apt-fine">입국 요건·신고 방식은 나라마다, 때마다 바뀌어요. 출발 전에 공식 사이트에서 한 번 더 확인해 주세요.</p>' +
      "</section>" +
      '<input type="file" accept="image/*" id="aptQrFile" hidden />'
    );
  }

  function renderSheet() {
    var t = overTrip();
    var box = $("#aptBody");
    if (!t || !box) return;
    lastDest = destKey(t);
    if (sheetView === "guide" && window.BKAIRG) {
      box.innerHTML = sheetTabsHTML() + window.BKAIRG.render(t, { code: gcode, dir: gdir });
      centerGuideChip();
      return;
    }
    sheetView = "card";
    box.innerHTML = sheetTabsHTML() + bodyHTML(t);
    bindInputs(t);
  }

  /* v162 — 시트 위쪽의 심플한 2탭 */
  function sheetTabsHTML() {
    var c = sheetView === "card";
    return (
      '<div class="apt-tabs" role="tablist" aria-label="공항 카드 종류">' +
      '<button class="apt-tab' + (c ? " is-on" : "") + '" type="button" role="tab" aria-selected="' + (c ? "true" : "false") + '" data-apt="view" data-v="card">🚕 도착·기사님 카드</button>' +
      '<button class="apt-tab' + (!c ? " is-on" : "") + '" type="button" role="tab" aria-selected="' + (!c ? "true" : "false") + '" data-apt="view" data-v="guide">✈️ 입·출국 가이드</button>' +
      "</div>"
    );
  }
  /* 고른 공항 칩이 가로 스크롤 가운데쯤에 오게 */
  function centerGuideChip() {
    try {
      var wrap = $("#aptgChips");
      var on = wrap && wrap.querySelector(".aptg-chip.is-on");
      if (!wrap || !on) return;
      wrap.scrollLeft = Math.max(0, on.offsetLeft - wrap.clientWidth / 2 + on.offsetWidth / 2);
    } catch (e) {}
  }
  /* 가이드 위쪽(칩·공항 정보·입출국 토글)이 보이도록 스크롤 */
  function scrollGuideTop() {
    try {
      var c = $("#aptSheet .rm-modal-card");
      var anchor = $("#aptgTop");
      if (!c || !anchor) return;
      var bar = $("#aptSheet .apt-tabs");
      var off = bar ? bar.getBoundingClientRect().height + 6 : 6;
      var r = anchor.getBoundingClientRect();
      var cr = c.getBoundingClientRect();
      c.scrollTop = Math.max(0, c.scrollTop + (r.top - cr.top) - off);
    } catch (e) {}
  }

  /* 창 안의 입력칸에 지금 적혀 있는 값을 저장칸에 옮긴다 (화면을 다시 그리기 전에) */
  function grabInputs(t) {
    var rec = recOf(t);
    var hotel = $("#aptHotel");
    var addr = $("#aptAddr");
    if (hotel) rec.hotel = hotel.value.trim();
    if (addr) rec.addr = addr.value.trim();
    save();
    return rec;
  }

  function bindInputs(t) {
    var hotel = $("#aptHotel");
    var addr = $("#aptAddr");
    var r = recOf(t);
    function keep() {
      var rec = recOf(t);
      rec.hotel = hotel ? hotel.value.trim() : rec.hotel;
      rec.addr = addr ? addr.value.trim() : rec.addr;
      save();
    }
    if (hotel) hotel.addEventListener("change", keep);
    if (addr) addr.addEventListener("change", keep);
    var file = $("#aptQrFile");
    if (file) {
      file.addEventListener("change", function () {
        var f = file.files && file.files[0];
        if (!f) return;
        if (!/^image\//.test(f.type || "")) { toast("사진 파일을 골라 주세요"); return; }
        grabInputs(t);
        toast("QR 사진을 넣는 중이에요…");
        shrink(f, function (data) {
          if (!data) { toast("사진을 읽지 못했어요. 다른 사진으로 해 보세요"); return; }
          var rec = recOf(t);
          rec.qr = data;
          rec.qrAt = Date.now();
          if (save()) {
            toast("입국 QR을 저장했어요 ✅");
            renderSheet();
            lastSig = "";
            renderHost();
          }
        });
      });
    }
  }

  /* 사진 줄이기 — QR이 뭉개지지 않게 가로 1400px까지만, PNG 우선(너무 크면 JPEG) */
  function shrink(file, cb) {
    var url;
    try { url = URL.createObjectURL(file); } catch (e) { cb(""); return; }
    var img = new Image();
    img.onload = function () {
      try {
        var max = 1400;
        var k = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round((img.width || 1) * k));
        c.height = Math.max(1, Math.round((img.height || 1) * k));
        var x = c.getContext("2d");
        x.fillStyle = "#ffffff";
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        var png = "";
        try { png = c.toDataURL("image/png"); } catch (e1) { png = ""; }
        var out = png && png.length < 1200000 ? png : c.toDataURL("image/jpeg", 0.92);
        cb(out || "");
      } catch (e2) {
        cb("");
      } finally {
        try { URL.revokeObjectURL(url); } catch (e3) {}
      }
    };
    img.onerror = function () {
      try { URL.revokeObjectURL(url); } catch (e) {}
      cb("");
    };
    img.src = url;
  }

  /* ======================================================================
     큰 글씨 화면 (기사님께 보여 주는 화면)
     ====================================================================== */
  function openBig() {
    var t = overTrip();
    if (!t) return;
    var r = recOf(t);
    var hotel = $("#aptHotel");
    var addr = $("#aptAddr");
    if (hotel) r.hotel = hotel.value.trim();
    if (addr) r.addr = addr.value.trim();
    save();
    if (!r.hotel) {
      toast("숙소 이름을 먼저 적어 주세요");
      if (hotel) { try { hotel.focus(); } catch (e) {} }
      return;
    }
    var ph = phraseOf(t);
    var card = $("#aptBigCard");
    if (!card) return;
    card.innerHTML =
      '<p class="apt-big-phrase">' + esc(ph.t) + "</p>" +
      '<span class="apt-big-rule" aria-hidden="true"></span>' +
      '<p class="apt-big-name">' + esc(r.hotel) + "</p>" +
      (r.addr ? '<p class="apt-big-addr">' + esc(r.addr) + "</p>" : "") +
      '<p class="apt-big-ko">' + esc(ph.ko) + "</p>" +
      '<div class="apt-big-acts">' +
      '<button type="button" class="primary" data-apt="speak">🔊 읽어 주기</button>' +
      '<button type="button" data-apt="bigclose">닫기 ✕</button>' +
      "</div>";
    var big = $("#aptBig");
    if (big) big.hidden = false;
    try { document.body.style.overflow = "hidden"; } catch (e) {}
  }
  function closeBig() {
    var big = $("#aptBig");
    if (big) big.hidden = true;
    try {
      // 뒤에 창(공항 도착 카드)이 떠 있으면 그대로 스크롤을 잠가 둔다
      document.body.style.overflow = $("#aptSheet") && !$("#aptSheet").hidden ? "hidden" : "";
    } catch (e) {}
  }
  var curAudio = null;
  function speakFallback(ph) {
    try {
      if (!window.speechSynthesis) { toast("이 폰에서는 소리로 읽어 주지 못해요 — 글자만 보여 주세요"); return; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(ph.t);
      u.lang = ph.lang;
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    } catch (e) {
      toast("소리로 읽어 주지 못했어요 — 글자만 보여 주세요");
    }
  }
  function speak() {
    var t = overTrip();
    if (!t) return;
    var ph = phraseOf(t);
    var key = phraseKeyOf(t);
    try {
      if (curAudio) { try { curAudio.pause(); curAudio.currentTime = 0; } catch (e) {} curAudio = null; }
      var a = new Audio("./audio/apt_" + key + ".mp3?v=156");
      curAudio = a;
      var p = a.play();
      if (p && typeof p.catch === "function") {
        p.catch(function () { speakFallback(ph); });
      }
    } catch (e) {
      speakFallback(ph);
    }
  }

  /* ======================================================================
     열기 / 닫기
     ====================================================================== */
  function openSheet() {
    var t = overTrip();
    if (!t) {
      toast("해외여행일 때 쓸 수 있어요 ✈️");
      return;
    }
    var box = $("#aptSheet");
    if (!box) return;
    sheetView = "card";
    gdir = "in";
    gcode = "";
    renderSheet();
    box.hidden = false;
    try { document.body.style.overflow = "hidden"; } catch (e) {}
    try {
      var c = box.querySelector(".rm-modal-card");
      if (c) c.scrollTop = 0;
    } catch (e) {}
  }
  function closeSheet() {
    var box = $("#aptSheet");
    if (box) box.hidden = true;
    if ($("#aptBig") && !$("#aptBig").hidden) closeBig();
    try { document.body.style.overflow = ""; } catch (e) {}
  }

  /* ======================================================================
     단추 처리 (앱의 [data-act]와 겹치지 않게 [data-apt]만 본다)
     ====================================================================== */
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-apt]") : null;
    if (!el) return;
    var act = el.getAttribute("data-apt");
    if (act === "open") {
      e.preventDefault();
      openSheet();
      return;
    }
    if (act === "close") {
      e.preventDefault();
      closeSheet();
      return;
    }
    if (act === "big") {
      e.preventDefault();
      openBig();
      return;
    }
    if (act === "bigclose") {
      e.preventDefault();
      closeBig();
      return;
    }
    if (act === "speak") {
      e.preventDefault();
      speak();
      return;
    }
    if (act === "qrpick") {
      e.preventDefault();
      var f = $("#aptQrFile");
      if (f) f.click();
      return;
    }
    if (act === "qrdel") {
      e.preventDefault();
      var t = overTrip();
      if (!t) return;
      grabInputs(t);
      var r = recOf(t);
      r.qr = "";
      r.qrAt = 0;
      if (save()) {
        toast("QR 사진을 지웠어요");
        renderSheet();
        lastSig = "";
        renderHost();
      }
      return;
    }
    /* v162 — 위쪽 2탭 전환 */
    if (act === "view") {
      e.preventDefault();
      var v = el.getAttribute("data-v");
      if (v !== "card" && v !== "guide") return;
      if (sheetView === "card" && v === "guide") {
        var tv = overTrip();
        if (tv) grabInputs(tv);
      }
      sheetView = v;
      renderSheet();
      try {
        var card = $("#aptSheet .rm-modal-card");
        if (card) card.scrollTop = 0;
      } catch (e1) {}
      return;
    }
    /* v162 — 🛬 입국 / 🛫 출국 순서 */
    if (act === "go") {
      e.preventDefault();
      var gv = el.getAttribute("data-v");
      if (gv !== "in" && gv !== "out") return;
      gdir = gv;
      renderSheet();
      scrollGuideTop();
      return;
    }
    /* v162 — 다른 공항 칩 고르기 */
    if (act === "gc") {
      e.preventDefault();
      var gc = el.getAttribute("data-v");
      if (!gc || gc === gcode) return;
      gcode = gc;
      renderSheet();
      scrollGuideTop();
      return;
    }
  });

  /* Esc 로도 닫힌다 (폰 뒤로가기는 앱의 창 규칙이 그대로 처리해요) */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var big = $("#aptBig");
    if (big && !big.hidden) { closeBig(); return; }
    var box = $("#aptSheet");
    if (box && !box.hidden) closeSheet();
  });

  /* ======================================================================
     화면이 바뀔 때마다 단추를 다시 맞춘다
     ====================================================================== */
  function tick() {
    try {
      var panel = document.querySelector('.panel[data-panel="room"]');
      if (!panel || !panel.classList.contains("is-on")) return;
      renderHost();
      // 창이 떠 있는데 여행지가 바뀌었으면 창 안도 다시 그린다
      var box = $("#aptSheet");
      if (box && !box.hidden) {
        var t = overTrip();
        if (!t) { closeSheet(); return; }
        if (destKey(t) !== lastDest) { gcode = ""; renderSheet(); }
      }
    } catch (e) {}
  }

  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-act='tab']") : null;
    if (el) setTimeout(tick, 80);
  }, true);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) setTimeout(tick, 200);
  });

  function boot() {
    renderHost();
    tick();
    setInterval(tick, 2500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.BKAPT = {
    open: openSheet,
    close: closeSheet,
    isOverseas: function () { return !!overTrip(); },
    /* v162 — 입·출국 가이드가 지금 여행지의 나라를 알아볼 때 쓴다 */
    cc: ccOf,
  };
})();
