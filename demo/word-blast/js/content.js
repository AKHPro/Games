/* Word Blast 1.1.2 / 1.0.3 - prompts and answers.
   Sources (existing Englishia banks, same files the other games use):
   - Mila Quest word banks by age (../../mila-quest/js/data.js + age.js): vocabulary and gap sentences;
   - Word Detective content (../word-detective/js/data.js, classic script -> window.WD): word-family gaps and the irregular verb table;
   - the teacher's own list (see parseTeacher).
   Native text (he/ar/ru) comes already swapped by englishia-lang.js. (c) 2026 Amir - Englishia */
import { WORDS } from "../../mila-quest/js/data.js";
import { wordsForAge } from "../../mila-quest/js/age.js";
import { wordsForGrade } from "../../mila-quest/js/grade.js?v=1.0.0";

/* six difficulty levels, same names and score multipliers as the other Englishia games */
export const LEVELS = [
  { k: "veryeasy", he: "קל מאוד", mul: 0.5, choices: 3, shots: 35, drop: 6, rows: 2, colors: 4, hints: 3, lv: [1, 1], wd: [1, 2], v3: false, aimHelp: true, color: "#22b573" },
  { k: "easy", he: "קל", mul: 1, choices: 3, shots: 32, drop: 5, rows: 2, colors: 4, hints: 3, lv: [1, 2], wd: [1, 2], v3: false, aimHelp: true, color: "#7bc63a" },
  { k: "normal", he: "רגיל", mul: 1.5, choices: 4, shots: 30, drop: 4, rows: 2, colors: 5, hints: 2, lv: [1, 2], wd: [1, 3], v3: true, aimHelp: true, color: "#2f7bff" },
  { k: "hard", he: "קשה", mul: 2, choices: 4, shots: 26, drop: 3, rows: 2, colors: 5, hints: 2, lv: [2, 3], wd: [2, 4], v3: true, aimHelp: false, similar: true, color: "#ff9a1f" },
  { k: "veryhard", he: "קשה מאוד", mul: 3, choices: 5, shots: 22, drop: 2, rows: 3, colors: 6, hints: 1, lv: [3, 3], wd: [3, 5], v3: true, aimHelp: false, similar: true, color: "#ff5a4f" },
  { k: "master", he: "אלוף", mul: 4, choices: 5, shots: 20, drop: 1, rows: 3, colors: 6, hints: 1, lv: [3, 3], wd: [4, 5], v3: true, aimHelp: false, similar: true, timer: 20, color: "#8b5cf6" }
];
export const levelOf = (k) => LEVELS.find((l) => l.k === k) || LEVELS[2];
/* 1.1.12: the age row is now the shared grade row (רמה מומלצת, EnglishiaGrade); the field name "age" stays for saves and rooms */
const EG = window.EnglishiaGrade;
export const AGES = EG.GRADES.map((g) => ({ k: g.k, he: g.he, cefr: g.cefr }));
export const TYPES = [
  { k: "gap", he: "השלמת משפט", ico: "missing", ex: "She ___ to school.", lead: "השלימו את המשפט" },
  { k: "question", he: "שאלות", ico: "question", ex: "What is the past tense of go?", lead: "ענו על השאלה" },
  { k: "trans", he: "מילה ותרגום", ico: "languages", ex: "dog", lead: "איך אומרים באנגלית?" },
  { k: "teacher", he: "רשימה של המורה", ico: "book", ex: "", lead: "" }
];
export const typeOf = (k) => TYPES.find((t) => t.k === k) || TYPES[0];
export const PROMPTS_PER_LEVEL = 10;
export const MAXLEN = 12; // longest word allowed on a bubble (longer words get a wider label, see app.js)

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const clean = (s) => String(s == null ? "" : s).replace(/\s*\(\d+\)\s*$/, "").trim();
const PROPER = /^(English|Hebrew|Arabic|Russian|French|Israel|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|I|TV|OK)$/;
const lc = (w) => (PROPER.test(w) ? w : w.toLowerCase());
const okWord = (s) => !!s && s.length <= MAXLEN && /^[A-Za-z][A-Za-z' -]*[A-Za-z]$|^[A-Za-z]$/.test(s) && s.split(" ").length <= 2;
const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
const gapKey = (t) => norm(String(t || "").replace(/_{2,}/g, "___"));
function uniqWords(ans, list) {
  const out = [], used = new Set([norm(ans)]);
  for (const x of list || []) {
    const s = String(x == null ? "" : x).trim();
    if (!s || used.has(norm(s))) continue;
    used.add(norm(s));
    out.push(s);
  }
  return out;
}

/* 1.0.2: local overrides only (shared mila / word-detective banks are not edited).
   Amir's rule: every question must have exactly one certain correct answer.
   Distractors that a student could defend are replaced with forms that cannot fill the slot. */
const GAP_FIXES = {
  "she ___ a book every evening.": { wrong: ["reading", "reader"] },
  "the cat ___ every morning.": { text: "The cat ___ by the owner every morning.", ans: "is fed", wrong: ["feeds", "fed"] },
  "these songs ___ on the radio.": { text: "These songs ___ by DJs on the radio.", ans: "are played", wrong: ["play", "are playing"] },
  "the shell is ___ the sand.": { wrong: ["at", "into"] },
  "my gloves are ___ my bag.": { wrong: ["at", "between"] },
  "the bread is ___ the table.": { wrong: ["in", "into"] },
  "there is ice ___ the lake.": { wrong: ["into", "between"] },
  "the fossil is ___ the rock.": { wrong: ["at", "into"] },
  "a fossil of a dinosaur was found ___ the rock.": { wrong: ["at", "into"] },
  "they found shelter ___ the rocks.": { wrong: ["into", "at"] },
  "we ___ throw bottles into the sea.": { text: "We ___ throw bottles into the sea yesterday.", ans: "didn't", wrong: ["don't", "doesn't"] },
  "there ___ any fresh milk in the fridge.": { text: "There ___ any fresh milk in the fridge now.", ans: "isn't", wrong: ["aren't", "wasn't"] },
  "there ___ any hotels in this remote village.": { text: "There ___ any hotels in this remote village now.", ans: "aren't", wrong: ["isn't", "wasn't"] },
  "there ___ enough time before the earthquake.": { text: "There ___ enough time before the earthquake started.", ans: "wasn't", wrong: ["weren't", "isn't"] },
  "we ___ to the library after the lesson.": { text: "Yesterday we ___ to the library after the lesson.", ans: "went", wrong: ["go", "gone", "going"] },
  "if the reef is restored, fish populations ___ increase.": { wrong: ["were", "are", "going"] },
  "if we reduce food waste, we ___ save valuable resources.": { wrong: ["were", "are", "did"] },
  "if more funds were provided, the mission ___ continue.": { wrong: ["was", "is", "has"] },
  "if more scholarships were available, more students ___ attend university.": { wrong: ["were", "are", "is"] },
  "if i ___ you, i would talk to my parents about it.": { wrong: ["am", "are", "is"] },
  "if i were you, i ___ to the doctor.": { wrong: ["went", "go", "going"] },
  "unless you hurry, you ___ the bus.": { wrong: ["missed", "missing", "goes"] },
  "if you heat water, it ___.": { wrong: ["boiled", "boiling"] },
  "if you heat ice, it ___.": { wrong: ["melted", "melting"] },
  "___ the travelers reach the oasis before sunset?": { text: "___ the travelers reach the oasis before sunset yesterday?", ans: "Did", wrong: ["Do", "Does"] },
  "___ the rescue team arrive in time?": { text: "___ the rescue team arrive in time last night?", ans: "Did", wrong: ["Do", "Does"] },
  "___ they find the treasure on the island?": { text: "___ they find the treasure on the island yesterday?", ans: "Did", wrong: ["Do", "Does"] },
  "volunteers have been ___ in the aftermath of the disaster.": { text: "Volunteers have been ___ the victims since the disaster.", ans: "helping", wrong: ["help", "helped"] },
  "residents were ___ before the eruption began.": { text: "Residents were ___ by the army before the eruption began.", ans: "evacuated", wrong: ["evacuate", "evacuating"] }
};
function applyGapFix(g) {
  if (!g) return null;
  const fix = GAP_FIXES[gapKey(g.text)];
  if (fix && fix.drop) return null;
  const text = (fix && fix.text) || g.text;
  const ans = (fix && fix.ans) || g.ans;
  const wrong = uniqWords(ans, (fix && fix.wrong) || g.wrong);
  if (!ans || !wrong.length) return null;
  const accepted = uniqWords(ans, (fix && fix.accepted) || g.accepted || []);
  let say = g.say || "";
  if (fix && fix.text) say = text.replace(/_{2,}|___/g, ans);
  return Object.assign({}, g, { text, ans, wrong, accepted, say });
}
const MODAL_SET = new Set("will would can could may might should must shall".split(" "));
function stripSoftDistractors(g) {
  /* backstop: never keep a will/would (or can/could, may/might) pair, even on items without an override */
  const a = (g.ans || "").toLowerCase().split(/\s+/)[0];
  const pair = { will: "would", would: "will", can: "could", could: "can", may: "might", might: "may" };
  const bad = pair[a];
  let wrong = (g.wrong || []).filter((w) => {
    const w0 = String(w).toLowerCase().split(/\s+/)[0];
    if (bad && (w0 === bad || String(w).toLowerCase() === bad)) return false;
    if (MODAL_SET.has(a) && MODAL_SET.has(w0) && w0 !== a) return false;
    return true;
  });
  if (wrong.length < (g.wrong || []).length && wrong.length < 2) {
    for (const extra of ["are", "was", "going", "did", "the"]) {
      if (wrong.length >= Math.max(2, (g.wrong || []).length)) break;
      if (norm(extra) !== norm(g.ans) && !wrong.some((w) => norm(w) === norm(extra))) wrong.push(extra);
    }
  }
  return Object.assign({}, g, { wrong: uniqWords(g.ans, wrong) });
}


/* ---------- verb forms for the question type ---------- */
function ing(v) {
  if (/ie$/.test(v)) return v.slice(0, -2) + "ying";
  if (/[^e]e$/.test(v) && v !== "be") return v.slice(0, -1) + "ing";
  if (/^(begin|forget|run|win|get|sit|swim|put|cut|stop|shop|plan)$/.test(v)) return v + v.slice(-1) + "ing";
  return v + "ing";
}
function third(v) {
  if (v === "have") return "has"; if (v === "be") return "is";
  if (/(s|sh|ch|x|z|o)$/.test(v)) return v + "es";
  if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ies";
  return v + "s";
}

/* ---------- pools ---------- */
function milaVocab(age) {
  return wordsForGrade(EG.norm(age), WORDS, ["vocab"], 40).filter((w) => w.en && w.he && okWord(clean(w.en)))
    .map((w) => ({ en: lc(clean(w.en)), n: String(w.he).trim(), lvl: w.lvl || 1, w: w.w || 1 }));
}
function milaGaps(age) {
  const g = wordsForGrade(EG.norm(age), WORDS, ["gap"], 12).filter((w) => w.gap && w.gapAns);
  return g.map((w) => applyGapFix({ text: w.gap, ans: w.gapAns, wrong: (w.gapOpts || []).filter((x) => x && norm(x) !== norm(w.gapAns)), lvl: w.lvl || 1, he: w._he || w.he, say: w.sentence || w.speak || "" }))
    .filter(Boolean).map(stripSoftDistractors)
    .filter((q) => okWord(q.ans) && q.wrong.every(okWord) && q.wrong.length);
}
function wdGaps() {
  const WD = window.WD; if (!WD || !WD.SECTIONS) return [];
  const out = [];
  for (const s of WD.SECTIONS) {
    if (s.type !== "mc") continue;
    for (const it of s.items || []) {
      if (!it || !it.s || !it.o) continue;
      const ans = it.o[it.a], wrong = it.o.filter((_, i) => i !== it.a);
      const q = applyGapFix({ text: it.s, ans, wrong, wlv: it.lv || 1, sec: s.key, say: it.s.replace(/_{2,}/, ans) });
      if (!q) continue;
      const f = stripSoftDistractors(q);
      if (!okWord(f.ans) || !f.wrong.every(okWord) || !f.wrong.length) continue;
      out.push(f);
    }
  }
  return out;
}
function irregular() {
  const WD = window.WD; const list = (WD && WD.IRREG) || [];
  return list.map((r) => ({ v1: r[0], v2: r[1].split(" / ")[0], v3: r[2].split(" / ")[0] })).filter((r) => r.v1 !== "be");
}

/* ---------- prompt builders. A prompt: {type, lead, text, ans, wrong[], item, topic, say, native?} ---------- */
function gapPrompt(g, L, rnd) {
  const text = g.text.replace(/_{2,}/g, "___");
  const wrong = uniqWords(g.ans, shuffle(g.wrong.slice(), rnd)).slice(0, L.choices - 1);
  return { type: "gap", lead: "השלימו את המשפט", text, ans: g.ans, wrong, accepted: g.accepted || [], item: text, topic: "השלמת משפט", say: g.say || text.replace("___", g.ans) };
}
function verbPrompt(r, L, rnd) {
  const askV3 = L.v3 && rnd() < 0.4 && r.v3 !== r.v2;
  const ans = askV3 ? r.v3 : r.v2;
  const text = askV3 ? `What is the V3 (past participle) of "${r.v1}"?` : `What is the past tense of "${r.v1}"?`;
  const pool = [r.v1, askV3 ? r.v2 : r.v3, third(r.v1), ing(r.v1)].filter((w, i, a) => w && norm(w) !== norm(ans) && a.indexOf(w) === i);
  return { type: "question", lead: "ענו על השאלה", text, ans, wrong: shuffle(pool, rnd).slice(0, L.choices - 1), item: (askV3 ? "V3 " : "V2 ") + r.v1, topic: "צורות פועל", say: "" };
}
function transPrompt(w, pool, L, rnd) {
  const seenN = new Set([w.n]), seenE = new Set([norm(w.en)]);
  let cand = shuffle(pool.filter((x) => x !== w), rnd);
  if (L.similar) {
    const sc = (x) => (x.en[0].toLowerCase() === w.en[0].toLowerCase() ? 2 : 0) + (Math.abs(x.en.length - w.en.length) <= 1 ? 1 : 0) + (x.w === w.w ? 1 : 0);
    cand.sort((a, b) => sc(b) - sc(a));
  }
  const wrong = [];
  for (const x of cand) { if (wrong.length >= L.choices - 1) break; if (seenN.has(x.n) || seenE.has(norm(x.en))) continue; seenN.add(x.n); seenE.add(norm(x.en)); wrong.push(x.en); }
  return { type: "trans", lead: "איך אומרים באנגלית?", text: w.n, native: true, ans: w.en, wrong, item: w.en, topic: "תרגום", say: "" };
}
function byLv(pool, lo, hi, min, key = "lvl") {
  let p = pool.filter((x) => x[key] >= lo && x[key] <= hi);
  while (p.length < min && (lo > 1 || hi < 5)) { lo = Math.max(1, lo - 1); hi = Math.min(5, hi + 1); p = pool.filter((x) => x[key] >= lo && x[key] <= hi); }
  return p.length ? p : pool;
}

/* teacher list: one prompt per line  "prompt | answer | wrong1, wrong2"  (wrong answers optional) */
export const TEACHER_SAMPLE = "She ___ to school every day. | goes | go, going, went\nWhat is the past tense of buy? | bought | buyed, buys\nכלב | dog | cat, bird";
export function parseTeacher(txt) {
  const items = [], bad = [];
  String(txt || "").split(/\r?\n/).forEach((line, i) => {
    const raw = line.trim(); if (!raw) return;
    const p = raw.split(/\s*[|\t]\s*/);
    if (p.length < 2 || !p[0] || !p[1]) { bad.push({ n: i + 1, line: raw, why: "חסר | בין השאלה לתשובה" }); return; }
    const ans = p[1].trim(), wrong = (p[2] || "").split(/\s*[,;]\s*/).map((s) => s.trim()).filter((s) => s && norm(s) !== norm(ans));
    if (ans.length > 16 || wrong.some((w) => w.length > 16)) { bad.push({ n: i + 1, line: raw, why: "מילה ארוכה מדי (עד 16 אותיות)" }); return; }
    items.push({ text: p[0].replace(/_{2,}|…|\.\.\./g, "___"), ans, wrong });
  });
  return { items: items.slice(0, 40), bad };
}
function teacherPrompts(list, n, rnd, L) {
  const items = shuffle(list.slice(), rnd).slice(0, n);
  const allAns = list.map((x) => x.ans);
  return items.map((it) => {
    let wrong = uniqWords(it.ans, it.wrong).slice(0, 5); // the teacher's own wrong answers, de-duplicated
    if (!wrong.length) {
      for (const a of shuffle(allAns.slice(), rnd)) { if (wrong.length >= L.choices - 1) break; if (norm(a) !== norm(it.ans) && !wrong.some((w) => norm(w) === norm(a))) wrong.push(a); }
    }
    if (!wrong.length) wrong = uniqWords(it.ans, shuffle(milaVocab("vz").map((w) => w.en), rnd)).slice(0, Math.max(1, L.choices - 1));
    const isGap = it.text.includes("___"), native = /[\u0590-\u05FF\u0600-\u06FF\u0400-\u04FF]/.test(it.text);
    return { type: isGap ? "gap" : native ? "trans" : "question", lead: isGap ? "השלימו את המשפט" : native ? "איך אומרים באנגלית?" : "ענו על השאלה",
      text: it.text, native, ans: it.ans, wrong: it.wrong.length ? shuffle(wrong, rnd) : shuffle(wrong, rnd).slice(0, Math.max(L.choices - 1, 1)), item: it.text, topic: "רשימה של המורה", say: isGap ? it.text.replace("___", it.ans) : "" };
  });
}

/* one level = PROMPTS_PER_LEVEL prompts (teacher list: all its lines, up to 40).
   out.fillers = words for the other bubbles (this level's answers and wrong answers, plus short vocabulary words).
   1.1.2 / 1.0.3: a session shuffle-bag deals every unique item once before reshuffling,
   and keeps the last few items out of the start of the new bag. The same bag is shared
   across levels in one sitting, and the online host deals one sequence for every student. */
export const SHORT = 8;
const short = (q) => [q.ans, ...(q.wrong || [])].every((w) => String(w).length <= SHORT);
export const AVOID_LAST = 3;

export function promptKey(p) {
  if (!p) return "";
  if (p.type === "question") {
    const lemma = String(p.item || "").replace(/^(V2|V3)\s+/i, "");
    return "q:" + norm(lemma || p.text);
  }
  if (p.type === "trans") return "t:" + norm(p.ans);
  if (p.type === "gap") return "g:" + gapKey(p.text);
  return "x:" + gapKey(p.text) + "|" + norm(p.ans);
}

export function sessionKey(o) {
  const teach = o.type === "teacher" ? ((o.teacher && o.teacher.items) || []).map((x) => (x.text || "") + "|" + (x.ans || "")).join("\n") : "";
  return [o.type || "gap", o.level || "normal", o.age || "vz", teach].join("\t");
}

function tag(p) { p.key = promptKey(p); return p; }

/* the full unique pool for these settings (not limited to 10). */
export function buildPool(o, rnd) {
  rnd = rnd || rng(o.seed || 1);
  const L = levelOf(o.level), type = o.type;
  if (type === "teacher") return teacherPrompts((o.teacher && o.teacher.items) || [], 40, rnd, L).map(tag);
  const out = [], seen = new Set();
  const add = (p) => { if (!p) return; const k = promptKey(p); if (!k || seen.has(k)) return; seen.add(k); p.key = k; out.push(p); };
  if (type === "gap") {
    const mila = byLv(milaGaps(o.age), L.lv[0], L.lv[1], 8);
    const wdw = (EG.of(o.age) || {}).wd || L.wd;   /* 1.1.12: Word Detective levels follow the grade */
    const wd = byLv(wdGaps(), wdw[0], wdw[1], 8, "wlv");
    const all = mila.concat(wd);
    const sh = all.filter((g) => short({ ans: g.ans, wrong: g.wrong }));
    const list = sh.length ? sh.concat(all.filter((g) => !sh.includes(g))) : all;
    for (const g of list) add(gapPrompt(g, L, rnd));
  } else if (type === "question") {
    for (const r of irregular()) {
      const q = verbPrompt(r, L, rnd);
      q.wrong = q.wrong.filter((w) => w.length <= SHORT + 2);
      if (q.wrong.length) add(q);
    }
  } else {
    const all0 = milaVocab(o.age), all8 = all0.filter((w) => w.en.length <= SHORT), all = all8.length >= 40 ? all8 : all0;
    const V = byLv(all, L.lv[0], L.lv[1], 24);
    const wrongPool = V.length >= 10 ? V : all;
    for (const w of V) add(transPrompt(w, wrongPool, L, rnd));
  }
  return out;
}

function avoidCount(len) {
  if (len <= 1) return 0;
  return Math.min(AVOID_LAST, len - 1);
}

function refillBag(session) {
  const n = avoidCount(session.pool.length);
  const avoid = new Set(session.last.slice(-n));
  let rest = session.pool.filter((p) => !avoid.has(p.key));
  let blocked = session.pool.filter((p) => avoid.has(p.key));
  if (!rest.length) { rest = session.pool.slice(); blocked = []; }
  shuffle(rest, session.rnd);
  shuffle(blocked, session.rnd);
  session.bag = blocked.concat(rest);
  session.cycles++;
}

export function createSession(o) {
  const rnd = rng(o.seed || Date.now());
  return {
    key: sessionKey(o),
    type: o.type,
    level: o.level,
    age: o.age,
    teacher: o.teacher,
    pool: buildPool(o, rnd),
    bag: [],
    last: [],
    rnd,
    cycles: 0,
    nTaken: 0
  };
}

function attachFillers(out, o, rnd) {
  const f = new Set();
  out.forEach((p) => [p.ans, ...(p.wrong || [])].forEach((w) => f.add(w)));
  const type = (o && o.type) || "gap", age = (o && o.age) || "vz";
  if (f.size < 30) for (const w of shuffle(milaVocab(type === "teacher" ? "vz" : age).map((x) => x.en).filter((w) => w.length <= 7), rnd)) { if (f.size >= 30) break; f.add(w); }
  out.fillers = [...f].filter((w) => type === "teacher" || String(w).length <= 10);
  return out;
}

export function takePrompts(session, n, o) {
  const need = Math.max(0, n | 0);
  const out = [];
  if (!session || !session.pool.length || !need) return attachFillers(out, o || session, (session && session.rnd) || rng(1));
  while (out.length < need) {
    if (!session.bag.length) refillBag(session);
    const p = session.bag.pop();
    if (!p) break;
    out.push(p);
    session.last.push(p.key);
    const keep = avoidCount(session.pool.length) + 2;
    if (session.last.length > keep) session.last.splice(0, session.last.length - keep);
    session.nTaken++;
  }
  return attachFillers(out, o || session, session.rnd);
}

export function buildLevel(o) {
  const n = o.n != null ? o.n : (o.type === "teacher" ? 40 : PROMPTS_PER_LEVEL);
  const session = o.session || createSession(o);
  return takePrompts(session, n, o);
}

function buildPrompts(o) {
  const session = createSession(o);
  const n = o.n != null ? o.n : (o.type === "teacher" ? 40 : PROMPTS_PER_LEVEL);
  return takePrompts(session, n, o);
}
export const sameWord = (a, b) => norm(a) === norm(b);
export function isAccepted(given, p) {
  if (!p) return false;
  if (sameWord(given, p.ans)) return true;
  return (p.accepted || []).some((a) => sameWord(given, a));
}
