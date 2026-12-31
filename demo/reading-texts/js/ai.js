/* Reading Texts · Live AI Generator & Word Lookup (Pollinations + MyMemory fallback) · v1.0.0 */
(function (global) {
  "use strict";

  var POLLINATIONS_URL = "https://text.pollinations.ai/openai";
  var MYMEMORY_URL = "https://api.mymemory.translated.net/get";
  var CACHE_KEY = "englishia_rt_word_cache_v1";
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

    var glossary = {};
    if (obj.glossary && typeof obj.glossary === "object") {
      Object.keys(obj.glossary).forEach(function (k) {
        var v = obj.glossary[k];
        var ck = global.RT_DICT.cleanWord(k);
        if (ck && v && typeof v.he === "string" && v.he.trim()) {
          glossary[ck] = { he: v.he.trim(), pos: String(v.pos || "").trim() };
        }
      });
    }

    return {
      id: "ai-" + Date.now().toString(36),
      source: "ai",
      title: obj.title.trim(),
      titleHe: String(obj.titleHe || "").trim(),
      paragraphs: paras,
      questions: qs,
      glossary: glossary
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
      "Also include a 'glossary' object mapping the 30 to 45 most important / less-common lowercase English words appearing in the title, paragraphs, and questions to {'he': 'accurate Hebrew translation in context', 'pos': 'noun|verb|adjective|adverb|preposition|pronoun|conjunction|determiner|number'}.",
      "Return ONLY JSON with this exact schema:",
      "{\"title\":string,\"titleHe\":string,\"paragraphs\":[{\"en\":string,\"he\":string}],\"questions\":[{\"type\":\"mc\"|\"open\"|\"opinion\",\"en\":string,\"he\":string,\"options\":[string],\"answer\":string,\"answerHe\":string}],\"glossary\":{\"word\":{\"he\":string,\"pos\":string}}}"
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

  function lookupWordOnline(word, contextSentence) {
    var clean = global.RT_DICT.cleanWord(word);
    if (!clean) return Promise.resolve(null);
    if (wordCache[clean]) return Promise.resolve(wordCache[clean]);

    var prompt = "Translate the English word \"" + clean + "\" to concise natural Hebrew" +
      (contextSentence ? " in the context of: \"" + String(contextSentence).slice(0, 160) + "\"" : "") +
      ". Also give its part of speech (one of: noun, verb, adjective, adverb, pronoun, preposition, conjunction, determiner, number, proper noun). Return ONLY JSON: {\"he\":\"...\",\"pos\":\"...\"}.";

    return fetchWithTimeout(POLLINATIONS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai-fast",
        jsonMode: true,
        messages: [
          { role: "system", content: "Return ONLY valid JSON with keys he (clean Hebrew only) and pos (English part of speech)." },
          { role: "user", content: prompt }
        ]
      })
    }, 9000).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      var parsed = extractJson(content);
      if (parsed && typeof parsed.he === "string" && parsed.he.trim()) {
        var res = { he: parsed.he.trim(), pos: global.RT_DICT.formatPos(parsed.pos), source: "ai" };
        wordCache[clean] = res;
        saveCache();
        return res;
      }
      throw new Error("Bad word JSON");
    }).catch(function () {
      /* Fallback: MyMemory free translation API */
      return fetchWithTimeout(
        MYMEMORY_URL + "?q=" + encodeURIComponent(clean) + "&langpair=en|he",
        { method: "GET" },
        7000
      ).then(function (r) {
        if (!r.ok) throw new Error("MyMemory HTTP " + r.status);
        return r.json();
      }).then(function (j) {
        var tr = j && j.responseData && j.responseData.translatedText;
        if (tr && !/MYMEMORY WARNING/i.test(tr)) {
          var res = { he: tr.trim(), pos: global.RT_DICT.guessPos(clean), source: "mymemory" };
          wordCache[clean] = res;
          saveCache();
          return res;
        }
        return null;
      }).catch(function () { return null; });
    });
  }

  global.RT_AI = {
    POLLINATIONS_URL: POLLINATIONS_URL,
    generateText: generateText,
    lookupWordOnline: lookupWordOnline
  };
})(window);
