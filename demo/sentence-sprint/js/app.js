/* Sentence Sprint 1.2 · ספרינט המשפטים — online, real-time multiplayer platformer for building English sentences.
   1.1: three game modes (room setting): Sentence Building, Balloons (questions) and Translation.
   1.2: host tools like Word Race — bigger QR lightbox, tap a player (details / watch / remove), join dock during the race, exit button,
   music on every device (per-device mute), skip question, late joiners; ranking and badges follow the race position (not points).
   1.3: the winner is decided only by the race position (no points on screen); a correct answer gives a short dash and a power-up;
   the power-up draw is a small strip that never stops the runner; questions in a big bar at the top with colour-matched answers;
   a round joystick (left thumb) + jump (right thumb); join screen keeps the typed code / name when the phone keyboard closes.
   1.3.1: jump button on top of the down button (landscape); a bigger power-up button with a larger tap area.
   1.3.2: a short icon + 1–2 words for every question type; a tiny colour-balloon hint on the first questions only;
   shorter settings labels with icons; gap distractors are real word forms (no leftover vocab like "subject").
   1.3.3: graphics setting is auto / high / low. Low turns off extra effects and caps DPR at 1.5, baked from the
   full-resolution backdrop so it stays sharp. Auto (the default) starts high and drops to low if FPS stays under 45
   for a few seconds. The game loop uses a fixed timestep so a slow frame does not slow the run itself.
   1.3.4: Imagina's new power-up VFX (spritesheet loops and one-shots) and transparent HUD icons; trap vs rocket
   are chosen by the power that hit, not the shared stun flag. Low graphics keeps the new effects at a lower size/fps.
   Rooms work like Word Race: online room or presentation mode (code + QR on the projector), host-authoritative
   over the same PeerJS / signaling relay / ntfy transport (net.js). Each device runs its own runner; the host
   checks sentences, gives points and power-ups, aims attacks at the player directly ahead and relays positions.
   © 2026 Amir · Englishia · All rights reserved */
import { check, pretty, disp, gloss, knownWord, GEN, LENS, findOrder, diagnose } from "./grammar.js?v=1.3.4";
import { buildLevel } from "./level.js?v=1.3.4";
import { createGame, loadImages, img, PU, PU_KEYS, DUR, F, CHAR_COLORS, BUBBLE, BUBBLE_GOLD } from "./game.js?v=1.3.7";

const VERSION = "1.3.17", GAME_ID = "sentence-sprint", MAX_PLAYERS = 30;
const DEMO = /\/demo\//.test(location.pathname);
const HUB = DEMO ? "../" : "../../";
const URLP = new URLSearchParams(location.search);
const TEST = URLP.get("test") === "1";
const LANG = (window.EnglishiaLang && EnglishiaLang.lang) || "he";
const DIR = (window.EnglishiaLang && EnglishiaLang.dir) || "rtl";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const now = () => Date.now();
const T_ = (s) => { try { return window.EnglishiaLang ? EnglishiaLang.t(s) : s; } catch (e) { return s; } };

/* ---------- icons (Lucide-style, from the design's svg-icons.py) ---------- */
const P = {
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  projector: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
  hash: '<path d="M4 9h16"/><path d="M4 15h16"/><path d="M10 3 8 21"/><path d="M16 3l-2 18"/>',
  "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', "arrow-left": '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  "arrow-up": '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  "flag-fin": '<path d="M4 22V3"/><path d="M4 3h16v10H4"/><path d="M4 3h4v5H4zM12 3h4v5h-4zM8 8h4v5H8zM16 8h4v5h-4z" fill="currentColor"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  "volume-on": '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
  "volume-x": '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>', user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>', image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
  sliders: '<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>',
  shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  play: '<path d="M6 3l14 9-14 9V3z"/>', pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  medal: '<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><path d="M8 7h8"/><circle cx="12" cy="17" r="5"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  shuffle: '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
  smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  puzzle: '<path d="M19.44 7.85c-.47.47-.86 1.15-1.42.58L16.4 6.8a.97.97 0 0 0-1.5.05c-.33.4-.2 1 .1 1.41a2.5 2.5 0 1 1-3.6.08c.3-.4.43-1 .1-1.41a.97.97 0 0 0-1.5-.05L8.4 8.47c-.56.56-.95-.11-1.42-.58"/><rect x="3" y="9" width="18" height="12" rx="2"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
  "arrow-left": '<path d="m15 18-6-6 6-6"/>', "arrow-right": '<path d="m9 18 6-6-6-6"/>',
  backspace: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><path d="m18 9-6 6"/><path d="m12 9 6 6"/>',
  "arrow-down": '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>', help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  max: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  min: '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
  speak: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8"/><path d="M8 13h5"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  balloon: '<path d="M12 16c-3.3 0-6-3.1-6-7a6 6 0 0 1 12 0c0 3.9-2.7 7-6 7z"/><path d="m12 16-1.6 2.2h3.2z"/><path d="M12 18.2c0 1.8-1.6 2.2-1.6 3.8"/>',
  languages: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  "user-x": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5"/><path d="m22 8-5 5"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  "music-off": '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="m3 3 18 18"/>',
  "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  "zoom-in": '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  "chev-left": '<path d="m15 18-6-6 6-6"/>', "chev-right": '<path d="m9 18 6-6-6-6"/>',
  "eye-off": '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
  "skip-forward": '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  "phone-rot": '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M18 12h.01"/>', door: '<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.56v16.88a.5.5 0 0 1-.68.47l-6-2.25A2 2 0 0 1 5 17.78V6.22a2 2 0 0 1 1.32-1.88l6-2.25a.5.5 0 0 1 .68.47Z"/>',
  /* 1.3.2: one icon per question type, recognised at a glance */
  gap: '<path d="M4 6h6"/><rect x="11" y="4.2" width="6.5" height="3.6" rx="0.8"/><path d="M19 6h1"/><path d="M4 12h16"/><path d="M4 18h9"/>',
  opp: '<path d="M7 7h12"/><path d="m16 4 3 3-3 3"/><path d="M17 17H5"/><path d="m8 14-3 3 3 3"/>',
  syn: '<path d="M5 9h14"/><path d="M5 15h14"/>',
  v2: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l-3 1.5"/>',
  v3: '<circle cx="12" cy="12" r="10"/><path d="M9 8c2.2-1.2 6.2.1 6.2 2.6 0 1.6-1.8 2.1-3.2 2.1 1.6 0 3.5.6 3.5 2.6 0 2.4-3.6 3.2-6.3 2"/>',
  def: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v3"/><path d="M11 14h.01"/>'
};

const ico = (n, s = 24, sw = 2.6, c = "currentColor", f = "none") => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="${f}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
const FWD = DIR === "ltr" ? "arrow-right" : "arrow-left", BACK = DIR === "ltr" ? "arrow-left" : "arrow-right";

/* ---------- characters + levels ---------- */
const CHARS = [{ id: "zik", he: "זוהר" }, { id: "gal", he: "טל" }, { id: "ale", he: "נגה" }, { id: "saar", he: "רון" }, { id: "fox", he: "שועלי" }, { id: "bear", he: "דובי" }];
const CH = Object.fromEntries(CHARS.map((c) => [c.id, c]));
const IMG_BASE = "img/";
const av = (ch, size, extra = "") => { const c = CHAR_COLORS[ch] || CHAR_COLORS.zik; return `<span class="av ${extra}" style="width:${size}px;height:${size}px;--c1:${c[0]};--c2:${c[1]}"><img src="${IMG_BASE}head-${ch}.png" alt="" draggable="false"></span>`; };
/* same six levels, names and score multipliers as Mila Quest and Word Race */
const LEVELS = [
  { k: "veryeasy", he: "קל מאוד", mul: 0.5 }, { k: "easy", he: "קל", mul: 1 }, { k: "normal", he: "רגיל", mul: 1.5 },
  { k: "hard", he: "קשה", mul: 2 }, { k: "veryhard", he: "קשה מאוד", mul: 3 }, { k: "master", he: "אלוף", mul: 4 }
];
const levelOf = (k) => LEVELS.find((l) => l.k === k) || LEVELS[2];
const TRACKS = [{ k: "short", he: "קצר" }, { k: "medium", he: "בינוני" }, { k: "long", he: "ארוך" }];
const WLS = [{ k: "s", he: "2–4" }, { k: "m", he: "3–6" }, { k: "l", he: "5–8" }];
const TIMES = [{ k: 0, he: "אוטומטי" }, { k: 2, he: "2 דק׳" }, { k: 3, he: "3 דק׳" }, { k: 5, he: "5 דק׳" }];
const DENS = [{ k: "f", he: "מעט מילים" }, { k: "n", he: "רגיל" }];
/* 1.1 game modes */
const MODES = [{ k: "b", he: "משפטים", ico: "puzzle", col: "orange" }, { k: "q", he: "בלונים", ico: "balloon", col: "pink" }, { k: "t", he: "תרגום", ico: "languages", col: "blue" }];
const modeOf = (k) => MODES.find((m) => m.k === k) || MODES[0];
const QLEAD = { gap: "השלימו", def: "איזו מילה?", opp: "ההפך", syn: "נרדפת", v2: "עבר", v3: "V3", tr: "תרגום" };
const QICO = { gap: "gap", def: "def", opp: "opp", syn: "syn", v2: "v2", v3: "v3", tr: "languages" };
const Q_BASE = 6;
const qPts = (mul, combo, gold) => Math.max(2, Math.round(Q_BASE * mul * comboMul(combo) * (gold ? 2 : 1)));
/* the question banks load only when a Balloons / Translation room needs them (Mila Quest + Word Detective files) */
let QZ = null, QZP = null;
function ensureQuiz() {
  if (QZ) return Promise.resolve(QZ);
  if (!QZP) QZP = new Promise((res) => { if (window.WD) return res(); const sc = document.createElement("script"); sc.src = "../word-detective/js/data.js"; sc.onload = sc.onerror = () => res(); document.head.appendChild(sc); })
    .then(() => import("./quiz.js?v=1.3.17")).then((m) => (QZ = m)).catch((e) => { QZP = null; throw e; });
  return QZP;
}
/* points: clearly progressive by length (2 words = 4, each extra word worth more), times level, combo and golden word */
const BASE_PTS = (n) => (n * (n + 1)) / 2 + 1;
const comboMul = (c) => (c >= 3 ? 2 : c === 2 ? 1.5 : 1);
const sentencePts = (n, mul, combo, gold) => Math.max(2, Math.round(BASE_PTS(n) * mul * comboMul(combo) * (gold ? 2 : 1)));
const bars = (n, on) => `<span class="bars">${[0, 1, 2, 3, 4, 5].map((i) => `<i style="height:${5 + i * 2.4}px;opacity:${i < n ? 1 : on ? 0.4 : 0.3}"></i>`).join("")}</span>`;

const PREF = Object.assign({ md: "b", level: "normal", len: "medium", wl: "m", pu: true, tm: 0, dens: "n", gold: true, sk: true }, LS.get("ss-settings", {}));
if (!TIMES.some((t) => t.k === PREF.tm)) PREF.tm = 0;
if (!DENS.some((t) => t.k === PREF.dens)) PREF.dens = "n";
PREF.gold = PREF.gold !== false;
if (!LEVELS.some((l) => l.k === PREF.level)) PREF.level = "normal";
/* 1.3.16: shared grade (רמה מומלצת). The sentence mode builds A1–A2 sentences only, so from B1 up the game
   starts in Balloons (once per new grade; the teacher can still pick Sentences). */
const EGR = window.EnglishiaGrade;
const HIGH_GRADE = (g) => ["b1", "b2", "c1"].includes(EGR.norm(g));
PREF.grade = EGR.get();
if (LS.get("ss-grade-applied", "") !== PREF.grade) { if (HIGH_GRADE(PREF.grade) && (PREF.md || "b") === "b") PREF.md = "q"; LS.set("ss-grade-applied", PREF.grade); }
if (!TRACKS.some((l) => l.k === PREF.len)) PREF.len = "medium";
if (!WLS.some((l) => l.k === PREF.wl)) PREF.wl = "m";
const GFX_CYCLE = ["auto", "high", "low"];
function readGfxPref() {
  const q = URLP.get("gfx");
  if (q === "auto" || q === "high" || q === "low") return q;
  if (q === "normal") return "high";
  const p = LS.get("ss-gfx", null);
  if (p === "auto" || p === "high" || p === "low") return p;
  if (p === "normal") return "high";
  return "auto";
}
let GFX = readGfxPref();
let LOW = GFX === "low";
let autoDropped = false;
function gfxLabel() { return GFX === "auto" ? T_("אוטו") : GFX === "low" ? T_("חסכונית") : T_("מלאה"); }
function gfxIcon() { return GFX === "auto" ? "sparkles" : GFX === "low" ? "gauge" : "image"; }
function gfxColor() { return GFX === "low" ? "#ff7a00" : GFX === "auto" ? "#1f6fff" : "#1d2350"; }
function applyGfx(mode, fromAuto) {
  if (mode) GFX = mode;
  if (!fromAuto) { LS.set("ss-gfx", GFX); autoDropped = false; }
  if (GFX === "low") LOW = true;
  else if (GFX === "high") LOW = false;
  else if (!fromAuto) LOW = false;   // auto starts high again (new choice or a new race)
  document.body.classList.toggle("low", LOW);
  if (GAME && GAME.G) { GAME.G.low = LOW; GAME.G.resize(); }
}
function armAutoGfx(G) {
  let lowSec = 0;
  G.onFps = (fps) => {
    if (GFX !== "auto" || autoDropped) return;
    if (fps < 45) {
      lowSec += 1;
      if (lowSec >= 3) {
        autoDropped = true; LOW = true;
        document.body.classList.toggle("low", true);
        G.low = true; G.resize();
      }
    } else if (fps >= 50) lowSec = 0;
  };
}
let MUTE = !!LS.get("ss-mute", false);
let VOICE = LS.get("ss-voice", true) !== false;
let CID = LS.get("ss-cid", "");
if (!/^[a-z0-9]{12}$/.test(CID)) { CID = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + "000000000000").replace(/[^a-z0-9]/g, "").slice(0, 12); LS.set("ss-cid", CID); }
const cleanName = (s) => String(s || "").replace(/[<>&"'`\\\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);

/* ---------- sound + speech ---------- */
let AC = null;
function beep(fr, d = 0.12, type = "sine", v = 0.1, delay = 0) {
  if (MUTE) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === "suspended") AC.resume().catch(() => {});
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + delay;
    o.type = type; o.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) {}
}
const SFX = {
  tap: () => beep(520, 0.06, "triangle", 0.07), word: () => beep(880, 0.07, "triangle", 0.07), jump: () => beep(420, 0.08, "sine", 0.05),
  ok: () => { beep(660, 0.1, "triangle"); beep(990, 0.16, "triangle", 0.1, 0.09); }, no: () => beep(200, 0.22, "sawtooth", 0.05),
  tick: () => beep(880, 0.05, "square", 0.04), go: () => beep(1180, 0.3, "triangle", 0.12), hit: () => beep(140, 0.3, "square", 0.06),
  drop: () => beep(330, 0.1, "sine", 0.05), combo: () => [784, 988, 1319].forEach((fr, i) => beep(fr, 0.1, "triangle", 0.08, i * 0.07)),
  roll: () => beep(700 + Math.random() * 300, 0.03, "square", 0.025), win: () => [523, 659, 784, 1047].forEach((fr, i) => beep(fr, 0.18, "triangle", 0.1, i * 0.12))
};
const CAN_SPEAK = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
function speak(text) {
  if (!CAN_SPEAK || !text || MUTE || !VOICE) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.85;
    const vs = speechSynthesis.getVoices(), v = vs.find((x) => /^en[-_]US/i.test(x.lang)) || vs.find((x) => /^en/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); muDuck(1800); } catch (e) {}
}

/* ---------- layout: menus on a fixed stage scaled to fit; the race is full screen ---------- */
const stage = $("#stage"), vp = $("#vp");
stage.classList.toggle("ltr", DIR === "ltr");

/* A tap on Continue / Ready must fire even if a keyboard-dismiss resize replaces the button before click. */
function bindTap(el, fn) {
  if (!el) return;
  let lock = 0;
  const run = (e) => {
    if (lock) { if (e && e.cancelable) try { e.preventDefault(); } catch (x) {} return; }
    lock = 1;
    setTimeout(() => { lock = 0; }, 500);
    if (e) { if (e.cancelable) try { e.preventDefault(); } catch (x) {} try { e.stopPropagation(); } catch (x) {} }
    fn(e);
  };
  el.addEventListener("pointerdown", run);
  el.addEventListener("touchend", run, { passive: false });
  el.addEventListener("click", run);
}
function isTyping() {
  const a = document.activeElement;
  return !!(a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA") && a.type !== "button" && a.type !== "submit");
}
/* 1.3: a touch screen gets the joystick + jump button even on a big screen (tablet) */
const TOUCH = ("ontouchstart" in window) || (navigator.maxTouchPoints || 0) > 0 || !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
let MOBILE = false, SCALE = 1, MH = 844;
function fit() {
  const vv = window.visualViewport, vw = Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth), vh = Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight);
  document.documentElement.style.setProperty("--vh", vh + "px");
  const m = vw < 700 || vw / vh < 0.75;
  const changed = m !== MOBILE; MOBILE = m;
  stage.classList.toggle("m", m); stage.classList.toggle("d", !m); document.body.classList.toggle("low", LOW);
  if (m) { SCALE = Math.min(vw / 390, vh / 700); MH = Math.max(700, Math.round(vh / SCALE)); stage.style.height = MH + "px"; stage.style.left = Math.round((vw - 390 * SCALE) / 2) + "px"; stage.style.top = "0px"; }
  else { SCALE = Math.min(vw / 1280, vh / 720); stage.style.height = ""; stage.style.left = Math.round((vw - 1280 * SCALE) / 2) + "px"; stage.style.top = Math.round((vh - 720 * SCALE) / 2) + "px"; }
  stage.style.transform = `scale(${SCALE})`;
  return changed;
}
let VIEW = { name: "", render: null };
function show(name, render) { hideGame(); VIEW = { name, render }; vp.style.display = ""; render(); }
let rsz = 0;
let lastMH = 0;
const onRsz = () => { clearTimeout(rsz); rsz = setTimeout(() => {
    const ch = fit();
    if (VIEW.name === "game") { gameLayout(); lastMH = MH; return; }
    /* Keyboard open/close changes visualViewport height (MH) on Android. Do not re-render the join / name
       screens unless the layout actually flips between phone and desktop — fit() already relaid the stage.
       While a text field is focused, skip a height-only redraw so the caret and the typed value stay put. */
    const form = VIEW.name === "join" || VIEW.name === "character";
    if (!ch && (form || isTyping())) { lastMH = MH; return; }
    if ((ch || (MOBILE && MH !== lastMH)) && VIEW.render) VIEW.render();
    lastMH = MH;
  }, 120); };
window.addEventListener("resize", onRsz);
window.addEventListener("orientationchange", onRsz);
if (window.visualViewport) window.visualViewport.addEventListener("resize", onRsz);
/* fullscreen + landscape where the browser allows it (Android, desktop); iPhone Safari has neither, so we scroll the bars away and show the rotate hint */
const IOS = /iP(hone|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !/iPad/.test(navigator.userAgent) && window.innerWidth < 500);
const FS_API = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !/iP(hone|od)/.test(navigator.userAgent);
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const STANDALONE = (window.matchMedia && matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches) || navigator.standalone === true;
async function toggleFull() {
  SFX.tap();
  if (FS_API) {
    try {
      if (isFull()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const el = document.documentElement;
      await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen());
      try { if (screen.orientation && screen.orientation.lock && window.innerWidth < 900) await screen.orientation.lock("landscape"); } catch (e) {}
      return;
    } catch (e) {}
  }
  // no Fullscreen API (iPhone): hide what we can and explain
  try { window.scrollTo(0, 1); } catch (e) {}
  fsTip();
}
/* scale a dialog card so it always fits the visible screen (short Safari landscape included) */
function fitDlg(dlg) {
  const c = dlg.firstElementChild; if (!c) return;
  const vv = window.visualViewport, W = vv ? Math.min(innerWidth, vv.width) : innerWidth, Hh = vv ? Math.min(innerHeight, vv.height) : innerHeight;
  c.style.setProperty("--k2", "1");
  const k = Math.min(1.15, (W * 0.95) / c.offsetWidth, (Hh * 0.95) / c.offsetHeight);
  c.style.setProperty("--k2", k.toFixed(3));
}
function fsTip() {
  const old = $("#fsTip"); if (old) { old.remove(); return; }
  const d = document.createElement("div"); d.id = "fsTip"; d.className = "menu-dlg";
  d.innerHTML = `<div class="card fs-tip" style="--k2:${Math.min(1.15, Math.max(0.7, Math.min(window.innerWidth, window.innerHeight) / 400))}"><h3>${ico("max", 24, 2.8)}<span>מסך מלא</span></h3>
    <p>${ico("phone-rot", 20, 2.6)}<span>סובבו את הטלפון לרוחב</span></p>
    <p>${ico("arrow-up", 20, 2.8)}<span>באייפון: לחצו על כפתור השיתוף ובחרו "הוספה למסך הבית". המשחק ייפתח משם במסך מלא, בלי סרגלי הדפדפן.</span></p>
    <button class="btn green" id="fsOk">${ico("check", 22, 3)}<span>הבנתי</span></button></div>`;
  (document.getElementById("game") || document.body).appendChild(d); fitDlg(d);
  $("#fsOk", d).onclick = () => d.remove();
}
const fullBtn = (cls = "pill iconbtn") => STANDALONE ? "" : `<button class="${cls} fsbtn" id="bFull" aria-label="מסך מלא" title="מסך מלא" style="padding:0;justify-content:center">${ico(isFull() ? "min" : "max", 22, 2.6)}</button>`;
document.addEventListener("fullscreenchange", () => { const b = $("#bFull"); if (b) b.innerHTML = ico(isFull() ? "min" : "max", 22, 2.6); onRsz(); });
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("#bFull"); if (b) { e.preventDefault(); toggleFull(); } });

/* the outline is a separate layer behind the gradient letters, so it can never eat into them */
const logoW = (cls, t) => `<span class="lw"><span class="bk" aria-hidden="true">${t}</span><span class="${cls}">${t}</span></span>`;
const logo = (size, st = 9, sh = 7, stack) => `<div class="logo" translate="no" style="font-size:${size}px;--st:${st}px;--sh:${sh}px">${logoW("s1", "Sentence")}${stack ? "<br>" : " "}${logoW("s2", "Sprint")}</div>`;
const backHub = (short) => `<a class="pill" id="bHub" href="${HUB}" title="חזרה לאנגלישיה">${ico(BACK, 20, 2.8)}<span>${MOBILE || short ? "אנגלישיה" : "חזרה לאנגלישיה"}</span></a>`;
const soundBtn = () => `<button class="pill iconbtn" id="bSound" aria-label="צליל" title="צליל" style="padding:0;justify-content:center">${ico(MUTE ? "volume-x" : "volume-on", 22, 2.6)}</button>`;
const gfxBtn = () => `<button class="pill gfxbtn" id="bGfx" aria-pressed="${GFX !== "auto"}" aria-label="גרפיקה: ${gfxLabel()}" title="גרפיקה: ${gfxLabel()}">${ico(gfxIcon(), 20, 2.6, gfxColor())}<span>${gfxLabel()}</span></button>`;
function topLeft() { return `<div class="grp">${soundBtn()}${VIEW.name === "home" || VIEW.name === "join" || VIEW.name === "char" ? "" : musicBtnHTML("pill iconbtn")}${gfxBtn()}${fullBtn()}<span id="langSlot"></span>${MOBILE ? "" : '<span class="brand" id="engSlot"><i></i>Englishia</span>'}</div>`; }
function wireTop() {
  const s = $("#bSound"), g = $("#bGfx");
  if (s) s.onclick = () => { MUTE = !MUTE; LS.set("ss-mute", MUTE); s.innerHTML = ico(MUTE ? "volume-x" : "volume-on", 22, 2.6); if (!MUTE) SFX.tap(); else try { speechSynthesis.cancel(); } catch (e) {} musicBtnRefresh(); musicSync(); };
  if (g) g.onclick = () => { applyGfx(GFX_CYCLE[(GFX_CYCLE.indexOf(GFX) + 1) % GFX_CYCLE.length]); fit(); VIEW.render && VIEW.render(); };
  try { if (window.EnglishiaLang && $("#langSlot")) EnglishiaLang.mount("#langSlot"); } catch (e) {}
  try { if (window.EnglishiaAuth && $("#engSlot") && VIEW.name === "home") { $("#engSlot").innerHTML = ""; EnglishiaAuth.mountMenu("#engSlot"); } } catch (e) {}
}
window.SSApp = { onAuth() { if (VIEW.name === "home") wireTop(); } };
function credit() {
  const l1 = `© 2026 Amir · Englishia · All rights reserved · Sentence Sprint ${VERSION}${DEMO ? " (demo)" : ""}`;
  const l2 = `© 2026 אמיר · אינגלישיה · כל הזכויות שמורות · ${DEMO ? "גרסת דמו" : "גרסה"} ${VERSION}`;
  return `<div class="credit" id="ss-credit"><div dir="ltr" translate="no">${esc(l1)}</div><div dir="rtl">${esc(l2)}</div></div>`;
}
const bgDiv = () => `<div class="bg" style="background-image:url(${IMG_BASE}${MOBILE ? "menu-port" : "menu-land"}.jpg)"></div>`;

/* ================= SCREENS ================= */
/* ---------- 01 home ---------- */
function homeScreen() {
  leaveAll();
  if (location.search.includes("code=")) try { history.replaceState(null, "", location.pathname + (TEST ? "?test=1" : "")); } catch (e) {}
  show("home", () => {
    // phone: logo, buttons, the "how to" strip and the runners are stacked top to bottom, so nothing can overlap at any height
    const top = Math.max(204, Math.min(300, MH - 430)), howTop = top + 168;
    const how = `<div class="howto" style="${MOBILE ? "top:" + howTop + "px" : ""}"><span><i class="hi orange">${ico("arrow-up", 16, 3, "#fff")}</i>קופצים בין הקומות</span><span><i class="hi pink">${ico("puzzle", 16, 2.6, "#fff")}</i>אוספים מילים ובונים משפט</span><span><i class="hi yellow">${ico("zap", 16, 2.6, "#fff")}</i>זוכים בכוח-על</span></div>`;
    if (MOBILE) {
      const charH = Math.min(210, MH - howTop - 120);
      stage.innerHTML = `<section class="scr" id="s-home">${bgDiv()}
        <div class="topbar"><div class="grp"><span id="langSlot"></span>${fullBtn()}</div><div class="grp">${backHub()}</div></div>
        <div class="home-logo" style="top:${Math.max(62, top - 232)}px">${logo(top < 250 ? 50 : 58, 5, 4, true)}<div style="margin-top:10px"><span class="ribbon" style="font-size:20px">ספרינט המשפטים</span></div></div>
        <div class="mbtns" style="top:${top}px">
          <button class="btn green" id="go-join">${ico("hash", 24, 3)}<span>הצטרפות עם קוד</span></button>
          <button class="btn blue" id="go-online" data-teacher-host="1">${ico("globe", 24, 2.8)}<span>פתיחת חדר אונליין</span></button>
        </div>
        ${how}
        ${charH >= 70 ? `<div class="m-chars" style="height:${charH}px;align-items:flex-end;bottom:${MH - howTop - 52 - charH > 60 ? 50 : 44}px">${["gal", "zik", "fox"].map((c) => `<img src="${IMG_BASE}cheer-${c}.png" alt="" style="height:${charH}px">`).join("")}</div>` : ""}
        <div style="position:absolute;top:22px;right:20px;display:none"></div>
        ${credit()}</section>`;
    } else {
      const cards = [["online", "globe", "blue", "פתח חדר אונליין", "כל תלמיד רץ מהמחשב או מהטלפון שלו, מכל מקום"],
        ["present", "projector", "pink", "פתח חדר במצב הצגה", "המירוץ על המקרן, התלמידים משחקים מהטלפון"],
        ["join", "hash", "green", "הצטרף עם קוד", "קיבלתם קוד מהמורה? הכניסו אותו כאן"]];
      stage.innerHTML = `<section class="scr" id="s-home">${bgDiv()}
        <div class="topbar">${topLeft()}<div class="grp">${backHub()}</div></div>
        <div class="home-logo" style="top:52px">${logo(96)}<div style="margin-top:14px"><span class="ribbon">ספרינט המשפטים</span></div></div>
        <div class="home-cards">${cards.map(([k, i, c, t, s]) => `<button class="card hcard" id="go-${k}"${k!=="join"?" data-teacher-host=\"1\"":""}><span class="hi ${c}">${ico(i, 24, 2.6, "#fff")}</span><span class="go ${c}">${ico(FWD, 18, 3, "#fff")}</span><div class="t">${t}</div><div class="s">${s}</div></button>`).join("")}</div>
        ${how}
        <div class="home-chars">${["gal", "zik", "ale", "saar", "fox", "bear"].map((c) => `<img src="${IMG_BASE}cheer-${c}.png" alt="">`).join("")}</div>
        ${credit()}</section>`;
    }
    wireTop();
    const go = (k) => { SFX.tap(); if (k === "join") joinScreen(""); else { if (window.EnglishiaTeacher && !EnglishiaTeacher.canHost()) return; createRoom(k); } };
    $$("[id^=go-]").forEach((b) => (b.onclick = () => go(b.id.slice(3))));
  });
}

/* ---------- join with a code ---------- */
function joinScreen(code, err) {
  leaveAll();
  let live = String(code || "").replace(/\D/g, "").slice(0, 6);
  let liveErr = err || "";
  let focusI = live.length < 6 ? live.length : 5;
  let boxOn = !err;
  let joining = false;
  show("join", () => {
    const d = live.padEnd(6, " ");
    const spin = joining ? `<span class="join-spin" aria-hidden="true"></span>` : `${ico("play", 24, 2.6, "#fff", "#fff")}`;
    stage.innerHTML = `<section class="scr" id="s-join">${bgDiv()}
      <div class="topbar"><div class="grp"><span id="langSlot"></span></div><div class="grp">${backHub()}<button class="pill iconbtn" id="bBack" aria-label="חזרה" style="padding:0;justify-content:center">${ico(BACK, 22, 2.8)}</button></div></div>
      <div class="card joincard" style="${MOBILE ? "width:350px;top:140px" : ""}">
        <div style="font:900 ${MOBILE ? 26 : 32}px var(--ui)">הקלידו את קוד החדר</div>
        <div class="codein">${[0, 1, 2, 3, 4, 5].map((i) => `<input inputmode="numeric" maxlength="6" pattern="[0-9]*" aria-label="digit ${i + 1}" value="${d[i].trim()}" style="${MOBILE ? "width:46px;height:58px;font-size:30px" : ""}">`).join("")}</div>
        <div class="err" id="jerr">${esc(liveErr || "")}</div>
        <button class="btn green" id="bJoin" style="width:100%;margin-top:12px"${joining ? " disabled aria-busy=\"true\"" : ""}>${spin}<span>המשך</span></button>
      </div>${credit()}</section>`;
    wireTop();
    const ins = $$(".codein input");
    const read = () => { live = ins.map((x) => x.value.replace(/\D/g, "")).join("").replace(/\D/g, "").slice(0, 6); return live; };
    const paint = (digits, start) => {
      const t = String(digits || "").replace(/\D/g, "").slice(0, 6);
      if (start > 0) {
        const prefix = ins.slice(0, start).map((x) => x.value.replace(/\D/g, "").slice(0, 1)).join("");
        live = (prefix + t).replace(/\D/g, "").slice(0, 6);
      } else live = t;
      ins.forEach((x, j) => { x.value = live[j] || ""; });
      focusI = live.length < 6 ? live.length : 5;
      return live;
    };
    const focusBox = () => { const el = ins[Math.min(Math.max(0, focusI), 5)] || ins[0]; try { el.focus(); if (el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} };
    ins.forEach((inp, i) => {
      inp.oninput = () => {
        const raw = inp.value.replace(/\D/g, "");
        if (raw.length > 1) paint(raw, i);
        else { inp.value = raw.slice(-1); read(); focusI = inp.value && ins[i + 1] ? i + 1 : i; }
        boxOn = true;
        if (liveErr && live.length === 6) { liveErr = ""; const e = $("#jerr"); if (e) e.textContent = ""; }
        try { (ins[focusI] || inp).focus(); } catch (e) {}
      };
      inp.onkeydown = (e) => {
        if (e.key === "Backspace" && !inp.value && ins[i - 1]) { ins[i - 1].value = ""; focusI = i - 1; try { ins[i - 1].focus(); } catch (x) {} read(); e.preventDefault(); }
        if (e.key === "Enter") go();
        if (e.key === "ArrowLeft" && ins[i - 1]) { focusI = i - 1; ins[i - 1].focus(); }
        if (e.key === "ArrowRight" && ins[i + 1]) { focusI = i + 1; ins[i + 1].focus(); }
      };
      inp.onpaste = (e) => { const t = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6); if (t) { e.preventDefault(); paint(t, 0); boxOn = true; try { (ins[focusI] || ins[5]).focus(); } catch (x) {} } };
      inp.onfocus = () => { boxOn = true; focusI = i; };
    });
    const go = () => {
      read();
      if (joining) return;
      if (live.length !== 6) {
        liveErr = T_("הקוד צריך 6 ספרות");
        const e = $("#jerr"); if (e) e.textContent = liveErr;
        return;
      }
      joining = true; liveErr = "";
      const btn = $("#bJoin");
      if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); btn.innerHTML = `<span class="join-spin" aria-hidden="true"></span><span>המשך</span>`; }
      SFX.tap();
      characterScreen({ code: live });
    };
    $("#bBack").onclick = () => homeScreen();
    bindTap($("#bJoin"), go);
    if (!joining && (boxOn || !liveErr)) setTimeout(focusBox, 50);
  });
}

/* ---------- 03 character + name ---------- */
function characterScreen(o) {
  ensureRunImages();
  let name = LS.get("ss-name", "");
  try { if (!name && window.EnglishiaAuth && EnglishiaAuth.user) name = cleanName(EnglishiaAuth.user.displayName || EnglishiaAuth.user.username); } catch (e) {}
  let ch = LS.get("ss-ch", "zik"); if (!CH[ch]) ch = "zik";
  const code = o.code || (H ? H.code : "");
  let caret = (name || "").length, nameOn = false;
  show("character", () => {
    const grid = CHARS.map((c) => `<button class="chc ${c.id === ch ? "on" : ""}" data-ch="${c.id}" aria-pressed="${c.id === ch}"><img src="${IMG_BASE}cheer-${c.id}.png" alt="">${c.id === ch ? `<span class="ok">${ico("check", 16, 3.4, "#fff")}</span>` : ""}<div class="n">${c.he}</div></button>`).join("");
    const pc = CHAR_COLORS[ch];
    const roomPill = code ? `<span class="pill"><span>חדר</span> <b class="en">${code.slice(0, 3)} ${code.slice(3)}</b></span>` : "";
    const backBtn = `<button class="pill iconbtn" id="bBack" aria-label="${o.change ? "חזרה לחדר" : "חזרה לתפריט"}" title="${o.change ? "חזרה לחדר" : "חזרה לתפריט"}" style="padding:0;justify-content:center">${ico(BACK, 22, 2.8)}</button>`;
    if (MOBILE) {
      const gh = 2 * 128 + 8 + 30, top = 70, room = MH - top - 162 - (gh + 20) - 96, showPrev = room >= 110, prevH = showPrev ? Math.max(130, Math.min(300, room)) : -10;   // 1.1.1: short Safari heights
      stage.innerHTML = `<section class="scr" id="s-char">${bgDiv()}
        <div class="topbar"><div class="grp"><span id="langSlot"></span></div><div class="grp">${backHub()}${backBtn}</div></div>
        <div class="ttl" style="position:absolute;top:${top - 4}px;left:0;right:0;text-align:center;font-size:30px">בחרו רץ ושם</div>
        ${showPrev ? `<div class="card mcard" style="top:${top + 58}px;height:${prevH}px;padding:0;overflow:hidden;background:linear-gradient(180deg,#e9f5ff,#fff)">
          <span class="btn sm orange" style="position:absolute;top:10px;inset-inline-start:12px;z-index:2">${CH[ch].he}</span>
          <img src="${IMG_BASE}cheer-${ch}.png" alt="" style="position:absolute;left:50%;transform:translateX(-50%);bottom:6px;height:${prevH - 14}px"></div>` : ""}
        <div style="position:absolute;left:16px;right:16px;top:${top + 68 + prevH}px">
          <label class="sub" for="nameIn" style="margin-bottom:4px">השם שלי במירוץ</label>
          <div class="inp" style="height:50px">${ico("user", 22, 2.6, "#8b93b8")}<input id="nameIn" maxlength="12" autocomplete="off" value="${esc(name)}"><span class="cc" id="nc">${name.length}/12</span></div>
          <div class="err" id="nerr"></div></div>
        <div class="card mcard" style="top:${top + 162 + prevH}px;padding:10px"><div class="ch-grid">${grid}</div></div>
        <button class="btn orange" id="bReady" style="position:absolute;left:24px;right:24px;bottom:18px;font-size:24px">${ico("zap", 24, 2.6, "#fff", "#fff")}<span>מוכנים לזנק!</span></button>
      </section>`;
    } else {
      stage.innerHTML = `<section class="scr" id="s-char">${bgDiv()}
        <div class="topbar"><div class="grp">${soundBtn()}<span id="langSlot"></span>${roomPill}</div><div class="grp"><span class="ttl" style="font-size:34px">בחרו רץ ושם</span>${backHub()}${backBtn}</div></div>
        <div class="card ch-prev"><span class="btn sm orange nm">${CH[ch].he}</span><div class="spot"></div><div class="big"><img src="${IMG_BASE}cheer-${ch}.png" alt=""></div>
          <div class="namebox"><label for="nameIn">השם שלי במירוץ</label><div class="inp">${ico("user", 24, 2.6, "#8b93b8")}<input id="nameIn" maxlength="12" autocomplete="off" value="${esc(name)}"><span class="cc" id="nc">${name.length}/12</span></div><div class="err" id="nerr"></div></div></div>
        <div class="card ch-grid-c"><h3 style="font:900 20px var(--ui);display:flex;gap:9px;align-items:center"><span class="hi pink">${ico("shirt", 20, 2.6, "#fff")}</span>בחרו את הרץ שלכם</h3><div class="ch-grid">${grid}</div></div>
        <button class="btn orange readybtn" id="bReady">${ico("zap", 26, 2.6, "#fff", "#fff")}<span>מוכנים לזנק!</span></button>
      </section>`;
    }
    wireTop();
    $("#bBack").onclick = () => { SFX.tap(); if (o.change && (PS.code || H)) lobbyScreen(); else leaveToMenu(); };
    const inp = $("#nameIn");
    const syncName = () => { name = cleanName(inp.value); const nc = $("#nc"); if (nc) nc.textContent = inp.value.length + "/12"; try { caret = inp.selectionStart; } catch (e) {} };
    inp.oninput = syncName;
    inp.onfocus = () => { nameOn = true; };
    inp.onblur = () => { nameOn = false; try { caret = inp.selectionStart; } catch (e) {} };
    inp.onkeydown = (e) => { if (e.key === "Enter") goReady(); };
    $$("[data-ch]").forEach((b) => (b.onclick = () => { ch = b.dataset.ch; name = cleanName(inp.value); SFX.tap(); VIEW.render(); }));
    const goReady = () => {
      name = cleanName(inp.value);
      if (!name) { const e = $("#nerr"); if (e) e.textContent = T_("כתבו שם (עד 12 תווים)"); inp.focus(); return; }
      LS.set("ss-name", name); LS.set("ss-ch", ch); SFX.go();
      if (o.host || (o.change && PS.local && H)) hostJoinLocal(name, ch); else if (o.change && PS.code) { PS.name = name; PS.ch = ch; sendHello(); waitScreen(); } else playerJoin(o.code, name, ch);
    };
    bindTap($("#bReady"), goReady);
    if (nameOn) { try { inp.focus(); const c = Math.max(0, Math.min(caret, inp.value.length)); if (inp.setSelectionRange) inp.setSelectionRange(c, c); } catch (e) {} }
    else if (!name) setTimeout(() => { try { inp.focus(); } catch (e) {} }, 60);
  });
}

/* ================= HOST (teacher's projector, or the student who opened an online room) ================= */
let H = null;
const newCode = () => String(100000 + Math.floor(Math.random() * 900000));
function createRoom(mode) {
  leaveAll();
  H = { code: newCode(), mode, set: Object.assign({}, PREF), ph: "lobby", players: new Map(), net: null, status: "", race: 0, seed: 0,
    startAt: 0, endAt: 0, firstFin: 0, finCount: 0, feed: [], lastN: 0, lastSnN: 0, L: null, qid: 0, banned: new Set(), presenter: true };   // 1.3.12: the room creator is the host/presenter, never a player and never a slot
  syncBugRoom();
  hostConnect();
  H.timer = setInterval(hostTick, 250);
  H.beat = setInterval(() => hostBroadcast(true), 2500);
  H.snapT = setInterval(hostSnap, 100);
  if (mode === "online" && !H.presenter) characterScreen({ host: true }); else lobbyScreen();
}
function hostConnect() {
  try { H.net && H.net.close(); } catch (e) {}
  H.net = SSNet.host(H.code, hostRecv, (k) => {
    if (!H) return;
    if (k === "taken") { H.code = newCode(); syncBugRoom(); hostConnect(); if (VIEW.name === "lobby") VIEW.render(); return; }
    H.status = k; const el = $("#netst"); if (el) el.outerHTML = netBadge();
  });
}
function netBadge() { const k = H ? H.status : ""; return `<span class="netst ${k === "peer" || k === "relay" ? "ok" : ""}" id="netst"><i></i><span>${k === "peer" || k === "relay" ? "מחובר" : k === "ntfy" ? "מחובר (גיבוי)" : "מתחבר…"}</span></span>`; }
const joinURL = () => location.origin + location.pathname + "?code=" + (H ? H.code : "");
function addPlayer(cid, name, ch, local) {
  let p = H.players.get(cid);
  if (p) { p.on = true; p.last = now(); if (H.ph === "lobby") { p.name = name; p.ch = ch; } return p; }
  if (H.ph === "end") return "late";   // 1.2: joining mid-race is fine (you start at the start line); only the results screen is closed
  if (H.players.size >= MAX_PLAYERS) return "full";
  const pid = H.players.size ? Math.max(...[...H.players.values()].map((x) => x.pid)) + 1 : 1;
  p = { cid, pid, name, ch, on: true, last: now(), local: !!local };
  resetStats(p);
  H.players.set(cid, p); SFX.tap();
  return p;
}
function resetStats(p) { Object.assign(p, { combo: 0, pts: 0, sents: 0, words: 0, pus: 0, fin: 0, finT: 0, x: 260, y: 510, f: 0, posT: 0, held: null, shieldUntil: 0, lastSent: 0, seen: new Set(), q: null, used: new Set(), lastAns: 0 }); }
function hostRecv(m, cid) {
  if (!H || !m || typeof m !== "object" || typeof cid !== "string" || cid.length > 40) return;
  const p = H.players.get(cid);
  if (m.t === "hello") {
    if (H.banned.has(cid)) { H.net.send(cid, { t: "kick" }); return; }   // removed by the teacher: this device cannot come back into this room
    const name = cleanName(m.name) || "Player", ch = CH[m.ch] ? m.ch : "zik";
    const isNew = !H.players.has(cid);
    const r = addPlayer(cid, name, ch, false);
    if (r === "late" || r === "full") { H.net.send(cid, { t: r }); H.net.forget(cid); return; }
    H.net.send(cid, { t: "you", pid: r.pid, x: Math.round(r.x), y: Math.round(r.y), race: H.race, held: r.held });
    if (H.ph === "race" && isNew && (H.set.md || "b") !== "b" && QZ && H.rnd) hostNextQ(r, H.L.start + 560);   // late joiner in a quiz mode: first question
    if (H.ph === "race" && r.q && !r.q.done) setTimeout(() => { if (H && r.q && !r.q.done) H.net.send(cid, pubQ(r.q)); }, 400);
    hostBroadcast(); hostView();
  } else if (m.t === "p") hostPos(p, m);
  else if (m.t === "sent") hostSentence(p, m);
  else if (m.t === "use") hostUse(p, m);
  else if (m.t === "ans") hostAnswer(p, m);
  else if (m.t === "mq") hostMoveQ(p, m);
  else if (m.t === "qq") hostResendQ(p, m);
  else if (m.t === "skq") hostSkipQ(p, m);
  else if (m.t === "leave") { if (p) hostDrop(cid); H.net.forget(cid); }   // the player pressed the exit button: gone for good (no ban)
  else if (m.t === "ping") { if (p) { const was = p.on; p.on = true; p.last = now(); if (!was) { hostBroadcast(); hostView(); } } }
  else if (m.t === "bye" || m.t === "_drop") {
    if (!p) return;
    if (m.t === "bye" && H.ph === "lobby") { H.players.delete(cid); H.net.forget(cid); } else p.on = false;
    hostBroadcast(); hostView();
  }
}
const toPlayer = (p, m) => { if (p.local) playerOnMsg(m, true); else H.net.send(p.cid, m); };
/* positions come from each runner's own device; the host only keeps them believable */
function hostPos(p, m) {
  if (!p || H.ph !== "race") return;
  const t = now(); p.on = true; p.last = t;
  let x = Number(m.x), y = Number(m.y); if (!isFinite(x) || !isFinite(y)) return;
  if (t < H.startAt) x = Math.min(x, H.L.start);
  const dt = p.posT ? (t - p.posT) / 1000 : 1, maxV = (GEN[H.set.level] || GEN.normal).speed * 1.6;
  if (x > p.x + maxV * dt + 160) x = p.x + maxV * dt + 160;
  p.x = Math.max(p.x - 400, x); p.y = Math.max(-200, Math.min(760, y)); p.f = (Number(m.f) | 0) & 0x3ffff; p.posT = t;   // 1.3.4: room for F.rocket (16384) and F.bolt (32768)
  if (p.shieldUntil > t) p.f |= F.shield;
  if (!p.fin && p.x >= H.L.finish && t >= H.startAt) { hostFinish(p); if (p.q) { p.q = null; toPlayer(p, { t: "q", r: H.race, q: 0 }); projQ(p); } }
}
function hostFinish(p) {
  H.finCount++; p.fin = H.finCount; p.finT = now();
  const bonus = Math.round(([25, 15, 10][p.fin - 1] || 5) * levelOf(H.set.level).mul);
  p.pts += bonus;
  if (p.fin === 1) { H.firstFin = now(); H.endAt = Math.min(H.endAt, now() + 20000); }
  toPlayer(p, { t: "fin", place: p.fin, bonus });
  hostBroadcast(); hostView();
}
function hostSentence(p, m) {
  if (!p || H.ph !== "race" || now() < H.startAt || (H.set.md || "b") !== "b") return;
  const k = m.k | 0;
  const words = Array.isArray(m.w) ? m.w.slice(0, 12).map((w) => String(w).toLowerCase().slice(0, 20)) : [];
  if (now() - p.lastSent < 500) return toPlayer(p, { t: "sr", k, ok: 0, why: "fast" });
  p.lastSent = now();
  const [lo, hi] = LENS[H.set.wl] || LENS.m;
  let ok = words.length >= lo && words.length <= hi && words.every(knownWord) && check(words).ok;
  const key = words.join(" ");
  if (ok && p.seen.has(key)) return toPlayer(p, { t: "sr", k, ok: 0, why: "dup" });
  if (!ok) { p.combo = 0; return toPlayer(p, { t: "sr", k, ok: 0, why: words.length < lo ? "short" : "bad" }); }
  p.seen.add(key);
  // golden word: the client names the bubble ids; the host checks them against its own copy of the track
  let gold = 0;
  if (H.set.gold && Array.isArray(m.g)) for (const id of m.g.slice(0, 12)) { const b = H.L && H.L.bubbles[id | 0]; if (b && b.g && b.id === (id | 0) && words.includes(b.w)) { gold = 1; break; } }
  p.combo = (p.combo || 0) + 1;
  const pts = sentencePts(words.length, levelOf(H.set.level).mul, p.combo, gold);
  p.pts += pts; p.sents++; p.words += words.length;
  let pu = null;
  if (H.set.pu) {
    const ahead = [...H.players.values()].some((q) => q !== p && !q.fin && q.x > p.x && (q.on || q.local));
    const pool = ahead ? PU_KEYS : PU_KEYS.filter((x) => PU[x].boost);
    pu = pool[Math.floor(Math.random() * pool.length)];
    p.held = pu;
  }
  toPlayer(p, { t: "sr", k, ok: 1, pts, pu, n: words.length, base: BASE_PTS(words.length), cm: comboMul(p.combo), c: p.combo, gd: gold });
  H.feed.push({ n: p.name, ch: p.ch, s: pretty(words), pts, gd: gold, c: p.combo }); if (H.feed.length > 6) H.feed.shift();
  broadcastFx({ t: "fx", k: "yay", a: p.pid, b: p.pid, gd: gold });
  hostBroadcast(); hostView();
}
/* ---------- 1.1 Balloons / Translation: the host keeps every player's question and its answer ---------- */
const pubQ = (q) => ({ t: "q", r: H.race, q: q.id, k: q.k, tx: q.tx, te: q.te, tc: q.tc, o: q.o, x: q.x, g: q.g });
function projQ(p) { if (H && (H.mode === "present" || H.presenter) && PROJ) PROJ.setQ(p.pid, p.q && !p.q.done ? { id: p.q.id, o: p.q.o, x: p.q.x, g: p.q.g } : null); }
function hostNextQ(p, ax) {
  if (!QZ || !H || H.ph !== "race" || (H.set.md || "b") === "b") return;
  if (p.fin) { p.q = null; toPlayer(p, { t: "q", r: H.race, q: 0 }); projQ(p); return; }
  const q = QZ.makeQuestion(H.set.md, H.set.level, H.rnd || Math.random, p.used, H.set.grade);
  const n = H.set.dens === "f" ? 3 : q.o.length;                 // "few": 1 right + 2 wrong balloons
  while (q.o.length > n) { let j; do j = Math.floor(Math.random() * q.o.length); while (j === q.a); q.o.splice(j, 1); if (j < q.a) q.a--; }
  q.id = ++H.qid; q.x = Math.round(Math.max(H.L.start + 300, Math.min(ax, H.L.finish - 160)));
  q.g = H.set.gold && Math.random() < 0.1 ? 1 : 0;                // golden balloons: double points
  p.q = q;
  toPlayer(p, pubQ(q)); projQ(p);
}
function qFeedText(q) {
  const a = q.o[q.a];
  if (q.k === "gap") return q.tx.replace("___", a);
  if (q.k === "def") return a;
  return `${q.tx} ${q.k === "opp" ? "↔" : q.k === "syn" ? "=" : "→"} ${a}`;
}
function hostAnswer(p, m) {
  if (!p || H.ph !== "race" || now() < H.startAt || !p.q || p.q.done || (m.q | 0) !== p.q.id) return;
  if (now() - p.lastAns < 250) return;
  const q = p.q, i = m.i | 0; if (i < 0 || i >= q.o.length) return;
  p.lastAns = now(); q.done = 1; p.words++;
  const ok = i === q.a; let pts = 0, pu = null;
  if (ok) {
    p.combo = (p.combo || 0) + 1;
    pts = qPts(levelOf(H.set.level).mul, p.combo, q.g); p.pts += pts; p.sents++;
    if (H.set.pu) {
      const ahead = [...H.players.values()].some((o) => o !== p && !o.fin && o.x > p.x && (o.on || o.local));
      const pool = (ahead ? PU_KEYS : PU_KEYS.filter((x) => PU[x].boost)).filter((x) => x !== "magnet");   // a magnet would grab a wrong balloon
      pu = pool[Math.floor(Math.random() * pool.length)]; p.held = pu;
    }
    H.feed.push({ n: p.name, ch: p.ch, s: qFeedText(q).slice(0, 70), pts, gd: q.g, c: p.combo }); if (H.feed.length > 6) H.feed.shift();
    broadcastFx({ t: "fx", k: "yay", a: p.pid, b: p.pid, gd: q.g });
  } else p.combo = 0;
  toPlayer(p, { t: "ar", q: q.id, ok: ok ? 1 : 0, i, a: q.a, pts, pu, cm: comboMul(p.combo), c: p.combo, gd: q.g });
  if ((H.mode === "present" || H.presenter) && PROJ) { const set = PROJ.qbs.get(p.pid); if (set && set.id === q.id) PROJ.popBalloons(set, ok ? null : i, ok); }
  // the next question floats in ahead of the runner (the device's own position, kept believable)
  let x = Number(m.x); x = isFinite(x) ? Math.max(p.x - 150, Math.min(p.x + 900, x)) : p.x;
  const race = H.race, qid = q.id;
  setTimeout(() => { if (H && H.race === race && H.ph === "race" && p.q && p.q.id === qid) hostNextQ(p, x + Q_AHEAD); }, ok ? 650 : 450);
  hostBroadcast(); hostView();
}
/* a device that waits too long for its next question (a lost message) asks again */
function hostResendQ(p, m) {
  if (!p || H.ph !== "race" || (H.set.md || "b") === "b" || p.fin || now() < H.startAt) return;
  const id = m.q | 0;
  if (!p.q) return hostNextQ(p, p.x + 360);
  if (!p.q.done) return toPlayer(p, pubQ(p.q));
  if (p.q.id === id && now() - p.lastAns > 900) hostNextQ(p, p.x + 360);
}
/* 1.2: skip a question (no points, no penalty, the combo stays). A player asks for it; the teacher can skip it for everybody. */
function hostSkipQ(p, m) {
  if (!p || H.ph !== "race" || H.set.sk === false || (H.set.md || "b") === "b" || !p.q || p.q.done || p.fin || now() < H.startAt || (m && (m.q | 0) !== p.q.id)) return;
  if (now() - (p.lastSk || 0) < 700) return; p.lastSk = now(); p.sk = (p.sk || 0) + 1;
  const mx = Number(m && m.x), ax = isFinite(mx) && mx ? Math.min(p.x + 900, Math.max(p.x - 150, mx)) + Q_AHEAD : p.x + Q_AHEAD;
  p.q.done = 1; hostNextQ(p, ax);
}
/* 1.3: how far ahead of the runner a new question's balloons appear (world px; ~2.5 s of running) */
const Q_AHEAD = 600;
function hostSkipAll() {
  if (!H || H.ph !== "race" || H.set.sk === false || (H.set.md || "b") === "b" || now() < H.startAt) return;
  for (const p of H.players.values()) if (p.q && !p.q.done && !p.fin) { p.q.done = 1; p.sk = (p.sk || 0) + 1; hostNextQ(p, p.x + Q_AHEAD); }
}
/* 1.2: the teacher removes a player (lobby or mid-race). Only this device's identity is blocked from coming back. */
function hostKick(cid) {
  if (!H) return false;
  const p = H.players.get(cid); if (!p || p.local) return false;
  H.banned.add(cid);
  try { H.net.send(cid, { t: "kick" }); } catch (e) {}
  const net = H.net; setTimeout(() => { try { net.forget(cid); } catch (e) {} }, 1500);
  return hostDrop(cid);
}
/* remove a player from the room (kicked, or left): the track, the board and the end-of-race check follow */
function hostDrop(cid) {
  if (!H) return false;
  const p = H.players.get(cid); if (!p || p.local) return false;
  if (H.ph === "end") { p.on = false; hostBroadcast(); hostView(); return true; }   // results are final
  H.players.delete(cid);
  if (PROJ) { try { PROJ.remote.delete(p.pid); PROJ.qbs.delete(p.pid); if (PROJ.watch === p.pid) { PROJ.watch = 0; } } catch (e) {} }
  hostBroadcast(); hostView();
  return true;
}
function hostMoveQ(p, m) {
  if (!p || H.ph !== "race" || !p.q || p.q.done || (m.q | 0) !== p.q.id) return;
  const x = Number(m.x); if (!isFinite(x)) return;
  p.q.x = Math.round(Math.max(p.x - 200, Math.min(p.x + 1200, Math.min(x, H.L.finish - 160)))); projQ(p);
}
/* boosts help the owner; attacks hit only the runner directly ahead (nearest one in front who has not finished) */
function hostUse(p, m) {
  if (!p || H.ph !== "race" || !p.held || m.k !== p.held) return p && toPlayer(p, { t: "ur", k: m.k, ok: 0, why: "none" });
  const k = p.held;
  if (PU[k].boost) {
    p.held = null; p.pus++;
    if (k === "shield") p.shieldUntil = now() + DUR.shield * 1000;
    toPlayer(p, { t: "ur", k, ok: 1 });
    broadcastFx({ t: "fx", k, a: p.pid, b: p.pid });
    broadcastFx({ t: "fx", k: "yay", a: p.pid, b: p.pid });
    return;
  }
  let target = null;
  for (const q of H.players.values()) { if (q === p || q.fin || !(q.on || q.local) || q.x <= p.x) continue; if (!target || q.x < target.x) target = q; }
  if (!target) return toPlayer(p, { t: "ur", k, ok: 0, why: "ahead" });
  p.held = null; p.pus++;
  let blocked = 0;
  if (target.shieldUntil > now()) { blocked = 1; target.shieldUntil = 0; }
  toPlayer(p, { t: "ur", k, ok: 1, b: target.pid, bn: target.name, bl: blocked });
  broadcastFx({ t: "fx", k, a: p.pid, b: target.pid, bl: blocked, an: p.name });
}
function broadcastFx(m) {
  H.lastFx = m;
  if (H.net) H.net.broadcast(m, true);
  const me = [...H.players.values()].find((x) => x.local); if (me) playerOnMsg(m, true);
  if ((H.mode === "present" || H.presenter) && PROJ) onFx(m, PROJ);
}
const rankOf = () => {
  const arr = [...H.players.values()];
  /* 1.3: placing = race position only (finishers in finish order, then by distance along the track). No points on screen.
     Answers give a short dash and power-ups (speed), never places by themselves. p.pts is kept only as the hidden
     practice score sent to the student's Englishia profile at the end (same as before), it is never shown or ranked. */
  arr.sort((a, b) => (a.fin ? 0 : 1) - (b.fin ? 0 : 1) || (a.fin && b.fin ? a.fin - b.fin : 0) || Math.round(b.x) - Math.round(a.x) || (a.finT || 0) - (b.finT || 0) || a.pid - b.pid);
  return new Map(arr.map((p, i) => [p.cid, i + 1]));
};
function stateMsg() {
  const rank = rankOf();
  /* [10] finish time (ms from the start, 0 = not finished), [11] how far along the track (0-100) */
  const finMs = (p) => (p.fin && p.finT && H.startAt ? Math.max(0, p.finT - H.startAt) : 0);
  const prc = (p) => (H.L ? Math.round(100 * Math.max(0, Math.min(1, (p.x - H.L.start) / (H.L.finish - H.L.start)))) : 0);
  const pl = [...H.players.values()].sort((a, b) => a.pid - b.pid).map((p) => [p.pid, p.name, p.ch, p.pts, p.on || p.local ? 1 : 0, p.fin, p.sents, p.words, p.pus, rank.get(p.cid), finMs(p), p.fin ? 100 : prc(p)]);
  const t = now();
  return { t: "st", ph: H.ph, code: H.code, mode: H.mode, set: setMsg(), seed: H.seed, race: H.race, pl,
    go: H.startAt - t, left: Math.max(0, H.endAt - t), ff: H.firstFin ? 1 : 0, feed: H.feed.slice(-4) };
}
function hostBroadcast(beat) {
  if (!H) return;
  const m = stateMsg();
  const viaN = !beat || now() - H.lastN > 4000; if (viaN) H.lastN = now();
  if (H.net) H.net.broadcast(m, viaN);
  H.lastState = m;
  const me = [...H.players.values()].find((p) => p.local);
  if (me) playerOnMsg(m, true);
}
function hostSnap() {
  if (!H || H.ph !== "race") return;
  const t = now();
  const rk = rankOf();
  const ps = [...H.players.values()].filter((p) => p.posT || p.local).map((p) => [p.pid, Math.round(p.x), Math.round(p.y), p.f | (p.shieldUntil > t ? F.shield : 0) | (p.fin ? F.fin : 0), rk.get(p.cid)]);
  const m = { t: "sn", p: ps };
  const viaN = t - H.lastSnN > 3000; if (viaN) H.lastSnN = t;
  if (H.net && H.players.size) H.net.broadcast(m, viaN);
  if (PS.local && PS.G) onSnap(m, PS.G);
  if (PROJ) onSnap(m, PROJ);
}
function hostTick() {
  if (!H) return;
  const t = now();
  for (const p of H.players.values()) if (!p.local && p.on && t - p.last > 12000) { p.on = false; hostBroadcast(); hostView(); }
  if (H.ph === "race" && t > H.startAt) {
    const act = [...H.players.values()].filter((p) => p.on || p.local);
    if (act.length && act.every((p) => p.fin) && H.endAt > t + 1500) H.endAt = t + 1500;
    if (!H.players.size && t > H.startAt + 5000) H.endAt = t;
    if (t >= H.endAt) hostEnd();
  }
}
const setMsg = () => ({ md: H.set.md || "b", l: H.set.level, len: H.set.len, wl: H.set.wl, pu: H.set.pu ? 1 : 0, tm: H.set.tm | 0, dn: H.set.dens === "f" ? "f" : "n", gd: H.set.gold ? 1 : 0, sk: H.set.sk === false ? 0 : 1, g: EGR.norm(H.set.grade) });
const levelSet = (s) => ({ md: s.md || "b", level: s.l, len: s.len, wl: s.wl, dens: s.dn || "n", gold: s.gd !== 0 });
function hostStart() {
  if (!H || H.ph !== "lobby") return;
  if ((H.set.md || "b") !== "b" && !QZ) { ensureQuiz().then(() => hostStart()).catch(() => alert(T_("לא הצלחנו לטעון את השאלות. בדקו את החיבור ונסו שוב"))); return; }
  H.race++; H.seed = (Math.random() * 2 ** 31) >>> 0 || 7;
  H.L = buildLevel(levelSet(setMsg()), H.seed);
  for (const p of H.players.values()) resetStats(p);
  H.finCount = 0; H.firstFin = 0; H.feed = [];
  const speed = (GEN[H.set.level] || GEN.normal).speed;
  H.startAt = now() + 4200;
  H.endAt = H.startAt + (H.set.tm ? H.set.tm * 60000 : Math.round(((H.L.finish - H.L.start) / speed) * 1.7 + 25) * 1000);
  H.ph = "race";
  LS.set("ss-settings", H.set);
  hostBroadcast(); hostView();
  if ((H.set.md || "b") !== "b") { H.rnd = QZ.rng(H.seed ^ 0x51ab); for (const p of H.players.values()) hostNextQ(p, H.L.start + 560); }
}
function hostEnd() { if (!H || H.ph !== "race") return; H.ph = "end"; hostBroadcast(); hostView(); }
function hostRematch() { if (!H) return; H.ph = "lobby"; for (const p of H.players.values()) resetStats(p); H.startAt = 0; H.endAt = 0; hostBroadcast(); hostView(); if ((H.mode === "present" || H.presenter) || !PS.local) lobbyScreen(); }
function hostView() {
  if (!H) return;
  if (H.mode === "online" && !H.presenter) { if (H.ph === "lobby" && VIEW.name === "lobby") renderLobbyPlayers(); return; }
  if (H.ph === "lobby") { if (VIEW.name === "lobby") renderLobbyPlayers(); else lobbyScreen(); return; }
  if (H.ph === "end") { if (VIEW.name !== "results") resultsScreen(H.lastState, true); return; }
  if (VIEW.name !== "game" || !PROJ || PROJ.race !== H.race) gameScreen(H.lastState, true); else gameState(H.lastState);
}
function hostJoinLocal(name, ch) {
  const p = addPlayer(CID, name, ch, true);
  Object.assign(PS, { code: H.code, name, ch, pid: p.pid, local: true }); syncBugRoom();
  lobbyScreen(); hostBroadcast();
}

/* ---------- 02 lobby (host: join card + players + settings; player: waiting room) ---------- */
function lobbyData() {
  if (H) return { code: H.code, set: setMsg(), pl: [...H.players.values()].sort((a, b) => a.pid - b.pid).map((p) => [p.pid, p.name, p.ch, 0, p.on || p.local ? 1 : 0]), host: true, present: H.mode === "present" };
  const st = PS.st || { set: { md: "b", l: "normal", len: "medium", wl: "m", pu: 1, tm: 0, dn: "n", gd: 1 }, pl: [] };
  return { code: PS.code, set: st.set, pl: st.pl, host: false };
}
function settingsHTML(d, compact) {
  const s = d.set, dis = d.host ? "" : "disabled";
  const lv = LEVELS.map((l, i) => `<button class="chip lvl ${s.l === l.k ? "on" : ""}" data-lv="${l.k}" aria-pressed="${s.l === l.k}" ${dis}>${bars(i + 1, s.l === l.k)}<span>${l.he}</span></button>`).join("");
  const tr = TRACKS.map((t) => `<button class="chip ${s.len === t.k ? "on orange" : ""}" data-len="${t.k}" aria-pressed="${s.len === t.k}" ${dis}>${t.he}</button>`).join("");
  const wl = WLS.map((t) => `<button class="chip ${s.wl === t.k ? "on teal" : ""}" data-wl="${t.k}" aria-pressed="${s.wl === t.k}" ${dis}><span class="en">${t.he}</span></button>`).join("");
  const tm = TIMES.map((t) => `<button class="chip ${(s.tm | 0) === t.k ? "on purple" : ""}" data-tm="${t.k}" aria-pressed="${(s.tm | 0) === t.k}" ${dis}>${t.he}</button>`).join("");
  const dn = DENS.map((t) => `<button class="chip ${(s.dn || "n") === t.k ? "on blue" : ""}" data-dn="${t.k}" aria-pressed="${(s.dn || "n") === t.k}" ${dis}>${t.he}</button>`).join("");
  const tog = (id, on, icon, col, label) => `<div class="set-row"><span class="sub"><span class="hi ${col}" style="width:28px;height:28px;border-radius:9px">${ico(icon, 16, 2.6, "#fff")}</span>${label}</span><button class="tog ${on ? "on" : ""}" id="${id}" role="switch" aria-checked="${!!on}" aria-label="${label}" ${dis}></button></div>`;
  const md = s.md || "b", qm = md !== "b";
  const mds = MODES.map((m) => `<button class="chip mode ${md === m.k ? "on " + m.col : ""}" data-md="${m.k}" aria-pressed="${md === m.k}" ${dis}>${ico(m.ico, 17, 2.6)}<span>${m.he}</span></button>`).join("");
  const lbl = (icon, t) => `<div class="set-lbl">${ico(icon, 16, 2.6)}<span>${t}</span></div>`;
  const gr = EGR.GRADES.map((g) => `<button class="chip ${EGR.norm(s.g) === g.k ? "on blue" : ""}" data-gr="${g.k}" aria-pressed="${EGR.norm(s.g) === g.k}" ${dis}><span>${g.he}</span><small class="en">${g.cefr}</small></button>`).join("");
  const sentNote = !qm && HIGH_GRADE(s.g) ? `<div class="set-note">משפטים בנויים ממילים ברמה A1–A2. לרמה הזו מומלץ: בלונים או תרגום.</div>` : "";
  return `${lbl("layers", "מצב משחק")}<div class="chips c3 modes">${mds}</div>${sentNote}
    ${lbl("book", "רמה מומלצת")}<div class="chips grades">${gr}</div>
    ${lbl("gauge", "רמת קושי")}<div class="chips lvls">${lv}</div>
    ${lbl("flag-fin", "אורך המסלול")}<div class="chips">${tr}</div>
    ${qm ? "" : `${lbl("puzzle", "מילים במשפט")}<div class="chips">${wl}</div>`}
    ${lbl("clock", "זמן המירוץ")}<div class="chips c4">${tm}</div>
    ${lbl("layers", qm ? "בלונים לשאלה" : "מילים על המסלול")}<div class="chips c2">${qm ? dn.replace(">מעט מילים<", ">3<").replace(">רגיל<", ">3–4<") : dn}</div>
    <div class="set-tg">${tog("tPu", s.pu, "zap", "yellow", "כוחות")}${tog("tGd", s.gd !== 0, "star", "orange", "זהובים")}${qm ? tog("tSk", s.sk !== 0, "skip-forward", "blue", "דילוג") : ""}</div>`;
}
function wireSettings() {
  if (!H) return;
  const upd = () => { LS.set("ss-settings", H.set); hostBroadcast(); VIEW.render(); };
  $$("[data-lv]").forEach((b) => (b.onclick = () => { H.set.level = b.dataset.lv; SFX.tap(); upd(); }));
  $$("[data-len]").forEach((b) => (b.onclick = () => { H.set.len = b.dataset.len; SFX.tap(); upd(); }));
  $$("[data-wl]").forEach((b) => (b.onclick = () => { H.set.wl = b.dataset.wl; SFX.tap(); upd(); }));
  const t = $("#tPu"); if (t) t.onclick = () => { H.set.pu = !H.set.pu; SFX.tap(); upd(); };
  wireExtra(document, upd);
}
function wireExtra(root, upd) {
  $$("[data-md]", root).forEach((b) => (b.onclick = () => { H.set.md = b.dataset.md; SFX.tap(); if (H.set.md !== "b") ensureQuiz().catch(() => {}); upd(); }));
  $$("[data-gr]", root).forEach((b) => (b.onclick = () => { H.set.grade = EGR.set(b.dataset.gr); PREF.grade = H.set.grade; LS.set("ss-grade-applied", H.set.grade); if (HIGH_GRADE(H.set.grade) && (H.set.md || "b") === "b") { H.set.md = "q"; ensureQuiz().catch(() => {}); } SFX.tap(); upd(); }));
  $$("[data-tm]", root).forEach((b) => (b.onclick = () => { H.set.tm = +b.dataset.tm; SFX.tap(); upd(); }));
  $$("[data-dn]", root).forEach((b) => (b.onclick = () => { H.set.dens = b.dataset.dn; SFX.tap(); upd(); }));
  const g = $("#tGd", root); if (g) g.onclick = () => { H.set.gold = !H.set.gold; SFX.tap(); upd(); };
  const sk = $("#tSk", root); if (sk) sk.onclick = () => { H.set.sk = H.set.sk === false; SFX.tap(); upd(); };
}
/* the chosen settings, shown to everyone in the lobby */
function setSummary(s) {
  const lvl = levelOf(s.l), tr = TRACKS.find((t) => t.k === s.len) || TRACKS[1], wl = WLS.find((t) => t.k === s.wl) || WLS[1], tm = TIMES.find((t) => t.k === (s.tm | 0)) || TIMES[0];
  const md = modeOf(s.md), qm = md.k !== "b";
  return `<span class="chip on ${md.col}">${ico(md.ico, 15, 2.6)}<span>${md.he}</span></span>${s.g ? `<span class="chip on purple"><span>${EGR.label(s.g)}</span></span>` : ""}<span class="chip on blue">${bars(LEVELS.indexOf(lvl) + 1, true)}<span>${lvl.he}</span></span><span class="chip">${ico("flag-fin", 15, 2.4)}<span>${tr.he}</span></span>
    ${qm ? "" : `<span class="chip">${ico("puzzle", 15, 2.6)}<span class="en">${wl.he}</span></span>`}<span class="chip">${ico("clock", 15, 2.6)}<span>${tm.he}</span></span>
    <span class="chip">${ico("layers", 15, 2.6)}<span>${qm ? ((s.dn || "n") === "f" ? "3 בלונים" : "3–4 בלונים") : (s.dn || "n") === "f" ? "מעט מילים" : "מילים: רגיל"}</span></span>
    <span class="chip">${ico("zap", 15, 2.6)}<span>${s.pu ? "כוחות" : "בלי כוחות"}</span></span><span class="chip ${s.gd !== 0 ? "gold" : ""}">${ico("star", 15, 2.6)}<span>${s.gd !== 0 ? "זהובים" : "בלי זהובים"}</span></span>${qm && s.sk === 0 ? `<span class="chip">${ico("skip-forward", 15, 2.6)}<span>בלי דילוג</span></span>` : ""}`;
}
/* 1.1.1: an obvious way out of every room screen. The host closes the room (players see "the room closed"). */
const closeRoomBtn = (mob) => `<button type="button" class="pill closeroom${mob ? " mob" : ""}" id="bCloseRoom">${ico("log-out", mob ? 16 : 20, 2.6)}<span>${H ? "יציאה מהחדר" : "יציאה לתפריט"}</span></button>`;
function leaveToMenu() {
  if (H) { const n = [...H.players.values()].filter((p) => !p.local).length; if (n && !confirm(T_("יש שחקנים בחדר. לסגור את החדר ולחזור לתפריט?"))) return; }
  LS.set("ss-join", null); homeScreen();
}
const qrAttr = () => (H ? ` role="button" tabindex="0" aria-label="${T_("הגדלת קוד ה-QR")}" title="${T_("הגדלת קוד ה-QR")}"` : "");
const qrZoom = () => (H ? `<span class="qr-zoom">${ico("zoom-in", MOBILE ? 14 : 20, 2.8, "#fff")}</span>` : "");
function lobbyScreen() {
  ensureRunImages();
  show("lobby", () => {
    const d = lobbyData(), code = d.code, url = H ? joinURL() : location.origin + location.pathname + "?code=" + code;
    const shown = url.replace(/^https?:\/\//, "").replace(/\?.*$/, "").replace(/\/(index\.html)?$/, "");
    let qr = ""; try { const q = qrcode(0, "M"); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) {}
    const digits = code.split("").map((c, i) => (i === 3 ? "<i></i>" : "") + `<span>${c}</span>`).join("");
    const lvl = levelOf(d.set.l), tr = TRACKS.find((t) => t.k === d.set.len) || TRACKS[1];
    const startBtn = d.host ? `<button class="btn green startbtn" id="bStart">${ico("play", 28, 2.6, "#fff", "#fff")}<span>התחל מירוץ</span></button>` : "";
    if (MOBILE) {
      const top = 66, short = MH < 780;   // short Safari screens: drop the title so the players list keeps its room
      stage.innerHTML = `<section class="scr ${short ? "short" : ""}" id="s-lobby">${bgDiv()}
        <div class="topbar"><div class="grp">${musicBtnHTML("pill iconbtn")}<span id="langSlot"></span></div><div class="grp">${backHub()}</div></div>
        ${short ? "" : `<div class="ttl" style="position:absolute;top:${top}px;left:0;right:0;text-align:center;font-size:30px">חדר המשחק</div>`}
        <div class="card mcard" id="joinCard" style="top:${short ? 70 : top + 58}px">
          <div class="coderow"><span>קוד החדר</span>${closeRoomBtn(true)}</div>
          <div class="code en" translate="no" id="roomCode" style="margin:4px 0 10px">${digits}</div>
          <div class="qrrow"><div class="qrt" style="flex:1">הזמינו חברים<small>שיסרקו את הקוד או ייכנסו ל־</small><div class="en" style="font:700 13px var(--fred);color:var(--b2);margin-top:3px;word-break:break-all" translate="no">${esc(shown)}</div></div><div class="qrbox" id="qr"${qrAttr()}>${qr}${qrZoom()}</div></div>
          ${d.host ? `<button class="btn purple setbtn" id="bSet">${ico("sliders", 22, 2.6)}<span>הגדרות המירוץ</span></button>` : ""}
          <div class="chips sum" style="justify-content:center;margin-top:8px">${setSummary(d.set)}</div>
        </div>
        <div class="card mcard" id="plCard" style="top:400px;bottom:${d.host ? 164 : 118}px;overflow:hidden">
          <h3 style="font:900 19px var(--ui);display:flex;gap:9px;align-items:center;margin-bottom:8px"><span class="hi green">${ico("users", 20, 2.6, "#fff")}</span><span>מי כבר בחדר?</span><span class="cnt" id="plCnt"></span></h3>
          <div class="pl-grid" id="ptg"></div></div>
        ${d.host ? `<button type="button" class="btn wbtn" id="bLeaveRoom" style="position:absolute;left:20px;right:20px;bottom:86px;font-size:20px;min-height:48px">${ico("log-out", 22, 2.6)}<span>יציאה מהחדר</span></button>
          <button class="btn green" id="bStart" style="position:absolute;left:20px;right:20px;bottom:18px;font-size:24px">${ico("play", 24, 2.6, "#fff", "#fff")}<span>התחל מירוץ</span></button>`
          : `<div class="sub" style="position:absolute;left:0;right:0;bottom:78px;justify-content:center;color:#fff;text-shadow:0 2px 0 var(--navy)">${ico("clock", 18, 2.6, "#fff")}<span>מחכים שהמורה יתחיל את המירוץ</span></div>
             <button class="btn wbtn" id="bChange" style="position:absolute;left:20px;right:20px;bottom:16px;font-size:20px">${ico("shirt", 22, 2.6)}<span>החלפת רץ ושם</span></button>`}
      </section>`;
      const place = () => { const jc = $("#joinCard"), pc = $("#plCard"); if (!jc || !pc) return; pc.style.top = (jc.offsetTop + jc.offsetHeight + 12) + "px";
        // 1.1.1: short Safari screens / long labels: drop the settings summary so the players list keeps its room
        if (pc.offsetHeight < 150 && !jc.classList.contains("tight")) { jc.classList.add("tight"); pc.style.top = (jc.offsetTop + jc.offsetHeight + 12) + "px"; } };
      place(); requestAnimationFrame(place); setTimeout(place, 250);
    } else {
      stage.innerHTML = `<section class="scr" id="s-lobby">${bgDiv()}
        <div class="topbar">${topLeft()}<div style="position:absolute;left:50%;transform:translateX(-50%);top:-4px">${logo(42, 6, 4)}</div><div class="grp">${closeRoomBtn(false)}${backHub(true)}</div></div>
        <div class="card lob-col join-c" id="joinCard">
          <h3><span class="hi blue">${ico(d.present ? "projector" : "smartphone", 20, 2.6, "#fff")}</span><span>מצטרפים למירוץ!</span>${H ? netBadge() : ""}</h3>
          <div class="lob-step"><b>1</b><span>היכנסו לכתובת</span></div>
          <div class="lob-url en" translate="no" style="font-size:${Math.round(Math.min(29, 640 / Math.max(10, shown.length)))}px">${esc(shown)}</div>
          <div class="lob-step"><b>2</b><span>הקלידו את קוד החדר</span></div>
          <div class="code en" translate="no" id="roomCode">${digits}</div>
          <div class="qrrow"><div class="qrt" style="flex:1">או סרקו את הקוד<small>עם המצלמה של הטלפון</small></div><div class="qrbox" id="qr"${qrAttr()}>${qr}${qrZoom()}</div></div>
        </div>
        <div class="card lob-col pl-c" id="plCard"><h3><span class="hi green">${ico("users", 20, 2.6, "#fff")}</span><span>מי כבר בחדר?</span><span class="cnt" id="plCnt"></span></h3><div class="pl-grid" id="ptg"></div></div>
        <div class="card lob-col set-c" id="setCard"><h3><span class="hi purple">${ico("sliders", 20, 2.6, "#fff")}</span><span>הגדרות המירוץ</span>${d.host ? "" : '<small class="ro">נבחרו ע״י המורה</small>'}</h3><div class="set-scroll">${settingsHTML(d)}</div></div>
        ${startBtn}
        ${d.host ? `<span class="pill maxpill">${ico("users", 18, 2.6)}<span>עד 30 שחקנים בחדר</span></span>` : `<div class="pill" style="position:absolute;bottom:22px;left:50%;transform:translateX(-50%);font-size:19px">${ico("clock", 20, 2.6)}<span>מחכים שהמורה יתחיל את המירוץ</span></div>
          <button class="btn sm wbtn" id="bChange" style="position:absolute;bottom:22px;right:40px">${ico("shirt", 20, 2.6)}<span>החלפת רץ ושם</span></button>`}
      </section>`;
    }
    wireTop(); wireSettings();
    if ($("#bStart")) $("#bStart").onclick = () => { SFX.go(); hostStart(); };
    if ($("#bChange")) $("#bChange").onclick = () => characterScreen({ change: true, code: PS.code });
    if ($("#bSet")) $("#bSet").onclick = () => settingsSheet();
    if ($("#bCloseRoom")) $("#bCloseRoom").onclick = () => { SFX.tap(); if (H && H.players && [...H.players.values()].filter((p) => !p.local).length) openExit(); else leaveToMenu(); };
    if ($("#bLeaveRoom")) $("#bLeaveRoom").onclick = () => { SFX.tap(); if (H && H.players && [...H.players.values()].filter((p) => !p.local).length) openExit(); else leaveToMenu(); };
    const hb = $("#bHub"); if (hb && H) hb.onclick = (e) => { if (H.players.size && !confirm(T_("לסגור את החדר?"))) e.preventDefault(); };
    renderLobbyPlayers();
  });
}
function settingsSheet() {
  const dlg = document.createElement("div"); dlg.className = "menu-dlg"; dlg.id = "setDlg";
  const k2 = Math.min(1, window.innerWidth / 420);
  const k3 = Math.min(k2, (window.visualViewport ? visualViewport.height : window.innerHeight) / 760);
  dlg.innerHTML = `<div class="card set-c" style="position:relative;inset:auto;width:388px;padding:18px;transform:scale(${k3})"><h3 style="font:900 21px var(--ui);display:flex;gap:9px;align-items:center"><span class="hi purple">${ico("sliders", 20, 2.6, "#fff")}</span><span>הגדרות המירוץ</span></h3><div id="setBody">${settingsHTML(lobbyData())}</div>
    <button class="btn green" id="bSetOk" style="margin-top:14px;width:100%">${ico("check", 22, 3)}<span>סגירה</span></button></div>`;
  document.body.appendChild(dlg);
  const rewire = () => {
    const re = () => { LS.set("ss-settings", H.set); hostBroadcast(); $("#setBody").innerHTML = settingsHTML(lobbyData()); rewire(); };
    $$("#setBody [data-lv]").forEach((b) => (b.onclick = () => { H.set.level = b.dataset.lv; re(); }));
    $$("#setBody [data-len]").forEach((b) => (b.onclick = () => { H.set.len = b.dataset.len; re(); }));
    $$("#setBody [data-wl]").forEach((b) => (b.onclick = () => { H.set.wl = b.dataset.wl; re(); }));
    const t = $("#setBody #tPu"); if (t) t.onclick = () => { H.set.pu = !H.set.pu; re(); };
    wireExtra($("#setBody"), re);
  };
  rewire();
  $("#bSetOk").onclick = () => { dlg.remove(); if (VIEW.name === "lobby") VIEW.render(); };
}
function renderLobbyPlayers() {
  const g = $("#ptg"); if (!g) return;
  const d = lobbyData(), ps = d.pl;
  const many = ps.length > 9 && !MOBILE;
  const xl = ps.length > 20 && !MOBILE;
  g.classList.toggle("many", many); g.classList.toggle("xl", xl);
  const size = MOBILE ? 54 : xl ? 38 : many ? 44 : 66;
  const meP = PS.pid;
  let html = ps.map((p) => `<div class="pcell ${p[4] ? "" : "off"}"${H ? ` data-pid="${p[0]}" role="button" tabindex="0" aria-label="${esc(p[1])}"` : ""}>${av(p[2], size, p[0] === meP ? "me" : "")}<div class="n" translate="no">${esc(p[1])}${p[0] === meP ? ` <span style="color:var(--navy2)">(${T_("אני")})</span>` : ""}</div></div>`).join("");
  const minCells = MOBILE ? 8 : many ? 10 : 9;
  for (let i = ps.length; i < minCells; i++) html += `<div class="pcell wait"><span class="av empty" style="width:${size}px;height:${size}px;margin:0 auto 4px">${ico("user", size * 0.45, 2.4)}</span><div class="n">מחכים…</div></div>`;
  g.innerHTML = html;
  const c = $("#plCnt"); if (c) c.innerHTML = `<b class="fred">${ps.length}</b> <span>שחקנים</span>`;
  if (MOBILE && $("#ptg .me")) $("#ptg .me").style.boxShadow = "0 0 0 4px #ffc83a";
}

/* ================= PLAYER (every runner, including the host's own runner in an online room) ================= */
const PS = { code: "", name: "", ch: "zik", pid: 0, net: null, local: false, st: null, race: 0, G: null, bar: [], sel: -1, held: null, pending: null, seq: 0, recorded: {}, resume: null };
let PROJ = null;            // the projector's engine (presentation-mode host)
function syncBugRoom() { try { window.EnglishiaBugRoom = (H && H.code) || (PS && PS.code) || ""; } catch (e) {} }
function leaveAll() {
  stopGame();
  try { if (PS.net) { PS.net.send({ t: "bye" }); PS.net.close(); } } catch (e) {}
  clearInterval(PS.helloT); clearInterval(PS.pingT); clearInterval(PS.watch); clearTimeout(PS._rc);
  Object.assign(PS, { code: "", pid: 0, net: null, local: false, st: null, race: 0, bar: [], held: null, pending: null, resume: null });
  if (H) { clearInterval(H.timer); clearInterval(H.beat); clearInterval(H.snapT); try { H.net && H.net.broadcast({ t: "closed" }); } catch (e) {} setTimeout(((n) => () => { try { n && n.close(); } catch (e) {} })(H.net), 300); H = null; }
  const d = $("#setDlg"); if (d) d.remove();
  syncBugRoom();
}
function playerJoin(code, name, ch) {
  leaveAll();
  Object.assign(PS, { code, name, ch, pid: 0 }); syncBugRoom();
  LS.set("ss-join", { code, name, ch, at: now() });
  try { history.replaceState(null, "", location.pathname + "?code=" + code + (TEST ? "&test=1" : "")); } catch (e) {}
  PS.st = null; lobbyScreen(); banner("מתחברים לחדר…");
  connectPlayer();
}
function connectPlayer() {
  try { PS.net && PS.net.close(); } catch (e) {}
  clearInterval(PS.helloT); clearInterval(PS.pingT); clearInterval(PS.watch);
  const code = PS.code;
  PS.net = SSNet.join(code, CID, (m) => playerOnMsg(m, false), (k) => {
    if (k === "ready") { sendHello(); clearInterval(PS.helloT); PS.helloT = setInterval(() => { if (!PS.pid) sendHello(); }, 2000); }
    else if (k === "noroom") { if (!PS.pid) { LS.set("ss-join", null); joinScreen(code, T_("לא נמצא חדר עם הקוד הזה")); } }
    else if (k === "noconn") { if (!PS.pid) banner("אין חיבור לשרת המירוץ. בדקו את הרשת או נסו אינטרנט סלולרי"); }
    else if (k === "online") clearBanner();
    else if (k === "lost") reconnectSoon();
  });
  PS.lastMsg = now();
  PS.pingT = setInterval(() => PS.net && PS.net.send({ t: "ping" }), 4000);
  PS.watch = setInterval(() => { if (now() - PS.lastMsg > 12000) { banner("מתחברים מחדש…"); PS.lastMsg = now(); reconnectSoon(); } }, 3000);
}
function reconnectSoon() { if (PS._rc || PS.local) return; PS._rc = setTimeout(() => { PS._rc = null; if (PS.code) { PS.pid = 0; connectPlayer(); } }, 1500); }
const sendHello = () => PS.net && PS.net.send({ t: "hello", name: PS.name, ch: PS.ch });
const toHost = (m) => { if (PS.local) { if (H) hostRecv(Object.assign({ cid: CID }, m), CID); } else if (PS.net) PS.net.send(m); };
const slowLink = () => !PS.local && PS.net && PS.net.via === "n";
function banner(txt, ms) {
  let b = $("#banner"); if (!b) { b = document.createElement("div"); b.id = "banner"; b.className = "pill"; b.style.cssText = "position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:80;font-size:17px"; document.body.appendChild(b); }
  b.textContent = T_(txt); clearTimeout(b._t); if (ms) b._t = setTimeout(() => b.remove(), ms);
}
const clearBanner = () => { const b = $("#banner"); if (b) b.remove(); };

function playerOnMsg(m, local) {
  if (!m || !m.t) return;
  PS.lastMsg = now();
  if (m.t === "you") { PS.pid = m.pid; clearInterval(PS.helloT); clearBanner(); if (m.race && m.x > 300) PS.resume = { race: m.race, x: m.x, y: m.y, held: m.held }; if (PS.st) playerOnMsg(PS.st, false); return; }
  if (m.t === "kick") { if (!local) noticeScreen("kicked"); return; }
  if (m.t === "closed" && !local && PS.pid) { noticeScreen("closed"); return; }
  if (m.t === "late" || m.t === "full" || m.t === "closed") {
    if (local) return;
    const msg = { late: "המירוץ כבר התחיל. חכו למירוץ הבא", full: "החדר מלא (30 שחקנים)", closed: "החדר נסגר" }[m.t];
    const code = PS.code; LS.set("ss-join", null); joinScreen(code, T_(msg)); return;
  }
  if (m.t === "sn") { if (PS.G) onSnap(m, PS.G); return; }
  if (m.t === "fx") { if (PS.G) onFx(m, PS.G); return; }
  if (m.t === "sr") return onSentenceResult(m);
  if (m.t === "q") { if (TEST && PS.dropQ > 0) { PS.dropQ--; return; } return onQuestion(m); }
  if (m.t === "ar") return onAnswerResult(m);
  if (m.t === "ur") return onUseResult(m);
  if (m.t === "fin") { PS.finPlace = m.place; PS.finBonus = m.bonus; showFinish(); return; }
  if (m.t !== "st") return;
  const prev = PS.st; PS.st = m;
  if (m.set && m.set.md && m.set.md !== "b" && !QZ) ensureQuiz().catch(() => {});
  if (!local && !PS.pid) return;
  if (!local && !m.pl.some((x) => x[0] === PS.pid)) { PS.pid = 0; sendHello(); return; }
  clearBanner();
  if (m.race !== PS.race) { PS.race = m.race; PS.recorded = {}; PS.sessionStart = now(); }
  if (m.ph === "lobby") {
    if (VIEW.name !== "lobby" || !prev || !prev.set || JSON.stringify(prev.set) !== JSON.stringify(m.set)) lobbyScreen(); else renderLobbyPlayers();
    return;
  }
  if (m.ph === "end") { recordEnd(m); if (PS.dismissed === m.race) { if (VIEW.name !== "lobby") lobbyScreen(); return; } if (VIEW.name !== "results") resultsScreen(m, false); return; }
  if (VIEW.name !== "game" || !PS.G || PS.G.race !== m.race) gameScreen(m, false); else gameState(m);
}

/* ================= 04 GAME ================= */
let GAME = null;   // {el, G, projector, st, iv}
function hideGame() { stopGame(); }
function stopGame() {
  if (!GAME) return;
  try { GAME.G.stop(); } catch (e) {}
  clearInterval(GAME.iv); clearInterval(GAME.posIv);
  window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp);
  GAME.el.remove(); GAME = null; PS.G = null; PROJ = null;
  document.body.classList.remove("ingame");
}
function playersMap(st) { const m = new Map(); for (const p of st.pl) m.set(p[0], { name: p[1], ch: p[2], rank: p[9] }); return m; }
let gameScreenWait = 0;
function gameScreen(st, projector) {
  if (!runImgsReady) {
    const n = ++gameScreenWait;
    ensureRunImages().then(() => { if (n === gameScreenWait) gameScreen(st, projector); });
    return;
  }
  stopGame();
  VIEW = { name: "game", render: null };
  vp.style.display = "none";
  if (GFX === "auto") applyGfx("auto");   // a new race starts on high; auto may drop again if FPS stays low
  const set = levelSet(st.set);
  const L = buildLevel(set, st.seed);
  const el = document.createElement("div"); el.id = "game"; el.className = (DIR === "ltr" ? "ltr" : "") + (TOUCH ? " touch" : "") + (set.md !== "b" && !projector ? " qm" : "");
  document.body.appendChild(el); document.body.classList.add("ingame");
  el.innerHTML = `<canvas id="cv" aria-label="Sentence Sprint"></canvas><div id="hud"></div>`;
  const me = st.pl.find((p) => p[0] === PS.pid);
  const G = createGame($("#cv", el), {
    level: L, myPid: projector ? 0 : PS.pid, players: playersMap(st), projector, low: LOW, speed: (GEN[set.level] || GEN.normal).speed,
    meLabel: T_("אני"), rtl: DIR === "rtl", slowLink, myCh: me ? me[2] : PS.ch, sfx: (k) => (k === "jump" ? SFX.jump() : k === "drop" ? SFX.drop() : 0),
    onCollect: (b) => { PS.bar.push({ w: b.w, id: b.id, g: b.g ? 1 : 0 }); if (b.g) { SFX.combo(); G.addFx("gold", PS.pid); } else SFX.word(); renderBar(); return true; },
    canCollect: () => PS.bar.length < L.hi,
    onFull: () => { const sb = $("#sbar"); if (sb) { sb.classList.remove("full"); void sb.offsetWidth; sb.classList.add("full"); } toast(T_("הפס מלא: שלחו את המשפט או מחקו מילה"), "", 1400); },
    onFinish: () => { toHost({ t: "p", x: Math.round(G.me.x), y: Math.round(G.me.y), f: G.flags() }); },
    onBalloon: (set, i) => { SFX.tap(); toHost({ t: "ans", q: set.id, i, x: Math.round(G.me.x) }); },
    onMoveQ: (set) => toHost({ t: "mq", q: set.id, x: set.x })
  });
  G.race = st.race;
  armAutoGfx(G);
  GAME = { el, G, projector, st, L, qm: set.md !== "b" ? set.md : "", startPerf: performance.now() + st.go, endPerf: performance.now() + st.left, lastCd: null, qSeen: 0, qShown: null };
  if (projector) PROJ = G; else PS.G = G;
  Object.assign(PS, { bar: [], sel: -1, held: null, pending: null, finPlace: 0, seq: 0, combo: 0 });
  if (PS.q && PS.q.r !== st.race) PS.q = null;
  if (projector && H) for (const p of H.players.values()) if (p.q && !p.q.done) G.setQ(p.pid, { id: p.q.id, o: p.q.o, x: p.q.x, g: p.q.g });
  if (!projector && PS.resume && PS.resume.race === st.race) { G.me.x = PS.resume.x; G.me.y = Math.min(510, PS.resume.y); PS.held = PS.resume.held || null; PS.resume = null; }
  gameLayout(); buildHud(); gameLayout(); setTimeout(gameLayout, 500); setTimeout(gameLayout, 1500); G.start(GAME.startPerf);
  if (GAME.qm && !projector) applyQ();
  GAME.iv = setInterval(hudTick, 200);
  if (!projector) {
    let lastSent = 0;
    GAME.posIv = setInterval(() => {
      if (!PS.G) return;
      const t = performance.now(), via = PS.local ? "l" : PS.net ? PS.net.via : "";
      const every = via === "n" ? 2600 : via === "s" ? 250 : 100;
      if (t - lastSent < every) return; lastSent = t;
      toHost({ t: "p", x: Math.round(G.me.x), y: Math.round(G.me.y), f: G.flags() });
    }, 100);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", () => { if (PS.G) PS.G.input = { l: 0, r: 0, ax: 0 }; if (GAME && GAME.joyEnd) GAME.joyEnd(); });
    const cv = $("#cv", el); cv.addEventListener("pointerdown", (e) => { e.preventDefault(); G.jump(); });
  }
  gameState(st);
}
function gameLayout() {
  if (!GAME) return;
  const vv = window.visualViewport, el = GAME.el;
  const vw = Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth), vh = Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight);
  el.style.height = vh + "px";
  const portrait = vh > vw, phone = Math.min(vw, vh) < 560;
  let k;
  if (portrait) k = Math.min(vw / 720, vh / 900);
  else if (phone) k = Math.min(vw / 1100, vh / 560);
  else k = Math.min(vw / 1280, vh / 720);
  el.style.setProperty("--k", k.toFixed(4));
  el.classList.toggle("gp", portrait); el.classList.toggle("gm", phone && !portrait); el.classList.toggle("gd", !phone && !portrait);
  // usable width of the sentence bar in base px (between the power and jump buttons)
  const baseW = vw / k;
  el.style.setProperty("--bw", Math.max(420, Math.min(960, baseW - (portrait ? 20 : phone ? 2 * 240 : 2 * 232))) + "px");
  // portrait: the track gets its own band between the top HUD and the sentence bar + buttons, so nothing covers the runners
  GAME.G.band = portrait && !GAME.projector ? { top: Math.round(212 * k), bottom: Math.round(284 * k) } : portrait ? { top: Math.round(180 * k), bottom: Math.round(120 * k) } : null;
  const qt = !GAME.projector && GAME.qm && el.querySelector("#qtop .qcard");
  if (qt) {
    const qb = Math.round(qt.getBoundingClientRect().bottom - el.getBoundingClientRect().top);
    el.style.setProperty("--qb", qb + "px");
    if (qb > 0) GAME.G.band = portrait ? { top: qb + Math.round(4 * k), bottom: Math.round(200 * k) } : { top: qb + 2, bottom: 0 };
  }
  el.style.setProperty("--bandTop", (GAME.G.band ? GAME.G.band.top : 0) + "px");
  // projector: the progress bar shrinks so it never runs under the top-right buttons (long ar/ru labels)
  const pr = GAME.projector && !portrait && el.querySelector("#prog"), trB = pr && el.querySelector(".hud.tr"), tlB = pr && el.querySelector(".hud.tl");
  if (pr && trB) { const cx = vw / 2, l = tlB ? tlB.getBoundingClientRect().right : 0, r = trB.getBoundingClientRect().left;
    pr.style.width = Math.max(300, Math.min(620, (2 * Math.min(cx - l, r - cx) - 24 * k) / k)) + "px"; }
  GAME.G.resize();
  if (GAME.built) { renderBar(); fitRou(); }
}
const skipOK = (st) => !(st && st.set && st.set.sk === 0);
function buildHud() {
  const hud = $("#hud", GAME.el), proj = GAME.projector, st = GAME.st;
  if (proj) {
    hud.innerHTML = `<div class="hud tl"><div class="row"><span class="hp" id="hTime">${ico("clock", 20, 2.6)}<b class="en">0:00</b></span><span class="hp"><span>חדר</span> <b class="en" translate="no">${H.code.slice(0, 3)} ${H.code.slice(3)}</b></span></div></div>
      <div class="hud tc"><div class="prog" id="prog" style="width:620px"><span class="fl s">${ico("flag", 22, 2.6)}</span><div class="tr"><div class="fill" id="pfill"></div><div id="heads"></div></div><span class="fl e">${ico("flag-fin", 22, 2.4)}</span></div></div>
      <div class="hud tr pj"><div class="row r1">${musicBtnHTML("gbtn ic")}${exitBtn("gbtn")}</div><div class="row r2">${GAME.qm && skipOK(st) ? `<button class="gbtn" id="bSkipAll" title="${T_("דילוג על השאלה לכולם")}">${ico("skip-forward", 18, 2.8)}<span>${T_("דילוג")}</span></button>` : ""}<button class="gbtn" id="bEnd">${ico("flag-fin", 18, 2.4)}<span>סיים מירוץ</span></button></div></div>
      <div class="hud jd proj">${dockHTML()}</div>
      <div class="hud lbw" style="left:calc(14px*var(--k));top:calc(70px*var(--k));transform-origin:0 0"><div class="card lb" id="lb"></div></div>
      <div class="hud bc"><div class="feed" id="feed"></div></div>
      <div class="ov" id="ov"></div>`;
    $("#bEnd").onclick = () => { if (confirm(T_("לסיים את המירוץ עכשיו?"))) hostEnd(); };
    $("#bExit").insertAdjacentHTML("beforebegin", fullBtn("gbtn ic"));
  } else {
    /* 1.3: no points on screen (the place in the race decides), a round joystick instead of the arrow pads,
       and in Balloons / Translation the question sits in a big bar at the top with the answers in their balloon colours */
    const skipB = skipOK(st) ? `<button class="qskip" id="bSkipQ" aria-label="${T_("דילוג על השאלה")}" title="${T_("דילוג על השאלה")}">${ico("skip-forward", 20, 2.8)}<span>${T_("דילוג")}</span></button>` : "";
    hud.innerHTML = `<div class="hud tl"><div class="row"><span class="hp place" id="hPlace">${ico("flag-fin", 18, 2.4)}<span>מקום</span> <b class="en">1/1</b></span></div><span class="hp" id="hTime">${ico("clock", 18, 2.6)}<b class="en">0:00</b></span></div>
      <div class="hud tc"><div class="prog" id="prog"><span class="fl s">${ico("flag", 20, 2.6)}</span><div class="tr"><div class="fill" id="pfill"></div><div id="heads"></div></div><span class="fl e">${ico("flag-fin", 20, 2.4)}</span></div></div>
      <div class="hud tr"><div class="row">${exitBtn("gbtn")}${fullBtn("gbtn ic")}${musicBtnHTML("gbtn ic")}<button class="gbtn ic" id="bHelp" aria-label="איך משחקים" title="איך משחקים">${ico("help", 22, 2.6)}</button><button class="gbtn ic" id="bMenu" aria-label="תפריט" title="תפריט">${ico("pause", 22, 2.6, "currentColor", "currentColor")}</button></div></div>
      ${GAME.qm ? `<div class="hud qtop" id="qtop"><div class="qcard" id="sbar"><div class="qhead"><span class="qlead" id="qLead">${ico(modeOf(GAME.qm).ico, 20, 2.6)}<span></span></span><span class="qhint off" id="sHint"></span>${skipB}</div>
        <div class="qtx" id="qTx"></div><div class="qopts" id="qOpts" dir="ltr"></div></div></div>` : ""}
      <div class="hud bl"><button class="pwr empty" id="bPwr" aria-label="הפעל כוח-על"><img id="pwrImg" src="${IMG_BASE}pu-boost-speed.png" alt=""><span class="e"><span>הפעל</span><kbd>E</kbd></span></button>
        <div class="joy" id="joy" role="slider" aria-label="ריצה ימינה ושמאלה" aria-valuemin="-1" aria-valuemax="1" aria-valuenow="0"><div class="joy-base" id="joyBase"><span class="ja l">${ico("chev-left", 34, 3.4)}</span><span class="ja r">${ico("chev-right", 34, 3.4)}</span><span class="ja d">${ico("arrow-down", 22, 3)}</span><span class="joy-knob" id="joyKnob"></span></div></div></div>
      <div class="hud bc">${GAME.qm ? "" : `<div class="sbar" id="sbar"><div class="lab"><div class="a">${ico("puzzle", 14, 2.6)}<span>בנו משפט</span></div><div class="b" id="sHint"></div></div>
        <div class="slots" id="slots"></div><span class="scount" id="scount"></span>
        <div class="sact"><button class="btn red del" id="bUndo" aria-label="מחק מילה" title="מחק מילה (Backspace)">${ico("backspace", 26, 2.6)}<span>מחק</span></button><button class="btn green go" id="bSend" title="Enter">${ico("check", 24, 3.2)}<span>שלח</span></button></div></div>`}</div>
      <div class="hud br"><div class="keys"><span class="gbtn">${ico("arrow-right", 15, 3)}<span>ריצה</span><kbd>← → / A D</kbd></span><span class="gbtn">${ico("arrow-up", 15, 3)}<span>קפיצה</span><kbd>SPACE</kbd></span><span class="gbtn">${ico("arrow-up", 15, 3)}<span>קפיצה כפולה</span><kbd>×2</kbd></span><span class="gbtn">${ico("arrow-down", 15, 3)}<span>ירידה קומה</span><kbd>↓ / S</kbd></span>${GAME.qm ? `<span class="gbtn">${ico("balloon", 15, 2.6)}<span>קפצו לצבע</span></span>` : `<span class="gbtn">${ico("check", 15, 3)}<span>שלח</span><kbd>ENTER</kbd></span><span class="gbtn">${ico("backspace", 15, 2.6)}<span>מחק מילה</span><kbd>⌫</kbd></span>`}</div>
        <div class="jcol"><button class="btn green jump" id="bJump" aria-label="קפיצה">${ico("arrow-up", 54, 3.4)}<span>קפיצה</span></button>
        <button class="btn blue down" id="bDown" aria-label="ירידה קומה">${ico("arrow-down", 34, 3.4)}<span>ירידה</span></button></div></div>
      ${H ? `<div class="hud jd host">${dockHTML()}</div>` : ""}
      <div class="rot">${ico("phone-rot", 16, 2.6, "#fff")}<span>לרוחב נוח יותר</span></div>
      <div class="ov" id="ov"></div>`;
    $("#bJump").addEventListener("pointerdown", (e) => { e.preventDefault(); PS.G && PS.G.jump(); });
    $("#bDown").addEventListener("pointerdown", (e) => { e.preventDefault(); doDrop(); });
    for (const b of [$("#bJump"), $("#bDown")]) b.addEventListener("contextmenu", (e) => e.preventDefault());
    wireJoy();
    $("#bHelp").onclick = () => helpDlg();
    $("#bPwr").onclick = () => usePower();
    if ($("#bUndo")) $("#bUndo").onclick = () => undoWord();
    if ($("#bSend")) $("#bSend").onclick = () => submitSentence();
    $("#bMenu").onclick = () => gameMenu();
    renderBar(); renderPower();
  }
  GAME.built = true;
}
/* ---------- 1.3: the round joystick (left thumb). Analog: a small push walks, a full push runs; a dead zone in the middle.
   Pull it down = drop a floor, push it straight up = jump (the jump button stays for the right thumb).
   Touch events with the touch id, so it works together with the jump thumb on iPhone Safari and Android; a mouse / pen uses pointer events. ---------- */
const JOY_DZ = 0.16, JOY_FULL = 0.68;
function joyAxis(nx) { const a = Math.abs(nx); return a < JOY_DZ ? 0 : Math.sign(nx) * Math.min(1, (a - JOY_DZ) / (JOY_FULL - JOY_DZ)); }
function wireJoy() {
  const joy = $("#joy"), base = $("#joyBase"), knob = $("#joyKnob"); if (!joy || !base || !knob) return;
  let id = null, cx = 0, cy = 0, rad = 1, sc = 1, dropped = false, jumped = false;
  const move = (dx, dy) => {
    const d = Math.hypot(dx, dy), m = Math.min(1, d / rad), a = Math.atan2(dy, dx);
    const kx = (Math.cos(a) * m * rad * 0.72) / sc, ky = (Math.sin(a) * m * rad * 0.72) / sc;   // the knob stays inside the ring
    knob.style.transform = `translate(${kx.toFixed(1)}px,${ky.toFixed(1)}px)`;
    const nx = Math.max(-1, Math.min(1, dx / rad)), ny = Math.max(-1, Math.min(1, dy / rad)), ax = joyAxis(nx);
    if (PS.G) PS.G.input.ax = ax;
    joy.classList.toggle("l", ax < 0); joy.classList.toggle("r", ax > 0); joy.setAttribute("aria-valuenow", ax.toFixed(2));
    if (ny > 0.72 && Math.abs(nx) < 0.62) { if (!dropped) { dropped = true; doDrop(); } } else if (ny < 0.35) dropped = false;
    if (ny < -0.8 && Math.abs(nx) < 0.55) { if (!jumped) { jumped = true; PS.G && PS.G.jump(); } } else if (ny > -0.45) jumped = false;
  };
  const start = (x, y) => {
    const r = base.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2; rad = Math.max(20, r.width * 0.42); sc = r.width / (base.offsetWidth || r.width) || 1;
    joy.classList.add("on"); move(x - cx, y - cy);
  };
  const end = () => { id = null; dropped = jumped = false; joy.classList.remove("on", "l", "r"); knob.style.transform = ""; joy.setAttribute("aria-valuenow", "0"); if (PS.G) PS.G.input.ax = 0; };
  const hasTouch = "ontouchstart" in window;
  if (hasTouch) {
    joy.addEventListener("touchstart", (e) => { e.preventDefault(); if (id !== null) return; const c = e.changedTouches[0]; id = "t" + c.identifier; start(c.clientX, c.clientY); }, { passive: false });
    joy.addEventListener("touchmove", (e) => { e.preventDefault(); for (const c of e.changedTouches) if ("t" + c.identifier === id) move(c.clientX - cx, c.clientY - cy); }, { passive: false });
    const te = (e) => { for (const c of e.changedTouches) if ("t" + c.identifier === id) end(); };
    joy.addEventListener("touchend", te); joy.addEventListener("touchcancel", te);
  }
  joy.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && hasTouch) return; e.preventDefault(); if (id !== null) return; id = "p" + e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (x) {} start(e.clientX, e.clientY); });
  joy.addEventListener("pointermove", (e) => { if (id === "p" + e.pointerId) move(e.clientX - cx, e.clientY - cy); });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) joy.addEventListener(ev, (e) => { if (id === "p" + e.pointerId) end(); });
  joy.addEventListener("contextmenu", (e) => e.preventDefault());
  GAME.joyEnd = end;
}
function onKey(e) {
  if (!PS.G || $(".menu-dlg")) { if (e.code === "Escape") { const d = $(".menu-dlg"); if (d && d.id !== "setDlg") d.remove(); } return; }
  if (PS.G._held) return;
  const c = e.code;
  if (c === "Space" || c === "ArrowUp" || c === "KeyW") { e.preventDefault(); if (!e.repeat) PS.G.jump(); }
  else if (c === "ArrowDown" || c === "KeyS") { e.preventDefault(); if (!e.repeat) doDrop(); }
  else if (c === "ArrowLeft" || c === "KeyA") { e.preventDefault(); PS.G.input.l = 1; }
  else if (c === "ArrowRight" || c === "KeyD") { e.preventDefault(); PS.G.input.r = 1; }
  else if (c === "KeyE") { e.preventDefault(); usePower(); }
  else if (GAME && GAME.qm) return;
  else if (c === "Enter" || c === "NumpadEnter") { e.preventDefault(); submitSentence(); }
  else if (c === "Backspace" || c === "Delete") { e.preventDefault(); undoWord(); }
  else if (/^Digit[1-8]$/.test(c)) { e.preventDefault(); tapTile(+c.slice(5) - 1); }
}
function onKeyUp(e) {
  if (!PS.G) return;
  if (e.code === "ArrowLeft" || e.code === "KeyA") PS.G.input.l = 0;
  else if (e.code === "ArrowRight" || e.code === "KeyD") PS.G.input.r = 0;
}
function doDrop() { if (PS.G && !PS.G.drop()) { const b = $("#bDown"); if (b && PS.G.me && PS.G.me.ground && !PS.G.me.fl) { b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); } } }
/* ---------- sentence bar ---------- */
function liveValid() { const L = GAME && GAME.L; if (!L) return false; const w = PS.bar.map((b) => b.w); return w.length >= L.lo && check(w).ok; }
function renderBar() {
  if (GAME && GAME.qm) return renderQ();
  const sl = $("#slots"); if (!sl || !GAME) return;
  const L = GAME.L, cfg = GEN[GAME.st.set.l] || GEN.normal, n = PS.bar.length;
  const col = ["pink", "blue", "orange", "teal", "purple", "green", "yellow", "red"];
  let html = PS.bar.map((b, i) => `<button class="tile ${b.g ? "goldt" : col[(b.id || i) % 8]} ${PS.sel === i ? "sel" : ""}" data-i="${i}" translate="no">${esc(disp(b.w))}${cfg.glossBar ? `<small>${esc(gloss(b.w, LANG))}</small>` : ""}</button>`).join("");
  for (let i = n; i < L.hi; i++) html += `<span class="slot ${i === n ? "next" : ""} ${i >= L.lo ? "opt" : ""}">${i === n ? "?" : ""}</span>`;
  sl.innerHTML = html;
  sl.className = "slots";
  $("#scount").textContent = `${n}/${L.hi}`;
  // what this sentence is worth right now (length, level, combo, golden word)
  const sp = $("#spts");
  if (sp) { const gold = GAME.st.set.gd !== 0 && PS.bar.some((b) => b.g); const v = sentencePts(Math.max(n, L.lo), levelOf(GAME.st.set.l).mul, (PS.combo || 0) + 1, gold);
    sp.className = "spts" + (gold ? " gold" : "") + (n >= L.lo ? "" : " dim"); sp.innerHTML = `${gold ? ico("star", 16, 2.6, "currentColor", "currentColor") : ""}<span class="en">+${v}</span>`; }
  const ok = cfg.liveOk && liveValid();
  const hint = $("#sHint");
  if (ok) { hint.className = "b good"; hint.textContent = T_("משפט נכון! לחצו שלח"); }
  else { hint.className = "b"; hint.textContent = n < L.lo ? T_("אספו מילים מהמסלול") : T_("סדרו את המילים ושלחו"); }
  $("#bSend").classList.toggle("ready", !!ok); $("#bSend").disabled = !!PS.pending;
  $$(".tile", sl).forEach((t) => {
    const i = +t.dataset.i; let lp = 0, long = false;
    t.onpointerdown = () => { long = false; clearTimeout(lp); lp = setTimeout(() => { long = true; pickTile(i); }, 420); };
    t.onpointerup = t.onpointerleave = t.onpointercancel = () => clearTimeout(lp);
    t.oncontextmenu = (e) => e.preventDefault();
    t.onclick = () => { if (long) { long = false; return; } if (PS.sel >= 0) pickTile(i); else removeTile(i); };
  });
  // shrink the tiles until they fit
  const bar = $("#sbar");
  for (const cls of ["t1", "t2"]) { if (bar.scrollWidth <= bar.clientWidth + 1 && sl.scrollWidth <= sl.clientWidth + 1) break; sl.classList.add(cls); }
}
/* tap a word = take it out of the bar; long-press one word, then tap another = swap them */
function removeTile(i) { if (i >= PS.bar.length) return; PS.bar.splice(i, 1); PS.sel = -1; SFX.tap(); renderBar(); }
function pickTile(i) { tapTile(i); }
function tapTile(i) {
  if (i >= PS.bar.length) return;
  if (PS.sel < 0) PS.sel = i;
  else if (PS.sel === i) PS.sel = -1;
  else { const a = PS.bar[PS.sel]; PS.bar[PS.sel] = PS.bar[i]; PS.bar[i] = a; PS.sel = -1; }
  SFX.tap(); renderBar();
}
function undoWord() {
  if (!PS.bar.length) return;
  if (PS.sel >= 0) PS.bar.splice(PS.sel, 1); else PS.bar.pop();
  PS.sel = -1; SFX.tap(); renderBar();
}
function submitSentence() {
  if (!GAME || GAME.projector || PS.pending || GAME.qm) return;
  const L = GAME.L, w = PS.bar.map((b) => b.w);
  if (performance.now() < GAME.startPerf) return;
  if (w.length < L.lo) { toast(T_("צריך לפחות") + " " + L.lo + " " + T_("מילים במשפט"), "bad", 1500); SFX.no(); return; }
  PS.seq++; PS.pending = { k: PS.seq, w, t: now() };
  toHost({ t: "sent", w, k: PS.seq, g: PS.bar.filter((b) => b.g).map((b) => b.id) });
  renderBar();
  setTimeout(() => { if (PS.pending && PS.pending.k === PS.seq) { PS.pending = null; renderBar(); } }, 4000);
}
function onSentenceResult(m) {
  const p = PS.pending; if (!p || p.k !== m.k) return;
  PS.pending = null;
  const words = p.w, level = GAME ? GAME.st.set.l : "normal";
  if (m.ok) {
    PS.combo = m.c || (PS.combo || 0) + 1;
    PS.bar = []; PS.sel = -1; renderBar(); SFX.ok(); if (m.gd) setTimeout(SFX.combo, 180);
    speak(pretty(words));                     // every correct sentence is read aloud, on every level
    recordAnswer(words, true);
    rewardDash(m.gd);
    puStrip("משפט נכון!", m.pu, m.gd);
  } else if (m.why === "dup") { toast(T_("כבר בניתם את המשפט הזה. נסו משפט אחר"), "bad", 1800); SFX.no(); renderBar(); }
  else if (m.why === "fast") renderBar();
  else {
    SFX.no(); if (PS.G) PS.G.apply("wrong");
    if (PS.combo) { PS.combo = 0; renderCombo(); }
    const sb = $("#sbar"); if (sb) { sb.classList.remove("shake"); void sb.offsetWidth; sb.classList.add("shake"); }
    let h = null; try { h = diagnose(words || []); } catch (e) { h = null; }
    if (h && WHY[h.k === "be" && /^(was|were)$/.test(h.b) ? "bep" : h.k]) hintToast(h);
    else toast(T_("זה עדיין לא משפט נכון. סדרו או החליפו מילים"), "bad", 1900);
    recordAnswer(words, false); renderBar();
  }
}
/* ---------- 1.1 Balloons / Translation: the question panel and the answers ---------- */
function onQuestion(m) {
  const cur = PS.G && PS.G.qb;
  if (m && m.q && cur && cur.id === m.q && !cur.done) cur.wait = 0;     // the same question again: my answer was lost, touch again
  PS.q = m && m.q ? m : null;
  if (PS.q && PS.q.te && !QZ) ensureQuiz().then(() => { if (PS.q === m) renderQ(); }).catch(() => {});
  applyQ();
}
function applyQ() {
  if (!GAME || GAME.projector || !PS.G || !GAME.qm) return;
  const m = PS.q && PS.q.r === GAME.st.race ? PS.q : null;
  const cur = PS.G.qb;
  if (!m) { if (cur && !cur.done) PS.G.setQ(PS.pid, null); }
  else if (!cur || cur.id !== m.q) PS.G.setQ(PS.pid, { id: m.q, o: m.o, x: m.x, g: m.g });
  renderQ();
}
const qLocal = (m) => (m && m.te && QZ ? QZ.localize(m) : m);
function qHintHTML() {
  const dots = BUBBLE.slice(0, 4).map((c) => `<i class="qdot" style="background:${c[0]}"></i>`).join("");
  return `${ico("balloon", 16, 2.4)}<span class="qdots">${dots}</span><span>${T_("קפצו לצבע")}</span>`;
}
function setLead(k, label) {
  const lead = $("#qLead"); if (!lead) return;
  lead.innerHTML = `${ico(QICO[k] || modeOf(GAME.qm).ico, 20, 2.6)}<span>${esc(T_(label || ""))}</span>`;
  lead.setAttribute("data-k", k || "");
}
function renderQ() {
  const tx = $("#qTx"); if (!tx || !GAME) return;
  const raw = PS.q && PS.q.r === GAME.st.race ? PS.q : null, m = qLocal(raw), hint = $("#sHint"), opts = $("#qOpts");
  if (!m) { setLead(GAME.qm === "t" ? "tr" : "", GAME.qm === "t" ? "תרגום" : "בלונים"); tx.className = "qtx wait"; tx.textContent = PS.finPlace ? T_("סיימתם!") : "…"; if (hint) { hint.className = "qhint off"; hint.innerHTML = ""; } if (opts) opts.innerHTML = ""; return; }
  setLead(m.k, QLEAD[m.k] || "");
  const native = m.k === "tr" || m.k === "def";
  if (m.k === "gap") tx.innerHTML = `<span class="en" translate="no">${esc(m.tx).replace("___", '<i class="blank"></i>')}</span>`;
  else if (native) tx.innerHTML = `<span class="nat" dir="auto">${esc(m.tx)}</span>`;
  else tx.innerHTML = `<span dir="ltr"><b class="en" translate="no">${esc(m.tx)}</b>${m.k === "opp" || m.k === "syn" ? "<span>?</span>" : ""}</span>`;
  tx.className = "qtx" + (native ? " n" : "") + (m.tx.length > 60 ? " xlong" : m.tx.length > 34 ? " long" : "");
  /* 1.3.2: a tiny colour-balloon hint, only on the first three questions of the race */
  if (GAME.qShown !== raw.q) { GAME.qShown = raw.q; GAME.qSeen = (GAME.qSeen || 0) + 1; const c = $("#sbar"); if (c) { c.classList.remove("qnew"); void c.offsetWidth; c.classList.add("qnew"); } }
  if (hint) {
    const show = (GAME.qSeen || 0) <= 3;
    hint.className = "qhint" + (show ? "" : " off");
    hint.innerHTML = show ? qHintHTML() : "";
    hint.setAttribute("title", T_("קפצו לבלון בצבע של התשובה"));
    hint.setAttribute("aria-label", T_("קפצו לבלון בצבע של התשובה"));
  }
  /* 1.3: the answers, in the colours of their balloons on the track and in the same order (left to right) */
  if (opts) {
    const id = raw.q, set = PS.G && PS.G.qb && PS.G.qb.id === id ? PS.G.qb : null;
    opts.innerHTML = raw.o.map((w, i) => { const ci = raw.g ? 8 : (id + i) % 8, [c1, c2, cd] = ci === 8 ? BUBBLE_GOLD : BUBBLE[ci % BUBBLE.length];
      return `<span class="qo${set && set.pop.has(i) ? " out" : ""}${ci === 8 ? " gold" : ""}" style="--c1:${c1};--c2:${c2};--cd:${cd}" translate="no">${esc(w)}</span>`; }).join("");
    opts.classList.toggle("many", raw.o.length > 3 || raw.o.join("").length > 26);
  }
  const card = $("#qtop .qcard"); if (card && GAME.qH !== card.offsetHeight) { const first = GAME.qH == null; GAME.qH = card.offsetHeight; if (!first) gameLayout(); }
}
function onAnswerResult(m) {
  const G = PS.G, q = PS.q; if (!q || m.q !== q.q) return;
  PS.lastAr = { q: m.q, ok: m.ok, t: Date.now() };
  const set = G && G.qb, ans = q.o[m.a];
  if (set && set.id === m.q) { set.done = 1; set.doneT = performance.now(); set.wait = performance.now() + 20000; G.popBalloons(set, m.ok ? null : m.i, !!m.ok); }
  if (m.ok) $$("#qOpts .qo").forEach((o, j) => o.classList.toggle("right", j === m.a));
  const lq = qLocal(q);
  if (m.ok) {
    PS.combo = m.c || (PS.combo || 0) + 1; SFX.ok(); if (m.gd) setTimeout(SFX.combo, 180);
    speak(q.k === "gap" ? q.tx.replace("___", ans) : ans);
    recordQ(lq, ans, true, ans);
    rewardDash(m.gd);
    puStrip("תשובה נכונה!", m.pu, m.gd);
  } else {
    SFX.no(); if (G) G.apply("wrong", 1.1);
    if (PS.combo) { PS.combo = 0; renderCombo(); }
    const sb = $("#sbar"); if (sb) { sb.classList.remove("shake"); void sb.offsetWidth; sb.classList.add("shake"); }
    toast(`${T_("לא נכון. התשובה:")} ${ans}`, "bad", 2000);
    $$("#qOpts .qo").forEach((o, j) => { o.classList.toggle("out", j === m.i); o.classList.toggle("right", j === m.a); });
    recordQ(lq, q.o[m.i], false, ans);
  }
}
function renderCombo() { const c = $("#hCombo"); if (!c) return; const m = comboMul(PS.combo || 0); c.style.display = m > 1 ? "" : "none"; $("b", c).textContent = "x" + m; c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop"); renderBar(); }
/* 1.3: a correct answer = a short dash (golden: twice as long) */
function rewardDash(gold) { if (PS.G) { PS.G.apply("cheer"); PS.G.apply("dash", DUR.dash * (gold ? 2 : 1)); } }
/* ---------- power-ups ---------- */
function renderPower() {
  const b = $("#bPwr"); if (!b) return;
  const k = PS.held;
  b.classList.toggle("empty", !k); b.classList.toggle("has", !!k);
  $("#pwrImg").src = IMG_BASE + (k ? PU[k].img : "pu-boost-speed") + ".png";
  b.title = k ? T_(PU[k].he) : T_("אין כוח-על. בנו משפט נכון כדי לזכות");
}
function usePower() {
  if (!PS.G || !PS.held || PS.using || performance.now() < GAME.startPerf) return;
  const k = PS.held;
  PS.using = 1; setTimeout(() => (PS.using = 0), 600);
  if (PU[k].boost) { applyBoost(k); PS.held = null; renderPower(); }
  toHost({ t: "use", k });
}
function applyBoost(k) {
  const G = PS.G; if (!G) return;
  if (k === "shield") { G.shield = true; clearTimeout(PS.shT); PS.shT = setTimeout(() => (G.shield = false), DUR.shield * 1000); }
  else G.apply(k);
  SFX.go(); toast(T_(PU[k].he) + "!", "good", 1100);
}
function onUseResult(m) {
  if (!m.ok) { if (m.why === "ahead") toast(T_("אין אף אחד לפניכם. שמרו את הכוח"), "", 1700); return; }
  if (!PU[m.k].boost) { PS.held = null; renderPower(); SFX.go(); toast(m.bl ? T_("המגן של היריב חסם את ההתקפה") : `${T_(PU[m.k].he)} → ${m.bn || ""}`, m.bl ? "" : "good", 1500); }
}
function onFx(m, G) {
  if (!G) return;
  const mine = !GAME.projector && m.b === PS.pid && m.a !== PS.pid;
  if (m.k === "yay") { G.addFx(m.gd ? "gold" : "yay", m.a); if (GAME.projector) feedBurst(m); return; }
  if (!PU[m.k]) return;
  if (PU[m.k].boost) return;   // boosts are drawn from the owner's flags
  G.addFx(m.bl ? "blocked" : m.k, m.a, m.b);
  if (mine) {
    if (m.bl) { G.shield = false; toast(T_("המגן חסם התקפה!"), "good", 1500); return; }
    setTimeout(() => { G.apply(m.k); SFX.hit(); }, m.k === "rocket" ? 600 : 0);
    toast(`${T_(PU[m.k].he)}! (${m.an || ""})`, "bad", 1500);
  }
}
/* projector: a short burst next to the newest feed line (SVG sparkles, no emoji) */
function feedBurst(m) {
  const fd = $("#feed"); if (!fd || LOW) return;
  const b = document.createElement("div"); b.className = "fburst" + (m.gd ? " gold" : "");
  b.innerHTML = [0, 1, 2, 3, 4, 5].map((i) => `<i style="--a:${i * 60}deg">${ico("star", 22, 2, "currentColor", "currentColor")}</i>`).join("");
  fd.appendChild(b); setTimeout(() => b.remove(), 1100);
}
function onSnap(m, G) {
  const t = performance.now();
  for (const [pid, x, y, f, rk] of m.p) { G.sample(pid, x, y, f, t); const pp = G.players.get(pid); if (pp && rk && pp.rank !== rk) { pp.rank = rk; G.rkAt = t; } }
}
function fitRou() {
  const box = $("#ov .ovk"); if (!box || !box.querySelector(".rou") || !GAME) return;
  const needH = box.scrollHeight + 24, k = parseFloat(getComputedStyle(GAME.el).getPropertyValue("--k")) || 1, vv = window.visualViewport;
  const W = vv ? Math.min(innerWidth, vv.width) : innerWidth, Hh = vv ? Math.min(innerHeight, vv.height) : innerHeight;
  box.style.transform = `translate(-50%,-50%) scale(${Math.min(k, Hh / needH, W / 1240).toFixed(3)})`;
}
/* 1.3: the power-up draw is a small strip at the top of the screen (no window, no blur, nothing hidden):
   the icons roll for about a second, land on the prize and it drops into the power button. The runner keeps running. */
function puStrip(head, pu, gold) {
  if (!GAME) return;
  clearTimeout(PS.rouT); clearInterval(PS.rouI);
  const old = $("#pus"); if (old) old.remove();
  const tt = $("#toast"); if (tt) tt.style.display = "none";
  const el = document.createElement("div"); el.id = "pus"; el.className = "pus" + (gold ? " gold" : ""); el.setAttribute("role", "status");
  el.innerHTML = `<span class="pc">${ico("check", 22, 3.4, "#fff")}</span><span class="ph">${esc(T_(head))}</span>`
    + `<span class="pd">${ico("zap", 18, 2.8, "currentColor", "currentColor")}<span>${esc(T_(gold ? "האצה כפולה" : "האצה"))}</span></span>`
    + (pu ? `<span class="pw"><img id="pusImg" src="${IMG_BASE}${PU[pu].img}.png" alt=""></span><span class="pl" id="pusL">${esc(T_("מגריל כוח-על…"))}</span>` : "");
  GAME.el.appendChild(el);
  if (pu) {
    const keys = GAME.qm ? PU_KEYS.filter((k) => k !== "magnet") : PU_KEYS, im = $("#pusImg", el); let n = 0;
    PS.rouI = setInterval(() => {
      if (++n >= 11) {
        clearInterval(PS.rouI);
        if (im) im.src = IMG_BASE + PU[pu].img + ".png";
        el.classList.add("won"); const l = $("#pusL", el); if (l) l.innerHTML = `<span>${esc(T_("קיבלתם:"))}</span> <b>${esc(T_(PU[pu].he))}</b>`;
        PS.held = pu; renderPower(); SFX.go();
        const b = $("#bPwr"); if (b) { b.classList.remove("got"); void b.offsetWidth; b.classList.add("got"); }
        return;
      }
      if (im) im.src = IMG_BASE + PU[keys[(n * 3) % keys.length]].img + ".png";
      if (n % 2) SFX.roll();
    }, 85);
  }
  PS.rouT = setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 320); }, pu ? 2300 : 1400);
}
let toastT = 0;
/* 1.1.1: why a sentence is wrong, in short words. {a} {b} {c} are English words from the sentence (kept left-to-right). */
const WHY = {
  s3: "עם {a} צריך {b} (עם s)", nos: "עם {a} צריך {b} (בלי s)",
  be: "עם {a} צריך {b} (I am · he is · they are)", bep: "עם {a} צריך {b} (I/he was · they were)",
  an: "לפני {a} כותבים {b}", after: "אחרי {a} צריך {b}", art: "חסר {b} לפני {a}",
  verb: "חסר פועל, למשל {b}", subj: "חסר נושא, למשל {b}", noverb: "אין פועל במשפט",
  before: "{a} צריך לבוא לפני {b}", after2: "{a} צריך לבוא אחרי {b}",
  extra: "המילה {a} מיותרת", miss: "חסרה המילה {b}", form: "צריך {b} ולא {c}"
};
function hintToast(h) {
  if (!GAME) return;
  const k = h.k === "be" && /^(was|were)$/.test(h.b) ? "bep" : h.k;
  const tpl = T_(WHY[k]);
  const html = esc(tpl).replace(/\{([abc])\}/g, (_, x) => `<bdi class="en hw" dir="ltr" translate="no">${esc(h[x] || "")}</bdi>`);
  let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; GAME.el.appendChild(t); }
  t.className = "toast bad hint"; t.innerHTML = `<span dir="auto">${html}</span>`; t.style.display = "";
  clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = "none"; }, 3400);
}
function toast(txt, kind, ms) {
  if (!GAME) return;
  let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; GAME.el.appendChild(t); }
  t.className = "toast " + (kind || "") + (kind === "bad" ? " hint" : ""); t.textContent = txt; t.style.display = "";   // 1.1.1: red messages may wrap
  clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = "none"; }, ms || 1500);
}
function showFinish() {
  const ov = $("#ov"); if (!ov || !GAME) return;
  SFX.win(); ov.classList.remove("dim"); GAME.el.classList.remove("rouon");
  ov.innerHTML = `<div class="ovk"><div class="fin-ov"><div class="big">${esc(T_("סיימתם!"))} <span>${esc(T_("מקום"))}</span> <b class="en">${PS.finPlace}</b></div>
    <div class="sm" id="finWait">${esc(T_("ממתינים לשאר הרצים…"))}</div></div></div>`;
}
function gameMenu() {
  if (PS.G) PS.G.input = { l: 0, r: 0, ax: 0 }; if (GAME && GAME.joyEnd) GAME.joyEnd();
  const dlg = document.createElement("div"); dlg.className = "menu-dlg";
  const vh0 = window.visualViewport ? visualViewport.height : window.innerHeight;
  dlg.innerHTML = `<div class="card" style="--k2:${Math.min(1.2, Math.max(0.5, Math.min(window.innerWidth / 420, vh0 / 560)))}"><h3>תפריט</h3>
    <button class="btn wbtn" id="mSound">${ico(MUTE ? "volume-x" : "volume-on", 22, 2.6)}<span>${MUTE ? "צליל: כבוי" : "צליל: פועל"}</span></button>
    <button class="btn wbtn" id="mVoice">${ico(VOICE ? "speak" : "volume-x", 22, 2.6)}<span>${VOICE ? "הקראה: כן" : "הקראה: לא"}</span></button>
    <button class="btn wbtn" id="mHelp">${ico("help", 22, 2.6)}<span>איך משחקים</span></button>
    <button class="btn wbtn" id="mGfx">${ico(gfxIcon(), 22, 2.6, gfxColor())}<span>${gfxLabel()}</span></button>
    ${H ? `<button class="btn orange" id="mEnd">${ico("flag-fin", 22, 2.4)}<span>סיים לכולם</span></button>` : ""}
    <button class="btn red" id="mLeave">${ico("door", 22, 2.6)}<span>יציאה</span></button>
    <button class="btn green" id="mClose">${ico("play", 22, 2.6, "#fff", "#fff")}<span>חזרה</span></button></div>`;
  GAME.el.appendChild(dlg); fitDlg(dlg);
  const close = () => dlg.remove();
  $("#mClose", dlg).onclick = close;
  $("#mSound", dlg).onclick = () => { MUTE = !MUTE; LS.set("ss-mute", MUTE); musicBtnRefresh(); musicSync(); close(); };
  $("#mVoice", dlg).onclick = () => { VOICE = !VOICE; LS.set("ss-voice", VOICE); if (!VOICE) try { speechSynthesis.cancel(); } catch (e) {} close(); };
  $("#mHelp", dlg).onclick = () => { close(); helpDlg(); };
  $("#mGfx", dlg).onclick = () => { applyGfx(GFX_CYCLE[(GFX_CYCLE.indexOf(GFX) + 1) % GFX_CYCLE.length]); close(); };
  if ($("#mEnd", dlg)) $("#mEnd", dlg).onclick = () => { close(); hostEnd(); };
  $("#mLeave", dlg).onclick = () => { close(); openExit(); };
}
/* in-game help: controls, points by length, golden words, combo, power-ups */
function helpDlg() {
  const old = $("#helpDlg"); if (old) { old.remove(); return; }
  const qm = GAME ? GAME.qm : "";
  const dlg = document.createElement("div"); dlg.className = "menu-dlg"; dlg.id = "helpDlg";
  const kinds = qm ? `<div class="hkinds">${[["gap","השלימו"],["opp","ההפך"],["syn","נרדפת"],["v2","עבר"],["v3","V3"],["def","איזו מילה?"],["tr","תרגום"]].map(([k, t]) => `<span>${ico(QICO[k], 16, 2.4)}<b>${t}</b></span>`).join("")}</div>` : "";
  dlg.innerHTML = `<div class="card help" style="--k2:${1}"><h3>${ico("help", 24, 2.6)}<span>איך משחקים</span></h3>
    <div class="hgrid">
      <div class="hsec"><h4>שליטה</h4>
        <p>${ico("chev-right", 18, 3)}<span>ג׳ויסטיק: הליכה או ריצה. מחשב: ← →</span></p>
        <p>${ico("arrow-up", 18, 3)}<span>קפיצה: כפתור ירוק או רווח. פעמיים = כפולה</span></p>
        <p>${ico("arrow-down", 18, 3)}<span>ירידה: ג׳ויסטיק למטה, כפתור או ↓</span></p>
        ${qm ? `<p>${ico("balloon", 18, 2.6)}<span>קפצו לבלון בצבע התשובה. הליכה עוברת מתחת</span></p>${kinds}`
        : `<p>${ico("puzzle", 18, 2.6)}<span>אוספים מילים לפס. מחק / שלח. לחיצה ארוכה מחליפה סדר</span></p>`}</div>
      <div class="hsec"><h4>מי מנצח?</h4>
        <p>${ico("flag-fin", 18, 2.4)}<span>הראשון בקו הסיום. רק המקום קובע</span></p>
        <p>${ico("zap", 18, 2.6)}<span>${qm ? "תשובה נכונה" : "משפט נכון"}: האצה וכוח-על (E)</span></p>
        <p class="gold">${ico("star", 18, 2.4, "currentColor", "currentColor")}<span>${qm ? "בלון זהוב: האצה כפולה" : "מילה זהובה: האצה כפולה"}</span></p>
        <p>${ico("x", 18, 2.8)}<span>${qm ? "טעות: האטה ושאלה חדשה" : "טעות: האטה. מתקנים בפס"}</span></p></div>
    </div>
    <button class="btn green" id="hOk">${ico("play", 22, 2.6, "#fff", "#fff")}<span>הבנתי</span></button></div>`;
  (GAME ? GAME.el : document.body).appendChild(dlg); fitDlg(dlg);
  $("#hOk", dlg).onclick = () => dlg.remove();
  dlg.onclick = (e) => { if (e.target === dlg) dlg.remove(); };
}
/* new room state during the race: names, ranks, finish */
function gameState(st) {
  if (!GAME) return;
  GAME.st = st;
  const G = GAME.G;
  G.players = playersMap(st); 
  GAME.endPerf = performance.now() + st.left;
  if (Math.abs(performance.now() + st.go - GAME.startPerf) > 400 && st.go > 0) { GAME.startPerf = performance.now() + st.go; G.startAt = GAME.startPerf; }
  const me = st.pl.find((p) => p[0] === PS.pid);
  if (me && !GAME.projector) { const b = $("#hPts b"); if (b) b.textContent = String(me[3]); }
  if (GAME.projector) renderBoard(st);
}
function renderBoard(st) {
  st = st || (GAME && GAME.st); const lb = $("#lb"); if (!lb || !st || !GAME) return;
  const G = GAME.G;
  /* 1.2: the order and the badges are the race position (progress along the track) */
  const rk = (p) => { const q = G.players.get(p[0]); return (q && q.rank) || p[9]; };
  const all = st.pl.slice().sort((a, b) => rk(a) - rk(b) || a[0] - b[0]);
  const order = all.slice(0, 8), wp = G.watch && all.find((p) => p[0] === G.watch);
  if (wp && !order.includes(wp)) order.push(wp);   // the watched player is always listed
  /* 1.3: the right column is how far along the track (or the finish time), not points */
  const far = (p) => { if (p[5]) return -1; const q = G.posOf(p[0]); return q ? Math.round(100 * G.progress(q.x)) : p[11] || 0; };
  const sig = order.map((p) => p[0] + ":" + rk(p) + ":" + far(p) + ":" + p[1]).join(",") + "|" + G.watch + "|" + (G.watch ? 0 : G.leadPid);
  if (GAME.bsig !== sig) {
    GAME.bsig = sig;
    lb.innerHTML = `<h4>${ico("trophy", 22, 2.6, "#ff7a00")}<span>מיקום במירוץ</span></h4>` + order.map((p) => `<div class="rr${G.watch === p[0] ? " watch" : ""}" data-pid="${p[0]}" role="button" tabindex="0" aria-label="${esc(p[1])}"><span class="rk">${rk(p)}</span>${av(p[2], 32)}<span class="n" translate="no">${esc(p[1])}</span>${G.watch === p[0] ? `<span class="wi">${ico("eye", 16, 2.8, "#fff")}</span>` : ""}${far(p) < 0 ? `<span class="s fin">${ico("flag-fin", 16, 2.4)}</span>` : `<span class="s pr">${far(p)}%</span>`}</div>`).join("") + (PROJ && H ? watchBarHTML() : "");
  }
  const fd = $("#feed"); if (fd && st === GAME.st && GAME.fsig !== JSON.stringify(st.feed || [])) { GAME.fsig = JSON.stringify(st.feed || []); fd.innerHTML = (st.feed || []).slice(-3).map((f) => `<div class="fi">${av(f.ch, 34)}<span translate="no">${esc(f.n)}</span><span class="en" translate="no">${esc(f.s)}</span><b class="fz">${ico("zap", 18, 2.8, "currentColor", "currentColor")}</b>${f.gd ? `<span class="fg">${ico("star", 18, 2.4, "currentColor", "currentColor")}</span>` : ""}</div>`).join(""); }
}
function fmt(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
function hudTick() {
  if (!GAME) return;
  const G = GAME.G, st = GAME.st, t = performance.now();
  // countdown
  const ov = $("#ov");
  const cd = Math.ceil((GAME.startPerf - t) / 1000);
  if (cd > 0 && cd <= 3) { if (GAME.lastCd !== cd) { GAME.lastCd = cd; ov.innerHTML = `<div class="ovk"><div class="cdown en">${cd}</div></div>`; SFX.tick(); } }
  else if (cd > 3) { if (GAME.lastCd !== "w") { GAME.lastCd = "w"; ov.innerHTML = `<div class="ovk"><div class="fin-ov"><div class="big">${esc(T_("מתכוננים…"))}</div><div class="sm">${esc(T_(GAME.projector ? "התלמידים רצים מהטלפון" : "קופצים ברווח או בכפתור הקפיצה"))}</div></div></div>`; } }
  else if (GAME.lastCd !== "go" && GAME.lastCd !== "done") { GAME.lastCd = "go"; ov.innerHTML = `<div class="ovk"><div class="cdown en">GO!</div></div>`; SFX.go(); setTimeout(() => { if (GAME && GAME.lastCd === "go") { GAME.lastCd = "done"; const o = $("#ov"); if (o && o.querySelector(".cdown")) o.innerHTML = ""; } }, 700); }
  // Balloons / Translation: no reply or no next question for a while (a lost message) -> ask the host again
  if (GAME.qm && !GAME.projector && PS.G && t > GAME.startPerf + 2500 && !PS.finPlace && !(PS.G.me && PS.G.me.fin)) {
    const q = PS.G.qb, since = !q ? t - (PS.noQT || (PS.noQT = t)) : q.done ? t - q.doneT : q.wait ? t - q.wait : 0;
    if (q) PS.noQT = 0;
    if (since > 2500 && (!PS.qqT || t - PS.qqT > 2500)) { PS.qqT = t; toHost({ t: "qq", q: q ? q.id : 0 }); }
  }
  // timer
  const tm = $("#hTime b"); if (tm) tm.textContent = fmt(Math.min(GAME.endPerf - t, Math.max(0, GAME.endPerf - t)));
  if (PS.finPlace && $("#finWait")) $("#finWait").textContent = T_("ממתינים לשאר הרצים…") + " " + fmt(GAME.endPerf - t);
  // positions: me + everyone from the snapshots
  const pos = [];
  for (const p of st.pl) {
    const q = G.posOf(p[0]);
    if (!q && !(G.me && p[0] === PS.pid)) continue;
    const x = G.me && p[0] === PS.pid ? G.me.x : q.x;
    pos.push({ pid: p[0], ch: p[2], x, fin: p[5] || (G.me && p[0] === PS.pid && PS.finPlace) || 0 });
  }
  pos.sort((a, b) => (a.fin || 999) - (b.fin || 999) || b.x - a.x);
  const pl = $("#hPlace b"); if (pl) { const i = pos.findIndex((p) => p.pid === PS.pid); pl.textContent = `${i < 0 ? "-" : i + 1}/${st.pl.length}`; }
  const heads = $("#heads");
  if (heads) {
    let lead = 0; for (const p of pos) lead = Math.max(lead, G.progress(p.x));
    const myProg = G.me ? G.progress(G.me.x) : lead;
    $("#pfill").style.width = (100 * (GAME.projector ? lead : myProg)).toFixed(1) + "%";
    GAME.leadProg = lead;
    if (GAME.projector) renderBoard();
    const shown = pos.slice(0, 30).reverse();
    heads.innerHTML = shown.map((p) => { const c = CHAR_COLORS[p.ch] || CHAR_COLORS.zik; const me = p.pid === PS.pid && !GAME.projector; return `<span class="av hd ${me ? "me" : ""}${GAME.projector && G.watch === p.pid ? " watch" : ""}"${H ? ` data-pid="${p.pid}"` : ""} style="left:${(100 * G.progress(p.x)).toFixed(1)}%;--c1:${c[0]};--c2:${c[1]}"><img src="${IMG_BASE}head-${p.ch}.png" alt=""></span>`; }).join("");
  }
}

/* ================= 1.2: host tools — bigger QR, player details / watch / kick, join dock, exit, music ================= */
const stageRoot = () => document.body;
const shortAddr = () => (H ? joinURL() : location.href).replace(/^https?:\/\//, "").replace(/\?.*$/, "").replace(/\/(index\.html)?$/, "");
function qrSvgOf(url) { try { const q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { return ""; } }

/* ---- the enlarged QR (in-page lightbox: tap anywhere, X or Esc closes) ---- */
function openQR() {
  if (!H) return;
  closeQR(); closePop();
  const c = H.code, el = document.createElement("div");
  el.dir = DIR; el.id = "qrlb"; el.className = "qrlb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", T_("קוד QR להצטרפות"));
  el.innerHTML = `<div class="qrlb-card"><button class="qrlb-x" id="qrlbX" aria-label="${T_("סגירה")}" title="${T_("סגירה")}">${ico("x", 32, 3.6)}</button>
    <div class="qrlb-qr">${qrSvgOf(joinURL())}</div><div class="qrlb-l">${T_("קוד החדר")}</div>
    <div class="qrlb-code fred en" translate="no" dir="ltr">${c.slice(0, 3)} ${c.slice(3)}</div>
    <div class="qrlb-url en" translate="no" dir="ltr">${esc(shortAddr())}</div>
    <div class="qrlb-hint">${T_("לחצו בכל מקום כדי לסגור")}</div></div>`;
  el.onclick = closeQR;
  document.body.appendChild(el);
  try { $("#qrlbX").focus({ preventScroll: true }); } catch (e) {}
}
function closeQR() { const el = $("#qrlb"); if (el) el.remove(); }

/* ---- who is this player (tap / hover): details, watch, remove ---- */
let POP = null;
const progOf = (p) => (H && H.L ? Math.max(0, Math.min(1, (p.x - H.L.start) / (H.L.finish - H.L.start))) : 0);
function playerInfo(pid) {
  if (!H) return null;
  for (const p of H.players.values()) if (p.pid === pid) {
    const racing = H.ph === "race";
    return { pid, name: p.name, ch: p.ch, local: !!p.local, cid: p.cid, sents: p.sents, rk: racing || H.ph === "end" ? rankOf().get(p.cid) : 0, pr: racing || H.ph === "end" ? progOf(p) : 0, fin: p.fin,
      canWatch: racing && (H.mode === "present" || H.presenter) && !!PROJ, watching: !!(PROJ && PROJ.watch === pid), on: p.on || p.local };
  }
  return null;
}
function popHTML(info, confirmStep, sticky) {
  const c = CHAR_COLORS[info.ch] || CHAR_COLORS.zik, kick = sticky && !info.local;
  let act = "";
  if (sticky) {
    if (confirmStep) act = `<div class="pp-q">${T_("להוציא מהמשחק?")}</div><div class="pp-b"><button class="btn sm red" data-pp="yes">${ico("user-x", 18, 2.8, "#fff")}<span>${T_("כן, להוציא")}</span></button><button class="btn sm wbtn" data-pp="no"><span>${T_("ביטול")}</span></button></div>`;
    else act = `<div class="pp-b">${info.canWatch ? `<button class="btn sm ${info.watching ? "orange" : "blue"}" data-pp="watch">${ico(info.watching ? "eye-off" : "eye", 18, 2.8, "#fff")}<span>${T_(info.watching ? "להפסיק לצפות" : "צפייה בשחקן")}</span></button>` : ""}${kick ? `<button class="btn sm red pp-kick" data-pp="kick">${ico("user-x", 18, 2.8, "#fff")}<span>${T_("הוצאה מהמשחק")}</span></button>` : ""}</div>`;
  }
  const stats = (info.rk ? `<span class="pp-st"><span>${T_("מקום")}</span> <b class="fred">${info.rk}</b></span><span class="pp-st"><span>${T_("מהמסלול")}</span> <b class="fred">${Math.round(info.pr * 100)}%</b></span>` : "") + (H && H.ph !== "lobby" ? `<span class="pp-st"><span>${T_("תשובות נכונות")}</span> <b class="fred">${info.sents}</b></span>` : "") + (!info.on ? `<span class="pp-st off">${T_("לא מחובר")}</span>` : "");
  return `<div class="pp-h">${av(info.ch, 44)}<span class="pp-n" style="--c:${c[0]}" translate="no">${esc(info.name)}</span>${info.local ? `<em class="pp-me">${T_("אני")}</em>` : ""}${sticky ? `<button class="pp-x" data-pp="close" aria-label="${T_("סגירה")}" title="${T_("סגירה")}">${ico("x", 18, 3.2)}</button>` : ""}</div>${stats ? `<div class="pp-s">${stats}</div>` : ""}${act}`;
}
/* anchor: a DOM element, or a point {x, y} (a runner on the canvas) */
function openPop(pid, anchor, o) {
  o = o || {}; const info = playerInfo(pid); if (!info || !anchor) return;
  const sticky = !!o.sticky;
  if (POP && POP.pid === pid && POP.sticky === sticky && POP.anchor === anchor && !o.confirm) return;
  closePop();
  const el = document.createElement("div");
  el.dir = DIR; el.className = "ppop " + (sticky ? "st" : "tip"); el.setAttribute("role", sticky ? "dialog" : "tooltip"); el.setAttribute("aria-label", info.name);
  el.innerHTML = popHTML(info, !!o.confirm, sticky);
  document.body.appendChild(el);
  const isEl = anchor.nodeType === 1, first = isEl ? (anchor.className.split(" ")[0] || "") : "";
  POP = { pid, el, anchor, isEl, sticky, confirm: !!o.confirm, sel: isEl ? "." + first + '[data-pid="' + pid + '"]' : "", sig: "", t: 0, iv: setInterval(popRefresh, 250) };
  POP.sig = popSig(info);
  if (isEl) anchor.classList.add("pop-hl");
  if (sticky) POP.t = setTimeout(() => { if (POP && !POP.confirm) closePop(); }, 25000);
  popPlace();
}
const popSig = (i) => [i.name, i.rk, i.sents, Math.round(i.pr * 20), i.watching, i.on, i.canWatch].join("|");
function popPlace() {
  if (!POP) return;
  const { el, anchor } = POP, vv = window.visualViewport, W = vv ? Math.min(innerWidth, vv.width) : innerWidth, Hh = vv ? Math.min(innerHeight, vv.height) : innerHeight;
  const r = POP.isEl ? anchor.getBoundingClientRect() : { left: anchor.x - 4, right: anchor.x + 4, top: anchor.y - 4, bottom: anchor.y + 4, width: 8, height: 8 };
  const w = el.offsetWidth, h = el.offsetHeight, cx = r.left + r.width / 2;
  let y = r.top - h - 12; if (y < 8) y = r.bottom + 12;
  el.style.left = Math.round(Math.max(8, Math.min(W - w - 8, cx - w / 2))) + "px"; el.style.top = Math.round(Math.max(8, Math.min(Hh - h - 8, y))) + "px";
}
function closePop() {
  if (!POP) return;
  clearInterval(POP.iv); clearTimeout(POP.t); try { POP.el.remove(); if (POP.isEl) POP.anchor.classList.remove("pop-hl"); } catch (e) {}
  POP = null;
}
function popRefresh() {
  if (!POP) return;
  const info = playerInfo(POP.pid);
  if (!info) { closePop(); return; }
  if (POP.isEl && !POP.anchor.isConnected) { const a = document.querySelector(POP.sel); if (!a) { closePop(); return; } POP.anchor = a; a.classList.add("pop-hl"); }
  const sig = popSig(info);
  if (sig !== POP.sig && !POP.confirm) { POP.sig = sig; POP.el.innerHTML = popHTML(info, false, POP.sticky); }
  popPlace();
}
function popAction(a) {
  if (!POP) return;
  const pid = POP.pid;
  if (a === "close" || a === "no") { closePop(); return; }
  if (a === "kick") { openPop(pid, POP.anchor, { sticky: true, confirm: true }); return; }
  if (a === "watch") { const was = PROJ && PROJ.watch === pid; closePop(); setWatch(was ? 0 : pid); return; }
  if (a === "yes") { const info = playerInfo(pid); closePop(); if (info && info.cid && hostKick(info.cid)) toast(T_("השחקן הוצא מהמשחק"), "", 2200); }
}

/* ---- the projector camera: auto (leader) or one player ---- */
function setWatch(pid) { if (!PROJ) return; PROJ.watch = pid | 0; SFX.tap(); renderBoard(); }
function watchOrder() {
  if (!H || !PROJ) return [];
  const rk = rankOf();
  return [...H.players.values()].filter((p) => PROJ.remote.has(p.pid)).sort((a, b) => rk.get(a.cid) - rk.get(b.cid)).map((p) => p.pid);
}
function watchStep(dir) {
  const ord = watchOrder(); if (!ord.length || !PROJ) return;
  const cur = PROJ.focusPid || PROJ.leadPid, i = ord.indexOf(cur);
  setWatch(ord[(i < 0 ? 0 : i + dir + ord.length) % ord.length]);
}
function watchBarHTML() {
  if (!PROJ || !H) return "";
  const f = PROJ.watch ? PROJ.watch : PROJ.leadPid, pl = f && [...H.players.values()].find((p) => p.pid === f), nm = pl ? esc(pl.name) : "";
  const lab = PROJ.watch ? `<span class="wl on">${ico("eye", 18, 2.8, "#fff")}<span>${T_("צופים ב:")}</span> <b translate="no">${nm}</b></span>` : `<span class="wl">${ico("crown", 18, 2.6, "#ff9a1f")}<span>${T_("אוטומטי: עוקבים אחרי המוביל")}</span>${nm ? ` <b translate="no">${nm}</b>` : ""}</span>`;
  return `<div class="wbar" role="group" aria-label="${T_("מצלמה")}">${lab}<span class="wb"><button class="wbn ${PROJ.watch ? "" : "on"}" data-w="auto" aria-pressed="${!PROJ.watch}"><span>${T_("אוטו")}</span></button><button class="wbn ic" data-w="prev" aria-label="${T_("הקודם")}" title="${T_("הקודם")}">${ico(FWD, 18, 3)}</button><button class="wbn ic" data-w="next" aria-label="${T_("הבא")}" title="${T_("הבא")}">${ico(BACK, 18, 3)}</button></span></div>`;
}

/* ---- toast on the body (for host actions) ---- */
/* ---- exit during the race: a player leaves alone; the host closes the room for everyone ---- */
function openExit() {
  if (H && (!H.players || ![...H.players.values()].filter((p) => !p.local).length)) { leaveToMenu(); return; }
  if ($("#xcf")) return;
  closePop(); closeQR();
  const host = !!H, el = document.createElement("div");
  el.dir = DIR; el.id = "xcf"; el.className = "xcf"; el.setAttribute("role", "alertdialog"); el.setAttribute("aria-modal", "true");
  el.innerHTML = `<div class="xcf-card"><div class="xcf-ic">${ico("log-out", 34, 2.8, "#fff")}</div>
    <div class="xcf-t">${T_(host ? "לסגור את החדר לכולם?" : "לצאת מהמירוץ?")}</div>${host ? `<div class="xcf-s">${T_("כל השחקנים יחזרו לתפריט.")}</div>` : ""}
    <div class="xcf-b"><button class="btn red" data-xc="yes">${T_(host ? "כן, לסגור את החדר" : "כן, לצאת")}</button><button class="btn wbtn" data-xc="no">${T_(host ? "המשך במירוץ" : "ביטול")}</button></div></div>`;
  document.body.appendChild(el);
  try { $('[data-xc="no"]', el).focus({ preventScroll: true }); } catch (e) {}
}
function closeExit() { const el = $("#xcf"); if (el) el.remove(); }
function exitRace() {
  closeExit();
  if (!H) { try { if (PS.net && !PS.local) PS.net.send({ t: "leave" }); } catch (e) {} }
  LS.set("ss-join", null); homeScreen();   // host: closes the room (players are told); player: just leaves
}
const exitBtn = (cls) => `<button type="button" class="${cls || "gbtn"}" id="bExit" aria-label="${T_(H ? "יציאה מהחדר" : "יציאה")}" title="${T_(H ? "יציאה מהחדר" : "יציאה")}">${ico("log-out", 18, 2.8)}<span>${T_(H ? "יציאה מהחדר" : "יציאה")}</span></button>`;

/* ---- what a removed player sees (kicked) / when the host closes the room ---- */
function noticeScreen(kind) {
  const kicked = kind === "kicked";
  leaveAll(); LS.set("ss-join", null);
  try { history.replaceState(null, "", location.pathname + (TEST ? "?test=1" : "")); } catch (e) {}
  show("notice", () => {
    stage.innerHTML = `<section class="scr" id="s-notice">${bgDiv()}
      <div class="topbar"><div class="grp"><span id="langSlot"></span></div><div class="grp">${backHub()}</div></div>
      <div class="card kickc" role="alert"><div class="kick-ic">${ico(kicked ? "user-x" : "log-out", 60, 2.6, "#fff")}</div>
        <div class="kick-t">${T_(kicked ? "הוצאתם מהמשחק על ידי המורה" : "המורה סגר/ה את החדר")}</div><div class="kick-s">${T_("אפשר לחזור לתפריט.")}</div>
        <button class="btn orange kick-b" id="bKMenu">${ico("home", 26, 3)}<span>${T_("חזרה לתפריט")}</span></button></div></section>`;
    wireTop(); $("#bKMenu").onclick = () => homeScreen();
  });
}

/* ---- the join dock: link, code and a small QR in a corner of the host / projector screen (hide it any time) ---- */
let JD = LS.get("ss-joindock", null);                 // null: default (shown on a computer / projector, folded on a phone)
const jdOn = () => (JD == null ? Math.min(window.innerWidth, window.innerHeight) >= 560 : !!JD);
function dockHTML() {
  if (!H) return "";
  if (!jdOn()) return `<button class="gbtn ic jd-show" id="bJoinDock" aria-pressed="false" aria-label="${T_("הצגת קוד ההצטרפות")}" title="${T_("הצגת קוד ההצטרפות")}">${ico("hash", 22, 2.8)}</button>`;
  const c = H.code;
  return `<div class="jdock" id="jdock"><button class="gbtn ic jd-hide" id="bJoinDock" aria-pressed="true" aria-label="${T_("הסתרת קוד ההצטרפות")}" title="${T_("הסתרת קוד ההצטרפות")}">${ico("eye-off", 18, 2.8)}</button>
    <div class="jdqr" id="qr" role="button" tabindex="0" aria-label="${T_("הגדלת קוד ה-QR")}" title="${T_("הגדלת קוד ה-QR")}">${qrSvgOf(joinURL())}<span class="qr-zoom">${ico("zoom-in", 14, 2.8, "#fff")}</span></div>
    <div class="jdmeta"><div class="jdk">${ico("hash", 16, 2.8, "#22b573")}<span class="jdcode fred en" translate="no" dir="ltr">${c.slice(0, 3)} ${c.slice(3)}</span></div>
      <div class="jdurl en" translate="no" dir="ltr">${ico("link", 14, 2.8, "#2f7bff")}<span>${esc(shortAddr())}</span></div></div></div>`;
}
function joinDockToggle() {
  JD = !jdOn(); LS.set("ss-joindock", JD);
  const old = $("#jdock") || $("#bJoinDock"); if (!old || !GAME) return;
  old.outerHTML = dockHTML();
}

/* ---- music: original loops generated live (WebAudio, no audio files) — the same engine and tunes as Word Race.
   Lobby: relaxed bouncy loop · race: faster driving loop (speeds up in the last third) · results: short victory jingle.
   Every device (projector, host, phones) plays its own, each with its own toggle (remembered); off while the game sound is muted. ---- */
let MUSIC_ON = LS.get("ss-music", true) !== false;
const MU = { cur: "", key: "", base: 0.5, d: null, step: 0, next: 0, tempo: 1, g: null, an: null, iv: 0, gest: false, noise: null };
const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
const musicActive = () => MUSIC_ON && !MUTE;
function muDuck(ms) {   // lower the music under a spoken word so they never fight
  if (!MU.d || !AC || !MU.cur) return;
  try { const t = AC.currentTime, g = MU.d.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.4, t + 0.04); g.setValueAtTime(0.4, t + ms / 1000); g.linearRampToValueAtTime(1, t + ms / 1000 + 0.3); } catch (e) {}
}
const musicBtnHTML = (cls) => `<button class="${cls} musicbtn ${musicActive() ? "" : "off"}" id="bMusic" aria-pressed="${musicActive()}" aria-label="${T_("מוזיקת רקע")}" title="${T_("מוזיקת רקע")}">${ico(musicActive() ? "music" : "music-off", 22, 2.6)}</button>`;
function musicBtnRefresh() { $$("#bMusic").forEach((b) => { b.classList.toggle("off", !musicActive()); b.setAttribute("aria-pressed", String(musicActive())); b.innerHTML = ico(musicActive() ? "music" : "music-off", 22, 2.6); }); }
function musicToggle() {
  if (MUTE) { MUTE = false; MUSIC_ON = true; LS.set("ss-mute", false); const s = $("#bSound"); if (s) s.innerHTML = ico("volume-on", 22, 2.6); } else MUSIC_ON = !MUSIC_ON;
  LS.set("ss-music", MUSIC_ON); musicBtnRefresh(); musicSync(); if (musicActive()) SFX.tap();
}
function muCtx() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume().catch(() => {}); return AC; } catch (e) { return null; } }
function muNoise() {
  if (MU.noise) return MU.noise;
  const b = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (MU.noise = b);
}
function muTone(f, t, dur, type, vol, dest, atk) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (atk || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, dur));
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function muKick(t, vol, dest) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2);
}
function muHat(t, vol, dest, hp, len) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = muNoise(); f.type = "highpass"; f.frequency.value = hp || 7000;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.05)); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + (len || 0.05) + 0.02);
}
/* chord roots (bass), chord tones (arp) and a lead hook per bar; steps are 16ths, 16 per bar, 4 bars per loop */
const MUS = {
  lobby: {
    bpm: 108, roots: [48, 45, 41, 43], arp: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]], bass: [[0, 0], [3, 0], [6, 7], [8, 0], [11, 0], [14, 7]],
    lead: [[[0, 76, 2], [3, 79, 1], [4, 76, 2], [8, 72, 2], [10, 74, 2], [12, 76, 4]], [[0, 72, 2], [3, 76, 1], [4, 81, 2], [8, 79, 2], [10, 76, 2], [12, 74, 4]],
      [[0, 77, 2], [3, 81, 1], [4, 77, 2], [8, 74, 2], [10, 76, 2], [12, 77, 4]], [[0, 79, 2], [3, 74, 1], [4, 79, 2], [6, 83, 2], [8, 81, 2], [10, 79, 2], [12, 76, 2], [14, 74, 2]]]
  },
  race: {
    bpm: 142, roots: [45, 41, 48, 43], arp: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], bass: [[0, 0], [2, 0], [4, 12], [6, 0], [8, 0], [10, 0], [12, 12], [14, 7]],
    lead: [[[0, 81, 1], [2, 81, 1], [3, 84, 1], [4, 81, 2], [8, 79, 1], [10, 76, 2], [12, 79, 2]], [[0, 77, 1], [2, 77, 1], [3, 81, 1], [4, 77, 2], [8, 76, 1], [10, 72, 2], [12, 76, 2]],
      [[0, 79, 1], [2, 79, 1], [3, 84, 1], [4, 79, 2], [8, 76, 1], [10, 79, 2], [12, 84, 2]], [[0, 83, 1], [2, 83, 1], [3, 79, 1], [4, 74, 2], [8, 76, 1], [10, 79, 1], [12, 83, 3]]]
  }
};
function muStep(kind, s, t, sd) {
  const P = MUS[kind], bar = Math.floor(s / 16) % 4, k = s % 16, race = kind === "race", d = MU.g, root = P.roots[bar];
  if (race) { if (k % 4 === 0) muKick(t, 0.5, d); if (k === 4 || k === 12) muHat(t, 0.16, d, 2500, 0.09); if (k % 2 === 0) muHat(t, k % 4 === 2 ? 0.1 : 0.05, d, 8000, 0.04); }
  else { if (k === 0 || k === 8) muKick(t, 0.32, d); if (k === 4 || k === 12) muHat(t, 0.06, d, 6500, 0.07); }
  for (const [bs, off] of P.bass) if (bs === k) muTone(mtof(root + off), t, sd * (race ? 1.8 : 2.6), "triangle", race ? 0.2 : 0.17, d, 0.008);
  if (race ? true : k % 2 === 0) { const a = P.arp[bar], i = race ? [0, 1, 2, 1][k % 4] : [0, 1, 2, 1][(k >> 1) % 4]; muTone(mtof(a[i] + (race ? 12 : 0)), t, sd * (race ? 1.2 : 1.6), "square", race ? 0.022 : 0.026, d, 0.005); }
  for (const [ls, n, len] of P.lead[bar]) if (ls === k) muTone(mtof(n), t, sd * len * 0.92, race ? "sawtooth" : "triangle", race ? 0.05 : 0.09, d, 0.012);
}
function muSched() {
  if (!MU.cur || !AC || MU.cur === "win") return;
  const P = MUS[MU.cur], sd = 60 / P.bpm / 4 / MU.tempo;
  if (MU.next < AC.currentTime) MU.next = AC.currentTime + 0.05;
  while (MU.next < AC.currentTime + 0.3) { muStep(MU.cur, MU.step++, MU.next, sd); MU.next += sd; }
}
function muJingle(t0) {
  const d = MU.g, q = 0.15;
  [[72, 0], [76, 1], [79, 2], [84, 3], [79, 4], [84, 5]].forEach(([n, i]) => muTone(mtof(n), t0 + i * q, q * 1.6, "triangle", 0.12, d, 0.01));
  [72, 76, 79, 84].forEach((n) => muTone(mtof(n), t0 + 6 * q, 1.6, "triangle", 0.09, d, 0.02));
  [60, 64, 67].forEach((n) => muTone(mtof(n), t0 + 6 * q, 1.6, "square", 0.02, d, 0.02));
  muKick(t0, 0.35, d); muKick(t0 + 6 * q, 0.4, d); muHat(t0 + 3 * q, 0.1, d, 5000, 0.12);
  [[88, 7], [91, 8], [96, 9]].forEach(([n, i]) => muTone(mtof(n), t0 + 6 * q + (i - 7) * 0.09, 0.9, "sine", 0.05, d, 0.005));
}
function muStop(fade) {
  clearInterval(MU.iv); MU.iv = 0; MU.cur = ""; MU.key = "";
  const g = MU.g; MU.g = null;
  if (g && AC) { try { const t = AC.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + (fade || 0.25)); } catch (e) {} setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (fade || 0.25) * 1000 + 300); }
}
function muStart(kind, key) {
  if (!muCtx()) return;
  muStop(0.2);
  const g = AC.createGain(), t = AC.currentTime;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(MU.base || 0.5, t + 0.4);
  if (!MU.d) { MU.d = AC.createGain(); MU.d.connect(AC.destination); MU.an = AC.createAnalyser(); MU.an.fftSize = 512; MU.d.connect(MU.an); }
  g.connect(MU.d);
  MU.g = g; MU.cur = kind; MU.key = key; MU.step = 0; MU.next = t + 0.08;
  if (kind === "win") { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(MU.base || 0.5, t); muJingle(t + 0.05); return; }
  muSched(); MU.iv = setInterval(muSched, 90);
}
/* what this device should be hearing: the room state it is looking at */
function musicState() {
  if (!musicActive() || document.visibilityState === "hidden") return null;
  const v = VIEW.name; let ph = "", race = 0;
  if (H) { if ((H.mode === "online" && !H.presenter) && ![...H.players.values()].some((p) => p.local)) return null; ph = H.ph; race = H.race; }
  else if (PS.code && PS.pid && PS.st) { ph = PS.st.ph; race = PS.st.race; }
  if (!ph) return null;
  if (ph === "lobby") return v === "lobby" ? { k: "lobby", key: "lobby" } : null;
  if (ph === "race") return v === "game" && GAME && GAME.startPerf - performance.now() < 400 ? { k: "race", key: "race" } : null;   // silent during the countdown
  if (ph === "end") return v === "results" ? { k: "win", key: "win" + race } : null;
  return null;
}
function musicSync() {
  const st = musicState();
  if (!st) { if (MU.cur || MU.key) muStop(0.3); return; }
  MU.tempo = st.k === "race" ? (GAME && GAME.leadProg >= 0.9 ? 1.25 : GAME && GAME.leadProg >= 0.7 ? 1.12 : 1) : 1;
  if (!MU.gest || st.key === MU.key) return;
  MU.base = H && (H.mode === "present" || H.presenter) ? 0.5 : 0.36;   // phones / creator devices a little softer than the projector
  muStart(st.k, st.key);
}
["pointerdown", "keydown", "touchend", "click"].forEach((ev) => document.addEventListener(ev, () => {
  if (!MU.gest) { MU.gest = true; muCtx(); musicSync(); } else if (AC && AC.state === "suspended") AC.resume().catch(() => {});
}, true));
document.addEventListener("visibilitychange", () => musicSync());
setInterval(musicSync, 600);
window.__SSMusic = { get cur() { return MU.cur; }, get tempo() { return MU.tempo; }, get on() { return musicActive(); }, get state() { return AC ? AC.state : "none"; },
  level() { if (!MU.an) return 0; const a = new Float32Array(MU.an.fftSize); MU.an.getFloatTimeDomainData(a); let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); } };

/* ---- one set of listeners for all of the above ---- */
(function () {
  document.addEventListener("click", (e) => {
    const tg = e.target; if (!tg || !tg.closest) return;
    if (tg.closest("#qrlb")) return;
    if (tg.closest("#xcf")) {
      const xc = tg.closest("[data-xc]");
      if (xc) { if (xc.dataset.xc === "yes") exitRace(); else closeExit(); } else if (tg.classList.contains("xcf")) closeExit();
      return;
    }
    if (tg.closest("#bExit")) { openExit(); return; }
    if (tg.closest("#bMusic")) { musicToggle(); return; }
    if (tg.closest("#bJoinDock")) { joinDockToggle(); return; }
    if (tg.closest("#bSkipAll")) { hostSkipAll(); return; }
    if (tg.closest("#bSkipQ")) { skipMyQ(); return; }
    if (tg.closest("#qr, .qrzoom") && H) { openQR(); return; }
    const w = tg.closest("[data-w]"); if (w) { const k = w.dataset.w; if (k === "auto") setWatch(0); else watchStep(k === "next" ? 1 : -1); return; }
    const pa = tg.closest("[data-pp]"); if (pa) { popAction(pa.dataset.pp); return; }
    if (tg.closest(".ppop")) return;
    if (H && tg.id === "cv" && GAME && GAME.projector && PROJ) {
      const r = tg.getBoundingClientRect(), pid = PROJ.pickAt(e.clientX - r.left, e.clientY - r.top);
      if (pid && playerInfo(pid)) { openPop(pid, { x: e.clientX, y: e.clientY }, { sticky: true }); return; }
      closePop(); return;
    }
    const t = H && tg.closest("[data-pid]");
    if (t && playerInfo(+t.dataset.pid)) { openPop(+t.dataset.pid, t, { sticky: true }); return; }
    closePop();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if ($("#xcf")) closeExit(); else if ($("#qrlb")) closeQR(); else closePop(); return; }
    if ((e.key === "Enter" || e.key === " ") && e.target && e.target.matches && e.target.matches("[data-pid],#qr") && H) { e.preventDefault(); e.target.click(); }
  });
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || !H || (POP && POP.sticky) || !e.target.closest) return;
    const t = e.target.closest("[data-pid]"); if (t && playerInfo(+t.dataset.pid)) openPop(+t.dataset.pid, t, { sticky: false });
  });
  document.addEventListener("pointerout", (e) => {
    if (e.pointerType !== "mouse" || !POP || POP.sticky || !e.target.closest) return;
    const t = e.target.closest("[data-pid]"), to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest("[data-pid]") : null;
    if (t && t !== to) closePop();
  });
  /* the runner's own skip button (Balloons / Translation) */
})();
let lastSkq = 0;
function skipMyQ() {
  if (!PS.q || !GAME || GAME.projector || !GAME.qm || PS.finPlace || now() - lastSkq < 800) return;
  if (GAME.st && GAME.st.set && GAME.st.set.sk === 0) return;
  lastSkq = now(); SFX.tap();
  toHost({ t: "skq", q: PS.q.q, x: PS.G && PS.G.me ? Math.round(PS.G.me.x) : 0 });
}

/* ---------- results to the Englishia account (logged-in players only, from their own device) ---------- */
function recordAnswer(words, ok) {
  try {
    if (!window.EnglishiaAuth || !EnglishiaAuth.user) return;
    const s = pretty(words), alt = ok ? null : findOrder(words);
    EnglishiaAuth.recordAnswer(GAME_ID, { item: "sentence:" + s.slice(0, 60), topic: "בניית משפטים", level: GAME ? GAME.st.set.l : "", prompt: `Build an English sentence (${words.length} words)`,
      correct: ok, given: s, expected: ok ? s : alt ? pretty(alt) : "any correct sentence" });
  } catch (e) {}
}
function recordQ(q, given, ok, expected) {
  try {
    if (!window.EnglishiaAuth || !EnglishiaAuth.user || !q) return;
    const md = GAME ? GAME.qm : "q";
    EnglishiaAuth.recordAnswer(GAME_ID, { item: q.k + ":" + String(q.te || q.tx).slice(0, 60), topic: md === "t" ? "תרגום" : "בלונים", level: GAME ? GAME.st.set.l : "",
      prompt: `${QLEAD[q.k] || ""}: ${q.tx}`.slice(0, 160), correct: ok, given: String(given || ""), expected: String(expected || "") });
  } catch (e) {}
}
function recordEnd(m) {
  try {
    if (!window.EnglishiaAuth || !EnglishiaAuth.user || m.mode === "present" && PS.local) return;
    const key = "end:" + m.race; if (PS.recorded[key]) return; PS.recorded[key] = 1;
    const me = m.pl.find((p) => p[0] === PS.pid); if (!me) return;
    EnglishiaAuth.recordSession(GAME_ID, me[3], Math.max(1, Math.round((now() - (PS.sessionStart || now())) / 1000)));
    if (EnglishiaAuth.flushAnswers) EnglishiaAuth.flushAnswers();
  } catch (e) {}
}
const waitScreen = () => lobbyScreen();

/* ================= 06 RESULTS ================= */
/* 1.3: under each name on the podium and in the list: the finish time, or how far along the track */
const resWhat = (p) => (p[5] && p[10] ? `${ico("flag-fin", 16, 2.4)}<span class="en">${fmt(p[10])}</span>` : `<span class="en">${p[11] == null ? "" : p[11] + "%"}</span><small>${esc(T_("מהמסלול"))}</small>`);
function resultsScreen(st, projector) {
  if (!st) return;
  show("results", () => {
    const order = st.pl.slice().sort((a, b) => a[9] - b[9]), qmR = st.set && st.set.md && st.set.md !== "b";
    const me = projector ? null : order.find((p) => p[0] === PS.pid);
    const top3 = [order[0], order[1], order[2]];
    const rest = order.length > 3 ? order.slice(3) : order;
    const W = MOBILE ? 360 : 640, ih = Math.round(W * 313 / 800);
    // physical spots on the podium image: bronze left, gold middle, silver right
    const spots = [{ i: 0, cx: 0.491, top: 0.005, c: "gold" }, { i: 1, cx: 0.79, top: 0.2 }, { i: 2, cx: 0.193, top: 0.337 }];
    const baseB = MOBILE ? 0 : 40;
    const pod = spots.map((s) => {
      const p = top3[s.i]; const blockTop = baseB + Math.round((1 - s.top) * ih);
      const left = Math.round(s.cx * W);
      const chH = Math.round((MOBILE ? (s.i ? 104 : 120) : (s.i ? 172 : 196)));
      const label = `<div class="pod" style="left:${left}px;top:${(MOBILE ? ih + 130 : 560) - blockTop + (MOBILE ? 10 : 18)}px;width:${MOBILE ? 100 : 160}px"><div class="pl en" style="${MOBILE ? "font-size:34px" : ""}">${s.i + 1}</div>
        ${p ? `<div class="pn" translate="no" style="${MOBILE ? "font-size:15px" : ""}">${esc(p[1])}${p[0] === PS.pid && !projector ? ` <span class="me">${esc(T_("אני"))}</span>` : ""}</div><div class="pp">${resWhat(p)}</div>` : ""}</div>`;
      const ch = p ? `<div class="podc" style="left:${left}px;bottom:${blockTop - Math.round(chH * 0.035)}px">${s.i === 0 ? `<span class="crown" style="bottom:${chH + 4}px">${ico("crown", MOBILE ? 30 : 44, 2.4, "#c98a00", "#ffc83a")}</span>` : ""}<img src="${IMG_BASE}cheer-${p[2]}.png" alt="" style="height:${chH}px"></div>` : "";
      return label + ch;
    }).join("");
    const podium = `<div class="podium" style="${MOBILE ? `left:15px;width:${W}px;top:${Math.max(118, Math.min(170, MH - 690))}px;height:${ih + 130}px;bottom:auto` : ""}"><img class="pimg" src="${IMG_BASE}podium.png" alt="" style="width:${W}px;bottom:${baseB}px">${pod}</div>`;
    const list = rest.slice(0, MOBILE ? 4 : 12).map((p) => `<div class="rr ${p[0] === PS.pid && !projector ? "me" : ""}"><span class="rk">${p[9]}</span>${av(p[2], 34)}<span class="n" translate="no">${esc(p[1])}</span><span class="s">${resWhat(p)}</span></div>`).join("") || `<div class="sub" style="justify-content:center">${esc(T_("רק רץ אחד במירוץ"))}</div>`;
    const myPl = me ? `<div class="mypl">${ico("medal", 20, 2.6)}<span>סיימת במקום</span> <b>${me[9]}</b> <span>מתוך</span> <b>${order.length}</b></div>` : "";
    const stats = me ? `<div class="sub" style="margin-top:2px">התוצאות שלי</div><div class="stats">
      <div class="stat"><span class="hi green">${ico("check", 16, 3, "#fff")}</span><b>${me[6]}</b><span>${qmR ? "תשובות נכונות" : "משפטים נכונים"}</span></div>
      <div class="stat"><span class="hi blue">${ico(qmR ? "balloon" : "book", 16, 2.6, "#fff")}</span><b>${me[7]}</b><span>${qmR ? "שאלות" : "מילים שנאספו"}</span></div>
      <div class="stat"><span class="hi orange">${ico("zap", 16, 2.6, "#fff")}</span><b>${me[8]}</b><span>כוחות-על</span></div></div>` : "";
    const restT = order.length > 3 ? "שאר הרצים" : "כל הרצים";
    const btns = `<div class="res-btns"><button class="btn orange" id="bAgain">${ico("rotate", 22, 2.8, "#fff")}<span>מירוץ חוזר</span></button><button class="btn wbtn" id="bMenu2">${ico("home", 22, 2.6)}<span>לתפריט</span></button></div>`;
    if (MOBILE) {
      stage.innerHTML = `<section class="scr" id="s-res">${bgDiv()}
        <div class="topbar"><div class="grp">${musicBtnHTML("pill iconbtn")}<span id="langSlot"></span></div><div class="grp">${backHub()}</div></div>
        <div class="ttl res-title" style="top:62px;font-size:40px">סוף המירוץ!</div>
        ${podium}
        <div class="card mcard" id="resCard" style="top:${Math.max(118, Math.min(170, MH - 690)) + ih + 150}px;bottom:96px;display:flex;flex-direction:column;gap:7px;padding:12px">${myPl}<div class="rlist">${list}</div>${stats.replace('class="stats"', 'class="stats" style="grid-template-columns:repeat(3,1fr)"')}</div>
        <div style="position:absolute;left:16px;right:16px;bottom:16px">${btns.replace('class="res-btns"', 'class="res-btns" style="gap:12px"')}</div>
      </section>`;
    } else {
      stage.innerHTML = `<section class="scr" id="s-res">${bgDiv()}
        <div class="topbar">${topLeft()}<div class="grp">${backHub()}</div></div>
        <div class="ttl res-title" style="font-size:58px;pointer-events:none">סוף המירוץ!</div>
        <div class="card res-card" id="resCard" style="top:92px">${myPl}<div class="sub" style="font-size:19px"><span class="hi purple" style="width:30px;height:30px;border-radius:9px">${ico("trophy", 17, 2.6, "#fff")}</span>${restT}</div><div class="rlist">${list}</div>${stats}${btns}</div>
        ${podium}
      </section>`;
    }
    wireTop();
    $("#bAgain").onclick = () => { SFX.tap(); if (H) hostRematch(); else { PS.dismissed = st.race; lobbyScreen(); } };
    $("#bMenu2").onclick = () => { if (H && H.players.size && !confirm(T_("לסגור את החדר?"))) return; LS.set("ss-join", null); homeScreen(); };
    const hb = $("#bHub"); if (hb && H) hb.onclick = (e) => { if (H.players.size && !confirm(T_("לסגור את החדר?"))) e.preventDefault(); };
    if (!projector && me && me[9] <= 3) SFX.win();
  });
}

/* ================= BOOT ================= */
window.addEventListener("pagehide", () => { try { if (PS.net && !PS.local) PS.net.send({ t: "bye" }); if (H && H.net) H.net.broadcast({ t: "closed" }); } catch (e) {} });
document.addEventListener("visibilitychange", () => { if (!document.hidden && PS.code && !PS.local && PS.net && now() - PS.lastMsg > 6000) reconnectSoon(); });
/* silent freeze for the shared bug-report button: no pause overlay, so the screenshot is the game as it was */
document.addEventListener("englishia-bugreport-pause", () => {
  try {
    if (!GAME || GAME._brPause) return;
    GAME._brPause = true;
    GAME._brAt = performance.now();
    if (GAME.joyEnd) GAME.joyEnd();
    if (GAME.G) { GAME.G.input = { l: 0, r: 0, ax: 0 }; if (GAME.G.hold) GAME.G.hold(true); }
  } catch (e) {}
});
document.addEventListener("englishia-bugreport-resume", () => {
  try {
    if (!GAME || !GAME._brPause) return;
    const dt = performance.now() - (GAME._brAt || performance.now());
    GAME.startPerf += dt; GAME.endPerf += dt;
    if (GAME.G && GAME.G.hold) GAME.G.hold(false);
    GAME._brPause = false; GAME._brAt = 0;
  } catch (e) {}
});
document.addEventListener("englishia-bugreport-capture", () => {
  try { if (GAME && GAME.G && GAME.G.redraw) GAME.G.redraw(); } catch (e) {}
});
let runImgsP = null, runImgsReady = false;
function ensureRunImages() {
  if (!runImgsP) {
    runImgsP = loadImages(IMG_BASE, { phase: "run" }).then(() => loadImages(IMG_BASE, { phase: "fx", low: LOW })).then(() => { runImgsReady = true; });
  } else if (!LOW) {
    runImgsP = runImgsP.then(() => loadImages(IMG_BASE, { phase: "fx", low: false }));
  }
  return runImgsP;
}
function boot() {
  fit();
  const code = (URLP.get("code") || "").replace(/\D/g, "").slice(0, 6);
  if (code.length === 6) {
    ensureRunImages();
    const r = LS.get("ss-join", null);
    if (r && r.code === code && r.name && now() - (r.at || 0) < 3 * 3600e3) playerJoin(code, r.name, CH[r.ch] ? r.ch : "zik");
    else characterScreen({ code });
  } else homeScreen();
}
/* hooks used by the automated tests only */
window.__SS = {
  get H() { return H; }, get PS() { return PS; }, get GAME() { return GAME; }, get VIEW() { return VIEW.name; },
  check: (w) => check(w), findOrder: (w) => findOrder(w),
  fill(words) { if (!TEST || !GAME) return false; PS.bar = words.map((w, i) => ({ w, id: i })); PS.sel = -1; renderBar(); return true; },
  submit() { submitSentence(); }, use() { usePower(); }, jump() { PS.G && PS.G.jump(); },
  give(k) { if (!TEST) return; PS.held = k; if (H) { const me = [...H.players.values()].find((p) => p.local); if (me) me.held = k; } renderPower(); },
  setX(x) { if (TEST && PS.G && PS.G.me) PS.G.me.x = x; },
  recv(m, cid) { if (TEST && H) hostRecv(m, cid); },
  answer(i) { if (!TEST || !PS.G || !PS.G.qb || PS.G.qb.wait) return false; const q = PS.G.qb; q.wait = performance.now(); toHost({ t: "ans", q: q.id, i, x: Math.round(PS.G.me.x) }); return true; },
  hostQ(pid) { if (!TEST || !H) return null; const p = [...H.players.values()].find((x) => x.pid === pid); return p && p.q ? { id: p.q.id, a: p.q.a, o: p.q.o, k: p.q.k, x: p.q.x, done: !!p.q.done } : null; },
  get PROJ() { return PROJ; }, ranks() { return H ? [...rankOf()].map(([cid, r]) => [H.players.get(cid).pid, r]).sort((a, b) => a[1] - b[1]) : null; },
  setP(pid, o) { if (!TEST || !H) return false; const p = [...H.players.values()].find((x) => x.pid === pid); if (!p) return false; Object.assign(p, o); return true; },
  tick() { hostSnap(); hostBroadcast(); }, openQR: () => openQR(), kick: (pid) => { const p = [...H.players.values()].find((x) => x.pid === pid); return p ? hostKick(p.cid) : false; },
  dropQ(n) { if (TEST) PS.dropQ = n; }, quiz: () => QZ, renderQ: () => TEST && renderQ(),
  loadQuiz: () => TEST && ensureQuiz(),
  showQ(q) { if (!TEST || !GAME) return false; const m = Object.assign({ t: "q", r: GAME.st.race, q: q.id || q.q || 1, x: 0, g: 0 }, q); PS.q = m; if (PS.G) PS.G.setQ(PS.pid, { id: m.q, o: m.o, x: m.x || 0, g: m.g || 0 }); renderQ(); return true; },
  setQSeen(n) { if (TEST && GAME) GAME.qSeen = n; },
  missing() { try { return EnglishiaLang.missing(); } catch (e) { return []; } },
  setGfx(g) { applyGfx(g === "normal" ? "high" : g); },
  gfx() { return { pref: GFX, low: !!LOW, autoDropped: !!autoDropped }; }
};
boot();
