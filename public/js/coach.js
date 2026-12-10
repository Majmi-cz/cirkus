// Coach rozbor ve stylu chess.com: každý důležitý „tah“ (kill, smrt, objektiv, nevyužitá šance)
// dostane hodnocení !! ! ★ ✓ ?! ✕ ? ?? s komentářem trenéra a lepším tahem. Běží na serveru (op=story).
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1e9);
const DRAGON = { x: 9866, y: 4414 }, BARON = { x: 5007, y: 10471 };
const RED_T = [[13866, 4505], [13327, 8226], [8955, 8510], [9767, 10113], [4318, 13875], [7943, 13411], [13624, 10572], [11134, 11207], [10481, 13650]];
const BLUE_T = [[10504, 1029], [6919, 1483], [5846, 6396], [5048, 4812], [981, 10441], [1512, 6699], [3651, 3696], [1169, 4287], [4281, 1253]];
export const GRADES = {
  brilliant: { sym: '!!', label: 'Brilantní', score: 100 },
  great: { sym: '!', label: 'Skvělý tah', score: 100 },
  best: { sym: '★', label: 'Nejlepší tah', score: 98 },
  good: { sym: '✓', label: 'Dobrý', score: 88 },
  inaccuracy: { sym: '?!', label: 'Nepřesnost', score: 62 },
  miss: { sym: '✕', label: 'Promarněná šance', score: 50 },
  mistake: { sym: '?', label: 'Chyba', score: 35 },
  blunder: { sym: '??', label: 'Hrubka', score: 8 }
};
const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

export function analyzeCoach(match, timeline, duoPuuids) {
  const info = match.info, frames = timeline.info.frames || [], P = {};
  for (const p of info.participants) P[p.participantId] = p;
  const duo = info.participants.filter(p => duoPuuids.includes(p.puuid));
  if (!duo.length) return null;
  const events = frames.flatMap(f => f.events || []);
  const kills = events.filter(e => e.type === 'CHAMPION_KILL');
  const epic = events.filter(e => e.type === 'ELITE_MONSTER_KILL');
  const builds = events.filter(e => e.type === 'BUILDING_KILL');
  const posAt = (pid, t) => frames[Math.min(frames.length - 1, Math.max(0, Math.round(t / 60000)))]?.participantFrames?.[pid]?.position;
  const firstKill = kills[0];
  const monName = e => (e.monsterType === 'DRAGON' ? (e.monsterSubType === 'ELDER_DRAGON' ? 'Elder drak' : 'drak') : e.monsterType === 'BARON_NASHOR' ? 'Baron' : e.monsterType === 'RIFTHERALD' ? 'Herald' : e.monsterType === 'HORDE' ? 'grubové' : e.monsterType === 'ATAKHAN' ? 'Atakhan' : 'objektiv');

  const fr = t => frames[Math.min(frames.length - 1, Math.max(0, Math.round(t / 60000)))]?.participantFrames || {};
  const dmgAt = (pid, i) => frames[Math.min(frames.length - 1, Math.max(0, i))]?.participantFrames?.[pid]?.damageStats?.totalDamageDoneToChampions ?? null;
  // teamfighty: shluky killů (mezera max 15 s), aspoň 3 killy, po 12. minutě
  const fights = [];
  for (const e of kills) { const f = fights[fights.length - 1]; if (f && e.timestamp - f.end <= 15000) { f.end = e.timestamp; f.ev.push(e); } else fights.push({ start: e.timestamp, end: e.timestamp, ev: [e] }); }
  const bigFights = fights.filter(f => f.ev.length >= 3 && f.start >= 12 * 60000).map(f => {
    const pts = f.ev.map(e => e.position).filter(Boolean);
    f.pos = pts.length ? { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length } : null;
    f.i0 = Math.floor(f.start / 60000); f.i1 = Math.ceil(f.end / 60000);
    return f;
  });
  // respawn: Riot death timer podle levelu, po 15. minutě roste (max +50 % ve 30:00)
  const BASE_RESP = [6, 6, 8, 8, 10, 12, 16, 21, 26, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5];
  const respawnMs = (pid, t) => { const lv = fr(t)[pid]?.level || 1, m = t / 60000; return BASE_RESP[Math.min(17, lv - 1)] * (1 + Math.min(0.5, Math.max(0, m - 15) * (0.5 / 15))) * 1000; };
  const deadUntil = kills.map(k => ({ pid: k.victimId, from: k.timestamp, to: k.timestamp + respawnMs(k.victimId, k.timestamp) }));
  const aliveAt = (teamId, T) => info.participants.filter(o => o.teamId === teamId && !deadUntil.some(d => d.pid === o.participantId && d.from <= T && d.to > T)).length;
  // smrt „před objektivem“ se počítá jen když: soupeř vzal objektiv, zatímco jsi byl mrtvý (+10 s na cestu), a v tu chvíli měli přesilu živých
  const objWhileDead = (pid, team, t) => {
    const until = t + respawnMs(pid, t) + 10000;
    const o = epic.find(o => (o.killerTeamId ?? P[o.killerId]?.teamId) !== team && o.timestamp > t && o.timestamp <= until && o.monsterType !== 'HORDE');
    if (!o) return null;
    // top bez teleportu nemá u draka co dělat: jeho smrt nahoře draka neprohrála
    const pp = P[pid]; if (pp?.teamPosition === 'TOP' && ![pp.summoner1Id, pp.summoner2Id].includes(12) && o.monsterType === 'DRAGON' && o.monsterSubType !== 'ELDER_DRAGON') return null;
    const ours = aliveAt(team, o.timestamp), theirs = aliveAt(team === 100 ? 200 : 100, o.timestamp);
    return { o, ours, theirs, decisive: theirs > ours };
  };
  const catches = [];
  const review = p => {
    const id = p.participantId, team = p.teamId, moves = [];
    const enemyTowers = team === 100 ? RED_T : BLUE_T;
    const opp = info.participants.find(o => o.teamId !== team && o.teamPosition && o.teamPosition === p.teamPosition);
    const add = (t, kind, title, comment, better) => moves.push({ t, time: clock(t), kind, title, comment, better: better || null });
    const enemiesNear = (t, pos) => info.participants.filter(o => o.teamId !== team && dist(posAt(o.participantId, t), pos) < 1600).length;

    for (const e of kills) {
      const inv = [e.killerId, ...(e.assistingParticipantIds || [])];
      const t = e.timestamp, mins = t / 60000, v = P[e.victimId], k = P[e.killerId];
      if (e.killerId === id) {
        const solo = !(e.assistingParticipantIds || []).length;
        const near = e.position ? enemiesNear(t, e.position) : 1;
        if ((e.multiKillLength || 0) >= 3) add(t, 'brilliant', `${['', '', '', 'TRIPLE', 'QUADRA', 'PENTA'][Math.min(5, e.multiKillLength)]} KILL`, `Brutální fight, ${e.multiKillLength} killy v jedné sekvenci. Tohle se do highlightů dává, ne do rozboru chyb.`);
        else if (solo && near >= 2) add(t, 'brilliant', `OUTPLAY 1v${near} na ${v?.championName}`, `Sólo kill, zatímco kolem byli ${near} nepřátelé. Riskantní, ale vyšlo to. Šachově řečeno: oběť dámy, která sedla.`);
        else if (firstKill === e) add(t, 'great', `FIRST BLOOD na ${v?.championName}`, 'První krev hry. Lajna se tím naklonila na tvoji stranu a gold navíc přišel brzo.');
        else if ((e.shutdownBounty || 0) >= 500) add(t, 'great', `SHUTDOWN ${v?.championName} (+${e.shutdownBounty} g)`, 'Sebral jsi rozjetému soupeři bounty. Přesně takhle se otáčí hry.');
        else if (solo) add(t, 'great', `SOLO KILL na ${v?.championName}`, mins < 14 ? 'Vyhraný 1v1 v lajně. Soupeř šel do base a ty máš tempo.' : 'Čistý pick bez pomoci.');
        else add(t, mins < 14 || inv.length <= 3 ? 'best' : 'good', `KILL na ${v?.championName}`, inv.length >= 4 ? 'Kill v teamfightu, kde jste ho přečíslili. Správně, ale bez zásluh navíc.' : 'Dobře zahraná výměna s parťákem.');
      } else if ((e.assistingParticipantIds || []).includes(id)) {
        if (firstKill === e) add(t, 'good', `ASIST NA FIRST BLOOD (${v?.championName})`, 'Pomohl jsi k první krvi.');
        else if ((e.shutdownBounty || 0) >= 500) add(t, 'good', `ASIST NA SHUTDOWN (${v?.championName})`, 'Podíl na sundání rozjetého soupeře.');
      } else if (e.victimId === id) {
        const nInv = inv.length, pos = e.position;
        const underTower = pos && enemyTowers.some(([x, y]) => Math.hypot(pos.x - x, pos.y - y) < 950);
        const ow = objWhileDead(id, team, t), objAfter = ow?.decisive ? ow.o : null;
        const gave = e.shutdownBounty || e.bounty || 0;
        const seed = t + id;
        // trade: za tvoji smrt tým ve stejném fightu zabil soupeře. Vyplatilo se to v goldu?
        const goldOf = x => (x.bounty || 300) + (x.shutdownBounty || 0);
        // důležitost hráče: pořadí v goldu jeho týmu v té minutě (nejbohatší carry ×1,6, druhý ×1,3)
        const imp = pid => { const pf = fr(t), me = P[pid]; if (!me) return 1; const r = info.participants.filter(o => o.teamId === me.teamId).map(o => [o.participantId, pf[o.participantId]?.totalGold ?? 0]).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === pid); return r === 0 ? 1.6 : r === 1 ? 1.3 : 1; };
        const given = Math.round(goldOf(e) * imp(id));
        const traded = kills.filter(x => x !== e && Math.abs(x.timestamp - t) <= 12000 && P[x.victimId]?.teamId !== team && P[x.killerId]?.teamId === team && (!pos || !x.position || Math.hypot(x.position.x - pos.x, x.position.y - pos.y) < 2500));
        const gained = Math.round(traded.reduce((a, x) => a + goldOf(x) * imp(x.victimId), 0));
        const carryKill = traded.find(x => imp(x.victimId) === 1.6);
        // objektiv padl, když jsi byl mrtvý: byla to výměna objektivů nebo split push? Pak to není chyba.
        if (ow) {
          const T0 = ow.o.timestamp, near60 = x => Math.abs(x.timestamp - T0) <= 60000;
          const val = o2 => (o2.monsterSubType === 'ELDER_DRAGON' ? 3 : o2.monsterType === 'BARON_NASHOR' ? 2.5 : o2.monsterType === 'ATAKHAN' ? 1.5 : o2.monsterType === 'RIFTHERALD' ? 0.8 : 1);
          const ourObjs = epic.filter(o2 => near60(o2) && (o2.killerTeamId ?? P[o2.killerId]?.teamId) === team && o2.monsterType !== 'HORDE');
          const ourBld = builds.filter(b => near60(b) && b.teamId !== team && (b.buildingType === 'TOWER_BUILDING' || b.buildingType === 'INHIBITOR_BUILDING'));
          const tradeVal = ourObjs.reduce((a, o2) => a + val(o2), 0) + ourBld.reduce((a, b) => a + (b.buildingType === 'INHIBITOR_BUILDING' ? 1.5 : 1), 0);
          const what = [...ourObjs.map(monName), ...ourBld.map(b => (b.buildingType === 'INHIBITOR_BUILDING' ? 'inhibitor' : 'věž'))].join(', ');
          const pit = ow.o.monsterType === 'BARON_NASHOR' ? BARON : DRAGON, dPit = pos ? dist(pos, pit) : 0;
          const drew = nInv >= 2 && dPit > 5000, myBld = ourBld.some(b => b.killerId === id || (b.assistingParticipantIds || []).includes(id));
          if (tradeVal >= val(ow.o)) { add(t, myBld || drew ? 'best' : 'good', `VÝMĚNA OBJEKTIVŮ (${monName(ow.o)} za ${what})`, `Umřel jsi a soupeř vzal ${monName(ow.o)}, ale tým mezitím vzal ${what}. To je výměna objektivů, ne chyba.`); continue; }
          if (drew || (dPit > 5000 && myBld)) { add(t, tradeVal > 0 || drew ? 'good' : 'inaccuracy', `SPLIT PUSH (${monName(ow.o)} pro ně)`, `Byl jsi ${(dPit / 1000).toFixed(1)}k od pitu${drew ? ` a stáhl jsi na sebe ${nInv} lidi` : ''}${myBld ? ', vzal jsi budovu' : ''}. Smrt na sidelane, která stáhne pozornost, patří ke split pushi. ${tradeVal > 0 ? `Tým za to vzal ${what}.` : `Tým tu přesilu nevyužil (živých ${ow.ours} vs ${ow.theirs}), to už ale není tvoje chyba.`}`, tradeVal > 0 ? null : 'Když splitpushuješ před objektivem, pingni týmu, ať nefightí v menšině a hraje na čas.'); continue; }
        }
        if (traded.length && !objAfter) {
          const list = traded.map(x => `${P[x.victimId]?.championName}${imp(x.victimId) === 1.6 ? ' – jejich nejbohatší carry' : ''} (${goldOf(x)} g, zabil ${P[x.killerId]?.championName})`).join(', ');
          if (gained >= given) { add(t, traded.length >= 2 || carryKill ? 'best' : 'good', carryKill && traded.length === 1 ? `VÝMĚNA ZA JEJICH CARRY (${P[carryKill.victimId]?.championName})` : `VÝMĚNA SE VYPLATILA (+${gained - given})`, `Umřel jsi, ale tým ve stejném fightu sundal ${list}. ${carryKill ? 'Jejich hlavní carry na šedé obrazovce má větší cenu než pár goldů rozdílu. ' : ''}Hodnota výměny (gold × důležitost hráče): vy ${gained}, oni ${given}. Smrt, která se vyplatila, není chyba.`); continue; }
          if (given >= 700) { add(t, 'mistake', `VÝMĚNA SE NEVYPLATILA (dal jsi shutdown ${given} g)`, `Tým za tebe sundal ${list}, jenže ty jsi měl na hlavě ${given} g. Za tvůj shutdown dostal soupeř víc, než jste získali.`, 'S velkým bounty nejdi první do fightu. Nech ostatní, ať chytí první CC.'); continue; }
          add(t, 'inaccuracy', `VÝMĚNA 1 ZA ${traded.length} (${gained - given >= 0 ? '+' : ''}${gained - given} g)`, `Umřel jsi, ale tým ve stejném fightu sundal ${list}. Výměna skoro na nulu, ne úplná chyba.`); continue;
        }
        const allyNear = pos ? info.participants.some(o => o.teamId === team && o.participantId !== id && dist(fr(t)[o.participantId]?.position, pos) < 2200) : true;
        if (!allyNear && nInv >= 2 && mins >= 12 && !objAfter) { catches.push({ name: p.riotIdGameName, champion: p.championName, team, time: clock(t) }); add(t, 'mistake', `CHYCENÝ TURISTA (${nInv} na tebe, nikdo z týmu poblíž)`, 'Byl jsi na mapě sám a chytili tě ve víc lidech. Klasický catch: farmil jsi sidelane nebo jsi šel wardovat bez vize a tým stál jinde.', 'Když nevidíš na mapě aspoň 3 enemy, nechoď sám do jejich jungle. Pushni vlnu a vrať se k týmu.'); }
        else if (objAfter && kills.filter(x => x !== e && P[x.victimId]?.teamId === team && Math.abs(x.timestamp - t) <= 15000).length >= 2) add(t, 'mistake', `PROHRANÝ FIGHT PŘED OBJEKTIVEM (${monName(objAfter)} v ${clock(objAfter.timestamp)})`, `Umřel jsi ve fightu, kde padli i další z týmu (živých ${ow.ours} vs ${ow.theirs}), a soupeř pak vzal ${monName(objAfter)}. Je to prohraný fight celého týmu, ne jen tvoje hrubka.`, 'Před objektivem se nepouštěj do fightu v menšině. Když jich vidíš víc, objektiv pusť a vezmi něco jinde.');
        else if (objAfter) add(t, 'blunder', `SMRT PŘED OBJEKTIVEM (${monName(objAfter)} v ${clock(objAfter.timestamp)})`, `Umřel jsi ${Math.round((objAfter.timestamp - t) / 1000)} s před tím, než soupeř vzal ${monName(objAfter)}, a v tu chvíli jsi byl pořád na šedé obrazovce. Živých bylo ${ow.ours} vašich proti ${ow.theirs} jejich, takže tým objektiv nemohl bránit.`, 'Minutu před objektivem nefacecheckuj křoví, resetuj včas a přijď k pitu s týmem a s full HP.');
        else if (underTower && mins < 15) add(t, 'blunder', `DIVE POD VĚŽ (${k?.championName})`, 'Smrt pod nepřátelskou věží v lane fázi. Věž v early dává obrovský damage a soupeř to ví.', 'Dive jen s junglerem, se 2+ levely náskok nebo když soupeř nemá summonery. Jinak to nech být.');
        else if (gave >= 600) add(t, 'blunder', `ODEVZDANÝ SHUTDOWN (${gave} g)`, `S bounty ${gave} g na hlavě jsi umřel a soupeř si ho vzal. Tímhle se z vyhrané hry stává vyrovnaná.`, 'Když máš bounty, hraj s vizí a s týmem. Tvůj život má teď cenu jako drak.');
        else if (nInv === 1 && mins < 14) add(t, 'mistake', `SOLO SMRT V LAJNĚ (${k?.championName})`, pick(['Prohraný 1v1. Buď špatný trade, nebo jsi nepočítal jeho damage.', 'Soupeř tě dal sám. Lajna se tím otočila.', 'Trade, který neměl proběhnout.'], seed), 'Sleduj cooldowny a level soupeře. Na levelu 2, 3 a 6 přichází powerspike a právě tehdy se umírá.');
        else if (underTower) add(t, 'mistake', `SMRT POD JEJICH VĚŽÍ (${k?.championName})`, 'Pod jejich věží se umírá snadno. Byla ta honička za tím killem vůbec potřeba?', 'Za low HP soupeřem pod věž nechoď, pokud věž netankuje někdo jiný.');
        else if (nInv >= 3 && mins >= 14) add(t, 'inaccuracy', `SMRT V TEAMFIGHTU (${nInv} na tebe)`, 'Šli na tebe ve třech a víc. Někdy je to tvoje práce, často je to špatná pozice.', 'Stůj za frontlinou a nech je, ať použijí CC na někoho jiného.');
        else if (mins >= 14 && !e.assistingParticipantIds?.length) add(t, 'mistake', `PICKNUTÝ SÓLO (${k?.championName})`, 'Chytil tě jeden hráč mimo tým. Klasický sidelane bez vize.', 'Na sidelane jen s wardem v jejich jungli a když víš, kde je většina enemy týmu.');
        else add(t, 'inaccuracy', `SMRT (${k?.championName})`, pick(['Smrt bez velkých následků, ale šedá obrazovka je ztracený farm.', 'Malá chyba, ale chyba.', 'Tohle šlo přežít s lepší pozicí.'], seed), 'Před vstupem do fightu se podívej na minimapu: kde je jejich jungler?');
      }
    }
    // objektivy a věže
    for (const o of epic) {
      const ours = (o.killerTeamId ?? P[o.killerId]?.teamId) === team;
      const inv = [o.killerId, ...(o.assistingParticipantIds || [])].includes(id);
      if (ours && inv && o.monsterType !== 'HORDE') add(o.timestamp, o.monsterType === 'BARON_NASHOR' || o.monsterSubType === 'ELDER_DRAGON' ? 'great' : 'best', `${monName(o).toUpperCase()} PRO VÁS`, 'Byl jsi u objektivu. Přesně tam, kde jsi měl být.');
      else if (!ours && o.monsterType !== 'HORDE') {
        const pos = posAt(id, o.timestamp), pit = o.monsterType === 'BARON_NASHOR' ? BARON : DRAGON;
        const dead = kills.some(k => k.victimId === id && o.timestamp - k.timestamp >= 0 && o.timestamp - k.timestamp < 40000);
        if (!dead && dist(pos, pit) > 7000 && o.timestamp > 8 * 60000) add(o.timestamp, 'inaccuracy', `${monName(o).toUpperCase()} PRO NĚ, TY DALEKO`, `Soupeř bral ${monName(o)} a ty jsi byl na druhé straně mapy. Buď jsi měl tlačit lajnu jako kompenzaci, nebo přijít.`, 'Minutu před objektivem pushni vlnu a přesuň se k pitu.');
      }
    }
    for (const b of builds) if ((b.killerId === id || (b.assistingParticipantIds || []).includes(id)) && b.teamId !== team && b.buildingType === 'TOWER_BUILDING') add(b.timestamp, 'good', 'VĚŽ SUNDANÁ', 'Podíl na věži = gold pro celý tým a víc mapy.');
    for (const f of bigFights) {
      const oursDied = f.ev.filter(e => P[e.victimId]?.teamId === team).length, theirsDied = f.ev.length - oursDied;
      const inFight = f.ev.some(e => e.killerId === id || e.victimId === id || (e.assistingParticipantIds || []).includes(id)) || (f.pos && dist(fr(f.start)[id]?.position, f.pos) < 2500);
      const deadBefore = kills.some(k => k.victimId === id && f.start - k.timestamp > 0 && f.start - k.timestamp < 40000);
      const won = theirsDied > oursDied, tf = `TEAMFIGHT ${clock(f.start)} (${theirsDied}:${oursDied})`;
      if (!inFight) { if (!deadBefore && !won && f.pos && dist(fr(f.start)[id]?.position, f.pos) > 5000) add(f.start, 'inaccuracy', `CHYBĚL VE FIGHTU ${clock(f.start)} (${theirsDied}:${oursDied})`, 'Tým bojoval a ty jsi byl daleko. Prohraný fight 4v5.', 'Když se tým schází k objektivu nebo k fightu, buď tam. Splitpush má smysl jen když tě někdo jde chytat.'); continue; }
      const mine = dmgAt(id, f.i1) != null && dmgAt(id, f.i0) != null ? dmgAt(id, f.i1) - dmgAt(id, f.i0) : null;
      if (mine == null) continue;
      const allies = info.participants.filter(o => o.teamId === team);
      const teamD = allies.reduce((a, o) => a + Math.max(0, (dmgAt(o.participantId, f.i1) ?? 0) - (dmgAt(o.participantId, f.i0) ?? 0)), 0);
      if (teamD < 2500) continue;
      const share = mine / teamD, sup = p.teamPosition === 'UTILITY', pct = Math.round(share * 100);
      if (share < (sup ? 0.05 : 0.11)) add(f.start, won ? 'inaccuracy' : 'mistake', `${tf}: JEN ${pct} % DAMAGE TÝMU`, `Ve fightu jsi byl, ale udělal jsi jen ${Math.round(mine)} damage (${pct} % týmu). Nejspíš minutý ult nebo hlavní skill, nebo jsi do fightu nedosáhl. Riot neposílá jednotlivé casty, tak to odhaduju z damage.`, 'Ult a hlavní skillshot drž na jistý cíl (CC od parťáka, flash soupeře). Netrefit ult na začátku fightu je jako hrát 4v5.');
      else if (share >= 0.35 && won) add(f.start, 'great', `${tf}: ${pct} % DAMAGE TÝMU`, `Táhl jsi teamfight: ${Math.round(mine)} damage, ${pct} % celého týmu. Fight vyhraný.`);
    }
    // promarněné šance: lane soupeř pod 100 HP blízko tebe a přežil
    if (opp) for (let i = 2; i <= Math.min(14, frames.length - 1); i++) {
      const f = frames[i].participantFrames || {}, of = f[opp.participantId], me = f[id];
      const hp = of?.championStats?.health, max = of?.championStats?.healthMax;
      if (!of || !me || hp == null || !max || hp <= 0 || (hp >= 100 && hp / max > 0.1)) continue;
      const t = frames[i].timestamp ?? i * 60000;
      if (dist(of.position, me.position) > 1800) continue;
      if (kills.some(k => k.victimId === opp.participantId && k.timestamp >= t - 3000 && k.timestamp <= t + 25000)) continue;
      add(t, 'miss', `${opp.championName} UTEKL S ${Math.round(hp)} HP`, `Soupeř měl ${Math.round(hp)} HP a byl kousek od tebe. Kill byl zadarmo a odešel po svých.`, 'S takhle low soupeřem použij ignite, flash na dorážku nebo aspoň autoattack. Neplánuj, dorážej.');
    }
    moves.sort((a, b) => a.t - b.t);
    const counts = Object.fromEntries(Object.keys(GRADES).map(k => [k, moves.filter(m => m.kind === k).length]));
    // chess.com přesnost: průměr tahů (+4 neutrální „tahy“ jako vyhlazení u krátkých her), hrubky bolí víc
    const scored = (moves.reduce((s, m) => s + GRADES[m.kind].score, 0) + 4 * 75) / (moves.length + 4);
    const accuracy = Math.max(5, Math.min(99.9, scored - counts.blunder * 2 - counts.mistake * 0.8));
    const elo = Math.round((400 + accuracy * 22) / 50) * 50;
    const key = [...moves].sort((a, b) => GRADES[a.kind].score - GRADES[b.kind].score)[0] || null;
    const bestMove = [...moves].sort((a, b) => GRADES[b.kind].score - GRADES[a.kind].score || a.t - b.t)[0] || null;
    const lane = moves.filter(m => m.t < 14 * 60000), late = moves.filter(m => m.t >= 14 * 60000);
    const acc = arr => (arr.length ? Math.round(arr.reduce((s, m) => s + GRADES[m.kind].score, 0) / arr.length) : null);
    return { name: p.riotIdGameName, champion: p.championName, role: p.teamPosition, accuracy: +accuracy.toFixed(1), elo, counts, moves, key, bestMove, phase: { lane: acc(lane), late: acc(late) } };
  };

  const players = duo.map(p => {
    const r = review(p);
    const opp = info.participants.find(o => o.teamId !== p.teamId && o.teamPosition && o.teamPosition === p.teamPosition);
    if (opp) { const o = review(opp); r.opp = { name: o.name, champion: o.champion, accuracy: o.accuracy, elo: o.elo, counts: o.counts }; }
    // křivka lajny minutu po minutě do 15:00: [gold, CS, XP] tvoje a soupeře
    if (opp) r.curve = frames.slice(0, 16).map(f => { const a = f.participantFrames?.[p.participantId], b = f.participantFrames?.[opp.participantId]; if (!a || !b) return null; const cs = x => (x.minionsKilled || 0) + (x.jungleMinionsKilled || 0); return [a.totalGold || 0, b.totalGold || 0, cs(a), cs(b), a.xp || 0, b.xp || 0]; }).filter(Boolean);
    r.summary = coachSummary(r);
    return r;
  });

  // champ select: bany + kdo vás zničil a nikdo ho nebanoval
  const T = duo[0].teamId;
  const support = supportReview(info, frames, kills, epic, P, T, duoPuuids, posAt);
  const teamBans = tid => (info.teams.find(t => t.teamId === tid)?.bans || []).map(b => b.championId).filter(x => x > 0);
  const enemies = info.participants.filter(p => p.teamId !== T);
  const topE = [...enemies].sort((a, b) => b.kills + b.assists * 0.5 - (a.kills + a.assists * 0.5))[0];
  const notes = [];
  const ourBans = teamBans(T), theirBans = teamBans(T === 100 ? 200 : 100);
  if (topE && topE.kills >= 8) notes.push(`${topE.championName} šel ${topE.kills}/${topE.deaths}/${topE.assists} a nikdo ho nezabanoval. Příště ban.`);
  const wasted = ourBans.filter(id => !info.participants.some(p => p.championId === id)).length;
  if (ourBans.length && wasted === ourBans.length) notes.push('Všechny vaše bany šly na championy, kteří by stejně nikoho nezajímali. Aspoň že jste banovali.');
  // Kai'Sa (nebo jiný champion, co potřebuje follow-up) a tým bez jediného hard CC
  const draftNotes = [];
  const kaisa = info.participants.find(p => p.teamId === T && p.championName === 'Kaisa' && duoPuuids.includes(p.puuid));
  if (kaisa) {
    const mates = info.participants.filter(p => p.teamId === T && p !== kaisa);
    if (!mates.some(p => HARD_CC.has(p.championName))) {
      const rnd = mates.filter(p => !duoPuuids.includes(p.puuid)), w = rnd.length ? 1.2 / rnd.length : 0;
      for (const p of rnd) draftNotes.push({ t: 0, time: '0:00', icon: '🧊', title: "ŽÁDNÉ CC PRO KAI'SU", text: `Kai'Sa v týmu a nikdo z ${mates.map(m => m.championName).join(', ')} nemá spolehlivé hard CC. Kai'Sa potřebuje někoho, kdo nepřítele chytí, aby mohla stackovat pasivku a skočit ultem. ${p.championName} (${p.teamPosition ? p.teamPosition.toLowerCase() : '?'}) dostává −${Math.round(w * 10)} TC.`, who: 'r:' + (p.teamPosition || 'X'), weight: info.participants.find(x => x.puuid === kaisa.puuid).win ? 0 : w, tone: 'bad' });
    }
  }
  return { players, support, draftNotes, catches: catches.filter(c => c.team === T), fights: bigFights.length, bans: { ours: ourBans, theirs: theirBans }, picks: info.participants.map(p => ({ team: p.teamId === T ? 'ours' : 'theirs', championId: p.championId, champion: p.championName, role: p.teamPosition })), notes };
}

function coachSummary(r) {
  const c = r.counts, a = r.accuracy, out = [];
  out.push(a >= 85 ? `Přesnost ${a} %. Tohle je hra, kterou si můžeš pustit znovu a nemusíš se stydět.` : a >= 70 ? `Přesnost ${a} %. Solidní hra s pár chybami, které tě stály víc, než si myslíš.` : a >= 50 ? `Přesnost ${a} %. Víc chyb než dobrých tahů. Hra se dala hrát líp.` : `Přesnost ${a} %. Upřímně: tahle hra byla série hrubek. Rozbor níž je povinná četba.`);
  if (c.blunder) out.push(`${c.blunder}× hrubka (??). Každá z nich stála objektiv, shutdown nebo lajnu.`);
  if (c.miss >= 2) out.push(`${c.miss}× jsi nechal soupeře utéct s pár HP. Dorážení je dovednost, trénuj ji.`);
  if (c.brilliant || c.great) out.push(`Dobré momenty: ${c.brilliant ? `${c.brilliant}× brilantní` : ''}${c.brilliant && c.great ? ', ' : ''}${c.great ? `${c.great}× skvělý tah` : ''}.`);
  if (r.phase.lane != null && r.phase.late != null) out.push(r.phase.lane - r.phase.late >= 15 ? 'Lajnu jsi hrál výrazně líp než zbytek hry. Po 14. minutě ses ztratil v mid game.' : r.phase.late - r.phase.lane >= 15 ? 'Lajna nic moc, ale v mid a late game ses zvedl.' : 'Lane fáze i zbytek hry na podobné úrovni.');
  if (r.opp) out.push(r.opp.accuracy > a + 8 ? `Lane soupeř (${r.opp.champion}) hrál přesněji: ${r.opp.accuracy} %.` : a > r.opp.accuracy + 8 ? `Lane soupeře (${r.opp.champion}, ${r.opp.accuracy} %) jsi přehrál.` : `S lane soupeřem (${r.opp.champion}, ${r.opp.accuracy} %) jste byli zhruba na stejné úrovni.`);
  return out;
}

// ---------------------------------------------------------------- support: vize, roaming, gruby, divy na ADC, agrese, draft
export const HARD_CC = new Set(['Ahri','Alistar','Amumu','Anivia','Annie','Aphelios','Ashe','Aurelion Sol','AurelionSol','Azir','Bard','Blitzcrank','Brand','Braum','Camille','Cassiopeia','Chogath','Diana','Elise','Evelynn','Fiddlesticks','Galio','Gnar','Gragas','Hecarim','Heimerdinger','Illaoi','Irelia','Ivern','Janna','JarvanIV','Jax','Jayce','Jinx','Karma','Kennen','Leona','Lillia','Lissandra','Lulu','Lux','Malphite','Malzahar','Maokai','Milio','Mordekaiser','Morgana','Nami','Nautilus','Neeko','Nidalee','Nocturne','Nunu','Orianna','Pantheon','Poppy','Pyke','Rakan','Rammus','Rell','Renata','Rengar','Riven','Rumble','Ryze','Sejuani','Seraphine','Sett','Shen','Skarner','Sion','Sona','Soraka','Swain','Sylas','Syndra','TahmKench','Taric','Thresh','Urgot','Varus','Vayne','Veigar','Velkoz','Vex','Vi','Viego','Viktor','Volibear','Warwick','MonkeyKing','Xerath','XinZhao','Yasuo','Yone','Zac','Ziggs','Zilean','Zoe','Zyra','Ambessa','Mel','Yunara','Hwei','Briar','Naafiri','Aurora','Kled','Ornn','Garen','Darius','Jhin','Leblanc','Fizz','Kalista','Qiyana','Trundle','Udyr','Yuumi']);
const ENCHANT = new Set(['Soraka', 'Sona', 'Yuumi', 'Seraphine', 'Milio', 'Janna', 'Nami', 'Lulu', 'Karma', 'Renata', 'Taric']);
const WEAK_LANE = new Set(['Soraka', 'Sona', 'Yuumi', 'Seraphine', 'Milio']);
const HOOK = new Set(['Blitzcrank', 'Thresh', 'Nautilus', 'Pyke', 'Leona', 'Rell', 'Alistar', 'Rakan', 'Maokai', 'Braum']);
const ALLIN_ADC = new Set(['Tristana', 'Draven', 'Samira', 'Kalista', 'Lucian', 'Nilah', 'Kaisa', 'Vayne', 'Xayah']);
const ENGAGE_FOR_KAISA = new Set(['Nautilus', 'Leona', 'Rakan', 'Alistar', 'Rell', 'Thresh', 'Blitzcrank', 'Pyke', 'Maokai', 'Braum', 'Taric', 'Lulu', 'Nami']);
function supportReview(info, frames, kills, epic, P, T, duoPuuids, posAt) {
  const s = info.participants.find(p => p.teamId === T && p.teamPosition === 'UTILITY');
  if (!s) return null;
  const adc = info.participants.find(p => p.teamId === T && p.teamPosition === 'BOTTOM');
  const eSup = info.participants.find(p => p.teamId !== T && p.teamPosition === 'UTILITY'), eAdc = info.participants.find(p => p.teamId !== T && p.teamPosition === 'BOTTOM');
  const isDuo = duoPuuids.includes(s.puuid), who = isDuo ? s.riotIdGameName : 'r:UTILITY';
  const name = `${isDuo ? ({ majmi: 'Majmi', kruci: 'Renho' }[String(s.riotIdGameName).toLowerCase()] || s.riotIdGameName) : 'Random support'} (${s.championName})`;
  const win = s.win, notes = [], clk = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  const note = (t, icon, title, text, weight, tone = 'bad') => notes.push({ t, time: clk(t), icon, title, text, who, weight: win ? 0 : weight, tone });
  const base = p => !p || (p.x < 2600 && p.y < 2600) || (p.x > 12200 && p.y > 12200);
  const inBot = p => p && p.x > 8500 && p.y < 6500;
  let roam = 0, tot = 0;
  for (let i = 3; i <= Math.min(14, frames.length - 1); i++) { const p = frames[i]?.participantFrames?.[s.participantId]?.position; if (base(p)) continue; tot++; if (!inBot(p)) roam++; }
  const roamShare = tot ? roam / tot : 0;
  const grubs = epic.filter(e => e.monsterType === 'HORDE' && [e.killerId, ...(e.assistingParticipantIds || [])].includes(s.participantId)).length;
  const grubsLost = epic.filter(e => e.monsterType === 'HORDE' && (e.killerTeamId ?? P[e.killerId]?.teamId) !== T).length;
  const own = T === 100 ? [[10504, 1029], [13866, 4505]] : [[13866, 4505], [10504, 1029]];
  const ownBot = T === 100 ? [[10504, 1029], [6919, 1483]] : [[13866, 4505], [13327, 8226]];
  // divy na ADC: náš ADC zabitý pod vlastní botovou věží do 14:00 a support daleko nebo mrtvý
  const dives = adc ? kills.filter(e => e.victimId === adc.participantId && e.timestamp < 14 * 60000 && e.position && ownBot.some(([x, y]) => Math.hypot(e.position.x - x, e.position.y - y) < 1300)).filter(e => {
    const sp = posAt(s.participantId, e.timestamp), dead = kills.some(k => k.victimId === s.participantId && e.timestamp - k.timestamp >= 0 && e.timestamp - k.timestamp < 30000);
    return dead || !sp || Math.hypot(sp.x - e.position.x, sp.y - e.position.y) > 2200;
  }) : [];
  // support odešel od ADC: v lane fázi je u jiného spoluhráče (Yuumi přilepená na junglera) a ADC je daleko
  let withOther = 0; const otherCnt = {};
  for (let i = 3; i <= Math.min(16, frames.length - 1); i++) {
    const pf = frames[i]?.participantFrames || {}, sp = pf[s.participantId]?.position, ap = adc ? pf[adc.participantId]?.position : null;
    if (base(sp) || !ap || base(ap)) continue;
    const dAdc = Math.hypot(sp.x - ap.x, sp.y - ap.y);
    if (dAdc < 2500 || !inBot(ap)) continue; // ADC sám mimo bot (roam, jungle) není opuštěný
    const near = info.participants.filter(p => p.teamId === T && p !== s && p !== adc).map(p => ({ p, d: pf[p.participantId]?.position ? Math.hypot(sp.x - pf[p.participantId].position.x, sp.y - pf[p.participantId].position.y) : 1e9 })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 1000) { withOther++; otherCnt[near.p.championName] = (otherCnt[near.p.championName] || 0) + 1; }
  }
  const withWho = Object.entries(otherCnt).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  // sólo smrti supportu v early (nikdo z týmu blízko)
  const soloDeaths = kills.filter(e => e.victimId === s.participantId && e.timestamp < 14 * 60000 && e.position && !info.participants.some(p => p.teamId === T && p !== s && (() => { const q = posAt(p.participantId, e.timestamp); return q && Math.hypot(q.x - e.position.x, q.y - e.position.y) < 1500; })()));
  // ADC zabitý 2v1 v lane fázi bez supportu. Férová rovnice: podíl supportu = (kde umřel ADC) × (proč tam support nebyl)
  //  ADC: na botu na vlastní půlce 1 · na botu na jejich půlce 0,6 · pod jejich věží 0,2 · mimo bot 0 (byl, kde neměl)
  //  support: přilepený na jiném spoluhráči 1 · sám jinde 0,8 · mrtvý po vlastní sólo smrti 1, jinak 0,5 · v base 0,5 · poblíž, nestihl 0,5 · bojoval jinde 0,3 · u objektivu s týmem 0,3
  const OWN_OUT = T === 100 ? [10504, 1029] : [13866, 4505], EN_OUT = T === 100 ? [13866, 4505] : [10504, 1029];
  const EN_T = T === 100 ? [[13866, 4505], [13327, 8226], [8955, 8510], [9767, 10113], [4318, 13875], [7943, 13411], [13624, 10572], [11134, 11207], [10481, 13650]] : [[10504, 1029], [6919, 1483], [5846, 6396], [5048, 4812], [981, 10441], [1512, 6699], [3651, 3696], [1169, 4287], [4281, 1253]];
  const PITS = [[9866, 4414], [5007, 10471]];
  const adcDeaths = adc ? kills.filter(e => e.victimId === adc.participantId && e.timestamp < 15 * 60000 && [e.killerId, ...(e.assistingParticipantIds || [])].length >= 2 && e.position).map(e => {
    const t = e.timestamp, ap = e.position, sp = posAt(s.participantId, t);
    const sDeath = kills.find(k => k.victimId === s.participantId && t - k.timestamp >= 0 && t - k.timestamp < 30000);
    if (!sDeath && sp && Math.hypot(sp.x - ap.x, sp.y - ap.y) <= 2200) return null; // support byl u toho
    const aF = EN_T.some(([x, y]) => Math.hypot(ap.x - x, ap.y - y) < 950) ? 0.2 : !inBot(ap) ? 0 : Math.hypot(ap.x - OWN_OUT[0], ap.y - OWN_OUT[1]) <= Math.hypot(ap.x - EN_OUT[0], ap.y - EN_OUT[1]) ? 1 : 0.6;
    const aWhy = aF === 0.2 ? 'ADC pod jejich věží' : aF === 0 ? 'ADC mimo bot' : aF === 1 ? 'ADC na botu na vaší půlce' : 'ADC na botu na jejich půlce';
    let sF, sWhy;
    if (sDeath) { const solo = soloDeaths.includes(sDeath); sF = solo ? 1 : 0.5; sWhy = solo ? 'support předtím umřel sám' : 'support předtím umřel ve fightu'; }
    else if (base(sp)) { sF = 0.5; sWhy = 'support v base'; }
    else if (sp && PITS.some(([x, y]) => Math.hypot(sp.x - x, sp.y - y) < 2500) && epic.some(o => Math.abs(o.timestamp - t) < 60000)) { sF = 0.3; sWhy = 'support u objektivu s týmem'; }
    else if (sp && info.participants.some(p => p.teamId === T && p !== s && p !== adc && (() => { const q = posAt(p.participantId, t); return q && Math.hypot(q.x - sp.x, q.y - sp.y) < 1000; })())) { sF = 1; sWhy = 'support přilepený na jiném spoluhráči'; }
    else if (sp && kills.some(k => k !== e && Math.abs(k.timestamp - t) < 20000 && k.position && Math.hypot(sp.x - k.position.x, sp.y - k.position.y) < 1500)) { sF = 0.3; sWhy = 'support zrovna bojoval jinde'; }
    else if (sp && Math.hypot(sp.x - ap.x, sp.y - ap.y) < 4000) { sF = 0.5; sWhy = 'support poblíž, nestihl to'; }
    else { sF = 0.8; sWhy = 'support sám jinde'; }
    return { t, time: clk(t), share: +(aF * sF).toFixed(2), why: `${aWhy}, ${sWhy}` };
  }).filter(Boolean) : [];
  const adc2v1 = adcDeaths.filter(d => d.share > 0);
  const supShare = +adc2v1.reduce((a, d) => a + d.share, 0).toFixed(2);
  const early = kills.filter(e => e.timestamp < 14 * 60000 && [e.killerId, ...(e.assistingParticipantIds || [])].includes(s.participantId)).length;
  const vspm = s.challenges?.visionScorePerMinute ?? (s.visionScore || 0) / (info.gameDuration / 60);
  const cw = s.challenges?.controlWardsPlaced ?? s.visionWardsBoughtInGame ?? 0;
  const out = { name, champion: s.championName, who, isDuo, vspm: +vspm.toFixed(2), cw, roamShare: Math.round(roamShare * 100), grubs, grubsLost, dives: dives.length, early, notes, abandon: { min: withOther, with: withWho, adc2v1: adc2v1.length, share: supShare, soloDeaths: soloDeaths.length, adc: adc?.championName || null } };
  if (vspm < 1.5) note(15 * 60000, '🦯', 'SUPPORT BEZ VIZE', `${name}: vision score ${vspm.toFixed(2)} za minutu (support by měl mít aspoň 1,5–2), ${cw} control wardů. Mapa tmavá jak jeho budoucnost.`, 0.8 + (1.5 - vspm) * 0.8);
  else if (vspm >= 2.2) note(15 * 60000, '👁️', 'VIZE OK', `${name}: ${vspm.toFixed(2)} vision score za minutu, ${cw} control wardů. Aspoň něco.`, 0, 'good');
  if (roamShare < 0.12 && grubs === 0 && grubsLost >= 2) note(9 * 60000, '🐛', 'SUPPORT NEROAMUJE', `${name} strávil v lane fázi mimo botlane jen ${Math.round(roamShare * 100)} % času a na grubech nebyl ani jednou (soupeř jich vzal ${grubsLost}). Support přilepený k ADC je jen drahý ward.`, 0.6);
  else if ((roamShare >= 0.3 || grubs >= 2) && withOther < 3 && supShare < 0.5) note(9 * 60000, '🧭', 'SUPPORT ROAMUJE', `${name}: mimo botlane ${Math.round(roamShare * 100)} % lane fáze, na grubech ${grubs}×.`, 0, 'good');
  if (withOther >= 3) note(3 * 60000, '🏃', `SUPPORT ODEŠEL OD ADC (${withOther} MIN U ${String(withWho).toUpperCase()})`, `${name} byl ${withOther} min lane fáze s championem ${withWho} a ADC (${adc?.championName || '?'}) zůstal daleko a sám.${s.championName === 'Yuumi' ? ' Yuumi přilepená na junglera, zatímco bot hraje 1v2.' : ''} ADC tak hrál 1v2 proti ${eAdc?.championName || '?'} + ${eSup?.championName || '?'}.`, Math.min(3.5, 1.5 + 0.3 * withOther));
  if (soloDeaths.length >= 2) note(soloDeaths[0].timestamp, '💀', `SUPPORT UMÍRÁ SÓLO (${soloDeaths.length}× DO 14:00)`, `${name} umřel ${soloDeaths.length}× do 14:00 (${soloDeaths.map(e => clk(e.timestamp)).join(', ')}) bez kohokoliv z týmu poblíž.${s.championName === 'Yuumi' ? ' Yuumi, která umře sama, musela sama odskočit z ADC.' : ''} Vypadá to na schválný int, nebo aspoň na úplnou ignoraci lajny.`, Math.min(3, 0.8 + 0.5 * soloDeaths.length));
  if (supShare >= 0.3) note(adc2v1[0].t, '⚔️', `${adc?.championName?.toUpperCase() || 'ADC'} SÁM 2v1 (${adc2v1.length}×)`, `ADC (${adc?.championName || '?'}) umřel do 15:00 na dva a víc nepřátel bez supportu: ${adc2v1.map(d => `${d.time} – podíl supportu ${Math.round(d.share * 100)} % (${d.why})`).join('; ')}. Podíl = kde umřel ADC × proč tam support nebyl.`, Math.min(2.5, 0.7 * supShare));
  if (dives.length && supShare < 0.3 && false) note(dives[0].timestamp, '🏰', `ADC DIVNUTÝ ${dives.length}× BEZ SUPPORTU`, `${adc ? adc.championName : 'ADC'} umřel ${dives.length}× pod vlastní věží (${dives.map(e => clk(e.timestamp)).join(', ')}) a ${name} byl daleko nebo mrtvý. Nechat ADC divnout je supportova práce naopak.`, Math.min(2.2, 0.7 * dives.length));
  if (early === 0 && info.gameDuration > 18 * 60) note(14 * 60000, '🐑', 'PASIVNÍ SUPPORT', `${name} nebyl do 14:00 u jediného killu. Žádná agrese, žádný engage, jen stání za minionama.`, 0.6);
  if (WEAK_LANE.has(s.championName) && eSup && eAdc && HOOK.has(eSup.championName) && ALLIN_ADC.has(eAdc.championName)) note(0, '🎯', `DRAFT: ${s.championName.toUpperCase()} DO ${eAdc.championName.toUpperCase()} + ${eSup.championName.toUpperCase()}`, `${name} picknul ${s.championName} proti all-in botlane ${eAdc.championName} + ${eSup.championName}. Proti hooku a divu je to doslova pozvánka na vlastní smrt. Patří sem engage nebo disengage support (Braum, Rell, Alistar, Janna).`, 1.4);
  if (adc && adc.championName === 'Kaisa' && !ENGAGE_FOR_KAISA.has(s.championName)) note(0, '🧩', `DRAFT: ${s.championName.toUpperCase()} K KAI'SE`, `Kai'Sa potřebuje supporta s CC, aby mohla stackovat pasivku a jít na R. ${s.championName} jí nic z toho nedá.`, 0.5);
  return out;
}
