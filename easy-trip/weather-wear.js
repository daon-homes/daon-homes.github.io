/* ==========================================================================
   BK TRAVEL · v160 — 🌤️ 여행지·월별 날씨 & 👔 옷차림 추천 엔진 (공용)
   --------------------------------------------------------------------------
   · 여행짜기 확정 화면(📅 확정된 여행 일정 · 6단계 마무리 · 내 여행 상세)과
     🧳 패키지여행 추천 카드에서 함께 쓴다.
   · 도시별 1~12월 평년 기온 범위(최저~최고, °C)와 우기·장마·태풍·눈·바람
     같은 날씨 특징을 표로 가지고, 기온·비·더위에 맞춰 옷차림 4줄을 만든다.
       🧥 겉옷 / 👕 상의·하의 / 👟 신발 / 🌂 챙길 소품
   · 기온은 평년값(참고용)이다 — 출발 며칠 전 실제 예보를 한 번 더 보게 안내한다.
   · 쓰는 법:
       window.BKWEAR.climate(dest, area, month)  → { tmin, tmax, phrase, wear }
       window.BKWEAR.cardHTML({ dest, area, date, month, title, showAdd, added })
       window.BKWEAR.packItems(dest, area, month) → 준비물 체크리스트에 담을 4~6줄
       window.BKWEAR.monthFromDate("2027-01-26") → 1
   ========================================================================== */
(function () {
  "use strict";

  /* 도시별 평년 기온(최저 12개월 / 최고 12개월, °C)
     rain     : 비·장마·우기가 잦은 달(1~12)
     rainLabel: 그 달의 비 특징
     dryLabel : 열대 지역 건기 문구
     tropical : 열대(건기/우기 구분)
     beach    : 물놀이·아쿠아슈즈를 챙기기 좋은 곳
     windy    : 바람이 센 곳
     extra    : 달별 덧붙임 문구
     mountainNote : 산악 지역 주의 문구 */
  var CITIES = {
    /* ------------------------------- 🇰🇷 국내 ------------------------------- */
    "제주도": {
      min: [3, 4, 7, 12, 17, 21, 25, 26, 22, 17, 11, 5],
      max: [8, 10, 14, 19, 23, 26, 29, 30, 26, 21, 16, 10],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 8: "태풍이 올 수 있어요", 9: "태풍이 올 수 있어요" },
      windy: true, beach: true,
    },
    "부산": {
      min: [2, 4, 8, 13, 17, 21, 24, 25, 21, 16, 10, 4],
      max: [8, 10, 14, 19, 23, 25, 28, 30, 26, 22, 16, 10],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 8: "태풍이 올 수 있어요", 9: "태풍이 올 수 있어요" },
      beach: true,
    },
    "강릉": {
      min: [-1, 0, 5, 11, 16, 20, 23, 24, 19, 13, 7, 1],
      max: [5, 7, 12, 19, 24, 26, 28, 29, 25, 21, 14, 7],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      windy: true, beach: true,
    },
    "여수": {
      min: [1, 2, 6, 11, 16, 20, 23, 24, 20, 14, 8, 3],
      max: [8, 10, 14, 19, 23, 26, 28, 29, 26, 22, 16, 10],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 8: "태풍이 올 수 있어요" },
      beach: true,
    },
    "경주": {
      min: [-1, 1, 5, 10, 15, 19, 23, 23, 19, 12, 6, 0],
      max: [7, 9, 14, 20, 24, 27, 30, 30, 26, 21, 14, 8],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
    },
    "서울": {
      min: [-6, -4, 1, 8, 13, 18, 22, 22, 17, 10, 3, -3],
      max: [2, 4, 10, 18, 24, 28, 30, 31, 26, 20, 12, 4],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 1: "한파가 올 수 있어요", 8: "더위가 이어져요" },
    },

    /* ------------------------------- 🇯🇵 일본 ------------------------------- */
    "오키나와": {
      min: [14, 14, 16, 19, 22, 25, 26, 26, 25, 22, 19, 16],
      max: [20, 20, 22, 25, 27, 30, 32, 31, 30, 27, 24, 21],
      rain: [5, 6], rainLabel: "장마철·비가 잦아요",
      extra: {
        1: "바닷바람이 선선해요", 2: "바닷바람이 선선해요", 12: "바닷바람이 선선해요",
        8: "태풍이 자주 와요", 9: "태풍이 자주 와요",
      },
      windy: true, beach: true,
    },
    "후쿠오카": {
      min: [4, 4, 7, 12, 16, 20, 25, 25, 21, 15, 10, 5],
      max: [10, 11, 14, 19, 24, 27, 31, 32, 28, 23, 17, 12],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 8: "태풍이 올 수 있어요", 9: "태풍이 올 수 있어요" },
    },
    "오사카": {
      min: [3, 3, 6, 11, 16, 20, 25, 26, 22, 15, 9, 4],
      max: [10, 11, 14, 20, 25, 28, 33, 34, 30, 24, 17, 12],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 8: "태풍이 올 수 있어요", 9: "태풍이 올 수 있어요" },
    },
    "삿포로": {
      min: [-7, -6, -2, 3, 8, 13, 18, 19, 14, 7, 1, -4],
      max: [-1, 0, 4, 12, 18, 22, 26, 26, 22, 16, 8, 1],
      rain: [],
      extra: { 1: "눈이 많이 와요", 2: "눈이 많이 와요", 12: "눈이 많이 와요", 3: "눈이 남아 있어요" },
    },
    "도쿄": {
      min: [2, 3, 6, 11, 16, 20, 24, 25, 21, 15, 9, 4],
      max: [10, 11, 14, 20, 24, 27, 31, 32, 28, 23, 17, 12],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 8: "태풍이 올 수 있어요", 9: "태풍이 올 수 있어요" },
    },

    /* ------------------------------- 🌴 동남아 ------------------------------- */
    "다낭": {
      min: [19, 21, 23, 25, 26, 27, 27, 26, 24, 23, 21, 19],
      max: [25, 27, 29, 32, 34, 35, 35, 34, 31, 29, 27, 24],
      rain: [9, 10, 11, 12], rainLabel: "우기·비가 자주 와요",
      tropical: true, beach: true,
    },
    "나트랑": {
      min: [21, 22, 23, 25, 25, 25, 25, 25, 24, 23, 22, 21],
      max: [28, 29, 31, 33, 33, 33, 33, 33, 31, 29, 28, 27],
      rain: [9, 10, 11, 12], rainLabel: "우기·비가 자주 와요",
      tropical: true, beach: true,
    },
    "푸꾸옥": {
      min: [22, 23, 24, 25, 25, 25, 25, 25, 25, 24, 23, 22],
      max: [30, 31, 32, 33, 32, 31, 30, 30, 30, 31, 31, 30],
      rain: [5, 6, 7, 8, 9, 10, 11], rainLabel: "우기·비가 자주 와요",
      tropical: true, beach: true,
    },
    "방콕": {
      min: [22, 24, 26, 27, 27, 26, 26, 26, 25, 24, 23, 22],
      max: [32, 33, 35, 36, 35, 34, 34, 33, 33, 32, 32, 31],
      rain: [5, 6, 7, 8, 9, 10], rainLabel: "우기·소나기가 잦아요",
      tropical: true,
    },
    "세부": {
      min: [24, 24, 25, 25, 26, 25, 25, 25, 25, 25, 25, 24],
      max: [30, 31, 32, 33, 33, 32, 32, 32, 32, 32, 32, 31],
      rain: [6, 7, 8, 9, 10, 11], rainLabel: "우기·소나기가 잦아요",
      tropical: true, beach: true,
    },
    "보라카이": {
      min: [24, 24, 25, 26, 26, 25, 25, 25, 25, 25, 25, 24],
      max: [29, 30, 31, 32, 32, 31, 30, 30, 30, 30, 30, 29],
      rain: [6, 7, 8, 9, 10, 11], rainLabel: "우기·비가 자주 와요",
      extra: { 8: "태풍이 올 수 있어요" },
      tropical: true, beach: true,
    },
    "하노이": {
      min: [14, 15, 18, 21, 24, 26, 26, 26, 24, 22, 18, 15],
      max: [20, 21, 24, 28, 32, 34, 34, 33, 31, 29, 25, 21],
      rain: [5, 6, 7, 8, 9], rainLabel: "우기·소나기가 잦아요",
    },
    "발리": {
      min: [24, 24, 24, 24, 23, 22, 21, 21, 22, 23, 24, 24],
      max: [30, 31, 31, 31, 31, 30, 29, 29, 30, 31, 32, 31],
      rain: [11, 12, 1, 2, 3], rainLabel: "우기·비가 자주 와요",
      tropical: true, beach: true,
    },
    "치앙마이": {
      min: [15, 17, 20, 23, 24, 24, 24, 24, 23, 22, 19, 15],
      max: [29, 32, 35, 37, 35, 33, 33, 32, 32, 31, 30, 28],
      rain: [5, 6, 7, 8, 9, 10], rainLabel: "우기·소나기가 잦아요",
      extra: { 3: "매우 덥고 건조해요", 4: "매우 더워요" },
      tropical: true,
    },

    /* ------------------------------- 🇨🇳 중국 ------------------------------- */
    "상하이": {
      min: [1, 3, 6, 12, 17, 21, 25, 25, 21, 16, 10, 3],
      max: [8, 10, 14, 20, 25, 28, 33, 33, 29, 23, 17, 10],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
      extra: { 8: "태풍이 올 수 있어요", 9: "태풍이 올 수 있어요" },
    },
    "칭다오": {
      min: [-1, 0, 4, 9, 14, 18, 22, 23, 19, 13, 7, 1],
      max: [4, 6, 11, 17, 22, 26, 28, 29, 26, 20, 13, 6],
      rain: [7, 8], rainLabel: "여름 비가 잦아요",
    },
    "장가계": {
      min: [1, 3, 7, 12, 17, 21, 24, 24, 20, 14, 8, 3],
      max: [8, 10, 15, 21, 25, 28, 32, 32, 27, 21, 16, 10],
      rain: [4, 5, 6, 7, 8], rainLabel: "우기·비가 잦아요",
    },
    "베이징": {
      min: [-8, -5, 0, 8, 14, 19, 22, 21, 15, 8, 0, -6],
      max: [2, 5, 12, 20, 26, 30, 31, 30, 26, 19, 10, 3],
      rain: [7, 8], rainLabel: "여름 비가 잦아요",
      extra: { 1: "한파·건조해요", 3: "황사·바람이 불어요", 4: "일교차가 커요" },
    },
    "청두": {
      min: [5, 7, 10, 14, 18, 21, 23, 23, 20, 15, 10, 6],
      max: [10, 12, 17, 22, 26, 28, 30, 30, 26, 21, 16, 11],
      rain: [7, 8], rainLabel: "여름 비가 잦아요",
      extra: { 1: "흐리고 안개가 잦아요", 12: "흐리고 안개가 잦아요" },
    },

    /* ------------------------------- 🇪🇺 유럽 ------------------------------- */
    "프라하": {
      min: [-3, -2, 1, 5, 10, 13, 15, 14, 10, 5, 1, -2],
      max: [2, 4, 9, 15, 20, 23, 25, 25, 20, 14, 7, 3],
      rain: [5, 6, 7], rainLabel: "비가 잦아요",
      extra: { 1: "눈이 올 수 있어요", 2: "눈이 올 수 있어요", 12: "눈이 올 수 있어요" },
    },
    "파리": {
      min: [3, 3, 5, 7, 11, 14, 16, 16, 13, 9, 6, 4],
      max: [8, 9, 12, 16, 20, 23, 25, 25, 21, 16, 11, 8],
      rain: [11, 12, 1], rainLabel: "비·흐림이 잦아요",
    },
    "로마": {
      min: [3, 4, 6, 9, 13, 17, 20, 20, 17, 13, 8, 5],
      max: [12, 14, 17, 20, 24, 28, 31, 31, 27, 22, 17, 13],
      rain: [10, 11, 12], rainLabel: "비가 잦아요",
    },
    "바르셀로나": {
      min: [6, 7, 9, 11, 15, 19, 21, 22, 19, 15, 10, 7],
      max: [14, 15, 17, 19, 23, 27, 29, 29, 26, 22, 17, 14],
      rain: [9, 10, 11], rainLabel: "비가 잦아요",
    },
    "이스탄불": {
      min: [3, 3, 5, 8, 13, 18, 21, 21, 17, 13, 9, 6],
      max: [9, 10, 13, 18, 23, 28, 30, 30, 26, 20, 15, 11],
      rain: [11, 12, 1, 2], rainLabel: "비·눈이 잦아요",
      extra: { 1: "눈이 올 수 있어요", 2: "눈이 올 수 있어요" },
    },
    "헬싱키": {
      min: [-6, -7, -4, 1, 6, 11, 14, 13, 9, 4, 0, -3],
      max: [-1, -2, 3, 9, 16, 20, 23, 21, 15, 9, 3, 0],
      rain: [7, 8], rainLabel: "여름 비가 잦아요",
      extra: { 1: "한파·눈이 많아요", 2: "한파·눈이 많아요", 3: "눈이 남아 있어요", 12: "눈이 많이 와요" },
    },
    "런던": {
      min: [3, 3, 4, 6, 9, 12, 14, 14, 11, 8, 5, 3],
      max: [8, 9, 11, 14, 18, 21, 23, 23, 20, 15, 11, 8],
      rain: [10, 11, 12, 1], rainLabel: "비·흐림이 잦아요",
    },
    "스위스": {
      min: [-2, -1, 2, 5, 9, 13, 15, 15, 11, 7, 2, -1],
      max: [4, 6, 10, 15, 19, 23, 25, 24, 19, 14, 8, 4],
      rain: [5, 6, 7, 8], rainLabel: "비가 잦아요",
      extra: { 1: "눈이 많아요", 2: "눈이 많아요", 12: "눈이 많이 와요" },
      mountainNote: "산은 도시보다 5~10°C 더 추워요",
    },
    "부다페스트": {
      min: [-3, -1, 3, 6, 11, 14, 16, 16, 12, 7, 2, -1],
      max: [3, 5, 11, 17, 22, 25, 28, 27, 22, 16, 9, 4],
      rain: [5, 6, 7], rainLabel: "비가 잦아요",
    },
    "비엔나": {
      min: [-2, -1, 2, 6, 11, 14, 16, 16, 12, 7, 2, -1],
      max: [4, 5, 11, 16, 21, 24, 27, 26, 21, 15, 8, 4],
      rain: [5, 6, 7], rainLabel: "비가 잦아요",
    },
  };

  /* 도시 이름이 표에 없을 때(직접 적은 여행지) 권역 평균으로 대신한다 */
  var AREA_FALLBACK = {
    domestic: {
      min: [-6, -4, 1, 7, 13, 18, 22, 22, 17, 10, 3, -3],
      max: [1, 4, 10, 18, 24, 27, 29, 30, 25, 20, 12, 4],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
    },
    japan: {
      min: [2, 3, 6, 11, 16, 20, 24, 25, 21, 15, 9, 4],
      max: [10, 11, 14, 20, 24, 27, 31, 32, 28, 23, 17, 12],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
    },
    sea: {
      min: [23, 24, 25, 26, 26, 26, 25, 25, 25, 25, 24, 23],
      max: [30, 31, 32, 32, 32, 31, 31, 31, 31, 31, 31, 30],
      rain: [6, 7, 8, 9, 10, 11], rainLabel: "우기·소나기가 잦아요",
      tropical: true, beach: true,
    },
    china: {
      min: [1, 3, 6, 12, 17, 21, 25, 25, 21, 16, 10, 3],
      max: [8, 10, 14, 20, 25, 28, 33, 33, 29, 23, 17, 10],
      rain: [6, 7], rainLabel: "장마철·비가 잦아요",
    },
    europe: {
      min: [3, 3, 5, 7, 11, 14, 16, 16, 13, 9, 6, 4],
      max: [8, 9, 12, 16, 20, 23, 25, 25, 21, 16, 11, 8],
      rain: [11, 12, 1], rainLabel: "비·흐림이 잦아요",
    },
  };

  function monthFromDate(s) {
    var m = /^(\d{4})-(\d{1,2})/.exec(String(s == null ? "" : s).trim());
    if (!m) return 0;
    var n = Number(m[2]);
    return n >= 1 && n <= 12 ? n : 0;
  }

  function phraseOf(c, m, tmin, tmax) {
    var p = [];
    if (tmax <= 2) p.push("한파·눈이 올 수 있어요");
    else if (tmin <= -3) p.push("많이 추워요·눈길 조심");
    else if (tmin < 4) p.push("쌀쌀해요·두꺼운 겉옷 필수");
    else if (tmin < 10) p.push("선선해요·일교차가 커요");
    else if (tmax >= 33) p.push("무더위·자외선이 강해요");
    else if (tmax >= 28) p.push("덥고 습해요");
    else if (tmax >= 22) p.push("따뜻해요");
    else p.push("포근해요");
    if (c.rain && c.rain.indexOf(m) >= 0) p.push(c.rainLabel || "비가 잦아요");
    else if (c.tropical) p.push(c.dryLabel || "건기·대체로 맑아요");
    if (c.extra && c.extra[m]) p.push(c.extra[m]);
    if (c.windy) p.push("바람이 많이 불어요");
    return p.join(" · ");
  }

  function wearOf(c, m, tmin, tmax) {
    var extraTxt = (c.extra && c.extra[m]) || "";
    var snowy = /눈/.test(extraTxt) || tmin <= -3;
    var rainy = !!(c.rain && c.rain.indexOf(m) >= 0);
    var hot = tmax >= 28;

    var outer, top, shoes;
    if (tmax <= 5 || tmin <= -3) outer = "패딩·두꺼운 다운";
    else if (tmax <= 12) outer = "코트·두꺼운 재킷";
    else if (tmin < 8) outer = "자켓·두꺼운 가디건";
    else if (tmax <= 22) outer = "얇은 가디건·바람막이";
    else if (tmax <= 27) outer = "얇은 겉옷(아침저녁용)";
    else outer = "얇은 가디건·린넨 셔츠(실내 냉방용)";

    if (tmax <= 5) top = "기모 상의·두꺼운 바지";
    else if (tmax <= 12) top = "긴팔 니트·긴 바지";
    else if (tmax <= 18) top = "긴팔 셔츠·긴 바지";
    else if (tmax <= 24) top = "긴팔·얇은 가디건, 긴 바지";
    else if (tmax <= 29) top = "반팔·얇은 긴바지(또는 반바지)";
    else top = "반팔·반바지·린넨 소재";
    if (rainy && hot) top += ", 빨리 마르는 옷";

    if (snowy) shoes = "미끄럼 방지 방한화";
    else if (rainy) shoes = "방수 운동화·샌들(젖어도 되는 신발)";
    else if (hot && c.beach) shoes = "샌들·아쿠아슈즈·편한 운동화";
    else if (hot) shoes = "편한 운동화·샌들";
    else shoes = "편한 운동화·워커";

    var tokens = [];
    var add = function (t) {
      if (t && tokens.indexOf(t) < 0) tokens.push(t);
    };
    if (tmin <= 5) { add("목도리·장갑"); add("핫팩"); }
    else if (tmin < 10) add("얇은 목도리");
    if (hot) { add("선크림"); add("모자"); add("선글라스"); }
    if (rainy || !hot) add("접이식 우산");
    if (rainy && hot) add("방수팩");
    if (c.tropical && hot) add("모기 기피제");
    if (c.beach && tmax >= 28) add("수영복·아쿠아슈즈");
    if (tmin <= 5) add("보습제·립밤");
    if (!tokens.length) add("접이식 우산");

    var brief;
    if (tmax <= 5) brief = "패딩·방한화";
    else if (tmax <= 12) brief = "코트·긴팔";
    else if (tmax <= 18) brief = "긴팔·자켓";
    else if (tmax <= 24) brief = "긴팔·얇은 겉옷";
    else if (tmax <= 29) brief = "반팔·얇은 겉옷";
    else brief = "반팔·샌들";
    if (rainy) brief += "·우산";

    return {
      outer: outer,
      top: top,
      shoes: shoes,
      items: tokens.slice(0, 6),
      brief: brief,
    };
  }

  function climate(dest, area, month) {
    var m = Number(month);
    if (!(m >= 1 && m <= 12)) m = new Date().getMonth() + 1;
    var key = String(dest == null ? "" : dest).trim();
    var c = CITIES[key];
    var approx = false;
    if (!c) {
      // "제주도"처럼 띄어 쓴 이름도 찾아본다
      var flat = key.replace(/\s+/g, "");
      Object.keys(CITIES).some(function (k) {
        if (k.replace(/\s+/g, "") === flat) { c = CITIES[k]; return true; }
        return false;
      });
    }
    if (!c) {
      c = AREA_FALLBACK[area] || AREA_FALLBACK.domestic;
      approx = true;
    }
    var tmin = c.min[m - 1];
    var tmax = c.max[m - 1];
    var phrase = phraseOf(c, m, tmin, tmax);
    if (c.mountainNote) phrase += " · " + c.mountainNote;
    if (approx) phrase += " (권역 평균 기준)";
    return {
      dest: key,
      month: m,
      tmin: tmin,
      tmax: tmax,
      phrase: phrase,
      wear: wearOf(c, m, tmin, tmax),
      approx: approx,
    };
  }

  function chunkTokens(tokens, maxLen) {
    var out = [];
    var cur = "";
    (tokens || []).forEach(function (t) {
      var next = cur ? cur + "·" + t : t;
      if (next.length > maxLen && cur) {
        out.push(cur);
        cur = t;
      } else {
        cur = next;
      }
    });
    if (cur) out.push(cur);
    return out;
  }

  /* 준비물 체크리스트에 담을 줄들 (겉옷 / 상의·하의 / 신발 / 소품 — 각 30자 이내) */
  function packItems(dest, area, month) {
    var w = climate(dest, area, month).wear;
    var out = [w.outer, w.top, w.shoes].map(function (t) { return String(t).slice(0, 30); });
    chunkTokens(w.items, 30).forEach(function (t) { out.push(t); });
    var seen = {};
    return out.filter(function (t) {
      if (!t || seen[t]) return false;
      seen[t] = true;
      return true;
    });
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* 👔 날씨 · 옷차림 카드 한 장
     opts: { dest, area, date:"YYYY-MM-DD", month:1~12, title, showAdd, added, extraClass } */
  function cardHTML(opts) {
    opts = opts || {};
    var dateM = monthFromDate(opts.date);
    var pickM = Number(opts.month) >= 1 && Number(opts.month) <= 12 ? Number(opts.month) : 0;
    var m = dateM || pickM || (new Date().getMonth() + 1);
    var basis = dateM ? "date" : pickM ? "pick" : "now";
    var c = climate(opts.dest, opts.area, m);
    var when = basis === "now" ? "이번 달(" + m + "월) 기준" : m + "월 기준";
    var title = opts.title || "👔 날씨 · 옷차림 추천";
    var rows = [
      ["🧥", "겉옷", c.wear.outer],
      ["👕", "상의·하의", c.wear.top],
      ["👟", "신발", c.wear.shoes],
      ["🌂", "챙길 소품", c.wear.items.join(" · ")],
    ];
    var addBtn = opts.showAdd === false
      ? ""
      : '<button class="wear-add' + (opts.added ? " is-on" : "") + '" type="button" data-act="wearpack" data-dest="' +
        esc(opts.dest || "") + '" data-area="' + esc(opts.area || "") + '" data-month="' + m + '"' +
        (opts.added ? " disabled" : "") + ">" + (opts.added ? "✓ 준비물에 담았어요" : "✅ 준비물에 추가") + "</button>";

    return (
      '<div class="wear-card' + (opts.extraClass ? " " + esc(opts.extraClass) : "") + '" data-wear-card="1">' +
      '<div class="wear-top"><b>' + esc(title) + "</b>" +
      '<span class="wear-basis">' + esc(when) + "</span></div>" +
      '<p class="wear-weather"><span aria-hidden="true">🌤️</span> ' + esc(c.dest) + " " + esc(when) +
      " <b>약 " + c.tmin + "~" + c.tmax + "°C</b> · " + esc(c.phrase) + "</p>" +
      '<ul class="wear-rows">' +
      rows.map(function (r) {
        return '<li><span class="wear-ic" aria-hidden="true">' + r[0] + '</span><span class="wear-k">' + esc(r[1]) +
          '</span><span class="wear-v">' + esc(r[2]) + "</span></li>";
      }).join("") +
      "</ul>" +
      addBtn +
      (basis === "now" ? '<p class="wear-tip">🗓️ 출발 월을 고르면 그 시기에 딱 맞는 옷차림으로 바뀌어요.</p>' : "") +
      '<p class="wear-note">기온은 평년 평균이라 참고용이에요. 출발 며칠 전 실제 날씨를 한 번 더 확인하세요.</p>' +
      "</div>"
    );
  }

  /* 카드 없이 한 줄 요약 (패키지 카드 접힌 줄 등) */
  function briefText(dest, area, month) {
    var c = climate(dest, area, month);
    return "약 " + c.tmin + "~" + c.tmax + "°C · " + c.wear.brief;
  }

  window.BKWEAR = {
    cities: Object.keys(CITIES),
    monthFromDate: monthFromDate,
    climate: climate,
    cardHTML: cardHTML,
    briefText: briefText,
    packItems: packItems,
  };
})();
