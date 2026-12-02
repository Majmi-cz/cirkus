// TrackerCracker Discord bot.
// 1) LIVE ohlášení: když Majmi nebo Renho začne hru, pošle do kanálu (webhook) zprávu se soupeři,
//    vaším winrate na championovi a proti lane soupeři, buildem z vašich výher a odkazy na u.gg / Lolalytics / Mobafire.
//    Po konci hry pošle výsledek s Cracker score.
// 2) Slash příkazy /live, /champ, /matchup, /web přes HTTP interactions (bez stálého připojení).
//
// Nastavení (proměnné prostředí na hostingu, nikdy ne v kódu):
//   DISCORD_WEBHOOK_URL   webhook kanálu, kam padají LIVE zprávy (stačí samotný pro ohlašování)
//   DISCORD_APP_ID        Application ID bota (pro slash příkazy)
//   DISCORD_PUBLIC_KEY    Public Key bota (ověření požadavků od Discordu)
//   DISCORD_BOT_TOKEN     token bota (jen pro registraci slash příkazů)
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const env = k => (process.env[k] || '').trim();
const SITE = env('SITE_URL') || 'https://trackercracker.hostingsurge.app';
const NICK = { majmi: 'Majmi', kruci: 'Renho' };
const nick = n => NICK[String(n || '').toLowerCase()] || n;
const ROLE = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'mid', BOTTOM: 'ADC', UTILITY: 'support' };
const QUEUE = { 420: 'Ranked Solo/Duo', 440: 'Ranked Flex', 400: 'Normal Draft', 430: 'Normal Blind', 450: 'ARAM', 490: 'Quickplay', 1700: 'Arena', 1900: 'URF' };
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// ---------------------------------------------------------------- Data Dragon (jména championů a itemů)
let DDV = null, CHAMP = {}, ITEM = {};
async function dd() {
  if (DDV) return;
  try {
    DDV = (await (await fetch('https://ddragon.leagueoflegends.com/api/versions.json')).json())[0];
    const c = (await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${DDV}/data/cs_CZ/champion.json`)).json()).data;
    for (const x of Object.values(c)) CHAMP[x.key] = { id: x.id, name: x.name };
    const it = (await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${DDV}/data/cs_CZ/item.json`)).json()).data;
    for (const [id, x] of Object.entries(it)) ITEM[id] = { name: x.name, gold: x.gold?.total || 0, final: !x.into?.length, boots: (x.tags || []).includes('Boots') };
  } catch (e) { console.error('bot: ddragon', e.message); DDV = null; }
}
const champId = id => CHAMP[id]?.id || String(id);
const champName = id => CHAMP[id]?.name || String(id);
const findChamp = q => { const s = slug(q); return Object.values(CHAMP).find(c => slug(c.id) === s || slug(c.name) === s) || Object.values(CHAMP).find(c => slug(c.id).startsWith(s) || slug(c.name).startsWith(s)); };
const links = id => `[u.gg](https://u.gg/lol/champions/${slug(id)}/build) · [Lolalytics](https://lolalytics.com/lol/${slug(id)}/build/) · [Mobafire](https://www.mobafire.com/league-of-legends/${slug(id)}-guide) · [op.gg](https://www.op.gg/champions/${slug(id)}/build)`;
const linksVs = (id, vs) => `[u.gg matchup](https://u.gg/lol/champions/${slug(id)}/matchups) · [Lolalytics vs ${champName(Object.keys(CHAMP).find(k => CHAMP[k].id === vs) || vs)}](https://lolalytics.com/lol/${slug(id)}/vs/${slug(vs)}/build/)`;

// ---------------------------------------------------------------- vaše statistiky z uložených zápasů
let statCache = { t: 0, v: null };
async function ourStats(T) {
  if (statCache.v && Date.now() - statCache.t < 5 * 60000) return statCache.v;
  const duo = [];
  for (let i = 0; i < T.PLAYERS.length; i++) { try { duo.push({ puuid: await T.puuid(i), name: T.PLAYERS[i][0] }); } catch {} }
  const rows = [];
  let files = [];
  try { files = (await fs.readdir(T.CACHE)).filter(f => /^m_/.test(f)); } catch {}
  for (const f of files) {
    let m; try { m = JSON.parse(await fs.readFile(path.join(T.CACHE, f), 'utf8')); } catch { continue; }
    const info = m?.info; if (!info || ![420, 440].includes(info.queueId) || info.gameDuration < 300) continue;
    for (const d of duo) {
      const p = info.participants.find(x => x.puuid === d.puuid); if (!p) continue;
      const opp = info.participants.find(x => x.teamId !== p.teamId && x.teamPosition && x.teamPosition === p.teamPosition);
      const items = [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5].filter(Boolean);
      rows.push({ id: m.metadata?.matchId, who: d.name, champ: p.championName, opp: opp?.championName || null, role: p.teamPosition, win: p.win, k: p.kills, d: p.deaths, a: p.assists, items, t: info.gameCreation });
    }
  }
  // + archiv her z webu (pamatuje si i hry, které už Riot v posledních zápasech neposílá)
  const seen = new Set(rows.map(r => r.id));
  try {
    const arch = JSON.parse(await fs.readFile(path.join(T.CACHE, 'archive.json'), 'utf8'));
    for (const g of arch) {
      if (seen.has(g.gameId) || g.remake || (g.queueId && ![420, 440].includes(g.queueId))) continue;
      for (const p of g.players || []) { const who = T.PLAYERS.map(x => x[0]).find(n => n.toLowerCase() === String(p.name).toLowerCase()); if (who) rows.push({ id: g.gameId, who, champ: p.champion, opp: p.opp || null, role: p.role, win: g.win, k: p.kills, d: p.deaths, a: p.assists, items: p.items || [], t: g.gameCreation }); }
    }
  } catch {}
  statCache = { t: Date.now(), v: { rows, duo } };
  return statCache.v;
}
const wr = xs => (xs.length ? `${xs.filter(x => x.win).length}W ${xs.filter(x => !x.win).length}L (${Math.round((xs.filter(x => x.win).length / xs.length) * 100)} %)` : 'zatím žádné hry');
function buildFrom(xs) {
  // itemy, které se v těch hrách objevují ve výhrách nejčastěji (jen dokončené legendární a boty)
  const wins = xs.filter(x => x.win); if (!wins.length) return null;
  const cnt = {};
  wins.forEach(x => x.items.forEach(id => { const it = ITEM[id]; if (it && (it.boots ? it.final : it.final && it.gold >= 2200)) cnt[id] = (cnt[id] || 0) + 1; }));
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return top.length ? top.map(([id, n]) => `${ITEM[id].name} (${n}×)`).join(', ') : null;
}
function champBlock(rows, who, champ, opp) {
  const mine = rows.filter(r => r.who === who && slug(r.champ) === slug(champ));
  const vs = opp ? mine.filter(r => r.opp && slug(r.opp) === slug(opp)) : [];
  const b = buildFrom(mine);
  const k = mine.reduce((s, r) => s + r.k, 0), d = mine.reduce((s, r) => s + r.d, 0), a = mine.reduce((s, r) => s + r.a, 0);
  return [
    `Na ${champ}: **${wr(mine)}**${mine.length ? `, KDA ${((k + a) / Math.max(1, d)).toFixed(2)}` : ''}`,
    opp ? `Proti ${opp}: **${wr(vs)}**` : null,
    b ? `Build z vašich výher: ${b}` : null
  ].filter(Boolean).join('\n');
}

// ---------------------------------------------------------------- LIVE
async function spectate(T, puuid) {
  const [s, body] = await T.riot(`https://${T.PLATFORM}.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${puuid}`);
  if (s === 200) return JSON.parse(body);
  if (s === 404) return null;
  throw new Error('spectator ' + s);
}
async function liveEmbeds(T) {
  await dd();
  const { rows, duo } = await ourStats(T);
  const seen = new Set(), out = [];
  for (const d of duo) {
    let g; try { g = await spectate(T, d.puuid); } catch (e) { continue; }
    if (!g || seen.has(g.gameId)) continue; seen.add(g.gameId);
    out.push(liveEmbed(g, duo, rows));
  }
  return out;
}
function liveEmbed(g, duo, rows) {
  const ours = g.participants.filter(p => duo.some(d => d.puuid === p.puuid));
  const team = ours[0].teamId, enemies = g.participants.filter(p => p.teamId !== team), allies = g.participants.filter(p => p.teamId === team);
  const mins = Math.max(0, Math.round((Date.now() - g.gameStartTime) / 60000));
  const fields = ours.map(p => {
    const who = duo.find(d => d.puuid === p.puuid).name, me = champId(p.championId);
    // spectator neposílá role: jungler se pozná podle Smite, u ostatních ukážu vaši historii proti každému z nich
    const smite = x => x.spell1Id === 11 || x.spell2Id === 11;
    const opp = smite(p) ? enemies.find(smite) : null, oppId = opp ? champId(opp.championId) : null;
    const hist = enemies.map(e => { const c = champId(e.championId), xs = rows.filter(r => r.who === who && r.opp && slug(r.opp) === slug(c)); return xs.length ? `${champName(e.championId)} ${xs.filter(x => x.win).length}W ${xs.filter(x => !x.win).length}L` : null; }).filter(Boolean);
    return { name: `${nick(who)} · ${champName(p.championId)}`, value: `${champBlock(rows, who, me, oppId)}${hist.length ? `\nVaše lajny proti nim: ${hist.join(', ')}` : ''}\n${links(me)}\n[u.gg matchupy](https://u.gg/lol/champions/${slug(me)}/matchups)`.slice(0, 1024) };
  });
  fields.push({ name: 'Soupeři', value: enemies.map(e => champName(e.championId)).join(', ').slice(0, 1024) });
  const bans = (g.bannedChampions || []).filter(b => b.championId > 0 && b.teamId !== team).map(b => champName(b.championId));
  if (bans.length) fields.push({ name: 'Jejich bany', value: bans.join(', ') });
  return {
    title: `🔴 LIVE: ${ours.map(p => nick(duo.find(d => d.puuid === p.puuid).name)).join(' + ')} ${ours.length > 1 ? 'hrají spolu' : 'hraje'}`,
    description: `${QUEUE[g.gameQueueConfigId] || 'Hra'} · ${mins ? `běží ${mins} min` : 'právě začala'}`,
    url: SITE, color: 0xe8262b, fields,
    thumbnail: DDV ? { url: `https://ddragon.leagueoflegends.com/cdn/${DDV}/img/champion/${champId(ours[0].championId)}.png` } : undefined,
    footer: { text: `TrackerCracker · winrate z ${rows.length ? 'vašich uložených ranked her' : 'zatím žádných uložených her'}` },
    _gameId: g.gameId, _platform: g.platformId, _ours: ours.map(p => p.puuid)
  };
}
const clean = e => { const { _gameId, _platform, _ours, ...rest } = e; return rest; };
async function hook(payload) {
  const url = env('DISCORD_WEBHOOK_URL'); if (!url) return;
  try { const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'wait=true', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'TrackerCracker', allowed_mentions: { parse: [] }, ...payload }) }); if (!r.ok) console.error('bot: webhook', r.status); }
  catch (e) { console.error('bot: webhook', e.message); }
}
let state = { live: {}, done: {} };
async function loadState(T) { try { state = JSON.parse(await fs.readFile(path.join(T.CACHE, 'bot_state.json'), 'utf8')); } catch {} state.live ||= {}; state.done ||= {}; }
const saveState = T => fs.writeFile(path.join(T.CACHE, 'bot_state.json'), JSON.stringify(state)).catch(() => {});
async function tick(T) {
  if (!env('DISCORD_WEBHOOK_URL') || !env('RIOT_API_KEY')) return;
  let embeds; try { embeds = await liveEmbeds(T); } catch (e) { console.error('bot: live', e.message); return; }
  const now = new Set(embeds.map(e => String(e._gameId)));
  for (const e of embeds) {
    const id = String(e._gameId);
    if (state.live[id] || state.done[id]) continue;
    state.live[id] = { platform: e._platform, ours: e._ours, t: Date.now() };
    await hook({ content: '🎪 Klauni jsou v manéži!', embeds: [clean(e)] });
  }
  // hry, které skončily: po pár minutách dotáhnout výsledek
  for (const [id, g] of Object.entries(state.live)) {
    if (now.has(id)) continue;
    if (Date.now() - (g.ended ||= Date.now()) < 3 * 60000) continue;
    const mid = `${g.platform}_${id}`;
    try {
      const [s, body] = await T.riot(`https://${T.REGION}.api.riotgames.com/lol/match/v5/matches/${mid}`);
      if (s === 404 && Date.now() - g.ended < 30 * 60000) continue;
      delete state.live[id]; state.done[id] = Date.now();
      if (s !== 200) continue;
      await fs.writeFile(path.join(T.CACHE, 'm_' + mid + '.json'), body).catch(() => {});
      statCache.t = 0;
      await hook({ embeds: [resultEmbed(T, JSON.parse(body), g.ours, mid)] });
    } catch (e) { console.error('bot: result', e.message); }
  }
  for (const [id, t] of Object.entries(state.done)) if (Date.now() - t > 3 * 864e5) delete state.done[id];
  saveState(T);
}
function resultEmbed(T, m, ours, mid) {
  const info = m.info, ps = info.participants.filter(p => ours.includes(p.puuid)), win = ps[0]?.win;
  let an = null; try { an = T.analyzeGame(m, ps.map(p => ({ puuid: p.puuid, gameName: p.riotIdGameName }))); } catch {}
  const lines = ps.map(p => { const a = an?.players?.find(x => x.puuid === p.puuid); return `**${nick(p.riotIdGameName)}** (${p.championName}) ${p.kills}/${p.deaths}/${p.assists}${a ? ` · Cracker score **${a.score}** (${a.grade})` : ''}`; });
  return {
    title: `${win ? '🎉 VÝHRA' : '💀 PROHRA'} · ${Math.round(info.gameDuration / 60)} min`,
    description: lines.join('\n') + (an?.verdict ? `\n\n**${an.verdict.title}**: ${String(an.verdict.text || '').slice(0, 300)}` : ''),
    url: `${SITE}/#feedsec`, color: win ? 0x22a447 : 0xe8262b,
    footer: { text: `Celý rozbor (šachy, vina, graf lajny) je na webu · ${mid}` }
  };
}

// ---------------------------------------------------------------- slash příkazy
const COMMANDS = [
  { name: 'live', description: 'Hrají teď Majmi nebo Renho? Soupeři, váš winrate a buildy.' },
  { name: 'champ', description: 'Váš winrate a build na championovi + odkazy na u.gg, Lolalytics, Mobafire', options: [{ type: 3, name: 'champion', description: 'Třeba Kai\'Sa', required: true }, { type: 3, name: 'hrac', description: 'Majmi nebo Renho (jinak oba)', required: false, choices: [{ name: 'Majmi', value: 'Majmi' }, { name: 'Renho', value: 'Kruci' }] }] },
  { name: 'matchup', description: 'Jak vám to jde proti championovi v lajně', options: [{ type: 3, name: 'champion', description: 'Za koho hraješ', required: true }, { type: 3, name: 'proti', description: 'Proti komu', required: true }] },
  { name: 'web', description: 'Odkaz na TrackerCracker' }
];
async function registerCommands() {
  const app = env('DISCORD_APP_ID'), tok = env('DISCORD_BOT_TOKEN'); if (!app || !tok) return;
  try { const r = await fetch(`https://discord.com/api/v10/applications/${app}/commands`, { method: 'PUT', headers: { authorization: 'Bot ' + tok, 'content-type': 'application/json' }, body: JSON.stringify(COMMANDS) }); console.log('bot: slash příkazy', r.status); }
  catch (e) { console.error('bot: registrace', e.message); }
}
function verify(req, raw) {
  const pk = env('DISCORD_PUBLIC_KEY'), sig = req.get('x-signature-ed25519'), ts = req.get('x-signature-timestamp');
  if (!pk || !sig || !ts) return false;
  try {
    const key = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(pk, 'hex')]), format: 'der', type: 'spki' });
    return crypto.verify(null, Buffer.concat([Buffer.from(ts), raw]), key, Buffer.from(sig, 'hex'));
  } catch { return false; }
}
async function followup(i, data) {
  await fetch(`https://discord.com/api/v10/webhooks/${env('DISCORD_APP_ID') || i.application_id}/${i.token}/messages/@original`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ allowed_mentions: { parse: [] }, ...data }) }).catch(e => console.error('bot: followup', e.message));
}
async function answer(T, i) {
  const opt = n => i.data.options?.find(o => o.name === n)?.value;
  await dd();
  if (i.data.name === 'live') {
    const es = await liveEmbeds(T).catch(() => []);
    return es.length ? { embeds: es.map(clean) } : { content: '😴 Nikdo z vás teď nehraje. Klauni spí (nebo jsou v lobby).' };
  }
  const { rows } = await ourStats(T);
  if (i.data.name === 'champ') {
    const c = findChamp(opt('champion')); if (!c) return { content: `Championa „${opt('champion')}“ neznám.` };
    const whos = opt('hrac') ? [opt('hrac')] : T.PLAYERS.map(p => p[0]);
    return { embeds: [{ title: `📊 ${c.name}`, color: 0xffcc00, url: SITE, thumbnail: { url: `https://ddragon.leagueoflegends.com/cdn/${DDV}/img/champion/${c.id}.png` }, fields: [...whos.map(w => ({ name: nick(w), value: champBlock(rows, w, c.id).slice(0, 1024) })), { name: 'Buildy a runy', value: links(c.id) }] }] };
  }
  if (i.data.name === 'matchup') {
    const c = findChamp(opt('champion')), o = findChamp(opt('proti'));
    if (!c || !o) return { content: 'Jednoho z těch championů neznám.' };
    return { embeds: [{ title: `⚔️ ${c.name} vs ${o.name}`, color: 0x2a6fdb, url: SITE, fields: [...T.PLAYERS.map(p => ({ name: nick(p[0]), value: champBlock(rows, p[0], c.id, o.id).slice(0, 1024) })), { name: 'Matchup statistiky', value: linksVs(c.id, o.id) }] }] };
  }
  return { content: `🎪 ${SITE}` };
}

export function initBot(app, express, T) {
  app.post('/api/discord', express.raw({ type: '*/*', limit: '200kb' }), async (req, res) => {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    if (!verify(req, raw)) return res.status(401).send('bad signature');
    let i; try { i = JSON.parse(raw.toString('utf8')); } catch { return res.status(400).end(); }
    if (i.type === 1) return res.json({ type: 1 }); // PING
    if (i.type !== 2) return res.status(400).end();
    res.json({ type: 5 }); // „bot přemýšlí…“, odpověď dorazí do 15 minut
    try { await followup(i, await answer(T, i)); } catch (e) { console.error('bot:', e.message); await followup(i, { content: 'Něco se rozbilo. Zkus to znovu.' }); }
  });
  app.get('/api/discord/status', (req, res) => res.json({ webhook: !!env('DISCORD_WEBHOOK_URL'), slash: !!(env('DISCORD_APP_ID') && env('DISCORD_PUBLIC_KEY')), register: !!env('DISCORD_BOT_TOKEN'), interactionsUrl: SITE + '/api/discord' }));
  loadState(T).then(() => { setTimeout(() => tick(T), 30000); setInterval(() => tick(T), 90000); });
  registerCommands();
  console.log('bot: připraven', { webhook: !!env('DISCORD_WEBHOOK_URL'), slash: !!env('DISCORD_PUBLIC_KEY') });
}
