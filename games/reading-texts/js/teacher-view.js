/* Reading Texts · מורה · חלון תוצאות נפרד · Demo v1.1.5 */
(function (global) {
  "use strict";
  var CHANNEL = "englishia-reading-texts-teacher-v1";
  var STORE = "rt-teacher-message-";
  var selfId = Date.now().toString(36) + Math.random().toString(36).slice(2);
  var seq = 0, channel = null, adapter = null;
  var viewers = {}, popup = null, publishTimer = null;
  var lastHtml = "", lastFlags = "", hostClosed = false, lastAiStatus = "", lastExtraStatus = "";
  var previousHide = false, sessionActive = false;
  var viewer = null;

  function room() { return global.RTRoom && global.RTRoom.state; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function countViewers() { return Object.keys(viewers).length; }
  function isOpen() { return countViewers() > 0; }

  function fallbackSend(msg) {
    try {
      var key = STORE + msg.id;
      localStorage.setItem(key, JSON.stringify(msg));
      localStorage.removeItem(key);
    } catch (e) {}
  }
  function send(msg, target) {
    msg.sender = selfId;
    msg.id = selfId + ":" + (++seq);
    msg.target = target || "";
    if (channel) {
      try { channel.postMessage(msg); return; } catch (e) {}
    }
    fallbackSend(msg);
  }
  var received = [], receivedSet = {};
  function receive(msg) {
    if (!msg || !msg.id || msg.sender === selfId || receivedSet[msg.id]) return;
    if (msg.target && msg.target !== selfId) return;
    receivedSet[msg.id] = true;
    received.push(msg.id);
    if (received.length > 300) delete receivedSet[received.shift()];
    try {
      if (viewer) viewerReceive(msg);
      else if (adapter) hostReceive(msg);
    } catch (e) { console.error(e); }
  }
  try {
    if (typeof global.BroadcastChannel === "function") {
      channel = new global.BroadcastChannel(CHANNEL);
      channel.onmessage = function (e) { receive(e.data); };
    }
  } catch (e) { channel = null; }
  global.addEventListener("storage", function (e) {
    if (!e.key || e.key.indexOf(STORE) !== 0 || !e.newValue) return;
    try { receive(JSON.parse(e.newValue)); } catch (err) {}
  });

  function controls(root) {
    return Array.prototype.slice.call(root.querySelectorAll("button,input,select,textarea,summary,[data-stu-row],#qrModal"));
  }
  function tag(root) {
    var counts = Object.create(null);
    controls(root).forEach(function (el) {
      var sig;
      if (el.id) sig = "id:" + el.id;
      else {
        var parts = [el.tagName];
        Array.prototype.forEach.call(el.attributes, function (a) {
          if ((a.name.indexOf("data-") === 0 && a.name !== "data-rt-tv") || a.name === "value") parts.push(a.name + "=" + a.value);
        });
        sig = parts.join("|");
      }
      counts[sig] = (counts[sig] || 0) + 1;
      el.setAttribute("data-rt-tv", sig + "#" + counts[sig]);
    });
  }
  function find(root, key) {
    var list = root.querySelectorAll("[data-rt-tv]");
    for (var i = 0; i < list.length; i++) if (list[i].getAttribute("data-rt-tv") === key) return list[i];
    return null;
  }

  function snapshot() {
    var r = room();
    return adapter.withDashboard(function (shadow) {
      var bar = shadow.querySelector("#rtTeacherControls");
      if (bar) bar.remove();
      var back = shadow.querySelector("#btnBack");
      if (back) back.remove();
      var title = shadow.querySelector(".rt-title-wrap");
      if (title) title.innerHTML = '<b>תוצאות למורה · חלון נפרד</b><small>החלון הזה מציג את התוצאות רק למורה</small>';
      var show = shadow.querySelector("#btnShowText");
      if (show && r.showText) {
        show.innerHTML = "<span>הפסק להציג טקסט על הלוח</span>";
      }
      var activeSelects = shadow.querySelectorAll("select");
      Array.prototype.forEach.call(activeSelects, function (s) {
        Array.prototype.forEach.call(s.options, function (o) {
          if (o.selected) o.setAttribute("selected", "");
          else o.removeAttribute("selected");
        });
      });
      tag(shadow);
      return {
        type: "state", room: r.code, round: r.round,
        html: shadow.innerHTML, hidden: !!r.hideResults, scale: adapter.scale()
      };
    });
  }

  function publish(force, target) {
    if (!adapter || !isOpen() || hostClosed) return;
    var r = room();
    if (!r || r.role !== "host" || !adapter.isHost()) return;
    var msg = snapshot();
    var flags = String(msg.hidden) + "|" + msg.scale + "|" + msg.round;
    var changed = msg.html !== lastHtml || flags !== lastFlags;
    lastHtml = msg.html;
    lastFlags = flags;
    if (target || force) send(msg, target || "");
    else if (changed) send(msg);
  }
  function changed() {
    if (!isOpen() || publishTimer || hostClosed) return;
    publishTimer = setTimeout(function () {
      publishTimer = null;
      publish(false);
    }, 40);
  }

  function restoreMain() {
    var r = room();
    popup = null;
    if (!r || r.role !== "host") return;
    r.hideResults = true;
    previousHide = false;
    sessionActive = false;
    lastHtml = "";
    if (adapter) adapter.render();
  }

  function openPopup() {
    var r = room();
    if (!r || r.role !== "host") return;
    if (!sessionActive) { previousHide = !!r.hideResults; sessionActive = true; }
    var u = new URL(location.pathname, location.origin);
    u.searchParams.set("teacherView", r.code);
    u.searchParams.set("host", selfId);
    var width = Math.min(1200, (screen.availWidth || 1280) - 40);
    var height = Math.min(800, (screen.availHeight || 800) - 60);
    try {
      if (popup && !popup.closed) popup.focus();
      else popup = global.open(u.href, "rtTeacher_" + selfId, "popup=yes,width=" + width + ",height=" + height + ",resizable=yes,scrollbars=yes");
    } catch (e) { popup = null; }
    if (!popup) {
      if (!isOpen()) sessionActive = false;
      adapter.error("החלון נחסם על ידי חוסם החלונות הקופצים. אפשרו חלונות קופצים, או פתחו את הקישור:");
      adapter.render();
      return;
    }
    r.hideResults = true;
    global.RTRoom.collapseMainDetails();
    r.qrZoomed = false;
    adapter.error("");
    adapter.render();
    try { popup.focus(); } catch (e) {}
  }

  function toggleHtml() {
    var r = room();
    return '<label class="rt-privacy-toggle"><input type="checkbox" role="switch" id="btnHideResults"' +
      (r.hideResults ? " checked" : "") + '><span>הסתר תוצאות מהלוח</span></label>';
  }
  function resultsUrl() {
    var r = room();
    var u = new URL(location.pathname, location.origin);
    if (r && r.code) {
      u.searchParams.set("teacherView", r.code);
      u.searchParams.set("host", selfId);
    }
    return u.href;
  }
  function blockedHtml() {
    if (!popupError) return "";
    return '<div class="rt-teacher-blocked" role="alert">' +
      '<span class="rt-teacher-error">' + esc(popupError) + "</span>" +
      '<a class="btn btn-primary" id="lnkTeacherViewFallback" href="' + esc(resultsUrl()) + '" target="_blank" rel="noopener">פתח תוצאות בחלון חדש</a>' +
      "</div>";
  }
  function controlsHtml(compact) {
    var r = room();
    if (!adapter || adapter.isShadow() || !r || r.role !== "host" || !adapter.isHost()) return "";
    return '<div class="rt-teacher-controls' + (compact ? " is-compact" : "") + '" id="rtTeacherControls">' +
      '<button type="button" class="btn btn-primary btn-xl rt-open-results" id="btnOpenTeacherView">פתח תוצאות בחלון חדש</button>' +
      '<span class="rt-teacher-hint">התוצאות מוצגות רק בחלון הנפרד. כדי לראות רק אתה: הגדר מסך הרחב (Windows+P) וגרור את החלון למסך המחשב</span>' +
      blockedHtml() +
      "</div>";
  }
  var popupError = "";

  function wire() {
    if (!adapter || adapter.isShadow()) return;
    var r = room();
    var b = document.getElementById("btnOpenTeacherView");
    if (b) b.onclick = openPopup;
    var t = document.getElementById("btnHideResults");
    if (t) t.onchange = function () {
      r.hideResults = true;
      if (r.hideResults) global.RTRoom.collapseMainDetails();
      r.qrZoomed = false;
      adapter.clear();
      adapter.render();
    };
  }

  function execute(msg) {
    var r = room();
    if (msg.round !== r.round) { publish(true, msg.sender); return; }
    if (msg.event === "privacy") {
      r.hideResults = true;
      if (r.hideResults) global.RTRoom.collapseMainDetails();
      adapter.clear();
      adapter.render();
      publish(true);
      return;
    }
    var before = {
      view: adapter.isHost(), show: r.showText, round: r.round,
      text: adapter.current(), muted: adapter.muted(), reveal: r.revealAnswers, qr: r.qrZoomed
    };
    var inputOnly = msg.event === "input";
    adapter.withDashboard(function (shadow) {
      tag(shadow);
      var el = find(shadow, msg.key);
      if (!el || el.disabled) return;
      if (msg.event === "click") {
        if (el.id === "qrModal") {
          r.qrZoomed = false;
          adapter.render();
        } else if (el.tagName === "BUTTON") el.click();
        else if (el.hasAttribute("data-stu-row")) el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      } else if (msg.event === "input" && el.id === "inpCustomTopic") {
        el.value = String(msg.value || "").slice(0, 200);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (msg.event === "change" && el.tagName === "INPUT" && el.type === "number") {
        el.value = String(msg.value == null ? "" : msg.value);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (msg.event === "change" && (el.tagName === "SELECT" || (el.tagName === "INPUT" && el.type === "checkbox"))) {
        if (el.type === "checkbox") el.checked = !!msg.checked;
        else el.value = String(msg.value);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (msg.event === "toggle" && el.tagName === "SUMMARY") {
        var d = el.parentElement;
        if (d && d.id === "rtHistoryDetails") r.historyOpen = !!msg.open;
        else if (d && d.hasAttribute("data-prev-details")) global.RTRoom.savePreviousDetails(d.getAttribute("data-prev-details"), !!msg.open);
      } else if (msg.event === "enter" && el.id === "inpCustomTopic") {
        el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      }
    });
    if (!inputOnly) {
      var stillProjecting = adapter.isHost() && room().showText && before.show &&
        before.round === room().round && before.text === adapter.current() &&
        before.muted === adapter.muted() && before.reveal === room().revealAnswers && before.qr === room().qrZoomed;
      if (stillProjecting && document.getElementById("hostProjectionBar")) {
        global.RTRoom.updateProjectionBar();
        changed();
      } else adapter.render();
    }
  }

  function hostReceive(msg) {
    var r = room();
    var active = r && r.role === "host" && adapter.isHost() && !hostClosed;
    if (msg.type === "hello") {
      if (!active || msg.room !== r.code || (msg.host && msg.host !== selfId)) {
        if (msg.host === selfId || (msg.room && msg.room === lastClosedRoom)) {
          send({ type: "host-closed", room: msg.room }, msg.sender);
        }
        return;
      }
      var isNew = !viewers[msg.sender];
      if (isNew && !sessionActive) {
        previousHide = !!r.hideResults;
        sessionActive = true;
        r.hideResults = true;
        global.RTRoom.collapseMainDetails();
      }
      viewers[msg.sender] = Date.now();
      if (popup && !popup.closed && msg.viewerWindow === "rtTeacher_" + selfId) popupViewer = msg.sender;
      if (isNew) adapter.render();
      publish(true, msg.sender);
      return;
    }
    if (!viewers[msg.sender]) return;
    if (msg.type === "ping") {
      viewers[msg.sender] = Date.now();
      if (active) send({ type: "alive", room: r.code }, msg.sender);
      return;
    }
    if (msg.type === "bye") {
      delete viewers[msg.sender];
      if (!isOpen()) {
        /* A refreshed results window reconnects; don't flash results on the board during its reload. */
        if (popup && !popup.closed) {
          setTimeout(checkPopup, 0);
        } else restoreMain();
      }
      return;
    }
    if (msg.type === "command" && active && msg.room === r.code) {
      viewers[msg.sender] = Date.now();
      execute(msg);
      if (isOpen() && msg.event !== "input") publish(false);
    }
  }

  function checkPopup() {
    if (!popup || !adapter) return;
    if (popup.closed) {
      popup = null;
      if (isOpen()) {
        /* Keep any separately opened results windows alive. */
        var now = Date.now();
        Object.keys(viewers).forEach(function (id) {
          if (popupViewer === id) delete viewers[id];
        });
      }
      popupViewer = "";
      if (!isOpen()) restoreMain();
      return;
    }
  }
  var popupViewer = "";
  var lastClosedRoom = "";

  function roomClosed(code) {
    if (!code) return;
    lastClosedRoom = code;
    Object.keys(viewers).forEach(function (id) {
      send({ type: "room-closed", room: code }, id);
    });
    if (popup && !popup.closed && !isOpen()) send({ type: "room-closed", room: code, host: selfId });
    viewers = {};
    popup = null;
    popupViewer = "";
    previousHide = false;
    sessionActive = false;
    lastHtml = "";
    if (room()) room().hideResults = true;
  }

  global.addEventListener("pagehide", function () {
    if (viewer) {
      send({ type: "bye", room: viewer.room });
      return;
    }
    if (adapter) {
      var r = room();
      if (r && r.role === "host") {
        send({ type: "host-closed", room: r.code, host: selfId });
        hostClosed = true;
      }
    }
  });
  global.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    if (viewer) {
      viewerDisconnected(false);
      viewerHello();
    } else if (hostClosed) {
      hostClosed = false;
      changed();
    }
  });

  setInterval(function () {
    if (viewer) {
      if (!viewer.connected) {
        if (!viewer.closed) viewerHello();
        if (Date.now() - viewer.started > 5000) viewerDisconnected(true);
      } else {
        send({ type: "ping", room: viewer.room }, viewer.host);
        if (Date.now() - viewer.last > 20000) viewerDisconnected(true);
      }
      return;
    }
    if (!adapter) return;
    checkPopup();
    var removed = false;
    Object.keys(viewers).forEach(function (id) {
      if (popup && !popup.closed && id === popupViewer) return;
      if (Date.now() - viewers[id] > 20000) { delete viewers[id]; removed = true; }
    });
    if (removed && !isOpen() && !(popup && !popup.closed)) restoreMain();
  }, 1500);
  setInterval(function () { if (!viewer && popup) checkPopup(); }, 300);

  function viewerHello() {
    send({ type: "hello", room: viewer.room, host: viewer.expectedHost, viewerWindow: global.name || "" });
  }
  function viewerDisconnected(show) {
    viewer.connected = false;
    viewer.lastHtml = "";
    if (show) {
      viewer.closed = true;
      document.getElementById("app").innerHTML =
        '<main class="rt-shell"><section class="rt-panel rt-teacher-disconnected" id="rtTeacherDisconnected" role="alert">' +
        '<h1>החלון הראשי נסגר</h1><p>פתחו חלון תוצאות חדש מתוך החלון הראשי של המורה.</p>' +
        '<button type="button" class="btn" id="btnCloseTeacherView">סגירת החלון</button></section></main>';
      document.getElementById("btnCloseTeacherView").onclick = function () { global.close(); };
    }
  }

  function viewerRender(msg) {
    var app = document.getElementById("app");
    var signature = msg.html + "\n<!--" + msg.hidden + "-->";
    if (viewer.connected && signature === viewer.lastHtml) {
      viewer.round = msg.round;
      return;
    }
    var active = document.activeElement;
    var key = active && active.getAttribute ? active.getAttribute("data-rt-tv") : "";
    if (active && active.id === "rtPopupPrivacy") key = "__privacy";
    var start = null, end = null, value = null;
    try {
      if (active && (active.tagName === "TEXTAREA" || (active.tagName === "INPUT" && active.type === "text"))) {
        start = active.selectionStart; end = active.selectionEnd; value = active.value;
      }
    } catch (e) {}
    var y = global.scrollY;
    viewer.updating = true;
    app.innerHTML =
      '<div class="rt-private-banner"><span>חלון פרטי למורה · קוד חדר <b dir="ltr">' + esc(viewer.room) + "</b></span>" +
      '<span>התוצאות מוסתרות מהלוח הראשי</span></div>' +
      msg.html;
    viewer.connected = true;
    viewer.closed = false;
    viewer.lastHtml = signature;
    viewer.round = msg.round;
    viewer.historyOpen = !!(document.getElementById("rtHistoryDetails") && document.getElementById("rtHistoryDetails").open);
    global.scrollTo(0, y);
    var restore = key === "__privacy" ? document.getElementById("rtPopupPrivacy") : key ? find(app, key) : null;
    if (restore && !restore.disabled) {
      if (value !== null) restore.value = value;
      restore.focus({ preventScroll: true });
      try { if (start !== null) restore.setSelectionRange(start, end); } catch (e) {}
    }
    viewer.updating = false;
    if (msg.scroll) {
      var panel = document.getElementById("hostNewTextPanel");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function viewerReceive(msg) {
    if (msg.room !== viewer.room) return;
    if (viewer.expectedHost && msg.sender !== viewer.expectedHost) return;
    if (msg.type === "state") {
      viewer.host = msg.sender;
      viewer.last = Date.now();
      document.documentElement.style.setProperty("--text-scale", String(viewer.scale || 1));
      var wasSettings = viewer.settingsOpen;
      viewerRender(msg);
      var drillEl = document.getElementById("rtDrill");
      var drillKey = drillEl ? drillEl.getAttribute("data-open-drill") : "";
      if (drillKey && drillKey !== viewer.drillKey) drillEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      viewer.drillKey = drillKey;
      var nowSettings = !!document.getElementById("hostNewTextPanel");
      viewer.settingsOpen = nowSettings;
      if (!wasSettings && nowSettings) {
        var panel = document.getElementById("hostNewTextPanel");
        if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else if (msg.type === "ai-status") {
      if (viewer.connected) document.querySelectorAll("[data-ai-status]").forEach(function (el) {
        if (el.textContent !== msg.text) el.textContent = msg.text;
      });
    } else if (msg.type === "extra-status") {
      if (viewer.connected) document.querySelectorAll("[data-extra-status]").forEach(function (el) { el.textContent = msg.text; });
    } else if (msg.type === "alive") {
      viewer.last = Date.now();
    } else if (msg.type === "host-closed" || msg.type === "room-closed") {
      viewerDisconnected(true);
      if (msg.type === "room-closed") {
        var p = document.querySelector("#rtTeacherDisconnected p");
        if (p) p.textContent = "החדר נסגר בחלון הראשי. אפשר לסגור את החלון הזה.";
      }
    }
  }

  function command(event, el, extra) {
    if (!viewer || !viewer.connected) return;
    var msg = { type: "command", room: viewer.room, round: viewer.round, event: event, key: el ? el.getAttribute("data-rt-tv") : "" };
    if (extra) Object.assign(msg, extra);
    send(msg, viewer.host);
  }

  function startViewer(code, host) {
    viewer = {
      room: String(code || ""), expectedHost: String(host || ""), host: "",
      connected: false, closed: false, started: Date.now(), last: 0,
      lastHtml: "", round: 0, settingsOpen: false, historyOpen: false
    };
    document.title = "תוצאות למורה · טקסטים לקריאה · Englishia";
    document.body.classList.add("rt-teacher-view");
    document.getElementById("app").innerHTML = '<main class="rt-shell"><section class="rt-panel"><h1>פותח את חלון התוצאות...</h1></section></main>';
    var app = document.getElementById("app");
    app.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest("a")) {
        var link = t.closest("a");
        if (link.id === "lnkMyReports") { window.location.href = "reports.html"; return; }
        e.preventDefault(); return;
      }
      if (t.closest("summary")) return;
      var el = t.closest("[data-rt-tv]");
      if (!el || !app.contains(el)) return;
      if (el.matches("input,select,textarea")) return;
      if (el.id === "qrModal" && t !== el) return;
      e.preventDefault();
      if (el.id === "btnFontUp" || el.id === "btnFontDown") {
        viewer.scale = el.id === "btnFontUp" ? Math.min(1.5, (viewer.scale || 1) + 0.1) : Math.max(0.8, (viewer.scale || 1) - 0.1);
        document.documentElement.style.setProperty("--text-scale", String(viewer.scale));
        return;
      }
      if (el.hasAttribute("data-stu-row")) {
        if (t.closest("button,input,select,textarea,a")) return;
      }
      if (!el.disabled) command("click", el);
    });
    app.addEventListener("input", function (e) {
      var el = e.target;
      if (el.id === "inpCustomTopic") command("input", el, { value: el.value });
    });
    app.addEventListener("change", function (e) {
      var el = e.target;
      if (el.id === "rtPopupPrivacy") { command("privacy", null, { checked: el.checked }); return; }
      if (el.matches("[data-rt-tv]") && (el.tagName === "SELECT" || el.type === "checkbox" || el.type === "number"))
        command("change", el, { value: el.value, checked: !!el.checked });
    });
    app.addEventListener("keydown", function (e) {
      var row = e.target;
      if (row && row.hasAttribute && row.hasAttribute("data-stu-row") && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        command("click", row);
        return;
      }
      if (e.key === "Enter" && e.target.id === "inpCustomTopic") {
        e.preventDefault();
        command("enter", e.target);
      }
    });
    app.addEventListener("toggle", function (e) {
      var d = e.target;
      if (d && d.hasAttribute && d.hasAttribute("data-prev-details") && d.isConnected) {
        var initial = d.hasAttribute("open");
        if (initial !== d.open) {
          if (d.open) d.setAttribute("open", ""); else d.removeAttribute("open");
          var sum = d.querySelector("summary");
          if (sum) command("toggle", sum, { open: d.open });
        }
        return;
      }
      if (!d || d.id !== "rtHistoryDetails" || !d.isConnected) return;
      if (d.open === viewer.historyOpen) return;
      viewer.historyOpen = d.open;
      var summary = d.querySelector("summary");
      if (summary) command("toggle", summary, { open: d.open });
    }, true);
    viewerHello();
  }

  global.RTTeacher = {
    init: function (a) {
      adapter = a;
      adapter.error = function (message) { popupError = message; };
    },
    changed: changed,
    controlsHtml: controlsHtml,
    wire: wire,
    roomClosed: roomClosed,
    startViewer: startViewer,
    isViewer: function () { return !!viewer; },
    isOpen: isOpen,
    extraStatus: function (text) {
      if (!isOpen() || hostClosed || text === lastExtraStatus) return;
      lastExtraStatus = text;
      send({ type: "extra-status", room: room().code, text: text });
    },
    aiStatus: function (text) {
      if (!isOpen() || hostClosed || text === lastAiStatus) return;
      lastAiStatus = text;
      send({ type: "ai-status", room: room().code, text: text });
    }
  };
})(window);
