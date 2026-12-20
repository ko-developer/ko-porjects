/* ===================================================================================
   🎨 פירוק תמונה לרשימת פנסים — הדמיה / צילום במה → רשימת ציוד עם כמויות → פנסים מהקטלוג של KO → הצעת התאורה.
   אורי, 20.12.2026: "זה ממשק שלוקח תמונה ומפרק אותה לרשימת פנסים. אני רוצה שתשתול באשף התאורה בשלב העלאת תכנית
   כאפשרות להעלאת תמונה שממנה נוכל לקבוע את הכמויות הרצויות ולבחור את הפנסים המתאימים."
   המקור: הכלי העצמאי lighting-breakdown (server.mjs, פרומפט v5 + הסכמה + 4 חיתוכים מוגדלים) — כאן אותו פרומפט ואותה סכמה,
   דרך /api/ai של האפליקציה (claudeMsg עם פלט מובנה), וההכנה של התמונה (הקטנה + חיתוכים) נעשית בדפדפן על canvas.
   התוצאה נשמרת ב-P.lightBreak (שורות, כמויות, מק"טים, מסגרות). התמונה נשמרת בפרויקט ב-P.lbImg (אורי: "התמונה חייבת
   להישמר, כל הסימונים עליה") — JPEG מוקטן ל-2000px, חלק "כבד" כמו sndImg: נשלח לשרת פעם אחת, לא נכנס לגרסאות, ונטען
   לפי דרישה בפרויקט שאינו הפתוח (hasLb). ההעתק נשמר תמיד, גם כשהתמונה היא תכנית הרקע (אם הרקע יוחלף / ייחתך — הסימונים נשארים).
   תמונה שמועלית לפירוק מוצגת גם על המסך כמו תכנית (אורי, 20.12.2026: "אם העליתי תמונה אני רוצה שתציג אותה — כמו שאתה
   מציג תכנית"): lbkAsPlan מכניס אותה כרקע של הגיליון הריק הנוכחי, או של גיליון חדש בשמה (מבט חזית), והפירוק נרשם src:'bg'.
   התוצאה מוצגת כטבלה במבנה של "ייבוא פריטים" ב-ERP (אורי, 20.12.2026: "אותו מבנה אצלנו… כולל תמונה של המוצר שסימנת בצבע"):
   שורה לכל סוג ציוד — תמונה חתוכה מההדמיה סביב הפנס שסומן (בצבע השורה), כמות, מה זוהה, בורר מק"ט עם "N הצעות", שם הפריט.
   ההצעות: דגמי KO בלבד (לא דגמי שוק) — קודם לפי ציון (סוג, מילת מפתח בכותרת, עדשות, טווח הספק), ואחרי "הצעת AI"
   (lbkAiMatch — רץ לבד פעם אחת אחרי הניתוח) מה שה-AI בחר מתוך רשימת המועמדים של השורה. שום מוצר לא נבחר לבד:
   המשתמש בוחר, או "שימוש בהצעות המובילות". שורה מסומנת בלי מק"ט חוסמת את ההוספה. פריט לא פעיל בחשבשבת לא מוצע (erpInactive).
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
const LBK_HYB_RE = /hybrid|היבריד/i, LBK_NOTMOV_RE = /אפקט|סטטי|כיסוי|EFFECT/, LBK_LIKO_RE = /ליקו|LIKO/, LBK_FLUID_RE = /נוזל|FLUID|LIQUID/, LBK_HAZE_RE = /haz|אובך|ערפל|הייז/i;
const LBK_TRUSSACC_RE = /חצי ביצה|פינים|קוביה|קוביית|שרוול|SLEEVE/, LBK_MAKE_RE = /תוצרת\s+(\S+)\s+מדגם\s+(.+)/, LBK_MODEL_RE = /מדגם\s+(.+)/, LBK_TAPE_RE = /tape|strip|neon|סטריפ|ניאון|נאון/i;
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
/* "450-550W" → [450,550] · "7R 230W discharge / 300W LED" → [230,300] · "19x40W" → [760,760] */
function lbkWattRange(s) {
  s = String(s || ''); const mx = s.match(/(\d+)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*W/i); if (mx) { const w = +mx[1] * +mx[2]; return [w, w]; }
  const v = []; s.replace(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*W(?![a-z])/gi, (m, x, y) => { v.push(+x, +y); return m; });
  s.replace(/(\d+(?:\.\d+)?)\s*W(?![a-z])/gi, (m, x) => { v.push(+x); return m; });
  return v.length ? [Math.min(...v), Math.max(...v)] : null;
}
/* הציון: מילת הסוג בכותרת המוצר (+3; רק בהמשך התיאור +1 — "Beam angle" בשם של ליקו אינו פנס בים), הסוג בספרייה (+1),
   מספר עדשות (+3 / +1), הספק מול הטווח שזוהה (+2 בטווח, +1 קרוב, −2 רחוק מפי 2), מלאי (+0.5).
   ההספק של המוצר: מקור האור (spec.source) → המספר שבשם → spec.watt (צריכה כוללת, לפעמים שונה מהמנוע) */
function lbkScore(f, r) {
  const C = LBK_CAT[r.cat] || {}, up = s => String(s || '').toUpperCase(), nm = up(f.name + ' ' + f.sku), ttl = up(String(f.name || '').slice(0, 48));
  const toks = s => new Set(s.split(/[^A-Z0-9א-ת]+/)), tkA = toks(nm), tkT = toks(ttl);
  const hasIn = (str, tk) => k => k.length <= 3 ? tk.has(k) : str.includes(k), has = hasIn(nm, tkA), hasT = hasIn(ttl, tkT);
  const kw = LBK_KW[r.cat] || [], rt = r.spec + ' ' + r.he + ' ' + r.en;
  let sc = 0;
  if (kw.some(hasT)) sc += 3; else if (kw.some(has)) sc += 1;
  if (C.kinds && C.kinds[0] === f.kind) sc += 1;
  const sub = LBK_SUB.filter(g => g.some(has)).length, hyb = r.cat === 'moving_hybrid' || LBK_HYB_RE.test(rt);
  if (/^moving_(wash|spot|beam)$/.test(r.cat) && sub >= 2) sc += hyb ? 1.5 : -1.5;   /* בים-ספוט-ווש הוא היברידי — פחות מתאים כשזוהה סוג אחד */
  if (r.cat === 'moving_hybrid' && sub >= 2) sc += 3;
  if (/^moving_(wash|spot|beam|hybrid)$/.test(r.cat)) { if (LBK_NOTMOV_RE.test(ttl)) sc -= 2; if (LBK_LIKO_RE.test(ttl)) sc -= 3; }
  if (r.cat === 'atmospherics_fx') { if (LBK_FLUID_RE.test(nm)) sc -= 3; if (LBK_HAZE_RE.test(rt) && LBK_HAZE_RE.test(nm)) sc += 2; }
  if (r.cat === 'truss_rigging') { if (LBK_TRUSSACC_RE.test(nm)) sc -= 2; if (LBK_FLEX_RE.test(rt) && LBK_FLEX_RE.test(nm)) sc += 2; }
  const src = lbkEngine(r.spec), fs = lbkEngine(f.spec && f.spec.source), fn = lbkEngine(f.name);
  const lens = +r.lens > 1 ? +r.lens : src.n, fc = fs.n || fn.n;
  if (lens > 1 && fc > 1) sc += lens === fc ? 3 : Math.abs(lens - fc) <= 2 ? 1 : 0;
  const R = lbkWattRange(r.spec), fw = fs.w || fn.w || (f.spec && +f.spec.watt) || 0;
  if (R && fw) { const q = fw < R[0] ? fw / R[0] : fw > R[1] ? fw / R[1] : 1; sc += q > 0.79 && q < 1.26 ? 2 : q > 0.5 && q < 2 ? 1 : -2; }
  if (fxStock(f) > 0) sc += 0.5;
  return sc;
}
/* שם קצר לצ'יפ: בפנסים — המותג והדגם (הרצף הלטיני הראשון), באחרים — תחילת השם */
function lbkShort(f) {
  let s = String(f.name || '').replace(/^\?/, '').trim();
  const m = s.match(LBK_MAKE_RE), m2 = !m && s.match(LBK_MODEL_RE); if (m) s = m[1] + ' ' + m[2]; else if (m2) s = m2[1];
  const lat = /^(moving|static|effect)$/.test(f.kind) ? s.match(/[A-Za-z]{3,}[A-Za-z0-9 .\-–*×+\/]*/) : null;
  const t = lat && lat[0].trim().length >= 5 ? lat[0].trim() : s;
  return t.length > 36 ? t.slice(0, 35).trim() + '…' : t;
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
/* מחזיר [{ f, sc }] מהמתאים ביותר; ריק כשאין מה להציע (לא ממציאים). min = ציון הסף (3 להצגה; 1 = רשת רחבה שממנה ה-AI בוחר) */
function lbkSuggest(r, n, min) {
  const C = LBK_CAT[r.cat] || {}; if (C.none) return [];
  if (C.screen) return lbkScreens(r).slice(0, n || 5);
  if (!(C.kinds || []).length) return [];
  /* "תאורה אדריכלית" שהיא בפועל סרט לד / ניאון — מחפשים בסטריפים */
  if (r.cat === 'architectural' && LBK_TAPE_RE.test(r.spec + ' ' + r.en)) return lbkSuggest(Object.assign({}, r, { cat: 'led_tape_neon' }), n, min);
  const lim = min == null ? 3 : min;
  return fxLib().filter(f => C.kinds.includes(f.kind) && lbkUsable(f)).map(f => ({ f, sc: lbkScore(f, r) })).filter(x => x.sc >= lim).sort((a, b) => b.sc - a.sc).slice(0, n || 5);
}
/* ההצעות של שורה, כמו שהן מוצגות: אחרי "הצעת AI" — רק מה שה-AI בחר (r.ai, גם כשלא מצא כלום); לפניה — לפי הציון */
function lbkSugOf(r) {
  LBK.sug = LBK.sug || {}; if (LBK.sug[r.id]) return LBK.sug[r.id];
  let out = [];
  if (Array.isArray(r.ai)) { for (const a of r.ai) { const f = fxOf(a.sku); if (f && lbkUsable(f) && !out.some(x => x.f.sku === f.sku)) out.push({ f, ai: true, why: a.why || '' }); } }
  else out = lbkSuggest(r, 5);
  return LBK.sug[r.id] = out;
}
/* פירוק שנשמר בגרסה קודמת: מוצר שנבחר אז אוטומטית (לא ע"י המשתמש, ועוד לא נכנס להצעה) מתבטל — עכשיו בוחרים מההצעות או ב"שימוש בהצעות המובילות" */
function lbkReauto(B) {
  if (!B || B.v === 3) return; B.v = 3;
  for (const r of B.rows) if (r.auto && !r.off && !(r.placedN > 0)) { r.sku = null; r.auto = false; }
  lbkDirty();
}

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
    if (LBK && LBK.reload && P.lightBreak) { LBK.img = String(fr.result); LBK.reload = false; window.__lbkMem = { at: P.lightBreak.at, img: LBK.img }; lbkRender();
      lbkKeepImg(LBK.img).then(ok => { if (ok) { save(); uiToast('🖼 התמונה נשמרה בפרויקט עם הסימונים'); } }); return; }
    const url = String(fr.result), nm = f.name.replace(/\.[a-z0-9]+$/i, '');
    lbkAsPlan(url, nm).then(ok => { lbkStart(ok ? P.bg : url, ok ? 'bg' : 'file', nm); if (ok) uiToast('🖼 התמונה מוצגת על המסך כתכנית "' + curSheet(P).name + '"', 5000); });
  };
  fr.readAsDataURL(f);
}
/* התמונה מוצגת על המסך כמו תכנית: רקע של הגיליון הנוכחי כשהוא ריק, אחרת גיליון חדש בשם התמונה. מחזיר true כשנכנסה */
function lbkSheetEmpty(sh) { return !!sh && !(P.hasBg || P.hasPdf || P.bg) && !['nodes', 'cables', 'conduits', 'zones', 'zonesLight', 'zonesVideo'].some(k => (sh[k] || []).length); }
async function lbkAsPlan(url, name) {
  const proj = P;
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    if (P !== proj || !im.naturalWidth) return false;
    const k = Math.min(1, 3000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    const nm = String(name || 'תמונה').slice(0, 40), sh0 = curSheet(P);
    if (!lbkSheetEmpty(sh0)) sheetAdd(nm, { quiet: true }); else if (name && /^תכנית \d+$/.test(sh0.name || '')) sh0.name = nm;
    const sh = curSheet(P);
    P.bg = c.toDataURL('image/jpeg', 0.85); P.bgPdf = undefined; P.hasPdf = false; if (typeof bgSharpReset === 'function') bgSharpReset();
    P.bgW = fitBgW(c.width, c.height); P.bgOff = bgCenteredOff(P.bgW, Math.round(P.bgW * c.height / c.width)); P.bgOp = 1;   /* צילום / הדמיה — בלי שקיפות */
    P.calOk = undefined; P.calSrc = ''; P.autoScale = undefined;
    if (!sh.view) sh.view = 'front';   /* הדמיה / צילום במה = מבט מהקהל: בלי אזורים וכיסוי */
    render(); setTimeout(() => { if (typeof resetView100 === 'function') resetView100(); }, 100); save();
    return true;
  } catch (e) { console.warn('lbkAsPlan', e); return false; }
}
/* פירוק קיים שהתמונה שלו עוד לא על המסך → מציגים אותה כתכנית ומקשרים את הפירוק אליה */
async function lbkShowAsPlan(quiet, img) {
  const B = P.lightBreak, W = LBK; img = img || (W && W.img); if (!B || !img) return false;
  if (!(await lbkAsPlan(img, B.name))) { if (!quiet) uiToast('התמונה לא נטענה'); return false; }
  B.src = 'bg'; B.sheet = P.curSheet; B.bgLen = String(P.bg).length; if (W && LBK === W) W.src = 'bg'; save(); render();
  uiToast('🖼 התמונה מוצגת על המסך כתכנית "' + curSheet(P).name + '"', 5000); if (W && LBK === W) lbkRender();
  return true;
}
/* הלשונית של הצילום בשורת התכניות: עוברת לתכנית שלו; צילום שעוד לא נכנס כתכנית — נכנס עכשיו */
function lbkPhotoTab() {
  const B = P.lightBreak; if (!B) return; const sh = lbkPlanSheet(B);
  if (sh) { if (P.curSheet !== sh.id) sheetGo(sh.id); return; }
  const img = (window.__lbkMem && window.__lbkMem.at === B.at && window.__lbkMem.img) || P.lbImg;
  if (img) lbkShowAsPlan(false, img); else lbkOpen();   /* אין תמונה שמורה (או שהיא עוד בדרך מהשרת) — החלון מציג אותה / מבקש לטעון */
}
function lbkTabsSync() { const h = document.getElementById('shTabsHost'); if (h && typeof sheetTabsHTML === 'function') h.innerHTML = sheetTabsHTML(); }
/* הגיליון שעליו מוצגת התמונה של הפירוק (אם יש) */
function lbkPlanSheet(B) { return B && B.src === 'bg' && B.sheet ? (P.sheets || []).find(sh => sh.id === B.sheet) || null : null; }
/* שומר בפרויקט עותק מוקטן של התמונה שנותחה (עד 2000px, JPEG) — המסגרות יחסיות (0–1) ולכן מתאימות לכל גודל */
async function lbkKeepImg(url) {
  const proj = P;
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    proj.lbImg = c.toDataURL('image/jpeg', 0.84); return true;
  } catch (e) { return false; }
}
/* פרויקט שנטען "קל": התמונה מגיעה מהשרת בגישה הראשונה ל-P.lbImg — מחכים לה ומציירים */
function lbkAwaitImg() {
  const W = LBK, proj = P; let n = 0; W.imgWait = true;
  const tick = () => { if (LBK !== W || P !== proj) return; const v = proj.lbImg; if (v) { W.imgWait = false; if (!W.img) { W.img = v; lbkRender(); } return; } if (++n > 60) { W.imgWait = false; lbkRender(); return; } setTimeout(tick, 300); };
  tick();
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
  LBK = { img: mem || (lbkOnPlan() && P.bg) || P.lbImg || null, src: B.src, name: B.name, view: 'res', stage: B.stage || {}, model: B.model, detail: true, sel: null };
  if (!LBK.img && P.hasLb) lbkAwaitImg();
  lbkWin();
  /* פירוק מלפני שהתמונות הוצגו כתכנית, בפרויקט שהתכנית היחידה שלו ריקה — התמונה נכנסת אליה */
  if (LBK.img && !lbkPlanSheet(B) && (P.sheets || []).length === 1 && lbkSheetEmpty(curSheet(P))) lbkShowAsPlan(true);
}
function lbkClose() { if (LBK && LBK.tick) clearInterval(LBK.tick); LBK = null; lbkTabsSync(); const ov = document.getElementById('lbkWin'); if (ov) ov.remove(); const ic = document.getElementById('lbkImgCss'); if (ic) ic.remove(); if (typeof dwizRender === 'function' && typeof DWIZ !== 'undefined' && DWIZ) dwizRender(); }
/* התמונה היא תכנית הרקע של הגיליון הפתוח? רק אז אפשר להציב את הפנסים על התכנית */
function lbkOnPlan() { const B = P.lightBreak; return !!(B && B.src === 'bg' && B.sheet === P.curSheet && P.bg && (!B.bgLen || B.bgLen === String(P.bg).length)); }   /* bgLen: הרקע הוחלף / נחתך מאז הניתוח → המיקומים כבר לא שלו */

function lbkWin() {
  const old = document.getElementById('lbkWin'); if (old) old.remove();
  if (!document.getElementById('lbkCss')) {
    const st = document.createElement('style'); st.id = 'lbkCss';
    st.textContent = `
      #lbkWin .lbkBox{max-width:min(1800px,98vw)!important;width:98%!important;height:94vh;padding:0!important;display:flex;flex-direction:column;overflow:hidden}
      #lbkWin .lbkHd{display:flex;align-items:center;gap:8px;padding:11px 14px;background:linear-gradient(135deg,#1a1e28,#2d3444);color:#fff}
      #lbkWin .lbkHd b{flex:1;font-size:15px}
      #lbkWin .lbkHd button{background:transparent;border:none;color:#fff;font-size:16px;cursor:pointer}
      #lbkWin .lbkCols{flex:1;min-height:0;display:flex;gap:0}
      #lbkWin .lbkList{flex:0 0 520px;max-width:54%;overflow-y:auto;padding:12px 14px;border-inline-end:1px solid #ece8df}
      #lbkWin .lbkPic{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:#15181f;direction:ltr}
      #lbkWin .lbkView{flex:1;min-height:0;overflow:auto;padding:12px;position:relative;cursor:grab}
      #lbkWin .lbkView.pan{cursor:grabbing}
      #lbkWin .lbkView.mark{cursor:crosshair}
      #lbkWin .lbkView.mark [data-box]{cursor:crosshair!important}
      #lbkWin .lbkTools{flex:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;background:#1f232d;direction:rtl}
      #lbkWin .lbkTools button{padding:6px 10px;border-radius:8px;border:1px solid #3a4050;background:#2a2f3b;color:#fff;cursor:pointer;font-size:12.5px;font-weight:700}
      #lbkWin .lbkTools button:hover{background:#353b49}
      #lbkWin .lbkTools button.on{background:#f5a623;border-color:#f5a623;color:#1a1e28}
      #lbkWin .lbkTools [data-zl]{min-width:44px;text-align:center;color:#cfd3dc;font-size:12px;font-weight:700;direction:ltr}
      #lbkWin .lbkTools i{flex:1;min-width:10px;font-style:normal;font-size:11px;color:#8f96a6;text-align:end}
      #lbkWin .lbkAsk{flex:none;display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:8px 10px;background:#fff7e0;border-bottom:2px solid #f5a623;direction:rtl;font-size:12.5px}
      #lbkWin .lbkAsk select{flex:1;min-width:170px;padding:7px 6px;border:1px solid #cfc9bb;border-radius:8px;font-size:12.5px}
      #lbkWin .lbkAsk button{padding:7px 12px;border-radius:8px;border:1px solid #ddd;background:#fff;cursor:pointer;font-size:12.5px;font-weight:700}
      #lbkWin .lbkAsk button.go{background:#0f6e56;color:#fff;border:none}
      #lbkWin .lbkCard{flex:none;max-height:42%;overflow:auto;background:#fff;direction:rtl;border-top:3px solid #534ab7}
      #lbkWin .lbkCard .lbkNav{display:flex;align-items:center;gap:8px;padding:6px 10px;background:#f4f2ec;font-size:12.5px}
      #lbkWin .lbkCard .lbkNav b{flex:1}
      #lbkWin .lbkCard .lbkNav button{padding:5px 10px;border-radius:8px;border:1px solid #d9d4c8;background:#fff;cursor:pointer;font-size:12.5px;font-weight:700}
      #lbkWin .lbkCard .lbkT td{border-top:none}
      #lbkWin .lbkDraft{position:absolute;border:2px dashed #fff;outline:1px solid #000;background:rgba(245,166,35,.25);pointer-events:none;box-sizing:border-box}
      #lbkWin .lbkTh.pic{cursor:zoom-in}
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
      #lbkWin .lbkCols.res .lbkList{flex:1 1 auto;max-width:none}
      #lbkWin .lbkCols.res .lbkPic{flex:0 0 46%}
      #lbkWin .lbkCols.res.big .lbkList{display:none}
      #lbkWin .lbkCols.res.big .lbkPic{flex:1 1 auto}
      #lbkWin details.lbkSum summary{cursor:pointer;font-weight:700}
      #lbkWin details.lbkSum summary span{font-weight:400;color:#8a8377;font-size:10.5px}
      #lbkWin .lbkBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 6px}
      #lbkWin .lbkBar b{flex:1;font-size:13.5px;min-width:150px}
      #lbkWin .lbkBar b span{font-weight:400;font-size:12px;color:#534ab7;margin-inline-start:8px}
      #lbkWin .lbkBar button{padding:7px 12px;border-radius:9px;border:1px solid #d9d4c8;background:#fff;cursor:pointer;font-size:12.5px;font-weight:700}
      #lbkWin .lbkBar button.ai{color:#534ab7;border-color:#cfcaf0}
      #lbkWin .lbkBar button[disabled]{opacity:.55;cursor:wait}
      #lbkWin .lbkTw{border:1px solid #e6e3dc;border-radius:11px;margin-bottom:8px;overflow-x:auto}
      #lbkWin table.lbkT{width:100%;min-width:640px;border-collapse:collapse;font-size:12.5px}
      #lbkWin .lbkT th{background:#f4f2ec;font-size:11px;color:#6b665c;font-weight:700;text-align:start;padding:7px 8px;white-space:nowrap}
      #lbkWin .lbkT td{padding:8px;border-top:1px solid #ece8df;vertical-align:top;cursor:pointer}
      #lbkWin .lbkT td:nth-child(4){min-width:190px}
      #lbkWin .lbkT td:nth-child(5){width:200px}
      #lbkWin .lbkT td:nth-child(6){min-width:180px;width:26%}
      #lbkWin .lbkT tr.sel td{background:#f3f1fd}
      #lbkWin .lbkT tr.off td>*{opacity:.45}
      #lbkWin .lbkT tr.off td:first-child>*{opacity:1}
      #lbkWin .lbkTh{position:relative;width:84px;height:84px;border-radius:8px;border:2px solid;background-color:#15181f;background-repeat:no-repeat;transition:transform .12s}
      #lbkWin .lbkTh.pic:hover{transform:scale(2);z-index:6;box-shadow:0 6px 22px rgba(0,0,0,.4)}
      #lbkWin .lbkTh>i{position:absolute;border:2px solid;box-sizing:border-box;border-radius:2px;pointer-events:none}
      #lbkWin .lbkTh.none{background-image:none!important;display:flex;align-items:center;justify-content:center;color:#fff;font-size:9.5px;font-weight:700;text-align:center;line-height:1.25;padding:3px;box-sizing:content-box}
      #lbkWin .lbkTh .lbkDot{position:absolute;top:-7px;inset-inline-start:-7px;border:1.5px solid #fff}
      #lbkWin .lbkDot{flex:none;min-width:20px;height:20px;border-radius:10px;color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;padding:0 5px;box-sizing:border-box}
      #lbkWin .lbkChip{flex:none;font-size:10px;font-weight:700;border-radius:9px;padding:1px 7px;white-space:nowrap}
      #lbkWin input.lbkQ{width:58px;padding:6px 5px;border:1px solid #cfc9bb;border-radius:8px;font-size:14px;font-weight:700;text-align:center}
      #lbkWin .lbkNoSku{color:#b45309;font-weight:700}
      #lbkWin .lbkItem{display:flex;gap:7px;align-items:flex-start}
      #lbkWin .lbkItem img{width:44px;height:44px;object-fit:contain;border-radius:6px;background:#f4f4f4;flex:none}
      #lbkWin .lbkItem b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;line-height:1.35}
      #lbkWin .lbkMiss{font-size:12px;color:#8a5a00}
      #lbkWin .lbkFt button[disabled]{opacity:.5;cursor:not-allowed}
      #lbkWin .lbkMeta{font-size:11px;color:#6b665c;margin:3px 0 0;line-height:1.5}
      #lbkWin .lbkWarn{font-size:11px;color:#8a5a00;background:#fdf3dc;border-radius:7px;padding:3px 7px;margin-top:4px}
      #lbkWin .lbkProd{display:flex;align-items:center;gap:5px;min-width:190px}
      #lbkWin .lbkProd select{flex:1;min-width:0;width:100%;padding:7px 5px;border:1px solid #cfc9bb;border-radius:7px;font-size:11.5px}
      #lbkWin .lbkProd button{flex:none;padding:4px 8px;border-radius:7px;border:1px solid #ddd;background:#faf8f4;cursor:pointer}
      #lbkWin .lbkStage{position:relative;line-height:0;margin:0 auto;user-select:none}
      #lbkWin .lbkStage img{pointer-events:none}
      #lbkWin .lbkStage img{width:100%;display:block;border-radius:8px}
      #lbkWin .lbkStage svg{position:absolute;inset:0;width:100%;height:100%}
      #lbkWin .lbkEmpty{color:#cfd3dc;font-size:13px;line-height:1.7;text-align:center;padding:60px 20px;direction:rtl}
      #lbkWin .lbkEmpty button{margin-top:10px;padding:9px 14px;border-radius:9px;border:none;background:#534ab7;color:#fff;font-weight:700;cursor:pointer}
      @media (max-width:1100px){#lbkWin .lbkCols.res{flex-direction:column;overflow-y:auto}#lbkWin .lbkCols.res .lbkPic{order:-1;flex:none;height:62vh}#lbkWin .lbkCols.res.big .lbkPic{height:auto;flex:1 1 auto}#lbkWin .lbkCols.res .lbkList{flex:none;overflow:visible;border:none}}
      @media (max-width:900px){#lbkWin .lbkCols{flex-direction:column;overflow-y:auto}#lbkWin .lbkPic{order:-1;flex:none}#lbkWin .lbkList{flex:none;max-width:none;overflow:visible;border:none}#lbkWin .lbkCols:not(.res) .lbkView{overflow:visible}}`;
    document.head.appendChild(st);
  }
  const ov = uiModal(''); ov.id = 'lbkWin'; ov.firstElementChild.className = 'lbkBox';
  /* האזנה אחת לכל החלון — השורות נבנות מחדש בכל רינדור */
  ov.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'), row = e.target.closest('[data-row]'), bx = e.target.closest('[data-box]'), del = e.target.closest('[data-delbox]'), th = e.target.closest('.lbkTh.pic');
    if (LBK.noClick) { LBK.noClick = false; if (e.target.closest('.lbkView')) return; }   /* סוף גרירה (הזזה / מסגרת) — לא לחיצה */
    if (del) { const [rid, bi] = del.dataset.delbox.split('|'); return lbkBoxDel(rid, +bi); }
    if (bx) { lbkSelect(bx.dataset.box, true); return; }
    if (th && row) return lbkFocus(row.dataset.row);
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
      if (k === 'top') return lbkUseTop();
      if (k === 'ai') return lbkAiMatch();
      if (k === 'asplan') return lbkShowAsPlan();
      if (k === 'goplan') { const B = P.lightBreak, sh = lbkPlanSheet(B); if (sh) { lbkClose(); if (P.curSheet !== sh.id) sheetGo(sh.id); else if (typeof viewToContent === 'function') viewToContent(); } return; }
      if (k === 'zin') return lbkZoomTo((LBK.zoom || 1) * 1.5);
      if (k === 'zout') return lbkZoomTo((LBK.zoom || 1) / 1.5);
      if (k === 'zfit') return lbkZoomTo(1);
      if (k === 'big') { LBK.big = !LBK.big; return lbkRender(); }
      if (k === 'mark') { LBK.mark = !LBK.mark; LBK.draft = null; return lbkRender(); }
      if (k === 'dok') return lbkDraftOk();
      if (k === 'dno') { LBK.draft = null; return lbkRender(); }
      if (k === 'prev') return lbkStep(-1);
      if (k === 'next') return lbkStep(1);
      if (k === 'dsel') return;
      if (k === 'on' || k === 'qty' || k === 'sku') return; }
    if (row && !e.target.closest('input,select,button,a')) lbkSelect(row.dataset.row);
  });
  ov.addEventListener('input', e => { const a = e.target.dataset.act, row = e.target.closest('[data-row]');
    if (a === 'qty' && row) { const r = lbkRow(row.dataset.row); if (r) { r.qty = Math.max(0, Math.round(+e.target.value || 0)); lbkTotals(); lbkDirty(); } }
    if (a && a.startsWith('st:')) LBK.stage[a.slice(3)] = e.target.value; });
  ov.addEventListener('change', e => { const a = e.target.dataset.act, row = e.target.closest('[data-row]');
    if (a === 'on' && row) { const r = lbkRow(row.dataset.row); if (r) { r.on = e.target.checked; lbkDirty(); lbkRender(); } }
    if (a === 'qty' && row) lbkRender();
    if (a === 'sku' && row) { const r = lbkRow(row.dataset.row); if (r) { r.sku = e.target.value || null; r.auto = false; lbkDirty(); lbkRender(); } }
    if (a === 'model') LBK.model = e.target.value;
    if (a === 'dsel') LBK.dsel = e.target.value;
    if (a === 'detail') LBK.detail = e.target.checked; });
  /* גרירת תמונה חדשה אל החלון */
  ov.addEventListener('dragover', e => { e.preventDefault(); });
  ov.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) lbkFromFile(f); });
  /* התמונה: גלגלת = הגדלה סביב הסמן · גרירה = הזזה · במצב סימון גרירה = מסגרת חדשה · לחיצה כפולה = הגדלה */
  ov.addEventListener('wheel', e => { const v = e.target.closest && e.target.closest('.lbkView'); if (!v || !LBK || LBK.view !== 'res' || !P.lightBreak) return;
    e.preventDefault(); const vr = v.getBoundingClientRect(); lbkZoomTo((LBK.zoom || 1) * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - vr.left, e.clientY - vr.top); }, { passive: false });
  ov.addEventListener('dblclick', e => { const v = e.target.closest('.lbkView'); if (!v || !LBK || LBK.view !== 'res' || LBK.mark || !P.lightBreak) return;
    const vr = v.getBoundingClientRect(); lbkZoomTo((LBK.zoom || 1) * 2, e.clientX - vr.left, e.clientY - vr.top); });
  ov.addEventListener('pointerdown', e => { const v = e.target.closest('.lbkView'); if (!v || e.button !== 0 || !LBK || LBK.view !== 'res' || !P.lightBreak || e.target.closest('[data-delbox]')) return;
    const st = v.querySelector('.lbkStage'); if (!st) return; const W = LBK, x0 = e.clientX, y0 = e.clientY, sl = v.scrollLeft, tp = v.scrollTop; let moved = false, dr = null;
    const norm = ev => { const r = st.getBoundingClientRect(); return [Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))]; }, p0 = norm(e);
    const mv = ev => { if (LBK !== W) return up(ev); if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return; moved = true;
      if (W.mark) { const p1 = norm(ev); if (!dr) { dr = document.createElement('div'); dr.className = 'lbkDraft'; st.appendChild(dr); }
        dr.__b = { x1: Math.min(p0[0], p1[0]), y1: Math.min(p0[1], p1[1]), x2: Math.max(p0[0], p1[0]), y2: Math.max(p0[1], p1[1]) };
        dr.style.cssText = 'left:' + dr.__b.x1 * 100 + '%;top:' + dr.__b.y1 * 100 + '%;width:' + (dr.__b.x2 - dr.__b.x1) * 100 + '%;height:' + (dr.__b.y2 - dr.__b.y1) * 100 + '%'; }
      else { v.classList.add('pan'); v.scrollLeft = sl - (ev.clientX - x0); v.scrollTop = tp - (ev.clientY - y0); } };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); v.classList.remove('pan'); if (!moved || LBK !== W) return;
      W.noClick = true; setTimeout(() => { W.noClick = false; }, 50);
      if (dr) { const b = dr.__b, r = st.getBoundingClientRect(); dr.remove(); if (b && (b.x2 - b.x1) * r.width >= 6 && (b.y2 - b.y1) * r.height >= 6) { W.draft = b; if (W.sel) W.dsel = 'r:' + W.sel; lbkRender(); } } };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); e.preventDefault(); });
  if (!window.__lbkRz) { window.__lbkRz = true; window.addEventListener('resize', () => { if (LBK) lbkPicFit(); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && LBK && document.getElementById('lbkWin') && (LBK.draft || LBK.mark) && !document.querySelector('.uiDlgOv:not(#lbkWin)')) { e.stopPropagation(); if (LBK.draft) LBK.draft = null; else LBK.mark = false; lbkRender(); } }, true); }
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
  const on = B.rows.filter(r => r.on && (+r.qty || 0) > 0), units = on.reduce((s, r) => s + (+r.qty || 0), 0), sum = on.reduce((s, r) => s + (+r.qty || 0) * lbkPrice(r.sku), 0);
  return on.length + ' שורות · ' + units + ' יחידות · ₪' + Math.round(sum).toLocaleString();
}
function lbkTotals() { const el = document.querySelector('#lbkWin [data-tot]'); if (el) el.textContent = lbkTotalsText(); }

/* ---------- רינדור ---------- */
/* שורות שצריכות מק"ט: מסומנות, עם כמות, ציוד תאורה */
function lbkNeed(B) { return B.rows.filter(r => r.on && (+r.qty || 0) > 0 && !(LBK_CAT[r.cat] || {}).none); }
function lbkRender() {
  const ov = document.getElementById('lbkWin'); if (!ov || !LBK) return;
  const box = ov.firstElementChild, B = P.lightBreak, res = LBK.view === 'res' && B;
  if (res) lbkReauto(B);
  /* פירוק שה-AI עוד לא התאים לו דגמים (חדש, או שנשמר לפני שהייתה התאמה) — פעם אחת לכל פתיחה של החלון, ברקע */
  if (res && !B.aiAt && !LBK.aiBusy && !LBK.aiTried) { LBK.aiTried = true; const W = LBK; setTimeout(() => { if (LBK === W) lbkAiMatch(true); }, 60); }
  /* התמונה כרקע של התמונות הקטנות בשורות — כלל CSS אחד, לא העתק של התמונה בכל שורה */
  let ic = document.getElementById('lbkImgCss'); if (!ic) { ic = document.createElement('style'); ic.id = 'lbkImgCss'; document.head.appendChild(ic); }
  if (ic.__img !== LBK.img) { ic.__img = LBK.img; ic.textContent = LBK.img ? '#lbkWin .lbkTh{background-image:url("' + LBK.img + '")}' : ''; }
  const sc = box.querySelector('.lbkList'), top = sc ? sc.scrollTop : 0, cl = box.querySelector('.lbkCols'), top2 = cl ? cl.scrollTop : 0;   /* בחלון צר הגלילה היא של .lbkCols */
  const vw0 = box.querySelector('.lbkView'), vsl = vw0 ? vw0.scrollLeft : 0, vst = vw0 ? vw0.scrollTop : 0;
  const need = res ? lbkNeed(B).filter(r => !(r.placedN > 0)) : [], miss = need.filter(r => !r.sku).length, nOk = need.length - miss;
  box.innerHTML = `<div class="lbkHd"><b>🎨 פירוק תמונה לרשימת פנסים${LBK.name ? ' — ' + esc(String(LBK.name).slice(0, 40)) : ''}</b><button data-act="x" title="סגור">✕</button></div>
    <div class="lbkCols ${res ? 'res' : ''} ${res && LBK.big && LBK.img ? 'big' : ''}"><div class="lbkList">${res ? lbkResHTML(B) : lbkFormHTML()}</div><div class="lbkPic">${lbkPicHTML(res ? B : null)}</div></div>
    ${res ? `<div class="lbkFt"><b data-tot>${lbkTotalsText()}</b>
      ${miss ? '<span class="lbkMiss">ל-' + miss + ' שורות מסומנות עדיין אין מק"ט. בחרו מק"ט, או בטלו את סימון השורה.</span>' : ''}
      <button data-act="again" title="ניתוח חדש של אותה תמונה — עם מידות, הערות או מודל אחר">🔄 נתח מחדש</button>
      <button data-act="new">📁 תמונה אחרת</button>
      ${!LBK.img ? '' : lbkPlanSheet(B) ? '<button data-act="goplan" title="סוגר את החלון ומציג את התמונה על המסך, בתכנית שלה">🗺 הצג את התמונה בתכנית</button>' : '<button data-act="asplan" title="התמונה נכנסת כתכנית רקע — בתכנית הריקה הנוכחית, או בתכנית חדשה בשמה">🗺 הצג את התמונה כתכנית</button>'}
      ${lbkOnPlan() && !B.placed ? '<button class="go2" data-act="place" ' + (miss ? 'disabled' : '') + ' title="כל פנס מוצב על התכנית במקום שסומן בתמונה, והשורות נכנסות להצעת התאורה">📍 הצב על התכנית + הצעה</button>' : ''}
      <button class="go" data-act="offer" ${miss || (!nOk && !B.offered) ? 'disabled' : ''}>${B.offered ? '🔄 עדכן את הצעת התאורה (' + nOk + ')' : '🧾 הוספת ' + nOk + ' פריטים להצעה'}</button>
      ${B.offered ? '<button data-act="table">🧾 פתח את טבלת ההצעה</button>' : ''}</div>` : ''}`;
  const sc2 = box.querySelector('.lbkList'); if (sc2) sc2.scrollTop = top;
  const cl2 = box.querySelector('.lbkCols'); if (cl2) cl2.scrollTop = top2;
  lbkPicFit(); const vw2 = box.querySelector('.lbkView'); if (vw2) { vw2.scrollLeft = vsl; vw2.scrollTop = vst; }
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
  const I = B.info || {}, m = LBK_MODELS.find(x => x.id === B.model), need = lbkNeed(B), ok = need.filter(r => r.sku).length;
  return `<details class="lbkSum"><summary>${I.render_type && LBK_RENDER[I.render_type] ? LBK_RENDER[I.render_type] + ' · ' : ''}סיכום הניתוח <span>${esc((m && m.l) || B.model || '')}${B.sec ? ' · ' + Math.round(B.sec) + ' שנ׳' : ''}${B.cost ? ' · $' + B.cost.toFixed(2) : ''}${B.at ? ' · ' + new Date(B.at).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</span></summary>
      <div style="margin-top:5px">${esc(I.summary || '')}</div>${I.scale ? '<div>📏 ' + esc(I.scale) + '</div>' : ''}${I.notes ? '<div>📝 ' + esc(I.notes) + '</div>' : ''}</details>
    <div class="lbkBar"><b>${B.rows.length} שורות, ל-${ok} יש מק"ט${LBK.aiBusy ? '<span>⏳ ה-AI מתאים ' + LBK.aiBusy + ' שורות לפריטים…</span>' : ''}</b>
      <button data-act="top" title="לכל שורה מסומנת שעוד אין לה מק&quot;ט נבחרת ההצעה הראשונה שלה">שימוש בהצעות המובילות</button>
      <button class="ai" data-act="ai" ${LBK.aiBusy ? 'disabled' : ''} title="ה-AI בוחר לכל שורה עד 3 דגמים מהקטלוג של KO — לפי הסוג, ההספק והדגמים המקבילים בשוק">✨ הצעת AI</button></div>
    <p class="hint" style="margin-bottom:6px">התמונה הקטנה בכל שורה היא הפנס שסומן באותו צבע בתמונה. לחיצה על שורה מדגישה את כל הפנסים שלה.</p>
    <div class="lbkTw"><table class="lbkT"><thead><tr><th></th><th>בתמונה</th><th>כמות</th><th>מה זוהה בתמונה</th><th>מק"ט</th><th>שם הפריט</th></tr></thead>
      <tbody>${B.rows.map((r, i) => lbkRowHTML(r, i, B)).join('')}</tbody></table></div>
    <button data-act="add" style="width:100%;padding:8px;border-radius:9px;border:1px dashed #bbb;background:#fff;cursor:pointer;font-size:12.5px">➕ שורה נוספת — פנס שלא זוהה</button>`;
}
/* התמונה הקטנה של השורה: חיתוך מהתמונה סביב המסגרת הגדולה ביותר של השורה, עם המסגרת בצבע השורה.
   בלי canvas — התמונה היא רקע (כלל ב-#lbkImgCss) והחיתוך נקבע ב-background-size / position */
function lbkThumbHTML(r, i, col, B) {
  const T = 84, dot = `<span class="lbkDot" style="background:${col}">${i + 1}</span>`;
  if (!LBK.img || !r.boxes.length) return `<div class="lbkTh none" style="border-color:${col};background-color:${col}">${dot}${r.cat === 'manual' ? 'נוסף ידנית' : r.boxes.length ? '' : 'לא נראה בתמונה'}</div>`;
  const W = B.w || 1000, H = B.h || 1000, ar = b => (b.x2 - b.x1) * (b.y2 - b.y1), b = r.boxes.reduce((a, c) => ar(c) > ar(a) ? c : a);
  const S = Math.min(Math.min(W, H), Math.max(Math.max((b.x2 - b.x1) * W, (b.y2 - b.y1) * H) * 1.7, Math.min(W, H) * 0.09));
  const x0 = Math.min(Math.max(0, (b.x1 + b.x2) / 2 * W - S / 2), W - S), y0 = Math.min(Math.max(0, (b.y1 + b.y2) / 2 * H - S / 2), H - S), k = T / S, px = v => (v * k).toFixed(1) + 'px';
  return `<div class="lbkTh pic" style="border-color:${col};background-size:${px(W)} ${px(H)};background-position:${px(-x0)} ${px(-y0)}">${dot}<i style="left:${px(b.x1 * W - x0)};top:${px(b.y1 * H - y0)};width:${px((b.x2 - b.x1) * W)};height:${px((b.y2 - b.y1) * H)};border-color:${col}${r.ellipse ? ';border-radius:50%' : ''}"></i></div>`;
}
function lbkRowHTML(r, i, B) {
  const C = LBK_CAT[r.cat] || LBK_CAT.manual, col = LBK_COL[i % LBK_COL.length], f = r.sku ? fxOf(r.sku) : null, pr = f ? fxPrice(f) : 0, stk = f ? fxStock(f) : null;
  const sug = lbkSugOf(r), opts = sug.slice(), cf = LBK_CONF[r.conf], placed = (r.placedN || 0) > 0; if (f && !opts.some(x => x.f.sku === f.sku)) opts.unshift({ f });
  const opt = x => { const st = fxStock(x.f), p = fxPrice(x.f); return `<option value="${esc(x.f.sku)}" ${r.sku === x.f.sku ? 'selected' : ''}>${x.ai ? '✨ ' : ''}${esc(x.f.sku)} · ${esc(lbkShort(x.f))}${p ? ' · ₪' + Math.round(p).toLocaleString() : ''}${st == null ? '' : st > 0 ? ' · במלאי ' + st : ' · אזל'}</option>`; };
  const tech = [r.spec, r.optics, r.size].filter(Boolean).map(esc).join(' · '), ai = f && Array.isArray(r.ai) ? r.ai.find(a => a.sku === f.sku) : null;
  return `<tr class="${r.on ? '' : 'off'} ${LBK.sel === r.id ? 'sel' : ''}" data-row="${r.id}">
    <td><input type="checkbox" data-act="on" ${r.on ? 'checked' : ''} ${placed ? 'disabled' : ''} title="נכנס להצעה"></td>
    <td>${lbkThumbHTML(r, i, col, B)}</td>
    <td><input class="lbkQ" type="number" min="0" data-act="qty" value="${+r.qty || 0}" ${placed ? 'disabled' : ''}></td>
    <td title="${esc(r.why || '')}"><b>${esc(r.he || r.en || '')}</b> ${cf ? `<span class="lbkChip" style="color:${cf[1]};background:${cf[2]}">${cf[0]}</span>` : ''}
      <div class="lbkMeta">${C.l}${r.zone ? ' · ' + esc(r.zone) : ''}${r.cat === 'manual' ? '' : r.boxes.length ? ' · סומנו ' + r.boxes.length + ' בתמונה' : ' · הוסק מהאפקט'}${placed ? ' · <b style="color:#0f6e56">✓ הוצבו ' + r.placedN + ' על התכנית</b>' : ''}</div>
      ${tech ? '<div class="lbkMeta">🔧 <span dir="auto">' + tech + '</span></div>' : ''}
      ${C.bySize && r.on ? '<div class="lbkWarn">📐 נמכר לפי מטר, מ״ר או מקטע — קבע את הכמות לפי הגודל' + (r.size ? ': ' + esc(r.size) : '') + '</div>' : ''}</td>
    <td>${C.none ? '' : `<div class="lbkProd"><select data-act="sku" dir="${f ? 'ltr' : 'rtl'}" ${placed ? 'disabled' : ''}><option value="">${sug.length ? sug.length + ' הצעות לבחירה' : 'אין הצעה — חפש 🔍'}</option>${opts.map(opt).join('')}</select>
      <button data-act="find" title="חיפוש בכל ספריית התאורה" ${placed ? 'disabled' : ''}>🔍</button></div>`}</td>
    <td>${C.none ? '<span class="lbkMeta">לא ציוד תאורה</span>'
      : f ? `<div class="lbkItem">${fxImg(f) ? '<img src="' + esc(fxImg(f)) + '" onerror="this.style.visibility=\'hidden\'">' : ''}<div><b title="${esc(f.name)}">${esc(f.name)}</b>
          <div class="lbkMeta">${fxSpecLine(f) ? esc(fxSpecLine(f)) + ' · ' : ''}${stk == null ? '' : stk > 0 ? '<span style="color:#0a7a4b">במלאי ' + stk + '</span> · ' : '<span style="color:#a32222">אזל</span> · '}${pr ? '<b style="display:inline">₪' + Math.round(pr).toLocaleString() + ' ליח׳</b>' : '<span style="color:#a32222">אין מחיר</span>'}</div>
          ${ai && ai.why ? '<div class="lbkMeta">✨ ' + esc(ai.why) + '</div>' : ''}</div></div>`
      : '<span class="lbkNoSku">אין מק"ט עדיין</span>'}</td></tr>`;
}
function lbkPicHTML(B) {
  if (!LBK.img) return LBK.imgWait ? '<div class="lbkEmpty">⏳ טוען את התמונה…</div>'
    : `<div class="lbkEmpty">התמונה של הפירוק הזה לא נשמרה (הוא נוצר לפני שהתמונות נשמרו בפרויקט).<br>טען אותה פעם אחת — מעכשיו היא נשמרת עם כל הסימונים, והרשימה והבחירות נשארות.<br><button data-act="reload">📁 טען את התמונה</button></div>`;
  if (!B) return `<div class="lbkView"><div class="lbkStage" style="max-width:100%"><img src="${LBK.img}" alt="" style="width:100%"></div></div>`;
  const W = B.w || 1000, H = B.h || 1000, si = LBK.sel ? B.rows.findIndex(r => r.id === LBK.sel) : -1, sr = si >= 0 ? B.rows[si] : null;
  const tools = `<div class="lbkTools"><button data-act="zout" title="הקטן" style="font-size:16px;line-height:1;padding:4px 11px">−</button><span data-zl>100%</span><button data-act="zin" title="הגדל" style="font-size:16px;line-height:1;padding:4px 11px">+</button>
      <button data-act="zfit" title="חזרה לתמונה המלאה">⤢ כל התמונה</button>
      <button data-act="mark" class="${LBK.mark ? 'on' : ''}" title="גרור מסגרת סביב פנס בתמונה — היא מתווספת לשורה שתבחר, או פותחת שורה חדשה">🖍 סמן מוצר</button>
      <button data-act="big" title="${LBK.big ? 'חזרה לטבלה ולתמונה זו לצד זו' : 'התמונה על כל החלון; השורה של הפנס שנבחר מוצגת מתחתיה'}">${LBK.big ? '↩ חזרה לטבלה' : '⛶ תמונה גדולה'}</button>
      <i>${LBK.mark ? 'גרור מסגרת סביב הפנס · ✕ מוחק סימון של השורה הנבחרת · Esc לסיום' : 'גלגלת = הגדלה · גרירה = הזזה · לחיצה על סימון = השורה שלו'}</i></div>`;
  let ask = '';
  if (LBK.draft) { const cats = Object.keys(LBK_CAT).filter(k => !LBK_CAT[k].none && k !== 'manual'), dv = LBK.dsel && (LBK_CAT[LBK.dsel.slice(2)] || B.rows.some(r => 'r:' + r.id === LBK.dsel)) ? LBK.dsel : sr ? 'r:' + sr.id : 'c:' + cats[0], o = (v, t) => `<option value="${v}" ${dv === v ? 'selected' : ''}>${t}</option>`;
    ask = `<div class="lbkAsk"><b>🖍 מה יש במסגרת שסימנת?</b><select data-act="dsel">${B.rows.length ? '<option disabled>— פנס של שורה קיימת —</option>' : ''}${B.rows.map((r, i) => o('r:' + r.id, (i + 1) + ' · ' + esc(String(r.he || r.en || '').slice(0, 60)))).join('')}
      <option disabled>— מוצר חדש, שורה חדשה —</option>${cats.map(k => o('c:' + k, '🆕 ' + LBK_CAT[k].l)).join('')}</select>
      <button class="go" data-act="dok">✓ הוסף את הסימון</button><button data-act="dno">ביטול</button></div>`; }
  const card = !LBK.big ? '' : `<div class="lbkCard"><div class="lbkNav"><b>${sr ? 'שורה ' + (si + 1) + ' מתוך ' + B.rows.length : 'לחץ על סימון בתמונה — השורה שלו תוצג כאן, עם בחירת המוצר'}</b><button data-act="prev">→ הקודמת</button><button data-act="next">הבאה ←</button></div>
      ${sr ? '<table class="lbkT"><tbody>' + lbkRowHTML(sr, si, B) + '</tbody></table>' : ''}</div>`;
  return `${tools}${ask}<div class="lbkView ${LBK.mark ? 'mark' : ''}"><div class="lbkStage"><img src="${LBK.img}" alt="" style="width:100%"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${lbkShapes(B)}</svg></div></div>${card}`;
}
/* הסימונים שעל התמונה. גודל המספר וה-✕ מתכווץ כשמגדילים, כדי שלא יכסו את הפנס */
function lbkShapes(B) {
  const W = B.w || 1000, H = B.h || 1000, sel = LBK.sel, z = LBK.zoom || 1, fs = Math.max(9, Math.round(W / 70)) / Math.pow(z, 0.9), d = LBK.draft;
  return B.rows.map((r, i) => { const col = LBK_COL[i % LBK_COL.length], on = sel === r.id, dim = sel && !on;
    return r.boxes.map((b, bi) => { const x = b.x1 * W, y = b.y1 * H, w = Math.max(2, (b.x2 - b.x1) * W), h = Math.max(2, (b.y2 - b.y1) * H);
      const st = `fill="${col}" fill-opacity="${on ? 0.22 : 0.05}" stroke="${col}" stroke-width="${on ? 3.2 : 1.8}" ${r.on ? '' : 'stroke-dasharray="6 5"'} opacity="${dim ? 0.3 : 1}" vector-effect="non-scaling-stroke" style="cursor:pointer" data-box="${r.id}"`;
      return (r.ellipse ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${st}/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${st}/>`)
        + (on ? `<g pointer-events="none"><rect x="${x}" y="${Math.max(0, y - fs * 1.25)}" width="${fs * (String(i + 1).length * 0.62 + 0.7)}" height="${fs * 1.2}" fill="${col}"/><text x="${x + fs * 0.3}" y="${Math.max(0, y - fs * 1.25) + fs * 0.95}" font-size="${fs}" font-weight="700" fill="#fff" font-family="sans-serif">${i + 1}</text></g>` : '')
        + (on && LBK.mark ? `<g data-delbox="${r.id}|${bi}" style="cursor:pointer"><title>מחק את הסימון הזה</title><circle cx="${x + w}" cy="${y}" r="${fs * 0.75}" fill="#a32222" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/><text x="${x + w}" y="${y + fs * 0.36}" font-size="${fs}" font-weight="700" fill="#fff" text-anchor="middle" font-family="sans-serif" pointer-events="none">✕</text></g>` : ''); }).join(''); }).join('')
    + (d ? `<rect x="${d.x1 * W}" y="${d.y1 * H}" width="${(d.x2 - d.x1) * W}" height="${(d.y2 - d.y1) * H}" fill="#f5a623" fill-opacity=".25" stroke="#fff" stroke-width="2.5" stroke-dasharray="7 5" vector-effect="non-scaling-stroke" pointer-events="none"/>` : '');
}
/* רוחב התמונה: בהגדלה 1 כולה נכנסת באזור התצוגה; מעבר לזה גוללים / גוררים */
function lbkPicFit() {
  const v = document.querySelector('#lbkWin .lbkView'), st = v && v.querySelector('.lbkStage'), B = P.lightBreak; if (!st || !LBK || !B || LBK.view !== 'res') return;
  const z = LBK.zoom || 1, vw = Math.max(80, v.offsetWidth - 26), vh = Math.max(80, v.offsetHeight - 26), stacked = v.offsetHeight < 120;
  st.style.width = Math.round((stacked ? vw : Math.min(vw, vh * (B.w || 1) / (B.h || 1))) * z) + 'px';
  const zl = document.querySelector('#lbkWin [data-zl]'); if (zl) zl.textContent = Math.round(z * 100) + '%';
}
/* הגדלה סביב נקודה באזור התצוגה (ברירת מחדל: המרכז) — בלי לצייר מחדש את החלון */
function lbkZoomTo(z, px, py) {
  const v = document.querySelector('#lbkWin .lbkView'), st = v && v.querySelector('.lbkStage'), B = P.lightBreak; if (!st || !LBK || !B) return;
  z = Math.min(10, Math.max(1, z)); if (px == null) { px = v.clientWidth / 2; py = v.clientHeight / 2; }
  const vr = v.getBoundingClientRect(), r = st.getBoundingClientRect(), u = (vr.left + px - r.left) / r.width, w = (vr.top + py - r.top) / r.height;
  LBK.zoom = z; lbkPicFit();
  const r2 = st.getBoundingClientRect(); v.scrollLeft += r2.left + u * r2.width - (vr.left + px); v.scrollTop += r2.top + w * r2.height - (vr.top + py);
  const sv = st.querySelector('svg'); if (sv) sv.innerHTML = lbkShapes(B);
}
/* לחיצה על התמונה הקטנה של שורה: בוחרים את השורה ומגדילים את התמונה על הפנס שלה; לחיצה נוספת = הפנס הבא של אותה שורה */
function lbkFocus(id, keep) {
  const B = P.lightBreak, r = lbkRow(id); if (!r || !B) return;
  if (!r.boxes.length || !LBK.img) { LBK.sel = id; LBK.fi = 0; return lbkRender(); }
  const ar = b => (b.x2 - b.x1) * (b.y2 - b.y1), ord = r.boxes.map((b, i) => i).sort((a, c) => ar(r.boxes[c]) - ar(r.boxes[a]));
  LBK.fi = LBK.sel === id && LBK.fi != null && !keep ? (LBK.fi + 1) % ord.length : 0; LBK.sel = id; lbkRender();
  const v = document.querySelector('#lbkWin .lbkView'), st = v && v.querySelector('.lbkStage'); if (!st) return;
  const b = r.boxes[ord[LBK.fi]], fw = st.offsetWidth / (LBK.zoom || 1), fh = fw * (B.h || 1) / (B.w || 1);
  LBK.zoom = Math.min(5, Math.max(1.6, Math.min(v.clientWidth * 0.22 / Math.max(1, (b.x2 - b.x1) * fw), v.clientHeight * 0.22 / Math.max(1, (b.y2 - b.y1) * fh)))); lbkPicFit();
  v.scrollLeft = st.offsetLeft + (b.x1 + b.x2) / 2 * st.offsetWidth - v.clientWidth / 2; v.scrollTop = st.offsetTop + (b.y1 + b.y2) / 2 * st.offsetHeight - v.clientHeight / 2;
  const sv = st.querySelector('svg'); if (sv) sv.innerHTML = lbkShapes(B);
}
function lbkStep(d) {
  const B = P.lightBreak; if (!B || !B.rows.length) return; const i = B.rows.findIndex(r => r.id === LBK.sel), n = B.rows.length;
  LBK.fi = null; lbkFocus(B.rows[i < 0 ? (d > 0 ? 0 : n - 1) : (i + d + n) % n].id, true);
}
/* מסגרת שהמשתמש גרר על התמונה → לשורה קיימת (עוד פנס מאותו סוג) או שורה חדשה לפי סוג */
function lbkDraftOk() {
  const B = P.lightBreak, d = LBK.draft, el = document.querySelector('#lbkWin [data-act="dsel"]'), v = (el && el.value) || LBK.dsel || ''; if (!B || !d || !v) return;
  const b = { x1: +d.x1.toFixed(4), y1: +d.y1.toFixed(4), x2: +d.x2.toFixed(4), y2: +d.y2.toFixed(4) }; let r;
  if (v.startsWith('r:')) { r = lbkRow(v.slice(2)); if (!r) return;
    const had = r.boxes.length; r.boxes.push(b); r.n = (+r.n || 0) + 1;
    if (had && !(LBK_CAT[r.cat] || {}).bySize && !(r.placedN > 0)) r.qty = (+r.qty || 0) + 1;   /* שורה שהוסקה מהאפקט (בלי סימונים) — הסימון רק מראה איפה היא, הכמות לא משתנה */
    uiToast('🖍 הסימון נוסף לשורה ' + (B.rows.indexOf(r) + 1) + (had && !(LBK_CAT[r.cat] || {}).bySize ? ' — הכמות ' + r.qty : '')); }
  else { const cat = v.slice(2), C = LBK_CAT[cat]; if (!C) return;
    r = { id: uid('lb'), cat, he: C.l, en: '', n: 1, conf: '', zone: '', lens: 0, optics: '', spec: '', why: '', size: '', market: [], ellipse: false, boxes: [b], on: true, qty: 1, sku: null, auto: false, user: true };
    B.rows.push(r); uiToast('🖍 נוספה שורה ' + B.rows.length + ' — ' + C.l + '. בחר לה מוצר'); }
  LBK.draft = null; LBK.dsel = 'r:' + r.id; LBK.sel = r.id; LBK.sug = null; lbkDirty(); lbkRender();
  if (!LBK.big) setTimeout(() => { const t = document.querySelector('#lbkWin .lbkList [data-row="' + r.id + '"]'); if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30);
}
function lbkBoxDel(rid, bi) {
  const r = lbkRow(rid); if (!r || !r.boxes[bi]) return;
  r.boxes.splice(bi, 1); r.n = Math.max(0, (+r.n || 0) - 1); LBK.fi = null;
  if (!(LBK_CAT[r.cat] || {}).bySize && !(r.placedN > 0) && (+r.qty || 0) > 0) r.qty = r.qty - 1;
  uiToast('הסימון נמחק — הכמות בשורה ' + (+r.qty || 0)); lbkDirty(); lbkRender();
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
      return r; });
    const u = j.usage || {}, m = LBK_MODELS.find(x => x.id === W.model), tin = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0), tout = u.output_tokens || 0;
    P.lightBreak = { v: 3, at: new Date().toISOString(), src: W.src, sheet: W.src === 'bg' ? P.curSheet : undefined, bgLen: W.src === 'bg' ? String(W.img).length : undefined, name: W.name, model: W.model, stage, w: prep.w, h: prep.h, sec: (Date.now() - W.t0) / 1000, tok: { in: tin, out: tout }, cost: m ? (tin * m.in + tout * m.out) / 1e6 : 0,
      info: { render_type: d.render_type || '', scale: d.scale_assumption_he || '', summary: d.summary_he || '', notes: d.notes_he || '' }, rows };
    window.__lbkMem = { at: P.lightBreak.at, img: W.img };
    await lbkKeepImg(W.img);   /* תמיד — גם כשהתמונה היא תכנית הרקע: אם הרקע יוחלף או ייחתך, הסימונים נשארים על ההעתק */
    W.view = 'res'; W.sug = {}; W.sel = null; W.aiTried = false; save(); lbkTabsSync();
    uiToast('🎨 ' + rows.length + ' סוגי ציוד זוהו — ה-AI מתאים להם דגמים מהקטלוג של KO', 6000);
  } catch (e) {
    W.err = e.message === 'NOKEY' ? 'אין מפתח API — צריך ANTHROPIC_API_KEY בשרת' : (e.message || String(e)) + (Date.now() - W.t0 > 200e3 ? ' · הניתוח נמשך יותר מדי — נסה בלי "חיתוכים מוגדלים" או עם Claude Sonnet' : '');
  } finally { clearInterval(W.tick); W.busy = false; if (LBK === W) lbkRender(); }
}

/* ---------- התאמת דגמי KO ---------- */
function lbkUseTop() {
  const B = P.lightBreak; if (!B) return; let n = 0, none = 0;
  for (const r of lbkNeed(B)) { if (r.sku || r.placedN > 0) continue; const s = lbkSugOf(r)[0]; if (s) { r.sku = s.f.sku; r.auto = false; n++; } else none++; }
  lbkDirty(); lbkRender();
  uiToast(n ? 'נבחרו ' + n + ' דגמים מההצעות המובילות' + (none ? ' · ל-' + none + ' שורות אין הצעה — חפש ב-🔍' : '') : none ? 'ל-' + none + ' שורות אין הצעה — חפש ב-🔍' : 'לכל השורות המסומנות כבר יש מק"ט', 5000);
}
/* i18n-ignore */
const LBK_MATCH_SCHEMA = { type: 'object', additionalProperties: false, required: ['rows'], properties: { rows: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['row', 'picks'],
  properties: { row: { type: 'string' }, picks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['sku', 'why_he'], properties: { sku: { type: 'string' }, why_he: { type: 'string' } } } } } } } } };
function lbkMatchPrompt(list) {
  return `You match stage / event lighting equipment that was identified in a design image to products from ONE supplier's catalog (KO, Israel).

For every row below choose up to 3 products, best first, ONLY from that row's own "candidates" list (use the exact sku).

How to judge fit:
- Same kind of fixture first: spot / beam / wash / hybrid (beam-spot-wash) / pixel wash / strobe / bar / par / profile / strip / hazer / truss / LED screen. A hybrid may stand in for a spot or a beam; an "effect" unit, a static pinspot, a profile, an accessory, a cover, a fluid or a spare part may NOT stand in for a moving head.
- Then light source and power class against "spec" (a range such as 450-550W is the class the designer intends), lens count, zoom / gobo / framing features, IP rating when the row needs outdoor, pixel pitch for screens, colour temperature and W/m for strips.
- "similar_market_models" are well-known products of the intended class - use them to understand the class; never return them.
- At equal fit prefer in_stock: true, then the lower price.
- If nothing in the candidates reasonably fits, return an empty picks array for that row. Do not force a match.

why_he: one short sentence in Hebrew (up to 12 words) - why it fits and what differs (for example lower power, hybrid instead of spot).

Return one entry per row, with "row" = the row id as given.

ROWS:
${JSON.stringify(list)}`;
}
/* i18n-ignore-end */
async function lbkAiMatch(silent) {
  const B = P.lightBreak, W = LBK; if (!B || !W || W.aiBusy) return;
  if (typeof claudeMsg !== 'function') { if (!silent) uiToast('אין חיבור ל-AI'); return; }
  const rows = B.rows.filter(r => !(LBK_CAT[r.cat] || {}).none && !(r.placedN > 0)).map(r => ({ r, c: lbkSuggest(r, 14, 1) })).filter(x => x.c.length);
  if (!rows.length) { if (!silent) uiToast('אין שורות עם מועמדים בקטלוג'); return; }
  W.aiBusy = rows.length; lbkRender();
  try {
    const list = rows.map(({ r, c }) => ({ row: r.id, type: r.en || r.he, type_he: r.he, category: r.cat, spec: r.spec || undefined, optics: r.optics || undefined, lens_count: +r.lens > 1 ? +r.lens : undefined, size: r.size || undefined, similar_market_models: (r.market || []).length ? r.market : undefined,
      candidates: c.map(x => ({ sku: x.f.sku, name: x.f.name, spec: fxSpecLine(x.f) || undefined, price_ils: Math.round(fxPrice(x.f)) || undefined, in_stock: fxStock(x.f) > 0 })) }));
    const j = await claudeMsg([{ role: 'user', content: lbkMatchPrompt(list) }], 4000, 'claude-opus-5-5', { effort: 'low', format: { type: 'json_schema', schema: LBK_MATCH_SCHEMA } });
    const d = claudeJson(j), by = {}; for (const o of (d && d.rows) || []) by[o.row] = o.picks || [];
    let n = 0;
    for (const { r, c } of rows) { if (!(r.id in by)) continue; const ok = new Set(c.map(x => x.f.sku));   /* רק מק"ט מרשימת המועמדים של השורה — לא ממציאים */
      r.ai = by[r.id].filter(p => p && ok.has(p.sku)).slice(0, 3).map(p => ({ sku: p.sku, why: String(p.why_he || '').slice(0, 120) })); if (r.ai.length) n++; }
    B.aiAt = Date.now(); W.sug = {}; lbkDirty();
    if (!silent) uiToast('✨ ה-AI התאים דגמים ל-' + n + ' מתוך ' + rows.length + ' שורות', 5000);
  } catch (e) { if (!silent) uiToast('התאמת ה-AI נכשלה: ' + (e.message === 'NOKEY' ? 'אין מפתח API בשרת' : e.message || e), 7000); }
  finally { W.aiBusy = 0; if (LBK === W) lbkRender(); }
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
  /* אותו מוצר כמו בפעם הקודמת — מעדכנים רק את ההפרש בשורת ההצעה הקיימת (מחיר / הנחה שנערכו בה נשארים) */
  if (r.off && sku && qty > 0 && r.off.sku === sku) { const it = impItems.find(x => x.key === sku && x.dest === 'point' && x.cat === 'lighting');
    if (it) { it.qty = Math.max(it.placed || 0, (+it.qty || 0) + qty - r.off.qty); r.off.qty = qty; return; } }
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
