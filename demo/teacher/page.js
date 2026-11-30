(function () {
  var T = window.EnglishiaTeacher, A = window.EnglishiaAuth;
  var $ = function (id) { return document.getElementById(id); };
  var currentGroup = null;
  var roster = [];
  var groups = [];
  var cardsByUid = {};
  var approvedTeachers = [];
  var coFilter = "";
  var directory = [];
  var studentFilter = "";
  var groupFilter = "all";
  var teacherUids = {};
  var managerUids = {};

  function say(t, ok) { var m = $("msg"); m.textContent = t || ""; m.className = ok ? "ok" : (t ? "bad" : ""); }
  function fail(e, fallback) { say((T && T.errHeb && T.errHeb(e)) || (e && e.heb) || fallback); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function rankTxt(s) {
    if (s.customName) return esc(s.customName);
    if (s.rankLabel) return esc(s.rankLabel);
    if (s.total != null) return "ניקוד " + s.total;
    return "אין דירוג עדיין";
  }
  function iOwn(g) { return !!(T && T.isGroupOwner && T.isGroupOwner(g)); }
  function iCanManage(g) { return !!(T && T.canManageGroup && T.canManageGroup(g)); }
  function showTab(name) {
    $("tab-students").classList.toggle("hidden", name !== "students");
    $("tab-groups").classList.toggle("hidden", name !== "groups");
    $("tab-group").classList.toggle("hidden", name !== "group");
    if ($("tab-reports")) $("tab-reports").classList.toggle("hidden", name !== "reports" && name !== "report");
    $("tab-students-btn").setAttribute("aria-selected", name === "students" ? "true" : "false");
    $("tab-groups-btn").setAttribute("aria-selected", (name === "groups" || name === "group") ? "true" : "false");
    if ($("tab-reports-btn")) $("tab-reports-btn").setAttribute("aria-selected", (name === "reports" || name === "report") ? "true" : "false");
    if (name === "reports") renderReports();
  }
  function groupsOf(uid) {
    return groups.filter(function (g) {
      return (g.memberUids || []).indexOf(uid) !== -1 || (g.coTeacherUids || []).indexOf(uid) !== -1;
    });
  }
  function roleOf(uid) {
    if (managerUids[uid]) return { key: "manager", label: "מנהל" };
    if (teacherUids[uid]) return { key: "teacher", label: "מורה" };
    return { key: "student", label: "תלמיד" };
  }
  function rankLine(s) {
    return (s.customName || s.rankLabel || ("ניקוד " + (s.total || 0))) + " · " + String(s.total || 0);
  }
  function visibleRoster() {
    if (groupFilter === "all" || !groupFilter) return roster.slice();
    var g = groups.filter(function (x) { return x.id === groupFilter; })[0];
    if (!g) return [];
    var ids = (g.memberUids || []).slice();
    (g.coTeacherUids || []).forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); });
    return ids.map(function (uid) { return cardsByUid[uid] || { uid: uid }; });
  }
  function renderGroupFilter() {
    var box = $("group-filter");
    if (!box) return;
    box.innerHTML = "";
    function addChip(id, label) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-pressed", groupFilter === id ? "true" : "false");
      b.setAttribute("data-filter", id);
      b.textContent = label;
      b.onclick = function () { groupFilter = id; renderGroupFilter(); renderStudents(); };
      box.appendChild(b);
    }
    addChip("all", "כל הקבוצות");
    groups.forEach(function (g) { addChip(g.id, g.name); });
    if (groupFilter !== "all" && !groups.filter(function (g) { return g.id === groupFilter; }).length) {
      groupFilter = "all";
      box.querySelector('[data-filter="all"]').setAttribute("aria-pressed", "true");
    }
  }
  function bindRemove(box) {
    box.querySelectorAll("[data-rem]").forEach(function (b) {
      b.onclick = function () {
        var uid = b.getAttribute("data-rem");
        var s = cardsByUid[uid] || {};
        var onlyGroup = groupFilter !== "all" ? groupFilter : "";
        var who = s.displayName || s.username || "התלמיד/ה";
        var msg = onlyGroup
          ? "להוציא את " + who + " מהקבוצה הזו?"
          : "להוציא את " + who + " מהתלמידים שלכם?";
        if (!confirm(msg)) return;
        T.removeStudent(uid, onlyGroup || undefined).then(refresh).then(function () {
          say(onlyGroup ? "הוצא/ה מהקבוצה." : "התלמיד/ה הוצא/ה מהרשימה.", true);
        }).catch(function (e) { fail(e, "ההוצאה נכשלה."); });
      };
    });
  }
  function removeBtn(uid) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn bad";
    btn.setAttribute("data-rem", uid);
    btn.textContent = groupFilter !== "all" ? "הוצאה מהקבוצה" : "הוצאה מהתלמידים";
    return btn;
  }
  function studentRow(s) {
    var el = document.createElement("tr");
    var role = roleOf(s.uid);
    var gnames = groupsOf(s.uid).map(function (g) { return g.name; }).join(", ") || "אין קבוצה";
    el.innerHTML = "<td><b></b></td><td class='muted'></td><td></td><td></td><td></td><td></td>";
    el.querySelector("b").textContent = s.displayName || s.username || s.uid;
    el.querySelector(".muted").textContent = s.username || "";
    el.children[2].textContent = rankLine(s);
    el.children[3].textContent = gnames;
    var roleEl = document.createElement("span");
    roleEl.className = "role " + role.key;
    roleEl.textContent = role.label;
    el.children[4].appendChild(roleEl);
    el.children[5].appendChild(removeBtn(s.uid));
    return el;
  }
  function studentCard(s) {
    var role = roleOf(s.uid);
    var gs = groupsOf(s.uid);
    var card = document.createElement("div");
    card.className = "stu-card";
    var top = document.createElement("div");
    top.className = "stu-top";
    var who = document.createElement("div");
    var b = document.createElement("b");
    b.textContent = s.displayName || s.username || s.uid;
    var un = document.createElement("div");
    un.className = "muted";
    un.textContent = s.username || "";
    who.appendChild(b);
    who.appendChild(un);
    top.appendChild(who);
    top.appendChild(removeBtn(s.uid));
    var meta = document.createElement("div");
    meta.className = "stu-meta";
    var r = document.createElement("div");
    r.textContent = rankLine(s);
    var g = document.createElement("div");
    g.textContent = "קבוצה: " + (gs.map(function (x) { return x.name; }).join(", ") || "אין קבוצה");
    var ro = document.createElement("div");
    ro.appendChild(document.createTextNode("תפקיד: "));
    var sp = document.createElement("span");
    sp.className = "role " + role.key;
    sp.textContent = role.label;
    ro.appendChild(sp);
    meta.appendChild(r);
    if (groupFilter === "all") {
      meta.appendChild(g);
      meta.appendChild(ro);
    } else {
      meta.appendChild(ro);
    }
    card.appendChild(top);
    card.appendChild(meta);
    return card;
  }
  function renderStudents() {
    var list = visibleRoster();
    $("n-students").textContent = String(list.length);
    var box = $("students");
    if (!roster.length && groupFilter === "all") {
      box.innerHTML = "<p class='hint'>עוד לא נוספו תלמידים. פתחו קבוצת לימוד והוסיפו תלמידים מהחיפוש.</p>";
      return;
    }
    if (!list.length) {
      box.innerHTML = "<p class='hint'>אין תלמידים בסינון הזה.</p>";
      return;
    }
    box.innerHTML = "";
    var tableWrap = document.createElement("div");
    tableWrap.className = "stu-table-wrap";
    var showDetails = groupFilter === "all";
    var head = showDetails
      ? "<th>שם</th><th>שם משתמש</th><th>דירוג / ניקוד</th><th>קבוצה</th><th>תפקיד</th><th></th>"
      : "<th>שם</th><th>שם משתמש</th><th>דירוג / ניקוד</th><th>תפקיד</th><th></th>";
    tableWrap.innerHTML = "<table class='stu-table'><thead><tr>" + head + "</tr></thead><tbody></tbody></table>";
    var tb = tableWrap.querySelector("tbody");
    list.forEach(function (s) {
      if (showDetails) tb.appendChild(studentRow(s));
      else {
        var el = document.createElement("tr");
        var role = roleOf(s.uid);
        el.innerHTML = "<td><b></b></td><td class='muted'></td><td></td><td></td><td></td>";
        el.querySelector("b").textContent = s.displayName || s.username || s.uid;
        el.querySelector(".muted").textContent = s.username || "";
        el.children[2].textContent = rankLine(s);
        var roleEl = document.createElement("span");
        roleEl.className = "role " + role.key;
        roleEl.textContent = role.label;
        el.children[3].appendChild(roleEl);
        el.children[4].appendChild(removeBtn(s.uid));
        tb.appendChild(el);
      }
    });
    var cards = document.createElement("div");
    cards.className = "stu-cards";
    list.forEach(function (s) { cards.appendChild(studentCard(s)); });
    box.appendChild(tableWrap);
    box.appendChild(cards);
    bindRemove(box);
  }
  function groupSub(g) {
    var n = (g.memberUids || []).length;
    var c = (g.coTeacherUids || []).length;
    var bits = [n + " תלמידים"];
    if (c) bits.push(c === 1 ? "מורה שותף אחד" : c + " מורים שותפים");
    if (T && T.isCoTeacherOf && T.isCoTeacherOf(g) && !(T.isGroupOwner && T.isGroupOwner(g) && g.ownerUid === ((A && A.user && A.user.uid) || ""))) {
      bits.push("אתם מורה שותף");
    }
    return bits.join(" · ");
  }
  function renderGroups() {
    $("n-groups").textContent = String(groups.length);
    var box = $("groups");
    if (!groups.length) {
      box.innerHTML = "<p class='hint'>אין עדיין קבוצות. כתבו שם ולחצו על יצירת קבוצה.</p>";
      return;
    }
    box.innerHTML = "";
    groups.forEach(function (g) {
      var card = document.createElement("div");
      card.className = "list-card";
      card.innerHTML = "<div><b></b><div class='muted'></div></div>";
      card.querySelector("b").textContent = g.name;
      card.querySelector(".muted").textContent = groupSub(g);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.setAttribute("data-open", g.id);
      btn.textContent = "פתיחת הקבוצה";
      card.appendChild(btn);
      box.appendChild(card);
    });
    box.querySelectorAll("[data-open]").forEach(function (b) {
      b.onclick = function () { openGroup(b.getAttribute("data-open")); };
    });
  }
  function teacherLabel(uid) {
    var s = cardsByUid[uid] || {};
    var fromList = approvedTeachers.filter(function (t) { return t.uid === uid; })[0] || {};
    return {
      displayName: s.displayName || fromList.displayName || "",
      username: s.username || fromList.username || ""
    };
  }
  function renderCoTeachers() {
    var box = $("g-coteachers");
    var wrap = $("g-coteachers-wrap");
    var searchWrap = $("g-co-search-wrap");
    var hint = $("g-co-hint");
    if (!box || !currentGroup) return;
    var ids = currentGroup.coTeacherUids || [];
    var owner = iOwn(currentGroup);
    if (searchWrap) searchWrap.classList.toggle("hidden", !owner);
    if (hint) {
      hint.textContent = owner
        ? "בחרו מורה מאושר מהרשימה. מוצגים רק שם התצוגה ושם המשתמש. הרשימה המלאה מופיעה מיד, וההקלדה מסננת אותה."
        : (ids.length ? "המורים השותפים בקבוצה הזו." : "אין מורים שותפים בקבוצה הזו.");
    }
    if (!ids.length) {
      box.innerHTML = owner ? "" : "<p class='hint'>אין מורים שותפים בקבוצה הזו.</p>";
    } else {
      box.innerHTML = "";
      ids.forEach(function (uid) {
        var t = teacherLabel(uid);
        var card = document.createElement("div");
        card.className = "list-card";
        card.innerHTML = "<div><b></b><div class='muted'></div></div>";
        card.querySelector("b").textContent = t.displayName || uid;
        card.querySelector(".muted").textContent = t.username || "";
        if (owner) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn bad";
          btn.setAttribute("data-corem", uid);
          btn.textContent = "הסרת מורה שותף";
          card.appendChild(btn);
        }
        box.appendChild(card);
      });
      box.querySelectorAll("[data-corem]").forEach(function (b) {
        b.onclick = function () {
          var uid = b.getAttribute("data-corem");
          var t = teacherLabel(uid);
          if (!confirm("להסיר את " + (t.displayName || t.username || "המורה") + " מהשותפים בקבוצה?")) return;
          T.removeCoTeacher(currentGroup.id, uid).then(refresh).then(function () {
            openGroup(currentGroup.id); say("המורה השותף הוסר.", true);
          }).catch(function (e) { fail(e, "ההסרה נכשלה."); });
        };
      });
    }
    if (owner) renderCoPicker();
    else { var sug = $("eng-tr-co-suggest"); if (sug) { sug.hidden = true; sug.innerHTML = ""; } }
  }
  function renderCoPicker() {
    var box = $("eng-tr-co-suggest");
    if (!box || !currentGroup || !iOwn(currentGroup)) return;
    var q = String(coFilter || "").replace(/\s+/g, " ").trim().toLowerCase();
    var already = currentGroup.coTeacherUids || [];
    var ownerUid = currentGroup.ownerUid;
    var list = approvedTeachers.filter(function (t) {
      if (!t || t.uid === ownerUid) return false;
      if (already.indexOf(t.uid) !== -1) return false;
      if (!q) return true;
      var name = String(t.displayName || "").toLowerCase();
      var user = String(t.username || "").toLowerCase();
      return name.indexOf(q) !== -1 || user.indexOf(q) !== -1;
    });
    box.innerHTML = "";
    if (!approvedTeachers.length) {
      var li0 = document.createElement("li");
      var b0 = document.createElement("button");
      b0.type = "button"; b0.disabled = true; b0.textContent = "אין מורים מאושרים אחרים לבחירה.";
      li0.appendChild(b0); box.appendChild(li0); box.hidden = false; return;
    }
    if (!list.length) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button"; b.disabled = true; b.textContent = q ? "אין תוצאות" : "כל המורים המאושרים כבר שותפים.";
      li.appendChild(b); box.appendChild(li); box.hidden = false; return;
    }
    list.forEach(function (s) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-uid", s.uid);
      btn.innerHTML = "<b></b> <span class='muted'></span>";
      btn.querySelector("b").textContent = s.displayName || "";
      btn.querySelector(".muted").textContent = s.username || "";
      btn.onclick = function () {
        if (!currentGroup) return;
        T.addCoTeacher(currentGroup.id, s.uid).then(refresh).then(function () {
          $("g-co-search").value = ""; coFilter = "";
          openGroup(currentGroup.id); say("המורה השותף נוסף.", true);
        }).catch(function (e) { fail(e, "הוספת המורה השותף נכשלה."); });
      };
      li.appendChild(btn); box.appendChild(li);
    });
    box.hidden = false;
  }
  function openGroup(id) {
    currentGroup = groups.filter(function (g) { return g.id === id; })[0];
    if (!currentGroup) return;
    $("g-title").textContent = currentGroup.name;
    paintJoinCode(currentGroup);
    if ($("g-search")) { $("g-search").value = ""; studentFilter = ""; }
    if ($("g-co-search")) { $("g-co-search").value = ""; coFilter = ""; }
    var del = $("g-del");
    if (del) del.classList.toggle("hidden", !iOwn(currentGroup));
    renderMembers();
    renderStudentPicker();
    renderCoTeachers();
    showTab("group");
    loadDirectory().then(function () { if (currentGroup) renderStudentPicker(); });
    if (iOwn(currentGroup) && T.listApprovedTeachers) {
      T.listApprovedTeachers().then(function (list) {
        approvedTeachers = list || [];
        if (currentGroup) renderCoTeachers();
      }).catch(function (e) { fail(e, "טעינת רשימת המורים נכשלה."); });
    }
  }
  function renderMembers() {
    var ids = (currentGroup && currentGroup.memberUids) || [];
    var box = $("g-members");
    if (!ids.length) {
      box.innerHTML = "<p class='hint'>אין תלמידים בקבוצה הזו עדיין.</p>";
      return;
    }
    box.innerHTML = "";
    ids.forEach(function (uid) {
      var s = cardsByUid[uid] || { uid: uid };
      var card = document.createElement("div");
      card.className = "list-card";
      card.innerHTML = "<div><b></b><div class='muted'></div></div>";
      card.querySelector("b").textContent = s.displayName || s.username || uid;
      card.querySelector(".muted").textContent = (s.username || "") + " · " + (s.customName || s.rankLabel || ("ניקוד " + (s.total || 0)));
      var short = document.createElement("div");
      short.className = "eng-tr-short";
      short.setAttribute("data-short", uid);
      short.textContent = "טוען דוח קצר…";
      card.querySelector("div").appendChild(short);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn bad";
      btn.setAttribute("data-grem", uid);
      btn.textContent = "הוצאה מהקבוצה";
      card.appendChild(btn);
      box.appendChild(card);
    });
    box.querySelectorAll("[data-grem]").forEach(function (b) {
      b.onclick = function () {
        T.removeStudent(b.getAttribute("data-grem"), currentGroup.id).then(refresh).then(function () {
          openGroup(currentGroup.id); say("הוצא/ה מהקבוצה.", true);
        }).catch(function (e) { fail(e, "ההוצאה נכשלה."); });
      };
    });
    fillShortReports(ids);
  }
  function refresh() {
    return Promise.all([T.loadRoster(), T.loadGroups()]).then(function (r) {
      var uids = r[0] || [];
      groups = r[1] || [];
      groups.forEach(function (g) {
        (g.memberUids || []).forEach(function (id) { if (uids.indexOf(id) === -1) uids.push(id); });
        (g.coTeacherUids || []).forEach(function (id) { if (uids.indexOf(id) === -1) uids.push(id); });
      });
      return T.loadStudentCards(uids).then(function (cards) {
        roster = cards;
        cardsByUid = {};
        cards.forEach(function (s) { cardsByUid[s.uid] = s; });
        var roleJobs = [];
        if (T.listApprovedTeacherUids) {
          roleJobs.push(T.listApprovedTeacherUids().then(function (ids) {
            teacherUids = {};
            (ids || []).forEach(function (id) { teacherUids[id] = true; });
          }).catch(function () {}));
        }
        if (T.listManagerUids) {
          roleJobs.push(T.listManagerUids().then(function (ids) {
            managerUids = {};
            (ids || []).forEach(function (id) { managerUids[id] = true; });
          }).catch(function () {}));
        }
        return Promise.all(roleJobs).then(function () {
        renderGroupFilter();
        renderStudents();
        renderGroups();
        if (currentGroup) {
          var fresh = groups.filter(function (g) { return g.id === currentGroup.id; })[0];
          if (fresh) { currentGroup = fresh; renderMembers(); renderStudentPicker(); renderCoTeachers(); }
        }
        });
      });
    });
  }
  function paintJoinCode(group) {
    var el = $("g-code");
    if (!el) return;
    if (group && group.joinCode) { el.textContent = group.joinCode; return; }
    el.textContent = "…";
    if (group && T && T.ensureJoinCode) {
      T.ensureJoinCode(group).then(function (code) {
        if ($("g-code") && currentGroup && currentGroup.id === group.id) {
          $("g-code").textContent = code || "—";
        }
      }).catch(function () { if ($("g-code")) $("g-code").textContent = "—"; });
    } else {
      el.textContent = "—";
    }
  }
  function fillShortReports(uids) {
    if (!T || !T.loadAnswersFor) return;
    (uids || []).forEach(function (uid) {
      T.loadAnswersFor(uid).then(function (games) {
        var el = document.querySelector('[data-short="' + uid + '"]');
        if (!el) return;
        el.textContent = T.shortReportFromAnswers ? T.shortReportFromAnswers(games) : "";
      }).catch(function () {
        var el = document.querySelector('[data-short="' + uid + '"]');
        if (el) el.textContent = "אין דוח להצגה עדיין.";
      });
    });
  }
  function reportRows() {
    var ids = (T && T.studentIdsInMyGroups) ? T.studentIdsInMyGroups(groups) : [];
    return ids.map(function (uid) { return cardsByUid[uid] || { uid: uid }; });
  }
  function renderReports() {
    var box = $("report-list");
    var view = $("report-view");
    if (view) view.innerHTML = "";
    if ($("report-back")) $("report-back").classList.add("hidden");
    if (!box) return;
    if (T && T.ensureGroupLinks) T.ensureGroupLinks(groups).catch(function () {});
    var rows = reportRows();
    if (!rows.length) {
      box.textContent = "אין תלמידים מאושרים בקבוצות שלכם עדיין.";
      return;
    }
    box.innerHTML = "";
    rows.forEach(function (s) {
      var card = document.createElement("div");
      card.className = "rep-card";
      card.innerHTML = "<div><b></b><div class='muted'></div><div class='eng-tr-short' data-rshort></div></div>";
      card.querySelector("b").textContent = s.displayName || s.username || s.uid;
      card.querySelector(".muted").textContent = s.username || "";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = "צפייה בדוח";
      btn.onclick = function () { openStudentReport(s.uid); };
      card.appendChild(btn);
      box.appendChild(card);
      if (T && T.loadAnswersFor) {
        T.loadAnswersFor(s.uid).then(function (games) {
          var el = card.querySelector("[data-rshort]");
          if (el) el.textContent = T.shortReportFromAnswers(games);
        }).catch(function () {});
      }
    });
  }
  function openStudentReport(uid) {
    var s = cardsByUid[uid] || { uid: uid };
    var view = $("report-view");
    var list = $("report-list");
    if (!view) return;
    view.innerHTML = "טוען…";
    if (list) list.classList.add("hidden");
    if ($("report-back")) $("report-back").classList.remove("hidden");
    var load = T.loadStudentReport ? T.loadStudentReport(uid) : T.loadAnswersFor(uid);
    load.then(function (games) {
      view.innerHTML = T.reportHtmlFor(uid, games, s.displayName || s.username || uid);
    }).catch(function (e) {
      view.textContent = (e && (e.heb || e.message)) || "טעינת הדוח נכשלה.";
    });
  }
  $("tab-students-btn").onclick = function () { showTab("students"); };
  $("tab-groups-btn").onclick = function () { showTab("groups"); };
  if ($("tab-reports-btn")) $("tab-reports-btn").onclick = function () { showTab("reports"); };
  if ($("report-back")) $("report-back").onclick = function () {
    if ($("report-view")) $("report-view").innerHTML = "";
    if ($("report-list")) $("report-list").classList.remove("hidden");
    $("report-back").classList.add("hidden");
  };
  if ($("report-print")) $("report-print").onclick = function () {
    var A = window.EnglishiaAuth;
    if (A && A.reports && A.reports.print) {
      var rows = reportRows();
      Promise.all(rows.map(function (s) {
        return T.loadAnswersFor(s.uid).then(function (games) { return { uid: s.uid, name: s.displayName || s.username || s.uid, games: games }; });
      })).then(function (data) {
        var html = T.classReportHtml(data);
        A.reports.print(html);
      }).catch(function (e) { fail(e, "ההדפסה נכשלה."); });
      return;
    }
    window.print();
  };
  if ($("g-code-copy")) $("g-code-copy").onclick = function () {
    var code = $("g-code") && $("g-code").textContent;
    if (!code || code === "—" || code === "…") return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () { say("הקוד הועתק.", true); }).catch(function () { say("העתיקו את הקוד: " + code, true); });
    } else {
      say("העתיקו את הקוד: " + code, true);
    }
  };

  $("g-back").onclick = function () { currentGroup = null; showTab("groups"); };
  $("add-group").onclick = function () {
    var name = $("new-group").value;
    T.createGroup(name).then(function () { $("new-group").value = ""; return refresh(); }).then(function () { say("הקבוצה נוצרה.", true); }).catch(function (e) { fail(e, "יצירת הקבוצה נכשלה."); });
  };
  $("g-rename").onclick = function () {
    if (!currentGroup) return;
    var name = prompt("שם חדש לקבוצה:", currentGroup.name);
    if (name == null) return;
    T.renameGroup(currentGroup.id, name).then(refresh).then(function () { openGroup(currentGroup.id); say("השם עודכן.", true); }).catch(function (e) { fail(e, "שינוי השם נכשל."); });
  };
  $("g-del").onclick = function () {
    if (!currentGroup) return;
    if (!iOwn(currentGroup)) { say("רק בעל הקבוצה יכול למחוק אותה."); return; }
    if (!confirm("למחוק את הקבוצה «" + currentGroup.name + "»? התלמידים יישארו ברשימת התלמידים שלכם.")) return;
    T.deleteGroup(currentGroup.id).then(function () { currentGroup = null; return refresh(); }).then(function () { showTab("groups"); say("הקבוצה נמחקה.", true); }).catch(function (e) { fail(e, "המחיקה נכשלה."); });
  };
  function loadDirectory() {
    if (!T || !T.listDirectory) return Promise.resolve(directory);
    return T.listDirectory().then(function (list) {
      directory = list || [];
      return directory;
    }).catch(function (e) { fail(e, "טעינת רשימת התלמידים נכשלה."); return directory; });
  }
  function renderStudentPicker() {
    var box = $("g-student-list");
    if (!box || !currentGroup) return;
    var q = String(studentFilter || "").replace(/\s+/g, " ").trim().toLowerCase();
    var members = currentGroup.memberUids || [];
    var me = (A && A.user && A.user.uid) || "";
    var list = directory.filter(function (s) {
      if (!s || !s.uid || s.uid === me) return false;
      if (!q) return true;
      var name = String(s.displayName || "").toLowerCase();
      var user = String(s.username || "").toLowerCase();
      return name.indexOf(q) !== -1 || user.indexOf(q) !== -1;
    });
    box.innerHTML = "";
    if (!directory.length) {
      var empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "אין תלמידים להצגה.";
      box.appendChild(empty);
      return;
    }
    if (!list.length) {
      var none = document.createElement("p");
      none.className = "hint";
      none.textContent = "אין תוצאות";
      box.appendChild(none);
      return;
    }
    list.forEach(function (s) {
      var inGroup = members.indexOf(s.uid) !== -1;
      var card = document.createElement("div");
      card.className = "list-card";
      card.setAttribute("role", "listitem");
      card.innerHTML = "<div><b></b><div class='muted'></div></div>";
      card.querySelector("b").textContent = s.displayName || s.username || s.uid;
      card.querySelector(".muted").textContent = s.username || "";
      if (inGroup) {
        var mark = document.createElement("span");
        mark.className = "in-group";
        mark.textContent = "בקבוצה";
        card.appendChild(mark);
      } else {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn ok";
        btn.setAttribute("data-add", s.uid);
        btn.textContent = "הזמנה";
        card.appendChild(btn);
      }
      box.appendChild(card);
    });
    box.querySelectorAll("[data-add]").forEach(function (b) {
      b.onclick = function () {
        if (!currentGroup) return;
        var uid = b.getAttribute("data-add");
        var s = directory.filter(function (x) { return x.uid === uid; })[0] || {};
        b.disabled = true;
        T.inviteStudent(currentGroup.id, uid, s.displayName || "", s.username || "").then(function () {
          openGroup(currentGroup.id); say("ההזמנה נשלחה. התלמיד/ה יופיע/ו בקבוצה רק אחרי אישור.", true);
        }).catch(function (e) { b.disabled = false; fail(e, "שליחת ההזמנה נכשלה."); });
      };
    });
  }
  if ($("g-search")) {
    $("g-search").addEventListener("input", function () {
      studentFilter = $("g-search").value;
      renderStudentPicker();
    });
  }
  if ($("g-co-search")) {
    $("g-co-search").addEventListener("input", function () {
      coFilter = $("g-co-search").value;
      renderCoPicker();
    });
    $("g-co-search").addEventListener("focus", function () { renderCoPicker(); });
  }
  function enterApp(user) {
    $("gate").classList.add("hidden");
    $("app").classList.remove("hidden");
    $("who").textContent = (user && (user.displayName || user.username)) || "מורה";
    Promise.all([refresh(), loadDirectory()]).then(function () {
      var q = "";
      try { q = (location.search.match(/[?&]tab=([^&]+)/) || [])[1] || ""; } catch (e) {}
      if (q === "reports" || q === "report") showTab("reports");
    }).catch(function (e) { fail(e, "טעינת הרשימה נכשלה."); });
  }
  function showGate(msg, login) {
    $("gate").classList.remove("hidden");
    $("app").classList.add("hidden");
    $("gate-msg").textContent = msg;
    $("gate-login").classList.toggle("hidden", !login);
  }
  function decide() {
    A = window.EnglishiaAuth;
    T = window.EnglishiaTeacher;
    var u = A && A.user;
    if (!u) { showGate("צריך להתחבר עם חשבון מורה מאושר.", true); return; }
    var go = function () {
      if (T && T.canHost && T.canHost()) { enterApp(u); return; }
      if (T && T.isPendingTeacher && T.isPendingTeacher()) {
        showGate("ההרשמה כמורה ממתינה לאישור. עד אז יש לכם הרשאות של תלמיד רגיל — בלי מצב כיתה ובלי דף המורה.", false);
        return;
      }
      showGate("דף זה פתוח רק למורה שאושר, או לבעל האתר ולמנהלים.", !u);
    };
    if (T && T.ready) T.ready().then(go, go);
    else go();
  }
  $("gate-login").onclick = function () { if (A && A.openLogin) A.openLogin(); };
  function bootPage() {
    A = window.EnglishiaAuth;
    T = window.EnglishiaTeacher;
    if (!A || !T) return false;
    if (A.ready) A.ready().then(decide, decide);
    else decide();
    if (A.onChange) A.onChange(decide);
    if (T.onChange) T.onChange(function () { if ($("app") && !$("app").classList.contains("hidden")) return; decide(); });
    return true;
  }
  if (!bootPage()) {
    var n = 0, tmr = setInterval(function () {
      if (bootPage() || ++n > 80) clearInterval(tmr);
    }, 50);
  }
})();
