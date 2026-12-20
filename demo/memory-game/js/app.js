/* Memory Game (זיכרון באנגלית) 1.1.3 - Englishia demo. 1.1.3: "רמה מומלצת" (grade, shared with all games) picks the words by CEFR level; קל/בינוני/קשה stays the number of pairs. 1.0.3: phone portrait layout. 1.1.0: solo with points, friends room, board + phones, spectator (relay v2). Pairs of cards: word + Hebrew meaning, synonyms, opposites, definitions. */
(function () {
"use strict";
var VERSION = "1.1.6";
var COLORS = ["#EF4E5E", "#3B7DEB", "#1FAE74", "#F08A24", "#8B5CF6", "#14B8C9", "#E5487D", "#8A6A3B"];
var MAXP = Infinity; /* no fixed player limit (1.0.1) */
/* Card numbers on the backs (presentation on the board). Future phone modes set this to false. */
var CARD_NUMBERS = { class: true, solo: false, room: false, board: false, spec: false }; /* numbers only in manual board mode */
var MODES = {
  class: { label: "הצגה על הלוח", desc: "קבוצות בכיתה, תור אחרי תור", gate: false },
  solo:  { label: "שחקן יחיד", desc: "לבד, צוברים נקודות", gate: false },
  room:  { label: "חדר עם חברים", desc: "קוד לחברים, כל אחד מהטלפון", gate: false },
  board: { label: "לוח וטלפונים", desc: "הלוח במקרן, התלמידים הופכים מהטלפון", gate: true },
  spec:  { label: "כל אחד לבד", desc: "כל תלמיד משחק לבד, הלוח מציג את כולם", gate: true }
};
function isNetMode(m) { return m === "room" || m === "board" || m === "spec"; }
function isTurnMode(m) { return m === "class" || m === "room" || m === "board"; }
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
/* 1.1.3: grade (EnglishiaGrade, shared setting) decides the words. Pairs are ordered by how close their CEFR level is to the grade. */
var EG = window.EnglishiaGrade || null, EC = window.EnglishiaCEFR || null;
var BANKLV = { easy: "A1", medium: "A2", hard: "B1" };
function pairLevel(p, type, src) {
  var a = EG.wordLevel(p[0]) || BANKLV[src] || "A2";
  if (type === "syn" || type === "ant") { var b = EG.wordLevel(p[1]) || a; if (EG.ORD[b] > EG.ORD[a]) a = b; }
  return a;
}
function gradePool(type) {
  var B = window.MEM_BANK, seen = {}, tiers = {};
  var g = EG.of(EG.get()), w = g.win, O = EG.ORD, asc = w.length > 1 && O[w[1]] > O[w[0]];
  function add(p, lv) {
    var k = (p[0] + "|" + p[1]).toLowerCase(); if (seen[k]) return; seen[k] = 1;
    var i = w.indexOf(lv), t = i >= 0 ? (asc ? 0 : i) : 1 + Math.abs(O[lv] - O[w[0]]) + (O[lv] > O[w[0]] ? 0.5 : 0);
    (tiers[t] = tiers[t] || []).push(p);
  }
  ["easy", "medium", "hard"].forEach(function (l) { ((B[l] && B[l][type]) || []).forEach(function (p) { add(p, pairLevel(p, type, l)); }); });
  if (EC) {
    var lang = (window.EnglishiaLang && window.EnglishiaLang.lang) || "he";
    if (type === "tr" && lang === "he") (EC.extra || []).forEach(function (x) { if (x.en && x.he && x.en.indexOf(" ") < 0) add([x.en.toLowerCase(), x.he], x.cefr); });
    var R = EC.rel || {};
    if (type === "syn") (R.syn || []).forEach(function (r) { add([r[0], r[1]], r[2]); });
    if (type === "ant") (R.opp || []).forEach(function (r) { add([r[0], r[1]], r[2]); });
  }
  var out = [];
  Object.keys(tiers).map(Number).sort(function (a, b) { return a - b; }).forEach(function (t) { out = out.concat(shuffle(tiers[t])); });
  return out;
}
function poolOf(type, level) {
  var B = window.MEM_BANK, out = [], seen = {};
  if (type === "pic") { (PIC || []).forEach(function (p) { out.push([p.word, p.file, p.he]); }); return out; }
  if (EG) return gradePool(type);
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
/* 1.1.0 read-aloud: English words only (never Hebrew), spoken when a card turns face up. Fails silently without speechSynthesis. */
var speakOn = false; try { speakOn = localStorage.getItem("memgame.speak") === "1"; } catch (e) {}
function enVoice() {
  try { var v = speechSynthesis.getVoices() || []; return v.filter(function (x) { return /^en[-_]US/i.test(x.lang); })[0] || v.filter(function (x) { return /^en[-_]GB/i.test(x.lang); })[0] || v.filter(function (x) { return /^en/i.test(x.lang); })[0] || null; } catch (e) { return null; }
}
function speakCard(c) {
  if (!speakOn || !c || !c.text) return;
  if (!c.pic && c.lang !== "en") return;              /* Hebrew side: silent */
  if (/[\u0590-\u05FF]/.test(c.text)) return;
  try {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(c.text), v = enVoice();
    u.lang = v ? v.lang : "en-US"; if (v) u.voice = v; u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch (e) {}
}
function setSpeak(on) { speakOn = !!on; try { localStorage.setItem("memgame.speak", speakOn ? "1" : "0"); } catch (e) {} if (!speakOn) { try { speechSynthesis.cancel(); } catch (e2) {} } }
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
  t0: 0, elapsed: 0, tick: null, over: false, started: false,
  role: "local", points: 0, streak: 0, hostName: "", phase: "", gen: 0
};
var app = $("#app");
var IC = {
  back: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>',
  sound: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  mute: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>',
  restart: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>',
  add: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 20c0-3.6 3.1-6 7-6 1.2 0 2.3.2 3.3.7"/><path d="M18 14v7M14.5 17.5h7"/></svg>',
  remove: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 20c0-3.6 3.1-6 7-6 1.2 0 2.3.2 3.3.7"/><path d="M15 17.5h6"/></svg>',
  speak: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5"/><path d="M18.5 7a7 7 0 0 1 0 10"/></svg>',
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
    Object.keys(MODES).map(function (k) { return '<button class="opt" data-v="' + k + '"' + (MODES[k].gate ? ' data-teacher-host="1"' : "") + '><b>' + MODES[k].label + '</b><small>' + MODES[k].desc + '</small></button>'; }).join("") + '</div>' +
    '<button type="button" class="joinbig" id="bJoinOpen"><span class="jb-hash" aria-hidden="true">#</span><span class="jb-txt"><b>הצטרפות עם קוד</b><small>קיבלתם קוד מחבר או מהמורה? כתבו אותו כאן והצטרפו לחדר</small></span></button></div>' +
    (window.EnglishiaGrade ? '<div class="sec"><h2 class="h2"><span class="n">2</span>רמה מומלצת</h2><div class="opts grades" id="oGrade"></div><p class="gcredit">' + esc(EnglishiaGrade.credit) + '</p></div>' : '') +
    '<div class="sec"><h2 class="h2"><span class="n">' + (window.EnglishiaGrade ? 3 : 2) + '</span>רמה</h2><div class="opts levels" id="oLevel"></div></div>' +
    '<div class="sec"><h2 class="h2"><span class="n">' + (window.EnglishiaGrade ? 4 : 3) + '</span>סוגי זוגות <small class="multi">(אפשר לבחור כמה)</small></h2><div class="opts types" id="oType"></div><p class="tnote" id="tNote"></p></div>' +
    '<div class="sec timersec"><label class="chk"><input type="checkbox" id="cTimer"><span class="sw"></span><span>להציג שעון בזמן המשחק</span></label></div>' +
    '<div class="sec speaksec"><label class="chk"><input type="checkbox" id="cSpeak"><span class="sw"></span>' + IC.speak + '<span>הקראה</span><small class="multi">(המילים באנגלית מוקראות כשהקלף נהפך)</small></label></div>' +
    '</div>' +
    '<aside class="setside" id="rowPlayers"><h2 class="h2"><span class="n" id="pCount">2</span>קבוצות ושחקנים</h2>' +
    '<div class="plist" id="setupList"></div>' +
    '<div class="addrow"><input id="newName" maxlength="18" placeholder="שם קבוצה או שחקן" aria-label="שם קבוצה או שחקן"><button class="btn btn-soft addb" id="bAddP">' + IC.add + '<span>הוספה</span></button></div>' +
    '<p class="sidehint">אפשר להשאיר את השם ריק, ואז יינתן שם אוטומטי. אין הגבלה על מספר הקבוצות.</p>' +
    '<button class="btn btn-primary btn-xl" id="bStart"><span>התחלת משחק</span>' + IC.back + '</button>' +
    '</aside>' +
    '<div class="startsolo"><label class="hostname" id="hostNameRow"><span>השם שלך בחדר</span><input id="hostName" maxlength="18" placeholder="השם שלך"></label><button class="btn btn-primary btn-xl" id="bStartSolo"><span id="bStartSoloTxt">התחלת משחק</span>' + IC.back + '</button></div>' +
    '</div></div></div></section>' +

    '<section id="game" class="screen">' +
    '<div class="top topbar"><div class="tb-logo">' + LOGO + '</div>' +
    '<div class="stats counters"><div class="counter"><span>צעדים</span><b id="sMoves">0</b></div><div class="counter"><span>זוגות</span><b><span id="sPairs">0</span></b></div>' +
    '<div class="counter" id="stScore"><span>נקודות</span><b id="sScore">0</b></div>' +
    '<div class="counter" id="stTime"><span>זמן</span><b id="sTime">0:00</b></div><div class="counter" id="stBest"><span>שיא</span><b id="sBest">-</b></div>' +
    '<button class="counter codec" id="stCode" title="הצגת הקוד וה-QR"><span>קוד</span><b id="sCode" class="ltr"></b></button></div>' +
    '<div class="controls">' +
    '<button class="btn btn-soft" id="bMenu">' + IC.back + '<span>חזרה</span></button>' +
    '<button class="btn btn-soft btn-round" id="bMute" aria-label="צליל"></button>' +
    '<button class="btn btn-soft speakb" id="bSpeak" aria-pressed="false" title="הקראת המילים באנגלית">' + IC.speak + '<span>הקראה</span></button>' +
    '<button class="btn btn-primary" id="bNew">' + IC.restart + '<span>משחק חדש</span></button>' +
    '<div class="lv" id="lvBtns"></div>' +
    '<button class="btn btn-soft" id="bPlayers">קבוצות</button>' +
    '<button class="btn btn-soft" id="bTimer">שעון</button>' +
    '<button class="btn btn-soft" id="bEnd">סיום ותוצאות</button>' +
    '<a class="btn btn-soft engback" href="../" id="bBack"><span translate="no">Englishia</span></a>' +
    '</div></div>' +
    '<p class="goal" id="goal"></p>' +
    '<div class="score scoreboard" id="score"></div>' +
    '<div id="boardWrap"><div id="board"></div></div>' +
    '<div id="specWrap"><div id="specGrid"></div></div>' +
    '<div class="endbar hide" id="endBar" role="status"><span id="endBarTxt"></span><button type="button" class="btn btn-soft" id="endBarRes"><span>תוצאות</span></button><button type="button" class="btn btn-primary" id="endBarBtn"><span>סיבוב חדש באותו חדר</span></button></div>' +
    '<div class="foot">© 2026 Amir · Englishia · All rights reserved · Memory Game Demo version ' + VERSION + '<br>© 2026 אמיר · אינגלישיה · כל הזכויות שמורות · גרסת דמו ' + VERSION + '</div>' +
    '</section>' +
    NET_SCREENS() +
    '<div class="ov" id="ov"><div class="dlg" id="dlg"></div></div>';
  if ($("#oGrade")) $("#oGrade").innerHTML = EnglishiaGrade.GRADES.map(function (g) { return '<button class="opt" data-g="' + g.k + '"><b>' + esc(g.he) + '</b><small>' + g.cefr + '</small></button>'; }).join("");
  $("#oLevel").innerHTML = ["easy", "medium", "hard"].map(function (k) { return '<button class="opt" data-v="' + k + '"><b>' + LV[k].label + '</b><small>' + LV[k].desc + '</small></button>'; }).join("");
  renderTypes();
  $("#lvBtns").innerHTML = ["easy", "medium", "hard"].map(function (k) { return '<button class="pill" data-v="' + k + '">' + LV[k].label + '</button>'; }).join("");
}

/* ---------- setup screen ---------- */
function renderSetup() {
  document.querySelectorAll(".setpanel").forEach(function (e) { e.classList.toggle("solo-mode", S.mode !== "class"); });
  [].forEach.call($("#oMode").children, function (b) { b.classList.toggle("on", b.dataset.v === S.mode); });
  [].forEach.call($("#oLevel").children, function (b) { b.classList.toggle("on", b.dataset.v === S.level); });
  if ($("#oGrade")) { var gk = EnglishiaGrade.get(); [].forEach.call($("#oGrade").children, function (b) { b.classList.toggle("on", b.dataset.g === gk); }); }
  [].forEach.call($("#oType").children, function (b) { b.classList.toggle("on", S.ptypes.indexOf(b.dataset.v) >= 0); b.setAttribute("aria-pressed", S.ptypes.indexOf(b.dataset.v) >= 0 ? "true" : "false"); });
  var pool = S.ptypes.reduce(function (a, t) { return a + poolOf(t, S.level).length; }, 0);
  $("#tNote").textContent = pool < LV[S.level].pairs ? "בסוג הזה יש " + pool + " זוגות, ולכן הלוח יכלול " + pool + " זוגות." : "";
  $("#rowPlayers").classList.toggle("hide", S.mode !== "class");
  $("#bStartSoloTxt").textContent = isNetMode(S.mode) ? "פתיחת חדר" : "התחלת משחק";
  $("#hostNameRow").classList.toggle("hide", S.mode !== "room");
  $(".timersec").classList.toggle("hide", S.mode === "solo" || S.mode === "spec");
  try { if (window.EnglishiaTeacher && EnglishiaTeacher.applyHostGates) EnglishiaTeacher.applyHostGates(app); } catch (e) {}
  $("#cTimer").checked = S.timer;
  $("#cSpeak").checked = speakOn;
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
  S.elapsed = 0; S.t0 = 0; S.over = false; S.started = false; S.points = 0; S.streak = 0;
  if (S.role === "host") { S.gen++; S.phase = "play"; }
  if (isTurnMode(S.mode)) {
    S.players.forEach(function (p) { p.score = 0; });
    S.turn = 0;
  }
  show("game");
  $("#ov").classList.remove("on"); hideEndBar();
  var TG = { tr: "מילה ותרגום", pic: "תמונה ומילה", syn: "מילים נרדפות", ant: "מילים הפוכות", def: "מילה והגדרה" };
  $("#goal").textContent = S.ptypes.length === 1 ? TGOAL[S.ptypes[0]] : "מצאו זוגות: " + S.ptypes.map(function (t) { return TG[t]; }).join(", ") + ".";
  renderBoard(); renderChrome(); layout();
  if (S.role === "host" && S.mode === "spec") { netRecs().forEach(function (p) { p.prog = null; }); startClock(); renderSpec(); renderChrome(); }
  if (S.role === "host") sync(true);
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
  var cls = isTurnMode(S.mode), loc = S.role === "local", host = S.role === "host", pl = S.role === "player", pts = S.mode === "solo" || (S.mode === "spec" && pl);
  $("#game").dataset.mode = S.mode; $("#game").dataset.role = S.role;
  $("#lvBtns").classList.toggle("hide", pl);
  $("#bNew").classList.toggle("hide", pl);
  $("#bEnd").classList.toggle("hide", !(host && S.mode === "spec"));
  $("#stCode").classList.toggle("hide", !host);
  $("#sCode").textContent = NET.code || "";
  $("#stScore").classList.toggle("hide", !pts);
  $("#sScore").textContent = S.points;
  $("#bMenu").querySelector("span").textContent = pl ? "יציאה" : "חזרה";
  [].forEach.call($("#lvBtns").children, function (b) { b.classList.toggle("on", b.dataset.v === S.level); });
  $("#bPlayers").classList.toggle("hide", S.mode !== "class");
  $("#bPlayers").innerHTML = IC.add + "<span>קבוצות</span>";
  $("#bTimer").classList.toggle("hide", !cls || pl);
  $("#bTimer").classList.toggle("on", S.timer);
  $("#bSpeak").classList.toggle("on", speakOn); $("#bSpeak").setAttribute("aria-pressed", speakOn ? "true" : "false");
  $("#bMute").innerHTML = muted ? IC.mute : IC.sound;
  $("#bMute").classList.toggle("is-muted", muted);
  $("#stTime").classList.toggle("hide", !(S.mode === "solo" || S.mode === "spec" || S.timer));
  $("#stBest").classList.toggle("hide", S.mode !== "solo");
  $("#score").classList.toggle("hide", !cls);
  $("#boardWrap").classList.toggle("hide", host && S.mode === "spec");
  $("#specWrap").classList.toggle("hide", !(host && S.mode === "spec"));
  $("#sMoves").textContent = S.moves;
  $("#sPairs").innerHTML = '<span class="ltr">' + S.matched + '<small> / ' + S.pairsTotal + "</small></span>";
  $("#sTime").textContent = fmt(S.elapsed);
  if (S.mode === "solo") { var b = getBestPts(S.level); $("#sBest").textContent = b ? b : "-"; }
  $("#sMoves").previousElementSibling.textContent = host && S.mode === "spec" ? "שחקנים" : "צעדים";
  $("#sPairs").parentNode.previousElementSibling.textContent = host && S.mode === "spec" ? "סיימו" : "זוגות";
  if (host && S.mode === "spec") { $("#sMoves").textContent = Object.keys(NET.pl).length; $("#sPairs").innerHTML = '<span class="ltr">' + specFinished() + "<small> / " + Object.keys(NET.pl).length + "</small></span>"; }
  renderScore();
}
function renderScore() {
  if (!isTurnMode(S.mode)) return;
  var canX = S.role === "local" ? S.players.length > 1 : S.role === "host";
  $("#score").innerHTML = S.players.map(function (p, i) {
    var mine = S.role === "player" && p.id === NET.pid;
    return '<div class="chip team' + (i === S.turn && S.phase !== "lobby" ? " now active" : "") + (p.off ? " off" : "") + (mine ? " me" : "") + '" style="--pc:' + p.color + '"><span class="turn">' + (S.role === "player" ? (mine ? "התור שלך" : "התור שלהם") : "התור שלכם") + '</span>' +
      (canX && !(S.role === "host" && p.cid === "local") ? '<button class="rx" data-id="' + p.id + '" aria-label="הסרת ' + esc(p.name) + '" title="הסרה">' + IC.x + '</button>' : "") +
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
  c.up = true; c.el.classList.add("up"); speakCard(c);
  if (S.first === null) { S.first = i; sync(); specReport(); return; }
  var a = S.cards[S.first], b = c; S.first = null; S.moves++;
  $("#sMoves").textContent = S.moves;
  S.lock = true;
  if (a.pair === b.pair) {
    setTimeout(function () {
      var owner = isTurnMode(S.mode) ? S.players[S.turn] : null;
      [a, b].forEach(function (x) { x.done = true; x.up = false; x.el.classList.add("done"); x.el.classList.remove("up"); if (owner) { x.owner = owner.color; x.el.style.setProperty("--pc", owner.color); } else x.el.classList.add("solo-found"); });
      S.matched++; if (owner) owner.score++;
      if (!owner) { S.streak++; S.points += 100 + (S.streak > 1 ? 50 : 0); }
      snd.match(); S.lock = false; renderChrome();
      if (S.matched === S.pairsTotal) finish();
      sync(); specReport();
    }, 500);
  } else {
    var d = isTurnMode(S.mode) ? 1500 : 1100;
    if (!isTurnMode(S.mode)) { S.streak = 0; S.points = Math.max(0, S.points - 10); $("#sScore").textContent = S.points; }
    setTimeout(function () { snd.miss(); [a, b].forEach(function (x) { x.nope = true; x.el.classList.add("nope"); }); sync(); }, 450);
    if (isTurnMode(S.mode)) { S.turn = (S.turn + 1) % S.players.length; renderScore(); }
    sync(); specReport();
    setTimeout(function () {
      [a, b].forEach(function (x) { x.up = false; x.nope = false; x.el.classList.remove("up", "nope"); });
      S.lock = false; sync(); specReport();
    }, d);
  }
}
function finish() {
  S.over = true; clearInterval(S.tick); S.tick = null;
  if (S.started) S.elapsed = Math.floor((Date.now() - S.t0) / 1000);
  $("#sTime").textContent = fmt(S.elapsed);
  if (S.mode === "solo" || S.mode === "spec") { S.timeBonus = timeBonus(); S.points += S.timeBonus; $("#sScore").textContent = S.points; recordScore(); }
  if (S.role === "host") { S.phase = "over"; sync(true); }
  specReport(true);
  setTimeout(function () { snd.win(); showWin(); }, 600);
}
/* Points (solo and "each on their own"): +100 a pair, +50 more for each match in a row, -10 a miss (never below 0),
   and a time bonus at the end: 5 points for every second under (pairs x 10) seconds. */
function timeBonus() { return Math.max(0, S.pairsTotal * 10 - S.elapsed) * 5; }
function getBestPts(l) { try { return +localStorage.getItem("memgame.bestpts." + l) || 0; } catch (e) { return 0; } }
/* Same as the other Englishia games: a logged-in player's score goes to their profile and the game leaderboard
   through EnglishiaAuth.recordSession, from their own device. Guests are not saved. */
function recordScore() {
  try { if (window.EnglishiaAuth && EnglishiaAuth.user && EnglishiaAuth.recordSession) EnglishiaAuth.recordSession(GAME_ID, S.points, Math.max(1, S.elapsed)); } catch (e) {}
}
var GAME_ID = "memory-game";
function getBest(l) { try { return JSON.parse(localStorage.getItem("memgame.best." + l)); } catch (e) { return null; } }
function showWin() {
  var h = '<img class="trophy" src="assets/v2/trophy.svg" alt=""><h2>כל הכבוד!</h2>';
  if (isTurnMode(S.mode)) {
    var sorted = S.players.slice().sort(function (a, b) { return b.score - a.score; });
    var top = sorted.length ? sorted[0].score : 0, winners = sorted.filter(function (p) { return p.score === top; });
    if (!winners.length) winners = [{ name: "-", color: "#4B2186" }];
    var max = Math.max(1, top);
    h += '<p class="wsub">מצאתם את כל ' + S.pairsTotal + ' הזוגות</p>' +
      '<div class="wpill" style="--pc:' + winners[0].color + '">' + (winners.length === 1 ? "הזוכה: " + esc(winners[0].name) : "תיקו: " + winners.map(function (p) { return esc(p.name); }).join(" ו")) + "</div>" +
      '<ul class="res">' + sorted.map(function (p, i) {
        return '<li class="' + (p.score === top ? "top" : "") + '" style="--pc:' + p.color + '"><span class="rk">' + (i + 1) + '</span><span class="dot"></span><span class="rn">' + esc(p.name) + '</span>' +
          '<span class="bar"><i style="width:' + Math.round(p.score / max * 100) + '%"></i></span><span class="sc">' + p.score + ' זוגות</span></li>';
      }).join("") + "</ul>";
  } else {
    var bestP = getBestPts(S.level), rec = S.mode === "solo" && S.points > bestP;
    if (rec) { try { localStorage.setItem("memgame.bestpts." + S.level, String(S.points)); } catch (e) {} }
    h += '<p class="wsub">מצאתם את כל ' + S.pairsTotal + ' הזוגות</p>' +
      '<div class="wpill bigpts" style="--pc:#4B2186"><span class="ltr">' + S.points + '</span> נקודות</div>' +
      '<p class="ptsline">זוגות ורצפים: ' + (S.points - S.timeBonus) + ' · בונוס זמן: ' + S.timeBonus + "</p>" +
      (S.mode === "solo" ? "<p>" + (rec ? "שיא חדש ברמה " + LV[S.level].label + "!" : bestP ? "השיא שלכם ברמה " + LV[S.level].label + ": " + bestP + " נקודות" : "") + "</p>" : '<p class="ptsline">התוצאות של כולם יופיעו על הלוח.</p>') +
      (window.EnglishiaAuth && EnglishiaAuth.user ? '<p class="ptsline">הניקוד נשמר בפרופיל שלכם.</p>' : "");
    renderChrome();
  }
  h += '<div class="wstats"><span class="counter"><span>צעדים</span><b>' + S.moves + '</b></span><span class="counter"><span>זמן</span><b>' + fmt(S.elapsed) + "</b></span></div>";
  if (S.role !== "player") h += totalsHtml();
  h += S.role === "player" ? '<div class="acts"><button class="btn btn-soft" id="dClose"><span>סגירה</span></button></div>' :
    S.mode === "class" ? '<div class="acts"><button class="btn btn-primary" id="dAgain">' + IC.restart + '<span>משחק חדש</span></button><button class="btn btn-soft" id="dMenu"><span>תפריט</span></button></div>' :
    '<div class="acts"><button class="btn btn-primary" id="dAgain">' + IC.restart + '<span>' + (S.role === "host" ? "סיבוב חדש באותו חדר" : "משחק חדש") + '</span></button><button class="btn btn-soft" id="dMenu"><span>תפריט</span></button></div>' +
    (S.role === "host" ? '<p class="ptsline">אפשר לשנות את סוגי הזוגות ואת מספר הקלפים. הקוד נשאר, והשחקנים לא צריכים לסרוק שוב.</p>' : '<p class="ptsline">אפשר לשנות את סוגי הזוגות ואת מספר הקלפים.</p>');
  dialog(h);
  $("#dlg").classList.add("win");
  showEndBar();
  if ($("#dClose")) { $("#dClose").onclick = function () { closeDlg(); showEndBar(); }; return; }
  $("#dAgain").onclick = function () { if (S.mode === "class") startGame(); else openRoundSetup(); };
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
function toMenu() { S.round = 1; S.total = 0; hideEndBar(); closeQR(); clearInterval(S.tick); S.tick = null; closeDlg(); netClose(); S.role = "local"; if (S.mode === "class") { S.players = []; } renderSetup(); show("setup"); }

/* ---------- removing a team: never touches the board; the next team takes the turn ---------- */
function removePlayerById(id) {
  if (S.role === "local" && S.players.length < 2) return false;
  var idx = S.players.findIndex(function (x) { return x.id === id; }); if (idx < 0) return false;
  var gone = S.players[idx], wasTurn = idx === S.turn;
  if (wasTurn && S.first !== null && !S.lock) { var fc = S.cards[S.first]; fc.up = false; if (fc.el) fc.el.classList.remove("up"); S.first = null; }
  S.players.splice(idx, 1);
  if (gone && gone.cid && gone.cid !== "local") netKick(gone.cid);
  if (idx < S.turn) S.turn--;
  if (S.turn >= S.players.length) S.turn = 0;
  renderScore(); sync();
  return true;
}
function confirmRemove(id) {
  var p = S.players.filter(function (x) { return x.id === id; })[0];
  if (!p || (S.role === "local" && S.players.length < 2)) return;
  if (S.role === "host") { dialog("<p>להוציא את <b>" + esc(p.name) + "</b> מהחדר? הקלפים לא ישתנו.</p><div class=\"acts\"><button class=\"btn\" id=\"dYes\">כן, להסיר</button><button class=\"btn sec\" id=\"dNo\">ביטול</button></div>"); $("#dYes").onclick = function () { closeDlg(); hostRemove(p.id); }; $("#dNo").onclick = closeDlg; return; }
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
  /* Balanced, full grids (no partial row). 1.1.5 (Amir): the SAME grid on every screen, phone or desktop, portrait or landscape:
     easy 4x3, medium 4x4, hard 6x4 (was: portrait phones flipped to easy 3x4, hard 4x6). */
  var PREF = { 12: [4, 3], 16: [4, 4], 20: [5, 4], 24: [6, 4] };
  /* Orientation still decides the card shape: landscape screens keep the wide v2 cards; portrait phones keep taller cards that fill the height
     (between square and 0.52 width:height). 1.1.5: on narrow portrait phones 6 columns make narrow cards, so they may get taller (down to 0.42)
     to keep words and definitions readable, never taller than the space allows. */
  var portrait = window.innerHeight > window.innerWidth * 1.05; S.port = portrait; S.shortLand = window.innerWidth > window.innerHeight && window.innerHeight <= 500;
  var AR = portrait ? null : 1.58;   /* v2 cards are wide (about 287x181 at 1920x1080) */
  var narrowPort = portrait && window.innerWidth <= 760;
  if (portrait && window.innerWidth <= 760 && n >= 24) gap = 5;   /* 1.1.5: 6 columns on a narrow phone need a little more width per card */
  function fit(cols, rows) {
    var w = (W - gap * (cols - 1)) / cols, h = (H - gap * (rows - 1)) / rows;
    if (AR) { if (w / h > AR) w = h * AR; else h = w / AR; }
    else if (narrowPort) { if (h > w * 1.08) h = w * 1.08; if (w > h * 1.15) w = h * 1.15; }   /* 1.1.6 (Amir): portrait phones get balanced, near-square cards like desktop, not tall strips */
    else { if (w / h > 1) w = h; else if (w / h < 0.52) h = w / 0.52; }
    return { w: Math.floor(w), h: Math.floor(h) };
  }
  var best = null, pref = PREF[n], c;
  /* 1.1.6: the chosen grid is never replaced by another shape (short landscape phones used to fall back to 8x3 / 4x6). */
  if (pref && pref[0] * pref[1] === n) { c = fit(pref[0], pref[1]); best = { cols: pref[0], rows: pref[1], w: c.w, h: c.h }; }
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
  S.cardW = best.w; S.cardH = best.h;
  S.cards.forEach(function (card) { fitCard(card); });
}
function fitCard(card) {
  {
    var el = card.el; if (!el || !S.cardW) return; el.style.width = S.cardW + "px"; el.style.height = S.cardH + "px";
    var txt = card.text || "?", L = txt.length, cw = S.cardW, ch = S.cardH, area = cw * ch * 0.62, mw = Math.max.apply(null, txt.split(/\s+/).map(function (x) { return x.length; }));
    var fs = Math.min(ch * 0.34, cw * 0.2, Math.sqrt(area / (L * 0.6 * 1.15)), cw * 0.84 / (mw * (card.lang === 'he' ? 0.6 : 0.56)), 60 * Math.max(1, Math.min(cw / 287, 1.3)));
    var fEl = el.querySelector(".front"); fEl.style.fontSize = Math.max(10, Math.floor(fs)) + "px";
    /* 1.1.5: narrow cards (6 columns on a portrait phone): a long single word (e.g. "accommodation") must stay inside the card.
       Shrink the font until the longest word fits (never below 7px) and keep multi-line text clear of the type tag at the bottom. */
    var wEl = fEl.querySelector(".word");
    if (wEl) wEl.lang = card.lang === "he" ? "he" : "en";
    if (wEl && S.port && cw <= 120) {
      var avail = wEl.clientWidth - 2, size = parseFloat(fEl.style.fontSize), guard = 0;
      while (size > 7 && wEl.scrollWidth > avail && guard++ < 12) { size -= 0.5; fEl.style.fontSize = size + "px"; }
      var tagEl = fEl.querySelector(".tag");
      guard = 0;
      while (tagEl && size > 7 && wEl.getBoundingClientRect().bottom > tagEl.getBoundingClientRect().top - 1 && guard++ < 12) { size -= 0.5; fEl.style.fontSize = size + "px"; }
    }
    /* 1.1.6: short landscape phones: low cards, keep the text / picture clear of the type tag at the bottom. */
    if (S.shortLand) {
      var tg = fEl.querySelector(".tag"), ct = wEl || fEl.querySelector(".pimg");
      if (tg && ct) {
        var sz = parseFloat(getComputedStyle(fEl).fontSize), g2 = 0;
        if (!wEl) fEl.style.setProperty("--picmax", "100%");
        while (g2++ < 14 && ct.getBoundingClientRect().bottom > tg.getBoundingClientRect().top - 1) {
          if (wEl) { if (sz <= 7) break; sz -= 0.5; fEl.style.fontSize = sz + "px"; }
          else { var pm = parseFloat(fEl.style.getPropertyValue("--picmax") || "100"); if (pm <= 55) break; fEl.style.setProperty("--picmax", (pm - 5) + "%"); fEl.querySelector(".pimg").style.maxHeight = (pm - 5) + "%"; }
        }
      }
    }
    el.style.setProperty("--u", (S.port && ch > cw ? Math.min(cw / 200, ch / 260) : Math.min(cw / 287, ch / 181)).toFixed(3));
  }
}

/* ---------- wiring ---------- */
function wire() {
  $("#oMode").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { S.mode = b.dataset.v; renderSetup(); } };
  $("#oType").onclick = function (e) { var b = e.target.closest(".chip"); if (b && !b.disabled) { var k = b.dataset.v, at = S.ptypes.indexOf(k); if (at >= 0) { if (S.ptypes.length > 1) S.ptypes.splice(at, 1); } else S.ptypes.push(k); renderSetup(); } };
  if ($("#oGrade")) $("#oGrade").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { EnglishiaGrade.set(b.dataset.g); renderSetup(); } };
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
  $("#cSpeak").onchange = function (e) { setSpeak(e.target.checked); renderChrome(); };
  $("#bSpeak").onclick = function () { setSpeak(!speakOn); renderChrome(); };
  $("#bStartSolo").onclick = function () { if (isNetMode(S.mode)) hostOpen(); else { S.role = "local"; startGame(); } };
  $("#bStart").onclick = function () { S.role = "local"; if (S.mode === "class") newPlayersFromSetup(); startGame(); };
  $("#board").onclick = function (e) {
    var el = e.target.closest(".card"); if (!el) return; var i = +el.dataset.i;
    if (S.role === "player" && S.mode !== "spec") { playerFlip(i); return; }
    if (S.role === "host" && !(S.mode === "room" && S.players[S.turn] && S.players[S.turn].cid === "local")) return;
    flip(i);
  };
  wireNet();
  $("#score").onclick = function (e) { var b = e.target.closest(".rx"); if (b) confirmRemove(+b.dataset.id); };
  $("#lvBtns").onclick = function (e) {
    var b = e.target.closest(".pill"); if (!b || b.dataset.v === S.level) return;
    function go() { S.level = b.dataset.v; startGame(); }
    if (inProgress()) confirmDlg("החלפת רמה תתחיל משחק חדש והקלפים יתחלפו. להמשיך?", go); else go();
  };
  $("#bNew").onclick = function () { if (S.role === "host" && S.mode === "spec") { specNewRound(); return; } if (inProgress()) confirmDlg("להתחיל משחק חדש? הקלפים והנקודות יתאפסו.", startGame); else startGame(); };
  $("#bMenu").onclick = function () {
    if (S.role === "player") { confirmDlg("לצאת מהחדר?", function () { playerLeave(); }); return; }
    if (S.role === "host") { confirmDlg("לסגור את החדר ולחזור לתפריט?", toMenu); return; }
    if (inProgress()) confirmDlg("לחזור לתפריט? המשחק הנוכחי יאבד.", toMenu); else toMenu();
  };
  $("#bPlayers").onclick = openPlayers;
  $("#bTimer").onclick = function () { S.timer = !S.timer; renderChrome(); };
  $("#bMute").onclick = function () { muted = !muted; try { localStorage.setItem("memgame.muted", muted ? "1" : "0"); } catch (e) {} renderChrome(); };
  window.addEventListener("resize", layout);
  if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe($("#boardWrap"));
  window.addEventListener("orientationchange", function () { setTimeout(layout, 200); });
}

/* ---------- 1.1.0 network modes: friends room, board + phones, each on their own (spectator) ---------- */
var NET = { code: "", h: null, n: null, pl: {}, kicked: {}, pid: 0, cid: "", nextPid: 1, beat: null, syncT: null, name: "", lastHost: 0, ping: null, joined: false, g: -1, hostSt: "", qrFor: "", repT: null, specT: null, overShown: -1, beatN: 0 };
function NET_SCREENS() {
  var engA = '<a class="btn btn-soft" href="../">' + IC.back + '<span>חזרה לאינגלישיה</span></a>';
  return '<section id="lobby" class="screen"><div class="setwrap"><div class="panel lobpanel">' +
    '<div class="sethead"><div class="hbtns"><button class="btn btn-soft" id="bLobBack">' + IC.back + '<span>חזרה</span></button><a class="btn btn-soft engback" href="../"><span translate="no">Englishia</span></a></div>' + LOGO + '</div>' +
    '<h1 class="lobtitle" id="lobTitle"></h1>' +
    '<div class="lobgrid"><div class="lobjoin"><p class="lobhint">סורקים את הקוד, או נכנסים לכתובת <b id="lobUrl" class="ltr"></b> ולוחצים על ״הצטרפות עם קוד״:</p>' +
    '<div class="bigcode ltr" id="lobCode"></div><div class="qr" id="lobQr"></div><p class="lobstat" id="lobStat"></p></div>' +
    '<div class="lobside"><h2 class="h2"><span class="n" id="lobCount">0</span>מחוברים</h2><div class="lobplayers" id="lobPlayers"></div>' +
    '<p class="sidehint" id="lobNote"></p><button class="btn btn-primary btn-xl" id="bLobStart"><span>התחלת המשחק</span>' + IC.back + '</button></div></div>' +
    '</div></div></section>' +
    '<section id="join" class="screen"><div class="setwrap"><div class="panel joinpanel">' +
    '<div class="sethead">' + engA + LOGO + '</div><h1 class="lobtitle">הצטרפות למשחק</h1>' +
    '<label class="fld"><span>קוד החדר</span><input id="jCode" class="ltr" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="12345"></label>' +
    '<label class="fld"><span>השם שלך</span><input id="jName" maxlength="18" placeholder="השם שלך"></label>' +
    '<button class="btn btn-primary btn-xl" id="bJoin"><span>הצטרפות</span>' + IC.back + '</button>' +
    '<p class="jstat" id="jStat" role="status"></p><button class="btn btn-soft" id="bJoinBack"><span>חזרה לתפריט</span></button>' +
    '</div></div></section>' +
    '<section id="wait" class="screen"><div class="setwrap"><div class="panel joinpanel">' +
    '<div class="sethead">' + engA + LOGO + '</div><h1 class="lobtitle" id="wTitle">מחוברים!</h1><p class="wmode" id="wMode"></p>' +
    '<div class="lobplayers" id="wPlayers"></div><p class="jstat" id="wStat">מחכים שהמשחק יתחיל…</p>' +
    '<button class="btn btn-soft" id="bWaitLeave"><span>יציאה מהחדר</span></button>' +
    '</div></div></section>' +
    '<div class="netbanner" id="netBanner" role="status"></div>';
}
function cleanName(s) { return String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 18); }
function defaultName() { try { var u = window.EnglishiaAuth && EnglishiaAuth.user; if (u) return cleanName(u.displayName || u.username); } catch (e) {} try { return cleanName(localStorage.getItem("memgame.name")); } catch (e2) { return ""; } }
function genCode() { return String(10000 + Math.floor(Math.random() * 90000)); }
function joinURL() { return location.origin + location.pathname + "?code=" + NET.code; }
function qrSvg(url) { try { var q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { return ""; } }
function banner(t) { var b = $("#netBanner"); if (!b) return; b.textContent = t || ""; b.classList.toggle("on", !!t); }
function netClose() {
  clearInterval(NET.beat); clearInterval(NET.ping); clearTimeout(NET.syncT); clearTimeout(NET.repT); clearTimeout(NET.specT);
  NET.beat = NET.ping = NET.syncT = NET.repT = NET.specT = null;
  try { NET.h && NET.h.close(); } catch (e) {} try { NET.n && NET.n.close(); } catch (e2) {}
  NET.h = NET.n = null; NET.joined = false; NET.pl = {}; banner("");
}
function netRecs() { return Object.keys(NET.pl).map(function (k) { return NET.pl[k]; }); }
function remoteCount() { return netRecs().filter(function (p) { return p.cid !== "local"; }).length; }

/* ---------- host (projector or room creator) ---------- */
function hostOpen() {
  if (!window.MemNet) { dialog('<p>רכיב החיבור לא נטען. נסו לרענן את הדף.</p><div class="acts"><button class="btn" id="dNo">סגירה</button></div>'); $("#dNo").onclick = closeDlg; return; }
  netClose(); closeDlg();
  S.role = "host"; S.phase = "lobby"; S.gen = 0; S.round = 1; S.total = 0; S.over = false; S.cards = []; S.players = []; S.turn = 0;
  NET.code = genCode(); NET.kicked = {}; NET.nextPid = 1; NET.qrFor = ""; NET.hostSt = "";
  if (S.mode === "room") {
    S.hostName = cleanName($("#hostName").value) || defaultName() || "מארח";
    var me = { id: 0, cid: "local", name: S.hostName, color: COLORS[0], score: 0, last: Date.now() };
    NET.pl.local = me; S.players.push(me);
  }
  NET.h = MemNet.host(NET.code, hostMsg, function (ev) { NET.hostSt = ev === "open" ? "open" : ev === "closed" ? "closed" : NET.hostSt; renderLobby(); });
  NET.beat = setInterval(hostBeat, 1000);
  renderLobby(); show("lobby");
}
function hostAdd(cid, name) {
  var list = netRecs(), n = list.length + 1;
  var rec = { id: NET.nextPid++, cid: cid, name: cleanName(name) || ("שחקן " + n), color: pickColor(list), score: 0, last: Date.now(), prog: null };
  NET.pl[cid] = rec;
  if (isTurnMode(S.mode)) S.players.push(rec);
  return rec;
}
function hostRemove(id) {
  var rec = netRecs().filter(function (p) { return p.id === id; })[0]; if (!rec || rec.cid === "local") return;
  if (isTurnMode(S.mode)) removePlayerById(id); else netKick(rec.cid);
  hostChanged();
}
function netKick(cid) {
  if (S.role !== "host") return;
  if (!NET.soft) NET.kicked[cid] = 1;
  try { NET.h && NET.h.send(cid, { t: "kick" }); } catch (e) {}
  delete NET.pl[cid];
}
function hostChanged() { if (S.phase === "lobby") renderLobby(); else if (S.mode === "spec") { renderSpec(); renderChrome(); specMaybeEnd(); } else renderScore(); sync(); }
function hostMsg(m, cid) {
  if (S.role !== "host" || !NET.h) return;
  if (NET.kicked[cid]) { NET.h.send(cid, { t: "kick" }); return; }
  var p = NET.pl[cid];
  if (p) { p.last = Date.now(); if (p.off) { p.off = false; hostChanged(); } }
  if (m.t === "hello") {
    var fresh = !p;
    if (!p) p = hostAdd(cid, m.name); else if (m.name) p.name = cleanName(m.name) || p.name;
    NET.h.send(cid, { t: "wel", pid: p.id, m: S.mode, code: NET.code });
    if (fresh) hostChanged(); else sync(true);
    sync(true);
  } else if (m.t === "flip") {
    if (S.phase === "play" && isTurnMode(S.mode) && p && S.players[S.turn] === p && m.g === S.gen) flip(+m.i);
  } else if (m.t === "pr") {
    if (p && S.mode === "spec" && m.g === S.gen && S.phase === "play") { p.prog = m; scheduleSpec(); specMaybeEnd(); }
  } else if (m.t === "bye") {
    if (p) { NET.soft = true; hostRemove(p.id); NET.soft = false; }
  }
}
function hostBeat() {
  if (S.role !== "host") return;
  var now = Date.now(), changed = false;
  netRecs().forEach(function (p) { if (p.cid === "local") return; var off = now - p.last > 10000; if (off !== !!p.off) { p.off = off; changed = true; } });
  if (changed) hostChanged();
  /* the player whose turn it is dropped off: the turn passes on (cards never change) */
  if (isTurnMode(S.mode) && S.phase === "play" && !S.over && !S.lock) {
    var cur = S.players[S.turn];
    if (cur && cur.off && S.players.some(function (x) { return !x.off; })) {
      if (S.first !== null) { var fc = S.cards[S.first]; fc.up = false; if (fc.el) fc.el.classList.remove("up"); S.first = null; }
      S.turn = (S.turn + 1) % S.players.length; renderScore(); sync();
    }
  }
  if (++NET.beatN % 3 === 0) sync(true);
}
function sync(now) {
  if (S.role !== "host" || !NET.h) return;
  if (NET.syncT) { if (!now) return; clearTimeout(NET.syncT); }
  NET.syncT = setTimeout(function () { NET.syncT = null; try { NET.h && NET.h.broadcast(stateMsg()); } catch (e) {} }, now ? 0 : 40);
}
function stateMsg() {
  var m = { t: "st", g: S.gen, m: S.mode, ph: S.phase, lv: S.level, mx: S.mixed ? 1 : 0, goal: $("#goal").textContent, tot: S.pairsTotal, n: S.cards.length };
  if (isTurnMode(S.mode)) {
    m.P = S.players.map(function (p) { return [p.id, p.name, p.color, p.score, p.off ? 1 : 0]; });
    m.tu = S.players[S.turn] ? S.players[S.turn].id : -1; m.mv = S.moves; m.ma = S.matched;
    m.c = S.phase === "lobby" ? [] : S.cards.map(function (c) { return c.done ? [c.text, c.lang, c.type, c.pic || "", c.owner || "#1FAE74"] : c.up ? [c.text, c.lang, c.type, c.pic || "", c.nope ? "n" : "u"] : 0; });
  } else {
    m.P = netRecs().map(function (p) { var g = p.prog || {}; return [p.id, p.name, p.color, g.sc || 0, g.ma || 0, g.fin ? 1 : 0, p.off ? 1 : 0, g.el || 0]; });
    m.d = S.phase === "lobby" ? [] : S.cards.map(function (c) { return [c.text, c.lang, c.type, c.pic || "", c.pair]; });
  }
  return m;
}
function renderLobby() {
  if (S.role !== "host" || !$("#lobby")) return;
  $("#lobTitle").textContent = MODES[S.mode].label;
  $("#lobCode").textContent = NET.code;
  $("#lobUrl").textContent = location.host + location.pathname;
  if (NET.qrFor !== NET.code) { $("#lobQr").innerHTML = qrSvg(joinURL()); NET.qrFor = NET.code; }
  $("#lobStat").textContent = NET.hostSt === "open" ? "החדר פתוח. אפשר להצטרף." : "מתחברים לשרת המשחק…";
  $("#lobStat").classList.toggle("ok", NET.hostSt === "open");
  var list = isTurnMode(S.mode) ? S.players : netRecs();
  $("#lobCount").textContent = list.filter(function (p) { return p.cid !== "local"; }).length;
  $("#lobPlayers").innerHTML = list.length ? list.map(function (p) {
    return '<span class="pchip' + (p.off ? " off" : "") + '" style="--pc:' + p.color + '"><span class="dot"></span><span class="nm">' + esc(p.name) + (p.cid === "local" ? " (את/ה)" : "") + "</span>" +
      (p.cid !== "local" ? '<button class="rx" data-id="' + p.id + '" aria-label="הסרת ' + esc(p.name) + '" title="הסרה">' + IC.x + "</button>" : "") + "</span>";
  }).join("") : '<p class="empty">עוד אין שחקנים. מחכים שיצטרפו…</p>';
  var need = 1, have = remoteCount();
  $("#bLobStart").disabled = have < need;
  $("#lobNote").textContent = S.mode === "board" ? "המקרן מציג את הלוח. בכל תור רק התלמיד שבתור הופך 2 קלפים מהטלפון." :
    S.mode === "spec" ? "כל תלמיד משחק על לוח משלו. המקרן מציג את המסכים של כולם בזמן אמת." : "משחקים בתורות. כל אחד הופך קלפים מהמכשיר שלו, וגם את/ה משתתף/ת.";
}
function hostQrDialog() {
  dialog('<h2>הצטרפות לחדר</h2><div class="bigcode ltr">' + NET.code + '</div><div class="qr qrd">' + qrSvg(joinURL()) + '</div><p class="ltr small">' + esc(joinURL()) + '</p><div class="acts"><button class="btn" id="dNo">סגירה</button></div>');
  $("#dNo").onclick = closeDlg;
}

/* ---------- host: each on their own (spectator view) ---------- */
function specFinished() { return netRecs().filter(function (p) { return p.prog && p.prog.fin; }).length; }
function specMaybeEnd() { if (S.mode === "spec" && S.role === "host" && S.phase === "play" && netRecs().length && specFinished() === netRecs().length) setTimeout(function () { if (S.phase === "play" && specFinished() === netRecs().length && netRecs().length) specEnd(); }, 1200); }
function specNewRound() { if (S.phase === "over" || S.over) { openRoundSetup(); return; } confirmDlg("סבב חדש? כל אחד יקבל לוח חדש והנקודות יתאפסו.", startGame); }
function specEnd() {
  S.phase = "over"; S.over = true; clearInterval(S.tick); S.tick = null; sync(true); renderSpec();
  var r = specRanking(), top = r[0];
  var h = '<img class="trophy" src="assets/v2/trophy.svg" alt=""><h2>התוצאות</h2>' +
    (top ? '<div class="wpill" style="--pc:' + top.color + '">המקום הראשון: ' + esc(top.name) + "</div>" : "") +
    '<ul class="res">' + r.map(function (p, i) { var g = p.prog || {}; var max = Math.max(1, (top && top.prog && top.prog.sc) || 1);
      return '<li class="' + (i === 0 ? "top" : "") + '" style="--pc:' + p.color + '"><span class="rk">' + (i + 1) + '</span><span class="dot"></span><span class="rn">' + esc(p.name) + '</span><span class="bar"><i style="width:' + Math.round((g.sc || 0) / max * 100) + '%"></i></span><span class="sc">' + (g.sc || 0) + " נק׳" + (g.fin ? "" : " (לא סיים)") + "</span></li>"; }).join("") + "</ul>" +
    totalsHtml() +
    '<div class="acts"><button class="btn btn-primary" id="dAgain">' + IC.restart + '<span>סיבוב חדש באותו חדר</span></button><button class="btn btn-soft" id="dMenu"><span>תפריט</span></button></div>' +
    '<p class="ptsline">אפשר לשנות את סוגי הזוגות ואת מספר הקלפים. הקוד נשאר, והשחקנים לא צריכים לסרוק שוב.</p>';
  snd.win(); dialog(h); $("#dlg").classList.add("win");
  $("#dAgain").onclick = function () { openRoundSetup(); }; $("#dMenu").onclick = toMenu;
}
function specRanking() { return netRecs().slice().sort(function (a, b) { var x = a.prog || {}, y = b.prog || {}; return (y.sc || 0) - (x.sc || 0) || (y.ma || 0) - (x.ma || 0) || (x.el || 1e9) - (y.el || 1e9); }); }
function scheduleSpec() { if (NET.specT) return; NET.specT = setTimeout(function () { NET.specT = null; renderSpec(); renderChrome(); }, 150); }
function renderSpec() {
  var grid = $("#specGrid"), wrap = $("#specWrap"); if (!grid || S.role !== "host" || S.mode !== "spec") return;
  var recs = netRecs(), n = S.cards.length, k = recs.length;
  if (!k) { grid.style.gridTemplateColumns = ""; grid.innerHTML = '<p class="empty">מחכים שתלמידים יצטרפו עם הקוד ' + NET.code + "…</p>"; return; }
  var pref = { 12: [4, 3], 16: [4, 4], 20: [5, 4], 24: [6, 4] }[n] || [4, Math.ceil(n / 4)];
  var W = wrap.clientWidth - 8, H = wrap.clientHeight - 8, gap = 14, best = null;
  for (var cols = 1; cols <= k; cols++) {
    var rows = Math.ceil(k / cols), tw = (W - gap * (cols - 1)) / cols, th = (H - gap * (rows - 1)) / rows;
    var w = Math.min(tw, th * 1.5);
    if (!best || w > best.w) best = { cols: cols, w: Math.floor(w), h: Math.floor(Math.min(th, tw / 1.5 + 0)) };
  }
  grid.style.gridTemplateColumns = "repeat(" + best.cols + "," + best.w + "px)";
  var cellW = (best.w - 16 - (pref[0] - 1) * 4) / pref[0], fs = Math.max(7, Math.min(18, cellW / 6.5));
  grid.innerHTML = recs.map(function (p) {
    var g = p.prog || {}, up = g.up || [], dn = g.dn || [];
    var cells = S.cards.map(function (c, i) {
      var st = dn.indexOf(i) >= 0 ? "done" : up.indexOf(i) >= 0 ? "up" : "";
      return '<span class="mc ' + st + '">' + (st ? (c.pic ? '<img src="assets/pictures/' + esc(c.pic) + '" alt="">' : '<i class="' + c.lang + '">' + esc(c.text) + "</i>") : "") + "</span>";
    }).join("");
    return '<div class="stile' + (g.fin ? " fin" : "") + (p.off ? " off" : "") + '" style="--pc:' + p.color + ';width:' + best.w + 'px;height:' + best.h + 'px">' +
      '<div class="sthead"><span class="dot"></span><span class="nm">' + esc(p.name) + '</span><span class="stp ltr">' + (g.sc || 0) + '</span><span class="sts ltr">' + (g.ma || 0) + "/" + (S.pairsTotal || 0) + "</span>" +
      (p.off ? '<span class="stoff">מנותק</span>' : g.fin ? '<span class="stfin">סיים</span>' : "") +
      '<button class="rx" data-id="' + p.id + '" aria-label="הסרת ' + esc(p.name) + '" title="הסרה">' + IC.x + "</button></div>" +
      '<div class="mini" style="grid-template-columns:repeat(' + pref[0] + ',1fr);font-size:' + fs.toFixed(1) + 'px">' + cells + "</div></div>";
  }).join("");
}

/* ---------- player (phone) ---------- */
function getCid() { var c = ""; try { c = sessionStorage.getItem("memgame.cid") || ""; } catch (e) {} if (!c) { c = "p-" + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem("memgame.cid", c); } catch (e2) {} } return c; }
function jstat(t, bad) { var e = $("#jStat"); if (e) { e.textContent = t; e.classList.toggle("bad", !!bad); } }
function playerJoin() {
  var code = ($("#jCode").value || "").replace(/\D/g, ""), name = cleanName($("#jName").value) || defaultName();
  if (!/^\d{5}$/.test(code)) { jstat("הקוד צריך להיות 5 ספרות.", true); return; }
  if (!name) { jstat("כתבו את השם שלכם.", true); $("#jName").focus(); return; }
  if (!window.MemNet) { jstat("רכיב החיבור לא נטען. נסו לרענן את הדף.", true); return; }
  try { localStorage.setItem("memgame.name", name); } catch (e) {}
  netClose(); closeDlg();
  NET.code = code; NET.name = name; NET.cid = getCid(); NET.pid = 0; NET.g = -1; NET.overShown = -1; NET.lastHost = 0;
  S.role = "player"; S.phase = ""; S.cards = []; S.players = [];
  jstat("מתחברים…");
  NET.n = MemNet.join(code, NET.cid, playerMsg, function (k) {
    if (k === "online") { hello(); if (!NET.joined) jstat("מחוברים לשרת. מחפשים את החדר…"); else banner(""); }
    else if (k === "noconn") { if (!NET.joined) jstat("אין חיבור לשרת המשחק כרגע. ממשיכים לנסות… כדאי לבדוק את האינטרנט.", true); else banner("אין חיבור. מנסים שוב…"); }
    else if (k === "noroom") { if (!NET.joined) jstat("לא נמצא חדר פתוח עם הקוד " + code + ". בדקו את הקוד, או בקשו מהמורה לפתוח את החדר.", true); }
    else if (k === "lost") { if (NET.joined) banner("החיבור נפל. מתחברים מחדש…"); }
  });
  NET.ping = setInterval(function () {
    if (!NET.n) return;
    if (!NET.joined) hello(); else { NET.n.send({ t: "ping" }); if (S.mode === "spec") specReport(true); }
    if (NET.joined && NET.lastHost && Date.now() - NET.lastHost > 12000) banner("אין קשר עם החדר. מתחברים מחדש…");
  }, 3000);
}
function hello() { if (NET.n) NET.n.send({ t: "hello", name: NET.name }); }
function playerLeave() { try { NET.n && NET.n.send({ t: "bye" }); } catch (e) {} var code = NET.code; setTimeout(function () { netClose(); }, 150); S.role = "local"; S.over = true; clearInterval(S.tick); closeDlg(); $("#jCode").value = code; jstat(""); show("join"); }
function playerMsg(m) {
  if (S.role !== "player") return;
  NET.lastHost = Date.now(); banner("");
  if (m.t === "wel") { var first = !NET.joined; NET.joined = true; NET.pid = m.pid; S.mode = m.m; if (first) { jstat(""); hello(); } return; }
  if (m.t === "kick") { netClose(); S.role = "local"; closeDlg(); show("join"); jstat("הוצאת מהחדר על ידי המארח.", true); return; }
  if (m.t !== "st" || !NET.joined) return;
  S.mode = m.m; S.level = m.lv; S.mixed = !!m.mx;
  if (m.ph === "lobby") { S.phase = "lobby"; renderWait(m); show("wait"); return; }
  if (m.ph === "next") { S.phase = "next"; hideEndBar(); renderWait(m); $("#wStat").textContent = "מחכים למארח... הסבב הבא יתחיל מיד, בלי לסרוק שוב."; show("wait"); return; }
  if (m.m === "spec") applySpecState(m); else applyTurnState(m);
}
function renderWait(m) {
  $("#wTitle").textContent = "שלום " + NET.name + "!";
  $("#wMode").textContent = MODES[m.m].label + " · חדר " + NET.code;
  $("#wPlayers").innerHTML = (m.P || []).map(function (p) { return '<span class="pchip' + (p[0] === NET.pid ? " me" : "") + '" style="--pc:' + p[2] + '"><span class="dot"></span><span class="nm">' + esc(p[1]) + "</span></span>"; }).join("");
  $("#wStat").textContent = "מחכים שהמשחק יתחיל…";
}
function placeholderDeck(n) { var a = []; for (var i = 0; i < n; i++) a.push({ text: "", lang: "en", type: "tr" }); return a; }
function setFace(c) {
  var f = c.el.querySelector(".front");
  f.className = "side front " + c.lang + (c.pic ? " pic" : "");
  f.innerHTML = (c.pic ? '<img class="pimg" src="assets/pictures/' + esc(c.pic) + '" alt="">' : '<span class="word">' + esc(c.text) + "</span>") + (S.mixed ? '<span class="tag">' + TAG[c.type] + "</span>" : "");
  fitCard(c);
}
function applyTurnState(m) {
  var fresh = m.g !== NET.g || S.cards.length !== m.n;
  if (fresh) {
    NET.g = m.g; S.cards = placeholderDeck(m.n); S.over = false; NET.overShown = -1;
    closeDlg(); show("game"); renderBoard(); layout();
  } else if (!$("#game").classList.contains("on")) { show("game"); layout(); }
  S.phase = m.ph;
  S.players = (m.P || []).map(function (p) { return { id: p[0], name: p[1], color: p[2], score: p[3], off: !!p[4] }; });
  S.turn = Math.max(0, S.players.findIndex(function (p) { return p.id === m.tu; }));
  var prevMatched = S.matched; S.moves = m.mv; S.matched = m.ma; S.pairsTotal = m.tot;
  var newUp = 0, newNope = 0;
  (m.c || []).forEach(function (v, i) {
    var c = S.cards[i]; if (!c || !c.el) return;
    var key = JSON.stringify(v); if (c._k === key) return; c._k = key;
    if (!v) { c.up = c.done = false; c.el.classList.remove("up", "done", "nope", "solo-found"); return; }
    if (c.text !== v[0] || c.pic !== (v[3] || undefined)) { c.text = v[0]; c.lang = v[1]; c.type = v[2]; c.pic = v[3] || undefined; setFace(c); }
    if (v[4] === "u" || v[4] === "n") { if (!c.up) { newUp++; var me0 = S.players.filter(function (p) { return p.id === m.tu; })[0]; if (me0 && me0.id === NET.pid && !fresh) speakCard(c); } c.up = true; c.el.classList.add("up"); if (v[4] === "n" && !c.el.classList.contains("nope")) { newNope++; c.el.classList.add("nope"); } }
    else { c.up = false; c.done = true; c.el.classList.remove("up", "nope"); c.el.classList.add("done"); c.el.style.setProperty("--pc", v[4]); }
  });
  if (!fresh) { if (S.matched > prevMatched) snd.match(); else if (newNope) snd.miss(); else if (newUp) snd.flip(); }
  var cur = S.players[S.turn], mine = cur && cur.id === NET.pid && m.ph === "play";
  $("#goal").textContent = m.ph === "over" ? "המשחק נגמר!" : mine ? "התור שלך! הפכו 2 קלפים." : cur ? "התור של " + cur.name + ". " + (m.goal || "") : (m.goal || "");
  $("#game").classList.toggle("myturn", !!mine);
  renderChrome();
  if (m.ph === "over" && NET.overShown !== m.g) { NET.overShown = m.g; setTimeout(function () { playerTurnResult(); }, 700); }
}
function playerTurnResult() {
  var sorted = S.players.slice().sort(function (a, b) { return b.score - a.score; }), top = sorted.length ? sorted[0].score : 0, max = Math.max(1, top);
  var me = sorted.findIndex(function (p) { return p.id === NET.pid; });
  var winners = sorted.filter(function (p) { return p.score === top; });
  var h = '<img class="trophy" src="assets/v2/trophy.svg" alt=""><h2>' + (winners.some(function (p) { return p.id === NET.pid; }) ? "ניצחת!" : "כל הכבוד!") + "</h2>" +
    (winners.length ? '<div class="wpill" style="--pc:' + winners[0].color + '">' + (winners.length === 1 ? "הזוכה: " + esc(winners[0].name) : "תיקו: " + winners.map(function (p) { return esc(p.name); }).join(" ו")) + "</div>" : "") +
    (me >= 0 ? '<p class="wsub">המקום שלך: ' + (me + 1) + " מתוך " + sorted.length + "</p>" : "") +
    '<ul class="res">' + sorted.map(function (p, i) { return '<li class="' + (p.score === top ? "top" : "") + '" style="--pc:' + p.color + '"><span class="rk">' + (i + 1) + '</span><span class="dot"></span><span class="rn">' + esc(p.name) + '</span><span class="bar"><i style="width:' + Math.round(p.score / max * 100) + '%"></i></span><span class="sc">' + p.score + " זוגות</span></li>"; }).join("") + "</ul>" +
    '<div class="acts"><button class="btn btn-soft" id="dClose"><span>סגירה</span></button></div><p class="ptsline">מחכים למארח... הסבב הבא יתחיל באותו חדר, בלי לסרוק שוב.</p>';
  snd.win(); dialog(h); $("#dlg").classList.add("win"); $("#dClose").onclick = function () { closeDlg(); showEndBar(); }; showEndBar();
}
function applySpecState(m) {
  if (m.ph === "over" && NET.g !== m.g) { renderWait(m); $("#wStat").textContent = "הסבב הזה נגמר. מחכים לסבב הבא…"; show("wait"); return; }
  if (m.ph === "play" && m.g !== NET.g && m.d && m.d.length) {
    NET.g = m.g; NET.overShown = -1;
    S.cards = m.d.map(function (v) { return { text: v[0], lang: v[1], type: v[2], pic: v[3] || undefined, pair: v[4] }; });
    S.pairsTotal = S.cards.length / 2; S.matched = 0; S.moves = 0; S.first = null; S.lock = false; S.points = 0; S.streak = 0;
    S.elapsed = 0; S.t0 = 0; S.over = false; S.started = false; clearInterval(S.tick); S.tick = null;
    closeDlg(); show("game"); $("#goal").textContent = (m.goal || "") + " כל אחד משחק לבד.";
    renderBoard(); renderChrome(); layout(); specReport(true);
  }
  S.phase = m.ph;
  if (m.ph === "over" && NET.overShown !== m.g) {
    NET.overShown = m.g; S.over = true; clearInterval(S.tick);
    var r = (m.P || []).slice().sort(function (a, b) { return b[3] - a[3] || b[4] - a[4] || (a[7] || 1e9) - (b[7] || 1e9); });
    var me = r.findIndex(function (p) { return p[0] === NET.pid; });
    var h = '<img class="trophy" src="assets/v2/trophy.svg" alt=""><h2>התוצאות</h2>' +
      (me >= 0 ? '<div class="wpill" style="--pc:' + r[me][2] + '">המקום שלך: ' + (me + 1) + " מתוך " + r.length + "</div>" : "") +
      '<ul class="res">' + r.slice(0, 10).map(function (p, i) { return '<li class="' + (i === 0 ? "top" : "") + (p[0] === NET.pid ? " me" : "") + '" style="--pc:' + p[2] + '"><span class="rk">' + (i + 1) + '</span><span class="dot"></span><span class="rn">' + esc(p[1]) + '</span><span class="sc">' + p[3] + " נק׳</span></li>"; }).join("") + "</ul>" +
      '<div class="acts"><button class="btn btn-soft" id="dClose"><span>סגירה</span></button></div><p class="ptsline">מחכים למארח... הסבב הבא יתחיל באותו חדר, בלי לסרוק שוב.</p>';
    dialog(h); $("#dlg").classList.add("win"); $("#dClose").onclick = function () { closeDlg(); showEndBar(); }; showEndBar();
  }
}
function specReport(now) {
  if (S.role !== "player" || S.mode !== "spec" || !NET.n || NET.g < 0) return;
  if (NET.repT) { if (!now) return; clearTimeout(NET.repT); }
  NET.repT = setTimeout(function () {
    NET.repT = null; if (!NET.n) return;
    var up = [], dn = [];
    S.cards.forEach(function (c, i) { if (c.done) dn.push(i); else if (c.up) up.push(i); });
    NET.n.send({ t: "pr", g: NET.g, up: up, dn: dn, mv: S.moves, ma: S.matched, sc: S.points, el: S.started ? Math.floor(((S.over ? S.t0 + S.elapsed * 1000 : Date.now()) - S.t0) / 1000) : 0, fin: S.over && S.matched === S.pairsTotal ? 1 : 0 });
  }, now ? 0 : 120);
}
function playerFlip(i) {
  var c = S.cards[i], cur = S.players[S.turn];
  if (S.phase !== "play" || !c || c.up || c.done || !cur || cur.id !== NET.pid || !NET.n) return;
  NET.n.send({ t: "flip", i: i, g: NET.g });
}
function openJoin(code) {
  if (code) $("#jCode").value = code;
  $("#jName").value = $("#jName").value || defaultName(); jstat(""); show("join");
  setTimeout(function () { (code ? $("#jName") : $("#jCode")).focus(); }, 50);
}
/* 1.1.1: a student who is not logged in sees the shared login screen first, which has no code entry for this game.
   Add our own "join with code" box there (login-gate.js itself is not changed). Submitting opens the join screen. */
function gateJoinBox() {
  var gate = document.getElementById("eng-login-gate"), box = gate && gate.querySelector(".lg-box");
  if (!box || box.querySelector("#mgGateJoin")) return;
  var d = document.createElement("div");
  d.id = "mgGateJoin"; d.className = "mggate";
  d.innerHTML = '<h3><span class="jb-hash" aria-hidden="true">#</span> יש לכם קוד מחבר או מהמורה?</h3>' +
    '<p>אפשר להצטרף לחדר בלי חשבון.</p>' +
    '<input id="mgGateCode" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" dir="ltr" placeholder="12345" aria-label="קוד החדר">' +
    '<button type="button" id="mgGateGo">הצטרפות עם קוד</button><p class="mggate-msg" id="mgGateMsg" role="status"></p>';
  /* Right under the title, so it is seen without scrolling (on a 1366x768 laptop the bottom of the login box is below the fold). */
  var hint = box.querySelector(".lg-hint");
  if (hint) box.insertBefore(d, hint.nextSibling); else box.insertBefore(d, box.firstChild);
  var inp = d.querySelector("#mgGateCode");
  function go() {
    var c = String(inp.value || "").replace(/\D/g, "");
    if (!/^\d{5}$/.test(c)) { d.querySelector("#mgGateMsg").textContent = "הקוד הוא 5 ספרות."; inp.focus(); return; }
    /* ?code= is the invite link the login screen lets through, so the join screen opens with the code filled in. */
    location.assign(location.pathname + "?code=" + c + (/[?&]debug=1/.test(location.search) ? "&debug=1" : ""));
  }
  d.querySelector("#mgGateGo").onclick = go;
  inp.oninput = function () { inp.value = inp.value.replace(/\D/g, "").slice(0, 5); };
  inp.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } };
}
function gateJoinWatch() {
  gateJoinBox();
  try { new MutationObserver(gateJoinBox).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
}

/* ---------- 1.1.2: new round in the same room (host changes categories / level, players stay connected) ---------- */
var TG112 = { tr: "מילה ותרגום", pic: "תמונה ומילה", syn: "מילים נרדפות", ant: "מילים הפוכות", def: "מילה והגדרה" };
function addTotals() {
  if (S.role === "host") {
    if (isTurnMode(S.mode)) S.players.forEach(function (p) { p.total = (p.total || 0) + (p.score || 0); });
    else netRecs().forEach(function (p) { p.total = (p.total || 0) + ((p.prog && p.prog.sc) || 0); });
  } else if (S.mode === "solo") S.total = (S.total || 0) + (S.points || 0);
  S.round = (S.round || 1) + 1;
}
function totalsHtml() {
  if ((S.round || 1) < 2) return "";
  var list;
  if (isTurnMode(S.mode)) list = S.players.map(function (p) { return { name: p.name, color: p.color, t: (p.total || 0) + (p.score || 0), u: " זוגות" }; });
  else if (S.mode === "spec" && S.role === "host") list = netRecs().map(function (p) { return { name: p.name, color: p.color, t: (p.total || 0) + ((p.prog && p.prog.sc) || 0), u: " נק׳" }; });
  else return "";
  list.sort(function (a, b) { return b.t - a.t; });
  return '<p class="totline">סך הכול אחרי ' + S.round + ' סבבים: ' + list.map(function (p) { return '<span class="totchip" style="--pc:' + p.color + '"><span class="totdot"></span>' + esc(p.name) + " " + p.t + p.u + "</span>"; }).join("") + "</p>";
}
function showEndBar() {
  var b = $("#endBar"); if (!b) return;
  var ended = S.role === "player" ? S.phase === "over" : !!S.over;
  var on = ended && $("#game").classList.contains("on") && S.mode !== "class";
  if (S.role === "player" && S.phase !== "over") on = false;
  b.classList.toggle("hide", !on);
  document.body.classList.toggle("endbar-on", on);
  if (!on) return;
  var host = S.role !== "player";
  $("#endBarTxt").textContent = host ? "הסבב נגמר." : "הסבב נגמר. מחכים למארח...";
  $("#endBarBtn").classList.toggle("hide", !host);
  $("#endBarBtn span").textContent = S.role === "host" ? "סיבוב חדש באותו חדר" : "משחק חדש";
  $("#endBarRes").classList.remove("hide");
}
function hideEndBar() { var b = $("#endBar"); if (b) b.classList.add("hide"); document.body.classList.remove("endbar-on"); }
function openRoundSetup() {
  var host = S.role === "host";
  if (host) { S.phase = "next"; sync(true); }
  var types = ["tr", "pic", "syn", "ant", "def"].filter(function (k) { return k !== "pic" || PICTURE_MODE_ENABLED; });
  var h = '<h2>' + (host ? "סיבוב חדש באותו חדר" : "משחק חדש") + '</h2>' +
    (host ? '<p class="rnote">קוד החדר נשאר <b class="ltr">' + NET.code + '</b>, והשחקנים נשארים מחוברים. לא צריך לסרוק שוב.</p>' : "") +
    '<h3 class="rh">סוגי זוגות <small>(אפשר לבחור כמה)</small></h3><div class="opts types rtypes" id="rType">' +
    types.map(function (k) { var ok = typeAvailable(k); return '<button type="button" class="chip" data-v="' + k + '"' + (ok ? "" : " disabled") + '><span class="box">' + IC.check + '</span><span>' + TYPES[k].label + '</span></button>'; }).join("") + "</div>" +
    '<h3 class="rh">רמה ומספר קלפים</h3><div class="opts levels rlevels" id="rLevel">' +
    ["easy", "medium", "hard"].map(function (k) { return '<button type="button" class="opt" data-v="' + k + '"><b>' + LV[k].label + '</b><small>' + (LV[k].pairs * 2) + ' קלפים</small></button>'; }).join("") + "</div>" +
    '<p class="tnote" id="rNote"></p>' +
    '<div class="acts"><button class="btn btn-primary btn-xl" id="rGo">' + IC.restart + '<span>' + (host ? "התחלת סבב חדש" : "התחלת משחק חדש") + '</span></button>' +
    '<button class="btn btn-soft" id="rBack"><span>חזרה לתוצאות</span></button></div>';
  dialog(h);
  function paint() {
    [].forEach.call($("#rType").children, function (b) { var on = S.ptypes.indexOf(b.dataset.v) >= 0; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    [].forEach.call($("#rLevel").children, function (b) { b.classList.toggle("on", b.dataset.v === S.level); });
    var pool = S.ptypes.reduce(function (a, t) { return a + poolOf(t, S.level).length; }, 0);
    $("#rNote").textContent = pool < LV[S.level].pairs ? "בסוגים שנבחרו יש " + pool + " זוגות, ולכן הלוח יכלול " + pool + " זוגות." : "";
  }
  $("#rType").onclick = function (e) { var b = e.target.closest(".chip"); if (b && !b.disabled) { var k = b.dataset.v, at = S.ptypes.indexOf(k); if (at >= 0) { if (S.ptypes.length > 1) S.ptypes.splice(at, 1); } else S.ptypes.push(k); paint(); renderSetup(); } };
  $("#rLevel").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { S.level = b.dataset.v; paint(); renderSetup(); } };
  $("#rGo").onclick = function () { addTotals(); startGame(); };
  $("#rBack").onclick = function () { if (S.mode === "spec" && host) specEnd(); else showWin(); };
  paint();
}
/* QR lightbox, same pattern as Word Race / Word Blast: click anywhere, Esc or X closes */
function openQR() {
  if (!NET.code) return;
  closeQR();
  var el = document.createElement("div");
  el.id = "qrlb"; el.className = "qrlb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "קוד QR להצטרפות");
  el.innerHTML = '<div class="qrlb-card"><button type="button" class="qrlb-x" id="qrlbX" aria-label="סגירה" title="סגירה">&times;</button>' +
    '<div class="qrlb-qr">' + qrSvg(joinURL()) + '</div><div class="qrlb-l">קוד החדר</div>' +
    '<div class="qrlb-code ltr" translate="no">' + esc(NET.code) + '</div>' +
    '<div class="qrlb-url ltr" translate="no">' + esc(location.host + location.pathname) + '</div>' +
    '<div class="qrlb-hint">לחצו בכל מקום כדי לסגור</div></div>';
  el.onclick = closeQR;
  document.body.appendChild(el);
  try { $("#qrlbX").focus({ preventScroll: true }); } catch (e) {}
}
function closeQR() { var el = $("#qrlb"); if (el) el.remove(); }
function wireNet() {
  $("#bJoinOpen").onclick = function () { openJoin(); };
  $("#bJoin").onclick = playerJoin;
  $("#jCode").onkeydown = $("#jName").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); playerJoin(); } };
  $("#bJoinBack").onclick = function () { netClose(); S.role = "local"; renderSetup(); show("setup"); };
  $("#bWaitLeave").onclick = function () { playerLeave(); };
  $("#bLobBack").onclick = function () { if (remoteCount()) confirmDlg("לסגור את החדר? השחקנים ינותקו.", toMenu); else toMenu(); };
  $("#bLobStart").onclick = function () { if (remoteCount() < 1) return; startGame(); };
  $("#lobPlayers").onclick = function (e) { var b = e.target.closest(".rx"); if (b) confirmRemove(+b.dataset.id); };
  $("#specGrid").onclick = function (e) { var b = e.target.closest(".rx"); if (b) confirmRemove(+b.dataset.id); };
  $("#stCode").onclick = openQR;
  $("#lobQr").onclick = openQR; $("#lobQr").setAttribute("title", "להגדלת ה-QR"); $("#lobQr").setAttribute("role", "button");
  $("#endBarBtn").onclick = openRoundSetup;
  $("#endBarRes").onclick = function () { if (S.mode === "spec" && S.role === "host") specEnd(); else if (S.role === "player" && S.mode !== "spec") playerTurnResult(); else showWin(); };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeQR(); });
  $("#bEnd").onclick = function () { if (S.phase === "play") confirmDlg("לסיים את הסבב ולהציג תוצאות?", specEnd); };
  window.addEventListener("resize", function () { if (S.role === "host" && S.mode === "spec") scheduleSpec(); });
  window.addEventListener("pagehide", function () { try { if (S.role === "player" && NET.n) NET.n.send({ t: "bye" }); } catch (e) {} });
}
function netBoot() {
  var code = (new URLSearchParams(location.search).get("code") || "").replace(/\D/g, "");
  if (/^\d{5}$/.test(code)) { $("#jCode").value = code; $("#jName").value = defaultName(); show("join"); setTimeout(function () { if (!$("#jName").value) $("#jName").value = defaultName(); }, 1500); }
}

build(); wire(); addSetupDefaults(); renderSetup(); show("setup"); netBoot(); gateJoinWatch();
try {
  fetch("assets/pictures/manifest.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
    if (PICTURE_MODE_ENABLED && m && m.length >= 6) { PIC = m; renderTypes(); renderSetup(); }
  }).catch(function () {});
} catch (e) {}
if (/[?&]debug=1/.test(location.search)) window.__mem = { S: S, flip: flip, layout: layout, NET: NET, speakCard: speakCard };
})();
