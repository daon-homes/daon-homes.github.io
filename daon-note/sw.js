/* ⓒ 마영철(다온홈즈) All Rights Reserved. 본 앱 및 소스 코드의 무단 복제·변형·재배포를 금합니다. */
/* ==========================================================================
   다온홈즈 | 여순광 모든 아파트 · 서비스 워커 (PWA 설치용) v2.7.21
   --------------------------------------------------------------------------
   · 이 파일이 있으면 안드로이드 크롬의 "홈 화면에 추가"가 브라우저 바로가기가
     아니라 앱 로고로만 된 정식 앱(WebAPK · 주소창 없는 standalone)으로 설치된다.
   · HTML(화면 문서)은 항상 네트워크에서 최신본을 받는다. 다만 네트워크가
     실패했을 때는(오프라인·일시 오류) 방금까지 정상으로 받아 둔 앱 화면을
     대신 보여 주고, 그마저 없을 때만 오프라인 안내 화면을 보여 준다.
   · v2.1.0: 첫 설치(activate) 때 앱 화면을 미리 한 번 받아 두어, 첫 접속 직후
     네비게이션이 잠깐 실패해도 곧바로 오프라인 안내 화면으로 빠지지 않게 했다.
   · 아이콘 · manifest · 평면도 이미지 같은 같은-사이트 정적 파일은
     network-first로 받아 성공했을 때만 캐시에 저장하고, 오프라인일 때만 그
     캐시를 대신 보여 준다.
   · 전체 단지 데이터(data/*.json)는 캐시 우선 — 8MB가 넘는 JSON을 매번 다시
     받지 않는다.
   · v2.5.0: 새 아파트 공식 데이터(data/new-apts.json)는 설치 시 미리 받아
     선캐시(precache)해 두고, 오프라인에서도 새 아파트 탭이 그대로 열린다.
   · v2.5.1: 홈 화면 정리(위쪽 지역 칩 삭제 · 최근 확인된 실거래 [여수][순천][광양]) —
     화면만 바뀌고 캐시 규칙은 그대로이며, 캐시 이름을 v2.5.1로 올려 새 화면을 바로 받는다.
   · v2.5.2: 홈 화면 심플 정리(가운데 4개 퀵메뉴 삭제 · 실거래 비교 링크를 '최근 확인된 실거래'
     헤더 우측으로 이동).
   · v2.5.3: 전체 화면 중복·군더더기 대청소(실거래 평형·타입 표기에서 '84㎡ 타입' 중복 제거 ·
     단지 찾기/실거래 비교 상단 장황한 안내문 삭제 · 새 아파트 합계 중복 삭제 · 도구 부제 중복 삭제 ·
     맞춤 추천·단지 상세 안내문 슬림화 · '1년 최고가 대비' 표기) — 캐시 이름을 v2.5.3으로 올려 새 화면을 바로 받는다.
   · v2.5.4: 실거래 비교를 '진짜 같은 평형'끼리만 — 전용면적 ±1.5㎡ 대신 공개 평형표(floorPlans)의
     같은 평형 그룹(pyeong 동일, 없으면 ±0.5㎡)으로 묶고, 카드 안 평형 선택 칩으로 같은 단지의
     다른 평형을 바로 전환 — 캐시 이름을 v2.5.4로 올려 새 화면을 바로 받는다.
   · v2.5.5: 실거래 비교 화면 상단에 아파트 단지명·동네 검색란 추가(띄어쓰기 무시·부분 일치·초성 검색 ·
     도시·평형 필터와 함께 실시간 필터 · 0건 안내와 필터 초기화 버튼) — 캐시 이름을 v2.5.5로 올려 새 화면을 바로 받는다.
   · v2.5.6: 매매·자금 계산기 심플화 — 매수 시나리오(본 집값·대출금·대출 금리·상환 기간 → 실투자금·1달/1년 원리금·LTV),
     매도 시나리오(매도가·남은 대출금·세입자 보증금·중개보수·매도 비용 → 예상 실수령액) — 캐시 이름을 v2.5.6으로 올려 새 화면을 바로 받는다.
   · v2.5.7: 매수 시나리오에 '실투자금 (만원)' 칸을 대출금 바로 뒤에 추가 — 본 집값·대출금 ↔ 실투자금 양방향 자동 계산
     (실투자금을 직접 고치면 대출금을 역산해 1달/1년 원리금·LTV 즉시 갱신) — 캐시 이름을 v2.5.7으로 올려 새 화면을 바로 받는다.
   · v2.6.0: 홈 첫 화면에 '여순광 아파트 시장 대시보드' 추가(전체/여수/순천/광양 도시 전환 · 총 단지수·전체 세대수 ·
     최근 1년 매매·전월세 실거래 · 미분양·입주 예정·신축 예정 · 타입(평형)별 세대수 분포) — 캐시 이름을 v2.6.0으로 올려 새 화면을 바로 받는다.
   · v2.6.1: 홈 화면 상단 세그먼트 탭 — [시장 대시보드](기본 홈 메인) · [여순광 지도](크게 보이는 지도 · 일반/위성 · 2D/3D · 전체 지도) · [최근 실거래]로 분리,
     지도는 보이는 탭에서 크기를 다시 계산(invalidateSize/resize) — 캐시 이름을 v2.6.1으로 올려 새 화면을 바로 받는다.
   · v2.6.2: 단지 찾기 > 목록 심플화 — 상단 2줄(보기 세그먼트 · 도시 칩+검색+[필터]) · 평형/생활권/정렬은 [필터] 패널로 접기(적용 필터는 1줄 배지),
     가나다 초성 빠른 찾기 1줄, 평형 필터를 10·20·30·40평대+로, 정렬 가나다순·거래많은순·높은가격순·낮은가격순 — 캐시 이름을 v2.6.2로 올려 새 화면을 바로 받는다.
   · v2.6.3: 같은 화면 안 항목(매매·전세·월세 탭 · 평형 타입 · 배치도 3D/위성/도면 · 대시보드 지역/생애주기 탭 · 단지 찾기 필터 · 도구 탭/시나리오)을 눌러도
     스크롤이 맨 위로 튀지 않고 보던 위치를 1px도 바꾸지 않는다(실거래 섹션 부분 갱신 · 재렌더 전후 scrollTop 복원 · history.scrollRestoration manual).
     홈 화면 최상단 검색란 삭제([시장 대시보드 | 여순광 지도 | 최근 실거래] 탭이 헤더 바로 아래로) — 캐시 이름을 v2.6.3으로 올려 새 화면을 바로 받는다.
   · v2.7.0: 시장 대시보드에 최근 12개월 월별 거래 추이(거래 건수 막대 + 평균 매매가 꺾은선, 도시 칩 연동 · 달을 누르면 요약)와
     주담대 기준금리(2026.12 기준 · 매수 시나리오 대출 계산기로 이동) · 여수·순천·광양 주요 개발 호재(도시 칩 연동) 카드를 추가 — 캐시 이름을 v2.7.0으로 올려 새 화면을 바로 받는다.
   · v2.7.1: 맞춤 추천 — 1. 지역 바로 아래에 원터치 금액대 구간 버튼(전체 · 1억 이하 · 1~2억 · 2~3억 · 3~4억 · 4억+)을 넣어
     지역과 금액대 버튼만 눌러도 최소~최대 입력칸이 자동으로 채워지고 추천 아파트 목록이 즉시 갱신(스크롤 유지),
     추천 결과 상단에 '지역 · 금액대 · 조건 맞는 아파트 N곳' 요약 표시 — 캐시 이름을 v2.7.1로 올려 새 화면을 바로 받는다.
   · v2.7.2: 맞춤 추천 금액대 버튼을 5천만 원 단위 + 4억 이상 1억 단위 총 14개(전체 · 5천 이하 · 5천~1억 · 1억~1.5억 ·
     1.5억~2억 · 2억~2.5억 · 2.5억~3억 · 3억~3.5억 · 3.5억~4억 · 4~5억 · 5~6억 · 6~7억 · 7~8억 · 8억+)로 세분화하고
     좁은 화면은 4열 그리드로 정렬, 아래 '5. 금액대' 입력 카드를 삭제해 [검색하기]·[조건 초기화]를 4. 방향 카드 아래로 옮김.
     하단 6번째 탭 라벨 '도구' → '매물등록'으로 변경(서브탭 매매·자금 계산기 · 현장 임장 노트 · 매물 등록 유지),
     목록 카드·단지 상세 상단의 찜 별(☆/★)에 평소 은은한 반짝임 + 찜 켤 때 골드 팝·스파클 애니메이션 추가 —
     캐시 이름을 v2.7.2로 올려 새 화면을 바로 받는다.
   · v2.7.3: 평면도가 비어 있던 단지 14곳(여수 한신·금성휴먼터치빌·주공3단지·죽림휴먼시아 1·2단지·웅천포레스트부영2단지·우평 원더라움 더힐, 순천 청미래1차·골드클래스·선평빛찬들·가곡 영무예다음, 광양 수하임1차·계원·초원아파트) 27장 평면도를 새로 넣었다 —
     캐시 이름을 v2.7.3으로 올려 새 화면을 바로 받는다.
   · v2.7.4: 매매·자금 계산기 > 매수 시나리오 — 최종 결과 카드(실투자금·원리금·대출금/LTV·총 매수 비용)를 위로 올리고
     '부대비용 직접 입력'을 그 아래로 내렸다. 1달·1년 원리금 박스를 딥 네이비·블루 그라데이션 + 골드 포인트 강조 카드로 바꾸고
     평소 은은한 광택·숨쉬기 애니메이션, 금액·금리·기간 입력 시 톡 튀는(pop) 애니메이션(prefers-reduced-motion 대응).
     단지 상세 ① 단지배치도 · 전체 화면 3D 지도에 '🚁 3D 드론 투어'(하늘에서 360° 자동 회전·비행, 다시 누르거나 지도 터치 시 정지) 추가.
     실제 유튜브 드론·임장 영상 192개 단지 278개 영상(data/drone-videos.json 선캐시)을 상세 '실제 드론 · 임장 영상' 카드 + 인앱 유튜브 플레이어로 연결 —
     캐시 이름을 v2.7.4로 올려 새 화면을 바로 받는다.
   · v2.7.5: 매매·자금 계산기 > 매수 시나리오 — 결과 카드 4칸 순서를 바꿔 위 행에 '대출금 · LTV | 총 매수 비용',
     아래 행(밑)에 '1달 원리금 | 1년 원리금' 딥 네이비·골드 강조 카드(광택·숨쉬기·팝 애니메이션 유지)를 배치.
     매물등록 탭 상단 서브탭 순서를 [현장 임장 노트] | [매물 등록] | [매매·자금 계산기]로 변경.
     매도 시나리오에 양도소득세(지방소득세 포함) 간이 계산 추가 — 매수가(취득가액) 입력 + 보유·주택 구분 칩
     (1주택 비과세 · 일반 과세 2년↑ · 1~2년 보유 60% · 1년 미만 70%) → 양도차익·공제·세율 근거 표시,
     예상 실수령액 = 매도가 − 대출금 − 보증금 − 중개보수·매도 비용 − 예상 양도세 —
     캐시 이름을 v2.7.5로 올려 새 화면을 바로 받는다.
   · v2.7.6: 매매·자금 계산기 > 매도 시나리오 — 양도소득세 전 항목 상세 개편(현재 보유 주택 수 1주택·일시적 2주택·2주택·3주택 이상 ·
     지역 구분 비조정/조정대상 · 보유 기간 · 거주 기간 · 필요경비(선택) 입력 → 장기보유특별공제 % 실시간 표시 · 양도세 12단계 계산 내역표 ·
     2026년 소득세법 기준). 단지 찾기 상단에 드론뷰 토글 필터(유튜브 드론·임장 영상이 있는 192개 단지만) + 목록 카드 드론뷰 배지 —
     캐시 이름을 v2.7.6으로 올려 새 화면을 바로 받는다.
   · v2.7.7: 드론뷰 영상 항목 삭제 — 단지 찾기 드론뷰 토글·카드 배지 · 상세 '실제 드론 · 임장 영상' 카드 · 인앱 유튜브 플레이어 모달 ·
     data/drone-videos.json 선캐시를 제거했다(3D 단지 지도의 3D 드론 투어는 유지). 매물 등록(접수) 개편 — 홈 시장 대시보드 매물 접수 배너 ·
     하단 매물등록 탭 기본 서브탭 = 매물 등록 · 상세 매물 정보(평형·층·방향·입주일·옵션 칩·접수자 성함/연락처) + 사진(최대 5장)·영상 첨부 +
     관리자(PIN 0707) 승인 패널에서 사진·상세 확인 — 캐시 이름을 v2.7.7로 올려 새 화면을 바로 받는다.
   · v2.7.8: 깨진 사진·저화질 도면 정비(단지배치도 204개 로컬 data/layouts 저장 + 저해상도 업스케일 · 평면도 32장 업스케일 · 이미지 onerror 폴백 ·
     도면 전체 화면 확대/축소·핀치 개선) · 홈 [여순광 지도]를 상세보기 위성·3D 스타일로 통일 + 단지 경계선·아파트명·동 번호 라벨 ·
     '네이버 부동산에서 단지 보기' 버튼 숨김 · 단지 찾기 [목록|실거래 비교|지도] 서브탭/실거래 비교 삭제 · 지번 숫자 단지명 2곳 실제 이름으로 변경 — 캐시 이름을 v2.7.8로 올려 새 화면을 바로 받는다.
   · v2.7.9: 지도 위성 타일을 라벨 없는 순수 위성(lyrs=s)으로 바꿔 저수지·'제' 등 구글 기본 지명이 보이지 않게 하고,
     그 위에 여수시·순천시·광양시와 읍·면·동 행정구역 라벨을 앱이 직접 올린다(홈 여순광 지도·단지 상세 3D·위성 지도 공통) — 캐시 이름을 v2.7.9로 올려 새 화면을 바로 받는다.
   · v2.7.10: 지도를 도시별 고유 색으로 구분 — 여수 오션 블루(#0284C7/#0EA5E9) · 순천 에메랄드 그린(#059669/#10B981) ·
     광양 웜 앰버(#EA580C/#F97316) — 시 배지 · 읍면동 색 점 · 아파트 묶음 원(대표 도시) · 개별 핀 · 단지 경계선(3D/위성) 공통,
     전체 뷰에서 시 배지가 묶음 원 숫자를 가리지 않게 위/옆으로 비켜 배치 + 지도 하단 도시 색 범례 — 캐시 이름을 v2.7.10으로 올려 새 화면을 바로 받는다.
   · v2.7.11: 내 조건 맞춤 추천 추가 — 거래유형(매매/전세/월세) · 지역 · 예산 · 평수 · 선호 포인트(최대 2개)를
     버튼으로 고르면 탑재된 469개 단지 실거래·전월세·K-apt 자료로 TOP 5를 즉시 추천 (홈·맞춤 추천 상단 진입 카드,
     카드 누르면 단지 상세로 이동) — 캐시 이름을 v2.7.11으로 올려 새 화면을 바로 받는다.
   · v2.7.12: 여순광 중개사 공동중개 매물장 추가 — 매물등록 탭 서브탭 '공동중개 매물장' (매물 등록 화면 상단 진입 배너),
     공인중개사무소 공동중개 매물 등록(지역·단지명 469개 선택/검색·거래유형·동/층·면적(평)·희망가·공동중개 여부·수수료 배분·중개사 정보·특이사항·사진),
     지역·거래유형 필터 목록 + 상세(담당 중개사 전화 tel: · 문의 내용 복사 · 네이버 부동산 단지 링크 · 관리자 PIN 0707 삭제),
     state.brokers 로 Supabase 공용 DB(DAON_MARKET_NOTE_STATE 행) 실시간 공유 — 캐시 이름을 v2.7.12로 올려 새 화면을 바로 받는다.
   · v2.7.13: 하단 내비게이션의 [맞춤 추천] 탭과 옛 4단계 맞춤 추천 화면(#screen-reco) 삭제 —
     하단 탭 5개(홈 · 단지 찾기 · 새 아파트 · 찜 · 매물등록), 맞춤 추천은 홈 최상단 [내 조건 맞춤 추천] 카드 → 시트 하나로 통일
     (내 조건 맞춤 추천 결과 TOP 5 → TOP 10) — 캐시 이름을 v2.7.13으로 올려 새 화면을 바로 받는다.
   · v2.7.15: 단지 상세 맨 위에 '실수요 핵심 3가지' 추가 — ① 주요 거점 출퇴근(광양제철소·광양국가산단·여수국가산단·율촌산단·세풍산단·
     순천 신대지구·순천시청·여수시청 중 가까운 4곳, 차량 약 N분) ② 주차 여유도 등급·세대당 주차대수(여유/보통/혼잡) ③ 최근 1년
     최고가 대비 현재가 위치(게이지, 거래 2건 미만은 거래 건수 부족) — 캐시 이름을 v2.7.15로 올려 새 화면을 바로 받는다.
   · v2.7.16: 앱 설치 + 방문자 정보 등록 후 정보 공개 게이트 — 일반 웹 브라우저에는 안드로이드 APK 다운로드·
     홈 화면 앱 추가(PWA) 안내를, 앱 실행(standalone·WebView·APK·TWA)에는 방문자 정보 등록(이름·전화번호·
     거주지 여수/순천/광양·개인정보 수집·이용 동의)을 먼저 받고, 등록 완료(localStorage + Supabase state.appUsers) 전에는
     아파트 정보를 가린다. 관리자(PIN 0707)는 게이트 하단 버튼으로 즉시 통과하고 매물등록 탭에서 등록 고객 현황을 본다 —
     캐시 이름을 v2.7.16으로 올려 새 화면을 바로 받는다.
   · v2.7.17: 홈 최상단 '내 조건 맞춤 추천' 카드 삭제 → 단지 찾기 3단 세그먼트 [단지 목록 | 여순광 지도 | 맞춤 추천]
     (맞춤 추천 = 기존 내 조건 맞춤 추천 로직을 단지 찾기 안 인라인 패널로 이동) · 전체 532개 단지 상세에
     '다온홈즈 문의' 카드(#secContact — ☎ 1666-2553 · 📅 상담·방문예약 신청, 이미 등록된 이름·전화번호 자동 채움 ·
     분양 단지 #secSale 중복 버튼 제거) · 지역별 협력부동산 state.partnerBrokers(관리자 PIN 0707 관리, 단지 상세
     문의 카드 안 지역 협력부동산 📞 바로 전화 · 📅 공동 상담 신청, 예약 내역 partnerOffice) · 새 아파트 48개 카드
     전부 단지 상세 보기 + 📅 다온홈즈 방문예약 연결 — 캐시 이름을 v2.7.17로 올려 새 화면을 바로 받는다.
   · v2.7.18: 단지 구획선(경계) 정제 — 단지에 잘못 묶인 다른 이름의 건물(예: 경도비전지에이그린웰의 '화인빌라')과
     도로 건너 고립한 건물을 buildings-3d.json 에서 제외(이름 불일치 130동 · 공간 이상치 88동, 372→361개 단지) +
     화면 그리기 직전에도 이름 규칙으로 한 번 더 거름 · 새 아파트 서브탭 4개 [분양 예정 | 미분양 | 입주 예정 | 신축 예정]
     (분양 예정 기본 탭 — 예정 세대수 · 사업 단계 · 분양/입주 예정 시기 · 단지 상세 보기 · 📅 다온홈즈 방문예약 · 사전 알림 신청)
     — 캐시 이름을 v2.7.18로 올려 새 화면을 바로 받는다.
   · v2.7.19: 방문자 정보 등록 게이트가 등록 뒤에도 다시 뜨던 문제 수정 — 등록 완료(및 관리자 PIN 통과) 시
     localStorage(daonNoteAppUser_v1 · daonNoteGateAdmin_v1) + 쿠키(같은 이름 · max-age 1년 · path=/ · SameSite=Lax) +
     IndexedDB(daonNotePersist DB / gate_pass) 3곳에 동시 저장, 앱 시작 시 localStorage 가 비어도 쿠키(동기 · 첫 프레임부터
     깜빡임 없음)와 IndexedDB(비동기)에서 자동 복원해 게이트를 띄우지 않는다. 게이트 하단 '이미 등록하셨나요?
     전화번호로 1초 확인' 토글로 기존 등록자(기기 변경 · 캐시 삭제 · APK↔PWA 전환 · Supabase state.appUsers 등록자)가
     전화번호만으로 바로 통과 + 3중 영구 저장 — 캐시 이름을 v2.7.19로 올려 새 화면을 바로 받는다.
   · v2.7.20: 단지 찾기 3단 세그먼트 가운데 라벨 '여순광 지도' → '지도에서 단지 찾기'로 변경 —
     [단지 목록 | 지도에서 단지 찾기 | 맞춤 추천] 이 320px 좁은 화면에서도 한 줄에 잘림 없이 들어가도록
     세그먼트 버튼을 내용 폭 기준(flex:1 1 auto)으로 나누고 글자 간격·패딩 미세 조정 · 새 아파트 4개 탭
     [분양 예정 | 미분양 | 입주 예정 | 신축 예정] 마다 상단 요약 카드와 소식 박스를 전용 데이터로 분리
     (미분양=전남 미분양 현황 430·634·496·1,560세대 / 입주 예정=11개 단지 도시별 단지 수·공급세대 합계 /
     신축 예정=18개 사업 여수 7·순천 8·광양 3·12,610세대 / 분양 예정=10개 사업 6,353세대, 탭별 소식만 표시) —
     캐시 이름을 v2.7.20-d20261223b 로 올려 새 화면을 바로 받는다.
   · v2.7.21: 헤더 오른쪽 [🔄 새로고침] 버튼(모든 사용자) 추가 + [⚙ 데이터] 버튼은 관리자(PIN) 인증 기기 전용으로 숨김 —
     새로고침 버튼을 누르면 reg.update() · 대기 SW SKIP_WAITING 메시지 · Supabase pullOnce() · 캐시 비우기 뒤
     캐시 우회(_r 타임스탬프) 최신 페이지로 다시 연다(등록 게이트 3중 저장 · 관리자 상태 유지) —
     캐시 이름을 v2.7.21-d20261223 로 올려 새 화면을 바로 받는다.
   · 다른 사이트(Supabase · Google Fonts · jsDelivr 미러 등) 요청은 서비스
     워커가 가로채지 않는다 — 항상 최신 네트워크.
   ========================================================================== */
var CACHE = 'daon-note-static-v2.7.21-d20261223';
var SW_VERSION = '2.7.21';
var CACHE_PREFIX = 'daon-note-static-';
var APP_PATH = '/daon-note/';
var SHELL_KEY = APP_PATH + '__shell__';
var PRECACHE = [APP_PATH + 'data/new-apts.json?v=' + SW_VERSION];
var OFFLINE_HTML =
  '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>오프라인</title></head>' +
  '<body style="margin:0;padding:32px 20px;font-family:sans-serif;text-align:center;color:#0F172A;background:#F5F7FA">' +
  '<h3 style="margin:32px 0 8px;font-size:18px">인터넷 연결을 확인해 주세요</h3>' +
  '<p style="color:#64748b;font-size:14px;line-height:1.6">연결된 뒤 새로고침하면<br>최신 실거래가와 메모를 그대로 불러옵니다.</p>' +
  '</body></html>';

function saveShell(res){
  try {
    if (!res || !res.ok || res.type !== 'basic') return Promise.resolve();
    var cp = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(new Request(SHELL_KEY), cp); }).catch(function () {});
  } catch (e) { return Promise.resolve(); }
}
function loadShell(){
  return caches.open(CACHE).then(function (c) {
    return c.match(new Request(SHELL_KEY)).then(function (hit) {
      return hit || c.match(APP_PATH + 'index.html');
    });
  }).catch(function () { return null; });
}

function precache(){
  return caches.open(CACHE).then(function (c) {
    return Promise.all(PRECACHE.map(function (url) {
      return fetch(new Request(url, { cache: 'no-cache' }))
        .then(function (res) {
          if (res && res.ok && res.type === 'basic') return c.put(new Request(url), res);
        })
        .catch(function () {});
    }));
  }).catch(function () {});
}

self.addEventListener('message', function (e) {
  /* v2.7.21: 헤더 [새로고침] — 대기 중인 새 서비스 워커를 기다리지 않고 바로 활성화 */
  if (e && e.data && e.data.type === 'SKIP_WAITING') {
    try { self.skipWaiting(); } catch (err) {}
  }
});

self.addEventListener('install', function (e) {
  e.waitUntil(
    fetch(APP_PATH, { cache: 'no-store' })
      .then(function (res) { return saveShell(res).then(function () { return res; }); })
      .catch(function () {})
      .then(function () { return precache(); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (k) {
          if (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE) return caches.delete(k);
          return Promise.resolve();
        })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (!req || req.method !== 'GET') return;

  var u;
  try { u = new URL(req.url); } catch (err) { return; }

  // 1) 다른 사이트(Supabase API·폰트·jsDelivr 미러 등)는 가로채지 않는다 — 항상 최신 네트워크
  if (u.origin !== self.location.origin) return;

  // 2) 이 앱 경로(/daon-note/) 밖의 요청도 가로채지 않는다
  if (u.pathname.indexOf(APP_PATH) !== 0) return;

  // 3) version.json 은 캐시하지 않는다 — 새 버전 확인이 캐시에 가리지 않도록
  if (/version\.json$/i.test(u.pathname)) return;

  // 4) HTML(화면 문서)은 캐시하지 않고 항상 네트워크 최신본.
  //    네트워크 실패(또는 5xx)일 때만 마지막 정상 화면 → 오프라인 안내 순서로 대신 보여 준다.
  var isDoc =
    req.mode === 'navigate' ||
    req.destination === 'document' ||
    /\.html?$/i.test(u.pathname) ||
    u.pathname === APP_PATH ||
    u.pathname === APP_PATH + 'index.html';
  if (isDoc) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          saveShell(res);
          return res;
        }
        // 5xx 등 정상이 아닌 응답 → 저장해 둔 앱 화면이 있으면 그걸 보여 주고, 없으면 응답 그대로
        return loadShell().then(function (hit) { return hit || res; });
      }).catch(function () {
        return loadShell().then(function (hit) {
          if (hit) return hit;
          return new Response(OFFLINE_HTML, {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        });
      })
    );
    return;
  }

  // 4-2) 전체 단지 데이터(data/*.json)와 3D 건물 데이터(buildings-3d.json)는 캐시 우선
  //      — 8.3MB·1MB JSON을 매번 다시 받지 않도록
  if ((u.pathname.indexOf(APP_PATH + 'data/') === 0 && /\.json$/i.test(u.pathname)) ||
      u.pathname === APP_PATH + 'buildings-3d.json') {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            var cp = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, cp); }).catch(function () {});
          }
          return res;
        });
      })
    );
    return;
  }

  // 5) 그 밖의 정적 자산(아이콘·매니페스트·평면도 이미지)만 network-first + 오프라인 대비 캐시
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var cp = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || new Response('', { status: 504, statusText: 'Offline' });
      });
    })
  );
});
