/* ==========================================================================
   BK TRAVEL · v157 — 🧳 패키지여행 취향 추천
   --------------------------------------------------------------------------
   · 여행지 고르기 화면의 [🧳 패키지여행 추천] 단추로 열리는 창 하나만 더한다.
   · 권역 · 동행 · 스타일 · 예산 — 칩 4가지만 누르면 점수순 Top 4를 바로
     골라 준다. 초등학생도 혼자 누를 수 있게 글자와 단추를 최대한 줄였다.
   · 가격은 "약 OO만 원대~ · 출발일별 상이"로만 적는다 (확정가가 아니다).
   · 예약 단추는 실제로 확인한 여행사 검색·카테고리 주소로 새 창을 연다.
       - 하나투어 해외 : https://www.hanatour.com/all-search?keyword=...&tab=package (확인)
       - 하나투어 국내 : https://www.hanatour.com/v2/package/domestic (확인)
       - 마이리얼트립   : https://www.myrealtrip.com/search?q=... (확인)
       - 모두투어       : https://www.modetour.com/package/overseas (확인)
       - 노랑풍선       : https://www.ybtour.co.kr/submain/pkg/AA00000 (확인)
       - 참좋은여행     : https://www.verygoodtour.com/Home/PackageMain (확인)
   · Supabase 방(bk_rooms)·여행짜기 6단계·모임방·공식 관광지도는 건드리지 않는다.
     창은 앱이 쓰는 .rm-modal 규칙을 그대로 써서 폰 뒤로가기로 닫힌다.
   ========================================================================== */
(function () {
  "use strict";

  var AREA_NM = { all: "전체·추천", domestic: "국내", japan: "일본", sea: "동남아", china: "중국", europe: "유럽" };
  var AREA_EM = { domestic: "🇰🇷", japan: "🇯🇵", sea: "🌴", china: "🇨🇳", europe: "🇪🇺" };
  var WHO_NM = { family: "가족·아이", couple: "부부·커플", friends: "친구·모임", parents: "부모님 효도" };
  var STYLE_NM = { value: "가성비 알뜰", noshop: "노쇼핑·노옵션 편하게", resort: "휴양·리조트", tour: "관광·맛집 꽉 채워" };
  var BUDGET_NM = { 0: "상관없음", 30: "30만 원 이하", 50: "50만 원 이하", 100: "100만 원 이하" };

  /* 칩 4묶음 — 순서: 권역 → 동행 → 스타일 → 예산 */
  var GROUPS = [
    {
      key: "area", label: "어디로 갈까요?", em: "🌏",
      opts: [
        { v: "all", nm: "전체·추천" },
        { v: "domestic", nm: "🇰🇷 국내" },
        { v: "japan", nm: "🇯🇵 일본" },
        { v: "sea", nm: "🌴 동남아" },
        { v: "china", nm: "🇨🇳 중국" },
        { v: "europe", nm: "🇪🇺 유럽" },
      ],
    },
    {
      key: "who", label: "누구와 가나요?", em: "👨‍👩‍👧",
      opts: [
        { v: "family", nm: "가족·아이" },
        { v: "couple", nm: "부부·커플" },
        { v: "friends", nm: "친구·모임" },
        { v: "parents", nm: "부모님 효도" },
      ],
    },
    {
      key: "style", label: "어떤 스타일이 좋아요?", em: "🎒",
      opts: [
        { v: "value", nm: "가성비 알뜰" },
        { v: "noshop", nm: "노쇼핑·노옵션 편하게" },
        { v: "resort", nm: "휴양·리조트" },
        { v: "tour", nm: "관광·맛집 꽉 채워" },
      ],
    },
    {
      key: "budget", label: "1인 예산은?", em: "💰",
      opts: [
        { v: 0, nm: "상관없음" },
        { v: 30, nm: "30만 원 이하" },
        { v: 50, nm: "50만 원 이하" },
        { v: 100, nm: "100만 원 이하" },
      ],
    },
  ];

  /* 패키지 후보 — from: 1인 참고 시작 가격(만 원), dest: 앱의 여행지 이름 */
  var PACKAGES = [
    /* ------------------------------- 🇰🇷 국내 ------------------------------- */
    {
      id: "jeju", area: "domestic", dest: "제주도", title: "제주도 2박 3일", from: 25,
      who: ["family", "couple", "friends"], styles: ["value", "resort", "noshop"],
      checks: ["✈️ 왕복 항공", "🚗 렌터카 옵션", "🏨 4성 호텔", "🕒 자유시간"],
      why: "왕복 항공+4성 호텔에 렌터카 옵션까지 — 섬 전체를 자유롭게 돌아요.",
      q: "제주도 패키지",
    },
    {
      id: "busan", area: "domestic", dest: "부산", title: "부산·경주 2박 3일", from: 20,
      who: ["family", "parents", "friends"], styles: ["value", "tour"],
      checks: ["🚄 KTX", "🏨 호텔+조식", "🚌 전용버스", "🍜 향토 맛집"],
      why: "KTX로 편하게, 해운대·불국사·황리단길 핵심만 알차게 담았어요.",
      q: "부산 경주 패키지",
    },
    {
      id: "gangneung", area: "domestic", dest: "강릉", title: "강릉·속초 2박 3일", from: 20,
      who: ["couple", "friends", "parents"], styles: ["resort", "value", "noshop"],
      checks: ["🚗 차량 이동", "🌊 오션뷰 호텔", "☕ 안목 커피거리", "🕒 자유시간"],
      why: "오션뷰 호텔에서 쉬다가 안목 커피거리와 설악산을 가볍게 다녀와요.",
      q: "강릉 속초 패키지",
    },
    {
      id: "yeosu", area: "domestic", dest: "여수", title: "여수·순천 1박 2일", from: 15,
      who: ["couple", "parents", "family"], styles: ["tour", "value"],
      checks: ["🚄 KTX", "🌙 여수 밤바다", "🏞️ 순천만", "🦀 게장 특식"],
      why: "1박 2일 짧고 알찬 코스 — 여수 밤바다와 순천만을 한 번에 봐요.",
      q: "여수 순천 패키지",
    },

    /* ------------------------------- 🇯🇵 일본 ------------------------------- */
    {
      id: "okinawa", area: "japan", dest: "오키나와", title: "오키나와 3박 4일", from: 65,
      who: ["family", "couple", "parents"], styles: ["resort", "value", "noshop"],
      checks: ["✈️ 직항", "🏊 리조트 수영장", "🚗 렌터카 옵션", "🕒 1일 자유"],
      why: "수영장·바다가 있는 리조트형 호텔 — 아이와 물놀이하기 딱 좋아요.",
      q: "오키나와 패키지",
    },
    {
      id: "fukuoka", area: "japan", dest: "후쿠오카", title: "후쿠오카 3박 4일", from: 55,
      who: ["couple", "friends", "parents"], styles: ["value", "tour"],
      checks: ["✈️ 직항 1시간 20분", "🏨 시내 호텔", "🍜 라멘·야타이", "🕒 1일 자유"],
      why: "1시간 20분 직항에 시내 호텔 — 부담 없는 첫 일본 여행이에요.",
      q: "후쿠오카 패키지",
    },
    {
      id: "osaka", area: "japan", dest: "오사카", title: "오사카·교토·고베 3박 4일", from: 55,
      who: ["family", "friends", "couple"], styles: ["tour", "value"],
      checks: ["✈️ 직항", "🏨 시내 연박", "🦌 교토·나라 관광", "🎡 유니버셜 옵션"],
      why: "오사카·교토·고베·나라 명소를 알차게 돌고 하루는 자유롭게 즐겨요.",
      q: "오사카 패키지",
    },
    {
      id: "sapporo", area: "japan", dest: "삿포로", title: "삿포로·오타루 3박 4일", from: 80,
      who: ["couple", "family", "parents"], styles: ["resort", "tour", "noshop"],
      checks: ["✈️ 직항", "♨️ 온천호텔 1박", "🦀 대게 뷔페", "🕒 1일 자유"],
      why: "온천호텔 1박에 대게 뷔페 — 겨울 설경까지 곁들인 힐링 여행이에요.",
      q: "삿포로 패키지",
    },

    /* ------------------------------- 🌴 동남아 ------------------------------- */
    {
      id: "danang", area: "sea", dest: "다낭", title: "다낭·호이안 3박 5일", from: 40,
      who: ["family", "couple", "friends", "parents"], styles: ["value", "tour", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑 선택", "🏨 5성 호텔", "💆 마사지 포함"],
      why: "5성 호텔+바나힐·호이안 핵심만 — 가격 대비 알찬 대표 휴양지예요.",
      q: "다낭 패키지",
    },
    {
      id: "nhatrang", area: "sea", dest: "나트랑", title: "나트랑 3박 5일", from: 50,
      who: ["couple", "family", "parents"], styles: ["resort", "value"],
      checks: ["✈️ 직항", "🏖️ 리조트형 호텔", "🕒 1일 자유", "💆 마사지 포함"],
      why: "리조트형 호텔에서 푸른 바다를 보고 하루는 완전 자유롭게 쉬어요.",
      q: "나트랑 패키지",
    },
    {
      id: "phuquoc", area: "sea", dest: "푸꾸옥", title: "푸꾸옥 3박 5일", from: 60,
      who: ["couple", "family"], styles: ["resort", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑", "🦒 빈펄 사파리", "🕒 1일 자유"],
      why: "쇼핑 없는 편안한 일정 — 빈펄 사파리와 에메랄드 바다를 즐겨요.",
      q: "푸꾸옥 패키지",
    },
    {
      id: "bangkok", area: "sea", dest: "방콕", title: "방콕·파타야 3박 5일", from: 40,
      who: ["friends", "couple", "family"], styles: ["value", "tour"],
      checks: ["✈️ 직항", "🏯 왕궁·파타야", "🌃 야시장 투어", "💆 전통 마사지"],
      why: "왕궁·수상시장·파타야 해변까지 — 친구끼리 신나게 놀기 좋아요.",
      q: "방콕 파타야 패키지",
    },
    {
      id: "cebu", area: "sea", dest: "세부", title: "세부 3박 5일", from: 50,
      who: ["friends", "family", "couple"], styles: ["resort", "value"],
      checks: ["✈️ 직항", "🏝️ 리조트", "🤿 호핑투어", "🕒 1일 자유"],
      why: "리조트에서 쉬고 호핑투어로 바다를 즐기는 가성비 휴양 패키지예요.",
      q: "세부 패키지",
    },

    /* ------------------------------- 🇨🇳 중국 ------------------------------- */
    {
      id: "shanghai", area: "china", dest: "상하이", title: "상하이 3박 4일", from: 50,
      who: ["couple", "family", "parents"], styles: ["value", "tour", "noshop"],
      checks: ["✈️ 직항", "🏙️ 와우·동방명주", "🌉 황푸강 야경", "🕒 자유시간"],
      why: "와우시티·동방명주·황푸강 야경 — 짧게 다녀오는 중국 대표 도시예요.",
      q: "상하이 패키지",
    },
    {
      id: "qingdao", area: "china", dest: "칭다오", title: "칭다오 2박 3일", from: 30,
      who: ["friends", "couple", "parents"], styles: ["value", "tour"],
      checks: ["✈️ 직항 1시간 30분", "🍺 맥주박물관", "🏘️ 팔대관", "🕒 자유시간"],
      why: "1시간 30분 직항 — 맥주박물관과 팔대관, 해산물을 가볍게 즐겨요.",
      q: "칭다오 패키지",
    },
    {
      id: "zhangjiajie", area: "china", dest: "장가계", title: "장가계 3박 5일", from: 70,
      who: ["parents", "family"], styles: ["tour", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑", "⛰️ 천문산·원가계", "🏨 5성 호텔"],
      why: "노쇼핑으로 편하게 — 천문산·원가계 절경을 5성 호텔에서 여유롭게 봐요.",
      q: "장가계 패키지",
    },
    {
      id: "beijing", area: "china", dest: "베이징", title: "베이징 3박 4일", from: 60,
      who: ["parents", "family"], styles: ["tour", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑", "🏯 자금성·만리장성", "🧑‍🏫 가이드 동행"],
      why: "자금성·만리장성·천안문 — 부모님 모시고 가기 좋은 알찬 일정이에요.",
      q: "베이징 패키지",
    },

    /* ------------------------------- 🇪🇺 유럽 ------------------------------- */
    {
      id: "east-europe", area: "europe", dest: "프라하", title: "동유럽 3국(프라하·비엔나·부다페스트) 6박 8일", from: 190,
      who: ["couple", "parents", "friends"], styles: ["tour", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑", "🌃 2대 야경투어", "🕒 자유시간 포함"],
      why: "프라하·비엔나·부다페스트 3개국 — 노쇼핑으로 편하게, 야경이 아름다워요.",
      q: "동유럽 패키지",
    },
    {
      id: "west-europe", area: "europe", dest: "파리", title: "서유럽 3국(파리·스위스·런던) 7박 9일", from: 290,
      who: ["couple", "parents"], styles: ["tour", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑", "🏔️ 융프라우", "🏨 4성 호텔"],
      why: "파리·스위스·런던 — 융프라우와 명소를 알차게 도는 대표 유럽 코스예요.",
      q: "서유럽 패키지",
    },
    {
      id: "italy", area: "europe", dest: "로마", title: "이탈리아(로마·피렌체·베네치아) 6박 8일", from: 220,
      who: ["couple", "family"], styles: ["tour", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑", "🏛️ 로마·베네치아", "🍝 현지 미식"],
      why: "로마·피렌체·베네치아 — 고대 유적과 미식을 따라가는 낭만 코스예요.",
      q: "이탈리아 패키지",
    },
    {
      id: "spain", area: "europe", dest: "바르셀로나", title: "스페인·포르투갈 8박 10일", from: 220,
      who: ["couple", "friends", "parents"], styles: ["tour", "resort", "noshop"],
      checks: ["✈️ 직항", "🛍️ 노쇼핑", "🏖️ 지중해 리조트 2박", "🌞 여유 일정"],
      why: "지중해 해변 리조트에서 쉬다가 바르셀로나·리스본 명소를 둘러봐요.",
      q: "스페인 포르투갈 패키지",
    },
  ];

  /* ------------------------------------------------------------ 초기 선택 */
  var SEL = { area: "all", who: "family", style: "value", budget: 0 };

  /* ------------------------------------------------------------ 도우미 */
  function $(sel) { return document.querySelector(sel); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("is-on"); }, 2600);
  }

  /* ------------------------------------------------------------ 예약 주소 */
  function hanatourURL(p) {
    if (p.area === "domestic") return "https://www.hanatour.com/v2/package/domestic";
    return "https://www.hanatour.com/all-search?keyword=" + encodeURIComponent(p.q) + "&tab=package";
  }
  function myrealtripURL(p) {
    return "https://www.myrealtrip.com/search?q=" + encodeURIComponent(p.q);
  }
  function bookLinks(p) {
    if (p.area === "domestic") {
      return [{ nm: "🏝️ 하나투어 국내여행에서 찾기", url: hanatourURL(p), main: true }];
    }
    return [
      { nm: "🔎 하나투어에서 찾기", url: hanatourURL(p), main: true },
      { nm: "모두투어", url: "https://www.modetour.com/package/overseas" },
      { nm: "노랑풍선", url: "https://www.ybtour.co.kr/submain/pkg/AA00000" },
      { nm: "참좋은여행", url: "https://www.verygoodtour.com/Home/PackageMain" },
      { nm: "마이리얼트립", url: myrealtripURL(p) },
    ];
  }

  /* ------------------------------------------------------------ 점수 계산 */
  function scoreOf(p, s) {
    var sc = 40;
    if (p.who.indexOf(s.who) >= 0) sc += 30;
    if (p.styles.indexOf(s.style) >= 0) sc += 30;
    if (s.budget) {
      if (p.from <= s.budget) sc += 25;
      else if (p.from <= s.budget * 1.25) sc += 8;
      else sc -= 25;
    } else {
      sc += 5;
    }
    /* 싼 곳을 살짝 앞으로 (같은 점수일 때 가성비가 먼저) */
    sc += Math.max(0, 10 - Math.floor(p.from / 20));
    return sc;
  }

  function pickTop(s) {
    var pool = PACKAGES.filter(function (p) { return s.area === "all" || p.area === s.area; });
    pool.sort(function (a, b) {
      var d = scoreOf(b, s) - scoreOf(a, s);
      if (d) return d;
      return a.from - b.from;
    });
    return pool.slice(0, 4);
  }

  /* ------------------------------------------------------------ 조각 HTML */
  function groupHTML(g) {
    var cur = SEL[g.key];
    return (
      '<div class="pkg-group">' +
      '<p class="pkg-label"><span aria-hidden="true">' + g.em + "</span> " + esc(g.label) + "</p>" +
      '<div class="pkg-chips" role="group" aria-label="' + esc(g.label) + '">' +
      g.opts.map(function (o) {
        var on = String(cur) === String(o.v);
        return (
          '<button class="pkg-chip' + (on ? " is-on" : "") + '" type="button" data-pkg="set" data-key="' +
          g.key + '" data-val="' + esc(o.v) + '" aria-pressed="' + on + '">' + esc(o.nm) + "</button>"
        );
      }).join("") +
      "</div></div>"
    );
  }

  function fitHits(p, s) {
    var hits = [];
    if (p.who.indexOf(s.who) >= 0) hits.push(WHO_NM[s.who]);
    if (p.styles.indexOf(s.style) >= 0) hits.push(STYLE_NM[s.style]);
    if (s.budget && p.from <= s.budget) hits.push("1인 " + s.budget + "만 원 이하");
    return hits;
  }

  function cardHTML(p, i, s) {
    var links = bookLinks(p);
    var main = links.filter(function (l) { return l.main; })[0];
    var subs = links.filter(function (l) { return !l.main; });
    var hits = fitHits(p, s);
    var whyHead = hits.length
      ? '<b class="pkg-hit">' + esc(hits.join(" · ")) + "</b> 취향에 맞춰 고른 이유 — "
      : "선택한 조건과 가장 가까운 추천 — ";

    return (
      '<article class="pkg-card">' +
      '<div class="pkg-card-top">' +
      '<span class="pkg-rank">추천 ' + (i + 1) + "</span>" +
      '<span class="pkg-area-badge">' + (AREA_EM[p.area] || "") + " " + esc(AREA_NM[p.area]) + "</span>" +
      "</div>" +
      '<h3 class="pkg-title">' + esc(p.title) + "</h3>" +
      '<p class="pkg-price">약 ' + esc(p.from) + '만 원대~ <small>· 출발일별 상이</small></p>' +
      '<p class="pkg-why">💡 ' + whyHead + esc(p.why) + "</p>" +
      '<div class="pkg-checks">' +
      p.checks.map(function (c) { return '<span class="pkg-check">' + esc(c) + "</span>"; }).join("") +
      "</div>" +
      '<div class="pkg-acts">' +
      (main
        ? '<a class="pkg-btn main" href="' + esc(main.url) + '" target="_blank" rel="noopener noreferrer">' + esc(main.nm) + "</a>"
        : "") +
      (subs.length
        ? '<div class="pkg-subgrid' + (subs.length === 1 ? " is-one" : "") + '">' +
          subs.map(function (l) {
            return '<a class="pkg-btn sub" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.nm) + "</a>";
          }).join("") +
          "</div>"
        : "") +
      '<button class="pkg-btn trip" type="button" data-pkg="plantrip" data-dest="' + esc(p.dest) +
      '" data-area="' + esc(p.area) + '">🗓️ 이 여행지로 일정 짜기</button>' +
      "</div></article>"
    );
  }

  function render() {
    var body = $("#pkgBody");
    if (!body) return;
    var card = body.closest ? body.closest(".rm-modal-card") : null;
    var keepScroll = card ? card.scrollTop : 0;

    var top = pickTop(SEL);
    var budgetOver = SEL.budget && top.length && top.every(function (p) { return p.from > SEL.budget; });
    var budgetTxt = BUDGET_NM[SEL.budget] || "상관없음";

    body.innerHTML =
      '<p class="pkg-lead">네 가지만 누르면 <b>내 취향에 맞는 패키지</b>를 골라 드려요.</p>' +
      GROUPS.map(groupHTML).join("") +
      '<div class="pkg-result-head">' +
      '<b>🎯 내 취향 추천 ' + top.length + "곳</b>" +
      "<span>" + esc(AREA_NM[SEL.area]) + " · " + esc(WHO_NM[SEL.who]) + " · " + esc(STYLE_NM[SEL.style]) + " · " + esc(budgetTxt) + "</span>" +
      "</div>" +
      (budgetOver
        ? '<p class="pkg-note">고른 예산(' + esc(budgetTxt) + ')에 딱 맞는 곳이 없어 가장 가까운 곳을 보여드려요. 가격은 출발일·여행사마다 달라요.</p>'
        : "") +
      '<div class="pkg-list">' +
      top.map(function (p, i) { return cardHTML(p, i, SEL); }).join("") +
      "</div>" +
      '<p class="pkg-foot">가격은 <b>약 OO만 원대~ · 출발일별 상이</b>인 참고 가격대예요. 실제 가격·일정·포함 내역은 여행사 페이지에서 꼭 확인하세요. 앱에서는 결제하지 않아요.</p>';

    if (window.BKI18N) {
      try { window.BKI18N.apply(body); } catch (e) {}
    }
    if (card) card.scrollTop = keepScroll;
  }

  /* ------------------------------------------------------------ 열기·닫기 */
  function open() {
    var box = $("#pkgSheet");
    if (!box) return;
    render();
    box.hidden = false;
    document.body.style.overflow = "hidden";
    try { box.querySelector(".rm-modal-card").scrollTop = 0; } catch (e) {}
  }
  function close() {
    var box = $("#pkgSheet");
    if (box) box.hidden = true;
    document.body.style.overflow = "";
  }

  /* ------------------------------------------------------------ 단추 처리 */
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-pkg]") : null;
    if (!el) return;
    var act = el.getAttribute("data-pkg");
    if (act === "open") {
      e.preventDefault();
      open();
      return;
    }
    if (act === "close") {
      e.preventDefault();
      close();
      return;
    }
    if (act === "set") {
      e.preventDefault();
      var key = el.getAttribute("data-key") || "";
      var val = el.getAttribute("data-val") || "";
      if (key === "budget") val = Number(val) || 0;
      if (key === "area" || key === "who" || key === "style" || key === "budget") {
        SEL[key] = val;
        render();
      }
      return;
    }
    if (act === "plantrip") {
      e.preventDefault();
      var dest = el.getAttribute("data-dest") || "";
      var area = el.getAttribute("data-area") || "";
      if (!dest) return;
      close();
      var ok = false;
      try {
        if (window.BKTRIP && window.BKTRIP.pickDest) ok = window.BKTRIP.pickDest(dest, area);
      } catch (err) {}
      if (ok) {
        try { if (window.BKTRIP.goTab) window.BKTRIP.goTab("plan"); } catch (err2) {}
        try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (err3) {}
        toast("'" + dest + "' 여행지로 일정을 짜 볼까요? ✈️");
      } else {
        toast("여행지로 옮기지 못했어요. 1단계에서 '" + dest + "'를 눌러 주세요");
      }
      return;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var box = $("#pkgSheet");
    if (box && !box.hidden) close();
  });

  window.BKPKG = {
    open: open,
    close: close,
    packages: PACKAGES.map(function (p) { return p.title; }),
    forTest: function () { return { sel: SEL, top: pickTop(SEL).map(function (p) { return p.title; }) }; },
  };
})();
