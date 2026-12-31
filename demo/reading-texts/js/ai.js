/* Reading Texts · Live AI Generator & Word Lookup (Pollinations + MyMemory fallback) · v1.1.0 */
(function (global) {
  "use strict";

  var POLLINATIONS_URL = "https://text.pollinations.ai/openai";
  var MYMEMORY_URL = "https://api.mymemory.translated.net/get";
  var CACHE_KEY = "englishia_rt_word_cache_v2_context";
  try { localStorage.removeItem("englishia_rt_word_cache_v1"); } catch (e) {}
  var wordCache = {};

  try {
    var saved = localStorage.getItem(CACHE_KEY);
    if (saved) wordCache = JSON.parse(saved) || {};
  } catch (e) { wordCache = {}; }

  function saveCache() {
    try {
      var keys = Object.keys(wordCache);
      if (keys.length > 400) {
        for (var i = 0; i < 100; i++) delete wordCache[keys[i]];
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(wordCache));
    } catch (e) {}
  }

  function extractJson(text) {
    if (!text) return null;
    var s = String(text).trim();
    s = s.replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/i, "").trim();
    var start = s.indexOf("{");
    var end = s.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    s = s.slice(start, end + 1);
    try { return JSON.parse(s); } catch (e) {}
    /* Repair trailing commas */
    try {
      var cleaned = s.replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(cleaned);
    } catch (e2) {
      return null;
    }
  }

  function validateTextObj(obj) {
    if (!obj || typeof obj !== "object") return null;
    if (typeof obj.title !== "string" || !obj.title.trim()) return null;
    if (!Array.isArray(obj.paragraphs) || obj.paragraphs.length < 1) return null;
    var paras = [];
    for (var i = 0; i < obj.paragraphs.length; i++) {
      var p = obj.paragraphs[i];
      if (typeof p === "string" && p.trim()) {
        paras.push({ en: p.trim(), he: "" });
      } else if (p && typeof p.en === "string" && p.en.trim()) {
        paras.push({ en: p.en.trim(), he: String(p.he || "").trim() });
      }
    }
    if (!paras.length) return null;

    var qs = [];
    if (Array.isArray(obj.questions)) {
      for (var j = 0; j < obj.questions.length; j++) {
        var q = obj.questions[j];
        if (!q || typeof q.en !== "string" || !q.en.trim()) continue;
        var qtype = String(q.type || "open").toLowerCase();
        if (qtype !== "mc" && qtype !== "open" && qtype !== "opinion") qtype = "open";
        var opts = Array.isArray(q.options) ? q.options.filter(function (x) { return typeof x === "string" && x.trim(); }) : [];
        if (qtype === "mc" && opts.length < 2) qtype = "open";
        qs.push({
          type: qtype,
          en: q.en.trim(),
          he: String(q.he || "").trim(),
          options: opts,
          answer: String(q.answer || "").trim(),
          answerHe: String(q.answerHe || "").trim()
        });
      }
    }

    function entry(v) {
      if (Array.isArray(v)) v = { he: v[0], pos: v[1], base: v[2] };
      if (!v || typeof v.he !== "string" || !v.he.trim() || !/[\u0590-\u05ff]/.test(v.he)) return null;
      return { he: v.he.trim(), pos: String(v.pos || "").trim(), base: String(v.base || "").trim().toLowerCase() };
    }

    var glossary = {};
    if (obj.glossary && typeof obj.glossary === "object") {
      Object.keys(obj.glossary).forEach(function (k) {
        var ck = global.RT_DICT.normalizeWord(k).replace(/^[^a-z\u00c0-\u024f']+|[^a-z\u00c0-\u024f']+$/g, "");
        var e = entry(obj.glossary[k]);
        if (ck && e && ck !== "__proto__") glossary[ck] = e;
      });
    }

    var contexts = [];
    if (Array.isArray(obj.contexts)) {
      obj.contexts.forEach(function (c) {
        if (!c || typeof c.sentence !== "string" || typeof c.word !== "string") return;
        var e = entry(c);
        if (e) contexts.push({
          sentence: c.sentence.trim(),
          word: global.RT_DICT.normalizeWord(c.word),
          occurrence: typeof c.occurrence === "number" ? c.occurrence : null,
          entry: e
        });
      });
    }

    return {
      id: "ai-" + Date.now().toString(36),
      source: "ai",
      title: obj.title.trim(),
      titleHe: String(obj.titleHe || "").trim(),
      paragraphs: paras,
      questions: qs,
      glossary: glossary,
      contexts: contexts
    };
  }

  function fetchWithTimeout(url, opts, timeoutMs, externalSignal) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs);
    if (externalSignal) {
      if (externalSignal.aborted) { clearTimeout(timer); ctrl.abort(); }
      else externalSignal.addEventListener("abort", function () { ctrl.abort(); }, { once: true });
    }
    opts = Object.assign({}, opts, { signal: ctrl.signal });
    return fetch(url, opts).finally(function () { clearTimeout(timer); });
  }

  var RANDOM_THEMES = [
    "an unusual school club or student invention",
    "a teenager volunteering with animals or in nature",
    "how music or sports helps students focus",
    "an interesting job or young entrepreneur",
    "a surprising tradition from another country",
    "smart technology in everyday life",
    "a community garden or green city project",
    "a memorable trip or outdoor adventure",
    "healthy sleep and screen habits for teens",
    "robots helping people at home or in hospitals",
    "a local library or book-sharing project",
    "how weather affects daily life around the world"
  ];

  function generateText(cfg, customTopic, signal) {
    var topicText = (customTopic || "").trim();
    var theme = topicText || RANDOM_THEMES[Math.floor(Math.random() * RANDOM_THEMES.length)];

    var grammarInstruction = cfg.grammar === "mixed"
      ? "Use natural level-appropriate grammar."
      : "IMPORTANT GRAMMAR FOCUS: Write the text so that almost every sentence uses " + cfg.grammarEn + " (" + cfg.grammarDesc + "). Keep other tenses minimal.";

    var qInstruction = "";
    if (cfg.qType === "mc") qInstruction = "Include 4 multiple-choice questions (type: 'mc', 4 options each labeled A/B/C/D).";
    else if (cfg.qType === "open") qInstruction = "Include 4 open-ended comprehension questions (type: 'open', options: []).";
    else if (cfg.qType === "opinion") qInstruction = "Include 3 opinion / personal-response writing questions (type: 'opinion', options: [], answer: a clear short model answer or writing guide).";
    else qInstruction = cfg.qAutoPrompt || "Include 2 multiple-choice questions (type: 'mc'), 2 open questions (type: 'open'), and 1 opinion question (type: 'opinion').";

    var systemPrompt = "You are an experienced Israeli English teacher writing classroom reading-comprehension passages. Return ONLY valid JSON matching the exact schema, with no markdown code fences and no extra commentary. All Hebrew translations must be natural, accurate, clean Hebrew (never mix English letters into Hebrew words).";

    var userPrompt = [
      "Create an original English reading text for Israeli students.",
      "Level: " + cfg.levelEn + " (" + cfg.levelDesc + ").",
      "Topic: " + theme + (topicText ? " (if the topic is written in Hebrew, write the reading text in English about that exact topic)." : "."),
      "Length: about " + cfg.words + " English words total, divided into EXACTLY " + cfg.paragraphs + " paragraphs.",
      grammarInstruction,
      qInstruction,
      "Also include a 'glossary' object covering EVERY distinct English word appearing in the title, paragraphs, questions and answer options (including function words). Use the exact lowercase word as written as the key. Each value must be [Hebrew translation, POS, English base form].",
      "IMPORTANT: Translate the EXACT form as used in its sentence into Hebrew in the matching form (tense, voice, number). Passive verbs must be passive in Hebrew; past verbs must be past in Hebrew; plural nouns must be plural. Example: in 'The bottles are sorted and washed', washed = [\"נשטפים / נשטפו\", \"verb (past participle, passive)\", \"wash\"]. In 'He washed the car', washed = [\"שטף\", \"verb (past)\", \"wash\"]. Do not label passive or past verbs as adjectives unless they truly describe a noun.",
      "Allowed POS values: noun, noun (plural), proper noun, verb, verb (present), verb (past), verb (past participle), verb (past participle, passive), verb (present participle), noun (gerund), adjective, adjective (comparative), adverb, pronoun, preposition, conjunction, determiner, number, modal, auxiliary.",
      "Add 'contexts' for every word that has different meanings or grammatical forms in different sentences: [{\"sentence\":\"the full sentence\",\"word\":\"exact word\",\"occurrence\":0,\"he\":\"Hebrew in that sentence\",\"pos\":\"POS\",\"base\":\"base form\"}]. occurrence is 0 for the first appearance of that word in the sentence.",
      "Return ONLY JSON with this exact schema:",
      "{\"title\":\"...\",\"titleHe\":\"...\",\"paragraphs\":[{\"en\":\"...\",\"he\":\"...\"}],\"questions\":[{\"type\":\"mc\",\"en\":\"...\",\"he\":\"...\",\"options\":[\"...\"],\"answer\":\"...\",\"answerHe\":\"...\"}],\"glossary\":{\"word\":[\"...\",\"...\",\"...\"]},\"contexts\":[]}"
    ].join("\n");

    var payload = JSON.stringify({
      model: "openai-fast",
      seed: Math.floor(Math.random() * 1000000),
      jsonMode: true,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    });

    function attempt(tryNum) {
      return fetchWithTimeout(POLLINATIONS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      }, 28000, signal).then(function (r) {
        if ((r.status === 402 || r.status === 429 || r.status === 502 || r.status === 503 || r.status === 504) && tryNum < 2) {
          return new Promise(function (resolve, reject) {
            var t = setTimeout(function () { attempt(tryNum + 1).then(resolve, reject); }, 2500);
            if (signal) signal.addEventListener("abort", function () { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
          });
        }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });
    }

    return attempt(0).then(function (data) {
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      var parsed = extractJson(content);
      var valid = validateTextObj(parsed);
      if (!valid) throw new Error("Invalid JSON structure from AI");
      valid.level = cfg.level;
      valid.grammar = cfg.grammar;
      return valid;
    });
  }

  var pending = {};

  function lookupWordOnline(word, contextSentence, occurrence) {
    var clean = global.RT_DICT.normalizeWord(word);
    if (!clean) return Promise.resolve(null);
    var sentence = String(contextSentence || "");
    var occ = Number(occurrence || 0);
    var key = clean + "\n" + sentence + "\n" + occ;
    if (wordCache[key]) return Promise.resolve(wordCache[key]);
    if (pending[key]) return pending[key];

    var prompt = "Exact English token: " + JSON.stringify(word) + "\n" +
      "Full sentence: " + JSON.stringify(sentence) + "\n" +
      "Occurrence of this token in the sentence (0 = first): " + occ + "\n" +
      "Translate THIS form as used in THIS sentence into Hebrew in the matching form (tense/voice/number). " +
      "Give its part of speech in context and its English dictionary base form. " +
      "If the verb is passive, use a passive Hebrew translation. If it is past tense, use Hebrew past tense. If it is plural, use Hebrew plural. " +
      "Example: 'What is done to the plastic bottles right after they are sorted and washed?' -> washed = {\"he\":\"נשטפים / נשטפו\",\"pos\":\"verb (past participle, passive)\",\"base\":\"wash\"}. " +
      "Use only natural Hebrew for he. Allowed pos: noun, noun (plural), proper noun, verb, verb (present), verb (past), verb (past participle), verb (past participle, passive), verb (present participle), noun (gerund), adjective, adjective (comparative), adverb, pronoun, preposition, conjunction, determiner, number, modal, auxiliary. " +
      "Return ONLY JSON: {\"he\":\"...\",\"pos\":\"...\",\"base\":\"...\"}.";

    function fallbackMyMemory() {
      var lemma = global.RT_DICT.cleanWord(word);
      return fetchWithTimeout(
        MYMEMORY_URL + "?q=" + encodeURIComponent(lemma) + "&langpair=en|he",
        { method: "GET" },
        7000
      ).then(function (r) {
        if (!r.ok) throw new Error("MyMemory HTTP " + r.status);
        return r.json();
      }).then(function (j) {
        var tr = j && j.responseData && j.responseData.translatedText;
        if (tr && !/MYMEMORY WARNING/i.test(tr) && /[\u0590-\u05ff]/.test(tr)) {
          // Do not cache a non-contextual machine translation.
          var guessed = global.RT_DICT.guessPos(word, sentence);
          if (/(ed|ing)$/.test(clean) || global.RT_DICT.isInflected(clean)) {
            return { he: "תרגום כללי (לא לפי ההקשר): " + tr.trim(), pos: guessed, source: "mymemory" };
          }
          return { he: tr.trim(), pos: guessed, source: "mymemory" };
        }
        return null;
      }).catch(function () { return null; });
    }

    pending[key] = fetchWithTimeout(POLLINATIONS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        // Only one anonymous model is currently offered; openai is an alias of openai-fast.
        model: "openai-fast",
        jsonMode: true,
        messages: [
          { role: "system", content: "You are an expert English-Hebrew teacher. Return ONLY valid JSON with keys he, pos and base." },
          { role: "user", content: prompt }
        ]
      })
    }, 9000).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      var parsed = extractJson(content);
      if (parsed && typeof parsed.he === "string" && parsed.he.trim() && /[\u0590-\u05ff]/.test(parsed.he)) {
        var pos = String(parsed.pos || "").trim();
        var translated = parsed.he.trim();
        var known = global.RT_DICT.lookupLocal(word, null, sentence);
        // Correct an obviously wrong adjective label for a passive verb (e.g. "are sorted and washed").
        var passiveKnown = global.RT_DICT.isPassiveContext(clean, sentence) && known && /Verb/.test(known.pos) &&
          (/(ed)$/.test(clean) || global.RT_DICT.isInflected(clean));
        if (passiveKnown && /adj|^$/.test(pos.toLowerCase()) && !/^(tired|excited|bored|interested|surprised|worried|scared)$/.test(clean)) {
          pos = "verb (past participle, passive)";
          if (known.derived) {
            // The model returned a suspicious grammatical analysis; prefer the clearly marked base-form fallback.
            return { he: known.he, pos: global.RT_DICT.formatPos(pos), base: known.base, derived: true, source: "local" };
          }
          translated = known.he;
          return { he: translated, pos: global.RT_DICT.formatPos(pos), base: known.base || null, source: "local" };
        }
        var base = typeof parsed.base === "string" ? parsed.base.trim().toLowerCase() : "";
        var res = {
          he: translated,
          pos: pos ? global.RT_DICT.formatPos(pos) : global.RT_DICT.guessPos(word, sentence),
          base: base && base !== clean && /^[a-z\u00c0-\u024f' -]+$/.test(base) ? base : null,
          source: "ai"
        };
        wordCache[key] = res;
        saveCache();
        return res;
      }
      throw new Error("Bad word JSON");
    }).catch(fallbackMyMemory).then(function (res) {
      delete pending[key];
      return res;
    }, function () {
      delete pending[key];
      return null;
    });
    return pending[key];
  }


  function lookupPhraseOnline(phrase, contextSentence) {
    var clean = String(phrase || "").replace(/\s+/g, " ").trim();
    if (!clean) return Promise.resolve(null);
    var sentence = String(contextSentence || "").replace(/\s+/g, " ").trim();
    var key = "PHRASE\n" + clean.toLowerCase() + "\n" + sentence.slice(0, 180).toLowerCase();
    if (wordCache[key]) return Promise.resolve(wordCache[key]);
    if (pending[key]) return pending[key];

    var prompt = "Translate this English phrase or sentence into natural, accurate Hebrew: " + JSON.stringify(clean) +
      (sentence && sentence.toLowerCase() !== clean.toLowerCase() ? "\nFull sentence context: " + JSON.stringify(sentence) : "") +
      "\nReturn ONLY valid JSON: {\"he\":\"...\"}. Use only natural Hebrew.";

    function fallbackMyMemory() {
      return fetchWithTimeout(
        MYMEMORY_URL + "?q=" + encodeURIComponent(clean.slice(0, 400)) + "&langpair=en|he",
        { method: "GET" },
        7000
      ).then(function (r) {
        if (!r.ok) throw new Error("MyMemory HTTP " + r.status);
        return r.json();
      }).then(function (j) {
        var tr = j && j.responseData && j.responseData.translatedText;
        if (tr && !/MYMEMORY WARNING/i.test(tr) && /[\u0590-\u05ff]/.test(tr)) {
          var res = { he: tr.trim(), pos: "ביטוי / משפט · Phrase", source: "mymemory" };
          wordCache[key] = res;
          saveCache();
          return res;
        }
        return null;
      }).catch(function () { return null; });
    }

    pending[key] = fetchWithTimeout(POLLINATIONS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai-fast",
        jsonMode: true,
        messages: [
          { role: "system", content: "You are an expert English-Hebrew teacher. Return ONLY valid JSON: {\"he\":\"...\"}." },
          { role: "user", content: prompt }
        ]
      })
    }, 10000).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      var parsed = extractJson(content);
      if (parsed && typeof parsed.he === "string" && parsed.he.trim() && /[\u0590-\u05ff]/.test(parsed.he)) {
        var res = { he: parsed.he.trim(), pos: "ביטוי / משפט · Phrase", source: "ai" };
        wordCache[key] = res;
        saveCache();
        return res;
      }
      throw new Error("Bad phrase JSON");
    }).catch(fallbackMyMemory).then(function (res) {
      delete pending[key];
      return res;
    }, function () {
      delete pending[key];
      return null;
    });
    return pending[key];
  }

  global.RT_AI = {
    POLLINATIONS_URL: POLLINATIONS_URL,
    generateText: generateText,
    lookupWordOnline: lookupWordOnline,
    lookupPhraseOnline: lookupPhraseOnline
  };
})(window);
