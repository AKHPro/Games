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

  function titleOf(s, uid, fallback) {
    s = s || {};
    if (uid && !s.uid) s = Object.assign({ uid: uid }, s);
    if (T && T.studentTitle) return T.studentTitle(s, fallback);
    var n = String(s.displayName || s.username || "").trim();
    if (n && !(T && T.looksLikeUid && T.looksLikeUid(n))) return n;
    return fallback || "תלמיד ללא שם";
  }
  function subOf(s) {
    s = s || {};
    if (T && T.studentSub) return T.studentSub(s);
    return s.username || "";
  }
  function mergeCards(list) {
    (list || []).forEach(function (s) {
      if (!s || !s.uid) return;
      var prev = cardsByUid[s.uid] || {};
      cardsByUid[s.uid] = Object.assign({}, prev, s, {
        displayName: s.displayName || prev.displayName || "",
        username: s.username || prev.username || "",
        email: s.email || prev.email || "",
        total: s.total != null ? s.total : (prev.total != null ? prev.total : 0),
        seconds: s.seconds != null ? s.seconds : (prev.seconds != null ? prev.seconds : 0),
        customName: s.customName || prev.customName || "",
        rankLabel: s.rankLabel || prev.rankLabel || ""
      });
    });
  }
  function collectGroupUids(list, uids) {
    (list || []).forEach(function (g) {
      (g.memberUids || []).forEach(function (id) { if (uids.indexOf(id) === -1) uids.push(id); });
      (g.coTeacherUids || []).forEach(function (id) { if (uids.indexOf(id) === -1) uids.push(id); });
    });
    return uids;
  }
  function ensureMemberCards(ids) {
    ids = ids || [];
    mergeCards(directory);
    var missing = ids.filter(function (uid) {
      var s = cardsByUid[uid];
      return !s || !titleOf(s, uid) || titleOf(s, uid) === "תלמיד ללא שם";
    });
    if (!missing.length || !(T && T.loadStudentCards)) return Promise.resolve();
    return T.loadStudentCards(missing).then(function (cards) {
      mergeCards(cards);
    }).catch(function () {});
  }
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
  var detailBack = "students";
  var allGroups = [];
  var allgFilter = { q: "", teacher: "", sort: "date-desc" };
  var PERMS = ["view", "points", "names", "ranks", "rankdefs", "delete", "managers", "audit", "reports"];
  var PERM_HE = {
    view: "צפייה בתלמידים, בהתקדמות ובפעילות",
    points: "עריכת נקודות והתקדמות (הוספה, שינוי, מחיקה)",
    names: "שינוי שם תצוגה של תלמידים",
    ranks: "קביעת דרגה ידנית לתלמיד",
    rankdefs: "עריכת הדרגות (שמות וניקוד נדרש)",
    "delete": "מחיקת תלמידים ושחזור",
    managers: "מינוי מנהלים (רק בהרשאות שיש לו)",
    audit: "צפייה ביומן הביקורת של כל המנהלים",
    reports: "צפייה בדוחות ביצועים (טעויות וקשיים של תלמידים)"
  };
  function showTab(name) {
    var map = {
      students: "tab-students",
      groups: "tab-groups",
      group: "tab-group",
      reports: "tab-reports",
      report: "tab-reports",
      student: "tab-student",
      allgroups: "tab-allgroups",
      managers: "tab-managers"
    };
    Object.keys(map).forEach(function (k) {
      var el = $(map[k]);
      if (!el) return;
      var on = (k === name) || (name === "report" && k === "reports") || (name === "reports" && k === "report" && false);
      if (map[k] === "tab-reports") on = (name === "reports" || name === "report");
      if (map[k] === "tab-student") on = name === "student";
      el.classList.toggle("hidden", !on);
    });
    function sel(id, on) { var b = $(id); if (b) b.setAttribute("aria-selected", on ? "true" : "false"); }
    sel("tab-students-btn", name === "students");
    sel("tab-groups-btn", name === "groups" || name === "group");
    sel("tab-reports-btn", name === "reports" || name === "report");
    sel("tab-allgroups-btn", name === "allgroups");
    sel("tab-managers-btn", name === "managers");
    if (name === "reports") renderReports();
    if (name === "allgroups") renderAllGroups();
    if (name === "managers") renderManagers();
  }
  function paintStaffTabs() {
    var staff = !!(T && ((T.canOpenAdmin && T.canOpenAdmin()) || (T.isOwnerUser && T.isOwnerUser()) || (A && A.isAdmin)));
    var owner = !!(T && T.isOwnerUser && T.isOwnerUser());
    if ($("tab-allgroups-btn")) $("tab-allgroups-btn").classList.toggle("hidden", !staff);
    if ($("tab-managers-btn")) $("tab-managers-btn").classList.toggle("hidden", !owner);
  }
  function fmtSec(sec) {
    if (T && T.fmtWhen && false) {}
    sec = Math.max(0, Math.floor(+sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h) return h + " שעות ו-" + m + " דקות";
    if (m) return m + " דקות";
    return sec ? sec + " שניות" : "אין זמן מחושב";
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
        var who = titleOf(s, uid, "התלמיד/ה");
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
    el.setAttribute("data-stu", s.uid);
    el.innerHTML = "<td><b></b></td><td class='muted'></td><td></td><td></td><td></td><td></td>";
    el.querySelector("b").textContent = titleOf(s);
    el.querySelector(".muted").textContent = subOf(s);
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
    card.setAttribute("data-stu", s.uid);
    var top = document.createElement("div");
    top.className = "stu-top";
    var who = document.createElement("div");
    var b = document.createElement("b");
    b.textContent = titleOf(s);
    var un = document.createElement("div");
    un.className = "muted";
    un.textContent = subOf(s);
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
        el.setAttribute("data-stu", s.uid);
        el.innerHTML = "<td><b></b></td><td class='muted'></td><td></td><td></td><td></td>";
        el.querySelector("b").textContent = titleOf(s);
        el.querySelector(".muted").textContent = subOf(s);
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
    bindStudentOpen(box, "students");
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
    ensureMemberCards((currentGroup && currentGroup.memberUids) || []).then(function () {
      if (currentGroup) renderMembers();
    });
    loadDirectory().then(function () {
      mergeCards(directory);
      if (currentGroup) {
        renderStudentPicker();
        return ensureMemberCards(currentGroup.memberUids || []).then(function () {
          if (currentGroup) renderMembers();
        });
      }
    });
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
      card.querySelector("b").textContent = titleOf(s, uid);
      var sub = subOf(s);
      var rank = s.customName || s.rankLabel || ("ניקוד " + (s.total || 0));
      card.querySelector(".muted").textContent = sub ? (sub + " · " + rank) : rank;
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
    bindStudentOpen(box, "group");
  }
  function refresh() {
    var groupLoad = (T.canOpenAdmin && T.canOpenAdmin() && T.listAllGroups) ? T.listAllGroups() : T.loadGroups();
    return Promise.all([T.loadRoster(), T.loadGroups(), groupLoad]).then(function (r) {
      var uids = r[0] || [];
      groups = r[1] || [];
      allGroups = r[2] || groups;
      collectGroupUids(groups, uids);
      collectGroupUids(allGroups, uids);
      return T.loadStudentCards(uids).then(function (cards) {
        roster = cards;
        cardsByUid = {};
        cards.forEach(function (s) { cardsByUid[s.uid] = s; });
        mergeCards(directory);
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
        paintStaffTabs();
        renderGroupFilter();
        renderStudents();
        renderGroups();
        if ($("tab-allgroups") && !$("tab-allgroups").classList.contains("hidden")) renderAllGroups();
        if ($("tab-managers") && !$("tab-managers").classList.contains("hidden")) renderManagers();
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
  function bindStudentOpen(root, back) {
    if (!root) return;
    root.querySelectorAll("[data-stu]").forEach(function (el) {
      el.setAttribute("role", "button");
      el.tabIndex = 0;
      var go = function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest("button, a, input, label")) return;
        ev.preventDefault();
        openStudentDetail(el.getAttribute("data-stu"), back);
      };
      el.addEventListener("click", go);
      el.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(ev); }
      });
    });
  }
  function renderReports() {
    var box = $("report-list");
    var view = $("report-view");
    if (view) { view.innerHTML = ""; view.classList.add("hidden"); }
    if ($("report-back")) $("report-back").classList.add("hidden");
    if (box) box.classList.remove("hidden");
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
      card.setAttribute("data-stu", s.uid);
      card.innerHTML = "<div><b></b><div class='muted'></div><div class='eng-tr-short' data-rshort></div></div>";
      card.querySelector("b").textContent = titleOf(s);
      card.querySelector(".muted").textContent = subOf(s);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = "צפייה בדוח";
      btn.onclick = function (ev) { ev.stopPropagation(); openStudentDetail(s.uid, "reports"); };
      card.appendChild(btn);
      box.appendChild(card);
      if (T && T.loadAnswersFor) {
        T.loadAnswersFor(s.uid).then(function (games) {
          var el = card.querySelector("[data-rshort]");
          if (el) el.textContent = T.shortReportFromAnswers(games);
        }).catch(function () {});
      }
    });
    bindStudentOpen(box, "reports");
  }
  function openStudentReport(uid) { openStudentDetail(uid, "reports"); }
  function openStudentDetail(uid, back) {
    detailBack = back || "students";
    var s = cardsByUid[uid] || { uid: uid };
    var name = titleOf(s, uid);
    showTab("student");
    if ($("stu-title")) $("stu-title").textContent = name;
    if ($("stu-sub")) {
      var sub = subOf(s);
      $("stu-sub").textContent = sub ? ((s.username || (T && T.studentDisplayName && T.studentDisplayName(s))) ? ("שם משתמש: " + sub) : ("מזהה: " + sub)) : "";
    }
    var stats = $("stu-stats");
    if (stats) stats.innerHTML = "<div class='stat'><b>" + esc(String(s.total || 0)) + "</b><span>ניקוד כולל</span></div>"
      + "<div class='stat'><b>" + esc(fmtSec(s.seconds || 0)) + "</b><span>זמן משחק</span></div>";
    var report = $("stu-report");
    var act = $("stu-activity");
    if (report) report.textContent = "טוען…";
    if (act) act.textContent = "טוען…";
    var load = (T.loadStudentDetail ? T.loadStudentDetail(uid) : null);
    var go = function (detail) {
      var card = (detail && detail.card) || s;
      name = card.displayName || card.username || name;
      if ($("stu-title")) $("stu-title").textContent = name;
      if ($("stu-sub") && card.username) $("stu-sub").textContent = "שם משתמש: " + card.username;
      if (stats) stats.innerHTML = "<div class='stat'><b>" + esc(String(card.total || 0)) + "</b><span>ניקוד כולל</span></div>"
        + "<div class='stat'><b>" + esc(fmtSec(card.seconds || 0)) + "</b><span>זמן משחק</span></div>"
        + "<div class='stat'><b>" + esc(String((detail.entries || T.toReportEntries && T.toReportEntries(detail.games) || []).length)) + "</b><span>משחקים</span></div>";
      var packed = detail.reportHtml ? { html: detail.reportHtml, entries: detail.entries || [] }
        : (T.reportToolbarAndBody ? T.reportToolbarAndBody(uid, detail.games || [], name) : { html: T.reportHtmlFor(uid, detail.games || [], name), entries: [] });
      if (report) {
        report.innerHTML = packed.html;
        if (T.bindReportActions) T.bindReportActions(report, "דוח ביצועים · " + name, packed.entries, name);
      }
      if (act) {
        var items = detail.activity || [];
        if (!items.length) act.innerHTML = "<p class='hint'>אין עדיין רשומות פעילות. עזיבת קבוצה בעבר לא תמיד נשמרה.</p>";
        else {
          act.innerHTML = "<ul class='activity'></ul>";
          var ul = act.querySelector("ul");
          items.forEach(function (it) {
            var li = document.createElement("li");
            var when = document.createElement("span");
            when.className = "when";
            when.textContent = (T.fmtWhen && it.at) ? T.fmtWhen(it.at) : "";
            li.appendChild(when);
            li.appendChild(document.createTextNode(" " + (it.text || "")));
            ul.appendChild(li);
          });
        }
      }
    };
    if (load) load.then(go).catch(function (e) {
      if (report) report.textContent = (e && (e.heb || e.message)) || "טעינת הדוח נכשלה.";
      if (act) act.textContent = "";
    });
    else if (T.loadStudentReport) {
      T.loadStudentReport(uid).then(function (games) { go({ games: games, card: s, activity: [] }); })
        .catch(function (e) { if (report) report.textContent = (e && (e.heb || e.message)) || "טעינת הדוח נכשלה."; });
    }
  }

  function looksLikeUid(s) {
    s = String(s || "").trim();
    return !s || (s.length >= 20 && /^[A-Za-z0-9]+$/.test(s));
  }
  function teacherName(uid) {
    function pick(o) {
      if (!o) return "";
      var n = String(o.displayName || o.teacherName || o.name || o.username || "").trim();
      if (!n || n === uid || looksLikeUid(n)) return "";
      return n;
    }
    var n = pick(teacherLabel(uid)) || pick(cardsByUid[uid]);
    if (n) return n;
    var d = (directory || []).filter(function (x) { return x.uid === uid; })[0];
    n = pick(d);
    if (n) return n;
    var A = window.EnglishiaAuth;
    if (A && A.user && A.user.uid === uid) {
      n = pick({ displayName: A.user.displayName, name: A.user.displayName, username: A.user.username });
      if (n) return n;
    }
    return "מורה";
  }
  function ensureTeacherNames() {
    if (!(T && T.listApprovedTeachers)) return Promise.resolve();
    return T.listApprovedTeachers().then(function (list) {
      approvedTeachers = list || approvedTeachers;
    }).catch(function () {});
  }
  function groupWhen(g) {
    var at = g && (g.createdAt || g.created || g.updatedAt);
    if (T && T.fmtWhen) return T.fmtWhen(at) || "—";
    return at ? String(at) : "—";
  }
  function fillAllGroupTeachers() {
    var sel = $("allg-teacher");
    if (!sel) return;
    var keep = allgFilter.teacher;
    var seen = {};
    var opts = [["", "כל המורים"]];
    (allGroups || []).forEach(function (g) {
      var ids = [g.ownerUid].concat(g.coTeacherUids || []);
      ids.forEach(function (uid) {
        if (!uid || seen[uid]) return;
        seen[uid] = true;
        opts.push([uid, teacherName(uid)]);
      });
    });
    sel.innerHTML = "";
    opts.forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1];
      sel.appendChild(op);
    });
    sel.value = keep || "";
  }
  function renderAllGroups() {
    var box = $("allg-list");
    if (!box) return;
    if (!(approvedTeachers && approvedTeachers.length) && T && T.listApprovedTeachers) {
      ensureTeacherNames().then(function () { paintAllGroups(); });
    }
    paintAllGroups();
  }
  function paintAllGroups() {
    var box = $("allg-list");
    if (!box) return;
    fillAllGroupTeachers();
    var q = (allgFilter.q || "").trim().toLowerCase();
    var tid = allgFilter.teacher;
    var list = (allGroups || []).filter(function (g) {
      if (q && String(g.name || "").toLowerCase().indexOf(q) === -1) return false;
      if (tid && g.ownerUid !== tid && (g.coTeacherUids || []).indexOf(tid) === -1) return false;
      return true;
    });
    var sort = allgFilter.sort || "date-desc";
    function whenMs(g) {
      var at = g.createdAt || g.created || g.updatedAt || 0;
      if (at && at.toMillis) return at.toMillis();
      return +new Date(at || 0) || 0;
    }
    list.sort(function (a, b) {
      if (sort === "name") return String(a.name || "").localeCompare(String(b.name || ""), "he");
      if (sort === "students") return (b.memberUids || []).length - (a.memberUids || []).length;
      if (sort === "teacher") return teacherName(a.ownerUid).localeCompare(teacherName(b.ownerUid), "he");
      if (sort === "date-asc") return whenMs(a) - whenMs(b);
      return whenMs(b) - whenMs(a);
    });
    if (!list.length) {
      box.innerHTML = "<p class='hint'>אין קבוצות להצגה בסינון הזה.</p>";
      return;
    }
    box.innerHTML = "";
    list.forEach(function (g) {
      var card = document.createElement("div");
      card.className = "allg-card";
      card.setAttribute("data-open-all", g.id);
      var cos = (g.coTeacherUids || []).map(teacherName).join(", ") || "אין";
      card.innerHTML = "<h3></h3><dl>"
        + "<dt>פתח/ה את הקבוצה</dt><dd data-own></dd>"
        + "<dt>מורים שותפים</dt><dd data-co></dd>"
        + "<dt>תלמידים</dt><dd></dd>"
        + "<dt>קוד הצטרפות</dt><dd><span class='code'></span></dd>"
        + "<dt>תאריך יצירה</dt><dd data-when></dd>"
        + "</dl>";
      card.querySelector("h3").textContent = g.name || "קבוצה";
      card.querySelector("[data-own]").textContent = teacherName(g.ownerUid);
      card.querySelector("[data-co]").textContent = cos;
      card.querySelectorAll("dd")[2].textContent = String((g.memberUids || []).length);
      card.querySelector(".code").textContent = g.joinCode || "—";
      card.querySelector("[data-when]").textContent = groupWhen(g);
      box.appendChild(card);
    });
    box.querySelectorAll("[data-open-all]").forEach(function (el) {
      el.onclick = function () {
        var id = el.getAttribute("data-open-all");
        var found = groups.filter(function (x) { return x.id === id; })[0] || (allGroups || []).filter(function (x) { return x.id === id; })[0];
        if (found && groups.indexOf(found) === -1 && !groups.filter(function (x) { return x.id === id; }).length) groups = groups.concat([found]);
        openGroup(id);
      };
    });
  }
  function currentPermChecks() {
    var out = {};
    PERMS.forEach(function (k) {
      var el = document.querySelector('#mgr-perms [data-perm="' + k + '"]');
      out[k] = !!(el && el.checked);
    });
    return out;
  }
  function paintPermChecks(perms) {
    var box = $("mgr-perms");
    if (!box) return;
    box.innerHTML = "";
    PERMS.forEach(function (k) {
      var lab = document.createElement("label");
      var inp = document.createElement("input");
      inp.type = "checkbox";
      inp.setAttribute("data-perm", k);
      inp.checked = !!(perms && perms[k]);
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(PERM_HE[k] || k));
      box.appendChild(lab);
    });
  }
  function fillManagerForm(m) {
    $("mgr-form-title").textContent = m && m.uid ? ("עריכת הרשאות · " + (m.name || m.uid)) : "מינוי מנהל/ת";
    $("mgr-uid").value = (m && m.uid) || "";
    $("mgr-who").value = (m && (m.name || m.uid)) || "";
    $("mgr-who").disabled = !!(m && m.uid);
    paintPermChecks((m && m.perms) || { view: true });
  }
  function resolveManagerUid(text) {
    text = String(text || "").trim();
    if (!text) return Promise.resolve("");
    if ($("mgr-uid").value) return Promise.resolve($("mgr-uid").value);
    var list = directory || [];
    var hit = list.filter(function (s) {
      return s.uid === text || s.username === text || s.displayName === text;
    })[0];
    if (hit) return Promise.resolve(hit.uid);
    return Promise.resolve(text);
  }
  function renderManagers() {
    var box = $("mgr-list");
    if (!box) return;
    if (!(T && T.isOwnerUser && T.isOwnerUser())) {
      box.innerHTML = "<p class='hint'>מינוי מנהלים פתוח רק לבעל האתר.</p>";
      return;
    }
    paintPermChecks({ view: true });
    var A = window.EnglishiaAuth;
    if (!(A && A.admin && A.admin.listManagers)) {
      box.innerHTML = "<p class='hint'>אין גישה לרשימת המנהלים.</p>";
      return;
    }
    box.textContent = "טוען…";
    A.admin.listManagers().then(function (list) {
      if (!list || !list.length) {
        box.innerHTML = "<p class='hint'>עדיין לא מונו מנהלים.</p>";
        return;
      }
      box.innerHTML = "";
      list.forEach(function (m) {
        var card = document.createElement("div");
        card.className = "mgr-card";
        var perms = PERMS.filter(function (k) { return m.perms && m.perms[k]; }).map(function (k) { return PERM_HE[k] || k; });
        card.innerHTML = "<h3></h3><p class='hint'></p><div class='row'></div>";
        card.querySelector("h3").textContent = m.name || m.uid;
        card.querySelector(".hint").textContent = perms.length ? perms.join(" · ") : "בלי הרשאות";
        var edit = document.createElement("button");
        edit.type = "button"; edit.className = "btn sec"; edit.textContent = "עריכת הרשאות";
        edit.onclick = function () { fillManagerForm(m); };
        var del = document.createElement("button");
        del.type = "button"; del.className = "btn bad"; del.textContent = "הסרה";
        del.onclick = function () {
          if (!confirm("להסיר את " + (m.name || m.uid) + " מניהול?")) return;
          A.admin.removeManager(m.uid).then(function () { say("המנהל הוסר.", true); renderManagers(); }).catch(function (e) { fail(e, "ההסרה נכשלה."); });
        };
        card.querySelector(".row").appendChild(edit);
        card.querySelector(".row").appendChild(del);
        box.appendChild(card);
      });
    }).catch(function (e) { fail(e, "טעינת המנהלים נכשלה."); box.textContent = "טעינת המנהלים נכשלה."; });
  }

  $("tab-students-btn").onclick = function () { showTab("students"); };
  $("tab-groups-btn").onclick = function () { showTab("groups"); };
  if ($("tab-reports-btn")) $("tab-reports-btn").onclick = function () { showTab("reports"); };
  if ($("tab-allgroups-btn")) $("tab-allgroups-btn").onclick = function () { showTab("allgroups"); };
  if ($("tab-managers-btn")) $("tab-managers-btn").onclick = function () { showTab("managers"); };
  if ($("stu-back")) $("stu-back").onclick = function () {
    if (detailBack === "group" && currentGroup) openGroup(currentGroup.id);
    else showTab(detailBack || "students");
  };
  if ($("report-back")) $("report-back").onclick = function () {
    if ($("report-view")) { $("report-view").innerHTML = ""; $("report-view").classList.add("hidden"); }
    if ($("report-list")) $("report-list").classList.remove("hidden");
    $("report-back").classList.add("hidden");
  };
  if ($("report-print")) $("report-print").onclick = function () {
    var A = window.EnglishiaAuth;
    if (A && A.reports && A.reports.print) {
      var rows = reportRows();
      Promise.all(rows.map(function (s) {
        return T.loadAnswersFor(s.uid).then(function (games) { return { uid: s.uid, name: titleOf(s), games: games }; });
      })).then(function (data) {
        var html = T.classReportHtml(data);
        A.reports.print("דוח כיתתי", html);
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
      mergeCards(directory);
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
      card.querySelector("b").textContent = titleOf(s);
      card.querySelector(".muted").textContent = subOf(s);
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
      paintStaffTabs();
      var teacherQ = "";
      try { teacherQ = decodeURIComponent((location.search.match(/[?&]teacher=([^&]+)/) || [])[1] || ""); } catch (e2) {}
      if (teacherQ) {
        allgFilter.teacher = teacherQ;
        if ($("allg-teacher")) $("allg-teacher").value = teacherQ;
        q = q || "allgroups";
      }
      if (q === "reports" || q === "report") showTab("reports");
      if (q === "allgroups") showTab("allgroups");
      if (q === "managers") showTab("managers");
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

  if ($("allg-search")) $("allg-search").addEventListener("input", function () { allgFilter.q = $("allg-search").value; renderAllGroups(); });
  if ($("allg-teacher")) $("allg-teacher").addEventListener("change", function () { allgFilter.teacher = $("allg-teacher").value; renderAllGroups(); });
  if ($("allg-sort")) $("allg-sort").addEventListener("change", function () { allgFilter.sort = $("allg-sort").value; renderAllGroups(); });
  if ($("mgr-cancel")) $("mgr-cancel").onclick = function () { fillManagerForm(null); };
  if ($("mgr-form")) $("mgr-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var A = window.EnglishiaAuth;
    if (!(A && A.admin && A.admin.setManager)) return;
    resolveManagerUid($("mgr-who").value).then(function (uid) {
      if (!uid) { say("כתבו שם משתמש למינוי."); return; }
      return A.admin.setManager(uid, currentPermChecks(), $("mgr-who").value).then(function () {
        say("ההרשאות נשמרו.", true);
        fillManagerForm(null);
        renderManagers();
      });
    }).catch(function (e) { fail(e, "שמירת המנהל נכשלה."); });
  });
  if ($("mgr-perms") && !$("mgr-perms").children.length) paintPermChecks({ view: true });

  function bootPage() {
    A = window.EnglishiaAuth;
    T = window.EnglishiaTeacher;
    if (!A || !T) return false;
    if (A.ready) A.ready().then(decide, decide);
    else decide();
    if (A.onChange) A.onChange(decide);
    if (T.onChange) T.onChange(function () { if ($("app") && !$("app").classList.contains("hidden")) return; decide(); });
    setTimeout(function () {
      var msg = $("gate-msg") && $("gate-msg").textContent;
      if ($("app") && $("app").classList.contains("hidden") && /טוען|מתחבר/.test(msg || "")) decide();
    }, 4000);
    return true;
  }
  if (!bootPage()) {
    var n = 0, tmr = setInterval(function () {
      if (bootPage() || ++n > 80) clearInterval(tmr);
    }, 50);
  }
})();
