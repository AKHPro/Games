/* Reading Texts · Built-in Dictionary & POS helpers · v1.1.2 */
(function (global) {
  "use strict";

  var POS_MAP = {
    "noun": "שם עצם · Noun",
    "proper noun": "שם פרטי · Proper Noun",
    "verb": "פועל · Verb",
    "modal": "פועל עזר מודאלי · Modal Verb",
    "auxiliary": "פועל עזר · Auxiliary Verb",
    "adjective": "שם תואר · Adjective",
    "adverb": "תואר הפועל · Adverb",
    "pronoun": "כינוי גוף / שייכות · Pronoun",
    "preposition": "מילת יחס · Preposition",
    "conjunction": "מילת חיבור · Conjunction",
    "determiner": "מילת יידוע / מגדיר · Determiner",
    "article": "מילת יידוע · Article",
    "number": "מספר · Number",
    "interjection": "מילת קריאה · Interjection",
    "phrasal verb": "פועל צירופי · Phrasal Verb"
  };

  function formatPos(raw) {
    if (!raw) return "—";
    var k = String(raw).toLowerCase().trim();
    if (POS_MAP[k]) return POS_MAP[k];
    if (/[\u0590-\u05ff]/.test(k)) return String(raw);
    if (k === "proper noun" || k.indexOf("proper noun") >= 0) return POS_MAP["proper noun"];
    if (k.indexOf("gerund") >= 0) return "שם פעולה · Gerund (Noun)";
    if (k.indexOf("modal") >= 0) return POS_MAP["modal"];
    if (k.indexOf("aux") >= 0) return POS_MAP["auxiliary"];
    if (k.indexOf("phrasal") >= 0) return POS_MAP["phrasal verb"];
    if (k.indexOf("passive") >= 0) return "פועל (צורת עבר / סביל) · Verb (Passive)";
    if (k.indexOf("past participle") >= 0) return "פועל (בינוני פעול / צורת עבר) · Verb (Past Participle)";
    if (k.indexOf("present participle") >= 0 || k.indexOf("progressive") >= 0 || k.indexOf("continuous") >= 0) return "פועל (הווה ממושך) · Verb (-ing)";
    if (k.indexOf("past") >= 0) return "פועל (זמן עבר) · Verb (Past)";
    if (k.indexOf("future") >= 0) return "פועל (זמן עתיד) · Verb (Future)";
    if (k.indexOf("verb") >= 0 && k.indexOf("present") >= 0) return "פועל (זמן הווה) · Verb (Present)";
    if (k.indexOf("noun") >= 0 && k.indexOf("plural") >= 0) return "שם עצם (רבים) · Noun (Plural)";
    if (k.indexOf("adjective") >= 0 && (k.indexOf("comparative") >= 0 || k.indexOf("superlative") >= 0)) return "שם תואר (השוואה / הפלגה) · Adjective (Comparative)";
    if (k.indexOf("noun") >= 0) return POS_MAP["noun"];
    if (k.indexOf("verb") >= 0) return POS_MAP["verb"];
    if (k.indexOf("adj") >= 0) return POS_MAP["adjective"];
    if (k.indexOf("adv") >= 0) return POS_MAP["adverb"];
    if (k.indexOf("prep") >= 0) return POS_MAP["preposition"];
    if (k.indexOf("pron") >= 0) return POS_MAP["pronoun"];
    if (k.indexOf("conj") >= 0) return POS_MAP["conjunction"];
    if (k.indexOf("det") >= 0 || k == "art" || k.indexOf("article") >= 0) return POS_MAP["determiner"];
    if (k.indexOf("num") >= 0) return POS_MAP["number"];
    if (k.indexOf("interj") >= 0) return POS_MAP["interjection"];
    return String(raw);
  }

  /* High-frequency English -> Hebrew + POS dictionary */
  var D = {
    "a": ["אחד / (מילת סתמיות)", "article"],
    "an": ["אחד / (מילת סתמיות)", "article"],
    "the": ["ה- (ה׳ הידיעה)", "article"],
    "this": ["זה / זאת", "determiner"],
    "that": ["הזה / ש-", "determiner"],
    "these": ["אלה", "determiner"],
    "those": ["ההם / אלה", "determiner"],
    "my": ["שלי", "pronoun"],
    "your": ["שלך / שלכם", "pronoun"],
    "his": ["שלו", "pronoun"],
    "her": ["שלה / אותה", "pronoun"],
    "its": ["שלו / שלה (לחפץ או חיה)", "pronoun"],
    "our": ["שלנו", "pronoun"],
    "their": ["שלהם / שלהן", "pronoun"],
    "i": ["אני", "pronoun"],
    "you": ["אתה / את / אתם", "pronoun"],
    "he": ["הוא", "pronoun"],
    "she": ["היא", "pronoun"],
    "it": ["זה / הוא / היא", "pronoun"],
    "we": ["אנחנו", "pronoun"],
    "they": ["הם / הן", "pronoun"],
    "me": ["אותי / לי", "pronoun"],
    "him": ["אותו / לו", "pronoun"],
    "us": ["אותנו / לנו", "pronoun"],
    "them": ["אותם / להם", "pronoun"],
    "who": ["מי / אשר", "pronoun"],
    "what": ["מה", "pronoun"],
    "which": ["איזה / אשר", "pronoun"],
    "where": ["איפה / היכן", "adverb"],
    "when": ["מתי / כאשר", "adverb"],
    "why": ["למה / מדוע", "adverb"],
    "how": ["איך / כיצד", "adverb"],
    "whose": ["של מי", "pronoun"],
    "myself": ["עצמי", "pronoun"],
    "yourself": ["עצמך", "pronoun"],
    "himself": ["עצמו", "pronoun"],
    "herself": ["עצמה", "pronoun"],
    "themselves": ["עצמם", "pronoun"],
    "everyone": ["כולם", "pronoun"],
    "everybody": ["כולם", "pronoun"],
    "someone": ["מישהו", "pronoun"],
    "anyone": ["כל אחד / מישהו", "pronoun"],
    "nobody": ["אף אחד", "pronoun"],
    "nothing": ["כלום", "pronoun"],
    "something": ["משהו", "pronoun"],
    "everything": ["הכול", "pronoun"],
    "and": ["ו-", "conjunction"],
    "or": ["או", "conjunction"],
    "but": ["אבל", "conjunction"],
    "so": ["לכן / כל כך", "conjunction"],
    "because": ["כי / מפני ש-", "conjunction"],
    "if": ["אם", "conjunction"],
    "while": ["בזמן ש-", "conjunction"],
    "although": ["למרות ש-", "conjunction"],
    "though": ["למרות ש-", "conjunction"],
    "however": ["עם זאת / אולם", "adverb"],
    "therefore": ["לכן / לפיכך", "adverb"],
    "also": ["גם", "adverb"],
    "too": ["גם / יותר מדי", "adverb"],
    "very": ["מאוד", "adverb"],
    "really": ["באמת / ממש", "adverb"],
    "just": ["רק / בדיוק", "adverb"],
    "only": ["רק", "adverb"],
    "still": ["עדיין", "adverb"],
    "already": ["כבר", "adverb"],
    "yet": ["עדיין / כבר", "adverb"],
    "never": ["אף פעם לא", "adverb"],
    "always": ["תמיד", "adverb"],
    "often": ["לעיתים קרובות", "adverb"],
    "usually": ["בדרך כלל", "adverb"],
    "sometimes": ["לפעמים", "adverb"],
    "soon": ["בקרוב", "adverb"],
    "now": ["עכשיו", "adverb"],
    "today": ["היום", "adverb"],
    "yesterday": ["אתמול", "adverb"],
    "tomorrow": ["מחר", "adverb"],
    "here": ["כאן", "adverb"],
    "there": ["שם", "adverb"],
    "then": ["אז / אחר כך", "adverb"],
    "again": ["שוב", "adverb"],
    "together": ["ביחד", "adverb"],
    "well": ["היטב / טוב", "adverb"],
    "even": ["אפילו", "adverb"],
    "almost": ["כמעט", "adverb"],
    "enough": ["מספיק", "adverb"],
    "more": ["יותר", "adverb"],
    "most": ["הכי / רוב", "adverb"],
    "less": ["פחות", "adverb"],
    "much": ["הרבה", "determiner"],
    "many": ["הרבה / רבים", "determiner"],
    "some": ["כמה / קצת", "determiner"],
    "any": ["כלשהו / אף", "determiner"],
    "all": ["כל / כולם", "determiner"],
    "every": ["כל", "determiner"],
    "each": ["כל אחד", "determiner"],
    "other": ["אחר", "adjective"],
    "another": ["עוד אחד / אחר", "determiner"],
    "both": ["שניהם", "determiner"],
    "few": ["מעטים / כמה", "determiner"],
    "several": ["מספר / כמה", "determiner"],
    "no": ["לא / אין", "determiner"],
    "not": ["לא", "adverb"],
    "yes": ["כן", "interjection"],
    "in": ["ב- / בתוך", "preposition"],
    "on": ["על / ב-", "preposition"],
    "at": ["ב- / אצל", "preposition"],
    "to": ["ל- / אל", "preposition"],
    "for": ["עבור / בשביל / במשך", "preposition"],
    "of": ["של", "preposition"],
    "with": ["עם", "preposition"],
    "without": ["בלי / ללא", "preposition"],
    "from": ["מ- / מאת", "preposition"],
    "by": ["על ידי / ליד", "preposition"],
    "about": ["על / בערך", "preposition"],
    "into": ["לתוך", "preposition"],
    "out": ["החוצה / מחוץ", "adverb"],
    "up": ["למעלה", "adverb"],
    "down": ["למטה", "adverb"],
    "over": ["מעל / יותר מ-", "preposition"],
    "under": ["מתחת", "preposition"],
    "between": ["בין", "preposition"],
    "among": ["בקרב / בין", "preposition"],
    "through": ["דרך / באמצעות", "preposition"],
    "during": ["במהלך", "preposition"],
    "before": ["לפני", "preposition"],
    "after": ["אחרי", "preposition"],
    "since": ["מאז / מפני ש-", "preposition"],
    "until": ["עד ש-", "preposition"],
    "around": ["מסביב / בערך", "preposition"],
    "near": ["ליד / קרוב ל-", "preposition"],
    "against": ["נגד", "preposition"],
    "across": ["לרוחב / מעבר ל-", "preposition"],
    "behind": ["מאחורי", "preposition"],
    "inside": ["בפנים / בתוך", "preposition"],
    "outside": ["בחוץ / מחוץ ל-", "preposition"],
    "than": ["מאשר", "conjunction"],
    "as": ["כמו / כאשר / כ-", "conjunction"],
    "like": ["כמו / לאהוב", "preposition"],
    "am": ["(פועל הוויה - אני)", "verb"],
    "is": ["הוא / היא / נמצא (פועל הוויה)", "verb"],
    "are": ["הם / הן / נמצאים (פועל הוויה)", "verb"],
    "was": ["היה / הייתה", "verb"],
    "were": ["היו", "verb"],
    "be": ["להיות", "verb"],
    "been": ["היה / היו (צורת V3)", "verb"],
    "being": ["להיות / היות", "verb"],
    "have": ["יש ל- / להחזיק", "verb"],
    "has": ["יש ל- (יחיד)", "verb"],
    "had": ["היה ל-", "verb"],
    "do": ["לעשות / (פועל עזר)", "verb"],
    "does": ["עושה / (פועל עזר)", "verb"],
    "did": ["עשה / (פועל עזר בעבר)", "verb"],
    "done": ["נעשה / גמור", "verb"],
    "don't": ["לא (בהווה)", "auxiliary"],
    "doesn't": ["לא (בהווה יחיד)", "auxiliary"],
    "didn't": ["לא (בעבר)", "auxiliary"],
    "isn't": ["אינו / אינה", "verb"],
    "aren't": ["אינם / אינן", "verb"],
    "wasn't": ["לא היה / לא הייתה", "verb"],
    "weren't": ["לא היו", "verb"],
    "haven't": ["לא (Present Perfect)", "auxiliary"],
    "hasn't": ["לא (Present Perfect יחיד)", "auxiliary"],
    "can": ["יכול", "modal"],
    "can't": ["לא יכול", "modal"],
    "cannot": ["לא יכול", "modal"],
    "could": ["יכול היה / אפשר", "modal"],
    "will": ["(עתיד) י- / א-", "modal"],
    "won't": ["לא י- (עתיד)", "modal"],
    "would": ["היה (תנאי / בקשה)", "modal"],
    "should": ["צריך / כדאי", "modal"],
    "must": ["חייב", "modal"],
    "may": ["עשוי / מותר", "modal"],
    "might": ["עלול / אולי י-", "modal"],
    "go": ["ללכת / לנסוע", "verb"],
    "goes": ["הולך / נוסע", "verb"],
    "went": ["הלך / נסע", "verb"],
    "gone": ["הלך (V3)", "verb"],
    "going": ["הולך / עומד ל-", "verb"],
    "come": ["לבוא", "verb"],
    "came": ["בא", "verb"],
    "make": ["להכין / ליצור / לגרום", "verb"],
    "made": ["הכין / יצר / עשוי", "verb"],
    "take": ["לקחת", "verb"],
    "took": ["לקח", "verb"],
    "taken": ["נלקח / לקח (V3)", "verb"],
    "give": ["לתת", "verb"],
    "gave": ["נתן", "verb"],
    "given": ["ניתן / נתן (V3)", "verb"],
    "get": ["לקבל / להשיג / להגיע", "verb"],
    "got": ["קיבל / השיג", "verb"],
    "see": ["לראות", "verb"],
    "saw": ["ראה", "verb"],
    "seen": ["נראה / ראה (V3)", "verb"],
    "know": ["לדעת / להכיר", "verb"],
    "knew": ["ידע", "verb"],
    "known": ["ידוע", "verb"],
    "think": ["לחשוב", "verb"],
    "thought": ["חשב / מחשבה", "verb"],
    "say": ["לומר", "verb"],
    "says": ["אומר", "verb"],
    "said": ["אמר", "verb"],
    "tell": ["לספר / לומר", "verb"],
    "told": ["סיפר / אמר", "verb"],
    "find": ["למצוא", "verb"],
    "found": ["מצא / נמצא", "verb"],
    "use": ["להשתמש", "verb"],
    "used": ["השתמש / משומש", "verb"],
    "work": ["לעבוד / עבודה", "verb"],
    "play": ["לשחק / לנגן", "verb"],
    "learn": ["ללמוד", "verb"],
    "study": ["ללמוד / מחקר", "verb"],
    "read": ["לקרוא", "verb"],
    "write": ["לכתוב", "verb"],
    "wrote": ["כתב", "verb"],
    "written": ["כתוב / נכתב", "verb"],
    "speak": ["לדבר", "verb"],
    "spoke": ["דיבר", "verb"],
    "talk": ["לדבר / לשוחח", "verb"],
    "help": ["לעזור / עזרה", "verb"],
    "want": ["לרצות", "verb"],
    "need": ["להזדקק / צריך", "verb"],
    "feel": ["להרגיש", "verb"],
    "felt": ["הרגיש", "verb"],
    "try": ["לנסות", "verb"],
    "keep": ["לשמור / להמשיך", "verb"],
    "kept": ["שמר", "verb"],
    "start": ["להתחיל", "verb"],
    "begin": ["להתחיל", "verb"],
    "began": ["התחיל", "verb"],
    "show": ["להראות / מופע", "verb"],
    "live": ["לגור / לחיות", "verb"],
    "love": ["לאהוב / אהבה", "verb"],
    "enjoy": ["ליהנות", "verb"],
    "eat": ["לאכול", "verb"],
    "ate": ["אכל", "verb"],
    "drink": ["לשתות", "verb"],
    "sleep": ["לישון / שינה", "verb"],
    "walk": ["ללכת ברגל / הליכה", "verb"],
    "run": ["לרוץ / לנהל", "verb"],
    "ran": ["רץ", "verb"],
    "buy": ["לקנות", "verb"],
    "bought": ["קנה", "verb"],
    "bring": ["להביא", "verb"],
    "brought": ["הביא", "verb"],
    "build": ["לבנות", "verb"],
    "built": ["בנה / בנוי", "verb"],
    "spend": ["לבלות / להוציא כסף", "verb"],
    "spent": ["בילה / הוציא", "verb"],
    "become": ["להפוך ל-", "verb"],
    "became": ["הפך ל-", "verb"],
    "change": ["לשנות / שינוי", "verb"],
    "move": ["לזוז / לעבור דירה", "verb"],
    "open": ["לפתוח / פתוח", "verb"],
    "close": ["לסגור / קרוב", "verb"],
    "visit": ["לבקר / ביקור", "verb"],
    "watch": ["לצפות / שעון יד", "verb"],
    "listen": ["להקשיב", "verb"],
    "look": ["להסתכל / להיראות", "verb"],
    "ask": ["לשאול / לבקש", "verb"],
    "answer": ["לענות / תשובה", "verb"],
    "call": ["לקרוא / להתקשר", "verb"],
    "meet": ["לפגוש", "verb"],
    "met": ["פגש", "verb"],
    "wait": ["לחכות", "verb"],
    "leave": ["לעזוב / להשאיר", "verb"],
    "left": ["עזב / שמאל", "verb"],
    "stay": ["להישאר", "verb"],
    "grow": ["לגדול / לגדל", "verb"],
    "grew": ["גדל", "verb"],
    "share": ["לשתף / לחלוק", "verb"],
    "create": ["ליצור", "verb"],
    "save": ["לחסוך / להציל / לשמור", "verb"],
    "protect": ["להגן", "verb"],
    "improve": ["לשפר", "verb"],
    "believe": ["להאמין", "verb"],
    "agree": ["להסכים", "verb"],
    "decide": ["להחליט", "verb"],
    "explain": ["להסביר", "verb"],
    "choose": ["לבחור", "verb"],
    "chose": ["בחר", "verb"],
    "support": ["לתמוך / תמיכה", "verb"],
    "one": ["אחד", "number"],
    "two": ["שניים", "number"],
    "three": ["שלושה", "number"],
    "four": ["ארבעה", "number"],
    "five": ["חמישה", "number"],
    "six": ["שישה", "number"],
    "seven": ["שבעה", "number"],
    "eight": ["שמונה", "number"],
    "nine": ["תשעה", "number"],
    "ten": ["עשרה", "number"],
    "hundred": ["מאה", "number"],
    "thousand": ["אלף", "number"],
    "first": ["ראשון", "adjective"],
    "second": ["שני / שנייה", "adjective"],
    "third": ["שלישי", "adjective"],
    "last": ["אחרון", "adjective"],
    "next": ["הבא", "adjective"],
    "new": ["חדש", "adjective"],
    "old": ["ישן / זקן", "adjective"],
    "good": ["טוב", "adjective"],
    "better": ["טוב יותר", "adjective"],
    "best": ["הטוב ביותר", "adjective"],
    "bad": ["רע / גרוע", "adjective"],
    "big": ["גדול", "adjective"],
    "small": ["קטן", "adjective"],
    "large": ["גדול / רחב", "adjective"],
    "little": ["קטן / מעט", "adjective"],
    "long": ["ארוך", "adjective"],
    "short": ["קצר / נמוך", "adjective"],
    "high": ["גבוה", "adjective"],
    "low": ["נמוך", "adjective"],
    "great": ["נהדר / גדול", "adjective"],
    "important": ["חשוב", "adjective"],
    "different": ["שונה", "adjective"],
    "same": ["אותו הדבר", "adjective"],
    "easy": ["קל", "adjective"],
    "hard": ["קשה", "adjective"],
    "difficult": ["קשה", "adjective"],
    "happy": ["שמח", "adjective"],
    "fun": ["כיף / מהנה", "noun"],
    "interesting": ["מעניין", "adjective"],
    "young": ["צעיר", "adjective"],
    "free": ["חינם / חופשי", "adjective"],
    "true": ["נכון / אמיתי", "adjective"],
    "false": ["שקרי / לא נכון", "adjective"],
    "right": ["נכון / ימין / זכות", "adjective"],
    "wrong": ["שגוי / לא נכון", "adjective"],
    "clean": ["נקי / לנקות", "adjective"],
    "healthy": ["בריא", "adjective"],
    "safe": ["בטוח", "adjective"],
    "fast": ["מהיר / מהר", "adjective"],
    "slow": ["איטי", "adjective"],
    "early": ["מוקדם", "adverb"],
    "late": ["מאוחר", "adverb"],
    "popular": ["פופולרי / אהוד", "adjective"],
    "modern": ["מודרני", "adjective"],
    "local": ["מקומי", "adjective"],
    "public": ["ציבורי", "adjective"],
    "people": ["אנשים", "noun"],
    "person": ["אדם", "noun"],
    "time": ["זמן / פעם", "noun"],
    "day": ["יום", "noun"],
    "week": ["שבוע", "noun"],
    "month": ["חודש", "noun"],
    "year": ["שנה", "noun"],
    "morning": ["בוקר", "noun"],
    "afternoon": ["אחר הצהריים", "noun"],
    "evening": ["ערב", "noun"],
    "night": ["לילה", "noun"],
    "world": ["עולם", "noun"],
    "life": ["חיים", "noun"],
    "school": ["בית ספר", "noun"],
    "student": ["תלמיד / סטודנט", "noun"],
    "students": ["תלמידים", "noun"],
    "teacher": ["מורה", "noun"],
    "class": ["כיתה / שיעור", "noun"],
    "friend": ["חבר", "noun"],
    "friends": ["חברים", "noun"],
    "family": ["משפחה", "noun"],
    "home": ["בית", "noun"],
    "house": ["בית", "noun"],
    "city": ["עיר", "noun"],
    "town": ["עיירה / עיר", "noun"],
    "country": ["מדינה / ארץ", "noun"],
    "place": ["מקום", "noun"],
    "way": ["דרך", "noun"],
    "thing": ["דבר", "noun"],
    "idea": ["רעיון", "noun"],
    "problem": ["בעיה", "noun"],
    "question": ["שאלה", "noun"],
    "story": ["סיפור", "noun"],
    "book": ["ספר", "noun"],
    "water": ["מים", "noun"],
    "food": ["אוכל / מזון", "noun"],
    "money": ["כסף", "noun"],
    "child": ["ילד / ילדה", "noun"],
    "children": ["ילדים", "noun"],
    "man": ["גבר / איש", "noun"],
    "woman": ["אישה", "noun"],
    "boy": ["ילד / נער", "noun"],
    "girl": ["ילדה / נערה", "noun"],
    "teenager": ["נער / נערה מתבגרים", "noun"],
    "teenagers": ["בני נוער", "noun"],
    "parent": ["הורה", "noun"],
    "parents": ["הורים", "noun"],
    "mother": ["אמא", "noun"],
    "father": ["אבא", "noun"],
    "brother": ["אח", "noun"],
    "sister": ["אחות", "noun"],
    "dog": ["כלב", "noun"],
    "cat": ["חתול", "noun"],
    "park": ["פארק", "noun"],
    "garden": ["גינה / גן", "noun"],
    "tree": ["עץ", "noun"],
    "nature": ["טבע", "noun"],
    "environment": ["סביבה", "noun"],
    "planet": ["כוכב לכת", "noun"],
    "earth": ["כדור הארץ", "noun"],
    "phone": ["טלפון", "noun"],
    "computer": ["מחשב", "noun"],
    "internet": ["אינטרנט", "noun"],
    "technology": ["טכנולוגיה", "noun"],
    "music": ["מוזיקה", "noun"],
    "sport": ["ספורט", "noun"],
    "game": ["משחק", "noun"],
    "team": ["קבוצה / צוות", "noun"],
    "club": ["מועדון", "noun"],
    "group": ["קבוצה", "noun"],
    "project": ["פרויקט", "noun"],
    "community": ["קהילה", "noun"],
    "opinion": ["דעה", "noun"],
    "example": ["דוגמה", "noun"],
    "reason": ["סיבה", "noun"],
    "result": ["תוצאה", "noun"],
    "future": ["עתיד", "noun"],
    "past": ["עבר", "noun"],
    "health": ["בריאות", "noun"],
    "energy": ["אנרגיה", "noun"],
    "job": ["עבודה / משרה", "noun"],
    "car": ["מכונית", "noun"],
    "bus": ["אוטובוס", "noun"],
    "text": ["טקסט", "noun"],
    "paragraph": ["פסקה", "noun"],
    "wash": ["לשטוף", "verb"],
    "sort": ["למיין", "verb"],
    "spin": ["לטוות / להסתובב", "verb"],
    "throw": ["לזרוק", "verb"],
    "according": ["לפי / בהתאם ל-", "preposition"],
    "library": ["ספרייה", "noun"],
    "libraries": ["ספריות", "noun"],
    "borrow": ["להשאיל / ללוות", "verb"],
    "borrowing": ["השאלה / להשאיל", "verb"],
    "buying": ["קנייה / לקנות", "verb"],
    "instead": ["במקום", "adverb"],
    "quiet": ["שקט", "adjective"],
    "building": ["בניין / בנייה", "noun"],
    "filled": ["מלא / ממולא", "adjective"],
    "books": ["ספרים", "noun"],
    "cities": ["ערים", "noun"],
    "useful": ["שימושי", "adjective"],
    "everyday": ["יומיומי", "adjective"],
    "members": ["חברים (בארגון)", "noun"],
    "electric": ["חשמלי", "adjective"],
    "machines": ["מכונות", "noun"],
    "board": ["לוח", "noun"]
  };

  function normalizeWord(raw) {
    return String(raw || "").toLowerCase().replace(/’/g, "'");
  }

  function cleanWord(raw) {
    return normalizeWord(raw)
      .replace(/^[^a-z\u00c0-\u024f']+|[^a-z\u00c0-\u024f']+$/gi, "")
      .replace(/'s$/, "");
  }

  var IRREGULAR = {
    went:"go", gone:"go", came:"come", made:"make", took:"take", taken:"take", gave:"give", given:"give",
    got:"get", gotten:"get", saw:"see", seen:"see", knew:"know", known:"know", thought:"think", said:"say",
    told:"tell", found:"find", wrote:"write", written:"write", spoke:"speak", spoken:"speak", felt:"feel",
    kept:"keep", began:"begin", begun:"begin", ate:"eat", eaten:"eat", ran:"run", bought:"buy",
    brought:"bring", built:"build", spent:"spend", became:"become", met:"meet", left:"leave", grew:"grow",
    grown:"grow", chose:"choose", chosen:"choose", spun:"spin", woven:"weave", threw:"throw", thrown:"throw",
    sold:"sell", did:"do", done:"do", had:"have", heard:"hear", drank:"drink", drunk:"drink", drove:"drive",
    driven:"drive", flew:"fly", flown:"fly", hid:"hide", hidden:"hide", broke:"break", broken:"break",
    caught:"catch", taught:"teach", sent:"send", lost:"lose", sat:"sit", stood:"stand", understood:"understand",
    won:"win", wore:"wear", worn:"wear", swam:"swim", sang:"sing", fell:"fall", fallen:"fall", held:"hold",
    led:"lead", paid:"pay", cut:"cut", children:"child", people:"person", men:"man", women:"woman",
    teeth:"tooth", feet:"foot", mice:"mouse"
  };

  function candidateForms(w) {
    var list = [w];
    if (IRREGULAR[w] && IRREGULAR[w] !== w) list.push(IRREGULAR[w]);
    if (w.endsWith("ies") && w.length > 4) list.push(w.slice(0, -3) + "y");
    if (w.endsWith("ied") && w.length > 4) list.push(w.slice(0, -3) + "y");
    if (w.endsWith("es") && w.length > 3) list.push(w.slice(0, -2));
    if (w.endsWith("s") && w.length > 3 && !w.endsWith("ss")) list.push(w.slice(0, -1));
    if (w.endsWith("ed") && w.length > 4) {
      list.push(w.slice(0, -2));
      list.push(w.slice(0, -1));
      if (w.length > 5 && w[w.length - 3] === w[w.length - 4]) list.push(w.slice(0, -3));
    }
    if (w.endsWith("ing") && w.length > 5) {
      list.push(w.slice(0, -3));
      list.push(w.slice(0, -3) + "e");
      if (w.length > 6 && w[w.length - 4] === w[w.length - 5]) list.push(w.slice(0, -4));
    }
    if (w.endsWith("ly") && w.length > 4) list.push(w.slice(0, -2));
    if (w.endsWith("er") && w.length > 4) { list.push(w.slice(0, -2)); list.push(w.slice(0, -1)); }
    if (w.endsWith("est") && w.length > 5) { list.push(w.slice(0, -3)); list.push(w.slice(0, -2)); }
    return list;
  }

  function isPassiveContext(w, sentence) {
    var ws = normalizeWord(sentence).match(/[a-z\u00c0-\u024f']+/g) || [];
    var i = ws.indexOf(w);
    if (i < 0) return false;
    var sawVerbChain = false;
    for (var j = i - 1; j >= 0 && j >= i - 7; j--) {
      var p = ws[j];
      if (/^(am|is|are|was|were|be|been|being|get|gets|got)$/.test(p)) return true;
      if (j !== i - 1 && (p === "and" || p === "or")) { sawVerbChain = true; continue; }
      if (/^(not|also|often|already|still|never|always|usually|widely|first|then)$/.test(p) || /ly$/.test(p)) continue;
      if (/ed$/.test(p) || IRREGULAR[p]) continue;
      break;
    }
    return false;
  }

  function inflectedPos(w, basePos, sentence) {
    var bp = String(basePos || "").toLowerCase();
    if (bp.indexOf("noun") >= 0 && bp.indexOf("pronoun") < 0 &&
        (/s$/.test(w) || /^(children|men|women|teeth|feet|mice)$/.test(w))) return formatPos("noun (plural)");
    if (bp.indexOf("adjective") >= 0 && /(er|est)$/.test(w)) return formatPos("adjective (comparative)");
    if (bp.indexOf("verb") >= 0) {
      if (/ing$/.test(w)) return formatPos("verb (present participle)");
      if (IRREGULAR[w] && /s$/.test(w) === false) {
        return isPassiveContext(w, sentence) ? formatPos("verb (past participle, passive)") : "פועל (צורת עבר / בינוני פעול) · Verb (Past)";
      }
      if (/ed$/.test(w)) {
        return isPassiveContext(w, sentence) ? formatPos("verb (past participle, passive)") : "פועל (צורת עבר / בינוני פעול) · Verb (Past / Participle)";
      }
      if (/s$/.test(w)) return formatPos("verb (present)");
    }
    if (/ly$/.test(w)) return formatPos("adverb");
    return formatPos(basePos);
  }

  function exact(key, glossary) {
    if (glossary && Object.prototype.hasOwnProperty.call(glossary, key)) {
      var g = glossary[key];
      if (g && g.he) return { he: g.he, rawPos: g.pos || "", pos: formatPos(g.pos), base: g.base && g.base !== key ? g.base : null, derived: false };
    }
    return null;
  }

  function basic(key) {
    if (Object.prototype.hasOwnProperty.call(D, key)) return { he: D[key][0], rawPos: D[key][1], pos: formatPos(D[key][1]), base: null, derived: false };
    return null;
  }

  function isInflected(w) {
    if (IRREGULAR[w] && IRREGULAR[w] !== w) return true;
    return /(ed|ing|ies|es|ly|er|est|s)$/.test(w) && w.length > 3;
  }

  function lookupLocal(rawWord, glossary, sentence) {
    var n = normalizeWord(rawWord);
    var w = cleanWord(rawWord);
    if (!w) return null;
    var hit = exact(n, glossary) || exact(w, glossary);
    // Prefer exact matches (including the built-in dictionary) over any stripped form.
    var b = basic(w);
    if (hit && b && hit.rawPos === "") hit = null;
    if (hit) {
      if (/['’]s$/.test(n) && hit && !exact(n, glossary)) {
        return { he: "של " + hit.he, pos: "שייכות · Possessive", base: w, derived: false };
      }
      // An older glossary could store an inflected verb with a generic label; keep its translation.
      return hit;
    }
    if (b) {
      if (/['’]s$/.test(n)) return { he: "של " + b.he, pos: "שייכות · Possessive", base: w, derived: false };
      return b;
    }
    var forms = candidateForms(w).slice(1);
    for (var i = 0; i < forms.length; i++) {
      var f = forms[i];
      var m = exact(f, glossary) || basic(f);
      if (m) {
        var root = m.base || f;
        return {
          he: "צורת יסוד: \u2066" + root + "\u2069 — " + m.he,
          pos: inflectedPos(w, m.rawPos, sentence),
          base: root,
          derived: true
        };
      }
    }
    return null;
  }

  function lookupBankContext(text, rawWord, sentence, tokenIndex) {
    var data = global.RT_BANK_CONTEXT;
    if (!data || !text || text.source !== "bank") return null;
    var t = data.texts[text.id];
    var arr = t && t[sentence];
    if (!arr || tokenIndex < 0 || tokenIndex >= arr.length) return null;
    var e = data.entries[arr[tokenIndex]];
    if (!e) return null;
    return { he: e[0], pos: formatPos(e[1]), base: e[2] || null, derived: false, contextual: true };
  }

  function guessPos(rawWord, sentence) {
    var w = cleanWord(rawWord);
    if (!w) return "—";
    if (/(tion|sion|ment|ness|ity|ance|ence|ship|ism|ist)$/.test(w)) return formatPos("noun");
    if (/(ed)$/.test(w) && w.length > 4) return isPassiveContext(w, sentence) ? formatPos("verb (past participle, passive)") : "פועל (צורת עבר / בינוני פעול) · Verb (Past / Participle)";
    if (/(ing)$/.test(w) && w.length > 4) return formatPos("verb (present participle)");
    if (IRREGULAR[w] && IRREGULAR[w] !== w) return isPassiveContext(w, sentence) ? formatPos("verb (past participle, passive)") : formatPos("verb (past)");
    if (/(ous|ful|less|able|ible|ive|ic|ory)$/.test(w)) return formatPos("adjective");
    if (/(ly)$/.test(w) && w.length > 4) return formatPos("adverb");
    if (/(ize|ise|ify|ate)$/.test(w) && w.length > 4) return formatPos("verb");
    return "—";
  }

  global.RT_DICT = {
    POS_MAP: POS_MAP,
    formatPos: formatPos,
    cleanWord: cleanWord,
    normalizeWord: normalizeWord,
    lookupLocal: lookupLocal,
    lookupBankContext: lookupBankContext,
    isPassiveContext: isPassiveContext,
    isInflected: isInflected,
    guessPos: guessPos
  };
})(window);
