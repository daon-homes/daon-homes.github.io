/* ==========================================================================
   BK TRAVEL · 해외여행 고도화 모듈 (overseas.js)
   --------------------------------------------------------------------------
   · 국내여행 화면·흐름은 건드리지 않는다. S.region === "overseas" 일 때만 그린다.
   · 기존 저장(easyTrip.v1)은 읽기만 하고, 해외 전용 자료는 따로 저장한다(bkOv.v1).
   · 공식 API/제휴 권한이 없는 것은 '연결 화면 열기'로만 두고, 예약 완료로 처리하지 않는다.
   · 실시간 조회값(환율·예보)과 예상값(비행시간·시차·요금)을 화면에서 구분해 표시한다.
   ========================================================================== */
(function () {
  "use strict";

  var VER = "123";
  var KEY = "bkOv.v1";
  var FXKEY = "bkOv.fx.v1";
  var WXKEY = "bkOv.wx.v1";
  var CLKEY = "bkOv.climate.v1";

  /* ------------------------------------------------------------- 작은 도구 */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function nowStamp() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function stampOf(ms) {
    if (!ms) return "";
    var d = new Date(ms);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function addDaysStr(ymdStr, n) {
    var p = String(ymdStr || "").split("-").map(Number);
    var d = new Date(Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1));
    d.setUTCDate(d.getUTCDate() + n);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }
  function dateKo(ymdStr) {
    var p = String(ymdStr || "").split("-").map(Number);
    if (p.length !== 3 || !p[0]) return "";
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    var dow = ["일", "월", "화", "수", "목", "금", "토"][d.getUTCDay()];
    return (p[1]) + "월 " + p[2] + "일(" + dow + ")";
  }
  function mdKo(ymdStr) {
    var p = String(ymdStr || "").split("-").map(Number);
    return p.length === 3 ? p[1] + "/" + p[2] : "";
  }
  function diffDays(a, b) {
    var pa = String(a).split("-").map(Number), pb = String(b).split("-").map(Number);
    var da = Date.UTC(pa[0], pa[1] - 1, pa[2]), db = Date.UTC(pb[0], pb[1] - 1, pb[2]);
    return Math.round((db - da) / 86400000);
  }
  function hhmm(mins) {
    mins = Math.round(num(mins)) % 1440;
    if (mins < 0) mins += 1440;
    return pad(Math.floor(mins / 60)) + ":" + pad(mins % 60);
  }
  function hmText(mins) {
    mins = Math.max(0, Math.round(num(mins)));
    var h = Math.floor(mins / 60), m = mins % 60;
    if (!h) return m + "분";
    return h + "시간" + (m ? " " + m + "분" : "");
  }
  function localMs(ymdStr, hhmmStr, offMin) {
    var p = String(ymdStr).split("-").map(Number);
    var t = String(hhmmStr || "00:00").split(":").map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2], num(t[0]), num(t[1])) - offMin * 60000;
  }
  function wallOf(utcMs, offMin) {
    var d = new Date(utcMs + offMin * 60000);
    return {
      ymd: d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()),
      min: d.getUTCHours() * 60 + d.getUTCMinutes(),
      hm: pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()),
    };
  }

  /* --------------------------------------------------------------- 공항 자료
     f = 인천 출발 직항 평균 비행시간(분). 항공편·계절에 따라 달라지는 '평균값'이다.
     확인일 2026-12-11 · 출처: 항공사/공항 공개 스케줄의 통상 소요시간(직항 기준). */
  var AP = {};
  function A(code, nm, city, cc, tz, lat, lon, f, lang, cur, kind) {
    AP[code] = { code: code, nm: nm, city: city, cc: cc, tz: tz, lat: lat, lon: lon, f: f, lang: lang, cur: cur, kind: kind || "dest" };
  }
  /* 한국 출발 공항 */
  A("ICN", "인천공항", "서울·인천", "KR", "Asia/Seoul", 37.46, 126.44, 0, "ko", "KRW", "origin");
  A("GMP", "김포공항", "서울", "KR", "Asia/Seoul", 37.56, 126.79, 0, "ko", "KRW", "origin");
  A("PUS", "김해공항", "부산", "KR", "Asia/Seoul", 35.18, 128.94, 0, "ko", "KRW", "origin");
  A("CJJ", "청주공항", "청주", "KR", "Asia/Seoul", 36.72, 127.50, 0, "ko", "KRW", "origin");
  A("TAE", "대구공항", "대구", "KR", "Asia/Seoul", 35.89, 128.66, 0, "ko", "KRW", "origin");
  A("MWX", "무안공항", "무안", "KR", "Asia/Seoul", 34.99, 126.38, 0, "ko", "KRW", "origin");
  A("KWJ", "광주공항", "광주", "KR", "Asia/Seoul", 35.13, 126.81, 0, "ko", "KRW", "origin");
  A("RSU", "여수공항", "여수", "KR", "Asia/Seoul", 34.84, 127.62, 0, "ko", "KRW", "origin");
  A("CJU", "제주공항", "제주", "KR", "Asia/Seoul", 33.51, 126.49, 0, "ko", "KRW", "origin");

  /* 일본 */
  A("OKA", "나하공항", "오키나와", "JP", "Asia/Tokyo", 26.20, 127.65, 140, "ja", "JPY");
  A("NRT", "나리타공항", "도쿄", "JP", "Asia/Tokyo", 35.77, 140.39, 145, "ja", "JPY");
  A("HND", "하네다공항", "도쿄", "JP", "Asia/Tokyo", 35.55, 139.78, 135, "ja", "JPY");
  A("KIX", "간사이공항", "오사카", "JP", "Asia/Tokyo", 34.43, 135.23, 100, "ja", "JPY");
  A("FUK", "후쿠오카공항", "후쿠오카", "JP", "Asia/Tokyo", 33.59, 130.45, 80, "ja", "JPY");
  A("CTS", "신치토세공항", "삿포로", "JP", "Asia/Tokyo", 42.78, 141.69, 160, "ja", "JPY");
  A("NGO", "주부국제공항", "나고야", "JP", "Asia/Tokyo", 34.86, 136.81, 105, "ja", "JPY");

  /* 베트남 */
  A("DAD", "다낭공항", "다낭", "VN", "Asia/Ho_Chi_Minh", 16.04, 108.20, 270, "vi", "VND");
  A("HAN", "노이바이공항", "하노이", "VN", "Asia/Ho_Chi_Minh", 21.22, 105.81, 290, "vi", "VND");
  A("SGN", "떤선녓공항", "호치민", "VN", "Asia/Ho_Chi_Minh", 10.82, 106.66, 310, "vi", "VND");
  A("CXR", "깜라인공항", "나트랑", "VN", "Asia/Ho_Chi_Minh", 11.99, 109.22, 290, "vi", "VND");
  A("PQC", "푸꾸옥공항", "푸꾸옥", "VN", "Asia/Ho_Chi_Minh", 10.17, 103.99, 320, "vi", "VND");

  /* 태국 */
  A("BKK", "수완나품공항", "방콕", "TH", "Asia/Bangkok", 13.69, 100.75, 350, "th", "THB");
  A("DMK", "돈므앙공항", "방콕", "TH", "Asia/Bangkok", 13.91, 100.61, 345, "th", "THB");
  A("HKT", "푸켓공항", "푸켓", "TH", "Asia/Bangkok", 8.11, 98.32, 370, "th", "THB");
  A("CNX", "치앙마이공항", "치앙마이", "TH", "Asia/Bangkok", 18.77, 98.96, 330, "th", "THB");

  /* 싱가포르·말레이시아·인도네시아·필리핀 */
  A("SIN", "창이공항", "싱가포르", "SG", "Asia/Singapore", 1.36, 103.99, 390, "en", "SGD");
  A("KUL", "쿠알라룸푸르공항", "쿠알라룸푸르", "MY", "Asia/Kuala_Lumpur", 2.74, 101.71, 410, "en", "MYR");
  A("BKI", "코타키나발루공항", "코타키나발루", "MY", "Asia/Kuala_Lumpur", 5.94, 116.05, 330, "en", "MYR");
  A("DPS", "발리공항", "발리", "ID", "Asia/Makassar", -8.75, 115.17, 425, "en", "IDR");
  A("CGK", "수카르노하타공항", "자카르타", "ID", "Asia/Jakarta", -6.13, 106.66, 425, "en", "IDR");
  A("CEB", "막탄세부공항", "세부", "PH", "Asia/Manila", 10.31, 123.98, 260, "en", "PHP");
  A("TAG", "보홀 팡라오공항", "보홀", "PH", "Asia/Manila", 9.57, 123.77, 270, "en", "PHP");
  A("MNL", "니노이아키노공항", "마닐라", "PH", "Asia/Manila", 14.51, 121.02, 245, "en", "PHP");
  A("CRK", "클락공항", "클락", "PH", "Asia/Manila", 15.19, 120.56, 240, "en", "PHP");

  /* 중국·대만·홍콩 */
  A("TPE", "타오위안공항", "타이베이", "TW", "Asia/Taipei", 25.08, 121.23, 160, "zh", "TWD");
  A("KHH", "가오슝공항", "가오슝", "TW", "Asia/Taipei", 22.58, 120.35, 185, "zh", "TWD");
  A("HKG", "홍콩공항", "홍콩", "HK", "Asia/Hong_Kong", 22.31, 113.92, 220, "zh", "HKD");
  A("MFM", "마카오공항", "마카오", "MO", "Asia/Macau", 22.15, 113.59, 230, "zh", "MOP");
  A("PVG", "푸둥공항", "상하이", "CN", "Asia/Shanghai", 31.14, 121.81, 120, "zh", "CNY");
  A("PEK", "베이징 서우두", "베이징", "CN", "Asia/Shanghai", 40.08, 116.58, 125, "zh", "CNY");
  A("TAO", "칭다오 공항", "칭다오", "CN", "Asia/Shanghai", 36.27, 120.37, 90, "zh", "CNY");
  A("XIY", "시안 공항", "시안", "CN", "Asia/Shanghai", 34.44, 108.75, 180, "zh", "CNY");
  A("DYG", "장가계 허화공항", "장가계", "CN", "Asia/Shanghai", 29.11, 110.44, 210, "zh", "CNY");

  /* 미주·태평양 */
  A("GUM", "괌공항", "괌", "GU", "Pacific/Guam", 13.48, 144.80, 250, "en", "USD");
  A("SPN", "사이판공항", "사이판", "MP", "Pacific/Saipan", 15.12, 145.73, 260, "en", "USD");
  A("HNL", "호놀룰루공항", "하와이", "US", "Pacific/Honolulu", 21.32, -157.92, 520, "en", "USD");
  A("JFK", "뉴욕 JFK", "뉴욕", "US", "America/New_York", 40.64, -73.78, 870, "en", "USD");
  A("LAX", "로스앤젤레스공항", "로스앤젤레스", "US", "America/Los_Angeles", 33.94, -118.41, 680, "en", "USD");
  A("SFO", "샌프란시스코공항", "샌프란시스코", "US", "America/Los_Angeles", 37.62, -122.38, 650, "en", "USD");
  A("SEA", "시애틀공항", "시애틀", "US", "America/Los_Angeles", 47.45, -122.31, 630, "en", "USD");
  A("YVR", "밴쿠버공항", "밴쿠버", "CA", "America/Vancouver", 49.19, -123.18, 600, "en", "CAD");

  /* 유럽·중동 */
  A("CDG", "파리 샤를드골", "파리", "FR", "Europe/Paris", 49.01, 2.55, 850, "fr", "EUR");
  A("LHR", "런던 히드로", "런던", "GB", "Europe/London", 51.47, -0.45, 870, "en", "GBP");
  A("FCO", "로마 피우미치노", "로마", "IT", "Europe/Rome", 41.80, 12.25, 740, "it", "EUR");
  A("BCN", "바르셀로나 엘프라트", "바르셀로나", "ES", "Europe/Madrid", 41.30, 2.08, 800, "es", "EUR");
  A("MAD", "마드리드 바라하스", "마드리드", "ES", "Europe/Madrid", 40.47, -3.56, 830, "es", "EUR");
  A("PRG", "프라하 바츨라프", "프라하", "CZ", "Europe/Prague", 50.10, 14.26, 780, "en", "CZK");
  A("BUD", "부다페스트 리스트 페렌츠", "부다페스트", "HU", "Europe/Budapest", 47.44, 19.26, 800, "en", "HUF");
  A("VIE", "비엔나 슈베하트", "비엔나", "AT", "Europe/Vienna", 48.11, 16.57, 790, "en", "EUR");
  A("ZRH", "취리히 공항", "스위스", "CH", "Europe/Zurich", 47.46, 8.55, 830, "de", "CHF");
  A("IST", "이스탄불공항", "이스탄불", "TR", "Europe/Istanbul", 41.28, 28.75, 680, "en", "TRY");
  A("DXB", "두바이공항", "두바이", "AE", "Asia/Dubai", 25.25, 55.36, 580, "en", "AED");

  /* 오세아니아 */
  A("SYD", "시드니공항", "시드니", "AU", "Australia/Sydney", -33.94, 151.18, 620, "en", "AUD");
  A("MEL", "멜버른공항", "멜버른", "AU", "Australia/Melbourne", -37.67, 144.84, 660, "en", "AUD");
  A("BNE", "브리즈번공항", "브리즈번", "AU", "Australia/Brisbane", -27.38, 153.12, 590, "en", "AUD");
  A("AKL", "오클랜드공항", "오클랜드", "NZ", "Pacific/Auckland", -37.01, 174.79, 690, "en", "NZD");

  /* 몽골 */
  A("UBN", "칭기즈칸공항", "울란바토르", "MN", "Asia/Ulaanbaatar", 47.65, 106.82, 210, "en", "MNT");

  /* 여행지 이름 → 공항 코드 (앱의 기본 여행지 + 직접 입력한 곳) */
  var CITY = {
    "오키나와": ["OKA"], "도쿄": ["NRT", "HND"], "다낭": ["DAD"], "호이안": ["DAD"],
    "방콕": ["BKK", "DMK"], "푸켓": ["HKT"], "치앙마이": ["CNX"],
    "하노이": ["HAN"], "호치민": ["SGN"], "나트랑": ["CXR"], "푸꾸옥": ["PQC"],
    "세부": ["CEB"], "보홀": ["TAG"], "마닐라": ["MNL"], "클락": ["CRK"],
    "발리": ["DPS"], "자카르타": ["CGK"], "싱가포르": ["SIN"],
    "쿠알라룸푸르": ["KUL"], "말레이시아": ["KUL"], "코타키나발루": ["BKI"],
    "타이베이": ["TPE"], "대만": ["TPE"], "가오슝": ["KHH"],
    "오사카": ["KIX"], "후쿠오카": ["FUK"], "삿포로": ["CTS"], "나고야": ["NGO"],
    "홍콩": ["HKG"], "마카오": ["MFM"], "상하이": ["PVG"], "베이징": ["PEK"],
    "칭다오": ["TAO"], "시안": ["XIY"], "장가계": ["DYG"],
    "괌": ["GUM"], "사이판": ["SPN"], "하와이": ["HNL"], "호놀룰루": ["HNL"],
    "뉴욕": ["JFK"], "로스앤젤레스": ["LAX"], "LA": ["LAX"], "샌프란시스코": ["SFO"],
    "시애틀": ["SEA"], "밴쿠버": ["YVR"],
    "파리": ["CDG"], "런던": ["LHR"], "로마": ["FCO"], "바르셀로나": ["BCN"],
    "스위스": ["ZRH"], "취리히": ["ZRH"], "마드리드": ["MAD"], "프라하": ["PRG"], "이스탄불": ["IST"], "두바이": ["DXB"],
    "부다페스트": ["BUD"], "비엔나": ["VIE"], "빈": ["VIE"],
    "시드니": ["SYD"], "멜버른": ["MEL"], "브리즈번": ["BNE"], "오클랜드": ["AKL"],
    "울란바토르": ["UBN"], "몽골": ["UBN"],
  };

  /* 출발 공항별 비행시간 보정(분). 직항이 없는 곳은 인천 기준에서 조금 더 걸린다. */
  var ORIGIN_DELTA = { ICN: 0, GMP: -5, PUS: 15, CJJ: 20, TAE: 25, MWX: 20, KWJ: 15, RSU: 20, CJU: 25 };

  function flightMin(depCode, arrCode) {
    var a = AP[arrCode];
    if (!a) return 0;
    return Math.max(40, num(a.f) + num(ORIGIN_DELTA[depCode], 0));
  }

  /* ------------------------------------------------------------ 나라별 안내
     이동수단 지원 여부: 2026-12-11 기준 공개 정보. 실제 지원은 앱/도시에서 최종 확인. */
  var COUNTRY = {
    JP: { name: "일본", cur: "JPY", police: "110", amb: "119", fire: "119",
      ride: [
        { n: "전철·지하철 (IC카드)", s: "ok", d: "공항→시내는 전철이 가장 정확해요. 스이카·이코카 카드를 충전해 쓰세요." },
        { n: "공항 리무진 버스", s: "ok", d: "짐이 많을 때 편해요. 나리타·하네다 모두 있어요." },
        { n: "Uber", s: "part", d: "도쿄 등 일부 도시에서 '택시 호출'만 돼요. 일반 차량 호출은 없어요." },
        { n: "Grab", s: "no", d: "일본에서는 쓰지 않아요." },
        { n: "카카오T", s: "no", d: "국내 전용이라 해외 호출은 안 돼요." },
      ],
      taxi: "공항 택시는 비싸요(나리타→도쿄 2만엔 안팎). 전철을 먼저 보세요." },
    VN: { name: "베트남", cur: "VND", police: "113", amb: "115", fire: "114",
      ride: [
        { n: "Grab", s: "ok", d: "공항 픽업·시내 이동 모두 편해요. 앱에 도착 시간을 미리 넣어 두세요." },
        { n: "Xanh SM (전기택시)", s: "ok", d: "베트남 현지 택시 앱이에요. Grab과 함께 비교해 보세요." },
        { n: "공항 기사차량 (클룩·마이리얼트립)", s: "ok", d: "이름표 마중을 신청할 수 있어요. 가족·짐이 많을 때 좋아요." },
        { n: "Uber", s: "no", d: "2018년에 Grab에 넘기고 철수했어요." },
        { n: "카카오T", s: "no", d: "국내 전용이라 해외 호출은 안 돼요." },
      ],
      taxi: "공항 택시는 '미터 켜기'를 꼭 말하세요. Grab이 요금이 미리 정해져 마음이 편해요." },
    TH: { name: "태국", cur: "THB", police: "191", amb: "1669", fire: "199",
      ride: [
        { n: "Grab", s: "ok", d: "공항·시내 모두 잘 돼요. 수완나품 공항은 지정 승차장에서 만나요." },
        { n: "공항 택시 (공식 카운터)", s: "ok", d: "번호표를 받고 타요. 통행료는 따로 내요." },
        { n: "Bolt", s: "check", d: "도시마다 지원 여부가 달라요. 앱에서 확인해 주세요." },
        { n: "Uber", s: "no", d: "동남아에서는 Grab에 넘기고 철수했어요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "택시는 미터를 켜 달라고 말하세요. 흥정 요금은 비쌀 수 있어요." },
    SG: { name: "싱가포르", cur: "SGD", police: "999", amb: "995", fire: "995",
      ride: [
        { n: "MRT·버스", s: "ok", d: "창이공항은 MRT로 시내까지 바로 가요. 교통카드(ez-link)를 쓰세요." },
        { n: "Grab", s: "ok", d: "공항 픽업 승차장이 따로 있어요. 앱 안내를 따라가세요." },
        { n: "공항 택시", s: "ok", d: "택시 승차장 줄이 길 수 있어요. 심야 할증이 있어요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "공항에서 시내까지 약 20~30분, 20~30싱가포르달러 안팎이에요." },
    MY: { name: "말레이시아", cur: "MYR", police: "999", amb: "999", fire: "999",
      ride: [
        { n: "Grab", s: "ok", d: "공항·시내 모두 잘 돼요. 쿠알라룸푸르 공항은 KLIA Ekspres 기차도 편해요." },
        { n: "공항 기차 (KLIA Ekspres)", s: "ok", d: "쿠알라룸푸르 시내까지 30분이에요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "공항 택시는 쿠폰을 사서 타는 방식이에요. Grab이 더 간단해요." },
    PH: { name: "필리핀", cur: "PHP", police: "911", amb: "911", fire: "911",
      ride: [
        { n: "Grab", s: "ok", d: "세부·마닐라 공항 모두 지정 승차장에서 만나요. 앱에 목적지를 먼저 넣으세요." },
        { n: "공항 택시 (옐로·화이트)", s: "ok", d: "공식 택시만 타세요. 문 앞에 있는 비공식 차량은 피하세요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "세부 공항에서 시내까지 30~40분이에요. 밤늦게는 Grab을 권해요." },
    ID: { name: "인도네시아", cur: "IDR", police: "110", amb: "118", fire: "113",
      ride: [
        { n: "Grab", s: "ok", d: "발리·자카르타에서 잘 돼요. 공항 승차장 안내를 따라가세요." },
        { n: "Gojek", s: "ok", d: "현지 앱이에요. 오토바이·차량 모두 불러요." },
        { n: "Blue Bird 택시", s: "ok", d: "미터를 쓰는 정식 택시예요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "공항 택시는 정식 카운터에서 사세요. Grab이 요금이 미리 나와 편해요." },
    TW: { name: "대만", cur: "TWD", police: "110", amb: "119", fire: "119",
      ride: [
        { n: "MRT·공항철도", s: "ok", d: "타오위안 공항에서 타이베이까지 공항철도로 40분이에요." },
        { n: "Uber", s: "ok", d: "타이베이에서 쓸 수 있어요." },
        { n: "공항 택시", s: "ok", d: "정해진 요금으로 가요. 짐이 많으면 편해요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "타이베이 시내는 MRT와 버스가 싸고 정확해요." },
    HK: { name: "홍콩", cur: "HKD", police: "999", amb: "999", fire: "999",
      ride: [
        { n: "공항철도 (Airport Express)", s: "ok", d: "공항에서 센트럴까지 24분이에요." },
        { n: "Uber", s: "ok", d: "홍콩에서 쓸 수 있어요." },
        { n: "택시", s: "ok", d: "색깔별로 가는 지역이 달라요(빨강=시내)." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "짐이 많으면 공항철도가 편해요. 택시는 통행료를 따로 내요." },
    CN: { name: "중국", cur: "CNY", police: "110", amb: "120", fire: "119",
      ride: [
        { n: "디디추싱(DiDi)", s: "ok", d: "중국에서 가장 흔한 호출 앱이에요. 중국어 앱으로 설치해야 해요." },
        { n: "지하철·공항철도", s: "ok", d: "상하이·베이징은 공항철도가 빨라요." },
        { n: "Uber·Grab", s: "no", d: "중국에서는 쓸 수 없어요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "택시는 미터를 켜요. 목적지를 중국어로 보여 주세요." },
    GU: { name: "괌", cur: "USD", police: "911", amb: "911", fire: "911",
      ride: [
        { n: "호텔 셔틀·공항 셔틀", s: "ok", d: "대부분 호텔이 공항 셔틀을 운영해요. 예약 때 확인하세요." },
        { n: "Uber", s: "ok", d: "괌에서 쓸 수 있어요. 다만 차가 많지 않아 대기 시간이 길 수 있어요." },
        { n: "택시", s: "ok", d: "공항 택시 승차장에서 타요." },
        { n: "카카오T·Grab", s: "no", d: "괌에서는 쓰지 않아요." },
      ],
      taxi: "밤늦게 도착하면 호텔 셔틀을 미리 예약하는 게 안전해요." },
    MP: { name: "사이판", cur: "USD", police: "911", amb: "911", fire: "911",
      ride: [
        { n: "호텔 셔틀", s: "ok", d: "대부분 호텔이 공항 픽업을 해 줘요. 예약 확인서에서 확인하세요." },
        { n: "공항 택시", s: "ok", d: "차가 많지 않아 미리 예약하는 편이 좋아요." },
        { n: "Uber·Grab", s: "no", d: "사이판에서는 쓰지 않아요." },
      ],
      taxi: "렌터카가 편한 곳이에요. 공항에서 바로 빌릴 수 있어요." },
    US: { name: "미국", cur: "USD", police: "911", amb: "911", fire: "911",
      ride: [
        { n: "우버·리프트", s: "ok", d: "공항 지정 승차장에서 만나요. 앱에 터미널을 넣으세요." },
        { n: "공항철도·버스", s: "ok", d: "도시마다 달라요. 짐이 많으면 우버가 편해요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "팁(15~20%)이 따로 있어요. 요금에 미리 넣어 두세요." },
    CA: { name: "캐나다", cur: "CAD", police: "911", amb: "911", fire: "911",
      ride: [
        { n: "우버", s: "ok", d: "밴쿠버 공항에서 시내까지 30분 안팎이에요." },
        { n: "공항철도 (Canada Line)", s: "ok", d: "밴쿠버는 공항철도가 편해요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "팁이 따로 있어요. 카드 결제하면 팁 화면이 나와요." },
    FR: { name: "프랑스", cur: "EUR", police: "112", amb: "112", fire: "112",
      ride: [
        { n: "RER·지하철", s: "ok", d: "파리 샤를드골에서 시내까지 RER B로 35분이에요." },
        { n: "우버·Bolt", s: "ok", d: "공항 지정 승차장에서 만나요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "택시는 정식 승차장에서만 타세요. 공항→시내 50~70유로 안팎이에요." },
    GB: { name: "영국", cur: "GBP", police: "999", amb: "999", fire: "999",
      ride: [
        { n: "히드로 익스프레스·지하철", s: "ok", d: "히드로에서 패딩턴까지 15분이에요." },
        { n: "우버·Bolt", s: "ok", d: "공항 승차장 안내를 따라가세요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "블랙캡 택시는 비싸요. 지하철이 빠르고 싸요." },
    IT: { name: "이탈리아", cur: "EUR", police: "112", amb: "118", fire: "115",
      ride: [
        { n: "공항 기차 (레오나르도 익스프레스)", s: "ok", d: "로마 피우미치노에서 테르미니역까지 32분이에요." },
        { n: "우버·택시", s: "ok", d: "공식 택시 승차장에서 타세요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "택시는 정해진 요금이 있어요. 출발 전에 금액을 확인하세요." },
    ES: { name: "스페인", cur: "EUR", police: "112", amb: "112", fire: "112",
      ride: [
        { n: "지하철·공항버스", s: "ok", d: "바르셀로나 공항버스는 광장까지 바로 가요." },
        { n: "우버·Bolt·Cabify", s: "ok", d: "도시마다 조금 달라요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "짐이 많으면 공항버스가 편해요." },
    CH: { name: "스위스", cur: "CHF", police: "117", amb: "144", fire: "118",
      ride: [
        { n: "기차 (SBB)", s: "ok", d: "공항에서 바로 기차역이에요. 여러 번 타면 스위스 트래블 패스를 먼저 알아보세요." },
        { n: "트램·버스", s: "ok", d: "도시 안은 트램이 촘촘해요. 같은 표로 버스도 타요." },
        { n: "Uber", s: "part", d: "취리히·제네바에서만 돼요. 값이 비싼 편이에요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "택시는 비싸요. 공항에서 시내는 기차가 제일 빨라요." },
    CZ: { name: "체코", cur: "CZK", police: "112", amb: "112", fire: "112",
      ride: [
        { n: "공항버스·지하철", s: "ok", d: "프라하 공항버스가 지하철역까지 데려다줘요." },
        { n: "우버·Bolt", s: "ok", d: "공항 승차장에서 만나요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "환전은 공항보다 시내가 유리해요. 카드가 잘 돼요." },
    HU: { name: "헝가리", cur: "HUF", police: "112", amb: "104", fire: "105",
      ride: [
        { n: "100E 공항버스", s: "ok", d: "공항에서 시내 중심까지 40분이에요. 공항 전용 표를 따로 사요." },
        { n: "지하철·트램", s: "ok", d: "시내는 지하철과 트램으로 거의 다 갈 수 있어요. 표는 타기 전에 찍어요." },
        { n: "Bolt", s: "ok", d: "택시보다 값이 미리 정해져 편해요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "공항 택시는 정식 승차장에서 타세요. 값이 미리 정해진 픽업이 편해요." },
    AT: { name: "오스트리아", cur: "EUR", police: "112", amb: "144", fire: "122",
      ride: [
        { n: "S7 기차·공항버스", s: "ok", d: "비엔나 공항에서 시내까지 S7 기차로 30분이에요." },
        { n: "U-Bahn·트램", s: "ok", d: "시내는 지하철·트램·버스가 한 표로 이어져요. 타기 전에 찍어요." },
        { n: "우버·Bolt", s: "ok", d: "택시보다 값이 미리 나와요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "공항 택시는 40유로 안팎이에요. 기차가 빠르고 싸요." },
    TR: { name: "튀르키예", cur: "TRY", police: "112", amb: "112", fire: "112",
      ride: [
        { n: "우버·BiTaksi", s: "ok", d: "이스탄불 공항에서 시내까지 40~60분이에요." },
        { n: "공항버스(Havaist)", s: "ok", d: "큰 짐이 있으면 편해요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "택시 요금 흥정이 있을 수 있어요. 우버를 권해요." },
    AE: { name: "아랍에미리트", cur: "AED", police: "999", amb: "998", fire: "997",
      ride: [
        { n: "Careem(우버 계열)", s: "ok", d: "두바이에서 가장 편해요." },
        { n: "지하철·공항철도", s: "ok", d: "두바이 메트로가 공항과 연결돼요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "택시는 미터를 켜요. 카드 결제도 돼요." },
    AU: { name: "호주", cur: "AUD", police: "000", amb: "000", fire: "000",
      ride: [
        { n: "우버·DiDi", s: "ok", d: "공항 지정 승차장에서 만나요." },
        { n: "공항철도·버스", s: "ok", d: "시드니는 공항철도가 시내까지 13분이에요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "공항 통행료가 따로 붙어요. 요금에 포함되는지 확인하세요." },
    NZ: { name: "뉴질랜드", cur: "NZD", police: "111", amb: "111", fire: "111",
      ride: [
        { n: "우버", s: "ok", d: "오클랜드 공항에서 시내까지 30분 안팎이에요." },
        { n: "공항버스(SkyBus)", s: "ok", d: "시내 주요 지점에 서요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "공항버스가 저렴해요." },
    MN: { name: "몽골", cur: "MNT", police: "101", amb: "103", fire: "101",
      ride: [
        { n: "공항 셔틀·택시", s: "ok", d: "울란바토르 공항에서 시내까지 40분 안팎이에요." },
        { n: "우버·Grab", s: "check", d: "지원이 넓지 않아요. 호텔에 픽업을 부탁하는 게 확실해요." },
        { n: "카카오T", s: "no", d: "국내 전용이에요." },
      ],
      taxi: "호텔 픽업을 미리 예약하는 게 가장 안전해요." },
  };

  function country(c) { return COUNTRY[c] || COUNTRY.US; }

  /* ------------------------------------------------------------- 현지어 카드
     5문장 × 8개 언어. 알레르기 문장은 사용자가 적은 것만 {x} 자리에 넣는다. */
  var PHRASES = [
    { id: "hotel", ko: "숙소로 데려다 주세요", t: {
      en: "Please take me to my hotel.", ja: "ホテルまで連れて行ってください。",
      vi: "Làm ơn đưa tôi đến khách sạn.", th: "กรุณาพาไปที่โรงแรมของฉัน",
      es: "Lléveme a mi hotel, por favor.", zh: "请带我去我的酒店。",
      fr: "Emmenez-moi à mon hôtel, s'il vous plaît.", id: "Tolong antar saya ke hotel.",
      it: "Mi porti al mio hotel, per favore." } },
    { id: "resv", ko: "제 예약을 확인해 주세요", t: {
      en: "Please check my reservation.", ja: "予約を確認してください。",
      vi: "Vui lòng kiểm tra đặt phòng của tôi.", th: "กรุณาตรวจสอบการจองของฉัน",
      es: "Por favor, confirme mi reserva.", zh: "请确认我的预订。",
      fr: "Vérifiez ma réservation, s'il vous plaît.", id: "Tolong periksa reservasi saya.",
      it: "Controlli la mia prenotazione, per favore." } },
    { id: "way", ko: "이곳으로 가려면 어디로 가야 하나요?", t: {
      en: "How do I get to this place?", ja: "ここへはどう行けばいいですか？",
      vi: "Tôi đi đến chỗ này bằng cách nào?", th: "ไปที่นี่อย่างไรคะ/ครับ",
      es: "¿Cómo llego a este lugar?", zh: "请问这个地方怎么走？",
      fr: "Comment aller à cet endroit ?", id: "Bagaimana cara ke tempat ini?",
      it: "Come arrivo in questo posto?" } },
    { id: "help", ko: "도움이 필요해요", t: {
      en: "I need help.", ja: "助けてください。",
      vi: "Tôi cần giúp đỡ.", th: "ฉันต้องการความช่วยเหลือ",
      es: "Necesito ayuda.", zh: "我需要帮助。",
      fr: "J'ai besoin d'aide.", id: "Saya butuh bantuan.",
      it: "Ho bisogno di aiuto." } },
    { id: "allergy", ko: "음식 알레르기가 있어요", t: {
      en: "I am allergic to {x}. Please don't put {x} in my food.", ja: "{x}のアレルギーがあります。料理に{x}を入れないでください。",
      vi: "Tôi bị dị ứng với {x}. Xin đừng cho {x} vào món ăn.", th: "ฉันแพ้{x} กรุณาอย่าใส่{x}ในอาหาร",
      es: "Soy alérgico/a a {x}. Por favor, sin {x}.", zh: "我对{x}过敏，请不要放{x}。",
      fr: "Je suis allergique à {x}. Sans {x}, s'il vous plaît.", id: "Saya alergi {x}. Tolong jangan pakai {x}.",
      it: "Sono allergico/a a {x}. Per favore, senza {x}." } },
  ];
  var LNAME = { en: "영어", ja: "일본어", vi: "베트남어", th: "태국어", es: "스페인어", zh: "중국어", fr: "프랑스어", id: "인도네시아어", it: "이탈리아어", ko: "한국어" };
  var SCODE = { en: "en-US", ja: "ja-JP", vi: "vi-VN", th: "th-TH", es: "es-ES", zh: "zh-CN", fr: "fr-FR", id: "id-ID", it: "it-IT", ko: "ko-KR" };

  /* ------------------------------------------------------- 따라가기 13단계 */
  var STEPS = [
    { ic: "🏠", t: "집에서 출발", where: "현관 → 공항으로 가는 차·버스·기차", prep: "여권, 항공권(휴대폰), 지갑, 휴대폰 충전", show: "없어요. 여권은 가방에 넣어 두세요", tip: "비행기 출발 3시간 전까지 공항에 닿도록 집에서 나가요." },
    { ic: "🛫", t: "공항 도착", where: "출국장이 있는 층 (국제선 출발층)", prep: "여권, 항공권 예약 확인서", show: "여권", tip: "공항 전광판에서 내 항공사 이름과 출발 시각을 먼저 찾으세요." },
    { ic: "🧾", t: "항공사 수속 (체크인)", where: "내 항공사 카운터 (전광판에 번호가 있어요)", prep: "여권, 예약한 이름과 같은 이름", show: "여권", tip: "짐을 맡기면서 좌석과 탑승구를 같이 확인해 두세요." },
    { ic: "🧳", t: "수하물 맡기기", where: "항공사 카운터에서 그대로", prep: "가방 무게 확인 (항공사 기준)", show: "여권, 예약 확인서", tip: "보조배터리·배터리는 위탁 수하물에 넣으면 안 돼요. 기내 가방에 넣으세요." },
    { ic: "🛂", t: "보안검색·출국심사", where: "보안검색대 → 출국심사 창구", prep: "여권, 탑승권. 액체류는 1L 비닐봉지에", show: "여권, 탑승권", tip: "줄이 길어요. 탑승 40분 전에는 통과해 있도록 서두르세요." },
    { ic: "🖥️", t: "탑승구 확인", where: "전광판에서 내 항공편 탑승구 번호", prep: "탑승권, 여권 (손에 들고)", show: "탑승권", tip: "탑승구는 바뀔 수 있어요. 공항 전광판과 항공사 앱을 꼭 다시 보세요." },
    { ic: "✈️", t: "탑승", where: "탑승구 줄 → 비행기", prep: "탑승권, 여권. 기내 가방은 머리 위 선반에", show: "탑승권", tip: "탑승은 출발 20~30분 전에 닫혀요. 늦으면 못 타요." },
    { ic: "🛬", t: "목적지 공항 도착", where: "비행기에서 내려 '입국(Arrivals)' 표지를 따라가기", prep: "여권, 입국 신고서(기내에서 받아 미리 쓰세요)", show: "여권", tip: "환승(경유)이라면 'Transfer' 표지를 따라가세요. 짐을 다시 맡겨야 하는지 안내를 확인하세요." },
    { ic: "🛃", t: "입국심사", where: "입국심사(Immigration) 창구", prep: "여권, 도착 카드·입국 신고서", show: "여권", tip: "지문·얼굴 촬영을 할 수 있어요. 줄이 길면 30분 넘게 걸려요." },
    { ic: "🎒", t: "수하물 찾기", where: "수하물 찾는 곳 (내 항공편 번호 전광판)", prep: "캐리어 색·모양 기억해 두기", show: "수하물표(가방에 붙은 스티커)", tip: "가방이 안 나오면 그 자리에서 항공사 직원에게 수하물표를 보여 주세요." },
    { ic: "🚦", t: "세관", where: "세관 (Nothing to declare / 신고 없음)", prep: "신고할 물건이 있는지 확인", show: "여권 (요청할 때만)", tip: "음식물·식물은 반입이 안 되는 것이 많아요. 신고할 게 없으면 그냥 지나가면 돼요." },
    { ic: "🚕", t: "픽업 차량 만나기", where: "도착장(Arrivals) 나가서 기사님이 기다리는 곳", prep: "예약 확인서, 숙소 주소(현지어)", show: "예약 확인서, 이름표", tip: "예약이 없으면 공항 택시 승차장이나 그랩 승차장으로 가세요." },
    { ic: "🏨", t: "숙소 체크인", where: "호텔 프런트 (로비)", prep: "여권, 예약 확인서, 결제 카드", show: "여권, 예약 확인서", tip: "체크인 시간보다 일러도 짐을 맡아 줘요. 보증금을 카드로 잡아 둘 수 있어요." },
  ];

  /* ==========================================================================
     저장 — 해외 전용 자료만 따로 담는다. 앱의 easyTrip.v1 은 절대 덮어쓰지 않는다.
     ========================================================================== */
  function loadAll() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { o = null; }
    if (!o || typeof o !== "object") o = {};
    if (!o.trips || typeof o.trips !== "object") o.trips = {};
    if (!o.fx) o.fx = null;
    return o;
  }
  var DB = loadAll();
  var saveTimer = 0;
  function saveNow() {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {}
  }
  function saveSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = 0; saveNow(); }, 250);
  }

  function S() {
    var b = window.BKTRIP;
    try { return b && b.state ? b.state() : null; } catch (e) { return null; }
  }

  /* 지금 여행의 해외 자료 칸 — 여행지 하나에 하나.
     날짜나 숙박일수를 바꿔도 이미 적어 둔 숙소·픽업·경비·예약이 지워지지 않게 한다.
     (사용자 지시: 언제나 마지막 수정 데이터는 그대로 저장·유지) */
  function recKey(s) {
    if (!s || !s.dest) return "";
    return "ov|" + String(s.dest);
  }
  function blankRec() {
    return {
      p: null, transfers: [], expenses: [], bookings: [],
      guide: { step: 0, done: {}, tts: false },
      savedAt: 0,
    };
  }
  function rec(opts) {
    var s = S();
    if (!s || s.region !== "overseas" || !s.dest) return null;
    var k = recKey(s);
    var r = DB.trips[k];
    if (!r) {
      // 예전 판(여행지|숙박일수)으로 저장해 둔 자료가 있으면 그대로 이어받는다
      var legacy = null;
      Object.keys(DB.trips).forEach(function (kk) {
        if (!legacy && kk.indexOf(String(s.dest) + "|") === 0) legacy = kk;
      });
      if (legacy) {
        r = DB.trips[legacy];
        DB.trips[k] = r;
        try { delete DB.trips[legacy]; saveNow(); } catch (e) {}
      }
    }
    if (!r) {
      if (!(opts && opts.create)) return null;
      r = blankRec();
      DB.trips[k] = r;
    }
    ["transfers", "expenses", "bookings"].forEach(function (f) {
      if (!Array.isArray(r[f])) r[f] = [];
    });
    if (!r.guide || typeof r.guide !== "object") r.guide = { step: 0, done: {}, tts: false };
    if (!r.guide.done || typeof r.guide.done !== "object") r.guide.done = {};
    r.p = planOf(s, r.p);
    return r;
  }
  function planOf(s, cur) {
    var p = cur && typeof cur === "object" ? cur : {};
    var o = {
      type: p.type === "redeye" ? "redeye" : "std",
      dep: p.dep || (s && s.airport) || "ICN",
      arr: p.arr || defaultArrAirport((s && s.dest) || ""),
      outTime: p.outTime || "08:30",
      retTime: p.retTime || (p.type === "redeye" ? "23:30" : "18:00"),
      adults: num(p.adults, s ? num(s.pax, 2) : 2),
      children: num(p.children, 0),
      infants: num(p.infants, 0),
      elderly: !!p.elderly,
      transfer: !!p.transfer,
      walk: p.walk || "보통",
      budgetTotal: p.budgetTotal == null ? "" : String(p.budgetTotal),
      budgetPer: p.budgetPer == null ? "" : String(p.budgetPer),
      hotel: {
        name: (p.hotel && p.hotel.name) || "",
        addr: (p.hotel && p.hotel.addr) || "",
        phone: (p.hotel && p.hotel.phone) || "",
        checkin: (p.hotel && p.hotel.checkin) || "15:00",
        checkout: (p.hotel && p.hotel.checkout) || "11:00",
      },
      style: p.style || (s && s.style) || "휴양·힐링",
      arriveBuffer: num(p.arriveBuffer, 60),
      transferMin: num(p.transferMin, 40),
      members: Array.isArray(p.members) && p.members.length ? p.members.slice() : [],
      insurance: p.insurance || { name: "", tel: "" },
      companionTel: p.companionTel || "",
      allergy: p.allergy || "",
      updated: num(p.updated, 0),
    };
    if (!o.adults) o.adults = 1;
    return o;
  }
  function cityAirports(dest) {
    var d = String(dest || "");
    if (CITY[d] && CITY[d].length) return CITY[d];
    var hit = [];
    Object.keys(CITY).forEach(function (k) {
      if (!hit.length && (d.indexOf(k) >= 0 || k.indexOf(d) >= 0)) hit = CITY[k];
    });
    return hit;
  }
  function defaultArrAirport(dest) {
    var list = cityAirports(dest);
    return list.length ? list[0] : "";
  }
  function depAir(s) {
    var p = rec();
    var code = (p && p.p.dep) || (s && s.airport) || "ICN";
    return AP[code] || AP.ICN;
  }
  function arrAir(s) {
    var p = rec();
    var code = (p && p.p.arr) || defaultArrAirport((s && s.dest) || "");
    return AP[code] || AP[defaultArrAirport((s && s.dest) || "")] || AP.DAD;
  }
  function totalDays(s) {
    var p = rec();
    var n = Math.max(0, num(s && s.nights));
    if (p && p.p.type === "redeye") return n + 2;
    return n + 1;
  }
  function members(s) {
    var r = rec({ create: true });
    if (!r) return ["나"];
    var p = r.p;
    if (!p.members || !p.members.length) {
      var n = Math.max(1, num(p.adults, 1) + num(p.children, 0));
      var arr = ["나"];
      for (var i = 1; i < n; i++) arr.push("동행" + i);
      p.members = arr;
    }
    return p.members;
  }
  function paxAll(r) {
    return Math.max(1, num(r.p.adults, 1) + num(r.p.children, 0));
  }

  /* ------------------------------------------------------------- 시간대 계산 */
  var TZ_FALLBACK = {
    "Asia/Seoul": 540, "Asia/Tokyo": 540, "Asia/Ho_Chi_Minh": 420, "Asia/Bangkok": 420,
    "Asia/Singapore": 480, "Asia/Kuala_Lumpur": 480, "Asia/Makassar": 480, "Asia/Jakarta": 420,
    "Asia/Manila": 480, "Asia/Taipei": 480, "Asia/Hong_Kong": 480, "Asia/Macau": 480,
    "Asia/Shanghai": 480, "Pacific/Guam": 600, "Pacific/Saipan": 600, "Pacific/Honolulu": -600,
    "America/New_York": -300, "America/Los_Angeles": -480, "America/Vancouver": -480,
    "Europe/Paris": 60, "Europe/London": 0, "Europe/Rome": 60, "Europe/Madrid": 60,
    "Europe/Prague": 60, "Europe/Budapest": 60, "Europe/Vienna": 60, "Europe/Istanbul": 180, "Asia/Dubai": 240, "Australia/Sydney": 660,
    "Australia/Melbourne": 660, "Australia/Brisbane": 600, "Pacific/Auckland": 780,
    "Asia/Ulaanbaatar": 480,
  };
  function tzOff(tz, utcMs) {
    try {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(new Date(utcMs));
      var nm = "";
      for (var i = 0; i < parts.length; i++) if (parts[i].type === "timeZoneName") nm = parts[i].value;
      var m = nm.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
      if (!m) return 0;
      var v = num(m[2]) * 60 + num(m[3]);
      return m[1] === "-" ? -v : v;
    } catch (e) {
      return num(TZ_FALLBACK[tz], 0);
    }
  }
  function offAt(tz, ymdStr) {
    var p = String(ymdStr).split("-").map(Number);
    return tzOff(tz, Date.UTC(p[0], p[1] - 1, p[2], 12, 0));
  }

  /* --------------------------------------------------------------- 일정 계산 */
  function startYmd(s, p) {
    return s && s.date ? s.date : addDaysStr(todayStr(), 14);
  }
  function computeTrip(s, r) {
    var p = r.p;
    var dep = AP[p.dep] || AP.ICN;
    var arrKnown = !!(p.arr && AP[p.arr]);
    var arr = AP[p.arr] || AP[defaultArrAirport(s.dest)] || AP.DAD;
    var nights = Math.max(0, num(s.nights));
    var start = startYmd(s, p);
    var outDepOff = offAt(dep.tz, start);
    var outArrOff = offAt(arr.tz, start);
    var flight = flightMin(dep.code, arr.code);
    var depUtc = localMs(start, p.outTime, outDepOff);
    var arrUtc = depUtc + flight * 60000;
    var arrWall = wallOf(arrUtc, outArrOff);
    var hotelMin = arrWall.min + num(p.arriveBuffer) + num(p.transferMin);
    var hotelYmd = arrWall.ymd;
    if (hotelMin >= 1440) { hotelYmd = addDaysStr(hotelYmd, 1); hotelMin -= 1440; }

    // 귀국: 보통은 마지막 날, 기내 1박은 마지막 하루 전 밤에 출발
    var retLocalYmd = p.type === "redeye" ? addDaysStr(start, Math.max(1, nights)) : addDaysStr(start, Math.max(1, nights));
    var retDepOff = offAt(arr.tz, retLocalYmd);
    var retDepUtc = localMs(retLocalYmd, p.retTime, retDepOff);
    var retArrUtc = retDepUtc + flight * 60000;
    var retWall = wallOf(retArrUtc, outDepOff);
    var days = Math.max(p.type === "redeye" ? 3 : 2, totalDays(s));

    // 현지 시각 기준 날짜 차이(출발일 대비)
    var arrDayIdx = Math.max(0, diffDays(start, arrWall.ymd));
    var retDayIdx = Math.max(0, diffDays(start, retWall.ymd));

    return {
      dep: dep, arr: arr, arrKnown: arrKnown, nights: nights, start: start, days: days,
      flight: flight, diffMin: outArrOff - outDepOff,
      depUtc: depUtc, depHm: p.outTime, outDepOff: outDepOff,
      arrUtc: arrUtc, arrYmd: arrWall.ymd, arrMin: arrWall.min, arrHm: arrWall.hm,
      arrDayIdx: arrDayIdx,
      hotelYmd: hotelYmd, hotelMin: hotelMin, hotelHm: hhmm(hotelMin),
      retLocalYmd: retLocalYmd, retHm: p.retTime,
      retArrYmd: retWall.ymd, retArrMin: retWall.min, retArrHm: retWall.hm,
      retDayIdx: retDayIdx,
      arriveBuffer: num(p.arriveBuffer), transferMin: num(p.transferMin),
    };
  }

  function fmtDiff(mins) {
    var m = Math.abs(num(mins));
    var h = Math.floor(m / 60), mm = m % 60;
    return (h ? h + "시간" : "") + (mm ? " " + mm + "분" : "") || "0분";
  }
  function diffLabel(diffMin) {
    if (!diffMin) return "시차 없음";
    return (diffMin > 0 ? "+" : "-") + fmtDiff(diffMin);
  }
  /* "시차 +1시간" · "시차 없음" — '시차 시차 없음'처럼 겹쳐 쓰지 않게 */
  function diffPhrase(diffMin) {
    return diffMin ? "시차 " + diffLabel(diffMin) : "시차 없음";
  }
  function wd(ymdStr) {
    var p = String(ymdStr).split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return ["일", "월", "화", "수", "목", "금", "토"][d.getUTCDay()];
  }

  /* 공항으로 가거나 집으로 돌아오는 줄 — 이 줄은 마지막 날에만 있어야 한다.
     (기본 코스 3일치를 4·5일로 늘리면 3일차의 '공항으로'가 중간에 끼는 문제 방지)
     '공항 도착 · 내 항공사 찾기'(여행 첫날 출발 공항에 닿는 줄)는 귀국 줄이 아니다. */
  function isReturnLine(h) {
    var s = String(h || "");
    if (/도착/.test(s) && !/한국 도착|인천공항 도착|집 도착/.test(s)) return false;
    return /공항으로|집으로|집 도착|귀국|귀가|한국 도착|인천공항 도착/.test(s);
  }

  /* 기본 일정 — 비행·입국·이동 시간을 실제 계산값으로 채운다.
     1일차는 공항에서 시작하고, 중간 날은 여행지 기본 코스를 쓰며,
     마지막 날은 출국 시간에서 거꾸로 계산한다. (중간에 공항 가는 오류 없음) */
  function buildDays(s, r) {
    var c = computeTrip(s, r);
    var p = r.p;
    var out = [];
    var destDays = safeDestDays(s.dest);
    var indoor = INDOOR[s.dest] || INDOOR.__;

    /* 1일차 */
    var d1 = [];
    var depMin = toMin(p.outTime);
    d1.push(it(depMin - 180, "집에서 출발", "공항에는 비행기 출발 3시간 전까지 도착해요", ""));
    d1.push(it(depMin - 150, "공항 도착 · 내 항공사 찾기", c.dep.nm + " " + c.dep.code, ""));
    d1.push(it(depMin - 120, "항공사 수속(체크인)", "여권과 예약 확인서를 보여 주세요", c.dep.nm));
    d1.push(it(depMin - 90, "수하물 맡기기", "무게 기준은 항공사 예약 확인서에서 확인", ""));
    d1.push(it(depMin - 60, "보안검색 · 출국심사", "액체류는 1L 비닐봉지에 넣어요", ""));
    d1.push(it(depMin - 35, "탑승구 확인", "전광판·항공사 앱에서 최신 탑승구를 먼저 확인하세요", c.dep.nm));
    d1.push(it(depMin, "탑승 · 출발", c.dep.nm + " → " + c.arr.nm + " · 비행 약 " + hmText(c.flight), c.dep.nm));
    var arr = c.arrMin;
    d1.push(it(arr, "도착 (현지 시각)", c.arr.nm + " · " + diffPhrase(c.diffMin), c.arr.nm, "mint"));
    d1.push(it(arr + 20, "입국심사", "여권과 입국 신고서를 준비하세요", ""));
    var bag = arr + Math.max(30, Math.round(num(p.arriveBuffer) * 0.5));
    d1.push(it(bag, "수하물 찾기 · 세관", "내 항공편 번호를 전광판에서 확인", ""));
    var pick = arr + num(p.arriveBuffer);
    var tr = pickupFor(r, "in");
    if (tr) {
      d1.push(it(pick, "픽업 차량 만나기", (tr.company || "예약 차량") + " · " + (tr.meetAt || (tr.meet ? "이름표 마중" : "도착장에서 기사님을 만나요")) + (tr.phone ? " · " + tr.phone : ""), c.arr.nm, "coral"));
    } else {
      d1.push(it(pick, "공항에서 숙소로 이동", "택시·그랩 승차장 또는 공항철도 · 약 " + num(p.transferMin) + "분", c.arr.nm));
    }
    var hmin = c.hotelMin;
    if (toMin(p.hotel.checkin) > hmin) {
      d1.push(it(hmin, "숙소에 짐 맡기기", "체크인 전이라 짐만 맡아요 (체크인 " + p.hotel.checkin + ")", p.hotel.name || "숙소"));
      d1.push(it(toMin(p.hotel.checkin), "숙소 체크인", p.hotel.name || "", p.hotel.name || "숙소", "mint"));
    } else {
      d1.push(it(hmin, "숙소 체크인", p.hotel.name || "여권을 보여 주세요", p.hotel.name || "숙소", "mint"));
    }
    d1.push(it(Math.max(hmin + 90, 18 * 60), "숙소 근처 저녁", styleDinner(p.style), ""));
    out.push({ no: 1, ymd: c.arrYmd, items: d1, note: "현지 시각 기준이에요. 비행시간 " + hmText(c.flight) + " · " + diffPhrase(c.diffMin), indoor: indoor });

    /* 중간 날 (관광하는 날) — 기내 1박이면 마지막 하루 전날 밤에 비행기를 탄다 */
    var prepDay = p.type === "redeye" ? c.days - 1 : c.days; // 체크아웃·출국 준비를 하는 날 번호
    for (var d = 2; d < prepDay; d++) {
      var ymd = addDaysStr(c.start, d - 1);
      /* 기본 코스보다 긴 여행이면 남는 날은 여유 일정으로 — 같은 코스가 두 번 나오지 않게 */
      var base = d - 1 < destDays.length ? destDays[d - 1] : null;
      var items = [];
      if (base && base.items && base.items.length) {
        base.items.forEach(function (x) {
          if (!x || !x.h) return;
          if (isReturnLine(x.h)) return; // 중간 날에는 공항·귀국 줄을 넣지 않는다
          items.push({ t: x.time || "", title: x.h, note: x.d || "", at: x.at || "", c: x.c || "", map: x.at || "" });
        });
      } else {
        /* 기본 코스가 모자란 날 — 같은 코스를 또 쓰지 않고 여유 일정으로 */
        items.push(it(10 * 60, styleSpot(p.style), "오늘은 한 곳만 천천히", s.dest));
        items.push(it(13 * 60, "점심", "사람이 많은 집이 맛집이에요", s.dest));
        items.push(it(15 * 60 + 30, "동네 카페에서 쉬기", "한 곳에 오래 머물러요", s.dest));
        items.push(it(19 * 60, "저녁", styleDinner(p.style), ""));
      }
      /* 아침 인사는 그날 가장 이른 일정보다 30분 앞에 — 시간 순서가 뒤집히지 않게 */
      var earliest = items.length ? toMin(items[0].t) : 10 * 60;
      items.forEach(function (x) { earliest = Math.min(earliest, toMin(x.t)); });
      items.push(it(Math.max(6 * 60 + 30, Math.min(8 * 60 + 30, earliest - 30)), "아침 · 숙소에서 나서기", "오늘 갈 곳을 지도에 미리 찍어 두세요", ""));
      items.push(it(21 * 60, "숙소로 돌아와 쉬기", "내일 짐도 조금 정리해요", p.hotel.name || "숙소", "mint"));
      items.sort(function (a, b) { return String(a.t).localeCompare(String(b.t)); });
      out.push({ no: d, ymd: ymd, items: items, note: "", indoor: indoor });
    }

    /* 체크아웃하고 출국하는 날 (기내 1박이면 이날 밤 비행기) */
    var retDepMin = toMin(p.retTime);
    var leaveHotel = retDepMin - 180 - num(p.transferMin);
    if (leaveHotel < 0) leaveHotel += 1440;
    var ld = [];
    var checkOut = toMin(p.hotel.checkout) || 11 * 60;
    ld.push(it(Math.min(checkOut, leaveHotel - 60), "체크아웃 · 짐 정리", "여권·충전기·지갑을 마지막으로 확인", p.hotel.name || "숙소", "coral"));
    if (leaveHotel - checkOut > 120) {
      ld.push(it(checkOut + 60, "마지막 쇼핑 · 기념품", "면세 한도와 액체류 규정을 확인하세요", s.dest));
      ld.push(it(checkOut + 150, "점심", "", s.dest));
      if (leaveHotel - checkOut > 330) ld.push(it(Math.max(checkOut + 240, leaveHotel - 90), "숙소 근처에서 쉬기", "공항 가기 전에 짐을 다시 확인해요", p.hotel.name || "숙소"));
    }
    ld.push(it(leaveHotel, "숙소에서 공항으로 출발", "약 " + num(p.transferMin) + "분 걸려요", c.arr.nm, "coral"));
    ld.push(it(retDepMin - 180, "공항 도착 (출발 3시간 전)", "국제선은 2.5~3시간 전 도착을 권해요", c.arr.nm));
    ld.push(it(retDepMin - 155, "항공사 수속 · 수하물 맡기기", "무게 기준은 항공사 예약 확인서에서 확인", ""));
    ld.push(it(retDepMin - 100, "보안검색 · 출국심사", "면세점에서 산 액체류는 기내 가방에", ""));
    ld.push(it(retDepMin - 40, "탑승구 확인", "전광판에서 최신 탑승구를 확인", c.arr.nm));
    ld.push(it(retDepMin, "탑승 · 귀국 출발" + (p.type === "redeye" ? " (기내에서 1박)" : ""), c.arr.nm + " → " + c.dep.nm + " · 비행 약 " + hmText(c.flight), c.arr.nm));
    if (p.type !== "redeye") {
      ld.push(it(c.retArrMin, "한국 도착 (한국 시각)", c.dep.nm + " · 입국심사·수하물 약 40분" + (c.retArrYmd !== c.retLocalYmd ? " · " + mdKo(c.retArrYmd) + " " + c.retArrHm : ""), c.dep.nm, "mint"));
    }
    out.push({
      no: prepDay, ymd: c.retLocalYmd, items: ld, isReturn: true,
      note: p.type === "redeye" ? "오늘 밤 비행기를 타고 " + dateKo(c.retArrYmd) + " " + c.retArrHm + " 한국에 도착해요." : "",
      indoor: indoor,
    });

    /* 기내 1박 — 다음 날 아침 한국 도착 */
    if (p.type === "redeye") {
      var ad = [
        it(c.retArrMin, "한국 도착 (한국 시각)", c.dep.nm + " · " + dateKo(c.retArrYmd), c.dep.nm, "mint"),
        it(c.retArrMin + 20, "입국심사", "여권을 준비하세요", ""),
        it(c.retArrMin + 45, "수하물 찾기 · 세관", "", ""),
        it(c.retArrMin + 80, "집으로", "공항버스·기차·택시를 미리 정해 두세요", c.dep.nm),
      ];
      out.push({ no: c.days, ymd: c.retArrYmd, items: ad, note: "비행기에서 잔 밤이에요. 물을 조금 마시고 천천히 움직여요.", indoor: indoor, isReturn: true, isArrival: true });
    }

    // 마지막 날(귀국하는 날)에만 공항·귀국 줄이 남도록 한 번 더 걸러 낸다
    out.forEach(function (day, i) {
      if (i === out.length - 1 || day.isReturn) return;
      day.items = (day.items || []).filter(function (x) {
        return x && !isReturnLine(x.title);
      });
    });

    // 날짜·순번 정리
    out.forEach(function (day, i) {
      day.no = i === out.length - 1 ? c.days : i + 1;
      if (i > 0 && i < out.length - 1) day.no = i + 1;
    });
    return { c: c, days: out };
  }
  function it(min, title, note, at, c) {
    var m = ((Math.round(min) % 1440) + 1440) % 1440;
    return { t: hhmm(m), title: title, note: note || "", at: at || "", c: c || "", map: at || "" };
  }
  function toMin(v) {
    var p = String(v || "00:00").split(":").map(Number);
    return num(p[0]) * 60 + num(p[1]);
  }
  function styleDinner(st) {
    if (/맛집/.test(st)) return "현지에서 줄 서는 집 한 곳";
    if (/액티비티/.test(st)) return "가볍게 먹고 일찍 쉬기";
    return "숙소 근처에서 편하게";
  }
  function styleSpot(st) {
    if (/액티비티/.test(st)) return "체험·액티비티 한 가지";
    if (/맛집/.test(st)) return "시장·먹자골목";
    if (/관광/.test(st)) return "대표 관광지 한 곳";
    return "바다·공원에서 쉬기";
  }
  var INDOOR = {
    "다낭": ["롯데마트·빈컴플라자(실내 쇼핑)", "다낭 박물관(참 박물관)", "한시장 지붕 아래 골목"],
    "오키나와": ["츄라우미 수족관(실내 위주)", "이온몰 라이카무", "오키나와 월드(동굴·공연)"],
    "도쿄": ["도쿄 국립박물관", "시부야 스카이 전망대", "긴자·이케부쿠로 대형 쇼핑몰"],
    "방콕": ["아이콘시암", "씨라이프 방콕 수족관", "터미널21 쇼핑몰"],
    "세부": ["SM몰·아얄라몰", "세부 박물관", "호텔 스파·실내 수영장"],
    "싱가포르": ["주얼 창이", "S.E.A. 수족관", "가든즈 바이 더 베이 플라워돔"],
    "타이베이": ["타이베이 101 전망대", "국립고궁박물원", "시먼딩·대형 쇼핑몰"],
    "홍콩": ["IFC몰·타임스퀘어", "홍콩 과학관", "MTR로 연결되는 지하 상가"],
    "괌": ["GPO 아울렛", "괌 프리미엄 아울렛", "호텔 실내 수영장"],
    "파리": ["루브르 박물관", "오르세 미술관", "갤러리 라파예트"],
    "런던": ["대영박물관", "내셔널 갤러리", "코벤트가든 쇼핑"],
    "프라하": ["국립 박물관", "시민회관 카페", "팔라디움 쇼핑몰"],
    "부다페스트": ["중앙시장", "뉴욕 카페", "뢰체이 광장 지하 상가"],
    "비엔나": ["빈 미술사 박물관", "카페 첸트랄", "마리아힐퍼 거리"],
    "__": ["큰 쇼핑몰·마트", "현지 박물관·미술관", "호텔 근처 카페에서 쉬기"],
  };
  function safeDestDays(dest) {
    try {
      var b = window.BKTRIP;
      if (b && b.tripDays) {
        var dd = b.tripDays(dest);
        if (Array.isArray(dd) && dd.length) return dd;
      }
    } catch (e) {}
    return [];
  }
  function pickupFor(r, dir) {
    var list = (r && r.transfers) || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t) continue;
      if (dir === "in" && t.seg === "arrival" && t.status !== "취소") return t;
      if (dir === "out" && t.seg === "depart" && t.status !== "취소") return t;
    }
    return null;
  }

  /* ------------------------------------------------------------- 환율 (실시간)
     open.er-api.com — 키가 필요 없는 공개 API. 실패하면 아래 기준값을 쓰고 그렇게 표시한다. */
  var FX_FALLBACK = {
    KRW: 1, USD: 1320, JPY: 8.6, VND: 0.0524, THB: 39.5, SGD: 980, MYR: 300,
    IDR: 0.084, PHP: 23.2, TWD: 42.4, HKD: 169, MOP: 164, CNY: 186,
    EUR: 1530, GBP: 1770, CHF: 1720, CZK: 62, HUF: 3.9, TRY: 46, AED: 359, AUD: 880, NZD: 810,
    CAD: 960, MNT: 0.39,
  };
  var FX_DATE = "2026-12-11";
  var fxBusy = false;
  function fxState() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(FXKEY) || "null"); } catch (e) {}
    if (!o || !o.rates || typeof o.rates !== "object") {
      return { rates: FX_FALLBACK, src: "기준값(고정)", at: 0, date: FX_DATE };
    }
    return o;
  }
  function rateOf(cur) {
    var st = fxState();
    var r = st.rates && st.rates[cur];
    if (!r) r = FX_FALLBACK[cur] || 1;
    return num(r, 1);
  }
  function fxLabel() {
    var st = fxState();
    var when = st.at ? stampOf(st.at) : st.date;
    if (st.src === "실시간") {
      return "실시간 환율(open.er-api.com) 조회 " + when + " · 카드·ATM 수수료 미포함";
    }
    return "1단위당 원화 · 기준값(확인일 " + (st.date || FX_DATE) + ") · 실시간 조회 실패 · 카드·ATM 수수료 미포함";
  }
  function fetchFx(force) {
    var st = fxState();
    if (fxBusy) return;
    if (!force && st.at && Date.now() - st.at < 6 * 3600 * 1000) return;
    fxBusy = true;
    fetch("https://open.er-api.com/v6/latest/KRW", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        fxBusy = false;
        if (!j || !j.rates) return;
        var rates = { KRW: 1 };
        Object.keys(FX_FALLBACK).forEach(function (c) {
          if (c === "KRW") return;
          var v = j.rates[c];
          if (v) rates[c] = 1 / v;
        });
        var out = { rates: rates, src: "실시간", at: Date.now(), date: todayStr() };
        try { localStorage.setItem(FXKEY, JSON.stringify(out)); } catch (e) {}
        DB.fx = out;
        paintFxLine();
      })
      .catch(function () { fxBusy = false; });
  }
  function won(v) {
    var n = Math.round(num(v));
    return n.toLocaleString("ko-KR") + "원";
  }
  function rateText(cur) {
    var r = rateOf(cur);
    if (!r) return "-";
    if (r < 0.1) return (Math.round(r * 1000000) / 1000000).toLocaleString("ko-KR") + "원";
    if (r < 10) return (Math.round(r * 100) / 100).toLocaleString("ko-KR") + "원";
    return won(r);
  }
  function money(v, cur) {
    var d = { JPY: 0, VND: 0, IDR: 0, KRW: 0, THB: 0, PHP: 0, TWD: 0, MOP: 0, MNT: 0, CZK: 0, HUF: 0 }[cur] == null ? 2 : 0;
    var n = Number(v) || 0;
    var s = d === 0 ? Math.round(n).toLocaleString("ko-KR") : n.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return s + " " + ({ KRW: "원", USD: "$", JPY: "엔", VND: "동", THB: "밧", SGD: "싱가포르달러", MYR: "링깃", IDR: "루피아", PHP: "페소", TWD: "타이완달러", HKD: "홍콩달러", MOP: "마카오파타카", CNY: "위안", EUR: "유로", GBP: "파운드", CZK: "코루나", HUF: "포린트", TRY: "리라", AED: "디르함", AUD: "호주달러", NZD: "뉴질랜드달러", CAD: "캐나다달러", MNT: "투그릭" }[cur] || cur);
  }

  /* --------------------------------------------------------------- 날씨 (실시간)
     Open-Meteo — 키가 필요 없는 공개 API. 16일 안쪽만 예보가 있고, 그 밖은 '예보 아님'으로 표시.
     먼 날짜의 '최근 3년 평균'은 사용자가 버튼을 눌렀을 때만 받아 온다. */
  var wxBusy = {};
  function wxCache(key, ttl) {
    try {
      var o = JSON.parse(localStorage.getItem(WXKEY) || "{}") || {};
      var v = o[key];
      if (v && Date.now() - num(v.at) < (ttl || 3 * 3600 * 1000)) return v;
    } catch (e) {}
    return null;
  }
  function wxCachePut(key, val) {
    try {
      var o = JSON.parse(localStorage.getItem(WXKEY) || "{}") || {};
      o[key] = Object.assign({ at: Date.now() }, val);
      localStorage.setItem(WXKEY, JSON.stringify(o));
    } catch (e) {}
  }
  function wxCodeText(c) {
    c = num(c);
    if (c === 0) return "맑음";
    if (c <= 2) return "대체로 맑음";
    if (c === 3) return "흐림";
    if (c === 45 || c === 48) return "안개";
    if (c >= 51 && c <= 57) return "이슬비";
    if (c >= 61 && c <= 67) return "비";
    if (c >= 71 && c <= 77) return "눈";
    if (c >= 80 && c <= 82) return "소나기";
    if (c >= 85 && c <= 86) return "눈 소나기";
    if (c >= 95) return "뇌우";
    return "구름";
  }
  function wxIcon(c) {
    c = num(c);
    if (c === 0 || c === 1) return "☀️";
    if (c === 2 || c === 3) return "⛅";
    if (c >= 51 && c <= 67) return "🌧️";
    if (c >= 80 && c <= 82) return "🌦️";
    if (c >= 71 && c <= 86) return "🌨️";
    if (c >= 95) return "⛈️";
    return "☁️";
  }
  function fetchForecast(a, startYmd, endYmd, cb) {
    var key = "f:" + a.code + ":" + startYmd;
    var hit = wxCache(key, 2 * 3600 * 1000);
    if (hit && hit.days) { cb(hit); return; }
    if (wxBusy[key]) return;
    wxBusy[key] = true;
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + a.lat + "&longitude=" + a.lon +
      "&daily=weather_code,precipitation_probability_max,temperature_2m_max,temperature_2m_min" +
      "&timezone=auto&start_date=" + startYmd + "&end_date=" + endYmd;
    fetch(url, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        wxBusy[key] = false;
        var daily = j && j.daily;
        if (!daily || !daily.time) { cb(null); return; }
        var out = { days: {}, at: Date.now() };
        daily.time.forEach(function (d, i) {
          out.days[d] = {
            c: daily.weather_code ? daily.weather_code[i] : 0,
            p: daily.precipitation_probability_max ? daily.precipitation_probability_max[i] : null,
            hi: daily.temperature_2m_max ? daily.temperature_2m_max[i] : null,
            lo: daily.temperature_2m_min ? daily.temperature_2m_min[i] : null,
          };
        });
        wxCachePut(key, out);
        cb(out);
      })
      .catch(function () { wxBusy[key] = false; cb(null); });
  }
  function fetchClimate(a, month, cb) {
    var key = "c:" + a.code + ":" + month;
    var hit = wxCache(key, 30 * 24 * 3600 * 1000);
    if (hit && hit.avg) { cb(hit); return; }
    if (wxBusy[key]) return;
    wxBusy[key] = true;
    var yy = new Date().getFullYear();
    var jobs = [];
    for (var k = 1; k <= 3; k++) {
      var y = yy - k;
      var s = y + "-" + pad(month) + "-01";
      var e = y + "-" + pad(month) + "-" + pad(new Date(Date.UTC(y, month, 0)).getUTCDate());
      jobs.push(
        fetch("https://archive-api.open-meteo.com/v1/archive?latitude=" + a.lat + "&longitude=" + a.lon +
          "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&start_date=" + s + "&end_date=" + e,
          { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      );
    }
    Promise.all(jobs).then(function (list) {
      wxBusy[key] = false;
      var hi = 0, lo = 0, n = 0, rainy = 0, days = 0;
      list.forEach(function (j) {
        var dd = j && j.daily;
        if (!dd || !dd.time) return;
        dd.time.forEach(function (t, i) {
          if (dd.temperature_2m_max && dd.temperature_2m_max[i] != null) { hi += dd.temperature_2m_max[i]; lo += dd.temperature_2m_min[i]; n++; }
          if (dd.precipitation_sum && dd.precipitation_sum[i] != null) { days++; if (dd.precipitation_sum[i] >= 1) rainy++; }
        });
      });
      if (!n) { cb(null); return; }
      var out = { avg: { hi: hi / n, lo: lo / n, rainyDays: rainy, days: days, years: 3 }, at: Date.now() };
      wxCachePut(key, out);
      cb(out);
    });
  }

  /* ------------------------------------------------------- 경비 · 정산 계산 */
  var CATS = ["교통", "숙박", "식비", "입장료", "쇼핑", "기타"];
  function money0(r, x) {
    var cur = x.cur || (AP[r.p.arr] ? AP[r.p.arr].cur : "USD");
    if (x.krw != null && x.krw !== "") return num(x.krw);
    return num(x.amt) * rateOf(cur);
  }
  function expenseTotals(r) {
    var cur = AP[r.p.arr] ? AP[r.p.arr].cur : "USD";
    var tot = { all: 0, shared: 0, personal: 0, byCat: {}, byLocal: {} };
    (r.expenses || []).forEach(function (x) {
      var krw = money0(r, x);
      tot.all += krw;
      if (x.split === "personal") tot.personal += krw;
      else tot.shared += krw;
      tot.byCat[x.cat || "기타"] = (tot.byCat[x.cat || "기타"] || 0) + krw;
      var c = x.cur || cur;
      tot.byLocal[c] = (tot.byLocal[c] || 0) + num(x.amt);
    });
    return tot;
  }
  function settle(r) {
    var ms = members();
    var paid = {}, used = {};
    ms.forEach(function (m) { paid[m] = 0; used[m] = 0; });
    var shared = 0;
    (r.expenses || []).forEach(function (x) {
      var krw = money0(r, x);
      var who = x.who && paid[x.who] != null ? x.who : ms[0];
      paid[who] += krw;
      if (x.who === "공통" || !x.who || x.split === "shared") shared += krw;
      else used[who] += krw;
    });
    var per = ms.length ? shared / ms.length : 0;
    var bal = {};
    ms.forEach(function (m) { bal[m] = paid[m] - (used[m] + per); });
    var debt = [], cred = [];
    ms.forEach(function (m) {
      var v = Math.round(bal[m]);
      if (v < -1) debt.push({ m: m, v: -v });
      if (v > 1) cred.push({ m: m, v: v });
    });
    debt.sort(function (a, b) { return b.v - a.v; });
    cred.sort(function (a, b) { return b.v - a.v; });
    var moves = [];
    var i = 0, j = 0;
    while (i < debt.length && j < cred.length) {
      var v = Math.min(debt[i].v, cred[j].v);
      moves.push({ from: debt[i].m, to: cred[j].m, v: v });
      debt[i].v -= v; cred[j].v -= v;
      if (debt[i].v <= 1) i++;
      if (cred[j].v <= 1) j++;
    }
    return { paid: paid, used: used, shared: shared, per: per, moves: moves };
  }

  /* ==========================================================================
     화면 그리기
     ========================================================================== */
  var TRANSFER_SEGS = [
    { id: "home2icn", t: "집 → 출국 공항", hint: "국내 구간이에요. 자차·공항버스·기차 중에서 골라요." },
    { id: "arrival", t: "해외 공항 → 숙소", hint: "도착 픽업. 이름표 마중을 신청하면 더 편해요." },
    { id: "during", t: "여행 중 이동", hint: "숙소 ↔ 관광지. 하루 단위로 예약해요." },
    { id: "depart", t: "숙소 → 귀국 공항", hint: "샌딩. 비행기 출발 3시간 전 도착으로 계산해요." },
    { id: "icn2home", t: "귀국 공항 → 집", hint: "도착 시간에 맞춰 차·버스·기차를 잡아요." },
  ];
  var T_STATUS = ["미예약", "예약 요청", "예약 확정", "기사 배정", "기사 도착", "취소"];
  var B_STATUS = ["미예약", "예약 확정", "취소"];

  function gu(url, q) { return url + encodeURIComponent(q || ""); }
  function grabURL(cc) {
    var m = { VN: "vn", TH: "th", SG: "sg", MY: "my", PH: "ph", ID: "id", KH: "kh", MM: "mm" };
    return m[cc] ? "https://www.grab.com/" + m[cc] + "/" : "https://www.grab.com/";
  }
  function companyLinks(cc, city) {
    var c = country(cc);
    var out = [];
    c.ride.forEach(function (x) {
      var link = null;
      if (/^Grab/.test(x.n)) link = grabURL(cc);
      if (/Uber|우버/.test(x.n)) link = "https://www.uber.com/global/en/";
      if (/Grab|Uber/.test(x.n) && x.s === "no") link = null;
      out.push({ n: x.n, s: x.s, d: x.d, link: link });
    });
    if (!out.some(function (x) { return x.n === "클룩 공항 픽업"; })) {
      out.push({ n: "클룩 공항 픽업", s: "ok", d: "한국어로 예약·결제할 수 있어요. 이름표 마중을 고를 수 있어요.", link: gu("https://www.klook.com/ko/search/result/?query=", city + " 공항 픽업") });
    }
    if (!out.some(function (x) { return x.n === "마이리얼트립 기사차량"; })) {
      out.push({ n: "마이리얼트립 기사차량", s: "ok", d: "기사 포함 차량을 한국어로 예약해요.", link: gu("https://www.myrealtrip.com/search?q=", city + " 공항 픽업") });
    }
    return out;
  }
  function sBadge(s) {
    var m = { ok: ["지원", "ok"], part: ["일부 지원", "part"], check: ["확인 필요", "check"], no: ["미지원", "no"] };
    var v = m[s] || m.check;
    return '<span class="bko-sup ' + v[1] + '">' + v[0] + "</span>";
  }

  function savedLine(r) {
    var at = r && r.savedAt ? stampOf(r.savedAt) : "";
    return '<span class="bko-saved" id="bkoSaved">' + (at ? "마지막 저장: " + esc(at) : "아직 저장된 해외 자료가 없어요") +
      (at ? ' · <b>오프라인 열람 가능</b>' : "") + "</span>";
  }
  function paintSaved() {
    var r = rec();
    var els = $$("#bkoSaved");
    var txt = r && r.savedAt ? "마지막 저장: " + stampOf(r.savedAt) + " · 오프라인 열람 가능" : "";
    els.forEach(function (e) { e.innerHTML = txt; });
  }

  /* ---------------------------------------------------------------- 2단계 */
  function calcInner(c, p) {
    return '<div><span>비행시간</span><b>약 ' + esc(hmText(c.flight)) + '</b></div>' +
      '<div><span>시차</span><b>' + esc(diffLabel(c.diffMin)) + '</b></div>' +
      '<div><span>현지 도착</span><b>' + esc(mdKo(c.arrYmd) + " " + c.arrHm) + '</b></div>' +
      '<div><span>한국 도착</span><b>' + esc(mdKo(c.retArrYmd) + " " + c.retArrHm) +
      (c.retArrYmd !== c.retLocalYmd ? " <i>(+1일)</i>" : "") + '</b></div>';
  }
  function updateCalc() {
    var s = S();
    var r = rec({ create: true });
    if (!s || !r) return;
    var box = document.getElementById("bkoCalcBox");
    if (box) box.innerHTML = calcInner(computeTrip(s, r), r.p);
    paintSaved();
    var H = hosts();
    if (H.go && !H.go.hidden) refresh(true);
  }
  function seg2() {
    var s = S();
    if (!s || s.region !== "overseas") return "";
    var r = rec({ create: true });
    if (!r) return "";
    var p = r.p;
    var c = computeTrip(s, r);
    var nights = num(s.nights);
    var stdLabel = (nights || 0) + "박 " + (nights + 1) + "일";
    var reLabel = (nights || 0) + "박 " + (nights + 2) + "일 · 기내 1박";
    var arrDate = c.arrYmd;
    var pp = { adults: adultsOf(s, p), children: num(p.children), infants: num(p.infants) };
    var fl = flightURLs(c, pp);
    var pax = pp.adults + pp.children;
    return (
      '<div class="bko-card bko-step2">' +
      '<div class="bko-h"><b>✈️ 해외여행 조건</b>' + savedLine(r) + "</div>" +
      '<p class="bko-sub">비행시간·시차를 넣으면 1일차부터 마지막 날까지 일정이 자동으로 맞춰져요. 지금 화면은 국내여행에 나오지 않아요.</p>' +
      '<p class="bko-lbl">일정 유형</p>' +
      '<div class="bko-seg" role="group" aria-label="일정 유형">' +
        '<button type="button" class="bko-segbtn' + (p.type !== "redeye" ? " is-on" : "") + '" data-bko="type" data-v="std"><b>🏨 숙소에서</b><small>' + esc(stdLabel) + '</small></button>' +
        '<button type="button" class="bko-segbtn' + (p.type === "redeye" ? " is-on" : "") + '" data-bko="type" data-v="redeye"><b>✈️ 기내 1박 포함</b><small>' + esc(reLabel) + '</small></button>' +
      "</div>" +
      '<p class="bko-note2">' + (p.type === "redeye"
        ? "마지막 날 밤에 비행기를 타고 다음 날 아침 한국에 도착해요. 숙소는 " + esc(nights + "박") + "만 잡으면 돼요."
        : "숙소 " + esc(nights + "박") + "을 잡고 " + esc(nights + 1) + "일째에 돌아와요.") + "</p>" +

      '<p class="bko-lbl">오가는 공항</p>' +
      (c.arrKnown ? "" : '<p class="bko-warn">이 여행지의 공항을 찾지 못했어요. 아래 <b>도착 공항</b>을 눌러 직접 골라 주세요. (지금은 ' + esc(c.arr.nm) + " 기준으로 계산했어요)</p>") +
      '<div class="bko-air">' +
        '<button type="button" class="bko-airbtn" data-bko="ap" data-w="dep"><span>🛫 출발</span><b>' + esc(c.dep.nm) + "</b><small>" + esc(c.dep.code) + "</small></button>" +
        '<span class="bko-arrow" aria-hidden="true">⇄</span>' +
        '<button type="button" class="bko-airbtn" data-bko="ap" data-w="arr"><span>🛬 도착</span><b>' + esc(c.arrKnown ? c.arr.nm : "공항 고르기") + "</b><small>" + esc(c.arrKnown ? c.arr.code : "눌러서 선택") + "</small></button>" +
      "</div>" +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>출국편 출발 시각</span><input type="time" data-bkof="p.outTime" value="' + esc(p.outTime) + '"></label>' +
        '<label class="bko-field"><span>귀국편 출발 시각 (현지)</span><input type="time" data-bkof="p.retTime" value="' + esc(p.retTime) + '"></label>' +
      "</div>" +

      '<div class="bko-step2-deal">' +
        '<div class="bko-h"><b>✈️ 항공권 최저가 예약하기</b><span class="bko-chip-time">날짜·인원 자동</span></div>' +
        '<p class="bko-sub">' + esc(c.dep.code + " → " + c.arr.code) + " · " + esc(mdKo(c.start) + " ~ " + mdKo(c.retLocalYmd)) + " · " + esc(pax + "명") + " 조건이 바로 들어가요.</p>" +
        '<div class="bko-deal-row">' +
          '<a class="bko-deal-btn" href="' + esc(fl.skyscanner) + '" target="_blank" rel="noopener noreferrer">스카이스캐너<small>최저가 비교</small></a>' +
          '<a class="bko-deal-btn" href="' + esc(fl.naver) + '" target="_blank" rel="noopener noreferrer">네이버 항공권<small>국내 결제</small></a>' +
          '<a class="bko-deal-btn" href="' + esc(fl.google) + '" target="_blank" rel="noopener noreferrer">구글 항공권<small>가격 추이</small></a>' +
        "</div>" +
      "</div>" +

      '<div class="bko-calcbox" id="bkoCalcBox">' + calcInner(c, p) + "</div>" +
      '<p class="bko-fine">비행시간은 직항 평균값이에요. 항공편·계절에 따라 달라질 수 있어요(확인일 2026-12-11, 항공사 공개 스케줄 통상값). 예약한 항공편 시각은 항공사 앱에서 확인해 주세요.</p>' +

      '<details class="bko-more"' + (p.moreOpen ? " open" : "") + '>' +
        '<summary>＋ 더 자세히 정하기 <small>인원·예산·숙소·걷기·알레르기</small></summary>' +
        '<div class="bko-more-body">' +
          '<p class="bko-lbl">인원</p>' +
          paxRow("성인", "adults", p.adults) + paxRow("어린이 (만 2~11세)", "children", p.children) + paxRow("유아 (만 2세 미만)", "infants", p.infants) +
          '<label class="bko-check"><input type="checkbox" data-bkof="p.elderly" data-kind="bool"' + (p.elderly ? " checked" : "") + '> 고령자(65세 이상)와 함께 가요</label>' +
          '<label class="bko-check"><input type="checkbox" data-bkof="p.transfer" data-kind="bool"' + (p.transfer ? " checked" : "") + '> 환승(경유)이 있어요 — 짐 재수령·재수속을 확인해요</label>' +
          '<p class="bko-lbl">걷기 선호도</p>' +
          chipRow("p.walk", ["여유", "보통", "많이"], p.walk) +
          '<p class="bko-lbl">예산 <span class="bko-opt">안 적어도 돼요</span></p>' +
          '<div class="bko-2col">' +
            '<label class="bko-field"><span>전체 예산(원)</span><input type="number" inputmode="numeric" min="0" step="10000" data-bkof="p.budgetTotal" value="' + esc(p.budgetTotal) + '" placeholder="예: 3000000"></label>' +
            '<label class="bko-field"><span>1인 예산(원)</span><input type="number" inputmode="numeric" min="0" step="10000" data-bkof="p.budgetPer" value="' + esc(p.budgetPer) + '" placeholder="예: 750000"></label>' +
          "</div>" +
          '<p class="bko-lbl">숙소</p>' +
          '<label class="bko-field"><span>숙소 이름</span><input type="text" maxlength="60" data-bkof="p.hotel.name" value="' + esc(p.hotel.name) + '" placeholder="예: 리버사이드 호텔 다낭"></label>' +
          '<label class="bko-field"><span>숙소 주소 (현지어로 붙여 넣으면 기사님께 보여 주기 좋아요)</span><input type="text" maxlength="120" data-bkof="p.hotel.addr" value="' + esc(p.hotel.addr) + '" placeholder="예: 36 Bach Dang, Hai Chau, Da Nang"></label>' +
          '<label class="bko-field"><span>숙소 전화 (없으면 비워 두세요)</span><input type="tel" maxlength="30" data-bkof="p.hotel.phone" value="' + esc(p.hotel.phone) + '" placeholder="예: +84 236 123 4567"></label>' +
          '<div class="bko-2col">' +
            '<label class="bko-field"><span>체크인</span><input type="time" data-bkof="p.hotel.checkin" value="' + esc(p.hotel.checkin) + '"></label>' +
            '<label class="bko-field"><span>체크아웃</span><input type="time" data-bkof="p.hotel.checkout" value="' + esc(p.hotel.checkout) + '"></label>' +
          "</div>" +
          '<p class="bko-lbl">여행 스타일</p>' +
          chipRow("p.style", ["휴양·힐링", "맛집·관광", "관광", "액티비티"], p.style, true) +
          '<p class="bko-lbl">공항에서 걸리는 시간 <span class="bko-opt">바꿔도 돼요</span></p>' +
          '<div class="bko-2col">' +
            '<label class="bko-field"><span>입국심사·수하물 (분)</span><input type="number" min="15" max="180" step="5" data-bkof="p.arriveBuffer" value="' + esc(p.arriveBuffer) + '"></label>' +
            '<label class="bko-field"><span>공항 → 숙소 (분)</span><input type="number" min="5" max="240" step="5" data-bkof="p.transferMin" value="' + esc(p.transferMin) + '"></label>' +
          "</div>" +
          '<p class="bko-lbl">알레르기 <span class="bko-opt">현지어 카드에 이 내용만 그대로 넣어요</span></p>' +
          '<label class="bko-field"><input type="text" maxlength="40" data-bkof="p.allergy" value="' + esc(p.allergy) + '" placeholder="예: 땅콩, 새우"></label>' +
          '<p class="bko-lbl">동행자 이름 <span class="bko-opt">정산할 때 써요 (쉼표로 구분)</span></p>' +
          '<label class="bko-field"><input type="text" maxlength="120" data-bkof="p.members" data-kind="list" value="' + esc((p.members || []).join(", ")) + '" placeholder="예: 나, 아내, 첫째"></label>' +
          '<p class="bko-lbl">보험·비상 연락</p>' +
          '<div class="bko-2col">' +
            '<label class="bko-field"><span>여행자보험 이름</span><input type="text" maxlength="40" data-bkof="p.insurance.name" value="' + esc(p.insurance.name) + '" placeholder="예: OO해상 여행자보험"></label>' +
            '<label class="bko-field"><span>보험사 긴급전화</span><input type="tel" maxlength="30" data-bkof="p.insurance.tel" value="' + esc(p.insurance.tel) + '" placeholder="예: +82-2-123-4567"></label>' +
          "</div>" +
          '<label class="bko-field"><span>동행자 연락처</span><input type="tel" maxlength="30" data-bkof="p.companionTel" value="' + esc(p.companionTel) + '" placeholder="예: 010-0000-0000"></label>' +
          '<p class="bko-fine">여권번호 같은 민감한 정보는 여기 적지 않아요. 준비물 탭의 여권 카드(이 폰에만 저장)를 쓰세요.</p>' +
        "</div>" +
      "</details>" +
      "</div>"
    );
  }
  function paxRow(label, k, v) {
    return '<div class="bko-pax"><span>' + esc(label) + '</span><div class="bko-pax-btns">' +
      '<button type="button" data-bko="pax" data-k="' + k + '" data-d="-1" aria-label="' + esc(label) + ' 줄이기">−</button>' +
      '<b>' + num(v) + "</b>" +
      '<button type="button" data-bko="pax" data-k="' + k + '" data-d="1" aria-label="' + esc(label) + ' 늘리기">＋</button>' +
      "</div></div>";
  }
  function chipRow(field, vals, cur, isStyle) {
    return '<div class="bko-chips">' + vals.map(function (v) {
      return '<button type="button" class="bko-chip' + (v === cur ? " is-on" : "") + '" data-bko="' + (isStyle ? "style" : "chip") + '" data-f="' + esc(field) + '" data-v="' + esc(v) + '" aria-pressed="' + (v === cur) + '">' + esc(v) + "</button>";
    }).join("") + "</div>";
  }

  /* ------------------------------------------------------------ 일정 카드 */
  function itinHTML(s, r) {
    var built = buildDays(s, r);
    var c = built.c;
    var p = r.p;
    var delay = num(p.delayMin);
    return (
      '<div class="bko-card bko-itin" id="bkoItin">' +
      '<div class="bko-h"><b>✈️ 비행·시차 반영 일정</b><span class="bko-chip-time">' + esc(c.days + "일") + " · " + esc(totalLabel(s, r)) + "</span></div>" +
      mapBtn() +
      '<p class="bko-sub">' + esc(c.dep.nm + " " + c.dep.code) + " → " + esc(c.arr.nm + " " + c.arr.code) +
        " · 비행 약 " + esc(hmText(c.flight)) + " · " + esc(diffPhrase(c.diffMin)) + "</p>" +
      (delay ? '<p class="bko-delay">⏱ 항공편 지연 ' + delay + "분을 반영했어요. <b>이미 확정된 예약은 그대로</b>이고, 아래 시간만 밀려요. 픽업 업체에도 직접 알려 주세요.</p>" : "") +
      '<div class="bko-daybar">' + built.days.map(function (d, i) {
        return '<button type="button" class="bko-daybtn' + (i === 0 ? " is-on" : "") + '" data-bko="dayjump" data-d="' + (i + 1) + '">' + (i + 1) + '일차</button>';
      }).join("") + "</div>" +
      built.days.map(function (d, i) {
        return '<section class="bko-day" id="bkoDay' + (i + 1) + '"' + (i ? " hidden" : "") + ">" +
          '<div class="bko-day-head"><b>' + (i + 1) + "일차</b><span>" + esc(dateKo(d.ymd)) + "</span>" +
          (d.isReturn && c.retArrYmd !== addDaysStr(c.start, c.days - 1) ? '<i class="bko-badge">+1일 날짜 변경</i>' : "") +
          (d.ymd !== d.ymd ? "" : "") + "</div>" +
          (d.note ? '<p class="bko-day-note">' + esc(d.note) + "</p>" : "") +
          '<ul class="bko-items">' + d.items.map(function (x) {
            return '<li class="bko-item' + (x.c ? " " + x.c : "") + '">' +
              '<span class="bko-time">' + esc(x.t) + "</span>" +
              '<span class="bko-tx"><b>' + esc(x.title) + "</b>" + (x.note ? "<small>" + esc(x.note) + "</small>" : "") +
              (x.map ? '<a class="bko-map" href="' + esc("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(x.map)) + '" target="_blank" rel="noopener noreferrer">지도</a>' : "") +
              (spotBtn(x.at || x.map || "", x.title) || "") +
              "</span></li>";
          }).join("") + "</ul>" +
          (d.isArrival ? "" : '<p class="bko-rain">☔ 비가 오면: ' + esc((d.indoor || []).slice(0, 2).join(" · ")) + "</p>") +
          weatherLine(c, d.ymd) +
          "</section>";
      }).join("") +
      '<details class="bko-fold bko-mini-fold">' +
        '<summary>⏱ 항공편이 늦어지면? 일정 다시 계산 <small>' + (delay ? "지금 +" + delay + "분 반영됨" : "지금은 지연 없음") + "</small></summary>" +
        '<div class="bko-fold-in">' +
        '<div class="bko-chips">' +
          [0, 30, 60, 120].map(function (m) {
            return '<button type="button" class="bko-chip' + (delay === m ? " is-on" : "") + '" data-bko="delay" data-m="' + m + '">' + (m ? "+" + (m >= 60 ? m / 60 + "시간" : m + "분") : "지연 없음") + "</button>";
          }).join("") +
        "</div>" +
        '<p class="bko-fine">지연을 넣으면 도착·픽업·숙소 도착 시간만 다시 계산해요. 확정된 예약(항공권·숙소)은 지우지 않아요. 자동 변경은 공식 제휴 API가 없어 지원하지 않으니, 픽업 업체·숙소에 직접 연락해 주세요.</p>' +
        "</div></details>" +
      "</div>"
    );
  }
  function totalLabel(s, r) {
    var n = Math.max(0, num(s.nights));
    if (r.p.type === "redeye") return n + "박 " + (n + 2) + "일(기내 1박)";
    return n + "박 " + (n + 1) + "일";
  }
  function weatherLine(c, ymd) {
    var today = todayStr();
    var gap = diffDays(today, ymd);
    if (gap > 15) {
      return '<p class="bko-wx far" data-bko-wxday="' + esc(ymd) + '">🌡 예보는 아직 없어요(비행 16일 전부터 나와요). <b>최근 3년 평균 참고(예보 아님)</b> — ' +
        '<button type="button" class="bko-mini" data-bko="climate">평균 날씨 보기</button></p>';
    }
    if (gap < 0) return '<p class="bko-wx far">지난 날짜예요.</p>';
    return '<p class="bko-wx" data-bko-wxday="' + esc(ymd) + '">🌤 예보 불러오는 중…</p>';
  }
  function fillWeather(s, r) {
    var built = buildDays(s, r);
    var c = built.c;
    var today = todayStr();
    var startGap = diffDays(today, c.start);
    if (startGap > 15 || startGap < -1) return;
    var endY = addDaysStr(c.start, c.days - 1);
    fetchForecast(c.arr, c.start, endY, function (w) {
      if (!w) {
        $$("[data-bko-wxday]").forEach(function (el) {
          if (el.classList.contains("far")) return;
          el.textContent = "날씨를 불러오지 못했어요. 출발 전에 다시 확인해 주세요.";
        });
        return;
      }
      $$("[data-bko-wxday]").forEach(function (el) {
        var ymd = el.getAttribute("data-bko-wxday");
        var d = w.days && w.days[ymd];
        if (!d) {
          el.className = "bko-wx far";
          el.textContent = "이 날짜의 예보 자료가 아직 없어요. 출발 전에 다시 확인해 주세요.";
          return;
        }
        var t = wxIcon(d.c) + " " + wxCodeText(d.c) +
          (d.p != null ? " · 비 올 확률 " + Math.round(d.p) + "%" : "") +
          (d.hi != null ? " · " + Math.round(d.hi) + "°/" + Math.round(d.lo) + "°" : "");
        el.innerHTML = '<span class="bko-live">예보</span> ' + esc(t) + ' <small>· 실시간 예보(Open-Meteo) ' + stampOf(w.at) + " 조회 · 바뀔 수 있어요</small>";
      });
    });
  }

  /* ------------------------------------------------------- 공항 픽업·차량 */
  /* v137 — 공항 픽업·샌딩을 '직접 예약'으로: 클룩·마이리얼트립 예약 페이지를 바로 열고,
     예약한 뒤에는 시간·업체만 간단히 적어 둔다. (다른 이동 구간·택시 팁 접기는 걷어냄) */
  function transfersHTML(r) {
    var s = S();
    var c = computeTrip(s, r);
    var city = c.arr.city;
    var list = r.transfers || [];
    function mineOf(seg) {
      return list.filter(function (t) { return t && t.seg === seg.id; });
    }
    function bookingRow(seg) {
      var isArr = seg.id === "arrival";
      var q = city + (isArr ? " 공항 픽업" : " 공항 샌딩");
      var klook = gu("https://www.klook.com/ko/search/result/?query=", q);
      var mrt = gu("https://www.myrealtrip.com/search?q=", q);
      var mine = mineOf(seg);
      var head = '<div class="bko-pick-head"><b>' + esc(isArr ? "해외 공항 → 숙소" : "숙소 → 귀국 공항") + '</b><span>' + esc(seg.hint) + "</span></div>";
      var books =
        '<div class="bko-book2">' +
          '<a class="bko-bookbtn klook" href="' + esc(klook) + '" target="_blank" rel="noopener noreferrer">🛫 클룩<small>' + esc(isArr ? "공항 픽업 예약" : "공항 샌딩 예약") + "</small></a>" +
          '<a class="bko-bookbtn mrt" href="' + esc(mrt) + '" target="_blank" rel="noopener noreferrer">🛫 마이리얼트립<small>' + esc(isArr ? "기사차량 예약" : "샌딩 차량 예약") + "</small></a>" +
        "</div>";
      var memo = mine.length
        ? mine.map(function (t) {
            return '<div class="bko-titem"><div class="bko-trow"><b>' + esc(t.company || "직접 기록") + "</b>" +
              '<span class="bko-st st-' + statusKey(t.status) + '">' + esc(t.status || "미예약") + "</span></div>" +
              '<div class="bko-tmeta">' + [t.date, t.time, t.airport ? t.airport + (t.terminal ? " " + t.terminal : "") : "", t.car, t.meet ? "이름표 마중" : ""].filter(Boolean).map(esc).join(" · ") + "</div>" +
              '<div class="bko-tacts">' +
                '<button type="button" class="bko-mini" data-bko="tstatus" data-id="' + esc(t.id) + '" data-v="' + esc(nextStatus(t.status)) + '">상태 → ' + esc(nextStatus(t.status)) + "</button>" +
                (t.phone ? '<a class="bko-mini" href="tel:' + esc(String(t.phone).replace(/[^0-9+]/g, "")) + '">기사님께 전화</a>' : "") +
                '<button type="button" class="bko-mini danger" data-bko="tdel" data-id="' + esc(t.id) + '">지우기</button>' +
              "</div></div>";
          }).join("")
        : "";
      return '<div class="bko-tseg">' + head + books + memo +
        '<button type="button" class="bko-memobtn" data-bko="tform" data-seg="' + seg.id + '">✏️ 예약한 시간·업체 적어 두기</button>' +
        '<div class="bko-form" id="bkoTForm-' + seg.id + '" hidden></div>' +
        "</div>";
    }
    var segs = TRANSFER_SEGS.filter(function (x) { return x.id === "arrival" || x.id === "depart"; });
    return '<div class="bko-card"><div class="bko-h"><b>🚕 공항 픽업 · 샌딩</b><span class="bko-chip-time">' + esc(pickupSummary(r)) + "</span></div>" +
      '<p class="bko-sub">예약 사이트에서 바로 결제할 수 있어요. 예약한 뒤 시간·업체만 적어 두면 잊지 않아요.</p>' +
      segs.map(bookingRow).join("") +
      "</div>";
  }
  function countryOf(cc) { return country(cc); }
  function statusKey(s) {
    return { "미예약": "none", "예약 요청": "req", "예약 확정": "ok", "기사 배정": "ok", "기사 도착": "ok", "취소": "cancel" }[s] || "none";
  }
  function nextStatus(s) {
    var i = T_STATUS.indexOf(s || "未");
    if (i < 0) i = 0;
    if (i >= T_STATUS.length - 1) return T_STATUS[0];
    return T_STATUS[i + 1];
  }
  function transferForm(seg) {
    var s = S();
    var r = rec();
    var c = computeTrip(s, r);
    var cc = c.arr.cc;
    var links = companyLinks(cc, c.arr.city).filter(function (x) { return x.link; });
    var id = "t" + Date.now().toString(36);
    var suggested = seg === "arrival" ? c.arrHm
      : seg === "depart" ? hhmm(toMin(r.p.retTime) - 180 - num(r.p.transferMin))
      : "";
    var dayDefault = seg === "arrival" ? c.arrYmd : seg === "depart" ? c.retLocalYmd : c.start;
    return '<div class="bko-form-in">' +
      '<p class="bko-lbl">어디서 예약할까요? <span class="bko-opt">앱에서 예약하고 아래에 적어 두세요</span></p>' +
      '<div class="bko-links">' + links.map(function (x) { return '<a class="bko-mini" href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer">' + esc(x.n) + " 열기</a>"; }).join("") + "</div>" +

      /* 꼭 필요한 네 가지만 먼저 — 업체 · 항공편/날짜 · 픽업 시각 · 예약 상태 */
      '<label class="bko-field"><span>업체·기사 이름</span><input type="text" maxlength="40" data-tf="company" placeholder="예: Grab / 클룩 공항픽업 / OO기사님"></label>' +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>항공편명</span><input type="text" maxlength="12" data-tf="flight" placeholder="예: VN431"></label>' +
        '<label class="bko-field"><span>날짜</span><input type="date" data-tf="date" value="' + esc(dayDefault) + '"></label>' +
      "</div>" +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>픽업 시각 (현지)</span><input type="time" data-tf="time" value="' + esc(suggested) + '"></label>' +
        '<label class="bko-field"><span>예약 상태</span><select data-tf="status">' + T_STATUS.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</select></label>" +
      "</div>" +

      '<details class="bko-fold bko-mini-fold"><summary>세부 입력 더 보기 <small>터미널·주소·인원·요금·기사 연락처</small></summary>' +
        '<div class="bko-fold-in">' +
          '<div class="bko-2col">' +
            '<label class="bko-field"><span>공항·터미널</span><input type="text" maxlength="30" data-tf="airport" value="' + esc(seg === "arrival" ? c.arr.nm + " " + c.arr.code : "") + '" placeholder="예: 다낭공항 T1"></label>' +
            '<label class="bko-field"><span>차량 크기</span><input type="text" maxlength="20" data-tf="car" placeholder="예: 4인승 세단 / 7인승 밴"></label>' +
          "</div>" +
          '<label class="bko-field"><span>숙소·도착지 주소</span><input type="text" maxlength="120" data-tf="addr" value="' + esc(r.p.hotel.addr) + '" placeholder="현지 주소를 붙여 넣으세요"></label>' +
          '<div class="bko-3col">' +
            '<label class="bko-field"><span>성인</span><input type="number" min="1" max="20" data-tf="adults" value="' + esc(r.p.adults) + '"></label>' +
            '<label class="bko-field"><span>어린이</span><input type="number" min="0" max="10" data-tf="children" value="' + esc(r.p.children) + '"></label>' +
            '<label class="bko-field"><span>수하물</span><input type="number" min="0" max="20" data-tf="bags" value="3"></label>' +
          "</div>" +
          '<label class="bko-field"><span>카시트</span><input type="text" maxlength="20" data-tf="seat" placeholder="예: 1개 필요"></label>' +
          '<label class="bko-check"><input type="checkbox" data-tf="meet"> 도착장 이름표 마중 (기사님이 이름표를 들고 기다림)</label>' +
          '<label class="bko-field"><span>만나는 곳 (터미널·층·출구)</span><input type="text" maxlength="60" data-tf="meetAt" placeholder="예: T2 도착장 3번 출구"></label>' +
          '<div class="bko-2col">' +
            '<label class="bko-field"><span>요금</span><input type="text" maxlength="40" data-tf="price" placeholder="예: 350,000동 (약 18,000원)"></label>' +
            '<label class="bko-field"><span>요금에 포함된 것</span><input type="text" maxlength="60" data-tf="inc" placeholder="예: 통행료·주차비 포함"></label>' +
          "</div>" +
          '<label class="bko-field"><span>기사 연락처·차량번호</span><input type="tel" maxlength="30" data-tf="phone" placeholder="배정되면 적어 두세요"></label>' +
          '<label class="bko-field"><span>취소 기한·무료 대기</span><input type="text" maxlength="60" data-tf="note" placeholder="예: 24시간 전 무료 취소 · 60분 무료 대기"></label>' +
          '<p class="bko-fine">요금·무료 대기·취소 규정은 업체 화면에서 확인한 값만 적어 주세요. 확인하지 못한 값은 비워 두면 화면에 ‘확인 필요’로 표시돼요.</p>' +
        "</div></details>" +
      '<div class="bko-form-btns"><button type="button" class="bko-btn ghost" data-bko="tcancel" data-seg="' + seg + '">그만두기</button>' +
      '<button type="button" class="bko-btn" data-bko="tsave" data-seg="' + seg + '" data-id="' + id + '">저장</button></div>' +
      "</div>";
  }

  /* ------------------------------------------------------------ 예약 관리 */
  function bookingsHTML(r) {
    var share = !!r.share;
    var list = r.bookings || [];
    var out = '<div class="bko-card"><div class="bko-h"><b>🎫 예약 관리</b>' +
      '<button type="button" class="bko-mini' + (share ? " is-on" : "") + '" data-bko="share">' + (share ? "공유용 화면 (개인정보 숨김)" : "공유용 화면 보기") + "</button></div>" +
      '<p class="bko-sub">상태를 색이 아니라 <b>글자</b>로도 보여 드려요. 예약 사이트를 열기만 해서는 절대 <b>예약 확정</b>으로 바꾸지 않아요 — 직접 골라 주세요.</p>';
    if (!list.length) out += '<p class="bko-empty">아직 기록한 예약이 없어요.</p>';
    out += list.map(function (b) {
      return '<div class="bko-bit"><div class="bko-trow"><b>' + esc(b.title || b.kind || "예약") + '</b><span class="bko-st st-' + statusKey(b.status) + '">' + esc(b.status || "미예약") + "</span></div>" +
        '<div class="bko-tmeta">' + [b.kind, b.date, b.amt ? (share ? "금액 숨김" : b.amt) : "금액 확인 필요"].filter(Boolean).map(esc).join(" · ") + "</div>" +
        (b.ref ? '<div class="bko-tmeta">예약번호: ' + (share ? "••••••" : esc(b.ref)) + "</div>" : "") +
        (b.cancelBy ? '<div class="bko-tmeta">취소 기한: ' + esc(b.cancelBy) + "</div>" : "") +
        (b.note ? '<div class="bko-tmeta">' + esc(b.note) + "</div>" : "") +
        '<div class="bko-tacts">' +
          (b.link ? '<a class="bko-mini" href="' + esc(b.link) + '" target="_blank" rel="noopener noreferrer">예약 화면</a>' : "") +
          '<button type="button" class="bko-mini" data-bko="bstatus" data-id="' + esc(b.id) + '">상태 바꾸기</button>' +
          '<button type="button" class="bko-mini danger" data-bko="bdel" data-id="' + esc(b.id) + '">지우기</button>' +
        "</div></div>";
    }).join("");
    out += '<button type="button" class="bko-addbtn" data-bko="bform">＋ 예약 기록하기</button><div class="bko-form" id="bkoBForm" hidden></div>' +
      '<p class="bko-fine">공유용 화면에서는 예약번호·전화번호·금액을 가려요. 예약번호와 여권 정보는 이 폰(localStorage)에만 저장되고 서버로 보내지 않아요.</p></div>';
    return out;
  }
  function bookingForm() {
    var id = "b" + Date.now().toString(36);
    return '<div class="bko-form-in">' +
      '<label class="bko-field"><span>무엇을 예약했나요?</span><input type="text" maxlength="50" data-bf="title" placeholder="예: 다낭 리버사이드 호텔 3박"></label>' +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>종류</span><select data-bf="kind"><option>항공</option><option>숙소</option><option>투어·입장권</option><option>차량</option><option>기타</option></select></label>' +
        '<label class="bko-field"><span>날짜·시간</span><input type="text" maxlength="30" data-bf="date" placeholder="예: 12/12 08:30"></label>' +
      "</div>" +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>금액</span><input type="text" maxlength="30" data-bf="amt" placeholder="예: 320,000원 / 250 USD"></label>' +
        '<label class="bko-field"><span>예약번호</span><input type="text" maxlength="40" data-bf="ref" placeholder="공유 화면에서는 가려져요"></label>' +
      "</div>" +
      '<label class="bko-field"><span>예약 확인 링크</span><input type="url" maxlength="300" data-bf="link" placeholder="https://..."></label>' +
      '<label class="bko-field"><span>취소 기한</span><input type="text" maxlength="40" data-bf="cancelBy" placeholder="예: 12/9 18:00까지 무료 취소"></label>' +
      '<label class="bko-field"><span>메모</span><input type="text" maxlength="80" data-bf="note" placeholder="예: 조식 포함, 2층 짐 보관"></label>' +
      '<label class="bko-field"><span>상태</span><select data-bf="status">' + B_STATUS.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</select></label>" +
      '<div class="bko-form-btns"><button type="button" class="bko-btn ghost" data-bko="bcancel">그만두기</button>' +
      '<button type="button" class="bko-btn" data-bko="bsave" data-id="' + id + '">저장</button></div></div>';
  }

  /* ------------------------------------------------------- 경비·환율·정산 */
  function moneyHTML(r) {
    var s = S();
    var cur = AP[r.p.arr] ? AP[r.p.arr].cur : "USD";
    var tot = expenseTotals(r);
    var st = settle(r);
    var n = paxAll(r);
    var budget = num(r.p.budgetTotal) || num(r.p.budgetPer) * n;
    var out = '<div class="bko-card"><div class="bko-h"><b>💰 경비 · 환율 · 정산</b><span class="bko-chip-time">' + (tot.all ? won(tot.all) : "기록 없음") + "</span></div>" +
      '<p class="bko-sub">적용 환율: 1 ' + esc(cur) + " ≈ " + esc(rateText(cur)) + " · " + esc(fxLabel()) + "</p>";
    if (budget) {
      out += '<div class="bko-budget"><div><span>예산</span><b>' + won(budget) + "</b></div><div><span>지금까지</span><b>" + won(tot.all) + "</b></div>" +
        '<div><span>남은 예산</span><b class="' + (budget - tot.all < 0 ? "over" : "") + '">' + won(budget - tot.all) + "</b></div></div>";
    }
    out += '<div class="bko-totals"><div><span>전체</span><b>' + won(tot.all) + "</b></div><div><span>1인당</span><b>" + won(tot.all / n) + "</b></div>" +
      '<div><span>공통</span><b>' + won(tot.shared) + "</b></div><div><span>개인</span><b>" + won(tot.personal) + "</b></div></div>";
    if (tot.all) {
      out += '<ul class="bko-cats">' + CATS.filter(function (c) { return tot.byCat[c]; }).map(function (c) {
        return "<li><span>" + esc(c) + "</span><b>" + won(tot.byCat[c]) + "</b><i style=\"width:" + Math.min(100, Math.round((tot.byCat[c] / tot.all) * 100)) + '%"></i></li>';
      }).join("") + "</ul>";
    }
    (r.expenses || []).forEach(function (x) {
      out += '<div class="bko-exp"><div class="bko-trow"><b>' + esc(x.title || x.cat) + '</b><span>' + esc(won(money0(r, x))) + "</span></div>" +
        '<div class="bko-tmeta">' + [x.cat, x.amt ? money(x.amt, x.cur || cur) : "", x.who || "공통", x.date].filter(Boolean).map(esc).join(" · ") + "</div>" +
        '<div class="bko-tacts"><button type="button" class="bko-mini danger" data-bko="xdel" data-id="' + esc(x.id) + '">지우기</button></div></div>';
    });
    out += '<button type="button" class="bko-addbtn" data-bko="xform">＋ 경비 쓰기</button><div class="bko-form" id="bkoXForm" hidden></div>';
    if (st.moves.length) {
      out += '<div class="bko-settle"><p class="bko-lbl">정산하면 이렇게 나눠요</p>' +
        st.moves.map(function (m) { return '<div class="bko-move"><b>' + esc(m.from) + "</b> → <b>" + esc(m.to) + "</b><span>" + won(m.v) + "</span></div>"; }).join("") +
        '<p class="bko-fine">공통 경비는 함께 간 사람 수로 똑같이 나눴어요. 개인 경비는 쓴 사람 것으로 계산했어요.</p></div>';
    }
    out += '<p class="bko-fine">원화 환산은 예상값이에요. 실제 카드 결제 금액과 다를 수 있고 카드 수수료·ATM 수수료는 들어 있지 않아요.</p></div>';
    return out;
  }
  function expenseForm(r) {
    var cur = AP[r.p.arr] ? AP[r.p.arr].cur : "USD";
    var ms = members();
    var id = "x" + Date.now().toString(36);
    return '<div class="bko-form-in">' +
      '<label class="bko-field"><span>무엇에 썼나요?</span><input type="text" maxlength="50" data-xf="title" placeholder="예: 공항 픽업 차량"></label>' +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>구분</span><select data-xf="cat">' + CATS.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("") + "</select></label>" +
        '<label class="bko-field"><span>날짜</span><input type="date" data-xf="date" value="' + esc(todayStr()) + '"></label>' +
      "</div>" +
      '<details class="bko-xcalc"><summary>🏨 숙박비는 1박 가격으로 계산하기</summary>' +
        '<div class="bko-3col">' +
          '<label class="bko-field"><span>1박 가격</span><input type="number" min="0" step="0.01" data-xc="per"></label>' +
          '<label class="bko-field"><span>객실 수</span><input type="number" min="1" step="1" data-xc="rooms" value="1"></label>' +
          '<label class="bko-field"><span>숙박일</span><input type="number" min="1" step="1" data-xc="nights" value="3"></label>' +
        "</div>" +
        '<button type="button" class="bko-mini" data-bko="xcalc">계산해서 금액에 넣기</button>' +
      "</details>" +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>현지 금액</span><input type="number" min="0" step="0.01" data-xf="amt" id="bkoXAmt" placeholder="예: 350000"></label>' +
        '<label class="bko-field"><span>통화</span><select data-xf="cur">' + Object.keys(FX_FALLBACK).map(function (c) { return '<option' + (c === cur ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></label>" +
      "</div>" +
      '<label class="bko-field"><span>원화 환산 (비우면 환율로 계산)</span><input type="number" min="0" step="1" data-xf="krw" placeholder="직접 적어도 돼요"></label>' +
      '<div class="bko-2col">' +
        '<label class="bko-field"><span>결제한 사람</span><select data-xf="who">' + ms.map(function (m) { return "<option>" + esc(m) + "</option>"; }).join("") + '<option value="공통">공통 (나중에 나눔)</option></select></label>' +
        '<label class="bko-field"><span>나누는 방식</span><select data-xf="split"><option value="shared">함께 나눔</option><option value="personal">내가 낸 개인 경비</option></select></label>' +
      "</div>" +
      '<div class="bko-form-btns"><button type="button" class="bko-btn ghost" data-bko="xcancel">그만두기</button>' +
      '<button type="button" class="bko-btn" data-bko="xsave" data-id="' + id + '">저장</button></div></div>';
  }

  /* --------------------------------------------------------------- 준비물 탭 */
  function packOverseasHTML(r) {
    var c = computeTrip(S(), r);
    var today = todayStr();
    var visaUnknown = true;
    return '<div class="bko-card"><div class="bko-h"><b>🌏 해외여행 준비 확인</b><span class="bko-chip-time">' + esc(c.arr.city) + "</span></div>" +
      '<ul class="bko-checks">' +
      '<li><b>여권</b> — 만료까지 6개월 이상 남았는지 확인해요. (아래 여권 카드에 사진·번호를 이 폰에만 저장)</li>' +
      '<li><b>입국 요건·비자</b> — <span class="bko-unknown">확인 필요</span> 국적·목적지·경유지·여행일에 따라 달라요. 외교부 해외안전여행(0404.go.kr)과 항공사 안내에서 직접 확인해 주세요. <a href="https://www.0404.go.kr" target="_blank" rel="noopener noreferrer">공식 사이트 열기</a></li>' +
      '<li><b>항공권·숙소 예약 확인서</b> — 오프라인에서도 보이도록 이 화면을 한 번 열어 두세요.</li>' +
      '<li><b>여행자보험</b> — 가입했으면 보험사 긴급전화를 ‘도움이 필요해요’에 적어 두세요.</li>' +
      '<li><b>통신</b> — 로밍·eSIM 중 무엇을 쓸지 정하고, 출국 전에 설치·개통해 두세요.</li>' +
      '<li><b>오프라인 열람</b> — 이 앱은 마지막으로 저장한 일정·숙소 주소·현지어 카드·긴급 연락처를 인터넷 없이도 보여 줘요. ' + (r.savedAt ? "마지막 저장: " + esc(stampOf(r.savedAt)) : "아직 저장 전이에요.") + "</li>" +
      "</ul>" +
      '<p class="bko-fine">입국 요건은 앱이 자동으로 판정하지 않아요(공식 API 없음). 확인일 2026-12-11 · 확인하지 못한 항목은 ‘확인 필요’로 남겨 두었어요.</p></div>';
  }

  /* ----------------------------------------------------------- Go 화면 묶음 */
  /* v137 — '길안내'는 핵심만: (1) 구글지도 길찾기·추천 명소 (2) 공항 픽업·샌딩 직접 예약
     (3) 핵심 팁·환율.  초보자 따라가기·중복 안내·현지어 카드는 걷어냈다(사용자 요청). */
  function goHTML(s, r) {
    if (r.guide) r.guide = r.guide || {};
    var c = computeTrip(s, r);
    var city = c.arr.city;
    return '<div class="bko-gowrap">' +
      /* 머리줄은 앱의 '🧭 길안내' 제목과 겹쳐서 넣지 않는다 (중복 안내 삭제) */

      /* 한 줄 요약 — 긴 안내문 두 개를 이 한 줄로 줄였다 */
      '<div class="bko-fl bko-fl-1"><div><span aria-hidden="true">✈️</span> ' +
        esc(dateKo(c.start)) + " " + esc(c.depHm) + " " + esc(c.dep.nm) + " → " + esc(mdKo(c.arrYmd) + " " + c.arrHm) + " " + esc(city) +
        " · " + esc(String(s.days || (Number(s.nights) + 1))) + "일 · " + esc(String(s.pax || "")) + "명</div></div>" +

      /* 핵심 두 버튼 — 구글지도 길찾기 · 추천 명소(일정 추가·빼기) */
      '<div class="bko-2btn">' +
        '<a class="bko-bigbtn sky" href="' + esc("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(String(s.dest || city))) + '" target="_blank" rel="noopener noreferrer">📱 구글지도 길찾기</a>' +
        '<button type="button" class="bko-bigbtn" data-act="spotsheet">🏞️ 추천 명소</button>' +
      '</div>' +

      /* 모임방 여행은 앱의 일차별 일정(방 시간 계획표)이 아래에 따로 나온다 */
      (s.fromRoom ? "" : itinHTML(s, r)) +
      transfersHTML(r) +
      tipsHTML(s, r) +
      "</div>";
  }

  /* 출입국·교통·결제 — 세 줄만 */
  function tipsHTML(s, r) {
    var c = computeTrip(s, r);
    var cc = c.arr.cc;
    var co = country(cc);
    return '<div class="bko-card bko-tips"><div class="bko-h"><b>💡 이 정도만 알면 돼요</b></div>' +
      '<ul class="bko-checks">' +
        '<li><b>출입국</b> — 여권 만료 6개월 이상, 입국 요건(비자)은 <a href="https://www.0404.go.kr" target="_blank" rel="noopener noreferrer">외교부 해외안전여행</a>에서 확인</li>' +
        '<li><b>교통</b> — ' + esc(co && co.taxi ? co.taxi : "공항에서 숙소까지 택시·공항버스 중 편한 쪽으로") + '</li>' +
        '<li><b>결제</b> — 큰 가게는 카드, 시장·작은 집은 현금. 현금은 공항에서 조금만 바꾸세요</li>' +
      '</ul></div>';
  }

  function phrasesHTML(s, r) {
    var c = computeTrip(s, r);
    var lang = c.arr.lang;
    if (!PHRASES[0].t[lang]) lang = "en";
    return '<div class="bko-card bko-phrases"><div class="bko-h"><b>🗣️ 보여 주고 들려주는 현지어 카드</b><span class="bko-chip-time">' + esc(LNAME[lang]) + "</span></div>" +
      '<p class="bko-sub">큰 글씨로 보여 주고, 🔊를 누르면 휴대폰이 읽어 줘요. 인터넷·소리가 안 되면 글자만 보여 주세요.</p>' +
      PHRASES.map(function (p) {
        var t = p.t[lang] || p.t.en;
        var txt = t;
        var missing = false;
        if (p.id === "allergy") {
          if (!String(r.p.allergy || "").trim()) { missing = true; txt = "（아래에 알레르기를 먼저 적어 주세요）"; }
          else txt = t.replace(/\{x\}/g, r.p.allergy);
        }
        return '<div class="bko-phrase"><div class="bko-ph-ko">' + esc(p.ko) + "</div>" +
          '<div class="bko-ph-lo">' + esc(txt) + "</div>" +
          '<div class="bko-ph-btns">' +
            '<button type="button" class="bko-mini" data-bko="speak" data-id="' + p.id + '"' + (missing ? " disabled" : "") + ">🔊 듣기</button>" +
            '<button type="button" class="bko-mini" data-bko="big" data-id="' + p.id + '"' + (missing ? " disabled" : "") + ">🔍 크게 보기</button>" +
          "</div></div>";
      }).join("") +
      '<p class="bko-fine">번역은 미리 적어 둔 문장이에요. 숙소 주소는 예약 원문을 그대로 붙여 넣어 보여 주세요.</p></div>';
  }

  /* ==========================================================================
     v95 · 해외여행 전용 3가지
       ① ✈️🏨 이동·숙소 최저가 비교(날짜·인원 자동) — 3단계 예약·확정 맨 위
       ② ℹ️ 장소·할인 — 일정 줄에서 관광지 설명 + 할인 티켓 비교
       ③ 🗺️ 일정 지도·사진 — 시간순 번호 핀·동선 + 실제 사진
     확인일 2026-12-11 · 링크는 실제 사이트에서 열리는 형식만 쓴다.
     국내여행(region !== "overseas") 화면은 이 코드를 타지 않는다.
     ========================================================================== */

  /* 여행지 → 영문명 · 아고다 도시 주소 · 나라코드 (아고다 주소는 2026-12-11 확인) */
  var CITYEN = {
    "도쿄": ["Tokyo", "city/tokyo-jp", "jp"],
    "오사카": ["Osaka", "city/osaka-jp", "jp"],
    "후쿠오카": ["Fukuoka", "city/fukuoka-jp", "jp"],
    "삿포로": ["Sapporo", "city/sapporo-jp", "jp"],
    "오키나와": ["Okinawa", "region/okinawa-prefecture-jp", "jp"],
    "나하": ["Naha", "city/naha-jp", "jp"],
    "나고야": ["Nagoya", "", "jp"],
    "다낭": ["Da Nang", "city/da-nang-vn", "vn"],
    "나트랑": ["Nha Trang", "city/nha-trang-vn", "vn"],
    "하노이": ["Hanoi", "city/hanoi-vn", "vn"],
    "호치민": ["Ho Chi Minh City", "city/ho-chi-minh-city-vn", "vn"],
    "푸꾸옥": ["Phu Quoc", "", "vn"],
    "호이안": ["Hoi An", "", "vn"],
    "방콕": ["Bangkok", "city/bangkok-th", "th"],
    "푸켓": ["Phuket", "city/phuket-th", "th"],
    "치앙마이": ["Chiang Mai", "city/chiang-mai-th", "th"],
    "싱가포르": ["Singapore", "city/singapore-sg", "sg"],
    "발리": ["Bali", "city/bali-id", "id"],
    "쿠알라룸푸르": ["Kuala Lumpur", "city/kuala-lumpur-my", "my"],
    "코타키나발루": ["Kota Kinabalu", "", "my"],
    "타이베이": ["Taipei", "city/taipei-tw", "tw"],
    "가오슝": ["Kaohsiung", "", "tw"],
    "홍콩": ["Hong Kong", "city/hong-kong-hk", "hk"],
    "마카오": ["Macau", "city/macau-mo", "mo"],
    "세부": ["Cebu", "city/cebu-ph", "ph"],
    "보라카이": ["Boracay", "", "ph"],
    "마닐라": ["Manila", "city/manila-ph", "ph"],
    "보홀": ["Bohol", "", "ph"],
    "파리": ["Paris", "city/paris-fr", "fr"],
    "로마": ["Rome", "city/rome-it", "it"],
    "런던": ["London", "city/london-gb", "gb"],
    "바르셀로나": ["Barcelona", "city/barcelona-es", "es"],
    "프라하": ["Prague", "city/prague-cz", "cz"],
    "부다페스트": ["Budapest", "city/budapest-hu", "hu"],
    "비엔나": ["Vienna", "city/vienna-at", "at"],
    "이스탄불": ["Istanbul", "city/istanbul-tr", "tr"],
    "두바이": ["Dubai", "city/dubai-ae", "ae"],
    "하와이": ["Honolulu", "", "us"],
    "호놀룰루": ["Honolulu", "", "us"],
    "뉴욕": ["New York", "region/new-york-state-us", "us"],
    "괌": ["Guam", "city/guam-gu", "gu"],
    "사이판": ["Saipan", "", "mp"],
    "시드니": ["Sydney", "city/sydney-au", "au"],
    "밴쿠버": ["Vancouver", "", "ca"],
  };
  function cityMeta(dest) {
    var d = String(dest || "");
    var hit = CITYEN[d] || null;
    if (!hit) {
      Object.keys(CITYEN).forEach(function (k) {
        if (hit) return;
        if (d && (d.indexOf(k) >= 0 || k.indexOf(d) >= 0)) hit = CITYEN[k];
      });
    }
    if (hit) return { en: hit[0], agoda: hit[1], cc: hit[2] };
    var ap = AP[defaultArrAirport(d)] || null;
    return { en: d, agoda: "", cc: ap ? String(ap.cc || "").toLowerCase() : "" };
  }
  /* 인원 — 성인 값이 비어 있으면 여행 인원(s.pax) → 그래도 없으면 2명 */
  function adultsOf(s, p) {
    var a = num(p && p.adults);
    var app = 0;
    try { if (window.BKTRIP && window.BKTRIP.pax) app = num(window.BKTRIP.pax()); } catch (e) {}
    if (!app) app = num(s && s.pax) || 2;
    if (!a || a === 1) a = app; // 저장값이 기본값(1)이면 앱이 보여 주는 여행 인원을 쓴다
    return Math.max(1, a || 2);
  }
  function ymd6(ymd) { return String(ymd || "").replace(/-/g, "").slice(2); }
  function ymdD(ymd) { return String(ymd || "").replace(/-/g, ""); }

  /* ✈️ 항공권 — 스카이스캐너 · 네이버 항공권 · 구글 항공권 */
  function flightURLs(c, p) {
    var a = Math.max(1, num(p.adults, 1)), ch = num(p.children), inf = num(p.infants);
    var dep = c.dep.code, arr = c.arr.code;
    return {
      skyscanner: "https://www.skyscanner.co.kr/transport/flights/" + dep.toLowerCase() + "/" + arr.toLowerCase() +
        "/" + ymd6(c.start) + "/" + ymd6(c.retLocalYmd) + "/?adults=" + a + "&cabinclass=economy",
      naver: "https://flight.naver.com/flights/international/" + dep + "-" + arr + "-" + ymdD(c.start) +
        "/" + arr + "-" + dep + "-" + ymdD(c.retLocalYmd) +
        "?adult=" + a + "&child=" + ch + "&infant=" + inf + "&fareType=Y",
      google: "https://www.google.com/travel/flights?hl=ko&curr=KRW&q=" + encodeURIComponent(
        "Flights from " + dep + " to " + arr + " on " + c.start + " through " + c.retLocalYmd),
    };
  }
  /* 🏨 숙소 — 아고다 · 부킹닷컴 · 트립닷컴 · 에어비앤비 (체크인/아웃은 숙소 N박 기준) */
  function hotelURLs(meta, ci, co, nights, p) {
    var a = Math.max(1, num(p.adults, 1)), ch = num(p.children);
    var en = encodeURIComponent(meta.en);
    return {
      agoda: meta.agoda
        ? "https://www.agoda.com/ko-kr/" + meta.agoda + ".html?checkIn=" + ci + "&los=" + Math.max(1, nights) + "&adults=" + a + "&rooms=1"
        : "https://www.agoda.com/ko-kr/",
      booking: "https://www.booking.com/searchresults.ko.html?ss=" + en + "&checkin=" + ci + "&checkout=" + co +
        "&group_adults=" + a + "&no_rooms=1&group_children=" + ch + "&selected_currency=KRW",
      trip: "https://kr.trip.com/hotels/list?checkin=" + ci + "&checkout=" + co +
        "&adult=" + a + "&children=" + ch,
      airbnb: "https://www.airbnb.co.kr/s/" + encodeURIComponent(String(meta.en).replace(/\s+/g, "-")) +
        "/homes?checkin=" + ci + "&checkout=" + co + "&adults=" + a + (ch ? "&children=" + ch : "") + "&currency=KRW",
    };
  }
  /* 🚕 현지 이동·공항 픽업·패스 — 클룩 · 마이리얼트립 · KKday */
  function moveURLs(dest, c) {
    var q = String(dest || "") + " 공항 픽업";
    return {
      klook: gu("https://www.klook.com/ko/search/result/?query=", q),
      mrt: gu("https://www.myrealtrip.com/search?q=", q),
      kkday: "https://www.kkday.com/ko/product/productlist/" + encodeURIComponent(q),
    };
  }

  /* ==========================================================================
     v114 · 유럽 전용 — 주간·근교 교통패스와 도시 간 기차
     · 체류 기간에 맞춰 주간권(나비고·트래블카드)이나 24~72시간권을 고르게 안내한다
     · 편도 표를 현장에서 사면 비싸다는 점과 유레일 패스·Omio를 함께 보여 준다
     · 링크는 실제로 열리는 주소만 쓴다 (값은 2026-12-13 확인 · 바뀔 수 있음)
     ========================================================================== */
  var EU_CITY = { "파리": 1, "로마": 1, "런던": 1, "바르셀로나": 1, "프라하": 1, "부다페스트": 1, "비엔나": 1, "스위스": 1 };
  var EU_CC = { fr: 1, gb: 1, it: 1, es: 1, ch: 1, cz: 1, hu: 1, at: 1, de: 1, nl: 1, be: 1, pt: 1, gr: 1, pl: 1, dk: 1, se: 1, no: 1, fi: 1, ie: 1, hr: 1, si: 1, sk: 1, ro: 1, bg: 1, lu: 1, mt: 1, cy: 1, ee: 1, lv: 1, lt: 1 };
  var EU_PASS = {
    "파리": {
      name: "나비고 주간권 (Navigo Semaine)",
      line: "월 0시~일 24시 · 1~5존 전체 32.40유로",
      detail: "지하철·버스·RER·트램을 일주일 내내 무제한으로 타요. 베르사유·디즈니랜드·공항 가는 RER까지 이 표 하나로 돼요.",
      alt: "공항버스(루아시버스·오를리버스)와 오를리발은 안 돼요. 1~2일만 다니면 하루권(12유로, 공항 제외)이 나아요.",
      price: "1주 32.40유로",
      q: "파리 교통패스",
      off: ["공식 안내 · 나비고 주간권", "https://www.iledefrance-mobilites.fr/en/titres-et-tarifs/detail/forfait-navigo-semaine"],
    },
    "런던": {
      name: "트래블카드 7일 · 컨택리스 주간 상한",
      line: "1~2존 7일 44.70파운드 (월~일)",
      detail: "지하철·버스·DLR·엘리자베스 라인 무제한이에요. 컨택리스 카드로 타면 표를 안 사도 주간 상한까지만 나가요.",
      alt: "하루 상한은 8.90파운드예요. 오이스터 카드는 보증금 10.50파운드가 따로 들어서 짧은 여행엔 컨택리스가 간단해요.",
      price: "1주 44.70파운드",
      q: "런던 트래블카드",
      off: ["공식 안내 · 요금·상한", "https://tfl.gov.uk/fares/find-fares/caps-and-travelcard-prices"],
    },
    "프라하": {
      name: "24·72시간권",
      line: "24시간 150코루나 · 72시간 350코루나 (앱에서 사면 조금 더 싸요)",
      detail: "지하철·트램·버스·페리를 무제한으로 타요. 공항 가는 119번 버스도 같은 표로 돼요.",
      alt: "공항 전용 버스(AE)는 표가 따로예요. 표는 타기 전에 노란 기계에 꼭 찍어요.",
      price: "24시간 150코루나",
      q: "프라하 교통패스",
      off: ["공식 안내 · 표·요금", "https://pid.cz/en/tickets-and-fare/"],
    },
    "비엔나": {
      name: "24·48·72시간권",
      line: "24시간 8유로 · 48시간 14.10 · 72시간 17.10",
      detail: "지하철·트램·버스 무제한이에요. 표는 타기 전에 찍어요.",
      alt: "일주일이면 7일권(약 19.70유로)이 더 싸요. 공항은 시내 구간이 아니라 S7 기차 표를 따로 사요.",
      price: "24시간 8유로",
      q: "비엔나 교통패스",
      off: ["공식 안내 · 표 안내", "https://www.wienerlinien.at/tickets"],
    },
    "부다페스트": {
      name: "24·72시간권",
      line: "24시간 2,750포린트 · 72시간 5,750포린트",
      detail: "지하철·트램·버스 무제한이에요. 표는 타기 전에 찍어요.",
      alt: "공항 100E 버스는 공항 전용 표가 따로예요.",
      price: "72시간 5,750포린트",
      q: "부다페스트 교통패스",
      off: ["공식 안내 · 요금", "https://bkk.hu/en/tickets-and-passes/prices"],
    },
    "로마": {
      name: "48·72시간권",
      line: "48시간 약 12.50유로 · 72시간 약 18유로",
      detail: "지하철 2개 노선·버스·트램 무제한이에요. 바티칸·콜로세움은 걸어서도 다녀요.",
      alt: "값은 바뀔 수 있어요. 역 자동판매기에서 사면 줄이 짧아요.",
      price: "48시간 12.50유로",
      q: "로마 교통패스",
      off: ["공식 안내 · ATAC 티켓", "https://www.atac.roma.it/en/tickets-and-subscriptions"],
    },
    "바르셀로나": {
      name: "Hola BCN 48·72시간",
      line: "48시간 18.70유로 · 72시간 27.30유로",
      detail: "지하철·버스·트램과 공항 지하철(L9)까지 무제한이에요.",
      alt: "몬주익 케이블카와 야간버스는 안 돼요.",
      price: "48시간 18.70유로",
      q: "바르셀로나 교통패스",
      off: ["공식 안내 · Hola BCN", "https://bcnshop.barcelonaturisme.com/"],
    },
    "스위스": {
      name: "스위스 트래블 패스",
      line: "3일 약 30만원 (4·6·8일권도 있어요)",
      detail: "기차·버스·배를 무제한으로 타고 산악열차는 할인이 붙어요.",
      alt: "한 도시만 머문다면 반값카드나 개별 표가 나을 수 있어요.",
      price: "3일 약 30만원",
      q: "스위스 트래블 패스",
      off: ["공식 안내 · 트래블 패스", "https://www.swisstravelsystem.com/en/"],
    },
  };
  /* 도시별로 자주 가는 도시간 기차 (예상 시간 · 2026-12-13 기준 시간표 통상값) */
  var EU_TRAIN = {
    "파리": [["파리 → 베르사유", "RER C 40분 · 나비고 주간권에 포함"], ["파리 → 런던", "유로스타 2시간 20분 · 미리 살수록 싸요"], ["파리 → 암스테르담", "유로스타 3시간 20분"]],
    "런던": [["런던 → 파리", "유로스타 2시간 20분"], ["런던 → 에든버러", "4시간 20분 · 사전 예매가 훨씬 싸요"], ["런던 → 옥스퍼드", "1시간"]],
    "프라하": [["프라하 → 비엔나", "4시간"], ["프라하 → 부다페스트", "6시간 30분"], ["프라하 → 체스키크룸로프", "기차 3시간 · 버스 3시간"]],
    "비엔나": [["비엔나 → 부다페스트", "2시간 40분"], ["비엔나 → 프라하", "4시간"], ["비엔나 → 잘츠부르크", "2시간 20분"]],
    "부다페스트": [["부다페스트 → 비엔나", "2시간 40분"], ["부다페스트 → 프라하", "6시간 30분"]],
    "로마": [["로마 → 피렌체", "1시간 30분"], ["로마 → 나폴리", "1시간 10분"]],
    "바르셀로나": [["바르셀로나 → 마드리드", "2시간 30분"], ["바르셀로나 → 발렌시아", "3시간"]],
    "스위스": [["취리히 → 루체른", "45분"], ["취리히 → 인터라켄", "2시간"]],
  };
  function isEurope(s) {
    if (!s || s.region !== "overseas" || !s.dest) return false;
    if (EU_CITY[s.dest]) return true;
    var meta = cityMeta(s.dest);
    return !!EU_CC[meta.cc];
  }
  /* 5단계(현지 교통)에 넣는 한 장짜리 안내 — 앱(app.js)이 부른다 */
  function passOption(dest) {
    var p = EU_PASS[String(dest || "")];
    if (!p) return null;
    return {
      nm: "주간·근교 교통패스",
      d: p.name,
      p: p.line,
      link: gu("https://www.klook.com/ko/search/result/?query=", p.q),
      off: p.off,
    };
  }
  window.BKEU = { isEurope: isEurope, passOption: passOption };

  function euTransitHTML(s, r) {
    if (!isEurope(s)) return "";
    var p = EU_PASS[s.dest] || null;
    var rows = EU_TRAIN[s.dest] || [];
    function btn(href, nm, sub) {
      return '<a class="bko-deal-btn" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' +
        esc(nm) + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</a>";
    }
    return '<div class="bko-card bko-eu">' +
      '<div class="bko-h"><b>🎫 교통 패스 · 도시 간 기차</b><span class="bko-chip-time">유럽</span></div>' +
      '<p class="bko-sub">일주일 머물면 <b>주간권</b>, 2~3일이면 <b>24~72시간권</b>이 이득이에요. 가까운 근교 도시나 공항도 같은 표로 다녀요.</p>' +
      (p
        ? '<p class="bko-lbl">🎫 이 도시 주간·근교 패스</p>' +
          '<div class="bko-pass">' +
            '<b>' + esc(p.name) + '</b>' +
            '<span class="bko-pass-line">' + esc(p.line) + '</span>' +
            '<span>' + esc(p.detail) + '</span>' +
            '<span class="bko-pass-alt">' + esc(p.alt) + '</span>' +
          '</div>' +
          '<div class="bko-deal-row">' +
            btn(gu("https://www.klook.com/ko/search/result/?query=", p.q), "클룩", "패스 찾기") +
            btn(p.off[1], "공식 안내", "요금·규정") +
          '</div>'
        : '<p class="bko-note2">이 도시는 패스 정보를 아직 넣지 않았어요. 아래 기차 안내만 참고하세요.</p>') +
      '<p class="bko-lbl">🚄 도시 간 기차</p>' +
      '<p class="bko-warn">현장에서 편도 표를 바로 끊으면 1~2시간 거리도 20만 원 가까이 나올 수 있어요. 미리 사거나 패스를 쓰면 훨씬 싸요.</p>' +
      (rows.length
        ? '<ul class="bko-routes">' + rows.map(function (x) {
            return '<li><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></li>';
          }).join("") + '</ul>'
        : '') +
      '<div class="bko-deal-row">' +
        btn(gu("https://www.klook.com/ko/search/result/?query=", "유레일 패스"), "유레일 패스", "클룩") +
        btn("https://www.eurail.com/ko/rail-passes", "유레일 공식", "가격·노선") +
        btn("https://www.omio.co.kr/trains/europe", "Omio", "기차 사전예매") +
      '</div>' +
      '<p class="bko-fine">유레일 패스도 고속열차·야간열차는 좌석 예약비가 따로 붙어요. 기차표는 보통 3~6개월 전에 열리고, 동유럽 노선은 60일 전에 열려요. 값은 2026-12-13에 확인한 값이라 바뀔 수 있어요.</p>' +
      "</div>";
  }

  /* ==========================================================================
     v119 · 🧭 가이드맨 — 동남아·대만 지역별 자유패키지 검색 · 바로 이용
     --------------------------------------------------------------------------
     · 16개 지점 이름·공식 지점 주소·지점별 카톡 채널은 2026-12-13
       guideman.kr/shop/{지점}/main 의 지점 페이지에서 직접 확인했다.
     · 네이버 카페 주소는 확인된 지점만 넣고, 확인하지 못한 지점은 주소를
       추측하지 않고 '네이버 카페 검색'으로 연결한다.
     · 이 앱은 가이드맨과 제휴하지 않았다. 견적·결제는 가이드맨에서 직접 한다.
     ========================================================================== */
  var GM_PHONE = "16440435";
  var GM = [
    { code: "dad", ko: "다낭", gm: "다낭가이드맨", country: "베트남", flag: "🇻🇳", en: "Da Nang",
      alias: ["다낭시"], tip: "바나힐·호이안·온천",
      shop: "https://guideman.kr/shop/dad/main",
      kakao: "https://pf.kakao.com/_tmRxmj/chat",
      cafe: "https://cafe.naver.com/guidemandanang" },
    { code: "pqc", ko: "푸꾸옥", gm: "푸꾸옥가이드맨", country: "베트남", flag: "🇻🇳", en: "Phu Quoc",
      alias: ["푸쿽", "푸꾸옥섬"], tip: "빈원더스·사파리·호핑",
      shop: "https://guideman.kr/shop/pqc/main",
      kakao: "https://pf.kakao.com/_xjyPBxb/chat",
      cafe: "https://cafe.naver.com/phuquocguideman" },
    { code: "nha", ko: "나트랑", gm: "나트랑가이드맨", country: "베트남", flag: "🇻🇳", en: "Nha Trang",
      alias: ["나짱", "냐짱"], tip: "포나가르·빈펄·호핑",
      shop: "https://guideman.kr/shop/nha/main",
      kakao: "https://pf.kakao.com/_vTxhNT/chat",
      cafe: "https://cafe.naver.com/nhatrangguideman" },
    { code: "han", ko: "하노이", gm: "하노이가이드맨", country: "베트남", flag: "🇻🇳", en: "Hanoi",
      alias: ["하노이시"], tip: "하롱베이·사파·닌빈",
      shop: "https://guideman.kr/shop/han/main",
      kakao: "https://pf.kakao.com/_suuJG/chat",
      cafe: "" },
    { code: "sgn", ko: "호치민", gm: "호치민가이드맨", country: "베트남", flag: "🇻🇳", en: "Ho Chi Minh",
      alias: ["호찌민", "사이공"], tip: "무이네·메콩·시티",
      shop: "https://guideman.kr/shop/sgn/main",
      kakao: "https://pf.kakao.com/_dHvDxj/chat",
      cafe: "" },
    { code: "bkk", ko: "방콕", gm: "방콕가이드맨", country: "태국", flag: "🇹🇭", en: "Bangkok",
      alias: ["방콕파타야"], tip: "방콕·파타야",
      shop: "https://guideman.kr/shop/bkk/main",
      kakao: "https://pf.kakao.com/_vvRxmj/chat",
      cafe: "https://cafe.naver.com/bangkokguideman" },
    { code: "chm", ko: "치앙마이", gm: "치앙마이가이드맨", country: "태국", flag: "🇹🇭", en: "Chiang Mai",
      alias: ["치앙라이"], tip: "코끼리·도이수텝",
      shop: "https://guideman.kr/shop/chm/main",
      kakao: "https://pf.kakao.com/_bxbuJG/chat",
      cafe: "https://cafe.naver.com/chiangmaiguideman" },
    { code: "hkt", ko: "푸켓", gm: "푸켓가이드맨", country: "태국", flag: "🇹🇭", en: "Phuket",
      alias: ["푸껫", "피피섬"], tip: "라차섬·피피·올드타운",
      shop: "https://guideman.kr/shop/hkt/main",
      kakao: "https://pf.kakao.com/_axcjzn/chat",
      cafe: "" },
    { code: "ceb", ko: "세부", gm: "세부가이드맨", country: "필리핀", flag: "🇵🇭", en: "Cebu",
      alias: ["세부시"], tip: "오슬롭·호핑·시티",
      shop: "https://guideman.kr/shop/ceb/main",
      kakao: "https://pf.kakao.com/_xaMTaV/chat",
      cafe: "https://cafe.naver.com/cebuguideman" },
    { code: "tag", ko: "보홀", gm: "보홀가이드맨", country: "필리핀", flag: "🇵🇭", en: "Bohol",
      alias: ["타그빌라란", "보홀섬"], tip: "초콜릿힐·나팔링",
      shop: "https://guideman.kr/shop/tag/main",
      kakao: "https://pf.kakao.com/_PxodWj/chat",
      cafe: "https://cafe.naver.com/boholguideman" },
    { code: "mph", ko: "보라카이", gm: "보라카이가이드맨", country: "필리핀", flag: "🇵🇭", en: "Boracay",
      alias: ["보라카이섬", "칼리보"], tip: "화이트비치·호핑·선셋",
      shop: "https://guideman.kr/shop/mph/main",
      kakao: "https://pf.kakao.com/_xneAxmj/chat",
      cafe: "https://cafe.naver.com/boraguideman" },
    { code: "crk", ko: "클락", gm: "클락가이드맨", country: "필리핀", flag: "🇵🇭", en: "Clark",
      alias: ["앙헬레스", "수빅"], tip: "클락·앙헬레스",
      shop: "https://guideman.kr/shop/crk/main",
      kakao: "https://pf.kakao.com/_rxcDFG/chat",
      cafe: "" },
    { code: "bki", ko: "코타키나발루", gm: "코타키나발루가이드맨", country: "말레이시아", flag: "🇲🇾", en: "Kota Kinabalu",
      alias: ["코타", "사바"], tip: "선셋·반딧불·섬호핑",
      shop: "https://guideman.kr/shop/bki/main",
      kakao: "https://pf.kakao.com/_xfNRxmj/chat",
      cafe: "https://cafe.naver.com/kotaguideman" },
    { code: "dps", ko: "발리", gm: "발리가이드맨", country: "인도네시아", flag: "🇮🇩", en: "Bali",
      alias: ["덴파사르", "우붓"], tip: "우붓·울루와투·스미냑",
      shop: "https://guideman.kr/shop/dps/main",
      kakao: "https://pf.kakao.com/_nwKun/chat",
      cafe: "" },
    { code: "tpe", ko: "타이베이", gm: "타이베이가이드맨", country: "대만", flag: "🇹🇼", en: "Taipei",
      alias: ["타이페이", "대만"], tip: "101·지우펀·야시장",
      shop: "https://guideman.kr/shop/tpe/main",
      kakao: "https://pf.kakao.com/_xokRxmj/chat",
      cafe: "" },
    { code: "khh", ko: "가오슝", gm: "가오슝가이드맨", country: "대만", flag: "🇹🇼", en: "Kaohsiung",
      alias: ["까오슝", "가오슝시"], tip: "치진·야시장·불광산",
      shop: "https://guideman.kr/shop/khh/main",
      kakao: "https://pf.kakao.com/_NsxdTX/chat",
      cafe: "" }
  ];
  var GM_SEL = "";   // 손님이 눌러 고른 지점
  var GM_FOR = "";   // 그때의 여행지 (여행지가 바뀌면 추천으로 되돌린다)
  var GM_OPEN = null; // 접이식 열림 상태 (null이면 여행지에 맞는 지점이 있을 때 펼침)

  function gmNorm(v) {
    return String(v == null ? "" : v).replace(/\s+/g, "").replace(/가이드맨/g, "").toLowerCase();
  }
  function gmByCode(code) {
    for (var i = 0; i < GM.length; i++) if (GM[i].code === code) return GM[i];
    return null;
  }
  /* 지금 고른 여행지 → 가이드맨 지점 (없으면 null) */
  function gmFind(dest) {
    var d = gmNorm(dest);
    if (!d) return null;
    for (var i = 0; i < GM.length; i++) {
      var g = GM[i];
      if (gmNorm(g.ko) === d) return g;
      for (var k = 0; k < (g.alias || []).length; k++) if (gmNorm(g.alias[k]) === d) return g;
    }
    return null;
  }
  function gmCur(s) {
    var d = (s && s.dest) || "";
    if (GM_SEL && GM_FOR === d) return gmByCode(GM_SEL) || gmFind(d) || GM[0];
    return gmFind(d) || GM[0];
  }
  function gmSearchURL(g) {
    return "https://search.naver.com/search.naver?ssc=tab.cafe.all&query=" + encodeURIComponent(g.ko + "가이드맨");
  }
  function gmOneHTML(g, rec0) {
    var now = !!(rec0 && rec0.code === g.code);
    var cafe = "";
    if (g.cafe) {
      cafe = '<a class="bko-gm-btn" href="' + esc(g.cafe) + '" target="_blank" rel="noopener noreferrer"><b aria-hidden="true">📖</b> 네이버 카페<small>후기·이벤트</small></a>';
    } else {
      // 카페 주소를 확인하지 못한 지점 — 주소를 추측하지 않고 검색으로 보낸다
      cafe = '<a class="bko-gm-btn" href="' + esc(gmSearchURL(g)) + '" target="_blank" rel="noopener noreferrer"><b aria-hidden="true">🔎</b> 카페 찾기<small>네이버 카페 검색</small></a>';
    }
    return '<div class="bko-gm-head"><b>' + esc(g.gm) + "</b>" +
        (now ? '<span class="bko-gm-now">지금 고른 여행지</span>' : "") +
        '<span class="bko-gm-sub">' + esc(g.country + " · " + g.tip) + "</span></div>" +
      '<div class="bko-gm-links">' +
        '<a class="bko-gm-btn chat" href="' + esc(g.kakao) + '" target="_blank" rel="noopener noreferrer"><b aria-hidden="true">💬</b> 카톡 상담<small>평일 상담</small></a>' +
        cafe +
        '<a class="bko-gm-btn" href="' + esc(g.shop) + '" target="_blank" rel="noopener noreferrer"><b aria-hidden="true">🏷️</b> 지점·견적<small>상품 보기</small></a>' +
        '<a class="bko-gm-btn tel" href="tel:' + GM_PHONE + '"><b aria-hidden="true">📞</b> 1644-0435<small>대표전화</small></a>' +
      "</div>";
  }
  function gmBodyHTML(s) {
    var rec0 = gmFind(s && s.dest);
    var cur = gmCur(s);
    // 지금 여행지에 맞는 지점을 맨 앞으로
    var list = GM.slice();
    if (rec0) list = [rec0].concat(list.filter(function (x) { return x.code !== rec0.code; }));
    return '<p class="bko-sub">지역 이름을 검색하거나 아래에서 고르면, 그 지역 <b>가이드맨</b> 카톡·카페·전화로 바로 이어져요.</p>' +
      '<div class="bko-gm-search">' +
        '<input class="bko-gm-q" type="text" inputmode="search" autocomplete="off" maxlength="20" ' +
          'placeholder="예: 다낭, 푸꾸옥, 보홀, 코타키나발루" aria-label="가이드맨 지역 검색" />' +
        '<button class="bko-gm-x" type="button" data-bko="gmclear" aria-label="검색어 지우기"><span aria-hidden="true">✕</span></button>' +
      "</div>" +
      '<div class="bko-gm-chips" role="group" aria-label="가이드맨 지점 16곳">' +
        list.map(function (g) {
          var on = g.code === cur.code;
          return '<button class="bko-gm-chip' + (on ? " is-on" : "") + '" type="button" data-bko="gm" data-c="' + esc(g.code) +
            '" aria-pressed="' + (on ? "true" : "false") + '" title="' + esc(g.country + " " + g.gm) + '">' + esc(g.ko) + "</button>";
        }).join("") +
      "</div>" +
      '<p class="bko-gm-none" hidden>찾는 지역이 없어요. 위 목록에 없으면 대표전화 1644-0435로 물어보세요.</p>' +
      '<div class="bko-gm-one">' + gmOneHTML(cur, rec0) + "</div>" +
      '<p class="bko-fine">노쇼핑·노옵션 · 현지 한국인 직원이 우리 일행만 데려가는 단독 자유패키지예요. ' +
        "대표전화 <b>1644-0435</b> · 평일 09:00~18:00 (점심 13:00~14:00, 토·일·공휴일 쉼) · " +
        '<a href="https://guideman.kr/consult" target="_blank" rel="noopener noreferrer">지점별 카톡 상담 한눈에 보기</a><br />' +
        "이 앱은 가이드맨과 제휴하지 않았어요. 카페·카톡은 가이드맨이 운영하는 화면을 열어 줄 뿐이고, 견적·예약·결제는 가이드맨과 직접 해요. " +
        "카페 주소를 확인하지 못한 지점은 <b>네이버 카페 검색</b>으로 이어져요. (확인일 2026-12-13)</p>";
  }
  /* 접이식 카드 — 여행지에 맞는 지점이 있으면 펼쳐서 바로 보여 준다 */
  function gmCardHTML(s) {
    if (!gmShow(s)) return "";
    var rec0 = gmFind(s && s.dest);
    var open = GM_OPEN == null ? !!rec0 : !!GM_OPEN;
    return '<details class="bko-fold bko-gm-fold"' + (open ? " open" : "") + ">" +
      '<summary><span aria-hidden="true">🧭</span> 가이드맨 지역별 자유패키지 <small>' +
        esc(rec0 ? rec0.gm + " · 16곳 검색" : "동남아·대만 16곳 · 검색") + "</small></summary>" +
      '<div class="bko-card bko-gm">' + gmBodyHTML(s) + "</div></details>";
  }
  function gmPaint(box) {
    if (!box) return;
    var s = S() || {};
    var rec0 = gmFind(s.dest);
    var cur = gmCur(s);
    $$(".bko-gm-chip", box).forEach(function (c) {
      var on = c.getAttribute("data-c") === cur.code;
      c.classList.toggle("is-on", on);
      c.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var one = box.querySelector(".bko-gm-one");
    if (one) one.innerHTML = gmOneHTML(cur, rec0);
  }
  /* 검색어로 칩을 거르고, 한 곳만 남으면 그 지점을 바로 펼친다 */
  function gmFilter(box) {
    if (!box) return;
    var qEl = box.querySelector(".bko-gm-q");
    var q = gmNorm(qEl ? qEl.value : "");
    var seen = 0, only = null;
    $$(".bko-gm-chip", box).forEach(function (c) {
      var g = gmByCode(c.getAttribute("data-c"));
      var hay = g ? gmNorm(g.ko + g.gm + g.en + g.country + g.code + (g.alias || []).join("")) : "";
      var hit = !q || hay.indexOf(q) >= 0;
      c.hidden = !hit;
      if (hit) { seen++; only = g; }
    });
    var none = box.querySelector(".bko-gm-none");
    if (none) none.hidden = !(q && !seen);
    if (q && seen === 1 && only) {
      GM_SEL = only.code;
      GM_FOR = (S() || {}).dest || "";
      if (!box.closest("details") || !box.closest("details").open) {
        var d = box.closest("details");
        if (d) d.open = true;
      }
    }
    gmPaint(box);
  }
  /* 가이드맨 카드는 동남아(권역)·대만 지점이 있는 도시에서만 — 중국은 아래 🐼 카드가 맡는다 */
  function gmShow(s) {
    if (!s || s.region !== "overseas") return false;
    if (s.area === "china") return false;
    if (cnFind(s.dest)) return false;
    if (gmFind(s.dest)) return true;
    return s.area === "sea";
  }

  /* ==========================================================================
     v124 · 🐼 중국 단독 자유패키지 · 중국 여행 카페
     --------------------------------------------------------------------------
     · 중국 권역(또는 중국 도시)을 골랐을 때만 뜬다. 동남아·대만은 🧭 가이드맨 카드.
     · 업체가 다루는 도시·공식 주소·전화·카톡은 2026-12-13에 각 업체 공식 화면에서
       직접 확인했다. (판다투어 코스 목록 / 로투차 데이투어 / 세상에없는여행 지역 메뉴
       / 우선투어 현지 사무소 안내)
     · 이 앱은 업체·카페와 제휴하지 않았다. 견적·결제는 업체와 직접 한다.
     ========================================================================== */
  var CN_CITY = [
    { code: "jjg", ko: "장가계", q: "장가계", tip: "천문산·삼림공원·부용진", alias: ["장가계시"] },
    { code: "sha", ko: "상하이", q: "상하이", tip: "와이탄·예원·디즈니랜드", alias: ["상해", "상하이시"] },
    { code: "bei", ko: "베이징", q: "베이징", tip: "자금성·만리장성", alias: ["북경"] },
    { code: "qin", ko: "칭다오", q: "칭다오", tip: "구시가지·맥주박물관", alias: ["청도"] },
    { code: "xia", ko: "시안", q: "시안", tip: "병마용·성벽·화청지", alias: ["서안"] },
    { code: "hain", ko: "하이난", q: "싼야", tip: "싼야·삼아 바다·리조트", alias: ["싼야", "삼아", "하이난성", "싼야시"] },
    { code: "gui", ko: "계림", q: "계림", tip: "리장강·양삭·용척계전", alias: ["구이린", "계림시"] },
    { code: "bai", ko: "백두산", q: "백두산", tip: "천지·노천온천", alias: [] },
    { code: "tai", ko: "태항산", q: "태항산", tip: "동양의 그랜드캐년", alias: [] },
    { code: "yun", ko: "윈난", q: "윈난", tip: "리장·샹그릴라·호도협", alias: ["운남", "리장", "여강"] },
    { code: "cdu", ko: "충칭·청두", q: "충칭", tip: "충칭 야경·청두 판다", alias: ["충칭", "청두", "중경"] },
    { code: "dal", ko: "다롄", q: "다롄", tip: "해안·구시가지", alias: ["대련"] }
  ];
  var CN_CO = [
    { id: "panda", nm: "판다투어", tag: "중국 현지 여행사",
      note: "노쇼핑·노옵션 단독 · 카톡 ID pandatour",
      tel: "07076607363", telTx: "070-7660-7363",
      links: [
        { ic: "🏠", t: "홈페이지", s: "공식", u: "https://www.pandatour.co.kr/" },
        { ic: "🗺️", t: "코스·견적", s: "지역별 코스", u: "https://www.pandatour.co.kr/theme/pandatour_v2/html/business/course.php" },
        /* v130 — 판다투어가 공식 예약문의 페이지에 걸어 둔 오픈카톡 (방 이름: 판다투어-중국현지 여행사) */
        { ic: "💬", t: "카톡 상담", s: "오픈채팅", cls: "chat", u: "https://open.kakao.com/o/s6wdJuYi" }
      ],
      serves: ["jjg", "tai", "bai", "gui", "qin", "xia", "sha", "bei", "yun", "cdu", "dal"] },
    { id: "lotocha", nm: "로투차", tag: "장가계·하이난 특화",
      note: "로컬투어차이나 · 카톡 ID Buta200",
      tel: "01055722601", telTx: "010-5572-2601",
      links: [
        { ic: "🏠", t: "홈페이지", s: "공식", u: "https://localtourchina.com/" },
        { ic: "🚐", t: "프라이빗 투어", s: "단독 일정", u: "https://localtourchina.com/private-tour.html" },
        { ic: "📖", t: "네이버 카페", s: "후기·정보", u: "https://cafe.naver.com/lotocha" },
        { ic: "💬", t: "카톡 상담", s: "로컬투어차이나", cls: "chat", u: "https://pf.kakao.com/_hvrmn/chat" }
      ],
      serves: ["jjg", "hain"] },
    { id: "only", nm: "세상에없는여행", tag: "소규모 맞춤",
      note: "2인부터 단독 진행 · 상하이·장가계·시안 등",
      tel: "027373300", telTx: "02-737-3300",
      links: [
        { ic: "🏠", t: "홈페이지", s: "공식", u: "https://www.onlytour.co.kr/" },
        { ic: "💬", t: "카톡 상담", s: "카카오채널", cls: "chat", u: "https://pf.kakao.com/_Vxijgj/chat" },
        { ic: "📖", t: "네이버 카페", s: "여행 후기", u: "https://cafe.naver.com/powerrua" }
      ],
      serves: ["sha", "xia", "jjg", "qin", "cdu", "dal", "bai", "tai", "bei", "yun"] },
    { id: "woosun", nm: "우선투어", tag: "현지 직영",
      note: "베이징·상하이·장가계 사무소 직영 · 한 팀 최대 8명",
      links: [
        { ic: "🏠", t: "홈페이지", s: "현지 여행사", u: "https://www.junggukyeohaeng.net/travel-agency/" },
        { ic: "💬", t: "WhatsApp", s: "상담", cls: "chat", u: "https://wa.me/8617709717171" }
      ],
      serves: ["bei", "sha", "jjg", "qin"] },
    { id: "mrt", nm: "마이리얼트립", tag: "1일 투어",
      note: "그 도시 차량+가이드 1일 투어를 바로 검색",
      serves: [] }
  ];
  var CN_SEL = "";   // 손님이 눌러 고른 도시
  var CN_FOR = "";   // 그때의 여행지·권역 (바뀌면 추천으로 되돌린다)
  var CN_OPEN = null; // 접이식 열림 상태

  function cnNorm(v) {
    return String(v == null ? "" : v).replace(/\s+/g, "").toLowerCase();
  }
  function cnByCode(code) {
    for (var i = 0; i < CN_CITY.length; i++) if (CN_CITY[i].code === code) return CN_CITY[i];
    return null;
  }
  /* 지금 고른 여행지 → 중국 도시 (없으면 null) */
  function cnFind(dest) {
    var d = cnNorm(dest);
    if (!d) return null;
    for (var i = 0; i < CN_CITY.length; i++) {
      var c = CN_CITY[i];
      if (cnNorm(c.ko) === d || cnNorm(c.q) === d) return c;
      for (var k = 0; k < (c.alias || []).length; k++) if (cnNorm(c.alias[k]) === d) return c;
    }
    return null;
  }
  /* 중국 여행 화면일 때만 (권역이 중국이거나, 고른 도시가 중국 도시) */
  function cnShow(s) {
    if (!s || s.region !== "overseas") return false;
    if (s.area === "china") return true;
    return !!cnFind(s.dest);
  }
  function cnKey(s) { return ((s && s.area) || "") + "|" + ((s && s.dest) || ""); }
  function cnCur(s) {
    var key = cnKey(s);
    if (CN_SEL && CN_FOR === key) return cnByCode(CN_SEL) || cnFind(s && s.dest) || CN_CITY[0];
    return cnFind(s && s.dest) || CN_CITY[0];
  }
  function cnMRT(c) {
    return "https://www.myrealtrip.com/search?q=" + encodeURIComponent(c.q + " 단독 투어");
  }
  function cnBtn(ic, t, s, u, cls, tel) {
    var tag = tel ? "tel:" : "";
    return '<a class="bko-gm-btn' + (cls ? " " + cls : "") + '" href="' + esc(tag + u) + '"' +
      (tel ? "" : ' target="_blank" rel="noopener noreferrer"') +
      '><b aria-hidden="true">' + ic + "</b> " + esc(t) + "<small>" + esc(s) + "</small></a>";
  }
  /* 고른 도시를 다루는 업체만 추린다 (마이리얼트립은 어느 도시든 검색) */
  function cnCos(c) {
    return CN_CO.filter(function (co) {
      if (co.id === "mrt") return true;
      return (co.serves || []).indexOf(c.code) >= 0;
    });
  }
  function cnCoHTML(co, c) {
    var btns = "";
    if (co.id === "mrt") {
      btns = cnBtn("🔎", "1일투어 검색", "차량+가이드", cnMRT(c));
    } else {
      btns = (co.links || []).map(function (l) { return cnBtn(l.ic, l.t, l.s, l.u, l.cls); }).join("") +
        (co.tel ? cnBtn("📞", "전화", co.telTx, co.tel, "tel", true) : "");
    }
    return '<div class="bko-cn-co"><div class="bko-cn-top"><b>' + esc(co.nm) + "</b>" +
      (co.tag ? '<span class="bko-cn-tag">' + esc(co.tag) + "</span>" : "") + "</div>" +
      '<div class="bko-cn-note">' + esc(co.note) + "</div>" +
      '<div class="bko-gm-links">' + btns + "</div></div>";
  }
  function cnOneHTML(c) {
    return '<div class="bko-cn-head"><b>' + esc(c.ko) + " 단독투어</b>" +
        '<span class="bko-cn-now">' + esc(cnCos(c).length) + "곳</span>" +
        '<span class="bko-cn-sub">' + esc(c.tip) + "</span></div>" +
      cnCos(c).map(function (co) { return cnCoHTML(co, c); }).join("") +
      '<div class="bko-cn-cafe"><div class="bko-cn-top"><b>🗣️ 중국 여행 카페</b>' +
        '<span class="bko-cn-tag">후기·질문</span></div>' +
        '<div class="bko-cn-note">가기 전에 물어보고, 다녀와서 후기를 남기는 곳이에요.</div>' +
        '<div class="bko-gm-links">' +
          cnBtn("📖", "중여커", "중국여행자커뮤니티", "https://cafe.naver.com/chinatripatoz") +
          cnBtn("📖", "중정공", "중국 대표 카페", "https://cafe.naver.com/zhcafe") +
        "</div></div>";
  }
  function cnBodyHTML(s) {
    var cur = cnCur(s);
    return '<p class="bko-sub">도시를 검색하거나 아래에서 고르면, 그 도시 <b>중국 단독투어</b>(가이드·차량) 업체와 <b>여행 카페</b>로 바로 이어져요.</p>' +
      '<div class="bko-gm-search bko-cn-search">' +
        '<input class="bko-cn-q" type="text" inputmode="search" autocomplete="off" maxlength="20" ' +
          'placeholder="예: 장가계, 상하이, 칭다오, 하이난" aria-label="중국 도시 검색" />' +
        '<button class="bko-gm-x bko-cn-x" type="button" data-bko="cnclear" aria-label="검색어 지우기"><span aria-hidden="true">✕</span></button>' +
      "</div>" +
      '<div class="bko-gm-chips bko-cn-chips" role="group" aria-label="중국 도시 12곳">' +
        CN_CITY.map(function (c) {
          var on = c.code === cur.code;
          return '<button class="bko-gm-chip bko-cn-chip' + (on ? " is-on" : "") + '" type="button" data-bko="cn" data-c="' + esc(c.code) +
            '" aria-pressed="' + (on ? "true" : "false") + '" title="' + esc(c.ko + " · " + c.tip) + '">' + esc(c.ko) + "</button>";
        }).join("") +
      "</div>" +
      '<p class="bko-gm-none bko-cn-none" hidden>찾는 도시가 없어요. 위 목록에 없으면 <b>마이리얼트립</b>에서 도시 이름으로 검색해 보세요.</p>' +
      '<div class="bko-cn-one">' + cnOneHTML(cur) + "</div>" +
      '<p class="bko-fine">이 앱은 업체·카페와 제휴하지 않았어요. 견적·예약·결제는 업체와 직접 하고, 카페는 네이버 카페 화면을 열어 줄 뿐이에요. ' +
        "전화·카카오톡은 업체가 공개한 공식 연락처예요. 다루는 도시·값은 바뀔 수 있어요. (확인일 2026-12-13)</p>";
  }
  /* 접이식 카드 — 중국 여행 화면이면 펼쳐서 바로 보여 준다 */
  function cnCardHTML(s) {
    if (!cnShow(s)) return "";
    var cur = cnCur(s);
    var open = CN_OPEN == null ? true : !!CN_OPEN;
    return '<details class="bko-fold bko-cn-fold"' + (open ? " open" : "") + ">" +
      '<summary><span aria-hidden="true">🐼</span> 중국 단독 자유패키지 · 여행 카페 <small>' +
        esc(cur.ko + " · " + CN_CITY.length + "개 도시 검색") + "</small></summary>" +
      '<div class="bko-card bko-cn">' + cnBodyHTML(s) + "</div></details>";
  }
  function cnPaint(box) {
    if (!box) return;
    var s = S() || {};
    var cur = cnCur(s);
    $$(".bko-cn-chip", box).forEach(function (c) {
      var on = c.getAttribute("data-c") === cur.code;
      c.classList.toggle("is-on", on);
      c.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var one = box.querySelector(".bko-cn-one");
    if (one) one.innerHTML = cnOneHTML(cur);
    var d = box.closest("details");
    if (d) {
      var sm = d.querySelector("summary small");
      if (sm) sm.textContent = cur.ko + " · " + CN_CITY.length + "개 도시 검색";
      if (!d.open) d.open = true;
    }
  }
  /* 검색어로 도시 칩을 거르고, 한 곳만 남으면 그 도시를 바로 연다 */
  function cnFilter(box) {
    if (!box) return;
    var qEl = box.querySelector(".bko-cn-q");
    var q = cnNorm(qEl ? qEl.value : "");
    var seen = 0, only = null;
    $$(".bko-cn-chip", box).forEach(function (c) {
      var g = cnByCode(c.getAttribute("data-c"));
      var hay = g ? cnNorm(g.ko + g.q + g.tip + (g.alias || []).join("")) : "";
      var hit = !q || hay.indexOf(q) >= 0;
      c.hidden = !hit;
      if (hit) { seen++; only = g; }
    });
    var none = box.querySelector(".bko-cn-none");
    if (none) none.hidden = !(q && !seen);
    if (q && seen === 1 && only) {
      CN_SEL = only.code;
      CN_FOR = cnKey(S() || {});
    }
    cnPaint(box);
  }

  /* 3단계 예약·확정 맨 위 — 날짜·인원이 미리 채워진 원클릭 비교 버튼 */
  function dealHTML(s, r) {
    var p = r.p;
    var c = computeTrip(s, r);
    var meta = cityMeta(s.dest);
    var nights = Math.max(1, num(s.nights, 1));
    var ci = c.hotelYmd || c.start;
    var co = c.retLocalYmd;
    if (diffDays(ci, co) < 1) co = addDaysStr(ci, nights);
    var pp = { adults: adultsOf(s, p), children: num(p.children), infants: num(p.infants) };
    var fl = flightURLs(c, pp);
    var ho = hotelURLs(meta, ci, co, diffDays(ci, co) || nights, pp);
    var mv = moveURLs(s.dest, c);
    var pax = pp.adults + pp.children;
    function btn(href, nm, sub) {
      return '<a class="bko-deal-btn" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' +
        esc(nm) + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</a>";
    }
    return '<div class="bko-card bko-deal" id="bkoDeal">' +
      '<div class="bko-h"><b>✈️🏨 이동·숙소 최저가 비교</b><span class="bko-chip-time">날짜·인원 자동</span></div>' +
      '<p class="bko-sub">' + esc(dateKo(c.start)) + " ~ " + esc(mdKo(co)) + " · " + esc(c.days + "일") +
        " · 어른 " + esc(pp.adults) + (pp.children ? "·어린이 " + esc(pp.children) : "") +
        " · " + esc(c.dep.code + " → " + c.arr.code) + "<br>예약 사이트를 누르면 이 여행 조건이 들어간 검색 화면이 열려요.</p>" +

      '<p class="bko-lbl">✈️ 항공권 <span class="bko-opt">' + esc(mdKo(c.start) + " ~ " + mdKo(c.retLocalYmd) + " · " + pax + "명") + "</span></p>" +
      '<div class="bko-deal-row">' +
        btn(fl.skyscanner, "스카이스캐너", "최저가 비교") +
        btn(fl.naver, "네이버 항공권", "국내 결제") +
        btn(fl.google, "구글 항공권", "가격 추이") +
      "</div>" +

      '<p class="bko-lbl">🏨 숙소 <span class="bko-opt">체크인 ' + esc(mdKo(ci)) + ' · 체크아웃 ' + esc(mdKo(co)) + ' (' +
        esc(diffDays(ci, co) || nights) + "박)" + "</span></p>" +
      '<div class="bko-deal-row four">' +
        btn(ho.agoda, "아고다", "동남아 강세") +
        btn(ho.booking, "부킹닷컴", "무료 취소") +
        btn(ho.trip, "트립닷컴", "항공+숙소") +
        btn(ho.airbnb, "에어비앤비", "집·방") +
      "</div>" +

      '<p class="bko-lbl">🚕 현지 이동·공항 픽업</p>' +
      '<div class="bko-deal-row">' +
        btn(mv.klook, "클룩", "픽업·패스") +
        btn(mv.mrt, "마이리얼트립", "한국어") +
        btn(mv.kkday, "KKday", "픽업·투어") +
      "</div>" +

      '<p class="bko-fine">버튼은 그 사이트의 검색 화면을 여는 링크예요. 앱이 실시간 최저가를 직접 불러오지는 않아요(제휴 API 없음). ' +
        "사이트마다 도시·날짜를 한 번 더 확인해야 할 수 있어요. 예약을 마치면 아래 <b>🎫 예약 관리</b>에 상태를 적어 두세요 — 사이트를 열기만 해서는 예약으로 잡히지 않아요.</p>" +
      "</div>";
  }

  /* ==========================================================================
     ② ℹ️ 장소·할인 — 인기 관광지 설명 + 할인 티켓 비교
     n: 한국어 이름 · a: 별칭(현지어·영어) · t: 한 줄 설명 · h: 추천 시간
     f: 무료/유료 · tip: 절약 팁 · ll: [위도, 경도] (지도에 바로 찍기)
     확인일 2026-12-11 · 값은 바뀔 수 있어 '무료/유료'와 방법만 적는다.
     ========================================================================== */
  var SPOTS = {
    "도쿄": [
      { n: "센소지", a: ["Senso-ji", "浅草寺", "아사쿠사", "Asakusa"], t: "도쿄에서 가장 오래된 절(628년). 가미나리몬 큰 등과 나카미세 상점가가 이어져요.", h: "아침 7~9시 (사람 적음)", f: "무료", tip: "경내는 무료예요. 오미쿠지·부적만 유료(동전 준비). 나카미세 상점가는 10시 넘으면 매우 붐벼요.", ll: [35.7148, 139.7967] },
      { n: "도쿄 스카이트리", a: ["Tokyo Skytree", "東京スカイツリー", "스카이트리"], t: "높이 634m 전망 타워. 350m 전망대와 450m 회랑에서 도쿄가 한눈에 보여요.", h: "해질 무렵 (낮·밤 경치 둘 다)", f: "유료", tip: "전망대는 시간 지정 사전권이 줄이 짧아요. 클룩·마이리얼트립 사전권이 현장보다 싼 경우가 많아요.", ll: [35.7101, 139.8107] },
      { n: "시부야 스크램블 교차로", a: ["渋谷スクランブル交差点", "Shibuya Crossing", "시부야"], t: "한 번에 수천 명이 건너는 세계에서 가장 붐비는 횡단보도. 전망대에서 내려다보면 장관이에요.", h: "저녁 6~9시 (네온 불빛)", f: "무료", tip: "거리는 무료예요. 시부야 스카이 전망대는 유료라 사전권이 싸요.", ll: [35.6595, 139.7005] },
      { n: "우에노 공원", a: ["上野公園", "Ueno Park"], t: "박물관·미술관·동물원이 모여 있는 큰 공원. 벚꽃철에는 도쿄에서 제일 붐벼요.", h: "오전 9~11시", f: "무료", tip: "공원은 무료, 국립박물관·동물원은 유료예요. 박물관은 예약 없이 현장 발권돼요.", ll: [35.7148, 139.7736] },
      { n: "도쿄타워", a: ["東京タワー", "Tokyo Tower"], t: "빨간 철탑 전망대. 도쿄의 옛 랜드마크예요.", h: "해질녘", f: "유료", tip: "전망대는 유료. 아래 공원·주변 산책로에서 보는 것만으로도 충분해요.", ll: [35.6586, 139.7454] },
      { n: "도쿄 디즈니랜드", a: ["東京ディズニーランド", "Tokyo Disneyland", "디즈니랜드", "디즈니"], t: "하루를 꽉 채우는 테마파크. 마이하마역에서 디즈니 리조트 라인으로 이동해요.", h: "개장 직후 입장", f: "유료", tip: "1일권은 날짜 지정 사전권이 현장보다 싸고, 인기 어트랙션 대기시간 앱(도쿄디즈니리조트)을 꼭 켜 두세요.", ll: [35.6329, 139.8804] },
      { n: "아키하바라", a: ["秋葉原", "Akihabara"], t: "전자제품·애니메이션 거리. 면세 상점이 많아요.", h: "오후", f: "무료", tip: "구경은 무료. 면세는 여권 필요하고, 상점마다 면세 기준이 달라요.", ll: [35.6984, 139.7731] },
    ],
    "오사카": [
      { n: "오사카성", a: ["大阪城", "Osaka Castle"], t: "도요토미 히데요시가 지은 성. 천수각 전망과 공원 산책이 좋아요.", h: "아침 9~10시", f: "무료(공원)·유료(천수각)", tip: "공원은 무료, 천수각만 유료예요. 현장 발권 가능하지만 오전이 줄이 짧아요.", ll: [34.6873, 135.5262] },
      { n: "도톤보리", a: ["道頓堀", "Dotonbori", "글리코"], t: "글리코 간판으로 유명한 맛집·야경 거리. 강변 산책로가 이어져요.", h: "저녁 7시 이후", f: "무료", tip: "거리 구경은 무료. 유명 맛집은 줄이 길어 오픈런(개장 직전 도착)이 유리해요.", ll: [34.6687, 135.5013] },
      { n: "유니버설 스튜디오 재팬", a: ["USJ", "Universal Studios Japan", "유니버설"], t: "해리포터·마리오 테마존이 있는 대형 테마파크.", h: "개장 직후", f: "유료", tip: "1일권은 날짜 지정 사전권이 현장보다 싸요. 익스프레스 패스는 일찍 매진돼요.", ll: [34.6654, 135.4323] },
      { n: "쿠로몬 시장", a: ["黒門市場", "Kuromon Market", "구로몬"], t: "먹거리 시장. 해산물·과일·와규 꼬치가 줄지어 있어요.", h: "오전 10~12시", f: "무료(구경)", tip: "구경은 무료. 오후엔 붐비고 값도 올라가니 오전에 가세요.", ll: [34.6650, 135.5062] },
      { n: "가이유칸 수족관", a: ["海遊館", "Kaiyukan", "오사카 수족관"], t: "고래상어가 헤엄치는 대형 수족관. 하루 반나절이면 충분해요.", h: "오전 개장 직후", f: "유료", tip: "날짜 지정 입장권이 입장이 빨라요. 클룩 사전권이 현장보다 저렴한 편이에요.", ll: [34.6545, 135.4289] },
      { n: "신사이바시", a: ["心斎橋", "Shinsaibashi"], t: "오사카 대표 쇼핑 거리. 약국·의류·잡화가 끝없이 이어져요.", h: "오후", f: "무료", tip: "구경은 무료. 면세는 여권이 필요하고 매장별 기준이 달라요.", ll: [34.6738, 135.5012] },
    ],
    "다낭": [
      { n: "바나힐", a: ["Bà Nà Hills", "Ba Na Hills", "바나힐스", "골든브릿지", "Golden Bridge"], t: "산 위 테마파크. 케이블카를 타고 올라가 손모양 골든브릿지를 걸어요.", h: "오전 8~9시 입장", f: "유료", tip: "오후엔 케이블카 줄이 길어요. 입장+셔틀+식사 패키지가 클룩·마이리얼트립에 많아요.", ll: [15.9977, 107.9889] },
      { n: "미케비치", a: ["Bãi biển Mỹ Khê", "My Khe Beach", "미케 비치", "미케"], t: "다낭 시내에서 가장 가까운 긴 백사장. 아침 산책과 일몰이 좋아요.", h: "오전 6~8시 · 해질녘", f: "무료", tip: "바다는 무료. 파라솔·선베드는 유료라 값과 시간을 먼저 확인하고 흥정하세요.", ll: [16.0546, 108.2470] },
      { n: "한시장", a: ["Chợ Hàn", "Han Market", "한 시장"], t: "다낭 대표 재래시장. 커피·견과류·기념품·과일이 모여 있어요.", h: "오전 8~10시", f: "무료(구경)", tip: "구경은 무료. 값 흥정은 기본이고, 견과류·커피는 마트와 값을 비교해 보세요.", ll: [16.0678, 108.2215] },
      { n: "용다리", a: ["Cầu Rồng", "Dragon Bridge", "금손다리", "드래곤브릿지"], t: "용 모양 다리. 주말 밤에는 불과 물을 뿜는 쇼를 해요.", h: "토·일 밤 9시", f: "무료", tip: "불꽃·물쇼는 무료예요. 사람이 몰리니 강 건너편에서 보는 게 편해요.", ll: [16.0614, 108.2270] },
      { n: "오행산", a: ["Ngũ Hành Sơn", "Marble Mountains", "마블마운틴"], t: "대리석 산 다섯 봉우리. 동굴 사원과 전망대가 있어요.", h: "오전 7~9시", f: "유료", tip: "엘리베이터는 입장료와 별도예요. 오전이 덜 덥고 사진도 잘 나와요.", ll: [16.0039, 108.2630] },
      { n: "호이안 올드타운", a: ["Hội An", "Hoi An Ancient Town", "호이안"], t: "등불 켜지는 옛 마을. 다낭에서 차로 1시간 거리예요.", h: "해질 무렵부터 밤", f: "유료(구시가 입장권)", tip: "구시가 입장권에 다리·회관 관람이 포함돼요. 강변 야경은 무료 구역에서도 볼 수 있어요.", ll: [15.8801, 108.3380] },
      { n: "다낭 대성당", a: ["Danang Cathedral", "핑크성당", "Nhà thờ Con Gà"], t: "분홍색 성당. 다낭 사진 명소로 유명해요.", h: "오전", f: "무료", tip: "미사 시간에는 관광을 잠시 멈춰 주세요. 밖에서 사진만 찍어도 충분해요.", ll: [16.0668, 108.2234] },
      { n: "참 조각 박물관", a: ["Museum of Cham Sculpture", "Bảo tàng Chăm"], t: "참파 왕국의 조각 유물을 모은 박물관. 실내라 비 오는 날 좋아요.", h: "오전", f: "유료", tip: "오디오 가이드 없이도 1시간이면 충분해요. 근처 한시장과 같이 보기 좋아요.", ll: [16.0600, 108.2230] },
    ],
    "방콕": [
      { n: "왓포", a: ["วัดโพธิ์", "Wat Pho", "와불사"], t: "길이 46m 와불상이 누워 있는 사원. 방콕에서 가장 오래된 사찰이에요.", h: "오전 8~10시", f: "유료", tip: "어깨·무릎을 가리는 복장이 필요해요. 사원 안 마사지 학교는 입장료와 별도예요.", ll: [13.7465, 100.4927] },
      { n: "왓아룬", a: ["วัดอรุณ", "Wat Arun", "새벽사원"], t: "짜오프라야강 건너편 탑. 해질 때 실루엣이 가장 예뻐요.", h: "해질녘", f: "유료", tip: "강 건너에서 보면 무료예요. 배 삯만 내고 건너가 구경하는 방법이 가성비 좋아요.", ll: [13.7437, 100.4889] },
      { n: "왕궁", a: ["Grand Palace", "พระบรมมหาราชวัง", "에메랄드사원"], t: "타이 왕실 궁전. 안에 에메랄드 사원이 있어요.", h: "개장 직후 8:30", f: "유료", tip: "복장 규정이 엄격해 반바지·민소매는 못 들어가요. 현장 줄이 길어 개장 직후가 좋아요.", ll: [13.7500, 100.4914] },
      { n: "카오산로드", a: ["ถนนข้าวสาร", "Khao San Road"], t: "배낭여행자 거리. 밤이면 노점·바·음악이 가득해요.", h: "밤 8시 이후", f: "무료", tip: "거리는 무료. 노점 값은 흥정 없이 정찰제인 곳이 많아요.", ll: [13.7590, 100.4975] },
      { n: "짜뚜짝 시장", a: ["ตลาดจตุจักร", "Chatuchak", "주말시장"], t: "주말에만 열리는 초대형 시장. 옷·잡화·먹거리·식물까지 다 있어요.", h: "토·일 오전 9~11시", f: "무료(구경)", tip: "주말에만 열어요. 더울 땐 오전에 돌고 오후엔 실내(쇼핑몰)로 피하세요.", ll: [13.7990, 100.5500] },
      { n: "아이콘시암", a: ["ไอคอนสยาม", "ICONSIAM"], t: "강변 대형 쇼핑몰. 1층 '소이쌈'은 실내 야시장이에요.", h: "오후~저녁", f: "무료", tip: "입장 무료. 무료 셔틀보트를 타고 가면 교통비를 아낄 수 있어요.", ll: [13.7263, 100.5105] },
      { n: "시리낫 열차시장", a: ["ตลาดรถไฟศรีนครินทร์", "Talad Rot Fai", "철도시장"], t: "철길 옆 야시장. 옛 기차·자동차가 카페로 바뀌었어요.", h: "저녁 6시 이후", f: "무료", tip: "입장 무료. 공항 근처(수완나품)라 마지막 날 저녁에 들르기 좋아요.", ll: [13.7150, 100.7490] },
      { n: "아시아티크", a: ["Asiatique", "เอเชียทีค"], t: "강변 야시장·관람차. 저녁 산책 코스로 좋아요.", h: "저녁", f: "무료", tip: "입장 무료, 무료 셔틀보트 운행. 관람차는 유료예요.", ll: [13.7040, 100.5100] },
    ],
    "오키나와": [
      { n: "츄라우미 수족관", a: ["美ら海水族館", "Churaumi", "추라우미"], t: "고래상어가 헤엄치는 대수조가 있는 수족관. 하루를 잡아두면 좋아요.", h: "개장 직후 8:30", f: "유료", tip: "입장권은 편의점·클룩 사전권이 현장보다 싸요. 오전에 큰 수조를 먼저 보세요.", ll: [26.6942, 127.8779] },
      { n: "슈리성", a: ["首里城", "Shurijo"], t: "류큐 왕국의 성. 붉은 궁전과 성벽이 볼만해요.", h: "오전 9~11시", f: "유료", tip: "공원은 무료, 정전 관람은 유료예요. 복원 공사 구간이 있을 수 있어 현장 안내를 보세요.", ll: [26.2170, 127.7192] },
      { n: "만좌모", a: ["万座毛", "Manzamo"], t: "코끼리 모양 바위와 절벽 위 잔디밭. 바다가 한눈에 보여요.", h: "오전 · 일몰", f: "무료", tip: "무료예요. 주차장이 유료일 수 있고 오전이 덜 붐벼요.", ll: [26.5060, 127.8510] },
      { n: "국제거리", a: ["国際通り", "Kokusai Dori"], t: "나하 시내 대표 번화가. 기념품·식당·술집이 끝까지 이어져요.", h: "저녁", f: "무료", tip: "구경은 무료. 기념품은 골목 안쪽 가게가 조금 더 싸요.", ll: [26.2160, 127.6890] },
      { n: "아메리칸 빌리지", a: ["アメリカンビレッジ", "American Village"], t: "바닷가 쇼핑·관람차 마을. 선셋비치와 이어져 있어요.", h: "해질녘", f: "무료", tip: "입장 무료. 관람차·수족관은 유료예요.", ll: [26.3160, 127.7570] },
      { n: "고우리대교", a: ["古宇利大橋", "Kouri Bridge"], t: "바다 위로 길게 이어지는 다리. 드라이브 코스로 유명해요.", h: "오전 · 낮", f: "무료", tip: "다리 자체는 무료. 렌터카 주차비만 들어요.", ll: [26.7050, 128.0200] },
      { n: "마키시 시장", a: ["牧志公設市場", "Makishi Market", "제1牧志公設市場"], t: "나하 시장. 1층에서 고른 해산물을 2층에서 조리해 줘요.", h: "오전 10~12시", f: "무료(구경)", tip: "구경은 무료. 1층에서 산 것을 2층에서 조리(별도 요금)해 먹는 방식이에요.", ll: [26.2140, 127.6880] },
    ],
    "싱가포르": [
      { n: "가든스 바이 더 베이", a: ["Gardens by the Bay", "슈퍼트리"], t: "거대한 슈퍼트리와 온실 정원. 밤 라이트쇼가 유명해요.", h: "저녁 7:30~8:45 (라이트쇼)", f: "무료(야외)·유료(온실)", tip: "야외 정원과 슈퍼트리 라이트쇼는 무료예요. 플라워돔·클라우드포레스트만 유료.", ll: [1.2816, 103.8636] },
      { n: "마리나베이 샌즈 전망대", a: ["Marina Bay Sands", "스카이파크", "MBS"], t: "배 모양 옥상 전망대. 도시 야경이 한눈에 보여요.", h: "해질녘", f: "유료", tip: "전망대는 사전권이 싸요. 무료로 보려면 마리나베이 산책로에서 야경을 보세요.", ll: [1.2834, 103.8607] },
      { n: "멀라이언 파크", a: ["Merlion Park", "멀라이언"], t: "사자 머리 분수. 마리나베이 샌즈가 배경으로 잡혀요.", h: "아침 · 해질녘", f: "무료", tip: "무료. 사람이 가장 적은 시간은 오전 8~9시예요.", ll: [1.2868, 103.8545] },
      { n: "센토사", a: ["Sentosa"], t: "놀이공원·해변·수족관이 모인 섬 리조트.", h: "오전", f: "유료(액티비티)", tip: "섬 입장은 무료, 유니버설·수족관은 유료예요. 센토사 익스프레스보다 버스·도보가 싸요.", ll: [1.2494, 103.8303] },
    ],
    "타이베이": [
      { n: "타이베이 101", a: ["Taipei 101", "台北101"], t: "높이 508m 마천루 전망대. 도심이 사방으로 보여요.", h: "해질녘", f: "유료", tip: "전망대는 유료. 아래 쇼핑몰·광장은 무료예요.", ll: [25.0339, 121.5645] },
      { n: "스린 야시장", a: ["Shilin Night Market", "士林夜市"], t: "타이베이에서 가장 큰 야시장. 치킨커틀릿·버블티가 유명해요.", h: "저녁 6시 이후", f: "무료(구경)", tip: "구경은 무료. 값은 정찰제가 많고 현금이 편해요.", ll: [25.0880, 121.5240] },
      { n: "국립고궁박물원", a: ["National Palace Museum", "故宮博物院"], t: "중국 황실 유물 박물관. 하루가 걸릴 만큼 볼거리가 많아요.", h: "오전 개장 직후", f: "유료", tip: "입장권은 현장·온라인 동일한 편이에요. 오전이 단체 관광객이 적어요.", ll: [25.1024, 121.5485] },
      { n: "지우펀", a: ["Jiufen", "九份"], t: "산 위 옛 마을. 홍등이 켜지는 저녁 풍경이 유명해요.", h: "해질녘", f: "무료", tip: "마을 입장 무료. 버스보다 기차+버스가 저렴하고, 평일이 덜 붐벼요.", ll: [25.1096, 121.8447] },
      { n: "시먼딩", a: ["Ximending", "西門町"], t: "젊은이 쇼핑·먹거리 거리. 밤에도 활기차요.", h: "저녁", f: "무료", tip: "구경은 무료. 길거리 간식은 소액권 현금을 준비하세요.", ll: [25.0421, 121.5070] },
    ],
    "홍콩": [
      { n: "빅토리아 피크", a: ["Victoria Peak", "太平山頂", "피크"], t: "트램을 타고 올라가는 전망대. 홍콩 야경이 가장 유명한 곳이에요.", h: "해질녘", f: "유료(트램·전망대)", tip: "피크트램은 사전권이 줄을 줄여줘요. 무료로 보려면 침사추이 산책로에서 야경을 보세요.", ll: [22.2759, 114.1455] },
      { n: "스타의 거리", a: ["Avenue of Stars", "星光大道", "침사추이"], t: "빅토리아 하버 야경과 밤 8시 '심포니 오브 라이트' 쇼 명소.", h: "밤 8시", f: "무료", tip: "쇼는 무료예요. 10분 전에 자리를 잡아야 잘 보여요.", ll: [22.2930, 114.1722] },
      { n: "스타페리", a: ["Star Ferry", "天星小輪"], t: "빅토리아 하버를 건너는 작은 배. 가장 싼 유람이에요.", h: "해질녘", f: "유료(저렴)", tip: "배 삯만 내면 되고, 위층 좌석이 조금 비싸지만 뷰가 좋아요.", ll: [22.2930, 114.1680] },
    ],
    "세부": [
      { n: "마젤란의 십자가", a: ["Magellan's Cross"], t: "1521년 마젤란이 세운 십자가. 세부 역사의 출발점이에요.", h: "오전", f: "무료", tip: "무료. 옆 산토니뇨 성당과 걸어서 5분이라 같이 보세요.", ll: [10.2950, 123.9020] },
      { n: "산토니뇨 성당", a: ["Santo Niño Basilica", "Basilica del Santo Niño"], t: "필리핀에서 가장 오래된 성당. 세부의 수호성인이 모셔져 있어요.", h: "오전", f: "무료", tip: "무료지만 미사 시간에는 관광을 삼가세요.", ll: [10.2946, 123.9030] },
      { n: "오슬롭 고래상어", a: ["Oslob", "고래상어 투어"], t: "배를 타고 고래상어와 함께 헤엄치는 체험. 세부 남쪽 3시간 거리예요.", h: "새벽 출발", f: "유료", tip: "입장·보트 요금이 따로예요. 클룩·마이리얼트립 투어가 교통까지 묶여 편해요.", ll: [9.4810, 123.3760] },
      { n: "카와산 폭포", a: ["Kawasan Falls"], t: "에메랄드빛 계곡 폭포. 계단식 폭포를 따라 내려가요.", h: "오전", f: "유료", tip: "입장료·래프팅이 별도예요. 현장보다 투어 상품이 안전해요.", ll: [9.9167, 123.3833] },
    ],
    "보라카이": [
      { n: "화이트비치", a: ["White Beach"], t: "4km 백사장. 보라카이의 중심이고 일몰이 유명해요.", h: "해질녘", f: "무료", tip: "무료. 선베드·해양스포츠는 유료이고 값 흥정이 필요해요.", ll: [11.9674, 121.9244] },
    ],
    "나트랑": [
      { n: "포나가 사원", a: ["Po Nagar", "Tháp Bà Ponagar"], t: "참파 왕국 때 지은 벽돌 사원. 나트랑 강변 언덕에 있어요.", h: "오전", f: "유료", tip: "입장료가 저렴해요. 복장은 어깨·무릎을 가리는 게 좋아요.", ll: [12.2653, 109.1953] },
      { n: "나짱 비치", a: ["Nha Trang Beach", "Bãi biển Nha Trang"], t: "시내 앞 6km 백사장. 아침 수영과 산책이 좋아요.", h: "오전 6~8시", f: "무료", tip: "무료. 파라솔은 유료라 값과 시간을 확인하세요.", ll: [12.2388, 109.1967] },
      { n: "빈펄랜드", a: ["Vinpearl", "빈펄"], t: "케이블카로 건너는 섬 테마파크·워터파크.", h: "개장 직후", f: "유료", tip: "케이블카+입장 통합권이 대부분이에요. 사전권이 현장보다 싸요.", ll: [12.2220, 109.2100] },
    ],
    "푸꾸옥": [
      { n: "사오 비치", a: ["Bãi Sao", "Sao Beach"], t: "푸꾸옥 남쪽의 하얀 모래 해변. 물이 맑아요.", h: "오전", f: "무료", tip: "무료. 그랩이 잘 안 잡히니 렌터카·투어 차량을 미리 잡으세요.", ll: [10.0520, 103.9960] },
      { n: "푸꾸옥 야시장", a: ["Phu Quoc Night Market", "Chợ đêm Phú Quốc"], t: "해산물·기념품 노점. 저녁 먹거리 골목이에요.", h: "저녁 6시 이후", f: "무료(구경)", tip: "구경은 무료. 해산물은 무게로 값을 매기니 주문 전에 확인하세요.", ll: [10.2170, 103.9590] },
    ],
    "발리": [
      { n: "울루와투 사원", a: ["Uluwatu Temple", "Pura Luhur Uluwatu"], t: "절벽 위 사원. 해질녘 켁차크 댄스 공연이 유명해요.", h: "해질녘", f: "유료", tip: "입장료와 공연권이 따로예요. 원숭이가 안경·모자를 잘 잡아가니 조심하세요.", ll: [-8.8291, 115.0849] },
      { n: "우붓 시장", a: ["Ubud Market", "Pasar Ubud", "우붓"], t: "발리 전통 시장. 바구니·천·기념품이 가득해요.", h: "오전", f: "무료(구경)", tip: "구경은 무료. 첫 가격에서 반 이상 부르니 흥정하세요.", ll: [-8.5070, 115.2626] },
      { n: "스미냑 비치", a: ["Seminyak Beach"], t: "서핑과 일몰로 유명한 해변. 비치클럽이 이어져요.", h: "해질녘", f: "무료", tip: "해변은 무료. 비치클럽은 최소 주문이 있으니 입구 안내를 확인하세요.", ll: [-8.6913, 115.1601] },
    ],
    "파리": [
      { n: "에펠탑", a: ["Eiffel Tower", "Tour Eiffel"], t: "파리의 상징. 밤이면 매시 정각에 반짝이는 조명쇼를 해요.", h: "해질녘 (조명쇼는 밤 9시부터)", f: "유료(전망대)", tip: "탑 아래 공원에서 보는 것과 조명쇼는 무료예요. 전망대는 공식 사이트 예약이 가장 싸요.", ll: [48.8584, 2.2945] },
      { n: "루브르 박물관", a: ["Louvre", "Musée du Louvre"], t: "모나리자가 있는 세계 최대 미술관. 하루로도 부족해요.", h: "개장 직후 · 수요일 야간", f: "유료", tip: "온라인 사전 예약이 필수예요(현장 발권 줄이 김). 수요일 밤 개장을 노리면 덜 붐벼요.", ll: [48.8606, 2.3376] },
      { n: "노트르담 대성당", a: ["Notre-Dame", "Notre Dame"], t: "고딕 성당의 대표작. 시테섬 한가운데 있어요.", h: "오전", f: "무료", tip: "입장은 무료(사전 예약제 운영). 복원 상황에 따라 입장 방식이 달라요.", ll: [48.8530, 2.3499] },
      { n: "몽마르트르 사크레쾨르", a: ["Montmartre", "Sacré-Cœur"], t: "언덕 위 흰 성당. 파리 시내가 내려다보여요.", h: "오전 · 해질녘", f: "무료", tip: "성당 입장은 무료. 돔 전망대만 유료예요.", ll: [48.8867, 2.3431] },
      { n: "개선문", a: ["Arc de Triomphe", "샹젤리제"], t: "샹젤리제 끝의 개선문. 위에 오르면 도로가 별 모양으로 뻗어 보여요.", h: "해질녘", f: "유료(전망대)", tip: "밖에서 보는 것은 무료. 지하 보도로만 갈 수 있어요.", ll: [48.8738, 2.2950] },
    ],
    "로마": [
      { n: "콜로세움", a: ["Colosseum", "Colosseo"], t: "로마 제국 원형경기장. 포로 로마노와 이어져 있어요.", h: "개장 직후", f: "유료", tip: "공식 사이트 사전 예약이 필수예요. 콜로세움+포로 로마노 통합권이 이득이에요.", ll: [41.8902, 12.4922] },
      { n: "트레비 분수", a: ["Trevi Fountain", "Fontana di Trevi"], t: "동전을 던지는 분수. 밤 조명이 예뻐요.", h: "이른 아침 (사람 적음)", f: "무료", tip: "무료. 낮에는 사람이 너무 많아 사진 찍기 어려워요.", ll: [41.9009, 12.4833] },
      { n: "판테온", a: ["Pantheon", "Pantheon Rome"], t: "천장에 구멍이 뚫린 2천 년 된 건물. 비가 오면 안에 비가 내려요.", h: "오전", f: "유료", tip: "주말엔 사전 예약이 필요해요. 근처 광장 카페는 값이 비싸니 조심하세요.", ll: [41.8986, 12.4769] },
      { n: "성 베드로 대성당", a: ["St. Peter's Basilica", "바티칸"], t: "바티칸의 거대한 성당. 돔에 오르면 로마가 내려다보여요.", h: "이른 아침", f: "무료(돔은 유료)", tip: "성당 입장은 무료지만 복장 규정(어깨·무릎)이 있어요. 돔 전망대는 별도 요금.", ll: [41.9022, 12.4539] },
    ],
    "런던": [
      { n: "대영박물관", a: ["British Museum"], t: "로제타석·이집트 미라가 있는 박물관. 상설전이 무료예요.", h: "개장 직후", f: "무료", tip: "상설전은 무료예요. 인기 특별전만 유료이고, 예약은 온라인이 빨라요.", ll: [51.5194, -0.1270] },
      { n: "타워브리지", a: ["Tower Bridge"], t: "배가 지나가면 다리가 열리는 런던의 상징.", h: "오전 · 해질녘", f: "무료(다리)", tip: "다리 위를 걷는 것은 무료, 내부 전시관은 유료예요.", ll: [51.5055, -0.0754] },
      { n: "런던아이", a: ["London Eye"], t: "템스강변 대관람차. 한 바퀴에 30분 걸려요.", h: "해질녘", f: "유료", tip: "사전 예약이 현장보다 싸요. 낮보다 해질녘 표가 비싸니 비교해 보세요.", ll: [51.5033, -0.1196] },
      { n: "웨스트민스터 사원", a: ["Westminster Abbey", "빅벤"], t: "빅벤·국회의사당이 모인 구역. 사원 안에 왕실 무덤이 있어요.", h: "오전", f: "무료(밖)·유료(사원)", tip: "빅벤과 국회의사당은 밖에서 무료 구경. 사원 내부는 유료예요.", ll: [51.5007, -0.1246] },
    ],
    /* v114 · 동유럽 3도시 — 좌표·값은 2026-12-13 확인. 값은 바뀔 수 있어 '무료/유료'와 예약 방법 위주로 적었다. */
    "프라하": [
      { n: "프라하 성", a: ["Prague Castle", "Pražský hrad", "프라하성"], t: "천 년 역사의 성. 안에 성 비투스 대성당·황금소로가 있어요. 하루 반나절이면 충분해요.", h: "개장 직후 9시", f: "유료(구역권)", tip: "서킷권이 여러 종류예요. 대성당·구궁·황금소로가 들어간 기본권으로 충분해요. 보안검색 줄이 길어요.", ll: [50.0911, 14.4004] },
      { n: "카를교", a: ["Charles Bridge", "Karlův most", "카를로비모스트"], t: "블타바 강을 건너는 돌다리. 조각상과 강변이 이어져요.", h: "새벽 6~8시 · 밤 9시 이후", f: "무료", tip: "사람이 없는 사진은 아침 일찍만 가능해요. 다리 위 노점 값은 비싸요.", ll: [50.0865, 14.4114] },
      { n: "구시가 광장", a: ["Old Town Square", "Staroměstské náměstí", "천문시계", "구시가광장"], t: "천문시계가 있는 프라하 중심 광장. 정각마다 시계 인형이 움직여요.", h: "정각 5분 전 · 저녁", f: "무료", tip: "정각에는 사람이 아주 많아요. 광장 구석에서 보면 덜 붐버요. 전망대는 유료예요.", ll: [50.0875, 14.4213] },
      { n: "성 비투스 대성당", a: ["St. Vitus Cathedral", "Katedrála sv. Víta"], t: "성 안에서 가장 큰 고딕 성당. 스테인드글라스가 아름다워요.", h: "오전", f: "유료(성 구역권에 포함)", tip: "성 입장권에 포함돼요. 예배 시간에는 일부 구역 출입이 막혀요.", ll: [50.0909, 14.4006] },
      { n: "유대인 지구", a: ["Josefov", "Jewish Quarter", "요세포프"], t: "옛 유대인 거리와 공동묘지. 박물관 여러 곳을 한 표로 봐요.", h: "오전", f: "유료", tip: "안식일(금 저녁~토 저녁)에는 문을 닫는 곳이 많아요. 일정을 미리 확인하세요.", ll: [50.0900, 14.4180] },
      { n: "페트린 전망대", a: ["Petřín", "Petrin Tower", "페트린"], t: "언덕 위 전망대. 걸어 올라가거나 케이블카를 타요.", h: "해질녘", f: "무료(전망대는 유료)", tip: "언덕·공원은 무료, 탑 입장만 유료예요. 올라가는 케이블카도 표가 따로 있어요.", ll: [50.0833, 14.3950] },
    ],
    "부다페스트": [
      { n: "국회의사당", a: ["Hungarian Parliament", "Országház", "의사당"], t: "다뉴브 강변의 거대한 의사당. 안은 시간 지정 투어로만 들어가요.", h: "해질녘(밖) · 투어는 오전", f: "무료(밖)·유료(투어)", tip: "투어는 여권이 필요하고 미리 마감돼요. 밖에서 보는 야경은 무료예요.", ll: [47.5071, 19.0456] },
      { n: "어부의 요새", a: ["Fisherman's Bastion", "Halászbástya", "어부의요새"], t: "부다 언덕 성벽에서 시내와 국회의사당을 내려다보는 곳.", h: "아침 8~9시 · 해질녘", f: "무료(윗 성벽은 유료)", tip: "대부분 무료예요. 맨 위 탑 전망대만 유료이고 오전이 한산해요.", ll: [47.5022, 19.0347] },
      { n: "부다 성", a: ["Buda Castle", "Budavári Palota", "부다성"], t: "언덕 위 옛 왕궁. 국립미술관과 전망이 있어요.", h: "오후", f: "무료(마당)·유료(박물관)", tip: "궁전 마당과 전망은 무료예요. 케이블카(픽)는 따로 표를 사요.", ll: [47.4962, 19.0396] },
      { n: "세체니 온천", a: ["Széchenyi Baths", "Széchenyi fürdő", "세체니"], t: "야외 온천 수영장. 겨울에도 문을 열어요.", h: "오전 10시 전", f: "유료", tip: "수영복·수영모가 필요해요. 캐빈(탈의실) 포함 표가 편해요.", ll: [47.5189, 19.0817] },
      { n: "중앙시장", a: ["Central Market Hall", "Nagy Vásárcsarnok", "중앙시장"], t: "랑고시·파프리카·기념품을 파는 큰 시장.", h: "오전 10~12시", f: "무료(구경)", tip: "일요일은 쉬어요. 2층 먹거리 골목이 값이 무난해요.", ll: [47.4869, 19.0589] },
      { n: "영웅광장", a: ["Heroes' Square", "Hősök tere", "영웅광장"], t: "기마상과 천사상이 서 있는 큰 광장. 도시공원과 이어져요.", h: "오전 · 해질녘", f: "무료", tip: "광장은 무료예요. 미술관 두 곳은 유료이고 화요일 이후 휴관일을 확인하세요.", ll: [47.5149, 19.0776] },
    ],
    "비엔나": [
      { n: "쇤브룬 궁전", a: ["Schönbrunn Palace", "Schloss Schönbrunn", "쇤부른"], t: "합스부르크의 여름 궁전. 뒤 언덕 전망대까지 걸어 올라가요.", h: "개장 직후", f: "유료(정원은 무료)", tip: "궁전 안은 시간 지정권이 필수예요. 정원과 언덕 전망은 무료예요.", ll: [48.1845, 16.3122] },
      { n: "벨베데레", a: ["Belvedere", "Österreichische Galerie"], t: "클림트의 '키스'가 있는 미술관. 정원도 예뻐요.", h: "오전", f: "유료", tip: "상궁·하궁 표가 달라요. '키스'는 상궁에 있어요.", ll: [48.1915, 16.3809] },
      { n: "슈테판 대성당", a: ["St. Stephen's Cathedral", "Stephansdom", "슈테판"], t: "시내 한가운데의 고딕 성당. 지붕 타일 무늬가 유명해요.", h: "오전", f: "무료(본당)", tip: "본당은 무료예요. 유료인 탑 전망대와 지하 묘지는 시간이 정해져 있어요.", ll: [48.2085, 16.3731] },
      { n: "호프부르크", a: ["Hofburg", "Kaiserappartements", "호프부르그"], t: "합스부르크 왕궁. 황제의 방과 국립도서관이 이어져요.", h: "오전", f: "유료(궁전 내부)", tip: "밖의 광장과 건물은 무료예요. 황제의 방·도서관은 표가 따로예요.", ll: [48.2065, 16.3657] },
      { n: "빈 국립오페라", a: ["Vienna State Opera", "Wiener Staatsoper", "오페라"], t: "세계적인 오페라 극장. 막 뒤 스탠딩 티켓이 저렴해요.", h: "공연 80분 전", f: "유료(스탠딩 4~5유로)", tip: "스탠딩 표는 현장에서만 팔아요. 공연 80분 전부터 줄을 서요.", ll: [48.2029, 16.3690] },
      { n: "프라터", a: ["Prater", "Wiener Riesenrad", "관람차"], t: "관람차와 산책로가 있는 큰 공원.", h: "해질녘", f: "무료(공원)·유료(놀이기구)", tip: "공원은 무료예요. 관람차·놀이기구는 따로 표를 사요.", ll: [48.2167, 16.3958] },
    ],
    "하와이": [
      { n: "와이키키 비치", a: ["Waikiki Beach"], t: "호놀룰루 대표 해변. 서핑과 일몰이 유명해요.", h: "오전 · 해질녘", f: "무료", tip: "해변은 무료. 서핑 강습·선베드는 유료라 시간당 값을 확인하세요.", ll: [21.2793, -157.8295] },
      { n: "다이아몬드 헤드", a: ["Diamond Head"], t: "분화구를 걸어 올라가는 짧은 트레킹. 와이키키가 내려다보여요.", h: "이른 아침 (예약 필요)", f: "유료", tip: "입장은 사전 예약제예요. 오전 일찍이 시원하고 사람도 적어요.", ll: [21.2620, -157.8058] },
      { n: "진주만", a: ["Pearl Harbor"], t: "아리조나 기념관이 있는 역사 유적. 배를 타고 기념관에 들어가요.", h: "오전", f: "무료(예약)", tip: "기념관 무료지만 시간 지정 예약이 필요해요. 일찍 마감돼요.", ll: [21.3649, -157.9500] },
      { n: "하나우마 베이", a: ["Hanauma Bay"], t: "화산 분화구 안의 스노클링 명소.", h: "오전", f: "유료(예약)", tip: "입장 인원 제한으로 사전 예약이 필요해요. 화·수요일 휴무인 경우가 있어요.", ll: [21.2688, -157.6940] },
    ],
  };

  /* 별칭 색인 — 앞글자·현지어 발음이 달라도 같은 곳으로 찾는다 */
  var SPOT_IDX = null;
  function normName(s) {
    var t = String(s || "").toLowerCase();
    try { t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    t = t.replace(/đ/g, "d");
    try { return t.replace(new RegExp("[^\\p{L}\\p{N}]+", "gu"), ""); } catch (e2) { return t.replace(/[^0-9a-z가-힣]+/g, ""); }
  }
  function spotIndex() {
    if (SPOT_IDX) return SPOT_IDX;
    var list = [];
    Object.keys(SPOTS).forEach(function (city) {
      (SPOTS[city] || []).forEach(function (st) {
        var keys = [st.n].concat(st.a || []);
        list.push({ city: city, st: st, keys: keys.map(normName).filter(function (k) { return k.length > 1; }) });
      });
    });
    SPOT_IDX = list;
    return list;
  }
  function findSpot(name, dest) {
    var q = normName(name);
    if (!q || q.length < 2) return null;
    var all = spotIndex();
    var inCity = [], other = [];
    all.forEach(function (r) {
      var hit = r.keys.some(function (k) { return k === q || (q.length > 2 && q.indexOf(k) >= 0) || (k.length > 2 && k.indexOf(q) >= 0); });
      if (!hit) return;
      if (dest && (r.city === dest || String(dest).indexOf(r.city) >= 0)) inCity.push({ r: r, st: r.st });
      else other.push({ r: r, st: r.st });
    });
    if (inCity.length) return inCity[0].st;
    if (other.length) return other[0].st;
    return null;
  }

  /* 일정 줄에 [ℹ️ 장소·할인] 단추를 붙일지 — 실제 관광지·체험·쇼핑 명소만 */
  var NOT_SPOT = /출발|도착|체크인|체크아웃|탑승|수속|심사|수하물|짐 |짐$|집으로|공항|숙소|아침|점심|저녁|야식|식사|쉬기|휴식|카페에서|이동|기다리|정리|환전|짐 맡기기/;
  var YES_SPOT = /관광|산책|야시장|시장|해변|비치|사원|절|성당|신사|궁|성 |박물관|미술관|전망|공원|거리|쇼핑|투어|체험|온천|수족관|타워|다리|호수|폭포|섬|테마파크|워터파크|야경|불꽃|공연|마켓|아울렛|몰|해수욕|유적|광장|운하|골든|브릿지|나이트|클럽|트레킹|스노클|서핑/;
  function isSpotRow(title, note, at) {
    if (!at && !title) return false;
    var t = String(title || "");
    if (NOT_SPOT.test(t)) return false;
    if (findSpot(at || t, S() && S().dest)) return true;
    var hay = t + " " + String(note || "") + " " + String(at || "");
    return YES_SPOT.test(hay);
  }
  /* app.js 일정 줄에서 부르는 단추 — 해외여행이 아니면 빈 문자열 */
  function spotBtn(name, title) {
    var s = S();
    if (!s || s.region !== "overseas" || !s.dest) return "";
    var place = String(name || "").trim();
    if (!place) return "";
    if (!isSpotRow(title || place, "", place)) return "";
    return '<button type="button" class="bko-spotbtn" data-bko="spot" data-n="' + esc(place) + '" aria-label="' +
      esc(place + " 설명과 할인 보기") + '">ℹ️ 장소·할인</button>';
  }
  /* 사진 — 위키백과 공개 API(키 없음). 못 찾으면 빈 값 */
  var PH_KEY = "bkOv.ph.v1";
  var PH = null;
  function phStore() {
    if (PH) return PH;
    try { PH = JSON.parse(localStorage.getItem(PH_KEY) || "{}"); } catch (e) { PH = {}; }
    if (!PH || typeof PH !== "object") PH = {};
    return PH;
  }
  /* 사진은 한 번에 하나씩, 0.7초 간격으로 받는다 (위키백과가 몰아치면 429로 막힌다) */
  var phQueue = [], phTimer = 0, phLast = 0;
  function photoOf(query, cb) {
    var q = String(query || "").trim();
    if (!q) { cb(""); return; }
    var store = phStore();
    var key = normName(q);
    if (store[key] && Date.now() - (store[key].at || 0) < 30 * 86400000) { cb(store[key].u || ""); return; }
    phQueue.push({ key: key, q: q, cb: cb });
    phRun();
  }
  function phRun() {
    if (phTimer || !phQueue.length) return;
    var gap = Math.max(0, 700 - (Date.now() - phLast));
    phTimer = setTimeout(function () {
      phTimer = 0;
      var job = phQueue.shift();
      if (!job) return;
      phLast = Date.now();
      var store = phStore();
      var save = function (u, keep) {
        // 일시적인 막힘(429·5xx)은 저장하지 않는다 — 다음에 다시 시도
        if (keep !== false) {
          store[job.key] = { u: u || "", at: Date.now() };
          try { localStorage.setItem(PH_KEY, JSON.stringify(store)); } catch (e) {}
        }
        try { job.cb(u || ""); } catch (e) {}
        phRun();
      };
      var parseAction = function (txt) {
        var u = "";
        try {
          var j = JSON.parse(txt || "{}");
          var pages = (j.query && j.query.pages) || {};
          Object.keys(pages).forEach(function (k) {
            var p = pages[k];
            if (!u && p && p.thumbnail && p.thumbnail.source) u = p.thumbnail.source;
          });
        } catch (e) {}
        return u;
      };
      var get = function (url, cb) {
        var x = new XMLHttpRequest();
        x.open("GET", url, true);
        x.timeout = 8000;
        x.onload = function () { cb(x.status, x.responseText); };
        x.onerror = x.ontimeout = function () { cb(0, ""); };
        x.send();
      };
      /* 위키백과에 잠깐 막히면(429) 2.5초 뒤 한 번만 다시 물어본다 */
      var ask = function (lang, then, retried) {
        var url = "https://" + lang + ".wikipedia.org/w/api.php?action=query&format=json&origin=*" +
          "&generator=search&gsrsearch=" + encodeURIComponent(job.q) + "&gsrlimit=1&gsrnamespace=0" +
          "&prop=pageimages&piprop=thumbnail&pithumbsize=640";
        get(url, function (st, txt) {
          if (st === 429 && !retried) {
            setTimeout(function () { ask(lang, then, true); }, 2500);
            return;
          }
          then(st === 200 ? parseAction(txt) : "", st === 200);
        });
      };
      ask("ko", function (u1, ok1) {
        if (u1) { save(u1); return; }
        if (!ok1) { save("", false); return; } // 위키백과가 잠시 막으면 저장하지 않는다
        ask("en", function (u2, ok2) { save(u2, ok2); });
      });
    }, gap);
  }
  /* 사진은 관광지로 아는 곳만 먼저 찾는다 — 숙소·공항·이동 줄은 아이콘 카드로 */
  function paintCardPhoto(id, place, dest) {
    var st = findSpot(place, dest);
    var el = document.getElementById(id);
    if (!st) {
      if (el) el.innerHTML = '<div class="bko-photo-none">🖼️</div>';
      return;
    }
    paintPhoto(id, st.n);
  }

  /* 할인 티켓·후기 링크 */
  function spotLinks(name, dest) {
    var q = String(dest || "") + " " + String(name || "");
    return {
      klook: gu("https://www.klook.com/ko/search/result/?query=", q),
      mrt: gu("https://www.myrealtrip.com/search?q=", q),
      kkday: "https://www.kkday.com/ko/product/productlist/" + encodeURIComponent(q),
      google: "https://www.google.com/search?q=" + encodeURIComponent(String(dest || "") + " " + name + " 입장권 할인"),
      review: "https://www.tripadvisor.co.kr/Search?q=" + encodeURIComponent(String(dest || "") + " " + name),
      photos: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(String(dest || "") + " " + name),
      map: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(String(name || "")),
    };
  }
  function photoBox(id, name, dest) {
    var lk = spotLinks(name, dest);
    return '<div class="bko-photo" id="' + id + '"><div class="bko-photo-none">📷 사진 불러오는 중…</div></div>' +
      '<p class="bko-fine" style="margin-top:4px">사진: 위키백과 공개 자료 · 못 찾으면 <a href="' + esc(lk.photos) +
      '" target="_blank" rel="noopener noreferrer">구글 지도 사진</a>에서 봐요.</p>';
  }
  function paintPhoto(id, name) {
    var box = document.getElementById(id);
    if (!box) return;
    photoOf(name, function (u) {
      var el = document.getElementById(id);
      if (!el) return;
      if (!u) {
        var lk = spotLinks(name, S() && S().dest);
        el.innerHTML = '<div class="bko-photo-none">🖼️ 사진을 못 찾았어요<br><b>' + esc(name) + '</b><br>' +
          '<a class="bko-mini" href="' + esc(lk.photos) + '" target="_blank" rel="noopener noreferrer">구글 지도 사진 보기</a></div>';
        return;
      }
      el.innerHTML = '<img src="' + esc(u) + '" alt="' + esc(name) + ' 사진" loading="lazy" referrerpolicy="no-referrer">';
    });
  }

  /* ℹ️ 장소·할인 시트 내용 */
  function spotSheetHTML(name, dest) {
    var st = findSpot(name, dest);
    var lk = spotLinks(name, dest);
    var head = '<div class="bko-sheet-head"><b>ℹ️ ' + esc(st ? st.n : name) + '</b>' +
      '<button type="button" class="bko-x" data-bko="spotx">닫기</button></div>';
    var body = '<p class="bko-sub" style="margin:2px 0 8px">' + esc(dest) + " · " + esc(name) + "</p>" +
      photoBox("bkoSpotPhoto", (st ? st.n : name));
    if (st) {
      body = '<div class="bko-card" style="margin:10px 0 12px">' +
        photoBox("bkoSpotPhoto", st.n) +
        '<p class="bko-spot-line"><b>어떤 곳이에요?</b><br>' + esc(st.t) + "</p>" +
        '<div class="bko-2col" style="margin-top:8px">' +
          '<div class="bko-spot-fact"><span>추천 시간</span><b>' + esc(st.h) + "</b></div>" +
          '<div class="bko-spot-fact"><span>입장</span><b class="' + (/무료/.test(st.f) && !/유료\(/.test(st.f) ? "free" : "") + '">' + esc(st.f) + "</b></div>" +
        "</div>" +
        '<p class="bko-tip"><b>💡 아끼는 방법</b><br>' + esc(st.tip) + "</p>" +
        "</div>";
    } else {
      body += '<div class="bko-card" style="margin:10px 0 12px">' +
        '<p class="bko-spot-line"><b>내장 목록에 없는 장소예요.</b><br>현장 매표소보다 클룩·마이리얼트립 사전 바우처가 보통 더 저렴하고 줄을 안 서도 돼요. ' +
        "아래 버튼으로 이 장소의 할인권과 후기를 바로 찾아볼 수 있어요.</p>" +
        '<p class="bko-fine">사진·설명은 위키백과·구글 지도에서 직접 확인해 주세요.</p></div>';
    }
    body += '<p class="bko-lbl">🎫 사전 할인권 가격 비교</p>' +
      '<div class="bko-deal-row">' +
        '<a class="bko-deal-btn" href="' + esc(lk.klook) + '" target="_blank" rel="noopener noreferrer">클룩<small>할인권 검색</small></a>' +
        '<a class="bko-deal-btn" href="' + esc(lk.mrt) + '" target="_blank" rel="noopener noreferrer">마이리얼트립<small>한국어</small></a>' +
        '<a class="bko-deal-btn" href="' + esc(lk.kkday) + '" target="_blank" rel="noopener noreferrer">KKday<small>투어·패스</small></a>' +
      "</div>" +
      '<p class="bko-lbl">🔎 더 알아보기</p>' +
      '<div class="bko-deal-row">' +
        '<a class="bko-deal-btn ghost" href="' + esc(lk.map) + '" target="_blank" rel="noopener noreferrer">구글 지도<small>위치·사진</small></a>' +
        '<a class="bko-deal-btn ghost" href="' + esc(lk.review) + '" target="_blank" rel="noopener noreferrer">트립어드바이저<small>후기</small></a>' +
        '<a class="bko-deal-btn ghost" href="' + esc(lk.google) + '" target="_blank" rel="noopener noreferrer">구글 검색<small>가격·후기</small></a>' +
      "</div>" +
      '<p class="bko-fine">실시간 티켓 최저가는 각 사이트 제휴 API가 없어 앱이 직접 불러오지 않고, 버튼을 누르면 해당 관광지 할인권 검색 화면으로 바로 연결돼요. ' +
        "입장료·운영시간은 계절·행사에 따라 달라질 수 있으니 결제 전에 사이트에서 확인해 주세요.</p>";
    /* v99 — 지도에서 바로 그날 일정에 담기 */
    var sd = staysData() || { days: 3 };
    body +=
      '<p class="bko-lbl">＋ 어느 날에 담을까요?</p>' +
      dayChipsHTML(sd.days || 3, "addto", ' data-k="spot" data-n="' + esc(name) + '"', "") +
      '<p class="bko-fine">고르면 그날 일정과 지도 동선에 함께 들어가요.</p>';
    return head + body;
  }
  function openSpot(name, dest, keepMap) {
    ensureOverlays();
    var box = document.getElementById("bkoSpotIn");
    if (!box) return;
    box.innerHTML = spotSheetHTML(name, dest || (S() && S().dest));
    var el = document.getElementById("bkoSpot");
    if (!el) return;
    if (keepMap) el.classList.add("bko-stack");
    else el.classList.remove("bko-stack");
    sheet("bkoSpot", true, !!keepMap);
    paintPhoto("bkoSpotPhoto", (findSpot(name, dest) ? findSpot(name, dest).n : name));
  }

  /* ==========================================================================
     ③ 🗺️ 일정 지도·사진 — 시간순 번호 핀 + 동선 + 실제 사진
     지도: Leaflet 1.9.4 + OpenStreetMap 타일 (이 창을 열 때만 CDN에서 받는다)
     좌표: 내장 좌표 → 없으면 Nominatim(무료) 검색, 결과는 이 폰에 저장
     ========================================================================== */
  /* v111 — 지도 프로그램(Leaflet)을 앱과 같은 곳에 넣어 둔다.
     · 예전에는 unpkg(외국 CDN)에서만 받아서, 폰에서 그 주소가 느리거나 막히면
       '지도를 불러오는 중…'에서 영영 멈췄다(같은 스크립트를 두 번째로 열면 콜백이 오지 않는 문제도 있었다).
     · 이제는 내 주소(assets/leaflet)에서 먼저 받고, 그게 안 되면 CDN 두 곳을 차례로,
       각각 4.5초 안에 안 오면 다음으로 넘어가고, 모두 실패하면 확실히 '못 불러왔다'고 알린다(멈춤 없음). */
  var LFT = {
    local: "./assets/leaflet/leaflet.js?v=123",
    localCss: "./assets/leaflet/leaflet.css?v=123",
    alt: ["https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"],
    altCss: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
    busy: false, q: [], waiting: false,
  };
  function leafletOk() { return !!(window.L && window.L.map); }
  function leafletCss(href) {
    if (document.getElementById("bkoLftCss")) return;
    var l = document.createElement("link");
    l.id = "bkoLftCss"; l.rel = "stylesheet"; l.href = href;
    l.onerror = function () {
      if (l.getAttribute("data-alt")) return;
      l.setAttribute("data-alt", "1");
      l.href = LFT.altCss;
    };
    document.head.appendChild(l);
  }
  function loadLeaflet(cb) {
    if (leafletOk()) { try { cb(true); } catch (e) {} return; }
    LFT.q.push(cb);
    if (LFT.busy) return;
    LFT.busy = true;
    var srcs = [LFT.local].concat(LFT.alt);
    var i = 0;
    var finish = function (ok) {
      LFT.busy = false;
      var q = LFT.q;
      LFT.q = [];
      q.forEach(function (f) { try { f(ok); } catch (e) {} });
    };
    var next = function () {
      if (leafletOk()) { if (!i) leafletCss(LFT.localCss); finish(true); return; }
      if (i >= srcs.length) { finish(false); return; }
      var src = srcs[i++];
      var old = document.getElementById("bkoLftJs");
      if (old && old.parentNode) old.parentNode.removeChild(old);
      if (i === 1) leafletCss(LFT.localCss);
      var sc = document.createElement("script");
      sc.id = "bkoLftJs";
      sc.async = true;
      sc.src = src;
      var done = false;
      var step = function (ok) {
        if (done) return;
        done = true;
        clearTimeout(tm);
        sc.onload = sc.onerror = null;
        if (ok && leafletOk()) finish(true);
        else next();
      };
      var tm = setTimeout(function () { step(false); }, 4500);
      sc.onload = function () { step(true); };
      sc.onerror = function () { step(false); };
      document.head.appendChild(sc);
    };
    next();
  }
  /* 앱을 켠 뒤 한가할 때 미리 받아 둔다 — 지도 창을 누르면 바로 뜬다 */
  function preloadMap() {
    if (leafletOk() || LFT.busy) return;
    try {
      var c = navigator.connection || {};
      if (c.saveData) return;
      if (/2g/i.test(c.effectiveType || "")) return;
    } catch (e) {}
    loadLeaflet(function () {});
  }

  /* 이름 → 좌표 (내장) — 관광지 DB·공항·도시 중심 */
  var GEONAME = {
    "나하공항": [26.20, 127.65], "인천공항": [37.46, 126.44], "다낭공항": [16.04, 108.20],
    "수완나품공항": [13.69, 100.75], "나리타공항": [35.77, 140.39], "간사이공항": [34.43, 135.23],
    "신치토세공항": [42.78, 141.69], "후쿠오카공항": [33.59, 130.45], "창이공항": [1.36, 103.99],
    "타오위안공항": [25.08, 121.23], "홍콩공항": [22.31, 113.92], "막탄세부공항": [10.31, 123.98],
    "깜라인공항": [11.99, 109.22], "푸꾸옥공항": [10.17, 103.99], "발리공항": [8.75, 115.17],
    "하네다공항": [35.55, 139.78], "김해공항": [35.18, 128.94], "제주공항": [33.51, 126.49],
  };
  function coordBuilt(place) {
    var s = S() || {};
    var nm = String(place || "").trim();
    if (!nm) return null;
    // 앱(app.js)이 아는 좌표 먼저 — 국내 명소·역·공항까지 찍힌다
    try {
      if (window.BKTRIP && window.BKTRIP.coord) {
        var own = window.BKTRIP.coord(nm);
        if (own && own.length === 2) return own;
      }
    } catch (e) {}
    var st = findSpot(nm, s.dest);
    if (st && st.ll) return st.ll;
    var fix = GEONAME[normName(nm)];
    if (fix) return fix;
    var code = null;
    Object.keys(AP).forEach(function (c) {
      if (code) return;
      var a = AP[c];
      if (nm.indexOf(a.nm) >= 0 || (a.nm.length > 2 && a.nm.indexOf(nm) >= 0)) code = c;
    });
    if (code) return [AP[code].lat, AP[code].lon];
    var city = cityMeta(s.dest);
    if (city && s.dest && normName(nm) === normName(s.dest)) {
      var d = AP[defaultArrAirport(s.dest)];
      if (d) return [d.lat, d.lon];
    }
    return null;
  }

  /* 이름 → 좌표 (OpenStreetMap Nominatim · 초당 1건 · 이 폰에 저장) */
  var GEO_KEY = "bkOv.geo.v1";
  var GEO = null;
  function geoStore() {
    if (GEO) return GEO;
    try { GEO = JSON.parse(localStorage.getItem(GEO_KEY) || "{}"); } catch (e) { GEO = {}; }
    if (!GEO || typeof GEO !== "object") GEO = {};
    return GEO;
  }
  var geoQueue = [], geoTimer = 0, geoLast = 0;
  /* v111 — '차탄 숙소'·'나하 시내'처럼 뒤에 붙은 일반 말을 떼고 찾는다 (내장 좌표에 더 잘 걸린다) */
  var GEO_NOISE = /(숙소|호텔|리조트|펜션|풀빌라|게스트하우스|민박|시내|근처|주변|이동|관람|구경|쇼핑|감상|산책|체험|투어|일정|에서|으로|까지|부터)/g;
  function geoQueryName(place) {
    var s = String(place || "").replace(/[\(（\[].*?[\)）\]]/g, " ");
    var t = s.replace(GEO_NOISE, " ").replace(/\s+/g, " ").trim();
    return t || s.trim();
  }
  function geocode(place, cb) {
    var q = String(place || "").trim();
    if (!q) { cb(null); return; }
    var store = geoStore();
    var k = normName(q);
    if (store[k]) { cb(store[k].ll && store[k].ll.length === 2 ? store[k].ll : null); return; }
    geoQueue.push({ k: k, q: q, cb: cb });
    geoRun();
  }
  function geoRun() {
    if (geoTimer || !geoQueue.length) return;
    var gap = Math.max(0, 1200 - (Date.now() - geoLast));
    geoTimer = setTimeout(function () {
      geoTimer = 0;
      var job = geoQueue.shift();
      if (!job) return;
      geoLast = Date.now();
      var url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ko&q=" + encodeURIComponent(job.q);
      var x = new XMLHttpRequest();
      x.open("GET", url, true);
      x.timeout = 6000;
      var finish = function (ll) {
        var store = geoStore();
        store[job.k] = { ll: ll, at: Date.now() };
        try { localStorage.setItem(GEO_KEY, JSON.stringify(store)); } catch (e) {}
        try { job.cb(ll); } catch (e) {}
        geoRun();
      };
      x.onload = function () {
        var ll = null;
        try {
          var j = JSON.parse(x.responseText || "[]");
          if (j && j[0] && j[0].lat) ll = [Number(j[0].lat), Number(j[0].lon)];
        } catch (e) {}
        finish(ll);
      };
      x.onerror = x.ontimeout = function () { finish(null); };
      x.send();
    }, gap);
  }

  /* 지도 상태 */
  var MAPS = { map: null, layer: null, day: 0, pts: [], marks: [], geoLeft: 14, fitted: false, base: null, preview: null, addOpen: false, addMode: "spot", pick: null, tileAlt: false };
  function mapSourceDays() {
    var s = S();
    /* v98 — 4단계의 '동선 미리보기': 코스 일정을 그대로 지도에 그린다 (확정 전에도) */
    if (MAPS.preview && MAPS.preview.days && MAPS.preview.days.length) return MAPS.preview.days;
    if (!s || !s.dest) return [];
    try {
      if (window.BKTRIP && window.BKTRIP.sched) {
        var list = window.BKTRIP.sched();
        if (Array.isArray(list) && list.length) return list;
      }
    } catch (e) {}
    if (s.region !== "overseas") return [];
    var r = rec({ create: true });
    return (buildDays(s, r).days || []);
  }
  var GEN_PLACE = /^(숙소|숙소로|숙소 근처|호텔|집|집으로|시내|역|마트|편의점|공항|터미널|근처|여기)$/;
  /* v100 — 집으로 오는 줄(한국 도착·인천공항)은 여행지 지도에 찍으면 지도가 아주 멀리 축소되므로 뺀다 */
  var HOME_PLACE = /한국 도착|인천공항|김포공항|집 도착|귀국|귀가/;
  function mapPoints(day) {
    var out = [];
    mapSourceDays().forEach(function (d, di) {
      var no = di + 1;
      if (day && no !== day) return;
      ((d && d.items) || []).forEach(function (x) {
        if (!x) return;
        var place = String(x.at || "").trim();
        if (!place) return;
        if (GEN_PLACE.test(place)) return; // '숙소' 같은 일반 말은 지도에 찍지 않는다
        if (HOME_PLACE.test(place + " " + String(x.h || ""))) return;
        out.push({
          day: no,
          time: String(x.time || x.t || ""),
          title: String(x.h || x.title || ""),
          note: String(x.d || x.note || ""),
          place: place,
          ll: null,
        });
      });
    });
    return out;
  }

  function distKm(a, b) {
    if (!a || !b) return 0;
    var R = 6371, dLat = (b[0] - a[0]) * Math.PI / 180, dLon = (b[1] - a[1]) * Math.PI / 180;
    var la1 = a[0] * Math.PI / 180, la2 = b[0] * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function mapPopupHTML(pt, idx) {
    var name = pt.place;
    var st = findSpot(name, (S() || {}).dest);
    var lk = spotLinks(name, (S() || {}).dest);
    return '<div class="bko-mp">' +
      '<div class="bko-photo small" id="bkoMpPh' + idx + '"></div>' +
      '<div class="bko-mp-b"><b>' + idx + '. ' + esc(pt.title || name) + '</b>' +
      '<span>' + esc(pt.day + "일차 " + pt.time) + " · " + esc(name) + "</span>" +
      (st ? '<i>' + esc(st.t) + "</i>" : "") +
      '<div class="bko-mp-l">' +
        '<a class="bko-mini" href="' + esc(lk.map) + '" target="_blank" rel="noopener noreferrer">구글 지도</a>' +
        '<a class="bko-mini" href="' + esc(lk.klook) + '" target="_blank" rel="noopener noreferrer">할인 티켓</a>' +
      "</div></div></div>";
  }
  /* 일차별 색 — 1일차 과랑 · 2일차 초록 · 3일차 주황 · 4일차 보라 ... */
  var DAY_COLORS = [
    { line: "#2e9be8", bg: "#2e9be8" },
    { line: "#2fc1a8", bg: "#2fc1a8" },
    { line: "#f0a03c", bg: "#f0a03c" },
    { line: "#8b7bd8", bg: "#8b7bd8" },
    { line: "#e0679b", bg: "#e0679b" },
  ];
  function dayColor(no) {
    return DAY_COLORS[(Math.max(1, Number(no) || 1) - 1) % DAY_COLORS.length];
  }
  /* 지도 아래 시간순 타임라인 — 누르면 지도가 그 핀으로 이동하고 설명 창이 열린다 */
  function mapCardHTML(pt, idx) {
    var st = findSpot(pt.place, (S() || {}).dest);
    var col = dayColor(pt.day);
    return (
      '<div class="bko-tl" data-bko="mappt" data-i="' + idx + '" role="button" tabindex="0">' +
      '<span class="bko-tl-time">' + esc(pt.time || "") + "</span>" +
      '<span class="bko-tl-dot" style="background:' + col.bg + ";border-color:" + col.bg + '">' + idx + "</span>" +
      '<span class="bko-tl-b"><b>' + esc(pt.title || pt.place) + "</b>" +
      "<small>" + esc(pt.day + "일차") + (pt.place ? " · " + esc(pt.place) : "") + "</small></span>" +
      '<button type="button" class="bko-spotbtn" data-bko="spot" data-n="' + esc(pt.place) + '" data-keep="1">ℹ️</button>' +
      "</div>"
    );
  }

  /* ---------------------------------- v99 · 지도를 보면서 명소·맛집을 일정에 담기 */
  function mapAddData() {
    try {
      return window.BKTRIP && window.BKTRIP.mapAdd ? window.BKTRIP.mapAdd() : null;
    } catch (e) {
      return null;
    }
  }
  /* ------------------------- v99 · 숙소·맛집 자세히 (사진 + 안내 + 예약) */
  function staysData() {
    try {
      return window.BKTRIP && window.BKTRIP.stays ? window.BKTRIP.stays() : null;
    } catch (e) {
      return null;
    }
  }
  function bookingLinks(name, dest) {
    var q = String(dest || "") + " " + String(name || "");
    return {
      yanolja: "https://www.yanolja.com/search/" + encodeURIComponent(String(name || "")),
      booking: "https://www.booking.com/searchresults.ko.html?ss=" + encodeURIComponent(q),
      agoda: "https://www.agoda.com/ko-kr/search?q=" + encodeURIComponent(String(name || "")),
      naver: "https://search.naver.com/search.naver?where=hotel&query=" + encodeURIComponent(q),
      map: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q),
    };
  }
  function foodLinks(name, dest) {
    var q = String(dest || "") + " " + String(name || "");
    return {
      naver: "https://map.naver.com/p/search/" + encodeURIComponent(q),
      place: "https://search.naver.com/search.naver?query=" + encodeURIComponent(q + " 예약"),
      catch: "https://app.catchtable.co.kr/search?keyword=" + encodeURIComponent(String(name || "")),
      google: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q),
    };
  }
  function dayChipsHTML(n, act, extra, label) {
    var out = '<div class="bko-daychips">';
    for (var d = 1; d <= Math.max(1, Math.min(10, n)); d++) {
      out += '<button type="button" class="bko-addday" data-bko="' + act + '" data-d="' + d + '"' + (extra || "") + ">＋ " + d + "일차" + (label || "") + "</button>";
    }
    out += "</div>";
    return out;
  }
  /* 사진 — 못 찾으면 대표 이미지, 그것도 없으면 깨진 그림 대신 안내 칸 */
  function paintPhotoSmart(id, name, altQuery, label) {
    var put = function (u, alt) {
      var el = document.getElementById(id);
      if (!el || !u) return false;
      el.innerHTML =
        '<img src="' + esc(u) + '" alt="' + esc(name) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\';this.parentNode.classList.add(\'is-broken\');">' +
        (alt ? '<span class="bko-photo-tag">대표 이미지</span>' : "");
      return true;
    };
    photoOf(name, function (u1) {
      if (put(u1, false)) return;
      if (!altQuery) {
        var lk = spotLinks(name, S() && S().dest);
        var el2 = document.getElementById(id);
        if (el2)
          el2.innerHTML =
            '<div class="bko-photo-none">🖼️ 사진을 못 찾았어요<br><b>' + esc(name) + '</b><br><a class="bko-mini" href="' + esc(lk.photos) + '" target="_blank" rel="noopener noreferrer">구글 지도 사진 보기</a></div>';
        return;
      }
      photoOf(altQuery, function (u2) {
        if (put(u2, true)) return;
        var el3 = document.getElementById(id);
        if (el3) el3.innerHTML = '<div class="bko-photo-none">🖼️ ' + esc(label || "사진") + '을 못 찾았어요</div>';
      });
    });
  }
  function openInfoSheet(html, photoId, name, altQuery, label) {
    ensureOverlays();
    var box = document.getElementById("bkoInfoIn");
    if (!box) return;
    box.innerHTML = html;
    sheet("bkoInfo", true, true);
    paintPhotoSmart(photoId, name, altQuery, label);
  }
  function stayPrice(type) {
    if (/풀빌라/.test(type)) return "1박 20~40만원대";
    if (/리조트/.test(type)) return "1박 20~35만원대";
    return "1박 15~25만원대";
  }
  function stayForWhom(type) {
    if (/풀빌라/.test(type)) return "가족·친구끼리 집처럼 (주방·단독 마당)";
    if (/리조트/.test(type)) return "수영장·조식이 있는 큰 숙소, 아이와 함께";
    return "처음 가는 여행, 교통이 편한 곳";
  }
  function openStaySheet(nm, type, area, ll) {
    var sd = staysData() || { days: 3 };
    var dest = (S() && S().dest) || "";
    var lk = bookingLinks(nm, dest);
    var extra = ' data-n="' + esc(nm) + '" data-la="' + (ll ? ll[0] : "") + '" data-lo="' + (ll ? ll[1] : "") + '"';
    var html =
      '<div class="bko-sheet-head"><b>🏨 ' + esc(nm) + '</b><button type="button" class="bko-x" data-bko="infox">닫기</button></div>' +
      photoBox("bkoInfoPhoto", nm, dest) +
      '<div class="bko-card" style="margin:10px 0 12px">' +
      '<p class="bko-kinds"><span class="k stay">🏨 ' + esc(type || "숙소") + '</span><span class="k area">' + esc(area || dest) + "</span></p>" +
      '<p class="bko-spot-line"><b>이런 숙소예요</b><br>' + esc(stayForWhom(type)) + "</p>" +
      '<div class="bko-2col" style="margin-top:8px">' +
      '<div class="bko-spot-fact"><span>체크인 / 체크아웃</span><b>15:00 / 11:00</b></div>' +
      '<div class="bko-spot-fact"><span>예상 가격</span><b>' + esc(stayPrice(type)) + "</b></div>" +
      "</div>" +
      '<p class="bko-fine">가격·체크인 시간은 계절과 방 종류에 따라 달라요. 예약 사이트에서 그날 값을 확인해 주세요.</p>' +
      "</div>" +
      '<p class="bko-lbl">🏨 숙소 예약하기</p>' +
      '<div class="bko-deal-row">' +
      '<a class="bko-deal-btn" href="' + esc(lk.yanolja) + '" target="_blank" rel="noopener noreferrer">야놀자<small>국내 숙소</small></a>' +
      '<a class="bko-deal-btn" href="' + esc(lk.booking) + '" target="_blank" rel="noopener noreferrer">부킹닷컴<small>무료 취소</small></a>' +
      '<a class="bko-deal-btn" href="' + esc(lk.agoda) + '" target="_blank" rel="noopener noreferrer">아고다<small>해외 숙소</small></a>' +
      "</div>" +
      '<div class="bko-deal-row" style="margin-top:6px">' +
      '<a class="bko-deal-btn ghost" href="' + esc(lk.naver) + '" target="_blank" rel="noopener noreferrer">네이버 호텔<small>최저가 비교</small></a>' +
      '<a class="bko-deal-btn ghost" href="' + esc(lk.map) + '" target="_blank" rel="noopener noreferrer">구글 지도<small>위치·후기</small></a>' +
      "</div>" +
      '<p class="bko-lbl">＋ 어느 날 숙소로 할까요?</p>' +
      dayChipsHTML(sd.days || 3, "stayto", extra, " 숙소") +
      '<p class="bko-fine">고르면 그날 일정과 지도 동선에 숙소가 함께 들어가요.</p>';
    openInfoSheet(html, "bkoInfoPhoto", nm, "Hotel resort", "숙소 사진");
  }
  function openFoodSheet(name) {
    var f = null;
    try {
      f = window.BKTRIP && window.BKTRIP.foodInfo ? window.BKTRIP.foodInfo(name) : null;
    } catch (e) {}
    var sd = staysData() || { days: 3 };
    var dest = (S() && S().dest) || "";
    var lk = foodLinks(name, dest);
    var html =
      '<div class="bko-sheet-head"><b>🍽️ ' + esc(name) + '</b><button type="button" class="bko-x" data-bko="infox">닫기</button></div>' +
      photoBox("bkoInfoPhoto", name, dest) +
      '<div class="bko-card" style="margin:10px 0 12px">' +
      '<p class="bko-kinds"><span class="k food">🍽️ 맛집</span>' + (f && f.m ? '<span class="k area">' + esc(f.m) + "</span>" : "") + "</p>" +
      '<p class="bko-spot-line"><b>무엇을 먹어요?</b><br>' + esc((f && f.m) || "대표 메뉴는 예약·정보에서 확인해 주세요") + "</p>" +
      (f && f.p ? '<p class="bko-spot-line"><b>1인 가격대</b><br>' + esc(f.p) + "</p>" : "") +
      (f && f.note ? '<p class="bko-tip"><b>💡 알아 두면 좋아요</b><br>' + esc(f.note) + "</p>" : "") +
      '<p class="bko-fine">추천 시간: 점심 11:30~13:00 · 저녁 17:30~19:30 (줄이 짧아요). 쉬는 날은 방문 전에 확인해 주세요.</p>' +
      "</div>" +
      '<p class="bko-lbl">🍽️ 맛집 예약·정보 보기</p>' +
      '<div class="bko-deal-row">' +
      '<a class="bko-deal-btn" href="' + esc(lk.google) + '" target="_blank" rel="noopener noreferrer">📱 구글지도<small>위치·메뉴·후기</small></a>' +
      '<a class="bko-deal-btn" href="' + esc(lk.catch) + '" target="_blank" rel="noopener noreferrer">캐치테이블<small>예약·대기</small></a>' +
      "</div>" +
      '<div class="bko-deal-row" style="margin-top:6px">' +
      '<a class="bko-deal-btn ghost" href="' + esc(lk.place) + '" target="_blank" rel="noopener noreferrer">예약 검색<small>전화·예약</small></a>' +
      "</div>" +
      '<p class="bko-lbl">＋ 어느 날 식사로 담을까요?</p>' +
      dayChipsHTML(sd.days || 3, "addto", ' data-k="food" data-n="' + esc(name) + '"', "") +
      '<p class="bko-fine">고르면 그날 점심 일정에 맛집이 한 줄로 들어가요.</p>';
    openInfoSheet(html, "bkoInfoPhoto", name, "Korean food restaurant", "맛집 사진");
  }

  function mapAddHTML() {
    if (MAPS.preview && MAPS.preview.room) return "";
    var data = mapAddData();
    if (!data || !data.days) return "";
    var n = Math.max(1, Math.min(10, Number(data.days) || 1));
    var mode = MAPS.addMode === "food" ? "food" : MAPS.addMode === "stay" ? "stay" : "spot";
    var out =
      '<button type="button" class="bko-addtoggle' + (MAPS.addOpen ? " is-on" : "") + '" data-bko="addtoggle">' +
      (MAPS.addOpen ? "－ 주변 명소·맛집 접기" : "＋ 주변 명소·맛집 더 보기") +
      "</button>";
    if (MAPS.addOpen) {
      var sd0 = staysData();
      out +=
        '<div class="bko-addtabs">' +
        '<button type="button" class="bko-addtab' + (mode === "spot" ? " is-on" : "") + '" data-bko="addtab" data-k="spot">🏞️ 명소</button>' +
        '<button type="button" class="bko-addtab' + (mode === "food" ? " is-on" : "") + '" data-bko="addtab" data-k="food">🍽️ 맛집</button>' +
        (sd0 && sd0.list && sd0.list.length
          ? '<button type="button" class="bko-addtab' + (mode === "stay" ? " is-on" : "") + '" data-bko="addtab" data-k="stay">🏨 숙소</button>'
          : "") +
        "</div>";
      if (MAPS.pick && MAPS.pick.name) {
        out +=
          '<div class="bko-daypick"><p><b>' + esc(MAPS.pick.name) + "</b> — 어느 날에 담을까요?</p>" +
          '<div class="bko-daychips">';
        for (var d = 1; d <= n; d++) {
          out += '<button type="button" class="bko-addday" data-bko="addto" data-d="' + d + '">＋ ' + d + "일차</button>";
        }
        out += '<button type="button" class="bko-addday ghost" data-bko="addcancel">취소</button></div></div>';
      } else {
        var sd1 = staysData();
        var list = mode === "food" ? data.foods || [] : mode === "stay" ? (sd1 && sd1.list) || [] : data.spots || [];
        out +=
          '<div class="bko-addchips">' +
          (list.length
            ? list
                .map(function (x) {
                  var nm = x.nm || x.n || x.at || "";
                  var extra = mode === "stay" ? ' data-t="' + esc(x.type || "") + '" data-a="' + esc(x.area || "") + '" data-la="' + (x.ll ? x.ll[0] : "") + '" data-lo="' + (x.ll ? x.ll[1] : "") + '"' : "";
                  return (
                    '<button type="button" class="bko-addchip ' + mode + '" data-bko="addpick" data-k="' + mode + '" data-n="' + esc(nm) + '"' + extra + ">" +
                    (mode === "food" ? "🍽️ " : mode === "stay" ? "🏨 " : "🏞️ ") + esc(nm) +
                    (mode === "food" && x.m ? "<small>" + esc(x.m) + "</small>" : "") +
                    (mode === "stay" && x.type ? "<small>" + esc(x.type) + " · " + esc(x.area || "") + "</small>" : "") +
                    "</button>"
                  );
                })
                .join("")
            : '<p class="bko-empty">더 보여 드릴 곳이 없어요. 아래에 이름을 직접 적어 주세요.</p>') +
          "</div>";
      }
    }
    out +=
      '<div class="bko-addform"><select id="bkoAddDay" class="bko-addsel" aria-label="담을 일차">';
    for (var k = 1; k <= n; k++) out += '<option value="' + k + '">' + k + "일차</option>";
    out +=
      "</select>" +
      '<input id="bkoAddName" class="bko-addname" maxlength="40" placeholder="원하는 명소·맛집 이름" aria-label="담을 이름" />' +
      '<button type="button" class="bko-addbtn" data-bko="addgo" data-k="spot">＋ 명소</button>' +
      '<button type="button" class="bko-addbtn food" data-bko="addgo" data-k="food">＋ 맛집</button></div>';
    return out;
  }
  function refreshAfterAdd() {
    MAPS.fitted = false;
    MAPS.base = null;
    MAPS.geoLeft = 14;
    var md = null;
    try {
      md = window.BKTRIP && window.BKTRIP.mapDays ? window.BKTRIP.mapDays() : null;
    } catch (e) {}
    if (md && md.days && md.days.length) {
      MAPS.preview = {
        days: md.days,
        title: (MAPS.preview && MAPS.preview.title) || "",
        sub: (MAPS.preview && MAPS.preview.sub) || "",
        food: !!(MAPS.preview && MAPS.preview.food),
      };
    }
    renderMapShell();
    if (MAPS.map) drawMap();
  }
  function addPickedTo(day) {
    if (!MAPS.pick || !MAPS.pick.name) return;
    var kind = MAPS.pick.kind === "food" ? "food:l" : "spot";
    var ok = false;
    try {
      ok = window.BKTRIP && window.BKTRIP.addStop ? window.BKTRIP.addStop(day, MAPS.pick.name, kind, MAPS.preview && MAPS.preview.days) : false;
    } catch (e) {
      ok = false;
    }
    MAPS.pick = null;
    if (ok) {
      refreshAfterAdd();
      toastOv("＋ " + day + "일차 일정에 담았어요");
    } else {
      renderMapShell();
      toastOv("일정에 담지 못했어요. 잠시 뒤 다시 해 보세요");
    }
  }
  function addTyped(kind) {
    var inp = document.getElementById("bkoAddName");
    var sel = document.getElementById("bkoAddDay");
    var name = inp ? String(inp.value || "").trim() : "";
    if (!name) {
      toastOv("담을 이름을 적어 주세요");
      return;
    }
    var day = sel ? Number(sel.value) || 1 : 1;
    var ok = false;
    try {
      ok = window.BKTRIP && window.BKTRIP.addStop ? window.BKTRIP.addStop(day, name, kind === "food" ? "food:l" : "spot", MAPS.preview && MAPS.preview.days) : false;
    } catch (e) {
      ok = false;
    }
    if (inp) inp.value = "";
    if (ok) {
      refreshAfterAdd();
      toastOv("＋ " + day + "일차 일정에 담았어요");
    } else {
      toastOv("일정에 담지 못했어요. 잠시 뒤 다시 해 보세요");
    }
  }

  function renderMapShell() {
    /* v111 — 일차 칩을 고르면 아래 동선 요약·장소 수·타임라인도 그 날 기준으로 같이 바뀐다 */
    var md = mapPoints(MAPS.day);
    var days = mapSourceDays();
    var sub = document.getElementById("bkoMapSub");
    var s = S() || {};
    var pv = MAPS.preview;
    var ttl = document.getElementById("bkoMapTitle");
    if (ttl) ttl.textContent = pv && pv.title ? "🗺️ " + pv.title : "🗺️ 이동 동선 지도";
    var foot = document.getElementById("bkoMapFoot");
    if (foot) {
      /* v111 — '이 코스로 선택하기'는 코스 미리보기에서만. 방 지도·숙소/맛집 지도에서는 숨긴다 */
      foot.hidden = !pv || !!pv.room || MAPS.addOpen || !(pv.days && pv.days.length);
      foot.innerHTML = pv
        ? '<button type="button" class="bko-pickbtn" data-act="coursemapok">✅ 이 코스로 선택하기</button>'
        : "";
    }
    if (sub) {
      sub.innerHTML = (pv && pv.sub ? esc(pv.sub) + "<br>" : "") +
        esc(s.dest || (pv && pv.title) || "") + " · " + esc(days.length + "일") +
        " · 장소 " + esc(md.length + "곳") + "<br>번호는 가는 순서예요. 아래 타임라인을 누르면 지도가 그 곳으로 움직여요.";
    }
    var chips = document.getElementById("bkoMapDays");
    if (chips) {
      var html = '<button type="button" class="bko-chip is-on" data-bko="mapday" data-d="0">전체</button>';
      days.forEach(function (d, i) {
        var col = dayColor(i + 1);
        html += '<button type="button" class="bko-chip' + (MAPS.day === i + 1 ? " is-on" : "") + '" data-bko="mapday" data-d="' + (i + 1) + '"><i class="bko-chip-dot" style="background:' + col.bg + '"></i>' + (i + 1) + '일차</button>';
      });
      chips.innerHTML = html;
    }
    var cards = document.getElementById("bkoMapCards");
    if (cards) {
      cards.innerHTML = md.length
        ? md.map(function (pt, i) { return mapCardHTML(pt, i + 1); }).join("")
        : '<p class="bko-empty">이 일정에는 장소가 적힌 줄이 없어요.</p>';
    }
    var addBox = document.getElementById("bkoMapAdd");
    if (addBox) addBox.innerHTML = mapAddHTML();
    var legs = document.getElementById("bkoMapLegs");
    if (legs) {
      var names = md.map(function (p) { return p.title || p.place; }).slice(0, 16);
      legs.innerHTML = names.length > 1
        ? '<span class="bko-leg-t">이동 동선</span>' + names.join(' <span class="bko-leg-a" aria-hidden="true">→</span> ')
        : "";
    }
  }

  function pinLabel(pt) {
    var t = String(pt.title || "").replace(/\s+/g, " " ).trim();
    if (t.length > 8) t = t.slice(0, 8) + "…";
    return pt.time + (t ? " " + t : "");
  }
  function drawMapPins(fit) {
    if (!MAPS.map || !window.L) return;
    var L = window.L;
    if (MAPS.layer) { MAPS.map.removeLayer(MAPS.layer); }
    MAPS.layer = L.layerGroup().addTo(MAPS.map);
    MAPS.marks = [];
    var line = [];
    var shown = MAPS.pts.filter(function (p) { return !!p.ll; });
    var many = shown.length > 8;
    /* 같은 자리(공항·숙소)에 여러 줄이 겹치면 번호가 가려진다 — 조금씩 둘레로 밀어 둔다 */
    var seen = {};
    MAPS.pts.forEach(function (p) {
      if (!p.ll) return;
      var k = p.ll[0].toFixed(4) + "," + p.ll[1].toFixed(4);
      seen[k] = (seen[k] || 0) + 1;
      p.dup = seen[k] - 1;
    });
    MAPS.pts.forEach(function (pt, i) {
      if (!pt.ll) return;
      var no = i + 1;
      var col = dayColor(pt.day);
      var icon = L.divIcon({
        className: "bko-pinbox",
        html: '<div class="bko-pin" style="background:' + col.bg + ';border-color:' + col.bg + '"><b>' + no + "</b>" +
          (many ? "" : '<i>' + esc(pinLabel(pt)) + "</i>") + "</div>",
        iconSize: [26, 26], iconAnchor: [13 + (pt.dup ? Math.round(20 * Math.cos(pt.dup * 1.9)) : 0), 13 + (pt.dup ? Math.round(20 * Math.sin(pt.dup * 1.9)) : 0)],
      });
      var mk = L.marker(pt.ll, { icon: icon, title: pt.time + " " + (pt.title || pt.place), riseOnHover: true }).addTo(MAPS.layer);
      mk.bindTooltip(esc(pinLabel(pt)), { direction: "top", offset: [0, -12], className: "bko-pin-tip" });
      mk.bindPopup(mapPopupHTML(pt, no), { maxWidth: 260, minWidth: 220 });
      mk.on("popupopen", function () { paintCardPhoto("bkoMpPh" + no, pt.place, (S() || {}).dest); });
      MAPS.marks[i] = mk;
      line.push(pt.ll);
    });
    /* 일차별로 다른 색의 실선을 잇고, 선 위에 가는 방향 화살표를 하나씩 둔다 */
    var byDay = {};
    MAPS.pts.forEach(function (pt) {
      if (!pt.ll) return;
      var d = Math.max(1, Number(pt.day) || 1);
      (byDay[d] = byDay[d] || []).push(pt.ll);
    });
    Object.keys(byDay).forEach(function (k) {
      var pts = byDay[k];
      var col = dayColor(k);
      if (pts.length > 1) {
        L.polyline(pts, { color: col.line, weight: 3.4, opacity: 0.85, lineJoin: "round", lineCap: "round" }).addTo(MAPS.layer);
        for (var s = 1; s < pts.length; s++) {
          addArrow(L, pts[s - 1], pts[s], col.line);
        }
      }
    });
    if (fit && line.length) {
      try { MAPS.map.fitBounds(line, { padding: MAPS.preview ? [22, 22] : [42, 42], maxZoom: 15 }); } catch (e) {}
    }
  }
  /* 두 점 사이 가운데에 진행 방향 화살표 (실선 위에 얹는다) */
  function addArrow(L, a, b, color) {
    var la = (a[0] + b[0]) / 2, ln = (a[1] + b[1]) / 2;
    var deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    var icon = L.divIcon({
      className: "bko-arrowbox",
      html: '<span class="bko-arrow" style="color:' + color + ';transform:rotate(' + (-deg) + 'deg)">➤</span>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    L.marker([la, ln], { icon: icon, interactive: false }).addTo(MAPS.layer);
  }
  /* 🏨 숙소(호텔·풀빌라) 핀 — 일정 핀과 다른 색·모양으로 늘 함께 보여 준다 */
  var STAY_LAYER = null;
  function drawStayPins() {
    if (!MAPS.map || !window.L) return;
    var sd = staysData();
    var L = window.L;
    if (STAY_LAYER) {
      try { MAPS.map.removeLayer(STAY_LAYER); } catch (e) {}
      STAY_LAYER = null;
    }
    if (!sd || !sd.list || !sd.list.length) return;
    var chosen = {};
    Object.keys(sd.chosen || {}).forEach(function (d) {
      var c = sd.chosen[d];
      if (c && c.nm) chosen[c.nm] = (chosen[c.nm] || []).concat(Number(d));
    });
    STAY_LAYER = L.layerGroup().addTo(MAPS.map);
    sd.list.forEach(function (st) {
      if (!st.ll) return;
      var days = chosen[st.nm] || [];
      var icon = L.divIcon({
        className: "bko-staybox",
        html:
          '<div class="bko-staypin' + (days.length ? " is-on" : "") + '"><span aria-hidden="true">🏨</span>' +
          (days.length ? "<i>" + days.join("·") + "</i>" : "") +
          "</div>",
        iconSize: [30, 30],
        iconAnchor: [15, 26],
      });
      var mk = L.marker(st.ll, { icon: icon, title: st.nm, riseOnHover: true }).addTo(STAY_LAYER);
      var extra =
        ' data-n="' + esc(st.nm) + '" data-t="' + esc(st.type || "") + '" data-a="' + esc(st.area || "") +
        '" data-la="' + (st.ll ? st.ll[0] : "") + '" data-lo="' + (st.ll ? st.ll[1] : "") + '"';
      mk.bindPopup(
        '<div class="bko-mp"><div class="bko-mp-b"><b>🏨 ' + esc(st.nm) + "</b><span>" + esc(st.type || "") + " · " + esc(st.area || "") + "</span>" +
          '<div class="bko-mp-l"><button type="button" class="bko-mini" data-bko="stayinfo"' + extra + ">자세히 · 예약 · 일정에 넣기</button></div></div></div>",
        { maxWidth: 260, minWidth: 220 }
      );
    });
  }
  function drawMap() {
    var box = document.getElementById("bkoMapCanv");
    if (!box) return;
    /* v113 — 지도 창을 닫았다 다시 열면 칸 안이 '지도를 불러오는 중…'으로 비워져 있다.
       예전 지도가 화면에서 떨어져 나갔으면 그대로 두면 빈 회색 판에 글자만 남아 영영 멈춘다.
       지도 칸을 벗어난 지도는 버리고 그 자리에서 새로 만다. */
    if (MAPS.map) {
      var mc = MAPS.map.getContainer ? MAPS.map.getContainer() : null;
      if (!mc || !box.contains(mc)) {
        try { MAPS.map.remove(); } catch (e) {}
        MAPS.map = null;
        MAPS.layer = null;
        MAPS.marks = [];
        MAPS.tileAlt = false;
        STAY_LAYER = null;
        box.innerHTML = "";
      }
    }
    MAPS.pts = mapPoints(MAPS.day);
    MAPS.pts.forEach(function (p) {
      /* v111 — '차탄 숙소'처럼 뒤에 말이 붙은 곳은 '차탄'으로도 찾아본다 */
      p.ll = coordBuilt(p.place) || coordBuilt(geoQueryName(p.place));
    });
    /* v100 — 여행지에서 너무 먼 핀(집·다른 나라)은 동선 지도를 엉망으로 만들므로 뺀다
       v111 — 모임방·코스 미리보기(preview)는 그 일정이 기준이다.
       내 여행지(S().dest)로 거르면 2707처럼 방 여행지가 내 여행지와 다를 때 핀이 몽땅 빠졌다. */
    try {
      var sD = MAPS.preview ? null : S() || {};
      if (sD && sD.dest && sD.region === "overseas") {
        var ctr = window.BKTRIP && window.BKTRIP.coord ? window.BKTRIP.coord(sD.dest) : null;
        if (ctr) {
          MAPS.pts = MAPS.pts.filter(function (p) {
            if (!p.ll) return true;
            var dy = (p.ll[0] - ctr[0]) * 111;
            var dx = (p.ll[1] - ctr[1]) * 111 * Math.cos((ctr[0] * Math.PI) / 180);
            return Math.sqrt(dx * dx + dy * dy) < 600;
          });
        }
      }
    } catch (e) {}
    if (!MAPS.base) {
      var s0 = MAPS.preview ? {} : S() || {};
      if (!s0.dest) {
        /* 여행지를 모르는 방 지도 — 핀 자리만 보고 화면을 맞춘다 */
        MAPS.base = null;
      } else if (s0.region === "overseas") {
        var cc0 = null;
        try { cc0 = computeTrip(s0, rec({ create: true })); } catch (e) { cc0 = null; }
        MAPS.base = cc0 && cc0.arr ? [cc0.arr.lat, cc0.arr.lon] : null;
      } else {
        var c0 = null;
        try { c0 = window.BKTRIP && window.BKTRIP.coord ? window.BKTRIP.coord(s0.dest) : null; } catch (e) {}
        MAPS.base = c0 && c0.length === 2 ? c0 : null;
      }
    }
    if (!(window.L && window.L.map)) {
      box.innerHTML = '<div class="bko-map-fail">지도를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.<br>(아래 카드에서는 장소 사진과 할인권을 그대로 볼 수 있어요)</div>';
      return;
    }
    var L = window.L;
    if (!MAPS.map) {
      box.innerHTML = "";
      MAPS.map = L.map(box, { zoomControl: true, attributionControl: true });
      /* v111 — 지도 그림(타일)이 한 곳에서 안 받아지면 다른 무료 지도로 한 번 바꾼다 */
      var tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
      }).addTo(MAPS.map);
      var tileErr = 0;
      tiles.on("tileerror", function () {
        tileErr++;
        if (tileErr < 5 || MAPS.tileAlt) return;
        MAPS.tileAlt = true;
        try {
          MAPS.map.removeLayer(tiles);
          L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png", {
            subdomains: "abcd",
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
          }).addTo(MAPS.map);
        } catch (e) {}
      });
    } else {
      MAPS.map.invalidateSize();
    }
    drawMapPins(true);
    drawStayPins();
    // 창이 올라오는 애니메이션 중에 만들면 지도 칸 크기가 0으로 잡혀 빈 화면이 된다 — 잠시 뒤 한 번 더 맞춘다
    setTimeout(function () {
      try {
        if (!MAPS.map) return;
        MAPS.map.invalidateSize();
        drawMapPins(!MAPS.fitted);
        drawStayPins();
        MAPS.fitted = true;
      } catch (e) {}
    }, 260);
    /* 내장에 없는 곳만 천천히 찾아서 하나씩 찍는다 (초당 1건 — 지도는 이미 떠 있다) */
    var need = [];
    MAPS.pts.forEach(function (p, i) { if (!p.ll) need.push(i); });
    need.slice(0, MAPS.geoLeft).forEach(function (i) {
      MAPS.geoLeft--;
      geocode(geoQueryName(MAPS.pts[i].place) || MAPS.pts[i].place, function (ll) {
        if (!ll || !MAPS.pts[i]) return;
        if (MAPS.base && distKm(MAPS.base, ll) > 400) return; // 엉뚱한 동네 결과는 버린다
        MAPS.pts[i].ll = ll;
        drawMapPins(!MAPS.fitted);
        MAPS.fitted = true;
      });
    });
  }
  function openMap() {
    MAPS.base = null;
    var s = S();
    /* 6단계 '주변 맛집 지도'처럼 담기 화면으로 여는 경우는 그대로 둔다 */
    if (!MAPS.preview || MAPS.preview.room) {
      MAPS.addOpen = false;
      MAPS.pick = null;
      MAPS.addMode = "spot";
    }
    /* v99 — 모임방 시간 계획표처럼 내 여행지가 정해지지 않은 일정도 지도로 그린다 */
    if (!s || (!s.dest && !(MAPS.preview && MAPS.preview.days && MAPS.preview.days.length))) return;
    MAPS.day = 0;
    MAPS.geoLeft = 14;
    MAPS.fitted = false;
    sheet("bkoMap", true);
    renderMapShell();
    var box = document.getElementById("bkoMapCanv");
    /* v113 — 지도가 이미 있는데 글자로 덮어버리면 지도가 사라지고 그대로 멈춘다 */
    if (box && !MAPS.map) box.innerHTML = '<div class="bko-map-load">지도를 불러오는 중…</div>';
    loadLeaflet(function (ok) {
      if (!ok) {
        var b = document.getElementById("bkoMapCanv");
        if (b) b.innerHTML = '<div class="bko-map-fail">지도를 불러오지 못했어요(인터넷 확인).<br>아래 카드에서 장소 사진·할인권은 그대로 볼 수 있어요.</div>';
        return;
      }
      try {
        drawMap();
      } catch (e) {
        /* 무슨 일이 생겨도 '지도를 불러오는 중'에서 멈춰 있지 않게 */
        var b2 = document.getElementById("bkoMapCanv");
        if (b2) b2.innerHTML = '<div class="bko-map-fail">지도를 그리지 못했어요. 창을 닫고 다시 열어 주세요.<br>아래 카드에서 장소 사진·할인권은 그대로 볼 수 있어요.</div>';
      }
    });
  }
  /* v98 — 4단계 '코스 동선 미리보기': 고른 코스의 1일차~마지막 날을 지도에 그린다 */
  function openCourseMap(days, title, sub) {
    var s = S();
    if (!s || !s.dest) return;
    ensureOverlays();
    MAPS.preview = { days: Array.isArray(days) ? days : [], title: title || "", sub: sub || "" };
    MAPS.addOpen = false;
    MAPS.addMode = "spot";
    MAPS.pick = null;
    openMap();
  }
  /* v99 — 3단계 숙소 화면에서 '지도에서 숙소 보기' */
  function openStayMap() {
    var s = S();
    if (!s || !s.dest) return;
    ensureOverlays();
    var md = null;
    try {
      md = window.BKTRIP && window.BKTRIP.mapDays ? window.BKTRIP.mapDays() : null;
    } catch (e) {}
    MAPS.preview = {
      days: (md && md.days) || [],
      title: "",
      sub: "호텔·풀빌라 핀을 눌러 날마다 숙소를 골라 보세요",
    };
    MAPS.addOpen = true;
    MAPS.addMode = "stay";
    MAPS.pick = null;
    openMap();
  }
  /* v99 — 6단계 맛집 화면에서 '주변 맛집 지도' (지도에서 눌러 그날 식사로 담는다) */
  function openMealMap() {
    var s = S();
    if (!s || !s.dest) return;
    ensureOverlays();
    var md = null;
    try {
      md = window.BKTRIP && window.BKTRIP.mapDays ? window.BKTRIP.mapDays() : null;
    } catch (e) {}
    MAPS.preview = {
      days: (md && md.days) || [],
      title: "",
      sub: "지도에서 맛집을 눌러 그날 식사로 담아 보세요",
      food: true,
    };
    MAPS.addOpen = true;
    MAPS.addMode = "food";
    MAPS.pick = null;
    openMap();
  }
  /* v99 — 모임방의 시간 계획표를 그대로 지도에 그린다 (여행지를 안 골라도 열린다) */
  function openRoomMap(days, title, sub) {
    ensureOverlays();
    MAPS.preview = { days: Array.isArray(days) ? days : [], title: title || "", sub: sub || "", room: true };
    openMap();
  }
  function closeMapSheet() {
    MAPS.preview = null;
    var el = document.getElementById("bkoMap");
    if (el) {
      el.hidden = true;
      el.classList.remove("is-on");
    }
    if (!$$(".bko-sheet.is-on").length) document.body.classList.remove("bko-lock");
  }
  /* 일정 위의 🗺️ 단추 (app.js 일정 카드에서 부른다) */
  /* 이동 동선 지도 — 국내·해외 모두 (일정이 있으면 연다) */
  function mapBtn(where) {
    var s = S();
    if (!s || !s.generated || !s.dest) return "";
    return '<button type="button" class="bko-mapbtn" data-bko="map">🗺️ 이동 동선 지도</button>';
  }

  /* ------------------------------------------------------------- 전체 화면 창 */
  /* ==========================================================================
     v145 · 하단 탭은 4개 그대로 — 🧭 가이드맨 · 🐼 중국투어 탭은 없앴다
     --------------------------------------------------------------------------
     · 두 화면은 여행짜기 1단계의 🌴 동남아 / 🇨🇳 중국 도시 목록 위 업체 로고 단추
       (가이드맨·판다투어·로투차)를 "눌렀을 때만" 창(시트)으로 뜬다 — 권역을 골랐다고
       저절로 뜨지 않는다(v146). (openAreaTool · 그 단추는 app.js renderAreaTool 이 그린다)
     · 예전 판에서 하단 탭에 붙어 있던 두 탭이 남아 있으면 지운다.
     ========================================================================== */
  function ensureTabs() {
    Array.prototype.slice.call(document.querySelectorAll('[data-bko="gmtab"], [data-bko="cntab"]'))
      .forEach(function (b) { if (b.parentNode) b.parentNode.removeChild(b); });
    var bar = document.querySelector("nav.tabbar");
    if (bar) bar.classList.remove("tabbar-6");
  }
  /* =========================================================================
     v150 · 🇪🇺 유럽 단독투어 · 현지 가이드
     · 동남아(가이드맨)·중국(중국 가이드맨) 창과 같은 모양으로, 유럽 단독투어
       업체 4곳의 공식 홈페이지·전화로만 이어 준다. 이 앱은 어느 업체와도
       제휴하지 않았다(값·코스·예약은 업체와 직접).
     ========================================================================= */
  var EU_CO = [
    { nm: "이메스유럽", tag: "30년 전통",
      note: "30년 전통 · 7인 이하 소규모 전용차량 + 한국인 단독 가이드",
      tel: "027762682", telTx: "02-776-2682", telSub: "대표전화",
      links: [{ ic: "🏠", t: "공식 홈페이지", s: "프라이빗 투어", u: "https://imeseurope.com/44" }] },
    { nm: "스토리유럽", tag: "단독 맞춤",
      note: "전용차량 + 전담 한국인 가이드 · 우리 일행만 다니는 단독 맞춤여행",
      tel: "18008482", telTx: "1800-8482", telSub: "대표전화",
      links: [
        { ic: "🏠", t: "공식 홈페이지", s: "스토리유럽", u: "https://storyeurope.co.kr/" },
        { ic: "🚐", t: "단독 차량가이드", s: "상품 안내", u: "https://storyeurope.co.kr/travel-style/private-car/" }
      ] },
    { nm: "유로자전거나라", tag: "현지 지식가이드",
      note: "로마·파리·바르셀로나 등 현지 지식가이드 · 프라이빗 투어",
      tel: "027233403", telTx: "02-723-3403", telSub: "대표전화",
      links: [
        { ic: "🏠", t: "공식 홈페이지", s: "투어 보기", u: "https://www.eurobike.kr/" },
        { ic: "🧭", t: "프라이빗 투어", s: "도시별 목록", u: "http://p.eurobike.kr/tour/tour_index.html" }
      ] },
    { nm: "마이리얼트립", tag: "하루 단독 가이드",
      note: "파리·로마·프라하 등 도시별 하루 단독 가이드",
      links: [
        { ic: "🏠", t: "공식 홈페이지", s: "myrealtrip.com", u: "https://www.myrealtrip.com" },
        { ic: "🔎", t: "단독 가이드 검색", s: "도시 이름으로", u: "https://www.myrealtrip.com/search?q=" + encodeURIComponent("유럽 단독 가이드") }
      ] }
  ];
  function euCoHTML(co) {
    var btns = (co.links || []).map(function (l) { return cnBtn(l.ic, l.t, l.s, l.u, l.cls); }).join("") +
      (co.tel ? cnBtn("📞", co.telTx, co.telSub || "전화", co.tel, "tel", true) : "");
    return '<div class="bko-eu-co"><div class="bko-eu-top"><b>' + esc(co.nm) + "</b>" +
      (co.tag ? '<span class="bko-eu-tag">' + esc(co.tag) + "</span>" : "") + "</div>" +
      '<div class="bko-eu-note">' + esc(co.note) + "</div>" +
      '<div class="bko-gm-links">' + btns + "</div></div>";
  }
  function euBodyHTML() {
    return '<p class="bko-sub">유럽 도시를 <b>전용차량 + 한국인 가이드</b>로 도는 단독투어 업체 4곳이에요. ' +
        "공식 홈페이지나 전화로 바로 이어져요.</p>" +
      '<div class="bko-eu-list">' + EU_CO.map(euCoHTML).join("") + "</div>" +
      '<p class="bko-fine">이 앱은 위 업체와 제휴하지 않았으며, 공식 홈페이지·전화로 바로 연결해 드립니다. ' +
        "값·코스·예약은 업체와 직접 하고, 연락처는 업체가 공개한 공식 번호예요. (확인일 2026-12-14)</p>";
  }
  function openTool(kind) {
    ensureOverlays();
    var s = S() || {};
    if (kind === "gm") {
      var g = document.getElementById("bkoGmIn");
      if (g) {
        g.innerHTML = '<div class="bko-sheet-head"><b>🧭 가이드맨 지역별 자유패키지</b>' +
            '<button type="button" class="bko-x" data-bko="toolx" data-s="bkoGmSheet">닫기</button></div>' +
          '<div class="bko-tool"><div class="bko-card bko-gm">' + gmBodyHTML(s) + "</div></div>";
      }
      sheet("bkoGmSheet", true);
      return;
    }
    if (kind === "eu") {
      var e = document.getElementById("bkoEuIn");
      if (e) {
        e.innerHTML = '<div class="bko-sheet-head"><b>🇪🇺 유럽 단독투어 · 현지 가이드</b>' +
            '<button type="button" class="bko-x" data-bko="toolx" data-s="bkoEuSheet">닫기</button></div>' +
          '<div class="bko-tool"><div class="bko-card bko-eu">' + euBodyHTML() + "</div></div>";
      }
      sheet("bkoEuSheet", true);
      return;
    }
    var c = document.getElementById("bkoCnIn");
    if (c) {
      c.innerHTML = '<div class="bko-sheet-head"><b>🐼 중국 단독투어 · 여행 카페</b>' +
          '<button type="button" class="bko-x" data-bko="toolx" data-s="bkoCnSheet">닫기</button></div>' +
        '<div class="bko-tool"><div class="bko-card bko-cn">' + cnBodyHTML(s) + "</div></div>";
    }
    sheet("bkoCnSheet", true);
  }
  /* v146 — 여행짜기 1단계의 업체 로고 단추(가이드맨·판다투어·로투차)를 눌렀을 때만 창을 띄운다.
     · 권역을 고르거나 화면을 다시 그릴 때(refresh·render)는 부르지 않는다 — 저절로 뜨는 팝업을 막는다. */
  function openAreaTool(area) {
    if (area === "sea") { openTool("gm"); return true; }
    if (area === "china") { openTool("cn"); return true; }
    if (area === "europe" || area === "eu") { openTool("eu"); return true; }
    return false;
  }

  var TOOL_BACK = false;
  function ensureOverlays() {
    if (!document.getElementById("bkoGuide")) {
      document.body.insertAdjacentHTML("beforeend",
        '<div class="bko-sheet" id="bkoGuide" hidden role="dialog" aria-modal="true" aria-label="초보자 따라가기 모드"><div class="bko-sheet-in" id="bkoGuideIn"></div></div>' +
        '<div class="bko-sheet" id="bkoPhrase" hidden role="dialog" aria-modal="true" aria-label="현지어 카드"><div class="bko-sheet-in" id="bkoPhraseIn"></div></div>' +
        '<div class="bko-sheet bko-sheet-dark" id="bkoBig" hidden role="dialog" aria-modal="true" aria-label="큰 글씨로 보기"><div class="bko-sheet-in" id="bkoBigIn"></div></div>' +
        '<div class="bko-sheet" id="bkoHelp" hidden role="dialog" aria-modal="true" aria-label="도움이 필요해요"><div class="bko-sheet-in" id="bkoHelpIn"></div></div>' +
        '<div class="bko-sheet" id="bkoHome" hidden role="dialog" aria-modal="true" aria-label="숙소로 돌아가기"><div class="bko-sheet-in" id="bkoHomeIn"></div></div>' +
        '<div class="bko-sheet" id="bkoAir" hidden role="dialog" aria-modal="true" aria-label="공항 고르기"><div class="bko-sheet-in" id="bkoAirIn"></div></div>' +
        '<div class="bko-sheet" id="bkoShare" hidden role="dialog" aria-modal="true" aria-label="공유용 화면"><div class="bko-sheet-in" id="bkoShareIn"></div></div>' +
        '<div class="bko-sheet bko-sheet-wide" id="bkoMap" hidden role="dialog" aria-modal="true" aria-label="이동 동선 지도"><div class="bko-sheet-in bko-map-in">' +
          '<div class="bko-sheet-head"><b id="bkoMapTitle">🗺️ 이동 동선 지도</b><button type="button" class="bko-x" data-bko="mapx">닫기</button></div>' +
          '<p class="bko-sub" id="bkoMapSub"></p>' +
          '<div class="bko-chips bko-mapdays" id="bkoMapDays"></div>' +
          '<div class="bko-mapbox" id="bkoMapCanv"></div>' +
          '<div class="bko-legline" id="bkoMapLegs"></div>' +
          '<div class="bko-addwrap" id="bkoMapAdd"></div>' +
          '<div id="bkoMapCards" class="bko-mapcards bko-timeline"></div>' +
          '<div class="bko-mapfoot" id="bkoMapFoot" hidden></div>' +
          '<p class="bko-fine">지도: OpenStreetMap · 사진: 위키백과 공개 자료. 핀이 안 보이면 인터넷 연결을 확인해 주세요. ' +
            "좌표를 못 찾은 장소는 아래 카드에서 구글 지도로 확인할 수 있어요.</p>" +
        "</div></div>" +
        '<div class="bko-sheet" id="bkoSpot" hidden role="dialog" aria-modal="true" aria-label="장소 정보와 할인"><div class="bko-sheet-in" id="bkoSpotIn"></div></div>' +
        '<div class="bko-sheet" id="bkoInfo" hidden role="dialog" aria-modal="true" aria-label="숙소·맛집 자세히"><div class="bko-sheet-in" id="bkoInfoIn"></div></div>' +
        /* v129 — 하단 탭에서 열리는 🧭 가이드맨 · 🐼 중국 단독투어 */
        '<div class="bko-sheet" id="bkoGmSheet" hidden role="dialog" aria-modal="true" aria-label="가이드맨 지역별 자유패키지"><div class="bko-sheet-in" id="bkoGmIn"></div></div>' +
        '<div class="bko-sheet" id="bkoCnSheet" hidden role="dialog" aria-modal="true" aria-label="중국 단독 자유패키지·여행 카페"><div class="bko-sheet-in" id="bkoCnIn"></div></div>' +
        /* v150 — 🇪🇺 유럽 단독투어 · 현지 가이드 */
        '<div class="bko-sheet" id="bkoEuSheet" hidden role="dialog" aria-modal="true" aria-label="유럽 단독투어·현지 가이드"><div class="bko-sheet-in" id="bkoEuIn"></div></div>'
      );
    }
    /* v145 — 가이드맨·중국투어 창은 바깥(어두운 자리)을 눌러도 닫힌다 */
    if (!TOOL_BACK) {
      TOOL_BACK = true;
      ["bkoGmSheet", "bkoCnSheet", "bkoEuSheet"].forEach(function (id) {
        var box = document.getElementById(id);
        if (!box) return;
        box.addEventListener("click", function (e) { if (e.target === box) sheet(id, false); });
      });
    }
  }
  function sheet(id, on, stack) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = !on;
    if (on) {
      // 창은 하나만 — 도움말에서 숙소 창을 열면 도움말은 닫는다
      // (stack: 지도 위에 장소·할인 창을 겹쳐 올릴 때는 아래 창을 닫지 않는다)
      if (!stack) {
        $$(".bko-sheet").forEach(function (x) {
          if (x !== el) { x.hidden = true; x.classList.remove("is-on"); }
        });
      }
      el.classList.add("is-on");
      document.body.classList.add("bko-lock");
      try { el.scrollTop = 0; } catch (e) {}
    } else {
      el.classList.remove("is-on");
      if (!$$(".bko-sheet.is-on").length) document.body.classList.remove("bko-lock");
    }
  }
  function closeSheets() {
    $$(".bko-sheet").forEach(function (el) { el.hidden = true; el.classList.remove("is-on"); });
    document.body.classList.remove("bko-lock");
    stopSpeak();
  }

  /* ------------------------------------------------------- 따라가기 모드 그리기 */
  function renderGuide() {
    var r = rec({ create: true });
    if (!r) return;
    var g = r.guide;
    var i = clamp(num(g.step), 0, STEPS.length - 1);
    var st = STEPS[i];
    var done = g.done || {};
    var pct = Math.round(((i + (done[i] ? 1 : 0)) / STEPS.length) * 100);
    var s = S();
    var c = computeTrip(s, r);
    var extra = "";
    if (i === 7) extra = '<p class="bko-gtip">환승(경유)이면 ‘Transfer’ 표지를 따라가세요. 짐을 다시 맡겨야 하는지 안내를 꼭 확인하세요.</p>' +
      (r.p.transfer ? '<div class="bko-gtip kid"><b>환승 체크 4가지</b><br>① 내려서 ‘Transfer’ 표지를 따라가기<br>② 짐을 다시 찾아야 하는지 안내판 확인<br>③ 환승 데스크에서 탑승권 다시 받기<br>④ 보안검색을 한 번 더 할 수 있어요</div>' : "");
    if (i === 11) {
      var tr = pickupFor(r, "in");
      if (tr) {
        extra = '<p class="bko-gtip">예약한 차량: ' + esc(tr.company || "기록한 차량") + " · " + esc(tr.date || c.arrYmd) + " " + esc(tr.time || c.arrHm) + " (현지 시각)" + (tr.meetAt ? " · " + esc(tr.meetAt) : "") + "</p>";
      }
    }
    if (i === 12) extra = '<p class="bko-gtip">' + (r.p.hotel.name ? "숙소: " + esc(r.p.hotel.name) : "숙소 이름을 2단계 ‘더 자세히 정하기’에 적어 두면 여기에 보여요.") + "</p>";
    var html =
      '<div class="bko-ghead">' +
        '<button type="button" class="bko-x" data-bko="gclose" aria-label="닫기">✕ 닫기</button>' +
        '<b class="bko-gcount">' + (i + 1) + " / " + STEPS.length + " 단계</b>" +
        '<button type="button" class="bko-tts' + (g.tts ? " is-on" : "") + '" data-bko="gtts" aria-pressed="' + !!g.tts + '">' + (g.tts ? "🔊 읽어주기 켜짐" : "🔇 읽어주기 꺼짐") + "</button>" +
      "</div>" +
      '<div class="bko-gbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="bko-gcard">' +
        '<div class="bko-gic" aria-hidden="true">' + st.ic + "</div>" +
        '<p class="bko-gnum">' + (i + 1) + "단계</p>" +
        "<h2>" + esc(st.t) + "</h2>" +
        '<dl class="bko-gdl">' +
          "<dt>어디로 가나요?</dt><dd>" + esc(st.where) + "</dd>" +
          "<dt>무엇을 준비하나요?</dt><dd>" + esc(st.prep) + "</dd>" +
          "<dt>무엇을 보여주나요?</dt><dd>" + esc(st.show) + "</dd>" +
        "</dl>" +
        (i === 11 && pickupFor(r, "in") ? "" : '<p class="bko-gtip">' + esc(st.tip) + "</p>") + extra +
        (num(r.p.children) + num(r.p.infants) > 0 ? '<p class="bko-gtip kid">👨‍👩‍👧 어린이와 함께라면 보호자와 한 번 더 확인하고 움직여요.</p>' : "") +
      "</div>" +
      '<div class="bko-gbtns">' +
        '<button type="button" class="bko-gback" data-bko="gprev"' + (i === 0 ? " disabled" : "") + ">← 이전</button>" +
        '<button type="button" class="bko-gnext" data-bko="gnext">' + (i === STEPS.length - 1 ? "✅ 다 왔어요" : "✅ 완료, 다음 →") + "</button>" +
      "</div>" +
      '<button type="button" class="bko-gskip" data-bko="gskip">이 단계 건너뛰기</button>' +
      '<div class="bko-gdots">' + STEPS.map(function (x, k) {
        return '<button type="button" class="bko-gdot' + (k === i ? " is-on" : "") + (done[k] ? " is-done" : "") + '" data-bko="gjump" data-i="' + k + '" aria-label="' + (k + 1) + "단계 " + esc(x.t) + '">' + (k + 1) + "</button>";
      }).join("") + "</div>" +
      '<p class="bko-gfoot">탑승구·터미널은 바뀔 수 있어요. 공항 전광판과 항공사 앱을 먼저 확인하세요.</p>';
    var box = document.getElementById("bkoGuideIn");
    if (box) box.innerHTML = html;
    if (g.tts) speak(st.t + ". " + st.where + ". " + st.prep, "ko-KR");
  }

  /* ------------------------------------------------------------- 음성 재생 */
  var voice = null;
  function pickVoice(code) {
    try {
      var vs = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      for (var i = 0; i < vs.length; i++) if (vs[i].lang && vs[i].lang.toLowerCase().indexOf(code.slice(0, 2)) === 0) return vs[i];
    } catch (e) {}
    return null;
  }
  function speak(text, code) {
    try {
      if (!window.speechSynthesis || !text) { return false; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = code || "ko-KR";
      u.rate = 0.85;
      var v = pickVoice(u.lang);
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }
  function stopSpeak() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
  function speakCard(id) {
    var r = rec();
    if (!r) return;
    var c = computeTrip(S(), r);
    var lang = c.arr.lang;
    if (!PHRASES[0].t[lang]) lang = "en";
    var p = PHRASES.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var t = p.t[lang] || p.t.en;
    if (id === "allergy") {
      if (!String(r.p.allergy || "").trim()) { toastOv("알레르기를 먼저 적어 주세요"); return; }
      t = t.replace(/\{x\}/g, r.p.allergy);
    }
    var ok = speak(t, SCODE[lang] || "en-US");
    if (!ok) toastOv("이 휴대폰에서는 소리 재생이 안 돼요. 글자를 크게 보여 주세요.");
  }
  function bigCard(id) {
    var r = rec();
    if (!r) return;
    var c = computeTrip(S(), r);
    var lang = c.arr.lang;
    if (!PHRASES[0].t[lang]) lang = "en";
    var p = PHRASES.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var t = p.t[lang] || p.t.en;
    if (id === "allergy") t = t.replace(/\{x\}/g, r.p.allergy || "");
    var box = document.getElementById("bkoBigIn");
    if (!box) return;
    box.innerHTML =
      '<div class="bko-big">' +
      '<button type="button" class="bko-x" data-bko="bigclose">✕ 닫기</button>' +
      '<p class="bko-big-ko">' + esc(p.ko) + "</p>" +
      '<p class="bko-big-lo">' + esc(t) + "</p>" +
      '<button type="button" class="bko-big-speak" data-bko="speak" data-id="' + p.id + '">🔊 다시 듣기</button>' +
      '<p class="bko-big-hint">이 화면을 상대방에게 보여 주세요.</p></div>';
    sheet("bkoBig", true);
  }
  function toastOv(msg) {
    var el = document.getElementById("toast");
    if (el) {
      el.textContent = msg;
      el.classList.add("is-on");
      setTimeout(function () { el.classList.remove("is-on"); }, 2200);
    }
  }

  /* --------------------------------------------------------- 도움이 필요해요 */
  function renderHelp() {
    var s = S();
    var r = rec({ create: true });
    var c = computeTrip(s, r);
    var co = country(c.arr.cc);
    var box = document.getElementById("bkoHelpIn");
    if (!box) return;
    box.innerHTML =
      '<div class="bko-sheet-head"><b>🆘 도움이 필요해요</b><button type="button" class="bko-x" data-bko="closeall">✕ 닫기</button></div>' +
      '<div class="bko-help">' +
      '<a class="bko-call red" href="tel:112"><span>대한민국 경찰</span><b>112</b></a>' +
      '<a class="bko-call red" href="tel:119"><span>대한민국 구급·소방</span><b>119</b></a>' +
      '<a class="bko-call" href="tel:+82232100404"><span>영사콜센터 (24시간, 한국어)</span><b>+82-2-3210-0404</b></a>' +
      '<a class="bko-call" href="tel:' + esc(String(co.police).replace(/[^0-9+]/g, "")) + '"><span>' + esc(co.name) + " 경찰</span><b>" + esc(co.police) + "</b></a>" +
      '<a class="bko-call" href="tel:' + esc(String(co.amb).replace(/[^0-9+]/g, "")) + '"><span>' + esc(co.name) + " 구급</span><b>" + esc(co.amb) + "</b></a>" +
      (co.fire !== co.amb ? '<a class="bko-call" href="tel:' + esc(String(co.fire).replace(/[^0-9+]/g, "")) + '"><span>' + esc(co.name) + " 소방</span><b>" + esc(co.fire) + "</b></a>" : "") +
      (r.p.insurance && r.p.insurance.tel ? '<a class="bko-call" href="tel:' + esc(String(r.p.insurance.tel).replace(/[^0-9+]/g, "")) + '"><span>여행자보험 ' + esc(r.p.insurance.name) + "</span><b>" + esc(r.p.insurance.tel) + "</b></a>" : "") +
      (r.p.companionTel ? '<a class="bko-call" href="tel:' + esc(String(r.p.companionTel).replace(/[^0-9+]/g, "")) + '"><span>동행자</span><b>' + esc(r.p.companionTel) + "</b></a>" : "") +
      "</div>" +
      '<p class="bko-fine">번호는 2026-12-11 기준 공개 정보예요. 출국 전 외교부 해외안전여행(0404.go.kr)에서 다시 확인해 주세요. 버튼을 누르면 <b>전화가 걸릴 뿐</b>, 신고·접수가 끝난 것은 아니에요.</p>' +
      '<p class="bko-fine">보험사·동행자 번호는 2단계 ‘더 자세히 정하기’에 적어 두면 여기에 나와요.</p>' +
      '<a class="bko-linkwide" href="https://www.0404.go.kr" target="_blank" rel="noopener noreferrer">외교부 해외안전여행 열기</a>' +
      '<button type="button" class="bko-linkwide" data-bko="homemap">🏠 숙소로 돌아가기</button>';
    sheet("bkoHelp", true);
  }

  /* ------------------------------------------------------- 숙소로 돌아가기 */
  function renderHomeSheet() {
    var s = S();
    var r = rec({ create: true });
    if (!r) return;
    var c = computeTrip(s, r);
    var h = r.p.hotel;
    var q = h.addr || (h.name ? h.name + " " + c.arr.city : c.arr.nm);
    var taxi = companyLinks(c.arr.cc, c.arr.city).filter(function (x) { return x.link && /Grab|Uber/.test(x.n); })[0];
    var box = document.getElementById("bkoHomeIn");
    if (!box) return;
    var saved = r.savedAddr || "";
    box.innerHTML =
      '<div class="bko-sheet-head"><b>🏠 숙소로 돌아가기</b><button type="button" class="bko-x" data-bko="closeall">✕ 닫기</button></div>' +
      '<div class="bko-homecard">' +
        '<p class="bko-lbl">숙소</p>' +
        "<h2>" + esc(h.name || "숙소 이름이 아직 없어요") + "</h2>" +
        '<p class="bko-addr">' + esc(h.addr || "2단계 ‘더 자세히 정하기’에 숙소 주소를 적어 두면 여기에 보여요.") + "</p>" +
        (h.phone ? '<a class="bko-call" href="tel:' + esc(String(h.phone).replace(/[^0-9+]/g, "")) + '"><span>숙소에 전화</span><b>' + esc(h.phone) + "</b></a>" : "") +
        '<a class="bko-linkwide" href="' + esc("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q)) + '" target="_blank" rel="noopener noreferrer">🗺️ 지도에서 숙소 보기 (인터넷 필요)</a>' +
        (taxi ? '<a class="bko-linkwide" href="' + esc(taxi.link) + '" target="_blank" rel="noopener noreferrer">🚕 택시 앱으로 숙소까지 (' + esc(taxi.n) + ")</a>" : "") +
        '<p class="bko-fine">지도·택시 앱은 인터넷이 필요해요. 인터넷이 없으면 위 주소를 기사님께 보여 주세요.</p>' +
      "</div>" +
      '<div class="bko-homecard">' +
        '<p class="bko-lbl">지금 있는 곳을 직접 적어 주세요 <span class="bko-opt">위치 권한을 안 켜도 돼요</span></p>' +
        '<label class="bko-field"><input type="text" maxlength="80" id="bkoNowPlace" value="' + esc(saved) + '" placeholder="예: 공항 T2 3번 출구 / 시내 마트 앞"></label>' +
        '<button type="button" class="bko-linkwide" data-bko="nowmap">여기서 숙소까지 길 찾기</button>' +
        '<p class="bko-fine">휴대폰 위치는 자동으로 읽지 않아요. 위치 권한이 없으면 이렇게 직접 적어 주세요.</p>' +
      "</div>" +
      '<button type="button" class="bko-linkwide" data-bko="help">🆘 도움이 필요해요</button>';
    sheet("bkoHome", true);
  }

  /* --------------------------------------------------------------- 공항 고르기 */
  function renderAirSheet(which) {
    var r = rec({ create: true });
    var c = computeTrip(S(), r);
    var box = document.getElementById("bkoAirIn");
    if (!box) return;
    var list = Object.keys(AP).map(function (k) { return AP[k]; });
    var groups = {};
    list.forEach(function (a) {
      var g = a.kind === "origin" ? "한국 출발 공항" : country(a.cc).name;
      (groups[g] = groups[g] || []).push(a);
    });
    var order = ["한국 출발 공항"]. concat(Object.keys(groups).filter(function (g) { return g !== "한국 출발 공항"; }));
    box.innerHTML =
      '<div class="bko-sheet-head"><b>' + (which === "dep" ? "🛫 출발 공항" : "🛬 도착 공항") + "</b>" +
      '<button type="button" class="bko-x" data-bko="closeall">✕ 닫기</button></div>' +
      '<label class="bko-field"><input type="search" id="bkoAirQ" placeholder="공항·도시 이름으로 찾기 (예: 다낭, DAD)" autocomplete="off"></label>' +
      '<div class="bko-airlist" id="bkoAirList">' + order.map(function (g) {
        if (!groups[g]) return "";
        return '<p class="bko-lbl">' + esc(g) + "</p>" + groups[g].map(function (a) {
          var on = which === "dep" ? a.code === c.dep.code : a.code === c.arr.code;
          return '<button type="button" class="bko-airpick' + (on ? " is-on" : "") + '" data-bko="apset" data-w="' + which + '" data-c="' + a.code + '" data-q="' + esc((a.nm + a.city + a.code + country(a.cc).name).toLowerCase()) + '">' +
            "<b>" + esc(a.nm) + "</b><span>" + esc(a.city) + " · " + esc(a.code) + "</span>" +
            (a.kind === "origin" ? "<small>한국</small>" : "<small>" + esc(country(a.cc).name) + "</small>") + "</button>";
        }).join("");
      }).join("") + "</div>" +
      '<p class="bko-fine">비행시간은 인천 출발 직항 평균값이에요. 다른 공항에서 출발하면 조금 더 걸릴 수 있어요.</p>';
    sheet("bkoAir", true);
  }

  /* ----------------------------------------------------------- 공유용 화면 */
  function renderShare() {
    var r = rec();
    if (!r) return;
    var s = S();
    var c = computeTrip(s, r);
    var box = document.getElementById("bkoShareIn");
    if (!box) return;
    box.innerHTML =
      '<div class="bko-sheet-head"><b>공유용 화면 (예약번호 숨김)</b><button type="button" class="bko-x" data-bko="closeall">✕ 닫기</button></div>' +
      '<div class="bko-card"><b>' + esc(s.dest) + " · " + esc(totalLabel(s, r)) + "</b>" +
      "<p>" + esc(dateKo(c.start)) + " 출발 · " + esc(c.dep.nm) + " → " + esc(c.arr.nm) + "</p>" +
      (r.bookings || []).map(function (b) {
        return '<div class="bko-bit"><div class="bko-trow"><b>' + esc(b.title) + '</b><span class="bko-st st-' + statusKey(b.status) + '">' + esc(b.status) + "</span></div>" +
          '<div class="bko-tmeta">' + esc(b.date || "") + " · 금액 숨김 · 예약번호 숨김</div></div>";
      }).join("") +
      '<p class="bko-fine">이 화면에는 예약번호·금액·전화번호가 나오지 않아요. 일행에게 보여 줄 때 쓰세요.</p></div>';
    sheet("bkoShare", true);
  }

  /* ==========================================================================
     앱 화면에 붙이기 (국내여행이면 아무것도 하지 않는다)
     ========================================================================== */
  var SIG = "";
  function mkHost(id, parent, before) {
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      el.className = "bko-host";
      parent.insertBefore(el, before || null);
    }
    return el;
  }
  function hosts() {
    var out = {};
    /* v119 — 1단계(여행지) 맨 아래: 해외여행일 때만 🧭 가이드맨 검색 카드를 붙인다 */
    var page1 = $('.wz-page[data-wz="1"]');
    if (page1) out.step1 = mkHost("bkOvStep1", page1, null);
    var page2 = $('.wz-page[data-wz="2"]');
    if (page2) {
      var card = page2.querySelector(".wz-card");
      if (card) out.step2 = mkHost("bkOvStep2", card, card.querySelector(".wz-nav"));
    }
    var go = $("#goBody");
    if (go) {
      // 도우미 머리(← 돌아가기 · 여행안내 도우미) 바로 아래에 우리 내용을 넣는다.
      // 앱이 #goBody 를 다시 그리면 우리 자리도 함께 사라지므로, 그때마다 다시 붙인다.
      var gEl = document.getElementById("bkOvGo");
      if (!gEl) {
        gEl = document.createElement("div");
        gEl.id = "bkOvGo";
        gEl.className = "bko-host";
      }
      var top = go.querySelector(".go-top");
      if (gEl.parentNode !== go || (top && top.nextSibling !== gEl)) {
        go.insertBefore(gEl, top ? top.nextSibling : go.firstChild);
      }
      out.go = gEl;
    }
    var book = $("#bookBody");
    if (book) {
      // 예약 화면도 앱이 통째로 다시 그리므로, 여행 요약(제목·날짜) 바로 아래에 다시 붙인다.
      var bEl = document.getElementById("bkOvBook");
      if (!bEl) {
        bEl = document.createElement("div");
        bEl.id = "bkOvBook";
        bEl.className = "bko-host";
      }
      var sm = book.querySelector(".summary");
      if (bEl.parentNode !== book || (sm ? sm.nextSibling !== bEl : book.firstChild !== bEl)) {
        book.insertBefore(bEl, sm ? sm.nextSibling : book.firstChild);
      }
      out.book = bEl;
    }
    var pack = $("#packBody");
    if (pack && pack.parentNode) out.pack = mkHost("bkOvPack", pack.parentNode, pack.nextSibling);
    return out;
  }
  function refresh(force) {
    ensureOverlays();
    ensureTabs();
    var s = S();
    var over = !!(s && s.region === "overseas" && s.dest);
    var H = hosts();
    var r = over ? rec({ create: true }) : null;
    var sig = over
      ? [s.region, s.area || "", s.dest, s.nights, s.date, s.style, s.pax, s.fromRoom ? 1 : 0,
         r && r.p.type, r && r.p.dep, r && r.p.arr, r && r.p.adults, r && r.p.infants,
         r && r.p.children, r && r.p.outTime, r && r.p.retTime, r && r.p.arriveBuffer,
         r && r.p.transferMin, r && r.p.elderly, r && r.p.walk, r && r.p.delayMin,
         r && (r.transfers || []).length, r && (r.expenses || []).length,
         r && (r.bookings || []).length, r && r.share ? 1 : 0].join("|")
      : (s ? s.region + "|" + (s.area || "") : "off");
    var need = force || sig !== SIG;
    SIG = sig;

    if (H.step1) {
      /* v129 — 1단계(여행지) 위 카드를 뺐다. 하단 탭(🧭 가이드맨·🐼 중국투어)에서 연다. */
      H.step1.hidden = true;
      if (H.step1.innerHTML) H.step1.innerHTML = "";
    }
    if (H.step2) {
      H.step2.hidden = !(s && s.region === "overseas");
      if (!H.step2.hidden && (need || !H.step2.firstChild)) { H.step2.innerHTML = seg2(); }
      if (!H.step2.hidden) H.step2.hidden = false;
    }
    if (H.go) {
      var goOn = over && s.generated;
      H.go.hidden = !goOn;
      if (goOn && (need || !H.go.firstChild)) {
        H.go.innerHTML = goHTML(s, r);
        fillWeather(s, r);
      }
      // 앱이 #goBody 를 다시 그리면 기본 일차 목록이 되살아난다 — 늘 다시 감춘다
      if (goOn) syncAppDays(s);
      if (!goOn) H.go.innerHTML = "";
    }
    if (H.book) {
      var bookOn = over && s.generated;
      H.book.hidden = !bookOn;
      if (bookOn && (need || !H.book.firstChild)) {
        H.book.innerHTML = bookHTML(s, r);
        bindOpen(H.book);
      }
      if (!bookOn) H.book.innerHTML = "";
    }
    if (H.pack) {
      H.pack.hidden = !over;
      if (over && (need || !H.pack.firstChild)) H.pack.innerHTML = packOverseasHTML(r);
      if (!over) H.pack.innerHTML = "";
    }
    if (over && r) fetchFx(false);
  }
  function syncAppDays(s) {
    var go = $("#goBody");
    if (!go) return;
    var hide = !s.fromRoom;
    var days = go.querySelector(".days");
    var bar = go.querySelector(".go-daybar");
    // hidden 속성은 .days 의 display 규칙에 밀리므로 style 로 확실히 감춘다.
    if (days) days.style.display = hide ? "none" : "";
    if (bar) bar.style.display = hide ? "none" : "";
    if (hide) {
      $$(".go-daybar", go).forEach(function (x) { x.style.display = "none"; });
    }
    var ph = go.querySelector('#phrasesCard');
    if (ph) ph.style.display = "none";
    $$('[data-act="phrases"]', go).forEach(function (b) { if (b.closest) { var t = b.closest(".tool"); if (t) t.hidden = true; } });
  }
  function pickupSummary(r) {
    var t = pickupFor(r, "in");
    var n = (r.transfers || []).length;
    return (t ? "도착 픽업 " + (t.status || "미예약") : "도착 픽업 미예약") + " · 기록 " + n + "건";
  }
  function bookHTML(s, r) {
    return '<div class="bko-bookwrap">' +
      '<div class="bko-top"><div><b>🌏 해외여행 준비</b>' + savedLine(r) + '</div><span class="bko-only">이 여행에만</span></div>' +
      dealHTML(s, r) +
      gmCardHTML(s) +
      cnCardHTML(s) +
      '<details class="bko-fold">' + "<summary>🚕 공항 픽업 · 차량 예약 <small>" + esc(pickupSummary(r)) + "</small></summary>" + transfersHTML(r) + "</details>" +
      '<details class="bko-fold">' + "<summary>🎫 예약 관리 <small>상태 · 취소 기한 · 공유용 화면</small></summary>" + bookingsHTML(r) + "</details>" +
      '<details class="bko-fold">' + "<summary>💰 경비 · 환율 · 정산 <small>" + (expenseTotals(r).all ? won(expenseTotals(r).all) : "기록 없음") + "</small></summary>" + moneyHTML(r) + "</details>" +
      '<p class="bko-fine">항공권·숙소·투어는 예약 사이트에서 직접 결제해요. 이 앱은 예약 상태를 적어 두고 잊지 않게 도와드려요.</p>' +
      "</div>";
  }
  var OPEN = {};
  function bindOpen(root) {
    $$("details.bko-fold", root).forEach(function (d, idx) {
      var k = "f" + idx; // 내용이 바뀌어도 같은 자리의 접이식은 열어 둔 상태를 지킨다
      if (OPEN[k] != null) d.open = OPEN[k];
      d.addEventListener("toggle", function () { OPEN[k] = d.open; });
    });
  }

  /* --------------------------------------------------------------- 값 저장 */
  function setPath(obj, path, val) {
    var ps = path.split(".");
    var o = obj;
    for (var i = 0; i < ps.length - 1; i++) {
      if (!o[ps[i]] || typeof o[ps[i]] !== "object") o[ps[i]] = {};
      o = o[ps[i]];
    }
    o[ps[ps.length - 1]] = val;
  }
  function fieldVal(el) {
    var kind = el.getAttribute("data-kind");
    if (kind === "bool") return !!el.checked;
    if (kind === "list") return String(el.value || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    if (el.type === "number") return el.value === "" ? "" : num(el.value);
    return el.value;
  }
  function storeField(path, val) {
    var r = rec({ create: true });
    if (!r) return null;
    setPath(r.p, String(path).replace(/^p\./, ""), val);
    if (path === "p.type") {
      if (val === "redeye" && r.p.retTime === "18:00") r.p.retTime = "23:30";
      if (val !== "redeye" && r.p.retTime === "23:30") r.p.retTime = "18:00";
    }
    r.p.updated = Date.now();
    r.savedAt = Date.now();
    saveSoon();
    paintSaved();
    return r;
  }

  /* ------------------------------------------------------------------ 클릭 */
  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-bko]") : null;
    if (!el) return;
    var a = el.getAttribute("data-bko");
    var r = rec({ create: true });
    var s = S();
    /* v119 — 🧭 가이드맨: 지점 고르기 · 검색어 지우기 (화면 전체를 다시 그리지 않는다) */
    if (a === "gm") {
      GM_SEL = el.getAttribute("data-c") || "";
      GM_FOR = (s && s.dest) || "";
      gmPaint(el.closest(".bko-gm"));
      return;
    }
    if (a === "gmclear") {
      var gmBox = el.closest(".bko-gm");
      var gmQ = gmBox && gmBox.querySelector(".bko-gm-q");
      if (gmQ) { gmQ.value = ""; try { gmQ.focus(); } catch (e1) {} }
      gmFilter(gmBox);
      return;
    }
    /* v124 — 🐼 중국 도시 고르기 · 검색어 지우기 */
    if (a === "cn") {
      CN_SEL = el.getAttribute("data-c") || "";
      CN_FOR = cnKey(s || {});
      cnPaint(el.closest(".bko-cn"));
      return;
    }
    if (a === "cnclear") {
      var cnBox = el.closest(".bko-cn");
      var cnQ = cnBox && cnBox.querySelector(".bko-cn-q");
      if (cnQ) { cnQ.value = ""; try { cnQ.focus(); } catch (e2) {} }
      cnFilter(cnBox);
      return;
    }
    /* v129 — 하단 탭: 🧭 가이드맨 · 🐼 중국투어 창 열기·닫기 */
    if (a === "gmtab") { openTool("gm"); return; }
    if (a === "cntab") { openTool("cn"); return; }
    if (a === "toolx") { sheet(el.getAttribute("data-s") || "bkoGmSheet", false); return; }
    if (a === "type") {
      storeField("p.type", el.getAttribute("data-v"));
      // 기내 1박이면 도착일이 하루 뒤로 밀린다 — 2단계의 도착일 칸도 같이 맞춘다
      if (window.BKTRIP && window.BKTRIP.syncDates) window.BKTRIP.syncDates();
      refresh(true);
      return;
    }
    if (a === "ap") { renderAirSheet(el.getAttribute("data-w")); return; }
    if (a === "apset") {
      var w = el.getAttribute("data-w"), code = el.getAttribute("data-c");
      var rr = rec({ create: true });
      if (w === "dep") {
        rr.p.dep = code;
        if (window.BKTRIP && window.BKTRIP.setAirport) window.BKTRIP.setAirport(code);
      } else {
        rr.p.arr = code;
      }
      rr.p.updated = Date.now(); rr.savedAt = Date.now(); saveNow();
      // 출발·도착이 같으면 반대쪽을 비워 둔다
      if (rr.p.dep === rr.p.arr) { if (w === "dep") rr.p.arr = defaultArrAirport(s.dest); else rr.p.dep = "ICN"; }
      saveNow();
      sheet("bkoAir", false);
      refresh(true);
      return;
    }
    if (a === "pax") {
      var k = el.getAttribute("data-k"), d = num(el.getAttribute("data-d"));
      var rr2 = rec({ create: true });
      var min = k === "adults" ? 1 : 0;
      rr2.p[k] = clamp(num(rr2.p[k]) + d, min, k === "infants" ? 6 : 20);
      rr2.p.members = [];
      rr2.p.updated = Date.now(); rr2.savedAt = Date.now(); saveNow();
      refresh(true);
      return;
    }
    if (a === "chip") {
      storeField(el.getAttribute("data-f"), el.getAttribute("data-v"));
      refresh(true);
      return;
    }
    if (a === "style") {
      storeField("p.style", el.getAttribute("data-v"));
      if (window.BKTRIP && window.BKTRIP.setStyle) window.BKTRIP.setStyle(el.getAttribute("data-v"));
      refresh(true);
      return;
    }
    if (a === "delay") {
      storeField("p.delayMin", num(el.getAttribute("data-m")));
      refresh(true);
      return;
    }
    if (a === "dayjump") {
      var n = el.getAttribute("data-d");
      $$(".bko-day").forEach(function (x) { x.hidden = true; });
      var sec = document.getElementById("bkoDay" + n);
      if (sec) sec.hidden = false;
      $$(".bko-daybtn").forEach(function (b) { b.classList.toggle("is-on", b === el); });
      return;
    }
    if (a === "guide") { if (r) { sheet("bkoGuide", true); renderGuide(); } return; }
    if (a === "map") { openMap(); return; }
    if (a === "mapx") { closeMapSheet(); return; }
    if (a === "addtoggle") {
      MAPS.addOpen = !MAPS.addOpen;
      MAPS.pick = null;
      renderMapShell();
      return;
    }
    if (a === "addtab") {
      var tabK = el.getAttribute("data-k");
      MAPS.addMode = tabK === "food" ? "food" : tabK === "stay" ? "stay" : "spot";
      MAPS.pick = null;
      renderMapShell();
      return;
    }
    if (a === "addpick") {
      var nm0 = el.getAttribute("data-n") || "";
      var k0 = el.getAttribute("data-k") || "spot";
      if (k0 === "stay") {
        openStaySheet(nm0, el.getAttribute("data-t") || "호텔", el.getAttribute("data-a") || "", [
          Number(el.getAttribute("data-la")) || null,
          Number(el.getAttribute("data-lo")) || null,
        ]);
      } else if (k0 === "food") {
        openFoodSheet(nm0);
      } else {
        openSpot(nm0, s && s.dest, true);
      }
      return;
    }
    if (a === "infox") {
      sheet("bkoInfo", false);
      return;
    }
    if (a === "stayinfo") {
      openStaySheet(el.getAttribute("data-n") || "", el.getAttribute("data-t") || "호텔", el.getAttribute("data-a") || "", [
        Number(el.getAttribute("data-la")) || null,
        Number(el.getAttribute("data-lo")) || null,
      ]);
      return;
    }
    if (a === "stayto") {
      var sdDay = num(el.getAttribute("data-d")) || 1;
      var sdNm = el.getAttribute("data-n") || "";
      var sdLa = el.getAttribute("data-la");
      var sdLo = el.getAttribute("data-lo");
      var okStay = false;
      try {
        okStay = window.BKTRIP && window.BKTRIP.setStay ? window.BKTRIP.setStay(sdDay, sdNm, sdLa === "" ? null : Number(sdLa), sdLo === "" ? null : Number(sdLo)) : false;
      } catch (e) {
        okStay = false;
      }
      sheet("bkoInfo", false);
      if (okStay) {
        toastOv("🏨 " + sdDay + "일차 숙소로 정했어요");
        drawStayPins();
        refreshAfterAdd();
      } else {
        toastOv("숙소를 정하지 못했어요");
      }
      return;
    }
    if (a === "addcancel") {
      MAPS.pick = null;
      renderMapShell();
      return;
    }
    if (a === "addto") {
      var adDay = num(el.getAttribute("data-d")) || 1;
      var adName = el.getAttribute("data-n") || "";
      var adKind = el.getAttribute("data-k") || "spot";
      var adOk = false;
      try {
        adOk = window.BKTRIP && window.BKTRIP.addStop ? window.BKTRIP.addStop(adDay, adName, adKind === "food" ? "food:l" : "spot", MAPS.preview && MAPS.preview.days) : false;
      } catch (e) {
        adOk = false;
      }
      sheet("bkoInfo", false);
      if (adOk) {
        refreshAfterAdd();
        toastOv("＋ " + adDay + "일차 일정에 담았어요");
      } else {
        toastOv("일정에 담지 못했어요. 잠시 뒤 다시 해 보세요");
      }
      return;
    }
    if (a === "addgo") {
      addTyped(el.getAttribute("data-k") === "food" ? "food" : "spot");
      return;
    }
    if (a === "mapday") {
      MAPS.day = num(el.getAttribute("data-d"));
      MAPS.fitted = false;
      MAPS.geoLeft = 14;
      $$("#bkoMapDays .bko-chip").forEach(function (b) { b.classList.toggle("is-on", b === el); });
      /* v111 — 동선 요약·장소 수·타임라인을 그 날 기준으로 한 번에 다시 그린다 */
      renderMapShell();
      if (MAPS.map) { drawMap(); drawStayPins(); }
      return;
    }
    if (a === "mappt") {
      var pi = num(el.getAttribute("data-i")) - 1;
      var mk = MAPS.marks[pi];
      var pt2 = MAPS.pts[pi];
      if (mk && MAPS.map && pt2 && pt2.ll) {
        try { MAPS.map.flyTo(pt2.ll, Math.max(15, MAPS.map.getZoom()), { duration: 0.6 }); } catch (e) {}
        setTimeout(function () { try { mk.openPopup(); } catch (e2) {} }, 450);
      }
      return;
    }
    if (a === "spot") {
      var keep = !!el.getAttribute("data-keep") || !!document.querySelector("#bkoMap.is-on");
      openSpot(el.getAttribute("data-n"), s && s.dest, keep);
      return;
    }
    if (a === "spotx") { sheet("bkoSpot", false); return; }
    if (a === "gclose") { sheet("bkoGuide", false); return; }
    if (a === "gtts") {
      if (!r) return;
      r.guide.tts = !r.guide.tts; r.savedAt = Date.now(); saveNow(); renderGuide();
      if (r.guide.tts) toastOv("읽어주기를 켰어요. 다음 단계부터 소리로 읽어 줘요.");
      else stopSpeak();
      return;
    }
    if (a === "gnext") {
      if (!r) return;
      var i = num(r.guide.step);
      r.guide.done[i] = true;
      if (i >= STEPS.length - 1) {
        r.savedAt = Date.now(); saveNow(); sheet("bkoGuide", false);
        toastOv("🎉 숙소 체크인까지 다 왔어요!");
        return;
      }
      r.guide.step = i + 1; r.savedAt = Date.now(); saveNow(); renderGuide();
      return;
    }
    if (a === "gprev") { if (r && num(r.guide.step) > 0) { r.guide.step = num(r.guide.step) - 1; saveNow(); renderGuide(); } return; }
    if (a === "gskip") {
      if (!r) return;
      r.guide.step = clamp(num(r.guide.step) + 1, 0, STEPS.length - 1);
      r.savedAt = Date.now(); saveNow(); renderGuide();
      return;
    }
    if (a === "gjump") { if (r) { r.guide.step = num(el.getAttribute("data-i")); saveNow(); renderGuide(); } return; }
    if (a === "speak") { speakCard(el.getAttribute("data-id")); return; }
    if (a === "big") { bigCard(el.getAttribute("data-id")); return; }
    if (a === "bigclose") { sheet("bkoBig", false); return; }
    if (a === "help") { renderHelp(); return; }
    if (a === "homemap") { renderHomeSheet(); return; }
    if (a === "itinjump") {
      var it = document.getElementById("bkoItin");
      if (it && it.scrollIntoView) {
        try { it.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { it.scrollIntoView(); }
      }
      return;
    }
    if (a === "nowmap") {
      var place = (document.getElementById("bkoNowPlace") || {}).value || "";
      if (r) { r.savedAddr = place; r.savedAt = Date.now(); saveNow(); }
      var h = r ? r.p.hotel : { addr: "", name: "" };
      var dest = h.addr || h.name;
      if (!place.trim()) { toastOv("지금 있는 곳을 먼저 적어 주세요"); return; }
      if (!dest) { toastOv("숙소 주소를 2단계에 먼저 적어 주세요"); return; }
      var url = "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(place) + "&destination=" + encodeURIComponent(dest) + "&travelmode=transit";
      try { window.open(url, "_blank", "noopener"); } catch (e2) {}
      return;
    }
    if (a === "closeall") { closeSheets(); return; }
    if (a === "share") {
      if (!r) return;
      r.share = !r.share; r.savedAt = Date.now(); saveNow();
      refresh(true);
      if (r.share) renderShare();
      return;
    }
    if (a === "tform") {
      var seg = el.getAttribute("data-seg");
      var box = document.getElementById("bkoTForm-" + seg);
      if (box) { box.innerHTML = transferForm(seg); box.hidden = false; el.hidden = true; }
      return;
    }
    if (a === "tcancel") {
      var seg2 = el.getAttribute("data-seg");
      var box2 = document.getElementById("bkoTForm-" + seg2);
      if (box2) { box2.hidden = true; box2.innerHTML = ""; }
      var add = $('[data-bko="tform"][data-seg="' + seg2 + '"]');
      if (add) add.hidden = false;
      return;
    }
    if (a === "tsave") {
      var seg3 = el.getAttribute("data-seg");
      var form = el.closest(".bko-form");
      if (!r || !form) return;
      var obj = collect(form, "tf");
      obj.id = el.getAttribute("data-id");
      obj.seg = seg3;
      obj.at = Date.now();
      r.transfers.push(obj);
      r.savedAt = Date.now(); saveNow(); refresh(true);
      toastOv("저장했어요. 예약이 끝나면 상태를 바꿔 주세요.");
      return;
    }
    if (a === "tstatus") {
      var id = el.getAttribute("data-id");
      (r.transfers || []).forEach(function (t) { if (t.id === id) t.status = el.getAttribute("data-v"); });
      r.savedAt = Date.now(); saveNow(); refresh(true);
      return;
    }
    if (a === "tdel") {
      var id2 = el.getAttribute("data-id");
      r.transfers = (r.transfers || []).filter(function (t) { return t.id !== id2; });
      r.savedAt = Date.now(); saveNow(); refresh(true);
      return;
    }
    if (a === "bform") {
      var bf = document.getElementById("bkoBForm");
      if (bf) { bf.innerHTML = bookingForm(); bf.hidden = false; el.hidden = true; }
      return;
    }
    if (a === "bcancel") {
      var bf2 = document.getElementById("bkoBForm");
      if (bf2) { bf2.hidden = true; bf2.innerHTML = ""; }
      var addb = $('[data-bko="bform"]');
      if (addb) addb.hidden = false;
      return;
    }
    if (a === "bsave") {
      var f2 = el.closest(".bko-form");
      if (!r || !f2) return;
      var ob = collect(f2, "bf");
      ob.id = el.getAttribute("data-id");
      r.bookings.push(ob);
      r.savedAt = Date.now(); saveNow(); refresh(true);
      return;
    }
    if (a === "bstatus") {
      var bid = el.getAttribute("data-id");
      (r.bookings || []).forEach(function (b) {
        if (b.id !== bid) return;
        var i2 = B_STATUS.indexOf(b.status || B_STATUS[0]);
        b.status = B_STATUS[(i2 + 1) % B_STATUS.length];
      });
      r.savedAt = Date.now(); saveNow(); refresh(true);
      return;
    }
    if (a === "bdel") {
      var bid2 = el.getAttribute("data-id");
      r.bookings = (r.bookings || []).filter(function (b) { return b.id !== bid2; });
      r.savedAt = Date.now(); saveNow(); refresh(true);
      return;
    }
    if (a === "xform") {
      var xf = document.getElementById("bkoXForm");
      if (xf && r) { xf.innerHTML = expenseForm(r); xf.hidden = false; el.hidden = true; }
      return;
    }
    if (a === "xcancel") {
      var xf2 = document.getElementById("bkoXForm");
      if (xf2) { xf2.hidden = true; xf2.innerHTML = ""; }
      var addx = $('[data-bko="xform"]');
      if (addx) addx.hidden = false;
      return;
    }
    if (a === "xsave") {
      var f3 = el.closest(".bko-form");
      if (!r || !f3) return;
      var ox = collect(f3, "xf");
      ox.id = el.getAttribute("data-id");
      ox.at = Date.now();
      r.expenses.push(ox);
      r.savedAt = Date.now(); saveNow(); refresh(true);
      return;
    }
    if (a === "xcalc") {
      var box3 = el.closest(".bko-form");
      if (!box3) return;
      var per = num((box3.querySelector('[data-xc="per"]') || {}).value);
      var rooms = num((box3.querySelector('[data-xc="rooms"]') || {}).value, 1);
      var nights = num((box3.querySelector('[data-xc="nights"]') || {}).value, 1);
      var amtIn = box3.querySelector("#bkoXAmt");
      if (!per || !amtIn) { toastOv("1박 가격을 먼저 적어 주세요"); return; }
      amtIn.value = String(Math.round(per * Math.max(1, rooms) * Math.max(1, nights)));
      toastOv("1박 " + per + " × " + rooms + "실 × " + nights + "일 = " + amtIn.value);
      return;
    }
    if (a === "xdel") {
      var xid = el.getAttribute("data-id");
      r.expenses = (r.expenses || []).filter(function (x) { return x.id !== xid; });
      r.savedAt = Date.now(); saveNow(); refresh(true);
      return;
    }
    if (a === "climate") {
      var day = el.closest("[data-bko-wxday]");
      var ymd = day ? day.getAttribute("data-bko-wxday") : "";
      if (!r || !ymd) return;
      var c = computeTrip(s, r);
      var month = Number(ymd.split("-")[1]);
      el.disabled = true;
      el.textContent = "불러오는 중…";
      fetchClimate(c.arr, month, function (cl) {
        if (!cl) { el.textContent = "평균 자료를 못 받았어요"; el.disabled = false; return; }
        day.classList.remove("far");
        day.innerHTML = "🌡 <b>최근 " + cl.avg.years + "년 " + month + "월 평균 참고 — 예보 아님</b> · 낮 " +
          Math.round(cl.avg.hi) + "° / 밤 " + Math.round(cl.avg.lo) + "°" +
          (cl.avg.days ? " · 비 온 날 " + Math.round((cl.avg.rainyDays / cl.avg.days) * 100) + "%" : "") +
          ' <small>· 실측 자료(Open-Meteo Archive) ' + stampOf(cl.at) + " 조회</small>";
      });
      return;
    }
  });

  function collect(form, pref) {
    var o = {};
    $$("[data-" + pref + "]", form).forEach(function (el) {
      var k = el.getAttribute("data-" + pref);
      if (el.type === "checkbox") o[k] = !!el.checked;
      else if (el.type === "number") o[k] = el.value === "" ? "" : num(el.value);
      else o[k] = el.value;
    });
    return o;
  }

  /* 폰 뒤로가기·ESC 로도 창을 닫는다 (앱 화면이 뒤로 가지 않게) */
  window.addEventListener("popstate", function () {
    if ($$(".bko-sheet.is-on").length) closeSheets();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && $$(".bko-sheet.is-on").length) closeSheets();
  });

  /* 자세히 보기(details)를 열어 둔 상태를 기억한다 — 다시 그려도 접히지 않게 */
  document.addEventListener("toggle", function (e) {
    var d = e.target;
    if (d && d.classList && d.classList.contains("bko-gm-fold")) { GM_OPEN = !!d.open; }
    if (d && d.classList && d.classList.contains("bko-cn-fold")) { CN_OPEN = !!d.open; }
    if (!d || !d.classList || !d.classList.contains("bko-more")) return;
    var r = rec({ create: true });
    if (!r) return;
    r.p.moreOpen = !!d.open;
    saveSoon();
  }, true);

  /* -------------------------------------------------------------- 입력·변경 */
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    /* v119 — 🧭 가이드맨 지역 검색어로 16개 지점 칩을 거른다 */
    if (el.classList && el.classList.contains("bko-gm-q")) {
      gmFilter(el.closest(".bko-gm"));
      return;
    }
    /* v124 — 🐼 중국 도시 검색어로 12칩을 거른다 */
    if (el.classList && el.classList.contains("bko-cn-q")) {
      cnFilter(el.closest(".bko-cn"));
      return;
    }
    var path = el.getAttribute("data-bkof");
    if (!path) return;
    var r = storeField(path, fieldVal(el));
    if (path === "p.members" && r) r.p.members = fieldVal(el);
  });
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    if (el.getAttribute("data-bkof")) {
      storeField(el.getAttribute("data-bkof"), fieldVal(el));
      // 입력칸에서 다른 칸으로 넘어갈 때 화면을 통째로 다시 그리면 포커스가 사라지므로,
      // 계산값·저장 시각만 새로 맞춘다. (칩·인원·공항처럼 누르는 것은 위 click 쪽에서 다시 그린다)
      updateCalc();
      return;
    }
    if (el.id === "bkoAirQ") {
      var q = String(el.value || "").toLowerCase().trim();
      $$("#bkoAirList .bko-airpick").forEach(function (b) {
        var hay = b.getAttribute("data-q") || "";
        b.hidden = !!q && hay.indexOf(q) < 0;
      });
    }
  });

  /* ------------------------------------------------------------ 시작·연결 */
  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    try {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    } catch (e) {}
  }

  window.BKOV = {
    refresh: refresh,
    /* v95 — 일정 줄의 [ℹ️ 장소·할인] · 일정 카드의 [🗺️ 일정 지도·사진] 단추 (app.js가 부름) */
    spotBtn: spotBtn,
    mapBtn: mapBtn,
    openSpot: openSpot,
    openMap: openMap,
    /* v98 — 4단계 'N박 M일 동선 미리보기' (코스 일정을 지도에 미리 그린다) */
    openCourseMap: openCourseMap,
    closeCourseMap: closeMapSheet,
    openRoomMap: openRoomMap,
    openMealMap: openMealMap,
    openStayMap: openStayMap,
    /* v111 — 지도 프로그램 미리 받기 (앱이 한가할 때 molit 호출) */
    preloadMap: preloadMap,
    isSpotRow: isSpotRow,
    /* v100 — 여행지 영문명·나라코드 (app.js가 지도 검색어를 만들 때 쓴다) */
    cityMeta: cityMeta,
    extraDays: function () {
      try {
        var s = S();
        if (!s || s.region !== "overseas") return 0;
        var r = rec();
        return r && r.p.type === "redeye" ? 1 : 0;
      } catch (e) { return 0; }
    },
    close: closeSheets,
    /* v145 — 여행짜기 1단계에서 🌴 동남아 / 🇨🇳 중국을 누르면 그 권역 도우미 창을 연다 (app.js가 부름) */
    openAreaTool: openAreaTool,
    savedAt: function () { var r = rec(); return r ? r.savedAt : 0; },
    /* 3단계 '📅 확정된 여행 일정'(app.js)도 이 화면과 같은 비행·시차 반영 일정을 쓴다.
       app.js 일정 모양({time, h, d, at})으로 바꿔 돌려준다. */
    days: function () {
      try {
        var s = S();
        if (!s || s.region !== "overseas" || !s.dest) return null;
        var r = rec();
        var built = buildDays(s, r || { p: planOf(s, null), transfers: [], expenses: [], bookings: [], guide: { step: 0, done: {}, tts: false } });
        return (built.days || []).map(function (dd) {
          return {
            t: (dd.no || 1) + "일차",
            title: "",
            ymd: dd.ymd || "",
            note: dd.note || "",
            items: (dd.items || []).map(function (x) {
              return { time: x.t || "", h: x.title || "", d: x.note || "", at: x.at || "", c: x.c || "" };
            }),
          };
        });
      } catch (e) { return null; }
    },
  };

  function boot() {
    ensureOverlays();
    ensureTabs();
    refresh(true);
    fetchFx(false);
    registerSW();
    /* v111 — 지도를 곷 열기 전에 미리 받아 둔다 (모바일 데이터 절약 모드에서는 안 받음) */
    try {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(function () { preloadMap(); }, { timeout: 6000 });
      } else {
        setTimeout(preloadMap, 3000);
      }
    } catch (e) {}
    try {
      if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = function () {};
      }
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
