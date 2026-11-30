/* Englishia teacher-role 1.4.3
   Approved-teacher permissions (class/host mode, teacher page, אשר grants the role).
   Does not modify englishia-auth.js. Owner/managers always can host.
   Until Amir approves, a teacher registrant has regular player permissions only.
   The 'מורה' title reuses ranks/{uid}.customName (the same field Amir set manually).
*/
(function (global) {
  "use strict";
  var VERSION = "1.4.4.1";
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

  /* ---------- 1.4.4: hamburger, notifications, join codes, reports ---------- */
  var SHELL_ID = "eng-tr-shell";
  var LS_SOUND = "englishia-sound";
  var LS_TEXT = "englishia-text-size";
  var JOIN_ALPH = "ABCDEFGHJKLMNPQRTUVWXYZ23456789";
  var notifState = { items: [], unread: 0, unsub: null, listening: false };
  var shellReady = false;

  function injectCss144() {
    if (document.getElementById("eng-teacher-role-css-144")) return;
    var s = document.createElement("style");
    s.id = "eng-teacher-role-css-144";
    s.textContent =
      "#eng-tr-ham{position:fixed;top:max(10px,env(safe-area-inset-top,0px));right:max(10px,env(safe-area-inset-right,0px));z-index:2147481500;"
      + "width:48px;height:48px;padding:0;margin:0;border:0;border-radius:14px;cursor:pointer;"
      + "background:rgba(28,22,18,.94);color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.35);"
      + "display:flex;align-items:center;justify-content:center;overflow:visible !important;"
      + "-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none}"
      + "#eng-tr-ham:hover,#eng-tr-ham:focus-visible{background:#1c1612;outline:2px solid #ffd43b;outline-offset:2px}"
      + "#eng-tr-ham svg{width:28px;height:28px;display:block;pointer-events:none}"
      + "#eng-tr-ham .eng-br-count-badge,#eng-tr-menu .eng-br-count-badge{"
      + "position:absolute;top:-6px;left:-6px;right:auto;z-index:2;"
      + "min-width:22px;height:22px;padding:0 6px;border-radius:11px;"
      + "background:#ff3b30;color:#fff;-webkit-text-fill-color:#fff;"
      + "font:700 12px/18px -apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;"
      + "text-align:center;border:2px solid #1c1612;box-sizing:border-box;"
      + "pointer-events:none;display:none}"
      + "#eng-tr-ham .eng-br-count-badge.on,#eng-tr-menu .eng-br-count-badge.on{display:inline-block}"
      + "#eng-tr-menu .eng-tr-item-badge-wrap{position:relative;display:inline-flex;align-items:center;gap:10px}"
      + "#eng-tr-menu .eng-br-count-badge{top:-8px;left:auto;right:-18px}"
      + "#eng-tr-layer{position:fixed;inset:0;z-index:2147481600;display:none}"
      + "#eng-tr-layer.open{display:block}"
      + "#eng-tr-backdrop{position:absolute;inset:0;background:rgba(8,8,10,.55)}"
      + "#eng-tr-menu{position:absolute;top:0;right:0;bottom:0;width:min(360px,100%);background:#fffaf0;color:#1d1a16;"
      + "direction:rtl;font:700 22px/1.35 'Segoe UI','Noto Sans Hebrew',Arial,sans-serif;"
      + "padding:max(16px,env(safe-area-inset-top,0px)) 16px max(16px,env(safe-area-inset-bottom,0px));"
      + "box-shadow:-8px 0 24px rgba(0,0,0,.2);overflow:auto;display:flex;flex-direction:column;gap:8px}"
      + "#eng-tr-menu h2{margin:8px 0 12px;font-size:26px}"
      + "#eng-tr-menu .eng-tr-item,#eng-tr-menu a.eng-tr-item{display:flex;align-items:center;justify-content:flex-start;"
      + "min-height:52px;padding:12px 16px;border:0;border-radius:14px;background:#fff;color:#1d1a16;"
      + "font:800 20px/1.3 inherit;text-decoration:none;cursor:pointer;text-align:right;width:100%;box-sizing:border-box;"
      + "box-shadow:inset 0 0 0 2px #e6d8be}"
      + "#eng-tr-menu .eng-tr-item:hover,#eng-tr-menu a.eng-tr-item:hover{background:#fff3d6}"
      + "#eng-tr-menu .eng-tr-item[hidden],#eng-tr-menu a.eng-tr-item[hidden]{display:none !important}"
      + ".eng-tr-modal{position:absolute;inset:0;display:none;align-items:center;justify-content:center;"
      + "padding:max(12px,env(safe-area-inset-top,0px)) 12px max(12px,env(safe-area-inset-bottom,0px));direction:rtl}"
      + ".eng-tr-modal.open{display:flex}"
      + ".eng-tr-card{background:#fffaf0;color:#1d1a16;width:min(560px,100%);max-height:100%;overflow:auto;"
      + "border-radius:20px;padding:18px 16px 20px;box-shadow:0 12px 40px rgba(0,0,0,.25);"
      + "font:20px/1.45 'Segoe UI','Noto Sans Hebrew',Arial,sans-serif}"
      + ".eng-tr-card h2{margin:0 0 12px;font-size:26px}"
      + ".eng-tr-card .eng-tr-close{min-height:48px;padding:10px 16px;border:0;border-radius:14px;background:#1d1a16;color:#fff;font:800 18px inherit;cursor:pointer}"
      + ".eng-tr-card input[type=text],.eng-tr-card input[type=tel]{width:100%;box-sizing:border-box;min-height:52px;padding:10px 14px;border:3px solid #d9c9a8;border-radius:14px;font:800 22px inherit;text-align:center;letter-spacing:.12em}"
      + ".eng-tr-card .eng-tr-go{min-height:52px;width:100%;margin:10px 0;border:0;border-radius:14px;background:#ef8f1e;color:#fff;font:800 22px inherit;cursor:pointer;box-shadow:0 3px 0 #a85d0b}"
      + ".eng-tr-card .eng-tr-go:disabled{opacity:.6;cursor:not-allowed;box-shadow:none}"
      + ".eng-tr-nitem{border:2px solid #e6d8be;border-radius:16px;padding:12px 14px;margin:10px 0;background:#fff}"
      + ".eng-tr-nitem .who{font-weight:800;font-size:22px}"
      + ".eng-tr-nitem .meta{color:#5b5348;font-size:16px;margin-top:4px}"
      + ".eng-tr-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}"
      + ".eng-tr-actions button{flex:1;min-height:48px;border:0;border-radius:14px;font:800 18px inherit;cursor:pointer}"
      + ".eng-tr-ok{background:#165d12;color:#fff}"
      + ".eng-tr-no{background:#8a1c12;color:#fff}"
      + ".eng-tr-set row,.eng-tr-set .row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px 0;min-height:52px}"
      + ".eng-tr-set button.opt{min-height:48px;padding:8px 14px;border:2px solid #d9c9a8;border-radius:12px;background:#fff;font:800 18px inherit;cursor:pointer}"
      + ".eng-tr-set button.opt.on{background:#1d1a16;color:#fff;border-color:#1d1a16}"
      + ".topbar .bar-inner,body>header{padding-right:max(80px,env(safe-area-inset-right,0px))}"
      + "html.eng-text-large{font-size:120%}"
      + "html.eng-text-xl{font-size:140%}"
      + ".eng-tr-err{color:#8a1c12;font-weight:700;margin:8px 0}"
      + ".eng-tr-okmsg{color:#165d12;font-weight:700;margin:8px 0}"
      + ".eng-tr-short{margin-top:6px;font-size:16px;color:#5b5348;line-height:1.4}"
      + ".eng-tr-code{font:800 28px/1.2 ui-monospace,Menlo,monospace;letter-spacing:.16em;background:#fff3d6;border-radius:12px;padding:8px 12px;display:inline-block}";
    (document.head || document.documentElement).appendChild(s);
  }

  function formatNotifBadge(n) {
    n = Math.max(0, Math.floor(+n || 0));
    if (n <= 0) return "";
    if (n > 99) return "99+";
    return String(n);
  }

  function setUnreadBadges(n) {
    var text = formatNotifBadge(n);
    notifState.unread = text ? Math.max(0, Math.floor(+n || 0)) : 0;
    var ids = ["eng-tr-ham-badge", "eng-tr-notif-badge"];
    for (var i = 0; i < ids.length; i++) {
      var node = document.getElementById(ids[i]);
      if (!node) continue;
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
    try { if (A && A.isOwner) return true; } catch (e) {}
    try { if (A && typeof A.isAdmin === "boolean" && A.isAdmin) return true; } catch (e) {}
    return isStaff();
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

  function teacherHref() {
    try { return teacherPageHref(); } catch (e) { return "/demo/teacher/"; }
  }

  function adminHref() {
    return "/demo/admin/";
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
        '<button type="button" id="eng-tr-ham" aria-label="תפריט" aria-expanded="false" aria-haspopup="true">'
        + hamSvg()
        + '<span id="eng-tr-ham-badge" class="eng-br-count-badge" hidden></span>'
        + "</button>"
        + '<div id="eng-tr-layer" hidden>'
        + '<div id="eng-tr-backdrop"></div>'
        + '<nav id="eng-tr-menu" aria-label="תפריט">'
        + "<h2>תפריט</h2>"
        + '<button type="button" class="eng-tr-item" data-act="profile">הפרופיל שלי</button>'
        + '<button type="button" class="eng-tr-item" data-act="notifs"><span class="eng-tr-item-badge-wrap">התראות<span id="eng-tr-notif-badge" class="eng-br-count-badge" hidden></span></span></button>'
        + '<button type="button" class="eng-tr-item" data-act="join">הצטרפות לקבוצת לימוד</button>'
        + '<button type="button" class="eng-tr-item" data-act="settings">הגדרות</button>'
        + '<a class="eng-tr-item" data-act="teacher" data-teacher-host href="' + teacherHref() + '">דף המורה</a>'
        + '<a class="eng-tr-item" data-act="admin" href="' + adminHref() + '">ניהול</a>'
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
    refreshMenuItems();
    setUnreadBadges(notifState.unread);
    shellReady = true;
  }

  function refreshMenuItems() {
    var teacher = document.querySelector("#eng-tr-menu [data-act=teacher]");
    var admin = document.querySelector("#eng-tr-menu [data-act=admin]");
    if (teacher) teacher.hidden = !canHost();
    if (admin) admin.hidden = !isOwnerUser();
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

  function openPanel(name) {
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
    var t = ev.target && ev.target.closest && ev.target.closest("[data-act], #eng-tr-ham, #eng-tr-backdrop, .eng-tr-close, [data-nact], [data-set], [data-join-go]");
    if (!t) return;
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
      + '<button type="button" class="eng-tr-close">סגירה</button>';
  }

  function openJoin() {
    openPanel("join");
    var card = document.getElementById("eng-tr-join-card");
    if (!card) return;
    if (!signedInUser()) {
      card.innerHTML = "<h2>הצטרפות לקבוצת לימוד</h2><p>כדי להצטרף לקבוצה צריך להתחבר.</p><button type='button' class='eng-tr-close'>סגירה</button>";
      return;
    }
    card.innerHTML =
      "<h2>הצטרפות לקבוצת לימוד</h2>"
      + "<p>כתבו את קוד הקבוצה שקיבלתם מהמורה. ההצטרפות ממתינה לאישור המורה.</p>"
      + '<input type="text" id="eng-tr-join-code" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="קוד הקבוצה" aria-label="קוד הקבוצה">'
      + '<button type="button" class="eng-tr-go" data-join-go>שליחת בקשה</button>'
      + '<p class="eng-tr-err" id="eng-tr-join-err" hidden></p>'
      + '<p class="eng-tr-okmsg" id="eng-tr-join-ok" hidden></p>'
      + '<button type="button" class="eng-tr-close">סגירה</button>';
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
        }
        html += "</div>";
      }
    }
    html += '<button type="button" class="eng-tr-close">סגירה</button>';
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
    for (var i = 0; i < (items || []).length; i++) if (items[i] && items[i].unread) n++;
    return n;
  }

  function applyNotifItems(items) {
    items = items || [];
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

  function loadNotifications(force) {
    var m = mock();
    var uid = myUid();
    if (!uid || uid === "anon") {
      applyNotifItems([]);
      return Promise.resolve([]);
    }
    if (m) {
      var list = (m.notifications && m.notifications[uid]) ? m.notifications[uid].slice() : [];
      applyNotifItems(list);
      return Promise.resolve(list);
    }
    return fb().then(function (ctx) {
      var F = ctx.F;
      var col = F.collection(ctx.db, "notifications", uid, "items");
      return F.getDocs(col).then(function (snap) {
        var items = [];
        snap.forEach(function (doc) { items.push(mapNotifDoc(doc.id, doc.data() || {})); });
        items.sort(function (a, b) {
          var ta = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : +a.createdAt || 0;
          var tb = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : +b.createdAt || 0;
          return tb - ta;
        });
        applyNotifItems(items);
        return items;
      });
    }).catch(function () {
      return notifState.items || [];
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
        items.sort(function (a, b) {
          var ta = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : +a.createdAt || 0;
          var tb = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : +b.createdAt || 0;
          return tb - ta;
        });
        applyNotifItems(items);
      }, function () { loadNotifications(true); });
    }).catch(function () { return loadNotifications(true); });
  }

  function markNotificationsRead() {
    var items = notifState.items || [];
    var unread = items.filter(function (it) { return it && it.unread; });
    if (!unread.length) {
      setUnreadBadges(0);
      return Promise.resolve();
    }
    var m = mock();
    if (m) {
      for (var i = 0; i < items.length; i++) items[i].unread = false;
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
    return loadGroups().then(function (groups) {
      if (!allowedStudent(uid, groups)) return Promise.reject({ heb: "אין הרשאה לצפות בדוח של תלמיד זה." });
      return loadAnswersFor(uid);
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

  function reportHtmlFor(uid, games, name) {
    var A = authApi();
    var reports = A && A.reports;
    if (reports && typeof reports.html === "function") {
      try { return reports.html(games, { name: name || uid }); } catch (e) {}
    }
    if (A && A.admin && typeof A.admin.classHTML === "function") {
      try { return A.admin.classHTML([{ uid: uid, name: name, games: games }]); } catch (e) {}
    }
    var short = shortReportFromAnswers(games);
    var html = '<section dir="rtl" lang="he" style="font-size:22px;line-height:1.5"><h2>' + escapeAttr(name || "תלמיד") + "</h2><p>" + escapeAttr(short) + "</p>";
    (games || []).forEach(function (g) {
      html += "<h3>" + escapeAttr(g.nm || g.g || g.id || "משחק") + "</h3>";
      html += "<p>נקודות נכונות: " + (+g.c || 0) + " מתוך " + (+g.n || 0) + "</p>";
    });
    return html + "</section>";
  }

  function classReportHtml(rows) {
    var A = authApi();
    if (A && A.admin && typeof A.admin.classHTML === "function") {
      try { return A.admin.classHTML(rows); } catch (e) {}
    }
    var html = '<section dir="rtl" lang="he" style="font-size:22px;line-height:1.5"><h2>דוחות ביצועים</h2>';
    (rows || []).forEach(function (r) {
      html += "<h3>" + escapeAttr(r.name || r.uid) + "</h3><p>" + escapeAttr(shortReportFromAnswers(r.games || r.agames)) + "</p>";
    });
    return html + "</section>";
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
    var box = document.querySelector(".eng-box");
    if (!box) return;
    if (box.querySelector("#eng-tr-profile-join")) return;
    if (!(box.querySelector('[data-eng="name"]') && box.querySelector('[data-eng="out"]'))) return;
    var slot = document.createElement("div");
    slot.id = "eng-tr-profile-join";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "eng-btn";
    b.textContent = "הצטרפות לקבוצת לימוד";
    b.addEventListener("click", function () { openJoinFromProfile(); });
    slot.appendChild(b);
    var row = box.querySelector(".eng-row");
    if (row && row.parentNode) row.parentNode.insertBefore(slot, row);
    else box.appendChild(slot);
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

  function openJoinFromProfile() { ensureShell(); openJoin(); }
  function openNotifsFromProfile() { ensureShell(); openNotifications(); }


    function isAuthRestoring() {
      var A = authApi();
      try { return !!(A && A.restoring); } catch (e) { return false; }
    }
    function afterAuthReady() {
      if (isAuthRestoring()) return;
      injectCss144();
      ensureShell();
      refreshMenuItems();
      hookProfileJoin();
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
    function go() {
      if (isAuthRestoring()) return;
      afterAuthReady();
      loadRole().then(function () {
        afterAuthReady();
        listenNotifications();
      }, function () {
        afterAuthReady();
      });
    }
    if (A && typeof A.ready === "function") {
      A.ready().then(go, go);
      if (typeof A.onChange === "function") A.onChange(go);
    } else {
      go();
    }
    [50, 200, 600, 1200, 2000].forEach(function (ms) { setTimeout(function () { applyHostClass(); }, ms); });
  }

  var started = false;
  function boot() { if (started) return; started = true; try { start(); } catch (e) { console.warn("englishia teacher-role", e); } }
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
    studentIdsInMyGroups: studentIdsInMyGroups,
    loadAnswersFor: loadAnswersFor,
    loadStudentReport: loadStudentReport,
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
