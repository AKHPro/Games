
/* Grammar Maze 2.7.6 - "כל אחד במבוך": classroom room where every student plays the 3D maze alone on the phone
   and the teacher's board shows every student's live maze (mini-map, question, score). Uses the same relay transport as the Duel
   (duel-net.js). The host (teacher / board) is not a player. Guests join with a code, no login. (c) 2026 Amir - Englishia */
(function () {
"use strict";
const V = "2.7.6";
const qs = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const URLP = new URLSearchParams(location.search);
const MR = window.__GMR = { log: [] };

/* ---- separate relay namespace so maze-room codes never collide with duel rooms ---- */
if (window.GMDuelNet && !GMDuelNet.__mzWrapped) {
  const oh = GMDuelNet.host, oj = GMDuelNet.join;
  GMDuelNet.host = function (code) { return oh.apply(this, arguments); };
  GMDuelNet.join = function (code) { return oj.apply(this, arguments); };
}

let H = null, P = null;

const CSS = [
'#mzroom{position:fixed;inset:0;z-index:67;background:radial-gradient(ellipse at 50% 0%,#3a3226 0%,#1b1712 55%,#100d0a 100%);color:#f3ead6;display:flex;flex-direction:column;overflow:auto;font-family:inherit;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}',
'#mzroom[hidden]{display:none}',
'#mzroom *{box-sizing:border-box}',
'#mzroom .mz-top{display:flex;align-items:center;gap:10px;min-height:58px;padding:8px 12px 6px 160px;direction:ltr}',
'#mzroom .mz-top .t{font-weight:900;font-size:22px}',
'#mzroom .mz-main{flex:1;padding:10px 16px 20px;direction:rtl}',
'#mzroom .mz-btn{font:inherit;font-weight:800;font-size:clamp(18px,1.8vw,26px);padding:12px 22px;border-radius:14px;border:2px solid #f2a33a;background:linear-gradient(#f2a33a,#c47a1e);color:#1b1712;cursor:pointer}',
'#mzroom .mz-btn.sec{background:transparent;color:#f3ead6;border-color:rgba(234,217,174,.4)}',
'#mzroom .mz-btn:disabled{opacity:.45}',
'#mzroom .mz-card{background:rgba(42,49,61,.9);border:1px solid rgba(234,217,174,.28);border-radius:18px;padding:16px 18px;max-width:760px;margin:0 auto 14px}',
'#mzroom .mz-lobby{display:grid;grid-template-columns:minmax(280px,400px) 1fr;gap:16px;align-items:start}',
'@media (max-width:760px){#mzroom .mz-lobby{grid-template-columns:1fr}}',
'#mzroom .mz-qr{display:block;margin:8px auto;background:#fff;border:0;border-radius:14px;padding:8px;cursor:zoom-in}',
'#mzroom .mz-qr canvas{display:block;width:min(240px,60vw);height:auto;image-rendering:pixelated}',
'#mzroom .mz-code{font-size:clamp(40px,5vw,72px);font-weight:900;letter-spacing:.14em;text-align:center;color:#ffd04a;direction:ltr}',
'#mzroom .mz-url{text-align:center;direction:ltr;opacity:.8;font-size:15px;word-break:break-all}',
'#mzroom h2,#mzroom h3{margin:4px 0 10px}',
'#mzroom .mz-players{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}',
'#mzroom .mz-pt{background:rgba(0,0,0,.3);border-radius:12px;padding:8px 10px;font-weight:800;font-size:20px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'#mzroom .mz-set{font-size:clamp(16px,1.4vw,22px);line-height:1.6}',
'#mzroom .mz-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px}',
'#mzroom input{font:inherit;font-size:22px;padding:10px 12px;border-radius:12px;border:1.5px solid rgba(234,217,174,.4);background:#1b1712;color:#f3ead6;width:100%;margin:6px 0 12px}',
'#mzroom .mz-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}',
'#mzroom .mz-tile{background:rgba(42,49,61,.92);border:1.5px solid rgba(234,217,174,.28);border-radius:14px;padding:8px 10px;display:grid;grid-template-columns:110px 1fr;gap:8px;align-items:center}',
'#mzroom .mz-tile canvas{width:110px;height:110px;background:rgba(0,0,0,.35);border-radius:10px}',
'#mzroom .mz-tile .nm{font-weight:900;font-size:clamp(18px,1.6vw,26px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'#mzroom .mz-tile .q{direction:ltr;text-align:left;font-size:clamp(14px,1.15vw,19px);line-height:1.25;max-height:3.8em;overflow:hidden}',
'#mzroom .mz-tile .st{font-size:clamp(14px,1.1vw,18px)}',
'#mzroom .ok{color:#b6e38f}#mzroom .bad{color:#ff9a90}#mzroom .gold{color:#ffd04a}',
'#mzroom .mz-away{text-decoration:line-through;text-decoration-thickness:2px;text-decoration-color:#e0574e;opacity:.6}',
'#mzroom .mz-awaydot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#e0574e;margin-inline-start:6px;vertical-align:middle}',
'#mzroom .mz-bhead{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:10px;font-size:clamp(18px,1.6vw,28px);font-weight:800}',
'#mzroom .mz-res{display:grid;gap:6px;margin:8px 0}',
'#mzroom .mz-rr{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;background:rgba(0,0,0,.28);border-radius:12px;padding:8px 12px;font-size:clamp(18px,1.7vw,30px);font-weight:800}',
'#mzroom .mz-lb{position:fixed;inset:0;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;z-index:99;cursor:zoom-out}',
'#mzroom .mz-lb canvas{width:min(80vh,90vw);height:auto;background:#fff;border-radius:18px;padding:12px;image-rendering:pixelated}',
'#mzroom .mz-credit{text-align:center;direction:ltr;font-size:12px;opacity:.7;margin-top:16px}',
'#mzroom .mz-msg{color:#ff9a90;min-height:1.2em}',
'#mzWait{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;background:rgba(20,16,10,.92);border:2px solid #f2a33a;border-radius:16px;padding:12px 20px;color:#f3ead6;font-weight:800;font-size:20px;text-align:center;direction:rtl;max-width:92vw}',
'#mzWait[hidden]{display:none}',
'#gmModePick{position:fixed;inset:0;z-index:68;background:rgba(10,8,6,.86);display:flex;align-items:center;justify-content:center;padding:16px}',
'#gmModePick[hidden]{display:none}',
'#gmModePick .mp-card{background:#2a313d;border:1.5px solid rgba(234,217,174,.3);border-radius:20px;padding:20px;width:min(560px,100%);direction:rtl;color:#f3ead6;display:grid;gap:12px}',
'#gmModePick h2{margin:0 0 4px;text-align:center}',
'#gmModePick button{font:inherit;font-weight:800;font-size:clamp(19px,2vw,26px);padding:14px 16px;border-radius:14px;border:2px solid #f2a33a;background:rgba(242,163,58,.14);color:#f3ead6;cursor:pointer;text-align:center}',
'#gmModePick button small{display:block;font-weight:600;font-size:.62em;opacity:.75;direction:ltr}',
'#gmModePick button.back{border-color:rgba(234,217,174,.35);background:transparent;font-size:18px}',
'.gm-modes{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}',
'.gm-modes .go{margin:0}',
'#startBtn.gm-hidden-start{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;padding:0!important;margin:0!important;border:0!important}'
].join("\n");

function root() {
  let r = document.getElementById("mzroom");
  if (r) return r;
  if (!document.getElementById("mzCss")) { const st = document.createElement("style"); st.id = "mzCss"; st.textContent = CSS; document.head.appendChild(st); }
  r = document.createElement("div"); r.id = "mzroom"; r.hidden = true; r.setAttribute("role", "dialog"); r.setAttribute("aria-label", "כל אחד במבוך");
  r.innerHTML = '<div class="mz-top"><span class="t">Grammar Maze <small>· כל אחד במבוך</small></span><span style="flex:1"></span><button type="button" class="mz-btn sec" data-mz="exit">יציאה</button></div><div class="mz-main" id="mzMain"></div>';
  document.body.appendChild(r);
  r.addEventListener("click", onClick);
  r.addEventListener("submit", e => { e.preventDefault(); joinSubmit(); });
  return r;
}
function credit() { return '<p class="mz-credit">\u00A9 2026 Amir \u00B7 Englishia \u00B7 All rights reserved \u00B7 Demo version ' + V + '</p>'; }
function shortPath() { try { if (typeof mpShortPath === "function") return mpShortPath(); } catch (e) {} return location.pathname; }
function joinURL(code) { return location.origin + shortPath() + "?maze=" + code; }
function digits(c) { return c.slice(0, 3) + " " + c.slice(3); }
function cleanName(s) { return String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 16); }
function qrInto(cv, code) { try { mpDrawQr(cv, joinURL(code)); } catch (e) {} }
function open(html) { const r = root(); r.hidden = false; qs("#mzMain", r).innerHTML = html; r._k = ""; }
function close() { const r = document.getElementById("mzroom"); if (r) r.hidden = true; }

function settingsLine() {
  const S = typeof settings !== "undefined" ? settings : {};
  const lv = typeof LEVELS !== "undefined" && LEVELS[S.level] ? LEVELS[S.level] : null;
  let grade = "";
  try { const g = window.EnglishiaGrade; if (g && typeof g.get === "function") grade = g.get() || ""; } catch (e) {}
  const topics = S.topics && S.topics.size != null ? S.topics.size : 0;
  return '<div class="mz-set"><div><b>רמת קושי:</b> ' + (lv ? esc(lv.label) + " · " + esc(lv.he) : esc(S.level || "")) + '</div>' + (grade ? '<div><b>רמה מומלצת:</b> ' + esc(String(grade)) + '</div>' : "") + '<div><b>נושאים:</b> ' + (topics ? '<span dir="ltr">' + topics + '</span> נושאים' : "לפי התפריט") + '</div><div><b>צמתים עד הזהב:</b> <span dir="ltr">' + esc(S.goal || "") + '</span></div><div style="opacity:.75;font-size:.85em">הרמה, הנושאים והחוקים נלקחים מההגדרות במסך הפתיחה של המבוך. כל תלמיד משחק מבוך משלו בטלפון.</div></div>';
}

/* ---------------- HOST ---------------- */
function hostCreate() {
  H = { code: String(100000 + Math.floor(Math.random() * 900000)), net: null, players: new Map(), ph: "lobby", round: 0, status: "", nextPid: 1 };
  H.net = GMDuelNet.host(H.code, hostRecv, k => { if (H) { H.status = k; render(); } });
  H.tick = setInterval(() => render(), 1000);
  open(""); render();
}
function hostRecv(m, cid) {
  if (!H || !m) return;
  if (m.t === "_drop") { const p = H.players.get(cid); if (p) { p.away = true; render(); } return; }
  if (m.t === "hello") {
    let p = H.players.get(cid);
    if (!p) {
      let name = cleanName(m.name) || "Player";
      const used = new Set([...H.players.values()].map(x => x.name.toLowerCase()));
      if (used.has(name.toLowerCase())) { let i = 2; while (used.has((name + " " + i).toLowerCase())) i++; name = name + " " + i; }
      p = { pid: H.nextPid++, cid, name, prog: null, away: false, seen: Date.now() };
      H.players.set(cid, p);
    }
    p.seen = Date.now(); p.away = !!m.away;
    H.net.send(cid, { t: "welcome", name: p.name });
    H.net.send(cid, stateFor());
    render(); return;
  }
  const p = H.players.get(cid); if (!p) return;
  p.seen = Date.now();
  if (m.t === "away") { p.away = !!m.v; render(); return; }
  if (m.t === "prog") { if (m.round === H.round) p.prog = m; if (m.away != null) p.away = !!m.away; render(); maybeEnd(); return; }
  if (m.t === "bye") { H.players.delete(cid); render(); }
}
function isAway(p) { return !!p.away || Date.now() - p.seen > 10000; }
function stateFor() { return { t: "mz", ph: H.ph, round: H.round }; }
function hostSendAll() { if (!H) return; H.players.forEach(p => { try { H.net.send(p.cid, stateFor()); } catch (e) {} }); }
function hostStart() {
  if (!H || !H.players.size) return;
  H.round++; H.ph = "play"; H.players.forEach(p => { p.prog = null; });
  hostSendAll(); render();
}
function maybeEnd() {
  if (!H || H.ph !== "play") return;
  const ps = [...H.players.values()];
  if (ps.length && ps.every(p => p.prog && p.prog.fin)) { H.ph = "over"; hostSendAll(); render(); }
}
function hostEndRound() { if (!H) return; H.ph = "over"; hostSendAll(); render(); }
function hostClose() {
  if (!H) return;
  try { H.net.broadcast({ t: "closed" }); } catch (e) {}
  const net = H.net; setTimeout(() => { try { net.close(); } catch (e) {} }, 800);
  clearInterval(H.tick); H = null;
}
function ranking() {
  return [...H.players.values()].sort((a, b) => { const x = a.prog || {}, y = b.prog || {}; return (y.score || 0) - (x.score || 0) || (y.ok || 0) - (x.ok || 0); });
}
function miniMap(cv, path) {
  const c = cv.getContext("2d"), w = cv.width, h = cv.height;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
  let x = 0, y = 0, dx = 0, dy = -1; const pts = [[0, 0]], segs = [];
  (path || []).forEach(st => {
    x += dx; y += dy; pts.push([x, y]);
    const L = [dy, -dx], Rr = [-dy, dx], S = [dx, dy];
    const nd = st[0] === "L" ? L : st[0] === "R" ? Rr : S; dx = nd[0]; dy = nd[1];
    segs.push([x, y, x + dx, y + dy, st[1]]); x += dx; y += dy; pts.push([x, y]);
  });
  let minx = 0, maxx = 0, miny = 0, maxy = 0; pts.forEach(([a, b]) => { minx = Math.min(minx, a); maxx = Math.max(maxx, a); miny = Math.min(miny, b); maxy = Math.max(maxy, b); });
  const pad = 12, sc = Math.min((w - pad * 2) / Math.max(2, maxx - minx), (h - pad * 2) / Math.max(2, maxy - miny));
  const ox = w / 2 - (minx + maxx) / 2 * sc, oy = h / 2 - (miny + maxy) / 2 * sc, X = v => ox + v * sc, Y = v => oy + v * sc;
  c.lineCap = "round"; c.lineWidth = Math.max(2, sc * .18);
  c.strokeStyle = "rgba(234,217,174,.55)";
  for (let i = 0; i < pts.length - 1; i += 2) { c.beginPath(); c.moveTo(X(pts[i][0]), Y(pts[i][1])); c.lineTo(X(pts[i + 1][0]), Y(pts[i + 1][1])); c.stroke(); }
  segs.forEach(s => { c.strokeStyle = s[4] ? "#8fbf63" : "#e0574e"; c.beginPath(); c.moveTo(X(s[0]), Y(s[1])); c.lineTo(X(s[2]), Y(s[3])); c.stroke(); });
  c.fillStyle = "#f2a33a"; c.beginPath(); c.arc(X(x), Y(y), Math.max(3, sc * .2), 0, Math.PI * 2); c.fill();
}
function nameHTML(p) { const a = isAway(p); return '<span class="' + (a ? "mz-away" : "") + '">' + esc(p.name) + '</span>' + (a ? '<i class="mz-awaydot" title="לא במסך"></i>' : ""); }
function hostRender() {
  const r = root(); if (r.hidden) r.hidden = false;
  const main = qs("#mzMain");
  if (H.ph === "lobby") {
    const sig = "lobby" + H.status;
    if (main._sig !== sig) {
      main._sig = sig;
      main.innerHTML = '<div class="mz-lobby"><div class="mz-card" style="text-align:center"><h3>הצטרפות לחדר</h3><button type="button" class="mz-qr" data-mz="qr" aria-label="הגדלת קוד ה-QR"><canvas id="mzQr"></canvas></button><div class="mz-code">' + digits(H.code) + '</div><div class="mz-url">' + esc(joinURL(H.code).replace(/^https?:\/\//, "")) + '</div><p>סרקו את הקוד או פתחו את הקישור, וכתבו שם. אפשר להיכנס גם בלי חשבון.</p><p>' + (H.status === "relay" || H.status === "peer" ? "החדר פתוח" : "פותחים את החדר…") + '</p></div>' +
      '<div class="mz-card"><h3>כל אחד במבוך</h3>' + settingsLine() + '<h3 style="margin-top:14px">שחקנים · <span id="mzCount" dir="ltr">0</span></h3><div class="mz-players" id="mzPlayers"></div>' +
      '<div class="mz-row"><button type="button" class="mz-btn" data-mz="start" id="mzStart">התחלת הסיבוב</button><button type="button" class="mz-btn sec" data-mz="settings">שינוי הגדרות המבוך</button></div></div></div>' + credit();
      qrInto(qs("#mzQr"), H.code);
    }
    const ps = [...H.players.values()];
    qs("#mzCount").textContent = String(ps.length);
    const box = qs("#mzPlayers"), h = ps.length ? ps.map(p => '<div class="mz-pt">' + nameHTML(p) + '</div>').join("") : '<p>מחכים לשחקנים…</p>';
    if (box._h !== h) { box._h = h; box.innerHTML = h; }
    qs("#mzStart").disabled = !ps.length;
    return;
  }
  if (H.ph === "play") {
    if (main._sig !== "play" + H.round) {
      main._sig = "play" + H.round;
      main.innerHTML = '<div class="mz-bhead"><span>סיבוב <span dir="ltr">' + H.round + '</span></span><span>שחקנים · <span dir="ltr" id="mzCount"></span></span><span>סיימו · <span dir="ltr" id="mzFin"></span></span><span style="flex:1"></span><button type="button" class="mz-btn sec" data-mz="end">סיום הסיבוב</button></div><div class="mz-grid" id="mzGrid"></div>' + credit();
    }
    const ps = [...H.players.values()].sort((a, b) => a.pid - b.pid);
    qs("#mzCount").textContent = String(ps.length);
    qs("#mzFin").textContent = ps.filter(p => p.prog && p.prog.fin).length + "/" + ps.length;
    const grid = qs("#mzGrid");
    const sig = ps.map(p => p.cid).join("|");
    if (grid._sig !== sig) {
      grid._sig = sig;
      grid.innerHTML = ps.map(p => '<div class="mz-tile" data-cid="' + esc(p.cid) + '"><canvas width="220" height="220"></canvas><div><div class="nm"></div><div class="st"></div><div class="q"></div></div></div>').join("");
    }
    ps.forEach(p => {
      const t = Array.from(grid.children).find(x => x.dataset.cid === p.cid); if (!t) return;
      const g = p.prog || {};
      const nm = nameHTML(p); const ne = t.querySelector(".nm"); if (ne._h !== nm) { ne._h = nm; ne.innerHTML = nm; }
      const last = g.last === "ok" ? '<span class="ok">תשובה נכונה</span>' : g.last === "bad" ? '<span class="bad">טעות</span>' : "";
      const stt = g.fin ? '<span class="gold">' + (g.fin === "gold" ? "הגיע/ה לזהב" : "המשחק נגמר") + '</span> · ' : "";
      const s = stt + '<span>ניקוד <b dir="ltr">' + (g.score || 0) + '</b></span> · <span>התקדמות <b dir="ltr">' + (g.ok || 0) + "/" + (g.goal || "") + '</b></span>' + (last ? " · " + last : "");
      const se = t.querySelector(".st"); if (se._h !== s) { se._h = s; se.innerHTML = s; }
      const q = g.fin ? "" : esc(g.q || ""); const qe = t.querySelector(".q"); if (qe._h !== q) { qe._h = q; qe.innerHTML = q; }
      const cv = t.querySelector("canvas"), pk = JSON.stringify(g.path || []); if (cv._p !== pk) { cv._p = pk; miniMap(cv, g.path || []); }
    });
    return;
  }
  if (H.ph === "over") {
    const rk = ranking();
    const sig = "over" + H.round + JSON.stringify(rk.map(p => [p.name, (p.prog || {}).score, isAway(p)]));
    if (main._sig === sig) return;
    main._sig = sig;
    main.innerHTML = '<div class="mz-card"><h2 style="text-align:center">תוצאות הסיבוב <span dir="ltr">' + H.round + '</span></h2><div class="mz-res">' + rk.map((p, i) => { const g = p.prog || {}; return '<div class="mz-rr"><span dir="ltr" class="gold">' + (i + 1) + '</span><span>' + nameHTML(p) + (g.fin === "gold" ? ' <small class="gold">· זהב</small>' : "") + '</span><span>ניקוד <b dir="ltr">' + (g.score || 0) + '</b></span></div>'; }).join("") + '</div>' +
      '<div class="mz-row" style="justify-content:center"><button type="button" class="mz-btn" data-mz="start">סיבוב חדש באותו חדר</button><button type="button" class="mz-btn sec" data-mz="exit">סגירת החדר</button></div><p style="text-align:center;opacity:.75">הקוד נשאר, והתלמידים לא צריכים לסרוק שוב.</p></div>' + credit();
  }
}
function render() { if (H) hostRender(); }

/* ---------------- PLAYER ---------------- */
function playerJoin(code, name) {
  const key = "gm-maze-cid-" + code;
  let cid = LS.get(key, ""); if (!cid) { cid = "m" + Math.random().toString(36).slice(2, 10); LS.set(key, cid); }
  LS.set("gm-maze-name", name);
  P = { code, cid, name, net: null, st: null, welcomed: false, played: 0, last: "" };
  try { const u = new URL(location.href); u.searchParams.set("maze", code); history.replaceState(null, "", shortPath() + u.search); } catch (e) {}
  connect();
  open('<div class="mz-card" style="text-align:center"><h2>מתחברים לחדר…</h2></div>');
}
function connect() {
  if (!P) return;
  P.net = GMDuelNet.join(P.code, P.cid, playerMsg, k => {
    if (!P) return;
    if (k === "ready") hello();
    else if (k === "noroom" && !P.welcomed) { const c = P.code; stop(); joinScreen(c, "לא מצאנו חדר עם הקוד הזה. בדקו את הקוד ונסו שוב."); }
    else if (k === "lost") setTimeout(() => { if (P) { try { P.net.close(); } catch (e) {} connect(); } }, 1500);
  });
}
function hello() { if (P && P.net) P.net.send({ t: "hello", name: P.name, away: !!document.hidden }); }
function stop() { if (!P) return; try { P.net && P.net.close(); } catch (e) {} P = null; hideWait(); }
function playerMsg(m) {
  if (!P || !m) return;
  if (m.t === "welcome") { P.welcomed = true; P.name = m.name || P.name; return; }
  if (m.t === "closed") { stop(); open('<div class="mz-card" style="text-align:center"><h2>החדר נסגר</h2><button type="button" class="mz-btn sec" data-mz="exit">חזרה</button></div>'); return; }
  if (m.t !== "mz") return;
  const prev = P.st; P.st = m;
  if (m.ph === "play" && m.round !== P.played) {
    P.played = m.round; P.last = ""; close(); hideWait();
    try { startGame(); } catch (e) { console.warn(e); }
    setTimeout(sendProg, 400);
  } else if (m.ph === "lobby") {
    close(); showWait("נכנסת! מחכים שהמורה יתחיל את הסיבוב.");
  } else if (m.ph === "over") {
    showWait("הסיבוב נגמר. התוצאות על הלוח. מחכים לסיבוב הבא…");
  }
  void prev;
}
function showWait(t) { let w = document.getElementById("mzWait"); if (!w) { w = document.createElement("div"); w.id = "mzWait"; document.body.appendChild(w); } w.textContent = t; w.hidden = false; }
function hideWait() { const w = document.getElementById("mzWait"); if (w) w.hidden = true; }
function progNow() {
  const g = typeof G !== "undefined" ? G : null; if (!g) return {};
  const q = g.cur && (g.phase === "fork" || g.phase === "fight") ? String(g.cur[1] || "") : "";
  const ok = (g.path || []).filter(s => s.ok).length;
  let fin = "";
  if (g.phase === "end") { const t = document.getElementById("endTitle"); fin = t && /gold|treasure|זהב|escape/i.test(t.textContent) ? "gold" : "end"; }
  return { path: (g.path || []).map(s => [s.dir, s.ok ? 1 : 0]), score: g.score || 0, q, ok, goal: g.goal || 0, fin, last: P ? P.last || "" : "" };
}
function sendProg() { if (!P || !P.net || !P.st || !P.played) return; try { P.net.send(Object.assign({ t: "prog", round: P.played, away: !!document.hidden }, progNow())); } catch (e) {} }
setInterval(sendProg, 700);
setInterval(() => { if (P && P.net && !P.st) hello(); }, 2000);
function sendAway(v) { if (P && P.net) { try { P.net.send({ t: "away", v: !!v }); } catch (e) {} } }
document.addEventListener("visibilitychange", () => sendAway(document.hidden));
window.addEventListener("pagehide", () => sendAway(true));
window.addEventListener("pageshow", () => sendAway(!!document.hidden));

function hookAnswers() {
  if (typeof choose !== "function" || choose._mz) return;
  const orig = choose;
  const wrapped = function (side) {
    const before = typeof G !== "undefined" ? (G.path || []).length : 0;
    const r = orig.apply(this, arguments);
    setTimeout(() => { if (P && typeof G !== "undefined") { const pth = G.path || []; if (pth.length > before) P.last = pth[pth.length - 1].ok ? "ok" : "bad"; sendProg(); } }, 80);
    return r;
  };
  wrapped._mz = true;
  try { choose = wrapped; } catch (e) {}
}

/* ---------------- join screen ---------------- */
function joinScreen(code, err) {
  const name = LS.get("gm-maze-name", "");
  open('<form class="mz-card" id="mzJoinF"><h2>הצטרפות למבוך כיתתי</h2><label>קוד החדר</label><input id="mzCode" inputmode="numeric" maxlength="7" dir="ltr" value="' + esc(code || "") + '"><label>השם שלך</label><input id="mzName" maxlength="16" value="' + esc(name) + '"><p class="mz-msg">' + esc(err || "") + '</p><div class="mz-row"><button type="submit" class="mz-btn" id="mzJoinBtn">כניסה</button><button type="button" class="mz-btn sec" data-mz="exit">חזרה</button></div></form>' + credit());
}
function joinSubmit() {
  const c = (qs("#mzCode") || {}).value || "", n = cleanName((qs("#mzName") || {}).value || "");
  const code = String(c).replace(/\D/g, "");
  if (code.length !== 6) { qs(".mz-msg").textContent = "הקוד הוא 6 ספרות."; return; }
  if (!n) { qs(".mz-msg").textContent = "כתבו שם."; return; }
  playerJoin(code, n);
}

/* ---------------- clicks ---------------- */
function onClick(e) {
  const b = e.target.closest("[data-mz]"); if (!b) return;
  const a = b.dataset.mz;
  if (a === "exit") {
    if (H) { if (H.players.size && !confirm("לסגור את החדר לכולם?")) return; hostClose(); }
    if (P) { try { P.net.send({ t: "bye" }); } catch (er) {} stop(); }
    close(); hideWait();
  } else if (a === "start") hostStart();
  else if (a === "end") hostEndRound();
  else if (a === "qr") {
    const lb = document.createElement("div"); lb.className = "mz-lb"; lb.innerHTML = '<canvas id="mzLbQr"></canvas>';
    lb.addEventListener("click", () => lb.remove()); root().appendChild(lb); qrInto(qs("#mzLbQr"), H.code);
  } else if (a === "settings") { close(); }
}

/* ---------------- mode split on the start screen ---------------- */
function pick() {
  let el = document.getElementById("gmModePick");
  if (!document.getElementById("mzCss")) { const st = document.createElement("style"); st.id = "mzCss"; st.textContent = CSS; document.head.appendChild(st); }
  if (!el) { el = document.createElement("div"); el.id = "gmModePick"; document.body.appendChild(el); }
  el.hidden = false;
  el.innerHTML = '<div class="mp-card"><h2>מבוך</h2>' +
    '<button type="button" data-pick="solo">משחק יחיד<small>Single player</small></button>' +
    '<button type="button" data-pick="class" data-teacher-host="1">פתיחת חדר כיתתי · כל אחד במבוך<small>Classroom room: everyone plays the maze, live screens on the board</small></button>' +
    '<button type="button" data-pick="mjoin">הצטרפות עם קוד<small>Join a classroom maze with a code</small></button>' +
    '<button type="button" class="back" data-pick="close">חזרה</button></div>';
  el.onclick = ev => {
    const b = ev.target.closest("[data-pick]"); if (!b) { if (ev.target === el) el.hidden = true; return; }
    const k = b.dataset.pick; el.hidden = true;
    if (k === "solo") { const s = document.getElementById("startBtn"); if (s) s.click(); }
    else if (k === "class") { hookAnswers(); hostCreate(); }
    else if (k === "mjoin") { hookAnswers(); joinScreen("", ""); }
  };
}
function boot() {
  const mb = document.getElementById("mazeModeBtn");
  if (mb) mb.addEventListener("click", pick);
  const code = (URLP.get("maze") || "").replace(/\D/g, "");
  if (code.length === 6) { hookAnswers(); joinScreen(code, ""); }
}
MR.host = () => H ? { code: H.code, ph: H.ph, round: H.round, status: H.status, players: [...H.players.values()].map(p => ({ name: p.name, away: isAway(p), prog: p.prog })) } : null;
MR.player = () => P ? { name: P.name, st: P.st, played: P.played } : null;
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
