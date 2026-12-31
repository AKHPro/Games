/* Englishia teacher-role 1.4.3
   Approved-teacher permissions (class/host mode, teacher page, אשר grants the role).
   Does not modify englishia-auth.js. Owner/managers always can host.
   Until Amir approves, a teacher registrant has regular player permissions only.
   The 'מורה' title reuses ranks/{uid}.customName (the same field Amir set manually).
*/
(function (global) {
  "use strict";
  var VERSION = "1.4.13";
  var FB_SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var TITLE = "מורה";
  var PROTECTED_RANK_UIDS = {
    "5CNeyJklksRhr6d7sAx5CDRDj5q1": true,
    "ZMgnpF412hdOIy8IeqCGUWCAZZu2": true
  };
  var state = {
    ready: false,
    uid: "",
    canHost: false,
    approved: false,
    pending: false,
    rejected: false,
    staff: false,
    request: null,
    teacherDoc: null,
    myTeachers: []
  };
  var listeners = [];
  var dirTimer = 0;

  function mock() { return global.__ENG_TEACHER_MOCK || null; }

  function authApi() { return global.EnglishiaAuth; }
  function isStaff() {
    var A = authApi();
    if (!A) return false;
    try {
      var admin = typeof A.isAdmin === "function" ? A.isAdmin() : A.isAdmin;
      var owner = typeof A.isOwner === "function" ? A.isOwner() : A.isOwner;
      return !!(admin || owner);
    } catch (e) { return false; }
  }
  function currentUser() {
    var A = authApi();
    return (A && A.user) || null;
  }
  function requestedRoleOf(u) {
    u = u || currentUser() || {};
    return u.requestedRole || (u.doc && u.doc.requestedRole) || "";
  }

  function statusKey() {
    if (state.approved) return "approved";
    if (state.rejected) return "rejected";
    if (state.pending) return "pending";
    return "none";
  }
  function statusLabel() {
    var k = statusKey();
    if (k === "approved") return "מורה מאושר";
    if (k === "pending") return "ממתין לאישור";
    if (k === "rejected") return "הבקשה נדחתה";
    return "";
  }
  function canHost() {
    if (mock() && typeof mock().canHost === "boolean") return mock().canHost;
    return !!(state.canHost);
  }

  function emit() {
    var ev = { canHost: canHost(), approved: state.approved, pending: state.pending, rejected: state.rejected, staff: state.staff, status: statusKey(), label: statusLabel(), teachers: state.myTeachers.slice() };
    listeners.forEach(function (cb) { try { cb(ev); } catch (e) {} });
    try { global.dispatchEvent(new CustomEvent("englishia-teacher-role", { detail: ev })); } catch (e2) {}
  }

  function applyHostClass() {
    var root = document.documentElement;
    if (!root) return;
    var host = canHost();
    root.classList.toggle("eng-can-host", host);
    root.classList.toggle("eng-no-host", !host);
    applyHostGates(document);
  }

  function isHostControl(el) {
    if (!el || !el.getAttribute) return false;
    if (el.hasAttribute("data-teacher-host")) return true;
    var act = el.getAttribute("data-act") || "";
    if (act === "host") return true;
    var go = el.getAttribute("data-go") || el.id || "";
    if (go === "hostSetup" || go === "go-online" || go === "go-present" || go === "bProject" || go === "online" || go === "present") return true;
    /* 1.4.9: only the clicked control itself. Matching textContent of a parent
       card/screen used to swallow every click on the Grammar Maze start menu
       (the hidden "Classroom board" / "Create room" labels live inside it). */
    var tag = (el.tagName || "").toLowerCase();
    if (tag !== "button" && tag !== "a" && tag !== "label" && !(el.classList && (el.classList.contains("chip") || el.classList.contains("gs-tile")))) return false;
    var txt = String(el.getAttribute("aria-label") || "");
    var own = "";
    try {
      if (el.childNodes && el.childNodes.length <= 8) own = el.textContent || "";
    } catch (e) {}
    txt = (txt + " " + own).replace(/\s+/g, " ").trim();
    if (!txt || txt.length > 80) return false;
    if (/לוח בכיתה|Classroom board|פתיחת חדר \(מורה|הקרנה על הלוח|מסך מורה|חדר חדש|Create room|פתח חדר אונליין|פתח חדר במצב הצגה|פתיחת חדר אונליין/.test(txt) && !/הצטרפ/.test(txt)) return true;
    return false;
  }

  function applyHostGates(root) {
    root = root || document;
    if (!root.querySelectorAll) return;
    var host = canHost();
    var nodes = root.querySelectorAll("[data-teacher-host], #bProject, #go-online, #go-present, [data-go='online'], [data-go='present'], [data-go='hostSetup'], [data-act='host']");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.id === "go-join" || (el.getAttribute("data-go") === "join")) continue;
      el.hidden = !host;
      el.setAttribute("aria-hidden", host ? "false" : "true");
      if (!host) el.setAttribute("data-teacher-gated", "1");
      else el.removeAttribute("data-teacher-gated");
    }
    /* Grammar Maze classroom-board chip (display settings) */
    var chips = root.querySelectorAll("#displayChips button, #displayChips .chip, [data-display]");
    for (var j = 0; j < chips.length; j++) {
      var t = chips[j].textContent || "";
      if (/לוח בכיתה|Classroom board/.test(t)) {
        chips[j].hidden = !host;
        chips[j].setAttribute("data-teacher-host", "1");
      }
    }
  }

  function injectCss() {
    if (document.getElementById("eng-teacher-role-css")) return;
    var s = document.createElement("style");
    s.id = "eng-teacher-role-css";
    s.textContent =
      "html.eng-no-host [data-teacher-host]{display:none !important}" +
      "html.eng-no-host [data-teacher-gated]{display:none !important}" +
      ".eng-tr-chip{display:inline-flex;align-items:center;gap:8px;margin:6px 0;padding:8px 14px;border-radius:999px;font-weight:800;font-size:18px;line-height:1.3}" +
      ".eng-tr-chip.pending{background:#fff3d6;color:#7a4b00;border:2px solid #f0c14b}" +
      ".eng-tr-chip.approved{background:#e5f7e3;color:#165d12;border:2px solid #7bc47b}" +
      ".eng-tr-chip.rejected{background:#fde8e6;color:#8a1c12;border:2px solid #e7a39c}" +
      ".eng-tr-chip svg{width:20px;height:20px;flex:none}" +
      ".eng-tr-teachers{margin-top:12px;padding-top:8px}" +
      ".eng-tr-teachers ul{margin:6px 0 0;padding:0 1.2em 0 0;font-size:20px}" +
      "a.eng-tr-link,button.eng-tr-link{display:inline-flex;align-items:center;gap:8px;margin:8px 0;padding:10px 16px;border-radius:14px;background:#1f6feb;color:#fff;font-weight:800;font-size:18px;text-decoration:none;border:0;cursor:pointer}" +
      "a.eng-tr-link:hover,button.eng-tr-link:hover{filter:brightness(1.08)}" +
      "#eng-tr-suggest{position:absolute;right:0;left:0;top:100%;z-index:40;background:#fff;border:3px solid #d9c9a8;border-top:0;border-radius:0 0 14px 14px;max-height:260px;overflow:auto;margin:0;padding:0;list-style:none}" +
      "#eng-tr-suggest li{margin:0}" +
      "#eng-tr-suggest button{display:block;width:100%;text-align:right;background:none;border:0;padding:12px 14px;font:inherit;font-size:20px;font-weight:700;cursor:pointer}" +
      "#eng-tr-suggest button:hover,#eng-tr-suggest button.active{background:#fff3d6}" +
      ".eng-tr-request{display:inline-flex;align-items:center;gap:8px;margin:10px 0 0;padding:10px 16px;border:0;border-radius:14px;background:#ef8f1e;color:#fff;font:800 18px/1.2 inherit;cursor:pointer;box-shadow:0 3px 0 #a85d0b}" +
      ".eng-tr-request:disabled{opacity:.6;cursor:not-allowed;box-shadow:none}" +
      ".eng-tr-req-status{margin:10px 0 0;font-size:18px;font-weight:700;color:#5b5348}" +
      ".eng-tr-admin-teachers h3{font-size:22px;margin:16px 0 8px}" +
      ".eng-tr-admin-status{display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:20px;line-height:1.3;margin:6px 0;padding:8px 14px;border-radius:999px}" +
      ".eng-tr-admin-status.approved{background:#e5f7e3;color:#165d12;border:2px solid #7bc47b}" +
      ".eng-tr-admin-status.pending{background:#fff3d6;color:#7a4b00;border:2px solid #f0c14b}" +
      ".eng-tr-admin-status.none{background:#f3efe6;color:#5b5348;border:2px solid #d9c9a8}" +
      ".eng-tr-admin-teachers .btn{display:inline-flex;align-items:center;gap:8px;font-size:18px;font-weight:800}" +
      ".eng-tr-admin-teachers .btn svg{width:22px;height:22px;flex:none}" +
      ".eng-tr-admin-err{color:#8a1c12;font-weight:700;font-size:18px;margin:8px 0 0}" +
      "#eng-tr-co-suggest{position:absolute;right:0;left:0;top:100%;z-index:40;background:#fff;border:3px solid #d9c9a8;border-top:0;border-radius:0 0 14px 14px;max-height:280px;overflow:auto;margin:0;padding:0;list-style:none}" +
      "#eng-tr-co-suggest li{margin:0}" +
      "#eng-tr-co-suggest button{display:block;width:100%;text-align:right;background:none;border:0;padding:12px 14px;font:inherit;font-size:20px;font-weight:700;cursor:pointer}" +
      "#eng-tr-co-suggest button:hover{background:#fff3d6}" +
      "#eng-tr-co-suggest button:disabled{opacity:.55;cursor:default}";
    (document.head || document.documentElement).appendChild(s);
  }

  function svg(kind) {
    if (kind === "wait") return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
    if (kind === "ok") return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
    if (kind === "no") return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    if (kind === "users") return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
    return "";
  }

  function chipHtml() {
    var k = statusKey(), lab = statusLabel();
    if (!lab) return "";
    var cls = k === "approved" ? "approved" : (k === "rejected" ? "rejected" : "pending");
    var ic = k === "approved" ? "ok" : (k === "rejected" ? "no" : "wait");
    return '<div class="eng-tr-chip ' + cls + '" data-eng-tr-status="' + k + '">' + svg(ic) + "<span>" + lab + "</span></div>";
  }

  function siteRootFromScript() {
    try {
      var sel = document.querySelector("script[src*='teacher-role.js']");
      if (sel && sel.src) return new URL("../", sel.src.replace(/[#?].*$/, "")).href;
    } catch (e) {}
    return "";
  }
  function teacherPageHref() {
    try {
      var p = location.pathname || "";
      if (p.indexOf("/demo/") !== -1) {
        var root = p.slice(0, p.indexOf("/demo/") + 6);
        return root + "teacher/";
      }
      var root = siteRootFromScript();
      if (root) return new URL("teacher/", root).href;
    } catch (e) {}
    return "teacher/";
  }

  function isAccountProfileBox(box) {
    return !!(box && box.querySelector('[data-eng="out"]') && box.querySelector('[data-eng="name"]') && !box.querySelector("#eng-user") && !box.querySelector("#eng-name"));
  }

  function setRequestedRole(role) {
    if (role !== "student" && role !== "teacher") return Promise.resolve();
    var u = currentUser();
    if (!u || !u.uid || u.isAnonymous) return Promise.reject({ heb: "צריך להתחבר." });
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      return ctx.F.updateDoc(ctx.F.doc(ctx.db, "users", u.uid), { requestedRole: role });
    });
  }

  function writeTeacherSignup(u) {
    u = u || currentUser() || {};
    if (global.EnglishiaBugReport && typeof EnglishiaBugReport.notifyTeacherSignup === "function") {
      return EnglishiaBugReport.notifyTeacherSignup({
        name: u.displayName || u.username || "",
        username: u.username || "",
        email: u.email || ""
      });
    }
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      if (!u.uid || u.isAnonymous) return Promise.reject({ heb: "צריך להתחבר." });
      var F = ctx.F, db = ctx.db;
      var data = {
        uid: u.uid,
        studentName: String(u.displayName || u.username || "מורה").slice(0, 20) || "מורה",
        username: String(u.username || "").slice(0, 15),
        gameId: "englishia",
        gameVersion: "signup",
        description: "בקשת הרשמת מורה",
        screenshot: "",
        hasScreenshot: false,
        userAgent: String((typeof navigator !== "undefined" && navigator.userAgent) || "").slice(0, 400),
        screen: String((typeof screen !== "undefined" && screen.width) || (typeof window !== "undefined" && window.innerWidth) || 0) + "x" + String((typeof screen !== "undefined" && screen.height) || (typeof window !== "undefined" && window.innerHeight) || 0),
        roomCode: "",
        status: "open",
        source: (typeof location !== "undefined" && /\/demo\//.test(location.pathname)) ? "demo" : "site",
        createdAt: F.serverTimestamp(),
        type: "teacherSignup",
        email: String(u.email || "").slice(0, 80)
      };
      var batch = F.writeBatch(db);
      batch.set(F.doc(db, "bugReportMeta", u.uid), { lastAt: F.serverTimestamp() });
      batch.set(F.doc(F.collection(db, "bugReports")), data);
      return batch.commit();
    });
  }

  function requestTeacherAccess() {
    var u = currentUser();
    if (!u || u.isAnonymous) return Promise.reject({ heb: "צריך להתחבר." });
    if (state.approved) return Promise.resolve({ ok: true, already: true });
    var m = mock();
    if (m) {
      state.pending = true;
      emit();
      return Promise.resolve({ ok: true, mocked: true });
    }
    if (global.EnglishiaLoginGate && typeof EnglishiaLoginGate.afterRegister === "function") {
      return EnglishiaLoginGate.afterRegister(u, "teacher").then(function () { return loadRole(); });
    }
    return setRequestedRole("teacher").then(function () {
      return writeTeacherSignup(u);
    }).then(function () { return loadRole(); });
  }

  function paintMenuExtras() {
    var slots = document.querySelectorAll("#engSlot, #engSlotStart, #engSlotEnd, .m-auth, .eng-menu");
    /* also inject into open auth/profile boxes */
    var boxes = document.querySelectorAll(".eng-box");
    var html = chipHtml();
    var link = canHost() ? '<a class="eng-tr-link" href="' + teacherPageHref() + '">' + svg("users") + "<span>דף המורה</span></a>" : "";
    function put(box, asProfile) {
      if (!box) return;
      var hold = box.querySelector(".eng-tr-slot");
      if (!hold) {
        hold = document.createElement("div");
        hold.className = "eng-tr-slot";
        box.appendChild(hold);
      }
      var extra = "";
      var profile = asProfile && isAccountProfileBox(box);
      if (profile && state.pending && !state.staff && !state.approved) {
        extra += '<p class="eng-tr-req-status">ההרשמה כמורה ממתינה לאישור.</p>';
      }
      if (profile && state.myTeachers && state.myTeachers.length) {
        extra += '<div class="eng-tr-teachers"><strong>המורים שלי</strong><ul>' +
          state.myTeachers.map(function (t) { return "<li>" + escapeHtml(displayTeacherName(t)) + "</li>"; }).join("") +
          "</ul></div>";
      }
      /* Profile keeps info only. Actions (דף המורה, ניהול, בקשת מורה, הצטרפות…) live in the hamburger. */
      var next = profile ? extra : (html + extra);
      if (hold._engTrHtml !== next) {
        hold._engTrHtml = next;
        hold.innerHTML = next;
      }
    }
    for (var i = 0; i < boxes.length; i++) put(boxes[i], true);
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function looksLikeUid(s) {
    s = String(s || "").trim();
    return !s || (s.length >= 20 && /^[A-Za-z0-9]+$/.test(s));
  }
  function displayTeacherName(t, fallback) {
    t = t || {};
    var id = t.uid || t.id || "";
    var n = String(t.displayName || t.teacherName || t.name || t.username || "").trim();
    if (!n || n === id || looksLikeUid(n)) return fallback || "מורה";
    return n;
  }
  function resolveTeacherNames(list) {
    list = (list || []).map(function (t) { return t || {}; });
    var named = list.map(function (t) {
      return { uid: t.uid || t.id || "", name: displayTeacherName(t, ""), username: t.username || "", grantedAt: t.grantedAt || t.approvedAt || t.createdAt || 0, displayName: displayTeacherName(t, "") };
    });
    var need = named.filter(function (t) { return t.uid && (!t.name || looksLikeUid(t.name)); });
    if (!need.length) {
      named.forEach(function (t) { if (!t.name) t.name = "מורה"; t.displayName = t.name; });
      return Promise.resolve(named);
    }
    var m = mock();
    if (m) {
      var dir = m.directory || [], approved = m.approvedTeachers || [];
      named.forEach(function (t) {
        if (t.name && !looksLikeUid(t.name)) return;
        var hit = dir.concat(approved).filter(function (x) { return x && x.uid === t.uid; })[0];
        t.name = displayTeacherName(hit || t, "מורה");
        t.displayName = t.name;
        if (hit && hit.username) t.username = hit.username;
      });
      return Promise.resolve(named);
    }
    return fb().then(function (ctx) {
      if (!ctx) {
        named.forEach(function (t) { if (!t.name) t.name = "מורה"; t.displayName = t.name; });
        return named;
      }
      var F = ctx.F, db = ctx.db;
      return Promise.all(named.map(function (t) {
        if (t.name && !looksLikeUid(t.name)) return t;
        return Promise.all([
          F.getDoc(F.doc(db, "userDirectory", t.uid)).catch(function () { return null; }),
          F.getDoc(F.doc(db, "teachers", t.uid)).catch(function () { return null; })
        ]).then(function (r) {
          var dir = r[0] && r[0].exists && r[0].exists() ? (r[0].data() || {}) : {};
          var te = r[1] && r[1].exists && r[1].exists() ? (r[1].data() || {}) : {};
          t.username = t.username || dir.username || "";
          t.grantedAt = t.grantedAt || te.grantedAt || te.approvedAt || 0;
          t.name = displayTeacherName({
            uid: t.uid,
            displayName: dir.displayName,
            username: dir.username,
            teacherName: te.teacherName || te.name,
            name: te.name
          }, "מורה");
          t.displayName = t.name;
          return t;
        });
      }));
    }).catch(function () {
      named.forEach(function (t) { if (!t.name) t.name = "מורה"; t.displayName = t.name; });
      return named;
    });
  }

  /* Firestore in this file talks to the same "englishia" app as Auth, but it
     used the raw SDK: no timeout, no retry, no connection kick. Auth only
     guards its own getDoc/getDocs. On iPhone Safari the long-polling channel
     can drop and a single setDoc/getDoc then fails with code "unavailable"
     ("אין חיבור לשרת כרגע. נסו שוב. (unavailable)"). That is what «הפוך למורה»
     hit: setDoc(teachers/{uid}) + getDoc/setDoc(teacherRequests/{uid}), not a
     Cloud Function and not a rules denial (those come back as permission-denied). */
  var fbCache = null, fbLoading = null, fsKickAt = 0;
  var FS_READ_MS = 9000, FS_WRITE_MS = 12000, FS_TRIES = 3;
  function fsNetErr(e) {
    var c = e && e.code;
    return c === "unavailable" || c === "deadline-exceeded" || c === "timeout" || c === "aborted" ||
      /offline|network|timed? ?out|unavailable/i.test((e && e.message) || "");
  }
  function fsKickNetwork(rawF, db) {
    if (Date.now() - fsKickAt < 4000) return Promise.resolve();
    fsKickAt = Date.now();
    try { console.warn("englishia teacher-role: restarting the Firestore connection"); } catch (e) {}
    if (!rawF || !db || typeof rawF.disableNetwork !== "function") return Promise.resolve();
    return rawF.disableNetwork(db).then(function () { return rawF.enableNetwork(db); }).catch(function () {});
  }
  function guardFs(rawF, db) {
    if (!rawF || rawF.__engTrGuarded) return rawF;
    function guarded(fn, ms) {
      return function () {
        var args = arguments, left = FS_TRIES;
        function attempt() {
          var timer;
          var p = fn.apply(rawF, args);
          if (!p || typeof p.then !== "function") return p;
          var t = new Promise(function (_, rej) { timer = setTimeout(function () { rej({ code: "timeout", message: "timeout" }); }, ms); });
          return Promise.race([p, t]).then(function (v) { clearTimeout(timer); return v; }, function (e) {
            clearTimeout(timer);
            if (!fsNetErr(e)) throw e;
            if (--left <= 0) throw e;
            return fsKickNetwork(rawF, db)
              .then(function () { return new Promise(function (r) { setTimeout(r, 600 * (FS_TRIES - left)); }); })
              .then(attempt);
          });
        }
        return attempt();
      };
    }
    var G = Object.assign({}, rawF);
    G.getDoc = guarded(rawF.getDoc, FS_READ_MS);
    G.getDocs = guarded(rawF.getDocs, FS_READ_MS);
    if (rawF.setDoc) G.setDoc = guarded(rawF.setDoc, FS_WRITE_MS);
    if (rawF.updateDoc) G.updateDoc = guarded(rawF.updateDoc, FS_WRITE_MS);
    if (rawF.deleteDoc) G.deleteDoc = guarded(rawF.deleteDoc, FS_WRITE_MS);
    G.__engTrGuarded = true;
    return G;
  }
  function fb() {
    if (typeof global.__ENG_TR_FB_STUB === "function") {
      return Promise.resolve(global.__ENG_TR_FB_STUB()).then(function (ctx) {
        if (ctx && ctx.F) ctx.F = guardFs(ctx.F, ctx.db || {});
        return ctx;
      });
    }
    if (fbCache) return Promise.resolve(fbCache);
    if (fbLoading) return fbLoading;
    fbLoading = import(FB_SDK + "firebase-app.js").then(function (appM) {
      return import(FB_SDK + "firebase-firestore.js").then(function (F) {
        var app = null;
        try { app = appM.getApp("englishia"); } catch (e) { app = null; }
        if (!app && appM.getApps) {
          var apps = appM.getApps();
          for (var i = 0; i < apps.length; i++) if (apps[i].name === "englishia") { app = apps[i]; break; }
        }
        if (!app) return null;
        var db;
        try { db = F.initializeFirestore(app, { experimentalForceLongPolling: true }); } catch (e2) { db = F.getFirestore(app); }
        var ctx = { F: guardFs(F, db), db: db, app: app };
        fbCache = ctx;
        return ctx;
      });
    }).then(function (ctx) {
      if (!ctx) fbLoading = null;
      return ctx;
    }, function (e) {
      fbLoading = null;
      throw e;
    });
    return fbLoading;
  }

  function loadRole() {
    var m = mock();
    if (m) {
      state.approved = !!m.approved;
      state.pending = !!m.pending && !m.approved;
      state.rejected = !!m.rejected && !m.approved;
      state.staff = !!m.staff;
      state.canHost = m.canHost != null ? !!m.canHost : !!(state.approved || state.staff);
      state.myTeachers = m.teachers || [];
      state.ready = true;
      applyHostClass();
      paintMenuExtras();
      return resolveTeacherNames(state.myTeachers).then(function (named) {
        state.myTeachers = named;
        paintMenuExtras();
        emit();
        return state;
      });
    }
    var u = currentUser();
    var staff = isStaff();
    state.staff = staff;
    state.uid = u && u.uid ? u.uid : "";
    if (!u || u.isAnonymous) {
      state.approved = false; state.pending = false; state.rejected = false;
      state.canHost = !!staff;
      state.teacherDoc = null; state.request = null; state.myTeachers = [];
      state.ready = true;
      applyHostClass(); paintMenuExtras(); emit();
      return Promise.resolve(state);
    }
    return fb().then(function (ctx) {
      if (!ctx) {
        state.canHost = staff; state.ready = true; applyHostClass(); paintMenuExtras(); emit();
        return state;
      }
      var F = ctx.F, db = ctx.db, uid = u.uid;
      return Promise.all([
        F.getDoc(F.doc(db, "teachers", uid)).catch(function () { return null; }),
        F.getDoc(F.doc(db, "teacherRequests", uid)).catch(function () { return null; }),
        F.getDocs(F.collection(db, "studentTeachers", uid, "links")).catch(function () { return null; })
      ]).then(function (r) {
        var tdoc = r[0] && r[0].exists && r[0].exists() ? r[0].data() : null;
        var req = r[1] && r[1].exists && r[1].exists() ? r[1].data() : null;
        var links = [];
        if (r[2] && r[2].forEach) r[2].forEach(function (s) { var d = s.data() || {}; d.uid = s.id; links.push(d); });
        state.teacherDoc = tdoc;
        state.request = req;
        state.approved = !!tdoc;
        state.rejected = !tdoc && req && req.status === "rejected";
        state.pending = !tdoc && !state.rejected && (requestedRoleOf(u) === "teacher" || (req && req.status === "pending"));
        state.canHost = !!(staff || state.approved);
        state.myTeachers = links.map(function (x) {
          return { uid: x.uid, name: x.teacherName || x.name || x.displayName || "", username: x.username || "" };
        });
        state.ready = true;
        applyHostClass(); paintMenuExtras();
        syncDirectory(ctx, u);
        if (state.pending) ensurePendingRequest(ctx, u);
        injectAdminTeachers();
        return resolveTeacherNames(state.myTeachers).then(function (named) {
          state.myTeachers = named;
          paintMenuExtras();
          emit();
          return state;
        });
      });
    }).catch(function () {
      state.canHost = staff; state.ready = true; applyHostClass(); paintMenuExtras(); emit();
      return state;
    });
  }

  function syncDirectory(ctx, u) {
    if (!ctx || !u || u.isAnonymous) return;
    var name = u.displayName || u.username || "";
    var username = u.username || "";
    if (!name && !username) return;
    var F = ctx.F, db = ctx.db;
    var data = {
      displayName: String(name).slice(0, 20),
      username: String(username).slice(0, 15),
      nameKey: String(name).toLowerCase().slice(0, 20),
      userKey: String(username).toLowerCase().slice(0, 15),
      updatedAt: F.serverTimestamp()
    };
    F.setDoc(F.doc(db, "userDirectory", u.uid), data).catch(function () {});
  }

  function ensurePendingRequest(ctx, u) {
    if (!ctx || !u || requestedRoleOf(u) !== "teacher") return;
    if (state.approved || state.rejected || (state.request && state.request.status)) return;
    var F = ctx.F, db = ctx.db;
    F.getDoc(F.doc(db, "teacherRequests", u.uid)).then(function (s) {
      if (s && s.exists && s.exists()) return;
      return F.setDoc(F.doc(db, "teacherRequests", u.uid), {
        status: "pending",
        requestedAt: F.serverTimestamp(),
        name: String(u.displayName || u.username || "").slice(0, 20)
      });
    }).catch(function () {});
  }

  /* ---------- owner grant / revoke (called from bug-report markDecision) ---------- */
  function applyOwnerDecision(rec, decision) {
    rec = rec || {};
    var uid = rec.uid || rec.userId;
    var name = rec.studentName || rec.name || rec.username || "";
    if (!uid) return Promise.resolve();
    if (decision === "approved") return grantTeacher(uid, name);
    if (decision === "rejected") return revokeTeacher(uid, name);
    return Promise.resolve();
  }

  function grantTeacher(uid, name) {
    var m = mock();
    if (m) {
      m.statusOf = m.statusOf || {};
      m.statusOf[uid] = { approved: true, pending: false, rejected: false, name: String(name || "").slice(0, 20) };
      if (m.approvedUids && m.approvedUids.indexOf(uid) === -1) m.approvedUids.push(uid);
      if (m.onGrant) m.onGrant({ uid: uid, name: name, title: TITLE });
      return setTeacherTitle(uid, true).then(function () { return { ok: true, mocked: true }; });
    }
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      var F = ctx.F, db = ctx.db, A = authApi();
      var me = (A && A.user && A.user.uid) || "";
      var reqRef = F.doc(db, "teacherRequests", uid);
      var teacherRef = F.doc(db, "teachers", uid);
      var teacherPayload = {
        name: String(name || "").slice(0, 20),
        grantedBy: me,
        grantedAt: F.serverTimestamp()
      };
      /* Read first, then write both docs. Each call is retried by guardFs.
         Previously setDoc(teachers) was started before getDoc resolved, so a
         dropped channel on the read still surfaced as a full failure. */
      return F.getDoc(reqRef).then(function (s) {
        var prev = (s && s.exists && s.exists()) ? (s.data() || {}) : {};
        return Promise.all([
          F.setDoc(teacherRef, teacherPayload),
          F.setDoc(reqRef, {
            status: "approved",
            requestedAt: prev.requestedAt || F.serverTimestamp(),
            name: prev.name || String(name || "").slice(0, 20),
            decidedAt: F.serverTimestamp(),
            decidedBy: me
          }, { merge: true })
        ]);
      }).then(function () { return setTeacherTitle(uid, true); }).then(function () { return { ok: true }; });
    });
  }

  function revokeTeacher(uid, nameHint) {
    var m = mock();
    if (m) {
      m.statusOf = m.statusOf || {};
      m.statusOf[uid] = { approved: false, pending: false, rejected: false };
      if (m.approvedUids) m.approvedUids = m.approvedUids.filter(function (id) { return id !== uid; });
      if (m.onRevoke) m.onRevoke({ uid: uid });
      return setTeacherTitle(uid, false).then(function () { return { ok: true, mocked: true }; });
    }
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      var F = ctx.F, db = ctx.db, A = authApi();
      var me = (A && A.user && A.user.uid) || "";
      return Promise.all([
        F.getDoc(F.doc(db, "teachers", uid)),
        F.getDoc(F.doc(db, "teacherRequests", uid))
      ]).then(function (r) {
        var jobs = [];
        if (r[0] && r[0].exists && r[0].exists()) jobs.push(F.deleteDoc(F.doc(db, "teachers", uid)));
        var prev = (r[1] && r[1].exists && r[1].exists()) ? (r[1].data() || {}) : {};
        var name = String(prev.name || nameHint || "").slice(0, 20) || "מורה";
        jobs.push(F.setDoc(F.doc(db, "teacherRequests", uid), {
          status: "rejected",
          requestedAt: prev.requestedAt || F.serverTimestamp(),
          name: name,
          decidedAt: F.serverTimestamp(),
          decidedBy: me
        }, { merge: true }));
        return Promise.all(jobs);
      }).then(function () { return setTeacherTitle(uid, false); }).then(function () { return { ok: true }; });
    });
  }

  function setTeacherTitle(uid, on) {
    if (PROTECTED_RANK_UIDS[uid]) return Promise.resolve({ skipped: true, protected: true });
    var A = authApi();
    if (!A || !A.admin || typeof A.admin.setRank !== "function" || typeof A.admin.getUser !== "function") {
      return Promise.resolve({ skipped: true });
    }
    return A.admin.getUser(uid).then(function (u) {
      var cur = (u && u.rankDoc) || {};
      var manual = cur.manual || "";
      var existing = (cur.customName || "").trim();
      if (on) return A.admin.setRank(uid, manual, TITLE);
      if (existing === TITLE) return A.admin.setRank(uid, manual, "");
      return { skipped: true, kept: existing };
    }).catch(function (e) { console.warn("englishia teacher title", e); return { skipped: true, error: e }; });
  }

  /* ---------- teacher page data APIs ---------- */
  function rosterRef(ctx, teacherUid) { return ctx.F.doc(ctx.db, "teacherRosters", teacherUid); }
  function myUid() { return (currentUser() && currentUser().uid) || state.uid; }

  function isOwnerUser() {
    var A = authApi();
    if (!A) return false;
    try { return !!(typeof A.isOwner === "function" ? A.isOwner() : A.isOwner); } catch (e) { return false; }
  }
  function isCoTeacherOf(g, uid) {
    uid = uid || myUid();
    return !!(g && (g.coTeacherUids || []).indexOf(uid) !== -1);
  }
  function isGroupOwner(g, uid) {
    uid = uid || myUid();
    return !!(g && (g.ownerUid === uid || isStaff()));
  }
  function canManageGroup(g, uid) {
    return isGroupOwner(g, uid) || isCoTeacherOf(g, uid);
  }
  function errHeb(e) {
    if (!e) return "הפעולה נכשלה.";
    if (e.heb) return e.heb;
    var code = e.code || "";
    var msg = String(e.message || e || "");
    var raw = (code + " " + msg).toLowerCase();
    if (raw.indexOf("permission") !== -1 || raw.indexOf("insufficient") !== -1 || code === "permission-denied") {
      return "אין הרשאה לבצע את הפעולה הזו. אם זו פעולה חדשה (למשל מורה שותף), ייתכן שצריך לעדכן את כללי השרת. (" + (code || "permission-denied") + ")";
    }
    if (raw.indexOf("not-found") !== -1) return "הפריט לא נמצא. (" + (code || "not-found") + ")";
    if (raw.indexOf("unavailable") !== -1 || raw.indexOf("network") !== -1 || raw.indexOf("offline") !== -1) {
      return "אין חיבור לשרת כרגע. נסו שוב. (" + (code || "network") + ")";
    }
    if (msg && msg.length < 160) return "הפעולה נכשלה: " + msg;
    return "הפעולה נכשלה." + (code ? " (" + code + ")" : "");
  }
  function tagErr(e) {
    if (e && e.heb) return e;
    var heb = errHeb(e);
    if (e && typeof e === "object") { try { e.heb = heb; return e; } catch (x) {} }
    return { heb: heb, cause: e };
  }
  function isPermDenied(e) {
    var raw = String((e && (e.code || e.message)) || e || "").toLowerCase();
    return raw.indexOf("permission") !== -1 || raw.indexOf("insufficient") !== -1;
  }


  function loadRoster(teacherUid) {
    teacherUid = teacherUid || myUid();
    var m = mock();
    if (m && m.roster) return Promise.resolve(m.roster.slice());
    return fb().then(function (ctx) {
      if (!ctx) return [];
      return ctx.F.getDoc(rosterRef(ctx, teacherUid)).then(function (s) {
        var d = s && s.exists && s.exists() ? s.data() : {};
        return (d.studentUids || []).slice();
      });
    });
  }

  function loadStudentCards(uids) {
    uids = uids || [];
    var m = mock();
    if (m && m.students) {
      return Promise.resolve(m.students.filter(function (s) { return !uids.length || uids.indexOf(s.uid) !== -1; }));
    }
    return fb().then(function (ctx) {
      if (!ctx) return [];
      var F = ctx.F, db = ctx.db;
      var jobs = uids.map(function (uid) {
        return Promise.all([
          F.getDoc(F.doc(db, "userDirectory", uid)).catch(function () { return null; }),
          F.getDoc(F.doc(db, "ranks", uid)).catch(function () { return null; }),
          F.getDoc(F.doc(db, "gstats", "all", "players", uid)).catch(function () { return null; }),
          F.getDoc(F.doc(db, "users", uid)).catch(function () { return null; })
        ]).then(function (r) {
          function dataOf(snap) { return snap && snap.exists && snap.exists() ? (snap.data() || {}) : {}; }
          var dir = dataOf(r[0]);
          var rank = dataOf(r[1]);
          var gs = dataOf(r[2]);
          var user = dataOf(r[3]);
          var email = user.email || dir.email || "";
          var total = rank.total != null ? Number(rank.total) : (gs.t != null ? Number(gs.t) : 0);
          var title = (rank.customName || "").trim();
          var seconds = gs.tt != null ? Number(gs.tt) : (gs.totalSeconds != null ? Number(gs.totalSeconds) : 0);
          return {
            uid: uid,
            displayName: firstRealName(dir.displayName, user.displayName, gs.name, user.name),
            username: firstRealName(dir.username, user.username, emailUsername(email)),
            email: email,
            total: total,
            seconds: seconds,
            customName: title,
            rankLabel: title || ""
          };
        });
      });
      return Promise.all(jobs);
    });
  }

  function addStudent(studentUid, name, groupId) {
    var m = mock();
    if (m && m.failAdd) {
      var fe = { code: m.failAdd, message: m.failAdd === "permission-denied" ? "Missing or insufficient permissions." : String(m.failAdd) };
      return Promise.reject(tagErr(fe));
    }
    if (m && m.onAdd) { m.onAdd({ uid: studentUid, name: name, groupId: groupId }); return Promise.resolve(); }
    var teacherUid = myUid();
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      var F = ctx.F, db = ctx.db;
      var batch = F.writeBatch(db);
      return F.getDoc(rosterRef(ctx, teacherUid)).then(function (s) {
        var uids = (s && s.exists && s.exists() && s.data().studentUids) ? s.data().studentUids.slice() : [];
        if (uids.indexOf(studentUid) === -1) uids.push(studentUid);
        batch.set(rosterRef(ctx, teacherUid), { ownerUid: teacherUid, studentUids: uids, updatedAt: F.serverTimestamp() });
        batch.set(F.doc(db, "studentTeachers", studentUid, "links", teacherUid), {
          name: String((currentUser() && (currentUser().displayName || currentUser().username)) || "מורה").slice(0, 20),
          addedAt: F.serverTimestamp()
        });
        if (groupId) {
          var gref = F.doc(db, "teacherGroups", groupId);
          return F.getDoc(gref).then(function (g) {
            if (!g.exists()) throw { heb: "הקבוצה לא נמצאה." };
            var gd = g.data() || {};
            if (!canManageGroup(gd, teacherUid)) throw { heb: "אפשר לערוך רק קבוצה שלכם או קבוצה שאתם מורים שותפים בה." };
            var mem = (gd.memberUids || []).slice();
            if (mem.indexOf(studentUid) === -1) mem.push(studentUid);
            batch.update(gref, { memberUids: mem, updatedAt: F.serverTimestamp() });
            return batch.commit();
          });
        }
        return batch.commit();
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function removeStudent(studentUid, groupIdOnly) {
    var m = mock();
    if (m && m.onRemove) { m.onRemove({ uid: studentUid, groupId: groupIdOnly }); return Promise.resolve(); }
    var teacherUid = myUid();
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      var F = ctx.F, db = ctx.db;
      if (groupIdOnly) {
        var gref = F.doc(db, "teacherGroups", groupIdOnly);
        return F.getDoc(gref).then(function (g) {
          if (!g.exists()) return;
          var mem = (g.data().memberUids || []).filter(function (id) { return id !== studentUid; });
          return F.updateDoc(gref, { memberUids: mem, updatedAt: F.serverTimestamp() });
        });
      }
      var batch = F.writeBatch(db);
      return Promise.all([
        F.getDoc(rosterRef(ctx, teacherUid)),
        F.getDocs(F.query(F.collection(db, "teacherGroups"), F.where("ownerUid", "==", teacherUid))),
        F.getDocs(F.query(F.collection(db, "teacherGroups"), F.where("coTeacherUids", "array-contains", teacherUid))).catch(function () { return { forEach: function () {} }; })
      ]).then(function (r) {
        var uids = (r[0] && r[0].exists && r[0].exists() && r[0].data().studentUids) ? r[0].data().studentUids.filter(function (id) { return id !== studentUid; }) : [];
        batch.set(rosterRef(ctx, teacherUid), { ownerUid: teacherUid, studentUids: uids, updatedAt: F.serverTimestamp() });
        batch.delete(F.doc(db, "studentTeachers", studentUid, "links", teacherUid));
        function bump(s) {
          var mem = ((s.data() || {}).memberUids || []).filter(function (id) { return id !== studentUid; });
          batch.update(s.ref, { memberUids: mem, updatedAt: F.serverTimestamp() });
        }
        if (r[1] && r[1].forEach) r[1].forEach(bump);
        if (r[2] && r[2].forEach) r[2].forEach(bump);
        return batch.commit();
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function loadGroups(teacherUid) {
    teacherUid = teacherUid || myUid();
    var m = mock();
    if (m && m.groups) {
      return Promise.resolve(m.groups.filter(function (g) {
        return !teacherUid || g.ownerUid === teacherUid || (g.coTeacherUids || []).indexOf(teacherUid) !== -1 || !g.ownerUid;
      }).slice());
    }
    return fb().then(function (ctx) {
      if (!ctx) return [];
      var F = ctx.F, col = F.collection(ctx.db, "teacherGroups");
      function run(q) { return F.getDocs(q).catch(function () { return { forEach: function () {} }; }); }
      return Promise.all([
        run(F.query(col, F.where("ownerUid", "==", teacherUid))),
        run(F.query(col, F.where("coTeacherUids", "array-contains", teacherUid)))
      ]).then(function (rs) {
        var map = {};
        rs.forEach(function (snap) {
          snap.forEach(function (s) { var d = s.data() || {}; d.id = s.id; map[s.id] = d; });
        });
        var out = Object.keys(map).map(function (k) { return map[k]; });
        out.sort(function (a, b) { return String(a.name || "").localeCompare(String(b.name || ""), "he"); });
        return out;
      });
    });
  }

  function createGroup(name) {
    var m = mock();
    if (m && m.onCreateGroup) { return Promise.resolve(m.onCreateGroup(name)); }
    var teacherUid = myUid();
    name = String(name || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name) return Promise.reject({ heb: "כתבו שם לקבוצה." });
    return fb().then(function (ctx) {
      var F = ctx.F;
      var ref = F.doc(F.collection(ctx.db, "teacherGroups"));
      var code = genJoinCode();
      var payload = {
        ownerUid: teacherUid,
        name: name,
        memberUids: [],
        coTeacherUids: [],
        joinCode: code,
        createdAt: F.serverTimestamp(),
        updatedAt: F.serverTimestamp()
      };
      return F.setDoc(ref, payload).then(function () {
        return writeJoinCodeDoc(ctx, code, { id: ref.id, name: name, ownerUid: teacherUid, coTeacherUids: [] }).catch(function () { return null; });
      }).catch(function (e) {
        if (!isPermDenied(e)) return Promise.reject(e);
        code = "";
        var mid = {
          ownerUid: teacherUid,
          name: name,
          memberUids: [],
          coTeacherUids: [],
          createdAt: F.serverTimestamp(),
          updatedAt: F.serverTimestamp()
        };
        return F.setDoc(ref, mid).catch(function (e2) {
          if (!isPermDenied(e2)) return Promise.reject(e2);
          var fallback = {
            ownerUid: teacherUid,
            name: name,
            memberUids: [],
            createdAt: F.serverTimestamp(),
            updatedAt: F.serverTimestamp()
          };
          return F.setDoc(ref, fallback);
        });
      }).then(function () { return { id: ref.id, name: name, memberUids: [], coTeacherUids: [], ownerUid: teacherUid, joinCode: code }; });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function renameGroup(id, name) {
    var m = mock();
    if (m && m.onRenameGroup) { m.onRenameGroup(id, name); return Promise.resolve(); }
    name = String(name || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name) return Promise.reject({ heb: "כתבו שם לקבוצה." });
    return fb().then(function (ctx) {
      return ctx.F.updateDoc(ctx.F.doc(ctx.db, "teacherGroups", id), { name: name, updatedAt: ctx.F.serverTimestamp() });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function deleteGroup(id) {
    var m = mock();
    if (m && m.onDeleteGroup) { m.onDeleteGroup(id); return Promise.resolve(); }
    return fb().then(function (ctx) {
      return ctx.F.deleteDoc(ctx.F.doc(ctx.db, "teacherGroups", id));
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function searchDirectory(q) {
    q = String(q || "").replace(/\s+/g, " ").trim();
    var m = mock();
    if (m && m.search) return Promise.resolve(m.search(q));
    var low = q.toLowerCase();
    if (isStaff()) {
      return listDirectory().then(function (list) {
        if (!q) return list;
        return list.filter(function (s) {
          return String(s.displayName || "").toLowerCase().indexOf(low) !== -1
            || String(s.username || "").toLowerCase().indexOf(low) !== -1;
        });
      });
    }
    if (q.length < 2) return Promise.resolve([]);
    var end = low + "\uf8ff";
    return fb().then(function (ctx) {
      if (!ctx) return [];
      var F = ctx.F, col = F.collection(ctx.db, "userDirectory");
      function run(field) {
        return F.getDocs(F.query(col, F.where(field, ">=", low), F.where(field, "<=", end), F.limit(8))).catch(function () { return { forEach: function () {} }; });
      }
      return Promise.all([run("nameKey"), run("userKey")]).then(function (rs) {
        var map = {};
        rs.forEach(function (snap) {
          snap.forEach(function (s) {
            map[s.id] = dirEntry(s.id, s.data());
          });
        });
        var out = Object.keys(map).map(function (k) { return map[k]; });
        /* never return emails or other fields — already stripped */
        return out.slice(0, 8);
      });
    });
  }

  function looksLikeUid(s) {
    return /^[A-Za-z0-9]{20,36}$/.test(String(s || ""));
  }
  function emailUsername(email) {
    email = String(email || "").trim();
    var at = email.indexOf("@");
    if (at < 1) return "";
    var host = email.slice(at + 1).toLowerCase();
    var local = email.slice(0, at);
    if (host === "englishia.app" && local && !looksLikeUid(local)) return local;
    return "";
  }
  function shortUid(uid) {
    uid = String(uid || "");
    if (!uid) return "";
    return uid.length > 8 ? uid.slice(0, 6) + "…" : uid;
  }
  function firstRealName() {
    for (var i = 0; i < arguments.length; i++) {
      var n = String(arguments[i] || "").trim();
      if (n && !looksLikeUid(n)) return n;
    }
    return "";
  }
  function studentDisplayName(s) {
    s = s || {};
    return firstRealName(s.displayName, s.username, emailUsername(s.email), s.name);
  }
  /* Never use a raw Firebase UID as a visible title. */
  function studentTitle(s, fallback) {
    return studentDisplayName(s) || fallback || "תלמיד ללא שם";
  }
  function studentSub(s) {
    s = s || {};
    var user = firstRealName(s.username, emailUsername(s.email));
    if (user) return user;
    if (studentDisplayName(s)) return "";
    return shortUid(s.uid);
  }
  function dirEntry(uid, d) {
    d = d || {};
    return {
      uid: uid,
      displayName: firstRealName(d.displayName, d.name).slice(0, 20),
      username: firstRealName(d.username, emailUsername(d.email)).slice(0, 15),
      email: String(d.email || "")
    };
  }
  function sortDir(out) {
    out.sort(function (a, b) {
      return String(a.displayName || a.username || "").localeCompare(String(b.displayName || b.username || ""), "he");
    });
    return out;
  }
  function listDirectory() {
    var m = mock();
    if (m && m.users && isStaff()) {
      return Promise.resolve(sortDir((m.users || []).map(function (s) { return dirEntry(s.uid, s); })));
    }
    if (m && m.directory) {
      return Promise.resolve(sortDir((m.directory || []).map(function (s) { return dirEntry(s.uid, s); })));
    }
    if (m && m.search) return Promise.resolve(sortDir((m.search("") || []).map(function (s) { return dirEntry(s.uid, s); })));
    return fb().then(function (ctx) {
      if (!ctx) return [];
      var F = ctx.F;
      function fromDirectory() {
        return F.getDocs(F.collection(ctx.db, "userDirectory")).then(function (snap) {
          var out = [];
          snap.forEach(function (s) { out.push(dirEntry(s.id, s.data())); });
          return sortDir(out);
        });
      }
      /* Owner/admin can list users (displayName + username only). userDirectory is
         sparse because it is only written when that user opens a demo page. */
      if (isStaff()) {
        return F.getDocs(F.collection(ctx.db, "users")).then(function (snap) {
          var out = [];
          snap.forEach(function (s) { out.push(dirEntry(s.id, s.data())); });
          return fromDirectory().then(function (fromDir) {
            var by = {};
            (fromDir || []).forEach(function (s) { if (s && s.uid) by[s.uid] = s; });
            out.forEach(function (s) { if (s && s.uid) by[s.uid] = Object.assign({}, by[s.uid] || {}, s); });
            return sortDir(Object.keys(by).map(function (k) { return by[k]; }));
          }).catch(function () { return sortDir(out); });
        }).catch(function () { return fromDirectory(); });
      }
      return fromDirectory();
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function listApprovedTeacherUids() {
    var m = mock();
    if (m && m.teacherUids) return Promise.resolve(m.teacherUids.slice());
    if (m && m.approvedTeachers) return Promise.resolve(m.approvedTeachers.map(function (x) { return x.uid; }));
    return fb().then(function (ctx) {
      if (!ctx) return [];
      return ctx.F.getDocs(ctx.F.collection(ctx.db, "teachers")).then(function (snap) {
        var out = [];
        snap.forEach(function (s) { out.push(s.id); });
        return out;
      });
    }).catch(function () { return []; });
  }

  function listManagerUids() {
    var m = mock();
    if (m && m.managerUids) return Promise.resolve(m.managerUids.slice());
    var me = myUid();
    var mine = [];
    if (isStaff() && me) mine.push(me);
    return fb().then(function (ctx) {
      if (!ctx) return mine;
      return ctx.F.getDocs(ctx.F.collection(ctx.db, "managers")).then(function (snap) {
        var out = mine.slice();
        snap.forEach(function (s) { if (out.indexOf(s.id) === -1) out.push(s.id); });
        return out;
      });
    }).catch(function () { return mine; });
  }

  function loadTeachersOf(studentUid) {
    var m = mock();
    if (m && m.teachersOf) return Promise.resolve(m.teachersOf(studentUid) || []);
    return fb().then(function (ctx) {
      if (!ctx) return [];
      return ctx.F.getDocs(ctx.F.collection(ctx.db, "studentTeachers", studentUid, "links")).then(function (snap) {
        var out = [];
        snap.forEach(function (s) { var d = s.data() || {}; out.push({ uid: s.id, name: d.name || "" }); });
        return out;
      }).catch(function () { return []; });
    });
  }


  function listApprovedTeachers() {
    var me = myUid();
    var m = mock();
    if (m && m.approvedTeachers) {
      return Promise.resolve(m.approvedTeachers.filter(function (x) { return x.uid !== me; }).map(function (x) {
        return { uid: x.uid, displayName: x.displayName || x.name || "", username: x.username || "" };
      }));
    }
    return fb().then(function (ctx) {
      if (!ctx) return [];
      var F = ctx.F;
      return F.getDocs(F.collection(ctx.db, "teachers")).then(function (snap) {
        var docs = [];
        snap.forEach(function (s) {
          if (s.id === me) return;
          docs.push({ uid: s.id, name: ((s.data() || {}).name) || "" });
        });
        return Promise.all(docs.map(function (te) {
          return F.getDoc(F.doc(ctx.db, "userDirectory", te.uid)).catch(function () { return null; }).then(function (d) {
            var dir = d && d.exists && d.exists() ? (d.data() || {}) : {};
            return { uid: te.uid, displayName: dir.displayName || te.name || "", username: dir.username || "" };
          });
        }));
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function listAllApprovedTeachers() {
    var m = mock();
    if (m && m.approvedTeachers) {
      return resolveTeacherNames((m.approvedTeachers || []).map(function (x) {
        return { uid: x.uid, displayName: x.displayName || x.name || "", username: x.username || "", grantedAt: x.grantedAt || x.approvedAt || 0 };
      }));
    }
    return fb().then(function (ctx) {
      if (!ctx) return [];
      var F = ctx.F, db = ctx.db;
      return F.getDocs(F.collection(db, "teachers")).then(function (snap) {
        var docs = [];
        snap.forEach(function (s) {
          var d = s.data() || {};
          docs.push({ uid: s.id, name: d.name || d.teacherName || "", teacherName: d.teacherName || d.name || "", grantedAt: d.grantedAt || d.approvedAt || 0 });
        });
        return resolveTeacherNames(docs);
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function addCoTeacher(groupId, teacherUid) {
    var m = mock();
    if (m && m.onAddCoTeacher) { m.onAddCoTeacher(groupId, teacherUid); return Promise.resolve(); }
    if (!teacherUid || teacherUid === myUid()) return Promise.reject({ heb: "אי אפשר להוסיף את עצמכם כמורה שותף." });
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      var F = ctx.F;
      var gref = F.doc(ctx.db, "teacherGroups", groupId);
      return Promise.all([
        F.getDoc(gref),
        F.getDoc(F.doc(ctx.db, "teachers", teacherUid))
      ]).then(function (r) {
        var g = r[0], te = r[1];
        if (!g.exists()) throw { heb: "הקבוצה לא נמצאה." };
        if (!(te && te.exists && te.exists())) throw { heb: "אפשר לבחור רק מורה מאושר." };
        var gd = g.data() || {};
        if (!isGroupOwner(gd)) throw { heb: "רק בעל הקבוצה יכול להוסיף מורה שותף." };
        if (gd.ownerUid === teacherUid) throw { heb: "בעל הקבוצה כבר מורה בקבוצה הזו." };
        var list = (gd.coTeacherUids || []).slice();
        if (list.indexOf(teacherUid) !== -1) throw { heb: "המורה הזה כבר שותף בקבוצה." };
        if (list.length >= 50) throw { heb: "הגענו למספר המרבי של מורים שותפים." };
        list.push(teacherUid);
        return F.updateDoc(gref, { coTeacherUids: list, updatedAt: F.serverTimestamp() });
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function removeCoTeacher(groupId, teacherUid) {
    var m = mock();
    if (m && m.onRemoveCoTeacher) { m.onRemoveCoTeacher(groupId, teacherUid); return Promise.resolve(); }
    return fb().then(function (ctx) {
      if (!ctx) return Promise.reject({ heb: "אין חיבור לשרת." });
      var F = ctx.F;
      var gref = F.doc(ctx.db, "teacherGroups", groupId);
      return F.getDoc(gref).then(function (g) {
        if (!g.exists()) throw { heb: "הקבוצה לא נמצאה." };
        var gd = g.data() || {};
        if (!isGroupOwner(gd)) throw { heb: "רק בעל הקבוצה יכול להסיר מורה שותף." };
        var list = (gd.coTeacherUids || []).filter(function (id) { return id !== teacherUid; });
        return F.updateDoc(gref, { coTeacherUids: list, updatedAt: F.serverTimestamp() });
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function loadTeacherStatus(uid) {
    var m = mock();
    if (m && m.statusOf && m.statusOf[uid]) return Promise.resolve(m.statusOf[uid]);
    if (m && m.approvedUids && m.approvedUids.indexOf(uid) !== -1) {
      return Promise.resolve({ approved: true, pending: false, rejected: false });
    }
    return fb().then(function (ctx) {
      if (!ctx) return { approved: false, pending: false, rejected: false };
      return Promise.all([
        ctx.F.getDoc(ctx.F.doc(ctx.db, "teachers", uid)).catch(function () { return null; }),
        ctx.F.getDoc(ctx.F.doc(ctx.db, "teacherRequests", uid)).catch(function () { return null; })
      ]).then(function (r) {
        var tdoc = r[0] && r[0].exists && r[0].exists();
        var req = r[1] && r[1].exists && r[1].exists() ? (r[1].data() || {}) : {};
        return {
          approved: !!tdoc,
          pending: !tdoc && req.status === "pending",
          rejected: !tdoc && req.status === "rejected",
          name: (tdoc && r[0].data() && r[0].data().name) || req.name || ""
        };
      });
    });
  }

  function adminUserName(box) {
    if (!box) return "";
    var inp = box.querySelector("#u-name");
    if (inp && String(inp.value || "").trim()) return String(inp.value).trim().slice(0, 20);
    var h2 = box.querySelector("h2");
    if (!h2) return "";
    var s = "";
    var nodes = h2.childNodes;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].nodeType === 3) s += nodes[i].textContent || "";
    }
    return s.replace(/בודק/g, "").replace(/[^\u0590-\u05FFa-zA-Z0-9 .'-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 20);
  }

  function teacherBookSvg(size) {
    size = size || 24;
    return '<svg class="eng-rkico eng-tr-book" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 5c3-1.4 6-1.4 9 .6v14c-3-2-6-2-9-.6z" fill="#74c0fc" stroke="#1c5d99" stroke-width="1.3" stroke-linejoin="round"/><path d="M21 5c-3-1.4-6-1.4-9 .6v14c3-2 6-2 9-.6z" fill="#a5d8ff" stroke="#1c5d99" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  }
  function labelLooksLikeTeacher(text) {
    var t = String(text || "").replace(/\s+/g, " ").trim();
    if (t === TITLE) return true;
    if (t.indexOf(TITLE + " ") === 0 || t.indexOf(TITLE + "(") === 0 || t.indexOf(TITLE + "·") === 0) return true;
    return false;
  }
  function hookRankDisplays() {
    var A = authApi();
    if (!A || !A.ranks || A.ranks._engTrBookHooked) return;
    var R = A.ranks;
    var origChip = R.chip;
    if (typeof origChip === "function") {
      R.chip = function (r, size) {
        if (r && (r.customName || "").trim() === TITLE) {
          r = Object.assign({}, r, { icon: "svg:book" });
        }
        return origChip.call(this, r, size);
      };
    }
    A.ranks._engTrBookHooked = true;
  }
  function paintBookIcons(root) {
    root = root || document;
    if (!root.querySelectorAll) return;
    function swap(el) {
      if (el.getAttribute && el.getAttribute("data-eng-tr-book") === "1") return;
      var svg = el.querySelector && el.querySelector("svg");
      if (!svg) return;
      var cls = (svg.getAttribute && svg.getAttribute("class")) || "";
      if ((svg.classList && svg.classList.contains("eng-tr-book")) || cls.indexOf("eng-tr-book") !== -1) {
        if (el.setAttribute) el.setAttribute("data-eng-tr-book", "1");
        return;
      }
      if (el.setAttribute) el.setAttribute("data-eng-tr-book", "1");
      var w = parseInt(svg.getAttribute("width"), 10) || 24;
      var tmp = document.createElement("span");
      tmp.innerHTML = teacherBookSvg(w);
      if (tmp.firstChild) svg.parentNode.replaceChild(tmp.firstChild, svg);
    }
    var i, el, lab, list;
    list = root.querySelectorAll(".eng-rank");
    for (i = 0; i < list.length; i++) {
      el = list[i];
      lab = el.querySelector("span");
      if (lab && labelLooksLikeTeacher(lab.textContent)) swap(el);
    }
    list = root.querySelectorAll(".rk");
    for (i = 0; i < list.length; i++) {
      el = list[i];
      if (labelLooksLikeTeacher(el.textContent)) swap(el);
    }
    list = root.querySelectorAll(".eng-rankbar");
    for (i = 0; i < list.length; i++) {
      el = list[i];
      lab = el.querySelector(".big");
      if (lab && labelLooksLikeTeacher(lab.textContent)) swap(el);
    }
  }

  function paintAdminUser(box, uid) {
    if (!box || !uid) return;
    Promise.all([loadTeachersOf(uid), loadTeacherStatus(uid)]).then(function (r) {
      var list = r[0] || [];
      var st = r[1] || {};
      var names = list.length ? list.map(function (x) { return escapeHtml(x.name || x.uid); }).join(", ") : "אין מורים משויכים";
      var statusLab = st.approved ? "מורה מאושר" : (st.pending ? "ממתין לאישור" : "לא מורה");
      var statusCls = st.approved ? "approved" : (st.pending ? "pending" : "none");
      var statusIc = st.approved ? "ok" : (st.pending ? "wait" : "users");
      var html = "<h3>המורים של התלמיד/ה</h3><p class=\"hint\">" + names + "</p>";
      html += "<h3>הרשאת מורה</h3>";
      html += '<p class="eng-tr-admin-status ' + statusCls + '">' + svg(statusIc) + "<span>" + statusLab + "</span></p>";
      if (isOwnerUser()) {
        if (!st.approved) {
          html += '<div class="row"><button type="button" class="btn main eng-tr-make">' + svg("users") + " הפוך למורה</button></div>";
        } else {
          html += '<div class="row"><button type="button" class="btn red eng-tr-revoke">' + svg("no") + " בטל מורה</button></div>";
        }
      }
      var sec = box.querySelector(".eng-tr-admin-teachers");
      if (!sec) {
        sec = document.createElement("div");
        sec.className = "sec eng-tr-admin-teachers";
        var back = box.querySelector("#u-back");
        var row = back && back.closest ? back.closest(".row") : null;
        if (row && box.contains(row)) row.insertAdjacentElement("afterend", sec);
        else if (back && box.contains(back)) back.insertAdjacentElement("afterend", sec);
        else box.insertBefore(sec, box.firstChild);
      }
      if (sec._engTrHtml === html) return;
      sec._engTrHtml = html;
      sec.innerHTML = html;
      var errEl = function (msg) {
        var p = sec.querySelector(".eng-tr-admin-err");
        if (!p) { p = document.createElement("p"); p.className = "eng-tr-admin-err"; p.setAttribute("role", "status"); sec.appendChild(p); }
        p.textContent = msg || "";
      };
      var make = sec.querySelector(".eng-tr-make");
      var rev = sec.querySelector(".eng-tr-revoke");
      var name = adminUserName(box);
      if (make) make.onclick = function () {
        make.disabled = true;
        errEl("");
        grantTeacher(uid, name).then(function () {
          sec._engTrHtml = "";
          paintAdminUser(box, uid);
          paintBookIcons(box);
        }).catch(function (e) { make.disabled = false; errEl(errHeb(e)); });
      };
      if (rev) rev.onclick = function () {
        if (!confirm("לבטל את הרשאת המורה של " + (name || "המשתמש") + "? התג «מורה» יוסר.")) return;
        rev.disabled = true;
        errEl("");
        revokeTeacher(uid, name).then(function () {
          sec._engTrHtml = "";
          paintAdminUser(box, uid);
        }).catch(function (e) { rev.disabled = false; errEl(errHeb(e)); });
      };
    }).catch(function () {});
  }

  function adminBoxUid(box) {
    var uidInp = box.querySelector("[data-uid], #u-uid, #eng-a-uid");
    var uid = (uidInp && (uidInp.getAttribute("data-uid") || uidInp.value || uidInp.textContent)) || box.getAttribute("data-uid") || "";
    if (!uid) {
      var m = (box.innerHTML || "").match(/data-user="([^"]+)"/);
      if (m) uid = m[1];
    }
    return uid;
  }
  function injectAdminTeachers() {
    var box = document.getElementById("tab-user");
    if (!box) return;
    if (!box.hasAttribute("data-eng-tr-bound")) {
      var obs = new MutationObserver(function (muts) {
        var outside = false;
        for (var mi = 0; mi < muts.length; mi++) {
          var tgt = muts[mi].target;
          if (!(tgt && tgt.closest && tgt.closest(".eng-tr-admin-teachers"))) { outside = true; break; }
        }
        if (!outside) return;
        var uid = adminBoxUid(box);
        if (uid) paintAdminUser(box, uid);
      });
      obs.observe(box, { childList: true, subtree: true });
      box.setAttribute("data-eng-tr-bound", "1");
    }
    var uid = adminBoxUid(box);
    if (uid) paintAdminUser(box, uid);
  }

  /* ---------- 1.4.4: hamburger, notifications, join codes, reports ---------- */
  var SHELL_ID = "eng-tr-shell";
  var LS_SOUND = "englishia-sound";
  var LS_TEXT = "englishia-text-size";
  var JOIN_ALPH = "ABCDEFGHJKLMNPQRTUVWXYZ23456789";
  var notifState = { items: [], unread: 0, bugCount: 0, unsub: null, listening: false };
  var shellReady = false;

  function injectCss144() {
    var s = document.getElementById("eng-teacher-role-css-152") || document.getElementById("eng-teacher-role-css-151") || document.getElementById("eng-teacher-role-css-145") || document.getElementById("eng-teacher-role-css-144");
    if (!s) {
      s = document.createElement("style");
      (document.head || document.documentElement).appendChild(s);
    }
    s.id = "eng-teacher-role-css-152";
    /* Self-contained drawer CSS (prefix #eng-tr-shell) so page styles cannot restyle the menu. */
    var FNT = "'Segoe UI','Noto Sans Hebrew',Arial,sans-serif";
    s.textContent =
      "#eng-tr-shell{all:initial;position:static;direction:rtl !important;"
      + "font-family:" + FNT + " !important;font-size:22px !important;line-height:1.35 !important;color:#1d1a16 !important;text-align:right !important}"
      + "#eng-tr-shell *,#eng-tr-shell *::before,#eng-tr-shell *::after{box-sizing:border-box !important;}"
      + "#eng-tr-shell button,#eng-tr-shell a,#eng-tr-shell input,#eng-tr-shell h2,#eng-tr-shell p,#eng-tr-shell span,#eng-tr-shell nav,#eng-tr-shell div{"
      + "font-family:" + FNT + " !important;letter-spacing:normal !important;text-transform:none !important;}"
      + "#eng-tr-shell #eng-tr-header{all:unset;position:fixed !important;top:max(10px,env(safe-area-inset-top,0px)) !important;right:max(10px,env(safe-area-inset-right,0px)) !important;left:auto !important;bottom:auto !important;"
      + "z-index:2147483500 !important;display:flex !important;flex-direction:row !important;align-items:center !important;gap:8px !important;"
      + "direction:rtl !important;max-width:calc(100vw - 16px) !important;pointer-events:none !important;margin:0 !important;padding:0 !important;border:0 !important;background:transparent !important}"
      + "#eng-tr-shell #eng-tr-header > *{pointer-events:auto !important}"
      + "#eng-tr-shell #eng-tr-user{all:unset;position:relative !important;box-sizing:border-box !important;height:48px !important;min-height:48px !important;max-height:48px !important;"
      + "max-width:min(240px,calc(100vw - 80px)) !important;padding:0 14px 0 12px !important;margin:0 !important;border:0 !important;border-radius:14px !important;cursor:pointer !important;"
      + "background:rgba(28,22,18,.94) !important;color:#fff !important;-webkit-text-fill-color:#fff !important;"
      + "box-shadow:0 2px 10px rgba(0,0,0,.35) !important;display:inline-flex !important;align-items:center !important;justify-content:flex-start !important;gap:8px !important;"
      + "font:700 18px/1.2 " + FNT + " !important;letter-spacing:normal !important;text-transform:none !important;direction:rtl !important;text-align:right !important;"
      + "overflow:hidden !important;white-space:nowrap !important;-webkit-tap-highlight-color:transparent !important;touch-action:manipulation !important;user-select:none !important;"
      + "-webkit-appearance:none !important;appearance:none !important}"
      + "#eng-tr-shell #eng-tr-user:hover,#eng-tr-shell #eng-tr-user:focus-visible{background:#1c1612 !important;outline:2px solid #ffd43b !important;outline-offset:2px !important}"
      + "#eng-tr-shell #eng-tr-user .eng-tr-user-ico{flex:none !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;width:24px !important;height:24px !important}"
      + "#eng-tr-shell #eng-tr-user .eng-tr-user-ico svg,#eng-tr-shell #eng-tr-user .eng-tr-user-ico img{width:22px !important;height:22px !important;display:block !important;pointer-events:none !important}"
      + "#eng-tr-shell #eng-tr-user .eng-tr-user-name{overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important;min-width:0 !important;flex:1 1 auto !important;color:#fff !important;-webkit-text-fill-color:#fff !important;font:inherit !important}"
      + "@media (max-width:430px){#eng-tr-shell #eng-tr-user{font:700 16px/1.2 " + FNT + " !important;padding:0 10px 0 8px !important;max-width:min(168px,calc(100vw - 80px)) !important}}"
      + "#eng-tr-shell #eng-tr-ham{all:unset;position:relative !important;top:auto !important;right:auto !important;left:auto !important;bottom:auto !important;"
      + "z-index:2 !important;width:48px !important;height:48px !important;min-width:48px !important;min-height:48px !important;"
      + "padding:0 !important;margin:0 !important;border:0 !important;border-radius:14px !important;cursor:pointer !important;"
      + "background:rgba(28,22,18,.94) !important;color:#fff !important;-webkit-text-fill-color:#fff !important;"
      + "box-shadow:0 2px 10px rgba(0,0,0,.35) !important;display:flex !important;align-items:center !important;justify-content:center !important;"
      + "overflow:visible !important;-webkit-tap-highlight-color:transparent !important;touch-action:manipulation !important;user-select:none !important;"
      + "-webkit-appearance:none !important;appearance:none !important}"
      + "#eng-tr-shell #eng-tr-ham:hover,#eng-tr-shell #eng-tr-ham:focus-visible{background:#1c1612 !important;outline:2px solid #ffd43b !important;outline-offset:2px !important}"
      + "#eng-tr-shell #eng-tr-ham svg{width:28px !important;height:28px !important;display:block !important;pointer-events:none !important;flex:none !important;fill:none !important;stroke:currentColor !important}"
      + "#eng-tr-shell #eng-tr-ham .eng-br-count-badge,#eng-tr-shell #eng-tr-menu .eng-br-count-badge{"
      + "position:absolute !important;top:-6px !important;left:-6px !important;right:auto !important;z-index:2 !important;"
      + "min-width:22px !important;height:22px !important;padding:0 6px !important;border-radius:11px !important;"
      + "background:#ff3b30 !important;color:#fff !important;-webkit-text-fill-color:#fff !important;"
      + "font:700 12px/18px " + FNT + " !important;text-align:center !important;border:2px solid #1c1612 !important;"
      + "box-sizing:border-box !important;pointer-events:none !important;display:none !important}"
      + "#eng-tr-shell #eng-tr-ham .eng-br-count-badge.on,#eng-tr-shell #eng-tr-menu .eng-br-count-badge.on{display:inline-block !important}"
      + "#eng-tr-shell #eng-tr-menu .eng-tr-item-badge-wrap{position:relative !important;display:inline-flex !important;align-items:center !important;gap:10px !important;color:inherit !important;font:inherit !important}"
      + "#eng-tr-shell #eng-tr-menu .eng-br-count-badge{top:-8px !important;left:auto !important;right:-18px !important}"
      + "#eng-tr-shell #eng-tr-layer{position:fixed !important;inset:0 !important;z-index:2147483600 !important;display:none !important;margin:0 !important;padding:0 !important}"
      + "#eng-tr-shell #eng-tr-layer.open{display:block !important}"
      + "#eng-tr-shell #eng-tr-backdrop{position:absolute !important;inset:0 !important;background:rgba(8,8,10,.55) !important;margin:0 !important;border:0 !important}"
      + "#eng-tr-shell #eng-tr-menu{all:unset;position:absolute !important;top:0 !important;right:0 !important;bottom:0 !important;left:auto !important;"
      + "width:min(360px,calc(100vw - 56px)) !important;max-width:360px !important;background:#fffaf0 !important;color:#1d1a16 !important;-webkit-text-fill-color:#1d1a16 !important;"
      + "direction:rtl !important;font:700 22px/1.35 " + FNT + " !important;text-align:right !important;"
      + "padding:max(16px,env(safe-area-inset-top,0px)) 16px max(16px,env(safe-area-inset-bottom,0px)) !important;"
      + "box-shadow:-8px 0 24px rgba(0,0,0,.2) !important;overflow:auto !important;display:flex !important;flex-direction:column !important;gap:8px !important;"
      + "box-sizing:border-box !important}"
      + "#eng-tr-shell #eng-tr-menu .eng-tr-menu-head{all:unset;display:flex !important;align-items:center !important;justify-content:space-between !important;gap:10px !important;margin:0 0 12px !important;direction:rtl !important}"+ "#eng-tr-shell #eng-tr-menu h2{all:unset;display:block !important;margin:8px 0 12px !important;font:800 26px/1.3 " + FNT + " !important;color:#1d1a16 !important;text-align:right !important;flex:1 1 auto !important}"+ "#eng-tr-shell #eng-tr-menu .eng-tr-menu-head h2{margin:0 !important}"+ "#eng-tr-shell .eng-tr-x{all:unset;display:inline-flex !important;align-items:center !important;justify-content:center !important;width:44px !important;height:44px !important;min-width:44px !important;border-radius:12px !important;cursor:pointer !important;color:#1d1a16 !important;background:#fff !important;box-shadow:inset 0 0 0 2px #e6d8be !important;flex:none !important}"+ "#eng-tr-shell .eng-tr-x svg{width:22px !important;height:22px !important;display:block !important;pointer-events:none !important}"+ "#eng-tr-shell .eng-tr-card{position:relative !important}"+ "#eng-tr-shell .eng-tr-card > .eng-tr-x{position:absolute !important;top:10px !important;left:10px !important;right:auto !important}"
      + "#eng-tr-shell #eng-tr-menu button.eng-tr-item,#eng-tr-shell #eng-tr-menu a.eng-tr-item{"
      + "all:unset;display:flex !important;align-items:center !important;justify-content:flex-start !important;gap:12px !important;"
      + "min-height:56px !important;padding:12px 16px !important;margin:0 !important;border:0 !important;border-radius:14px !important;"
      + "background:#fff !important;color:#1d1a16 !important;-webkit-text-fill-color:#1d1a16 !important;"
      + "font:800 22px/1.35 " + FNT + " !important;text-decoration:none !important;cursor:pointer !important;text-align:right !important;"
      + "width:100% !important;box-sizing:border-box !important;direction:rtl !important;"
      + "box-shadow:inset 0 0 0 2px #e6d8be !important;-webkit-appearance:none !important;appearance:none !important}"
      + "#eng-tr-shell #eng-tr-menu button.eng-tr-item:hover,#eng-tr-shell #eng-tr-menu a.eng-tr-item:hover{background:#fff3d6 !important}"
      + "#eng-tr-shell #eng-tr-menu .eng-tr-item[hidden]{display:none !important}"
      + "#eng-tr-shell #eng-tr-menu .eng-tr-item svg{width:26px !important;height:26px !important;flex:none !important;display:block !important;pointer-events:none !important}"
      + "#eng-tr-shell #eng-tr-menu .eng-tr-item.eng-tr-logout{background:#8a1c12 !important;color:#fff !important;-webkit-text-fill-color:#fff !important;box-shadow:none !important}"
      + "#eng-tr-shell #eng-tr-menu .eng-tr-item.eng-tr-logout:hover{background:#6e1510 !important}"
      + "html.eng-tr-menu-ready .eng-menu{display:none !important;visibility:hidden !important}"
      + "html.eng-tr-auth-open #eng-tr-shell #eng-tr-header,html.eng-tr-auth-open #eng-br-btn{display:none !important;visibility:hidden !important;pointer-events:none !important}"
      + "#eng-br-dlg{z-index:2147483645 !important}"
      + "#eng-br-toast{z-index:2147483646 !important}"
      + "html.eng-tr-menu-ready .topbar .bar-inner,html.eng-tr-menu-ready body > header{padding-right:max(12px,calc(var(--eng-tr-head-w, 220px) + 12px)) !important}"
      + ".eng-box.eng-tr-profile-info .eng-row,[data-eng-profile-actions],"
      + ".eng-box.eng-tr-profile-info [data-eng='lb'],"
      + ".eng-box.eng-tr-profile-info [data-eng='name'],"
      + ".eng-box.eng-tr-profile-info [data-eng='pass'],"
      + ".eng-box.eng-tr-profile-info [data-eng='adm'],"
      + ".eng-box.eng-tr-profile-info [data-eng='out'],"
      + ".eng-box.eng-tr-profile-info [data-eng='admin'],"
      + ".eng-box.eng-tr-profile-info #eng-tr-profile-join,"
      + ".eng-box.eng-tr-profile-info .eng-tr-link,"
      + ".eng-box.eng-tr-profile-info a.eng-tr-link,"
      + ".eng-box.eng-tr-profile-info .eng-tr-request{display:none !important}"
      + "#eng-tr-shell .eng-tr-modal{position:absolute !important;inset:0 !important;display:none !important;align-items:center !important;justify-content:center !important;"
      + "padding:max(12px,env(safe-area-inset-top,0px)) 12px max(12px,env(safe-area-inset-bottom,0px)) !important;direction:rtl !important;z-index:2 !important}"
      + "#eng-tr-shell .eng-tr-modal.open{display:flex !important}"
      + "#eng-tr-shell .eng-tr-card{background:#fffaf0 !important;color:#1d1a16 !important;width:min(560px,100%) !important;max-height:100% !important;overflow:auto !important;"
      + "border-radius:20px !important;padding:18px 16px 20px !important;box-shadow:0 12px 40px rgba(0,0,0,.25) !important;"
      + "font:20px/1.45 " + FNT + " !important;box-sizing:border-box !important}"
      + "#eng-tr-shell .eng-tr-card h2{display:block !important;margin:0 0 12px !important;font:800 26px/1.3 " + FNT + " !important;color:#1d1a16 !important}"
      + "#eng-tr-shell .eng-tr-card p{display:block !important;margin:0 0 10px !important;font:500 18px/1.45 " + FNT + " !important;color:#5b5348 !important}"
      + "#eng-tr-shell .eng-tr-card .eng-tr-close{all:unset;display:inline-flex !important;align-items:center !important;justify-content:center !important;min-height:48px !important;padding:10px 16px !important;border:0 !important;border-radius:14px !important;background:#1d1a16 !important;color:#fff !important;-webkit-text-fill-color:#fff !important;font:800 18px " + FNT + " !important;cursor:pointer !important}"
      + "#eng-tr-shell .eng-tr-card input[type=text],#eng-tr-shell .eng-tr-card input[type=tel]{all:unset;display:block !important;width:100% !important;box-sizing:border-box !important;min-height:52px !important;padding:10px 14px !important;border:3px solid #d9c9a8 !important;border-radius:14px !important;font:800 22px " + FNT + " !important;text-align:center !important;letter-spacing:.12em !important;background:#fff !important;color:#1d1a16 !important}"
      + "#eng-tr-shell .eng-tr-card .eng-tr-go{all:unset;display:block !important;min-height:52px !important;width:100% !important;margin:10px 0 !important;border:0 !important;border-radius:14px !important;background:#ef8f1e !important;color:#fff !important;-webkit-text-fill-color:#fff !important;font:800 22px " + FNT + " !important;cursor:pointer !important;text-align:center !important;box-shadow:0 3px 0 #a85d0b !important}"
      + "#eng-tr-shell .eng-tr-card .eng-tr-go:disabled{opacity:.6 !important;cursor:not-allowed !important;box-shadow:none !important}"
      + "#eng-tr-shell .eng-tr-nitem{border:2px solid #e6d8be !important;border-radius:16px !important;padding:12px 14px !important;margin:10px 0 !important;background:#fff !important}"
      + "#eng-tr-shell .eng-tr-nitem .who{font:800 22px " + FNT + " !important;color:#1d1a16 !important}"
      + "#eng-tr-shell .eng-tr-nitem .meta{color:#5b5348 !important;font:16px " + FNT + " !important;margin-top:4px !important}"
      + "#eng-tr-shell .eng-tr-actions{display:flex !important;gap:8px !important;flex-wrap:wrap !important;margin-top:10px !important}"
      + "#eng-tr-shell .eng-tr-actions button{all:unset;flex:1 !important;min-height:48px !important;border:0 !important;border-radius:14px !important;font:800 18px " + FNT + " !important;cursor:pointer !important;text-align:center !important;color:#fff !important;-webkit-text-fill-color:#fff !important}"
      + "#eng-tr-shell .eng-tr-ok{background:#165d12 !important}"
      + "#eng-tr-shell .eng-tr-no{background:#8a1c12 !important}"
      + "#eng-tr-shell .eng-tr-set .row{display:flex !important;align-items:center !important;justify-content:space-between !important;gap:12px !important;margin:14px 0 !important;min-height:52px !important}"
      + "#eng-tr-shell .eng-tr-set button.opt{all:unset;min-height:48px !important;padding:8px 14px !important;border:2px solid #d9c9a8 !important;border-radius:12px !important;background:#fff !important;color:#1d1a16 !important;font:800 18px " + FNT + " !important;cursor:pointer !important}"
      + "#eng-tr-shell .eng-tr-set button.opt.on{background:#1d1a16 !important;color:#fff !important;-webkit-text-fill-color:#fff !important;border-color:#1d1a16 !important}"
      + ".topbar .bar-inner,body>header{padding-right:max(80px,env(safe-area-inset-right,0px))}"
      + "html.eng-text-large{font-size:120%}"
      + "html.eng-text-xl{font-size:140%}"
      + "#eng-tr-shell .eng-tr-err{color:#8a1c12 !important;font-weight:700 !important;margin:8px 0 !important}"
      + "#eng-tr-shell .eng-tr-okmsg{color:#165d12 !important;font-weight:700 !important;margin:8px 0 !important}";
  }

  function formatNotifBadge(n) {
    n = Math.max(0, Math.floor(+n || 0));
    if (n <= 0) return "";
    if (n > 99) return "99+";
    return String(n);
  }

  function paintOneBadge(id, n) {
    var node = document.getElementById(id);
    if (!node) return;
    var text = formatNotifBadge(n);
    if (!text) {
      if (node.classList.contains("on") || node.textContent) {
        node.hidden = true;
        node.classList.remove("on");
        node.textContent = "";
      }
    } else if (node.textContent !== text || !node.classList.contains("on")) {
      node.hidden = false;
      node.classList.add("on");
      node.textContent = text;
    }
  }
  function setUnreadBadges(n) {
    var inbox = Math.max(0, Math.floor(n == null ? countUnread(notifState.items) : (+n || 0)));
    notifState.unread = inbox;
    paintOneBadge("eng-tr-notif-badge", inbox);
    /* Distinct sources: inbox (no bugs) + open bug reports on «דיווחי תקלות». */
    paintOneBadge("eng-tr-ham-badge", inbox + openBugsBadgeCount());
  }

  function myProfile() {
    var A = authApi();
    var u = null;
    try { u = A && (typeof A.user === "function" ? A.user() : A.user); } catch (e) { u = null; }
    if (!u) return { uid: myUid(), displayName: "", username: "" };
    return {
      uid: u.uid || myUid(),
      displayName: String(u.displayName || u.name || "").slice(0, 20),
      username: String(u.username || "").slice(0, 15)
    };
  }

  function signedInUser() {
    var uid = myUid();
    return !!(uid && uid !== "anon");
  }

  function isOwnerUser() {
    var A = authApi();
    try { return !!(A && (typeof A.isOwner === "function" ? A.isOwner() : A.isOwner)); } catch (e) { return false; }
  }
  function canOpenAdmin() {
    var A = authApi();
    try { if (A && (typeof A.isOwner === "function" ? A.isOwner() : A.isOwner)) return true; } catch (e) {}
    try { if (A && (typeof A.isAdmin === "function" ? A.isAdmin() : A.isAdmin)) return true; } catch (e) {}
    try { if (A && typeof A.can === "function") {
      var keys = ["view", "points", "names", "ranks", "rankdefs", "delete", "managers", "audit", "reports"];
      for (var i = 0; i < keys.length; i++) if (A.can(keys[i])) return true;
    } } catch (e2) {}
    return isStaff();
  }
  function canSeeOwnerAlerts() { return isOwnerUser(); }
  /* The admin bugs list is for the owner, and for managers (isAdmin). */
  function canSeeBugsList() {
    if (isOwnerUser()) return true;
    var A = authApi();
    try { if (A && (typeof A.isAdmin === "function" ? A.isAdmin() : A.isAdmin)) return true; } catch (e) {}
    return false;
  }

  function applySettings() {
    var size = "normal";
    var sound = true;
    try { size = localStorage.getItem(LS_TEXT) || "normal"; } catch (e) {}
    try { sound = localStorage.getItem(LS_SOUND) !== "off"; } catch (e) {}
    document.documentElement.classList.toggle("eng-text-large", size === "large");
    document.documentElement.classList.toggle("eng-text-xl", size === "xl");
    document.documentElement.classList.toggle("eng-sound-off", !sound);
    window.__ENG_SOUND_OFF = !sound;
    try { if (window.Howler && Howler.mute) Howler.mute(!sound); } catch (e) {}
    try {
      var media = document.querySelectorAll("audio, video");
      for (var i = 0; i < media.length; i++) media[i].muted = !sound;
    } catch (e) {}
  }

  function setTextSize(size) {
    try { localStorage.setItem(LS_TEXT, size); } catch (e) {}
    applySettings();
    paintSettings();
  }

  function setSoundOn(on) {
    try { localStorage.setItem(LS_SOUND, on ? "on" : "off"); } catch (e) {}
    applySettings();
    paintSettings();
  }

  function hamSvg() {
    return '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  }
  function menuIco(kind) {
    var p = {
      profile: '<path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4z"/><path d="M4 20v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
      bell: '<path d="M18 16v-5a6 6 0 1 0-12 0v5"/><path d="M5 16h14"/><path d="M9.5 16v.5a2.5 2.5 0 0 0 5 0V16"/>',
      bug: '<path d="M12 7a5 5 0 0 1 5 5v6H7v-6a5 5 0 0 1 5-5z"/><path d="M12 7V4M5 10l3 1M19 10l-3 1M5 16l3-1M19 16l-3-1"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
      join: '<path d="M15 8a5 5 0 1 0-6 0"/><path d="M4 20v-1a6 6 0 0 1 8-5.7"/><path d="M16 14v6M13 17h6"/>',
      trophy: '<path d="M8 5h8v4a4 4 0 0 1-8 0V5z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v3M9 20h6"/>',
      pencil: '<path d="M4 20l4.5-1L19 8.5 15.5 5 5 15.5 4 20z"/><path d="M13.5 7.5l3 3"/>',
      lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/>',
      teacher: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
      admin: '<path d="M12 3l8 4v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V7l8-4z"/>',
      out: '<path d="M10 7V5a2 2 0 0 1 2-2h7v18h-7a2 2 0 0 1-2-2v-2"/><path d="M4 12h11M12 9l3 3-3 3"/>',
      ask: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3"/><path d="M19 8v6M16 11h6"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (p[kind] || "") + "</svg>";
  }
  function menuBtn(act, ico, label, extra) {
    return '<button type="button" class="eng-tr-item" data-act="' + act + '">' + menuIco(ico) + '<span class="eng-tr-item-badge-wrap">' + label + (extra || "") + "</span></button>";
  }

  function teacherHref() {
    try { return teacherPageHref(); } catch (e) { return "teacher/"; }
  }

  function adminHref() {
    try {
      var p = location.pathname || "";
      if (p.indexOf("/demo/") !== -1) {
        return p.slice(0, p.indexOf("/demo/") + 6) + "admin/";
      }
      var root = siteRootFromScript();
      if (root) return new URL("admin/", root).href;
    } catch (e) {}
    return "admin/";
  }

  function userRankOrProfileIcon(signed) {
    if (signed) {
      try {
        var A = authApi();
        var R = A && A.ranks;
        var r = R && typeof R.mine === "function" ? R.mine() : null;
        if (r && r.tier && typeof R.symbol === "function") {
          var html = R.symbol(r.tier, r.level, 22, r.icon);
          if (html) return html;
        }
        if (r && typeof R.chip === "function") {
          var chip = R.chip(r, 22);
          if (chip) return chip;
        }
      } catch (e) {}
    }
    return menuIco("profile");
  }
  function paintUserChip() {
    var btn = document.getElementById("eng-tr-user");
    if (!btn) return;
    var signed = signedInUser();
    var name;
    if (signed) {
      var p = myProfile();
      name = (p.displayName || p.username || "").trim() || "החשבון שלי";
      btn.setAttribute("data-mode", "profile");
      btn.setAttribute("aria-label", "הפרופיל שלי, " + name);
    } else if (rawAuthRestoring() && !authRestoreTimedOut()) {
      name = "מתחבר...";
      btn.setAttribute("data-mode", "restoring");
      btn.setAttribute("aria-label", "מתחבר...");
    } else {
      name = "התחברות";
      btn.setAttribute("data-mode", "login");
      btn.setAttribute("aria-label", "התחברות");
    }
    btn.innerHTML = '<span class="eng-tr-user-ico" aria-hidden="true">' + userRankOrProfileIcon(signed) + "</span>"
      + '<span class="eng-tr-user-name">' + escapeHtml(name) + "</span>";
    try { paintBookIcons(btn); } catch (e) {}
    var wrap = document.getElementById("eng-tr-header");
    if (wrap) {
      var w = Math.ceil(wrap.getBoundingClientRect().width || 0);
      if (w) {
        try { document.documentElement.style.setProperty("--eng-tr-head-w", w + "px"); } catch (e) {}
      }
    }
  }
  function openUserFromHeader() {
    closeLayer();
    closeAuthModals();
    var A = authApi();
    if (signedInUser()) {
      if (A && typeof A.openProfile === "function") A.openProfile();
    } else if (A && typeof A.openLogin === "function") A.openLogin();
    try { global.__engTrAuthOpenedAt = Date.now(); syncAuthModalChrome(); } catch (e) {}
  }
  function ensureHeaderCluster(root) {
    root = root || document.getElementById(SHELL_ID);
    if (!root) return;
    var ham = document.getElementById("eng-tr-ham");
    if (!ham) return;
    var wrap = document.getElementById("eng-tr-header");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "eng-tr-header";
      ham.parentNode.insertBefore(wrap, ham);
      wrap.appendChild(ham);
    } else if (ham.parentNode !== wrap) {
      wrap.insertBefore(ham, wrap.firstChild);
    }
    var user = document.getElementById("eng-tr-user");
    if (!user) {
      user = document.createElement("button");
      user.type = "button";
      user.id = "eng-tr-user";
      user.setAttribute("aria-label", "התחברות");
      wrap.appendChild(user);
    } else if (user.parentNode !== wrap) {
      wrap.appendChild(user);
    }
    /* ham first in RTL row = right edge; user chip sits to its left */
    if (wrap.firstChild !== ham) wrap.insertBefore(ham, wrap.firstChild);
    if (user.previousSibling !== ham) wrap.appendChild(user);
    paintUserChip();
  }


  function ensureShell() {
    injectCss144();
    applySettings();
    var root = document.getElementById(SHELL_ID);
    if (!root) {
      root = document.createElement("div");
      root.id = SHELL_ID;
      root.setAttribute("lang", "he");
      root.dir = "rtl";
      root.innerHTML =
        '<div id="eng-tr-header">'
        + '<button type="button" id="eng-tr-ham" aria-label="תפריט" aria-expanded="false" aria-haspopup="true">'
        + hamSvg()
        + '<span id="eng-tr-ham-badge" class="eng-br-count-badge" hidden></span>'
        + "</button>"
        + '<button type="button" id="eng-tr-user" aria-label="התחברות"></button>'
        + "</div>"
        + '<div id="eng-tr-layer" hidden>'
        + '<div id="eng-tr-backdrop"></div>'
        + '<nav id="eng-tr-menu" aria-label="תפריט">'
        + '<div class="eng-tr-menu-head"><h2>תפריט</h2><button type="button" class="eng-tr-close eng-tr-x" aria-label="סגירה" title="סגירה"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
        + menuBtn("profile", "profile", "הפרופיל שלי")
        + '<a class="eng-tr-item" data-act="my-reports" href="' + myReportsHref() + '">' + menuIco("profile") + "<span>הדוחות שלי</span></a>"
        + menuBtn("notifs", "bell", "התראות", '<span id="eng-tr-notif-badge" class="eng-br-count-badge" hidden></span>')
        + menuBtn("bugs-list", "bug", "דיווחי תקלות", '<span id="eng-tr-bugs-badge" class="eng-br-count-badge" data-eng-br-badge hidden></span>')
        + menuBtn("bugs", "bug", "דיווח על תקלה")
        + menuBtn("teachers", "ask", "בקשות מורים", '<span id="eng-tr-teachers-badge" class="eng-br-count-badge" data-eng-tr-req-badge hidden></span>')
        + menuBtn("join", "join", "הצטרפות לקבוצת לימוד")
        + menuBtn("leaderboard", "trophy", "טבלת דירוג")
        + menuBtn("rename", "pencil", "שינוי שם")
        + menuBtn("password", "lock", "שינוי סיסמה")
        + menuBtn("request-teacher", "users", "בקש הרשאת מורה")
        + menuBtn("settings", "gear", "הגדרות")
        + '<a class="eng-tr-item" data-act="teacher" data-teacher-host href="' + teacherHref() + '">' + menuIco("teacher") + "<span>דף המורה</span></a>"
        + '<a class="eng-tr-item" data-act="admin" href="' + adminHref() + '">' + menuIco("admin") + "<span>ניהול</span></a>"
        + '<button type="button" class="eng-tr-item eng-tr-logout" data-act="logout">' + menuIco("out") + "<span>יציאה מהחשבון</span></button>"
        + "</nav>"
        + '<div class="eng-tr-modal" id="eng-tr-panel-notifs"><div class="eng-tr-card" id="eng-tr-notifs-card"></div></div>'
        + '<div class="eng-tr-modal" id="eng-tr-panel-join"><div class="eng-tr-card" id="eng-tr-join-card"></div></div>'
        + '<div class="eng-tr-modal" id="eng-tr-panel-settings"><div class="eng-tr-card" id="eng-tr-settings-card"></div></div>'
        + "</div>";
      (document.body || document.documentElement).appendChild(root);
      if (!root._engBound) {
        root._engBound = true;
        root.addEventListener("click", onShellClick);
        document.addEventListener("keydown", function (ev) {
          if (ev.key === "Escape") closeLayer();
        });
      }
    }
    ensureHeaderCluster(root);
    refreshMenuItems();
    setUnreadBadges(notifState.unread);
    paintUserChip();
    shellReady = true;
  }

  function refreshMenuItems() {
    var signed = signedInUser();
    var owner = isOwnerUser();
    var map = {
      teacher: canHost(),
      admin: canOpenAdmin(),
      teachers: owner,
      rename: signed,
      password: signed,
      logout: signed,
      "request-teacher": !!(signed && !canHost() && !state.staff && !state.approved),
      leaderboard: true,
      bugs: true,
      "bugs-list": canSeeBugsList(),
      join: true,
      settings: true,
      profile: true,
      notifs: true
    };
    var items = document.querySelectorAll("#eng-tr-menu [data-act]");
    for (var i = 0; i < items.length; i++) {
      var act = items[i].getAttribute("data-act");
      if (act in map) items[i].hidden = !map[act];
    }
    /* «דיווחי תקלות» and «דיווח על תקלה» are separate items; do not relabel. */
  }

  function layerEl() { return document.getElementById("eng-tr-layer"); }

  function closeLayer() {
    var layer = layerEl();
    if (!layer) return;
    layer.classList.remove("open");
    layer.hidden = true;
    var ham = document.getElementById("eng-tr-ham");
    if (ham) ham.setAttribute("aria-expanded", "false");
    var mods = layer.querySelectorAll(".eng-tr-modal");
    for (var i = 0; i < mods.length; i++) mods[i].classList.remove("open");
    var menu = document.getElementById("eng-tr-menu");
    if (menu) menu.style.display = "";
  }

  function openMenu() {
    closeAuthModals();
    ensureShell();
    refreshMenuItems();
    var layer = layerEl();
    if (!layer) return;
    layer.hidden = false;
    layer.classList.add("open");
    var ham = document.getElementById("eng-tr-ham");
    if (ham) ham.setAttribute("aria-expanded", "true");
    var menu = document.getElementById("eng-tr-menu");
    if (menu) menu.style.display = "";
    var mods = layer.querySelectorAll(".eng-tr-modal");
    for (var i = 0; i < mods.length; i++) mods[i].classList.remove("open");
    setUnreadBadges(notifState.unread);
  }

  function authModalIsOpen() {
    var ov = document.querySelector(".eng-ov");
    if (ov) {
      var st = window.getComputedStyle ? getComputedStyle(ov) : ov.style;
      if (!ov.hidden && (!st || (st.display !== "none" && st.visibility !== "hidden"))) return true;
    }
    var gate = document.getElementById("eng-login-gate");
    if (gate && !gate.hidden) {
      var gs = window.getComputedStyle ? getComputedStyle(gate) : gate.style;
      if (!gs || (gs.display !== "none" && gs.visibility !== "hidden")) return true;
    }
    return false;
  }
  function syncAuthModalChrome() {
    try {
      document.documentElement.classList.toggle("eng-tr-auth-open", authModalIsOpen());
    } catch (e) {}
  }
  if (!global.__engTrAuthOvHook) {
    global.__engTrAuthOvHook = true;
    var ovObs = new MutationObserver(function () { syncAuthModalChrome(); });
    function watchOv() {
      if (document.body) ovObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class", "style"] });
    }
    if (document.body) watchOv();
    else document.addEventListener("DOMContentLoaded", watchOv);
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains("eng-ov") && t === e.target) {
        if (Date.now() - (global.__engTrAuthOpenedAt || 0) < 500) return;
        closeAuthModals();
        syncAuthModalChrome();
      }
    }, true);
  }

  function closeAuthModals() {
    var A = authApi();
    try { if (A && typeof A.close === "function") A.close(); } catch (e) {}
    try {
      var leftover = document.querySelector(".eng-ov");
      if (leftover && leftover.parentNode) leftover.parentNode.removeChild(leftover);
    } catch (e2) {}
    syncAuthModalChrome();
  }
  function openPanel(name) {
    closeAuthModals();
    var layer = layerEl();
    if (!layer) return;
    layer.hidden = false;
    layer.classList.add("open");
    var menu = document.getElementById("eng-tr-menu");
    if (menu) menu.style.display = "none";
    var mods = layer.querySelectorAll(".eng-tr-modal");
    for (var i = 0; i < mods.length; i++) {
      mods[i].classList.toggle("open", mods[i].id === "eng-tr-panel-" + name);
    }
  }

  function onShellClick(ev) {
    var t = ev.target && ev.target.closest && ev.target.closest("[data-act], #eng-tr-ham, #eng-tr-user, #eng-tr-backdrop, .eng-tr-close, [data-nact], [data-open-list], [data-set], [data-join-go]");
    if (!t) return;
    if (t.id === "eng-tr-user") {
      ev.preventDefault();
      openUserFromHeader();
      return;
    }
    if (t.id === "eng-tr-ham") {
      ev.preventDefault();
      var layer = layerEl();
      if (layer && layer.classList.contains("open") && document.getElementById("eng-tr-menu") && document.getElementById("eng-tr-menu").style.display !== "none") closeLayer();
      else openMenu();
      return;
    }
    if (t.id === "eng-tr-backdrop" || t.classList.contains("eng-tr-close")) {
      ev.preventDefault();
      closeLayer();
      return;
    }
    var act = t.getAttribute("data-act");
    if (act === "profile") {
      ev.preventDefault();
      closeLayer();
      var A = authApi();
      if (A && typeof A.openProfile === "function") A.openProfile();
      else if (A && typeof A.openLogin === "function") A.openLogin();
      return;
    }
    if (act === "notifs") {
      ev.preventDefault();
      openNotifications();
      return;
    }
    if (act === "join") {
      ev.preventDefault();
      openJoin();
      return;
    }
    if (act === "settings") {
      ev.preventDefault();
      openSettings();
      return;
    }
    if (act === "leaderboard") {
      ev.preventDefault();
      closeLayer();
      clickProfileAction("lb") || openLeaderboardSafe();
      return;
    }
    if (act === "rename") { ev.preventDefault(); clickProfileAction("name"); return; }
    if (act === "password") { ev.preventDefault(); clickProfileAction("pass"); return; }
    if (act === "logout") { ev.preventDefault(); doLogout(); return; }
    if (act === "teacher" || act === "admin") { if (openPageInOverlay(act, t.getAttribute("href"), ev)) return; }
    if (act === "bugs-list") { ev.preventDefault(); openBugsList(); return; }
    if (act === "bugs") { ev.preventDefault(); openBugsDialog(); return; }
    if (act === "teachers") { ev.preventDefault(); openTeacherRequestsList(); return; }
    if (act === "request-teacher") {
      ev.preventDefault();
      closeLayer();
      requestTeacherAccess().then(function () {
        refreshMenuItems();
        alert("הבקשה נשלחה. ממתינים לאישור.");
      }).catch(function (err) {
        alert((err && (err.heb || err.message)) || "השליחה נכשלה.");
      });
      return;
    }
    var openList = t.getAttribute("data-open-list");
    if (openList === "teachers") { ev.preventDefault(); openTeacherRequestsList(); return; }
    if (openList === "bugs") { ev.preventDefault(); openBugsList(t.getAttribute("data-report-id") || ""); return; }
    var nact = t.getAttribute("data-nact");
    if (nact) {
      ev.preventDefault();
      var rid = t.getAttribute("data-rid");
      var ok = nact === "ok";
      t.disabled = true;
      decideRequest(rid, ok).then(function () {
        return loadNotifications(true).then(function () { paintNotifications(); });
      }).catch(function (err) {
        t.disabled = false;
        alert((err && (err.heb || err.message)) || "הפעולה נכשלה.");
      });
      return;
    }
    var set = t.getAttribute("data-set");
    if (set === "sound-on") { ev.preventDefault(); setSoundOn(true); return; }
    if (set === "sound-off") { ev.preventDefault(); setSoundOn(false); return; }
    if (set === "text-normal") { ev.preventDefault(); setTextSize("normal"); return; }
    if (set === "text-large") { ev.preventDefault(); setTextSize("large"); return; }
    if (set === "text-xl") { ev.preventDefault(); setTextSize("xl"); return; }
    if (t.hasAttribute("data-join-go")) {
      ev.preventDefault();
      submitJoin();
    }
  }

  function openSettings() {
    openPanel("settings");
    paintSettings();
  }

  function paintSettings() {
    var card = document.getElementById("eng-tr-settings-card");
    if (!card) return;
    var size = "normal";
    var sound = true;
    try { size = localStorage.getItem(LS_TEXT) || "normal"; } catch (e) {}
    try { sound = localStorage.getItem(LS_SOUND) !== "off"; } catch (e) {}
    card.innerHTML =
      "הגדרות".replace(/^/, "<h2>") + "</h2>"
      + '<div class="eng-tr-set">'
      + '<div class="row"><span>צלילים</span><span>'
      + '<button type="button" class="opt' + (sound ? " on" : "") + '" data-set="sound-on">פועל</button> '
      + '<button type="button" class="opt' + (!sound ? " on" : "") + '" data-set="sound-off">כבוי</button>'
      + "</span></div>"
      + '<div class="row"><span>גודל טקסט</span><span>'
      + '<button type="button" class="opt' + (size === "normal" ? " on" : "") + '" data-set="text-normal">רגיל</button> '
      + '<button type="button" class="opt' + (size === "large" ? " on" : "") + '" data-set="text-large">גדול</button> '
      + '<button type="button" class="opt' + (size === "xl" ? " on" : "") + '" data-set="text-xl">גדול מאוד</button>'
      + "</span></div></div>"
      + '<p class="meta" style="color:#5b5348">ההגדרות נשמרות במכשיר זה.</p>'
      + '<button type="button" class="eng-tr-close eng-tr-x" aria-label="סגירה" title="סגירה"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  }

  function openJoin() {
    openPanel("join");
    var card = document.getElementById("eng-tr-join-card");
    if (!card) return;
    if (!signedInUser()) {
      card.innerHTML = "<h2>הצטרפות לקבוצת לימוד</h2><p>כדי להצטרף לקבוצה צריך להתחבר.</p><button type='button' class='eng-tr-close eng-tr-x' aria-label='סגירה' title='סגירה'><svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round'><path d='M6 6l12 12M18 6L6 18'/></svg></button>";
      return;
    }
    card.innerHTML =
      "<h2>הצטרפות לקבוצת לימוד</h2>"
      + "<p>כתבו את קוד הקבוצה שקיבלתם מהמורה. ההצטרפות ממתינה לאישור המורה.</p>"
      + '<input type="text" id="eng-tr-join-code" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="קוד הקבוצה" aria-label="קוד הקבוצה">'
      + '<button type="button" class="eng-tr-go" data-join-go>שליחת בקשה</button>'
      + '<p class="eng-tr-err" id="eng-tr-join-err" hidden></p>'
      + '<p class="eng-tr-okmsg" id="eng-tr-join-ok" hidden></p>'
      + '<button type="button" class="eng-tr-close eng-tr-x" aria-label="סגירה" title="סגירה"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  }

  function submitJoin() {
    var input = document.getElementById("eng-tr-join-code");
    var err = document.getElementById("eng-tr-join-err");
    var ok = document.getElementById("eng-tr-join-ok");
    var btn = document.querySelector("[data-join-go]");
    var code = input ? String(input.value || "").trim().toUpperCase() : "";
    if (err) { err.hidden = true; err.textContent = ""; }
    if (ok) { ok.hidden = true; ok.textContent = ""; }
    if (!code) {
      if (err) { err.hidden = false; err.textContent = "כתבו את קוד הקבוצה."; }
      return;
    }
    if (btn) btn.disabled = true;
    requestJoin(code).then(function (res) {
      if (btn) btn.disabled = false;
      if (ok) { ok.hidden = false; ok.textContent = "הבקשה נשלחה אל המורה של «" + (res && res.groupName || "הקבוצה") + "». ממתינים לאישור."; }
    }).catch(function (e) {
      if (btn) btn.disabled = false;
      if (err) { err.hidden = false; err.textContent = (e && (e.heb || e.message)) || "השליחה נכשלה."; }
    });
  }

  function openNotifications() {
    openPanel("notifs");
    paintNotifications();
    markNotificationsRead().then(function () {
      return loadNotifications(true);
    }).then(function () { paintNotifications(); }).catch(function () {});
  }

  function notifTitle(it) {
    var typ = it && it.type;
    if (typ === "join_request") return "בקשת הצטרפות";
    if (typ === "join_invite") return "הזמנה לקבוצה";
    if (typ === "join_approved") return "אושרה ההצטרפות";
    if (typ === "join_declined") return "הבקשה נדחתה";
    if (typ === "invite_accepted") return "ההזמנה אושרה";
    if (typ === "invite_declined") return "ההזמנה נדחתה";
    if (typ === "teacher_request") return "בקשת מורה חדשה";
    if (typ === "bug_report") return "דיווח תקלה";
    return "התראה";
  }

  function notifBody(it) {
    var name = (it && (it.studentName || it.fromName)) || "תלמיד";
    var g = (it && it.groupName) || "קבוצה";
    var typ = it && it.type;
    if (typ === "join_request") return name + " מבקש/ת להצטרף לקבוצה «" + g + "».";
    if (typ === "join_invite") return "הוזמנתם להצטרף לקבוצה «" + g + "».";
    if (typ === "join_approved") return "אושרה ההצטרפות שלכם לקבוצה «" + g + "».";
    if (typ === "join_declined") return "הבקשה להצטרף לקבוצה «" + g + "» נדחתה.";
    if (typ === "invite_accepted") return name + " אישר/ה את ההזמנה לקבוצה «" + g + "».";
    if (typ === "invite_declined") return name + " דחה/דחתה את ההזמנה לקבוצה «" + g + "».";
    if (typ === "teacher_request") return (it.studentName || name) + " מבקש/ת הרשאת מורה" + (it.studentUsername ? " (" + it.studentUsername + ")" : "") + ".";
    if (typ === "bug_report") return it.body || it.groupName || "יש דיווח תקלה חדש.";
    return "";
  }

  function canActOn(it) {
    if (!it) return false;
    if (it.requestStatus && it.requestStatus !== "pending") return false;
    if (it.type === "join_request" && canHost()) return true;
    if (it.type === "join_invite" && it.studentUid === myUid()) return true;
    return false;
  }

  function paintNotifications() {
    var card = document.getElementById("eng-tr-notifs-card");
    if (!card) return;
    var items = notifState.items || [];
    var html = "<h2>התראות</h2>";
    if (!signedInUser()) {
      html += "<p>כדי לראות התראות צריך להתחבר.</p>";
    } else if (!items.length) {
      html += "<p>אין התראות כרגע.</p>";
    } else {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        html += '<div class="eng-tr-nitem">';
        html += '<div class="who"></div>';
        html += '<div class="body"></div>';
        if (canActOn(it)) {
          html += '<div class="eng-tr-actions">'
            + '<button type="button" class="eng-tr-ok" data-nact="ok" data-rid="' + escapeAttr(it.requestId || it.id) + '">אישור</button>'
            + '<button type="button" class="eng-tr-no" data-nact="no" data-rid="' + escapeAttr(it.requestId || it.id) + '">דחייה</button>'
            + "</div>";
        } else if (it.type === "teacher_request") {
          html += '<div class="eng-tr-actions"><button type="button" class="eng-tr-ok" data-open-list="teachers">פתיחת בקשות המורים</button></div>';
        }
        html += "</div>";
      }
    }
    html += '<button type="button" class="eng-tr-close eng-tr-x" aria-label="סגירה" title="סגירה"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    card.innerHTML = html;
    var nodes = card.querySelectorAll(".eng-tr-nitem");
    for (var j = 0; j < nodes.length; j++) {
      var it2 = items[j];
      if (!it2) continue;
      nodes[j].querySelector(".who").textContent = notifTitle(it2);
      nodes[j].querySelector(".body").textContent = notifBody(it2);
    }
  }

  function escapeAttr(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function genJoinCode() {
    var out = "";
    var buf = new Uint8Array(6);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
    else for (var i = 0; i < 6; i++) buf[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < 6; j++) out += JOIN_ALPH.charAt(buf[j] % JOIN_ALPH.length);
    return out;
  }

  function staffUidsOf(group) {
    var u = [];
    if (group && group.ownerUid) u.push(group.ownerUid);
    var co = (group && group.coTeacherUids) || [];
    for (var i = 0; i < co.length; i++) if (co[i] && u.indexOf(co[i]) < 0) u.push(co[i]);
    return u;
  }

  function writeJoinCodeDoc(ctx, code, group) {
    var F = ctx.F;
    var ref = F.doc(ctx.db, "joinCodes", code);
    var payload = {
      groupId: group.id,
      name: group.name || "",
      ownerUid: group.ownerUid,
      teacherUids: staffUidsOf(group),
      createdAt: F.serverTimestamp()
    };
    return F.setDoc(ref, payload);
  }

  function ensureJoinCode(group) {
    var m = mock();
    if (m && m.onEnsureJoinCode) return Promise.resolve(m.onEnsureJoinCode(group));
    if (group && group.joinCode) return Promise.resolve(group.joinCode);
    var code = genJoinCode();
    var tries = 0;
    function attempt() {
      tries += 1;
      return fb().then(function (ctx) {
        var F = ctx.F;
        var cref = F.doc(ctx.db, "joinCodes", code);
        return F.getDoc(cref).then(function (snap) {
          if (snap && snap.exists && snap.exists() && tries < 6) {
            code = genJoinCode();
            return attempt();
          }
          return writeJoinCodeDoc(ctx, code, group).then(function () {
            var gref = F.doc(ctx.db, "teacherGroups", group.id);
            return F.updateDoc(gref, { joinCode: code, updatedAt: F.serverTimestamp() }).catch(function (e) {
              if (!isPermDenied(e)) return Promise.reject(e);
              return null;
            });
          }).then(function () {
            group.joinCode = code;
            return code;
          });
        });
      });
    }
    return attempt().catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function lookupJoinCode(code) {
    code = String(code || "").trim().toUpperCase();
    var m = mock();
    if (m && m.joinCodes && Object.prototype.hasOwnProperty.call(m.joinCodes, code)) {
      var hit = m.joinCodes[code];
      if (!hit) return Promise.reject({ heb: "קוד לא נמצא." });
      return Promise.resolve(hit);
    }
    return fb().then(function (ctx) {
      var F = ctx.F;
      return F.getDoc(F.doc(ctx.db, "joinCodes", code)).then(function (snap) {
        if (!snap || !snap.exists || !snap.exists()) return Promise.reject({ heb: "קוד לא נמצא." });
        var d = snap.data() || {};
        d.code = code;
        return d;
      });
    }).catch(function (e) { return Promise.reject(tagErr(e, { heb: "קוד לא נמצא." })); });
  }

  function requestIdFor(kind, groupId, studentUid) {
    return String(kind) + "_" + String(groupId) + "_" + String(studentUid);
  }

  function writeNotification(ctx, uid, payload) {
    var F = ctx.F;
    var ref = F.doc(F.collection(ctx.db, "notifications", uid, "items"));
    var data = {
      type: payload.type,
      groupId: payload.groupId || "",
      groupName: String(payload.groupName || "").slice(0, 40),
      requestId: payload.requestId || "",
      fromUid: payload.fromUid || myUid(),
      fromName: String(payload.fromName || "").slice(0, 20),
      studentUid: payload.studentUid || "",
      studentName: String(payload.studentName || "").slice(0, 20),
      unread: true,
      createdAt: F.serverTimestamp()
    };
    return F.setDoc(ref, data);
  }

  function mockPushNotif(uid, payload) {
    var m = mock();
    if (!m) return;
    m.notifications = m.notifications || {};
    m.notifications[uid] = m.notifications[uid] || [];
    var it = {
      id: "n" + Date.now() + Math.random().toString(16).slice(2),
      type: payload.type,
      groupId: payload.groupId || "",
      groupName: payload.groupName || "",
      requestId: payload.requestId || "",
      fromUid: payload.fromUid || myUid(),
      fromName: payload.fromName || "",
      studentUid: payload.studentUid || "",
      studentName: payload.studentName || "",
      unread: true,
      createdAt: Date.now(),
      requestStatus: "pending"
    };
    m.notifications[uid].unshift(it);
  }

  function requestJoin(code) {
    var m = mock();
    var me = myProfile();
    if (!me.uid || me.uid === "anon") return Promise.reject({ heb: "צריך להתחבר כדי להצטרף." });
    if (m && m.onRequestJoin) return Promise.resolve(m.onRequestJoin(code));
    return lookupJoinCode(code).then(function (info) {
      var rid = requestIdFor("join", info.groupId, me.uid);
      var teachers = info.teacherUids && info.teacherUids.length ? info.teacherUids : (info.ownerUid ? [info.ownerUid] : []);
      var req = {
        kind: "join",
        groupId: info.groupId,
        groupName: info.name || info.groupName || "",
        studentUid: me.uid,
        studentName: me.displayName,
        studentUsername: me.username,
        fromUid: me.uid,
        teacherUids: teachers,
        status: "pending"
      };
      if (m) {
        m.requests = m.requests || {};
        m.requests[rid] = req;
        for (var i = 0; i < teachers.length; i++) {
          mockPushNotif(teachers[i], {
            type: "join_request",
            groupId: req.groupId,
            groupName: req.groupName,
            requestId: rid,
            fromUid: me.uid,
            fromName: me.displayName,
            studentUid: me.uid,
            studentName: me.displayName
          });
        }
        return { requestId: rid, groupName: req.groupName };
      }
      return fb().then(function (ctx) {
        var F = ctx.F;
        var payload = Object.assign({}, req, { createdAt: F.serverTimestamp() });
        return F.setDoc(F.doc(ctx.db, "groupJoinRequests", rid), payload).then(function () {
          var writes = teachers.map(function (tuid) {
            return writeNotification(ctx, tuid, {
              type: "join_request",
              groupId: req.groupId,
              groupName: req.groupName,
              requestId: rid,
              fromUid: me.uid,
              fromName: me.displayName,
              studentUid: me.uid,
              studentName: me.displayName
            });
          });
          return Promise.all(writes);
        }).then(function () { return { requestId: rid, groupName: req.groupName }; });
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function inviteStudent(groupId, studentUid, name, username) {
    var m = mock();
    var me = myProfile();
    name = String(name || "").slice(0, 20);
    username = String(username || "").slice(0, 15);
    if (m && m.onInviteStudent) return Promise.resolve(m.onInviteStudent(groupId, studentUid, name, username));
    return loadGroups().then(function (groups) {
      var group = null;
      for (var i = 0; i < (groups || []).length; i++) if (groups[i].id === groupId) group = groups[i];
      if (!group) return Promise.reject({ heb: "הקבוצה לא נמצאה." });
      if (!canManageGroup(group)) return Promise.reject({ heb: "אין הרשאה להזמין לקבוצה זו." });
      var rid = requestIdFor("invite", groupId, studentUid);
      var teachers = staffUidsOf(group);
      var req = {
        kind: "invite",
        groupId: groupId,
        groupName: group.name || "",
        studentUid: studentUid,
        studentName: name,
        studentUsername: username,
        fromUid: me.uid,
        teacherUids: teachers,
        status: "pending"
      };
      if (m) {
        m.requests = m.requests || {};
        m.requests[rid] = req;
        mockPushNotif(studentUid, {
          type: "join_invite",
          groupId: groupId,
          groupName: req.groupName,
          requestId: rid,
          fromUid: me.uid,
          fromName: me.displayName,
          studentUid: studentUid,
          studentName: name
        });
        return { requestId: rid };
      }
      return fb().then(function (ctx) {
        var F = ctx.F;
        var payload = Object.assign({}, req, { createdAt: F.serverTimestamp() });
        return F.setDoc(F.doc(ctx.db, "groupJoinRequests", rid), payload).then(function () {
          return writeNotification(ctx, studentUid, {
            type: "join_invite",
            groupId: groupId,
            groupName: req.groupName,
            requestId: rid,
            fromUid: me.uid,
            fromName: me.displayName,
            studentUid: studentUid,
            studentName: name
          });
        }).then(function () { return { requestId: rid }; });
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function getRequest(rid) {
    var m = mock();
    if (m && m.requests && m.requests[rid]) return Promise.resolve(Object.assign({ id: rid }, m.requests[rid]));
    if (m) return Promise.reject({ heb: "הבקשה לא נמצאה." });
    return fb().then(function (ctx) {
      var F = ctx.F;
      return F.getDoc(F.doc(ctx.db, "groupJoinRequests", rid)).then(function (snap) {
        if (!snap || !snap.exists || !snap.exists()) return Promise.reject({ heb: "הבקשה לא נמצאה." });
        var d = snap.data() || {};
        d.id = rid;
        return d;
      });
    });
  }

  function addMemberToGroup(groupId, studentUid) {
    var m = mock();
    if (m) {
      m.groups = (m.groups || []).map(function (g) {
        if (g.id !== groupId) return g;
        var mem = (g.memberUids || []).slice();
        if (mem.indexOf(studentUid) < 0) mem.push(studentUid);
        return Object.assign({}, g, { memberUids: mem });
      });
      return Promise.resolve();
    }
    return fb().then(function (ctx) {
      var F = ctx.F;
      var ref = F.doc(ctx.db, "teacherGroups", groupId);
      var patch = { updatedAt: F.serverTimestamp() };
      if (F.arrayUnion) patch.memberUids = F.arrayUnion(studentUid);
      return F.updateDoc(ref, patch);
    });
  }

  function createLinkSafe(studentUid, teacherUid, name, groupId) {
    return fb().then(function (ctx) {
      var F = ctx.F;
      var ref = F.doc(ctx.db, "studentTeachers", studentUid, "links", teacherUid);
      var payload = { name: name || "", addedAt: F.serverTimestamp(), groupId: groupId };
      return F.setDoc(ref, payload).catch(function (e) {
        if (!isPermDenied(e)) return Promise.reject(e);
        return F.setDoc(ref, { name: name || "", addedAt: F.serverTimestamp() }).catch(function () { return null; });
      });
    }).catch(function () { return null; });
  }

  function decideRequest(rid, approved) {
    var m = mock();
    var me = myProfile();
    var status = approved ? "approved" : "declined";
    if (m && m.onDecideRequest) return Promise.resolve(m.onDecideRequest(rid, approved));
    return getRequest(rid).then(function (req) {
      if (req.status && req.status !== "pending") return Promise.reject({ heb: "הבקשה כבר טופלה." });
      if (m) {
        req.status = status;
        req.decidedBy = me.uid;
        m.requests[rid] = req;
        if (approved) {
          return addMemberToGroup(req.groupId, req.studentUid).then(function () {
            notifyOutcomeMock(req, true);
          });
        }
        notifyOutcomeMock(req, false);
        return;
      }
      return fb().then(function (ctx) {
        var F = ctx.F;
        var ref = F.doc(ctx.db, "groupJoinRequests", rid);
        return F.updateDoc(ref, {
          status: status,
          decidedAt: F.serverTimestamp(),
          decidedBy: me.uid
        }).then(function () {
          if (!approved) return notifyOutcomeLive(ctx, req, false);
          var after = Promise.resolve();
          if (req.kind === "join" || req.kind === "invite") {
            after = addMemberToGroup(req.groupId, req.studentUid).then(function () {
              var teachers = req.teacherUids || [];
              var writes = [];
              if (req.kind === "join") {
                for (var i = 0; i < teachers.length; i++) {
                  writes.push(createLinkSafe(req.studentUid, teachers[i], req.studentName, req.groupId));
                }
              }
              return Promise.all(writes);
            });
          }
          return after.then(function () { return notifyOutcomeLive(ctx, req, true); });
        });
      });
    }).then(function () {
      return loadNotifications(true);
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function notifyOutcomeMock(req, approved) {
    var me = myProfile();
    if (req.kind === "join") {
      mockPushNotif(req.studentUid, {
        type: approved ? "join_approved" : "join_declined",
        groupId: req.groupId,
        groupName: req.groupName,
        requestId: req.id || requestIdFor("join", req.groupId, req.studentUid),
        fromUid: me.uid,
        fromName: me.displayName,
        studentUid: req.studentUid,
        studentName: req.studentName
      });
    } else {
      var teachers = req.teacherUids || [];
      for (var i = 0; i < teachers.length; i++) {
        mockPushNotif(teachers[i], {
          type: approved ? "invite_accepted" : "invite_declined",
          groupId: req.groupId,
          groupName: req.groupName,
          requestId: req.id || requestIdFor("invite", req.groupId, req.studentUid),
          fromUid: me.uid,
          fromName: me.displayName,
          studentUid: req.studentUid,
          studentName: req.studentName
        });
      }
    }
  }

  function notifyOutcomeLive(ctx, req, approved) {
    var me = myProfile();
    var writes = [];
    if (req.kind === "join") {
      writes.push(writeNotification(ctx, req.studentUid, {
        type: approved ? "join_approved" : "join_declined",
        groupId: req.groupId,
        groupName: req.groupName,
        requestId: req.id,
        fromUid: me.uid,
        fromName: me.displayName,
        studentUid: req.studentUid,
        studentName: req.studentName
      }));
    } else {
      var teachers = req.teacherUids || [];
      for (var i = 0; i < teachers.length; i++) {
        writes.push(writeNotification(ctx, teachers[i], {
          type: approved ? "invite_accepted" : "invite_declined",
          groupId: req.groupId,
          groupName: req.groupName,
          requestId: req.id,
          fromUid: me.uid,
          fromName: me.displayName,
          studentUid: req.studentUid,
          studentName: req.studentName
        }));
      }
    }
    return Promise.all(writes);
  }

  function mapNotifDoc(id, d) {
    return {
      id: id,
      type: d.type,
      groupId: d.groupId,
      groupName: d.groupName,
      requestId: d.requestId,
      fromUid: d.fromUid,
      fromName: d.fromName,
      studentUid: d.studentUid,
      studentName: d.studentName,
      unread: d.unread !== false,
      createdAt: d.createdAt,
      requestStatus: d.requestStatus
    };
  }

  function countUnread(items) {
    var n = 0;
    for (var i = 0; i < (items || []).length; i++) {
      var it = items[i];
      if (it && it.unread && it.type !== "bug_report") n++;
    }
    return n;
  }
  function openBugsBadgeCount() {
    var BR = global.EnglishiaBugReport;
    try {
      if (BR && typeof BR.openBugCount === "function") return Math.max(0, Math.floor(+BR.openBugCount() || 0));
    } catch (e) {}
    return Math.max(0, Math.floor(+((notifState && notifState.bugCount) || 0)));
  }

  function applyNotifItems(items) {
    items = (items || []).filter(function (it) { return it && it.type !== "bug_report"; });
    var m = mock();
    if (m && m.requests) {
      items.forEach(function (it) {
        var req = it && it.requestId && m.requests[it.requestId];
        if (req && req.status) it.requestStatus = req.status;
      });
    }
    notifState.items = items;
    setUnreadBadges(countUnread(notifState.items));
    var panel = document.getElementById("eng-tr-panel-notifs");
    if (panel && panel.classList.contains("open")) paintNotifications();
    return notifState.items;
  }

  function mergeDerived(items) {
    return loadAdminDerivedItems().then(function (extra) {
      var merged = (items || []).concat(extra || []);
      merged.sort(function (a, b) {
        var ta = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : +a.createdAt || 0;
        var tb = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : +b.createdAt || 0;
        return tb - ta;
      });
      applyNotifItems(merged);
      return merged;
    });
  }
  function loadNotifications(force) {
    var m = mock();
    var uid = myUid();
    if (!uid || uid === "anon") {
      applyNotifItems([]);
      return Promise.resolve([]);
    }
    if (m) {
      var list = (m.notifications && m.notifications[uid]) ? m.notifications[uid].slice() : [];
      return mergeDerived(list);
    }
    return fb().then(function (ctx) {
      var F = ctx.F;
      var col = F.collection(ctx.db, "notifications", uid, "items");
      return F.getDocs(col).then(function (snap) {
        var items = [];
        snap.forEach(function (doc) { items.push(mapNotifDoc(doc.id, doc.data() || {})); });
        return mergeDerived(items);
      });
    }).catch(function () {
      return mergeDerived(notifState.items || []);
    });
  }

  function listenNotifications() {
    if (notifState.unsub) {
      try { notifState.unsub(); } catch (e) {}
      notifState.unsub = null;
    }
    var m = mock();
    var uid = myUid();
    if (!uid || uid === "anon") {
      applyNotifItems([]);
      return Promise.resolve([]);
    }
    if (m) return loadNotifications(true);
    return fb().then(function (ctx) {
      var F = ctx.F;
      if (typeof F.onSnapshot !== "function") return loadNotifications(true);
      var col = F.collection(ctx.db, "notifications", uid, "items");
      notifState.unsub = F.onSnapshot(col, function (snap) {
        var items = [];
        snap.forEach(function (doc) { items.push(mapNotifDoc(doc.id, doc.data() || {})); });
        mergeDerived(items);
      }, function () { loadNotifications(true); });
    }).catch(function () { return loadNotifications(true); });
  }

  function markNotificationsRead() {
    var items = notifState.items || [];
    var unread = items.filter(function (it) { return it && it.unread && !it.derived; });
    if (!unread.length) {
      setUnreadBadges(countUnread(items));
      return Promise.resolve();
    }
    var m = mock();
    if (m) {
      for (var i = 0; i < items.length; i++) if (!items[i].derived) items[i].unread = false;
      applyNotifItems(items);
      return Promise.resolve();
    }
    var uid = myUid();
    return fb().then(function (ctx) {
      var F = ctx.F;
      var writes = unread.map(function (it) {
        return F.updateDoc(F.doc(ctx.db, "notifications", uid, "items", it.id), { unread: false });
      });
      return Promise.all(writes);
    }).catch(function () { return null; });
  }

  function studentIdsInMyGroups(groups) {
    var set = {};
    (groups || []).forEach(function (g) {
      if (!canManageGroup(g)) return;
      (g.memberUids || []).forEach(function (u) { if (u) set[u] = true; });
    });
    return Object.keys(set);
  }

  function loadAnswersFor(uid) {
    var m = mock();
    if (m && m.answers && Object.prototype.hasOwnProperty.call(m.answers, uid)) {
      return Promise.resolve(m.answers[uid] || []);
    }
    return fb().then(function (ctx) {
      var F = ctx.F;
      return F.getDocs(F.collection(ctx.db, "answers", uid, "agames")).then(function (snap) {
        var out = [];
        snap.forEach(function (d) {
          var data = d.data() || {};
          data.id = d.id;
          out.push(data);
        });
        return out;
      });
    }).catch(function (e) { return Promise.reject(tagErr(e)); });
  }

  function allowedStudent(uid, groups) {
    var allowed = studentIdsInMyGroups(groups);
    return allowed.indexOf(uid) >= 0;
  }

  function loadStudentReport(uid) {
    var allowStaff = isStaff();
    return (allowStaff ? listAllGroups() : loadGroups()).then(function (groups) {
      if (allowStaff || allowedStudent(uid, groups)) return loadAnswersFor(uid);
      return loadRoster().then(function (roster) {
        if ((roster || []).indexOf(uid) >= 0) return loadAnswersFor(uid);
        return Promise.reject({ heb: "אין הרשאה לצפות בדוח של תלמיד זה." });
      });
    });
  }

  function shortReportFromAnswers(games) {
    games = games || [];
    if (!games.length) return "עוד אין דוח ביצועים.";
    var n = 0, c = 0, hard = [];
    for (var i = 0; i < games.length; i++) {
      var g = games[i];
      n += +g.n || 0;
      c += +g.c || 0;
      var items = g.items || {};
      var keys = Object.keys(items);
      for (var k = 0; k < keys.length; k++) {
        var it = items[keys[k]] || {};
        var in_ = +it.n || 0, ic = +it.c || 0;
        if (in_ >= 2 && ic / in_ < 0.5) hard.push((it.q || keys[k]) + "");
      }
    }
    var acc = n ? Math.round((c / n) * 100) : 0;
    var line = "דיוק " + acc + "% · " + n + " שאלות";
    if (hard.length) line += " · מתקשה ב: " + hard.slice(0, 3).join(", ");
    return line;
  }

  function analyzeStudent(uid, games) {
    var A = authApi();
    var reports = A && A.reports;
    if (reports && typeof reports.analyze === "function") {
      try { return reports.analyze(games); } catch (e) {}
    }
    return { uid: uid, games: games || [], short: shortReportFromAnswers(games) };
  }

  function ensureAuthReportCss() {
    if (document.getElementById("eng-css3") || document.getElementById("eng-tr-rep-css")) return;
    var s = document.createElement("style");
    s.id = "eng-tr-rep-css";
    s.textContent = ""
      + ".eng-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:8px 0}"
      + ".eng-stat{background:#fff;border:2px solid #eadcbf;border-radius:16px;padding:10px;text-align:center}"
      + ".eng-stat b{display:block;font-size:30px;color:#c56a00}.eng-stat span{font-size:17px;color:#5b5348}"
      + ".eng-tbl{width:100%;border-collapse:collapse;font-size:18px}.eng-tbl th,.eng-tbl td{border-bottom:1px solid #eadcbf;padding:8px 6px;text-align:right;vertical-align:top}.eng-tbl th{background:#f3e8d2}"
      + ".eng-rep h3{border-bottom:3px solid #eadcbf;padding-bottom:4px}.eng-rep h4{margin:14px 0 6px;font-size:20px}"
      + ".eng-rep-sum{background:#fff3d6;border-right:6px solid #ef8f1e;border-radius:10px;padding:10px 14px;font-weight:700}"
      + ".eng-bar{display:inline-block;width:90px;height:12px;border-radius:99px;background:#eee3cc;vertical-align:middle;overflow:hidden;margin-inline-end:6px}.eng-bar i{display:block;height:100%}"
      + ".eng-bar.ok i{background:#2f9e44}.eng-bar.mid i{background:#f59f00}.eng-bar.bad i{background:#e03131}.eng-bar-n{font-size:16px}"
      + ".eng-bad{color:#a51111}.eng-good{color:#14532d;font-weight:700}"
      + "@media (max-width:560px){.eng-bar{width:50px}.eng-rep .eng-tbl{font-size:14px}}";
    document.head.appendChild(s);
  }
  function toReportEntries(games) {
    var A = authApi();
    var analyze = A && A.reports && A.reports.analyze;
    var out = [];
    (games || []).forEach(function (g) {
      if (!g) return;
      var already = !!(g.doc && (g.game || g.game === ""));
      var doc = already ? g.doc : g;
      var game = already ? (g.game || "") : (g.id || g.game || g.g || "");
      var n = +doc.n || 0;
      if (!n && analyze) {
        try { n = +((analyze(doc) || {}).n || 0); } catch (e) {}
      }
      if (!n && doc.items) {
        Object.keys(doc.items).forEach(function (k) { n += +((doc.items[k] || {}).n || 0); });
      }
      if (!n) return;
      out.push({
        game: game,
        name: (already ? g.name : "") || doc.nm || g.nm || "",
        doc: doc,
        uid: g.uid || doc.uid || ""
      });
    });
    return out;
  }
  function reportHtmlFor(uid, games, name) {
    ensureAuthReportCss();
    var A = authApi();
    var entries = toReportEntries(games);
    var reports = A && A.reports;
    if (reports && typeof reports.html === "function") {
      return reports.html(entries);
    }
    if (A && A.admin && typeof A.admin.reportHTML === "function") {
      return A.admin.reportHTML(entries);
    }
    return '<p class="eng-hint">עוד אין נתונים. הדוח מתמלא כשהתלמיד/ה משחק/ת כשהוא/היא מחובר/ת לחשבון.</p>';
  }
  function classEntriesFromRows(rows) {
    var list = [];
    (rows || []).forEach(function (r) {
      toReportEntries(r.games || r.agames || r.list || []).forEach(function (en) {
        en.uid = r.uid || en.uid;
        en.name = r.name || en.name;
        list.push(en);
      });
    });
    return list;
  }
  function classReportHtml(rows) {
    ensureAuthReportCss();
    var A = authApi();
    var list = classEntriesFromRows(rows);
    var names = {};
    (rows || []).forEach(function (r) { if (r && r.uid) names[r.uid] = r.name || r.displayName || r.username || r.uid; });
    if (A && A.admin && typeof A.admin.classHTML === "function") {
      return A.admin.classHTML(list, names);
    }
    return reportHtmlFor("", list);
  }
  function bindReportActions(host, title, entries, name) {
    ensureAuthReportCss();
    var A = authApi();
    var reports = A && A.reports;
    if (!host || !reports) return;
    var printBtn = host.querySelector("[data-r=print]");
    var csvBtn = host.querySelector("[data-r=csv]");
    if (printBtn) printBtn.onclick = function () {
      if (reports.print && reports.html) reports.print(title, reports.html(entries, { maxItems: 40, maxRecent: 40 }));
    };
    if (csvBtn) csvBtn.onclick = function () {
      if (reports.csvUser && reports.download) {
        var file = "englishia-" + String(name || "report").replace(/[\\\\/:*?\"<>|\\s]+/g, "-").slice(0, 40) + "-all.csv";
        reports.download(reports.csvUser(name, entries), file);
      }
    };
  }
  function reportToolbarAndBody(uid, games, name) {
    ensureAuthReportCss();
    var entries = toReportEntries(games);
    var body = reportHtmlFor(uid, entries, name);
    var html = '<div class="eng-rep-w" dir="rtl" lang="he"><div class="eng-row noprint report-actions">'
      + '<button type="button" class="btn sec" data-r="print">הדפסה</button>'
      + '<button type="button" class="btn sec" data-r="csv">קובץ CSV (אקסל)</button>'
      + "</div>" + body + "</div>";
    return { html: html, entries: entries };
  }

  function ensureGroupLinks(groups) {
    var m = mock();
    if (m) return Promise.resolve();
    var me = myUid();
    var writes = [];
    (groups || []).forEach(function (g) {
      if (!canManageGroup(g)) return;
      (g.memberUids || []).forEach(function (sid) {
        writes.push(createLinkSafe(sid, me, "", g.id));
      });
    });
    return Promise.all(writes).catch(function () { return null; });
  }


  function injectProfileJoin() {
    var boxes = document.querySelectorAll(".eng-box");
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      if (!(box.querySelector('[data-eng="name"]') && box.querySelector('[data-eng="out"]'))) continue;
      if (!box.classList.contains("eng-tr-profile-info")) box.classList.add("eng-tr-profile-info");
      if (!box.querySelector("[data-eng-my-reports]")) {
        var link = document.createElement("a");
        link.className = "eng-tr-item";
        link.setAttribute("data-eng-my-reports", "1");
        link.href = myReportsHref();
        link.textContent = "הדוחות שלי";
        box.appendChild(link);
      }
    }
  }

  function hookProfileJoin() {
    var A = authApi();
    if (A && typeof A.openProfile === "function" && !A.openProfile._engTrJoin) {
      var orig = A.openProfile;
      var wrapped = function () {
        var ret = orig.apply(this, arguments);
        setTimeout(injectProfileJoin, 0);
        setTimeout(injectProfileJoin, 50);
        return ret;
      };
      wrapped._engTrJoin = true;
      A.openProfile = wrapped;
    }
    injectProfileJoin();
  }


  function myReportsHref() {
    try {
      var sel = document.querySelector("script[src*='teacher-role.js']");
      if (sel && sel.src) return new URL("../games/reading-texts/reports.html", sel.src.replace(/[#?].*$/, "")).href;
    } catch (e) {}
    return "games/reading-texts/reports.html";
  }

  function adminBugsUrl(cat, reportId) {
    /* Relative to teacher-role.js (same folder layout as /demo/js/ → /demo/admin/).
       Never hard-code /Games/ or a host-absolute /demo/ root. */
    var base = "../admin/bugs.html";
    try {
      var sel = document.querySelector("script[src*='teacher-role.js']");
      if (sel && sel.src) base = new URL("../admin/bugs.html", sel.src.replace(/[#?].*$/, "")).href;
      else if (location.pathname && location.pathname.indexOf("/admin/") !== -1) base = "bugs.html";
      else if (location.pathname && location.pathname.indexOf("/demo/") !== -1) {
        base = location.pathname.slice(0, location.pathname.indexOf("/demo/") + 6) + "admin/bugs.html";
      }
    } catch (e) {}
    var q = [];
    if (cat) q.push("cat=" + encodeURIComponent(cat));
    if (reportId) q.push("id=" + encodeURIComponent(reportId));
    return base + (q.length ? ("?" + q.join("&")) : "");
  }
  /* 1.4.12: report lists, the teacher page and the admin page open in the in-page overlay so a live room is never left.
     If the overlay is not available the link keeps its normal behaviour. */
  function openPageInOverlay(kind, href, ev) {
    if (ev && (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1)) return false;
    var BR = global.EnglishiaBugReport;
    if (!(BR && typeof BR.openPage === "function")) return false;
    var ok = false;
    try { ok = !!BR.openPage(kind, href || undefined); } catch (e) { ok = false; }
    if (!ok) return false;
    if (ev) ev.preventDefault();
    closeLayer();
    closeAuthModals();
    return true;
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest("a.eng-tr-link");
    if (!a) return;
    openPageInOverlay("teacher", a.getAttribute("href"), ev);
  });
  function openReportsOverlayOrTab(cat, reportId) {
    var BR = global.EnglishiaBugReport;
    if (BR && typeof BR.openReports === "function") { try { if (BR.openReports(cat, reportId)) return; } catch (e) {} }
    try { global.open(adminBugsUrl(cat, reportId), "_blank", "noopener"); } catch (e) {}
  }
  function openTeacherRequestsList() {
    closeLayer();
    openReportsOverlayOrTab("teachers");
  }
  function bugReportSrc() {
    var sel = document.querySelector("script[src*='bug-report.js']") || document.querySelector("script[src*='teacher-role.js']");
    if (sel && sel.src) {
      try { return new URL("bug-report.js", sel.src.replace(/[#?].*$/, "")).href; } catch (e) {}
    }
    try {
      var p = location.pathname || "";
      var i = p.indexOf("/demo/");
      if (i !== -1) return p.slice(0, i + 6) + "js/bug-report.js";
    } catch (e) {}
    return "js/bug-report.js";
  }
  function whenBugReportReady(cb) {
    var BR = global.EnglishiaBugReport;
    if (BR && typeof BR.open === "function") { cb(BR); return; }
    function wait(n) {
      n = n || 0;
      var B = global.EnglishiaBugReport;
      if (B && typeof B.open === "function") { cb(B); return; }
      if (n > 40) return;
      setTimeout(function () { wait(n + 1); }, 50);
    }
    if (document.querySelector("script[src*='bug-report.js']")) { wait(0); return; }
    var s = document.createElement("script");
    s.src = bugReportSrc();
    s.onload = function () { wait(0); };
    (document.head || document.documentElement).appendChild(s);
  }
  function openBugsList(reportId) {
    closeLayer();
    closeAuthModals();
    openReportsOverlayOrTab("bugs", reportId);
  }
  function openBugsDialog() {
    closeLayer();
    closeAuthModals();
    whenBugReportReady(function (BR) {
      try { BR.open(); } catch (e) {}
    });
  }
  function openBugsTarget() {
    /* Kept as a compatibility alias. The menu uses openBugsList / openBugsDialog directly. */
    if (canSeeBugsList()) openBugsList();
    else openBugsDialog();
  }
  function openLeaderboardSafe() {
    var A = authApi();
    if (A && typeof A.openLeaderboard === "function") A.openLeaderboard();
  }
  function clickProfileAction(eng) {
    closeLayer();
    function tryClick() {
      var box = document.querySelector(".eng-box.eng-tr-profile-info") || document.querySelector(".eng-box");
      var btn = box && box.querySelector('[data-eng="' + eng + '"]');
      if (btn) { btn.click(); return true; }
      return false;
    }
    if (tryClick()) return true;
    var A = authApi();
    if (A && typeof A.openProfile === "function") A.openProfile();
    var n = 0, tmr = setInterval(function () {
      injectProfileJoin();
      if (tryClick() || ++n > 25) clearInterval(tmr);
    }, 40);
    return false;
  }
  function doLogout() {
    closeLayer();
    if (clickProfileAction("out")) return;
    var A = authApi();
    if (A && typeof A.logout === "function") {
      Promise.resolve(A.logout()).then(function () { if (A.close) A.close(); }).catch(function () {});
    }
  }
  function hookCountBridge() {
    if (hookCountBridge._on) return;
    hookCountBridge._on = true;
    function onCounts(payload) {
      payload = payload || {};
      if (payload.bugs != null) notifState.bugCount = Math.max(0, Math.floor(+payload.bugs || 0));
      loadNotifications(true).then(function () { setUnreadBadges(countUnread(notifState.items)); });
    }
    document.addEventListener("eng-br-counts", function (ev) { onCounts(ev && ev.detail); });
    var BR = global.EnglishiaBugReport;
    if (BR && typeof BR.onCounts === "function") {
      BR.onCounts(function (payload) { onCounts(payload); });
    }
    if (BR && typeof BR.refreshCount === "function") {
      try { BR.refreshCount(); } catch (e) {}
    }
    try {
      if (BR && typeof BR.openBugCount === "function") notifState.bugCount = Math.max(0, Math.floor(+BR.openBugCount() || 0));
    } catch (e2) {}
    setUnreadBadges(countUnread(notifState.items));
  }
  function derivedFromReports(list) {
    list = list || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i] || {};
      var open = r.status ? r.status === "open" : r.handled !== true;
      if (!open) continue;
      var teacher = r.type === "teacherSignup" || r.gameId === "teacher-signup";
      /* Bug reports belong only under «דיווחי תקלות», never in the inbox. */
      if (!teacher) continue;
      out.push({
        id: "derived-teacher-" + (r.id || i),
        type: "teacher_request",
        groupId: "",
        groupName: teacher ? "" : String(r.description || r.gameId || "").slice(0, 80),
        requestId: r.id || "",
        fromUid: r.uid || "",
        fromName: r.studentName || r.username || "",
        studentUid: r.uid || "",
        studentName: r.studentName || "",
        studentUsername: r.username || "",
        unread: true,
        derived: true,
        createdAt: r.createdAt || 0,
        body: teacher ? "" : String(r.description || "").slice(0, 160)
      });
    }
    return out;
  }
  function loadAdminDerivedItems() {
    if (!canSeeOwnerAlerts()) return Promise.resolve([]);
    var m = mock();
    if (m && m.bugReports) return Promise.resolve(derivedFromReports(m.bugReports));
    var BR = global.EnglishiaBugReport;
    if (BR && typeof BR.listReports === "function") {
      return BR.listReports().then(function (list) { return derivedFromReports(list || []); }).catch(function () { return []; });
    }
    return Promise.resolve([]);
  }

  function openJoinFromProfile() { closeAuthModals(); ensureShell(); openJoin(); }
  function openNotifsFromProfile() { closeAuthModals(); ensureShell(); openNotifications(); }


    var restoreStartedAt = Date.now();
    var AUTH_FALLBACK_MS = 3500;
    function rawAuthRestoring() {
      var A = authApi();
      try { return !!(A && A.restoring); } catch (e) { return false; }
    }
    function authRestoreTimedOut() {
      return (Date.now() - restoreStartedAt) >= AUTH_FALLBACK_MS;
    }
    /* For UI: treat a stuck restore as finished so the old «מתחבר...» header is never left up. */
    function isAuthRestoring() {
      if (authRestoreTimedOut()) return false;
      return rawAuthRestoring();
    }
    function afterAuthReady(force) {
      try {
        if (!force && isAuthRestoring()) return;
        injectCss144();
        ensureShell();
        refreshMenuItems();
        hookProfileJoin();
        hookCountBridge();
        try { document.documentElement.classList.add("eng-tr-menu-ready"); } catch (e) {}
        paintUserChip();
        syncAuthModalChrome();
      } catch (e) { try { console.warn("englishia teacher-role ready", e); } catch (e2) {} }
    }
    function start() {
    injectCss();
    hookRankDisplays();
    applyHostClass();
    paintBookIcons(document);
    var obsTimer = 0;
    var obs = new MutationObserver(function (muts) {
      /* Do not touch the DOM while Auth is still restoring the session
         (the header button shows «מתחבר...»). 1.4.4 injected the hamburger
         immediately and could fight renderMenus on iPhone. */
      if (isAuthRestoring()) return;
      /* ignore mutations that happen only inside our own slot */
      var outside = false;
      for (var mi = 0; mi < muts.length; mi++) {
        var t = muts[mi].target;
        if (!(t && t.closest && (t.closest(".eng-tr-slot") || t.closest(".eng-tr-admin-teachers") || t.closest("#eng-tr-shell") || t.id === "eng-tr-shell" || t.closest("#eng-tr-profile-join") || t.closest("#eng-br-root") || t.closest("#eng-login-gate")))) { outside = true; break; }
      }
      if (!outside) return;
      if (obsTimer) return;
      obsTimer = setTimeout(function () {
        obsTimer = 0;
        if (isAuthRestoring()) return;
        applyHostGates(document);
        paintMenuExtras();
        hookRankDisplays();
        paintBookIcons(document);
        injectAdminTeachers();
      }, 0);
    });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    else document.addEventListener("DOMContentLoaded", function () { obs.observe(document.body, { childList: true, subtree: true }); });
    if (!global.__engTrUserResize) {
      global.__engTrUserResize = true;
      window.addEventListener("resize", function () { try { paintUserChip(); } catch (e) {} });
    }
    document.addEventListener("click", function (ev) {
      var req = ev.target && ev.target.closest && ev.target.closest(".eng-tr-request");
      if (req) {
        ev.preventDefault();
        ev.stopPropagation();
        if (req.disabled) return;
        req.disabled = true;
        var label = req.querySelector("span") || req;
        requestTeacherAccess().then(function () {
          if (label) label.textContent = "הבקשה נשלחה. ממתינים לאישור.";
        }).catch(function (err) {
          req.disabled = false;
          alert((err && (err.heb || err.message)) || "השליחה נכשלה.");
        });
        return;
      }
      if (canHost()) return;
      var el = ev.target && ev.target.closest && ev.target.closest("button, a, label.chip, .chip, [data-teacher-host], [data-go], [data-act]");
      if (el && isHostControl(el) && (el.getAttribute("data-go") !== "join") && el.id !== "go-join") {
        ev.preventDefault(); ev.stopPropagation();
        return;
      }
    }, true);
    var A = authApi();
    function go() {
      try {
        /* Always put the shared shell up. Never wait on teacher-role Firestore
           reads, and never stay hidden just because Auth.restoring is stuck. */
        afterAuthReady(true);
        if (rawAuthRestoring() && !authRestoreTimedOut()) return;
        loadRole().then(function () {
          afterAuthReady(true);
          try { listenNotifications(); } catch (e) {}
        }, function () {
          afterAuthReady(true);
        }).catch(function (e) {
          try { console.warn("englishia teacher-role role", e); } catch (e2) {}
          afterAuthReady(true);
        });
      } catch (e) {
        try { console.warn("englishia teacher-role go", e); } catch (e2) {}
        try { afterAuthReady(true); } catch (e3) {}
      }
    }
    if (A && typeof A.ready === "function") {
      try { A.ready().then(go, go); } catch (e) { go(); }
      try { if (typeof A.onChange === "function") A.onChange(go); } catch (e2) {}
    } else {
      go();
    }
    [50, 200, 600, 1200, 2000, 3500, 6000, 10000].forEach(function (ms) {
      setTimeout(function () { try { applyHostClass(); go(); } catch (e) {} }, ms);
    });
    if (!global.__engTrPageshow) {
      global.__engTrPageshow = true;
      window.addEventListener("pageshow", function () { try { go(); syncAuthModalChrome(); } catch (e) {} });
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) try { go(); } catch (e) {}
      });
    }
  }

  var started = false;
  function boot() { if (started) return; started = true; try { start(); } catch (e) { console.warn("englishia teacher-role", e); } }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();


  function listAllGroups() {
    var m = mock();
    if (m && m.groups) return Promise.resolve((m.groups || []).slice());
    return fb().then(function (ctx) {
      if (!ctx) return [];
      var F = ctx.F;
      return F.getDocs(F.collection(ctx.db, "teacherGroups")).then(function (snap) {
        var out = [];
        snap.forEach(function (s) { var d = s.data() || {}; d.id = s.id; out.push(d); });
        return out;
      }).catch(function () { return loadGroups(); });
    }).catch(function () { return loadGroups(); });
  }

  function fmtWhen(at) {
    if (!at) return "";
    var d = at.toDate ? at.toDate() : (typeof at === "number" || typeof at === "string" ? new Date(at) : at);
    if (!d || isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" }).format(d);
    } catch (e) { return d.toLocaleString("he-IL"); }
  }
  function fmtSeconds(sec) {
    sec = Math.max(0, Math.floor(+sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h) return h + " שעות ו-" + m + " דקות";
    if (m) return m + " דקות";
    return sec ? sec + " שניות" : "אין זמן מחושב";
  }
  function gameTitleOf(g) {
    if (!g) return "משחק";
    return g.nm || g.g || g.id || "משחק";
  }
  function analyzeAnswers(games) {
    var A = authApi();
    var reports = A && A.reports;
    return (games || []).map(function (g) {
      var doc = g;
      var a = null;
      if (reports && typeof reports.analyze === "function") {
        try { a = reports.analyze(doc); } catch (e) { a = null; }
      }
      if (!a) a = { n: +g.n || 0, c: +g.c || 0, w: Math.max(0, (+g.n || 0) - (+g.c || 0)), acc: 0, topics: [], missed: [], recent: g.recent || [], struggles: [] };
      if (!a.acc && a.n) a.acc = Math.round((a.c / a.n) * 100);
      return { game: g, analysis: a, title: gameTitleOf(g) };
    });
  }
  function listStudentActivity(uid, groups, games) {
    var m = mock();
    var items = [];
    if (m && m.activity && m.activity[uid]) {
      (m.activity[uid] || []).forEach(function (it) { items.push(it); });
    }
    (games || []).forEach(function (g) {
      (g.recent || []).forEach(function (ev) {
        var when = ev.at || ev.t;
        var score = ev.s != null ? ev.s : "";
        var line = "שיחק/ה ב«" + gameTitleOf({ nm: ev.g || g.nm, g: ev.g || g.g, id: g.id }) + "»";
        if (ev.q) line += " · " + ev.q;
        if (ev.e != null && ev.e !== "") line += ev.e ? " (טעות)" : " (נכון)";
        if (score !== "") line += " · ניקוד " + score;
        items.push({ at: when, text: line, kind: "play" });
      });
      if (g.updatedAt && !(g.recent && g.recent.length)) {
        items.push({ at: g.updatedAt, text: "שיחק/ה ב«" + gameTitleOf(g) + "» · " + (+g.c || 0) + " נכונות מתוך " + (+g.n || 0), kind: "play" });
      }
    });
    function pushReq(req) {
      if (!req || req.studentUid !== uid) return;
      var gname = req.groupName || "קבוצה";
      var when = req.decidedAt || req.createdAt;
      if (req.status === "approved") {
        items.push({ at: when, text: "הצטרף/ה לקבוצה «" + gname + "»", kind: "join" });
      } else if (req.status === "declined") {
        items.push({ at: when, text: "בקשת הצטרפות לקבוצה «" + gname + "» נדחתה", kind: "join" });
      }
    }
    if (m && m.requests) {
      Object.keys(m.requests).forEach(function (id) { var r = m.requests[id]; r.id = r.id || id; pushReq(r); });
      items.sort(function (a, b) {
        var ta = a.at && a.at.toMillis ? a.at.toMillis() : +new Date(a.at || 0);
        var tb = b.at && b.at.toMillis ? b.at.toMillis() : +new Date(b.at || 0);
        return tb - ta;
      });
      return Promise.resolve(items);
    }
    return fb().then(function (ctx) {
      if (!ctx) return items;
      var F = ctx.F;
      var jobs = [];
      if (F.where && myUid()) {
        jobs.push(F.getDocs(F.query(F.collection(ctx.db, "groupJoinRequests"), F.where("teacherUids", "array-contains", myUid()))).catch(function () { return { forEach: function () {} }; }));
      }
      return Promise.all(jobs).then(function (rs) {
        (rs || []).forEach(function (snap) { snap.forEach(function (s) { var d = s.data() || {}; d.id = s.id; pushReq(d); }); });
        items.sort(function (a, b) {
          var ta = a.at && a.at.toMillis ? a.at.toMillis() : +new Date(a.at || 0);
          var tb = b.at && b.at.toMillis ? b.at.toMillis() : +new Date(b.at || 0);
          return tb - ta;
        });
        return items;
      });
    }).catch(function () { return items; });
  }
  function studentDetailHTML(card, rows, activity) {
    card = card || {};
    rows = rows || [];
    activity = activity || [];
    var name = card.displayName || card.username || card.uid || "תלמיד/ה";
    var html = '<div class="stu-detail" dir="rtl" lang="he">';
    html += "<h2>" + escapeAttr(name) + "</h2>";
    if (card.username) html += '<p class="hint">שם משתמש: ' + escapeAttr(card.username) + "</p>";
    html += '<div class="stu-stats">';
    html += '<div class="stat"><b>' + escapeAttr(String(card.total || 0)) + "</b><span>ניקוד כולל</span></div>";
    html += '<div class="stat"><b>' + escapeAttr(fmtSeconds(card.seconds || 0)) + "</b><span>זמן משחק</span></div>";
    html += '<div class="stat"><b>' + rows.length + "</b><span>משחקים</span></div>";
    html += "</div>";
    if (!rows.length) {
      html += "<p>עוד אין נתוני משחק לדוח.</p>";
    } else {
      html += "<h3>משחקים</h3><table class='stu-table'><thead><tr><th>משחק</th><th>תשובות</th><th>נכונות</th><th>דיוק</th></tr></thead><tbody>";
      rows.forEach(function (row) {
        var a = row.analysis || {};
        html += "<tr><td>" + escapeAttr(row.title) + "</td><td>" + (a.n || 0) + "</td><td>" + (a.c || 0) + "</td><td>" + (a.acc || 0) + "%</td></tr>";
      });
      html += "</tbody></table>";
      rows.forEach(function (row) {
        var a = row.analysis || {};
        html += "<h3>" + escapeAttr(row.title) + "</h3>";
        if (a.topics && a.topics.length) {
          html += "<h4>דיוק לפי נושא</h4><table class='stu-table'><thead><tr><th>נושא</th><th>דיוק</th><th>תשובות</th></tr></thead><tbody>";
          a.topics.forEach(function (tp) {
            html += "<tr><td>" + escapeAttr(tp.t || "") + "</td><td>" + (tp.acc || 0) + "%</td><td>" + (tp.n || 0) + "</td></tr>";
          });
          html += "</tbody></table>";
        }
        if (a.missed && a.missed.length) {
          html += "<h4>הפריטים שבהם הכי טעו</h4><ul class='missed'>";
          a.missed.slice(0, 12).forEach(function (ms) {
            var given = (ms.wrongs || []).map(function (w) { return w[0] + (w[1] > 1 ? " ×" + w[1] : ""); }).join(", ");
            html += "<li><div><strong>" + escapeAttr(ms.q || ms.key || "") + "</strong></div>";
            if (ms.e) html += "<div>התשובה הנכונה: <b>" + escapeAttr(ms.e) + "</b></div>";
            if (given) html += "<div>מה שענה/תה: " + escapeAttr(given) + "</div>";
            html += "<div class='hint'>" + (ms.w || 0) + " טעויות מתוך " + (ms.n || 0) + "</div></li>";
          });
          html += "</ul>";
        }
      });
    }
    html += "<h3>היסטוריית פעילות</h3>";
    if (!activity.length) html += "<p>אין עדיין רשומות פעילות.</p>";
    else {
      html += "<ul class='activity'>";
      activity.forEach(function (it) {
        html += "<li><span class='when'>" + escapeAttr(fmtWhen(it.at)) + "</span> " + escapeAttr(it.text || "") + "</li>";
      });
      html += "</ul>";
    }
    html += "</div>";
    return html;
  }
  function loadStudentDetail(uid) {
    return loadStudentReport(uid).then(function (games) {
      var rows = analyzeAnswers(games || []);
      return Promise.all([
        loadStudentCards([uid]),
        listStudentActivity(uid, null, games || [])
      ]).then(function (r) {
        var card = (r[0] && r[0][0]) || { uid: uid };
        var packed = reportToolbarAndBody(uid, games || [], (card.displayName || card.username || uid));
        return { uid: uid, card: card, games: games || [], rows: rows, entries: packed.entries, reportHtml: packed.html, activity: r[1] || [], html: studentDetailHTML(card, rows, r[1] || []) };
      });
    });
  }

  global.EnglishiaTeacher = {
    version: VERSION,
    TITLE: TITLE,
    ready: function () { return state.ready ? Promise.resolve(state) : new Promise(function (res) { var n = 0; var t = setInterval(function () { if (state.ready || ++n > 80) { clearInterval(t); res(state); } }, 50); }); },
    canHost: canHost,
    status: statusKey,
    statusLabel: statusLabel,
    isApprovedTeacher: function () { return !!state.approved; },
    isPendingTeacher: function () { return !!state.pending && !state.approved; },
    onChange: function (cb) { listeners.push(cb); },
    applyOwnerDecision: applyOwnerDecision,
    grantTeacher: grantTeacher,
    revokeTeacher: revokeTeacher,
    loadRoster: loadRoster,
    loadStudentCards: loadStudentCards,
    addStudent: addStudent,
    removeStudent: removeStudent,
    loadGroups: loadGroups,
    createGroup: createGroup,
    renameGroup: renameGroup,
    deleteGroup: deleteGroup,
    searchDirectory: searchDirectory,
    listDirectory: listDirectory,
    listApprovedTeacherUids: listApprovedTeacherUids,
    listManagerUids: listManagerUids,
    loadTeachersOf: loadTeachersOf,
    listApprovedTeachers: listApprovedTeachers,
    listAllApprovedTeachers: listAllApprovedTeachers,
    displayTeacherName: displayTeacherName,
    resolveTeacherNames: resolveTeacherNames,
    addCoTeacher: addCoTeacher,
    removeCoTeacher: removeCoTeacher,
    loadTeacherStatus: loadTeacherStatus,
    canManageGroup: canManageGroup,
    isGroupOwner: isGroupOwner,
    isCoTeacherOf: isCoTeacherOf,
    studentIdsInMyGroups: studentIdsInMyGroups,
    loadAnswersFor: loadAnswersFor,
    loadStudentReport: loadStudentReport,
    loadStudentDetail: loadStudentDetail,
    studentDetailHTML: studentDetailHTML,
    studentTitle: studentTitle,
    studentSub: studentSub,
    studentDisplayName: studentDisplayName,
    looksLikeUid: looksLikeUid,
    listAllGroups: listAllGroups,
    listStudentActivity: listStudentActivity,
    canOpenAdmin: canOpenAdmin,
    grantTeacher: grantTeacher,
    revokeTeacher: revokeTeacher,
    isOwnerUser: isOwnerUser,
    fmtWhen: fmtWhen,
    toReportEntries: toReportEntries,
    reportToolbarAndBody: reportToolbarAndBody,
    bindReportActions: bindReportActions,
    classEntriesFromRows: classEntriesFromRows,
    ensureAuthReportCss: ensureAuthReportCss,
    shortReportFromAnswers: shortReportFromAnswers,
    reportHtmlFor: reportHtmlFor,
    classReportHtml: classReportHtml,
    analyzeStudent: analyzeStudent,
    ensureGroupLinks: ensureGroupLinks,
    ensureJoinCode: ensureJoinCode,
    lookupJoinCode: lookupJoinCode,
    requestJoin: requestJoin,
    inviteStudent: inviteStudent,
    decideRequest: decideRequest,
    getRequest: getRequest,
    loadNotifications: loadNotifications,
    listenNotifications: listenNotifications,
    markNotificationsRead: markNotificationsRead,
    unreadCount: function () { return notifState.unread; },
    openMenu: openMenu,
    openJoin: openJoinFromProfile,
    openNotifications: openNotifsFromProfile,
    openSettings: function () { ensureShell(); openSettings(); },
    applySettings: applySettings,
    setUnreadBadges: setUnreadBadges,
    errHeb: errHeb,
    paintBookIcons: paintBookIcons,
    paintUserChip: paintUserChip,
    hookRankDisplays: hookRankDisplays,
    paintAdminUser: paintAdminUser,
    applyHostGates: applyHostGates,
    chipHtml: chipHtml,
    teacherPageHref: teacherPageHref,
    requestTeacherAccess: requestTeacherAccess,
    filterHomeButtons: function (btns) {
      if (canHost()) return btns;
      return (btns || []).filter(function (b) {
        var k = Array.isArray(b) ? b[0] : (b && b.key);
        return k === "join" || k === "go-join";
      });
    }
  };
})(window);

/* v1.4.7: load the shared dark-navy theme for the menus and dialogs (CSS only, no logic change). */
(function () {
  try {
    if (document.getElementById("eng-theme-css")) return;
    var s = document.querySelector("script[src*='teacher-role.js']");
    var base = s && s.src ? s.src.replace(/[^\/]*(\?.*)?$/, "") : "";
    if (!base) return;
    var l = document.createElement("link");
    l.id = "eng-theme-css"; l.rel = "stylesheet"; l.href = base + "englishia-theme.css?v=1.4.7";
    (document.head || document.documentElement).appendChild(l);
  } catch (e) {}
})();

/* v1.4.10: inside games and on the teacher/admin pages, nothing may sit under the shared header (hamburger + one name pill).
   The header stays fixed at the top right: hamburger at the edge, the pill to its left with a
   10px gap, a long name gets an ellipsis. Any game control, title or wordmark that would be
   painted under it is moved out of the way automatically, on every screen:
   - a top bar / HUD row that runs under the header gets right padding, so its buttons and
     title move left of the header (rows inside a scaled stage are padded in stage units);
     If the row has no room beside the header (it would overflow), the pill first shrinks to its
     icon only (html.eng-tr-compact; the name stays in its title/label) and the in-game language chip
     shows only its globe; if there is still no room
     the row is moved down instead;
   - a small floating layer (chip, HUD row) is moved down below the header with `translate`,
     and the screen under it gets the same top padding so nothing lands on a title;
   - anything else (a heading in normal flow) gets room with top padding on its screen.
   Runs on the games and on the teacher and admin pages; the home page (data-game="englishia")
   has its own header and is not touched. CSS + layout only, no game logic. Opt out: data-eng-tr-ignore. */
(function () {
  "use strict";
  try {
    var me = document.querySelector("script[src*='teacher-role.js']");
    var game = me && me.getAttribute("data-game");
    if (game === "englishia" || document.querySelector(".tr-spot")) return;   /* home has its own header */
    var GAP = 10;
    var css = document.createElement("style");
    css.id = "eng-tr-avoid-css";
    css.textContent =
      "html body #eng-tr-shell #eng-tr-header{gap:" + GAP + "px !important}"
      + "html body #eng-tr-shell #eng-tr-user{max-width:min(240px,calc(100vw - 150px)) !important}"
      + "@media (max-width:430px){html body #eng-tr-shell #eng-tr-user{max-width:min(170px,calc(100vw - 150px)) !important}}"
      + "html.eng-tr-compact body #eng-tr-shell #eng-tr-user{width:48px !important;min-width:48px !important;max-width:48px !important;padding:0 !important;justify-content:center !important}"
      + "html.eng-tr-compact body #eng-tr-shell #eng-tr-user .eng-tr-user-name{display:none !important}"
      + "html.eng-tr-compact body .el-lang.el-inline #el-lang-btn>span{display:none !important}"
      + "html body #eng-tr-shell #eng-tr-user .eng-tr-user-name{overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important;min-width:0 !important}";
    (document.head || document.documentElement).appendChild(css);

    var SKIP = "#eng-tr-shell,.eng-ov,#eng-login-gate,#eng-br-dlg,#eng-br-toast,#eng-br-btn,[data-eng-tr-ignore]";
    function vh() { return window.innerHeight || document.documentElement.clientHeight || 800; }
    function vw() { return window.innerWidth || document.documentElement.clientWidth || 400; }
    function headerRect() {
      if (document.documentElement.classList.contains("eng-tr-auth-open")) return null;
      var a = document.getElementById("eng-tr-ham"), u = document.getElementById("eng-tr-user");
      var rs = [a, u].filter(function (x) { return x && x.getBoundingClientRect().width > 1; }).map(function (x) { return x.getBoundingClientRect(); });
      if (!rs.length) return null;
      var r = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 };
      rs.forEach(function (q) { r.l = Math.min(r.l, q.left); r.t = Math.min(r.t, q.top); r.r = Math.max(r.r, q.right); r.b = Math.max(r.b, q.bottom); });
      return r;
    }
    function shown(el) {
      for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
        var s = getComputedStyle(e);
        if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return false;
      }
      return true;
    }
    function content(el) {
      if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|IMG|H1|H2|H3|LABEL)$/.test(el.tagName)) return true;
      if (el.getAttribute("role") === "button") return true;
      for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
      return false;
    }
    function hits(H) {
      var out = [], all = document.body ? document.body.getElementsByTagName("*") : [], W = vw(), VH = vh();
      for (var i = 0; i < all.length; i++) {
        var el = all[i], r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2 || r.top >= H.b || r.bottom <= H.t) continue;
        if (r.right <= H.l - GAP || r.left >= H.r) continue;
        if (r.width * r.height > W * VH * 0.25) continue;
        if (el.closest(SKIP) || !content(el) || !shown(el)) continue;
        out.push({ el: el, r: r });
      }
      return out;
    }
    function scaleOf(el) { var w = el.offsetWidth; var bw = el.getBoundingClientRect().width; return w && bw ? bw / w : 1; }
    function rowOf(el, H) {
      var W = vw(), VH = vh();
      for (var e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
        var r = e.getBoundingClientRect();
        if (r.width >= W * 0.5 && r.height <= VH * 0.35 && r.top < H.b && r.right > H.l) return e;
        if (r.height > VH * 0.35) return null;
      }
      return null;
    }
    function layerOf(el) {
      for (var e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
        var p = getComputedStyle(e).position;
        if (p === "fixed" || p === "absolute" || p === "sticky") return e.getBoundingClientRect().height <= vh() * 0.35 ? e : null;
      }
      return null;
    }
    function screenOf(el) {
      for (var e = el.parentElement; e && e !== document.body; e = e.parentElement) {
        var p = getComputedStyle(e).position;
        if ((p === "fixed" || p === "absolute") && e.getBoundingClientRect().height > vh() * 0.35) return e;
      }
      return document.body;
    }
    function bump(el, kind, px, cap) {
      var key = "__engTr_" + kind, cur = el[key] || 0, next = Math.min(cap, cur + px);
      if (next <= cur + 0.5) return false;
      el[key] = next;
      if (kind === "padR" || kind === "padT") {
        var prop = kind === "padR" ? "padding-right" : "padding-top";
        var bk = "__engTrBase_" + kind;
        if (el[bk] == null) el[bk] = parseFloat(getComputedStyle(el)[kind === "padR" ? "paddingRight" : "paddingTop"]) || 0;
        el.style.setProperty(prop, (el[bk] + next) + "px", "important");
      } else {
        el.style.setProperty("translate", "0 " + next + "px", "important");
      }
      el.setAttribute("data-eng-tr-moved", kind);
      return true;
    }
    function fits(row) {
      if (row.scrollWidth > row.clientWidth + 1) return false;
      var kids = row.getElementsByTagName("*"), W = vw();
      for (var i = 0; i < kids.length; i++) {
        var q = kids[i].getBoundingClientRect();
        if (q.width > 1 && (q.left < -1 || q.right > W + 1) && content(kids[i])) return false;
      }
      return true;
    }
    function unpad(row) {
      row.__engTr_padR = 0;
      row.style.setProperty("padding-right", (row.__engTrBase_padR || 0) + "px", "important");
      row.removeAttribute("data-eng-tr-moved");
    }
    function pass() {
      var H = headerRect();
      if (!H) return false;
      var list = hits(H), changed = false, done = [], hw = H.r - H.l + GAP;
      for (var i = 0; i < list.length; i++) {
        var h = list[i], needX = Math.ceil(h.r.right - (H.l - GAP));
        if (needX <= 0) continue;
        var row = rowOf(h.el, H);
        if (row && !row.__engTrNoRoom) {
          if (done.indexOf(row) >= 0) continue; done.push(row);
          var k = scaleOf(row) || 1;
          var h0 = row.getBoundingClientRect().height;
          if (bump(row, "padR", needX / k, (hw + 8) / k)) {
            var q = h.el.getBoundingClientRect();
            if (fits(row) && row.getBoundingClientRect().height <= h0 + 2 && q.right <= H.l - GAP + 2) { changed = true; continue; }
            unpad(row);
            var de = document.documentElement;
            if (!de.classList.contains("eng-tr-compact")) {
              /* no room beside the full pill (phones): the pill shows only its icon (the name stays in its
                 label and in the menu), then the row is tried again on the next pass */
              de.classList.add("eng-tr-compact");
              var u = document.getElementById("eng-tr-user");
              if (u && !u.getAttribute("aria-label")) u.setAttribute("aria-label", (u.textContent || "").trim());
              if (u && !u.getAttribute("title")) u.setAttribute("title", (u.textContent || "").trim());
              done.push(row); changed = true; return changed;
            }
            row.__engTrNoRoom = true;   /* still no room: move it down instead */
          } else continue;
        }
        var L = layerOf(h.el);
        if (L) {
          if (done.indexOf(L) >= 0) continue; done.push(L);
          var dy = Math.ceil(H.b + 6 - L.getBoundingClientRect().top);
          if (bump(L, "ty", dy, H.b + 12)) {
            changed = true;
            /* the content under the moved bar moves down with it, so the bar never lands on a title */
            var S2 = screenOf(L);
            if (done.indexOf(S2) < 0) { done.push(S2); bump(S2, "padT", dy, H.b + 12); }
          }
          continue;
        }
        var S = screenOf(h.el);
        if (done.indexOf(S) >= 0) continue; done.push(S);
        S.__engTrWhy = (h.el.id || h.el.className || h.el.tagName) + "";
        if (bump(S, "padT", Math.ceil(H.b + 6 - h.r.top), H.b + 12)) changed = true;
      }
      return changed;
    }
    var busy = false, timer = 0;
    function run() {
      timer = 0;
      if (busy) return;
      busy = true;
      try { for (var n = 0; n < 4 && pass(); n++) {} } catch (e) {}
      busy = false;
    }
    function soon(ms) { if (!timer) timer = setTimeout(run, ms == null ? 250 : ms); }
    if (window.EnglishiaTeacher) window.EnglishiaTeacher.avoidHeader = run;
    function start() {
      try {
        new MutationObserver(function () { soon(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "style"] });
      } catch (e) {}
      window.addEventListener("resize", function () { soon(120); });
      window.addEventListener("orientationchange", function () { soon(300); });
      [100, 400, 1000, 2000, 4000].forEach(function (ms) { setTimeout(run, ms); });
    }
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  } catch (e) {}
})();
