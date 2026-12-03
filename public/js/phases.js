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
    if (noJg && (role === 'BOTTOM' || role === 'UTILITY')) { mult *= 0.6; why.push('2v2 bez pomoci junglera'); }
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
