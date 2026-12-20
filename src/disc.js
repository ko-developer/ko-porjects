/* ===================================================================================
   🧩 תחומים — סאונד / תאורה / וידאו כסביבות עבודה נפרדות באותו פרויקט
   אורי, 29.11.2026: "כשאני בוחר שכבה של תאורה אין לי מה לראות שכבות של סאונד. זה צריך לבנות הצעה נפרדת עם תכניות
   נפרדות להכל, וגם הכלים של התאורה והאשף של התאורה שונים מהסאונד בתכלית; כמובן גם הווידאו עובד אחרת".
   ההפרדה עצמה (אזורים, שורות ההצעה, ארונות, דוח) ב-app.js (layerApply / impLoad / zonesKeyOf / exportPDF).
   כאן: תפריט ➕ הוסף ותפריט ⚡ פעולות לכל תחום, והאשף של התאורה ושל הווידאו. האשף של הסאונד נשאר src/wizard.js.
   האשפים כאן מורכבים רק מיכולות שכבר קיימות (סריקת תכנית תאורה, ספירה, עמדות, DMX, הצעה, דוח) — בלי לוגיקה חדשה.
   שלב התכנית של התאורה מציע גם "מתחילים מתמונה" — פירוק הדמיה / צילום לרשימת פנסים (src/lightbreak.js).
   =================================================================================== */
var DWIZ = null;   /* { disc: 'light' | 'video', step } */
const DWIZ_STEPS = {
  light: [['plan', '🖼 תכנית'], ['cal', '📏 כיול'], ['scan', '🔎 זיהוי'], ['prod', '📚 מוצרים'], ['rig', '🏗 עמדות'], ['dmx', '⚡ DMX'], ['offer', '🧾 הצעה'], ['report', '📑 דוח']],
  video: [['plan', '🖼 תכנית'], ['cal', '📏 כיול'], ['dev', '📺 מסכים ומצלמות'], ['wire', '🔗 חיווט'], ['offer', '🧾 הצעה'], ['report', '📑 דוח']]
};
const DWIZ_TITLE = { light: '💡 אשף תאורה', video: '📺 אשף וידאו' };

/* ---------- ➕ הוסף — לפי התחום ---------- */
function addMenuHTML() {
  const L = P.layer || 'audio', X = "this.closest('.dd').classList.remove('open');";
  const common = `
      <button onclick="${X}pickRackType()">🗄 ארון — Rack / מוגן מים / חשמל</button>
      <button onclick="${X}addNode('panel')">🔌 פאנל / קופסת חיבורים</button>
      <button onclick="${X}addNode('power')">⚡ הכנת חשמל — שקעים / סיקונים</button>
      <button onclick="${X}ui.tab='cable';selCable=null;wireMode={from:null};render()">🔗 כבל — חיבור בין שני מוצרים</button>
      <button onclick="${X}sketchStart()">🪑 סימון בתכנית — במה / ריהוט / קירות / תקרה</button>
      <button onclick="${X}routeManager()">🛤 צנרת — צינורות, תעלות ומסלולי הכבלים</button>`;
  if (L === 'light') return `
      <button onclick="${X}fxPicker({})">💡 גוף תאורה מהספרייה</button>
      <button onclick="${X}fxReadPlot()" title="תמונת תכנית תאורה של מעצב → סימוני זיהוי → ספירה ובחירת מוצרים">🔎 סריקת תכנית תאורה — פנסים, טראסים, מסכים</button>
      <button onclick="${X}lbkOpen()" title="הדמיה / צילום במה → רשימת פנסים עם כמויות → בחירת פנסים מהקטלוג → הצעת התאורה">🎨 פירוק תמונה לרשימת פנסים</button>
      <button onclick="${X}fxDetAddMode()">✍ סימון זיהויים ידני על התכנית</button>
      <button onclick="${X}discAddRig()" title="טראס / בר / עמדת תלייה: שם, גובה, צורה ומידה — מצויר על התכנית והפנסים מתפזרים עליו">🏗 טראס / עמדת תלייה</button>` + common;
  if (L === 'video') return `
      <button onclick="${X}addNode('point')">📺 מסך / מקרן</button>
      <button onclick="${X}discAddCam()">🎥 מצלמה</button>
      <button onclick="${X}gapSearch('מסך')" title="חיפוש בקטלוג ה-ERP — הפריט נכנס להצעת הווידאו וננקר על התכנית">🔍 מוצר וידאו מהקטלוג</button>` + common;
  /* סאונד (וגם "הכל") — התפריט המלא כמו תמיד */
  return `
      <button onclick="${X}sketchStart()">🪑 סימון בתכנית — שולחן / ריהוט / קירות / תקרה</button>
      <button onclick="${X}pickRackType()">🗄 ארון — Rack / מוגן מים / חשמל</button>
      <button onclick="${X}addNode('point')">🔊 רמקול / מוקד בתכנית</button>
      <button onclick="${X}addRackProduct()" title="מגבר, פרוססור, מתג רשת או כל מוצר אחר — נכנס לארון כיחידה, ונערך שם כמו פאנל">🎛 מגבר / מוצר כללי לארון</button>
      <button onclick="${X}addNode('panel')">🔌 פאנל / מולטי</button>
      <button onclick="${X}addNode('power')">⚡ הכנת חשמל — שקעים / סיקונים</button>
      <button onclick="${X}ui.tab='cable';selCable=null;wireMode={from:null};render()">🔗 כבל — חיבור בין שני מוצרים</button>
      <button onclick="${X}xlinkDlg()" title="קו תשתית בין תכניות — ארון לארון או ארון לפאנל בקומה/מבנה אחר">🔗 קו בין תכניות (קומות)</button>
      <button onclick="${X}sheetsView3D()" title="תצוגת מבנה — כל התכניות זו מעל זו לפי המפלס והיישור">🏗 תצוגת מבנה (3D)</button>
      <button onclick="${X}routeManager()">🛤 צנרת — צינורות, תעלות ומסלולי הכבלים</button>` + (L === 'all' ? `
      <button onclick="${X}fxPicker({})">💡 גוף תאורה מהספרייה</button>` : '');
}
/* ---------- ⚡ פעולות — תאורה / וידאו (בסאונד התפריט הקיים של app.js) ---------- */
function actionsMenuHTML() {
  const L = P.layer || 'audio', X = "this.closest('.dd').classList.remove('open');";
  const common = `
    <button onclick="${X}showBom()">🧾 כתב כמויות / הצעת מחיר</button>
    <button onclick="${X}showKits()">🧰 קיטים — רשימה, עריכה ויצירה</button>
    <button onclick="${X}routeManager()">🛤 מסלולי העברה — תעלות וצינורות (כמה קווים בצינור)</button>`;
  if (L === 'light') return `
    <button onclick="${X}fxReadPlot()">🔎 סריקת תכנית תאורה</button>
    <button onclick="${X}lbkOpen()">🎨 פירוק תמונה לרשימת פנסים</button>
    ${P.fxDet ? `<button onclick="${X}fxDetWinOpen()">🪟 טבלת הזיהויים</button><button onclick="${X}fxDetToTable()">➡ ספירה ובחירת מוצרים</button>` : ''}
    <button onclick="${X}fxAutoAddress()" title="כתובות DMX לפי עמדת תלייה ומיקום, יוניברס חדש כשנגמרים 512 ערוצים">⚡ מספור DMX אוטומטי</button>
    <button onclick="${X}fxPatchTable()">📋 טבלת פאץ׳ DMX</button>` + common;
  return common;
}
/* כפתור האשף בכותרת — לכל תחום האשף שלו */
function discWizBtn(b) {
  const L = P.layer || 'audio';
  b.textContent = L === 'light' ? '💡 אשף תאורה' : L === 'video' ? '📺 אשף וידאו' : '⚡ אשף';
  b.title = L === 'light' ? 'אשף תאורה — תכנית → כיול → זיהוי → מוצרים → עמדות → DMX → הצעה → דוח'
    : L === 'video' ? 'אשף וידאו — תכנית → כיול → מסכים ומצלמות → חיווט → הצעה → דוח'
    : 'אשף זרימה מהיר — תכנית→כיול→אזור→מערכת→הצעה→דוח';
}
function discWizardStart() {
  const L = P.layer || 'audio';
  if (L === 'light' || L === 'video') return dwizStart(L);
  if (L === 'all') {   /* "הכל" היא תצוגה — אשף עובד על תחום אחד */
    const ov = uiModal(`<b style="font-size:14px">אשף של איזה תחום?</b><p class="muted" style="font-size:11.5px;margin:4px 0 10px">לכל תחום זרימה, כלים, הצעה ודוח משלו.</p>
      <div style="display:grid;gap:6px"><button data-d="audio" style="text-align:right;padding:9px 12px">🔊 סאונד</button><button data-d="light" style="text-align:right;padding:9px 12px">💡 תאורה</button><button data-d="video" style="text-align:right;padding:9px 12px">📺 וידאו</button></div>`);
    ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
    ov.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { ov.remove(); setLayer(b.dataset.d); discWizardStart(); });
    return;
  }
  wizardStart();
}
/* טראס / עמדת תלייה חדשה — נפתחת ברשימת העמדות (שם, גובה, צורה, מידה, 📍 ציור על התכנית) */
function discAddRig() {
  P.lightPos = P.lightPos || []; P.lightPos.push({ name: 'T' + (P.lightPos.length + 1) }); save();
  if (!DWIZ) dwizStart('light'); DWIZ.step = DWIZ_STEPS.light.findIndex(x => x[0] === 'rig'); render(); dwizRender();
}
/* מצלמה = מוקד וידאו (ptype camera) עם שורה בהצעת הווידאו, כמו מסך */
function discAddCam() {
  if (P.layer !== 'video') setLayer('video');
  addNode('point');
  const n = P.nodes[P.nodes.length - 1]; if (!n || n.ptype !== 'screen') return;
  n.ptype = 'camera'; n.name = 'מצלמה חדשה';
  const it = n.srcIid && impItems.find(x => x.iid === n.srcIid); if (it) it.name = n.name;
  save(); render();
}

/* ---------- האשף ---------- */
function dwizStart(disc) {
  if (typeof wizClose === 'function' && document.getElementById('wiz')) wizClose();
  if (P.layer !== disc) setLayer(disc);
  DWIZ = { disc, step: 0 };
  DWIZ.step = dwizAutoStep();
  if (!document.getElementById('dwizCss')) {
    const st = document.createElement('style'); st.id = 'dwizCss';
    st.textContent = `
      #dwiz{position:fixed;top:12px;left:12px;width:350px;max-height:calc(100vh - 24px);z-index:90;background:#fff;border-radius:16px;box-shadow:0 14px 44px rgba(15,20,30,.28);display:flex;flex-direction:column;font-size:13.5px;overflow:hidden;border:1px solid #e7e2d8}
      #dwiz .wzhead{background:linear-gradient(135deg,#1a1e28,#2d3444);color:#fff;padding:12px 14px;display:flex;align-items:center;gap:8px}
      #dwiz .wzhead b{flex:1;font-size:15px}
      #dwiz .wzsteps{display:flex;gap:2px;padding:8px 10px;background:#f7f5f0;border-bottom:1px solid #eee;flex-wrap:nowrap;overflow-x:auto}
      #dwiz .wzstep{flex:1;text-align:center;font-size:10.5px;padding:5px 4px;border-radius:8px;cursor:pointer;white-space:nowrap;color:#777}
      #dwiz .wzstep.on{background:#534ab7;color:#fff;font-weight:700}
      #dwiz .wzstep.done{color:#0f6e56;font-weight:700}
      #dwiz .wzbody{padding:12px 14px;overflow-y:auto}
      #dwiz .wzbody h4{margin:0 0 6px;font-size:14px}
      #dwiz .wzbody p.hint{font-size:11.5px;color:#8a8377;margin:0 0 10px;line-height:1.5}
      #dwiz button.big{display:block;width:100%;padding:10px;border-radius:10px;border:none;background:#534ab7;color:#fff;font-weight:700;font-size:13.5px;cursor:pointer;margin-bottom:7px}
      #dwiz button.sec{display:block;width:100%;padding:8px;border-radius:10px;border:1px solid #ddd;background:#faf8f4;font-size:12.5px;cursor:pointer;margin-bottom:7px}
      #dwiz button.on{background:#eef7f1;color:#0f6e56;border:1px solid #bfe0cd;font-weight:700}
      #dwiz .wzfoot{padding:8px 14px 12px;display:flex;gap:6px;border-top:1px solid #f0ede6}
      #dwiz .wzfoot button{flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:#fff;cursor:pointer;font-size:12.5px}
      #dwiz .wzfoot button.nx{background:#0f6e56;color:#fff;border:none;font-weight:700}
      #dwiz .kpi{display:flex;gap:6px;margin-bottom:8px}
      #dwiz .kpi div{flex:1;background:#f7f5f0;border-radius:9px;padding:6px;text-align:center}
      #dwiz .kpi b{display:block;font-size:16px}
      #dwiz .kpi small{font-size:9.5px;color:#8a8377}`;
    document.head.appendChild(st);
  }
  dwizRender();
  clearInterval(window.__dwizT);
  window.__dwizT = setInterval(dwizSync, 1500);   /* המצב מתעדכן אחרי העלאה / סריקה / כיול שנעשים מחוץ לאשף */
}
function dwizClose() { DWIZ = null; clearInterval(window.__dwizT); const w = document.getElementById('dwiz'); if (w) w.remove(); }
function dwizHasPlan() { return typeof wizHasPlan === 'function' ? wizHasPlan() : !!(P.hasBg || P.hasPdf || P.bg); }
function dwizVideoPts() { return (P.nodes || []).filter(n => n.kind === 'point' && !n.hidden && nodeLayer(n) === 'video'); }
function dwizDone(i) {
  if (!DWIZ) return false;
  const k = DWIZ_STEPS[DWIZ.disc][i][0], fx = typeof fxNodes === 'function' ? fxNodes() : [];
  if (k === 'plan') return dwizHasPlan();
  if (k === 'cal') return !!P.scale;
  if (k === 'scan') return !!(P.fxDet && (P.fxDet.items || []).length) || fx.length > 0;
  if (k === 'prod') return fx.length > 0 && !fx.some(n => !(n.fx && n.fx.sku));
  if (k === 'rig') return (P.lightPos || []).length > 0;
  if (k === 'dmx') { const a = fx.filter(n => n.fx && n.fx.sku && n.fx.ch > 0); return a.length > 0 && !a.some(n => !n.fx.a); }
  if (k === 'dev') return dwizVideoPts().length > 0;
  if (k === 'wire') return (P.cables || []).some(c => cableLayer(c) === 'video');
  if (k === 'offer') return !!((P.erpOfferBy || {})[DWIZ.disc]);
  return false;
}
function dwizAutoStep() { const st = DWIZ_STEPS[DWIZ.disc]; for (let i = 0; i < st.length - 2; i++) if (!dwizDone(i)) return i; return st.length - 2; }
function dwizGo(i) { if (!DWIZ) return; DWIZ.step = Math.max(0, Math.min(DWIZ_STEPS[DWIZ.disc].length - 1, i)); dwizRender(); }
/* רענון מהטיימר ומכל רינדור של האפליקציה — לא נוגעים בחלון בזמן הקלדה בתוכו */
function dwizSync() {
  const w = document.getElementById('dwiz'); if (!DWIZ || !w) { clearInterval(window.__dwizT); return; }
  if (DWIZ.disc !== P.layer) { dwizClose(); return; }
  const a = document.activeElement; if (a && w.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
  const sig = dwizStepHTML() + DWIZ_STEPS[DWIZ.disc].map((x, i) => dwizDone(i) ? 1 : 0).join('');
  if (sig !== DWIZ.sig) dwizRender();
}
function dwizRender() {
  const old = document.getElementById('dwiz'); const pos = old ? { l: old.style.left, t: old.style.top } : null; if (old) old.remove();
  if (!DWIZ) return;
  const st = DWIZ_STEPS[DWIZ.disc], w = document.createElement('div'); w.id = 'dwiz';
  if (pos && pos.l) { w.style.left = pos.l; w.style.top = pos.t; }
  const body = dwizStepHTML();
  DWIZ.sig = body + st.map((x, i) => dwizDone(i) ? 1 : 0).join('');
  w.innerHTML = `
    <div class="wzhead" style="cursor:move" title="גרור להזזת החלון"><span style="opacity:.55">⠿</span><b>${DWIZ_TITLE[DWIZ.disc]}</b>
      <span style="font-size:11px;opacity:.75">${esc(String(P.name || '').slice(0, 18))}</span>
      <button onclick="dwizClose()" style="background:transparent;border:none;color:#fff;font-size:15px;cursor:pointer" title="סגור אשף">✕</button></div>
    <div class="wzsteps">${st.map(([k, l], i) => `<div class="wzstep ${i === DWIZ.step ? 'on' : ''} ${dwizDone(i) && i !== DWIZ.step ? 'done' : ''}" onclick="dwizGo(${i})">${dwizDone(i) && i !== DWIZ.step ? '✓ ' : ''}${l}</div>`).join('')}</div>
    <div class="wzbody">${body}</div>
    <div class="wzfoot"><button onclick="dwizGo(${DWIZ.step - 1})" ${DWIZ.step === 0 ? 'disabled' : ''}>▶ הקודם</button><button class="nx" onclick="dwizGo(${DWIZ.step + 1})" ${DWIZ.step === st.length - 1 ? 'disabled' : ''}>הבא ◀</button></div>`;
  document.body.appendChild(w);
  /* גרירת החלון מהכותרת */
  const hd = w.querySelector('.wzhead');
  hd.onpointerdown = e => { if (e.target.tagName === 'BUTTON') return; const r = w.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = ev => { w.style.left = Math.max(0, Math.min(innerWidth - 80, ev.clientX - dx)) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy)) + 'px'; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); };
}
function dwizStepHTML() {
  const k = DWIZ_STEPS[DWIZ.disc][DWIZ.step][0], light = DWIZ.disc === 'light';
  const fx = typeof fxNodes === 'function' ? fxNodes() : [];
  const kpi = arr => `<div class="kpi">${arr.map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('')}</div>`;
  if (k === 'plan') {
    const v = typeof sheetView === 'function' ? sheetView() : 'plan', shs = P.sheets || [];
    return `<h4>🖼 ${light ? 'תכנית התאורה' : 'תכנית המקום'}</h4>
      <p class="hint">${light ? 'העלה את השרטוט של מעצב התאורה (חזית או תכנית תקרה), או צילום של הבמה. אפשר כמה שרטוטים באותו פרויקט — למשל חזית ותכנית תקרה.' : 'העלה את תכנית המקום — עליה ממקמים מסכים, מקרנים ומצלמות.'}</p>
      ${dwizHasPlan() ? '<p style="font-size:12.5px;color:#0f6e56;margin:0 0 8px">✓ יש תכנית רקע' + (shs.length > 1 ? ' · ' + shs.length + ' שרטוטים בפרויקט' : '') + '</p>' : ''}
      <button class="${dwizHasPlan() ? 'sec' : 'big'}" onclick="document.getElementById('bgIn').click()">📁 ${dwizHasPlan() ? 'החלף את תכנית הרקע' : 'העלה תכנית (PDF / תמונה)'}</button>
      ${light ? `<div style="font-size:11.5px;font-weight:700;margin:6px 0 4px">איזה מבט זה?</div>
        <div style="display:flex;gap:5px;margin-bottom:8px">${[['front', '🎭 חזית'], ['plan', '🗺 מלמעלה'], ['side', '↔ חתך']].map(([x, l]) => `<button class="sec ${v === x ? 'on' : ''}" style="margin:0;flex:1" onclick="sheetSetView('${x}');dwizRender()">${l}</button>`).join('')}</div>
        <button class="sec" onclick="sheetAdd()">➕ שרטוט נוסף — למשל תכנית תקרה ליד החזית</button>
        ${typeof lbkPick === 'function' ? `<div style="font-size:11.5px;font-weight:700;margin:10px 0 4px;padding-top:9px;border-top:1px solid #eee">אין שרטוט? מתחילים מתמונה</div>
        <p class="hint" style="margin-bottom:7px">הדמיה או צילום של הבמה שהלקוח רוצה: התמונה מפורקת לרשימת פנסים, קובעים כמויות, ובוחרים לכל סוג פנס מהקטלוג — ישר להצעת התאורה.</p>
        <button class="${dwizHasPlan() || P.lightBreak ? 'sec' : 'big'}" onclick="lbkPick()">🎨 העלה תמונה — פירוק לרשימת פנסים</button>
        ${P.bg ? '<button class="sec" onclick="lbkOpen(\'bg\')" title="תכנית הרקע של הגיליון הזה נשלחת לפירוק; אחר כך אפשר גם להציב את הפנסים עליה">🎨 פרק את תכנית הרקע לרשימת פנסים</button>' : ''}
        ${P.lightBreak ? '<button class="sec on" onclick="lbkOpen()">📋 הפירוק האחרון — ' + P.lightBreak.rows.length + ' שורות' + (P.lightBreak.offered ? ' · בהצעה ✓' : '') + '</button>' : ''}` : ''}` : ''}`;
  }
  if (k === 'cal') return `<h4>📏 כיול — קנה מידה</h4>
      <p class="hint">${light && typeof sheetIsElevation === 'function' && sheetIsElevation() ? 'בחזית מכיילים לפי מידה ידועה — אורך טראס או גובה שכתוב בשרטוט. מהכיול מחושבים גבהי הפנסים ואורכי הטראסים.' : 'בהעלאה קנה המידה נקרא אוטומטית כשהוא כתוב בתכנית. אם לא נמצא — מכיילים לפי שתי נקודות שהמרחק ביניהן ידוע.'}</p>
      ${P.scale ? '<p style="font-size:12.5px;color:#0f6e56;margin:0 0 8px">✓ התכנית מכוילת' + (P.bgW ? ' — רוחב התכנית ' + (P.bgW * P.scale).toFixed(1) + ' מ׳' : '') + '</p>' : '<p style="font-size:12.5px;color:#a32222;margin:0 0 8px">התכנית עוד לא מכוילת</p>'}
      <button class="${P.scale ? 'sec' : 'big'}" onclick="calMode={pts:[]};render()">📏 כיול ידני — לחץ על 2 נקודות שהמרחק ביניהן ידוע</button>
      <button class="sec" onclick="openPlanSettings()">🗺 הגדרות התכנית — קנה מידה 1:N וגודל גיליון</button>`;
  if (k === 'scan') { const D = P.fxDet, nD = D ? (D.items || []).length : 0;
    return `<h4>🔎 זיהוי — מה יש בתכנית</h4>
      <p class="hint">הסריקה מסמנת על התכנית כל מה שהוא מוצר: פנסים, טראסים, מסכים. בודקים, מתקנים ומוסיפים בלחיצה — ורק אז עוברים לספירה.</p>
      ${kpi([[nD, 'סימוני זיהוי'], [fx.length, 'גופים בתכנית'], [(P.lightPos || []).length, 'עמדות תלייה']])}
      <button class="${nD || fx.length ? 'sec' : 'big'}" onclick="fxReadPlot()">🔎 סרוק את התכנית — פנסים, טראסים, מסכים</button>
      ${nD ? `<button class="sec" onclick="fxScanAll()" title="לכל קבוצה (סוג + דגם) מחפש את כל הדומים על כל התמונה">🚀 סריקה מלאה — סמן את כל הדומים</button><button class="sec" onclick="fxDetWinOpen()">🪟 טבלת הזיהויים — תיקון סוג / דגם / מחיקה</button>` : ''}
      <button class="sec" onclick="fxDetAddMode()">✍ סמן זיהויים ידנית — בלי סריקה</button>
      <button class="sec" onclick="fxPicker({})">💡 הוסף גוף מהספרייה ישר לתכנית</button>`; }
  if (k === 'prod') { const D = P.fxDet, nD = D ? (D.items || []).length : 0, unk = fx.filter(n => !(n.fx && n.fx.sku)).length;
    return `<h4>📚 ספירה ובחירת מוצרים</h4>
      <p class="hint">טבלת הספירה: שורה לכל סוג פנס עם הכמות, ולכל שורה מוצר מהקטלוג. באישור — הפנסים מוצבים על התכנית והשורות נכנסות להצעת התאורה (נפרדת מהסאונד).</p>
      ${kpi([[fx.length, 'גופים בתכנית'], [unk, 'בלי דגם'], [impDiscStats().light.n, 'שורות בהצעה']])}
      ${nD ? `<button class="big" onclick="fxDetToTable()">➡ לספירה ובחירת מוצרים (${nD} סימונים)</button>` : ''}
      ${P.fxInventory ? `<button class="sec" onclick="fxDetCommit(P.fxInventory.raw, P.fxInventory.view==='front')">📋 הספירה האחרונה — פתח שוב</button>` : ''}
      ${P.lightBreak && typeof lbkOpen === 'function' ? '<button class="sec" onclick="lbkOpen()">🎨 פירוק התמונה — כמויות ובחירת פנסים (' + P.lightBreak.rows.length + ' שורות)</button>' : ''}
      ${!nD && !P.fxInventory && !P.lightBreak ? '<p style="font-size:12px;color:#8a8377;margin:0 0 8px">אין סימוני זיהוי — חזור לשלב הזיהוי, או הוסף גופים ישר מהספרייה.</p>' : ''}
      <button class="sec" onclick="fxPicker({})">💡 הוסף גוף מהספרייה</button>
      ${unk ? '<p style="font-size:12px;color:#a32222;margin:0">' + unk + ' גופים בלי דגם — בחר גוף בתכנית ושייך לו מוצר בפאנל שלו.</p>' : ''}`; }
  if (k === 'rig') return `<h4>🏗 עמדות תלייה — טראסים וברים</h4>
      <p class="hint">לכל טראס: שם, גובה, צורה ומידה במטרים. 📍 מצייר אותו על התכנית, 🧾 מפרק אותו לחלקים מהקטלוג להצעה.</p>
      ${typeof fxDepthHTML === 'function' ? fxDepthHTML().replace('<details ', '<details open ') : ''}`;
  if (k === 'dmx') { const a = fx.filter(n => n.fx && n.fx.sku && n.fx.ch > 0), noA = a.filter(n => !n.fx.a).length, univ = new Set(a.filter(n => n.fx.a).map(n => n.fx.u || 1)).size, W = fx.reduce((s, n) => { const f = fxOf(n.fx && n.fx.sku); return s + (f && f.spec && f.spec.watt || 0); }, 0);
    return `<h4>⚡ DMX — כתובות ופאץ׳</h4>
      <p class="hint">המספור עובר לפי עמדת התלייה והמיקום, ופותח יוניברס חדש כשנגמרים 512 ערוצים. גוף בלי דגם או בלי מספר ערוצים ידוע לא ממוספר.</p>
      ${kpi([[a.length, 'גופים עם ערוצים'], [noA, 'בלי כתובת'], [univ, 'יוניברסים'], [W ? W.toLocaleString() : '—', 'W']])}
      <button class="${noA || !univ ? 'big' : 'sec'}" onclick="fxAutoAddress();dwizRender()">⚡ מספור DMX אוטומטי</button>
      <button class="sec" onclick="fxPatchTable()">📋 טבלת פאץ׳ — תצוגה ו-CSV</button>`; }
  if (k === 'dev') { const pts = dwizVideoPts(), nS = pts.filter(n => n.ptype !== 'camera').length, nC = pts.length - nS;
    return `<h4>📺 מסכים, מקרנים ומצלמות</h4>
      <p class="hint">כל מוקד שנוסף כאן שייך לווידאו: הוא מוצג רק בשכבת הווידאו ונכנס להצעת הווידאו. את המוצר עצמו בוחרים מהקטלוג או משייכים בפאנל של המוקד.</p>
      ${kpi([[nS, 'מסכים / מקרנים'], [nC, 'מצלמות'], [impDiscStats().video.n, 'שורות בהצעה']])}
      <button class="big" onclick="addNode('point')">📺 הוסף מסך / מקרן</button>
      <button class="sec" onclick="discAddCam()">🎥 הוסף מצלמה</button>
      <button class="sec" onclick="gapSearch('מסך')">🔍 מוצר וידאו מהקטלוג — נכנס להצעה וננקר על התכנית</button>`; }
  if (k === 'wire') { const nV = (P.cables || []).filter(c => cableLayer(c) === 'video').length, rk = (P.nodes || []).filter(n => n.kind === 'rack' && layerHas(n)).length;
    return `<h4>🔗 חיווט וידאו</h4>
      <p class="hint">כבל חדש בשכבת הווידאו נפתח כ-HDMI; SDI ורשת נבחרים בטופס הכבל. ארון ופאנלים שנוספים כאן שייכים לווידאו.</p>
      ${kpi([[nV, 'כבלי וידאו'], [rk, 'ארונות']])}
      <button class="big" onclick="ui.tab='cable';selCable=null;wireMode={from:null};render()">🔗 כבל — חיבור בין שני מוצרים</button>
      <button class="sec" onclick="pickRackType()">🗄 ארון וידאו</button>
      <button class="sec" onclick="addNode('panel')">🔌 פאנל / קופסת חיבורים</button>
      <button class="sec" onclick="addNode('power')">⚡ הכנת חשמל למסך / למקרן</button>`; }
  if (k === 'offer') { const st = impDiscStats()[DWIZ.disc], code = (P.erpOfferBy || {})[DWIZ.disc], nm = DISC_NAME[DWIZ.disc];
    return `<h4>🧾 הצעת ה${nm}</h4>
      <p class="hint">הצעה נפרדת: רק השורות של ה${nm}. הצעת הסאונד לא מושפעת, וכל אחת נשלחת ל-ERP בנפרד.</p>
      ${kpi([[st.n, 'שורות'], ['₪' + Math.round(st.sum).toLocaleString(), 'סה״כ לפני מע״מ']])}
      ${code ? '<p style="font-size:12.5px;color:#0f6e56;margin:0 0 8px">✅ נשלחה כבר: <b>' + esc(code) + '</b></p>' : ''}
      <button class="sec" onclick="openImported()">🧾 פתח את טבלת ההצעה</button>
      <button class="big" style="background:#0f6e56" onclick="sendOffer()">📤 ${code ? 'שלח הצעה נוספת ל-ERP' : 'שלח את הצעת ה' + nm + ' ל-ERP'}</button>`; }
  return `<h4>📑 דוח ה${DISC_NAME[DWIZ.disc]}</h4>
      <p class="hint">הדוח של השכבה הזו בלבד: התכניות, הכבלים וכתב הכמויות שלה. דוח משולב של כל התחומים — מהשכבה "הכל".</p>
      <button class="big" onclick="exportReportPart('all')">📑 הדוח המלא</button>
      <button class="sec" onclick="exportReportPart('cust')">🏠 תכנית והדמיה ללקוח</button>
      <button class="sec" onclick="exportReportPart('elec')">⚡ תכנית הדרכה לחשמלאי</button>
      <button class="sec" onclick="exportReportPart('inst')">🔧 תכנית הדרכה למתקין</button>`;
}
window.addMenuHTML = addMenuHTML; window.actionsMenuHTML = actionsMenuHTML; window.discWizardStart = discWizardStart; window.discWizBtn = discWizBtn;
window.dwizStart = dwizStart; window.dwizClose = dwizClose; window.dwizGo = dwizGo; window.dwizRender = dwizRender; window.dwizSync = dwizSync;
window.discAddRig = discAddRig; window.discAddCam = discAddCam;
