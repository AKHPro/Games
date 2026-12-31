/* Reading Texts · טקסטים לקריאה · Main App · Demo v1.1.10 */
(function () {
  "use strict";

  var VERSION = "1.1.10";
  var LS_MUTED = "englishia_rt_muted";
  var LS_SCALE = "englishia_rt_scale";
  var LS_SETTINGS = "englishia_rt_settings_v1";

  var LEVELS = {
    "elem-4": {
      he: "יסודי · כיתה ד׳",
      en: "Israeli Elementary Grade 4 (A1 beginner)",
      desc: "very simple high-frequency words and short clear sentences",
      words: 70, paragraphs: 2,
      qAutoHe: "שאלות אמריקאיות פשוטות + שאלה פתוחה קצרה",
      qAutoPrompt: "Include 2 simple multiple-choice questions (type: 'mc', 4 options A-D) and 1 short open question (type: 'open')."
    },
    "elem-5": {
      he: "יסודי · כיתה ה׳",
      en: "Israeli Elementary Grade 5 (A1)",
      desc: "simple everyday vocabulary and clear short sentences",
      words: 95, paragraphs: 2,
      qAutoHe: "שאלות אמריקאיות + שאלה פתוחה קצרה",
      qAutoPrompt: "Include 2 multiple-choice questions (type: 'mc', 4 options A-D) and 1 open question (type: 'open')."
    },
    "elem-6": {
      he: "יסודי · כיתה ו׳",
      en: "Israeli Elementary Grade 6 (A1+)",
      desc: "clear elementary vocabulary and short paragraphs",
      words: 120, paragraphs: 3,
      qAutoHe: "שאלות אמריקאיות + שאלה פתוחה",
      qAutoPrompt: "Include 2 multiple-choice questions (type: 'mc', 4 options A-D) and 1 open question (type: 'open')."
    },
    "middle": {
      he: "חטיבת ביניים · ז׳–ט׳",
      en: "Israeli Middle School Grades 7-9 (A2)",
      desc: "accessible teen-friendly vocabulary and clear structure",
      words: 165, paragraphs: 3,
      qAutoHe: "שילוב שאלות אמריקאיות ופתוחות",
      qAutoPrompt: "Include 2 multiple-choice questions (type: 'mc', 4 options A-D) and 2 open questions (type: 'open')."
    },
    "mod-a": {
      he: "בגרות · מודל A",
      en: "Israeli Bagrut Module A (3 points, A2)",
      desc: "clear, accessible English suitable for 3-point Bagrut students with straightforward vocabulary",
      words: 190, paragraphs: 3,
      qAutoHe: "8 שאלות הבנה: 3 אמריקאיות, 2 השלמת משפטים ו־3 פתוחות",
      qAutoPrompt: "Create EXACTLY 8 reading-comprehension questions, in this order: 3 multiple-choice (mc), 2 sentence completion (open, format completion), 3 open-ended (open). This represents ONE passage; the full Module A exam has 15 questions across two passages. Do not include opinion writing."
    },
    "mod-c": {
      he: "בגרות · מודל C",
      en: "Israeli Bagrut Module C (3-4 points, B1)",
      desc: "intermediate Bagrut reading comprehension with clear paragraph topics",
      words: 300, paragraphs: 4,
      qAutoHe: "8 שאלות הבנה (3 אמריקאיות, 2 השלמת משפטים ו־3 פתוחות) + מטלת כתיבת דעה נפרדת של 70–90 מילים",
      qAutoPrompt: "Create EXACTLY 9 items, in this order: Part I reading comprehension with 8 questions: 3 multiple-choice (mc), 2 sentence completion (open, format completion), 3 open-ended (open). Then Part II: 1 separate opinion-writing task (opinion), asking for 70-90 words. Never omit this final writing task."
    },
    "mod-e": {
      he: "בגרות · מודל E",
      en: "Israeli Bagrut Module E (4-5 points, B2)",
      desc: "upper-intermediate Bagrut reading comprehension with richer vocabulary and inference",
      words: 400, paragraphs: 5,
      qAutoHe: "9 שאלות הבנה: 3 אמריקאיות, השלמת משפט, נכון או לא נכון עם נימוק, מילה בהקשר ו־3 פתוחות",
      qAutoPrompt: "Create EXACTLY 9 reading-comprehension questions, in this order: 3 multiple-choice (mc), 1 sentence completion (open, format completion), 1 true/false with justification (open, format truefalse), 1 vocabulary-in-context (open, format vocabulary), 3 open-ended questions including inference (open). Do not add an opinion-writing task."
    },
    "mod-g": {
      he: "בגרות · מודל G",
      en: "Israeli Bagrut Module G (5 points, B2+/C1)",
      desc: "advanced high-school reading passage with nuanced arguments",
      words: 480, paragraphs: 5,
      qAutoHe: "9 שאלות הבנה (2 אמריקאיות, השלמת משפט, נכון או לא נכון עם נימוק, מילה בהקשר ו־4 פתוחות) + מטלת כתיבת דעה נפרדת של 120–140 מילים",
      qAutoPrompt: "Create EXACTLY 10 items, in this order: Part I reading comprehension with 9 questions: 2 multiple-choice (mc), 1 sentence completion (open, format completion), 1 true/false with justification (open, format truefalse), 1 vocabulary-in-context (open, format vocabulary), 4 open-ended analytical/inference questions including one quote from the text (open). Then Part II: 1 separate opinion-writing task (opinion), asking for 120-140 words."
    }
  };

  var GRAMMARS = {
    "mixed": { he: "מעורב (כל הזמנים)", en: "Mixed tenses", desc: "natural level-appropriate grammar" },
    "present-simple": { he: "Present Simple בלבד", en: "Present Simple", desc: "habits, facts, routines using V1 / V1+s and do/does" },
    "past-simple": { he: "Past Simple בלבד", en: "Past Simple", desc: "completed past events using V2 and did" },
    "present-progressive": { he: "Present Progressive בלבד", en: "Present Progressive", desc: "actions happening now using am/is/are + V-ing" },
    "future": { he: "Future (will / going to)", en: "Future Simple (will / going to)", desc: "plans and predictions using will and be going to" },
    "present-perfect": { he: "Present Perfect", en: "Present Perfect", desc: "experiences and recent changes using have/has + V3" },
    "passive": { he: "Passive Voice (סביל)", en: "Passive Voice", desc: "focus on actions/processes using be + V3" },
    "conditionals": { he: "Conditionals (תנאים)", en: "Conditionals (First & Second)", desc: "if-clauses with will/would" },
    "modals": { he: "Modals (can / should / must)", en: "Modal Verbs", desc: "advice, ability, and obligation using can, could, should, must, might" }
  };

  var LENGTH_WORDS = { short: 110, medium: 220, long: 350, xl: 480 };
  var DIFFICULTIES = {
    easy: "קל — שפה פשוטה יותר",
    normal: "רגיל — לפי הרמה",
    hard: "מאתגר — שפה עשירה יותר"
  };
  var QTYPES = { mc: "אמריקאיות", open: "פתוחות", opinion: "דעה" };

  function selectedList(value, fallback) {
    if (!value) return [];
    if (Array.isArray(value)) value = value.join(",");
    value = String(value);
    if (value === fallback) return [];
    if (fallback === "auto" && value === "mixed") return ["mc", "open", "opinion"];
    var allowed = fallback === "mixed" ? GRAMMARS : QTYPES;
    return value.split(",").filter(function (k, i, arr) {
      return k && k !== fallback && Object.prototype.hasOwnProperty.call(allowed, k) && arr.indexOf(k) === i;
    });
  }
  function normalizeMulti(value, fallback) {
    var list = selectedList(value, fallback);
    return list.length ? list.join(",") : fallback;
  }
  function grammarLabel(value) {
    if (!value) return value;
    return String(value).split(",").map(function (k) {
      return GRAMMARS[k] ? GRAMMARS[k].he.replace(" בלבד", "") : k;
    }).join(" + ");
  }
  function qTypeLabel(value) {
    var list = selectedList(value, "auto");
    return list.length ? list.map(function (k) { return QTYPES[k]; }).join(" + ") : "שאלות אוטומטיות לפי הרמה";
  }
  function settingsKey() { return JSON.stringify(state.settings); }

  var IC = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a3 3 0 0 1 2 1 3 3 0 0 1 2-1h5.5A2.5 2.5 0 0 1 22 5.5v13a2.5 2.5 0 0 1-2.5 2.5H14a2.5 2.5 0 0 0-2 1 2.5 2.5 0 0 0-2-1H4.5A2.5 2.5 0 0 1 2 18.5v-13z"/><path d="M12 4v17"/></svg>',
    volOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5.5a9.5 9.5 0 0 1 0 13"/></svg>',
    volOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    translate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h10M9 3v2m1.5 0c-.8 4.2-3.2 7.6-6.5 9.6"/><path d="M6.5 9.5c1.2 1.8 2.8 3.3 4.8 4.4"/><path d="M13 20l4-10 4 10m-6.7-3h5.4"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="11" cy="18" r="2" fill="currentColor"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    phones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2.5"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".7" fill="currentColor"/></svg>'
  };

  var state = {
    view: "landing",
    prefillCode: "",
    lastPhraseAt: 0,
    muted: false,
    scale: 1,
    showHebrew: false,
    showAnswers: false,
    openAns: {},
    mcChoice: {},
    settingsOpen: false,
    customOpen: false,
    loading: false,
    errorMsg: "",
    infoMsg: "",
    seenBankIds: [],
    current: null,
    activeWordEl: null,
    speakingId: null,
    abortCtrl: null,
    settings: {
      level: "mod-c",
      grammar: "mixed",
      length: "auto",
      paragraphs: "auto",
      qType: "auto",
      difficulty: "normal",
      qCount: "auto"
    }
  };
  state.classSource = "bank";
  state.classTopic = "";
  state.bankChoice = "";
  state.classDirty = false;
  state.chipOpen = "";
  state.chipDirty = false;

  /* Load saved preferences */
  try {
    state.muted = localStorage.getItem(LS_MUTED) === "1";
    var sc = parseFloat(localStorage.getItem(LS_SCALE));
    if (sc >= 0.8 && sc <= 1.6) state.scale = sc;
    var sv = localStorage.getItem(LS_SETTINGS);
    if (sv) {
      var parsed = JSON.parse(sv);
      if (parsed && typeof parsed === "object") {
        if (LEVELS[parsed.level]) state.settings.level = parsed.level;
        if (parsed.grammar) state.settings.grammar = normalizeMulti(parsed.grammar, "mixed");
        if (parsed.length) state.settings.length = parsed.length;
        if (parsed.paragraphs) state.settings.paragraphs = parsed.paragraphs;
        if (parsed.qType) state.settings.qType = normalizeMulti(parsed.qType, "auto");
        if (DIFFICULTIES[parsed.difficulty]) state.settings.difficulty = parsed.difficulty;
        if (parsed.qCount === "auto" || (parseInt(parsed.qCount, 10) >= 1 && parseInt(parsed.qCount, 10) <= 15)) state.settings.qCount = String(parsed.qCount);
      }
    }
  } catch (e) {}

  function savePrefs() {
    try {
      localStorage.setItem(LS_MUTED, state.muted ? "1" : "0");
      localStorage.setItem(LS_SCALE, String(state.scale));
      localStorage.setItem(LS_SETTINGS, JSON.stringify(state.settings));
    } catch (e) {}
  }

  function applyScale() {
    document.documentElement.style.setProperty("--text-scale", String(state.scale));
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function resolvedConfig() {
    var lv = LEVELS[state.settings.level] || LEVELS["mod-c"];
    var grList = selectedList(state.settings.grammar, "mixed");
    var gr = grList.length === 1 ? GRAMMARS[grList[0]] : grList.length > 1 ? {
      he: grammarLabel(state.settings.grammar),
      en: grList.map(function (k) { return GRAMMARS[k].en; }).join(", "),
      desc: grList.map(function (k) { return GRAMMARS[k].en + ": " + GRAMMARS[k].desc; }).join("; ")
    } : GRAMMARS.mixed;
    var words = state.settings.length === "auto" ? lv.words : (LENGTH_WORDS[state.settings.length] || lv.words);
    var paras = state.settings.paragraphs === "auto" ? lv.paragraphs : parseInt(state.settings.paragraphs, 10) || lv.paragraphs;
    return {
      level: state.settings.level,
      levelHe: lv.he,
      levelEn: lv.en,
      levelDesc: lv.desc,
      grammar: state.settings.grammar,
      grammarHe: gr.he,
      grammarEn: gr.en,
      grammarDesc: gr.desc,
      words: words,
      paragraphs: paras,
      qType: state.settings.qType,
      difficulty: state.settings.difficulty,
      qCount: state.settings.qCount,
      qAutoHe: lv.qAutoHe,
      qAutoPrompt: lv.qAutoPrompt
    };
  }

  function firstSentence(text) {
    var t = String(text || "");
    var m = /[.!?]+(?:\s|$)/.exec(t);
    return m ? t.slice(0, m.index + m[0].length).trim() : t;
  }

  function countWords(textObj) {
    if (!textObj || !textObj.paragraphs) return 0;
    var joined = textObj.paragraphs.map(function (p) { return p.en || ""; }).join(" ");
    var m = joined.match(/[A-Za-z0-9'’-]+/g);
    return m ? m.length : 0;
  }

  /* ===================== SPEECH (TTS) ===================== */
  var cachedVoice = null;
  function pickEnglishVoice() {
    if (!window.speechSynthesis) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    var pref = voices.find(function (v) { return /^en-US/i.test(v.lang) && /natural|samantha|google|aria|zira/i.test(v.name); })
      || voices.find(function (v) { return /^en-US/i.test(v.lang); })
      || voices.find(function (v) { return /^en-GB/i.test(v.lang); })
      || voices.find(function (v) { return /^en/i.test(v.lang); });
    cachedVoice = pref || null;
    return cachedVoice;
  }
  if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = pickEnglishVoice;
  }

  function stopSpeech() {
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (e) {}
    state.speakingId = null;
    document.querySelectorAll(".rt-speak-btn.speaking").forEach(function (b) { b.classList.remove("speaking"); });
  }

  function speakText(text, speakId, rate) {
    if (state.muted || !text || !window.speechSynthesis) return;
    if (speakId && state.speakingId === speakId) {
      stopSpeech();
      return;
    }
    stopSpeech();
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = rate || 0.94;
      var v = cachedVoice || pickEnglishVoice();
      if (v) u.voice = v;
      if (speakId) {
        state.speakingId = speakId;
        var btn = document.querySelector('[data-speak-id="' + speakId + '"]');
        if (btn) btn.classList.add("speaking");
      }
      u.onend = u.onerror = function () {
        if (!speakId || state.speakingId === speakId) {
          state.speakingId = null;
          document.querySelectorAll(".rt-speak-btn.speaking").forEach(function (b) { b.classList.remove("speaking"); });
        }
      };
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ===================== TOKENIZER (Tap-to-Learn) ===================== */
  function renderTappable(block) {
    var s = String(block || "");
    var out = "";
    var last = 0;
    // Keep punctuation and all separating text exactly as written.
    var sentenceRe = /[^.!?]+(?:[.!?]+['’")\]]*|$)|[.!?]+/g;
    var sm;
    while ((sm = sentenceRe.exec(s)) !== null) {
      if (!sm[0]) { sentenceRe.lastIndex++; continue; }
      out += esc(s.slice(last, sm.index));
      var seg = sm[0];
      var ctxAttr = esc(seg.trim());
      var seen = Object.create(null);
      var tokenIndex = 0;
      var pos = 0;
      var wordRe = /[A-Za-z\u00C0-\u024F]+(?:['’-][A-Za-z\u00C0-\u024F]+)*/g;
      var wm;
      while ((wm = wordRe.exec(seg)) !== null) {
        var tok = wm[0];
        var key = window.RT_DICT.normalizeWord(tok);
        var occurrence = seen[key] || 0;
        seen[key] = occurrence + 1;
        out += esc(seg.slice(pos, wm.index));
        out += '<span role="button" tabindex="0" class="w" data-word="' + esc(tok) + '" data-ctx="' + ctxAttr +
          '" data-ti="' + tokenIndex + '" data-occ="' + occurrence + '">' + esc(tok) + "</span>";
        tokenIndex++;
        pos = wm.index + tok.length;
      }
      out += esc(seg.slice(pos));
      last = sm.index + seg.length;
    }
    out += esc(s.slice(last));
    return out;
  }

  /* ===================== BANK PICKER ===================== */
  function bankMatchesGrammar(t, selected) {
    if (!selected.length) return true;
    return String(t.grammar || "").split(",").some(function (g) { return selected.indexOf(g) >= 0; });
  }

  function questionStructure(level) {
    return (window.RT_MODULE_STRUCTURE || {})[level] || null;
  }

  function adaptQuestions(original, settings) {
    var st = settings || state.settings;
    var qs = (original.questions || []).slice();
    var selected = selectedList(st.qType, "auto");
    var count = parseInt(st.qCount, 10) || 0;
    var out = qs.slice();

    function makeOpinion() {
      return {
        type: "opinion", format: "opinion",
        en: "What do you think about the topic of this text? Give a reason for your answer.",
        he: "מה דעתכם על נושא הטקסט? נמקו את תשובתכם.", options: [],
        answer: "Accept any reasonable opinion supported by a clear reason.",
        answerHe: "יש לקבל כל דעה הגיונית המלווה בנימוק ברור."
      };
    }
    function convert(q, type, excluded) {
      if (q.type === type) return q;
      if (type === "open") return Object.assign({}, q, {
        type: "open", format: "open", options: [],
        answer: q.type === "mc" ? stripOptionPrefix(q.answer) : q.answer,
        answerHe: q.type === "mc" ? stripOptionPrefix(q.answerHe) : q.answerHe
      });
      if (type === "opinion") return makeOpinion();

      /* Convert a written comprehension question into MC using other answers as distractors. */
      var correct = stripOptionPrefix(q.answer || "");
      var distractors = [];
      qs.forEach(function (other) {
        var a = stripOptionPrefix(other.answer || "");
        if (other !== q && other.type !== "opinion" && a && a !== correct && distractors.indexOf(a) < 0 && distractors.length < 3)
          distractors.push(a);
      });
      ["The text does not mention this.", "The opposite happened later.", "Nothing changed at all."].forEach(function (a) {
        if (distractors.length < 3 && a !== correct && distractors.indexOf(a) < 0) distractors.push(a);
      });
      var at = (excluded || 0) % 4;
      var opts = distractors.slice();
      opts.splice(at, 0, correct);
      opts = opts.map(function (o, i) { return "ABCD".charAt(i) + ". " + o; });
      return Object.assign({}, q, {
        type: "mc", format: "mc",
        en: q.en.replace(/^Complete:\s*/i, "Choose the best answer: "),
        he: String(q.he || "").replace(/^השלימו:\s*/, "בחרו את התשובה הטובה ביותר: "),
        options: opts, answer: opts[at], answerHe: "ABCD".charAt(at) + ". " + stripOptionPrefix(q.answerHe || "")
      });
    }

    if (selected.length === 1 && selected[0] === "opinion") {
      var opinionList = qs.filter(function (q) { return q.type === "opinion"; });
      if (!opinionList.length) opinionList.push(makeOpinion());
      var alternatives = [
        { en: "Which detail in this text interested you the most? Explain why.", he: "איזה פרט בטקסט עניין אתכם ביותר? הסבירו מדוע." },
        { en: "Would you recommend this text to a friend? Give a reason.", he: "האם הייתם ממליצים לחבר על הטקסט הזה? נמקו." },
        { en: "How could the topic of this text affect your community? Explain your opinion.", he: "כיצד נושא הטקסט יכול להשפיע על הקהילה שלכם? הסבירו את דעתכם." }
      ];
      var amount = count || ((questionStructure(original.level || st.level) || {}).count) || qs.length;
      out = [];
      for (var oi = 0; oi < amount; oi++) {
        if (oi < opinionList.length) out.push(opinionList[oi]);
        else {
          var alt = alternatives[(oi - opinionList.length) % alternatives.length];
          out.push(Object.assign(makeOpinion(), alt));
        }
      }
      return out;
    }

    if (!selected.length && !count) return out;

    if (selected.length) {
      var pools = {};
      selected.forEach(function (type) {
        pools[type] = qs.filter(function (q) { return q.type === type; });
      });
      var defaultCount = (questionStructure(original.level || st.level) || {}).count || qs.length;
      var total = count || defaultCount;
      out = [];
      var usedQuestions = [];

      /* Distribute the requested number across the chosen types. */
      var distribution = {};
      selected.forEach(function (type, i) {
        distribution[type] = Math.floor(total / selected.length) + (i < total % selected.length ? 1 : 0);
      });

      selected.forEach(function (type) {
        for (var j = 0; j < distribution[type]; j++) {
          var candidate = pools[type].filter(function (q) { return usedQuestions.indexOf(q) < 0; })[0];
          if (!candidate) candidate = qs.filter(function (q) { return usedQuestions.indexOf(q) < 0 && q.type !== "opinion"; })[0];
          if (!candidate) candidate = qs.filter(function (q) { return usedQuestions.indexOf(q) < 0; })[0];

          if (type === "opinion" && !candidate) {
            out.push(makeOpinion());
            continue;
          }
          if (!candidate) {
            if (type === "opinion") { out.push(makeOpinion()); continue; }
            candidate = qs[(j + out.length) % qs.length];
          }
          if (!candidate) continue;
          usedQuestions.push(candidate);
          if (candidate.type === "opinion" && type !== "opinion") {
            var p = (original.paragraphs || [])[0] || { en: "", he: "" };
            var firstSentenceText = firstSentence(p.en || "");
            candidate = {
              type: "open", format: "open",
              en: "What is the topic of this text? Give one detail from the text.",
              he: "מהו נושא הטקסט? ציינו פרט אחד מתוך הטקסט.",
              options: [], answer: firstSentenceText || original.title,
              answerHe: firstSentence(p.he || "") || original.titleHe || ""
            };
          }
          out.push(convert(candidate, type, out.length));
        }
      });
      return out;
    }

    /* Auto types with a manually selected number of questions. */
    if (count >= qs.length) {
      while (out.length < count) {
        var paras = original.paragraphs || [];
        var idx = out.length % Math.max(1, paras.length);
        var para = paras[idx] || { en: original.title, he: original.titleHe || "" };
        var extra = {
          type: "open", format: "open",
          en: "Summarize paragraph " + (idx + 1) + " in one sentence.",
          he: "סכמו את פסקה " + (idx + 1) + " במשפט אחד.",
          options: [],
          answer: firstSentence(para.en || ""),
          answerHe: firstSentence(para.he || "")
        };
        var endOpinion = out.length && out[out.length - 1].type === "opinion";
        if (endOpinion) out.splice(out.length - 1, 0, extra);
        else out.push(extra);
      }
      return out;
    }
    var hasFinalOpinion = qs.length > 0 && qs[qs.length - 1].type === "opinion";
    if (hasFinalOpinion && count > 1) return qs.slice(0, count - 1).concat([qs[qs.length - 1]]);
    if (hasFinalOpinion && count === 1) return [qs[0]];
    return qs.slice(0, count);
  }

  function bankCopy(t) {
    var copy = Object.assign({}, t, { source: "bank" });
    copy.questions = adaptQuestions(t, state.settings);
    if (state.settings.qType !== "auto" || (state.settings.qCount && state.settings.qCount !== "auto")) copy.adaptedQuestions = true;
    copy.difficulty = state.settings.difficulty;
    return copy;
  }

  function sameReadingText(a, b) {
    if (!a || !b) return false;
    if (a.id && b.id && a.id === b.id) return true;
    var norm = function (t) {
      return String(t.title || "").trim().toLowerCase() + "|" +
        (t.paragraphs || []).map(function (p) { return String(p.en || "").trim(); }).join("|");
    };
    return norm(a) === norm(b);
  }

  function classroomUsedTexts() {
    var r = window.RTRoom && window.RTRoom.state;
    var out = [];
    if (state.current) out.push(state.current);
    if (r && r.role === "host") {
      if (r.usedTexts) out = out.concat(r.usedTexts);
      (r.history || []).forEach(function (h) {
        var matching = (window.RT_BANK || []).filter(function (t) { return t.title === h.title; })[0];
        if (matching) out.push(matching);
        else out.push({ title: h.title, paragraphs: [] });
      });
    }
    return out;
  }

  function usedInRoom(t, used) {
    return used.some(function (u) {
      return sameReadingText(t, u) || (!!u && !!(u.title) && String(u.title).trim().toLowerCase() === String(t.title || "").trim().toLowerCase() && (!u.paragraphs || !u.paragraphs.length));
    });
  }

  /* Choose a fresh text, relaxing filters before ever repeating an earlier classroom text. */
  function freshBankText(settings, used, explicitId, widen) {
    settings = settings || state.settings;
    var bank = window.RT_BANK || [];
    var saved = state.settings;
    var chosen = null;
    try {
      state.settings = Object.assign({}, saved, settings);
      var available = bank.filter(function (t) { return !usedInRoom(t, used || []); });
      if (explicitId) chosen = available.filter(function (t) { return t.id === explicitId; })[0] || null;
      if (!chosen) {
        var lv = state.settings.level || "";
        var gs = selectedList(state.settings.grammar, "mixed");
        var order = ["elem-4", "elem-5", "elem-6", "middle", "mod-a", "mod-c", "mod-e", "mod-g"];
        var exact = available.filter(function (t) { return t.level === lv && bankMatchesGrammar(t, gs); });
        var sameLevel = available.filter(function (t) { return t.level === lv; });
        var pool = exact.length ? exact : [];
        if (!pool.length && widen) {
          var group = function (l) { return l.indexOf("elem-") === 0 ? "elem" : (l === "mod-g" ? "mod-e" : l); };
          var distance = function (t) {
            var a = order.indexOf(t.level), b = order.indexOf(lv);
            var grammarMatch = bankMatchesGrammar(t, gs);
            var sameGroup = group(t.level || "") === group(lv);
            var rank = sameGroup && grammarMatch ? 0 : t.level === lv ? 1 : sameGroup ? 2 : grammarMatch ? 3 : 4;
            return rank * 20 + (a < 0 || b < 0 ? 10 : Math.abs(a - b));
          };
          var sorted = available.slice().sort(function (a, b) { return distance(a) - distance(b); });
          if (sorted.length) {
            var best = distance(sorted[0]);
            pool = sorted.filter(function (t) { return distance(t) === best; });
          }
        }
        if (!pool.length) return null;
        var unseen = pool.filter(function (t) { return state.seenBankIds.indexOf(t.id) < 0; });
        if (unseen.length) pool = unseen;
        chosen = pool[Math.floor(Math.random() * pool.length)];
      }
      state.seenBankIds.push(chosen.id);
      return bankCopy(chosen);
    } finally {
      state.settings = saved;
    }
  }

  function nearestBankText(settings) {
    settings = settings || state.settings;
    var bank = window.RT_BANK || [];
    var order = ["elem-4", "elem-5", "elem-6", "middle", "mod-a", "mod-c", "mod-e", "mod-g"];
    var lv = settings.level || "";
    var selected = selectedList(settings.grammar, "mixed");
    function levelGroup(l) {
      if (l.indexOf("elem-") === 0) return "elem";
      if (l === "mod-g") return "mod-e";
      return l;
    }
    var pool = bank.filter(function (t) { return t.level === lv && bankMatchesGrammar(t, selected); });
    if (!pool.length) pool = bank.filter(function (t) { return levelGroup(t.level) === levelGroup(lv) && bankMatchesGrammar(t, selected); });
    if (!pool.length) pool = bank.filter(function (t) { return t.level === lv; });
    if (!pool.length) pool = bank.filter(function (t) { return levelGroup(t.level) === levelGroup(lv); });
    if (!pool.length && selected.length) pool = bank.filter(function (t) { return bankMatchesGrammar(t, selected); });
    if (!pool.length) pool = bank.slice();
    pool = pool.slice().sort(function (a, b) {
      function distance(t) {
        var x = order.indexOf(t.level), y = order.indexOf(lv);
        return x < 0 || y < 0 ? 10 : Math.abs(x - y);
      }
      return distance(a) - distance(b);
    });
    return pool[0] || null;
  }

  function uniqueTitles(texts) {
    var titles = [];
    texts.forEach(function (t) { if (t && t.title && titles.indexOf(t.title) < 0) titles.push(t.title); });
    return titles;
  }

  function classroomBankCandidates(settings, includeRoom) {
    settings = settings || state.settings;
    var gs = selectedList(settings.grammar, "mixed");
    var used = includeRoom ? classroomUsedTexts() : [];
    return (window.RT_BANK || []).filter(function (t) {
      return t.level === settings.level && bankMatchesGrammar(t, gs) && !usedInRoom(t, used);
    });
  }

  function styleExample(settings) {
    var t = nearestBankText(settings);
    if (!t) return null;
    return {
      title: t.title,
      paragraphs: (t.paragraphs || []).map(function (p) { return p.en; }),
      questions: (t.questions || []).map(function (q) { return { type: q.type, en: q.en }; })
    };
  }

  function pickFromBank(preferExact, classroom) {
    if (window.RTRoom && window.RTRoom.state.role === "host" && state.view === "host-room") {
      var used = classroomUsedTexts();
      var fresh = freshBankText(state.settings, used, classroom ? state.bankChoice : "", true);
      if (fresh) return fresh;
      /* All bank texts have been used: at minimum avoid the current text. */
      var alternatives = (window.RT_BANK || []).filter(function (t) { return !sameReadingText(t, state.current); });
      if (alternatives.length) return bankCopy(alternatives[Math.floor(Math.random() * alternatives.length)]);
    }
    var bank = window.RT_BANK || [];
    if (!bank.length) return null;
    if (classroom && state.bankChoice) {
      var explicit = bank.filter(function (t) { return t.id === state.bankChoice; })[0];
      if (explicit) return bankCopy(explicit);
    }
    var lv = state.settings.level;
    var selected = selectedList(state.settings.grammar, "mixed");

    function levelGroup(l) {
      if (l.indexOf("elem-") === 0) return "elem";
      if (l === "mod-g") return "mod-e";
      return l;
    }

    var pool = bank.filter(function (t) { return t.level === lv && bankMatchesGrammar(t, selected); });
    if (!pool.length) pool = bank.filter(function (t) { return levelGroup(t.level) === levelGroup(lv) && bankMatchesGrammar(t, selected); });
    if (!pool.length) pool = bank.filter(function (t) { return t.level === lv; });
    if (!pool.length) pool = bank.filter(function (t) { return levelGroup(t.level) === levelGroup(lv); });
    if (!pool.length && selected.length) pool = bank.filter(function (t) { return bankMatchesGrammar(t, selected); });
    if (!pool.length) pool = bank.slice();

    var wantedQ = selectedList(state.settings.qType, "auto");
    if (wantedQ.length) {
      var defQ = pool.filter(function (t) {
        return wantedQ.every(function (type) {
          return type === "opinion" || (t.questions || []).some(function (q) { return q.type === type; });
        });
      });
      if (defQ.length) pool = defQ;
      if (wantedQ.indexOf("mc") >= 0) {
        var withMc = pool.filter(function (t) { return (t.questions || []).some(function (q) { return q.type === "mc"; }); });
        if (withMc.length) pool = withMc;
      }
    }

    if (pool.length > 1 && (state.settings.difficulty !== "normal" || state.settings.length !== "auto")) {
      var target = resolvedConfig().words;
      pool = pool.slice().sort(function (a, b) {
        if (state.settings.length !== "auto") return Math.abs(countWords(a) - target) - Math.abs(countWords(b) - target);
        return state.settings.difficulty === "easy" ? countWords(a) - countWords(b) : countWords(b) - countWords(a);
      });
      /* Keep some variety when texts are equally close */
      var best = pool[0];
      var close = pool.filter(function (t) { return Math.abs(countWords(t) - countWords(best)) <= 30; });
      pool = close;
    }

    if (pool.length > 1 && state.settings.paragraphs !== "auto") {
      var paraPool = pool.filter(function (t) { return t.paragraphs.length === parseInt(state.settings.paragraphs, 10); });
      if (paraPool.length) pool = paraPool;
    }

    var unseen = pool.filter(function (t) { return state.seenBankIds.indexOf(t.id) < 0; });
    if (!unseen.length) {
      /* Reset seen list for this pool */
      pool.forEach(function (t) {
        var idx = state.seenBankIds.indexOf(t.id);
        if (idx >= 0) state.seenBankIds.splice(idx, 1);
      });
      unseen = pool.filter(function (t) { return !state.current || t.id !== state.current.id; });
      if (!unseen.length) unseen = pool;
    }

    var chosen = unseen[Math.floor(Math.random() * unseen.length)];
    state.seenBankIds.push(chosen.id);
    return bankCopy(chosen);
  }

  function setCurrentText(textObj, infoMsg) {
    stopSpeech();
    closePopup();
    state.current = textObj;
    state.mcChoice = {};
    state.openAns = {};
    state.showAnswers = false;
    state.errorMsg = "";
    state.infoMsg = infoMsg || "";
    state.chipDirty = false;
    render();
  }

  /* ===================== AI GENERATION FLOW ===================== */
  var pendingDone = null;
  function cancelOngoing() {
    if (state.abortCtrl) {
      try { state.abortCtrl.abort(); } catch (e) {}
      state.abortCtrl = null;
    }
    pendingDone = null;
    state.loading = false;
  }

  var loadingFallback = false;
  function bankInfo(t, prefix) {
    var notes = prefix ? [prefix] : [];
    if (!t) return notes.join(" ");
    var gs = selectedList(state.settings.grammar, "mixed");
    if ((t.level !== state.settings.level || !bankMatchesGrammar(t, gs)) && !(state.classSource === "bank" && state.bankChoice && (state.view === "host-setup" || state.view === "host-room"))) {
      notes.push((state.view === "host-setup" && !state.loading && !prefix && !loadingFallback
        ? "אין במאגר טקסט שתואם בדיוק לרמה ולדקדוק שנבחרו. בעת פתיחת החדר ייווצר טקסט חדש ב־AI. בתצוגה המקדימה מוצג טקסט מהמאגר: "
        : "טקסט חלופי מהמאגר, הקרוב ביותר לרמה ולדקדוק שנבחרו: ") +
        ((LEVELS[t.level] && LEVELS[t.level].he) || t.level) + " · " + grammarLabel(t.grammar) + ".");
    }
    return notes.join(" ");
  }

  function requestNewText(customTopic, useBankOnly, done) {
    cancelOngoing();
    stopSpeech();
    closePopup();
    var cfg = resolvedConfig();
    var snapshot = Object.assign({}, state.settings);
    state.textSettings = state.textSettings || null;

    function deliver(txt, info) {
      if (txt && txt.source === "ai") {
        txt.difficulty = snapshot.difficulty;
      }
      if (done) done(txt, info, snapshot);
      else {
        state.textSettings = snapshot;
        setCurrentText(txt, info);
      }
    }
    var inRoom = window.RTRoom && window.RTRoom.state.role === "host" && state.view === "host-room";
    var bankGenerated = false;

    function bank(info) {
      var b = pickFromBank(false, !!done && state.classSource === "bank");
      if (b) {
        if (inRoom && usedInRoom(b, classroomUsedTexts())) {
          b.allowRepeat = true;
          info = (info ? info + " " : "") + "המאגר והיצירה ב־AI לא סיפקו טקסט חדש. הטקסט הזה כבר הופיע בחדר ויוצג שוב.";
        }
        loadingFallback = !useBankOnly || bankGenerated;
        var deliveredInfo;
        try { deliveredInfo = bankInfo(b, info); } finally { loadingFallback = false; }
        deliver(b, deliveredInfo);
      } else {
        state.errorMsg = "לא ניתן לטעון טקסט כרגע. נסו שוב.";
        render();
      }
    }
    if (useBankOnly && !customTopic) {
      if (done && (inRoom || state.view === "host-setup")) {
        var usedBank = inRoom ? classroomUsedTexts() : [];
        var explicitBank = state.bankChoice && (window.RT_BANK || []).filter(function (t) { return t.id === state.bankChoice; })[0];
        var exactAvailable = classroomBankCandidates(snapshot, inRoom).length > 0;
        var explicitFresh = explicitBank && !usedInRoom(explicitBank, usedBank);
        if (!exactAvailable && !explicitFresh) {
          bankGenerated = true;
        } else {
          state.errorMsg = "";
          bank("");
          return;
        }
      } else {
        state.errorMsg = "";
        bank("");
        return;
      }
    }

    if (inRoom || bankGenerated) {
      cfg.styleExample = styleExample(snapshot);
      cfg.avoidTitles = inRoom ? uniqueTitles(classroomUsedTexts()) : [];
    }

    state.loading = true;
    state.errorMsg = "";
    state.infoMsg = (inRoom || bankGenerated) ? "יוצר טקסט חדש..." : customTopic
      ? "יוצר טקסט חדש בנושא שביקשתם..."
      : "יוצר טקסט חדש באנגלית לפי ההגדרות (" + cfg.levelHe + ")...";
    render();

    var ctrl = new AbortController();
    state.abortCtrl = ctrl;
    pendingDone = function () {
      /* Cancelling delivers a bank text immediately. */
      var b = pickFromBank(false, false);
      if (b) {
        var message = "יצירת הטקסט ב־AI הופסקה. נבחר טקסט חלופי מהמאגר" +
          (inRoom ? (usedInRoom(b, classroomUsedTexts()) ? "." : ", שעדיין לא הופיע בחדר.") : ".");
        if (inRoom && usedInRoom(b, classroomUsedTexts())) {
          b.allowRepeat = true;
          message += " לא נמצא טקסט חדש. הטקסט הזה כבר הופיע בחדר ויוצג שוב.";
        }
        loadingFallback = true;
        var info;
        try { info = bankInfo(b, message); } finally { loadingFallback = false; }
        deliver(b, info);
      }
      else render();
    };

    function generateOnStatus(message) {
      if (state.abortCtrl !== ctrl) return;
      state.infoMsg = message;
      var el = document.getElementById("rtLoadingMessage");
      if (el) el.textContent = message;
      if (window.RTTeacher) window.RTTeacher.changed();
    }
    window.RT_AI.generateText(cfg, customTopic, ctrl.signal, generateOnStatus).then(function (txt) {
      if (state.abortCtrl !== ctrl) return txt;
      if (inRoom && !customTopic && usedInRoom(txt, classroomUsedTexts())) {
        state.infoMsg = "יוצר טקסט חדש...";
        generateOnStatus(state.infoMsg);
        var retryCfg = Object.assign({}, cfg, { avoidParagraph: txt.paragraphs && txt.paragraphs[0] ? txt.paragraphs[0].en : "" });
        return window.RT_AI.generateText(retryCfg, customTopic, ctrl.signal, generateOnStatus).then(null, function (err) {
          if (err && err.name === "AbortError") throw err;
          return txt;
        });
      }
      return txt;
    }).then(function (txt) {
      if (state.abortCtrl !== ctrl) return;
      state.loading = false;
      state.abortCtrl = null;
      pendingDone = null;
      if (state.view !== "host-setup" && state.view !== "host-room") state.settingsOpen = false;
      if (customTopic) state.customOpen = false;
      if (inRoom && usedInRoom(txt, classroomUsedTexts())) {
        var other = freshBankText(snapshot, classroomUsedTexts(), "", true);
        if (other) {
          deliver(other, bankInfo(other, "המערכת החזירה טקסט שכבר הופיע בחדר. נבחר טקסט אחר מהמאגר, שעדיין לא הופיע בחדר."));
        } else {
          txt.allowRepeat = true;
          deliver(txt, "המאגר והיצירה ב־AI לא סיפקו טקסט חדש. הטקסט הזה כבר הופיע בחדר ויוצג שוב.");
        }
        return;
      }
      deliver(txt, bankGenerated ? "נוצר טקסט חדש ב־AI לפי ההגדרות שנבחרו." : "");
    }).catch(function (err) {
      if (state.abortCtrl !== ctrl) return;
      state.loading = false;
      state.abortCtrl = null;
      pendingDone = null;
      if (err && err.name === "AbortError") return;

      if (customTopic) {
        state.errorMsg = "לא הצלחנו ליצור כרגע את הטקסט המותאם אישית (השירות עמוס או איטי). אפשר לנסות שוב בעוד רגע.";
        state.infoMsg = "";
        render();
      } else {
        bank(bankGenerated
          ? "יצירת טקסט חדש ב־AI לא הצליחה לאחר כמה ניסיונות. נבחר טקסט חלופי מהמאגר" + (inRoom ? "; ניתנה עדיפות לטקסט שעדיין לא הופיע בחדר." : ".")
          : "נטען טקסט מהמאגר המובנה (היצירה האוטומטית אונליין הייתה איטית או לא זמינה).");
      }
    });
  }

  function enterClassSetup() {
    var inp = document.getElementById("inpCustomTopic");
    if (inp) state.classTopic = inp.value;
    state.view = "host-setup";
    state.settingsOpen = true;
    state.chipOpen = "";
    state.classSource = state.current && state.current.source === "ai" ? "random" : "bank";
    state.classDirty = false;
    state.bankChoice = "";
    state.errorMsg = "";
    render();
  }

  function multiChoices(kind) {
    var isG = kind === "grammar";
    var def = isG ? "mixed" : "auto";
    var obj = isG ? GRAMMARS : QTYPES;
    var selected = selectedList(state.settings[kind], def);
    var options = [[def, isG ? "מעורב (כל הזמנים)" : "אוטומטי לפי הרמה / המודל"]];
    Object.keys(obj).forEach(function (k) {
      if (k === def) return;
      var label = isG ? obj[k].he.replace(" בלבד", "") : ({ mc: "שאלות אמריקאיות", open: "שאלות פתוחות", opinion: "כתיבת דעה" })[k];
      options.push([k, label]);
    });
    return '<fieldset class="rt-choice-group" id="' + (isG ? "selGrammar" : "selQType") + '"' + (state.loading && (state.view === "host-room" || state.view === "host-setup") ? " disabled" : "") + ">" +
      "<legend>" + (isG ? "נושא דקדוקי / קטגוריה" : "סוג השאלות") + ' <small>(אפשר לבחור כמה)</small></legend><div class="rt-choices">' +
      options.map(function (o) {
        var checked = o[0] === def ? !selected.length : selected.indexOf(o[0]) >= 0;
        return '<label class="rt-choice' + (checked ? " is-checked" : "") + '"><input type="checkbox" data-multi="' + kind + '" value="' + o[0] + '"' + (checked ? " checked" : "") + "><span>" + esc(o[1]) + "</span></label>";
      }).join("") + "</div></fieldset>";
  }

  function selectedSettingsChips() {
    var gs = selectedList(state.settings.grammar, "mixed");
    return '<div class="rt-pills rt-settings-summary"><b>הבחירות הנוכחיות:</b>' +
      '<span class="rt-pill rt-pill-level">' + esc((LEVELS[state.settings.level] || LEVELS["mod-c"]).he) + "</span>" +
      '<span class="rt-pill">קושי: ' + esc(DIFFICULTIES[state.settings.difficulty] || DIFFICULTIES.normal) + "</span>" +
      (gs.length ? gs : ["mixed"]).map(function (g) { return '<span class="rt-pill">' + esc(grammarLabel(g)) + "</span>"; }).join("") +
      '<span class="rt-pill">' + esc(qTypeLabel(state.settings.qType)) + "</span>" +
      '<span class="rt-pill">' + (state.settings.qCount && state.settings.qCount !== "auto" ? "כמות שאלות: " + esc(state.settings.qCount) : "כמות שאלות: אוטומטי") + "</span></div>";
  }

  function chipButton(key, label, cls) {
    return '<button type="button" class="rt-pill rt-chip ' + (cls || "") + '" data-chip="' + key + '" aria-expanded="' + (state.chipOpen === key ? "true" : "false") + '" aria-haspopup="true" title="לחיצה לשינוי ההגדרה"><span>' + esc(label) + '</span><svg class="rt-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
  }

  var fieldHtml = {};
  var commonStatusHtml = "";

  function sourceChooserHtml() {
    var inRoom = state.view === "host-room";
    var dis = state.loading ? " disabled" : "";
    var sources = [["bank", "מהמאגר המובנה"], ["random", "טקסט חדש אקראי"], ["custom", "נושא אישי"]];
    var html = '<div class="rt-source-tabs" role="group" aria-label="מקור הטקסט">' +
      sources.map(function (s) {
        return '<button type="button" class="btn ' + (state.classSource === s[0] ? "btn-primary" : "") + '" data-source="' + s[0] + '" aria-pressed="' + (state.classSource === s[0]) + '"' + dis + ">" + s[1] + "</button>";
      }).join("") + "</div>";
    if (state.classSource === "bank") {
      var gs = selectedList(state.settings.grammar, "mixed");
      var bank = window.RT_BANK || [];
      var candidates = bank.filter(function (t) { return t.level === state.settings.level && bankMatchesGrammar(t, gs); });
      html += '<div class="rt-field rt-bank-picker"><label for="selBankText">בחירת טקסט מהמאגר</label><select id="selBankText"' + dis + ">" +
        '<option value="">בחירה אוטומטית לפי ההגדרות</option>' +
        candidates.map(function (t) { return '<option value="' + esc(t.id) + '"' + (state.bankChoice === t.id ? " selected" : "") + ">" + esc(t.title) + " — " + esc(grammarLabel(t.grammar)) + "</option>"; }).join("") +
        "</select></div>";
      if (!candidates.length) html += '<p class="rt-custom-hint">אין במאגר טקסט שתואם בדיוק לרמה ולדקדוק האלה. בעת פתיחת החדר או שליחת הטקסט ייווצר טקסט חדש ב־AI לפי ההגדרות שנבחרו.</p>';
      else if (inRoom && !classroomBankCandidates(state.settings, true).length &&
               (!state.bankChoice || usedInRoom(bank.filter(function (t) { return t.id === state.bankChoice; })[0], classroomUsedTexts()))) {
        html += '<p class="rt-custom-hint">כל הטקסטים המתאימים במאגר כבר הופיעו בחדר. בעת השליחה ייווצר טקסט חדש ב־AI לפי ההגדרות שנבחרו.</p>';
      }
      else if (state.settings.length !== "auto" || state.settings.paragraphs !== "auto" || state.settings.difficulty !== "normal") {
        html += '<p class="rt-custom-hint">מהמאגר נבחר הטקסט הקרוב ביותר להגדרות. ליצירת טקסט באורך ובקושי המדויקים בחרו ״טקסט חדש אקראי״.</p>';
      }
    } else if (state.classSource === "custom") {
      html += '<div class="rt-field rt-bank-picker"><label for="inpCustomTopic">נושא הטקסט</label><input type="text" id="inpCustomTopic" value="' + esc(state.classTopic) + '" maxlength="200" placeholder="כתבו נושא בעברית או באנגלית"' + dis + "></div>";
    }
    return '<div class="rt-source-box">' + html + "</div>";
  }

  function prepareClassroom(onReady) {
    if (state.loading) return;
    var topic = "";
    if (state.classSource === "custom") {
      var inp = document.getElementById("inpCustomTopic");
      if (inp) state.classTopic = inp.value;
      topic = String(state.classTopic || "").trim();
      if (!topic) {
        state.errorMsg = "אנא כתבו נושא קצר ליצירת הטקסט.";
        render();
        var next = document.getElementById("inpCustomTopic");
        if (next) next.focus();
        return;
      }
    }
    requestNewText(topic, state.classSource === "bank", onReady);
  }

  function setupPrepared(txt, info, snapshot) {
    state.classDirty = false;
    state.textSettings = snapshot;
    setCurrentText(txt, info);
  }

  function openClassRoom() {
    if (state.loading) return;
    var start = function () {
      state.chipOpen = "";
      state.chipDirty = false;
      stopSpeech();
      closePopup();
      state.bankChoice = "";
      state.classDirty = false;
      window.RTRoom.startHostRoom(window.RTRoom.state.allowTranslate);
    };
    if (!state.classDirty && state.classSource === "bank" && !state.bankChoice && state.current &&
        (state.current.level !== state.settings.level || !bankMatchesGrammar(state.current, selectedList(state.settings.grammar, "mixed")))) {
      state.classDirty = true;
    }
    if (state.classDirty) {
      prepareClassroom(function (txt, info, snapshot) {
        state.current = txt;
        state.classDirty = false;
        state.textSettings = snapshot;
        state.infoMsg = info || "";
        start();
      });
    } else start();
  }

  function sendClassText() {
    if (!window.RTRoom || window.RTRoom.state.role !== "host" || window.RTRoom.state.ended || state.loading) return;
    var conn = window.RTRoom.state.conn;
    prepareClassroom(function (txt, info, snapshot) {
      if (!window.RTRoom || window.RTRoom.state.conn !== conn || window.RTRoom.state.role !== "host") return;
      if (usedInRoom(txt, classroomUsedTexts()) && !txt.allowRepeat) {
        var replacementText = freshBankText(snapshot, classroomUsedTexts(), "", true);
        if (replacementText) {
          txt = replacementText;
          info = "נבחר טקסט אחר כדי שהכיתה לא תקבל שוב את אותו טקסט.";
        } else {
          info = "לא נמצא טקסט חדש. הטקסט הזה כבר הופיע בחדר ויוצג שוב.";
        }
      }
      var recipients = window.RTRoom.selectedRecipients ? window.RTRoom.selectedRecipients() : null;
      if (state.pendingRecipients) recipients = state.pendingRecipients;
      var moveNow = state.pendingMoveNow != null ? state.pendingMoveNow : !!window.RTRoom.state.moveNowSend;
      state.pendingRecipients = null;
      state.pendingMoveNow = null;
      if (recipients && !recipients.length) {
        state.infoMsg = "לא נבחרו תלמידים.";
        window.RTRoom.state.editSettings = true;
        render();
        return;
      }
      window.RTRoom.pushNewText(txt, snapshot, info, { recipients: recipients, moveNow: moveNow });
    });
  }

  function settingsChanged() {
    state.bankChoice = "";
    savePrefs();
    state.errorMsg = "";
    if (state.view === "host-setup") {
      state.classDirty = true;
      if (state.classSource === "bank") {
        state.current = pickFromBank(false, true);
        state.classDirty = false;
        state.textSettings = Object.assign({}, state.settings);
        state.infoMsg = bankInfo(state.current, "");
        state.mcChoice = {};
        state.openAns = {};
        state.showAnswers = false;
      }
    } else state.chipDirty = true;
    render();
  }

  /* ===================== WORD POPUP ===================== */
  function closePopup() {
    var pop = document.getElementById("rtPop");
    if (pop) pop.hidden = true;
    if (state.activeWordEl) {
      state.activeWordEl.classList.remove("w-active");
      state.activeWordEl = null;
    }
  }

  function positionPopup(pop, anchorEl) {
    if (window.innerWidth <= 680) return; /* CSS bottom sheet on mobile */
    var r = anchorEl.getBoundingClientRect();
    var pw = 300;
    var ph = pop.offsetHeight || 150;
    var left = Math.max(10, Math.min(window.innerWidth - pw - 10, r.left + r.width / 2 - pw / 2));
    var top = r.bottom + 10;
    if (top + ph > window.innerHeight - 10) {
      top = Math.max(10, r.top - ph - 10);
    }
    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
  }


  function positionPopupRect(pop, rect) {
    if (window.innerWidth <= 680) return;
    var pw = 320;
    var ph = pop.offsetHeight || 160;
    var left = Math.max(10, Math.min(window.innerWidth - pw - 10, rect.left + rect.width / 2 - pw / 2));
    var top = rect.bottom + 10;
    if (top + ph > window.innerHeight - 10) top = Math.max(10, rect.top - ph - 10);
    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
  }

  function normPhrase(s) {
    return String(s || "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9\u00c0-\u024f'\s-]/g, " ").replace(/\s+/g, " ").trim();
  }

  function splitSentences(s) {
    return String(s || "").split(/(?<=[.!?])\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function findStoredPhraseTranslation(phrase, cur) {
    if (!cur) return null;
    var target = normPhrase(phrase);
    if (!target) return null;
    function nearMatch(en) {
      var n = normPhrase(en);
      if (!n) return false;
      if (n === target) return true;
      /* Allow near-match if selection covers >=90% of the string (e.g. missing trailing period or first char) */
      if (n.indexOf(target) >= 0 && target.length >= n.length * 0.9) return true;
      if (target.indexOf(n) >= 0 && n.length >= target.length * 0.9) return true;
      return false;
    }
    if (cur.titleHe && nearMatch(cur.title)) return cur.titleHe;
    var paras = cur.paragraphs || [];
    for (var i = 0; i < paras.length; i++) {
      var p = paras[i];
      if (!p || !p.he) continue;
      if (nearMatch(p.en)) return p.he;
      var enS = splitSentences(p.en);
      var heS = splitSentences(p.he);
      if (enS.length > 1 && enS.length === heS.length) {
        for (var j = 0; j < enS.length; j++) {
          if (nearMatch(enS[j])) return heS[j];
        }
      }
    }
    var qs = cur.questions || [];
    for (var k = 0; k < qs.length; k++) {
      if (qs[k] && qs[k].he && nearMatch(qs[k].en)) return qs[k].he;
    }
    return null;
  }

  function studentTranslationAllowed(kind) {
    var room = window.RTRoom && window.RTRoom.state;
    if (!room || room.role !== "student" || state.view !== "student-room") return true;
    return kind === "word" ? room.allowWordTranslate !== false : room.allowPhraseTranslate !== false;
  }

  function openPhrasePopup(phrase, contextSentence, rect) {
    if (!studentTranslationAllowed("phrase")) return;
    var clean = String(phrase || "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    if (state.activeWordEl) {
      state.activeWordEl.classList.remove("w-active");
      state.activeWordEl = null;
    }
    state.lastPhraseAt = Date.now();
    speakText(clean, null, 0.92);

    var pop = document.getElementById("rtPop");
    if (!pop) return;
    var wEl = document.getElementById("rtPopWord");
    var heEl = document.getElementById("rtPopHe");
    var posEl = document.getElementById("rtPopPos");
    var noteEl = document.getElementById("rtPopNote");

    wEl.textContent = clean.length > 90 ? clean.slice(0, 87) + "..." : clean;
    wEl.classList.add("is-phrase");
    pop.setAttribute("data-word", clean);
    pop.setAttribute("data-mode", "phrase");
    posEl.textContent = "ביטוי / משפט · Phrase";

    var stored = findStoredPhraseTranslation(clean, state.current);
    if (stored) {
      heEl.textContent = stored;
      noteEl.textContent = "תרגום הטקסט";
      pop.hidden = false;
      positionPopupRect(pop, rect);
      return;
    }

    heEl.innerHTML = '<span class="rt-spin" style="width:15px;height:15px;vertical-align:middle;margin-left:6px"></span>מתרגם ביטוי...';
    noteEl.textContent = "";
    pop.hidden = false;
    positionPopupRect(pop, rect);

    window.RT_AI.lookupPhraseOnline(clean, contextSentence).then(function (res) {
      if (pop.hidden || pop.getAttribute("data-word") !== clean) return;
      if (res && res.he) {
        heEl.textContent = res.he;
        noteEl.textContent = res.source === "mymemory" ? "תרגום מילוני אוטומטי" : "";
      } else {
        heEl.textContent = "לא נמצא תרגום לביטוי כרגע";
        noteEl.textContent = "בדקו חיבור לאינטרנט ונסו שוב.";
      }
      positionPopupRect(pop, rect);
    });
  }

  function tryShowSelectionPopup() {
    if (!studentTranslationAllowed("phrase")) return false;
    var sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount < 1) return false;
    var text = String(sel.toString() || "").replace(/\s+/g, " ").trim();
    var words = text.match(/[A-Za-z\u00C0-\u024F]+(?:['’-][A-Za-z\u00C0-\u024F]+)*/g) || [];
    if (words.length < 2) return false;

    var range = sel.getRangeAt(0);
    var anc = range.commonAncestorContainer;
    var el = anc && anc.nodeType === 1 ? anc : (anc && anc.parentElement);
    if (!el || !el.closest) return false;
    var zone = el.closest(".rt-en-title, .rt-en-para, .rt-q-prompt, .rt-opt-text");
    if (!zone) return false;

    var rect = range.getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) return false;
    var ctx = zone.textContent || text;
    openPhrasePopup(text, ctx, rect);
    return true;
  }

  function openWordPopup(el) {
    var raw = el.getAttribute("data-word") || el.textContent || "";
    var ctx = el.getAttribute("data-ctx") || "";
    if (!raw.trim()) return;

    if (state.activeWordEl && state.activeWordEl !== el) {
      state.activeWordEl.classList.remove("w-active");
    }
    state.activeWordEl = el;
    el.classList.add("w-active");

    /* Read the tapped word aloud */
    speakText(raw, null, 0.9);

    var pop = document.getElementById("rtPop");
    if (!pop) return;
    var wEl = document.getElementById("rtPopWord");
    var heEl = document.getElementById("rtPopHe");
    var posEl = document.getElementById("rtPopPos");
    var noteEl = document.getElementById("rtPopNote");

    wEl.textContent = raw;
    wEl.classList.remove("is-phrase");
    pop.setAttribute("data-mode", "word");
    pop.setAttribute("data-word", raw);
    pop.setAttribute("data-mode", "word");

    var glossary = state.current && state.current.glossary;
    var tokenIndex = parseInt(el.getAttribute("data-ti") || "-1", 10);
    var occurrence = parseInt(el.getAttribute("data-occ") || "0", 10);
    if (!studentTranslationAllowed("word")) {
      closePopup();
      return;
    }
    var local = window.RT_DICT.lookupBankContext(state.current, raw, ctx, tokenIndex);
    var cur = state.current;

    if (!local && cur && Array.isArray(cur.contexts)) {
      var norm = window.RT_DICT.normalizeWord(raw);
      for (var ci = 0; ci < cur.contexts.length; ci++) {
        var c = cur.contexts[ci];
        if (c.word === norm && c.sentence.replace(/[.!?]+$/, "") === ctx.replace(/[.!?]+$/, "") &&
            (c.occurrence === null || c.occurrence === occurrence)) {
          local = { he: c.entry.he, pos: window.RT_DICT.formatPos(c.entry.pos), base: c.entry.base && c.entry.base !== norm ? c.entry.base : null, contextual: true };
          break;
        }
      }
    }
    if (!local) local = window.RT_DICT.lookupLocal(raw, glossary, ctx);

    function display(res) {
      heEl.textContent = res.he;
      posEl.textContent = res.pos || "—";
      noteEl.textContent = res.source === "mymemory" ? "תרגום מילוני אוטומטי" :
        (res.base && !res.derived ? "צורת יסוד: \u2066" + res.base + "\u2069" : "");
    }

    var onlineAvailable = typeof navigator === "undefined" || navigator.onLine !== false;

    // A generated text has one glossary entry per spelling. If that spelling occurs in
    // several sentences, resolve the tapped occurrence online unless an override exists.
    var ambiguousGenerated = false;
    if (local && !local.contextual && !local.derived && cur && cur.source === "ai") {
      var target = window.RT_DICT.normalizeWord(raw);
      var occurrences = 0;
      var allWords = document.querySelectorAll("#rtMain .w, #rtQuestions .w");
      for (var wi = 0; wi < allWords.length; wi++) {
        if (window.RT_DICT.normalizeWord(allWords[wi].getAttribute("data-word")) === target) occurrences++;
      }
      var functionWord = /^(a|an|the|and|or|but|of|in|on|at|to|for|with|from|by|is|are|was|were|i|you|he|she|it|we|they|my|your|his|her|its|our|their)$/.test(target);
      ambiguousGenerated = occurrences > 1 && !functionWord;
    }

    var needsOnline = !local || local.derived || ambiguousGenerated;
    if (local && (!needsOnline || !onlineAvailable)) {
      display(local);
      pop.hidden = false;
      positionPopup(pop, el);
    } else {
      if (local) {
        display(local);
        noteEl.textContent = (noteEl.textContent ? noteEl.textContent + " · " : "") + "מחפש תרגום לפי המשפט...";
      } else {
        heEl.innerHTML = '<span class="rt-spin" style="width:15px;height:15px;vertical-align:middle;margin-left:6px"></span>מחפש תרגום...';
        posEl.textContent = window.RT_DICT.guessPos(raw, ctx);
        noteEl.textContent = "";
      }
      pop.hidden = false;
      positionPopup(pop, el);

      window.RT_AI.lookupWordOnline(raw, ctx, occurrence).then(function (res) {
        if (pop.hidden || state.activeWordEl !== el || state.current !== cur) return;
        if (res && res.he) {
          if (res.source === "mymemory" && local) display(local);
          else display(res);
        } else if (local) {
          display(local);
        } else {
          heEl.textContent = "לא נמצא תרגום כרגע";
          posEl.textContent = window.RT_DICT.guessPos(raw, ctx);
          noteEl.textContent = "בדקו חיבור לאינטרנט ונסו שוב.";
        }
        positionPopup(pop, el);
      });
    }
  }

  /* ===================== RENDER ===================== */
  function questionLabel(q) {
    var labels = {
      completion: "השלמת משפט",
      truefalse: "נכון / לא נכון עם נימוק",
      vocabulary: "מילה בהקשר",
      inference: "הסקה"
    };
    return labels[q.format] || questionTypeLabel(q.type);
  }
  function questionSection(q, qi) {
    if (!q || qi < 0) return "";
    return "";
  }
  function questionTypeLabel(t) {
    if (t === "mc") return "שאלה אמריקאית · Multiple Choice";
    if (t === "opinion") return "כתיבת דעה · Opinion";
    return "שאלה פתוחה · Open Question";
  }

  function optionLetter(opt, idx) {
    var m = String(opt || "").match(/^([A-D])[.):\s]/i);
    if (m) return m[1].toUpperCase();
    return ["A", "B", "C", "D"][idx] || String(idx + 1);
  }

  function stripOptionPrefix(opt) {
    return String(opt || "").replace(/^[A-D][.):]\s*/i, "");
  }

  function isCorrectOption(opt, answer, idx) {
    var a = String(answer || "").trim().toLowerCase();
    var o = String(opt || "").trim().toLowerCase();
    if (!a) return false;
    if (o === a) return true;
    var letter = optionLetter(opt, idx).toLowerCase();
    if (a === letter || a.indexOf(letter + ".") === 0 || a.indexOf(letter + ")") === 0 || a.indexOf(letter + " ") === 0) return true;
    var cleanO = stripOptionPrefix(opt).trim().toLowerCase();
    var cleanA = stripOptionPrefix(answer).trim().toLowerCase();
    return cleanO && cleanA && (cleanO === cleanA || cleanA.indexOf(cleanO) >= 0 || cleanO.indexOf(cleanA) >= 0);
  }

  var backgroundRendering = false;
  var teacherShadow = false;

  function render() {
    if (window.RTTeacher && window.RTTeacher.isViewer()) return;
    var wasTeacher = teacherShadow;
    renderView();
    if (!wasTeacher && window.RTTeacher) window.RTTeacher.changed();
    if (!wasTeacher && window.RTRoom && window.RTRoom.scheduleCheckerSync) window.RTRoom.scheduleCheckerSync();
  }

  function withTeacherDashboard(fn) {
    if (teacherShadow) throw new Error("Nested teacher dashboard rendering");
    var shadow = document.createElement("div");
    shadow.hidden = true;
    shadow.setAttribute("aria-hidden", "true");
    shadow.style.display = "none";
    shadow.inert = true;
    var names = ["getElementById", "querySelector", "querySelectorAll"];
    var originals = {};
    names.forEach(function (n) {
      originals[n] = { fn: document[n], own: Object.prototype.hasOwnProperty.call(document, n) };
    });
    var oldBackground = backgroundRendering;
    teacherShadow = true;
    backgroundRendering = false;
    try {
      document.body.appendChild(shadow);
      document.getElementById = function (id) {
        if (id === "app") return shadow;
        return shadow.querySelector("#" + CSS.escape(String(id)));
      };
      document.querySelector = function (sel) { return shadow.querySelector(sel); };
      document.querySelectorAll = function (sel) { return shadow.querySelectorAll(sel); };
      renderView();
      return fn(shadow);
    } finally {
      names.forEach(function (n) {
        if (originals[n].own) document[n] = originals[n].fn;
        else delete document[n];
      });
      shadow.remove();
      teacherShadow = false;
      backgroundRendering = oldBackground;
    }
  }

  function renderView() {
    applyScale();
    var app = document.getElementById("app");
    if (!app) return;
    var room = window.RTRoom && window.RTRoom.state;
    var projecting = !teacherShadow && state.view === "host-room" && room && room.role === "host" && room.showText;
    var privateBoard = !teacherShadow && state.view === "host-room" && room && room.role === "host";
    var classroom = state.view === "host-setup" || state.view === "host-room";

    if (backgroundRendering && state.view === "host-room" && room) {
      if (projecting && document.getElementById("hostProjectionBar")) {
        window.RTRoom.updateProjectionBar();
        return;
      }
    }
    var activeEl = document.activeElement;
    var focusId = activeEl && app.contains(activeEl) ? activeEl.id : "";
    var focusMulti = activeEl && app.contains(activeEl) && activeEl.hasAttribute("data-multi") ? [activeEl.getAttribute("data-multi"), activeEl.value] : null;
    var selStart = null, selEnd = null;
    try {
      if (focusId && (activeEl.tagName === "TEXTAREA" || (activeEl.tagName === "INPUT" && activeEl.type === "text"))) {
        selStart = activeEl.selectionStart; selEnd = activeEl.selectionEnd;
      }
    } catch (e) {}
    var preserved = backgroundRendering && room && room.editSettings ? document.getElementById("hostNewTextPanel") : null;

    var cfg = resolvedConfig();
    var cur = state.current;
    if (projecting && window.RTRoom && window.RTRoom.projectedText) {
      var projected = window.RTRoom.projectedText();
      if (projected) cur = projected;
    }
    var curLevel = cur && LEVELS[cur.level] ? LEVELS[cur.level].he : cfg.levelHe;
    var curGrammar = cur && cur.grammar ? grammarLabel(cur.grammar) : cfg.grammarHe;
    var wc = countWords(cur);
    var pc = cur && cur.paragraphs ? cur.paragraphs.length : 0;

    var levelOpts = Object.keys(LEVELS).map(function (k) {
      return '<option value="' + k + '"' + (state.settings.level === k ? " selected" : "") + ">" + esc(LEVELS[k].he) + "</option>";
    }).join("");

    var grammarOpts = Object.keys(GRAMMARS).map(function (k) {
      return '<option value="' + k + '"' + (state.settings.grammar === k ? " selected" : "") + ">" + esc(GRAMMARS[k].he) + "</option>";
    }).join("");

    var lvObj = LEVELS[state.settings.level] || LEVELS["mod-c"];
    var lenOpts = [
      ["auto", "אוטומטי לפי הרמה (כ-" + lvObj.words + " מילים)"],
      ["short", "קצר (כ-110 מילים)"],
      ["medium", "בינוני (כ-220 מילים)"],
      ["long", "ארוך (כ-350 מילים)"],
      ["xl", "ארוך מאוד (כ-480 מילים)"]
    ].map(function (o) {
      return '<option value="' + o[0] + '"' + (state.settings.length === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("");

    var paraOpts = [
      ["auto", "אוטומטי לפי הרמה (" + lvObj.paragraphs + " פסקאות)"],
      ["1", "פסקה אחת (1)"],
      ["2", "2 פסקאות"],
      ["3", "3 פסקאות"],
      ["4", "4 פסקאות"],
      ["5", "5 פסקאות"],
      ["6", "6 פסקאות"]
    ].map(function (o) {
      return '<option value="' + o[0] + '"' + (state.settings.paragraphs === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("");

    var countOpts = '<option value="auto"' + ((!state.settings.qCount || state.settings.qCount === "auto") ? " selected" : "") + ">אוטומטי לפי הרמה / המודל</option>";
    for (var qc = 1; qc <= 15; qc++) {
      countOpts += '<option value="' + qc + '"' + (String(state.settings.qCount) === String(qc) ? " selected" : "") + ">" + qc + (qc === 1 ? " שאלה" : " שאלות") + "</option>";
    }

    var diffOpts = Object.keys(DIFFICULTIES).map(function (k) {
      return '<option value="' + k + '"' + (state.settings.difficulty === k ? " selected" : "") + ">" + esc(DIFFICULTIES[k]) + "</option>";
    }).join("");

    var qOpts = [
      ["auto", "אוטומטי לפי הרמה / המודל"],
      ["mc", "שאלות אמריקאיות בלבד"],
      ["open", "שאלות פתוחות בלבד"],
      ["opinion", "כתיבת דעה בלבד"],
      ["mixed", "מעורב (אמריקאיות + פתוחות + דעה)"]
    ].map(function (o) {
      return '<option value="' + o[0] + '"' + (state.settings.qType === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("");

    var paragraphsHtml = "";
    if (cur && cur.paragraphs) {
      paragraphsHtml = cur.paragraphs.map(function (p, i) {
        var sid = "p-" + i;
        return '<div class="rt-para-block">' +
          '<div class="rt-en-row">' +
            '<span class="rt-para-num" aria-label="פסקה ' + (i + 1) + '">' + (i + 1) + "</span>" +
            '<p class="rt-en-para" lang="en" dir="ltr">' + renderTappable(p.en) + "</p>" +
            '<button type="button" class="rt-speak-btn" data-speak-id="' + sid + '" data-speak-text="' + esc(p.en) + '" title="הקראת הפסקה באנגלית" aria-label="הקראת פסקה ' + (i + 1) + '">' + IC.volOn + "</button>" +
          "</div>" +
          (state.showHebrew && p.he ? '<div class="rt-he-box" lang="he" dir="rtl">' + esc(p.he) + "</div>" : "") +
        "</div>";
      }).join("");
    }

    var questionsHtml = "";
    if (cur && cur.questions && cur.questions.length) {
      questionsHtml = cur.questions.map(function (q, qi) {
        var qSid = "q-" + qi;
        var chosenIdx = projecting ? undefined : state.mcChoice[qi];
        var showThisAns = projecting ? false : (state.showAnswers || !!state.openAns[qi]);

        var body = "";
        if (q.type === "mc" && q.options && q.options.length) {
          body = '<ul class="rt-opts">' + q.options.map(function (opt, oi) {
            var letter = optionLetter(opt, oi);
            var cleanOpt = stripOptionPrefix(opt);
            var correct = isCorrectOption(opt, q.answer, oi);
            var cls = "rt-opt";
            if (chosenIdx === oi) cls += correct ? " is-correct" : " is-wrong";
            else if ((showThisAns || chosenIdx !== undefined) && correct) cls += " is-correct";
            return '<li class="' + cls + '">' +
              (projecting ? '<span class="rt-opt-pick rt-opt-static">' + letter + "</span>" :
              '<button type="button" class="rt-opt-pick" data-q="' + qi + '" data-opt="' + oi + '" aria-label="בחירת תשובה ' + letter + '">' + letter + "</button>") +
              '<div class="rt-opt-text" lang="en" dir="ltr">' + renderTappable(cleanOpt) + "</div>" +
            "</li>";
          }).join("") + "</ul>";
        } else {
          body = projecting ? "" : '<textarea class="rt-open-input" lang="en" dir="ltr" placeholder="Write your answer here (optional classroom notes)..."></textarea>';
        }

        var ansBlock = showThisAns && (q.answer || q.answerHe)
          ? '<div class="rt-ans-box">' +
              (q.answer ? '<div class="rt-ans-en" lang="en" dir="ltr">' + esc(q.answer) + "</div>" : "") +
              (q.answerHe ? '<div class="rt-ans-he" lang="he" dir="rtl">' + esc(q.answerHe) + "</div>" : "") +
            "</div>"
          : "";

        return (q.type === "opinion" && cur && (cur.level === "mod-c" || cur.level === "mod-g") && qi > 0 && cur.questions[qi - 1].type !== "opinion"
          ? '<h3 class="rt-section-title">חלק ב׳ · כתיבת דעה</h3>' : "") +
          '<div class="rt-q-item">' +
          '<div class="rt-q-meta">' +
            '<span class="rt-q-badge">שאלה ' + (qi + 1) + " · " + esc(questionLabel(q)) + "</span>" +
            (projecting ? "" : '<button type="button" class="btn btn-sm" data-toggle-ans="' + qi + '">' + (showThisAns ? "הסתר תשובה" : "הצג תשובה") + "</button>") +
          "</div>" +
          '<div class="rt-en-row">' +
            '<p class="rt-q-prompt" lang="en" dir="ltr">' + renderTappable(q.en) + "</p>" +
            '<button type="button" class="rt-speak-btn" data-speak-id="' + qSid + '" data-speak-text="' + esc(q.en) + '" title="הקראת השאלה" aria-label="הקראת שאלה ' + (qi + 1) + '">' + IC.volOn + "</button>" +
          "</div>" +
          (state.showHebrew && q.he ? '<div class="rt-he-box" lang="he" dir="rtl">' + esc(q.he) + "</div>" : "") +
          body +
          ansBlock +
        "</div>";
      }).join("");
    }

    var statusHtml = "";
    if (state.loading) {
      statusHtml = '<div class="rt-status" id="rtStatus">' +
        '<div class="rt-status-main"><span class="rt-spin"></span><span id="rtLoadingMessage" role="status">' + esc(state.infoMsg || "טוען טקסט...") + "</span></div>" +
        '<div class="rt-bar-btns"><button type="button" class="btn btn-sm" id="btnCancelAi">טען מיד מהמאגר</button>' +
        '<button type="button" class="btn btn-sm" id="btnAbortAi">ביטול</button></div>' +
      "</div>";
    } else if (state.errorMsg) {
      statusHtml = '<div class="rt-status is-error" id="rtStatus"><span>' + esc(state.errorMsg) + "</span></div>";
    } else if (state.infoMsg) {
      statusHtml = '<div class="rt-status" id="rtStatus"><span>' + esc(state.infoMsg) + "</span></div>";
    }

    var prevTopicVal = "";
    var existingTopicInput = document.getElementById("inpCustomTopic");
    if (existingTopicInput) {
      prevTopicVal = existingTopicInput.value;
      state.classTopic = prevTopicVal;
    } else if (state.view === "host-room") {
      prevTopicVal = state.classTopic || "";
    }

    fieldHtml = {
      level: '<div class="rt-field"><label for="selLevel">רמה / מודל בגרות</label><select id="selLevel"' + (classroom && state.loading ? " disabled" : "") + ">" + levelOpts + "</select></div>",
      difficulty: '<div class="rt-field"><label for="selDifficulty">רמת קושי</label><select id="selDifficulty"' + (classroom && state.loading ? " disabled" : "") + ">" + diffOpts + "</select></div>",
      grammar: multiChoices("grammar"),
      length: '<div class="rt-field"><label for="selLength">אורך הטקסט</label><select id="selLength"' + (classroom && state.loading ? " disabled" : "") + ">" + lenOpts + "</select></div>",
      paragraphs: '<div class="rt-field"><label for="selParas">כמות פסקאות</label><select id="selParas"' + (classroom && state.loading ? " disabled" : "") + ">" + paraOpts + "</select></div>",
      qType: multiChoices("qType"),
      qCount: '<div class="rt-field"><label for="selQCount">כמות שאלות</label><select id="selQCount"' + (classroom && state.loading ? " disabled" : "") + ">" + countOpts + "</select></div>"
    };

    var settingsPanelHtml =
      '<section class="rt-panel" id="panelSettings"' + (state.settingsOpen && !state.chipOpen ? "" : " hidden") + ">" +
        '<div class="rt-panel-head"><h2>הגדרות טקסט ורמת קושי</h2>' +
          (classroom ? "" : '<button type="button" class="btn btn-sm btn-icon" id="btnCloseSettings" aria-label="סגירת הגדרות">' + IC.close + "</button>") + "</div>" +
        '<div class="rt-grid">' + fieldHtml.level + fieldHtml.difficulty + fieldHtml.length + fieldHtml.paragraphs + "</div>" +
        fieldHtml.grammar + '<div class="rt-question-count">' + fieldHtml.qCount + '</div>' + fieldHtml.qType +
        '<div class="rt-auto-note">ברירת מחדל אוטומטית עבור <b>' + esc(lvObj.he) + "</b>: כ-" + lvObj.words + " מילים, " + lvObj.paragraphs + " פסקאות, " + esc(lvObj.qAutoHe) + ".</div>" +
        selectedSettingsChips() +
        (classroom ? "" :
        '<div class="rt-panel-foot">' +
          '<button type="button" class="btn" id="btnApplyBank">טקסט מיידי מהמאגר</button>' +
          '<button type="button" class="btn btn-primary" id="btnApplyNew"' + (state.loading ? " disabled" : "") + ">" + IC.refresh + "<span>צור טקסט חדש לפי ההגדרות</span></button>" +
        "</div>") +
      "</section>";

    var customPanelHtml = classroom ? "" :
      '<section class="rt-panel" id="panelCustom"' + (state.customOpen ? "" : " hidden") + ">" +
        '<div class="rt-panel-head"><h2>יצירת טקסט אישי לפי נושא</h2><button type="button" class="btn btn-sm btn-icon" id="btnCloseCustom" aria-label="סגירת יצירת טקסט">' + IC.close + "</button></div>" +
        '<div class="rt-custom-row">' +
          '<input type="text" id="inpCustomTopic" value="' + esc(prevTopicVal) + '" maxlength="200" placeholder="כתבו תיאור של נושא הטקסט בעברית או באנגלית (למשל: נער שממציא אפליקציה לבית הספר)">' +
          '<button type="button" class="btn btn-accent" id="btnGenCustom"' + (state.loading ? " disabled" : "") + ">" + IC.pen + "<span>צור טקסט בנושא הזה</span></button>" +
        "</div>" +
        '<p class="rt-custom-hint">הטקסט ייווצר אוטומטית לפי ההגדרות שנבחרו כרגע (' + esc(cfg.levelHe) + " · " + esc(cfg.grammarHe) + " · כ-" + cfg.words + " מילים · " + cfg.paragraphs + " פסקאות).</p>" +
      "</section>";

    commonStatusHtml = statusHtml;

    var bodyHtml = "";
    if (state.view === "landing") {
      bodyHtml =
        '<section class="rt-hero">' +
          '<h1 class="rt-hero-title">טקסטים לקריאה באנגלית</h1>' +
          '<p class="rt-hero-sub">טקסטים מותאמים לרמות יסודי, חטיבה ומודלים של בגרות A, C, E ו-G — עם הקראה, תרגום וחלק דיבור בלחיצה על כל מילה או סימון משפט.</p>' +
          '<div class="rt-modes">' +
            '<div class="rt-mode-card">' +
              '<div>' +
                '<div class="rt-mode-head"><span class="rt-mode-ic">' + IC.board + '</span><h2>הצגה על הלוח</h2></div>' +
                '<p style="margin-top:10px">הצגת טקסט על הלוח בכיתה או תרגול עצמי: לחיצה על מילים, תרגום מלא לעברית, הגדרות רמה ודקדוק, יצירת טקסט אישי ומפתח תשובות.</p>' +
              '</div>' +
              '<button type="button" class="btn btn-primary btn-xl" id="btnModeBoard">התחל</button>' +
            '</div>' +
            '<div class="rt-mode-card is-class">' +
              '<div>' +
                '<div class="rt-mode-head"><span class="rt-mode-ic">' + IC.phones + '</span><h2>עונים בטלפונים</h2></div>' +
                '<p style="margin-top:10px">המורה בוחר טקסט והגדרות, פותח חדר עם קוד ו-QR, וכל תלמיד עונה עצמאית בטלפון. לוח מורה חי מציג ציונים, טעויות, סימון שאלות פתוחות ואפשרות לתיקון או ניסיון חוזר.</p>' +
              '</div>' +
              '<button type="button" class="btn btn-accent btn-xl" id="btnModeClass">עונים בטלפונים · פתיחת חדר</button>' +
            '</div>' +
          '</div>' +
          '<div class="rt-join-strip">' +
            '<span>תלמידים? יש לכם קוד מהמורה?</span>' +
            '<input type="text" id="inpLandCode" inputmode="numeric" maxlength="6" placeholder="קוד 5 ספרות">' +
            '<button type="button" class="btn btn-soft" id="btnModeJoin">הצטרפות עם קוד</button>' +
          '</div>' +
        '</section>';
    } else if (state.view === "host-setup" && window.RTRoom) {
      bodyHtml = window.RTRoom.renderHostSetup(cfg, cur, settingsPanelHtml, customPanelHtml, statusHtml);
    } else if (state.view === "host-room" && window.RTRoom && !projecting) {
      bodyHtml = privateBoard ? window.RTRoom.renderPublicBoard(cur) : window.RTRoom.renderHostRoom(cur);
    } else if (state.view === "join" && window.RTRoom) {
      bodyHtml = window.RTRoom.renderJoinScreen(state.prefillCode);
    } else if (state.view === "student-room" && window.RTRoom) {
      bodyHtml = window.RTRoom.renderStudentRoom(cur, state.showHebrew);
    } else if (state.view === "checker" && window.RTRoom) {
      bodyHtml = window.RTRoom.renderCheckerRoom();
    } else {
      /* Default: "board" (solo / projector mode) */
      bodyHtml =
        '<div class="rt-toolbar">' +
          '<div class="rt-pills">' +
            (projecting ? '<span class="rt-pill rt-pill-level">' + esc(curLevel) + "</span>" : chipButton("level", curLevel, "rt-pill-level")) +
            (projecting ? '<span class="rt-pill">' + esc(curGrammar) + "</span>" : chipButton("grammar", curGrammar, "")) +
            (projecting ? "" : chipButton("difficulty", "קושי: " + difficultyShort((cur && cur.difficulty) || (state.textSettings && state.textSettings.difficulty) || "normal"), "")) +
            (cur ? (projecting ? '<span class="rt-pill">' + wc + " מילים · " + pc + " פסקאות</span>" : chipButton("details", wc + " מילים · " + pc + " פסקאות · " + (cur.questions || []).length + " שאלות", "")) : "") +
            (cur ? '<span class="rt-pill ' + (cur.source === "ai" ? "rt-pill-ai" : "") + '">' + (cur.source === "ai" ? "נוצר אונליין" : "מהמאגר המובנה") + "</span>" : "") +
          "</div>" +
          '<div class="rt-bar-btns">' +
            (projecting ? "" : '<button type="button" class="btn btn-primary" id="btnNew"' + (state.loading ? " disabled" : "") + ">" + IC.refresh + "<span>טקסט חדש</span></button>") +
            '<button type="button" class="btn ' + (state.showHebrew ? "btn-active" : "") + '" id="btnTranslateAll" aria-pressed="' + (state.showHebrew ? "true" : "false") + '">' + IC.translate + "<span>" + (state.showHebrew ? "הסתר תרגום לעברית" : "תרגם הכל לעברית") + "</span></button>" +
            (projecting ? "" :
            '<button type="button" class="btn ' + (state.settingsOpen ? "btn-active" : "") + '" id="btnSettings">' + IC.sliders + "<span>הגדרות</span></button>" +
            '<button type="button" class="btn ' + (state.customOpen ? "btn-accent" : "") + '" id="btnCustom">' + IC.pen + "<span>יצירת טקסט אישי</span></button>" +
            '<button type="button" class="btn btn-soft" id="btnBoardToClass">' + IC.phones + "<span>עונים בטלפונים</span></button>") +
          "</div>" +
        "</div>" +
        (projecting ? "" : '<div class="rt-chip-slot" data-chip-slot></div>') +
        (projecting ? "" : settingsPanelHtml +
        customPanelHtml +
        statusHtml) +
        (cur ? (
          '<main class="rt-card" id="rtMain">' +
            '<p class="rt-tip-line">' + IC.info + "<span>לחצו על כל מילה באנגלית או סמנו כמה מילים ברצף כדי לשמוע הקראה ולראות תרגום וחלק דיבור.</span></p>" +
            '<div class="rt-title-block">' +
              '<div class="rt-en-row">' +
                '<h1 class="rt-en-title" lang="en" dir="ltr">' + renderTappable(cur.title) + "</h1>" +
                '<button type="button" class="rt-speak-btn" data-speak-id="title" data-speak-text="' + esc(cur.title) + '" title="הקראת הכותרת" aria-label="הקראת הכותרת">' + IC.volOn + "</button>" +
              "</div>" +
              (state.showHebrew && cur.titleHe ? '<div class="rt-he-box is-title" lang="he" dir="rtl">' + esc(cur.titleHe) + "</div>" : "") +
            "</div>" +
            paragraphsHtml +
          "</main>" +
          (questionsHtml ? (
            '<section class="rt-q-card" id="rtQuestions">' +
              '<div class="rt-q-head">' +
                "<h2>שאלות הבנת הנקרא</h2>" +
                (projecting
                  ? (room.hideResults ? "" : '<button type="button" class="btn btn-soft" id="btnRevealAll">' + IC.check + "<span>" + (room.revealAnswers ? "הסתר מפתח תשובות" : "חשוף מפתח תשובות לתלמידים") + "</span></button>")
                  : '<button type="button" class="btn btn-soft" id="btnAnswers">' + IC.check + "<span>" + (state.showAnswers ? "הסתר מפתח תשובות" : "הצג מפתח תשובות") + "</span></button>") +
              "</div>" +
              questionsHtml +
            "</section>"
          ) : "")
        ) : "");
    }

    var showHomeBtn = state.view === "board";

    var headerHtml =
        '<header class="rt-topbar">' +
          '<div class="rt-brand">' +
            '<a class="btn btn-soft" href="../" id="btnBack">' + IC.back + "<span>חזרה לאינגלישיה</span></a>" +
            (showHomeBtn ? '<button type="button" class="btn btn-sm" id="btnGoLanding">דף ראשי</button>' : "") +
            ((state.view === "landing" || state.view === "host-setup") ? '<a class="btn btn-soft" href="reports.html" id="lnkMyReportsHome">הדוחות שלי</a>' : "") +
            '<div class="rt-logo">' + IC.book + "</div>" +
            '<div class="rt-title-wrap"><b>טקסטים לקריאה</b><small lang="en" dir="ltr">Reading Texts · Englishia</small></div>' +
          "</div>" +
          '<div class="rt-top-actions">' +
            '<button type="button" class="btn btn-sm ' + (state.muted ? "btn-muted" : "") + '" id="btnMute" aria-pressed="' + (state.muted ? "true" : "false") + '" title="השתקה או ביטול השתקה של ההקראה">' +
              (state.muted ? IC.volOff : IC.volOn) + "<span>" + (state.muted ? "מושתק" : "הקראה פעילה") + "</span>" +
            "</button>" +
            '<button type="button" class="btn btn-sm btn-icon" id="btnFontDown" title="הקטנת טקסט" aria-label="הקטנת טקסט">A-</button>' +
            '<button type="button" class="btn btn-sm btn-icon" id="btnFontUp" title="הגדלת טקסט להקרנה" aria-label="הגדלת טקסט">A+</button>' +
          "</div>" +
        "</header>";

    if (projecting) headerHtml = window.RTRoom.renderProjectionBar();

    app.innerHTML =
      '<div class="rt-shell' + (projecting ? " rt-projecting" : "") + '">' +
        headerHtml +
        (window.RTTeacher && !teacherShadow ? window.RTTeacher.controlsHtml(!!projecting) : "") +

        bodyHtml +

        '<footer class="rt-foot">' +
          "© 2026 Amir · Englishia · All rights reserved · Reading Texts Demo version " + VERSION + "<br>" +
          "© 2026 אמיר · אינגלישיה · כל הזכויות שמורות · גרסת דמו " + VERSION +
        "</footer>" +
      "</div>" +

      '<div class="rt-pop" id="rtPop" hidden role="dialog" aria-label="תרגום מילה או ביטוי">' +
        '<div class="rt-pop-top">' +
          '<span class="rt-pop-word" id="rtPopWord" lang="en" dir="ltr"></span>' +
          '<div class="rt-pop-btns">' +
            '<button type="button" class="btn btn-sm btn-icon" id="rtPopSpeak" title="הקראה חוזרת" aria-label="הקראה חוזרת">' + IC.volOn + "</button>" +
            '<button type="button" class="btn btn-sm btn-icon" id="rtPopClose" title="סגירה" aria-label="סגירה">' + IC.close + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="rt-pop-he" id="rtPopHe"></div>' +
        '<div class="rt-pop-pos" id="rtPopPos"></div>' +
        '<div class="rt-pop-note" id="rtPopNote"></div>' +
      "</div>";

    if (projecting) {
      document.querySelector(".rt-shell").insertAdjacentHTML("beforeend", window.RTRoom.qrModalHtml());
    }
    if (preserved) {
      var replacement = document.getElementById("hostNewTextPanel");
      if (replacement) replacement.replaceWith(preserved);
    }

    var slot = document.querySelector("[data-chip-slot]");
    if (state.chipOpen && slot) {
      slot.innerHTML = chipPopoverHtml();
    }

    wireEvents();

    try {
      if (teacherShadow) return;
      var restore = focusId ? document.getElementById(focusId) : null;
      if (!restore && focusMulti) {
        document.querySelectorAll("[data-multi]").forEach(function (el) {
          if (el.getAttribute("data-multi") === focusMulti[0] && el.value === focusMulti[1]) restore = el;
        });
      }
      if (restore && !restore.disabled && restore.offsetParent !== null) {
        restore.focus({ preventScroll: true });
        if (selStart !== null && restore.setSelectionRange) restore.setSelectionRange(selStart, selEnd);
      }
    } catch (e) {}
  }

  function difficultyShort(d) {
    return d === "easy" ? "קל" : d === "hard" ? "מאתגר" : "רגיל";
  }

  function chipPopoverHtml() {
    var fields = "";
    if (state.chipOpen === "level") fields = fieldHtml.level;
    else if (state.chipOpen === "difficulty") fields = fieldHtml.difficulty;
    else if (state.chipOpen === "grammar") fields = fieldHtml.grammar;
    else if (state.chipOpen === "details") fields = '<div class="rt-grid">' + fieldHtml.length + fieldHtml.paragraphs + "</div>" + '<div class="rt-question-count">' + fieldHtml.qCount + '</div>' + fieldHtml.qType;
    var action = "";
    if (state.view === "host-room") {
      action = '<button type="button" class="btn btn-accent" id="btnChipApply"' + (state.loading ? " disabled" : "") + ">שלח טקסט חדש לכיתה</button>";
    } else if (state.view === "host-setup") {
      action = '<button type="button" class="btn btn-primary" id="btnChipApply"' + (state.loading ? " disabled" : "") + ">טקסט חדש לפי השינוי</button>";
    } else {
      action = '<button type="button" class="btn btn-primary" id="btnChipApply"' + (state.loading ? " disabled" : "") + ">טקסט חדש לפי השינוי</button>";
    }
    var roomSource = "";
    if (state.view === "host-room" || state.view === "host-setup") {
      roomSource = sourceChooserHtml();
    }
    return '<div class="rt-chip-pop" id="rtChipPop" role="group" aria-label="שינוי הגדרה">' +
      '<div class="rt-panel-head"><b>שינוי הגדרה</b><button type="button" class="btn btn-sm btn-icon" id="btnCloseChip" aria-label="סגירה">' + IC.close + "</button></div>" +
      fields +
      (state.chipDirty && state.view !== "host-setup" ? '<div class="rt-custom-hint">ההגדרות שונו. ' + (state.view === "host-room" ? "הכיתה עדיין מקבלת את הטקסט הנוכחי עד שתשלחו טקסט חדש." : "צרו טקסט חדש כדי להחיל את השינוי.") + "</div>" : "") +
      roomSource + commonStatusHtml +
      '<div class="rt-panel-foot">' + action + "</div></div>";
  }

  function wireEvents() {
    var byId = function (id) { return document.getElementById(id); };

    if (byId("btnModeBoard")) byId("btnModeBoard").onclick = function () {
      state.view = "board";
      render();
    };
    if (byId("btnModeClass")) byId("btnModeClass").onclick = enterClassSetup;
    if (byId("btnBoardToClass")) byId("btnBoardToClass").onclick = enterClassSetup;
    if (byId("btnGoLanding")) byId("btnGoLanding").onclick = function () {
      stopSpeech();
      closePopup();
      state.view = "landing";
      render();
    };
    if (byId("btnModeJoin")) byId("btnModeJoin").onclick = function () {
      var c = (byId("inpLandCode") && byId("inpLandCode").value) || "";
      state.prefillCode = String(c).replace(/\D/g, "").slice(0, 6);
      state.view = "join";
      render();
    };
    if (byId("inpLandCode")) byId("inpLandCode").onkeydown = function (e) {
      if (e.key === "Enter" && byId("btnModeJoin")) byId("btnModeJoin").click();
    };

    if (window.RTRoom) window.RTRoom.wireRoomEvents();
    if (window.RTTeacher) window.RTTeacher.wire();

    if (byId("btnMute")) byId("btnMute").onclick = function () {
      state.muted = !state.muted;
      if (state.muted) stopSpeech();
      savePrefs();
      render();
    };

    if (byId("btnFontUp")) byId("btnFontUp").onclick = function () {
      state.scale = Math.min(1.5, Math.round((state.scale + 0.1) * 10) / 10);
      savePrefs();
      applyScale();
    };

    if (byId("btnFontDown")) byId("btnFontDown").onclick = function () {
      state.scale = Math.max(0.8, Math.round((state.scale - 0.1) * 10) / 10);
      savePrefs();
      applyScale();
    };

    if (byId("btnNew")) byId("btnNew").onclick = function () {
      requestNewText("", false);
    };

    if (byId("btnTranslateAll")) byId("btnTranslateAll").onclick = function () {
      state.showHebrew = !state.showHebrew;
      render();
    };

    if (byId("btnSettings")) byId("btnSettings").onclick = function () {
      if (state.chipOpen) { state.chipOpen = ""; state.settingsOpen = true; render(); return; }
      state.settingsOpen = !state.settingsOpen;
      render();
    };
    if (byId("btnCloseSettings")) byId("btnCloseSettings").onclick = function () {
      state.settingsOpen = false;
      render();
    };

    if (byId("btnCustom")) byId("btnCustom").onclick = function () {
      state.customOpen = !state.customOpen;
      render();
      if (state.customOpen && byId("inpCustomTopic")) byId("inpCustomTopic").focus();
    };
    if (byId("btnCloseCustom")) byId("btnCloseCustom").onclick = function () {
      state.customOpen = false;
      render();
    };

    [["selLevel", "level"], ["selDifficulty", "difficulty"], ["selLength", "length"], ["selParas", "paragraphs"], ["selQCount", "qCount"]].forEach(function (pair) {
      if (byId(pair[0])) byId(pair[0]).onchange = function (e) {
        state.settings[pair[1]] = e.target.value;
        settingsChanged();
      };
    });
    document.querySelectorAll("[data-multi]").forEach(function (cb) {
      cb.onchange = function () {
        var kind = cb.getAttribute("data-multi");
        var def = kind === "grammar" ? "mixed" : "auto";
        var list = selectedList(state.settings[kind], def);
        if (cb.value === def) list = [];
        else if (cb.checked) { if (list.indexOf(cb.value) < 0) list.push(cb.value); }
        else list = list.filter(function (k) { return k !== cb.value; });
        state.settings[kind] = list.length ? list.join(",") : def;
        settingsChanged();
      };
    });

    document.querySelectorAll("[data-chip]").forEach(function (b) {
      b.onclick = function () {
        if (state.loading) return;
        var key = b.getAttribute("data-chip");
        if (window.RTRoom && window.RTRoom.state.role === "host" && window.RTRoom.state.ended) return;
        state.chipOpen = state.chipOpen === key ? "" : key;
        render();
      };
    });
    if (byId("btnCloseChip")) byId("btnCloseChip").onclick = function () { state.chipOpen = ""; render(); };
    if (byId("btnChipApply")) byId("btnChipApply").onclick = function () {
      if (state.view === "host-room") {
        sendClassText();
      } else if (state.view === "host-setup") {
        prepareClassroom(function (txt, info, snapshot) {
          state.chipOpen = "";
          setupPrepared(txt, info, snapshot);
        });
      } else {
        /* Use the current source: bank texts stay immediate; generated texts are regenerated. */
        var useBank = !state.current || state.current.source !== "ai";
        requestNewText("", useBank, function (txt, info, snapshot) {
          state.chipOpen = "";
          state.textSettings = snapshot;
          setCurrentText(txt, info);
        });
      }
    };

    document.querySelectorAll("[data-source]").forEach(function (b) {
      b.onclick = function () {
        if (state.loading) return;
        var source = b.getAttribute("data-source");
        if (state.classSource === source) return;
        state.classSource = source;
        state.bankChoice = "";
        state.errorMsg = "";
        if (state.view === "host-setup") {
          if (source === "bank") {
            setupPrepared(pickFromBank(false, true), "", Object.assign({}, state.settings));
            return;
          }
          state.classDirty = true;
        }
        render();
        if (source === "custom" && byId("inpCustomTopic")) byId("inpCustomTopic").focus();
      };
    });
    if (byId("selBankText")) byId("selBankText").onchange = function (e) {
      state.bankChoice = e.target.value;
      if (state.view === "host-setup" && state.bankChoice) {
        setupPrepared(pickFromBank(false, true), "", Object.assign({}, state.settings));
      } else render();
    };
    if (byId("inpCustomTopic")) byId("inpCustomTopic").oninput = function (e) {
      state.classTopic = e.target.value;
      if (state.view === "host-setup") state.classDirty = true;
    };
    if (byId("btnClassPreview")) byId("btnClassPreview").onclick = function () { prepareClassroom(setupPrepared); };
    if (byId("btnSendClassText")) byId("btnSendClassText").onclick = sendClassText;

    if (byId("btnApplyNew")) byId("btnApplyNew").onclick = function () {
      requestNewText("", false);
    };
    if (byId("btnApplyBank")) byId("btnApplyBank").onclick = function () {
      state.settingsOpen = false;
      requestNewText("", true);
    };

    if (byId("btnCancelAi")) byId("btnCancelAi").onclick = function () {
      var callback = pendingDone;
      cancelOngoing();
      state.loading = false;
      if (callback) callback();
      else render();
    };

    if (byId("btnAbortAi")) byId("btnAbortAi").onclick = function () {
      cancelOngoing();
      state.infoMsg = "";
      state.errorMsg = "";
      render();
    };

    var triggerCustom = function () {
      var inp = byId("inpCustomTopic");
      var topic = inp ? inp.value.trim() : "";
      if (!topic) {
        if (inp) inp.focus();
        state.errorMsg = "אנא כתבו נושא קצר ליצירת הטקסט.";
        render();
        return;
      }
      requestNewText(topic, false);
    };

    if (byId("btnGenCustom")) byId("btnGenCustom").onclick = triggerCustom;
    if (byId("inpCustomTopic")) byId("inpCustomTopic").onkeydown = function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        if (state.view === "host-room") sendClassText();
        else if (state.view === "host-setup") prepareClassroom(setupPrepared);
        else triggerCustom();
      }
    };

    if (byId("btnAnswers")) byId("btnAnswers").onclick = function () {
      state.showAnswers = !state.showAnswers;
      render();
    };

    if (byId("rtPopClose")) byId("rtPopClose").onclick = closePopup;
    if (byId("rtPopSpeak")) byId("rtPopSpeak").onclick = function () {
      var pop = byId("rtPop");
      var w = pop && pop.getAttribute("data-word");
      if (w) speakText(w, null, 0.9);
    };

    /* Delegate word clicks, paragraph speak, MC pick, per-question answer toggle */
    var shellEl = document.querySelector(".rt-shell");
    if (shellEl) {
      shellEl.onclick = function (e) {
        var wordBtn = e.target.closest && e.target.closest(".w");
        if (wordBtn) {
          var selTxt = (window.getSelection && window.getSelection().toString() || "").trim();
          var selWords = selTxt.match(/[A-Za-z\u00C0-\u024F]+(?:['’-][A-Za-z\u00C0-\u024F]+)*/g) || [];
          if (selWords.length >= 2 || Date.now() - state.lastPhraseAt < 350) return;
          e.stopPropagation();
          openWordPopup(wordBtn);
          return;
        }
        var speakBtn = e.target.closest && e.target.closest(".rt-speak-btn");
        if (speakBtn) {
          e.stopPropagation();
          speakText(speakBtn.getAttribute("data-speak-text"), speakBtn.getAttribute("data-speak-id"), 0.92);
          return;
        }
        var pickBtn = e.target.closest && e.target.closest(".rt-opt-pick");
        if (pickBtn) {
          var qi = parseInt(pickBtn.getAttribute("data-q"), 10);
          var oi = parseInt(pickBtn.getAttribute("data-opt"), 10);
          state.mcChoice[qi] = oi;
          render();
          return;
        }
        var ansBtn = e.target.closest && e.target.closest("[data-toggle-ans]");
        if (ansBtn) {
          var qIdx = parseInt(ansBtn.getAttribute("data-toggle-ans"), 10);
          state.openAns[qIdx] = !state.openAns[qIdx];
          render();
          return;
        }
      };
    }
  }

  /* Multi-word drag / long-press selection translation (desktop + mobile) */
  document.addEventListener("mouseup", function () {
    setTimeout(function () { tryShowSelectionPopup(); }, 10);
  });
  var selTimer = null;
  document.addEventListener("selectionchange", function () {
    clearTimeout(selTimer);
    selTimer = setTimeout(function () { tryShowSelectionPopup(); }, 380);
  });

  /* Global outside-click & Escape to close popup */
  document.addEventListener("click", function (e) {
    var pop = document.getElementById("rtPop");
    if (!pop || pop.hidden) return;
    if (pop.contains(e.target)) return;
    if (Date.now() - state.lastPhraseAt < 350) return;
    if (e.target.closest && e.target.closest(".w")) return;
    closePopup();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closePopup();
  });

  /* Expose shared helpers to room.js */
  function normalizeGeneratedQuestions(txt, cfg, targetCount, selectedQ) {
    var qs = txt.questions || [];
    var valid = qs.length === targetCount;
    if (selectedQ.length) {
      valid = valid && qs.every(function (q) { return selectedQ.indexOf(q.type) >= 0; }) &&
        selectedQ.every(function (t) { return qs.some(function (q) { return q.type === t; }); });
    }

    if (!selectedQ.length) {
      var rank = function (q) {
        if (q.type === "opinion") return 5;
        if (q.type === "mc") return 0;
        if (q.format === "completion") return 1;
        if (q.format === "truefalse") return 2;
        if (q.format === "vocabulary") return 3;
        return 4;
      };
      var module = questionStructure(cfg.level);
      if (module) {
        var automatic = !cfg.qCount || cfg.qCount === "auto";
        var specs = {
          "mod-a": [3, 2, 0, 0, 3, 0],
          "mod-c": [3, 2, 0, 0, 3, 1],
          "mod-e": [3, 1, 1, 1, 3, 0],
          "mod-g": [2, 1, 1, 1, 4, 0]
        };
        specs["mod-g"][5] = 1;
        if (automatic) {
          var expected = [];
          specs[cfg.level].forEach(function (n, i) { for (var j = 0; j < n; j++) expected.push(i); });
          qs = qs.slice().sort(function (a, b) { return rank(a) - rank(b); });

          if (qs.length !== expected.length || qs.some(function (q, i) { return rank(q) !== expected[i]; })) {
            var pool = qs.slice(), result = [];
            expected.forEach(function (r, idx) {
              var pi = pool.findIndex(function (q) { return rank(q) === r; });
              if (pi < 0 && r !== 5 && r !== 0) pi = pool.findIndex(function (q) { return q.type === "open"; });
              if (pi < 0 && r !== 5) pi = pool.findIndex(function (q) { return q.type !== "opinion"; });
              if (pi < 0) pi = pool.findIndex(function (q) { return q.type === "opinion"; });
              var q = pi >= 0 ? pool.splice(pi, 1)[0] : null;

              if (r === 5) {
                if (q && q.type === "opinion") result.push(q);
                else {
                  var words = cfg.level === "mod-c" ? "70 - 90" : "120 - 140";
                  result.push({
                    type: "opinion", format: "opinion",
                    en: "What is your opinion about the topic of this text? Give reasons and examples. Write " + words + " words.",
                    he: "מה דעתכם על נושא הטקסט? כתבו נימוקים ודוגמאות. כתבו " + words.replace(" - ", " עד ") + " מילים.",
                    options: [], answer: "Accept a reasoned opinion with relevant examples.", answerHe: "יש לקבל דעה מנומקת עם דוגמאות מתאימות."
                  });
                }
                return;
              }
              if (!q || q.type === "opinion") {
                var paras = txt.paragraphs || [];
                var pi2 = idx % paras.length;
                var p = paras[pi2] || { en: txt.title, he: txt.titleHe || "" };
                q = {
                  type: "open", format: "open",
                  en: "Summarize paragraph " + (pi2 + 1) + " in your own words.",
                  he: "סכמו את פסקה " + (pi2 + 1) + " במילים שלכם.",
                  options: [], answer: firstSentence(p.en),
                  answerHe: firstSentence(p.he || "")
                };
              }

              var converted = adaptQuestions(Object.assign({}, txt, { questions: [q].concat(qs.filter(function (x) { return x !== q; })) }), {
                level: cfg.level, qType: r === 0 ? "mc" : "open", qCount: 1
              })[0];

              /* The adapter prefers existing questions of the requested type.
                 Convert the specific selected item directly below to avoid duplicates. */
              converted = convertOneGenerated(q, r === 0 ? "mc" : "open", qs, idx);
              converted = Object.assign({}, converted);
              if (r === 1) {
                if (converted.format !== "completion") {
                  var match = findCompletion(txt, idx);
                  if (match) converted = match;
                }
              } else if (r === 2 && converted.format !== "truefalse") {
                var tfPara = txt.paragraphs[idx % txt.paragraphs.length];
                var sentence = firstSentence(tfPara.en);
                converted = {
                  type: "open", format: "truefalse",
                  en: "True or false? " + sentence + " Justify your answer using the text.",
                  he: "נכון או לא נכון? " + (firstSentence(tfPara.he || "") || "") + " נמקו לפי הטקסט.",
                  options: [], answer: "True. " + sentence, answerHe: "נכון. " + (firstSentence(tfPara.he || "") || "")
                };
              } else if (r === 3 && converted.format !== "vocabulary") {
                converted = {
                  type: "open", format: "vocabulary",
                  en: "What does the title of this text mean? Explain using information from the text.",
                  he: "מה פירוש כותרת הטקסט? הסבירו בעזרת מידע מהטקסט.",
                  options: [], answer: txt.titleHe ? "Accept an explanation matching: " + txt.title : txt.title,
                  answerHe: txt.titleHe || txt.title
                };
              } else if (r === 4 && converted.format !== "inference") {
                converted.format = "open";
              }
              result.push(converted);
            });
            qs = result;
          }
        } else if (!valid || qs.some(function (q, i) { return q.type === "opinion" && i !== qs.length - 1; })) {
          qs = adaptQuestions(Object.assign({}, txt, { questions: qs }), cfg);
        }
      } else if (!valid) {
        qs = adaptQuestions(txt, {
          level: cfg.level, qType: "auto", qCount: targetCount
        });
      }
    } else if (!valid) {
      qs = adaptQuestions(txt, cfg);
    }
    txt.questions = qs;
  }

  function findCompletion(txt, idx) {
    var paras = txt.paragraphs || [];
    for (var n = 0; n < paras.length; n++) {
      var p = paras[(idx + n) % paras.length];
      var sentence = firstSentence(p.en || "");
      var words = sentence.match(/\b[A-Za-z]{5,}\b/g) || [];
      if (words.length) {
        var word = words[Math.floor(words.length / 2)];
        return {
          type: "open", format: "completion",
          en: "Complete with a word from the text: " + sentence.replace(word, "________"),
          he: "השלימו במילה מהטקסט: " + sentence.replace(word, "________"),
          options: [], answer: word, answerHe: word
        };
      }
    }
    return null;
  }

  function convertOneGenerated(q, type, all, idx) {
    if (q.type === type) return Object.assign({}, q);
    var correct = stripOptionPrefix(q.answer || "");
    if (type === "open") return Object.assign({}, q, {
      type: "open", format: "open", options: [], answer: correct,
      answerHe: stripOptionPrefix(q.answerHe || "")
    });
    var opts = [];
    all.forEach(function (other) {
      var a = stripOptionPrefix(other.answer || "");
      if (other !== q && other.type !== "opinion" && a && opts.indexOf(a) < 0 && opts.length < 3 && a !== correct) opts.push(a);
    });
    ["The text does not say.", "Nothing happened.", "Nobody was involved."].forEach(function (a) {
      if (opts.length < 3) opts.push(a);
    });
    var at = idx % 4;
    opts.splice(at, 0, correct);
    opts = opts.map(function (o, i) { return "ABCD".charAt(i) + ". " + o; });
    return Object.assign({}, q, {
      type: "mc", format: "mc", options: opts, answer: opts[at],
      answerHe: "ABCD".charAt(at) + ". " + stripOptionPrefix(q.answerHe || "")
    });
  }

  window.RT_HELPERS = {
    closeRestrictedPopup: function () {
      var pop = document.getElementById("rtPop");
      if (!pop || pop.hidden) return;
      var isPhrase = pop.getAttribute("data-mode") === "phrase";
      if (!studentTranslationAllowed(isPhrase ? "phrase" : "word")) closePopup();
    },
    esc: esc,
    IC: IC,
    render: render,
    openClassRoom: openClassRoom,
    normalizeGeneratedQuestions: normalizeGeneratedQuestions,
    isMuted: function () { return state.muted; },
    setInfo: function (info) { state.infoMsg = info || ""; state.errorMsg = ""; },
    renderTappable: renderTappable,
    countWords: countWords,
    questionTypeLabel: questionTypeLabel,
    questionLabel: questionLabel,
    optionLetter: optionLetter,
    stripOptionPrefix: stripOptionPrefix,
    isCorrectOption: isCorrectOption,
    stripOptionPrefix: stripOptionPrefix,
    optionLetter: optionLetter,
    extraBankText: function (settings, used, explicitId, widen) {
      return freshBankText(settings, used, explicitId, widen);
    },
    extraConfig: function (settings) {
      var saved = state.settings;
      try {
        state.settings = Object.assign({}, saved, settings);
        var cfg = resolvedConfig();
        cfg.styleExample = styleExample(settings);
        cfg.avoidTitles = uniqueTitles(classroomUsedTexts());
        return cfg;
      } finally { state.settings = saved; }
    },
    levelLabel: function (k) { return (LEVELS[k] && LEVELS[k].he) || k; },
    grammarLabel: grammarLabel,
    chipButton: chipButton,
    difficultyShort: difficultyShort,
    qTypeLabel: qTypeLabel,
    selectedList: selectedList,
    getSettings: function () { return Object.assign({}, state.settings); },
    getTextSettings: function () { return Object.assign({}, state.textSettings || state.settings); },
    isLoading: function () { return state.loading; },
    cancelLoading: function () { cancelOngoing(); state.infoMsg = ""; },
    sourceHtml: function () {
      return state.chipOpen ? "" : sourceChooserHtml() +
        (state.view === "host-setup" && state.classSource !== "bank"
          ? '<div class="rt-panel-foot"><button type="button" class="btn" id="btnClassPreview"' + (state.loading ? " disabled" : "") + ">" + IC.refresh + "<span>הכן טקסט לתצוגה מקדימה</span></button></div>"
          : "");
    },
    roomSettingsHtml: function () {
      if (state.chipOpen) return '<section class="rt-panel" id="hostNewTextPanel"><div class="rt-panel-head"><h2>הגדרות וטקסט חדש</h2><button type="button" class="btn btn-sm" id="btnCloseRoomSettings">סגירה</button></div>' + fieldHtml.level + fieldHtml.difficulty + '<div class="rt-grid" style="margin-top:12px">' + fieldHtml.length + fieldHtml.paragraphs + "</div>" + fieldHtml.grammar + '<div class="rt-question-count">' + fieldHtml.qCount + '</div>' + fieldHtml.qType + selectedSettingsChips() + sourceChooserHtml() + commonStatusHtml + '<div class="rt-panel-foot">' + (window.RTRoom.recipientsHtml ? window.RTRoom.recipientsHtml() : '') + '<button type="button" class="btn btn-accent btn-xl" id="btnSendClassText">שלח טקסט חדש לכיתה</button></div></section>';
      return '<section class="rt-panel rt-room-settings" id="hostNewTextPanel">' +
        '<div class="rt-panel-head"><h2>הגדרות וטקסט חדש</h2><button type="button" class="btn btn-sm btn-icon" id="btnCloseRoomSettings" aria-label="סגירת הגדרות">' + IC.close + "</button></div>" +
        '<p class="rt-custom-hint">בחרו הגדרות ושלחו טקסט חדש. התלמידים יישארו באותו חדר, והתשובות יאופסו לסבב חדש.</p>' +
        fieldPanelWithoutClose() +
        window.RTRoom.aiGradingHtml("settings") +
        window.RTRoom.extrasHtml("settings") +
        (window.RTRoom.classWritingHelpHtml ? window.RTRoom.classWritingHelpHtml("Send") : "") +
        sourceChooserHtml() + commonStatusHtml +
        '<div class="rt-panel-foot">' +
          (window.RTRoom.recipientsHtml ? window.RTRoom.recipientsHtml() : "") +
          '<button type="button" class="btn btn-accent btn-xl" id="btnSendClassText"' + (state.loading ? " disabled" : "") + ">שלח טקסט חדש לכיתה</button>" +
        "</div></section>";
      function fieldPanelWithoutClose() {
        return '<div class="rt-grid">' + fieldHtml.level + fieldHtml.difficulty + fieldHtml.length + fieldHtml.paragraphs + "</div>" +
          fieldHtml.grammar + '<div class="rt-question-count">' + fieldHtml.qCount + '</div>' + fieldHtml.qType +
          '<div class="rt-auto-note">ברירת מחדל אוטומטית עבור <b>' + esc((LEVELS[state.settings.level] || LEVELS["mod-c"]).he) + "</b>: כ-" +
          (LEVELS[state.settings.level] || LEVELS["mod-c"]).words + " מילים, " +
          (LEVELS[state.settings.level] || LEVELS["mod-c"]).paragraphs + " פסקאות, " +
          esc((LEVELS[state.settings.level] || LEVELS["mod-c"]).qAutoHe) + ".</div>" + selectedSettingsChips();
      }
    },
    clearInteraction: function (resetTranslation) {
      stopSpeech(); closePopup();
      try { window.getSelection().removeAllRanges(); } catch (e) {}
      if (resetTranslation) state.showHebrew = false;
      state.mcChoice = {}; state.openAns = {}; state.showAnswers = false;
    },
    closeChip: function () { state.chipOpen = ""; },
    isTeacherShadow: function () { return teacherShadow; },
    sendTextToStudents: function (cids, moveNow) {
      state.pendingRecipients = cids;
      state.pendingMoveNow = !!moveNow;
      sendClassText();
    },
    closeSettings: function () { state.settingsOpen = false; state.customOpen = false; },
    openChipName: function () { return state.chipOpen; },
    getSharedStatus: function () { return commonStatusHtml; },
    backgroundRender: function () {
      backgroundRendering = true;
      try { render(); } finally { backgroundRendering = false; }
    },
    syncClassSettings: function (snapshot) {
      if (snapshot) state.settings = Object.assign({}, state.settings, snapshot);
      savePrefs();
      state.bankChoice = "";
      state.chipDirty = false;
      state.chipOpen = "";
      state.textSettings = Object.assign({}, state.settings);
      if (state.current && state.current.source === "ai" && state.classSource === "bank") state.classSource = "random";
    },
    getCurrent: function () { return state.current; },
    setCurrentSilent: function (t) { state.current = t; },
    setShowHebrew: function (v) { state.showHebrew = !!v; },
    setView: function (v) { stopSpeech(); closePopup(); state.view = v; render(); }
  };

  if (window.RTTeacher) window.RTTeacher.init({
    withDashboard: withTeacherDashboard,
    isShadow: function () { return teacherShadow; },
    isHost: function () { return state.view === "host-room"; },
    render: function () { render(); },
    scale: function () { return state.scale; },
    current: function () { return state.current; },
    muted: function () { return state.muted; },
    clear: function () { closePopup(); }
  });

  /* Boot: load a random bank text; if ?code= is in URL, go straight to student join screen */
  var first = pickFromBank();
  state.current = first;
  try {
    var urlCode = String(new URLSearchParams(location.search).get("code") || "").replace(/\D/g, "").slice(0, 6);
    if (urlCode.length >= 4) {
      state.prefillCode = urlCode;
      state.view = "join";
      var checkerPin = String(new URLSearchParams(location.search).get("checker") || "").replace(/\D/g, "").slice(0, 8);
      if (checkerPin && window.RTRoom) {
        window.RTRoom.state.joinAsChecker = true;
        window.RTRoom.state.checkerPinInput = checkerPin;
      }
    }
  } catch (e) {}
  var teacherParams = new URLSearchParams(location.search);
  if (teacherParams.has("teacherView") && window.RTTeacher) {
    state.view = "teacher";
    window.RTTeacher.startViewer(teacherParams.get("teacherView"), teacherParams.get("host"));
  } else render();
})();
