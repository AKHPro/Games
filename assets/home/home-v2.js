"use strict";
/* Englishia home v1.5.1 (official; same as demo home 1.4.7) (design: Imagina). Reads games.json (schema unchanged), renders the hero's featured
   game and the "all games" cards, wires search, category chips, the mobile menu, the leaderboard buttons and the info dialog.
   Config: window.HOME_CFG = { mode, games: <games.json url>, base: <prefix for paths in that json>, site: <site root prefix> }.
   Official copy: short game URLs, no (Demo) labels, owner/tester Demo button. */
(function () {
  var CFG = window.HOME_CFG || {};
  var BASE = CFG.base || "";
  var SITE = CFG.site || "";
  var OFFICIAL = CFG.mode !== "preview";
  // Games that have a short root URL (englishia.app/<id>/), as in the official home.js. Others open via their games.json path.
  var SHORT = ["word-race", "word-detective", "grammar-maze", "mila-quest"];
  var ART_DIR = "assets/home/art/";
  var CATEGORY_HE = { All: "הכל", Grammar: "דקדוק", Vocabulary: "אוצר מילים", Reading: "קריאה", Quiz: "בוחן" };
  // Illustrated art made for the home, per game id (WebP, 512 and 768). Games without art fall back to their games.json thumbnail.
  var ART = { "grammar-maze": 1, "mila-quest": 1, "word-detective": 1, "word-race": 1, "sentence-sprint": 1, "word-blast": 1, "memory-game": 1 };
  var COLORS = {
    "grammar-maze": ["#ff9a2e", "#ff5e3a"], "mila-quest": ["#3ddc84", "#14b8a6"], "word-detective": ["#4f8bff", "#7c5cff"],
    "word-race": ["#ff4f6d", "#ff9a2e"], "word-blast": ["#b35cff", "#ff4fd8"], "sentence-sprint": ["#22c3ee", "#3ddc84"], "memory-game": ["#7c5cff", "#4B2186"]
  };
  var PALETTE = [["#ffd23a", "#ff8a1e"], ["#7fe3ff", "#4f8bff"], ["#ff7ab6", "#b35cff"], ["#3ddc84", "#22c3ee"]];
  var LINE_HE = {
    "grammar-maze": "מבוך תלת־ממדי, כל פיצול הוא שאלה",
    "mila-quest": "ריצה תלת־ממדית לאוצר מילים",
    "word-detective": "חלקי דיבור, זמנים ובגרות",
    "word-race": "חידון מירוץ חי לכל הכיתה",
    "sentence-sprint": "מירוץ פלטפורמות לבניית משפטים",
    "word-blast": "יורים בועות עם התשובה הנכונה",
    "memory-game": "משחק זוגות למילים באנגלית"
  };
  var LINE_EN = {
    "grammar-maze": "A 3D maze where every fork is a question",
    "mila-quest": "A 3D running adventure for vocabulary",
    "word-detective": "Parts of speech, tenses and Bagrut prep",
    "word-race": "A live race quiz for the whole class",
    "sentence-sprint": "A platform race for building sentences",
    "word-blast": "Shoot the bubble with the right answer",
    "memory-game": "A matching-pairs game for English words"
  };
  var NUM_HE = ["", "משחק אחד", "שני משחקים", "שלושה משחקים", "ארבעה משחקים", "חמישה משחקים", "שישה משחקים", "שבעה משחקים", "שמונה משחקים", "תשעה משחקים", "עשרה משחקים"];
  var NUM_EN = ["", "One game", "Two games", "Three games", "Four games", "Five games", "Six games", "Seven games", "Eight games", "Nine games", "Ten games"];

  var I = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.1 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3.2-5.8 6.5-5.8s6 2.2 6.5 5.8"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.6c2 .8 3.2 2.6 3.5 5.4"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><circle cx="12" cy="7.4" r=".6" fill="currentColor"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  var state = { query: "", category: "All", games: [], categories: [] };
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function safeRel(v) {
    if (typeof v !== "string") return "";
    var p = v.trim();
    if (!p || p.indexOf("..") >= 0 || p.indexOf("\\") >= 0 || p.indexOf(":") >= 0 || p.charAt(0) === "/") return "";
    return p;
  }
  function normalize(data) {
    var src = Array.isArray(data) ? { categories: [], games: data } : (data || {});
    var games = Array.isArray(src.games) ? src.games.filter(function (g) { return g && typeof g.id === "string" && g.id.trim() && typeof g.title === "string" && g.title.trim(); }) : [];
    var cats = Array.isArray(src.categories) ? src.categories.filter(function (c) { return typeof c === "string" && c.trim(); }) : [];
    return { games: games, categories: cats };
  }
  function gameHref(g) {
    if (OFFICIAL && SHORT.indexOf(g.id) >= 0) return SITE + g.id + "/";
    var p = safeRel(g.path); return p ? BASE + p : "";
  }
  function hasArt(g) { return !!ART[g.id]; }
  function artSet(g) { return ART_DIR + g.id + "-512.webp 512w, " + ART_DIR + g.id + "-768.webp 768w"; }
  function thumb(g) { var t = safeRel(g.thumbnail); return t ? BASE + t : ""; }
  function colors(g, i) { return COLORS[g.id] || PALETTE[i % PALETTE.length]; }
  function tagsOf(g) { return Array.isArray(g.tags) ? g.tags.filter(function (t) { return typeof t === "string"; }) : []; }
  function isMulti(g) { return tagsOf(g).some(function (t) { return /multiplayer/i.test(t); }); }
  function firstSentence(g) {
    var d = String(g.description || "").split(/(?<=[.!?])\s/)[0] || "";
    return d.length > 80 ? d.slice(0, 77).replace(/\s+\S*$/, "") + "…" : d;
  }
  function lineEn(g) { return LINE_EN[g.id] || firstSentence(g); }
  function heTitle(g) { var h = g.subtitleHe ? String(g.subtitleHe) : ""; return OFFICIAL ? h.replace(/\s*\((demo|דמו)\)\s*/gi, "") : h; }
  function enTitle(g) { return OFFICIAL ? String(g.title).replace(/\s*\((demo|דמו)\)\s*$/i, "") : String(g.title); }
  function matches(g) {
    if (state.category !== "All" && (g.category || "Other") !== state.category) return false;
    var q = state.query.trim().toLowerCase();
    if (!q) return true;
    var hay = [g.title, g.subtitleHe, g.description, LINE_HE[g.id], LINE_EN[g.id], g.level, g.category, CATEGORY_HE[g.category]].concat(tagsOf(g)).join("\n").toLowerCase();
    return hay.indexOf(q) >= 0;
  }
  function media(g, sizes, eager, cls) {
    if (hasArt(g)) {
      return '<img src="' + ART_DIR + esc(g.id) + '-768.webp" srcset="' + esc(artSet(g)) + '" sizes="' + sizes + '" alt="' + esc(enTitle(g)) + '" width="768" height="768" decoding="async"' + (eager ? "" : ' loading="lazy"') + (cls ? ' class="' + cls + '"' : "") + ">";
    }
    var t = thumb(g);
    if (t) return '<img class="shot' + (cls ? " " + cls : "") + '" src="' + esc(t) + '" alt="' + esc(enTitle(g)) + '" decoding="async"' + (eager ? "" : ' loading="lazy"') + ">";
    return '<span class="ph" aria-hidden="true">' + esc(enTitle(g).charAt(0).toUpperCase()) + "</span>";
  }
  function playBtn(href, big) {
    var inner = I.play + '<span>שחקו</span><span class="sep"></span><span lang="en">Play</span>';
    return href ? '<a class="play' + (big ? " big" : "") + '" href="' + esc(href) + '">' + inner + "</a>" : "";
  }

  function cardHTML(g, i) {
    var href = gameHref(g), c = colors(g, i), he = heTitle(g), tags = tagsOf(g).slice(0, 2);
    var badge = g.featured
      ? '<span class="badge">' + I.star + '<span>מומלץ</span><span class="en" lang="en">Featured</span></span>'
      : isMulti(g) ? '<span class="badge multi">' + I.users + '<span>מרובה משתתפים</span><span class="en" lang="en">Multiplayer</span></span>' : "";
    var art = media(g, "(max-width:640px) 92vw, (max-width:1100px) 46vw, 420px", i < 3);
    var artEl = href ? '<a class="art" href="' + esc(href) + '" tabindex="-1" aria-hidden="true">' + art + badge + "</a>"
      : '<span class="art">' + art + badge + "</span>";
    return '<article class="card" data-game="' + esc(g.id) + '" style="--c1:' + c[0] + ";--c2:" + c[1] + '">' + artEl +
      '<button type="button" class="info" data-info="' + esc(g.id) + '" aria-haspopup="dialog" aria-label="מידע על המשחק ' + esc(he || g.title) + '" title="מידע על המשחק">' + I.info + "</button>" +
      '<div class="body"><h3>' + (he ? '<span class="he">' + esc(he) + "</span>" : "") +
      '<span class="en" lang="en" dir="ltr">' + esc(enTitle(g)) + "</span></h3>" +
      (LINE_HE[g.id] ? '<p class="d-he">' + esc(LINE_HE[g.id]) + "</p>" : "") +
      (lineEn(g) ? '<p class="d-en" lang="en" dir="ltr">' + esc(lineEn(g)) + "</p>" : "") +
      (tags.length ? '<ul class="tags" lang="en" dir="ltr">' + tags.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
      playBtn(href) + "</div></article>";
  }

  function renderHero(live) {
    var v = $("visual"); if (!v) return;
    var list = state.games, feat = list.filter(function (g) { return g.featured; })[0] || list[0];
    var n = list.length;
    if (live && $("leadHe") && NUM_HE[n]) $("leadHe").textContent = NUM_HE[n] + " לדקדוק ולאוצר מילים, על המסך בכיתה ובאייפון.";
    if (live && $("leadEn") && NUM_EN[n]) $("leadEn").textContent = NUM_EN[n] + " for grammar and vocabulary, on the class screen and on iPhone.";
    if (!feat) { v.innerHTML = ""; return; }
    var href = gameHref(feat), he = heTitle(feat);
    var floats = list.filter(function (g) { return g !== feat && hasArt(g); });
    var pref = ["word-blast", "mila-quest", "sentence-sprint"];
    floats.sort(function (a, b) { var x = pref.indexOf(a.id), y = pref.indexOf(b.id); return (x < 0 ? 9 : x) - (y < 0 ? 9 : y); });
    var html = '<div class="feat-card">' + media(feat, "(max-width:640px) 92vw, 560px", true) +
      '<div class="feat-info"><span class="badge">' + I.star + '<span>משחק מומלץ</span><span class="en" lang="en">Featured</span></span>' +
      '<div class="feat-title">' + (he ? "<b>" + esc(he) + "</b>" : "") + '<span lang="en" dir="ltr">' + esc(enTitle(feat)) + "</span></div>" +
      playBtn(href, true) + "</div></div>";
    floats.slice(0, 3).forEach(function (g, i) {
      var img = '<img class="float f' + (i + 1) + '" src="' + ART_DIR + esc(g.id) + '-512.webp" alt="" width="170" height="170" decoding="async">';
      var h = gameHref(g);
      html += h ? '<a href="' + esc(h) + '" tabindex="-1" aria-hidden="true">' + img + "</a>" : img;
    });
    v.innerHTML = html;
  }

  function render() {
    var cats = ["All"];
    var used = state.games.map(function (g) { return (g.category || "").trim(); });
    state.categories.concat(used).forEach(function (c) { c = (c || "").trim(); if (c && used.indexOf(c) >= 0 && cats.indexOf(c) < 0) cats.push(c); });
    if (cats.indexOf(state.category) < 0) state.category = "All";
    $("chips").innerHTML = cats.length > 2 ? cats.map(function (n) {
      return '<button type="button" class="chip" data-category="' + esc(n) + '" aria-pressed="' + (n === state.category) + '">' +
        (CATEGORY_HE[n] ? "<span>" + CATEGORY_HE[n] + '</span><em lang="en">' + esc(n) + "</em>" : '<span lang="en">' + esc(n) + "</span>") + "</button>";
    }).join("") : "";
    var list = state.games.filter(matches);
    $("tiles").innerHTML = list.map(function (g) { return cardHTML(g, state.games.indexOf(g)); }).join("");
    $("empty").hidden = list.length > 0;
    var q = state.query.trim();
    $("empty").innerHTML = q ? 'אין משחקים שמתאימים לחיפוש <span lang="en" dir="ltr">· No games match “' + esc(q) + '”</span>' : "אין משחקים בקטגוריה הזאת.";
    var loading = $("loading"); if (loading) loading.remove();
  }
  function renderAll(live) { renderHero(live); render(); }

  /* ---------- info dialog ---------- */
  var lastFocus = null;
  function openPop(id) {
    var g = state.games.filter(function (x) { return x.id === id; })[0]; if (!g) return;
    var c = colors(g, state.games.indexOf(g)), href = gameHref(g), he = heTitle(g);
    var box = $("popBox");
    box.style.setProperty("--c1", c[0]); box.style.setProperty("--c2", c[1]);
    box.innerHTML = '<button type="button" class="x" data-close aria-label="סגירה" title="סגירה">' + I.x + "</button>" +
      '<h3 id="popTitle">' + esc(he || g.title) + "</h3>" + (he ? '<p class="en-t" lang="en" dir="ltr">' + esc(enTitle(g)) + "</p>" : "") +
      (g.level ? '<p class="lvl"' + (/[\u0590-\u05FF]/.test(g.level) ? "" : ' lang="en" dir="ltr"') + ">" + esc(g.level) + "</p>" : "") +
      '<p class="desc" lang="en" dir="ltr">' + esc(g.description || "") + "</p>" +
      (tagsOf(g).length ? '<ul class="tags" lang="en" dir="ltr">' + tagsOf(g).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
      playBtn(href);
    lastFocus = document.activeElement;
    $("pop").hidden = false;
    var x = box.querySelector(".x"); if (x) x.focus({ preventScroll: true });
  }
  function closePop() { if ($("pop").hidden) return; $("pop").hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }

  /* ---------- search, menu, leaderboard ---------- */
  function openSearch() {
    $("searchBar").hidden = false; $("searchBtn").setAttribute("aria-expanded", "true");
    $("q").focus({ preventScroll: true });
  }
  function closeSearch() {
    $("searchBar").hidden = true; $("searchBtn").setAttribute("aria-expanded", "false");
    if (state.query) { state.query = ""; $("q").value = ""; render(); }
  }
  function setMenu(open) {
    $("mmenu").hidden = !open; $("menuBtn").setAttribute("aria-expanded", String(open));
    if (open) { var f = $("mmenu").querySelector(".sheet a, .sheet button"); if (f) f.focus({ preventScroll: true }); }
  }
  function openLeaderboard() {
    var A = window.EnglishiaAuth;
    if (A && typeof A.openLeaderboard === "function") A.openLeaderboard("all");
  }
  function scrollToGames() { var m = $("games"); if (m) m.scrollIntoView({ behavior: "smooth", block: "start" }); }

  $("searchForm").addEventListener("submit", function (e) { e.preventDefault(); scrollToGames(); });
  $("q").addEventListener("input", function (e) {
    state.query = e.target.value; render();
    var g = $("games"); if (state.query && g.getBoundingClientRect().top > window.innerHeight * 0.6) g.scrollIntoView({ block: "start" });
  });
  $("searchBtn").addEventListener("click", function () { $("searchBar").hidden ? openSearch() : closeSearch(); });
  $("searchClose").addEventListener("click", closeSearch);
  $("menuBtn").addEventListener("click", function () { setMenu($("mmenu").hidden); });
  document.addEventListener("click", function (e) {
    var t = e.target;
    var chip = t.closest("[data-category]");
    if (chip) { state.category = chip.getAttribute("data-category") || "All"; render(); return; }
    var info = t.closest("[data-info]");
    if (info) { e.preventDefault(); openPop(info.getAttribute("data-info")); return; }
    if (t.closest("[data-close]")) { closePop(); return; }
    if (t.closest("[data-mclose]")) setMenu(false);
    if (t.closest("[data-leaderboard]")) { e.preventDefault(); openLeaderboard(); return; }
    if (t.closest("[data-search]")) { openSearch(); return; }
    if (t.closest("[data-account]")) { var h = $("eng-tr-ham"); if (h) h.click(); return; }
    var a = t.closest('a[href="#games"]');
    if (a) { e.preventDefault(); scrollToGames(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!$("pop").hidden) closePop();
    else if (!$("mmenu").hidden) { setMenu(false); $("menuBtn").focus(); }
    else if (!$("searchBar").hidden) { closeSearch(); $("searchBtn").focus(); }
  });

  /* ---------- teacher-role.js header: keep it in the mockup's login spot ---------- */
  var root = document.documentElement;
  function placeTr() {
    var head = $("eng-tr-header"), spot = document.querySelector(".tr-spot"), bar = document.querySelector(".top .bar");
    $("mAccount").hidden = !$("eng-tr-ham");
    if (!head || !spot || !bar) return;
    var w = Math.ceil(head.getBoundingClientRect().width);
    if (w && root.style.getPropertyValue("--tr-w") !== w + "px") root.style.setProperty("--tr-w", w + "px");
    var r = spot.getBoundingClientRect(), b = bar.getBoundingClientRect();
    root.style.setProperty("--tr-left", Math.round(r.left) + "px");
    root.style.setProperty("--tr-top", Math.round(b.top + (b.height - head.getBoundingClientRect().height) / 2) + "px");
  }
  function syncDot() {
    var src = $("eng-tr-ham-badge"), dot = $("menuDot");
    if (dot) dot.hidden = !(src && !src.hidden && (src.classList.contains("on") || src.textContent.trim()));
  }
  var ro = window.ResizeObserver ? new ResizeObserver(placeTr) : null;
  function hookTr() {
    var head = $("eng-tr-header");
    if (!head) return false;
    if (ro) { ro.observe(head); ro.observe(document.querySelector(".top .bar")); }
    var b = $("eng-tr-ham-badge");
    if (b && window.MutationObserver) new MutationObserver(syncDot).observe(b, { attributes: true, childList: true, characterData: true, subtree: true });
    placeTr(); syncDot();
    return true;
  }
  window.addEventListener("resize", placeTr);
  (function waitTr(n) { if (!hookTr() && n < 120) setTimeout(function () { waitTr(n + 1); }, 250); })(0);

  /* ---------- Demo button (owner / tester only; the demo URL itself stays public) ---------- */
  var DEMO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 3h6M10 3v5.2L5.8 19.2A2.2 2.2 0 0 0 7.8 22h8.4a2.2 2.2 0 0 0 2-2.8L14 8.2V3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M8.2 14h7.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  function syncDemoButton() {
    var A = window.EnglishiaAuth, ex = $("hub-demo-btn");
    var show = !!(A && (A.isOwner || A.isTester || A.canSeeDemo));
    if (!show) { if (ex) ex.remove(); var mx = $("m-demo"); if (mx) mx.remove(); return; }
    if (ex) return;
    var spot = document.querySelector(".top .actions .search-btn"); if (!spot) return;
    var a = document.createElement("a");
    a.id = "hub-demo-btn"; a.className = "official"; a.href = CFG.demoHref || "demo/";
    a.setAttribute("title", "מעבר לאינגלישיה דמו"); a.setAttribute("aria-label", "דמו — מעבר לאינגלישיה דמו");
    a.innerHTML = DEMO_ICON + '<span>דמו</span>';
    spot.parentNode.insertBefore(a, spot);
    var sheet = document.querySelector("#mmenu .sheet");
    if (sheet && !$("m-demo")) {
      var m = document.createElement("a"); m.id = "m-demo"; m.className = "sub"; m.href = CFG.demoHref || "demo/"; m.setAttribute("data-mclose", "");
      m.innerHTML = DEMO_ICON + "<span>דמו</span>"; sheet.appendChild(m);
    }
  }
  window.mountEnglishiaDemoButton = function () {
    var A = window.EnglishiaAuth; if (!A) return;
    var go = syncDemoButton;
    if (A.ready) A.ready().then(go).catch(go);
    if (A.onChange) A.onChange(go);
    go();
  };

  /* ---------- data ---------- */
  function readFallback() {
    try { return normalize(JSON.parse($("games-fallback").textContent)); } catch (e) { return { games: [], categories: [] }; }
  }
  function apply(d, live) { state.games = d.games; state.categories = d.categories; renderAll(live); }
  // Old links like englishia.app/#/game/mila-quest go straight to the game.
  function legacyRedirect(games) {
    var m = /^#\/game\/([^\/]+)/.exec(location.hash || "");
    if (!m) return false;
    var id = decodeURIComponent(m[1]);
    var g = games.filter(function (x) { return x.id === id; })[0];
    var href = g && gameHref(g);
    if (href) { location.replace(href); return true; }
    return false;
  }
  apply(readFallback());
  fetch(CFG.games || "games.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) { var d = normalize(j); if (!legacyRedirect(d.games)) apply(d, true); })
    .catch(function () { /* keep the built-in list */ });
})();
