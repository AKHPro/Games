/* Reading Texts · Live AI Generator & Word Lookup (Pollinations + MyMemory fallback) · v1.1.4 */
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
          format: qtype === "open" && ["completion", "truefalse", "vocabulary", "inference"].indexOf(q.format) >= 0 ? q.format : qtype,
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

  function generateText(cfg, customTopic, signal, onStatus) {
    var topicText = (customTopic || "").trim();
    var theme = topicText || RANDOM_THEMES[Math.floor(Math.random() * RANDOM_THEMES.length)];

    var selectedGrammar = cfg.grammar && cfg.grammar !== "mixed" ? String(cfg.grammar).split(",") : [];
    var grammarInstruction = !selectedGrammar.length
      ? "Use natural level-appropriate grammar."
      : selectedGrammar.length === 1
        ? "IMPORTANT GRAMMAR FOCUS: Write the text so that almost every sentence uses " + cfg.grammarEn + " (" + cfg.grammarDesc + "). Keep other tenses minimal."
        : "IMPORTANT GRAMMAR FOCUS: Use only or primarily these grammatical structures: " + cfg.grammarDesc + ". Include EACH selected structure several times. Avoid other tenses as much as possible.";

    var difficultyInstruction = cfg.difficulty === "easy"
      ? "Use easier vocabulary, shorter sentences and simpler questions than usual for this level."
      : cfg.difficulty === "hard"
        ? "Use richer vocabulary, more complex sentences and more challenging questions than usual for this level."
        : "Use the normal difficulty for this level.";

    var selectedQ = cfg.qType && cfg.qType !== "auto"
      ? (cfg.qType === "mixed" ? ["mc", "open", "opinion"] : String(cfg.qType).split(","))
      : [];
    var manualCount = parseInt(cfg.qCount, 10) || 0;
    var defaults = (global.RT_MODULE_STRUCTURE || {})[cfg.level];
    var defaultCounts = { "elem-4": 3, "elem-5": 3, "elem-6": 3, "middle": 4 };
    var targetCount = manualCount || (defaults ? defaults.count : (defaultCounts[cfg.level] || 4));
    var qInstruction = cfg.qAutoPrompt || "Include 2 multiple-choice questions (type: 'mc'), 2 open questions (type: 'open'), and 1 opinion question (type: 'opinion').";

    if (selectedQ.length) {
      var plan = [];
      selectedQ.forEach(function (type, i) {
        var n = Math.floor(targetCount / selectedQ.length) + (i < targetCount % selectedQ.length ? 1 : 0);
        for (var j = 0; j < n; j++) plan.push(type);
      });
      qInstruction = "Include EXACTLY " + targetCount + " questions, ONLY of the requested types, in this exact order: " + plan.join(", ") + ".";
    } else if (manualCount) {
      var hasOpinion = cfg.level === "mod-c" || cfg.level === "mod-g" || cfg.level === "middle";
      if (manualCount !== (defaults && defaults.count)) {
        var sequence = [];
        var comprehensionCount = manualCount - (hasOpinion && manualCount > 1 ? 1 : 0);
        for (var k = 0; k < comprehensionCount; k++) sequence.push(k % 2 === 0 ? "mc" : "open");
        sequence.sort(function (a, b) { return a === b ? 0 : a === "mc" ? -1 : 1; });
        if (hasOpinion && manualCount > 1) sequence.push("opinion");
        qInstruction = "Include EXACTLY " + manualCount + " questions in this exact order: " + sequence.join(", ") + ".";
        if (hasOpinion && manualCount > 1) qInstruction += " The final opinion question is a separate writing task" +
          (cfg.level === "mod-c" ? " of 70-90 words." : cfg.level === "mod-g" ? " of 120-140 words." : ".");
      }
    }

    var systemPrompt = "You are an experienced Israeli English teacher writing classroom reading-comprehension passages. Return ONLY valid JSON matching the exact schema, with no markdown code fences and no extra commentary. All Hebrew translations must be natural, accurate, clean Hebrew (never mix English letters into Hebrew words).";

    var userPrompt = [
      "Create an original English reading text for Israeli students.",
      "Level: " + cfg.levelEn + " (" + cfg.levelDesc + ").",
      difficultyInstruction,
      "Topic: " + theme + (topicText ? " (if the topic is written in Hebrew, write the reading text in English about that exact topic)." : "."),
      "Length: about " + cfg.words + " English words total, divided into EXACTLY " + cfg.paragraphs + " paragraphs.",
      grammarInstruction,
      qInstruction,
      "Multiple-choice questions need 4 options labeled A/B/C/D and an answer matching one full option. Other questions use options: []. Translate every title, paragraph, question and suggested answer into Hebrew.",
      "If there is a separate opinion-writing task in automatic mode for Module C or G, begin its Hebrew question with the writing instruction and keep it last.",
      cfg.styleExample ? "STYLE EXAMPLE ONLY: use the following passage as a model for writing style, vocabulary difficulty and structure. Do not copy its plot, title, sentences or questions. Write a completely new text and always follow the requested level, grammar, length, paragraph count and question types above." + String.fromCharCode(10) + JSON.stringify(cfg.styleExample) : "",
      cfg.avoidParagraph ? "The previous attempt repeated an existing passage. Write a completely different story, with a new title and new content. Do not use this opening: " + cfg.avoidParagraph : "",
      cfg.avoidTitles && cfg.avoidTitles.length ? "Do not reuse these previous titles: " + cfg.avoidTitles.join("; ") : "",
      "Return ONLY JSON with this exact schema:",
      '{"title":"...","titleHe":"...","paragraphs":[{"en":"...","he":"..."}],"questions":[{"type":"mc/open/opinion","format":"mc/open/completion/truefalse/vocabulary/inference/opinion","en":"...","he":"...","options":[],"answer":"...","answerHe":"..."}]}'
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


    return runGeneration(payload, signal, onStatus).then(function (txt) {
      txt.level = cfg.level;
      txt.grammar = cfg.grammar;
      txt.difficulty = cfg.difficulty || "normal";
      txt.glossary = {};
      txt.contexts = [];
      if (global.RT_HELPERS && global.RT_HELPERS.normalizeGeneratedQuestions) {
        global.RT_HELPERS.normalizeGeneratedQuestions(txt, cfg, targetCount, selectedQ);
      }
      return txt;
    });
  }

  /* All Pollinations traffic is serialized. Waiting generations take priority over lookups. */
  var aiQueue = [];
  var activeAi = null;
  var rateLimitUntil = 0;
  var lastAiRequestAt = 0;

  function abortError() {
    try { return new DOMException("Aborted", "AbortError"); } catch (e) {
      var err = new Error("Aborted"); err.name = "AbortError"; return err;
    }
  }
  function pumpAi() {
    if (activeAi || !aiQueue.length) return;
    var index = 0;
    for (var i = 0; i < aiQueue.length; i++) {
      if (aiQueue[i].priority) { index = i; break; }
    }
    var job = aiQueue.splice(index, 1)[0];
    activeAi = job;
    Promise.resolve().then(function () {
      if (job.cancelled) throw abortError();
      return job.run(job);
    }).then(function (value) {
      activeAi = null;
      job.resolve(value);
      pumpAi();
    }, function (err) {
      activeAi = null;
      job.reject(err);
      pumpAi();
    });
  }
  function enqueueAi(priority, run) {
    var job = { priority: priority, run: run, cancelled: false };
    job.promise = new Promise(function (resolve, reject) { job.resolve = resolve; job.reject = reject; });
    aiQueue.push(job);
    pumpAi();
    return job;
  }

  var lastRequestWasGrading = false;
  function aiResponse(payloadBody, timeoutMs, job) {
    lastRequestWasGrading = !!(job && job.grading);
    var ctrl = new AbortController();
    job.ctrl = ctrl;
    return new Promise(function (resolve, reject) {
      var finished = false;
      var timer = setTimeout(function () {
        finish(new Error("AI request timed out"));
        ctrl.abort();
      }, Math.max(1, timeoutMs));
      function finish(err, value) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        if (job.ctrl === ctrl) job.ctrl = null;
        if (err) reject(err); else resolve(value);
      }
      job.rejectActive = function () { finish(abortError()); };
      lastAiRequestAt = Date.now();
      fetch(POLLINATIONS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payloadBody,
        signal: ctrl.signal
      }).then(function (r) {
        if (!r.ok) {
          var err = new Error("HTTP " + r.status);
          err.status = r.status;
          var retry = r.headers && r.headers.get("Retry-After");
          if (retry) {
            var seconds = Number(retry);
            if (isFinite(seconds)) err.retryMs = Math.max(0, seconds * 1000);
            else {
              var date = Date.parse(retry);
              if (isFinite(date)) err.retryMs = Math.max(0, date - Date.now());
            }
          }
          if (r.status === 429 || r.status === 402) {
            rateLimitUntil = Date.now() + Math.min(60000, err.retryMs || 45000);
          }
          try { if (r.body && r.body.cancel) r.body.cancel(); } catch (e) {}
          throw err;
        }
        return r.json();
      }).then(function (value) { finish(null, value); }, function (err) { finish(err); });
    });
  }

  function runGeneration(payloadBody, signal, onStatus) {
    var started = Date.now();
    var deadline = started + 90000;
    var job;
    var cancelWait = null;

    function notify(message, retrying) {
      if (onStatus) onStatus(message, !!retrying);
    }

    job = enqueueAi(true, function (current) {
      var tries = 0;

      function waitFor(ms) {
        return new Promise(function (resolve, reject) {
          var end = Date.now() + ms;
          var timer;
          function tick() {
            if (current.cancelled) { cleanup(); reject(abortError()); return; }
            var left = Math.ceil((end - Date.now()) / 1000);
            if (left <= 0) {
              cleanup();
              notify("יוצר טקסט חדש...", false);
              resolve(null);
              return;
            }
            notify("יוצר טקסט חדש... מנסה שוב בעוד " + left + (left === 1 ? " שנייה" : " שניות"), true);
            timer = setTimeout(tick, 250);
          }
          function cleanup() { clearTimeout(timer); cancelWait = null; }
          cancelWait = function () { cleanup(); reject(abortError()); };
          tick();
        });
      }

      function next() {
        if (current.cancelled) return Promise.reject(abortError());
        var remaining = deadline - Date.now();
        if (remaining <= 0) return Promise.reject(new Error("AI generation timed out"));
        tries++;
        return aiResponse(payloadBody, Math.min(35000, remaining), current).then(function (data) {
          var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
          var valid = validateTextObj(extractJson(content));
          if (!valid) throw new Error("Invalid JSON structure from AI");
          if (!valid.questions.length) throw new Error("Generated text has no questions");
          return valid;
        }).catch(function (err) {
          if (current.cancelled) throw abortError();
          var limited = err && (err.status === 429 || err.status === 402);
          var delay;
          if (limited) {
            delay = err.retryMs && err.retryMs > 0 ? err.retryMs : 45000;
          } else {
            delay = Math.min(10000, 3000 * tries);
          }
          remaining = deadline - Date.now();
          if (remaining < 2000 || tries >= 5) throw err;
          /* Leave time for another attempt before the overall 90-second limit. */
          if (delay > remaining - 5000) {
            if (remaining < 8000) throw err;
            delay = remaining - 5000;
          }
          return waitFor(delay).then(next);
        });
      }
      /* Respect a cooldown left by an earlier rate-limited request. */
      var cooldown = Math.max(rateLimitUntil - Date.now(), lastRequestWasGrading ? gradingCooldown() : 0);
      if (cooldown > 0) {
        return waitFor(Math.min(cooldown, 45000)).then(next);
      }
      return next();
    });

    // Attach cancellation to this specific job.
    function cancel() {
      job.cancelled = true;
      if (cancelWait) cancelWait();
      if (job.rejectActive) job.rejectActive();
      if (job.ctrl) job.ctrl.abort();
      var idx = aiQueue.indexOf(job);
      if (idx >= 0) {
        aiQueue.splice(idx, 1);
        job.reject(abortError());
      }
    }
    if (signal) {
      if (signal.aborted) cancel();
      else signal.addEventListener("abort", cancel, { once: true });
    }
    if (activeAi !== job) notify("ממתין לסיום בקשת התרגום הקודמת...", false);
    return job.promise.then(function (v) {
      if (signal) signal.removeEventListener("abort", cancel);
      return v;
    }, function (e) {
      if (signal) signal.removeEventListener("abort", cancel);
      throw e;
    });
  }

  var pending = {};

  function lookupWordOnlineNow(word, contextSentence, occurrence, aiRequest) {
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

    pending[key] = aiRequest(JSON.stringify({
        // Only one anonymous model is currently offered; openai is an alias of openai-fast.
        model: "openai-fast",
        jsonMode: true,
        messages: [
          { role: "system", content: "You are an expert English-Hebrew teacher. Return ONLY valid JSON with keys he, pos and base." },
          { role: "user", content: prompt }
        ]
      }), 9000).then(function (data) {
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


  function lookupPhraseOnlineNow(phrase, contextSentence, aiRequest) {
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

    pending[key] = aiRequest(JSON.stringify({
        model: "openai-fast",
        jsonMode: true,
        messages: [
          { role: "system", content: "You are an expert English-Hebrew teacher. Return ONLY valid JSON: {\"he\":\"...\"}." },
          { role: "user", content: prompt }
        ]
      }), 10000).then(function (data) {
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

  var queuedLookups = {};

  function queueLookup(key, run) {
    if (wordCache[key]) return Promise.resolve(wordCache[key]);
    if (queuedLookups[key]) return queuedLookups[key];
    var job = enqueueAi(false, function (current) {
      var request = function (body, timeout) {
        if (Date.now() < rateLimitUntil) return Promise.reject(new Error("AI rate limited"));
        return aiResponse(body, timeout, current);
      };
      return run(request);
    });
    queuedLookups[key] = job.promise.then(function (v) {
      delete queuedLookups[key];
      return v;
    }, function (e) {
      delete queuedLookups[key];
      throw e;
    });
    return queuedLookups[key];
  }

  function lookupWordOnline(word, contextSentence, occurrence) {
    var clean = global.RT_DICT.normalizeWord(word);
    if (!clean) return Promise.resolve(null);
    var key = clean + "\n" + String(contextSentence || "") + "\n" + Number(occurrence || 0);
    return queueLookup(key, function (request) { return lookupWordOnlineNow(word, contextSentence, occurrence, request); });
  }

  function lookupPhraseOnline(phrase, contextSentence) {
    var clean = String(phrase || "").replace(/\s+/g, " ").trim();
    if (!clean) return Promise.resolve(null);
    var sentence = String(contextSentence || "");
    var key = "PHRASE\n" + clean.toLowerCase() + "\n" + sentence.slice(0, 180).toLowerCase();
    return queueLookup(key, function (request) { return lookupPhraseOnlineNow(phrase, contextSentence, request); });
  }

  function gradingCooldown() {
    return Math.max(0, rateLimitUntil - Date.now(), lastAiRequestAt ? lastAiRequestAt + 45000 - Date.now() : 0);
  }

  function parseGrades(content) {
    var obj;
    try { obj = JSON.parse(String(content || "").trim()); } catch (e) { throw new Error("Invalid grading JSON"); }
    if (!obj || !Array.isArray(obj.grades)) throw new Error("Invalid grading JSON");
    var map = { "נכון": "good", "חלקי": "partial", "שגוי": "bad" };
    var result = Object.create(null), seen = Object.create(null);
    obj.grades.forEach(function (g) {
      if (!g || typeof g.id !== "string") return;
      if (seen[g.id]) { delete result[g.id]; return; }
      seen[g.id] = true;
      if (!Object.prototype.hasOwnProperty.call(map, g.verdict)) return;
      if (typeof g.reason !== "string" || !/[\u0590-\u05ff]/.test(g.reason)) return;
      result[g.id] = { verdict: map[g.verdict], reason: g.reason.trim().slice(0, 240) };
    });
    return result;
  }

  /* One queued job grades an entire batch. Prepare lazily to include answers received while queued. */
  function gradeAnswers(prepare, onStatus) {
    var timer = null;
    var job = enqueueAi(false, function (current) {
      current.grading = true;
      return new Promise(function (resolve, reject) {
        var tries = 0, batch = null;
        function fail(err) { clearTimeout(timer); reject(err); }
        function wait(ms, message) {
          current.waitUntil = Date.now() + ms;
          var end = current.waitUntil;
          function tick() {
            if (current.cancelled) { fail(abortError()); return; }
            var left = end - Date.now();
            if (left <= 0) {
              current.waitUntil = 0;
              // Another request cannot run while this job is active.
              run();
              return;
            }
            onStatus(message + " בעוד " + Math.ceil(left / 1000) + " שניות");
            timer = setTimeout(tick, Math.min(1000, left));
          }
          current.cancelWait = function () { clearTimeout(timer); fail(abortError()); };
          tick();
        }
        function run() {
          if (current.cancelled) { fail(abortError()); return; }
          var cool = gradingCooldown();
          if (cool > 0) { wait(cool, "הבדיקה תתחיל"); return; }
          try {
            batch = prepare();
          } catch (e) { fail(e); return; }
          if (!batch) { resolve(null); return; }
          tries++;
          onStatus("בודק את כל התשובות הפתוחות ב־AI...");
          aiResponse(batch.payload, 60000, current).then(function (data) {
            var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
            var grades = parseGrades(content);
            var valid = batch.items.filter(function (it) { return !!grades[it.id]; });
            if (!valid.length) throw new Error("No valid grades from AI");
            return { batch: batch, grades: grades };
          }).then(resolve, function (err) {
            if (current.cancelled) { fail(abortError()); return; }
            if (tries >= 3) { fail(err); return; }
            var limited = err && (err.status === 429 || err.status === 402);
            var delay = limited ? Math.max(45000, err.retryMs || 0) : gradingCooldown();
            if (!limited && delay <= 0) delay = 3000 * tries;
            wait(delay, "מנסה שוב לבדוק ב־AI");
          });
        }
        run();
      });
    });
    return {
      promise: job.promise,
      cancel: function () {
        job.cancelled = true;
        if (job.cancelWait) job.cancelWait();
        if (job.rejectActive) job.rejectActive();
        if (job.ctrl) job.ctrl.abort();
        var i = aiQueue.indexOf(job);
        if (i >= 0) { aiQueue.splice(i, 1); job.reject(abortError()); }
      }
    };
  }

  global.RT_AI = {
    gradeAnswers: gradeAnswers,
    gradingCooldown: gradingCooldown,
    POLLINATIONS_URL: POLLINATIONS_URL,
    generateText: generateText,
    lookupWordOnline: lookupWordOnline,
    lookupPhraseOnline: lookupPhraseOnline
  };
})(window);
