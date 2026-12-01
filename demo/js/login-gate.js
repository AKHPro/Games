/* Englishia login gate 1.1.3 — demo only.
   Students who open a game from Englishia must sign in or register first.
   Invite / QR / room-code joins stay open without an account, but a name is required
   by each game's existing join form (this file also exposes cleanName / requireName).
   Anonymous Auth (used by the bug-report button on a separate Firebase app) does
   not count as signed in. Owner and managers pass because they have a real account.
   Does not modify englishia-auth.js. Reuses EnglishiaAuth.login / register and the
   same Hebrew field labels, large type, and colors as the 12.9 login box.
   Include:  <script src="../js/login-gate.js?v=1.1.3" data-game="word-race"></script>
*/
(function (global) {
  "use strict";
  if (global.EnglishiaLoginGate && global.EnglishiaLoginGate.version) return;

  var VERSION = "1.1.4";
  var FB_SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var script = document.currentScript;
  var AUTH_WAIT_MS = 12000;
  var PENDING_MS = 8000;
  var BUSY_MS = 8000;
  var AUTOFILL_MS = 80;

  var GAME_TITLES = {
    "mila-quest": "מילה קווסט",
    "grammar-maze": "מבוך הדקדוק",
    "word-detective": "בלש המילים",
    "word-race": "מירוץ המילים",
    "word-blast": "פיצוץ מילים",
    "sentence-sprint": "ספרינט המשפטים"
  };
  var HAS_ROOM = {
    "word-race": 1,
    "word-blast": 1,
    "sentence-sprint": 1,
    "word-detective": 1,
    "grammar-maze": 1
  };

  /* Capture invite params immediately, before a game strips ?code= / ?room= / ?duel= from the bar. */
  var INVITE = readInvite(location.search);

  var gameId = detectGame();
  var hubMode = !!(script && script.getAttribute("data-mode") === "hub");
  var released = false;
  var mode = "login";
  var boxEl = null;
  var pending = true;
  var lastRole = "";
  var submitBusy = false, submitBusyStarted = 0;
  var busyTimer = null;
  var goDefaultHtml = "";
  var submitGen = 0;

  function detectGame() {
    var fromAttr = script && script.getAttribute("data-game");
    if (fromAttr) return fromAttr;
    var p = (location.pathname || "").replace(/\/index\.html$/, "/").toLowerCase();
    var ids = Object.keys(GAME_TITLES);
    for (var i = 0; i < ids.length; i++) {
      if (p.indexOf("/" + ids[i] + "/") !== -1) return ids[i];
    }
    return "";
  }

  function readInvite(search) {
    var p;
    try { p = new URLSearchParams(search || ""); }
    catch (e) { return { yes: false, param: "", value: "" }; }
    var code = String(p.get("code") || "").replace(/\D/g, "").slice(0, 6);
    var room = String(p.get("room") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    var duel = String(p.get("duel") || "").replace(/\D/g, "").slice(0, 6);
    if (code.length >= 4) return { yes: true, param: "code", value: code };
    if (duel.length >= 4) return { yes: true, param: "duel", value: duel };
    if (room.length >= 4) return { yes: true, param: "room", value: room };
    return { yes: false, param: "", value: "" };
  }

  function parseTypedCode(raw, game) {
    var s = String(raw || "").trim();
    game = game || gameId;
    if (game === "grammar-maze") {
      var digits = s.replace(/\D/g, "");
      if (digits.length === 6) return { param: "duel", value: digits };
      var room = s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
      if (room.length >= 4) return { param: "room", value: room };
      return null;
    }
    if (game === "word-detective") {
      var r = s.replace(/\D/g, "").slice(0, 5);
      return r.length >= 4 ? { param: "room", value: r } : null;
    }
    var c = s.replace(/\D/g, "").slice(0, 6);
    return c.length === 6 ? { param: "code", value: c } : null;
  }

  function cleanName(s, maxLen) {
    var n = maxLen > 0 ? maxLen : 16;
    return String(s == null ? "" : s)
      .replace(/[<>&"'`\\\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, n);
  }

  function requireName(s, maxLen) {
    var name = cleanName(s, maxLen);
    if (!name) return { ok: false, name: "", error: "כתבו שם" };
    return { ok: true, name: name, error: "" };
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* Back to the Englishia hub. Derived from this script's URL (demo/js/…) or /demo/ in the path.
     Never hard-codes the official games folder path. */
  function hubUrl() {
    var p = location.pathname || "/";
    var i = p.indexOf("/demo/");
    if (i !== -1) return p.slice(0, i + 6);
    if (script && script.src) {
      try { return new URL("..", script.src).href; } catch (e) {}
    }
    return "../";
  }

  function ico(name) {
    var p = {
      user: '<circle cx="12" cy="8" r="3.3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 19.2c.4-3.2 3.2-5.2 7-5.2s6.6 2 7 5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      lock: '<rect x="6" y="11" width="12" height="9" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 11V8.2a3.5 3.5 0 0 1 7 0V11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="15.5" r="1.1" fill="currentColor"/>',
      home: '<path d="M3 11l9-7 9 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 10v10h14V10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      hash: '<path d="M10 4 8 20M16 4l-2 16M5 9h14M4 15h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      key: '<circle cx="9" cy="14" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.5 12.5 20 5M17 5h3v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
      teacher: '<path d="M4 19V7l8-4 8 4v12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 19v-6M8 13v6M16 13v6M4 19h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    };
    return '<svg class="lg-ico" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (p[name] || "") + "</svg>";
  }

  function injectCSS() {
    if (document.getElementById("eng-login-gate-css")) return;
    var s = document.createElement("style");
    s.id = "eng-login-gate-css";
    s.textContent =
      "html.eng-gate-pending,html.eng-gate-on{overflow:hidden !important}" +
      "html.eng-gate-pending::before{content:'';position:fixed;inset:0;z-index:2147482499;background:rgba(10,14,24,.72)}" +
      /* Hide the auth box's 'play as guest' and close while the gate is up, in case the account menu opens. */
      "html.eng-gate-on .eng-ov [data-eng='guest'],html.eng-gate-on .eng-ov [data-eng='close']{display:none !important}" +
      "#eng-login-gate{position:fixed;inset:0;z-index:2147482500;background:rgba(10,14,24,.78);" +
      "display:flex;align-items:center;justify-content:center;padding:16px;" +
      "direction:rtl;font-family:'Segoe UI',Arial,'Noto Sans Hebrew',sans-serif;" +
      "box-sizing:border-box;-webkit-overflow-scrolling:touch}" +
      "#eng-login-gate .lg-box{background:#fffaf0;color:#1d1a16;border-radius:24px;max-width:640px;width:100%;" +
      "max-height:calc(100vh - 32px);overflow:auto;padding:24px 26px;box-shadow:0 18px 60px rgba(0,0,0,.45);" +
      "font-size:22px;line-height:1.45;text-align:right;position:relative}" +
      "#eng-login-gate h2{margin:0 0 12px;font-size:30px;text-align:center;color:#1d1a16;display:flex;" +
      "align-items:center;justify-content:center;gap:.4em;font-family:inherit}" +
      "#eng-login-gate .lg-hint{font-size:18px;font-weight:500;color:#5b5348;margin:2px 0 0;text-align:center}" +
      "#eng-login-gate label{display:block;font-weight:700;margin:12px 0 4px}" +
      "#eng-login-gate .lg-field-hint{font-size:18px;font-weight:500;color:#5b5348;margin:2px 0 0;text-align:right}" +
      "#eng-login-gate input[type=text],#eng-login-gate input[type=password],#eng-login-gate input:not([type]){" +
      "width:100%;box-sizing:border-box;font-size:24px;padding:12px 14px;border:3px solid #d9c9a8;" +
      "border-radius:14px;background:#fff;color:#111;direction:rtl;-webkit-text-fill-color:#111}" +
      "#eng-login-gate input:focus{outline:none;border-color:#ef8f1e}" +
      "#eng-login-gate .lg-btn{font:700 22px/1.2 'Segoe UI',Arial,sans-serif;min-height:56px;padding:12px 22px;" +
      "border:0;border-radius:16px;background:#ef8f1e;color:#fff;cursor:pointer;box-shadow:0 4px 0 #a85d0b;" +
      "margin:6px 0 6px 8px;display:inline-flex;align-items:center;justify-content:center;gap:.4em}" +
      "#eng-login-gate .lg-btn:active{transform:translateY(2px);box-shadow:0 2px 0 #a85d0b}" +
      "#eng-login-gate .lg-btn.sec{background:#e8dcc4;color:#2b2418;box-shadow:0 4px 0 #b9a782}" +
      "#eng-login-gate .lg-btn.green{background:#2f9e44;box-shadow:0 4px 0 #1b6b2b}" +
      "#eng-login-gate .lg-btn[disabled]{opacity:.55;cursor:wait}#eng-login-gate .lg-login-actions{width:100%;margin-top:12px}#eng-login-gate #lg-go{width:100%;margin-left:0;box-sizing:border-box}#eng-login-gate #lg-go.lg-busy{opacity:.85}" +
      "#eng-login-gate .lg-tabs{display:flex;gap:8px;margin:14px 0 8px}" +
      "#eng-login-gate .lg-tabs .lg-btn{flex:1;margin:0}" +
      "#eng-login-gate .lg-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:12px}" +
      "#eng-login-gate .lg-err{background:#ffe1dc;color:#8a1c12;border-radius:12px;padding:10px 14px;margin-top:12px;font-weight:700}" +
      "#eng-login-gate .lg-ok{background:#ddf5e1;color:#14532d;border-radius:12px;padding:10px 14px;margin-top:12px;font-weight:700}" +
      "#eng-login-gate .lg-remember,#eng-login-gate .lg-show{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px;margin:14px 0 2px;cursor:pointer}" +
      "#eng-login-gate .lg-remember input,#eng-login-gate .lg-show input{width:26px;height:26px;flex:none;margin:0}" +
      "#eng-login-gate .lg-code{margin-top:18px;padding-top:16px;border-top:2px solid #eadcbf}" +
      "#eng-login-gate .lg-code h3{margin:0 0 6px;font-size:22px;display:flex;align-items:center;gap:.4em}" +
      "#eng-login-gate .lg-back{margin-top:16px;width:100%;margin-left:0;text-decoration:none;color:inherit;box-sizing:border-box}#eng-login-gate .lg-topback{display:inline-flex;align-items:center;gap:.35em;font:700 18px/1.2 'Segoe UI',Arial,sans-serif;color:#2b2418;text-decoration:none;margin:0 0 10px}#eng-login-gate .lg-topback:hover,#eng-login-gate .lg-topback:focus{color:#a85d0b}" +
      "#eng-login-gate .lg-ico{width:1.15em;height:1.15em;display:inline-block;vertical-align:-.2em;flex:none}#eng-login-gate .lg-role,.eng-box .lg-role{display:flex;gap:8px;margin:12px 0 4px}#eng-login-gate .lg-role-legend,.eng-box .lg-role-legend{font-weight:700;margin:14px 0 4px}#eng-login-gate .lg-role label,.eng-box .lg-role label{display:flex;flex:1;align-items:center;justify-content:center;gap:8px;margin:0;padding:12px 10px;border:3px solid #d9c9a8;border-radius:14px;cursor:pointer;font-weight:700;background:#fff}#eng-login-gate .lg-role input,.eng-box .lg-role input{width:22px;height:22px;flex:none;margin:0}#eng-login-gate .lg-role label.lg-on,.eng-box .lg-role label.lg-on{border-color:#ef8f1e;background:#fff6e8}" +
      "@media (max-width:560px){#eng-login-gate{padding:8px}#eng-login-gate .lg-box{padding:16px 12px;font-size:18px}" +
      "#eng-login-gate h2{font-size:22px}#eng-login-gate .lg-btn{font-size:17px;min-height:48px;padding:10px 14px}}";
    (document.head || document.documentElement).appendChild(s);
  }

  function markPending() {
    document.documentElement.classList.add("eng-gate-pending");
    document.documentElement.classList.remove("eng-gate-ok", "eng-gate-on");
  }

  function release() {
    if (released) return;
    released = true;
    pending = false;
    document.documentElement.classList.remove("eng-gate-pending", "eng-gate-on");
    document.documentElement.classList.add("eng-gate-ok");
    var el = document.getElementById("eng-login-gate");
    if (el) el.remove();
    boxEl = null;
  }

  function getMainAuthUser() {
    if (global.__ENG_GATE_MOCK_FB_USER !== undefined) {
      return Promise.resolve(global.__ENG_GATE_MOCK_FB_USER);
    }
    if (global.EnglishiaLoginGate && Object.prototype.hasOwnProperty.call(global.EnglishiaLoginGate, "_mockFirebaseUser")) {
      return Promise.resolve(global.EnglishiaLoginGate._mockFirebaseUser);
    }
    // Do not call getAuth() here. If this runs before EnglishiaAuth.initializeAuth,
    // getAuth() initializes Auth with the default iframe resolver, and a later
    // Capacitor sign-in can hang after a successful password check.
    if (global.EnglishiaAuth && EnglishiaAuth.user && EnglishiaAuth.user.uid) {
      return Promise.resolve(EnglishiaAuth.user);
    }
    return Promise.resolve(null);
  }

  /* A real Englishia account — not missing, and not an Anonymous Auth guest. */
  function isRealAccount(fbUser) {
    var Auth = global.EnglishiaAuth;
    if (fbUser && fbUser.isAnonymous) return false;
    if (Auth && (Auth.isOwner || Auth.isAdmin)) return !!(fbUser && !fbUser.isAnonymous);
    if (fbUser && !fbUser.isAnonymous) return true;
    return false;
  }

  function authScriptUrl() {
    try {
      var scripts = document.getElementsByTagName("script");
      for (var i = 0; i < scripts.length; i++) {
        var s = scripts[i].getAttribute("src") || "";
        if (/login-gate\.js(\?|$)/.test(s)) {
          return s.replace(/login-gate\.js(\?[^/]*)?$/, "englishia-auth.js$1");
        }
      }
    } catch (e) {}
    return "";
  }
  function ensureAuthLibrary() {
    if (global.EnglishiaAuth) return Promise.resolve();
    if (ensureAuthLibrary._p) return ensureAuthLibrary._p;
    var src = authScriptUrl();
    if (!src) return Promise.resolve();
    ensureAuthLibrary._p = new Promise(function (resolve) {
      function done(ok) {
        if (!ok) ensureAuthLibrary._p = null;
        resolve();
      }
      var existing = null;
      var scripts = document.getElementsByTagName("script");
      for (var i = 0; i < scripts.length; i++) {
        if ((scripts[i].getAttribute("src") || "") === src) { existing = scripts[i]; break; }
      }
      if (existing) {
        if (global.EnglishiaAuth) { done(true); return; }
        existing.addEventListener("load", function () { done(!!global.EnglishiaAuth); });
        existing.addEventListener("error", function () { done(false); });
        return;
      }
      var el = document.createElement("script");
      el.src = src;
      el.onload = function () { done(!!global.EnglishiaAuth); };
      el.onerror = function () { done(false); };
      (document.head || document.body || document.documentElement).appendChild(el);
    });
    return ensureAuthLibrary._p;
  }

  function waitForAuth() {
    return ensureAuthLibrary().then(function () {
      return new Promise(function (resolve) {
        var started = Date.now();
        function tick() {
          if (global.EnglishiaAuth && EnglishiaAuth.ready) {
            var p = EnglishiaAuth.ready();
            if (p && typeof p.then === "function") p.then(function () { resolve(true); }, function () { resolve(false); });
            else resolve(true);
            return;
          }
          if (Date.now() - started >= AUTH_WAIT_MS) { resolve(false); return; }
          setTimeout(tick, 50);
        }
        tick();
      });
    });
  }

  function showMsg(text, ok) {
    if (!boxEl) return;
    var m = boxEl.querySelector(".lg-msg");
    if (!m) { m = document.createElement("div"); boxEl.appendChild(m); }
    m.className = "lg-msg " + (ok ? "lg-ok" : "lg-err");
    m.textContent = text;
  }

  /* Same Hebrew map as englishia-auth.js authError / errText. */
  function authError(e) {
    var c = (e && e.code) || "";
    if (!c) {
      var raw = (e && e.message) || (typeof e === "string" ? e : "") || "";
      var m = /auth\/[a-z0-9-]+/i.exec(raw);
      if (m) c = m[0].toLowerCase();
    }
    if (c === "auth/email-already-in-use") return "שם המשתמש הזה כבר תפוס. נסו שם אחר.";
    if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found" || c === "auth/invalid-email")
      return "שם המשתמש או הסיסמה לא נכונים.";
    if (c === "auth/weak-password" || c === "auth/password-does-not-meet-requirements") return "הסיסמה קצרה מדי. צריך לפחות 6 תווים.";
    if (c === "auth/too-many-requests") return "יותר מדי ניסיונות. חכו כמה דקות ונסו שוב.";
    if (c === "auth/network-request-failed") return "אין חיבור לאינטרנט. בדקו את החיבור ונסו שוב.";
    if (c === "auth/requires-recent-login") return "צריך להתחבר מחדש ואז לנסות שוב.";
    if (c === "auth/popup-blocked") return "הדפדפן חסם את החלון. אפשרו חלונות קופצים ונסו שוב.";
    if (c === "auth/popup-closed-by-user") return "החלון נסגר לפני האישור.";
    if (e && e.message === "not-configured") return "החשבונות עוד לא מוכנים. אפשר לשחק כאורחים.";
    return "משהו השתבש. נסו שוב. (" + (c || (e && e.message) || "error") + ")";
  }
  function errText(e) { return (e && e.heb) || authError(e); }

  var AUTH_RETRY_MSG = "ההתחברות לא עלתה בזמן. נסו שוב, או חזרו לאינגלישיה.";

  function showAuthWaitError() {
    if (!boxEl) return;
    showMsg(AUTH_RETRY_MSG);
    var row = boxEl.querySelector("#lg-auth-retry-row");
    if (!row) {
      row = document.createElement("div");
      row.id = "lg-auth-retry-row";
      row.className = "lg-row";
      var b = document.createElement("button");
      b.type = "button";
      b.id = "lg-auth-retry";
      b.className = "lg-btn sec";
      b.textContent = "נסו שוב";
      row.appendChild(b);
      var msg = boxEl.querySelector(".lg-msg");
      if (msg && msg.parentNode) msg.parentNode.insertBefore(row, msg.nextSibling);
      else boxEl.appendChild(row);
    }
    var btn = row.querySelector("#lg-auth-retry");
    if (btn) {
      btn.disabled = false;
      btn.onclick = function () {
        btn.disabled = true;
        showMsg("בודקים שוב את ההתחברות…", true);
        ensureAuthLibrary._p = null;
        ensureAuthLibrary().then(function () { return waitForAuth(); }).then(function () {
          btn.disabled = false;
          if (global.EnglishiaAuth && EnglishiaAuth.login) {
            wrapRegister();
            observeAuthBox();
            var retryRow = boxEl && boxEl.querySelector("#lg-auth-retry-row");
            if (retryRow) retryRow.remove();
            showMsg("מערכת ההתחברות מוכנה. אפשר להיכנס.", true);
            decide();
          } else {
            showAuthWaitError();
          }
        });
      };
    }
  }

  function showTimeoutGate() {
    if (released) return;
    function show() {
      if (released) return;
      document.documentElement.classList.remove("eng-gate-pending");
      if (!boxEl) renderForm();
      else document.documentElement.classList.add("eng-gate-on");
      if (!(global.EnglishiaAuth && EnglishiaAuth.login)) showAuthWaitError();
    }
    if (document.body) show();
    else document.addEventListener("DOMContentLoaded", show);
  }

  function retryAuthInBackground() {
    if (released) return;
    if (global.EnglishiaAuth && EnglishiaAuth.login) {
      wrapRegister();
      observeAuthBox();
      if (boxEl) {
        var row = boxEl.querySelector("#lg-auth-retry-row");
        if (row) {
          row.remove();
          var msg = boxEl.querySelector(".lg-msg");
          if (msg && (msg.textContent || "").indexOf("לא עלתה בזמן") !== -1) {
            showMsg("מערכת ההתחברות מוכנה. אפשר להיכנס.", true);
          }
        }
      }
      return;
    }
    ensureAuthLibrary().then(function () {
      setTimeout(retryAuthInBackground, 2000);
    });
  }

  function roleFieldHtml(selected) {
    selected = selected || lastRole || "";
    function opt(val, label, icon) {
      var on = selected === val;
      return '<label class="' + (on ? "lg-on" : "") + '"><input type="radio" name="lg-role" value="' + val + '"' + (on ? " checked" : "") + "> " + ico(icon) + " " + label + "</label>";
    }
    return '<p class="lg-role-legend" id="lg-role-legend">מי אתם? (חובה)</p>' +
      '<div class="lg-role" role="radiogroup" aria-labelledby="lg-role-legend">' +
        opt("student", "תלמיד", "user") +
        opt("teacher", "מורה", "teacher") +
      "</div>" +
      '<p class="lg-field-hint">בחירת מורה שולחת בקשה לבעל האתר. היא לא נותנת הרשאות לבד.</p>';
  }
  function selectedRole(root) {
    var box = root || document;
    var a = box.querySelector("input[name=lg-role]:checked");
    return a ? a.value : "";
  }
  function paintRoleLabels(root) {
    var box = root || document;
    var labels = box.querySelectorAll(".lg-role label");
    for (var i = 0; i < labels.length; i++) {
      var inp = labels[i].querySelector("input");
      labels[i].classList.toggle("lg-on", !!(inp && inp.checked));
    }
  }
  function wireRole(root) {
    var box = root || document;
    var radios = box.querySelectorAll("input[name=lg-role]");
    function on() { lastRole = selectedRole(box); paintRoleLabels(box); }
    for (var i = 0; i < radios.length; i++) radios[i].onchange = on;
    paintRoleLabels(box);
  }
  function setRequestedRole(role) {
    if (role !== "student" && role !== "teacher") return Promise.resolve();
    if (global.__ENG_GATE_MOCK_ROLE_WRITES) {
      global.__ENG_GATE_MOCK_ROLE_WRITES.push({ requestedRole: role });
      return Promise.resolve();
    }
    return import(FB_SDK + "firebase-app.js").then(function (appM) {
      return import(FB_SDK + "firebase-firestore.js").then(function (F) {
        var app = null;
        try { app = appM.getApp("englishia"); } catch (e) { app = null; }
        if (!app) {
          var apps = appM.getApps ? appM.getApps() : [];
          for (var i = 0; i < apps.length; i++) if (apps[i].name === "englishia") { app = apps[i]; break; }
        }
        if (!app) return;
        return import(FB_SDK + "firebase-auth.js").then(function (A) {
          var user = A.getAuth(app).currentUser;
          if (!user || user.isAnonymous) return;
          var db;
          try { db = F.initializeFirestore(app, { experimentalForceLongPolling: true }); } catch (e) { db = F.getFirestore(app); }
          return F.updateDoc(F.doc(db, "users", user.uid), { requestedRole: role });
        });
      });
    }).catch(function () {});
  }
  function afterRegister(user, role) {
    user = user || (global.EnglishiaAuth && EnglishiaAuth.user) || {};
    var jobs = [setRequestedRole(role)];
    if (role === "teacher") {
      var info = {
        name: user.displayName || user.username || "",
        username: user.username || "",
        email: user.email || ""
      };
      if (global.EnglishiaBugReport && typeof EnglishiaBugReport.notifyTeacherSignup === "function") {
        jobs.push(EnglishiaBugReport.notifyTeacherSignup(info).catch(function (e) {
          console.warn("englishia teacher signup", e);
          return { signupFailed: true, error: e };
        }));
      } else if (global.__ENG_GATE_MOCK_ROLE_WRITES) {
        global.__ENG_GATE_MOCK_ROLE_WRITES.push({ type: "teacherSignup", info: info });
      }
    }
    return Promise.all(jobs);
  }
  function wrapRegister() {
    var Auth = global.EnglishiaAuth;
    if (!Auth || typeof Auth.register !== "function" || Auth._lgRoleWrapped) return;
    var orig = Auth.register;
    Auth.register = function (username, password, displayName, remember, role) {
      var r = role || selectedRole(document);
      if (r !== "student" && r !== "teacher") {
        return Promise.reject({ heb: "בחרו: תלמיד או מורה." });
      }
      lastRole = r;
      return orig.call(Auth, username, password, displayName, remember).then(function (user) {
        return afterRegister(user, r).then(function () { return user; });
      });
    };
    Auth._lgRoleWrapped = true;
  }
  function showAuthMsg(box, text, ok) {
    if (!box) return;
    var m = box.querySelector(".eng-msg");
    if (!m) { m = document.createElement("div"); box.appendChild(m); }
    m.className = "eng-msg " + (ok ? "eng-ok" : "eng-err");
    m.textContent = text;
  }
  /* The auth modal calls the *internal* register(), not EnglishiaAuth.register,
     so wrapRegister alone never runs for the home-page login button. Intercept
     the register submit (capture) and send it through the wrapped public API. */
  function hookRegisterSubmit(box) {
    if (!box || !box.querySelector("#eng-name")) return;
    function run(ev) {
      if (!box.querySelector("#eng-name")) return;
      if (ev) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); }
      var r = selectedRole(box);
      if (r !== "student" && r !== "teacher") {
        showAuthMsg(box, "בחרו: תלמיד או מורה.");
        return;
      }
      lastRole = r;
      var Auth = global.EnglishiaAuth;
      if (!Auth || typeof Auth.register !== "function") {
        showAuthMsg(box, "לא ניתן להירשם כרגע. רעננו את הדף.");
        return;
      }
      wrapRegister();
      var userEl = box.querySelector("#eng-user");
      var passEl = box.querySelector("#eng-pass");
      var nameEl = box.querySelector("#eng-name");
      var rem = box.querySelector("#eng-remember");
      var go = box.querySelector('[data-eng="go"]');
      if (go) go.disabled = true;
      Auth.register(
        userEl ? userEl.value : "",
        passEl ? passEl.value : "",
        nameEl ? nameEl.value : "",
        rem ? rem.checked : true,
        r
      ).then(function (user) {
        var hello = (user && (user.displayName || user.username)) || "";
        showAuthMsg(box, "נרשמתם! " + (hello ? "שלום, " + hello + "!" : ""), true);
        setTimeout(function () { if (Auth.close) Auth.close(); }, 700);
      }).catch(function (err) {
        if (go) go.disabled = false;
        showAuthMsg(box, (err && (err.heb || err.message)) || "ההרשמה נכשלה.");
      });
    }
    var go = box.querySelector('[data-eng="go"]');
    if (go && go.getAttribute("data-lg-reg-hook") !== "1") {
      go.setAttribute("data-lg-reg-hook", "1");
      go.addEventListener("click", run, true);
    }
    if (box.getAttribute("data-lg-enter-hook") !== "1") {
      box.setAttribute("data-lg-enter-hook", "1");
      box.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter") return;
        if (!box.querySelector("#eng-name")) return;
        run(ev);
      }, true);
    }
  }
  function injectRoleIntoAuthBox() {
    var box = document.querySelector(".eng-ov .eng-box");
    if (!box) return;
    if (!box.querySelector("#eng-name")) {
      return;
    }
    if (!box.querySelector(".lg-role")) {
      var go = box.querySelector('[data-eng="go"]');
      var host = document.createElement("div");
      host.id = "eng-role-box";
      host.innerHTML = roleFieldHtml(lastRole);
      if (go && go.parentNode) go.parentNode.insertBefore(host, go);
      else box.appendChild(host);
      wireRole(host);
    }
    hookRegisterSubmit(box);
  }
  function observeAuthBox() {
    if (observeAuthBox._on) return;
    observeAuthBox._on = true;
    var mo = new MutationObserver(function () { injectRoleIntoAuthBox(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    injectRoleIntoAuthBox();
  }

  function renderForm() {
    var el = document.getElementById("eng-login-gate");
    if (!el) {
      el = document.createElement("div");
      el.id = "eng-login-gate";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      el.setAttribute("aria-labelledby", "lg-title");
    }
    var host = document.body || document.documentElement;
    if (el.parentNode !== host) host.appendChild(el);

    document.documentElement.classList.remove("eng-gate-pending");
    document.documentElement.classList.add("eng-gate-on");

    var reg = mode === "register";
    var title = GAME_TITLES[gameId] ? "כדי לשחק ב" + GAME_TITLES[gameId] : "כדי לשחק";
    var roomBlock = HAS_ROOM[gameId] ? (
      '<div class="lg-code" id="lg-code-box">' +
        "<h3>" + ico("hash") + " יש לכם קוד מהמורה?</h3>" +
        '<p class="lg-field-hint">הקוד שמופיע על הלוח, או בקישור שהמורה שלח. בלי חשבון, אבל חובה לכתוב שם.</p>' +
        '<label for="lg-room">קוד החדר</label>' +
        '<input id="lg-room" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" maxlength="8" dir="ltr" aria-label="קוד החדר">' +
        '<div class="lg-row"><button type="button" class="lg-btn sec" id="lg-join">' + ico("hash") + " הצטרפות עם הקוד</button></div>" +
      "</div>"
    ) : "";

    el.innerHTML =
      '<div class="lg-box" tabindex="-1">' +
        '<a class="lg-topback" id="lg-hub-top" href="' + esc(hubUrl()) + '">' + ico("home") + " חזרה לאינגלישיה</a>" +
        "<h2 id=\"lg-title\">" + ico("user") + " " + esc(title) + "</h2>" +
        '<p class="lg-hint">צריך להתחבר או להירשם. אחר כך אפשר לשחק.</p>' +
        '<div class="lg-tabs">' +
          '<button type="button" class="lg-btn' + (reg ? " sec" : "") + '" id="lg-tab-login">כניסה</button>' +
          '<button type="button" class="lg-btn' + (reg ? "" : " sec") + '" id="lg-tab-reg">הרשמה חדשה</button>' +
        "</div>" +
        '<form class="lg-form" action="#" method="post"><label for="lg-user">שם משתמש</label>' +
        '<p class="lg-field-hint">' + (reg ? "3 עד 15 אותיות, בלי רווחים. אפשר בעברית או באנגלית." : "השם שבחרתם כשנרשמתם.") + "</p>" +
        '<input id="lg-user" type="text" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="15" enterkeyhint="next">' +
        '<label for="lg-pass">סיסמה</label>' +
        '<p class="lg-field-hint">' + (reg ? "לפחות 6 תווים. אל תספרו לאף אחד את הסיסמה." : "הסיסמה הסודית שלכם.") + "</p>" +
        '<input id="lg-pass" type="password" name="password" autocomplete="' + (reg ? "new-password" : "current-password") + '" maxlength="60" enterkeyhint="go">' +
        '<label class="lg-show"><input type="checkbox" id="lg-show"> להציג את הסיסמה</label>' +
        '<label class="lg-remember"><input type="checkbox" id="lg-remember" checked> להישאר מחובר/ת</label>' +
        '<p class="lg-field-hint">בלי סימון: יוצאים מהחשבון כשסוגרים את הדפדפן. מומלץ במחשב משותף בכיתה.</p>' +
        (reg
          ? '<label for="lg-name">השם שיופיע במשחק ובטבלת השיאים</label>' +
            '<p class="lg-field-hint">שם פרטי או כינוי בלבד, בלי שם משפחה. אפשר להשאיר ריק.</p>' +
            '<input id="lg-name" type="text" maxlength="20" autocomplete="nickname">' +
            roleFieldHtml(lastRole)
          : "") +
        '<div class="lg-row lg-login-actions"><button type="submit" class="lg-btn green" id="lg-go">' +
          ico("user") + " " + (reg ? "להירשם" : "להיכנס") + "</button></div></form>" +
        roomBlock +
        '<a class="lg-btn sec lg-back" id="lg-hub" href="' + esc(hubUrl()) + '">' + ico("home") + " חזרה לאינגלישיה</a>" +
      "</div>";

    boxEl = el.querySelector(".lg-box");
    el.querySelector("#lg-tab-login").onclick = function () { mode = "login"; renderForm(); };
    el.querySelector("#lg-tab-reg").onclick = function () { mode = "register"; renderForm(); };
    el.querySelector("#lg-show").onchange = function () {
      var inp = el.querySelector("#lg-pass");
      if (inp) inp.type = this.checked ? "text" : "password";
    };
    var goBtn = el.querySelector("#lg-go");
    goDefaultHtml = goBtn ? goBtn.innerHTML : "";
    submitBusy = false;
    submitGen++;
    if (busyTimer) { clearTimeout(busyTimer); busyTimer = null; }
    if (goBtn) goBtn.onclick = function (e) { if (e) e.preventDefault(); submitAuth(); };
    var form = el.querySelector("form.lg-form");
    if (form) form.addEventListener("submit", function (e) { e.preventDefault(); submitAuth(); });
    if (reg) wireRole(el);
    boxEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); submitAuth(); }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); }
    });
    /* Overlay click does not dismiss the gate. */
    el.addEventListener("click", function (e) { if (e.target === el) e.stopPropagation(); });
    if (el.querySelector("#lg-join")) el.querySelector("#lg-join").onclick = submitCode;
    var first = el.querySelector("#lg-user");
    if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
  }

  function liveField(id) {
    var root = document.getElementById("eng-login-gate") || boxEl || document;
    var el = null;
    try { el = root.querySelector("#" + id); } catch (e) { el = null; }
    if (!el) el = document.getElementById(id);
    if (!el) return "";
    return String(el.value == null ? "" : el.value);
  }
  function setSubmitBusy(on, label) {
    submitBusy = !!on;
    if (busyTimer) { clearTimeout(busyTimer); busyTimer = null; }
    var go = document.querySelector("#eng-login-gate #lg-go") || (boxEl && boxEl.querySelector("#lg-go"));
    if (on) {
      if (!submitBusyStarted) submitBusyStarted = Date.now();
      if (go) {
        if (!goDefaultHtml) goDefaultHtml = go.innerHTML;
        go.disabled = true;
        go.setAttribute("aria-busy", "true");
        go.classList.add("lg-busy");
        if (label) go.innerHTML = label;
      }
      var remain = Math.max(250, BUSY_MS - (Date.now() - submitBusyStarted));
      busyTimer = setTimeout(function () {
        setSubmitBusy(false);
        showMsg("ההתחברות לא עלתה בזמן. נסו שוב.");
      }, remain);
    } else {
      submitBusyStarted = 0;
      submitAuth._phase = "";
      if (go) {
        go.disabled = false;
        go.removeAttribute("aria-busy");
        go.classList.remove("lg-busy");
        if (goDefaultHtml) go.innerHTML = goDefaultHtml;
      }
    }
  }

  function submitAuth(opts) {
    opts = opts || {};
    if (!boxEl) {
      var gate = document.getElementById("eng-login-gate");
      boxEl = gate ? gate.querySelector(".lg-box") : null;
    }
    if (!boxEl) return;
    var signingIn = submitBusy && !opts.autofillRetry && !opts.authRetry && submitAuth._phase === "signin";
    if (signingIn) {
      showMsg("ההתחברות בתהליך. רגע אחד…");
      return;
    }
    /* A later tap (or AutoFill finishing) supersedes an 80ms empty-field re-read. */
    if (!opts.autofillRetry && !opts.authRetry) submitGen++;
    var gen = opts.gen || submitGen;
    if (!opts.autofillRetry && !opts.authRetry) setSubmitBusy(true, "מתחברים…");

    var user = liveField("lg-user").replace(/^\s+|\s+$/g, "");
    var pass = liveField("lg-pass");
    var rememberEl = document.querySelector("#eng-login-gate #lg-remember") || (boxEl && boxEl.querySelector("#lg-remember"));
    var keep = rememberEl ? !!rememberEl.checked : true;
    var nameEl = document.querySelector("#eng-login-gate #lg-name") || (boxEl && boxEl.querySelector("#lg-name"));

    if (!user || !pass) {
      if (!opts.autofillRetry) {
        setTimeout(function () {
          if (gen !== submitGen) return;
          submitAuth({ autofillRetry: true, gen: gen });
        }, AUTOFILL_MS);
        return;
      }
      setSubmitBusy(false);
      showMsg("צריך לכתוב שם משתמש וסיסמה.");
      return;
    }

    if (gen !== submitGen) return;
    var Auth = global.EnglishiaAuth;
    if (!Auth || !Auth.login || !Auth.register) {
      showMsg("מערכת ההתחברות עוד לא מוכנה. נסו שוב בעוד רגע, או חזרו לאינגלישיה.");
      ensureAuthLibrary().then(function () {
        if (global.EnglishiaAuth && EnglishiaAuth.login) {
          submitAuth({ authRetry: true });
          return;
        }
        setSubmitBusy(false);
        showMsg("מערכת ההתחברות עוד לא מוכנה. נסו שוב בעוד רגע, או חזרו לאינגלישיה.");
      });
      return;
    }
    var role = "";
    if (mode === "register") {
      role = selectedRole(boxEl);
      if (role !== "student" && role !== "teacher") {
        setSubmitBusy(false);
        showMsg("בחרו: תלמיד או מורה.");
        return;
      }
      lastRole = role;
      wrapRegister();
    }
    submitAuth._phase = "signin";
    var job = mode === "register"
      ? Auth.register(user, pass, nameEl ? nameEl.value : "", keep, role)
      : Auth.login(user, pass, keep);
    Promise.resolve(job).then(function (u) {
      if (busyTimer) { clearTimeout(busyTimer); busyTimer = null; }
      var hello = (u && (u.displayName || u.username)) || (Auth.user && (Auth.user.displayName || Auth.user.username)) || "";
      showMsg((mode === "register" ? "נרשמתם! " : "") + (hello ? "שלום, " + hello + "!" : "התחברתם."), true);
      setTimeout(function () { decide(); }, 500);
    }).catch(function (e) {
      setSubmitBusy(false);
      showMsg(errText(e));
    });
  }

  function submitCode() {
    if (!boxEl) return;
    var raw = (boxEl.querySelector("#lg-room") || {}).value || "";
    var parsed = parseTypedCode(raw, gameId);
    if (!parsed) {
      showMsg("הקוד לא תקין. בדקו את המספרים שעל הלוח.");
      var inp = boxEl.querySelector("#lg-room");
      if (inp) inp.focus();
      return;
    }
    try {
      var u = new URL(location.href);
      u.searchParams.delete("code");
      u.searchParams.delete("room");
      u.searchParams.delete("duel");
      u.searchParams.set(parsed.param, parsed.value);
      location.assign(u.pathname + u.search + u.hash);
    } catch (e) {
      location.search = parsed.param + "=" + encodeURIComponent(parsed.value);
    }
  }

  function decide() {
    if (released) return;
    if (INVITE.yes) { release(); return; }
    getMainAuthUser().then(function (fbUser) {
      if (released) return;
      if (isRealAccount(fbUser)) { release(); return; }
      /* A leftover EnglishiaAuth.user from Anonymous Auth must not open the game. */
      pending = false;
      renderForm();
      if (!(global.EnglishiaAuth && EnglishiaAuth.login)) showAuthWaitError();
      if (global.EnglishiaAuth && EnglishiaAuth.onChange && !decide._hooked) {
        decide._hooked = true;
        EnglishiaAuth.onChange(function () { if (!released) decide(); });
      }
    });
  }

  function start() {
    injectCSS();
    function hookAuth() { wrapRegister(); observeAuthBox(); }
    if (hubMode) {
      /* Demo home: no gate. Still add תלמיד/מורה on the existing register box. */
      document.documentElement.classList.add("eng-gate-ok");
      released = true;
      pending = false;
      waitForAuth().then(hookAuth);
      return;
    }
    if (INVITE.yes) {
      /* Invite / QR / room link: do not cover the game. Name is required by the join form. */
      document.documentElement.classList.add("eng-gate-ok");
      released = true;
      pending = false;
      waitForAuth().then(hookAuth);
      return;
    }
    markPending();
    function go() { hookAuth(); if (document.body) decide(); else document.addEventListener("DOMContentLoaded", decide); }
    setTimeout(function () {
      if (!released && document.documentElement.classList.contains("eng-gate-pending")) showTimeoutGate();
    }, PENDING_MS);
    waitForAuth().then(function () { go(); });
    retryAuthInBackground();
  }

  var api = {
    version: VERSION,
    gameId: function () { return gameId; },
    invite: function () { return { yes: INVITE.yes, param: INVITE.param, value: INVITE.value }; },
    readInvite: readInvite,
    parseTypedCode: parseTypedCode,
    cleanName: cleanName,
    requireName: requireName,
    selectedRole: selectedRole,
    afterRegister: afterRegister,
    roleFieldHtml: roleFieldHtml,
    hubUrl: hubUrl,
    isHub: function () { return hubMode; },
    isReleased: function () { return released; },
    isPending: function () { return pending && !released; },
    release: release,
    /* test helpers */
    _decide: decide,
    _start: start,
    _setInvite: function (inv) { INVITE = inv || readInvite(""); },
    _setGame: function (id) { gameId = id; }
  };
  global.EnglishiaLoginGate = api;

  start();
})(window);
