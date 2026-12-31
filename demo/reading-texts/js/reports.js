
/* Reading Texts · הדוחות שלי · Demo v1.1.6 */
(function (global) {
  "use strict";
  var LOCAL_KEY = "englishia_rt_reports_v1";
  var INDEX_ID = "reading-reports-index";
  var CHUNK = 240000;
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";

  function auth() { return global.EnglishiaAuth || null; }
  function user() {
    var a = auth();
    return a && a.user ? a.user : null;
  }
  function readLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]") || []; }
    catch (e) { return []; }
  }
  function writeLocal(list) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  }
  function upsertLocal(report) {
    var list = readLocal().filter(function (r) { return r.id !== report.id; });
    list.push(report);
    writeLocal(list);
    return report;
  }

  function fs() {
    if (global.__rtFs) return Promise.resolve(global.__rtFs);
    return import(SDK + "firebase-app.js").then(function (appMod) {
      var apps = appMod.getApps();
      if (!apps.length) throw new Error("no firebase app");
      return import(SDK + "firebase-firestore.js").then(function (F) {
        global.__rtFs = { app: apps[0], F: F, db: F.getFirestore(apps[0]) };
        return global.__rtFs;
      });
    });
  }

  function docRef(fsx, uid, id) {
    return fsx.F.doc(fsx.db, "users", uid, "progress", id);
  }

  function writeDoc(fsx, uid, id, data) {
    var json = JSON.stringify(data);
    if (json.length > 300000) return Promise.reject(new Error("too big"));
    return fsx.F.setDoc(docRef(fsx, uid, id), {
      json: json,
      updatedAt: fsx.F.serverTimestamp(),
      by: uid
    });
  }
  function readDoc(fsx, uid, id) {
    return fsx.F.getDoc(docRef(fsx, uid, id)).then(function (s) {
      if (!s.exists()) return null;
      try { return JSON.parse(s.data().json); } catch (e) { return null; }
    });
  }
  function deleteDoc(fsx, uid, id) {
    return fsx.F.deleteDoc(docRef(fsx, uid, id));
  }

  function splitReport(report) {
    var json = JSON.stringify(report);
    if (json.length <= CHUNK) return [report];
    var parts = [];
    var rounds = report.rounds || [];
    var base = Object.assign({}, report, { rounds: [] });
    var current = Object.assign({}, base, { rounds: [], part: 0 });
    rounds.forEach(function (round) {
      var trial = Object.assign({}, current, { rounds: current.rounds.concat([round]) });
      if (JSON.stringify(trial).length > CHUNK && current.rounds.length) {
        parts.push(current);
        current = Object.assign({}, base, { rounds: [round], part: parts.length });
      } else {
        current = trial;
      }
    });
    parts.push(current);
    if (parts.length === 1 && JSON.stringify(parts[0]).length > CHUNK) {
      var raw = JSON.stringify(report);
      parts = [];
      for (var i = 0; i < raw.length; i += CHUNK) {
        parts.push({ id: report.id, slice: raw.slice(i, i + CHUNK), part: parts.length, sliced: true });
      }
    }
    return parts.map(function (p, i) {
      p.part = i;
      p.parts = parts.length;
      return p;
    });
  }

  function joinParts(parts) {
    if (!parts.length) return null;
    if (parts[0].sliced) {
      var raw = parts.sort(function (a, b) { return a.part - b.part; }).map(function (p) { return p.slice; }).join("");
      return JSON.parse(raw);
    }
    var first = parts.slice().sort(function (a, b) { return a.part - b.part; })[0];
    var rounds = [];
    parts.slice().sort(function (a, b) { return a.part - b.part; }).forEach(function (p) {
      rounds = rounds.concat(p.rounds || []);
    });
    var out = Object.assign({}, first, { rounds: rounds });
    delete out.part;
    delete out.parts;
    return out;
  }

  function metaOf(report) {
    return {
      id: report.id,
      savedAt: report.savedAt,
      room: report.room || "",
      className: report.className || "",
      titles: (report.rounds || []).map(function (r) { return r.title || ""; }),
      parts: report.cloudParts || 1,
      pending: !!report.pendingCloud
    };
  }

  function saveCloud(report) {
    var u = user();
    if (!u || !u.uid) return Promise.resolve({ cloud: false, reason: "login" });
    return fs().then(function (fsx) {
      var parts = splitReport(report);
      var chain = Promise.resolve();
      parts.forEach(function (part, i) {
        chain = chain.then(function () {
          return writeDoc(fsx, u.uid, "reading-report-" + report.id + "-p" + i, part);
        });
      });
      return chain.then(function () {
        return readDoc(fsx, u.uid, INDEX_ID);
      }).then(function (index) {
        index = index && index.items ? index : { items: [] };
        var meta = metaOf(report);
        meta.parts = parts.length;
        meta.pending = false;
        index.items = (index.items || []).filter(function (it) { return it.id !== report.id; });
        index.items.push(meta);
        return writeDoc(fsx, u.uid, INDEX_ID, index);
      }).then(function () {
        report.cloudParts = parts.length;
        report.pendingCloud = false;
        report.cloud = true;
        upsertLocal(report);
        return { cloud: true };
      });
    }).catch(function (e) {
      report.pendingCloud = true;
      upsertLocal(report);
      return { cloud: false, reason: String(e && e.message || e) };
    });
  }

  function saveReport(report) {
    report.savedAt = report.savedAt || new Date().toISOString();
    report.pendingCloud = !user();
    upsertLocal(report);
    if (!user()) return Promise.resolve({ cloud: false, reason: "login", local: true });
    return saveCloud(report).then(function (res) {
      res.local = true;
      return res;
    });
  }

  function syncPending() {
    if (!user()) return Promise.resolve(0);
    var pending = readLocal().filter(function (r) { return r.pendingCloud || !r.cloud; });
    var n = 0;
    return pending.reduce(function (chain, report) {
      return chain.then(function () {
        return saveCloud(report).then(function (res) { if (res.cloud) n++; });
      });
    }, Promise.resolve()).then(function () { return n; });
  }

  function loadCloudList() {
    var u = user();
    if (!u) return Promise.resolve(null);
    return fs().then(function (fsx) {
      return readDoc(fsx, u.uid, INDEX_ID);
    }).then(function (index) {
      return index && index.items ? index.items : [];
    }).catch(function () { return null; });
  }

  function loadCloudReport(meta) {
    var u = user();
    if (!u) return Promise.resolve(null);
    return fs().then(function (fsx) {
      var jobs = [];
      var parts = meta.parts || 1;
      for (var i = 0; i < parts; i++) jobs.push(readDoc(fsx, u.uid, "reading-report-" + meta.id + "-p" + i));
      return Promise.all(jobs);
    }).then(function (parts) {
      return joinParts(parts.filter(Boolean));
    });
  }

  function listReports() {
    var local = readLocal();
    return loadCloudList().then(function (cloud) {
      var map = {};
      local.forEach(function (r) { map[r.id] = r; });
      var metas = cloud || local.map(metaOf);
      (cloud || []).forEach(function (m) {
        if (!map[m.id]) map[m.id] = Object.assign({ rounds: [] }, m, { cloudOnly: true });
        else {
          map[m.id].className = m.className || map[m.id].className || "";
          map[m.id].cloudParts = m.parts;
        }
      });
      var list = Object.keys(map).map(function (id) { return map[id]; });
      list.sort(function (a, b) { return String(b.savedAt).localeCompare(String(a.savedAt)); });
      return { list: list, cloud: !!cloud, signedIn: !!user() };
    });
  }

  function getReport(id) {
    var local = readLocal().filter(function (r) { return r.id === id; })[0];
    if (local && local.rounds && local.rounds.length) return Promise.resolve(local);
    return loadCloudList().then(function (items) {
      var meta = (items || []).filter(function (m) { return m.id === id; })[0];
      if (!meta) return local || null;
      return loadCloudReport(meta);
    });
  }

  function updateClassName(id, className) {
    var list = readLocal();
    list.forEach(function (r) { if (r.id === id) r.className = className; });
    writeLocal(list);
    var u = user();
    if (!u) return Promise.resolve(false);
    return fs().then(function (fsx) {
      return readDoc(fsx, u.uid, INDEX_ID).then(function (index) {
        index = index && index.items ? index : { items: [] };
        index.items.forEach(function (it) { if (it.id === id) it.className = className; });
        return writeDoc(fsx, u.uid, INDEX_ID, index);
      });
    }).then(function () { return true; }).catch(function () { return false; });
  }

  function removeReport(id) {
    writeLocal(readLocal().filter(function (r) { return r.id !== id; }));
    var u = user();
    if (!u) return Promise.resolve(true);
    return fs().then(function (fsx) {
      return readDoc(fsx, u.uid, INDEX_ID).then(function (index) {
        index = index && index.items ? index : { items: [] };
        var meta = index.items.filter(function (it) { return it.id === id; })[0];
        index.items = index.items.filter(function (it) { return it.id !== id; });
        var jobs = [writeDoc(fsx, u.uid, INDEX_ID, index)];
        var parts = meta ? (meta.parts || 1) : 1;
        for (var i = 0; i < parts; i++) jobs.push(deleteDoc(fsx, u.uid, "reading-report-" + id + "-p" + i));
        return Promise.all(jobs);
      });
    }).then(function () { return true; }).catch(function () { return false; });
  }

  function verdictLabel(v) {
    return v === "good" ? "נכון" : v === "partial" ? "חלקי" : v === "bad" ? "שגוי" : "ממתין לבדיקה";
  }

  function csvEscape(v) {
    var s = String(v == null ? "" : v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function toCsv(report) {
    var rows = [["תאריך", "קוד חדר", "שם כיתה", "סבב", "טקסט", "תלמיד", "שאלה", "סוג", "תשובה", "הערכה", "מקור ההערכה", "ציון", "ציון מורה", "שיבוץ"]];
    (report.rounds || []).forEach(function (round) {
      (round.students || []).forEach(function (s) {
        (s.answers || []).forEach(function (a) {
          rows.push([
            report.savedAt, report.room, report.className || "", round.round, round.title || "",
            s.name, a.n, a.type, a.answer, verdictLabel(a.verdict), a.source || "",
            s.score == null ? "" : s.score, s.teacherScore == null ? "" : s.teacherScore,
            s.assignmentCancelled ? "שיבוץ בוטל" : ""
          ]);
        });
        (s.extras || []).forEach(function (ex) {
          (ex.answers || []).forEach(function (a) {
            rows.push([
              report.savedAt, report.room, report.className || "", round.round, ex.title || "",
              s.name, a.n, a.type, a.answer, verdictLabel(a.verdict), a.source || "",
              ex.score == null ? "" : ex.score, "",
            s.assignmentCancelled ? "שיבוץ בוטל" : ""
            ]);
          });
        });
      });
    });
    (report.removedStudents || []).forEach(function (stu) {
      rows.push([report.savedAt, report.room, report.className || "", stu.round || "", "", stu.name, "", "", "", "הוסר", "", "", ""]);
    });
    return "﻿" + rows.map(function (r) { return r.map(csvEscape).join(","); }).join("\r\n");
  }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }


  function refreshStatus() {
    if (global.RTTeacher && global.RTTeacher.changed) global.RTTeacher.changed();
  }

  function saveFromRoom(auto) {
    if (!global.RTRoom || !global.RTRoom.buildReport) return Promise.resolve(null);
    var report = global.RTRoom.buildReport();
    global.RTReports.lastStatus = auto ? "שומר בסיום..." : "שומר...";
    refreshStatus();
    return saveReport(report).then(function (res) {
      if (res.cloud) global.RTReports.lastStatus = "הדוח נשמר בדוחות שלי.";
      else if (res.reason === "login") {
        global.RTReports.lastStatus = "הדוח נשמר במכשיר. יש להתחבר כדי לשמור אותו בדוחות שלי.";
        if (!auto && auth() && auth().openLogin) auth().openLogin();
      } else global.RTReports.lastStatus = "הדוח נשמר במכשיר. השמירה בענן לא הצליחה.";
      refreshStatus();
      return res;
    });
  }

  global.RTReports = {
    saveReport: saveReport,
    syncPending: syncPending,
    listReports: listReports,
    getReport: getReport,
    updateClassName: updateClassName,
    removeReport: removeReport,
    toCsv: toCsv,
    download: download,
    user: user,
    verdictLabel: verdictLabel,
    readLocal: readLocal,
    saveFromRoom: saveFromRoom,
    lastStatus: ""
  };
})(window);
