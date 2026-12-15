/* Word Blast 1.1 - online classroom (פיצוץ מילים בכיתה).
   The teacher opens "projection" (הקרנה על הלוח) on the board; every student joins with the room code / QR and plays solo on a phone.
   Same proven room stack as Word Race and Sentence Sprint (js/net.js: PeerJS WebRTC, then the PeerJS signalling relay, then ntfy.sh).
   The projector is the host and is authoritative for the room: it picks the content for everyone (a shuffle-bag sequence, sent to every
   phone so no device re-picks on its own), times the round, ranks the players and draws every player's live board from the small state the phone streams (never video).
   (c) 2026 Amir - Englishia - All rights reserved */
import { drawMini, MCOLORS } from "./mini.js?v=1.1";

/* ---------- scoring (shown on every room screen) ---------- */
export const SCORE = { ok: 100, speedMax: 20, speedFull: 5, speedZero: 25, wrong: 20 };
export const speedBonus = (secs) => Math.round(SCORE.speedMax * Math.max(0, Math.min(1, (SCORE.speedZero - secs) / (SCORE.speedZero - SCORE.speedFull))));
export const roomScore = (ok, bad, spd) => Math.max(0, (ok | 0) * SCORE.ok + Math.min(spd | 0, (ok | 0) * SCORE.speedMax) - (bad | 0) * SCORE.wrong);
const accOf = (ok, bad) => (ok + bad ? Math.round((100 * ok) / (ok + bad)) : 0);
const MAX_PLAYERS = 40;
export const LIMS = [{ k: "t3", sec: 180, he: "3 דקות" }, { k: "t5", sec: 300, he: "5 דקות" }, { k: "t8", sec: 480, he: "8 דקות" }, { k: "shots", sec: 0, he: "עד שנגמרות היריות" }];
const limOf = (k) => LIMS.find((l) => l.k === k) || LIMS[1];

export function initRoom(A) {
  if (!document.getElementById("eng-exit-style")) {
    const s = document.createElement("style"); s.id = "eng-exit-style";
    s.textContent = ".gbtn.exitbtn,.iconbtn.exitbtn{display:inline-flex;align-items:center;gap:8px;width:auto;padding:0 14px;min-width:48px;font-weight:800;white-space:nowrap}.m .gbtn.exitbtn{padding:0 10px;font-size:14px}";
    document.head.appendChild(s);
  }

  const { $, $$, esc, stage, LS, SFX } = A;
  const RIC = {
    "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    "music-off": '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M2 2l20 20"/>',
    "zoom-in": '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "user-x": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5M22 8l-5 5"/>',
    "eye-off": '<path d="M9.9 4.2A10 10 0 0 1 12 4c7 0 10 8 10 8a13 13 0 0 1-1.7 2.7M6.6 6.6A13 13 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M2 2l20 20"/>',
    eye: '<path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8z"/><circle cx="12" cy="12" r="3"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    projector: '<rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="16" cy="12" r="2.5"/><path d="M6 17v3M18 17v3M6 11h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    "chev-l": '<path d="m15 18-6-6 6-6"/>', "chev-r": '<path d="m9 18 6-6-6-6"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>'
  };
  const ic = (n, size = 24, sw = 2.6, color) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color || "currentColor"}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RIC[n] || A.ICONS[n] || A.ICONS.help}</svg>`;
  const M = () => A.mobile();
  const now = () => Date.now();
  const T_ = (s) => { try { return window.EnglishiaLang && EnglishiaLang.lang !== "he" ? EnglishiaLang.t(s) : s; } catch (e) { return s; } };
  const fmtN = A.fmtN, mmss = A.mmss;
  const URLP = new URLSearchParams(location.search);
  let CID = LS.get("wb-cid", ""); if (!CID) { CID = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); LS.set("wb-cid", CID); }
  if (URLP.get("cid")) CID = String(URLP.get("cid")).slice(0, 30);   // tests: several players in one browser profile
  const cleanName = (s) => String(s || "").replace(/[<>&"'`\\\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
  const avatar = (col, size) => `<img class="rav" src="img/ball-${MCOLORS[col] || "blue"}-plain.png?v=${A.VERSION}" width="${size}" height="${size}" alt="">`;
  const codeFmt = (c) => String(c || "").slice(0, 3) + " " + String(c || "").slice(3);

  /* ---------- the task list: the host deals one shuffle-bag sequence and sends it to every phone ---------- */
  function slimPrompts(list) {
    const out = (list || []).map((p) => ({ type: p.type, lead: p.lead, text: p.text, native: !!p.native, ans: p.ans, wrong: (p.wrong || []).slice(), accepted: (p.accepted || []).slice(), item: p.item, topic: p.topic, say: p.say || "" }));
    if (list && list.fillers) out.fillers = list.fillers.slice();
    return out;
  }
  function sessionOpts(set, seed, items) {
    return { type: set.type, level: set.level, age: set.age, seed: seed || 1, teacher: { items: items || [] } };
  }
  function dealRoomPrompts(set, seed, items, session) {
    const opts = sessionOpts(set, seed, items);
    const bag = session || A.createSession(opts);
    return takeWithFillers(bag, set.n || 10, opts);
  }
  function takeWithFillers(session, n, opts) {
    return A.takePrompts(session, n, opts);
  }
  function roomPrompts(set, seed, items) {
    return dealRoomPrompts(set, seed, items, null);
  }
  const shotsFor = (set) => Math.round(A.levelOf(set.level).shots * Math.max(1, set.n / 10));
  const typeHe = (k) => (k === "teacher" ? "רשימה של המורה" : A.typeOf(k).he);
  const setSummary = (s) => `<span>${typeHe(s.type)}</span> · <span>${A.levelOf(s.level).he}</span>${s.type === "gap" || s.type === "trans" ? ` · <span>${window.EnglishiaGrade.label(s.age)}</span>` : ""} · <b class="en">${s.n}</b> <span>משימות</span> · <span>${limOf(s.lim).he}</span>`;
  const scoringLine = () => `<div class="rscore">${ic("help", M() ? 16 : 24)}<span>איך מחשבים ניקוד</span>:<span class="rs-i"><b class="en" dir="ltr">+${SCORE.ok}</b> <span>לכל פגיעה נכונה</span></span>·<span class="rs-i"><b class="en" dir="ltr">+${SCORE.speedMax}</b> <span>לכל היותר, על תשובה מהירה</span></span>·<span class="rs-i"><b class="en" dir="ltr">−${SCORE.wrong}</b> <span>על פגיעה שגויה</span></span>·<span class="rs-i"><span>בתיקו: לפי הדיוק</span></span></div>`;

  /* ================= MENU CARD ================= */
  function menuCard() {
    return `<div class="classcard glass" id="classCard"><div class="kick">${ic("users", M() ? 18 : 26)}<span>כיתה אונליין</span></div>
      <div class="cc-btns"><button class="btn blue cc-b" id="bProject" data-teacher-host="1">${ic("projector", M() ? 24 : 34, 2.6)}<span>הקרנה על הלוח</span></button>
      <button class="btn purple cc-b" id="bJoinClass">${ic("hash", M() ? 24 : 32, 2.8)}<span>הצטרפות עם קוד</span></button></div>
      <div class="cc-note">המורה מקרין/ה, כל תלמיד משחק בטלפון שלו</div></div>`;
  }
  function menuWire() {
    const p = $("#bProject"), j = $("#bJoinClass");
    if (p) p.onclick = () => { SFX.tap(); settingsScreen(false); };
    if (j) j.onclick = () => { SFX.tap(); joinScreen(""); };
  }

  /* ================= HOST: settings (also "change settings" after the room is open) ================= */
  let RSET = Object.assign({ type: "gap", level: "normal", age: "y12", n: 10, lim: "t5" }, LS.get("wb-room", {}));
  RSET.age = window.EnglishiaGrade.get();   /* 1.1.12: shared grade */
  function settingsScreen(edit) {
    const S = Object.assign({}, edit && H ? H.set : RSET);
    if (S.type === "teacher" && !A.teacherList().items.length) S.type = "gap";
    if (edit && H) H.editing = true;
    A.lock(false);
    A.show("rsettings", () => {
      const tl = A.teacherList().items.length;
      const types = A.TYPES.map((t) => { const on = S.type === t.k, dis = t.k === "teacher" && !tl; return `<button class="rchip${on ? " on" : ""}" data-rt="${t.k}" ${dis ? "disabled" : ""} aria-pressed="${on}">${A.ico(t.ico, M() ? 20 : 28)}<span>${t.he}</span>${t.k === "teacher" ? `<small>${tl ? `<b class="en">${tl}</b> <span>שורות</span>` : "<span>עדיין אין רשימה</span>"}</small>` : ""}</button>`; }).join("");
      const lv = A.LEVELS.map((l) => `<button class="rchip lv${S.level === l.k ? " on" : ""}" data-rl="${l.k}" style="--c:${l.color}" aria-pressed="${S.level === l.k}"><span>${l.he}</span></button>`).join("");
      const ages = A.AGES.map((a) => `<button class="rchip${S.age === a.k ? " on" : ""}" data-ra="${a.k}" aria-pressed="${S.age === a.k}">${a.he}<small>${a.cefr}</small></button>`).join("");
      const ns = [10, 20, 30].map((n) => `<button class="rchip${S.n === n ? " on" : ""}" data-rn="${n}" aria-pressed="${S.n === n}"><b class="en">${n}</b> <span>משימות</span></button>`).join("");
      const lims = LIMS.map((l) => `<button class="rchip${S.lim === l.k ? " on" : ""}" data-rm="${l.k}" aria-pressed="${S.lim === l.k}">${ic(l.sec ? "clock" : "crosshair", M() ? 18 : 24)}<span>${l.he}</span></button>`).join("");
      const ageOn = S.type === "gap" || S.type === "trans";
      A.stage.innerHTML = `<section class="scr on rset" id="s-rset">${A.bokeh()}
        <div class="topbar"><div class="grp"><button class="gbtn backbtn" id="bBack">${ic(A.BACK, M() ? 22 : 30, 3)}<span>${edit ? "חזרה לחדר" : "לתפריט"}</span></button></div>
          <div class="grp"><span class="rtitle">${ic("projector", M() ? 22 : 30)}<span>${edit ? "שינוי הגדרות החדר" : "הקרנה על הלוח: הגדרות החדר"}</span></span></div></div>
        <div class="rset-body glass">
          <div class="kick">${A.ico("puzzle", M() ? 18 : 26)}<span>סוג המשימה</span></div><div class="rchips">${types}</div>
          <div class="kick">${A.ico("gauge", M() ? 18 : 26)}<span>רמת קושי</span></div><div class="rchips">${lv}</div>
          <div class="kick${ageOn ? "" : " dim"}">${ic("users", M() ? 18 : 26)}<span>רמה מומלצת</span></div><div class="rchips${ageOn ? "" : " dim"}">${ages}</div>
          <div class="rrow"><div><div class="kick">${A.ico("target", M() ? 18 : 26)}<span>אורך הסבב</span></div><div class="rchips">${ns}</div></div>
            <div><div class="kick">${ic("flag", M() ? 18 : 26)}<span>סיום הסבב</span></div><div class="rchips">${lims}</div></div></div>
          <div class="rnote">${ic("users", M() ? 16 : 22)}<span>כל התלמידים מקבלים את אותן משימות באותו סדר. עד 40 שחקנים.</span></div>
          ${scoringLine()}
          <button class="btn orange rgo" id="bCreate">${edit ? ic("check", M() ? 26 : 36, 3) + "<span>שמירה</span>" : "<span>פתיחת חדר</span>" + ic(A.FWD, M() ? 26 : 36, 3)}</button>
        </div>${A.credit()}</section>`;
      $("#bBack").onclick = () => { if (edit && H) { H.editing = false; H.ph === "end" ? podiumScreen() : lobbyScreen(); } else A.menuScreen(); };
      $$("[data-rt]").forEach((b) => (b.onclick = () => { S.type = b.dataset.rt; SFX.tap(); A.view().render(); }));
      $$("[data-rl]").forEach((b) => (b.onclick = () => { S.level = b.dataset.rl; SFX.tap(); A.view().render(); }));
      $$("[data-ra]").forEach((b) => (b.onclick = () => { S.age = b.dataset.ra; window.EnglishiaGrade.set(S.age); SFX.tap(); A.view().render(); }));
      $$("[data-rn]").forEach((b) => (b.onclick = () => { S.n = +b.dataset.rn; SFX.tap(); A.view().render(); }));
      $$("[data-rm]").forEach((b) => (b.onclick = () => { S.lim = b.dataset.rm; SFX.tap(); A.view().render(); }));
      $("#bCreate").onclick = () => {
        SFX.tap(); RSET = Object.assign({}, S); LS.set("wb-room", RSET);
        if (edit && H) { H.editing = false; H.set = Object.assign({}, S); if (H.ph === "end") H.ph = "lobby"; hostBroadcast(); lobbyScreen(); A.toast(T_("ההגדרות נשמרו"), "ok"); return; }
        createRoom(Object.assign({}, S));
      };
    });
    musicSync();
  }

  /* ================= HOST: room ================= */
  let H = null;
  const newCode = () => String(100000 + Math.floor(Math.random() * 900000));
  function createRoom(set) {
    if (window.EnglishiaTeacher && !EnglishiaTeacher.canHost()) return;
    leaveAll();
    H = { code: newCode(), set, ph: "lobby", round: 0, seed: 0, prompts: [], items: null, players: new Map(), banned: new Set(), net: null, status: "", endsAt: 0, t0: 0, editing: false, beatN: 0, zoom: 0 };
    hostConnect();
    H.timer = setInterval(hostTick, 250);
    H.beat = setInterval(() => { if (H) { H.beatN++; hostBroadcast(H.beatN % 2 === 0); } }, 2500);
    lobbyScreen();
  }
  function hostConnect() {
    try { H.net && H.net.close(); } catch (e) {}
    H.net = WBNet.host(H.code, hostRecv, (k) => {
      if (!H) return;
      if (k === "taken") { H.code = newCode(); hostConnect(); if (A.view().name === "lobby") A.view().render(); return; }
      H.status = k; const el = $("#netst"); if (el) el.outerHTML = netBadge();
    });
  }
  function netBadge() {
    const k = H ? H.status : "";
    return `<span class="netst ${k === "peer" || k === "relay" ? "ok" : k ? "fb" : ""}" id="netst"><i></i><span>${k === "peer" || k === "relay" ? "מחובר" : k === "ntfy" ? "מחובר (גיבוי)" : "מתחבר…"}</span></span>`;
  }
  /* the address people type. Official build: englishia.app/word-blast (root redirect keeps ?code=); demo/local keep their own URL */
  const OFFICIAL = !A.DEMO && /(^|\.)englishia\.app$/.test(location.hostname);
  const shortAddr = () => (OFFICIAL ? "englishia.app/word-blast" : (location.host + location.pathname).replace(/\/(index\.html)?$/, ""));
  const joinURL = () => (OFFICIAL ? "https://englishia.app/word-blast/" : location.origin + location.pathname) + "?code=" + (H ? H.code : "");
  const joinShown = () => shortAddr() + (H ? "?code=" + H.code : "");
  function makeQR(cell) { try { const q = qrcode(0, "M"); q.addData(joinURL()); q.make(); return q.createSvgTag({ cellSize: cell || 4, margin: 0, scalable: true }); } catch (e) { return ""; } }

  function addPlayer(cid, name, col) {
    let p = H.players.get(cid);
    if (p) { p.on = true; p.last = now(); if (H.ph === "lobby") { p.name = name; p.col = col; } return p; }   // rejoin keeps score
    if (H.players.size >= MAX_PLAYERS) return "full";
    const pid = H.players.size ? Math.max(...[...H.players.values()].map((x) => x.pid)) + 1 : 1;
    p = { cid, pid, name, col, on: true, last: now(), joined: now(), bs: null, ok: 0, bad: 0, spd: 0, i: 0, done: 0, doneAt: 0, round: 0, fx: null, fxT: 0, dirty: true };
    H.players.set(cid, p); SFX.tap();
    if (H.ph === "play") A.toast(T_("שחקן הצטרף באמצע הסבב"), "ok");
    return p;
  }
  const pScore = (p) => roomScore(p.ok, p.bad, p.spd);
  const ranked = () => [...H.players.values()].sort((a, b) => pScore(b) - pScore(a) || accOf(b.ok, b.bad) - accOf(a.ok, a.bad) || (a.doneAt || 9e15) - (b.doneAt || 9e15) || a.pid - b.pid);
  function resetStats(p) { Object.assign(p, { bs: null, ok: 0, bad: 0, spd: 0, i: 0, done: 0, doneAt: 0, round: H.round, fx: null, dirty: true }); }
  function goMsg(p) {
    return { t: "go", r: H.round, seed: H.seed, set: H.set, items: H.items, prompts: slimPrompts(H.prompts), left: H.endsAt ? Math.max(0, H.endsAt - now()) : 0, shots: H.set.lim === "shots" ? shotsFor(H.set) : 0,
      res: p.round === H.round && (p.ok || p.bad || p.bs) ? { ok: p.ok, bad: p.bad, spd: p.spd, s: p.bs ? p.bs.s : null, d: p.done } : null };
  }
  function hostRecv(m, cid) {
    if (!H || !m || typeof m !== "object" || typeof cid !== "string" || cid.length > 40) return;
    const p = H.players.get(cid);
    if (m.t === "hello") {
      if (H.banned.has(cid)) { H.net.send(cid, { t: "kick" }); return; }   // kicked: the same identity cannot come back to this room
      const r = addPlayer(cid, cleanName(m.name) || "Player", Math.max(0, Math.min(5, m.col | 0)));
      if (r === "full") { H.net.send(cid, { t: "full" }); H.net.forget(cid); return; }
      H.net.send(cid, { t: "you", pid: r.pid });
      if (H.ph === "play") { if (r.round !== H.round) resetStats(r); H.net.send(cid, goMsg(r)); }   // late join / refresh mid-round
      else if (H.ph === "end" && H.lastEnd) H.net.send(cid, H.lastEnd);
      hostBroadcast(); hostRefresh(true);
      return;
    }
    if (!p) { if (m.t === "bs" || m.t === "ping") H.net.send(cid, { t: "who" }); return; }
    p.last = now(); if (!p.on) { p.on = true; hostRefresh(); }
    if (m.t === "bs") {
      if (H.ph !== "play" || m.r !== H.round || !m.b || typeof m.b !== "object") return;
      const b = m.b, N = H.prompts.length;
      const ok = Math.max(0, Math.min(N, b.ok | 0)), bad = Math.max(0, Math.min(999, b.bad | 0));
      if (ok > p.ok) { p.fx = "ok"; p.fxT = performance.now(); } else if (bad > p.bad) { p.fx = "bad"; p.fxT = performance.now(); }
      p.ok = ok; p.bad = bad; p.spd = Math.max(0, Math.min(ok * SCORE.speedMax, b.spd | 0)); p.i = Math.min(N, ok);
      if (b.d && !p.done) { p.done = b.d | 0; p.doneAt = now(); }
      if (typeof b.g === "string" && b.g.length < 400) { b.w = Array.isArray(b.w) ? b.w.slice(0, 12) : []; p.bs = b; }
      p.dirty = true;
    } else if (m.t === "leave") { hostDrop(cid); H.net.forget(cid); }
    else if (m.t === "bye") { p.on = false; hostRefresh(); }
  }
  function stateMsg() {
    const rk = H.ph === "lobby" ? [...H.players.values()] : ranked();
    return { t: "st", ph: H.ph, r: H.round, set: H.set, left: H.endsAt ? Math.max(0, H.endsAt - now()) : 0, n: H.prompts.length,
      pl: rk.map((p, i) => [p.pid, p.name, p.col, pScore(p), H.ph === "lobby" ? 0 : i + 1, p.done ? 1 : 0]) };
  }
  function hostBroadcast(viaNtfy) { if (H && H.net) H.net.broadcast(stateMsg(), viaNtfy !== false); }
  const endMsg = () => ({ t: "end", r: H.round, pl: ranked().map((p) => [p.pid, p.name, p.col, pScore(p), accOf(p.ok, p.bad), p.ok, p.bad]) });
  function hostTick() {
    if (!H) return;
    const t = now();
    for (const p of H.players.values()) if (p.on && t - p.last > 12000) { p.on = false; hostRefresh(); }
    if (H.ph === "play") {
      if (H.endsAt && t >= H.endsAt) { hostEnd(); return; }
      const act = [...H.players.values()].filter((p) => p.on && p.round === H.round);
      if (act.length && act.every((p) => p.done)) { if (!H.allDoneAt) H.allDoneAt = t; if (t - H.allDoneAt > 2500) { hostEnd(); return; } } else H.allDoneAt = 0;
      const tm = $("#hpTime"); if (tm && H.endsAt) { const left = Math.max(0, (H.endsAt - t) / 1000); tm.textContent = mmss(Math.ceil(left)); tm.parentNode.classList.toggle("low", left < 30); }
    }
  }
  function hostStart() {
    if (!H || !H.players.size) return;
    H.round++; H.seed = ((Math.random() * 4294967295) >>> 0) || 7;
    H.items = H.set.type === "teacher" ? A.teacherList().items.map((x) => ({ text: x.text, ans: x.ans, wrong: x.wrong })) : null;
    const opts = sessionOpts(H.set, H.seed, H.items);
    const skey = A.sessionKey(opts);
    if (!H.session || H.session.key !== skey) H.session = A.createSession(opts);
    H.prompts = A.takePrompts(H.session, H.set.n || 10, opts);
    if (!H.prompts.length) { A.toast(T_("אין משימות לרשימה הזאת"), "bad"); return; }
    const lim = limOf(H.set.lim);
    H.ph = "play"; H.t0 = now(); H.endsAt = lim.sec ? H.t0 + lim.sec * 1000 : 0; H.allDoneAt = 0; H.zoom = 0; H.lastEnd = null;
    for (const p of H.players.values()) { resetStats(p); H.net.send(p.cid, goMsg(p)); }
    hostBroadcast(); SFX.ok();
    playScreen();
  }
  function hostEnd() {
    if (!H || H.ph !== "play") return;
    H.ph = "end"; H.endsAt = 0;
    const m = endMsg(); H.lastEnd = m;
    H.net.broadcast(m); setTimeout(() => { if (H && H.ph === "end") H.net.broadcast(m); }, 1500);
    closePop(); closeZoom(); podiumScreen();
  }
  function hostAgain() { if (!H) return; H.ph = "lobby"; H.prompts = []; hostBroadcast(); lobbyScreen(); }
  /* host removes a player (lobby or mid-round); the identity is banned for this room */
  function hostKick(cid) {
    if (!H) return;
    if (!H.players.has(cid)) return;
    H.banned.add(cid);
    try { H.net.send(cid, { t: "kick" }); } catch (e) {}
    const net = H.net; setTimeout(() => { try { net.forget(cid); } catch (e) {} }, 1500);
    hostDrop(cid);
  }
  function hostDrop(cid) {
    if (!H || !H.players.has(cid)) return;
    const p = H.players.get(cid);
    if (H.ph === "end") { p.on = false; hostRefresh(); return; }   // results are final
    H.players.delete(cid);
    if (H.zoom === p.pid) closeZoom();
    hostBroadcast(); hostRefresh(true);
  }
  /* the player list changed: repaint whatever host screen is showing */
  function hostRefresh(structural) {
    if (!H) return;
    const v = A.view().name;
    if (v === "lobby") renderLobbyPlayers();
    else if (v === "hplay") { if (structural || $$(".tile").length !== H.players.size) buildTiles(); paintBoardList(true); }
    popRefresh();
  }

  /* ---------- lobby: join card (address, code, QR) + who is in the class ---------- */
  function lobbyScreen() {
    A.lock(false);
    A.show("lobby", () => {
      const code = H.code, shown = shortAddr();
      const digits = code.split("").map((c, i) => (i === 3 ? "<i></i>" : "") + `<span>${c}</span>`).join("");
      A.stage.innerHTML = `<section class="scr on rlobby" id="s-lobby">${A.bokeh()}<style>.rlobby .leavebtn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin:12px 0 0;min-height:52px;font-weight:800}.d .rlobby .leavebtn{position:absolute;left:56px;bottom:84px;width:auto;min-width:280px;margin:0;z-index:7;min-height:64px}</style>
        <div class="topbar"><div class="grp"><button type="button" class="gbtn exitbtn" id="bExit" aria-label="יציאה מהחדר" title="יציאה מהחדר">${ic("log-out", M() ? 22 : 28, 2.8)}<span>יציאה מהחדר</span></button>
          <span class="rtitle">${ic("projector", M() ? 20 : 28)}<span>הקרנה על הלוח</span></span>${netBadge()}</div>
          <div class="grp">${musicBtn()}<button class="gbtn hudedit" id="bEditSet" aria-label="שינוי הגדרות" title="שינוי הגדרות">${ic("sliders", M() ? 18 : 24)}<span class="hs">${setSummary(H.set)}</span></button></div></div>
        <div class="joincard glass">
          <div class="jt">הצטרפו למשחק!</div>
          <div class="step"><b>1</b><span>היכנסו לכתובת</span></div>
          <div class="url en" translate="no" style="font-size:${Math.round(Math.min(M() ? 18 : 36, (M() ? 560 : 900) / Math.max(10, shown.length)))}px">${ic("link", M() ? 20 : 30, 3)}<span>${esc(shown)}</span></div>
          <div class="step"><b>2</b><span>הקלידו את קוד החדר</span></div>
          <div class="code en" translate="no" id="roomCode">${digits}</div>
          <div class="qrrow"><div class="qrbox" id="qr" role="button" tabindex="0" aria-label="הגדלת קוד ה-QR" title="הגדלת קוד ה-QR">${makeQR()}<span class="qr-zoom">${ic("zoom-in", M() ? 16 : 24, 2.8, "#fff")}</span></div>
            <div class="qrt">${ic("zap", 24, 2.6, "#ffbc00")}<span>או סרקו את הקוד עם המצלמה</span><small>לחצו על הקוד להגדלה</small></div></div>
        </div>
        <div class="plcard glass"><div class="plh"><div class="jt sm">מי כבר בכיתה?</div><div class="cnt" id="plCnt"></div></div><div class="ptg" id="ptg"></div></div>
        <button class="btn green startbtn" id="bStart">${A.ico("play", M() ? 28 : 40, 3)}<span>התחלת המשחק</span></button>
        <button type="button" class="btn wbtn leavebtn" id="bLeaveRoom">${ic("log-out", M() ? 22 : 28, 2.8)}<span>יציאה מהחדר</span></button>
        ${scoringLine()}
        ${A.credit()}</section>`;
      $("#bStart").onclick = () => { SFX.tap(); hostStart(); };
      $("#bLeaveRoom").onclick = () => { SFX.tap(); openExit(); };
      $("#bEditSet").onclick = () => { SFX.tap(); settingsScreen(true); };
      renderLobbyPlayers();
    });
    musicSync();
  }
  function renderLobbyPlayers() {
    const g = $("#ptg"); if (!g || !H) return;
    const ps = [...H.players.values()].sort((a, b) => a.pid - b.pid);
    let html = ps.map((p) => `<div class="pchip${p.on ? "" : " offl"}" data-pid="${p.pid}" role="button" tabindex="0">${avatar(p.col, M() ? 30 : 44)}<span class="pn" translate="no">${esc(p.name)}</span><button class="pt-x" data-kickpid="${p.pid}" aria-label="הוצאה מהמשחק" title="הוצאה מהמשחק">${A.ico("x", 16, 3.2)}</button></div>`).join("");
    for (let i = ps.length; i < (M() ? 4 : 8); i++) html += `<div class="pchip empty">${ic("user", M() ? 26 : 36, 2.4)}<span class="pn">ממתין…</span></div>`;
    if (g._h !== html) { g.innerHTML = html; g._h = html; }
    $("#plCnt").innerHTML = `<b class="en">${ps.length}</b> <span>שחקנים</span>`;
    const b = $("#bStart"); if (b) b.disabled = !ps.length;
  }

  /* ---------- projector during the round: live leaderboard + a mini board per player ---------- */
  let JOINDOCK_ON = LS.get("wb-joindock", true) !== false;
  function playScreen() {
    A.lock(false);
    A.show("hplay", () => {
      const lim = limOf(H.set.lim);
      A.stage.innerHTML = `<section class="scr on hplay" id="s-hplay">${A.bokeh()}
        <div class="hp-top"><div class="grp"><button type="button" class="gbtn exitbtn" id="bExit" aria-label="יציאה מהחדר" title="יציאה מהחדר">${ic("log-out", M() ? 22 : 28, 2.8)}<span>יציאה מהחדר</span></button>
            <span class="hp-logo en" translate="no">Word Blast</span><span class="hp-sum">${setSummary(H.set)}</span></div>
          <div class="grp"><div class="hp-pill time">${ic(lim.sec ? "clock" : "crosshair", M() ? 18 : 30, 2.8)}${lim.sec ? `<b class="en" id="hpTime">${mmss(lim.sec)}</b>` : `<span>עד שנגמרות היריות</span>`}</div>
            <div class="hp-pill">${A.ico("check", M() ? 18 : 28, 3)}<span>סיימו</span> <b class="en" id="hpDone">0/0</b></div>
            ${musicBtn()}<button class="btn red hp-end" id="bEndRound">${ic("flag", M() ? 18 : 28, 2.8)}<span>סיום הסבב</span></button></div></div>
        <div class="hp-board glass" id="hpBoard"><div class="kick">${A.ico("trophy", M() ? 18 : 28)}<span>טבלת הניקוד</span></div><div class="hp-list" id="hpList"></div></div>
        <div class="hp-tiles" id="hpTiles"></div>
        <div class="hp-foot">${scoringLine()}</div>
        ${joinDockHTML()}
      </section>`;
      $("#bEndRound").onclick = () => { if (confirm(T_("לסיים את הסבב עכשיו?"))) hostEnd(); };
      buildTiles(); paintBoardList(true); hostTick();
    });
    musicSync(); startTileLoop();
  }
  function joinDockHTML() {
    if (!H) return "";
    if (!JOINDOCK_ON) return `<button class="gbtn iconbtn jdock-show" id="bJoinDock" aria-pressed="false" aria-label="הצגת קוד ההצטרפות" title="הצגת קוד ההצטרפות">${ic("hash", 26, 2.6)}</button>`;
    return `<div class="jdock glass" id="jdock"><button class="jdock-hide" id="bJoinDock" aria-pressed="true" aria-label="הסתרת קוד ההצטרפות" title="הסתרת קוד ההצטרפות">${ic("eye-off", 18, 2.6)}</button>
      <div class="jdock-qr qrbox" id="qr" role="button" tabindex="0" aria-label="הגדלת קוד ה-QR" title="הגדלת קוד ה-QR">${makeQR(3)}<span class="qr-zoom">${ic("zoom-in", 14, 2.8, "#fff")}</span></div>
      <div class="jdock-meta"><div class="jdock-k"><span>הצטרפות</span> <b class="en" translate="no" dir="ltr">${codeFmt(H.code)}</b></div><div class="jdock-url en" translate="no" dir="ltr">${esc(joinShown())}</div></div></div>`;
  }
  function joinDockToggle() {
    JOINDOCK_ON = !JOINDOCK_ON; LS.set("wb-joindock", JOINDOCK_ON);
    const old = $("#jdock") || $("#bJoinDock"), w = document.createElement("div"); w.innerHTML = joinDockHTML();
    if (old) old.replaceWith(w.firstElementChild);
  }
  /* the tile grid that fits N players into the tiles area (30+ players still fit a 1920x1080 projector) */
  function tileGrid(n, W, Hh) {
    let best = { c: 1, w: W, h: Hh, s: 0 };
    for (let c = 1; c <= Math.max(1, n); c++) {
      const r = Math.ceil(n / c), w = (W - (c - 1) * 12) / c, h = (Hh - (r - 1) * 12) / r;
      const s = Math.min(w, (h - 34) * 0.8);   // a board is about 0.8 as wide as it is tall
      if (s > best.s) best = { c, w, h, s };
    }
    return best;
  }
  function buildTiles() {
    const box = $("#hpTiles"); if (!box || !H) return;
    const ps = [...H.players.values()].sort((a, b) => a.pid - b.pid), n = Math.max(1, ps.length), S = A.scale() || 1;
    const W = box.clientWidth || 1300, Hh = box.clientHeight || 840, g = tileGrid(n, W, Hh);
    const tw = Math.floor(Math.min(g.w, g.s + 20)), th = Math.floor(Math.min(g.h, (g.s / 0.8) + 34));
    box.style.gridTemplateColumns = `repeat(${g.c}, ${tw}px)`;
    box.style.gridAutoRows = `${th}px`;
    box.classList.toggle("tiny", th < 160); box.classList.toggle("narrow", tw < 210);
    box.innerHTML = ps.length ? ps.map((p) => `<div class="tile" data-tile="${p.pid}" role="button" tabindex="0" aria-label="${esc(p.name)}">
        <div class="t-h"><span class="t-rk" id="trk${p.pid}"></span>${avatar(p.col, th < 160 ? 16 : 22)}<span class="t-n" translate="no">${esc(p.name)}</span><b class="t-s en" id="tsc${p.pid}">0</b></div>
        <div class="t-c"><canvas id="tcv${p.pid}"></canvas><span class="t-done" id="tdn${p.pid}" hidden>${A.ico("check", 18, 3.4)}<span>סיים</span></span><span class="t-zoom">${ic("zoom-in", 16, 2.8, "#fff")}</span></div></div>`).join("")
      : `<div class="t-empty">${ic("users", 40)}<span>ממתינים לשחקנים…</span></div>`;
    for (const p of ps) { const cv = $("#tcv" + p.pid); const r = cv.parentNode.getBoundingClientRect(); sizeCanvas(cv, r.width / S, r.height / S); p.dirty = true; }
  }
  function sizeCanvas(cv, w, h) {
    const dpr = Math.min(2, (window.devicePixelRatio || 1) * (A.scale() || 1)) || 1;
    cv.width = Math.max(10, Math.round(w * dpr)); cv.height = Math.max(10, Math.round(h * dpr));
    cv.style.width = w + "px"; cv.style.height = h + "px"; cv._w = w; cv._h = h; cv._dpr = dpr;
  }
  function paintBoardList(force) {
    const el = $("#hpList"); if (!el || !H) return;
    const rk = ranked(), N = H.prompts.length || 1, compact = rk.length > 10, tiny = rk.length > 18;
    el.classList.toggle("compact", compact); el.classList.toggle("tiny", tiny); el.classList.toggle("micro", rk.length > 24);
    const html = rk.map((p, i) => `<div class="lb${i < 3 ? " top" + (i + 1) : ""}${p.on ? "" : " offl"}${p.done ? " done" : ""}" data-pid="${p.pid}" role="button" tabindex="0">
      <b class="lb-r en">${i + 1}</b>${avatar(p.col, rk.length > 24 ? 16 : tiny ? 20 : compact ? 26 : 34)}<span class="lb-n" translate="no">${esc(p.name)}</span>
      <span class="lb-p"><i style="width:${Math.round((100 * p.ok) / N)}%"></i></span><span class="lb-a en">${accOf(p.ok, p.bad)}%</span><b class="lb-s en">${fmtN(pScore(p))}</b></div>`).join("");
    if (force || el._h !== html) { el.innerHTML = html || `<div class="lb-empty"><span>עדיין אין שחקנים</span></div>`; el._h = html; }
    rk.forEach((p, i) => { const r = $("#trk" + p.pid); if (r) { r.textContent = i + 1; r.className = "t-rk" + (i < 3 ? " top" + (i + 1) : ""); } const s = $("#tsc" + p.pid); if (s) s.textContent = fmtN(pScore(p)); const d = $("#tdn" + p.pid); if (d) d.hidden = !p.done; const t = s && s.closest(".tile"); if (t) t.classList.toggle("offl", !p.on); });
    const act = [...H.players.values()].filter((p) => p.round === H.round);
    const dn = $("#hpDone"); if (dn) dn.textContent = `${act.filter((p) => p.done).length}/${act.length}`;
  }
  /* one animation loop on the projector: tiles at ~8 fps (only those that changed), the enlarged board at full rate */
  let tileRaf = 0, tileLast = 0, listLast = 0;
  function startTileLoop() {
    cancelAnimationFrame(tileRaf);
    const tick = (ts) => {
      if (!H || A.view().name !== "hplay") { tileRaf = 0; return; }
      tileRaf = requestAnimationFrame(tick);
      const pn = performance.now();
      if (ts - tileLast > 120) {
        tileLast = ts;
        for (const p of H.players.values()) {
          const flashing = !!(p.fx && pn - p.fxT < 900);
          if (!p.dirty && !flashing && !p._fl) continue;
          p._fl = flashing; p.dirty = false;
          const cv = $("#tcv" + p.pid); if (!cv || !cv._w) continue;
          const ctx = cv.getContext("2d"); ctx.setTransform(cv._dpr, 0, 0, cv._dpr, 0, 0);
          if (p.bs) drawMini(ctx, cv._w, cv._h, p.bs, A.IMG, { words: cv._w > 230, flash: flashing ? { kind: p.fx, age: (pn - p.fxT) / 1000 } : null });
          else { ctx.clearRect(0, 0, cv._w, cv._h); ctx.fillStyle = "rgba(201,195,242,.75)"; ctx.font = "700 16px Heebo, sans-serif"; ctx.textAlign = "center"; ctx.fillText(T_("מתחבר…"), cv._w / 2, cv._h / 2); }
        }
      }
      if (ts - listLast > 500) { listLast = ts; paintBoardList(); }
      if (H.zoom) paintZoom(pn);
    };
    tileRaf = requestAnimationFrame(tick);
  }
  /* ---------- enlarged board: tap a tile (or "watch" in the player card) ---------- */
  const byPid = (pid) => { if (!H) return null; for (const p of H.players.values()) if (p.pid === pid) return p; return null; };
  function openZoom(pid) {
    const p = byPid(pid); if (!p) return;
    closePop(); closeZoom(true); H.zoom = pid; zSig = "";
    const el = document.createElement("div"); el.id = "zoom"; el.className = "zoom"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.innerHTML = `<div class="zcard glass"><div class="z-h" id="zHead"></div>
      <div class="z-body"><button class="gbtn iconbtn z-nav" data-zn="-1" aria-label="השחקן הקודם" title="השחקן הקודם">${ic("chev-r", 34, 3)}</button>
        <div class="z-cv"><canvas id="zcv"></canvas></div>
        <button class="gbtn iconbtn z-nav" data-zn="1" aria-label="השחקן הבא" title="השחקן הבא">${ic("chev-l", 34, 3)}</button></div>
      <div class="z-prompt" id="zPrompt"></div></div>`;
    stage.appendChild(el);
    paintZoomHead(); fitZoomCv();
    paintZoom(performance.now());
  }
  function zoomNav(d) { const ps = [...H.players.values()].sort((a, b) => a.pid - b.pid); const i = ps.findIndex((p) => p.pid === H.zoom); const q = ps[(i + d + ps.length) % ps.length]; if (q) openZoom(q.pid); }
  function closeZoom(keep) { const el = $("#zoom"); if (el) el.remove(); if (H && !keep) H.zoom = 0; }
  let zSig = "";
  function paintZoomHead() {
    const p = byPid(H.zoom), h = $("#zHead"); if (!p || !h) return;
    const rk = ranked().indexOf(p) + 1, N = H.prompts.length, b = p.bs || {};
    const sig = [p.name, rk, pScore(p), p.ok, p.bad, b.s, p.done, p.on, p.i].join("|"); if (sig === zSig) return; zSig = sig;
    h.innerHTML = `${avatar(p.col, 56)}<span class="z-n" translate="no">${esc(p.name)}</span>${p.on ? "" : `<span class="z-off"><span>לא מחובר</span></span>`}
      <span class="z-st"><span>מקום</span> <b class="en">${rk}</b></span><span class="z-st">${A.ico("star", 26)}<b class="en">${fmtN(pScore(p))}</b></span>
      <span class="z-st">${A.ico("target", 26)}<b class="en">${p.ok}/${N}</b></span><span class="z-st">${A.ico("percent", 26)}<b class="en">${accOf(p.ok, p.bad)}%</b></span>
      ${b.s != null ? `<span class="z-st">${A.ico("crosshair", 26)}<span>יריות</span> <b class="en">${b.s}</b></span>` : ""}${p.done ? `<span class="z-done">${A.ico("check", 22, 3.4)}<span>סיים</span></span>` : ""}
      <span class="z-sp"></span><button class="btn red sm z-kick" data-kickpid="${p.pid}" data-pid="${p.pid}">${ic("user-x", 24, 2.8)}<span>הוצאה מהמשחק</span></button>
      <button class="gbtn iconbtn z-x" id="zX" aria-label="סגירה" title="סגירה">${A.ico("x", 32, 3.2)}</button>`;
    const pr = H.prompts[Math.min(p.i, H.prompts.length - 1)], ze = $("#zPrompt");
    if (!ze) return;
    if (p.done) ze.innerHTML = `<span class="zp-done">${p.i >= N ? "סיים את כל המשימות" : p.done === 2 ? "נגמרו לו היריות" : "הסבב הסתיים בשבילו"}</span>`;
    else if (pr) {
      const t = A.typeOf(pr.type === "gap" ? "gap" : pr.type === "trans" ? "trans" : "question");
      ze.innerHTML = `<span class="zp-tag">${A.ico(t.ico, 24)}<span>${pr.lead}</span></span><span class="${pr.native ? "nat" : "en"} zp-t" dir="auto">${esc(pr.text).replace("___", '<span class="gap">&nbsp;</span>')}</span><span class="zp-a"><span>התשובה</span>: <b class="en">${esc(pr.ans)}</b></span>`;
    } else ze.innerHTML = "";
  }
  function fitZoomCv() {
    const cv = $("#zcv"), box = cv && cv.parentNode; if (!cv) return;
    const S = A.scale() || 1, r = box.getBoundingClientRect(), w = Math.round(r.width / S), h = Math.round(r.height / S);
    if (w > 0 && h > 0 && (Math.abs((cv._w || 0) - w) > 2 || Math.abs((cv._h || 0) - h) > 2)) sizeCanvas(cv, w, h);
  }
  function paintZoom(pn) {
    const p = byPid(H.zoom), cv = $("#zcv"); if (!p || !cv) return;
    paintZoomHead(); fitZoomCv();
    const ctx = cv.getContext("2d"); ctx.setTransform(cv._dpr, 0, 0, cv._dpr, 0, 0);
    if (p.bs) drawMini(ctx, cv._w, cv._h, p.bs, A.IMG, { words: true, flash: p.fx && pn - p.fxT < 900 ? { kind: p.fx, age: (pn - p.fxT) / 1000 } : null });
    else ctx.clearRect(0, 0, cv._w, cv._h);
  }

  /* ---------- podium (end of the round) ---------- */
  function podiumScreen() {
    A.lock(false);
    A.show("podium", () => {
      const rk = ranked(), top = rk.slice(0, 3), order = [1, 0, 2].filter((i) => top[i]);
      const col = (p, i) => `<div class="pod p${i + 1}"><div class="pod-av">${avatar(p.col, M() ? 54 : 110)}</div><div class="pod-n" translate="no">${esc(p.name)}</div><div class="pod-s en">${fmtN(pScore(p))}</div><div class="pod-a"><span>דיוק</span> <b class="en">${accOf(p.ok, p.bad)}%</b></div><div class="pod-b"><b class="en">${i + 1}</b></div></div>`;
      const rest = rk.slice(3).map((p, j) => `<div class="lb" data-pid="${p.pid}"><b class="lb-r en">${j + 4}</b>${avatar(p.col, 28)}<span class="lb-n" translate="no">${esc(p.name)}</span><span class="lb-p"><i style="width:${Math.round((100 * p.ok) / Math.max(1, H.prompts.length))}%"></i></span><span class="lb-a en">${accOf(p.ok, p.bad)}%</span><b class="lb-s en">${fmtN(pScore(p))}</b></div>`).join("");
      A.stage.innerHTML = `<section class="scr on rpodium" id="s-podium">${A.bokeh()}${A.confetti()}
        <div class="topbar"><div class="grp"><button type="button" class="gbtn exitbtn" id="bExit" aria-label="יציאה מהחדר" title="יציאה מהחדר">${ic("log-out", M() ? 22 : 28, 2.8)}<span>יציאה מהחדר</span></button><span class="rtitle">${A.ico("trophy", M() ? 22 : 30)}<span>תוצאות הסבב</span></span></div><div class="grp">${musicBtn()}<button class="gbtn hudedit" id="bEditSet">${ic("sliders", M() ? 18 : 24)}<span>שינוי הגדרות</span></button></div></div>
        <div class="podium${rest ? "" : " solo"}">${order.map((i) => col(top[i], i)).join("")}</div>
        ${rest ? `<div class="pod-rest glass"><div class="hp-list compact">${rest}</div></div>` : ""}
        <div class="pod-btns"><button class="btn orange" id="bAgain">${A.ico("rotate", M() ? 24 : 34, 3)}<span>סבב נוסף</span></button><button class="btn gbtn sm2" id="bCloseRoom">${ic("log-out", M() ? 22 : 30)}<span>סגירת החדר</span></button></div>
        ${scoringLine()}${A.credit()}</section>`;
      $("#bAgain").onclick = () => { SFX.tap(); hostAgain(); };
      $("#bCloseRoom").onclick = () => openExit();
      $("#bEditSet").onclick = () => { SFX.tap(); settingsScreen(true); };
    });
    musicSync();
  }

  /* ---------- player card (host): details, watch, kick ---------- */
  let POP = null;
  function popHTML(p, confirmStep) {
    const rk = H.ph === "lobby" ? 0 : ranked().indexOf(p) + 1, N = H.prompts.length;
    return `<div class="pp-h">${avatar(p.col, 40)}<span class="pp-n" translate="no">${esc(p.name)}</span><button class="pp-x" data-pp="close" aria-label="סגירה" title="סגירה">${A.ico("x", 22, 3.2)}</button></div>
      <div class="pp-d"><span class="${p.on ? "on" : "off"}"><i></i><span>${p.on ? "מחובר" : "לא מחובר"}</span></span>${rk ? `<span><span>מקום</span> <b class="en">${rk}</b></span><span><span>ניקוד</span> <b class="en">${fmtN(pScore(p))}</b></span><span><span>נכונות</span> <b class="en">${p.ok}/${N}</b></span><span><span>שגויות</span> <b class="en">${p.bad}</b></span><span><span>דיוק</span> <b class="en">${accOf(p.ok, p.bad)}%</b></span>` : ""}<span><span>בחדר</span> <b class="en">${Math.max(1, Math.round((now() - p.joined) / 60000))}</b> <span>דק׳</span></span></div>` +
      (confirmStep ? `<div class="pp-q">להוציא מהמשחק?</div><div class="pp-b"><button class="btn red sm" data-pp="yes">${ic("user-x", 22, 2.8)}<span>כן, להוציא</span></button><button class="btn wbtn sm" data-pp="no"><span>ביטול</span></button></div>`
        : `<div class="pp-b">${H.ph === "play" ? `<button class="btn blue sm" data-pp="watch">${ic("eye", 22, 2.8)}<span>צפייה בלוח</span></button>` : ""}<button class="btn red sm" data-pp="kick">${ic("user-x", 22, 2.8)}<span>הוצאה מהמשחק</span></button></div>`);
  }
  function openPop(pid, anchor, confirmStep) {
    const p = byPid(pid); if (!p || !anchor) return;
    closePop();
    const el = document.createElement("div"); el.className = "ppop"; el.setAttribute("role", "dialog"); el.innerHTML = popHTML(p, confirmStep);
    stage.appendChild(el);
    POP = { pid, el, anchor, confirm: !!confirmStep, t: setTimeout(() => { if (POP && !POP.confirm) closePop(); }, 25000) };
    const sr = stage.getBoundingClientRect(), ar = anchor.getBoundingClientRect(), S = A.scale() || 1, w = el.offsetWidth, h = el.offsetHeight;
    const SW = M() ? 390 : 1920, SH = M() ? A.mh() : 1080;
    const x = (ar.left + ar.width / 2 - sr.left) / S - w / 2; let y = (ar.bottom - sr.top) / S + 10;
    if (y + h > SH - 8) y = (ar.top - sr.top) / S - h - 10;
    el.style.left = Math.round(Math.max(8, Math.min(SW - w - 8, x))) + "px"; el.style.top = Math.round(Math.max(8, Math.min(SH - h - 8, y))) + "px";
  }
  function closePop() { if (!POP) return; clearTimeout(POP.t); try { POP.el.remove(); } catch (e) {} POP = null; }
  function popRefresh() { if (POP && !byPid(POP.pid)) closePop(); }
  function popAction(a) {
    if (!POP) return;
    const pid = POP.pid, anchor = POP.anchor;
    if (a === "close" || a === "no") { closePop(); return; }
    if (a === "watch") { closePop(); openZoom(pid); return; }
    if (a === "kick") { openPop(pid, anchor, true); return; }
    if (a === "yes") { const p = byPid(pid); closePop(); if (p) { hostKick(p.cid); A.toast(T_("השחקן הוצא מהמשחק"), "ok"); } }
  }

  /* ---------- QR lightbox (same window; closes on click / Esc / X) ---------- */
  function openQR() {
    if (!H) return; closeQR();
    const el = document.createElement("div"); el.id = "qrlb"; el.className = "qrlb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "קוד QR להצטרפות");
    el.innerHTML = `<div class="qrlb-card"><button class="qrlb-x" aria-label="סגירה" title="סגירה">${A.ico("x", M() ? 26 : 38, 3.6)}</button><div class="qrlb-qr">${makeQR(8)}</div>
      <div class="qrlb-l">קוד החדר</div><div class="qrlb-code en" translate="no" dir="ltr">${codeFmt(H.code)}</div><div class="qrlb-url en" translate="no" dir="ltr">${esc(shortAddr())}</div><div class="qrlb-hint">לחצו בכל מקום כדי לסגור</div></div>`;
    el.onclick = closeQR; stage.appendChild(el);
  }
  function closeQR() { const el = $("#qrlb"); if (el) el.remove(); }

  /* ---------- exit: the host closes the room for everyone; a player leaves (both ask first) ---------- */
  function openExit() {
    if (H && (!H.players || !H.players.size)) { exitRoom(); return; }
    if ($("#xcf")) return; closePop(); closeQR();
    const host = !!H, el = document.createElement("div"); el.id = "xcf"; el.className = "overlay xcf"; el.setAttribute("role", "alertdialog"); el.setAttribute("aria-modal", "true");
    el.innerHTML = `<div class="ovcard glass"><h2>${ic("log-out", M() ? 30 : 44, 2.8)}<span>${host ? "לסגור את החדר לכולם?" : "לצאת מהמשחק?"}</span></h2>${host ? `<p class="xcf-s">כל השחקנים יחזרו לתפריט.</p>` : ""}
      <div class="xcf-b"><button class="btn red sm" data-xc="yes"><span>${host ? "כן, לסגור את החדר" : "כן, לצאת"}</span></button><button class="btn wbtn sm" data-xc="no"><span>${host ? "המשך" : "ביטול"}</span></button></div></div>`;
    stage.appendChild(el);
  }
  function closeExit() { const el = $("#xcf"); if (el) el.remove(); }
  function exitRoom() {
    closeExit();
    if (H) { leaveAll(); A.menuScreen(); return; }
    try { if (PS.net) PS.net.send({ t: "leave" }); } catch (e) {}
    LS.set("wb-join", null); A.endGame(true); leaveAll(); A.menuScreen();
  }

  /* ================= PLAYER ================= */
  const PS = { code: "", net: null, pid: 0, name: "", col: 0, st: null, round: 0, lastMsg: 0, helloT: null, pingT: null, watch: null, playing: false, done: "", sendAcc: 0, lastSig: "", doneStats: null };
  const JOIN = { code: "", name: "", col: 0 };   // typed values live here, so a re-render or a resize can never wipe them (Android keyboard)
  function leaveAll() {
    if (PS.net) { try { PS.net.send({ t: "bye" }); } catch (e) {} const n = PS.net; setTimeout(() => { try { n.close(); } catch (e) {} }, 300); }
    clearInterval(PS.helloT); clearInterval(PS.pingT); clearInterval(PS.watch); clearTimeout(PS._rc); PS._rc = null;
    Object.assign(PS, { code: "", net: null, pid: 0, st: null, round: 0, playing: false, done: "" });
    if (H) { const n = H.net; try { n && n.broadcast({ t: "closed" }); setTimeout(() => { try { n.broadcast({ t: "closed" }); } catch (e) {} }, 250); } catch (e) {} clearInterval(H.timer); clearInterval(H.beat); setTimeout(() => { try { n && n.close(); } catch (e) {} }, 500); H = null; }
    closePop(); closeQR(); closeExit(); closeZoom(); clearBanner();
    musicSync();
  }
  const inRoom = () => !!(H || PS.code);

  /* ---------- join with the room code. The phone/desk mode is locked here, so the keyboard opening or closing never re-renders ---------- */
  function joinScreen(code, err) {
    leaveAll();
    if (code) JOIN.code = code;
    A.lock(true);
    A.show("rjoin", () => {
      A.stage.innerHTML = `<section class="scr on rjoin" id="s-rjoin">${A.bokeh()}
        <div class="topbar"><div class="grp"><button class="gbtn backbtn" id="bBack">${ic(A.BACK, M() ? 22 : 30, 3)}<span>לתפריט</span></button></div><div class="grp"><span id="langSlot"></span></div></div>
        <div class="logo sm"><div class="lg1 en" translate="no">Word</div><div class="lg2 en" translate="no">Blast</div></div>
        <div class="joinbox glass"><div class="jt">הצטרפות לכיתה</div>
          <label class="kick" for="codeIn">${ic("hash", M() ? 20 : 26, 2.8)}<span>קוד החדר</span></label>
          <input id="codeIn" class="codein en" type="tel" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" dir="ltr" placeholder="000000" value="${esc(JOIN.code)}" aria-label="קוד החדר">
          <div class="joinhelp">את הקוד רואים על הלוח של המורה, או סרקו את ה-QR</div>
          <div class="err" id="joinErr" role="alert">${err ? esc(T_(err)) : ""}</div>
          <button class="btn green" id="bJoin"><span>המשך</span>${ic(A.FWD, M() ? 26 : 34, 3)}</button></div>
        ${A.credit()}</section>`;
      A.mountShared();
      const inp = $("#codeIn");
      inp.oninput = () => { const v = inp.value.replace(/\D/g, "").slice(0, 6); if (v !== inp.value) inp.value = v; JOIN.code = v; };
      const go = (e) => { if (e) e.preventDefault(); const v = String(inp.value || JOIN.code).replace(/\D/g, ""); JOIN.code = v; if (v.length !== 6) { $("#joinErr").textContent = T_("קוד החדר הוא 6 ספרות"); return; } SFX.tap(); nameScreen(v); };
      inp.onkeydown = (e) => { if (e.key === "Enter") go(e); };
      // pointerdown: the tap still counts when the closing keyboard moves the page under the finger
      $("#bJoin").addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") go(e); });
      $("#bJoin").onclick = go;
      $("#bBack").onclick = () => { A.lock(false); A.menuScreen(); };
      if (!err && !JOIN.code) setTimeout(() => { try { inp.focus(); } catch (e) {} }, 60);
    });
  }
  function nameScreen(code) {
    leaveAll(); JOIN.code = code;
    const saved = LS.get("wb-me", {}) || {};
    if (!JOIN.name) JOIN.name = saved.name || "";
    if (saved.col != null && !JOIN._c) { JOIN.col = saved.col | 0; JOIN._c = 1; }
    try { if (!JOIN.name && window.EnglishiaAuth && EnglishiaAuth.user) JOIN.name = cleanName(EnglishiaAuth.user.displayName || EnglishiaAuth.user.username); } catch (e) {}
    A.lock(true);
    A.show("rname", () => {
      const cols = MCOLORS.map((c, i) => `<button class="colb${JOIN.col === i ? " on" : ""}" data-col="${i}" aria-pressed="${JOIN.col === i}" aria-label="${c}">${avatar(i, M() ? 40 : 60)}</button>`).join("");
      A.stage.innerHTML = `<section class="scr on rjoin" id="s-rname">${A.bokeh()}
        <div class="topbar"><div class="grp"><button class="gbtn backbtn" id="bBack">${ic(A.BACK, M() ? 22 : 30, 3)}<span>חזרה</span></button></div><div class="grp"><span class="rcode"><span>חדר</span> <b class="en" translate="no">${codeFmt(code)}</b></span></div></div>
        <div class="joinbox glass"><div class="jt">איך קוראים לך?</div>
          <div class="namerow">${avatar(JOIN.col, M() ? 54 : 76)}<input id="nameIn" class="namein" maxlength="12" autocomplete="off" spellcheck="false" translate="no" value="${esc(JOIN.name)}" aria-label="השם שלי במשחק"></div>
          <div class="kick sm"><span>בחרו צבע</span></div><div class="cols">${cols}</div>
          <div class="err" id="nameErr" role="alert"></div>
          <button class="btn orange" id="bReady">${A.ico("play", M() ? 26 : 34, 3)}<span>מוכנים!</span></button></div>
        ${A.credit()}</section>`;
      const inp = $("#nameIn");
      inp.oninput = () => { const v = inp.value.replace(/[<>]/g, "").slice(0, 12); if (v !== inp.value) inp.value = v; JOIN.name = v; };
      $$("[data-col]").forEach((b) => (b.onclick = () => { JOIN.col = +b.dataset.col; JOIN.name = inp.value; SFX.tap(); A.view().render(); }));
      const go = (e) => {
        if (e) e.preventDefault();
        const nm = cleanName(inp.value || JOIN.name);
        if (!nm) { $("#nameErr").textContent = T_("כתבו שם (עד 12 אותיות)"); return; }
        JOIN.name = nm; LS.set("wb-me", { name: nm, col: JOIN.col }); SFX.tap(); playerJoin(code, nm, JOIN.col);
      };
      inp.onkeydown = (e) => { if (e.key === "Enter") go(e); };
      $("#bReady").addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") go(e); });
      $("#bReady").onclick = go;
      $("#bBack").onclick = () => joinScreen(code);
    });
  }
  function playerJoin(code, name, col) {
    if (PS.code === code && PS.net) return;   // pointerdown + click of the same tap
    leaveAll();
    Object.assign(PS, { code, name, col, pid: 0 });
    LS.set("wb-join", { code, name, col, at: now() });
    try { history.replaceState(history.state, "", location.pathname + "?code=" + code + (URLP.get("cid") ? "&cid=" + encodeURIComponent(URLP.get("cid")) : "") + (URLP.get("relay") ? "&relay=" + encodeURIComponent(URLP.get("relay")) : "")); } catch (e) {}
    waitScreen("מתחברים לחדר…");
    connectPlayer();
  }
  function connectPlayer() {
    try { PS.net && PS.net.close(); } catch (e) {}
    clearInterval(PS.helloT); clearInterval(PS.pingT); clearInterval(PS.watch);
    const code = PS.code;
    PS.net = WBNet.join(code, CID, playerOnMsg, (k) => {
      if (k === "ready") { sendHello(); clearInterval(PS.helloT); PS.helloT = setInterval(() => { if (!PS.pid) sendHello(); }, 2000); }
      else if (k === "noroom") { if (!PS.pid) { LS.set("wb-join", null); joinScreen(code, "לא נמצא חדר עם הקוד הזה"); } }
      else if (k === "noconn") { if (!PS.pid) banner("אין חיבור לשרת המשחק. בדקו את הרשת או נסו אינטרנט סלולרי"); }
      else if (k === "online") clearBanner();
      else if (k === "lost") reconnectSoon();
    });
    PS.lastMsg = now();
    PS.pingT = setInterval(() => { if (PS.net && !PS.playing) PS.net.send({ t: "ping" }); }, 4000);
    PS.watch = setInterval(() => { if (now() - PS.lastMsg > 12000) { banner("מתחברים מחדש…"); PS.lastMsg = now(); reconnectSoon(); } }, 3000);
  }
  function reconnectSoon() { if (PS._rc) return; PS._rc = setTimeout(() => { PS._rc = null; if (PS.code) { PS.pid = 0; connectPlayer(); } }, 1500); }
  const sendHello = () => {   // ntfy is rate limited per school IP: at most one hello every 5 s there
    if (!PS.net) return; const now = Date.now();
    if (PS.net.via === "n" && PS.net.ntfy && now - (PS._hT || 0) < 5000) return;   // 1.1.8: only the public-ntfy debug transport is rate limited, the relay is not
    PS._hT = now; PS.net.send({ t: "hello", name: PS.name, col: PS.col });
  };
  function banner(txt, ms) { let b = $("#rbanner"); if (!b) { b = document.createElement("div"); b.id = "rbanner"; b.className = "rbanner"; stage.appendChild(b); } b.textContent = T_(txt); clearTimeout(b._t); if (ms) b._t = setTimeout(() => b.remove(), ms); }
  function clearBanner() { const b = $("#rbanner"); if (b) b.remove(); }

  function playerOnMsg(m) { try { playerOnMsg0(m); } finally { musicSync(); } }
  function playerOnMsg0(m) {
    if (!m || !m.t || !PS.code) return;
    PS.lastMsg = now();
    if (m.t === "you") { PS.pid = m.pid; clearInterval(PS.helloT); clearBanner(); if (A.view().name === "rwait") { const t = $("#waitT"); if (t) t.textContent = T_("ממתינים למורה"); } return; }
    if (m.t === "who") { PS.pid = 0; sendHello(); return; }
    if (m.t === "kick") { noticeScreen("kicked"); return; }
    if (m.t === "closed") { noticeScreen("closed"); return; }
    if (m.t === "full") { LS.set("wb-join", null); joinScreen(PS.code, "החדר מלא"); return; }
    if (m.t === "go") { onGo(m); return; }
    if (m.t === "end") { onEnd(m); return; }
    if (m.t === "st") {
      PS.st = m; clearBanner();
      if (!PS.pid) { sendHello(); return; }
      if (!m.pl.some((x) => x[0] === PS.pid)) { PS.pid = 0; sendHello(); return; }
      if (m.ph === "lobby") { if (PS.playing || A.view().name === "game") A.endGame(true); PS.playing = false; PS.done = ""; if (A.view().name !== "rwait") waitScreen(); else waitUpdate(); return; }
      if (m.ph === "play") {
        if (m.r !== PS.round) { sendHello(); return; }   // missed the start: the hello brings the tasks
        const me = m.pl.find((x) => x[0] === PS.pid);
        if (me) A.roomRank(me[4], m.pl.length, m.left);
        if (A.view().name === "rdone") doneUpdate();
      }
      if (m.ph === "end" && A.view().name !== "rresult" && m.r === PS.round) sendHello();   // missed the results: the hello brings them
    }
  }
  function onGo(m) {
    if (m.r === PS.round && (PS.playing || PS.done)) return;   // already in this round
    PS.round = m.r; PS.done = "";
    const prompts = (Array.isArray(m.prompts) && m.prompts.length) ? slimPrompts(m.prompts) : roomPrompts(m.set, m.seed, m.items);
    if (!prompts.length) return;
    const res = m.res || null;
    if (res && res.d) { PS.playing = false; PS.done = "x"; PS.doneStats = { ok: res.ok, bad: res.bad, spd: res.spd, n: prompts.length }; doneScreen(res.d === 2 ? "shots" : res.d === 3 ? "time" : "all"); return; }
    PS.playing = true; PS.sendAcc = 9; PS.lastSig = "";
    A.startRoomGame({ code: PS.code, r: m.r, prompts, set: m.set, level: m.set.level, lim: m.set.lim, endsAt: m.left ? now() + m.left : 0, shots: m.shots || 0, res });
    musicSync();
  }
  function onEnd(m) {
    if (PS.playing || A.view().name === "game") A.endGame(true);
    PS.playing = false; PS.done = "end";
    resultScreen(m);
  }
  /* the game (app.js) calls this every frame of a room round: the board streams at ~5 Hz (WebRTC), 2 Hz (relay), every 3 s (ntfy) */
  function gameTick(dt, snap, urgent) {
    if (!PS.net || !PS.playing) return;
    PS.sendAcc += dt;
    const via = PS.net.via, every = via === "p" ? 0.2 : via === "s" ? 0.5 : 3;
    if (!urgent && PS.sendAcc < every) return;
    const b = snap(); if (!b) return;
    const sig = JSON.stringify(b);
    if (sig === PS.lastSig && PS.sendAcc < 2.5) return;   // nothing moved: one keep-alive every 2.5 s is enough
    PS.sendAcc = 0; PS.lastSig = sig;
    PS.net.send({ t: "bs", r: PS.round, b });
  }
  /* the game says this player is finished: all tasks (1), out of shots (2) or the time is up (3) */
  function playerDone(why, stats) {
    PS.playing = false; PS.done = why; PS.doneStats = stats;
    if (PS.net && stats.snap) { PS.net.send({ t: "bs", r: PS.round, b: stats.snap }); const n = PS.net, r = PS.round; setTimeout(() => { try { n.send({ t: "bs", r, b: stats.snap }); } catch (e) {} }, 1200); }
    doneScreen(why);
  }

  /* ---------- player screens ---------- */
  function topPlayer() {
    return `<div class="topbar"><div class="grp"><button type="button" class="gbtn exitbtn" id="bExit" aria-label="יציאה מהמשחק" title="יציאה מהמשחק">${ic("log-out", M() ? 22 : 28, 2.8)}<span>יציאה מהמשחק</span></button><span class="rcode"><span>חדר</span> <b class="en" translate="no">${codeFmt(PS.code)}</b></span></div><div class="grp">${musicBtn()}</div></div>`;
  }
  function waitScreen(msg) {
    A.lock(true);
    A.show("rwait", () => {
      A.stage.innerHTML = `<section class="scr on rwait" id="s-rwait">${A.bokeh()}${topPlayer()}
        <div class="wait-t"><div class="jt" id="waitT">${msg || (PS.pid ? "ממתינים למורה" : "מתחברים לחדר…")}</div><div class="dots3"><i></i><i></i><i></i></div></div>
        <div class="wait-me">${avatar(PS.col, M() ? 110 : 150)}<div class="wm-n" translate="no">${esc(PS.name)}</div></div>
        <div class="wait-card glass"><div class="kick sm">${ic("users", 22)}<span id="waitCnt"></span></div><div class="wait-sum" id="waitSum"></div>
          <div class="wait-note">המשחק יתחיל כשהמורה ילחץ על "התחלת המשחק". כל אחד משחק בטלפון שלו.</div></div>
        ${scoringLine()}${A.credit()}</section>`;
      waitUpdate();
    });
    musicSync();
  }
  function waitUpdate() {
    const m = PS.st, c = $("#waitCnt"); if (!c || !m) return;
    c.innerHTML = `<b class="en">${m.pl.length}</b> <span>שחקנים בחדר</span>`;
    $("#waitSum").innerHTML = setSummary(m.set);
  }
  function doneScreen(why) {
    A.lock(true);
    A.show("rdone", () => {
      const s = PS.doneStats || { ok: 0, bad: 0, spd: 0, n: 0 };
      const title = why === "all" ? "סיימת את כל המשימות!" : why === "shots" ? "נגמרו היריות" : "הזמן נגמר";
      A.stage.innerHTML = `<section class="scr on rdone" id="s-rdone">${A.bokeh()}${topPlayer()}
        <img class="owl-done" src="${A.owl(why === "all" ? "happy" : "idle", M())}" alt="Lexi">
        <div class="endcard glass"><h1>${title}</h1>
          <div class="endscore en">${fmtN(roomScore(s.ok, s.bad, s.spd))}</div>
          <div class="stats"><div class="stat"><div class="kick sm">${A.ico("check", 18)}<span>נכונות</span></div><b class="en">${s.ok}/${s.n}</b></div>
            <div class="stat"><div class="kick sm">${A.ico("percent", 18)}<span>דיוק</span></div><b class="en">${accOf(s.ok, s.bad)}%</b></div>
            <div class="stat"><div class="kick sm">${A.ico("trophy", 18)}<span>מקום</span></div><b class="en" id="dRank">-</b></div></div>
          <div class="wait-t inl"><span>ממתינים לסיום הסבב</span><div class="dots3"><i></i><i></i><i></i></div></div></div>
        ${A.credit()}</section>`;
      doneUpdate();
    });
    musicSync();
  }
  function doneUpdate() { const m = PS.st, el = $("#dRank"); if (!m || !el) return; const me = m.pl.find((x) => x[0] === PS.pid); if (me && me[4]) el.textContent = `${me[4]}/${m.pl.length}`; }
  function resultScreen(m) {
    A.lock(true);
    A.show("rresult", () => {
      const i = m.pl.findIndex((x) => x[0] === PS.pid), me = m.pl[i];
      const top = m.pl.slice(0, 3).map((x, j) => `<div class="rr${x[0] === PS.pid ? " me" : ""}"><b class="en rr-r">${j + 1}</b>${avatar(x[2], 30)}<span class="rr-n" translate="no">${esc(x[1])}</span><b class="en">${fmtN(x[3])}</b></div>`).join("");
      A.stage.innerHTML = `<section class="scr on rresult" id="s-rresult">${A.bokeh()}${i >= 0 && i < 3 ? A.confetti() : ""}${topPlayer()}
        <div class="endcard glass">${me ? `<div class="res-place"><span>המקום שלך</span><b class="en">${i + 1}</b><small><span>מתוך</span> <b class="en">${m.pl.length}</b></small></div>
          <div class="endscore en">${fmtN(me[3])}</div><div class="stats"><div class="stat"><div class="kick sm">${A.ico("check", 18)}<span>נכונות</span></div><b class="en">${me[5]}</b></div><div class="stat"><div class="kick sm">${A.ico("percent", 18)}<span>דיוק</span></div><b class="en">${me[4]}%</b></div></div>` : `<h1>הסבב הסתיים</h1>`}
          <div class="kick sm ctr">${A.ico("trophy", 20)}<span>המקומות הראשונים</span></div><div class="rrlist">${top}</div>
          <div class="wait-t inl"><span>ממתינים לסבב הבא</span><div class="dots3"><i></i><i></i><i></i></div></div></div>
        ${A.credit()}</section>`;
      if (me && i < 3) SFX.win();
    });
    musicSync();
  }
  function noticeScreen(kind) {
    A.endGame(true); leaveAll(); LS.set("wb-join", null);
    const kicked = kind === "kicked";
    A.lock(false);
    A.show(kind, () => {
      A.stage.innerHTML = `<section class="scr on rnotice" id="s-${kind}">${A.bokeh()}
        <div class="topbar"><div class="grp">${A.backBtn()}</div></div>
        <div class="endcard glass" role="alert"><div class="kick-ic">${ic(kicked ? "user-x" : "log-out", M() ? 48 : 72, 2.6, "#fff")}</div>
          <h1>${kicked ? "הוצאת מהמשחק על ידי המורה" : "המורה סגר/ה את החדר"}</h1><p class="kick-s">אפשר לחזור לתפריט.</p>
          <button class="btn orange" id="bKMenu">${A.ico("home", 28, 3)}<span>חזרה לתפריט</span></button></div>${A.credit()}</section>`;
      $("#bKMenu").onclick = () => A.menuScreen();
    });
  }

  /* ---------- clicks shared by the room screens ---------- */
  stage.addEventListener("click", (e) => {
    const tg = e.target; if (!tg.closest || !inRoom()) return;
    if (tg.closest("#qrlb")) return;
    if (tg.closest("#bExit") || tg.closest("#bLeaveRoom")) { openExit(); return; }
    const xc = tg.closest("[data-xc]"); if (xc) { if (xc.dataset.xc === "yes") exitRoom(); else closeExit(); return; }
    if (tg.id === "xcf") { closeExit(); return; }
    if (tg.closest("#bMusic")) { musicToggle(); return; }
    if (!H) return;
    if (tg.closest("#bJoinDock")) { joinDockToggle(); return; }
    if (tg.closest("#qr")) { openQR(); return; }
    const pa = tg.closest("[data-pp]"); if (pa) { popAction(pa.dataset.pp); return; }
    if (tg.closest(".ppop")) return;
    const kx = tg.closest("[data-kickpid]"); if (kx) { e.stopPropagation(); openPop(+kx.dataset.kickpid, kx.closest("[data-pid]") || kx, true); return; }
    if (tg.closest("#zX")) { closeZoom(); return; }
    const zn = tg.closest("[data-zn]"); if (zn) { zoomNav(+zn.dataset.zn); return; }
    if (tg.id === "zoom") { closePop(); closeZoom(); return; }
    if (tg.closest("#zoom")) { closePop(); return; }
    const tl = tg.closest("[data-tile]"); if (tl) { SFX.tap(); openZoom(+tl.dataset.tile); return; }
    const t = tg.closest("[data-pid]"); if (t && byPid(+t.dataset.pid)) { openPop(+t.dataset.pid, t, false); return; }
    closePop();
  });
  stage.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-pid],[data-tile],#qr")) { e.preventDefault(); e.target.click(); } });
  document.addEventListener("keydown", (e) => {
    if (!inRoom()) return;
    if (e.key === "Escape") { if ($("#xcf")) closeExit(); else if ($("#qrlb")) closeQR(); else if (POP) closePop(); else closeZoom(); }
    else if (H && H.zoom && (e.key === "ArrowLeft" || e.key === "ArrowRight")) zoomNav(e.key === "ArrowLeft" ? 1 : -1);
  });
  let rsz = 0;
  window.addEventListener("resize", () => { clearTimeout(rsz); rsz = setTimeout(() => { if (H && A.view().name === "hplay") { buildTiles(); if (H.zoom) openZoom(H.zoom); } }, 250); });

  /* ================= music: original loops generated live with WebAudio (no files), same engine as Word Race 1.0.4 =================
     Every device has its own toggle (projector and each phone). Lobby / waiting: relaxed loop · round: faster loop · results: short jingle.
     Off when the game's sound is muted or this device's music button is off. Solo mode has no music (unchanged). */
  let MUSIC_ON = LS.get("wb-music", true) !== false, MAC = null;
  const MU = { cur: "", key: "", base: 0.4, d: null, step: 0, next: 0, g: null, iv: 0, gest: false, noise: null };
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const musicActive = () => MUSIC_ON && !A.muted();
  function musicBtn() { const on = musicActive(); return `<button class="gbtn iconbtn musicbtn${on ? "" : " off"}" id="bMusic" aria-pressed="${on}" aria-label="מוזיקת רקע" title="מוזיקת רקע">${ic(on ? "music" : "music-off", M() ? 22 : 28, 2.6)}</button>`; }
  function musicBtnRefresh() { $$("#bMusic").forEach((b) => { const on = musicActive(); b.classList.toggle("off", !on); b.setAttribute("aria-pressed", String(on)); b.innerHTML = ic(on ? "music" : "music-off", M() ? 22 : 28, 2.6); }); }
  function musicToggle() { if (A.muted()) { A.setMuted(false); MUSIC_ON = true; } else MUSIC_ON = !MUSIC_ON; LS.set("wb-music", MUSIC_ON); musicBtnRefresh(); musicSync(); if (musicActive()) SFX.tap(); }
  function muCtx() { try { MAC = MAC || new (window.AudioContext || window.webkitAudioContext)(); if (MAC.state === "suspended") MAC.resume().catch(() => {}); return MAC; } catch (e) { return null; } }
  function muNoise() { if (MU.noise) return MU.noise; const b = MAC.createBuffer(1, MAC.sampleRate, MAC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (MU.noise = b); }
  function muTone(f, t, dur, type, vol, dest, atk) { const o = MAC.createOscillator(), g = MAC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (atk || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, dur)); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); }
  function muKick(t, vol, dest) { const o = MAC.createOscillator(), g = MAC.createGain(); o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2); }
  function muHat(t, vol, dest, hp, len) { const s = MAC.createBufferSource(), f = MAC.createBiquadFilter(), g = MAC.createGain(); s.buffer = muNoise(); f.type = "highpass"; f.frequency.value = hp || 7000; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.05)); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + (len || 0.05) + 0.02); }
  /* Word Blast's own material: a dreamy space-arcade feel (different notes from Word Race) */
  const MUS = {
    lobby: { bpm: 96, roots: [45, 41, 48, 43], arp: [[57, 60, 64, 69], [53, 57, 60, 65], [60, 64, 67, 72], [55, 59, 62, 67]], bass: [[0, 0], [6, 7], [8, 0], [14, 12]],
      lead: [[[0, 76, 3], [4, 72, 2], [8, 74, 2], [12, 76, 4]], [[0, 77, 3], [4, 72, 2], [8, 69, 2], [12, 72, 4]], [[0, 79, 3], [4, 76, 2], [8, 72, 2], [12, 74, 4]], [[0, 74, 2], [4, 79, 2], [8, 78, 2], [12, 74, 4]]] },
    play: { bpm: 128, roots: [45, 43, 41, 43], arp: [[69, 72, 76], [67, 71, 74], [65, 69, 72], [67, 71, 74]], bass: [[0, 0], [3, 0], [6, 12], [8, 0], [11, 0], [14, 7]],
      lead: [[[0, 81, 2], [3, 79, 1], [4, 76, 2], [8, 81, 2], [12, 84, 2]], [[0, 79, 2], [3, 78, 1], [4, 74, 2], [8, 79, 2], [12, 83, 2]], [[0, 77, 2], [3, 76, 1], [4, 72, 2], [8, 77, 2], [12, 81, 2]], [[0, 79, 2], [4, 83, 2], [8, 86, 2], [12, 83, 3]]] }
  };
  function muStep(kind, s, t, sd) {
    const P = MUS[kind], bar = Math.floor(s / 16) % 4, k = s % 16, fast = kind === "play", d = MU.g, root = P.roots[bar];
    if (fast) { if (k % 4 === 0) muKick(t, 0.42, d); if (k === 4 || k === 12) muHat(t, 0.12, d, 2500, 0.09); if (k % 2 === 0) muHat(t, 0.05, d, 8000, 0.04); }
    else { if (k === 0 || k === 8) muKick(t, 0.26, d); if (k === 4 || k === 12) muHat(t, 0.05, d, 6500, 0.07); }
    for (const [bs, off] of P.bass) if (bs === k) muTone(mtof(root + off), t, sd * (fast ? 1.8 : 2.8), "triangle", fast ? 0.18 : 0.15, d, 0.008);
    if (k % 2 === 0) { const a = P.arp[bar]; muTone(mtof(a[(k >> 1) % a.length] + (fast ? 0 : 12)), t, sd * 1.5, fast ? "square" : "sine", fast ? 0.02 : 0.05, d, 0.005); }
    for (const [ls, n, len] of P.lead[bar]) if (ls === k) muTone(mtof(n), t, sd * len * 0.92, fast ? "triangle" : "sine", fast ? 0.07 : 0.08, d, 0.012);
  }
  function muSched() { if (!MU.cur || !MAC || MU.cur === "win") return; const sd = 60 / MUS[MU.cur].bpm / 4; if (MU.next < MAC.currentTime) MU.next = MAC.currentTime + 0.05; while (MU.next < MAC.currentTime + 0.3) { muStep(MU.cur, MU.step++, MU.next, sd); MU.next += sd; } }
  function muJingle(t0) { const d = MU.g, q = 0.14; [[72, 0], [76, 1], [79, 2], [84, 3], [79, 4], [84, 5]].forEach(([n, i]) => muTone(mtof(n), t0 + i * q, q * 1.6, "triangle", 0.12, d, 0.01)); [72, 76, 79, 84].forEach((n) => muTone(mtof(n), t0 + 6 * q, 1.6, "sine", 0.09, d, 0.02)); muKick(t0, 0.35, d); muKick(t0 + 6 * q, 0.4, d); }
  function muStop(fade) { clearInterval(MU.iv); MU.iv = 0; MU.cur = ""; MU.key = ""; const g = MU.g; MU.g = null; if (g && MAC) { try { const t = MAC.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + (fade || 0.25)); } catch (e) {} setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (fade || 0.25) * 1000 + 300); } }
  function muStart(kind, key) {
    if (!muCtx()) return; muStop(0.2);
    const g = MAC.createGain(), t = MAC.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(MU.base, t + 0.4);
    if (!MU.d) { MU.d = MAC.createGain(); MU.d.connect(MAC.destination); }
    g.connect(MU.d); MU.g = g; MU.cur = kind; MU.key = key; MU.step = 0; MU.next = t + 0.08;
    if (kind === "win") { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(MU.base, t); muJingle(t + 0.05); return; }
    muSched(); MU.iv = setInterval(muSched, 90);
  }
  function musicSync() {
    let kind = "";
    if (musicActive() && document.visibilityState !== "hidden" && inRoom()) {
      const v = A.view().name;
      if (v === "lobby" || v === "rwait" || v === "rdone" || (v === "rsettings" && H)) kind = "lobby";
      else if (v === "hplay" || (v === "game" && PS.playing)) kind = "play";
      else if (v === "podium" || v === "rresult") kind = "win";
    }
    const key = kind === "win" ? "win" + (H ? H.round : PS.round) : kind;
    if (!kind) { if (MU.cur || MU.key) muStop(0.3); return; }
    if (!MU.gest || key === MU.key) return;
    MU.base = H ? 0.42 : 0.26;   // phones softer than the projector, under the game sounds
    muStart(kind, key);
  }
  ["pointerdown", "keydown", "touchend", "click"].forEach((ev) => document.addEventListener(ev, () => { if (!MU.gest) { MU.gest = true; muCtx(); musicSync(); } else if (MAC && MAC.state === "suspended") MAC.resume().catch(() => {}); }, true));
  document.addEventListener("visibilitychange", () => musicSync());
  window.addEventListener("pagehide", () => { try { if (PS.net) PS.net.send({ t: "bye" }); } catch (e) {} });

  /* ---------- boot: ?code=123456 opens the join flow (or rejoins after a refresh) ---------- */
  function boot() {
    const urlCode = (URLP.get("code") || "").replace(/\D/g, "");
    if (urlCode.length !== 6) return false;
    const resume = LS.get("wb-join", null);
    if (resume && resume.code === urlCode && now() - resume.at < 3 * 3600e3 && resume.name && !URLP.get("cid")) { Object.assign(JOIN, { code: urlCode, name: resume.name, col: resume.col | 0 }); playerJoin(urlCode, resume.name, resume.col | 0); }
    else nameScreen(urlCode);
    return true;
  }
  /* read-only status for the automated tests (nothing here can change a score) */
  window.__WBRoom = {
    get host() { return H ? { code: H.code, ph: H.ph, round: H.round, n: H.players.size, status: H.status, zoom: H.zoom, prompts: H.prompts.length, endsAt: H.endsAt, banned: H.banned.size,
      players: ranked().map((p) => ({ pid: p.pid, name: p.name, score: pScore(p), ok: p.ok, bad: p.bad, acc: accOf(p.ok, p.bad), done: p.done, on: p.on, hasBs: !!p.bs, aim: p.bs ? p.bs.a : null, i: p.i, grid: p.bs ? p.bs.g : "", t: p.bs ? p.bs.t : 0 })) } : null; },
    get player() { return { code: PS.code, pid: PS.pid, round: PS.round, playing: PS.playing, done: PS.done, via: PS.net ? PS.net.via : "", view: A.view().name }; },
    get music() { return { cur: MU.cur, on: musicActive() }; },
    prompts: (set, seed) => roomPrompts(set, seed).map((p) => p.ans)
  };
  return { menuCard, menuWire, boot, gameTick, playerDone, inRoom, leaveAll, openExit, musicSync, isHost: () => !!H };
}
