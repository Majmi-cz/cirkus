// Kontext ztracených objektivů: vyměněno za jiný objektiv / věž / killy, vzdáno kvůli přesile,
// nebo jungler u pitu a laneři nepřišli. Upravuje vinu v příběhu hry (běží na serveru po analyzeStory).
const PIT = { DRAGON: { x: 9866, y: 4414 }, BARON_NASHOR: { x: 5007, y: 10471 }, RIFTHERALD: { x: 5007, y: 10471 }, ATAKHAN: { x: 5007, y: 10471 } };
const ROLES = { DRAGON: ['MIDDLE', 'BOTTOM', 'UTILITY'], BARON_NASHOR: ['MIDDLE', 'TOP', 'BOTTOM', 'UTILITY'], RIFTHERALD: ['MIDDLE', 'TOP'], ATAKHAN: ['MIDDLE', 'TOP'] };
const RCZ = { TOP: 'top', MIDDLE: 'mid', BOTTOM: 'ADC', UTILITY: 'support', JUNGLE: 'jungler' };
const NICK = { majmi: 'Majmi', kruci: 'Renho' };
const clk = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const mon = e => (e.monsterType === 'DRAGON' ? (e.monsterSubType === 'ELDER_DRAGON' ? 'Elder drak' : 'drak') : e.monsterType === 'BARON_NASHOR' ? 'Baron' : e.monsterType === 'RIFTHERALD' ? 'Herald' : e.monsterType === 'ATAKHAN' ? 'Atakhan' : e.monsterType === 'HORDE' ? 'grubové' : 'objektiv');

const ACC = { drak: 'draka', 'Elder drak': 'Elder draka', Baron: 'Barona', Herald: 'Heralda', Atakhan: 'Atakhana' }, DAT = { drak: 'DRAKOVI', 'Elder drak': 'ELDER DRAKOVI', Baron: 'BARONOVI', Herald: 'HERALDOVI', Atakhan: 'ATAKHANOVI' };
const acc = w => ACC[w] || w, dat = w => DAT[w] || w.toUpperCase();

export function objectiveContext(match, timeline, duoPuuids, story) {
  if (!story?.narrative) return;
  const info = match.info, frames = timeline.info.frames || [], P = {};
  for (const p of info.participants) P[p.participantId] = p;
  const duo = info.participants.filter(p => duoPuuids.includes(p.puuid));
  if (!duo.length) return;
  const T = duo[0].teamId, ev = frames.flatMap(f => f.events || []);
  const kills = ev.filter(e => e.type === 'CHAMPION_KILL');
  const teamOf = e => e.killerTeamId ?? P[e.killerId]?.teamId;
  const key = p => (duoPuuids.includes(p.puuid) ? p.riotIdGameName : 'r:' + (p.teamPosition || 'X'));
  const label = p => `${duoPuuids.includes(p.puuid) ? NICK[String(p.riotIdGameName).toLowerCase()] || p.riotIdGameName : 'random ' + (RCZ[p.teamPosition] || '?')} (${p.championName})`;
  const pos = (pid, t) => frames[Math.min(frames.length - 1, Math.max(0, Math.round(t / 60000)))]?.participantFrames?.[pid]?.position;
  const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1e9);
  const respawn = t => (t < 15 * 60000 ? 25000 : t < 25 * 60000 ? 38000 : 52000);
  const deadAt = (tid, t) => info.participants.filter(p => p.teamId === tid && kills.some(k => k.victimId === p.participantId && t - k.timestamp >= 0 && t - k.timestamp < respawn(t)));
  const jg = info.participants.find(p => p.teamId === T && p.teamPosition === 'JUNGLE');
  const beats = story.narrative;
  for (const e of ev.filter(x => x.type === 'ELITE_MONSTER_KILL' && x.monsterType !== 'HORDE' && teamOf(x) !== T)) {
    const beat = beats.find(b => b.t === e.timestamp && b.weight > 0);
    if (!beat) continue;
    const t = e.timestamp, what = mon(e);
    // 1) výměna: my jsme ve ±75 s vzali jiný objektiv, věž, nebo vyhráli fight
    const ourObj = ev.filter(x => x.type === 'ELITE_MONSTER_KILL' && teamOf(x) === T && Math.abs(x.timestamp - t) <= 75000).map(mon);
    const ourTowers = ev.filter(x => x.type === 'BUILDING_KILL' && x.teamId !== T && Math.abs(x.timestamp - t) <= 75000).length;
    const fightK = kills.filter(k => Math.abs(k.timestamp - t) <= 40000), theirDeaths = fightK.filter(k => P[k.victimId]?.teamId !== T).length, ourDeaths = fightK.filter(k => P[k.victimId]?.teamId === T).length;
    const trade = [...ourObj.map(o => o), ourTowers ? `${ourTowers} ${ourTowers === 1 ? 'věž' : 'věže'}` : null, theirDeaths >= 2 && theirDeaths > ourDeaths ? `${theirDeaths} killy` : null].filter(Boolean);
    const ourDead = deadAt(T, t), theirDead = deadAt(T === 100 ? 200 : 100, t);
    const roles = ROLES[e.monsterType] || [];
    const absent = info.participants.filter(p => p.teamId === T && roles.includes(p.teamPosition) && !ourDead.includes(p) && dist(pos(p.participantId, t), PIT[e.monsterType]) > 5000);
    const jgThere = jg && !ourDead.includes(jg) && dist(pos(jg.participantId, t), PIT[e.monsterType]) <= 2600;
    if (trade.length) {
      beat.text += ` ALE: vyměnili jste to za ${trade.join(' + ')} na druhé straně mapy (do 75 s). Trade přes mapu je legitimní, tohle se junglerovi nepočítá.`;
      beat.title = `${what.toUpperCase()} VYMĚNĚN (${clk(t)})`; beat.weight = 0; beat.tone = 'review'; beat.icon = '🔄';
    } else if (ourDead.length - theirDead.length >= 2) {
      beat.text += ` ALE: v tu chvíli vám leželo ${ourDead.length} mrtvých (${ourDead.map(label).join(', ')}) a jim ${theirDead.length}. Vzdát ${acc(what)} v ${5 - ourDead.length}v${5 - theirDead.length} je správné rozhodnutí. Vina jde za ty, co umřeli předtím.`;
      beat.title = `${what.toUpperCase()} VZDÁN V PŘESILE (${clk(t)})`; beat.tone = 'review'; beat.icon = '🏳️';
      const w = beat.weight * 0.8; beat.weight = 0;
      for (const p of ourDead) beats.push({ t: t + 2, time: clk(t + 2), icon: '⚰️', title: `MRTVÝ, KDYŽ SE HRÁLO O ${acc(what).toUpperCase()}`, text: `${label(p)} byl mrtvý, když se hrálo o ${acc(what)} (${clk(t)}), a tým ho musel vzdát.`, who: key(p), weight: +(w / ourDead.length).toFixed(2), tone: 'bad' });
    } else if (jgThere && absent.length) {
      const w = beat.weight;
      beat.weight = +(w * 0.3).toFixed(2);
      beat.text += ` Jungler ale u pitu byl. Nepřišli: ${absent.map(label).join(', ')}. O ${acc(what)} se hraje 2v5 jen těžko, většina viny jde na ně.`;
      for (const p of absent) beats.push({ t: t + 3, time: clk(t + 3), icon: '🐌', title: `NEPŘIŠEL K ${dat(what)}`, text: `${label(p)} byl živý a ${Math.round(dist(pos(p.participantId, t), PIT[e.monsterType]) / 100) / 10}k jednotek od pitu, zatímco jungler hrál o ${acc(what)} (${clk(t)}).`, who: key(p), weight: +(w * 0.7 / absent.length).toFixed(2), tone: 'bad' });
    }
  }
  beats.sort((a, b) => a.t - b.t);
  story.objCtx = true;
}
