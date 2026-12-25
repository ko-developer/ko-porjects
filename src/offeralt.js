/* ===== 🔀 חלופות להצעה (אורי, 25.12.2026: "אני רוצה את היכולת לייצר מתוך הצעת מחיר שסיימתי הצעות מחיר נוספות שיכילו את אותם
   כמויות של רמקולים ומגברים וכן הלאה בגרסא שמחירה גבוהה ממחיר ההצעה שהכנתי ומותג שנמוך במחירו") =====
   מההצעה שמוצגת עכשיו נבנות שתי חלופות — 💰 זולה ו-⭐ יקרה — עם אותן שורות ואותן כמויות:
     · רמקול / סאב → דגם של מותג היעד באותו סוג (פסיבי/מוגבר, טופ/סאב), באותה צורה (קיר / תקרה / קולונה…) ובאותו גודל (אינץ׳ ±0.5).
       אין דגם באותו גודל — השורה נשארת כמו שהיא והמשתמש בוחר ידנית (גודל אחר מסומן ⚠); לא מנחשים.
     · מגבר → מגבר של משפחת המותג (KT/Unicorn → DYNAMIQ · Funktion-One → XTA לפי התפקיד · אחר → מהקיטים של המותג), באותה כמות,
       עם לפחות אותו מספר ערוצים. כשיש חיווט בתכנית — נבדק כלל ×1.5 לכל ערוץ מול הרמקולים החדשים; בלי חיווט — הספק שווה-ערך למקורי.
     · כל השאר (כבלים, מחברים, מתקנים, פרוססורים, התקנה) נשאר כמו שהוא.
   מחירים ומלאי — רק מה-ERP (autoPrice); פריט לא פעיל / בלי מחיר לא מוצע. מותג ברירת המחדל נבחר מהנתונים: לכל מותג מחושב סך
   החלופה, והזולה = המותג עם הכי הרבה שורות מותאמות שסכומו נמוך מההצעה (היקרה — גבוה ממנה).
   כל חלופה נשמרת כפרויקט נפרד (עותק מלא: תכנית, מוקדים, ארון, חיווט) עם dupOf — מופיעה במנהל הפרויקטים באותה משפחה;
   ההצעה המקורית לא משתנה, והקישור להצעת ה-ERP של המקור לא עובר לעותק. ===== */
let OALT = null, OA_CAT = null, OA_KITAMPS = null;
const OA_KINDS = [['cheap', '💰 חלופה זולה', 'חלופה זולה'], ['prem', '⭐ חלופה יקרה', 'חלופה יקרה']];
const OA_JUNK = /גלגל|wheel|dolly|ח\.ח|temp name|בלוטוס|bluetooth|vibration|רטט/i;
const OA_MOUNT = /מתקן|תושבת|ברקט|\byoke\b|יוק\b|wall\s?mount|bracket/i;
const oaSpkCls = c => /^(spk|sub)A?$/.test(c || '');
function oaCls(nm) { let c = kitFuncClass(nm || ''); if (c === 'spk' && KIT_SUB_RX.test(nm || '')) c = 'sub'; else if (c === 'spkA' && KIT_SUB_RX.test(nm || '')) c = 'subA'; return c; }
/* צורת הרמקול — רמקול תקרה לא מוחלף בארגז קיר, רמקול גינה לא בקולונה */
function oaForm(nm) {
  const n = String(nm || '');
  if (/תקרה|שקוע|ceiling|\bIC\s?\d/i.test(n)) return 'ceil';
  if (/\bROCK\b|סלע|נעץ|garden/i.test(n)) return 'garden';
  if (/שופר/.test(n)) return 'horn';
  if (/זוג|ביתי|מדף|bookshelf|hi-?fi/i.test(n)) return 'home';
  if (/קולונ|column|line\s?array|\bARRAY\s?\d/i.test(n) && !/סאב|\bsub\b/i.test(n)) return 'col';
  return 'box';
}
function oaList(key) { if (!key) return 0; const o = { key }; autoPrice(o); return +o.price || 0; }
function oaCat() {
  if (OA_CAT && OA_CAT.n === ERP_ITEMS.length) return OA_CAT.list;
  const list = [];
  for (const it of ERP_ITEMS) {
    const k = it[0], nm = it[1] || '';
    if (!(+it[2] > 0) || erpInactive(k) || KIT_ALT_NO.test(nm) || OA_JUNK.test(nm) || !isSpeakerItem(nm)) continue;
    const cls = oaCls(nm); if (!oaSpkCls(cls)) continue;
    const brand = kitBrandOf(nm); if (!brand) continue;
    const price = oaList(k); if (!price) continue;
    list.push({ key: k, name: nm, price, stock: +it[3] || 0, cls, brand, inch: kitSpkInch(nm), form: oaForm(nm), fin: finishOf(nm) });
  }
  OA_CAT = { n: ERP_ITEMS.length, list };
  return list;
}
function oaRowInfo(it) {
  const cls = oaCls(it.name), spk = oaSpkCls(cls) && isSpeakerItem(it.name || '');
  return { it, type: spk ? 'spk' : cls === 'amp' ? 'amp' : '', cls, brand: kitBrandOf(it.name), inch: spk ? kitSpkInch(it.name) : null, form: spk ? oaForm(it.name) : '', fin: finishOf(it.name), price: +it.price || 0, list: oaList(it.key), qty: +it.qty || 0 };
}
/* מועמדים לרמקול במותג היעד: אותו סוג ואותה צורה; same = אותו גודל (±0.5 אינץ׳). ממוינים: אותו גודל → קרוב בגודל → מחיר */
function oaSpkCands(r, brand) {
  return oaCat().filter(c => c.brand === brand && c.cls === r.cls && c.form === r.form && c.key !== r.it.key)
    .map(c => { const d = r.inch && c.inch ? Math.abs(c.inch - r.inch) : null; return { ...c, d, same: d != null && d <= 0.5 }; })
    .sort((a, b) => (b.same - a.same) || ((a.d == null ? 99 : a.d) - (b.d == null ? 99 : b.d)) || (a.price - b.price));
}
/* הבחירה האוטומטית — רק מאותו גודל: במלאי → אותו גימור → המדרגה הקרובה במחיר (זולה: הכי יקר שמתחת למקורי; יקרה: הכי זול שמעליו) */
function oaSpkPick(r, cands, kind) {
  let pool = cands.filter(c => c.same); if (!pool.length) return null;
  if (pool.some(c => c.stock > 0)) pool = pool.filter(c => c.stock > 0);
  const dark = f => f === 'רגיל' || f === 'שחור';   /* בלי ציון צבע = הגימור הבסיסי (שחור) */
  const fin = pool.filter(c => c.fin === r.fin || (dark(c.fin) && dark(r.fin))); if (fin.length) pool = fin;
  const ref = r.list || r.price;
  if (!ref) return pool.slice().sort((a, b) => kind === 'cheap' ? a.price - b.price : b.price - a.price)[0];
  const side = c => (kind === 'cheap' ? c.price < ref : c.price > ref) ? 0 : 1;
  return pool.slice().sort((a, b) => (side(a) - side(b)) || (Math.abs(a.price - ref) - Math.abs(b.price - ref)))[0];
}
/* מגברים שמופיעים בקיטים של כל מותג (מותג הרמקולים של הקיט → מק"טי המגברים) */
function oaKitAmps() {
  if (OA_KITAMPS) return OA_KITAMPS;
  const m = {};
  (typeof allKits === 'function' ? allKits(true) : []).forEach(k => {
    const its = k.items || [], spk = its.filter(x => isSpeakerItem(x.name || '')); if (!spk.length) return;
    const br = kitBrandOf(spk.map(x => x.name).join(' ')); if (!br) return;
    its.forEach(x => { if (x.key && kitFuncClass(x.name || '') === 'amp' && !offerBanned(x.name)) (m[br] = m[br] || new Set()).add(x.key); });
  });
  return OA_KITAMPS = m;
}
/* משפחת המגברים של מותג היעד — לפי כללי הבית: KT/Unicorn → DYNAMIQ (ו-MX3) · מותג עם כללי תפקיד (Funktion-One) → הסדרות שבכלל · אחר → מהקיטים + מגברי המותג */
function oaAmpCands(brand) {
  const out = [], seen = new Set(), rs = AMP_ROLE_RULES.find(r => r.brand === brand), kit = oaKitAmps()[brand] || new Set(), kt = brandIsKT(brand);
  for (const it of ERP_ITEMS) {
    const k = it[0], nm = it[1] || '';
    const hit = kt ? /DYNAMIQ|\bMX3/i.test(nm) : rs ? rs.rules.some(r => r.re.test(nm) || (r.alt && r.alt.test(nm))) : (kit.has(k) || kitBrandOf(nm) === brand);
    if (!hit || seen.has(k) || erpInactive(k) || offerBanned(nm) || KIT_ALT_NO.test(nm) || /board|כרטיס|לוח|מודול|module|ספק כח/i.test(nm) || kitFuncClass(nm) !== 'amp') continue;
    const price = oaList(k); if (!price) continue;
    seen.add(k); out.push({ key: k, name: nm, price, stock: +it[3] || 0 });
  }
  return out;
}
const oaAmpCh = nm => ampChCount(nm) || (kitAmpPow(nm) || {}).ch || 0;
/* שורות ההצעה ↔ מוקדים / יחידות ארון / ערוצי מגבר (לפי srcIid; מוקד או יחידה ותיקים בלי קישור — לפי השם, בתכנית של השורה) */
function oaIndex(rows) {
  const sheets = P.sheets || [], split = P.offerMode === 'split' && sheets.length > 1;
  const byIid = new Map(rows.map(r => [r.it.iid, r]));
  const base = s => String(s || '').replace(/\s*\(\d+\)\s*$/, '').trim();
  /* לפי שם: התאמה מלאה, אחרת שם קטוע (40 תווים) — רק כשהוא מתאים לשורה אחת בלבד (שם קטוע ששייך לשני דגמים לא משויך) */
  const byName = (nm, shId, type) => {
    const b = base(nm); if (b.length < 6) return null;
    const pool = rows.filter(r => r.type === type && (!split || (r.it.sh || sheets[0].id) === shId));
    const ex = pool.filter(r => r.it.name === b); if (ex.length) return ex[0];
    const pre = pool.filter(r => (b.length >= 12 && r.it.name.startsWith(b)) || b.startsWith(r.it.name.slice(0, 40)));
    return pre.length === 1 ? pre[0] : null;
  };
  /* קישור שבור (srcIid של שורה שכבר לא קיימת בהצעה) → לפי השם; קישור לשורה שמחוץ להיקף → לא שלנו */
  const known = new Set((P.impSaved || []).map(x => x.iid).filter(Boolean));
  const link = (o, shId, type) => o.srcIid && known.has(o.srcIid) ? byIid.get(o.srcIid) : byName(o.name, shId, type);
  const nodeRow = new Map(), unitRow = new Map(), units = new Map(), chans = new Map();
  for (const sh of sheets) for (const n of sh.nodes || []) {
    if (n.kind === 'point') { const r = link(n, sh.id, 'spk'); if (r && r.type === 'spk') nodeRow.set(n.id, r); }
    else if (n.kind === 'rack' && !n.proxy) for (const u of n.units || []) {
      const r = link(u, sh.id, 'amp');
      if (r && r.type === 'amp') { unitRow.set(u.id, r); if (!units.has(r.it.iid)) units.set(r.it.iid, []); units.get(r.it.iid).push({ sh, rk: n, u }); }
    }
  }
  for (const [iid, us] of units) {
    const list = [];
    for (const { sh, rk, u } of us) {
      const pt = id => { const n = (sh.nodes || []).find(x => x.id === String(id || '').split('#')[0]); return n && n.kind === 'point' ? n : null; };
      const by = {};
      (sh.cables || []).forEach(c => { if (c.internal || c.from !== rk.id || c.fromUnit !== u.id) return; const n = pt(c.to); if (!n) return; const k = c.pOut || '?'; const ch = by[k] = by[k] || { u, out: k, nodes: [], multi: false }; if (String(c.to).includes('#')) ch.multi = true; if (!ch.nodes.includes(n)) ch.nodes.push(n); });
      /* שרשור: רמקול → רמקול באותו ערוץ */
      Object.values(by).forEach(ch => { for (let i = 0; i < ch.nodes.length; i++) (sh.cables || []).forEach(c => { if (c.internal || c.fromUnit || c.toUnit) return; const a = pt(c.from), b = pt(c.to); if (!a || !b) return; const o = a === ch.nodes[i] ? b : b === ch.nodes[i] ? a : null; if (o && !ch.nodes.includes(o)) ch.nodes.push(o); }); list.push(ch); });
    }
    chans.set(iid, list);
  }
  return { nodeRow, unitRow, units, chans };
}
/* כלל ×1.5 לכל ערוץ מחווט: הספק המגבר בעומס בפועל מול סך הרמקולים שעל הערוץ. unk = אי אפשר לאמת (רמקול רב-ערוצי / חסר נתון) */
function oaAmpCheck(ampName, chs, nameOf) {
  if (!chs || !chs.length) return { none: true };
  const rec = ampRec(ampName); if (!rec || !rec.pw) return { unk: 'אין טבלת הספק למגבר' };
  const mo = ampMinOhm(ampName); let rMin = Infinity, rMax = 0, bad = '', unk = '', n = 0;
  for (const ch of chs) {
    const sp = ch.nodes.map(nd => { const nm = nameOf(nd); return { nm, ...kitSpkSpec(nm) }; });
    if (ch.multi || sp.some(s => spkAmpMode(s.nm) !== 'passive')) { unk = unk || 'רמקול רב-ערוצי (bi/tri-amp)'; continue; }
    const miss = sp.find(s => !s.w); if (miss) { unk = unk || 'אין נתוני הספק ל-' + shortModel(miss.nm); continue; }
    const W = sp.reduce((a, s) => a + s.w, 0), load = 1 / sp.reduce((a, s) => a + 1 / (s.o || 8), 0);
    const chN = +((/(\d+)/.exec(ch.out || '') || [])[1]) || 1, br = typeof ampMode === 'function' && ampMode(ch.u, chN) === 'br';
    if (load < (br ? 2 : 1) * mo - 0.05) { bad = bad || 'עומס ' + load.toFixed(1) + 'Ω מתחת למינימום של המגבר'; rMin = 0; n++; continue; }
    const w = br ? bridgeChW(ampName, load) : ampChW(ampName, load); if (!w) { unk = unk || 'אין הספק לעומס הזה'; continue; }
    const r = w / W; if (r < rMin) rMin = r; if (r > rMax) rMax = r; n++;
  }
  if (!n) return { unk: unk || 'אין ערוצים לבדיקה' };
  return { ok: !bad && rMin >= AMP_RATIO_MIN - 0.001, rMin, rMax, bad, unk, n };
}
/* מגבר לחלופה. pick = מפת הרמקולים שכבר הוחלפו בחלופה (iid → מועמד). מוחלף אוטומטית רק כשהרמקולים שהוא מניע עברו למשפחת מותג אחרת
   והמגבר המקורי אינו ממשפחת המגברים של מותג היעד */
function oaAmpMap(r, brand, pick, man) {
  const I = OALT.idx, chs = I.chans.get(r.it.iid) || [], split = P.offerMode === 'split' && (P.sheets || []).length > 1;
  const newName = sr => { const p = pick.get(sr.it.iid); return p ? p.name : sr.it.name; };
  const nameOf = n => { const sr = I.nodeRow.get(n.id); return sr ? newName(sr) : nodeFullName(n); };
  const drv = new Set(); chs.forEach(ch => ch.nodes.forEach(n => { const sr = I.nodeRow.get(n.id); if (sr) drv.add(sr); }));
  const spkRows = drv.size ? [...drv] : OALT.rows.filter(x => x.type === 'spk' && (!split || (x.it.sh || '') === (r.it.sh || '')));
  const changed = spkRows.some(sr => pick.has(sr.it.iid));
  const all = oaAmpCands(brand), origIn = all.some(c => c.key === r.it.key);
  const sameFam = spkRows.every(sr => sr.brand === brand || (brandIsKT(sr.brand) && brandIsKT(brand)));
  const oc = oaAmpCh(r.it.name);
  /* תפקיד (לכללי Funktion-One): סאבים → DNA, טופים → DPA. עם חיווט — לפי מה שהמגבר מניע; בלי — המגבר החזק בהצעה מניע את הסאבים */
  const subs = spkRows.filter(sr => /^sub/.test(sr.cls)), tops = spkRows.filter(sr => !/^sub/.test(sr.cls));
  let isSub = subs.length > 0 && !tops.length;
  if (!drv.size && subs.length && tops.length) { const amps = OALT.rows.filter(x => x.type === 'amp' && (!split || (x.it.sh || '') === (r.it.sh || ''))); const w = x => ampChW(x.it.name, 8) || 0; isSub = amps.length > 1 && amps.every(x => x === r || w(x) < w(r)); }
  else if (drv.size && subs.length && tops.length) isSub = subs.reduce((a, s) => a + s.qty, 0) >= tops.reduce((a, s) => a + s.qty, 0);
  const rs = AMP_ROLE_RULES.find(x => x.brand === brand), g = { sub: isSub, name: (isSub ? subs : tops).map(newName).join(' ') };
  const rule = rs ? rs.rules.find(x => x.when(g)) : null, prefRe = rule ? rule.re : brandIsKT(brand) ? /DYNAMIQ/i : null, altRe = rule ? rule.alt : null;
  /* בלי חיווט: הספק שווה-ערך — הספק הערוץ המקורי (8Ω) כפול היחס בין הספק הרמקולים החדשים לישנים */
  let eqNeed = 0;
  if (!chs.length) { let wo = 0, wn = 0; spkRows.forEach(sr => { const a = kitSpkSpec(sr.it.name).w, b = kitSpkSpec(newName(sr)).w; if (a && b) { wo += a * sr.qty; wn += b * sr.qty; } }); const w8 = ampChW(r.it.name, 8) || 0; eqNeed = w8 * (wo ? wn / wo : 1) * 0.9; }
  const cands = all.filter(c => c.key !== r.it.key).map(c => {
    const chk = chs.length ? oaAmpCheck(c.name, chs, nameOf) : { eq: true, ok: eqNeed > 0 ? (ampChW(c.name, 8) || 0) >= eqNeed : undefined };
    const ch = oaAmpCh(c.name), chOk = !oc || ch >= oc;
    const pref = prefRe && prefRe.test(c.name) ? 0 : altRe && altRe.test(c.name) ? 1 : prefRe ? 2 : 0;
    const rank = chk.ok === true ? 0 : chk.ok === false ? 2 : 1;
    return { ...c, chk, ch, chOk, pref, rank, over: chk.rMax ? ampOver(chk.rMax) : false };
  }).sort((a, b) => (b.chOk - a.chOk) || (a.rank - b.rank) || (a.pref - b.pref) || ((b.stock > 0) - (a.stock > 0)) || (a.over - b.over) || (a.price - b.price));
  let p = null, st = 'keep';
  if (r.it.iid in man) { p = man[r.it.iid] ? cands.find(c => c.key === man[r.it.iid]) || null : null; st = p ? 'manual' : 'keep'; }
  else if (changed && cands.length && !origIn && !sameFam) { p = cands[0].chOk ? cands[0] : null; st = p ? 'auto' : 'none'; }
  const chk = p ? p.chk : changed && chs.length ? oaAmpCheck(r.it.name, chs, nameOf) : null;
  /* לא עומד בכלל באותה כמות — כמה מגברים כאלה הכלל דורש לרמקולים שהוא מניע (אותו מנוע של הקיטים) */
  let needAmps = 0;
  if (chk && chk.ok === false && chs.length) {
    const cnt = new Map(); chs.forEach(ch => ch.nodes.forEach(n => { const nm = nameOf(n); cnt.set(nm, (cnt.get(nm) || 0) + 1); }));
    const groups = [...cnt].map(([nm, q]) => ({ model: shortModel(nm), name: nm, qty: q, sub: /^sub/.test(oaCls(nm) || ''), ...kitSpkSpec(nm) }));
    const plan = groups.every(x => x.w) ? kitAmpPlanFor(p ? p.name : r.it.name, groups) : null;
    if (plan && plan.amps > r.qty) needAmps = plan.amps;
  }
  return { r, cands, pick: p, st, chk, changed, needAmps, why: rule && p && prefRe.test(p.name) ? rule.why : '' };
}
function oaAltPrice(r, c) { return OALT.disc && r.list > 0 && r.price > 0 && r.price < r.list ? Math.round(c.price * r.price / r.list) : c.price; }
/* החלופה המלאה למותג: שורה לכל רמקול/סאב/מגבר בהצעה + הסכום */
function oaPlan(kind, brandOver, noManual) {
  const A = OALT.alt[kind], brand = brandOver || A.brand, man = noManual ? {} : A.sel;
  const out = { kind, brand, lines: [], total: OALT.base, need: 0, mapped: 0, swaps: 0 };
  if (!brand) return out;
  const pick = new Map(), byIid = new Map();
  OALT.rows.filter(r => r.type === 'spk').forEach(r => {
    const cands = oaSpkCands(r, brand); let p = null, st;
    if (r.it.iid in man) { p = man[r.it.iid] ? cands.find(c => c.key === man[r.it.iid]) || null : null; st = p ? 'manual' : 'keep'; }
    else if (r.brand === brand) st = 'same';
    else { p = oaSpkPick(r, cands, kind); st = p ? 'auto' : cands.length ? 'nosize' : 'none'; }
    if (r.brand !== brand) { out.need++; if (p) out.mapped++; }
    if (p) pick.set(r.it.iid, p);
    byIid.set(r.it.iid, { r, cands, pick: p, st });
  });
  OALT.rows.filter(r => r.type === 'amp').forEach(r => byIid.set(r.it.iid, oaAmpMap(r, brand, pick, man)));
  OALT.rows.forEach(r => { const l = byIid.get(r.it.iid); if (!l) return; if (l.pick) { l.price = oaAltPrice(r, l.pick); out.total += (l.price - r.price) * r.qty; out.swaps++; } out.lines.push(l); });
  return out;
}
/* מותגי היעד האפשריים (יש בהם לפחות מועמד אחד לרמקול מההצעה) + ברירות המחדל לפי הסכום המחושב */
function oaBrands() {
  const spk = OALT.rows.filter(r => r.type === 'spk'), cat = oaCat(), set = new Set();
  cat.forEach(c => { if (!set.has(c.brand) && spk.some(r => r.brand !== c.brand && c.cls === r.cls && c.form === r.form)) set.add(c.brand); });
  const house = (typeof ZONE_BRANDS !== 'undefined' ? ZONE_BRANDS : []).map(b => b[0]);
  return [...set].sort((a, b) => ((house.indexOf(a) < 0) - (house.indexOf(b) < 0)) || a.localeCompare(b));
}
function oaDefaults() {
  const house = (typeof ZONE_BRANDS !== 'undefined' ? ZONE_BRANDS : []).map(b => b[0]);
  for (const [kind] of OA_KINDS) {
    /* מותג ברירת המחדל: לפחות חצי משורות הרמקולים מותאמות, והסכום רחוק מההצעה ב-15% לפחות (חלופה ב-7% פחות אינה "זולה") — הקרוב ביותר מביניהם */
    const st = OALT.brands.map(b => { const p = oaPlan(kind, b, true); return { b, total: p.total, cov: p.need ? p.mapped / p.need : 0, mapped: p.mapped }; }).filter(s => s.cov >= 0.5 && (kind === 'cheap' ? s.total <= OALT.base * 0.85 : s.total >= OALT.base * 1.15));
    const pickFrom = l => l.sort((a, b) => (kind === 'cheap' ? b.total - a.total : a.total - b.total) || (b.cov - a.cov))[0];
    const best = pickFrom(st.filter(s => house.includes(s.b))) || pickFrom(st);
    OALT.alt[kind] = { brand: best ? best.b : '', sel: {} };
  }
}
function oaLoad(reset) {
  impStore();
  const L = P.layer || 'audio';
  const src = OALT.scope === 'all' ? (P.impSaved || []).filter(it => L === 'all' || itemDisc(it) === L) : impItems;
  const live = src.filter(it => it && it.on !== false && (+it.qty || 0) > 0 && it.dest !== 'ignore');
  live.forEach(it => { it.iid = it.iid || uid('i'); });
  OALT.all = live; OALT.rows = live.map(oaRowInfo).filter(r => r.type);
  OALT.base = live.reduce((a, it) => a + (+it.price || 0) * (+it.qty || 0), 0);
  OALT.idx = oaIndex(OALT.rows);
  OALT.brands = oaBrands();
  if (reset) oaDefaults();
}
function oaOpen() {
  if (typeof ERP_ITEMS === 'undefined' || typeof impItems === 'undefined') return;
  impStore();
  const L = P.layer || 'audio', nView = impItems.length, nAll = (P.impSaved || []).filter(it => L === 'all' || itemDisc(it) === L).length;
  OALT = { scope: 'view', multi: nAll > nView, disc: false, alt: { cheap: { brand: '', sel: {} }, prem: { brand: '', sel: {} } }, done: [] };
  oaLoad(true);
  if (!OALT.rows.some(r => r.type === 'spk')) { OALT = null; uiToast('🔀 אין בהצעה הזו רמקולים או סאבים — אין מה להחליף למותג אחר'); return; }
  document.getElementById('oaWin')?.remove();
  const ov = uiModal('<div id="oaBody"></div>'); ov.id = 'oaWin';
  const box = ov.firstElementChild; box.style.maxWidth = 'min(1500px,97vw)'; box.style.width = '97%'; box.style.maxHeight = '93vh'; box.style.overflow = 'auto';
  ov.addEventListener('click', e => {
    if (e.target === ov) return oaClose();
    const b = e.target.closest('[data-oa]'); if (!b) return;
    const a = b.dataset.oa;
    if (a === 'x') oaClose();
    else if (a === 'mk') oaCreate(b.dataset.k === 'both' ? ['cheap', 'prem'] : [b.dataset.k]);
    else if (a === 'go') { const id = b.dataset.id; oaClose(); switchProj(id); }
    else if (a === 'scope') { OALT.scope = b.dataset.v; oaLoad(true); oaRender(); }
  });
  ov.addEventListener('change', e => {
    const t = e.target, a = t.dataset.oa; if (!a) return;
    if (a === 'brand') OALT.alt[t.dataset.k] = { brand: t.value, sel: {} };
    else if (a === 'row') OALT.alt[t.dataset.k].sel[t.dataset.iid] = t.value;
    else if (a === 'disc') OALT.disc = t.checked;
    oaRender();
  });
  oaRender();
}
function oaClose() { document.getElementById('oaWin')?.remove(); OALT = null; }
const oaNis = v => '₪' + Math.round(v).toLocaleString();
function oaDiff(t) { const d = t - OALT.base; if (Math.abs(d) < 1 || !OALT.base) return ''; return `<span style="font-weight:700;color:${d < 0 ? '#0a7a4b' : '#b3541e'}">${d < 0 ? '−' : '+'}${oaNis(Math.abs(d))} (${d < 0 ? '−' : '+'}${Math.abs(Math.round(d / OALT.base * 100))}%)</span>`; }
function oaChkNote(l) {
  const c = l.chk; if (!c) return '';
  const x = v => '×' + v.toFixed(1), amber = t => `<span style="color:#b8860b">⚠ ${t}</span>`;
  if (c.eq) return c.ok === true ? '<span style="color:#666">≈ הספק שווה-ערך למקורי — אין חיווט בתכנית לבדיקת כלל ×1.5</span>' : c.ok === false ? amber('חלש מהמקורי ביחס לרמקולים החדשים — לבדוק כלל ×1.5') : '<span style="color:#666">אין חיווט בתכנית — כלל ×1.5 לא נבדק</span>';
  if (c.none) return '';
  if (c.ok === true) return `<span style="color:#0a7a4b">✓ עומד בכלל ×1.5 לפי החיווט (${c.n} ערוצים, ${x(c.rMin)}${c.rMax - c.rMin > 0.05 ? '–' + x(c.rMax) : ''})</span>` + (ampOver(c.rMax) ? ' ' + amber('חזק מהנדרש') : '') + (c.unk ? ' <span style="color:#666">· לא נבדק: ' + esc(c.unk) + '</span>' : '');
  if (c.ok === false) return amber(c.bad ? esc(c.bad) : 'לא עומד בכלל ×1.5 בכמות הזו (' + x(c.rMin) + ')') + (l.needAmps ? ' <span style="color:#666">· לפי הכלל נדרשים ' + l.needAmps + ' מגברים כאלה (בהצעה ' + l.r.qty + ')</span>' : '');
  return '<span style="color:#666">כלל ×1.5 לא אומת: ' + esc(c.unk || '') + '</span>';
}
function oaCellHTML(kind, l) {
  const r = l.r, cur = l.pick ? l.pick.key : '';
  const opt = c => { const fl = r.type === 'spk' ? (c.same || !r.inch ? '' : ' · ⚠ ' + (c.inch ? 'גודל אחר' : 'גודל לא ידוע')) : (c.chOk ? '' : ' · ⚠ פחות ערוצים') + (c.chk.ok === true ? ' · ✓' : c.chk.ok === false ? ' · ⚠ הספק' : ''); return `<option value="${esc(c.key)}"${c.key === cur ? ' selected' : ''}>${esc(shortModel(c.name).slice(0, 26))}${c.inch ? ' · ' + c.inch + '"' : ''}${c.ch ? ' · ' + c.ch + ' ערוצים' : ''} · ${oaNis(c.price)} · ${c.stock > 0 ? 'מלאי ' + c.stock : 'אין מלאי'}${fl}</option>`; };
  const sel = `<select data-oa="row" data-k="${kind}" data-iid="${esc(r.it.iid)}" style="width:100%;font-size:12px;padding:3px 4px;${l.pick ? 'border-color:#534ab7;background:#f6f4ff' : ''}"><option value="">— נשאר כמו בהצעה —</option>${l.cands.map(opt).join('')}</select>`;
  let info;
  if (l.pick) {
    const c = l.pick, d = (l.price - r.price) * r.qty;
    const notes = [];
    if (r.type === 'spk' && !c.same) notes.push('<span style="color:#b8860b">⚠ ' + (c.inch && r.inch ? 'גודל אחר: ' + c.inch + '" במקום ' + r.inch + '"' : !r.inch ? 'גודל המקורי לא ידוע בטבלאות — לוודא התאמה' : 'הגודל לא ידוע — לוודא התאמה') + '</span>');
    if (r.type === 'amp') { if (l.why) notes.push('<span style="color:#666">' + esc(l.why) + '</span>'); const n = oaChkNote(l); if (n) notes.push(n); if (!c.chOk) notes.push('<span style="color:#b8860b">⚠ פחות ערוצים מהמקורי</span>'); }
    if (!(c.stock > 0)) notes.push('<span style="color:#a32222">אין במלאי</span>'); else if (c.stock < r.qty) notes.push('<span style="color:#b8860b">במלאי ' + c.stock + ' מתוך ' + r.qty + '</span>');
    if (l.price !== c.price) notes.push('<span style="color:#666">מחירון ' + oaNis(c.price) + ' · אותה הנחה כמו בשורה המקורית</span>');
    info = `<div style="display:flex;gap:6px;align-items:flex-start;margin-top:4px">${imgCell(c.key, 34, c.name)}<div style="min-width:0;flex:1"><div style="font-size:11.5px;line-height:1.3" title="${esc(c.name)}">${esc(c.name.slice(0, 74))}</div><div style="font-size:11.5px"><b>${r.qty} × ${oaNis(l.price)}</b> = ${oaNis(l.price * r.qty)} ${Math.abs(d) >= 1 ? `<span style="color:${d < 0 ? '#0a7a4b' : '#b3541e'}">(${d < 0 ? '−' : '+'}${oaNis(Math.abs(d))})</span>` : ''}</div>${notes.length ? '<div style="font-size:11px;line-height:1.35">' + notes.join(' · ') + '</div>' : ''}</div></div>`;
  } else {
    const b = esc(OALT.alt[kind].brand);
    const t = l.st === 'same' ? '✓ כבר ' + b + ' — נשאר'
      : l.st === 'nosize' ? '<span style="color:#b8860b">⚠ אין ב-' + b + ' דגם באותו גודל' + (r.inch ? ' (' + r.inch + '")' : ' (הגודל של המקורי לא ידוע)') + ' — נשאר המקורי; אפשר לבחור ידנית</span>'
      : l.st === 'none' ? (r.type === 'amp' ? '<span style="color:#b8860b">⚠ אין ב-' + b + ' מגבר עם מספיק ערוצים — נשאר המקורי</span>' : '<span style="color:#b8860b">⚠ אין ב-' + b + ' מוצר מקביל — נשאר המקורי</span>')
      : r.type === 'amp' && !l.cands.length ? 'אין משפחת מגברים מוגדרת ל-' + b + ' — נשאר המקורי' : 'נשאר כמו בהצעה';
    const n = r.type === 'amp' && l.changed ? oaChkNote(l) : '';
    info = `<div style="font-size:11.5px;color:#666;margin-top:4px;line-height:1.35">${t}${n ? '<br>המגבר המקורי מול הרמקולים החדשים: ' + n : ''}</div>`;
  }
  return `<td style="padding:6px 8px;vertical-align:top;border-bottom:1px solid #eee;border-inline-start:1px solid #eee;${l.pick ? '' : 'background:#fafaf7'}">${sel}${info}</td>`;
}
function oaRender() {
  const el = document.getElementById('oaBody'); if (!el || !OALT) return;
  const plans = { cheap: oaPlan('cheap'), prem: oaPlan('prem') };
  const nSpk = OALT.rows.filter(r => r.type === 'spk').length, nAmp = OALT.rows.length - nSpk, rest = OALT.all.length - OALT.rows.length;
  const mounts = OALT.all.filter(it => OA_MOUNT.test(it.name || '') && !oaRowInfo(it).type).length;
  const brandSel = k => `<select data-oa="brand" data-k="${k}" style="font-size:12.5px;padding:3px 5px;font-weight:700;max-width:170px"><option value="">— בחר מותג —</option>${OALT.brands.map(b => `<option value="${esc(b)}"${b === OALT.alt[k].brand ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  const head = OA_KINDS.map(([k, lbl]) => `<th style="padding:7px 8px;text-align:right;background:${k === 'cheap' ? '#eef7f1' : '#fff4e3'};border-inline-start:1px solid #e6e2d8;width:34%"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span>${lbl}</span>${brandSel(k)}</div>${OALT.alt[k].brand ? '' : `<div style="font-weight:400;font-size:11.5px;color:#666;margin-top:3px">${k === 'cheap' ? 'לא נמצא מותג זול יותר עם דגמים באותם גדלים — אפשר לבחור מותג ידנית' : 'לא נמצא מותג יקר יותר עם דגמים באותם גדלים — אפשר לבחור מותג ידנית'}</div>`}</th>`).join('');
  const body = OALT.rows.map(r => {
    const cells = OA_KINDS.map(([k]) => { const l = plans[k].lines.find(x => x.r === r); return l ? oaCellHTML(k, l) : '<td style="padding:6px 8px;border-bottom:1px solid #eee;border-inline-start:1px solid #eee;background:#fafaf7;color:#999;font-size:11.5px;vertical-align:top">—</td>'; }).join('');
    return `<tr><td style="padding:6px 8px;vertical-align:top;border-bottom:1px solid #eee"><div style="display:flex;gap:6px;align-items:flex-start">${imgCell(r.it.key, 34, r.it.name)}<div style="min-width:0;flex:1"><div style="font-size:12.5px;font-weight:700">${r.type === 'amp' ? '🎚' : /^sub/.test(r.cls) ? '🔉' : '🔊'} ${esc(shortModel(r.it.name).slice(0, 28))}${r.inch ? ' · ' + r.inch + '"' : ''}${r.brand ? ' <span style="font-weight:400;color:#666">· ' + esc(r.brand) + '</span>' : ''}</div><div style="font-size:11px;color:#666;line-height:1.3" title="${esc(r.it.name)}">${esc(String(r.it.name).slice(0, 70))}</div><div style="font-size:11.5px"><b>${r.qty} × ${oaNis(r.price)}</b> = ${oaNis(r.price * r.qty)}</div></div></div></td>${cells}</tr>`;
  }).join('');
  const tot = OA_KINDS.map(([k]) => { const p = plans[k]; return `<td style="padding:8px;border-inline-start:1px solid #e6e2d8;font-size:13px;vertical-align:top">${p.brand ? `<b style="font-size:15px">${oaNis(p.total)}</b> ${oaDiff(p.total)}<div style="font-size:11.5px;color:#666">${p.swaps} שורות הוחלפו${p.need > p.mapped ? ' · <span style="color:#b8860b">' + (p.need - p.mapped) + ' רמקולים/סאבים נשארו מהמותג המקורי</span>' : ''}</div><button data-oa="mk" data-k="${k}" class="primary" style="margin-top:6px"${p.swaps ? '' : ' disabled'}>${k === 'cheap' ? 'צור את החלופה הזולה' : 'צור את החלופה היקרה'}</button>` : '<span style="color:#999">—</span>'}</td>`; }).join('');
  const both = plans.cheap.swaps && plans.prem.swaps;
  const done = OALT.done.map(d => `<div style="background:#eef7f1;border:1px solid #bfe0cd;border-radius:8px;padding:6px 10px;margin-top:6px;font-size:12.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">✓ נוצר הפרויקט <b>${esc(d.name)}</b> · ${oaNis(d.total)} <button data-oa="go" data-id="${esc(d.id)}" style="margin-inline-start:auto">פתח את החלופה</button></div>`).join('');
  el.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><b style="font-size:15px;flex:1">🔀 חלופות להצעה — אותן כמויות, מותג אחר</b><button data-oa="x" title="סגור">✕</button></div>
    <div style="font-size:12px;color:#555;line-height:1.5;margin-bottom:8px">מההצעה שלפניך (${oaNis(OALT.base)} · ${nSpk} שורות רמקולים וסאבים · ${nAmp} שורות מגברים) נבנות שתי הצעות נוספות עם <b>אותן כמויות</b>: אחת ממותג זול יותר ואחת ממותג יקר יותר. כל חלופה נשמרת כפרויקט נפרד (עותק מלא של התכנית, הארון והחיווט) — ההצעה המקורית לא משתנה. המחירים והמלאי מה-ERP.</div>
    <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:12.5px;margin-bottom:8px">
      ${OALT.multi ? `<span>היקף: <button data-oa="scope" data-v="view" style="padding:2px 9px;${OALT.scope === 'view' ? 'background:#1a1e28;color:#fff' : ''}">ההצעה שמוצגת</button> <button data-oa="scope" data-v="all" style="padding:2px 9px;${OALT.scope === 'all' ? 'background:#1a1e28;color:#fff' : ''}">כל התכניות</button></span>` : ''}
      <label style="display:inline-flex;gap:5px;align-items:center;cursor:pointer" title="שורה שמחירה בהצעה נמוך ממחיר המחירון שלה — אותו אחוז הנחה יוחל על המוצר שמחליף אותה. כבוי = מחיר המחירון של ה-ERP"><input type="checkbox" data-oa="disc"${OALT.disc ? ' checked' : ''}> להחיל על החלופות את אחוז ההנחה של כל שורה מקורית</label>
    </div>
    <table style="width:100%;border-collapse:collapse;border:1px solid #e6e2d8;table-layout:fixed">
      <thead><tr><th style="padding:7px 8px;text-align:right;background:#f3f1ec">🧾 בהצעה שלך</th>${head}</tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr style="background:#faf8f3"><td style="padding:8px;font-size:13px;vertical-align:top">סה"כ ההצעה: <b style="font-size:15px">${oaNis(OALT.base)}</b><div style="font-size:11.5px;color:#666">${rest} שורות נוספות (כבלים, מחברים, מתקנים, פרוססורים, התקנה) נשארות כמו שהן בכל חלופה</div></td>${tot}</tr></tfoot>
    </table>
    ${mounts ? `<div style="font-size:12px;color:#8a5a00;background:#fff8e6;border:1px solid #f0d58a;border-radius:8px;padding:6px 10px;margin-top:8px">⚠ בהצעה ${mounts} שורות של מתקני תלייה / תושבות — הן נשארות של הדגם המקורי. אחרי יצירת החלופה כדאי להתאים אותן לדגם החדש ולהריץ בדיקת שלמות (מחברים, מתקנים, עומס מגבר).</div>` : ''}
    ${done}
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap">${both ? '<button data-oa="mk" data-k="both" class="primary">צור את שתי החלופות</button>' : ''}<button data-oa="x">סגור</button></div>`;
}
/* החלת החלופה על עותק של הפרויקט: שורות ההצעה, המוקדים שבתכנית ויחידות הארון (המזהים בעותק זהים למקור) */
function oaApply(p, pl, label) {
  const I = OALT.idx, sw = new Map(pl.lines.filter(l => l.pick).map(l => [l.r.it.iid, l]));
  p.id = uid('p'); p.name = String(P.name || '').trim() + ' — ' + label + ' (' + pl.brand + ')'; p.dupOf = P.id;
  p.altOf = { id: P.id, kind: pl.kind, brand: pl.brand, at: Date.now() };
  for (const k of ['vers', 'erpOfferCode', 'erpQuoteFrom', 'offerSent', 'offerAt', '_gapOk', '_gapAck']) delete p[k];
  for (const [f, flag] of [['sndImg', 'hasSnd'], ['lbImg', 'hasLb']]) if (!(f in p)) delete p[flag];
  const uOf = nm => { const d = typeof SPEC_DICT !== 'undefined' ? SPEC_DICT.find(x => x.re.test(nm)) : null; return d && d.u ? d.u : 0; };
  (p.impSaved || []).forEach(row => {
    const l = sw.get(row.iid); if (!l) return;
    row.altFrom = { key: row.key || '', name: row.name };
    row.name = l.pick.name; row.key = l.pick.key; row.price = l.price;
    if (l.r.type === 'amp') { const u = uOf(l.pick.name); if (u) row.u = u; }
  });
  for (const sh of p.sheets || []) for (const n of sh.nodes || []) {
    if (n.kind === 'point') {
      const r = I.nodeRow.get(n.id), l = r && sw.get(r.it.iid); if (!l) continue;
      const nm = l.pick.name, isSub = /^sub/.test(l.pick.cls || ''), sfx = (/\s*(\([^()]*\))\s*$/.exec(n.name || '') || [])[1];
      n.name = nm.slice(0, 40) + (sfx ? ' ' + sfx : ''); n.key = l.pick.key; n.srcIid = r.it.iid;
      ['sens', 'pow', 'ohm', 'vdisp'].forEach(k => delete n[k]);
      if (n.disp != null) { const g = isSub ? 360 : guessDisp(nm); if (g != null) n.disp = g; else delete n.disp; }
      if (n.spl != null) { const g = guessSpl(nm); if (g) n.spl = g; else delete n.spl; }
    } else if (n.kind === 'rack' && !n.proxy) {
      let moved = false;
      for (const u of n.units || []) {
        const r = I.unitRow.get(u.id), l = r && sw.get(r.it.iid); if (!l) continue;
        const sfx = (/\s*(\(\d+\))\s*$/.exec(u.name || '') || [])[1];
        u.name = l.pick.name + (sfx ? ' ' + sfx : ''); u.key = l.pick.key; u.srcIid = r.it.iid;
        const uu = uOf(l.pick.name); if (uu && uu !== u.u) { u.u = uu; moved = true; }
      }
      if (moved) rackArrange(n);
    }
  }
  p.upd = Date.now();
  return p;
}
async function oaCreate(kinds) {
  if (!OALT) return;
  const todo = kinds.map(k => oaPlan(k)).filter(pl => pl.brand && pl.swaps);
  if (!todo.length) { uiToast('אין מה ליצור — בחר מותג ולפחות מוצר אחד להחלפה'); return; }
  const bg = Object.getOwnPropertyDescriptor(P, 'bgs');
  if (P.hasBgs && !(bg && 'value' in bg)) { uiToast('⏳ התכנית עדיין נטענת — נסה שוב בעוד רגע'); return; }
  impStore();
  const made = [];
  for (const pl of todo) {
    const label = OA_KINDS.find(x => x[0] === pl.kind)[2];
    const p = oaApply(JSON.parse(JSON.stringify(P)), pl, label);
    store.projects.push(p); made.push(p.name);
    OALT.done.push({ id: p.id, name: p.name, total: pl.total });
    save();
    if (typeof pushSrvNow === 'function') { try { await pushSrvNow(); } catch (e) {} }
  }
  if (!OALT) return;
  oaRender();
  uiToast('🔀 ' + (made.length > 1 ? 'נוצרו ' + made.length + ' חלופות' : 'נוצרה חלופה') + ' כפרויקטים נפרדים: ' + made.join(' · ') + ' — ההצעה המקורית לא השתנתה', 9000);
}
window.oaOpen = oaOpen;
