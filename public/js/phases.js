// Fáze hry: lane fáze (0–14), mid game (14–25), late game (25+). Pro každého z vašeho týmu
// killy/smrti/asistence, damage na championy a gold proti lane soupeři na konci fáze.
// Z toho faktor viny: kdo vyhrál lajnu a držel se v mid game, nemůže za prohru v late game.
const NICK = { majmi: 'Majmi', kruci: 'Renho' };
export const PH = [['lane', 'Lane fáze', 0, 14], ['mid', 'Mid game', 14, 25], ['late', 'Late game', 25, 999]];
export function gamePhases(match, timeline, duoPuuids, story) {
  if (!story) return;
  const info = match.info, frames = timeline.info.frames || [];
  const duo = info.participants.filter(p => duoPuuids.includes(p.puuid));
  if (!duo.length) return;
  const T = duo[0].teamId, kills = frames.flatMap(f => f.events || []).filter(e => e.type === 'CHAMPION_KILL');
  const last = frames.length - 1, fi = m => Math.min(last, m);
  const pf = (i, pid) => frames[i]?.participantFrames?.[pid];
  const dmg = (pid, a, b) => { const x = pf(fi(b), pid)?.damageStats?.totalDamageDoneToChampions, y = pf(fi(a), pid)?.damageStats?.totalDamageDoneToChampions ?? 0; return x == null ? null : Math.max(0, x - y); };
  const ours = info.participants.filter(p => p.teamId === T);
  const players = ours.map(p => {
    const opp = info.participants.find(o => o.teamId !== T && o.teamPosition && o.teamPosition === p.teamPosition);
    const row = { key: duoPuuids.includes(p.puuid) ? p.riotIdGameName : 'r:' + (p.teamPosition || 'X'), name: duoPuuids.includes(p.puuid) ? NICK[String(p.riotIdGameName).toLowerCase()] || p.riotIdGameName : p.riotIdGameName, champion: p.championName, role: p.teamPosition, duo: duoPuuids.includes(p.puuid) };
    for (const [k, , a, b] of PH) {
      if (a * 60000 > info.gameDuration * 1000) { row[k] = null; continue; }
      const w = kills.filter(e => e.timestamp >= a * 60000 && e.timestamp < b * 60000);
      const end = fi(b);
      row[k] = {
        k: w.filter(e => e.killerId === p.participantId).length, d: w.filter(e => e.victimId === p.participantId).length,
        a: w.filter(e => (e.assistingParticipantIds || []).includes(p.participantId)).length,
        dmg: dmg(p.participantId, a, b),
        gold: opp && pf(end, p.participantId) && pf(end, opp.participantId) ? pf(end, p.participantId).totalGold - pf(end, opp.participantId).totalGold : null,
        oppK: opp ? w.filter(e => e.killerId === opp.participantId).length : null
      };
    }
    return row;
  });
  for (const [k] of PH) { const tot = players.reduce((s, r) => s + (r[k]?.dmg || 0), 0); for (const r of players) if (r[k]) r[k].share = tot ? Math.round((r[k].dmg || 0) / tot * 100) : null; }
  const teamGold = k => { const i = fi(PH.find(p => p[0] === k)[3]); let s = 0; for (const [pid, f] of Object.entries(frames[i]?.participantFrames || {})) { const p = info.participants.find(x => String(x.participantId) === pid); if (p) s += (p.teamId === T ? 1 : -1) * f.totalGold; } return s; };
  const win = duo[0].win;
  const factor = {};
  for (const r of players) {
    const L = r.lane, M = r.mid, teamK = players.reduce((s, x) => s + (x.lane?.k || 0), 0);
    const wonLane = L && ((L.gold ?? 0) >= 500 || (L.k >= 3 && L.k >= 2 * L.d) || (teamK >= 3 && L.k * 2 >= teamK));
    const midOk = !M || (M.gold ?? 0) >= -300 || (M.share ?? 0) >= 25;
    r.verdict = wonLane && midOk ? 'carry' : wonLane ? 'lane' : L && (L.gold ?? 0) <= -1500 ? 'lost' : 'ok';
    if (!win) factor[r.key] = r.verdict === 'carry' ? 0.1 : r.verdict === 'lane' ? 0.7 : 1;
  }
  story.phases = { players, team: Object.fromEntries(PH.filter(([, , a]) => a * 60000 <= info.gameDuration * 1000).map(([k]) => [k, teamGold(k)])), factor };
  if (!win) for (const r of players.filter(x => x.verdict === 'carry')) {
    const others = players.filter(x => x !== r), oD = others.reduce((s, x) => s + (x.lane?.d || 0) + (x.mid?.d || 0), 0);
    story.narrative.push({ t: 25 * 60000 + 5, time: '25:00', icon: '🧱', title: `ZBYTEK TÝMU GAP (${r.name.toUpperCase()} TO NESL)`, text: `${r.name} (${r.champion}) vyhrál lajnu (do 14:00 ${r.lane.k}/${r.lane.d}/${r.lane.a}${r.lane.gold != null ? `, ${r.lane.gold >= 0 ? '+' : ''}${r.lane.gold} goldu na soupeře` : ''}) a v mid game ${r.mid ? `${r.mid.k}/${r.mid.d}/${r.mid.a}, ${r.mid.share ?? '?'} % damage týmu` : 'už hra skončila'}. Zbytek týmu měl do 25. minuty dohromady ${oD} smrtí. Tohle není ${r.role === 'BOTTOM' ? 'ADC' : (r.role || '').toLowerCase()} gap, tohle je zbytek týmu gap. Lajnu vyhrál, hru prohrál zbytek týmu, takže vina jde na ně (jeho se krátí na 10 %).`, who: null, weight: 0, tone: 'good' });
  }
  // Jedna prohraná lajna se nesmí počítat čtyřikrát (GAP + smrti do 15. minuty + prohraná 2v2 + solo killy).
  // Pro každého hráče se z lane-fáze bere nejtěžší položka celá a ostatní jen na 35 %.
  // A když lajna padla bez pomoci junglera nebo kvůli gankům, většina téhle viny jde pryč.
  const LANE = /( GAP$|DO 15\. MINUTY$|^BOT 2v2 PROHRÁNO|SOLO-KILLNUT)/;
  const noJg = story.narrative.some(n => /^JUNGLER (U DRAKA|NA BOT NEPŘIŠEL)/.test(n.title));
  const ganked = role => story.narrative.some(n => n.title.startsWith(`${{ TOP: 'TOP', MIDDLE: 'MID', BOTTOM: 'BOT', UTILITY: 'BOT' }[role]}: `) && /GANKŮ OD NICH/.test(n.title));
  const byWho = {};
  for (const n of story.narrative) if (n.who && n.weight > 0 && LANE.test(n.title)) (byWho[n.who] ||= []).push(n);
  for (const [who, list] of Object.entries(byWho)) {
    const p = players.find(x => x.key === who), role = p?.role;
    list.sort((a, b) => b.weight - a.weight);
    let mult = 1, why = [];
    if (noJg && (role === 'BOTTOM' || role === 'UTILITY')) { mult *= 0.85; why.push('2v2 bez pomoci junglera'); }
    if (role && ganked(role)) { mult *= 0.7; why.push('enemy jungler tam gankoval víc'); }
    list.forEach((n, i) => {
      const w0 = n.weight; n.weight = +((i ? w0 * 0.35 : w0) * mult).toFixed(2);
      if (i === 0 && why.length) n.text += ` (Vina krácena: ${why.join(', ')}.)`;
    });
  }
  story.laneDedup = true;
  story.narrative.sort((a, b) => a.t - b.t);
}

// Když support opustil ADC, část prohrané botlane (gap, prohraná 2v2, smrti do 15.) se přesune na supporta.
// af = (podíl supportu na smrtích ADC + 0,25 × minuty, kdy byl jinde) / smrti ADC v lane fázi, max 0,9.
export function supportShift(story) {
  const S = story?.coach?.support, A = S?.abandon;
  if (!A) return;
  const adcRow = story.phases?.players.find(p => p.role === 'BOTTOM');
  if (!adcRow || adcRow.key === S.who) return;
  const ld = Math.max(1, adcRow.lane?.d || A.adc2v1 || 1);
  const af = Math.min(0.9, ((A.share || 0) + 0.25 * (A.min || 0)) / ld);
  A.af = +af.toFixed(2);
  if (af < 0.2) return;
  const LANE = /( GAP$|DO 15\. MINUTY$|^BOT 2v2 PROHRÁNO)/;
  let moved = 0;
  for (const n of story.narrative) if (n.who === adcRow.key && n.weight > 0 && LANE.test(n.title)) {
    const d = n.weight * af; n.weight = +(n.weight - d).toFixed(2); moved += d;
    n.text += ` (${Math.round(af * 100)} % téhle viny jde za supportem, který na botu nebyl.)`;
  }
  story.narrative.push({ t: 15 * 60000 + 3, time: '15:00', icon: '🚪', title: 'SUP GAP', text: `${S.name} nechal ADC (${adcRow.champion}) na botu samotného. Podle rovnice (podíl na smrtích ADC ${A.share} + ${A.min} min jinde, na ${ld} smrtí ADC v lane fázi) jde ${Math.round(af * 100)} % prohrané botlane za supportem, ne za ADC.`, who: S.who, weight: +moved.toFixed(2), tone: 'bad' });
  if (af >= 0.5) { story.tags = (story.tags || []).filter(t => t !== 'BOT GAP' && t !== 'LANE GAP'); story.tags.includes('SUP GAP') || story.tags.push('SUP GAP'); }
  story.narrative.sort((a, b) => a.t - b.t);
}

// Engage support (hook, Leona E…) začne fight, umře jako první a tým ho prohraje: vina jde za supportem.
// Riot neukládá, koho kdo hooknul, takže poznáme jen fight, který začal smrtí supportu a skončil prohrou.
const ENGAGE = new Set(['Blitzcrank', 'Thresh', 'Nautilus', 'Leona', 'Pyke', 'Rell', 'Alistar', 'Rakan', 'Maokai', 'Amumu', 'Braum', 'TahmKench']);
export function supportEngage(match, timeline, duoPuuids, story) {
  const ps = match?.info?.participants; if (!ps || !story?.narrative) return;
  const me = ps.find(p => duoPuuids.includes(p.puuid)); if (!me) return;
  const team = me.teamId, sup = ps.find(p => p.teamId === team && p.teamPosition === 'UTILITY');
  if (!sup || !ENGAGE.has(sup.championName)) return;
  const P = Object.fromEntries(ps.map(p => [p.participantId, p]));
  const kills = (timeline?.info?.frames || []).flatMap(f => f.events || []).filter(e => e.type === 'CHAMPION_KILL').sort((a, b) => a.timestamp - b.timestamp);
  const fights = [];
  for (const k of kills) {
    const f = fights[fights.length - 1], d = f && Math.hypot(k.position.x - f.x, k.position.y - f.y);
    if (f && k.timestamp - f.last <= 12000 && d <= 3000) { f.ks.push(k); f.last = k.timestamp; } else fights.push({ ks: [k], last: k.timestamp, x: k.position.x, y: k.position.y });
  }
  const supDuo = duoPuuids.includes(sup.puuid), who = supDuo ? sup.riotIdGameName : 'r:UTILITY';
  const clock = t => `${Math.floor(t / 60000)}:${String(Math.floor(t / 1000) % 60).padStart(2, '0')}`;
  let n = 0, total = 0;
  for (const f of fights) {
    const ours = f.ks.filter(k => P[k.victimId]?.teamId === team), theirs = f.ks.filter(k => P[k.victimId]?.teamId !== team);
    if (!ours.length || ours[0].victimId !== sup.participantId || ours.length < 3 || ours.length - theirs.length < 2 || ours[0] !== f.ks[0]) continue;
    const by = {}; ours.forEach(k => { const c = P[k.killerId]?.championName; if (c) by[c] = (by[c] || 0) + 1; });
    const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    const w = +(0.5 * (ours.length - 1)).toFixed(2); n++; total += w;
    story.narrative.push({ t: ours[0].timestamp, time: clock(ours[0].timestamp), icon: '🪝', title: `ŠPATNÝ ENGAGE (${sup.championName.toUpperCase()})`, text: `${sup.riotIdGameName} (${sup.championName}) umřel ve fightu jako první a hned po něm padli ${ours.slice(1).map(k => P[k.victimId].championName).join(', ')}. Fight jste prohráli ${theirs.length}:${ours.length}${top && top[1] >= 2 ? `, ${top[0]} z toho vzal${/a$|ah$/.test(top[0]) ? 'a' : ''} ${top[1]} killy` : ''}. Riot nezaznamenává, koho kdo hooknul, ale fight začal smrtí supportu, takže vina za ostatní smrti v něm jde hlavně za ním.`, who, weight: w, tone: 'bad' });
    // smrti ostatních v tomhle fightu se ostatním krátí
    const dead = new Set(ours.slice(1).map(k => k.timestamp));
    story.narrative.forEach(b => { if (b.who && b.who !== who && b.weight > 0 && [...dead].some(t => Math.abs((b.t || 0) - t) <= 3000)) b.weight = +(b.weight * 0.4).toFixed(2); });
  }
  if (n) { story.engage = { n, total, champ: sup.championName }; story.tags = story.tags || []; n >= 2 && !story.tags.includes('HOOK DO PRDELE') && story.tags.push('HOOK DO PRDELE'); }
}

// Jungler a ganky: 2v2 bez enemy junglera není automaticky vina našeho junglera (nemůže být všude).
// Když ale enemy jungler gankne a náš jungler byl blízko a nepřišel, nebo celou dobu nic nedělal, je to jeho chyba.
export function jungleAccountability(match, timeline, duoPuuids, story) {
  const ps = match?.info?.participants; if (!ps || !story?.narrative) return;
  const me = ps.find(p => duoPuuids.includes(p.puuid)); if (!me) return;
  const team = me.teamId, J = ps.find(p => p.teamId === team && p.teamPosition === 'JUNGLE'), EJ = ps.find(p => p.teamId !== team && p.teamPosition === 'JUNGLE');
  // 1) čistá 2v2 bez enemy junglera: vina junglera jen malá
  for (const b of story.narrative) if (/^JUNGLER (U DRAKA, BOT UMÍRAL|NA BOT NEPŘIŠEL)/.test(b.title) && b.weight > 0) {
    b.weight = +(b.weight * 0.3).toFixed(2);
    b.text += ' (Byly to 2v2 bez enemy junglera. Jungler nemůže být všude, takže mu jde jen malá část viny.)';
  }
  if (!J || !EJ) return;
  const P = Object.fromEntries(ps.map(p => [p.participantId, p]));
  const frames = timeline?.info?.frames || [], evs = frames.flatMap(f => f.events || []);
  const kills = evs.filter(e => e.type === 'CHAMPION_KILL').sort((a, b) => a.timestamp - b.timestamp);
  const epics = evs.filter(e => e.type === 'ELITE_MONSTER_KILL');
  const posAt = (pid, t) => { const i = Math.min(frames.length - 1, Math.floor(t / 60000)), a = frames[i]?.participantFrames?.[pid]?.position, b = frames[i + 1]?.participantFrames?.[pid]?.position; if (!a) return null; if (!b) return a; const f = (t - i * 60000) / 60000; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; };
  const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 99999);
  const BASE = [6, 6, 8, 8, 10, 12, 16, 21, 26, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5];
  const lvl = (pid, t) => frames[Math.min(frames.length - 1, Math.floor(t / 60000))]?.participantFrames?.[pid]?.level || 1;
  const deadAt = (pid, t) => kills.some(k => k.victimId === pid && k.timestamp <= t && k.timestamp + BASE[Math.min(17, lvl(pid, k.timestamp) - 1)] * 1000 > t);
  const inv = (pid, k) => k.killerId === pid || (k.assistingParticipantIds || []).includes(pid);
  const clock = t => `${Math.floor(t / 60000)}:${String(Math.floor(t / 1000) % 60).padStart(2, '0')}`;
  const who = duoPuuids.includes(J.puuid) ? J.riotIdGameName : 'r:JUNGLE';
  // enemy ganky: kill na našem laneru do 14:00, u kterého byl enemy jungler
  const ganks = [];
  for (const k of kills) {
    if (k.timestamp > 14 * 60000 || P[k.victimId]?.teamId !== team || k.victimId === J.participantId || !inv(EJ.participantId, k)) continue;
    const g = ganks[ganks.length - 1];
    if (g && k.timestamp - g.t <= 15000 && dist(k.position, g.pos) < 3000) g.ks.push(k); else ganks.push({ t: k.timestamp, pos: k.position, ks: [k] });
  }
  let near = 0, idle = 0, counter = 0, w = 0;
  for (const g of ganks) {
    if (deadAt(J.participantId, g.t)) continue;
    const jp = posAt(J.participantId, g.t), d = dist(jp, g.pos);
    const answered = kills.some(k => Math.abs(k.timestamp - g.t) <= 15000 && inv(J.participantId, k) && dist(k.position, g.pos) < 3500);
    const victims = g.ks.map(k => P[k.victimId].championName).join(', ');
    if (answered) { counter++; story.narrative.push({ t: g.t + 2, time: clock(g.t), icon: '🛡', title: 'COUNTER-GANK', text: `${EJ.championName} gankoval (${victims}) a ${J.championName} přišel odpovědět. Takhle se to dělá.`, who, weight: 0, tone: 'good' }); continue; }
    if (d <= 5000) {
      near++; const ww = 0.9 * g.ks.length; w += ww;
      story.narrative.push({ t: g.t + 2, time: clock(g.t), icon: '🙈', title: 'NECOUNTEROVAL GANK', text: `${EJ.championName} gankoval a padl${g.ks.length > 1 ? 'i' : ''} ${victims}. ${J.riotIdGameName} (${J.championName}) byl živý a jen ${(d / 1000).toFixed(1)}k jednotek daleko, takže mohl přijít na counter-gank, ale nepřišel.`, who, weight: +ww.toFixed(2), tone: 'bad' });
      continue;
    }
    // daleko: vyměnil to aspoň jinde (kill, asistence, objektiv do minuty)?
    const traded = kills.some(k => Math.abs(k.timestamp - g.t) <= 60000 && inv(J.participantId, k) && P[k.victimId]?.teamId !== team) || epics.some(e => Math.abs(e.timestamp - g.t) <= 60000 && (e.killerId === J.participantId || (e.assistingParticipantIds || []).includes(J.participantId)));
    if (traded) continue;
    idle++; const ww = 0.5 * g.ks.length; w += ww;
    story.narrative.push({ t: g.t + 2, time: clock(g.t), icon: '😴', title: 'ENEMY JG GANKOVAL, NÁŠ NIC', text: `${EJ.championName} gankoval a padl${g.ks.length > 1 ? 'i' : ''} ${victims}. ${J.championName} byl na druhé straně mapy, což samo o sobě nevadí, ale za minutu před ani po tom nic nevyměnil: žádný kill, žádný objektiv.`, who, weight: +ww.toFixed(2), tone: 'bad' });
  }
  story.jgGanks = { ganks: ganks.length, counter, near, idle, weight: +w.toFixed(2) };
  story.tags = story.tags || [];
  if (near >= 2 && !story.tags.includes('NULA COUNTERGANKŮ')) story.tags.push('NULA COUNTERGANKŮ');
}

// „BOT 2v2 PROHRÁNO“ počítá smrti obou bot lanerů, ale celá vina šla na jednoho (duo hráče).
// Rozdělíme ji podle toho, kdo v těch 2v2 umíral. ADC, který svůj souboj s ADC vyhrával, dostane jen polovinu svého dílu.
export function botSplit(match, timeline, duoPuuids, story) {
  const ps = match?.info?.participants; if (!ps || !story?.narrative) return;
  const me = ps.find(p => duoPuuids.includes(p.puuid)); if (!me) return;
  const team = me.teamId, adc = ps.find(p => p.teamId === team && p.teamPosition === 'BOTTOM'), sup = ps.find(p => p.teamId === team && p.teamPosition === 'UTILITY');
  if (!adc || !sup) return;
  const b = story.narrative.find(n => /^BOT 2v2 PROHR/.test(n.title)); if (!b || !(b.weight > 0)) return;
  const kills = (timeline?.info?.frames || []).flatMap(f => f.events || []).filter(e => e.type === 'CHAMPION_KILL' && e.timestamp < 15 * 60000);
  const times = (b.text.match(/\((\d+:\d\d(?:, \d+:\d\d)*)\)/)?.[1] || '').split(', ').map(x => { const [m, s] = x.split(':').map(Number); return (m * 60 + s) * 1000; });
  let a = 0, s = 0;
  for (const t of times) { const k = kills.find(k => Math.abs(k.timestamp - t) < 1000 && (k.victimId === adc.participantId || k.victimId === sup.participantId)); if (!k) continue; k.victimId === adc.participantId ? a++ : s++; }
  if (a + s === 0) return;
  // vyhrával ADC svůj souboj? (víc killů na enemy ADC/supportovi než smrtí v lajně)
  const enemyBot = new Set(ps.filter(p => p.teamId !== team && ['BOTTOM', 'UTILITY'].includes(p.teamPosition)).map(p => p.participantId));
  const adcKills = kills.filter(k => k.killerId === adc.participantId && enemyBot.has(k.victimId)).length;
  const adcWon = adcKills >= a && a <= s;
  const W = b.weight, wA = W * (a / (a + s)) * (adcWon ? 0.5 : 1), wS = W * (s / (a + s));
  const who = p => (duoPuuids.includes(p.puuid) ? p.riotIdGameName : 'r:' + p.teamPosition);
  b.who = who(adc); b.weight = +wA.toFixed(2);
  // ADC v těch 2v2 vůbec neumřel, nebo lajnu vyhrával: „prohráno“ by byla lež
  if (a === 0 || adcWon) { b.title = a === 0 ? `BOT 2v2: UMÍRAL JEN SUPPORT (${s}×)` : `BOT 2v2: UMÍRAL HLAVNĚ SUPPORT (${s}×)`; b.icon = '🩸'; if (a === 0) { b.weight = 0; b.tone = 'neutral'; } }
  b.text += ` Smrti v těch 2v2: ${adc.championName} ${a}×, ${sup.championName} ${s}×${adcWon ? `. ${adc.championName} přitom svůj souboj vyhrával (${adcKills} ${adcKills === 1 ? 'kill' : adcKills < 5 ? 'killy' : 'killů'} na botlane), takže jeho díl je poloviční` : ''}.`;
  if (wS > 0) story.narrative.push({ t: b.t + 1, time: b.time, icon: '🩸', title: `SUPPORT UMÍRAL V 2v2 (${s}×)`, text: `${sup.riotIdGameName} (${sup.championName}) umřel v prohraných 2v2 na botu ${s}× z ${a + s}. Tahle část viny za prohranou lajnu jde za ním.`, who: who(sup), weight: +wS.toFixed(2), tone: 'bad' });
  story.botSplit = { adcDeaths: a, supDeaths: s, adcKills, adcWon };
  if (s >= 2 * Math.max(1, a) || (adcWon && s > a)) { story.tags = (story.tags || []).filter(t => t !== 'BOT GAP'); story.tags.includes('SUP GAP') || story.tags.push('SUP GAP'); }
}

// Jungler nese největší tlak na mapě (objektivy, ganky, countery, tempo). Když hru přitom nesl,
// nemá dostávat většinu viny jen proto, že všechny objektivy počítáme za něj. Domino po objektivu jde za týmem.
export function junglePressure(story) {
  if (!story?.narrative) return;
  const jg = story.phases?.players?.find(p => p.role === 'JUNGLE'); if (!jg) return;
  const v = jg.verdict, f = v === 'carry' ? 0.35 : v === 'lane' ? 0.6 : 0.85;
  const why = v === 'carry' ? 'hru nesl' : v === 'lane' ? 'svoji část mapy vyhrával' : null;
  for (const b of story.narrative) {
    if (b.title === 'DOMINO EFEKT' && b.who === jg.key) { b.who = 'team'; continue; }
    if (b.who !== jg.key || !(b.weight > 0)) continue;
    b.weight = +(b.weight * f).toFixed(2);
    if (why && !b.text.includes('(Jungler')) b.text += ` (Jungler má na mapě největší tlak a ${why}, takže tahle vina je krácená.)`;
  }
  story.jgPressure = { key: jg.key, verdict: v, f };
}

// Co bylo dobré: multikilly, first blood, shutdowny, solo killy duo hráčů, objektivy a věže pro vás, ace.
export function goodMoments(match, timeline, duoPuuids, story) {
  const ps = match?.info?.participants; if (!ps || !story?.narrative) return;
  const me = ps.find(p => duoPuuids.includes(p.puuid)); if (!me) return;
  const team = me.teamId, P = Object.fromEntries(ps.map(p => [p.participantId, p]));
  const evs = (timeline?.info?.frames || []).flatMap(f => f.events || []);
  const clock = t => `${Math.floor(t / 60000)}:${String(Math.floor(t / 1000) % 60).padStart(2, '0')}`;
  const who = p => (duoPuuids.includes(p.puuid) ? p.riotIdGameName : 'r:' + (p.teamPosition || 'TEAM'));
  const nm = p => (duoPuuids.includes(p.puuid) ? ({ majmi: 'Majmi', kruci: 'Renho' }[String(p.riotIdGameName).toLowerCase()] || p.riotIdGameName) : p.riotIdGameName) + ` (${p.championName})`;
  const add = (t, icon, title, text, p) => { if (story.narrative.some(n => n.title === title && Math.abs((n.t || 0) - t) < 20000)) return; story.narrative.push({ t, time: clock(t), icon, title, text, who: p ? who(p) : 'team', weight: 0, tone: 'good' }); };
  const MULTI = { 2: 'DOUBLE KILL', 3: 'TRIPLE KILL', 4: 'QUADRA KILL', 5: 'PENTAKILL' };
  for (const e of evs) {
    const k = P[e.killerId];
    if (e.type === 'CHAMPION_SPECIAL_KILL' && k?.teamId === team) {
      if (e.killType === 'KILL_MULTI' && e.multiKillLength >= 2) add(e.timestamp, '🔥', MULTI[Math.min(5, e.multiKillLength)], `${nm(k)} dal ${MULTI[Math.min(5, e.multiKillLength)].toLowerCase()}.`, k);
      if (e.killType === 'KILL_FIRST_BLOOD') add(e.timestamp, '🩸', 'FIRST BLOOD PRO VÁS', `${nm(k)} vzal first blood.`, k);
      if (e.killType === 'KILL_ACE') add(e.timestamp, '🧹', 'ACE', 'Celý enemy tým na šedé obrazovce. Tohle je moment na objektiv.', null);
    }
    if (e.type === 'CHAMPION_KILL' && k?.teamId === team) {
      if ((e.shutdownBounty || 0) >= 700) add(e.timestamp, '💰', `SHUTDOWN (${e.shutdownBounty} g)`, `${nm(k)} sebral shutdown za ${e.shutdownBounty} goldu na ${P[e.victimId]?.championName}.`, k);
      else if (duoPuuids.includes(k.puuid) && !(e.assistingParticipantIds || []).length && e.timestamp < 14 * 60000 && P[e.victimId]?.teamPosition === k.teamPosition) add(e.timestamp, '🗡', 'SOLO KILL', `${nm(k)} sám zabil svého lane soupeře (${P[e.victimId]?.championName}).`, k);
    }
    if (e.type === 'ELITE_MONSTER_KILL' && (e.killerTeamId ?? P[e.killerId]?.teamId) === team && e.monsterType !== 'HORDE') {
      const n = e.monsterType === 'BARON_NASHOR' ? 'BARON' : e.monsterType === 'RIFTHERALD' ? 'HERALD' : e.monsterType === 'ATAKHAN' ? 'ATAKHAN' : (e.monsterSubType || 'DRAK').replace('_DRAGON', '').replace('ELDER', 'ELDER') + ' DRAK';
      add(e.timestamp, '🐉', `${n} PRO VÁS`, `${P[e.killerId] ? nm(P[e.killerId]) + ' vzal' : 'Tým vzal'} ${n.toLowerCase()}.`, P[e.killerId] || null);
    }
    if (e.type === 'BUILDING_KILL' && e.teamId !== team && k && duoPuuids.includes(k.puuid) && e.buildingType === 'TOWER_BUILDING') add(e.timestamp, '🏰', 'VĚŽ', `${nm(k)} sundal věž (${(e.laneType || '').replace('_LANE', '').toLowerCase()}).`, k);
  }
}

// Přesnější timeline: ke každé špatné události, kde někdo z vás umřel, přidá kdo kolik damage dal.
export function enrichDamage(match, timeline, duoPuuids, story) {
  const ps = match?.info?.participants; if (!ps || !story?.narrative) return;
  const me = ps.find(p => duoPuuids.includes(p.puuid)); if (!me) return;
  const team = me.teamId, P = Object.fromEntries(ps.map(p => [p.participantId, p]));
  const kills = (timeline?.info?.frames || []).flatMap(f => f.events || []).filter(e => e.type === 'CHAMPION_KILL' && P[e.victimId]?.teamId === team);
  const clock = t => `${Math.floor(t / 60000)}:${String(Math.floor(t / 1000) % 60).padStart(2, '0')}`;
  const toSec = x => { const [m, s] = x.split(':').map(Number); return (m * 60 + s) * 1000; };
  const dmgLine = k => {
    const by = {};
    for (const d of k.victimDamageReceived || []) {
      const p = d.participantId && P[d.participantId], key = p ? p.championName : /turret/i.test(d.name || '') ? 'věž' : null; if (!key) continue;
      by[key] = (by[key] || 0) + (d.physicalDamage || 0) + (d.magicDamage || 0) + (d.trueDamage || 0);
    }
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, v]) => v >= 50);
    return top.length ? `${clock(k.timestamp)} ${P[k.victimId].championName} ← ${top.map(([n, v]) => `${n} ${Math.round(v)}`).join(' · ')}` : null;
  };
  for (const b of story.narrative) {
    if (b.tone !== 'bad' || b.dmgAdded) continue;
    const tx = (b.text.match(/\b\d{1,2}:\d\d\b/g) || []).map(toSec), times = tx.length ? [...new Set(tx)] : [b.t || 0];
    // čí smrti: 2v2/bot → ADC a support, beat konkrétního hráče → jen jeho, jinak kdokoli z týmu
    const pOf = w => ps.find(p => p.teamId === team && (w === p.riotIdGameName || w === 'r:' + p.teamPosition));
    const vic = /2v2|BOT/.test(b.title) ? new Set(ps.filter(p => p.teamId === team && ['BOTTOM', 'UTILITY'].includes(p.teamPosition)).map(p => p.participantId)) : pOf(b.who) && !/JUNGLER|GANK|DRAK|HERALD|BARON|OBJEKT/.test(b.title) ? new Set([pOf(b.who).participantId]) : null;
    const ks = []; for (const t of times) { const k = kills.find(k => Math.abs(k.timestamp - t) < 1500 && !ks.includes(k) && (!vic || vic.has(k.victimId))); k && ks.push(k); }
    const lines = ks.slice(0, 3).map(dmgLine).filter(Boolean);
    if (lines.length) { b.text += ` 💥 Damage: ${lines.join('; ')}${ks.length > 3 ? ' …' : ''}.`; b.dmgAdded = true; }
  }
}

// Bez nesmyslů: top bez teleportu nemá co dělat u draka; support dostává plnou vinu.
export function fairness(match, duoPuuids, story) {
  const ps = match?.info?.participants; if (!ps || !story?.narrative) return;
  const me = ps.find(p => duoPuuids.includes(p.puuid)); if (!me) return;
  const team = me.teamId, top = ps.find(p => p.teamId === team && p.teamPosition === 'TOP'), sup = ps.find(p => p.teamId === team && p.teamPosition === 'UTILITY');
  const key = p => (p ? (duoPuuids.includes(p.puuid) ? p.riotIdGameName : 'r:' + p.teamPosition) : null);
  const tp = p => [p.summoner1Id, p.summoner2Id].includes(12);
  if (top && !tp(top)) for (const b of story.narrative) {
    if (b.who === key(top) && b.weight > 0 && /^MRTVÝ, KDYŽ SE HRÁLO O (?!ELDER).*DRAK/.test(b.title)) { b.weight = 0; b.tone = 'neutral'; b.text += ` ${top.championName} nemá teleport, takže u draka stejně nemá co dělat. Bez viny.`; }
  }
  // Impakt role: každá role odpovídá za něco jiného. Support za vizi, roam, engage a peel a za objektivy (je u nich s junglerem),
  // jeho smrt ale stojí míň goldu než smrt carry. ADC/mid nesou damage, takže jejich smrti bolí víc. Top je na ostrově.
  const CAT = [
    ['tým', /VIZE|NEROAMUJE|ENGAGE|ODEŠEL OD ADC|PASIVNÍ|ŽÁDNÉ CC|SÁM \dv\d|UTEKL/],
    ['objektivy', /DRAK|BARON|HERALD|SOUL|NEPŘIŠEL/],
    ['smrti', /SOLO-KILLNUT|UMÍR|PROHRÁNO|DO \d+\. MINUTY|GAP|DIFF|BOD ZLOMU|THROW/],
  ];
  const K = {
    tým:       { UTILITY: 1.5, JUNGLE: 1.2, MIDDLE: 0.9, TOP: 0.7, BOTTOM: 0.7 },
    objektivy: { JUNGLE: 1.3, UTILITY: 1.15, MIDDLE: 1.0, BOTTOM: 0.9, TOP: 0.7 },
    smrti:     { MIDDLE: 1.1, BOTTOM: 1.1, JUNGLE: 1.0, TOP: 0.9, UTILITY: 0.85 },
  };
  for (const b of story.narrative) {
    if (b.tone !== 'bad' || !(b.weight > 0) || b.impact) continue;
    const p = ps.find(p => p.teamId === team && key(p) === b.who); if (!p) continue;
    const c = CAT.find(([, re]) => re.test(b.title)); if (!c) continue;
    const k = K[c[0]][p.teamPosition] ?? 1; if (k === 1) continue;
    b.weight = +(b.weight * k).toFixed(2); b.impact = { cat: c[0], k };
  }
}
