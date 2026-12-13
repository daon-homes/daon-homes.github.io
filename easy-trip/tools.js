/* ==========================================================================
   BK TRAVEL v140 — 🧰 여행 만능도구 (tools.js)
   --------------------------------------------------------------------------
   여행짜기(1단계)·준비물·여행 중 화면의 [🧰 여행 만능도구] 단추로 여는 창.
   7가지 도구를 앱 안에서 바로 쓴다.

     1. ✈️ 항공권·체크인 — 최저가 비교, 항공사 바로가기, 지연·결항 보상 기준, 가격 메모
     2. 🏨 숙소 최저가·체크인 — 최저가 비교·예약, 본 숙소 최저가 메모, 사전 체크인·예약 확인, 요청 번역(5개 언어)
     3. 🗣️ 여행 회화 카드 — 식당·택시·길 묻기·긴급 큰 글씨 카드
     4. 📍 가볼 곳 지도 저장 — 여러 곳을 한 번에 카카오맵·구글맵으로
     5. 🚗 교통·주차·출발시간 — 버스·렌터카·공항 주차, 공항 출발 시각 계산
     6. 💰 경비·1/N 정산 — 총액과 1인당 자동 계산
     7. 🛂 ESTA·🐾 반려동물 — 공식 신청과 검역 체크리스트

   · 서버(Supabase)에는 아무것도 쓰지 않는다. 입력한 값은 이 기기(localStorage)에만 저장.
   · 값은 '내가 넣은 그대로' 남긴다 — 새로 그려도 지우지 않는다.
   · 결제·예약은 하지 않는다. 공식 사이트로 넘겨 주기만 한다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "bkt.tools.v1";

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function won(n) {
    n = Math.round(Number(n) || 0);
    return n.toLocaleString("ko-KR") + "원";
  }
  function num(v) {
    var n = Number(String(v == null ? "" : v).replace(/[^0-9.-]/g, ""));
    return isFinite(n) ? Math.max(0, n) : 0;
  }

  /* ---------------------------------------------------------------- 상태 */
  var S = {
    stayPick: 0,
    stayLang: "en",
    talkLang: "en",
    talkCat: "food",
    place: "",
    depTime: "",
    depKind: "intl",
    depMins: 90,
    money: { pax: 2, nights: 3, days: 4, air: 0, stay: 0, food: 0, traffic: 0, ticket: 0, etc: 0 },
    memo: [],
    stayMemo: []
  };
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var o = JSON.parse(raw) || {};
      if (o.stayPick != null) S.stayPick = Number(o.stayPick) || 0;
      if (o.stayLang) S.stayLang = String(o.stayLang);
      if (o.talkLang) S.talkLang = String(o.talkLang);
      if (o.talkCat) S.talkCat = String(o.talkCat);
      if (typeof o.place === "string") S.place = o.place;
      if (typeof o.depTime === "string") S.depTime = o.depTime;
      if (o.depKind === "dom" || o.depKind === "intl") S.depKind = o.depKind;
      if (o.depMins != null) S.depMins = num(o.depMins);
      if (o.money && typeof o.money === "object") {
        Object.keys(S.money).forEach(function (k) {
          if (o.money[k] != null) S.money[k] = num(o.money[k]);
        });
      }
      if (Array.isArray(o.memo)) S.memo = o.memo.slice(0, 8);
      if (Array.isArray(o.stayMemo)) S.stayMemo = o.stayMemo.slice(0, 8);
    } catch (e) {}
  }
  var saveTimer = null;
  function saveNow() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 250);
  }
  load();

  /* ---------------------------------------------------------------- 언어 */
  /* 언어 이름 뒤에 그 나라 글자를 같이 적는다 — 상대에게 폰을 보여 줄 때 알아보기 쉽다 */
  var LANGS = [
    { k: "en", n: "영어", flag: "English", tts: "en-US" },
    { k: "ja", n: "일본어", flag: "日本語", tts: "ja-JP" },
    { k: "zh", n: "중국어", flag: "中文", tts: "zh-CN" },
    { k: "vi", n: "베트남어", flag: "Tiếng Việt", tts: "vi-VN" },
    { k: "th", n: "태국어", flag: "ไทย", tts: "th-TH" }
  ];
  function langMeta(k) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].k === k) return LANGS[i];
    return LANGS[0];
  }

  /* ------------------------------------------------------ 숙소 요청 문장 */
  var STAY = [
    { ic: "🕐", ko: "얼리 체크인",
      en: "We will arrive before check-in time. If the room is ready, could we check in earlier?",
      ja: "チェックイン時間より早く到着します。部屋の準備ができていれば、早めにチェックインできますか？",
      zh: "我们会比入住时间早到。如果房间准备好了，可以提前入住吗？",
      vi: "Chúng tôi sẽ đến sớm hơn giờ nhận phòng. Nếu phòng đã sẵn sàng, chúng tôi có thể nhận phòng sớm không?",
      th: "เราจะถึงก่อนเวลาเช็คอิน ถ้าห้องพร้อมแล้วขอเช็คอินก่อนเวลาได้ไหม" },
    { ic: "🕙", ko: "레이트 체크아웃",
      en: "Could we have a late check-out? Please let us know the latest time possible.",
      ja: "レイトチェックアウトはできますか？可能な場合、何時まで大丈夫か教えてください。",
      zh: "可以延迟退房吗？如果可以，请告诉我们可以到几点。",
      vi: "Chúng tôi có thể trả phòng muộn không? Vui lòng cho biết muộn nhất là mấy giờ.",
      th: "ขอเช็คเอาท์สายได้ไหม ถ้าได้กรุณาบอกว่าสายสุดกี่โมง" },
    { ic: "🧳", ko: "짐 보관",
      en: "Could we leave our luggage before check-in and after check-out?",
      ja: "チェックイン前とチェックアウト後に荷物を預かっていただけますか？",
      zh: "入住前和退房后可以帮我们寄存行李吗？",
      vi: "Chúng tôi có thể gửi hành lý trước khi nhận phòng và sau khi trả phòng không?",
      th: "ฝากกระเป๋าก่อนเช็คอินและหลังเช็คเอาท์ได้ไหม" },
    { ic: "🚭", ko: "금연실",
      en: "A non-smoking room, please.",
      ja: "できれば禁煙ルームでお願いします。",
      zh: "请给我们禁烟房。",
      vi: "Vui lòng cho chúng tôi phòng không hút thuốc.",
      th: "ขอห้องปลอดบุหรี่" },
    { ic: "🤫", ko: "조용한 방",
      en: "If possible, we would like a quiet room on a high floor, away from the elevator.",
      ja: "できれば静かな部屋（高層階でエレベーターから離れた部屋）でお願いします。",
      zh: "如果可能，请安排安静的房间（高楼层、远离电梯）。",
      vi: "Nếu có thể, xin cho phòng yên tĩnh ở tầng cao, xa thang máy.",
      th: "ถ้าเป็นไปได้ขอห้องเงียบ ๆ ชั้นสูงและไกลลิฟต์" },
    { ic: "🛏️", ko: "아기 침대",
      en: "Could you prepare one baby crib for our child?",
      ja: "子どものベビーベッドを1台用意していただけますか？",
      zh: "可以给我们的孩子准备一张婴儿床吗？",
      vi: "Có thể chuẩn bị một cũi cho bé nhà tôi không?",
      th: "ขอเตียงเด็ก 1 หลังสำหรับลูกได้ไหม" },
    { ic: "🚐", ko: "공항 픽업",
      en: "We would like an airport pickup. We can give you our flight number and arrival time.",
      ja: "空港までの送迎をお願いしたいです。到着便と時間をお伝えします。",
      zh: "我们想预约机场接送，可以告诉您航班号和到达时间。",
      vi: "Chúng tôi muốn đặt xe đón ở sân bay. Chúng tôi có thể cung cấp số hiệu chuyến bay và giờ đến.",
      th: "เราอยากให้ไปรับที่สนามบิน เราจะแจ้งเที่ยวบินและเวลาให้" },
    { ic: "🌙", ko: "늦은 도착",
      en: "We will arrive late at night. May I let the front desk know our expected arrival time in advance?",
      ja: "夜遅くに到着する予定です。到着予定時刻をフロントに伝えておいていただけますか？",
      zh: "我们会很晚到达。可以提前把预计到达时间告诉前台吗？",
      vi: "Chúng tôi sẽ đến muộn vào ban đêm. Tôi có thể báo trước giờ đến dự kiến cho lễ tân không?",
      th: "เราจะไปถึงดึก แจ้งเวลาที่คาดว่าจะถึงให้แผนกต้อนรับล่วงหน้าได้ไหม" },
    { ic: "🍳", ko: "조식 시간",
      en: "Could you tell me the breakfast time and place?",
      ja: "朝食の時間と場所を教えていただけますか？",
      zh: "可以告诉我早餐的时间和地点吗？",
      vi: "Cho tôi biết giờ và địa điểm ăn sáng được không?",
      th: "ขอทราบเวลาและสถานที่อาหารเช้า" },
    { ic: "🧺", ko: "수건·베개 더",
      en: "Could we have one more towel and one more pillow?",
      ja: "タオルと枕をもう1つずつ追加でいただけますか？",
      zh: "可以再给我们一条毛巾和一个枕头吗？",
      vi: "Cho chúng tôi thêm một khăn tắm và một gối nữa được không?",
      th: "ขอผ้าเช็ดตัวเพิ่ม 1 ผืน และหมอนเพิ่ม 1 ใบ" },
    { ic: "🔧", ko: "방에 문제",
      en: "There is a problem in our room (air conditioning / hot water / Wi-Fi). Could you check it?",
      ja: "部屋に問題があります（エアコン／お湯／Wi-Fi）。確認していただけますか？",
      zh: "我们的房间有问题（空调／热水／Wi-Fi），可以来检查一下吗？",
      vi: "Phòng của chúng tôi có vấn đề (điều hòa / nước nóng / Wi-Fi). Có thể kiểm tra giúp không?",
      th: "ห้องของเรามีปัญหา (แอร์ / น้ำร้อน / ไวไฟ) ช่วยตรวจสอบให้ได้ไหม" }
  ];

  /* -------------------------------------------------------- 회화 카드 문장 */
  var TALK = {
    food: { ic: "🍽️", n: "식당", list: [
      { ko: "두 명 자리 있나요?", en: "A table for two, please.", ja: "2人です。席はありますか？", zh: "两位，有座位吗？", vi: "Cho chúng tôi bàn cho hai người.", th: "ขอโต๊ะสำหรับ 2 คน" },
      { ko: "메뉴 좀 보여 주세요.", en: "May I see the menu, please?", ja: "メニューをいただけますか？", zh: "请给我看一下菜单。", vi: "Cho tôi xem thực đơn.", th: "ขอเมนูหน่อย" },
      { ko: "추천 메뉴가 뭐예요?", en: "What do you recommend?", ja: "おすすめは何ですか？", zh: "有什么推荐的菜吗？", vi: "Bạn gợi ý món nào?", th: "มีเมนูแนะนำอะไรบ้าง" },
      { ko: "이거 알레르기가 있어요. 뺄 수 있나요?", en: "I am allergic to this. Can you leave it out?", ja: "これにアレルギーがあります。抜いてもらえますか？", zh: "我对这个过敏，可以不加吗？", vi: "Tôi bị dị ứng với món này. Có thể bỏ ra không?", th: "ฉันแพ้อันนี้ ไม่ใส่ได้ไหม" },
      { ko: "물 좀 주세요.", en: "Water, please.", ja: "お水をください。", zh: "请给我水。", vi: "Cho tôi xin nước.", th: "ขอน้ำหน่อย" },
      { ko: "이거 포장해 주세요.", en: "Could I have this to go, please?", ja: "これを持ち帰りにできますか？", zh: "这个可以打包吗？", vi: "Món này cho tôi mang về được không?", th: "อันนี้ขอห่อกลับบ้านได้ไหม" },
      { ko: "계산해 주세요.", en: "Check, please.", ja: "お会計をお願いします。", zh: "请结账。", vi: "Cho tôi thanh toán.", th: "เก็บเงินด้วย" },
      { ko: "카드로 계산할 수 있나요?", en: "Can I pay by card?", ja: "カードで払えますか？", zh: "可以刷卡吗？", vi: "Tôi có thể trả bằng thẻ không?", th: "จ่ายด้วยบัตรได้ไหม" }
    ] },
    taxi: { ic: "🚕", n: "택시", list: [
      { ko: "여기로 가 주세요. (주소를 보여 주세요)", en: "Please take me to this address.", ja: "この住所までお願いします。", zh: "请带我去这个地址。", vi: "Xin đưa tôi đến địa chỉ này.", th: "พาไปที่อยู่นี้ครับ" },
      { ko: "얼마나 걸려요?", en: "How long will it take?", ja: "どのくらいかかりますか？", zh: "大概要多久？", vi: "Mất khoảng bao lâu?", th: "ใช้เวลาประมาณเท่าไหร่" },
      { ko: "요금이 얼마예요?", en: "How much is the fare?", ja: "料金はいくらですか？", zh: "车费多少钱？", vi: "Giá cước là bao nhiêu?", th: "ค่าโดยสารเท่าไหร่" },
      { ko: "여기서 세워 주세요.", en: "Please stop here.", ja: "ここで止めてください。", zh: "请在这里停车。", vi: "Xin dừng ở đây.", th: "จอดตรงนี้ครับ" },
      { ko: "카드로 낼 수 있나요?", en: "Can I pay by card?", ja: "カードで払えますか？", zh: "可以刷卡吗？", vi: "Tôi có thể trả bằng thẻ không?", th: "จ่ายด้วยบัตรได้ไหม" },
      { ko: "영수증 주세요.", en: "A receipt, please.", ja: "領収書をください。", zh: "请给我收据。", vi: "Cho tôi hóa đơn.", th: "ขอใบเสร็จด้วย" }
    ] },
    way: { ic: "🧭", n: "길 묻기", list: [
      { ko: "화장실이 어디예요?", en: "Where is the restroom?", ja: "トイレはどこですか？", zh: "洗手间在哪里？", vi: "Nhà vệ sinh ở đâu?", th: "ห้องน้ำอยู่ที่ไหน" },
      { ko: "역이 어디예요?", en: "Where is the station?", ja: "駅はどこですか？", zh: "车站在哪里？", vi: "Ga ở đâu?", th: "สถานีอยู่ที่ไหน" },
      { ko: "이 주소로 가려면 어떻게 가요?", en: "How do I get to this address?", ja: "この住所へはどう行けばいいですか？", zh: "这个地址怎么走？", vi: "Làm sao để đến địa chỉ này?", th: "ไปที่อยู่นี้ต้องไปยังไง" },
      { ko: "호텔로 돌아가고 싶어요. 이 호텔로 가 주세요.", en: "I would like to go back to my hotel. Please take me to this hotel.", ja: "ホテルに戻りたいです。このホテルまでお願いします。", zh: "我想回酒店，请带我去这家酒店。", vi: "Tôi muốn về khách sạn. Xin đưa tôi đến khách sạn này.", th: "ฉันอยากกลับโรงแรม พาไปที่โรงแรมนี้" }
    ] },
    help: { ic: "🆘", n: "긴급", list: [
      { ko: "도와주세요.", en: "Help me, please.", ja: "助けてください。", zh: "请帮帮我。", vi: "Xin hãy giúp tôi.", th: "ช่วยด้วย" },
      { ko: "병원에 가고 싶어요.", en: "I need to go to a hospital.", ja: "病院に行きたいです。", zh: "我想去医院。", vi: "Tôi muốn đến bệnh viện.", th: "ฉันต้องการไปโรงพยาบาล" },
      { ko: "약국이 어디예요?", en: "Where is a pharmacy?", ja: "薬局はどこですか？", zh: "药店在哪里？", vi: "Hiệu thuốc ở đâu?", th: "ร้านขายยาอยู่ที่ไหน" },
      { ko: "경찰을 불러 주세요.", en: "Please call the police.", ja: "警察を呼んでください。", zh: "请叫警察。", vi: "Xin gọi cảnh sát.", th: "ช่วยเรียกตำรวจด้วย" },
      { ko: "여권을 잃어버렸어요.", en: "I lost my passport.", ja: "パスポートをなくしました。", zh: "我的护照丢了。", vi: "Tôi bị mất hộ chiếu.", th: "พาสปอร์ตหาย" },
      { ko: "이 약이 필요해요.", en: "I need this medicine.", ja: "この薬が必要です。", zh: "我需要这个药。", vi: "Tôi cần loại thuốc này.", th: "ฉันต้องการยานี้" }
    ] }
  };

  /* ------------------------------------------------------------- 복사·읽기 */
  var COPYMAP = [];
  function putCopy(text, tts, label) {
    COPYMAP.push({ text: String(text || ""), tts: tts || "", label: label || "" });
    return COPYMAP.length - 1;
  }
  function copyText(text, label) {
    var ok = function () { toast((label ? label + " " : "") + "복사했어요. 붙여넣기 하세요"); };
    var legacy = function () {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px;";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var done = false;
      try { done = document.execCommand("copy"); } catch (e) { done = false; }
      if (ta.parentNode) ta.parentNode.removeChild(ta);
      return done;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, function () {
        if (legacy()) ok();
        else toast("복사가 안 됐어요. 글자를 길게 눌러 복사해 주세요");
      });
    } else if (legacy()) ok();
    else toast("복사가 안 됐어요. 글자를 길게 눌러 복사해 주세요");
  }
  function speak(text, lang) {
    if (!text) return;
    if (!("speechSynthesis" in window)) { toast("이 기기에서는 소리로 읽어 주지 못해요"); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = lang || "en-US";
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    } catch (e) { toast("이 기기에서는 소리로 읽어 주지 못해요"); }
  }
  var toastTimer = null;
  function toast(msg) {
    var el = $("#bktToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 2400);
  }

  /* ---------------------------------------------------------------- 메뉴 */
  var TOOLS = [
    { k: "flight", ic: "✈️", n: "항공권·체크인", s: "최저가 비교 · 체크인 · 지연 보상" },
    { k: "stay", ic: "🏨", n: "숙소 최저가·체크인", s: "최저가 비교 · 사전 체크인 · 요청 번역" },
    { k: "talk", ic: "🗣️", n: "여행 회화 카드", s: "식당 · 택시 · 긴급 큰 글씨" },
    { k: "place", ic: "📍", n: "가볼 곳 지도 저장", s: "인스타에서 본 곳을 지도로" },
    { k: "move", ic: "🚗", n: "교통·주차·출발시간", s: "버스 · 렌터카 · 공항 주차" },
    { k: "money", ic: "💰", n: "경비·1/N 정산", s: "총액과 1인당 자동 계산" },
    { k: "papers", ic: "🛂", n: "ESTA·반려동물", s: "미국 신청 · 검역 체크", wide: true }
  ];

  function menuHTML() {
    var tiles = TOOLS.map(function (t) {
      return '<button class="bkt-tile' + (t.wide ? " wide" : "") + '" type="button" data-bkt="tool" data-k="' + t.k + '">' +
        '<span class="bkt-tile-ic" aria-hidden="true">' + t.ic + "</span>" +
        '<b>' + esc(t.n) + "</b>" +
        "<small>" + esc(t.s) + "</small>" +
        "</button>";
    }).join("");
    return '<p class="bkt-lead">필요한 것만 골라 누르세요. 여행 준비부터 돌아올 때까지 한 곳에 모았어요.</p>' +
      '<div class="bkt-grid">' + tiles + "</div>" +
      '<p class="bkt-menu-note">예약·결제는 하지 않아요. 공식 사이트로 넘겨 드리고, 계산·번역은 이 앱 안에서 바로 돼요.<br />넣은 값은 이 폰에만 저장돼요.</p>';
  }

  /* ------------------------------------------------------ 1 · 항공권·체크인 */
  var AIRLINES = [
    ["대한항공", "https://www.koreanair.com/"],
    ["아시아나", "https://flyasiana.com/"],
    ["제주항공", "https://www.jejuair.net/"],
    ["진에어", "https://www.jinair.com/"],
    ["티웨이", "https://www.twayair.com/"],
    ["이스타", "https://www.eastarjet.com/"],
    ["에어부산", "https://www.airbusan.com/"]
  ];
  function flightHTML() {
    COPYMAP.length = 0;
    var memo = S.memo || [];
    var memoSorted = memo.slice().sort(function (a, b) { return num(a.price) - num(b.price); });
    var best = memoSorted.length ? num(memoSorted[0].price) : 0;
    var memoHTML = memo.length
      ? '<div class="bkt-memo">' + memo.map(function (m, i) {
          return '<div class="bkt-memo-row"><span>' + esc(m.at || "") + "</span><b>" + won(m.price) +
            (num(m.price) === best && memo.length > 1 ? " 🔻최저" : "") + "</b>" +
            '<button class="x" type="button" data-bkt="memodel" data-i="' + i + '" aria-label="지우기">✕</button></div>';
        }).join("") + "</div>"
      : "";

    return '' +
      '<section class="bkt-sec">' +
        '<h3>🔎 최저가 비교</h3>' +
        '<p class="bkt-hint">같은 날짜로 세 곳을 번갈아 보면 가격 차이를 알 수 있어요.</p>' +
        '<div class="bkt-links">' +
          '<a class="bkt-link" href="https://flight.naver.com/flights/" target="_blank" rel="noopener noreferrer"><span>네이버 항공권</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.skyscanner.co.kr/" target="_blank" rel="noopener noreferrer"><span>스카이스캐너</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://kr.trip.com/flights/" target="_blank" rel="noopener noreferrer"><span>트립닷컴</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.google.com/travel/flights?hl=ko" target="_blank" rel="noopener noreferrer"><span>구글 항공권</span><i>↗</i></a>' +
        "</div>" +
        '<p class="bkt-note">비행기 안에서 쓸 짐·좌석·수하물 조건은 예약 전에 꼭 확인하세요. 앱은 결제하지 않아요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>💾 본 가격 적어 두기</h3>' +
        '<p class="bkt-hint">오늘 본 가격을 적어 두면, 다음에 더 싼지 바로 알 수 있어요.</p>' +
        '<div class="bkt-field"><label for="bktPriceIn">가격</label>' +
          '<input class="bkt-in" id="bktPriceIn" type="number" inputmode="numeric" min="0" step="1000" placeholder="예: 187000" />' +
        "</div>" +
        '<button class="bkt-mini-btn" type="button" data-bkt="memo">＋ 적어 두기</button>' +
        memoHTML +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>📱 모바일 체크인</h3>' +
        '<p class="bkt-hint">보통 출발 24시간 전부터 열려요(항공사마다 달라요). 항공사 앱이나 홈페이지에서 예약번호와 이름을 넣고 탑승권을 폰에 저장하세요. 공항에서는 짐만 맡기면 돼요.</p>' +
        '<div class="bkt-links">' +
          AIRLINES.map(function (a) {
            return '<a class="bkt-link" href="' + a[1] + '" target="_blank" rel="noopener noreferrer"><span>' + a[0] + "</span><i>↗</i></a>";
          }).join("") +
        "</div>" +
        '<p class="bkt-note">항공사 홈페이지나 앱에서 [체크인]을 찾으면 돼요. 예약번호와 영문 이름이 필요해요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>⏰ 지연·결항 보상 기준</h3>' +
        '<table class="bkt-table"><thead><tr><th>구분</th><th>늦은 시간(목적지 도착)</th><th>배상</th></tr></thead><tbody>' +
          "<tr><td rowspan=\"3\"><b>국내선</b></td><td>1시간 ~ 2시간</td><td>운임의 10%</td></tr>" +
          "<tr><td>2시간 ~ 3시간</td><td>운임의 20%</td></tr>" +
          "<tr><td>3시간 이상</td><td>운임의 30%</td></tr>" +
          "<tr><td rowspan=\"3\"><b>국제선</b></td><td>2시간 ~ 4시간</td><td>운임의 10%</td></tr>" +
          "<tr><td>4시간 ~ 12시간</td><td>운임의 20%</td></tr>" +
          "<tr><td>12시간 초과</td><td>운임의 30%</td></tr>" +
        "</tbody></table>" +
        '<p class="bkt-note">지연된 구간 <b>운임</b> 기준이에요(유류할증료·공항이용료는 빠져요). 머물러야 하면 숙식비도 요구할 수 있어요. 기상·공항 사정·정비 점검처럼 항공사가 증명하는 사유는 배상에서 빠져요.<br />출처: 소비자분쟁해결기준(공정거래위원회 고시)</p>' +
        '<p class="bkt-warn">안내받은 지연 사유를 문자나 사진으로 남겨 두세요. 나중에 보상을 청구할 때 필요해요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>🎫 마일리지 사후적립</h3>' +
        '<p class="bkt-hint">탑승했는데 마일리지가 안 쌓였다면, 탑승권·탑승확인서를 챙겨 항공사 홈페이지의 [마일리지 사후적립]에서 신청하세요. 신청할 수 있는 기한이 정해져 있으니 항공사에 확인하세요.</p>' +
        '<div class="bkt-links">' +
          '<a class="bkt-link" href="https://www.koreanair.com/" target="_blank" rel="noopener noreferrer"><span>대한항공 스카이패스</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://flyasiana.com/" target="_blank" rel="noopener noreferrer"><span>아시아나 클럽</span><i>↗</i></a>' +
        "</div>" +
      "</section>";
  }

  /* ------------------------------------- 2 · 숙소 최저가·체크인 + 요청 번역 */
  /* 최저가 비교·예약 (v143). 예약·결제는 하지 않고 공식 사이트로 넘겨 준다. */
  var STAY_SITES = [
    ["네이버 호텔", "https://hotels.naver.com/"],
    ["아고다", "https://www.agoda.com/ko-kr/"],
    ["부킹닷컴", "https://www.booking.com/index.ko.html"],
    ["호텔스컴바인", "https://www.hotelscombined.co.kr/"],
    ["에어비앤비", "https://www.airbnb.co.kr/"],
    ["여기어때 (국내)", "https://www.goodchoice.kr/"]
  ];
  /* 사전 체크인·예약 확인 — 내 예약을 보는 곳 */
  var STAY_MY = [
    ["부킹닷컴 내 예약", "https://www.booking.com/mybookings.ko.html"],
    ["아고다 내 예약", "https://www.agoda.com/ko-kr/mybookings"],
    ["에어비앤비 여행", "https://www.airbnb.co.kr/trips/v1"],
    ["네이버 예약", "https://booking.naver.com/"]
  ];
  function linkGrid(list) {
    return '<div class="bkt-links">' + list.map(function (a) {
      return '<a class="bkt-link" href="' + a[1] + '" target="_blank" rel="noopener noreferrer"><span>' + a[0] + "</span><i>↗</i></a>";
    }).join("") + "</div>";
  }
  function stayMemoHTML() {
    var list = S.stayMemo || [];
    if (!list.length) return "";
    var best = Math.min.apply(null, list.map(function (m) { return num(m.p); }));
    return '<div class="bkt-memo">' + list.map(function (m, i) {
      var p = num(m.p);
      return '<div class="bkt-memo-row"><span>' + esc(m.n || "숙소") + (m.s ? " · " + esc(m.s) : "") + "</span>" +
        "<b>" + won(p) + (list.length > 1 && p === best ? " 🔻최저" : "") + "</b>" +
        '<button class="x" type="button" data-bkt="staymemodel" data-i="' + i + '" aria-label="지우기">✕</button></div>';
    }).join("") + "</div>";
  }
  function stayHTML() {
    COPYMAP.length = 0;
    var memoHTML = stayMemoHTML();
    if (S.stayPick >= STAY.length) S.stayPick = 0;
    var it = STAY[S.stayPick];
    var lm = langMeta(S.stayLang);
    var text = it[S.stayLang] || it.en;
    var iCopy = putCopy(text, lm.tts, lm.n);
    var iAll = putCopy(
      "[" + lm.n + " 요청]\n" + text,
      "",
      "숙소 요청"
    );
    var langs = LANGS.map(function (l) {
      return '<button class="bkt-chip' + (l.k === S.stayLang ? " is-on" : "") + '" type="button" data-bkt="lang" data-w="stay" data-k="' + l.k + '">' + l.n + ' <b class="nat">' + l.flag + "</b></button>";
    }).join("");
    var picks = STAY.map(function (x, i) {
      return '<button class="bkt-chip' + (i === S.stayPick ? " is-on" : "") + '" type="button" data-bkt="stay" data-i="' + i + '">' + x.ic + " " + esc(x.ko) + "</button>";
    }).join("");

    return '' +
      '<section class="bkt-sec">' +
        '<h3>1️⃣ 숙소 최저가 비교·예약</h3>' +
        '<p class="bkt-hint">같은 숙소·같은 날짜로 두세 곳을 번갈아 보면 가격 차이를 알 수 있어요. 1박 가격으로 비교하세요.</p>' +
        linkGrid(STAY_SITES) +
        '<p class="bkt-note">여섯 곳 모두 같은 숙소를 팔아도 가격이 달라요. 예약 전에 <b>조식 포함·취소 조건·세금 포함가</b>를 꼭 확인하세요. 앱은 결제하지 않아요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>2️⃣ 본 숙소 최저가 적어 두기</h3>' +
        '<p class="bkt-hint">사이트마다 본 1박 가격을 적어 두면, 어디가 제일 싼지 한눈에 보여요.</p>' +
        '<div class="bkt-field"><label for="bktStayName">숙소명</label>' +
          '<input class="bkt-in" id="bktStayName" type="text" maxlength="24" placeholder="예: 오키나와 란타나 호텔" />' +
        "</div>" +
        '<div class="bkt-field"><label for="bktStaySite">사이트</label>' +
          '<input class="bkt-in" id="bktStaySite" type="text" maxlength="16" placeholder="예: 아고다" />' +
        "</div>" +
        '<div class="bkt-field"><label for="bktStayPrice">1박 가격</label>' +
          '<input class="bkt-in" id="bktStayPrice" type="number" inputmode="numeric" min="0" step="1000" placeholder="예: 128000" />' +
        "</div>" +
        '<button class="bkt-mini-btn" type="button" data-bkt="staymemo">＋ 적어 두기</button>' +
        memoHTML +
        (memoHTML ? '<p class="bkt-note">🔻최저 = 지금까지 적은 것 중 가장 싼 1박 가격이에요. 세금·조식이 빠진 가격일 수 있으니 예약 화면의 <b>최종 결제 금액</b>으로 한 번 더 확인하세요.</p>' : "") +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>3️⃣ 숙소 사전 체크인·예약 확인</h3>' +
        '<p class="bkt-hint">예약한 사이트에서 내 예약을 열면 <b>사전 체크인(온라인 체크인)</b> 단추가 있어요. 보통 체크인 하루 전부터 열리고, 되면 줄 서지 않고 바로 방을 받을 수 있어요.</p>' +
        linkGrid(STAY_MY) +
        '<p class="bkt-hint">사전 체크인할 때 준비할 것 — ① 예약번호 ② 여권(영문 이름 그대로) ③ 체크인 QR·바우처(예약 화면을 캡처해 두세요) ④ 도착 예정 시간</p>' +
        '<p class="bkt-note">사전 체크인은 예약한 사이트나 숙소 안내 메일에서만 돼요. 숙소마다 되는 곳과 안 되는 곳이 있으니, 안 보이면 [호스트에게 메시지]로 미리 물어보세요.<br />비대면 체크인(도어락 비밀번호·QR·키박스)은 체크인 당일에 안내가 와요. 인터넷이 안 될 때를 위해 안내 메일·문자를 캡처해 두세요.</p>' +
        '<p class="bkt-warn">예약번호·도어락 비밀번호는 남에게 보여 주지 마세요. 가짜 체크인 안내 메일(링크로 결제 요구)이 많으니, 결제는 예약한 사이트 안에서만 하세요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>4️⃣ 무슨 요청인가요?</h3>' +
        '<div class="bkt-stay-pick">' + picks + "</div>" +
      "</section>" +
      '<section class="bkt-sec">' +
        '<h3>5️⃣ 어떤 말로 바꿀까요?</h3>' +
        '<div class="bkt-lang-row">' + langs + "</div>" +
        '<div class="bkt-card">' +
          '<div class="ko">' + it.ic + " " + esc(it.ko) + "</div>" +
          '<div class="tr" data-nol10n>' + esc(text) + "</div>" +
          '<div class="acts">' +
            '<button class="bkt-say" type="button" data-bkt="say" data-i="' + iCopy + '">🔊 듣기</button>' +
            '<button class="bkt-copy" type="button" data-bkt="copy" data-i="' + iCopy + '">📋 복사</button>' +
            '<button class="bkt-copy" type="button" data-bkt="copy" data-i="' + iAll + '">📋 요청 전체</button>' +
          "</div>" +
        "</div>" +
        '<p class="bkt-note">숙소 앱(부킹·에어비앤비)의 [호스트에게 메시지]에 붙여넣으면 돼요. 자세한 날짜·시간은 뒤에 한 줄만 더 적어 주세요.<br />예: Arriving on Jan 26, around 3 PM.</p>' +
      "</section>";
  }

  /* ------------------------------------------------------- 3 · 회화 카드 */
  function talkHTML() {
    COPYMAP.length = 0;
    var cat = TALK[S.talkCat] ? S.talkCat : "food";
    var lm = langMeta(S.talkLang);
    var tabs = Object.keys(TALK).map(function (k) {
      return '<button class="bkt-chip' + (k === cat ? " is-on" : "") + '" type="button" data-bkt="cat" data-k="' + k + '">' + TALK[k].ic + " " + TALK[k].n + "</button>";
    }).join("");
    var langs = LANGS.map(function (l) {
      return '<button class="bkt-chip' + (l.k === S.talkLang ? " is-on" : "") + '" type="button" data-bkt="lang" data-w="talk" data-k="' + l.k + '">' + l.n + ' <b class="nat">' + l.flag + "</b></button>";
    }).join("");
    var cards = TALK[cat].list.map(function (p) {
      var text = p[S.talkLang] || p.en;
      var i = putCopy(text, lm.tts, lm.n);
      return '<div class="bkt-card">' +
        '<div class="ko">' + esc(p.ko) + "</div>" +
        '<div class="tr" data-nol10n>' + esc(text) + "</div>" +
        '<div class="acts">' +
          '<button class="bkt-say" type="button" data-bkt="say" data-i="' + i + '">🔊 듣기</button>' +
          '<button class="bkt-copy" type="button" data-bkt="copy" data-i="' + i + '">📋 복사</button>' +
        "</div>" +
      "</div>";
    }).join("");

    return '' +
      '<section class="bkt-sec">' +
        '<div class="bkt-chips">' + tabs + "</div>" +
        '<div class="bkt-lang-row">' + langs + "</div>" +
        cards +
        '<p class="bkt-note">폰을 상대에게 보여 주거나 [🔊 듣기]로 들려주세요. 인터넷이 없어도 글자는 보여요.</p>' +
      "</section>";
  }

  /* --------------------------------------------------- 4 · 지도 저장 도우미 */
  function placeList() {
    return String(S.place || "")
      .split(/\n|,|、|·/g)
      .map(function (x) { return x.trim(); })
      .filter(function (x) { return x.length > 0; })
      .slice(0, 30);
  }
  function placeHTML() {
    COPYMAP.length = 0;
    var list = placeList();
    var rows = list.map(function (name) {
      var q = encodeURIComponent(name);
      return '<div class="bkt-place"><b>' + esc(name) + "</b>" +
        '<span class="btns">' +
          '<a class="bkt-mini-btn" href="https://map.kakao.com/?q=' + q + '" target="_blank" rel="noopener noreferrer">카카오맵</a>' +
          '<a class="bkt-mini-btn" href="https://www.google.com/maps/search/?api=1&query=' + q + '" target="_blank" rel="noopener noreferrer">구글맵</a>' +
        "</span></div>";
    }).join("");
    var iAll = putCopy(list.join("\n"), "", "장소 목록");

    return '' +
      '<section class="bkt-sec">' +
        '<h3>1️⃣ 가 보고 싶은 곳을 적으세요</h3>' +
        '<p class="bkt-hint">한 줄에 한 곳씩 적으면 한 번에 지도 링크를 만들어 드려요. (인스타·유튜브에서 본 곳도 이름만 있으면 돼요)</p>' +
        '<textarea class="bkt-in" id="bktPlaceText" placeholder="도쿄 스카이트리&#10;시부야 스크램블 교차로&#10;이치란 라멘 신주쿠점">' + esc(S.place) + "</textarea>" +
        '<button class="bkt-go" type="button" data-bkt="place">📍 지도 링크 만들기</button>' +
      "</section>" +
      (list.length
        ? '<section class="bkt-sec">' +
            "<h3>2️⃣ 지도로 열기 (" + list.length + "곳)</h3>" +
            rows +
            '<button class="bkt-mini-btn" type="button" data-bkt="copy" data-i="' + iAll + '">📋 이름 모두 복사</button>' +
            '<p class="bkt-note">국내는 <b>카카오맵</b>, 해외는 <b>구글맵</b>이 잘 찾아요. 지도 앱에서 [저장]을 누르면 내 지도에 담겨요.</p>' +
          "</section>"
        : "") +
      '<p class="bkt-note">적은 목록은 이 폰에 저장돼요. 앱을 닫았다 열어도 남아 있어요.</p>';
  }

  /* --------------------------------------------- 5 · 교통·주차·출발시간 */
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function depCalc() {
    var t = String(S.depTime || "").trim();
    if (!/^\d{1,2}:\d{2}$/.test(t)) return null;
    var p = t.split(":");
    var hh = Number(p[0]);
    var mm = Number(p[1]);
    if (hh > 23 || mm > 59) return null;
    var dep = hh * 60 + mm;
    var lead = S.depKind === "dom" ? 90 : 180;
    var mins = num(S.depMins);
    var atAirport = dep - lead;
    var leave = atAirport - mins;
    var fmt = function (v) {
      var day = 0;
      while (v < 0) { v += 1440; day -= 1; }
      while (v >= 1440) { v -= 1440; day += 1; }
      return { h: Math.floor(v / 60), m: v % 60, day: day };
    };
    return { at: fmt(atAirport), leave: fmt(leave), leaveB: fmt(leave - 30), lead: lead, mins: mins };
  }
  function depResultHTML() {
    var r = depCalc();
    if (!r) return '<p class="bkt-hint" style="margin-top:10px">비행기 출발 시각을 넣으면 집에서 나설 시각을 계산해 드려요.</p>';
    var dd = function (x) { return (x.day < 0 ? "전날 " : "") + pad2(x.h) + ":" + pad2(x.m); };
    return '<div class="bkt-result">' +
      '<div class="row"><span class="k">공항에 도착 (출발 ' + (r.lead === 180 ? "3시간" : "1시간 30분") + ' 전)</span><span class="v">' + dd(r.at) + "</span></div>" +
      '<div class="row"><span class="k">집에서 나설 시각</span><span class="v">' + dd(r.leave) + "</span></div>" +
      '<div class="row"><span class="k">여유 있게 가려면</span><span class="v sm">' + dd(r.leaveB) + "</span></div>" +
      "</div>";
  }
  function moveHTML() {
    COPYMAP.length = 0;
    var kindIntl = S.depKind !== "dom";
    return '' +
      '<section class="bkt-sec">' +
        '<h3>🚌 국내 버스·기차</h3>' +
        '<div class="bkt-links">' +
          '<a class="bkt-link" href="https://www.tmoneygo.com/" target="_blank" rel="noopener noreferrer"><span>티머니GO</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.kobus.co.kr/" target="_blank" rel="noopener noreferrer"><span>코버스 (고속버스)</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.bustago.or.kr/" target="_blank" rel="noopener noreferrer"><span>버스타고 (시외버스)</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.letskorail.com/" target="_blank" rel="noopener noreferrer"><span>코레일 (기차)</span><i>↗</i></a>' +
        "</div>" +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>🚗 렌터카</h3>' +
        '<div class="bkt-links">' +
          '<a class="bkt-link" href="https://www.socar.kr/" target="_blank" rel="noopener noreferrer"><span>쏘카 (국내)</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.carmore.kr/" target="_blank" rel="noopener noreferrer"><span>카모아 (국내)</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.klook.com/ko/car-rentals/" target="_blank" rel="noopener noreferrer"><span>클룩 렌터카 (해외)</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.rentalcars.com/ko/" target="_blank" rel="noopener noreferrer"><span>렌터카스 (해외)</span><i>↗</i></a>' +
        "</div>" +
        '<p class="bkt-note">해외 렌터카는 국제운전면허증이 필요해요. 면허증과 여권을 꼭 챙기세요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>🅿️ 공항 주차</h3>' +
        '<div class="bkt-links one">' +
          '<a class="bkt-link strong" href="https://parking.airport.kr/reserve/main" target="_blank" rel="noopener noreferrer"><span>인천공항 주차 예약</span><i>↗</i></a>' +
        "</div>" +
        '<p class="bkt-note">인천공항: <b>입차 45일 전 ~ 4시간 전</b>까지 예약, <b>1일~30일</b> 이용, 예약금 1만 원, 2.8m 넘는 큰 차는 안 돼요.</p>' +
        '<div class="bkt-links one">' +
          '<a class="bkt-link" href="https://www.airport.co.kr/gimhae/index.do" target="_blank" rel="noopener noreferrer"><span>김해공항 주차 현황</span><i>↗</i></a>' +
        "</div>" +
        '<p class="bkt-warn">김해공항은 2026년 1월 1일부터 <b>예약주차가 끝났어요.</b> 도착한 순서대로(P1·P2·P3) 주차하니, 출발 전에 홈페이지에서 빈자리를 확인하고 조금 일찍 도착하세요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>🕐 공항 출발 시간 계산기</h3>' +
        '<p class="bkt-hint">비행기 출발 시각을 넣으면 언제 집에서 나설지 알려 드려요.</p>' +
        '<div class="bkt-chips">' +
          '<button class="bkt-chip' + (kindIntl ? " is-on" : "") + '" type="button" data-bkt="depkind" data-k="intl">✈️ 국제선 (3시간 전)</button>' +
          '<button class="bkt-chip' + (!kindIntl ? " is-on" : "") + '" type="button" data-bkt="depkind" data-k="dom">🇰🇷 국내선 (1시간 30분 전)</button>' +
        "</div>" +
        '<div class="bkt-field"><label for="bktDepTime">비행기 시각</label>' +
          '<input class="bkt-in" id="bktDepTime" type="time" value="' + esc(S.depTime) + '" />' +
        "</div>" +
        '<div class="bkt-field"><label for="bktDepMins">공항까지</label>' +
          '<input class="bkt-in" id="bktDepMins" type="number" inputmode="numeric" min="0" step="10" value="' + esc(String(S.depMins || "")) + '" placeholder="분 (예: 90)" />' +
        "</div>" +
        '<div id="bktDepOut">' + depResultHTML() + "</div>" +
        '<p class="bkt-note">짐 맡기고 탑승구까지 걷는 시간이 있어요. 여유 있게 30분 더 잡은 시각도 같이 알려 드려요.</p>' +
      "</section>";
  }

  /* --------------------------------------------------- 6 · 경비·1/N 정산 */
  var MONEY_FIELDS = [
    { k: "air", ic: "✈️", label: "항공권", unit: "1명당" },
    { k: "stay", ic: "🏨", label: "숙박", unit: "1박" },
    { k: "food", ic: "🍚", label: "식비", unit: "1명·하루" },
    { k: "traffic", ic: "🚌", label: "교통", unit: "전체" },
    { k: "ticket", ic: "🎟️", label: "입장권", unit: "1명당" },
    { k: "etc", ic: "🛍️", label: "기타", unit: "전체" }
  ];
  function moneyTotal() {
    var m = S.money;
    var pax = Math.max(1, num(m.pax) || 1);
    var nights = num(m.nights);
    var days = Math.max(1, num(m.days) || 1);
    return num(m.air) * pax + num(m.stay) * nights + num(m.food) * pax * days +
      num(m.traffic) + num(m.ticket) * pax + num(m.etc);
  }
  function moneyResultHTML() {
    var m = S.money;
    var pax = Math.max(1, num(m.pax) || 1);
    var total = moneyTotal();
    var per = Math.ceil(total / pax);
    return '<div class="bkt-result">' +
      '<div class="row"><span class="k">모두 합친 경비</span><span class="v" id="bktMoneyTotal">' + won(total) + "</span></div>" +
      '<div class="row"><span class="k">1인당 (' + pax + "명)</span><span class=\"v\" id=\"bktMoneyPer\">" + won(per) + "</span></div>" +
      "</div>";
  }
  function moneyHTML() {
    COPYMAP.length = 0;
    var m = S.money;
    var fields = MONEY_FIELDS.map(function (f) {
      return '<div class="bkt-field"><label for="bktM_' + f.k + '">' + f.ic + " " + f.label + "</label>" +
        '<input class="bkt-in" id="bktM_' + f.k + '" data-mk="' + f.k + '" type="number" inputmode="numeric" min="0" step="1000" value="' + (num(m[f.k]) ? num(m[f.k]) : "") + '" placeholder="' + f.unit + '" />' +
        "</div>";
    }).join("");

    return '' +
      '<section class="bkt-sec">' +
        '<h3>👥 몇 명, 며칠 가나요?</h3>' +
        '<div class="bkt-two">' +
          '<div class="bkt-field"><label for="bktM_pax">인원</label><input class="bkt-in" id="bktM_pax" data-mk="pax" type="number" inputmode="numeric" min="1" value="' + (num(m.pax) || 1) + '" /></div>' +
          '<div class="bkt-field"><label for="bktM_nights">숙박</label><input class="bkt-in" id="bktM_nights" data-mk="nights" type="number" inputmode="numeric" min="0" value="' + (num(m.nights) ? num(m.nights) : "") + '" placeholder="박" /></div>' +
        "</div>" +
        '<div class="bkt-field"><label for="bktM_days">여행 일수</label><input class="bkt-in" id="bktM_days" data-mk="days" type="number" inputmode="numeric" min="1" value="' + (num(m.days) || 1) + '" /></div>' +
        '<p class="bkt-hint">숙박(박)을 넣으면 일수는 자동으로 +1 맞춰 드려요.</p>' +
      "</section>" +
      '<section class="bkt-sec">' +
        '<h3>💵 경비를 넣으세요</h3>' +
        fields +
        '<p class="bkt-note">숙박은 <b>1박 요금</b>, 식비는 <b>1명이 하루에 쓰는 돈</b>으로 넣으면 돼요. 교통·기타는 전체 금액이에요.</p>' +
      "</section>" +
      '<section class="bkt-sec">' +
        '<div id="bktMoneyOut">' + moneyResultHTML() + "</div>" +
        '<button class="bkt-mini-btn" type="button" data-bkt="moneyreset" style="margin-top:8px">↺ 금액 지우기</button>' +
        '<p class="bkt-note">1인당은 1원 올려 계산해요. 더 낸 사람이 있으면 그 차액만 받으면 돼요.</p>' +
      "</section>";
  }

  /* ------------------------------------------------- 7 · ESTA·반려동물 */
  function papersHTML() {
    COPYMAP.length = 0;
    return '' +
      '<section class="bkt-sec">' +
        '<h3>🛂 미국 ESTA (전자여행허가)</h3>' +
        '<p class="bkt-hint">미국을 비자 없이 90일 이내로 다녀올 때 필요해요. 공식 사이트에서 직접 신청하면 <b>$40.62</b>(신청 $10.62 + 승인 $30)예요.</p>' +
        '<div class="bkt-links one">' +
          '<a class="bkt-link strong" href="https://esta.cbp.dhs.gov/" target="_blank" rel="noopener noreferrer"><span>공식 ESTA 신청 (미국 정부)</span><i>↗</i></a>' +
        "</div>" +
        '<p class="bkt-warn">검색에 나오는 <b>대행 사이트</b>는 같은 신청에 돈을 더 받아요. 주소가 <b>esta.cbp.dhs.gov</b>인지 꼭 확인하세요.</p>' +
        '<p class="bkt-note">승인되면 보통 2년 동안 쓸 수 있어요(여권 만료일까지). 비행기 타기 전에 승인이 있어야 하니 미리 신청하세요.</p>' +
      "</section>" +

      '<section class="bkt-sec">' +
        '<h3>🐾 반려동물과 해외여행</h3>' +
        '<p class="bkt-hint">나라마다 규정이 달라요. 아래 순서대로 준비하면 돼요.</p>' +
        '<ol class="bkt-steps">' +
          "<li><b>수입국 규정 확인</b> — 대사관이나 그 나라 동물검역기관에 묻고, 항체 검사·대기 기간이 있는지 확인해요.</li>" +
          "<li><b>마이크로칩(ISO 11784/11785) 이식</b> — 없으면 귀국할 때 계류 검역을 받아요.</li>" +
          "<li><b>광견병 예방접종·건강증명서</b> — 동물병원에서 발급받아요.</li>" +
          "<li><b>항공사 규정 확인</b> — 기내인지 화물인지, 케이지 크기와 마리 수를 확인해요.</li>" +
          "<li><b>공항에서 검역 신청</b> — 농림축산검역본부 사무소에서 검역증명서를 받아요(수수료 1만 원).</li>" +
          "<li><b>귀국할 때</b> — 수출국 정부 검역증명서, 마이크로칩 번호, 광견병 항체가 0.5 IU/㎖ 이상(채혈일이 도착 24개월 이내)을 확인해요. 9마리 이하는 미리 신고하지 않아도 돼요.</li>" +
        "</ol>" +
        '<div class="bkt-links">' +
          '<a class="bkt-link" href="https://www.qia.go.kr/livestock/qua/livestock_outforeign_hygiene_inf.jsp" target="_blank" rel="noopener noreferrer"><span>개·고양이 검역절차</span><i>↗</i></a>' +
          '<a class="bkt-link" href="https://www.qia.go.kr/animal/prevent/listwebQiaCom.do?type=95_dogcatexp" target="_blank" rel="noopener noreferrer"><span>수출국가별 검역조건</span><i>↗</i></a>' +
        "</div>" +
        '<p class="bkt-note">항체 검사는 결과가 나오기까지 시간이 걸려요. 출국 날짜가 정해지면 동물병원과 먼저 상의하세요.</p>' +
      "</section>";
  }

  /* ------------------------------------------------------------- 그리기 */
  var VIEW = { screen: "menu", tool: "" };
  var RENDER = {
    flight: flightHTML,
    stay: stayHTML,
    talk: talkHTML,
    place: placeHTML,
    move: moveHTML,
    money: moneyHTML,
    papers: papersHTML
  };
  function toolMeta(k) {
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].k === k) return TOOLS[i];
    return null;
  }
  function render() {
    var title = $("#bktTitle");
    var back = $("#bktBack");
    var body = $("#bktBody");
    if (!title || !back || !body) return;
    if (VIEW.screen === "menu") {
      title.textContent = "🧰 여행 만능도구";
      back.hidden = true;
      body.innerHTML = menuHTML();
    } else {
      var t = toolMeta(VIEW.tool);
      title.textContent = t ? t.ic + " " + t.n : "🧰 여행 만능도구";
      back.hidden = false;
      var fn = RENDER[VIEW.tool];
      body.innerHTML = fn ? fn() : menuHTML();
    }
    body.scrollTop = 0;
  }
  function showMenu() { VIEW = { screen: "menu", tool: "" }; render(); }
  function showTool(k) {
    if (!toolMeta(k)) return;
    VIEW = { screen: "tool", tool: k };
    render();
  }

  function openPanel() {
    var sheet = $("#bktSheet");
    if (!sheet) return;
    sheet.hidden = false;
    document.body.classList.add("bko-lock");
    showMenu();
  }
  function closePanel() {
    var sheet = $("#bktSheet");
    if (sheet) sheet.hidden = true;
    document.body.classList.remove("bko-lock");
  }

  /* ------------------------------------------------------------- 이벤트 */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-bkt]");
    if (!el) return;
    var act = el.getAttribute("data-bkt");

    if (act === "open") { openPanel(); return; }
    if (act === "close") { closePanel(); return; }
    if (act === "menu") { showMenu(); return; }
    if (act === "tool") { showTool(el.getAttribute("data-k")); return; }

    if (act === "copy") {
      var c = COPYMAP[Number(el.getAttribute("data-i"))];
      if (c) copyText(c.text, c.label);
      return;
    }
    if (act === "say") {
      var s = COPYMAP[Number(el.getAttribute("data-i"))];
      if (s) speak(s.text, s.tts);
      return;
    }
    if (act === "lang") {
      var w = el.getAttribute("data-w");
      var lk = el.getAttribute("data-k");
      if (w === "stay") S.stayLang = lk;
      else S.talkLang = lk;
      saveNow();
      render();
      return;
    }
    if (act === "stay") {
      S.stayPick = Number(el.getAttribute("data-i")) || 0;
      saveNow();
      render();
      return;
    }
    if (act === "cat") {
      S.talkCat = el.getAttribute("data-k") || "food";
      saveNow();
      render();
      return;
    }
    if (act === "place") {
      var ta = $("#bktPlaceText");
      if (ta) S.place = ta.value;
      saveNow();
      render();
      var box = $("#bktSheet .bkt-body");
      if (box && placeList().length === 0) toast("장소를 한 줄에 하나씩 적어 주세요");
      return;
    }
    if (act === "staymemo") {
      var nEl = $("#bktStayName");
      var sEl = $("#bktStaySite");
      var pEl = $("#bktStayPrice");
      var nm = String((nEl && nEl.value) || "").trim();
      var st = String((sEl && sEl.value) || "").trim();
      var pv2 = num(pEl && pEl.value);
      if (!nm) { toast("숙소명을 적어 주세요"); return; }
      if (!pv2) { toast("1박 가격을 숫자로 적어 주세요"); return; }
      S.stayMemo = (S.stayMemo || []).concat([{ n: nm.slice(0, 24), s: st.slice(0, 16), p: pv2 }]).slice(-8);
      saveNow();
      render();
      toast("숙소 가격을 적어 뒀어요");
      return;
    }
    if (act === "staymemodel") {
      var si = Number(el.getAttribute("data-i")) || 0;
      S.stayMemo.splice(si, 1);
      saveNow();
      render();
      return;
    }
    if (act === "memo") {
      var pin = $("#bktPriceIn");
      var pv = num(pin && pin.value);
      if (!pv) { toast("가격을 숫자로 적어 주세요"); return; }
      var d = new Date();
      S.memo = (S.memo || []).concat([{ at: (d.getMonth() + 1) + "/" + d.getDate(), price: pv }]).slice(-8);
      saveNow();
      render();
      toast("가격을 적어 뒀어요");
      return;
    }
    if (act === "memodel") {
      var i = Number(el.getAttribute("data-i")) || 0;
      S.memo.splice(i, 1);
      saveNow();
      render();
      return;
    }
    if (act === "depkind") {
      S.depKind = el.getAttribute("data-k") === "dom" ? "dom" : "intl";
      saveNow();
      render();
      return;
    }
    if (act === "moneyreset") {
      S.money = { pax: 2, nights: 3, days: 4, air: 0, stay: 0, food: 0, traffic: 0, ticket: 0, etc: 0 };
      saveNow();
      render();
      return;
    }
  });

  /* 입력 — 화면을 다시 그리지 않고 결과만 바꾼다(글자를 치는 중에 커서가 날아가지 않게) */
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el || !el.id) return;

    if (el.id === "bktPlaceText") {
      S.place = el.value;
      save();
      return;
    }
    if (el.id === "bktDepTime") {
      S.depTime = el.value;
      var out = $("#bktDepOut");
      if (out) out.innerHTML = depResultHTML();
      save();
      return;
    }
    if (el.id === "bktDepMins") {
      S.depMins = num(el.value);
      var out2 = $("#bktDepOut");
      if (out2) out2.innerHTML = depResultHTML();
      save();
      return;
    }
    var mk = el.getAttribute("data-mk");
    if (mk) {
      S.money[mk] = num(el.value);
      if (mk === "nights") {
        var daysEl = $("#bktM_days");
        S.money.days = Math.max(1, num(el.value) + 1);
        if (daysEl) daysEl.value = S.money.days;
      }
      var mo = $("#bktMoneyOut");
      if (mo) mo.innerHTML = moneyResultHTML();
      save();
      return;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var sheet = $("#bktSheet");
    if (!sheet || sheet.hidden) return;
    if (VIEW.screen === "tool") showMenu();
    else closePanel();
  });

  /* 폰 뒤로가기로 창이 닫히면(앱이 hidden을 켠다) 다시 열 때 메뉴부터 보이게 */
  function watchHidden() {
    var sheet = $("#bktSheet");
    if (!sheet || !window.MutationObserver) return;
    try {
      new MutationObserver(function () {
        if (sheet.hidden) {
          document.body.classList.remove("bko-lock");
          if (VIEW.screen !== "menu") VIEW = { screen: "menu", tool: "" };
        }
      }).observe(sheet, { attributes: true, attributeFilter: ["hidden"] });
    } catch (e) {}
  }

  function boot() {
    render();
    watchHidden();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  /* 밖에서도 쓸 수 있게 (앱의 언어 바꾸기 등에서 다시 그릴 때) */
  window.BKTOOLS = {
    open: openPanel,
    close: closePanel,
    menu: showMenu,
    version: 143
  };
})();
