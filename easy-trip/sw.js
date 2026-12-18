/* ⓒ 마영철(다온홈즈) All Rights Reserved. 본 앱 및 소스 코드의 무단 복제·변형·재배포를 금합니다. */
/* ==========================================================================
   BK TRAVEL · 오프라인 열람용 서비스 워커
   --------------------------------------------------------------------------
   · network-first: 인터넷이 있으면 항상 서버의 최신 파일을 먼저 받는다.
     (그래서 새 버전 배포가 예전 캐시에 막히지 않는다)
   · 인터넷이 없을 때만 캐시에 있는 마지막 파일을 쓴다.
   · version.json 은 캐시하지 않는다 — 새 버전 확인이 캐시에 가려지면 안 된다.
   · 새 버전이 배포되면 activate 에서 예전 캐시를 지운다.
   ========================================================================== */
var CACHE = "bk-travel-v172";

self.addEventListener("install", function (e) {
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (k) {
          if (k.indexOf("bk-travel-") === 0 && k !== CACHE) return caches.delete(k);
        })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (!req || req.method !== "GET") return;
  var u;
  try { u = new URL(req.url); } catch (err) { return; }
  if (u.origin !== self.location.origin) return;
  if (/version\.json$/.test(u.pathname)) return;
  if (u.pathname.indexOf("/easy-trip/") < 0 && !/\/easy-trip$/.test(u.pathname)) return;

  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type !== "opaque") {
        var cp = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") {
          return caches.match(new URL("./index.html", self.location.href).href).then(function (p) {
            return p || new Response("오프라인이라 저장된 화면이 없어요.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
          });
        }
        return new Response("", { status: 504 });
      });
    })
  );
});
