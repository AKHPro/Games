/* Reading Texts · Classroom Mode (Host Dashboard + Student Room) · Demo v1.1.1 */
(function (global) {
  "use strict";

  var MAX_PAYLOAD_BYTES = 24000;

  var R = {
    role: "",         /* "host" | "student" | "" */
    code: "",
    conn: null,
    status: "",       /* host: "connecting"|"open"|"lost"; student: "connecting"|"online"|"noconn"|"noroom"|"lost" */
    allowTranslate: true,
    allowWordTranslate: true,
    allowPhraseTranslate: true,
    translationOpen: false,
    revealAnswers: false,
    ended: false,
    qrZoomed: false,
    round: 1,
    roundSettings: null,
    history: [],
    showText: false,
    editSettings: false,
    /* Host state */
    students: {},     /* cid -> { cid, name, status, away, lastSeen, answered, total, attempt, answers, grades, score, mistakes, expanded } */
    studentOrder: [],
    /* Student state */
    cid: "",
    name: "",
    joined: false,
    attempt: 1,
    submitted: false,
    answers: {},      /* qi -> mcIndex | string */
    lockedGood: {},   /* qi -> true (correct in previous attempt during fix mode) */
    fixIndices: null, /* array of qi allowed to edit during fix mode, or null */
    qStates: {},      /* qi -> { status: "good"|"bad"|"partial"|"pending", pts, max } */
    score: null,
    mistakes: null,
    banner: "",
    beatTimer: null,
    awayTimer: null,
    visWired: false
  };

  function H() { return global.RT_HELPERS; }

  function genCode() {
    return String(10000 + Math.floor(Math.random() * 90000));
  }

  function makeCid() {
    try {
      var k = "englishia_rt_cid";
      var old = sessionStorage.getItem(k);
      if (old) return old;
      var id = "stu-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      sessionStorage.setItem(k, id);
      return id;
    } catch (e) {
      return "stu-" + Math.random().toString(36).slice(2, 10);
    }
  }

  function joinURL(code) {
    return location.origin + location.pathname + "?code=" + encodeURIComponent(code);
  }

  function qrSvg(url) {
    try {
      if (typeof global.qrcode !== "function") return "";
      var q = global.qrcode(0, "M");
      q.addData(url);
      q.make();
      return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch (e) { return ""; }
  }

  function buildTextPayload(cur) {
    if (!cur) return null;
    if (cur.source === "bank" && cur.id) {
      var bankPayload = { kind: "bank", bankId: cur.id };
      if (cur.adaptedQuestions) bankPayload.questions = cur.questions;
      if (cur.difficulty) bankPayload.difficulty = cur.difficulty;
      return bankPayload;
    }
    /* Custom/AI text: fit safely under relay frame size */
    var copy = {
      id: cur.id || "ai-room",
      source: "ai",
      level: cur.level || "",
      grammar: cur.grammar || "",
      difficulty: cur.difficulty || "normal",
      title: cur.title || "",
      titleHe: cur.titleHe || "",
      paragraphs: cur.paragraphs || [],
      questions: cur.questions || [],
      glossary: cur.glossary || {},
      contexts: cur.contexts || []
    };
    if (JSON.stringify(copy).length > MAX_PAYLOAD_BYTES) {
      copy.contexts = [];
    }
    if (JSON.stringify(copy).length > MAX_PAYLOAD_BYTES) {
      /* Keep at most 80 glossary entries if huge */
      var g = {};
      Object.keys(copy.glossary || {}).slice(0, 80).forEach(function (k) { g[k] = copy.glossary[k]; });
      copy.glossary = g;
    }
    if (JSON.stringify(copy).length > MAX_PAYLOAD_BYTES) {
      copy.glossary = {};
    }
    return { kind: "custom", text: copy };
  }

  function unpackTextPayload(payload) {
    if (!payload) return null;
    if (payload.kind === "bank" && payload.bankId) {
      var list = global.RT_BANK || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === payload.bankId) {
          var bt = Object.assign({}, list[i], { source: "bank" });
          if (Array.isArray(payload.questions)) bt.questions = payload.questions;
          if (payload.difficulty) bt.difficulty = payload.difficulty;
          return bt;
        }
      }
    }
    if (payload.kind === "custom" && payload.text) {
      return Object.assign({}, payload.text, { source: "ai" });
    }
    return null;
  }

  function closeConnection() {
    clearInterval(R.beatTimer);
    clearInterval(R.awayTimer);
    R.beatTimer = null;
    R.awayTimer = null;
    if (R.conn) {
      try { R.conn.close(); } catch (e) {}
      R.conn = null;
    }
    R.role = "";
    R.code = "";
    R.status = "";
    R.joined = false;
    R.qrZoomed = false;
    R.students = {};
    R.studentOrder = [];
    R.round = 1;
    R.roundSettings = null;
    R.history = [];
    R.showText = false;
    R.editSettings = false;
    R.hostPayload = null;
  }

  /* ==================== GRADING LOGIC (HOST AUTHORITATIVE) ==================== */
  function computeStudentScore(stu, textObj) {
    var qs = (textObj && textObj.questions) || [];
    var total = qs.length;
    if (!total) {
      stu.score = 100;
      stu.mistakes = 0;
      stu.qStates = {};
      return;
    }
    var earned = 0;
    var gradedCount = 0;
    var mistakes = 0;
    var qStates = {};

    for (var i = 0; i < total; i++) {
      var q = qs[i];
      var ans = stu.answers ? stu.answers[i] : undefined;
      if (q.type === "mc" && q.options && q.options.length) {
        gradedCount++;
        var pickedIdx = typeof ans === "number" ? ans : -1;
        var optStr = pickedIdx >= 0 && q.options[pickedIdx] ? q.options[pickedIdx] : "";
        var ok = pickedIdx >= 0 && H().isCorrectOption(optStr, q.answer, pickedIdx);
        if (ok) {
          earned += 1;
          qStates[i] = { status: "good", pts: 1, max: 1 };
        } else {
          mistakes++;
          qStates[i] = { status: "bad", pts: 0, max: 1 };
        }
      } else {
        /* Open or opinion: teacher marks good (1), partial (0.5), bad (0), or pending */
        var manual = stu.manualGrades && stu.manualGrades[i];
        if (manual === "good") {
          gradedCount++;
          earned += 1;
          qStates[i] = { status: "good", pts: 1, max: 1 };
        } else if (manual === "partial") {
          gradedCount++;
          earned += 0.5;
          mistakes++;
          qStates[i] = { status: "partial", pts: 0.5, max: 1 };
        } else if (manual === "bad") {
          gradedCount++;
          mistakes++;
          qStates[i] = { status: "bad", pts: 0, max: 1 };
        } else {
          qStates[i] = { status: "pending", pts: 0, max: 1 };
        }
      }
    }

    stu.qStates = qStates;
    stu.mistakes = mistakes;
    stu.pendingCount = total - gradedCount;
    stu.score = gradedCount > 0 ? Math.round((earned / gradedCount) * 100) : null;
  }

  function wrongIndicesFor(stu, textObj) {
    var qs = (textObj && textObj.questions) || [];
    var out = [];
    for (var i = 0; i < qs.length; i++) {
      var st = stu.qStates && stu.qStates[i] && stu.qStates[i].status;
      if (st === "bad" || st === "partial") out.push(i);
    }
    return out;
  }

  /* ==================== HOST FLOW ==================== */
  function startHostRoom(allowTranslate) {
    closeConnection();
    var cur = H().getCurrent();
    if (!cur) return;

    R.role = "host";
    R.code = genCode();
    R.status = "connecting";
    R.allowTranslate = allowTranslate !== false;
    R.revealAnswers = false;
    R.ended = false;
    R.qrZoomed = false;
    R.students = {};
    R.studentOrder = [];

    R.hostPayload = buildTextPayload(cur);
    R.roundSettings = H().getTextSettings();

    function welcomeMessage(stu) {
      return {
        t: "welcome", round: R.round, payload: R.hostPayload,
        allowTranslate: R.allowTranslate, allowWordTranslate: R.allowWordTranslate, allowPhraseTranslate: R.allowPhraseTranslate, revealAnswers: R.revealAnswers, ended: R.ended,
        studentState: {
          attempt: stu.attempt, submitted: stu.status === "submitted",
          score: stu.score, mistakes: stu.mistakes, qStates: stu.qStates,
          answers: stu.answers, status: stu.status,
          wrongIndices: wrongIndicesFor(stu, H().getCurrent())
        }
      };
    }

    R.conn = global.RTNet.host(R.code, function onMsg(m, cid) {
      if (!m || !cid) return;
      var stu = R.students[cid];
      if (m.t === "hello") {
        var freshHello = !stu || stu.away !== !!m.away || stu.name !== (String(m.name || "תלמיד").trim().slice(0, 24) || "תלמיד");
        var cleanName = String(m.name || "תלמיד").trim().slice(0, 24) || "תלמיד";
        if (!stu) {
          stu = {
            cid: cid,
            name: cleanName,
            status: "joined",
            away: !!m.away,
            lastSeen: Date.now(),
            answered: 0,
            total: ((H().getCurrent() || {}).questions || []).length,
            attempt: 1,
            answers: {},
            manualGrades: {},
            qStates: {},
            score: null,
            mistakes: 0,
            pendingCount: 0,
            expanded: true
          };
          R.students[cid] = stu;
          R.studentOrder.push(cid);
        } else {
          stu.name = cleanName;
          stu.away = !!m.away;
          stu.lastSeen = Date.now();
        }
        R.conn.send(cid, welcomeMessage(stu));
        if (freshHello) H().backgroundRender();
        return;
      }

      if (!stu) return;
      stu.lastSeen = Date.now();

      if ((m.t === "prog" || m.t === "submit") && (Number(m.round) || 1) !== R.round) {
        R.conn.send(cid, welcomeMessage(stu));
        return;
      }

      if (m.t === "away") {
        stu.away = !!m.away;
        H().backgroundRender();
      } else if (m.t === "prog") {
        stu.answered = Number(m.answered || 0);
        stu.total = Number(m.total || ((H().getCurrent() || {}).questions || []).length);
        if (stu.status === "joined") stu.status = "answering";
        H().backgroundRender();
      } else if (m.t === "submit") {
        if (R.ended) return;
        stu.status = "submitted";
        stu.attempt = Number(m.attempt || stu.attempt || 1);
        var incoming = m.answers || {};
        /* Keep manual grades for questions that were already locked good in fix mode; clear for changed open answers */
        for (var qi = 0; qi < ((H().getCurrent() || {}).questions || []).length; qi++) {
          if (incoming[qi] !== undefined) {
            if (stu.answers[qi] !== incoming[qi]) {
              delete stu.manualGrades[qi];
            }
            stu.answers[qi] = incoming[qi];
          }
        }
        stu.answered = ((H().getCurrent() || {}).questions || []).length;
        stu.expanded = true;
        computeStudentScore(stu, H().getCurrent());
        R.conn.send(cid, {
          t: "grade", round: R.round,
          attempt: stu.attempt,
          score: stu.score,
          mistakes: stu.mistakes,
          pendingCount: stu.pendingCount,
          qStates: stu.qStates,
          revealAnswers: R.revealAnswers
        });
        H().backgroundRender();
      }
    }, function onStatus(ev) {
      if (ev === "open") R.status = "open";
      else if (ev === "closed") R.status = "lost";
      H().backgroundRender();
    });

    /* Mark students away if no heartbeat for > 25s */
    R.awayTimer = setInterval(function () {
      var now = Date.now();
      var changed = false;
      R.studentOrder.forEach(function (cid) {
        var s = R.students[cid];
        if (s && !s.away && now - s.lastSeen > 25000) {
          s.away = true;
          changed = true;
        }
      });
      if (changed) H().backgroundRender();
    }, 6000);

    H().setView("host-room");
  }

  function hostGradeOpen(cid, qi, gradeVal) {
    var stu = R.students[cid];
    if (!stu) return;
    stu.manualGrades[qi] = gradeVal;
    computeStudentScore(stu, H().getCurrent());
    if (R.conn) {
      R.conn.send(cid, {
        t: "grade", round: R.round,
        attempt: stu.attempt,
        score: stu.score,
        mistakes: stu.mistakes,
        pendingCount: stu.pendingCount,
        qStates: stu.qStates,
        revealAnswers: R.revealAnswers
      });
    }
    H().render();
  }

  function hostSendFix(cid) {
    var stu = R.students[cid];
    var cur = H().getCurrent();
    if (!stu || !cur || !R.conn) return;
    var wrong = wrongIndicesFor(stu, cur);
    if (!wrong.length) return;
    stu.attempt = (stu.attempt || 1) + 1;
    stu.status = "fixing";
    wrong.forEach(function (qi) { delete stu.manualGrades[qi]; });
    R.conn.send(cid, {
      t: "fix", round: R.round,
      attempt: stu.attempt,
      wrongIndices: wrong,
      qStates: stu.qStates
    });
    H().render();
  }

  function hostSendRetry(cid) {
    var stu = R.students[cid];
    if (!stu || !R.conn) return;
    stu.attempt = (stu.attempt || 1) + 1;
    stu.status = "retrying";
    stu.answers = {};
    stu.manualGrades = {};
    stu.qStates = {};
    stu.score = null;
    stu.mistakes = 0;
    stu.answered = 0;
    R.conn.send(cid, {
      t: "retry", round: R.round,
      attempt: stu.attempt
    });
    H().render();
  }

  function hostFixAll() {
    R.studentOrder.forEach(function (cid) {
      var s = R.students[cid];
      if (s && s.status === "submitted" && wrongIndicesFor(s, H().getCurrent()).length > 0) {
        hostSendFix(cid);
      }
    });
  }

  function hostRetryAll() {
    R.studentOrder.forEach(function (cid) {
      if (R.students[cid]) hostSendRetry(cid);
    });
  }

  function hostBroadcastOpts() {
    if (R.conn) {
      R.conn.broadcast({
        t: "opts", round: R.round,
        allowTranslate: R.allowTranslate, allowWordTranslate: R.allowWordTranslate, allowPhraseTranslate: R.allowPhraseTranslate, revealAnswers: R.revealAnswers,
        ended: R.ended
      });
    }
    H().render();
  }

  function pushNewText(txt, settings, info) {
    if (R.role !== "host" || !R.conn || R.ended || !txt) return;
    var old = H().getCurrent();
    var students = R.studentOrder.map(function (cid) { return R.students[cid]; }).filter(Boolean);
    R.history.push({
      round: R.round,
      title: old ? old.title : "",
      level: old ? old.level : "",
      students: students.map(function (s) {
        return { name: s.name, score: s.status === "submitted" ? s.score : null, status: statusBadgeHe(s), mistakes: s.mistakes };
      })
    });
    R.round += 1;
    R.roundSettings = Object.assign({}, settings || H().getSettings());
    R.hostPayload = buildTextPayload(txt);
    R.revealAnswers = false;
    R.editSettings = false;
    R.qrZoomed = false;
    students.forEach(function (s) {
      s.status = "joined";
      s.answered = 0;
      s.total = (txt.questions || []).length;
      s.attempt = 1;
      s.answers = {};
      s.manualGrades = {};
      s.qStates = {};
      s.score = null;
      s.mistakes = 0;
      s.pendingCount = 0;
      s.expanded = true;
    });
    H().clearInteraction(true);
    H().setCurrentSilent(txt);
    H().syncClassSettings(R.roundSettings);
    H().setInfo(info || "");
    R.conn.broadcast({
      t: "newround", round: R.round, payload: R.hostPayload,
      allowTranslate: R.allowTranslate, allowWordTranslate: R.allowWordTranslate, allowPhraseTranslate: R.allowPhraseTranslate, revealAnswers: false, ended: false
    });
    H().render();
    window.scrollTo(0, 0);
  }

  function resetStudentForRound(m) {
    var txt = unpackTextPayload(m.payload);
    if (!txt) return false;
    H().clearInteraction(true);
    H().setCurrentSilent(txt);
    R.round = Number(m.round) || 1;
    R.attempt = 1;
    R.submitted = false;
    R.answers = {};
    R.lockedGood = {};
    R.fixIndices = null;
    R.qStates = {};
    R.score = null;
    R.mistakes = null;
    R.allowTranslate = m.allowTranslate !== false;
        receiveTranslationSettings(m);
    R.revealAnswers = !!m.revealAnswers;
    R.ended = !!m.ended;
    R.banner = "המורה שלח טקסט חדש — סבב " + R.round + ". התשובות אופסו.";
    var ss = m.studentState;
    if (ss) {
      R.attempt = ss.attempt || 1;
      R.submitted = !!ss.submitted;
      R.answers = Object.assign({}, ss.answers || {});
      R.score = ss.score;
      R.mistakes = ss.mistakes;
      R.qStates = ss.qStates || {};
      if (ss.status === "fixing") {
        R.fixIndices = (ss.wrongIndices || []).slice();
        (txt.questions || []).forEach(function (q, i) {
          if (R.fixIndices.indexOf(i) < 0) R.lockedGood[i] = true;
        });
      }
    }
    R.joined = true;
    H().setView("student-room");
    window.scrollTo(0, 0);
    return true;
  }

  /* ==================== STUDENT FLOW ==================== */
  function wireAwayListeners() {
    if (R.visWired) return;
    R.visWired = true;
    function sendAway(isAway) {
      if (R.role === "student" && R.conn && R.joined) {
        R.conn.send({ t: "away", away: !!isAway });
      }
    }
    document.addEventListener("visibilitychange", function () { sendAway(document.hidden); });
    window.addEventListener("blur", function () { sendAway(true); });
    window.addEventListener("focus", function () { sendAway(false); });
  }

  function startStudentJoin(code, name) {
    closeConnection();
    var cleanCode = String(code || "").replace(/\D/g, "").slice(0, 6);
    var cleanName = String(name || "").trim().slice(0, 24);
    if (cleanCode.length < 4 || !cleanName) return;

    try { sessionStorage.setItem("englishia_rt_name", cleanName); } catch (e) {}

    R.role = "student";
    R.code = cleanCode;
    R.name = cleanName;
    R.cid = makeCid();
    R.status = "connecting";
    R.joined = false;
    R.attempt = 1;
    R.submitted = false;
    R.answers = {};
    R.lockedGood = {};
    R.fixIndices = null;
    R.qStates = {};
    R.score = null;
    R.mistakes = null;
    R.revealAnswers = false;
    R.ended = false;
    R.banner = "";

    wireAwayListeners();

    R.conn = global.RTNet.join(R.code, R.cid, function onMsg(m) {
      if (!m) return;
      if (m.t === "newround") {
        if ((Number(m.round) || 1) <= R.round) return;
        resetStudentForRound(m);
        return;
      }
      if (m.t === "welcome") {
        var incomingRound = Number(m.round) || 1;
        if (!R.joined) R.round = incomingRound;
        else if (incomingRound < R.round) return;
        else if (incomingRound > R.round) { resetStudentForRound(m); return; }
        else if (R.allowTranslate === (m.allowTranslate !== false) && R.allowWordTranslate === (m.allowWordTranslate !== false) && R.allowPhraseTranslate === (m.allowPhraseTranslate !== false) && R.revealAnswers === !!m.revealAnswers && R.ended === !!m.ended &&
                 R.submitted === !!(m.studentState && m.studentState.submitted) && R.attempt === ((m.studentState && m.studentState.attempt) || 1)) {
          /* Unchanged heartbeat: keep the student's reading view, selection and focus. */
          return;
        }
      } else if (m.round && Number(m.round) !== R.round) {
        return;
      }
      if (m.t === "welcome") {
        var txt = unpackTextPayload(m.payload);
        if (txt) H().setCurrentSilent(txt);
        R.allowTranslate = m.allowTranslate !== false;
        receiveTranslationSettings(m);
        if (!R.allowTranslate) H().setShowHebrew(false);
        R.revealAnswers = !!m.revealAnswers;
        R.ended = !!m.ended;
        R.joined = true;
        if (m.studentState) {
          R.attempt = m.studentState.attempt || 1;
          R.submitted = !!m.studentState.submitted;
          R.score = m.studentState.score;
          R.mistakes = m.studentState.mistakes;
          R.qStates = m.studentState.qStates || {};
        }
        H().setView("student-room");
      } else if (m.t === "grade") {
        R.submitted = true;
        R.attempt = m.attempt || R.attempt;
        R.score = m.score;
        R.mistakes = m.mistakes;
        R.qStates = m.qStates || {};
        R.revealAnswers = !!m.revealAnswers;
        R.fixIndices = null;
        R.banner = "התשובות הוגשו למורה!" +
          (typeof R.score === "number" ? (" ציון עדכני: " + R.score + "% · טעויות: " + (R.mistakes || 0)) : "") +
          (m.pendingCount > 0 ? (" · " + m.pendingCount + " שאלות פתוחות ממתינות לבדיקת המורה") : "");
        H().render();
      } else if (m.t === "fix") {
        R.submitted = false;
        R.attempt = m.attempt || (R.attempt + 1);
        R.fixIndices = Array.isArray(m.wrongIndices) ? m.wrongIndices : [];
        R.qStates = m.qStates || {};
        R.lockedGood = {};
        var cur = H().getCurrent();
        var nq = (cur && cur.questions) ? cur.questions.length : 0;
        for (var i = 0; i < nq; i++) {
          if (R.fixIndices.indexOf(i) < 0) R.lockedGood[i] = true;
        }
        R.banner = "המורה שלח לך לתקן טעויות (ניסיון " + R.attempt + ") — השאלות המסומנות בכתום פתוחות לתיקון, והנכונות נעולות.";
        H().render();
      } else if (m.t === "retry") {
        R.submitted = false;
        R.attempt = m.attempt || (R.attempt + 1);
        R.answers = {};
        R.lockedGood = {};
        R.fixIndices = null;
        R.qStates = {};
        R.score = null;
        R.mistakes = null;
        R.banner = "המורה פתח לך ניסיון חדש (ניסיון " + R.attempt + ") — כל השאלות אופסו.";
        H().render();
      } else if (m.t === "opts") {
        R.allowTranslate = m.allowTranslate !== false;
        receiveTranslationSettings(m);
        if (!R.allowTranslate) H().setShowHebrew(false);
        R.revealAnswers = !!m.revealAnswers;
        R.ended = !!m.ended;
        if (R.ended) R.banner = "המורה סיים את המפגש.";
        H().render();
      }
    }, function onStatus(st) {
      R.status = st;
      if (st === "online" && R.conn) {
        R.conn.send({ t: "hello", name: R.name, away: !!document.hidden });
      }
      H().render();
    });

    R.beatTimer = setInterval(function () {
      if (R.role === "student" && R.conn && R.status === "online") {
        R.conn.send({ t: "hello", name: R.name, away: !!document.hidden });
      }
    }, 8000);

    H().render();
  }

  function studentReportProgress() {
    if (R.role !== "student" || !R.conn || !R.joined || R.submitted) return;
    var cur = H().getCurrent();
    var qs = (cur && cur.questions) || [];
    var count = 0;
    for (var i = 0; i < qs.length; i++) {
      var a = R.answers[i];
      if (typeof a === "number" || (typeof a === "string" && a.trim().length > 0)) count++;
    }
    R.conn.send({ t: "prog", round: R.round, answered: count, total: qs.length });
  }

  function studentSubmit() {
    if (R.role !== "student" || !R.conn || !R.joined || R.ended) return;
    /* Read latest textareas before submitting */
    document.querySelectorAll("[data-stu-open]").forEach(function (ta) {
      var qi = parseInt(ta.getAttribute("data-stu-open"), 10);
      if (!R.lockedGood[qi]) R.answers[qi] = ta.value.trim();
    });
    R.submitted = true;
    R.banner = "שולח תשובות למורה...";
    R.conn.send({ t: "submit", round: R.round, attempt: R.attempt, answers: R.answers });
    H().render();
  }

  /* ==================== RENDERERS ==================== */
  function statusBadgeHe(stu) {
    if (stu.status === "submitted") return "הוגש";
    if (stu.status === "fixing") return "מתקן טעויות";
    if (stu.status === "retrying") return "מנסה שוב";
    if (stu.status === "answering") return "עונה (" + stu.answered + "/" + stu.total + ")";
    return "הצטרף";
  }

  function textChips(cur, cfg) {
    if (!cur) return "";
    var wc = H().countWords(cur);
    var pc = (cur.paragraphs || []).length;
    var qc = (cur.questions || []).length;
    var settings = cfg || H().getSettings();
    return '<div class="rt-pills rt-summary-chips">' +
      H().chipButton("level", H().levelLabel(cur.level || settings.level), "rt-pill-level") +
      H().chipButton("difficulty", "קושי: " + H().difficultyShort(cur.difficulty || settings.difficulty || "normal"), "") +
      H().chipButton("grammar", H().grammarLabel(cur.grammar || settings.grammar), "") +
      H().chipButton("details", wc + " מילים · " + pc + " פסקאות · " + qc + " שאלות", "") +
      "</div>";
  }

  function translationCount() {
    return Number(!!R.allowTranslate) + Number(!!R.allowWordTranslate) + Number(!!R.allowPhraseTranslate);
  }
  function translationSettingsHtml() {
    var opts = [
      ["allowTranslate", "תרגום כל הטקסט"],
      ["allowWordTranslate", "תרגום מילה בלחיצה"],
      ["allowPhraseTranslate", "תרגום בסימון מילים"]
    ];
    return '<section class="rt-panel rt-translation-settings" id="rtTranslationSettings">' +
      '<div class="rt-panel-head"><h2>הגדרות תרגום לתלמידים</h2>' +
      (R.role === "host" ? '<button type="button" class="btn btn-sm" id="btnCloseTranslationSettings">סגירה</button>' : "") +
      "</div>" +
      '<div class="rt-translation-options">' + opts.map(function (o) {
        return '<label class="rt-translation-option"><span>' + o[1] + '</span><span class="rt-translation-switch"><input type="checkbox" role="switch" data-translation="' + o[0] + '"' + (R[o[0]] ? " checked" : "") + ">" + (R[o[0]] ? "מותר" : "חסום") + "</span></label>";
      }).join("") + "</div></section>";
  }
  function receiveTranslationSettings(m) {
    var word = m.allowWordTranslate !== false;
    var phrase = m.allowPhraseTranslate !== false;
    var changedWord = R.allowWordTranslate !== word;
    var changedPhrase = R.allowPhraseTranslate !== phrase;
    R.allowWordTranslate = word;
    R.allowPhraseTranslate = phrase;
    if ((changedWord || changedPhrase) && H().closeRestrictedPopup) H().closeRestrictedPopup();
  }

  function renderHostSetup(cfg, cur, settingsPanelHtml, customPanelHtml, statusHtml) {
    var esc = H().esc, IC = H().IC;
    var chip = !!H().openChipName();
    return '<section class="rt-panel">' +
      '<div class="rt-panel-head">' +
        '<h2>הכנת חדר כיתתי · עונים בטלפונים</h2>' +
        '<button type="button" class="btn btn-sm" id="btnSetupBack">' + IC.back + '<span>חזרה לדף הראשי</span></button>' +
      "</div>" +
      (chip ? "" : settingsPanelHtml) +
      (cur ? (
        '<div class="rt-preview-box">' +
          '<div style="margin-bottom:8px">' + textChips(cur, cfg) + "</div>" +
          '<div class="rt-chip-slot" data-chip-slot></div>' +
          '<h3 lang="en" dir="ltr">' + esc(cur.title) + "</h3>" +
          (cur.titleHe ? '<div style="color:var(--ink-soft);font-weight:700">' + esc(cur.titleHe) + "</div>" : "") +
        "</div>"
      ) : "") +
      H().sourceHtml() +
      (chip ? "" : statusHtml) +
      translationSettingsHtml() +
      '<div class="rt-panel-foot">' +
        '<button type="button" class="btn btn-accent btn-xl" id="btnOpenRoom"' + (H().isLoading() ? " disabled" : "") + ">פתח חדר והצג קוד ו-QR</button>" +
      "</div>" +
    "</section>";
  }

  function submittedCount() {
    var all = R.studentOrder.map(function (cid) { return R.students[cid]; }).filter(Boolean);
    return { total: all.length, submitted: all.filter(function (s) { return s.status === "submitted"; }).length };
  }

  function renderProjectionBar() {
    var esc = H().esc, IC = H().IC;
    var c = submittedCount();
    var muted = H().isMuted();
    return '<header class="rt-projection-bar" id="hostProjectionBar">' +
      '<button type="button" class="rt-qr-box rt-qr-mini" id="btnZoomQr" title="לחצו להגדלת ה-QR" aria-label="הגדלת קוד QR">' + qrSvg(joinURL(R.code)) + "</button>" +
      '<div class="rt-projection-code"><span>קוד חדר</span><b id="hostRoomCode">' + esc(R.code) + "</b></div>" +
      '<span class="rt-pill rt-pill-level">סבב ' + R.round + "</span>" +
      '<span class="rt-pill" id="hostProjectionCount" aria-live="polite">הגישו: ' + c.submitted + " / " + c.total + "</span>" +
      '<div class="rt-projection-actions">' +
        '<button type="button" class="btn btn-sm ' + (muted ? "btn-muted" : "") + '" id="btnMute" aria-pressed="' + muted + '" title="השתקה או ביטול השתקה">' + (muted ? IC.volOff : IC.volOn) + "<span>" + (muted ? "מושתק" : "הקראה פעילה") + "</span></button>" +
        '<button type="button" class="btn btn-sm btn-icon" id="btnFontDown" title="הקטנת טקסט" aria-label="הקטנת טקסט">A-</button>' +
        '<button type="button" class="btn btn-sm btn-icon" id="btnFontUp" title="הגדלת טקסט להקרנה" aria-label="הגדלת טקסט">A+</button>' +
        '<button type="button" class="btn btn-primary" id="btnShowText">הצג לוח תוצאות</button>' +
      "</div></header>";
  }

  function updateProjectionBar() {
    var el = document.getElementById("hostProjectionCount");
    var c = submittedCount();
    if (el) el.textContent = "הגישו: " + c.submitted + " / " + c.total;
  }

  function qrModalHtml() {
    var esc = H().esc, url = joinURL(R.code), qr = qrSvg(url);
    return '<div class="rt-modal-bg" id="qrModal"' + (R.qrZoomed ? "" : " hidden") + ">" +
      '<div class="rt-modal">' +
        '<div class="rt-code-lbl">סרקו עם הטלפון או הזינו קוד:</div>' +
        '<div class="rt-bigcode" style="font-size:52px;margin-top:6px">' + esc(R.code) + "</div>" +
        '<div class="rt-modal-qr">' + qr + "</div>" +
        '<div class="rt-join-url" style="margin-bottom:14px">' + esc(url) + "</div>" +
        '<button type="button" class="btn btn-primary" id="btnCloseQrModal">סגירה</button>' +
      "</div></div>";
  }

  function renderHostRoom(cur) {
    var esc = H().esc, IC = H().IC;
    var url = joinURL(R.code);
    var qr = qrSvg(url);
    var qs = (cur && cur.questions) || [];
    var stuList = R.studentOrder.map(function (cid) { return R.students[cid]; }).filter(Boolean);
    var submittedList = stuList.filter(function (s) { return s.status === "submitted"; });
    var activeCount = stuList.filter(function (s) { return !s.away; }).length;

    /* Per-question class summary */
    var qSumHtml = "";
    if (qs.length) {
      qSumHtml = '<div class="rt-qsum-grid">' + qs.map(function (q, qi) {
        var g = 0, b = 0, w = 0;
        submittedList.forEach(function (s) {
          var st = s.qStates && s.qStates[qi] && s.qStates[qi].status;
          if (st === "good") g++;
          else if (st === "bad" || st === "partial") b++;
          else w++;
        });
        return '<div class="rt-qsum-card">' +
          "<b>שאלה " + (qi + 1) + " (" + (q.type === "mc" ? "אמריקאית" : q.type === "opinion" ? "דעה" : "פתוחה") + ")</b>" +
          '<div class="rt-qsum-nums">' +
            '<span class="rt-c-good">נכון: ' + g + "</span>" +
            '<span class="rt-c-bad">שגוי: ' + b + "</span>" +
            (w > 0 ? '<span class="rt-c-wait">לבדיקה: ' + w + "</span>" : "") +
          "</div>" +
        "</div>";
      }).join("") + "</div>";
    }

    /* Student cards */
    var studentsHtml = !stuList.length
      ? '<p style="color:var(--ink-muted);margin:14px 0 4px">ממתינים לתלמידים שיסרקו את ה-QR או יזינו את הקוד <b dir="ltr">' + esc(R.code) + "</b>...</p>"
      : '<div class="rt-stu-list">' + stuList.map(function (s) {
          var scoreCls = "rt-score-pill";
          if (typeof s.score === "number") {
            if (s.score < 55) scoreCls += " is-low";
            else if (s.score < 80) scoreCls += " is-mid";
          }
          var hasWrong = wrongIndicesFor(s, cur).length > 0;

          var detailHtml = "";
          if (s.status === "submitted" && s.expanded) {
            detailHtml = '<div class="rt-stu-detail">' + qs.map(function (q, qi) {
              var stObj = (s.qStates && s.qStates[qi]) || { status: "pending" };
              var ans = s.answers ? s.answers[qi] : undefined;
              var stuAnsText = "";
              if (q.type === "mc") {
                stuAnsText = (typeof ans === "number" && q.options[ans]) ? q.options[ans] : "(לא נענתה)";
              } else {
                stuAnsText = (typeof ans === "string" && ans.trim()) ? ans : "(ללא תשובה)";
              }
              var rowCls = "rt-stu-qrow is-" + stObj.status;
              var stLabel = stObj.status === "good" ? "נכון" : stObj.status === "bad" ? "שגוי" : stObj.status === "partial" ? "חלקי" : "ממתין לבדיקה";
              var manualBtns = q.type !== "mc"
                ? '<div class="rt-grade-btns">' +
                    '<button type="button" class="btn btn-sm ' + (stObj.status === "good" ? "is-picked-good" : "") + '" data-grade-cid="' + esc(s.cid) + '" data-grade-q="' + qi + '" data-grade-val="good">נכון</button>' +
                    '<button type="button" class="btn btn-sm ' + (stObj.status === "partial" ? "is-picked-partial" : "") + '" data-grade-cid="' + esc(s.cid) + '" data-grade-q="' + qi + '" data-grade-val="partial">חלקי</button>' +
                    '<button type="button" class="btn btn-sm ' + (stObj.status === "bad" ? "is-picked-bad" : "") + '" data-grade-cid="' + esc(s.cid) + '" data-grade-q="' + qi + '" data-grade-val="bad">שגוי</button>' +
                  "</div>"
                : "";

              return '<div class="' + rowCls + '">' +
                '<div class="rt-stu-qhead">' +
                  "<span>שאלה " + (qi + 1) + " · " + stLabel + "</span>" +
                  '<span dir="ltr" style="color:var(--ink-muted);font-weight:600">' + esc(q.en.slice(0, 80)) + "</span>" +
                "</div>" +
                '<div class="rt-stu-ans">' +
                  '<div><b>תשובת התלמיד:</b> <span class="ltr-line" dir="ltr">' + esc(stuAnsText) + "</span></div>" +
                  (stObj.status !== "good" || q.type !== "mc"
                    ? '<div style="color:var(--good);margin-top:3px"><b>תשובה נכונה / דוגמה:</b> <span class="ltr-line" dir="ltr">' + esc(q.answer || "") + "</span></div>"
                    : "") +
                "</div>" +
                manualBtns +
              "</div>";
            }).join("") + "</div>";
          }

          return '<div class="rt-stu-card">' +
            '<div class="rt-stu-top">' +
              '<div class="rt-stu-id">' +
                '<span class="rt-stu-name' + (s.away ? " is-away" : "") + '">' +
                  (s.away ? '<span class="rt-away-dot" title="התלמיד יצא או מזער"></span>' : "") +
                  esc(s.name) +
                "</span>" +
                '<span class="rt-pill">' + esc(statusBadgeHe(s)) + "</span>" +
                '<span class="rt-pill">ניסיון ' + (s.attempt || 1) + "</span>" +
                (s.status === "submitted" && typeof s.score === "number"
                  ? '<span class="' + scoreCls + '">ציון: ' + s.score + "% · טעויות: " + s.mistakes + "</span>"
                  : "") +
                (s.status === "submitted" && s.pendingCount > 0
                  ? '<span class="rt-pill rt-pill-ai">' + s.pendingCount + " לבדיקה</span>"
                  : "") +
              "</div>" +
              '<div class="rt-stu-acts">' +
                (s.status === "submitted"
                  ? '<button type="button" class="btn btn-sm" data-toggle-stu="' + esc(s.cid) + '">' + (s.expanded ? "הסתר פירוט" : "פירוט תשובות") + "</button>"
                  : "") +
                (s.status === "submitted" && hasWrong && !R.ended
                  ? '<button type="button" class="btn btn-sm btn-accent" data-fix-cid="' + esc(s.cid) + '">תקן טעויות</button>'
                  : "") +
                (!R.ended
                  ? '<button type="button" class="btn btn-sm" data-retry-cid="' + esc(s.cid) + '">נסה שוב</button>'
                  : "") +
              "</div>" +
            "</div>" +
            detailHtml +
          "</div>";
        }).join("") + "</div>";

    /* Final summary table when ended */
    var finalTableHtml = "";
    if (R.ended) {
      finalTableHtml = '<section class="rt-panel" id="rtFinalSummary">' +
        '<div class="rt-panel-head"><h2>סיכום תוצאות המפגש</h2></div>' +
        '<div class="rt-table-wrap"><table class="rt-table"><thead><tr><th>שם תלמיד</th><th>סטטוס</th><th>ניסיון</th><th>ציון</th><th>טעויות</th><th>שאלות שגויות</th></tr></thead><tbody>' +
        stuList.map(function (s) {
          var wIdx = wrongIndicesFor(s, cur).map(function (x) { return "#" + (x + 1); }).join(", ") || "—";
          return "<tr><td><b>" + esc(s.name) + "</b></td><td>" + esc(statusBadgeHe(s)) + "</td><td>" + (s.attempt || 1) + "</td><td>" +
            (typeof s.score === "number" ? (s.score + "%") : "—") + "</td><td>" + (s.status === "submitted" ? s.mistakes : "—") + "</td><td dir='ltr'>" + esc(wIdx) + "</td></tr>";
        }).join("") +
        "</tbody></table></div></section>";
    }

    var connLabel = R.status === "open" ? "חדר פתוח ומחובר" : R.status === "lost" ? "החיבור נותק — מתחבר מחדש..." : "מתחבר לשרת...";

    return '<section class="rt-room-head">' +
        '<div class="rt-qr-col">' +
          '<button type="button" class="rt-qr-box" id="btnZoomQr" title="לחצו להגדלת ה-QR">' + qr + "</button>" +
          '<div class="rt-code-meta">' +
            '<span class="rt-code-lbl">קוד הצטרפות לכיתה</span>' +
            '<div class="rt-bigcode" id="hostRoomCode">' + esc(R.code) + "</div>" +
            '<span class="rt-join-url" id="hostJoinUrl">' + esc(url) + "</span>" +
          "</div>" +
        "</div>" +
        '<div class="rt-room-controls">' +
          '<div class="rt-room-stats">' +
            '<span class="rt-pill rt-pill-level">' + esc(connLabel) + "</span>" +
            '<span class="rt-pill">מחוברים: ' + activeCount + " / " + stuList.length + "</span>" +
            '<span class="rt-pill">הגישו: ' + submittedList.length + " / " + stuList.length + "</span>" +
            '<span class="rt-pill rt-pill-ai" id="hostRound">סבב ' + R.round + "</span>" +
          "</div>" +
          '<div class="rt-room-btns">' +
            '<button type="button" class="btn btn-sm btn-soft" id="btnZoomQr2">הגדל QR</button>' +
            '<button type="button" class="btn btn-sm ' + (R.translationOpen ? "btn-active" : "") + '" id="btnTranslationSettings" aria-expanded="' + (!!R.translationOpen) + '">הגדרות תרגום · ' + translationCount() + "/3 מותר</button>" +
            '<button type="button" class="btn btn-sm ' + (R.revealAnswers ? "btn-active" : "") + '" id="btnRevealAll">' + (R.revealAnswers ? "הסתר מפתח מהתלמידים" : "חשוף מפתח תשובות לתלמידים") + "</button>" +
            (!R.ended ? '<button type="button" class="btn btn-sm btn-accent" id="btnFixAll">תקנו טעויות לכולם</button>' : "") +
            (!R.ended ? '<button type="button" class="btn btn-sm" id="btnRetryAll">נסו שוב לכולם</button>' : "") +
            (!R.ended ? '<button type="button" class="btn btn-sm btn-primary" id="btnEndSession">סיום מפגש וסיכום</button>' : "") +
            '<button type="button" class="btn btn-sm" id="btnLeaveRoom">סגירת חדר</button>' +
          "</div>" +
        "</div>" +
      "</section>" +
      (R.translationOpen ? translationSettingsHtml() : "") +
      '<section class="rt-panel rt-current-text" id="hostCurrentText">' +
        '<div class="rt-current-row"><div>' +
          '<div class="rt-code-lbl">הטקסט הנוכחי · סבב ' + R.round + "</div>" +
          '<h2 lang="en" dir="ltr">' + esc(cur ? cur.title : "") + "</h2>" +
        "</div>" +
        '<div class="rt-bar-btns">' +
          (!R.ended ? '<button type="button" class="btn btn-accent" id="btnRoomSettings" aria-expanded="' + (!!R.editSettings) + '">' + IC.sliders + "<span>הגדרות וטקסט חדש</span></button>" : "") +
          '<button type="button" class="btn btn-primary" id="btnShowText">' + IC.board + "<span>הצג טקסט על הלוח</span></button>" +
        "</div></div>" +
        textChips(cur, R.roundSettings || H().getSettings()) +
        '<div class="rt-chip-slot" data-chip-slot></div>' +
        (!R.editSettings && !H().openChipName() ? H().getSharedStatus() : "") +
      "</section>" +
      (R.editSettings && !R.ended && !H().openChipName() ? H().roomSettingsHtml() : "") +
      finalTableHtml +
      '<section class="rt-panel">' +
        '<div class="rt-panel-head"><h2>סיכום כיתתי לפי שאלה</h2></div>' +
        qSumHtml +
      "</section>" +
      (R.history.length ? '<section class="rt-panel rt-history" id="rtPreviousRounds"><details id="rtHistoryDetails"' + (R.historyOpen ? " open" : "") + "><summary>סבבים קודמים (" + R.history.length + ")</summary>" +
        R.history.slice().reverse().map(function (h) {
          return '<div class="rt-history-round"><b>סבב ' + h.round + ' · <span dir="ltr">' + esc(h.title) + "</span> · " + esc(H().levelLabel(h.level)) + "</b>" +
          '<div class="rt-pills">' + (h.students.length ? h.students.map(function (s) {
            return '<span class="rt-pill">' + esc(s.name) + ": " + (typeof s.score === "number" ? s.score + "% · טעויות: " + s.mistakes : esc(s.status)) + "</span>";
          }).join("") : '<span class="rt-pill">לא הצטרפו תלמידים</span>') + "</div></div>";
        }).join("") + "</details></section>" : "") +
      '<section class="rt-panel">' +
        '<div class="rt-panel-head"><h2>לוח תלמידים חי (' + stuList.length + ")</h2></div>" +
        studentsHtml +
      "</section>" +
      '<div class="rt-modal-bg" id="qrModal"' + (R.qrZoomed ? "" : " hidden") + ">" +
        '<div class="rt-modal">' +
          '<div class="rt-code-lbl">סרקו עם הטלפון או הזינו קוד:</div>' +
          '<div class="rt-bigcode" style="font-size:52px;margin-top:6px">' + esc(R.code) + "</div>" +
          '<div class="rt-modal-qr">' + qr + "</div>" +
          '<div class="rt-join-url" style="margin-bottom:14px">' + esc(url) + "</div>" +
          '<button type="button" class="btn btn-primary" id="btnCloseQrModal">סגירה</button>' +
        "</div>" +
      "</div>";
  }

  function renderJoinScreen(prefillCode) {
    var esc = H().esc, IC = H().IC;
    var savedName = "";
    try { savedName = sessionStorage.getItem("englishia_rt_name") || ""; } catch (e) {}
    var codeVal = R.code || prefillCode || "";
    var nameVal = R.name || savedName;
    var statusText = "";
    if (R.status === "connecting" || (R.status === "online" && !R.joined)) statusText = "מתחבר לחדר הכיתה...";
    else if (R.status === "noroom") statusText = "החדר לא נמצא — בדקו שהקוד נכון ושהמורה פתח את החדר.";
    else if (R.status === "noconn") statusText = "לא ניתן להגיע לשרת כרגע — בודק שוב...";
    else if (R.status === "lost") statusText = "החיבור נותק — מתחבר מחדש...";

    return '<section class="rt-center-card">' +
      "<h1>הצטרפות לכיתה עם קוד</h1>" +
      "<p>הזינו את קוד החדר בן 5 הספרות שעל הלוח ואת השם שלכם כדי לקבל את הטקסט.</p>" +
      '<div class="rt-field" style="margin-bottom:12px">' +
        '<label for="inpJoinCode">קוד חדר (5 ספרות)</label>' +
        '<input type="text" id="inpJoinCode" inputmode="numeric" maxlength="6" dir="ltr" style="text-align:center;font-size:24px;font-weight:800;letter-spacing:4px" value="' + esc(codeVal) + '" placeholder="12345">' +
      "</div>" +
      '<div class="rt-field" style="margin-bottom:16px">' +
        '<label for="inpJoinName">השם שלך</label>' +
        '<input type="text" id="inpJoinName" maxlength="24" value="' + esc(nameVal) + '" placeholder="למשל: דניאל">' +
      "</div>" +
      (statusText ? '<div class="rt-status' + (R.status === "noroom" || R.status === "noconn" ? " is-error" : "") + '" style="margin:0 0 14px"><span>' + esc(statusText) + "</span></div>" : "") +
      '<button type="button" class="btn btn-primary btn-xl" id="btnJoinRoom">הצטרף לכיתה</button>' +
      '<div style="margin-top:12px;text-align:center"><button type="button" class="btn btn-sm" id="btnJoinBack">' + IC.back + "<span>חזרה לדף הראשי</span></button></div>" +
    "</section>";
  }

  function renderStudentRoom(cur, showHebrew) {
    var esc = H().esc, IC = H().IC, renderTappable = H().renderTappable;
    if (!cur) return '<div class="rt-status"><span>טוען את הטקסט מהמורה...</span></div>';

    var paragraphsHtml = (cur.paragraphs || []).map(function (p, i) {
      var sid = "p-" + i;
      return '<div class="rt-para-block">' +
        '<div class="rt-en-row">' +
          '<span class="rt-para-num">' + (i + 1) + "</span>" +
          '<p class="rt-en-para" lang="en" dir="ltr">' + renderTappable(p.en) + "</p>" +
          '<button type="button" class="rt-speak-btn" data-speak-id="' + sid + '" data-speak-text="' + esc(p.en) + '" title="הקראת הפסקה" aria-label="הקראת פסקה ' + (i + 1) + '">' + IC.volOn + "</button>" +
        "</div>" +
        (showHebrew && R.allowTranslate && p.he ? '<div class="rt-he-box" lang="he" dir="rtl">' + esc(p.he) + "</div>" : "") +
      "</div>";
    }).join("");

    var questionsHtml = (cur.questions || []).map(function (q, qi) {
      var qSid = "q-" + qi;
      var ans = R.answers[qi];
      var locked = R.submitted || R.ended || !!R.lockedGood[qi];
      var isFixTarget = Array.isArray(R.fixIndices) && R.fixIndices.indexOf(qi) >= 0;
      var stObj = R.qStates && R.qStates[qi];

      var itemCls = "rt-q-item";
      if (R.lockedGood[qi] || (R.submitted && stObj && stObj.status === "good")) itemCls += " is-locked-good";
      else if (isFixTarget) itemCls += " is-fix-needed";
      else if (R.submitted && stObj && (stObj.status === "bad" || stObj.status === "partial")) itemCls += " is-wrong-submitted";

      var badgeExtra = "";
      if (R.lockedGood[qi]) badgeExtra = " · נכון (נעול)";
      else if (isFixTarget) badgeExtra = " · לתיקון";
      else if (R.submitted && stObj) {
        badgeExtra = stObj.status === "good" ? " · נכון" : stObj.status === "bad" ? " · שגוי" : stObj.status === "partial" ? " · חלקי" : " · ממתין לבדיקה";
      }

      var body = "";
      if (q.type === "mc" && q.options && q.options.length) {
        body = '<ul class="rt-opts">' + q.options.map(function (opt, oi) {
          var letter = H().optionLetter(opt, oi);
          var cleanOpt = H().stripOptionPrefix(opt);
          var picked = ans === oi;
          var correct = H().isCorrectOption(opt, q.answer, oi);
          var cls = "rt-opt";
          if (R.submitted || R.lockedGood[qi]) {
            if (picked && correct) cls += " is-correct";
            else if (picked && !correct) cls += " is-wrong";
            else if (R.revealAnswers && correct) cls += " is-correct";
          } else if (picked) {
            cls += " is-selected";
          }
          return '<li class="' + cls + '">' +
            '<button type="button" class="rt-opt-pick" data-stu-mc-q="' + qi + '" data-stu-mc-opt="' + oi + '"' + (locked ? " disabled" : "") + ">" + letter + "</button>" +
            '<div class="rt-opt-text" lang="en" dir="ltr">' + renderTappable(cleanOpt) + "</div>" +
          "</li>";
        }).join("") + "</ul>";
      } else {
        var val = typeof ans === "string" ? ans : "";
        body = '<textarea class="rt-open-input" data-stu-open="' + qi + '" lang="en" dir="ltr" placeholder="Write your answer here..."' + (locked ? " disabled" : "") + ">" + esc(val) + "</textarea>";
      }

      var ansBlock = R.revealAnswers && (q.answer || q.answerHe)
        ? '<div class="rt-ans-box">' +
            (q.answer ? '<div class="rt-ans-en" lang="en" dir="ltr">' + esc(q.answer) + "</div>" : "") +
            (q.answerHe ? '<div class="rt-ans-he" lang="he" dir="rtl">' + esc(q.answerHe) + "</div>" : "") +
          "</div>"
        : "";

      return (q.type === "opinion" && (cur.level === "mod-c" || cur.level === "mod-g") && qi > 0 && cur.questions[qi - 1].type !== "opinion"
          ? '<h3 class="rt-section-title">חלק ב׳ · כתיבת דעה</h3>' : "") +
        '<div class="' + itemCls + '">' +
        '<div class="rt-q-meta">' +
          '<span class="rt-q-badge">שאלה ' + (qi + 1) + " · " + esc(H().questionLabel(q)) + badgeExtra + "</span>" +
        "</div>" +
        '<div class="rt-en-row">' +
          '<p class="rt-q-prompt" lang="en" dir="ltr">' + renderTappable(q.en) + "</p>" +
          '<button type="button" class="rt-speak-btn" data-speak-id="' + qSid + '" data-speak-text="' + esc(q.en) + '" title="הקראת השאלה">' + IC.volOn + "</button>" +
        "</div>" +
        (showHebrew && R.allowTranslate && q.he ? '<div class="rt-he-box" lang="he" dir="rtl">' + esc(q.he) + "</div>" : "") +
        body +
        ansBlock +
      "</div>";
    }).join("");

    return '<div class="rt-toolbar">' +
        '<div class="rt-pills">' +
          '<span class="rt-pill rt-pill-level">חדר ' + esc(R.code) + " · " + esc(R.name) + "</span>" +
          '<span class="rt-pill" id="studentRound">סבב ' + R.round + "</span>" +
          '<span class="rt-pill">ניסיון ' + R.attempt + "</span>" +
          (R.submitted && typeof R.score === "number" ? '<span class="rt-pill rt-pill-ai">ציון: ' + R.score + "% · טעויות: " + (R.mistakes || 0) + "</span>" : "") +
        "</div>" +
        '<div class="rt-bar-btns">' +
          (R.allowTranslate
            ? '<button type="button" class="btn ' + (showHebrew ? "btn-active" : "") + '" id="btnTranslateAll">' + IC.translate + "<span>" + (showHebrew ? "הסתר תרגום לעברית" : "תרגם הכל לעברית") + "</span></button>"
            : "") +
          '<button type="button" class="btn btn-sm" id="btnLeaveRoom">יציאה מהחדר</button>' +
        "</div>" +
      "</div>" +
      (R.banner ? '<div class="rt-status" id="rtStuBanner"><span>' + esc(R.banner) + "</span></div>" : "") +
      '<main class="rt-card" id="rtMain">' +
        '<p class="rt-tip-line">' + IC.info + "<span>" +
          (R.allowWordTranslate && R.allowPhraseTranslate ? "לחצו על כל מילה או סמנו כמה מילים ברצף להקראה ולתרגום לעברית." :
           R.allowWordTranslate ? "לחצו על מילה כדי לשמוע אותה ולראות את תרגומה." :
           R.allowPhraseTranslate ? "לחצו על מילה כדי לשמוע אותה, או סמנו כמה מילים ברצף לתרגום." :
           "לחצו על כל מילה כדי לשמוע את ההקראה שלה.") +
          "</span></p>" +
        '<div class="rt-title-block">' +
          '<div class="rt-en-row">' +
            '<h1 class="rt-en-title" lang="en" dir="ltr">' + renderTappable(cur.title) + "</h1>" +
            '<button type="button" class="rt-speak-btn" data-speak-id="title" data-speak-text="' + esc(cur.title) + '" title="הקראת הכותרת">' + IC.volOn + "</button>" +
          "</div>" +
          (showHebrew && R.allowTranslate && cur.titleHe ? '<div class="rt-he-box is-title" lang="he" dir="rtl">' + esc(cur.titleHe) + "</div>" : "") +
        "</div>" +
        paragraphsHtml +
      "</main>" +
      '<section class="rt-q-card" id="rtQuestions">' +
        '<div class="rt-q-head"><h2>שאלות להגשה</h2></div>' +
        questionsHtml +
        (!R.submitted && !R.ended
          ? '<div class="rt-submit-bar">' +
              '<span style="color:var(--ink-soft);font-size:14px">בדקו את התשובות שלכם ולחצו על הגשה למורה.</span>' +
              '<button type="button" class="btn btn-primary btn-xl" style="width:auto;min-width:180px" id="btnSubmit">' + (R.fixIndices ? "הגשה מחדש" : "הגשה") + "</button>" +
            "</div>"
          : "") +
      "</section>";
  }

  function wireRoomEvents() {
    var byId = function (id) { return document.getElementById(id); };

    if (byId("btnSetupBack")) byId("btnSetupBack").onclick = function () { H().cancelLoading(); H().closeChip(); H().setView("landing"); };
    document.querySelectorAll("[data-translation]").forEach(function (cb) {
      cb.onchange = function () {
        R[cb.getAttribute("data-translation")] = !!cb.checked;
        if (R.role === "host") hostBroadcastOpts();
        else H().render();
      };
    });
    if (byId("btnTranslationSettings")) byId("btnTranslationSettings").onclick = function () {
      R.translationOpen = !R.translationOpen;
      H().render();
    };
    if (byId("btnCloseTranslationSettings")) byId("btnCloseTranslationSettings").onclick = function () {
      R.translationOpen = false;
      H().render();
    };
    if (byId("btnOpenRoom")) byId("btnOpenRoom").onclick = H().openClassRoom;

    if (byId("btnRoomSettings")) byId("btnRoomSettings").onclick = function () {
      R.editSettings = !R.editSettings;
      H().closeChip();
      H().render();
      if (R.editSettings && byId("hostNewTextPanel")) byId("hostNewTextPanel").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    if (byId("btnCloseRoomSettings")) byId("btnCloseRoomSettings").onclick = function () {
      if (H().isLoading()) { H().cancelLoading(); }
      R.editSettings = false;
      H().render();
    };
    if (byId("btnShowText")) byId("btnShowText").onclick = function () {
      H().clearInteraction(false);
      R.showText = !R.showText;
      R.qrZoomed = false;
      H().closeChip();
      H().render();
      window.scrollTo(0, 0);
    };
    if (byId("rtHistoryDetails")) byId("rtHistoryDetails").ontoggle = function (e) {
      if (e.target.isConnected) R.historyOpen = e.target.open;
    };

    if (byId("btnZoomQr")) byId("btnZoomQr").onclick = function () { R.qrZoomed = true; H().render(); };
    if (byId("btnZoomQr2")) byId("btnZoomQr2").onclick = function () { R.qrZoomed = true; H().render(); };
    if (byId("btnCloseQrModal")) byId("btnCloseQrModal").onclick = function () { R.qrZoomed = false; H().render(); };
    if (byId("qrModal")) byId("qrModal").onclick = function (e) { if (e.target === byId("qrModal")) { R.qrZoomed = false; H().render(); } };

    if (byId("btnRevealAll")) byId("btnRevealAll").onclick = function () {
      R.revealAnswers = !R.revealAnswers;
      hostBroadcastOpts();
    };
    if (byId("btnFixAll")) byId("btnFixAll").onclick = hostFixAll;
    if (byId("btnRetryAll")) byId("btnRetryAll").onclick = hostRetryAll;
    if (byId("btnEndSession")) byId("btnEndSession").onclick = function () {
      H().cancelLoading();
      R.editSettings = false;
      H().closeChip();
      R.ended = true;
      hostBroadcastOpts();
    };
    if (byId("btnLeaveRoom")) byId("btnLeaveRoom").onclick = function () {
      H().cancelLoading();
      H().closeChip();
      closeConnection();
      H().closeSettings();
      H().setView("landing");
    };

    if (byId("btnJoinBack")) byId("btnJoinBack").onclick = function () {
      closeConnection();
      H().setView("landing");
    };
    if (byId("btnJoinRoom")) byId("btnJoinRoom").onclick = function () {
      var code = (byId("inpJoinCode") && byId("inpJoinCode").value) || "";
      var name = (byId("inpJoinName") && byId("inpJoinName").value) || "";
      startStudentJoin(code, name);
    };

    if (byId("btnSubmit")) byId("btnSubmit").onclick = studentSubmit;

    /* Delegate host & student dynamic buttons */
    document.querySelectorAll("[data-toggle-stu]").forEach(function (b) {
      b.onclick = function () {
        var cid = b.getAttribute("data-toggle-stu");
        if (R.students[cid]) { R.students[cid].expanded = !R.students[cid].expanded; H().render(); }
      };
    });
    document.querySelectorAll("[data-fix-cid]").forEach(function (b) {
      b.onclick = function () { hostSendFix(b.getAttribute("data-fix-cid")); };
    });
    document.querySelectorAll("[data-retry-cid]").forEach(function (b) {
      b.onclick = function () { hostSendRetry(b.getAttribute("data-retry-cid")); };
    });
    document.querySelectorAll("[data-grade-cid]").forEach(function (b) {
      b.onclick = function () {
        hostGradeOpen(b.getAttribute("data-grade-cid"), parseInt(b.getAttribute("data-grade-q"), 10), b.getAttribute("data-grade-val"));
      };
    });
    document.querySelectorAll("[data-stu-mc-q]").forEach(function (b) {
      b.onclick = function () {
        var qi = parseInt(b.getAttribute("data-stu-mc-q"), 10);
        var oi = parseInt(b.getAttribute("data-stu-mc-opt"), 10);
        if (R.submitted || R.ended || R.lockedGood[qi]) return;
        R.answers[qi] = oi;
        studentReportProgress();
        H().render();
      };
    });
    document.querySelectorAll("[data-stu-open]").forEach(function (ta) {
      ta.oninput = function () {
        var qi = parseInt(ta.getAttribute("data-stu-open"), 10);
        if (R.submitted || R.ended || R.lockedGood[qi]) return;
        R.answers[qi] = ta.value;
        studentReportProgress();
      };
    });
  }

  global.RTRoom = {
    state: R,
    closeConnection: closeConnection,
    startHostRoom: startHostRoom,
    startStudentJoin: startStudentJoin,
    renderHostSetup: renderHostSetup,
    renderHostRoom: renderHostRoom,
    renderJoinScreen: renderJoinScreen,
    renderStudentRoom: renderStudentRoom,
    wireRoomEvents: wireRoomEvents,
    pushNewText: pushNewText,
    renderProjectionBar: renderProjectionBar,
    updateProjectionBar: updateProjectionBar,
    qrModalHtml: qrModalHtml
  };
})(window);
