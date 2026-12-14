/* Grammar Maze 2.7.0 Duel - room transport. Same relay stack as Word Race 1.0.15 / Sentence Sprint 1.3.13:
   1) our own Cloudflare Durable Object relay: WebSocket first; a player whose WebSocket has not opened after 4 s also
      tries the HTTPS fallback (EventSource ?transport=sse, player messages POSTed to /room/.../send) and the first to open wins;
   2) PeerJS cloud and ntfy.sh are opt-in only (?relay=peer|sig|ntfy) for debugging.
   "No room" is only reported when the relay was reached and says no host is in this room. If the relay cannot be reached the
   player sees a connection message ("noconn") instead of "wrong code".
   The host (teacher / projector) is authoritative and is not a player: it holds the questions and answers and decides
   every move. Players only send "hello", "ans", "avatar" and "bye". (c) 2026 Amir - Englishia */
(function () {
"use strict";
var NS = "englishia-gmduel-v1-", NTFY = "https://ntfy.sh/", RELAY_ID = "gmdrelay";
var URLP = new URLSearchParams(location.search), FORCE = URLP.get("relay") || "";
try { var _n = (window.__ENG_NTFY || URLP.get("ntfy") || ""); if (_n) NTFY = String(_n).replace(/\/?$/, "/"); } catch (e) {}

var RELAY_URL = "wss://englishia-relay.amirkhourykh.workers.dev";
/* GM 2.7.0 (as WR 1.0.14 / WB 1.1.7 / SS 1.3.12): the same Worker is also reachable on our own domain (relay.englishia.app, optional custom domain).
   A phone whose network blocks *.workers.dev tries the other address on the next attempt. */
var RELAY_URLS = [RELAY_URL, "wss://relay.englishia.app"], relayIdx = 0;
try { var _r = (window.__ENG_RELAY || URLP.get("engrelay") || ""); if (_r) { RELAY_URL = String(_r).replace(/\/$/, ""); RELAY_URLS = [RELAY_URL]; } } catch (e) {}
function usePublicNtfy() { return FORCE === "ntfy"; }
/* onState(ev, arg): "open" | "ready" (arg = the relay says a host is in the room) | "closed" (arg = it had opened).
   A player only listens to the host: messages the relay forwards from other players are dropped here. */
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
function ntfyPub(topic, m) { try { fetch(NTFY + topic, { method: "POST", body: JSON.stringify(m) }).catch(function () {}); } catch (e) {} }
function ntfySub(topic, cb) { var es; try { es = new EventSource(NTFY + topic + "/sse"); es.onmessage = function (e) { try { var d = JSON.parse(e.data); if (d.event === "message" && d.message) cb(JSON.parse(d.message)); } catch (_) {} }; } catch (e) {} return es; }
function sigPack(dst, m) { return { type: "CANDIDATE", dst: dst, payload: { type: "data", connectionId: RELAY_ID, candidate: { candidate: "", sdpMid: "0", sdpMLineIndex: 0, wr: m } } }; }
function sigHook(p, cb) { if (!p.socket || p._wrHooked) return; p._wrHooked = 1; p.socket.on("message", function (m) { if (m && m.type === "CANDIDATE" && m.payload && m.payload.connectionId === RELAY_ID && m.payload.candidate) { setTimeout(function () { try { p._lostMessages && p._lostMessages.delete && p._lostMessages.delete(RELAY_ID); } catch (e) {} }, 0); cb(m.payload.candidate.wr, m.src); } }); }
function sigSend(p, dst, m) { try { if (p && p.socket && !p.disconnected) { p.socket.send(sigPack(dst, m)); return true; } } catch (e) {} return false; }
function parse(m) { if (typeof m === "string") { try { return JSON.parse(m); } catch (e) { return null; } } return m; }

/* ---------- HOST ---------- */
function host(code, onMsg, onStatus) {
  var H = { code: code, peer: null, ntfy: null, links: {}, closed: false, kind: "" };
  function status(k) { H.kind = k; onStatus && onStatus(k); }
  function onRelay(m) { if (m && m.cid) { link(m.cid).via = "n"; onMsg(m, m.cid); } }
  H.relay = relayConnect(code, "host", "host-" + code, onRelay, function (ev) { if (H.closed || H.kind === "peer") return; if (ev === "open") status("relay"); else if (ev === "closed" && H.kind === "relay") status("connecting"); });
  if (usePublicNtfy()) H.ntfy = ntfySub(NS + code + "-h", onRelay);
  function link(cid) { return H.links[cid] || (H.links[cid] = { conn: null, via: "", sig: null }); }
  function connect(tries) {
    if (H.closed) return;
    /* Default: our Cloudflare Durable Object relay only. Public PeerJS / ntfy.sh are opt-in (?relay=peer|sig|ntfy). */
    if (FORCE !== "peer" && FORCE !== "sig") return;
    if (typeof Peer === "undefined") return;
    var p = new Peer(NS + code, { debug: 0 }); H.peer = p;
    p.on("open", function () { sigHook(p, function (m, src) { m = parse(m); if (m && m.cid) { var L = link(m.cid); L.via = "s"; L.sig = src; onMsg(m, m.cid); } }); status("peer"); });
    p.on("connection", function (c) {
      c.on("data", function (m) { m = parse(m); if (!m || !m.cid) return; var L = link(m.cid); L.conn = c; L.via = "p"; onMsg(m, m.cid); });
      c.on("close", function () { Object.keys(H.links).forEach(function (k) { if (H.links[k].conn === c) { H.links[k].conn = null; onMsg({ t: "_drop", cid: k }, k); } }); });
    });
    p.on("error", function (e) {
      if (e.type === "unavailable-id") { try { p.destroy(); } catch (_) {} if (tries < 1) setTimeout(function () { connect(tries + 1); }, 2500); else status("taken"); }
      else if (e.type !== "peer-unavailable" && H.kind !== "peer") status("ntfy");
    });
    p.on("disconnected", function () { if (!H.closed) try { p.reconnect(); } catch (e) {} });
  }
  H.send = function (cid, m) {
    var L = H.links[cid]; if (!L) return;
    if (L.conn && L.conn.open) { try { L.conn.send(m); return; } catch (e) {} }
    if (L.via === "s" && L.sig && sigSend(H.peer, L.sig, m)) return;
    if (L.via === "n") { if (H.relay && H.relay.send(Object.assign({ to: cid }, m))) return; if (usePublicNtfy()) ntfyPub(NS + code + "-s", Object.assign({ to: cid }, m)); }
  };
  H.broadcast = function (m, viaNtfy) {
    var n = false;
    Object.keys(H.links).forEach(function (k) { var L = H.links[k]; if (L.conn && L.conn.open) { try { L.conn.send(m); } catch (e) {} } else if (L.via === "s" && L.sig) sigSend(H.peer, L.sig, m); else if (L.via === "n") n = true; });
    if (n && viaNtfy !== false) { if (H.relay) H.relay.send(m); else if (usePublicNtfy()) ntfyPub(NS + code + "-s", m); }
  };
  H.forget = function (cid) { delete H.links[cid]; };
  H.close = function () { H.closed = true; try { H.peer && H.peer.destroy(); } catch (e) {} try { H.ntfy && H.ntfy.close(); } catch (e) {} try { H.relay && H.relay.close(); } catch (e) {} };
  connect(0);
  return H;
}

/* ---------- PLAYER ---------- */
function join(code, cid, onMsg, onStatus) {
  var N = { via: null, peer: null, conn: null, ntfy: null, closed: false, gotHost: false };
  var st = function (k) { onStatus && onStatus(k); };
  var noroomT = null;
  var connT = null;
  function armNoroom(ms) {
    if (noroomT || N.gotHost || N.closed) return;
    noroomT = setTimeout(function () { noroomT = null; if (!N.gotHost && !N.closed) st("noroom"); }, ms || 10000);
  }
  function clearNoroom() { if (noroomT) { clearTimeout(noroomT); noroomT = null; } }
  N.close = function () { N.closed = true; clearTimeout(connT); if (noroomT) { clearTimeout(noroomT); noroomT = null; } try { N.conn && N.conn.close(); } catch (e) {} try { N.peer && N.peer.destroy(); } catch (e) {} try { N.ntfy && N.ntfy.close(); } catch (e) {} try { N.relay && N.relay.close(); } catch (e) {} };
  N.send = function (m) {
    if (N.closed) return; m.cid = cid;
    if (N.via === "p" && N.conn && N.conn.open) { try { N.conn.send(m); } catch (e) {} }
    else if (N.via === "s") { if (N.peer && N.peer.disconnected) try { N.peer.reconnect(); } catch (e) {} sigSend(N.peer, NS + code, m); }
    else if (N.via === "n") { if (N.relay) N.relay.send(m); else if (usePublicNtfy()) ntfyPub(NS + code + "-h", m); }
  };
  var recv = function (m) { m = parse(m); if (!m || N.closed) return; N.gotHost = true; clearNoroom(); if (m.to && m.to !== cid) return; onMsg(m); };
  var useNtfy = function () {
    if (N.closed) return;
    if (usePublicNtfy()) {
      if (N.via) return;
      N.via = "n";
      try { N.peer && N.peer.destroy(); } catch (e) {}
      N.ntfy = ntfySub(NS + code + "-s", recv);
      st("ntfy"); setTimeout(function () { st("ready"); armNoroom(); }, 900);
      return;
    }
    if (!N.relay) {
      /* GM 2.7.0 (as WR 1.0.14 / WB 1.1.7 / SS 1.3.12): "no room" is only reported when the relay was reached and says no host is in this room
         (6 s grace). While a host socket is in the room we keep waiting and retrying. If the relay itself cannot be reached the player
         sees a connection message instead of "wrong code". */
      connT = setTimeout(function () { if (!N.closed && N.relay && !N.relay.open && !N.gotHost) st("noconn"); }, 8000);
      N.relay = relayConnect(code, "player", cid, recv, function (ev, a) {
        if (N.closed) return;
        if (ev === "open") { clearTimeout(connT); st("online"); st("ready"); }   /* first hello as soon as the socket is open (the 250 ms one is often too early on a slow phone) */
        else if (ev === "ready") { if (!N.gotHost && !a) armNoroom(6000); }
      });
    }
    if (N.via) return;
    N.via = "n";
    st("relay");
    setTimeout(function () { st("ready"); }, 250);
  };
  var useSig = function () { if (N.via || N.closed) return; N.via = "s"; try { N.conn && N.conn.close(); } catch (e) {} st("sig"); st("ready"); armNoroom(); };
  if (FORCE !== "peer" && FORCE !== "sig") { useNtfy(); return N; }
  if (typeof Peer === "undefined") { useNtfy(); return N; }
  var boot = setTimeout(useNtfy, 12000), t2 = null;
  var p = new Peer({ debug: 0 }); N.peer = p;
  p.on("open", function () {
    clearTimeout(boot); sigHook(p, function (m) { if (N.via === "s") recv(m); });
    if (FORCE === "sig") { useSig(); return; }
    t2 = setTimeout(useSig, 6000);
    var c = p.connect(NS + code, { reliable: true }); N.conn = c;
    c.on("open", function () { if (N.via === "p") return; clearTimeout(t2); N.via = "p"; st("peer"); st("ready"); });
    c.on("data", function (m) { if (N.via === "p") recv(m); });
    c.on("close", function () { if (!N.closed && N.via === "p") st("lost"); });
  });
  p.on("disconnected", function () { if (!N.closed) try { p.reconnect(); } catch (e) {} });
  p.on("error", function (e) {
    /* WB 1.1.4 / WR 1.0.11 / SS 1.3.9 / GM 2.7.0: peer-unavailable only means the PeerJS broker
       does not currently have this room id. The teacher may still be in the
       lobby over ntfy (host always listens there), or the broker dropped the
       id after a reconnect. Do not call noroom or cancel the ntfy fallback. */
    if (e.type === "peer-unavailable") { if (!N.gotHost && !N.via) { clearTimeout(t2); clearTimeout(boot); useNtfy(); } }
    else if (["network", "server-error", "socket-error", "socket-closed", "browser-incompatible", "ssl-unavailable"].indexOf(e.type) >= 0 && !N.via) { clearTimeout(t2); clearTimeout(boot); useNtfy(); }
  });
  return N;
}
window.GMDuelNet = { host: host, join: join, NS: NS };
})();
