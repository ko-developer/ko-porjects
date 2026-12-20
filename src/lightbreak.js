/* ===================================================================================
   🎨 פירוק תמונה לרשימת פנסים — הדמיה / צילום במה → רשימת ציוד עם כמויות → פנסים מהקטלוג של KO → הצעת התאורה.
   אורי, 20.12.2026: "זה ממשק שלוקח תמונה ומפרק אותה לרשימת פנסים. אני רוצה שתשתול באשף התאורה בשלב העלאת תכנית
   כאפשרות להעלאת תמונה שממנה נוכל לקבוע את הכמויות הרצויות ולבחור את הפנסים המתאימים."
   המקור: הכלי העצמאי lighting-breakdown (server.mjs, פרומפט v5 + הסכמה + 4 חיתוכים מוגדלים) — כאן אותו פרומפט ואותה סכמה,
   דרך /api/ai של האפליקציה (claudeMsg עם פלט מובנה), וההכנה של התמונה (הקטנה + חיתוכים) נעשית בדפדפן על canvas.
   התוצאה נשמרת ב-P.lightBreak (שורות, כמויות, מק"טים). התמונה עצמה לא נשמרת בפרויקט (כבדה): כשהיא תכנית הרקע היא
   נלקחת מ-P.bg, אחרת היא בזיכרון עד רענון הדף ואז טוענים אותה שוב רק כדי לראות את הסימונים.
   בחירת המוצר: הצעות מספריית התאורה (LIGHT_FIXTURES) לפי סוג, מילות מפתח בשם, מספר עדשות והספק — בלי להמציא;
   שורה בלי מוצר לא נכנסת להצעה. פריט לא פעיל בחשבשבת לא מוצע (erpInactive).
   =================================================================================== */
var LBK = null;   /* החלון הפתוח: { img, src:'file'|'bg', name, view:'form'|'res', stage, model, detail, busy, t0, err, sel } */
/* מחירים ל-1M טוקנים ($) — מ-models.json של הכלי (נבדקו 14.12.2026); לחישוב עלות הניתוח בלבד */
const LBK_MODELS = [
  { id: 'claude-opus-5-5', l: 'Claude Opus 5.5', in: 4, out: 20 },
  { id: 'claude-sonnet-5-5', l: 'Claude Sonnet 5.5', in: 2, out: 10 },
  { id: 'claude-fable-5-2', l: 'Claude Fable 5.2', in: 8, out: 40 }
];
const LBK_COL = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#0aa5a5', '#f032e6', '#9a6324', '#008080', '#c9a400', '#800000', '#000075', '#6b8e23', '#d2691e'];
/* קטגוריות הפירוק → איפה מחפשים בספרייה. kinds = סוגי הספרייה (הראשון = הטבעי; המילים בשם המוצר ב-LBK_KW),
   place = הסוג של המוקד כשמציבים על התכנית, bySize = הכמות שזוהתה אינה יחידת המכירה (מטר / מ"ר / מקטע), off = כבוי כברירת מחדל */
const LBK_CAT = {
  moving_wash: { l: 'ראש נע — ווש', kinds: ['moving'], place: 'moving' },
  moving_spot: { l: 'ראש נע — ספוט', kinds: ['moving'], place: 'moving' },
  moving_beam: { l: 'ראש נע — בים', kinds: ['moving'], place: 'moving' },
  moving_hybrid: { l: 'ראש נע — היברידי', kinds: ['moving'], place: 'moving' },
  moving_wash_beam_pixel: { l: 'ראש נע — ווש / בים פיקסל', kinds: ['moving'], place: 'moving' },
  strobe_blinder: { l: 'סטרוב / בלינדר', kinds: ['static', 'effect'], place: 'static' },
  pixel_effect: { l: 'אפקט פיקסל', kinds: ['static', 'effect', 'strip'], place: 'static' },
  led_bar_batten: { l: 'בר לד', kinds: ['static', 'effect'], place: 'static' },
  par_flood_uplight: { l: 'פאר / הצפה / אפלייט', kinds: ['static'], place: 'static' },
  profile_conventional: { l: 'ליקו / פרנל', kinds: ['static', 'moving'], place: 'static' },
  led_screen: { l: 'מסך LED', screen: true, bySize: true },
  led_tape_neon: { l: 'סטריפ / ניאון', kinds: ['strip', 'psu'], bySize: true },
  laser: { l: 'לייזר', kinds: ['effect', 'static'], place: 'effect' },
  atmospherics_fx: { l: 'עשן / אפקטים', kinds: ['effect'], place: 'effect' },
  truss_rigging: { l: 'טראס / תלייה', kinds: ['truss'], bySize: true, off: true },
  architectural: { l: 'תאורה אדריכלית', kinds: ['arch'] },
  non_lighting: { l: 'לא תאורה', none: true, off: true },
  manual: { l: 'נוסף ידנית', kinds: [] }
};
/* i18n-ignore */
/* מילים בשם המוצר שמעידות על הסוג — לחיפוש בספרייה, לא טקסט ממשק */
const LBK_KW = {
  moving_wash: ['WASH', 'ווש', 'שטיפה', 'AURA'],
  moving_spot: ['SPOT', 'ספוט'],
  moving_beam: ['BEAM', 'בים'],
  moving_hybrid: ['היברידי', 'HYBRID', 'BSW'],
  moving_wash_beam_pixel: ['PIXEL', 'פיקסל', 'WASH', 'ווש'],
  strobe_blinder: ['סטרוב', 'STROBE', 'בליינדר', 'בלינדר', 'BLINDER', 'פליקר', 'FLASH'],
  pixel_effect: ['פיקסל', 'PIXEL', 'PIX'],
  led_bar_batten: ['בר', 'BAR', 'SUNSTRIP', 'PIX'],
  par_flood_uplight: ['פאר', 'PAR', 'אפלייט', 'UPLIGHT'],
  profile_conventional: ['ליקו', 'PROFILE', 'פרנל', 'FRESNEL', 'תומס'],
  led_tape_neon: ['סטריפ', 'ניאון', 'NEON', 'STRIP'],
  laser: ['לייזר', 'LASER'],
  atmospherics_fx: ['עשן', 'HAZE', 'הייזר', 'FOG', 'ערפל'],
  truss_rigging: ['טראס']
};
const LBK_SUB = [['WASH', 'ווש', 'שטיפה'], ['SPOT', 'ספוט'], ['BEAM', 'בים']];
/* מסך LED אמיתי בקטלוג ה-ERP: השם נפתח ב"מסך לד" (לא טלוויזיה, לא בקר / קבינט / מודול חילוף) */
const LBK_SCREEN_RE = /^\s*מס(?:ך|כי)\s*ה?לד/, LBK_SCREEN_NOT = /טלויזיה|טלוויזיה|SKYWORTH/i;
const LBK_PITCH_RE = /(?:\bP\s?|פי?ט?ץ\s*)(\d{1,2}(?:\.\d+)?)/gi, LBK_FLEX_RE = /גמיש|flex|curve|עגול|קשת/i, LBK_OUT_RE = /outdoor|חיצוני|מוגן מים|IP6/i;
/* i18n-ignore-end */
const LBK_RENDER = { ai_render: 'הדמיית AI', '3d_render': 'הדמיית תלת-ממד', photo: 'צילום', sketch: 'סקיצה' };
const LBK_CONF = { high: ['ביטחון גבוה', '#0f6e56', '#e6f4ee'], medium: ['ביטחון בינוני', '#8a5a00', '#fdf3dc'], low: ['לבדיקה', '#a32222', '#fdeeee'] };

/* ---------- הסכמה והפרומפט — כמו בכלי (PROMPT_VERSION v5) ---------- */
const LBK_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['render_type', 'scale_assumption_he', 'summary_he', 'items', 'notes_he'],
  properties: {
    render_type: { type: 'string', enum: ['ai_render', '3d_render', 'photo', 'sketch', 'unknown'] },
    scale_assumption_he: { type: 'string' }, summary_he: { type: 'string' }, notes_he: { type: 'string' },
    items: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      required: ['category', 'type_he', 'type_en', 'count', 'confidence', 'zone_he', 'lens_count', 'optics_he', 'source_spec', 'evidence_he', 'size_estimate', 'market_models', 'outline', 'units'],
      properties: {
        category: { type: 'string', enum: Object.keys(LBK_CAT).filter(k => k !== 'manual') },
        type_he: { type: 'string' }, type_en: { type: 'string' }, count: { type: 'integer' },
        confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        zone_he: { type: 'string' }, lens_count: { type: 'integer' }, optics_he: { type: 'string' }, source_spec: { type: 'string' },
        evidence_he: { type: 'string' }, size_estimate: { type: 'string' },
        market_models: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['brand', 'model'], properties: { brand: { type: 'string' }, model: { type: 'string' } } } },
        outline: { type: 'string', enum: ['rect', 'ellipse'] },
        units: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['x1', 'y1', 'x2', 'y2'], properties: { x1: { type: 'number' }, y1: { type: 'number' }, x2: { type: 'number' }, y2: { type: 'number' } } } }
      } } }
  }
};
/* i18n-ignore */
function lbkPrompt({ width, height, stage, crops }) {
  const facts = [];
  if (stage && stage.width_m) facts.push(`stage/wall width ≈ ${stage.width_m} m`);
  if (stage && stage.height_m) facts.push(`trim / ceiling height ≈ ${stage.height_m} m`);
  if (stage && stage.notes) facts.push(`notes from the client: ${stage.notes}`);
  return `You are a senior lighting designer and rental-house equipment planner.
The images show a lighting / stage design, often an AI-generated render a client wants built for real.
Break it down into a bill of equipment that would reproduce the LOOK in a real venue.

Image 1 is the full design, ${width}x${height} px.${crops ? `
Images 2-5 are enlarged, overlapping crops of image 1 (2 = top-right, 3 = top-left, 4 = bottom-right, 5 = bottom-left). Use them only to see detail: count fixtures and lenses, read small sources. A fixture seen in two crops is ONE fixture. All coordinates refer to image 1.` : ''}
${facts.length ? 'Known facts: ' + facts.join('; ') + '.' : 'No dimensions given: estimate scale from people, doors, furniture, stage height (~0.6-1 m) and box truss (30 cm); say what you assumed.'}

Work method (do it silently, then answer):
1. Scan the image zone by zone and list EVERY light-emitting or lit object: each truss / ceiling row left to right, backdrop and wall, LED surfaces, columns and pillars, stage edge and risers, floor, side walls, bar and architecture. Small sources (strobes, blinders, uplights, tape, dots) are easy to miss: look for them on purpose.
2. Then infer fixtures you cannot see from their effect: gobo patterns on surfaces => spots with gobos; sharp parallel shafts => beams; soft colour pools => washes; haze => hazer.
3. Then build the list.

Rules:
- One item per distinct fixture TYPE in one ZONE. If units of the same type have different lens counts, split them into separate items.
- count = number of units. "units" = one box per counted unit, so units.length == count: x1,y1 = top-left and x2,y2 = bottom-right corner in image 1 pixels (origin top-left). The box must wrap the WHOLE physical object tightly: the full fixture head, the full length of a batten or pixel bar, the whole screen, the whole tape run or truss span. Not just its brightest spot. outline = "ellipse" for round objects (round screens, rings, round fixture faces), "rect" for everything else. Inferred-but-unseen fixtures get empty units and low/medium confidence.
- lens_count: count the individual LED lenses / cells you can see on ONE unit's front face (e.g. 7, 12, 19, 37). A single big front lens = 1. Not applicable (screens, tape, truss, haze) = 0. If you cannot resolve them, estimate from the face layout and say "הערכה" in optics_he.
- optics_he: the face layout in Hebrew (e.g. "19 עדשות בסידור משושה, טבעת חיצונית של 12", "עדשה קדמית אחת קטנה", "פאנל מלבני עם 4 שורות LED").
- source_spec: the matching real-world engine in short English (e.g. "19x40W RGBW zoom", "350W LED spot", "7R 230W discharge beam", "P2.6 indoor LED", "2700K LED tape 14W/m"), "" when not relevant.
- Tell washes (many LED lenses or big fresnel, soft field), spots (single lens, gobos, sharp edge), beams (small head, very narrow parallel shaft), hybrids, strobes/blinders (rectangular panels), pixel/dot effects, LED battens, pars/uplights and LED video surfaces (content, textures, video shapes) apart.
- Fixture or video content? Decide case by case from what the image shows; never assume either way. Signs of a REAL fixture: it throws light outside the screen surface (beams or shafts in haze, a halo or glow past its edge, light on the floor, truss or people, reflections), it is brighter and whiter than the content around it, or it has a visible housing, depth or a lens. Signs of VIDEO CONTENT: it stays flat inside the screen's surface, matches the screen's texture or pixel pitch, and lights nothing around it. When the signs are clear, list it as fixtures (usually pixel_effect, one box per unit) or leave it as content. When they are not clear, still list it as its own item with confidence "low", start evidence_he with "לבדיקה:" and say what points each way; do not drop it and do not fold it into the screen.
- Size check before naming a type: estimate each object's real size against known references in the same image (box truss 30 cm, a moving head about 40-50 cm tall, a door about 2.1 m, stage height, the screens' diameter). Pixel/dot effects are small: single cells of about 2-15 cm, usually in bars or strings. A bright rectangular face of roughly 25-60 cm with a diffused white or coloured front is a strobe / blinder / hybrid strobe panel (e.g. Martin Atomic 3000 LED, GLP JDC1, Chauvet Color STRIKE M) even when it sits inside a screen or over a coloured wash, not a pixel. Write the estimated size of one unit in size_estimate (e.g. "כ-50×30 ס״מ ליחידה").
- AI renders contain impossible or invented fixtures: map each one to the closest real product and say so in evidence_he.
- market_models: 2-3 real, currently common products that match the lens count and engine (brand + model), most common first. Mainstream touring/rental brands (Robe, Martin, Claypaky, Chauvet Professional, Ayrton, GLP, Elation) plus one budget/generic option when relevant.
- size_estimate: physical size: screens in metres / sqm, tape and truss in metres, and for fixtures the estimated size of one unit.
- Ignore furniture and décor; speakers and DJ booth go under non_lighting.
- All *_he fields in Hebrew; type_en and source_spec in English. Be concise.`;
}
/* i18n-ignore-end */

/* ---------- הכנת התמונה (בדפדפן): התמונה המלאה בגודל שהמודל רואה בלי הקטנה נוספת + 4 חיתוכים חופפים מוגדלים ---------- */
/* הגודל שהדרגה הגבוהה של Claude משאירה כמות שהיא: צלע ארוכה עד 2576px ועד 4784 אריחים של 28px */
function lbkFit(w, h, maxEdge = 2576, maxTok = 4784) {
  const fits = (a, b) => Math.ceil(a / 28) * 28 <= maxEdge && Math.ceil(b / 28) * 28 <= maxEdge && Math.ceil(a / 28) * Math.ceil(b / 28) <= maxTok;
  if (fits(w, h)) return [w, h];
  if (h > w) { const [b, a] = lbkFit(h, w, maxEdge, maxTok); return [a, b]; }
  const asp = w / h; let lo = 1, hi = w;
  while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (fits(mid, Math.max(Math.round(mid / asp), 1))) lo = mid; else hi = mid; }
  return [lo, Math.max(Math.round(lo / asp), 1)];
}
async function lbkPrep(url, detail) {
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('התמונה לא נטענה — נסה קובץ JPG / PNG אחר')); i.src = url; });
  const W0 = im.naturalWidth, H0 = im.naturalHeight; if (!W0 || !H0) throw new Error('התמונה ריקה');
  const cut = (sx, sy, sw, sh, dw, dh) => { const c = document.createElement('canvas'); c.width = dw; c.height = dh; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, dw, dh); g.imageSmoothingQuality = 'high'; g.drawImage(im, sx, sy, sw, sh, 0, 0, dw, dh); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; };
  const [w, h] = lbkFit(W0, H0), out = { w, h, main: cut(0, 0, W0, H0, w, h), crops: [] };
  if (detail) {
    const tw = Math.round(W0 * 0.56), th = Math.round(H0 * 0.56), k = 1536 / Math.max(tw, th);
    for (const [x, y] of [[W0 - tw, 0], [0, 0], [W0 - tw, H0 - th], [0, H0 - th]]) out.crops.push(cut(x, y, tw, th, Math.round(tw * k), Math.round(th * k)));   /* ימין-עליון, שמאל-עליון, ימין-תחתון, שמאל-תחתון */
  }
  return out;
}

/* ---------- התאמת מוצר מהקטלוג ---------- */
/* "19x40W RGBW zoom" → { n: 19, w: 760 } · "350W LED spot" → { n: 0, w: 350 } */
function lbkEngine(s) {
  s = String(s || ''); let m = s.match(/(\d+)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*W/i); if (m) return { n: +m[1], w: +m[1] * +m[2] };
  m = s.match(/(\d+(?:\.\d+)?)\s*W(?![a-z])/i); return { n: 0, w: m ? +m[1] : 0 };
}
function lbkScore(f, r) {
  const C = LBK_CAT[r.cat] || {}, nm = (f.name + ' ' + f.sku).toUpperCase(), toks = new Set(nm.split(/[^A-Z0-9א-ת]+/));
  const has = k => k.length <= 3 ? toks.has(k) : nm.includes(k);
  let sc = 0;
  if ((LBK_KW[r.cat] || []).some(has)) sc += 3;
  if (C.kinds && C.kinds[0] === f.kind) sc += 1;
  const sub = LBK_SUB.filter(g => g.some(has)).length;
  if (/^moving_(wash|spot|beam)$/.test(r.cat) && sub >= 2) sc -= 1.5;   /* בים-ספוט-ווש הוא היברידי — פחות מתאים כשזוהה סוג אחד */
  if (r.cat === 'moving_hybrid' && sub >= 2) sc += 3;
  const src = lbkEngine(r.spec), fs = lbkEngine(f.spec && f.spec.source), fn = lbkEngine(f.name);
  const lens = +r.lens > 1 ? +r.lens : src.n, fc = fs.n || fn.n;
  if (lens > 1 && fc > 1) sc += lens === fc ? 3 : Math.abs(lens - fc) <= 2 ? 1 : 0;
  const fw = (f.spec && +f.spec.watt) || fs.w || fn.w;
  if (src.w && fw) { const q = fw / src.w; sc += q > 0.75 && q < 1.34 ? 2 : q > 0.5 && q < 2 ? 1 : 0; }
  if (fxStock(f) > 0) sc += 0.5;
  return sc;
}
function lbkUsable(f) { return f && !/קייס|flight case/i.test(f.name) && !(typeof erpInactive === 'function' && erpInactive(f.sku)); }
/* מסכים: מכל קטלוג ה-ERP. דירוג לפי פיץ' (בטווח שזוהה +3, עד 1 מ"מ ממנו +1), פנים / חוץ (+1), גמיש / עגול כשכך זוהה (+2), מלאי (+0.5) */
function lbkPitches(s) { const o = []; String(s || '').replace(LBK_PITCH_RE, (m, v) => { o.push(+v); return m; }); return o; }
function lbkScreens(r) {
  if (typeof ERP_ITEMS === 'undefined') return [];
  const want = lbkPitches(r.spec), lo = Math.min(...want), hi = Math.max(...want), txt = r.spec + ' ' + r.en + ' ' + r.he + ' ' + r.optics;
  const flex = LBK_FLEX_RE.test(txt) || r.ellipse, out = LBK_OUT_RE.test(txt), res = [];
  for (const it of ERP_ITEMS) {
    const nm = String(it[1] || ''); if (!LBK_SCREEN_RE.test(nm) || LBK_SCREEN_NOT.test(nm)) continue;
    const f = fxErpItem(it[0]); if (!lbkUsable(f)) continue;
    const pp = lbkPitches(nm)[0]; let sc = 0;
    if (want.length && pp) sc += pp >= lo - 0.05 && pp <= hi + 0.05 ? 3 : pp >= lo - 1 && pp <= hi + 1 ? 1 : 0;
    if (LBK_OUT_RE.test(nm) === out) sc += 1;
    if (flex && LBK_FLEX_RE.test(nm)) sc += 2;
    if (fxStock(f) > 0) sc += 0.5;
    res.push({ f, sc });
  }
  return res.sort((a, b) => b.sc - a.sc);
}
/* מחזיר [{ f, sc }] מהמתאים ביותר; ריק כשאין מה להציע (לא ממציאים) */
function lbkSuggest(r, n) {
  const C = LBK_CAT[r.cat] || {}; if (C.none) return [];
  if (C.screen) return lbkScreens(r).slice(0, n || 5);
  if (!(C.kinds || []).length) return [];
  return fxLib().filter(f => C.kinds.includes(f.kind) && lbkUsable(f)).map(f => ({ f, sc: lbkScore(f, r) })).filter(x => x.sc >= 3).sort((a, b) => b.sc - a.sc).slice(0, n || 5);
}
function lbkSugOf(r) { LBK.sug = LBK.sug || {}; return LBK.sug[r.id] || (LBK.sug[r.id] = lbkSuggest(r, 6)); }

/* ---------- פתיחה ---------- */
function lbkPick() {
  let inp = document.getElementById('lbkIn');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'lbkIn'; inp.accept = 'image/*'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = () => { const f = inp.files[0]; inp.value = ''; if (f) lbkFromFile(f); }; }
  inp.click();
}
function lbkFromFile(f) {
  if (!/^image\//.test(f.type || '')) { uiToast('צריך קובץ תמונה (JPG / PNG / WebP)'); return; }
  const fr = new FileReader();
  fr.onload = () => {
    /* רק החלפת התמונה לתצוגת הסימונים של פירוק קיים (אחרי רענון הדף) */
    if (LBK && LBK.reload && P.lightBreak) { LBK.img = String(fr.result); LBK.reload = false; window.__lbkMem = { at: P.lightBreak.at, img: LBK.img }; lbkRender(); return; }
    lbkStart(String(fr.result), 'file', f.name.replace(/\.[a-z0-9]+$/i, ''));
  };
  fr.readAsDataURL(f);
}
function lbkStart(img, src, name) {
  const B = P.lightBreak;
  LBK = { img, src, name: name || '', view: 'form', stage: { width_m: '', height_m: '', notes: '' }, model: (B && B.model) || LBK_MODELS[0].id, detail: true, sel: null };
  lbkWin();
}
/* mode 'bg' = פירוק תכנית הרקע הנוכחית; בלי mode = הפירוק האחרון (ואם אין — בחירת תמונה) */
function lbkOpen(mode) {
  if (mode === 'bg') { if (!P.bg) { uiToast('אין תכנית רקע — העלה קודם תמונה'); return; } const sh = typeof curSheet === 'function' ? curSheet(P) : null; lbkStart(P.bg, 'bg', (sh && sh.name) || P.name || ''); return; }
  const B = P.lightBreak; if (!B) { lbkPick(); return; }
  const mem = window.__lbkMem && window.__lbkMem.at === B.at ? window.__lbkMem.img : null;
  LBK = { img: mem || (lbkOnPlan() && P.bg) || null, src: B.src, name: B.name, view: 'res', stage: B.stage || {}, model: B.model, detail: true, sel: null };
  lbkWin();
}
function lbkClose() { if (LBK && LBK.tick) clearInterval(LBK.tick); LBK = null; const ov = document.getElementById('lbkWin'); if (ov) ov.remove(); if (typeof dwizRender === 'function' && typeof DWIZ !== 'undefined' && DWIZ) dwizRender(); }
/* התמונה היא תכנית הרקע של הגיליון הפתוח? רק אז אפשר להציב את הפנסים על התכנית */
function lbkOnPlan() { const B = P.lightBreak; return !!(B && B.src === 'bg' && B.sheet === P.curSheet && P.bg && (!B.bgLen || B.bgLen === String(P.bg).length)); }   /* bgLen: הרקע הוחלף / נחתך מאז הניתוח → המיקומים כבר לא שלו */

function lbkWin() {
  const old = document.getElementById('lbkWin'); if (old) old.remove();
  if (!document.getElementById('lbkCss')) {
    const st = document.createElement('style'); st.id = 'lbkCss';
    st.textContent = `
      #lbkWin .lbkBox{max-width:1280px!important;width:97%!important;height:92vh;padding:0!important;display:flex;flex-direction:column;overflow:hidden}
      #lbkWin .lbkHd{display:flex;align-items:center;gap:8px;padding:11px 14px;background:linear-gradient(135deg,#1a1e28,#2d3444);color:#fff}
      #lbkWin .lbkHd b{flex:1;font-size:15px}
      #lbkWin .lbkHd button{background:transparent;border:none;color:#fff;font-size:16px;cursor:pointer}
      #lbkWin .lbkCols{flex:1;min-height:0;display:flex;gap:0}
      #lbkWin .lbkList{flex:0 0 520px;max-width:54%;overflow-y:auto;padding:12px 14px;border-inline-end:1px solid #ece8df}
      #lbkWin .lbkPic{flex:1;min-width:0;overflow:auto;padding:12px;background:#15181f;direction:ltr}
      #lbkWin .lbkFt{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 14px;border-top:1px solid #ece8df;background:#faf8f4}
      #lbkWin .lbkFt b{flex:1;font-size:13.5px;min-width:180px}
      #lbkWin .lbkFt button{padding:8px 12px;border-radius:9px;border:1px solid #ddd;background:#fff;cursor:pointer;font-size:12.5px}
      #lbkWin .lbkFt button.go{background:#0f6e56;color:#fff;border:none;font-weight:700}
      #lbkWin .lbkFt button.go2{background:#534ab7;color:#fff;border:none;font-weight:700}
      #lbkWin h4{margin:0 0 6px;font-size:14.5px}
      #lbkWin p.hint{font-size:12px;color:#8a8377;margin:0 0 10px;line-height:1.55}
      #lbkWin .lbkF{display:flex;gap:8px;margin-bottom:8px}
      #lbkWin .lbkF label{flex:1;font-size:11.5px;font-weight:700;display:flex;flex-direction:column;gap:3px}
      #lbkWin .lbkF input,#lbkWin .lbkF select,#lbkWin .lbkF textarea{padding:6px 8px;border:1px solid #d9d4c8;border-radius:8px;font:inherit;font-weight:400;font-size:12.5px}
      #lbkWin button.big{display:block;width:100%;padding:11px;border-radius:10px;border:none;background:#534ab7;color:#fff;font-weight:700;font-size:14px;cursor:pointer}
      #lbkWin button.big[disabled]{opacity:.6;cursor:wait}
      #lbkWin .lbkSum{background:#f7f5f0;border-radius:10px;padding:9px 11px;font-size:12px;line-height:1.55;margin-bottom:10px}
      #lbkWin .lbkRow{border:1px solid #e6e3dc;border-radius:11px;padding:8px 10px;margin-bottom:7px;cursor:pointer;background:#fff}
      #lbkWin .lbkRow.sel{border-color:#534ab7;box-shadow:0 0 0 2px rgba(83,74,183,.18)}
      #lbkWin .lbkRow.off{opacity:.55;background:#faf9f6}
      #lbkWin .lbkRowHd{display:flex;align-items:center;gap:7px;font-size:13px}
      #lbkWin .lbkDot{flex:none;min-width:20px;height:20px;border-radius:10px;color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;padding:0 5px}
      #lbkWin .lbkChip{flex:none;font-size:10px;font-weight:700;border-radius:9px;padding:1px 7px;white-space:nowrap}
      #lbkWin .lbkQty{flex:none;font-size:11px;font-weight:700;display:flex;align-items:center;gap:4px}
      #lbkWin .lbkQty input{width:56px;padding:4px 5px;border:1px solid #cfc9bb;border-radius:7px;font-size:13px;font-weight:700;text-align:center}
      #lbkWin .lbkMeta{font-size:11px;color:#6b665c;margin:3px 0 0;line-height:1.5}
      #lbkWin .lbkWarn{font-size:11px;color:#8a5a00;background:#fdf3dc;border-radius:7px;padding:3px 7px;margin-top:4px}
      #lbkWin .lbkProd{display:flex;align-items:center;gap:6px;margin-top:6px}
      #lbkWin .lbkProd img{width:38px;height:38px;object-fit:contain;border-radius:6px;background:#f4f4f4;flex:none}
      #lbkWin .lbkProd select{flex:1;min-width:0;padding:5px;border:1px solid #cfc9bb;border-radius:7px;font-size:11.5px}
      #lbkWin .lbkProd button{flex:none;padding:4px 8px;border-radius:7px;border:1px solid #ddd;background:#faf8f4;cursor:pointer}
      #lbkWin .lbkStage{position:relative;line-height:0;max-width:100%}
      #lbkWin .lbkStage img{width:100%;display:block;border-radius:8px}
      #lbkWin .lbkStage svg{position:absolute;inset:0;width:100%;height:100%}
      #lbkWin .lbkEmpty{color:#cfd3dc;font-size:13px;line-height:1.7;text-align:center;padding:60px 20px;direction:rtl}
      #lbkWin .lbkEmpty button{margin-top:10px;padding:9px 14px;border-radius:9px;border:none;background:#534ab7;color:#fff;font-weight:700;cursor:pointer}
      @media (max-width:900px){#lbkWin .lbkCols{flex-direction:column-reverse;overflow-y:auto}#lbkWin .lbkList{flex:none;max-width:none;overflow:visible;border:none}#lbkWin .lbkPic{flex:none;overflow:visible}}`;
    document.head.appendChild(st);
  }
  const ov = uiModal(''); ov.id = 'lbkWin'; ov.firstElementChild.className = 'lbkBox';
  /* האזנה אחת לכל החלון — השורות נבנות מחדש בכל רינדור */
  ov.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'), row = e.target.closest('[data-row]'), bx = e.target.closest('[data-box]');
    if (bx) { lbkSelect(bx.dataset.box, true); return; }
    if (a) { const k = a.dataset.act;
      if (k === 'x') return lbkClose();
      if (k === 'go') return lbkAnalyze();
      if (k === 'again') { if (!LBK.img) { uiToast('טען קודם את התמונה'); return; } LBK.view = 'form'; LBK.err = ''; return lbkRender(); }
      if (k === 'back') { LBK.view = 'res'; return lbkRender(); }
      if (k === 'new') return lbkPick();
      if (k === 'reload') { LBK.reload = true; return lbkPick(); }
      if (k === 'offer') return lbkToOffer(false);
      if (k === 'place') return lbkToOffer(true);
      if (k === 'table') { lbkClose(); if (typeof openImported === 'function') openImported(); return; }
      if (k === 'add') return lbkAddRow();
      if (k === 'find' && row) return lbkFind(row.dataset.row);
      if (k === 'on' || k === 'qty' || k === 'sku') return; }
    if (row && !e.target.closest('input,select,button,a')) lbkSelect(row.dataset.row);
  });
  ov.addEventListener('input', e => { const a = e.target.dataset.act, row = e.target.closest('[data-row]');
    if (a === 'qty' && row) { const r = lbkRow(row.dataset.row); if (r) { r.qty = Math.max(0, Math.round(+e.target.value || 0)); lbkTotals(); lbkDirty(); } }
    if (a && a.startsWith('st:')) LBK.stage[a.slice(3)] = e.target.value; });
  ov.addEventListener('change', e => { const a = e.target.dataset.act, row = e.target.closest('[data-row]');
    if (a === 'on' && row) { const r = lbkRow(row.dataset.row); if (r) { r.on = e.target.checked; lbkDirty(); lbkRender(); } }
    if (a === 'sku' && row) { const r = lbkRow(row.dataset.row); if (r) { r.sku = e.target.value || null; r.auto = false; lbkDirty(); lbkRender(); } }
    if (a === 'model') LBK.model = e.target.value;
    if (a === 'detail') LBK.detail = e.target.checked; });
  /* גרירת תמונה חדשה אל החלון */
  ov.addEventListener('dragover', e => { e.preventDefault(); });
  ov.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) lbkFromFile(f); });
  lbkRender();
}
function lbkRow(id) { const B = P.lightBreak; return B ? B.rows.find(r => r.id === id) : null; }
function lbkDirty() { clearTimeout(window.__lbkSv); window.__lbkSv = setTimeout(() => { try { save(); } catch (e) {} }, 600); }
function lbkSelect(id, scroll) {
  LBK.sel = LBK.sel === id && !scroll ? null : id; lbkRender();
  if (scroll) { const el = document.querySelector('#lbkWin [data-row="' + id + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}
function lbkPrice(sku) { const f = sku ? fxOf(sku) : null; return f ? fxPrice(f) : 0; }
function lbkTotalsText() {
  const B = P.lightBreak; if (!B) return '';
  const on = B.rows.filter(r => r.on && (+r.qty || 0) > 0), units = on.reduce((s, r) => s + (+r.qty || 0), 0), sum = on.reduce((s, r) => s + (+r.qty || 0) * lbkPrice(r.sku), 0), miss = on.filter(r => !r.sku).length;
  return on.length + ' שורות · ' + units + ' יחידות · ₪' + Math.round(sum).toLocaleString() + (miss ? ' · ' + miss + ' בלי מוצר' : '');
}
function lbkTotals() { const el = document.querySelector('#lbkWin [data-tot]'); if (el) el.textContent = lbkTotalsText(); }

/* ---------- רינדור ---------- */
function lbkRender() {
  const ov = document.getElementById('lbkWin'); if (!ov || !LBK) return;
  const box = ov.firstElementChild, B = P.lightBreak, res = LBK.view === 'res' && B;
  const sc = box.querySelector('.lbkList'), top = sc ? sc.scrollTop : 0;
  box.innerHTML = `<div class="lbkHd"><b>🎨 פירוק תמונה לרשימת פנסים${LBK.name ? ' — ' + esc(String(LBK.name).slice(0, 40)) : ''}</b><button data-act="x" title="סגור">✕</button></div>
    <div class="lbkCols"><div class="lbkList">${res ? lbkResHTML(B) : lbkFormHTML()}</div><div class="lbkPic">${lbkPicHTML(res ? B : null)}</div></div>
    ${res ? `<div class="lbkFt"><b data-tot>${lbkTotalsText()}</b>
      <button data-act="again" title="ניתוח חדש של אותה תמונה — עם מידות, הערות או מודל אחר">🔄 נתח מחדש</button>
      <button data-act="new">📁 תמונה אחרת</button>
      ${lbkOnPlan() && !B.placed ? '<button class="go2" data-act="place" title="כל פנס מוצב על התכנית במקום שסומן בתמונה, והשורות נכנסות להצעת התאורה">📍 הצב על התכנית + הצעה</button>' : ''}
      <button class="go" data-act="offer">${B.offered ? '🔄 עדכן את הצעת התאורה' : '🧾 הוסף להצעת התאורה'}</button>
      ${B.offered ? '<button data-act="table">🧾 פתח את טבלת ההצעה</button>' : ''}</div>` : ''}`;
  const sc2 = box.querySelector('.lbkList'); if (sc2) sc2.scrollTop = top;
}
function lbkFormHTML() {
  const B = P.lightBreak, S = LBK.stage || {};
  return `<h4>🔎 מה יש בתמונה?</h4>
    <p class="hint">התמונה נסרקת אזור אחר אזור: כל פנס, מסך, פס לד וטראס נספר ומסומן על התמונה, כולל פנסים שרואים רק את האפקט שלהם. אחר כך קובעים כמויות, בוחרים לכל סוג פנס מהקטלוג של KO — והשורות נכנסות להצעת התאורה.</p>
    <div class="lbkF"><label>רוחב הבמה / הקיר (מ׳)<input type="number" min="0" step="0.5" data-act="st:width_m" value="${esc(S.width_m || '')}" placeholder="לא חובה"></label>
      <label>גובה התקרה / הטראס (מ׳)<input type="number" min="0" step="0.5" data-act="st:height_m" value="${esc(S.height_m || '')}" placeholder="לא חובה"></label></div>
    <div class="lbkF"><label>הערות — מה חשוב ללקוח, מה לא לספור<textarea rows="2" data-act="st:notes" placeholder="לא חובה">${esc(S.notes || '')}</textarea></label></div>
    <div class="lbkF"><label>מודל<select data-act="model">${LBK_MODELS.map(m => `<option value="${m.id}" ${LBK.model === m.id ? 'selected' : ''}>${m.l}</option>`).join('')}</select></label>
      <label style="flex-direction:row;align-items:center;gap:6px;font-weight:400;padding-top:16px"><input type="checkbox" data-act="detail" ${LBK.detail ? 'checked' : ''}> חיתוכים מוגדלים — מדויק יותר לפנסים קטנים</label></div>
    ${LBK.err ? '<p style="font-size:12.5px;color:#a32222;background:#fdeeee;border-radius:8px;padding:7px 9px;margin:0 0 8px">⚠ ' + esc(LBK.err) + '</p>' : ''}
    <button class="big" data-act="go" ${LBK.busy || !LBK.img ? 'disabled' : ''}>${LBK.busy ? '🔎 מנתח את התמונה… <span data-sec>' + Math.round((Date.now() - LBK.t0) / 1000) + '</span> שנ׳' : '🔎 נתח את התמונה'}</button>
    <p class="hint" style="margin-top:8px">${LBK.busy ? 'הניתוח נמשך דקה עד שלוש. אפשר להשאיר את החלון פתוח ולהמתין.' : 'הניתוח נמשך דקה עד שלוש ומחויב מיתרת ה-API. אין מידות? קנה המידה מוערך מאנשים, דלתות וטראסים שבתמונה, וההנחה נכתבת בתוצאה.'}</p>
    ${B && !LBK.busy ? '<button data-act="back" style="width:100%;padding:8px;border-radius:9px;border:1px solid #ddd;background:#faf8f4;cursor:pointer;font-size:12.5px">↩ חזרה לפירוק הקיים (' + B.rows.length + ' שורות)</button>' : ''}`;
}
function lbkResHTML(B) {
  const I = B.info || {}, m = LBK_MODELS.find(x => x.id === B.model);
  return `<div class="lbkSum">${I.render_type && LBK_RENDER[I.render_type] ? '<b>' + LBK_RENDER[I.render_type] + '</b> · ' : ''}${esc(I.summary || '')}
      ${I.scale ? '<div>📏 ' + esc(I.scale) + '</div>' : ''}${I.notes ? '<div>📝 ' + esc(I.notes) + '</div>' : ''}
      <div style="color:#8a8377;font-size:10.5px;margin-top:3px">${esc((m && m.l) || B.model || '')}${B.sec ? ' · ' + Math.round(B.sec) + ' שנ׳' : ''}${B.cost ? ' · $' + B.cost.toFixed(2) : ''}${B.at ? ' · ' + new Date(B.at).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</div></div>
    <p class="hint" style="margin-bottom:8px">לכל שורה: סמן אם היא נכנסת, קבע כמות ובחר פנס מהקטלוג. מוצר שסומן 🤖 הוצע אוטומטית לפי הסוג, מספר העדשות וההספק — בדוק אותו. לחיצה על שורה מדגישה את הפנסים שלה בתמונה.</p>
    ${B.rows.map((r, i) => lbkRowHTML(r, i)).join('')}
    <button data-act="add" style="width:100%;padding:8px;border-radius:9px;border:1px dashed #bbb;background:#fff;cursor:pointer;font-size:12.5px">➕ שורה נוספת — פנס שלא זוהה</button>`;
}
function lbkRowHTML(r, i) {
  const C = LBK_CAT[r.cat] || LBK_CAT.manual, col = LBK_COL[i % LBK_COL.length], f = r.sku ? fxOf(r.sku) : null, pr = f ? fxPrice(f) : 0, stk = f ? fxStock(f) : null;
  const sug = lbkSugOf(r).map(x => x.f); if (f && !sug.some(x => x.sku === f.sku)) sug.unshift(f);
  const cf = LBK_CONF[r.conf], placed = (r.placedN || 0) > 0;
  const opt = x => `<option value="${esc(x.sku)}" ${r.sku === x.sku ? 'selected' : ''}>${esc(x.name.slice(0, 54))}${fxPrice(x) ? ' · ₪' + Math.round(fxPrice(x)).toLocaleString() : ''}${fxStock(x) != null && !(fxStock(x) > 0) ? ' · אזל' : ''}</option>`;
  const tech = [r.spec, r.optics, r.size].filter(Boolean).map(esc).join(' · ');
  return `<div class="lbkRow ${r.on ? '' : 'off'} ${LBK.sel === r.id ? 'sel' : ''}" data-row="${r.id}">
    <div class="lbkRowHd"><input type="checkbox" data-act="on" ${r.on ? 'checked' : ''} ${placed ? 'disabled' : ''} title="נכנס להצעה">
      <span class="lbkDot" style="background:${col}">${i + 1}</span>
      <b style="flex:1;min-width:0">${esc(r.he || r.en || '')}</b>
      ${cf ? `<span class="lbkChip" style="color:${cf[1]};background:${cf[2]}">${cf[0]}</span>` : ''}
      <label class="lbkQty">כמות<input type="number" min="0" data-act="qty" value="${+r.qty || 0}" ${placed ? 'disabled' : ''}></label></div>
    <div class="lbkMeta">${C.l}${r.zone ? ' · ' + esc(r.zone) : ''}${r.cat === 'manual' ? '' : r.boxes.length ? ' · סומנו ' + r.boxes.length + ' בתמונה' : ' · לא נראה בתמונה, הוסק מהאפקט'}${placed ? ' · <b style="color:#0f6e56">✓ הוצבו ' + r.placedN + ' על התכנית</b>' : ''}</div>
    ${tech ? '<div class="lbkMeta">🔧 <span dir="auto">' + tech + '</span></div>' : ''}
    ${r.why ? '<div class="lbkMeta">👁 ' + esc(r.why) + '</div>' : ''}
    ${(r.market || []).length ? '<div class="lbkMeta">🌍 דגמים מקבילים בשוק: <span dir="ltr">' + r.market.map(esc).join(' · ') + '</span></div>' : ''}
    ${C.bySize && r.on ? '<div class="lbkWarn">📐 הכמות שזוהתה היא מספר היחידות בתמונה. המוצר נמכר לפי מטר, מ״ר או מקטע — קבע את הכמות לפי הגודל' + (r.size ? ': ' + esc(r.size) : '') + '</div>' : ''}
    ${C.none ? '' : `<div class="lbkProd">${f && fxImg(f) ? '<img src="' + esc(fxImg(f)) + '" onerror="this.style.visibility=\'hidden\'">' : ''}
      <select data-act="sku" ${placed ? 'disabled' : ''}><option value="">— בחר מוצר מהקטלוג —</option>${sug.map(opt).join('')}</select>
      <button data-act="find" title="חיפוש בכל ספריית התאורה" ${placed ? 'disabled' : ''}>🔍</button></div>
      ${f ? '<div class="lbkMeta">' + (r.auto ? '🤖 הוצע אוטומטית · ' : '') + esc(f.sku) + (fxSpecLine(f) ? ' · ' + esc(fxSpecLine(f)) : '') + (stk == null ? '' : stk > 0 ? ' · <span style="color:#0a7a4b">במלאי ' + stk + '</span>' : ' · <span style="color:#a32222">אזל</span>') + (pr ? ' · <b>₪' + Math.round(pr).toLocaleString() + ' ליח׳</b>' : ' · <span style="color:#a32222">אין מחיר</span>') + '</div>'
        : r.on && (+r.qty || 0) > 0 ? '<div class="lbkMeta" style="color:#a32222">' + (sug.length ? 'בחר מוצר — שורה בלי מוצר לא נכנסת להצעה' : 'לא נמצאה הצעה מתאימה בקטלוג — חפש ב-🔍 או השאר בלי מוצר') + '</div>' : ''}`}
  </div>`;
}
function lbkPicHTML(B) {
  if (!LBK.img) return `<div class="lbkEmpty">התמונה לא נשמרת בפרויקט, רק רשימת הפנסים.<br>טען אותה שוב כדי לראות את הסימונים — הרשימה והבחירות נשארות.<br><button data-act="reload">📁 טען את התמונה</button></div>`;
  if (!B) return `<div class="lbkStage"><img src="${LBK.img}" alt=""></div>`;
  const W = B.w || 1000, H = B.h || 1000, sel = LBK.sel, fs = Math.max(11, Math.round(W / 70));
  const shapes = B.rows.map((r, i) => { const col = LBK_COL[i % LBK_COL.length], on = sel === r.id, dim = sel && !on;
    return r.boxes.map(b => { const x = b.x1 * W, y = b.y1 * H, w = Math.max(2, (b.x2 - b.x1) * W), h = Math.max(2, (b.y2 - b.y1) * H);
      const st = `fill="${col}" fill-opacity="${on ? 0.28 : 0.06}" stroke="${col}" stroke-width="${on ? 3.2 : 1.8}" ${r.on ? '' : 'stroke-dasharray="6 5"'} opacity="${dim ? 0.25 : 1}" vector-effect="non-scaling-stroke" style="cursor:pointer" data-box="${r.id}"`;
      return (r.ellipse ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${st}/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${st}/>`)
        + (on ? `<g pointer-events="none"><rect x="${x}" y="${Math.max(0, y - fs * 1.25)}" width="${fs * (String(i + 1).length * 0.62 + 0.7)}" height="${fs * 1.2}" fill="${col}"/><text x="${x + fs * 0.3}" y="${Math.max(0, y - fs * 1.25) + fs * 0.95}" font-size="${fs}" font-weight="700" fill="#fff" font-family="sans-serif">${i + 1}</text></g>` : ''); }).join(''); }).join('');
  return `<div class="lbkStage"><img src="${LBK.img}" alt=""><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${shapes}</svg></div>`;
}

/* ---------- ניתוח ---------- */
async function lbkAnalyze() {
  const W = LBK; if (!W || W.busy || !W.img) return;
  if (typeof claudeMsg !== 'function') { uiToast('אין חיבור ל-AI'); return; }
  const old = P.lightBreak;
  if (old && old.offered && !(await uiConfirm('הפירוק הקודם כבר נכנס להצעת התאורה. השורות שלו נשארות בהצעה, והפירוק החדש יוסיף שורות משלו.\nלהמשיך?', { okText: '🔎 נתח', cancelText: 'ביטול' }))) return;
  W.busy = true; W.err = ''; W.t0 = Date.now(); lbkRender();
  W.tick = setInterval(() => { const el = document.querySelector('#lbkWin [data-sec]'); if (el) el.textContent = Math.round((Date.now() - W.t0) / 1000); }, 1000);
  try {
    const prep = await lbkPrep(W.img, W.detail), content = [];
    [prep.main].concat(prep.crops).forEach((b, i) => { content.push({ type: 'text', text: 'Image ' + (i + 1) + (i === 0 ? ' (full design):' : ' (crop):') }); content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b } }); });
    const stage = { width_m: +W.stage.width_m || null, height_m: +W.stage.height_m || null, notes: String(W.stage.notes || '').trim() };
    content.push({ type: 'text', text: lbkPrompt({ width: prep.w, height: prep.h, stage, crops: prep.crops.length > 0 }) });
    const j = await claudeMsg([{ role: 'user', content }], 16000, W.model, { effort: 'high', format: { type: 'json_schema', schema: LBK_SCHEMA } });
    if (j.stop_reason === 'max_tokens') throw new Error('התשובה נקטעה באמצע (יותר מדי פריטים) — נסה שוב בלי "חיתוכים מוגדלים", או כתוב בהערות מה לא לספור');
    const d = claudeJson(j);
    const cl = (v, m) => +Math.min(Math.max((+v || 0) / m, 0), 1).toFixed(4);
    const rows = (d.items || []).map(it => {
      const boxes = (it.units || []).map(b => ({ x1: cl(Math.min(b.x1, b.x2), prep.w), y1: cl(Math.min(b.y1, b.y2), prep.h), x2: cl(Math.max(b.x1, b.x2), prep.w), y2: cl(Math.max(b.y1, b.y2), prep.h) }));
      const C = LBK_CAT[it.category] || {}, n = Math.max(0, +it.count || boxes.length || 0);
      const r = { id: uid('lb'), cat: LBK_CAT[it.category] ? it.category : 'architectural', he: it.type_he || '', en: it.type_en || '', n, conf: it.confidence || '', zone: it.zone_he || '', lens: +it.lens_count || 0, optics: it.optics_he || '', spec: it.source_spec || '', why: it.evidence_he || '', size: it.size_estimate || '',
        market: (it.market_models || []).map(m => ((m.brand || '') + ' ' + (m.model || '')).trim()).filter(Boolean), ellipse: it.outline === 'ellipse', boxes, on: !C.off, qty: n, sku: null, auto: false };
      /* מוצר נבחר לבד רק כשיש גם התאמה טכנית (מספר עדשות / הספק) מעבר לסוג — ציון 6 ומעלה; לא לשורה "לבדיקה" ולא למה שנמכר לפי גודל. השאר: בחירה מהרשימה */
      const top = lbkSuggest(r, 1)[0]; if (top && top.sc >= 6 && r.conf !== 'low' && !C.bySize && !C.off) { r.sku = top.f.sku; r.auto = true; }
      return r; });
    const u = j.usage || {}, m = LBK_MODELS.find(x => x.id === W.model), tin = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0), tout = u.output_tokens || 0;
    P.lightBreak = { at: new Date().toISOString(), src: W.src, sheet: W.src === 'bg' ? P.curSheet : undefined, bgLen: W.src === 'bg' ? String(W.img).length : undefined, name: W.name, model: W.model, stage, w: prep.w, h: prep.h, sec: (Date.now() - W.t0) / 1000, tok: { in: tin, out: tout }, cost: m ? (tin * m.in + tout * m.out) / 1e6 : 0,
      info: { render_type: d.render_type || '', scale: d.scale_assumption_he || '', summary: d.summary_he || '', notes: d.notes_he || '' }, rows };
    window.__lbkMem = { at: P.lightBreak.at, img: W.img };
    W.view = 'res'; W.sug = {}; W.sel = null; save();
    uiToast('🎨 ' + rows.length + ' סוגי ציוד זוהו — קבע כמויות ובחר פנסים', 6000);
  } catch (e) {
    W.err = e.message === 'NOKEY' ? 'אין מפתח API — צריך ANTHROPIC_API_KEY בשרת' : (e.message || String(e)) + (Date.now() - W.t0 > 200e3 ? ' · הניתוח נמשך יותר מדי — נסה בלי "חיתוכים מוגדלים" או עם Claude Sonnet' : '');
  } finally { clearInterval(W.tick); W.busy = false; if (LBK === W) lbkRender(); }
}

/* ---------- עריכת השורות ---------- */
function lbkFind(id) {
  const r = lbkRow(id); if (!r) return; const C = LBK_CAT[r.cat] || {};
  fxPicker({ kind: C.screen ? 'screen' : (C.kinds && C.kinds[0]) || '', onPick: f => { if (!f) return; if (typeof erpInactive === 'function' && erpInactive(f.sku)) { uiToast('המוצר לא פעיל ב-ERP — בחר מוצר אחר'); return; } r.sku = f.sku; r.auto = false; lbkDirty(); lbkRender(); } });
}
function lbkAddRow() {
  fxPicker({ onPick: f => { if (!f || !P.lightBreak) return; if (typeof erpInactive === 'function' && erpInactive(f.sku)) { uiToast('המוצר לא פעיל ב-ERP — בחר מוצר אחר'); return; }
    const r = { id: uid('lb'), cat: 'manual', he: f.name.slice(0, 60), en: '', n: 0, conf: '', zone: '', lens: 0, optics: '', spec: '', why: '', size: '', market: [], ellipse: false, boxes: [], on: true, qty: 1, sku: f.sku, auto: false };
    P.lightBreak.rows.push(r); LBK.sel = r.id; lbkDirty(); lbkRender();
    setTimeout(() => { const el = document.querySelector('#lbkWin [data-row="' + r.id + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, 30); } });
}

/* ---------- אל הצעת התאורה (ואל התכנית) ----------
   כל שורה זוכרת מה הכניסה להצעה (r.off) — לחיצה חוזרת מעדכנת את ההפרש ולא מכפילה.
   הצבה על התכנית (רק כשהתמונה היא תכנית הרקע): מוקד לכל יחידה במרכז המסגרת שלה; fxAddNode מוסיף גם את שורת ההצעה. */
function lbkOfferSet(r, sku, qty) {
  if (r.off) { const it = impItems.find(x => x.key === r.off.sku && x.dest === 'point' && x.cat === 'lighting');
    if (it) { it.qty = Math.max(it.placed || 0, (+it.qty || 0) - r.off.qty); if (!it.qty) impItems = impItems.filter(x => x !== it); }
    r.off = null; }
  if (!sku || !(qty > 0)) return;
  const f = fxOf(sku); if (!f) return;
  let it = impItems.find(x => x.key === sku && x.dest === 'point');
  if (!it) { it = { on: true, qty: 0, name: f.name, key: sku, src: 'פירוק תמונה', dest: 'point', cat: 'lighting', u: 1, iid: uid('i'), placed: 0 }; if (typeof autoPrice === 'function') autoPrice(it); impItems.push(it); }
  it.qty = (+it.qty || 0) + qty; r.off = { sku, qty };
}
async function lbkToOffer(place) {
  const B = P.lightBreak; if (!B) return;
  const on = B.rows.filter(r => r.on && (+r.qty || 0) > 0 && !(r.placedN > 0));
  if (!on.length && !B.offered) { uiToast('אין שורות מסומנות עם כמות'); return; }
  const bad = on.filter(r => r.sku && typeof erpInactive === 'function' && erpInactive(r.sku));
  if (bad.length) { uiToast('⛔ ' + bad.length + ' שורות עם מוצר שאינו פעיל ב-ERP — החלף אותו לפני ההוספה', 7000); return; }
  const miss = on.filter(r => !r.sku && !(LBK_CAT[r.cat] || {}).none);
  if (miss.length && !(await uiConfirm(miss.length + ' שורות בלי מוצר מהקטלוג:\n' + miss.slice(0, 8).map(r => '• ' + r.he).join('\n') + '\n\n' + (place ? 'הן יוצבו על התכנית בלי מחיר ולא ייכנסו להצעה. להמשיך?' : 'הן לא ייכנסו להצעה. להמשיך בלעדיהן?'), { okText: 'המשך', cancelText: 'חזרה לבחירה' }))) return;
  fxLayer();
  let nPl = 0;
  for (const r of B.rows) {
    if (r.placedN > 0) continue;
    const want = r.on && (+r.qty || 0) > 0, C = LBK_CAT[r.cat] || {};
    if (place && want && C.place && r.boxes.length && lbkOnPlan()) {
      lbkOfferSet(r, null, 0);   /* מה שנכנס קודם כ"הצעה בלבד" מוחלף בפנסים מוצבים */
      const L = bgLeft(), T = bgTop(), Wd = P.bgW || 1400, bgEl = document.getElementById('bgimg'), H = bgEl && bgEl.offsetHeight ? bgEl.offsetHeight : Math.round(Wd * (B.h || 7) / (B.w || 10)), front = typeof sheetView === 'function' && sheetView() === 'front', f = r.sku ? fxOf(r.sku) : null;
      for (let i = 0; i < r.qty; i++) { const b = r.boxes[Math.min(i, r.boxes.length - 1)], ex = Math.max(0, i - r.boxes.length + 1);
        const n = fxAddNode(f ? f.sku : null, { x: L + Math.min(0.99, (b.x1 + b.x2) / 2 + ex * 0.015) * Wd, y: T + ((b.y1 + b.y2) / 2) * H }, { name: f ? f.name : (r.he || 'גוף תאורה'), pos: '', type: f ? f.kind : C.place, model: r.en || r.he || '' });
        if (front) n.fx.view = 'front'; nPl++; }
      r.placedN = r.qty;
    } else lbkOfferSet(r, want ? r.sku : null, want ? +r.qty : 0);
  }
  B.offered = Date.now(); if (place && nPl) B.placed = true;
  save(); render(); lbkRender();
  const nOf = B.rows.filter(r => r.off || r.placedN > 0).length;
  uiToast((nPl ? '📍 ' + nPl + ' פנסים הוצבו על התכנית · ' : '') + '🧾 ' + nOf + ' שורות בהצעת התאורה', 6000);
}

window.lbkPick = lbkPick; window.lbkOpen = lbkOpen; window.lbkClose = lbkClose; window.lbkStart = lbkStart; window.lbkAnalyze = lbkAnalyze; window.lbkToOffer = lbkToOffer;
