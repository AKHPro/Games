/* Englishia bug report — shared side button + dialog + Firebase write.
   Version 1.5. Include with a relative path, e.g. <script src="../js/bug-report.js?v=1.5"></script>
   Optional: data-game="word-race" data-version="1.0.8"
   Games may listen for "englishia-bugreport-pause" / "englishia-bugreport-resume"
   / "englishia-bugreport-capture" (redraw before the screenshot).
   No emoji. Relative paths only. Does not modify englishia-auth.js.
*/
(function (global) {
  "use strict";
  if (global.EnglishiaBugReport && global.EnglishiaBugReport._v) return;

  var VERSION = "1.5.2";
  var MAX_DESC = 300;
  var MAX_EDGE = 960;
  var MAX_DATA_URL = 700000;
  var RATE_MS = 60000;
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var CONFIG = (global.ENGLISHIA_FIREBASE_CONFIG) || {
    apiKey: "AIzaSyA38gQO5qAOlApqcEYiyssa2MCJKJbyjJ0",
    authDomain: "englishia-amirk.firebaseapp.com",
    projectId: "englishia-amirk",
    storageBucket: "englishia-amirk.firebasestorage.app",
    messagingSenderId: "62739653603",
    appId: "1:62739653603:web:bb5d73d2a343357aa536d6"
  };

  var script = document.currentScript;
  var scriptDir = (function () {
    try {
      var src = script && script.src ? script.src : "";
      return src ? src.replace(/[#?].*$/, "").replace(/[^/]+$/, "") : "";
    } catch (e) { return ""; }
  })();
  var ds = (script && script.dataset) || {};
  var cfgGame = ds.game || "";
  var cfgVersion = ds.version || "";

  /* Patch WebGL as early as possible so a later toDataURL is not blank. */
  try {
    var proto = (typeof HTMLCanvasElement !== "undefined") && HTMLCanvasElement.prototype;
    if (proto && proto.getContext && !proto.getContext._engBr) {
      var origGet = proto.getContext;
      proto.getContext = function (type, attrs) {
        var t = String(type || "").toLowerCase();
        if (t === "webgl" || t === "webgl2" || t === "experimental-webgl") {
          attrs = Object.assign({}, attrs || {}, { preserveDrawingBuffer: true });
        }
        return origGet.call(this, type, attrs);
      };
      proto.getContext._engBr = true;
    }
  } catch (e) {}

  var CSS = ""
    + "#eng-br-root, #eng-br-root * { box-sizing: border-box; }"
    + "#eng-br-btn {"
    + "  position: fixed; top: auto; left: auto; transform: none;"
    + "  right: max(8px, env(safe-area-inset-right, 0px));"
    + "  bottom: max(8px, env(safe-area-inset-bottom, 0px));"
    + "  z-index: 2147480000; width: 48px; height: 48px; padding: 0;"
    + "  border: 0; border-radius: 50%; cursor: grab;"
    + "  background: rgba(28, 22, 18, 0.94); color: #fff;"
    + "  box-shadow: 0 2px 10px rgba(0,0,0,.4);"
    + "  display: flex; align-items: center; justify-content: center;"
    + "  -webkit-tap-highlight-color: transparent;"
    + "  touch-action: none; user-select: none; -webkit-user-select: none;"
    + "}"
    + "#eng-br-btn:hover, #eng-br-btn:focus-visible { background: #1c1612; outline: 2px solid #ffd43b; outline-offset: 2px; }"
    + "#eng-br-btn.eng-br-dragging { cursor: grabbing; background: #1c1612; transition: none; }"
    + "#eng-br-icon { display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; pointer-events: none; }"
    + "#eng-br-btn svg { width: 28px; height: 28px; display: block; overflow: visible; pointer-events: none; flex: none; }"
    + "#eng-br-btn.eng-br-hide { visibility: hidden; pointer-events: none; }"
    + "#eng-br-root, #eng-br-btn { overflow: visible !important; }"
    + "#eng-br-badge, .eng-br-count-badge {"
    + "  position: absolute; top: -6px; left: -6px; right: auto; z-index: 2;"
    + "  min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px;"
    + "  background: #ff3b30; color: #fff; -webkit-text-fill-color: #fff;"
    + "  font: 700 12px/18px -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;"
    + "  text-align: center; border: 2px solid #1c1612; box-sizing: border-box;"
    + "  pointer-events: none; display: none;"
    + "}"
    + "#eng-br-btn.eng-br-edge-left #eng-br-badge, .eng-br-count-badge.eng-br-edge-left {"
    + "  left: auto; right: -6px;"
    + "}"
    + "#eng-br-badge.on, .eng-br-count-badge.on { display: inline-block; }"
    + "#eng-br-dlg {"
    + "  position: fixed; inset: 0; z-index: 2147483000;"
    + "  background: rgba(8,8,10,.62); display: flex; align-items: center; justify-content: center;"
    + "  padding: max(12px, env(safe-area-inset-top, 0px)) 12px max(12px, env(safe-area-inset-bottom, 0px));"
    + "  font: 20px/1.45 'Segoe UI', 'Noto Sans Hebrew', Arial, sans-serif; color: #1d1a16; direction: rtl;"
    + "}"
    + "#eng-br-dlg[hidden], #eng-br-btn[hidden] { display: none !important; }"
    + "#eng-br-card {"
    + "  background: #fffaf0; color: #1d1a16; width: min(520px, 100%);"
    + "  max-height: 100%; overflow: auto; border-radius: 20px;"
    + "  padding: 18px 18px 16px; box-shadow: 0 10px 40px rgba(0,0,0,.4);"
    + "}"
    + "#eng-br-card h2 { margin: 0 0 10px; font-size: 24px; line-height: 1.3; }"
    + "#eng-br-preview {"
    + "  display: block; width: auto; height: auto; max-width: 100%; max-height: 220px;"
    + "  object-fit: contain; background: #1d1a16; border-radius: 12px;"
    + "  margin: 0 auto 8px;"
    + "}"
    + "#eng-br-noshot { background: #eee6d4; border-radius: 12px; padding: 18px; text-align: center; color: #5b5348; margin-bottom: 8px; }"
    + "#eng-br-card textarea {"
    + "  width: 100%; min-height: 110px; font: 20px/1.4 inherit; padding: 10px 12px;"
    + "  border: 2px solid #d9c9a8; border-radius: 12px; resize: vertical; background: #fff;"
    + "  color: #111 !important; -webkit-text-fill-color: #111 !important; caret-color: #111; opacity: 1;"
    + "}"
    + "#eng-br-card textarea:focus {"
    + "  outline: 3px solid #ef8f1e; border-color: #ef8f1e;"
    + "  color: #111 !important; -webkit-text-fill-color: #111 !important;"
    + "}"
    + "#eng-br-card textarea::placeholder,"
    + "#eng-br-card textarea::-webkit-input-placeholder,"
    + "#eng-br-card textarea::-moz-placeholder {"
    + "  color: #666 !important; -webkit-text-fill-color: #666 !important; opacity: 1;"
    + "}"
    + "#eng-br-count { font-size: 16px; color: #5b5348; text-align: left; direction: ltr; margin: 4px 0 10px; }"
    + "#eng-br-count.over { color: #a51111; font-weight: 700; }"
    + "#eng-br-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }"
    + "#eng-br-row button, #eng-br-shotbtns button, #eng-br-shotbtns label {"
    + "  font: 700 18px/1.2 inherit; min-height: 48px; padding: 10px 16px; border: 0; border-radius: 14px; cursor: pointer;"
    + "}"
    + "#eng-br-send { background: #ef8f1e; color: #fff; box-shadow: 0 3px 0 #a85d0b; }"
    + "#eng-br-send:disabled { opacity: .5; cursor: not-allowed; box-shadow: none; }"
    + "#eng-br-cancel { background: #e8dcc4; color: #2b2418; box-shadow: 0 3px 0 #b9a782; }"
    + "#eng-br-shotbtns { display: flex; gap: 8px; flex-wrap: wrap; margin: 0 0 10px; }"
    + "#eng-br-shotbtns button, #eng-br-shotbtns label { background: #fff; border: 2px solid #d9c9a8; color: #2b2418; min-height: 42px; font-size: 16px; display: inline-flex; align-items: center; }"
    + "#eng-br-file { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }"
    + "#eng-br-msg { margin: 8px 0 0; font-weight: 700; min-height: 1.2em; }"
    + "#eng-br-msg.ok { color: #14532d; }"
    + "#eng-br-msg.err { color: #8a1c12; }"
    + "#eng-br-toast {"
    + "  position: fixed; bottom: max(20px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%);"
    + "  z-index: 2147483600; background: #14532d; color: #fff; font: 700 18px/1.3 'Segoe UI', Arial, sans-serif;"
    + "  padding: 12px 20px; border-radius: 14px; box-shadow: 0 6px 20px rgba(0,0,0,.35); direction: rtl;"
    + "}";

  var BUG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true">'
    + '<path d="M12 1.15L21.55 16.85c.32.56-.08 1.25-.74 1.25H3.19c-.66 0-1.06-.69-.74-1.25L12 1.15z" fill="#ffcc33" stroke="#1a140c" stroke-width="1.15" stroke-linejoin="round"/>'
    + '<path d="M12 6.7v4.45" fill="none" stroke="#1a140c" stroke-width="2.15" stroke-linecap="round"/>'
    + '<circle cx="12" cy="13.5" r="1.2" fill="#1a140c"/>'
    + "</svg>";
  var CHAT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true">'
    + '<path fill="#fff" d="M5 3.6h14A3.4 3.4 0 0 1 22.4 7v7.8A3.4 3.4 0 0 1 19 18.2h-5.05l-5.85 3.7c-.72.46-1.65-.2-1.58-1.05l.18-2.65H5A3.4 3.4 0 0 1 1.6 14.8V7A3.4 3.4 0 0 1 5 3.6z"/>'
    + '<circle cx="8.2" cy="10.9" r="1.3" fill="#1c1612"/>'
    + '<circle cx="12" cy="10.9" r="1.3" fill="#1c1612"/>'
    + '<circle cx="15.8" cy="10.9" r="1.3" fill="#1c1612"/>'
    + "</svg>";

  var mockWriter = null;
  var mockList = null;
  var sdkP = null;
  var h2cP = null;
  var openState = null;
  var lastFocus = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function isAdminPage() {
    try { return /\/admin\//.test(location.pathname || ""); } catch (e) { return false; }
  }
  function localHost() {
    return /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  }
  function emuOn() {
    if (global.EnglishiaAuth && global.EnglishiaAuth.emulator) return true;
    try { return localHost() && (sessionStorage.getItem("englishia.emu") === "1" || /[?&]emu=1\b/.test(location.search)); } catch (e) { return false; }
  }
  function fire(name, extra) {
    /* Games should freeze silently (no pause overlay) so the screenshot stays clean. */
    try { document.dispatchEvent(new CustomEvent(name, { detail: extra || {} })); } catch (e) {}
    var hooks = global.EnglishiaBugReportHooks;
    if (hooks) {
      var fn = hooks[name.replace("englishia-bugreport-", "")] || hooks[name];
      if (typeof fn === "function") { try { fn(extra); } catch (err) {} }
    }
  }
  function waitFrames(n) {
    n = n || 2;
    return new Promise(function (res) {
      function step(i) {
        if (i >= n) return res();
        requestAnimationFrame(function () { step(i + 1); });
      }
      step(0);
    });
  }
  function gameInfo() {
    var E = global.EnglishiaAuth;
    var id = cfgGame || "";
    var ver = cfgVersion || "";
    if (!id && E && E.gameId) id = E.gameId;
    if (!id && typeof global.GAME_ID === "string") id = global.GAME_ID;
    if (!ver && typeof global.VERSION === "string") ver = global.VERSION;
    if (!id) {
      var path = (location.pathname || "").replace(/\/+$/, "");
      var parts = path.split("/").filter(Boolean);
      if (parts.length) {
        var last = parts[parts.length - 1];
        if (last === "demo" || last === "" || last === "index.html") id = "englishia";
        else id = last;
        if (id === "index.html" && parts.length >= 2) id = parts[parts.length - 2];
      } else id = "englishia";
    }
    if (id === "index.html") id = "englishia";
    return { gameId: String(id).slice(0, 40), gameVersion: String(ver || "").slice(0, 24) };
  }
  function studentInfo() {
    var E = global.EnglishiaAuth;
    var u = E && E.user;
    if (u && (u.displayName || u.username || u.uid)) {
      return {
        uid: u.uid || "",
        studentName: String(u.displayName || u.username || "אורח").slice(0, 20) || "אורח",
        username: String(u.username || "").slice(0, 15)
      };
    }
    return { uid: "", studentName: "אורח", username: "" };
  }
  function roomCode() {
    try {
      if (typeof global.EnglishiaBugRoom === "string" && global.EnglishiaBugRoom) return String(global.EnglishiaBugRoom).slice(0, 40);
      var params = new URLSearchParams(location.search);
      var q = params.get("code") || params.get("room") || "";
      if (q) return String(q).slice(0, 40);
      var el = $("roomCode");
      if (el) {
        var t = (el.textContent || "").replace(/\s+/g, "").trim();
        if (t) return t.slice(0, 40);
      }
      var G = global.G;
      if (G && G.room && G.room.code) return String(G.room.code).slice(0, 40);
    } catch (e) {}
    return "";
  }
  function injectCss() {
    if ($("eng-br-css")) return;
    var s = document.createElement("style");
    s.id = "eng-br-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  var placeTimer = 0;
  var placeStarted = false;
  function readSafe() {
    var probe = $("eng-br-safe");
    if (!probe) {
      probe = document.createElement("div");
      probe.id = "eng-br-safe";
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:fixed;inset:0;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);visibility:hidden;pointer-events:none";
      (document.body || document.documentElement).appendChild(probe);
    }
    var cs = getComputedStyle(probe);
    return {
      top: parseFloat(cs.paddingTop) || 0,
      right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0,
      left: parseFloat(cs.paddingLeft) || 0
    };
  }
  function rectsOverlap(a, b, gap) {
    gap = gap || 0;
    return a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
  }
  function visibleBox(el) {
    if (!el || el.nodeType !== 1) return null;
    if (el.id === "eng-br-btn" || el.id === "eng-br-root" || el.id === "eng-br-safe") return null;
    if (el.closest && el.closest("#eng-br-root")) return null;
    var st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || st.pointerEvents === "none") return null;
    if (parseFloat(st.opacity || "1") < 0.15) return null;
    var r = el.getBoundingClientRect();
    if (r.width < 12 || r.height < 12) return null;
    return r;
  }
  /* Known bottom-right / bottom game controls, plus a generic pass over obvious UI. */
  var CONTROL_SEL = [
    ".jump", ".down", ".hud.jd", ".hud.br", ".jdock", ".keys",
    ".choice", ".choices", "#btnL", "#btnR", "#btnM", "#pauseBtn",
    "#bSwap", "#bHint", "#bExit", ".exitbtn",
    ".dl-opt", "#dlOpts", ".dl-opts", "[data-act='ans']", "#duel .dl-opts",
    "button", "[role='button']", "a.eng-hub-btn"
  ].join(",");
  var userMoved = false;
  var dragging = false;
  var snapping = false;
  var dragStart = null;
  var DRAG_THRESH = 10;
  var SNAP_MS = 200;
  var LONG_MS = 550;
  var longTimer = 0;
  var longFired = false;
  var mockOwner = null;
  var mockOpenCount = null;
  var mockCountFn = null;
  var countQueries = 0;
  var lastOpenCount = 0;
  var countTimer = 0;
  function viewSize() {
    return {
      w: window.innerWidth || document.documentElement.clientWidth || 0,
      h: window.innerHeight || document.documentElement.clientHeight || 0
    };
  }
  function clampPos(left, top) {
    var btn = $("eng-br-btn");
    var size = (btn && btn.offsetWidth) || 48;
    var safe = readSafe();
    var pad = 8;
    var vs = viewSize();
    var minL = pad + safe.left, minT = pad + safe.top;
    var maxL = vs.w - size - pad - safe.right;
    var maxT = vs.h - size - pad - safe.bottom;
    if (maxL < minL) maxL = minL;
    if (maxT < minT) maxT = minT;
    return {
      left: Math.min(maxL, Math.max(minL, left)),
      top: Math.min(maxT, Math.max(minT, top))
    };
  }
  function markBadgeEdge() {
    var btn = $("eng-br-btn");
    if (!btn) return;
    var r = btn.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth || 0;
    var mid = r.left + r.width / 2;
    btn.classList.toggle("eng-br-edge-left", vw > 0 && mid < vw / 2);
  }
  function applyPos(left, top) {
    var btn = $("eng-br-btn");
    if (!btn) return;
    var p = clampPos(left, top);
    btn.style.left = p.left + "px";
    btn.style.top = p.top + "px";
    btn.style.right = "auto";
    btn.style.bottom = "auto";
    btn.style.transform = "none";
    markBadgeEdge();
    return p;
  }
  function edgeBounds() {
    var btn = $("eng-br-btn");
    var size = (btn && btn.offsetWidth) || 48;
    var safe = readSafe();
    var pad = 8;
    var vs = viewSize();
    var minL = pad + safe.left, minT = pad + safe.top;
    var maxL = vs.w - size - pad - safe.right;
    var maxT = vs.h - size - pad - safe.bottom;
    if (maxL < minL) maxL = minL;
    if (maxT < minT) maxT = minT;
    return { size: size, minL: minL, minT: minT, maxL: maxL, maxT: maxT, w: vs.w, h: vs.h };
  }
  function controlRects() {
    var vs = viewSize();
    var nodes, out = [];
    try { nodes = document.querySelectorAll(CONTROL_SEL); } catch (e) { return out; }
    for (var i = 0; i < nodes.length; i++) {
      var r = visibleBox(nodes[i]);
      if (!r) continue;
      if (r.width > vs.w * 0.9 && r.height > vs.h * 0.45) continue;
      out.push(r);
    }
    return out;
  }
  function overlapsControls(left, top, size, gap) {
    gap = gap == null ? 8 : gap;
    var box = { left: left, top: top, right: left + size, bottom: top + size };
    var rects = controlRects();
    for (var i = 0; i < rects.length; i++) {
      if (rectsOverlap(box, rects[i], gap)) return rects[i];
    }
    return null;
  }
  function avoidControls(left, top, edge) {
    var b = edgeBounds();
    var size = b.size, gap = 8;
    if (!overlapsControls(left, top, size, gap)) return { left: left, top: top };
    var candidates = [];
    function tryPos(L, T) {
      var p = { left: Math.min(b.maxL, Math.max(b.minL, L)), top: Math.min(b.maxT, Math.max(b.minT, T)) };
      if (!overlapsControls(p.left, p.top, size, gap)) candidates.push(p);
    }
    if (edge === "left" || edge === "right") {
      var hit = overlapsControls(left, top, size, gap);
      if (hit) {
        tryPos(left, hit.top - size - gap);
        tryPos(left, hit.bottom + gap);
      }
      tryPos(left, b.minT);
      tryPos(left, b.maxT);
    } else {
      var hit2 = overlapsControls(left, top, size, gap);
      if (hit2) {
        tryPos(hit2.left - size - gap, top);
        tryPos(hit2.right + gap, top);
      }
      tryPos(b.minL, top);
      tryPos(b.maxL, top);
    }
    if (!candidates.length) return { left: left, top: top };
    var best = candidates[0], bestD = 1e9, i;
    for (i = 0; i < candidates.length; i++) {
      var d = Math.abs(candidates[i].left - left) + Math.abs(candidates[i].top - top);
      if (d < bestD) { bestD = d; best = candidates[i]; }
    }
    return best;
  }
  function snapTargetFrom(left, top) {
    var b = edgeBounds();
    var dL = left - b.minL, dR = b.maxL - left, dT = top - b.minT, dB = b.maxT - top;
    var min = Math.min(dL, dR, dT, dB);
    var edge, L = left, T = top;
    if (min === dL) { edge = "left"; L = b.minL; }
    else if (min === dR) { edge = "right"; L = b.maxL; }
    else if (min === dT) { edge = "top"; T = b.minT; }
    else { edge = "bottom"; T = b.maxT; }
    L = Math.min(b.maxL, Math.max(b.minL, L));
    T = Math.min(b.maxT, Math.max(b.minT, T));
    var p = avoidControls(L, T, edge);
    p.edge = edge;
    return p;
  }
  function clearSnapTransition() {
    var btn = $("eng-br-btn");
    if (btn) btn.style.transition = "";
    snapping = false;
    if (clearSnapTransition._t) { clearTimeout(clearSnapTransition._t); clearSnapTransition._t = 0; }
  }
  function animateSnap(to) {
    var btn = $("eng-br-btn");
    if (!btn || !to) return;
    snapping = true;
    btn.style.transition = "left " + SNAP_MS + "ms ease-out, top " + SNAP_MS + "ms ease-out";
    applyPos(to.left, to.top);
    if (clearSnapTransition._t) clearTimeout(clearSnapTransition._t);
    clearSnapTransition._t = setTimeout(clearSnapTransition, SNAP_MS + 30);
  }
  function cancelLongPress() {
    if (longTimer) { clearTimeout(longTimer); longTimer = 0; }
  }
  function onBtnPointerDown(e) {
    if (e.button != null && e.button !== 0) return;
    if (openState && openState.open) return;
    var btn = $("eng-br-btn");
    if (!btn) return;
    clearSnapTransition();
    btn.style.transition = "none";
    var r = btn.getBoundingClientRect();
    dragStart = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false };
    dragging = false;
    longFired = false;
    cancelLongPress();
    if (isOwnerUser()) {
      longTimer = setTimeout(function () {
        longTimer = 0;
        if (!dragStart || dragStart.moved) return;
        longFired = true;
        try { btn.releasePointerCapture(e.pointerId); } catch (err) {}
        openDialog();
      }, LONG_MS);
    }
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function onBtnPointerMove(e) {
    if (!dragStart || e.pointerId !== dragStart.pointerId) return;
    var dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
    if (!dragStart.moved && (dx * dx + dy * dy) < DRAG_THRESH * DRAG_THRESH) return;
    dragStart.moved = true;
    userMoved = true;
    dragging = true;
    cancelLongPress();
    var btn = $("eng-br-btn");
    if (btn) {
      btn.style.transition = "none";
      btn.classList.add("eng-br-dragging");
    }
    applyPos(dragStart.left + dx, dragStart.top + dy);
    if (e.cancelable) e.preventDefault();
  }
  function onBtnPointerUp(e) {
    if (!dragStart || e.pointerId !== dragStart.pointerId) return;
    var moved = dragStart.moved;
    var btn = $("eng-br-btn");
    try { if (btn) btn.releasePointerCapture(e.pointerId); } catch (err) {}
    cancelLongPress();
    dragStart = null;
    dragging = false;
    if (btn) btn.classList.remove("eng-br-dragging");
    if (moved && btn) {
      var r = btn.getBoundingClientRect();
      animateSnap(snapTargetFrom(r.left, r.top));
    }
    return moved;
  }
  function adminBugsUrl() {
    try {
      var src = (script && script.src) ? script.src.replace(/[#?].*$/, "") : (scriptDir + "bug-report.js");
      return new URL("../admin/bugs.html", src).href;
    } catch (e) {
      return (scriptDir ? new URL("../admin/bugs.html", scriptDir).href : "bugs.html");
    }
  }
  function sameOriginPath() {
    try { return location.pathname + location.search + location.hash; } catch (e) { return ""; }
  }
  /* 1.5.1: the owner's bottom-right button (and the menu's report lists) open the reports page in an in-page overlay,
     so a live classroom room is never left or reloaded. Closing the overlay returns to the same game state. */
  var reportsOv = null, reportsPrevFocus = null;
  function reportsCss() {
    if ($("eng-br-reports-css")) return;
    var st = document.createElement("style"); st.id = "eng-br-reports-css";
    st.textContent = ""
      + "#eng-br-reports{position:fixed;inset:0;z-index:2147483700;background:rgba(8,8,10,.66);display:flex;align-items:center;justify-content:center;"
      + "padding:max(10px,env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px));"
      + "font:18px/1.4 'Segoe UI','Noto Sans Hebrew',Arial,sans-serif;direction:rtl;box-sizing:border-box}"
      + "#eng-br-reports *{box-sizing:border-box}"
      + "#eng-br-reports .eng-br-reports-card{display:flex;flex-direction:column;width:min(1180px,100%);height:min(900px,100%);background:#fffaf0;border-radius:16px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.5)}"
      + "#eng-br-reports .eng-br-reports-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 14px;background:#1c1612;color:#fff;flex:none}"
      + "#eng-br-reports .eng-br-reports-head h2{margin:0;font-size:20px;color:#fff;-webkit-text-fill-color:#fff}"
      + "#eng-br-reports .eng-br-reports-x{border:0;border-radius:10px;background:#ffd43b;color:#1c1612;font:700 17px/1 'Segoe UI',Arial,sans-serif;padding:10px 16px;cursor:pointer;min-height:40px}"
      + "#eng-br-reports iframe{flex:1;width:100%;border:0;background:#fffaf0}";
    (document.head || document.documentElement).appendChild(st);
  }
  function closeReportsOverlay() {
    if (!reportsOv) return;
    var ov = reportsOv; reportsOv = null;
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    document.removeEventListener("keydown", reportsKey, true);
    try { if (reportsPrevFocus && reportsPrevFocus.focus) reportsPrevFocus.focus({ preventScroll: true }); } catch (e) {}
    reportsPrevFocus = null;
  }
  function reportsKey(e) { if (e.key === "Escape" && reportsOv) { e.preventDefault(); e.stopPropagation(); closeReportsOverlay(); } }
  function openReportsOverlay(cat, reportId) {
    return openPageOverlay("reports", cat, reportId);
  }
  /* 1.5.2: the same overlay can show the teacher page or the admin page (kind "teacher" / "admin"). */
  function pageOverlayUrl(kind) {
    var src = (script && script.src) ? script.src.replace(/[#?].*$/, "") : (scriptDir + "bug-report.js");
    return new URL(kind === "teacher" ? "../teacher/" : "../admin/", src).href;
  }
  function openPageOverlay(kind, cat, reportId, pageUrl) {
    try {
      if (reportsOv) closeReportsOverlay();
      reportsCss();
      var isReports = !kind || kind === "reports";
      var title = isReports ? "דיווחי תקלות" : (kind === "teacher" ? "דף המורה" : "ניהול");
      var url = isReports ? adminBugsUrl() : (pageUrl || pageOverlayUrl(kind));
      var q = ["embed=1"];
      if (cat) q.push("cat=" + encodeURIComponent(cat));
      if (reportId) q.push("id=" + encodeURIComponent(reportId));
      var from = sameOriginPath();
      if (from) q.push("from=" + encodeURIComponent(from));
      if (isReports && localHost() && /[?&]engmock=1\b/.test(location.search)) q.push("mock=1");   /* local tests only: bugs.html mock data */
      url += (url.indexOf("?") >= 0 ? "&" : "?") + q.join("&");
      reportsPrevFocus = document.activeElement;
      var ov = document.createElement("div");
      ov.id = "eng-br-reports"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", title); ov.dir = "rtl"; ov.lang = "he";
      ov.innerHTML = '<div class="eng-br-reports-card"><div class="eng-br-reports-head"><h2>' + title + '</h2>'
        + '<button type="button" class="eng-br-reports-x">סגירה</button></div>'
        + '<iframe title="' + title + '" src="' + url.replace(/"/g, "%22") + '"></iframe></div>';
      ov.addEventListener("click", function (e) { if (e.target === ov) closeReportsOverlay(); });
      ov.querySelector(".eng-br-reports-x").addEventListener("click", function () { closeReportsOverlay(); });
      (document.body || document.documentElement).appendChild(ov);
      reportsOv = ov;
      document.addEventListener("keydown", reportsKey, true);
      try { ov.querySelector(".eng-br-reports-x").focus({ preventScroll: true }); } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  try {
    window.addEventListener("message", function (e) {
      if (!reportsOv || e.origin !== location.origin) return;
      if (e.data && e.data.type === "eng-reports-close") closeReportsOverlay();
    });
  } catch (e) {}
  function goToAdmin() {
    if (openReportsOverlay()) return;
    try {
      var url = adminBugsUrl();
      var from = sameOriginPath();
      if (from && !/\/admin\/bugs\.html$/i.test(location.pathname)) {
        url += (url.indexOf("?") >= 0 ? "&" : "?") + "from=" + encodeURIComponent(from);
      }
      location.href = url;
    } catch (e) {}
  }
  function onBtnActivate() {
    if (isOwnerUser()) goToAdmin();
    else openDialog();
  }
  function placeButton() {
    var btn = $("eng-br-btn");
    if (!btn || btn.hidden || btn.classList.contains("eng-br-hide")) return;
    if (openState && openState.open) return;
    if (dragging || snapping) return;
    var vw = window.innerWidth || document.documentElement.clientWidth || 0;
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    if (!vw || !vh) return;
    var safe = readSafe();
    var pad = 8;
    var size = btn.offsetWidth || 48;
    if (userMoved) {
      var cur = btn.getBoundingClientRect();
      applyPos(cur.left, cur.top);
      return;
    }
    var gap = 8;
    var right = pad + safe.right;
    var bottom = pad + safe.bottom;
    btn.style.top = "auto";
    btn.style.left = "auto";
    btn.style.transform = "none";
    btn.style.right = right + "px";
    markBadgeEdge();
    btn.style.bottom = bottom + "px";
    var br = btn.getBoundingClientRect();
    var need = bottom;
    var nodes;
    try { nodes = document.querySelectorAll(CONTROL_SEL); } catch (e) { nodes = []; }
    for (var i = 0; i < nodes.length; i++) {
      var r = visibleBox(nodes[i]);
      if (!r) continue;
      if (r.width > vw * 0.9 && r.height > vh * 0.45) continue;
      if (r.bottom < vh * 0.5) continue;
      if (r.right < br.left - gap || r.left > br.right + gap) continue;
      if (r.bottom < vh * 0.5) continue;
      if (r.bottom <= br.top + 1) continue;
      var raise = (vh - r.top) + gap;
      if (raise > need) need = raise;
    }
    var maxBottom = Math.min(Math.floor(vh * 0.55), vh - size - pad);
    if (need > maxBottom) need = maxBottom;
    if (need < bottom) need = bottom;
    btn.style.bottom = need + "px";
  }
  function schedulePlace() {
    if (placeTimer) cancelAnimationFrame(placeTimer);
    placeTimer = requestAnimationFrame(function () { placeTimer = 0; placeButton(); });
  }
  function startPlacing() {
    if (placeStarted) { schedulePlace(); return; }
    placeStarted = true;
    schedulePlace();
    window.addEventListener("resize", schedulePlace);
    window.addEventListener("orientationchange", schedulePlace);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", schedulePlace);
      window.visualViewport.addEventListener("scroll", schedulePlace);
    }
    try {
      var mo = new MutationObserver(function () { schedulePlace(); });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
    } catch (e) {}
    setInterval(schedulePlace, 1000);
  }

  function ensureUi() {
    injectCss();
    if ($("eng-br-root")) return;
    var root = document.createElement("div");
    root.id = "eng-br-root";
    root.innerHTML = ""
      + '<button type="button" id="eng-br-btn" aria-label="דיווח על תקלה" title="דיווח על תקלה">'
      + '<span id="eng-br-icon">' + BUG_SVG + "</span>"
      + '<span id="eng-br-badge" hidden></span></button>'
      + '<div id="eng-br-dlg" hidden dir="rtl" lang="he" role="dialog" aria-modal="true" aria-labelledby="eng-br-title">'
      + '  <div id="eng-br-card">'
      + "    <h2 id=\"eng-br-title\">דיווח על תקלה</h2>"
      + '    <img id="eng-br-preview" alt="תצוגה מקדימה של הצילום" hidden>'
      + '    <div id="eng-br-noshot" hidden>בלי צילום מסך</div>'
      + '    <div id="eng-br-shotbtns">'
      + '      <button type="button" id="eng-br-remove">הסרת הצילום</button>'
      + '      <label for="eng-br-file">החלפה בתמונה מהטלפון</label>'
      + '      <input id="eng-br-file" type="file" accept="image/*">'
      + "    </div>"
      + '    <label for="eng-br-desc">מה קרה?</label>'
      + '    <textarea id="eng-br-desc" maxlength="' + MAX_DESC + '" placeholder="כתבו בקצרה מה לא עבד"></textarea>'
      + '    <div id="eng-br-count">0 / ' + MAX_DESC + "</div>"
      + '    <div id="eng-br-row">'
      + '      <button type="button" id="eng-br-send">שלח</button>'
      + '      <button type="button" id="eng-br-cancel">ביטול</button>'
      + "    </div>"
      + '    <p id="eng-br-msg" role="status"></p>'
      + "  </div>"
      + "</div>";
    (document.body || document.documentElement).appendChild(root);
    var btn = $("eng-br-btn");
    var ignoreClick = false;
    btn.addEventListener("pointerdown", onBtnPointerDown);
    btn.addEventListener("pointermove", onBtnPointerMove);
    btn.addEventListener("pointerup", function (e) {
      var wasLong = longFired;
      var moved = onBtnPointerUp(e);
      if (moved || wasLong) ignoreClick = true;
      else onBtnActivate();
    });
    btn.addEventListener("pointercancel", function (e) {
      ignoreClick = !!(dragStart && dragStart.moved) || longFired;
      cancelLongPress();
      onBtnPointerUp(e);
    });
    btn.addEventListener("click", function (e) {
      if (ignoreClick) { e.preventDefault(); e.stopPropagation(); ignoreClick = false; }
    });
    btn.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onBtnActivate(); }
    });
    $("eng-br-cancel").addEventListener("click", function () { closeDialog(); });
    $("eng-br-send").addEventListener("click", function () { submit(); });
    $("eng-br-remove").addEventListener("click", function () { setShot(""); });
    $("eng-br-file").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        compress(String(rd.result || "")).then(setShot).catch(function () {
          setMsg("לא הצלחתי לקרוא את התמונה.", true);
        });
      };
      rd.readAsDataURL(f);
    });
    $("eng-br-desc").addEventListener("input", onDesc);
    $("eng-br-dlg").addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); closeDialog(); }
    });
  }
  function setMsg(text, err) {
    var el = $("eng-br-msg");
    if (!el) return;
    el.textContent = text || "";
    el.className = text ? (err ? "err" : "ok") : "";
  }
  function setShot(dataUrl) {
    if (!openState) return;
    openState.shot = dataUrl || "";
    var img = $("eng-br-preview"), no = $("eng-br-noshot"), rm = $("eng-br-remove");
    if (openState.shot) {
      img.src = openState.shot;
      img.hidden = false;
      no.hidden = true;
      if (rm) rm.disabled = false;
    } else {
      img.removeAttribute("src");
      img.hidden = true;
      no.hidden = false;
      if (rm) rm.disabled = true;
    }
  }
  function onDesc() {
    var t = $("eng-br-desc");
    var n = (t && t.value || "").length;
    var c = $("eng-br-count");
    if (c) {
      c.textContent = n + " / " + MAX_DESC;
      c.classList.toggle("over", n > MAX_DESC);
    }
    var send = $("eng-br-send");
    if (send && openState && !openState.sending) {
      send.disabled = n < 1 || n > MAX_DESC;
    }
  }
  function rateKey(uid) {
    return "englishia.bugReport.lastAt." + (uid || "guest");
  }
  function remainingWait(uid) {
    try {
      var raw = localStorage.getItem(rateKey(uid));
      var t = raw ? +raw : 0;
      var left = RATE_MS - (Date.now() - t);
      return left > 0 ? left : 0;
    } catch (e) { return 0; }
  }
  function markSent(uid) {
    try { localStorage.setItem(rateKey(uid), String(Date.now())); } catch (e) {}
  }

  function loadHtml2Canvas() {
    if (global.html2canvas) return Promise.resolve(global.html2canvas);
    if (h2cP) return h2cP;
    h2cP = new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = scriptDir + "html2canvas.min.js";
      s.onload = function () {
        if (global.html2canvas) res(global.html2canvas);
        else rej(new Error("html2canvas-missing"));
      };
      s.onerror = function () { rej(new Error("html2canvas-load")); };
      document.head.appendChild(s);
    });
    return h2cP;
  }
  function canvasShot() {
    var nodes = document.querySelectorAll("canvas");
    var best = null, bestA = 0;
    for (var i = 0; i < nodes.length; i++) {
      var c = nodes[i];
      var r = c.getBoundingClientRect();
      var a = Math.max(0, r.width) * Math.max(0, r.height);
      if (a > bestA && r.width >= 40 && r.height >= 40) { best = c; bestA = a; }
    }
    if (!best) return "";
    try { return best.toDataURL("image/png"); } catch (e) { return ""; }
  }
  function capture() {
    var btn = $("eng-br-btn");
    if (btn) btn.classList.add("eng-br-hide");
    fire("englishia-bugreport-capture");
    return waitFrames(3).then(function () {
      return loadHtml2Canvas().then(function (h2c) {
        var w = window.innerWidth || document.documentElement.clientWidth || 1;
        var h = window.innerHeight || document.documentElement.clientHeight || 1;
        var sx = window.scrollX || window.pageXOffset || 0;
        var sy = window.scrollY || window.pageYOffset || 0;
        return h2c(document.documentElement, {
          useCORS: true,
          allowTaint: true,
          logging: false,
          width: w,
          height: h,
          windowWidth: w,
          windowHeight: h,
          x: sx,
          y: sy,
          scrollX: -sx,
          scrollY: -sy,
          scale: Math.min(1, MAX_EDGE / Math.max(w, h, 1)),
          ignoreElements: function (el) {
            return !!(el && (el.id === "eng-br-root" || (el.closest && el.closest("#eng-br-root"))));
          }
        }).then(function (cv) { return cv.toDataURL("image/png"); });
      }).catch(function () { return canvasShot(); });
    }).then(function (url) {
      if (!url || url.length < 100) url = canvasShot();
      if (!url) return "";
      return compress(url);
    }).finally(function () {
      /* Stay hidden while the dialog is open so the button cannot sit over שלח/ביטול. */
      if (!(openState && openState.open) && btn) btn.classList.remove("eng-br-hide");
    });
  }
  function compress(dataUrl) {
    return new Promise(function (resolve, reject) {
      if (!dataUrl) return resolve("");
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var scale = Math.min(1, MAX_EDGE / Math.max(w, h, 1));
          var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
          var c = document.createElement("canvas");
          c.width = cw; c.height = ch;
          var ctx = c.getContext("2d");
          ctx.fillStyle = "#111";
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          var q = 0.72, out = "";
          for (var i = 0; i < 8; i++) {
            out = c.toDataURL("image/jpeg", q);
            if (out.length <= MAX_DATA_URL) break;
            if (q > 0.45) { q -= 0.12; continue; }
            cw = Math.max(1, Math.round(cw * 0.8));
            ch = Math.max(1, Math.round(ch * 0.8));
            var n = document.createElement("canvas");
            n.width = cw; n.height = ch;
            n.getContext("2d").drawImage(c, 0, 0, cw, ch);
            c = n;
            q = 0.62;
          }
          if (out.length > MAX_DATA_URL) out = "";
          resolve(out);
        } catch (e) { reject(e); }
      };
      img.onerror = function () { reject(new Error("image")); };
      img.src = dataUrl;
    });
  }

  function openDialog() {
    if (openState && openState.open) return;
    ensureUi();
    lastFocus = document.activeElement;
    openState = { open: true, shot: "", sending: false, paused: true };
    fire("englishia-bugreport-pause");
    var dlg = $("eng-br-dlg");
    var btn = $("eng-br-btn");
    if (btn) btn.classList.add("eng-br-hide");
    setMsg("");
    $("eng-br-desc").value = "";
    onDesc();
    setShot("");
    capture().then(function (url) {
      if (openState && openState.open) setShot(url || "");
    }).catch(function () {
      if (openState && openState.open) setShot("");
    }).then(function () {
      dlg.hidden = false;
      try { $("eng-br-desc").focus(); } catch (e) {}
    });
  }
  function closeDialog() {
    var st = openState;
    openState = null;
    var dlg = $("eng-br-dlg");
    if (dlg) dlg.hidden = true;
    var btn = $("eng-br-btn");
    if (btn) btn.classList.remove("eng-br-hide");
    setMsg("");
    schedulePlace();
    if (st && st.paused) fire("englishia-bugreport-resume");
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }
  function toast(text) {
    var t = document.createElement("div");
    t.id = "eng-br-toast";
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  function loadSdk() {
    if (sdkP) return sdkP;
    sdkP = Promise.all([
      import(SDK + "firebase-app.js"),
      import(SDK + "firebase-auth.js"),
      import(SDK + "firebase-firestore.js")
    ]);
    return sdkP;
  }
  function connectEmu(A, F, auth, db) {
    if (!emuOn()) return;
    try { A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); } catch (e) {}
    try { F.connectFirestoreEmulator(db, "127.0.0.1", 8085); } catch (e) {}
  }
  function getDbForUser() {
    return loadSdk().then(function (m) {
      var appM = m[0], A = m[1], F = m[2];
      var main = appM.getApps().filter(function (a) { return a.name === "englishia"; })[0]
        || appM.initializeApp(CONFIG, "englishia");
      var auth = A.getAuth(main);
      var db;
      try { db = F.initializeFirestore(main, { experimentalForceLongPolling: true }); } catch (e) { db = F.getFirestore(main); }
      connectEmu(A, F, auth, db);
      var user = auth.currentUser;
      if (user) return { A: A, F: F, auth: auth, db: db, user: user, guest: false };
      var ready = (global.EnglishiaAuth && global.EnglishiaAuth.ready) ? global.EnglishiaAuth.ready() : Promise.resolve();
      return Promise.resolve(ready).catch(function () {}).then(function () {
        user = auth.currentUser;
        if (user) return { A: A, F: F, auth: auth, db: db, user: user, guest: false };
        var bugs = appM.getApps().filter(function (a) { return a.name === "englishia-bugs"; })[0]
          || appM.initializeApp(CONFIG, "englishia-bugs");
        var bAuth = A.getAuth(bugs);
        var bDb;
        try { bDb = F.initializeFirestore(bugs, { experimentalForceLongPolling: true }); } catch (e) { bDb = F.getFirestore(bugs); }
        connectEmu(A, F, bAuth, bDb);
        if (bAuth.currentUser) return { A: A, F: F, auth: bAuth, db: bDb, user: bAuth.currentUser, guest: true };
        return A.signInAnonymously(bAuth).then(function (cred) {
          return { A: A, F: F, auth: bAuth, db: bDb, user: cred.user, guest: true };
        });
      });
    });
  }
  function payload(uid, name, username) {
    var g = gameInfo();
    var desc = String($("eng-br-desc") && $("eng-br-desc").value || "").trim();
    if (desc.length > MAX_DESC) desc = desc.slice(0, MAX_DESC);
    var shot = (openState && openState.shot) || "";
    return {
      uid: uid,
      studentName: String(name || "אורח").slice(0, 20) || "אורח",
      username: String(username || "").slice(0, 15),
      gameId: g.gameId,
      gameVersion: g.gameVersion,
      description: desc,
      screenshot: shot,
      hasScreenshot: !!shot,
      userAgent: String(navigator.userAgent || "").slice(0, 400),
      screen: String((screen && screen.width) || window.innerWidth) + "x" + String((screen && screen.height) || window.innerHeight),
      roomCode: roomCode(),
      status: "open",
      source: /\/demo\//.test(location.pathname) ? "demo" : "site",
      createdAt: null
    };
  }
  function submit() {
    if (!openState || openState.sending) return;
    var desc = String($("eng-br-desc") && $("eng-br-desc").value || "").trim();
    if (!desc) { setMsg("כתבו בקצרה מה קרה.", true); return; }
    if (desc.length > MAX_DESC) { setMsg("התיאור ארוך מדי (עד " + MAX_DESC + " תווים).", true); return; }
    var stu = studentInfo();
    var wait = remainingWait(stu.uid || "guest");
    if (wait > 0) {
      setMsg("אפשר לשלוח דיווח אחד בדקה. נסו שוב בעוד " + Math.ceil(wait / 1000) + " שניות.", true);
      return;
    }
    openState.sending = true;
    $("eng-br-send").disabled = true;
    setMsg("שולח…");
    var write = mockWriter ? Promise.resolve(mockWriter(payload(stu.uid || "guest", stu.studentName, stu.username)))
      : getDbForUser().then(function (ctx) {
        var F = ctx.F, db = ctx.db, user = ctx.user;
        var data = payload(user.uid, stu.studentName, stu.username);
        data.uid = user.uid;
        data.createdAt = F.serverTimestamp();
        var batch = F.writeBatch(db);
        batch.set(F.doc(db, "bugReportMeta", user.uid), { lastAt: F.serverTimestamp() });
        batch.set(F.doc(F.collection(db, "bugReports")), data);
        return batch.commit();
      });
    write.then(function () {
      markSent(stu.uid || "guest");
      setMsg("הדיווח נשלח. תודה.", false);
      toast("הדיווח נשלח. תודה.");
      setTimeout(function () { closeDialog(); }, 700);
    }).catch(function (e) {
      var code = (e && (e.code || e.message)) || "";
      var msg = "השליחה נכשלה. בדקו את החיבור ונסו שוב.";
      if (String(code).indexOf("permission") !== -1) msg = "השרת עדיין לא מאשר דיווחים (כללי האבטחה). הדיווח לא נשמר.";
      if (String(code).indexOf("admin-restricted-operation") !== -1 || String(code).indexOf("operation-not-allowed") !== -1 || String(code).indexOf("auth/admin") !== -1) {
        msg = "דיווח כאורח עדיין לא פעיל בשרת. התחברו לחשבון אינגלישיה ונסו שוב.";
      }
      setMsg(msg, true);
      if (openState) openState.sending = false;
      onDesc();
    });
  }

  function isTeacherSignup(r) {
    r = r || {};
    return r.type === "teacherSignup" || r.gameId === "teacher-signup";
  }
  function notifyTeacherSignup(info) {
    info = info || {};
    if (mockWriter) {
      return Promise.resolve(mockWriter({
        op: "teacherSignup",
        type: "teacherSignup",
        studentName: String(info.name || info.studentName || "מורה").slice(0, 20) || "מורה",
        username: String(info.username || "").slice(0, 15),
        email: String(info.email || "").slice(0, 80),
        status: "open"
      }));
    }
    return getDbForUser().then(function (ctx) {
      var F = ctx.F, db = ctx.db, user = ctx.user;
      if (!user || user.isAnonymous) return Promise.reject({ heb: "צריך חשבון כדי לשלוח בקשת מורה." });
      var data = {
        uid: user.uid,
        studentName: String(info.name || info.studentName || "מורה").slice(0, 20) || "מורה",
        username: String(info.username || "").slice(0, 15),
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
        email: String(info.email || user.email || "").slice(0, 80)
      };
      var batch = F.writeBatch(db);
      batch.set(F.doc(db, "bugReportMeta", user.uid), { lastAt: F.serverTimestamp() });
      batch.set(F.doc(F.collection(db, "bugReports")), data);
      return batch.commit();
    });
  }
  function applyRoleDecision(rec, dec) {
    rec = rec || {};
    if (!isTeacherSignup(rec)) return Promise.resolve();
    if (dec !== "approved" && dec !== "rejected") return Promise.resolve();
    if (global.EnglishiaTeacher && typeof EnglishiaTeacher.applyOwnerDecision === "function") {
      return EnglishiaTeacher.applyOwnerDecision(rec, dec);
    }
    return Promise.resolve();
  }
  function markDecision(id, decision, recHint) {
    var dec = decision === "approved" || decision === "rejected" ? decision : "";
    if (mockList && mockWriter) {
      return Promise.resolve(mockWriter({ op: "decision", id: id, decision: dec, done: !!dec })).then(function (r) {
        return applyRoleDecision(recHint || { id: id, type: "teacherSignup" }, dec).then(function () { return r; });
      });
    }
    return getDbForUser().then(function (ctx) {
      var F = ctx.F, db = ctx.db;
      var patch = {
        status: dec ? "done" : "open",
        resolvedAt: dec ? F.serverTimestamp() : null,
        decision: dec || null
      };
      return F.updateDoc(F.doc(db, "bugReports", id), patch).then(function () {
        return F.getDoc(F.doc(db, "bugReports", id)).then(function (s) {
          var rec = (s && s.exists && s.exists()) ? s.data() : (recHint || {});
          rec.id = rec.id || id;
          return applyRoleDecision(rec, dec);
        });
      });
    });
  }
  function listReports() {
    if (mockList) return Promise.resolve(mockList());
    return getDbForUser().then(function (ctx) {
      var F = ctx.F, db = ctx.db;
      var q = F.query(F.collection(db, "bugReports"), F.orderBy("createdAt", "desc"));
      return F.getDocs(q).then(function (snap) {
        var out = [];
        snap.forEach(function (doc) {
          var d = doc.data() || {};
          d.id = doc.id;
          out.push(d);
        });
        return out;
      });
    });
  }
  function markDone(id, done) {
    if (mockList && mockWriter) return Promise.resolve(mockWriter({ op: "done", id: id, done: done }));
    return getDbForUser().then(function (ctx) {
      var F = ctx.F, db = ctx.db;
      return F.updateDoc(F.doc(db, "bugReports", id), {
        status: done ? "done" : "open",
        resolvedAt: done ? F.serverTimestamp() : null
      });
    });
  }

  function isOwnerUser() {
    if (mockOwner === true) return true;
    if (mockOwner === false) return false;
    try { return !!(global.EnglishiaAuth && global.EnglishiaAuth.isOwner); } catch (e) { return false; }
  }
  function formatBadge(n) {
    n = Math.max(0, Math.floor(+n || 0));
    if (n <= 0) return "";
    if (n > 99) return "99+";
    return String(n);
  }
  var lastBugCount = 0;
  var lastTeacherCount = 0;
  var countListeners = [];
  function badgeTargets(el) {
    if (el) return [el];
    var out = [];
    var b = $("eng-br-badge"); if (b) out.push(b);
    var t = $("bugs-tab-badge"); if (t) out.push(t);
    try {
      var extras = document.querySelectorAll("[data-eng-br-badge]");
      for (var i = 0; i < extras.length; i++) out.push(extras[i]);
    } catch (e) {}
    return out;
  }
  function teacherBadgeTargets() {
    var out = [];
    var t = $("teachers-tab-badge"); if (t) out.push(t);
    try {
      var extras = document.querySelectorAll("[data-eng-tr-req-badge]");
      for (var i = 0; i < extras.length; i++) out.push(extras[i]);
    } catch (e) {}
    return out;
  }
  function paintCountBadge(node, n) {
    if (!node) return;
    var text = formatBadge(n);
    if (!text) { node.hidden = true; node.classList.remove("on"); node.textContent = ""; }
    else { node.hidden = false; node.classList.add("on"); node.textContent = text; }
  }
  function emitCounts() {
    var payload = { bugs: lastBugCount, teachers: lastTeacherCount };
    for (var i = 0; i < countListeners.length; i++) {
      try { countListeners[i](payload); } catch (e) {}
    }
    try {
      document.dispatchEvent(new CustomEvent("eng-br-counts", { detail: payload }));
    } catch (e2) {}
  }
  function setBadge(n, el) {
    lastOpenCount = Math.max(0, Math.floor(+n || 0));
    lastBugCount = lastOpenCount;
    var els = badgeTargets(el);
    for (var j = 0; j < els.length; j++) paintCountBadge(els[j], lastBugCount);
  }
  function setTeacherBadge(n) {
    lastTeacherCount = Math.max(0, Math.floor(+n || 0));
    var els = teacherBadgeTargets();
    for (var j = 0; j < els.length; j++) paintCountBadge(els[j], lastTeacherCount);
  }
  function isOpenReport(d) {
    d = d || {};
    return d.status ? (d.status === "open") : (d.handled !== true);
  }
  function fallbackOpenCounts(F, db) {
    var q = F.query(F.collection(db, "bugReports"), F.orderBy("createdAt", "desc"), F.limit(200));
    return F.getDocs(q).then(function (snap) {
      var bugs = 0, teachers = 0;
      snap.forEach(function (doc) {
        var d = doc.data() || {};
        if (!isOpenReport(d)) return;
        if (isTeacherSignup(d)) teachers++;
        else bugs++;
      });
      return { bugs: bugs, teachers: teachers };
    });
  }
  function fetchOpenCounts() {
    if (!isOwnerUser()) return Promise.resolve({ bugs: 0, teachers: 0 });
    countQueries += 1;
    if (typeof mockCountFn === "function") {
      return Promise.resolve(mockCountFn()).then(function (v) {
        if (v && typeof v === "object") return { bugs: +v.bugs || 0, teachers: +v.teachers || 0 };
        return { bugs: +v || 0, teachers: 0 };
      });
    }
    if (mockOpenCount != null || mockTeacherCount != null) {
      return Promise.resolve({
        bugs: mockOpenCount == null ? 0 : +mockOpenCount || 0,
        teachers: mockTeacherCount == null ? 0 : +mockTeacherCount || 0
      });
    }
    return getDbForUser().then(function (ctx) {
      return fallbackOpenCounts(ctx.F, ctx.db);
    }).catch(function () { return { bugs: lastBugCount, teachers: lastTeacherCount }; });
  }
  var mockTeacherCount = null;
  function fetchOpenCount() {
    return fetchOpenCounts().then(function (c) { return c.bugs; });
  }
  function refreshCount() {
    if (!isOwnerUser()) {
      setBadge(0);
      setTeacherBadge(0);
      emitCounts();
      return Promise.resolve(0);
    }
    return fetchOpenCounts().then(function (c) {
      setBadge(c.bugs);
      setTeacherBadge(c.teachers);
      lastOpenCount = c.bugs;
      emitCounts();
      return c.bugs;
    });
  }
  function startCountWatch() {
    if (!isOwnerUser()) return;
    refreshCount();
    if (countTimer) return;
    countTimer = setInterval(function () { refreshCount(); }, 60000);
  }
  function stopCountWatch() {
    if (countTimer) { clearInterval(countTimer); countTimer = 0; }
  }
  function applyOwnerChrome() {
    var btn = $("eng-br-btn");
    var icon = $("eng-br-icon");
    var owner = isOwnerUser();
    if (btn) {
      btn.setAttribute("data-owner", owner ? "1" : "0");
      if (owner) {
        if (icon) icon.innerHTML = CHAT_SVG;
        btn.setAttribute("aria-label", "דיווחי תקלות");
        btn.setAttribute("title", "דיווחי תקלות");
      } else {
        if (icon) icon.innerHTML = BUG_SVG;
        btn.setAttribute("aria-label", "דיווח על תקלה");
        btn.setAttribute("title", "דיווח על תקלה");
      }
    }
    var tab = $("bugs-tab");
    if (tab) {
      tab.hidden = !owner;
      tab.classList.toggle("hidden", !owner);
      tab.classList.toggle("show", !!owner);
    }
    var ttab = $("teachers-tab");
    if (ttab) {
      ttab.hidden = !owner;
      ttab.classList.toggle("hidden", !owner);
      ttab.classList.toggle("show", !!owner);
    }
    if (owner) startCountWatch();
    else { stopCountWatch(); setBadge(0); }
  }
  function whenRoleKnown(cb) {
    var E = global.EnglishiaAuth;
    if (mockOwner !== null) { cb(); return; }
    if (!E || typeof E.ready !== "function") { cb(); return; }
    var done = false;
    function go() { if (done) return; done = true; cb(); }
    Promise.resolve(E.ready()).then(go).catch(go);
    setTimeout(go, 2500);
  }

  function boot() {
    injectCss();
    if (!isAdminPage()) {
      ensureUi();
      startPlacing();
    }
    whenRoleKnown(function () { applyOwnerChrome(); });
    var E = global.EnglishiaAuth;
    if (E && typeof E.onChange === "function") {
      try { E.onChange(function () { applyOwnerChrome(); }); } catch (err) {}
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  global.EnglishiaBugReport = {
    _v: VERSION,
    version: VERSION,
    open: openDialog,
    close: closeDialog,
    setGame: function (id, ver) { if (id) cfgGame = id; if (ver != null) cfgVersion = ver; },
    gameInfo: gameInfo,
    studentInfo: studentInfo,
    roomCode: roomCode,
    listReports: listReports,
    markDone: markDone,
    markDecision: markDecision,
    notifyTeacherSignup: notifyTeacherSignup,
    isTeacherSignup: isTeacherSignup,
    compress: compress,
    useMock: function (opts) {
      opts = opts || {};
      if ("write" in opts) mockWriter = opts.write || null;
      if ("list" in opts) mockList = opts.list || null;
      if ("isOwner" in opts) mockOwner = opts.isOwner == null ? null : !!opts.isOwner;
      if ("openCount" in opts) mockOpenCount = (opts.openCount == null) ? null : opts.openCount;
      if ("teacherCount" in opts) mockTeacherCount = (opts.teacherCount == null) ? null : opts.teacherCount;
      if ("count" in opts) mockCountFn = opts.count || null;
      if (opts.resetQueries) countQueries = 0;
      applyOwnerChrome();
    },
    placeButton: placeButton,
    adminBugsUrl: adminBugsUrl,
    openReports: function (cat, reportId) { return openReportsOverlay(cat, reportId); },
    openPage: function (kind, url) { return openPageOverlay(kind, null, null, url); },
    closeReports: closeReportsOverlay,
    openCount: function () { return lastBugCount; },
    openBugCount: function () { return lastBugCount; },
    openTeacherCount: function () { return lastTeacherCount; },
    onCounts: function (cb) { if (typeof cb === "function") countListeners.push(cb); },
    countQueries: function () { return countQueries; },
    refreshCount: refreshCount,
    snapTargetFrom: snapTargetFrom,
    isOwner: isOwnerUser
  };
})(window);
