/* ===================================================================================
   KO Projects — זיהוי קנה מידה אוטומטי. בלי AI, בלי טוקנים.

   שני מקורות ראיה, שמוצלבים זה עם זה:
   א. הכיתוב בשרטוט: "1:50", "1:100", "קנ"מ 1:75"… × גודל הדף האמיתי של ה-PDF
      (נקודות PDF = 1/72 אינץ׳) → כמה פיקסלים למטר, בלי לנחש.
   ב. המידות שכבר כתובות בשרטוט (3650, 245, 3.65…): תווית מידה יושבת באמצע הקטע
      שלה, ולכן המרחק בין שתי תוויות סמוכות באותה שרשרת = (מידה א + מידה ב) / 2.
      מדיאן על כל הזוגות בשרטוט → אומדן חסין לרעש, ואפשר לבדוק אם היחידות הן
      מ״מ / ס״מ / מטר לפי איזו פרשנות נותנת תוצאה עקבית.

   PDF: שכבת הטקסט של הקובץ (pdf.js, כבר נטען להצגה) — מדויק, ללא OCR.
   תמונה/צילום: OCR מקומי בדפדפן (tesseract.js) — רק על ספרות, פחות מדויק, ובלי גודל
   דף ידוע אין הצלבה עם "1:N" — ולכן דורש יותר זוגות מידות כדי להיחשב בטוח.

   תוצאה: P.autoScale (מה נמצא, כמה זוגות, סטייה) + P.scale + P.calOk רק כשבטוח.
   הכיול הידני נשאר תמיד — ודורס.
   =================================================================================== */
const AS_RATIOS = [10, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 1000];
const AS_PT_PER_MM = 72 / 25.4;

/* --- "1:50" מתוך שורות טקסט --- */
function asFindRatio(lines, tokens) {
  const votes = {};
  /* קנה מידה מקובל — תמיד; קנה מידה לא שגרתי (1:35, 1:60…) — רק כשהוא ליד "קנ״מ"/scale או עומד לבדו בתא של החותמת */
  const add = (n, w, strong) => { if (AS_RATIOS.includes(n) || (strong && n >= 10 && n <= 2000)) votes[n] = (votes[n] || 0) + w; };
  const KW = /scale|קנ\s*["'״׳]?\s*מ|קנה\s*מידה|מ\.ק|ק\.מ/i;
  /* חותמת בטבלה: "קנ״מ" בתא אחד ו-"1:35" בתא שלידו (אותה שורה) או מתחתיו */
  if (tokens && tokens.length) {
    const kws = tokens.filter(t => KW.test(t.t || ''));
    for (const t of tokens) { const m = /^\s*1\s*[:∶：]\s*(\d{2,4})\s*$/.exec(t.t || ''); if (!m) continue;
      const h = t.h || 10, near = kws.some(k => k !== t && ((Math.abs(k.y - t.y) <= h * 1.6 && Math.abs(k.x - t.x) <= h * 40) || (Math.abs(k.x - t.x) <= h * 8 && Math.abs(k.y - t.y) <= h * 5)));
      if (near) add(+m[1], 5, true); }
  }
  for (const t of lines) {
    const s = String(t);
    let m;
    /* 1:50 — ה-1 לא חלק ממספר אחר (למשל 11:50 או 1:50:00) */
    const rx = /(?:^|[^\d.,])1\s*[:∶：]\s*(\d{2,4})(?![\d.,:])/g;
    while ((m = rx.exec(s))) { const kw = KW.test(s) || /מידה/.test(s), alone = /^\s*1\s*[:∶：]\s*\d{2,4}\s*$/.test(s) && +m[1] % 5 === 0; add(+m[1], kw ? 3 : 1, kw || alone); }
    /* 1/50 — רק ליד המילה קנה מידה / scale */
    const rx2 = /(?:scale|קנ["'״]?מ|קנה\s*מידה)\s*[:\-–]?\s*1\s*\/\s*(\d{2,4})(?!\d)/gi;
    while ((m = rx2.exec(s))) add(+m[1], 3, true);
  }
  const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  return best ? { n: +best[0], votes: best[1], all: votes } : null;
}

/* --- פרשנות מספר כמידה, לפי היפותזת יחידות --- */
function asParse(t, unit) {
  const s = String(t).replace(/\s+/g, '').replace(/,/g, '.');
  if (!/^\d+(\.\d+)?$/.test(s) || /^0\d/.test(s)) return null;   /* "0061" = קריאה הפוכה, לא מידה */
  const v = parseFloat(s);
  if (!(v > 0)) return null;
  const dec = s.includes('.');
  if (unit === 'm') { if (dec ? v <= 60 : v >= 1 && v <= 60) return v; return null; }
  if (unit === 'mm') return !dec && v >= 100 && v <= 60000 ? v / 1000 : null;   /* מ״מ = מספר שלם */
  if (unit === 'cm') return v >= 10 && v <= 6000 ? v / 100 : null;               /* ס״מ — גם עם עשרוני (482.5) */
  return null;
}
const asMedian = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

/* --- טוקנים → שורות (קיבוץ לפי ציר, מיזוג "3 650" לטוקן אחד) ---
   token: { t, x, y, h, frame }  x/y = מרכז; frame 'h' = הטקסט רץ לאורך x, 'v' = לאורך y */
function asLines(tokens, frame) {
  const vert = frame === 'v' || frame === 'w';
  const along = vert ? 'y' : 'x', cross = vert ? 'x' : 'y';
  let ts = tokens.filter(tk => tk.frame === frame).sort((a, b) => a[cross] - b[cross] || a[along] - b[along]);
  /* אותו מקום נקרא פעמיים (שני סיבובי OCR, אחד מהם הפוך — "0061" מול "1900"): נשאר הבטוח יותר */
  const kept = [];
  for (const tk of ts) {
    const dup = kept.findIndex(k => Math.abs(k.x - tk.x) < tk.h * 0.6 && Math.abs(k.y - tk.y) < tk.h * 0.6);
    if (dup < 0) kept.push(tk); else if ((tk.c || 0) > (kept[dup].c || 0)) kept[dup] = tk;
  }
  ts = kept;
  const lines = [];
  for (const tk of ts) {
    const ln = lines.find(l => Math.abs(l.c - tk[cross]) < Math.max(2, tk.h * 0.7));
    if (ln) { ln.items.push(tk); ln.c = (ln.c * (ln.items.length - 1) + tk[cross]) / ln.items.length; }
    else lines.push({ c: tk[cross], items: [tk] });
  }
  /* מיזוג טוקנים צמודים שהם חלקי מספר אחד ("3" + "650") */
  for (const ln of lines) {
    ln.items.sort((a, b) => a[along] - b[along]);
    const out = [];
    for (const tk of ln.items) {
      const prev = out[out.length - 1];
      if (prev && /^[\d.,]+$/.test(prev.t) && /^[\d.,]+$/.test(tk.t)) {
        const gap = (tk[along] - tk.w / 2) - (prev[along] + prev.w / 2);
        if (gap > -tk.h * 0.15 && gap < Math.max(1.5, tk.h * 0.35)) {
          const nt = { ...prev, t: prev.t + tk.t, w: prev.w + gap + tk.w };
          nt[along] = (prev[along] - prev.w / 2 + tk[along] + tk.w / 2) / 2;
          out[out.length - 1] = nt; continue;
        }
      }
      out.push(tk);
    }
    ln.items = out;
    ln.text = out.map(tk => tk.t).join(' ');
  }
  return lines;
}

/* --- שרשרות מידות → אומדן "יחידות-שרטוט לכל מטר" לכל היפותזת יחידות --- */
function asChainEstimate(lines, unit, refK) {
  const ks = [], samples = [];
  for (const ln of lines) {
    const along = ln.items.length && (ln.items[0].frame === 'v' || ln.items[0].frame === 'w') ? 'y' : 'x';
    const nums = ln.items.map(tk => ({ tk, v: asParse(tk.t, unit) })).filter(o => o.v != null);
    for (let i = 0; i + 1 < nums.length; i++) {
      const a = nums[i], b = nums[i + 1];
      const d = Math.abs(b.tk[along] - a.tk[along]);
      const real = (a.v + b.v) / 2;
      if (d < Math.max(4, a.tk.h * 1.2) || real < 0.3 || real > 80) continue;
      if (!/^\d{3,}|\d\.\d/.test(a.tk.t) || !/^\d{3,}|\d\.\d/.test(b.tk.t)) continue;   /* "2" / "3" הם מספרי חדרים/מפלסים, לא מידות */
      const k = d / real;
      const vt = a.tk.frame !== 'h';   /* טקסט אנכי: הרוחב רץ לאורך y */
      ks.push(k); samples.push({ a: a.tk.t, b: b.tk.t, va: a.v, vb: b.v, vert: vt, d, real, k, ax: a.tk.x, ay: a.tk.y, aw: vt ? a.tk.h : a.tk.w, ah: vt ? a.tk.w : a.tk.h, bx: b.tk.x, by: b.tk.y, bw: vt ? b.tk.h : b.tk.w, bh: vt ? b.tk.w : b.tk.h });
    }
  }
  if (!ks.length) return null;
  /* כשיש כיתוב 1:N: זוגות שמסכימים איתו (עד 8%) הם האימות — לא החציון של כל הזוגות, כי OCR מדלג על מספרים באמצע שרשרת */
  const med = refK || asMedian(ks);
  const inl = samples.filter(s => Math.abs(s.k - med) / med <= (refK ? 0.08 : 0.06));
  if (!inl.length) return null;
  const k2 = asMedian(inl.map(s => s.k));
  const mad = asMedian(inl.map(s => Math.abs(s.k - k2))) / k2;
  return { unit, k: k2, n: inl.length, total: ks.length, mad, samples: inl.slice(0, 6), marks: inl.slice(0, 60) };
}

/* --- החלטה: הצלבה של "1:N" עם שרשרות המידות ---
   tokens בקואורדינטות של מסגרת המקור (נקודות PDF או פיקסלים של תמונת ה-OCR);
   unitPerM_ratio = כמה יחידות-מקור למטר לפי הכיתוב (null אם אין גודל דף) */
function asDecide(tokens, ratio, unitPerM_ratio, tol) {
  tol = tol || 0.03;   /* סובלנות ההצלבה; באימות ליד נקודה (זוג אחד שהמשתמש הצביע עליו) 5% */
  const lines = [...asLines(tokens, 'h'), ...asLines(tokens, 'v'), ...asLines(tokens, 'w')];
  const ests = ['mm', 'cm', 'm'].map(u => asChainEstimate(lines, u)).filter(Boolean);
  /* הפרשנות הנכונה: הכי הרבה זוגות עקביים; אם יש "1:N" — זוגות שמסכימים איתו */
  let chain = null;
  if (unitPerM_ratio) { const agree = ['mm', 'cm', 'm'].map(u => asChainEstimate(lines, u, unitPerM_ratio)).filter(Boolean).sort((a, b) => b.n - a.n || a.mad - b.mad); if (agree.length) chain = agree[0]; }
  if (!chain && ests.length) chain = ests.sort((a, b) => b.n - a.n || a.mad - b.mad)[0];
  const r = { ratio: ratio ? ratio.n : null, ratioVotes: ratio ? ratio.votes : 0, unitPerM_ratio: unitPerM_ratio || null,
    chain: chain ? { unit: chain.unit, n: chain.n, total: chain.total, mad: chain.mad, k: chain.k, samples: chain.samples.map(x => ({ a: x.a, b: x.b, real: x.real, k: x.k })), marks: chain.marks } : null,
    unitPerM: null, conf: 'none', method: '', note: '', dev: null };
  const strongChain = chain && chain.n >= 6 && chain.mad <= 0.02;
  if (chain && unitPerM_ratio) {
    r.dev = Math.abs(chain.k - unitPerM_ratio) / unitPerM_ratio;
    /* מסכימים: הכיתוב מדויק יותר מזוג-שניים שנמדדו ב-OCR; רק שרשרת ארוכה גוברת עליו */
    if (r.dev <= tol) { r.unitPerM = chain.n >= 3 ? chain.k : unitPerM_ratio; r.conf = 'high'; r.method = 'ratio+dims'; r.note = 'הכיתוב 1:' + ratio.n + ' והמידות בשרטוט מסכימים'; }
    else if (chain.n >= 4) { r.unitPerM = chain.k; r.conf = strongChain ? 'high' : 'medium'; r.method = 'dims'; r.note = 'הכיתוב אומר 1:' + ratio.n + ' אבל המידות בשרטוט לא מסכימות (' + Math.round(r.dev * 100) + '%) — כנראה הודפס בהתאמה לדף. נלקחו המידות'; }
    else { r.unitPerM = unitPerM_ratio; r.conf = 'medium'; r.method = 'ratio';
      if ((chain.n >= 2 || tol > 0.03) && r.dev <= 0.5) r.note = 'לפי הכיתוב 1:' + ratio.n + ' וגודל הדף; ' + (chain.n === 1 ? 'זוג המידות שנמצא לא מסכים' : chain.n + ' זוגות מידות שנמצאו לא מסכימים') + ' (' + Math.round(r.dev * 100) + '% סטייה) — השווה את הסימון האדום למידה בעין, או לחץ ליד מידה אחרת';
      else { r.chain = null; r.dev = null; r.note = 'לפי הכיתוב 1:' + ratio.n + ' וגודל הדף — לא נמצאו מידות תואמות לאימות. אם ההדפסה הותאמה לדף, כייל ידנית'; } }
  } else if (chain && chain.n >= 1) {
    r.unitPerM = chain.k; r.conf = strongChain ? 'high' : (chain.n >= 4 ? 'medium' : 'low'); r.method = 'dims';
    r.note = (ratio ? 'הכיתוב 1:' + ratio.n + ' נמצא אבל אין גודל דף להצלבה; ' : 'לא נמצא כיתוב 1:N; ') + 'לפי ' + chain.n + (chain.n === 1 ? ' זוג מידות אחד בשרטוט — בדוק בעין' : ' זוגות מידות בשרטוט');
  } else if (unitPerM_ratio) {
    r.unitPerM = unitPerM_ratio; r.conf = 'medium'; r.method = 'ratio'; r.note = 'לפי הכיתוב 1:' + ratio.n + ' וגודל הדף — לא נמצאו מידות בשרטוט לאימות. אם ההדפסה הותאמה לדף, כייל ידנית';
  } else {
    r.note = ratio ? 'נמצא 1:' + ratio.n + ' אבל בלי גודל דף ובלי מידות — כייל ידנית' : 'לא נמצאו כיתוב קנה מידה או מידות קריאות — כייל ידנית';
  }
  return r;
}

/* --- החלה על הפרויקט --- */
function asApply(r, pxPerM, src, force) {
  P.autoScale = { ...r, pxPerM: pxPerM || null, src, at: Date.now() };
  if (!(pxPerM > 0)) { render(); if (typeof WIZ !== 'undefined' && WIZ) wizRender(); return false; }
  /* כיול ידני קיים לא נדרס בשקט — התוצאה נשמרת ומוצעת בכפתור */
  /* פרויקט ותיק בלי calSrc = כויל ידנית לפני שהיה זיהוי אוטומטי; העלאה חדשה מאפסת ל-'' */
  if (P.scale && (P.calSrc === 'manual' || P.calSrc === undefined) && !force) { save(); render(); if (typeof WIZ !== 'undefined' && WIZ) wizRender(); return false; }
  P.scale = 1 / pxPerM;
  P.calSrc = 'auto';
  P.calOk = r.conf === 'high' ? 1 : 0;
  if (typeof recalcCableLengths === 'function') recalcCableLengths();
  save(); render();
  if (typeof WIZ !== 'undefined' && WIZ) wizRender();
  return true;
}
function asLabel(r) {
  if (!r) return '';
  const c = r.conf === 'high' ? '🟢 בטוח' : r.conf === 'medium' ? '🟡 סביר — אשר' : r.conf === 'low' ? '🟠 חלש — בדוק' : '🔴 לא זוהה';
  const parts = [];
  if (r.ratio) parts.push('כיתוב 1:' + r.ratio);
  if (r.chain) parts.push(r.chain.furniture ? r.chain.n + ' שולחנות עם מידות כתובות (פיזור ' + (r.chain.mad * 100).toFixed(1) + '%)' : r.chain.n + ' זוגות מידות ב' + ({ mm: 'מ״מ', cm: 'ס״מ', m: 'מטר' }[r.chain.unit] || r.chain.unit) + ' (פיזור ' + (r.chain.mad * 100).toFixed(1) + '%)');
  if (r.dev != null) parts.push('הצלבה: סטייה ' + (r.dev * 100).toFixed(1) + '%');
  return c + ' · ' + parts.join(' · ');
}
/* תיבת סיכום ל-UI (פאנל צד + אשף) */
/* אורי (10/2026): הזיהוי האוטומטי, השבבים, 'לפי שולחן' ו'לפי מידה' בוטלו מה-UI — נשאר רק שדה 1:N + גיליון, והכיול הידני */
function asSummaryHTML() { return asRatioFieldHTML(); }
function asSummaryHTML_old() {
  const r = P.autoScale; if (!r) return '';
  const col = r.conf === 'high' ? '#0f6e56' : r.conf === 'medium' ? '#b7791f' : '#c9502e';
  const over = P.scale && (P.calSrc === 'manual' || P.calSrc === undefined);
  const pend = r.step === 1 && r.unitPerM && r.conf !== 'high' ? '<div style="font-size:11.5px;color:#b7791f;margin:2px 0 4px">🟡 שלב 1 הושלם — הכיתוב הוחל. שלב 2: לחץ "אמת ליד מידה" ואז על מספר מידה בתכנית</div>' : '';
  /* שדה קנה המידה: מה שנמצא בכיתוב (ניתן לעריכה) ואימות מול המידות שנמדדו */
  let ratioRow = asRatioFieldHTML();
  if (P.scale) {
    const cur = 1 / P.scale;
    let verify = '';
    if (r.ratio && r.pageMm) {
      const pxR = (P.bgW || 1400) / (r.pageMm[0] * r.ratio / 1000);
      const d = Math.abs(pxR - cur) / cur;
      verify = d <= 0.03 ? `<span style="color:#0f6e56;font-weight:700">✓ תואם למידות שנמדדו (סטייה ${(d * 100).toFixed(1)}%)</span>` : `<span style="color:#c9502e;font-weight:700">✗ לא תואם למידות (סטייה ${(d * 100).toFixed(0)}%) — כנראה הודפס בהתאמה לדף</span>`;
    } else if (r.ratio && !r.pageMm) verify = '<span class="muted">בתמונה אין גודל דף — הכיתוב לא ניתן לאימות מספרי</span>';
    else if (!r.ratio) verify = '<span class="muted">לא נמצא כיתוב 1:N בשכבת הטקסט — הקלד אם כתוב בשרטוט</span>';
    ratioRow += verify ? '<div>' + verify + '</div>' : '';
  }
  return pend + `<div style="border:1.5px solid ${col};border-radius:9px;padding:7px 9px;margin:0 0 8px;background:#fff;font-size:11.5px;line-height:1.5">
    <b style="color:${col}">🔍 זיהוי אוטומטי${over ? ' (נדרס בכיול ידני)' : ''}:</b> ${esc(asLabel(r))}<br>${ratioRow}
    <span class="muted">${esc(r.note || '')}${r.pxPerM ? ' · 1 מ׳ = ' + r.pxPerM.toFixed(1) + 'px' : ''}</span>
    ${r.marks && r.marks.length ? `<div style="display:flex;gap:4px;margin-top:6px"><button style="flex:1;${r.show === false ? '' : 'background:#eef7f1;border-color:#0f6e56;color:#0f6e56'}" onclick="P.autoScale.show=!(P.autoScale.show!==false);save();render()">👁 ${r.show === false ? 'הצג סימון אימות' : 'סימון אימות מוצג'}</button><button style="flex:1;${r.showAll ? 'background:#eef7f1;border-color:#0f6e56;color:#0f6e56' : ''}" onclick="P.autoScale.showAll=!P.autoScale.showAll;save();render()">${r.showAll ? 'רק אחד' : 'הצג את כל ' + r.marks.length}</button></div>` : ''}
    ${r.chain && r.chain.samples && r.chain.samples.length ? `<details style="margin-top:3px"><summary class="muted" style="cursor:pointer">המידות ששימשו לאימות</summary>
      <div class="muted" style="font-size:10.5px">${r.chain.samples.map(s => esc(s.a) + ' ↔ ' + esc(s.b) + ' → ' + s.real.toFixed(2) + ' מ׳').join('<br>')}</div></details>` : ''}
    ${r.pxPerM && over ? `<button style="width:100%;margin-top:6px" onclick="P.calSrc='';asApply(P.autoScale,P.autoScale.pxPerM,P.autoScale.src,true);uiToast('✓ הוחל קנה המידה שזוהה — במקום הכיול הידני')">↺ השתמש בזיהוי (1 מ׳ = ${r.pxPerM.toFixed(1)}px) במקום הכיול הידני (${(1 / P.scale).toFixed(1)}px)</button>` : ''}
    ${!r.pxPerM || over ? '' : (P.calOk ? '' : `<button class="primary" style="width:100%;margin-top:6px;background:#0f6e56" onclick="P.calOk=1;save();render();if(typeof WIZ!=='undefined'&&WIZ)wizRender();uiToast('✓ קנה המידה האוטומטי אושר')">✓ הזיהוי נכון — אשר</button>`)}
    ${asFoundHTML(r)}
    ${typeof asStepButtonsHTML === 'function' ? asStepButtonsHTML() : ''}
  </div>`;
}

/* ===== סריקת זום לתמונה: אריחים מוגדלים (כמו ב-PDF) — ספרות של 5-6px בתמונה קטנה לא נקראות בלי הגדלה ×6-10 ===== */
async function asOcrZoomImage(img, opt = {}) {
  const SC = opt.sc || Math.max(2, Math.min(10, 9000 / Math.max(img.width, img.height))), TILE = opt.tile || 1700, tw = TILE / SC, step = tw * 0.92;
  const worker = await asWorker(); const tokens = [], seen = new Set();
  const cols = Math.max(1, Math.ceil(img.width / step)), rows = Math.max(1, Math.ceil(img.height / step)), tStop = Date.now() + (opt.maxMs || 180000);
  let done = 0, i = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (Date.now() > tStop) break;
    const x0 = c * step, y0 = r * step, wPx = Math.min(tw, img.width - x0), hPx = Math.min(tw, img.height - y0); i++;
    if (wPx < 20 || hPx < 20) continue;
    const cv = document.createElement('canvas'); cv.width = Math.round(wPx * SC); cv.height = Math.round(hPx * SC);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, x0, y0, wPx, hPx, 0, 0, cv.width, cv.height);
    if (!asPrepBin(g, cv.width, cv.height, SC)) continue;
    done++;
    for (const tk of await asOcrBin(worker, cv, SC, x0, y0, false)) { const key = tk.frame + '|' + tk.t + '|' + Math.round(tk.x / 3) + '|' + Math.round(tk.y / 3); if (seen.has(key)) continue; seen.add(key); tokens.push(tk); }
    if (opt.onTile) opt.onTile(i, rows * cols, tokens.length);
  }
  await worker.terminate();
  tokens.__sc = SC; return tokens;   /* פיקסלים של התמונה המקורית, y מלמעלה */
}
/* ===== תכניות ריהוט: מידות השולחנות ("70/70", "80/80", "130") =====
   בתכנית ריהוט אין שרשרת מידות — אבל כל שולחן מסומן במידותיו בס״מ, והוא מצויר בגודלו האמיתי.
   לכל כיתוב כזה צועדים מהמספר החוצה בארבעה כיוונים עד הקו הכהה הראשון שהוא באמת קו (רצף ארוך,
   לא אות של המילה "שולחן" שמעל המספר) → רוחב/עומק השולחן בפיקסלים ↔ W/D שכתובים → פיקסל לס״מ.
   שולחן מסובב = W/D הפוכים; מספר יחיד = שולחן עגול (קוטר). חציון על כל השולחנות + סובלנות 7%. */
function asFurnitureEstimate(cv, tokens) {
  const W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data;
  const dark = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4] < 128;
  /* אורך הרצף הכהה דרך (x,y) בניצב לכיוון הצעידה (עם סובלנות של פיקסל אחד) */
  const runLen = (x, y, horiz) => { let n = 1; for (const s of [-1, 1]) { let gap = 0; for (let i = 1; i < 4000; i++) { const qx = horiz ? x + s * i : x, qy = horiz ? y : y + s * i; if (dark(qx, qy)) { n++; gap = 0; } else if (++gap > 1) break; } } return n; };
  /* צעידה מ-(x,y) בכיוון (dx,dy): מרחק עד קו כהה שאורכו לפחות minRun — או null */
  const march = (x, y, dx, dy, skip, maxD, minRun) => { for (let s = skip; s < maxD; s++) { const px = x + dx * s, py = y + dy * s; if (dark(px, py) && runLen(px, py, !!dy) >= minRun) return s; } return null; };
  const samples = [];
  for (const tk of tokens) {
    const m = /^(\d{2,3})\s*[\/x×X]\s*(\d{2,3})$/.exec(tk.t || ''), m1 = !m && /^\d{2,3}$/.test(tk.t || '') ? [null, tk.t, tk.t] : null;
    const mm = m || m1; if (!mm) continue;
    const a = +mm[1], b = +mm[2]; if (a < 30 || a > 400 || b < 30 || b > 400) continue;
    const vert = tk.frame !== 'h', tw = vert ? tk.h : tk.w, th = vert ? tk.w : tk.h;   /* גודל הכיתוב במסגרת התמונה */
    if (!(th > 3)) continue;
    const cx = Math.round(tk.x), cy = Math.round(tk.y), maxD = Math.max(80, th * 16), minRun = Math.max(8, th * 2.2);
    /* שלוש צעידות מקבילות (מרכז ± 30% מגודל הכיתוב) — החציון מדלג על פיקסל בודד של אות */
    const dist = (dx, dy) => { const arr = []; for (const o of [-0.3, 0, 0.3]) { const r = march(dx ? cx : cx + Math.round(o * tw), dy ? cy : cy + Math.round(o * th), dx, dy, dx ? Math.ceil(tw / 2) + 2 : Math.ceil(th / 2) + 2, maxD, minRun); if (r != null) arr.push(r); } return arr.length >= 2 ? asMedian(arr) : null; };
    const L = dist(-1, 0), R = dist(1, 0), U = dist(0, -1), D = dist(0, 1);
    if (L == null || R == null || U == null || D == null) continue;
    const wpx = L + R, hpx = U + D;
    if (wpx < tw * 1.1 || hpx < th * 1.5) continue;
    const cands = m1 ? [[a, a]] : [[a, b], [b, a]];   /* שולחן מסובב — W/D מתחלפים */
    let best = null;
    for (const [rw, rd] of cands) { const kx = wpx / rw, ky = hpx / rd, dev = Math.abs(kx - ky) / ((kx + ky) / 2); if (dev <= 0.12 && (!best || dev < best.dev)) best = { kx, ky, dev, rw, rd }; }
    if (!best) continue;
    samples.push({ t: tk.t, k: (best.kx + best.ky) / 2 * 100, dev: best.dev, cx: cx - L + wpx / 2, cy: cy - U + hpx / 2, wpx, hpx, rw: best.rw, rd: best.rd, single: !!m1 });
  }
  window.__asFurn = samples;
  if (samples.length < 2) return null;
  const med = asMedian(samples.map(s => s.k));
  const inl = samples.filter(s => Math.abs(s.k - med) / med <= 0.07);
  if (inl.length < 2) return null;
  const k2 = asMedian(inl.map(s => s.k)), mad = asMedian(inl.map(s => Math.abs(s.k - k2))) / k2;
  const marks = inl.slice(0, 40).map(s => ({ a: s.t, b: s.t, va: s.rw / 100, vb: s.rd / 100, vert: false, real: s.rw / 100, ax: s.cx, ay: s.cy, aw: s.wpx, ah: s.hpx, bx: s.cx, by: s.cy, bw: s.wpx, bh: s.hpx }));
  return { unit: 'cm', k: k2, n: inl.length, total: samples.length, mad, furniture: true, marks,
    samples: inl.slice(0, 6).map(s => ({ a: s.t, b: 'נמדד ' + Math.round(s.wpx) + '×' + Math.round(s.hpx) + 'px', real: s.rw / 100, k: s.k })) };
}

/* ================= PDF: שכבת הטקסט ================= */
/* טוקנים משכבת הטקסט של ה-PDF (נקודות PDF, y מלמטה) */
function asPdfTextTokens(tc) {
  const tokens = [];
  for (const it of tc.items) {
    const t = (it.str || '').trim(); if (!t) continue;
    const [a, b, c, d, e, f] = it.transform;
    const rot = Math.atan2(b, a);
    const h = Math.hypot(c, d) || 8, w = it.width || h * 0.6 * t.length;
    const vert = Math.abs(Math.abs(rot) - Math.PI / 2) < 0.3;
    const horiz = Math.abs(rot) < 0.3 || Math.abs(Math.abs(rot) - Math.PI) < 0.3;
    if (!vert && !horiz) continue;
    const cx = e + Math.cos(rot) * w / 2 - Math.sin(rot) * h / 2;
    const cy = f + Math.sin(rot) * w / 2 + Math.cos(rot) * h / 2;
    tokens.push({ t, x: cx, y: cy, w, h, frame: vert ? 'v' : 'h' });
  }
  return tokens;
}
function asFinishPdf(r, tokens, pg, bgW) {
  const vp = pg.getViewport({ scale: 1 }), pageW = vp.width;
  const lines = [...asLines(tokens, 'h'), ...asLines(tokens, 'v'), ...asLines(tokens, 'w')].map(l => l.text);
  r.textSample = lines.filter(t => /[:\/]/.test(t)).slice(0, 25);
  const pxPerM = r.unitPerM ? r.unitPerM * (bgW / pageW) : null;
  asNormMarks(r, pageW, vp.height, true);
  r.tokens = tokens.length; r.pageMm = [Math.round(pageW / AS_PT_PER_MM), Math.round(vp.height / AS_PT_PER_MM)]; r.found = asFoundList(tokens, pageW, vp.height, true);
  asApply(r, pxPerM, 'pdf');
  return pxPerM;
}
/* ===== שלב 1 — זיהוי קנה המידה: הכיתוב "1:N" בחותמת השרטוט =====
   שכבת הטקסט של ה-PDF, ואם אין — OCR של פינת החותמת בלבד (שניות בודדות). התוצאה מוחלת מיד (🟡);
   האימות מול מידות בשרטוט הוא שלב 2 (asVerifyAt) — לחיצה ליד מידה כתובה. */
async function autoScalePdf(pg, bgW) {
  try {
    const tc = await pg.getTextContent();
    const tokens = asPdfTextTokens(tc);
    window.__asTextToks = tokens;
    let ratio = asFindRatio([...asLines(tokens, 'h'), ...asLines(tokens, 'v'), ...asLines(tokens, 'w')].map(l => l.text).concat(tokens.map(t => t.t)), tokens);
    if (!ratio) {
      uiToast('🔍 קורא את חותמת השרטוט…', 4000);
      const toks = await asOcrZoomPdf(pg, { sc: 6, stampOnly: true });
      toks.forEach(tk => tokens.push(tk));
      ratio = toks.__ratio || null;
    }
    const ptPerM_ratio = ratio ? (1000 * AS_PT_PER_MM) / ratio.n : null;
    const r = asDecide(tokens, ratio, ptPerM_ratio);
    r.step = 1;
    const pxPerM = asFinishPdf(r, tokens, pg, bgW);
    uiToast(pxPerM ? '🔍 שלב 1: נקרא קנה מידה 1:' + ratio.n + ' והוחל · שלב 2: לחץ ליד מידה בתכנית לאימות' : '🔍 לא נמצא כיתוב 1:N בחותמת — הקלד את קנה המידה, או לחץ ליד מידה כתובה בתכנית (שלב 2)', 7000);
    return r;
  } catch (e) { console.warn('autoScalePdf', e); return null; }
}

/* ================= תמונה: OCR מקומי ================= */
async function asOcrTokens(cv) {
  if (!window.Tesseract) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js');
  const worker = await Tesseract.createWorker('eng');
  /* טקסט מפוזר (PSM 11): מספרי מידות פזורים על שרטוט, לא פסקאות */
  await worker.setParameters({ tessedit_char_whitelist: '0123456789.,:/', preserve_interword_spaces: '1', tessedit_pageseg_mode: '11' });
  const pass = async (canvas, frame, map) => {
    const res = await worker.recognize(canvas);
    const out = [];
    for (const w of (res.data.words || [])) {
      const t = (w.text || '').trim(); if (!t || w.confidence < 55) continue;
      const bb = w.bbox; const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
      const p = map(cx, cy);
      out.push({ t, x: p.x, y: p.y, w: bb.x1 - bb.x0, h: bb.y1 - bb.y0, frame, c: w.confidence });
    }
    return out;
  };
  const tokens = await pass(cv, 'h', (x, y) => ({ x, y }));
  /* טקסט אנכי (מידות לאורך קירות): מסובבים ב-90° לכל כיוון וקוראים שוב; המרחקים נשמרים */
  const rot = ang => { const rc = document.createElement('canvas'); rc.width = cv.height; rc.height = cv.width;
    const g = rc.getContext('2d'); g.translate(rc.width / 2, rc.height / 2); g.rotate(ang); g.drawImage(cv, -cv.width / 2, -cv.height / 2); return rc; };
  /* סיבוב עם כיוון השעון: (x,y) → (H−y, x) ולכן חזרה: x = y′, y = H − x′ */
  tokens.push(...await pass(rot(Math.PI / 2), 'v', (x, y) => ({ x: y, y: cv.height - x })));
  /* נגד כיוון השעון: (x,y) → (y, W−x) ולכן חזרה: x = W − y′, y = x′ */
  tokens.push(...await pass(rot(-Math.PI / 2), 'w', (x, y) => ({ x: cv.width - y, y: x })));
  await worker.terminate();
  return tokens;
}
/* OCR באריחים על קנבס גדול (מידות בשרטוט אדריכלי קטנות — מפוזרות על דף ענק): אריחי ~1600px עם חפיפה, שלושה כיוונים לכל אריח */
async function asOcrTiles(cv) {
  if (!window.Tesseract) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js');
  const worker = await Tesseract.createWorker('eng');
  await worker.setParameters({ tessedit_char_whitelist: '0123456789.,:/', preserve_interword_spaces: '1', tessedit_pageseg_mode: '11' });
  const T = 1600, OV = 120, out = [], seen = new Set();
  const rot = (src, ang) => { const rc = document.createElement('canvas'); rc.width = src.height; rc.height = src.width; const g = rc.getContext('2d'); g.translate(rc.width / 2, rc.height / 2); g.rotate(ang); g.drawImage(src, -src.width / 2, -src.height / 2); return rc; };
  for (let ty = 0; ty < cv.height; ty += T - OV) for (let tx = 0; tx < cv.width; tx += T - OV) {
    const w = Math.min(T, cv.width - tx), h = Math.min(T, cv.height - ty); if (w < 60 || h < 60) continue;
    const tile = document.createElement('canvas'); tile.width = w; tile.height = h; tile.getContext('2d').drawImage(cv, tx, ty, w, h, 0, 0, w, h);
    /* אריח לבן לגמרי — דילוג */
    const d = tile.getContext('2d').getImageData(0, 0, w, h).data; let dark = 0; for (let i = 0; i < d.length; i += 64) if (d[i] < 128) dark++; if (dark < 20) continue;
    const passes = [[tile, 'h', (x, y) => ({ x, y })], [rot(tile, Math.PI / 2), 'v', (x, y) => ({ x: y, y: h - x })], [rot(tile, -Math.PI / 2), 'w', (x, y) => ({ x: w - y, y: x })]];
    for (const [c2, frame, map] of passes) {
      const res = await worker.recognize(c2);
      for (const wd of (res.data.words || [])) { const t = (wd.text || '').trim(); if (!t || wd.confidence < 55 || !/\d/.test(t)) continue;
        const bb = wd.bbox, p = map((bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2), X = p.x + tx, Y = p.y + ty;
        const key = frame + '|' + t + '|' + Math.round(X / 8) + '|' + Math.round(Y / 8); if (seen.has(key)) continue; seen.add(key);
        out.push({ t, x: X, y: Y, w: bb.x1 - bb.x0, h: bb.y1 - bb.y0, frame, c: wd.confidence }); }
    }
  }
  await worker.terminate();
  return out;
}
/* ===== סריקת זום: אריחים מרונדרים ישירות מה-PDF ברזולוציה גבוהה =====
   הקנבס הענק (7200px) נתן ~16px לספרה — קטן מדי ל-OCR. כאן כל אריח מרונדר בנפרד בהגדלה (ברירת מחדל ×6),
   כך שספרת מידה יוצאת ~30-40px. סדר הסריקה: טבעת האריחים החיצונית קודם (שם רצות שרשרות המידות),
   ואחרי כל אריח נבדק אם כבר יש שרשרת מידות עקבית — ואז עוצרים. */
/* ניקוי אריח לפני OCR: משאירים רק רכיבים מחוברים קטנים (ספרות ואותיות) ומוחקים קירות, קווי מידה ארוכים,
   מסגרות טבלה והצללות — הם אלה שמאטים את Tesseract פי 10 באריחים צפופים, ובלעדיהם הספרות נקראות נקי יותר.
   px = RGBA בינארי (0 / 255). מחזיר כמה פיקסלים כהים נשארו */
function asKeepSmall(px, W, H, maxSide) {
  const N = W * H, lab = new Int32Array(N), st = new Int32Array(N);
  let kept = 0, comp = 0;
  for (let i = 0; i < N; i++) {
    if (px[i * 4] !== 0 || lab[i]) continue;
    comp++;
    let sp = 0, minx = W, maxx = 0, miny = H, maxy = 0, cnt = 0; st[sp++] = i; lab[i] = comp;
    const pix = [];
    while (sp) {
      const p = st[--sp]; pix.push(p); cnt++;
      const y = (p / W) | 0, x = p - y * W;
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
      if (x > 0 && px[(p - 1) * 4] === 0 && !lab[p - 1]) { lab[p - 1] = comp; st[sp++] = p - 1; }
      if (x < W - 1 && px[(p + 1) * 4] === 0 && !lab[p + 1]) { lab[p + 1] = comp; st[sp++] = p + 1; }
      if (y > 0 && px[(p - W) * 4] === 0 && !lab[p - W]) { lab[p - W] = comp; st[sp++] = p - W; }
      if (y < H - 1 && px[(p + W) * 4] === 0 && !lab[p + W]) { lab[p + W] = comp; st[sp++] = p + W; }
    }
    const w = maxx - minx + 1, h = maxy - miny + 1;
    /* גדול מדי לספרה, או דק וארוך (קו), או נקודת רעש */
    if (w > maxSide || h > maxSide || cnt < 6) { for (const p of pix) { px[p * 4] = px[p * 4 + 1] = px[p * 4 + 2] = 255; } }
    else kept += cnt;
  }
  return kept;
}
/* OCR של קנבס בינארי אחד (אחרי חידוד וניקוי): 1 או 3 סיבובים. מחזיר טוקנים ביחידות המקור (x0,y0 + פיקסל/SC), y מלמעלה */
async function asOcrBin(worker, cv, SC, x0, y0, hOnly) {
  const rot = (src, ang) => { const rc = document.createElement('canvas'); rc.width = src.height; rc.height = src.width; const g = rc.getContext('2d'); g.translate(rc.width / 2, rc.height / 2); g.rotate(ang); g.drawImage(src, -src.width / 2, -src.height / 2); return rc; };
  const passes = [[cv, 'h', (x, y) => ({ x, y })]];
  if (!hOnly) passes.push([rot(cv, Math.PI / 2), 'v', (x, y) => ({ x: y, y: cv.height - x })], [rot(cv, -Math.PI / 2), 'w', (x, y) => ({ x: cv.width - y, y: x })]);
  const out = [];
  for (const [c2, frame, map] of passes) {
    const res = await worker.recognize(c2);
    for (const wd of (res.data.words || [])) {
      const txt = (wd.text || '').trim();
      if (!txt || wd.confidence < 55 || !/^\d+([.,]\d+)?$|1\s*[:\/]\s*\d{2,4}|^\d{2,3}\/\d{2,3}$/.test(txt)) continue;   /* גם מידות ריהוט 70/70 */
      const bb = wd.bbox, p = map((bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2);
      out.push({ t: txt, x: x0 + p.x / SC, y: y0 + p.y / SC, w: (bb.x1 - bb.x0) / SC, h: (bb.y1 - bb.y0) / SC, frame, c: wd.confidence });
    }
  }
  return out;
}
/* חידוד לשחור-לבן + ניקוי רכיבים גדולים. מחזיר כמה פיקסלי-גליף נשארו (0 = אין מה לקרוא) */
function asPrepBin(g, W, H, SC) {
  const id = g.getImageData(0, 0, W, H), px = id.data;
  let dark = 0; for (let i = 0; i < px.length; i += 256) if (px[i] < 140) dark++;
  if (dark < 12) return 0;
  for (let i = 0; i < px.length; i += 4) { const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2], v = l < 190 ? 0 : 255; px[i] = px[i + 1] = px[i + 2] = v; }
  const kept = asKeepSmall(px, W, H, Math.round(16 * SC));   /* ספרה עד ~16 נק׳ (5.6 מ״מ) */
  if (kept < 40) return 0;
  g.putImageData(id, 0, 0);
  return kept;
}
async function asWorker() {
  if (!window.Tesseract) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js');
  const worker = await Tesseract.createWorker('eng');
  await worker.setParameters({ tessedit_char_whitelist: '0123456789.,:/', preserve_interword_spaces: '1', tessedit_pageseg_mode: '11' });
  return worker;
}
/* סריקת PDF בזום באריחים. מצבים:
   stampOnly — רק פינת החותמת (טקסט אופקי) עד שנקרא "1:N"      → שלב 1
   at:{x,y}  — אריח אחד סביב נקודה (נקודות PDF, y מלמעלה)        → שלב 2, אימות ליד מידה
   אחרת      — סריקה מלאה: חותמת ואז המידות (טבעת חיצונית קודם) */
async function asOcrZoomPdf(pg, opt = {}) {
  const vp1 = pg.getViewport({ scale: 1 }), SC = opt.sc || 6, TILE = opt.tile || 1700, OV = 0.08;
  const tw = TILE / SC, stepPt = tw * (1 - OV), cols = Math.max(1, Math.ceil(vp1.width / stepPt)), rows = Math.max(1, Math.ceil(vp1.height / stepPt));
  const worker = await asWorker();
  const tokens = [], seen = new Set();
  const maxTiles = opt.maxTiles || 70, tStop = Date.now() + (opt.maxMs || 240000);
  let ratio = opt.ratio || null, ratioAt = -1;
  const ptPerM = n => (1000 * AS_PT_PER_MM) / n;
  let done = 0, scanned = 0;
  const lines = () => [...asLines(tokens, 'h'), ...asLines(tokens, 'v'), ...asLines(tokens, 'w')];
  const log = []; window.__asLog = log;
  const scanTile = async (x0, y0, hOnly) => {
    const T0 = Date.now(), n0 = tokens.length;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0);
    const wPt = Math.min(tw, vp1.width - x0), hPt = Math.min(tw, vp1.height - y0);
    if (wPt < 40 || hPt < 40) return false;
    const cv = document.createElement('canvas');
    cv.width = Math.round(wPt * SC); cv.height = Math.round(hPt * SC);
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: g, viewport: pg.getViewport({ scale: SC, offsetX: -x0 * SC, offsetY: -y0 * SC }) }).promise;
    scanned++;
    const kept = asPrepBin(g, cv.width, cv.height, SC);
    if (!kept) { log.push({ x: Math.round(x0), y: Math.round(y0), skip: 'no glyphs', ms: Date.now() - T0 }); return false; }
    done++;
    for (const tk of await asOcrBin(worker, cv, SC, x0, y0, hOnly)) {
      const key = tk.frame + '|' + tk.t + '|' + Math.round(tk.x / 3) + '|' + Math.round(tk.y / 3);
      if (seen.has(key)) continue; seen.add(key);
      tk.y = vp1.height - tk.y;   /* נקודות PDF — y מלמטה */
      tokens.push(tk);
    }
    if (!ratio) { ratio = asFindRatio(lines().map(l => l.text).concat(tokens.map(t => t.t)), tokens); if (ratio) { ratioAt = done; if (opt.onRatio) opt.onRatio(ratio); } }
    if (opt.onTile) opt.onTile(done, Math.min(rows * cols, maxTiles), tokens.length, ratio);
    log.push({ x: Math.round(x0), y: Math.round(y0), hOnly: !!hOnly, ms: Date.now() - T0, kept, toks: tokens.length - n0, ratio: ratio && ratio.n });
    return true;
  };
  const fin = () => { tokens.__tiles = done; tokens.__scanned = scanned; tokens.__ratioAt = ratioAt; tokens.__ratio = ratio; return tokens; };
  /* אימות ליד נקודה: אריח אחד סביבה, כל הסיבובים */
  if (opt.at) {
    await scanTile(opt.at.x - tw / 2, opt.at.y - tw / 2, false);
    await worker.terminate(); return fin();
  }
  /* שלב א — החותמת: אריחים מעוגנים לפינה הימנית-תחתונה (ואם אין שם — לשמאלית-תחתונה), טקסט אופקי בלבד. שם כתוב "קנה מידה 1:N" */
  if (!ratio) {
    const W = vp1.width, H = vp1.height, s2 = tw * 0.92;
    const stamp = [[W - tw, H - tw], [W - tw - s2, H - tw], [W - tw, H - tw - s2], [W - tw - s2, H - tw - s2], [0, H - tw], [s2, H - tw],
      [0, 0], [0, s2], [W - tw, 0], [W - tw, s2], [0, H - tw - s2], [s2, 0]];   /* חותמת בעמודה בצד שמאל/ימין או למעלה */
    for (const [x, y] of stamp) { if (ratio || Date.now() > tStop) break; await scanTile(x, y, true); }
  }
  if (opt.stampOnly) { await worker.terminate(); return fin(); }
  /* שלב ב — מפת צפיפות זולה (רינדור אחד ברזולוציה נמוכה) ואז רשת אריחים: טבעת חיצונית קודם, בתוכה דלילים לפני צפופים, ריקים בסוף */
  let LC = null;
  try {
    const k = 1200 / vp1.width, lc = document.createElement('canvas'); lc.width = Math.round(vp1.width * k); lc.height = Math.round(vp1.height * k);
    const lg = lc.getContext('2d'); lg.fillStyle = '#fff'; lg.fillRect(0, 0, lc.width, lc.height);
    await pg.render({ canvasContext: lg, viewport: pg.getViewport({ scale: k }) }).promise;
    LC = { k, w: lc.width, h: lc.height, d: lg.getImageData(0, 0, lc.width, lc.height).data };
  } catch (e) { console.warn('density map', e); }
  const D = (x0, y0, w, h) => {
    if (!LC) return 0.5;
    const X0 = Math.round(x0 * LC.k), Y0 = Math.round(y0 * LC.k), X1 = Math.min(LC.w, Math.round((x0 + w) * LC.k)), Y1 = Math.min(LC.h, Math.round((y0 + h) * LC.k));
    let dark = 0, n = 0; for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { n++; if (LC.d[(y * LC.w + x) * 4] < 200) dark++; }
    return n ? dark / n : 0;
  };
  const order = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = c * stepPt, y0 = r * stepPt; if (vp1.width - x0 < 40 || vp1.height - y0 < 40) continue;
    order.push({ x0, y0, ring: Math.min(r, c, rows - 1 - r, cols - 1 - c), d: D(x0, y0, tw, tw) });
  }
  order.sort((a, b) => (a.d < 0.0004) - (b.d < 0.0004) || a.ring - b.ring || a.d - b.d);
  let tConf = ratio ? Date.now() + (opt.confirmMs || 15000) : 0;
  for (const t of order) {
    if (done >= maxTiles || Date.now() > tStop) break;
    if (ratio && Date.now() > tConf) break;
    if (!(await scanTile(t.x0, t.y0, false))) continue;
    const ln = lines();
    if (ratio) {
      if (!tConf) tConf = Date.now() + (opt.confirmMs || 15000);
      const agree = ['mm', 'cm', 'm'].map(u => asChainEstimate(ln, u, ptPerM(ratio.n))).filter(Boolean).sort((a, b) => b.n - a.n)[0];
      if (agree && agree.n >= 2) break;
      continue;
    }
    if (done % 3 === 0 && tokens.length >= 6) {
      const best = ['mm', 'cm', 'm'].map(u => asChainEstimate(ln, u)).filter(Boolean).sort((a, b) => b.n - a.n || a.mad - b.mad)[0];
      if (best && best.n >= (opt.enough || 8) && best.mad <= 0.02) break;
    }
  }
  await worker.terminate();
  return fin();
}
async function autoScaleImage(img, bgW) {
  try {
    uiToast('🔍 מזהה קנה מידה מהתמונה (OCR מקומי, בלי AI) — ממשיכים בינתיים…', 5000);
    /* ספרות בשרטוט קטנות — מגדילים עד פי 4 (צלע עד ~3600px) והופכים לשחור-לבן חד */
    const k = Math.max(1, Math.min(4, 3600 / Math.max(img.width, img.height)));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
    const id = g.getImageData(0, 0, cv.width, cv.height), px = id.data;
    for (let i = 0; i < px.length; i += 4) { const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; const v = l < 150 ? 0 : 255; px[i] = px[i + 1] = px[i + 2] = v; }
    g.putImageData(id, 0, 0);
    const tokens = await asOcrTokens(cv);
    window.__asTokens = tokens; /* לניפוי: מה ה-OCR קרא */
    const lines = [...asLines(tokens, 'h'), ...asLines(tokens, 'v'), ...asLines(tokens, 'w')].map(l => l.text);
    const ratio = asFindRatio(lines.concat(tokens.map(t => t.t)), tokens);
    /* בתמונה אין גודל דף — אבל אם בחותמת כתוב פורמט הגיליון (A3, A1…), ובהנחה שהתמונה היא הגיליון המלא, אפשר לחשב ממנו */
    let sheetK = null, sheet = '';
    if (ratio) { const SH = { A0: 1189, A1: 841, A2: 594, A3: 420, A4: 297 }; const st = tokens.map(t => /^\s*(A[0-4])\s*$/i.exec(t.t || '')).filter(Boolean)[0] || /(?:גיליון|גליון|פורמט|format|sheet)\s*[:\-]?\s*(A[0-4])\b/i.exec(lines.join(' \n ')) || /\b(A[0-4])\s*(?:גיליון|גליון)/i.exec(lines.join(' \n '));
      if (st) { sheet = st[1].toUpperCase(); sheetK = Math.max(cv.width, cv.height) / (SH[sheet] / 1000 * ratio.n); } }
    let r = asDecide(tokens, ratio, sheetK);
    /* לא נמצא בקריאה המהירה: סריקת זום באריחים מוגדלים — הספרות בתמונה קטנה (5-6px) נקראות רק בהגדלה */
    if (!r.unitPerM || r.conf === 'low' || r.conf === 'none') { try {
      const t2 = await asOcrZoomImage(img, { onTile: (i, n, nt) => { if (i % 4 === 0) uiToast('🔍 סורק את התכנית בהגדלה… אריח ' + i + '/' + n + ' · ' + nt + ' מספרים נקראו', 3000); } });
      for (const tk of t2) tokens.push({ t: tk.t, x: tk.x * k, y: tk.y * k, w: tk.w * k, h: tk.h * k, frame: tk.frame, c: tk.c, zoom: true });
      window.__asTokens = tokens;
      const lines2 = [...asLines(tokens, 'h'), ...asLines(tokens, 'v'), ...asLines(tokens, 'w')].map(l => l.text);
      const ratio2 = ratio || asFindRatio(lines2.concat(tokens.map(t => t.t)), tokens);
      const r2 = asDecide(tokens, ratio2, sheetK); if (r2.unitPerM && (!r.unitPerM || (r2.chain && (!r.chain || r2.chain.n > r.chain.n)))) r = r2;
    } catch (e) { console.warn('zoom image', e); } }
    /* תכנית ריהוט (בלי שרשרת מידות): מידות השולחנות הכתובות — 70/70, 80/80, 130 */
    if (!r.unitPerM || r.conf === 'low' || r.conf === 'none') { try { const f = asFurnitureEstimate(cv, tokens);
      if (f && (!r.chain || f.n >= 2)) { r.chain = { unit: 'cm', n: f.n, total: f.total, mad: f.mad, k: f.k, samples: f.samples, marks: f.marks, furniture: true }; r.unitPerM = f.k; r.conf = f.n >= 5 && f.mad <= 0.03 ? 'high' : f.n >= 3 ? 'medium' : 'low'; r.method = 'furniture'; r.dev = null;
        r.note = 'לפי מידות הריהוט הכתובות בשרטוט: ' + f.n + ' שולחנות עם כיתוב (' + [...new Set(f.samples.map(x => x.a))].slice(0, 4).join(', ') + ') נמדדו ונמצאו עקביים' + (f.total > f.n ? ' · ' + (f.total - f.n) + ' לא תואמים הושמטו' : '') + ' — בדוק בעין את הקו האדום על שולחן'; } } catch (e) { console.warn('furniture', e); } }
    if (sheet) { r.sheet = sheet; r.note = (r.note || '') + ' · גודל הדף לפי הכיתוב "גיליון ' + sheet + '" (בהנחה שהתמונה היא הגיליון המלא)'; }
    const pxPerM = r.unitPerM ? r.unitPerM * (bgW / cv.width) : null;
    asNormMarks(r, cv.width, cv.height, false);
    r.tokens = tokens.length; r.found = asFoundList(tokens, cv.width, cv.height, false);
    asApply(r, pxPerM, 'ocr');
    uiToast(pxPerM ? '🔍 קנה מידה זוהה מהתמונה: ' + asLabel(r) : '🔍 לא זוהה קנה מידה מהתמונה — ' + r.note, 6000);
    return r;
  } catch (e) { console.warn('autoScaleImage', e); uiToast('⚠ זיהוי אוטומטי נכשל: ' + (e.message || e)); return null; }
}
/* הרצה חוזרת על תכנית קיימת (תמונת הרקע השמורה) */
/* עמוד ה-PDF של הגיליון הנוכחי (נטען מהשרת לפי דרישה; נשמר בזיכרון לשלב 2) */
async function asPdfPage() {
  if (!P.bgPdf && P.hasPdf && typeof sheetFetchBg === 'function') { uiToast('⏳ מביא את ה-PDF המקורי מהשרת…', 4000); await sheetFetchBg(P, curSheet(P), true); }
  if (!P.bgPdf) return null;
  const key = P.id + '|' + (P.curSheet || '') + '|' + (P.bgPdfPage || 1) + '|' + P.bgPdf.length;
  if (window.__asPg && window.__asPg.key === key) return window.__asPg.pg;
  if (!window.pdfjsLib) { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; }
  const bytes = typeof bgPdfBytes === 'function' ? bgPdfBytes() : Uint8Array.from(atob(P.bgPdf.replace(/^data:[^,]*,/, '')), ch => ch.charCodeAt(0));
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise, pg = await doc.getPage(P.bgPdfPage || 1);
  window.__asPg = { key, pg };
  return pg;
}
/* שלב 1 — זיהוי קנה המידה מהכיתוב */
async function autoScaleFromBg() {
  if (!P.bg) { uiToast('אין תכנית'); return; }
  try {
    const pg = await asPdfPage();
    if (pg) return autoScalePdf(pg, P.bgW || 1400);
  } catch (e) { console.warn('autoScaleFromBg pdf', e); }
  const img = new Image();
  img.onload = () => autoScaleImage(img, P.bgW || 1400);
  img.src = P.bg;
}
/* ===== שלב 2 — אימות ליד נקודה מסומנת =====
   המשתמש לוחץ על התכנית ליד מספר מידה; קוראים בזום רק את האזור הזה, מחפשים זוג מידות סמוכות
   שמסכים עם הכיתוב (או קובע קנה מידה כשאין כיתוב), ומסמנים אותו באדום על התכנית. כל לחיצה נוספת מוסיפה זוגות. */
function asVerifyMode() {
  if (!P.bg) { uiToast('אין תכנית'); return; }
  window.__asPick = window.__asPick ? null : { at: Date.now() };
  render();
  if (window.__asPick) uiToast('📐 לחץ על התכנית ליד מספר מידה (שרשרת מידות) — Esc לביטול', 6000);
}
async function asVerifyAt(pt) {
  try {
    if (P.bgRot) { uiToast('לאימות ליד נקודה סובב את התכנית חזרה ל-0°'); return; }
    const W = P.bgW || 1400, H = bgHeightPx();
    const u = (pt.x - bgLeft()) / W, v = (pt.y - bgTop()) / H;
    if (u < 0 || u > 1 || v < 0 || v > 1) { uiToast('לחץ בתוך התכנית'); return; }
    uiToast('🔍 קורא את המידות ליד הנקודה…', 5000);
    const pg = await asPdfPage();
    const prev = P.autoScale || {};
    const ratio = prev.ratio ? { n: prev.ratio, votes: 1 } : null;
    const key = P.id + '|' + (P.curSheet || '');
    if (!window.__asVer || window.__asVer.key !== key) window.__asVer = { key, toks: [] };
    let r, pxPerM;
    if (pg) {
      const vp = pg.getViewport({ scale: 1 });
      /* אריח אחד בזום גבוה (×9, ספרות של 1.5 מ״מ יוצאות ~40px) — 35 ס״מ נייר סביב הנקודה */
      const toks = await asOcrZoomPdf(pg, { sc: 9, tile: 3200, at: { x: u * vp.width, y: v * vp.height } });
      if (!toks.length) { uiToast('לא נקראו מספרים ליד הנקודה — לחץ קרוב יותר למספר מידה, או נסה נקודה אחרת', 6000); return; }
      window.__asVer.toks.push(...toks);
      const tokens = [...(window.__asTextToks || []), ...window.__asVer.toks];
      r = asDecide(tokens, ratio, ratio ? (1000 * AS_PT_PER_MM) / ratio.n : null, 0.05);
      r.step = 2; r.verified = (prev.verified || 0) + 1; r.showAll = true;
      pxPerM = asFinishPdf(r, tokens, pg, W);
    } else {
      /* תמונה: חיתוך סביב הנקודה, הגדלה, ניקוי ו-OCR */
      const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = P.bg; });
      const side = Math.round(Math.max(img.width, img.height) * 0.14), SC = Math.max(1, Math.min(6, 1700 / side));
      const x0 = Math.max(0, Math.round(u * img.width - side / 2)), y0 = Math.max(0, Math.round(v * img.height - side / 2));
      const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(side * SC);
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, x0, y0, side, side, 0, 0, cv.width, cv.height);
      if (!asPrepBin(g, cv.width, cv.height, SC)) { uiToast('לא נקראו מספרים ליד הנקודה — נסה נקודה אחרת', 6000); return; }
      const worker = await asWorker();
      const toks = await asOcrBin(worker, cv, SC, x0, y0, false);
      await worker.terminate();
      if (!toks.length) { uiToast('לא נקראו מספרים ליד הנקודה — לחץ קרוב יותר למספר מידה, או נסה נקודה אחרת', 6000); return; }
      window.__asVer.toks.push(...toks);
      const tokens = window.__asVer.toks;
      r = asDecide(tokens, ratio, null, 0.05);
      r.step = 2; r.verified = (prev.verified || 0) + 1; r.tokens = tokens.length; r.pageMm = prev.pageMm;
      pxPerM = r.unitPerM ? r.unitPerM * (W / img.width) : null;
      asNormMarks(r, img.width, img.height, false);
      asApply(r, pxPerM, 'image');
    }
    if (!r.chain) uiToast('נקראו ' + window.__asVer.toks.length + ' מספרים אבל לא זוג מידות סמוכות — לחץ ליד שרשרת מידות (שני מספרים על אותו קו)', 7000);
    else uiToast((r.conf === 'high' ? '✓ אומת: ' : '📐 ') + asLabel(r), 6000);
  } catch (e) { console.warn('asVerifyAt', e); uiToast('האימות נכשל: ' + (e.message || e)); }
}
window.asVerifyMode = asVerifyMode; window.asVerifyAt = asVerifyAt;
/* ===== כיול לפי שולחן מסומן (תכניות ריהוט בלי שרשרת מידות) =====
   לחיצה על שולחן שכתובה עליו מידה (70/70, 80/80, 130…): מודדים את המלבן/העיגול הסגור שמקיף את הנקודה
   (צעידה החוצה בארבעה כיוונים עד קו של השולחן — רכיב מחובר גדול, לא אות של הכיתוב), ושואלים מה כתוב.
   פיקסלים ÷ ס״מ = קנה המידה. כל שולחן נוסף מחזק (חציון, סובלנות 7%). הקו האדום נוחת על קצות השולחן לבדיקה בעין. */
function asTableBox(cv, x, y) {
  /* חלון סביב הלחיצה (±300px בקנבס המוגדל ≈ 2 מ׳), בינארי; מוחקים רכיבים קטנים (אותיות וספרות של הכיתוב) ונשארים עם קווי השולחן, קו המידה והכיסאות */
  const W = cv.width, H = cv.height, R = 300;
  x = Math.round(x); y = Math.round(y);
  const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(W, x + R), y1 = Math.min(H, y + R), w = x1 - x0, h = y1 - y0;
  if (w < 20 || h < 20) return null;
  const d = cv.getContext('2d').getImageData(x0, y0, w, h).data, bin = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) bin[i] = d[i * 4] < 128 ? 1 : 0;
  const lab = new Int32Array(w * h), st = new Int32Array(w * h); let comp = 0;
  for (let i = 0; i < w * h; i++) {
    if (!bin[i] || lab[i]) continue;
    comp++; let sp = 0, minx = w, maxx = 0, miny = h, maxy = 0; st[sp++] = i; lab[i] = comp; const pix = [];
    while (sp) { const p = st[--sp]; pix.push(p); const yy = (p / w) | 0, xx = p - yy * w; if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy;
      if (xx > 0 && bin[p - 1] && !lab[p - 1]) { lab[p - 1] = comp; st[sp++] = p - 1; } if (xx < w - 1 && bin[p + 1] && !lab[p + 1]) { lab[p + 1] = comp; st[sp++] = p + 1; }
      if (yy > 0 && bin[p - w] && !lab[p - w]) { lab[p - w] = comp; st[sp++] = p - w; } if (yy < h - 1 && bin[p + w] && !lab[p + w]) { lab[p + w] = comp; st[sp++] = p + w; } }
    const cw = maxx - minx, ch = maxy - miny;
    /* אות / ספרה / רעש, או מילה/מספר (נמוך ורחב, עד ~90px) — נמחק; קווי שולחן (≥110px) נשארים */
    if ((cw < 24 && ch < 24) || (ch <= 20 && cw < 90) || (cw <= 20 && ch < 90)) for (const p of pix) bin[p] = 0;
  }
  const cx = x - x0, cy = y - y0, dk = (px, py) => px >= 0 && py >= 0 && px < w && py < h && bin[py * w + px] === 1;
  /* קרן מהלחיצה עד הפיקסל הכהה הראשון; שלוש קרניים מקבילות (±15px) — קו מידה שעובר דרך המרכז נתפס רק באחת והחציון מדלג עליו */
  /* כל הפגיעות לאורך הקרן (עד 6), עם דילוג על הרצף הכהה */
  const ray = (sx, sy, dx, dy, min) => { const hits = []; for (let s = 3; s < R && hits.length < 6; s++) { if (dk(sx + dx * s, sy + dy * s)) { if (s >= min) hits.push(s); while (s < R && dk(sx + dx * s, sy + dy * s)) s++; } } return hits[0] ?? null; };
  const dist = (dx, dy, min) => { const a = []; for (const o of [-15, 0, 15]) { const r = ray(dx ? cx : cx + o, dy ? cy : cy + o, dx, dy, min || 0); if (r != null) a.push(r); } return a.length >= 2 ? asMedian(a) : null; };
  /* קו מידה שעובר דרך המרכז ("⟵130⟶") נפגע קרוב מאוד; הצד שבו הפגיעה הראשונה רחוקה יותר הוא הבסיס, ובציר השני מתעלמים מפגיעות קרובות מ-30% ממנו */
  let L = dist(-1, 0), Rr = dist(1, 0), U = dist(0, -1), D = dist(0, 1);
  if (L == null || Rr == null || U == null || D == null) return null;
  const hb = Math.min(L, Rr), vb = Math.min(U, D);
  if (hb >= vb) { const min = hb * 0.3; U = dist(0, -1, min); D = dist(0, 1, min); } else { const min = vb * 0.3; L = dist(-1, 0, min); Rr = dist(1, 0, min); }
  if (L == null || Rr == null || U == null || D == null) return null;
  const bw = L + Rr, bh = U + D; if (bw < 12 || bh < 12) return null;
  /* ארבעת הקצוות חייבים להיות סבירים זה מול זה (שולחן, לא פינת חדר): יחס עד 1:3 */
  if (bw / bh > 4 || bh / bw > 4) return null;
  return { w: bw, h: bh, cx: x - L + bw / 2, cy: y - U + bh / 2 };
}
/* ===== קנבס בינארי של התכנית (תמונה, או עמוד ה-PDF מרונדר) — משותף לכיול לפי שולחן ולפי מידה מסומנת ===== */
async function asBinCanvas() {
  const key = P.id + '|' + (P.curSheet || '') + '|' + (P.bg || '').length + '|' + (P.bgPdf ? P.bgPdf.length : 0);
  if (window.__asBin && window.__asBin.key === key) return window.__asBin;
  let src, k;
  let pg = null; try { pg = await asPdfPage(); } catch (e) { pg = null; }
  if (pg) {
    const vp1 = pg.getViewport({ scale: 1 }); k = Math.min(6, 3600 / Math.max(vp1.width, vp1.height));
    src = document.createElement('canvas'); src.width = Math.round(vp1.width * k); src.height = Math.round(vp1.height * k);
    const g0 = src.getContext('2d'); g0.fillStyle = '#fff'; g0.fillRect(0, 0, src.width, src.height);
    await pg.render({ canvasContext: g0, viewport: pg.getViewport({ scale: k }) }).promise;
  } else {
    const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = P.bg; });
    k = Math.max(1, Math.min(4, 3600 / Math.max(img.width, img.height)));
    src = document.createElement('canvas'); src.width = Math.round(img.width * k); src.height = Math.round(img.height * k);
    const g0 = src.getContext('2d'); g0.imageSmoothingQuality = 'high'; g0.fillStyle = '#fff'; g0.fillRect(0, 0, src.width, src.height); g0.drawImage(img, 0, 0, src.width, src.height);
  }
  const g = src.getContext('2d'), id = g.getImageData(0, 0, src.width, src.height), px = id.data;
  for (let i = 0; i < px.length; i += 4) { const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2], v2 = l < 150 ? 0 : 255; px[i] = px[i + 1] = px[i + 2] = v2; }
  g.putImageData(id, 0, 0);
  window.__asBin = { key, cv: src, k };
  return window.__asBin;
}
/* דגימה אחת (שולחן או מידה מסומנת) → חציון על כל הדגימות של התכנית, סימונים אדומים והחלה */
function asSampleAdd(smp, cv, k) {
  const W = P.bgW || 1400, key2 = P.id + '|' + (P.curSheet || '');
  if (!window.__asTab || window.__asTab.key !== key2) window.__asTab = { key: key2, s: [] };
  window.__asTab.s.push(smp);
  const S = window.__asTab.s, med = asMedian(S.map(x => x.k)), inl = S.filter(x => Math.abs(x.k - med) / med <= 0.07), k2 = asMedian(inl.map(x => x.k));
  const mad = inl.length > 1 ? asMedian(inl.map(x => Math.abs(x.k - k2))) / k2 : 0;
  const nT = inl.filter(x => x.kind === 'table').length, nD = inl.length - nT;
  const prev = P.autoScale || {};
  const r = { ratio: prev.ratio || null, ratioVotes: 0, unitPerM_ratio: null, pageMm: prev.pageMm, found: prev.found, sheetMm: prev.sheetMm, tableLast: prev.tableLast, dimLast: prev.dimLast,
    unitPerM: k2, conf: inl.length >= 2 && mad <= 0.03 ? 'high' : 'medium', method: nD && nT ? 'dim+table' : nD ? 'dim' : 'table', dev: null, step: 2, verified: S.length, showAll: true,
    note: 'לפי ' + (nD ? nD + ' מידות' : '') + (nD && nT ? ' ו-' : '') + (nT ? nT + ' שולחנות' : '') + ' שסימנת (' + [...new Set(inl.map(x => x.t))].slice(0, 6).join(', ') + ')' + (smp.warn ? ' · ' + smp.warn : '') + (S.length > inl.length ? ' · ' + (S.length - inl.length) + ' לא תואמים הושמטו' : '') + ' — בדוק שהקו האדום נוחת בדיוק על קצות המידה/השולחן',
    chain: { unit: 'cm', n: inl.length, total: S.length, mad, k: k2, furniture: true, samples: inl.slice(0, 6).map(x => ({ a: x.t, b: x.kind === 'table' ? 'נמדד ' + Math.round(x.wpx / k) + '×' + Math.round(x.hpx / k) + 'px' : 'קטע של ' + Math.round((x.vert ? x.hpx : x.wpx) / k) + 'px', real: x.meters, k: x.k })),
      marks: inl.slice(0, 40).map(x => ({ a: x.t, b: x.t, va: x.meters, vb: x.meters2 || x.meters, vert: !!x.vert, real: x.meters, ax: x.cx, ay: x.cy, aw: x.wpx, ah: x.hpx, bx: x.cx, by: x.cy, bw: x.wpx, bh: x.hpx })) } };
  const pxPerM = k2 * (W / cv.width);
  asNormMarks(r, cv.width, cv.height, false);
  P.calSrc = ''; asApply(r, pxPerM, 'mark', true);
  uiToast((r.conf === 'high' ? '✓ ' : '📐 ') + 'קנה מידה: 1 מ׳ = ' + pxPerM.toFixed(1) + 'px · ' + (inl.length === 1 ? 'סמן מידה/שולחן נוסף לאימות (Esc לסיום)' : inl.length + ' סימונים מסכימים'), 6000);
  return r;
}
/* ===== כיול לפי שולחן מסומן (תכניות ריהוט בלי שרשרת מידות) =====
   לחיצה על שולחן שכתובה עליו מידה (70/70, 80/80, 130…): מודדים את המלבן/העיגול הסגור שמקיף את הנקודה ושואלים מה כתוב. */
function asTableMode() {
  if (!P.bg) { uiToast('אין תכנית'); return; }
  window.__asTable = window.__asTable ? null : { at: Date.now() }; window.__asPick = null; window.__asDim = null; render();
  if (window.__asTable) uiToast('🪑 לחץ על שולחן שכתובה עליו מידה (70/70, 130…) — על הכיתוב במרכזו · Esc לסיום', 7000);
}
async function asTableAt(pt) {
  try {
    if (P.bgRot) { uiToast('לכיול לפי שולחן סובב את התכנית חזרה ל-0°'); return; }
    const W = P.bgW || 1400, H = bgHeightPx(), u = (pt.x - bgLeft()) / W, v = (pt.y - bgTop()) / H;
    if (u < 0 || u > 1 || v < 0 || v > 1) { uiToast('לחץ בתוך התכנית'); return; }
    const { cv, k } = await asBinCanvas();
    /* הלחיצה נפלה על אות של הכיתוב? מנסים גם מעט ליד */
    let box = null; for (const [ox, oy] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [10, 10], [-10, -10], [10, -10], [-10, 10]]) { box = asTableBox(cv, u * cv.width + ox * k, v * cv.height + oy * k); if (box) break; }
    if (!box) { uiToast('לא נמצא מלבן/עיגול סגור סביב הנקודה — לחץ במרכז השולחן, על הכיתוב', 6000); return; }
    const def = (P.autoScale && P.autoScale.tableLast) || '70/70';
    const ans = await uiPrompt('מה כתוב על השולחן? (בס״מ: 70/70, 80/80, 130 לעגול)\nנמדד: ' + Math.round(box.w / k) + '×' + Math.round(box.h / k) + ' פיקסלים בתכנית', def);
    if (ans == null) return;
    const txt = String(ans).trim(), m = /^(\d{2,3})\s*[\/x×X]\s*(\d{2,3})$/.exec(txt), m1 = /^\d{2,3}$/.test(txt);
    if (!m && !m1) { uiToast('כתוב כמו 70/70 או 130'); return; }
    let a = m ? +m[1] : +txt, b = m ? +m[2] : +txt;
    if (m && Math.abs(box.w / box.h - a / b) > Math.abs(box.w / box.h - b / a)) [a, b] = [b, a];   /* שולחן מסובב — W/D מתחלפים */
    const kx = box.w / a, ky = box.h / b, dev = Math.abs(kx - ky) / ((kx + ky) / 2);
    /* ציר אחד נמדד גדול מדי (קרן שעברה דרך פער בקו מקווקו ופגעה בכיסא/בקיר)? הקטן מבין השניים הוא המדידה האמינה */
    const oneAxis = dev > 0.25, kcm = oneAxis ? Math.min(kx, ky) : (kx + ky) / 2;
    if (oneAxis) { if (kx < ky) box.h = b * kx; else box.w = a * ky; }
    const r = asSampleAdd({ t: txt, kind: 'table', k: kcm * 100, meters: a / 100, meters2: b / 100, vert: false, cx: box.cx, cy: box.cy, wpx: box.w, hpx: box.h, warn: oneAxis ? 'השולחן האחרון נמדד לפי ציר אחד (הקו של הצד השני לא נמצא)' : dev > 0.12 ? '⚠ הפרופורציה של השולחן האחרון לא תואמת למידה (' + Math.round(dev * 100) + '%)' : '' }, cv, k);
    r.tableLast = txt; save();
    window.__asTable = { at: Date.now() }; render();   /* נשארים במצב — שולחן נוסף מחזק */
  } catch (e) { console.warn('asTableAt', e); uiToast('הכיול לפי שולחן נכשל: ' + (e.message || e)); }
}
window.asTableMode = asTableMode; window.asTableAt = asTableAt;
/* ===== כיול לפי מידה מסומנת: לחיצה על מספר מידה בשרטוט =====
   מוצאים את קו המידה הקרוב (קו ישר ארוך, אופקי או אנכי) ואת שני סימוני הקצה (טיקים / קווי עזר / נקודות) שתוחמים את
   הקטע שמתחת למספר; המשתמש מאשר/מקליד את המספר (315 = ס״מ, 3150 = מ״מ, 3.15 = מ׳). פיקסלים ÷ מטר = קנה המידה. */
function asDimSeg(cv, x, y) {
  /* כל הקנבס — קטע מידה יכול להשתרע על רוב רוחב התכנית (שרשרת של 8 מ׳); החיפוש אחרי הקו עצמו נשאר ליד הלחיצה */
  const W = cv.width, H = cv.height, R = Math.max(W, H);
  x = Math.round(x); y = Math.round(y);
  const x0 = 0, y0 = 0, w = W, h = H;
  if (w < 40 || h < 40) return null;
  const d = cv.getContext('2d').getImageData(x0, y0, w, h).data, dk = (px, py) => px >= 0 && py >= 0 && px < w && py < h && d[(py * w + px) * 4] < 128;
  const cx = x - x0, cy = y - y0;
  /* רצף כהה דרך (px,py) לאורך ציר, סובלנות פער 2px → [תחילה, סוף] */
  const run = (px, py, horiz) => { let a = horiz ? px : py, b = a; for (const s of [-1, 1]) { let gap = 0; for (let i = 1; i < R * 2; i++) { const q = (horiz ? px : py) + s * i; const ok = horiz ? dk(q, py) : dk(px, q); if (ok) { gap = 0; if (s < 0) a = q; else b = q; } else if (++gap > 2) break; } } return [a, b]; };
  /* הקו: בכל שורה/עמודה עד 90px מהלחיצה — הרצף הארוך ביותר שעובר ליד נקודת הלחיצה (הקרוב גובר כשהאורכים דומים) */
  let best = null;
  const consider = (horiz, a, b, pos, off) => { const len = b - a; if (len < 50) return; if (!best || len > best.len * 1.15 || (len > best.len * 0.85 && Math.abs(off) < Math.abs(best.off))) best = { horiz, a, b, pos, len, off }; };
  for (let dy = -90; dy <= 90; dy++) { const py = cy + dy; if (py < 0 || py >= h) continue; for (let dx = -25; dx <= 25; dx += 5) { const px = cx + dx; if (!dk(px, py)) continue; const [a, b] = run(px, py, true); consider(true, a, b, py, dy); break; } }
  for (let dx = -90; dx <= 90; dx++) { const px = cx + dx; if (px < 0 || px >= w) continue; for (let dy = -25; dy <= 25; dy += 5) { const py = cy + dy; if (!dk(px, py)) continue; const [a, b] = run(px, py, false); consider(false, a, b, px, dx); break; } }
  if (!best) return null;
  /* עובי הקו (חציון של 5 דגימות) → הטיקים נבדקים מעבר לעובי: קו ניצב של ≥3px לפחות מצד אחד */
  const thickAt = t => { let n = 1; for (const s of [-1, 1]) for (let i = 1; i < 12; i++) { if (best.horiz ? dk(t, best.pos + s * i) : dk(best.pos + s * i, t)) n++; else break; } return n; };
  const ths = []; for (let i = 1; i <= 5; i++) ths.push(thickAt(Math.round(best.a + (best.b - best.a) * i / 6)));
  const half = Math.ceil(asMedian(ths) / 2) + 1;
  /* סימוני הקצה: נקודה/טיק = קו ניצב קצר וסימטרי משני צדי הקו (3–24px לכל צד); קו עזר = צד אחד ארוך (≥28) והשני ריק.
     ספרות המספר שיושב צמוד לקו נראות כקו ניצב מצד אחד בלבד — לא סימון; קיר שחוצה את הקו — ארוך משני הצדדים — לא סימון */
  const ext = (t, sgn) => { let n = 0; for (let i = half; i < half + 60; i++) { if (best.horiz ? dk(t, best.pos + sgn * i) : dk(best.pos + sgn * i, t)) n++; else break; } return n; };
  const ticks = []; let cur = null;
  for (let t = best.a; t <= best.b + 1; t++) { const up = t <= best.b ? ext(t, -1) : 0, dn = t <= best.b ? ext(t, 1) : 0, mk = up >= 3 || dn >= 3;
    if (mk) { if (!cur) cur = { s: t, e: t, up: 0, dn: 0 }; cur.e = t; cur.up = Math.max(cur.up, up); cur.dn = Math.max(cur.dn, dn); }
    else if (cur) { const wd = cur.e - cur.s + 1, dot = cur.up >= 3 && cur.dn >= 3 && cur.up <= 24 && cur.dn <= 24 && Math.abs(cur.up - cur.dn) <= 4 && wd >= 3, wit = Math.max(cur.up, cur.dn) >= 28 && Math.min(cur.up, cur.dn) <= 3 && wd <= 12;
      if (dot || wit) ticks.push((cur.s + cur.e) / 2); cur = null; } }
  const c0 = best.horiz ? cx : cy;
  const left = ticks.filter(t => t < c0 - 2), right = ticks.filter(t => t > c0 + 2);
  const t1 = left.length ? Math.max(...left) : best.a, t2 = right.length ? Math.min(...right) : best.b;
  const len = t2 - t1; if (len < 8) return null;
  return best.horiz ? { horiz: true, len, x1: x0 + t1, x2: x0 + t2, y: y0 + best.pos, ticks: left.length + right.length, lineLen: best.len }
    : { horiz: false, len, y1: y0 + t1, y2: y0 + t2, x: x0 + best.pos, ticks: left.length + right.length, lineLen: best.len };
}
function asDimMode() {
  if (!P.bg) { uiToast('אין תכנית'); return; }
  window.__asDim = window.__asDim ? null : { at: Date.now() }; window.__asPick = null; window.__asTable = null; render();
  if (window.__asDim) uiToast('📏 לחץ על הקצה הראשון של המידה, ואז על הקצה השני — ואז הקלד את המספר · Esc לסיום', 7000);
}
/* הצמדה לקו: הפיקסל הכהה הקרוב ביותר ללחיצה (רדיוס קטן) — כך שהלחיצה על סימון הקצה מדויקת */
function asSnap(cv, x, y, rad) {
  const W = cv.width, H = cv.height, R = rad || 10, x0 = Math.max(0, Math.round(x) - R), y0 = Math.max(0, Math.round(y) - R), w = Math.min(W, Math.round(x) + R + 1) - x0, h = Math.min(H, Math.round(y) + R + 1) - y0;
  if (w <= 0 || h <= 0) return { x, y };
  const d = cv.getContext('2d').getImageData(x0, y0, w, h).data; let best = null;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (d[(j * w + i) * 4] >= 128) continue; const dx = x0 + i - x, dy = y0 + j - y, dd = dx * dx + dy * dy; if (!best || dd < best.dd) best = { x: x0 + i, y: y0 + j, dd }; }
  return best ? { x: best.x, y: best.y } : { x, y };
}
/* סימון נקודה על התכנית (טבעת אדומה + תווית) — בתוך #nodes, בקואורדינטות הקנבס */
function asRingAt(x, y, label, cls) {
  const host = $('#nodes'), Z = getZ(), d = document.createElement('div'); d.className = cls || 'asFoundMark';
  d.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;z-index:40;pointer-events:none';
  d.innerHTML = '<div style="position:absolute;left:-10px;top:-10px;width:20px;height:20px;border:3px solid #e02020;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.9)"></div>' + (label ? '<div style="position:absolute;left:14px;top:-10px;transform:scale(' + (1 / Z).toFixed(3) + ');transform-origin:left top;background:#e02020;color:#fff;font-size:11px;font-weight:700;padding:1px 6px;border-radius:6px;white-space:nowrap">' + esc(label) + '</div>' : '');
  host.appendChild(d); return d;
}
async function asDimAt(pt, prefill, auto) {
  try {
    if (P.bgRot) { uiToast('לכיול לפי מידה סובב את התכנית חזרה ל-0°'); return; }
    const W = P.bgW || 1400, H = bgHeightPx(), u = (pt.x - bgLeft()) / W, v = (pt.y - bgTop()) / H;
    if (u < 0 || u > 1 || v < 0 || v > 1) { uiToast('לחץ בתוך התכנית'); return; }
    const { cv, k } = await asBinCanvas();
    let seg, warn = '';
    if (auto) {
      /* משבב של מספר שנקרא: קו המידה של המספר נמדד אוטומטית */
      seg = null; for (const [ox, oy] of [[0, 0], [0, 8], [0, -8], [8, 0], [-8, 0], [0, 16], [0, -16]]) { seg = asDimSeg(cv, u * cv.width + ox * k, v * cv.height + oy * k); if (seg) break; }
      if (!seg) { uiToast('לא נמצא קו מידה ליד המספר — סמן את שני הקצוות ידנית (📏 לפי מידה מסומנת)', 6000); return; }
      warn = seg.ticks ? '' : 'במידה האחרונה לא נמצאו סימוני קצה — נמדד אורך הקו כולו';
    } else {
      /* ידני: שתי לחיצות — קצה אחד ואז השני; כל לחיצה נצמדת לקו/סימון הקרוב */
      const m = window.__asDim && window.__asDim.p1 ? window.__asDim : (window.__asDim = { at: Date.now() });
      const sp = asSnap(cv, u * cv.width, v * cv.height, Math.round(5 * k));
      if (!m.p1) { m.p1 = sp; document.querySelectorAll('.asDimPt').forEach(e => e.remove()); asRingAt(bgLeft() + sp.x / cv.width * W, bgTop() + sp.y / cv.height * H, 'קצה 1 — עכשיו לחץ על הקצה השני', 'asDimPt'); uiToast('📏 קצה 1 סומן — לחץ על הקצה השני של המידה', 5000); return; }
      const p1 = m.p1, p2 = sp; delete m.p1; document.querySelectorAll('.asDimPt').forEach(e => e.remove());
      const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy); if (len < 6) { uiToast('שתי הנקודות כמעט זהות — לחץ שוב על שני הקצוות'); return; }
      const horiz = Math.abs(dx) >= Math.abs(dy);
      seg = horiz ? { horiz: true, len, x1: Math.min(p1.x, p2.x), x2: Math.max(p1.x, p2.x), y: (p1.y + p2.y) / 2, ticks: 2 } : { horiz: false, len, y1: Math.min(p1.y, p2.y), y2: Math.max(p1.y, p2.y), x: (p1.x + p2.x) / 2, ticks: 2 };
      const skew = Math.min(Math.abs(dx), Math.abs(dy)) / len; if (skew > 0.08) warn = 'המידה האחרונה אלכסונית (' + Math.round(skew * 100) + '%) — נמדד המרחק הישר בין שתי הלחיצות';
    }
    const def = prefill || (P.autoScale && P.autoScale.dimLast) || '';
    const ans = auto && prefill ? prefill : await uiPrompt('מה המספר שכתוב על המידה הזו?\n315 = ס״מ · 3150 = מ״מ · 3.15 = מ׳ (אפשר גם עם יחידה: 315cm / 3150mm)\nנמדד: ' + Math.round(seg.len / k) + ' פיקסלים ' + (seg.horiz ? 'אופקי' : 'אנכי') + (auto ? (seg.ticks ? ' בין סימוני המידה' : ' (לא נמצאו סימוני קצה — אורך הקו כולו)') : ' בין שתי הלחיצות'), def);
    if (ans == null) return;
    const m = /^\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m|מ["״]?מ|ס["״]?מ|מ['׳]?)?\s*$/i.exec(String(ans).replace(',', '.'));
    if (!m) { uiToast('כתוב מספר, למשל 315 או 3.15'); return; }
    const vnum = parseFloat(m[1]), ut = (m[2] || '').toLowerCase();
    const unit = ut ? (/cm|ס/.test(ut) ? 'cm' : /mm|מ["״]?מ/.test(ut) ? 'mm' : 'm') : (m[1].includes('.') ? 'm' : vnum >= 1000 ? 'mm' : vnum >= 10 ? 'cm' : 'm');
    const meters = unit === 'mm' ? vnum / 1000 : unit === 'cm' ? vnum / 100 : vnum;
    if (!(meters > 0.05 && meters < 200)) { uiToast('המידה לא סבירה (' + meters + ' מ׳)'); return; }
    const r = asSampleAdd({ t: String(ans).trim(), kind: 'dim', k: seg.len / meters, meters, vert: !seg.horiz, cx: seg.horiz ? (seg.x1 + seg.x2) / 2 : seg.x, cy: seg.horiz ? seg.y : (seg.y1 + seg.y2) / 2, wpx: seg.horiz ? seg.len : 4, hpx: seg.horiz ? 4 : seg.len, warn }, cv, k);
    r.dimLast = String(ans).trim(); save();
    if (!auto) { window.__asDim = { at: Date.now() }; render(); }
  } catch (e) { console.warn('asDimAt', e); uiToast('הכיול לפי מידה נכשל: ' + (e.message || e)); }
}
/* מספר שנקרא (שבב בסיכום) → מתמקדים בו על התכנית עם טבעת אדומה, ותיבת אישור צפה מעל הכול: "זו מידה — מדוד" / "לא מידה" */
function asFoundShow(i) {
  const r = P.autoScale, f = r && r.found && r.found[i]; if (!f) return;
  const x = bgLeft() + f.u * (P.bgW || 1400), y = bgTop() + f.v * bgHeightPx();
  if (getZ() < 1.6) { P.zoom = 1.6; applyZoom(); }
  scrollToBox({ L: x - 120, R: x + 120, T: y - 90, B: y + 90 }, 0);
  document.querySelectorAll('.asFoundMark').forEach(e => e.remove());
  if (!document.getElementById('asPulseCss')) { const st = document.createElement('style'); st.id = 'asPulseCss'; st.textContent = '@keyframes asPulse{0%{transform:scale(.8);opacity:1}100%{transform:scale(1.6);opacity:.15}}'; document.head.appendChild(st); }
  const host = $('#nodes'), d = document.createElement('div'); d.className = 'asFoundMark';
  d.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;z-index:40;pointer-events:none';
  d.innerHTML = '<div style="position:absolute;left:-16px;top:-16px;width:32px;height:32px;border:3px solid #e02020;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.9);animation:asPulse 1.1s ease-in-out infinite"></div>';
  host.appendChild(d);
  /* התיבה צפה מעל הכול (fixed), ליד הטבעת על המסך */
  const rc = $('#canvas').getBoundingClientRect(), Z = getZ(), sx = rc.left + x * Z, sy = rc.top + y * Z;
  const box = document.createElement('div'); box.className = 'asFoundMark';
  box.style.cssText = 'position:fixed;left:' + Math.max(8, Math.min(window.innerWidth - 300, sx + 26)) + 'px;top:' + Math.max(8, Math.min(window.innerHeight - 90, sy - 20)) + 'px;z-index:400;background:#fff;border:1.5px solid #e02020;border-radius:10px;padding:7px 10px;font-size:12.5px;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.3);direction:rtl;text-align:right';
  box.innerHTML = '<b>המספר שנקרא כאן: <span style="direction:ltr;display:inline-block;font-size:15px">' + esc(f.t) + '</span></b>'
    + '<div style="display:flex;gap:4px;margin-top:6px"><button class="primary" style="padding:4px 9px;font-size:12px" onclick="asFoundConfirm(' + i + ')">✓ זו מידה — מדוד</button><button style="padding:4px 9px;font-size:12px" onclick="asFoundReject(' + i + ')">✗ לא מידה</button><button style="padding:4px 7px;font-size:12px" onclick="document.querySelectorAll(\'.asFoundMark\').forEach(e=>e.remove())">סגור</button></div>';
  document.body.appendChild(box);
}
function asFoundConfirm(i) { const r = P.autoScale, f = r && r.found && r.found[i]; if (!f) return; document.querySelectorAll('.asFoundMark').forEach(e => e.remove()); f.ok = true; asDimAt({ x: bgLeft() + f.u * (P.bgW || 1400), y: bgTop() + f.v * bgHeightPx() }, f.t, true); }
function asFoundReject(i) { const r = P.autoScale, f = r && r.found && r.found[i]; if (!f) return; f.no = true; document.querySelectorAll('.asFoundMark').forEach(e => e.remove()); save(); render(); }
function asDimFromToken(i) { asFoundShow(i); }
/* רשימת המספרים שנקראו בתכנית — לבחירה (ממוינים, בלי כפילויות) */
function asFoundList(tokens, srcW, srcH, yUp) {
  const seen = new Set(), out = [];
  for (const t of tokens) { const s = String(t.t || '').trim(); if (!/^\d{2,5}(?:[.,]\d{1,2})?$/.test(s) || /^0/.test(s)) continue; const key = s + '|' + Math.round(t.x / srcW * 40) + '|' + Math.round(t.y / srcH * 40); if (seen.has(key)) continue; seen.add(key); out.push({ t: s, u: t.x / srcW, v: yUp ? 1 - t.y / srcH : t.y / srcH, n: parseFloat(s.replace(',', '.')) }); }
  return out.sort((a, b) => b.n - a.n).slice(0, 40);
}
function asFoundHTML(r) {
  if (!r || !r.found || !r.found.filter(f => !f.no).length) return '';
  return '<div style="margin-top:5px;font-size:11px"><span class="muted">מספרים שנקראו בשרטוט — לחיצה על מספר מסמנת אותו על התכנית; אם זו מידה, אשר שם ונמדוד את הקו שלה:</span><div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:3px;direction:ltr">' + r.found.map((f, i) => f.no ? '' : `<button onclick="asFoundShow(${i})" style="padding:1px 7px;font-size:11px;border-radius:999px;border:1px solid ${f.ok ? '#0f6e56' : '#c9c2b5'};background:${f.ok ? '#eef7f1' : '#fff'};cursor:pointer" title="הצג את המספר על התכנית">${f.ok ? '✓ ' : ''}${esc(f.t)}</button>`).join('') + '</div></div>';
}
/* ===== שדה קנה מידה ידני: "1 : N" + גיליון (לתמונה — בהנחה שהתמונה היא הגיליון המלא; ב-PDF גודל הדף ידוע) ===== */
function asSheets() { return [['A4', 297], ['A3', 420], ['A2', 594], ['A1', 841], ['A0', 1189]]; }   /* פונקציה ולא const — הרינדור הראשון רץ לפני שהקובץ הזה נטען */
/* קנה מידה "נחמד" (1:50, 1:100…) — הנגזר מהכיול הידני מעוגל אליו כשהוא קרוב (6%) */
function asNiceRatios() { return [10, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000]; }
function asSheetMm() { const r = P.autoScale || {}; return r.pageMm ? r.pageMm[0] : (r.sheetMm || 420); }
/* 1:N שנגזר מהכיול הנוכחי (px/m) ומרוחב הגיליון — כך שאחרי כיול ידני השדה מראה את קנה המידה בפועל */
function asDerivedRatio() {
  if (!P.scale) return null;
  const n = (P.bgW || 1400) * 1000 / (asSheetMm() * (1 / P.scale));
  return asNiceRatios().find(v => Math.abs(v - n) / v < 0.06) || Math.round(n);
}
/* קנה מידה מתוך כיתובי התכנית: "1:50", "1 : 100", "1/200", "קנ"מ 1:50", "SCALE 1:100" — קודם כיתוב עם המילה, אחר כך כל "1:N" */
function asScaleFromText(texts) {
  const clean = t => String(t || '').replace(/[\u200f\u200e]/g, '').replace(/[∶：]/g, ':');
  const rx = /(?:^|[^\d.,])1\s*[:\/]\s*(\d{2,4})(?![\d.,])/;
  const pick = list => { for (const t of list) { const m = rx.exec(clean(t)); if (m) { const n = +m[1]; if (n >= 10 && n <= 2000) return { n, t: clean(t).trim() }; } } return null; };
  const all = (texts || []).filter(Boolean);
  return pick(all.filter(t => /קנ|scale|מידה/i.test(t))) || pick(all.filter(t => asNiceRatios().some(v => rx.test(clean(t)) && +rx.exec(clean(t))[1] === v))) || pick(all);
}
function asRatioFieldHTML() {
  const r = P.autoScale || {}, pdfMm = r.pageMm ? r.pageMm[0] : null, sheet = r.sheetMm || (pdfMm ? null : 420), custom = !!(sheet && !asSheets().some(([, mm]) => mm === sheet));
  const pt = P.planText || {}, found = pt.scale, busy = !!window.__ptBusy;
  const shown = r.ratio || (P.scale ? asDerivedRatio() : '');
  const srcTxt = r.ratio ? (r.ratioSrc === 'pdf' ? 'נקרא מה-PDF' : r.ratioSrc === 'ocr' ? 'נקרא מהתכנית (OCR)' : r.ratioSrc === 'manual' ? 'לפי הכיול הידני' : 'הוקלד') : (P.scale ? 'לפי הכיול הידני' : '');
  return `<button style="width:100%;margin:0 0 6px" ${busy ? 'disabled' : ''} onclick="planTextScan()" title="קורא את כל הכיתובים שעל השרטוט (OCR מקומי, בלי AI): קנה המידה (1:N) נכנס לשדה למטה ומוחל כשאין כיול ידני; שאר הכיתובים מסווגים — אזורי קהל, תפעול, שירותים, ריהוט, מפלסים">${busy ? '⏳ קורא את התכנית…' : (pt.at ? '🔤 קרא שוב קנה מידה וכיתובים (OCR)' : '🔤 קרא קנה מידה וכיתובים מהתכנית (OCR)')}</button>
    ${pt.at ? `<div style="font-size:11px;margin:0 0 4px;color:${found ? '#0f6e56' : '#8a5a00'}">${found ? '✓ נמצא בתכנית: <b style="direction:ltr;unicode-bidi:embed">1:' + found.n + '</b>' + (found.t && found.t !== '1:' + found.n ? ' <span class="muted">(' + esc(String(found.t).slice(0, 28)) + ')</span>' : '') + (r.ratio === found.n && r.ratioSrc === 'ocr' ? ' · הוחל' : ' <button style="padding:1px 8px;font-size:11px" onclick="asApplyRatioN(' + found.n + ',null,\'ocr\')">החל</button>') : '⚠ לא נמצא כיתוב קנה מידה בתכנית — הקלד למטה או כייל לפי מידה ידועה'}</div>` : ''}
    ${asFindLineHTML()}<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:6px 0;font-size:12px"><span>קנה מידה בשרטוט:</span><span style="direction:ltr;display:inline-flex;align-items:center;gap:3px;font-weight:700">1 : <input id="asRatioIn" type="number" min="1" max="5000" value="${shown || ''}" placeholder="50" style="width:64px;padding:3px 5px;margin:0;font-size:12px" onkeydown="if(event.key==='Enter')asApplyRatioField(this)"></span>
    ${pdfMm ? `<span class="muted">גיליון ${pdfMm} מ״מ (מה-PDF)</span>` : `<span>גיליון:</span><select id="asSheetSel" style="width:auto;padding:3px;font-size:12px" onchange="document.getElementById('asSheetMm').style.display=this.value==='0'?'':'none'">${asSheets().map(([n, mm]) => `<option value="${mm}" ${sheet === mm ? 'selected' : ''}>${n} (${mm} מ״מ)</option>`).join('')}<option value="0" ${custom ? 'selected' : ''}>אחר…</option></select><input id="asSheetMm" type="number" placeholder="רוחב מ״מ" value="${custom ? sheet : ''}" style="width:72px;padding:3px 5px;margin:0;font-size:12px;${custom ? '' : 'display:none'}">`}
    <button onclick="asApplyRatioField(this)" style="padding:4px 10px">החל</button>${srcTxt ? '<span class="muted" style="font-size:10.5px">' + srcTxt + '</span>' : ''}</div>`;
}
/* שדה קנה המידה של האשף — רק מה שצריך: שורת מצב אחת (מחפש / נמצא / בחר / לא נמצא), השדה, וגודל הגיליון כשהוא לא ידוע מה-PDF.
   בלי כפתור "החל" (ה"הבא" של האשף מחיל — wizCalNext), בלי כפתור OCR ובלי מקור הערך. מה שהוקלד נשמר ב-WIZ.ratioTyped כדי שרינדור חוזר לא ימחק אותו */
function asWizScaleHTML() {
  const r = P.autoScale || {}, pdfMm = r.pageMm ? r.pageMm[0] : null, sheet = r.sheetMm || (pdfMm ? null : 420), custom = !!(sheet && !asSheets().some(([, mm]) => mm === sheet));
  const W = typeof WIZ !== 'undefined' && WIZ ? WIZ : {}, fd = r.find;
  const shown = W.ratioTyped != null ? W.ratioTyped : (r.ratio || (P.scale ? asDerivedRatio() : ''));
  let st = '';
  if (W.scaleWait || (window.__asFind && window.__asFind === P.curSheet)) st = '<div style="font-size:11.5px;margin:0 0 6px;font-weight:700;color:#4b3fb8">🔎 מחפש את קנה המידה שכתוב בתכנית — כמה שניות…</div>';
  else if (fd && (fd.state === 'found' || fd.state === 'multi')) st = asFindLineHTML();
  else if (fd && fd.state === 'none' && !P.scale) st = '<div style="font-size:11.5px;margin:0 0 6px;color:#8a5a00">לא נמצא קנה מידה כתוב בתכנית</div>';
  return st + `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0 8px;font-size:13px"><b>קנה מידה בשרטוט:</b><span style="direction:ltr;display:inline-flex;align-items:center;gap:4px;font-weight:700;font-size:15px">1 : <input id="asRatioIn" type="number" min="1" max="5000" value="${shown || ''}" placeholder="50" style="width:84px;padding:6px 8px;margin:0;font-size:15px;font-weight:700" oninput="if(typeof WIZ!=='undefined'&&WIZ)WIZ.ratioTyped=this.value" onkeydown="if(event.key==='Enter')wizNext()"></span>
    ${pdfMm ? '' : `<span>גיליון:</span><select id="asSheetSel" style="width:auto;padding:4px;font-size:12px" onchange="if(typeof WIZ!=='undefined'&&WIZ)WIZ.sheetTouched=true;document.getElementById('asSheetMm').style.display=this.value==='0'?'':'none'">${asSheets().map(([n, mm]) => `<option value="${mm}" ${sheet === mm ? 'selected' : ''}>${n} (${mm} מ״מ)</option>`).join('')}<option value="0" ${custom ? 'selected' : ''}>אחר…</option></select><input id="asSheetMm" type="number" placeholder="רוחב מ״מ" value="${custom ? sheet : ''}" oninput="if(typeof WIZ!=='undefined'&&WIZ)WIZ.sheetTouched=true" style="width:72px;padding:3px 5px;margin:0;font-size:12px;${custom ? '' : 'display:none'}">`}</div>`;
}
window.asWizScaleHTML = asWizScaleHTML;
function asApplyRatioN(n, mm, src, quiet) {
  if (!(n > 0)) return;
  const r = P.autoScale || {}; if (!(mm > 0)) mm = asSheetMm();
  const pxPerM = (P.bgW || 1400) / (mm / 1000 * n);
  const r2 = { ...r, ratio: n, ratioSrc: src || 'user', sheetMm: r.pageMm ? undefined : mm, unitPerM: null, chain: null, conf: 'medium', method: 'ratio', dev: null, marks: [], note: 'לפי 1:' + n + (src === 'ocr' ? ' שנקרא מהתכנית' : '') + ' ורוחב גיליון ' + mm + ' מ״מ' + (r.pageMm ? ' (מה-PDF)' : ' — בהנחה שהתמונה היא הגיליון המלא; אם ההדפסה הותאמה לדף, אמת לפי מידה מסומנת') };
  if (typeof WIZ !== 'undefined' && WIZ) { WIZ.ratioTyped = null; WIZ.sheetTouched = false; }   /* השדה באשף חוזר להציג את הערך שהוחל */
  P.calSrc = ''; asApply(r2, pxPerM, 'ratio', true);
  if (!quiet) uiToast((src === 'ocr' ? '📐 קנה מידה 1:' + n + ' נקרא מהתכנית והוחל' : '✓ הוחל 1:' + n) + ' — 1 מ׳ = ' + pxPerM.toFixed(1) + 'px · אמת לפי מידה בשרטוט אם אפשר', 6000);
}
/* el = הכפתור/השדה שלחצו עליו: אותו בלוק מוצג גם בסרגל הצד וגם באשף (אותם id) — getElementById החזיר תמיד את הראשון במסמך
   (הסרגל, ריק), ולכן הקלדה באשף ענתה "הקלד קנה מידה". מחפשים בתוך הבלוק שממנו לחצו. */
/* ===== 🔎 חיפוש קנה המידה מיד אחרי העלאת תכנית (אורי, 20.11.2026) =====
   מה שנמצא נכנס לשדה "קנה מידה בשרטוט" עם "נמצא קנה מידה". PDF: משכבת הטקסט של הדף (מיידי), וגודל הדף ידוע — ולכן גם מוחל;
   תמונה / PDF סרוק: OCR ממוקד בטבלת הכותרת שבשולי הגיליון (ptScaleScan, ברקע) — נכנס לשדה, וההחלה אחרי בחירת גודל הגיליון.
   בלי ניחושים: כיתוב עם התווית (קנ"מ / SCALE) גובר; בלי תווית — רק "1:N" שעומד לבדו; כמה ערכים שונים = המשתמש בוחר. */
const AS_FIND_LABEL = /קנ\s?["״׳']?\s?מ|קנה\s?מידה|scale|מ\s?["״׳']?\s?נק|הדימ\s?הנק/i;
function asFindInTexts(lines, tokens, pageMm, segs) {
  /* אותה בחירה כמו באיתור המהיר (ptScalePick): תווית קנ"מ גוברת, כותרת תכנית גוברת על חתך/פרט, טבלת יחסים לא נחשבת, "1:50 @ A1 / 1:100 @ A3" לפי גודל הדף */
  const clean = t => String(t || '').replace(/[\u200f\u200e]/g, '').replace(/[∶：]/g, ':'), rev = t => [...t].reverse().join('');
  const ok = n => n >= 10 && n <= 2000, has = (re, c) => re.test(c) || re.test(rev(c));
  const PLAN = typeof PT_SC_PLAN !== 'undefined' ? PT_SC_PLAN : /תכנית|PLAN/i, SECT = typeof PT_SC_SECT !== 'undefined' ? PT_SC_SECT : /חתך|SECTION/i;
  const vals = [], pairs = [];
  for (const t of lines || []) {
    const c = clean(t), ns = [], rx = /(?:^|[^\d.,:\/])1\s*:\s*(\d{2,4})(?![\d.,:\/])/g; let m;   /* רק נקודתיים: "26/1/20" הוא תאריך, לא 1:20 */
    while ((m = rx.exec(c))) if (ok(+m[1])) ns.push(+m[1]);
    if (!ns.length) continue;
    const pr = /1\s*:\s*(\d{1,4})\s*[(\[]?\s*(?:@|\bat\b)\s*A\s?([0-4])/gi; while ((m = pr.exec(c))) if (!pairs.some(p => p.n === +m[1] && p.fmt === 'A' + m[2])) pairs.push({ n: +m[1], fmt: 'A' + m[2] });
    const lbl = AS_FIND_LABEL.test(c), plan = has(PLAN, c), sect = has(SECT, c), tbl = new Set(ns).size >= 3;
    ns.forEach(n => vals.push({ n, lbl, plan, sect, tbl, t: c.trim().slice(0, 40), line: c }));
  }
  /* טבלת יחסים (תקן חניה) לפי מיקום הפריטים בדף — אותו כלל כמו באיתור המהיר */
  if (segs && segs.length && typeof ptTblFlag === 'function') { const pos = [];
    for (const sg of segs) for (const it of sg.items) { const m = /(?:^|[^\d.,:\/])1\s*:\s*(\d{2,4})(?![\d.,:\/])/.exec(clean(it.t)); if (m && ok(+m[1])) pos.push({ n: +m[1], cx: it.x, cy: sg.y, H: sg.h, line: clean(sg.t) }); }
    ptTblFlag(pos); const bad = new Set(pos.filter(p => p.tbl).map(p => p.line + '|' + p.n)); vals.forEach(v => { if (bad.has(v.line + '|' + v.n)) v.tbl = true; }); }
  /* כיתוב מסובב (לא בשורות האופקיות): פריט שהוא בדיוק "1:N" */
  if (!vals.length) for (const t of tokens || []) { const m = /^\s*1\s*[:\/]\s*(\d{2,4})\s*$/.exec(clean(t)); if (m && ok(+m[1])) vals.push({ n: +m[1], t: '1:' + m[1] }); }
  const pick = (typeof ptScaleAtSheet === 'function' && ptScaleAtSheet(pairs, pageMm)) || (typeof ptScalePick === 'function' ? ptScalePick(vals) : null);
  if (!pick) return null;
  if (pick.multi) return { multi: pick.multi };
  const v = vals.find(x => x.n === pick.n && x.lbl) || vals.find(x => x.n === pick.n);
  return { n: pick.n, t: (v && v.t) || '1:' + pick.n, weak: !!pick.weak, others: (pick.others || []).filter(n => n !== pick.n) };
}
/* הכיתובים של דף PDF: כל פריט לבדו + שורות (פריטים אופקיים באותו גובה, נחתכות ברווח גדול — תאים רחוקים בטבלה לא מתחברים) */
async function asPdfPageTexts(pg) {
  const tc = await pg.getTextContent();
  /* במרחב התצוגה (אחרי סיבוב הדף): דף מסובב ב-90° מחזיר את כל הטקסט "אנכי" במרחב ה-PDF, ואז אין שורות ואין מיקום */
  let vt = null; try { vt = pg.getViewport({ scale: 1 }).transform; } catch (e) {}
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const items = (tc.items || []).map(it => { const t0 = it.transform || [1, 0, 0, 1, 0, 0], tr = vt ? mul(vt, t0) : t0, h = Math.hypot(tr[2], tr[3]) || 8, t = (it.str || '').trim(); return { t, x: tr[4], y: tr[5], h, w: it.width || h * 0.6 * t.length, rot: Math.atan2(tr[1], tr[0]) }; }).filter(i => i.t);
  const hz = items.filter(i => Math.abs(i.rot) < 0.3 || Math.abs(Math.abs(i.rot) - Math.PI) < 0.3).sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = []; let cur = null;
  for (const it of hz) { if (cur && Math.abs(cur.y - it.y) <= Math.max(2, it.h * 0.5)) cur.items.push(it); else { cur = { y: it.y, items: [it] }; rows.push(cur); } }
  const lines = [], segs = [], flush = seg => { const tx = seg.map(z => z.t).join(' '); lines.push(tx); segs.push({ t: tx, x0: seg[0].x, y: seg[0].y, h: Math.max(...seg.map(z => z.h)), items: seg.map(z => ({ t: z.t, x: z.x + z.w / 2 })) }); };
  for (const r of rows) { r.items.sort((a, b) => a.x - b.x); let seg = [r.items[0]]; for (let i = 1; i < r.items.length; i++) { const p = r.items[i - 1], q = r.items[i]; if (q.x - (p.x + p.w) > Math.max(p.h, q.h) * 8) { flush(seg); seg = [q]; } else seg.push(q); } flush(seg); }
  return { tokens: items.map(i => i.t), lines, segs };
}
function asFindRefresh() { try { render(); if (typeof WIZ !== 'undefined' && WIZ && typeof wizRender === 'function') wizRender(); } catch (e) {} }
/* pg = דף ה-PDF שהועלה (אם יש); opts.noOcr = רק שכבת הטקסט (בתוך לולאת הדפים — ה-OCR רץ אחר כך ברקע) */
async function asAutoFind(pg, opts) {
  opts = opts || {};
  const pid = P.id, sh = typeof curSheet === 'function' ? curSheet(P) : null; if (!sh || !P.bg) return null;
  const isCur = () => !!P && P.id === pid && curSheet(P) === sh;
  let res = null, src = '';
  if (pg) { try { const vp = pg.getViewport({ scale: 1 }); sh.autoScale = { ...(sh.autoScale || {}), pageMm: [Math.round(vp.width / AS_PT_PER_MM), Math.round(vp.height / AS_PT_PER_MM)] }; const tx = await asPdfPageTexts(pg); res = asFindInTexts(tx.lines, tx.tokens, sh.autoScale.pageMm, tx.segs); if (res) src = 'pdf'; } catch (e) { console.warn('asAutoFind pdf', e); } }
  if (!res && opts.noOcr) return null;
  if (!res && typeof ptScaleScan === 'function' && isCur()) {
    const hi = (window.__asHi && window.__asHi.cv) || null, hiPg = (window.__asHi && window.__asHi.pg) || null;   /* נלקח כאן, לפני ה-await הראשון */
    window.__asFind = sh.id; asFindRefresh();
    uiToast('🔎 סורק את התכנית לקבלת קנה מידה — כמה שניות…', 9000);
    if (typeof uiBusy === 'function') uiBusy('asFind', 'סורק את התכנית לקבלת קנה מידה');
    try { const o = await ptScaleScan(null, { hi, pg: hiPg, pageMm: (sh.autoScale || {}).pageMm }); if (o && o.multi) { res = { multi: o.multi }; src = 'ocr'; } else if (o && o.n >= 10 && o.n <= 2000) { res = { others: o.others || null, n: o.n, t: o.t || ('1:' + o.n), weak: !!o.weak, thumb: o.thumb || null, sheet: o.sheet || null, imgW: o.imgW || 0, imgH: o.imgH || 0 }; src = 'ocr'; } } catch (e) { console.warn('asAutoFind ocr', e); }
    finally { if (window.__asFind === sh.id) window.__asFind = null; if (typeof uiBusyDone === 'function') uiBusyDone('asFind'); }
  }
  const r0 = sh.autoScale || {}, name = sh.name || '', where = isCur() ? '' : ' (' + name + ')';
  if (res && res.n) {
    /* אורי (21.11.2026): מה שנמצא — מוחל מיד, בלי לחיצה על "החל". גודל הגיליון: דף ה-PDF; אחרת הפורמט (A0–A4) שנקרא מטבלת הכותרת;
       אחרת ברירת המחדל של השדה — A3 לפי כיוון התמונה, בדיוק מה שלחיצה על "החל" הייתה עושה. הנחה כזו נכתבת בהודעה ובשורת המצב,
       והמשתמש מתקן בבחירת גיליון אחר + "החל". לא נדרס רק כיול ידני קיים. */
    const imgW = res.imgW || 0, imgH = res.imgH || 0;
    let mm = r0.pageMm ? r0.pageMm[0] : null, shTxt = r0.pageMm ? 'דף ' + r0.pageMm[0] + '×' + r0.pageMm[1] + ' מ״מ' : '', assumed = '';
    if (!mm && res.sheet) { mm = asSheetMmFromFormat(res.sheet, imgW, imgH, true); if (mm) shTxt = 'גיליון ' + res.sheet; }
    if (!mm && r0.sheetMm) { mm = r0.sheetMm; shTxt = 'גיליון ' + mm + ' מ״מ'; }
    if (!mm) { mm = imgH > imgW ? 297 : 420; assumed = 'A3'; }
    sh.autoScale = { ...r0, ratio: res.n, ratioSrc: src, find: { state: 'found', n: res.n, t: res.t, src, weak: !!res.weak, thumb: res.thumb || undefined, assumed: assumed || undefined, at: Date.now() } };
    const pxPerM = (sh.bgW || 1400) / (mm / 1000 * res.n);
    if (P.calSrc === 'manual' && isCur()) uiToast('📐 נמצא קנה מידה 1:' + res.n + ' — הוכנס לשדה הכיול. יש כבר כיול ידני, ולכן לא הוחלף; לחץ ״החל״ כדי להחליף', 9000);
    else {
      if (isCur()) asApplyRatioN(res.n, mm, src, true);
      else { sh.scale = 1 / pxPerM; sh.autoScale = { ...sh.autoScale, sheetMm: r0.pageMm ? undefined : mm, method: 'ratio', conf: 'medium', pxPerM, src: 'ratio', at: Date.now() }; }   /* המשתמש עבר לתכנית אחרת בזמן הסריקה */
      uiToast('📐 נמצא קנה מידה 1:' + res.n + where + ' — התכנית כוילה אוטומטית' + (assumed ? ' לפי גיליון ' + assumed + ' (גודל הגיליון לא נמצא בתכנית — אם הוא אחר, בחר אותו בשדה הכיול ולחץ ״החל״)' : shTxt ? ' (' + shTxt + ')' : '') + ': 1 מ׳ = ' + pxPerM.toFixed(1) + 'px. ' + (res.weak ? 'הקריאה לא ודאית — אמת מול הכיתוב בתכנית' : 'כדאי לאמת מול מידה בשרטוט') + (res.others && res.others.length ? '. בגיליון יש גם ' + res.others.slice(0, 4).map(n => '1:' + n).join(', ') + ' (שרטוטים אחרים) — אם התכנית שלך באחד מהם, הקלד אותו בשדה הכיול' : ''), 11000);
    }
  } else if (res && res.multi) {
    sh.autoScale = { ...r0, find: { state: 'multi', list: res.multi, src, at: Date.now() } };
    uiToast('📐 נמצאו כמה קני מידה בתכנית' + where + ' (' + res.multi.map(n => '1:' + n).join(', ') + ') — בחר את הנכון בשדה הכיול', 9000);
  } else {
    sh.autoScale = { ...r0, find: { state: 'none', at: Date.now() } };
    uiToast('לא נמצא קנה מידה כתוב בתכנית' + where + ' — הקלד אותו בשדה הכיול או כייל ידנית', 6000);
  }
  try { save(); } catch (e) {}
  asFindRefresh();
  return res;
}
/* פורמט שנקרא מטבלת הכותרת → רוחב הגיליון במ״מ לפי כיוון התמונה; רק כשהתמונה היא גיליון שלם (יחס צלעות √2) — בחיתוך/צילום מסך הרוחב לא מייצג את הדף */
function asSheetMmFromFormat(fmt, w, h, loose) {
  const LONG = { A0: 1189, A1: 841, A2: 594, A3: 420, A4: 297 }, SHORT = { A0: 841, A1: 594, A2: 420, A3: 297, A4: 210 };
  if (!fmt || !LONG[fmt] || !(w > 0) || !(h > 0)) return null;
  const asp = Math.max(w, h) / Math.min(w, h); if (!loose && Math.abs(asp - Math.SQRT2) > 0.06) return null;
  return w >= h ? LONG[fmt] : SHORT[fmt];
}
/* בחירה מתוך כמה קני מידה שנמצאו: נכנס לשדה; מוחל כשגודל הדף ידוע */
function asFindPick(n) {
  const r = P.autoScale || {}; if (!(n > 0)) return;
  P.autoScale = { ...r, ratio: n, ratioSrc: (r.find && r.find.src) || 'ocr', find: { ...(r.find || {}), state: 'found', n, t: '1:' + n } };
  asApplyRatioN(n, r.pageMm ? r.pageMm[0] : asSheetMm(), (r.find && r.find.src) || 'ocr');   /* בחירה = החלה (גיליון: דף ה-PDF או מה שנבחר בשדה) */
}
/* שורת המצב שמעל שדה קנה המידה */
function asFindLineHTML() {
  const r = P.autoScale || {}, fd = r.find, box = 'font-size:11.5px;margin:0 0 4px;font-weight:700';
  if (window.__asFind && window.__asFind === P.curSheet) return '<div style="' + box + ';color:#4b3fb8">🔎 מחפש קנה מידה בתכנית…</div>';
  if (!fd) return '';
  if (fd.state === 'found') { const applied = P.scale && r.method === 'ratio' && r.ratio === fd.n;
    return '<div style="' + box + ';color:#0f6e56">✓ נמצא קנה מידה: <b style="direction:ltr;unicode-bidi:embed">1:' + fd.n + '</b>' + (fd.t && fd.t !== '1:' + fd.n ? ' <span class="muted" style="font-weight:400">(' + esc(String(fd.t).slice(0, 28)) + ')</span>' : '') + (applied ? ' · הוחל' + (fd.assumed ? ' <span style="color:#8a5a00;font-weight:600">· לפי גיליון ' + esc(fd.assumed) + ' (הנחה — שנה אם שונה)</span>' : '') + (fd.weak ? ' <span style="color:#8a5a00;font-weight:600">· קריאה לא ודאית — אמת</span>' : '') : fd.src === 'ocr' ? ' <span style="color:#8a5a00;font-weight:600">· ' + (fd.weak ? 'קריאה לא ודאית — ' : '') + 'אמת ולחץ ״החל״</span>' : '') + '</div>'
      + (fd.thumb ? '<div style="margin:0 0 5px"><img src="' + fd.thumb + '" alt="" title="כך הכיתוב נראה בתכנית — ודא שהמספר בשדה זהה" style="max-width:100%;max-height:70px;border:1px solid #c9c4b8;border-radius:5px;display:block"></div>' : ''); }
  if (fd.state === 'multi') return '<div style="' + box + ';color:#8a5a00">נמצאו כמה קני מידה — בחר: ' + (fd.list || []).map(n => '<button style="padding:1px 8px;font-size:11px;direction:ltr" onclick="asFindPick(' + (+n) + ')">1:' + (+n) + '</button>').join(' ') + '</div>';
  if (fd.state === 'none') return '<div style="font-size:11px;margin:0 0 4px;color:#8a5a00">לא נמצא קנה מידה כתוב בתכנית — הקלד אותו או כייל ידנית</div>';
  return '';
}
window.asAutoFind = asAutoFind; window.asFindPick = asFindPick; window.asFindInTexts = asFindInTexts;
function asApplyRatioField(el) {
  const box = el && el.closest ? el.closest('div') : null;
  const byId = id => (box && box.querySelector('#' + id)) || document.getElementById(id);
  const n = +((byId('asRatioIn') || {}).value); if (!(n > 0)) { uiToast('הקלד קנה מידה, למשל 50'); return; }
  const r = P.autoScale || {}; let mm = r.pageMm ? r.pageMm[0] : null;
  if (!mm) { const sel = byId('asSheetSel'), inp = byId('asSheetMm'); mm = sel && +sel.value > 0 ? +sel.value : +((inp || {}).value); }
  if (!(mm > 0)) { uiToast('בחר גיליון או הקלד את רוחב הדף במ״מ'); return; }
  asApplyRatioN(n, mm, 'user');
}
window.asApplyRatioN = asApplyRatioN; window.asDerivedRatio = asDerivedRatio; window.asScaleFromText = asScaleFromText;
window.asDimMode = asDimMode; window.asDimAt = asDimAt; window.asDimFromToken = asDimFromToken; window.asFoundShow = asFoundShow; window.asFoundConfirm = asFoundConfirm; window.asFoundReject = asFoundReject; window.asApplyRatioField = asApplyRatioField; window.asRatioFieldHTML = asRatioFieldHTML;


window.autoScaleFromBg = autoScaleFromBg;

/* --- סימון על התכנית: איזה זוגות מידות שימשו — כדי שאפשר יהיה לוודא בעין --- */
function asNormMarks(r, srcW, srcH, yUp) {
  const mk = (r.chain && r.chain.marks) || [];
  r.marks = mk.map(m => ({ a: m.a, b: m.b, va: m.va, vb: m.vb, vert: !!m.vert, real: m.real,
    au: m.ax / srcW, av: yUp ? 1 - m.ay / srcH : m.ay / srcH, aw: m.aw / srcW, ah: m.ah / srcH,
    bu: m.bx / srcW, bv: yUp ? 1 - m.by / srcH : m.by / srcH, bw: m.bw / srcW, bh: m.bh / srcH }));
  if (r.chain) delete r.chain.marks;
  r.show = true;
}
function asMarksSVG() { return ''; }
function asMarksSVG_old() {
  /* לכל מידה ששימשה: קו אדום עם קצוות באורך המידה לפי קנה המידה הנוכחי — הקצוות
     חייבים לנחות בדיוק על סימוני המידה שבשרטוט. הערך כתוב באדום ליד המספר המקורי. */
  const r = P.autoScale;
  if (!r || !r.marks || !r.marks.length || r.show === false || !P.bg || !P.scale || calMode) return '';
  const L = bgLeft(), T = bgTop(), W = P.bgW || 1400, H = bgHeightPx(), k = 1 / P.scale;
  const sw = Math.max(0.6, 1.2 / getZ());   /* קו דק — כדי לראות מתחתיו את קווי המידה של השרטוט */
  const seen = new Set();
  let out = '';
  const one = (u, v, w, h, txt, val, vert) => {
    if (!(val > 0) || !(u >= 0) || !(v >= 0)) return;   /* סימונים מגרסה ישנה בלי ערך — מדלגים */
    const key = Math.round(u * 1000) + '|' + Math.round(v * 1000); if (seen.has(key)) return; seen.add(key);
    const x = L + u * W, y = T + v * H, len = val * k, half = len / 2;
    const lw = Math.max(w * W, 12), lh = Math.max(h * H, 7);
    /* הכיתוב קטן מהמספר שבשרטוט (70% מגובהו) ויושב מתחת לקו — לא מכסה את המספר המקורי, כך שאפשר להשוות */
    const fz = Math.max(7 / getZ(), Math.min(lh * 0.7, 11 / getZ())), tick = Math.max(lh * 0.35, 2);
    if (!vert) {
      const ly = y + lh * 0.9;
      out += `<line x1="${x - half}" y1="${ly}" x2="${x + half}" y2="${ly}" stroke="#e02020" stroke-width="${sw}"/>`;
      out += `<line x1="${x - half}" y1="${ly - tick}" x2="${x - half}" y2="${ly + tick}" stroke="#e02020" stroke-width="${sw}"/><line x1="${x + half}" y1="${ly - tick}" x2="${x + half}" y2="${ly + tick}" stroke="#e02020" stroke-width="${sw}"/>`;
      out += `<text x="${x}" y="${ly + tick + fz * 1.05}" text-anchor="middle" font-size="${fz}" font-weight="700" fill="#e02020" direction="ltr" unicode-bidi="embed" opacity="0.9">= ${val.toFixed(2)}m</text>`;
    } else {
      const lx = x - lh * 0.9;
      out += `<line x1="${lx}" y1="${y - half}" x2="${lx}" y2="${y + half}" stroke="#e02020" stroke-width="${sw}"/>`;
      out += `<line x1="${lx - tick}" y1="${y - half}" x2="${lx + tick}" y2="${y - half}" stroke="#e02020" stroke-width="${sw}"/><line x1="${lx - tick}" y1="${y + half}" x2="${lx + tick}" y2="${y + half}" stroke="#e02020" stroke-width="${sw}"/>`;
      out += `<text x="${lx - tick - fz * 0.3}" y="${y + fz * 0.35}" text-anchor="end" font-size="${fz}" font-weight="700" fill="#e02020" direction="ltr" unicode-bidi="embed" opacity="0.9">= ${val.toFixed(2)}m</text>`;
    }
  };
  /* ברירת מחדל: סימון אחד בלבד — המידה הארוכה ביותר (הכי קל לוודא בעין); "הצג את כולם" מציג הכל */
  if (r.showAll) r.marks.forEach(m => { one(m.au, m.av, m.aw, m.ah, m.a, m.va, m.vert); one(m.bu, m.bv, m.bw, m.bh, m.b, m.vb, m.vert); });
  else {
    let best = null;
    r.marks.forEach(m => { [[m.au, m.av, m.aw, m.ah, m.a, m.va], [m.bu, m.bv, m.bw, m.bh, m.b, m.vb]].forEach(c => { if (c[5] > 0 && (!best || c[5] > best[5])) best = c.concat([m.vert]); }); });
    if (best) one(...best);
  }
  return `<g pointer-events="none">${out}</g>`;
}

/* קנה מידה שהוקלד ידנית ("1 : 50") — מאומת מול המידות, ואם אין מידות מוחל לפי גודל הדף */
function asSetRatio(v) {
  const n = +v; const r = P.autoScale || (P.autoScale = { conf: 'none', marks: [], src: 'manual' });
  if (!(n > 0)) { r.ratio = null; save(); render(); return; }
  r.ratio = n; r.ratioSrc = 'user';
  if (r.pageMm) {
    const pxR = (P.bgW || 1400) / (r.pageMm[0] * n / 1000);
    if (P.scale) { r.dev = Math.abs(pxR - 1 / P.scale) / (1 / P.scale); }
    if (!P.scale || (!r.chain && P.calSrc !== 'manual')) { P.scale = 1 / pxR; P.calSrc = 'auto'; P.calOk = 0; r.pxPerM = pxR; r.conf = 'medium'; r.method = 'ratio'; r.note = 'לפי 1:' + n + ' שהוקלד וגודל הדף — אשר או כייל ידנית'; if (typeof recalcCableLengths === 'function') recalcCableLengths(); }
    uiToast(r.dev != null ? '1:' + n + ' מול המידות: סטייה ' + (r.dev * 100).toFixed(1) + '%' : '1:' + n + ' הוחל לפי גודל הדף');
  } else uiToast('1:' + n + ' נשמר — בתמונה אין גודל דף לאימות');
  save(); render(); if (typeof WIZ !== 'undefined' && WIZ) wizRender();
}
window.asSetRatio = asSetRatio;

/* שני כפתורי הזיהוי — שלב 1 (כיתוב) ושלב 2 (אימות ליד נקודה) */
function asStepButtonsHTML() { return ''; }
function asStepButtonsHTML_old() {
  if (!P.bg) return '';
  const pick = !!window.__asPick, r = P.autoScale;
  return (r ? '' : asRatioFieldHTML()) + '<div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap">' +
    '<button style="flex:1;min-width:120px;' + (window.__asDim ? 'background:#ff8a50;color:#1a1e28;font-weight:700' : '') + '" onclick="asDimMode()" title="שתי לחיצות על שני קצוות של מידה בשרטוט (הלחיצה נצמדת לסימון הקצה), ואז המספר שכתוב עליה — עובד גם כשה-OCR לא קורא">📏 ' + (window.__asDim ? 'לחץ על שני הקצוות… (Esc)' : 'לפי מידה מסומנת') + '</button>' +
    '<button style="flex:1" onclick="autoScaleFromBg()" title="קורא את הכיתוב 1:N בחותמת השרטוט (שכבת טקסט או OCR) ומחיל אותו">🔍 ' + (r ? 'שלב 1 — זהה שוב' : 'שלב 1 — זהה קנה מידה') + '</button>' +
    '<button style="flex:1;' + (pick ? 'background:#ff8a50;color:#1a1e28;font-weight:700' : '') + '" onclick="asVerifyMode()" title="לחיצה ליד מספר מידה בתכנית: קורא את המידות שם ומאמת (או קובע) את קנה המידה, עם סימון אדום להשוואה בעין">📐 ' + (pick ? 'לחץ ליד מידה… (Esc)' : 'שלב 2 — אמת ליד מידה') + '</button>' +
    '<button style="flex:1;' + (window.__asTable ? 'background:#ff8a50;color:#1a1e28;font-weight:700' : '') + '" onclick="asTableMode()" title="תכנית ריהוט בלי שרשרת מידות: לחיצה על שולחן שכתובה עליו מידה (70/70, 130) — המלבן נמדד אוטומטית ואתה מקליד מה כתוב">🪑 ' + (window.__asTable ? 'לחץ על שולחן… (Esc)' : 'לפי שולחן מסומן') + '</button></div>';
}
window.asStepButtonsHTML = asStepButtonsHTML;
