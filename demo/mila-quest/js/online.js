/* Mila Quest 12.5.0 - online race (אונליין / תחרות כיתתית). Demo only.
   Host (teacher on the board, or a player host) opens a room: code + QR + ?code= link. Students join as guests
   with just a name. Everyone runs the same world / stage / grade / difficulty with the same seeded words.
   The host is authoritative for the lobby, the synchronized start and the results. Relay: MilaNet (js/net.js),
   englishia-relay.amirkhourykh.workers.dev only. (c) 2026 Amir - Englishia */
(function () {
"use strict";
var G = function () { return window.MQOnlineGame; };
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function cleanName(s) { return String(s == null ? "" : s).replace(/[<>&"'\"\\\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, "").replace(/\s+/g, " ").trim().slice(0, 16); }
var COLORS = ["#e5484d", "#2f7bff", "#2fb86a", "#ff9a1f", "#8b5cf6", "#e04fa8", "#14b8c4", "#a3b81f", "#f26b3a", "#5b6ee1", "#c2410c", "#0f766e"];
var SVG = {
  people: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4" fill="currentColor"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6z" fill="currentColor"/><circle cx="17" cy="9" r="2.6" fill="currentColor" opacity=".8"/><path d="M15.5 14.4c3.3.1 6 2.3 6 5.6h-4.2c0-2.2-.7-4.1-1.8-5.6z" fill="currentColor" opacity=".8"/></svg>',
  hash: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3 7 21M17 3l-2 18M4 8.5h17M3 15.5h17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  runner: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="14" cy="4.5" r="2.3" fill="#fff"/><path d="M13 8.2 9.5 12l2.5 2.2-1.2 5.3M13 8.2l3.2 2.3 3.3-.6M12 14.4l-3.8 1.2-2.7 3.6M13 8.2 9 8.8 6.6 11" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  screen: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 16v4M8 20h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  play: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>',
  exit: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8M10 12h11M17 8l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

var O = {
  role: "",            // host | player
  code: "", h: null, n: null,
  phase: "setup",      // host: setup | lobby | loading | count | race | podium ; player: join | wait | ...
  cfg: { grade: "b1", diff: "normal", world: 1, stage: 0, hostMode: "board" },
  round: 0, seed: 0,
  players: {},         // host: cid -> record
  nextId: 1,
  order: [],           // finish order of ids
  cid: "", pid: 0, name: "", joined: false,
  last: null,          // player: last state
  loadedRound: -1, startedRound: -1, endedRound: -1, myEnd: null,
  repT: null, beat: null, ping: null, countT: null, loadT: null,
  snap: null, hostRec: null, lastHost: 0, away: false
};

/* ---------- helpers ---------- */
function grades() {
  try { return window.EnglishiaGrade.GRADES.map(function (g) { return { k: g.k, he: g.he, cefr: g.cefr }; }); } catch (e) { return [{ k: "b1", he: "4 יח׳", cefr: "B1" }]; }
}
function gradeLabel(k) { var g = grades().filter(function (x) { return x.k === k; })[0]; return g ? g.he + " (" + g.cefr + ")" : k; }
function diffLabel(k) { try { var d = G().diffs().filter(function (x) { return x.k === k; })[0]; return d ? d.label : k; } catch (e) { return k; } }
function worldName(w) { try { var x = G().worlds().filter(function (y) { return y.id === w; })[0]; return x ? x.name : "עולם " + w; } catch (e) { return "עולם " + w; } }
function stageName(w, st) { try { return G().stageName(w, st); } catch (e) { return "שלב " + (st + 1); } }
function cfgText(c) { return worldName(c.world) + " · " + stageName(c.world, c.stage) + " · " + gradeLabel(c.grade) + " · " + diffLabel(c.diff); }
function genCode() { return String(10000 + Math.floor(Math.random() * 90000)); }
function joinURL() { return location.origin + location.pathname + "?code=" + O.code; }
function qrSvg(url) { try { var q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { return ""; } }
function defaultName() { try { var u = window.EnglishiaAuth && EnglishiaAuth.user; if (u && (u.displayName || u.username)) return cleanName(u.displayName || u.username); } catch (e) {} try { return cleanName(localStorage.getItem("mqOnline.name")); } catch (e2) { return ""; } }
function getCid() {
  var k = "mqOnline.cid", v = "";
  try { v = sessionStorage.getItem(k) || ""; } catch (e) {}
  if (!v) { v = "p-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { sessionStorage.setItem(k, v); } catch (e) {} }
  return v;
}
function recs() { return Object.keys(O.players).map(function (c) { return O.players[c]; }); }
function racers() { return recs().filter(function (p) { return !p.spectator; }); }

/* ---------- DOM ---------- */
var root, countEl, hudEl;
function buildDom() {
  if (root) return;
  root = document.createElement("div"); root.id = "mqo"; root.className = "mqo"; root.setAttribute("dir", "rtl");
  document.body.appendChild(root);
  countEl = document.createElement("div"); countEl.className = "mqo-count"; countEl.id = "mqoCount";
  countEl.innerHTML = '<div><b id="mqoCountN">3</b><small id="mqoCountT"></small></div>';
  document.body.appendChild(countEl);
  hudEl = document.createElement("div"); hudEl.className = "mqo-hud"; hudEl.id = "mqoHud";
  document.body.appendChild(hudEl);
  var row = document.createElement("div"); row.className = "mqo-title-row"; row.id = "mqoTitleRow";
  row.innerHTML = '<button type="button" class="btn mqo-online" id="mqoBtnOnline">' + SVG.people + '<span>אונליין / תחרות כיתתית</span></button>' +
    '<button type="button" class="btn mqo-join" id="mqoBtnJoin">' + SVG.hash + '<span>הצטרפות עם קוד</span></button>';
  var cta = $("#s-title .title-cta");
  if (cta) cta.parentNode.insertBefore(row, cta.nextSibling); else $("#s-title").appendChild(row);
  $("#mqoBtnOnline").onclick = function () { openHostSetup(false); };
  $("#mqoBtnJoin").onclick = function () { openJoin(""); };
  root.addEventListener("click", onRootClick);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeQR(); });
}
function showRoot(full) { root.classList.add("on"); root.classList.toggle("full", full !== false); }
function hideRoot() { root.classList.remove("on"); root.classList.remove("full"); root.innerHTML = ""; }
function topBar(title, right) {
  return '<div class="mqo-top"><h2>' + title + '</h2><div class="mqo-row">' + (right || "") + '</div></div>';
}

/* ---------- QR lightbox ---------- */
function openQR() {
  if (!O.code) return;
  closeQR();
  var el = document.createElement("div");
  el.id = "mqoQrlb"; el.className = "mqo-qrlb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "קוד QR להצטרפות");
  el.innerHTML = '<div class="mqo-qrlb-card"><button type="button" class="mqo-qrlb-x" aria-label="סגירה">&times;</button>' +
    '<div class="mqo-qrlb-qr">' + qrSvg(joinURL()) + '</div><div class="mqo-qrlb-l">קוד החדר</div>' +
    '<div class="mqo-qrlb-code">' + esc(O.code) + '</div><div class="mqo-qrlb-url">' + esc(location.host + location.pathname + "?code=" + O.code) + '</div>' +
    '<div class="mqo-qrlb-hint">לחצו בכל מקום כדי לסגור</div></div>';
  el.onclick = closeQR;
  document.body.appendChild(el);
}
function closeQR() { var el = $("#mqoQrlb"); if (el) el.remove(); }

/* ---------- host: setup ---------- */
function openHostSetup(nextRound) {
  buildDom();
  if (!nextRound) {
    O.role = "host"; O.phase = "setup";
    try { var g = window.EnglishiaGrade.get && window.EnglishiaGrade.get(); if (g) O.cfg.grade = g; } catch (e) {}
    try { var s = G().settings(); if (s && s.difficulty) O.cfg.diff = s.difficulty; } catch (e) {}
  } else O.phase = "setup";
  renderSetup(nextRound);
}
function renderSetup(nextRound) {
  var c = O.cfg, ws = [];
  try { ws = G().worlds(); } catch (e) {}
  var diffs = []; try { diffs = G().diffs(); } catch (e) {}
  var stages = [0, 1, 2, 3, 4, 5, 6];
  showRoot(true);
  root.innerHTML = topBar(nextRound ? "סיבוב חדש באותו חדר" : "אונליין / תחרות כיתתית",
      nextRound ? '<span class="mqo-pchip">קוד החדר: <b class="ltr" dir="ltr">' + esc(O.code) + '</b></span>' : '') +
    '<div class="mqo-body">' +
    (nextRound ? '<p class="mqo-status">קוד החדר נשאר ' + esc(O.code) + ', והשחקנים נשארים מחוברים. לא צריך לסרוק שוב.</p>' : '<p class="mqo-status">בוחרים רמה ומפה, פותחים חדר, והתלמידים מצטרפים עם קוד או QR ומתחרים בזמן אמת.</p>') +
    '<div class="mqo-setup-grid">' +
      '<div class="mqo-card"><div class="mqo-field"><span class="mqo-lbl">שכבה / רמה מומלצת</span><div class="mqo-chips" data-k="grade">' +
        grades().map(function (g) { return '<button type="button" class="mqo-chip' + (g.k === c.grade ? " on" : "") + '" data-v="' + g.k + '">' + esc(g.he) + '<small>' + esc(g.cefr) + '</small></button>'; }).join("") + '</div></div>' +
      '<div class="mqo-field"><span class="mqo-lbl">רמת קושי</span><div class="mqo-chips" data-k="diff">' +
        diffs.map(function (d) { return '<button type="button" class="mqo-chip' + (d.k === c.diff ? " on" : "") + '" data-v="' + d.k + '">' + esc(d.label) + '</button>'; }).join("") + '</div></div>' +
      (nextRound ? "" : '<div class="mqo-field"><span class="mqo-lbl">מי מנהל את החדר?</span><div class="mqo-chips" data-k="hostMode">' +
        '<button type="button" class="mqo-chip' + (c.hostMode === "board" ? " on" : "") + '" data-v="board">' + 'מצב הצגה בכיתה<small>המארח צופה על הלוח, לא משחק</small></button>' +
        '<button type="button" class="mqo-chip' + (c.hostMode === "play" ? " on" : "") + '" data-v="play">שחקן מארח<small>משחק עם חברים</small></button></div></div>') +
      '</div>' +
      '<div class="mqo-card"><div class="mqo-field"><span class="mqo-lbl">מפה (עולם)</span><div class="mqo-chips" data-k="world">' +
        ws.map(function (w) { return '<button type="button" class="mqo-chip' + (w.id === c.world ? " on" : "") + '" data-v="' + w.id + '">' + esc(w.name) + '</button>'; }).join("") + '</div></div>' +
      '<div class="mqo-field"><span class="mqo-lbl">שלב</span><div class="mqo-chips" data-k="stage">' +
        stages.map(function (st) { return '<button type="button" class="mqo-chip' + (st === c.stage ? " on" : "") + '" data-v="' + st + '">' + esc(stageName(c.world, st)) + '</button>'; }).join("") + '</div>' +
        '<p class="mqo-note" id="mqoScene"></p></div></div>' +
    '</div>' +
    '<div class="mqo-row">' +
      (nextRound ? '<button type="button" class="btn g" id="mqoOpenRoom">' + SVG.play + '<span>מתחילים סיבוב חדש</span></button><button type="button" class="btn s" id="mqoBackPod">חזרה לתוצאות</button>'
                 : '<button type="button" class="btn g" id="mqoOpenRoom">' + SVG.people + '<span>פתיחת חדר</span></button><button type="button" class="btn s" id="mqoSetupBack">חזרה</button>') +
    '</div></div>';
  sceneNote();
}
function sceneNote() { var el = $("#mqoScene"); if (!el) return; try { el.textContent = worldName(O.cfg.world) + " · " + stageName(O.cfg.world, O.cfg.stage) + ": " + G().sceneName(O.cfg.world, O.cfg.stage); } catch (e) {} }

function onRootClick(e) {
  var chip = e.target.closest(".mqo-chip");
  if (chip) {
    var box = chip.parentNode, k = box.dataset.k, v = chip.dataset.v;
    if (k === "world" || k === "stage") v = +v;
    O.cfg[k] = v;
    $$(".mqo-chip", box).forEach(function (b) { b.classList.toggle("on", b === chip); });
    sceneNote();
    if (O.role === "host" && O.phase === "lobby") sync(true);
    return;
  }
  if (e.target.closest && e.target.closest("#mqoQr")) { openQR(); return; }
  var b = e.target.closest("button"); if (!b) return;
  var id = b.id;
  if (id === "mqoOpenRoom") { if (O.h) hostNewRoundLobby(); else hostOpenRoom(); }
  else if (id === "mqoSetupBack") { O.role = ""; hideRoot(); }
  else if (id === "mqoBackPod") { O.phase = "podium"; renderHostPodium(); }
  else if (id === "mqoLeave" || id === "mqoCloseRoom") hostCloseRoom();
  else if (id === "mqoStart") hostStartRace();
  else if (id === "mqoEndRound") hostEndRound(true);
  else if (id === "mqoNextRound") openHostSetup(true);
  else if (id === "mqoJoinGo") playerJoin();
  else if (id === "mqoJoinBack") { O.role = ""; hideRoot(); }
  else if (id === "mqoPlayerLeave") playerLeave();
  else if (id === "mqoCopy") copyLink(b);
}
function copyLink(b) {
  var url = joinURL();
  try { navigator.clipboard.writeText(url).then(function () { b.textContent = "הקישור הועתק"; }, function () {}); } catch (e) {}
}

/* ---------- host: room ---------- */
function hostOpenRoom() {
  O.code = genCode(); O.players = {}; O.nextId = 1; O.round = 0;
  O.h = window.MilaNet.host(O.code, hostMsg, function () {});
  if (O.cfg.hostMode === "play") {
    var nm = defaultName() || "מארח";
    O.hostRec = { cid: "local", id: O.nextId++, name: nm, color: COLORS[0], local: true, last: Date.now() };
    O.players.local = O.hostRec;
  } else O.hostRec = null;
  O.phase = "lobby";
  renderLobby();
  clearInterval(O.beat);
  O.beat = setInterval(hostBeat, 2000);
}
function hostNewRoundLobby() {
  O.phase = "lobby";
  racers().forEach(function (p) { p.prog = null; p.fin = 0; p.ok = 0; p.finAt = 0; p.loaded = 0; });
  O.order = [];
  renderLobby(); sync(true);
}
function hostCloseRoom() {
  try { O.h && O.h.broadcast({ t: "closed" }); } catch (e) {}
  closeQR();
  setTimeout(function () { try { O.h && O.h.close(); } catch (e) {} O.h = null; }, 200);
  clearInterval(O.beat); clearTimeout(O.countT); clearTimeout(O.loadT); clearInterval(O.repT);
  hudEl.classList.remove("on"); countEl.classList.remove("on");
  try { if (G().isOn()) G().end(); } catch (e) {}
  document.body.classList.remove("mqo-playing");
  O.role = ""; O.players = {}; O.code = ""; O.phase = "setup";
  hideRoot();
}
function hostMsg(m, cid) {
  if (O.role !== "host" || !m) return;
  var p = O.players[cid];
  if (p) { p.last = Date.now(); if (p.off) { p.off = false; hostChanged(); } }
  if (m.t === "hello") {
    var fresh = !p;
    if (!p) {
      var idx = recs().length + (O.hostRec ? 0 : 0);
      p = O.players[cid] = { cid: cid, id: O.nextId++, name: cleanName(m.name) || "שחקן", color: COLORS[(O.nextId + 1) % COLORS.length], last: Date.now() };
    } else if (m.name && O.phase === "lobby") p.name = cleanName(m.name) || p.name;
    O.h.send(cid, { t: "wel", pid: p.id, code: O.code });
    if (fresh && (O.phase === "race" || O.phase === "loading" || O.phase === "count")) p.late = O.round;
    hostChanged();
    return;
  }
  if (!p) return;
  if (m.t === "away") { var a = m.v ? 1 : 0; if (!!p.away !== !!a) { p.away = a; hostChanged(); } return; }
  if (m.t === "loaded") { if (m.r === O.round) { p.loaded = O.round; hostMaybeCount(); } return; }
  if (m.t === "pr") {
    if (m.r !== O.round || !(O.phase === "race" || O.phase === "count" || O.phase === "loading")) return;
    p.prog = { p: +m.p || 0, sc: +m.sc || 0, co: +m.co || 0, hp: m.hp, mh: m.mh, i: m.i, n: m.n };
    if (m.fin && !p.fin) markFinished(p, !!m.ok);
    hostChanged();
    return;
  }
  if (m.t === "bye") { delete O.players[cid]; hostChanged(); return; }
}
function markFinished(p, ok) {
  p.fin = 1; p.ok = ok ? 1 : 0; p.finAt = Date.now();
  O.order.push(p.id);
  hostMaybeEnd();
}
function activeRacers() { return racers().filter(function (p) { return p.late !== O.round; }); }
function hostMaybeEnd() {
  if (O.phase !== "race") return;
  var rs = activeRacers();
  if (rs.length && rs.every(function (p) { return p.fin; })) hostEndRound(false);
}
function hostBeat() {
  if (O.role !== "host") return;
  var now = Date.now(), ch = false;
  recs().forEach(function (p) { if (p.local) return; var off = now - p.last > 12000; if (off !== !!p.off) { p.off = off; ch = true; } });
  if (ch) hostChanged();
  if (O.phase === "race" && O.hostRec && G().isOn()) hostLocalReport();
  sync(false);
}
function hostChanged() {
  if (O.phase === "lobby") renderLobby();
  else if (O.phase === "loading" || O.phase === "count" || O.phase === "race") renderRaceBoard();
  else if (O.phase === "podium") renderHostPodium();
  sync(false);
}
var syncT = null, lastSync = 0;
function sync(now) {
  if (O.role !== "host" || !O.h) return;
  if (syncT) { if (!now) return; clearTimeout(syncT); }
  var wait = now ? 0 : Math.max(0, 250 - (Date.now() - lastSync));
  syncT = setTimeout(function () { syncT = null; lastSync = Date.now(); try { O.h && O.h.broadcast(stateMsg()); } catch (e) {} }, wait);
}
function stateMsg() {
  var m = { t: "st", ph: O.phase, r: O.round, code: O.code, cfg: O.cfg, hm: O.cfg.hostMode, sd: O.seed };
  if (O.phase === "count" || O.phase === "race") m.left = Math.max(0, (O.goAt || 0) - Date.now());
  m.P = standings().map(function (p) {
    var g = p.prog || {};
    return [p.id, p.name, p.color, Math.round((g.p || 0) * 1000) / 1000, g.sc || 0, g.co || 0, g.hp == null ? -1 : g.hp, g.mh || 0, p.fin ? 1 : 0, p.ok ? 1 : 0, (p.away || p.off) ? 1 : 0, p.rank || 0, p.late === O.round && O.round > 0 ? 1 : 0, p.loaded === O.round ? 1 : 0, Math.round(((g.i || 0))), g.n || 0];
  });
  if (O.phase === "podium") m.res = 1;
  return m;
}

/* ranking: finished first (finish order), then by progress, then score */
function standings() {
  var list = racers().slice();
  list.sort(function (a, b) {
    if (!!a.fin !== !!b.fin) return a.fin ? -1 : 1;
    if (a.fin && b.fin) {
      if (!!a.ok !== !!b.ok) return a.ok ? -1 : 1;
      return O.order.indexOf(a.id) - O.order.indexOf(b.id);
    }
    var pa = (a.prog && a.prog.p) || 0, pb = (b.prog && b.prog.p) || 0;
    if (pb !== pa) return pb - pa;
    return ((b.prog && b.prog.sc) || 0) - ((a.prog && a.prog.sc) || 0);
  });
  list.forEach(function (p, i) { p.rank = i + 1; });
  return list;
}

function renderLobby() {
  if (O.role !== "host") return;
  showRoot(true);
  var ps = racers();
  root.innerHTML = topBar(O.cfg.hostMode === "board" ? "תחרות כיתתית · חדר פתוח" : "משחק עם חברים · חדר פתוח",
      '<button type="button" class="btn r" id="mqoCloseRoom">' + SVG.exit + '<span>יציאה מהחדר</span></button>') +
    '<div class="mqo-body"><div class="mqo-lobby">' +
      '<div class="mqo-card mqo-codecard"><div>קוד החדר</div><div class="mqo-code" id="mqoCode">' + esc(O.code) + '</div>' +
        '<div class="mqo-qr" id="mqoQr" role="button" tabindex="0" title="להגדלת ה-QR" aria-label="להגדלת ה-QR">' + qrSvg(joinURL()) + '</div>' +
        '<p class="mqo-note">לחצו על ה-QR כדי להגדיל</p>' +
        '<div class="mqo-url">' + esc(location.host + location.pathname + "?code=" + O.code) + '</div>' +
        '<div class="mqo-row" style="margin-top:8px"><button type="button" class="btn s" id="mqoCopy">העתקת קישור</button></div></div>' +
      '<div class="mqo-card"><h3>המסלול' + (O.round ? " · סיבוב " + (O.round + 1) : "") + '</h3><p class="mqo-note" style="font-size:clamp(16px,1.7vw,22px)">' + esc(cfgText(O.cfg)) + '</p>' +
        '<div class="mqo-chips" style="margin-bottom:10px"><button type="button" class="btn s" id="mqoChangeCfg">שינוי רמה ומפה</button></div>' +
        '<h3>שחקנים בחדר (' + ps.length + ')</h3><div class="mqo-plist" id="mqoPlayers">' +
        (ps.length ? ps.map(chipHtml).join("") : '<p class="mqo-note">מחכים לשחקנים… סרקו את ה-QR או היכנסו עם הקוד.</p>') + '</div>' +
        (O.cfg.hostMode === "board" ? '<p class="mqo-note">מצב הצגה בכיתה: המארח צופה על הלוח ולא מופיע כשחקן.</p>' : "") +
        '<div class="mqo-row" style="margin-top:14px"><button type="button" class="btn g" id="mqoStart"' + (ps.length < 1 ? " disabled" : "") + '>' + SVG.play + '<span>מתחילים את המירוץ</span></button></div>' +
      '</div></div></div>';
  var cc = $("#mqoChangeCfg"); if (cc) cc.onclick = function () { O.phase = "setup"; renderSetup(true); var ob = $("#mqoOpenRoom span"); if (ob) ob.textContent = "שמירה וחזרה לחדר"; };
}
function chipHtml(p) {
  return '<span class="mqo-pchip' + ((p.away || p.off) ? " mqo-away" : "") + '" style="--pc:' + p.color + '"><span class="av">' + SVG.runner + '</span><span class="mqo-nm">' + esc(p.name) + '</span>' + (p.local ? ' <small>(מארח)</small>' : "") + '</span>';
}

/* host starts: everyone loads the level, then a shared countdown */
function hostStartRace() {
  if (racers().length < 1) return;
  O.round++; O.seed = (Math.floor(Math.random() * 0x7fffffff) || 1) >>> 0;
  O.order = [];
  racers().forEach(function (p) { p.prog = null; p.fin = 0; p.ok = 0; p.finAt = 0; p.loaded = 0; p.late = 0; });
  O.phase = "loading";
  renderRaceBoard(); sync(true);
  if (O.hostRec) startLocalLevel();
  clearTimeout(O.loadT);
  O.loadT = setTimeout(function () { if (O.phase === "loading") hostBeginCount(); }, 25000);
}
function hostMaybeCount() {
  if (O.phase !== "loading") return;
  var rs = activeRacers();
  if (rs.length && rs.every(function (p) { return p.loaded === O.round || p.off; })) hostBeginCount();
}
function hostBeginCount() {
  if (O.phase !== "loading") return;
  clearTimeout(O.loadT);
  O.phase = "count"; O.goAt = Date.now() + 3800;
  renderRaceBoard(); sync(true);
  runCountdown(3800, function () { hostGo(); });
}
function hostGo() {
  if (O.phase !== "count") return;
  O.phase = "race"; O.raceStart = Date.now();
  if (O.hostRec) { try { G().go(); } catch (e) {} startLocalReports(); }
  renderRaceBoard(); sync(true);
}
function hostEndRound(byHost) {
  if (!(O.phase === "race" || O.phase === "count" || O.phase === "loading")) return;
  clearTimeout(O.countT); clearTimeout(O.loadT); countEl.classList.remove("on");
  O.phase = "podium"; O.endedByHost = !!byHost;
  clearInterval(O.repT);
  if (O.hostRec) { try { G().hold(); } catch (e) {} }
  standings();
  renderHostPodium(); sync(true);
}

/* ---------- local play (players, and a playing host) ---------- */
function startLocalLevel() {
  var c = O.cfg;
  try {
    G().begin({ seed: O.seed, grade: c.grade, diff: c.diff });
    document.body.classList.add("mqo-playing");
    O.myEnd = null;
    Promise.resolve(G().start(c.world, c.stage)).then(function (r) { if (r === false) console.warn("online start refused"); }).catch(function (e) { console.error(e); });
  } catch (e) { console.error(e); }
}
window.MQOnline = {
  onLevelReady: function () {
    O.loadedRound = O.round;
    if (O.role === "host") { if (O.hostRec) { O.hostRec.loaded = O.round; hostMaybeCount(); } return; }
    if (O.n) O.n.send({ t: "loaded", r: O.round });
    if (O.phase === "count" || O.phase === "race") maybeLocalGo();
  },
  onLevelEnd: function (ok) {
    if (O.myEnd) return;
    O.myEnd = { ok: !!ok, at: Date.now() };
    if (O.role === "host") { if (O.hostRec && !O.hostRec.fin) markFinished(O.hostRec, !!ok); hostChanged(); }
    else sendReport(true);
    showFinishedBanner();
  }
};
function myProgress() { try { return G().progress(); } catch (e) { return null; } }
function reportMsg() {
  var g = myProgress() || {};
  return { t: "pr", r: O.round, p: Math.round((g.p || 0) * 1000) / 1000, sc: g.score || 0, co: g.coins || 0, hp: g.hearts, mh: g.maxHearts, i: g.i || 0, n: g.n || 0, fin: O.myEnd ? 1 : 0, ok: O.myEnd && O.myEnd.ok ? 1 : 0 };
}
function sendReport(force) { if (O.n && O.joined && (O.phase === "race" || O.phase === "count" || force)) { var m = reportMsg(); if (force) m.fin = O.myEnd ? 1 : 0; O.n.send(m); } }
function hostLocalReport() {
  if (!O.hostRec) return;
  var m = reportMsg();
  O.hostRec.prog = { p: m.p, sc: m.sc, co: m.co, hp: m.hp, mh: m.mh, i: m.i, n: m.n };
  if (m.fin && !O.hostRec.fin) markFinished(O.hostRec, !!m.ok);
}
function startLocalReports() {
  clearInterval(O.repT);
  O.repT = setInterval(function () {
    if (O.role === "player") sendReport(false);
    else if (O.hostRec) { hostLocalReport(); renderHudFromHost(); }
    if (O.role === "player") renderPlayerHud();
  }, 400);
}
function showFinishedBanner() {
  hudEl.classList.add("on");
}

/* countdown: counts 3,2,1 then GO */
function runCountdown(ms, done) {
  clearTimeout(O.countT);
  var end = Date.now() + ms;
  countEl.classList.add("on");
  var tick = function () {
    var left = end - Date.now();
    var n = Math.ceil(left / 1000);
    var el = $("#mqoCountN"), t = $("#mqoCountT");
    if (left <= 0) {
      el.textContent = "יוצאים לדרך!"; el.style.fontSize = "clamp(50px,10vw,130px)";
      t.textContent = "";
      O.countT = setTimeout(function () { countEl.classList.remove("on"); el.style.fontSize = ""; }, 800);
      done && done();
      return;
    }
    if (el.textContent !== String(n)) { el.textContent = String(n); el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }
    t.textContent = "המירוץ מתחיל בעוד…";
    O.countT = setTimeout(tick, 80);
  };
  tick();
}

/* ---------- race board (classroom host) / host racer view ---------- */
function laneHtml(p) {
  var g = p.prog || {}, pct = Math.round((g.p || 0) * 100);
  var away = p.away || p.off;
  var st = p.fin ? (p.ok ? '<span class="mqo-badge">סיים</span>' : '<span class="mqo-badge bad">סיים · הלבבות נגמרו</span>')
    : (O.phase === "loading" ? (p.loaded === O.round ? '<span class="mqo-badge load">מוכן</span>' : '<span class="mqo-badge load">טוען…</span>') : "");
  var hearts = g.mh ? '<span class="hearts">לבבות: ' + Math.max(0, g.hp) + "/" + g.mh + "</span>" : "";
  return '<div class="mqo-lane' + (away ? " away" : "") + '" style="--pc:' + p.color + '" data-id="' + p.id + '">' +
    '<div class="who"><span class="pos">' + (p.rank || "") + '</span><span class="mqo-av">' + SVG.runner + '</span><span class="mqo-nm' + (away ? " away" : "") + '">' + esc(p.name) + '</span></div>' +
    '<div class="mqo-track"><div class="fill" style="width:' + pct + '%"></div><span class="runner" style="right:' + pct + '%">' + SVG.runner + '</span><span class="flag"></span></div>' +
    '<div class="mqo-stats"><span>' + pct + '% · ' + (g.sc || 0) + ' נק׳ · ' + (g.co || 0) + ' מטבעות</span><span>' + hearts + ' ' + st + (away ? ' <small>לא במסך</small>' : "") + '</span></div></div>';
}
function finInfo(list) { return 'קוד החדר: <b dir="ltr">' + esc(O.code) + '</b> · סיימו ' + list.filter(function (p) { return p.fin; }).length + ' מתוך ' + list.length; }
function renderRaceBoard() {
  if (O.role !== "host") return;
  if (O.hostRec) { hideRoot(); renderHudFromHost(); return; }
  var list = standings();
  var title = O.phase === "loading" ? "טוענים את המסלול…" : O.phase === "count" ? "המירוץ מתחיל…" : "מירוץ חי";
  var fin = list.filter(function (p) { return p.fin; }).length;
  var key = O.phase + "|" + O.round;
  if (root.classList.contains("on") && $("#mqoLanes") && root.dataset.board === key) {
    /* update in place so the host's buttons are not re-created under the pointer */
    $("#mqoLanes").innerHTML = list.map(laneHtml).join("");
    var fi = $("#mqoFinInfo"); if (fi) fi.innerHTML = finInfo(list);
    return;
  }
  showRoot(true);
  root.dataset.board = key;
  root.innerHTML = topBar(title + ' · סיבוב ' + O.round, '<button type="button" class="btn r" id="mqoEndRound">סיים סבב</button><button type="button" class="btn s" id="mqoCloseRoom">' + SVG.exit + '<span>יציאה מהחדר</span></button>') +
    '<div class="mqo-body"><div class="mqo-rhead"><div class="info">' + esc(cfgText(O.cfg)) + '</div><div class="info"><span id="mqoFinInfo">' + finInfo(list) + '</span></div></div>' +
    '<div class="mqo-lanes" id="mqoLanes">' + list.map(laneHtml).join("") + '</div></div>';
}

/* ---------- podium ---------- */
function podiumHtml(list, meId) {
  var top = [list[1], list[0], list[2]];
  var cls = ["p2", "p1", "p3"], nums = [2, 1, 3];
  var h = '<div class="mqo-podium">' + top.map(function (p, i) {
    if (!p) return '<div class="mqo-pod ' + cls[i] + '"></div>';
    var g = p.prog || {};
    return '<div class="mqo-pod ' + cls[i] + '"><span class="mqo-av" style="--pc:' + p.color + ';width:2.4em;height:2.4em">' + SVG.runner + '</span><span class="nm">' + esc(p.name) + '</span><span class="sc">' + (g.sc || 0) + ' נק׳</span><div class="blk">' + nums[i] + '</div></div>';
  }).join("") + '</div>';
  h += '<table class="mqo-stand"><thead><tr><th>מקום</th><th>שם</th><th>התקדמות</th><th>ניקוד</th><th>מטבעות</th><th>מצב</th></tr></thead><tbody>' +
    list.map(function (p) {
      var g = p.prog || {};
      return '<tr' + (p.id === meId ? ' class="me"' : "") + '><td>' + p.rank + '</td><td class="' + ((p.away || p.off) ? "away" : "") + '">' + esc(p.name) + '</td><td>' + Math.round((g.p || 0) * 100) + '%</td><td>' + (g.sc || 0) + '</td><td>' + (g.co || 0) + '</td><td>' + (p.fin ? (p.ok ? "סיים" : "הלבבות נגמרו") : "לא סיים") + '</td></tr>';
    }).join("") + '</tbody></table>';
  return h;
}
function renderHostPodium() {
  if (O.role !== "host") return;
  showRoot(true);
  var list = standings();
  root.innerHTML = topBar("תוצאות המירוץ · סיבוב " + O.round, '<button type="button" class="btn r" id="mqoCloseRoom">' + SVG.exit + '<span>יציאה מהחדר</span></button>') +
    '<div class="mqo-body"><p class="mqo-status">' + esc(cfgText(O.cfg)) + (O.endedByHost ? " · הסבב הסתיים על ידי המארח" : "") + '</p>' +
    podiumHtml(list, O.hostRec ? O.hostRec.id : -1) +
    '<div class="mqo-row"><button type="button" class="btn g" id="mqoNextRound">סיבוב חדש באותו חדר</button></div>' +
    '<p class="mqo-note">קוד החדר נשאר <b dir="ltr">' + esc(O.code) + '</b>. השחקנים נשארים מחוברים, בלי לסרוק שוב.</p></div>';
}

/* ---------- player ---------- */
function openJoin(code) {
  buildDom();
  O.role = "player"; O.phase = "join";
  showRoot(true);
  root.innerHTML = topBar("הצטרפות עם קוד", "") +
    '<div class="mqo-body"><div class="mqo-card" style="width:min(100%,520px)">' +
    '<div class="mqo-field"><label for="mqoJCode">קוד החדר (5 ספרות)</label><input id="mqoJCode" class="mqo-code-in" type="text" inputmode="numeric" maxlength="5" autocomplete="off" value="' + esc(code || "") + '"></div>' +
    '<div class="mqo-field"><label for="mqoJName">השם שיופיע במירוץ</label><input id="mqoJName" type="text" maxlength="16" autocomplete="nickname" value="' + esc(defaultName()) + '"></div>' +
    '<p class="mqo-status" id="mqoJStat" role="status"></p>' +
    '<div class="mqo-row"><button type="button" class="btn g" id="mqoJoinGo">הצטרפות</button><button type="button" class="btn s" id="mqoJoinBack">חזרה</button></div></div></div>';
  $("#mqoJCode").oninput = function () { this.value = this.value.replace(/\D/g, "").slice(0, 5); };
  $("#mqoJCode").onkeydown = $("#mqoJName").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); playerJoin(); } };
  setTimeout(function () { var c = $("#mqoJCode"), n = $("#mqoJName"); if (c && !c.value) c.focus(); else if (n) n.focus(); }, 80);
}
function jstat(t, err) { var el = $("#mqoJStat"); if (el) { el.textContent = t || ""; el.classList.toggle("err", !!err); } }
function playerJoin() {
  var code = ($("#mqoJCode") || {}).value || "", name = cleanName(($("#mqoJName") || {}).value || "");
  code = code.replace(/\D/g, "");
  if (!/^\d{5}$/.test(code)) { jstat("הקוד הוא 5 ספרות.", true); return; }
  if (!name) { jstat("כתבו שם כדי להצטרף.", true); $("#mqoJName").focus(); return; }
  try { localStorage.setItem("mqOnline.name", name); } catch (e) {}
  try { O.n && O.n.close(); } catch (e) {}
  O.code = code; O.name = name; O.cid = getCid(); O.joined = false; O.pid = 0; O.last = null;
  jstat("מתחברים…");
  O.n = window.MilaNet.join(code, O.cid, playerMsg, function (k) {
    if (k === "online") { hello(); if (!O.joined) jstat("מחוברים לשרת. מחפשים את החדר…"); }
    else if (k === "noconn") { if (!O.joined) jstat("אין חיבור לשרת המשחק כרגע. ממשיכים לנסות…", true); }
    else if (k === "noroom") { if (!O.joined) jstat("לא נמצא חדר פתוח עם הקוד " + code + ". בדקו את הקוד, או בקשו מהמורה לפתוח את החדר.", true); }
  });
  clearInterval(O.ping);
  O.ping = setInterval(function () {
    if (!O.n) return;
    if (!O.joined) hello(); else O.n.send({ t: "ping" });
  }, 3000);
}
function hello() { if (O.n) O.n.send({ t: "hello", name: O.name }); }
function playerLeave() {
  try { O.n && O.n.send({ t: "bye" }); } catch (e) {}
  setTimeout(function () { try { O.n && O.n.close(); } catch (e) {} O.n = null; }, 150);
  clearInterval(O.ping); clearInterval(O.repT); clearTimeout(O.countT);
  hudEl.classList.remove("on"); countEl.classList.remove("on");
  try { if (G().isOn()) G().end(); } catch (e) {}
  document.body.classList.remove("mqo-playing");
  O.role = ""; O.joined = false; O.phase = "";
  hideRoot();
}
function playerMsg(m) {
  if (O.role !== "player" || !m) return;
  O.lastHost = Date.now();
  if (m.t === "wel") { var first = !O.joined; O.joined = true; O.pid = m.pid; if (first) { jstat(""); hello(); sendAway(); } return; }
  if (m.t === "closed") { playerLeave(); buildDom(); return; }
  if (m.t !== "st" || !O.joined) return;
  applyState(m);
}
function P(m) {
  return (m.P || []).map(function (a) { return { id: a[0], name: a[1], color: a[2], prog: { p: a[3], sc: a[4], co: a[5], hp: a[6], mh: a[7], i: a[14], n: a[15] }, fin: a[8], ok: a[9], away: a[10], rank: a[11], late: a[12], loaded: a[13] }; });
}
function applyState(m) {
  var prevRound = O.round, prevPhase = O.phase;
  O.last = m; O.cfg = m.cfg || O.cfg;
  var newRound = m.r !== O.round;
  if (newRound) O.round = m.r;
  if (m.ph === "setup" || m.ph === "lobby") {
    if (prevPhase === "race" || prevPhase === "podium" || prevPhase === "count" || prevPhase === "loading" || G().isOn()) leaveLocalLevel();
    O.phase = "wait"; renderWait(m); return;
  }
  if (m.ph === "loading") {
    if (O.startedRound !== m.r) {
      O.startedRound = m.r; O.seed = 0; O.myEnd = null; O.goPending = 0;
      O.seed = null;
    }
    O.phase = "loading";
    if (O.loadedRound !== m.r && O.loadingRound !== m.r) { O.loadingRound = m.r; startPlayerLevel(m); }
    if (O.loadedRound === m.r && O.n) O.n.send({ t: "loaded", r: m.r });
    renderLoadingWait(m);
    return;
  }
  if (m.ph === "count") {
    O.phase = "count";
    if (O.startedRound !== m.r) { O.startedRound = m.r; }
    if (O.loadedRound !== m.r && O.loadingRound !== m.r) { O.loadingRound = m.r; startPlayerLevel(m); }
    if (O.countRound !== m.r) {
      O.countRound = m.r;
      if (O.loadedRound === m.r) { runCountdown(Math.max(300, m.left || 0), function () { localGo(m.r); }); }
      else O.goPending = Date.now() + (m.left || 0);
    }
    return;
  }
  if (m.ph === "race") {
    O.phase = "race";
    if (O.startedRound !== m.r) { O.startedRound = m.r; }
    if (O.loadedRound !== m.r && O.loadingRound !== m.r) { O.loadingRound = m.r; startPlayerLevel(m); O.goPending = Date.now(); }
    if (O.loadedRound === m.r) localGo(m.r);
    hideRoot();
    renderPlayerHud();
    return;
  }
  if (m.ph === "podium") {
    O.phase = "podium";
    clearTimeout(O.countT); countEl.classList.remove("on");
    try { G().hold(); } catch (e) {}
    clearInterval(O.repT);
    hudEl.classList.remove("on");
    renderPlayerPodium(m);
  }
}
function startPlayerLevel(m) {
  // seed comes from the host inside cfg? No: seed is sent as m.sd
  var seed = m.sd || 1;
  O.myEnd = null;
  try {
    G().begin({ seed: seed, grade: O.cfg.grade, diff: O.cfg.diff });
    document.body.classList.add("mqo-playing");
    Promise.resolve(G().start(O.cfg.world, O.cfg.stage)).catch(function (e) { console.error(e); });
  } catch (e) { console.error(e); }
}
function maybeLocalGo() {
  if (O.goPending) { var left = O.goPending - Date.now(); O.goPending = 0; if (left > 200) runCountdown(left, function () { localGo(O.round); }); else localGo(O.round); }
  else if (O.phase === "race") localGo(O.round);
}
function localGo(r) {
  if (O.beganRound === r) return;
  if (O.loadedRound !== r) { O.goPending = O.goPending || Date.now(); return; }
  O.beganRound = r;
  countEl.classList.remove("on");
  try { G().go(); } catch (e) {}
  hideRoot();
  startLocalReports();
  renderPlayerHud();
}
function leaveLocalLevel() {
  clearInterval(O.repT); clearTimeout(O.countT); countEl.classList.remove("on");
  hudEl.classList.remove("on");
  try { if (G().isOn()) { G().end(); } } catch (e) {}
  document.body.classList.remove("mqo-playing");
}
function renderWait(m) {
  showRoot(true);
  var ps = P(m);
  root.innerHTML = topBar("שלום " + esc(O.name) + "!", '<button type="button" class="btn r" id="mqoPlayerLeave">' + SVG.exit + '<span>יציאה מהחדר</span></button>') +
    '<div class="mqo-body"><div class="mqo-card" style="width:min(100%,760px);text-align:center"><h3>חדר <span dir="ltr">' + esc(O.code) + '</span></h3>' +
    '<p class="mqo-note" style="font-size:clamp(16px,2vw,22px)">' + esc(cfgText(O.cfg)) + '</p>' +
    '<div class="mqo-plist" style="justify-content:center">' + ps.map(chipHtml).join("") + '</div>' +
    '<p class="mqo-status">' + (m.r > 0 ? "מחכים למארח… הסבב הבא יתחיל מיד, בלי לסרוק שוב." : "מחכים שהמארח יתחיל את המירוץ…") + '</p></div></div>';
}
function renderLoadingWait(m) {
  showRoot(true);
  root.innerHTML = topBar("טוענים את המסלול…", "") + '<div class="mqo-body"><div class="mqo-card" style="width:min(100%,760px);text-align:center"><p class="mqo-status">' + esc(cfgText(O.cfg)) + '</p><p class="mqo-note">המירוץ יתחיל כשכולם מוכנים.</p></div></div>';
}
function renderPlayerHud() {
  if (O.role !== "player" || !O.last || !(O.phase === "race")) { return; }
  var ps = P(O.last), me = ps.filter(function (p) { return p.id === O.pid; })[0];
  var top = ps.slice().sort(function (a, b) { return a.rank - b.rank; }).slice(0, 3);
  if (me && me.rank > 3) top.push(me);
  hudEl.innerHTML = (me ? '<span class="me">מקום ' + me.rank + ' מתוך ' + ps.length + '</span>' : "") +
    top.map(function (p) { var pct = Math.round((p.prog.p || 0) * 100); return '<span class="rk' + (p.id === O.pid ? " mine" : "") + '" style="--pc:' + p.color + '"><b>' + p.rank + '</b> <span class="' + (p.away ? "away" : "") + '">' + esc(p.name) + '</span> <span class="bar"><i style="width:' + pct + '%"></i></span> ' + pct + '%' + (p.fin ? " ✓".replace("✓", "") : "") + '</span>'; }).join("");
  hudEl.classList.add("on");
  if (O.myEnd) { hudEl.innerHTML = '<span class="me">' + (O.myEnd.ok ? "סיימתם!" : "הלבבות נגמרו") + '</span><span>מחכים לשאר השחקנים…</span>' + hudEl.innerHTML; }
}
function renderHudFromHost() {
  if (!O.hostRec || O.phase !== "race") { hudEl.classList.remove("on"); return; }
  var ps = standings(), me = O.hostRec;
  var top = ps.slice(0, 3); if (me.rank > 3) top.push(me);
  hudEl.innerHTML = '<span class="me">מקום ' + me.rank + ' מתוך ' + ps.length + '</span>' + top.map(function (p) { var pct = Math.round(((p.prog && p.prog.p) || 0) * 100); return '<span class="rk' + (p.id === me.id ? " mine" : "") + '" style="--pc:' + p.color + '"><b>' + p.rank + '</b> ' + esc(p.name) + ' <span class="bar"><i style="width:' + pct + '%"></i></span> ' + pct + '%</span>'; }).join("") +
    ' <button type="button" class="btn s" id="mqoHostEnd" style="pointer-events:auto">סיים סבב</button>';
  hudEl.classList.add("on");
  var b = $("#mqoHostEnd"); if (b) b.onclick = function () { hostEndRound(true); };
  if (O.myEnd) hudEl.innerHTML = '<span class="me">' + (O.myEnd.ok ? "סיימתם!" : "הלבבות נגמרו") + '</span>' + hudEl.innerHTML;
}
function renderPlayerPodium(m) {
  showRoot(true);
  var ps = P(m).sort(function (a, b) { return a.rank - b.rank; });
  root.innerHTML = topBar("תוצאות המירוץ · סיבוב " + m.r, '<button type="button" class="btn r" id="mqoPlayerLeave">' + SVG.exit + '<span>יציאה מהחדר</span></button>') +
    '<div class="mqo-body">' + podiumHtml(ps, O.pid) + '<p class="mqo-status">מחכים למארח… הסבב הבא יתחיל באותו חדר, בלי לסרוק שוב.</p></div>';
}

/* ---------- away / minimized ---------- */
function sendAway() {
  var v = document.hidden ? 1 : 0;
  O.away = !!v;
  if (O.role === "player" && O.n && O.joined) O.n.send({ t: "away", v: v });
  if (O.role === "host" && O.hostRec) { O.hostRec.away = v; hostChanged(); }
}
document.addEventListener("visibilitychange", sendAway);
window.addEventListener("pageshow", sendAway);
window.addEventListener("pagehide", function () { try { if (O.role === "player" && O.n) O.n.send({ t: "away", v: 1 }); } catch (e) {} });

/* ---------- guest join box on the login screen ---------- */
function gateJoinBox() {
  var gate = document.getElementById("eng-login-gate"), box = gate && gate.querySelector(".lg-box");
  if (!box || box.querySelector("#mqoGateJoin")) return;
  var d = document.createElement("div");
  d.id = "mqoGateJoin"; d.className = "mqo-gate";
  d.innerHTML = '<h3>יש לכם קוד מהמורה?</h3><p>אפשר להצטרף למירוץ אונליין בלי חשבון.</p>' +
    '<input id="mqoGateCode" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" dir="ltr" placeholder="12345" aria-label="קוד החדר">' +
    '<button type="button" id="mqoGateGo">הצטרפות עם קוד</button><p class="msg" id="mqoGateMsg" role="status"></p>';
  var hint = box.querySelector(".lg-hint");
  if (hint) box.insertBefore(d, hint.nextSibling); else box.insertBefore(d, box.firstChild);
  var inp = d.querySelector("#mqoGateCode");
  function go() {
    var c = String(inp.value || "").replace(/\D/g, "");
    if (!/^\d{5}$/.test(c)) { d.querySelector("#mqoGateMsg").textContent = "הקוד הוא 5 ספרות."; inp.focus(); return; }
    location.assign(location.pathname + "?code=" + c);
  }
  d.querySelector("#mqoGateGo").onclick = go;
  inp.oninput = function () { inp.value = inp.value.replace(/\D/g, "").slice(0, 5); };
  inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } };
}
function boot() {
  var wait = setInterval(function () {
    if (!window.MQOnlineGame || !window.MilaNet) return;
    clearInterval(wait);
    buildDom();
    var code = (new URLSearchParams(location.search).get("code") || "").replace(/\D/g, "");
    if (/^\d{5}$/.test(code)) {
      var t = setInterval(function () { var s = $("#s-title"); if (s && !s.classList.contains("hidden")) { clearInterval(t); openJoin(code); } }, 300);
    }
    gateJoinBox();
    try { new MutationObserver(gateJoinBox).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  }, 150);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
window.__mqo = O;
})();
