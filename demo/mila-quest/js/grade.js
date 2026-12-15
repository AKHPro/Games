/* Mila Quest / Englishia: content by grade (רמה מומלצת). Shared by Mila Quest, Word Race, Word Blast and
   Sentence Sprint, next to age.js. Every bank (ד–ה words, the vz / ht / y12 age banks, the new graded words and
   gap sentences in ../../js/englishia-cefr.js) is tagged with a CEFR level, and a grade takes the levels in its
   window (EnglishiaGrade.GRADES[].win). Items keep their fields; lvl is re-set 1-3 inside the window so the
   games' difficulty slices still work (1 = easier level, 2-3 = main level, 3 = harder level). (c) 2026 Amir - Englishia */
import { wordsForAge } from "./age.js";

const ORD = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const LEVELS = ["A1", "A2", "B1", "B2", "C1"];
const EG = () => window.EnglishiaGrade;
let CACHE = null;

function allItems(baseWords) {
  if (CACHE && CACHE.base === baseWords) return CACHE.list;
  const g = EG(), list = [], seen = new Set();
  const add = (w, age, cefr) => {
    if (!w) return;
    const key = (w.kind || "vocab") + "|" + String(w.gap || w.en || "").toLowerCase().trim();
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ w, age, cefr: cefr || (g ? g.itemLevel(w, age) : "A1") });
  };
  (baseWords || []).forEach((w) => add(w, "de"));
  ["vz", "ht", "y12"].forEach((a) => wordsForAge(a, baseWords).forEach((w) => add(w, a)));
  const D = window.EnglishiaCEFR || {};
  const lang = (window.EnglishiaLang && window.EnglishiaLang.lang) || "he";
  /* the new words have Hebrew only: Arabic / Russian players keep the translated banks */
  if (lang === "he") (D.extra || []).forEach((w) => add(w, "x", w.cefr));
  (D.gaps || []).forEach((w) => add(w, "x", w.cefr));
  CACHE = { base: baseWords, list };
  return list;
}

/* stable order (same subset on every device and every visit) */
function hash(x) { const s = String(x.w.gap || x.w.en || ""); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

function remap(x, win) {
  const o = Object.assign({}, x.w);
  if (x.w._he && !o._he) o._he = x.w._he;
  o.cefr = x.cefr;
  const main = ORD[win[0]], c = ORD[x.cefr] || 1;
  const L0 = x.w.lvl || 1, up = win.length > 1 && ORD[win[1]] > main;
  if (up) o.lvl = c <= main ? (L0 >= 2 ? 2 : 1) : (L0 >= 2 ? 3 : 2);   /* ז׳–ח׳: A1 first, A2 mixed in */
  else if (win.length === 1 && c === main) o.lvl = L0;
  else if (c === main) o.lvl = (x.w.lvl || 1) >= 3 ? 3 : 2;
  else o.lvl = c > main ? 3 : 1;
  return o;
}

/** Items for a grade. kinds: e.g. ["vocab"] or ["gap","grammar"] (default: all). min: widen to neighbour levels
    (lower first, then higher) until at least min items. */
export function wordsForGrade(grade, baseWords, kinds, min) {
  const g = EG();
  const gr = g ? g.of(grade) : { win: ["A1"] };
  const win = gr.win.slice();
  const okKind = (w) => !kinds || kinds.includes(w.kind || "vocab");
  const items = allItems(baseWords).filter((x) => okKind(x.w));
  let pool = items.filter((x) => win.includes(x.cefr));
  /* the main level leads: the easier level of the window adds at most 40% of the main level's count */
  const mainN = pool.filter((x) => x.cefr === win[0]).length;
  if (win.length > 1 && ORD[win[1]] < ORD[win[0]] && mainN >= (min || 12)) {
    const cap = Math.ceil(mainN * 0.4);
    const lower = pool.filter((x) => x.cefr !== win[0]).sort((a, b) => hash(a) - hash(b)).slice(0, cap);
    pool = pool.filter((x) => x.cefr === win[0]).concat(lower);
  }
  if (min && pool.length < min) {
    const main = ORD[win[0]], lo = Math.min(...win.map((l) => ORD[l]));
    const order = [];
    for (let d = 1; d < 5; d++) { if (lo - d >= 1) order.push(LEVELS[lo - d - 1]); if (main + d <= 5) order.push(LEVELS[main + d - 1]); }
    for (const l of order) {
      if (pool.length >= min) break;
      pool = pool.concat(items.filter((x) => x.cefr === l));
    }
  }
  return pool.map((x) => remap(x, win));
}

/** Count of items per CEFR level (for tests and the teacher info line). */
export function gradeStats(baseWords) {
  const out = {};
  for (const x of allItems(baseWords)) { const k = (x.w.kind || "vocab") + ":" + x.cefr; out[k] = (out[k] || 0) + 1; }
  return out;
}
