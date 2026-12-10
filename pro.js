// Faker (Hide on bush#KR1) – skutečný šachový rozbor jeho ranked her na KR od 10. 12. 2026.
import { analyzeCoach } from './public/js/coach.js';
export const PRO = { name: 'Hide on bush', tag: 'KR1', nick: 'Faker', routing: 'asia', since: Date.parse('2026-12-10T00:00:00+01:00') };
let memo = null;
export async function proStats({ cached }) {
  if (memo && Date.now() - memo.t < 10 * 60e3) return memo.out;
  const acc = JSON.parse(await cached(`acc_${PRO.name}#${PRO.tag}`.toLowerCase(), 86400 * 7, `https://${PRO.routing}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(PRO.name)}/${encodeURIComponent(PRO.tag)}`));
  const p = acc.puuid; if (!p) throw new Error('Faker nenalezen');
  const base = `https://${PRO.routing}.api.riotgames.com/lol/match/v5/matches`;
  const since = JSON.parse(await cached(`proids_${p}`, 600, `${base}/by-puuid/${p}/ids?queue=420&startTime=${Math.floor(PRO.since / 1e3)}&count=40`));
  // dokud od startu nic nehrál, ukážeme poslední 3 hry jako „před startem“
  const pre = since.length ? [] : JSON.parse(await cached(`proidsl_${p}`, 3600, `${base}/by-puuid/${p}/ids?queue=420&count=3`));
  const one = async (id, budget) => {
    try {
      const m = JSON.parse(await cached('m_' + id, -1, `${base}/${id}`));
      const me = m.info.participants.find(x => x.puuid === p); if (!me) return null;
      const g = { id, t: m.info.gameCreation, dur: m.info.gameDuration, win: me.win, champ: me.championName, role: me.teamPosition, k: me.kills, d: me.deaths, a: me.assists, cs: me.totalMinionsKilled + me.neutralMinionsKilled };
      if (m.info.gameDuration < 300) return { ...g, remake: true };
      if (!budget.left--) return { ...g, pending: true };
      const tl = JSON.parse(await cached('tl_' + id, -1, `${base}/${id}/timeline`));
      const c = analyzeCoach(m, tl, [p])?.players?.find(x => x.name === me.riotIdGameName);
      if (c) Object.assign(g, { accuracy: c.accuracy, elo: c.elo, counts: c.counts, phase: c.phase, best: c.bestMove ? { time: c.bestMove.time, kind: c.bestMove.kind, title: c.bestMove.title } : null, worst: (() => { const w = [...(c.moves || [])].filter(m => ['blunder', 'mistake'].includes(m.kind)).sort((a, b) => (a.kind === 'blunder' ? 0 : 1) - (b.kind === 'blunder' ? 0 : 1) || a.t - b.t)[0]; return w ? { time: w.time, kind: w.kind, title: w.title } : null; })() });
      return g;
    } catch (e) { return { id, error: String(e.message || e).slice(0, 120) }; }
  };
  const budget = { left: 8 }, games = [];
  for (const id of since) games.push(await one(id, budget));
  const preG = []; for (const id of pre) preG.push(await one(id, budget));
  const ok = games.filter(g => g && g.accuracy != null);
  const avg = k => ok.length ? +(ok.reduce((a, g) => a + g[k], 0) / ok.length).toFixed(1) : null;
  const out = { nick: PRO.nick, riotId: `${PRO.name}#${PRO.tag}`, since: PRO.since, n: ok.length, wins: games.filter(g => g?.win && !g.remake).length, losses: games.filter(g => g && !g.win && !g.remake && !g.error).length, accuracy: avg('accuracy'), elo: avg('elo'), games: games.filter(Boolean), pre: preG.filter(Boolean) };
  if (!games.some(g => g?.pending) && !preG.some(g => g?.pending)) memo = { t: Date.now(), out };
  return out;
}
