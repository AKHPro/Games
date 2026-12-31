/* Reading Texts · טקסטים לקריאה · Main App · Demo v1.1.0 */
(function () {
  "use strict";

  var VERSION = "1.1.0";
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
      words: 185, paragraphs: 3,
      qAutoHe: "בעיקר שאלות אמריקאיות + שאלה פתוחה קצרה (ברירת מחדל של מודל A)",
      qAutoPrompt: "Follow Israeli Bagrut Module A style: include 3 multiple-choice questions (type: 'mc', 4 options A-D) and 1 short direct open question (type: 'open')."
    },
    "mod-c": {
      he: "בגרות · מודל C",
      en: "Israeli Bagrut Module C (3-4 points, B1)",
      desc: "intermediate Bagrut reading comprehension with clear paragraph topics",
      words: 300, paragraphs: 4,
      qAutoHe: "שילוב שאלות אמריקאיות ופתוחות (ברירת מחדל של מודל C)",
      qAutoPrompt: "Follow Israeli Bagrut Module C style: include 2 multiple-choice questions (type: 'mc', 4 options A-D) and 2 open comprehension questions (type: 'open')."
    },
    "mod-e": {
      he: "בגרות · מודל E",
      en: "Israeli Bagrut Module E (4-5 points, B2)",
      desc: "upper-intermediate Bagrut reading comprehension with richer vocabulary and inference",
      words: 430, paragraphs: 5,
      qAutoHe: "בעיקר שאלות פתוחות + אמריקאית אחת + שאלת דעה/הסקה (ברירת מחדל של מודל E)",
      qAutoPrompt: "Follow Israeli Bagrut Module E style: include 1 multiple-choice question (type: 'mc', 4 options A-D), 2 open comprehension/inference questions (type: 'open'), and 1 opinion writing question (type: 'opinion')."
    },
    "mod-g": {
      he: "בגרות · מודל G",
      en: "Israeli Bagrut Module G (5 points, B2+/C1)",
      desc: "advanced high-school reading passage with nuanced arguments",
      words: 520, paragraphs: 5,
      qAutoHe: "שאלות פתוחות, הסקה וכתיבת דעה (ברירת מחדל של מודל G)",
      qAutoPrompt: "Follow Israeli Bagrut Module G style: include 3 open analytical/inference questions (type: 'open') and 1 opinion writing question (type: 'opinion')."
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
      qType: "auto"
    }
  };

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
        if (GRAMMARS[parsed.grammar]) state.settings.grammar = parsed.grammar;
        if (parsed.length) state.settings.length = parsed.length;
        if (parsed.paragraphs) state.settings.paragraphs = parsed.paragraphs;
        if (parsed.qType) state.settings.qType = parsed.qType;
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
    var gr = GRAMMARS[state.settings.grammar] || GRAMMARS["mixed"];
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
      qAutoHe: lv.qAutoHe,
      qAutoPrompt: lv.qAutoPrompt
    };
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
  function pickFromBank(preferExact) {
    var bank = window.RT_BANK || [];
    if (!bank.length) return null;
    var lv = state.settings.level;
    var gr = state.settings.grammar;

    /* Map elem-4/5/6 and mod-g gracefully to closest bank levels if exact absent */
    function levelGroup(l) {
      if (l.indexOf("elem-") === 0) return "elem";
      if (l === "mod-g") return "mod-e";
      return l;
    }

    var pool = bank.filter(function (t) { return t.level === lv && (gr === "mixed" || t.grammar === gr); });
    if (!pool.length) pool = bank.filter(function (t) { return t.level === lv; });
    if (!pool.length) pool = bank.filter(function (t) { return levelGroup(t.level) === levelGroup(lv) && (gr === "mixed" || t.grammar === gr); });
    if (!pool.length) pool = bank.filter(function (t) { return levelGroup(t.level) === levelGroup(lv); });
    if (!pool.length && gr !== "mixed") pool = bank.filter(function (t) { return t.grammar === gr; });
    if (!pool.length) pool = bank.slice();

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
    return Object.assign({}, chosen, { source: "bank" });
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
    render();
  }

  /* ===================== AI GENERATION FLOW ===================== */
  function cancelOngoing() {
    if (state.abortCtrl) {
      try { state.abortCtrl.abort(); } catch (e) {}
      state.abortCtrl = null;
    }
  }

  function requestNewText(customTopic, useBankOnly) {
    cancelOngoing();
    stopSpeech();
    closePopup();

    if (useBankOnly && !customTopic) {
      var b = pickFromBank();
      if (b) setCurrentText(b, "");
      return;
    }

    var cfg = resolvedConfig();
    state.loading = true;
    state.errorMsg = "";
    state.infoMsg = customTopic
      ? "יוצר טקסט חדש בנושא שביקשתם..."
      : "יוצר טקסט חדש באנגלית לפי ההגדרות (" + cfg.levelHe + ")...";
    render();

    var ctrl = new AbortController();
    state.abortCtrl = ctrl;

    window.RT_AI.generateText(cfg, customTopic, ctrl.signal).then(function (txt) {
      if (state.abortCtrl !== ctrl) return;
      state.loading = false;
      state.abortCtrl = null;
      state.settingsOpen = false;
      if (customTopic) state.customOpen = false;
      setCurrentText(txt, "");
    }).catch(function (err) {
      if (state.abortCtrl !== ctrl) return;
      state.loading = false;
      state.abortCtrl = null;
      if (err && err.name === "AbortError") return;

      if (customTopic) {
        state.errorMsg = "לא הצלחנו ליצור כרגע את הטקסט המותאם אישית (השירות עמוס או איטי). אפשר לנסות שוב בעוד רגע.";
        state.infoMsg = "";
        render();
      } else {
        var fallback = pickFromBank();
        if (fallback) {
          setCurrentText(fallback, "נטען טקסט מהמאגר המובנה (היצירה האוטומטית אונליין הייתה איטית או לא זמינה).");
        } else {
          state.errorMsg = "לא ניתן לטעון טקסט כרגע. נסו שוב.";
          render();
        }
      }
    });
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

  function openPhrasePopup(phrase, contextSentence, rect) {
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
    pop.setAttribute("data-word", raw);
    pop.setAttribute("data-mode", "word");

    var glossary = state.current && state.current.glossary;
    var tokenIndex = parseInt(el.getAttribute("data-ti") || "-1", 10);
    var occurrence = parseInt(el.getAttribute("data-occ") || "0", 10);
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

  function render() {
    applyScale();
    var app = document.getElementById("app");
    if (!app) return;

    var cfg = resolvedConfig();
    var cur = state.current;
    var curLevel = cur && LEVELS[cur.level] ? LEVELS[cur.level].he : cfg.levelHe;
    var curGrammar = cur && GRAMMARS[cur.grammar] ? GRAMMARS[cur.grammar].he : cfg.grammarHe;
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
        var chosenIdx = state.mcChoice[qi];
        var showThisAns = state.showAnswers || !!state.openAns[qi];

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
              '<button type="button" class="rt-opt-pick" data-q="' + qi + '" data-opt="' + oi + '" aria-label="בחירת תשובה ' + letter + '">' + letter + "</button>" +
              '<div class="rt-opt-text" lang="en" dir="ltr">' + renderTappable(cleanOpt) + "</div>" +
            "</li>";
          }).join("") + "</ul>";
        } else {
          body = '<textarea class="rt-open-input" lang="en" dir="ltr" placeholder="Write your answer here (optional classroom notes)..."></textarea>';
        }

        var ansBlock = showThisAns && (q.answer || q.answerHe)
          ? '<div class="rt-ans-box">' +
              (q.answer ? '<div class="rt-ans-en" lang="en" dir="ltr">' + esc(q.answer) + "</div>" : "") +
              (q.answerHe ? '<div class="rt-ans-he" lang="he" dir="rtl">' + esc(q.answerHe) + "</div>" : "") +
            "</div>"
          : "";

        return '<div class="rt-q-item">' +
          '<div class="rt-q-meta">' +
            '<span class="rt-q-badge">שאלה ' + (qi + 1) + " · " + esc(questionTypeLabel(q.type)) + "</span>" +
            '<button type="button" class="btn btn-sm" data-toggle-ans="' + qi + '">' + (showThisAns ? "הסתר תשובה" : "הצג תשובה") + "</button>" +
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
        '<div class="rt-status-main"><span class="rt-spin"></span><span>' + esc(state.infoMsg || "טוען טקסט...") + "</span></div>" +
        '<button type="button" class="btn btn-sm" id="btnCancelAi">טען מיד מהמאגר</button>' +
      "</div>";
    } else if (state.errorMsg) {
      statusHtml = '<div class="rt-status is-error" id="rtStatus"><span>' + esc(state.errorMsg) + "</span></div>";
    } else if (state.infoMsg) {
      statusHtml = '<div class="rt-status" id="rtStatus"><span>' + esc(state.infoMsg) + "</span></div>";
    }

    var prevTopicVal = "";
    var existingTopicInput = document.getElementById("inpCustomTopic");
    if (existingTopicInput) prevTopicVal = existingTopicInput.value;

    var settingsPanelHtml =
      '<section class="rt-panel" id="panelSettings"' + (state.settingsOpen ? "" : " hidden") + ">" +
        '<div class="rt-panel-head"><h2>הגדרות טקסט ורמת קושי</h2><button type="button" class="btn btn-sm btn-icon" id="btnCloseSettings" aria-label="סגירת הגדרות">' + IC.close + "</button></div>" +
        '<div class="rt-grid">' +
          '<div class="rt-field"><label for="selLevel">רמת קושי / מודל בגרות</label><select id="selLevel">' + levelOpts + "</select></div>" +
          '<div class="rt-field"><label for="selGrammar">נושא דקדוקי / קטגוריה</label><select id="selGrammar">' + grammarOpts + "</select></div>" +
          '<div class="rt-field"><label for="selLength">אורך הטקסט</label><select id="selLength">' + lenOpts + "</select></div>" +
          '<div class="rt-field"><label for="selParas">כמות פסקאות</label><select id="selParas">' + paraOpts + "</select></div>" +
          '<div class="rt-field"><label for="selQType">סוג השאלות</label><select id="selQType">' + qOpts + "</select></div>" +
        "</div>" +
        '<div class="rt-auto-note">ברירת מחדל אוטומטית עבור <b>' + esc(lvObj.he) + "</b>: כ-" + lvObj.words + " מילים, " + lvObj.paragraphs + " פסקאות, " + esc(lvObj.qAutoHe) + ".</div>" +
        '<div class="rt-panel-foot">' +
          '<button type="button" class="btn" id="btnApplyBank">טקסט מיידי מהמאגר</button>' +
          '<button type="button" class="btn btn-primary" id="btnApplyNew"' + (state.loading ? " disabled" : "") + ">" + IC.refresh + "<span>צור טקסט חדש לפי ההגדרות</span></button>" +
        "</div>" +
      "</section>";

    var customPanelHtml =
      '<section class="rt-panel" id="panelCustom"' + (state.customOpen ? "" : " hidden") + ">" +
        '<div class="rt-panel-head"><h2>יצירת טקסט אישי לפי נושא</h2><button type="button" class="btn btn-sm btn-icon" id="btnCloseCustom" aria-label="סגירת יצירת טקסט">' + IC.close + "</button></div>" +
        '<div class="rt-custom-row">' +
          '<input type="text" id="inpCustomTopic" value="' + esc(prevTopicVal) + '" maxlength="200" placeholder="כתבו תיאור של נושא הטקסט בעברית או באנגלית (למשל: נער שממציא אפליקציה לבית הספר)">' +
          '<button type="button" class="btn btn-accent" id="btnGenCustom"' + (state.loading ? " disabled" : "") + ">" + IC.pen + "<span>צור טקסט בנושא הזה</span></button>" +
        "</div>" +
        '<p class="rt-custom-hint">הטקסט ייווצר אוטומטית לפי ההגדרות שנבחרו כרגע (' + esc(cfg.levelHe) + " · " + esc(cfg.grammarHe) + " · כ-" + cfg.words + " מילים · " + cfg.paragraphs + " פסקאות).</p>" +
      "</section>";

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
    } else if (state.view === "host-room" && window.RTRoom) {
      bodyHtml = window.RTRoom.renderHostRoom(cur);
    } else if (state.view === "join" && window.RTRoom) {
      bodyHtml = window.RTRoom.renderJoinScreen(state.prefillCode);
    } else if (state.view === "student-room" && window.RTRoom) {
      bodyHtml = window.RTRoom.renderStudentRoom(cur, state.showHebrew);
    } else {
      /* Default: "board" (solo / projector mode) */
      bodyHtml =
        '<div class="rt-toolbar">' +
          '<div class="rt-pills">' +
            '<span class="rt-pill rt-pill-level">' + esc(curLevel) + "</span>" +
            '<span class="rt-pill">' + esc(curGrammar) + "</span>" +
            (cur ? '<span class="rt-pill">' + wc + " מילים · " + pc + " פסקאות</span>" : "") +
            (cur ? '<span class="rt-pill ' + (cur.source === "ai" ? "rt-pill-ai" : "") + '">' + (cur.source === "ai" ? "נוצר אונליין" : "מהמאגר המובנה") + "</span>" : "") +
          "</div>" +
          '<div class="rt-bar-btns">' +
            '<button type="button" class="btn btn-primary" id="btnNew"' + (state.loading ? " disabled" : "") + ">" + IC.refresh + "<span>טקסט חדש</span></button>" +
            '<button type="button" class="btn ' + (state.showHebrew ? "btn-active" : "") + '" id="btnTranslateAll" aria-pressed="' + (state.showHebrew ? "true" : "false") + '">' + IC.translate + "<span>" + (state.showHebrew ? "הסתר תרגום לעברית" : "תרגם הכל לעברית") + "</span></button>" +
            '<button type="button" class="btn ' + (state.settingsOpen ? "btn-active" : "") + '" id="btnSettings">' + IC.sliders + "<span>הגדרות</span></button>" +
            '<button type="button" class="btn ' + (state.customOpen ? "btn-accent" : "") + '" id="btnCustom">' + IC.pen + "<span>יצירת טקסט אישי</span></button>" +
            '<button type="button" class="btn btn-soft" id="btnBoardToClass">' + IC.phones + "<span>עונים בטלפונים</span></button>" +
          "</div>" +
        "</div>" +
        settingsPanelHtml +
        customPanelHtml +
        statusHtml +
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
                '<button type="button" class="btn btn-soft" id="btnAnswers">' + IC.check + "<span>" + (state.showAnswers ? "הסתר מפתח תשובות" : "הצג מפתח תשובות") + "</span></button>" +
              "</div>" +
              questionsHtml +
            "</section>"
          ) : "")
        ) : "");
    }

    var showHomeBtn = state.view === "board";

    app.innerHTML =
      '<div class="rt-shell">' +
        '<header class="rt-topbar">' +
          '<div class="rt-brand">' +
            '<a class="btn btn-soft" href="../" id="btnBack">' + IC.back + "<span>חזרה לאינגלישיה</span></a>" +
            (showHomeBtn ? '<button type="button" class="btn btn-sm" id="btnGoLanding">דף ראשי</button>' : "") +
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
        "</header>" +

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

    wireEvents();
  }

  function wireEvents() {
    var byId = function (id) { return document.getElementById(id); };

    if (byId("btnModeBoard")) byId("btnModeBoard").onclick = function () {
      state.view = "board";
      render();
    };
    if (byId("btnModeClass")) byId("btnModeClass").onclick = function () {
      state.view = "host-setup";
      render();
    };
    if (byId("btnBoardToClass")) byId("btnBoardToClass").onclick = function () {
      state.view = "host-setup";
      render();
    };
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

    if (byId("selLevel")) byId("selLevel").onchange = function (e) {
      state.settings.level = e.target.value;
      savePrefs();
      render();
    };
    if (byId("selGrammar")) byId("selGrammar").onchange = function (e) {
      state.settings.grammar = e.target.value;
      savePrefs();
      render();
    };
    if (byId("selLength")) byId("selLength").onchange = function (e) {
      state.settings.length = e.target.value;
      savePrefs();
      render();
    };
    if (byId("selParas")) byId("selParas").onchange = function (e) {
      state.settings.paragraphs = e.target.value;
      savePrefs();
      render();
    };
    if (byId("selQType")) byId("selQType").onchange = function (e) {
      state.settings.qType = e.target.value;
      savePrefs();
      render();
    };

    if (byId("btnApplyNew")) byId("btnApplyNew").onclick = function () {
      requestNewText("", false);
    };
    if (byId("btnApplyBank")) byId("btnApplyBank").onclick = function () {
      state.settingsOpen = false;
      requestNewText("", true);
    };

    if (byId("btnCancelAi")) byId("btnCancelAi").onclick = function () {
      cancelOngoing();
      state.loading = false;
      var b = pickFromBank();
      if (b) setCurrentText(b, "");
      else render();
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
      if (e.key === "Enter") { e.preventDefault(); triggerCustom(); }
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
  window.RT_HELPERS = {
    esc: esc,
    IC: IC,
    render: render,
    renderTappable: renderTappable,
    countWords: countWords,
    questionTypeLabel: questionTypeLabel,
    optionLetter: optionLetter,
    stripOptionPrefix: stripOptionPrefix,
    isCorrectOption: isCorrectOption,
    levelLabel: function (k) { return (LEVELS[k] && LEVELS[k].he) || k; },
    grammarLabel: function (k) { return (GRAMMARS[k] && GRAMMARS[k].he) || k; },
    getCurrent: function () { return state.current; },
    setCurrentSilent: function (t) { state.current = t; },
    setShowHebrew: function (v) { state.showHebrew = !!v; },
    setView: function (v) { stopSpeech(); closePopup(); state.view = v; render(); }
  };

  /* Boot: load a random bank text; if ?code= is in URL, go straight to student join screen */
  var first = pickFromBank();
  state.current = first;
  try {
    var urlCode = String(new URLSearchParams(location.search).get("code") || "").replace(/\D/g, "").slice(0, 6);
    if (urlCode.length >= 4) {
      state.prefillCode = urlCode;
      state.view = "join";
    }
  } catch (e) {}
  render();
})();
