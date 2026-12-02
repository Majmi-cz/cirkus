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
  'UMÍRÁNÍ DO 15. MINUTY': '3+ smrti do 15. minuty.', 'BOT 2v2 PROHRÁNO': 'Botlane prohrála 2v2 bez junglerů.'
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
  good: ['CARRY', 'DUO DIFF', 'LANE KING', 'DRAČÍ SOUL', 'STOMP', 'DEATHLESS', 'PENTA', 'QUADRA', 'FIRST BLOOD', 'S TIER', 'DODGE KINGS', 'ENEMY AFK', 'WIN'],
  excuse: ['SUP GAP', 'ZBYTEK TÝMU GAP', 'RANDOM FAKE CARRY', 'JG DIFF', 'AFK JUNGLER', 'JG NA BOTU NEBYL', 'STEAL', 'LEAVER', 'RANDOM INT', 'GANK MAGNET', 'SMURF'],
  bad: ['LANE GAP', 'BOT GAP', 'SOUL ZAHOZEN', 'THROW', 'DOMINO', 'DRAČÍ BUFFET', 'ENEMY SOUL', 'GET STOMPED', 'INT FEST', 'F TIER', 'SKILLSHOT DIFF', 'CC DIFF', 'LOSS'],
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
let tcMeanCache = { n: -1, v: 50 };
function tcMean() {
  // průměrné TC všech hráčů ve vašich hrách = „průměrný hráč vašeho lobby“
  const gs = window.tcData?.()?.games || [];
  if (tcMeanCache.n === gs.length) return tcMeanCache.v;
  const xs = gs.filter(g => !g.remake).flatMap(g => [...(g.players || []), ...(g.others || [])].map(p => p.score)).filter(x => typeof x === 'number');
  tcMeanCache = { n: gs.length, v: xs.length > 20 ? xs.reduce((a, b) => a + b, 0) / xs.length : 50 };
  return tcMeanCache.v;
}
function tcSpread() {
  const gs = window.tcData?.()?.games || [], m = tcMean();
  const xs = gs.filter(g => !g.remake).flatMap(g => [...(g.players || []), ...(g.others || [])].map(p => p.score)).filter(x => typeof x === 'number');
  return xs.length > 20 ? Math.max(8, Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length)) : 15;
}
export function tcRating(g, name, anchorName) {
  if (!g || g.remake) return null;
  const c = g.story?.coach?.players?.find(x => x.name === name) || g.story?.coach?.players?.find(x => x.opp?.name === name)?.opp;
  const pl = g.players?.find(p => p.name === name), oth = g.others?.find(o => o.name === name);
  const tc = pl?.score ?? oth?.score, acc = c?.accuracy;
  if (tc == null && acc == null) return null;
  const m = tcMean(), sd = tcSpread();
  // TC je hlavní (60 %), přesnost tahů doplňuje (40 %); obojí se převede na odchylku od průměru lobby
  const zTc = tc == null ? null : (tc - m) / sd, zAcc = acc == null ? null : (acc - 68) / 14;
  const z = zTc == null ? zAcc : zAcc == null ? zTc : 0.6 * zTc + 0.4 * zAcc;
  const d = window.tcData?.(), own = d?.players?.find(p => p.gameName === (anchorName || name));
  const lob = (g.players || []).map(p => rankIdx(d?.players?.find(q => q.gameName === p.name)?.solo)).filter(x => x != null);
  const base = rankIdx(own?.solo) ?? (lob.length ? lob.reduce((a, b) => a + b, 0) / lob.length : 18);
  // 1 směrodatná odchylka = 3 divize; průměrný výkon = rank lobby
  const idx = Math.max(0, Math.min(30.9, base + z * 3));
  const elo = Math.max(100, Math.min(3200, Math.round((1500 + z * 350) / 25) * 25));
  return { z: +z.toFixed(2), tc, acc, elo, idx, rank: rankName(idx), short: rankShort(idx), delta: clampI(idx) - clampI(base), base: rankName(base), own: !!own };
}
window.tcRating = tcRating;
const deltaTxt = R => (R.delta > 0 ? `+${R.delta} div. nad ${R.own ? 'tvým' : 'lobby'} ${R.base}` : R.delta < 0 ? `${R.delta} div. pod ${R.own ? 'tvým' : 'lobby'} ${R.base}` : `přesně na ${R.own ? 'tvém' : 'lobby'} ranku ${R.base}`);
const ratingTip = R => `Odhad z Cracker score (TC ${R.tc ?? '—'}, váha 60 %) a coach přesnosti (${R.acc ?? '—'} %, váha 40 %). Obojí se porovná s průměrným hráčem ve vašich hrách (TC ${Math.round(tcMean())}). Průměrný výkon = rank lobby, každá směrodatná odchylka = 3 divize. Šachové Elo: průměr 1500, odchylka 350.`;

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
    return `<circle cx="${Math.min(W - 4, x).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${m.kind === 'brilliant' || m.kind === 'blunder' ? 6 : 4.5}" fill="${col[m.kind]}" stroke="#000" stroke-width="1.5" data-tip="${esc(nick(r.name) + ' · ' + m.time + ' · ' + GRADES[m.kind].sym + ' ' + m.title + ' · eval ' + evTxt(v))}"/>`;
  })).join('');
  const ticks = [10, 20, 30, 40].filter(t => t < n).map(t => `<line x1="${X(t)}" x2="${X(t)}" y1="0" y2="${H}" stroke="#ffffff22"/><text x="${X(t) + 3}" y="${H - 4}" fill="#888" font-size="11">${t}'</text>`).join('');
  return `<div class="evalbox"><div class="evalhead"><b>📈 GRAF HODNOCENÍ</b><span class="muted">bílá = vaše výhoda, tmavá = jejich · 1 pěšec = 1000 goldu · tečky jsou tahy, najeď na ně</span></div>
    <svg class="evalg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><rect width="${W}" height="${H}" fill="#2b2926"/><polygon points="0,${H} ${pts} ${W},${H}" fill="#eeeed2"/>
    <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#888" stroke-dasharray="4 4"/>${ticks}<polyline points="${pts}" fill="none" stroke="#81b64c" stroke-width="2"/>${marks}</svg>
    <div class="evalfoot"><span>konec: <b>${evTxt(gold[n].diff)}</b></span><span>max výhoda <b>${evTxt(Math.max(...gold.map(x => x.diff)))}</b></span><span>max ztráta <b>${evTxt(Math.min(...gold.map(x => x.diff)))}</b></span></div></div>`;
}
const ratingCard = (R, who) => (R ? `<div class="rating" data-tip="${esc(ratingTip(R))}"><small>${esc(who)} HRÁL JAKO</small><b>${esc(R.rank)}</b><span>♟ ~${R.elo} Elo · ${esc(deltaTxt(R))}</span></div>` : '');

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
    const cnt = Object.entries(GRADES).map(([k, v]) => `<div class="cnt" data-tip="${esc(v.sym + ' ' + v.label + ': ' + GRADE_DESC[k] + ' (velké číslo ty, malé lane soupeř)')}">${badge(k)}<b>${r.counts[k]}</b>${r.opp ? `<small>${r.opp.counts[k]}</small>` : ''}</div>`).join('');
    const moves = r.moves.filter(m => m.kind !== 'good' || r.moves.length < 25).map(m => `<div class="move ${m.kind}"><span class="t">${m.time}</span>${badge(m.kind, m)}<div><b>${esc(m.title)}</b>${(e => (e ? ` <i class="ev ${e.d >= 0 ? 'up' : 'dn'}" data-tip="Hodnocení (gold diff týmu, 1000 g = 1 pěšec) minutu před tahem a minutu po něm">${evTxt(e.a)} → ${evTxt(e.b)}</i>` : ''))(moveEval(gold, m))}<p>${esc(m.comment)}</p>${m.better ? `<p class="better">💡 Lepší tah: ${esc(m.better)}</p>` : ''}</div></div>`).join('');
    const accCls = a => (a >= 85 ? 'a-hi' : a >= 70 ? 'a-mid' : a >= 50 ? 'a-low' : 'a-bad');
    const R = tcRating(g, r.name), RO = r.opp ? tcRating(g, r.opp.name, r.name) : null;
    const top = [...r.moves].filter(m => GRADES[m.kind].score >= 88).sort((a, b) => GRADES[b.kind].score - GRADES[a.kind].score).slice(0, 3);
    const low = [...r.moves].filter(m => GRADES[m.kind].score < 50).sort((a, b) => GRADES[a.kind].score - GRADES[b.kind].score || (moveEval(gold, a)?.d ?? 0) - (moveEval(gold, b)?.d ?? 0)).slice(0, 3);
    const mini = m => `<div class="mini">${badge(m.kind, m)}<span class="t">${m.time}</span><b>${esc(m.title)}</b>${(e => (e ? `<i class="${e.d >= 0 ? 'up' : 'dn'}">${evTxt(e.a)} → ${evTxt(e.b)}</i>` : ''))(moveEval(gold, m))}</div>`;
    return `<div class="ccard">
      <div class="ratingrow">${ratingCard(R, nick(r.name))}${ratingCard(RO, r.opp ? r.opp.champion + ' (soupeř)' : '')}</div>
      ${top.length || low.length ? `<div class="topmoves">${top.length ? `<div><h5>✨ NEJLEPŠÍ TAHY</h5>${top.map(mini).join('')}</div>` : ''}${low.length ? `<div><h5>💀 NEJHORŠÍ TAHY</h5>${low.map(mini).join('')}</div>` : ''}</div>` : ''}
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
  if (!games.length) { sec.style.display = 'none'; box.innerHTML = ''; return; }
  sec.style.display = '';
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
function genIngame(g, o, lang, angry, deaths = []) {
  const ev = evidence(g, o), top = [...deaths].sort((a, b) => b.sus - a.sus).slice(0, 4).sort((a, b) => a.t - b.t);
  const sum = deathSummary(deaths, lang).slice(0, 2);
  const list = [...sum, ...(top.length ? [(lang === 'en' ? 'deaths at ' : 'smrti v ') + top.map(d => deathLine(d, lang)).join('; ')] : (lang === 'en' ? ev.en : ev.cz).slice(0, 2))].join(', ');
  const who = `${CN(o.champion)} (${o.name}${o.tag ? '#' + o.tag : ''})`;
  if (lang === 'en') return angry
    ? `${who} ran it down: ${o.k}/${o.d}/${o.a}${list ? ', ' + list : ''}. Zero effort${o.mine ? ', ruined the game for 4 people' : ''}. Please review the replay.`
    : `${who} ${o.k}/${o.d}/${o.a}${list ? ', ' + list : ''}. Looked like intentional feeding / no effort. Please review.`;
  return angry
    ? `${who} to celou hru zabil: ${o.k}/${o.d}/${o.a}${list ? ', ' + list : ''}. Nulová snaha${o.mine ? ', hru zničil čtyřem lidem' : ''}. Prosím projděte replay.`
    : `${who} ${o.k}/${o.d}/${o.a}${list ? ', ' + list : ''}. Vypadá to na úmyslný feed / nulovou snahu. Prosím o kontrolu.`;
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
  let st = { tab: 'discord', scope: gameId ? 'game' : scope, game: gameId || games.find(g => !g.win)?.gameId || games[0]?.gameId, target: null, lang: 'cs', angry: false };
  const M = $('modal'); $('modalTitle').textContent = '📋 REPORTY'; M.classList.add('open');
  const draw = () => {
    const g = f.games.find(x => x.gameId === st.game);
    const others = (g?.others || []).filter(o => !o.duo);
    if (g && (!st.target || !others.some(o => o.name === st.target))) st.target = pickTarget(g)?.name;
    const o = others.find(x => x.name === st.target);
    const dk = g && o ? g.gameId + '|' + o.name : null, deaths = dk ? deathCache[dk] : null;
    if (st.tab !== 'discord' && g && o && !deaths) deathDetails(g, o).then(draw).catch(() => { deathCache[dk] = []; draw(); });
    const txt = st.tab === 'discord' ? genDiscord(f, st.scope, st.game) : !g || !o ? 'Vyber hru a hráče.' : !deaths ? 'Načítám časy smrtí z timeline…' : st.tab === 'ingame' ? genIngame(g, o, st.lang, st.angry, deaths) : genTicket(g, o, st.lang, st.angry, deaths);
    const tabs = [['discord', '💬 Discord'], ['ingame', '🚨 Do reportu ve hře'], ['ticket', '🎫 Ticket na Riot']];
    const gameSel = `<select id="rgGame">${games.slice(0, 40).map(x => `<option value="${esc(x.gameId)}" ${x.gameId === st.game ? 'selected' : ''}>${x.win ? 'W' : 'L'} · ${fmtDate(x.gameCreation)} · ${esc(x.players.map(p => p.champion).join('+'))}</option>`).join('')}</select>`;
    $('modalBody').innerHTML = `<div class="rep">
      <div class="filters" style="margin:0 0 8px">${tabs.map(([k, n]) => `<button class="btn small" aria-pressed="${st.tab === k}" data-rt="${k}">${n}</button>`).join('')}</div>
      <div class="repform">
        ${st.tab === 'discord' ? `<label>Období <select id="rgScope">${[['game', 'Vybraná hra'], ['last', 'Poslední hra'], ['today', 'Dnešek'], ['week', '7 dní'], ['all', 'Všechno']].map(([k, n]) => `<option value="${k}" ${st.scope === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
        ${st.tab !== 'discord' || st.scope === 'game' ? `<label>Hra ${gameSel}</label>` : ''}
        ${st.tab !== 'discord' ? `<label>Hráč <select id="rgTarget">${others.map(x => `<option value="${esc(x.name)}" ${x.name === st.target ? 'selected' : ''}>${x.mine ? '🟢' : '🔴'} ${esc(x.champion)} · ${esc(x.name)} · ${x.k}/${x.d}/${x.a}</option>`).join('')}</select></label>
        <label>Jazyk <select id="rgLang"><option value="cs" ${st.lang === 'cs' ? 'selected' : ''}>Čeština</option><option value="en" ${st.lang === 'en' ? 'selected' : ''}>English</option></select></label>
        <label>Tón <select id="rgTone"><option value="0" ${!st.angry ? 'selected' : ''}>Věcný</option><option value="1" ${st.angry ? 'selected' : ''}>Naštvaný 😤</option></select></label>` : ''}
      </div>
      <textarea id="repText" readonly style="height:${st.tab === 'ticket' ? 230 : 120}px">${esc(txt)}</textarea>
      <div class="gactions"><button class="btn" id="repCopy">📋 KOPÍROVAT</button>${st.tab === 'ticket' ? '<a class="btn pink" target="_blank" rel="noopener" href="https://support-leagueoflegends.riotgames.com/hc/cs/requests/new">🎫 OTEVŘÍT RIOT SUPPORT</a>' : ''}<span class="muted small">${txt.length} znaků${st.tab === 'ingame' && txt.length > 250 ? ' · v reportu ve hře je místa málo, zkrať to' : ''}</span></div>
      ${st.tab !== 'discord' ? '<p class="muted small">Text je jen ze statistik hry. Chat ani úmysl tracker nevidí, tak nic nepřidávej, co se nestalo. Report s urážkami nebo vymyšlenými věcmi umí zabanovat i tebe.</p>' : ''}
    </div>`;
    $('modalBody').querySelectorAll('[data-rt]').forEach(b => (b.onclick = () => { st.tab = b.dataset.rt; draw(); }));
    const on = (id, fn) => { const el = $(id); if (el) el.onchange = () => { fn(el.value); draw(); }; };
    on('rgScope', v => (st.scope = v)); on('rgGame', v => { st.game = v; st.target = null; }); on('rgTarget', v => (st.target = v)); on('rgLang', v => (st.lang = v)); on('rgTone', v => (st.angry = v === '1'));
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
  const jump = (g, txt) => `<a href="#" onclick="jumpGame('${esc(g.gameId)}');return false" data-tip="Otevřít rozbor hry">${txt}</a>`;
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
        <div class="rating" data-tip="${esc('Průměr odhadů z jednotlivých her. ' + ratingTip({ tc: '∅', acc: '∅' }))}"><small>PRŮMĚRNĚ HRAJE JAKO</small><b>${idx != null ? esc(rankName(idx)) : '—'}</b><span>♟ ~${Math.round((elo || 1500) / 25) * 25} Elo${di != null ? ` · ${di > 0 ? '+' + di + ' div. nad' : di < 0 ? di + ' div. pod' : 'přesně na'} ranku ${esc(rankName(own))}` : ''}</span></div></div>
      <div class="sparkrow" data-tip="Přesnost v posledních hrách (zleva nejstarší)">${spark(chron.slice(-20).map(x => x.c.accuracy), '#81b64c')}<span>trend přesnosti</span></div>
      <div class="cnts">${Object.entries(GRADES).map(([k, v]) => `<div class="cnt" data-tip="${esc(v.sym + ' ' + v.label + ': ' + GRADE_DESC[k])}">${badge(k)}<b>${tot[k]}</b><small>${(tot[k] / rows.length).toFixed(1)}/hra</small></div>`).join('')}</div>
      <div class="chessfacts">
        <div><span>🛣 Lajna vs. zbytek hry</span><b>${lane != null ? Math.round(lane) : '—'} / ${late != null ? Math.round(late) : '—'}</b></div>
        <div><span>🏆 Přesnost ve výhrách / prohrách</span><b>${winAcc(true)} / ${winAcc(false)}</b></div>
        <div><span>⚔️ Přehrál lane soupeře / prohrál</span><b>${won}× / ${lost}×</b></div>
        ${best?.R ? `<div><span>👑 Nejlepší hra</span><b>${jump(best.g, esc(best.c.champion + ' · ' + best.R.rank))}</b></div>` : ''}
        ${worst?.R && worst !== best ? `<div><span>🪦 Nejhorší hra</span><b>${jump(worst.g, esc(worst.c.champion + ' · ' + worst.R.rank))}</b></div>` : ''}
      </div>
      ${brill ? `<div class="chl good">${badge(brill.kind, brill)} <b>Tah týdne:</b> ${jump(brill.g, esc(brill.time + ' ' + brill.title))} <span class="muted">(${esc(brill.g.players.find(p => p.name === n)?.champion || '')})</span><p>${esc(brill.comment)}</p></div>` : ''}
      ${blun ? `<div class="chl bad">${badge(blun.kind, blun)} <b>Hrubka týdne:</b> ${jump(blun.g, esc(blun.time + ' ' + blun.title))}<p>${esc(blun.comment)}${blun.better ? ' 💡 ' + esc(blun.better) : ''}</p></div>` : ''}
      ${topErr.length ? `<div class="chl"><b>🔁 Opakované chyby:</b> ${topErr.map(([k, v]) => `${esc(k)} <b>${v}×</b>`).join(' · ')}</div>` : ''}
    </div>`;
  }).join('');
  const both = games.filter(g => g.together && names.every(n => g.story.coach.players.some(x => x.name === n)));
  let duel = '';
  if (both.length && names.length === 2) {
    const w = names.map(n => both.filter(g => { const [a, b] = names.map(m => g.story.coach.players.find(x => x.name === m).accuracy); return n === names[0] ? a > b : b > a; }).length);
    duel = `<div class="duel" data-tip="Ve společných hrách: kdo měl vyšší coach přesnost">♟ DUEL V DUO HRÁCH: <b>${esc(nick(names[0]))} ${w[0]}</b> : <b>${w[1]} ${esc(nick(names[1]))}</b> <span class="muted">(${both.length} her)</span></div>`;
  }
  el.innerHTML = duel + `<div class="chessgrid">${cards}</div>`;
}


// ---------------------------------------------------------------- mobilní navigace: spodní lišta + vysouvací menu
function initMobileNav() {
  const nav = $('nav'); if (!nav || $('mnav')) return;
  const links = [...nav.querySelectorAll('a[href^="#"]')].map(a => { const [ic, ...t] = a.textContent.trim().split(' '); return { href: a.getAttribute('href'), ic, t: t.join(' ') }; });
  const main = ['#prasesec', '#chesssec', '#histsec', '#feedsec'].map(h => links.find(l => l.href === h)).filter(Boolean);
  const bar = document.createElement('nav'); bar.id = 'mnav';
  bar.innerHTML = main.map(l => `<a href="${l.href}"><i>${l.ic}</i><span>${esc(l.t)}</span></a>`).join('') + '<button type="button" id="mnavMore"><i>☰</i><span>Víc</span></button>';
  const sheet = document.createElement('div'); sheet.id = 'msheet';
  sheet.innerHTML = `<div class="mback"></div><div class="mpanel"><div class="mgrab"></div><div class="mtitle">KAM V MANÉŽI?</div>
    <div class="mgrid">${links.map(l => `<a href="${l.href}"><i>${l.ic}</i><span>${esc(l.t)}</span></a>`).join('')}</div>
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
    document.querySelectorAll('#mnav a, #msheet a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === h));
    $('mnavMore').classList.toggle('on', !main.some(l => l.href === h)); }), { rootMargin: '-40% 0px -55% 0px' });
  links.forEach(l => { const s = document.querySelector(l.href); if (s) io.observe(s); });
  // lišta se schová při scrollu dolů, ukáže při scrollu nahoru
  let last = scrollY; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - last) > 12) { bar.classList.toggle('hide', y > last && y > 300 && !sheet.classList.contains('open')); last = y; } }, { passive: true });
}

export function initExtra() {
  window.openReport = openReport2;
  initMobileNav();
  setInterval(renderChess, 2500); setTimeout(renderChess, 800);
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
