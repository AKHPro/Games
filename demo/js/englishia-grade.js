/* Englishia shared grade level ("רמה מומלצת") 1.0.0
   One stored choice for every game: which CEFR level the CONTENT comes from. The games' own difficulty
   pickers (speed, lives, options, score multipliers) are separate and unchanged.
   Grade -> CEFR follows the Israeli English Curriculum 2020 (Ministry of Education, Table 1):
   A1 end of grade 6, A2 grades 7-9 and 3-point Bagrut, B1 4-point Bagrut, B2 5-point Bagrut; C1 = challenge.
   Word levels: englishia-cefr.js (CEFR-J Wordlist 1.5, Tono Lab TUFS; Octanove C1/C2, CC BY-SA 4.0).
   Classic script -> window.EnglishiaGrade. (c) 2026 Amir - Englishia */
(function () {
  if (window.EnglishiaGrade) return;
  var KEY = "englishia-grade";
  var ORD = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
  /* win: CEFR levels used, main level first; age: the old Mila age bank closest to this grade;
     wd: Word Detective item levels (1 A1, 2 A2, 3 A2+, 4 B1, 5 B2) */
  var GRADES = [
    { k: "a1",   he: "ד׳–ו׳",      cefr: "A1",    win: ["A1"],       age: "de",  wd: [1, 1], color: "#22b573" },
    { k: "a1a2", he: "ז׳–ח׳",      cefr: "A1–A2", win: ["A1", "A2"], age: "vz",  wd: [1, 2], color: "#7bc63a" },
    { k: "a2",   he: "ט׳ / 3 יח׳", cefr: "A2",    win: ["A2", "A1"], age: "ht",  wd: [2, 3], color: "#2f9bd6" },
    { k: "b1",   he: "4 יח׳",      cefr: "B1",    win: ["B1", "A2"], age: "y12", wd: [3, 4], color: "#2f7bff" },
    { k: "b2",   he: "5 יח׳",      cefr: "B2",    win: ["B2", "B1"], age: "y12", wd: [4, 5], color: "#ff9a1f" },
    { k: "c1",   he: "אתגר",       cefr: "C1",    win: ["C1", "B2"], age: "y12", wd: [5, 5], color: "#8b5cf6" }
  ];
  var DEF = "b1";
  var AGE2GRADE = { de: "a1", vz: "a1a2", ht: "a2", y12: "b1" };
  var byKey = function (k) { for (var i = 0; i < GRADES.length; i++) if (GRADES[i].k === k) return GRADES[i]; return null; };
  function readJSON(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  /* first visit: carry over an age that a game saved before grades existed */
  function migrate() {
    var tries = [["wr-settings", "age"], ["wb-settings", "age"], ["milaQuestV2", "settings.age"]];
    for (var i = 0; i < tries.length; i++) {
      var o = readJSON(tries[i][0]); if (!o) continue;
      var path = tries[i][1].split("."), v = o;
      for (var j = 0; j < path.length && v; j++) v = v[path[j]];
      if (typeof v === "string" && AGE2GRADE[v]) return AGE2GRADE[v];
    }
    return null;
  }
  var cur = null;
  function get() {
    if (cur) return cur;
    var v = null; try { v = localStorage.getItem(KEY); } catch (e) {}
    if (!byKey(v)) { v = migrate() || DEF; try { localStorage.setItem(KEY, v); } catch (e) {} }
    return (cur = v);
  }
  function set(k) {
    if (!byKey(k)) return get();
    cur = k; try { localStorage.setItem(KEY, k); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("englishia-grade", { detail: { grade: k } })); } catch (e) {}
    return k;
  }
  window.addEventListener("storage", function (e) { if (e.key === KEY && byKey(e.newValue)) cur = e.newValue; });
  var norm = function (k) { return byKey(k) ? k : (AGE2GRADE[k] || get()); };
  var data = function () { return window.EnglishiaCEFR || { words: {}, extra: [], gaps: [] }; };
  /* CEFR of one word (lowercase lookup); "" when the lists do not have it */
  function wordLevel(en) {
    var w = String(en == null ? "" : en).toLowerCase().replace(/\s*\(\d+\)\s*$/, "").trim();
    return data().words[w] || "";
  }
  /* CEFR of a sentence / gap / reading item from the old age banks (they are graded by school year, not by word) */
  var AGE_ITEM = { de: ["A1", "A1", "A1"], vz: ["A1", "A1", "A2"], ht: ["A2", "A2", "A2"], y12: ["B1", "B1", "B2"] };
  function itemLevel(item, age) {
    if (!item) return "";
    if (item.cefr) return item.cefr;
    var kind = item.kind || "vocab";
    if (kind === "vocab") { var l = wordLevel(item.en); if (l) return l; }
    var row = AGE_ITEM[age] || AGE_ITEM.de, n = Math.max(1, Math.min(3, item.lvl || 1));
    return row[n - 1];
  }
  function label(k) { var g = byKey(norm(k)); return g ? g.he + " · " + g.cefr : ""; }
  window.EnglishiaGrade = {
    KEY: KEY, GRADES: GRADES, DEF: DEF, ORD: ORD, AGE2GRADE: AGE2GRADE,
    get: get, set: set, norm: norm, of: function (k) { return byKey(norm(k)); }, label: label,
    wordLevel: wordLevel, itemLevel: itemLevel,
    credit: "רמות המילים: CEFR-J Wordlist (Tono Lab, TUFS) · Octanove C1/C2 (CC BY-SA 4.0) · תוכנית הלימודים באנגלית 2020"
  };
})();
