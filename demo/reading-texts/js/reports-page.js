/* Reading Texts · הדוחות שלי · Demo v1.1.6 */
(function (global) {
  "use strict";
  var cache = [];
  var openId = "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function fmt(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso || "";
    return d.toLocaleString("he-IL");
  }
  function titlesOf(r) {
    if (r.titles && r.titles.length) return r.titles.filter(Boolean).join(" · ");
    return (r.rounds || []).map(function (x) { return x.title || ""; }).filter(Boolean).join(" · ");
  }
  function filtered() {
    var q = (document.getElementById("rtReportSearch").value || "").trim().toLowerCase();
    var from = document.getElementById("rtReportFrom").value;
    var to = document.getElementById("rtReportTo").value;
    return cache.filter(function (r) {
      var day = String(r.savedAt || "").slice(0, 10);
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (!q) return true;
      var hay = [r.className, r.room, titlesOf(r), fmt(r.savedAt)].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }
  function renderList() {
    var box = document.getElementById("rtReportsList");
    var list = filtered();
    if (!list.length) {
      box.innerHTML = "<p>אין דוחות שמורים.</p>";
      return;
    }
    box.innerHTML = list.map(function (r) {
      return '<article class="rt-report-card" data-id="' + esc(r.id) + '">'
        + "<h2>" + esc(r.className || "ללא שם כיתה") + "</h2>"
        + "<p>נשמר: " + esc(fmt(r.savedAt)) + " · קוד חדר: " + esc(r.room || "") + "</p>"
        + "<p>טקסטים: " + esc(titlesOf(r) || "—") + (r.pendingCloud || !r.cloud ? " · שמור במכשיר" : "") + "</p>"
        + '<div class="rt-report-actions rt-no-print">'
        + '<label>שם כיתה <input data-class="' + esc(r.id) + '" value="' + esc(r.className || "") + '"></label>'
        + '<button type="button" class="btn btn-sm" data-save-class="' + esc(r.id) + '">שמירת שם כיתה</button>'
        + '<button type="button" class="btn btn-sm btn-primary" data-open="' + esc(r.id) + '">פתיחת הדוח</button>'
        + '<button type="button" class="btn btn-sm" data-csv="' + esc(r.id) + '">ייצוא לאקסל</button>'
        + '<button type="button" class="btn btn-sm" data-pdf="' + esc(r.id) + '">הדפסה או שמירה כקובץ</button>'
        + '<button type="button" class="btn btn-sm" data-del="' + esc(r.id) + '">מחיקה</button>'
        + "</div></article>";
    }).join("");
  }
  function verdict(v) { return global.RTReports.verdictLabel(v); }
  function answersHtml(answers) {
    return (answers || []).map(function (a) {
      return "<p>שאלה " + esc(a.n) + ": <span class=\"rt-en\">" + esc(a.question) + "</span><br>"
        + "תשובה: <span class=\"rt-en\">" + esc(a.answer || "לא נענתה") + "</span> · "
        + esc(verdict(a.verdict)) + (a.source ? " · " + esc(a.source) : "") + "</p>";
    }).join("");
  }
  function renderReport(report) {
    var view = document.getElementById("rtReportView");
    document.getElementById("rtReportsList").hidden = true;
    view.hidden = false;
    var html = '<p class="rt-no-print"><button type="button" class="btn" id="btnBackReports">חזרה לרשימת הדוחות</button></p>';
    html += "<h2>" + esc(report.className || "ללא שם כיתה") + "</h2>";
    html += "<p>נשמר: " + esc(fmt(report.savedAt)) + " · קוד חדר: " + esc(report.room || "") + "</p>";
    html += '<div class="rt-report-actions rt-no-print"><button type="button" class="btn" id="btnViewCsv">ייצוא לאקסל</button><button type="button" class="btn" id="btnViewPdf">הדפסה או שמירה כקובץ</button></div>';
    (report.rounds || []).forEach(function (round) {
      var st = round.settings || {};
      html += "<section><h3>סבב " + esc(round.round) + ": <span class=\"rt-en\">" + esc(round.title || "") + "</span></h3>";
      html += "<p>רמה: " + esc(st.level || "—") + " · דקדוק: " + esc(st.grammar || "—") + " · סוג שאלות: " + esc(st.qType || "—") + " · ציון כיתה: " + esc(round.classScore == null ? "—" : round.classScore) + "</p>";
      if (round.extraTitles && round.extraTitles.length) html += "<p>טקסטים נוספים: <span class=\"rt-en\">" + esc(round.extraTitles.join(", ")) + "</span></p>";
      html += "<h4>סיכום לפי שאלה</h4>";
      (round.summary || []).forEach(function (s) {
        html += '<p><button type="button" class="btn btn-sm" data-drill="' + esc(round.round) + "-" + esc(s.n) + '">שאלה ' + esc(s.n) + "</button> נכון: " + esc(s.good) + " · שגוי: " + esc(s.bad) + " · ממתין: " + esc(s.pending) + "</p>";
        html += '<div class="rt-drill" id="drill-' + esc(round.round) + "-" + esc(s.n) + '" hidden></div>';
      });
      (round.students || []).forEach(function (stu, i) {
        html += '<div class="rt-stu"><button type="button" data-stu="' + esc(round.round) + "-" + i + '">' + esc(stu.name || "תלמיד") + (stu.assignmentCancelled ? " · שיבוץ בוטל" : "") + " · ציון: " + esc(stu.score == null ? "—" : stu.score) + (stu.teacherScore == null ? "" : " · ציון מורה: " + esc(stu.teacherScore)) + "</button>";
        html += '<div class="rt-ans" id="stu-' + esc(round.round) + "-" + i + '" hidden>' + answersHtml(stu.answers);
        (stu.extras || []).forEach(function (ex) {
          html += "<h4>טקסט נוסף: <span class=\"rt-en\">" + esc(ex.title || "") + "</span> · ציון: " + esc(ex.score == null ? "—" : ex.score) + "</h4>" + answersHtml(ex.answers);
        });
        html += "</div></div>";
      });
      html += "</section>";
    });
    if (report.removedStudents && report.removedStudents.length) {
      html += '<section id="rtRemovedStudents"><h3>תלמידים שהוסרו</h3><ul>';
      report.removedStudents.forEach(function (stu) {
        html += "<li>" + esc(stu.name) + " · הוסר · " + esc(fmt(stu.removedAt)) + (stu.round ? " · סבב " + esc(stu.round) : "") + (stu.blocked ? " · הצטרפות חוזרת חסומה" : "") + "</li>";
      });
      html += "</ul></section>";
    }
    if (report.events && report.events.length) {
      html += "<h3>היסטוריית תיקונים וניסיונות</h3><ul>";
      report.events.forEach(function (ev) {
        html += "<li>" + esc(fmt(ev.at)) + " · " + esc(ev.kind === "fix" ? "בקשת תיקון" : ev.kind === "retry" ? "ניסיון נוסף" : (ev.kind === "assignment-added" ? "נוסף שיבוץ" : ev.kind === "assignment-cancelled" ? "שיבוץ בוטל" : (ev.kind || ""))) + " · " + esc(ev.name || "") + (ev.round ? " · סבב " + esc(ev.round) : "") + "</li>";
      });
      html += "</ul>";
    }
    if (report.writingHelp) {
      var helpHtml = '<section id="rtWritingHelpReport"><h3>עזרה בכתיבה</h3><p>הגדרת הכיתה בסיום: ' + (report.writingHelp.available ? "העזרה הייתה זמינה" : "העזרה לא הייתה זמינה") + "</p><ul>";
      (report.rounds || []).forEach(function (round) {
        (round.students || []).forEach(function (stu) {
          if (!stu.writingHelp || stu.assignedToRound === false) return;
          var w = stu.writingHelp;
          var text = w.available ? "העזרה הייתה זמינה" : (w.everAvailable ? "העזרה הייתה זמינה בחלק מהזמן" : "העזרה לא הייתה זמינה");
          helpHtml += "<li>סבב " + esc(round.round) + " · " + esc(stu.name) + " · " + text + (w.used ? " · התלמיד פתח את העזרה" : "") + "</li>";
        });
      });
      html += helpHtml + "</ul></section>";
    }
    view.innerHTML = html;
    view._report = report;
    document.getElementById("btnBackReports").onclick = function () {
      view.hidden = true;
      document.getElementById("rtReportsList").hidden = false;
      openId = "";
    };
    document.getElementById("btnViewCsv").onclick = function () { exportCsv(report); };
    document.getElementById("btnViewPdf").onclick = function () { window.print(); };
    view.querySelectorAll("[data-stu]").forEach(function (btn) {
      btn.onclick = function () {
        var box = document.getElementById("stu-" + btn.getAttribute("data-stu"));
        if (box) box.hidden = !box.hidden;
      };
    });
    view.querySelectorAll("[data-drill]").forEach(function (btn) {
      btn.onclick = function () {
        var key = btn.getAttribute("data-drill");
        var box = document.getElementById("drill-" + key);
        if (!box) return;
        if (!box.hidden) { box.hidden = true; return; }
        var parts = key.split("-");
        var roundNo = Number(parts[0]);
        var qn = Number(parts[1]);
        var round = (report.rounds || []).filter(function (r) { return r.round === roundNo; })[0];
        var lines = [];
        ((round && round.students) || []).forEach(function (stu) {
          var a = (stu.answers || []).filter(function (x) { return x.n === qn; })[0];
          if (!a) return;
          lines.push("<p>" + esc(stu.name) + ": <span class=\"rt-en\">" + esc(a.answer || "לא נענתה") + "</span> · " + esc(verdict(a.verdict)) + (a.source ? " · " + esc(a.source) : "") + "</p>");
        });
        box.innerHTML = lines.join("") || "<p>אין תשובות.</p>";
        box.hidden = false;
      };
    });
  }
  function exportCsv(report) {
    global.RTReports.download("reading-report-" + (report.room || "room") + ".csv", global.RTReports.toCsv(report), "text/csv;charset=utf-8");
  }
  function refresh() {
    var note = document.getElementById("rtReportsLoginNote");
    var signed = !!(global.RTReports.user && global.RTReports.user());
    note.textContent = signed ? "הדוחות נשמרים בחשבון שלך." : "כדי לשמור דוחות בחשבון צריך להתחבר. דוחות שנשמרו במכשיר מוצגים כאן, ויועברו לחשבון אחרי ההתחברות.";
    var start = signed ? global.RTReports.syncPending() : Promise.resolve(0);
    return start.then(function () { return global.RTReports.listReports(); }).then(function (res) {
      cache = res.list || [];
      renderList();
      if (openId) return global.RTReports.getReport(openId).then(function (rep) { if (rep) renderReport(rep); });
    });
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var open = t.getAttribute("data-open");
    var csv = t.getAttribute("data-csv");
    var pdf = t.getAttribute("data-pdf");
    var del = t.getAttribute("data-del");
    var saveClass = t.getAttribute("data-save-class");
    if (open) {
      openId = open;
      global.RTReports.getReport(open).then(function (rep) { if (rep) renderReport(rep); });
    }
    if (csv || pdf) {
      global.RTReports.getReport(csv || pdf).then(function (rep) {
        if (!rep) return;
        if (csv) exportCsv(rep);
        else { renderReport(rep); setTimeout(function () { window.print(); }, 50); }
      });
    }
    if (del && confirm("למחוק את הדוח?")) {
      global.RTReports.removeReport(del).then(refresh);
    }
    if (saveClass) {
      var input = document.querySelector('[data-class="' + saveClass + '"]');
      global.RTReports.updateClassName(saveClass, input ? input.value.trim() : "").then(refresh);
    }
  });
  ["rtReportSearch", "rtReportFrom", "rtReportTo"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", renderList);
  });
  global.RTReportsPage = { refresh: refresh };
  refresh();
})(window);
