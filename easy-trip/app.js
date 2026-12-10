/* ==========================================================================
   이지트립 easy trip — 1차 웹 시안
   데이터 + 화면 + 저장(localStorage)
   ========================================================================== */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- 링크 */
  const enc = encodeURIComponent;
  // 날짜·인원·장소가 주소에 들어가는 링크는 화면을 그릴 때마다 새로 만든다(함수로 돌려준다).
  // 그래야 탭 1에서 고른 값이 모든 예약 사이트 주소에 똑같이 들어간다.
  const U = {
    sky: (a, b) =>
      "https://www.skyscanner.co.kr/transport/flights/" + a + "/" + b + "/?adults=1&cabinclass=economy",
    skyFrom: (a, n) =>
      "https://www.skyscanner.co.kr/transport/flights/" + a + "/?adults=" + n + "&cabinclass=economy",
    nflight: "https://flight.naver.com/",
    // 부킹닷컴: 지역 이름 + 체크인·체크아웃 + 성인 수 (실제로 그 값으로 검색 화면이 열린다)
    booking: (q) => () => {
      const p = stayPlan();
      return (
        "https://www.booking.com/searchresults.ko.html?ss=" + enc(q) +
        "&checkin=" + ymd(p.inD) + "&checkout=" + ymd(p.outD) +
        "&group_adults=" + p.pax + "&no_rooms=1&group_children=0&selected_currency=KRW"
      );
    },
    kkday: (q) => "https://www.kkday.com/ko/search?keyword=" + enc(q),
    korail: "https://www.korail.com/",
    // 야놀자(NOL): 검색어 + 체크인·체크아웃 (인원은 사이트에서 고른다)
    yanolja: (q) => () => {
      const p = stayPlan();
      return (
        "https://nol.yanolja.com/discovery/s/results?keyword=" + enc(q) +
        "&searchKeyword=" + enc(q) + "&placeType=place" +
        "&checkInDate=" + ymd(p.inD) + "&checkOutDate=" + ymd(p.outD) +
        "&adultPax=" + p.pax
      );
    },
    agoda: (q) => "https://www.agoda.com/ko-kr/search?textToSearch=" + enc(q),
    klook: (q) => "https://www.klook.com/ko/search/?query=" + enc(q),
    mrt: (q) => "https://www.myrealtrip.com/search?keyword=" + enc(q),
    gmap: (q) => "https://www.google.com/maps/search/?api=1&query=" + enc(q),
    nmap: (q) => "https://map.naver.com/p/search/" + enc(q),
    papago: (l) => "https://papago.naver.com/?sk=ko&tk=" + l,
  };

  // s(맨 끝 값)는 "이 주소에 조건이 들어갔다"는 표시. 1=날짜·인원, "date"=날짜만.
  const L = (t, u, p, s) => ({ t: t, u: u, p: !!p, s: s || false });

  /* ------------------------------------------------------------- 회화팩 */
  const LANG = {
    ja: {
      name: "일본어",
      code: "ja",
      phrases: [
        ["안녕하세요", "こんにちは", "곤니치와"],
        ["고맙습니다", "ありがとうございます", "아리가토- 고자이마스"],
        ["얼마예요?", "いくらですか", "이쿠라데스카"],
        ["화장실 어디예요?", "トイレはどこですか", "토이레와 도코데스카"],
        ["이거 주세요", "これをください", "코레오 쿠다사이"],
      ],
    },
    vi: {
      name: "베트남어",
      code: "vi",
      phrases: [
        ["안녕하세요", "Xin chào", "신 짜오"],
        ["고맙습니다", "Cảm ơn", "깜 언"],
        ["얼마예요?", "Bao nhiêu tiền?", "바오 니우 띠엔"],
        ["화장실 어디예요?", "Nhà vệ sinh ở đâu?", "냐 베 신 어 더우"],
        ["이거 주세요", "Cho tôi cái này", "쪼 또이 까이 나이"],
      ],
    },
    th: {
      name: "태국어",
      code: "th",
      phrases: [
        ["안녕하세요", "สวัสดี", "싸왓디"],
        ["고맙습니다", "ขอบคุณ", "컵쿤"],
        ["얼마예요?", "เท่าไหร่", "타오라이"],
        ["화장실 어디예요?", "ห้องน้ำอยู่ไหน", "헝남 유 나이"],
        ["이거 주세요", "อันนี้", "안니"],
      ],
    },
    en: {
      name: "영어",
      code: "en",
      phrases: [
        ["안녕하세요", "Hello", "헬로"],
        ["고맙습니다", "Thank you", "땡큐"],
        ["얼마예요?", "How much is it?", "하우 머치 이즈 잇"],
        ["화장실 어디예요?", "Where is the restroom?", "웨어 이즈 더 레스트룸"],
        ["이거 주세요", "This one, please", "디스 원, 플리즈"],
      ],
    },
  };

  const CUR = {
    JPY: { name: "엔화", unit: "¥", sym: "엔", dec: 0 },
    USD: { name: "달러", unit: "$", sym: "달러", dec: 2 },
    VND: { name: "동", unit: "₫", sym: "동", dec: 0 },
    THB: { name: "바트", unit: "฿", sym: "바트", dec: 0 },
  };

  // 2026-12-10 환율 (1단위당 원). 화면에서 실시간 환율을 받아오면 이 값이 바뀐다.
  const RATE0 = { JPY: 8.19, USD: 1319.26, VND: 0.0509, THB: 38.96 };
  const RATE_DATE0 = "2026년 12월 10일";

  /* ------------------------------------------------------- 여행지 데이터 */
  const DEST = {
    /* ============================ 국내 ============================ */
    제주도: {
      region: "domestic",
      emoji: "🍊",
      tag: "비행기 1시간 · 바다와 오름",
      mapQuery: "제주공항",
      air: { i: "CJU", nm: "제주공항" },
      airTime: "1시간 안쪽",
      currency: "KRW",
      lang: null,
      budget: { total: "1인 약 45~70만원", note: "숙소와 렌터카를 둘이 나눠 내면 1인 40만원대도 가능해요." },
      steps: [
        {
          L: "항공권",
          air: true,
          h: "여수·광주공항에서 제주로",
          d: "",
          tip: "비행기 표는 2~4주 전에 사는 게 제일 싸요. 오전 9시 전 비행기가 늦는 일이 적어요.",
          cost: "왕복 12~20만원 (1인)",
          links: [],
        },
        {
          L: "숙소",
          h: "제주에서 잘 곳 정하기",
          d: "바다를 보고 싶으면 협재·애월, 맛집을 걸으며 다니고 싶으면 제주시, 조용히 쉬고 싶으면 서귀포가 좋아요.",
          tip: "첫 여행이라면 공항에서 30분 안쪽으로 잡으세요. 첫날과 마지막 날 이동이 확 줄어요.",
          cost: "1박 8~15만원 (2인 기준)",
          links: [L("야놀자에서 제주 숙소 보기", U.yanolja("제주 호텔"), 1), L("아고다에서 비교하기", U.agoda("제주도"))],
        },
        {
          L: "렌터카 · 교통",
          mode: true,
          dcost: "1일 18~25만원 (차량·기사 포함)",
          dtip: "제주는 기사 차량 전일 대절이 20만원 안쪽부터 있어요. 4인 이상이면 렌터카보다 편해요.",
          h: "렌터카를 빌리면 제일 편해요",
          d: "제주는 버스가 드물어서 렌터카가 편해요. 운전이 부담되면 공항에서 바로 받는 렌터카를 잡고, 자신 없으면 버스와 택시로 다녀도 괜찮아요.",
          tip: "렌터카는 공항에서 받고 공항에서 반납하면 짐 옮기기가 제일 편해요.",
          cost: "1일 5~9만원 (보험 포함)",
          links: [L("야놀자 렌터카에서 찾기", U.yanolja("제주 렌터카"), 1), L("네이버 지도로 렌터카 위치", U.nmap("제주공항 렌터카하우스"))],
        },
        {
          L: "관광지 · 티켓",
          h: "가고 싶은 곳 표 미리 사기",
          d: "성산일출봉, 우도 가는 배, 아쿠아플라넷은 미리 사 두면 줄을 덜 서요.",
          tip: "성산일출봉은 아침 8시 30분에 가면 사람이 제일 적어요.",
          cost: "1인 3~6만원",
          links: [L("클룩에서 제주 티켓 보기", U.klook("제주도"), 1), L("마이리얼트립에서 보기", U.mrt("제주"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 바다 보기",
          items: [
            { time: "09:30", h: "제주공항 도착", d: "렌터카 받고 짐부터 차에 넣어요" },
            { time: "11:00", h: "공항 근처에서 점심", d: "고기국수 한 그릇이면 든든해요", c: "mint" },
            { time: "13:00", h: "협재·금능 해변 산책", d: "바다 색이 제일 예쁜 시간이에요" },
            { time: "17:00", h: "숙소 체크인 & 저녁", d: "일찍 자면 다음 날이 편해요", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "제일 신나는 날",
          items: [
            { time: "08:30", h: "성산일출봉", d: "계단이 많으니 물을 꼭 챙기세요", c: "mint" },
            { time: "11:30", h: "우도 배 타고 섬 한 바퀴", d: "배 시간을 먼저 확인해요" },
            { time: "15:00", h: "바다 보이는 카페에서 쉬기", d: "30분은 그냥 앉아 있기" },
            { time: "18:00", h: "동문시장에서 야식", d: "오징어·감귤주스 추천", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "천천히 돌아오는 날",
          items: [
            { time: "09:00", h: "짐 싸고 숙소 정리", d: "충전기·보조배터리 확인!" },
            { time: "10:30", h: "새별오름 짧은 산책", d: "30분이면 충분해요", c: "mint" },
            { time: "12:00", h: "공항 근처에서 국수", d: "비행기 2시간 전에 도착해요" },
            { time: "14:00", h: "렌터카 반납 → 출발", d: "주유는 공항 근처에서", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "112"],
        ["구급·소방", "119"],
        ["관광 통역 안내", "1330"],
      ],
    },

    부산: {
      region: "domestic",
      emoji: "🌊",
      tag: "기차 1시간 20분 · 바다와 야경",
      mapQuery: "부산역",
      air: { i: "PUS", nm: "김해공항" },
      airTime: "1시간 안쪽",
      airAltNote: "광양에서 부산은 기차로 2시간 안쪽이에요. 비행기는 공항까지 가는 시간까지 생각하면 더 오래 걸려요.",
      currency: "KRW",
      lang: null,
      budget: { total: "1인 약 20~32만원", note: "기차로 가면 렌터카 없이 지하철만으로 충분해요." },
      steps: [
        {
          L: "기차 · 버스",
          airAlt: true,
          h: "순천에서 부산까지 기차로 1시간 20분",
          d: "광양에서 순천역까지 30분이면 가요. 순천에서 부산역까지 KTX로 1시간 20분이면 도착해요. 차로 가면 2시간 30분쯤 걸려요.",
          tip: "KTX 표는 1주 전에 사면 앉아서 갈 확률이 높아요. 주말은 금방 매진돼요.",
          cost: "왕복 5~7만원 (1인)",
          links: [L("코레일에서 기차표 사기", U.korail, 1), L("네이버 지도로 부산역 보기", U.nmap("부산역"))],
        },
        {
          L: "숙소",
          h: "해운대 · 서면 · 광안리 중에 고르기",
          d: "바다를 보려면 해운대나 광안리, 맛집과 쇼핑을 좋아하면 서면이 편해요. 지하철역에서 5분 거리로 잡으세요.",
          tip: "주말에는 해운대 숙소가 두 배로 뛰어요. 서면이 가격이 착해요.",
          cost: "1박 7~12만원 (2인 기준)",
          links: [L("야놀자에서 부산 숙소", U.yanolja("부산 호텔"), 1), L("아고다에서 비교", U.agoda("부산"))],
        },
        {
          L: "교통 · 렌터카",
          mode: true,
          dcost: "1일 20~28만원 (차량·기사 포함)",
          dtip: "부산은 지하철이 좋아서 기사 차량은 하루 종일 쓸 때만 이득이에요. 짐이 많거나 식구가 많을 때 추천해요.",
          h: "지하철 한 장이면 부산 어디든",
          d: "부산은 지하철과 버스가 잘 되어 있어요. 교통카드는 편의점에서 사면 돼요. 차로 다니고 싶으면 렌터카도 있어요.",
          tip: "1일권보다 그냥 교통카드가 대부분 더 싸요.",
          cost: "1일 5천원 안쪽",
          links: [L("야놀자 렌터카", U.yanolja("부산 렌터카"), 1), L("네이버 지도 길찾기", U.nmap("부산 지하철 노선도"))],
        },
        {
          L: "관광지 · 티켓",
          h: "바다열차와 스카이캡슐은 미리",
          d: "감천문화마을은 무료예요. 블루라인파크 해변열차와 스카이캡슐은 사람이 많아서 미리 예약하는 게 좋아요.",
          tip: "해변열차는 오전 10시 첫 차가 제일 한산해요.",
          cost: "1인 2~4만원",
          links: [L("클룩에서 부산 티켓", U.klook("부산"), 1), L("마이리얼트립에서 보기", U.mrt("부산"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 야경까지",
          items: [
            { time: "10:00", h: "부산역 도착", d: "역 안 물품보관함에 짐을 맡겨요" },
            { time: "11:30", h: "감천문화마을", d: "골목이 미로 같아요. 천천히", c: "mint" },
            { time: "14:00", h: "밀면 점심", d: "부산에 왔으니 밀면 한 그릇" },
            { time: "19:00", h: "광안리 야경", d: "다리 불이 켜지는 시간에 맞춰요", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "바다를 제일 많이 보는 날",
          items: [
            { time: "09:00", h: "해운대 해변 산책", d: "아침 바다가 제일 조용해요" },
            { time: "10:30", h: "블루라인파크 해변열차", d: "미리 예약하면 줄을 안 서요", c: "mint" },
            { time: "13:00", h: "해산물 점심", d: "회는 2인부터가 많아요" },
            { time: "18:00", h: "서면에서 저녁", d: "돼지국밥 아니면 씨앗호떡", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "돌아오는 날",
          items: [
            { time: "09:30", h: "태종대 산책", d: "절벽 바다가 시원해요", c: "mint" },
            { time: "12:00", h: "돼지국밥으로 마무리", d: "" },
            { time: "14:00", h: "부산역 → 집으로", d: "기차 30분 전에 도착", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "112"],
        ["구급·소방", "119"],
        ["관광 통역 안내", "1330"],
      ],
    },

    강릉: {
      region: "domestic",
      emoji: "☕",
      tag: "차로 4시간 30분 · 커피와 바다",
      mapQuery: "강릉역",
      air: { i: "KAG", nm: "강릉공항" },
      airTime: "1시간 안쪽",
      airAltNote: "강릉은 가는 비행기 편이 거의 없어요. 기차나 차로 가는 게 확실해요.",
      currency: "KRW",
      lang: null,
      budget: { total: "1인 약 28~45만원", note: "차로 가면 기름값과 톨비를 나눠 내요." },
      steps: [
        {
          L: "기차 · 자가용",
          airAlt: true,
          h: "광양에서 강릉까지 4시간 30분",
          d: "차로 가면 4시간 30분이에요. 기차는 서울에서 한 번 갈아타야 해서 하루가 걸려요. 새벽에 출발하면 오전에 도착해요.",
          tip: "중간에 휴게소에서 한 번 쉬면 피곤이 덜해요. 커피는 강릉에서 마시는 게 좋아요.",
          cost: "기름값·톨비 왕복 12~16만원 (차 기준)",
          links: [L("코레일에서 기차 시간 보기", U.korail, 1), L("네이버 지도로 길찾기", U.nmap("강릉역"))],
        },
        {
          L: "숙소",
          h: "경포 · 안목 중에 고르기",
          d: "경포는 해변이 넓고 조용해요. 안목은 커피거리와 바다가 바로 앞이에요. 아이와 가면 경포 쪽이 편해요.",
          tip: "여름과 단풍철엔 두 달 전에 마감돼요. 12월은 한 달 전이면 충분해요.",
          cost: "1박 8~14만원 (2인 기준)",
          links: [L("야놀자에서 강릉 숙소", U.yanolja("강릉 호텔"), 1), L("아고다에서 비교", U.agoda("강릉"))],
        },
        {
          L: "렌터카 · 교통",
          mode: true,
          dcost: "1일 22~30만원 (차량·기사 포함)",
          dtip: "강릉은 기사 차량이 많지 않아서 미리 예약해야 해요. 하루 종일 쓰는 코스로 잡으세요.",
          h: "차가 있어야 편한 동네예요",
          d: "경포와 안목, 오죽헌이 서로 떨어져 있어요. 차가 없으면 택시를 자주 타야 해요. 기차로 오면 역 앞에서 렌터카를 빌리세요.",
          tip: "12월엔 눈이 와서 길이 미끄러울 수 있어요. 렌터카는 스노우타이어를 확인하세요.",
          cost: "1일 6~10만원",
          links: [L("야놀자 렌터카", U.yanolja("강릉 렌터카"), 1), L("네이버 지도로 강릉역 보기", U.nmap("강릉역"))],
        },
        {
          L: "관광지 · 티켓",
          h: "오죽헌과 아르떼뮤지엄",
          d: "오죽헌은 신사임당이 살던 집이에요. 아르떼뮤지엄은 빛으로 만든 미술관이라 아이도 좋아해요. 커피거리는 무료로 걸을 수 있어요.",
          tip: "아르떼뮤지엄은 시간대별로 사람을 나눠 들여보내요. 미리 예약하세요.",
          cost: "1인 2~3만원",
          links: [L("클룩에서 강릉 티켓", U.klook("강릉"), 1), L("마이리얼트립에서 보기", U.mrt("강릉"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 바다 보기",
          items: [
            { time: "11:00", h: "강릉 도착 · 숙소에 짐", d: "체크인 전이면 짐부터 맡겨요" },
            { time: "12:30", h: "초당순두부 점심", d: "강릉은 순두부가 유명해요", c: "mint" },
            { time: "14:30", h: "경포 해변 산책", d: "바람이 세요. 목도리 필수" },
            { time: "17:30", h: "안목 커피거리", d: "바다 보며 커피 한 잔", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "구경 많이 하는 날",
          items: [
            { time: "09:30", h: "오죽헌", d: "한 시간이면 다 봐요", c: "mint" },
            { time: "11:30", h: "아르떼뮤지엄", d: "빛과 소리, 사진 찍기 좋아요" },
            { time: "14:00", h: "점심 & 시장 구경", d: "중앙시장에서 간식" },
            { time: "18:00", h: "숙소에서 쉬기", d: "이 날은 일찍 자요", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "돌아오는 날",
          items: [
            { time: "09:00", h: "아침 해변 한 바퀴", d: "짐은 미리 차에 넣어요" },
            { time: "10:30", h: "기념품 사기", d: "커피·감자빵이 무난해요", c: "mint" },
            { time: "12:00", h: "출발", d: "4시간 30분, 중간에 꼭 쉬기", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "112"],
        ["구급·소방", "119"],
        ["관광 통역 안내", "1330"],
      ],
    },

    여수: {
      region: "domestic",
      emoji: "🌉",
      tag: "버스 40분 · 밤바다와 낭만",
      mapQuery: "여수엑스포역",
      air: { i: "RSU", nm: "여수공항" },
      airTime: "1시간 안쪽",
      airAltNote: "여수는 차로 40분이면 가요. 비행기 대신 버스·기차를 쓰세요.",
      currency: "KRW",
      lang: null,
      budget: { total: "1인 약 12~22만원", note: "가까워서 당일치기도 충분해요." },
      steps: [
        {
          L: "버스 · 기차",
          airAlt: true,
          h: "광양에서 여수까지 40분",
          d: "시외버스로 40분이면 여수에 도착해요. 기차는 여수엑스포역에 내려요. 차로 가도 한 시간이면 돼요.",
          tip: "낭만포차에 가려면 저녁 7시 전에 도착하는 게 좋아요. 자리가 금방 차요.",
          cost: "왕복 1만원 안쪽 (1인)",
          links: [L("코레일에서 기차 시간", U.korail, 1), L("네이버 지도로 여수엑스포역", U.nmap("여수엑스포역"))],
        },
        {
          L: "숙소",
          h: "밤바다를 보려면 하루 자고 가세요",
          d: "낭만포차 근처에 자면 밤바다를 마음껏 볼 수 있어요. 조용히 쉬고 싶으면 돌산 쪽 펜션이 좋아요.",
          tip: "여수는 주말에 사람이 많아요. 금요일 밤은 미리 예약하세요.",
          cost: "1박 6~10만원 (2인 기준)",
          links: [L("야놀자에서 여수 숙소", U.yanolja("여수 호텔"), 1), L("아고다에서 비교", U.agoda("여수"))],
        },
        {
          L: "교통",
          mode: true,
          dcost: "1일 18~25만원 (차량·기사 포함)",
          dtip: "여수는 시내버스로 충분해서 기사 차량은 아이·어르신과 함께일 때 좋아요.",
          h: "시내버스면 충분해요",
          d: "여수 시내는 버스로 다 다닐 수 있어요. 오동도와 낭만포차는 걸어서도 가까워요.",
          tip: "택시도 가까워서 5천원 안쪽이면 대부분 갑니다.",
          cost: "1일 3천원 안쪽",
          links: [L("네이버 지도로 길찾기", U.nmap("여수 낭만포차"), 1), L("네이버 지도로 오동도", U.nmap("여수 오동도"))],
        },
        {
          L: "관광지 · 티켓",
          h: "오동도·향일암·아쿠아플라넷",
          d: "오동도는 무료예요. 향일암은 바위 위에 세워진 절이에요. 아쿠아플라넷은 아이와 가면 좋아요.",
          tip: "향일암은 일출 보러 새벽에 가는 사람이 많아요. 낮에는 한산해요.",
          cost: "1인 1~4만원",
          links: [L("클룩에서 여수 티켓", U.klook("여수"), 1), L("마이리얼트립에서 보기", U.mrt("여수"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 밤바다까지",
          items: [
            { time: "11:00", h: "여수 도착", d: "짐을 맡기고 바로 나가요" },
            { time: "12:00", h: "서대회·게장 점심", d: "여수에서만 먹을 수 있어요", c: "mint" },
            { time: "14:00", h: "오동도 동백숲길", d: "걸어서 들어가요. 40분이면 한 바퀴" },
            { time: "19:00", h: "낭만포차에서 야경", d: "여수밤바다가 제일 예뻐요", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "천천히 돌아보는 날",
          items: [
            { time: "08:00", h: "향일암 일출", d: "새벽 바람이 차요. 겉옷 필수", c: "mint" },
            { time: "11:00", h: "돌산 갓김치 사기", d: "집에 가서도 여수 생각나요" },
            { time: "13:00", h: "아쿠아플라넷 여수", d: "비 와도 괜찮아요" },
            { time: "16:00", h: "집으로", d: "40분이면 도착", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "112"],
        ["구급·소방", "119"],
        ["관광 통역 안내", "1330"],
      ],
    },

    /* ============================ 해외 ============================ */
    오키나와: {
      region: "overseas",
      emoji: "🐠",
      tag: "비행기 2시간 20분 · 바다와 수족관",
      mapQuery: "오키나와 나하공항",
      air: { i: "OKA", nm: "나하공항" },
      airTime: "2시간 20분",
      currency: "JPY",
      lang: "ja",
      budget: { total: "1인 약 65~110만원", note: "3박 4일 기준이에요. 렌터카를 나눠 내면 1인 60만원대도 가능해요." },
      steps: [
        {
          L: "항공권",
          air: true,
          h: "인천에서 오키나와까지 2시간 20분",
          d: "",
          tip: "왕복 25~45만원이 보통이에요. 3개월 전에 사는 게 제일 싸요.",
          cost: "왕복 25~45만원 (1인)",
          links: [],
        },
        {
          L: "숙소",
          h: "나하 시내와 리조트를 나눠 잡기",
          d: "첫날과 마지막 날은 나하 시내, 가운데 날은 해변 리조트에 자면 이동이 편해요. 3박이면 2박 시내 + 1박 리조트도 좋아요.",
          tip: "리조트는 조식이 포함된 곳이 결국 더 편해요. 아침 찾는 시간이 줄어요.",
          cost: "1박 12~22만원 (2인 기준)",
          links: [L("아고다에서 오키나와 숙소", U.agoda("오키나와"), 1), L("야놀자에서 보기", U.yanolja("오키나와 호텔"))],
        },
        {
          L: "렌터카",
          mode: true,
          dcost: "1일 20~30만원 (차량·기사 포함)",
          dtip: "오키나와 기사 차량은 한국말 되는 기사님을 고를 수 있어요. 공항 픽업부터 수족관까지 하루에 돌 수 있어요.",
          h: "오키나와는 렌터카가 꼭 필요해요",
          d: "버스가 드물어서 렌터카가 없으면 수족관도 가기 어려워요. 운전은 한국과 반대(오른쪽 핸들)이니 천천히 하세요.",
          tip: "국제운전면허증을 꼭 챙기세요. 한국 운전면허증만으로는 빌릴 수 없어요.",
          cost: "1일 6~9만원 (보험 포함)",
          links: [L("클룩에서 렌터카 예약", U.klook("오키나와 렌터카"), 1), L("구글맵으로 공항 렌터카", U.gmap("나하공항 렌터카"))],
        },
        {
          L: "관광지 · 티켓",
          h: "수족관·슈리성 표 미리 사기",
          d: "츄라우미 수족관은 고래상어가 있는 큰 수족관이에요. 슈리성은 옛 왕궁이에요. 만좌모는 절벽에서 바다가 보여요.",
          tip: "수족관은 오전 8시 30분에 문을 열어요. 일찍 가면 고래상어 앞에서 한참 볼 수 있어요.",
          cost: "1인 3~5만원",
          links: [L("클룩에서 오키나와 티켓", U.klook("오키나와"), 1), L("마이리얼트립에서 보기", U.mrt("오키나와"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 시내 구경",
          items: [
            { time: "12:00", h: "나하공항 도착", d: "렌터카 받고 국제거리로" },
            { time: "14:00", h: "국제거리(고쿠사이도리) 산책", d: "기념품 미리 보기", c: "mint" },
            { time: "18:00", h: "스테이크 저녁", d: "오키나와 소고기가 유명해요" },
            { time: "20:00", h: "숙소 체크인", d: "내일을 위해 일찍 자요", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "바다를 제일 많이 보는 날",
          items: [
            { time: "08:30", h: "츄라우미 수족관", d: "고래상어 앞에서 30분은 그냥", c: "mint" },
            { time: "13:00", h: "코우리섬 다리 건너기", d: "바다 위로 난 다리예요" },
            { time: "17:00", h: "만좌모 절벽", d: "해 질 때가 제일 예뻐요" },
            { time: "19:00", h: "숙소 근처 저녁", d: "편의점 도시락도 맛있어요", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "천천히 돌아오는 날",
          items: [
            { time: "09:00", h: "슈리성", d: "옛 왕궁, 한 시간이면 봐요", c: "mint" },
            { time: "11:00", h: "국제거리에서 기념품", d: "돈치·소금 과자 추천" },
            { time: "13:00", h: "공항으로", d: "2시간 전에 도착해요", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "110"],
        ["구급·소방", "119"],
      ],
    },

    도쿄: {
      region: "overseas",
      emoji: "🗼",
      tag: "비행기 2시간 20분 · 도시와 먹거리",
      mapQuery: "도쿄 신주쿠역",
      air: { i: "TYO", nm: "도쿄(나리타·하네다)", nav: "NRT" },
      airTime: "2시간 20분",
      currency: "JPY",
      lang: "ja",
      budget: { total: "1인 약 70~120만원", note: "3박 4일 기준이에요. 지하철 패스를 쓰면 교통비가 확 줄어요." },
      steps: [
        {
          L: "항공권",
          air: true,
          h: "인천에서 도쿄까지 2시간 20분",
          d: "",
          tip: "같은 날이라도 공항에 따라 값이 달라요. 하네다가 조금 비싸도 편해요.",
          cost: "왕복 25~45만원 (1인)",
          links: [],
        },
        {
          L: "숙소",
          h: "신주쿠 · 우에노 · 아사쿠사",
          d: "처음이면 신주쿠(교통 편함)나 우에노(공항에서 가까움)를 추천해요. 아사쿠사는 조용하고 값이 착해요.",
          tip: "도쿄 숙소는 방이 정말 좁아요. 20㎡ 이상인지 꼭 확인하세요.",
          cost: "1박 12~20만원 (2인 기준)",
          links: [L("아고다에서 도쿄 숙소", U.agoda("도쿄"), 1), L("야놀자에서 보기", U.yanolja("도쿄 호텔"))],
        },
        {
          L: "교통 패스",
          mode: true,
          dcost: "1일 30~45만원 (차량·기사 포함)",
          dtip: "도쿄는 지하철이 빨라서 기사 차량은 짐이 많거나 아이·어르신과 함께일 때만 추천해요.",
          h: "스이카 한 장 + 지하철 패스",
          d: "공항에서 스이카 교통카드를 사면 편의점에서도 쓸 수 있어요. 지하철을 많이 타는 날은 1일 패스를 사면 이득이에요.",
          tip: "공항철도 표와 스이카를 같이 사는 세트가 있어요. 그게 제일 간단해요.",
          cost: "1일 1~2만원",
          links: [L("클룩에서 교통 패스", U.klook("도쿄 지하철 패스"), 1), L("구글맵으로 신주쿠역", U.gmap("신주쿠역"))],
        },
        {
          L: "관광지 · 티켓",
          h: "전망대와 테마파크 표",
          d: "시부야 스카이는 하늘 전망대예요. 센소지는 도쿄에서 제일 오래된 절이에요. 디즈니랜드는 하루가 꼭 필요해요.",
          tip: "시부야 스카이는 해 질 때 시간대로 예약하면 제일 예뻐요.",
          cost: "1인 3~9만원",
          links: [L("클룩에서 도쿄 티켓", U.klook("도쿄"), 1), L("마이리얼트립에서 보기", U.mrt("도쿄"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 도심 구경",
          items: [
            { time: "12:00", h: "공항 도착", d: "스이카 사고 도심으로" },
            { time: "14:00", h: "호텔에 짐 맡기기", d: "체크인 전에도 맡아 줘요" },
            { time: "16:00", h: "시부야 스크램블 교차로", d: "사람 많은 횡단보도, 사진 찍어요", c: "mint" },
            { time: "19:00", h: "이자카야 저녁", d: "메뉴는 사진을 손가락으로", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "제일 많이 걷는 날",
          items: [
            { time: "08:00", h: "아사쿠사 센소지", d: "아침이 제일 한산해요", c: "mint" },
            { time: "11:00", h: "우에노 공원", d: "박물관 중 하나만 골라요" },
            { time: "14:00", h: "아키하바라 or 긴자", d: "취향대로 고르세요" },
            { time: "18:00", h: "도쿄타워 야경", d: "밖에서 보는 것도 충분해요", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "하루를 크게 쓰는 날",
          items: [
            { time: "09:00", h: "디즈니랜드 or 쇼핑", d: "디즈니는 하루 종일 걸려요", c: "mint" },
            { time: "16:00", h: "기념품 사기", d: "공항보다 시내가 싸요" },
            { time: "18:00", h: "공항으로", d: "3시간 전에 출발해요", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "110"],
        ["구급·소방", "119"],
      ],
    },

    다낭: {
      region: "overseas",
      emoji: "🏖️",
      tag: "비행기 4시간 30분 · 바다와 야시장",
      mapQuery: "다낭 미케비치",
      air: { i: "DAD", nm: "다낭공항" },
      airTime: "4시간 30분",
      currency: "VND",
      lang: "vi",
      budget: { total: "1인 약 55~95만원", note: "물가가 싸서 3박 4일도 부담이 적어요." },
      steps: [
        {
          L: "항공권",
          air: true,
          h: "인천에서 다낭까지 4시간 30분",
          d: "",
          tip: "직항이 제일 편해요. 갈아타는 편은 싸지만 하루가 사라져요.",
          cost: "왕복 30~50만원 (1인)",
          links: [],
        },
        {
          L: "숙소",
          h: "미케비치 앞이 제일 편해요",
          d: "미케비치는 바다가 바로 앞이라 호텔 수영장과 바다를 같이 쓸 수 있어요. 호이안에 자면 야경이 가까워요.",
          tip: "4성 호텔이 1박 8~10만원이에요. 조식 포함으로 잡으세요.",
          cost: "1박 8~15만원 (2인 기준)",
          links: [L("아고다에서 다낭 숙소", U.agoda("다낭"), 1), L("야놀자에서 보기", U.yanolja("다낭 호텔"))],
        },
        {
          L: "공항 · 이동",
          mode: true,
          dcost: "1일 8~14만원 (차량·기사 포함)",
          dtip: "다낭은 기사 차량이 싸서 하루 종일 빌리는 게 이득이에요. 공항 픽업만 따로 예약해도 돼요.",
          h: "그랩 앱을 깔면 택시보다 싸요",
          d: "공항에서 호텔까지 그랩(동남아 우버)을 쓰면 1~2만원이에요. 바나힐처럼 먼 곳은 미리 픽업을 예약하세요.",
          tip: "그랩은 출발 전에 한국에서 미리 깔아 두세요. 현지 유심이 필요해요.",
          cost: "공항→시내 1~2만원",
          links: [L("클룩에서 공항 픽업", U.klook("다낭 공항 픽업"), 1), L("구글맵으로 다낭공항", U.gmap("다낭공항"))],
        },
        {
          L: "관광지 · 티켓",
          h: "바나힐과 호이안 야경",
          d: "바나힐은 산 위에 만든 테마파크예요. 케이블카를 타고 올라가요. 호이안은 밤에 등불이 켜져요.",
          tip: "바나힐은 오전에 가야 사람이 적어요. 오후엔 줄이 길어요.",
          cost: "1인 2~5만원",
          links: [L("클룩에서 다낭 투어", U.klook("다낭"), 1), L("마이리얼트립에서 보기", U.mrt("다낭"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 바다 보기",
          items: [
            { time: "13:00", h: "다낭공항 도착", d: "그랩으로 호텔까지 20분" },
            { time: "15:00", h: "미케비치 산책", d: "수영복은 가방에 챙겨요", c: "mint" },
            { time: "18:00", h: "한시장 & 야시장", d: "값을 깎는 재미가 있어요" },
            { time: "20:00", h: "숙소 근처 쌀국수", d: "한 그릇에 3천원쯤", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "가장 멀리 가는 날",
          items: [
            { time: "08:00", h: "바나힐", d: "케이블카 타고 올라가요", c: "mint" },
            { time: "15:00", h: "금손다리(용다리)", d: "주말 저녁엔 불을 뿜어요" },
            { time: "18:00", h: "호이안 야경", d: "등불이 켜지면 사진 찍어요" },
            { time: "21:00", h: "숙소로", d: "그랩 부를 때 위치 확인", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "쉬다가 돌아오는 날",
          items: [
            { time: "09:00", h: "호텔 수영장에서 쉬기", d: "마지막 날은 쉬는 게 좋아요", c: "mint" },
            { time: "12:00", h: "쌀국수·반미 점심", d: "공항 근처도 맛집이 많아요" },
            { time: "14:00", h: "공항으로", d: "2시간 30분 전에 도착", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "113"],
        ["구급", "115"],
        ["소방", "114"],
      ],
    },

    방콕: {
      region: "overseas",
      emoji: "🛺",
      tag: "비행기 5시간 40분 · 사원과 야시장",
      mapQuery: "방콕 수쿰빗",
      air: { i: "BKK", nm: "수완나품공항" },
      airTime: "5시간 40분",
      currency: "THB",
      lang: "th",
      budget: { total: "1인 약 60~100만원", note: "택시가 싸서 이동비가 적게 들어요." },
      steps: [
        {
          L: "항공권",
          air: true,
          h: "인천에서 방콕까지 5시간 40분",
          d: "",
          tip: "밤 비행기는 몸이 힘들어요. 첫날은 가볍게 보내는 걸 추천해요.",
          cost: "왕복 35~55만원 (1인)",
          links: [],
        },
        {
          L: "숙소",
          h: "수쿰빗 · 시암 · 카오산",
          d: "지하철과 가까운 수쿰빗이나 시암이 이동하기 편해요. 카오산은 배낭여행자 거리라 밤이 시끄러워요.",
          tip: "수영장 있는 호텔이 1박 10만원 안쪽에도 많아요. 낮 더위를 피하기 좋아요.",
          cost: "1박 7~15만원 (2인 기준)",
          links: [L("아고다에서 방콕 숙소", U.agoda("방콕"), 1), L("야놀자에서 보기", U.yanolja("방콕 호텔"))],
        },
        {
          L: "교통",
          mode: true,
          dcost: "1일 9~15만원 (차량·기사 포함)",
          dtip: "방콕은 차가 막혀서 기사 차량은 공항 픽업과 먼 곳 갈 때만 추천해요. 시내는 전철이 빨라요.",
          h: "BTS 전철과 그랩",
          d: "BTS 전철은 표를 기계에서 사요. 택시는 미터를 켜 달라고 하세요. 더위가 심하면 그랩이 편해요.",
          tip: "공항에서 시내까지는 공항철도(ARL)가 제일 싸고 빨라요.",
          cost: "1일 5천원 안쪽",
          links: [L("클룩에서 방콕 교통패스", U.klook("방콕 BTS"), 1), L("구글맵으로 BTS 역", U.gmap("방콕 BTS 아속역"))],
        },
        {
          L: "관광지 · 티켓",
          h: "왓포와 짜뚜짝 시장",
          d: "왓포에는 누워 있는 큰 부처가 있어요. 짜뚜짝 주말시장은 하루가 모자랄 만큼 넓어요.",
          tip: "사원에 갈 때는 어깨와 무릎을 가리는 옷을 입어야 해요.",
          cost: "1인 2~4만원",
          links: [L("클룩에서 방콕 투어", U.klook("방콕"), 1), L("마이리얼트립에서 보기", U.mrt("방콕"))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 천천히",
          items: [
            { time: "11:00", h: "공항 도착", d: "공항철도로 시내까지 30분" },
            { time: "14:00", h: "호텔 체크인 & 수영", d: "더위에 몸을 먼저 적응시켜요", c: "mint" },
            { time: "18:00", h: "카오산 거리 구경", d: "밤에 더 활기차요" },
            { time: "20:00", h: "팟타이 저녁", d: "길거리 음식도 괜찮아요", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "사원과 야시장",
          items: [
            { time: "08:30", h: "왕궁 & 왓포", d: "긴 바지, 어깨 가리는 옷", c: "mint" },
            { time: "12:00", h: "짜오프라야강 보트", d: "배에서 보는 방콕이 좋아요" },
            { time: "15:00", h: "아이콘시암", d: "에어컨 있는 쇼핑몰에서 쉬기" },
            { time: "19:00", h: "야시장", d: "기념품은 여기서 사세요", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "마사지하고 돌아오는 날",
          items: [
            { time: "09:00", h: "타이 마사지", d: "1시간에 1만원 안쪽", c: "mint" },
            { time: "12:00", h: "마지막 쌀국수", d: "공항에도 맛집이 있어요" },
            { time: "14:00", h: "공항으로", d: "3시간 전에 출발", c: "coral" },
          ],
        },
      ],
      emg: [
        ["경찰", "191"],
        ["구급", "1669"],
        ["관광 경찰", "1155"],
      ],
    },
  };

  const REGION_DESTS = {
    domestic: ["제주도", "부산", "강릉", "여수"],
    overseas: ["오키나와", "도쿄", "다낭", "방콕"],
  };

  /* --------------------------------------------------- 직접 입력 여행지 */
  function genericTrip(name, region) {
    const dom = region !== "overseas";
    return {
      region: region,
      emoji: dom ? "📍" : "🌏",
      tag: dom ? "내가 정한 국내 여행지" : "내가 정한 해외 여행지",
      mapQuery: name,
      currency: dom ? "KRW" : "USD",
      lang: dom ? null : "en",
      budget: dom
        ? { total: "1인 약 20~50만원", note: "가는 길과 숙소 값에 따라 크게 달라져요." }
        : { total: "1인 약 60~120만원", note: "항공권 값이 절반을 차지해요. 일찍 살수록 싸요." },
      steps: [
        {
          L: dom ? "기차 · 버스" : "항공권",
          h: dom ? name + "까지 가는 방법" : () => depAP().nm + "에서 " + name + "까지",
          d: dom
            ? name + "까지 기차나 버스로 가는 길을 먼저 확인해요. 집에서 가까운 역이나 터미널 이름을 검색해 보세요."
            : () => depAP().nm + "에서 " + name + "까지 가는 비행기를 찾아보세요. 직항이 없으면 한 번 갈아타야 해요.",
          tip: dom
            ? "가는 표와 오는 표를 같이 사면 앉을 자리가 있을 확률이 높아요."
            : "비행기 표는 3개월 전이 제일 싸요. 환불되는 표인지도 꼭 보세요.",
          cost: dom ? "왕복 3~8만원 (1인)" : "왕복 30~70만원 (1인)",
          links: dom
            ? [L("코레일에서 시간 보기", U.korail, 1), L("네이버 지도로 확인", U.nmap(name))]
            : [
                L("스카이스캐너에서 항공권", () => U.skyFrom(depAP().i.toLowerCase(), paxCount()), 1),
                L("네이버 항공권", U.nflight),
              ],
        },
        {
          L: "숙소",
          h: name + "에서 잘 곳",
          d: "역이나 중심가에서 걸어갈 수 있는 곳으로 잡으면 이동이 편해요. 후기는 최근 것부터 읽어 보세요.",
          tip: "체크인 시간과 짐 보관이 되는지를 꼭 확인하세요.",
          cost: dom ? "1박 6~12만원 (2인 기준)" : "1박 8~20만원 (2인 기준)",
          links: [L("야놀자에서 숙소 보기", U.yanolja(name + " 호텔"), 1), L("아고다에서 비교", U.agoda(name))],
        },
        {
          L: dom ? "교통 · 렌터카" : "이동 · 패스",
          mode: true,
          dcost: dom ? "1일 18~26만원 (차량·기사 포함)" : "1일 12~25만원 (차량·기사 포함)",
          dtip: "기사 차량은 하루 단위로 빌려요. 공항에서 바로 만나면 짐 옮기는 게 제일 편해요.",
          h: "현지에서 다니는 방법",
          d: dom
            ? "버스와 지하철로 대부분 다닐 수 있어요. 멀리 돌아다닐 계획이면 렌터카도 좋아요."
            : "공항에서 시내까지 가는 방법을 먼저 정하세요. 택시 앱(그랩 등)이나 공항철도가 편해요.",
          tip: dom ? "교통카드를 하나 사면 버스도 지하철도 한 번에 돼요." : "공항에서 바로 타는 픽업을 미리 예약하면 제일 편해요.",
          cost: dom ? "1일 5천원 안쪽" : "1일 1~3만원",
          links: dom
            ? [L("야놀자 렌터카", U.yanolja(name + " 렌터카"), 1), L("네이버 지도 길찾기", U.nmap(name))]
            : [L("클룩에서 픽업·패스", U.klook(name + " 공항 픽업"), 1), L("구글맵으로 보기", U.gmap(name))],
        },
        {
          L: "관광지 · 티켓",
          h: name + "에서 꼭 할 것",
          d: "가고 싶은 곳을 3개만 골라 두세요. 3개면 하루가 꽉 차요. 나머지는 그날 기분대로 정하면 돼요.",
          tip: "사람이 많은 곳은 오전에 가는 게 제일 좋아요.",
          cost: "1인 2~6만원",
          links: [L("클룩에서 티켓 보기", U.klook(name), 1), L("마이리얼트립에서 보기", U.mrt(name))],
        },
      ],
      days: [
        {
          t: "1일차",
          title: "도착해서 주변 구경",
          items: [
            { time: "12:00", h: name + " 도착", d: "짐부터 숙소에 맡겨요" },
            { time: "14:00", h: "숙소 근처 산책", d: "지도를 보며 동네 익히기", c: "mint" },
            { time: "18:00", h: "맛집 찾아 저녁", d: "사람 많은 집이 맛집이에요" },
            { time: "20:00", h: "일찍 자기", d: "내일이 길어요", c: "coral" },
          ],
        },
        {
          t: "2일차",
          title: "제일 신나는 날",
          items: [
            { time: "09:00", h: "제일 보고 싶던 곳", d: "오전이 한산해요", c: "mint" },
            { time: "12:30", h: "점심", d: "" },
            { time: "14:00", h: "두 번째 장소", d: "너무 많이 넣지 않기" },
            { time: "18:00", h: "야경 보기", d: "해 지는 시간을 맞춰요", c: "coral" },
          ],
        },
        {
          t: "3일차",
          title: "돌아오는 날",
          items: [
            { time: "09:00", h: "짐 싸기", d: "충전기·여권 확인" },
            { time: "10:30", h: "기념품 사기", d: "마지막 시장이 좋아요", c: "mint" },
            { time: "13:00", h: "출발", d: "두 시간 일찍 도착", c: "coral" },
          ],
        },
      ],
      emg: dom
        ? [["경찰", "112"], ["구급·소방", "119"], ["관광 통역 안내", "1330"]]
        : [["경찰", "112"], ["구급", "119"], ["영사콜센터", "02-3210-0404"]],
    };
  }

  function getTrip(name, region) {
    if (DEST[name] && DEST[name].region === region) return DEST[name];
    if (DEST[name]) return DEST[name];
    return genericTrip(name, region);
  }

  /* ------------------------------------------------------------- 상태 */
  const KEY = "easyTrip.v1";
  const DEFAULT = {
    region: "domestic",
    dest: "",
    custom: [],
    nights: 1,
    date: "",
    people: "2명",
    pax: 0,
    style: "휴양·힐링",
    airport: "",
    car: "self",
    generated: false,
    bookings: {},
    packs: {},
    packExtra: { domestic: [], overseas: [] },
    seen: {},
  };

  let S = load();
  let convCur = "";
  let convKrw = 100000;
  const RATE = Object.assign({}, RATE0);
  let rateDate = RATE_DATE0;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return Object.assign({}, DEFAULT, { packExtra: { domestic: [], overseas: [] }, seen: {} });
      const o = JSON.parse(raw);
      return Object.assign({}, DEFAULT, o, {
        packExtra: Object.assign({ domestic: [], overseas: [] }, o.packExtra || {}),
        seen: o.seen || {},
      });
    } catch (e) {
      return Object.assign({}, DEFAULT, { packExtra: { domestic: [], overseas: [] }, seen: {} });
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (e) {
      /* 저장이 안 되어도 화면은 그대로 쓴다 */
    }
  }

  /* ------------------------------------------------------------ 유틸 */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function nfmt(n) {
    return Math.round(n).toLocaleString("ko-KR");
  }
  function won(s) {
    return "<b>" + esc(s) + "</b>";
  }
  const PERIODS = ["당일치기", "1박 2일", "2박 3일", "3박 4일", "4박 5일"];
  function periodLabel(n) {
    return PERIODS[n] || PERIODS[1];
  }
  function fmtDate(d, withYear) {
    const opt = { month: "long", day: "numeric", weekday: "short" };
    if (withYear) opt.year = "numeric";
    return new Intl.DateTimeFormat("ko-KR", opt).format(d);
  }
  function addDays(d, n) {
    const x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }
  function parseDate(s) {
    if (!s) return null;
    const p = s.split("-");
    if (p.length !== 3) return null;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  function dateRangeText() {
    const d = parseDate(S.date);
    if (!d) return "";
    if (S.nights === 0) return fmtDate(d);
    const end = addDays(d, S.nights);
    return fmtDate(d) + " ~ " + fmtDate(end);
  }
  function trip() {
    return getTrip(S.dest, S.region);
  }
  function destEmoji(name, region) {
    const t = DEST[name];
    if (t) return t.emoji;
    return region === "overseas" ? "🌏" : "📍";
  }

  /* ------------------------------------------------------- 출발 공항 */
  const AIRPORTS = [
    { i: "ICN", city: "인천", nm: "인천공항", intl: true },
    { i: "GMP", city: "김포", nm: "김포공항", intl: true },
    { i: "RSU", city: "여수", nm: "여수공항", intl: false },
    { i: "KWJ", city: "광주", nm: "광주공항", intl: false },
    { i: "PUS", city: "김해·부산", nm: "김해공항", intl: true },
    { i: "MWX", city: "무안", nm: "무안공항", intl: true },
    { i: "CJJ", city: "청주", nm: "청주공항", intl: true },
    { i: "TAE", city: "대구", nm: "대구공항", intl: true },
    { i: "CJU", city: "제주", nm: "제주공항", intl: false },
  ];
  const AIR = {};
  AIRPORTS.forEach((a) => {
    AIR[a.i] = a;
  });
  // 인원 칩 → 기본 인원 (누르면 이 숫자로 맞춰지고, −·+로 1~20명까지 고칠 수 있다)
  const PAX = { "혼자": 1, "2명": 2, "3~4명 가족": 4, "단체": 8 };
  const PAX_MIN = 1;
  const PAX_MAX = 20;
  const AUTO_AIR = { domestic: "RSU", overseas: "ICN" };

  function depCode() {
    if (AIR[S.airport]) return S.airport;
    return AUTO_AIR[S.region] || "RSU";
  }
  function depAP() {
    return AIR[depCode()] || AIRPORTS[0];
  }
  function paxCount() {
    const n = Number(S.pax) || PAX[S.people] || 2;
    return Math.max(PAX_MIN, Math.min(PAX_MAX, Math.round(n)));
  }
  function destAP(t) {
    return t && t.air ? t.air : null;
  }
  function codeOf(ap, kind) {
    if (!ap) return "";
    if (kind === "nav") return ap.nav || ap.i;
    return String(ap[kind] || ap.i).toLowerCase();
  }
  function ymd(d) {
    return (
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }
  function ymd8(d) {
    return ymd(d).replace(/-/g, "");
  }
  function yymmdd(d) {
    return ymd8(d).slice(2);
  }
  // 날짜를 안 골랐으면 2주 뒤 출발로 찾는다.
  // 항공권·숙소·차량이 모두 이 한 벌의 날짜를 같이 쓴다. (숙소는 체크인·체크아웃)
  function stayPlan() {
    const picked = parseDate(S.date);
    const inD = picked || addDays(new Date(), 14);
    const nights = Math.max(0, Number(S.nights) || 0);
    return {
      inD: inD,
      outD: addDays(inD, Math.max(nights, 1)),
      nights: nights,
      day: nights === 0,
      auto: !picked,
      pax: paxCount(),
    };
  }
  function flightPlan() {
    const sp = stayPlan();
    return { out: sp.inD, back: addDays(sp.inD, sp.nights), auto: sp.auto, pax: sp.pax };
  }
  function skyURL(a, b, p) {
    return (
      "https://www.skyscanner.co.kr/transport/flights/" + a + "/" + b + "/" +
      yymmdd(p.out) + "/" + yymmdd(p.back) + "/?adults=" + p.pax + "&cabinclass=economy"
    );
  }
  function navURL(a, b, p, intl) {
    return (
      "https://flight.naver.com/flights/" + (intl ? "international" : "domestic") + "/" +
      a + "-" + b + "-" + ymd8(p.out) + "/" + b + "-" + a + "-" + ymd8(p.back) +
      "?adult=" + p.pax + "&child=0&infant=0&fareType=" + (intl ? "Y" : "YC")
    );
  }
  function tripURL(a, b, p) {
    return (
      "https://kr.trip.com/flights/showfarefirst?dcity=" + a + "&acity=" + b +
      "&ddate=" + ymd(p.out) + "&rdate=" + ymd(p.back) +
      "&triptype=rt&class=y&quantity=" + p.pax + "&locale=ko-KR&curr=KRW"
    );
  }
  function linkHTML(l) {
    const u = typeof l.u === "function" ? l.u() : l.u;
    const tag = l.s === "date" ? "날짜 입력" : l.s ? "날짜·인원 입력" : "";
    return (
      '<a class="btn-link' + (l.p ? " primary" : "") + '" href="' + esc(u) +
      '" target="_blank" rel="noopener noreferrer">' + esc(l.t) +
      (tag ? '<span class="sync-tag">' + tag + "</span>" : "") +
      ' <span class="out">↗</span></a>'
    );
  }
  // 지금 고른 조건을 카드마다 같은 모양으로 보여 준다
  function condHTML(t) {
    const sp = stayPlan();
    const dateTxt = sp.day
      ? fmtDate(sp.inD) + " (당일치기)"
      : fmtDate(sp.inD) + " ~ " + fmtDate(sp.outD) + " · " + sp.nights + "박";
    return (
      '<div class="cond-row">' +
      '<span class="cond">🗓️ ' + esc(dateTxt) + "</span>" +
      '<span class="cond">👥 ' + sp.pax + "명</span>" +
      '<span class="cond">📍 ' + esc(S.dest) + "</span>" +
      "</div>" +
      (sp.auto
        ? '<p class="cond-note">날짜를 아직 안 골라서 <b>2주 뒤(' + esc(fmtDate(sp.inD)) +
          ")</b>로 맞췄어요. 날짜를 고르면 모든 카드가 한꺼번에 바뀌어요.</p>"
        : "")
    );
  }
  // 숙소는 날짜·인원·지역이 그대로 들어가는 사이트를 앞에 둔다 (부킹닷컴 → 야놀자)
  function hotelLinks() {
    return [
      L("부킹닷컴에서 " + S.dest + " 숙소 찾기", U.booking(S.dest), 1, 1),
      L("야놀자에서 " + S.dest + " 숙소 보기", U.yanolja(S.dest), 0, "date"),
    ];
  }
  // 티켓·관광지 사이트는 주소로 날짜를 못 넘기는 곳이 있어 한 줄 안내를 붙인다
  function needNote(s, links) {
    if (!/관광|티켓|패스/.test(s.L || "")) return false;
    return !links.some((l) => l.s);
  }
  function fx(v, t) {
    return typeof v === "function" ? v(t) : v;
  }
  function flightLinks(t, p) {
    const d = depAP();
    const da = destAP(t);
    if (!da) {
      return [L("스카이스캐너에서 항공권 찾기", U.skyFrom(d.i.toLowerCase(), p.pax), 1), L("네이버 항공권", U.nflight)];
    }
    return [
      L("스카이스캐너 최저가 보기", skyURL(codeOf(d, "sky"), codeOf(da, "sky"), p), 1, 1),
      L("네이버 항공권 최저가", navURL(d.i, codeOf(da, "nav"), p, t.region === "overseas"), 0, 1),
      L("트립닷컴 최저가", tripURL(codeOf(d, "trip"), codeOf(da, "trip"), p), 0, 1),
    ];
  }
  function airDesc(t) {
    const d = depAP();
    const da = destAP(t);
    if (!da) {
      return d.nm + "에서 가는 비행기를 먼저 찾아보세요. 여행지 공항 코드를 몰라서 출발 공항만 채워 두었어요.";
    }
    let s = "비행기로 " + (t.airTime || "1~2시간") + " 걸려요.";
    if (d.i === "RSU") s += " 광양에서 여수공항까지는 차로 40분이면 가요.";
    else if (d.i === "KWJ") s += " 광양에서 광주공항까지는 차로 1시간이면 가요.";
    else if (d.i === "MWX") s += " 무안공항까지는 차로 1시간 20분쯤 걸려요.";
    if (t.region === "overseas" && !d.intl) s += " 여기서는 해외로 가는 노선이 거의 없어요. 인천공항으로 바꾸는 걸 추천해요.";
    return s;
  }
  function airMetaHTML(t, p) {
    const d = depAP();
    const da = destAP(t);
    const sameDay = ymd(p.out) === ymd(p.back);
    const dateTxt = sameDay
      ? fmtDate(p.out) + " (당일치기)"
      : fmtDate(p.out) + " ~ " + fmtDate(p.back);
    let html =
      '<div class="cond-row"><span class="cond">🗓️ ' + esc(dateTxt) + "</span>" +
      '<span class="cond">👥 성인 ' + p.pax + "명</span>" +
      '<span class="cond">📍 ' + esc(S.dest) + "</span>";
    if (da) html += '<span class="cond">✈️ ' + d.i + " → " + esc(da.i) + "</span>";
    html += "</div>";
    if (p.auto) {
      html +=
        '<p class="cond-note">날짜를 아직 안 골라서 <b>2주 뒤(' + esc(fmtDate(p.out)) + ")</b>로 찾아 드려요. 날짜를 고르면 그 날짜로 바뀌어요.</p>";
    }
    return html;
  }
  function warnHTML() {
    const d = depAP();
    return (
      '<div class="warn-line"><b>' + esc(d.city) + "에서는 해외로 가는 비행기가 거의 없어요.</b>" +
      '인천공항으로 바꾸면 최저가를 제대로 찾을 수 있어요.' +
      '<br><button type="button" data-act="air" data-val="ICN">인천공항으로 바꾸기</button></div>'
    );
  }
  function airBody(t, s) {
    const p = flightPlan();
    return (
      '<p class="step-desc">' + esc(airDesc(t)) + "</p>" +
      airMetaHTML(t, p) +
      '<div class="tip">💡 <b>팁</b> · ' + esc(fx(s.tip, t)) + "</div>" +
      '<div class="cost-row"><span>예상 비용</span><b>' + esc(fx(s.cost, t)) + "</b></div>" +
      '<div class="links links-air">' + flightLinks(t, p).map(linkHTML).join("") + "</div>" +
      (t.region === "overseas" && !depAP().intl ? warnHTML() : "") +
      '<p class="flight-note">버튼을 누르면 <b>날짜·인원이 입력된 실시간 최저가 화면</b>이 바로 열려요. 값은 그날그날 달라져요.</p>'
    );
  }
  function driverLinks() {
    const q = S.dest + " 프라이빗 차량";
    return [
      L("클룩에서 기사 차량 찾기", U.klook(q), 1),
      L("마이리얼트립에서 찾기", U.mrt(q)),
      L("KKday에서 찾기", U.kkday(q)),
      L("공항 픽업만 필요하면", U.klook(S.dest + " 공항 픽업")),
    ];
  }
  function carBody(t, s) {
    const driver = S.car === "driver";
    const cond = condHTML(t);
    // 야놀자 렌터카 주소에는 대여일·반납일·인원이 들어가므로 배지를 붙인다
    const carLinks = s.links.map((l) => (typeof l.u === "function" ? Object.assign({}, l, { s: "date" }) : l));
    const seg =
      '<div class="mode-seg" role="group" aria-label="이동 방법">' +
      '<button class="mode-btn' + (driver ? "" : " is-on") + '" type="button" data-act="car" data-val="self" aria-pressed="' + (!driver) +
      '"><span class="m1">🚗 직접 운전</span><span class="m2">렌터카로 다니기</span></button>' +
      '<button class="mode-btn' + (driver ? " is-on" : "") + '" type="button" data-act="car" data-val="driver" aria-pressed="' + driver +
      '"><span class="m1">🧑‍✈️ 기사 포함 차량</span><span class="m2">프라이빗 밴</span></button>' +
      "</div>";
    if (driver) {
      return (
        seg +
        cond +
        '<p class="step-desc">운전 걱정 없이 현지 기사님이 공항 픽업부터 관광지까지 편하게 모셔다드려요. 가족·단체·해외여행에 특히 좋아요.</p>' +
        '<div class="tip">💡 <b>팁</b> · ' +
        esc(s.dtip || "예약할 때 인원과 시간을 먼저 정하면 값이 확 정해져요. 기사님이 한국말을 하는지도 확인하세요.") +
        "</div>" +
        '<div class="cost-row"><span>1일 예상 비용</span><b>' + esc(s.dcost || "1일 18~26만원 (차량·기사 포함)") + "</b></div>" +
        '<div class="links links-air">' + driverLinks().map(linkHTML).join("") + "</div>" +
        '<p class="flight-note">인원과 날짜를 넣고 찾으면 그 조건의 차량만 보여요. 공항 픽업만 필요하면 마지막 버튼을 누르세요.</p>' +
        '<p class="cond-note">이 사이트들은 날짜·인원을 사이트 안에서 한 번 더 고르게 돼 있어요. 위에 보이는 조건 그대로 넣으면 돼요.</p>'
      );
    }
    return (
      seg +
      cond +
      '<p class="step-desc">' + esc(fx(s.d, t)) + "</p>" +
      '<div class="tip">💡 <b>팁</b> · ' + esc(fx(s.tip, t)) + "</div>" +
      '<div class="cost-row"><span>예상 비용</span><b>' + esc(fx(s.cost, t)) + "</b></div>" +
      '<div class="links">' + carLinks.map(linkHTML).join("") + "</div>" +
      (t.region === "overseas"
        ? '<div class="idp-note">🪪 해외에서 운전하려면 <b>국제운전면허증</b>이 꼭 필요해요. 운전면허시험장에서 8,500원에 바로 만들어 줘요. 여권과 사진을 챙겨 가세요.</div>'
        : "")
    );
  }
  function airAltHTML(t) {
    const d = depAP();
    const da = destAP(t);
    if (!da) return "";
    if (da.i === d.i) {
      return (
        '<div class="air-alt"><b>✈️ 비행기는 필요 없어요</b><p>' + esc(d.city) + "에서 " + esc(d.city) +
        "로 가는 비행기는 없어요. 버스나 기차로 가는 게 훨씬 빠르고 싸요.</p></div>"
      );
    }
    const p = flightPlan();
    return (
      '<div class="air-alt"><b>✈️ 비행기로도 갈 수 있어요</b>' +
      "<p>" + esc(d.nm) + "(" + d.i + ") → " + esc(da.nm) + "(" + esc(da.i) + ")" +
      (t.airTime ? " · " + esc(t.airTime) : "") + "</p>" +
      '<p class="air-alt-sub">' + esc(t.airAltNote || "가까운 곳이라 기차·버스가 더 빠르고 쌀 수 있어요.") + "</p>" +
      '<a class="btn-link" href="' + esc(skyURL(codeOf(d, "sky"), codeOf(da, "sky"), p)) +
      '" target="_blank" rel="noopener noreferrer">스카이스캐너에서 비행기 값 보기 <span class="out">↗</span></a></div>'
    );
  }
  function stepHTML(t, s, i) {
    const ok = !!S.bookings[S.dest + "::" + i];
    const driver = !!s.mode && S.car === "driver";
    const label = driver ? "기사 포함 차량" : s.L;
    const da = destAP(t);
    let title;
    if (s.air) title = da ? depAP().nm + "(" + depAP().i + ") → " + da.nm + "(" + da.i + ")" : depAP().nm + "에서 출발하는 비행기";
    else if (driver) title = S.dest + "에서 기사님과 함께 다니기";
    else title = fx(s.h, t);
    let body;
    if (s.air) body = airBody(t, s);
    else if (s.mode) body = carBody(t, s);
    else {
      const hotel = s.L === "숙소";
      const links = hotel ? hotelLinks() : s.links;
      body =
        condHTML(t) +
        '<p class="step-desc">' + esc(fx(s.d, t)) + "</p>" +
        '<div class="tip">💡 <b>팁</b> · ' + esc(fx(s.tip, t)) + "</div>" +
        '<div class="cost-row"><span>예상 비용</span><b>' + esc(fx(s.cost, t)) + "</b></div>" +
        '<div class="links' + (hotel ? " links-air" : "") + '">' + links.map(linkHTML).join("") + "</div>" +
        (hotel && stayPlan().day
          ? '<p class="cond-note">당일치기라 잠은 안 자도 돼요. 그래도 보려면 1박(체크아웃 다음 날)으로 열어 드려요.</p>'
          : "") +
        (needNote(s, links)
          ? '<p class="cond-note">이 사이트는 날짜·인원을 사이트 안에서 한 번 더 고르게 돼 있어요. 위 조건 그대로 넣으면 돼요.</p>'
          : "") +
        (s.airAlt ? airAltHTML(t) : "");
    }
    return (
      '<article class="step-card' + (ok ? " is-done" : "") + '">' +
      '<div class="step-top"><span class="num">' + (i + 1) + "</span>" +
      '<div class="step-title"><small>' + esc(label) + "</small><h3>" + esc(title) + "</h3></div></div>" +
      body +
      '<button class="check' + (ok ? " is-on" : "") + '" type="button" data-act="book" data-i="' + i +
      '" aria-pressed="' + ok + '"><span class="box">✓</span>' + (ok ? "예약 완료 ✓" : "예약 완료로 체크하기") + "</button>" +
      "</article>"
    );
  }
  function renderAirs() {
    const grid = $("#airGrid");
    if (!grid) return;
    const cur = depCode();
    grid.innerHTML = AIRPORTS.map(function (a) {
      const on = a.i === cur;
      return (
        '<button class="air-chip' + (on ? " is-on" : "") + '" type="button" data-act="air" data-val="' + a.i +
        '" aria-pressed="' + on + '"><span class="cty">' + esc(a.city) + '</span><span class="cd">' + a.i + "</span></button>"
      );
    }).join("");
    const hint = $("#airHint");
    if (!hint) return;
    const d = depAP();
    const t = S.dest ? getTrip(S.dest, S.region) : null;
    const da = destAP(t);
    let html;
    if (!S.airport) {
      html =
        S.region === "overseas"
          ? "해외는 <b>인천공항</b> 출발이 제일 편해서 인천으로 맞춰 뒀어요. 무안·대구·청주에도 국제선이 있어요."
          : "<b>광양에서 가까운 여수공항</b>으로 맞춰 뒀어요. 다른 공항을 쓰려면 눌러 주세요.";
    } else {
      html = "<b>" + esc(d.nm) + "(" + d.i + ")</b>에서 출발하는 것으로 정했어요.";
    }
    if (S.region === "overseas" && !d.intl) {
      html +=
        ' <span class="hint-warn">여기서는 해외 노선이 거의 없어요.</span>' +
        '<button class="btn-mini" type="button" data-act="air" data-val="ICN">인천으로 바꾸기</button>';
    }
    if (S.dest && da && da.i === d.i) {
      html += ' <span class="hint-warn">' + esc(d.city) + "에서 " + esc(d.city) + "로 가는 비행기는 없어요.</span>";
    }
    hint.innerHTML = html;
  }

  /* ------------------------------------------------------- 준비물 목록 */
  function packItems(t) {
    const over = t.region === "overseas";
    const ko = (t.lang || "en") === "ja";
    const list = [
      { g: "꼭 챙겨요", id: "id", t: "신분증", s: "운전면허증이나 주민등록증" },
      { g: "꼭 챙겨요", id: "wallet", t: "지갑 · 카드", s: "현금은 조금만, 카드는 두 장" },
      { g: "꼭 챙겨요", id: "charger", t: "휴대폰 충전기", s: "" },
      { g: "꼭 챙겨요", id: "batt", t: "보조배터리", s: "비행기에는 기내 가방에 넣어요" },
      { g: "꼭 챙겨요", id: "med", t: "상비약", s: "소화제 · 두통약 · 밴드" },
      { g: "꼭 챙겨요", id: "cloth", t: "입을 옷 + 겉옷", s: "날씨 확인하고 한 겹 더" },
      { g: "꼭 챙겨요", id: "under", t: "속옷 · 양말", s: "하루치 + 여분 한 벌" },
      { g: "꼭 챙겨요", id: "wash", t: "세면도구", s: "칫솔 · 치약 · 손소독티슈" },
      { g: "있으면 좋아요", id: "umbrella", t: "우산 · 모자", s: "12월은 목도리도 좋아요" },
      { g: "있으면 좋아요", id: "bottle", t: "물병", s: "공항에서 물을 받아요" },
    ];
    if (S.nights >= 2) {
      list.push({ g: "있으면 좋아요", id: "laundry", t: "빨래 봉투", s: "입은 옷 따로 담기" });
      list.push({ g: "있으면 좋아요", id: "cable", t: "여분 충전 케이블", s: "" });
    }
    if (over) {
      list.unshift({ g: "해외라서 꼭", id: "passport", t: "여권", s: "6개월 이상 남아 있어야 해요" });
      list.push({ g: "해외라서 꼭", id: "passcopy", t: "여권 사본 · 사진", s: "폰에 사진으로 저장해 두기" });
      list.push({ g: "해외라서 꼭", id: "sim", t: "유심 · eSIM", s: "출발 전에 미리 준비하면 편해요" });
      list.push({ g: "해외라서 꼭", id: "money", t: "트래블카드 · 환전", s: "카드는 두 장으로 나눠 갖기" });
      list.push({ g: "해외라서 꼭", id: "ins", t: "해외여행자보험", s: "하루 1~2천원이면 가입돼요" });
      list.push({ g: "해외라서 꼭", id: "entry", t: "입국 신고 · 비자 확인", s: ko ? "일본은 Visit Japan Web 미리 등록" : "입국 신고서와 체류 일수를 확인해요" });
      if (ko) {
        list.push({ g: "있으면 좋아요", id: "plug", t: "돈 · 교통카드", s: "일본은 한국 플러그 그대로 써요" });
      } else {
        list.push({ g: "있으면 좋아요", id: "plug", t: "콘센트 어댑터", s: "둥근 2핀 모양이 필요할 수 있어요" });
      }
    }
    if (S.style === "휴양·힐링") {
      list.push({ g: "여행 스타일", id: "swim", t: "수영복 · 선크림", s: "물놀이 계획이 있으면" });
      list.push({ g: "여행 스타일", id: "sun", t: "선글라스", s: "" });
    }
    if (S.style === "맛집·관광") {
      list.push({ g: "여행 스타일", id: "shoe", t: "편한 운동화", s: "하루에 만 보는 걷게 돼요" });
      list.push({ g: "여행 스타일", id: "bag", t: "작은 가방", s: "지갑·폰만 들고 다니기" });
    }
    if (S.style === "액티비티") {
      list.push({ g: "여행 스타일", id: "sneak", t: "운동화 · 여벌 옷", s: "" });
      list.push({ g: "여행 스타일", id: "water", t: "방수팩", s: "물놀이·비 대비" });
    }
    if (S.people === "단체" || paxCount() >= 6) {
      list.push({ g: "여행 스타일", id: "group", t: "예약 확인증", s: "숙소·티켓을 한 곳에 모아 두기" });
      list.push({ g: "여행 스타일", id: "groupmed", t: "공용 상비약 · 물티슈", s: "" });
    }
    (S.packExtra[t.region] || []).forEach((t2, i) => {
      list.push({ g: "내가 추가한 것", id: "custom-" + i, t: t2, s: "", custom: true, idx: i });
    });
    return list;
  }

  /* --------------------------------------------------------- 진행률 */
  function bookingProgress() {
    let n = 0;
    for (let i = 0; i < 4; i++) if (S.bookings[S.dest + "::" + i]) n++;
    return n;
  }

  /* ------------------------------------------------------------ 렌더 */
  function renderAfterTripChange() {
    renderAirs();
    if (!S.generated) return;
    renderBook();
    renderPack();
    renderGo();
    renderHeader();
  }

  function renderDests() {
    const grid = $("#destGrid");
    if (!grid) return;
    const list = REGION_DESTS[S.region].slice();
    (S.custom || []).filter((n) => {
      const t = DEST[n];
      return t ? t.region === S.region : true;
    }).forEach((n) => {
      if (list.indexOf(n) < 0) list.push(n);
    });
    grid.innerHTML = list
      .map((name) => {
        const t = DEST[name];
        const emo = destEmoji(name, S.region);
        const tag = t ? t.tag : "내가 정한 여행지";
        const mine = !t;
        return (
          '<button class="dest-card' + (S.dest === name ? " is-on" : "") + (mine ? " is-mine" : "") +
          '" type="button" data-act="dest" data-val="' + esc(name) + '" aria-pressed="' + (S.dest === name) + '">' +
          '<span class="emo">' + emo + "</span>" +
          '<span class="nm">' + esc(name) + "</span>" +
          '<span class="tg">' + esc(tag) + "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  function renderPlanState() {
    $$("#regionSeg .seg-btn").forEach((b) => {
      const on = b.dataset.region === S.region;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on);
    });
    $$("#nightsRow .chip").forEach((b) => {
      const on = Number(b.dataset.val) === S.nights;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on);
    });
    $$("#peopleRow .chip").forEach((b) => {
      const on = PAX[b.dataset.val] === paxCount();
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on);
    });
    const paxNum = $("#paxNum");
    if (paxNum) paxNum.textContent = paxCount();
    const paxHint = $("#paxHint");
    if (paxHint) {
      paxHint.textContent =
        "지금 " + paxCount() + "명 기준으로 항공권·숙소·차량·티켓을 한꺼번에 찾아드려요";
    }
    const minus = $('[data-act="pax"][data-delta="-1"]');
    const plus = $('[data-act="pax"][data-delta="1"]');
    if (minus) minus.disabled = paxCount() <= PAX_MIN;
    if (plus) plus.disabled = paxCount() >= PAX_MAX;
    $$("#styleRow .chip").forEach((b) => {
      const on = b.dataset.val === S.style;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on);
    });
    const dIn = $("#dateIn");
    if (dIn && dIn.value !== S.date) dIn.value = S.date || "";
    const out = $("#dateOut");
    const txt = dateRangeText();
    if (out) {
      out.textContent = txt
        ? txt + " · " + periodLabel(S.nights)
        : "날짜를 고르면 며칠인지 알려드려요 (아직 안 정해도 괜찮아요)";
      out.classList.toggle("is-empty", !txt);
    }
  }

  function summaryHTML(t) {
    const meta = [];
    const dr = dateRangeText();
    if (dr) meta.push(dr);
    meta.push(periodLabel(S.nights), paxCount() + "명", S.style);
    return (
      '<div class="summary">' +
      '<div class="flag">' + destEmoji(S.dest, t.region) + "</div>" +
      '<div class="txt"><h3>' + esc(S.dest) + "</h3><p>" + esc(meta.join(" · ")) + "</p></div>" +
      '<button class="edit" type="button" data-act="tab" data-val="plan">바꾸기</button>' +
      "</div>"
    );
  }

  function emptyHTML(tabName, emoji, title, desc) {
    return (
      '<div class="card empty">' +
      '<div class="big">' + emoji + "</div>" +
      "<h3>" + title + "</h3>" +
      "<p>" + desc + "</p>" +
      '<button class="cta" type="button" data-act="tab" data-val="plan">✈️ 여행 만들러 가기</button>' +
      "</div>"
    );
  }

  function renderBook() {
    const box = $("#bookBody");
    if (!box) return;
    if (!S.generated || !S.dest) {
      box.innerHTML = emptyHTML("book", "🎫", "아직 여행이 없어요", "여행지를 고르고 코스를 만들면<br>예약할 것들을 순서대로 알려드려요.");
      return;
    }
    const t = trip();
    const done = bookingProgress();
    const pct = done * 25;
    const steps = t.steps.map((s, i) => stepHTML(t, s, i)).join("");

    const costItems = t.steps
      .map((s, i) => {
        const drv = !!s.mode && S.car === "driver";
        const lbl = drv ? "기사 포함 차량" : s.L;
        const val = drv ? s.dcost || "" : s.cost;
        return "<li><span>" + esc(lbl) + "</span><b>" + esc(String(val).split(" (")[0]) + "</b></li>";
      })
      .join("");

    box.innerHTML =
      summaryHTML(t) +
      '<div class="card progress-card">' +
      '<div class="progress-top"><h3>예약 진행률</h3><span class="pct">' + pct + "%</span></div>" +
      '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
      '<p class="progress-sub">4단계 중 <b>' + done + "단계</b> 끝났어요" +
      (done === 4 ? " · 이제 준비물만 챙기면 돼요 🎉" : "") + "</p></div>" +
      '<div class="cheer' + (done === 4 ? " is-on" : "") + '">🎉 예약 끝! 이제 <b>준비물</b> 탭에서 짐만 싸면 돼요.</div>' +
      '<div class="steps">' + steps + "</div>" +
      '<div class="card budget"><h3>총 예상 경비</h3><div class="amt">' + esc(t.budget.total) +
      '</div><ul>' + costItems + '</ul><p style="margin-top:10px;font-size:11.5px;color:#9fc0d8;line-height:1.5">' +
      esc(t.budget.note) + "</p></div>" +
      '<p class="fine">예약 버튼은 예약 사이트로 이동만 해요. 결제는 그 사이트에서 직접 해 주세요. 값은 그날그날 달라져서 위 금액은 어림값이에요.</p>';
  }

  function renderPack() {
    const box = $("#packBody");
    if (!box) return;
    if (!S.generated || !S.dest) {
      box.innerHTML = emptyHTML("pack", "✅", "준비물은 여행을 만들면 나와요", "국내인지 해외인지에 맞춰서<br>챙길 것만 골라 드려요.");
      return;
    }
    const t = trip();
    const items = packItems(t);
    const doneN = items.filter((it) => S.packs[S.dest + "::" + it.id]).length;
    const groups = {};
    items.forEach((it) => {
      (groups[it.g] = groups[it.g] || []).push(it);
    });
    let html =
      summaryHTML(t) +
      '<div class="card progress-card">' +
      '<div class="progress-top"><h3>준비물</h3><span class="pct">' + doneN + "/" + items.length + "</span></div>" +
      '<div class="bar"><i style="width:' + Math.round((doneN / Math.max(items.length, 1)) * 100) + '%"></i></div>' +
      '<p class="progress-sub">' + (doneN === items.length ? "다 챙겼어요! 즐거운 여행 되세요 🎉" : "체크한 것만 다시 보면 돼요") + "</p></div>";

    Object.keys(groups).forEach((g) => {
      html +=
        '<div class="pack-group"><h3>' + esc(g) + "</h3><div class=\"pack-list\">" +
        groups[g]
          .map((it) => {
            const on = !!S.packs[S.dest + "::" + it.id];
            return (
              '<div class="pack-item' + (on ? " is-done" : "") + '">' +
              '<button class="pack-tap" type="button" data-act="pack" data-id="' + esc(it.id) +
              '" aria-pressed="' + on + '" style="display:flex;align-items:center;gap:11px;flex:1 1 auto;min-width:0;text-align:left;padding:0;background:none">' +
              '<span class="box">✓</span><span class="lbl">' + esc(it.t) +
              (it.s ? "<small>" + esc(it.s) + "</small>" : "") + "</span></button>" +
              (it.custom
                ? '<button class="del" type="button" data-act="packdel" data-idx="' + it.idx + '" aria-label="삭제">✕</button>'
                : "") +
              "</div>"
            );
          })
          .join("") +
        "</div></div>";
    });

    html +=
      '<div class="card"><div class="block-head" style="margin-bottom:10px"><div><h2 style="font-size:15px">직접 추가하기</h2>' +
      '<p>잊지 말아야 할 게 있으면 적어 두세요</p></div></div>' +
      '<div class="custom-row"><input id="packInput" placeholder="예: 아들 안경, 우유" maxlength="30" />' +
      '<button class="btn-ghost" type="button" data-act="packadd">추가</button></div></div>' +
      '<p class="fine" style="text-align:center"><button type="button" data-act="packreset" style="color:#7c8ea6;text-decoration:underline;font-size:11.5px;padding:8px">체크 모두 지우기</button></p>';

    box.innerHTML = html;
  }

  function renderGo() {
    const box = $("#goBody");
    if (!box) return;
    if (!S.generated || !S.dest) {
      box.innerHTML = emptyHTML("go", "🧭", "여행 중에 쓸 도우미예요", "여행을 만들면 그곳에 맞는<br>일정과 지도, 회화, 환율을 모아 드려요.");
      return;
    }
    const t = trip();
    const over = t.region === "overseas";
    const lang = LANG[t.lang] || LANG.en;
    const dayCount = S.nights + 1;
    const shown = t.days.slice(0, Math.max(1, dayCount));

    let days = shown
      .map((d) => {
        const items = d.items
          .map(
            (it) =>
              '<li class="' + (it.c || "") + '"><div class="t">' + esc(it.time) + '</div><div class="h">' +
              esc(it.h) + "</div>" + (it.d ? '<div class="d">' + esc(it.d) + "</div>" : "") + "</li>"
          )
          .join("");
        return (
          '<div class="day-card"><div class="day-head"><span class="day-badge">' + esc(d.t) + "</span><h3>" +
          esc(d.title) + "</h3></div><ul class=\"tl\">" + items + "</ul></div>"
        );
      })
      .join("");

    if (dayCount > t.days.length) {
      days +=
        '<div class="day-card" style="background:linear-gradient(135deg,#f7fcff,#f4fdf9)">' +
        '<div class="day-head"><span class="day-badge">' + (t.days.length + 1) + "일차~</span><h3>쉬는 날</h3></div>" +
        '<p class="step-desc">이 날은 아무것도 정하지 마세요. 바다 보고, 카페 가고, 낮잠 자면 그게 제일 좋은 여행이에요.</p></div>';
    }

    const emg = (t.emg || [])
      .map((e, i) => '<a href="tel:' + esc(e[1].replace(/[^0-9+]/g, "")) + '"><span>' + esc(e[0]) + "</span><b>" + esc(e[1]) + "</b></a>")
      .join("");

    const tool2 = over
      ? '<div class="tool"><h4>🗣️ 번역</h4><p>' + esc(lang.name) + '로 말해요</p><div class="row">' +
        '<a class="mini mint" href="' + esc(U.papago(lang.code)) + '" target="_blank" rel="noopener noreferrer">파파고 열기</a>' +
        '<button class="mini" type="button" data-act="phrases">자주 쓰는 말 보기</button>' +
        '</div></div>'
      : '<div class="tool"><h4>🌤️ 날씨</h4><p>나가기 전에 한 번 확인해요</p><div class="row">' +
        '<a class="mini sky" href="https://search.naver.com/search.naver?where=nexearch&amp;query=' + enc(t.mapQuery + ' 날씨') + '" target="_blank" rel="noopener noreferrer">오늘 날씨 보기</a>' +
        '<a class="mini" href="https://www.weather.go.kr/w/index.do" target="_blank" rel="noopener noreferrer">기상청</a>' +
        '</div></div>';

    const phraseCard = over
      ? '<div class="card phrases-card" id="phrasesCard" style="display:none">' +
        '<div class="block-head" style="margin-bottom:6px"><div><h2 style="font-size:15px">' + esc(lang.name) + ' 한마디</h2>' +
        '<p>이 다섯 개만 알아도 다녀요</p></div></div><div class="phrases">' +
        lang.phrases
          .map(function (p) {
            return '<div class="phrase"><span class="ko">' + esc(p[0]) + '</span><span class="lo"><b>' + esc(p[1]) +
              '</b><small>' + esc(p[2]) + '</small></span></div>';
          })
          .join('') +
        '</div></div>'
      : '';

    box.innerHTML =
      summaryHTML(t) +
      '<div class="card" style="padding:14px 16px;background:linear-gradient(120deg,#eef9ff,#f2fdfa);border-color:#d9f0fa">' +
      '<p style="font-size:13px;line-height:1.6;color:#2c5877;word-break:keep-all"><b>' + esc(S.dest) + "</b>는 " +
      esc((t.budget && t.budget.total) || "") + "이면 다녀올 수 있어요. 아래 순서대로만 움직이면 돼요.</p></div>" +
      '<div class="days">' + days + "</div>" +
      '<div class="tools">' +
      '<div class="tool"><h4>🗺️ 길찾기</h4><p>지도 앱이 바로 열려요</p><div class="row">' +
      '<a class="mini sky" href="' + esc(U.nmap(t.mapQuery)) + '" target="_blank" rel="noopener noreferrer">네이버 지도</a>' +
      '<a class="mini" href="' + esc(U.gmap(t.mapQuery)) + '" target="_blank" rel="noopener noreferrer">구글 지도</a>' +
      '</div></div>' +
      tool2 +
      '</div>' +
      phraseCard +
      renderConv(t) +
      '<div class="card"><div class="block-head" style="margin-bottom:10px"><div><h2 style="font-size:15px">☎️ 긴급 연락</h2>' +
      "<p>급할 때 이 번호를 누르면 바로 걸려요</p></div></div>" +
      '<div class="emg">' + emg +
      '<a href="tel:+82232100404"><span>영사콜센터 (24시간)</span><b>02-3210-0404</b></a></div></div>' +
      '<p class="fine" style="text-align:center">일정과 비용은 어림값이에요. 문 여는 시간은 그날 확인해 주세요.</p>';
  }

  function rateOf(code) {
    return RATE[code] || RATE0[code] || 1;
  }

  function renderConv(t) {
    const def = t.currency && CUR[t.currency] ? t.currency : "USD";
    if (!convCur) convCur = def;
    const code = convCur;
    const c = CUR[code];
    const rate = rateOf(code);
    const curAmt = convKrw / rate;
    return (
      '<div class="card conv">' +
      '<div class="block-head" style="margin-bottom:10px"><div><h2 style="font-size:15px">💱 환율 계산기</h2>' +
      "<p>가격표를 보고 바로 원화로 바꿔요</p></div></div>" +
      '<div class="cur-chips">' +
      Object.keys(CUR)
        .map(
          (k) =>
            '<button class="chip' + (k === code ? " is-on" : "") + '" type="button" data-act="cur" data-val="' + k +
            '" aria-pressed="' + (k === code) + '">' + CUR[k].unit + " " + CUR[k].name + "</button>"
        )
        .join("") +
      "</div>" +
      '<div class="conv-fields">' +
      '<div class="conv-field"><span class="unit">원화</span><input id="krwIn" type="text" inputmode="numeric" value="' +
      nfmt(convKrw) + '" aria-label="원화 금액" /></div>' +
      '<div class="conv-field"><span class="unit">' + esc(c.sym) + '</span><input id="curIn" type="text" inputmode="decimal" value="' +
      (c.dec === 0 ? nfmt(curAmt) : String(Math.round(curAmt * 100) / 100)) + '" aria-label="현지 금액" /></div>' +
      "</div>" +
      '<p class="rate-note">1' + esc(c.sym) + " = <b>" + (rate < 1 ? rate.toFixed(4) : rate.toFixed(2)) + "원</b> · " +
      esc(rateDate) + " 기준이에요. 실제 카드 값은 수수료가 조금 붙어요.</p>" +
      "</div>"
    );
  }

  function renderHeader() {
    const chip = $("#tripChip");
    if (!chip) return;
    if (S.generated && S.dest) {
      chip.classList.add("is-on");
      chip.innerHTML = "<span>" + destEmoji(S.dest, S.region) + " " + esc(S.dest) + " · " + esc(periodLabel(S.nights)) + "</span>";
    } else {
      chip.classList.remove("is-on");
      chip.innerHTML = "";
    }
  }

  function renderTabs() {
    document.body.dataset.tab = S.tab || "plan";
    $$(".tab").forEach((b) => {
      const on = b.dataset.tab === S.tab;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on);
      const id = b.dataset.tab;
      b.classList.toggle("has-new", !!S.seen && S.seen[id] === false);
    });
    $$(".panel").forEach((p) => {
      p.classList.toggle("is-on", p.dataset.panel === S.tab);
    });
  }

  function renderAll() {
    renderDests();
    renderAirs();
    renderPlanState();
    renderBook();
    renderPack();
    renderGo();
    renderHeader();
    renderTabs();
  }

  /* ------------------------------------------------------------ 탭 이동 */
  function goTab(name, opts) {
    if (["plan", "book", "pack", "go"].indexOf(name) < 0) return;
    S.tab = name;
    if (S.seen) S.seen[name] = true;
    save();
    document.body.dataset.tab = name;
    renderTabs();
    const panel = $('.panel[data-panel="' + name + '"]');
    if (panel) {
      window.scrollTo({ top: 0, behavior: (opts && opts.smooth) ? "smooth" : "auto" });
    }
    if (location.hash !== "#" + name && !(opts && opts.noHash)) {
      try {
        history.replaceState(null, "", "#" + name);
      } catch (e) {}
    }
  }

  /* -------------------------------------------------------------- 토스트 */
  let toastTimer = null;
  function toast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), 2600);
  }

  /* ------------------------------------------------------------- 만들기 */
  function makeCourse() {
    const typed = ($("#customDest") && $("#customDest").value || "").trim();
    if (typed && !S.dest) {
      const name = typed.slice(0, 20);
      if (!DEST[name] && (S.custom || []).indexOf(name) < 0) S.custom = (S.custom || []).concat([name]);
      S.dest = name;
      if ($("#customDest")) $("#customDest").value = "";
    }
    if (!S.dest) {
      toast("여행지를 먼저 골라 주세요 ✈️");
      const grid = $("#destGrid");
      if (grid && grid.scrollIntoView) grid.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    S.generated = true;
    S.seen = { plan: true, book: false, pack: false, go: false };
    save();
    renderBook();
    renderPack();
    renderGo();
    renderHeader();
    goTab("book", { smooth: true });
    toast("코스 완성! 순서대로 하나씩 하면 돼요 🎫");
  }

  /* --------------------------------------------------------- 이벤트 처리 */
  document.addEventListener("click", function (e) {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;

    if (act === "tab") {
      goTab(el.dataset.val || el.dataset.tab, { smooth: true });
      return;
    }
    if (act === "region") {
      S.region = el.dataset.region;
      if (S.dest) {
        const known = DEST[S.dest];
        if (known && known.region !== S.region) S.dest = "";
        else if (!known && (S.custom || []).indexOf(S.dest) < 0) S.dest = "";
      }
      save();
      renderDests();
      renderPlanState();
      renderAfterTripChange();
      return;
    }
    if (act === "dest") {
      S.dest = el.dataset.val;
      convCur = "";
      save();
      renderDests();
      renderHeader();
      renderAfterTripChange();
      return;
    }
    if (act === "air") {
      S.airport = el.dataset.val;
      save();
      renderAirs();
      renderAfterTripChange();
      toast(depAP().nm + "에서 출발로 바꿨어요 ✈️");
      return;
    }
    if (act === "car") {
      S.car = el.dataset.val === "driver" ? "driver" : "self";
      save();
      const sy = window.scrollY;
      renderBook();
      window.scrollTo(0, sy);
      return;
    }
    if (act === "nights") {
      S.nights = Number(el.dataset.val);
      save();
      renderPlanState();
      renderAfterTripChange();
      return;
    }
    if (act === "people") {
      S.people = el.dataset.val;
      S.pax = PAX[S.people] || paxCount();
      save();
      renderPlanState();
      renderAfterTripChange();
      return;
    }
    if (act === "pax") {
      const d = Number(el.dataset.delta) || 0;
      S.pax = Math.max(PAX_MIN, Math.min(PAX_MAX, paxCount() + d));
      const match = Object.keys(PAX).filter((k) => PAX[k] === S.pax)[0];
      if (match) S.people = match;
      save();
      renderPlanState();
      renderAfterTripChange();
      return;
    }
    if (act === "style") {
      S.style = el.dataset.val;
      save();
      renderPlanState();
      renderAfterTripChange();
      return;
    }
    if (act === "book") {
      const i = el.dataset.i;
      const k = S.dest + "::" + i;
      S.bookings[k] = !S.bookings[k];
      save();
      renderBook();
      if (S.bookings[k]) toast("좋아요! " + (Number(i) + 1) + "단계 완료 ✓");
      return;
    }
    if (act === "pack") {
      const k = S.dest + "::" + el.dataset.id;
      S.packs[k] = !S.packs[k];
      save();
      const wasOn = S.packs[k];
      const scrollY = window.scrollY;
      renderPack();
      window.scrollTo(0, scrollY);
      return;
    }
    if (act === "packdel") {
      const idx = Number(el.dataset.idx);
      S.packExtra[S.region].splice(idx, 1);
      save();
      renderPack();
      return;
    }
    if (act === "packadd") {
      const inp = $("#packInput");
      const v = (inp && inp.value || "").trim();
      if (!v) {
        toast("챙길 것을 적어 주세요");
        if (inp) inp.focus();
        return;
      }
      S.packExtra[S.region] = (S.packExtra[S.region] || []).concat([v.slice(0, 30)]);
      save();
      renderPack();
      toast("준비물에 넣었어요 ✅");
      return;
    }
    if (act === "packreset") {
      Object.keys(S.packs).forEach((k) => {
        if (k.indexOf(S.dest + "::") === 0) delete S.packs[k];
      });
      save();
      renderPack();
      toast("체크를 모두 지웠어요");
      return;
    }
    if (act === "cur") {
      convCur = el.dataset.val;
      const t = trip();
      const card = $("#goBody");
      if (card) {
        const convEl = card.querySelector(".conv");
        if (convEl) convEl.outerHTML = renderConv(t);
      }
      return;
    }
    if (act === "phrases") {
      const p = $("#phrasesCard");
      if (p) {
        const open = p.style.display !== "none";
        p.style.display = open ? "none" : "block";
        el.textContent = open ? "자주 쓰는 말 보기" : "접기";
        if (!open) p.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      return;
    }
  });

  // 직접 입력 여행지 넣기
  document.addEventListener("keydown", function (e) {
    if (e.target && e.target.id === "customDest" && e.key === "Enter") {
      e.preventDefault();
      addCustom();
    }
    if (e.target && e.target.id === "packInput" && e.key === "Enter") {
      e.preventDefault();
      const b = document.querySelector('[data-act="packadd"]');
      if (b) b.click();
    }
  });

  function addCustom() {
    const inp = $("#customDest");
    const v = (inp && inp.value || "").trim();
    if (!v) {
      toast("가고 싶은 곳 이름을 적어 주세요");
      return;
    }
    const name = v.slice(0, 20);
    if (!DEST[name] && (S.custom || []).indexOf(name) < 0) {
      S.custom = (S.custom || []).concat([name]);
    }
    S.dest = name;
    convCur = "";
    save();
    renderDests();
    renderHeader();
    renderAfterTripChange();
    if (inp) inp.value = "";
    toast(name + " 골랐어요 ✨");
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest("#customAdd")) addCustom();
    if (e.target.closest("#makeBtn")) makeCourse();
  });

  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "dateIn") {
      S.date = e.target.value;
      save();
      renderPlanState();
      renderAfterTripChange();
    }
  });

  // 환율 입력 (양방향)
  document.addEventListener("input", function (e) {
    if (!e.target) return;
    if (e.target.id === "krwIn") {
      const raw = e.target.value.replace(/[^0-9]/g, "");
      convKrw = Number(raw || 0);
      const rate = rateOf(convCur);
      const c = CUR[convCur];
      const curIn = $("#curIn");
      if (curIn) {
        const v = convKrw / rate;
        curIn.value = c.dec === 0 ? nfmt(v) : String(Math.round(v * 100) / 100);
      }
    }
    if (e.target.id === "curIn") {
      const raw = e.target.value.replace(/[^0-9.]/g, "");
      const v = Number(raw || 0);
      const rate = rateOf(convCur);
      convKrw = v * rate;
      const krwIn = $("#krwIn");
      if (krwIn) krwIn.value = nfmt(convKrw);
    }
  });

  document.addEventListener("blur", function (e) {
    if (e.target && e.target.id === "krwIn") {
      e.target.value = nfmt(convKrw);
    }
  }, true);

  // 탭 해시로 바로 열기
  window.addEventListener("hashchange", function () {
    const h = (location.hash || "").replace("#", "");
    if (["plan", "book", "pack", "go"].indexOf(h) >= 0 && h !== S.tab) {
      S.tab = h;
      if (S.seen) S.seen[h] = true;
      save();
      renderTabs();
    }
  });

  /* ------------------------------------------------------------- 시작 */
  function init() {
    const h = (location.hash || "").replace("#", "");
    S.tab = ["plan", "book", "pack", "go"].indexOf(h) >= 0 ? h : "plan";
    if (S.tab !== "plan" && (!S.generated || !S.dest)) S.tab = "plan";
    if (S.seen) S.seen[S.tab] = true;
    const dIn = $("#dateIn");
    if (dIn) {
      const t = new Date();
      dIn.min = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
    }
    renderAll();
    goTab(S.tab, { noHash: true });

    // 실시간 환율 (안 되면 내장 값 그대로)
    try {
      fetch("https://open.er-api.com/v6/latest/KRW", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (!d || d.result !== "success" || !d.rates) return;
          ["JPY", "USD", "VND", "THB"].forEach((k) => {
            if (d.rates[k]) RATE[k] = 1 / d.rates[k];
          });
          if (d.time_last_update_utc) {
            const dt = new Date(d.time_last_update_utc);
            if (!isNaN(dt.getTime())) {
              rateDate = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric" }).format(dt);
            }
          }
          const convEl = document.querySelector("#goBody .conv");
          if (convEl && S.generated) convEl.outerHTML = renderConv(trip());
        })
        .catch(function () {});
    } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
