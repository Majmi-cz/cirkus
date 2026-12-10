// Doplňky: hezké tooltipy, rozepsaný blame-o-metr, coach rozbor (chess.com styl), champ select a hlášky z chatu.
import { GRADES, HARD_CC } from './coach.js';
import { getMeta } from './meta.js';
import { dd } from './ddragon.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = id => document.getElementById(id);
const NICK = { majmi: 'Majmi', kruci: 'Renho' };
const nick = n => NICK[String(n || '').toLowerCase()] || n;
const DD = 'https://ddragon.leagueoflegends.com';
let ddv = '15.1.1', champById = {};

// ---------------------------------------------------------------- tooltipy
export const TAG_INFO = {
  'CARRY': 'Někdo z vás měl nejvyšší Cracker score v týmu a táhl hru.',
  'DUO DIFF': 'Random měl nejhezčí KDA, ale vy jste hru odtáhli taky.',
  'CARRIED': 'Random v týmu hrál o třídu líp než vy oba. Pošlete mu kytku.',
  'SUP GAP': 'Support nechal ADC na botu samotného. Velká část prohrané botlane jde za ním, ne za ADC (rovnice v rozboru).',
  'ZBYTEK TÝMU GAP': 'Jeden z vás vyhrál lajnu a v mid game držel krok, prohrálo se to jinde. Jeho vina se krátí.',
  'RANDOM FAKE CARRY': 'Random vypadá podle KDA jako carry, ale ve skutečnosti intil early a rozjel se na vaší práci. Reálný carry je ten, koho tracker jmenuje v rozboru.',
  'LANE KING': 'Vyhraná lajna: 3+ killy a max 1 smrt do 14:00, nebo +1,5k goldu ve 14. minutě, nebo před soupeřem 70 % hry.',
  'LANE GAP': 'Lajna prohraná o 2–3k goldu a víc.',
  'BOT GAP': 'Botlane prohrála 2v2 aspoň dvakrát do 15. minuty.',
  'JG DIFF': 'Enemy jungler gankoval víc a úspěšněji než ten váš, nebo soupeř bral draky.',
  'AFK JUNGLER': 'Náš jungler málo gankoval, nebral objektivy a neinvadoval. Farmil si vlastní kempy.',
  'JG NA BOTU NEBYL': 'Při prohraných 2v2 na botu byl jungler daleko (třeba u draka).',
  'TĚŽKÝ MATCHUP VYHRÁN': 'Vyhrál jsi lajnu v matchupu, který je podle op.gg statistik a mechanické náročnosti championů těžký. Bonus k Cracker score.',
  'EZ MATCHUP PROHRÁN': 'Prohrál jsi lajnu v lehkém matchupu (statistiky op.gg + mechanická náročnost). Malus k Cracker score. Hnup.',
  'NULA COUNTERGANKŮ': 'Enemy jungler aspoň 2× gankoval a náš jungler byl blízko, ale nepřišel.',
  'HOOK DO PRDELE': 'Engage support aspoň 2× umřel ve fightu jako první a fight se prohrál.',
  'STEAL': 'Soupeř ukradl objektiv přímo před naším junglerem.',
  'SOUL ZAHOZEN': 'Měli jste 3 draky a čtvrtý (soul) jste ztratili.',
  'GANK MAGNET': 'Enemy jungler si vás našel 3× a víc do 15. minuty.',
  'THROW': 'Vedli jste (víc killů nebo velký náskok v goldu) a stejně jste prohráli.',
  'DOMINO': 'Po ztraceném drakovi šlo do 2,5 minuty víc věcí z kopce (smrti, věže).',
  'DRAČÍ BUFFET': 'Soupeř vzal 3 a víc draků.',
  'ENEMY SOUL': 'Soupeř dostal dračí soul.',
  'DRAČÍ SOUL': 'Dračí soul je váš.',
  'FF15': 'Vzdáno do 16. minuty.', 'FF20': 'Vzdáno do 21. minuty.', 'SURRENDER': 'Vzdáno.',
  'STOMP': 'Vyhráno o 15+ killů.', 'GET STOMPED': 'Prohráno o 15+ killů.',
  'MARATON': 'Hra delší než 38 minut.', 'SPEEDRUN': 'Hra kratší než 22 minut a bez surrenderu.',
  'NOČNÍ GOON': 'Hra začala mezi půlnocí a 5. ráno.',
  'DUO': 'Hráli jste spolu.', 'SÓLO': 'Hrál jen jeden z vás.',
  'LEAVER': 'Někdo z vašich randomů odešel.', 'ENEMY AFK': 'Někdo u soupeře odešel.',
  'SMURF': 'Soupeř měl 13+ killů.', 'RANDOM INT': 'Random v týmu měl 10+ smrtí a KDA pod 1.',
  'INT FEST': 'Jeden z vás měl 10+ smrtí.', 'DEATHLESS': 'Jeden z vás neumřel ani jednou.',
  'PENTA': 'Pentakill!', 'QUADRA': 'Quadrakill.', 'AUTOFILL': 'Někdo z vás hrál z autofillu, vina se mu krátí.',
  'FIRST BLOOD': 'První krev hry je vaše.', '??? PINGY': 'Někdo z vás poslal 8+ otazníkových pingů.',
  'F TIER': 'Někdo z vás dostal známku F (Cracker score pod 32).', 'S TIER': 'Někdo z vás dostal známku S (score 85+).',
  "KAI'SA GOONING": 'Majmi na Kai\'Se. Nic dalšího k tomu není třeba dodávat.',
  'SKILLSHOT DIFF': 'Soupeř uhnul vašim skillshotům o 25+ víckrát, než vy jejich.',
  'CC DIFF': 'Soupeř vás znehybnil o 15+ víckrát.', 'DODGE KINGS': 'Uhnuli jste o 25+ skillshotů víc než soupeř.',
  'REMAKE': 'Remake. Hra se nepočítá, S+++.', 'WIN': 'Výhra.', 'LOSS': 'Prohra.'
};
const GRADE_TIP = 'Známka z Cracker score (0–100): S ≥ 85 · A ≥ 72 · B ≥ 58 · C ≥ 45 · D ≥ 32 · F pod 32. Počítá KDA, kill participation, podíl na damage, farmu, vizi, gold proti lajně a lane fázi.';

function decorate(root = document) {
  root.querySelectorAll('.tg:not([data-tip])').forEach(el => { const k = el.textContent.trim(), t = TAG_INFO[k]; if (t) el.dataset.tip = (window.tagCls ? TAG_LBL[tagCls(k)] + ': ' : '') + t; });
  root.querySelectorAll('.grade:not([data-tip])').forEach(el => { el.dataset.tip = (el.getAttribute('title') ? el.getAttribute('title') + '. ' : '') + GRADE_TIP; el.removeAttribute('title'); });
  root.querySelectorAll('.lpbadge:not([data-tip])').forEach(el => { el.dataset.tip = 'LP za tuhle hru. Riot je neposílá, tracker je dopočítává z rozdílu snímků ligy (≈ = rozpočítáno z víc her).'; });
  root.querySelectorAll('.metric:not([data-tip])').forEach(el => { el.dataset.tip = 'Spočítáno z načtených ranked her (posledních 20 každého z vás).'; });
  root.querySelectorAll('.kv>div:not([data-tip])').forEach(el => {
    const k = el.firstChild?.textContent?.trim();
    const m = { KDA: 'Killy / smrti / asistence', 'CS/MIN': 'Farma (minioni + monstra) za minutu', 'DMG PODÍL': 'Kolik procent damage na championy týmu udělal on', 'KILL PART.': 'Podíl na killech týmu (kill + asistence)', VISION: 'Vision score: wardy, ničení wardů, kontrola mapy', 'CTRL WARDY': 'Koupené control wardy', GOLD: 'Vydělaný gold', SCORE: 'Cracker score 0–100' }[k];
    if (m) el.dataset.tip = m;
  });
}
function initTips() {
  const tip = document.createElement('div'); tip.className = 'tip'; document.body.append(tip);
  let cur = null, hideT = 0;
  const touch = matchMedia('(hover: none)').matches;
  const place = e => {
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 18;
    if (x + r.width > innerWidth - 8) x = innerWidth - r.width - 8;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 12;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  };
  document.addEventListener('mouseover', e => {
    const el = e.target.closest?.('[title],[data-tip]');
    if (!el || el.closest('svg')) { cur = null; tip.classList.remove('on'); return; }
    if (el.hasAttribute('title')) { const t = el.getAttribute('title'); if (t) el.dataset.tip = t; el.removeAttribute('title'); }
    if (!el.dataset.tip) { tip.classList.remove('on'); return; }
    cur = el; tip.textContent = el.dataset.tip; tip.classList.add('on'); place(e);
    if (touch) { clearTimeout(hideT); hideT = setTimeout(() => { cur = null; tip.classList.remove('on'); }, 3500); }
  });
  document.addEventListener('mousemove', e => { if (cur) place(e); });
  document.addEventListener('mouseout', e => { if (cur && !cur.contains(e.relatedTarget)) { cur = null; tip.classList.remove('on'); } });
  document.addEventListener('scroll', () => { cur = null; tip.classList.remove('on'); }, { passive: true });
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => decorate(), 80); }).observe(document.body, { childList: true, subtree: true });
  decorate();
  const NAV = { '#hraci': 'Karty hráčů: rank, winrate, průměrné skóre', '#prasesec': 'Nejhorší hráč poslední hry a týdne ze všech 10', '#lpsec': 'Graf LP a odhad MMR', '#statsec': 'Průměry a niche statistiky vás obou', '#histsec': 'Archiv všech her, co tracker kdy viděl', '#blamesec': 'Kdo může za prohry a proč', '#feedsec': 'Rozbor každé hry, coach, příběh z timeline', '#labsec': 'Meta buildy z op.gg proti vašim', '#goonsec': 'Kdy hrajete a jak moc', '#hallsec': 'Rekordy a hanby', '#neverasec': 'Sólo hry bez parťáka' };
  document.querySelectorAll('#nav a').forEach(a => { const t = NAV[a.getAttribute('href')]; if (t) a.dataset.tip = t; });
}

// ---------------------------------------------------------------- blame-o-metr rozepsaný
const cleanTitle = t => String(t || '').replace(/\s*\(\d+:\d+\)/g, '').replace(/\s*\(\d+\.\s*min\)/g, '').replace(/\s*\(-\d+\)/g, '').replace(/\s*\(\+[\d.,]+k\)/g, '')
  .replace(/^\S+ DRAK (PRO NĚ|UKRADENÝ)/, 'DRAK $1').replace(/^.+ UTEKL \d+× NA PÁR HP$/, 'SOUPEŘ UTEKL NA PÁR HP').replace(/^-\d+ DO 15\. MINUTY$/, 'UMÍRÁNÍ DO 15. MINUTY')
  .replace(/^(\w+): \d+ GANKŮ OD NICH, \d+ OD NÁS$/, '$1: GANKY OD NICH').replace(/^(\w+): \d+ GANKŮ, 0 KILLŮ$/, '$1: GANKY BEZ KILLŮ').replace(/^DRACI \d+:\d+$/, 'DRACI PROHRÁNI').replace(/^BARON \d+:\d+$/, 'BARON PRO NĚ').replace(/^VĚŽE \d+:\d+$/, 'VĚŽE PROHRÁNY')
  .replace(/^DRAFT: .*$/, 'ŠPATNÝ DRAFT SUPPORTU').replace(/\s*\d+×$/, '').replace(/ \d+× /, ' ').trim();
const keyOf = o => (o.duo ? o.name : 'r:' + (o.role || 'X'));
// stejná matematika jako computeBlame v analysis.js, jen si pamatuje, za co přesně kdo dostal vinu
export function blameParts(g) {
  if (g.win || g.remake) return null;
  const items = [...g.reasons.map(r => ({ who: r.who, w: r.weight, title: r.title }))];
  for (const n of g.story?.narrative || []) if (n.who && n.weight) items.push({ who: n.who, w: n.weight, title: n.title });
  const raw = {}, add = (k, label, v) => { v *= g.pf?.[k] ?? 1; if (!(v > 0)) return; (raw[k] ||= {})[label] = (raw[k][label] || 0) + v; };
  const allies = (g.others || []).filter(o => o.mine), teamD = allies.reduce((a, o) => a + o.d, 0) || 1, perf = {};
  for (const o of allies) {
    let v = Math.max(0, 62 - o.score) / 9 + Math.max(0, o.d / teamD - 0.22) * 9;
    if (o.autofill && o.duo) v *= 0.4;
    perf[keyOf(o)] = v;
    add(keyOf(o), `Slabý výkon (score ${o.score}, ${Math.round(o.d / teamD * 100)} % smrtí týmu)`, v);
  }
  const share = Object.entries(perf).map(([k, v]) => [k, v + 0.35]), ss = share.reduce((a, [, v]) => a + v, 0) || 1;
  for (const it of items) {
    if (!it.w) continue;
    const t = cleanTitle(it.title);
    if (it.who === 'team') for (const [k, v] of share) add(k, `${t} (podíl za tým)`, it.w * v / ss);
    else if (it.who === 'fate') add('fate', t, Math.min(it.w, 0.5));
    else add(it.who, t, it.w);
  }
  const total = Object.values(raw).reduce((a, m) => a + Object.values(m).reduce((x, y) => x + y, 0), 0) || 1;
  const out = {};
  for (const [k, m] of Object.entries(raw)) out[k] = { pct: Object.values(m).reduce((a, b) => a + b, 0) / total * 100, items: Object.fromEntries(Object.entries(m).map(([l, v]) => [l, v / total * 100])) };
  return out;
}
const CAT_INFO = k => (String(k).startsWith('r:') ? 'Random spoluhráč na této roli. Do jeho viny jde jeho výkon a chyby, které mu rozbor najde (feed, prohraná lajna, jungler bez ganků, ukradený drak…).'
  : k === 'enemy' ? 'Věci, za které nemůže nikdo z vašeho týmu: smurf, CC diff, uhnuté skillshoty soupeře.'
    : k === 'fate' ? 'Osud. Malá konstanta za to, že se vesmír prostě nepovedl. Má strop, aby nikoho neomlouval.'
      : k === 'team' ? 'Celý tým (starší data).' : `${nick(k)}: jeho výkon (Cracker score, podíl na smrtích) a konkrétní chyby z rozboru.`);
const REASON_INFO = {
  'DRAK PRO NĚ': 'Soupeř vzal draka. Vina jde na našeho junglera podle toho, kde byl (mrtvý, daleko, u pitu).',
  'DRAK UKRADENÝ': 'Náš jungler byl u pitu a soupeř mu draka sebral.',
  'SOUL ZAHOZENÝ': 'Měli jste 3 draky a čtvrtého (soul) vzal soupeř.', 'SOUL UKRADENÝ': 'Čtvrtý drak (soul) ukradený přímo před naším junglerem.',
  'BARON PRO NĚ': 'Baron šel soupeři.', 'DOMINO EFEKT': 'Po ztraceném drakovi do 2,5 minuty padaly věže nebo umírala botlane.',
  'JUNGLER U DRAKA, BOT UMÍRAL': 'Botlane prohrávala 2v2 a jungler byl u draka místo na botu.', 'JUNGLER NA BOT NEPŘIŠEL': 'Při prohraných 2v2 na botu byl jungler daleko.',
  'AFK JUNGLER': 'Málo pokusů o gank, žádné objektivy, žádný invade.', 'JG DIFF': 'Enemy jungler gankoval víc a úspěšněji.',
  'FEED-O-MAT': 'Hodně smrtí (8+ nebo víc než 3,2 za 10 minut).', 'TURISTA': 'Malý podíl na damage týmu.', 'SLEPÝ JAK KRTEK': 'Nízké vision score.',
  'AFK FARMÁŘ': 'Nízká kill participation, zatímco tým bojoval.', 'BUILD Z TIKTOKU': 'Build bez reakce na enemy tým (žádné MR/armor/antiheal, když bylo potřeba).',
  'NETREFIL NIC': 'Trefil výrazně míň skillshotů než lane soupeř.', 'OTAZNÍKOVÝ TERORISTA': '8+ otazníkových pingů.',
  'RANDOM INTUJE': 'Random s 10+ smrtmi a KDA pod 1.', 'LEAVER (4v5)': 'Random odešel ze hry.', 'SMURF ALERT': 'Soupeř s 13+ killy.',
  'CC DIFF': 'Soupeř vás znehybnil výrazně víckrát.', 'SKILLSHOT DIFF': 'Soupeř uhnul vašim skillshotům mnohem víc než vy jejich.',
  'THROW': 'Vedli jste a prohráli. Rozpočítáno na celý tým podle výkonu.', 'BOD ZLOMU': 'Dvě minuty, kdy se hra zlomila.',
  'LAJNA VYHRANÁ, HRA NE': 'Jeden z vás vyhrál lajnu, ale zbytek týmu to nedotáhl. Jde na ostatní.',
  'OSUD': 'Konstanta za vesmír. Má strop.', 'NEPŘIŠEL K DRAKOVI': 'Jungler byl u pitu, ale tenhle laner byl živý a daleko. Většina viny za ztracený objektiv jde na něj.', 'NEPŘIŠEL K BARONOVI': 'Jungler byl u Barona, tenhle hráč byl živý a daleko.', 'MRTVÝ, KDYŽ SE HRÁLO O DRAKA': 'Byl mrtvý v době, kdy tým musel draka vzdát kvůli přesile.', 'SUPPORT BEZ VIZE': 'Support pod 1,5 vision score za minutu.', 'SUPPORT NEROAMUJE': 'Support v lane fázi skoro neopustil bot a nebyl na grubech, zatímco je soupeř bral.',
  'ADC DIVNUTÝ BEZ SUPPORTU': 'Náš ADC umřel pod vlastní věží v lane fázi a support byl daleko nebo mrtvý.', 'PASIVNÍ SUPPORT': 'Support nebyl do 14:00 u žádného killu.', 'ŠPATNÝ DRAFT SUPPORTU': 'Slabý lane support (Soraka, Sona, Yuumi…) proti hooku a all-in ADC, nebo support bez CC ke Kai\'Se.', 'SOUPEŘ UTEKL NA PÁR HP': 'Lane soupeř byl pod 100 HP a přežil.',
  'UMÍRÁNÍ DO 15. MINUTY': '3+ smrti do 15. minuty.', 'NECOUNTEROVAL GANK': 'Enemy jungler gankoval, náš jungler byl živý a do 5000 jednotek, ale nepřišel. Plná vina.', 'ENEMY JG GANKOVAL, NÁŠ NIC': 'Náš jungler byl daleko a za minutu před ani po ganku nic nevyměnil (kill, objektiv). Poloviční vina.', 'COUNTER-GANK': 'Náš jungler přišel odpovědět na enemy gank.', 'ŠPATNÝ ENGAGE': 'Support umřel ve fightu jako první, fight se prohrál.', 'BOT 2v2 PROHRÁNO': 'Botlane prohrála 2v2 bez junglerů.'
};
const reasonInfo = l => REASON_INFO[l.replace(' (podíl za tým)', '')] || (l.startsWith('Slabý výkon') ? 'Cracker score pod 62 a nadprůměrný podíl na smrtích týmu.' : / GAP$/.test(l) ? 'Lajna prohraná o hodně goldu.' : /SOLO-KILLNUT/.test(l) ? 'Lane soupeř ho dal sám víckrát.' : /GANKY/.test(l) ? 'Ganky na lajnu: od nich víc než od nás, nebo naše ganky bez výsledku.' : '');
const shortLabel = l => (l.startsWith('Slabý výkon') ? 'Slabý výkon' : l.replace(' (podíl za tým)', ''));
function renderParts(rows, labelFn, colorFn, games) {
  return `<div class="bdetail">${rows.map(([k, v]) => {
    const items = Object.entries(v.items).sort((a, b) => b[1] - a[1]);
    const chips = items.slice(0, 8).map(([l, p]) => `<span class="bchip" data-tip="${esc(l)}${reasonInfo(l) ? ': ' + esc(reasonInfo(l)) : ''}${games && v.count?.[l] > 1 ? ` · ve ${v.count[l]} prohrách` : ''} · ${p.toFixed(1)} % celkové viny">${esc(shortLabel(l))}${games && v.count?.[l] > 1 ? ` <small>×${v.count[l]}</small>` : ''} <b>${p >= 1 ? Math.round(p) : p.toFixed(1)} %</b></span>`).join('');
    return `<div class="brow"><div class="bhead" data-tip="${esc(CAT_INFO(k))}"><i style="background:${colorFn(k)}"></i><b>${esc(labelFn(k))}</b><span class="bpct">${Math.round(v.pct)} %</span></div><div class="bbar"><div style="width:${Math.min(100, v.pct).toFixed(1)}%;background:${colorFn(k)}"></div></div><div class="bwhy">${chips || '<span class="muted small">bez konkrétních důvodů</span>'}${items.length > 8 ? `<span class="muted small">+ ${items.length - 8} dalších</span>` : ''}</div></div>`;
  }).join('')}</div>`;
}
export function blameDetailHtml(games, labelFn, colorFn) {
  const losses = games.filter(g => !g.win && !g.remake);
  if (!losses.length) return '';
  const agg = {};
  for (const g of losses) {
    const p = blameParts(g); if (!p) continue;
    for (const [k, v] of Object.entries(p)) {
      const a = agg[k] ||= { pct: 0, items: {}, count: {} };
      a.pct += v.pct;
      for (const [l, x] of Object.entries(v.items)) { const L = l.startsWith('Slabý výkon') ? 'Slabý výkon' : l; a.items[L] = (a.items[L] || 0) + x; a.count[L] = (a.count[L] || 0) + 1; }
    }
  }
  const sum = Object.values(agg).reduce((s, v) => s + v.pct, 0) || 1;
  for (const v of Object.values(agg)) { v.pct = v.pct / sum * 100; for (const l in v.items) v.items[l] = v.items[l] / sum * 100; }
  const rows = Object.entries(agg).sort((a, b) => b[1].pct - a[1].pct);
  return `<h4 class="h4">🔍 ROZPIS VINY ZA ${losses.length} ${losses.length === 1 ? 'PROHRU' : losses.length < 5 ? 'PROHRY' : 'PROHER'}</h4>${renderParts(rows, labelFn, colorFn, true)}
  <p class="muted small">Najeď myší na kategorii nebo na důvod pro vysvětlení. Čísla jsou podíl na celkové vině ze všech proher. „Slabý výkon“ = Cracker score pod 62 a nadprůměrný podíl na smrtích týmu, měřeno stejně pro vás i pro randomy.</p>`;
}
export function gameBlameHtml(g, labelFn, colorFn) {
  const p = blameParts(g); if (!p) return '';
  return `<details class="bgame"><summary>🔍 Rozpis viny v téhle hře</summary>${renderParts(Object.entries(p).sort((a, b) => b[1].pct - a[1].pct), labelFn, colorFn, false)}</details>`;
}


// ---------------------------------------------------------------- barvy tagů: dobré / není to na vás / špatné / info / sranda
const TAG_CAT = {
  good: ['TĚŽKÝ MATCHUP VYHRÁN', 'CARRY', 'DUO DIFF', 'LANE KING', 'DRAČÍ SOUL', 'STOMP', 'DEATHLESS', 'PENTA', 'QUADRA', 'FIRST BLOOD', 'S TIER', 'DODGE KINGS', 'ENEMY AFK', 'WIN'],
  excuse: ['SUP GAP', 'HOOK DO PRDELE', 'NULA COUNTERGANKŮ', 'ZBYTEK TÝMU GAP', 'RANDOM FAKE CARRY', 'JG DIFF', 'AFK JUNGLER', 'JG NA BOTU NEBYL', 'STEAL', 'LEAVER', 'RANDOM INT', 'GANK MAGNET', 'SMURF'],
  bad: ['EZ MATCHUP PROHRÁN', 'LANE GAP', 'BOT GAP', 'SOUL ZAHOZEN', 'THROW', 'DOMINO', 'DRAČÍ BUFFET', 'ENEMY SOUL', 'GET STOMPED', 'INT FEST', 'F TIER', 'SKILLSHOT DIFF', 'CC DIFF', 'LOSS'],
  meh: ['FF15', 'FF20', 'SURRENDER', 'CARRIED'],
  info: ['DUO', 'SÓLO', 'MARATON', 'SPEEDRUN', 'AUTOFILL'],
  fun: ["KAI'SA GOONING", 'NOČNÍ GOON', '??? PINGY'],
  gold: ['REMAKE']
};
const TAG_LBL = { good: '🟢 Dobré pro vás', excuse: '🟠 Není to na vás, vina jde za někým jiným', bad: '🔴 Špatné pro vás', meh: '⚪ Neutrální', info: '🔵 Info o hře', fun: '🟣 Sranda', gold: '🟡 Nepočítá se' };
const TAG_ORDER = ['good', 'excuse', 'bad', 'meh', 'fun', 'info', 'gold'];
const tagMap = Object.fromEntries(Object.entries(TAG_CAT).flatMap(([k, v]) => v.map(t => [t, k])));
export const tagCls = t => tagMap[t] || (/KING|DIFF$|CARRY$|STOMP$/.test(t) && !/GAP/.test(t) ? 'good' : /GAP|INT|THROW|FEED/.test(t) ? 'bad' : 'info');
export const tagSort = ts => [...ts].sort((a, b) => TAG_ORDER.indexOf(tagCls(a)) - TAG_ORDER.indexOf(tagCls(b)));
window.tagCls = tagCls; window.tagSort = tagSort;

// ---------------------------------------------------------------- TC rating: Elo a LoL rank z Cracker score (TC) + přesnosti tahů
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND'];
const DIV = ['IV', 'III', 'II', 'I'];
const rankIdx = r => { if (!r?.tier) return null; const t = TIERS.indexOf(r.tier); if (t >= 0) return t * 4 + Math.max(0, DIV.indexOf(r.rank)) + (r.leaguePoints || 0) / 100; return { MASTER: 28, GRANDMASTER: 29, CHALLENGER: 30 }[r.tier] ?? null; };
const clampI = i => Math.max(0, Math.min(30, Math.floor(i)));
const rankName = i => { i = clampI(i); return i >= 28 ? ['Master', 'Grandmaster', 'Challenger'][i - 28] : TIERS[Math.floor(i / 4)][0] + TIERS[Math.floor(i / 4)].slice(1).toLowerCase() + ' ' + DIV[i % 4]; };
const rankShort = i => { i = clampI(i); return i >= 28 ? ['M', 'GM', 'CH'][i - 28] : 'IBSGPED'[Math.floor(i / 4)] + (4 - (i % 4)); };
// lobby = hry, které hrál ten hráč (jeho rank). Průměr a rozptyl TC všech 10 hráčů v nich.
let tcLobbyCache = {};
function tcLobby(anchor) {
  const gs = (window.tcData?.()?.games || []).filter(g => !g.remake && (!anchor || g.players?.some(p => p.name === anchor)));
  const key = (anchor || '*') + ':' + gs.length;
  if (tcLobbyCache[key]) return tcLobbyCache[key];
  const xs = gs.flatMap(g => [...(g.players || []), ...(g.others || [])].map(p => p.score)).filter(x => typeof x === 'number');
  const m = xs.length > 20 ? xs.reduce((a, b) => a + b, 0) / xs.length : 50;
  const sd = xs.length > 20 ? Math.max(8, Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length)) : 15;
  return (tcLobbyCache[key] = { m, sd });
}
const tcMean = a => tcLobby(a).m;
export function tcRating(g, name, anchorName) {
  if (!g || g.remake) return null;
  const c = g.story?.coach?.players?.find(x => x.name === name) || g.story?.coach?.players?.find(x => x.opp?.name === name)?.opp;
  const pl = g.players?.find(p => p.name === name), oth = g.others?.find(o => o.name === name);
  const tc = pl?.score ?? oth?.score, acc = c?.accuracy;
  if (tc == null && acc == null) return null;
  const { m, sd } = tcLobby(anchorName || (g.players?.some(p => p.name === name) ? name : g.players?.[0]?.name));
  // TC je hlavní (60 %), přesnost tahů doplňuje (40 %); obojí se převede na odchylku od průměru lobby
  const zTc = tc == null ? null : (tc - m) / sd, zAcc = acc == null ? null : (acc - 68) / 14;
  const z = zTc == null ? zAcc : zAcc == null ? zTc : 0.6 * zTc + 0.4 * zAcc;
  const d = window.tcData?.(), own = d?.players?.find(p => p.gameName === (anchorName || name));
  const lob = (g.players || []).map(p => rankIdx(d?.players?.find(q => q.gameName === p.name)?.solo)).filter(x => x != null);
  const base = rankIdx(own?.solo) ?? (lob.length ? lob.reduce((a, b) => a + b, 0) / lob.length : 18);
  // 1 směrodatná odchylka = 3 divize; průměrný výkon = rank lobby
  const idx = Math.max(0, Math.min(30.9, base + z * 3));
  const elo = Math.max(100, Math.min(3200, Math.round((1500 + z * 350) / 25) * 25));
  return { z: +z.toFixed(2), tc, acc, elo, idx, rank: rankName(idx), short: rankShort(idx), delta: clampI(idx) - clampI(base), base: rankName(base), own: !!own, lobbyTc: Math.round(m) };
}
window.tcRating = tcRating;
const deltaTxt = R => (R.delta > 0 ? `+${R.delta} div. nad ${R.own ? 'tvým' : 'lobby'} ${R.base}` : R.delta < 0 ? `${R.delta} div. pod ${R.own ? 'tvým' : 'lobby'} ${R.base}` : `přesně na ${R.own ? 'tvém' : 'lobby'} ranku ${R.base}`);
const ratingTip = R => `Odhad z Cracker score (TC ${R.tc ?? '—'}, váha 60 %) a coach přesnosti (${R.acc ?? '—'} %, váha 40 %). Porovnává se s průměrným hráčem ve hrách na tvém ranku (TC ${R.lobbyTc ?? Math.round(tcMean())}). Šachové Elo je relativní k ranku, ne absolutní: 1500 = průměrný hráč tvého ranku (${R.base}), 2000 = výrazně lepší než tvůj rank, 1000 = výrazně horší. 2000 Elo v Ironu je tedy jiný výkon než 2000 Elo v Diamondu. Rank: průměrný výkon = rank lobby, každá směrodatná odchylka = 3 divize.`;

// ---------------------------------------------------------------- eval: gold diff jako šachové hodnocení (1000 g = 1 pěšec)
const evAt = (gold, t) => { if (!gold?.length) return null; const i = Math.min(gold.length - 1, Math.floor(t / 60000)); return gold[i]?.diff ?? null; };
const evTxt = v => (v == null ? '' : (v >= 0 ? '+' : '') + (v / 1000).toFixed(1));
function moveEval(gold, m) {
  if (!gold?.length) return null;
  const a = evAt(gold, Math.max(0, m.t - 60000)), b = evAt(gold, m.t + 60000);
  return a == null || b == null ? null : { a, b, d: b - a };
}
function evalGraph(g, c) {
  const gold = g.story?.gold; if (!gold || gold.length < 4) return '';
  const W = 640, H = 110, n = gold.length - 1, mx = Math.max(2000, ...gold.map(x => Math.abs(x.diff))) * 1.1;
  const X = i => (i / n) * W, Y = v => H / 2 - (v / mx) * (H / 2 - 4);
  const pts = gold.map((x, i) => `${X(i).toFixed(1)},${Y(x.diff).toFixed(1)}`).join(' ');
  const col = { brilliant: '#1baca6', great: '#5c8bb0', best: '#81b64c', miss: '#ff7769', mistake: '#e58f2a', blunder: '#ca3431' };
  const marks = c.players.flatMap((r, pi) => r.moves.filter(m => col[m.kind]).map(m => {
    const x = (m.t / 60000 / n) * W, v = evAt(gold, m.t) ?? 0;
    return `<circle onclick="jumpMove('${esc(g.gameId)}','${esc(r.name)}',${m.t})" cx="${Math.min(W - 4, x).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${m.kind === 'brilliant' || m.kind === 'blunder' ? 6 : 4.5}" fill="${col[m.kind]}" stroke="#000" stroke-width="1.5" data-tip="${esc(nick(r.name) + ' · ' + m.time + ' · ' + GRADES[m.kind].sym + ' ' + m.title + ' · eval ' + evTxt(v))}"/>`;
  })).join('');
  const ticks = [10, 20, 30, 40].filter(t => t < n).map(t => `<line x1="${X(t)}" x2="${X(t)}" y1="0" y2="${H}" stroke="#ffffff22"/><text x="${X(t) + 3}" y="${H - 4}" fill="#888" font-size="11">${t}'</text>`).join('');
  return `<div class="evalbox"><div class="evalhead"><b>📈 GRAF HODNOCENÍ</b><span class="muted">bílá = vaše výhoda, tmavá = jejich · 1 pěšec = 1000 goldu · tečky jsou tahy, najeď na ně</span></div>
    <svg class="evalg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><rect width="${W}" height="${H}" fill="#2b2926"/><polygon points="0,${H} ${pts} ${W},${H}" fill="#eeeed2"/>
    <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#888" stroke-dasharray="4 4"/>${ticks}<polyline points="${pts}" fill="none" stroke="#81b64c" stroke-width="2"/>${marks}</svg>
    <div class="evalfoot"><span>konec: <b>${evTxt(gold[n].diff)}</b></span><span>max výhoda <b>${evTxt(Math.max(...gold.map(x => x.diff)))}</b></span><span>max ztráta <b>${evTxt(Math.min(...gold.map(x => x.diff)))}</b></span></div></div>`;
}
const ratingCard = (R, who) => (R ? `<div class="rating" data-tip="${esc(ratingTip(R))}"><small>${esc(who)} HRÁL JAKO</small><b>${esc(R.rank)}</b><span>♟ ~${R.elo} Elo <small class="eloctx">na ${esc(R.base)}</small> · ${esc(deltaTxt(R))}</span></div>` : '');

// ---------------------------------------------------------------- coach (chess.com styl)
const GRADE_DESC = {
  brilliant: 'Tah, který bys v rozboru čekal málokdy: riskantní a vyšel. Multikill, sólo kill ve přesile soupeřů. Brilantní je proto, že vytvořil výhodu z ničeho.',
  great: 'Výrazně dobrý tah, který otočil situaci: first blood, sebraný shutdown, sólo kill v lajně, Baron, teamfight s velkým podílem damage.',
  best: 'Správně zahraná situace: kill s parťákem v lajně, objektiv pro tým. Přesně to, co se tam mělo stát.',
  good: 'Solidní tah s užitkem pro tým: asistence na first blood nebo shutdown, věž.',
  inaccuracy: 'Malá chyba: smrt bez velkých následků, chybění u fightu nebo objektivu na druhé straně mapy.',
  miss: 'Promarněná šance: lane soupeř měl pár HP blízko tebe a odešel živý.',
  mistake: 'Chyba, která něco stála: sólo smrt v lajně, smrt pod jejich věží, chycený turista, teamfight skoro bez damage.',
  blunder: 'Hrubka: smrt těsně před objektivem, dive pod věž v lane fázi, odevzdaný velký shutdown. Rozhodovalo to hru.'
};
const badge = (k, m) => `<span class="mv mv-${k}" data-tip="${esc(GRADES[k].sym + ' ' + GRADES[k].label + (m ? ` · ${m.time} · ${m.title}. ${m.comment}${m.better ? ' Lepší tah: ' + m.better : ''}` : ' · ' + GRADE_DESC[k]))}">${GRADES[k].sym}</span>`;
export function coachHtml(g) {
  const c = g.story?.coach;
  if (g.remake) return '';
  if (!c) return g.story ? '' : '<div class="coach muted">♟️ Coach rozbor se načítá z timeline…</div>';
  const gold = g.story?.gold;
  const cards = c.players.map(r => {
    const cnt = Object.entries(GRADES).map(([k, v]) => `<div class="cnt" data-kind="${k}" data-who="${esc(r.name)}" data-tip="${esc(v.sym + ' ' + v.label + ': ' + GRADE_DESC[k] + ' (velké číslo ty, malé lane soupeř). Klikni a skočíš na ten tah.')}">${badge(k)}<b>${r.counts[k]}</b>${r.opp ? `<small>${r.opp.counts[k]}</small>` : ''}</div>`).join('');
    const moves = r.moves.filter(m => m.kind !== 'good' || r.moves.length < 25).map(m => `<div class="move ${m.kind}" data-t="${m.t}" data-who="${esc(r.name)}"><span class="t">${m.time}</span>${badge(m.kind, m)}<div><b>${esc(m.title)}</b>${(e => (e ? ` <i class="ev ${e.d >= 0 ? 'up' : 'dn'}" data-tip="Hodnocení (gold diff týmu, 1000 g = 1 pěšec) minutu před tahem a minutu po něm">${evTxt(e.a)} → ${evTxt(e.b)}</i>` : ''))(moveEval(gold, m))}<p>${esc(m.comment)}</p>${m.better ? `<p class="better">💡 Lepší tah: ${esc(m.better)}</p>` : ''}</div></div>`).join('');
    const accCls = a => (a >= 85 ? 'a-hi' : a >= 70 ? 'a-mid' : a >= 50 ? 'a-low' : 'a-bad');
    const R = tcRating(g, r.name), RO = r.opp ? tcRating(g, r.opp.name, r.name) : null;
    const top = [...r.moves].filter(m => GRADES[m.kind].score >= 88).sort((a, b) => GRADES[b.kind].score - GRADES[a.kind].score).slice(0, 3);
    const low = [...r.moves].filter(m => GRADES[m.kind].score < 50).sort((a, b) => GRADES[a.kind].score - GRADES[b.kind].score || (moveEval(gold, a)?.d ?? 0) - (moveEval(gold, b)?.d ?? 0)).slice(0, 3);
    const mini = m => `<div class="mini" style="cursor:pointer" onclick="jumpMove('${esc(g.gameId)}','${esc(r.name)}',${m.t})">${badge(m.kind, m)}<span class="t">${m.time}</span><b>${esc(m.title)}</b>${(e => (e ? `<i class="${e.d >= 0 ? 'up' : 'dn'}">${evTxt(e.a)} → ${evTxt(e.b)}</i>` : ''))(moveEval(gold, m))}</div>`;
    return `<div class="ccard">
      <div class="ratingrow">${ratingCard(R, nick(r.name))}${ratingCard(RO, r.opp ? r.opp.champion + ' (soupeř)' : '')}<button class="btn small sharebtn" onclick="tcCard('${esc(g.gameId)}','${esc(r.name)}')" data-tip="Vyrobí obrázek s hodnocením hry ke sdílení do chatu">🖼 KARTA</button></div>
      ${top.length || low.length ? `<div class="topmoves">${top.length ? `<div><h5>✨ NEJLEPŠÍ TAHY</h5>${top.map(mini).join('')}</div>` : ''}${low.length ? `<div><h5>💀 NEJHORŠÍ TAHY</h5>${low.map(mini).join('')}</div>` : ''}</div>` : ''}
      ${laneCurveHtml(r)}
      <div class="chead"><b>${esc(nick(r.name))} · ${esc(r.champion)}</b>${r.opp ? `<span class="muted">vs ${esc(r.opp.champion)}</span>` : ''}</div>
      <div class="accrow"><div class="acc ${accCls(r.accuracy)}" data-tip="Přesnost ve stylu chess.com: průměr hodnocení všech tvých tahů (killy, smrti, objektivy, promarněné šance), hrubky strhávají navíc."><small>PŘESNOST</small>${r.accuracy}</div>${r.opp ? `<div class="acc opp ${accCls(r.opp.accuracy)}" data-tip="Přesnost lane soupeře spočítaná stejně"><small>${esc(r.opp.champion)}</small>${r.opp.accuracy}</div>` : ''}${r.phase.lane != null || r.phase.late != null ? `<div class="elo" data-tip="Přesnost zvlášť v lane fázi (do 14:00) a ve zbytku hry">🛣 lajna <b>${r.phase.lane ?? '—'}</b><br>⚔️ zbytek <b>${r.phase.late ?? '—'}</b></div>` : ''}</div>
      <div class="cnts">${cnt}</div>
      <div class="csum">${r.summary.map(s => `<p>🎓 ${esc(s)}</p>`).join('')}</div>
      ${r.key && GRADES[r.key.kind].score < 60 ? `<div class="keymove">🔑 Klíčový moment: ${badge(r.key.kind, r.key)} <b>${r.key.time} ${esc(r.key.title)}</b></div>` : ''}
      <details class="moves"><summary>Všechny tahy (${r.moves.length})</summary>${moves || '<p class="muted">Žádné důležité tahy.</p>'}</details>
    </div>`;
  }).join('');
  const tour = c.catches?.length ? `<div class="keymove" data-tip="Smrt mimo tým: nikdo z vašeho týmu do 2200 jednotek, zabili tě aspoň dva, po 12. minutě a ne těsně před objektivem.">🧳 Chycení turisté v téhle hře: ${Object.entries(c.catches.reduce((m, x) => (m[nick(x.name) + ' (' + x.champion + ')'] = [...(m[nick(x.name) + ' (' + x.champion + ')'] || []), x.time], m), {})).map(([n, t]) => `<b>${esc(n)}</b> ${t.length}× (${t.join(', ')})`).join(' · ')}</div>` : '';
  const sp = c.support ? `<div class="keymove" style="background:#2d3a4a" data-tip="Supporti se měří zvlášť: vize, roaming a gruby v lane fázi, jestli nechali ADC divnout, agrese do 14:00 a draft proti enemy botlane.">🛡 <b>Support ${esc(c.support.name)}</b>: vize ${c.support.vspm}/min · ${c.support.cw} control wardů · mimo bot ${c.support.roamShare} % lane fáze · gruby ${c.support.grubs} (soupeř ${c.support.grubsLost}) · ADC divnutý bez něj ${c.support.dives}× · killy/asisty do 14:00 ${c.support.early}${c.support.notes.length ? '<br>' + c.support.notes.map(n => `${n.icon} <b>${esc(n.title)}</b>`).join(' · ') : ''}</div>` : '';
  return `<div class="coach"><h4 class="h4">♟️ GAME REVIEW <small class="muted">(jako chess.com, tah po tahu)</small></h4>${evalGraph(g, c)}${tour}${sp}<div class="ccards">${cards}</div>${champSelectHtml(c)}</div>`;
}
const champIcon = id => { const ch = champById[id]; return ch ? `<img src="${DD}/cdn/${ddv}/img/champion/${ch.id}.png" alt="${esc(ch.name)}" data-tip="${esc(ch.name)}" loading="lazy">` : `<span class="ph" data-tip="Champion #${id}"></span>`; };
function champSelectHtml(c) {
  if (!c.bans) return '';
  const row = ids => (ids.length ? ids.map(champIcon).join('') : '<span class="muted small">žádné bany</span>');
  return `<div class="cselect"><h4 class="h4">🎯 CHAMP SELECT</h4>
    <div class="banrow"><span>Vaše bany</span>${row(c.bans.ours)}</div><div class="banrow"><span>Jejich bany</span>${row(c.bans.theirs)}</div>
    ${c.notes?.length ? c.notes.map(n => `<p>🗒 ${esc(n)}</p>`).join('') : ''}
    <p class="muted small">Riot API neposílá chat z champ selectu ani ze hry, ani pořadí picků. Bany ano. Hlášky z chatu si můžete vložit níž.</p></div>`;
}

// ---------------------------------------------------------------- hlášky z chatu (ruční)
let QUOTES = {};
const LS = 'tc-quotes';
async function loadQuotes() {
  let local = {}; try { local = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch {}
  try {
    const r = await fetch('api/quotes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bulk: local }) });
    if (r.ok) QUOTES = await r.json(); else QUOTES = local;
  } catch { QUOTES = local; }
  try { localStorage.setItem(LS, JSON.stringify(QUOTES)); } catch {}
  quoteOfDay();
  document.querySelectorAll('.quotes[data-g]').forEach(el => { el.outerHTML = quotesHtml({ gameId: el.dataset.g }); });
}
function quoteOfDay() {
  const el = $('quoteday'); if (!el) return;
  const all = Object.values(QUOTES).flat();
  if (!all.length) { el.innerHTML = '<span class="muted">Zatím žádné hlášky. Vložte je v Pitevně u konkrétní hry (dole v rozboru). Riot chat bohužel neposílá.</span>'; return; }
  const q = all[Math.floor(Math.random() * all.length)];
  el.innerHTML = `„${esc(q.text)}“<br><span class="muted">— ${esc(q.who)}</span>`;
}
export function quotesHtml(g) {
  if (!g.gameId) return '';
  const list = QUOTES[g.gameId] || [];
  return `<div class="quotes" data-g="${esc(g.gameId)}"><h4 class="h4">💬 HLÁŠKY Z CHATU</h4>
    ${list.length ? list.map(q => `<div class="quote"><b>${esc(q.who)}:</b> ${esc(q.text)}</div>`).join('') : '<p class="muted small">Zatím nic. Riot chat neposílá, takže ty nejlepší hlášky (z hry i z champ selectu) sem musíte vložit ručně.</p>'}
    <form class="qform" data-g="${esc(g.gameId)}"><input name="who" placeholder="Kdo to napsal (třeba Yasuo mid)" maxlength="40"><input name="text" placeholder="Hláška" maxlength="300" required><button class="btn small" type="submit">➕ PŘIDAT</button></form></div>`;
}
async function addQuote(form) {
  const gameId = form.dataset.g, who = form.who.value.trim() || 'anonym', text = form.text.value.trim();
  if (!text) return;
  const q = { who, text, t: Date.now() };
  (QUOTES[gameId] ||= []).push(q);
  try { localStorage.setItem(LS, JSON.stringify(QUOTES)); } catch {}
  try { const r = await fetch('api/quotes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gameId, ...q }) }); if (r.ok) QUOTES = await r.json(); } catch {}
  const box = form.closest('.quotes'); if (box) box.outerHTML = quotesHtml({ gameId });
  quoteOfDay();
}

// ---------------------------------------------------------------- LIVE hra (Riot spectator API)
const QN = { 420: 'Ranked Solo/Duo', 440: 'Ranked Flex', 400: 'Normal Draft', 430: 'Normal Blind', 450: 'ARAM', 490: 'Quickplay', 1700: 'Arena' };
const WEAK = new Set(['Soraka', 'Sona', 'Yuumi', 'Seraphine', 'Milio']), HOOKS = new Set(['Blitzcrank', 'Thresh', 'Nautilus', 'Pyke', 'Leona', 'Rell', 'Alistar', 'Rakan']);
const itemImg = id => `<img src="${DD}/cdn/${ddv}/img/item/${id}.png" data-tip="Item #${id}" loading="lazy" onerror="this.style.visibility='hidden'">`;
function guessRole(p, champId) {
  if (p.spell1Id === 11 || p.spell2Id === 11) return 'JUNGLE';
  try {
    const snap = JSON.parse(localStorage.getItem('tc-snapshot') || 'null');
    const me = snap?.players?.find(x => x.puuid === p.puuid);
    const lab = me?.lab || [];
    return lab.find(l => String(l.championId) === String(champId))?.role || lab[0]?.role || 'MIDDLE';
  } catch { return 'MIDDLE'; }
}
async function liveReco(p, game) {
  const role = guessRole(p, p.championId), m = await getMeta(p.championId, role).catch(() => null);
  const ch = champById[p.championId]?.name || `#${p.championId}`;
  if (!m) return `<div class="lreco"><b>${esc(nick(p.riotId?.split('#')[0]))} · ${esc(ch)}</b><p class="muted small">Op.gg pro tohohle championa teď neodpovídá.</p></div>`;
  const ks = m.runes?.keystone, ksName = dd().runes?.[ks]?.name || (ks ? `#${ks}` : '—');
  const enemies = game.participants.filter(x => x.teamId !== p.teamId);
  const cnt = enemies.map(e => ({ e, c: m.counters?.[e.championId] })).filter(x => x.c && x.c.play >= 100).sort((a, b) => a.c.wr - b.c.wr);
  const rows = (m.core || []).slice(0, 3).map((c, i) => `<div class="metarow" data-tip="${i ? 'Alternativní' : 'Nejhranější'} core build podle op.gg Emerald+"><span>${i ? 'Alt ' + (i + 1) : 'Core'}</span>${(c.ids || []).map(itemImg).join('')} <small>${c.wr ?? ''} % WR · ${c.pick ?? ''} % pick</small></div>`).join('');
  return `<div class="lreco"><b>${esc(nick(p.riotId?.split('#')[0]))} · ${esc(ch)}</b> <span class="muted small">(${esc(role.toLowerCase())}, op.gg Emerald+ ${esc(m.version)})</span>
    <div class="metarow"><span>Start</span>${(m.starter || []).map(itemImg).join('')}</div>${rows}
    <div class="metarow"><span>Boty</span>${(m.boots[0]?.ids || []).map(itemImg).join('')}</div>
    <div class="metarow"><span>Runy</span><b>${esc(ksName)}</b> <small>${m.runes?.wr ?? ''} % WR</small></div>
    <div class="metarow"><span>Skilly</span>${(m.skills || []).slice(0, 12).map(k => `<i class="sk ${k}">${k}</i>`).join('')}</div>
    ${cnt.length ? `<div class="metarow"><span>Pozor na</span>${cnt.slice(0, 3).map(x => `${esc(champById[x.e.championId]?.name || '?')} <b class="${x.c.wr < 50 ? 'red' : 'lime'}">${x.c.wr} %</b>`).join(' · ')}</div>` : ''}
    ${hiLinks(ch)}</div>`;
}
const hiLinks = c => { const k = String(c || '').toLowerCase().replace(/[^a-z]/g, ''); return `<div class="metarow" style="font-size:13px"><span>Další</span><a target="_blank" rel="noopener" href="https://u.gg/lol/champions/${k}/build">u.gg</a> · <a target="_blank" rel="noopener" href="https://www.mobafire.com/league-of-legends/champion/${k}">Mobafire</a> · <a target="_blank" rel="noopener" href="https://lolalytics.com/lol/${k}/build/">Lolalytics</a></div>`; };
async function renderLive(games) {
  const box = $('live'), sec = $('livesec'); if (!box || !sec) return;
  if (!games.length) { sec.style.display = 'none'; box.innerHTML = ''; setLiveNav(null); return; }
  sec.style.display = '';
  setLiveNav(games);
  const parts = [];
  for (const { game, duo } of games) {
    const ours = game.participants.find(p => duo.includes(p.puuid))?.teamId;
    const side = tid => game.participants.filter(p => p.teamId === tid);
    const bans = tid => (game.bannedChampions || []).filter(b => b.teamId === tid && b.championId > 0).map(b => champIcon(b.championId)).join('') || '<span class="muted small">žádné</span>';
    const mins = game.gameStartTime ? Math.max(0, Math.floor((Date.now() - game.gameStartTime) / 60000)) : null;
    const pl = p => `<div class="lp ${duo.includes(p.puuid) ? 'duo' : ''}">${champIcon(p.championId)}<span>${esc(nick(String(p.riotId || '?').split('#')[0]))}</span></div>`;
    const warn = [];
    const kai = game.participants.find(p => duo.includes(p.puuid) && champById[p.championId]?.id === 'Kaisa');
    if (kai && !side(kai.teamId).some(p => p !== kai && HARD_CC.has(champById[p.championId]?.id))) warn.push("🧊 Kai'Sa a v týmu nikdo s hard CC. Randomové už teď ztrácí TC.");
    const ourSup = side(ours).map(p => champById[p.championId]?.id).filter(c => WEAK.has(c)), enHook = side(ours === 100 ? 200 : 100).map(p => champById[p.championId]?.id).filter(c => HOOKS.has(c));
    if (ourSup.length && enHook.length) warn.push(`🎯 ${ourSup.join(', ')} proti ${enHook.join(', ')}. Hook na enchantera. Stůjte za minionama.`);
    const recos = await Promise.all(game.participants.filter(p => duo.includes(p.puuid)).map(p => liveReco(p, game)));
    parts.push(`<div class="box live"><div class="livehead"><span class="livedot"></span><b>LIVE!</b> ${esc(QN[game.gameQueueConfigId] || game.gameMode || '')} · ${mins == null ? 'načítací obrazovka' : `${mins}. minuta`}</div>
      <div class="lteams"><div><h4>${ours === 100 ? 'Vy (modří)' : 'Soupeř (modří)'}</h4>${side(100).map(pl).join('')}<div class="banrow"><span>Bany</span>${bans(100)}</div></div>
      <div><h4>${ours === 200 ? 'Vy (červení)' : 'Soupeř (červení)'}</h4>${side(200).map(pl).join('')}<div class="banrow"><span>Bany</span>${bans(200)}</div></div></div>
      ${warn.map(w => `<p class="lwarn">${esc(w)}</p>`).join('')}
      <h4 class="h4">🛠 DOPORUČENÝ BUILD</h4><div class="lrecos">${recos.join('')}</div></div>`);
  }
  box.innerHTML = parts.join('');
}
async function pollLive() {
  try {
    const cfg = await (await fetch('api/riot.php?op=config')).json();
    if (!cfg.hasKey) return;
    const res = await Promise.all(cfg.players.map((_, i) => fetch('api/riot.php?op=live&i=' + i).then(r => (r.ok ? r.json() : null)).catch(() => null)));
    const byId = new Map();
    for (const r of res) if (r?.live && r.game) byId.set(r.game.gameId, r.game);
    if (!byId.size) return renderLive([]);
    const duo = (await Promise.all(cfg.players.map((_, i) => fetch('api/riot.php?op=account&i=' + i).then(r => r.json()).catch(() => null)))).map(a => a?.puuid).filter(Boolean);
    await renderLive([...byId.values()].map(game => ({ game, duo })));
  } catch (e) { console.warn('live', e); }
}

// ---------------------------------------------------------------- REPORTY: Discord souhrn, krátký in-game report, ticket na Riot
const ROLE_EN = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'mid', BOTTOM: 'ADC', UTILITY: 'support' };
const ROLE_CZ2 = { TOP: 'top', JUNGLE: 'jungler', MIDDLE: 'mid', BOTTOM: 'ADC', UTILITY: 'support' };
const fmtDate = t => new Date(t).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const mins = g => Math.round(g.gameDuration / 60);
function evidence(g, o) {
  const m = mins(g), ev = [], en = [];
  const dpm = (o.d / Math.max(1, m) * 10).toFixed(1);
  if (o.d >= 8) { ev.push(`${o.d} smrtí za ${m} minut (${dpm} za 10 min)`); en.push(`${o.d} deaths in ${m} min (${dpm} per 10 min)`); }
  const sp = (g.story?.players || []).find(p => p.name === o.name && p.champion === o.champion);
  for (const n of sp?.notes || []) { const k = n.match(/^-(\d+) do 15/); if (k) { ev.push(`${k[1]} smrtí už do 15. minuty`); en.push(`${k[1]} deaths before 15:00`); } const s = n.match(/^(\d+)× solo-killnut/); if (s) { ev.push(`${s[1]}× zabitý sólo lane soupeřem`); en.push(`solo killed ${s[1]} times by lane opponent`); } }
  if (o.notes?.some(n => /AFK|leaver/i.test(n))) { ev.push('AFK / opustil hru'); en.push('went AFK / left the game'); }
  const kp = g.team?.kills ? Math.round((o.k + o.a) / g.team.kills * 100) : null;
  if (kp != null && kp < 30 && m > 18) { ev.push(`kill participation jen ${kp} %`); en.push(`only ${kp}% kill participation`); }
  return { cz: ev, en };
}
function pickTarget(g) {
  const c = (g.others || []).filter(o => !o.duo && o.mine);
  return [...c].sort((a, b) => (b.d - b.k * 0.5) - (a.d - a.k * 0.5))[0] || (g.others || []).find(o => !o.duo);
}
const deathCache = {};
const RED_T2 = [[13866, 4505], [13327, 8226], [8955, 8510], [9767, 10113], [4318, 13875], [7943, 13411], [13624, 10572], [11134, 11207], [10481, 13650]];
const BLUE_T2 = [[10504, 1029], [6919, 1483], [5846, 6396], [5048, 4812], [981, 10441], [1512, 6699], [3651, 3696], [1169, 4287], [4281, 1253]];
const zoneOf = (p, team, lang) => {
  if (!p) return '';
  const { x, y } = p, en = lang === 'en';
  if ((team === 100 && x > 12200 && y > 12200) || (team === 200 && x < 2600 && y < 2600)) return en ? 'inside enemy base' : 'v enemy základně';
  if (x < 2300 || y > 12500) return en ? 'top lane' : 'na topu';
  if (x > 12500 || y < 2300) return en ? 'bot lane' : 'na botu';
  if (Math.abs(x - y) < 1400) return en ? 'mid' : 'na midu';
  const enemySide = team === 100 ? x + y > 15000 : x + y < 15000;
  return enemySide ? (en ? 'enemy jungle' : 'v enemy jungli') : (en ? 'own jungle' : 've vlastní jungli');
};
async function deathDetails(g, o) {
  const key = g.gameId + '|' + o.name;
  if (deathCache[key]) return deathCache[key];
  const [m, tl] = await Promise.all([fetch('api/riot.php?op=match&id=' + g.gameId).then(r => r.json()), fetch('api/riot.php?op=timeline&id=' + g.gameId).then(r => r.json())]);
  const P = {}; for (const p of m.info.participants) P[p.participantId] = p;
  const me = m.info.participants.find(p => p.riotIdGameName === o.name && p.championName === o.champion);
  if (!me) return (deathCache[key] = []);
  const frames = tl.info.frames || [], kills = frames.flatMap(f => f.events || []).filter(e => e.type === 'CHAMPION_KILL');
  const posAt = (pid, t) => frames[Math.min(frames.length - 1, Math.round(t / 60000))]?.participantFrames?.[pid]?.position;
  const towers = me.teamId === 100 ? RED_T2 : BLUE_T2;
  const deaths = kills.filter(e => e.victimId === me.participantId).map(e => {
    const t = e.timestamp, pos = e.position, killers = [e.killerId, ...(e.assistingParticipantIds || [])].map(i => CN(P[i]?.championName) || (e.killerId === 0 ? 'věž/minioni' : '?'));
    const alone = pos ? !m.info.participants.some(p => p.teamId === me.teamId && p !== me && (() => { const q = posAt(p.participantId, t); return q && Math.hypot(q.x - pos.x, q.y - pos.y) < 2000; })()) : false;
    const tower = pos && towers.some(([x, y]) => Math.hypot(pos.x - x, pos.y - y) < 950);
    return { t, time: `${Math.floor(t / 60000)}:${String(Math.floor(t / 1000) % 60).padStart(2, '0')}`, pos, killers, solo: killers.length === 1, alone, tower, zoneCs: zoneOf(pos, me.teamId, 'cs'), zoneEn: zoneOf(pos, me.teamId, 'en') };
  });
  deaths.forEach((d, i) => { d.streak = deaths.filter(x => Math.abs(x.t - d.t) <= 180000).length >= 3; d.sus = (d.solo ? 1 : 0) + (d.alone ? 1 : 0) + (d.tower ? 1 : 0) + (d.streak ? 1 : 0) + (/base/.test(d.zoneEn) ? 2 : 0) + (d.t < 14 * 60000 ? 0.5 : 0); });
  return (deathCache[key] = deaths);
}
const deathLine = (d, lang) => {
  const en = lang === 'en', bits = [];
  if (d.tower) bits.push(en ? 'under enemy tower' : 'pod enemy věží'); else if (d.zoneCs) bits.push(en ? d.zoneEn : d.zoneCs);
  if (d.alone) bits.push(en ? 'alone' : 'sám');
  bits.push((en ? 'by ' : 'od ') + d.killers.join('+'));
  return `${d.time} (${bits.join(', ')})`;
};
function deathSummary(deaths, lang) {
  const en = lang === 'en', early = deaths.filter(d => d.t < 14 * 60000).length, alone = deaths.filter(d => d.alone).length, tower = deaths.filter(d => d.tower).length;
  const out = [];
  if (early >= 3) out.push(en ? `${early} deaths before 14:00` : `${early} ${early < 5 ? 'smrti' : 'smrtí'} do 14:00`);
  if (alone >= 2) out.push(en ? `${alone} deaths with no teammate nearby` : `${alone}× umřel úplně sám`);
  if (tower >= 2) out.push(en ? `${tower} deaths under enemy tower` : `${tower}× umřel pod enemy věží`);
  let best = []; for (const d of deaths) { const w = deaths.filter(x => x.t >= d.t && x.t - d.t <= 180000); if (w.length > best.length) best = w; }
  if (best.length >= 3) out.push(en ? `${best.length} deaths within 3 minutes (${best.map(x => x.time).join(', ')})` : `${best.length} smrti během 3 minut (${best.map(x => x.time).join(', ')})`);
  return out;
}
const CN = c => ({ MonkeyKing: 'Wukong', Kaisa: "Kai'Sa", KogMaw: "Kog'Maw", RekSai: "Rek'Sai", Khazix: "Kha'Zix", Velkoz: "Vel'Koz", Chogath: "Cho'Gath", Belveth: "Bel'Veth", KSante: "K'Sante", DrMundo: 'Dr. Mundo', JarvanIV: 'Jarvan IV', MissFortune: 'Miss Fortune', TwistedFate: 'Twisted Fate', XinZhao: 'Xin Zhao', LeeSin: 'Lee Sin', MasterYi: 'Master Yi', AurelionSol: 'Aurelion Sol', TahmKench: 'Tahm Kench', Leblanc: 'LeBlanc', Nunu: 'Nunu & Willump' })[c] || c;
// Report ve hře: několik verzí od nejpodrobnější po nejkratší, vybere se nejdelší, která se vejde do limitu.
function genIngame(g, o, lang, angry, deaths = [], limit = 150) {
  const en = lang === 'en', ev = evidence(g, o), top = [...deaths].sort((a, b) => b.sus - a.sus).slice(0, 4).sort((a, b) => a.t - b.t);
  const sum = deathSummary(deaths, lang).map(x => x.replace(/ \(.*\)$/, ''));
  const facts = sum.length ? sum : (en ? ev.en : ev.cz);
  const times = top.length ? (en ? 'deaths ' : 'smrti ') + top.map(d => d.time).join(', ') : '';
  const who = `${CN(o.champion)} ${o.k}/${o.d}/${o.a}`, whoFull = `${CN(o.champion)} (${o.name}${o.tag ? '#' + o.tag : ''}) ${o.k}/${o.d}/${o.a}`;
  const end = en ? (angry ? ['Ran it down, zero effort. Check replay.', 'Inting, check replay.', 'Inting.'] : ['Looks like intentional feeding. Please review.', 'Intentional feeding?', 'Feeding.'])
    : (angry ? ['Úmyslně to zabil, nulová snaha. Projděte replay.', 'Úmyslný feed, projděte replay.', 'Feed.'] : ['Vypadá to na úmyslný feed. Prosím o kontrolu.', 'Úmyslný feed?', 'Feed.']);
  const J = (...xs) => xs.filter(Boolean).join(', ');
  const variants = [
    J(whoFull, ...facts.slice(0, 2), times) + '. ' + end[0],
    J(who, ...facts.slice(0, 2), times) + '. ' + end[0],
    J(who, facts[0], times) + '. ' + end[1],
    J(who, times) + '. ' + end[1],
    J(who, facts[0]) + '. ' + end[1],
    who + '. ' + end[2]
  ].map(x => x.replace(/\.\./g, '.').replace(/\s+/g, ' ').trim());
  return variants.find(v => v.length <= limit) || variants[variants.length - 1].slice(0, limit);
}
function genTicket(g, o, lang, angry, deaths = []) {
  const ev = evidence(g, o), list = [...deathSummary(deaths, lang), ...(lang === 'en' ? ev.en : ev.cz).filter(x => !(deaths.length && /do 15|before 15|smrtí za|deaths in/.test(x)))], who = `${o.name}${o.tag ? '#' + o.tag : ''}`;
  const lines = [];
  if (lang === 'en') {
    lines.push(`Subject: ${angry ? 'Player intentionally ruining ranked games' : 'Report: suspected intentional feeding'} – ${who}`, '');
    lines.push(angry ? `Hi, I'm honestly fed up. In my ranked game ${o.mine ? 'a teammate' : 'a player'} played in a way that made the game unwinnable, and an in-game report alone clearly isn't enough, so I'm writing a ticket.` : `Hello, I'd like to report a player from my ranked game for intentional feeding / griefing.`, '');
    lines.push(`Player: ${who} (${CN(o.champion)}, ${ROLE_EN[o.role] || '?'})`, `Match ID: ${g.gameId}`, `Date: ${fmtDate(g.gameCreation)} (CET), duration ${mins(g)} min, server EUNE`, `Result: ${g.win ? 'win' : 'loss'}, his score ${o.k}/${o.d}/${o.a}`, '');
    if (list.length) { lines.push('What happened:'); for (const x of list) lines.push(`- ${x}`); lines.push(''); }
    if (deaths.length) { lines.push('Deaths (game time):'); for (const d of deaths) lines.push(`- ${deathLine(d, 'en')}${d.sus >= 3 ? '  <- suspicious' : ''}`); lines.push(''); }
    lines.push(angry ? `This is not a bad game, this is someone who did not care at all. Please check the replay of this match and act on it.${o.mine ? ' Four other people lost LP because of this.' : ''}` : `Please review the match replay and take appropriate action. Thank you.`);
  } else {
    lines.push(`Předmět: ${angry ? 'Hráč úmyslně ničí ranked hry' : 'Nahlášení: podezření na úmyslný feed'} – ${who}`, '');
    lines.push(angry ? `Dobrý den, upřímně už mě to štve. V mé ranked hře hrál ${o.mine ? 'spoluhráč' : 'hráč'} tak, že se hra nedala vyhrát, a nahlášení ve hře zjevně nestačí, proto píšu ticket.` : `Dobrý den, chci nahlásit hráče z mé ranked hry za úmyslný feed / griefing.`, '');
    lines.push(`Hráč: ${who} (${CN(o.champion)}, ${ROLE_CZ2[o.role] || '?'})`, `ID zápasu: ${g.gameId}`, `Datum: ${fmtDate(g.gameCreation)}, délka ${mins(g)} min, server EUNE`, `Výsledek: ${g.win ? 'výhra' : 'prohra'}, jeho skóre ${o.k}/${o.d}/${o.a}`, '');
    if (list.length) { lines.push('Co se stalo:'); for (const x of list) lines.push(`- ${x}`); lines.push(''); }
    if (deaths.length) { lines.push('Smrti (herní čas):'); for (const d of deaths) lines.push(`- ${deathLine(d, 'cs')}${d.sus >= 3 ? '  ← podezřelé' : ''}`); lines.push(''); }
    lines.push(angry ? `Tohle není špatná hra, tohle je člověk, kterému to bylo úplně jedno. Prosím podívejte se na replay a vyvoďte důsledky.${o.mine ? ' Čtyři další lidi kvůli tomu přišli o LP.' : ''}` : `Prosím o kontrolu replaye a odpovídající opatření. Děkuji.`);
  }
  return lines.join('\n');
}
function genDiscord(f, scope, gameId) {
  const now = Date.now();
  let gs = f.games.filter(g => !g.remake);
  if (scope === 'game') gs = gs.filter(g => g.gameId === gameId); else if (scope === 'last') gs = gs.slice(0, 1);
  else if (scope === 'today') gs = gs.filter(g => new Date(g.gameCreation).toDateString() === new Date().toDateString());
  else if (scope === 'week') gs = gs.filter(g => g.gameCreation > now - 7 * 864e5);
  if (!gs.length) return 'Žádné hry v tomhle období.';
  const w = gs.filter(g => g.win).length, out = [`🎪 **TrackerCracker** · ${gs.length} her · ${w}W ${gs.length - w}L (${Math.round(w / gs.length * 100)} %)`];
  for (const p of f.players) {
    const mine = gs.map(g => ({ g, me: g.players.find(x => x.name.toLowerCase() === p.gameName.toLowerCase()) })).filter(x => x.me);
    if (!mine.length) continue;
    const k = mine.reduce((s, x) => s + x.me.kills, 0), d = mine.reduce((s, x) => s + x.me.deaths, 0), a = mine.reduce((s, x) => s + x.me.assists, 0);
    const lp = mine.map(x => f.lpMap?.[x.g.gameId]).filter(v => v !== undefined).reduce((s, v) => s + v, 0);
    out.push(`**${nick(p.gameName)}** ${mine.filter(x => x.g.win).length}W/${mine.filter(x => !x.g.win).length}L · ${k}/${d}/${a} · Ø score ${Math.round(mine.reduce((s, x) => s + x.me.score, 0) / mine.length)}${lp ? ` · ${lp > 0 ? '+' : ''}${lp} LP` : ''}`);
  }
  const bl = {}; for (const g of gs.filter(g => !g.win)) for (const [k, v] of Object.entries(g.blame || {})) bl[k] = (bl[k] || 0) + v;
  const tot = Object.values(bl).reduce((s, v) => s + v, 0);
  const lbl = k => (k.startsWith('r:') ? 'random ' + (ROLE_CZ2[k.slice(2)] || '?') : k === 'team' ? 'tým' : k === 'enemy' ? 'soupeři' : k === 'fate' ? 'osud' : nick(k));
  if (tot) out.push(`⚖️ Vina: ${Object.entries(bl).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${lbl(k)} ${Math.round(v / tot * 100)} %`).join(' · ')}`);
  const pig = gs.map(g => g.worst).filter(Boolean).sort((a, b) => (a.adj ?? a.score) - (b.adj ?? b.score))[0];
  if (pig) out.push(`🐷 Prase: ${pig.nick || pig.name} (${pig.champion}) ${pig.k}/${pig.d}/${pig.a}`);
  if (scope === 'game' && gs[0].verdict) out.push(`🔎 ${gs[0].verdict.title}`);
  return out.join('\n');
}
function openReport2(scope = 'week', gameId) {
  const f = window.tcData?.(); if (!f) return;
  const games = f.games.filter(g => !g.remake);
  let st = { tab: 'discord', scope: gameId ? 'game' : scope, game: gameId || games.find(g => !g.win)?.gameId || games[0]?.gameId, target: null, lang: 'cs', angry: false, limit: +(localStorage.getItem('tc-replim') || 150) };
  const M = $('modal'); $('modalTitle').textContent = '📋 REPORTY'; M.classList.add('open');
  const draw = () => {
    const g = f.games.find(x => x.gameId === st.game);
    const others = (g?.others || []).filter(o => !o.duo);
    if (g && (!st.target || !others.some(o => o.name === st.target))) st.target = pickTarget(g)?.name;
    const o = others.find(x => x.name === st.target);
    const dk = g && o ? g.gameId + '|' + o.name : null, deaths = dk ? deathCache[dk] : null;
    if (st.tab !== 'discord' && g && o && !deaths) deathDetails(g, o).then(draw).catch(() => { deathCache[dk] = []; draw(); });
    const txt = st.tab === 'discord' ? genDiscord(f, st.scope, st.game) : !g || !o ? 'Vyber hru a hráče.' : !deaths ? 'Načítám časy smrtí z timeline…' : st.tab === 'ingame' ? genIngame(g, o, st.lang, st.angry, deaths, st.limit) : genTicket(g, o, st.lang, st.angry, deaths);
    const tabs = [['discord', '💬 Discord'], ['ingame', '🚨 Do reportu ve hře'], ['ticket', '🎫 Ticket na Riot']];
    const gameSel = `<select id="rgGame">${games.slice(0, 40).map(x => `<option value="${esc(x.gameId)}" ${x.gameId === st.game ? 'selected' : ''}>${x.win ? 'W' : 'L'} · ${fmtDate(x.gameCreation)} · ${esc(x.players.map(p => p.champion).join('+'))}</option>`).join('')}</select>`;
    $('modalBody').innerHTML = `<div class="rep">
      <div class="filters" style="margin:0 0 8px">${tabs.map(([k, n]) => `<button class="btn small" aria-pressed="${st.tab === k}" data-rt="${k}">${n}</button>`).join('')}</div>
      <div class="repform">
        ${st.tab === 'discord' ? `<label>Období <select id="rgScope">${[['game', 'Vybraná hra'], ['last', 'Poslední hra'], ['today', 'Dnešek'], ['week', '7 dní'], ['all', 'Všechno']].map(([k, n]) => `<option value="${k}" ${st.scope === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
        ${st.tab !== 'discord' || st.scope === 'game' ? `<label>Hra ${gameSel}</label>` : ''}
        ${st.tab !== 'discord' ? `<label>Hráč <select id="rgTarget">${others.map(x => `<option value="${esc(x.name)}" ${x.name === st.target ? 'selected' : ''}>${x.mine ? '🟢' : '🔴'} ${esc(x.champion)} · ${esc(x.name)} · ${x.k}/${x.d}/${x.a}</option>`).join('')}</select></label>
        <label>Jazyk <select id="rgLang"><option value="cs" ${st.lang === 'cs' ? 'selected' : ''}>Čeština</option><option value="en" ${st.lang === 'en' ? 'selected' : ''}>English</option></select></label>
        ${st.tab === 'ingame' ? `<label>Max. délka <select id="rgLim">${[100, 150, 200, 300].map(n => `<option value="${n}" ${st.limit === n ? 'selected' : ''}>${n} znaků</option>`).join('')}</select></label>` : ''}
        <label>Tón <select id="rgTone"><option value="0" ${!st.angry ? 'selected' : ''}>Věcný</option><option value="1" ${st.angry ? 'selected' : ''}>Naštvaný 😤</option></select></label>` : ''}
      </div>
      <textarea id="repText" readonly style="height:${st.tab === 'ticket' ? 230 : st.tab === 'ingame' ? 70 : 120}px">${esc(txt)}</textarea>
      <div class="gactions"><button class="btn" id="repCopy">📋 KOPÍROVAT</button>${st.tab === 'ticket' ? '<a class="btn pink" target="_blank" rel="noopener" href="https://support-leagueoflegends.riotgames.com/hc/cs/requests/new">🎫 OTEVŘÍT RIOT SUPPORT</a>' : ''}<span class="muted small">${txt.length} znaků${st.tab === 'ingame' ? ` / ${st.limit} · když se to nevejde, zmenši max. délku` : ''}</span></div>
      ${st.tab !== 'discord' ? '<p class="muted small">Text je jen ze statistik hry. Chat ani úmysl tracker nevidí, tak nic nepřidávej, co se nestalo. Report s urážkami nebo vymyšlenými věcmi umí zabanovat i tebe.</p>' : ''}
    </div>`;
    $('modalBody').querySelectorAll('[data-rt]').forEach(b => (b.onclick = () => { st.tab = b.dataset.rt; draw(); }));
    const on = (id, fn) => { const el = $(id); if (el) el.onchange = () => { fn(el.value); draw(); }; };
    on('rgScope', v => (st.scope = v)); on('rgGame', v => { st.game = v; st.target = null; }); on('rgTarget', v => (st.target = v)); on('rgLang', v => (st.lang = v)); on('rgTone', v => (st.angry = v === '1')); on('rgLim', v => { st.limit = +v; try { localStorage.setItem('tc-replim', v); } catch {} });
    $('repCopy').onclick = async () => { try { await navigator.clipboard.writeText($('repText').value); $('repCopy').textContent = '✅ ZKOPÍROVÁNO'; } catch { $('repText').select(); document.execCommand('copy'); } };
  };
  draw();
}


// ---------------------------------------------------------------- ŠACHOVÝ KOUTEK: souhrn coach rozborů přes všechny hry
let chessSig = '';
const spark = (xs, col) => { if (xs.length < 2) return ''; const W = 220, H = 44, mn = Math.min(...xs) - 3, mx = Math.max(...xs) + 3; return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${xs.map((v, i) => `${(i / (xs.length - 1)) * W},${H - ((v - mn) / (mx - mn)) * H}`).join(' ')}" fill="none" stroke="${col}" stroke-width="3"/></svg>`; };
const kindTitle = t => String(t).replace(/\(.*?\)/g, '').replace(/\d+[:.]?\d*\s*%?/g, '').replace(/\s+/g, ' ').trim();
export function renderChess() {
  const el = $('chess'), d = window.tcData?.(); if (!el || !d) return;
  const games = (d.games || []).filter(g => g.story?.coach && !g.remake);
  const sig = games.length + ':' + games.map(g => g.players.map(p => p.score).join(',')).join('|');
  if (sig === chessSig) return; chessSig = sig;
  if (!games.length) { el.innerHTML = '<div class="empty">Coach rozbory se teprve načítají z timeline… ♟️</div>'; return; }
  const names = (d.players || []).map(p => p.gameName);
  const jump = (g, txt, m, who) => `<a href="#" onclick="${m ? `jumpMove('${esc(g.gameId)}','${esc(who || '')}',${m.t})` : `jumpGame('${esc(g.gameId)}')`};return false" data-tip="${m ? 'Otevřít hru a skočit přímo na tenhle tah' : 'Otevřít rozbor hry'}">${txt}</a>`;
  const cards = names.map(n => {
    const rows = games.map(g => ({ g, c: g.story.coach.players.find(x => x.name === n), R: tcRating(g, n) })).filter(x => x.c);
    if (!rows.length) return '';
    const chron = [...rows].sort((a, b) => a.g.gameCreation - b.g.gameCreation);
    const avg = f => { const xs = rows.map(f).filter(x => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
    const acc = avg(x => x.c.accuracy), elo = avg(x => x.R?.elo), idx = avg(x => x.R?.idx);
    const own = rankIdx(d.players.find(p => p.gameName === n)?.solo);
    const tot = Object.fromEntries(Object.keys(GRADES).map(k => [k, rows.reduce((s, x) => s + (x.c.counts[k] || 0), 0)]));
    const all = rows.flatMap(x => x.c.moves.map(m => ({ ...m, g: x.g })));
    const brill = all.filter(m => m.kind === 'brilliant' || m.kind === 'great').sort((a, b) => GRADES[b.kind].score - GRADES[a.kind].score || b.g.gameCreation - a.g.gameCreation)[0];
    const blun = all.filter(m => m.kind === 'blunder' || m.kind === 'mistake').sort((a, b) => GRADES[a.kind].score - GRADES[b.kind].score || b.g.gameCreation - a.g.gameCreation)[0];
    const errs = {}; all.filter(m => GRADES[m.kind].score < 50).forEach(m => { const k = kindTitle(m.title); errs[k] = (errs[k] || 0) + 1; });
    const topErr = Object.entries(errs).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const best = [...rows].sort((a, b) => (b.R?.z ?? -9) - (a.R?.z ?? -9))[0], worst = [...rows].sort((a, b) => (a.R?.z ?? 9) - (b.R?.z ?? 9))[0];
    const vsOpp = rows.filter(x => x.c.opp), won = vsOpp.filter(x => x.c.accuracy > x.c.opp.accuracy + 3).length, lost = vsOpp.filter(x => x.c.opp.accuracy > x.c.accuracy + 3).length;
    const lane = avg(x => x.c.phase.lane), late = avg(x => x.c.phase.late);
    const winAcc = (w => { const xs = rows.filter(x => x.g.win === w).map(x => x.c.accuracy); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : '—'; });
    const cls = a => (a >= 85 ? 'a-hi' : a >= 70 ? 'a-mid' : a >= 50 ? 'a-low' : 'a-bad');
    const di = idx != null && own != null ? clampI(idx) - clampI(own) : null;
    return `<div class="chesscard">
      <div class="chesshead"><b>${esc(nick(n))}</b><span class="muted">${rows.length} her s rozborem</span></div>
      <div class="ratingrow"><div class="acc ${cls(acc)}" data-tip="Průměrná coach přesnost ze všech her"><small>PŘESNOST</small>${acc.toFixed(1)}</div>
        <div class="rating" data-tip="${esc('Průměr odhadů z jednotlivých her. ' + ratingTip({ tc: '∅', acc: '∅', base: own != null ? rankName(own) : 'lobby', lobbyTc: Math.round(tcMean(n)) }))}"><small>PRŮMĚRNĚ HRAJE JAKO</small><b>${idx != null ? esc(rankName(idx)) : '—'}</b><span>♟ ~${Math.round((elo || 1500) / 25) * 25} Elo${own != null ? ` na ${esc(rankName(own))}` : ''}${di != null ? ` · ${di > 0 ? '+' + di + ' div. nad' : di < 0 ? di + ' div. pod' : 'přesně na'} ranku ${esc(rankName(own))}` : ''}</span></div></div>
      <div class="sparkrow" data-tip="Přesnost v posledních hrách (zleva nejstarší)">${spark(chron.slice(-20).map(x => x.c.accuracy), '#81b64c')}<span>trend přesnosti</span></div>
      <div class="cnts">${Object.entries(GRADES).map(([k, v]) => `<div class="cnt" data-kind="${k}" data-who="${esc(n)}" data-tip="${esc(v.sym + ' ' + v.label + ': ' + GRADE_DESC[k] + '. Klikni a skočíš na poslední takový tah.')}">${badge(k)}<b>${tot[k]}</b><small>${(tot[k] / rows.length).toFixed(1)}/hra</small></div>`).join('')}</div>
      <div class="chessfacts">
        <div><span>🛣 Lajna vs. zbytek hry</span><b>${lane != null ? Math.round(lane) : '—'} / ${late != null ? Math.round(late) : '—'}</b></div>
        <div><span>🏆 Přesnost ve výhrách / prohrách</span><b>${winAcc(true)} / ${winAcc(false)}</b></div>
        <div><span>⚔️ Přehrál lane soupeře / prohrál</span><b>${won}× / ${lost}×</b></div>
        ${best?.R ? `<div><span>👑 Nejlepší hra</span><b>${jump(best.g, esc(best.c.champion + ' · ' + best.R.rank))}</b></div>` : ''}
        ${worst?.R && worst !== best ? `<div><span>🪦 Nejhorší hra</span><b>${jump(worst.g, esc(worst.c.champion + ' · ' + worst.R.rank))}</b></div>` : ''}
      </div>
      ${brill ? `<div class="chl good">${badge(brill.kind, brill)} <b>Tah týdne:</b> ${jump(brill.g, esc(brill.time + ' ' + brill.title), brill, n)} <span class="muted">(${esc(brill.g.players.find(p => p.name === n)?.champion || '')})</span><p>${esc(brill.comment)}</p></div>` : ''}
      ${blun ? `<div class="chl bad">${badge(blun.kind, blun)} <b>Hrubka týdne:</b> ${jump(blun.g, esc(blun.time + ' ' + blun.title), blun, n)}<p>${esc(blun.comment)}${blun.better ? ' 💡 ' + esc(blun.better) : ''}</p></div>` : ''}
      ${topErr.length ? `<div class="chl"><b>🔁 Opakované chyby:</b> ${topErr.map(([k, v]) => `${esc(k)} <b>${v}×</b>`).join(' · ')}</div>` : ''}
    </div>`;
  }).join('');
  const both = games.filter(g => g.together && names.every(n => g.story.coach.players.some(x => x.name === n)));
  let duel = '';
  if (both.length && names.length === 2) {
    const w = names.map(n => both.filter(g => { const [a, b] = names.map(m => g.story.coach.players.find(x => x.name === m).accuracy); return n === names[0] ? a > b : b > a; }).length);
    duel = `<div class="duel" data-tip="Ve společných hrách: kdo měl vyšší coach přesnost">♟ DUEL V DUO HRÁCH: <b>${esc(nick(names[0]))} ${w[0]}</b> : <b>${w[1]} ${esc(nick(names[1]))}</b> <span class="muted">(${both.length} her)</span></div>`;
  }
  const board = names.map(n => { const xs = games.map(g => g.story.coach.players.find(x => x.name === n)).filter(Boolean); return xs.length ? { n, acc: xs.reduce((a, b) => a + b.accuracy, 0) / xs.length } : null; }).filter(Boolean).sort((a, b) => b.acc - a.acc); window.__chessBoard = board;
  const faker = `<div class="fakerbox"><div class="fkgoat">🐐</div><div><h3>ŽEBŘÍČEK ŠACHOVÉHO KOUTKU</h3><ol>${fakerRow()}${board.map(b => `<li><b>${esc(nick(b.n))}</b> · přesnost ${b.acc.toFixed(1)} % · <span class="muted">${pickR(['pracuje na tom', 'Faker se o tobě nedozví', 'cesta je dlouhá', 'aspoň v top 3', 'Elo ∞ minus hodně'])}</span></li>`).join('')}</ol></div></div>`;
  el.innerHTML = duel + `<div class="chessgrid">${cards}</div>` + `<div class="chessrev"><h3 class="h4">📋 GAME REVIEW HRY <select id="chessGame">${games.map(g => `<option value="${esc(g.gameId)}"${g.gameId === chessPick ? ' selected' : ''}>${new Date(g.gameCreation).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })} ${new Date(g.gameCreation).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })} · ${g.win ? 'výhra' : 'prohra'} · ${esc(g.players.map(p => nick(p.name) + ' ' + p.champion).join(', '))}</option>`).join('')}</select></h3><div id="chessReview"></div></div>` + faker;
  const sel = $('chessGame'), draw = () => { chessPick = sel.value; const g = games.find(x => x.gameId === chessPick) || games[0]; $('chessReview').innerHTML = g ? coachHtml(g) : ''; window.tcTips?.($('chessReview')); };
  sel.onchange = draw; draw();
}
let chessPick = null;


// ---------------------------------------------------------------- graf lajny: gold / CS / XP proti lane soupeři minutu po minutě
function laneCurveHtml(r) {
  const c = r.curve; if (!c || c.length < 4 || !r.opp) return '';
  const gd = c.map(x => x[0] - x[1]), cd = c.map(x => x[2] - x[3]), xd = c.map(x => x[4] - x[5]);
  const W = 600, H = 120, n = c.length - 1, mx = Math.max(600, ...gd.map(Math.abs)) * 1.1, cmx = Math.max(12, ...cd.map(Math.abs)) * 1.1, xmx = Math.max(400, ...xd.map(Math.abs)) * 1.1;
  const X = i => (i / n) * W, line = (arr, m, col, w, dash) => `<polyline points="${arr.map((v, i) => `${X(i).toFixed(1)},${(H / 2 - (v / m) * (H / 2 - 6)).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;
  // zlom: minuta s největším propadem goldu za 2 minuty
  let br = null; for (let i = 2; i <= n; i++) { const d = gd[i] - gd[i - 2]; if (d <= -400 && (!br || d < br.d)) br = { i, d }; }
  let up = null; for (let i = 2; i <= n; i++) { const d = gd[i] - gd[i - 2]; if (d >= 400 && (!up || d > up.d)) up = { i, d }; }
  const mark = (m, col, txt) => (m ? `<line x1="${X(m.i)}" x2="${X(m.i)}" y1="0" y2="${H}" stroke="${col}" stroke-width="2" stroke-dasharray="3 3"/><text x="${Math.min(W - 90, X(m.i) + 4)}" y="14" fill="${col}" font-size="12">${txt}</text>` : '');
  const at = (arr, m) => (arr[Math.min(m, n)] ?? null), fmt = v => (v == null ? '—' : (v >= 0 ? '+' : '') + v);
  const lo = gd.reduce((m, v, i) => (v < gd[m] ? i : m), 0), hi = gd.reduce((m, v, i) => (v > gd[m] ? i : m), 0);
  const extra = gd[lo] <= -500 ? ` Nejhůř to bylo v <b>${lo}. minutě</b> (${gd[lo]} g)${gd[n] > gd[lo] + 400 ? `, pak jsi to stáhl na ${fmt(gd[n])}` : ''}.` : gd[hi] >= 500 ? ` Největší náskok v <b>${hi}. minutě</b> (+${gd[hi]} g).` : '';
  const verdict = (br && (!up || br.d < -up.d) ? `Lajna se zlomila v <b>${br.i - 2}.–${br.i}. minutě</b> (${br.d} g za 2 minuty). Najdi si ten moment v replayi.` : up ? `Nejvíc jsi lajnu rozjel v <b>${up.i - 2}.–${up.i}. minutě</b> (+${up.d} g za 2 minuty).` : 'Žádný prudký zlom, lajna se měnila postupně.') + extra;
  return `<div class="curvebox"><div class="evalhead"><b>🛣 LAJNA PROTI ${esc(String(r.opp.champion).toUpperCase())}</b><span class="muted"><i class="lg g"></i>gold <i class="lg c"></i>CS <i class="lg x"></i>XP · nad čárou vedeš</span></div>
    <svg class="evalg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><rect width="${W}" height="${H}" fill="#2b2926"/><rect y="0" width="${W}" height="${H / 2}" fill="#81b64c14"/>
    <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#888" stroke-dasharray="4 4"/>${[5, 10].filter(t => t < n).map(t => `<line x1="${X(t)}" x2="${X(t)}" y1="0" y2="${H}" stroke="#ffffff22"/><text x="${X(t) + 3}" y="${H - 4}" fill="#888" font-size="11">${t}'</text>`).join('')}
    ${line(xd, xmx, '#c9b6ff', 2, true)}${line(cd, cmx, '#5c8bb0', 2)}${line(gd, mx, '#f7c631', 3)}${mark(br, '#ff8a80', 'zlom')}${mark(up, '#9fe08a', 'rozjezd')}</svg>
    <div class="evalfoot"><span>10:00 gold <b>${fmt(at(gd, 10))}</b> · CS <b>${fmt(at(cd, 10))}</b> · XP <b>${fmt(at(xd, 10))}</b></span><span>${n}:00 gold <b>${fmt(gd[n])}</b> · CS <b>${fmt(cd[n])}</b></span></div><p class="curvev">${verdict}</p></div>`;
}

// ---------------------------------------------------------------- MOZKOVNA: profily championů, tilt-o-metr, týdenní souhrn
let brainTab = 'champs', brainSig = '';
const gameRows = (d, n) => (d.games || []).filter(g => !g.remake && g.players?.some(p => p.name === n)).map(g => ({ g, p: g.players.find(p => p.name === n), c: g.story?.coach?.players?.find(x => x.name === n), R: tcRating(g, n) }));
const isEarlyDeath = m => m.t < 600000 && /SMRT|DIVE|TURISTA|VÝMĚNA SE NEVYPLATILA|SHUTDOWN/.test(m.title) && GRADES[m.kind].score < 70;
function champProfiles(d) {
  const out = (d.players || []).map(pl => {
    const n = pl.gameName, rows = gameRows(d, n), by = {};
    rows.forEach(x => (by[x.p.champion] ||= []).push(x));
    const cards = Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([ch, xs]) => {
      const N = xs.length, w = xs.filter(x => x.g.win).length, avg = f => { const v = xs.map(f).filter(z => z != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
      const k = xs.reduce((s, x) => s + x.p.kills, 0), de = xs.reduce((s, x) => s + x.p.deaths, 0), as = xs.reduce((s, x) => s + x.p.assists, 0);
      const laneWon = xs.filter(x => (x.p.lane?.goldXpAdv ?? 0) > 0 || (x.p.laneTl?.gold14 ?? -1) >= 500).length;
      const idx = avg(x => x.R?.idx), acc = avg(x => x.c?.accuracy), tc = avg(x => x.p.score);
      const errs = {}; xs.forEach(x => (x.c?.moves || []).filter(m => GRADES[m.kind].score < 50).forEach(m => { const t = kindTitle(m.title); errs[t] = (errs[t] || 0) + 1; }));
      const err = Object.entries(errs).sort((a, b) => b[1] - a[1])[0];
      const mu = {}; xs.filter(x => x.p.opp).forEach(x => { const o = (mu[x.p.opp.champion] ||= { n: 0, lw: 0, w: 0, early: 0 }); o.n++; o.w += x.g.win ? 1 : 0; o.lw += (x.p.lane?.goldXpAdv ?? 0) > 0 ? 1 : 0; o.early += (x.c?.moves || []).some(isEarlyDeath) ? 1 : 0; });
      const bad = Object.entries(mu).filter(([, o]) => o.n >= 2 && o.lw / o.n < 0.5).sort((a, b) => a[1].lw / a[1].n - b[1].lw / b[1].n || b[1].n - a[1].n).slice(0, 3);
      const good = Object.entries(mu).filter(([, o]) => o.n >= 2 && o.lw / o.n >= 0.6).sort((a, b) => b[1].lw / b[1].n - a[1].lw / a[1].n).slice(0, 2);
      const muLine = ([c, o], kind) => `<div class="mu ${kind}">${kind === 'bad' ? '⚠️' : '✅'} proti <b>${esc(c)}</b>: lajna ${o.lw} z ${o.n}${o.early === o.n ? ', pokaždé smrt před 10:00' : o.early ? `, smrt před 10:00 v ${o.early} z ${o.n} her` : ''} · hry ${o.w}W ${o.n - o.w}L</div>`;
      return `<div class="pchamp"><div class="pch"><img src="${DD}/cdn/${ddv}/img/champion/${esc(ch)}.png" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><div><b>${esc(ch)}</b><span>${N} ${N === 1 ? 'hra' : N < 5 ? 'hry' : 'her'} · ${w}W ${N - w}L (${Math.round((w / N) * 100)} %)</span></div>${idx != null ? `<div class="prk" data-tip="Průměrný odhad ranku z TC a přesnosti">${esc(rankName(idx))}</div>` : ''}</div>
        <div class="pst"><span data-tip="Průměrné Cracker score">TC <b>${tc != null ? Math.round(tc) : '—'}</b></span><span data-tip="Průměrná coach přesnost">♟ <b>${acc != null ? acc.toFixed(0) : '—'}</b></span><span>KDA <b>${((k + as) / Math.max(1, de)).toFixed(2)}</b></span><span data-tip="Lajna vyhraná podle Riotu (gold + XP ve 14:00)">lajna <b>${laneWon}/${N}</b></span></div>
        ${err ? `<div class="mu">🔁 nejčastější chyba: <b>${esc(err[0])}</b> (${err[1]}×)</div>` : ''}${bad.map(m => muLine(m, 'bad')).join('')}${good.map(m => muLine(m, 'good')).join('')}</div>`;
    }).join('');
    return `<div class="pcol"><h3>${esc(nick(n))}</h3>${cards || '<p class="muted">Zatím žádné hry.</p>'}</div>`;
  });
  return `<div class="pgrid2">${out.join('')}</div><p class="muted small">Počítá se z načtených ranked her. Matchupy se ukážou, když proti stejnému championovi hraješ aspoň 2×.</p>`;
}
function tiltData(d, n) {
  const rows = gameRows(d, n).filter(x => x.R).sort((a, b) => a.g.gameCreation - b.g.gameCreation);
  let streak = 0, sess = 0, last = 0;
  for (const x of rows) {
    if (x.g.gameCreation - last > 2 * 3600e3) sess = 0;
    x.lossesBefore = streak; x.nInSession = ++sess; last = x.g.gameCreation + x.g.gameDuration * 1000;
    streak = x.g.win ? 0 : streak + 1;
  }
  const grp = f => { const m = {}; rows.forEach(x => { const k = f(x); if (k != null) (m[k] ||= []).push(x); }); return m; };
  const stat = xs => (xs?.length ? { n: xs.length, idx: xs.reduce((s, x) => s + x.R.idx, 0) / xs.length, z: xs.reduce((s, x) => s + x.R.z, 0) / xs.length, wr: Math.round((xs.filter(x => x.g.win).length / xs.length) * 100) } : null);
  const byL = grp(x => (x.lossesBefore >= 2 ? '2+' : String(x.lossesBefore))), byS = grp(x => (x.nInSession >= 5 ? '5+' : x.nInSession >= 3 ? '3–4' : '1–2'));
  const byH = grp(x => { const h = new Date(x.g.gameCreation).getHours(); return h < 5 ? 'noc' : h < 12 ? 'ráno' : h < 18 ? 'odpoledne' : 'večer'; });
  const now = Date.now(), lastG = rows[rows.length - 1];
  const live = lastG && now - (lastG.g.gameCreation + lastG.g.gameDuration * 1000) < 2 * 3600e3 ? { streak, sess: lastG.nInSession } : null;
  return { rows, L: ['0', '1', '2+'].map(k => [k, stat(byL[k])]), S: ['1–2', '3–4', '5+'].map(k => [k, stat(byS[k])]), H: ['ráno', 'odpoledne', 'večer', 'noc'].map(k => [k, stat(byH[k])]), live };
}
function tiltHtml(d) {
  return `<div class="pgrid2">${(d.players || []).map(pl => {
    const n = pl.gameName, T = tiltData(d, n); if (T.rows.length < 3) return `<div class="pcol"><h3>${esc(nick(n))}</h3><p class="muted">Málo her na tilt-o-metr.</p></div>`;
    const base = T.L[0][1];
    const bar = ([k, s], lbl) => { if (!s) return `<div class="tb"><span>${lbl(k)}</span><i></i><b class="muted">—</b></div>`; const div = base ? Math.round((s.idx - base.idx) * 10) / 10 : 0, w = Math.max(4, Math.min(100, 50 + s.z * 25)); return `<div class="tb" data-tip="${s.n} ${s.n === 1 ? 'hra' : s.n < 5 ? 'hry' : 'her'} · winrate ${s.wr} %"><span>${lbl(k)}</span><i><u style="width:${w}%;background:${s.z >= 0 ? '#81b64c' : s.z > -0.5 ? '#f7c631' : '#ca3431'}"></u></i><b>${esc(rankName(s.idx))}</b><small>${s.n} ${s.n === 1 ? 'hra' : s.n < 5 ? 'hry' : 'her'} · ${s.wr} % WR</small></div>`; };
    const l2 = T.L[2][1], drop = base && l2 ? Math.round((base.idx - l2.idx) * 10) / 10 : null;
    const s5 = T.S[2][1], s1 = T.S[0][1], dropS = s1 && s5 ? Math.round((s1.idx - s5.idx) * 10) / 10 : null;
    const tips = [];
    if (drop != null && l2.n >= 2) tips.push(drop >= 1 ? `Po 2+ prohrách v řadě hraješ asi o <b>${drop.toFixed(1)} divize hůř</b> (${esc(rankName(l2.idx))} místo ${esc(rankName(base.idx))}). Po druhé prohře je čas jít spát.` : drop <= -1 ? 'Prohry v řadě tě nerozhodí, spíš se vyhecuješ. Respekt.' : 'Po prohrách v řadě hraješ zhruba stejně. Tilt tě moc nebere.');
    if (dropS != null && s5.n >= 2) tips.push(dropS >= 1 ? `Od 5. hry v jednom sezení jsi o <b>${dropS.toFixed(1)} divize horší</b>. Maraton se nevyplácí.` : 'Ani dlouhé sezení tě výrazně nezhorší.');
    const bestH = T.H.filter(([, s]) => s && s.n >= 2).sort((a, b) => b[1].z - a[1].z)[0];
    if (bestH) tips.push(`Nejlíp hraješ <b>${bestH[0]}</b> (${esc(rankName(bestH[1].idx))}).`);
    let alert = '';
    if (T.live) { const bad = T.live.streak >= 2 || T.live.sess >= 5; alert = `<div class="tilt ${bad ? 'bad' : 'ok'}">${bad ? '🚨 TILT ALERT' : '🟢 V POHODĚ'}: právě ${T.live.streak ? `${T.live.streak} ${T.live.streak === 1 ? 'prohra' : 'prohry'} v řadě` : 'žádná prohra v řadě'}, ${T.live.sess}. hra v sezení.${bad ? ' Vypni to a jdi spát. LP zítra nikam neutečou, ty ano.' : ''}</div>`; }
    return `<div class="pcol"><h3>${esc(nick(n))}</h3>${alert}
      <h5>Po kolika prohrách v řadě</h5>${T.L.map(x => bar(x, k => (k === '0' ? 'po výhře' : k === '1' ? 'po 1 prohře' : 'po 2+ prohrách'))).join('')}
      <h5>Kolikátá hra v sezení</h5>${T.S.map(x => bar(x, k => k + '. hra')).join('')}
      <h5>Denní doba</h5>${T.H.map(x => bar(x, k => k)).join('')}
      ${tips.map(t => `<p class="tt">🧠 ${t}</p>`).join('')}</div>`;
  }).join('')}</div><p class="muted small">Výkon = odhad ranku z TC a přesnosti v každé hře. Sezení končí, když mezi hrami uběhnou víc než 2 hodiny.</p>`;
}
let weekOff = 0;
function weekRange(off) { const now = new Date(), day = (now.getDay() + 6) % 7, mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day - off * 7); return [mon.getTime(), mon.getTime() + 7 * 864e5]; }
function weeklyText(d, off) {
  const [a, b] = weekRange(off), gs = (d.games || []).filter(g => !g.remake && g.gameCreation >= a && g.gameCreation < b);
  const fmtD = t => new Date(t).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' });
  const L = [`🎪 **TrackerCracker – týden ${fmtD(a)}–${fmtD(b - 864e5)}**`];
  if (!gs.length) return L.concat('', 'Tenhle týden žádný ranked. Buď jste šli ven, nebo vám spadl internet.').join('\n');
  for (const pl of d.players || []) {
    const n = pl.gameName, mine = gs.filter(g => g.players.some(p => p.name === n)); if (!mine.length) continue;
    const w = mine.filter(g => g.win).length, lp = mine.map(g => d.lpMap?.[g.gameId]).filter(v => v !== undefined), lps = lp.reduce((s, v) => s + v, 0);
    const R = mine.map(g => tcRating(g, n)).filter(Boolean), idx = R.length ? R.reduce((s, r) => s + r.idx, 0) / R.length : null;
    const ch = {}; mine.forEach(g => { const c = g.players.find(p => p.name === n).champion; ch[c] = (ch[c] || 0) + 1; });
    L.push(`**${nick(n)}**: ${mine.length} ${mine.length === 1 ? 'hra' : mine.length < 5 ? 'hry' : 'her'}, ${w}W ${mine.length - w}L${lp.length ? `, LP ${lps >= 0 ? '+' : ''}${lps}` : ''}${idx != null ? `, hrál jako **${rankName(idx)}**` : ''} · ${Object.entries(ch).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([c, k]) => `${c} ×${k}`).join(', ')}`);
  }
  const all = gs.flatMap(g => g.players.map(p => ({ g, p, c: g.story?.coach?.players?.find(x => x.name === p.name) })));
  const pw = gs.map(g => g.worst && { g, w: g.worst }).filter(Boolean).sort((x, y) => (x.w.adj ?? x.w.score) - (y.w.adj ?? y.w.score) || y.w.d - x.w.d)[0];
  if (pw) L.push('', `🐷 **Prase týdne:** ${pw.w.nick || nick(pw.w.name)}${pw.w.rel === 'duo' ? '' : ' (random)'} na ${pw.w.champion}, ${pw.w.k}/${pw.w.d}/${pw.w.a}, Cracker score ${pw.w.score}${pw.w.blame ? `, vina ${pw.w.blame} %` : ''} (${pw.g.win ? 'výhra, ale stejně' : 'prohra'})`);
  const mv = all.flatMap(x => (x.c?.moves || []).map(m => ({ ...m, x })));
  const top = mv.filter(m => m.kind === 'brilliant' || m.kind === 'great').sort((p, q) => GRADES[q.kind].score - GRADES[p.kind].score)[0];
  const bl = mv.filter(m => m.kind === 'blunder').sort((p, q) => q.x.g.gameCreation - p.x.g.gameCreation)[0];
  if (top) L.push(`✨ **Tah týdne:** ${nick(top.x.p.name)} (${top.x.p.champion}) ${top.time} ${top.title} ${GRADES[top.kind].sym}`);
  if (bl) L.push(`💀 **Hrubka týdne:** ${nick(bl.x.p.name)} (${bl.x.p.champion}) ${bl.time} ${bl.title} ??`);
  const both = gs.filter(g => g.together && g.story?.coach?.players?.length === 2);
  if (both.length && d.players?.length === 2) { const [p1, p2] = d.players.map(p => p.gameName); const w1 = both.filter(g => { const c = g.story.coach.players; return (c.find(x => x.name === p1)?.accuracy || 0) > (c.find(x => x.name === p2)?.accuracy || 0); }).length; L.push(`♟ **Duel v přesnosti:** ${nick(p1)} ${w1} : ${both.length - w1} ${nick(p2)}`); }
  const errs = {}; mv.filter(m => GRADES[m.kind].score < 50).forEach(m => { const t = kindTitle(m.title); errs[t] = (errs[t] || 0) + 1; });
  const e = Object.entries(errs).sort((x, y) => y[1] - x[1])[0]; if (e) L.push(`🔁 **Chyba týdne:** ${e[0]} (${e[1]}×)`);
  const ff = gs.filter(g => g.tags?.some(t => /FF15|FF20/.test(t))).length; if (ff) L.push(`🏳️ Vzdáno: ${ff}×`);
  L.push('', '<https://trackercracker.hostingsurge.app>');
  return L.join('\n');
}
export function renderBrain(force) {
  const el = $('brain'), d = window.tcData?.(); if (!el || !d) return;
  const sig = brainTab + ':' + weekOff + ':' + (d.games || []).length + ':' + (d.games || []).filter(g => g.story?.coach).length;
  if (!force && sig === brainSig) return; brainSig = sig;
  const tabs = [['champs', '🎭 PROFILY CHAMPIONŮ'], ['tilt', '🌡 TILT-O-METR'], ['week', '📰 TÝDENNÍ SOUHRN']];
  let body = '';
  if (brainTab === 'champs') body = champProfiles(d);
  else if (brainTab === 'tilt') body = tiltHtml(d);
  else { const txt = weeklyText(d, weekOff); body = `<div class="filters"><button class="btn small" aria-pressed="${weekOff === 0}" data-wk="0">TENHLE TÝDEN</button><button class="btn small" aria-pressed="${weekOff === 1}" data-wk="1">MINULÝ TÝDEN</button><button class="btn small pink" id="wkCopy">📋 ZKOPÍROVAT NA DISCORD</button></div><textarea id="wkText" class="wktext" readonly>${esc(txt)}</textarea><p class="muted small">Souhrn se skládá sám z her v daném týdnu (pondělí–neděle). Stačí zkopírovat a vložit do Discordu, formátování (tučné písmo) se tam převede samo.</p>`; }
  el.innerHTML = `<div class="filters">${tabs.map(([k, t]) => `<button class="btn small" aria-pressed="${brainTab === k}" data-bt="${k}">${t}</button>`).join('')}</div>${body}`;
  el.querySelectorAll('[data-bt]').forEach(b => (b.onclick = () => { brainTab = b.dataset.bt; renderBrain(true); }));
  el.querySelectorAll('[data-wk]').forEach(b => (b.onclick = () => { weekOff = +b.dataset.wk; renderBrain(true); }));
  const cp = $('wkCopy'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText($('wkText').value); cp.textContent = '✅ ZKOPÍROVÁNO'; } catch { $('wkText').select(); document.execCommand('copy'); cp.textContent = '✅ ZKOPÍROVÁNO'; } };
}

// ---------------------------------------------------------------- karta ke sdílení (PNG)
async function shareCard(gameId, name) {
  const d = window.tcData?.(), g = d?.games?.find(x => x.gameId === gameId); if (!g) return;
  const p = g.players.find(x => x.name === name), c = g.story?.coach?.players?.find(x => x.name === name), R = tcRating(g, name); if (!p) return;
  try { await document.fonts.ready; } catch {}
  const img0 = await new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = `${DD}/cdn/img/champion/splash/${p.champion}_0.jpg`; });
  const draw = img => {
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  x.fillStyle = '#1a1110'; x.fillRect(0, 0, W, H);
  if (img) { const s = Math.max(W / img.width, H / img.height); x.globalAlpha = 0.45; x.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s); x.globalAlpha = 1; }
  const gr = x.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#1a1110f2'); gr.addColorStop(0.65, '#1a1110cc'); gr.addColorStop(1, '#1a111044'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  x.fillStyle = g.win ? '#22a447' : '#e8262b'; x.fillRect(0, 0, 18, H);
  const T = (t, px, y, size, col, font = 'Bangers') => { x.font = `${size}px "${font}", Impact, sans-serif`; x.fillStyle = col; x.fillText(t, px, y); };
  T('TRACKERCRACKER', 60, 70, 34, '#ffcc00', 'Luckiest Guy');
  T(`${nick(p.name)} · ${p.champion}`, 60, 150, 76, '#fff');
  T(`${g.win ? 'VÝHRA' : 'PROHRA'} · ${p.kills}/${p.deaths}/${p.assists} · ${Math.round(g.gameDuration / 60)} min · TC ${p.score} (${p.grade})`, 60, 205, 36, g.win ? '#9fe08a' : '#ff8a80');
  if (R) { T('HRÁL JAKO', 60, 290, 30, '#aaa'); T(R.rank.toUpperCase(), 60, 370, 92, '#ffcc00', 'Luckiest Guy'); T(`♟ ~${R.elo} Elo na ${R.base} · ${deltaTxt(R)}`, 60, 415, 30, '#ddd', 'Patrick Hand'); }
  if (c) {
    T(`PŘESNOST ${c.accuracy} %`, 60, 480, 40, '#81b64c');
    const worst = [...c.moves].sort((a, b) => GRADES[a.kind].score - GRADES[b.kind].score)[0], best = c.bestMove;
    if (best && GRADES[best.kind].score >= 85) T(`${GRADES[best.kind].sym} ${best.time} ${best.title}`.slice(0, 60), 60, 530, 30, '#5fd3cd', 'Patrick Hand');
    if (worst && GRADES[worst.kind].score < 60) T(`${GRADES[worst.kind].sym} ${worst.time} ${worst.title}`.slice(0, 60), 60, 572, 30, '#ff8a80', 'Patrick Hand');
  }
  T('trackercracker.hostingsurge.app', W - 420, H - 24, 26, '#888', 'Patrick Hand');
  try { return cv.toDataURL('image/png'); } catch { return null; }
  };
  const url = draw(img0) || draw(null);
  const M = $('modal'); $('modalTitle').textContent = '🖼 KARTA KE SDÍLENÍ'; M.classList.add('open');
  if (!url) { $('modalBody').innerHTML = '<p>Obrázek se nepodařilo vyrobit (prohlížeč zablokoval splash art). Zkus to znovu.</p>'; return; }
  $('modalBody').innerHTML = `<div class="sharecard"><img src="${url}" alt="karta"><div class="filters" style="margin-top:12px"><a class="btn" download="trackercracker-${esc(nick(p.name))}-${esc(p.champion)}.png" href="${url}">⬇ STÁHNOUT PNG</a><button class="btn pink" id="cardCopy">📋 ZKOPÍROVAT OBRÁZEK</button></div><p class="muted small">Zkopírovaný obrázek vložíš rovnou do Discordu nebo Messengeru (Ctrl+V).</p></div>`;
  $('cardCopy').onclick = async () => { try { const blob = await (await fetch(url)).blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); $('cardCopy').textContent = '✅ ZKOPÍROVÁNO'; } catch { $('cardCopy').textContent = '❌ PROHLÍŽEČ NEDOVOLIL, STÁHNI PNG'; } };
}
window.tcCard = shareCard;

// ---------------------------------------------------------------- mobilní navigace: spodní lišta + vysouvací menu
function initMobileNav() {
  const nav = $('nav'); if (!nav || $('mnav')) return;
  const split = a => { const [ic, ...t] = a.textContent.trim().split(' '); return { href: a.getAttribute('href'), ic, t: t.join(' '), page: a.dataset.page }; };
  const pageLinks = [...nav.querySelectorAll('a[data-page]')].map(split);
  const pg = document.body.dataset.page || 'prehled';
  const secLinks = [...document.querySelectorAll(`section.sec[data-pg="${pg}"]`)].filter(x => x.id !== 'livesec').map(x => { const h2 = x.querySelector('h2'); const ic = h2?.querySelector('.num')?.textContent.trim() || '•'; return { href: '#' + x.id, ic: /\d/.test(ic) ? '📌' : ic, t: (h2?.textContent || x.id).replace(ic, '').trim() }; });
  const links = [...pageLinks, ...secLinks];
  const main = pageLinks.filter(l => l.page !== 'buildy');
  const bar = document.createElement('nav'); bar.id = 'mnav';
  bar.innerHTML = main.map(l => `<a href="${l.href}"${l.page === pg ? ' class="on"' : ''}><i>${l.ic}</i><span>${esc(l.t)}</span></a>`).join('') + '<button type="button" id="mnavMore"><i>☰</i><span>Víc</span></button>';
  const sheet = document.createElement('div'); sheet.id = 'msheet';
  sheet.innerHTML = `<div class="mback"></div><div class="mpanel"><div class="mgrab"></div><div class="mtitle">KAM V MANÉŽI?</div>
    <div class="mgrid">${pageLinks.map(l => `<a href="${l.href}"${l.page === pg ? ' class="on"' : ''}><i>${l.ic}</i><span>${esc(l.t)}</span></a>`).join('')}</div>
    ${secLinks.length > 1 ? `<div class="mtitle" style="font-size:18px;margin-top:12px">NA TÉHLE STRÁNCE</div><div class="mgrid">${secLinks.map(l => `<a href="${l.href}"><i>${l.ic}</i><span>${esc(l.t)}</span></a>`).join('')}</div>` : ''}
    <div class="mact"><button type="button" class="btn small" data-m="reportBtn">📋 REPORT</button><button type="button" class="btn small pink" data-m="randomLoss">🎲 NÁHODNÁ PROHRA</button><button type="button" class="btn small" data-m="top">⬆ NAHORU</button></div></div>`;
  document.body.append(bar, sheet);
  const open = v => { sheet.classList.toggle('open', v); document.documentElement.classList.toggle('mlock', v); };
  $('mnavMore').onclick = () => open(!sheet.classList.contains('open'));
  sheet.querySelector('.mback').onclick = () => open(false);
  sheet.querySelectorAll('a').forEach(a => a.addEventListener('click', () => open(false)));
  sheet.querySelectorAll('[data-m]').forEach(b => (b.onclick = () => { open(false); b.dataset.m === 'top' ? scrollTo({ top: 0, behavior: 'smooth' }) : $(b.dataset.m)?.click(); }));
  let y0 = null; sheet.querySelector('.mpanel').addEventListener('touchstart', e => (y0 = e.touches[0].clientY), { passive: true });
  sheet.querySelector('.mpanel').addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 70) open(false); y0 = null; }, { passive: true });
  // zvýraznění sekce, kde právě jsi
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const h = '#' + e.target.id;
    document.querySelectorAll('#msheet a[href^="#"]').forEach(a => a.classList.toggle('on', a.getAttribute('href') === h)); }), { rootMargin: '-40% 0px -55% 0px' });
  secLinks.forEach(l => { const s = document.querySelector(l.href); if (s) io.observe(s); });
  sheet.querySelectorAll('a').forEach(a => a.dataset.page === undefined && pageLinks.some(p => p.href === a.getAttribute('href')) && a.classList.toggle('on', pageLinks.find(p => p.href === a.getAttribute('href')).page === pg));
  // lišta se schová při scrollu dolů, ukáže při scrollu nahoru
  let last = scrollY; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - last) > 12) { bar.classList.toggle('hide', y > last && y > 300 && !sheet.classList.contains('open')); last = y; } }, { passive: true });
}

// ---------------------------------------------------------------- NAŠE CESTA: ranky po sezónách (z op.gg) + tracker LP
// Data minulých sezón nejsou v Riot API, jsou opsaná z op.gg (Solo/Duo, konec sezóny). Doplnit lze sem.
const JOURNEY = {
  // [sezóna, tier, divize, LP na konci sezóny, peak (null = op.gg ho pro minulé sezóny neukazuje)]
  Majmi: { src: 'op.gg, 4. 12. 2026', peakNow: ['DIAMOND', 'III', 56], seasons: [['S2023 split 2', 'GOLD', 'IV', 73, null], ['S2024 split 1', 'SILVER', 'III', 75, null], ['S2024 split 2', 'SILVER', 'III', 78, null], ['S2024 split 3', 'GOLD', 'III', 50, null], ['S2025', 'EMERALD', 'IV', 0, null]] },
  Kruci: { src: 'op.gg, 4. 12. 2026', peakNow: ['DIAMOND', 'III', 48], seasons: [['S2023 split 2', 'GOLD', 'IV', 0, null], ['S2024 split 1', 'PLATINUM', 'IV', 64, null], ['S2024 split 2', 'PLATINUM', 'III', 62, null], ['S2024 split 3', 'GOLD', 'II', 83, null], ['S2025', 'EMERALD', 'IV', 0, null]] }
};
function journeyHtml() {
  const d = window.tcData?.(); if (!d) return '';
  const TT = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER'];
  const ix = (t, r, lp) => TT.indexOf(t) * 4 + (t === 'MASTER' ? 0 : ['IV', 'III', 'II', 'I'].indexOf(r)) + (lp || 0) / 100;
  const col = { IRON: '#6b6b6b', BRONZE: '#a0623a', SILVER: '#9aa4ad', GOLD: '#e0a91b', PLATINUM: '#2fb39b', EMERALD: '#22a447', DIAMOND: '#5b7cfa', MASTER: '#a64bd6' };
  return `<div class="journey"><h4 class="h4">🗺 NAŠE CESTA (všechny sezóny)</h4><div class="jgrid">${(d.players || []).map(p => {
    const J = JOURNEY[p.gameName] || { seasons: [] };
    const pk = a => (a ? { t: a[0], r: a[1], lp: a[2], i: ix(a[0], a[1], a[2]) } : null);
    const pts = J.seasons.map(([s, t, r, lp, peak]) => ({ s, t, r, lp, i: ix(t, r, lp), peak: pk(peak) }));
    if (p.solo) {
      // peak letošní sezóny: op.gg „top tier“ nebo nejvyšší LP, které zapsal tracker (co je víc)
      const TS = Date.UTC(2026, 0, 8), log = (p.lp || []).filter(x => x.t >= TS && TT.includes(x.tier)).map(x => ({ t: x.tier, r: x.rank, lp: x.lp, i: ix(x.tier, x.rank, x.lp) }));
      let peak = pk(J.peakNow); for (const x of log) if (!peak || x.i > peak.i) peak = x;
      const cur = { s: 'teď (S2026)', t: p.solo.tier, r: p.solo.rank, lp: p.solo.leaguePoints, i: ix(p.solo.tier, p.solo.rank, p.solo.leaguePoints), now: true };
      if (!peak || peak.i < cur.i) peak = { ...cur }; cur.peak = peak; pts.push(cur);
    }
    if (!pts.length) return '';
    const allI = pts.flatMap(x => [x.i, x.peak?.i].filter(v => v != null)), W = 520, H = 170, mn = Math.max(0, Math.floor(Math.min(...allI) / 4) * 4), mx = Math.min(32, Math.ceil((Math.max(...allI) + 0.01) / 4) * 4);
    const X = i => 30 + (pts.length === 1 ? W / 2 : (i / (pts.length - 1)) * (W - 60)), Y = v => H - 22 - ((v - mn) / Math.max(1, mx - mn)) * (H - 44);
    const bands = []; for (let t = mn; t < mx; t += 4) bands.push(`<rect x="0" y="${Y(t + 4)}" width="${W}" height="${Y(t) - Y(t + 4)}" fill="${col[TT[t / 4]]}22"/><text x="4" y="${Y(t + 4) + 14}" font-size="12" fill="${col[TT[t / 4]]}">${TT[t / 4]}</text>`);
    const best = pts.map(x => (x.peak && x.peak.i > x.i ? { ...x.peak, s: x.s } : x)).reduce((a, b) => (b.i > a.i ? b : a)), first = pts[0], jump = Math.round((pts[pts.length - 1].i - first.i) * 10) / 10;
    return `<div class="jcard"><h3>${esc(nick(p.gameName))}</h3>
      <svg viewBox="0 0 ${W} ${H}" class="jsvg">${bands.join('')}<polyline points="${pts.map((x, i) => `${X(i)},${Y(x.i)}`).join(' ')}" fill="none" stroke="#1a1110" stroke-width="3"/>
      ${pts.map((x, i) => (x.peak && x.peak.i > x.i + 0.05 ? `<line x1="${X(i)}" x2="${X(i)}" y1="${Y(x.i)}" y2="${Y(x.peak.i)}" stroke="#1a1110" stroke-dasharray="3 3"/><path d="M${X(i)} ${Y(x.peak.i) - 9} l7 9 -7 9 -7 -9z" fill="${col[x.peak.t] || '#888'}" stroke="#1a1110" stroke-width="2" data-tip="${esc('Peak ' + x.s + ': ' + x.peak.t + ' ' + (x.peak.r || '') + ' ' + x.peak.lp + ' LP')}"/>` : '')).join('')}${pts.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.i)}" r="${x.now ? 8 : 6}" fill="${col[x.t] || '#888'}" stroke="#1a1110" stroke-width="2" data-tip="${esc((x.now ? 'Teď: ' : 'Konec ' + x.s + ': ') + x.t + ' ' + (x.r || '') + ' ' + x.lp + ' LP')}"/><text x="${X(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#6b5a4e">${esc(x.s.replace('split ', 'S').replace('teď (S2026)', 'teď'))}</text>`).join('')}</svg>
      <p class="small">${pts.length > 1 ? `Od ${esc(first.s)} (${first.t[0] + first.t.slice(1).toLowerCase()} ${first.r}) ${esc(nick(p.gameName))} ${jump >= 0 ? 'vyšplhal' : 'spadl'} o <b>${Math.abs(jump).toFixed(1)} divizí</b>. Nejvýš: <b>${best.t[0] + best.t.slice(1).toLowerCase()} ${best.r} ${best.lp} LP</b> (${esc(best.s)}). ● = konec sezóny, ◆ = peak.` : ''}${J.src ? ` <span class="muted">Zdroj: ${esc(J.src)}. Peaky minulých sezón op.gg neukazuje, letošní peak je z op.gg a z LP, které zapsal tracker.</span>` : ' <span class="muted">Minulé sezóny se mi z op.gg pro tenhle účet stáhnout nepodařilo. Pošli mi je a doplním.</span>'}</p></div>`;
  }).join('')}</div></div>`;
}
let journeySig = '';
function renderJourney() {
  const sec = $('lpsec'), d = window.tcData?.(); if (!sec || !d?.players) return;
  const sig = d.players.map(p => p.solo ? p.solo.tier + p.solo.rank + p.solo.leaguePoints : '').join('|');
  let el = $('journey'); if (el && sig === journeySig) return; journeySig = sig;
  if (!el) { el = document.createElement('div'); el.id = 'journey'; sec.querySelector('.sechead').after(el); }
  el.innerHTML = journeyHtml();
}

// ---------------------------------------------------------------- 🎧 playlisty pro mainy (veřejné playlisty na Spotify)
const PLAYLISTS = [
  { who: 'Kruci', label: 'Kololečku (Renhův playlist)', id: '5DN2JeFBYai1IeMzIi1O6o' },
  { who: 'Kruci', label: 'Kololečku CZECH (Renhův playlist)', id: '0qWcs5X1190jW48QbPpzk4' },
  { who: 'Majmi', label: "Kai'Sa: K/DA všechny songy", id: '2EBm0STuNlIwHamwszERg8' },
  { who: 'Majmi', label: 'Tryhard League of Legends', id: '0osDQJKNelcMcsWhaMukwj' },
  { who: 'Kruci', label: '1v9 League of Legends', id: '0RDWdfkt3IUBoZysx1kcr8' },
  { who: 'Kruci', label: 'LoL Hard Focus Hardstyle', id: '7gobTyUs9wJcI3Nzk6aOCK' },
  { who: 'oba', label: 'This Is League of Legends (Spotify)', id: '37i9dQZF1DZ06evO2pb4Ji' },
  { who: 'oba', label: 'Všechny songy z LoL', id: '7zTDnp1Uc4rlPcKKAiaYeJ' }
];
function initPlaylists() {
  const side = document.querySelector('.side'); if (!side || $('spotbox')) return;
  const box = document.createElement('div'); box.className = 'sbox'; box.id = 'spotbox';
  let cur = 0;
  const draw = () => { const p = PLAYLISTS[cur]; box.innerHTML = `<div class="shead"><span>🎧 PLAYLIST PRO MAINY</span><button class="btn small" id="spotNext">DALŠÍ</button></div>
    <div class="sbody"><div class="small"><b>${esc(p.who === 'oba' ? 'Pro oba' : 'Pro ' + nick(p.who))}:</b> ${esc(p.label)}</div>
    <iframe class="spot" src="https://open.spotify.com/embed/playlist/${p.id}?theme=0" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
    <a class="small" target="_blank" rel="noopener" href="https://open.spotify.com/playlist/${p.id}">Otevřít ve Spotify ↗</a></div>`;
    box.querySelector('#spotNext').onclick = () => { cur = (cur + 1) % PLAYLISTS.length; draw(); }; };
  const anchor = $('quoteday')?.closest('.sbox'); anchor ? anchor.after(box) : side.prepend(box);
  draw();
}

// ---------------------------------------------------------------- nekonečný postranní panel: nálepky a blbosti až do konce stránky
const pickR = a => a[Math.floor(Math.random() * a.length)];
function sideData() {
  const d = window.tcData?.() || {}, gs = (d.games || []).filter(g => !g.remake), me = n => gs.filter(g => g.players?.some(p => p.name === n));
  const P = (n, f) => me(n).map(g => g.players.find(p => p.name === n)).map(f);
  return { d, gs, me, P };
}
const SIDE_GEN = [
  () => ({ h: '📢 REKLAMA', c: 'pink', b: pickR(['<b>Prodám účet.</b> Emerald, 0 skinů, 3 žádosti o přátelství (všechny od botů). Cena: dohodou nebo kebab.', '<b>Hledám duo.</b> Musí umět chodit na bot. Junglery prosím neodpovídejte, stejně byste nepřišli.', '<b>Koupím LP.</b> Jakékoliv množství. Platím slzami.', '<b>Kurz trefování skillshotů.</b> Lektor: Kai\'Sa W do zdi. Prvních 0 lekcí zdarma.']) }),
  () => { const { gs } = sideData(); const w = gs.filter(g => g.win).length; return { h: '📈 BURZA LP', c: 'cyan', b: `Akcie <b>DUO-CIRKUS</b>: ${gs.length ? (w / gs.length >= 0.5 ? '🟢 +' : '🔴 −') + Math.abs(Math.round((w / gs.length - 0.5) * 200)) + ' %' : '—'}<br>Analytici doporučují: <b>${gs.length && w / gs.length >= 0.5 ? 'DRŽET' : 'PRODAT A JÍT VEN'}</b>.` }; },
  () => ({ h: '🧠 TIP KOUČE', c: '', b: pickR(['Ward stojí 0 goldu. Šedá obrazovka stojí 30 sekund života. Spočítej si to.', 'Když nevidíš junglera, je za tebou. Vždycky.', 'Flash do zdi je taky flash. Jen trochu smutnější.', 'Ping „?“ na vlastního junglera zvyšuje winrate o 0 %. Ověřeno.', 'Baron v 20. minutě bez vize je hazard. Kasino aspoň dává drinky zdarma.', 'Recall před drakem, ne během draka.', 'Nejlepší build je ten, ve kterém neumřeš.']) }),
  () => { const { P } = sideData(); const k = P('Majmi', p => p.champion).filter(c => c === 'Kaisa').length; return { h: "🦶 KAI'SA-METR", c: 'pink', b: `Her na Kai'Se: <b>${k}</b><br>Nohou na tapetě: <b>∞</b><br>Poměr: znepokojivý.` }; },
  () => ({ h: '🗞 BREAKING NEWS', c: 'cyan', b: pickR(['Vědci potvrdili: support, který hraje Yuumi, není support, ale příslušenství.', 'Riot oznámil nový mód: <b>Majmi vs. vlastní tým</b>. Hraje se denně.', 'Jungler byl spatřen na botlane. Policie vyšetřuje, jestli to nebyl omyl.', 'Studie: 9 z 10 FF15 hlasování začal někdo, kdo umřel třikrát do 5. minuty.', 'Analytici varují: botlane jde do bága už od 3. minuty. Trend pokračuje.', 'Renho údajně viděl vlastní ward. Zatím nepotvrzeno.']) }),
  () => ({ sticker: pickR(['GG EZ', 'FF15?', 'JG DIFF', '0/10 NOHY', 'KLAUN', 'NO FLASH', 'REPORT JG', '?', 'MID OR FEED', 'BOT GAP', 'S+++', 'TILT', 'LP HELL', 'INT?', 'KAI\'SA ❤', 'WARD PLS']), rot: Math.round(Math.random() * 24 - 12), col: pickR(['#ffcc00', '#ff5fa2', '#2a6fdb', '#22a447', '#7b3fe4', '#ff8a00', '#e8262b']) }),
  () => { const { gs, P } = sideData(); const de = P('Majmi', p => p.deaths).concat(P('Kruci', p => p.deaths)).reduce((a, b) => a + b, 0); return { h: '⚰️ HŘBITOV', c: '', b: `Celkem smrtí v načtených hrách: <b>${de}</b>.<br>To je ${Math.round(de * 0.5)} minut šedé obrazovky. Za tu dobu se dá uvařit ${Math.max(1, Math.round(de / 20))}× guláš.` }; },
  () => ({ h: '🎰 ŠTĚSTÍČKO', c: 'pink', b: `Dnešní šance na výhru: <b>${Math.floor(Math.random() * 40) + 30} %</b><br>Šance, že jungler přijde na bot: <b>${Math.floor(Math.random() * 6)} %</b>` }),
  () => ({ h: '📜 ZÁKONÍK CIRKUSU', c: 'cyan', b: pickR(['§1 Kdo první napíše FF, ten první umře.', '§2 Kai\'Sa se nebanuje. Nikdy.', '§3 Kdo nekoupí control ward, platí pivo.', '§4 Smite steal se počítá jako vyhraný drak. Emočně.', '§5 Po druhé prohře se jde spát. (Nikdo to nedodržuje.)']) }),
  () => { const { gs } = sideData(); const g = gs[Math.floor(Math.random() * gs.length)]; if (!g) return null; const p = g.players[0]; return { h: '🎞 Z ARCHIVU', c: '', b: `${new Date(g.gameCreation).toLocaleDateString('cs-CZ')}: ${nick(p.name)} na ${esc(p.champion)} šel <b>${p.kills}/${p.deaths}/${p.assists}</b> a ${g.win ? 'vyhrál' : 'prohrál'}. ${g.win ? 'Pamatujeme.' : 'Odpouštíme. Nezapomínáme.'}`, click: g.gameId }; },
  () => ({ h: '☎️ LINKA DŮVĚRY', c: 'pink', b: pickR(['Prohrál jsi 5 her v řadě? Volej 1-800-UNINSTALL.', 'Jde ti to celé do bága? Nejsi první ani poslední. Dej si vodu a jednu hru navíc nehraj.', 'Jungler ti nepřišel na gank? Nejsi sám. Nikdo nejsi sám. Kromě botlane.', 'Support ti ukradl kill? Je to normální. Bolí to, ale je to normální.']) }),
  () => ({ h: '🌡 POČASÍ NA RIFTU', c: 'cyan', b: pickR(['Na botlane očekáváme přeháňky divů pod věží.', 'Ve střední lajně jasno, mid je zase AFK.', 'V jungli hustá mlha. Vize nulová, jako obvykle.', 'Nad Baronem bouřky, doporučujeme nefacecheckovat.']) }),
  () => { const { P } = sideData(); const cs = P('Majmi', p => p.cspm).filter(Boolean); return { h: '🌾 FARMA', c: '', b: cs.length ? `Majmiho průměr: <b>${(cs.reduce((a, b) => a + b, 0) / cs.length).toFixed(1)} CS/min</b>.<br>Profík by měl 9. Kráva na pastvě má víc.` : 'Farma zatím zavřená.' }; },
  () => ({ sticker: pickR(['🤡', '🎪', '🐷', '🦶', '♟️', '💀', '🍌', '🔨', '🧠', '📉']), rot: Math.round(Math.random() * 40 - 20), col: '#fff', big: true }),
  () => ({ h: '🎵 TOP HITY TÝDNE', c: 'pink', b: '1. „Jungle diff“ (remix)<br>2. „Where is my support“<br>3. „FF at 15“ ft. tým<br>4. „Kai\'Sa W miss“ (instrumental)' }),
  () => ({ h: '🔍 HLEDÁ SE', c: '', b: pickR(['<b>Ward v river bushi.</b> Naposledy viděn v roce 2019. Odměna: 75 goldu.', '<b>Jungler.</b> Odešel farmit kempy a už se nevrátil.', '<b>Smysl života</b> po čtvrté prohře v řadě.', '<b>Flash.</b> Byl použit na útěk před minionem.']) }),
  () => { const { d } = sideData(); const p = (d.players || [])[Math.floor(Math.random() * (d.players || []).length)]; return p?.solo ? { h: '🏅 RANK CHECK', c: 'cyan', b: `${nick(p.gameName)}: <b>${p.solo.tier} ${p.solo.rank}</b>, ${p.solo.leaguePoints} LP.<br>${p.solo.wins + p.solo.losses} her tuhle sezónu. Kdyby to byly hodiny v posilovně, byl by z toho Arnold.` } : null; },
  () => ({ h: '🍕 MENU KANTÝNY', c: '', b: 'Polévka: <b>slzy po prohře</b><br>Hlavní chod: <b>bot gap s hranolkami</b><br>Dezert: <b>FF15 dortík</b><br>Kuchař šel do bága, vaří se z polotovarů.' }),
  () => ({ h: '💡 VĚDĚLI JSTE, ŽE…', c: 'pink', b: pickR(['…Baron má víc vize než celý váš tým dohromady?', '…minion umírá v průměru 18 sekund po spawnu? Ty o něco později, ale ne o moc.', '…„?“ ping byl vynalezen jako forma terapie? Nefunguje.', '…Riot ukládá každý váš flash do zdi? Je to v timeline. My víme.']) }),
  () => ({ h: '📝 BINGO', c: 'cyan', b: '<div class="bingo">' + ['FF15', 'jg AFK', '?', 'Yuumi', 'steal', 'int', 'gg ez', 'dive', 'report'].sort(() => Math.random() - 0.5).map(x => `<span${Math.random() < 0.4 ? ' class="x"' : ''}>${x}</span>`).join('') + '</div>' })
];
// další karty: profíci, data z vašich her, náhodně skládané blbosti
const PROS = [
  { n: 'Faker', r: 'mid', f: 'mnohonásobný mistr světa a „Unkillable Demon King“' },
  { n: 'Chovy', r: 'mid', f: 'mid z Koreje, kterému se přezdívá stroj na CS' },
  { n: 'Viper', r: 'ADC', f: 'korejský ADC, mistr světa 2021' },
  { n: 'Uzi', r: 'ADC', f: 'čínská ADC legenda z RNG' },
  { n: 'Carzzy', r: 'ADC', f: 'český ADC, s MAD Lions vyhrál LEC' },
  { n: 'Freeze', r: 'ADC', f: 'český ADC z dob, kdy se ještě nosil Bloodthirster na všechno' },
  { n: 'Ruler', r: 'ADC', f: 'korejský ADC, mistr světa 2017' },
  { n: 'Gumayusi', r: 'ADC', f: 'ADC z T1' },
  { n: 'Keria', r: 'support', f: 'support z T1, který umí zahrát asi všechno' },
  { n: 'Caps', r: 'mid', f: 'evropský mid, „baby Faker“' }
];
const kda = (k, d, a) => ((k + a) / Math.max(1, d)).toFixed(1);
const randGame = () => { const { gs } = sideData(); return gs.length ? gs[Math.floor(Math.random() * gs.length)] : null; };
const SIDE_GEN2 = [
  () => { const p = pickR(PROS); return { h: `🏆 CO BY ŘEKL ${p.n.toUpperCase()}`, c: 'cyan', b: `${p.n} (${p.f}) se na vaše hry nedívá. ${pickR(['A je to tak lepší.', 'Kdyby se díval, odinstaloval by.', 'Má štěstí.', 'Kdyby se díval, ukázal by mu to trenér jako odstrašující příklad.'])}` }; },
  () => { const g = randGame(); if (!g) return null; const p = g.players[0], pr = pickR(PROS.filter(x => x.r === 'ADC')); return { h: '📺 PRO VS. VY', c: 'pink', b: `${nick(p.name)} na ${esc(p.champion)}: <b>${p.cspm ?? '?'} CS/min</b>. ${pr.n} by měl tak 9–10. Rozdíl je asi jako mezi Škodou 105 a Ferrari. Obě jezdí.`, click: g.gameId }; },
  () => { const p = pickR(PROS); return { h: '🎓 ŠKOLA PROFÍKŮ', c: '', b: `Lekce od ${p.n}: ${pickR(['dívat se na minimapu (víc než jednou za hru)', 'nechodit do křoví bez vize', 'farmit i když se nic neděje', 'neflashovat do tří lidí', 'neprohrávat lajnu', 'nespamovat ? ping na vlastní tým'])}. Domácí úkol: zkusit to.` }; },
  () => ({ h: '🇨🇿 ČESKÁ STOPA', c: 'cyan', b: pickR(['Carzzy i Freeze jsou čeští ADC. Majmi je taky český ADC. Tím podobnost končí.', 'Česko dalo LoL scéně ADC. Teď je řada na vás. Zatím dáváte hlavně LP Riotu.', 'Carzzy vyhrál LEC. Vy jste vyhráli dva remaky. Každý začínal nějak.']) }),
  () => { const g = randGame(); if (!g) return null; const p = g.players[Math.floor(Math.random() * g.players.length)]; return { h: pickR(['🔍 FORENZNÍ ANALÝZA', '🧾 ÚČTENKA', '📸 MOMENTKA']), c: '', b: `${new Date(g.gameCreation).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })}: ${nick(p.name)} (${esc(p.champion)}) ${p.kills}/${p.deaths}/${p.assists}, KDA ${kda(p.kills, p.deaths, p.assists)}, Cracker score ${p.score}. ${p.score >= 75 ? 'Rámujeme a věšíme na zeď.' : p.score >= 50 ? 'Průměr. Jako rohlík.' : 'Tohle archivujeme ve sklepě.'}`, click: g.gameId }; },
  () => { const { gs } = sideData(); const n = gs.length, mins = Math.round(gs.reduce((s, g) => s + g.gameDuration, 0) / 60); return { h: '⏳ ČAS NA RIFTU', c: 'pink', b: `${n} her = <b>${Math.floor(mins / 60)} h ${mins % 60} min</b>. Za tu dobu se dá ${pickR(['přečíst Malý princ asi 30×', 'naučit se základy japonštiny', 'uběhnout půlmaraton (pomalu)', 'uvařit 40 svíčkových', 'zkouknout Pána prstenů 3× i s prodlouženou verzí'])}.` }; },
  () => { const { gs } = sideData(); let best = 0; let cur = 0; [...gs].reverse().forEach(g => { cur = g.win ? cur + 1 : 0; best = Math.max(best, cur); }); return { h: '🔥 NEJDELŠÍ SÉRIE', c: 'cyan', b: `Nejdelší série výher v načtených hrách: <b>${best}</b>. ${best >= 5 ? 'Riot už chystal smurf ban.' : best >= 3 ? 'Na chvíli to vypadalo, že umíte hrát.' : 'Série je silné slovo.'}` }; },
  () => { const { gs } = sideData(); const c = {}; gs.forEach(g => (g.others || []).filter(o => !o.mine).forEach(o => (c[o.champion] = (c[o.champion] || 0) + 1))); const t = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return t ? { h: '👹 NEMESIS', c: '', b: `Nejčastější champion v nepřátelském týmu: <b>${esc(t[0])}</b> (${t[1]}×). Asi by stálo za to si ho jednou zahrát a zjistit, co na něm všichni vidí.` } : null; },
  () => { const { gs } = sideData(); const c = {}; gs.forEach(g => (g.others || []).filter(o => o.mine && !o.duo).forEach(o => (c[o.champion] = (c[o.champion] || 0) + 1))); const t = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return t ? { h: '🤝 SPOLUHRÁČ MĚSÍCE', c: 'pink', b: `Nejčastější random ve vašem týmu hrál <b>${esc(t[0])}</b> (${t[1]}×). Gratulujeme. Cenu si může vyzvednout nikde.` } : null; },
  () => ({ h: pickR(['📅 KALENDÁŘ', '🗓 PLÁN DNE']), c: 'cyan', b: pickR(['9:00 vstát<br>9:05 jedna hra<br>23:59 poslední hra<br>3:00 opravdu poslední hra', 'Po: ranked<br>Út: ranked<br>St: tilt<br>Čt: „už nikdy“<br>Pá: ranked', '06:00 budík<br>06:01 snooze<br>14:00 „dneska jen ARAM“<br>02:00 ranked série 0W 5L']) }),
  () => ({ h: '🧪 LABORATOŘ', c: '', b: `Pokus č. ${Math.floor(Math.random() * 900) + 100}: ${pickR(['Kai\'Sa s full AP buildem', 'Amumu top', 'jungler, který chodí na bot', 'support, co kupuje control wardy', 'mid, který rotuje', 'ADC, co nefacecheckuje'])}.<br>Výsledek: ${pickR(['neprokázáno', 'experiment explodoval', 'zatím ve fázi teorie', 'etická komise zakázala'])}.` }),
  () => ({ h: '🎤 ROZHOVOR', c: 'pink', b: `<b>Novinář:</b> ${pickR(['Co bylo klíčem k prohře?', 'Jak se cítíte po FF15?', 'Kdo za to může?', 'Plánujete změnu strategie?'])}<br><b>Klaun:</b> ${pickR(['Jungler.', 'Support.', 'Ping 30. Neodehratelné.', 'Matchmaking mě nesnáší.', 'Dneska fakt naposled.', 'Myslím, že to byl dobrej zážitek.'])}` }),
  () => ({ h: '🏥 DIAGNÓZA', c: 'cyan', b: `Pacient trpí: <b>${pickR(['chronickým facecheckem', 'akutní tiltózou', 'syndromem jedné hry navíc', 'alergií na control wardy', 'ztrátou orientace na minimapě', 'flashem do zdi'])}</b>.<br>Léčba: ${pickR(['spánek', 'tráva (dotknout se)', 'sklenice vody', '24 h bez rankedu', 'ARAM'])}.` }),
  () => ({ h: '📦 ZÁSILKA', c: '', b: `Vaše objednávka <b>„${pickR(['1 výhra', 'Dobrý jungler', 'Support s vizí', 'Mid, co rotuje', '+20 LP'])}“</b> ${pickR(['se zpozdila', 'byla doručena enemy týmu', 'nebyla nalezena', 'čeká na vyzvednutí v roce 2030'])}.` }),
  () => ({ h: '🐾 ZVÍŘÁTKO DNE', c: 'pink', b: `${pickR(['Poro', 'Scuttle krab', 'Rift Herald', 'Grub', 'Baron'])} dne: ${pickR(['dneska vás viděl umřít a smál se', 'utekl dřív než vy', 'má lepší KDA než váš top', 'ví o vizi víc než celý váš tým'])}.` }),
  () => { const { d } = sideData(); const p = (d.players || []).find(x => x.solo); if (!p) return null; const lp = (p.solo.wins + p.solo.losses); return { h: '🧮 MATIKA', c: 'cyan', b: `${nick(p.gameName)}: ${p.solo.wins}W ${p.solo.losses}L = <b>${Math.round(p.solo.wins / Math.max(1, lp) * 1000) / 10} %</b> winrate. Kdybyste hráli jen výhry, byli byste o ${p.solo.losses} her dál. Geniální, ne?` }; },
  () => ({ h: '🎲 VĚŠTBA', c: '', b: `Dnešní hra: ${pickR(['výhra', 'prohra', 'remake', 'FF15', 'výhra po throwu enemy', 'prohra po throwu vašem'])}. Šťastný champion: <b>${pickR(['Kai\'Sa', 'Amumu', 'Nautilus', 'Malphite', 'Darius', 'Teemo (ne)'])}</b>. Šťastné číslo: ${Math.floor(Math.random() * 18) + 1} (tolik smrtí).` }),
  () => ({ h: '📣 OZNÁMENÍ RIOTU', c: 'pink', b: pickR(['Patch 99.1: Kai\'Sa W teď trefuje sama. Jen pro Majmiho.', 'Nový item: <b>Mozek</b>. 3000 goldu. Zatím ho nikdo nekoupil.', 'Opravili jsme bug, kdy jungler chodil na bot. (Nikdy se nestal.)', 'Chat se vypíná pro vaše vlastní dobro.']) }),
  () => { const g = randGame(); if (!g?.story?.coach) return null; const c = g.story.coach.players[0], m = [...c.moves].sort((a, b) => (GRADES[b.kind]?.score || 0) - (GRADES[a.kind]?.score || 0))[0]; return m ? { h: '♟ TAH Z ARCHIVU', c: 'cyan', b: `${nick(c.name)} v ${m.time}: <b>${esc(m.title)}</b> ${GRADES[m.kind]?.sym || ''}. ${pickR(['Chess.com by tleskal.', 'Magnus Carlsen by kývl hlavou.', 'Kdo by to byl řekl.'])}`, move: [g.gameId, c.name, m.t] } : null; },
  () => ({ h: '🍻 HOSPODA U NEXUSU', c: '', b: `Dnešní nabídka: ${pickR(['Pivo „Bot Gap“ 12°', 'Kofola „Feed“', 'Rum „Remake“', 'Limonáda „Yuumi“ (nic nedělá)'])} za ${Math.floor(Math.random() * 60) + 20} Kč. Platí se LP.` })
];
SIDE_GEN.push(...SIDE_GEN2);

const sideUsed = new Set();
function makeSideBox(i, recent) {
  let it = null;
  for (let tries = 0; !it && tries < 30; tries++) {
    const k = Math.floor(Math.random() * SIDE_GEN.length); if (recent.includes(k)) continue;
    const c = SIDE_GEN[k](); if (!c) continue;
    const key = (c.h || '') + (c.b || c.sticker || ''); if (sideUsed.has(key) && tries < 25) continue;
    sideUsed.add(key); it = c; recent.push(k); if (recent.length > Math.min(14, SIDE_GEN.length - 3)) recent.shift();
  }
  if (!it) it = SIDE_GEN[2]();
  const el = document.createElement('div'); el.className = 'sfill';
  if (it.sticker) { el.classList.add('sticker2'); el.innerHTML = `<span style="--r:${it.rot}deg;background:${it.col}"${it.big ? ' class="big"' : ''}>${esc(it.sticker)}</span>`; return el; }
  el.classList.add('sbox');
  el.innerHTML = `<div class="shead ${it.c}"><span>${it.h}</span></div><div class="sbody">${it.b}</div>`;
  if (it.click) { el.style.cursor = 'pointer'; el.onclick = () => window.jumpGame?.(it.click); }
  if (it.move) { el.style.cursor = 'pointer'; el.onclick = () => window.jumpMove?.(...it.move); }
  return el;
}
function initSideFill() {
  const side = document.querySelector('.side'), main = document.querySelector('.main'); if (!side || !main) return;
  const recent = []; let busy = false;
  const fill = () => {
    if (busy) return; busy = true;
    try {
      if (innerWidth <= 1050) { side.querySelectorAll('.sfill').forEach(e => e.remove()); return; }
      const target = main.getBoundingClientRect().bottom;
      for (let g = 0; side.getBoundingClientRect().bottom < target - 60 && g < 60; g++) side.append(makeSideBox(g, recent));
      for (let g = 0; g < 60; g++) { const l = side.lastElementChild; if (!l?.classList.contains('sfill') || side.getBoundingClientRect().bottom - l.offsetHeight - 18 < target) break; l.remove(); }
    } finally { busy = false; }
  };
  new ResizeObserver(() => requestAnimationFrame(fill)).observe(main);
  addEventListener('resize', fill); setTimeout(fill, 2000);
}

// ---------------------------------------------------------------- rank v kartě hráče: aktuální, peak, kde nejvíc hardstuck, odhad (z TC/šachů)
function renderRankBoxes() {
  const d = window.tcData?.(); if (!d?.players) return;
  const cards = document.querySelectorAll('#players .pcard');
  d.players.forEach((p, i) => {
    const card = cards[i]; if (!card) return;
    const TT = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
    const ix = (t, r, lp) => (TT.indexOf(t) >= 7 ? 28 + TT.indexOf(t) - 7 : TT.indexOf(t) * 4 + Math.max(0, ['IV', 'III', 'II', 'I'].indexOf(r))) + (lp || 0) / 100;
    const nm = (t, r) => t[0] + t.slice(1).toLowerCase() + (TT.indexOf(t) < 7 && r ? ' ' + r : '');
    const J = JOURNEY[p.gameName] || {}, cur = p.solo;
    // peak: konce sezón, op.gg top tier letos, nejvyšší LP v trackeru
    const cand = [...(J.seasons || []).map(([s, t, r, lp]) => ({ t, r, lp, s })), ...(J.peakNow ? [{ t: J.peakNow[0], r: J.peakNow[1], lp: J.peakNow[2], s: 'S2026' }] : []), ...(p.lp || []).filter(x => TT.includes(x.tier)).map(x => ({ t: x.tier, r: x.rank, lp: x.lp, s: 'tracker' })), ...(cur ? [{ t: cur.tier, r: cur.rank, lp: cur.leaguePoints, s: 'teď' }] : [])];
    const peak = cand.reduce((a, b) => (!a || ix(b.t, b.r, b.lp) > ix(a.t, a.r, a.lp) ? b : a), null);
    // hardstuck: divize, ve které tracker hráče zapsal nejvíckrát (podle času), jinak nejčastější konec sezóny
    const cnt = {}; const log = (p.lp || []).filter(x => TT.includes(x.tier)).sort((a, b) => a.t - b.t);
    log.forEach((x, k) => { const w = k + 1 < log.length ? Math.min(7 * 864e5, log[k + 1].t - x.t) : 3600e3; const key = x.tier + '|' + x.rank; cnt[key] = (cnt[key] || 0) + w; });
    if (!log.length) (J.seasons || []).forEach(([, t, r]) => { const key = t + '|' + r; cnt[key] = (cnt[key] || 0) + 1; });
    const hs = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0]?.split('|');
    // odhad: průměr „hrál jako“ ze všech her (TC + přesnost)
    const R = (d.games || []).map(g => tcRating(g, p.gameName)).filter(Boolean), est = R.length ? R.reduce((a, b) => a + b.idx, 0) / R.length : null;
    const html = `<div class="rankbox"><div data-tip="Aktuální Solo/Duo rank"><small>TEĎ</small><b>${cur ? nm(cur.tier, cur.rank) + ' ' + cur.leaguePoints + ' LP' : 'unranked'}</b></div><div data-tip="${esc('Nejvýš, kam se dostal: konce sezón a letošní top tier z op.gg + nejvyšší LP, které zapsal tracker' + (peak ? ' (' + peak.s + ')' : ''))}"><small>PEAK</small><b>${peak ? nm(peak.t, peak.r) + ' ' + peak.lp + ' LP' : '—'}</b></div><div data-tip="${esc(log.length ? 'Divize, ve které ho tracker měl zapsaného nejdéle' : 'Nejčastější rank na konci sezóny')}"><small>HARDSTUCK</small><b>${hs ? nm(hs[0], hs[1]) : '—'}</b></div><div data-tip="${esc('Odhad z Cracker score a šachové přesnosti, průměr ze ' + R.length + ' her')}"><small>ODHAD (♟)</small><b>${est != null ? esc(rankName(est)) : '—'}</b></div></div>`;
    const ex = card.querySelector('.rankbox');
    if (ex) { if (ex.outerHTML !== html) ex.outerHTML = html; } else card.querySelector('.prank')?.insertAdjacentHTML('afterend', html);
  });
}

// ---------------------------------------------------------------- 🐐 FAKER: skutečný šachový rozbor jeho KR ranked her od 10. 12. 2026
let FAKER = null, fakerAt = 0;
function loadFaker() {
  if (Date.now() - fakerAt < 5 * 60e3) return; fakerAt = Date.now();
  fetch('api/riot.php?op=pro').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => { FAKER = j; document.querySelectorAll('.fkrow').forEach(e => e.outerHTML = fakerRow()); }).catch(() => { FAKER = FAKER || { error: true }; });
}
function fakerRow() {
  loadFaker();
  const F = FAKER, G = { brilliant: '!!', great: '!', best: '★', blunder: '??', mistake: '?' };
  const gl = g => g.remake ? '' : `<li class="fkg ${g.win ? 'w' : 'l'}">${g.win ? 'W' : 'L'} · ${esc(g.champ)} ${g.k}/${g.d}/${g.a} · ${g.accuracy != null ? `přesnost <b>${g.accuracy} %</b>` : g.pending ? 'rozbor se počítá…' : '—'}${g.best ? ` · nejlepší tah ${G[g.best.kind] || ''} ${esc(g.best.time)} ${esc(g.best.title)}` : ''}${g.worst ? ` · nejhorší ${G[g.worst.kind] || ''} ${esc(g.worst.time)} ${esc(g.worst.title)}` : ''} <span class="muted">${new Date(g.t).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></li>`;
  if (!F) return `<li class="fkrow"><b>Faker</b> · <span class="muted">načítám jeho KR ranked…</span></li>`;
  if (F.error) return `<li class="fkrow"><b>Faker</b> · přesnost ? · <span class="muted">Riot API teď Koreu nepustil. Zkusím to později.</span></li>`;
  const top = (window.__chessBoard || [])[0];
  const beat = F.n && top && top.acc > F.accuracy ? ` · <span class="m67">${esc(nick(top.n))} má dneska lepší přesnost než Faker 👀</span>` : '';
  const head = F.n ? `<b>Faker</b> · přesnost <b>${F.accuracy} %</b> · ${F.wins}W ${F.losses}L · <span class="muted">skutečný rozbor ${F.n} ${F.n === 1 ? 'hry' : 'her'} na KR (${esc(F.riotId)}) od 10. 12.</span>${beat}`
    : `<b>Faker</b> · <span class="muted">od 10. 12. ještě nehrál solo queue na ${esc(F.riotId)}. Rozbor se rozjede s jeho první hrou.</span>`;
  const list = (F.games.length ? F.games : F.pre).slice(0, 8).map(gl).join('');
  return `<li class="fkrow">${head}${list ? `<details class="fkd"${F.games.length ? '' : ''}><summary>${F.games.length ? 'jeho hry' : 'poslední hry před startem (nepočítají se)'}</summary><ul>${list}</ul></details>` : ''}</li>`;
}

// ---------------------------------------------------------------- 🐷 PRASATA NAVŽDY: každý, kdo kdy dostal Cracker score 0. Web si je pamatuje natrvalo.
const PF_KEY = 'tc-pig-forever';
function renderPigForever() {
  const sec = $('prasesec'), d = window.tcData?.(); if (!sec || !d) return;
  let wall = {}; try { wall = JSON.parse(localStorage.getItem(PF_KEY) || '{}'); } catch {}
  for (const g of d.games || []) {
    if (g.remake) continue;
    for (const o of g.others || []) {
      if (typeof o.score !== 'number' || o.score > 0) continue;
      const k = g.gameId + '|' + o.name;
      wall[k] = { gid: g.gameId, t: g.gameCreation, win: g.win, name: o.name, tag: o.tag, champion: o.champion, role: o.role, k: o.k, d: o.d, a: o.a, mine: o.mine, duo: o.duo };
    }
  }
  try { localStorage.setItem(PF_KEY, JSON.stringify(wall)); } catch {}
  const list = Object.values(wall).sort((a, b) => b.t - a.t);
  let el = $('pigforever'); if (!el) { el = document.createElement('div'); el.id = 'pigforever'; sec.append(el); }
  const sig = list.map(x => x.gid + x.name).join(','); if (el.dataset.sig === sig) return; el.dataset.sig = sig;
  el.innerHTML = `<h4 class="h4">🐷 PRASATA NAVŽDY <small class="muted">(každý, kdo kdy dostal Cracker score 0; odsud už nikdo nezmizí)</small></h4>${list.length ? `<div class="pfwall">${list.map(x => `<div class="pfcard${x.duo ? ' duo' : ''}" onclick="jumpGame('${esc(x.gid)}')" data-tip="${esc((x.mine ? 'Ve vašem týmu' : 'V nepřátelském týmu') + (x.win ? ', výhra' : ', prohra') + '. Klikni pro rozbor hry.')}"><img src="${DD}/cdn/${ddv}/img/champion/${esc(x.champion)}.png" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><b>${esc(x.duo ? nick(x.name) : x.name)}</b><span>${esc(x.champion)} · ${x.k}/${x.d}/${x.a}</span><small>${new Date(x.t).toLocaleDateString('cs-CZ')} · score 0</small></div>`).join('')}</div>` : '<p class="muted">Zatím nikdo neklesl až na nulu. Ještě.</p>'}`;
}

// ---------------------------------------------------------------- stránky (index, hry, šachy, mozkovna, buildy)
const PAGE = () => document.body.dataset.page || 'prehled';
const PAGE_FILE = { prehled: 'index.html', hry: 'hry.html', sachy: 'sachy.html', mozkovna: 'mozkovna.html', buildy: 'buildy.html' };
const secLabel = s => (s.querySelector('h2')?.textContent || s.id).replace(/^\s*\d+\s*/, '').replace(/^[^\p{L}]*/u, '').trim();
function initPages() {
  const pg = PAGE();
  document.querySelectorAll('#nav a[data-page]').forEach(a => a.classList.toggle('cur', a.dataset.page === pg));
  const sub = $('subnav');
  if (sub) {
    const secs = [...document.querySelectorAll(`section.sec[data-pg="${pg}"]`)].filter(s => s.id !== 'livesec');
    sub.innerHTML = secs.length > 1 ? secs.map(s => `<a href="#${s.id}">${esc(secLabel(s).split(' ')[0] === '' ? s.id : secLabel(s))}</a>`).join('') : '';
  }
  // odkazy z jiných stránek: #jg=<hra>, #jm=<hra>|<hráč>|<čas>
  const h = decodeURIComponent(location.hash.slice(1));
  const m = h.match(/^(jg|jm)=(.+)$/);
  if (m) {
    const [gid, who, t] = m[2].split('|');
    let n = 0; const iv = setInterval(() => { if (document.getElementById('g-' + gid) || ++n > 120) { clearInterval(iv); if (n > 120) return; m[1] === 'jm' ? window.jumpMove(gid, who, +t) : window.jumpGame(gid); } }, 250);
  }
}
const onPage = id => { const el = document.getElementById(id); return el && el.closest('[data-pg]')?.dataset.pg === PAGE(); };

// ---------------------------------------------------------------- skok na konkrétní tah v rozboru hry
window.jumpMove = (gid, who, t) => {
  const cr = $('chessReview');
  if (cr && cr.offsetParent && chessPick === gid) { const el = [...cr.querySelectorAll('.move')].find(x => x.dataset.t == String(t) && (!who || x.dataset.who === who)); if (el) { const det = el.closest('details'); det && (det.open = true); el.scrollIntoView({ block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); return; } }
  if (!onPage('feedsec')) { location.href = 'hry.html#jm=' + encodeURIComponent([gid, who || '', t].join('|')); return; }
  window.jumpGame?.(gid);
  let n = 0; const iv = setInterval(() => {
    const g = document.getElementById('g-' + gid), el = g && [...g.querySelectorAll('.move')].find(x => x.dataset.t == String(t) && (!who || x.dataset.who === who));
    if (el || ++n > 200) { clearInterval(iv); if (!el) return; const det = el.closest('details'); det && (det.open = true); el.scrollIntoView({ behavior: 'auto', block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  }, 100);
};

// ---------------------------------------------------------------- sbalitelné sekce (stav si web pamatuje)
const COLL_KEY = 'tc-collapsed';
const collGet = () => { try { return new Set(JSON.parse(localStorage.getItem(COLL_KEY) || '[]')); } catch { return new Set(); } };
const collSet = s => { try { localStorage.setItem(COLL_KEY, JSON.stringify([...s])); } catch {} };
function setColl(sec, on) { sec.classList.toggle('collapsed', on); const b = sec.querySelector('.collbtn'); if (b) { b.textContent = on ? '▸ ROZBALIT' : '▾ SBALIT'; b.setAttribute('aria-expanded', String(!on)); } }
function initCollapsibles() {
  const st = collGet();
  document.querySelectorAll('section.sec').forEach(sec => {
    if (sec.id === 'livesec' || sec.querySelector('.collbtn')) return;
    const head = sec.querySelector('.sechead'); if (!head) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small collbtn'; b.dataset.tip = 'Sbalit nebo rozbalit sekci. Web si to zapamatuje.';
    b.onclick = e => { e.stopPropagation(); const s = collGet(), on = !sec.classList.contains('collapsed'); on ? s.add(sec.id) : s.delete(sec.id); collSet(s); setColl(sec, on); };
    head.append(b); setColl(sec, st.has(sec.id));
  });
}
window.tcOpenSection = id => { const sec = document.getElementById(id); if (sec?.classList.contains('collapsed')) { const s = collGet(); s.delete(id); collSet(s); setColl(sec, false); } };

// ---------------------------------------------------------------- rychlá navigace: okamžitý skok, klávesy 1–9/0, [ ] a T
// 🔴 LIVE v navigaci (6. místo, klávesa 6), jen když zrovna hrajete
function setLiveNav(games) {
  const nav = $('nav'); if (!nav) return;
  let a = $('navLive');
  if (!games) { a && a.remove(); relabelKeys(); return; }
  if (!a) { a = document.createElement('a'); a.id = 'navLive'; a.className = 'navlive'; const last = [...nav.querySelectorAll('a[data-page]')].pop(); last ? last.after(a) : nav.prepend(a); }
  a.href = (document.body.dataset.page || 'prehled') === 'prehled' ? '#livesec' : 'index.html#livesec';
  const mins = games.map(x => x.game?.gameStartTime ? Math.max(0, Math.floor((Date.now() - x.game.gameStartTime) / 60000)) : null).find(x => x != null);
  a.textContent = `🔴 LIVE${mins != null ? ' ' + mins + "'" : ''}`;
  relabelKeys();
}
const navKeyLinks = () => [...document.querySelectorAll('#nav a[data-page], #nav #navLive, #nav #subnav a')];
function relabelKeys() { navKeyLinks().forEach((a, i) => { if (i < 10) { a.dataset.key = String((i + 1) % 10); a.title = `Klávesa ${(i + 1) % 10}`; } else delete a.dataset.key; }); }
function initFastNav() {
  relabelKeys();
  const go = id => { if (!id) return; window.tcOpenSection(id); const el = document.getElementById(id); el && el.scrollIntoView({ behavior: 'auto', block: 'start' }); history.replaceState(null, '', '#' + id); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || !a.closest('#nav, #mnav, #msheet')) return; const id = a.getAttribute('href').slice(1); if (!id) return; e.preventDefault(); go(id); }, true);
  const secs = () => [...document.querySelectorAll('section.sec, #hraci')].filter(s => s.offsetParent !== null || s.getClientRects().length);
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.getElementById('modal')?.classList.contains('open')) return;
    // česká klávesnice: horní řada dává ě š č ř…, proto se bere fyzická klávesa (e.code), ne znak
    const dig = (e.code || '').match(/^(?:Digit|Numpad)([0-9])$/)?.[1] ?? (/^[0-9]$/.test(e.key) ? e.key : null);
    if (dig != null) { const a = navKeyLinks().find(x => x.dataset.key === dig); if (a) { e.preventDefault(); const hr = a.getAttribute('href'); hr.startsWith('#') ? go(hr.slice(1)) : a.dataset.page !== PAGE() && (location.href = hr); } }
    else if (e.key === ']' || e.key === '[' || e.code === 'BracketRight' || e.code === 'BracketLeft') { const fw = e.key === ']' || (e.key !== '[' && e.code === 'BracketRight'); const ss = secs(), y = 80; let i = ss.findIndex(s => s.getBoundingClientRect().top > y + 5); if (i < 0) i = ss.length; const tgt = fw ? ss[i] : ss[Math.max(0, i - 2)]; tgt && go(tgt.id); }
    else if (e.code === 'KeyT' || e.key === 't' || e.key === 'T') scrollTo({ top: 0, behavior: 'auto' });
  });
}

// ---------------------------------------------------------------- klik na počet tahů (brilliant, blunder…) skočí na ten tah
function jumpToKind(cntEl) {
  const kind = cntEl.dataset.kind, who = cntEl.dataset.who, card = cntEl.closest('.ccard');
  if (card) {
    const ms = [...card.querySelectorAll(`.move.${kind}`)]; if (!ms.length) { cntEl.classList.remove('nope'); void cntEl.offsetWidth; cntEl.classList.add('nope'); return; }
    const i = (+cntEl.dataset.i || 0) % ms.length; cntEl.dataset.i = i + 1; const el = ms[i];
    const det = el.closest('details'); det && (det.open = true); el.scrollIntoView({ block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); return;
  }
  // šachový koutek: poslední tahy toho druhu napříč hrami
  const d = window.tcData?.(); if (!d) return;
  const all = (d.games || []).filter(g => g.story?.coach).flatMap(g => (g.story.coach.players.find(x => x.name === who)?.moves || []).filter(m => m.kind === kind).map(m => ({ g, m }))).sort((a, b) => b.g.gameCreation - a.g.gameCreation || b.m.t - a.m.t);
  if (!all.length) { cntEl.classList.remove('nope'); void cntEl.offsetWidth; cntEl.classList.add('nope'); return; }
  const i = (+cntEl.dataset.i || 0) % all.length; cntEl.dataset.i = i + 1;
  chessPick = all[i].g.gameId; const sel = $('chessGame'); if (sel) { sel.value = chessPick; sel.onchange?.(); }
  setTimeout(() => window.jumpMove(all[i].g.gameId, who, all[i].m.t), 50);
}
window.jumpCoach = gid => {
  window.jumpGame(gid);
  let n = 0; const iv = setInterval(() => { const c = document.querySelector('#g-' + CSS.escape(gid) + ' .coach'); if (c || ++n > 100) { clearInterval(iv); c && c.scrollIntoView({ block: 'start' }); } }, 100);
};
function initJumpClicks() {
  document.addEventListener('click', e => {
    const c = e.target.closest('.cnt[data-kind]'); if (c) { e.preventDefault(); e.stopPropagation(); jumpToKind(c); return; }
    const a = e.target.closest('.accchip'); if (a) { const g = a.closest('[id^="g-"]'); if (g) { e.stopPropagation(); e.preventDefault(); window.jumpCoach(g.id.slice(2)); } }
  }, true);
}

// ---------------------------------------------------------------- 67 a 6.9: kdekoliv se objeví, ukáže se to
const M67 = /(^|[^\d.,:\/])(67|6[.,]9)(?![\d]|[.,]\d)/;
function meme67(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (!n.parentElement || n.parentElement.closest('script,style,svg,textarea,input,select,option,.m67,#modal') || !M67.test(n.nodeValue) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes.slice(0, 200)) {
    const m = n.nodeValue.match(M67); if (!m) continue;
    const i = m.index + m[1].length, txt = m[2];
    const after = n.splitText(i); after.splitText(txt.length);
    const sp = document.createElement('span'); sp.className = 'm67'; sp.textContent = txt;
    sp.dataset.tip = txt === '67' ? 'SIX SEVEN 🤷 (six seveeen)' : 'nice 😏';
    after.replaceWith(sp);
  }
}
function initMeme67() {
  let t = null; const run = () => { t = null; ['.main', '.side'].forEach(q => { const r = document.querySelector(q); r && meme67(r); }); };
  new MutationObserver(() => { t || (t = setTimeout(run, 600)); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  setTimeout(run, 2000);
}

export function initExtra() {
  window.openReport = openReport2;
  initMobileNav();
  initSideFill();
  initPlaylists();
  initPages();
  initJumpClicks();
  initMeme67();
  initCollapsibles();
  initFastNav();
  setInterval(renderRankBoxes, 3000); setTimeout(renderRankBoxes, 1500);
  setInterval(renderPigForever, 3000); setTimeout(renderPigForever, 2500);
  setInterval(renderJourney, 3000); setTimeout(renderJourney, 1500);
  setInterval(() => { renderChess(); renderBrain(); }, 2500); setTimeout(() => { renderChess(); renderBrain(); }, 800);
  try { caches.open('tc-story').then(c => c.keys().then(ks => ks.filter(r => !r.url.includes('/st25/')).forEach(r => c.delete(r)))); } catch {}
  initTips();
  if (!new URLSearchParams(location.search).has('mock')) { setTimeout(pollLive, 2500); setInterval(pollLive, 60000); }
  document.addEventListener('submit', e => { const f = e.target.closest?.('.qform'); if (f) { e.preventDefault(); addQuote(f); } });
  const nb = $('quoteNext'); if (nb) nb.onclick = quoteOfDay;
  loadQuotes();
  (async () => {
    try {
      ddv = (await (await fetch(`${DD}/api/versions.json`)).json())[0];
      const d = (await (await fetch(`${DD}/cdn/${ddv}/data/cs_CZ/champion.json`)).json()).data;
      for (const c of Object.values(d)) champById[c.key] = { id: c.id, name: c.name };
      document.querySelectorAll('.cselect .ph').forEach(el => { const id = (el.dataset.tip || '').replace(/\D/g, ''); if (champById[id]) el.outerHTML = champIcon(id); });
    } catch {}
  })();
}
