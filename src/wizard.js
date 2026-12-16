/* ===================================================================================
   KO Projects V2 — אשף זרימה מהיר
   אותו מנוע בדיוק (app.js) בעטיפת UI מונחית-שלבים: תכנית → כיול → אזור → מערכת →
   הצעה מלאה → דוח מתקינים. נטען בכל הגרסאות; ב-/v2 נפתח אוטומטית במסך נקי.
   =================================================================================== */
let WIZ = null; /* { step } */

/* סדר השלבים: תכנית → כיול (מדולג בשרטוט בלי רקע — המידות במטרים) → יישור תכניות (כשיש יותר מאחת) → אזור → מערכת → חיווט רמקולים → קיט התקנה →
   מקורות וגב הארון (אחרי הקיט — הוא מביא את הקופסאות, הפנלים והמחברים שאליהם מחווטים) → בדיקת שלמות → הצעה → דוח */
const WIZ_STEPS = [
  ['plan', '🖼 תכנית'], ['cal', '📏 כיול'], ['align', '📐 יישור תכניות'], ['zone', '🗺 אזור'],
  ['sys', '🔊 מערכת'], ['wire', '🔌 חיווט רמקולים'], ['kit', '🧰 קיט התקנה'], ['src', '🎚 מקורות וגב ארון'],
  ['gap', '🤔 שכחתי משהו?'], ['offer', '🧾 הצעה'], ['report', '📑 דוח']
];
const WS = k => WIZ_STEPS.findIndex(x => x[0] === k);   /* מספר השלב לפי שמו — לא מקודדים מספרים */
const wizMultiSheet = () => (P.sheets || []).length > 1;
/* מיושר = לכל תכנית יש מיקום, חוץ מאחת לכל היותר (היא נקודת הייחוס שנשארת בראשית) */
const wizAlignDone = () => { const shs = P.sheets || []; return shs.length < 2 || !!P._alignOk || shs.filter(sh => !sh.org).length <= 1; };
/* כבלים שמגיעים לארון ועוד לא חוברו למחבר של מכשיר — בכל הארונות */
function wizRackUnwired() { let n = 0; if (typeof rackCabUnwired !== 'function') return 0; (P.nodes || []).filter(x => x.kind === 'rack').forEach(rk => (P.cables || []).forEach(c => { if ((c.from === rk.id || c.to === rk.id) && rackCabUnwired(rk, c)) n++; })); return n; }
const wizSrcDone = () => !!P._srcOk || ((typeof srcUnwired === 'function' ? srcUnwired() : 0) === 0 && wizRackUnwired() === 0 && (P.nodes || []).some(x => x.kind === 'rack'));
/* מצב חיווט של אזור: כמה רמקולים ניזונים מקו */
function wizWireStat(z) {
  const fed = new Set(); P.cables.forEach(c => { if (c.to) fed.add(c.to); });
  const spks = P.nodes.filter(n => n.kind === 'point' && (!n.ptype || n.ptype === 'speaker' || n.ptype === 'sub')
    && nodeInZone(n, z) && !/עמדת נגינה|מגבר|פרוססור|מיקרופון/i.test(n.name));
  return { tot: spks.length, fed: spks.filter(n => fed.has(n.id)).length };
}

function wizardStart() {
  WIZ = { step: wizAutoStep() };
  /* ממשיכים מאיפה שהפרויקט נמצא — כולל האזור שעובדים עליו עכשיו (זה שבכפתור 📍 בכותרת) */
  try { const zid = typeof wireZoneId === 'function' ? wireZoneId() : null; if (zid) WIZ.zid = zid; } catch (e) {}
  if (!document.getElementById('wizCss')) {
    const st = document.createElement('style');
    st.id = 'wizCss';
    st.textContent = `
      #wiz{position:fixed;top:12px;left:12px;width:340px;max-height:calc(100vh - 24px);z-index:90;background:#fff;border-radius:16px;box-shadow:0 14px 44px rgba(15,20,30,.28);display:flex;flex-direction:column;font-size:13.5px;overflow:hidden;border:1px solid #e7e2d8}
      #wiz .wzhead{background:linear-gradient(135deg,#1a1e28,#2d3444);color:#fff;padding:12px 14px;display:flex;align-items:center;gap:8px}
      #wiz .wzhead b{flex:1;font-size:15px}
      #wiz .wzsteps{display:flex;gap:2px;padding:8px 10px;background:#f7f5f0;border-bottom:1px solid #eee;flex-wrap:nowrap;overflow-x:auto}
      #wiz .wzstep{flex:1;text-align:center;font-size:10.5px;padding:5px 2px;border-radius:8px;cursor:pointer;white-space:nowrap;color:#777}
      #wiz .wzstep.on{background:#c9502e;color:#fff;font-weight:700}
      #wiz .wzstep.done{color:#0f6e56;font-weight:700}
      #wiz .wzbody{padding:12px 14px;overflow-y:auto}
      #wiz .wzbody h4{margin:0 0 6px;font-size:14px}
      #wiz .wzbody p.hint{font-size:11.5px;color:#8a8377;margin:0 0 10px;line-height:1.5}
      #wiz button.big{display:block;width:100%;padding:10px;border-radius:10px;border:none;background:#c9502e;color:#fff;font-weight:700;font-size:13.5px;cursor:pointer;margin-bottom:7px}
      #wiz button.sec{display:block;width:100%;padding:8px;border-radius:10px;border:1px solid #ddd;background:#faf8f4;font-size:12.5px;cursor:pointer;margin-bottom:7px}
      #wiz button.done{background:#eef7f1;color:#0f6e56;border:1px solid #bfe0cd}
      #wiz input,#wiz select{width:100%;padding:8px;border:1px solid #ddd;border-radius:9px;font-size:13.5px;box-sizing:border-box;margin-bottom:7px;font-family:inherit}
      #wiz .wzfoot{padding:8px 14px 12px;display:flex;gap:6px;border-top:1px solid #f0ede6}
      #wiz .wzfoot button{flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:#fff;cursor:pointer;font-size:12.5px}
      #wiz .wzfoot button.nx{background:#0f6e56;color:#fff;border:none;font-weight:700}
      #wiz .kpi{display:flex;gap:6px;margin-bottom:8px}
      #wiz .kpi div{flex:1;background:#f7f5f0;border-radius:9px;padding:6px;text-align:center}
      #wiz .kpi b{display:block;font-size:16px}
      #wiz .kpi small{font-size:9.5px;color:#8a8377}
      body.v2 header, body.v2 #side, body.v2 #dock, body.v2 #legend, body.v2 #cablekey{display:none !important}
      body.v2 #canvasWrap{inset:0 !important;width:100vw !important}
      body.v2.wzdock #dock{display:block !important}`;
    document.head.appendChild(st);
  }
  wizRender();
  clearInterval(window.__wizT);
  window.__wizT = setInterval(() => { if (WIZ && document.getElementById('wiz')) { wizRefreshBadges(); wizMaybePropose(); } }, 1200);
}
function wizClose() { WIZ = null; clearInterval(window.__wizT); const w = document.getElementById('wiz'); if (w) w.remove(); document.body.classList.remove('wzdock'); }

/* השלב ההגיוני הבא לפי מצב הפרויקט — נכנסים ישר לאיפה שעצרת */
/* יש תכנית לעבוד עליה: תמונת/PDF רקע, או שרטוט (קירות / אובייקטים) — שרטוט נחשב תכנית רקע לכל דבר */
function wizHasSketch() { const sk = P.sketch || {}; return ((sk.walls || []).length + (sk.objs || []).length) > 0; }
function wizHasPlan() { return !!(P.hasBg || P.hasPdf || P.bg || wizHasSketch()); }
/* שרטוט בלבד (בלי תמונת/PDF רקע): המידות הוזנו במטרים — קנה המידה ידוע, ושלב הכיול לא רלוונטי ומדולג */
function wizSketchOnly() { return wizHasSketch() && !(P.hasBg || P.hasPdf || P.bg); }
/* חדרים סגורים בשרטוט שעדיין אין עליהם אזור (מרכז החדר לא בתוך אף אזור) — אפשר למלא אותם באזור בלחיצה אחת */
function wizSketchRoomsFree() {
  const walls = ((P.sketch && P.sketch.walls) || []).filter(wl => typeof skWallClosed === 'function' && skWallClosed(wl));
  const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  return walls.filter(wl => {
    const poly = wl.slice(0, -1), cx = poly.reduce((a, p) => a + p.x, 0) / poly.length, cy = poly.reduce((a, p) => a + p.y, 0) / poly.length;
    return !(P.zones || []).some(z => inPoly({ x: cx, y: cy }, z.poly || [{ x: 2200 - z.x - z.w, y: z.y }, { x: 2200 - z.x, y: z.y }, { x: 2200 - z.x, y: z.y + z.h }, { x: 2200 - z.x - z.w, y: z.y + z.h }]));
  });
}
/* החדר המשורטט → אזור בלחיצה אחת (autoZonesSketch של האפליקציה), והאזור החדש נבחר באשף */
function wizZonesFromSketch(quiet) {
  if (typeof autoZonesSketch !== 'function') return 0;
  const before = (P.zones || []).length, n = autoZonesSketch();
  if (n) { const z = P.zones[before]; if (z) { WIZ.zid = z.id; selZone = z.id; delete z.prop; } }
  if (!quiet) { render(); wizRender(); }
  return n;
}
window.wizZonesFromSketch = wizZonesFromSketch;
function wizAutoStep() {
  if (!wizHasPlan()) return WS('plan');
  if (!P.scale && !wizSketchOnly()) return WS('cal');
  if (!wizAlignDone()) return WS('align');
  if (!(P.zones || []).length) return WS('zone');
  if (!(P.zones || []).every(z => z._built)) return WS('sys');
  if ((P.zones || []).some(z => { const w = wizWireStat(z); return w.tot && w.fed < w.tot; })) return WS('wire');
  if (!P._instKit) return WS('kit');
  if (!wizSrcDone()) return WS('src');
  if (!P._gapOk) return WS('gap');
  return WS('offer');
}
function wizZone() { return (P.zones || []).find(z => z.id === WIZ?.zid) || (P.zones || [])[0]; }
function wizDone(i) {
  const zs = P.zones || [];
  const allBuilt = zs.length > 0 && zs.every(z => z._built);
  const allWired = zs.length > 0 && zs.every(z => { const w = wizWireStat(z); return !w.tot || w.fed >= w.tot; }) && zs.some(z => wizWireStat(z).tot);
  return ({ plan: wizHasPlan(), cal: !!P.scale, align: wizAlignDone(), zone: zs.some(z => !z.prop), sys: allBuilt, wire: allWired, kit: !!P._instKit, src: !!P._instKit && wizSrcDone(), gap: !!P._gapOk, offer: impItems.length > 0, report: false })[WIZ_STEPS[i][0]];
}
function wizRefreshBadges() {
  document.querySelectorAll('#wiz .wzstep').forEach((el, i) => el.classList.toggle('done', wizDone(i) && i !== WIZ.step));
}

function wizRender() {
  const old = document.getElementById('wiz'); if (old) old.remove();
  if (!WIZ) return;
  if (wizSketchOnly() && P.scale && !P.calOk) { P.calOk = 1; if (!P.calSrc) P.calSrc = 'manual'; }   /* שרטוט — אין מה לאשר */
  if (WIZ.step === WS('cal') && wizSketchOnly()) WIZ.step = wizAlignDone() ? WS('zone') : WS('align');
  const w = document.createElement('div');
  w.id = 'wiz';
  const steps = WIZ_STEPS.map(([k, l], i) =>
    `<div class="wzstep ${i === WIZ.step ? 'on' : ''} ${wizDone(i) && i !== WIZ.step ? 'done' : ''}"${k === 'cal' && wizSketchOnly() ? ' style="display:none"' : ''} onclick="wizGo(${i})">${wizDone(i) && i !== WIZ.step ? '✓ ' : ''}${l}</div>`).join('');
  w.innerHTML = `
    <div class="wzhead" style="cursor:move" title="גרור להזזת החלון"><span style="opacity:.55">⠿</span><b>⚡ KO V2 — אשף מהיר</b>
      <span style="font-size:11px;opacity:.75">${esc(P.name.slice(0, 18))}</span>
      <button onclick="wizClose()" style="background:transparent;border:none;color:#fff;font-size:15px;cursor:pointer" title="סגור אשף">✕</button></div>
    <div class="wzsteps">${steps}</div>
    <div class="wzbody" id="wizBody">${wizStepHTML(WIZ.step)}</div>
    <div class="wzfoot">
      <button onclick="wizPrev()" ${WIZ.step === 0 ? 'disabled' : ''}>▶ הקודם</button>
      <button class="nx" onclick="wizNext()" ${WIZ.step === WIZ_STEPS.length - 1 ? 'disabled' : ''} ${WIZ.step === WS('zone') && (!(P.zones || []).some(z => !z.prop) || (P.zones || []).some(z => z.prop)) ? 'style="opacity:.45" title="קודם סמן אזור (או אשר אזור מוצע)"' : ''}>הבא ◀</button>
    </div>`;
  document.body.appendChild(w);
  wizMaybePropose();
  /* חלון צף — נגרר מהכותרת והמיקום נשמר */
  const pos = store.wizPos;
  if (pos) {
    w.style.left = Math.max(0, Math.min(pos.x, window.innerWidth - 140)) + 'px';
    w.style.top = Math.max(0, Math.min(pos.y, window.innerHeight - 80)) + 'px';
  }
  w.querySelector('.wzhead').addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = w.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = ev => {
      const x = Math.max(-r.width + 140, Math.min(window.innerWidth - 140, ev.clientX - dx));
      const y = Math.max(0, Math.min(window.innerHeight - 60, ev.clientY - dy));
      w.style.left = x + 'px'; w.style.top = y + 'px';
      store.wizPos = { x, y };
    };
    const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); save(); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
    e.preventDefault();
  });
}

/* חדר לפי מידות מהאשף: רוחב × אורך במטרים → שרטוט מלבן במרכז, קנה מידה 1 מ׳ = 40px כשאין כיול, והאשף ממשיך לשלב האזורים */
function wizRoomByDims() {
  const ov = uiModal('<b style="font-size:14px">▭ חדר לפי מידות</b><p class="muted" style="font-size:12px;margin:6px 0">מלבן במידות שתזין; אחר כך אפשר לגרור פינות, להוסיף קירות ואובייקטים בכלי השרטוט.</p>' +
    '<div style="display:flex;gap:8px"><label style="flex:1;font-size:12px">רוחב (מ׳)<input id="wzRoomW" type="number" step="0.1" min="1" placeholder="12" style="width:100%"></label><label style="flex:1;font-size:12px">אורך (מ׳)<input id="wzRoomH" type="number" step="0.1" min="1" placeholder="8" style="width:100%"></label></div>' +
    '<div style="display:flex;gap:6px;margin-top:10px"><button class="primary" data-go style="flex:1">צור חדר ◀</button><button data-x>ביטול</button></div>');
  setTimeout(() => { const e = ov.querySelector('#wzRoomW'); if (e) e.focus(); }, 50);
  ov.querySelector('[data-x]').onclick = () => ov.remove();
  const go = () => {
    const w = parseFloat(ov.querySelector('#wzRoomW').value), h = parseFloat(ov.querySelector('#wzRoomH').value);
    if (!(w > 0.5) || !(h > 0.5)) { uiToast('הזן רוחב ואורך במטרים'); return; }
    ov.remove();
    if (!P.scale) { P.scale = 1 / 40; P.calSrc = 'manual'; }   /* בלי רקע: 1 מ׳ = 40px */
    P.calOk = 1;   /* המידות הוזנו במטרים — הכיול ידוע, אין שלב כיול */
    skRoomMake(w, h);
    if (!P.room) P.room = {};
    if (WIZ && WIZ.step <= WS('cal')) WIZ.step = wizAlignDone() ? WS('zone') : WS('align');
    const nz = WIZ ? wizZonesFromSketch(true) : 0;   /* החדר שצויר הוא מיד אזור — נשאר רק לבחור תכלית ומקורות */
    save(); render(); wizRender();
    uiToast(nz ? '⬜ חדר ' + w + '×' + h + ' מ׳ נוצר ומסומן כאזור — בחר שם, תכלית ומה מנגן בו' : '⬜ חדר ' + w + '×' + h + ' מ׳ — קנה המידה נקבע; ממשיכים לאזורים', 5000);
  };
  ov.querySelector('[data-go]').onclick = go;
  ov.querySelectorAll('input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') go(); });
}
window.wizRoomByDims = wizRoomByDims;
function wizStepHTML(s) {
  const z = wizZone(), k = WIZ_STEPS[s][0];
  if (k === 'align') return wizAlignHTML();
  if (k === 'src') return wizSrcStepHTML();
  if (k === 'plan') return `
    <h4>העלאת תכנית</h4>
    <p class="hint">גרור/בחר צילום או PDF-תמונה של התכנית. אפשר גם להמשיך עם התכנית הקיימת.</p>
    ${wizHasPlan() ? `<button class="sec done" onclick="wizNext()">✓ ${P.hasBg || P.hasPdf || P.bg ? 'יש תכנית בפרויקט' : 'יש שרטוט בפרויקט — הוא התכנית'} — אפשר להמשיך</button>` : ''}
    <input type="file" accept="image/*,application/pdf,.pdf,.dxf,.dwg" onchange="wizUploadBg(this)">
    <p class="hint" style="margin-top:8px">אין תכנית? אפשר לשרטט אותה כאן:</p>
    <button class="sec" onclick="wizRoomByDims()" title="חדר מלבני לפי רוחב ואורך במטרים — קנה המידה נקבע אוטומטית, ואפשר לעבור ישר לאזורים">▭ חדר לפי מידות — רוחב × אורך</button>
    <button class="sec" onclick="WIZ.open=false;wizRender();sketchStart()" title="קירות, דלתות ואובייקטים חופשיים על הקנבס (האשף נסגר בינתיים; ⚡ אשף מחזיר אותו)">✏️ שרטט תכנית — קירות ואובייקטים</button>
    <button class="sec" onclick="wizNewProject()">🗂 התחל פרויקט חדש נקי</button>`;
  if (k === 'cal') {
    /* אורי (1.12.2026): "החלק הזה באשף מאוד מבלבל — הזנתי את הקנה מידה ולחצתי המשך, ויש פה מלא כפתורים זמינים וכל מני מידע לא רלוונטי".
       שלב אחד, פעולה אחת: שדה קנה המידה ו"הבא". "הבא" מחיל את מה שהוקלד, מאשר את הכיול וממשיך (wizCalNext) —
       בלי "החל", בלי "כיול לא מאושר" ובלי כפתור אישור נפרד. כיול בשתי נקודות וחיתוך נשארים כפעולות משנה */
    const curW = P.scale ? P.bgW * P.scale : 0;
    const odd = curW && (curW < 4 || curW > 200);
    return `
    <h4>כיול קנה מידה</h4>
    ${typeof asWizScaleHTML === 'function' ? asWizScaleHTML() : ''}
    ${odd ? `<p class="hint" style="color:#c1121f;font-weight:700">⚠ לפי קנה המידה הזה רוחב התכנית ${curW.toFixed(1)} מ׳ — לא סביר. בדוק את המספר.</p>`
      : P.scale ? `<p class="hint" style="color:#0f6e56;font-weight:700">✓ רוחב התכנית: ${curW.toFixed(1)} מ׳ — לחץ ״הבא״</p>`
      : (WIZ.scaleWait ? '' : '<p class="hint">הקלד את קנה המידה שכתוב בתכנית ולחץ ״הבא״.</p>')}
    <div style="display:flex;gap:6px;margin-top:12px">
      <button class="sec" style="flex:1;margin:0" onclick="calMode={pts:[]};render()" title="לתכנית בלי קנה מידה כתוב: לחץ על 2 נקודות שהמרחק ביניהן ידוע — קיר, פתח או מידה מודפסת">📏 אין קנה מידה? מדוד 2 נקודות</button>
      <button class="sec" style="flex:1;margin:0" onclick="cropStart()" title="סמן את החלק הרלוונטי בתכנית">✂️ חתוך תכנית</button>
    </div>`;
  }
  if (k === 'zone') {
    const usages2 = typeof USAGES !== 'undefined' ? USAGES : [];
    const freeRooms = wizSketchRoomsFree();
    /* יש הצעה שמחכה לתשובה (או שהיא מחושבת עכשיו): קודם השאלה "להתחיל מזה?", בלי שאר הטופס מסביב */
    if (WIZ.ocrBusy || (P.zones || []).some(zz => zz.prop)) return `<h4>סימון אזור סאונד</h4>${wizFixHTML()}${wizPropHTML()}`;
    /* אורי (1.12.2026): "החלק הזה באשף עמוס ולא ברור — תסדר אותו טוב יותר, ושדה התכלית ועוצמת היעד הם חלק מאותו שדה".
       שלושה חלקים ברורים: (1) האזורים שסומנו; (2) כרטיס אחד לאזור הנבחר — שם, תכלית + עוצמה באותה שורה, מקורות;
       (3) הוספת אזור — שני כפתורים, והזיהוי האוטומטי / האימון מקופלים. בלי אזור עדיין — הציור הוא הפעולה הראשית */
    const has = (P.zones || []).length > 0, fill = !!window.__roomFill;
    const lbl = (t, req) => `<label style="font-size:12px;font-weight:700;display:block;margin:8px 0 3px">${t}${req ? ' <span style="color:#c1121f">(חובה)</span>' : ''}</label>`;
    const addRow = `<div style="display:flex;gap:6px;margin-bottom:7px">
      <button class="${has ? 'sec' : 'big'}" style="flex:1;margin:0" onclick="wizDrawZone()" title="ניקור נקודות סביב האזור על התכנית; לחיצה על הנקודה הראשונה סוגרת">➕ צייר אזור</button>
      <button class="${has ? 'sec' : 'big'}" style="flex:1;margin:0;${fill ? 'background:#ff8a00;color:#fff;font-weight:700;border-color:#ff8a00' : has ? '' : 'background:#534ab7'}" onclick="roomFillMode()" title="לחיצה בתוך חדר — האזור מתמלא עד הקירות">🪄 ${fill ? 'לחץ בתוך חדר… (סיום)' : 'מלא חדר בלחיצה'}</button></div>
    ${window.__roomFill ? `<div class="hint" style="margin:-2px 0 6px;line-height:1.6">${wizSketchOnly() ? 'בשרטוט: החדר הסגור שלחצת בתוכו הופך לאזור בגבולות הקירות.' : 'מבוסס על הקירות העבים בלבד (קווי מידה, ריהוט וטקסט לא עוצרים).'} לחיצה בתוך אזור קיים מחליפה אותו.<br>
      <b>המילוי ברח למקום פתוח?</b> צייר <b>קיר וירטואלי</b> איפה שהאזור צריך להיגמר — <b>Shift + גרירה</b> על התכנית, או <a href="#" onclick="window.__vwMode=!window.__vwMode;wizRender();return false" style="${window.__vwMode ? 'font-weight:800;color:#7b2cbf' : ''}">${window.__vwMode ? '✏ מצב קיר פעיל (לחץ לביטול)' : '✏ מצב קיר'}</a> — ואז לחץ שוב בתוך החדר.
      ${(P.virtWalls || []).length ? `<a href="#" onclick="vwUndo();return false">↶ בטל קיר אחרון</a> (${P.virtWalls.length})` : ''}</div>` : ''}`;
    const autoBtn = '<button class="sec" onclick="wizAutoPropose(true)">🧩 סמן לי אזורים אוטומטית והצג לאישור (בלי AI)</button>';
    const more = `<details ${WIZ.zoneMore ? 'open' : ''} ontoggle="WIZ.zoneMore=this.open" style="margin-top:4px"><summary style="cursor:pointer;font-size:12px;color:#6b6257;padding:5px 0">${has ? '🧩 זיהוי אזורים אוטומטי ואימון' : 'עוד דרכים לזהות אזורים'}</summary><div style="padding-top:6px">
      ${has ? autoBtn : ''}
      <button class="sec" onclick="wizOcrZones()" title="קורא את המילים שעל השרטוט (OCR מקומי, בלי AI), מסמן אזורים מוצעים לפי הקירות והכיתובים — ואתה מאשר כל אחד">🔤 קרא את הכיתובים ומצא אזורים (OCR)</button>
      <button class="sec" onclick="ptPartition()" title="חלוקה אוטומטית של החלל לאזורים לפי הקירות והכיתובים (אחרי קריאת הכיתובים)">🧩 חלק את כל החלל לאזורים</button>
      <button class="sec" onclick="autoZonesAI()" style="font-size:11px">🤖 זיהוי בעזרת AI בתשלום (צורך טוקנים)</button>
      ${typeof ztCur === 'function' && (P.hasBg || P.bg) && (P.zones || []).length ? (() => { const ex = ztCur(), dirty = typeof ztDirty === 'function' && ztDirty(); return `<button class="sec" style="${dirty ? 'background:#c9502e;color:#fff;font-weight:800;border-color:#c9502e' : ex ? 'color:#0f6e56' : ''}" onclick="ztSave()" title="החלוקה שעל המסך נשמרת כדוגמה לאימון הזיהוי האוטומטי">${ex ? (dirty ? '🎓 עדכן אימון — החלוקה השתנתה מאז השמירה' : '✓ נשמר לאימון · לחץ לעדכון') : '🎓 שמור חלוקה זו לאימון'}</button>`; })() : ''}
    </div></details>`;
    if (!z) return `
    <h4>סימון אזור סאונד</h4>${wizFixHTML()}
    <p class="hint" style="margin-bottom:7px">סמן את האזור הראשון על התכנית:</p>
    ${freeRooms.length ? `<button class="big" style="background:#0f6e56" onclick="wizZonesFromSketch()" title="כל חדר סגור בשרטוט שעדיין אין עליו אזור הופך לאזור בגבולות הקירות">⬜ ${freeRooms.length === 1 ? 'החדר המשורטט → אזור בלחיצה אחת' : freeRooms.length + ' חדרים משורטטים → אזורים בלחיצה אחת'}</button>` : ''}
    <input id="wizZName" placeholder="שם האזור (למשל: מסעדה / רחבה)">
    ${addRow}
    ${autoBtn}
    ${wizPropHTML()}
    ${more}`;
    const customUse = z.usage && !usages2.includes(z.usage);
    return `
    <h4>סימון אזור סאונד</h4>${wizFixHTML()}
    ${freeRooms.length ? `<button class="big" style="background:#0f6e56" onclick="wizZonesFromSketch()" title="כל חדר סגור בשרטוט שעדיין אין עליו אזור הופך לאזור בגבולות הקירות">⬜ ${freeRooms.length === 1 ? 'החדר המשורטט → אזור בלחיצה אחת' : freeRooms.length + ' חדרים משורטטים → אזורים בלחיצה אחת'}</button>` : ''}
    ${(P.zones || []).map(zz => `<button class="sec ${zz.id === (WIZ.zid || (P.zones[0] || {}).id) ? 'done' : ''}" style="border-inline-start:6px solid ${zColor(zz)}" onclick="WIZ.zid='${zz.id}';selZone='${zz.id}';render();wizRender()">🗺 ${esc(zz.name)} · ${zoneAreaM(zz).toFixed(0)} מ"ר${zz.usage ? ' · ' + esc(zz.usage) : ''}${typeof zoneSPL === 'function' && zoneSPL(zz) ? ' · ' + zoneSPL(zz) + 'dB' : ''}</button>`).join('')}
    <div style="background:#faf8f4;border:1px solid #e3ded3;border-inline-start:5px solid ${zColor(z)};border-radius:10px;padding:4px 10px 8px;margin:2px 0 4px">
      ${lbl('✏ שם האזור')}
      <input id="wizZName" style="margin:0" value="${esc(z.name)}" placeholder="שם האזור (למשל: מסעדה / רחבה)" onchange="zoneRename('${z.id}',this.value)" onkeydown="if(event.key==='Enter'){this.blur()}" title="השם מתעדכן ברשימה, בתווית שעל התכנית, בהצעה ובארון הריכוז">
      ${lbl('🎯 תכלית ועוצמת יעד', true)}
      <div style="display:flex;gap:6px;align-items:center">
        <select id="wizUse" style="flex:1;width:auto;min-width:0;margin:0;${z.usage ? '' : 'border:1.5px solid #c1121f'}" onchange="setZoneField('${z.id}','usage',this.value);wizRender()">
          <option value="">— מה עושים באזור? —</option>
          ${usages2.map(u => `<option ${z.usage === u ? 'selected' : ''} value="${u}">${u}</option>`).join('')}
          <option value="אחר" ${customUse ? 'selected' : ''}>אחר…</option>
        </select>
        <input type="number" min="60" max="130" step="1" style="width:68px;flex:none;margin:0;text-align:center;font-weight:700" value="${typeof zoneSPL === 'function' && zoneSPL(z) ? zoneSPL(z) : ''}" placeholder="dB" title="עוצמת היעד מוצעת לפי התכלית — אפשר לשנות" onchange="setZoneField('${z.id}','spl',+this.value||0);wizRender()">
        <span style="font-size:12px;color:#6b6257;flex:none">dB</span>
      </div>
      ${customUse ? `<input style="margin:6px 0 0" value="${esc(z.usage === 'אחר' ? '' : z.usage)}" placeholder="תאר מה עושים באזור (למשל: אולם אירועים)" onchange="setZoneField('${z.id}','usage',this.value.trim()||'אחר');wizRender()">` : ''}
      ${lbl('🎚 מה מנגן באזור?', true)}
      ${(() => { const others = wizSrcZones(z); if (!others.length) return ''; wizSyncSources(z); const from = wizSharedFrom(z); const lbl = k => (SOURCES.find(s => s[0] === k) || [k, k])[1].replace(/^\S+\s/, '');
      return `<div style="display:flex;flex-direction:column;gap:4px;margin-bottom:6px">
        ${others.map(o => `<button class="sec" style="margin:0;text-align:right;${from === o ? 'background:#efecfd;border-color:#6c5ce7;color:#4b3fb8;font-weight:700' : ''}" onclick="wizSrcShare('${z.id}','${o.id}')">${from === o ? '◉' : '○'} 🔗 אותם מקורות כמו "${esc(o.name)}" — ${esc((o.sources || []).map(lbl).join(', '))}</button>`).join('')}
        <button class="sec" style="margin:0;text-align:right;${!from ? 'background:#eef7f1;border-color:#0f6e56;color:#0f6e56;font-weight:700' : ''}" onclick="wizSrcShare('${z.id}','')">${!from ? '◉' : '○'} 🎛 מקורות משלו לאזור הזה</button>
        ${from ? `<p class="hint" style="margin:0 0 2px">לכל מקור בנפרד: 🔗 <b>משותף</b> = אותו מוקד ואותה כניסה כמו ב"${esc(from.name)}" · ✓ <b>נפרד</b> = מופע משלו ל"${esc(z.name)}" (מוקד וכניסה נוספים) · לחיצה מסובבת</p>` : ''}
      </div>`; })()}
      ${(() => {
      const from = wizSharedFrom(z), sh = from ? (from.sources || []) : [];
      const chip = ([k, l]) => { const st = wizSrcState(z, k), inOrigin = sh.includes(k); return `<button class="sec" title="${from && inOrigin ? 'לחיצה: משותף → נפרד לאזור → כבוי' : ''}" style="width:auto;flex:0 0 auto;margin:0;padding:5px 9px;font-size:11.5px;${st === 'shared' ? 'background:#efecfd;border-color:#c9c0f5;color:#4b3fb8;font-weight:700' : st === 'own' ? 'background:#eef7f1;border-color:#0f6e56;color:#0f6e56;font-weight:700' : ''}" onclick="wizSrcToggle('${z.id}','${k}')">${st === 'shared' ? '🔗 משותף · ' : st === 'own' ? (from && inOrigin ? '✓ נפרד · ' : '✓ ') : ''}${l}</button>`; };
      return `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px">${SOURCES.map(chip).join('')}</div>${wizSourcePlacesHTML(z)}`; })()}
      ${(() => { const nd = sourceNeeds(z); return nd.length ? `<p class="hint" style="margin:-2px 0 8px;color:#0f6e56">נדרש בארון: ${esc(nd.join(' · '))}</p>` : ''; })()}
    </div>
    ${lbl('אזור נוסף')}
    ${addRow}
    ${wizPropHTML()}
    ${more}`;
  }
  if (k === 'sys') {
    if (!z) return '<p class="hint">קודם סמן אזור בשלב הקודם.</p>';
    const usages = typeof USAGES !== 'undefined' ? USAGES : [];
    return `
    <h4>מערכת לאזור "${esc(z.name)}"</h4>
    ${(P.zones || []).length > 1 ? (P.zones || []).map(zz => `<button class="sec ${zz.id === z.id ? 'done' : ''}" style="${zz.id === z.id ? 'font-weight:800' : ''}" onclick="WIZ.zid='${zz.id}';selZone='${zz.id}';render();wizRender()">${zz._built ? '✓' : '○'} ${esc(zz.name)}${zz.usage ? ' · ' + esc(zz.usage) : ''}${zz._built ? ' — נבנה' : ''}</button>`).join('') : ''}
    <select onchange="setZoneField('${z.id}','usage',this.value)">
      <option value="">— תכלית / עוצמה —</option>
      ${usages.map(u => `<option ${z.usage === u ? 'selected' : ''}>${u}</option>`).join('')}
    </select>
    <button class="big" style="background:#1f6feb" onclick="wizAiBuild('${z.id}')" title="Claude בוחר מהקטלוג (במלאי) רמקול וסאב לאזור לפי התכלית, השטח וכללי הבית; אחרי אישור — בנייה מלאה: הצבה, מגברים לפי הכלל, ארון, עמדה וחיווט">🤖 בנה לי מערכת עם AI — כמויות, מגברים, ארון, חיווט</button>
    <button class="big" style="background:#534ab7" onclick="zoneSpkPicker('${z.id}')">🎛 בחר מערכת — הצעות לפי מותג · קיטים · מוצרים</button>
    <input id="wizKitQ" placeholder="🔍 או חפש ישר קיט / רמקול…" oninput="wizKitSearch(this.value)">
    <div id="wizKitRes" style="max-height:150px;overflow-y:auto"></div>
    ${z._spk ? `<div style="display:flex;gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap"><span class="hint" style="flex:1;margin:0">🔊 ${esc(z._spk.slice(0, 42))}</span>${(() => { const on = k => !!(pinMode && pinMode.iid && (zoneSpkItem(z, k, false) || {}).iid === pinMode.iid); const a = on(false), b = on(true);
      return `<button class="sec" style="width:auto;flex:0 0 auto;margin:0;padding:5px 10px;font-size:11.5px;${a ? 'background:#ff8a50;border-color:#c9502e;color:#1a1e28' : 'background:#fdf0e8;border-color:#c9502e;color:#9a3412'};font-weight:700" onclick="wizPinSpk('${z.id}', false)" title="${a ? 'לחיצה מבטלת את מצב הנקירה (גם Esc)' : 'נקירה ידנית: כל לחיצה על התכנית מציבה רמקול כזה ומוסיפה 1 להצעה · Esc מסיים'}">${a ? '⏹ סיים נקירה' : '📍 נקר רמקול על התכנית'}</button>${z._sub ? `<button class="sec" style="width:auto;flex:0 0 auto;margin:0;padding:5px 10px;font-size:11.5px;${b ? 'background:#ff8a50;border-color:#c9502e;color:#1a1e28;font-weight:700' : ''}" onclick="wizPinSpk('${z.id}', true)" title="${b ? 'לחיצה מבטלת' : 'כל לחיצה מציבה סאב ומוסיפה 1 להצעה'}">${b ? '⏹ סיים' : '📍 סאב'}</button>` : ''}`; })()}</div>` : '<p class="hint" style="margin-top:4px">לא נבחר רמקול — ״בנה מערכת שלמה״ יפתח את הבורר</p>'}
    ${typeof erpQuotesDialog === 'function' && erpPullAllowed() ? `<button class="sec" style="background:#eef7f1;border-color:#0f6e56;color:#0f6e56;font-weight:700" onclick="erpQuotesDialog()" title="הפריטים של הצעה קיימת ב-ERP נכנסים להצעה בפרויקט — ומשם מציבים אותם על התכנית">🧾 משוך הצעת מחיר מה-ERP — פריטים להצבה בתכנית</button>` : ''}
    <button class="big" onclick="wizBuildAll()">${z._built ? '🔌 המשך — טבלת החיווט (המערכת כבר בנויה)' : '🚀 בנה מערכת שלמה — רמקולים, מגברים, ארון, עמדה וחיווט'}</button>
    ${z._built ? `<button class="sec" onclick="wizBuildAll(true)">🔄 בנה מחדש מאפס — מחליף את המערכת הקיימת</button>` : ''}
    ${z._built ? wizPlacementsHTML(z) : ''}`;
  }
  if (k === 'wire') {
    const zs = (P.zones || []).filter(zz => zz._built || wizWireStat(zz).tot);
    const allOk = zs.length && zs.every(zz => { const w2 = wizWireStat(zz); return !w2.tot || w2.fed >= w2.tot; });
    return `
    <h4>חיווט — אישור הניתוב לכל אזור</h4>
    <p class="hint">לכל אזור: טבלת הניתוב מציגה ערוצים, אום, יחס הספק, דיליי ו-Bridge. אשר "חבר" בכל אזור — ורק אז ממשיכים לקיט ההתקנה.</p>
    ${zs.map(zz => { const w2 = wizWireStat(zz); const ok = w2.tot && w2.fed >= w2.tot;
      return `<button class="sec ${ok ? 'done' : ''}" onclick="wizEnsureMic('${zz.id}');window.__patchDone=wizWireStepDone;smartWire('${zz.id}')">${ok ? '✓' : '🔌'} ${esc(zz.name)} — ${w2.fed}/${w2.tot} רמקולים מחווטים${ok ? '' : ' · פתח לאישור'}</button>`; }).join('') || '<p class="hint">אין עדיין אזורים בנויים — חזור לשלב המערכת.</p>'}
    ${wizRackCabHTML()}
    ${allOk ? '<button class="big" style="background:#0f6e56" onclick="WIZ.step=WS(\'kit\');wizRender()">✓ הכל מחווט — המשך לקיט ההתקנה</button>' : ''}`;
  }
  if (k === 'kit') {
    const kits = installKitList();
    return `
    <h4>קיט התקנה לפרויקט</h4>
    <p class="hint">קיטי התשתית שסוגרים את הפרויקט — עמדה, ארון, מולטי, פנלים ומחברים. הכמויות ניתנות לעריכה לפני ההוספה.</p>
    ${kits.map(x => `<button class="sec" onclick="P._instKit=1;save();zoneKitConfirm('${jsq((z || {}).name || '')}',${x.i});wizRender()">🧰 ${esc((x.k.name + (kitStdDiff(x.k) ? ' — ' + kitStdName(x.k) : '')).slice(0, 70))} · ${(x.k.items || []).length} פריטים</button>`).join('') || '<p class="hint">אין קיטי התקנה בקטלוג</p>'}
    ${P._instKit ? '<button class="sec done" onclick="WIZ.step=WS(\'src\');wizRender()">✓ נבחר קיט התקנה — המשך לחיווט המקורות וגב הארון</button>' : ''}
    <button class="sec" onclick="P._instKit=1;save();WIZ.step=WS('src');wizRender()">◀ המשך ללא קיט התקנה</button>
    <button class="big" onclick="installManager()">🔧 טבלת התקנה ותמחור (זמנים ומחירים)</button>`;
  }
  if (k === 'gap') return `
    <h4>האם שכחתי משהו?</h4>
    <p class="hint">סריקה אוטומטית של התכנית מול ההצעה: חיווט, גלילי כבל, מחברים, תושבות, פס שקעים, שורת התקנה ומק"טים. כל ממצא — או שמתקנים אותו בלחיצה, או מסמנים ✓ "לקחתי בחשבון" וממשיכים.</p>
    <button class="big" onclick="projGapCheck();setTimeout(wizRender,300)">🤔 הרץ בדיקת שלמות</button>
    ${P._gapOk ? '<button class="sec done">✓ אין ממצאים פתוחים — אפשר להמשיך להצעה</button>' : ''}`;
  if (k === 'offer') {
    const rows = impItems.filter(it => it.on !== false);
    const total = rows.reduce((s2, it) => s2 + (+it.price || 0) * (+it.qty || 0), 0);
    const noKey = rows.filter(it => !it.key).length;
    const cablesNoRef = P.cables.filter(c => !c.stockRef && c.inst !== 'exist' && !c.internal && +c.len > 0).length;
    return `
    <h4>הצעת מחיר מלאה</h4>
    <div class="kpi"><div><b>${rows.length}</b><small>שורות</small></div><div><b>₪${Math.round(total).toLocaleString()}</b><small>לפני מע"מ</small></div><div><b>${P.cables.length}</b><small>כבלים</small></div></div>
    ${cablesNoRef ? `<button class="big" onclick="wizFillCables()">🧵 השלם פריטי כבלים (${cablesNoRef} קווים ללא מוצר)</button>` : '<button class="sec done">✓ כל הכבלים משויכים למוצרים</button>'}
    ${noKey ? `<button class="sec" style="border-color:#c1121f;color:#c1121f" onclick="dockOpen=true;dockMin=false;document.body.classList.add('wzdock');renderImp()">⚠ ${noKey} שורות בלי מק"ט — לא ייכנסו להצעה, לחץ להשלמה</button>` : ''}
    <div style="background:#f7f5f0;border-radius:9px;padding:7px 9px;font-size:11.5px;margin-bottom:7px">
      ${P.accountKey ? '👤 לקוח: <b>' + esc(P.accountName || '') + '</b> · ' + esc(P.accountKey) : '👤 טרם נבחר לקוח'} <button onclick="erpPickAccount()" style="padding:1px 9px;font-size:11px;border-radius:10px;margin-inline-start:4px" title="חיפוש בלקוחות ה-ERP — הלקוח נשמר על הפרויקט">${P.accountKey ? '↔ החלף לקוח' : '➕ בחר לקוח'}</button><br>
      ${P.erpProjId ? '📂 פרויקט ERP: <b>' + esc(P.erpProjName || '') + '</b>' : '📂 עוד בלי פרויקט ERP — בשליחה: פרויקט קיים, פרויקט חדש או ללקוח בלבד'}
      ${P.erpOfferCode ? '<br>✅ נשלחה כבר: <b>' + esc(P.erpOfferCode) + '</b>' : ''}
    </div>
    <button class="sec" onclick="document.body.classList.toggle('wzdock');dockOpen=true;dockMin=false;renderImp()">🧾 הצג/הסתר את ההצעה המלאה</button>
    <button class="sec" style="background:#f3ede2;border-color:#e0cfae;color:#8a5a12;font-weight:700" onclick="exportReportPart('all')" title="הדוח המלא — אותו דוח כמו בתפריט ייצוא: ללקוח, לחשמלאי ולמתקין, עם תפריט בכריכה">🔧 דוח הכנות, תשתיות ותכנית פרויקט — לחשמלאים ולמתקינים</button>
    <button class="big" style="background:#0f6e56" onclick="sendOffer()">📤 ${P.erpOfferCode ? 'שלח הצעה נוספת ל-ERP' : 'שלח הצעה ל-ERP'}</button>`;
  }
  return `
    <h4>דוחות</h4>
    <p class="hint">הדוח מחולק לשלושה חלקים, כל אחד נפתח בתצוגה מקדימה עם הדפסה / הורדת PDF. בתצוגה אפשר לעבור בין החלקים, לסדר מקטעים (🧩) ולייצא כל חלק בנפרד.</p>
    <button class="big" style="background:#0f6e56" onclick="exportReportPart('cust')">🏠 תכנית והדמיה ללקוח</button>
    <button class="big" style="background:#b7791f" onclick="exportReportPart('elec')">⚡ תכנית הדרכה לחשמלאי</button>
    <button class="big" style="background:#534ab7" onclick="exportReportPart('inst')">🔧 תכנית הדרכה למתקין</button>
    <button class="sec" onclick="exportReportPart('all')">📑 הדוח המלא — כל החלקים</button>`;
}

/* ---- 📐 שלב יישור התכניות (קומות / מבנים / שרטוטים נוספים) ---- */
function wizAlignHTML() {
  const shs = P.sheets || [], cur = typeof curSheet === 'function' ? curSheet(P) : null;
  if (shs.length < 2) return `
    <h4>יישור תכניות</h4>
    <p class="hint">בפרויקט תכנית אחת — אין מה ליישר. יש קומה נוספת, מבנה נוסף או שרטוט נוסף? הוסף אותו עכשיו, ואז מיישרים אותם זה מול זה (מיקום ומפלס) כדי שהתשתית ביניהם תחושב נכון.</p>
    <button class="sec" onclick="sheetAdd()">＋ הוסף תכנית — קומה / מבנה / שרטוט נוסף</button>
    <button class="sec done" onclick="wizNext()">✓ תכנית אחת — המשך לסימון אזור</button>`;
  const noOrg = shs.filter(sh => !sh.org), ref = noOrg.length === 1 ? noOrg[0] : null;
  const rows = shs.map(sh => { const al = !!sh.org, cal = !!sh.scale;
    return `<div style="border:1px solid ${sh === cur ? '#1a1e28' : '#e6e1d6'};border-radius:9px;padding:6px 9px;margin-bottom:5px;font-size:12px;line-height:1.6">
      <b>${esc(sh.name)}</b>${sh === cur ? ' <span class="muted">(הנוכחית)</span>' : ''}<br>
      ${cal ? '<span style="color:#0f6e56">✓ מכוילת</span>' : '<span style="color:#c1121f">✗ לא מכוילת</span>'} · מפלס <b>${sh.level ?? '—'}</b> מ׳ · ${sh === ref ? '<span style="color:#0f6e56">✓ נקודת הייחוס</span> <span class="muted">(לא הוזזה — השאר מיושרות אליה)</span>' : al ? '<span style="color:#0f6e56">✓ מיושרת</span>' + (sh.alignBy ? ' <span class="muted">(' + esc(sh.alignBy.slice(0, 40)) + ')</span>' : '') : '<span style="color:#c96a13">⏳ לא מיושרת</span>'}
      ${!cal ? `<button class="sec" style="margin:4px 0 0" onclick="sheetGo('${sh.id}');WIZ.step=WS('cal');wizRender()">📏 עבור לתכנית הזו וכייל אותה</button>` : ''}</div>`; }).join('');
  const uncal = shs.filter(sh => !sh.scale).length, done = wizAlignDone();
  return `
    <h4>יישור התכניות — מיקום, מפלס וקנה מידה</h4>
    <p class="hint">בפרויקט ${shs.length} תכניות. מיישרים אותן זו מול זו כדי שאורך התשתית בין קומות ומבנים יחושב נכון: איפה כל תכנית נמצאת ביחס לאחרות, באיזה מפלס, ובאותו קנה מידה.</p>
    ${rows}
    ${uncal ? '<p class="hint" style="color:#c1121f">' + uncal + ' תכניות לא מכוילות — אי אפשר ליישר תכנית בלי קנה מידה.</p>' : ''}
    <button class="big" style="background:#534ab7" onclick="sheetsView3D()">📐 יישור 3D — גרירה, מפלס, סיבוב, קנה מידה, אובייקט משותף וכיתובים זהים</button>
    ${shs.filter(sh => sh !== cur && sh.scale && cur && cur.scale).map(sh => `<button class="sec" onclick="sheetAlignSide('${sh.id}')">↔ "${esc(sh.name)}" לצד "${esc(cur.name)}" — מבט מלמעלה, גרירה ומתיחת קו</button>`).join('')}
    <button class="sec" onclick="sheetAdd()">＋ הוסף תכנית נוספת</button>
    ${done ? '<button class="big" style="background:#0f6e56" onclick="P._alignOk=1;save();wizNext()">✓ התכניות מיושרות — המשך לסימון אזור</button>' : '<button class="sec" onclick="P._alignOk=1;save();wizNext()">המשך בלי ליישר (אורכי התשתית בין התכניות לא יהיו מדויקים)</button>'}`;
}
/* ---- 🎚 שלב מקורות וגב הארון — אחרי קיט ההתקנה, כי הוא מביא את הקופסאות/הפנלים/המחברים שאליהם מחווטים ---- */
function wizSrcStepHTML() {
  const zs = (P.zones || []).filter(zz => !zz.prop), racks = (P.nodes || []).filter(n => n.kind === 'rack' && !n.proxy);
  const nSrc = typeof srcUnwired === 'function' ? srcUnwired() : 0, nRk = wizRackUnwired();
  if (!racks.length) return `
    <h4>מקורות וגב הארון</h4>
    <p class="hint">אין עדיין ארון בתכנית — חזור לשלב המערכת ובנה את המערכת (ארון, עמדה / קופסת במה).</p>
    <button class="sec" onclick="WIZ.step=WS('sys');wizRender()">◀ חזרה לשלב המערכת</button>`;
  return `
    <h4>חיווט מקורות וגב הארון</h4>
    <p class="hint">אחרי שקיט ההתקנה הביא את הקופסאות, הפנלים והמחברים: מחברים את מקורות הנגינה (עמדת DJ, קופסת במה, פנלים, סטרימר) אל כניסות הפרוססור / המיקסר, ומוודאים שכל כבל שמגיע לארון מחובר למחבר של מכשיר.</p>
    <div class="kpi"><div title="${esc((typeof srcUnwiredNames === 'function' ? srcUnwiredNames() : []).join(' · '))}"><b style="color:${nSrc ? '#c1121f' : '#0f6e56'}">${nSrc}</b><small>מקורות בלי כניסה</small></div><div><b style="color:${nRk ? '#c96a13' : '#0f6e56'}">${nRk}</b><small>כבלים לא מחווטים בארון</small></div></div>
    ${nSrc ? `<p class="hint" style="color:#c1121f">בלי כניסה בארון: ${esc((typeof srcUnwiredNames === 'function' ? srcUnwiredNames() : []).join(' · '))} — פתח את ניתוב המקורות של האזור וגרור אותם לכניסה (IN / AES67)</p>` : ''}
    ${!P._instKit ? '<p class="hint" style="color:#c96a13">עוד לא נבחר קיט התקנה — בלי הקיט חסרים הקופסאות והפנלים שאליהם מחווטים. <a href="#" onclick="WIZ.step=WS(\'kit\');wizRender();return false">חזרה לקיט ההתקנה</a></p>' : ''}
    ${zs.map(zz => `<button class="sec" onclick="openSrcWire('${zz.id}')">🎚 ${esc(zz.name)} — ניתוב מקורות אל הכניסות</button>`).join('')}
    ${racks.map(rk => { const k2 = (P.cables || []).filter(c => (c.from === rk.id || c.to === rk.id) && rackCabUnwired(rk, c)).length; return `<button class="sec ${k2 ? '' : 'done'}" onclick="byId('${rk.id}').rear=true;byId('${rk.id}').min=false;render();rackFocus('${rk.id}')">${k2 ? '🔌' : '✓'} גב הארון "${esc(rk.name.slice(0, 26))}"${k2 ? ' — ' + k2 + ' כבלים מחכים לחיבור' : ' — הכול מחובר'}</button>`; }).join('')}
    ${!nSrc && !nRk ? '<button class="big" style="background:#0f6e56" onclick="P._srcOk=1;save();wizNext()">✓ המקורות והארון מחווטים — המשך לבדיקת השלמות</button>' : '<button class="sec" onclick="P._srcOk=1;save();wizNext()">המשך בכל זאת — אשלים אחר כך (בדיקת השלמות תזכיר)</button>'}`;
}
/* ---- פעולות האשף ---- */
/* מקורות משותפים בין אזורים: אזור יכול לשאוב את המקורות של אזור אחר (_srcShare)
   ולהוסיף מקורות מקומיים משלו (_srcLocal). z.sources נשאר הרשימה האפקטיבית —
   כך שכל שאר האפליקציה (תכלית, פרוססור, בדיקות) ממשיכה לעבוד בלי לדעת על השיתוף. */
/* לכל מקור שנבחר: איפה הוא יושב (בארון / על התכנית) — בחירה חופשית, ומיקום אם על התכנית */
function wizSourcePlacesHTML(z) {
  const own = wizOwnSources(z), from = wizSharedFrom(z);
  if (!own.length && !from) return '';
  const seg = (k, loc) => { const cur = srcLocOf(z, k); const on = v => cur === v; return `<span style="display:inline-flex;border:1px solid #d8d2c6;border-radius:7px;overflow:hidden;flex:none">
      <button style="margin:0;border:none;border-radius:0;padding:3px 8px;font-size:11px;${on('rack') ? 'background:#6b6257;color:#fff;font-weight:700' : 'background:#fff;color:#6b6257'}" onclick="wizSrcSetLoc('${z.id}','${k}','rack')">🗄 בארון</button>
      <button style="margin:0;border:none;border-radius:0;padding:3px 8px;font-size:11px;${on('plan') ? 'background:#c96a13;color:#fff;font-weight:700' : 'background:#fff;color:#8a5a12'}" onclick="wizSrcSetLoc('${z.id}','${k}','plan')">📍 על התכנית</button></span>`; };
  let h = `<div style="background:#f7f5f0;border-radius:9px;padding:6px 8px;margin:4px 0 6px">
    <div style="font-size:11px;font-weight:700;color:#6b6257;margin-bottom:4px">איפה יושב כל מקור? בארון = פאץ׳ פנימי · על התכנית = מוקד שממקמים סופית${own.some(k => STEREO_SRC[k]) ? ' · סטריאו = 2 כניסות (L/R)' : ''}</div>`;
  own.forEach(k => {
    const sp = SRC_NODE[k], node = sp && z[sp.f] && byId(z[sp.f]);
    h += `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:3px 0;border-top:1px solid #ece7dd">
      <span style="flex:1;font-size:12px;font-weight:700">${SRC_LBL[k] || k}${STEREO_SRC[k] ? ' <small style="font-weight:400;color:#8a8377">L/R</small>' : ''}</span>${seg(k)}</div>`;
    if (srcLocOf(z, k) === 'plan') h += wizSrcPlaceRow(z, k);
  });
  if (from) { const shPlan = (z._srcShared || []).filter(k => srcLocOf(from, k) === 'plan'); if (shPlan.length) h += `<p class="hint" style="margin:5px 0 0;color:#4b3fb8">🔗 המוקדים של ${esc(shPlan.map(k => SRC_LBL[k] || k).join(' · '))} נמצאים ב"${esc(from.name)}"</p>`; }
  return h + '</div>';
}
function wizSrcSetLoc(zid, k, loc) {
  const z = (P.zones || []).find(x => x.id === zid); if (!z) return;
  z._srcLoc = z._srcLoc || {}; z._srcLoc[k] = loc;
  wizPlaceSources(z); save(); render(); wizRender();
}
/* הסרת המוקד של מקור שבוטל — רק אם אין עליו כבלים */
function wizUnplaceSource(z, k) {
  const sp = SRC_NODE[k]; if (!sp) return;
  const n = z[sp.f] && byId(z[sp.f]); if (!n) { delete z[sp.f]; return; }
  if (P.cables.some(c => c.from === n.id || c.to === n.id)) { uiToast('המוקד "' + n.name.slice(0, 24) + '" מחובר בכבלים — נשאר על התכנית, מחק ידנית אם צריך'); return; }
  P.nodes = P.nodes.filter(x => x !== n); delete z[sp.f];
}
function wizSrcZones(z) { return (P.zones || []).filter(x => x !== z && (x.sources || []).length && !x._srcShare); }
function wizSharedFrom(z) { return z && z._srcShare ? (P.zones || []).find(x => x.id === z._srcShare) : null; }
function wizOwnSources(z) { return z._srcShare ? (z._srcLocal || []) : (z.sources || []); }
function wizSyncSources(z) {
  const from = wizSharedFrom(z);
  if (!from) { if (z._srcShare) { z._srcShare = undefined; z._srcShared = undefined; } return; }
  /* אזור ששותף לפני שהיה שיתוף לכל מקור — הכול משותף חוץ ממה שכבר היה מקומי */
  if (z._srcShared === undefined) z._srcShared = (from.sources || []).filter(k => !(z._srcLocal || []).includes(k));
  /* משותף = רק מה שעדיין קיים באזור המקור; מקומי = מופע נפרד של האזור הזה */
  z._srcShared = (z._srcShared || []).filter(k => (from.sources || []).includes(k));
  z._srcLocal = (z._srcLocal || []).filter(k => !z._srcShared.includes(k));
  z.sources = [...new Set([...z._srcShared, ...z._srcLocal])];
}
function wizSrcShare(zid, fromZid) {
  const z = (P.zones || []).find(x => x.id === zid); if (!z) return;
  if (fromZid) {
    const from = (P.zones || []).find(x => x.id === fromZid);
    if (!from || !(from.sources || []).length) { uiToast('לאזור המקור אין מקורות מוגדרים'); return; }
    /* ברירת מחדל: הכול משותף — ואז לכל מקור בנפרד אפשר לעבור ל"נפרד לאזור" */
    z._srcShare = fromZid; z._srcShared = (from.sources || []).slice();
    z._srcLocal = (z._srcLocal || z.sources || []).filter(k => !z._srcShared.includes(k));
    wizSyncSources(z);
  } else {
    z.sources = (z.sources || []).slice(); z._srcShare = undefined; z._srcShared = undefined; z._srcLocal = undefined;
  }
  wizPlaceSources(z); save(); render(); wizRender();
}
/* מצב מקור באזור ששואב מאזור אחר: 'shared' 🔗 · 'own' ✓ מופע נפרד · '' כבוי */
function wizSrcState(z, k) {
  if (!wizSharedFrom(z)) return (z.sources || []).includes(k) ? 'own' : '';
  if ((z._srcShared || []).includes(k)) return 'shared';
  return (z._srcLocal || []).includes(k) ? 'own' : '';
}
function wizSrcToggle(zid, k) {
  const z = (P.zones || []).find(x => x.id === zid); if (!z) return;
  const from = wizSharedFrom(z);
  if (from) {
    const st = wizSrcState(z, k), inOrigin = (from.sources || []).includes(k);
    z._srcShared = z._srcShared || []; z._srcLocal = z._srcLocal || [];
    /* מקור שקיים באזור המקור מסתובב: משותף → נפרד לאזור → כבוי → משותף */
    if (st === 'shared') { z._srcShared = z._srcShared.filter(x => x !== k); z._srcLocal.push(k); uiToast((SRC_LBL[k] || k) + ' — מופע נפרד ל"' + z.name + '": מוקד/כניסה משלו'); }
    else if (st === 'own') { z._srcLocal = z._srcLocal.filter(x => x !== k); wizUnplaceSource(z, k); if (inOrigin) uiToast((SRC_LBL[k] || k) + ' — כבוי באזור הזה · לחיצה נוספת = משותף עם "' + from.name + '"'); }
    else if (inOrigin) { z._srcShared.push(k); }
    else z._srcLocal.push(k);
    wizSyncSources(z); wizPlaceSources(z); save(); render(); wizRender(); return;
  }
  z.sources = z.sources || [];
  const i = z.sources.indexOf(k);
  if (i >= 0) { z.sources.splice(i, 1); wizUnplaceSource(z, k); } else z.sources.push(k);
  /* אזורים שמשתפים מהאזור הזה מתעדכנים איתו */
  (P.zones || []).forEach(x => { if (x._srcShare === z.id) wizSyncSources(x); });
  /* מקור שעל התכנית מוצב מיד — כדי שאפשר יהיה למקם אותו סופית */
  wizPlaceSources(z);
  save(); render(); wizRender();
}
/* "הבא" בשלב הכיול = החלה + אישור: מה שהוקלד בשדה מוחל (אם הוקלד משהו חדש, או שאין עדיין כיול), הכיול מאושר וממשיכים.
   מחזיר false כשאין עם מה להמשיך. כיול ידני קיים לא נדרס אלא אם המשתמש הקליד מספר בעצמו */
function wizCalNext() {
  const q = id => document.querySelector('#wiz #' + id);
  const n = +((q('asRatioIn') || {}).value), r = P.autoScale || {};
  let mm = r.pageMm ? r.pageMm[0] : null;
  if (!mm) { const sel = q('asSheetSel'), inp = q('asSheetMm'); mm = sel && +sel.value > 0 ? +sel.value : +((inp || {}).value); }
  const typed = WIZ.ratioTyped != null || WIZ.sheetTouched;
  if (n > 0 && (typed || !P.scale)) {
    if (!(mm > 0)) { uiToast('בחר גיליון או הקלד את רוחב הדף במ״מ'); return false; }
    WIZ.ratioTyped = null; WIZ.sheetTouched = false;
    asApplyRatioN(n, mm, 'user', true);
  }
  if (!P.scale) { uiToast('📏 הקלד את קנה המידה (למשל 50), או מדוד 2 נקודות על התכנית'); const el = q('asRatioIn'); if (el) el.focus(); return false; }
  const w = P.bgW * P.scale;
  if ((w < 4 || w > 200) && WIZ.oddAck !== P.scale) { WIZ.oddAck = P.scale; wizRender(); uiToast('⚠ רוחב התכנית יוצא ' + w.toFixed(1) + ' מ׳ — לא סביר. בדוק את קנה המידה; לחיצה נוספת על ״הבא״ ממשיכה בכל זאת', 8000); return false; }
  P.calOk = 1; if (!P.calSrc) P.calSrc = 'manual'; save();
  return true;
}
function wizCalConfirm() {
  if (!P.scale) { uiToast('כייל קודם'); return; }
  P.calOk = 1; if (!P.calSrc) P.calSrc = 'manual'; save();
  WIZ.step = wizAlignDone() ? WS('zone') : WS('align'); wizRender();
  uiToast(wizAlignDone() ? '✓ הכיול אושר — עכשיו סימון אזור' : '✓ הכיול אושר — עכשיו יישור התכניות זו מול זו');
}
/* ✂️ חיתוך התכנית — סימון מלבן על הרקע וחיתוך בפועל */
function cropStart() {
  if (!P.bg) { uiToast('אין תכנית לחתוך'); return; }
  const wrap = document.getElementById('canvasWrap'); if (!wrap) return;
  const old = document.getElementById('cropOv'); if (old) old.remove();
  const ov = document.createElement('div');
  ov.id = 'cropOv';
  ov.style.cssText = 'position:fixed;inset:0;z-index:95;cursor:crosshair;background:rgba(20,24,32,.25)';
  ov.innerHTML = `<div id="cropBox" style="position:fixed;border:2px dashed #c9502e;background:rgba(201,80,46,.12);display:none"></div>
    <div style="position:fixed;top:14px;left:50%;transform:translateX(-50%);background:#1a1e28;color:#fff;padding:8px 16px;border-radius:10px;font-size:13px">
      ✂️ גרור מלבן סביב החלק הרלוונטי בתכנית · <button id="cropCancel" style="background:#c9502e;border:none;color:#fff;border-radius:7px;padding:3px 10px;cursor:pointer;font-size:12px">ביטול</button></div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector('#cropBox');
  ov.querySelector('#cropCancel').onclick = () => ov.remove();
  let st = null;
  ov.addEventListener('pointerdown', e => {
    if (e.target.id === 'cropCancel') return;
    st = { x: e.clientX, y: e.clientY };
    box.style.display = 'block';
    box.style.left = st.x + 'px'; box.style.top = st.y + 'px'; box.style.width = '0px'; box.style.height = '0px';
  });
  ov.addEventListener('pointermove', e => {
    if (!st) return;
    box.style.left = Math.min(st.x, e.clientX) + 'px';
    box.style.top = Math.min(st.y, e.clientY) + 'px';
    box.style.width = Math.abs(e.clientX - st.x) + 'px';
    box.style.height = Math.abs(e.clientY - st.y) + 'px';
  });
  ov.addEventListener('pointerup', e => {
    if (!st) return;
    const r = box.getBoundingClientRect();
    st = null;
    if (r.width < 20 || r.height < 20) { ov.remove(); uiToast('החיתוך קטן מדי — נסה שוב'); return; }
    const im = document.getElementById('bgimg');
    const ir = im.getBoundingClientRect();
    const fx = (r.left - ir.left) / ir.width, fy = (r.top - ir.top) / ir.height;
    const fw = r.width / ir.width, fh = r.height / ir.height;
    ov.remove();
    if (fw <= 0.02 || fh <= 0.02) { uiToast('החיתוך מחוץ לתכנית'); return; }
    const img = new Image();
    img.onload = () => {
      const sx = Math.max(0, fx * img.naturalWidth), sy = Math.max(0, fy * img.naturalHeight);
      const sw = Math.min(img.naturalWidth - sx, fw * img.naturalWidth), sh = Math.min(img.naturalHeight - sy, fh * img.naturalHeight);
      const cv = document.createElement('canvas'); cv.width = Math.round(sw); cv.height = Math.round(sh);
      cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      P.bg = cv.toDataURL('image/jpeg', 0.85);
      /* קנה המידה נשמר — הרוחב החדש פרופורציונלי לחלק שנחתך */
      const oldW = P.bgW || 1400;
      const oldH = oldW * img.naturalHeight / img.naturalWidth;
      const newW = Math.round(oldW * fw);
      P.bgW = newW;
      P.calLine = null; P.calOk = 0;
      if (P.bgOff) {
        /* התכנית יושבת לפי עוגן: החלק שנחתך נשאר בדיוק במקומו, והמוקדים לא זזים */
        P.bgOff = { x: Math.round(P.bgOff.x + fx * oldW), y: Math.round(P.bgOff.y + fy * oldH) };
      } else {
        /* פרויקט ישן — הרקע מוצמד לימין הקנבס, לכן מזיזים את המוקדים כדי שיישארו על התכנית */
        const dxR = newW + fx * oldW - oldW;
        const dyT = fy * oldH;
        (P.nodes || []).forEach(n => { n.x += dxR; n.y -= dyT; });
        (P.zones || []).forEach(z2 => {
          if (z2.poly) z2.poly.forEach(pt => { pt.x -= dxR; pt.y -= dyT; });
          else { z2.x += dxR; z2.y -= dyT; }
        });
      }
      render(); save(); wizRender();
      uiToast('✂️ התכנית נחתכה — ודא את הכיול ואשר');
    };
    img.src = P.bg;
  });
}
/* 🔤 OCR → אזורים מוצעים: קריאת הכיתובים, חלוקה לפי הקירות (או סביב כיתובי הקהל), וכל אזור חדש מסומן "מוצע" עד אישור */
async function wizOcrZones() {
  if (!P.bg) { uiToast('קודם העלה תכנית'); return; }
  const before = new Set((P.zones || []).map(z => z.id));
  WIZ.ocrBusy = true; wizRender();
  try {
    await planTextScan();
    const aud = ((P.planText || {}).items || []).filter(i => i.cat === 'audience').length;
    if (typeof ptPartition === 'function') await ptPartition();
    let fresh = (P.zones || []).filter(z => !before.has(z.id));
    if (!fresh.length && aud && typeof ptMakeZones === 'function') { await ptMakeZones(); fresh = (P.zones || []).filter(z => !before.has(z.id)); }
    fresh.forEach(z => { z.prop = true; });
    if (typeof zoneLearnApply === 'function') fresh = await zoneLearnApply(fresh);
    if (fresh.length) { WIZ.zid = fresh[0].id; selZone = fresh[0].id; uiToast('💡 נמצאו ' + fresh.length + ' אזורים מוצעים — בדוק על התכנית ואשר או דחה כל אחד', 7000); }
    else uiToast('לא נמצאו אזורים בכיתובים — צייר אזור בניקור נקודות', 6000);
  } finally { WIZ.ocrBusy = false; render(); save(); wizRender(); }
}
function wizPropHTML() {
  const pr = (P.zones || []).filter(z => z.prop);
  if (WIZ.ocrBusy) return '<p class="hint" style="color:#8a5a00;font-weight:700">🧩 מסמן אזורים על התכנית — כמה שניות…</p>';
  if (!pr.length) return '';
  const m2 = z => { const b = zoneBounds(z); return P.scale ? Math.round(b.W * b.H * P.scale * P.scale) + ' מ״ר' : ''; };
  return `<div style="background:#fff4e5;border:2px solid #ff8a00;border-radius:10px;padding:8px;margin:6px 0">
    <b style="font-size:13px">💡 סימנתי ${pr.length} אזורים — כך זה נראה על התכנית (בכתום)</b>
    <p style="margin:5px 0 7px;font-size:12.5px;font-weight:700">להתחיל מהסימון הזה?</p>
    <div style="display:flex;gap:6px;margin-bottom:8px"><button class="sec" style="margin:0;background:#0f6e56;color:#fff;font-weight:700" onclick="wizPropAll(true)">✓ כן, להתחיל מזה</button><button class="sec" style="margin:0" onclick="wizPropAll(false)">✕ לא, אסמן בעצמי</button></div>
    <button class="sec" style="margin:0 0 8px;background:#534ab7;color:#fff;font-weight:700;border-color:#534ab7" onclick="wizPropFix()" title="ההצעה הופכת לאזורים רגילים שאפשר לתקן (לגרור פינות, למחוק, למזג, לצייר אזור חסר). בסוף לוחצים 'שמור את התיקון' — וההבדל בין ההצעה לתיקון נשמר ללימוד">✎ להשתמש ולתקן — אשמור את התיקון בסוף</button>
    <p class="hint" style="margin:0 0 2px">או אזור-אזור:</p>
    ${pr.map(z => `<div style="display:flex;gap:6px;align-items:center;margin-top:5px;font-size:12px"><input type="checkbox" title="סמן למיזוג" style="width:auto;margin:0" ${(WIZ.msel || []).includes(z.id) ? 'checked' : ''} onchange="wizMergeSel('${z.id}',this.checked)"><span style="flex:1;cursor:pointer;${selZone === z.id ? 'font-weight:800' : ''}" onclick="selZone='${z.id}';WIZ.zid='${z.id}';render();wizRender()" title="הצג על התכנית">📍 ${esc(z.name)} <span style="color:#777">${m2(z)}</span></span>
      <button class="sec" style="width:auto;margin:0;padding:3px 9px;background:#eef7f1;border-color:#0f6e56;color:#0f6e56;font-weight:700" onclick="wizPropOk('${z.id}',true)">✓ אשר</button>
      <button class="sec" style="width:auto;margin:0;padding:3px 9px;background:#efeefc;border-color:#534ab7;color:#3d3699;font-weight:700" onclick="wizPropFix('${z.id}')" title="להשתמש באזור הזה ולתקן אותו — התיקון יישמר בסוף">✎ תקן</button>
      <button class="sec" style="width:auto;margin:0;padding:3px 9px;background:#fdeee8;border-color:#f3c9bd;color:#8c2f16" onclick="wizPropOk('${z.id}',false)">✕</button></div>`).join('')}
    ${(() => { const n = (WIZ.msel || []).filter(id => pr.some(z => z.id === id)).length; return `<button class="sec" style="margin:7px 0 0;${n >= 2 ? 'background:#534ab7;color:#fff;font-weight:700' : 'opacity:.55'}" ${n >= 2 ? '' : 'disabled'} onclick="wizMerge()" title="סמן ☐ שניים או יותר — הם יתאחדו לאזור אחד">🔗 מזג את המסומנים לאזור אחד${n ? ' (' + n + ')' : ' — סמן ☐ שניים או יותר'}</button>`; })()}
    <p class="hint" style="margin:5px 0 0">אפשר לגרור פינות של אזור מוצע לפני האישור.</p>${typeof zoneLearnLine === 'function' ? zoneLearnLine() : ''}</div>`;
}
/* ✎ מצב תיקון: ההצעה האוטומטית בשימוש, מתקנים על התכנית, ובסוף שומרים את התיקון (zoneFix* ב-plantext.js) */
function wizPropFix(id) {
  const n = zoneFixStart(id); if (!n) return;
  const z = id ? (P.zones || []).find(x => x.id === id) : (P.zones || []).find(x => zoneFixHas(x.id));
  if (z) { WIZ.zid = z.id; selZone = z.id; }
  render(); save(); wizRender();
  uiToast('✎ מצב תיקון — תקן את האזורים על התכנית, ובסוף לחץ "💾 שמור את התיקון"', 7000);
}
function wizFixHTML() {
  const F = P.zoneFix; if (!F || typeof zoneFixDiff !== 'function') return '';
  if (!F.on) return F.saved ? `<p class="hint" style="margin:0 0 6px;color:#4b3fb8">💾 התיקון האחרון להצעה האוטומטית נשמר (${new Date(F.saved).toLocaleDateString('he-IL')}): ${zoneFixSumTxt(F.sum || {})}</p>` : '';
  const D = zoneFixDiff(), pend = (P.zones || []).some(z => z.prop);
  return `<div style="background:#efeefc;border:2px solid #534ab7;border-radius:10px;padding:8px;margin:0 0 8px">
    <b style="font-size:13px">✎ מצב תיקון — ${F.auto.length} אזורים מהזיהוי האוטומטי</b>
    <p class="hint" style="margin:4px 0 6px;line-height:1.55">תקן על התכנית: גרור פינות, הוסף או מחק נקודות, מחק אזור מיותר, מזג, שנה שם, או צייר אזור שחסר. כשהחלוקה נכונה — שמור.</p>
    <p style="margin:0 0 7px;font-size:12px"><b>עד עכשיו:</b> ${zoneFixSumTxt(D.sum)}</p>
    <div style="display:flex;gap:6px"><button class="sec" style="flex:2;margin:0;background:#0f6e56;color:#fff;font-weight:700;${pend ? 'opacity:.55' : ''}" onclick="wizFixSave()" title="ההבדל בין ההצעה לתיקון נשמר ללימוד, והחלוקה המתוקנת נשמרת כדוגמת אימון של התכנית">💾 שמור את התיקון</button>
    <button class="sec" style="flex:1;margin:0" onclick="uiConfirm('לצאת ממצב תיקון בלי לשמור את ההשוואה? האזורים נשארים כמו שהם.').then(ok=>{if(ok){zoneFixCancel();wizRender()}})" title="האזורים נשארים; רק ההשוואה להצעה לא נשמרת">בלי לשמור</button></div></div>`;
}
function wizFixSave() { if (zoneFixSave()) wizRender(); }
/* 🗄 ארון מגברים בשלב החיווט: לכל ארון בתכנית — כמה U בשימוש, מה בהצעה, ומכירה בלחיצה (rackCab* ב-app.js) */
function wizRackCabHTML() {
  if (typeof rackCabInfo !== 'function') return '';
  const all = (P.nodes || []).filter(n => n.kind === 'rack' && !n.hidden), racks = all.filter(n => !n.proxy), prox = all.filter(n => n.proxy);
  const pr = v => +v > 0 ? ' · ₪' + Math.round(+v).toLocaleString() : '';
  const nFill = typeof rackFillCount === 'function' ? rackFillCount() : 0;
  const fillBtn = nFill ? `<button class="big" style="background:#0f6e56;margin:8px 0 0" onclick="rackFillFromOffer()" title="כל פריטי הארון שבהצעה (מגברים, פרוססורים…) שעוד לא הוצבו נכנסים לארון שבתכנית — בלי לגרור">📥 הכנס ${nFill} פריטי ארון מההצעה לארון</button>` : '';
  const card = (ok, inner) => `<div style="background:${ok ? '#f1f8f4' : '#fff4e5'};border:1.5px solid ${ok ? '#0f8a5f' : '#ff8a00'};border-radius:10px;padding:8px;margin:8px 0 6px">${inner}</div>`;
  /* אין ארון בתכנית הזו: מתחברים לארון של תכנית אחרת, או מציבים ארון חדש כאן */
  if (!all.length) {
    if (nFill) return fillBtn + '<p class="hint" style="margin:3px 0 6px">אין עדיין ארון בתכנית הזו — בלחיצה תבחר: ארון של תכנית אחרת או ארון חדש כאן.</p>';
    const other = []; for (const s2 of P.sheets || []) { if (s2.id === P.curSheet) continue; for (const n of s2.nodes || []) if (n.kind === 'rack' && !n.proxy && !n.hidden) other.push({ sh: s2, n }); }
    return card(false, `<b style="font-size:13px">🗄 ארון מגברים — אין ארון בתכנית הזו</b>
      <p style="margin:4px 0 6px;font-size:12px;line-height:1.5">הרמקולים מתחווטים לארון מגברים. ${other.length ? 'בחר: להתחבר לארון שכבר קיים בתכנית אחרת, או להציב ארון חדש כאן.' : 'הצב ארון מגברים בתכנית — המגברים ייכנסו אליו ב"חבר".'}</p>
      ${other.slice(0, 4).map(o => `<button class="sec" style="margin:0 0 5px;background:#534ab7;color:#fff;font-weight:700;border-color:#534ab7" onclick="sheetRackUse('${P.curSheet}','${o.sh.id}','${o.n.id}');wizRender()" title="בתכנית הזו יופיע ארון מייצג (⇡); הכבלים מחושבים דרך הפיר עד הארון האמיתי">⇡ חבר לארון "${esc(o.n.name.slice(0, 22))}" שב"${esc(o.sh.name.slice(0, 16))}" · ${(o.n.units || []).length} יחידות</button>`).join('')}
      <button class="sec" style="margin:0;${other.length ? '' : 'background:#0f6e56;color:#fff;font-weight:700'}" onclick="wizRackNew()" title="ארון חדש מוצב ליד האזור; אחר כך בוחרים לו ארון מהקטלוג להצעה">➕ ארון מגברים חדש בתכנית הזו</button>`);
  }
  return fillBtn + prox.map(px => { const R = typeof proxyReal === 'function' ? proxyReal(px) : null;
    return card(true, `<b style="font-size:13px">🗄 ארון מגברים — ${esc(px.name.slice(0, 28))}</b>
      <p style="margin:4px 0 6px;font-size:12px;line-height:1.5">${R ? 'התכנית מחווטת לארון "' + esc(R.n.name.slice(0, 24)) + '" שב"' + esc(R.sh.name.slice(0, 18)) + '" (' + (R.n.units || []).length + ' יחידות). הארון עצמו נמכר בתכנית שבה הוא עומד.' : 'ארון מייצג — הארון האמיתי לא נמצא.'}</p>
      <button class="sec" style="margin:0" onclick="sheetRackDlg('${P.curSheet}')">🔁 שנה ארון</button>`); }).join('') + racks.map(rk => {
    if (!(rk.units || []).length) return card(false, `<b style="font-size:13px">🗄 ארון מגברים — ${esc(rk.name.slice(0, 26))}</b><p style="margin:4px 0 0;font-size:12px;line-height:1.5">הארון עדיין ריק — פתח את האזור ואשר "חבר": המגברים ייכנסו לארון, ואז אפשר לבחור לו ארון מהקטלוג לפי הגובה.</p>`); const I = rackCabInfo(rk), small = I.have && I.haveU < I.used, same = I.have && I.cab && I.have.key === I.cab.r[0], ok = I.have && !small;
    return `<div style="background:${ok ? '#f1f8f4' : '#fff4e5'};border:1.5px solid ${ok ? '#0f8a5f' : '#ff8a00'};border-radius:10px;padding:8px;margin:8px 0 6px">
      <b style="font-size:13px">🗄 ארון מגברים — ${esc(rk.name.slice(0, 26))}</b>
      <p style="margin:4px 0 6px;font-size:12px;line-height:1.5">הציוד בארון: <b>${I.used}U</b> · מומלץ ארון <b>${I.wantU}U</b> (2U רזרבה)<br>${I.have ? (small ? '<b style="color:#c1121f">⚠ בהצעה ארון ' + I.haveU + 'U — קטן מהציוד:</b> ' : '<b style="color:#0f6e56">✓ בהצעה:</b> ') + esc(I.have.name.slice(0, 48)) + ' · ' + I.haveU + 'U' + pr(I.have.price) : '<b style="color:#9a3412">אין ארון בהצעת המחיר</b>'}</p>
      <div style="display:flex;gap:6px">${I.cab && !same ? `<button class="sec" style="flex:2;margin:0;${ok ? '' : 'background:#0f6e56;color:#fff;font-weight:700'}" onclick="rackCabSell('${rk.id}','')" title="${esc(I.cab.r[1])}${I.cab.r[3] > 0 ? ' · במלאי ' + I.cab.r[3] : ' · אין מלאי'}">${I.have ? '🔁 החלף לארון ' : '➕ הוסף להצעה ארון '}${I.cab.u}U${pr(rackCabPrice(I.cab))}</button>` : ''}
      <button class="sec" style="flex:1;margin:0" onclick="rackCabPick('${rk.id}')" title="כל הארונות בקטלוג שמתאימים לציוד — גודל, מלאי ומחיר">🔍 ${I.have ? 'ארון אחר' : 'בחר ארון'}</button></div></div>`; }).join('');
}
/* ארון מגברים חדש בתכנית הנוכחית — ליד האזור הנבחר (כמו בבנייה האוטומטית); ריק עד "חבר" */
function wizRackNew() {
  if ((P.nodes || []).some(n => n.kind === 'rack' && !n.hidden)) { wizRender(); return; }
  pushHistory();
  const rk = rackNewHere();
  sel = rk.id; render(); save(); wizRender();
  uiToast('🗄 ארון מגברים הוצב' + (rk.sub ? ' בפינת "' + rk.sub + '"' : '') + ' — גרור אותו למקום הנכון', 7000);
}
function wizMergeSel(id, on) { WIZ.msel = (WIZ.msel || []).filter(x => x !== id); if (on) WIZ.msel.push(id); wizRender(); }
/* מיזוג אזורים מוצעים שחולקו בטעות: אזור אחד בגבולות של כולם, השם הכי משמעותי (לא "חלל N") */
function wizMerge() {
  const ids = (WIZ.msel || []).filter(id => (P.zones || []).some(z => z.id === id && z.prop)); if (ids.length < 2) return;
  const keep = zonesMergeIds(ids); WIZ.msel = []; if (keep) WIZ.zid = keep.id;
  render(); save(); wizRender();
}
function wizPropOk(id, ok) {
  const z = (P.zones || []).find(x => x.id === id); if (!z) return;
  zoneLearnLog(ok ? 'approve' : 'reject', { m2: zoneM2(z), lab: !/^חלל \d+$/.test(z.name) });
  if (ok) { delete z.prop; if (P.zoneFix && P.zoneFix.on) (P.zoneFix.base = P.zoneFix.base || []).push(id); } else { P.zones = P.zones.filter(x => x.id !== id); if (selZone === id) selZone = null; }
  const nx = (P.zones || []).find(x => x.prop); if (nx) { WIZ.zid = nx.id; selZone = nx.id; } else if (ok) { WIZ.zid = id; selZone = id; }
  render(); save(); wizRender();
}
function wizPropAll(ok) {
  (P.zones || []).filter(z => z.prop).forEach(z => zoneLearnLog(ok ? 'approve' : 'reject', { m2: zoneM2(z), lab: !/^חלל \d+$/.test(z.name), all: true }));
  if (ok) (P.zones || []).forEach(z => { if (z.prop && P.zoneFix && P.zoneFix.on) (P.zoneFix.base = P.zoneFix.base || []).push(z.id); delete z.prop; }); else P.zones = (P.zones || []).filter(z => !z.prop);
  const z0 = (P.zones || [])[0]; WIZ.zid = z0 && z0.id; selZone = z0 ? z0.id : null;
  render(); save(); wizRender();
}
function wizGo(i) {
  if (i === WS('cal') && wizSketchOnly()) i = WS('zone');   /* שרטוט — אין כיול */
  if (i > WS('zone') && !(P.zones || []).some(z => !z.prop)) { uiToast('🗺 קודם סמן אזור (או אשר אזור מוצע) — בלי אזור אין מערכת'); WIZ.step = WS('zone'); wizRender(); return; }
  WIZ.step = i; wizRender();
}
/* שלב יישור התכניות מדולג אוטומטית כשיש תכנית אחת */
function wizPrev() { let i = Math.max(0, WIZ.step - 1); if (WIZ_STEPS[i][0] === 'align' && !wizMultiSheet()) i = Math.max(0, i - 1); if (WIZ_STEPS[i][0] === 'cal' && wizSketchOnly()) i = Math.max(0, i - 1); WIZ.step = i; wizRender(); }
function wizNext() {
  if (WIZ.step === WS('cal') && (P.hasBg || P.hasPdf || P.bg) && !wizCalNext()) return;   /* שרטוט בלי רקע משורטט כבר במידות — אין מה לאשר */
  /* שאלת חובה: אי אפשר להתקדם מהאזור בלי תכלית — היא קובעת את המערכת */
  if (WIZ.step === WS('zone')) {
    if ((P.zones || []).some(z => z.prop)) { uiToast('💡 יש אזורים מוצעים — אשר או דחה אותם לפני שממשיכים'); return; }
    if (!(P.zones || []).length) { uiToast('🗺 אין עדיין אזור — צייר אזור או קרא את הכיתובים ואשר אזור מוצע'); return; }
    if (P.zoneFix && P.zoneFix.on && typeof zoneFixSave === 'function') zoneFixSave();   /* "בסוף" = גם כשממשיכים הלאה: התיקון נשמר לבד */
    const z = wizZone();
    if (z && !z.usage) {
      uiToast('🎯 חובה לבחור מה עושים באזור — זה קובע את העוצמה ואת ההצעות');
      const sel = document.getElementById('wizUse');
      if (sel) { sel.style.outline = '2px solid #c1121f'; sel.focus(); }
      return;
    }
    if (z && !(z.sources || []).length) {
      uiToast('🎚 חובה לבחור מה מנגן באזור — זה קובע מיקסר / כרטיס קול / פרוססור');
      return;
    }
  }
  if (WIZ.step === WS('sys')) {
    const z3 = wizZone(), s3 = z3 ? wizOwnSources(z3) : [];
    if (z3 && z3._built) {
      const miss = s3.find(k => srcLocOf(z3, k) === 'plan' && SRC_NODE[k] && !(z3[SRC_NODE[k].f] && byId(z3[SRC_NODE[k].f])));
      if (miss) { uiToast((SRC_LBL[miss] || miss) + ' מסומן "על התכנית" אבל אין לו מוקד — מקם אותו לפני החיווט'); return; }
    }
  }
  WIZ.step = Math.min(WIZ_STEPS.length - 1, WIZ.step + 1);
  if (WIZ_STEPS[WIZ.step][0] === 'cal' && wizSketchOnly()) WIZ.step++;   /* שרטוט — אין שלב כיול */
  if (WIZ_STEPS[WIZ.step][0] === 'align' && !wizMultiSheet()) WIZ.step++;
  wizRender();
}
function wizUploadBg(inp) {
  if (!(inp.files && inp.files[0])) return;
  /* אותו נתיב של האפליקציה: PDF→תמונה, הקטנה, ורוחב רקע לפי יחס הצדדים */
  const tUp = Date.now();
  uploadBg(inp, () => {
    save(); WIZ.step = WS('cal'); WIZ.scaleWait = true; WIZ.ratioTyped = null; WIZ.sheetTouched = false; WIZ.oddAck = null; wizRender();
    wizAwaitScale(tUp);
  });
}
/* קנה המידה נכנס לבד (אורי, 22.11.2026: "באשף תכניס את הקנה מידה אוטומטית"): מחכים לחיפוש שההעלאה מפעילה (asAutoFind).
   קריאה ודאית עם גודל גיליון ידוע (דף ה-PDF / פורמט שנקרא מטבלת הכותרת) → הכיול מאושר לבד והאשף עובר ישר לאזורים.
   קריאה חלשה, גודל גיליון מונח (תמונה — במדידה על התכניות של אורי ההנחה יצאה שגויה), כמה ערכים או "לא נמצא" → נשארים בשלב הכיול */
function wizAwaitScale(tUp) {
  const pid = P.id, sh = P.curSheet; clearInterval(window.__wizScT);
  window.__wizScT = setInterval(() => {
    const stop = () => { clearInterval(window.__wizScT); if (WIZ) WIZ.scaleWait = false; };
    if (!WIZ || P.id !== pid || P.curSheet !== sh) { stop(); return; }
    const f = (P.autoScale || {}).find, fresh = f && (!f.at || f.at >= tUp - 500);
    if (!fresh) { if (Date.now() - tUp > 30000) { stop(); wizRender(); } return; }
    stop();
    if (f.state === 'found' && P.scale && !f.weak && !f.assumed) {
      P.calOk = 1; save();
      if (WIZ.step === WS('cal')) WIZ.step = wizAlignDone() ? WS('zone') : WS('align');
      uiToast('📏 קנה המידה 1:' + f.n + ' נמצא בתכנית והוזן לבד — ממשיכים לסימון האזורים', 6000);
    }
    wizRender();
  }, 250);
}
/* הצעת אזורים מיד כשמגיעים לשלב האזורים (אורי: "את הסימון אזורים תציע ישר, תראה איך זה נראה ותשאל אם להתחיל מזה או לא"):
   פעם אחת לכל תכנית שעוד אין בה אזורים — הזיהוי האוטומטי רץ, התוצאה מוצגת על התכנית כהצעה (כתום), והאשף שואל */
async function wizAutoPropose(manual) {
  if (!WIZ || WIZ.ocrBusy || !P.bg || !P.scale || typeof autoZones !== 'function') return;
  const before = new Set((P.zones || []).map(z => z.id));
  WIZ.ocrBusy = true; wizRender();
  try {
    await autoZones({ prop: true });
    const fresh = (P.zones || []).filter(z => !before.has(z.id) && z.prop);
    if (fresh.length && WIZ) { WIZ.zid = fresh[0].id; selZone = fresh[0].id; setTimeout(() => wizShowProposal(fresh), 120); }   /* האשף יכול להיסגר באמצע — ההצעה נשארת ותוצג כשייפתח שוב */
  } catch (e) { console.warn('wizAutoPropose', e); }
  finally { if (WIZ) { WIZ.ocrBusy = false; render(); wizRender(); } }
}
/* "תראה איך זה נראה": התצוגה מתמקדת בכל האזורים המוצעים, בחלק של המסך שחלון האשף לא מכסה */
function wizShowProposal(zs) {
  try {
    const wrap = document.getElementById('canvasWrap'), wz = document.getElementById('wiz'); if (!wrap || !zs.length) return;
    let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
    zs.forEach(z => { const b = zoneBounds(z); L = Math.min(L, b.L); T = Math.min(T, b.T); R = Math.max(R, b.L + b.W); B = Math.max(B, b.T + b.H); });
    const pad = 60, wr = wrap.getBoundingClientRect(), r = wz ? wz.getBoundingClientRect() : null;
    const onLeft = r && r.left + r.width / 2 < wr.left + wr.width / 2;
    const covL = r && onLeft ? Math.max(0, Math.min(wr.width * 0.6, r.right - wr.left)) : 0, covR = r && !onLeft ? Math.max(0, Math.min(wr.width * 0.6, wr.right - r.left)) : 0;
    const Z = Math.min(3, Math.max(0.15, Math.min(Math.max(200, wr.width - covL - covR) / (R - L + pad * 2), wr.height / (B - T + pad * 2))));
    P.zoom = Z; applyZoom(); if (typeof saveView === 'function') saveView();
    scrollToBox({ L: L - pad - covL / Z, R: R + pad + covR / Z, T: T - pad, B: B + pad }, 0);
  } catch (e) { console.warn('wizShowProposal', e); }
}
window.wizAutoPropose = wizAutoPropose;
function wizMaybePropose() {
  if (!WIZ || WIZ.step !== WS('zone') || WIZ.ocrBusy || window.__azBusy || (P.zones || []).length || !P.scale || !P.bg) return;
  const key = P.id + ':' + P.curSheet; WIZ.azTried = WIZ.azTried || {}; if (WIZ.azTried[key]) return;
  WIZ.azTried[key] = 1; setTimeout(() => wizAutoPropose(false), 60);
}
/* 📍 נקירה ידנית מהאשף: הרמקול/הסאב שנבחר לאזור — כל לחיצה על התכנית מציבה אחד ומוסיפה 1 לשורת ההצעה (zoneSpkItem) */
function wizPinSpk(zid, isSub) {
  const z = (P.zones || []).find(x => x.id === zid); if (!z) return;
  const it = zoneSpkItem(z, !!isSub, true); if (!it) { uiToast('לא נבחר ' + (isSub ? 'סאב' : 'רמקול') + ' לאזור'); return; }
  if (pinMode && pinMode.iid === it.iid) { pinMode = null; document.body.style.cursor = ''; render(); wizRender(); uiToast('⏹ הנקירה הסתיימה'); return; }   /* לחיצה נוספת = ביטול */
  selZone = z.id; pinMode = { iid: it.iid }; wireMode = null; wireStock = null; connPin = null; window.__fxDetAdd = null;
  document.body.style.cursor = 'crosshair'; render(); wizRender();
  uiToast('📍 לחץ על התכנית איפה שה' + (isSub ? 'סאב' : 'רמקול') + ' — כל לחיצה מציבה אחד ומוסיפה 1 להצעה · Esc מסיים', 6000);
}
function wizNewProject() { newProj(); WIZ.step = WS('plan'); wizRender(); }
function wizDrawZone() {
  const el = document.getElementById('wizZName');
  const nm = el && !wizZone() ? el.value.trim() : '';   /* כשיש אזור נבחר השדה הוא השם שלו — האזור החדש מקבל שם ברירת מחדל ומשנים אחר כך */
  zoneNameNext = nm || 'אזור ' + ((P.zones || []).length + 1);
  zoneMode = { poly: [] }; render();
  uiToast('נקר נקודות סביב האזור על התכנית · לחיצה על הנקודה הראשונה סוגרת');
}
function wizKitSearch(q) {
  const el = document.getElementById('wizKitRes'); if (!el) return;
  const z = wizZone(); if (!z) return;
  const toks = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!toks.length) { el.innerHTML = ''; return; }
  const kits = allKits().map((k, i) => ({ k, i })).filter(x => toks.every(t => x.k.name.toLowerCase().includes(t))).slice(0, 6);
  const spks = dockSearchResults(q).filter(r => r.type !== 'kit' && r.key && isSpeakerItem(r.name)).slice(0, 6);
  el.innerHTML =
    kits.map(x => `<button class="sec" onclick="zoneKitConfirm('${jsq(z.name)}',${x.i})">🧰 ${esc((x.k.name + (kitStdDiff(x.k) ? ' — ' + kitStdName(x.k) : '')).slice(0, 66))}</button>`).join('') +
    spks.map(r => `<button class="sec" onclick="pickZoneSpk('${z.id}','${jsq(r.name)}','${r.key}',${/סאב|\bsub\b/i.test(r.name)});wizRender()">🔊 ${esc(r.name.slice(0, 40))} ${erpInfo(r.key) ? '· מלאי ' + erpInfo(r.key).qty : ''}</button>`).join('') ||
    '<p class="hint">אין תוצאות</p>';
}
/* 🎙 מיקרופון מדידה במרכז האזור — נקודת הייחוס לדיליי; נוצר אוטומטית לפני כל פתיחת חיווט */
function wizEnsureMic(zid) {
  const z = (P.zones || []).find(x => x.id === zid); if (!z) return;
  if (P.nodes.some(n => n.ptype === 'mic' && nodeInZone(n, z))) return;
  const bm = zoneBounds(z);
  P.nodes.push({ id: uid('n'), kind: 'point', ptype: 'mic', name: 'מיקרופון מדידה', sub: 'נק׳ מדידה · ' + z.name, x: 2200 - (bm.L + bm.W / 2) - 20, y: (bm.T + bm.H / 2) - 24, mini: true, noCov: true });
  render(); save();
}
/* אישור "חבר" בשלב החיווט: אם כל האזורים מחווטים — מתקדמים אוטומטית לקיט ההתקנה */
function wizWireStepDone() {
  if (!WIZ) return;
  const allOk = (P.zones || []).every(zz => { const w = wizWireStat(zz); return !w.tot || w.fed >= w.tot; });
  if (allOk) { WIZ.step = WS('kit'); wizRender(); uiToast('✓ כל האזורים מחווטים — עוברים לקיט ההתקנה'); }
  else wizRender();
}
/* המשך אחרי אישור חיווט של אזור: האזור הבא אם יש, אחרת שלב החיווט המרוכז */
function wizAfterWire(z) {
  return () => {
    if (!WIZ) return;
    const nxt = (P.zones || []).find(zz => !zz._built);
    if (nxt) { WIZ.zid = nxt.id; selZone = nxt.id; WIZ.step = WS('sys'); render(); wizRender(); uiToast('✓ "' + z.name + '" מחווט — עוברים לאזור "' + nxt.name + '"'); }
    else { WIZ.step = WS('wire'); wizRender(); uiToast('✓ החיווט אושר — ודא שכל האזורים ירוקים והמשך לקיט ההתקנה'); }
  };
}
/* מפרט המוקד של כל סוג מקור כשהוא על התכנית */
const SRC_NODE = {
  dj:     { f: '_djNodeId',        name: 'עמדת נגינה (DJ)',  sub: 'פאנל מולטי בעמדה',              mount: 'עמדה',     pos: 'wall',     holes: () => Array.from({ length: 8 }, (_, i) => ({ conn: i < 6 ? 'xlrf' : 'rj45' })) },
  inst:   { f: '_stageBoxId',      name: 'קופסת במה',        sub: 'קופסת במה — כניסות XLR + חזרות', mount: 'רצפת במה', pos: 'wall2',    holes: () => Array.from({ length: 12 }, (_, i) => ({ conn: i < 8 ? 'xlrf' : 'xlrm' })) },
  mic:    { f: '_micPanelId',      name: 'פאנל חיבורים (XLR)', sub: 'פאנל XLR בקיר',                mount: 'קיר',      pos: 'nearRack', holes: () => Array.from({ length: 4 }, () => ({ conn: 'xlrf' })) },
  stream: { f: '_srcNode_stream',  name: 'סטרימר',            sub: 'נקודת סטרימר — יציאת L/R',       mount: 'עמדה',     pos: 'nearRack', holes: () => [{ conn: 'xlrf' }, { conn: 'xlrf' }] },
  pc:     { f: '_srcNode_pc',      name: 'מחשב / נגן',        sub: 'נקודת נגן — יציאת L/R',          mount: 'עמדה',     pos: 'nearRack', holes: () => [{ conn: 'xlrf' }, { conn: 'xlrf' }] },
  phone:  { f: '_srcNode_phone',   name: 'נקודת בלוטות׳',     sub: 'מקלט בלוטות׳ — יציאת L/R',      mount: 'קיר',      pos: 'nearRack', holes: () => [{ conn: 'xlrf' }, { conn: 'xlrf' }] },
};
/* מקור שנבחר "על התכנית" מקבל מוקד; מקור "בארון" לא — ואם היה לו מוקד לא מחווט, הוא מוסר.
   מוקד שכבר מוצב לא מוזז. משותף מאזור אחר — המוקד שלו שם. */
function wizPlaceSources(z) {
  wizSyncSources(z);
  const own = wizOwnSources(z);
  z._djInRack = !(own.includes('dj') && srcLocOf(z, 'dj') === 'plan');
  const b = zoneBounds(z), m = P.scale ? 1 / P.scale : 40;
  const seg = (typeof zoneWallSeg === 'function') ? zoneWallSeg(z) : null;
  const onWall = (t, inset) => {
    if (!seg) return null;
    const ux = (seg.x2 - seg.x1) / seg.len, uy = (seg.y2 - seg.y1) / seg.len;
    return { x: seg.x1 + ux * seg.len * t + seg.nx * inset, y: seg.y1 + uy * seg.len * t + seg.ny * inset };
  };
  const rk = zoneRack(z);
  let near = 0;
  Object.keys(SRC_NODE).forEach(k => {
    const sp = SRC_NODE[k], onPlan = own.includes(k) && srcLocOf(z, k) === 'plan';
    let n = z[sp.f] && byId(z[sp.f]);
    if (!onPlan) { if (n) wizUnplaceSource(z, k); else delete z[sp.f]; return; }
    if (n) { if (!n.srcKind) n.srcKind = k; return; }
    let pt;
    /* עמדת DJ משורטטת בתוך האזור — המוקד של ה-DJ מוצב עליה (ולא על הקיר) */
    const djObj = k === 'dj' ? ((P.sketch && P.sketch.objs) || []).find(o => o.t === 'dj' && inZone(z, { x: o.x, y: o.y })) : null;
    if (djObj) pt = { x: djObj.x, y: djObj.y };
    else if (sp.pos === 'wall') pt = onWall(0.5, m) || { x: b.L + 46, y: b.T + 34 };
    else if (sp.pos === 'wall2') pt = onWall(own.includes('dj') ? 0.5 + Math.min(0.25, 2 * m / (seg ? seg.len : 1)) : 0.5, m * 0.8) || { x: b.L + b.W / 2, y: b.T + 34 };
    else { pt = rk ? { x: 2200 - rk.x - 20 - (2 + near * 1.3) * m, y: rk.y + 24 } : { x: b.L + b.W / 2 + near * 1.3 * m, y: b.T + 34 }; near++; }
    if (!inZone(z, pt)) pt = { x: b.L + b.W / 2, y: b.T + b.H / 2 };
    n = { id: uid('n'), kind: 'panel', srcKind: k, name: sp.name + ' · ' + z.name, sub: sp.sub, x: 2200 - pt.x - 24, y: pt.y - 24, pmin: true, mount: sp.mount,
      panel: { mode: 'matrix', holes: sp.holes() } };
    P.nodes.push(n); z[sp.f] = n.id;
  });
}
/* שורות המיקומים בשלב המערכת — מה הוצב ואיפה, עם מיקום מחדש בלחיצה על התכנית */
function wizSrcPlaceRow(z, k) {
  const sp = SRC_NODE[k]; if (!sp) return '';
  const node = z[sp.f] && byId(z[sp.f]); const ic = (SRC_LBL[k] || '').split(' ')[0];
  const go = k === 'dj' ? `window.__djPlace={zid:'${z.id}'}` : `window.__nodePlace={id:'${z[sp.f] || ''}',zid:'${z.id}',field:'${sp.f}'}`;
  return `<button class="sec ${node ? 'done' : ''}" style="margin:5px 0 0;text-align:right;font-size:11.5px" onclick="${go};uiToast('לחץ על התכנית במקום ${sp.name}');render()">${ic} ${sp.name} — ${node ? '✓ הוצב אוטומטית · לחץ ואז על התכנית למיקום הסופי' : '⚠ לא הוצב · לחץ ואז על התכנית'}</button>`;
}
function wizPlacementsHTML(z) {
  const own = wizOwnSources(z), from = wizSharedFrom(z);
  const rk = zoneRack(z);
  let h = `<p class="hint" style="margin:8px 0 3px;font-weight:700">📍 מיקומים על התכנית</p>`;
  if (from && (z._srcShared || []).length) h += `<p class="hint" style="margin:2px 0 4px;color:#4b3fb8">🔗 ${esc(z._srcShared.map(k => SRC_LBL[k] || k).join(' · '))} — משותפים מ"${esc(from.name)}", המוקדים שלהם שם · הפרוססור צריך יציאת‑אזור נפרדת ל"${esc(z.name)}"</p>`;
  const rkOut = rk && !inZone(z, { x: 2200 - rk.x - 24, y: rk.y + 24 });
  h += rkOut
    ? `<button class="sec" style="text-align:right;border-color:#c96a13;color:#8a5a12;background:#fdf3e6" onclick="wizRackInside(wizZone(), zoneRack(wizZone()), true);save();render();wizRender()">🗄 ריכוז מגברים — ⚠ מחוץ לאזור · לחץ להכנסה לפינה הפנימית</button>`
    : `<button class="sec ${rk ? 'done' : ''}" style="text-align:right" onclick="window.__rackPlace={zid:'${z.id}'};uiToast('לחץ על התכנית במקום הארון');render()">🗄 ריכוז מגברים — ${rk ? '✓ ממוקם · לחץ למיקום מחדש על התכנית' : '⚠ לא ממוקם · לחץ ואז על התכנית'}</button>`;
  const plan = own.filter(k => srcLocOf(z, k) === 'plan'), rack = own.filter(k => srcLocOf(z, k) === 'rack');
  plan.forEach(k => { h += wizSrcPlaceRow(z, k); });
  if (rack.length) h += `<p class="hint" style="margin:5px 0 6px">🗄 בארון: ${esc(rack.map(k => SRC_LBL[k] || k).join(' · '))} — בלי מוקד, מתחברים בפאץ׳ פנימי</p>`;
  return h;
}
/* הארון חייב לשבת בתוך האזור: פינה פנימית עם מרווח 1.2 מ׳ מהקירות. באזור פוליגוני
   פינת המסגרת עלולה להיות מחוץ לצורה — לכן מנסים פינות לפי סדר ואז המרכז.
   ארון משותף שכבר יושב בתוך אזור אחר לא מוזז (הוא במקומו שם). */
function wizRackInside(z, rk, force) {
  if (!z || !rk) return false;
  const c = { x: 2200 - rk.x - 24, y: rk.y + 24 };
  if (!force && inZone(z, c)) return true;
  if (!force) {
    const other = (P.zones || []).find(x => x !== z && x._rackNodeId === rk.id && inZone(x, c));
    if (other) return true;
  }
  const b = zoneBounds(z), ins = Math.max(46, P.scale ? 1.2 / P.scale : 46);
  const cands = [[b.L + b.W - ins, b.T + ins], [b.L + ins, b.T + ins], [b.L + b.W - ins, b.T + b.H - ins], [b.L + ins, b.T + b.H - ins], [b.L + b.W / 2, b.T + b.H / 2]];
  const pt = cands.find(([x, y]) => inZone(z, { x, y })) || cands[4];
  rk.x = 2200 - pt[0] - 24; rk.y = pt[1] - 24;
  return true;
}
window.wizRackInside = wizRackInside;
function wizBuildAll(force) {
  const z = wizZone(); if (!z) return;
  if (!z.usage) { uiToast('🎯 חובה לבחור תכלית לאזור לפני הבנייה — חזור שלב אחד'); WIZ.step = WS('zone'); wizRender(); return; }
  /* מערכת כבר נבחרה ונבנתה — לא בונים שוב: ישר לטבלת החיווט */
  if (!force && z._built && wizWireStat(z).tot) {
    wizEnsureMic(z.id);
    wizPlaceSources(z);        /* מקור שנבחר אחרי הבנייה מקבל מוקד גם כאן */
    window.__autoFlow = false;
    window.__patchDone = wizAfterWire(z);
    smartWire(z.id);
    return;
  }
  /* אין רמקול נבחר — פותחים את הבורר בלבד; החיווט יגיע אחרי הבנייה, לא במקביל */
  if (!z._spk) { zoneSpkPicker(z.id); return; }
  if (z._djInRack === undefined) z._djInRack = true;
  /* ארון ריכוז אוטומטי בפינת האזור אם אין */
  /* ארון משותף לכל האזורים — נוצר חדש רק אם אין ארון בפרויקט */
  const rk0 = zoneRack(z, () => {
    const b = zoneBounds(z);
    /* בתוך האזור — בפינה הימנית-עליונה, מרווח קטן מהקיר */
    const px = b.L + b.W - 46, py = b.T + 34;
    return { id: uid('n'), kind: 'rack', name: 'ריכוז ' + z.name, sub: z.name, x: 2200 - px - 20, y: py - 24, ru: 12, units: [], min: true };
  });
  wizRackInside(z, rk0);       /* ארון קיים שנשאר מחוץ לאזור נכנס פנימה */
  wizEnsureMic(z.id);
  wizPlaceSources(z);           /* עמדת DJ / קופסת במה / פאנל — לפי "מה מנגן" */
  window.__autoFlow = true;   /* הבנייה וההצבה אוטומטיות */
  try {
    buildZoneSystem(z.id);
    placeZoneRackItems(z);
    /* החיווט לא אוטומטי: עורך הניתוב נפתח לאישור — ורק אחרי "חבר" ממשיכים להתקנה */
    setTimeout(() => {
      window.__autoFlow = false;
      window.__patchDone = wizAfterWire(z);
      smartWire(z.id);
      wizRender();
    }, 700);
  } catch (e) { window.__autoFlow = false; uiToast('⚠ ' + e.message); }
  setTimeout(() => wizRender(), 900);
}
/* השלמת כבלים: כל קו בלי מוצר מקבל שורת "גליל" מהקטלוג לפי סוג, עם המטרים */
function wizFillCables() {
  /* קודם משייכים למה שכבר בהצעה — רק מה שנשאר בלי כיסוי נקנה מחדש */
  if (typeof linkCablesToOffer === 'function') linkCablesToOffer({ silent: true });
  /* קווים בלי מוצר כבל — לפי סוג. פאצ'ים פנימיים בארון הם כבלים מוכנים ולא נחתכים מגליל */
  const open = P.cables.filter(c => !c.stockRef && c.inst !== 'exist' && !c.internal && +c.len > 0 && !(c.type === 'cat' && (c.srcNet || c.djNet || [byId(c.to), byId(c.from)].some(x => x && x.kind !== 'rack' && (isDjNode(x) || isDigiNetNode(x))))));   /* קווי רשת של מכשירי PoE / עמדת DJ — כבל יצוק + 30% מבדיקת השלמות */
  const need = {};
  open.forEach(c => { need[c.type] = (need[c.type] || 0) + Math.ceil(+c.len * 1.15); /* +15% רזרבה */ });
  let added = 0, linked = 0;
  for (const [t, meters] of Object.entries(need)) {
    const kw = { dmx: 'DMX', cat: 'רשת', nl4: 'רמקול', multi: 'מולטי', xlr: 'XLR', fiber: 'אופטי', sdi: 'BNC', hdmi: 'HDMI', pwr: 'חשמל' }[t] || t;
    const hit = (typeof ERP_ITEMS !== 'undefined') && ERP_ITEMS.find(([k, n]) => n && /גליל|לפי מטר|כבל/i.test(n) && n.toLowerCase().includes(kw.toLowerCase()));
    /* גליל של N מטר → כמות בגלילים; מוצר לפי מטר → כמות במטרים */
    const m = hit && (/(\d{2,4})\s*מטר/.exec(hit[1]) || /של\s*(\d{2,4})/.exec(hit[1]));
    const rollLen = m ? +m[1] : 0;
    const it = { on: true, qty: rollLen ? Math.ceil(meters / rollLen) : meters, len: rollLen || 1, name: hit ? hit[1] : 'כבל ' + (CTYPES[t]?.n || t) + ' (לפי מטר)', key: hit ? hit[0] : undefined, src: 'אשף V2 — השלמת כבלים', dest: 'reel', type: t, cat: 'cable', u: 1, iid: uid('i') };
    autoPrice(it); impItems.push(it); added++;
    /* מקשרים את הקווים לגליל — כך הם לא יופיעו שוב כ"ללא שורת כבל" והניצול נמדד */
    const st = ensureStockItem(it); st.type = t;
    open.filter(c => c.type === t).forEach(c => { applyStockRef('reel|' + st.id, null, c); linked++; });
  }
  render(); save(); if (WIZ) wizRender();
  uiToast(added ? '✓ נוספו ' + added + ' שורות כבלים לפי סוג (15% רזרבה) · ' + linked + ' קווים קושרו לגלילים' : '✓ לכל הקווים כבר יש שורת כבל');
  /* נקרא גם מבדיקת השלמות — חוזרים לדיאלוג עם הממצאים המעודכנים */
  if (typeof gapBack === 'function') gapBack();
}

/* ---- דוח מתקינים — כל מה שצוות ההתקנה צריך, מוכן להדפסה ---- */
/* צילום התכנית עם החיווט — רקע, אזורים, קווים ממוספרים ומוקדים */
/* גב ארון לדוח: כל יחידה בשורת ה-U שלה, וקווי הפאץ׳ הפנימיים ביניהן (סטרימר→פרוססור→מגברים) */
function repRackSnapshot(rk, LBL) {
  const units = (rk.units || []).slice().sort((a, b) => a.pos - b.pos);
  const cs = P.cables.filter(c => c.from === rk.id && c.to === rk.id);
  if (!units.length) return '';
  const RU = 26, W = 640, top = 34 + 14 * Math.min(4, cs.filter(c => !(rk.units || []).some(u => u.id === c.fromUnit)).length), left = 40, uw = 300, H = top + Math.max(rk.ru || 12, units.reduce((m, u) => Math.max(m, u.pos + u.u), 0)) * RU + 20;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#222'; g.font = 'bold 13px Arial'; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillText('גב הארון — ' + rk.name, W - 12, 16);
  /* שלד: שורות U */
  g.strokeStyle = '#ddd'; g.lineWidth = 1; g.font = '10px Arial'; g.fillStyle = '#999';
  for (let i = 0; i < (rk.ru || 12); i++) { const y = top + i * RU; g.strokeRect(left, y, uw, RU); g.textAlign = 'left'; g.fillText('U' + (i + 1), left - 26, y + RU / 2); }
  /* יחידות */
  const ubox = {};
  units.forEach(u => {
    const y = top + u.pos * RU, h = u.u * RU;
    const isAmp = /מגבר|amp/i.test(u.name), isProc = isInUnit(u.name);
    g.fillStyle = isAmp ? '#2c3e50' : isProc ? '#1f5e3a' : '#555'; g.fillRect(left + 2, y + 2, uw - 4, h - 4);
    g.fillStyle = '#fff'; g.font = 'bold 11px Arial'; g.textAlign = 'right';
    g.fillText(shortModel(u.name).slice(0, 34), left + uw - 8, y + h / 2);
    ubox[u.id] = { y: y + h / 2, top: y, bottom: y + h };
  });
  /* קווי פאץ׳ — מהיחידה המקורית ליחידת היעד, בצד שמאל של הארון, במסלולים מדורגים */
  g.font = 'bold 10px Arial'; g.textAlign = 'left';
  let extY = top - 10;   /* מקור שעדיין לא יחידה בארון (סטרימר שטרם נבחר) — נקודה מסומנת מעל הארון */
  cs.forEach((c, i) => {
    let a = ubox[c.fromUnit]; const b = ubox[c.toUnit]; if (!b) return;
    if (!a) {
      const lbl = ((c.note || '').split('→')[0] || 'מקור בארון').trim().slice(0, 26);
      a = { y: extY }; extY -= 14;
      g.fillStyle = '#c96a13'; g.font = 'bold 10px Arial'; g.textAlign = 'right';
      g.fillText(lbl + ' (טרם בארון)', left + uw - 4, a.y);
    }
    const col = cableColor(c), lane = left + uw + 22 + (i % 8) * 24;
    g.strokeStyle = col; g.lineWidth = 2;
    g.beginPath(); g.moveTo(left + uw, a.y); g.lineTo(lane, a.y); g.lineTo(lane, b.y); g.lineTo(left + uw, b.y); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(left + uw, a.y, 3, 0, 7); g.fill(); g.beginPath(); g.arc(left + uw, b.y, 3, 0, 7); g.fill();
    const lb = (c.pOut ? c.pOut + '→' : '') + (c.pIn || ''); if (lb) { g.fillStyle = col; g.fillText(lb, lane + 3, (a.y + b.y) / 2 - 7); }
  });
  if (!cs.length) { g.fillStyle = '#999'; g.font = '11px Arial'; g.textAlign = 'left'; g.fillText('אין חיבורים פנימיים רשומים', left + uw + 20, top + 12); }
  return cv.toDataURL('image/png');
}
/* צילום DOM לתמונה: ה-HTML נעטף ב-SVG foreignObject עם ה-CSS של הדף. התוצאה היא
   data-URL של SVG שנכנס ל-<img> בדוח ישירות — בלי קנבס (קנבס עם foreignObject
   נחשב "נגוע" בכרום ואי אפשר לייצא אותו). משאבים חיצוניים (url/@import/img) מוסרים
   כי בתוך <img> הם חסומים ממילא. */
function repDomToPng(el, w, h) {
  return new Promise((res, rej) => {
    try {
      const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n')
        .replace(/@import[^;]*;/g, '').replace(/url\([^)]*\)/g, 'none') +
        '\n.rep-cap .runit-edit,.rep-cap .rearhint,.rep-cap .flip{display:none!important}.rep-cap{direction:rtl;font-family:Arial,Helvetica,sans-serif}';
      const clone = el.cloneNode(true);
      clone.querySelectorAll('img,video,iframe,script').forEach(x => x.remove());
      const html = new XMLSerializer().serializeToString(clone);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="rep-cap" style="width:${w}px;height:${h}px;background:#0d0f14;overflow:hidden"><style>${css.replace(/</g, '\\3c ')}</style>${html}</div></foreignObject></svg>`;
      const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      /* מוודאים שהתמונה נטענת (XML תקין) לפני שמחזירים אותה לדוח */
      const img = new Image();
      img.onload = () => res(url);
      img.onerror = e => rej(new Error('svg image failed to load'));
      img.src = url;
    } catch (e) { rej(e); }
  });
}
/* url(...) של תמונות גב → data: URL (במטמון לכל הריצה) */
window.__rearImgData = window.__rearImgData || {};
async function repInlineBg(bg) {
  let out = String(bg || '');
  for (const m of [...out.matchAll(/url\((['"]?)([^'")]+)\1\)/g)]) {
    const u = m[2]; if (u.startsWith('data:')) continue;
    if (window.__rearImgData[u] === undefined) {
      try { const b = await (await fetch(u)).blob(); window.__rearImgData[u] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(''); fr.readAsDataURL(b); }); }
      catch { window.__rearImgData[u] = ''; }
    }
    if (window.__rearImgData[u]) out = out.split(u).join(window.__rearImgData[u]);
  }
  return out;
}
/* גב הארון כמו בתכנה — שתי תמונות: חיבורים פנימיים בלבד, וקווים היוצאים מהארון בלבד */
async function repRackRearImages(rk) {
  const keep = { rear: rk.rear, min: rk.min, hideInt: rk.hideInt };
  const out = { int: '', ext: '' };
  try {
    rk.rear = true; rk.min = false; rk.hideInt = false;
    for (const f of ['int', 'ext']) {
      window.__rearFilter = f; render();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const d = document.getElementById('nd_' + rk.id); const ch = d && d.querySelector('.rearchassis');
      if (!ch) continue;
      const K = d._rearK || 1, Z = getZ() || 1, cr = ch.getBoundingClientRect();
      const w = Math.round(cr.width / (K * Z)), h = Math.round(cr.height / (K * Z));
      const clone = ch.cloneNode(true);
      clone.style.transform = 'none'; clone.style.position = 'relative'; clone.style.width = w + 'px'; clone.style.height = h + 'px';
      /* תמונות הגב (רקע CSS של היחידה) — מוטמעות כ-data: כי בתוך ה-SVG של הדוח משאבים חיצוניים חסומים */
      for (const pnl of clone.querySelectorAll('.runit-panel.photo')) pnl.style.backgroundImage = await repInlineBg(pnl.style.backgroundImage);
      out[f] = await repDomToPng(clone, w, h);
    }
  } catch (e) { console.warn('rack rear capture failed', e); }
  finally { window.__rearFilter = null; rk.rear = keep.rear; rk.min = keep.min; rk.hideInt = keep.hideInt; render(); }
  return out;
}
function repPlanSnapshot(LBL) {
  return new Promise(res => {
    if (!P.bg) return res('');
    const img = new Image();
    img.onload = () => {
      const W = P.bgW || 1400, H = Math.round(W * img.naturalHeight / img.naturalWidth);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.globalAlpha = 0.8; g.drawImage(img, 0, 0, W, H); g.globalAlpha = 1;
      /* הרקע יושב בצד ימין של קנבס העבודה (right:0, רוחב 2200) — מזיזים הכל למערכת הצירים של התמונה */
      const offX = bgLeft(), offY = bgTop();   /* התכנית יושבת בקנבס לפי bgOff — הכול מומר למערכת הצירים של התמונה */
      const cx = n => 2200 - n.x - 20 - offX, cy = n => n.y + 24 - offY;
      (P.zones || []).forEach(z => {
        g.strokeStyle = '#378ADD'; g.setLineDash([8, 5]); g.lineWidth = 2.5;
        if (z.poly) { g.beginPath(); z.poly.forEach((pt, i) => i ? g.lineTo(pt.x - offX, pt.y - offY) : g.moveTo(pt.x - offX, pt.y - offY)); g.closePath(); g.stroke(); }
        else { const b = zoneBounds(z); g.strokeRect(b.L - offX, b.T - offY, b.W, b.H); }
        g.setLineDash([]);
      });
      g.font = 'bold 12px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const kinds = new Map();   /* מקרא: סוג + חתך → צבע */
      /* שום תווית לא מסתירה תווית אחרת: כל תיבה נרשמת, ותווית חדשה מחפשת מקום פנוי */
      const boxes = [];
      const hits = (x, y, w, h) => boxes.some(b => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y);
      const claim = (x, y, w, h) => { boxes.push({ x, y, w, h }); };
      /* מוקדים תופסים מקום לפני הקווים — כדי שמספרי קווים לא ייפלו על עיגולי מוקדים */
      P.nodes.filter(n => n.kind === 'point' || n.kind === 'rack' || isSrcNode(n)).forEach(n => { const r = n.kind === 'rack' ? 18 : 13; claim(cx(n) - r, cy(n) - r, 2 * r, 2 * r); });
      P.cables.forEach(c => {
        const a = byId(c.from), b = byId(c.to); if (!a || !b || a === b) return;
        const col = cableColor(c); kinds.set(cableKindLabel(c), col);
        g.strokeStyle = col; g.lineWidth = c.type === 'multi' ? 3 : 2;
        g.setLineDash(c.inst === 'exist' ? [6, 4] : []);
        g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke();
        g.setLineDash([]);
        const lb = LBL[c.id]; if (!lb) return;
        const txt = String(lb), bw = Math.max(22, txt.length * 8 + 8), bh = 17;
        /* מועמדים לאורך הקו: אמצע, ואז מתרחקים לשני הצדדים — הראשון הפנוי זוכה */
        const ts = [0.5, 0.4, 0.6, 0.3, 0.7, 0.25, 0.75, 0.2, 0.8, 0.15, 0.85, 0.35, 0.65, 0.1, 0.9];
        let px = null, py = null;
        for (const t of ts) {
          const x = cx(a) + (cx(b) - cx(a)) * t - bw / 2, y = cy(a) + (cy(b) - cy(a)) * t - bh / 2;
          if (!hits(x, y, bw, bh)) { px = x; py = y; break; }
        }
        if (px == null) {   /* צפוף לגמרי — מזיזים בניצב לקו עד שפנוי */
          const dx = cx(b) - cx(a), dy = cy(b) - cy(a), L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          for (let k = 1; k <= 8 && px == null; k++) for (const sgn of [1, -1]) {
            const x = (cx(a) + cx(b)) / 2 + nx * sgn * k * 14 - bw / 2, y = (cy(a) + cy(b)) / 2 + ny * sgn * k * 14 - bh / 2;
            if (!hits(x, y, bw, bh)) { px = x; py = y; break; }
          }
          if (px == null) { px = (cx(a) + cx(b)) / 2 - bw / 2; py = (cy(a) + cy(b)) / 2 - bh / 2; }
        }
        claim(px, py, bw, bh);
        g.fillStyle = '#fff'; g.fillRect(px, py, bw, bh);
        g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(px, py, bw, bh);
        g.fillStyle = col; g.fillText(txt, px + bw / 2, py + bh / 2);
      });
      /* מקרא צבעים — שמאל למעלה */
      if (kinds.size) {
        g.font = '11px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle';
        const rows = [...kinds.entries()], lw = 200, lh = rows.length * 16 + 10;
        g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(8, 8, lw, lh);
        g.strokeStyle = '#ccc'; g.lineWidth = 1; g.strokeRect(8, 8, lw, lh);
        rows.forEach(([lbl, col], i) => {
          const y = 8 + 5 + 8 + i * 16;
          g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(14, y); g.lineTo(40, y); g.stroke();
          g.fillStyle = '#222'; g.fillText(lbl, 46, y);
        });
        g.font = 'bold 12px Arial'; g.textAlign = 'center';
      }
      /* מוקדים: אייקון אמיתי לכל סוג. מוקד שנופל על מוקד אחר — המספר שלו יוצא הצידה עם קו מוביל */
      const drawnPts = [];
      const nodeLabelPos = (x, y) => {
        if (!drawnPts.some(p => Math.hypot(p.x - x, p.y - y) < 24)) { drawnPts.push({ x, y }); return { x, y, lead: false }; }
        for (let k = 1; k <= 12; k++) { const ang = k * Math.PI / 4, r = 26 + Math.floor(k / 8) * 22; const lx = x + Math.cos(ang) * r, ly = y + Math.sin(ang) * r;
          if (!drawnPts.some(p => Math.hypot(p.x - lx, p.y - ly) < 24) && !hits(lx - 11, ly - 11, 22, 22)) { drawnPts.push({ x: lx, y: ly }); claim(lx - 11, ly - 11, 22, 22); return { x: lx, y: ly, lead: true }; } }
        return { x, y, lead: false };
      };
      const circle = (x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); };
      /* ארונות — אייקון ארון: מלבן כהה עם פסי U */
      P.nodes.filter(n => n.kind === 'rack').forEach(n => {
        const x = cx(n), y = cy(n);
        g.fillStyle = '#1a1e28'; g.strokeStyle = '#fff'; g.lineWidth = 2;
        g.beginPath(); g.roundRect ? g.roundRect(x - 16, y - 20, 32, 40, 5) : g.rect(x - 16, y - 20, 32, 40); g.fill(); g.stroke();
        g.strokeStyle = '#c9c2b4'; g.lineWidth = 1.2; for (let k = -12; k <= 12; k += 8) { g.beginPath(); g.moveTo(x - 11, y + k); g.lineTo(x + 11, y + k); g.stroke(); }
        g.fillStyle = '#ffcbb3'; g.font = 'bold 11px Arial'; g.fillText('R', x, y + 30 - 4);
        g.fillStyle = '#1a1e28'; g.font = 'bold 10px Arial'; g.fillText((n.name || 'ארון').slice(0, 16), x, y + 32);
        g.font = 'bold 12px Arial';
      });
      /* דרישת חשמל — צמוד למוקד, בצהוב, כמו ברשימת ההכנות. תמיד בתוך התמונה: בקצה התחתון — מעל המוקד */
      const pwrBox = (x, y) => {
        const t = '⚡ נקודת חשמל 16A-N6 · שדה סאונד', tw = t.length * 6.2 + 10;
        const inside = (bx, by) => bx >= 2 && by >= 2 && bx + tw <= W - 2 && by + 16 <= H - 2;
        /* מועמדים: מתחת, מעל, ימין, שמאל — ואז רחוק יותר. הראשון שפנוי ובתוך התמונה מנצח */
        const cands = [[x - tw / 2, y + 34], [x - tw / 2, y - 50], [x + 22, y - 8], [x - 22 - tw, y - 8],
          [x - tw / 2, y + 54], [x - tw / 2, y - 70], [x + 22, y + 14], [x - 22 - tw, y + 14], [x + 22, y - 30], [x - 22 - tw, y - 30]];
        let pos = cands.find(([bx, by]) => inside(bx, by) && !hits(bx, by, tw, 16))
          || [Math.max(2, Math.min(W - tw - 2, x - tw / 2)), Math.max(2, Math.min(H - 18, y + 34))];
        const [bx, by] = pos;
        claim(bx, by, tw, 16);
        g.fillStyle = '#fff3cd'; g.strokeStyle = '#e0a100'; g.lineWidth = 1.5; g.fillRect(bx, by, tw, 16); g.strokeRect(bx, by, tw, 16);
        /* טקסט מעורב עברית/לטינית — חייב כיוון RTL, אחרת הקנבס הופך את הסדר */
        g.direction = 'rtl'; g.fillStyle = '#7a4b00'; g.font = 'bold 10px Arial'; g.fillText(t, bx + tw / 2, by + 8); g.direction = 'ltr';
      };
      /* מקורות ופאנלים — עמדת DJ / קופסת במה / פאנל מולטי: ריבוע עם סמל */
      P.nodes.filter(n => (isSrcNode(n) || n.kind === 'panel') && n.kind !== 'point').forEach(n => {
        const x = cx(n), y = cy(n), k = n.srcKind;
        const ic = k === 'dj' ? '🎧' : k === 'inst' ? '🎸' : k === 'mic' ? '🎤' : k === 'stream' ? '🎵' : k === 'pc' ? '🖥' : k === 'phone' ? '📱' : '🎚';
        g.fillStyle = '#fff'; g.strokeStyle = '#c9502e'; g.lineWidth = 2.5;
        g.beginPath(); g.roundRect ? g.roundRect(x - 15, y - 15, 30, 30, 6) : g.rect(x - 15, y - 15, 30, 30); g.fill(); g.stroke();
        g.font = '16px Arial'; g.fillStyle = '#000'; g.fillText(ic, x, y + 1);
        g.font = 'bold 10px Arial'; g.fillStyle = '#c9502e'; g.fillText((n.name || '').replace(/·.*$/, '').trim().slice(0, 18), x, y + 26);
        if (needsPower(n)) pwrBox(x, y);
        g.font = 'bold 12px Arial';
        drawnPts.push({ x, y });
      });
      /* רמקולים, סאבים, מיקרופון */
      P.nodes.filter(n => n.kind === 'point').forEach(n => {
        const x = cx(n), y = cy(n);
        const fill = n.ptype === 'mic' ? '#0f6e56' : /סאב|\bsub\b/i.test(n.name) ? '#6c5ce7' : '#c9502e';
        const m = (n.name || '').match(/\((\d+)\)/); const num = n.ptype === 'mic' ? 'M' : (m ? m[1] : '•');
        circle(x, y, 7, fill);
        const lp = nodeLabelPos(x, y);
        if (lp.lead) { g.strokeStyle = fill; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(lp.x, lp.y); g.stroke(); }
        circle(lp.x, lp.y, 11, fill);
        g.fillStyle = '#fff'; g.fillText(num, lp.x, lp.y);
      });
      res('<h2>תכנית החיווט</h2><img src="' + cv.toDataURL('image/jpeg', 0.85) + '" style="width:100%;border:1px solid #ccc;border-radius:8px"><p class="meta">R = ריכוז מגברים · M = נקודת מדידה · מספר על קו = מספר הכבל בלוח המשיכה</p>');
    };
    img.onerror = () => res('');
    img.src = P.bg;
  });
}
/* תכנית הכיסוי: כל רמקול עם אלומת הפיזור שלו וכיוון — למתקין ברור לאן לכוון */
function repCoverSnapshot() {
  return new Promise(res => {
    if (!P.bg) return res('');
    const img = new Image();
    img.onload = () => {
      const W = P.bgW || 1400, H = Math.round(W * img.naturalHeight / img.naturalWidth);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.globalAlpha = 0.65; g.drawImage(img, 0, 0, W, H); g.globalAlpha = 1;
      const offX = bgLeft(), offY = bgTop();   /* התכנית יושבת בקנבס לפי bgOff — הכול מומר למערכת הצירים של התמונה */
      const cx = n => 2200 - n.x - 20 - offX, cy = n => n.y + 24 - offY;
      (P.zones || []).forEach(z => {
        g.strokeStyle = '#378ADD'; g.setLineDash([8, 5]); g.lineWidth = 2;
        if (z.poly) { g.beginPath(); z.poly.forEach((pt, i) => i ? g.lineTo(pt.x - offX, pt.y - offY) : g.moveTo(pt.x - offX, pt.y - offY)); g.closePath(); g.stroke(); }
        else { const b = zoneBounds(z); g.strokeRect(b.L - offX, b.T - offY, b.W, b.H); }
        g.setLineDash([]);
      });
      const R = P.scale ? Math.max(45, Math.min(240, 3.5 / P.scale)) : 90;   /* ~3.5 מ׳ אלומה */
      const spks = P.nodes.filter(n => n.kind === 'point' && (!n.ptype || n.ptype === 'speaker' || n.ptype === 'sub'));
      g.font = 'bold 12px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      spks.forEach(n => {
        const x = cx(n), y = cy(n);
        const isSub = /סאב|\bsub\b/i.test(n.name);
        const disp = isSub ? 360 : (n.disp ?? guessDisp(n.name) ?? 90);
        const aim = ((n.aim ?? 0) * Math.PI) / 180;
        g.fillStyle = isSub ? 'rgba(108,92,231,.16)' : 'rgba(201,80,46,.18)';
        g.strokeStyle = isSub ? 'rgba(108,92,231,.55)' : 'rgba(201,80,46,.6)';
        g.lineWidth = 1.5;
        if (disp >= 300) { g.beginPath(); g.arc(x, y, R * 0.7, 0, 7); g.fill(); g.stroke(); }
        else {
          const half = (Math.min(disp, 175) * Math.PI) / 360;
          g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, aim - half, aim + half); g.closePath(); g.fill(); g.stroke();
          /* חץ כיוון במרכז האלומה */
          const ax = x + Math.cos(aim) * R * 0.85, ay = y + Math.sin(aim) * R * 0.85;
          g.strokeStyle = '#c9502e'; g.lineWidth = 2.5;
          g.beginPath(); g.moveTo(x, y); g.lineTo(ax, ay); g.stroke();
          g.beginPath();
          g.moveTo(ax, ay);
          g.lineTo(ax - 9 * Math.cos(aim - 0.4), ay - 9 * Math.sin(aim - 0.4));
          g.lineTo(ax - 9 * Math.cos(aim + 0.4), ay - 9 * Math.sin(aim + 0.4));
          g.closePath(); g.fillStyle = '#c9502e'; g.fill();
        }
      });
      /* סמני הרמקולים מעל האלומות + תווית כיוון ופיזור */
      spks.forEach(n => {
        const x = cx(n), y = cy(n);
        const isSub = /סאב|\bsub\b/i.test(n.name);
        const disp = isSub ? 360 : (n.disp ?? guessDisp(n.name) ?? 90);
        g.fillStyle = isSub ? '#6c5ce7' : '#c9502e';
        g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#fff';
        const m = (n.name || '').match(/\((\d+)\)/);
        g.fillText(m ? m[1] : '•', x, y);
        if (!isSub) {
          const lbl = (n.aim ?? 0) + '° · ' + disp + '°';
          g.font = 'bold 10px Arial';
          const tw = g.measureText(lbl).width + 8;
          g.fillStyle = '#fff'; g.fillRect(x - tw / 2, y + 14, tw, 14);
          g.strokeStyle = '#c9502e'; g.lineWidth = 1; g.strokeRect(x - tw / 2, y + 14, tw, 14);
          g.fillStyle = '#c9502e'; g.fillText(lbl, x, y + 21);
          g.font = 'bold 12px Arial';
        }
      });
      res('<h2>תכנית כיסוי — כיוון ופיזור לכל רמקול</h2><img src="' + cv.toDataURL('image/jpeg', 0.85) + '" style="width:100%;border:1px solid #ccc;border-radius:8px"><p class="meta">החץ = כיוון הרמקול · האלומה = זווית הפיזור · תווית: כיוון° · פיזור° (0°=ימין, 90°=מטה) · סגול = סאב (היקפי)</p>');
    };
    img.onerror = () => res('');
    img.src = P.bg;
  });
}
async function installerReport() {
  const LBL = cableLabels();
  const planImg = await repPlanSnapshot(LBL);
  const coverImg = await repCoverSnapshot();
  const zsum = (P.zones || []).map(z => `<tr><td>${esc(z.name)}</td><td>${esc(z.usage || '—')}</td><td>${zoneAreaM(z).toFixed(0)} מ"ר</td><td>${z.ceil ?? P.room?.ceil ?? '—'} מ׳</td></tr>`).join('');
  /* מספר סידורי לכל מגבר בארון — לפי מיקום ה-U */
  const ampNo = {};
  P.nodes.filter(n => n.kind === 'rack').forEach(rk => {
    (rk.units || []).filter(u => /מגבר|amp|DNA|DPA|DYNAMIQ|PLM|MX3|PQM|IPD/i.test(u.name))
      .sort((a, b) => a.pos - b.pos)
      .forEach((u, i) => { ampNo[u.id] = { n: i + 1, pos: u.pos }; });
  });
  /* חיבורים פנימיים בארון: פאץ׳ בין יחידות (סטרימר→פרוססור, פרוססור→מגברים) */
  const rackInternal = rk => {
    const cs = P.cables.filter(c => c.from === rk.id && c.to === rk.id);
    if (!cs.length) return '<p class="meta">אין חיבורים פנימיים רשומים בארון הזה</p>';
    const un = id => { const u = (rk.units || []).find(x => x.id === id); return u ? shortModel(u.name) + (typeof u.pos === 'number' ? ' · U' + (u.pos + 1) : '') : '—'; };
    return `<table><tr><th>מ־ (יחידה · יציאה)</th><th>אל (יחידה · כניסה)</th><th>סוג</th><th>הערה</th></tr>${cs.map(c => `<tr>
      <td>${esc(un(c.fromUnit))}${c.pOut ? ' · ' + esc(c.pOut) : ''}</td><td>${esc(un(c.toUnit))}${c.pIn ? ' · ' + esc(c.pIn) : ''}</td>
      <td><span style="color:${cableColor(c)};font-weight:700">${cableKindLabel(c)}</span></td><td>${esc((c.note || '').slice(0, 60))}</td></tr>`).join('')}</table>`;
  };
  const rackImgs = {};
  for (const rk of P.nodes.filter(n => n.kind === 'rack')) {
    const real = await repRackRearImages(rk);
    rackImgs[rk.id] = (real.int || real.ext) ? real : { int: '', ext: '', fallback: (() => { try { return repRackSnapshot(rk, LBL); } catch (e) { return ''; } })() };
  }
  const racks = P.nodes.filter(n => n.kind === 'rack').map(rk => `
    <h3>🗄 ${esc(rk.name)} · ${rk.ru}U</h3>
    ${rackImgs[rk.id] && rackImgs[rk.id].int ? `<h4 style="margin:6px 0 2px">🔌 חיבורים פנימיים בארון — מקורות → פרוססור → מגברים</h4>
      <p class="meta">פאץ׳ בתוך הארון בלבד. כל קו מסומן במספרו על שני המחברים.</p>
      <img src="${rackImgs[rk.id].int}" style="max-width:100%;border:1px solid #ddd;border-radius:6px;margin:4px 0 8px">` : ''}
    ${rackImgs[rk.id] && rackImgs[rk.id].ext ? `<h4 style="margin:6px 0 2px">🔊 קווים היוצאים מהארון — אל הרמקולים והעמדות</h4>
      <p class="meta">כל קו יוצא מהמחבר שלו עם מספרו; המספר תואם ללוח המשיכה ולתכנית החיווט.</p>
      <img src="${rackImgs[rk.id].ext}" style="max-width:100%;border:1px solid #ddd;border-radius:6px;margin:4px 0 8px">` : ''}
    ${rackImgs[rk.id] && rackImgs[rk.id].fallback ? `<img src="${rackImgs[rk.id].fallback}" style="max-width:100%;border:1px solid #ddd;border-radius:6px;margin:4px 0 8px">` : ''}
    <h4 style="margin:6px 0 2px">חיבורים פנימיים בארון — טבלה</h4>${rackInternal(rk)}
    <h4 style="margin:10px 0 2px">סדר הרכבה</h4>
    <p class="meta">סדר סטנדרטי מלמעלה למטה: נגנים/מקורות → פרוססורים וניתוב → מגברים. "גב" = מקור פריסת המחברים: ✓ מספריית גבי המוצרים, ⚠ ניחוש — יש לאמת מול המכשיר.</p>
    <table><tr><th>מיקום U</th><th>יחידה</th><th>גובה</th><th>גב</th></tr>
      ${(rk.units || []).slice().sort((a, b) => a.pos - b.pos).map(u => `<tr><td>${u.pos + 1}–${u.pos + u.u}</td><td>${ampNo[u.id] ? '<b>מגבר ' + ampNo[u.id].n + '</b> · ' : ''}${esc(u.name)}</td><td>${u.u}U</td><td>${rearVerified(u.name) ? '<span style="color:#0f6e56;font-weight:700">✓ מהספרייה</span>' : '<span style="color:#c1121f;font-weight:700">⚠ לא מאומת</span>'}</td></tr>`).join('') || '<tr><td colspan="4">ריק</td></tr>'}
    </table>`).join('');
  const spk = P.nodes.filter(n => n.kind === 'point' && (!n.ptype || n.ptype === 'speaker' || n.ptype === 'sub')).map(n => `
    <tr><td>${esc(n.name.slice(0, 40))}</td><td>${esc((n.sub || '').slice(0, 24))}</td><td>${n.hgt ?? '—'} מ׳</td><td>${esc(n.mount || '—')}</td><td>${n.aim != null ? n.aim + '°' : '—'}</td><td>${esc((typeof spkConnTxt === 'function' && spkConnTxt(nodeFullName(n))) || '—')}</td></tr>`).join('');
  const spkNumOf = id => { const n0 = byId(id); const m0 = n0 && (n0.name || '').match(/\((\d+)\)/); return m0 ? m0[1] : ''; };
  /* לוח המשיכה = קווים שנמשכים בחלל. פאץ׳ פנימי בארון (מ=אל) שייך לגב הארון, לא למשיכה */
  const isInternal = c => c.from === c.to;
  const cbl = P.cables.filter(c => !isInternal(c)).map(c => {
    const conns = (c.conn ? (CONNS[c.conn]?.n || c.conn) : '') + (c.conn2 && c.conn2 !== c.conn ? ' ← ' + (CONNS[c.conn2]?.n || c.conn2) : '');
    return `<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${cableColor(c)};vertical-align:middle;margin-left:4px"></span><b>${LBL[c.id]}</b></td><td style="text-align:center"><b>${spkNumOf(c.to) || '—'}</b></td><td>${esc(endNameTxt(c.from, c.fromUnit))}${c.pOut ? ' · ' + esc(c.pOut) : c.fromHole ? ' · חור ' + c.fromHole : ''}</td>
      <td>${esc(endNameTxt(c.to, c.toUnit))}${c.pIn ? ' · ' + esc(c.pIn) : c.toHole ? ' · חור ' + c.toHole : ''}</td>
      <td><span style="color:${cableColor(c)};font-weight:700">${cableKindLabel(c)}</span>${c.cores ? ' ×' + c.cores : ''}</td><td>${c.len ? c.len + ' מ׳' : '—'}</td>${(() => { const cd = typeof conduitFor === 'function' ? conduitFor(c) : null; return `<td style="text-align:center">${cd ? '<b>' + cd.mm + '</b> מ״מ<br><small style="color:#888">' + esc(cd.why) + '</small>' : '—'}</td>`; })()}<td>${esc(conns)}</td>
      <td>${c.inst === 'exist' ? 'קיים' : c.inst === 'pull' ? 'העברה' : 'חדש'}</td><td>${esc(c.note || '')}</td></tr>`;
  }).join('');
  const items = impItems.filter(it => it.on !== false).map(it => {
    const u = (typeof erpImg === 'function' && erpImg(it.key)) || (typeof modelImg === 'function' && modelImg(it.name)) || '';
    return `<tr><td style="width:46px;text-align:center">${u ? `<img src="${esc(u)}" style="width:42px;height:42px;object-fit:contain">` : ''}</td><td>${esc(it.name.slice(0, 55))}</td><td>${esc(it.key || '—')}</td><td>${it.qty}</td><td>${it.zones ? esc(Object.keys(it.zones).join(', ')) : '—'}</td></tr>`;
  }).join('');
  const rackConn = (() => {
    const heads = P.cables.filter(c => c.pOut && c.fromUnit);
    if (!heads.length) return '';
    const by = {};
    heads.forEach(c => {
      const rk = byId(c.from); const u = rk && (rk.units || []).find(x => x.id === c.fromUnit);
      const a = u && ampNo[u.id];
      const lbl = u ? `מגבר ${a ? a.n : '?'} · ${shortModel(u.name)}${a ? ` · U${a.pos + 1}` : ''}` : 'מגבר';
      const k = (u ? u.id : 'x') + '|' + c.pOut + '|' + lbl;
      (by[k] = by[k] || []).push(c);
    });
    const spN = id => { const n0 = byId(id); const m0 = n0 && (n0.name || '').match(/\((\d+)\)/); return m0 ? m0[1] : '—'; };
    const trs = Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([k, cs]) => {
      const parts = k.split('|'); const out = parts[1], amp = parts[2];
      return cs.map((c, i) => { const tn = byId(c.to);
        return `<tr>${i === 0 ? `<td rowspan="${cs.length}" style="font-weight:800">${esc(amp)}</td><td rowspan="${cs.length}" style="font-weight:700">${esc(out)}</td>` : ''}<td style="text-align:center"><b>${LBL[c.id] || ''}</b></td><td style="text-align:center"><b>${spN(c.to)}</b></td><td>${esc(tn ? tn.name.slice(0, 40) : '')}</td></tr>`; }).join('');
    }).join('');
    return `<h2>חיבורי קווים לארון — איזה רמקול, דרך איזה קו, לאיזה מגבר</h2>
      <p class="meta">כל שורה = קו אחד: מהמגבר והיציאה שבצד ימין, דרך הקו הממוספר, אל הרמקול הממוספר בתכנית.</p>
      <table><tr><th>מגבר</th><th>יציאה</th><th>קו מס׳</th><th>רמקול מס׳</th><th>רמקול</th></tr>${trs}</table>`;
  })();
  const spkCnt = P.nodes.filter(n => n.kind === 'point' && (!n.ptype || n.ptype === 'speaker' || n.ptype === 'sub')).length;
  const rackN = P.nodes.find(n => n.kind === 'rack');
  const ampCnt = P.nodes.filter(n => n.kind === 'rack').reduce((s2, rk) => s2 + (rk.units || []).filter(u => /מגבר|amp|DNA|DPA|DYNAMIQ|PLM|MX3|PQM|IPD/i.test(u.name)).length, 0);
  const prPull = (store.installRates || []).find(r => r.k === 'pull');
  const pullCharged = !!(prPull && !prPull.off);
  const repHtml = `<!doctype html><html dir="rtl" lang="he"><head><meta charset="utf-8"><title>דוח הכנות, תשתיות ותכנית פרויקט — ${esc(P.name)}</title>
    <style>body{font-family:-apple-system,'Segoe UI',Arial;margin:24px;color:#1a1e28;font-size:12.5px}
    h1{font-size:20px;border-bottom:3px solid #c9502e;padding-bottom:6px}h2{font-size:16px;margin:22px 0 6px;background:#f4f2ec;padding:5px 10px;border-radius:7px}h3{font-size:13.5px;margin:12px 0 4px}
    table{border-collapse:collapse;width:100%;margin-bottom:8px}th,td{border:1px solid #ccc;padding:4px 7px;text-align:right;font-size:11.5px}th{background:#f4f2ec}
    .meta{color:#777;font-size:11px}@media print{h2{break-after:avoid}}</style></head><body>
    <h1>🔧 דוח הכנות, תשתיות ותכנית פרויקט — ${esc(P.name)}</h1>
    <p class="meta">הופק ${new Date().toLocaleString('he-IL')} · KO Projects V2</p>

    <h2>על הפרויקט</h2>
    <p style="font-size:13px;line-height:1.7">
      ${(P.zones || []).length} אזורי סאונד · <b>${spkCnt}</b> רמקולים וסאבים · ארון "${esc((rackN || {}).name || '—')}" עם <b>${ampCnt}</b> מגברים · <b>${P.cables.length}</b> קווים בתכנית.</p>
    <table><tr><th>אזור</th><th>תכלית</th><th>שטח</th><th>תקרה</th></tr>${zsum || '<tr><td colspan="4">—</td></tr>'}</table>

    <h2>⚡ הכנות חשמל ותשתית — דרישות מחייבות (ביצוע ע"י חשמלאי מוסמך, לפני יום ההתקנה)</h2>
    <h3>הזנת חשמל</h3>
    <ul style="margin:4px 0;padding-right:18px;line-height:1.75">
      <li><b>שדה חשמל נפרד למערכת הסאונד — דרישת מינימום:</b> בלוח החשמל יוקצה שדה ייעודי לסאונד בלבד — מאמ"ת ראשי לסאונד בלבד ומפסק פחת לסאונד בלבד. אין לשתף את השדה עם אף צרכן אחר.</li>
      ${P.nodes.filter(n => n.kind === 'rack').map(rk => { const r = rackPowerReq(rk); return `<li style="background:#fff3cd;border-radius:6px;padding:2px 6px"><b>⚡ ארון "${esc((rk.name || 'ארון').slice(0, 30))}":</b> ${r.txt} <small>(${r.why})</small></li>`; }).join('')}
      ${P.nodes.filter(needsPower).map(n => `<li style="background:#fff3cd;border-radius:6px;padding:2px 6px"><b>⚡ ${isDjNode(n) ? 'עמדת DJ' : 'מוקד'} — "${esc((n.name || '').slice(0, 30))}":</b> ${DJ_POWER_TXT} (אותו מאמ"ת/RCD של מערכת הסאונד — לא משדה התאורה או השקעים הכלליים). המיקום מסומן ⚡ על תכנית החיווט.</li>`).join('')}
      <li><b>כל צרכני הסאונד מאותו שדה:</b> שקעי ארון המגברים וכן עמדת הנגינה / עמדת ה-DJ יוזנו כולם מאותו שדה הסאונד. הזנה מעורבת גורמת להפרשי הארקה, זמזומים ותקלות.</li>
    </ul>
    <h3>פירוט דרישות חשמל — לחשמלאי</h3>
    <table><tr><th>מיקום</th><th>דרישה</th><th>הסבר</th></tr>
      ${P.nodes.filter(n => n.kind === 'rack').map(rk => { const r = rackPowerReq(rk); return `<tr><td>🗄 ארון "${esc((rk.name || 'ארון').slice(0, 30))}"</td><td><b>${r.txt}</b></td><td>${r.why} · שקעי הארון בגובה גב הארון</td></tr>`; }).join('')}
      ${P.nodes.filter(needsPower).map(n => `<tr><td>${isDjNode(n) ? '🎧 עמדת DJ' : n.kind === 'panel' ? '🎚 מוקד' : '📍 מוקד'} "${esc((n.name || '').slice(0, 30))}"</td><td><b>${DJ_POWER_TXT}</b></td><td>${isDjNode(n) ? 'עמדת נגינה' : 'מוקד עם מולטי / חשמל'} — מסומן ⚡ על תכנית החיווט</td></tr>`).join('')}
      ${!P.nodes.some(n => n.kind === 'rack') && !P.nodes.some(needsPower) ? '<tr><td colspan="3">— אין ארון ואין מוקד שדורש נקודת חשמל —</td></tr>' : ''}
    </table>
    <p class="meta">הכלל: עד 3 מגברים + פרוססור = הזנה 16A-N6 בגובה גב הארון · יותר מ-3 מגברים = הזנה 3×16A (3×N4). כל עמדת נגינה או מוקד חיצוני עם מולטי / חשמל יכול לדרוש נקודת חשמל באותם תנאים (נבחר בתכונות המוקד). הכול משדה הסאונד בלבד.</p>
    <h3>הכנת קווי הרמקולים${pullCharged ? '' : ' — ההעברות אינן כלולות בהצעה ומבוצעות באחריות הלקוח'}</h3>
    <ul style="margin:4px 0;padding-right:18px;line-height:1.75">
      <li><b>צינורות:</b> קוטר לפי עמודת "צינור" בלוח משיכת הכבלים (${typeof CONDUIT_RULES !== 'undefined' ? CONDUIT_RULES.rules.map(r => r.cable + '→' + r.conduit).join(', ') : ''}; מולטי, ריכוז וקופסאות מולטי → 50 מ״מ). <b>${typeof CONDUIT_RULES !== 'undefined' ? esc(CONDUIT_RULES.pullWire) : ''}</b></li>
      <li><b>א · תוואי מסודר:</b> הקווים יושחלו בצינור מגן, בצינור שרשורי או בתעלת תקשורת — לא בצמוד לקווי חשמל (הצלבה ב-90° בלבד).</li>
      <li><b>ב · נקודת רמקול / סאב:</b> הקו יגיע לנקודה המסומנת בגובה המבוקש ותושאר בו יתרה של כ-1 מ׳ לפחות מנקודת הציון. לדוגמה: גובה 260 — הקו יוצא ב-260 עם רזרבה של ≥1 מ׳.</li>
      <li><b>ג · נקודת ארון המגברים:</b> כל הקווים המגיעים לארון ירדו עד הרצפה שמתחת לארון, ותושאר בהם יתרה של כ-2 מ׳ לפחות לכל קו.</li>
      <li><b>ד · סימון:</b> כל קו יסומן בשני קצותיו לפי המספור המופיע בתכנית החיווט ובלוח המשיכה שבדוח זה.</li>
      <li><b>ה · שלמות הקו:</b> לא יבוצעו הארכות או חיבורי ביניים על הדרך בשום צורה — קו רציף מקצה לקצה.</li>
    </ul>


    ${planImg}
    <h2>לוח משיכת כבלים</h2><table><tr><th>קו מס׳</th><th>רמקול מס׳</th><th>מ־</th><th>אל</th><th>סוג</th><th>אורך</th><th>צינור</th><th>מחברים</th><th>סטטוס</th><th>הערה</th></tr>${cbl || '<tr><td colspan="10">—</td></tr>'}</table>
    <p class="meta">קוטר צינור לפי הכבל: ${typeof CONDUIT_RULES !== 'undefined' ? CONDUIT_RULES.rules.map(r => r.cable + ' → ' + r.conduit).join(' · ') + ' · מולטי, כניסה לריכוז וקופסאות מולטי → 50' : ''}. <b>${typeof CONDUIT_RULES !== 'undefined' ? esc(CONDUIT_RULES.pullWire) : ''}</b></p>

    ${coverImg}
    <h2>רמקולים — תלייה וכיוון</h2><table><tr><th>רמקול</th><th>מיקום</th><th>גובה</th><th>תושבת</th><th>כיוון</th><th>מחברים בגב · פינים</th></tr>${spk || '<tr><td colspan="6">—</td></tr>'}</table>
    ${rackConn}
    <h2>ארונות — סדר הרכבה</h2>${racks || '<p>אין ארונות</p>'}
    <h2>כתב כמויות</h2><table><tr><th></th><th>פריט</th><th>מק"ט</th><th>כמות</th><th>אזור</th></tr>${items || '<tr><td colspan="5">—</td></tr>'}</table>

    </body></html>`;
  /* חלון קופץ נחסם בדפדפנים משובצים — הדוח נפתח בשכבה בתוך הדף עם הדפסה מ-iframe */
  const old2 = document.getElementById('repOv'); if (old2) old2.remove();
  const ov = document.createElement('div');
  ov.id = 'repOv';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(20,24,32,.55);z-index:130;display:flex;align-items:center;justify-content:center';
  ov.innerHTML = `<div style="background:#fff;border-radius:14px;width:min(960px,96vw);height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 16px 48px rgba(0,0,0,.4)">
    <div style="display:flex;gap:8px;align-items:center;padding:10px 14px;background:#1a1e28;color:#fff">
      <b style="flex:1">🔧 דוח הכנות, תשתיות ותכנית פרויקט — ${esc(P.name.slice(0, 22))}</b>
      <button id="repPrint" style="background:#c9502e;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-weight:700;cursor:pointer">🖨 הדפסה / PDF</button>
      <button id="repClose" style="background:transparent;border:none;color:#fff;font-size:17px;cursor:pointer">✕</button></div>
    <iframe id="repIfr" style="flex:1;border:none;width:100%"></iframe></div>`;
  document.body.appendChild(ov);
  const ifr = ov.querySelector('#repIfr');
  ifr.onload = () => { try { if (window.i18nDoc) window.i18nDoc(ifr.contentDocument); } catch (e) {} };   /* באנגלית: שכבת התרגום לא רואה מסמך נפרד */
  ifr.srcdoc = repHtml;
  ov.querySelector('#repPrint').onclick = () => { try { ifr.contentWindow.focus(); ifr.contentWindow.print(); } catch (e) { window.print(); } };
  ov.querySelector('#repClose').onclick = () => ov.remove();
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
}
