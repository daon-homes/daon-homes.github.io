/* ==========================================================================
   BK TRAVEL · v151 — 🗺️ 공식 관광지도
   · v170 — 🇰🇷 국내에 속초·태안 추가(국내 6곳 · 모두 28개 도시),
             고른 여행지·직접 입력한 도시로 바로 열어 주는 연동(BK_OPEN_OFFICIAL_MAP)
   --------------------------------------------------------------------------
   · 국내·일본·동남아·중국·유럽 5개 권역, 26개 도시의 "공식" 관광지도를 한 창에 모았다.
     (도시 관광청·관광공사가 만든 지도만 넣었다 — 블로그·카페 지도는 넣지 않는다)
   · 각 도시 카드에 한국어 제목 · 핵심 명소 번호 · 교통 한눈에 보기를 함께 적어,
     바깥 페이지에 들어가지 않아도 앱 안에서 바로 읽을 수 있게 했다.
   · 영문으로만 된 공식 페이지에는 [한글로 번역해서 열기] 단추를 같이 둔다.
   · 기존 화면(6단계·가이드맨·모임방)은 건드리지 않고, 창 하나만 더 붙인다.
     창은 앱이 쓰는 .rm-modal 규칙을 그대로 써서 폰 뒤로가기로 닫힌다.
   ========================================================================== */
(function () {
  "use strict";

  var AREAS = [
    { id: "domestic", nm: "국내", em: "🇰🇷" },
    { id: "japan", nm: "일본", em: "🇯🇵" },
    { id: "sea", nm: "동남아", em: "🌴" },
    { id: "china", nm: "중국", em: "🇨🇳" },
    { id: "europe", nm: "유럽", em: "🇪🇺" },
  ];

  /* kind: "ko" = 한국어 자료, "en" = 영문 자료(한글 번역 단추 함께) */
  var CITIES = [
    /* ------------------------------- 🇰🇷 국내 ------------------------------- */
    {
      nm: "제주도", area: "domestic", kind: "ko",
      src: "비짓제주 · 제주관광공사",
      url: "https://www.visitjeju.net/map/JEJU_MAP_KOREAN.pdf",
      note: "제주 전체 관광지도 PDF 한 장 (약 4MB) — 한국어로 된 공식 지도예요.",
      spots: [
        ["성산일출봉", "일출 명소 · 유네스코 자연유산"],
        ["우도", "배로 15분, 섬 한 바퀴 자전거"],
        ["한라산 국립공원", "성판악·어리목 코스"],
        ["협재·곽지 해변", "에메랄드 바다와 노을"],
        ["주상절리대", "대포 해안 육각 돌기둥"],
        ["동문시장·올레시장", "고기국수·야시장 먹거리"],
      ],
      move: [
        "✈️ 공항→제주시 시내: 차로 15분 — 공항이 시내와 아주 가까워요",
        "🚗 섬 안은 렌터카가 가장 편해요 (공항 바로 옆에 렌터카하우스가 있어요)",
        "🚌 버스: 급행 101번(동쪽)·102번(서쪽)으로 섬을 한 바퀴 돌 수 있어요",
      ],
    },
    {
      nm: "부산", area: "domestic", kind: "ko",
      src: "부산광역시 · 부산관광공사 (Visit Busan)",
      url: "https://www.visitbusan.net/kr/board/list.do?boardId=BBS_0000007&categoryCode1=L01&menuCd=DOM_000000203001000000",
      note: "부산 공식 가이드북·지도 모음 — 한국어 PDF를 골라 받을 수 있어요.",
      spots: [
        ["해운대해수욕장", "해변·달맞이길·블루라인파크"],
        ["감천문화마을", "산복도로 골목 사진"],
        ["흰여울문화마을", "영도 바다 절벽 산책"],
        ["광안리·광안대교", "밤 야경 명소"],
        ["국제시장·자갈치시장", "씨앗호떡·회"],
        ["용궁사", "바다 위 사찰"],
      ],
      move: [
        "✈️ 김해공항→시내: 택시·공항버스로 30~40분 (지하철은 김해경전철→3호선→2호선 환승)",
        "🚇 시내는 도시철도 1~4호선+동해선 — 해운대·광안리·서면은 20~30분",
        "🗺️ 관광지가 넓게 흩어져 있어 하루에 2~3곳으로 묶는 게 좋아요",
      ],
    },
    {
      nm: "강릉", area: "domestic", kind: "ko",
      src: "강릉시 관광포털",
      url: "http://www.gn.go.kr/tour/prog/prManage/sub04_04_01/list.do",
      note: "강릉시 공식 관광 홍보물 — 관광안내지도·리플릿을 내려받거나 신청할 수 있어요.",
      spots: [
        ["경포해변·경포호", "호수와 바다가 나란한 산책길"],
        ["안목해변 커피거리", "바다 보며 커피 한 잔"],
        ["오죽헌·선교장", "옛집·정원"],
        ["정동진", "일출과 바다 기찻길"],
        ["강릉 중앙시장", "초당순두부·커피빵"],
        ["대관령 삼양목장", "차로 40분, 초원 풍경"],
      ],
      move: [
        "🚄 KTX 강릉선: 서울 청량리→강릉 약 2시간",
        "🚌 강릉역·터미널에서 경포·안목까지 시내버스 10~20분",
        "🚶 중앙시장·월화거리·강문은 걸어서 이어져요",
      ],
    },
    {
      nm: "여수", area: "domestic", kind: "ko",
      src: "여수시 관광문화",
      url: "https://www.yeosu.go.kr/tour/information/tour_book",
      note: "여수시 공식 관광 안내책자·지도 — 파일로 보거나 신청할 수 있어요.",
      spots: [
        ["오동도", "동백섬 산책 · 여수 대표 명소"],
        ["여수 밤바다", "돌산대교 야경 · 낭만포차"],
        ["향일암", "일출 보는 암자"],
        ["돌산시장·갓김치", "돌산 갓김치와 서대회"],
        ["여수엑스포·아쿠아리움", "바다 전망과 실내 관광"],
        ["낭도·금오도", "여객선으로 30~60분, 섬 여행"],
      ],
      move: [
        "🚄 KTX: 서울 용산→여수엑스포 약 3시간",
        "🚌 여수엑스포역에서 오동도·돌산 방면 시내버스 15~30분",
        "⛴️ 낭도·금오도는 여수여객선터미널에서 배로 30~60분",
      ],
    },
    {
      nm: "속초", area: "domestic", kind: "ko",
      src: "속초시 관광과 · 속초관광 (sokcho.go.kr/ct/tour)",
      url: "https://www.sokcho.go.kr/ct/tour/tour_guide/pr_material",
      note: "속초시 공식 관광안내지도(한국어·영어 PDF)와 관광가이드북 — 지도홍보물 코너에서 내려받거나 바로 볼 수 있어요.",
      spots: [
        ["설악산 국립공원(권금성 케이블카)", "케이블카로 오르는 권금성 전망"],
        ["속초해수욕장", "동해 백사장 · 해변 산책길"],
        ["아바이마을 · 갯배", "손으로 끄는 갯배 체험과 함경도 음식"],
        ["속초관광수산시장", "닭강정·오징어순대·아바이순대"],
        ["영금정 · 등대전망대", "동해 일출과 바다 전망"],
        ["청초호 · 엑스포타워", "호수 산책과 엑스포타워 전망대"],
      ],
      move: [
        "🚌 서울(동서울)→속초 고속버스: 약 2시간 20분",
        "🚗 서울→속초: 동홍천~양양 고속도로로 약 2시간 30분",
        "🚶 속초해수욕장·아바이마을·관광수산시장·영금정은 걸어서 이어져요",
        "🚕 설악산(소공원)·대포항은 시내에서 차로 20~30분",
      ],
    },
    {
      nm: "태안", area: "domestic", kind: "ko",
      src: "태안군청 · 태안 오감관광",
      url: "https://www.taean.go.kr/tour/sub06_01.do",
      note: "태안군 공식 관광지도 내려받기 — 권역형·테마형 관광지도와 노을지도, 가이드북 PDF가 있어요.",
      spots: [
        ["꽃지해수욕장", "할미·할아비 바위와 서해 낙조"],
        ["안면도 자연휴양림", "소나무 숲 · 안면도 한 바퀴"],
        ["만리포해수욕장", "서해 대표 해변 · 해양체험"],
        ["천리포수목원", "세계적 수목원 정원 산책"],
        ["신두리 해안사구", "천연기념물 사구와 해안 산책로"],
        ["백사장항", "해수욕장과 어항, 낙조 명소"],
      ],
      move: [
        "🚌 서울(센트럴시티)→태안 시외버스: 약 2시간 30분~3시간",
        "🚗 서해안고속도로 서산IC·태안IC에서 태안읍까지 약 20~30분",
        "🚗 태안읍→만리포 30분 · 꽃지(안면도) 40분 · 신두리 30분",
        "🚶 해수욕장과 어항은 걸어서 이어져요",
      ],
    },

    /* ------------------------------- 🇯🇵 일본 ------------------------------- */
    {
      nm: "도쿄", area: "japan", kind: "ko",
      src: "도쿄도 · 도쿄관광재단 (GOTOKYO)",
      url: "https://www.gotokyo.org/book/ko/list/1132/",
      note: "도쿄 관광 디지털 팸플릿 — 한국어 지도·가이드북을 바로 볼 수 있어요.",
      spots: [
        ["센소지·아사쿠사", "도쿄에서 가장 오래된 절"],
        ["시부야 스크램블·미야시타파크", "교차로와 옥상 전망"],
        ["신주쿠 가부키초·도청 전망대", "무료 전망대(도청 45층)"],
        ["메이지신궁·오모테산도", "숲길 산책과 쇼핑"],
        ["도쿄 스카이트리·도쿄타워", "두 개 중 하나만 골라도 좋아요"],
        ["우에노·아메요코", "시장 골목과 공원"],
      ],
      move: [
        "✈️ 나리타→시내: 스카이라이너(게이세이) 40분 / 하네다→시내: 모노레일·게이큐 20~30분",
        "🚇 시내는 JR 야마노테선+지하철 — 교통카드(Suica·PASMO) 하나면 다 돼요",
        "🚶 명소는 역에서 걸어서 10~15분 거리가 많아요",
      ],
    },
    {
      nm: "오사카", area: "japan", kind: "ko",
      src: "오사카관광국 (OSAKA-INFO)",
      url: "https://osaka-info.jp/ko/information/area-map-download/",
      note: "오사카 관광 지도 — 한국어 지도 PDF를 내려받을 수 있어요.",
      spots: [
        ["오사카성", "해자·공원 산책"],
        ["도톤보리", "글리코 간판·타코야키"],
        ["신세카이·츠텐카쿠", "복고 골목과 쿠시카츠"],
        ["구로몬 시장", "회·과일 먹거리"],
        ["유니버설 스튜디오 재팬", "하루 종일 테마파크"],
        ["우메다 공중정원", "빌딩 위 전망"],
      ],
      move: [
        "✈️ 간사이공항→난바: 난카이 라피트 38분 / 신오사카: JR 하루카 50분",
        "🚇 시내는 지하철 미도스지선이 중심 — 우메다·신사이바시·도톤보리가 한 줄로 이어져요",
        "🎫 하루에 3곳 이상 다니면 오사카 주유패스가 이득이에요",
      ],
    },
    {
      nm: "후쿠오카", area: "japan", kind: "ko",
      src: "후쿠오카시 (FUKUOKA CITY Official Tourist Guide)",
      url: "https://gofukuoka.jp/ko/about/guide",
      note: "후쿠오카시 공식 지역 가이드·지도 — 한국어 자료예요.",
      spots: [
        ["하카타역·캐널시티", "하카타 중심 상점가"],
        ["텐진 지하가", "비 안 맞고 쇼핑"],
        ["나카스 야타이", "강변 포장마차"],
        ["오호리 공원", "호수 한 바퀴 산책"],
        ["다자이후 텐만구", "전철로 30분, 참배길"],
        ["모모치 해변·후쿠오카 타워", "바다와 시내 전망"],
      ],
      move: [
        "✈️ 공항→하카타: 지하철 공항선으로 5분 — 시내에서 가장 가까운 공항이에요",
        "🚇 지하철 3개 노선 — 하카타·텐진·나카스는 5~10분",
        "🚌 100엔 순환버스로 하카타·텐진·캐널시티를 돌 수 있어요",
      ],
    },
    {
      nm: "오키나와", area: "japan", kind: "ko",
      src: "일본정부관광국 (JNTO) e-가이드북",
      url: "https://www.japan.travel/ko/kr/ebook/",
      note: "일본 전국 e-가이드북 — 오키나와 편 지도·가이드북을 한국어로 볼 수 있어요.",
      spots: [
        ["슈리성", "류큐 왕국의 성"],
        ["국제거리(고쿠사이도리)", "나하 중심 먹자·쇼핑"],
        ["추라우미 수족관", "차로 2시간, 고래상어"],
        ["만좌모(마에다 곶)", "동해 절벽 전망"],
        ["아메리칸 빌리지", "미국 마을 분위기"],
        ["오키나와 월드", "류큐 마을 재현"],
      ],
      move: [
        "✈️ 나하공항→시내: 유이레일(모노레일) 15분",
        "🚗 시내 밖은 렌터카가 사실상 필수 — 버스는 노선이 적고 배차가 길어요",
        "🏨 렌터카 없이 다니려면 나하 시내 숙소를 잡는 게 좋아요",
      ],
    },
    {
      nm: "삿포로", area: "japan", kind: "ko",
      src: "삿포로시 (Welcome to Sapporo)",
      url: "https://www.sapporo.travel/ko/info/about/map/",
      note: "삿포로시 공식 지도 — 한국어 관광 지도를 내려받을 수 있어요.",
      spots: [
        ["오도리 공원", "2월 눈축제 회장"],
        ["스스키노", "라멘 요코초·야키토리"],
        ["삿포로 시계탑·구청사", "시내 도보 코스"],
        ["모이와산 전망대", "시내 야경 한눈에"],
        ["오타루 운하", "JR로 30분, 반나절 코스"],
        ["조잔케이 온천", "버스로 50분, 노천탕"],
      ],
      move: [
        "✈️ 신치토세공항→삿포로역: JR 쾌속 에어포트 37분",
        "🚇 시내는 지하철 3개 노선 — 오도리·스스키노·삿포로역은 걸어서도 이어져요",
        "🚌 오타루·조잔케이는 JR·버스로 30~50분",
      ],
    },
  ];

  /* 동남아·중국·유럽은 아래에 이어 붙인다 (같은 모양) */
  var MORE = [
    /* ------------------------------ 🌴 동남아 ------------------------------ */
    {
      nm: "다낭", area: "sea", kind: "ko",
      src: "베트남 국가관광청 (Vietnam Tourism)",
      url: "https://www.vietnamtourism.com/ko/maps/da-nang",
      note: "다낭 지도 (한국어) — 해변·용다리·선짜반도까지 한 장에 담았어요.",
      spots: [
        ["미케 비치", "다낭 대표 해변"],
        ["한강 용다리", "주말 밤 불꽃쇼"],
        ["오행산(마블마운틴)", "동굴 사원과 전망"],
        ["바나힐·골든브리지", "케이블카와 손바닥 다리"],
        ["한시장·콩시장", "쇼핑과 로컬 먹거리"],
        ["호이안", "차로 30분, 옛 거리 야경"],
      ],
      move: [
        "✈️ 공항→시내: 차로 10분 — 공항과 시내가 아주 가까워요",
        "🚕 그랩(택시 앱)이 가장 편하고 값도 정확해요",
        "🏖️ 미케비치~한강 10~15분 · 호이안 30분 · 바나힐 45분",
      ],
    },
    {
      nm: "방콕", area: "sea", kind: "ko",
      src: "태국관광청 한국지사",
      url: "http://www.visitthailand.or.kr/1/tourdata/2024bangkok.pdf",
      note: "방콕 관광지도 PDF (한국어, 약 25MB) — 와이파이에서 받는 게 좋아요.",
      spots: [
        ["왓포", "누워 있는 와불상"],
        ["왓아룬", "강 건너 새벽 사원"],
        ["왕궁·에메랄드 사원", "정장 차림으로"],
        ["카오산로드", "배낭여행자 거리"],
        ["짜뚜짝 주말시장·아이콘시암", "주말 시장·강변 쇼핑몰"],
        ["차이나타운(야오와랏)", "길거리 먹거리"],
      ],
      move: [
        "✈️ 수완나품공항→시내: 공항철도(ARL)로 파야타이까지 30분",
        "🚇 시내는 BTS(하늘철도)·MRT(지하철) — 교통카드(라빗)를 사면 편해요",
        "🚤 짜오프라야강 보트로 왓아룬·왕궁을 이어서 볼 수 있어요",
      ],
    },
    {
      nm: "나트랑", area: "sea", kind: "ko",
      src: "베트남 국가관광청 (Vietnam Tourism)",
      url: "https://www.vietnamtourism.com/ko/maps/nha-trang",
      note: "나트랑 지도 (한국어).",
      spots: [
        ["나트랑 해변", "6km 백사장 산책"],
        ["포나가르 사원", "참파 왕국 탑"],
        ["혼쫑 곶", "바다 전망 포토 스폿"],
        ["빈펄랜드", "혼째섬 케이블카"],
        ["나트랑 성당·담시장", "시내 도보 코스"],
        ["바호 폭포·양떼목장", "차로 1시간, 외곽 자연"],
      ],
      move: [
        "✈️ 깜라인공항→시내: 차로 40분 (공항 셔틀버스 있어요)",
        "🚕 시내는 그랩·택시 — 해변과 시내가 붙어 있어 걸어서도 다녀요",
        "🚡 빈펄랜드는 혼째섬 케이블카로 들어가요",
      ],
    },
    {
      nm: "푸꾸옥", area: "sea", kind: "ko",
      src: "베트남 국가관광청 (Vietnam Tourism)",
      url: "https://www.vietnamtourism.com/ko/maps/phu-quoc",
      note: "푸꾸옥 지도 (한국어).",
      spots: [
        ["사오 비치", "공항에서 가장 가까운 해변"],
        ["선셋타운·혼퐁 케이블카", "세계에서 긴 케이블카"],
        ["빈원더스·사파리", "하루 종일 놀 곳"],
        ["딘까우 야시장", "해산물·야식"],
        ["쯔엉 비치(긴 해변)", "일몰 명소"],
        ["그랜드월드", "베네치아 느낌 거리"],
      ],
      move: [
        "✈️ 공항→시내: 차로 15분",
        "🚕 그랩·택시 — 섬이 넓어 이동에는 차가 필요해요",
        "🚌 빈원더스·사파리·선셋타운은 무료 셔틀버스가 다녀요",
      ],
    },
    {
      nm: "세부", area: "sea", kind: "ko",
      src: "필리핀 관광부 한국사무소",
      url: "https://www.philippinetourism.co.kr/travel/ebook",
      note: "필리핀 관광부 e-브로슈어 — 세부 지도·가이드북 (한국어).",
      spots: [
        ["막탄 리조트 해변", "숙소 앞 스노클링"],
        ["마젤란 십자가·산토니뇨 성당", "세부시티 옛 명소"],
        ["시라오 가든", "꽃과 정원"],
        ["오슬롭 고래상어", "새벽 출발 3시간"],
        ["카와산 폭포", "계단 폭포 트레킹"],
        ["SM몰·IT파크", "쇼핑·야식"],
      ],
      move: [
        "✈️ 막탄공항→세부시티: 차로 30~60분 (길이 자주 막혀요)",
        "🚕 그랩·미터 택시 — 공항에서는 정찰제 택시를 타세요",
        "⛴️ 보홀은 세부 항구에서 페리로 2시간",
      ],
    },

    /* -------------------------------- 🇨🇳 중국 -------------------------------- */
    {
      nm: "상하이", area: "china", kind: "ko",
      src: "중국관광청 (한국사무소)",
      url: "https://visitchina.or.kr/data/710",
      note: "상하이 관광지도 (한국어) — 중국관광청 공식 자료예요.",
      spots: [
        ["와이탄", "강 건너 푸둥 야경"],
        ["난징루", "쇼핑 거리"],
        ["위위안(예원)·성황묘", "옛 정원과 먹자골목"],
        ["동방명주·푸둥", "전망대"],
        ["신천지", "프랑스 조계지 카페 거리"],
        ["톈즈팡", "옛 골목 상점가"],
      ],
      move: [
        "✈️ 푸둥공항→시내: 지하철 2호선 1시간 / 자기부상열차+2호선 40분",
        "🚇 시내는 지하철이 가장 빨라요 — 교통카드나 알리페이 QR로 타요",
        "🚶 와이탄~난징루~예원은 걸어서 이어져요",
      ],
    },
    {
      nm: "베이징", area: "china", kind: "ko",
      src: "중국관광청 (한국사무소)",
      url: "https://visitchina.or.kr/data/718",
      note: "베이징 관광지도 (한국어).",
      spots: [
        ["자금성(고궁)", "하루 2만 보 각오"],
        ["천안문 광장", "자금성 앞 넓은 광장"],
        ["만리장성(바다링·무톈위)", "차로 1시간 반"],
        ["천단공원", "아침 체조 풍경"],
        ["이화원", "호수와 정원"],
        ["왕푸징·난뤄구샹", "쇼핑·골목 먹거리"],
      ],
      move: [
        "✈️ 서우두공항→시내: 공항철도로 둥즈먼까지 25분",
        "🚇 시내는 지하철 2호선(순환선)이 중심 — 자금성은 톈안먼둥역",
        "🚌 만리장성은 시내에서 1시간 반~2시간 — 투어버스나 전세차를 많이 써요",
      ],
    },
    {
      nm: "칭다오", area: "china", kind: "ko",
      src: "중국관광청 (한국사무소)",
      url: "https://visitchina.or.kr/data/7491",
      note: "칭다오 관광 가이드북 (한국어).",
      spots: [
        ["잔교", "칭다오의 상징 바다 다리"],
        ["팔대관", "건축 산책길"],
        ["맥주박물관·맥주거리", "칭다오 맥주 한 잔"],
        ["샤오위산 공원", "바다 내려다보는 정자"],
        ["신하오산 공원", "도시 전망"],
        ["타이핑로 커피거리", "옛 건물 카페"],
      ],
      move: [
        "✈️ 자오둥국제공항→시내: 지하철 8호선→1·3호선 환승 (1시간 안팎)",
        "🚇 시내는 지하철 2·3호선+도보 — 잔교·팔대관·신하오산이 가까워요",
        "🚕 공항이 시내에서 멀어 택시비가 꽤 나와요",
      ],
    },
    {
      nm: "장가계", area: "china", kind: "ko",
      src: "중국관광청 (한국사무소)",
      url: "https://visitchina.or.kr/data/722",
      note: "장가계 가이드북 (한국어).",
      spots: [
        ["장가계 국가삼림공원", "원가계·양가계 절경"],
        ["톈먼산", "유리 다리·긴 케이블카"],
        ["톈쯔산", "산 위 자연 다리"],
        ["바오펑호", "호수 유람선"],
        ["봉황고성", "차로 2시간, 옛 마을"],
        ["황룡동굴", "동굴 산책"],
      ],
      move: [
        "✈️ 허화공항→시내: 차로 40분",
        "🚌 국가삼림공원까지 시내에서 차로 40분 — 전세차·투어가 편해요",
        "🚶 공원 안은 셔틀버스+케이블카로 움직여요 (하루 2만 보 각오)",
      ],
    },

    /* -------------------------------- 🇪🇺 유럽 -------------------------------- */
    {
      nm: "파리", area: "europe", kind: "ko",
      src: "프랑스 관광청 (Atout France)",
      url: "https://www.france.fr/ko/article/guide2019/",
      note: "프랑스 관광청 여행 가이드북 — 파리 지도와 가이드 (한국어).",
      spots: [
        ["에펠탑", "저녁 정각 반짝이 조명"],
        ["루브르 박물관", "미리 표를 예약해요"],
        ["노트르담·시테섬", "센강 산책"],
        ["샹젤리제·개선문", "거리 산책"],
        ["몽마르트르 사크레쾨르", "언덕 마을"],
        ["베르사유 궁전", "RER로 40분"],
      ],
      move: [
        "✈️ 샤를드골공항→시내: RER B선으로 북역까지 35분",
        "🚇 시내는 지하철(Metro)+도보 — 1~2구 안은 걸어서 다녀요",
        "🎫 10회권(카르네)이나 나비고 이지를 사면 표를 따로 안 사도 돼요",
      ],
    },
    {
      nm: "로마", area: "europe", kind: "en",
      src: "로마시 관광청 (Turismo Roma)",
      url: "https://www.turismoroma.it/en/page/map-rome",
      note: "로마시 공식 지도 PDF (영문) — 아래 [한글로 번역해서 열기]로 페이지를 한국어로 볼 수 있어요.",
      spots: [
        ["콜로세움·포로 로마노", "하루 묶어서 관람"],
        ["트레비 분수", "동전 던지기"],
        ["판테온·나보나 광장", "걸어서 이어지는 코스"],
        ["바티칸(성 베드로 성당)", "아침 일찍"],
        ["스페인 광장", "계단과 쇼핑 거리"],
        ["트라스테베레", "저녁 식사 동네"],
      ],
      move: [
        "✈️ 피우미치노공항→테르미니역: 레오나르도 익스프레스 32분",
        "🚶 옛 시가지 명소는 걸어서 이어져요 (하루 1만 5천 보)",
        "🚇 지하철 A·B선은 주요 역만 — 트램과 버스도 함께 써요",
      ],
    },
    {
      nm: "런던", area: "europe", kind: "en",
      src: "런던 공식 관광청 (Visit London)",
      url: "https://www.visitlondon.com/traveller-information/getting-around-london/london-maps-and-guides/free-london-travel-maps",
      note: "런던 무료 교통·관광 지도 모음 (영문) — [한글로 번역해서 열기]로 한국어로 볼 수 있어요.",
      spots: [
        ["빅벤·웨스트민스터 사원", "템스강 산책"],
        ["런던타워·타워브리지", "성이랑 다리 한 번에"],
        ["대영박물관", "무료 입장"],
        ["버킹엄 궁전", "근위병 교대식"],
        ["코벤트가든·소호", "공연·쇼핑"],
        ["테이트모던·밀레니엄브리지", "무료 미술관"],
      ],
      move: [
        "✈️ 히스로공항→시내: 엘리자베스선으로 40분 안팎, 피카딜리선은 1시간쯤",
        "🚇 시내는 지하철(Tube)+2층 버스 — 컨택리스 카드로 바로 타요",
        "💷 하루에 여러 번 타면 하루 상한액까지만 빠져나가요",
      ],
    },
    {
      nm: "바르셀로나", area: "europe", kind: "en",
      src: "스페인 관광청 (Spain.info)",
      url: "https://www.spain.info/en/brochures/",
      note: "스페인 관광청 브로슈어 — 바르셀로나 지도 (영문). [한글로 번역해서 열기]로 한국어로 볼 수 있어요.",
      spots: [
        ["사그라다 파밀리아", "미리 예약해야 들어가요"],
        ["구엘 공원", "가우디 모자이크"],
        ["카사 바트요·카사 밀라", "가우디 건축 거리"],
        ["람블라스 거리", "시내 중심 산책"],
        ["고딕 지구·대성당", "골목 산책"],
        ["몬주익 언덕·바르셀로네타 해변", "전망과 바다"],
      ],
      move: [
        "✈️ 엘프라트공항→카탈루냐 광장: 에어로버스 35분",
        "🚇 시내는 지하철+도보 — 람블라스·고딕지구는 걸어서 이어져요",
        "🎫 T-캐주얼 카드(10회권)가 한 장씩 사는 것보다 싸요",
      ],
    },
    {
      nm: "프라하", area: "europe", kind: "ko",
      src: "체코 관광청 (VisitCzechia)",
      url: "https://www.visitczechia.com/ko-kr/travel-info/brochures",
      note: "체코 관광청 브로슈어·지도 — 한국어 자료를 내려받을 수 있어요.",
      spots: [
        ["프라하성·성 비투스 성당", "오전에 가면 덜 붐벼요"],
        ["카를교", "아침 일찍이 한산해요"],
        ["구시가지 광장·천문시계", "정각 인형 행렬"],
        ["바츨라프 광장", "신시가지 중심"],
        ["존 레논 벽·말라스트라나", "골목 카페"],
        ["페트린 전망대", "시내 한눈에"],
      ],
      move: [
        "✈️ 바츨라프 하벨공항→시내: 버스 119번+지하철 A선, 또는 공항익스프레스 버스 30분",
        "🚶 구시가지·카를교·프라하성은 걸어서 이어져요",
        "🚋 트램 22번을 타면 프라하성까지 올라가요",
      ],
    },
    {
      nm: "부다페스트", area: "europe", kind: "en",
      src: "부다페스트 관광청 (Budapestinfo)",
      url: "https://www.budapestinfo.hu/en/city-map",
      note: "부다페스트 시 지도 (영문) — [한글로 번역해서 열기]로 한국어로 볼 수 있어요.",
      spots: [
        ["국회의사당", "야경이 특히 좋아요"],
        ["어부의 요새·마차시 성당", "부다 언덕 전망"],
        ["체인브리지", "부다·페스트를 잇는 다리"],
        ["세체니 온천", "노천 온천탕"],
        ["영웅광장·도시공원", "넓은 광장"],
        ["유대인 지구·루다스 목욕탕", "야식·온천"],
      ],
      move: [
        "✈️ 리스트 페렌츠공항→시내: 100E 버스로 30분",
        "🚋 다뉴브 강변은 트램 2번 — 야경 노선으로 유명해요",
        "🚇 지하철 M1~M4+트램, 24·72시간권이 편해요",
      ],
    },
    {
      nm: "비엔나", area: "europe", kind: "en",
      src: "비엔나 관광청 (wien.info)",
      url: "https://www.wien.info/en/travel-info/services/prospekte-zum-download-449198",
      note: "비엔나 관광청 지도·안내책자 (영문) — [한글로 번역해서 열기]로 한국어로 볼 수 있어요.",
      spots: [
        ["쉔브룬 궁전", "정원까지 반나절"],
        ["성 슈테판 대성당", "시내 중심"],
        ["벨베데레 궁전", "클림트 '키스'"],
        ["호프부르크 궁전", "왕궁과 박물관"],
        ["시청 광장", "겨울 크리스마스 시장"],
        ["프라터 대관람차", "시내 전망"],
      ],
      move: [
        "✈️ 공항→시내: 시티에어포트트레인(CAT) 16분, S반도 25분",
        "🚇 시내는 U반(지하철)+트램 — 24·48·72시간권이 있어요",
        "🚶 링거리(Ring) 안쪽은 걸어서 다 돌 수 있어요",
      ],
    },
    {
      nm: "스위스", area: "europe", kind: "en",
      src: "스위스 관광청 (Switzerland Tourism)",
      url: "https://brochures.myswitzerland.com/en/",
      note: "스위스 관광청 지도·브로슈어 (영문) — [한글로 번역해서 열기]로 한국어로 볼 수 있어요.",
      spots: [
        ["인터라켄·융프라우요흐", "유럽의 지붕"],
        ["루체른·카펠교", "호수와 나무 다리"],
        ["체르마트·마터호른", "산 모양이 뾰족한 봉우리"],
        ["취리히 구시가지·호수", "도시 산책"],
        ["베른 구시가지", "옛 시가지 아케이드"],
        ["그린델발트·라우터브루넨", "폭포 마을"],
      ],
      move: [
        "🚆 공항에서 기차역으로 바로 내려가요 (취리히·제네바 모두)",
        "🎫 스위스 트래블 패스 하나로 기차·배·버스·산악열차까지 다녀요",
        "🚠 산은 케이블카·산악열차로 올라가요 — 날씨 확인은 필수",
      ],
    },
  ];

  CITIES = CITIES.concat(MORE);

  var BY_NAME = {};
  CITIES.forEach(function (c) { BY_NAME[c.nm] = c; });

  /* v170 — 사람들이 쓰는 다른 이름(시·군 이름, 줄임말) → 공식 목록의 도시 이름 */
  var ALIAS = {
    "제주": "제주도", "제주시": "제주도", "서귀포": "제주도", "서귀포시": "제주도", "제주특별자치도": "제주도",
    "부산광역시": "부산", "강릉시": "강릉", "여수시": "여수", "속초시": "속초", "태안군": "태안", "태안읍": "태안",
    "오사카시": "오사카", "도쿄도": "도쿄", "후쿠오카시": "후쿠오카", "삿포로시": "삿포로", "오키나와현": "오키나와",
    "다낭시": "다낭", "방콕시": "방콕", "나트랑시": "나트랑", "푸꾸옥섬": "푸꾸옥", "세부시": "세부",
    "상하이시": "상하이", "베이징시": "베이징", "칭다오시": "칭다오", "장가계시": "장가계",
    "파리시": "파리", "로마시": "로마", "런던시": "런던", "바르셀로나시": "바르셀로나",
    "프라하시": "프라하", "부다페스트시": "부다페스트", "빈": "비엔나", "비엔나시": "비엔나",
  };
  function normName(name) {
    return String(name == null ? "" : name).replace(/\s+/g, "").trim();
  }
  function findCity(name) {
    var nm = normName(name);
    if (!nm) return null;
    if (BY_NAME[nm]) return BY_NAME[nm];
    var al = ALIAS[nm];
    return al && BY_NAME[al] ? BY_NAME[al] : null;
  }

  var state = { area: "domestic", city: "제주도" };
  var SEEN_KEY = "bk.omap.v1";

  function $(sel) { return document.querySelector(sel); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function areaInfo(id) {
    for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === id) return AREAS[i];
    return AREAS[0];
  }
  function citiesOf(id) {
    return CITIES.filter(function (c) { return c.area === id; });
  }
  function translateURL(u) {
    return "https://translate.google.com/translate?sl=auto&tl=ko&u=" + encodeURIComponent(u);
  }
  function gmapURL(nm) {
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(nm + " 여행");
  }

  /* 지금 앱에서 고른 권역·여행지 (app.js의 BKTRIP.state) */
  function tripState() {
    try {
      if (window.BKTRIP && window.BKTRIP.state) return window.BKTRIP.state() || {};
    } catch (e) {}
    return {};
  }

  function loadSeen() {
    try {
      var raw = localStorage.getItem(SEEN_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      var sc = o && findCity(o.city);
      if (sc) state = { area: sc.area, city: sc.nm };
    } catch (e) {}
  }
  function saveSeen() {
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify({ city: state.city }));
    } catch (e) {}
  }

  /* 창을 열 때 어느 도시부터 보여 줄까 (v170)
     → ① 넘겨받은 도시  ② 지금 고른 여행지(dest)  ③ 지금 고른 권역  ④ 지난번에 보던 도시
     · 고른 여행지가 공식 목록(28개 도시)에 있으면 그 권역 탭과 도시 카드가 바로 선택된다
     · 목록에 없는 도시(직접 입력 등)면 그 도시 이름으로 ‘공식 지도 검색 안내 카드’를 띄운다 */
  function openMap(areaId, cityName) {
    var box = $("#omapSheet");
    if (!box) return;
    var t = tripState();
    var wantCity = cityName ? String(cityName) : (t.dest ? String(t.dest) : "");
    var wantArea = areaId || t.area || "";
    var hit = wantCity ? findCity(wantCity) : null;
    if (hit) {
      state = { area: hit.area, city: hit.nm };
    } else if (wantCity) {
      var arOk = wantArea && areaInfo(wantArea).id === wantArea ? wantArea : "domestic";
      state = { area: arOk, city: wantCity };
    } else if (wantArea) {
      /* 여행지를 아직 안 골라도, 지금 고른 권역 탭을 먼저 열어 준다 */
      var ar = areaInfo(wantArea);
      var list = citiesOf(ar.id);
      state = { area: ar.id, city: list.length ? list[0].nm : "" };
    } else {
      loadSeen();
    }
    render();
    box.hidden = false;
    document.body.style.overflow = "hidden";
    try { box.querySelector(".rm-modal-card").scrollTop = 0; } catch (e) {}
  }

  function closeMap() {
    var box = $("#omapSheet");
    if (box) box.hidden = true;
    document.body.style.overflow = "";
  }

  function areaRowHTML() {
    return (
      '<div class="omap-areas" role="group" aria-label="권역 고르기">' +
      AREAS.map(function (a) {
        var n = citiesOf(a.id).length;
        var on = a.id === state.area;
        return (
          '<button class="omap-area' + (on ? " is-on" : "") + '" type="button" data-omap="area" data-area="' +
          a.id + '" aria-pressed="' + on + '">' + esc(a.nm) +
          '<b class="omap-area-n">' + n + "곳</b></button>"
        );
      }).join("") +
      "</div>"
    );
  }

  function cityRowHTML() {
    var t = tripState();
    var mc = findCity(t.dest);
    var mine = mc ? mc.nm : "";
    return (
      '<div class="omap-cities" role="group" aria-label="도시 고르기">' +
      citiesOf(state.area).map(function (c) {
        var on = c.nm === state.city;
        return (
          '<button class="omap-city' + (on ? " is-on" : "") + (c.nm === mine ? " is-mine" : "") +
          '" type="button" data-omap="city" data-city="' + esc(c.nm) + '" aria-pressed="' + on + '">' +
          esc(c.nm) + (c.nm === mine ? ' <i aria-hidden="true">★</i>' : "") + "</button>"
        );
      }).join("") +
      "</div>"
    );
  }

  function cardHTML(c) {
    var t = tripState();
    var mc = findCity(t.dest);
    var mine = !!(mc && mc.nm === c.nm);
    var ko = c.kind === "ko";
    return (
      '<div class="omap-card">' +
      '<div class="omap-card-top">' +
      '<h3>' + esc(c.nm) + " 공식 관광지도" + (mine ? ' <span class="omap-mine">내 여행지</span>' : "") + "</h3>" +
      '<p class="omap-src">' + esc(c.src) + "</p>" +
      '<span class="omap-kind' + (ko ? " ko" : " en") + '">' + (ko ? "🇰🇷 한국어 자료" : "🌐 영문 자료 · 번역 가능") + "</span>" +
      "</div>" +
      '<p class="omap-note">' + esc(c.note) + "</p>" +

      '<div class="omap-sec">' +
      '<p class="omap-k"><b>①</b> 핵심 명소 — 가고 싶은 곳부터 골라 보세요</p>' +
      '<ol class="omap-spots">' +
      c.spots.map(function (s) {
        return '<li><b>' + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></li>";
      }).join("") +
      "</ol></div>" +

      '<div class="omap-sec">' +
      '<p class="omap-k"><b>②</b> 교통 한눈에 보기</p>' +
      '<ul class="omap-move">' +
      c.move.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") +
      "</ul></div>" +

      '<div class="omap-btns">' +
      '<a class="omap-btn main" href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">🗺️ 공식 지도 열기</a>' +
      (ko
        ? ""
        : '<a class="omap-btn tr" href="' + esc(translateURL(c.url)) + '" target="_blank" rel="noopener noreferrer">🌐 한글로 번역해서 열기</a>') +
      '<a class="omap-btn sub" href="' + esc(gmapURL(c.nm)) + '" target="_blank" rel="noopener noreferrer">📍 지도 앱에서 보기</a>' +
      "</div>" +

      (ko
        ? ""
        : '<p class="omap-tr-tip">번역 화면이 안 열리면(지역에 따라 안 될 수 있어요) 원본을 연 뒤 <b>크롬 주소창 옆 🌐 번역 버튼</b>을 누르면 한국어로 바뀌어요.</p>') +

      '<p class="omap-foot">공식 사이트가 새 창으로 열려요. PDF 지도는 사이트에서 내려받으세요.</p>' +
      "</div>"
    );
  }

  function emptyHTML(name) {
    var nm = String(name || "").trim() || "이 도시";
    var naverQ = "https://search.naver.com/search.naver?query=" + encodeURIComponent(nm + " 관광지도");
    var googleQ = "https://www.google.com/search?q=" + encodeURIComponent(nm + " 공식 관광안내지도");
    return (
      '<div class="omap-card omap-empty">' +
      "<h3>" + esc(nm) + " 공식 관광지도는 아직 없어요</h3>" +
      "<p>‘" + esc(nm) + "’은(는) 공식 관광지도 모음(" + CITIES.length + "개 도시)에 들어 있지 않아요. 아래에서 지자체 공식 관광지도를 바로 찾아보거나, 위 권역 탭에서 다른 도시 지도를 골라 보세요.</p>" +
      '<div class="omap-btns">' +
      '<a class="omap-btn main" href="' + esc(naverQ) + '" target="_blank" rel="noopener noreferrer">🔎 ‘' + esc(nm) + " 관광지도’ 검색</a>" +
      '<a class="omap-btn sub" href="' + esc(googleQ) + '" target="_blank" rel="noopener noreferrer">🔎 ‘' + esc(nm) + " 공식 관광안내지도’ 검색</a>" +
      '<a class="omap-btn sub" href="' + esc(gmapURL(nm)) + '" target="_blank" rel="noopener noreferrer">📍 지도 앱에서 ' + esc(nm) + " 보기</a>" +
      "</div></div>"
    );
  }

  function render() {
    var body = $("#omapBody");
    if (!body) return;
    var c = BY_NAME[state.city];
    if (c) state.area = c.area;
    body.innerHTML =
      '<p class="omap-lead">도시 관광청 <b>공식 지도</b> · 한국어 명소·교통 안내</p>' +
      areaRowHTML() +
      cityRowHTML() +
      (c ? cardHTML(c) : emptyHTML(state.city || areaInfo(state.area).nm));
    if (window.BKI18N) window.BKI18N.apply(body);
  }

  /* 창 안의 단추 — app.js의 [data-act]와 겹치지 않게 [data-omap]만 본다 */
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-omap]") : null;
    if (!el) return;
    var act = el.getAttribute("data-omap");
    if (act === "open") {
      e.preventDefault();
      openMap(el.getAttribute("data-area") || "", el.getAttribute("data-city") || "");
      return;
    }
    if (act === "close") {
      e.preventDefault();
      closeMap();
      return;
    }
    if (act === "area") {
      var id = el.getAttribute("data-area") || "";
      var list = citiesOf(id);
      var cur = findCity(state.city);
      var keep = cur && cur.area === id ? cur.nm : (list[0] ? list[0].nm : "");
      state = { area: areaInfo(id).id, city: keep };
      render();
      saveSeen();
      return;
    }
    if (act === "city") {
      var nm = el.getAttribute("data-city") || "";
      var cc = findCity(nm);
      if (cc) {
        state = { area: cc.area, city: cc.nm };
        render();
        saveSeen();
        var box = $("#omapSheet");
        if (box) {
          var card = box.querySelector(".omap-card");
          if (card && card.scrollIntoView) {
            try { card.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) {}
          }
        }
      }
      return;
    }
  });

  /* Esc 로도 닫힌다 (폰 뒤로가기는 앱 기록 규칙이 그대로 처리해요) */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var box = $("#omapSheet");
    if (box && !box.hidden) closeMap();
  });

  window.BKOMAPS = {
    open: openMap,
    openCity: function (nm, areaId) { openMap(areaId || "", nm || ""); },
    find: function (nm) { var c = findCity(nm); return c ? c.nm : ""; },
    close: closeMap,
    cities: CITIES.map(function (c) { return c.nm; }),
    has: function (nm) { return !!findCity(nm); },
  };

  /* v170 — 도시 이름 하나로 공식 관광지도 창을 바로 연다. (예: window.BK_OPEN_OFFICIAL_MAP("속초"))
     목록에 있는 도시면 그 권역 탭 + 그 도시 카드가 선택되어 열리고,
     없는 도시(직접 입력 등)면 그 도시 이름으로 공식 관광지도 검색 안내 카드가 뜬다. */
  window.BK_OPEN_OFFICIAL_MAP = function (cityName, areaId) {
    openMap(areaId || "", cityName || "");
    return true;
  };
})();
