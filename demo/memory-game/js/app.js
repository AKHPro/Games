/* Memory Game (זיכרון באנגלית) 1.0.0 - Englishia demo. Pairs of cards: word + Hebrew meaning, synonyms, opposites, definitions. */
(function () {
"use strict";
var VERSION = "1.0.0";
var COLORS = ["#e8453c", "#2f6fed", "#1f9d55", "#c97a00"];
var MAXP = 4;
var LV = {
  easy:   { label: "קל",     pairs: 6,  desc: "6 זוגות: מילה ותרגום",           quota: { tr: 6 } },
  medium: { label: "בינוני", pairs: 8,  desc: "8 זוגות: תרגום ומילים נרדפות",    quota: { tr: 6, syn: 2 } },
  hard:   { label: "קשה",    pairs: 12, desc: "12 זוגות: גם הפכים והגדרות",      quota: { tr: 5, syn: 3, ant: 2, def: 2 } }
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
    if (ac.state === "suspended") ac.resume();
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
  mode: "class", level: "easy", nPlayers: 2, names: ["", "", "", ""], timer: false,
  players: [], turn: 0, nextId: 1,
  cards: [], first: null, lock: false, moves: 0, matched: 0, pairsTotal: 0,
  t0: 0, elapsed: 0, tick: null, over: false, started: false
};
var app = $("#app");

function build() {
  app.innerHTML =
    '<section id="setup" class="screen"><div class="setwrap">' +
    '<div style="text-align:start"><a class="pill" href="../" id="bBackS"><span class="fred" translate="no">Englishia</span><span>חזרה לאינגלישיה</span></a></div>' +
    '<h1>זיכרון באנגלית</h1><p class="sub">מוצאים זוגות: מילה ותרגום, מילים נרדפות, הפכים והגדרות</p>' +
    '<div class="setrow"><h2>איך משחקים?</h2><div class="opts" id="oMode">' +
    '<button class="opt" data-v="class">הצגה על הלוח<small>1 עד 4 קבוצות, תור אחרי תור</small></button>' +
    '<button class="opt" data-v="solo">שחקן יחיד<small>לבד, עם ספירת צעדים וזמן</small></button></div></div>' +
    '<div class="setrow"><h2>רמה</h2><div class="opts" id="oLevel"></div></div>' +
    '<div class="setrow" id="rowPlayers"><h2>כמה קבוצות או שחקנים?</h2><div class="opts" id="oN">' +
    [1, 2, 3, 4].map(function (n) { return '<button class="opt" data-v="' + n + '" style="flex:1 1 80px">' + n + '</button>'; }).join("") +
    '</div><div class="names" id="names"></div></div>' +
    '<div class="setrow"><label class="chk"><input type="checkbox" id="cTimer"><span>להציג שעון בזמן המשחק</span></label></div>' +
    '<div class="startrow"><button class="btn" id="bStart">התחלת משחק</button></div>' +
    '</div></section>' +

    '<section id="game" class="screen">' +
    '<div class="top"><div class="tA"><a class="pill" href="../" id="bBack"><span class="fred" translate="no">Englishia</span><span class="bk">חזרה</span></a>' +
    '<span class="ttl">זיכרון באנגלית</span>' +
    '<div class="lv" id="lvBtns"></div></div><div class="tB">' +
    '<button class="pill" id="bPlayers">קבוצות</button>' +
    '<button class="pill" id="bTimer">שעון</button>' +
    '<button class="pill" id="bMute">צליל</button>' +
    '<button class="pill" id="bNew">משחק חדש</button>' +
    '<button class="pill" id="bMenu">תפריט</button></div></div>' +
    '<div class="stats"><span class="stat">צעדים: <b id="sMoves">0</b></span><span class="stat">זוגות: <b id="sPairs">0</b></span>' +
    '<span class="stat" id="stTime">זמן: <b id="sTime">0:00</b></span><span class="stat" id="stBest">שיא: <b id="sBest">-</b></span>' +
    '<span class="goal" id="goal"></span></div>' +
    '<div class="score" id="score"></div>' +
    '<div id="boardWrap"><div id="board"></div></div>' +
    '<div class="foot">© 2026 Amir · Englishia · All rights reserved · Memory Game Demo version ' + VERSION + '<br>© 2026 אמיר · אינגלישיה · כל הזכויות שמורות · גרסת דמו ' + VERSION + '</div>' +
    '</section>' +
    '<div class="ov" id="ov"><div class="dlg" id="dlg"></div></div>';
  $("#oLevel").innerHTML = ["easy", "medium", "hard"].map(function (k) { return '<button class="opt" data-v="' + k + '">' + LV[k].label + '<small>' + LV[k].desc + '</small></button>'; }).join("");
  $("#lvBtns").innerHTML = ["easy", "medium", "hard"].map(function (k) { return '<button class="pill" data-v="' + k + '">' + LV[k].label + '</button>'; }).join("");
}

/* ---------- setup screen ---------- */
function renderSetup() {
  [].forEach.call($("#oMode").children, function (b) { b.classList.toggle("on", b.dataset.v === S.mode); });
  [].forEach.call($("#oLevel").children, function (b) { b.classList.toggle("on", b.dataset.v === S.level); });
  [].forEach.call($("#oN").children, function (b) { b.classList.toggle("on", +b.dataset.v === S.nPlayers); });
  $("#rowPlayers").classList.toggle("hide", S.mode !== "class");
  $("#cTimer").checked = S.timer;
  var h = "";
  for (var i = 0; i < S.nPlayers; i++) {
    h += '<label style="--pc:' + COLORS[i] + '"><span class="dot"></span><input data-i="' + i + '" maxlength="18" placeholder="קבוצה ' + (i + 1) + '" value="' + esc(S.names[i]) + '" aria-label="שם קבוצה ' + (i + 1) + '"></label>';
  }
  $("#names").innerHTML = h;
}
function show(id) { [].forEach.call(document.querySelectorAll(".screen"), function (s) { s.classList.toggle("on", s.id === id); }); }

/* ---------- deck ---------- */
function buildDeck(level) {
  var bank = window.MEM_BANK[level], quota = LV[level].quota, used = {}, pairs = [];
  function key(s) { return String(s).toLowerCase(); }
  function take(type, n) {
    var c = 0, pool = shuffle(bank[type] || []);
    for (var i = 0; i < pool.length && c < n; i++) {
      var p = pool[i];
      if (used[key(p[0])] || used[key(p[1])]) continue;
      used[key(p[0])] = used[key(p[1])] = 1; pairs.push({ type: type, a: p[0], b: p[1] }); c++;
    }
  }
  Object.keys(quota).forEach(function (t) { take(t, quota[t]); });
  var types = Object.keys(bank), g = 0;
  while (pairs.length < LV[level].pairs && g++ < 20) take(types[g % types.length], LV[level].pairs - pairs.length);
  var cards = [];
  pairs.forEach(function (p, i) {
    var tr = p.type === "tr";
    cards.push({ pair: i, text: p.a, lang: "en" });
    cards.push({ pair: i, text: p.b, lang: tr ? "he" : "en" });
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
  $("#goal").textContent = GOAL[S.level];
  renderBoard(); renderChrome(); layout();
}
function newPlayersFromSetup() {
  S.players = []; S.nextId = 1;
  for (var i = 0; i < S.nPlayers; i++) S.players.push({ id: S.nextId++, name: (S.names[i] || "").trim() || ("קבוצה " + (i + 1)), score: 0, color: COLORS[i] });
  S.turn = 0;
}
function renderBoard() {
  var b = $("#board"); b.innerHTML = "";
  S.cards.forEach(function (c, i) {
    var el = document.createElement("button");
    el.className = "card"; el.dataset.i = i; el.setAttribute("aria-label", "קלף " + (i + 1));
    el.innerHTML = '<span class="inner"><span class="side back">?</span><span class="side front ' + c.lang + '"><span>' + esc(c.text) + '</span></span></span>';
    b.appendChild(el); c.el = el;
  });
}
function renderChrome() {
  var cls = S.mode === "class";
  [].forEach.call($("#lvBtns").children, function (b) { b.classList.toggle("on", b.dataset.v === S.level); });
  $("#bPlayers").classList.toggle("hide", !cls);
  $("#bPlayers").textContent = "קבוצות";
  $("#bTimer").classList.toggle("hide", !cls);
  $("#bTimer").classList.toggle("on", S.timer);
  $("#bMute").textContent = muted ? "צליל כבוי" : "צליל";
  $("#stTime").classList.toggle("hide", !(S.mode === "solo" || S.timer));
  $("#stBest").classList.toggle("hide", S.mode !== "solo");
  $("#score").classList.toggle("hide", !cls);
  $("#sMoves").textContent = S.moves;
  $("#sPairs").textContent = S.matched + " / " + S.pairsTotal;
  $("#sTime").textContent = fmt(S.elapsed);
  if (S.mode === "solo") { var b = getBest(S.level); $("#sBest").textContent = b ? b.moves + " צעדים, " + fmt(b.time) : "-"; }
  renderScore();
}
function renderScore() {
  if (S.mode !== "class") return;
  $("#score").innerHTML = S.players.map(function (p, i) {
    return '<div class="chip' + (i === S.turn ? " now" : "") + '" style="--pc:' + p.color + '"><span class="dot"></span><span class="nm">' + esc(p.name) + '</span><span class="sc">' + p.score + '</span><span class="turn">התור</span></div>';
  }).join("");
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
      [a, b].forEach(function (x) { x.done = true; x.el.classList.add("done"); x.el.classList.remove("up"); if (owner) x.el.style.setProperty("--pc", owner.color); });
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
  var h;
  if (S.mode === "class") {
    var sorted = S.players.slice().sort(function (a, b) { return b.score - a.score; });
    var top = sorted[0].score, winners = sorted.filter(function (p) { return p.score === top; });
    h = "<h2>" + (winners.length === 1 ? "הזוכה: " + esc(winners[0].name) : "תיקו!") + "</h2>" +
      (winners.length > 1 ? "<p>" + winners.map(function (p) { return esc(p.name); }).join(" ו") + "</p>" : "") +
      '<ul class="res">' + sorted.map(function (p) { return '<li class="' + (p.score === top ? "top" : "") + '" style="--pc:' + p.color + '"><span class="dot"></span>' + esc(p.name) + '<span class="sc">' + p.score + ' זוגות</span></li>'; }).join("") + "</ul>";
  } else {
    var best = getBest(S.level), rec = !best || S.moves < best.moves || (S.moves === best.moves && S.elapsed < best.time);
    if (rec) { try { localStorage.setItem("memgame.best." + S.level, JSON.stringify({ moves: S.moves, time: S.elapsed })); } catch (e) {} }
    h = "<h2>כל הכבוד! מצאתם את כל הזוגות</h2><p>" + S.moves + " צעדים, זמן " + fmt(S.elapsed) + "</p>" +
      "<p>" + (rec ? "שיא חדש ברמה " + LV[S.level].label + "!" : "השיא שלכם ברמה " + LV[S.level].label + ": " + best.moves + " צעדים, " + fmt(best.time)) + "</p>";
    renderChrome();
  }
  h += '<div class="acts"><button class="btn" id="dAgain">משחק חדש</button><button class="btn sec" id="dMenu">תפריט</button></div>';
  dialog(h);
  $("#dAgain").onclick = function () { startGame(); };
  $("#dMenu").onclick = toMenu;
}
function dialog(h) { $("#dlg").innerHTML = h; $("#ov").classList.add("on"); }
function closeDlg() { $("#ov").classList.remove("on"); }
function confirmDlg(text, yes) {
  dialog("<p>" + text + '</p><div class="acts"><button class="btn" id="dYes">כן, להמשיך</button><button class="btn sec" id="dNo">ביטול</button></div>');
  $("#dYes").onclick = function () { closeDlg(); yes(); };
  $("#dNo").onclick = closeDlg;
}
function inProgress() { return !S.over && (S.moves > 0 || S.first !== null); }
function toMenu() { clearInterval(S.tick); S.tick = null; closeDlg(); renderSetup(); show("setup"); }

/* ---------- players panel: never touches the board ---------- */
function openPlayers() {
  var h = "<h2>קבוצות ושמות</h2><div id='plist'></div>" +
    '<div class="acts"><button class="btn sec" id="pAdd">הוספת קבוצה</button><button class="btn" id="pDone">סיום</button></div>' +
    '<p style="font-size:16px;color:#4f7069">שינויים כאן לא מאפסים את הקלפים.</p>';
  dialog(h);
  function list() {
    $("#plist").innerHTML = S.players.map(function (p, i) {
      return '<div class="prow" style="--pc:' + p.color + '"><span class="dot"></span><input data-id="' + p.id + '" maxlength="18" value="' + esc(p.name) + '" aria-label="שם"><span class="pts">' + p.score + ' נק׳</span><button class="x" data-id="' + p.id + '" aria-label="הסרה"' + (S.players.length < 2 ? " disabled" : "") + ">&times;</button></div>";
    }).join("");
    $("#pAdd").classList.toggle("hide", S.players.length >= MAXP);
  }
  list();
  $("#plist").oninput = function (e) {
    var id = +e.target.dataset.id, p = S.players.filter(function (x) { return x.id === id; })[0];
    if (p && e.target.tagName === "INPUT") { p.name = e.target.value.trim() || ("קבוצה " + (S.players.indexOf(p) + 1)); renderScore(); }
  };
  $("#plist").onclick = function (e) {
    var b = e.target.closest(".x"); if (!b || S.players.length < 2) return;
    var idx = S.players.findIndex(function (x) { return x.id === +b.dataset.id; }); if (idx < 0) return;
    S.players.splice(idx, 1);
    if (idx < S.turn) S.turn--;
    if (S.turn >= S.players.length) S.turn = 0;      /* removed current player: the next one now holds the turn */
    list(); renderScore();
  };
  $("#pAdd").onclick = function () {
    if (S.players.length >= MAXP) return;
    var used = S.players.map(function (p) { return p.color; });
    var color = COLORS.filter(function (c) { return used.indexOf(c) < 0; })[0] || COLORS[0];
    S.players.push({ id: S.nextId++, name: "קבוצה " + (S.players.length + 1), score: 0, color: color });
    list(); renderScore();
  };
  $("#pDone").onclick = closeDlg;
}

/* ---------- layout: cards stay near-square or mildly landscape and fill the board area ---------- */
function layout() {
  var wrap = $("#boardWrap"), n = S.cards.length; if (!wrap || !n || !wrap.clientWidth) return;
  var W = wrap.clientWidth - 16, H = wrap.clientHeight - 16, gap = Math.max(8, Math.min(18, Math.round(Math.min(W, H) * 0.025)));
  var best = null;
  for (var cols = 2; cols <= 8; cols++) {
    var rows = Math.ceil(n / cols);
    var w = (W - gap * (cols - 1)) / cols, h = (H - gap * (rows - 1)) / rows;
    if (w < 40 || h < 40) continue;
    if (w / h > 1.45) w = h * 1.45;
    if (w / h < 0.95) h = w / 0.95;
    var score = w * h * (n === cols * rows ? 1 : 0.55);
    if (!best || score > best.score) best = { cols: cols, rows: rows, w: Math.floor(w), h: Math.floor(h), score: score };
  }
  if (!best) best = { cols: 4, rows: Math.ceil(n / 4), w: 60, h: 60 };
  var b = $("#board");
  b.style.gap = gap + "px";
  b.style.width = (best.cols * best.w + (best.cols - 1) * gap) + "px";
  b.style.height = (best.rows * best.h + (best.rows - 1) * gap) + "px";
  S.cards.forEach(function (c) {
    var el = c.el; el.style.width = best.w + "px"; el.style.height = best.h + "px";
    var L = c.text.length, area = best.w * best.h * 0.62, mw = Math.max.apply(null, c.text.split(/\s+/).map(function (x) { return x.length; }));
    var fs = Math.min(best.w * 0.24, best.h * 0.3, Math.sqrt(area / (L * 0.62 * 1.2)), best.w * 0.84 / (mw * (c.lang === 'he' ? 0.62 : 0.6)));
    el.querySelector(".front").style.fontSize = Math.max(11, Math.floor(fs)) + "px";
    el.querySelector(".back").style.setProperty("--qfs", Math.floor(best.h * 0.4) + "px");
  });
}

/* ---------- wiring ---------- */
function wire() {
  $("#oMode").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { S.mode = b.dataset.v; renderSetup(); } };
  $("#oLevel").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { S.level = b.dataset.v; renderSetup(); } };
  $("#oN").onclick = function (e) { var b = e.target.closest(".opt"); if (b) { S.nPlayers = +b.dataset.v; renderSetup(); } };
  $("#names").oninput = function (e) { if (e.target.dataset.i) S.names[+e.target.dataset.i] = e.target.value; };
  $("#cTimer").onchange = function (e) { S.timer = e.target.checked; };
  $("#bStart").onclick = function () { if (S.mode === "class") newPlayersFromSetup(); startGame(); };
  $("#board").onclick = function (e) { var el = e.target.closest(".card"); if (el) flip(+el.dataset.i); };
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

build(); wire(); renderSetup(); show("setup");
if (/[?&]debug=1/.test(location.search)) window.__mem = { S: S, flip: flip, layout: layout };
})();
