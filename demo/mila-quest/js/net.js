/* Mila Quest 12.5.0 - online race room transport (copied from Memory Game 1.1.x). Reuses the Word Race 1.0.15 relay client (relay v2 Durable Object):
   WebSocket first; a phone whose WebSocket has not opened after 4 s also tries the HTTPS fallback
   (EventSource ?transport=sse + POST /room/.../send) and the first to open wins.
   Only englishia-relay.amirkhourykh.workers.dev is used. The host (projector / room creator) is authoritative.
   © 2026 Amir · Englishia */
(function () {
"use strict";
var NS = "englishia-mila-online-v1-";
var URLP = new URLSearchParams(location.search);
var RELAY_URL = "wss://englishia-relay.amirkhourykh.workers.dev";
var RELAY_URLS = [RELAY_URL], relayIdx = 0;
try { var _r = (window.__ENG_RELAY || URLP.get("engrelay") || ""); if (_r) { RELAY_URL = String(_r).replace(/\/$/, ""); RELAY_URLS = [RELAY_URL]; } } catch (e) {}
function relayConnect(code, role, cid, onMsg, onState) {
  var R = { ws: null, es: null, closed: false, open: false, hasHost: null, everOpen: false, via: "" };
  var path = "/room/" + encodeURIComponent(NS + code), q = "?role=" + encodeURIComponent(role) + "&cid=" + encodeURIComponent(cid);
  function st(ev, a) { try { onState && onState(ev, a); } catch (e) {} }
  function handle(raw) {
    var m;
    try { m = JSON.parse(raw); } catch (e2) { return; }
    if (!m) return;
    if (m.t === "_ready") { R.hasHost = !!m.hasHost; st("ready", R.hasHost); return; }
    if (role === "player" && !(typeof m.cid === "string" && m.cid.indexOf("host-") === 0)) return;
    onMsg(m);
  }
  function wsAttempt(base, done) {
    var opened = false, ws, guard;
    try { ws = new WebSocket(base + path + q); } catch (e) { done(false); return null; }
    var A = { kind: "ws", ws: ws, dead: false, kill: function () { A.dead = true; clearTimeout(guard); try { ws.close(); } catch (e0) {} } };
    guard = setTimeout(function () { if (!opened) { A.dead = true; try { ws.close(); } catch (e0) {} } }, 6000);
    ws.onopen = function () { if (A.dead) { try { ws.close(); } catch (e4) {} return; } opened = true; clearTimeout(guard); done(true, A); };
    ws.onmessage = function (ev) { if (R.cur === A) handle(ev.data); };
    ws.onclose = function () { clearTimeout(guard); if (!opened) { if (!A.dead) A.dead = true; done(false, A); } else if (R.cur === A) lost(A, true); };
    ws.onerror = function () { try { ws.close(); } catch (e3) {} };
    return A;
  }
  /* HTTPS fallback (needs Worker v2): EventSource for host -> player, small POSTs for player -> host. Used when the WebSocket
     upgrade hangs or is dropped on the way (some mobile / filtered networks). */
  function sseAttempt(base, done) {
    if (typeof EventSource === "undefined") { done(false); return null; }
    var opened = false, es, guard;
    try { es = new EventSource(base.replace(/^wss:/, "https:").replace(/^ws:/, "http:") + path + q + "&transport=sse"); } catch (e) { done(false); return null; }
    var A = { kind: "sse", es: es, dead: false, base: base, kill: function () { A.dead = true; clearTimeout(guard); try { es.close(); } catch (e0) {} } };
    guard = setTimeout(function () { if (!opened) { A.dead = true; try { es.close(); } catch (e0) {} done(false, A); } }, 8000);
    es.onopen = function () { if (A.dead) { try { es.close(); } catch (e4) {} return; } };
    es.onmessage = function (ev) {
      if (A.dead) return;
      if (!opened) { var ok = false; try { ok = JSON.parse(ev.data).t === "_ready"; } catch (e5) {} if (!ok) return; opened = true; clearTimeout(guard); done(true, A); }
      if (R.cur === A) handle(ev.data);
    };
    es.onerror = function () { try { es.close(); } catch (e3) {} if (!opened) { if (!A.dead) { A.dead = true; clearTimeout(guard); done(false, A); } } else if (R.cur === A) lost(A, true); };
    return A;
  }
  function lost(A, wasOpen) {
    if (R.cur !== A) return;
    R.cur = null; R.open = false; R.via = ""; st("closed", wasOpen);
    if (!R.closed) setTimeout(connect, 900);
  }
  function connect() {
    if (R.closed || R.cur || R.busy) return;
    R.busy = true;
    var base = RELAY_URLS[relayIdx % RELAY_URLS.length], won = false, tried = [], pend = 0, sseT = null, sseDone = role !== "player";
    function win(A) {
      if (R.closed || won) { A.kill(); return; }
      won = true; clearTimeout(sseT); R.busy = false;
      tried.forEach(function (T) { if (T !== A) T.kill(); });
      R.cur = A; R.open = true; R.everOpen = true; R.via = A.kind; R.ws = A.ws || null; R.es = A.es || null; st("open", A.kind);
    }
    function fail() {
      if (won || R.closed) return;
      pend--;
      if (pend <= 0) {
        if (!sseDone) { sseDone = true; clearTimeout(sseT); launch(sseAttempt, base); return; }   // WebSocket failed fast: try the HTTPS fallback now
        clearTimeout(sseT); R.busy = false; relayIdx++; setTimeout(connect, 1200);
      }
    }
    function launch(fn, base2) {
      pend++;
      var A = fn(base2, function (ok, X) { if (ok) win(X); else fail(); });
      if (A) tried.push(A);
    }
    launch(wsAttempt, base);
    /* a player whose WebSocket has not opened after 4 s also tries the HTTPS fallback in parallel; the first to open wins */
    if (role === "player") sseT = setTimeout(function () { if (!won && !R.closed && !sseDone) { sseDone = true; launch(sseAttempt, base); } }, 4000);
  }
  R.send = function (m) {
    var A = R.cur; if (!A) return false;
    if (A.kind === "ws") {
      if (A.ws && A.ws.readyState === 1) { try { A.ws.send(JSON.stringify(m)); return true; } catch (e) {} }
      return false;
    }
    try {
      fetch(A.base.replace(/^wss:/, "https:").replace(/^ws:/, "http:") + path + "/send" + q, { method: "POST", body: JSON.stringify(m), headers: { "Content-Type": "text/plain" }, keepalive: true, mode: "cors" })
        .then(function (r) { if (r.status === 410 && R.cur === A) { A.kill(); lost(A, true); } }).catch(function () {});
      return true;
    } catch (e) {}
    return false;
  };
  R.close = function () { R.closed = true; try { R.cur && R.cur.kill(); } catch (e) {} };
  connect();
  return R;
}

/* ---------- HOST ---------- */
function host(code, onMsg, onStatus) {
  var me = "host-" + code;
  var H = { code: code, closed: false };
  H.relay = relayConnect(code, "host", me, function (m) { if (m && m.cid && m.cid !== me) onMsg(m, m.cid); }, function (ev, a) { if (!H.closed && onStatus) onStatus(ev, a); });
  H.send = function (cid, m) { return H.relay.send(Object.assign({ to: cid, cid: me }, m)); };
  H.broadcast = function (m) { return H.relay.send(Object.assign({ cid: me }, m)); };
  H.via = function () { return H.relay.via; };
  H.close = function () { H.closed = true; try { H.relay.close(); } catch (e) {} };
  return H;
}
/* ---------- PLAYER ----------
   onStatus: "online" (socket open) | "noconn" (the relay could not be reached in 8 s: connection message, not "wrong code")
   | "noroom" (the relay was reached and says no host is in this room, 6 s grace) | "lost" (connection dropped, retrying) */
function join(code, cid, onMsg, onStatus) {
  var N = { closed: false, gotHost: false };
  var noroomT = null, connT = null;
  function st(k) { try { onStatus && onStatus(k); } catch (e) {} }
  function clearNoroom() { if (noroomT) { clearTimeout(noroomT); noroomT = null; } }
  connT = setTimeout(function () { if (!N.closed && !N.relay.open && !N.gotHost) st("noconn"); }, 8000);
  N.relay = relayConnect(code, "player", cid, function (m) {
    if (N.closed || !m) return;
    N.gotHost = true; clearNoroom();
    if (m.to && m.to !== cid) return;
    onMsg(m);
  }, function (ev, a) {
    if (N.closed) return;
    if (ev === "open") { clearTimeout(connT); st("online"); }
    else if (ev === "ready") { if (!N.gotHost && !a && !noroomT) noroomT = setTimeout(function () { noroomT = null; if (!N.gotHost && !N.closed) st("noroom"); }, 6000); if (a) clearNoroom(); }
    else if (ev === "closed") st("lost");
  });
  N.send = function (m) { if (N.closed) return false; m.cid = cid; return N.relay.send(m); };
  N.via = function () { return N.relay.via; };
  N.close = function () { N.closed = true; clearTimeout(connT); clearNoroom(); try { N.relay.close(); } catch (e) {} };
  return N;
}
window.MilaNet = { host: host, join: join, NS: NS };
})();
