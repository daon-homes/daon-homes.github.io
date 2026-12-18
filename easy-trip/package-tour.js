/* ==========================================================================
   BK TRAVEL · v160 — 🧳 패키지여행 세부 옵션 · 딱 맞는 추천
   --------------------------------------------------------------------------
   · 1단계: 세부 옵션을 고른다 (권역 · 기간 · 동행 · 스타일 · 필수 조건 · 예산).
     - 필수 조건(노쇼핑·노옵션·노팁·직항·4~5성·자유시간)은 여러 개 토글.
   · [🎯 설정 완료 · 딱 맞는 패키지 보기]를 누르면 2단계 결과 화면으로.
   · 2단계: 고른 조건을 모두 만족(AND)하는 패키지만 보여 준다.
     - 억지로 4개를 채우지 않는다. 0곳이면 "딱 맞는 패키지가 없어요" 안내 +
       가장 가까운 완화 조건(하나 빼고 보기) 단추를 보여 준다.
     - 위쪽에 적용된 조건 요약 + [⚙️ 조건 다시 고르기] 단추.
   · 예약 검색 주소(하나투어 all-search · 마이리얼트립 search)에는 고른 필수
     조건 키워드(노쇼핑·노옵션·노팁 …)를 자동으로 붙인다.
   · 가격은 "약 OO만 원대~ · 출발일별 상이" 참고 가격대로만 적는다.
   · Supabase 방(bk_rooms)·여행짜기 6단계·모임방·공식 관광지도는 건드리지 않는다.
   ========================================================================== */
(function () {
  "use strict";

  var AREA_NM = { all: "전체", domestic: "국내", japan: "일본", sea: "동남아", china: "중국", europe: "유럽" };
  var AREA_EM = { all: "🌏", domestic: "🇰🇷", japan: "🇯🇵", sea: "🌴", china: "🇨🇳", europe: "🇪🇺" };
  var DAYS_NM = { any: "상관없음", d12: "1~2박", d34: "3~4일", d45: "4~5일", d6: "6일 이상" };
  var WHO_NM = { any: "상관없음", family: "가족·아이", couple: "부부·커플", friends: "친구·모임", parents: "부모님 효도" };
  var STYLE_NM = {
    value: "가성비 알뜰", resort: "휴양·리조트", tour: "관광·맛집 꽉 채워", free: "자유일정 포함",
    golf: "골프", dive: "스쿠버다이빙·해양", onsen: "온천·힐링",
  };
  var STYLE_EM = { value: "💰", resort: "🏖️", tour: "🏯", free: "🕒", golf: "⛳", dive: "🤿", onsen: "♨️" };
  /* 여행사 검색어에 붙는 스타일 키워드 (가성비는 붙이지 않는다) */
  var STYLE_KW = { value: "", resort: "리조트", tour: "관광", free: "자유일정", golf: "골프", dive: "스쿠버다이빙", onsen: "온천" };

  /* v170 — 🛫 출발 공항 (국제선이 다니는 공항만 — 여수·광주 등 국내선 전용 공항은 뺐다) */
  var DEPART_NM = { ICN: "인천", GMP: "김포", PUS: "김해", MWX: "무안", CJJ: "청주", TAE: "대구", CJU: "제주" };
  var DEPART_OPTS = [
    { v: "any", nm: "상관없음" },
    { v: "ICN", nm: "인천" },
    { v: "GMP", nm: "김포" },
    { v: "PUS", nm: "김해(부산)" },
    { v: "MWX", nm: "무안" },
    { v: "CJJ", nm: "청주" },
    { v: "TAE", nm: "대구" },
    { v: "CJU", nm: "제주" },
  ];
  var BUDGET_NM = { 0: "상관없음", 30: "30만 원 이하", 50: "50만 원 이하", 100: "100만 원 이하", 150: "150만 원 이하" };

  /* ------------------------------------------------------------ 필수 조건 정의 */
  var MUSTS = [
    { key: "noShopping", em: "🛍️", nm: "노쇼핑", sub: "쇼핑센터 방문 없음", kw: "노쇼핑" },
    { key: "noOption", em: "🎟️", nm: "노옵션", sub: "추가 유료 옵션 강요 없음", kw: "노옵션" },
    { key: "noTip", em: "💵", nm: "노팁", sub: "가이드·기사 팁 포함", kw: "노팁" },
    { key: "directFlight", em: "✈️", nm: "직항", sub: "경유 없는 직항편", kw: "직항" },
    { key: "hotel45", em: "🏨", nm: "4~5성 호텔", sub: "4성 이상 호텔", kw: "4성호텔" },
    { key: "freeTime", em: "🕒", nm: "자유시간 포함", sub: "자유 일정 하루 이상", kw: "자유시간" },
  ];
  var MUST_MAP = {};
  MUSTS.forEach(function (m) { MUST_MAP[m.key] = m; });

  /* ------------------------------------------------------------ 1단계 고르기 묶음 */
  var GROUPS = [
    {
      key: "area", label: "어디로 갈까요?", em: "🌏",
      opts: [
        { v: "all", nm: "전체" },
        { v: "domestic", nm: "🇰🇷 국내" },
        { v: "japan", nm: "🇯🇵 일본" },
        { v: "sea", nm: "🌴 동남아" },
        { v: "china", nm: "🇨🇳 중국" },
        { v: "europe", nm: "🇪🇺 유럽" },
      ],
    },
    {
      key: "depart", label: "어디서 출발할까요?", em: "🛫",
      opts: DEPART_OPTS,
    },
    {
      key: "days", label: "며칠 동안 갈까요?", em: "📅",
      opts: [
        { v: "any", nm: "상관없음" },
        { v: "d12", nm: "1~2박" },
        { v: "d34", nm: "3~4일" },
        { v: "d45", nm: "4~5일" },
        { v: "d6", nm: "6일 이상" },
      ],
    },
    {
      key: "who", label: "누구와 가나요?", em: "👨‍👩‍👧",
      opts: [
        { v: "any", nm: "상관없음" },
        { v: "family", nm: "가족·아이" },
        { v: "couple", nm: "부부·커플" },
        { v: "friends", nm: "친구·모임" },
        { v: "parents", nm: "부모님 효도" },
      ],
    },
    {
      key: "style", label: "여행 스타일은?", em: "🎒",
      opts: [
        { v: "value", nm: "가성비 알뜰" },
        { v: "resort", nm: "휴양·리조트" },
        { v: "tour", nm: "관광·맛집 꽉 채워" },
        { v: "free", nm: "자유일정 포함" },
        { v: "golf", nm: "⛳ 골프" },
        { v: "dive", nm: "🤿 스쿠버다이빙·해양" },
        { v: "onsen", nm: "♨️ 온천·힐링" },
      ],
    },
  ];
  var MONTH_OPTS = [
    { v: 0, nm: "상관없음" },
    { v: 1, nm: "1월" }, { v: 2, nm: "2월" }, { v: 3, nm: "3월" }, { v: 4, nm: "4월" },
    { v: 5, nm: "5월" }, { v: 6, nm: "6월" }, { v: 7, nm: "7월" }, { v: 8, nm: "8월" },
    { v: 9, nm: "9월" }, { v: 10, nm: "10월" }, { v: 11, nm: "11월" }, { v: 12, nm: "12월" },
  ];
  var BUDGET_OPTS = [
    { v: 0, nm: "상관없음" },
    { v: 30, nm: "30만 원 이하" },
    { v: 50, nm: "50만 원 이하" },
    { v: 100, nm: "100만 원 이하" },
    { v: 150, nm: "150만 원 이하" },
  ];

  /* ------------------------------------------------------------ 패키지 자료
     daysGroup : "d12"(1~2박) · "d34"(3~4일) · "d45"(4~5일) · "d6"(6일 이상)
     from      : 1인 참고 시작 가격(만 원)
     noShopping / noOption / noTip / directFlight / hotel45 / freeTime : 필수 조건 */
  var PACKAGES = [
    /* ------------------------------- 🇰🇷 국내 ------------------------------- */
    {
      id: "jeju", area: "domestic", dest: "제주도", title: "제주도 2박 3일", from: 25,
      daysGroup: ["d12", "d34"],
      departs: ["ICN", "GMP", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["family", "couple", "friends"], styles: ["value", "resort", "free"],
      checks: ["✈️ 왕복 직항", "🏨 4성 호텔", "🚗 렌터카 포함", "🌊 오션뷰"],
      why: "직항으로 1시간이면 닿아요. 4성 호텔에서 쉬다가 렌터카로 섬 전체를 자유롭게 둘러봐요.",
      q: "제주도 패키지",
    },
    {
      id: "busan", area: "domestic", dest: "부산", title: "부산·경주 2박 3일", from: 20,
      daysGroup: ["d12", "d34"],
      departs: [],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: false, freeTime: true,
      who: ["family", "parents", "friends"], styles: ["value", "tour"],
      checks: ["🚄 KTX", "🏨 호텔+조식", "🚌 전용버스", "🍜 향토 맛집"],
      why: "KTX로 편하게, 해운대·불국사·황리단길 핵심만 알차게 담았어요.",
      q: "부산 경주 패키지",
    },
    {
      id: "gangneung", area: "domestic", dest: "강릉", title: "강릉·속초 2박 3일", from: 20,
      daysGroup: ["d12", "d34"],
      departs: [],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: true, freeTime: true,
      who: ["couple", "friends", "parents"], styles: ["resort", "value", "free"],
      checks: ["🌊 오션뷰 호텔", "☕ 안목 커피거리", "🏔️ 설악산", "🚗 차량 이동"],
      why: "오션뷰 4성 호텔에서 쉬다가 안목 커피거리와 설악산을 가볍게 다녀와요.",
      q: "강릉 속초 패키지",
    },
    {
      id: "yeosu", area: "domestic", dest: "여수", title: "여수·순천 1박 2일", from: 15,
      daysGroup: ["d12"],
      departs: [],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: false, freeTime: false,
      who: ["couple", "parents", "family"], styles: ["tour", "value"],
      checks: ["🚄 KTX", "🌙 여수 밤바다", "🏞️ 순천만", "🦀 게장 특식"],
      why: "1박 2일 짧고 알찬 코스 — 여수 밤바다와 순천만을 한 번에 봐요.",
      q: "여수 순천 패키지",
    },
    {
      id: "gyeongju", area: "domestic", dest: "경주", title: "경주·포항 2박 3일", from: 22,
      daysGroup: ["d12", "d34"],
      departs: [],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: true, freeTime: true,
      who: ["family", "parents", "couple"], styles: ["tour", "value"],
      checks: ["🏯 불국사·첨성대", "🌅 호미곶 일출", "🏨 4성 호텔", "🍲 한우 특식"],
      why: "천년고도 경주와 동해 호미곶을 4성 호텔에서 여유롭게 돌아요.",
      q: "경주 포항 패키지",
    },
    {
      id: "jeju-resort", area: "domestic", dest: "제주도", title: "제주 중문 리조트 3박 4일", from: 45,
      daysGroup: ["d34"],
      departs: ["ICN", "GMP", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "parents"], styles: ["resort", "free"],
      checks: ["✈️ 왕복 직항", "🏨 5성 리조트", "🏖️ 중문 해변", "🕒 1일 자유"],
      why: "5성 리조트에서 3박 — 아이와 물놀이하고 하루는 완전 자유롭게 쉬어요.",
      q: "제주도 리조트 패키지",
    },

    /* ------------------------------- 🇯🇵 일본 ------------------------------- */
    {
      id: "okinawa", area: "japan", dest: "오키나와", title: "오키나와 3박 4일", from: 65,
      daysGroup: ["d34"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["family", "couple", "parents"], styles: ["resort", "value", "free"],
      checks: ["🏊 리조트 수영장", "🏖️ 에메랄드 비치", "🚗 렌터카 포함", "🕒 1일 자유"],
      why: "수영장·바다가 있는 4성 리조트형 호텔 — 아이와 물놀이하기 딱 좋아요.",
      q: "오키나와 패키지",
    },
    {
      id: "fukuoka", area: "japan", dest: "후쿠오카", title: "후쿠오카 3박 4일", from: 55,
      daysGroup: ["d34"],
      departs: ["ICN", "PUS", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: false, freeTime: true,
      who: ["couple", "friends", "parents"], styles: ["value", "tour"],
      checks: ["✈️ 직항 1시간 20분", "🏨 시내 호텔", "🍜 라멘·야타이", "🕒 1일 자유"],
      why: "1시간 20분 직항에 시내 호텔 — 부담 없는 첫 일본 여행이에요.",
      q: "후쿠오카 패키지",
    },
    {
      id: "osaka", area: "japan", dest: "오사카", title: "오사카·교토·고베 3박 4일", from: 55,
      daysGroup: ["d34"],
      departs: ["ICN", "GMP", "PUS", "MWX", "CJJ", "TAE", "CJU"],
      noShopping: false, noOption: false, noTip: true, directFlight: true, hotel45: false, freeTime: true,
      who: ["family", "friends", "couple"], styles: ["tour", "value"],
      checks: ["🦌 교토·나라 관광", "🎡 유니버셜 옵션", "🏨 시내 연박", "🕒 1일 자유"],
      why: "오사카·교토·고베·나라 명소를 알차게 돌고 하루는 자유롭게 즐겨요.",
      q: "오사카 패키지",
    },
    {
      id: "sapporo", area: "japan", dest: "삿포로", title: "삿포로·오타루 3박 4일", from: 80,
      daysGroup: ["d34"],
      departs: ["ICN", "PUS", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "parents"], styles: ["resort", "tour", "free", "onsen"],
      checks: ["♨️ 온천호텔 1박", "🦀 대게 뷔페", "❄️ 오타루 운하", "🕒 1일 자유"],
      why: "온천 4성 호텔 1박에 대게 뷔페 — 겨울 설경까지 곁들인 힐링 여행이에요.",
      q: "삿포로 패키지",
    },
    {
      id: "tokyo", area: "japan", dest: "도쿄", title: "도쿄·후지 3박 4일", from: 85,
      daysGroup: ["d34"],
      departs: ["ICN", "GMP", "PUS", "MWX", "CJJ", "TAE", "CJU"],
      noShopping: false, noOption: false, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "friends"], styles: ["tour", "value"],
      checks: ["🗼 도쿄 타워·시부야", "🗻 후지산 5합목", "🏨 4성 호텔", "🕒 1일 자유"],
      why: "도쿄 시내 관광과 후지산을 하루씩 — 쇼핑 시간도 넉넉히 들어 있어요.",
      q: "도쿄 패키지",
    },
    {
      id: "hokkaido5", area: "japan", dest: "삿포로", title: "홋카이도 4박 5일", from: 110,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "parents"], styles: ["resort", "tour", "free", "onsen"],
      checks: ["✈️ 직항", "♨️ 온천 리조트 2박", "🦀 홋카이도 미식", "🕒 1일 자유"],
      why: "삿포로·오타루·비에이를 4박 5일로 여유롭게 — 온천 리조트 2박이 들어 있어요.",
      q: "홋카이도 패키지",
    },
    {
      id: "okinawa5", area: "japan", dest: "오키나와", title: "오키나와 리조트 4박 5일", from: 85,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "parents"], styles: ["resort", "free"],
      checks: ["🏨 5성 리조트 4박", "🏊 수영장·프라이빗 비치", "🚗 렌터카 포함", "🕒 2일 자유"],
      why: "5성 리조트에서 4박 — 하루는 츄라우미, 이틀은 완전 자유롭게 쉬어요.",
      q: "오키나와 리조트 패키지",
    },

    /* ------------------------------- 🌴 동남아 ------------------------------- */
    {
      id: "danang", area: "sea", dest: "다낭", title: "다낭·호이안 3박 5일", from: 45,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["family", "couple", "friends", "parents"], styles: ["value", "tour", "free"],
      checks: ["🏨 5성 호텔", "🏊 미케 비치", "🏮 호이안 야시장", "💆 마사지 포함"],
      why: "5성 호텔에서 미케비치·호이안 핵심만 — 가격 대비 알찬 대표 휴양지예요.",
      q: "다낭 패키지",
    },
    {
      id: "nhatrang", area: "sea", dest: "나트랑", title: "나트랑 3박 5일", from: 50,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "parents"], styles: ["resort", "value", "free"],
      checks: ["🏖️ 리조트형 4성 호텔", "🌊 푸른 바다", "🕒 1일 자유", "💆 허브 스파"],
      why: "리조트형 호텔에서 푸른 바다를 보고 하루는 완전 자유롭게 쉬어요.",
      q: "나트랑 패키지",
    },
    {
      id: "phuquoc", area: "sea", dest: "푸꾸옥", title: "푸꾸옥 3박 5일", from: 60,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family"], styles: ["resort", "free"],
      checks: ["🦒 빈펄 사파리", "🏊 에메랄드 바다", "🏨 5성 리조트", "🕒 1일 자유"],
      why: "쇼핑 없는 편안한 일정 — 빈펄 사파리와 에메랄드 바다를 즐겨요.",
      q: "푸꾸옥 패키지",
    },
    {
      id: "bangkok", area: "sea", dest: "방콕", title: "방콕·파타야 3박 5일", from: 40,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX", "TAE"],
      noShopping: false, noOption: false, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple", "family"], styles: ["value", "tour"],
      checks: ["🏯 왕궁·파타야", "🌃 야시장 투어", "🏨 4성 호텔", "💆 전통 마사지"],
      why: "왕궁·수상시장·파타야 해변까지 — 친구끼리 신나게 놀기 좋아요.",
      q: "방콕 파타야 패키지",
    },
    {
      id: "cebu", area: "sea", dest: "세부", title: "세부 3박 5일", from: 50,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "family", "couple"], styles: ["resort", "value", "free"],
      checks: ["🏝️ 리조트 2박", "🤿 호핑투어", "🏨 4성 호텔", "🕒 1일 자유"],
      why: "리조트에서 쉬고 호핑투어로 바다를 즐기는 가성비 휴양 패키지예요.",
      q: "세부 패키지",
    },
    {
      id: "boracay", area: "sea", dest: "보라카이", title: "보라카이 3박 5일", from: 65,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "friends"], styles: ["resort", "free"],
      checks: ["🏖️ 화이트비치", "🌅 선셋 세일링", "🏨 4성 리조트", "🕒 1일 자유"],
      why: "화이트비치 바로 앞 리조트 — 선셋 세일링과 자유시간까지 여유로워요.",
      q: "보라카이 패키지",
    },
    {
      id: "hanoi", area: "sea", dest: "하노이", title: "하노이·하롱베이 3박 5일", from: 45,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX"],
      noShopping: true, noOption: false, noTip: true, directFlight: true, hotel45: true, freeTime: false,
      who: ["couple", "parents", "friends"], styles: ["tour", "value"],
      checks: ["🚢 하롱베이 크루즈 1박", "🏮 하노이 구시가", "🏨 4성 호텔", "🍜 쌀국수·분짜"],
      why: "하롱베이 신비의 섬을 크루즈 1박으로 — 하노이 구시가지까지 알차게 돌아요.",
      q: "하노이 하롱베이 패키지",
    },
    {
      id: "bali", area: "sea", dest: "발리", title: "발리 4박 6일", from: 85,
      daysGroup: ["d6"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "parents"], styles: ["resort", "free"],
      checks: ["🏨 풀빌라 1박", "🛕 우붓·딴죵베노", "🌊 스미냑 해변", "🕒 2일 자유"],
      why: "풀빌라 1박에 우붓·스미냑을 곁들인 6일 — 신혼·가족 모두 좋아요.",
      q: "발리 패키지",
    },
    {
      id: "chiangmai", area: "sea", dest: "치앙마이", title: "치앙마이·방콕 4박 6일", from: 70,
      daysGroup: ["d6"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["parents", "couple", "family"], styles: ["tour", "value", "free"],
      checks: ["🛕 치앙마이 사원", "🐘 코끼리 보호소", "🏨 4성 호텔", "🕒 1일 자유"],
      why: "치앙마이의 고즈넉한 사원과 방콕 야시장을 6일로 여유롭게 둘러봐요.",
      q: "치앙마이 방콕 패키지",
    },

    /* ------------------------------- 🇨🇳 중국 ------------------------------- */
    {
      id: "shanghai", area: "china", dest: "상하이", title: "상하이 3박 4일", from: 50,
      daysGroup: ["d34"],
      departs: ["ICN", "GMP", "PUS", "CJJ", "TAE", "CJU"],
      noShopping: false, noOption: false, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "family", "parents"], styles: ["value", "tour"],
      checks: ["🏙️ 와우·동방명주", "🌉 황푸강 야경", "🏨 4성 호텔", "🕒 자유시간"],
      why: "와우시티·동방명주·황푸강 야경 — 짧게 다녀오는 중국 대표 도시예요.",
      q: "상하이 패키지",
    },
    {
      id: "qingdao", area: "china", dest: "칭다오", title: "칭다오 2박 3일", from: 30,
      daysGroup: ["d12", "d34"],
      departs: ["ICN", "PUS", "CJJ", "CJU"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: false, freeTime: true,
      who: ["friends", "couple", "parents"], styles: ["value", "tour"],
      checks: ["✈️ 직항 1시간 30분", "🍺 맥주박물관", "🏘️ 팔대관", "🕒 자유시간"],
      why: "1시간 30분 직항 — 맥주박물관과 팔대관, 해산물을 가볍게 즐겨요.",
      q: "칭다오 패키지",
    },
    {
      id: "zhangjiajie", area: "china", dest: "장가계", title: "장가계 3박 5일", from: 70,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: false,
      who: ["parents", "family"], styles: ["tour"],
      checks: ["⛰️ 천문산·원가계", "🏨 5성 호텔", "🚡 케이블카 포함", "🧑‍🏫 한국어 가이드"],
      why: "천문산·원가계 절경을 5성 호텔에서 여유롭게 — 쇼핑·옵션·팁 걱정 없어요.",
      q: "장가계 패키지",
    },
    {
      id: "beijing", area: "china", dest: "베이징", title: "베이징 3박 4일", from: 60,
      daysGroup: ["d34"],
      departs: ["ICN", "GMP", "PUS", "CJU"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["parents", "family"], styles: ["tour"],
      checks: ["🏯 자금성·만리장성", "🏨 4성 호텔", "🧑‍🏫 가이드 동행", "🕒 자유시간"],
      why: "자금성·만리장성·천안문 — 부모님 모시고 가기 좋은 알찬 일정이에요.",
      q: "베이징 패키지",
    },
    {
      id: "chengdu", area: "china", dest: "청두", title: "청두·구채구 4박 5일", from: 80,
      daysGroup: ["d45"],
      departs: ["ICN"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: false,
      who: ["parents", "family", "couple"], styles: ["tour"],
      checks: ["🐼 판다기지", "🏞️ 구채구 호수", "🏨 5성 호텔", "🌶️ 사천 요리"],
      why: "판다기지와 구채구 호수를 4박 5일로 — 5성 호텔에서 편안하게 둘러봐요.",
      q: "청두 구채구 패키지",
    },

    /* ------------------------------- 🇪🇺 유럽 ------------------------------- */
    {
      id: "east-europe", area: "europe", dest: "프라하", title: "동유럽 3국(프라하·비엔나·부다페스트) 6박 8일", from: 190,
      daysGroup: ["d6"],
      departs: ["ICN"],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: true, freeTime: true,
      who: ["couple", "parents", "friends"], styles: ["tour"],
      checks: ["🌃 2대 야경투어", "🏨 4성 호텔", "🚄 국제열차 이동", "🕒 자유시간"],
      why: "프라하·비엔나·부다페스트 3개국 — 노쇼핑으로 편하게, 야경이 아름다워요.",
      q: "동유럽 패키지",
    },
    {
      id: "west-europe", area: "europe", dest: "파리", title: "서유럽 3국(파리·스위스·런던) 7박 9일", from: 290,
      daysGroup: ["d6"],
      departs: ["ICN"],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: true, freeTime: true,
      who: ["couple", "parents"], styles: ["tour"],
      checks: ["🏔️ 융프라우", "🏨 4성 호텔", "🗼 파리·런던 명소", "🕒 자유시간"],
      why: "파리·스위스·런던 — 융프라우와 명소를 알차게 도는 대표 유럽 코스예요.",
      q: "서유럽 패키지",
    },
    {
      id: "italy", area: "europe", dest: "로마", title: "이탈리아(로마·피렌체·베네치아) 6박 8일", from: 220,
      daysGroup: ["d6"],
      departs: ["ICN"],
      noShopping: true, noOption: true, noTip: false, directFlight: false, hotel45: true, freeTime: true,
      who: ["couple", "family"], styles: ["tour"],
      checks: ["🏛️ 로마·베네치아", "🏨 4성 호텔", "🍝 현지 미식", "🕒 자유시간"],
      why: "로마·피렌체·베네치아 — 고대 유적과 미식을 따라가는 낭만 코스예요.",
      q: "이탈리아 패키지",
    },
    {
      id: "spain", area: "europe", dest: "바르셀로나", title: "스페인·포르투갈 8박 10일", from: 220,
      daysGroup: ["d6"],
      departs: ["ICN"],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: true, freeTime: true,
      who: ["couple", "friends", "parents"], styles: ["tour", "resort"],
      checks: ["🏖️ 지중해 리조트 2박", "🏨 4성 호텔", "🌞 여유 일정", "💃 플라멩코"],
      why: "지중해 해변 리조트에서 쉬다가 바르셀로나·리스본 명소를 둘러봐요.",
      q: "스페인 포르투갈 패키지",
    },
    {
      id: "turkey", area: "europe", dest: "이스탄불", title: "터키 7박 9일", from: 150,
      daysGroup: ["d6"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "parents", "family"], styles: ["tour", "value"],
      checks: ["🎈 카파도키아", "🏨 5성 호텔", "🕌 이스탄불", "🕒 자유시간"],
      why: "카파도키아·이스탄불·에베소 유적 — 5성 호텔에서 여유롭게 도는 가성비 유럽이에요.",
      q: "터키 패키지",
    },
    {
      id: "nordic", area: "europe", dest: "헬싱키", title: "북유럽 4국 8박 10일", from: 350,
      daysGroup: ["d6"],
      departs: ["ICN"],
      noShopping: true, noOption: true, noTip: true, directFlight: false, hotel45: true, freeTime: true,
      who: ["couple", "parents"], styles: ["tour"],
      checks: ["🌌 오로라·피오르", "🏨 4성 호텔", "🚢 크루즈 1박", "🕒 자유시간"],
      why: "오로라와 피오르, 북유럽 4개국을 크루즈 1박과 함께 둘러봐요.",
      q: "북유럽 패키지",
    },

    /* ================= v160 추가 · ⛳ 골프 ================= */
    {
      id: "jeju-golf", area: "domestic", dest: "제주도", title: "제주 골프 2박 3일", from: 55,
      daysGroup: ["d12", "d34"],
      departs: ["ICN", "GMP", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: false,
      who: ["friends", "couple", "parents"], styles: ["golf", "resort"],
      checks: ["⛳ 그린피 18홀×2회", "🏨 4성 리조트+조식", "✈️ 왕복 직항", "🚗 클럽하우스 셔틀"],
      why: "제주 명문 골프장에서 2번 라운드 — 4성 리조트에서 푹 쉬고 직항으로 편하게 다녀와요.",
      q: "제주 골프 패키지",
    },
    {
      id: "kyushu-golf", area: "japan", dest: "후쿠오카", title: "규슈 골프 3박 4일", from: 105,
      daysGroup: ["d34"],
      departs: ["ICN", "PUS", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple", "parents"], styles: ["golf", "onsen"],
      checks: ["⛳ 규슈 명문 코스 2회", "♨️ 온천 호텔 1박", "✈️ 직항 1시간 20분", "🚗 렌터카 포함"],
      why: "규슈의 명문 코스에서 2번 라운드하고 온천 호텔에서 피로를 풀어요.",
      q: "규슈 골프 패키지",
    },
    {
      id: "okinawa-golf", area: "japan", dest: "오키나와", title: "오키나와 골프 3박 4일", from: 120,
      daysGroup: ["d34"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple", "parents"], styles: ["golf", "resort"],
      checks: ["⛳ 해안 코스 18홀×2회", "🏨 4성 리조트", "✈️ 직항", "🚗 렌터카 포함"],
      why: "바다가 보이는 해안 코스에서 2번 라운드 — 직항에 렌터카까지 편해요.",
      q: "오키나와 골프 패키지",
    },
    {
      id: "hokkaido-golf", area: "japan", dest: "삿포로", title: "홋카이도 골프 4박 5일", from: 135,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple", "parents"], styles: ["golf", "onsen"],
      checks: ["⛳ 홋카이도 코스 2회", "♨️ 온천 리조트 2박", "✈️ 직항", "🚗 렌터카 포함"],
      why: "시원한 홋카이도에서 골프 2회와 온천 2박 — 여름 라운드로 딱 좋아요.",
      q: "홋카이도 골프 패키지",
    },
    {
      id: "danang-golf", area: "sea", dest: "다낭", title: "다낭 골프 3박 5일", from: 85,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple", "parents"], styles: ["golf", "resort"],
      checks: ["⛳ 다낭 명문 코스 3회", "🏨 5성 리조트", "✈️ 직항", "🚗 전용차량"],
      why: "다낭의 명문 골프장에서 3번 라운드 — 5성 리조트와 전용차량으로 편하게 다녀와요.",
      q: "다낭 골프 패키지",
    },
    {
      id: "pattaya-golf", area: "sea", dest: "방콕", title: "파타야 골프 3박 5일", from: 75,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple"], styles: ["golf", "resort"],
      checks: ["⛳ 파타야 코스 3회", "🏨 4성 호텔", "✈️ 직항", "🚗 전용차량"],
      why: "가성비 좋은 파타야 코스에서 3번 라운드 — 친구끼리 골프 여행으로 딱이에요.",
      q: "파타야 골프 패키지",
    },
    {
      id: "chiangmai-golf", area: "sea", dest: "치앙마이", title: "치앙마이 골프 4박 6일", from: 95,
      daysGroup: ["d6"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple", "parents"], styles: ["golf", "resort"],
      checks: ["⛳ 치앙마이 코스 3회", "🏨 4성 리조트", "✈️ 직항", "🕒 1일 자유"],
      why: "산과 호수가 어우러진 치앙마이 코스 3회 — 4박 6일 여유로운 골프 휴양이에요.",
      q: "치앙마이 골프 패키지",
    },

    /* ================= v160 추가 · 🤿 스쿠버다이빙·해양 ================= */
    {
      id: "cebu-dive", area: "sea", dest: "세부", title: "세부·보홀 스쿠버다이빙 3박 5일", from: 75,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple"], styles: ["dive", "resort"],
      checks: ["🤿 보홀 펀다이빙 2회", "🐠 발리카사그 섬", "🏨 4성 리조트", "✈️ 직항"],
      why: "세부에서 보홀로 — 발리카사그 섬의 고래상어와 산호를 만나요.",
      q: "세부 스쿠버다이빙 패키지",
    },
    {
      id: "cebu-hop", area: "sea", dest: "세부", title: "세부 호핑투어·스노클링 3박 5일", from: 55,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "family", "couple"], styles: ["dive", "resort", "value"],
      checks: ["🤿 오슬롭·스미론 스노클링", "🏝️ 호핑투어 2회", "🏨 4성 리조트", "🕒 1일 자유"],
      why: "오슬롭 고래상어와 스미론 폭포, 호핑투어까지 알차게 즐기는 바다 여행이에요.",
      q: "세부 호핑투어 패키지",
    },
    {
      id: "okinawa-kerama", area: "japan", dest: "오키나와", title: "오키나와 케라마 다이빙 3박 4일", from: 95,
      daysGroup: ["d34"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple"], styles: ["dive", "resort"],
      checks: ["🤿 케라마 제도 체험다이빙", "🐢 바다거북 스노클링", "🏨 4성 리조트", "✈️ 직항"],
      why: "‘케라마 블루’라 불리는 맑은 바다에서 다이빙과 스노클링을 즐겨요.",
      q: "오키나와 다이빙 패키지",
    },
    {
      id: "nhatrang-dive", area: "sea", dest: "나트랑", title: "나트랑 스쿠버다이빙 3박 5일", from: 70,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple"], styles: ["dive", "resort", "value"],
      checks: ["🤿 나트랑 펀다이빙 2회", "🐠 호핑투어", "🏨 4성 호텔", "✈️ 직항"],
      why: "나트랑 앞바다에서 펀다이빙 2회와 호핑투어 — 직항으로 가성비 좋게 즐겨요.",
      q: "나트랑 스쿠버다이빙 패키지",
    },
    {
      id: "phuquoc-dive", area: "sea", dest: "푸꾸옥", title: "푸꾸옥 스노클링·다이빙 3박 5일", from: 72,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "MWX"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "friends", "family"], styles: ["dive", "resort"],
      checks: ["🤿 안토이 제도 스노클링", "🐠 체험다이빙", "🏨 5성 리조트", "🕒 1일 자유"],
      why: "안토이 제도에서 스노클링과 체험다이빙 — 5성 리조트에서 푹 쉬어요.",
      q: "푸꾸옥 스노클링 패키지",
    },
    {
      id: "bali-dive", area: "sea", dest: "발리", title: "발리 스쿠버다이빙 4박 6일", from: 120,
      daysGroup: ["d6"],
      departs: ["ICN", "PUS"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["friends", "couple"], styles: ["dive", "resort"],
      checks: ["🤿 투람벤 펀다이빙 2회", "🐠 멘잔간 섬", "🏨 풀빌라 1박", "✈️ 직항"],
      why: "투람벤 난파선 포인트와 멘잔간 섬 — 발리 바다를 제대로 즐기는 다이빙 여행이에요.",
      q: "발리 스쿠버다이빙 패키지",
    },

    /* ================= v160 추가 · ♨️ 온천·힐링 ================= */
    {
      id: "yufuin", area: "japan", dest: "후쿠오카", title: "규슈 유후인·벳푸 온천 3박 4일", from: 75,
      daysGroup: ["d34"],
      departs: ["ICN", "PUS", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "parents", "family"], styles: ["onsen", "resort", "free"],
      checks: ["♨️ 유후인 료칸 1박", "♨️ 벳푸 온천", "✈️ 직항 1시간 20분", "🕒 1일 자유"],
      why: "유후인 료칸과 벳푸 온천을 번갈아 — 1시간 20분 직항으로 편하게 떠나요.",
      q: "유후인 온천 패키지",
    },
    {
      id: "arima", area: "japan", dest: "오사카", title: "오사카·아리마 온천 3박 4일", from: 75,
      daysGroup: ["d34"],
      departs: ["ICN", "GMP", "PUS", "MWX", "CJJ", "TAE", "CJU"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "parents", "family"], styles: ["onsen", "tour", "free"],
      checks: ["♨️ 아리마 온천 1박", "🏯 교토·고베 관광", "✈️ 직항", "🕒 1일 자유"],
      why: "일본 3대 온천 아리마에서 하룻밤 — 오사카·교토·고베 관광도 함께 즐겨요.",
      q: "아리마 온천 패키지",
    },
    {
      id: "hokkaido-onsen", area: "japan", dest: "삿포로", title: "홋카이도 온천 힐링 4박 5일", from: 120,
      daysGroup: ["d45"],
      departs: ["ICN", "PUS", "CJJ", "TAE"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "parents"], styles: ["onsen", "resort", "free"],
      checks: ["♨️ 조잔케이·노보리베쓰 온천 2박", "🦀 홋카이도 미식", "✈️ 직항", "🕒 1일 자유"],
      why: "조잔케이와 노보리베쓰 온천에서 2박 — 홋카이도 미식과 함께 힐링하는 5일이에요.",
      q: "홋카이도 온천 패키지",
    },
    {
      id: "qingdao-onsen", area: "china", dest: "칭다오", title: "칭다오 온천 힐링 2박 3일", from: 45,
      daysGroup: ["d12", "d34"],
      departs: ["ICN", "PUS", "CJJ", "CJU"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "parents", "friends"], styles: ["onsen", "resort"],
      checks: ["♨️ 해천온천 1박", "🏨 4성 호텔", "✈️ 직항 1시간 30분", "🕒 자유시간"],
      why: "바닷가 온천에서 몸을 녹이고 4성 호텔에서 푹 쉬는 2박 3일이에요.",
      q: "칭다오 온천 패키지",
    },
    {
      id: "shanghai-onsen", area: "china", dest: "상하이", title: "상하이·수저우 온천 3박 4일", from: 65,
      daysGroup: ["d34"],
      departs: ["ICN", "GMP", "PUS", "CJJ", "TAE", "CJU"],
      noShopping: true, noOption: true, noTip: true, directFlight: true, hotel45: true, freeTime: true,
      who: ["couple", "parents"], styles: ["onsen", "tour", "free"],
      checks: ["♨️ 수저우 온천 1박", "🏙️ 상하이 야경", "✈️ 직항", "🕒 자유시간"],
      why: "수저우의 고즈넉한 온천과 상하이 야경을 함께 — 짧고 편한 힐링 코스예요.",
      q: "상하이 온천 패키지",
    },
  ];

  /* ------------------------------------------------------------ 상태 */
  function defaultSel() {
    return { area: "all", depart: "any", days: "any", who: "any", style: "value", budget: 0, musts: [], month: 0 };
  }
  var SEL = defaultSel();
  var STEP = "options"; // "options" | "result"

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
  function cloneSel(s) {
    return { area: s.area, depart: s.depart || "any", days: s.days, who: s.who, style: s.style, budget: s.budget, musts: s.musts.slice(), month: s.month };
  }

  /* ------------------------------------------------------------ 엄격한 필터
     skip 을 주면 그 조건 하나만 무시하고 센다 (완화 조건 찾기용).
     · hard : 권역 · 기간 · 스타일 · 예산 · 필수 조건 (모두 AND)
     · soft : 동행 (거르지 않고 순위·이유에만 반영)
     · 출발 월(month)은 거르지 않고 날씨·옷차림 추천에만 쓴다 */
  function matchHard(p, s, skip) {
    if (skip !== "area" && s.area !== "all" && p.area !== s.area) return false;
    if (skip !== "depart" && s.depart && s.depart !== "any" && (p.departs || []).indexOf(s.depart) < 0) return false;
    if (skip !== "days" && s.days !== "any" && p.daysGroup.indexOf(s.days) < 0) return false;
    if (skip !== "style" && s.style && p.styles.indexOf(s.style) < 0) return false;
    if (skip !== "budget" && s.budget && p.from > s.budget) return false;
    for (var i = 0; i < s.musts.length; i++) {
      var k = s.musts[i];
      if (skip === "must:" + k) continue;
      if (!p[k]) return false;
    }
    return true;
  }
  function countMatches(s, skip) {
    return PACKAGES.filter(function (p) { return matchHard(p, s, skip); }).length;
  }
  function relevance(p, s) {
    var sc = 0;
    if (s.who !== "any" && p.who.indexOf(s.who) >= 0) sc += 30;
    sc += Math.max(0, 15 - Math.floor(p.from / 20)); // 같은 조건이면 가성비가 먼저
    return sc;
  }
  function pickMatches(s) {
    var pool = PACKAGES.filter(function (p) { return matchHard(p, s, null); });
    pool.sort(function (a, b) {
      var d = relevance(b, s) - relevance(a, s);
      if (d) return d;
      return a.from - b.from;
    });
    return pool;
  }

  /* ------------------------------------------------------------ 예약 주소 (스타일·필수 조건 키워드 자동 첨부) */
  /* v170 — 🛫 출발 공항 검색어. 여행사마다 상품 제목에 쓰는 출발지 낱말이 달라 따로 적는다.
     2026-12-18 원격 브라우저로 실제 검색 결과를 확인했다.
     · 하나투어 all-search : '김해출발' 31곳 · '인천출발' 38곳 → 공항이름+"출발" 그대로 찾는다
     · 노랑풍선 : 제목에 '부산출발'이 있는 상품이 많아 부산출발 14곳 ('김해출발'은 2곳)
     · 참좋은여행 : '부산출발'만 제목에 있다(4곳). '인천출발'·'김해출발'은 0곳 → 부산·대구만 붙인다
     · 마이리얼트립 : 자유 검색어 — 공항이름+"출발" 그대로
     · 무안(MWX) : 2024-12 항공기 사고 뒤 운항이 멈춰 '무안출발' 검색은 어느 곳이나 0곳
         → 가까운 김해(부산)출발로 대신 찾고, 화면에 그렇다고 알려 준다 */
  function departSearchWord(site, dep) {
    if (!dep || dep === "any") return "";
    if (dep === "MWX") dep = "PUS";
    var nm = DEPART_NM[dep] || "";
    if (!nm) return "";
    if (site === "hanatour") return (dep === "PUS" ? "김해" : nm) + "출발";
    if (site === "ybtour") {
      if (dep === "PUS") return "부산출발";
      if (dep === "TAE" || dep === "CJJ" || dep === "CJU" || dep === "GMP") return nm + "출발";
      return ""; /* 인천은 기본 출발지라 제목에 붙이지 않는다 */
    }
    if (site === "verygood") {
      if (dep === "PUS") return "부산출발";
      if (dep === "TAE") return "대구출발";
      return "";
    }
    return nm + "출발"; /* myrealtrip */
  }
  function searchQ(p, s, site) {
    var parts = [p.q];
    var skw = s.style && STYLE_KW[s.style] ? STYLE_KW[s.style] : "";
    if (skw && String(p.q).indexOf(skw) < 0) parts.push(skw);
    MUSTS.forEach(function (m) {
      if (s.musts.indexOf(m.key) >= 0) parts.push(m.kw);
    });
    var dw = departSearchWord(site || "hanatour", s.depart);
    if (dw) parts.push(dw);
    return parts.join(" ");
  }
  function hanatourURL(p, s) {
    if (p.area === "domestic") return "https://www.hanatour.com/v2/package/domestic";
    return "https://www.hanatour.com/all-search?keyword=" + encodeURIComponent(searchQ(p, s, "hanatour")) + "&tab=package";
  }
  function myrealtripURL(p, s) {
    return "https://www.myrealtrip.com/search?q=" + encodeURIComponent(searchQ(p, s, "myrealtrip"));
  }

  /* ------------------------------------------------ v162 — 여행사 검색 결과 주소
     2026-12-18 원격 브라우저로 각 여행사 검색창에 직접 넣고 결과 주소를 확인했다.
     · 하나투어 all-search?keyword=…&tab=package  → 검색어 그대로 결과가 나온다 (오키나와… 55곳)
     · 마이리얼트립 search?q=…                    → 검색어 그대로 결과가 나온다
     · 노랑풍선 searchPdt.yb?query=…              → 상품 제목에 '모든 낱말'이 들어간 것만 찾는다.
         '패키지 + 조건 여러 개'를 넣으면 0곳이 되어, 여행지 + 대표 조건 1개(노쇼핑→노옵션→노팁)만 넣는다.
     · 참좋은여행 SearchList?…&Keyword=…           → 제목 낱말 검색이라 조건어를 넣으면 0곳. 여행지만 넣는다.
     · 모두투어는 검색 결과 주소에 여행지 내부코드(tn)가 꼭 필요해서 주소만으로 만들 수 없다 → 넣지 않는다. */
  var YB_COND = ["noShopping", "noOption", "noTip"];
  function shortDest(p) {
    var q = String(p.q || p.dest || "").replace(/\s*패키지.*$/, "").trim();
    return q || String(p.dest || "").trim();
  }
  function ybtourURL(p, s) {
    var parts = [shortDest(p)];
    var dw = departSearchWord("ybtour", s.depart);
    if (dw) {
      /* 출발 공항을 고르면 제목에 두 낱말(여행지+출발지)만 — 조건어까지 붙이면 0곳이 된다 */
      parts.push(dw);
    } else {
      for (var i = 0; i < YB_COND.length; i++) {
        if (s.musts.indexOf(YB_COND[i]) >= 0) { parts.push(MUST_MAP[YB_COND[i]].kw); break; }
      }
    }
    return "https://pkg.ybtour.co.kr/search/searchPdt.yb?query=" + encodeURIComponent(parts.join(" "));
  }
  function verygoodURL(p, s) {
    var kw = shortDest(p);
    var dw = s ? departSearchWord("verygood", s.depart) : "";
    if (dw) kw += " " + dw;
    return "https://www.verygoodtour.com/Search/SearchList?OrderBy=4&BaseOrderBy=4&MenuCode=&SearchTitle=&depdate=&Keyword=" + encodeURIComponent(kw);
  }

  function bookLinks(p, s) {
    if (p.area === "domestic") {
      return [
        { nm: "🏝️ 하나투어 국내여행에서 찾기", url: hanatourURL(p, s), main: true },
        { nm: "🔎 마이리얼트립에서 찾기", url: myrealtripURL(p, s) },
      ];
    }
    return [
      { nm: "🔎 하나투어에서 찾기", url: hanatourURL(p, s), main: true },
      { nm: "🔎 노랑풍선에서 찾기", url: ybtourURL(p, s) },
      { nm: "🔎 참좋은여행에서 찾기", url: verygoodURL(p, s) },
      { nm: "🔎 마이리얼트립에서 찾기", url: myrealtripURL(p, s) },
    ];
  }

  /* ------------------------------------------------------------ 1단계 조각 HTML */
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

  function mustsHTML() {
    return (
      '<div class="pkg-group pkg-musts-wrap">' +
      '<p class="pkg-label"><span aria-hidden="true">✅</span> 패키지 필수 조건</p>' +
      '<div class="pkg-musts" role="group" aria-label="패키지 필수 조건 (복수 선택)">' +
      MUSTS.map(function (m) {
        var on = SEL.musts.indexOf(m.key) >= 0;
        return (
          '<button class="pkg-must' + (on ? " is-on" : "") + '" type="button" data-pkg="must" data-val="' +
          m.key + '" aria-pressed="' + on + '">' +
          '<span class="pkg-must-main"><span aria-hidden="true">' + m.em + "</span> " + esc(m.nm) + "</span>" +
          '<span class="pkg-must-sub">' + esc(m.sub) + "</span>" +
          "</button>"
        );
      }).join("") +
      "</div></div>"
    );
  }

  function budgetHTML() {
    return (
      '<div class="pkg-group">' +
      '<p class="pkg-label"><span aria-hidden="true">💰</span> 1인 예산은?</p>' +
      '<div class="pkg-chips" role="group" aria-label="1인 예산">' +
      BUDGET_OPTS.map(function (o) {
        var on = String(SEL.budget) === String(o.v);
        return (
          '<button class="pkg-chip' + (on ? " is-on" : "") + '" type="button" data-pkg="set" data-key="budget" data-val="' +
          esc(o.v) + '" aria-pressed="' + on + '">' + esc(o.nm) + "</button>"
        );
      }).join("") +
      "</div></div>"
    );
  }

  function monthHTML() {
    return (
      '<div class="pkg-group">' +
      '<p class="pkg-label"><span aria-hidden="true">🗓️</span> 출발 시기 (월)</p>' +
      '<select class="pkg-month" data-pkg="month" aria-label="출발 시기 (월)">' +
      MONTH_OPTS.map(function (o) {
        return '<option value="' + o.v + '"' + (String(SEL.month) === String(o.v) ? " selected" : "") + ">" + esc(o.nm) + "</option>";
      }).join("") +
      "</select></div>"
    );
  }

  function optionsHTML() {
    var n = countMatches(SEL, null);
    var hint = n > 0
      ? '조건에 맞는 패키지 <b>' + n + "곳</b>"
      : "조건에 맞는 패키지가 없어요";
    return (
      GROUPS.map(groupHTML).join("") +
      mustsHTML() +
      budgetHTML() +
      monthHTML() +
      '<div class="pkg-submit-wrap">' +
      '<p class="pkg-count' + (n > 0 ? "" : " is-zero") + '" id="pkgCount">' + hint + "</p>" +
      '<button class="pkg-submit" type="button" data-pkg="submit">맞춤 패키지 보기</button>' +
      "</div>"
    );
  }

  /* ------------------------------------------------------------ 2단계 조각 HTML */
  function summaryChips(s) {
    var chips = [];
    chips.push(AREA_EM[s.area] + " " + AREA_NM[s.area]);
    if (s.depart && s.depart !== "any") chips.push("🛫 " + (DEPART_NM[s.depart] || s.depart) + " 출발");
    if (s.days !== "any") chips.push("📅 " + DAYS_NM[s.days]);
    if (s.who !== "any") chips.push("👨‍👩‍👧 " + WHO_NM[s.who]);
    if (s.style) chips.push((STYLE_EM[s.style] || "🎒") + " " + STYLE_NM[s.style]);
    if (s.budget) chips.push("💰 1인 " + BUDGET_NM[s.budget]);
    if (s.month) chips.push("🗓️ " + s.month + "월 출발");
    s.musts.forEach(function (k) {
      var m = MUST_MAP[k];
      if (m) chips.push(m.em + " " + m.nm);
    });
    return chips.map(function (c) { return '<span class="pkg-sel-chip">' + esc(c) + "</span>"; }).join("");
  }

  function fitHits(p, s) {
    var hits = [];
    if (s.depart && s.depart !== "any" && (p.departs || []).indexOf(s.depart) >= 0) hits.push((DEPART_NM[s.depart] || s.depart) + " 출발");
    s.musts.forEach(function (k) {
      var m = MUST_MAP[k];
      if (m && p[k]) hits.push(m.nm);
    });
    if (s.budget && p.from <= s.budget) hits.push(BUDGET_NM[s.budget]);
    if (s.who !== "any" && p.who.indexOf(s.who) >= 0) hits.push(WHO_NM[s.who]);
    if (s.style && p.styles.indexOf(s.style) >= 0) hits.push(STYLE_NM[s.style]);
    return hits;
  }

  function fitFlagsHTML(p) {
    var on = MUSTS.filter(function (m) { return !!p[m.key]; });
    if (!on.length) return "";
    return (
      '<div class="pkg-fits" aria-label="이 패키지가 포함한 조건">' +
      on.map(function (m) {
        return '<span class="pkg-fit"><span aria-hidden="true">' + m.em + "</span> " + esc(m.nm) + "</span>";
      }).join("") +
      "</div>"
    );
  }

  /* v170 — 카드에 보이는 출발 공항 한 줄 (예: ✈️ 인천·김해·무안 출발) */
  function departsHTML(p) {
    var list = p.departs || [];
    if (!list.length) return '<p class="pkg-departs is-none">🚌 공항 출발 아님 · KTX·버스</p>';
    var nms = list.map(function (c) { return DEPART_NM[c] || c; });
    return '<p class="pkg-departs">✈️ ' + esc(nms.join("·")) + " 출발</p>";
  }

  function cardHTML(p, i, s) {
    var links = bookLinks(p, s);
    var main = links.filter(function (l) { return l.main; })[0];
    var subs = links.filter(function (l) { return !l.main; });
    var hits = fitHits(p, s);
    var whyHead = hits.length
      ? '<b class="pkg-hit">' + esc(hits.join(" · ")) + "</b>에 맞아요 — "
      : "선택한 조건에 맞아요 — ";
    var kw = searchQ(p, s);
    var wearHTML = "";
    if (window.BKWEAR) {
      try {
        var wm = s.month || 0;
        var nowM = new Date().getMonth() + 1;
        var mLabel = wm ? wm + "월 출발" : "이번 달(" + nowM + "월)";
        wearHTML =
          '<details class="pkg-wear-det">' +
          '<summary>👔 날씨·옷차림 보기 <small>' + esc(mLabel) + " · " +
          esc(window.BKWEAR.briefText(p.dest, p.area, wm || nowM)) + "</small></summary>" +
          window.BKWEAR.cardHTML({
            dest: p.dest, area: p.area, month: wm,
            title: "👔 출발 시기 날씨 · 옷차림 추천", showAdd: true, extraClass: "in-pkg",
          }) +
          "</details>";
      } catch (e) { wearHTML = ""; }
    }

    return (
      '<article class="pkg-card">' +
      '<div class="pkg-card-top">' +
      '<span class="pkg-rank">추천 ' + (i + 1) + "</span>" +
      '<span class="pkg-area-badge">' + (AREA_EM[p.area] || "") + " " + esc(AREA_NM[p.area]) + "</span>" +
      "</div>" +
      '<h3 class="pkg-title">' + esc(p.title) + "</h3>" +
      '<p class="pkg-price">약 ' + esc(p.from) + '만 원대~ <small>· 출발일별 상이</small></p>' +
      departsHTML(p) +
      '<p class="pkg-why">💡 ' + whyHead + esc(p.why) + "</p>" +
      fitFlagsHTML(p) +
      '<div class="pkg-checks">' +
      p.checks.map(function (c) { return '<span class="pkg-check">' + esc(c) + "</span>"; }).join("") +
      "</div>" +
      wearHTML +
      '<p class="pkg-kw">🔎 검색어: <b>' + esc(kw) + "</b></p>" +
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

  /* 완화 조건: 조건을 하나만 뺐을 때 맞는 패키지가 생기는 것들을 찾는다 */
  function relaxOptions(s) {
    var opts = [];
    function push(kind, val, label, em) {
      var copy = cloneSel(s);
      if (kind === "area") copy.area = "all";
      else if (kind === "depart") copy.depart = "any";
      else if (kind === "days") copy.days = "any";
      else if (kind === "style") copy.style = "";
      else if (kind === "budget") copy.budget = 0;
      else if (kind === "must") copy.musts = copy.musts.filter(function (k) { return k !== val; });
      var c = countMatches(copy, null);
      if (c > 0) opts.push({ kind: kind, val: val, label: label, em: em, count: c });
    }
    if (s.area !== "all") push("area", "", AREA_NM[s.area], AREA_EM[s.area]);
    if (s.depart && s.depart !== "any") push("depart", "", "출발 공항 상관없음으로 보기", "🛫");
    if (s.days !== "any") push("days", "", DAYS_NM[s.days], "📅");
    if (s.style) push("style", "", STYLE_NM[s.style], STYLE_EM[s.style] || "🎒");
    if (s.budget) push("budget", "", BUDGET_NM[s.budget], "💰");
    s.musts.forEach(function (k) {
      var m = MUST_MAP[k];
      if (m) push("must", k, m.nm, m.em);
    });
    opts.sort(function (a, b) { return a.count - b.count; });
    return opts;
  }

  function emptyHTML(s) {
    var opts = relaxOptions(s);
    var relaxBtns = opts.length
      ? '<p class="pkg-empty-sub">조건을 <b>하나만</b> 빼면 아래 패키지를 볼 수 있어요.</p>' +
        '<div class="pkg-relax-list">' +
        opts.map(function (o) {
          return (
            '<button class="pkg-relax-btn" type="button" data-pkg="relax" data-kind="' + esc(o.kind) +
            '" data-val="' + esc(o.val) + '">' + o.em + " " + esc(o.label) + (o.kind === "depart" ? " " : " 빼고 보기 ") +
            '<span class="pkg-relax-n">' + o.count + "곳</span></button>"
          );
        }).join("") +
        "</div>"
      : '<p class="pkg-empty-sub">조건을 모두 빼고 처음부터 다시 골라 보세요.</p>';

    return (
      '<div class="pkg-empty">' +
      '<div class="pkg-empty-ic" aria-hidden="true">🔍</div>' +
      '<b class="pkg-empty-title">조건에 맞는 패키지가 없어요</b>' +
      '<p class="pkg-empty-txt">조건을 하나 빼거나 다시 골라 보세요.</p>' +
      relaxBtns +
      '<div class="pkg-empty-acts">' +
      '<button class="pkg-btn repick" type="button" data-pkg="repick">조건 다시 고르기</button>' +
      '<button class="pkg-btn reset" type="button" data-pkg="reset">조건 모두 지우기</button>' +
      "</div></div>"
    );
  }

  function resultHTML() {
    var s = SEL;
    var list = pickMatches(s);
    var body;

    if (!list.length) {
      body = emptyHTML(s);
    } else {
      body =
        '<div class="pkg-result-head">' +
        '<b>맞춤 패키지 ' + list.length + "곳</b>" +
        "<span>고른 조건을 모두 만족해요</span>" +
        "</div>" +
        '<div class="pkg-list">' +
        list.map(function (p, i) { return cardHTML(p, i, s); }).join("") +
        "</div>";
    }

    var kwBits = [];
    if (s.style && STYLE_KW[s.style]) kwBits.push(STYLE_NM[s.style]);
    s.musts.forEach(function (k) { if (MUST_MAP[k]) kwBits.push(MUST_MAP[k].nm); });
    if (s.depart && s.depart !== "any") kwBits.push((s.depart === "MWX" ? "김해(부산)" : DEPART_NM[s.depart]) + " 출발");
    var kwNote = kwBits.length
      ? '<p class="pkg-note pkg-kwnote">🔎 여행사 검색에 고른 조건(' + esc(kwBits.join("·")) + ")도 함께 넣어 찾아요.</p>" 
      : "";
    var depNote = s.depart === "MWX"
      ? '<p class="pkg-note pkg-depnote">🛫 무안공항은 현재 운항이 멈춰 있어 무안출발 상품이 없어요. 여행사 검색은 가까운 <b>김해(부산)출발</b>로 대신 찾아요.</p>'
      : "";

    return (
      '<div class="pkg-summary">' +
      '<div class="pkg-summary-top">' +
      '<b>고른 조건</b>' +
      '<button class="pkg-repick" type="button" data-pkg="repick">조건 다시 고르기</button>' +
      "</div>" +
      '<div class="pkg-sel-chips">' + summaryChips(s) + "</div>" +
      "</div>" +
      kwNote +
      depNote +
      body +
      '<p class="pkg-foot">가격은 <b>참고 가격대(출발일별 상이)</b>예요. 실제 금액·일정은 여행사 페이지에서 확인하세요.</p>'
    );
  }

  function render(resetScroll) {
    var body = $("#pkgBody");
    if (!body) return;
    var card = body.closest ? body.closest(".rm-modal-card") : null;
    var keepScroll = card ? card.scrollTop : 0;

    body.innerHTML = STEP === "result" ? resultHTML() : optionsHTML();

    if (window.BKI18N) {
      try { window.BKI18N.apply(body); } catch (e) {}
    }
    if (card) card.scrollTop = resetScroll ? 0 : keepScroll;
  }

  /* ------------------------------------------------------------ 열기·닫기 */
  function open() {
    var box = $("#pkgSheet");
    if (!box) return;
    STEP = "options";
    render(true);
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
      if (key === "budget" || key === "month") val = Number(val) || 0;
      if (key === "area" || key === "depart" || key === "days" || key === "who" || key === "style" || key === "budget" || key === "month") {
        SEL[key] = val;
        render(false);
      }
      return;
    }
    if (act === "must") {
      e.preventDefault();
      var mk = el.getAttribute("data-val") || "";
      if (!MUST_MAP[mk]) return;
      var at = SEL.musts.indexOf(mk);
      if (at >= 0) SEL.musts.splice(at, 1);
      else SEL.musts.push(mk);
      render(false);
      return;
    }
    if (act === "submit") {
      e.preventDefault();
      STEP = "result";
      render(true);
      return;
    }
    if (act === "repick") {
      e.preventDefault();
      STEP = "options";
      render(true);
      return;
    }
    if (act === "reset") {
      e.preventDefault();
      SEL = defaultSel();
      STEP = "options";
      render(true);
      return;
    }
    if (act === "relax") {
      e.preventDefault();
      var kind = el.getAttribute("data-kind") || "";
      var rv = el.getAttribute("data-val") || "";
      if (kind === "area") SEL.area = "all";
      else if (kind === "depart") SEL.depart = "any";
      else if (kind === "days") SEL.days = "any";
      else if (kind === "style") SEL.style = "";
      else if (kind === "budget") SEL.budget = 0;
      else if (kind === "must") SEL.musts = SEL.musts.filter(function (k) { return k !== rv; });
      STEP = "result";
      render(true);
      toast("조건을 하나 뺐어요. 딱 맞는 패키지를 보여드려요 ✨");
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

  document.addEventListener("change", function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-pkg="month"]') : null;
    if (!el) return;
    SEL.month = Number(el.value) || 0;
    render(false);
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
    forTest: function () {
      var list = pickMatches(SEL);
      return {
        step: STEP,
        sel: cloneSel(SEL),
        count: list.length,
        top: list.map(function (p) { return p.title; }),
        links: list.slice(0, 1).map(function (p) { return { hanatour: hanatourURL(p, SEL), myrealtrip: myrealtripURL(p, SEL), ybtour: ybtourURL(p, SEL), verygood: verygoodURL(p, SEL) }; })[0] || null,
      };
    },
  };
})();
