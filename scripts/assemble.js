// הרכבת האפליקציה — משותף ל-build הקובץ-הבודד (Netlify) ולנתיבי SvelteKit.
// המקור האחיד: src/app.js + סמני /*__DATA:NAME__*/ + src/index.template.html.
import { readFileSync } from 'node:fs';

export const DATA = ['CONDUIT_RULES', 'ERP_ITEMS', 'ERP_PRICES', 'ERP_KITS', 'ERP_CATALOG', 'ERP_IMAGES', 'MODEL_IMAGES', 'REAR_IMAGES', 'REAR_LAYOUTS', 'ERP_SOLD', 'ERP_FILTERS', 'ERP_INACTIVE', 'KIT_META', 'LIGHT_FIXTURES', 'I18N_EN'];

// JS מלא של האפליקציה עם נתוני ה-ERP מוזרקים + אשף הזרימה (V2)
export function matrixSpkJson() {
  const html = readFileSync('src/pages/matrix.html', 'utf8');
  const m = /<script id="mdata" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) return '{}';
  const d = JSON.parse(m[1]);
  return JSON.stringify({ spk: d.spk || {}, specs: d.specs || {}, multi: d.multi || [], src: d.src || {} });
}
export function assembleAppJs() {
  let app = readFileSync('src/app.js', 'utf8');
  for (const name of [...DATA, 'MATRIX_SPK']) {
    /* MATRIX_SPK — נתוני הרמקולים ממטריצת ההתאמות (src/pages/matrix.html): W/Ω לכל פס, מפרטים, ורמקולי bi/tri-amp (multi) */
    const json = name === 'MATRIX_SPK' ? matrixSpkJson() : readFileSync(`data/${name.toLowerCase()}.json`, 'utf8');
    const marker = `/*__DATA:${name}__*/`;
    if (!app.includes(marker)) throw new Error(`marker missing: ${name}`);
    app = app.replace(marker, () => `const ${name} = ${json};/*__END:${name}__*/`);   /* סמן סיום: השרת מחליף נתונים שנערכים באפליקציה בזמן הגשה */
  }
  try { app += '\n' + readFileSync('src/autoscale.js', 'utf8'); } catch (e) { /* זיהוי קנה מידה אופציונלי */ }
  try { app += '\n' + readFileSync('src/plantext.js', 'utf8'); } catch (e) { /* כיתובי תכנית OCR אופציונלי */ }
  try { app += '\n' + readFileSync('src/bgsharp.js', 'utf8'); } catch (e) { /* רקע חד אופציונלי */ }
  try { app += '\n' + readFileSync('src/sysdesign.js', 'utf8'); } catch (e) { /* תכנון מערכת אופציונלי */ }
  try { app += '\n' + readFileSync('src/soundreport.js', 'utf8'); } catch (e) { /* ייבוא דוח תכנון סאונד אופציונלי */ }
  try { app += '\n' + readFileSync('src/wizard.js', 'utf8'); } catch (e) { /* אשף אופציונלי */ }
  try { app += '\n' + readFileSync('src/zonetrain.js', 'utf8'); } catch (e) { /* אימון אזורים אופציונלי */ }
  try { app += '\n' + readFileSync('src/lighting.js', 'utf8'); } catch (e) { /* תאורה מקצועית אופציונלי */ }
  try { app += '\n' + readFileSync('src/lightbreak.js', 'utf8'); } catch (e) { /* 🎨 פירוק תמונה לרשימת פנסים — אופציונלי */ }
  try { app += '\n' + readFileSync('src/offeralt.js', 'utf8'); } catch (e) { /* 🔀 חלופות להצעה (מותג זול / יקר) — אופציונלי */ }
  try { app += '\n' + readFileSync('src/disc.js', 'utf8'); } catch (e) { /* תחומים: תפריטים ואשף לתאורה ולווידאו — אופציונלי */ }
  try { app += '\n' + readFileSync('src/dsppreset.js', 'utf8'); } catch (e) { /* 🎛 פריסטים ל-DSP אופציונלי */ }
  try { app += '\n' + readFileSync('src/help.js', 'utf8'); } catch (e) { /* ❓ חלונית העזרה אופציונלי */ }
  try { app += '\n' + readFileSync('src/i18n.js', 'utf8'); } catch (e) { /* 🌐 אנגלית אופציונלי */ }
  return app;
}

// חיתוך ה-template לחלקים לשימוש עטיפת SvelteKit: CSS + תוכן ה-body (בלי סקריפט הסיום)
export function templateParts() {
  const tpl = readFileSync('src/index.template.html', 'utf8');
  const css = tpl.slice(tpl.indexOf('<style>') + 7, tpl.indexOf('</style>'));
  const bodyInner = tpl.slice(tpl.indexOf('<body>') + 6, tpl.indexOf('<script>/*__APP__*/'));
  if (!css || !bodyInner) throw new Error('template structure changed — update templateParts()');
  return { css, bodyInner };
}


/* ===== KO Studio (גרסת משתמשי קצה) — נבנית בנפרד לגמרי מהאפליקציה המקצועית ===== */
/* ניתוב הקיטים שייך ל-KO Projects בלבד — Studio לא טוען אותם */
export const LITE_DATA = ['LITE_CATALOG', 'ERP_ITEMS', 'ERP_PRICES', 'ERP_IMAGES', 'MODEL_IMAGES', 'FINISHES', 'BRAND_LOGOS'];

export function assembleLiteJs() {
  let js = readFileSync('src/lite.js', 'utf8');
  for (const name of LITE_DATA) {
    const json = readFileSync(`data/${name.toLowerCase()}.json`, 'utf8');
    const marker = `/*__DATA:${name}__*/`;
    if (!js.includes(marker)) throw new Error(`lite marker missing: ${name}`);
    js = js.replace(marker, `const ${name} = ${json};`);
  }
  /* מנוע הסריקה של KO Projects (קנה מידה מהיר + זיהוי אזורים) בתוך פונקציה סגורה — ראה src/lite-scan.js */
  const scan = readFileSync('src/lite-scan.js', 'utf8'), mk = '/*__PLANTEXT__*/';
  if (!scan.includes(mk)) throw new Error('lite-scan marker missing');
  js += '\n' + scan.replace(mk, () => readFileSync('src/plantext.js', 'utf8'));
  return js;
}

export function liteTemplateParts() {
  const tpl = readFileSync('src/lite.template.html', 'utf8');
  const css = tpl.slice(tpl.indexOf('<style>') + 7, tpl.indexOf('</style>'));
  const bodyInner = tpl.slice(tpl.indexOf('<body>') + 6, tpl.indexOf('<script>/*__LITE__*/'));
  if (!css || !bodyInner) throw new Error('lite template structure changed');
  return { css, bodyInner };
}
