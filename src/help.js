/* ===================================================================================
   ❓ עזרה — "איך עושים את זה?" (אורי, 2.12.2026: "תבנה חלונית help שיוכלו לשאול אותה שאלות והיא תראה איך עושים את זה בתוכנה")
   1. HELP_KB — מדריך התוכנה: נושא, שלבים (מילות המפתח לחיפוש ב-HELP_KW), ורשימת "הראה לי" (סלקטור של הכפתור + כיתוב).
      הסלקטורים לפי id / onclick ולא לפי טקסט — כך הם עובדים גם באנגלית.
   2. השאלה נשלחת ל-Claude (/api/ai) יחד עם המדריך; הוא עונה רק מתוך המדריך ומחזיר את הנושאים המתאימים.
      בלי AI (אין מפתח / תקלה) — חיפוש לפי מילות מפתח במדריך.
   3. "👁 הראה לי" — סיור על המסך: התפריט נפתח, והכפתור מואר בטבעת מהבהבת עם כיתוב, שלב אחרי שלב.
   כלל: כשמוסיפים/משנים כפתור או זרימה בתוכנה — מעדכנים כאן את הנושא (אחרת העזרה מלמדת משהו שכבר לא קיים).
   helpSelfTest() בקונסול מחזיר סלקטורים שלא נמצאו.
   =================================================================================== */
const HELP_KB = [
  { id: 'wizard', t: 'התחלה מהירה — האשף',
    steps: ['לחץ על "⚡ אשף" בכותרת.', 'האשף מוביל שלב אחרי שלב: תכנית → כיול → אזור → מערכת → חיווט → הצעה → דוח.', 'בכל שלב ממלאים מה שמבוקש ולוחצים "הבא ◀". אפשר לחזור לשלב קודם בלחיצה על שמו בשורת השלבים.'],
    show: [['#wizBtn', 'האשף — מוביל שלב אחרי שלב']] },
  { id: 'project', t: 'פרויקט חדש, חיפוש, שכפול ומחיקה',
    steps: ['פרויקט קיים: הקלד את שמו בשדה "🔍 חפש פרויקט…" ובחר מהרשימה.', 'פרויקט חדש / שכפול / מחיקה: לחץ על "🗂 ▾" ליד שדה החיפוש.', 'שם הפרויקט נערך בשדה שלידו.'],
    show: [['#projSel', 'חיפוש ופתיחת פרויקט'], ['header [onclick*="newProj()"]', 'פרויקט חדש'], ['#projName', 'שם הפרויקט']] },
  { id: 'upload', t: 'העלאת תכנית (PDF או תמונה)',
    steps: ['הדרך הקצרה: "⚡ אשף" → שלב "תכנית" → בחר קובץ PDF או תמונה.', 'קנה המידה שכתוב בתכנית נמצא אוטומטית מיד אחרי ההעלאה.', 'בלי תכנית: באותו שלב אפשר "חדר לפי מידות" או "שרטט תכנית".'],
    show: [['#wizBtn', 'האשף → שלב "תכנית"']] },
  { id: 'scale', t: 'כיול קנה מידה',
    steps: ['אחרי העלאה התוכנה מחפשת את קנה המידה שכתוב בתכנית ומכיילת לבד.', 'אם לא נמצא: באשף, שלב "כיול" — הקלד את המספר בשדה "קנה מידה בשרטוט 1 : __" ולחץ "הבא".', 'אין קנה מידה כתוב? באותו שלב לחץ "📏 אין קנה מידה? מדוד 2 נקודות" ולחץ על שתי נקודות שהמרחק ביניהן ידוע.'],
    show: [['#wizBtn', 'האשף → שלב "כיול"']] },
  { id: 'zones', t: 'סימון אזורי סאונד',
    steps: ['באשף, שלב "אזור".', '"➕ צייר אזור" — נקר נקודות סביב האזור; לחיצה על הנקודה הראשונה סוגרת.', '"🪄 מלא חדר בלחיצה" — לחיצה בתוך חדר והאזור מתמלא עד הקירות.', 'לכל אזור: שם, "🎯 תכלית ועוצמת יעד" ו"🎚 מה מנגן באזור?" — בלי אלה אי אפשר להמשיך.'],
    show: [['#wizBtn', 'האשף → שלב "אזור"'], ['#zoneDd', 'האזור שעובדים עליו עכשיו']] },
  { id: 'ai', t: 'בניית מערכת עם AI — 3 חלופות',
    steps: ['באשף, שלב "מערכת" → "🤖 בנה לי מערכת עם AI".', 'מתקבלות 3 חלופות (חסכוני / מומלץ / רמה גבוהה) עם תרשים פריסה, אחוז כיסוי ומחיר.', 'לחץ "✓ בחר — בנה והכנס להצעת המחיר" בחלופה שמתאימה: הרמקולים מוצבים על התכנית והשורות נכנסות להצעה.'],
    show: [['#wizBtn', 'האשף → שלב "מערכת" → בנה לי מערכת עם AI']] },
  { id: 'system', t: 'בחירת מערכת או קיט ידנית',
    steps: ['באשף, שלב "מערכת" → "🎛 בחר מערכת — הצעות לפי מותג · קיטים · מוצרים", או חפש קיט/רמקול בשדה שמתחת.', 'אחרי הבחירה: "🚀 בנה מערכת שלמה — רמקולים, מגברים, ארון, עמדה וחיווט".'],
    show: [['#wizBtn', 'האשף → שלב "מערכת"']] },
  { id: 'additem', t: 'הוספת מוצר מהקטלוג להצעה',
    steps: ['בטבלת "🧾 הצעת מחיר" שבתחתית המסך הקלד בשדה החיפוש שם מוצר, קיט או מק"ט.', 'לחיצה על תוצאה מוסיפה אותה להצעה ומפעילה נעיצה על התכנית (Esc מסיים).'],
    show: [['#dock input[type="text"], #dock input:not([type])', 'חיפוש מוצר או קיט'], ['[onclick="showKits()"]', 'קיטים מוכנים']] },
  { id: 'generic', t: 'פריט כללי — מוצר שלא בקטלוג',
    steps: ['בסרגל הצעת המחיר לחץ "➕ פריט כללי".', 'בחר סוג: רמקול / סאב / מגבר / פרוססור / אחר.', 'מלא שם, כמות, מחיר והנתונים הטכניים (זווית פיזור והספק לרמקול; ערוצים והספק למגבר; כניסות ויציאות לפרוססור).', 'לחץ "➕ הוסף להצעה" וגרור את השורה לתכנית או לארון.'],
    show: [['[onclick="genItemDialog()"]', 'פריט כללי']] },
  { id: 'offeralt', t: 'חלופות להצעה — אותן כמויות במותג זול יותר ובמותג יקר יותר',
    steps: ['סיים את ההצעה, ובסרגל הצעת המחיר לחץ "🔀 חלופות".', 'בחלון: לכל רמקול, סאב ומגבר בהצעה מוצע דגם מקביל באותו גודל — בעמודה "💰 חלופה זולה" ובעמודה "⭐ חלופה יקרה". הכמויות נשארות.', 'אפשר להחליף את המותג של כל חלופה, ולבחור דגם אחר לכל שורה מהרשימה (או "נשאר כמו בהצעה").', 'שים לב לאזהרות: דגם בגודל אחר, מגבר שלא עומד בכלל ×1.5, מוצר שאין במלאי.', 'לחץ "צור את החלופה הזולה" / "צור את החלופה היקרה" — כל חלופה נשמרת כפרויקט נפרד עם התכנית והחיווט, וההצעה המקורית לא משתנה.', 'בפרויקט החלופה כדאי להריץ בדיקת שלמות ולהתאים מתקני תלייה לדגם החדש.'],
    show: [['[onclick="oaOpen()"]', 'חלופות להצעה']] },
  { id: 'place', t: 'הצבת פריט על התכנית',
    steps: ['בטבלת ההצעה גרור את הידית ⠿ של השורה אל המקום בתכנית (מוצר לארון — אל הארון).', 'או סמן שורות (✓) ולחץ "📍 הוסף לתכנית".', 'לחיצה על תמונת המוצר שבשורה מפעילה נעיצה; ה-i הקטן שעליה פותח תמונה מוגדלת ואת פרטי המוצר.', 'במצב נקירה (📌) מופיע פס כתום מעל התכנית עם שם המוצר: כל לחיצה מציבה אחד; "⏹ סיים" או Esc יוצאים מהמצב.', 'מוקד שכבר על התכנית מזיזים בגרירה; לחיצה עליו פותחת את הפרטים שלו בצד.'],
    show: [['[onclick="addImported()"]', 'הוסף את המסומנים לתכנית']] },
  { id: 'add', t: 'הוספת ארון, מגבר, פאנל או הכנת חשמל',
    steps: ['לחץ "➕ הוסף ▾" בכותרת.', 'בחר: ארון, רמקול/מוקד, מגבר/מוצר לארון, פאנל, הכנת חשמל או כבל.'],
    show: [['#addMenu', 'תפריט ההוספה'], ['[onclick*="pickRackType"]', 'ארון'], ['[onclick*="addRackProduct()"]', 'מגבר / מוצר לארון']] },
  { id: 'wire', t: 'חיווט — טבלת החיווט',
    steps: ['לחץ "⚡ פעולות ▾" → "🔌 טבלת החיווט — יציאות" (רמקולים ↔ מגברים).', 'למקורות נגינה ופרוססור: "🎧 טבלת החיווט — כניסות".', 'מצב המגבר (Stereo / Parallel / Bridge) נבחר לכל זוג ערוצים בטבלת הכניסות, תחת "סיגנל מהפרוססור אל המגברים".', 'בטבלה משייכים כל רמקול ליציאת מגבר ומאשרים — הכבלים נמתחים על התכנית.'],
    show: [['#actBtn', 'פעולות'], ['[onclick="openOutWire()"]', 'טבלת החיווט — יציאות'], ['[onclick="openInWire()"]', 'טבלת החיווט — כניסות']] },
  { id: 'cable', t: 'חיבור כבל ידני בין שני מוצרים',
    steps: ['"➕ הוסף ▾" → "🔗 כבל — חיבור בין שני מוצרים".', 'לחץ על המוצר הראשון ואז על השני.', 'לחיצה על מספר הכבל בוחרת אותו; הפרטים והמחיקה בלשונית "כבלים" בצד.'],
    show: [['#addMenu', 'תפריט ההוספה'], ['[onclick*="wireMode={from:null}"]', 'כבל — חיבור בין שני מוצרים']] },
  { id: 'swap', t: 'החלפת מוצר למוקדים מסומנים',
    steps: ['סמן כמה מוקדים: גרור מלבן על שטח ריק בתכנית סביבם.', 'בחלון "N מוקדים מסומנים" לחץ "🔄 החלף מוצר".', 'חפש את המוצר החדש ואשר — הוא מוחלף בתכנית, בהצעת המחיר ובטבלת החיווט; המיקום והכבלים נשארים.'],
    show: [] },
  { id: 'coverage', t: 'מפת פיזור — כיסוי וזוויות הרמקולים',
    steps: ['"👁 תצוגה ▾" → סמן "🔊 פיזור אקוסטי (מפת SPL וקונוסי כיסוי)".', 'כיוון רמקול משנים בגרירת ידית הכיוון שלו על התכנית.', 'הסרגל בצד התכנית קובע את התכלית שלפיה נצבעת הסקאלה, את השקיפות ואת מרחק הפיזור בתצוגה.', 'להקטין או להגדיל את מרחק הפיזור של רמקול אחד: לחץ על הרמקול → "↔ מרחק הפיזור בתצוגה" (− / + / סליידר); "החל על כל הרמקולים" מעתיק לכולם. זו תצוגה בלבד — החישובים לא משתנים.'],
    show: [['#viewMenu', 'תפריט התצוגה']] },
  { id: 'trunk', t: 'תצוגה נקייה ללקוח — תוואי בלבד',
    steps: ['"👁 תצוגה ▾" → סמן "🛤 תוואי בלבד — בלי לפרט כל כבל".', 'כל מסלול מצויר בקו אחד; העובי והמספר שעל הקו — כמה כבלים עוברים בו.', 'לעריכת החיווט מכבים את המתג. בדוח ללקוח התכנית מופיעה כך אוטומטית.'],
    show: [['#viewMenu', 'תפריט התצוגה']] },
  { id: 'offer', t: 'הצעת המחיר — כמויות, מחירים והערות',
    steps: ['הטבלה "🧾 הצעת מחיר" בתחתית המסך; "▴ הרחב" / "▾" פותחים וסוגרים אותה.', 'כמות, מחיר והערה נערכים ישירות בשורה. סה"כ ההצעה מוצג מתחת לטבלה.', 'מחיקה: סמן שורות (✓) ולחץ 🗑.'],
    show: [['#dock', 'הצעת המחיר']] },
  { id: 'gap', t: 'בדיקת שלמות — "האם שכחתי משהו?"',
    steps: ['מתחת לטבלת ההצעה לחץ "🤔 האם שכחתי משהו? — בדיקת שלמות".', 'הבדיקה מציעה כבלים, מחברים, מתקנים, פס שקעים ועוד לפי מה שעל התכנית — מאשרים מה שרוצים להוסיף.'],
    show: [['[onclick="projGapCheck()"]', 'בדיקת שלמות']] },
  { id: 'erpsend', t: 'שליחת ההצעה ל-ERP',
    steps: ['מתחת לטבלת ההצעה לחץ "📤 שלח הצעה ל-ERP".', 'בחר פרויקט (קיים / חדש) ולקוח, בדוק את שם ההצעה ואופן המשלוח.', 'לחץ "🚀 צור הצעה ופתח את הפרויקט ב-ERP". אם הכפתור מושבת — לחץ על הקישור "כניסה עם KO ERP" שלידו.'],
    show: [['[onclick="sendOffer()"]', 'שלח הצעה ל-ERP']] },
  { id: 'erppull', t: 'משיכת הצעת מחיר קיימת מה-ERP',
    steps: ['"ייבוא ▾" → "🧾 משיכת הצעת מחיר מ-ERP".', 'בחר את ההצעה — הפריטים נכנסים לטבלת ההצעה ומוכנים להצבה על התכנית.', 'האפשרות מופיעה רק למי שקיבל הרשאת משיכה מה-ERP.'],
    show: [['header [onclick*="erpQuotesDialog()"]', 'משיכת הצעת מחיר מ-ERP']] },
  { id: 'report', t: 'דוחות ו-PDF — ללקוח, לחשמלאי ולמתקין',
    steps: ['"ייצוא ▾" → בחר דוח: ללקוח, לחשמלאי, למתקין או הדוח המלא.', 'בתצוגה המקדימה אפשר לעבור בין החלקים, לסדר את המקטעים ("סדר הדוח"), ולהוריד או להדפיס PDF.'],
    show: [['header [onclick*="exportReportPart(\'cust\')"]', 'דוח ללקוח'], ['header [onclick*="exportReportPart(\'all\')"]', 'הדוח המלא']] },
  { id: 'cad', t: 'ייצוא ל-AutoCAD',
    steps: ['"ייצוא ▾" → "📐 שרטוט ל-AutoCAD (DXF)" — נפתח ישירות באוטוקאד.', 'או "📄 תכנית ל-AutoCAD (PDF וקטורי)" — דף התכנית המקורי עם האזורים, הכבלים והמוקדים.'],
    show: [['header [onclick*="exportDXF()"]', 'DXF'], ['header [onclick*="exportPlanPDF()"]', 'PDF וקטורי']] },
  { id: 'json', t: 'ייצוא וייבוא פרויקט (קובץ)',
    steps: ['שמירת הפרויקט כקובץ: "ייצוא ▾" → "💾 ייצוא פרויקט (JSON)".', 'טעינת קובץ כזה: "ייבוא ▾" → "📄 ייבוא פרויקט (JSON)".'],
    show: [['header [onclick*="exportJSON()"]', 'ייצוא פרויקט'], ['header [onclick*="importJSON()"]', 'ייבוא פרויקט']] },
  { id: 'share', t: 'שיתוף פרויקט עם אדם אחר',
    steps: ['לחץ "🔗 שתף" בכותרת.', 'בחר פרויקטים והרשאה, וצור קישור — המוזמן נרשם עם מייל וסיסמה ורואה רק את מה ששותף איתו.', 'הכפתור מופיע לבעלים, לאדמין ולמנהל פרויקטים.'],
    show: [['[onclick="shareDialog()"]', 'שתף']] },
  { id: 'layers', t: 'סאונד / תאורה / וידאו — מעבר בין תחומים',
    steps: ['הכפתורים "🔊 סאונד · 💡 תאורה · 📺 וידאו · 🧩 הכל" בכותרת מחליפים תחום.', 'לכל תחום הצעה, אזורים, כלים ואשף משלו; "הכל" מציג את כולם יחד.'],
    show: [['#layerBar', 'התחומים: סאונד / תאורה / וידאו / הכל']] },
  { id: 'sheets', t: 'כמה תכניות — קומות ומבנים',
    steps: ['בלשונית הצד, תחת "תכניות בפרויקט", לחץ "➕ הוסף תכנית — קומה / מבנה / שרטוט נוסף".', 'כל תכנית מכוילת בנפרד; קו בין קומות: "➕ הוסף ▾" → "🔗 קו בין תכניות (קומות)".'],
    show: [['[onclick="sheetAdd()"]', 'הוסף תכנית'], ['[onclick*="xlinkDlg()"]', 'קו בין תכניות']] },
  { id: 'conduit', t: 'צנרת ותעלות',
    steps: ['"➕ הוסף ▾" → "🛤 צנרת — צינורות, תעלות ומסלולי הכבלים" (או "⚡ פעולות ▾" → "🛤 מסלולי העברה").', 'מגדירים מסלול ומשייכים אליו כבלים; חתך הצינור המומלץ מופיע בדוח לחשמלאי.'],
    show: [['#addMenu [onclick*="routeManager()"]', 'צנרת']] },
  { id: 'dsp', t: 'פריסטים ל-DSP',
    steps: ['"⚡ פעולות ▾" → "🎛 פריסטים ל-DSP".', 'מתקבל דף פריסט לכל פרוססור לפי החיווט שבתכנית.'],
    show: [['#actBtn', 'פעולות'], ['[onclick*="dspPresetDialog()"]', 'פריסטים ל-DSP']] },
  { id: 'kits', t: 'קיטים — רשימה, עריכה ויצירה',
    steps: ['"🧰 קיטים" בסרגל הצעת המחיר (או "⚡ פעולות ▾" → "🧰 קיטים — רשימה, עריכה ויצירה").', 'בחלון קיט לאזור אפשר לשנות כמויות ומוצרים לפני ההוספה להצעה.', '"💾 עדכן את הקיט ברשימת הקיטים" משנה את הקיט עצמו לכל הפרויקטים (יש שאלת וידוא); "➕ בנה קיט חדש לפי רשימה זו" שומר בשם אחר.'],
    show: [['[onclick="showKits()"]', 'קיטים']] },
  { id: 'mount', t: 'אביזרי תלייה ומתקנים',
    steps: ['"⚡ פעולות ▾" → "🪝 אביזרי תלייה לפי הרמקולים".', 'התוכנה מציעה מתקן לכל רמקול; גם "האם שכחתי משהו?" מוסיף מתקנים חסרים.'],
    show: [['#actBtn', 'פעולות'], ['[onclick="mountManager()"]', 'אביזרי תלייה']] },
  { id: 'measure', t: 'מטר — מדידת מרחקים על התכנית',
    steps: ['לחץ "📏 מטר" בכותרת (התכנית חייבת להיות מכוילת).', 'לחץ על נקודות בתכנית: ליד כל מקטע מופיע האורך במטרים, ובסוף — הסכום.', 'Shift מיישר את הקו; דאבל-קליק מסיים מדידה ומאפשר להתחיל חדשה; "🗑 נקה" מוחק; Esc או "✕ סגור" יוצאים.', 'המדידה זמנית ולא נשמרת בפרויקט.'],
    show: [['#measBtn', 'מטר — מדידת מרחקים']] },
  { id: 'spkconn', t: 'מחברים ופינים בגב הרמקולים והסאבים',
    steps: ['"📚 נתונים ▾" → "🔊 טבלת נתוני רמקולים/מגברים" → לשונית "🔊 רמקולים".', 'בעמודות "מחברים בגב" ו"פינים" רואים מה מותקן בגב כל דגם ועל אילו פינים הוא מחווט. ירוק = מדף היצרן, כתום = הוזן ידנית, ריק = לא ידוע.', 'מקלידים ערך בשדה כדי לקבוע או לתקן; מחיקת הערך מחזירה את נתון היצרן.', 'למילוי מהיר: מסננים בחיפוש (למשל BR) ולוחצים "⚡ מחברים ופינים למוצגים".', 'הנתון מופיע בפאנל הרמקול, בחלון פרטי המוצר ובדוח למתקין.'],
    show: [] },
  { id: 'undo', t: 'ביטול פעולה / חזרה',
    steps: ['לחץ על החץ "בטל" בכותרת או Ctrl+Z; "בצע שוב" — Ctrl+Shift+Z.'],
    show: [['#btnUndo', 'בטל (Ctrl+Z)'], ['#btnRedo', 'בצע שוב']] },
  { id: 'zoom', t: 'זום וניווט בתכנית',
    steps: ['Ctrl + גלגלת העכבר, או הכפתורים − / + בכותרת; "⤢" מציג את כל התכנית.', 'אפשר להקליד אחוז זום בשדה שביניהם.'],
    show: [['#zlab', 'אחוז הזום'], ['header [onclick="fitView()"]', 'הצג את כל התכנית']] },
  { id: 'save', t: 'שמירה — האם העבודה נשמרת?',
    steps: ['הכול נשמר אוטומטית. סמל ה-KO בכותרת ירוק = מחובר והשינויים נשמרו בענן.', 'אדום מהבהב + הערה אדומה בראש המסך = יש בעיה בשמירה או בחיבור; אל תסגור את הלשונית עד שהסמל חוזר לירוק.', 'ריחוף על הסמל מציג מתי הייתה השמירה האחרונה.'],
    show: [['.logo .mark', 'מצב השמירה']] },
  { id: 'bug', t: 'דיווח על תקלה',
    steps: ['לחץ על "🐞" בכותרת.', 'צרף צילום מסך / סרטון מסך / קובץ, כתוב מה קרה ושלח. את התשובות רואים באותו חלון.'],
    show: [['#bugBtn', 'דיווח על תקלה']] },
  { id: 'lightbreak', t: 'תאורה — פירוק תמונה (הדמיה / צילום במה) לרשימת פנסים',
    steps: ['עבור ללשונית "תאורה" ופתח את אשף התאורה (הכפתור הסגול בכותרת).', 'בשלב "תכנית" לחץ "🎨 העלה תמונה — פירוק לרשימת פנסים" ובחר הדמיה או צילום של הבמה.', 'התמונה מוצגת גם על המסך כמו תכנית: בתכנית הריקה, או בתכנית חדשה בשם התמונה. "🗺 הצג את התמונה בתכנית" בתחתית החלון מחזיר אליה.', 'בשורת התכניות שמעל המסך הצילום מופיע כלשונית עם 🎨, ולידה "📋 רשימת הפנסים" — כך חוזרים לעבודה מול הצילום בכל רגע.', 'אפשר להזין רוחב במה, גובה טראס והערות (לא חובה) וללחוץ "🔎 נתח את התמונה". הניתוח נמשך דקה עד שלוש.', 'נפתחת טבלה: שורה לכל סוג ציוד, עם תמונה קטנה של הפנס שסומן בצבע השורה, הכמות, ובורר מק"ט עם ההצעות מהקטלוג של KO (🔍 = חיפוש בכל הספרייה).', 'התמונה: גלגלת העכבר מגדילה, גרירה מזיזה; לחיצה על התמונה הקטנה של שורה מגדילה על הפנס שלה; "⛶ תמונה גדולה" פורס את התמונה על כל החלון עם השורה הנבחרת מתחתיה.', '"🖍 סמן מוצר": גרור מסגרת סביב פנס בתמונה ובחר אם הוא שייך לשורה קיימת או שהוא מוצר חדש; ✕ האדום מוחק סימון.', '"שימוש בהצעות המובילות" בוחר לכל שורה את ההצעה הראשונה; "✨ הצעת AI" מבקש מה-AI להתאים דגמים מחדש.', '"🧾 הוספת N פריטים להצעה" פעיל כשלכל שורה מסומנת יש מק"ט (או שביטלת את הסימון שלה); לחיצה חוזרת מעדכנת ולא מכפילה.', 'אותה פעולה גם מתפריט "פעולות ▾" בלשונית התאורה, והפירוק האחרון נפתח משם שוב.'],
    show: [['#layerBar', 'לשונית התאורה'], ['#wizBtn', 'אשף התאורה']] },
  { id: 'lang', t: 'מעבר לאנגלית',
    steps: ['לחץ "EN" בכותרת; לחיצה נוספת מחזירה לעברית.'],
    show: [['#langBtn', 'English / עברית']] },
];
/* מילות מפתח לחיפוש בלי AI — לא טקסט ממשק */
/* i18n-ignore */
const HELP_KW = {
  wizard: 'אשף התחלה מהר שלבים זרימה פרויקט ראשון איך מתחילים wizard',
  project: 'פרויקט חדש לפתוח לחפש שכפול מחיקה שם פרויקט ניהול פרויקטים',
  upload: 'העלאה תכנית רקע pdf תמונה שרטוט קובץ להעלות',
  scale: 'כיול מכיילים מכייל קנה מידה סקייל מידות 1:50 לכייל מטרים אורך כבלים שגוי',
  zones: 'אזור אזורים סימון לצייר חדר מילוי קירות zone חלוקה',
  ai: 'ai בינה מערכת אוטומטית חלופות הצעה רמקולים לבחור לי המלצה',
  system: 'מערכת קיט לבחור מותג בנה מערכת שלמה ידני',
  additem: 'להוסיף מוצר פריט קטלוג חיפוש מקט הצעה רמקול מגבר',
  generic: 'פריט כללי לא בקטלוג של הלקוח קיים ידני זווית פיזור ערוצים כניסות יציאות',
  offeralt: 'חלופה חלופות הצעה נוספת הצעות נוספות מותג זול יקר זולה יקרה אותן כמויות שדרוג גרסה אחרת השוואה אלטרנטיבה',
  place: 'להציב למקם לגרור נעיצה מוקד על התכנית להזיז רמקול',
  add: 'ארון rack מגבר לארון פאנל מולטי חשמל שקע הוסף',
  wire: 'חיווט כבלים לחבר רמקולים למגבר טבלת חיווט יציאות כניסות פאץ ערוצים',
  cable: 'כבל ידני לחבר קו בין מוצרים למחוק כבל',
  swap: 'להחליף מוצר החלפה דגם אחר סימון מרובה כמה רמקולים',
  coverage: 'פיזור כיסוי spl מפה זווית קונוס עוצמה db להראות להסתיר מרחק טווח להקטין להגדיל רדיוס',
  trunk: 'תוואי בלי כבלים נקי ללקוח עומס קווים להציג',
  offer: 'הצעת מחיר טבלה כמות מחיר סהכ שורה למחוק הערה',
  gap: 'שכחתי בדיקה שלמות חסר כבלים מחברים מתקנים',
  erpsend: 'erp לשלוח הצעה ליצור הצעת פרויקט לקוח',
  erppull: 'למשוך הצעה מה erp קיימת לייבא פריטים',
  report: 'דוח pdf להדפיס לקוח חשמלאי מתקין להפיק תצוגה מקדימה שיתוף דוח',
  cad: 'autocad dxf dwg ייצוא שרטוט וקטורי אדריכל',
  json: 'json קובץ פרויקט לייצא לייבא להעביר גיבוי',
  share: 'לשתף שיתוף קישור הזמנה משתמש הרשאה צפייה עריכה',
  layers: 'תאורה וידאו סאונד שכבה תחום מסכים פנסים dmx',
  sheets: 'קומה קומות מבנה תכנית נוספת כמה תכניות יישור מפלס',
  conduit: 'צנרת צינור תעלה מסלול קוטר חשמלאי',
  dsp: 'dsp פריסט preset פרוססור הגדרות קרוסאובר',
  kits: 'קיט קיטים ליצור לערוך כמויות לעדכן קיט חדש',
  mount: 'מתקן תלייה ברקט טבעות אביזרים יוק',
  measure: 'מטר מדידה למדוד מרחק מרחקים אורך סרגל כמה מטרים בין נקודות',
  spkconn: 'מחבר מחברים ספיקון speakon nl4 nl8 פינים pin 1+ 1- גב רמקול סאב חיווט טבלת נתונים',
  lightbreak: 'תאורה תמונה הדמיה רנדר צילום במה פירוק רשימת פנסים פנס כמויות לזהות פנסים מתמונה render',
  undo: 'בטל ביטול undo חזרה טעות ctrl z שחזור',
  zoom: 'זום להגדיל להקטין להזיז תצוגה למרכז גלגלת',
  save: 'שמירה נשמר ענן אונליין חיבור אדום ירוק סמל לא נשמר',
  bug: 'באג תקלה בעיה לדווח לא עובד שגיאה צילום מסך',
  lang: 'אנגלית english שפה en עברית',
};
/* i18n-ignore-end */
function helpTopic(id) { return HELP_KB.find(t => t.id === id) || null; }
/* חיפוש בלי AI: ניקוד לפי מילים משותפות לשאלה ולכותרת / מילות המפתח */
function helpSearch(q, n) {
  const ws = String(q || '').toLowerCase().replace(/[?.,!"׳״']/g, ' ').split(/\s+/).filter(w => w.length > 1);
  const strip = w => w.replace(/^(ה|ל|ב|ו|ש|מ|כ)(?=.{3,})/, '');
  return HELP_KB.map(t => { const hay = (t.t + ' ' + (HELP_KW[t.id] || '')).toLowerCase(); let s = 0; for (const w of ws) { if (hay.includes(w)) s += 2; else if (hay.includes(strip(w))) s += 1; } return { t, s }; }).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, n || 2).map(x => x.t);
}
/* ---------- "הראה לי": טבעת מהבהבת על הכפתור, עם פתיחת התפריט שבו הוא נמצא ---------- */
let HELP_TOUR = null;
function helpFind(sel) {
  let els; try { els = [...document.querySelectorAll(sel)]; } catch (e) { return null; }
  /* תפריט (ddm) = הכפתור שפותח אותו; פריט בתפריט סגור נחשב "נמצא" — התפריט ייפתח */
  const pick = els.find(e => e.classList.contains('ddm')) || els.find(e => e.closest('.ddm') || e.offsetParent !== null || e.getClientRects().length);
  if (!pick) return null;
  if (pick.classList.contains('ddm')) return pick.parentElement.querySelector(':scope > button') || pick;
  return pick;
}
function helpSpotOff() { document.querySelectorAll('.helpSpot').forEach(e => e.remove()); }
function helpSpot(sel, cap, idx, total) {
  helpSpotOff();
  const el = helpFind(sel); if (!el) return false;
  const dd = el.closest('.dd');
  document.querySelectorAll('.dd.open').forEach(d => { if (d !== dd) d.classList.remove('open'); });
  if (dd && el.closest('.ddm')) dd.classList.add('open');
  try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
  let r = el.getBoundingClientRect(); if (!r.width && !r.height) return false;
  /* הכפתור מתחת לחלונית העזרה — החלונית עוברת לצד השני של המסך כדי לא להסתיר אותו */
  { const hw = document.getElementById('helpWin'); if (hw) { const h = hw.getBoundingClientRect(); if (r.left < h.right + 8 && r.right > h.left - 8 && r.top < h.bottom + 8 && r.bottom > h.top - 8) { const toRight = !hw.dataset.right; hw.dataset.right = toRight ? '1' : ''; hw.style.left = toRight ? 'auto' : '14px'; hw.style.right = toRight ? '14px' : 'auto'; r = el.getBoundingClientRect(); } } }
  const pad = 5, ring = document.createElement('div'); ring.className = 'helpSpot';
  ring.style.cssText = 'position:fixed;z-index:10001;pointer-events:none;left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px;border:3px solid #ff3d00;border-radius:10px;box-shadow:0 0 0 9999px rgba(20,24,32,.38);animation:helpPulse .9s ease-in-out infinite';
  const tip = document.createElement('div'); tip.className = 'helpSpot';
  const below = r.bottom + 54 < window.innerHeight;
  tip.style.cssText = 'position:fixed;z-index:10002;pointer-events:none;max-width:300px;background:#ff3d00;color:#fff;font-size:13px;font-weight:700;padding:6px 11px;border-radius:9px;direction:rtl;box-shadow:0 6px 20px rgba(0,0,0,.35);top:' + (below ? r.bottom + 12 : Math.max(6, r.top - 46)) + 'px;left:' + Math.max(8, Math.min(window.innerWidth - 310, r.left + r.width / 2 - 150)) + 'px;text-align:center';
  tip.textContent = (total > 1 ? (idx + 1) + '/' + total + ' · ' : '') + cap;   /* באנגלית שכבת התרגום (MutationObserver) מתרגמת לבד — לא קוראים לה כאן, אחרת מתורגם גם בעברית */
  document.body.appendChild(ring); document.body.appendChild(tip);
  return true;
}
function helpTourStop() { if (HELP_TOUR) { clearTimeout(HELP_TOUR.t); document.removeEventListener('pointerdown', HELP_TOUR.off, true); HELP_TOUR = null; } helpSpotOff(); document.querySelectorAll('.dd.open').forEach(d => d.classList.remove('open')); }
function helpTour(list) {
  helpTourStop();
  const steps = (list || []).filter(s => helpFind(s[0]));
  if (!steps.length) { uiToast('הכפתור לא מוצג כרגע על המסך — בצע קודם את השלבים שלפניו (למשל פתח את האשף או את הצעת המחיר)', 6000); return; }
  const off = () => helpTourStop();
  HELP_TOUR = { i: 0, t: null, off };
  const next = () => { if (!HELP_TOUR) return; if (HELP_TOUR.i >= steps.length) { helpTourStop(); return; } const s = steps[HELP_TOUR.i]; helpSpot(s[0], s[1], HELP_TOUR.i, steps.length); HELP_TOUR.i++; HELP_TOUR.t = setTimeout(next, steps.length > 1 ? 2800 : 4500); };
  /* אחרי הלחיצה שהפעילה את הסיור (היא סוגרת תפריטים פתוחים) — ואז כל לחיצה מסיימת אותו */
  setTimeout(() => { next(); document.addEventListener('pointerdown', off, true); }, 60);
}
/* ---------- החלונית ---------- */
const HELP = { log: [], busy: false };
function helpOpen() {
  const old = document.getElementById('helpWin'); if (old) { old.remove(); helpTourStop(); return; }
  if (!document.getElementById('helpCss')) { const st = document.createElement('style'); st.id = 'helpCss'; st.textContent = '@keyframes helpPulse{0%,100%{border-color:#ff3d00;transform:scale(1)}50%{border-color:#ffd54a;transform:scale(1.035)}}#helpWin{position:fixed;left:14px;bottom:14px;width:390px;max-width:calc(100vw - 28px);height:min(560px,calc(100vh - 90px));background:#fff;border-radius:14px;box-shadow:0 14px 50px rgba(0,0,0,.4);z-index:9990;display:flex;flex-direction:column;direction:rtl;font-size:13px;overflow:hidden}#helpWin .hh{background:#1a1e28;color:#fff;padding:9px 12px;display:flex;align-items:center;gap:8px}#helpWin .hb{flex:1;overflow-y:auto;padding:10px 12px;background:#faf8f4}#helpWin .hq{align-self:flex-start;background:#534ab7;color:#fff;border-radius:12px 12px 3px 12px;padding:6px 10px;margin:8px 0 4px;max-width:88%;width:fit-content}#helpWin .ha{background:#fff;border:1px solid #e9e4d8;border-radius:12px 12px 12px 3px;padding:8px 10px;margin:4px 0 8px;line-height:1.55}#helpWin .ha ol{margin:6px 0 4px;padding-inline-start:20px}#helpWin .ha li{margin-bottom:3px}#helpWin .hs{display:block;width:100%;text-align:right;margin-top:6px;padding:7px 9px;border-radius:9px;border:1px solid #ffc7b0;background:#fff3ec;color:#b3320b;font-weight:700;cursor:pointer;font-size:12.5px}#helpWin .hc{display:inline-block;margin:0 0 5px 5px;padding:4px 9px;border-radius:999px;border:1px solid #d8d2c6;background:#fff;cursor:pointer;font-size:12px}#helpWin .hf{display:flex;gap:6px;padding:9px 10px;border-top:1px solid #eee;background:#fff}#helpWin .hf input{flex:1;padding:8px 10px;border:1px solid #d8d2c6;border-radius:10px;font-size:13.5px;margin:0;font-family:inherit}'; document.head.appendChild(st); }
  const w = document.createElement('div'); w.id = 'helpWin';
  w.innerHTML = `<div class="hh"><b style="flex:1;font-size:14.5px">❓ עזרה — איך עושים את זה?</b><button onclick="helpOpen()" style="background:transparent;border:none;color:#fff;font-size:16px;cursor:pointer" title="סגור">✕</button></div>
    <div class="hb" id="helpBody"></div>
    <div class="hf"><input id="helpIn" placeholder="שאל, למשל: איך מכיילים תכנית?" autocomplete="off" onkeydown="if(event.key==='Enter')helpAsk()"><button class="primary" onclick="helpAsk()" style="background:#534ab7;color:#fff;font-weight:700;padding:0 14px;border-radius:10px">שאל</button></div>`;
  document.body.appendChild(w); helpRender();
  setTimeout(() => { const i = document.getElementById('helpIn'); if (i) i.focus(); }, 60);
}
function helpAnswerHTML(a) {
  const tops = (a.topics || []).map(helpTopic).filter(Boolean);
  const steps = a.steps && a.steps.length ? a.steps : (tops[0] ? tops[0].steps : []);
  return `<div class="ha">${a.text ? '<div>' + esc(a.text) + '</div>' : ''}
    ${steps.length ? '<ol>' + steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' : ''}
    ${tops.filter(t => t.show && t.show.length).map(t => `<button class="hs" onclick="helpTour(helpTopic('${t.id}').show)">👁 הראה לי על המסך — ${esc(t.t)}</button>`).join('')}
    ${a.note ? '<div class="muted" style="font-size:11px;margin-top:6px">' + esc(a.note) + '</div>' : ''}</div>`;
}
function helpRender() {
  const b = document.getElementById('helpBody'); if (!b) return;
  const START = ['wizard', 'scale', 'zones', 'ai', 'generic', 'wire', 'report', 'erpsend', 'coverage', 'share'];
  let h = '';
  if (!HELP.log.length) h += `<div class="ha">כתוב מה אתה רוצה לעשות, ואסביר שלב אחרי שלב ואראה לך איפה זה על המסך.</div><div style="margin:8px 0 2px;font-size:11.5px;color:#8a8377">נושאים נפוצים:</div><div>${START.map(id => { const t = helpTopic(id); return t ? `<span class="hc" onclick="helpPick('${id}')">${esc(t.t)}</span>` : ''; }).join('')}</div>`;
  for (const m of HELP.log) h += m.q != null ? `<div class="hq">${esc(m.q)}</div>` : helpAnswerHTML(m);
  if (HELP.busy) h += '<div class="ha muted">⏳ מחפש במדריך…</div>';
  b.innerHTML = h; b.scrollTop = b.scrollHeight;
}
function helpPick(id) { const t = helpTopic(id); if (!t) return; HELP.log.push({ q: t.t }, { text: '', steps: t.steps, topics: [id] }); helpRender(); }
async function helpAsk(q0) {
  const inp = document.getElementById('helpIn'), q = String(q0 != null ? q0 : (inp ? inp.value : '')).trim();
  if (!q || HELP.busy) return; if (inp) inp.value = '';
  HELP.log.push({ q }); HELP.busy = true; helpRender();
  let ans = null;
  try {
    /* i18n-ignore */
    const kb = HELP_KB.map(t => '#' + t.id + ' | ' + t.t + '\n' + t.steps.map((s, i) => (i + 1) + '. ' + s).join('\n')).join('\n\n');
    const prev = HELP.log.slice(-5, -1).map(m => m.q != null ? 'שאלה: ' + m.q : 'תשובה: ' + (m.text || '') + ' ' + (m.steps || []).join(' ')).join('\n');
    const prompt = `אתה העזרה המובנית של KO Projects — תוכנה לתכנון התקנות סאונד, תאורה ווידאו (תכנית, אזורים, מערכת, חיווט, הצעת מחיר, דוחות).
ענה לשאלת המשתמש רק לפי המדריך שלמטה. אל תמציא כפתורים, תפריטים או יכולות שלא כתובים בו. שמות כפתורים — בדיוק כמו במדריך, כולל האימוג'י.
אם התשובה לא במדריך: אמור זאת במשפט אחד, הצע את הנושא הקרוב ביותר אם יש, והפנה לדיווח דרך 🐞.
ענה בשפה של השאלה (עברית או אנגלית), קצר ומעשי.
החזר JSON בלבד, בלי טקסט לפני או אחרי:
{"text":"משפט או שניים שעונים לשאלה","steps":["שלב 1","שלב 2"],"topics":["מזהה נושא מהמדריך, עד 2"],"found":true}

${prev ? 'ההמשך של השיחה עד עכשיו:\n' + prev + '\n\n' : ''}שאלת המשתמש: ${q}

המדריך:
${kb}`;
    /* i18n-ignore-end */
    let j;
    if (typeof aiServerReady === 'function' && (await aiServerReady()) === 'srv') {
      const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], max_tokens: 900, model: 'claude-opus-5-5', effort: 'low' }) });
      j = await r.json().catch(() => ({ error: 'bad' })); if (!r.ok || j.error) throw new Error(j.error || 'srv ' + r.status);
    } else throw new Error('no-ai');
    const txt = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n'), m = /\{[\s\S]*\}/.exec(txt);
    if (!m) throw new Error('no-json');
    const p = JSON.parse(m[0]);
    ans = { text: String(p.text || '').slice(0, 600), steps: (Array.isArray(p.steps) ? p.steps : []).slice(0, 8).map(s => String(s).slice(0, 300)), topics: (Array.isArray(p.topics) ? p.topics : []).filter(id => helpTopic(id)).slice(0, 2) };
    if (p.found === false && !ans.topics.length) ans.note = 'לא מצאתי את זה במדריך. אפשר לדווח או לשאול דרך 🐞 בכותרת.';
  } catch (e) {
    /* בלי AI: חיפוש במדריך */
    const hit = helpSearch(q, 2);
    ans = hit.length ? { text: '', steps: hit[0].steps, topics: hit.map(t => t.id), note: e.message === 'no-ai' ? '' : 'התשובה מחיפוש במדריך (ה-AI לא זמין כרגע).' }
      : { text: 'לא מצאתי נושא מתאים במדריך. נסה לנסח אחרת, או דווח דרך 🐞 בכותרת.', steps: [], topics: [] };
  }
  HELP.busy = false; HELP.log.push(ans); helpRender();
}
/* בדיקה עצמית (קונסול): אילו סלקטורים של "הראה לי" לא נמצאים במצב הנוכחי של המסך */
function helpSelfTest() { const miss = []; HELP_KB.forEach(t => (t.show || []).forEach(s => { if (!helpFind(s[0])) miss.push(t.id + ': ' + s[0]); })); return miss; }
window.helpOpen = helpOpen; window.helpAsk = helpAsk; window.helpPick = helpPick; window.helpTour = helpTour; window.helpTopic = helpTopic; window.helpSelfTest = helpSelfTest; window.helpSearch = helpSearch;
