/* ==========================================================================
   BK TRAVEL · 👥 모임방 (room.js)
   --------------------------------------------------------------------------
   한 방에서 같이 쓰는 것
     ① 💬 단체 대화방   ② ⏰ 시간 계획표   ③ 📸 단체 앨범   ④ ✅ 같이 체크
     (✅ 같이 체크는 맨 끝 — 필요한 준비물만 골라서 등록한다)
   저장 방식
     · 기본: 이 폰에만 저장 (localStorage + 사진은 IndexedDB)  → '내 폰 미리보기 모드'
     · 공용 저장소(Supabase)를 연결하면: 모든 폰에서 4초마다 새로 고쳐 함께 봄 → '실시간 공유 중'
   ========================================================================== */
(function () {
  "use strict";

  /* ==========================================================================
     0. 공용 저장소 기본값
     --------------------------------------------------------------------------
     아래 두 칸만 채우면, 이 사이트를 여는 모든 폰이 따로 설정할 필요 없이
     바로 실시간 공유가 켜집니다. (비워 두면 '내 폰 미리보기 모드'로 동작)
     Supabase 프로젝트를 만든 뒤 [방 설정 → 공용 저장소]에 넣어도 됩니다.
     ========================================================================== */
  var SB_DEFAULT = {
    url: "https://oqzutbnktgqsfunapanu.supabase.co",
    key: "sb_publishable_Y96Wvi8Wom6BHNKGd4idnQ_rDImlVyK",
  };

  var CFG_KEY = "bkRoom.cfg.v1";
  var ID_KEY = "bkRoom.client.v1";
  var NICK_KEY = "bkRoom.nick.v1";
  var ROOMS_KEY = "bkRoom.rooms.v1";
  var CUR_KEY = "bkRoom.cur.v1";
  var UI_KEY = "bkRoom.ui.v1";
  var PHOTOS_KEY = "bkRoom.photos.v1"; // IndexedDB를 못 쓸 때만 쓰는 예비 저장소

  var SQL = [
    "-- BK TRAVEL 모임방 · Supabase SQL Editor에 붙여넣고 RUN 한 번만 누르면 돼요.",
    "create table if not exists public.bk_rooms (",
    "  code text primary key,",
    "  data jsonb not null default '{}'::jsonb,",
    "  updated_at timestamptz not null default now()",
    ");",
    "",
    "alter table public.bk_rooms enable row level security;",
    "",
    "drop policy if exists bk_rooms_all on public.bk_rooms;",
    "create policy bk_rooms_all on public.bk_rooms",
    "  for all using (true) with check (true);",
    "",
    "insert into storage.buckets (id, name, public)",
    "values ('bk-photos', 'bk-photos', true)",
    "on conflict (id) do update set public = true;",
    "",
    "drop policy if exists bk_photos_read on storage.objects;",
    "create policy bk_photos_read on storage.objects",
    "  for select using (bucket_id = 'bk-photos');",
    "",
    "drop policy if exists bk_photos_write on storage.objects;",
    "create policy bk_photos_write on storage.objects",
    "  for insert with check (bucket_id = 'bk-photos');",
    "",
    "drop policy if exists bk_photos_update on storage.objects;",
    "create policy bk_photos_update on storage.objects",
    "  for update using (bucket_id = 'bk-photos');",
  ].join("\n");

  /* ---------------------------------------------------------------- 도구 */
  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function now() {
    return Date.now();
  }
  function uid(p) {
    return (p || "") + now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function pad2(n) {
    return n < 10 ? "0" + n : "" + n;
  }
  function fmtTime(ms) {
    var d = new Date(ms);
    var h = d.getHours();
    var ap = h < 12 ? "오전" : "오후";
    var h12 = h % 12 || 12;
    return ap + " " + h12 + ":" + pad2(d.getMinutes());
  }
  function fmtDay(ms) {
    var d = new Date(ms);
    return d.getMonth() + 1 + "/" + d.getDate();
  }
  function toast(msg) {
    if (window.BKROOM_BRIDGE && window.BKROOM_BRIDGE.toast) return window.BKROOM_BRIDGE.toast(msg);
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    setTimeout(function () {
      el.classList.remove("is-on");
    }, 2600);
  }

  /* localStorage가 막혀 있어도 화면은 그대로 쓸 수 있게 */
  var memStore = {};
  function lsGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return memStore[k] == null ? null : memStore[k];
    }
  }
  function lsSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      memStore[k] = v;
    }
  }
  function readJSON(k, def) {
    try {
      var raw = lsGet(k);
      if (!raw) return def;
      var o = JSON.parse(raw);
      return o == null ? def : o;
    } catch (e) {
      return def;
    }
  }
  function writeJSON(k, v) {
    try {
      lsSet(k, JSON.stringify(v));
    } catch (e) {}
  }

  function copy(text, label) {
    var done = function () {
      toast((label || "복사") + "했어요");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      document.execCommand("copy");
      document.body.removeChild(ta);
      done();
    } catch (e) {
      toast("복사가 안 됐어요. 길게 눌러 직접 복사해 주세요");
    }
  }

  /* ------------------------------------------------------------ 내 신분 */
  function clientId() {
    var v = lsGet(ID_KEY);
    if (!v) {
      v = uid("c");
      lsSet(ID_KEY, v);
    }
    return v;
  }
  function savedNick() {
    return lsGet(NICK_KEY) || "";
  }

  /* ---------------------------------------------------- 사진 저장(IndexedDB) */
  var PhotoStore = {
    db: null,
    broken: false,
    open: function () {
      var self = this;
      if (self.db) return Promise.resolve(self.db);
      if (self.broken || !window.indexedDB) {
        self.broken = true;
        return Promise.reject(new Error("no_idb"));
      }
      return new Promise(function (res, rej) {
        var r = indexedDB.open("bkroom", 1);
        r.onupgradeneeded = function () {
          if (!r.result.objectStoreNames.contains("photos")) r.result.createObjectStore("photos");
        };
        r.onsuccess = function () {
          self.db = r.result;
          res(self.db);
        };
        r.onerror = function () {
          self.broken = true;
          rej(r.error || new Error("idb"));
        };
      });
    },
    put: function (id, dataUrl) {
      var self = this;
      return self
        .open()
        .then(function (db) {
          return new Promise(function (res, rej) {
            var tx = db.transaction("photos", "readwrite");
            tx.objectStore("photos").put(dataUrl, id);
            tx.oncomplete = function () {
              res(true);
            };
            tx.onerror = function () {
              rej(tx.error);
            };
          });
        })
        .catch(function () {
          var all = readJSON(PHOTOS_KEY, {});
          all[id] = dataUrl;
          writeJSON(PHOTOS_KEY, all);
          return false;
        });
    },
    get: function (id) {
      var self = this;
      return self
        .open()
        .then(function (db) {
          return new Promise(function (res) {
            var tx = db.transaction("photos", "readonly");
            var rq = tx.objectStore("photos").get(id);
            rq.onsuccess = function () {
              res(rq.result || "");
            };
            rq.onerror = function () {
              res("");
            };
          });
        })
        .catch(function () {
          var all = readJSON(PHOTOS_KEY, {});
          return all[id] || "";
        });
    },
    del: function (id) {
      var self = this;
      return self
        .open()
        .then(function (db) {
          return new Promise(function (res) {
            var tx = db.transaction("photos", "readwrite");
            tx.objectStore("photos").delete(id);
            tx.oncomplete = function () {
              res(true);
            };
            tx.onerror = function () {
              res(false);
            };
          });
        })
        .catch(function () {
          var all = readJSON(PHOTOS_KEY, {});
          delete all[id];
          writeJSON(PHOTOS_KEY, all);
          return false;
        });
    },
  };

  /* ====================================================== 내 기기 추억 앨범
     여행(모임방)에 사진이 올라오면 그 방 이름·코드·일수와 사진 정보(시간·장소·
     위치·메모)를 여행별 사진첩으로 내 폰에 자동으로 모아 둔다.
     · 목록: localStorage  bkTravel.memories.v1
     · 사진 원본: IndexedDB bktravel-mem > photos (사진 id로 저장)
     방에서 나가도 이 사진첩은 지워지지 않는다.
     ====================================================================== */
  var MEM_KEY = "bkTravel.memories.v1";

  var MemPhoto = {
    db: null,
    broken: false,
    open: function () {
      var self = this;
      if (self.db) return Promise.resolve(self.db);
      if (self.broken || !window.indexedDB) {
        self.broken = true;
        return Promise.reject(new Error("no_idb"));
      }
      return new Promise(function (res, rej) {
        var r = indexedDB.open("bktravel-mem", 1);
        r.onupgradeneeded = function () {
          if (!r.result.objectStoreNames.contains("photos")) r.result.createObjectStore("photos");
        };
        r.onsuccess = function () {
          self.db = r.result;
          res(self.db);
        };
        r.onerror = function () {
          self.broken = true;
          rej(r.error || new Error("idb"));
        };
      });
    },
    put: function (id, dataUrl) {
      var self = this;
      return self.open().then(function (db) {
        return new Promise(function (res, rej) {
          var tx = db.transaction("photos", "readwrite");
          tx.objectStore("photos").put(dataUrl, id);
          tx.oncomplete = function () {
            res(true);
          };
          tx.onerror = function () {
            rej(tx.error);
          };
        });
      });
    },
    get: function (id) {
      var self = this;
      return self.open().then(function (db) {
        return new Promise(function (res) {
          var tx = db.transaction("photos", "readonly");
          var rq = tx.objectStore("photos").get(id);
          rq.onsuccess = function () {
            res(rq.result || "");
          };
          rq.onerror = function () {
            res("");
          };
        });
      });
    },
    del: function (id) {
      var self = this;
      return self.open()
        .then(function (db) {
          return new Promise(function (res) {
            var tx = db.transaction("photos", "readwrite");
            tx.objectStore("photos").delete(id);
            tx.oncomplete = function () {
              res(true);
            };
            tx.onerror = function () {
              res(false);
            };
          });
        })
        .catch(function () {
          return false;
        });
    },
  };

  function memories() {
    var l = readJSON(MEM_KEY, []);
    return Array.isArray(l) ? l : [];
  }
  function saveMemories(l) {
    writeJSON(MEM_KEY, l);
  }
  function memTrip(l, code) {
    for (var i = 0; i < l.length; i++) {
      if (l[i] && l[i].code === code) return l[i];
    }
    return null;
  }
  function memSpan(trip) {
    var ts = (trip.photos || [])
      .map(function (p) {
        return p.takenAt || p.at || 0;
      })
      .filter(function (x) {
        return !!x;
      })
      .sort(function (a, b) {
        return a - b;
      });
    if (!ts.length) return "";
    var f = function (ms) {
      var d = new Date(ms);
      return d.getFullYear() + "." + pad2(d.getMonth() + 1) + "." + pad2(d.getDate());
    };
    var a = f(ts[0]);
    var b = f(ts[ts.length - 1]);
    return a === b ? a : a + " ~ " + b;
  }

  var backupBusy = false;
  var lastBackup = 0;
  /* 방의 단체 앨범·대화 사진을 여행별 사진첩으로 옮겨 담는다 (같은 사진은 한 번만) */
  function backupRoomPhotos(R, force) {
    if (!R || !R.code || backupBusy) return;
    var t = now();
    if (!force && t - lastBackup < 4000) return;
    lastBackup = t;
    var list = memories();
    var trip = memTrip(list, R.code);
    var dirty = false;
    if (!trip) {
      trip = {
        code: R.code,
        name: R.name || "모임방 " + R.code,
        days: Math.max(1, Number(R.days) || 1),
        createdAt: t,
        updatedAt: t,
        photos: [],
      };
      list.push(trip);
      dirty = true;
    }
    if (R.name && R.name !== trip.name) {
      trip.name = R.name;
      dirty = true;
    }
    var wantDays = Math.max(Number(trip.days) || 1, Number(R.days) || 1);
    if (wantDays !== trip.days) {
      trip.days = wantDays;
      dirty = true;
    }
    var have = {};
    var byId = {};
    (trip.photos || []).forEach(function (p) {
      if (p && p.id) {
        have[p.id] = true;
        byId[p.id] = p;
      }
    });
    var adds = [];
    (R.photos || []).forEach(function (p) {
      if (!p || p.deleted || !p.id) return;
      if (have[p.id]) {
        // 방에서 장소·메모를 나중에 채웠거나 바뀌었으면 사진첩도 맞춰 둔다
        var m = byId[p.id];
        if (!m) return;
        if (p.place && p.place !== m.place) {
          m.place = p.place;
          dirty = true;
        }
        if (p.memo && p.memo !== m.memo) {
          m.memo = p.memo;
          dirty = true;
        }
        if (typeof p.lat === "number" && p.lat !== m.lat) {
          m.lat = p.lat;
          m.lng = p.lng;
          m.geoSrc = p.geoSrc || "";
          dirty = true;
        }
        if (p.takenAt && p.takenAt !== m.takenAt) {
          m.takenAt = p.takenAt;
          m.timeSrc = p.timeSrc || m.timeSrc || "exif";
          dirty = true;
        }
        if (!m.url && p.url) {
          m.url = p.url;
          dirty = true;
        }
        return;
      }
      adds.push({
        id: p.id,
        at: p.at || p.takenAt || t,
        takenAt: Number(p.takenAt) || 0,
        timeSrc: p.timeSrc || (p.takenAt ? "exif" : "now"),
        place: p.place || "",
        memo: p.memo || "",
        lat: typeof p.lat === "number" ? p.lat : null,
        lng: typeof p.lng === "number" ? p.lng : null,
        geoSrc: p.geoSrc || "",
        nick: p.nick || "",
        url: p.url || "",
        from: "album",
      });
      have[p.id] = true;
    });
    (R.chat || []).forEach(function (m) {
      if (!m || m.deleted || m.kind !== "photo" || !m.id || have[m.id]) return;
      adds.push({
        id: m.id,
        at: m.at || t,
        takenAt: 0,
        place: "",
        memo: m.text || "",
        lat: null,
        lng: null,
        geoSrc: "",
        nick: m.nick || "",
        url: m.img && String(m.img).indexOf("data:") === 0 ? "" : m.img || "",
        from: "chat",
      });
      have[m.id] = true;
    });
    if (!adds.length) {
      if (dirty) saveMemories(list);
      return;
    }
    backupBusy = true;
    trip.photos = (trip.photos || []).concat(adds);
    trip.updatedAt = t;
    saveMemories(list);
    var jobs = adds.map(function (p) {
      return MemPhoto.get(p.id)
        .then(function (d) {
          if (d) return true;
          return PhotoStore.get(p.id).then(function (data) {
            if (!data || typeof data !== "string") return false;
            return MemPhoto.put(p.id, data);
          });
        })
        .catch(function () {
          return false;
        });
    });
    Promise.all(jobs).then(function () {
      backupBusy = false;
      lastBackup = 0;
    });
  }

  function memSrc(code, id) {
    var trip = memTrip(memories(), code);
    var p =
      trip &&
      (trip.photos || []).filter(function (x) {
        return x && x.id === id;
      })[0];
    if (!p) return Promise.resolve("");
    return MemPhoto.get(id)
      .then(function (d) {
        return d && typeof d === "string" ? d : p.url || "";
      })
      .catch(function () {
        return p.url || "";
      });
  }

  function hydrateMemPhotos() {
    var imgs = document.querySelectorAll("img[data-mempid]");
    Array.prototype.forEach.call(imgs, function (el) {
      if (el.getAttribute("src")) return;
      memSrc(el.getAttribute("data-memcode"), el.getAttribute("data-mempid")).then(function (d) {
        if (d) el.setAttribute("src", d);
        else if (el.parentNode) el.parentNode.classList.add("is-gone");
      });
    });
  }

  function memThumbHTML(trip) {
    var first = (trip.photos || []).filter(function (p) {
      return p && p.id;
    })[0];
    if (!first) return '<span class="rm-mem-noimg" aria-hidden="true">📷</span>';
    return (
      '<img class="rm-mem-thumb" data-mempid="' + esc(first.id) + '" data-memcode="' + esc(trip.code) +
      '" alt="" loading="lazy" />'
    );
  }

  /* ---------------------------------------------------- 여행 추억 앨범 열기 */
  var memView = "";

  /* 추억앨범 탭의 첫 화면 (v102)
     - 맨 위: 앨범 제목을 적고 사진을 고르면 바로 앨범이 만들어지는 칸
     - 아래: 사진을 담은 앨범(내가 만든 앨범 포함)만 목록으로 */
  function albumTabHTML() {
    pruneEmptyAlbums();
    var l = albumTrips().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    var head =
      '<div class="card rm-mem">' +
      '<div class="block-head"><span class="step-no">📸</span><div><h2>여행 추억 앨범</h2>' +
      "<p>앨범 이름을 적고 사진을 고르면 바로 만들어져요</p></div></div>" +
      '<div class="rm-mem-new">' +
      '<input class="rm-in rm-memo-in" id="rmMemNewName" maxlength="30" placeholder="앨범 제목 (예: 2027 오키나와 가족여행)" aria-label="새 앨범 제목" />' +
      '<label class="rm-btn sky rm-file">📷 사진 고르기 (여러 장)' +
      '<input type="file" id="rmMemNewFile" accept="image/*,.heic,.heif" multiple />' +
      "</label>" +
      '<p class="rm-hint">제목을 비워 두면 오늘 날짜로 이름을 지어 드려요. 찍은 시간·위치는 저절로 남아요.</p>' +
      "</div>";
    if (!l.length) {
      return (
        head +
        '<p class="rm-empty">아직 앨범이 없어요<br>위에 제목을 적고 사진을 고르면 첫 앨범이 만들어져요.</p>' +
        "</div>"
      );
    }
    var rows = l
      .map(function (t) {
        var n = (t.photos || []).length;
        return (
          '<button class="rm-mem-row" type="button" data-act="rmMemOpen" data-code="' + esc(t.code) + '">' +
          memThumbHTML(t) +
          '<span class="rm-mem-txt"><b>' + esc(t.name || t.code) + "</b><small>사진 " + n + "장" +
          (memSpan(t) ? " · " + esc(memSpan(t)) : "") + "</small></span>" +
          '<span class="rm-mem-go" aria-hidden="true">›</span></button>'
        );
      })
      .join("");
    return (
      head +
      '<div class="rm-mem-list">' + rows + "</div>" +
      '<p class="rm-mem-note">앨범을 누르면 사진을 더 넣고, 이름을 고치고, 지울 수 있어요.</p>' +
      "</div>"
    );
  }

  function openMem(code) {
    memView = code || "";
    var el = $("#rmMem");
    if (el) el.hidden = false;
    document.body.style.overflow = "hidden";
    renderMem();
  }
  function closeMem() {
    memView = "";
    var el = $("#rmMem");
    if (el) el.hidden = true;
    document.body.style.overflow = "";
    render();
  }

  function memSorted() {
    return albumTrips()
      .slice()
      .sort(function (a, b) {
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
  }

  function memListHTML(l) {
    if (!l.length) {
      return (
        '<p class="rm-empty">아직 사진첩이 없어요.</p>'
      );
    }
    var rows = l
      .map(function (t) {
        var n = (t.photos || []).length;
        return (
          '<button class="rm-mem-row" type="button" data-act="rmMemOpen" data-code="' + esc(t.code) + '">' +
          memThumbHTML(t) +
          '<span class="rm-mem-txt"><b>' + esc(t.name || t.code) + "</b><small>사진 " + n + "장" +
          (memSpan(t) ? " · " + esc(memSpan(t)) : "") + " · 코드 " + esc(t.code) + "</small></span>" +
          '<span class="rm-mem-go" aria-hidden="true">›</span></button>'
        );
      })
      .join("");
    return '<div class="rm-mem-list">' + rows + "</div>";
  }

  function memTripHTML(trip) {
    var code = String(trip.code || "");
    var ownAlbum = code.indexOf("mem:") === 0; // 내가 만든 앨범(여행 일정과 상관없음)
    var mineOnly = ownAlbum || code.indexOf("my:") === 0; // 이 폰에만 저장
    var ps = (trip.photos || []).slice().sort(function (a, b) {
      return (a.takenAt || a.at || 0) - (b.takenAt || b.at || 0);
    });
    var cells = ps
      .map(function (p) {
        return (
          '<button class="rm-mem-photo" type="button" data-act="rmMemPhoto" data-code="' + esc(trip.code) +
          '" data-id="' + esc(p.id) + '" aria-label="사진 크게 보기">' +
          '<img data-mempid="' + esc(p.id) + '" data-memcode="' + esc(trip.code) + '" alt="" loading="lazy" />' +
          '<span class="rm-mem-ph-when">' + esc(fmtDay(p.takenAt || p.at)) + "</span></button>"
        );
      })
      .join("");
    return (
      '<p class="rm-mem-stat">사진 <b>' + ps.length + "장</b>" +
      (memSpan(trip) ? " · " + esc(memSpan(trip)) : "") +
      (ownAlbum ? "" : " · " + (Number(trip.days) || 1) + "일 일정") +
      (mineOnly ? "" : " · 코드 " + esc(code)) + "</p>" +
      /* v102 — 앨범 이름 고치기 · 앨범 지우기 */
      '<div class="rm-mem-name">' +
      '<input class="rm-in rm-memo-in" id="rmMemNameIn" maxlength="30" value="' + esc(trip.name || "") + '" placeholder="앨범 이름 (예: 2027 오키나와 가족여행)" aria-label="앨범 이름" />' +
      '<button class="rm-btn ghost" type="button" data-act="rmMemRename" data-code="' + esc(trip.code) + '">✏️ 이름 저장</button>' +
      "</div>" +
      '<input class="rm-in rm-memo-in" id="rmMemMemo" maxlength="60" placeholder="한 줄 메모 (선택) 예: 첫날 저녁" />' +
      '<label class="rm-btn sky rm-file">📷 사진 고르기 (여러 장)' +
      '<input type="file" id="rmMemFile" accept="image/*,.heic,.heif" multiple data-code="' + esc(trip.code) + '" /></label>' +
      '<p class="rm-hint">찍은 시간·위치·장소는 저절로 남아요.' +
      (mineOnly ? " 내 폰에만 저장돼요." : " 모임방 여행은 일행과 바로 나눠요.") + "</p>" +
      (ps.length
        ? '<div class="rm-mem-grid">' + cells + "</div>"
        : '<p class="rm-empty">아직 사진이 없어요. 첫 사진을 올려 보세요 📷</p>') +
      '<p class="rm-mem-note">사진을 누르면 시간·장소·지도로 다시 보거나 지울 수 있어요.</p>' +
      '<button class="rm-btn ghost rm-mem-delbtn" type="button" data-act="rmMemAlbumDel" data-code="' + esc(trip.code) + '">🗑️ 앨범 삭제</button>'
    );
  }

  function renderMem() {
    var body = $("#rmMemBody");
    var title = $("#rmMemTitle");
    if (!body) return;
    var l = memSorted();
    var trip = memView ? memTrip(l, memView) : null;
    if (trip) {
      if (title) title.textContent = "📸 " + (trip.name || trip.code);
      body.innerHTML =
        (l.length > 1 ? '<button class="rm-mem-back" type="button" data-act="rmMemList">‹ 앨범 목록</button>' : "") +
        memTripHTML(trip);
    } else {
      memView = "";
      if (title) title.textContent = "📸 내 여행 앨범";
      body.innerHTML = memListHTML(l);
    }
    hydrateMemPhotos();
  }

  /* 지난 여행 사진을 크게 보기 (시간·장소·지도) */
  function openMemPhoto(code, id) {
    var trip = memTrip(memories(), code);
    if (!trip) return;
    var p = (trip.photos || []).filter(function (x) {
      return x && x.id === id;
    })[0];
    if (!p) return;
    var el = $("#rmLb");
    var img = $("#rmLbImg");
    if (!el || !img) return;
    lbKind = "mem";
    lbId = id;
    img.removeAttribute("src");
    memSrc(code, id).then(function (d) {
      if (d) img.src = d;
    });
    $("#rmLbInfo").innerHTML =
      '<div class="rm-lb-head"><b>' + esc(trip.name || code) + "</b>" +
      '<span class="rm-lb-when">🕒 ' + esc(fmtStamp(p.takenAt || p.at)) + (p.timeSrc === "now" ? " 올린 때" : " 촬영") + "</span></div>" +
      '<div class="rm-lb-line"><span>📍 장소</span><b>' + esc(p.place || "자동으로 남긴 장소가 없어요") + "</b></div>" +
      (p.memo ? '<div class="rm-lb-line"><span>📝 메모</span><b>' + esc(p.memo) + "</b></div>" : "") +
      (p.nick ? '<div class="rm-lb-line"><span>🙋 올린 사람</span><b>' + esc(p.nick) + "</b></div>" : "") +
      '<div id="rmLbMapBox">' + mapBtnsHTML(p) + "</div>";
    $("#rmLbActs").innerHTML =
      '<a class="rm-btn sky" id="rmLbDl" download="bk-travel-' + esc(p.id) + '.jpg" href="' + esc(p.url || "") + '">⬇️ 저장</a>' +
      '<button class="rm-btn ghost" type="button" data-act="rmMemDel" data-code="' + esc(code) + '" data-id="' + esc(p.id) + '">🗑 지우기</button>' +
      '<button class="rm-btn ghost" type="button" data-act="rmLbClose">닫기</button>';
    el.hidden = false;
    document.body.style.overflow = "hidden";
    memSrc(code, id).then(function (d) {
      var a = $("#rmLbDl");
      if (a && d) a.setAttribute("href", d);
    });
  }

  /* ------------------------------------------------------------ 상태 */
  var ROOMS = readJSON(ROOMS_KEY, {});
  var CUR = readJSON(CUR_KEY, null); // { code, nick }
  var UI = readJSON(UI_KEY, {}); // { day, sync:{at,ok}, editId, joinCode }
  UI.day = UI.day || 1;
  var inviteCode = "";
  try {
    inviteCode = (new URLSearchParams(location.search).get("room") || "").trim();
  } catch (e) {}
  if (inviteCode) UI.joinCode = normCode(inviteCode);

  function room() {
    return CUR && CUR.code && ROOMS[CUR.code] ? ROOMS[CUR.code] : null;
  }

  /* ------------------------------------------------------- 이 방의 여행
     방에 저장된 여행(R.trip)이 없으면 방 이름과 일차에서 알아낸다.
     예) "오키나와 4박 5일 여행" + 5일 → 오키나와 · 4박 5일 · 함께 4명
     방 자료마다 칸 이름이 다를 수 있다(dest/place · region/kind · pax/people,
     start/endDate) — 어느 형식으로 들어와도 잃지 않게 같이 읽는다. */
  function normTrip(t, R) {
    if (!t) return null;
    var dest = String(t.dest || t.place || "").trim().slice(0, 20);
    if (!dest) return null;
    var pax = Number(t.pax) || Number(t.people) || 0;
    if (!pax) pax = Math.max(2, memberList(R || room()).length);
    var sd = String(t.startDate || t.start || "").slice(0, 10);
    var ed = String(t.endDate || t.end || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sd)) sd = "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ed)) ed = "";
    var nights = Math.max(0, Math.min(30, Number(t.nights) || 0));
    if (sd && ed) {
      var diff = Math.round((Date.parse(ed + "T00:00:00") - Date.parse(sd + "T00:00:00")) / 86400000);
      if (diff >= 0 && diff <= 30) nights = diff; // 날짜가 있으면 날짜가 기준
    }
    var overseas = t.region === "overseas" || t.kind === "해외" || t.kind === "overseas";
    return {
      dest: dest,
      region: overseas ? "overseas" : "domestic",
      nights: nights,
      pax: Math.max(1, Math.min(20, pax)),
      style: t.style || "휴양·힐링",
      startDate: sd,
      endDate: ed,
      src: t.src || "room",
      updated: Number(t.updated) || 0,
    };
  }

  function roomTrip(R) {
    R = R || room();
    if (!R) return null;
    var t = normTrip(R.trip, R);
    if (t) return t;
    var b = bridge();
    if (b && b.inferTrip) t = normTrip(b.inferTrip(R.name, R.days, memberList(R).length), R);
    return t || null;
  }

  // 방 여행을 앱 화면(예약·준비물·여행중)에 반영한다 (내가 직접 만든 계획은 앱이 알아서 지킨다)
  function syncTripToApp() {
    var R = room();
    if (!R) return;
    var b = bridge();
    if (!b || !b.applyRoomTrip) return;
    b.applyRoomTrip(roomTrip(R), R.code);
  }

  /* 여행 정보 합치기 — 최근에 고친 쪽이 이기되, 빈 칸(특히 날짜)은 다른 쪽에서 채운다.
     옛 앱이 여행지·박수만 담은 여행을 올려도, 날짜가 있는 여행을 지우지 못하게 한다. */
  var TRIP_FIELDS = ["dest", "place", "region", "kind", "nights", "pax", "people", "style", "startDate", "endDate", "origin", "mode", "airport"];
  function tripHasDate(t) {
    return !!(t && (t.startDate || t.endDate));
  }
  function pickTrip(a, b) {
    var hasA = !!(a && (a.dest || a.place));
    var hasB = !!(b && (b.dest || b.place));
    if (!hasA && !hasB) return null;
    var ta = hasA ? Number(a.updated) || 0 : -1;
    var tb = hasB ? Number(b.updated) || 0 : -1;
    var win = tb > ta ? b : a;
    var lose = win === a ? b : a;
    var out = JSON.parse(JSON.stringify(win));
    TRIP_FIELDS.forEach(function (k) {
      var empty = out[k] == null || out[k] === "";
      var have = lose && lose[k] != null && lose[k] !== "";
      if (empty && have) out[k] = lose[k];
    });
    if (!tripHasDate(out) && lose && tripHasDate(lose)) {
      out.startDate = lose.startDate || "";
      out.endDate = lose.endDate || "";
    }
    // 박수와 날짜가 어긋나면 날짜를 믿는다
    if (out.startDate && out.endDate && /^\d{4}-\d{2}-\d{2}$/.test(out.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(out.endDate)) {
      var diff = Math.round((Date.parse(out.endDate + "T00:00:00") - Date.parse(out.startDate + "T00:00:00")) / 86400000);
      if (diff >= 0 && diff <= 30) out.nights = diff;
    }
    if (!Number(out.updated)) out.updated = Math.max(ta, tb, 0);
    return out;
  }

  /* 화면에서 잠시 쓰는 상태 (저장·공유하지 않음) */
  var leaveArm = 0; // '나가기'를 한 번 눌렀을 때의 시각
  // 📋 내 여행 탭의 화면: 'list'(개인 여행 + 단체 여행 목록) · 'room'(방 안) · 'new'(새 모임방 만들기)
  // 앱을 열면 언제나 목록부터 보여 준다 (방은 목록에서 눌러 들어간다)
  var rmView = "list";
  var cfm = null; // 지금 떠 있는 확인 창 ({kind:'room', code} · {kind:'trip', i})
  var ttClearArm = 0; // '일정 전체 삭제'를 한 번 눌렀을 때의 시각
  function ttClearArmed() {
    return !!(ttClearArm && now() - ttClearArm < 5000);
  }
  var delArm = {}; // 메시지별 '한 번 더' 시각
  function saveRooms() {
    writeJSON(ROOMS_KEY, ROOMS);
  }
  function saveUI() {
    writeJSON(UI_KEY, { day: UI.day, joinCode: UI.joinCode || "" });
  }
  function saveCur() {
    writeJSON(CUR_KEY, CUR);
  }
  function myNick(R) {
    R = R || room();
    if (!R) return CUR && CUR.nick ? CUR.nick : savedNick();
    var m = R.members && R.members[clientId()];
    return (m && m.nick) || (CUR && CUR.nick) || savedNick();
  }
  function touch(R) {
    R.updatedAt = now();
  }
  function persist() {
    var R = room();
    if (!R) return;
    touch(R);
    ROOMS[R.code] = R;
    saveRooms();
    backupRoomPhotos(R);
    schedulePush();
  }

  function normCode(v) {
    return String(v || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 12);
  }
  function genCode() {
    var cs = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var s = "";
    for (var i = 0; i < 5; i++) s += cs.charAt(Math.floor(Math.random() * cs.length));
    return s;
  }
  // 새 방은 이전 여행(내 여행짜기 상태)과 섞이지 않게 백지에서 시작한다
  function suggestName() {
    return "우리 여행";
  }

  function newRoom(code, name, nick) {
    var cid = clientId();
    var R = {
      code: code,
      name: name || "우리 여행",
      hostId: cid,
      days: 1,
      timetable: {},
      timetableResetAt: 0,
      // 새 방의 '같이 체크'는 비어 있는 채로 시작한다 (필요한 것만 골라서 등록)
      checks: [],
      chat: [],
      photos: [],
      members: {},
      createdAt: now(),
      updatedAt: now(),
    };
    return R;
  }

  /* 입장 알림 — 같은 사람이 새로고침만 해도 쌓이지 않게 한 번만 남긴다 */
  function addJoinMessage(R, cid, nick) {
    if (!R || !cid || !nick) return false;
    R.chat = R.chat || [];
    var text = nick + " 님이 입장했어요";
    // ① 이 폰(사람)으로는 이미 입장 인사를 남겼으면 또 남기지 않는다
    //    (나갔다가 다시 들어온 뒤에는 새로 인사한다)
    var lastLeft = -1;
    R.chat.forEach(function (m, i) {
      if (m && m.sys && m.cid === cid && /나갔어요/.test(String(m.text || ""))) lastLeft = i;
    });
    for (var i = lastLeft + 1; i < R.chat.length; i++) {
      var mm = R.chat[i];
      if (mm && mm.sys && mm.cid === cid && !/나갔어요/.test(String(mm.text || ""))) return false;
    }
    // ② 바로 앞에서 같은 이름이 들어왔으면 두 번 쓰지 않는다 (연타·동시 입장)
    var last = R.chat.slice().sort(function (a, b) {
      return (a.at || 0) - (b.at || 0);
    }).pop();
    if (last && last.sys && String(last.text || "") === text) return false;
    R.chat.push({ id: uid("s"), sys: true, cid: cid, nick: nick, text: text, at: now(), updated: now() });
    return true;
  }

  /* quiet: 이름만 바꿀 때는 입장 인사를 남기지 않는다 */
  function joinAsMember(R, nick, quiet) {
    var cid = clientId();
    R.members = R.members || {};
    var known = R.members[cid];
    var same = !!(known && String(known.nick || "").trim() === nick);
    R.members[cid] = { nick: nick, at: (known && known.at) || now(), updated: now() };
    lsSet(NICK_KEY, nick);
    if (!quiet) addJoinMessage(R, cid, nick);
    return !same;
  }

  /* ------------------------------------------------- 공용 저장소(Supabase) */
  function cfg() {
    var saved = readJSON(CFG_KEY, null);
    if (saved && saved.url && saved.key) return { url: String(saved.url).replace(/\/+$/, ""), key: saved.key };
    if (saved && saved.off) return { url: "", key: "" }; // 사용자가 직접 연결을 끊었을 때
    if (SB_DEFAULT.url && SB_DEFAULT.key) return { url: String(SB_DEFAULT.url).replace(/\/+$/, ""), key: SB_DEFAULT.key };
    return { url: "", key: "" };
  }
  function remoteOn() {
    var c = cfg();
    return !!(c.url && c.key);
  }
  function sbHeaders(c) {
    return { apikey: c.key, Authorization: "Bearer " + c.key };
  }

  function remoteGet(code) {
    var c = cfg();
    return fetch(c.url + "/rest/v1/bk_rooms?select=code,data&code=eq." + encodeURIComponent(code), {
      headers: sbHeaders(c),
      cache: "no-store",
    }).then(function (r) {
      if (r.status === 404) throw new Error("no_table");
      if (!r.ok) throw new Error("http_" + r.status);
      return r.json();
    }).then(function (arr) {
      return arr && arr[0] && arr[0].data ? arr[0].data : null;
    });
  }

  function remotePush(R) {
    var c = cfg();
    return fetch(c.url + "/rest/v1/bk_rooms?on_conflict=code", {
      method: "POST",
      headers: Object.assign(sbHeaders(c), {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify([{ code: R.code, data: R, updated_at: new Date().toISOString() }]),
    }).then(function (r) {
      if (!r.ok) throw new Error("push_" + r.status);
      return true;
    });
  }

  /* 공용 저장소에서 이 방을 지운다 (방을 삭제할 때만 부른다) */
  function remoteDelete(code) {
    var c = cfg();
    if (!c.url || !c.key) return Promise.resolve(false);
    return fetch(c.url + "/rest/v1/bk_rooms?code=eq." + encodeURIComponent(code), {
      method: "DELETE",
      headers: Object.assign(sbHeaders(c), { Prefer: "return=minimal" }),
      cache: "no-store",
    }).then(function (r) {
      if (!r.ok) throw new Error("del_" + r.status);
      return true;
    });
  }

  function remoteTest(url, key) {
    url = String(url || "").trim().replace(/\/+$/, "");
    key = String(key || "").trim();
    if (!url || !key) return Promise.resolve({ ok: false, msg: "주소와 키를 모두 넣어 주세요." });
    return fetch(url + "/rest/v1/bk_rooms?select=code&limit=1", {
      headers: { apikey: key, Authorization: "Bearer " + key },
      cache: "no-store",
    }).then(function (r) {
      if (r.status === 200) return { ok: true, msg: "연결됐어요! 저장을 누르면 모든 폰에서 함께 봐요." };
      if (r.status === 404) return { ok: false, msg: "표(bk_rooms)가 아직 없어요. 아래 SQL을 먼저 실행해 주세요." };
      if (r.status === 401 || r.status === 403) return { ok: false, msg: "키가 맞지 않아요. anon public 키를 다시 확인해 주세요." };
      return { ok: false, msg: "연결하지 못했어요 (HTTP " + r.status + ")" };
    }).catch(function () {
      return { ok: false, msg: "주소를 확인해 주세요. 인터넷이 되는 곳에서 다시 해 보세요." };
    });
  }

  var pushTimer = null;
  var PUSH_MS = 500; // 고친 뒤 서버로 올리기까지 (연달아 고치면 마지막 것만 올린다)
  // 이 방을 서버에서 한 번이라도 확인했는지 (code → true)
  // 확인 전에 올리면, 내 폰의 빈 방이 다른 폰의 일정·날짜를 덮어쓴다.
  var pulledOnce = {};
  function schedulePush() {
    if (!remoteOn()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      var R = room();
      if (!R) return;
      var pushNow = function () {
        var cur = room();
        if (!cur) return;
        remotePush(JSON.parse(JSON.stringify(cur)))
          .then(function () {
            UI.sync = { at: now(), ok: true };
          })
          .catch(function () {
            UI.sync = { at: now(), ok: false };
          })
          .then(updateSyncBadge);
      };
      if (!pulledOnce[R.code]) {
        if (syncing) {
          // 지금 확인 중이면 그 결과 뒤에 다시 시도한다
          pushTimer = setTimeout(schedulePush, 1500);
          return;
        }
        // 먼저 서버 자료를 받아 합친 뒤에 올린다 (빈 방으로 덮어쓰기 방지)
        pull().then(function (ok) {
          if (ok) pushNow();
          else if (!document.hidden) pushTimer = setTimeout(schedulePush, 5000); // 연결이 안 되면 잠시 뒤 다시
        });
        return;
      }
      pushNow();
    }, PUSH_MS);
  }

  var pollTimer = null;
  var syncing = false;
  function startPoll() {
    stopPoll();
    if (!remoteOn() || !room()) return;
    pollTimer = setInterval(pull, 4000);
  }
  function stopPoll() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  }

  /* ------------------------------------------ 5분마다 자동 새로 고침 */
  // ① 5분마다 방 자료를 확실히 다시 맞지게 한다
  // ② 새 버전(room.js?v=·style.css?v=)이 배포됐는지 조용히 확인하고,
  //    글자를 치고 있지 않을 때만 새로 고침해서 항상 최신 화면을 보게 한다
  var AUTO_MS = 300000;
  var autoTimer = null;
  var bootVer = "";
  var pendingReload = false;
  var lastAutoAt = 0;

  function verSig(html) {
    var re = /(?:app\.js|room\.js|style\.css)\?v=([0-9A-Za-z._-]+)/g;
    var out = [];
    var m;
    while ((m = re.exec(String(html || "")))) out.push(m[1]);
    return out.sort().join(",");
  }
  function pageVerSig() {
    var tags = document.querySelectorAll('script[src*="?v="], link[rel="stylesheet"][href*="?v="]');
    var html = "";
    Array.prototype.forEach.call(tags, function (t) {
      html += (t.getAttribute("src") || t.getAttribute("href") || "") + "\n";
    });
    return verSig(html);
  }
  function hasDraft() {
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    // 아직 저장하지 않은 글 (입력 중이거나 남아 있는 글)
    var drafts = ["rmChatIn", "rmTTitle", "rmTPlace", "rmTWho", "rmCkIn", "customDest", "originInput"];
    for (var i = 0; i < drafts.length; i++) {
      var el = $("#" + drafts[i]);
      if (el && String(el.value || "").trim()) return true;
    }
    // 열려 있는 창이 있으면 그 일을 끝낼 때까지 기다린다
    var boxes = ["#rmModal", "#rmLb", "#rmMem", "#rmRooms", "#resetModal"];
    for (var j = 0; j < boxes.length; j++) {
      var b = $(boxes[j]);
      if (b && !b.hidden) return true;
    }
    return isTyping();
  }
  function canReloadNow() {
    if (document.hidden) return false;
    return !hasDraft();
  }
  function maybeReload() {
    if (!pendingReload || !canReloadNow()) return;
    try {
      sessionStorage.setItem("bkAutoReloaded", String(now()));
    } catch (e) {}
    // 브라우저·서버가 예전 화면을 기억하고 있을 수 있어서, 새 주소로 한 번 더 받아 온다
    try {
      var u = new URL(location.href);
      u.searchParams.set("r", String(now()));
      location.replace(u.toString());
    } catch (e) {
      location.reload();
    }
  }
  function autoTick() {
    lastAutoAt = now();
    // ① 방 자료를 한 번 더 확실히 맞춘다 (대화가 끊기지 않게 4초 간격은 그대로)
    if (!document.hidden && room()) {
      if (!pollTimer) startPoll();
      pull();
    }
    // ② 새 버전이 올라왔는지 페이지를 가볍게 받아서 확인한다
    fetch(location.pathname + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        return r.ok ? r.text() : "";
      })
      .then(function (html) {
        var next = verSig(html);
        if (!next) return;
        if (next !== bootVer) {
          pendingReload = true;
          maybeReload();
        }
      })
      .catch(function () {});
  }
  function startAuto() {
    if (autoTimer) clearInterval(autoTimer);
    bootVer = pageVerSig();
    autoTimer = setInterval(autoTick, AUTO_MS);
  }

  function pull() {
    var R = room();
    if (!R || !remoteOn() || syncing) return Promise.resolve(false);
    if (document.hidden) return Promise.resolve(false);
    syncing = true;
    var before = stable(R);
    return remoteGet(R.code)
      .then(function (data) {
        UI.sync = { at: now(), ok: true };
        pulledOnce[R.code] = true; // 서버에 없어도 '확인은 했다'
        if (!data) {
          schedulePush();
          return true;
        }
        var merged = mergeRoom(R, data);
        var changed = stable(merged) !== before;
        ROOMS[R.code] = merged;
        saveRooms();
        backupRoomPhotos(merged);
        if (changed) render();
        else updateSyncBadge();
        return true;
      })
      .catch(function () {
        UI.sync = { at: now(), ok: false };
        updateSyncBadge();
        return false;
      })
      .then(function (ok) {
        syncing = false;
        maybeReload();
        return ok;
      });
  }

  /* ------------------------------------------------------------- 합치기 */
  // 한쪽에만 있는 첨부 정보(사진 주소·파일 이름/용량)는 비어 있어도 잃지 않게 채워 넣는다
  var KEEP_FIELDS = ["img", "fileUrl", "fileName", "fileSize", "fileType", "kind", "text"];
  function mergeList(a, b) {
    var m = {};
    (b || []).forEach(function (x) {
      if (x && x.id) m[x.id] = x;
    });
    (a || []).forEach(function (x) {
      if (!x || !x.id) return;
      var old = m[x.id];
      if (!old) {
        m[x.id] = x;
        return;
      }
      var win = (x.updated || 0) >= (old.updated || 0) ? x : old;
      var lose = win === x ? old : x;
      var out = Object.assign({}, win);
      KEEP_FIELDS.forEach(function (k) {
        var empty = out[k] == null || out[k] === "" || out[k] === 0;
        var have = lose[k] != null && lose[k] !== "" && lose[k] !== 0;
        if (empty && have) out[k] = lose[k];
      });
      if (lose.deleted) out.deleted = true;
      m[x.id] = out;
    });
    return Object.keys(m).map(function (k) {
      return m[k];
    });
  }

  // 내용이 정말 달라졌는지 비교할 때 쓰는 정렬된 문자열 (키 순서 때문에 화면이 깜빡이지 않게)
  function stable(v) {
    if (v == null) return "null";
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    if (typeof v === "object") {
      return "{" + Object.keys(v).sort().map(function (k) {
        return JSON.stringify(k) + ":" + stable(v[k]);
      }).join(",") + "}";
    }
    return JSON.stringify(v);
  }

  /* 멤버 명부 합치기 — 이름을 바꾼 쪽(더 최근 updated)이 이긴다 */
  function mergeMembers(local, remote) {
    var out = Object.assign({}, remote || {});
    Object.keys(local || {}).forEach(function (cid) {
      var l = local[cid];
      var r = out[cid];
      if (!l) return;
      if (!r) {
        out[cid] = l;
        return;
      }
      var lu = Number(l.updated) || 0;
      var ru = Number(r.updated) || 0;
      out[cid] = lu >= ru ? l : r; // 옛 자료(둘 다 updated 없음)는 지금처럼 내 폰 값
    });
    return out;
  }

  function mergeRoom(local, remote) {
    var out = {};
    Object.keys(remote || {}).forEach(function (k) {
      out[k] = remote[k];
    });
    out.code = local.code;
    out.name = remote && remote.name ? remote.name : local.name;
    out.hostId = local.hostId || (remote && remote.hostId) || clientId();
    out.createdAt = Math.min(local.createdAt || Infinity, (remote && remote.createdAt) || Infinity);
    if (!isFinite(out.createdAt)) out.createdAt = now();
    out.days = Math.max(Number(local.days) || 1, Number(remote && remote.days) || 1);
    // 보관 여부는 이 폰의 선택을 따른다 (다른 사람이 보관해도 내 화면은 그대로)
    out.archived = !!local.archived;
    out.archivedAt = Number(local.archivedAt) || 0;
    out.members = mergeMembers(local.members, remote && remote.members);
    out.checks = mergeList(local.checks, remote && remote.checks);
    out.chat = mergeList(local.chat, remote && remote.chat).sort(function (a, b) {
      return (a.at || 0) - (b.at || 0);
    });
    out.photos = mergeList(local.photos, remote && remote.photos).sort(function (a, b) {
      return (a.at || 0) - (b.at || 0);
    });
    var tt = {};
    var days = Math.max(out.days, 1);
    for (var d = 1; d <= days; d++) {
      var la = (local.timetable && local.timetable[d]) || [];
      var ra = (remote && remote.timetable && remote.timetable[d]) || [];
      var list = mergeList(la, ra);
      if (list.length) tt[d] = list;
    }
    // 위에서 센 일수 밖의 일정도 잃지 않게
    [local.timetable || {}, (remote && remote.timetable) || {}].forEach(function (src) {
      Object.keys(src).forEach(function (k) {
        if (!tt[k] && src[k] && src[k].length) tt[k] = src[k];
      });
    });
    out.timetable = tt;
    out.timetableResetAt = Math.max(Number(local.timetableResetAt) || 0, Number(remote && remote.timetableResetAt) || 0);
    out.trip = pickTrip(local.trip, remote && remote.trip);
    out.updatedAt = Math.max(local.updatedAt || 0, (remote && remote.updatedAt) || 0);
    return out;
  }

  /* --------------------------------------------------------- 모임방 ↔ 앱 연결 */
  function bridge() {
    return window.BKROOM_BRIDGE || null;
  }

  function ttItems(R, day) {
    var reset = Number(R.timetableResetAt) || 0;
    var list = ((R.timetable || {})[day] || []).filter(function (x) {
      return x && !x.deleted && (Number(x.updated) || 0) >= reset;
    });
    return list.sort(function (a, b) {
      var ta = a.time || "99:99";
      var tb = b.time || "99:99";
      if (ta === tb) return (a.updated || 0) - (b.updated || 0);
      return ta < tb ? -1 : 1;
    });
  }

  /* 이 방의 모든 일정 개수 (지워진 것은 빼고) */
  function ttCount(R) {
    var n = 0;
    var tt = (R && R.timetable) || {};
    Object.keys(tt).forEach(function (d) {
      n += ttItems({ timetable: tt, timetableResetAt: R.timetableResetAt }, d).length;
    });
    return n;
  }

  /* 일정 전체 삭제 — 다른 폰에서 옛 일정이 되살아나지 않게 모두 삭제 표시 */
  function clearTimetable(R) {
    var t = now();
    var n = 0;
    Object.keys((R && R.timetable) || {}).forEach(function (d) {
      (R.timetable[d] || []).forEach(function (it) {
        if (!it || it.deleted) return;
        it.deleted = true;
        it.updated = t;
        n++;
      });
    });
    R.timetableResetAt = t;
    UI.editId = "";
    ttClearArm = 0;
    persist();
    render();
    toast(n ? n + "개 일정을 모두 지웠어요" : "지울 일정이 없어요");
  }

  /* ------------------------------------------------------------- 그리기 */
  function modeBadgeHTML(R) {
    if (remoteOn()) {
      return (
        '<button class="rm-sync" type="button" data-act="rmRefresh" aria-label="지금 새로 고치기">' +
        '<span class="rm-dot" aria-hidden="true"></span>' +
        '<span id="rmSyncTxt">실시간 연결됨 · 5분마다 새로고침</span></button>'
      );
    }
    return (
      '<button class="rm-sync preview" type="button" data-act="rmSettings">' +
      "<span>📱 이 폰에만 저장 중 · 함께 보기 연결하기</span></button>"
    );
  }

  /* 참여자 이름 한 줄 (👑 마영철 · 이희만 · 유정) */
  function peopleLineHTML(R) {
    var list = memberList(R);
    if (!list.length) return "";
    return (
      '<p class="rm-people-line">' +
      list
        .map(function (m) {
          return (m.host ? "👑 " : "") + esc(m.nick);
        })
        .join(' <span class="rm-sep" aria-hidden="true">·</span> ') +
      "</p>"
    );
  }

  function inviteLink(code) {
    var base = location.origin && location.origin !== "null" ? location.origin + location.pathname : location.href.split("?")[0];
    return base + "?room=" + encodeURIComponent(code);
  }

  /* 이 방 여행 기준 D-Day · 현지 시각 · 날씨 — 날짜가 없으면 시각·날씨만 나온다 */
  function glanceHTML(R) {
    var b = bridge();
    if (!b || !b.glance) return "";
    var t = roomTrip(R || room());
    if (!t || !t.dest) return "";
    try {
      return b.glance(t.dest, t.startDate || "", t.nights || 0, t.region) || "";
    } catch (e) {
      return "";
    }
  }
  function glanceAfterRender() {
    var b = bridge();
    if (!b || !b.glanceAfter) return;
    var t = roomTrip(room());
    try {
      b.glanceAfter(t && t.dest ? t.dest : "");
    } catch (e) {}
  }

  function headHTML(R) {
    var nick = myNick(R);
    var n = memberList(R).length;
    return (
      '<div class="card rm-head">' +
      '<div class="rm-head-top">' +
      '<div class="rm-title"><span class="rm-emoji" aria-hidden="true">👥</span>' +
      "<div><h2>" + esc(R.name) + "</h2>" +
      '<p><span class="rm-code" role="button" tabindex="0" data-act="rmCopyCode" title="방 코드 복사">코드 <b>' +
      esc(R.code) + "</b></span> · " + n + "명 함께" + "</p></div></div>" +
      '<button class="rm-gear" type="button" data-act="rmSettings" aria-label="방 설정">⚙️</button>' +
      "</div>" +
      peopleLineHTML(R) +
      '<div class="rm-share">' +
      '<button class="rm-btn mint" type="button" data-act="rmCopyLink">🔗 초대 링크 복사</button>' +
      '<button class="rm-btn sky" type="button" data-act="rmCopyMsg">💬 카톡 공유</button>' +
      "</div>" +
      '<div class="rm-me">내 이름 <b>' + esc(nick || "이름 없음") + "</b>" +
      '<button type="button" data-act="rmSettings">바꾸기</button></div>' +
      // 여행안내 도우미는 방 머리 안 버튼 하나로만 둔다 (위의 방 이름·인원과 겹치는 ✈️ 여행 한 줄은 두지 않는다)
      '<div class="rm-go-row">' +
      '<button class="rm-btn sky" type="button" data-act="rmTripGuide"><span aria-hidden="true">🧭</span> 여행안내 도우미</button>' +
      '<button class="rm-rooms-btn" type="button" data-act="rmRoomsOpen">다른 방 보기</button>' +
      "</div>" +
      /* v101 — 그 방 여행의 D-Day · 현지 시각 · 지금 날씨 (앱과 같은 값) */
      glanceHTML(R) +
      /* v99 — 이 방의 시간 계획표를 그대로 지도에 그리는 큰 버튼 (가장 잘 보이는 자리) */
      '<button class="rm-mapbig" type="button" data-act="rmMap"><span aria-hidden="true">🗺️</span> 이동 동선 지도</button>' +
      modeBadgeHTML(R) +
      "</div>"
    );
  }

  /* 이 방의 시간 계획표 → 지도에 그릴 일차별 동선 (식사 줄은 지도에서 뺀다) */
  function roomMapDays(R) {
    var n = Math.max(1, Math.min(10, Number(R.days) || 1));
    var out = [];
    for (var d = 1; d <= n; d++) {
      var items = ttItems(R, d)
        .filter(function (it) {
          if (itemKind(it) === "eat") return false;
          var pl = String(it.place || "").trim();
          if (!pl) return false;
          /* '사전 예약 권장' 같은 메모는 지도에 찍지 않는다 */
          if (/(예약|권장|필수|확인|좋아요|해요|주세요|정도|쯤|기준|가능)/.test(pl)) return false;
          return true;
        })
        .map(function (it) {
          return { time: it.time || "", h: it.title || "", d: "", at: String(it.place || "").trim() };
        });
      out.push({ t: d + "일차", items: items });
    }
    return out;
  }
  function openRoomMap(R) {
    R = R || room();
    if (!R) return;
    var md = roomMapDays(R);
    var total = md.reduce(function (a, d) {
      return a + d.items.length;
    }, 0);
    if (!total) {
      toast("지도에 그릴 장소가 없어요. 시간 계획표의 ‘장소·메모’에 장소를 적어 주세요");
      return;
    }
    if (window.BKOV && window.BKOV.openRoomMap) {
      window.BKOV.openRoomMap(md, R.name || R.code, "이 방 시간 계획표 그대로 그린 동선이에요");
    } else {
      toast("지도를 열 수 없어요. 인터넷 연결을 확인해 주세요");
    }
  }

  /* v101 — 한 줄을 위/아래 줄과 맞바꾼다.
     시간표는 시각 순서로 보여 주므로 '시각을 맞바꾸는 것'이 곧 순서 바꾸기다.
     (두 줄 시각이 같으면 updated 순서로 자리를 정한다) */
  function ttSwap(day, id, dir) {
    var R = room();
    if (!R || !id) return false;
    var d = Math.max(1, Math.min(10, Number(day) || 0));
    var list = ttItems(R, d);
    var idx = -1;
    for (var k = 0; k < list.length; k++) {
      if (list[k] && list[k].id === id) {
        idx = k;
        break;
      }
    }
    if (idx < 0) return false;
    var j = idx + (dir < 0 ? -1 : 1);
    if (j < 0 || j >= list.length) return false;
    var a = list[idx];
    var b = list[j];
    var ta = String(a.time || "");
    var tb = String(b.time || "");
    var t = now();
    if (ta === tb) {
      /* 시각이 같으면 정렬 기준(updated)으로 자리를 바꾼다 */
      var up = dir < 0 ? b : a;
      var dn = dir < 0 ? a : b;
      up.updated = t;
      dn.updated = t + 1;
    } else {
      a.time = tb;
      b.time = ta;
      a.updated = t;
      b.updated = t;
    }
    UI.editId = "";
    persist();
    if (document.body.dataset.tab === "room") render();
    return true;
  }

  function inviteBannerHTML() {
    if (!UI.joinCode || !room() || UI.joinCode === room().code) return "";
    return (
      '<div class="card rm-invite">' +
      '<p>초대받은 방이 있어요 · 코드 <b>' + esc(UI.joinCode) + "</b></p>" +
      '<button class="rm-btn sky" type="button" data-act="rmJoinInvite">이 방 들어가기</button>' +
      '<button class="rm-btn ghost" type="button" data-act="rmJoinSkip">나중에</button>' +
      "</div>"
    );
  }

  function dayChips(R) {
    var out = "";
    var days = Math.max(1, Math.min(10, Number(R.days) || 1));
    if (UI.day > days) UI.day = days;
    for (var d = 1; d <= days; d++) {
      out +=
        '<button class="rm-day' + (d === UI.day ? " is-on" : "") + '" type="button" data-act="rmDay" data-val="' + d +
        '" aria-pressed="' + (d === UI.day) + '">' + d + "일차</button>";
    }
    out += '<button class="rm-day rm-day-add" type="button" data-act="rmDayAdd" aria-label="일차 더 넣기">＋</button>';
    return '<div class="rm-days">' + out + "</div>";
  }

  function ttFormHTML(R) {
    var editing = UI.editId ? ttItems(R, UI.day).filter(function (x) {
      return x.id === UI.editId;
    })[0] : null;
    if (UI.editId && !editing) UI.editId = "";
    var it = editing || { time: "09:00", title: "", place: "", who: "" };
    return (
      '<div class="rm-form">' +
      (editing ? '<p class="rm-form-title">✏️ 일정 고치기</p>' : "") +
      '<div class="rm-frow">' +
      '<input class="rm-in rm-time-in" type="time" id="rmTTime" value="' + esc(it.time || "09:00") + '" aria-label="시간">' +
      '<input class="rm-in" id="rmTTitle" maxlength="40" placeholder="무엇을 하나요? 예: 공항 도착" value="' + esc(it.title || "") + '" aria-label="일정 이름">' +
      "</div>" +
      '<div class="rm-frow">' +
      '<input class="rm-in" id="rmTPlace" maxlength="40" placeholder="장소·메모 (선택)" value="' + esc(it.place || "") + '" aria-label="장소나 메모">' +
      '<input class="rm-in rm-who-in" id="rmTWho" maxlength="12" placeholder="담당" value="' + esc(it.who || "") + '" aria-label="담당자">' +
      "</div>" +
      '<div class="rm-fbtns">' +
      (editing
        ? '<button class="rm-btn sky" type="button" data-act="rmTSave" data-id="' + esc(editing.id) + '">저장</button>' +
          '<button class="rm-btn ghost" type="button" data-act="rmTCancel">취소</button>'
        : '<button class="rm-btn sky" type="button" data-act="rmTAdd">＋ 일정 넣기</button>') +
      "</div></div>"
    );
  }

  /* v99 — 일정 줄 나누기: 명소는 크게(🏞️ 명소), 식사는 한 줄로 가볍게 */
  /* 방 시간표는 사람이 적은 글이라 '점심: …'처럼 식사라고 밝힌 줄만 한 줄로 접는다 */
  var EAT_WORD = /^\s*(🌅|🍚|🌙|🍽️)?\s*(조식|중식|석식|아침|점심|저녁|야식|식사)\s*[:·\-]|식사$/;
  var MOVE_WORD = /(공항|터미널|역 |역$|숙소|호텔|체크인|체크아웃|출발|도착|반납|렌터카|수속|면세점|주유|장보기|이동)/;
  function itemKind(it) {
    var h = String((it && it.title) || "");
    if (EAT_WORD.test(h)) return "eat";
    if (MOVE_WORD.test(h)) return "move";
    if (it && String(it.place || "").trim()) return "spot";
    return "move";
  }
  function ttHTML(R) {
    var items = ttItems(R, UI.day);
    var b = bridge();
    var rows = items
      .map(function (it, i) {
        var kind = itemKind(it);
        var sub = [];
        if (it.place) sub.push("📍 " + esc(it.place));
        if (it.who) sub.push("🙋 " + esc(it.who));
        /* v101 — 앞 장소에서 여기까지 몇 분·몇 km인지 (원더로그·트리플 장점) */
        var hop = "";
        if (i > 0 && b && b.movePill) {
          var prev = items[i - 1];
          var pill = prev && prev.place && it.place ? b.movePill(prev.place, it.place) : "";
          if (pill) hop = '<li class="rm-hop">' + pill + "</li>";
        }
        var ord =
          '<span class="rm-ord">' +
          '<button type="button" data-act="rmTUp" data-id="' + esc(it.id) + '" aria-label="순서 위로"' + (i > 0 ? "" : " disabled") + ">↑</button>" +
          '<button type="button" data-act="rmTDown" data-id="' + esc(it.id) + '" aria-label="순서 아래로"' + (i < items.length - 1 ? "" : " disabled") + ">↓</button>" +
          "</span>";
        return (
          hop +
          '<li class="rm-item' + (kind === "eat" ? " is-eat" : kind === "spot" ? " is-spot" : "") + '">' +
          '<span class="rm-time">' + esc(it.time || "--:--") + "</span>" +
          '<div class="rm-ibody">' +
          (kind === "spot" ? '<span class="rm-spot-b"><span aria-hidden="true">🏞️</span> 명소</span>' : "") +
          "<b>" + esc(it.title) + "</b>" +
          (sub.length ? '<p class="rm-sub">' + sub.join(" · ") + "</p>" : "") +
          "</div>" +
          '<div class="rm-iacts">' +
          ord +
          '<button type="button" data-act="rmTEdit" data-id="' + esc(it.id) + '" aria-label="일정 고치기">✏️</button>' +
          '<button type="button" data-act="rmTDel" data-id="' + esc(it.id) + '" aria-label="일정 지우기">🗑</button>' +
          "</div></li>"
        );
      })
      .join("");
    return (
      '<div class="card" id="rmSecTt">' +
      '<div class="block-head"><span class="step-no">1</span><div><h2>⏰ 시간 계획표</h2>' +
      "<p>몇 시에 뭐 할지 같이 정해요</p></div></div>" +
      dayChips(R) +
      (items.length
        ? '<ul class="rm-tl">' + rows + "</ul>"
        : '<p class="rm-empty">아직 일정이 없어요.<br>아래 <b>＋ 일정 넣기</b>로 하나씩 적어 보세요.</p>') +
      (ttCount(R)
        ? '<div class="rm-ttfoot"><button class="rm-clear' + (ttClearArmed() ? " is-armed" : "") +
          '" type="button" data-act="rmTTClear">' +
          (ttClearArmed() ? "한 번 더 누르면 전부 지워요" : "🗑 일정 전체 삭제") + "</button></div>"
        : "") +
      ttFormHTML(R) +
      "</div>"
    );
  }

  /* ---- 🧳 준비물 골라서 등록하기 ----
     방에서 필요한 것만 체크해서 '같이 체크'에 넣는다.
     여행지(국내/해외)에 맞는 추천 목록을 보여 주고, 이미 넣은 것은 '등록됨'으로 표시. */
  var pickSel = {}; /* 지금 골라 둔 것 (id) — 화면을 다시 그려도 그대로 */

  /* 🧳 고정 준비물 목록 — 여행지(국내·해외)·이동수단과 상관없이 늘 같은 목록.
     app.js의 준비물 탭과 같은 목록(window.BKPACK_FIXED)을 쓴다. */
  function pickRows() {
    var fixed = window.BKPACK_FIXED || [];
    return fixed.map(function (o) {
      return { g: "", id: o.id, t: o.t };
    });
  }

  function pickKey(id) {
    return "pk:" + id;
  }

  function pickInRoom(R, id) {
    var k = pickKey(id);
    return (R.checks || []).some(function (x) {
      return x && !x.deleted && x.pk === k;
    });
  }

  function pickHTML(R) {
    var rows = pickRows();
    var cells = rows
      .map(function (o) {
        var there = pickInRoom(R, o.id);
        var on = there || !!pickSel[o.id];
        return (
          '<button class="rm-pick-item' + (on ? " is-on" : "") + (there ? " is-there" : "") +
          '" type="button" data-act="rmPickSel" data-id="' + esc(o.id) + '" aria-pressed="' + !!on + '">' +
          '<span class="box">✓</span><span class="lbl">' + esc(o.t) +
          (there ? "<small>등록됨</small>" : "") + "</span></button>"
        );
      })
      .join("");
    var n = Object.keys(pickSel).filter(function (k) {
      return pickSel[k] && !pickInRoom(R, k);
    }).length;
    return (
      '<div class="rm-pick">' +
      '<p class="rm-pick-hint">필요한 것만 골라 이 일정에 등록하세요. 등록한 것만 방 목록에 남아요.</p>' +
      '<div class="rm-pick-grid">' + cells + "</div>" +
      '<div class="rm-pick-foot">' +
      '<button class="rm-btn sky" type="button" data-act="rmPickAdd">이 일정에 등록 <b>' + n + "</b></button>" +
      '<button class="rm-btn ghost" type="button" data-act="rmPickClear">고른 것 지우기</button>' +
      "</div></div>"
    );
  }


  /* 이 방 목록에서 기본으로 보여 줄 것 / 접어 둘 것
     · 체크한 것 · 내가 직접 적은 것 · 골라서 등록한 것 = 그대로 보임
     · 준비물 목록에서 저절로 들어온 미체크 기본 항목 = '나머지 항목'으로 접음
       (방 자료는 지우지 않고 화면에서만 접는다) */
  function checkIsMine(c) {
    return !!c.done || !c.pk || !!c.pid;
  }

  var ckClearArm = 0; // '미체크 항목 모두 지우기'를 한 번 눌렀을 때의 시각
  function ckClearArmed() {
    return !!(ckClearArm && now() - ckClearArm < 5000);
  }

  function checkRowHTML(c) {
    return (
      '<li class="rm-ck' + (c.done ? " is-done" : "") + '">' +
      '<button class="rm-box" type="button" data-act="rmCkToggle" data-id="' + esc(c.id) + '" aria-pressed="' + !!c.done +
      '" aria-label="' + esc(c.text) + ' 체크">✓</button>' +
      '<span class="rm-ck-t">' + esc(c.text) +
      (c.done && c.by ? "<small>✓ " + esc(c.by) + " · " + esc(fmtDay(c.at || now())) + "</small>" : "") +
      "</span>" +
      '<button class="rm-x" type="button" data-act="rmCkDel" data-id="' + esc(c.id) + '" aria-label="지우기">✕</button>' +
      "</li>"
    );
  }

  function ckHTML(R) {
    var all = (R.checks || []).filter(function (x) {
      return !x.deleted;
    });
    var done = all.filter(function (x) {
      return x.done;
    }).length;
    var pct = Math.round((done / Math.max(all.length, 1)) * 100);
    // 기본으로 펼치는 것과, 많이 들어 있는 미체크 기본 항목(접어 둘 것)
    var list = all.filter(checkIsMine);
    var rest = all.filter(function (c) {
      return !checkIsMine(c);
    });
    var rows = list.map(checkRowHTML).join("");
    var restRows = rest.map(checkRowHTML).join("");
    return (
      '<div class="card" id="rmSecCk">' +
      '<div class="block-head"><span class="step-no">4</span><div><h2>✅ 같이 체크</h2>' +
      "<p>체크하면 누가 했는지 남아요</p></div></div>" +
      '<div class="rm-prog"><div class="rm-prog-top"><b>' + done + " / " + all.length + " 했어요</b><span>" + pct + "%</span></div>" +
      '<div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
      (rows
        ? '<ul class="rm-checks">' + rows + "</ul>"
        : all.length
          ? '<p class="rm-empty">아직 체크한 게 없어요.<br>아래에서 골라서 등록해 보세요.</p>'
          : '<p class="rm-empty">아직 준비물이 없어요.<br>아래에서 골라서 등록해 보세요.</p>') +
      // 미체크 기본 항목이 많아도 화면을 다 차지하지 않게 접어 둔다
      (rest.length
        ? '<button class="rm-ck-more' + (UI.ckMore ? " is-open" : "") + '" type="button" data-act="rmCkMore" aria-expanded="' + !!UI.ckMore + '">' +
          "📋 나머지 항목 " + rest.length + "개 " + (UI.ckMore ? "접기" : "보기") +
          ' <span class="arw" aria-hidden="true">' + (UI.ckMore ? "▲" : "▾") + "</span></button>" +
          (UI.ckMore
            ? '<button class="rm-ck-clear' + (ckClearArmed() ? " is-armed" : "") + '" type="button" data-act="rmCkClearRest">' +
              (ckClearArmed() ? "한 번 더 누르면 미체크 항목을 모두 지워요" : "🧹 미체크 항목 모두 지우기") + "</button>" +
              '<ul class="rm-checks rm-checks-rest">' + restRows + "</ul>"
            : "")
        : "") +
      '<div class="custom-row"><input id="rmCkIn" maxlength="40" placeholder="예: 렌터카 바우처 인쇄" />' +
      '<button class="btn-ghost" type="button" data-act="rmCkAdd">추가</button></div>' +
      '<button class="rm-pick-toggle' + (UI.pick ? " is-on" : "") + '" type="button" data-act="rmPickToggle" aria-expanded="' + (UI.pick ? "true" : "false") + '">' +
      "🧳 준비물 골라서 등록하기</button>" +
      (UI.pick ? pickHTML(R) : "") +
      "</div>"
    );
  }

  function sizeText(n) {
    n = Number(n) || 0;
    if (n >= 1048576) return (n / 1048576).toFixed(1) + "MB";
    if (n >= 1024) return Math.max(1, Math.round(n / 1024)) + "KB";
    return n + "B";
  }

  /* 말풍선 안쪽 — 글 / 사진 / 파일 */
  function msgInnerHTML(m) {
    if (m.kind === "photo") {
      return (
        '<button class="rm-ph-msg" type="button" data-act="rmChatPhotoOpen" data-id="' + esc(m.id) + '" aria-label="보낸 사진 크게 보기">' +
        '<span class="rm-ph-none" aria-hidden="true">📷</span>' +
        '<img data-cimg="' + esc(m.id) + '"' + (m.img ? ' src="' + esc(m.img) + '"' : "") + ' alt="보낸 사진" loading="lazy" />' +
        "</button>" +
        (m.text ? '<span class="rm-cap">' + esc(m.text) + "</span>" : "")
      );
    }
    if (m.kind === "file") {
      return (
        '<button class="rm-filecard" type="button" data-act="rmChatFileOpen" data-id="' + esc(m.id) + '" aria-label="' + esc(m.fileName || "파일") + ' 열기">' +
        '<span class="rm-file-ico" aria-hidden="true">📎</span>' +
        '<span class="rm-file-txt"><b>' + esc(m.fileName || "파일") + "</b><small>" + esc(sizeText(m.fileSize)) + "</small></span>" +
        "</button>"
      );
    }
    return esc(m.text);
  }

  function attachMenuHTML() {
    return (
      '<div class="rm-attach-menu" role="menu">' +
      '<label class="rm-attach-item" for="rmChatPhoto" role="menuitem">📷 사진 보내기</label>' +
      '<label class="rm-attach-item" for="rmChatFile" role="menuitem">📎 파일 보내기 <small>10MB까지</small></label>' +
      "</div>"
    );
  }

  function chHTML(R) {
    var me = clientId();
    var all = (R.chat || []).slice().sort(function (a, b) {
      return (a.at || 0) - (b.at || 0);
    });
    var msgs = all.slice(-80);
    var rows = msgs
      .filter(function (m) {
        return m && !m.deleted;
      })
      .map(function (m) {
        if (m.sys) {
          return '<div class="rm-sys"><span class="rm-sys-pill">👋 ' + esc(m.text) + "</span></div>";
        }
        var mine = m.cid === me;
        var canDel = !m.sys && (mine || R.hostId === me);
        var armed = canDel && delArm[m.id] && now() - delArm[m.id] < 5000;
        return (
          '<div class="rm-msg' + (mine ? " is-me" : "") + '">' +
          (mine ? "" : '<span class="rm-who">' + esc(m.nick || "이름 없음") + "</span>") +
          '<div class="rm-bubble' + (m.kind ? " is-media" : "") + '">' + msgInnerHTML(m) + "</div>" +
          '<span class="rm-meta">' + (mine ? "나 · " : "") + esc(fmtTime(m.at || now())) +
          (canDel
            ? ' <button class="rm-del' + (armed ? " is-armed" : "") + '" type="button" data-act="rmChatDel" data-id="' + esc(m.id) + '" aria-label="메시지 지우기">' + (armed ? "지울까요?" : "🗑") + "</button>"
            : "") +
          "</span></div>"
        );
      })
      .join("");
    return (
      '<div class="card" id="rmSecCh">' +
      '<div class="block-head"><span class="step-no">1</span><div><h2>💬 단체 대화방</h2>' +
      "<p>보낸 말은 우리 방 사람만 봐요</p></div></div>" +
      membersHTML(R, true) +
      '<div class="rm-chat" id="rmChatList">' +
      (rows ? rows : '<p class="rm-empty">아직 말이 없어요. 첫 인사를 남겨 보세요 👋</p>') +
      "</div>" +
      '<div class="rm-send">' +
      '<div class="rm-attach">' +
      '<button class="rm-plus' + (UI.attach ? " is-on" : "") + '" type="button" data-act="rmAttach" aria-label="사진이나 파일 붙이기" aria-expanded="' + (UI.attach ? "true" : "false") + '">＋</button>' +
      (UI.attach ? attachMenuHTML() : "") +
      "</div>" +
      '<input id="rmChatIn" maxlength="500" placeholder="메시지를 적어 주세요" aria-label="메시지" />' +
      '<button class="rm-btn sky" type="button" data-act="rmSend">전송</button></div>' +
      "</div>"
    );
  }

  /* ---------------------------------------------- 💬 대화방 탭 (일정마다 따로)
     방(일정)을 고르면 그 방의 실시간 대화방으로 바로 바뀐다. */
  function chatRoomsHTML(R) {
    var list = Object.keys(ROOMS)
      .map(function (c) {
        return ROOMS[c];
      })
      .filter(function (r) {
        return r && r.code && !r.archived;
      });
    // 지금 보고 있는 방을 맨 앞에 두고, 나머지는 최근에 쓴 방부터
    list.sort(function (a, b) {
      var ac = R && a.code === R.code ? 1 : 0;
      var bc = R && b.code === R.code ? 1 : 0;
      if (ac !== bc) return bc - ac;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    var chips = list
      .map(function (r) {
        var on = !!(R && r.code === R.code);
        var n = memberList(r).length;
        var talk = (r.chat || []).filter(function (m) {
          return m && !m.sys && !m.deleted;
        }).length;
        return (
          '<button class="chat-room' + (on ? " is-on" : "") + '" type="button" data-act="rmChatRoom" data-code="' + esc(r.code) +
          '" aria-pressed="' + on + '">' +
          "<b>" + esc(r.name || r.code) + "</b>" +
          "<small>" + n + "명 · 대화 " + talk + "개</small></button>"
        );
      })
      .join("");
    return (
      '<div class="chat-room-pick">' +
      '<p class="chat-room-t">💬 어느 일정의 대화방을 볼까요?</p>' +
      '<div class="chat-rooms">' + chips + "</div>" +
      '<div class="chat-room-acts">' +
      '<span class="chat-room-now">👥 ' + esc(R.name || R.code) + "</span>" +
      '<button class="rm-btn ghost" type="button" data-act="rmLeaveAsk"><span aria-hidden="true">🚪</span> ' + (leaveArm && now() - leaveArm < 5000 ? "정말 나갈까요?" : "나가기") + "</button>" +
      "</div></div>"
    );
  }

  function renderChat() {
    var box = $("#chatBody");
    if (!box) return;
    var R = room();
    if (!R) {
      box.innerHTML =
        '<div class="card empty">' +
        '<div class="big" aria-hidden="true">💬</div>' +
        "<h3>아직 대화방이 없어요</h3>" +
        "<p>모임방을 만들거나 초대 코드로 들어가면 일정마다 대화방이 생겨요.</p>" +
        '<button class="cta" type="button" data-act="rmRoomsOpen">💬 모임방 열기</button></div>';
      return;
    }
    var ci = $("#rmChatIn");
    var val = ci ? ci.value : "";
    var focus = ci && document.activeElement === ci;
    var listEl = $("#rmChatList");
    var atBottom = listEl ? listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 40 : true;
    box.innerHTML = chatRoomsHTML(R) + chHTML(R);
    var n = $("#rmChatIn");
    if (n) {
      if (val) n.value = val;
      if (focus) n.focus();
    }
    var cl = $("#rmChatList");
    if (cl && (atBottom || !val)) cl.scrollTop = cl.scrollHeight;
    hydratePhotos();
  }

  /* --------------------------------------------------- 함께 있는 사람 */
  function memberList(R) {
    var members = (R && R.members) || {};
    var out = [];
    Object.keys(members).forEach(function (cid) {
      var nick = String((members[cid] && members[cid].nick) || "").trim();
      if (!nick) return;
      out.push({ cid: cid, nick: nick, host: R.hostId === cid, at: (members[cid] && members[cid].at) || 0 });
    });
    out.sort(function (a, b) {
      if (a.host !== b.host) return a.host ? -1 : 1;
      return (a.at || 0) - (b.at || 0);
    });
    // 같은 이름이 두 번 보이지 않게 (방장 이름을 먼저 남긴다)
    var seen = {};
    return out.filter(function (m) {
      var key = m.nick.toLowerCase();
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function membersHTML(R, compact) {
    var list = memberList(R);
    if (!list.length) return "";
    var me = clientId();
    var chips = list
      .map(function (m) {
        return (
          '<span class="rm-chip' + (m.host ? " is-host" : "") + (m.cid === me ? " is-me" : "") + '">' +
          (m.host ? "👑 " : "") + esc(m.nick) + (m.cid === me ? ' <i class="rm-chip-me">나</i>' : "") +
          "</span>"
        );
      })
      .join("");
    return (
      '<div class="rm-people' + (compact ? " is-compact" : "") + '">' +
      '<span class="rm-people-t">' + (compact ? "지금 이 방" : "함께하는 사람") + " " + list.length + '명</span>' +
      chips +
      "</div>"
    );
  }

  function joinCardHTML() {
    var nick = esc(savedNick());
    var jc = esc(UI.joinCode || "");
    return (
      '<div class="card rm-invite-card">' +
      '<div class="block-head"><span class="step-no">1</span><div><h2>초대받았어요</h2>' +
      "<p>방 코드와 내 이름만 적으면 들어가요</p></div></div>" +
      '<div class="rm-field"><label for="rmJoinCode">방 코드</label>' +
      '<input class="rm-in rm-code-in" id="rmJoinCode" maxlength="12" value="' + jc + '" placeholder="예: BG7K2" autocapitalize="characters" autocomplete="off" /></div>' +
      '<div class="rm-field"><label for="rmJoinNick">내 이름</label>' +
      '<input class="rm-in" id="rmJoinNick" maxlength="12" value="' + nick + '" placeholder="예: 진원" /></div>' +
      '<button class="rm-cta sky" type="button" data-act="rmJoin">이 방에 들어가기</button>' +
      "</div>"
    );
  }

  /* ------------------------------------------- 📋 내 여행 (개인 여행 + 단체 여행)
     하단 한 탭에서 ① 개인 여행(내 폰에 저장한 여행) ② 단체 여행(모임방)을
     나눠 보고, 눌러서 열고, 줄마다 '삭제'로 지울 수 있게 한다. */
  function personalTrips() {
    var b = bridge();
    return b && b.savedTrips ? b.savedTrips() : [];
  }

  function tripWhenText(t) {
    var n = Number(t && t.nights) || 0;
    return n > 0 ? n + "박 " + (n + 1) + "일" : "당일치기";
  }

  /* 개인 여행 한 줄 */
  function personalRowHTML(t, i) {
    var nm = String(t.name || "").trim() || t.dest || "내 여행";
    var meta = [];
    if (t.date) meta.push(t.date);
    meta.push(tripWhenText(t));
    if (t.dest) meta.push(t.dest);
    return (
      '<li class="mt-row">' +
      '<button class="mt-open" type="button" data-act="rmSavedOpen" data-i="' + i + '">' +
      '<b><span aria-hidden="true">✈️</span> ' + esc(nm) + (t.confirmed ? ' <i class="mt-chip">확정</i>' : "") + "</b>" +
      "<small>" + esc(meta.join(" · ")) + "</small></button>" +
      '<button class="mt-del" type="button" data-act="rmSavedDelAsk" data-i="' + i + '" aria-label="이 여행 삭제">삭제</button>' +
      "</li>"
    );
  }

  /* 단체 여행(모임방) 한 줄 */
  function roomRowHTML(R) {
    var meta = ["코드 " + R.code];
    var mem = memberList(R).length;
    if (mem) meta.push(mem + "명");
    var t = roomTrip(R);
    if (t) meta.push(t.dest + " · " + tripWhenText(t) + " · " + t.pax + "명");
    if (R.updatedAt) meta.push(fmtDay(R.updatedAt));
    return (
      '<li class="mt-row is-room">' +
      '<button class="mt-open" type="button" data-act="rmRoomOpen" data-code="' + esc(R.code) + '">' +
      '<b><span aria-hidden="true">👥</span> ' + esc(R.name || R.code) + "</b>" +
      "<small>" + esc(meta.join(" · ")) + "</small></button>" +
      '<button class="mt-del" type="button" data-act="rmDelAsk" data-code="' + esc(R.code) + '" aria-label="이 모임방 삭제">삭제</button>' +
      "</li>"
    );
  }

  /* v98 — '새 모임방 만들기' 칸은 없앴다 (기존 단체 여행 목록·열기·삭제만 남긴다) */

  /* 📋 내 여행 화면 (개인 여행 + 단체 여행) */
  function myTripsHTML() {
    var rooms = roomListSorted();
    var trips = personalTrips();
    return (
      inviteBannerHTML() +
      '<div class="card mt-card">' +
      '<div class="mt-sec">' +
      '<h3><span aria-hidden="true">✈️</span> 개인 여행 <b>' + trips.length + "</b></h3>" +
      (trips.length
        ? '<ul class="mt-list">' + trips.map(personalRowHTML).join("") + "</ul>"
        : '<p class="mt-empty">아직 저장한 개인 여행이 없어요</p>') +
      "</div>" +
      '<div class="mt-sec">' +
      '<h3><span aria-hidden="true">👥</span> 단체 여행 <b>' + rooms.length + "</b></h3>" +
      (rooms.length
        ? '<ul class="mt-list">' + rooms.map(roomRowHTML).join("") + "</ul>"
        : '<p class="mt-empty">아직 단체 여행(모임방)이 없어요</p>') +
      "</div>" +
      '<div class="mt-acts">' +
      '<button class="rm-btn mint" type="button" data-act="newplan"><span aria-hidden="true">✈️</span> 새 여행 짜기</button>' +
      '<button class="rm-btn ghost" type="button" data-act="rmJoinNew"><span aria-hidden="true">🔑</span> 코드로 들어가기</button>' +
      "</div>" +
      '<p class="rm-note">' +
      (remoteOn()
        ? "🟢 함께 보기 연결됨 · 누구 폰에서나 같은 화면이에요."
        : "📱 이 폰에만 저장 중 · 연결하면 함께 볼 수 있어요.") +
      "</p></div>"
    );
  }

  /* 방 하나를 열었을 때 — 머리 · 시간표 · 대화 · 삭제 */
  function roomDetailHTML(R) {
    return (
      '<button class="mt-back" type="button" data-act="rmListBack">‹ 내 여행 목록</button>' +
      inviteBannerHTML() +
      headHTML(R) +
      ttHTML(R) +
      '<div class="mt-danger">' +
      '<button class="mt-leave-btn' + (leaveArm && now() - leaveArm < 5000 ? " is-armed" : "") + '" type="button" data-act="rmLeaveAsk">' +
      '<span aria-hidden="true">🚪</span> ' + (leaveArm && now() - leaveArm < 5000 ? "정말 나갈까요?" : "이 모임방 나가기") + "</button>" +
      '<button class="mt-danger-btn" type="button" data-act="rmDelAsk" data-code="' + esc(R.code) + '">' +
      '<span aria-hidden="true">🗑️</span> 이 모임방 삭제</button>' +
      "<p>나가면 내 목록에서 빠지고, 삭제하면 일정·대화·체크리스트가 모두 사라져요.</p></div>" +
      tailHTML()
    );
  }

  function roomListSorted() {
    var list = Object.keys(ROOMS)
      .map(function (k) {
        return ROOMS[k];
      })
      .filter(function (R) {
        return R && R.code;
      });
    list.sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    return list;
  }

  function tailHTML() {
    return (
      '<p class="fine" style="text-align:center;margin:2px 0 14px">' +
      "여행이 끝나도 이 방의 일정·사진은 그대로 남아 있어요." +
      "</p>"
    );
  }

  /* --------------------------------------------------------------- 렌더 */
  var needRender = false;

  function isTyping() {
    var a = document.activeElement;
    if (!a) return false;
    var box = $("#roomBody");
    if (!box || !box.contains(a)) return false;
    // 값만 살려서 다시 그리는 칸들은 기다리지 않는다
    if (a.id === "rmChatIn") return false;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  }

  function render() {
    var box = $("#roomBody");
    if (!box) return;
    if (isTyping()) {
      needRender = true;
      return;
    }
    needRender = false;

    var R = room();
    // 목록 보기(📋 내 여행) — 방이 열려 있어도 목록을 먼저 보여 준다
    if (!R || rmView !== "room") {
      box.innerHTML = myTripsHTML();
      if (document.body.dataset.tab === "chat") renderChat();
      return;
    }
    syncTripToApp();
    // 💬 대화 · ✅ 같이 체크 · 📸 단체 앨범은 각각 방 안·준비물·추억앨범에서 본다
    // (모임방 안은 시간 계획표 · 대화에 집중)
    box.innerHTML = roomDetailHTML(R);
    hydratePhotos();
    hydrateMemPhotos();
    glanceAfterRender();
    if (document.body.dataset.tab === "chat") renderChat();
    // 시간표가 바뀌었으면(내가 고쳤거나 다른 폰이 고쳤거나) 열려 있는 여행안내 도우미도 맞춘다
    var gb = bridge();
    if (gb && gb.guideChanged) gb.guideChanged();
  }

  function hydratePhotos() {
    var imgs = Array.prototype.slice.call(document.querySelectorAll("#roomBody img[data-pid], #roomBody img[data-cimg]"));
    imgs.forEach(function (img) {
      if (img.getAttribute("src")) return;
      var id = img.getAttribute("data-pid") || img.getAttribute("data-cimg");
      PhotoStore.get(id).then(function (d) {
        if (d && typeof d === "string") img.src = d;
        else if (!d) {
          var p = img.parentNode;
          if (p) p.classList.add("is-gone");
        }
      });
    });
  }

  function updateSyncBadge() {
    var el = $("#rmSyncTxt");
    if (!el) return;
    if (!UI.sync) return;
    var box = el.parentNode;
    if (UI.sync.ok) {
      el.textContent = "실시간 연결됨 · 5분마다 새로고침";
      if (box && box.classList) box.classList.remove("is-off");
    } else {
      el.textContent = "⚠️ 연결이 잠시 끊겼어요 · 다시 연결하는 중";
      if (box && box.classList) box.classList.add("is-off");
    }
  }

  function scrollTo(sel) {
    var el = $(sel);
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - 8;
    window.scrollTo({ top: y, behavior: "smooth" });
  }

  /* ------------------------------------------------------------- 동작들 */
  function doCreate() {
    var nameI = $("#rmName");
    var nickI = $("#rmNick");
    var codeI = $("#rmCode");
    var nick = ((nickI && nickI.value) || "").trim().slice(0, 12);
    var name = ((nameI && nameI.value) || "").trim().slice(0, 24) || suggestName();
    var typed = normCode((codeI && codeI.value) || "");
    if (!nick) {
      toast("내 이름을 적어 주세요 (예: 영철)");
      if (nickI) nickI.focus();
      return;
    }
    var code = typed || genCode();
    if (ROOMS[code]) {
      toast("이미 쓰고 있는 코드예요. 다른 코드로 해 주세요");
      return;
    }
    var go = function () {
      var R = newRoom(code, name, nick);
      joinAsMember(R, nick);
      ROOMS[code] = R;
      CUR = { code: code, nick: nick };
      rmView = "room";
      saveCur();
      UI.day = 1;
      saveUI();
      persist();
      render();
      startPoll();
      var bid = bridge();
      if (bid) bid.goTab("room");
      toast("모임방을 만들었어요! 초대 링크를 보내 보세요 🎉");
    };
    if (remoteOn()) {
      remoteGet(code).then(function (data) {
        if (data) toast("이미 있는 방 코드예요. 다른 코드로 해 주세요");
        else go();
      }).catch(function () {
        go();
      });
    } else {
      go();
    }
  }

  function doJoin(codeRaw, nickRaw) {
    var code = normCode(codeRaw);
    var nick = String(nickRaw || "").trim().slice(0, 12);
    if (!code) {
      toast("방 코드를 적어 주세요");
      return;
    }
    if (!nick) {
      toast("내 이름을 적어 주세요");
      return;
    }
    var open = function (R) {
      joinAsMember(R, nick);
      ROOMS[code] = R;
      CUR = { code: code, nick: nick };
      rmView = "room";
      saveCur();
      saveUI();
      persist();
      UI.joinCode = "";
      UI.day = 1;
      saveUI();
      render();
      startPoll();
      var bid = bridge();
      if (bid) bid.goTab("room");
      toast(R.name + " 방에 들어왔어요 👋");
    };
    var local = ROOMS[code];
    if (local) {
      open(local);
      return;
    }
    if (remoteOn()) {
      remoteGet(code).then(function (data) {
        if (!data) {
          toast("그 코드의 방을 찾지 못했어요. 코드를 다시 확인해 주세요");
          return;
        }
        var R = mergeRoom({ code: code, name: data.name || "모임방 " + code, members: {}, checks: [], chat: [], photos: [], timetable: {}, days: 1, createdAt: now(), updatedAt: 0 }, data);
        R.code = code;
        R.members = data.members || {};
        open(R);
      }).catch(function () {
        toast("공용 저장소에 연결하지 못했어요. 잠시 뒤 다시 해 주세요");
      });
      return;
    }
    // 공용 저장소가 없으면 이 폰에서만 미리 보기
    var R2 = newRoom(code, "모임방 " + code, nick);
    open(R2);
  }

  function doJoinInvite() {
    UI.joinCode = UI.joinCode || "";
    var code = UI.joinCode;
    var nick = myNick() || savedNick();
    if (!nick) {
      toast("방 설정에서 내 이름을 먼저 정해 주세요");
      return;
    }
    doJoin(code, nick);
  }

  function addItem() {
    var R = room();
    if (!R) return;
    var t = ($("#rmTTime") || {}).value || "";
    var title = (($("#rmTTitle") || {}).value || "").trim().slice(0, 40);
    var place = (($("#rmTPlace") || {}).value || "").trim().slice(0, 40);
    var who = (($("#rmTWho") || {}).value || "").trim().slice(0, 12);
    if (!title) {
      toast("무엇을 하는지 적어 주세요");
      var ti = $("#rmTTitle");
      if (ti) ti.focus();
      return;
    }
    var day = UI.day;
    R.timetable = R.timetable || {};
    R.timetable[day] = R.timetable[day] || [];
    R.timetable[day].push({ id: uid("t"), time: t, title: title, place: place, who: who, updated: now() });
    persist();
    render();
    toast(day + "일차에 넣었어요 ⏰");
  }

  function saveItem(id) {
    var R = room();
    if (!R) return;
    var list = (R.timetable || {})[UI.day] || [];
    var it = list.filter(function (x) {
      return x.id === id;
    })[0];
    if (!it) return;
    it.time = ($("#rmTTime") || {}).value || it.time;
    it.title = (($("#rmTTitle") || {}).value || "").trim().slice(0, 40) || it.title;
    it.place = (($("#rmTPlace") || {}).value || "").trim().slice(0, 40);
    it.who = (($("#rmTWho") || {}).value || "").trim().slice(0, 12);
    it.updated = now();
    UI.editId = "";
    persist();
    render();
    toast("일정을 고쳤어요 ✏️");
  }

  function delItem(id) {
    var R = room();
    if (!R) return;
    var list = (R.timetable || {})[UI.day] || [];
    var it = list.filter(function (x) {
      return x.id === id;
    })[0];
    if (!it) return;
    if (!it.delArmed) {
      it.delArmed = true;
      it.updated = now();
      render();
      toast("한 번 더 누르면 지워요");
      setTimeout(function () {
        var cur = (R.timetable || {})[UI.day] || [];
        var x = cur.filter(function (y) {
          return y.id === id;
        })[0];
        if (x && x.delArmed) {
          x.delArmed = false;
          render();
        }
      }, 3500);
      return;
    }
    it.deleted = true;
    it.delArmed = false;
    it.updated = now();
    persist();
    render();
    toast("일정을 지웠어요");
  }

  function addCheck() {
    var R = room();
    if (!R) return;
    var inp = $("#rmCkIn");
    var v = ((inp && inp.value) || "").trim().slice(0, 40);
    if (!v) {
      toast("할 일을 적어 주세요");
      if (inp) inp.focus();
      return;
    }
    R.checks = R.checks || [];
    R.checks.push({ id: uid("k"), text: v, done: false, by: "", at: 0, updated: now() });
    persist();
    render();
    toast("체크할 일에 넣었어요 ✅");
  }

  function toggleCheck(id, by) {
    var R = room();
    if (!R) return;
    var c = (R.checks || []).filter(function (x) {
      return x.id === id;
    })[0];
    if (!c) return;
    c.done = !c.done;
    c.by = c.done ? by || myNick(R) : "";
    c.at = c.done ? now() : 0;
    c.updated = now();
    persist();
    render();
  }

  /* 골라 둔 준비물을 '같이 체크'에 등록한다 */
  function addPicked() {
    var R = room();
    if (!R) return;
    var rows = pickRows(R);
    var ids = Object.keys(pickSel).filter(function (k) {
      return pickSel[k];
    });
    if (!ids.length) {
      toast("먼저 등록할 준비물을 골라 주세요");
      return;
    }
    R.checks = R.checks || [];
    var t = now();
    var added = 0;
    ids.forEach(function (id) {
      var o = rows.filter(function (x) {
        return x.id === id;
      })[0];
      if (!o || pickInRoom(R, id)) return;
      R.checks.push({ id: uid("k"), text: o.t, done: false, by: "", at: 0, updated: t, pk: pickKey(id), pid: id });
      added++;
    });
    pickSel = {};
    if (!added) {
      render();
      toast("이미 다 들어 있어요 👍");
      return;
    }
    persist();
    render();
    toast(added + "개를 같이 체크에 넣었어요 ✅");
  }

  function delCheck(id) {
    var R = room();
    if (!R) return;
    var c = (R.checks || []).filter(function (x) {
      return x.id === id;
    })[0];
    if (!c) return;
    if (!c.delArmed) {
      c.delArmed = true;
      c.updated = now();
      render();
      toast("한 번 더 누르면 지워요");
      setTimeout(function () {
        if (c.delArmed) {
          c.delArmed = false;
          render();
        }
      }, 3500);
      return;
    }
    c.deleted = true;
    c.delArmed = false;
    c.updated = now();
    persist();
    render();
  }

  /* '🧹 미체크 항목 모두 지우기' — 접어 둔 미체크 기본 항목을 방에서 지운다
     (체크한 것과 내가 직접 넣은 것은 그대로 둔다. 방 사람 모두에게서 사라진다) */
  function clearRestChecks() {
    var R = room();
    if (!R) return;
    var n = 0;
    var t = now();
    (R.checks || []).forEach(function (c) {
      if (!c || c.deleted || checkIsMine(c)) return;
      c.deleted = true;
      c.updated = t;
      n++;
    });
    ckClearArm = 0;
    UI.ckMore = false;
    if (!n) {
      render();
      toast("지울 미체크 항목이 없어요");
      return;
    }
    persist();
    render();
    toast(n + "개 미체크 항목을 지웠어요. 방 사람 모두에게서 사라져요");
  }

  function sendChat() {
    var R = room();
    if (!R) return;
    var inp = $("#rmChatIn");
    var text = ((inp && inp.value) || "").trim().slice(0, 500);
    if (!text) return;
    R.chat = R.chat || [];
    R.chat.push({ id: uid("m"), cid: clientId(), nick: myNick(R) || "이름 없음", text: text, at: now(), updated: now() });
    if (inp) inp.value = "";
    persist();
    render();
    var n = $("#rmChatIn");
    if (n) n.focus();
  }

  /* ----------------------------------------- 대화방에 사진·파일 붙이기 */
  var CHAT_MAX_FILE = 10 * 1024 * 1024;

  function pushChat(R, obj) {
    R.chat = R.chat || [];
    obj.id = obj.id || uid("m");
    obj.cid = obj.cid || clientId();
    obj.nick = obj.nick || myNick(R) || "이름 없음";
    obj.at = obj.at || now();
    obj.updated = now();
    R.chat.push(obj);
    return obj;
  }

  // 업로드가 끝난 뒤에는 방금 넣은 객체가 아니라 '지금 방에 있는' 메시지를 찾아 고친다
  // (4초마다 합치기가 돌면 목록이 새 객체로 바뀌어 있을 수 있음)
  function patchChat(id, patch) {
    var R = room();
    if (!R) return;
    var cur = (R.chat || []).filter(function (x) {
      return x.id === id;
    })[0];
    if (!cur) return;
    Object.keys(patch).forEach(function (k) {
      cur[k] = patch[k];
    });
    cur.updated = now();
    persist();
    render();
  }

  // 이 폰 미리보기용 사진은 IndexedDB에 넣고, 화면에 바로 보이게 한다
  function showLocalPhoto(id, dataUrl) {
    var el = document.querySelector('#roomBody img[data-cimg="' + id + '"]');
    if (el && !el.getAttribute("src")) el.src = dataUrl;
  }

  // 저장소 경로에 쓰는 이름은 반드시 영문·숫자만 (한글 파일명으로 생기는 주소 오류 방지)
  function safeExt(name, mime) {
    var m = /\.([A-Za-z0-9]{1,8})$/.exec(String(name || ""));
    if (m) return m[1].toLowerCase();
    var byMime = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/gif": "gif",
      "image/webp": "webp",
      "application/pdf": "pdf",
      "text/plain": "txt",
      "text/csv": "csv",
    };
    return byMime[String(mime || "").toLowerCase()] || "bin";
  }

  function uploadChatPhoto(R, id, dataUrl) {
    var c = cfg();
    var path = "chat/" + R.code + "/" + id + ".jpg";
    return fetch(dataUrl)
      .then(function (r) {
        return r.blob();
      })
      .then(function (blob) {
        return fetch(c.url + "/storage/v1/object/bk-photos/" + path, {
          method: "POST",
          headers: {
            apikey: c.key,
            Authorization: "Bearer " + c.key,
            "Content-Type": "image/jpeg",
            "x-upsert": "true",
            "cache-control": "3600",
          },
          body: blob,
        });
      })
      .then(function (r) {
        if (!r.ok) throw new Error("upload_" + r.status);
        return c.url + "/storage/v1/object/public/bk-photos/" + path;
      });
  }

  function uploadChatFile(R, id, file) {
    var c = cfg();
    var path = "chatfiles/" + R.code + "/" + id + "." + safeExt(file.name, file.type);
    return fetch(c.url + "/storage/v1/object/bk-photos/" + path, {
      method: "POST",
      headers: {
        apikey: c.key,
        Authorization: "Bearer " + c.key,
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "true",
        "cache-control": "3600",
      },
      body: file,
    }).then(function (r) {
      if (!r.ok) throw new Error("upload_" + r.status);
      return c.url + "/storage/v1/object/public/bk-photos/" + path;
    });
  }

  function sendPhotoFiles(files) {
    var R = room();
    if (!R) return;
    var arr = Array.prototype.slice.call(files || []).slice(0, 6);
    if (!arr.length) return;
    UI.attach = false;
    toast(arr.length > 1 ? "사진 " + arr.length + "장 보내는 중이에요…" : "사진 보내는 중이에요…");
    var chain = Promise.resolve();
    var sent = 0;
    arr.forEach(function (f) {
      chain = chain.then(function () {
        return shrinkImage(f).then(function (dataUrl) {
          if (!dataUrl) {
            toast(photoFailMsg(f));
            return;
          }
          var m = pushChat(R, { kind: "photo", img: "", text: "" });
          sent++;
          persist();
          render();
          var local = PhotoStore.put(m.id, dataUrl);
          if (!remoteOn()) {
            return local.then(function () {
              showLocalPhoto(m.id, dataUrl);
            });
          }
          return local
            .then(function () {
              showLocalPhoto(m.id, dataUrl);
              return uploadChatPhoto(R, m.id, dataUrl);
            })
            .then(function (u) {
              patchChat(m.id, { img: u });
            })
            .catch(function () {});
        });
      });
    });
    chain.then(function () {
      if (!sent) return;
      persist();
      render();
      toast(sent + "장 보냈어요 📷");
    });
  }

  function sendOneFile(file) {
    var R = room();
    if (!R || !file) return;
    UI.attach = false;
    if (file.size > CHAT_MAX_FILE) {
      toast("📎 파일은 10MB까지만 보낼 수 있어요 (이 파일은 " + sizeText(file.size) + ")");
      render();
      return;
    }
    var m = pushChat(R, {
      kind: "file",
      fileName: String(file.name || "파일").slice(0, 120),
      fileSize: file.size || 0,
      fileType: String(file.type || ""),
      fileUrl: "",
      text: "",
    });
    persist();
    render();
    if (!remoteOn()) {
      PhotoStore.put(m.id, file);
      toast("파일을 붙였어요 📎");
      return;
    }
    toast("파일 올리는 중이에요… (" + sizeText(file.size) + ")");
    uploadChatFile(R, m.id, file)
      .then(function (u) {
        patchChat(m.id, { fileUrl: u });
        toast("파일을 보냈어요 📎");
      })
      .catch(function () {
        PhotoStore.put(m.id, file);
        toast("파일을 올리지 못했어요. 이 폰에는 남겨 두었어요");
      });
  }

  function openChatFile(id) {
    var R = room();
    if (!R) return;
    var m = (R.chat || []).filter(function (x) {
      return x.id === id;
    })[0];
    if (!m) return;
    var go = function (href, revoke, newTab) {
      var a = document.createElement("a");
      a.href = href;
      a.download = m.fileName || "bk-travel-file";
      if (newTab) a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (revoke)
        setTimeout(function () {
          URL.revokeObjectURL(href);
        }, 5000);
    };
    if (m.fileUrl) {
      go(m.fileUrl, false, true);
      return;
    }
    PhotoStore.get(id).then(function (blob) {
      if (!blob || typeof blob === "string") {
        toast("이 파일은 이 폰에 없어요. 보낸 사람 폰에서 내려받을 수 있어요");
        return;
      }
      go(URL.createObjectURL(blob), true, false);
    });
  }

  /* ------------------------------------------ 메시지 지우기 · 방 나가기 · 기록 보관 */
  function delChatMsg(id) {
    var R = room();
    if (!R) return;
    var m = (R.chat || []).filter(function (x) {
      return x.id === id;
    })[0];
    if (!m) return;
    var me = clientId();
    if (m.cid !== me && R.hostId !== me) {
      toast("내가 보낸 말만 지울 수 있어요");
      return;
    }
    if (!delArm[id] || now() - delArm[id] > 5000) {
      delArm[id] = now();
      render();
      toast("한 번 더 누르면 지워요");
      setTimeout(function () {
        if (delArm[id] && now() - delArm[id] >= 5000) {
          delete delArm[id];
          render();
        }
      }, 5200);
      return;
    }
    delete delArm[id];
    m.deleted = true;
    m.updated = now();
    persist();
    render();
    toast("메시지를 지웠어요");
  }

  /* --------------------------------------------------- 나가기
     나가기: 입장자 목록에서 빠지고 내 폰 방 목록에서도 지운다 (다시 들어가기는 코드로).
     버튼은 💬 대화방 탭에만 둔다. */
  /* 지운 방 대신에 열 다음 방 (최근에 쓴 방부터) */
  function nextRoomAfter(code) {
    var list = Object.keys(ROOMS)
      .map(function (c) {
        return ROOMS[c];
      })
      .filter(function (r) {
        return r && r.code && r.code !== code;
      });
    list.sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    return list[0] || null;
  }

  /* 방을 하나 열거나(다른 방이 있으면) 빈 화면으로 돌아간다 */
  function openRoomOrEmpty(R) {
    if (R) {
      var m = R.members && R.members[clientId()];
      var nick = (m && m.nick) || savedNick() || "나";
      CUR = { code: R.code, nick: nick };
      rmView = "room";
      saveCur();
      joinAsMember(R, nick, true);
      UI.day = 1;
      saveUI();
      startPoll();
      render();
      renderChat();
      pull();
      return;
    }
    CUR = null;
    rmView = "list";
    saveCur();
    stopPoll();
    render();
    renderChat();
  }

  function closeModalBox() {
    var el = $("#rmModal");
    if (el) el.hidden = true;
    document.body.style.overflow = "";
  }

  /* ------------------------------------------------- 실수 방지 확인 창
     줄의 '삭제'를 누르면 바로 지우지 않고 한 번 더 묻는다.
     · 모임방: 이 폰 목록 + 공용 저장소(bk_rooms)에서 함께 지운다
     · 개인 여행: 📋 내 여행 기록에서만 지운다 */
  function openConfirm(c) {
    var body = $("#rmModalBody");
    if (!body) return;
    var title = "";
    var name = "";
    var warn = "";
    var go = "삭제하기";
    if (c.kind === "room") {
      var R = ROOMS[c.code];
      if (!R) return;
      title = "모임방을 삭제할까요?";
      name = (R.name || R.code) + " (" + R.code + ")";
      warn = "삭제하면 방의 일정·대화·체크리스트가 모두 지워집니다.<br>되돌릴 수 없어요.";
      if (remoteOn()) warn += "<br>함께 쓰는 방이라 다른 사람 폰에서도 사라져요.";
    } else {
      var t = personalTrips()[Number(c.i)];
      if (!t) return;
      title = "이 여행을 지울까요?";
      name = String(t.name || "").trim() || t.dest || "내 여행";
      warn = "저장해 둔 이 여행 기록이 사라져요.<br>되돌릴 수 없어요.";
    }
    cfm = c;
    body.innerHTML =
      '<div class="rm-conf">' +
      '<div class="rm-conf-ico" aria-hidden="true">🗑️</div>' +
      "<h3>" + esc(title) + "</h3>" +
      '<p class="rm-conf-name">' + esc(name) + "</p>" +
      '<p class="rm-conf-warn">' + warn + "</p>" +
      '<div class="rm-conf-btns">' +
      '<button class="rm-btn ghost" type="button" data-act="rmCfmCancel">그만두기</button>' +
      '<button class="rm-btn danger" type="button" data-act="rmCfmGo">' + esc(go) + "</button>" +
      "</div></div>";
    var ttl = $("#rmModalTitle");
    if (ttl) ttl.textContent = c.kind === "room" ? "모임방 삭제" : "여행 삭제";
    $("#rmModal").hidden = false;
    document.body.style.overflow = "hidden";
    if (window.BKI18N) window.BKI18N.apply($("#rmModal"));
  }

  function closeConfirm() {
    cfm = null;
    closeModalBox();
  }

  function doConfirm() {
    var c = cfm;
    if (!c) return;
    if (c.kind === "room") {
      doDeleteRoom(c.code);
      return;
    }
    cfm = null;
    closeModalBox();
    var b = bridge();
    if (b && b.savedDelete) b.savedDelete(Number(c.i));
    render();
  }

  /* 모임방 삭제 — 확인을 받은 뒤 이 폰과 공용 저장소에서 함께 지운다 */
  function doDeleteRoom(code) {
    code = normCode(code);
    var R = ROOMS[code];
    if (!R) return;
    var wasCur = !!(CUR && CUR.code === code);
    delete ROOMS[code];
    saveRooms();
    delete pulledOnce[code];
    if (wasCur) {
      CUR = null;
      saveCur();
      stopPoll();
    }
    rmView = "list";
    leaveArm = 0;
    delArm = {};
    UI.attach = false;
    UI.editId = "";
    UI.day = 1;
    saveUI();
    cfm = null;
    closeModalBox();
    render();
    renderChat();
    var b = bridge();
    if (b && b.roomGone) b.roomGone(code); // 이 방 여행으로 짜 둔 계획이면 내 여행으로 돌린다
    if (b && b.refreshRooms) b.refreshRooms(); // 첫 화면·헤더의 숫자를 바로 맞춘다
    window.scrollTo({ top: 0, behavior: "auto" });
    if (!remoteOn()) {
      toast("모임방을 삭제했어요");
      return;
    }
    toast("모임방을 삭제했어요. 함께 보는 저장소에서도 지웠어요");
    remoteDelete(code).catch(function () {
      toast("이 폰에서는 지웠어요. 공용 저장소는 잠시 뒤 다시 정리해 주세요");
    });
  }

  function doLeave() {
    var R = room();
    if (!R) return;
    var code = R.code;
    var cid = clientId();
    var nick = myNick(R) || "이름 없음";
    R.members = R.members || {};
    delete R.members[cid];
    R.chat = R.chat || [];
    R.chat.push({ id: uid("s"), sys: true, cid: cid, nick: nick, text: nick + " 님이 나갔어요", at: now(), updated: now() });
    R.updatedAt = now();
    ROOMS[code] = R;
    saveRooms();
    if (remoteOn()) {
      remotePush(JSON.parse(JSON.stringify(R))).catch(function () {});
    }
    // 내 폰 방 목록에서도 빠진다 (다시 보려면 방 코드로 들어오면 돼요)
    delete ROOMS[code];
    saveRooms();
    leaveArm = 0;
    delArm = {};
    UI.attach = false;
    UI.editId = "";
    UI.day = 1;
    saveUI();
    closeModalBox();
    var next = nextRoomAfter(code);
    openRoomOrEmpty(next);
    toast(
      next
        ? "방에서 나왔어요. ‘" + (next.name || next.code) + "’ 대화방으로 옮겼어요"
        : "방에서 나왔어요. 내 방 목록에서도 빠졌어요. 사진은 내 여행 앨범에 그대로 남아 있어요"
    );
  }

  /* 사진 줄이기 — 앱의 공용 사진 도구(app.js의 window.BK_IMG)를 그대로 쓴다.
     createImageBitmap → objectURL → FileReader 순서로 열고,
     갤럭시·아이폰 고효율(HEIC) 사진은 JPG로 바꾸서 저장한다. */
  function photoFailMsg(file) {
    var IMG = window.BK_IMG;
    return IMG && IMG.hint ? IMG.hint(file) : "이 사진은 열 수 없어요: " + ((file && file.name) || "사진");
  }
  function shrinkImage(file) {
    var IMG = window.BK_IMG;
    if (!IMG || !IMG.prepare) return Promise.resolve("");
    return IMG.prepare(file)
      .then(function (h) {
        if (!h) return "";
        var out = "";
        try {
          var made = h.draw(1080, 0.8, true);
          out = (made && made.url) || "";
        } catch (e) {
          out = "";
        }
        h.release();
        if (out) return out;
        // 캔버스가 안 되는 작은 사진은 원본 그대로
        if (file && file.size && file.size <= IMG.small) return IMG.dataUrl(file);
        return "";
      })
      .catch(function () {
        return "";
      });
  }

  function uploadPhoto(R, id, dataUrl) {
    var c = cfg();
    return fetch(dataUrl)
      .then(function (r) {
        return r.blob();
      })
      .then(function (blob) {
        return fetch(c.url + "/storage/v1/object/bk-photos/" + encodeURIComponent(R.code) + "/" + id + ".jpg", {
          method: "POST",
          headers: {
            apikey: c.key,
            Authorization: "Bearer " + c.key,
            "Content-Type": "image/jpeg",
            "x-upsert": "true",
            "cache-control": "3600",
          },
          body: blob,
        });
      })
      .then(function (r) {
        if (!r.ok) throw new Error("upload_" + r.status);
        return c.url + "/storage/v1/object/public/bk-photos/" + encodeURIComponent(R.code) + "/" + id + ".jpg";
      });
  }

  /* ------------------------------------------------ 사진에 담긴 시간·위치 */
  // 사진(JPEG)에 저장된 촬영일시·GPS를 읽는다 (라이브러리 없이 EXIF만 가볍게)
  function exifInfo(file) {
    return new Promise(function (res) {
      var out = { takenAt: 0, lat: null, lng: null };
      var isJpg = /^image\/jpe?g$/i.test(file.type || "") || /\.jpe?g$/i.test(file.name || "");
      if (!isJpg) return res(out);
      var fr = new FileReader();
      fr.onload = function () {
        try {
          out = parseExif(new DataView(fr.result));
        } catch (e) {}
        res(out);
      };
      fr.onerror = function () {
        res(out);
      };
      try {
        fr.readAsArrayBuffer(file.slice(0, 256 * 1024));
      } catch (e) {
        res(out);
      }
    });
  }

  function parseExif(dv) {
    var out = { takenAt: 0, lat: null, lng: null };
    try {
      if (!dv || dv.byteLength < 12 || dv.getUint16(0, false) !== 0xffd8) return out;
      var off = 2;
      var app1 = -1;
      while (off + 4 <= dv.byteLength) {
        if (dv.getUint8(off) !== 0xff) {
          off++;
          continue;
        }
        var mk = dv.getUint8(off + 1);
        if (mk === 0xda || mk === 0xd9) break;
        if (mk === 0xd8 || mk === 0x01 || (mk >= 0xd0 && mk <= 0xd7)) {
          off += 2;
          continue;
        }
        var size = dv.getUint16(off + 2, false);
        if (size < 2) break;
        if (mk === 0xe1 && dv.getUint8(off + 4) === 0x45 && dv.getUint8(off + 5) === 0x78 && dv.getUint8(off + 6) === 0x69 && dv.getUint8(off + 7) === 0x66) {
          app1 = off + 10; // "Exif\0\0" 다음부터 TIFF 헤더
          break;
        }
        off += 2 + size;
      }
      if (app1 < 0) return out;
      var le = dv.getUint16(app1, false) === 0x4949;
      if (!le && dv.getUint16(app1, false) !== 0x4d4d) return out;
      if (dv.getUint16(app1 + 2, le) !== 0x002a) return out;
      var u16 = function (p) {
        return dv.getUint16(p, le);
      };
      var u32 = function (p) {
        return dv.getUint32(p, le);
      };
      var rat = function (p) {
        var d = dv.getUint32(p + 4, le);
        return dv.getUint32(p, le) / (d || 1);
      };
      var walk = function (start, cb) {
        if (start + 2 > dv.byteLength) return;
        var n = u16(start);
        for (var i = 0; i < n; i++) {
          var e = start + 2 + i * 12;
          if (e + 12 > dv.byteLength) break;
          cb(u16(e), u16(e + 2), u32(e + 4), u32(e + 8), e + 8);
        }
      };
      var ifd0 = app1 + u32(app1 + 4);
      var exifOff = 0;
      var gpsOff = 0;
      walk(ifd0, function (tag, type, cnt, val) {
        if (tag === 0x8769) exifOff = app1 + val;
        else if (tag === 0x8825) gpsOff = app1 + val;
      });
      if (exifOff) {
        walk(exifOff, function (tag, type, cnt, val, valPos) {
          if (tag !== 0x9003) return; // DateTimeOriginal
          var p = cnt > 4 ? app1 + val : valPos;
          var s = "";
          for (var i = 0; i < cnt && p + i < dv.byteLength; i++) {
            var c = dv.getUint8(p + i);
            if (!c) break;
            s += String.fromCharCode(c);
          }
          var m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s.trim());
          if (m) {
            var d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
            if (!isNaN(d.getTime())) out.takenAt = d.getTime();
          }
        });
      }
      if (gpsOff) {
        var latRef = "";
        var lngRef = "";
        var lat = null;
        var lng = null;
        walk(gpsOff, function (tag, type, cnt, val, valPos) {
          var wide = cnt * (type === 5 ? 8 : type === 3 ? 2 : type === 4 ? 4 : 1) > 4;
          var p = wide ? app1 + val : valPos;
          if (tag === 1) latRef = String.fromCharCode(dv.getUint8(p));
          else if (tag === 3) lngRef = String.fromCharCode(dv.getUint8(p));
          else if (tag === 2 && cnt >= 3) lat = rat(p) + rat(p + 8) / 60 + rat(p + 16) / 3600;
          else if (tag === 4 && cnt >= 3) lng = rat(p) + rat(p + 8) / 60 + rat(p + 16) / 3600;
        });
        if (lat != null && lng != null && isFinite(lat) && isFinite(lng) && (lat || lng)) {
          out.lat = latRef === "S" ? -lat : lat;
          out.lng = lngRef === "W" ? -lng : lng;
        }
      }
    } catch (e) {}
    return out;
  }

  /* 추억앨범에서 고른 여행(방 또는 내 여행)에 사진을 넣는다.
     모임방 여행이면 방 photos에 넣고 공용 저장소(bk-photos 버킷)에도 올려 일행과 바로 나눈다. */
  function addMemPhotos(code, files, memo) {
    if (!code) return;
    var arr = Array.prototype.slice.call(files || []).slice(0, 12);
    if (!arr.length) return;
    var list = memories();
    var trip = memTrip(list, code);
    if (!trip) {
      var src = albumTrips().filter(function (t) {
        return t.code === code;
      })[0];
      trip = src || { code: code, name: "여행 사진첩", days: 1, createdAt: now(), updatedAt: 0, photos: [] };
      list.push(trip);
    }
    var R = ROOMS[code] || null;
    var memoText = String(memo || "").trim().slice(0, 60);
    toast("사진을 줄이는 중이에요…");
    var geoFix = null;
    var newRecs = [];
    // 사진에 위치가 없을 때 쓸 현재 위치는 한 번만 은근하게 (4초, 거부되면 그냥 생략)
    var chain = autoPosition().then(function (g) {
      geoFix = g;
    });
    var added = 0;
    arr.forEach(function (f) {
      chain = chain.then(function () {
        var IMG = window.BK_IMG;
        if (!IMG) return null;
        var maybe = IMG.looksImage ? IMG.looksImage(f) : Promise.resolve(IMG.isImage ? IMG.isImage(f) : true);
        return maybe.then(function (yes) {
          if (!yes) return null;
          return Promise.all([shrinkImage(f), exifInfo(f)]).then(function (got) {
          var dataUrl = got[0];
          var ex = got[1] || {};
          if (!dataUrl) {
            toast(photoFailMsg(f));
            return null;
          }
          var id = uid("p");
          var rec = {
            id: id,
            cid: clientId(),
            nick: R ? myNick(R) || "이름 없음" : savedNick() || "나",
            memo: memoText,
            place: "",
            at: now(),
            takenAt: ex.takenAt || now(), // 찍은 시간(EXIF) · 없으면 지금
            timeSrc: ex.takenAt ? "exif" : "now",
            updated: now(),
            url: "",
          };
          // 위치: 사진에 찍힌 GPS → 없으면 지금 있는 곳 (자동)
          if (ex.lat != null && ex.lng != null && isFinite(ex.lat) && isFinite(ex.lng)) {
            rec.lat = ex.lat;
            rec.lng = ex.lng;
            rec.geoSrc = "photo";
          } else if (geoFix && typeof geoFix.lat === "number") {
            rec.lat = geoFix.lat;
            rec.lng = geoFix.lng;
            rec.geoSrc = "now";
          }
          trip.photos = trip.photos || [];
          trip.photos.push(rec);
          newRecs.push(rec);
          added++;
          return PhotoStore.put(id, dataUrl)
            .then(function () {
              return MemPhoto.put(id, dataUrl);
            })
            .then(function () {
              if (!R || !remoteOn()) return null;
              return uploadPhoto(R, id, dataUrl)
                .then(function (u) {
                  rec.url = u;
                })
                .catch(function () {});
            });
          });
        });
      });
    });
    chain.then(function () {
      trip.updatedAt = now();
      saveMemories(list);
      if (R) {
        R.photos = R.photos || [];
        newRecs.forEach(function (rec) {
          R.photos.push(rec);
        });
        ROOMS[code] = R;
        saveRooms();
        if (remoteOn()) {
          remotePush(JSON.parse(JSON.stringify(R))).catch(function () {});
        }
      }
      var fi = $("#rmMemFile");
      if (fi) fi.value = "";
      var mi = $("#rmMemMemo");
      if (mi) mi.value = "";
      if (added) {
        renderMem();
        var b = bridge();
        if (b && b.refreshAlbum) b.refreshAlbum();
        toast(added + "장 올렸어요 📸 시간·위치도 같이 남겼어요");
        if (R) fillPlaces(R, newRecs);
      }
    });
  }

  /* 추억앨범에 넣을 앨범 목록 (v102)
     — 사진을 실제로 담은 앨범 + 내가 직접 만든 앨범만 보여 준다.
     — 모임방·내 여행 목록을 자동으로 끌어와 '사진 0장' 앨범을 만들지 않는다.
       (여행방 자료는 그대로 두고, 추억앨범 화면에서만 따로 관리한다) */
  function albumTrips() {
    var list = memories();
    // 이미 사진이 있는 방 앨범은 방 이름·일차가 바뀌면 따라 맞춘다 (새 앨범은 만들지 않는다)
    Object.keys(ROOMS).forEach(function (code) {
      var R = ROOMS[code];
      var t = R && memTrip(list, code);
      if (!t) return;
      if (R.name && R.name !== t.name && !t.nameFixed) t.name = R.name;
      var d = Math.max(1, Number(R.days) || 1);
      if (d > (Number(t.days) || 1)) t.days = d;
    });
    return list.filter(function (t) {
      if (!t || !t.code || t.hidden) return false;
      return t.own || (t.photos || []).length > 0;
    });
  }

  // 새 앨범 기본 이름 — 제목을 비워 두면 오늘 날짜로 (예: 2026.12.12 여행)
  function newAlbumName() {
    var d = new Date();
    return d.getFullYear() + "." + pad2(d.getMonth() + 1) + "." + pad2(d.getDate()) + " 여행";
  }

  /* v102 — 예전에 여행·모임방 목록에서 저절로 만들어진 '사진 0장' 앨범은
     목록에서만 감추지 않고 저장된 목록에서도 지운다.
     (내가 만든 앨범 · 사진이 있는 앨범 · 지운 앨범 표시(hidden)는 그대로 둔다) */
  function pruneEmptyAlbums() {
    var list = memories();
    var kept = list.filter(function (t) {
      if (!t || !t.code) return false;
      if (t.hidden || t.own) return true;
      return (t.photos || []).length > 0;
    });
    if (kept.length !== list.length) saveMemories(kept);
    return kept;
  }

  /* 추억앨범에서 사진 지우기 (모임방 사진이면 방에서도 지운다) */
  function delMemPhoto(code, id) {
    if (!code || !id) return;
    var list = memories();
    var trip = memTrip(list, code);
    if (trip) {
      trip.photos = (trip.photos || []).filter(function (p) {
        return p && p.id !== id;
      });
      trip.updatedAt = now();
      saveMemories(list);
    }
    try {
      MemPhoto.del(id);
      PhotoStore.del(id);
    } catch (e) {}
    var R = ROOMS[code] || null;
    if (R) {
      (R.photos || []).forEach(function (p) {
        if (p && p.id === id) {
          p.deleted = true;
          p.updated = now();
        }
      });
      saveRooms();
      if (remoteOn()) remotePush(JSON.parse(JSON.stringify(R))).catch(function () {});
    }
    lbId = "";
    var el = $("#rmLb");
    if (el) el.hidden = true;
    document.body.style.overflow = "";
    var mm = $("#rmMem");
    if (mm && !mm.hidden) {
      document.body.style.overflow = "hidden";
      renderMem();
    }
    var b = bridge();
    if (b && b.refreshAlbum) b.refreshAlbum();
    toast("사진을 지웠어요");
  }

  /* ------------------------------------------ v102 · 추억앨범 직접 만들기
     앨범 제목을 적고 사진을 고르면 그 자리에서 앨범이 만들어진다.
     (모임방·내 여행 목록과 상관없이 내 앨범으로 따로 보관한다) */
  function renderAlbumTab() {
    var b = bridge();
    if (b && b.refreshAlbum) {
      b.refreshAlbum();
      return;
    }
    var box = $("#albumBody");
    if (!box) return;
    box.innerHTML = albumTabHTML();
    hydrateMemPhotos();
  }

  function createMemAlbum(files) {
    var inp = $("#rmMemNewName");
    var typed = String((inp && inp.value) || "").trim().slice(0, 30);
    var name = typed || newAlbumName();
    var list = memories();
    var trip = {
      code: "mem:" + now().toString(36) + Math.floor(Math.random() * 1000),
      name: name,
      days: 1,
      own: true, // 내가 직접 만든 앨범 — 방·여행 목록과 상관없이 계속 보인다
      nameFixed: true,
      createdAt: now(),
      updatedAt: now(),
      photos: [],
    };
    list.push(trip);
    saveMemories(list);
    if (inp) inp.value = "";
    var arr = Array.prototype.slice.call(files || []);
    if (arr.length) {
      memView = trip.code; // 올리면서 앨범 안으로 들어간다
      addMemPhotos(trip.code, arr, "");
    }
    renderAlbumTab();
    if (memView === trip.code) renderMem();
    if (!arr.length) toast("📸 ‘" + name + "’ 앨범을 만들었어요. 사진을 골라 넣어 주세요");
  }

  function renameMemAlbum(code) {
    var list = memories();
    var trip = memTrip(list, code);
    if (!trip) return;
    var inp = $("#rmMemNameIn");
    var v = String((inp && inp.value) || "").trim().slice(0, 30);
    if (!v) {
      toast("앨범 이름을 먼저 적어 주세요");
      if (inp) inp.focus();
      return;
    }
    if (v === trip.name) return;
    trip.name = v;
    trip.nameFixed = true; // 모임방 이름이 바뀌어도 내가 정한 이름을 지킨다
    trip.updatedAt = now();
    saveMemories(list);
    renderAlbumTab();
    renderMem();
    toast("앨범 이름을 ‘" + v + "’로 바꿨어요");
  }

  // 앨범 지우기 — 내가 만든 앨범은 목록에서 완전히 지우고,
  //   모임방·내 여행 앨범은 사진 원본과 방 자료를 건드리지 않고 목록에서만 감춘다
  function delMemAlbum(code) {
    var list = memories();
    var trip = memTrip(list, code);
    if (!trip) return;
    (trip.photos || []).forEach(function (p) {
      if (!p || !p.id) return;
      try {
        MemPhoto.del(p.id);
        PhotoStore.del(p.id);
      } catch (e) {}
    });
    var keepHidden = !!ROOMS[code] || String(code).indexOf("my:") === 0;
    if (keepHidden) {
      trip.hidden = true;
      trip.photos = [];
      trip.updatedAt = now();
      saveMemories(list);
    } else {
      list = list.filter(function (x) {
        return x !== trip;
      });
      saveMemories(list);
    }
    if (memView === code) memView = "";
    renderAlbumTab();
    renderMem();
    toast(keepHidden ? (ROOMS[code] ? "앨범을 목록에서 지웠어요. 모임방 사진은 방에 그대로 있어요" : "앨범을 목록에서 지웠어요") : "앨범을 지웠어요");
  }

  /* 사진에 위치가 없을 때 쓰는 현재 위치 (4초·조용히) */
  function autoPosition() {
    return new Promise(function (res) {
      if (!navigator.geolocation) return res(null);
      var done = false;
      var t = setTimeout(function () {
        if (!done) {
          done = true;
          res(null);
        }
      }, 4000);
      try {
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            if (done) return;
            done = true;
            clearTimeout(t);
            res({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          },
          function () {
            if (done) return;
            done = true;
            clearTimeout(t);
            res(null);
          },
          { enableHighAccuracy: false, timeout: 3800, maximumAge: 120000 }
        );
      } catch (e) {
        clearTimeout(t);
        res(null);
      }
    });
  }

  /* 좌표 → 지역·장소 이름 (OpenStreetMap · 3초 안에 안 되면 그냥 생략) */
  function reverseGeocode(lat, lng) {
    return new Promise(function (res) {
      if (typeof lat !== "number" || typeof lng !== "number") return res("");
      var done = false;
      var t = setTimeout(function () {
        if (!done) {
          done = true;
          res("");
        }
      }, 3000);
      var url =
        "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
        encodeURIComponent(lat.toFixed(6)) + "&lon=" + encodeURIComponent(lng.toFixed(6)) + "&accept-language=ko";
      fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" })
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .then(function (j) {
          if (done) return;
          done = true;
          clearTimeout(t);
          res(nominatimPlace(j));
        })
        .catch(function () {
          if (!done) {
            done = true;
            clearTimeout(t);
            res("");
          }
        });
    });
  }

  function nominatimPlace(j) {
    if (!j) return "";
    var a = j.address || {};
    var city = a.city || a.town || a.village || a.municipality || a.county || a.state || "";
    var local = a.suburb || a.neighbourhood || a.quarter || a.borough || a.city_district || a.road || "";
    var out = [city, local].filter(Boolean).join(" ");
    var nm = String(j.name || "").trim();
    if (!out && nm) out = nm;
    if (!out && j.display_name) out = String(j.display_name).split(",").slice(0, 2).join(" ").trim();
    return out.slice(0, 40);
  }

  /* 올린 사진들의 장소 이름을 뒤에서 조용히 땜방 채운다 (1초 간격) */
  function fillPlaces(R, recs) {
    var todo = (recs || []).filter(function (p) {
      return p && typeof p.lat === "number" && !p.place;
    });
    if (!todo.length) return;
    var i = 0;
    var step = function () {
      if (i >= todo.length) {
        persist();
        render();
        return;
      }
      var p = todo[i++];
      reverseGeocode(p.lat, p.lng).then(function (place) {
        if (place) {
          var still = (R.photos || []).filter(function (x) {
            return x.id === p.id;
          })[0];
          if (still && !still.place) {
            still.place = place;
            still.updated = now();
          }
        }
        setTimeout(step, 1100);
      });
    };
    step();
  }

  /* --------------------------------------------------------- 사진 크게 보기 */
  function fmtStamp(ms) {
    var d = new Date(ms || now());
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + fmtTime(ms || now());
  }

  function hasXY(p) {
    return typeof p.lat === "number" && typeof p.lng === "number" && isFinite(p.lat) && isFinite(p.lng);
  }

  function mapBtnsHTML(p) {
    var place = String(p.place || "").trim();
    var xy = hasXY(p);
    var coord = xy ? p.lat.toFixed(6) + "," + p.lng.toFixed(6) : "";
    var out = "";
    if (xy || place) {
      out +=
        '<div class="rm-lb-map">' +
        '<a class="rm-btn sky" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(xy ? coord : place) + '">🗺️ 구글 지도</a>' +
        '<a class="rm-btn mint" target="_blank" rel="noopener noreferrer" href="https://map.naver.com/p/search/' +
        encodeURIComponent(place || coord) + '">🗺️ 네이버 지도</a>' +
        "</div>";
    }
    out += xy
      ? '<p class="rm-lb-geo">📍 남긴 위치 ' + esc(coord) + (p.geoSrc === "photo" ? " (사진에 찍힌 곳)" : p.geoSrc === "now" ? " (올릴 때 위치)" : "") + "</p>"
      : '<p class="rm-lb-geo is-off">📍 저장된 위치 좌표는 없어요' + (place ? " — 장소 이름으로 지도를 열어요" : "") + "</p>";
    return out;
  }

  function lbSaveMemo() {
    var R = room();
    if (!R || !lbId || lbKind !== "album") return;
    var p = (R.photos || []).filter(function (x) {
      return x.id === lbId;
    })[0];
    if (!p) return;
    var changed = false;
    var el = $("#rmLbMemo");
    if (el) {
      var v = (el.value || "").trim().slice(0, 60);
      if (v !== (p.memo || "")) {
        p.memo = v;
        changed = true;
      }
    }
    var pe = $("#rmLbPlace");
    if (pe) {
      var pl = (pe.value || "").trim().slice(0, 40);
      if (pl !== (p.place || "")) {
        p.place = pl;
        changed = true;
      }
    }
    if (changed) {
      p.updated = now();
      persist();
    }
  }

  var lbId = "";
  var lbKind = "album"; // album: 단체 앨범 사진 / chat: 대화방에서 보낸 사진
  function openLb(id) {
    var R = room();
    if (!R) return;
    var p = (R.photos || []).filter(function (x) {
      return x.id === id && !x.deleted;
    })[0];
    if (!p) return;
    lbKind = "album";
    lbId = id;
    var el = $("#rmLb");
    var img = $("#rmLbImg");
    img.removeAttribute("src");
    if (p.url) img.src = p.url;
    else
      PhotoStore.get(id).then(function (d) {
        if (d && lbId === id) img.src = d;
      });
    $("#rmLbInfo").innerHTML =
      '<div class="rm-lb-head"><b>' + esc(p.nick || "이름 없음") + "</b>" +
      '<span class="rm-lb-when">🕒 ' + esc(fmtStamp(p.takenAt || p.at)) + (p.timeSrc === "now" ? " 올린 때" : " 촬영") + "</span></div>" +
      '<label class="rm-lb-f"><span>📍 장소</span><input class="rm-in" id="rmLbPlace" maxlength="40" placeholder="예: 츄라우미 수족관" value="' + esc(p.place || "") + '" /></label>' +
      '<label class="rm-lb-f"><span>📝 메모</span><input class="rm-in rm-lb-memo" id="rmLbMemo" maxlength="60" placeholder="한 줄 메모 (선택)" value="' + esc(p.memo || "") + '" /></label>' +
      '<div id="rmLbMapBox">' + mapBtnsHTML(p) + "</div>";
    var mine = p.cid === clientId();
    var host = R.hostId === clientId();
    $("#rmLbActs").innerHTML =
      '<a class="rm-btn sky" id="rmLbDl" download="bk-travel-' + esc(p.id) + '.jpg" href="' + esc(p.url || "") + '">⬇️ 저장</a>' +
      (mine || host
        ? '<button class="rm-btn ghost" type="button" data-act="rmLbDel" data-id="' + esc(p.id) + '">🗑 지우기</button>'
        : "");
    el.hidden = false;
    document.body.style.overflow = "hidden";
    PhotoStore.get(id).then(function (d) {
      var a = $("#rmLbDl");
      if (a && d && !p.url) a.setAttribute("href", d);
    });
  }
  function closeLb() {
    if (lbKind === "album") lbSaveMemo();
    lbId = "";
    lbKind = "album";
    var el = $("#rmLb");
    if (el) el.hidden = true;
    document.body.style.overflow = "";
    var mm = $("#rmMem");
    if (mm && !mm.hidden) document.body.style.overflow = "hidden";
    render();
    if (mm && !mm.hidden) hydrateMemPhotos();
  }

  /* 대화방에서 보낸 사진 크게 보기 (+ 저장) */
  function openChatPhoto(id) {
    var R = room();
    if (!R) return;
    var m = (R.chat || []).filter(function (x) {
      return x.id === id && x.kind === "photo" && !x.deleted;
    })[0];
    if (!m) return;
    lbKind = "chat";
    lbId = id;
    var el = $("#rmLb");
    var img = $("#rmLbImg");
    img.removeAttribute("src");
    if (m.img) img.src = m.img;
    $("#rmLbInfo").innerHTML =
      '<div class="rm-lb-head"><b>' + esc(m.nick || "이름 없음") + "</b>" +
      '<span class="rm-lb-when">🕒 ' + esc(fmtStamp(m.at)) + " 보냄</span></div>" +
      (m.text ? '<p class="rm-lb-geo">' + esc(m.text) + "</p>" : "");
    $("#rmLbActs").innerHTML =
      '<a class="rm-btn sky" id="rmLbDl" download="bk-travel-photo-' + esc(m.id) + '.jpg" href="' + esc(m.img || "") + '">⬇️ 저장</a>';
    el.hidden = false;
    document.body.style.overflow = "hidden";
    if (!m.img) {
      PhotoStore.get(id).then(function (d) {
        if (!d || lbId !== id || lbKind !== "chat") return;
        img.src = d;
        var a = $("#rmLbDl");
        if (a) a.setAttribute("href", d);
      });
    }
  }
  function delPhoto(id) {
    var R = room();
    if (!R) return;
    var p = (R.photos || []).filter(function (x) {
      return x.id === id;
    })[0];
    if (!p) return;
    p.deleted = true;
    p.updated = now();
    PhotoStore.del(id);
    if (p.url && remoteOn()) {
      var c = cfg();
      fetch(c.url + "/storage/v1/object/bk-photos/" + encodeURIComponent(R.code) + "/" + id + ".jpg", {
        method: "DELETE",
        headers: sbHeaders(c),
      }).catch(function () {});
    }
    persist();
    closeLb();
    toast("사진을 지웠어요");
  }

  /* ------------------------------------------------------------- 설정 창 */
  function roomListSetHTML(R) {
    var codes = Object.keys(ROOMS);
    if (!codes.length) return '<p class="rm-set-state">아직 다른 방이 없어요.</p>';
    return (
      '<div class="rm-roomset">' +
      codes
        .map(function (code) {
          var r = ROOMS[code] || {};
          var cur = R && code === R.code;
          return (
            '<button class="rm-roomset-btn' + (cur ? " is-on" : "") + '" type="button" data-act="rmSwitchRoom" data-code="' + esc(code) + '"' +
            (cur ? ' aria-current="true"' : "") + ">" +
            "<b>" + esc(r.name || code) + "</b>" +
            "<small>코드 " + esc(code) + (cur ? " · 지금 이 방" : "") + "</small></button>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  /* ------------------------------------------------ 다른 방 (방 갈아타기) */
  var roomsMode = "list";
  function openRooms(mode) {
    roomsMode = mode === "join" ? "join" : "list";
    var el = $("#rmRooms");
    if (el) el.hidden = false;
    document.body.style.overflow = "hidden";
    renderRooms();
  }
  function closeRooms() {
    var el = $("#rmRooms");
    if (el) el.hidden = true;
    document.body.style.overflow = "";
    render();
  }
  function renderRooms() {
    var body = $("#rmRoomsBody");
    if (!body) return;
    var R = room();
    var list = Object.keys(ROOMS)
      .map(function (c) {
        return ROOMS[c];
      })
      .filter(Boolean);
    list.sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    if (roomsMode === "join") {
      body.innerHTML =
        '<button class="rm-mem-back" type="button" data-act="rmRoomsList">‹ 내 방 목록</button>' +
        '<div class="rm-field"><label for="rmJoinCode2">방 코드</label>' +
        '<input class="rm-in rm-code-in" id="rmJoinCode2" maxlength="12" placeholder="예: 8412" autocapitalize="characters" autocomplete="off" /></div>' +
        '<div class="rm-field"><label for="rmJoinNick2">내 이름</label>' +
        '<input class="rm-in" id="rmJoinNick2" maxlength="12" value="' + esc(myNick() || savedNick()) + '" /></div>' +
        '<button class="rm-cta" type="button" data-act="rmJoinGo">🔑 이 방 들어가기</button>' +
        '<p class="rm-mem-note">방마다 대화·일정·사진이 완전히 따로 저장돼요.</p>';
      return;
    }
    var rows = list
      .map(function (r) {
        var cur = R && r.code === R.code;
        var n = memberList(r).length;
        return (
          '<button class="rm-roomset-btn' + (cur ? " is-on" : "") + '" type="button" data-act="rmSwitchRoom" data-code="' + esc(r.code) + '"' +
          (cur ? ' aria-current="true"' : "") + ">" +
          "<b>" + esc(r.name || r.code) + "</b>" +
          "<small>코드 " + esc(r.code) + " · " + n + "명" + (cur ? " · 지금 이 방" : "") + "</small></button>"
        );
      })
      .join("");
    body.innerHTML =
      '<p class="rm-mem-stat">내 모임방 <b>' + list.length + "개</b> · 방마다 대화·일정·사진이 따로 저장돼요</p>" +
      (rows ? '<div class="rm-roomset">' + rows + "</div>" : '<p class="rm-empty">아직 다른 방이 없어요.</p>') +
      '<div class="rm-set-btns">' +
      '<button class="rm-btn ghost" type="button" data-act="rmJoinNew">🔑 코드로 들어가기</button>' +
      "</div>";
  }

  function openSettings() {
    var R = room();
    if (!R) return;
    var c = cfg();
    var on = remoteOn();
    var ttl = $("#rmModalTitle");
    if (ttl) ttl.textContent = "모임방 설정";
    var body = $("#rmModalBody");
    body.innerHTML =
      '<div class="rm-set">' +
      '<h3>내 정보</h3>' +
      '<div class="rm-set-row"><label for="rmSetNick">내 이름</label>' +
      '<div class="rm-set-in"><input class="rm-in" id="rmSetNick" maxlength="12" value="' + esc(myNick(R)) + '" />' +
      '<button class="rm-btn sky" type="button" data-act="rmNickSave">바꾸기</button></div></div>' +
      '<div class="rm-set-row"><label for="rmSetName">방 이름</label>' +
      '<div class="rm-set-in"><input class="rm-in" id="rmSetName" maxlength="24" value="' + esc(R.name) + '" />' +
      '<button class="rm-btn sky" type="button" data-act="rmNameSave">바꾸기</button></div></div>' +
      '<div class="rm-set-row"><label>함께 보는 일차</label>' +
      '<div class="rm-dayset"><button type="button" data-act="rmDaysMinus" aria-label="하루 줄이기">−</button>' +
      "<b>" + (Number(R.days) || 1) + "일</b>" +
      '<button type="button" data-act="rmDaysPlus" aria-label="하루 늘리기">＋</button></div></div>' +
      "</div>" +
      '<div class="rm-set-sep"></div>' +
      '<h3>공용 저장소 (Supabase)</h3>' +
      '<p class="rm-set-state">' +
      (on ? "연결됨 · 함께 보는 폰과 계속 맞춰요." : "연결 안 됨 · 지금은 이 폰에만 저장해요.") +
      "</p>" +
      '<div class="rm-set-row"><label for="rmSbUrl">Project URL</label>' +
      '<input class="rm-in" id="rmSbUrl" placeholder="https://xxxx.supabase.co" value="' + esc(c.url) + '" autocomplete="off" /></div>' +
      '<div class="rm-set-row"><label for="rmSbKey">anon public 키</label>' +
      '<textarea class="rm-in rm-key" id="rmSbKey" rows="3" placeholder="eyJhbGciOi...">' + esc(c.key) + "</textarea></div>" +
      '<div class="rm-set-btns">' +
      '<button class="rm-btn sky" type="button" data-act="rmSbTest">연결 테스트</button>' +
      '<button class="rm-btn mint" type="button" data-act="rmSbSave">저장</button>' +
      (on ? '<button class="rm-btn ghost" type="button" data-act="rmSbOff">연결 해제</button>' : "") +
      "</div>" +
      '<p class="rm-set-msg" id="rmSbMsg">anon public 키는 공개돼도 되는 키예요. 화면에 보이는 대로 넣으면 돼요.</p>' +
      '<details class="rm-help"><summary>처음 한 번만 하면 돼요 · 연결 방법 보기</summary>' +
      "<ol>" +
      "<li>supabase.com에 가입하고 <b>New project</b>를 눌러요. (무료로 충분해요)</li>" +
      "<li>왼쪽 <b>SQL Editor</b>에 아래 스크립트를 붙여넣고 <b>RUN</b>을 눌러요.</li>" +
      "<li><b>Project Settings → API</b>에서 <b>Project URL</b>과 <b>anon public</b> 키를 복사해 위에 넣고 <b>저장</b>해요.</li>" +
      "</ol>" +
      '<button class="rm-btn ghost rm-sql" type="button" data-act="rmSqlCopy">📋 SQL 스크립트 복사</button>' +
      '<details class="rm-sql-box"><summary>스크립트 미리 보기</summary><pre>' + esc(SQL) + "</pre></details>" +
      "</details>" +
      '<div class="rm-set-sep"></div>' +
      "<h3>내 방 목록</h3>" +
      roomListSetHTML(R) +
      '<div class="rm-set-sep"></div>' +
      '<button class="rm-danger" type="button" data-act="rmWipe">이 폰에 저장한 방 자료 지우기</button>';
    $("#rmModal").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeSettings() {
    var el = $("#rmModal");
    if (el) el.hidden = true;
    document.body.style.overflow = "";
    render();
  }

  function sbMsg(text, good) {
    var el = $("#rmSbMsg");
    if (!el) return;
    el.textContent = text;
    el.className = "rm-set-msg" + (good ? " ok" : " bad");
  }

  /* --------------------------------------------------------------- 이벤트 */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    // 열려 있는 붙이기 메뉴는 바깥을 누르면 닫는다 (화면을 통째로 다시 그리지 않게)
    if (UI.attach && !(e.target.closest && e.target.closest(".rm-attach"))) {
      UI.attach = false;
      var am = document.querySelector(".rm-attach-menu");
      if (am && am.parentNode) am.parentNode.removeChild(am);
      var pb = document.querySelector(".rm-plus");
      if (pb) {
        pb.classList.remove("is-on");
        pb.setAttribute("aria-expanded", "false");
      }
    }
    if (!el) return;
    var act = el.dataset.act;
    if (act.indexOf("rm") !== 0) return;
    var R = room();

    if (act === "rmModalClose") {
      closeSettings();
      return;
    }
    if (act === "rmSettings") {
      openSettings();
      return;
    }
    if (act === "rmRefresh") {
      toast("새로 고치는 중이에요…");
      pull();
      return;
    }
    if (act === "rmCopyLink") {
      if (!R) return;
      copy(inviteLink(R.code), "초대 링크를 복사");
      return;
    }
    if (act === "rmCopyCode") {
      if (!R) return;
      copy(R.code, "방 코드를 복사");
      return;
    }
    if (act === "rmCopyMsg") {
      if (!R) return;
      var link = inviteLink(R.code);
      var head = "✈️ " + R.name + " 모임방이에요.";
      var body = "아래 링크를 누르면 시간 계획표·체크·사진·대화를 같이 볼 수 있어요.";
      if (navigator.share) {
        navigator
          .share({ title: R.name + " 모임방", text: head + " " + body, url: link })
          .catch(function (err) {
            if (err && err.name === "AbortError") return;
            copy(head + "\n" + body + "\n" + link + "\n(링크가 안 열리면 방 코드 " + R.code + " 를 넣어 주세요)", "카톡에 붙여넣을 문구를 복사");
          });
        return;
      }
      copy(head + "\n" + body + "\n" + link + "\n(링크가 안 열리면 방 코드 " + R.code + " 를 넣어 주세요)", "카톡에 붙여넣을 문구를 복사");
      return;
    }
    if (act === "rmCreate") {
      doCreate();
      return;
    }
    if (act === "rmJoin") {
      doJoin(($("#rmJoinCode") || {}).value, ($("#rmJoinNick") || {}).value);
      return;
    }
    if (act === "rmJoinInvite") {
      doJoinInvite();
      return;
    }
    if (act === "rmJoinSkip") {
      UI.joinCode = "";
      saveUI();
      render();
      return;
    }
    if (act === "rmJump") {
      var map = { ch: "#rmSecCh", tt: "#rmSecTt", ck: "#rmSecCk", ph: "#rmSecPh" };
      scrollTo(map[el.dataset.val] || "#rmSecCh");
      return;
    }
    // 💬 이 방 대화방으로 → 방 안 대화 칸으로 내려간다 (대화방 탭은 v97에 없앴다)
    if (act === "rmChatOpen") {
      scrollTo("#rmSecCh");
      return;
    }
    // 대화방 탭에서 다른 일정(방)을 고르면 그 방 대화방으로 바로 바뀐다
    if (act === "rmChatRoom") {
      var cc = el.dataset.code;
      if (!cc || !ROOMS[cc] || (R && R.code === cc)) return;
      var cn = myNick(R) || savedNick() || "나";
      CUR = { code: cc, nick: cn };
      saveCur();
      UI.day = 1;
      saveUI();
      leaveArm = 0;
      delArm = {};
      UI.attach = false;
      UI.pick = false;
      render();
      renderChat();
      startPoll();
      pull();
      toast((ROOMS[cc].name || cc) + " 대화방으로 바뀌었어요");
      return;
    }
    if (act === "rmMap") {
      openRoomMap(R);
      return;
    }
    if (act === "rmTripGuide") {
      if (!R) return;
      var tp = roomTrip(R);
      var brid = bridge();
      if (!tp) {
        if (brid) brid.goTab("plan");
        toast("여행지를 먼저 골라 주세요 ✈️");
        return;
      }
      // 이 방 여행으로 맞추고 바로 그 화면을 연다 (보고 있던 일차로 내려가게 일차도 같이 넘긴다)
      if (brid) brid.applyRoomTrip(tp, R.code, true, UI.day);
      if (brid) brid.goTab("go");
      toast("이 방 여행 안내를 열었어요 🧭");
      return;
    }
    if (act === "rmDay") {
      UI.day = Number(el.dataset.val) || 1;
      UI.editId = "";
      saveUI();
      render();
      return;
    }
    /* v101 — ↑ / ↓ : 같은 날 안에서 앞뒤 일정과 순서 바꾸기 */
    if (act === "rmTUp" || act === "rmTDown") {
      if (!R) return;
      var moved = ttSwap(UI.day, el.dataset.id || "", act === "rmTUp" ? -1 : 1);
      render();
      toast(moved ? "순서를 바꿨어요 — 이동시간도 다시 계산했어요" : "이 순서에서는 더 옮길 수 없어요");
      return;
    }
    if (act === "rmDayAdd") {
      if (!R) return;
      if (R.days >= 10) {
        toast("일차는 10일까지만 넣을 수 있어요");
        return;
      }
      R.days = (Number(R.days) || 1) + 1;
      UI.day = R.days;
      persist();
      render();
      toast("일차를 하나 더 넣었어요");
      return;
    }
    if (act === "rmTAdd") {
      addItem();
      return;
    }
    if (act === "rmTEdit") {
      UI.editId = el.dataset.id;
      render();
      var ti = $("#rmTTitle");
      if (ti) ti.focus();
      return;
    }
    if (act === "rmTCancel") {
      UI.editId = "";
      render();
      return;
    }
    if (act === "rmTSave") {
      saveItem(el.dataset.id);
      return;
    }
    if (act === "rmTDel") {
      delItem(el.dataset.id);
      return;
    }
    if (act === "rmTTClear") {
      if (!R) return;
      if (!ttCount(R)) return;
      if (!ttClearArmed()) {
        ttClearArm = now();
        render();
        toast("한 번 더 누르면 이 방의 일정을 모두 지워요");
        setTimeout(function () {
          if (ttClearArm && now() - ttClearArm >= 5000) {
            ttClearArm = 0;
            render();
          }
        }, 5200);
        return;
      }
      clearTimetable(R);
      return;
    }
    if (act === "rmCkAdd") {
      addCheck();
      return;
    }
    if (act === "rmCkMore") {
      UI.ckMore = !UI.ckMore;
      render();
      return;
    }
    if (act === "rmCkClearRest") {
      if (!ckClearArmed()) {
        ckClearArm = now();
        render();
        toast("한 번 더 누르면 미체크 기본 항목을 모두 지워요");
        setTimeout(function () {
          if (ckClearArm && now() - ckClearArm >= 5000) {
            ckClearArm = 0;
            render();
          }
        }, 5200);
        return;
      }
      clearRestChecks();
      return;
    }
    if (act === "rmCkToggle") {
      toggleCheck(el.dataset.id);
      return;
    }
    if (act === "rmCkDel") {
      delCheck(el.dataset.id);
      return;
    }
    if (act === "rmPickToggle") {
      UI.pick = !UI.pick;
      render();
      if (UI.pick) scrollTo("#rmSecCk");
      return;
    }
    if (act === "rmPickSel") {
      var pid = el.dataset.id || "";
      if (!R || !pid || pickInRoom(R, pid)) return;
      pickSel[pid] = !pickSel[pid];
      render();
      return;
    }
    if (act === "rmPickAdd") {
      addPicked();
      return;
    }
    if (act === "rmPickClear") {
      pickSel = {};
      render();
      return;
    }
    if (act === "rmSend") {
      sendChat();
      return;
    }
    if (act === "rmAttach") {
      UI.attach = !UI.attach;
      render();
      return;
    }
    if (act === "rmChatPhotoOpen") {
      openChatPhoto(el.dataset.id);
      return;
    }
    if (act === "rmChatFileOpen") {
      openChatFile(el.dataset.id);
      return;
    }
    if (act === "rmChatDel") {
      delChatMsg(el.dataset.id);
      return;
    }
    if (act === "rmLeaveAsk") {
      if (!R) return;
      if (!leaveArm || now() - leaveArm > 5000) {
        leaveArm = now();
        render();
        toast("한 번 더 누르면 방에서 나가요. 대화·사진 기록은 그대로 보관돼요");
        setTimeout(function () {
          if (leaveArm && now() - leaveArm >= 5000) {
            leaveArm = 0;
            render();
          }
        }, 5200);
        return;
      }
      doLeave();
      return;
    }
    if (act === "rmRoomsOpen") {
      openRooms("list");
      return;
    }
    /* ---------- 📋 내 여행 (개인 여행 + 단체 여행) ---------- */
    if (act === "rmListBack") {
      rmView = "list";
      render();
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (act === "rmSavedOpen") {
      var bld = bridge();
      var ti = Number(el.dataset.i);
      if (bld && bld.savedLoad) bld.savedLoad(ti);
      return;
    }
    if (act === "rmSavedDelAsk") {
      openConfirm({ kind: "trip", i: Number(el.dataset.i) });
      return;
    }
    if (act === "rmRoomOpen") {
      var mcode = normCode(el.dataset.code);
      if (!mcode || !ROOMS[mcode]) return;
      rmView = "room";
      doJoin(mcode, myNick() || savedNick() || "나");
      return;
    }
    if (act === "rmDelAsk") {
      openConfirm({ kind: "room", code: normCode(el.dataset.code) });
      return;
    }
    if (act === "rmCfmCancel") {
      closeConfirm();
      render();
      return;
    }
    if (act === "rmCfmGo") {
      doConfirm();
      return;
    }
    if (act === "rmRoomsClose") {
      closeRooms();
      return;
    }
    if (act === "rmRoomsList") {
      openRooms("list");
      return;
    }
    if (act === "rmJoinNew") {
      openRooms("join");
      return;
    }
    if (act === "rmJoinGo") {
      var jc2 = (($("#rmJoinCode2") || {}).value || "");
      var jn2 = (($("#rmJoinNick2") || {}).value || "").trim();
      if (!normCode(jc2)) {
        toast("방 코드를 적어 주세요");
        return;
      }
      if (!jn2) {
        toast("내 이름을 적어 주세요");
        return;
      }
      var rjEl = $("#rmRooms");
      if (rjEl) rjEl.hidden = true;
      document.body.style.overflow = "";
      doJoin(jc2, jn2);
      return;
    }
    if (act === "rmSwitchRoom") {
      var swCode = el.dataset.code;
      if (!swCode || !ROOMS[swCode]) return;
      if (R && R.code === swCode) {
        closeSettings();
        return;
      }
      var swNick = myNick(R) || savedNick() || "나";
      CUR = { code: swCode, nick: swNick };
      rmView = "room";
      saveCur();
      UI.day = 1;
      saveUI();
      leaveArm = 0;
      delArm = {};
      UI.attach = false;
      var sw = $("#rmModal");
      if (sw) sw.hidden = true;
      var sw2 = $("#rmRooms");
      if (sw2) sw2.hidden = true;
      document.body.style.overflow = "";
      render();
      startPoll();
      pull();
      toast((ROOMS[swCode].name || swCode) + " 방으로 열었어요");
      return;
    }
    if (act === "rmMemOpen") {
      openMem(el.dataset.code);
      return;
    }
    if (act === "rmMemList") {
      openMem("");
      return;
    }
    if (act === "rmMemRename") {
      renameMemAlbum(el.dataset.code);
      return;
    }
    if (act === "rmMemAlbumDel") {
      // 두 번 눌러야 지운다 (사진이 함께 정리되므로 실수로 지우지 않게)
      if (el.dataset.armed !== "1") {
        el.dataset.armed = "1";
        el.textContent = "한 번 더 누르면 앨범을 지워요";
        setTimeout(function () {
          if (el.isConnected && el.dataset.armed === "1") {
            el.dataset.armed = "";
            el.textContent = "🗑️ 앨범 삭제";
          }
        }, 5000);
        return;
      }
      delMemAlbum(el.dataset.code);
      return;
    }
    if (act === "rmMemClose") {
      closeMem();
      return;
    }
    if (act === "rmMemPhoto") {
      openMemPhoto(el.dataset.code, el.dataset.id);
      return;
    }
    if (act === "rmMemDel") {
      delMemPhoto(el.dataset.code, el.dataset.id);
      return;
    }
    if (act === "rmOpenRoom") {
      var code = el.dataset.code;
      if (!code) return;
      doJoin(code, myNick() || savedNick() || "나");
      return;
    }
    if (act === "rmOpen") {
      openLb(el.dataset.id);
      return;
    }
    if (act === "rmLbClose") {
      closeLb();
      return;
    }
    if (act === "rmLbDel") {
      var b = el;
      if (b.dataset.armed !== "1") {
        b.dataset.armed = "1";
        b.textContent = "한 번 더 누르면 지워요";
        return;
      }
      delPhoto(el.dataset.id);
      return;
    }
    if (act === "rmNickSave") {
      if (!R) return;
      var nv = (($("#rmSetNick") || {}).value || "").trim().slice(0, 12);
      if (!nv) {
        toast("이름을 적어 주세요");
        return;
      }
      joinAsMember(R, nv, true);
      CUR.nick = nv;
      saveCur();
      persist();
      render();
      toast("내 이름을 " + nv + "(으)로 바꿨어요");
      openSettings();
      return;
    }
    if (act === "rmNameSave") {
      if (!R) return;
      var nm = (($("#rmSetName") || {}).value || "").trim().slice(0, 24);
      if (!nm) {
        toast("방 이름을 적어 주세요");
        return;
      }
      R.name = nm;
      persist();
      render();
      toast("방 이름을 바꿨어요");
      openSettings();
      return;
    }
    if (act === "rmDaysPlus" || act === "rmDaysMinus") {
      if (!R) return;
      var d = Number(R.days) || 1;
      d = act === "rmDaysPlus" ? Math.min(10, d + 1) : Math.max(1, d - 1);
      R.days = d;
      if (UI.day > d) UI.day = d;
      persist();
      render();
      openSettings();
      return;
    }
    if (act === "rmSbTest") {
      var u = (($("#rmSbUrl") || {}).value || "").trim();
      var k = (($("#rmSbKey") || {}).value || "").trim();
      sbMsg("확인하는 중이에요…", true);
      remoteTest(u, k).then(function (r) {
        sbMsg(r.msg, r.ok);
      });
      return;
    }
    if (act === "rmSbSave") {
      var u2 = (($("#rmSbUrl") || {}).value || "").trim();
      var k2 = (($("#rmSbKey") || {}).value || "").trim();
      if (!u2 || !k2) {
        sbMsg("주소와 키를 모두 넣어 주세요.", false);
        return;
      }
      sbMsg("확인하는 중이에요…", true);
      remoteTest(u2, k2).then(function (r) {
        if (!r.ok) {
          sbMsg(r.msg, false);
          return;
        }
        writeJSON(CFG_KEY, { url: u2, key: k2 });
        if (room()) {
          remotePush(JSON.parse(JSON.stringify(room())))
            .then(function () {
              startPoll();
              pull();
            })
            .catch(function () {
              startPoll();
            });
        }
        render();
        openSettings();
        sbMsg("저장했어요! 이제 모든 폰에서 함께 봐요 🟢", true);
      });
      return;
    }
    if (act === "rmSbOff") {
      writeJSON(CFG_KEY, { off: true });
      stopPoll();
      render();
      openSettings();
      sbMsg("연결을 해제했어요. 지금은 이 폰에만 저장돼요.", false);
      return;
    }
    if (act === "rmSqlCopy") {
      copy(SQL, "SQL 스크립트를 복사");
      return;
    }
    if (act === "rmWipe") {
      if (!CUR) return;
      var code = CUR.code;
      delete ROOMS[code];
      saveRooms();
      CUR = null;
      saveCur();
      stopPoll();
      closeSettings();
      render();
      toast("이 폰에 있던 방 자료를 지웠어요");
      return;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var id = e.target && e.target.id;
    if (id === "rmChatIn") {
      e.preventDefault();
      sendChat();
    } else if (id === "rmCkIn") {
      e.preventDefault();
      addCheck();
    } else if (id === "rmTTitle" || id === "rmTPlace" || id === "rmTWho" || id === "rmTTime") {
      e.preventDefault();
      if (UI.editId) saveItem(UI.editId);
      else addItem();
    } else if (id === "rmJoinCode" || id === "rmJoinNick") {
      e.preventDefault();
      doJoin(($("#rmJoinCode") || {}).value, ($("#rmJoinNick") || {}).value);
    } else if (id === "rmName" || id === "rmNick" || id === "rmCode") {
      e.preventDefault();
      doCreate();
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "rmMemNewFile") {
      createMemAlbum(e.target.files);
      e.target.value = "";
      return;
    }
    if (e.target && e.target.id === "rmMemFile") {
      addMemPhotos(e.target.getAttribute("data-code") || memView, e.target.files, ($("#rmMemMemo") || {}).value || "");
    }
    if (e.target && e.target.id === "rmChatPhoto") {
      sendPhotoFiles(e.target.files);
      e.target.value = "";
    }
    if (e.target && e.target.id === "rmChatFile") {
      sendOneFile(e.target.files && e.target.files[0]);
      e.target.value = "";
    }
    if (e.target && (e.target.id === "rmLbMemo" || e.target.id === "rmLbPlace")) {
      lbSaveMemo();
      if (e.target.id === "rmLbPlace") {
        var box = $("#rmLbMapBox");
        var R2 = room();
        var ph = R2 && lbId
          ? (R2.photos || []).filter(function (x) {
              return x.id === lbId;
            })[0]
          : null;
        if (box && ph) box.innerHTML = mapBtnsHTML(ph);
      }
    }
  });

  document.addEventListener("focusout", function () {
    setTimeout(function () {
      if (needRender && !isTyping()) render();
    }, 60);
  });

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) {
      pull();
      maybeReload();
      if (now() - lastAutoAt > AUTO_MS) autoTick();
    }
  });

  /* ------------------------------------------------------------- 시작 */
  function boot() {
    render();
    if (CUR && ROOMS[CUR.code]) {
      startPoll();
      pull();
    }
    startAuto();
    // 자동 새로 고침으로 방금 새 화면이 됐으면 살짝 알려 준다
    try {
      var at = Number(sessionStorage.getItem("bkAutoReloaded") || 0);
      if (at && now() - at < 20000) {
        sessionStorage.removeItem("bkAutoReloaded");
        setTimeout(function () {
          toast("새로 나온 화면으로 바꿨어요 ✨");
        }, 800);
      }
    } catch (e) {}
    // 3단계('내 모임방 바로 가기')가 이 목록을 먼저 그려 두었으면 다시 맞춘다
    if (window.BKROOM_BRIDGE && window.BKROOM_BRIDGE.refreshRooms) window.BKROOM_BRIDGE.refreshRooms();
    if (inviteCode && window.BKROOM_BRIDGE) window.BKROOM_BRIDGE.goTab("room");
  }

  window.BKROOM = {
    render: render,
    // 📋 내 여행 탭 — 탭을 누르면 목록부터 보여 준다
    listView: function () {
      rmView = "list";
      render();
    },
    // 지금 목록을 보고 있는지
    isList: function () {
      return rmView !== "room";
    },
    // 💬 대화방 탭 (일정마다 따로) — app.js가 이 화면을 그린다
    renderChat: renderChat,
    // 추억앨범 탭 (여행별 사진첩 목록) — app.js가 이 HTML을 탭에 그린다
    albumHTML: albumTabHTML,
    hydrateAlbum: hydrateMemPhotos,
    // 여행 추억 앨범(지난 여행 사진) 열기 — 어느 화면에서는 "내 여행" 목록에서도 연다
    openAlbum: openMem,
    // 이 방의 여행 (없으면 방 이름에서 알아낸 것)
    trip: function () {
      return roomTrip(room());
    },
    // 내 모임방 목록 (여행짜기·빈 화면의 '모임방 불러오기'에 쓴다)
    rooms: function () {
      var out = [];
      Object.keys(ROOMS).forEach(function (code) {
        var R = ROOMS[code];
        if (!R) return;
        var t = roomTrip(R);
        out.push({
          code: code,
          name: R.name || code,
          dest: t ? t.dest : "",
          nights: t ? t.nights : 0,
          pax: t ? t.pax : 0,
          region: t ? t.region : "",
          current: !!(CUR && CUR.code === code),
          updatedAt: R.updatedAt || 0,
        });
      });
      out.sort(function (a, b) {
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
      return out;
    },
    // 그 방으로 들어가서 그 여행을 지금 화면에 맞춘다 (여행지 없으면 false)
    loadRoom: function (code) {
      var R = code && ROOMS[code];
      var R0 = room();
      if (!R) return false;
      var nick = (R0 && CUR && CUR.code === code ? myNick(R0) : "") || savedNick() || "나";
      CUR = { code: code, nick: nick };
      saveCur();
      joinAsMember(R, nick, true);
      UI.day = 1;
      saveUI();
      startPoll();
      var t = roomTrip(R);
      var b = bridge();
      if (t && b && b.applyRoomTrip) b.applyRoomTrip(t, R.code, true);
      render();
      pull();
      return !!t;
    },
    // 3단계 '내 모임방 바로 가기' — 목록에서 누른 방을 바로 열어 모임방 탭으로 간다
    // (이 폰의 여행 계획은 건드리지 않는다 — 방의 여행은 방 안에서 '여행 계획'으로 불러온다)
    enter: function (code) {
      code = normCode(code);
      if (!code || !ROOMS[code]) return false;
      doJoin(code, myNick() || savedNick() || "나");
      return true;
    },
    // '새 모임방 만들기' — 지금 보고 있던 방은 목록에 남기고 만들기 화면을 연다
    newRoom: function () {
      CUR = null;
      saveCur();
      stopPoll();
      UI.day = 1;
      saveUI();
      render();
      var b = bridge();
      if (b && b.goTab) b.goTab("room");
    },
    // 모임방 '같이 체크' (준비물과 맞추는 데 쓴다)
    checks: function () {
      var R = room();
      if (!R) return [];
      return (R.checks || [])
        .filter(function (c) {
          return c && !c.deleted;
        })
        .map(function (c) {
          return { id: c.id, pk: c.pk || "", pid: c.pid || "", text: c.text || "", done: !!c.done, updated: Number(c.updated) || 0 };
        });
    },
    // 준비물 목록을 모임방 같이 체크에 넣는다 (없는 것만, 더 최근 것이면 상태도 맞춘다)
    packSeed: function (items) {
      var R = room();
      if (!R || !items || !items.length) return 0;
      R.checks = R.checks || [];
      var t = now();
      var added = 0;
      var touched = 0;
      items.forEach(function (o) {
        if (!o || !o.pk) return;
        var c = null;
        for (var i = 0; i < R.checks.length; i++) {
          if (R.checks[i] && !R.checks[i].deleted && R.checks[i].pk === o.pk) {
            c = R.checks[i];
            break;
          }
        }
        if (!c) {
          R.checks.push({ id: uid("k"), text: String(o.text || "").slice(0, 40), done: !!o.done, by: "", at: o.done ? t : 0, updated: t, pk: o.pk });
          added++;
          return;
        }
        var mine = Number(o.at) || 0;
        if (mine > (Number(c.updated) || 0) && !!o.done !== !!c.done) {
          c.done = !!o.done;
          c.updated = mine;
          c.at = o.done ? mine : 0;
          c.by = o.done ? myNick(R) || "" : "";
          touched++;
        }
      });
      if (added || touched) {
        persist();
        if (document.body.dataset.tab === "room") render();
      }
      return added;
    },
    // 준비물 탭에서 체크했을 때 → 모임방 같이 체크
    packCheck: function (o) {
      var R = room();
      if (!R || !o) return;
      R.checks = R.checks || [];
      var t = now();
      // 준비물 탭의 id(passport 등)를 방에서 골라 등록한 항목과 맞춘다
      var pid = o.pid || (o.pk && o.pk.indexOf("::") > 0 ? String(o.pk).split("::").pop() : "");
      var c = null;
      for (var i = 0; i < R.checks.length; i++) {
        var x = R.checks[i];
        if (!x) continue;
        if (o.id && x.id === o.id) {
          c = x;
          break;
        }
        if (!o.id && pid && x.pid === pid && !x.deleted) {
          c = x;
          break;
        }
        if (!o.id && o.pk && x.pk === o.pk && !x.deleted) {
          c = x;
          break;
        }
      }
      if (!c && o.pk) {
        c = { id: uid("k"), text: String(o.text || "").slice(0, 40), done: false, by: "", at: 0, updated: t, pk: o.pk, pid: pid };
        R.checks.push(c);
      }
      if (!c) return;
      c.done = !!o.done;
      c.updated = t;
      c.at = o.done ? t : 0;
      c.by = o.done ? myNick(R) || "" : "";
      c.deleted = false;
      persist();
      if (document.body.dataset.tab === "room") render();
    },
    // 방 시간 계획표를 여행중 탭에 보여 줄 모양으로
    schedule: function () {
      var R = room();
      if (!R) return null;
      var items = [];
      var days = Math.max(1, Math.min(10, Number(R.days) || 1));
      for (var d = 1; d <= days; d++) {
        ttItems(R, d).forEach(function (it) {
          items.push({ id: it.id, day: d, time: it.time || "", title: it.title || "", place: it.place || "", who: it.who || "" });
        });
      }
      if (!items.length) return null;
      return { code: R.code, name: R.name || "", items: items };
    },
    /* 여행안내 도우미에서 방 일정을 그 자리에서 고치기·지우기·넣고, 순서 바꾸기 */
    ttSwap: function (day, id, dir) {
      return ttSwap(day, id, dir);
    },
    ttSet: function (day, id, o) {
      var R = room();
      if (!R || !id || !o) return false;
      var d = Math.max(1, Math.min(10, Number(day) || 0));
      var it = null;
      ((R.timetable || {})[d] || []).forEach(function (x) {
        if (x && x.id === id && !x.deleted) it = x;
      });
      if (!it) return false;
      var t = now();
      it.time = String(o.time || it.time || "").slice(0, 5);
      it.title = String(o.title || "").trim().slice(0, 40) || it.title;
      if (o.place != null) it.place = String(o.place).trim().slice(0, 40);
      if (o.who != null) it.who = String(o.who).trim().slice(0, 12);
      it.updated = t;
      persist();
      if (document.body.dataset.tab === "room") render();
      return true;
    },
    ttDel: function (day, id) {
      var R = room();
      if (!R || !id) return false;
      var d = Math.max(1, Math.min(10, Number(day) || 0));
      var it = null;
      ((R.timetable || {})[d] || []).forEach(function (x) {
        if (x && x.id === id && !x.deleted) it = x;
      });
      if (!it) return false;
      // 다른 폰에서도 사라지게 삭제 표시를 남긴다
      it.deleted = true;
      it.delArmed = false;
      it.updated = now();
      UI.editId = "";
      persist();
      if (document.body.dataset.tab === "room") render();
      return true;
    },
    ttAdd: function (day, o) {
      var R = room();
      if (!R || !o) return false;
      var title = String(o.title || "").trim().slice(0, 40);
      if (!title) return false;
      var d = Math.max(1, Math.min(10, Number(day) || 1));
      R.timetable = R.timetable || {};
      R.timetable[d] = R.timetable[d] || [];
      R.timetable[d].push({
        id: uid("t"),
        time: String(o.time || "").slice(0, 5),
        title: title,
        place: String(o.place || "").slice(0, 40),
        who: String(o.who || "").slice(0, 12),
        updated: now(),
      });
      if (d > (Number(R.days) || 1)) R.days = d;
      persist();
      if (document.body.dataset.tab === "room") render();
      return true;
    },
    // 이 방 여행을 새로 짜서 확정한 계획을 이 방 시간 계획표에 그대로 저장한다
    // ({ trip, days:[{ t, title, items:[{ time, h, at }] }] })
    applyPlan: function (code, data) {
      code = normCode(code);
      var R = code ? ROOMS[code] : null;
      if (!R || !data) return false;
      var t = now();
      var days = Array.isArray(data.days) ? data.days.slice(0, 10) : [];
      // ① 지금 계획표는 다른 폰에서도 사라지게 삭제 표시해 둔다
      Object.keys(R.timetable || {}).forEach(function (d) {
        (R.timetable[d] || []).forEach(function (it) {
          if (!it || it.deleted) return;
          it.deleted = true;
          it.updated = t;
        });
      });
      R.timetableResetAt = t;
      // ② 새 계획으로 다시 채운다
      R.timetable = R.timetable || {};
      var n = 0;
      days.forEach(function (d, i) {
        var day = i + 1;
        var list = ((d && d.items) || [])
          .filter(function (x) {
            return x && (x.h || x.title);
          })
          .map(function (x) {
            return {
              id: uid("t"),
              time: String(x.time || "").slice(0, 5),
              title: String(x.h || x.title || "").slice(0, 40),
              place: String(x.at || x.place || "").slice(0, 40),
              who: "",
              updated: t + 1,
            };
          });
        if (list.length) {
          R.timetable[day] = (R.timetable[day] || []).concat(list);
          n += list.length;
        }
      });
      R.days = Math.max(1, Math.min(10, days.length || 1));
      UI.day = 1;
      UI.editId = "";
      saveUI();
      // ③ 이 방의 여행 정보도 같이 맞춘다
      var tr = data.trip || null;
      if (tr && tr.dest) {
        R.trip = {
          dest: String(tr.dest).slice(0, 20),
          region: tr.region === "overseas" ? "overseas" : "domestic",
          nights: Math.max(0, Math.min(30, Number(tr.nights) || 0)),
          pax: Math.max(1, Math.min(20, Number(tr.pax) || 1)),
          style: tr.style || "휴양·힐링",
          startDate: tr.startDate || "",
          origin: tr.origin || "",
          mode: tr.mode || "",
          updated: t,
          src: "plan",
        };
      }
      R.updatedAt = t;
      ROOMS[R.code] = R;
      saveRooms();
      if (CUR && CUR.code === R.code) schedulePush();
      if (document.body.dataset.tab === "room") render();
      return !!n;
    },
    // 여행짜기에서 만든 계획을 이 방의 여행으로 저장 (같은 방 사람들도 같이 봄)
    setTrip: function (t) {
      var R = room();
      if (!R || !t || !t.dest) return;
      var cur = roomTrip(R);
      // 다른 여행지 계획이면 이 방 여행은 건드리지 않는다 (방 여행을 빼앗지 않게)
      if (cur && cur.dest && cur.dest !== t.dest) return;
      R.trip = {
        dest: t.dest,
        region: t.region,
        nights: Number(t.nights) || 0,
        pax: Number(t.pax) || 0,
        style: t.style || "",
        startDate: t.startDate || "",
        origin: t.origin || "",
        mode: t.mode || "",
        updated: now(),
        src: "plan",
      };
      persist();
      render();
    },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
