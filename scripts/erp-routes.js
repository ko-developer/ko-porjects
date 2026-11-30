// ראוטי ה-ERP של שרת הלגאסי (מחשב + ענן) — אותם ראוטים שקיימים ב-SvelteKit (src/routes/api/erp/*),
// שבלעדיהם דיאלוג "שלח הצעה ל-ERP" לא מצא לקוחות/פרויקטים והציג "אין חיבור ERP".
// מי: הבעלים, וגם אדמין / מנהל פרויקטים שנכנס עם KO ERP. בשם מי: הטוקן של האדם (ctx.caller → scripts/erp-login.js),
// כך שהצעה ופרויקט נוצרים ב-ERP על שמו ועם התחילית שלו. יצירת הצעה — רק בטוקן של האדם, מרגע שהכניסה עם KO ERP פעילה
// (לפני כן: הטוקן המשותף, כמו קודם). חיפושים: הטוקן של האדם, ולבעלים בלי כניסה ל-ERP גם הטוקן המשותף.
// קיטים, חיבור ל-ERP ודוחות — בעלים בלבד.
import { erpCall } from './erp-client.js';
import { pushKits } from './erp-kits.js';
import { kitsStatus, kitIds, connectStart, connectCallback, deleteConnection } from './erp-connect.js';
import { erpReport, reportInvalidate } from './erp-report.js';

const TTL = 600_000;
/* המטמונים לפי מי ששאל: 'erp:<sub>' לטוקן של האדם, 'shared' לטוקן המשותף — אף אחד לא מקבל תוצאה שנשלפה בטוקן של מישהו אחר
   (מה שה-ERP מחזיר תלוי בהרשאות של בעל הטוקן) */
const accCache = new Map(), prjCache = new Map(), statusCache = new Map(), optCache = new Map();
const configured = () => !!(process.env.ERP_MCP_URL && process.env.ERP_MCP_TOKEN);
function send(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); }
function readBody(req) { return new Promise((ok, no) => { const ch = []; req.on('data', c => ch.push(c)); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(ch).toString('utf8') || '{}')); } catch (e) { no(e); } }); req.on('error', no); }); }
const capSet = (cache, k, v, max) => { cache.delete(k); cache.set(k, v); if (cache.size > max) cache.delete(cache.keys().next().value); };
/* חיפוש עם מטמון לפי (מי, שאילתה); קידומת שכבר נשלפה לאותו אדם מסוננת מקומית במקום סבב נוסף מול ה-ERP */
async function cachedSearch(cache, who, q, listKey, textOf, fetcher) {
  const K = s => who + '\n' + s;
  const hit = cache.get(K(q)); if (hit && Date.now() - hit.at < TTL) return hit.body;
  for (let n = q.length - 1; n >= 2; n--) {
    const pre = cache.get(K(q.slice(0, n))); if (!pre || Date.now() - pre.at > TTL) continue;
    const t = q.toLowerCase(), sub = (pre.body[listKey] || []).filter(x => textOf(x).toLowerCase().includes(t));
    if (sub.length) { const body = { ok: true, [listKey]: sub }; capSet(cache, K(q), { at: Date.now(), body }, 500); return body; }
    break;
  }
  const body = { ok: true, [listKey]: await fetcher() };
  capSet(cache, K(q), { at: Date.now(), body }, 500);
  return body;
}
/* שם פרויקט כמו שה-ERP משווה (create_project / new_project): בלי רווחים מיותרים ובלי הבדלי אותיות */
const sameName = (a, b) => { const n = s => String(s || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase(); return n(a) === n(b); };
const accKey = k => String(k || '').replace(/["\s]/g, '');
function projectWebUrl(id) {
  const tpl = process.env.ERP_WEB_PROJECT_URL; if (tpl) return tpl.replace('{id}', id);
  try { return new URL(process.env.ERP_MCP_URL).origin + '/project/' + id; } catch { return ''; }   /* דף פרויקט ב-ERP: /project/<id> */
}

/* הכתובת שבה הדפדפן פנה אלינו — לחזרה מדף האישור של ה-ERP (כמו origin() ב-scripts/auth.js) */
const reqOrigin = req => `${String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim()}://${req.headers['x-forwarded-host'] || req.headers.host}`;
const redirect = (res, location) => { res.writeHead(302, { location, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); res.end(); };

/* למה אי אפשר לשלוח בשם האדם — מוצג על כפתור "צור הצעה" (מושבת עם הסיבה) */
export const SENDER_REASON = {
  not_signed_in: 'כדי לשלוח הצעה ל-ERP היכנס עם KO ERP — ההצעה תיווצר בשמך',
  signin_again: 'הכניסה ל-ERP פגה — היכנס שוב עם KO ERP',
  owner_email_missing: 'כדי לשלוח הצעות כבעל המערכת: הגדר קודם בדף הניהול את המייל שלך ב-ERP כ"בעל המערכת", ואז היכנס עם KO ERP',
  google_workspace_required: 'שליחת הצעות דורשת כניסה ל-ERP עם חשבון Google של KO (kot.co.il)',
  sales_app_required: 'לחשבון ה-ERP שלך אין הרשאת מכירות — פנה למנהל ה-ERP',
  account_not_allowed: 'חשבון ה-ERP שלך לא יכול ליצור הצעות — פנה למנהל ה-ERP',
  erp_unreachable: 'ה-ERP לא השיב — נסה שוב בעוד רגע',
  not_permitted: 'המשתמש שלך לא הורשה ליצור הצעות ב-ERP מכאן — פנה לבעל המערכת'
};
const OWNER_ONLY = p => p.startsWith('/api/erp/kits-sync') || p.startsWith('/api/erp/kit-ids') || p.startsWith('/api/erp/connect/') || p === '/api/erp/report';

/* מחזיר true אם הבקשה טופלה. ctx: { storage, user (המשתמש המחובר), caller() → { personal, auth?, name, reason? },
   erpLoginLive() → האם הכניסה עם KO ERP פעילה } */
export async function handleErp(req, res, path0, isOwner, ctx = {}) {
  if (!path0.startsWith('/api/erp/') || path0 === '/api/erp/quotes' || path0 === '/api/erp/quote-items' || path0 === '/api/erp/orders-index') return false;
  /* הרשאת יצירת הצעות לכל משתמש (נקבעת ב-/admin; ראה canErpOffers ב-auth.js): משתמש שהורשה במפורש מגיע לראוטי ה-ERP גם אם אינו אדמין /
     מנהל פרויקטים; מי שנחסם במפורש עדיין מחפש לקוחות ופרויקטים כמו קודם, אבל לא יוצר הצעה */
  const u = ctx.user || {}, canOffer = isOwner || u.erpOffers === true || (u.erpOffers !== false && (u.role === 'admin' || u.role === 'pm'));
  const staffErp = !!((u.erpId && (u.role === 'admin' || u.role === 'pm')) || u.erpOffers === true);
  /* חלון השליחה שואל קודם את /status: מי שעוד לא נכנס עם KO ERP (או לא הורשה) מקבל את הסיבה — הכפתור מוצג מושבת עם קישור הכניסה,
     ולא המסך של "אין חיבור ERP" שנראה כמו תקלה */
  if (!isOwner && !staffErp && path0 === '/api/erp/status') {
    const reason = canOffer ? 'not_signed_in' : 'not_permitted';
    send(res, 200, { configured: true, ok: true, sender: { live: true, personal: false, name: u.name || '', reason, reason_text: SENDER_REASON[reason] } }); return true;
  }
  if (!isOwner && (!staffErp || OWNER_ONLY(path0))) { send(res, 403, { ok: false, errors: ['owner only'] }); return true; }
  /* הטוקן לחיפושים: של האדם; לבעלים בלי כניסה ל-ERP — המשותף (auth undefined); לאחר — אין. who = מפתח המטמון */
  const personalWho = 'erp:' + (u.erpId || u.id || '');
  const lookAuth = async () => {
    const c = ctx.caller ? await ctx.caller() : { personal: false };
    if (c.personal) return { auth: c.auth, who: personalWho };
    if (isOwner) return { auth: undefined, who: 'shared' };
    throw Object.assign(new Error(SENDER_REASON[c.reason] || SENDER_REASON.not_signed_in), { status: 401, needSignin: true });
  };
  const offerOptions = async (auth, who) => {
    let oc = optCache.get(who);
    if (!oc || Date.now() - oc.at > 3_600_000) { oc = { at: Date.now(), body: { ok: true, ...((await erpCall('get_offer_options', {}, auth)) || {}) } }; capSet(optCache, who, oc, 100); }
    return oc.body;
  };
  /* כתיבה רק כ-JSON: טופס מאתר אחר (text/plain / form) לא יכול לשלוח בשם הבעלים הצעה או פרסום קיטים */
  if (req.method !== 'GET' && req.method !== 'HEAD' && !/^application\/json\b/i.test(req.headers['content-type'] || '')) { send(res, 415, { ok: false, errors: ['content-type חייב להיות application/json'] }); return true; }
  const sp = new URL(req.url, 'http://x').searchParams;
  try {
    if (path0 === '/api/erp/status') {
      /* sender: בשם מי תישלח הצעה מכאן — לדיאלוג ("שולח בשם…" או הכפתור מושבת עם הסיבה). לא נשמר במטמון — לכל אדם שלו */
      const live = ctx.erpLoginLive ? await ctx.erpLoginLive() : false;
      const c = ctx.caller ? await ctx.caller() : { personal: false, reason: 'not_signed_in' };
      /* מי שאינו הבעלים שולח רק בשם עצמו — לכן אצלו הכפתור תמיד מוצג: פעיל כשהכניסה ל-ERP בתוקף, ומושבת עם הסיבה וקישור הכניסה כשלא (live) */
      const sender = canOffer ? { live: live || !isOwner, personal: !!c.personal, name: c.name || '', reason: c.personal ? null : (c.reason || 'not_signed_in'), reason_text: c.personal ? '' : (SENDER_REASON[c.reason] || SENDER_REASON.not_signed_in) }
        : { live: true, personal: false, name: c.name || '', reason: 'not_permitted', reason_text: SENDER_REASON.not_permitted };   /* live: הכפתור מושבת עם הסיבה גם כשהכניסה עם KO ERP עוד לא פעילה */
      /* טוען .env דרך erp-client בקריאה הראשונה — לכן בודקים configured אחרי ניסיון */
      const who = c.personal ? personalWho : 'shared', sc = statusCache.get(who);
      if (sc && Date.now() - sc.at < 60_000) { send(res, 200, { ...sc.body, sender }); return true; }
      /* לדף /admin ("ניסיון אחרון"): למה חלון השליחה של האדם לא מאפשר ליצור הצעה */
      const logWhy = why => { if (!isOwner && ctx.offerLog) try { ctx.offerLog({ ok: false, error: why }); } catch {} };
      /* בלי כניסה אישית בתוקף אין מה לבדוק בשמו (הטוקן המשותף אינו שלו) — הסיבה ב-sender, והחלון מציג אותה ליד הכפתור */
      if (!isOwner && !c.personal) { logWhy(sender.reason_text); send(res, 200, { configured: true, ok: true, sender }); return true; }
      let body;
      try { await erpCall('get_offer_options', {}, c.personal ? c.auth : undefined); body = { configured: true, ok: true }; }
      catch (e) { body = { configured: configured() || !!c.personal, ok: false, error: String(e.message) }; logWhy(body.error); }
      capSet(statusCache, who, { at: Date.now(), body }, 100); send(res, 200, { ...body, sender }); return true;
    }
    if (path0 === '/api/erp/options') {
      const la = await lookAuth();
      send(res, 200, await offerOptions(la.auth, la.who)); return true;
    }
    /* דוחות KO (דף /reports): הזמנות, שורות פריטים ופרויקטים לתקופה — הצבירה בדף (scripts/erp-report.js) */
    if (path0 === '/api/erp/report') {
      const d = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';
      if (sp.get('fresh') === '1') reportInvalidate();
      send(res, 200, await erpReport({ from: d(sp.get('from')), to: d(sp.get('to')) })); return true;
    }
    if (path0 === '/api/erp/accounts') {
      const q = (sp.get('q') || '').trim(); if (q.length < 2) { send(res, 200, { ok: true, accounts: [] }); return true; }
      const la = await lookAuth();
      const body = await cachedSearch(accCache, la.who, q, 'accounts', a => a.name + ' ' + a.key, async () => {
        const r = await erpCall('list_accounts', { search: q, limit: 60 }, la.auth); const seen = new Set();
        return (r?.accounts || []).map(a => ({ key: String(a.AccountKey || '').replace(/["\s]/g, ''), name: (a.FullName || '').trim() }))
          .filter(a => { if (!a.key || !a.name) return false; const k = a.key + '|' + a.name; if (seen.has(k)) return false; seen.add(k); return true; });
      });
      send(res, 200, body); return true;
    }
    if (path0 === '/api/erp/projects') {
      const q = (sp.get('q') || '').trim(); if (q.length < 2) { send(res, 200, { ok: true, projects: [] }); return true; }
      const la = await lookAuth();
      const body = await cachedSearch(prjCache, la.who, q, 'projects', p => p.name + ' ' + (p.account || '') + ' ' + (p.address || ''), async () => {
        const r = await erpCall('list_projects', { search: q, limit: 40 }, la.auth); const rows = r?.projects || r?.rows || (Array.isArray(r) ? r : []); const seen = new Set();
        return rows.map(p => ({ id: p.id || p.project_id || p.uuid || '', name: (p.name || p.project_name || '').trim(), account: (p.account_name || p.account || '').trim(), accountKey: String(p.account_key || '').replace(/["\s]/g, ''), address: (p.address || '').trim() }))
          .filter(p => { if (!p.id || !p.name || seen.has(p.id)) return false; seen.add(p.id); return true; });
      });
      send(res, 200, body); return true;
    }
    if (path0 === '/api/erp/item-future') {
      const key = (sp.get('key') || '').trim(); if (!key) { send(res, 400, { ok: false, errors: ['חסר מק"ט'] }); return true; }
      const r = await erpCall('list_order_items', { search: key, exclude_cancelled: true, limit: 500 }, (await lookAuth()).auth);
      const items = r?.items || r?.rows || (Array.isArray(r) ? r : []); const CLOSED = /completed|delivered|cancelled|closed/i;
      const rows = items.filter(it => it.item_key === key && !it.is_cancelled && !CLOSED.test(it.order?.status || '') && ((+it.quantity || 0) - (+it.installed_qty || 0)) > 0)
        .map(it => ({ order_code: it.order?.order_code || '', account: it.order?.account_name || '', quantity: (+it.quantity || 0) - (+it.installed_qty || 0), status: it.order?.status || '', date: it.created_at || null }))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)));
      send(res, 200, { ok: true, rows, committed: rows.reduce((s, x) => s + x.quantity, 0) }); return true;
    }
    if (path0 === '/api/erp/offer' && req.method === 'POST') {
      const p = await readBody(req); const errors = [];
      const wantsProject = !!(p.project_id || p.project_name);
      if (!wantsProject && !p.account_key) errors.push('בחר פרויקט קיים או לקוח — הצעה חייבת שיוך');
      if (wantsProject && !p.project_id && !p.account_key) errors.push('בחר לקוח — פרויקט חדש נוצר ב-ERP על החשבון של הלקוח');
      if (wantsProject && !p.infrastructure_transfer_method) errors.push('חסרה שיטת העברת תשתית (חובה בהצעת פרויקט)');
      if (wantsProject && !p.offer_name) errors.push('חסר שם הצעה (חובה בהצעת פרויקט)');
      const items = (p.items || []).filter(it => it.item_key && (+it.quantity || 0) >= 1);
      if (!items.length) errors.push('אין פריטים עם מק"ט ליצירת הצעה');
      if (errors.length) { send(res, 400, { ok: false, errors }); return true; }
      const logOffer = r => { try { if (ctx.offerLog) ctx.offerLog(r); } catch {} };   /* לדף /admin: הניסיון האחרון של האדם ולמה נכשל */
      if (!canOffer) { logOffer({ ok: false, error: SENDER_REASON.not_permitted }); send(res, 403, { ok: false, errors: [SENDER_REASON.not_permitted] }); return true; }
      /* בשם מי: מרגע שהכניסה עם KO ERP פעילה — רק הטוקן של האדם (בלי נפילה לטוקן המשותף ולתחילית MCP-) */
      let auth;
      if (ctx.erpLoginLive && await ctx.erpLoginLive()) {
        const c = ctx.caller ? await ctx.caller() : { personal: false, reason: 'not_signed_in' };
        if (!c.personal) { logOffer({ ok: false, error: SENDER_REASON[c.reason] || SENDER_REASON.not_signed_in }); send(res, 403, { ok: false, need_signin: c.reason === 'not_signed_in' || c.reason === 'signin_again', errors: [SENDER_REASON[c.reason] || SENDER_REASON.not_signed_in] }); return true; }
        auth = c.auth;
      } else if (!isOwner) { send(res, 403, { ok: false, errors: [SENDER_REASON.not_signed_in] }); return true; }
      const args = { currency_code: p.currency_code || 'ILS', items: items.map(it => ({ item_key: it.item_key, item_name: it.item_name, quantity: Math.max(1, Math.round(+it.quantity)), ...(it.unit_price != null ? { unit_price: +it.unit_price } : {}), ...(it.notes ? { notes: it.notes } : {}) })) };
      if (p.offer_name) args.offer_name = p.offer_name;
      if (p.account_key) args.account_key = p.account_key;
      /* אופן המשלוח נשלח תמיד — גם בהצעה ללקוח בלבד. אין "ללא משלוח": בלי שיטה ה-ERP קורא את ההזמנה כקריאת שירות והמחסן לא רואה אותה */
      args.shipment_method = p.shipment_method || 'warehouse_pickup';
      if (p.shipping_address) args.shipping_address = p.shipping_address;
      let note = '';
      if (wantsProject) {
        args.infrastructure_transfer_method = p.infrastructure_transfer_method;
        let pid = p.project_id;
        if (!pid) {
          /* שם בלבד: פרויקט של הלקוח הזה בשם זהה, אחרת ה-ERP יוצר אותו עם ההצעה (new_project). לעולם לא "הראשון ברשימה" — הוא יכול להיות של לקוח אחר */
          const found = await erpCall('list_projects', { account_key: p.account_key, limit: 500 }, auth);   /* כל פרויקטי הלקוח, בלי search: חיפוש ה-ERP מחליף ( ) , ברווח ולא מוצא רווח כפול — השוואת השם כאן (sameName) */
          const rows = found?.projects || found?.rows || (Array.isArray(found) ? found : []);
          const same = rows.find(r => accKey(r.account_key) === accKey(p.account_key) && sameName(r.project_name || r.name, p.project_name));
          if (same) { pid = same.id || same.project_id; note = `ללקוח כבר יש פרויקט "${(same.project_name || same.name || '').trim()}" ב-ERP — ההצעה נוספה אליו.`; }
          else args.new_project = { project_name: String(p.project_name).trim(), ...(p.project_address ? { address: String(p.project_address).trim() } : {}) };
        }
        if (pid) args.project_id = pid;
      }
      /* התכנית מאחורי ההצעה (באג 724708e1 ב-ERP): קישור לדוח לקריאה בלבד ולפתיחת התכנית — ה-ERP מטמיע את הדוח בכרטיס, בפרויקט,
         בהזמנה ובקישור לקבלנים, ובהצעת פרויקט פותח את הכרטיס כבר עכשיו. רק כשה-ERP מכריז שהוא מכיר את השדה */
      if (p.plan_id && ctx.reportLink) {
        const opts = await offerOptions(auth, auth ? personalWho : 'shared').catch(() => null);
        if (opts && opts.supports_source_plan) {
          const rl = await ctx.reportLink(String(p.plan_id)).catch(() => null);
          if (rl) args.source_plan = { plan_id: String(p.plan_id), ...(p.plan_name ? { plan_name: String(p.plan_name).slice(0, 200) } : {}), report_url: rl.report_url, open_url: rl.open_url };
        }
      }
      const result = await erpCall('create_offer', args, auth);
      logOffer({ ok: true });
      const pid = (result && result.project_id) || args.project_id;
      send(res, 200, { ok: true, result, note, project_web_url: pid ? projectWebUrl(pid) : '', skipped_without_key: p.items_without_key || [] }); return true;
    }
    /* פרסום הקיטים ל-ERP (scripts/erp-kits.js). GET = מצב החיבור { configured, source, connected_at, connected_by } — בלי הטוקן */
    if (path0 === '/api/erp/kits-sync') {
      if (req.method === 'GET') { send(res, 200, await kitsStatus(process.env, ctx.storage)); return true; }
      if (req.method !== 'POST') { send(res, 405, { ok: false, errors: ['POST only'] }); return true; }
      let body;
      try { body = await readBody(req); } catch { send(res, 400, { ok: false, errors: ['גוף הבקשה אינו JSON תקין'] }); return true; }
      const out = await pushKits(process.env, ctx.storage, body, sp.get('dry_run') === '1' || body.dry_run === true, sp.get('allow_deactivate') === '1' || body.allow_deactivate === true);
      send(res, out.status, out.body); return true;
    }
    /* מזהי ה-ERP לקיטי הבסיס (שם → id) — לא סודי; מה-ERP לכל היותר פעם בשעה (scripts/erp-connect.js) */
    if (path0 === '/api/erp/kit-ids' && req.method === 'GET') { send(res, 200, await kitIds(process.env, ctx.storage)); return true; }
    /* "חיבור ל-ERP" (scripts/erp-connect.js) */
    if (path0 === '/api/erp/connect/start' && req.method === 'GET') { redirect(res, connectStart(process.env, reqOrigin(req))); return true; }
    if (path0 === '/api/erp/connect/callback' && req.method === 'GET') {
      const u = ctx.user || {};
      redirect(res, await connectCallback(process.env, ctx.storage, sp, u.email || u.name || u.id || 'owner')); return true;
    }
    if (path0 === '/api/erp/connect/disconnect' && req.method === 'POST') {
      await deleteConnection(ctx.storage);   /* רק החיבור השמור; הטוקן עצמו נשלל ב-ERP (Admin) */
      send(res, 200, await kitsStatus(process.env, ctx.storage)); return true;
    }
  } catch (e) {
    /* סירוב של ה-ERP בזמן יצירת הצעה (חיפוש הפרויקט או create_offer) — נרשם כניסיון האחרון של האדם, לדף /admin */
    if (path0 === '/api/erp/offer' && req.method === 'POST' && ctx.offerLog) try { ctx.offerLog({ ok: false, error: String(e.message || e) }); } catch {}
    send(res, e.needSignin ? 401 : 502, { ok: false, need_signin: !!e.needSignin, errors: [String(e.message || e)] }); return true; }
  send(res, 404, { ok: false, errors: ['unknown ERP route'] }); return true;
}
