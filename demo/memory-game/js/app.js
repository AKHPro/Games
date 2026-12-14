/* Memory Game (זיכרון באנגלית) 1.0.2 - Englishia demo. 1.0.3: phone portrait layout (portrait grid, taller cards, compact top bar). Pairs of cards: word + Hebrew meaning, synonyms, opposites, definitions. */
(function () {
"use strict";
var VERSION = "1.0.3";
var COLORS = ["#EF4E5E", "#3B7DEB", "#1FAE74", "#F08A24", "#8B5CF6", "#14B8C9", "#E5487D", "#8A6A3B"];
var MAXP = Infinity; /* no fixed player limit (1.0.1) */
/* Card numbers on the backs (presentation on the board). Future phone modes set this to false. */
var CARD_NUMBERS = { class: true, solo: false };
var TYPES = {
  tr:  { label: "עברית-אנגלית", desc: "מילה והתרגום שלה" },
  pic: { label: "תמונה ואנגלית", desc: "תמונה והמילה שלה" },
  syn: { label: "מילים נרדפות",  desc: "שתי מילים באותה משמעות" },
  ant: { label: "הפכים",         desc: "שתי מילים הפוכות" },
  def: { label: "מילה והגדרה",   desc: "מילה וההגדרה שלה" }
};
var TGOAL = {
  mix: "", tr: "מצאו מילה באנגלית ואת התרגום שלה בעברית.", pic: "מצאו תמונה ואת המילה שלה באנגלית.",
  syn: "מצאו שתי מילים נרדפות.", ant: "מצאו שתי מילים הפוכות.", def: "מצאו מילה ואת ההגדרה שלה."
};
var TAG = { tr: "תרגום", pic: "תמונה", syn: "נרדפות", ant: "הפכים", def: "הגדרה" };
var PICTURE_MODE_ENABLED = true; /* 1.0.1: Amir approved the 36 pictures. Set to false to hide Picture-English. */
var PIC = null; /* picture manifest: [{word, he, file}], loaded from assets/pictures/manifest.json */
function poolOf(type, level) {
  var B = window.MEM_BANK, out = [], seen = {};
  if (type === "pic") { (PIC || []).forEach(function (p) { out.push([p.word, p.file, p.he]); }); return out; }
  /* Difficulty by source level: easy = easy words; medium = medium, topped up with easy; hard = hard, topped up with medium then easy. */
  var order = level === "easy" ? ["easy", "medium", "hard"] : level === "medium" ? ["medium", "easy", "hard"] : ["hard", "medium", "easy"]; /* own level first; a type without words at that level borrows from the nearest level */
  order.forEach(function (l) {
    shuffle((B[l] && B[l][type]) || []).forEach(function (p) { var k = (p[0] + "|" + p[1]).toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(p); } });
  });
  return out;
}
function typeAvailable(type) { return poolOf(type, "easy").length >= 6; }
function renderTypes() {
  $("#oType").innerHTML = ["tr", "pic", "syn", "ant", "def"].filter(function (k) { return k !== "pic" || PICTURE_MODE_ENABLED; }).map(function (k) { var ok = typeAvailable(k); return '<button class="chip" data-v="' + k + '"' + (ok ? "" : " disabled") + '><span class="box">' + IC.check + '</span><span>' + TYPES[k].label + '</span></button>'; }).join("");
}
var LV = {
  easy:   { label: "קל",     pairs: 6,  desc: "6 זוגות",           quota: { tr: 6 } },
  medium: { label: "בינוני", pairs: 8,  desc: "8 זוגות",    quota: { tr: 6, syn: 2 } },
  hard:   { label: "קשה",    pairs: 12, desc: "12 זוגות",      quota: { tr: 5, syn: 3, ant: 2, def: 2 } }
};
var GOAL = {
  easy: "מצאו מילה באנגלית ואת התרגום שלה בעברית.",
  medium: "מצאו מילה ותרגום, או שתי מילים באותה משמעות.",
  hard: "מצאו מילה ותרגום, מילים נרדפות, מילים הפוכות, או מילה והגדרה."
};
var $ = function (s, r) { return (r || document).querySelector(s); };
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function fmt(s) { var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; }

/* ---------- sound ---------- */
var muted = false; try { muted = localStorage.getItem("memgame.muted") === "1"; } catch (e) {}
var ac = null;
function tone(f, t0, d, type, vol) {
  if (muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") { var rp = ac.resume(); if (rp && rp.catch) rp.catch(function () {}); }
    var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + t0;
    o.type = type || "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) {}
}
var snd = {
  flip: function () { tone(520, 0, 0.06, "triangle", 0.08); },
  match: function () { tone(660, 0, 0.14, "sine", 0.18); tone(880, 0.12, 0.2, "sine", 0.18); },
  miss: function () { tone(220, 0, 0.22, "sawtooth", 0.07); tone(170, 0.14, 0.25, "sawtooth", 0.07); },
  win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, i * 0.14, 0.3, "triangle", 0.18); }); }
};

/* ---------- state ---------- */
var S = {
  mode: "class", level: "easy", ptypes: ["tr"], setup: [], setupNext: 1, timer: false,
  players: [], turn: 0, nextId: 1,
  cards: [], first: null, lock: false, moves: 0, matched: 0, pairsTotal: 0,
  t0: 0, elapsed: 0, tick: null, over: false, started: false
};
var app = $("#app");
var IC = {
  back: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>',
  sound: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  mute: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>',
  restart: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>',
  add: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 20c0-3.6 3.1-6 7-6 1.2 0 2.3.2 3.3.7"/><path d="M18 14v7M14.5 17.5h7"/></svg>',
  remove: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 20c0-3.6 3.1-6 7-6 1.2 0 2.3.2 3.3.7"/><path d="M15 17.5h6"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
};
var LOGO = '<img class="logo" src="assets/v2/logo.svg" alt="זיכרון באנגלית">';

function build() {
  app.innerHTML =
    '<section id="setup" class="screen"><div class="setwrap"><div class="panel setpanel">' +
    '<div class="sethead"><a class="btn btn-soft" href="../" id="bBackS">' + IC.back + '<span>חזרה לאינגלישיה</span></a>' + LOGO + '</div>' +
    '<div class="setgrid"><div class="setmain">' +
    '<div class="sec"><h2 class="h2"><span class="n">1</span>איך משחקים?</h2><div class="opts modes" id="oMode">' +
    '<button class="opt" data-v="class"><b>הצגה על הלוח</b><small>קבוצות, תור אחרי תור</small></button>' +
    '<button class="opt" data-v="solo"><b>שחקן יחיד</b><small>לבד, עם ספירת צעדים וזמן</small></button></div></div>' +
    '<div class="sec"><h2 class="h2"><span class="n">2</span>רמה</h2><div class="opts levels" id="oLevel"></div></div>' +
    '<div class="sec"><h2 class="h2"><span class="n">3</span>סוגי זוגות <small class="multi">(אפשר לבחור כמה)</small></h2><div class="opts types" id="oType"></div><p class="tnote" id="tNote"></p></div>' +
    '<div class="sec timersec"><label class="chk"><input type="checkbox" id="cTimer"><span class="sw"></span><span>להציג שעון בזמן המשחק</span></label></div>' +
    '</div>' +
    '<aside class="setside" id="rowPlayers"><h2 class="h2"><span class="n" id="pCount">2</span>קבוצות ושחקנים</h2>' +
    '<div class="plist" id="setupList"></div>' +
    '<div class="addrow"><input id="newName" maxlength="18" placeholder="שם קבוצה או שחקן" aria-label="שם קבוצה או שחקן"><button class="btn btn-soft addb" id="bAddP">' + IC.add + '<span>הוספה</span></button></div>' +
    '<p class="sidehint">אפשר להשאיר את השם ריק, ואז יינתן שם אוטומטי. אין הגבלה על מספר הקבוצות.</p>' +
    '<button class="btn btn-primary btn-xl" id="bStart"><span>התחלת משחק</span>' + IC.back + '</button>' +
    '</aside>' +
    '<div class="startsolo"><button class="btn btn-primary btn-xl" id="bStartSolo"><span>התחלת משחק</span>' + IC.back + '</button></div>' +
    '</div></div></div></section>' +

    '<section id="game" class="screen">' +
    '<div class="top topbar"><div class="tb-logo">' + LOGO + '</div>' +
    '<div class="stats counters"><div class="counter"><span>צעדים</span><b id="sMoves">0</b></div><div class="counter"><span>זוגות</span><b><span id="sPairs">0</span></b></div>' +
    '<div class="counter" id="stTime"><span>זמן</span><b id="sTime">0:00</b></div><div class="counter" id="stBest"><span>שיא</span><b id="sBest">-</b></div></div>' +
    '<div class="controls">' +
    '<button class="btn btn-soft" id="bMenu">' + IC.back + '<span>חזרה</span></button>' +
    '<button class="btn btn-soft btn-round" id="bMute" aria-label="צליל"></button>' +
    '<button class="btn btn-primary" id="bNew">' + IC.restart + '<span>משחק חדש</span></button>' +
    '<div class="lv" id="lvBtns"></div>' +
    '<button class="btn btn-soft" id="bPlayers">קבוצות</button>' +
    '<button class="btn btn-soft" id="bTimer">שעון</button>' +
    '<a class="btn btn-soft engback" href="../" id="bBack"><span translate="no">Englishia</span></a>' +
    '</div></div>' +
    '<p class="goal" id="goal"></p>' +
    '<div class="score scoreboard" id="score"></div>' +
    '<div id="boardWrap"><div id="board"></div></div>' +
    '<div class="foot">© 2026 Amir · Englishia · All rights reserved · Memory Game Demo version ' + VERSION + '<br>© 2026 אמיר · אינגלישיה · כל הזכויות שמורות · גרסת דמו ' + VERSION + '</div>' +
    '</section>' +
    '<div class="ov" id="ov"><div class="dlg" id="dlg"></div></div>';
  $("#oLevel").innerHTML = ["easy", "medium", "hard"].map(function (k) { return '<button class="opt" data-v="' + k + '"><b>' + LV[k].label + '</b><small>' + LV[k].desc + '</small></button>'; }).join("");
  renderTypes();
  $("#lvBtns").innerHTML = ["easy", "medium", "hard"].map(function (k) { return '<button class="pill" data-v="' + k + '">' + LV[k].label + '</button>'; }).join("");
}

/* ---------- setup screen ---------- */
function renderSetup() {
  document.querySelectorAll(".setpanel").forEach(function (e) { e.classList.toggle("solo-mode", S.mode !== "class"); });
  [].forEach.call($("#oMode").children, function (b) { b.classList.toggle("on", b.dataset.v === S.mode); });
  [].forEach.call($("#oLevel").children, function (b) { b.classList.toggle("on", b.dataset.v === S.level); });
  [].forEach.call($("#oType").children, function (b) { b.classList.toggle("on", S.ptypes.indexOf(b.dataset.v) >= 0); b.setAttribute("aria-pressed", S.ptypes.indexOf(b.dataset.v) >= 0 ? "true" : "false"); });
  var pool = S.ptypes.reduce(function (a, t) { return a + poolOf(t, S.level).length; }, 0);
  $("#tNote").textContent = pool < LV[S.level].pairs ? "בסוג הזה יש " + pool + " זוגות, ולכן הלוח יכלול " + pool + " זוגות." : "";
  $("#rowPlayers").classList.toggle("hide", S.mode !== "class");
  $("#cTimer").checked = S.timer;
  renderSetupList();
}
function renderSetupList() {
  $("#pCount").textContent = S.setup.length;
  $("#setupList").innerHTML = S.setup.map(function (p, i) {
    return '<div class="prow" style="--pc:' + p.color + '"><button class="x rm" data-id="' + p.id + '" aria-label="הסרת ' + esc(p.name) + '" title="הסרה"' + (S.setup.length < 2 ? " disabled" : "") + '>' + IC.remove + '</button>' +
      '<input data-id="' + p.id + '" maxlength="18" value="' + esc(p.name) + '" aria-label="שם"><span class="num-dot">' + (i + 1) + '</span></div>';
  }).join("");
}
function pickColor(list) {
  var used = list.map(function (p) { return p.color; });
  var free = COLORS.filter(function (c) { return used.indexOf(c) < 0; });
  if (free.length) return free[0];
  var h = (list.length * 137.5 + 20) % 360; return "hsl(" + Math.round(h) + ",70%,45%)";
}
function addSetupDefaults() { S.setup = []; S.setupNext = 1; addSetupPlayer(""); addSetupPlayer(""); }
function addSetupPlayer(name) {
  name = (name || "").trim() || ("קבוצה " + (S.setup.length + 1));
  S.setup.push({ id: S.setupNext++, name: name, color: pickColor(S.setup) });
  renderSetupList();
}
function show(id) { [].forEach.call(document.querySelectorAll(".screen"), function (s) { s.classList.toggle("on", s.id === id); }); }

/* ---------- deck ---------- */
function buildDeck(level) {
  var used = {}, pairs = [], cards = [];
  function key(s) { return String(s).toLowerCase(); }
  function takeFrom(pool, type, n) {
    var c = 0; /* pool is difficulty-ordered; shuffle only inside */
    for (var i = 0; i < pool.length && c < n; i++) {
      var p = pool[i];
      if (used[key(p[0])] || used[key(p[1])]) continue;
      used[key(p[0])] = used[key(p[1])] = 1; pairs.push({ type: type, a: p[0], b: p[1], he: p[2] }); c++;
    }
  }
  /* Categories: only the selected ones, roughly even share each (round robin). A pair is always two cards of the same category. */
  var sel = S.ptypes.filter(function (t) { return poolOf(t, level).length > 0; });
  if (!sel.length) sel = ["tr"];
  var pools = {}; sel.forEach(function (t) { pools[t] = poolOf(t, level); });
  var want = LV[level].pairs, guard = 0;
  while (pairs.length < want && guard++ < 50) {
    var progressed = false;
    for (var q = 0; q < sel.length && pairs.length < want; q++) {
      var before = pairs.length; takeFrom(pools[sel[q]], sel[q], 1);
      if (pairs.length > before) progressed = true;
    }
    if (!progressed) break;
  }
  S.mixed = sel.length > 1;

  pairs.forEach(function (p, i) {
    if (p.type === "pic") {
      cards.push({ pair: i, pic: p.b, text: p.a, lang: "en", type: "pic" });
      cards.push({ pair: i, text: p.a, lang: "en", type: "pic" });
    } else {
      cards.push({ pair: i, text: p.a, lang: "en", type: p.type });
      cards.push({ pair: i, text: p.b, lang: p.type === "tr" ? "he" : "en", type: p.type });
    }
  });
  return shuffle(cards);
}

/* ---------- game ---------- */
function startGame() {
  clearInterval(S.tick); S.tick = null;
  S.cards = buildDeck(S.level);
  S.pairsTotal = S.cards.length / 2; S.matched = 0; S.moves = 0; S.first = null; S.lock = false;
  S.elapsed = 0; S.t0 = 0; S.over = false; S.started = false;
  if (S.mode === "class") {
    S.players.forEach(function (p) { p.score = 0; });
    S.turn = 0;
  }
  show("game");
  $("#ov").classList.remove("on");
  var TG = { tr: "מילה ותרגום", pic: "תמונה ומילה", syn: "מילים נרדפות", ant: "מילים הפוכות", def: "מילה והגדרה" };
  $("#goal").textContent = S.ptypes.length === 1 ? TGOAL[S.ptypes[0]] : "מצאו זוגות: " + S.ptypes.map(function (t) { return TG[t]; }).join(", ") + ".";
  renderBoard(); renderChrome(); layout();
}
function newPlayersFromSetup() {
  S.players = []; S.nextId = 1;
  S.setup.forEach(function (p) { S.players.push({ id: S.nextId++, name: p.name, score: 0, color: p.color }); });
  if (!S.players.length) S.players.push({ id: S.nextId++, name: "קבוצה 1", score: 0, color: COLORS[0] });
  S.turn = 0;
}
function renderBoard() {
  var b = $("#board"); b.innerHTML = "";
  S.cards.forEach(function (c, i) {
    var el = document.createElement("button");
    el.className = "card"; el.dataset.i = i; el.setAttribute("aria-label", "קלף " + (i + 1));
    el.innerHTML = '<span class="inner"><span class="side back">' + (CARD_NUMBERS[S.mode] ? '<span class="medal">' + (i + 1) + '</span>' : '<span class="qm">?</span>') + '</span><span class="side front ' + c.lang + (c.pic ? " pic" : "") + '">' + (c.pic ? '<img class="pimg" src="assets/pictures/' + esc(c.pic) + '" alt="">' : '<span class="word">' + esc(c.text) + '</span>') + (S.mixed ? '<span class="tag">' + TAG[c.type] + '</span>' : "") + '</span></span><span class="badge" aria-hidden="true">' + IC.check + '</span>' + (CARD_NUMBERS[S.mode] ? '<span class="cnum">' + (i + 1) + '</span>' : "");
    b.appendChild(el); c.el = el;
  });
}
function renderChrome() {
  var cls = S.mode === "class";
  [].forEach.call($("#lvBtns").children, function (b) { b.classList.toggle("on", b.dataset.v === S.level); });
  $("#bPlayers").classList.toggle("hide", !cls);
  $("#bPlayers").innerHTML = IC.add + "<span>קבוצות</span>";
  $("#bTimer").classList.toggle("hide", !cls);
  $("#bTimer").classList.toggle("on", S.timer);
  $("#bMute").innerHTML = muted ? IC.mute : IC.sound;
  $("#bMute").classList.toggle("is-muted", muted);
    $("#stTime").classList.toggle("hide", !(S.mode === "solo" || S.timer));
  $("#stBest").classList.toggle("hide", S.mode !== "solo");
  $("#score").classList.toggle("hide", !cls);
  $("#sMoves").textContent = S.moves;
  $("#sPairs").innerHTML = '<span class="ltr">' + S.matched + '<small> / ' + S.pairsTotal + "</small></span>";
  $("#sTime").textContent = fmt(S.elapsed);
  if (S.mode === "solo") { var b = getBest(S.level); $("#sBest").textContent = b ? b.moves + " צעדים, " + fmt(b.time) : "-"; }
  renderScore();
}
function renderScore() {
  if (S.mode !== "class") return;
  $("#score").innerHTML = S.players.map(function (p, i) {
    return '<div class="chip team' + (i === S.turn ? " now active" : "") + '" style="--pc:' + p.color + '"><span class="turn">התור שלכם</span>' +
      (S.players.length > 1 ? '<button class="rx" data-id="' + p.id + '" aria-label="הסרת ' + esc(p.name) + '" title="הסרה">' + IC.x + '</button>' : "") +
      '<span class="nm name">' + esc(p.name) + '</span><span class="dot"></span><span class="sc score-box">' + p.score + '</span></div>';
  }).join("");
  $("#score").classList.toggle("many", S.players.length > 4);
  $("#score").classList.toggle("lots", S.players.length > 8);
}
function startClock() {
  if (S.started) return; S.started = true; S.t0 = Date.now();
  S.tick = setInterval(function () { S.elapsed = Math.floor((Date.now() - S.t0) / 1000); $("#sTime").textContent = fmt(S.elapsed); }, 500);
}
function flip(i) {
  var c = S.cards[i];
  if (S.lock || S.over || !c || c.up || c.done) return;
  startClock(); snd.flip();
  c.up = true; c.el.classList.add("up");
  if (S.first === null) { S.first = i; return; }
  var a = S.cards[S.first], b = c; S.first = null; S.moves++;
  $("#sMoves").textContent = S.moves;
  S.lock = true;
  if (a.pair === b.pair) {
    setTimeout(function () {
      var owner = S.mode === "class" ? S.players[S.turn] : null;
      [a, b].forEach(function (x) { x.done = true; x.el.classList.add("done"); x.el.classList.remove("up"); if (owner) x.el.style.setProperty("--pc", owner.color); else x.el.classList.add("solo-found"); });
      S.matched++; if (owner) owner.score++;
      snd.match(); S.lock = false; renderChrome();
      if (S.matched === S.pairsTotal) finish();
    }, 500);
  } else {
    var d = S.mode === "class" ? 1500 : 1100;
    setTimeout(function () { snd.miss(); [a, b].forEach(function (x) { x.el.classList.add("nope"); }); }, 450);
    if (S.mode === "class") { S.turn = (S.turn + 1) % S.players.length; renderScore(); }
    setTimeout(function () {
      [a, b].forEach(function (x) { x.up = false; x.el.classList.remove("up", "nope"); });
      S.lock = false;
    }, d);
  }
}
function finish() {
  S.over = true; clearInterval(S.tick); S.tick = null;
  if (S.started) S.elapsed = Math.floor((Date.now() - S.t0) / 1000);
  $("#sTime").textContent = fmt(S.elapsed);
  setTimeout(function () { snd.win(); showWin(); }, 600);
}
function getBest(l) { try { return JSON.parse(localStorage.getItem("memgame.best." + l)); } catch (e) { return null; } }
function showWin() {
  var h = '<img class="trophy" src="assets/v2/trophy.svg" alt=""><h2>כל הכבוד!</h2>';
  if (S.mode === "class") {
    var sorted = S.players.slice().sort(function (a, b) { return b.score - a.score; });
    var top = sorted[0].score, winners = sorted.filter(function (p) { return p.score === top; });
    var max = Math.max(1, top);
    h += '<p class="wsub">מצאתם את כל ' + S.pairsTotal + ' הזוגות</p>' +
      '<div class="wpill" style="--pc:' + winners[0].color + '">' + (winners.length === 1 ? "הזוכה: " + esc(winners[0].name) : "תיקו: " + winners.map(function (p) { return esc(p.name); }).join(" ו")) + "</div>" +
      '<ul class="res">' + sorted.map(function (p, i) {
        return '<li class="' + (p.score === top ? "top" : "") + '" style="--pc:' + p.color + '"><span class="rk">' + (i + 1) + '</span><span class="dot"></span><span class="rn">' + esc(p.name) + '</span>' +
          '<span class="bar"><i style="width:' + Math.round(p.score / max * 100) + '%"></i></span><span class="sc">' + p.score + ' זוגות</span></li>';
      }).join("") + "</ul>";
  } else {
    var best = getBest(S.level), rec = !best || S.moves < best.moves || (S.moves === best.moves && S.elapsed < best.time);
    if (rec) { try { localStorage.setItem("memgame.best." + S.level, JSON.stringify({ moves: S.moves, time: S.elapsed })); } catch (e) {} }
    h += '<p class="wsub">מצאתם את כל ' + S.pairsTotal + ' הזוגות</p>' +
      "<p>" + S.moves + " צעדים, זמן " + fmt(S.elapsed) + "</p>" +
      "<p>" + (rec ? "שיא חדש ברמה " + LV[S.level].label + "!" : "השיא שלכם ברמה " + LV[S.level].label + ": " + best.moves + " צעדים, " + fmt(best.time)) + "</p>";
    renderChrome();
  }
  h += '<div class="wstats"><span class="counter"><span>צעדים</span><b>' + S.moves + '</b></span><span class="counter"><span>זמן</span><b>' + fmt(S.elapsed) + "</b></span></div>";
  h += '<div class="acts"><button class="btn btn-primary" id="dAgain">' + IC.restart + '<span>משחק חדש</span></button><button class="btn btn-soft" id="dMenu"><span>תפריט</span></button></div>';
  dialog(h);
  $("#dlg").classList.add("win");
  $("#dAgain").onclick = function () { startGame(); };
  $("#dMenu").onclick = toMenu;
}
function dialog(h) { $("#dlg").classList.remove("win"); $("#dlg").innerHTML = h; $("#ov").classList.add("on"); }
function closeDlg() { $("#ov").classList.remove("on"); }
function confirmDlg(text, yes) {
  dialog("<p>" + text + '</p><div class="acts"><button class="btn" id="dYes">כן, להמשיך</button><button class="btn sec" id="dNo">ביטול</button></div>');
  $("#dYes").onclick = function () { closeDlg(); yes(); };
  $("#dNo").onclick = closeDlg;
}
function inProgress() { return !S.over && (S.moves > 0 || S.first !== null); }
function toMenu() { clearInterval(S.tick); S.tick = null; closeDlg(); renderSetup(); show("setup"); }

/* ---------- removing a team: never touches the board; the next team takes the turn ---------- */
function removePlayerById(id) {
  if (S.players.length < 2) return false;
  var idx = S.players.findIndex(function (x) { return x.id === id; }); if (idx < 0) return false;
  S.players.splice(idx, 1);
  if (idx < S.turn) S.turn--;
  if (S.turn >= S.players.length) S.turn = 0;
  renderScore();
  return true;
}
function confirmRemove(id) {
  var p = S.players.filter(function (x) { return x.id === id; })[0];
  if (!p || S.players.length < 2) return;
  dialog("<p>להסיר את <b>" + esc(p.name) + "</b>? הקלפים לא ישתנו.</p><div class=\"acts\"><button class=\"btn\" id=\"dYes\">כן, להסיר</button><button class=\"btn sec\" id=\"dNo\">ביטול</button></div>");
  $("#dYes").onclick = function () { closeDlg(); removePlayerById(id); };
  $("#dNo").onclick = closeDlg;
}

/* ---------- players panel: never touches the board ---------- */
function openPlayers() {
  var h = "<h2>קבוצות ושמות</h2><div id='plist'></div>" +
    '<div class="addrow"><input id="pName" maxlength="18" placeholder="שם קבוצה או שחקן (אפשר להשאיר ריק)" aria-label="שם"><button class="btn sec addb" id="pAdd">הוספה</button></div>' +
    '<div class="acts"><button class="btn" id="pDone">סיום</button></div>' +
    '<p style="font-size:16px;color:#4f7069">שינויים כאן לא מאפסים את הקלפים.</p>';
  dialog(h);
  function list() {
    $("#plist").innerHTML = S.players.map(function (p, i) {
      return '<div class="prow" style="--pc:' + p.color + '"><span class="dot"></span><input data-id="' + p.id + '" maxlength="18" value="' + esc(p.name) + '" aria-label="שם"><span class="pts">' + p.score + ' נק׳</span><button class="x" data-id="' + p.id + '" aria-label="הסרה"' + (S.players.length < 2 ? " disabled" : "") + ">&times;</button></div>";
    }).join("");
  }
  list();
  $("#plist").oninput = function (e) {
    var id = +e.target.dataset.id, p = S.players.filter(function (x) { return x.id === id; })[0];
    if (p && e.target.tagName === "INPUT") { p.name = e.target.value.trim() || ("קבוצה " + (S.players.indexOf(p) + 1)); renderScore(); }
  };
  $("#plist").onclick = function (e) {
    var b = e.target.closest(".x"); if (!b || S.players.length < 2) return;
    removePlayerById(+b.dataset.id);
    list(); renderScore();
  };
  function panelAdd() {
    var inp = $("#pName"), nm = (inp.value || "").trim() || ("קבוצה " + (S.players.length + 1)); inp.value = "";
    S.players.push({ id: S.nextId++, name: "קבוצה " + (S.players.length + 1), score: 0, color: pickColor(S.players), nm: 1 });
    S.players[S.players.length - 1].name = nm;
    list(); renderScore(); inp.focus();
  }
  $("#pAdd").onclick = panelAdd;
  $("#pName").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); panelAdd(); } };
  $("#pDone").onclick = closeDlg;
}

/* ---------- layout: cards stay near-square or mildly landscape and fill the board area ---------- */
function layout() {
  var wrap = $("#boardWrap"), n = S.cards.length; if (!wrap || !n || !wrap.clientWidth) return;
  var W = wrap.clientWidth - 16, H = wrap.clientHeight - 16, gap = Math.max(8, Math.min(20, Math.round(Math.min(W, H) * 0.026)));
  /* Balanced, full grids (no partial row). Landscape screens: easy 4x3, medium 4x4, hard 6x4. Portrait screens: easy 3x4, medium 4x4, hard 4x6. */
  var PREF = { 12: { land: [4, 3], port: [3, 4] }, 16: { land: [4, 4], port: [4, 4] }, 20: { land: [5, 4], port: [4, 5] }, 24: { land: [6, 4], port: [4, 6] } };
  /* 1.0.3: orientation comes from the screen, not from the space left under the top bar (on a phone that space can be wider than tall).
     Landscape screens keep the wide v2 cards; portrait phones get a portrait grid with taller cards that fill the height
     (between square and 0.52 width:height, so nothing is stretched past that). */
  var portrait = window.innerHeight > window.innerWidth * 1.05;
  var AR = portrait ? null : 1.58;   /* v2 cards are wide (about 287x181 at 1920x1080) */
  function fit(cols, rows) {
    var w = (W - gap * (cols - 1)) / cols, h = (H - gap * (rows - 1)) / rows;
    if (AR) { if (w / h > AR) w = h * AR; else h = w / AR; }
    else { if (w / h > 1) w = h; else if (w / h < 0.52) h = w / 0.52; }
    return { w: Math.floor(w), h: Math.floor(h) };
  }
  var best = null, pref = PREF[n] && PREF[n][portrait ? "port" : "land"], c;
  if (pref && pref[0] * pref[1] === n) { c = fit(pref[0], pref[1]); if (c.h >= 28) best = { cols: pref[0], rows: pref[1], w: c.w, h: c.h }; }
  if (!best) {
    for (var cols = 2; cols <= 8; cols++) {
      if (n % cols !== 0) continue;
      var rows = n / cols; c = fit(cols, rows);
      if (c.h < 28) continue;
      if (!best || c.w * c.h > best.w * best.h) best = { cols: cols, rows: rows, w: c.w, h: c.h };
    }
  }
  if (!best) best = { cols: 4, rows: Math.ceil(n / 4), w: 80, h: 52 };
  var b = $("#board");
  b.classList.toggle("port", !!portrait && best.h > best.w * 0.98);
  b.style.gap = gap + "px";
  b.style.width = (best.cols * best.w + (best.cols - 1) * gap) + "px";
  b.style.height = (best.rows * best.h + (best.rows - 1) * gap) + "px";
  b.dataset.cols = best.cols; b.dataset.rows = best.rows;
  S.cards.forEach(function (card) {
    var el = card.el; el.style.width = best.w + "px"; el.style.height = best.h + "px";
    var L = card.text.length, cw = best.w, ch = best.h, area = cw * ch * 0.62, mw = Math.max.apply(null, card.text.split(/\s+/).map(function (x) { return x.length; }));
    var fs = Math.min(ch * 0.34, cw * 0.2, Math.sqrt(area / (L * 0.6 * 1.15)), cw * 0.84 / (mw * (card.lang === 'he' ? 0.6 : 0.56)), 60 * Math.max(1, Math.min(cw / 287, 1.3)));
    el.querySelector(".front").style.fontSize = Math.max(10, Math.floor(fs)) + "px";
    el.style.setProperty("--u", (portrait && ch > cw ? Math.min(cw / 200, ch / 260) : Math.min(cw / 287, ch / 181)).toFixed(3));
  });
}

/* ---------- wiring ---------- */
function wire() {
  $("#oMode").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { S.mode = b.dataset.v; renderSetup(); } };
  $("#oType").onclick = function (e) { var b = e.target.closest(".chip"); if (b && !b.disabled) { var k = b.dataset.v, at = S.ptypes.indexOf(k); if (at >= 0) { if (S.ptypes.length > 1) S.ptypes.splice(at, 1); } else S.ptypes.push(k); renderSetup(); } };
  $("#oLevel").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { S.level = b.dataset.v; renderSetup(); } };
  function setupAdd() { var inp = $("#newName"); addSetupPlayer(inp.value); inp.value = ""; inp.focus(); }
  $("#bAddP").onclick = setupAdd;
  $("#newName").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); setupAdd(); } };
  $("#setupList").oninput = function (e) {
    var p = S.setup.filter(function (x) { return x.id === +e.target.dataset.id; })[0];
    if (p) p.name = e.target.value.trim() || ("קבוצה " + (S.setup.indexOf(p) + 1));
  };
  $("#setupList").onclick = function (e) {
    var b = e.target.closest(".x"); if (!b || S.setup.length < 2) return;
    S.setup = S.setup.filter(function (x) { return x.id !== +b.dataset.id; }); renderSetupList();
  };
  $("#cTimer").onchange = function (e) { S.timer = e.target.checked; };
  $("#bStartSolo").onclick = function () { startGame(); };
  $("#bStart").onclick = function () { if (S.mode === "class") newPlayersFromSetup(); startGame(); };
  $("#board").onclick = function (e) { var el = e.target.closest(".card"); if (el) flip(+el.dataset.i); };
  $("#score").onclick = function (e) { var b = e.target.closest(".rx"); if (b) confirmRemove(+b.dataset.id); };
  $("#lvBtns").onclick = function (e) {
    var b = e.target.closest(".pill"); if (!b || b.dataset.v === S.level) return;
    function go() { S.level = b.dataset.v; startGame(); }
    if (inProgress()) confirmDlg("החלפת רמה תתחיל משחק חדש והקלפים יתחלפו. להמשיך?", go); else go();
  };
  $("#bNew").onclick = function () { if (inProgress()) confirmDlg("להתחיל משחק חדש? הקלפים והנקודות יתאפסו.", startGame); else startGame(); };
  $("#bMenu").onclick = function () { if (inProgress()) confirmDlg("לחזור לתפריט? המשחק הנוכחי יאבד.", toMenu); else toMenu(); };
  $("#bPlayers").onclick = openPlayers;
  $("#bTimer").onclick = function () { S.timer = !S.timer; renderChrome(); };
  $("#bMute").onclick = function () { muted = !muted; try { localStorage.setItem("memgame.muted", muted ? "1" : "0"); } catch (e) {} renderChrome(); };
  window.addEventListener("resize", layout);
  if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe($("#boardWrap"));
  window.addEventListener("orientationchange", function () { setTimeout(layout, 200); });
}

build(); wire(); addSetupDefaults(); renderSetup(); show("setup");
try {
  fetch("assets/pictures/manifest.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
    if (PICTURE_MODE_ENABLED && m && m.length >= 6) { PIC = m; renderTypes(); renderSetup(); }
  }).catch(function () {});
} catch (e) {}
if (/[?&]debug=1/.test(location.search)) window.__mem = { S: S, flip: flip, layout: layout };
})();
