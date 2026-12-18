/* ==========================================================================
   BK TRAVEL — 6개 국어 지원 (i18n)
   - 한국어(ko) · English(en) · 日本語(ja) · 中文(zh) · Tiếng Việt(vi) · Español(es)
   - 화면에 이미 그려진 한국어 글자를 "같은 글자" 사전으로 바꿔 준다.
     (app.js·room.js가 만드는 화면도 자동으로 바뀌도록 화면을 지켜본다)
   - 선택한 언어는 localStorage(bkTravel.lang.v1)에 저장한다.
   ========================================================================== */
(function () {
  "use strict";

  var LKEY = "bkTravel.lang.v1";
  var LANGS = [
    { id: "ko", name: "한국어", sub: "Korean", cc: "🇰🇷", loc: "ko-KR" },
    { id: "en", name: "English", sub: "English", cc: "🇬🇧", loc: "en-US" },
    { id: "ja", name: "日本語", sub: "Japanese", cc: "🇯🇵", loc: "ja-JP" },
    { id: "zh", name: "中文", sub: "Chinese", cc: "🇨🇳", loc: "zh-CN" },
    { id: "vi", name: "Tiếng Việt", sub: "Vietnamese", cc: "🇻🇳", loc: "vi-VN" },
    { id: "es", name: "Español", sub: "Spanish", cc: "🇪🇸", loc: "es-ES" },
  ];
  var IDS = LANGS.map(function (l) {
    return l.id;
  });

  /* 표의 한 줄 = [한국어, English, 日本語, 中文, Tiếng Việt, Español] */
  var TBL = [
    /* ---------- 머리말 · 인사 ---------- */
    ["여행이 처음이어도 괜찮아요", "It's okay if this is your first trip", "初めての旅行でも大丈夫", "第一次旅行也没关系", "Lần đầu đi du lịch cũng không sao", "Aunque sea tu primer viaje, no pasa nada"],
    ["가고 싶은 곳만", "Just choose", "行きたい場所だけ", "想去的地方", "Chỉ cần chọn", "Elige solo"],
    ["골라 주세요", "where you want to go", "選んでください", "选一下就好", "nơi bạn muốn đến", "el destino que quieras"],
    ["예약부터 준비물까지 한 번에", "Bookings and packing, all in one place", "予約から持ち物までまとめて", "从预订到行李，一站搞定", "Từ đặt chỗ đến hành lý, một chỗ", "De reservas a equipaje, en un solo lugar"],
    ["언어 선택", "Choose language", "言語を選ぶ", "选择语言", "Chọn ngôn ngữ", "Elegir idioma"],
    ["앱 링크 복사", "Copy app link", "アプリリンクをコピー", "复制应用链接", "Sao chép liên kết ứng dụng", "Copiar enlace de la app"],
    ["앱 링크를 복사했어요! 카톡에 붙여넣기 하세요", "App link copied! Paste it in KakaoTalk", "アプリのリンクをコピーしました！カカオトークに貼り付けてください", "已复制应用链接！请粘贴到KakaoTalk", "Đã sao chép liên kết ứng dụng! Hãy dán vào KakaoTalk", "¡Enlace de la app copiado! Pégalo en KakaoTalk"],
    ["앱 주소", "App address", "アプリのアドレス", "应用地址", "Địa chỉ ứng dụng", "Dirección de la app"],
    ["주소를 길게 눌러 복사해 주세요", "Press and hold the address to copy it", "アドレスを長押ししてコピーしてください", "请长按地址进行复制", "Hãy nhấn giữ địa chỉ để sao chép", "Mantén pulsada la dirección para copiarla"],
    ["닫기", "Close", "閉じる", "关闭", "Đóng", "Cerrar"],

    /* ---------- 탭 ---------- */
    ["여행짜기", "Plan trip", "旅行プラン", "制定行程", "Lên kế hoạch", "Planear"],
    ["예약하기", "Book", "予約", "预订", "Đặt chỗ", "Reservar"],
    ["준비물", "Packing", "持ち物", "行李清单", "Đồ cần mang", "Equipaje"],
    ["모임방", "Group room", "グループ", "群聊房", "Phòng nhóm", "Sala de grupo"],
    ["여행중", "On the trip", "旅行中", "旅途中", "Đang đi", "En viaje"],

    /* ---------- 탭 위 한 줄 안내 ---------- */
    ["예약은 위에서부터 순서대로 하면 돼요", "Book from the top, one step at a time.", "上から順番に予約すればOK。", "从上往下按顺序预订就好。", "Đặt chỗ lần lượt từ trên xuống nhé.", "Reserva desde arriba, paso a paso."],
    ["먼저 '여행짜기'에서 여행을 골라 주세요", "First pick a trip in \"Plan trip\".", "まず「旅行プラン」で旅行を選んでください。", "请先在“制定行程”里选一个旅行。", "Trước tiên hãy chọn chuyến đi ở \"Lên kế hoạch\".", "Primero elige un viaje en \"Planear\"."],
    ["챙긴 것만 체크하세요", "Tick what you have packed", "持って行くものだけチェック", "打包好的就打勾", "Đánh dấu món đã chuẩn bị", "Marca lo que ya tienes"],
    ["여행을 고르면 챙길 것을 알려드려요", "Pick a trip and I'll list what to pack.", "旅行を選ぶと持ち物を教えます。", "选好旅行，我会告诉你带什么。", "Chọn chuyến đi, tôi sẽ gợi ý đồ cần mang.", "Elige un viaje y te diré qué llevar."],
    ["일행과 일정·사진을 같이 봐요", "Share plans and photos with your group.", "仲間と予定・写真を共有。", "和同伴一起看行程和照片。", "Cùng nhóm xem lịch và ảnh.", "Comparte plan y fotos con el grupo."],
    ["여행 중에 여기만 보면 돼요", "Everything you need during the trip is here.", "旅行中はここを見るだけ。", "旅途中只看这里就好。", "Trong chuyến đi chỉ cần xem ở đây.", "Durante el viaje, mira solo aquí."],
    ["여행을 고르면 일정·지도·회화를 모아 드려요", "Pick a trip and I'll gather the plan, maps and phrases.", "旅行を選ぶと予定・地図・会話をまとめます。", "选好旅行，我会整理行程、地图和常用语。", "Chọn chuyến đi, tôi gom lịch, bản đồ và mẫu câu.", "Elige un viaje y reúno plan, mapas y frases."],

    /* ---------- 1·2·3단계 ---------- */
    ["어디 갈까요?", "Where to?", "どこへ行く？", "去哪里？", "Đi đâu?", "¿A dónde?"],
    ["언제·몇 명?", "When · How many?", "いつ・何人？", "何时·几人？", "Khi nào · Mấy người?", "¿Cuándo · Cuántos?"],
    ["준비 끝!", "Ready!", "準備完了！", "准备完成！", "Xong rồi!", "¡Listo!"],
    ["예약·확정", "Book & confirm", "予約・確定", "预订·确认", "Đặt & xác nhận", "Reservar y confirmar"],
    ["예약·확정하기", "Book & confirm", "予約・確定する", "预订并确认", "Đặt & xác nhận", "Reservar y confirmar"],
    ["일정 고치기", "Edit plan", "予定を直す", "修改行程", "Sửa lịch", "Editar plan"],
    ["일정 지우기", "Delete plan", "予定を消す", "删除行程", "Xóa lịch", "Borrar plan"],
    ["어디로 가시나요?", "Where are you going?", "どこへ行きますか？", "您要去哪里？", "Bạn đi đâu?", "¿A dónde vas?"],
    ["한 곳만 콕 누르면 다음으로 넘어가요", "Tap one place and you move on to the next step.", "1か所タップすれば次へ進みます。", "点一个地方就进入下一步。", "Chạm một nơi là sang bước tiếp.", "Toca un lugar y pasas al siguiente paso."],
    ["국내 여행", "Domestic", "国内旅行", "国内游", "Trong nước", "Viaje nacional"],
    ["해외 여행", "Abroad", "海外旅行", "出国游", "Nước ngoài", "Viaje al extranjero"],
    ["출발지·이동수단 바꾸기", "Change departure & transport", "出発地・移動手段を変える", "更改出发地和交通", "Đổi nơi đi & phương tiện", "Cambiar salida y transporte"],
    ["다음으로", "Next", "次へ", "下一步", "Tiếp theo", "Siguiente"],
    ["모임방 불러오기", "Load group room", "グループを読み込む", "载入群聊房", "Tải phòng nhóm", "Cargar sala"],
    ["방을 고르면 여행지·인원이 저절로 맞춰져요", "Pick a room and the destination and headcount fill in.", "部屋を選ぶと旅行先・人数が自動で入ります。", "选好房间，目的地和人数会自动填好。", "Chọn phòng là điểm đến và số người tự điền.", "Elige una sala y se completan destino y personas."],
    ["여행지를 아직 안 정했어요", "No destination yet", "旅行先はまだ未定", "还没定目的地", "Chưa chọn điểm đến", "Aún sin destino"],
    ["내가 정한 여행지", "My own place", "自分で決めた場所", "我自己定的地方", "Nơi tôi tự chọn", "Mi propio lugar"],
    ["넣기", "Add", "追加", "添加", "Thêm", "Añadir"],
    ["현재 위치 쓰기", "Use my location", "現在地を使う", "使用当前位置", "Dùng vị trí hiện tại", "Usar mi ubicación"],
    ["한 번만 확인하고 저장해요", "Checked once and saved", "一度確認して保存します", "只确认一次并保存", "Xác nhận một lần rồi lưu", "Se comprueba una vez y se guarda"],
    ["어떻게 갈까요?", "How will you go?", "どうやって行く？", "怎么去？", "Đi bằng gì?", "¿Cómo vas?"],
    ["어디서, 어떻게 가나요?", "From where, and how?", "どこから、どうやって？", "从哪里、怎么去？", "Từ đâu và đi thế nào?", "¿Desde dónde y cómo?"],
    ["출발 도시와 이동수단을 고르면 가는 방법을 맞춰 드려요", "Pick a city and transport, and I'll match the route.", "出発地と移動手段を選ぶと行き方を合わせます。", "选好出发城市和交通方式，我会配好路线。", "Chọn thành phố và phương tiện, tôi khớp đường đi.", "Elige ciudad y transporte y ajusto la ruta."],
    ["어디서 출발하나요?", "Where do you depart from?", "どこから出発しますか？", "从哪里出发？", "Khởi hành từ đâu?", "¿Desde dónde sales?"],
    ["공항을 고르면 항공권 최저가를 바로 찾아 드려요", "Pick an airport and I'll look up the lowest fares.", "空港を選ぶと最安の航空券を探します。", "选好机场就帮你找最便宜的机票。", "Chọn sân bay, tôi tìm vé rẻ nhất.", "Elige aeropuerto y busco el vuelo más barato."],
    ["다른 곳을 직접 적어도 돼요 (예: 경주)", "Or type another place (e.g. Gyeongju)", "他の場所を直接入力もOK（例：慶州）", "也可以直接输入别的地方（例：庆州）", "Có thể tự ghi nơi khác (vd: Gyeongju)", "También puedes escribir otro lugar (ej. Gyeongju)"],
    ["다른 도시 직접 입력 (예: 오사카, 파리)", "Type another city (e.g. Osaka, Paris)", "別の都市を直接入力（例：大阪、パリ）", "直接输入其他城市（例：大阪、巴黎）", "Tự ghi thành phố khác (vd: Osaka, Paris)", "Escribe otra ciudad (ej. Osaka, París)"],
    ["다른 해외 도시를 직접 적어도 돼요 (예: 발리, 파리)", "Or type another city abroad (e.g. Bali, Paris)", "海外の都市を直接入力もOK（例：バリ、パリ）", "也可以直接输入海外城市（例：巴厘岛、巴黎）", "Có thể ghi thành phố nước ngoài (vd: Bali, Paris)", "También otra ciudad extranjera (ej. Bali, París)"],
    ["다른 곳을 직접 적어도 돼요 (예: 인천)", "Or type another place (e.g. Incheon)", "他の場所を直接入力もOK（例：仁川）", "也可以直接输入别的地方（例：仁川）", "Có thể ghi nơi khác (vd: Incheon)", "También otro lugar (ej. Incheon)"],

    /* ---------- 도시 · 여행지 이름 ---------- */
    ["제주도", "Jeju Island", "済州島", "济州岛", "Đảo Jeju", "Isla de Jeju"],
    ["부산", "Busan", "釜山", "釜山", "Busan", "Busan"],
    ["강릉", "Gangneung", "江陵", "江陵", "Gangneung", "Gangneung"],
    ["여수", "Yeosu", "麗水", "丽水", "Yeosu", "Yeosu"],
    ["오키나와", "Okinawa", "沖縄", "冲绳", "Okinawa", "Okinawa"],
    ["도쿄", "Tokyo", "東京", "东京", "Tokyo", "Tokio"],
    ["다낭", "Da Nang", "ダナン", "岘港", "Đà Nẵng", "Da Nang"],
    ["방콕", "Bangkok", "バンコク", "曼谷", "Bangkok", "Bangkok"],
    ["광양·순천", "Gwangyang·Suncheon", "光陽・順天", "光阳·顺天", "Gwangyang·Suncheon", "Gwangyang·Suncheon"],
    ["서울", "Seoul", "ソウル", "首尔", "Seoul", "Seúl"],
    ["대전", "Daejeon", "大田", "大田", "Daejeon", "Daejeon"],
    ["대구", "Daegu", "大邱", "大邱", "Daegu", "Daegu"],
    ["광주", "Gwangju", "光州", "光州", "Gwangju", "Gwangju"],
    ["전주", "Jeonju", "全州", "全州", "Jeonju", "Jeonju"],
    ["인천", "Incheon", "仁川", "仁川", "Incheon", "Incheon"],

    /* ---------- 여행지 한 줄 소개 ---------- */
    ["비행기 1시간 · 바다와 오름", "1h flight · sea & hills", "飛行機1時間・海とオルム", "飞行1小时 · 大海与山丘", "Bay 1 giờ · biển và đồi", "1 h de vuelo · mar y colinas"],
    ["기차 1시간 20분 · 바다와 야경", "1h20m by train · sea & night view", "電車1時間20分・海と夜景", "火车1小时20分 · 大海与夜景", "Tàu 1g20 · biển và cảnh đêm", "1 h 20 en tren · mar y noche"],
    ["차로 4시간 30분 · 커피와 바다", "4.5h by car · coffee & sea", "車で4時間30分・コーヒーと海", "开车4小时30分 · 咖啡与大海", "Xe 4g30 · cà phê và biển", "4,5 h en coche · café y mar"],
    ["버스 40분 · 밤바다와 낭만", "40 min by bus · night sea", "バス40分・夜の海とロマン", "公交40分 · 夜海与浪漫", "Xe buýt 40 phút · biển đêm", "40 min en bus · mar nocturno"],
    ["비행기 2시간 20분 · 바다와 수족관", "2h20m flight · sea & aquarium", "飛行機2時間20分・海と水族館", "飞行2小时20分 · 大海与水族馆", "Bay 2g20 · biển và thủy cung", "2 h 20 de vuelo · mar y acuario"],
    ["비행기 2시간 20분 · 도시와 먹거리", "2h20m flight · city & food", "飛行機2時間20分・街とグルメ", "飞行2小时20分 · 城市与美食", "Bay 2g20 · phố và ẩm thực", "2 h 20 de vuelo · ciudad y comida"],
    ["비행기 4시간 30분 · 바다와 야시장", "4h30m flight · sea & night market", "飛行機4時間30分・海と夜市", "飞行4小时30分 · 大海与夜市", "Bay 4g30 · biển và chợ đêm", "4 h 30 de vuelo · mar y mercado nocturno"],
    ["비행기 5시간 40분 · 사원과 야시장", "5h40m flight · temples & night market", "飛行機5時間40分・寺院と夜市", "飞行5小时40分 · 寺庙与夜市", "Bay 5g40 · đền và chợ đêm", "5 h 40 de vuelo · templos y mercado nocturno"],

    /* ---------- 이동수단 ---------- */
    ["자차", "My car", "マイカー", "自驾", "Xe nhà", "Coche propio"],
    ["버스", "Bus", "バス", "巴士", "Xe buýt", "Autobús"],
    ["기차", "Train", "電車", "火车", "Tàu", "Tren"],
    ["비행기", "Flight", "飛行機", "飞机", "Máy bay", "Avión"],

    /* ---------- 2단계 ---------- */
    ["언제, 몇 명이 가나요?", "When are you going, and how many?", "いつ、何人で行きますか？", "什么时候、几个人？", "Khi nào, mấy người?", "¿Cuándo vas y cuántos?"],
    ["날짜를 몰라도 괜찮아요. 나중에 정해도 돼요", "No date yet? That's fine — decide later.", "日付が決まっていなくても大丈夫。後で決められます。", "不知道日期也没关系，之后定也行。", "Chưa biết ngày cũng được, để sau cũng ok.", "¿Sin fecha? No pasa nada, decídela luego."],
    ["출발일", "Departure", "出発日", "出发日", "Ngày đi", "Salida"],
    ["며칠", "How long", "日数", "天数", "Số ngày", "Duración"],
    ["인원", "People", "人数", "人数", "Số người", "Personas"],
    ["여행 스타일", "Travel style", "旅行スタイル", "旅行风格", "Phong cách", "Estilo de viaje"],
    ["당일치기", "Day trip", "日帰り", "一日游", "Trong ngày", "De un día"],
    ["1박 2일", "1 night, 2 days", "1泊2日", "2天1晚", "2 ngày 1 đêm", "2 días, 1 noche"],
    ["2박 3일", "2 nights, 3 days", "2泊3日", "3天2晚", "3 ngày 2 đêm", "3 días, 2 noches"],
    ["3박 4일", "3 nights, 4 days", "3泊4日", "4天3晚", "4 ngày 3 đêm", "4 días, 3 noches"],
    ["4박 5일", "4 nights, 5 days", "4泊5日", "5天4晚", "5 ngày 4 đêm", "5 días, 4 noches"],
    ["날짜를 고르면 며칠인지 알려드려요", "Pick a date and I'll show how many days it is.", "日付を選ぶと何日間か表示します。", "选好日期就告诉你几天。", "Chọn ngày, tôi cho biết mấy ngày.", "Elige la fecha y te digo cuántos días."],
    ["휴양·힐링", "Relax", "のんびり", "休闲治愈", "Nghỉ dưỡng", "Descanso"],
    ["맛집·관광", "Food & sights", "グルメ・観光", "美食·观光", "Ăn uống & tham quan", "Comida y turismo"],
    ["액티비티", "Activities", "アクティビティ", "活动体验", "Hoạt động", "Aventura"],
    ["이전", "Back", "戻る", "上一步", "Quay lại", "Atrás"],
    ["내 여행 만들기!", "Make my trip!", "私の旅行を作る！", "生成我的行程！", "Tạo chuyến của tôi!", "¡Crear mi viaje!"],
    ["여행 이름", "Trip name", "旅行の名前", "旅行名称", "Tên chuyến đi", "Nombre del viaje"],
    ["선택", "optional", "任意", "可选", "tùy chọn", "opcional"],
    ["예: 우리 가족 제주 여행", "e.g. Our family Jeju trip", "例：家族で済州旅行", "例：我们家的济州之旅", "vd: Chuyến Jeju của gia đình", "ej. Viaje familiar a Jeju"],
    ["비워 두면 ‘{name}’ 이름으로 저장돼요", "If blank, it is saved as \"{name}\"", "空のままなら「{name}」として保存されます", "留空就按“{name}”保存", "Để trống thì lưu với tên \"{name}\"", "Si lo dejas vacío se guarda como «{name}»"],
    ["여행지를 고르면 이름을 정할 수 있어요", "Pick a destination and you can name the trip", "旅行先を選ぶと名前を決められます", "选好目的地就能定名字", "Chọn điểm đến rồi đặt tên chuyến đi", "Elige un destino y podrás ponerle nombre"],
    ["여행 이름 (예: 우리 가족 제주 여행)", "Trip name (e.g. Our family Jeju trip)", "旅行の名前（例：家族で済州旅行）", "旅行名称（例：我们家的济州之旅）", "Tên chuyến đi (vd: Chuyến Jeju của gia đình)", "Nombre del viaje (ej. Viaje familiar a Jeju)"],

    /* ---------- 3단계 ---------- */
    ["여행 준비가 다 됐어요!", "Your trip is ready!", "旅行の準備ができました！", "旅行准备完成！", "Chuyến đi đã sẵn sàng!", "¡Tu viaje está listo!"],
    ["예약하기 보기", "See bookings", "予約を見る", "看预订", "Xem đặt chỗ", "Ver reservas"],
    ["내 모임방 바로 가기", "Go to my group room", "マイグループへ", "进入我的群聊房", "Vào phòng nhóm của tôi", "Ir a mi sala de grupo"],
    ["참여 중인 모임방이 아직 없어요", "You have no group rooms yet", "参加中のグループはまだありません", "还没有加入的群聊房", "Bạn chưa có phòng nhóm nào", "Aún no tienes salas de grupo"],
    ["새 모임방 만들기", "Create a new group room", "新しいグループを作る", "新建群聊房", "Tạo phòng nhóm mới", "Crear sala de grupo"],
    ["지금 이 방", "This room", "今のグループ", "当前群聊房", "Phòng này", "Esta sala"],
    ["친구에게 앱 추천하기", "Recommend the app to a friend", "友だちにアプリをすすめる", "推荐给朋友", "Giới thiệu app cho bạn", "Recomendar la app a un amigo"],
    ["처음부터 다시 고르기", "Start over", "最初から選び直す", "从头再选", "Chọn lại từ đầu", "Empezar de nuevo"],
    ["여기서 바로 다음 할 일을 골라 보세요", "Pick your next step right here.", "ここから次の一歩を選べます。", "在这里选下一步做什么。", "Chọn việc tiếp theo ở đây.", "Elige aquí tu siguiente paso."],

    /* ---------- 공통 ---------- */
    ["바꾸기", "Change", "変更", "更改", "Đổi", "Cambiar"],
    ["일정 수정", "Edit plan", "予定を修正", "修改行程", "Sửa lịch trình", "Editar plan"],
    ["여행 일정을 삭제할까요?", "Delete this trip?", "旅行の予定を削除しますか？", "要删除这个行程吗？", "Xóa lịch trình này?", "¿Eliminar este viaje?"],
    ["여행 일정 삭제", "Delete this trip", "旅行の予定を削除", "删除这个行程", "Xóa lịch trình này", "Eliminar este viaje"],
    ["지금 여행과 예약·준비물 체크, 📋 내 여행에 저장된 기록까지 지워지고 처음 화면으로 돌아가요. 모임방 대화·사진과 여권 정보는 그대로예요.", "This deletes this trip, the booking and packing checks and its record in My trips, and goes back to the start. Group chat, photos and passport info stay.", "今の旅行と予約・持ち物チェック、「マイ旅行」の記録まで消えて最初の画面に戻ります。グループの会話・写真とパスポート情報は残ります。", "现在的旅行和预订、行李勾选，以及“我的旅行”里的记录都会被删除，回到首页。群聊、照片和护照信息保留。", "Xóa chuyến này, dấu đặt chỗ/đồ mang và cả ghi chú trong Chuyến của tôi, rồi về màn hình đầu. Chat, ảnh nhóm và hộ chiếu vẫn giữ.", "Se borra este viaje, las marcas de reservas y equipaje y su registro en Mis viajes, y vuelve al inicio. El chat, las fotos y el pasaporte se mantienen."],
    ["삭제하기", "Delete", "削除する", "删除", "Xóa", "Eliminar"],
    ["여행 일정을 삭제했어요. 처음부터 다시 골라 주세요 ✈️", "Trip deleted. Start again from the top ✈️", "旅行の予定を削除しました。最初から選んでください ✈️", "行程已删除，请从头再选 ✈️", "Đã xóa lịch trình. Chọn lại từ đầu nhé ✈️", "Viaje eliminado. Empieza de nuevo ✈️"],
    ["날짜·인원·이름을 고친 뒤 ‘내 여행 만들기!’를 누르면 저장돼요 ✏️", "Change the date, people or name, then tap \"Make my trip!\" to save it ✏️", "日付・人数・名前を直して「旅行を作る！」を押すと保存されます ✏️", "改好日期、人数或名字后按“生成我的行程！”就会保存 ✏️", "Sửa ngày, số người hoặc tên rồi bấm \"Tạo chuyến của tôi!\" để lưu ✏️", "Cambia fecha, personas o nombre y pulsa \"¡Crear mi viaje!\" para guardar ✏️"],
    ["일정을 고쳤어요. 📋 내 여행에도 새 내용으로 저장했어요 ✏️", "Plan updated. Saved with the new details in My trips too ✏️", "予定を修正しました。マイ旅行にも新しい内容で保存しました ✏️", "行程已修改，也以新内容保存到“我的旅行” ✏️", "Đã sửa lịch trình và lưu nội dung mới vào Chuyến của tôi ✏️", "Plan actualizado y guardado con los nuevos datos en Mis viajes ✏️"],
    ["취소", "Cancel", "中止", "取消", "Hủy", "Cancelar"],
    ["✈️ 여행 만들러 가기", "✈️ Go make a trip", "✈️ 旅行を作りに行く", "✈️ 去做行程", "✈️ Đi tạo chuyến đi", "✈️ Ir a crear un viaje"],
    ["아직 여행이 없어요", "No trip yet", "まだ旅行がありません", "还没有行程", "Chưa có chuyến đi", "Aún no hay viaje"],
    ["여행을 만들면 예약 순서를 알려드려요.", "Make a trip and I'll show the booking order.", "旅行を作ると予約の順番を教えます。", "生成行程后我会告诉你预订顺序。", "Tạo chuyến đi, tôi chỉ thứ tự đặt chỗ.", "Crea un viaje y te muestro el orden de reservas."],
    ["예약 진행률", "Booking progress", "予約の進み具合", "预订进度", "Tiến độ đặt chỗ", "Progreso de reservas"],
    ["총 예상 경비", "Estimated budget", "予想費用の合計", "预计总费用", "Chi phí dự kiến", "Presupuesto estimado"],
    ["결제는 예약 사이트에서 해요. 금액은 어림값이에요.", "Payment happens on the booking site. Amounts are estimates.", "支払いは予約サイトで。金額は目安です。", "在预订网站付款，金额为估算值。", "Thanh toán trên trang đặt chỗ. Số tiền là ước tính.", "El pago se hace en la web de reservas. Los importes son aproximados."],
    ["개인정보 처리방침", "Privacy policy", "個人情報の取扱い", "隐私政策", "Chính sách riêng tư", "Política de privacidad"],
    ["여행 정보 안내 앱 · 결제는 예약 사이트에서", "Travel guide app · pay on booking sites", "旅行情報アプリ · 支払いは予約サイトで", "旅行信息应用 · 付款在预订网站", "App hướng dẫn du lịch · thanh toán trên trang đặt chỗ", "Guía de viaje · pago en webs de reservas"],
    ["여행 계획을 취소할까요?", "Cancel this trip plan?", "旅行プランを中止しますか？", "要取消行程吗？", "Hủy kế hoạch chuyến đi?", "¿Cancelar el plan?"],
    ["지금 계획과 예약·준비물 체크가 지워져요. 모임방 대화·사진과 여권 정보는 그대로예요.", "This clears your plan and the booking and packing checks. Group chat, photos and passport info stay.", "今のプランと予約・持ち物チェックが消えます。グループの会話・写真とパスポート情報は残ります。", "现在的行程和预订、行李勾选会被清除。群聊、照片和护照信息保留。", "Xóa kế hoạch và dấu đặt chỗ/đồ mang. Chat, ảnh nhóm và hộ chiếu vẫn giữ.", "Se borran el plan y las marcas de reservas y equipaje. El chat, las fotos y el pasaporte se mantienen."],
    ["그만두기", "Keep it", "やめる", "算了", "Thôi", "Dejarlo"],
    ["계획 취소하기", "Cancel plan", "プランを中止", "取消行程", "Hủy kế hoạch", "Cancelar plan"],
    ["지금 계획과 예약·준비물 체크, 📋 내 여행 기록에서도 지워져요. 모임방 대화·사진과 여권 정보는 그대로예요.", "This clears your plan, booking and packing checks, and this trip in My trips. Group chat, photos and passport info stay.", "今のプランと予約・持ち物チェック、私の旅行の記録も消えます。グループの会話・写真とパスポート情報は残ります。", "现在的行程和预订、行李勾选，以及“我的旅行”里的记录都会被清除。群聊、照片和护照信息保留。", "Xóa kế hoạch, dấu đặt chỗ/đồ mang và cả chuyến này trong Chuyến của tôi. Chat, ảnh nhóm và hộ chiếu vẫn giữ.", "Se borran el plan, las marcas de reservas y equipaje, y este viaje de Mis viajes. El chat, las fotos y el pasaporte se mantienen."],

    /* ---------- 추억앨범 탭 ---------- */
    ["추억앨범", "Memories", "思い出アルバム", "回忆相册", "Album kỷ niệm", "Álbum de recuerdos"],
    ["지난 여행 추억 앨범", "Past trip albums", "過去の旅行アルバム", "以往旅行相册", "Album chuyến trước", "Álbumes de viajes pasados"],
    ["여행별로 모아 둔 사진이에요", "Photos gathered trip by trip", "旅行ごとに集めた写真です", "按旅行整理的照片", "Ảnh gom theo từng chuyến đi", "Fotos reunidas viaje a viaje"],
    ["여행별로 모아 둔 사진을 다시 볼 수 있어요", "Look back at photos from each trip", "旅行ごとに集めた写真をまた見られます", "可以再看每次旅行的照片", "Xem lại ảnh của từng chuyến đi", "Vuelve a ver las fotos de cada viaje"],
    ["여행 사진을 앨범으로 모아 두세요", "Keep your travel photos in albums", "旅行写真をアルバムにまとめましょう", "把旅行照片收进相册吧", "Gom ảnh du lịch vào album nhé", "Guarda tus fotos de viaje en álbumes"],
    ["모임방 단체 앨범에 사진을 올리면 여기에 저절로 모여요", "Photos you add to the group album gather here by themselves", "グループのアルバムに写真を上げるとここに自動で集まります", "在群相册上传照片，就会自动汇总到这里", "Ảnh đăng vào album nhóm sẽ tự gom về đây", "Las fotos del álbum del grupo se reúnen aquí solas"],
    ["사진을 누르면 장소·지도로 다시 볼 수 있어요.", "Tap a photo to see its place and map again", "写真をタップすると場所・地図でもう一度見られます", "点照片可以再看地点和地图", "Chạm ảnh để xem lại nơi chụp và bản đồ", "Toca una foto para ver el lugar y el mapa"],
    ["아직 모인 사진이 없어요", "No photos gathered yet", "まだ写真が集まっていません", "还没有汇总的照片", "Chưa có ảnh nào được gom", "Aún no hay fotos reunidas"],

    /* ---------- 준비물 ---------- */
    ["준비물은 여행을 만들면 나와요", "Packing lists appear after you make a trip", "旅行を作ると持ち物が出ます", "生成行程后显示行李清单", "Đồ cần mang hiện sau khi tạo chuyến", "El equipaje aparece al crear el viaje"],
    ["국내·해외에 맞춰 챙길 것만 골라 드려요.", "Only what you need, at home or abroad.", "国内・海外に合わせて必要なものだけ。", "只挑国内外需要的东西。", "Chọn đúng thứ cần cho trong nước/ngoài nước.", "Solo lo necesario, en el país o fuera."],
    ["✈️ 해외 준비물", "✈️ Overseas packing", "✈️ 海外の持ち物", "✈️ 出国行李", "✈️ Đồ đi nước ngoài", "✈️ Equipaje internacional"],
    ["🇰🇷 국내 준비물", "🇰🇷 Domestic packing", "🇰🇷 国内の持ち物", "🇰🇷 国内行李", "🇰🇷 Đồ đi trong nước", "🇰🇷 Equipaje nacional"],
    ["체크한 것만 다시 보면 돼요", "Just check the ticked items again.", "チェックしたものだけ見直せばOK。", "只看已打勾的就好。", "Chỉ xem lại mục đã đánh dấu.", "Revisa solo lo marcado."],
    ["다 챙겼어요! 즐거운 여행 되세요 🎉", "All packed! Have a great trip 🎉", "全部そろいました！楽しい旅を🎉", "都带齐了！旅途愉快🎉", "Đủ hết rồi! Chúc chuyến đi vui vẻ 🎉", "¡Todo listo! Buen viaje 🎉"],
    ["직접 추가하기", "Add your own", "自分で追加", "自己添加", "Tự thêm", "Añadir lo tuyo"],
    ["잊지 말아야 할 게 있으면 적어 두세요", "Write down anything you shouldn't forget.", "忘れたくないものを書いておきましょう。", "有别忘了的就写下来。", "Ghi lại thứ không được quên.", "Apunta lo que no quieras olvidar."],
    ["추가", "Add", "追加", "添加", "Thêm", "Añadir"],
    ["체크 모두 지우기", "Clear all checks", "チェックを全部消す", "清除所有勾选", "Xóa hết dấu check", "Borrar todas las marcas"],
    ["예: 아들 안경, 우유", "e.g. glasses, milk", "例：メガネ、牛乳", "例：眼镜、牛奶", "vd: kính, sữa", "ej. gafas, leche"],

    /* ---------- 여행중 ---------- */
    ["우리 방 일정", "Our group plan", "みんなの予定", "群聊房行程", "Lịch phòng nhóm", "Plan del grupo"],
    ["👥 우리 방", "👥 Our room", "👥 みんなの部屋", "👥 群聊房", "👥 Phòng nhóm", "👥 Sala del grupo"],
    ["모임방에서 정한 일정이에요", "This is the plan from your group room", "グループで決めた予定です", "这是群聊房定好的行程", "Lịch do phòng nhóm đặt ra", "Este es el plan de tu sala de grupo"],
    ["긴급 연락", "Emergency contacts", "緊急連絡先", "紧急联系", "Liên hệ khẩn cấp", "Contactos de emergencia"],
    ["급할 때 이 번호를 누르면 바로 걸려요", "In an emergency, tap a number to call.", "緊急時は番号をタップで発信。", "紧急时点号码即可拨打。", "Khẩn cấp thì chạm số để gọi.", "En una urgencia, toca un número para llamar."],
    ["길찾기", "Directions", "ルート案内", "路线", "Chỉ đường", "Cómo llegar"],
    ["네이버 지도", "Naver Map", "Naverマップ", "Naver地图", "Naver Map", "Naver Map"],
    ["구글 지도", "Google Maps", "Googleマップ", "Google地图", "Google Maps", "Google Maps"],
    ["번역", "Translation", "翻訳", "翻译", "Dịch", "Traducción"],
    ["파파고 열기", "Open Papago", "Papagoを開く", "打开 Papago", "Mở Papago", "Abrir Papago"],
    ["자주 쓰는 말 보기", "Common phrases", "よく使う言葉", "常用语", "Câu thường dùng", "Frases útiles"],
    ["날씨", "Weather", "天気", "天气", "Thời tiết", "Tiempo"],
    ["오늘 날씨 보기", "Today's weather", "今日の天気", "今日天气", "Thời tiết hôm nay", "El tiempo hoy"],
    ["기상청", "Weather service", "気象庁", "气象厅", "Khí tượng", "Meteorología"],
    ["영사콜센터 (24시간)", "Consular call center (24h)", "領事コールセンター（24時間）", "领事呼叫中心（24小时）", "Tổng đài lãnh sự (24h)", "Centro consular (24 h)"],
    ["일정과 비용은 어림값이에요. 문 여는 시간은 그날 확인해 주세요.", "Plans and costs are estimates. Check opening hours that day.", "予定と費用は目安です。営業時間は当日確認してください。", "行程和费用为估算值，开放时间请当天确认。", "Lịch và chi phí là ước tính. Giờ mở cửa kiểm tra hôm đó.", "Plan y costos son aproximados. Confirma horarios ese día."],
    ["여행 중에 쓸 도우미예요", "Your helper during the trip", "旅行中に使うアシスタントです", "旅途中的助手", "Trợ lý khi đang đi", "Tu asistente en el viaje"],
    ["일정·지도·회화·환율을 모아 드려요.", "Plan, maps, phrases and exchange rates in one place.", "予定・地図・会話・為替をまとめます。", "行程、地图、常用语和汇率都在这。", "Lịch, bản đồ, mẫu câu và tỷ giá.", "Plan, mapas, frases y cambio."],

    /* ---------- 모임방 ---------- */
    ["모임방 여행 불러오기", "Load a group trip", "グループ旅行を読み込む", "载入群聊旅行", "Tải chuyến đi nhóm", "Cargar viaje del grupo"],
    ["👥 모임방 여행", "👥 Group trip", "👥 グループ旅行", "👥 群聊旅行", "👥 Chuyến nhóm", "👥 Viaje en grupo"],
    ["여행 계획 · 예약", "Trip plan · Book", "旅行プラン・予約", "行程·预订", "Kế hoạch · Đặt chỗ", "Plan · Reservar"],
    ["여행 도우미", "Trip helper", "旅行アシスタント", "旅行助手", "Trợ lý du lịch", "Asistente de viaje"],
    ["여행안내 도우미", "Trip guide helper", "旅行ガイド", "旅行指南助手", "Trợ lý hướng dẫn", "Guía de viaje"],
    /* v134 — '여행안내 도우미'는 '길안내'로 (사용자 요청), 지도는 구글지도 하나로 */
    ["길안내", "Directions", "道案内", "路线指引", "Chỉ đường", "Cómo llegar"],
    ["구글지도", "Google Maps", "Googleマップ", "谷歌地图", "Google Maps", "Google Maps"],
    ["구글지도에서 명소 보기", "See places on Google Maps", "Googleマップで名所を見る", "在谷歌地图看景点", "Xem địa điểm trên Google Maps", "Ver lugares en Google Maps"],
    ["여행 중에 쓸 길안내예요", "Your directions during the trip", "旅行中に使う道案内です", "旅途中的路线指引", "Chỉ đường khi đang đi", "Tu guía durante el viaje"],
    ["길안내 다시 그리기", "Show directions again", "道案内をもう一度表示", "重新显示路线指引", "Hiện lại chỉ đường", "Volver a mostrar la guía"],
    ["모임방을 열고 길안내를 누르면 시간 계획표가 그대로 보여요.", "Open the group room and tap Directions — the timetable shows as it is.", "グループを開いて道案内を押すと、時間割がそのまま見えます。", "打开群聊房并点路线指引，时间表会原样显示。", "Mở phòng nhóm và nhấn Chỉ đường, thời gian biểu hiện đúng như đã ghi.", "Abre la sala y pulsa Cómo llegar: el horario se ve tal cual."],
    ["명소 추천", "Places to see", "おすすめ名所", "推荐景点", "Địa điểm nên xem", "Lugares que ver"],
    ["명소 추천 보기", "See places to visit", "おすすめ名所を見る", "看推荐景点", "Xem địa điểm nên đến", "Ver lugares que visitar"],
    ["여행지 명소·길찾기만 간단히", "Just the best spots and directions", "名所と道案内だけ", "只推荐景点和路线", "Chỉ địa điểm và chỉ đường", "Solo lugares y cómo llegar"],
    ["{d} 추천 명소", "Places to see in {d}", "{d}のおすすめ名所", "{d}推荐景点", "Địa điểm nên xem ở {d}", "Lugares que ver en {d}"],
    /* v133 — 추천 명소에서 일정에 넣기·빼기 (글자 단추) */
    ["가고 싶은 곳에서 [＋ 일정 추가]를 누르면 며칠에 넣을지 물어요. 넣은 곳은 [✕ 빼기]로 바로 뺄 수 있어요.", "Tap [＋ Add to plan] on a place and pick the day. Tap [✕ Remove] to take it out right away.", "行きたい場所で[＋ 予定に追加]を押すと何日目に入れるか聞きます。[✕ 削除]ですぐ外せます。", "在想去的景点上按[＋ 添加到行程]，选择第几天；按[✕ 删除]即可马上移除。", "Nhấn [＋ Thêm vào lịch] ở nơi muốn đi rồi chọn ngày. Nhấn [✕ Bỏ] để xoá ngay.", "Pulsa [＋ Añadir al plan] y elige el día. Pulsa [✕ Quitar] para sacarlo."],
    ["＋ 일정 추가", "＋ Add to plan", "＋ 予定に追加", "＋ 添加到行程", "＋ Thêm vào lịch", "＋ Añadir al plan"],
    ["✕ 빼기", "✕ Remove", "✕ 削除", "✕ 删除", "✕ Bỏ", "✕ Quitar"],
    ["사진", "Photo", "写真", "照片", "Ảnh", "Foto"],
    ["— 며칠에 넣을까요?", "— which day?", "— 何日目に入れますか？", "— 加到第几天？", "— vào ngày nào?", "— ¿qué día?"],
    ["{n}일차 일정에 넣었어요!", "Added to Day {n}!", "{n}日目の予定に入れました！", "已添加到第{n}天行程！", "Đã thêm vào ngày {n}!", "¡Añadido al día {n}!"],
    ["일정에서 뺐어요", "Removed from the plan", "予定から外しました", "已从行程中移除", "Đã bỏ khỏi lịch", "Quitado del plan"],
    ["모임방 일정에서 뺐어요 — 방 사람 모두에게서 사라져요", "Removed from the group plan — it disappears for everyone in the room", "グループの予定から外しました — 部屋の全員から消えます", "已从群聊房行程中移除 — 房内所有人都看不到", "Đã bỏ khỏi lịch nhóm — mọi người trong phòng đều không thấy nữa", "Quitado del plan del grupo: desaparece para todos en la sala"],
    ["일정에서 빼지 못했어요. 잠시 뒤 다시 해 보세요", "Couldn't remove it. Please try again in a moment.", "外せませんでした。少し後でもう一度お試しください。", "没能移除，请稍后再试。", "Không bỏ được. Hãy thử lại sau một lát.", "No se pudo quitar. Inténtalo de nuevo en un momento."],
    ["넣은 곳은 일정 화면과 🗺️ 이동 동선 지도에 바로 나타나요.", "Places you add show up right away in the plan and the 🗺️ route map.", "入れた場所は予定と🗺️移動ルート地図にすぐ出ます。", "添加的地方会马上出现在行程和🗺️路线地图上。", "Nơi đã thêm hiện ngay trong lịch và bản đồ 🗺️.", "Lo que añades aparece al instante en el plan y el mapa 🗺️."],
    ["일차별로 가는 순서대로 골랐어요. 명소 옆 지도 버튼으로 길찾기를 열어요.", "Picked in the order you visit, day by day. Tap the map buttons for directions.", "日にち順に回る順番で選びました。名所の横の地図ボタンで道案内が開きます。", "按每天游玩的顺序选好了。点景点旁的地图按钮即可导航。", "Đã chọn theo thứ tự từng ngày. Nhấn nút bản đồ cạnh địa điểm để mở chỉ đường.", "Elegido en el orden de cada día. Pulsa el mapa junto al lugar para ir."],
    ["이날은 비워 두었어요. 가고 싶은 곳을 하나만 골라 보세요.", "This day is left open. Pick one place you want to see.", "この日は空けてあります。行きたい所をひとつ選んでみてください。", "这天留空了。选一个想去的地方吧。", "Ngày này để trống. Chọn một nơi bạn muốn đến.", "Este día está libre. Elige un lugar que quieras ver."],
    ["지도에서 명소 보기", "See places on the map", "地図で名所を見る", "在地图上看景点", "Xem địa điểm trên bản đồ", "Ver lugares en el mapa"],
    ["여행지 명소와 길찾기만 모았어요", "Just the best spots and directions", "名所と道案内だけをまとめました", "只整理了景点和路线", "Chỉ gồm địa điểm và chỉ đường", "Solo lugares y cómo llegar"],
    ["다녀오는 날", "Day trip", "日帰りの日", "当天来回", "Ngày đi về", "Ida y vuelta"],
    ["지도·맛집·일차별 일정을 한 번에", "Map, food and day-by-day plan in one place", "地図・グルメ・日別プランまとめて", "地图·美食·每日行程一并", "Bản đồ, đồ ăn và lịch từng ngày", "Mapa, comida y plan por días"],
    ["모임방으로", "Back to the room", "グループに戻る", "回到群聊房", "Về phòng nhóm", "Volver a la sala"],
    ["이 여행 일정은 모임방에 있어요", "This trip's plan lives in the group room", "この旅行の予定はグループにあります", "这次旅行的行程在群聊房里", "Lịch của chuyến này ở phòng nhóm", "El plan de este viaje está en la sala de grupo"],
    ["모임방을 열고 여행안내 도우미를 누르면 시간 계획표가 그대로 보여요.", "Open the group room and tap the guide — the timetable shows exactly as it is.", "グループを開いて旅行ガイドを押すと、時間割がそのまま見えます。", "打开群聊房并点旅行指南，时间表会原样显示。", "Mở phòng nhóm và nhấn hướng dẫn viên, thời gian biểu hiện đúng như đã ghi.", "Abre la sala y pulsa la guía: el horario se ve tal cual."],
    ["👥 모임방 열기", "👥 Open group room", "👥 グループを開く", "👥 打开群聊房", "👥 Mở phòng nhóm", "👥 Abrir sala"],
    ["돌아가기", "Back", "戻る", "返回", "Quay lại", "Volver"],
    ["💬 대화", "💬 Chat", "💬 チャット", "💬 聊天", "💬 Trò chuyện", "💬 Chat"],
    ["⏰ 시간표", "⏰ Timetable", "⏰ タイムテーブル", "⏰ 时间表", "⏰ Lịch trình", "⏰ Horario"],
    ["✓ 체크", "✓ Checklist", "✓ チェック", "✓ 清单", "✓ Danh sách", "✓ Lista"],
    ["📸 사진", "📸 Photos", "📸 写真", "📸 照片", "📸 Ảnh", "📸 Fotos"],
    ["💬 단체 대화방", "💬 Group chat", "💬 グループチャット", "💬 群聊", "💬 Chat nhóm", "💬 Chat del grupo"],
    ["⏰ 시간 계획표", "⏰ Timetable", "⏰ タイムテーブル", "⏰ 时间计划", "⏰ Lịch trình", "⏰ Horario"],
    ["✅ 같이 체크", "✅ Shared checklist", "✅ みんなでチェック", "✅ 一起清单", "✅ Cùng đánh dấu", "✅ Lista compartida"],
    ["📸 단체 앨범", "📸 Group album", "📸 みんなのアルバム", "📸 群相册", "📸 Album nhóm", "📸 Álbum del grupo"],
    ["모임방에서 같이 준비해요", "Prepare together in a group room", "グループで一緒に準備", "在群聊房一起准备", "Cùng chuẩn bị trong phòng nhóm", "Preparad juntos en una sala"],
    ["대화·일정·체크·사진을 한 방에서 같이 봐요.", "Chat, plans, checklists and photos in one room.", "会話・予定・チェック・写真を1つの部屋で。", "聊天、行程、清单和照片都在一个房间里看。", "Chat, lịch, danh sách, ảnh trong một phòng.", "Chat, plan, lista y fotos en una sala."],
    ["모임방 만들기", "Create a group room", "グループを作る", "创建群聊房", "Tạo phòng nhóm", "Crear sala de grupo"],
    ["방 이름", "Room name", "部屋の名前", "房间名称", "Tên phòng", "Nombre de la sala"],
    ["방 코드", "Room code", "部屋コード", "房间代码", "Mã phòng", "Código de sala"],
    ["내 이름", "My name", "私の名前", "我的名字", "Tên tôi", "Mi nombre"],
    ["초대 링크 복사", "Copy invite link", "招待リンクをコピー", "复制邀请链接", "Sao chép link mời", "Copiar enlace"],
    ["💬 카톡 공유", "💬 Share", "💬 シェア", "💬 分享", "💬 Chia sẻ", "💬 Compartir"],
    ["나가기", "Leave", "退出", "退出", "Rời phòng", "Salir"],
    ["방 삭제", "Delete room", "部屋を削除", "删除房间", "Xóa phòng", "Eliminar sala"],
    ["이 방을 삭제할까요?", "Delete this room?", "この部屋を削除しますか？", "要删除这个房间吗？", "Xóa phòng này?", "¿Eliminar esta sala?"],
    ["방장이라 함께 보는 공용 저장소에서도 지워져요. 대화·사진·일정이 모두 사라지고 되돌릴 수 없어요.", "As the host, this also deletes the shared room. Chats, photos and plans will be gone for good.", "管理者なので共有データからも削除されます。会話・写真・予定はすべて消え、元に戻せません。", "你是房主，共享存储里的房间也会被删除。聊天、照片和行程都会消失，无法恢复。", "Bạn là chủ phòng nên phòng trên kho chung cũng bị xóa. Chat, ảnh, lịch sẽ mất và không khôi phục được.", "Como anfitrión, también se borra la sala compartida. Chat, fotos y plan se pierden sin vuelta atrás."],
    ["내 폰 목록에서만 지워요. 다른 사람들의 방과 공용 저장소는 그대로 남아요.", "Only your phone's list is cleared. Other people's rooms stay as they are.", "この端末の一覧からのみ削除します。他の人の部屋はそのまま残ります。", "只从本机列表中删除，其他人的房间和共享存储保持不变。", "Chỉ xóa trong danh sách máy này. Phòng của người khác vẫn giữ nguyên.", "Solo se borra de la lista de tu teléfono. Las salas de los demás siguen igual."],
    ["방 보기 ›", "Open room ›", "部屋を見る ›", "查看房间 ›", "Xem phòng ›", "Ver sala ›"],
    ["여행지를 먼저 골라 주세요 ✈️", "Choose a destination first ✈️", "先に行き先を選んでください ✈️", "请先选择目的地 ✈️", "Hãy chọn điểm đến trước ✈️", "Elige primero un destino ✈️"],
    ["초대받았어요", "You're invited", "招待されました", "收到邀请", "Bạn được mời", "Te invitaron"],
    ["이 방에 들어가기", "Join this room", "この部屋に入る", "加入这个房间", "Vào phòng này", "Entrar a la sala"],
    ["내 방 목록", "My rooms", "私の部屋", "我的房间", "Danh sách phòng", "Mis salas"],
    ["🔄 다른 방 · ＋새 방", "🔄 Other rooms · ＋New", "🔄 他の部屋・＋新規", "🔄 其他房间 · ＋新建", "🔄 Phòng khác · ＋Mới", "🔄 Otras salas · ＋Nueva"],
    ["🔄 다른 방", "🔄 Other rooms", "🔄 他の部屋", "🔄 其他房间", "🔄 Phòng khác", "🔄 Otras salas"],
    ["모임방 설정", "Group room settings", "グループ設定", "群聊房设置", "Cài đặt phòng nhóm", "Ajustes de la sala"],
    ["📸 내 여행 앨범", "📸 My trip album", "📸 私の旅行アルバム", "📸 我的旅行相册", "📸 Album chuyến đi", "📸 Mi álbum de viaje"],
    ["사진 크게 보기", "View photo", "写真を拡大", "查看大图", "Xem ảnh lớn", "Ver foto"],

    /* ---------- 안내 문구 · 알림 ---------- */
    ["여행지를 먼저 골라 주세요 ✈️", "Pick a destination first ✈️", "先に旅行先を選んでください ✈️", "请先选一个目的地 ✈️", "Hãy chọn điểm đến trước ✈️", "Primero elige un destino ✈️"],
    ["내 여행 만들기를 한 번 눌러 주세요 ✨", "Tap Make my trip once ✨", "「私の旅行を作る」を押してください ✨", "请先按一次“生成我的行程” ✨", "Hãy bấm Tạo chuyến của tôi ✨", "Pulsa Crear mi viaje ✨"],
    ["모임방에서 초대 링크를 복사해 일행에게 보내세요 💌", "Copy the invite link in the group room and send it to your group 💌", "グループで招待リンクをコピーして仲間に送ってください 💌", "在群聊房复制邀请链接发给同伴 💌", "Sao chép link mời trong phòng nhóm gửi cho nhóm 💌", "Copia el enlace de invitación en la sala y mándalo al grupo 💌"],
    ["모임방 여행을 그대로 불러왔어요 🧭", "Loaded the group trip as it is 🧭", "グループ旅行をそのまま読み込みました 🧭", "已原样载入群聊旅行 🧭", "Đã tải nguyên chuyến đi của nhóm 🧭", "Viaje del grupo cargado tal cual 🧭"],
    ["모임방을 열었어요 👥", "Opened the group room 👥", "グループを開きました 👥", "已打开群聊房 👥", "Đã mở phòng nhóm 👥", "Sala del grupo abierta 👥"],
    ["이 방은 여행지를 먼저 정해 주세요 ✈️", "Set a destination for this room first ✈️", "この部屋は先に旅行先を決めてください ✈️", "这个房间请先定好目的地 ✈️", "Phòng này cần đặt điểm đến trước ✈️", "Primero define un destino para esta sala ✈️"],
    ["여행 준비가 다 됐어요! 아래에서 다음 할 일을 골라 보세요 ✨", "Your trip is ready! Pick your next step below ✨", "旅行の準備ができました！下から次の一歩を選んでください ✨", "旅行准备好了！在下面选下一步 ✨", "Chuyến đi đã sẵn sàng! Chọn việc tiếp theo bên dưới ✨", "¡Tu viaje está listo! Elige el siguiente paso abajo ✨"],
    ["이제 준비물만 챙기면 돼요 🎉", "Now just pack your bag 🎉", "あとは持ち物をそろえるだけ 🎉", "接下来只需收拾行李 🎉", "Giờ chỉ cần xếp đồ 🎉", "Ahora solo haz la maleta 🎉"],
    ["직접 넣음", "Added by me", "自分で追加", "自己添加", "Tôi tự thêm", "Añadido por mí"],
    ["함께 가는 사람", "Who's coming", "一緒に行く人", "同行的人", "Người đi cùng", "Quién viene"],
    ["한 명 줄이기", "One less person", "1人減らす", "减少一人", "Bớt một người", "Una persona menos"],
    ["한 명 늘리기", "One more person", "1人増やす", "增加一人", "Thêm một người", "Una persona más"],
    ["✈️ 여행 준비는 이 앱 하나면 돼요. 예약 순서·준비물·여행 안내를 쉽게 알려 줘요.", "✈️ One app is all you need for a trip. Booking steps, packing and on-trip help, explained simply.", "✈️ 旅行の準備はこのアプリだけでOK。予約の順番・持ち物・旅行中の案内をわかりやすく。", "✈️ 旅行准备这一个应用就够了。预订顺序、行李和旅途提示都说得很简单。", "✈️ Một app là đủ cho chuyến đi. Thứ tự đặt chỗ, đồ mang và hướng dẫn khi đi, thật dễ hiểu.", "✈️ Con una app basta para tu viaje. Reservas, equipaje y ayuda en ruta, explicado fácil."],

    /* ---------- 내 완료된 여행 기록 ---------- */
    ["📋 내 완료된 여행 ({n})", "📋 My finished trips ({n})", "📋 完了した旅行（{n}）", "📋 我完成的旅行（{n}）", "📋 Chuyến đã hoàn tất ({n})", "📋 Mis viajes terminados ({n})"],
    ["📋 내 여행 ({n})", "📋 My trips ({n})", "📋 私の旅行（{n}）", "📋 我的旅行（{n}）", "📋 Chuyến của tôi ({n})", "📋 Mis viajes ({n})"],
    ["개인 여행을 만들면 여기에 저절로 저장돼요", "Make a personal trip and it's saved here automatically", "個人の旅行を作るとここに自動で保存されます", "新建个人旅行就会自动保存到这里", "Tạo chuyến cá nhân sẽ tự lưu vào đây", "Al crear un viaje personal se guarda aquí solo"],
    ["이름을 눌러 그 여행의 계획·예약으로 바로 돌아갈 수 있어요", "Open a trip to go straight back to its plan and bookings", "旅行を開くとその時のプラン・予約にすぐ戻れます", "打开旅行就能回到当时的行程和预订", "Mở chuyến để về lại kế hoạch và đặt chỗ", "Abre un viaje y vuelve a su plan y reservas"],
    ["모임방 일정은 예약하기에 표시되지 않아요", "Group room trips don't appear in Book", "グループの予定は「予約」に表示されません", "群聊房行程不会显示在“预订”里", "Lịch phòng nhóm không hiện ở Đặt chỗ", "Los planes de la sala no aparecen en Reservar"],
    ["개인 여행을 새로 만들면 예약하기가 열려요", "Make a new personal trip and Book opens", "個人の旅行を新しく作ると予約が使えます", "新建个人旅行后就能使用“预订”", "Tạo chuyến cá nhân mới thì Đặt chỗ sẽ mở", "Crea un viaje personal y se abre Reservar"],
    ["개인 여행을 만들면 예약할 수 있어요", "Make a personal trip to book", "個人の旅行を作れば予約できます", "新建个人旅行就能预订", "Tạo chuyến cá nhân để đặt chỗ", "Crea un viaje personal para reservar"],
    ["모임방 일정은 예약하기에 표시되지 않아요. 개인 여행을 새로 만들면 예약하기가 열려요.", "Group room trips don't appear in Book. Make a new personal trip and Book opens.", "グループの予定は「予約」に表示されません。個人の旅行を新しく作ると予約が使えます。", "群聊房行程不会显示在“预订”里。新建个人旅行后就能使用“预订”。", "Lịch phòng nhóm không hiện ở Đặt chỗ. Tạo chuyến cá nhân mới thì Đặt chỗ sẽ mở.", "Los planes de la sala no aparecen en Reservar. Crea un viaje personal y se abre Reservar."],
    ["새 개인 여행 만들기", "Make a new personal trip", "新しい個人旅行を作る", "新建个人旅行", "Tạo chuyến cá nhân mới", "Crear un viaje personal"],
    ["개인 여행을 새로 만들어 주세요 ✈️", "Make a new personal trip ✈️", "新しい個人旅行を作ってください ✈️", "请新建个人旅行 ✈️", "Hãy tạo chuyến cá nhân mới ✈️", "Crea un viaje personal ✈️"],
    ["📋 내 여행", "📋 My trips", "📋 私の旅行", "📋 我的旅行", "📋 Chuyến của tôi", "📋 Mis viajes"],
    ["내 여행", "My trips", "私の旅行", "我的旅行", "Chuyến của tôi", "Mis viajes"],
    ["명", "people", "名", "人", "người", "pers."],
    ["여행 기간", "Trip length", "旅行期間", "旅行天数", "Số ngày", "Duración"],
    ["인원수", "Number of people", "人数", "人数", "Số người", "Número de personas"],
    ["국내 또는 해외", "Korea or abroad", "国内か海外", "国内还是国外", "Trong nước hay ngoài nước", "Corea o extranjero"],
    ["출발 도시", "Departure city", "出発地", "出发城市", "Thành phố đi", "Ciudad de salida"],
    ["이동수단", "Transport", "移動手段", "交通方式", "Phương tiện", "Transporte"],
    ["출발 공항", "Departure airport", "出発空港", "出发机场", "Sân bay đi", "Aeropuerto de salida"],
    ["주요 메뉴", "Main menu", "メニュー", "主菜单", "Menu chính", "Menú principal"],
    ["여행 짜기 3단계", "Plan a trip in 3 steps", "旅行プラン 3ステップ", "三步制定行程", "Lên kế hoạch 3 bước", "Planear en 3 pasos"],
    ["여행 짜기", "Plan a trip", "旅行プラン", "制定行程", "Lên kế hoạch", "Planear"],
    ["여행 계획 취소", "Cancel trip plan", "旅行プランの中止", "取消行程", "Hủy kế hoạch", "Cancelar plan"],
    ["🎉 예약 끝! 이제 준비물 탭에서 짐만 싸면 돼요.", "🎉 Bookings done! Now just pack your bag.", "🎉 予約完了！あとは持ち物をそろえるだけ。", "🎉 预订完成！接下来收拾行李就好。", "🎉 Đặt chỗ xong! Giờ chỉ cần xếp đồ.", "🎉 ¡Reservas listas! Ahora solo haz la maleta."],
    ["예약 완료로 체크하기", "Mark as booked", "予約済みにする", "标记为已预订", "Đánh dấu đã đặt", "Marcar como reservado"],
    ["예약 완료 ✓", "Booked ✓", "予約済み ✓", "已预订 ✓", "Đã đặt ✓", "Reservado ✓"],
    ["좋아요! {n}단계 완료 ✓", "Nice! Step {n} done ✓", "いいね！ステップ{n}完了 ✓", "很好！第{n}步完成 ✓", "Tốt lắm! Xong bước {n} ✓", "¡Bien! Paso {n} hecho ✓"],
    ["여행 계획을 취소했어요. 처음부터 다시 골라 주세요 ✈️", "Plan cleared. Start again from the top ✈️", "プランを中止しました。最初から選んでください ✈️", "已取消行程，请从头再选 ✈️", "Đã hủy kế hoạch. Chọn lại từ đầu nhé ✈️", "Plan borrado. Empieza de nuevo ✈️"],
    ["다온홈즈", "Daon Homes", "ダオン・ホームズ", "多温住宅", "Daon Homes", "Daon Homes"],
    ["아직 100% 완료한 여행이 없어요", "No trip is 100% done yet", "まだ100%完了した旅行はありません", "还没有完成100%的旅行", "Chưa có chuyến nào xong 100%", "Aún no hay viajes al 100%"],
    ["📸 지난 여행 추억 앨범", "📸 Past trip albums", "📸 過去の旅行アルバム", "📸 以往旅行相册", "📸 Album chuyến trước", "📸 Álbumes de viajes pasados"],
    ["📋 내 완료된 여행", "📋 My finished trips", "📋 完了した旅行", "📋 我完成的旅行", "📋 Chuyến đã hoàn tất", "📋 Mis viajes terminados"],
    ["내 여행 기록에 저장됐어요", "Saved to my trip records", "旅行記録に保存しました", "已保存到我的旅行记录", "Đã lưu vào sổ chuyến đi", "Guardado en mis viajes"],
    ["저장된 여행 보기", "View saved trips", "保存した旅行を見る", "查看已保存的旅行", "Xem chuyến đã lưu", "Ver viajes guardados"],
    ["아직 저장된 여행이 없어요", "No saved trips yet", "保存した旅行はまだありません", "还没有保存的旅行", "Chưa có chuyến nào được lưu", "Aún no hay viajes guardados"],
    ["예약을 100% 마치면 여기에 저절로 저장돼요", "Finish every booking and it's saved here automatically", "予約を100%終えるとここに自動で保存されます", "预订全部完成后会自动保存到这里", "Đặt chỗ xong 100% sẽ tự lưu vào đây", "Al completar todas las reservas se guarda aquí solo"],
    ["다시 불러오면 그때 계획과 체크가 그대로 돌아와요", "Load one and its plan and checks come back exactly as they were", "読み込むとその時のプランとチェックがそのまま戻ります", "重新载入后，当时的行程和勾选会原样恢复", "Tải lại là kế hoạch và dấu check trở lại như cũ", "Al cargarlo vuelven el plan y las marcas tal como estaban"],
    ["불러오기", "Load", "読み込む", "载入", "Tải", "Cargar"],
    ["삭제", "Delete", "削除", "删除", "Xóa", "Borrar"],
    ["저장 {d}", "Saved {d}", "保存 {d}", "保存 {d}", "Lưu {d}", "Guardado {d}"],
    ["저장된 여행을 불러왔어요 📋", "Saved trip loaded 📋", "保存した旅行を読み込みました 📋", "已载入保存的旅行 📋", "Đã tải chuyến đã lưu 📋", "Viaje guardado cargado 📋"],
    ["저장된 여행을 지웠어요", "Saved trip deleted", "保存した旅行を削除しました", "已删除保存的旅行", "Đã xóa chuyến đã lưu", "Viaje guardado borrado"],

    /* ---------- ✅ 예약 끝! 여행 확정하기 ---------- */
    ["예약 끝! 여행 확정하기", "Bookings done! Confirm trip", "予約完了！旅行を確定", "预订完成！确定旅行", "Đặt xong! Xác nhận chuyến đi", "¡Reservas listas! Confirmar viaje"],
    ["확정됨", "Confirmed", "確定", "已确定", "Đã xác nhận", "Confirmado"],
    ["{d} 확정", "Confirmed {d}", "{d} 確定", "{d} 确定", "Xác nhận {d}", "Confirmado {d}"],
    ["여행이 확정됐어요! 이제 준비물을 챙겨 보세요", "Trip confirmed! Now let's pack your things", "旅行が確定しました！持ち物をそろえましょう", "旅行已确定！现在收拾行李吧", "Chuyến đi đã xác nhận! Giờ xếp đồ thôi", "¡Viaje confirmado! Ahora prepara la maleta"],
    ["🎉 여행이 확정됐어요! 이제 준비물을 챙겨 보세요", "🎉 Trip confirmed! Now let's pack your things", "🎉 旅行が確定しました！持ち物をそろえましょう", "🎉 旅行已确定！现在收拾行李吧", "🎉 Chuyến đi đã xác nhận! Giờ xếp đồ thôi", "🎉 ¡Viaje confirmado! Ahora prepara la maleta"],
    ["준비물 챙기기", "Pack my things", "持ち物をそろえる", "收拾行李", "Xếp đồ", "Preparar equipaje"],
    ["예약을 다 마쳤어요. 이제 여행을 확정해 두세요", "All booked. Now confirm your trip", "予約が全部終わりました。旅行を確定しましょう", "预订都完成了，现在确定旅行吧", "Đã đặt xong hết. Giờ xác nhận chuyến đi", "Todo reservado. Ahora confirma tu viaje"],
    ["확정하면 내 여행 목록에 ✅ 확정됨으로 남아요", "Confirmed trips show ✅ Confirmed in My trips", "確定するとマイ旅行に✅確定と残ります", "确定后会以✅已确定留在我的旅行里", "Xác nhận xong sẽ hiện ✅ Đã xác nhận trong Chuyến của tôi", "Al confirmar aparecerá ✅ Confirmado en Mis viajes"],
    ["아직 체크 안 한 예약이 {n}개 있어요", "{n} bookings are still unchecked", "まだチェックしていない予約が{n}件あります", "还有{n}个预订没打勾", "Còn {n} mục đặt chỗ chưa đánh dấu", "Aún quedan {n} reservas sin marcar"],
    ["아직 체크 안 한 예약이 있어요", "Some bookings are still unchecked", "まだチェックしていない予約があります", "还有没打勾的预订", "Vẫn còn mục đặt chỗ chưa đánh dấu", "Aún hay reservas sin marcar"],
    ["아직 체크 안 한 예약이 {n}개 있어요. 그래도 모두 완료로 확정할까요?", "{n} bookings are still unchecked. Confirm everything as done anyway?", "まだチェックしていない予約が{n}件あります。それでも全部完了で確定しますか？", "还有{n}个预订没打勾。也要全部完成并确定吗？", "Còn {n} mục chưa đánh dấu. Vẫn xác nhận tất cả là xong chứ?", "Aún quedan {n} reservas sin marcar. ¿Confirmar todo como hecho igualmente?"],
    ["그래도 모두 완료로 확정할까요? 확정하면 남은 예약도 함께 완료로 체크돼요.", "Confirm everything as done anyway? The rest will be checked too.", "それでも全部完了で確定しますか？残りも一緒にチェックされます。", "也要全部完成并确定吗？剩下的会一起打勾。", "Vẫn xác nhận tất cả là xong chứ? Các mục còn lại cũng được đánh dấu.", "¿Confirmar todo como hecho? El resto también se marcará."],
    ["확정하면 남은 예약도 함께 완료로 체크돼요.", "The rest will be checked as done too.", "残りの予約も一緒に完了にチェックされます。", "剩下的预订会一起打勾。", "Các mục còn lại cũng được đánh dấu xong.", "El resto también se marcará como hecho."],
    ["모두 완료로 확정", "Confirm all as done", "全部完了で確定", "全部完成并确定", "Xác nhận tất cả đã xong", "Confirmar todo como hecho"],
    ["지금 일정으로 확정하기", "Confirm this plan now", "この予定で確定する", "按现在的行程确定", "Xác nhận lịch này ngay", "Confirmar este plan ahora"],
    ["예약 안 한 게 있어도 그대로 두고 바로 확정돼요", "You can confirm now — anything not booked stays as it is", "予約していないものがあってもそのままで確定できます", "有没预订的也可以保持原样直接确定", "Chưa đặt mục nào vẫn xác nhận được, giữ nguyên như vậy", "Puedes confirmar ya: lo no reservado se queda igual"],
    ["예약 안 한 게 {n}개 있어도 바로 확정되고 일정표가 펼쳐져요", "{n} unbooked — you can still confirm and the plan opens right away", "未予約が{n}件あってもすぐ確定して予定表が開きます", "还有{n}个没预订，也能马上确定并展开行程表", "Còn {n} mục chưa đặt, vẫn xác nhận ngay và mở lịch trình", "Quedan {n} sin reservar: puedes confirmar y el plan se abre al momento"],
    ["누르면 바로 확정되고 일차별 일정표가 펼쳐져요", "Tap and it's confirmed — the day-by-day plan opens right away", "押すとすぐ確定し、日ごとの予定表が開きます", "按一下就确定，按天行程表马上展开", "Nhấn là xác nhận ngay, lịch từng ngày mở ra", "Pulsa y queda confirmado: el plan por días se abre al momento"],
    ["확정 취소", "Undo confirmation", "確定を取り消す", "取消确定", "Hủy xác nhận", "Anular confirmación"],
    ["확정을 풀었어요. 예약을 다시 고를 수 있어요", "Confirmation cleared. You can change your bookings again", "確定を解除しました。予約を選び直せます", "已取消确定，可以重新选择预订", "Đã hủy xác nhận. Bạn có thể chọn lại đặt chỗ", "Confirmación anulada. Puedes cambiar tus reservas"],
    /* ---------- 🎁 반값여행 · 지원 혜택 (접어 두는 카드) ---------- */
    ["반값여행 · 지원 혜택 보기", "Half-price trips · support benefits", "半額旅行・支援特典を見る", "半价旅行·补贴优惠", "Xem ưu đãi du lịch nửa giá", "Ver ventajas de viaje a mitad de precio"],
    ["이 지역에서 쓸 수 있는 혜택 {n}개 · 눌러서 보기", "{n} benefits you can use here · tap to open", "この地域で使える特典{n}件・タップで開く", "这里有{n}个可用优惠·点击查看", "{n} ưu đãi dùng được ở đây · nhấn để mở", "{n} ventajas disponibles aquí · toca para ver"],
    ["여행과 가까운 것부터 모았어요 (2026년 12월 10일 확인)", "collected ones near this trip first (checked 10 Dec 2026)", "旅行に近いものから集めました（2026年12月10日確認）", "从离这里近的开始整理了（2026年12月10日确认）", "gom ưu đãi gần nơi này trước (kiểm tra 10/12/2026)", "reunidas primero las más cercanas (revisado 10 dic 2026)"],
    ["전국에서 쓰는 것부터 모았어요 (2026년 12월 10일 확인)", "collected nationwide ones first (checked 10 Dec 2026)", "全国で使えるものから集めました（2026年12月10日確認）", "从全国通用的开始整理了（2026年12月10日确认）", "gom ưu đãi toàn quốc trước (kiểm tra 10/12/2026)", "reunidas primero las de todo el país (revisado 10 dic 2026)"],
    /* ---------- 1단계 · 어떻게 가나요? · 현지 렌터카 ---------- */
    ["어떻게 가나요?", "How are you getting there?", "どうやって行きますか？", "怎么去？", "Bạn đi bằng gì?", "¿Cómo vas?"],
    ["누르면 바로 정해져요", "tap and it's set", "押すとすぐ決まります", "点一下就定好", "nhấn là chọn xong", "toca y queda fijado"],
    ["출발지 바꾸기", "Change departure", "出発地を変える", "更改出发地", "Đổi nơi xuất phát", "Cambiar salida"],
    ["출발 공항 바꾸기", "Change airport", "出発空港を変える", "更改出发机场", "Đổi sân bay đi", "Cambiar aeropuerto"],
    ["현지 렌터카 빌리기", "Rent a car there", "現地でレンタカーを借りる", "在当地租车", "Thuê xe tại nơi đến", "Alquilar coche allí"],
    ["공항·역에서 받아 다녀요", "pick it up at the airport or station", "空港・駅で受け取って移動", "在机场或车站取车", "nhận xe ở sân bay hoặc ga", "recógelo en el aeropuerto o la estación"],
    ["기사 포함 차량", "Car with a driver", "運転手付き車両", "带司机车辆", "Xe có tài xế", "Coche con conductor"],
    ["프라이빗 밴", "private van", "プライベートバン", "私人包车", "xe van riêng", "van privada"],
    ["지난 수단의 예약·준비물 체크는 지웠어요", "Old transport's checks were cleared", "前の移動手段の予約・持ち物チェックは消しました", "已清除上一个交通方式的预订和清单勾选", "Đã xóa đánh dấu của phương tiện trước", "Se borraron las marcas del transporte anterior"],
    ["예약 체크를 풀어서 확정도 풀렸어요", "Booking unchecked, so the confirmation was cleared too", "予約のチェックを外したので確定も解除されました", "取消勾选后，确定也被解除了", "Đã bỏ đánh dấu nên xác nhận cũng bị hủy", "Desmarcaste una reserva y se quitó la confirmación"],

    /* ---------- 여행짜기 첫 화면 (3갈래 메뉴) ---------- */
    ["무엇을 할까요?", "What would you like to do?", "何をしますか？", "要做什么？", "Bạn muốn làm gì?", "¿Qué quieres hacer?"],
    ["새 여행을 짜거나, 저장해 둔 여행과 단체방으로 바로 갈 수 있어요", "Start a new trip, or jump straight to a saved trip or a group room.", "新しい旅行を作るか、保存した旅行・グループへすぐ移動できます。", "可以新做旅行，也可以直接打开保存的旅行或群聊房。", "Tạo chuyến mới, hoặc mở ngay chuyến đã lưu hay phòng nhóm.", "Crea un viaje nuevo o vuelve a uno guardado o a una sala de grupo."],
    ["새 여행 짜기", "New trip", "新しい旅行", "新做旅行", "Tạo chuyến mới", "Nuevo viaje"],
    ["어디로 갈지 처음부터 고르기", "Choose where to go from the start", "行き先を最初から選ぶ", "从选目的地开始", "Chọn nơi đến từ đầu", "Elige el destino desde el principio"],
    ["내 여행 이어보기", "My trips", "私の旅行を続ける", "继续我的旅行", "Tiếp tục chuyến của tôi", "Mis viajes"],
    ["저장해 둔 여행·확정 일정 보기", "See saved trips and confirmed plans", "保存した旅行・確定プランを見る", "查看保存的旅行和已确定行程", "Xem chuyến đã lưu và lịch đã xác nhận", "Ver viajes guardados y planes confirmados"],
    ["단체 여행 모임방", "Group trip room", "グループ旅行の部屋", "集体旅行群聊房", "Phòng nhóm du lịch", "Sala de viaje en grupo"],
    /* ---------- 📋 내 여행 (v97) ---------- */
    ["개인 여행", "My own trips", "個人旅行", "个人旅行", "Chuyến cá nhân", "Viajes propios"],
    ["단체 여행", "Group trips", "グループ旅行", "集体旅行", "Chuyến nhóm", "Viajes en grupo"],
    ["개인 여행·단체 여행 함께 보기", "My trips and group trips", "個人旅行とグループ旅行", "个人旅行和集体旅行", "Xem chuyến cá nhân và nhóm", "Viajes propios y en grupo"],
    ["새 여행을 짜거나, 저장해 둔 여행과 단체 여행을 한 곳에서 볼 수 있어요", "Plan a new trip, or see your saved and group trips in one place.", "新しい旅行を作るか、保存した旅行とグループ旅行をここで。", "规划新旅行，或在这里看保存的旅行和集体旅行。", "Tạo chuyến mới hoặc xem chuyến đã lưu và nhóm ở một nơi.", "Crea un viaje o mira tus viajes guardados y en grupo aquí."],
    ["새 모임방", "New group room", "新しいグループ", "新建群聊房", "Phòng nhóm mới", "Nueva sala"],
    ["새 모임방 만들기", "Create a group room", "グループを作る", "创建群聊房", "Tạo phòng nhóm", "Crear sala de grupo"],
    ["코드로 들어가기", "Join with a code", "コードで入る", "用代码加入", "Vào bằng mã", "Entrar con código"],
    ["모임방을 삭제할까요?", "Delete this group room?", "このグループを削除しますか？", "要删除这个群聊房吗？", "Xóa phòng nhóm này?", "¿Eliminar esta sala?"],
    ["이 여행을 지울까요?", "Delete this trip?", "この旅行を削除しますか？", "要删除这个旅行吗？", "Xóa chuyến này?", "¿Eliminar este viaje?"],
    ["모임방 삭제", "Delete room", "グループ削除", "删除群聊房", "Xóa phòng", "Eliminar sala"],
    ["이 모임방 삭제", "Delete this room", "このグループを削除", "删除这个群聊房", "Xóa phòng này", "Eliminar esta sala"],
    ["이 모임방 나가기", "Leave this room", "このグループを出る", "退出这个群聊房", "Rời phòng này", "Salir de esta sala"],
    ["아직 저장한 개인 여행이 없어요", "No saved trips yet", "保存した個人旅行はまだありません", "还没有保存的个人旅行", "Chưa có chuyến cá nhân nào", "Aún no hay viajes guardados"],
    ["아직 단체 여행(모임방)이 없어요", "No group trips yet", "グループ旅行はまだありません", "还没有集体旅行", "Chưa có chuyến nhóm nào", "Aún no hay viajes en grupo"],
    ["내 여행 목록", "My trips", "私の旅行一覧", "我的旅行列表", "Danh sách chuyến của tôi", "Mis viajes"],
    ["일행과 일정·사진·대화 함께 보기", "Share plans, photos and chat with your group", "仲間と予定・写真・会話を共有", "和同伴一起看行程、照片和聊天", "Cùng nhóm xem lịch, ảnh và trò chuyện", "Comparte plan, fotos y chat con el grupo"],
    ["일행과 일정·대화 함께 보기", "Share plans and chat with your group", "仲間と予定・会話を共有", "和同伴一起看行程和聊天", "Cùng nhóm xem lịch và trò chuyện", "Comparte plan y chat con el grupo"],
    ["짜 둔 여행 이어서 보기", "Pick up your trip", "作った旅行の続き", "继续做过的旅行", "Tiếp tục chuyến đang làm", "Sigue con tu viaje"],
    ["첫 화면", "Home", "最初の画面", "首页", "Màn hình đầu", "Inicio"],
    ["안 적어도 돼요", "optional", "書かなくてもOK", "可以不填", "không cần điền", "opcional"],

    /* ---------- 📅 확정된 여행 일정 ---------- */
    ["확정된 여행 일정", "Confirmed trip plan", "確定した旅行プラン", "已确定的旅行行程", "Lịch trình đã xác nhận", "Plan confirmado"],
    /* v103 — 한눈에 보기 / 상세 일정 */
    ["전체 일정 한눈에 보기", "Whole trip at a glance", "全日程を一覧で", "全部行程一目了然", "Toàn bộ lịch trong một màn hình", "Todo el viaje de un vistazo"],
    ["상세 일정 · 순서 수정 / 길찾기 펼치기", "Details · edit order / directions", "詳細・順番の変更 / ルート", "详细·调整顺序／路线", "Chi tiết · đổi thứ tự / chỉ đường", "Detalles · cambiar orden / ruta"],
    ["상세 일정 접기", "Hide details", "詳細を閉じる", "收起详情", "Ẩn chi tiết", "Ocultar detalles"],
    /* v104 — 한눈에 보기에서 바로 고치기 · 추가 */
    ["항목을 누르면 수정·삭제, ＋ 추가로 새 일정", "Tap an item to edit or delete; ＋ Add for a new plan", "項目を押すと修正・削除、＋追加で新しい予定", "点项目可修改·删除，＋添加新行程", "Chạm một mục để sửa·xóa, ＋ để thêm lịch mới", "Toca un elemento para editar o borrar; ＋ para añadir"],
    ["(내용 없음)", "(empty)", "（内容なし）", "（无内容）", "(trống)", "(sin contenido)"],
    ["일정 고치기", "Edit plan", "予定を直す", "修改行程", "Sửa lịch", "Editar plan"],
    ["시간", "Time", "時間", "时间", "Giờ", "Hora"],
    ["위로", "Up", "上へ", "上移", "Lên", "Subir"],
    ["아래로", "Down", "下へ", "下移", "Xuống", "Bajar"],
    ["장소나 메모 (선택)", "Place or note (optional)", "場所かメモ（任意）", "地点或备注（可选）", "Địa điểm hoặc ghi chú (không bắt buộc)", "Lugar o nota (opcional)"],
    ["추천에서 고르면 이름이 채워져요", "Pick a suggestion to fill the name", "おすすめから選ぶと名前が入ります", "从推荐里选，名字会自动填好", "Chọn gợi ý để điền tên", "Elige una sugerencia y se rellena el nombre"],
    ["지우기", "Delete", "消す", "删除", "Xóa", "Borrar"],
    ["한 번 더 누르면 지워요", "Tap once more to delete", "もう一度押すと消します", "再按一次就删除", "Nhấn thêm lần nữa để xóa", "Toca otra vez para borrar"],
    ["일정을 찾지 못했어요", "Couldn't find that plan", "予定が見つかりません", "找不到该行程", "Không tìm thấy lịch", "No encontré ese plan"],
    ["숙소", "Stay", "宿", "住宿", "Chỗ ở", "Alojamiento"],
    ["맛집", "Food", "グルメ", "美食", "Quán ăn", "Comida"],
    ["{d} 예정", "{d} (planned)", "{d}予定", "{d}（预定）", "{d} (dự kiến)", "{d} (previsto)"],
    ["지도·맛집·길찾기 자세히 보기", "See map, food and directions", "地図・グルメ・ルートを詳しく", "查看地图·美食·路线", "Xem bản đồ, đồ ăn, chỉ đường", "Ver mapa, comida y ruta"],
    ["외 {n}일 더 있어요", "{n} more days", "ほか{n}日", "还有{n}天", "Còn {n} ngày nữa", "{n} días más"],
    ["여유 일정", "Free day", "フリータイム", "自由安排", "Ngày tự do", "Día libre"],
    ["늦게 일어나 천천히", "Sleep in, go slow", "ゆっくり起きて", "睡到自然醒，慢慢来", "Ngủ nướng, thong thả", "Levantarse tarde, sin prisa"],
    ["숙소 근처에서 아침", "Breakfast near the hotel", "宿の近くで朝ごはん", "在住处附近吃早饭", "Ăn sáng gần chỗ ở", "Desayuno cerca del alojamiento"],
    ["동네 카페에서 쉬기", "Rest at a local cafe", "近所のカフェで休む", "在附近咖啡店歇脚", "Nghỉ ở quán cà phê gần đó", "Descanso en un café del barrio"],
    ["어제 못 간 곳 하나", "One place you missed", "昨日行けなかった場所へ", "去一个昨天没去的地方", "Một nơi hôm qua chưa đi", "Un lugar que faltó ayer"],
    ["가고 싶던 곳 하나만", "Just one place you wanted", "行きたかった場所を一つだけ", "只去一个想去的地方", "Chỉ một nơi bạn muốn", "Solo un lugar que querías"],
    ["욕심내지 않기", "Don't overdo it", "欲張らない", "不要太贪心", "Đừng tham lam", "Sin excederse"],
    ["숙소 근처 저녁", "Dinner near the hotel", "宿の近くで夕食", "在住处附近吃晚饭", "Ăn tối gần chỗ ở", "Cena cerca del alojamiento"],
    ["내일 짐도 조금 정리", "Pack a little for tomorrow", "明日の荷物を少し片付け", "顺手收拾明天的行李", "Xếp sơ đồ cho mai", "Prepara algo para mañana"],
    ["근교로 짧은 나들이", "Short trip nearby", "近郊へ小旅行", "近郊小旅行", "Dạo quanh gần đó", "Escapada corta cerca"],
    ["차로 1시간 안쪽", "Within an hour by car", "車で1時間以内", "开车1小时以内", "Trong vòng 1 giờ lái xe", "A menos de una hora en coche"],
    ["현지 시장 구경", "Look around a local market", "地元の市場を散策", "逛逛当地市场", "Dạo chợ địa phương", "Paseo por el mercado local"],
    ["기념품은 여기서", "Buy souvenirs here", "お土産はここで", "纪念品在这里买", "Mua quà ở đây", "Compra recuerdos aquí"],
    ["숙소에서 낮잠", "Nap at the hotel", "宿で昼寝", "在住处午后小睡", "Ngủ trưa ở chỗ ở", "Siesta en el alojamiento"],
    ["오늘은 쉬는 날", "Today is a rest day", "今日は休む日", "今天是休息日", "Hôm nay nghỉ", "Hoy es día de descanso"],
    ["맛집 한 곳 더", "One more good restaurant", "おいしい店をもう一軒", "再吃一家好吃的", "Thêm một quán ngon", "Otro restaurante bueno"],
    ["사람 많은 집", "Go where it's busy", "人が多い店", "人多那家准没错", "Chỗ đông người", "Donde hay gente"],
    ["체험 한 가지 해 보기", "Try one experience", "体験をひとつ", "体验一样活动", "Thử một trải nghiệm", "Prueba una experiencia"],
    ["만들기·액티비티", "Crafts or activities", "ものづくり・アクティビティ", "手工或活动", "Làm đồ hoặc hoạt động", "Manualidades o actividades"],
    ["점심은 간단히", "Light lunch", "昼は軽く", "午饭简单吃", "Ăn trưa nhẹ", "Comida ligera"],
    ["노을 보기 좋은 곳", "A good sunset spot", "夕日がきれいな場所", "适合看夕阳的地方", "Nơi ngắm hoàng hôn đẹp", "Un buen lugar para el atardecer"],
    ["해 지는 시간에 맞춰", "Time it with sunset", "日没に合わせて", "赶在日落时分", "Canh giờ hoàng hôn", "A la hora del atardecer"],
    ["짐 싸 두기", "Pack your bag", "荷造り", "先收拾行李", "Xếp hành lý", "Prepara la maleta"],
    ["내일 돌아갈 준비", "Get ready to head home", "明日の帰り支度", "准备明天回家", "Chuẩn bị về ngày mai", "Prepárate para volver"],
    ["더 길게 가면 − + 버튼으로 30박 31일까지 늘릴 수 있어요", "For longer trips, use − + to go up to 30 nights", "長く行くときは − ＋ で30泊31日まで", "想玩更久，用 − + 最多可加到30晚31天", "Đi lâu hơn thì dùng − + tới 30 đêm", "Para viajes más largos usa − + hasta 30 noches"],
    ["하루 줄이기", "One day less", "1日減らす", "减少一天", "Bớt một ngày", "Un día menos"],
    ["하루 늘리기", "One day more", "1日増やす", "增加一天", "Thêm một ngày", "Un día más"],
    ["외 {n}곳 더 있어요", "{n} more places", "ほか{n}か所", "还有{n}处", "Còn {n} nơi nữa", "{n} lugares más"],
    ["여행안내 도우미 다시 그리기", "Draw the guide again", "ガイドをもう一度表示", "重新显示指南", "Hiện lại hướng dẫn", "Volver a mostrar la guía"],    ["안내를 다 불러오지 못했어요. 일정은 위에 그대로 있어요.", "Some help couldn't load. Your plan is right above.", "案内の一部を読み込めませんでした。予定は上にあります。", "部分说明未能加载，行程仍在上面。", "Không tải hết phần hướng dẫn. Lịch vẫn ở trên.", "No se cargó toda la ayuda. Tu plan está arriba."],
    ["{n}건", "{n}", "{n}件", "{n}件", "{n} mục", "{n}"],    ["{n}개", "{n}", "{n}件", "{n}个", "{n} cái", "{n}"],

    /* ---------- 숫자가 들어가는 문장 ({n} 자리에 숫자가 들어간다) ---------- */
    ["지금 {n}명 기준으로 찾아드려요", "Looking for {n} people now", "{n}名で探しています", "正在按{n}人查找", "Đang tìm cho {n} người", "Buscando para {n} personas"],
    ["{n}명", "{n} people", "{n}名", "{n}人", "{n} người", "{n} pers."],
    ["{n}박 {m}일", "{n} nights, {m} days", "{n}泊{m}日", "{m}天{n}晚", "{m} ngày {n} đêm", "{m} días, {n} noches"],
    ["{a}단계 중 {b}단계 끝났어요", "{b} of {a} steps done", "{a}ステップ中{b}完了", "{a}步中完成{b}步", "{b}/{a} bước đã xong", "{b} de {a} pasos hechos"],
    ["{n}개를 챙겼어요", "{n} packed", "{n}個そろいました", "已带{n}件", "Đã xếp {n} món", "{n} listos"],
    ["{n}일차", "Day {n}", "{n}日目", "第{n}天", "Ngày {n}", "Día {n}"],

    /* ---------- 모임방 · 🧳 준비물 골라서 등록하기 ---------- */
    ["🧳 준비물 골라서 등록하기", "🧳 Pick packing items to add", "🧳 持ち物を選んで登録", "🧳 挑选行李并添加", "🧳 Chọn đồ cần mang để thêm", "🧳 Elegir cosas que añadir"],
    ["필요한 것만 골라 등록하세요. 고른 것만 이 방 목록에 들어가요.", "Pick only what you need. Only what you choose goes on this room's list.", "必要なものだけ選んで登録してください。選んだものだけがこのルームのリストに入ります。", "只挑需要的。只有你选的会加入这个房间的清单。", "Chỉ chọn thứ bạn cần. Chỉ món bạn chọn mới vào danh sách phòng này.", "Elige solo lo que necesitas. Solo lo elegido entra en la lista de esta sala."],
    ["선택한 항목 등록", "Add selected", "選んだ項目を登録", "添加所选", "Thêm mục đã chọn", "Añadir seleccionados"],
    ["다른 준비물 더 보기", "More packing items", "ほかの持ち物を見る", "查看其他物品", "Xem đồ khác", "Más cosas para llevar"],
    ["다른 준비물 접기", "Hide more items", "ほかの持ち物を閉じる", "收起其他物品", "Thu gọn", "Ocultar el resto"],
    ["고른 것 지우기", "Clear selection", "選んだものを消す", "清除所选", "Bỏ chọn", "Quitar selección"],
    ["등록됨", "Added", "登録済み", "已添加", "Đã thêm", "Añadido"],
    ["아직 준비물이 없어요.", "No items yet.", "まだ持ち物がありません。", "还没有行李项。", "Chưa có món nào.", "Aún no hay nada."],
    ["아래에서 골라서 등록해 보세요.", "Pick some below to add them.", "下から選んで登録してみてください。", "在下面挑几样添加吧。", "Hãy chọn ở dưới để thêm.", "Elige abajo para añadirlas."],
    ["꼭 챙겨요", "Must pack", "必ず持つ", "必带", "Bắt buộc", "Imprescindible"],
    ["있으면 좋아요", "Nice to have", "あると便利", "有更好", "Nên có", "Útil"],
    ["함께 챙겨요", "For the group", "みんなで", "一起带", "Cả nhóm", "Para el grupo"],
    ["여권", "Passport", "パスポート", "护照", "Hộ chiếu", "Pasaporte"],
    ["환전 · 트래블카드", "Currency · travel card", "両替・トラベルカード", "换汇·旅行卡", "Đổi tiền · thẻ du lịch", "Cambio · tarjeta de viaje"],
    ["유심 · eSIM", "SIM · eSIM", "SIM・eSIM", "SIM卡·eSIM", "SIM · eSIM", "SIM · eSIM"],
    ["콘센트 어댑터", "Plug adapter", "コンセント変換プラグ", "电源转换插头", "Đầu chuyển phích cắm", "Adaptador de enchufe"],
    ["상비약", "Basic medicine", "常備薬", "常备药", "Thuốc cơ bản", "Botiquín básico"],
    ["해외여행자보험", "Travel insurance", "海外旅行保険", "海外旅行保险", "Bảo hiểm du lịch", "Seguro de viaje"],
    ["휴대폰 충전기", "Phone charger", "スマホ充電器", "手机充电器", "Sạc điện thoại", "Cargador del móvil"],
    ["보조배터리", "Power bank", "モバイルバッテリー", "充电宝", "Pin dự phòng", "Batería portátil"],
    ["여권 사본 · 사진", "Passport copy · photo", "パスポートのコピー・写真", "护照复印件·照片", "Bản sao hộ chiếu · ảnh", "Copia del pasaporte · foto"],
    ["입국 신고 · 비자 확인", "Arrival form · visa check", "入国申告・ビザ確認", "入境申报·签证确认", "Khai báo nhập cảnh · visa", "Declaración de entrada · visado"],
    ["멀티 어댑터", "Multi adapter", "マルチ変換プラグ", "多功能转换插头", "Ổ cắm đa năng", "Adaptador múltiple"],
    ["우산 · 모자", "Umbrella · hat", "傘・帽子", "雨伞·帽子", "Ô · mũ", "Paraguas · sombrero"],
    ["세면도구", "Toiletries", "洗面用具", "洗漱用品", "Đồ vệ sinh", "Artículos de aseo"],
    ["선크림 · 선글라스", "Sunscreen · sunglasses", "日焼け止め・サングラス", "防晒霜·墨镜", "Kem chống nắng · kính râm", "Protector solar · gafas"],
    ["예약 확인증 모아 두기", "Collect booking confirmations", "予約確認書をまとめる", "集中保存预订确认单", "Gom xác nhận đặt chỗ", "Reunir las confirmaciones"],
    ["공용 상비약 · 물티슈", "Shared medicine · wet wipes", "共用の常備薬・ウェットティッシュ", "公用常备药·湿巾", "Thuốc chung · khăn ướt", "Botiquín común · toallitas"],
    ["신분증", "ID card", "身分証明書", "身份证", "Giấy tờ tùy thân", "Documento de identidad"],
    ["지갑 · 카드", "Wallet · cards", "財布・カード", "钱包·卡", "Ví · thẻ", "Cartera · tarjetas"],
    ["교통카드 · 주차비", "Transit card · parking", "交通カード・駐車料金", "交通卡·停车费", "Thẻ giao thông · phí đỗ xe", "Tarjeta de transporte · parking"],
    ["기차 · 버스 표", "Train · bus ticket", "電車・バスのチケット", "火车·汽车票", "Vé tàu · xe", "Billete de tren · bus"],
    ["간식 · 물", "Snacks · water", "おやつ・水", "零食·水", "Đồ ăn vặt · nước", "Snacks · agua"],

    /* ---------- 준비물 · 골라 보기 ---------- */
    ["전체 보기", "Show all", "すべて表示", "查看全部", "Xem tất cả", "Ver todo"],
    ["✅ 내 준비물만", "✅ Only mine", "✅ 自分の分だけ", "✅ 只看我的", "✅ Chỉ của tôi", "✅ Solo lo mío"],
    ["추천 준비물 더 보기", "More suggested items", "おすすめの持ち物をもっと見る", "查看更多推荐物品", "Xem thêm đồ gợi ý", "Más cosas sugeridas"],
    ["준비물 골라서 추가하기", "Pick packing items to add", "持ち物を選んで追加", "挑选物品添加", "Chọn đồ để thêm", "Elige cosas para añadir"],
    ["챙길 것을 누르면 체크되고, 체크한 것은 위 목록에 남아요", "Tap an item to check it; checked items stay in the list above", "持ち物を押すとチェックされ、チェックしたものは上のリストに残ります", "点一下就勾选，已勾选的会留在上面的列表里", "Chạm để đánh dấu; món đã đánh dấu sẽ ở lại danh sách trên", "Toca para marcar; lo marcado se queda en la lista de arriba"],
    ["아직 챙긴 게 없어요. 아래에서 골라 추가해 보세요.", "Nothing packed yet. Pick some below.", "まだ何も用意していません。下から選んで追加してみてください。", "还没有准备任何东西。在下面挑几样添加吧。", "Chưa chuẩn bị gì. Hãy chọn ở dưới để thêm.", "Aún no has preparado nada. Elige abajo para añadir."],
    ["이 일정 준비물", "Packing list for this trip", "この旅の持ち物", "本次旅行的物品", "Đồ cho chuyến này", "Lista de este viaje"],
    ["아래에서 골라서 등록해 보세요", "Pick some below to add", "下から選んで登録してみてください", "在下面挑选并添加", "Chọn ở dưới để thêm", "Elige abajo para añadir"],
    ["아직 등록한 준비물이 없어요. 아래에서 골라 추가해 보세요.", "No items added yet. Pick some below.", "まだ登録した持ち物がありません。下から選んで追加してください。", "还没有添加物品。在下面挑选吧。", "Chưa thêm đồ nào. Chọn ở dưới nhé.", "Aún no has añadido nada. Elige abajo."],
    ["필요한 것만 골라 이 일정에 등록하세요. 등록한 것만 위 목록에 남아요.", "Pick only what you need and add it to this trip. Added items stay in the list above.", "必要なものだけ選んでこの旅に登録してください。登録したものだけ上のリストに残ります。", "只挑需要的添加到本次旅行。添加的会留在上面的列表里。", "Chỉ chọn món cần và thêm vào chuyến này. Món đã thêm sẽ ở lại danh sách trên.", "Elige solo lo necesario y añádelo a este viaje. Lo añadido se queda en la lista de arriba."],
    ["이 일정에 등록", "Add to this trip", "この旅に登録", "添加到本次旅行", "Thêm vào chuyến này", "Añadir a este viaje"],
    ["내 준비물에 넣기", "Add to my list", "自分の持ち物に入れる", "加入我的清单", "Thêm vào danh sách của tôi", "Añadir a mi lista"],
    ["필요한 것만 골라 내 준비물에 넣으세요. 넣은 것만 위 목록에 남아요.", "Pick only what you need and add it to your list. Only added items stay above.", "必要なものだけ選んで自分の持ち物に入れてください。入れたものだけ上のリストに残ります。", "只挑需要的加入我的清单，加入的会留在上面的列表里。", "Chỉ chọn món cần và thêm vào danh sách. Món đã thêm sẽ ở lại phía trên.", "Elige solo lo necesario y añádelo a tu lista. Lo añadido se queda arriba."],
    ["이 일정 준비물로 {n}개를 등록했어요", "Added {n} item(s) to this trip", "{n}個をこの旅に登録しました", "已添加 {n} 项到本次旅行", "Đã thêm {n} món vào chuyến này", "Añadidos {n} a este viaje"],
    ["먼저 등록할 준비물을 골라 주세요", "Pick the items to add first", "先に登録する持ち物を選んでください", "请先挑选要添加的物品", "Hãy chọn món cần thêm trước", "Elige primero lo que quieres añadir"],
    ["이 일정 준비물에서 뺐어요", "Removed from this trip", "この旅の持ち物から外しました", "已从本次旅行中移除", "Đã bỏ khỏi chuyến này", "Quitado de este viaje"],
    ["여행을 고르면 챙길 것을 골라 드려요.", "Pick a trip and we'll suggest what to pack.", "旅を選ぶと持ち物を提案します。", "选好旅行就会推荐要带的东西。", "Chọn chuyến đi để gợi ý đồ cần mang.", "Elige un viaje y te sugerimos qué llevar."],

    /* ---------- ✅ 준비물 탭 · 날씨 맞춤 추천 ---------- */
    ["준비물 체크", "Packing checklist", "持ち物チェック", "行李清单", "Danh sách đồ cần mang", "Lista de equipaje"],
    ["내 여권·예약 정보", "My passport & booking info", "パスポート・予約情報", "我的护照与预订信息", "Hộ chiếu & đặt chỗ của tôi", "Mi pasaporte y reservas"],
    ["내가 추가한 것", "Added by me", "自分で追加", "我添加的", "Tôi tự thêm", "Añadido por mí"],
    ["준비물에서 뺐어요", "Removed from the list", "持ち物から外しました", "已从清单中移除", "Đã bỏ khỏi danh sách", "Quitado de la lista"],
    ["준비물 {n}개를 등록했어요", "Added {n} item(s)", "{n}個を登録しました", "已添加 {n} 项", "Đã thêm {n} món", "Añadidos {n}"],
    ["예상 날씨", "expected weather", "予想天気", "预计天气", "thời tiết dự kiến", "tiempo previsto"],
    ["예보", "Forecast", "予報", "预报", "Dự báo", "Pronóstico"],
    ["최근 3년 평균", "3-year average", "過去3年平均", "近3年平均", "Trung bình 3 năm", "Media de 3 años"],
    ["날씨를 불러오는 중이에요…", "Loading the weather…", "天気を読み込み中…", "正在加载天气…", "Đang tải thời tiết…", "Cargando el tiempo…"],
    ["날씨 정보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.", "Couldn't load the weather. Please try again in a moment.", "天気を読み込めませんでした。少し後でもう一度開いてください。", "没能加载天气信息，请稍后再打开。", "Không tải được thời tiết. Hãy mở lại sau một lát.", "No se pudo cargar el tiempo. Vuelve a abrirlo en un momento."],
    ["다시 불러오기", "Try again", "もう一度読み込む", "重新加载", "Tải lại", "Reintentar"],
    ["이 날씨에 맞춰 골라 둔 준비물이에요. 누르면 내 준비물에 들어가요.", "Picks for this weather. Tap one to add it to your list.", "この天気に合わせた持ち物です。押すと自分の持ち物に入ります。", "按这个天气挑好的物品，点一下就会加入我的清单。", "Đồ gợi ý cho thời tiết này. Chạm để thêm vào danh sách.", "Cosas elegidas para este tiempo. Toca para añadirlas."],
    ["여행 날짜를 정하면 그 시기 날씨에 맞는 준비물을 골라 드려요", "Set your travel dates and I'll pick items for that weather.", "旅行の日付を決めると、その時期の天気に合う持ち物を選びます。", "定好旅行日期，我会按那时的天气挑物品。", "Chọn ngày đi, tôi sẽ gợi ý đồ theo thời tiết lúc đó.", "Elige las fechas y elegiré cosas para ese tiempo."],
    ["이미 목록에 있어요", "It's already on your list", "すでにリストにあります", "已在清单里", "Đã có trong danh sách", "Ya está en la lista"],
    ["핫팩", "Hand warmer", "カイロ", "暖宝宝", "Túi sưởi", "Calentador de manos"],
    ["목도리 · 장갑", "Scarf · gloves", "マフラー・手袋", "围巾·手套", "Khăn quàng · găng tay", "Bufanda · guantes"],
    ["두꺼운 외투", "Warm coat", "厚手のコート", "厚外套", "Áo khoác dày", "Abrigo grueso"],
    ["바람막이 · 가디건", "Windbreaker · cardigan", "ウインドブレーカー・カーディガン", "防风外套·开衫", "Áo gió · áo cardigan", "Cortavientos · cárdigan"],
    ["얇은 긴팔", "Light long sleeves", "薄手の長袖", "薄长袖", "Áo dài tay mỏng", "Manga larga fina"],
    ["접이식 우산", "Folding umbrella", "折りたたみ傘", "折叠伞", "Ô gấp", "Paraguas plegable"],
    ["우비 · 방수팩", "Raincoat · waterproof bag", "レインコート・防水バッグ", "雨衣·防水袋", "Áo mưa · túi chống nước", "Impermeable · bolsa estanca"],
    ["반팔 · 얇은 겉옷", "T-shirt · light layer", "半袖・薄い羽織り", "短袖·薄外套", "Áo ngắn tay · áo mỏng", "Camiseta · capa fina"],
    ["선글라스", "Sunglasses", "サングラス", "墨镜", "Kính râm", "Gafas de sol"],
    ["선크림", "Sunscreen", "日焼け止め", "防晒霜", "Kem chống nắng", "Protector solar"],
    ["모자", "Hat", "帽子", "帽子", "Mũ", "Sombrero"],
    ["모기 기피제", "Mosquito repellent", "虫よけ", "驱蚊剂", "Thuốc chống muỗi", "Repelente de mosquitos"],
    ["수영복 · 아쿠아슈즈", "Swimsuit · water shoes", "水着・アクアクシューズ", "泳衣·溯溪鞋", "Đồ bơi · giày nước", "Bañador · escarpines"],
    ["눈 올 때가 있어요", "Some snow possible", "雪が降ることも", "可能下雪", "Có thể có tuyết", "Puede nevar"],
    ["비가 자주 와요", "Rain often", "雨がよく降ります", "经常下雨", "Mưa thường xuyên", "Llueve a menudo"],
    ["간혹 비가 와요", "Some rain", "時々雨が降ります", "偶尔下雨", "Thỉnh thoảng có mưa", "Algo de lluvia"],
    ["구름이 많아요", "Mostly cloudy", "雲が多いです", "多云", "Nhiều mây", "Bastante nublado"],
    ["대체로 맑아요", "Mostly clear", "おおむね晴れ", "大致晴朗", "Phần lớn trời quang", "Mayormente despejado"],
    ["바람이 강해요", "Strong wind", "風が強いです", "风大", "Gió mạnh", "Viento fuerte"],
    ["{m}월 같은 시기", "Same days in {m}", "{m}月の同じ頃", "{m}月同期", "Cùng kỳ tháng {m}", "Mismos días de {m}"],
    ["{m}월 {d}일", "{m}/{d}", "{m}月{d}日", "{m}月{d}日", "{m}/{d}", "{m}/{d}"],
    ["{m}월 {d}~{d2}일", "{m}/{d}–{d2}", "{m}月{d}〜{d2}日", "{m}月{d}–{d2}日", "{m}/{d}–{d2}", "{m}/{d}–{d2}"],
    ["{m}월 {d}일 ~ {m2}월 {d2}일", "{m}/{d} – {m2}/{d2}", "{m}月{d}日〜{m2}月{d2}日", "{m}月{d}–{m2}月{d2}日", "{m}/{d} – {m2}/{d2}", "{m}/{d} – {m2}/{d2}"],
    ["대화방", "Chat", "チャット", "聊天", "Trò chuyện", "Chat"],
    ["일정마다 따로 있는 대화방이에요. 위에서 방을 골라요", "Each trip has its own chat. Pick a room above.", "旅ごとに別のチャットです。上で部屋を選びます。", "每个行程有各自的聊天。请在上方选择。", "Mỗi chuyến có phòng chat riêng. Chọn ở trên.", "Cada viaje tiene su chat. Elige arriba."],

    /* ---------- 📅 확정 일정 고치기 · 예약 내역 숨기기 ---------- */
    ["일정 추가", "Add an item", "予定を追加", "添加行程", "Thêm lịch", "Añadir plan"],
    ["어느 날에 넣을까요?", "Which day?", "どの日に入れますか？", "加到哪一天？", "Thêm vào ngày nào?", "¿Qué día?"],
    ["무엇을 하나요? 예: 해변 산책", "What's the plan? e.g. Beach walk", "何をしますか？例：ビーチ散歩", "做什么？例：海边散步", "Làm gì? Ví dụ: đi dạo biển", "¿Qué harás? Ej.: paseo por la playa"],
    ["일정 이름", "Plan name", "予定の名前", "行程名称", "Tên lịch", "Nombre del plan"],
    ["일정 이름을 적어 주세요", "Please type the plan name", "予定の名前を入れてください", "请填写行程名称", "Hãy nhập tên lịch", "Escribe el nombre del plan"],
    ["일정을 고쳤어요 ✏️", "Plan updated ✏️", "予定を直しました ✏️", "已修改行程 ✏️", "Đã sửa lịch ✏️", "Plan actualizado ✏️"],
    ["순서를 바꿨어요 — 이동시간도 다시 계산했어요", "Order changed — travel times recalculated", "順番を変えました — 移動時間も計算し直しました", "已换顺序 — 移动时间也重新算了", "Đã đổi thứ tự — đã tính lại thời gian di chuyển", "Orden cambiado — tiempos recalculados"],
    ["일정을 지웠어요", "Plan removed", "予定を消しました", "已删除行程", "Đã xóa lịch", "Plan eliminado"],
    ["일정을 넣었어요", "Plan added", "予定を入れました", "已添加行程", "Đã thêm lịch", "Plan añadido"],
    ["✏️로 고치고 ×로 지울 수 있어요", "Tap ✏️ to edit, × to delete", "✏️で直して×で消せます", "点✏️修改，点×删除", "✏️ để sửa, × để xóa", "Toca ✏️ para editar, × para borrar"],
    ["저장", "Save", "保存", "保存", "Lưu", "Guardar"],
    ["한 번 더", "Tap again", "もう一度", "再点一次", "Nhấn lại", "Toca otra vez"],
    ["한 번 더 누르면 이 방 일정을 지워요", "Tap once more to delete this group plan", "もう一度押すとこの部屋の予定を消します", "再按一次就删除这个群聊房行程", "Nhấn thêm lần nữa để xóa lịch phòng này", "Toca otra vez para borrar este plan del grupo"],
    ["이 방 일정을 고쳤어요 ✏️", "Group plan updated ✏️", "この部屋の予定を直しました ✏️", "已修改群聊房行程 ✏️", "Đã sửa lịch phòng này ✏️", "Plan del grupo actualizado ✏️"],
    ["이 방 일정을 지웠어요", "Group plan removed", "この部屋の予定を消しました", "已删除群聊房行程", "Đã xóa lịch phòng này", "Plan del grupo eliminado"],
    ["이 방 일정에 넣었어요 ⏰", "Added to the group plan ⏰", "この部屋の予定に入れました ⏰", "已加入群聊房行程 ⏰", "Đã thêm vào lịch phòng này ⏰", "Añadido al plan del grupo ⏰"],
    ["방 일정을 찾지 못했어요", "Couldn't find that group plan", "この部屋の予定が見つかりません", "找不到该群聊房行程", "Không tìm thấy lịch phòng này", "No encontré ese plan del grupo"],
    ["방 일정을 넣지 못했어요", "Couldn't add to the group plan", "この部屋の予定に入れませんでした", "未能加入群聊房行程", "Không thêm được vào lịch phòng này", "No pude añadirlo al plan del grupo"],
    ["아직 일정이 없어요", "No plans yet", "まだ予定がありません", "还没有行程", "Chưa có lịch", "Aún no hay planes"],
    ["장소·메모 (선택)", "Place or note (optional)", "場所・メモ（任意）", "地点或备注（可选）", "Địa điểm · ghi chú (không bắt buộc)", "Lugar o nota (opcional)"],
    ["예약 내역 다시 보기", "Show booking details", "予約内容をもう一度見る", "再看预订内容", "Xem lại đặt chỗ", "Ver las reservas otra vez"],
    ["예약 내역 접기", "Hide booking details", "予約内容を閉じる", "收起预订内容", "Thu gọn đặt chỗ", "Ocultar las reservas"],
    ["새 버전으로 업데이트해요 ✨", "Updating to the newest version ✨", "新しいバージョンに更新します ✨", "正在更新到新版本 ✨", "Đang cập nhật phiên bản mới ✨", "Actualizando a la última versión ✨"],

    /* ---------- v101 — 메이저 여행앱 장점(이동 배지·순서·요약 바·꿀팁) ---------- */
    ["현지", "Local", "現地", "当地", "Giờ địa phương", "Hora local"],
    ["{n}분", "{n} min", "{n}分", "{n}分钟", "{n} phút", "{n} min"],
    ["{h}시간", "{h} h", "{h}時間", "{h}小时", "{h} giờ", "{h} h"],
    ["{h}시간 {m}분", "{h} h {m} min", "{h}時間{m}分", "{h}小时{m}分", "{h} giờ {m} phút", "{h} h {m} min"],
    ["약 {t}", "about {t}", "約{t}", "约{t}", "khoảng {t}", "unos {t}"],
    ["도보 약 {t}", "walk about {t}", "徒歩約{t}", "步行约{t}", "đi bộ khoảng {t}", "andando unos {t}"],
    ["여행 D-DAY", "Trip D-DAY", "旅行 D-DAY", "旅行 D-DAY", "Ngày khởi hành", "Día del viaje"],
    ["여행 {n}일차", "Day {n} of the trip", "旅行{n}日目", "旅行第{n}天", "Ngày {n} của chuyến đi", "Día {n} del viaje"],
    ["여행 다녀왔어요", "Trip finished", "旅行から帰りました", "旅行已结束", "Đã đi xong", "Viaje terminado"],
    ["일정표 카톡 복사", "Copy plan for KakaoTalk", "予定表をカカオにコピー", "复制行程到Kakao", "Sao chép lịch để gửi Kakao", "Copiar plan para KakaoTalk"],
    ["일정표가 복사됐어요. 카톡방에 붙여넣기 하세요!", "Plan copied. Paste it in your KakaoTalk chat!", "予定表をコピーしました。カカオトークに貼り付けてください！", "行程已复制，请粘贴到Kakao聊天！", "Đã sao chép. Hãy dán vào chat Kakao nhé!", "¡Plan copiado! Pégalo en tu chat de KakaoTalk."],
    ["순서를 바꿨어요 — 이동시간도 다시 계산했어요", "Order changed — travel time recalculated", "順番を変えました — 移動時間も計算し直しました", "已调整顺序，移动时间也重新计算了", "Đã đổi thứ tự — thời gian di chuyển cũng tính lại", "Orden cambiado — el tiempo de viaje se recalculó"],
    ["이 순서에서는 더 옮길 수 없어요", "It can't move further in this order", "これ以上は動かせません", "这个顺序无法再移动", "Không thể chuyển thêm", "No se puede mover más"],
    ["이 방 일정 순서를 바꿨어요 ⏰", "Group plan order changed ⏰", "この部屋の予定の順番を変えました ⏰", "已调整群聊房行程顺序 ⏰", "Đã đổi thứ tự lịch phòng này ⏰", "Orden del plan del grupo cambiado ⏰"],
    ["↑↓ 로 일정 순서를 바꾸면 이동시간도 다시 계산해요", "Tap ↑↓ to change the order — travel times recalculate", "↑↓で順番を変えると移動時間も計算し直します", "用↑↓调整顺序，移动时间会自动重算", "Nhấn ↑↓ để đổi thứ tự — thời gian di chuyển tính lại", "Toca ↑↓ para cambiar el orden: el tiempo se recalcula"],
    ["순서 위로", "Move up", "上へ", "上移", "Lên trên", "Subir"],
    ["순서 아래로", "Move down", "下へ", "下移", "Xuống dưới", "Bajar"],
    ["야경·19시 이후 추천", "Best at night (after 19:00)", "夜景・19時以降がおすすめ", "夜景·推荐19点后", "Đi buổi tối (sau 19 giờ)", "Mejor de noche (después de las 19:00)"],
    ["사전 예약 추천", "Book ahead", "事前予約がおすすめ", "建议提前预约", "Nên đặt trước", "Reserva con antelación"],
    ["오전 방문 추천", "Best in the morning", "午前がおすすめ", "推荐上午去", "Nên đi buổi sáng", "Mejor por la mañana"],
    ["오후 휴식 추천", "Good for an afternoon break", "午後の休憩がおすすめ", "适合下午休息", "Hợp để nghỉ buổi chiều", "Ideal para descansar por la tarde"],

    /* ---------- v102 — 새 여행 시작 · 추억앨범 직접 만들기 ---------- */
    ["새 여행을 시작해요 ✈️ 지난 여행은 📋 내 여행에 있어요", "Starting a new trip ✈️ Past trips are in 📋 My trips", "新しい旅行を始めます ✈️ 前の旅行は📋マイ旅行にあります", "开始新的旅行 ✈️ 以往的旅行在📋我的旅行里", "Bắt đầu chuyến mới ✈️ Chuyến cũ ở 📋 Chuyến của tôi", "Empezamos un viaje nuevo ✈️ Los anteriores están en 📋 Mis viajes"],
    ["여행 추억 앨범", "Trip memory albums", "旅行思い出アルバム", "旅行回忆相册", "Album kỷ niệm chuyến đi", "Álbumes de recuerdos"],
    ["앨범 이름을 적고 사진을 고르면 바로 만들어져요", "Type an album name and pick photos — done", "アルバム名を書いて写真を選ぶだけ", "写上相册名，再选照片就好", "Đặt tên album rồi chọn ảnh là xong", "Escribe el nombre y elige las fotos"],
    ["앨범 제목 (예: 2027 오키나와 가족여행)", "Album name (e.g. 2027 Okinawa family trip)", "アルバム名（例：2027沖縄家族旅行）", "相册名（例：2027冲绳家庭旅行）", "Tên album (ví dụ: 2027 Okinawa gia đình)", "Nombre del álbum (ej. 2027 Okinawa en familia)"],
    ["새 앨범 제목", "New album name", "新しいアルバム名", "新相册名", "Tên album mới", "Nombre del álbum nuevo"],
    ["앨범 이름 (예: 2027 오키나와 가족여행)", "Album name (e.g. 2027 Okinawa family trip)", "アルバム名（例：2027沖縄家族旅行）", "相册名（例：2027冲绳家庭旅行）", "Tên album (ví dụ: 2027 Okinawa gia đình)", "Nombre del álbum (ej. 2027 Okinawa en familia)"],
    ["앨범 이름", "Album name", "アルバム名", "相册名", "Tên album", "Nombre del álbum"],
    ["📷 사진 고르기 (여러 장)", "📷 Choose photos (several)", "📷 写真を選ぶ（複数）", "📷 选择照片（多张）", "📷 Chọn ảnh (nhiều ảnh)", "📷 Elegir fotos (varias)"],
    ["제목을 비워 두면 오늘 날짜로 이름을 지어 드려요. 찍은 시간·위치는 저절로 남아요.", "Leave the name empty and I'll use today's date. Time and place are saved for you.", "名前を空にすると今日の日付で作ります。撮影した時間・場所も自動で残ります。", "名字空着就用今天的日期。拍摄时间和位置会自动记下。", "Để trống tên thì lấy ngày hôm nay. Thời gian, vị trí được lưu tự động.", "Si dejas el nombre vacío, uso la fecha de hoy. La hora y el lugar se guardan solos."],
    ["아직 앨범이 없어요", "No albums yet", "まだアルバムがありません", "还没有相册", "Chưa có album nào", "Aún no hay álbumes"],
    ["위에 제목을 적고 사진을 고르면 첫 앨범이 만들어져요.", "Type a name above and pick photos to make your first album.", "上に名前を書いて写真を選ぶと最初のアルバムができます。", "在上面写上名字并选照片，就会创建第一个相册。", "Ghi tên ở trên và chọn ảnh để tạo album đầu tiên.", "Escribe un nombre arriba y elige fotos para crear tu primer álbum."],
    ["앨범을 누르면 사진을 더 넣고, 이름을 고치고, 지울 수 있어요.", "Tap an album to add photos, rename it, or delete it.", "アルバムを押すと写真の追加・名前の変更・削除ができます。", "点开相册可以加照片、改名或删除。", "Nhấn album để thêm ảnh, đổi tên hoặc xoá.", "Toca un álbum para añadir fotos, cambiar el nombre o borrarlo."],
    ["✏️ 이름 저장", "✏️ Save name", "✏️ 名前を保存", "✏️ 保存名称", "✏️ Lưu tên", "✏️ Guardar nombre"],
    ["🗑️ 앨범 삭제", "🗑️ Delete album", "🗑️ アルバム削除", "🗑️ 删除相册", "🗑️ Xoá album", "🗑️ Borrar álbum"],
    ["한 번 더 누르면 앨범을 지워요", "Tap once more to delete the album", "もう一度押すとアルバムを削除します", "再点一次就会删除相册", "Nhấn lần nữa để xoá album", "Toca otra vez para borrar el álbum"],
    ["앨범 이름을 먼저 적어 주세요", "Please type the album name first", "先にアルバム名を書いてください", "请先写上相册名", "Hãy ghi tên album trước", "Escribe primero el nombre del álbum"],
    ["앨범을 지웠어요", "Album deleted", "アルバムを削除しました", "已删除相册", "Đã xoá album", "Álbum borrado"],
    ["앨범을 목록에서 지웠어요", "Album removed from the list", "アルバムを一覧から削除しました", "已从列表移除相册", "Đã xoá album khỏi danh sách", "Álbum quitado de la lista"],
    ["앨범을 목록에서 지웠어요. 모임방 사진은 방에 그대로 있어요", "Album removed from the list. Group room photos stay in the room", "アルバムを一覧から削除しました。グループの写真は部屋に残ります", "已从列表移除相册，群聊房照片仍在房里", "Đã xoá album khỏi danh sách. Ảnh phòng nhóm vẫn ở trong phòng", "Álbum quitado de la lista. Las fotos del grupo siguen en la sala"],

    /* ---------- v146 — 권역 도우미 로고 단추(가이드맨 · 판다투어 · 로투차) ---------- */
    ["지역별 자유패키지 · 카톡 상담", "Regional packages · KakaoTalk", "地域別パッケージ・カカオ相談", "各地区自由行·Kakao咨询", "Gói theo vùng · Tư vấn Kakao", "Paquetes por región · Kakao"],
    ["장가계·상하이 등 단독투어", "Private tours (Zhangjiajie, Shanghai…)", "張家界・上海などの専用ツアー", "张家界·上海等专属游", "Tour riêng (Trương Gia Giới, Thượng Hải…)", "Tours privados (Zhangjiajie, Shanghái…)"],
    ["장가계·하이난 특화", "Zhangjiajie & Hainan specialist", "張家界・海南専門", "张家界·海南专门", "Chuyên Trương Gia Giới & Hải Nam", "Especialista en Zhangjiajie y Hainan"],

    /* ---------- v166 — 출발일 → 도착일 범위 선택 달력 ---------- */
    ["도착일", "Return", "帰る日", "返回日", "Ngày về", "Regreso"],
    ["날짜 선택", "Select dates", "日付を選択", "选择日期", "Chọn ngày", "Elegir fechas"],
    ["여행 날짜", "Travel dates", "旅行の日付", "旅行日期", "Ngày chuyến đi", "Fechas del viaje"],
    ["출발일을 골라 주세요", "Pick a departure date", "出発日を選んでください", "请选择出发日", "Hãy chọn ngày đi", "Elige la fecha de salida"],
    ["도착일을 골라 주세요", "Pick a return date", "帰る日を選んでください", "请选择返回日", "Hãy chọn ngày về", "Elige la fecha de regreso"],
    ["초기화", "Reset", "リセット", "重置", "Đặt lại", "Restablecer"],
    ["적용하기", "Apply", "適用する", "应用", "Áp dụng", "Aplicar"],
    ["이전 달", "Previous month", "前の月", "上个月", "Tháng trước", "Mes anterior"],
    ["다음 달", "Next month", "次の月", "下个月", "Tháng sau", "Mes siguiente"],
    ["최대 30박 31일까지 고를 수 있어요", "You can pick up to 30 nights (31 days)", "最大30泊31日まで選べます", "最多可选30晚31天", "Có thể chọn tối đa 30 đêm 31 ngày", "Puedes elegir hasta 30 noches (31 días)"],
    ["같은 날을 다시 누르면 당일치기", "Tap the same day again for a day trip", "同じ日をもう一度押すと日帰り", "再点同一天即为一日游", "Nhấn lại cùng ngày để đi trong ngày", "Toca el mismo día otra vez para ir y volver"]
  ];

  /* ---------- 사전 만들기 ---------- */
  var MAP = {};
  LANGS.forEach(function (l, i) {
    MAP[l.id] = {};
  });
  TBL.forEach(function (row) {
    var ko = row[0];
    for (var i = 1; i < LANGS.length; i++) {
      if (row[i]) MAP[LANGS[i].id][ko] = row[i];
    }
  });

  function langObj(id) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].id === id) return LANGS[i];
    return LANGS[0];
  }
  function trim(s) {
    return String(s == null ? "" : s).replace(/^\s+|\s+$/g, "");
  }
  function keepSpace(src, out) {
    var m = String(src).match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!m) return out;
    return m[1] + out + m[3];
  }
  function fill(s, vars) {
    if (!vars) return s;
    return String(s).replace(/\{(\w+)\}/g, function (m, k) {
      return vars[k] == null ? m : String(vars[k]);
    });
  }

  /* ---------- 언어 정하기 ---------- */
  function detect() {
    var saved = "";
    try {
      saved = localStorage.getItem(LKEY) || "";
    } catch (e) {}
    if (saved && IDS.indexOf(saved) >= 0) return saved;
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || "";
    var l = String(nav).toLowerCase();
    if (l.indexOf("ko") === 0) return "ko";
    if (l.indexOf("ja") === 0) return "ja";
    if (l.indexOf("zh") === 0) return "zh";
    if (l.indexOf("vi") === 0) return "vi";
    if (l.indexOf("es") === 0) return "es";
    return "en";
  }

  var LANG = detect();

  /* ---------- 번역 ---------- */
  function t(ko, vars) {
    var s = fill(ko, vars);
    if (LANG === "ko") return s;
    var m = MAP[LANG] || null;
    if (!m) return s;
    if (m[ko]) return fill(m[ko], vars);
    return s;
  }

  var SRC = new WeakMap(); /* 글자 노드 → 원래 한국어 */
  var ASRC = new WeakMap(); /* 요소 → 원래 속성값 */
  var ATTRS = ["placeholder", "aria-label", "title"];

  function trEl(el, map) {
    if (!el || el.nodeType !== 1) return;
    if (el.hasAttribute && el.hasAttribute("data-nol10n")) return;
    var orig = ASRC.get(el);
    if (!orig) {
      orig = {};
      ASRC.set(el, orig);
    }
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      if (orig[a] == null) orig[a] = el.getAttribute(a);
      var src = orig[a];
      var out = LANG === "ko" ? src : (map && map[trim(src)]) || src;
      if (out !== el.getAttribute(a)) el.setAttribute(a, out);
    }
  }

  function apply(root) {
    root = root || document.body;
    if (!root) return;
    var map = LANG === "ko" ? null : MAP[LANG] || null;

    if (root.nodeType === 1) trEl(root, map);
    var els = root.querySelectorAll ? root.querySelectorAll("*") : [];
    for (var i = 0; i < els.length; i++) trEl(els[i], map);

    var doc = root.nodeType === 9 ? root : root.ownerDocument || document;
    if (!doc.createTreeWalker) return;
    var tw = doc.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function (n) {
          var p = n.parentNode;
          if (!p) return NodeFilter.FILTER_REJECT;
          var tag = p.nodeName;
          if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "OPTION") return NodeFilter.FILTER_REJECT;
          if (p.closest && p.closest("[data-nol10n]")) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      },
      false
    );
    var node;
    while ((node = tw.nextNode())) {
      var cur = node.nodeValue;
      if (cur == null) continue;
      var src2 = SRC.get(node);
      if (src2 == null) {
        src2 = cur;
        SRC.set(node, src2);
      }
      var key = trim(src2);
      var next = src2;
      if (LANG !== "ko" && key && map && map[key]) next = keepSpace(src2, map[key]);
      if (next !== cur) node.nodeValue = next;
    }
  }

  /* ---------- 언어 바꾸기 ---------- */
  var onChange = null;
  function setLang(id, silent) {
    if (IDS.indexOf(id) < 0) return;
    LANG = id;
    try {
      localStorage.setItem(LKEY, id);
    } catch (e) {}
    document.documentElement.lang = id;
    syncBtn();
    apply(document);
    if (onChange && !silent) {
      try {
        onChange(id);
      } catch (e) {}
    }
    apply(document);
  }

  /* ---------- 헤더 버튼 · 선택창 ---------- */
  function syncBtn() {
    var now = document.getElementById("langNow");
    if (now) now.textContent = langObj(LANG).name;
  }

  var modal = null;
  function buildModal() {
    if (modal) return modal;
    var d = document.createElement("div");
    d.className = "lang-modal";
    d.id = "langModal";
    d.hidden = true;
    var rows = LANGS.map(function (l) {
      return (
        '<button class="lang-opt' + (l.id === LANG ? " is-on" : "") + '" type="button" data-lang="' + l.id + '" role="option" aria-selected="' + (l.id === LANG) + '">' +
        '<span class="lang-cc" aria-hidden="true">' + l.cc + "</span>" +
        '<b>' + l.name + "</b><small>" + l.sub + "</small>" +
        '<i class="lang-tick" aria-hidden="true">✓</i>' +
        "</button>"
      );
    }).join("");
    d.innerHTML =
      '<div class="lang-bg" data-lang-close></div>' +
      '<div class="lang-card" role="dialog" aria-modal="true" aria-labelledby="langTitle">' +
      '<h2 id="langTitle">언어 선택</h2>' +
      '<p class="lang-lead">Choose your language · 言語 · 语言 · Ngôn ngữ · Idioma</p>' +
      '<div class="lang-list" role="listbox" data-nol10n aria-label="Language">' + rows + "</div>" +
      '<button class="lang-done" type="button" data-lang-close>닫기</button>' +
      "</div>";
    document.body.appendChild(d);
    modal = d;
    d.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-lang]");
      if (opt) {
        setLang(opt.dataset.lang);
        closeModal();
        return;
      }
      if (e.target.closest("[data-lang-close]")) closeModal();
    });
    return d;
  }
  function openModal() {
    var d = buildModal();
    var list = d.querySelector(".lang-list");
    if (list) {
      Array.prototype.slice.call(list.querySelectorAll(".lang-opt")).forEach(function (b) {
        var on = b.dataset.lang === LANG;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-selected", on);
      });
    }
    d.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    if (modal) modal.hidden = true;
    document.body.style.overflow = "";
  }

  function init() {
    document.documentElement.lang = LANG;
    // 처음 방문했을 때 고른 언어를 기억해 둔다 (다음부터는 이 언어로 시작)
    try {
      if (!localStorage.getItem(LKEY)) localStorage.setItem(LKEY, LANG);
    } catch (e) {}
    syncBtn();
    var b = document.getElementById("langBtn");
    if (b) {
      b.addEventListener("click", function () {
        if (modal && !modal.hidden) closeModal();
        else openModal();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal && !modal.hidden) closeModal();
    });
    apply(document);
    if (document.body && window.MutationObserver) {
      var pending = false;
      var mo = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        setTimeout(function () {
          pending = false;
          if (LANG === "ko") return;
          apply(document.body);
        }, 40);
      });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  window.BKI18N = {
    get lang() {
      return LANG;
    },
    get locale() {
      return langObj(LANG).loc;
    },
    langs: LANGS,
    t: t,
    apply: apply,
    setLang: setLang,
    open: openModal,
    close: closeModal,
    set onChange(fn) {
      onChange = fn;
    },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
