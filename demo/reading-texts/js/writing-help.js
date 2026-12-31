/* Reading Texts · עזרה בכתיבה · Demo v1.1.8 */
(function (global) {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  var DATA = {
    opinion: {
      structure: [
        ["Opening: say what you think.", "פתיחה: כותבים מה דעתכם."],
        ["Reason 1 + example", "נימוק ראשון ודוגמה"],
        ["Reason 2 + example", "נימוק שני ודוגמה"],
        ["Conclusion: repeat your opinion.", "סיום: חוזרים על הדעה."]
      ],
      simple: [
        ["I think", "אני חושב/ת"],
        ["First", "קודם כול"],
        ["because", "כי"],
        ["for example", "לדוגמה"],
        ["also", "גם"],
        ["but", "אבל"],
        ["so", "לכן"]
      ],
      advanced: [
        ["In my opinion,", "לדעתי"],
        ["I believe that", "אני מאמין/ה ש..."],
        ["First of all,", "קודם כול"],
        ["For example,", "לדוגמה"],
        ["Another reason is that", "סיבה נוספת היא ש..."],
        ["Moreover,", "יתרה מזאת"],
        ["However,", "עם זאת"],
        ["On the other hand,", "מצד שני"],
        ["In conclusion,", "לסיכום"]
      ],
      advancedG: [
        ["It is worth noting that", "חשוב לציין ש..."],
        ["Furthermore,", "בנוסף"],
        ["As a result,", "כתוצאה מכך"],
        ["To sum up,", "לסיכום"]
      ],
      simpleModel: "I like reading books. I like books because they are fun. For example, I read a funny book last week. Books are also good because I learn new words. So, I like reading books.",
      model: "In my opinion, walking every day is a good habit. First of all, walking helps people stay healthy. For example, my grandfather feels better when he walks in the morning. Another reason is that walking helps people relax. After a long school day, a short walk helps me clear my mind. In conclusion, I believe that people should walk every day.",
      gModel: "Many people prefer to spend their free time indoors, but I believe that spending time in nature is very important. First of all, outdoor activities are good for our health. For example, walking or cycling gives people regular exercise without costing much money. Moreover, nature can reduce stress and help people concentrate. Students who take a short break in a park may return to their homework feeling more focused. Some people say that they do not have time to go outside. However, even fifteen minutes a day can make a difference. In conclusion, I think everyone should try to spend more time outdoors."
    },
    open: {
      structure: [
        ["Write a full sentence. Use words from the question.", "כותבים משפט מלא ומשתמשים במילים מהשאלה."],
        ["Add evidence from the text.", "מוסיפים הוכחה מהטקסט."]
      ],
      simple: [
        ["The text says that", "בטקסט כתוב ש..."],
        ["because", "כי"],
        ["and", "ו..."],
        ["for example", "לדוגמה"],
        ["I know this because", "אני יודע/ת את זה כי"]
      ],
      advanced: [
        ["According to the text,", "לפי הטקסט"],
        ["The text says that", "בטקסט כתוב ש..."],
        ["This is because", "זה קורה כי"],
        ["For example,", "לדוגמה"],
        ["This shows that", "זה מראה ש..."],
        ["However,", "עם זאת"]
      ],
      simpleModel: "Question: Where does Tom play?\nAnswer: Tom plays in the garden. The text says that Tom plays with his dog in the garden.",
      model: "Question: Why did Dana go to the library?\nAnswer: Dana went to the library to borrow a book about space. According to the text, she needed the book for a science project at school."
    }
  };

  function words(s) {
    var m = String(s || "").trim().match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*|[\u0590-\u05ff]+/g);
    return m ? m.length : 0;
  }

  function range(q, level) {
    var text = String((q && q.en) || "");
    var m = text.match(/(\d{1,3})\s*[-–—]\s*(\d{1,3})\s*(?:English\s+)?words/i);
    if (m) return { min: Number(m[1]), max: Number(m[2]), suggested: false };
    if (q && q.type === "opinion") {
      if (level === "mod-c") return { min: 70, max: 90, suggested: false };
      if (level === "mod-g") return { min: 120, max: 140, suggested: false };
    }
    var simple = /^elem/.test(level || "") || level === "mod-a";
    if (q && q.type === "opinion") return simple ? { min: 20, max: 40, suggested: true } : { min: 40, max: 70, suggested: true };
    if (q && q.format === "completion") return { min: 1, max: 10, suggested: true };
    return simple ? { min: 5, max: 20, suggested: true } : { min: 10, max: 40, suggested: true };
  }

  function isSimple(level) { return /^elem/.test(level || "") || level === "mod-a"; }

  function counterHtml(q, level, value) {
    var n = words(value), r = range(q, level);
    var state = n < r.min ? "is-low" : n > r.max ? "is-high" : "is-ok";
    var msg = n < r.min ? "חסרות " + (r.min - n) + " מילים" : n > r.max ? "יש " + (n - r.max) + " מילים יותר מדי" : "מספר המילים מתאים";
    return '<b>מילים: ' + n + '</b> <span>· ' + (r.suggested ? "טווח מומלץ: " : "טווח נדרש: ") + '<bdi dir="ltr">' + r.min + "–" + r.max + "</bdi></span>" +
      ' <span class="rt-write-count ' + state + '">' + msg + "</span>";
  }

  function fieldHtml(q, qi, level, value, open, checks) {
    var kind = q.type === "opinion" ? "opinion" : "open";
    var d = DATA[kind], simple = isSimple(level);
    var phrases = (simple ? d.simple : d.advanced).slice();
    if (!simple && level === "mod-g" && d.advancedG) phrases = phrases.concat(d.advancedG);
    var model = simple ? d.simpleModel : (level === "mod-g" && d.gModel ? d.gModel : d.model);
    var list = [
      ["answered", "עניתי על השאלה."],
      ["reasons", kind === "opinion" ? "נתתי נימוקים ודוגמאות." : "הוספתי הוכחה מהטקסט."],
      ["links", "השתמשתי במילות קישור."],
      ["grammar", "השתמשתי באותיות גדולות וסיימתי משפטים בנקודה."]
    ];
    return '<div class="rt-write-help" data-write-wrap="' + qi + '">' +
      '<div class="rt-write-bar"><button type="button" class="btn btn-sm rt-write-btn" data-write-help="' + qi + '" aria-expanded="' + (!!open) + '">עזרה בכתיבה</button>' +
      '<span class="rt-write-counter" data-write-count="' + qi + '" aria-live="polite">' + counterHtml(q, level, value) + "</span></div>" +
      '<section class="rt-write-panel" data-write-panel="' + qi + '" aria-label="עזרה בכתיבה"' + (open ? "" : " hidden") + ">" +
      "<h4>איך בונים את התשובה</h4><ol>" + d.structure.map(function (s) {
        return '<li><span class="rt-write-en" lang="en" dir="ltr">' + esc(s[0]) + "</span><small>" + esc(s[1]) + "</small></li>";
      }).join("") + "</ol>" +
      "<h4>פתיחים ומילות קישור</h4><p>לוחצים על ביטוי כדי להוסיף אותו לתשובה.</p>" +
      '<div class="rt-write-phrases">' + phrases.map(function (p, i) {
        return '<button type="button" class="rt-write-phrase" data-write-insert="' + qi + '" data-write-phrase="' + i + '"><span lang="en" dir="ltr">' + esc(p[0]) + "</span><small>" + esc(p[1]) + "</small></button>";
      }).join("") + "</div>" +
      "<h4>דוגמה בנושא אחר</h4>" +
      '<p class="rt-write-model" lang="en" dir="ltr">' + esc(model) + "</p>" +
      '<h4>בודקים את התשובה</h4><div class="rt-write-check">' +
      list.map(function (c) {
        return '<label><input type="checkbox" data-write-check="' + qi + '" data-write-item="' + c[0] + '"' + (checks && checks[c[0]] ? " checked" : "") + "><span>" + esc(c[1]) + "</span></label>";
      }).join("") +
      '<div class="rt-write-check-count" data-write-check-count="' + qi + '"><span>בדקתי את מספר המילים:</span> ' + counterHtml(q, level, value) + "</div>" +
      "</div>" +
      '<button type="button" class="btn btn-sm" data-write-close="' + qi + '">סגירת העזרה</button>' +
      "</section></div>";
  }

  function phrase(q, level, i) {
    var d = DATA[q && q.type === "opinion" ? "opinion" : "open"];
    var list = (isSimple(level) ? d.simple : d.advanced).slice();
    if (!isSimple(level) && level === "mod-g" && d.advancedG) list = list.concat(d.advancedG);
    return list[i] ? list[i][0] : "";
  }

  global.RTWritingHelp = { fieldHtml: fieldHtml, counterHtml: counterHtml, phrase: phrase, words: words, range: range };
})(window);
