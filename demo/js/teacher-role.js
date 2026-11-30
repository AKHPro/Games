/* Englishia teacher-role 1.4.3
   Approved-teacher permissions (class/host mode, teacher page, אשר grants the role).
   Does not modify englishia-auth.js. Owner/managers always can host.
   Until Amir approves, a teacher registrant has regular player permissions only.
   The 'מורה' title reuses ranks/{uid}.customName (the same field Amir set manually).
*/
(function (global) {
  "use strict";
  var VERSION = "1.4.3";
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
    var txt = (el.textContent || "").replace(/\s+/g, " ");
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

  function teacherPageHref() {
    try {
      var p = location.pathname || "";
      if (p.indexOf("/demo/") !== -1) {
        var root = p.slice(0, p.indexOf("/demo/") + 6);
        return root + "teacher/";
      }
    } catch (e) {}
    return "/demo/teacher/";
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
      if (asProfile && isAccountProfileBox(box) && !state.staff && !state.approved) {
        if (state.pending) {
          extra += '<p class="eng-tr-req-status">ההרשמה כמורה ממתינה לאישור.</p>';
        } else {
          extra += '<button type="button" class="eng-tr-request">' + svg("users") + "<span>" +
            (state.rejected ? "שליחה מחדש של בקשת מורה" : "בקש הרשאת מורה") + "</span></button>";
        }
      }
      if (asProfile && state.myTeachers && state.myTeachers.length) {
        extra += '<div class="eng-tr-teachers"><strong>המורים שלי</strong><ul>' +
          state.myTeachers.map(function (t) { return "<li>" + escapeHtml(t.name || t.uid) + "</li>"; }).join("") +
          "</ul></div>";
      }
      /* 1.3: write only when the content changes. Rewriting innerHTML on every
         body mutation re-triggered this observer forever and froze the page
         as soon as the profile / admin box opened. */
      var next = html + (canHost() ? link : "") + extra;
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

  function fb() {
    return import(FB_SDK + "firebase-app.js").then(function (appM) {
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
        return { F: F, db: db, app: app };
      });
    });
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
      emit();
      return Promise.resolve(state);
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
        state.myTeachers = links.map(function (x) { return { uid: x.uid, name: x.name || "" }; });
        state.ready = true;
        applyHostClass(); paintMenuExtras();
        syncDirectory(ctx, u);
        if (state.pending) ensurePendingRequest(ctx, u);
        injectAdminTeachers();
        emit();
        return state;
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
      var writes = [
        F.setDoc(F.doc(db, "teachers", uid), {
          name: String(name || "").slice(0, 20),
          grantedBy: me,
          grantedAt: F.serverTimestamp()
        })
      ];
      return F.getDoc(reqRef).then(function (s) {
        var prev = (s && s.exists && s.exists()) ? (s.data() || {}) : {};
        writes.push(F.setDoc(reqRef, {
          status: "approved",
          requestedAt: prev.requestedAt || F.serverTimestamp(),
          name: prev.name || String(name || "").slice(0, 20),
          decidedAt: F.serverTimestamp(),
          decidedBy: me
        }, { merge: true }));
        return Promise.all(writes);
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
          F.getDoc(F.doc(db, "gstats", "all", "players", uid)).catch(function () { return null; })
        ]).then(function (r) {
          var dir = r[0] && r[0].exists && r[0].exists() ? r[0].data() : {};
          var rank = r[1] && r[1].exists && r[1].exists() ? r[1].data() : {};
          var gs = r[2] && r[2].exists && r[2].exists() ? r[2].data() : {};
          var total = rank.total != null ? Number(rank.total) : (gs.t != null ? Number(gs.t) : 0);
          var title = (rank.customName || "").trim();
          return {
            uid: uid,
            displayName: dir.displayName || gs.name || "",
            username: dir.username || "",
            total: total,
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
      var payload = {
        ownerUid: teacherUid,
        name: name,
        memberUids: [],
        coTeacherUids: [],
        createdAt: F.serverTimestamp(),
        updatedAt: F.serverTimestamp()
      };
      return F.setDoc(ref, payload).catch(function (e) {
        if (!isPermDenied(e)) return Promise.reject(e);
        var fallback = {
          ownerUid: teacherUid,
          name: name,
          memberUids: [],
          createdAt: F.serverTimestamp(),
          updatedAt: F.serverTimestamp()
        };
        return F.setDoc(ref, fallback);
      }).then(function () { return { id: ref.id, name: name, memberUids: [], coTeacherUids: [], ownerUid: teacherUid }; });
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

  function dirEntry(uid, d) {
    d = d || {};
    return {
      uid: uid,
      displayName: String(d.displayName || d.name || "").slice(0, 20),
      username: String(d.username || "").slice(0, 15)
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
          return sortDir(out);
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

  function start() {
    injectCss();
    hookRankDisplays();
    applyHostClass();
    paintBookIcons(document);
    var obsTimer = 0;
    var obs = new MutationObserver(function (muts) {
      /* ignore mutations that happen only inside our own slot */
      var outside = false;
      for (var mi = 0; mi < muts.length; mi++) {
        var t = muts[mi].target;
        if (!(t && t.closest && (t.closest(".eng-tr-slot") || t.closest(".eng-tr-admin-teachers")))) { outside = true; break; }
      }
      if (!outside) return;
      if (obsTimer) return;
      obsTimer = setTimeout(function () {
        obsTimer = 0;
        applyHostGates(document);
        paintMenuExtras();
        hookRankDisplays();
        paintBookIcons(document);
        injectAdminTeachers();
      }, 0);
    });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    else document.addEventListener("DOMContentLoaded", function () { obs.observe(document.body, { childList: true, subtree: true }); });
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
      var el = ev.target;
      while (el && el !== document) {
        if (isHostControl(el) && (el.getAttribute("data-go") !== "join") && el.id !== "go-join") {
          ev.preventDefault(); ev.stopPropagation();
          return;
        }
        el = el.parentNode;
      }
    }, true);
    var A = authApi();
    function go() { loadRole(); }
    if (A && typeof A.ready === "function") {
      A.ready().then(go, go);
      if (typeof A.onChange === "function") A.onChange(go);
    } else {
      go();
    }
    [50, 200, 600, 1200, 2000].forEach(function (ms) { setTimeout(function () { applyHostClass(); }, ms); });
  }

  var started = false;
  function boot() { if (started) return; started = true; start(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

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
    addCoTeacher: addCoTeacher,
    removeCoTeacher: removeCoTeacher,
    loadTeacherStatus: loadTeacherStatus,
    canManageGroup: canManageGroup,
    isGroupOwner: isGroupOwner,
    isCoTeacherOf: isCoTeacherOf,
    errHeb: errHeb,
    paintBookIcons: paintBookIcons,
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
