/* ⓒ 마영철(다온홈즈) All Rights Reserved. 본 앱 및 소스 코드의 무단 복제·변형·재배포를 금합니다. */
/* ==========================================================================
   다온홈즈 | 여순광 모든 아파트 · 서비스 워커 (PWA 설치용)
   --------------------------------------------------------------------------
   · 이 파일이 있으면 안드로이드 크롬의 "홈 화면에 추가"가 브라우저 바로가기가
     아니라 앱 로고로만 된 정식 앱(WebAPK · 주소창 없는 standalone)으로 설치된다.
   · HTML(화면 문서)과 version.json, Supabase API 같은 요청은
     캐시하지 않고 항상 네트워크에서 최신본을 받는다. (시세·메모가 옛것으로
     덮이지 않도록 하기 위함)
   · 아이콘 · manifest 같은 같은-사이트 정적 파일만 network-first로 받아
     성공했을 때만 캐시에 저장하고, 오프라인일 때만 그 캐시를 대신 보여 준다.
   · 다른 사이트(Supabase · Google Fonts 등) 요청은 서비스 워커가 가로채지 않는다.
   ========================================================================== */
var CACHE = 'daon-note-static-v2.0.0';
var CACHE_PREFIX = 'daon-note-static-';
var APP_PATH = '/daon-note/';
var OFFLINE_HTML =
  '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>오프라인</title></head>' +
  '<body style="margin:0;padding:32px 20px;font-family:sans-serif;text-align:center;color:#182230;background:#f4f6fa">' +
  '<h3 style="margin:32px 0 8px;font-size:18px">인터넷 연결을 확인해 주세요</h3>' +
  '<p style="color:#64748b;font-size:14px;line-height:1.6">연결된 뒤 새로고침하면<br>최신 실거래가와 메모를 그대로 불러옵니다.</p>' +
  '</body></html>';

self.addEventListener('install', function () {
  self.skipWaiting();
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

  // 1) 다른 사이트(Supabase API·폰트 등)는 가로채지 않는다 — 항상 최신 네트워크
  if (u.origin !== self.location.origin) return;

  // 2) 이 앱 경로(/daon-note/) 밖의 요청도 가로채지 않는다
  if (u.pathname.indexOf(APP_PATH) !== 0) return;

  // 3) version.json 은 캐시하지 않는다 — 새 버전 확인이 캐시에 가리지 않도록
  if (/version\.json$/i.test(u.pathname)) return;

  // 4) HTML(화면 문서)은 캐시하지 않고 항상 네트워크 최신본.
  //    인터넷이 끊겼을 때만 안내 화면을 대신 보여 준다.
  var isDoc =
    req.mode === 'navigate' ||
    req.destination === 'document' ||
    /\.html?$/i.test(u.pathname) ||
    u.pathname === APP_PATH ||
    u.pathname === APP_PATH + 'index.html';
  if (isDoc) {
    e.respondWith(
      fetch(req).catch(function () {
        return new Response(OFFLINE_HTML, {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      })
    );
    return;
  }

  // 4-2) 전체 단지 데이터(JSON, 버전 쿼리 포함)는 캐시 우선 — 8.3MB를 매번 다시 받지 않도록
  if (u.pathname.indexOf(APP_PATH + 'data/') === 0 && /\.json$/i.test(u.pathname)) {
    e.respondWith(
      caches.match(req).then(function (hit) {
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

  // 5) 그 밖의 정적 자산(아이콘·매니페스트·이미지)만 network-first + 오프라인 대비 캐시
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
