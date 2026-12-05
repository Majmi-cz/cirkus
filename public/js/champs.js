// Obtížnost championů a profil team compu.
// DIFF: [skill floor, skill ceiling] 1–10, obtížnost = průměr. Pravidla od Majmiho (Qiyana je podle něj lehká):
// ADC jsou obecně těžší než APC (mágové na botu jsou nejlehčí), Kalista a Aphelios nejtěžší,
// Caitlyn a Miss Fortune nejlehčí ADC, Kai'Sa je složitá, ale pod Aphelios a Kalistou.
export const DIFF = {
  // ADC
  Aphelios: [9, 10], Kalista: [9, 10], Kaisa: [7, 9], Vayne: [7, 9], Draven: [7, 9], Zeri: [7, 9], Samira: [6, 9], Ezreal: [6, 9],
  Xayah: [6, 8], Lucian: [6, 8], Nilah: [6, 8], Corki: [6, 8], Yunara: [5, 8], Twitch: [5, 8], Jhin: [5, 7], Varus: [5, 7], Tristana: [5, 7],
  Smolder: [4, 7], Jinx: [4, 7], KogMaw: [4, 6], Ashe: [3, 6], Sivir: [3, 6], Caitlyn: [3, 5], MissFortune: [2, 5],
  // mágové (na botu = APC, nejlehčí)
  Ziggs: [2, 4], Seraphine: [2, 4], Swain: [2, 4], Karthus: [2, 4], Veigar: [2, 4], Brand: [2, 4], Lux: [2, 4], Xerath: [2, 4], Heimerdinger: [2, 4],
  Annie: [1, 3], Malzahar: [1, 3], Vex: [2, 4], Galio: [3, 5], Lissandra: [3, 5], Ahri: [4, 6], Syndra: [5, 7], Viktor: [4, 7], Orianna: [6, 8],
  TwistedFate: [5, 7], Taliyah: [5, 7], Anivia: [5, 7], Hwei: [6, 8], Aurora: [6, 8], Mel: [4, 6], Cassiopeia: [6, 8], Ryze: [7, 9], Azir: [8, 10],
  Velkoz: [3, 5], Zoe: [6, 8], AurelionSol: [5, 7], Neeko: [3, 5], Vladimir: [5, 7], Kassadin: [5, 8], Ekko: [6, 8], Fizz: [5, 7],
  // assassini a mid
  Zed: [7, 9], Akali: [7, 9], Katarina: [7, 9], Leblanc: [7, 9], Qiyana: [4, 6], Talon: [5, 7], Yasuo: [7, 9], Yone: [6, 8], Sylas: [6, 8], Naafiri: [3, 5],
  // jungle
  LeeSin: [8, 10], Nidalee: [8, 10], Elise: [7, 9], Kindred: [6, 8], Graves: [5, 7], Viego: [6, 8], Khazix: [5, 7], Rengar: [6, 8], Evelynn: [6, 8],
  Lillia: [6, 8], Belveth: [5, 7], Hecarim: [4, 6], Vi: [3, 5], Warwick: [1, 3], Amumu: [2, 4], Sejuani: [3, 5], Zac: [4, 6], JarvanIV: [4, 6],
  XinZhao: [3, 5], MasterYi: [2, 6], Nocturne: [2, 4], Briar: [3, 5], Diana: [4, 6], Shaco: [6, 8], Ivern: [6, 8], Kayn: [5, 7], Udyr: [4, 6], Nunu: [3, 5], Fiddlesticks: [4, 6], RekSai: [5, 7], Skarner: [3, 5],
  // top
  Garen: [1, 3], Darius: [3, 5], Malphite: [1, 3], Mordekaiser: [2, 4], Sett: [2, 4], Nasus: [2, 4], Teemo: [2, 4], Fiora: [7, 9], Camille: [7, 9],
  Jax: [4, 7], Gwen: [5, 7], Gangplank: [8, 10], Jayce: [6, 8], Kennen: [5, 7], Ornn: [4, 6], Shen: [4, 6], Renekton: [4, 6], Aatrox: [6, 8],
  Kled: [6, 8], Gnar: [6, 8], Rumble: [6, 8], Urgot: [3, 5], Volibear: [2, 4], Illaoi: [4, 6], Yorick: [3, 5], Trundle: [3, 5], Tryndamere: [3, 6],
  Olaf: [2, 4], Kayle: [4, 7], Quinn: [4, 6], Sion: [3, 5], Chogath: [2, 4], DrMundo: [1, 3], KSante: [8, 10], Ambessa: [6, 8], Irelia: [8, 10], Riven: [8, 10], Pantheon: [3, 5], Poppy: [3, 5], Singed: [5, 7], Gragas: [5, 7], Wukong: [3, 5], MonkeyKing: [3, 5],
  // support
  Soraka: [2, 4], Sona: [2, 4], Yuumi: [1, 3], Janna: [4, 6], Lulu: [4, 6], Nami: [4, 6], Milio: [2, 4], Karma: [4, 6], Leona: [2, 4], Nautilus: [2, 4],
  Alistar: [4, 6], Thresh: [7, 9], Blitzcrank: [4, 6], Pyke: [6, 8], Rakan: [5, 7], Bard: [7, 9], Braum: [3, 5], Rell: [4, 6], Taric: [2, 4],
  Senna: [5, 7], Zyra: [3, 5], Morgana: [2, 4], Renata: [5, 7], Zilean: [4, 6], TahmKench: [3, 5], Maokai: [2, 4]
};
export const APC = new Set(['Ziggs', 'Seraphine', 'Swain', 'Karthus', 'Veigar', 'Brand', 'Lux', 'Xerath', 'Heimerdinger', 'Hwei', 'Cassiopeia', 'Syndra', 'Velkoz', 'Mel']);
export function diffOf(champ, role) {
  const d = DIFF[champ] || [4, 6];
  let v = (d[0] + d[1]) / 2;
  if (role === 'BOTTOM' && APC.has(champ)) v = Math.min(v, 3); // APC na botu = k hovnu
  return +v.toFixed(1);
}
// Profil compu: P poke, E engage, T teamfight (AoE), A early agrese, L late scaling, K pick, S split push, D peel/ochrana
export const COMP = {
  Aphelios: 'TLL', Kalista: 'AAE', Kaisa: 'LLK', Vayne: 'LLS', Draven: 'AAA', Zeri: 'LLT', Samira: 'TAE', Ezreal: 'PPL', Xayah: 'TL', Lucian: 'AA',
  Nilah: 'TA', Corki: 'PPL', Twitch: 'LLT', Jhin: 'PKT', Varus: 'PPK', Tristana: 'AL', Smolder: 'LLLP', Jinx: 'LLT', KogMaw: 'LLL', Ashe: 'KEP',
  Sivir: 'TS', Caitlyn: 'PPA', MissFortune: 'TTA', Yunara: 'LL',
  Ziggs: 'PPS', Seraphine: 'TTD', Swain: 'TT', Karthus: 'TL', Veigar: 'LK', Brand: 'PT', Lux: 'PPK', Xerath: 'PPP', Heimerdinger: 'PA',
  Annie: 'EK', Malzahar: 'K', Vex: 'TE', Galio: 'ET', Lissandra: 'EK', Ahri: 'KK', Syndra: 'PK', Viktor: 'PTL', Orianna: 'TTD', TwistedFate: 'KS',
  Taliyah: 'PK', Anivia: 'TP', Hwei: 'PPT', Aurora: 'KA', Mel: 'PT', Cassiopeia: 'TL', Ryze: 'TL', Azir: 'TLP', Velkoz: 'PP', Zoe: 'PK', AurelionSol: 'TLL',
  Neeko: 'ET', Vladimir: 'TL', Kassadin: 'LLL', Ekko: 'KA', Fizz: 'K', Zed: 'KAS', Akali: 'K', Katarina: 'TK', Leblanc: 'KA', Qiyana: 'KE', Talon: 'KA',
  Yasuo: 'TL', Yone: 'TL', Sylas: 'AT', Naafiri: 'KA',
  LeeSin: 'AAK', Nidalee: 'AAP', Elise: 'AAK', Kindred: 'AL', Graves: 'A', Viego: 'L', Khazix: 'K', Rengar: 'KK', Evelynn: 'K', Lillia: 'T', Belveth: 'LS',
  Hecarim: 'E', Vi: 'EK', Warwick: 'A', Amumu: 'ET', Sejuani: 'ET', Zac: 'ET', JarvanIV: 'EAE', XinZhao: 'AA', MasterYi: 'L', Nocturne: 'EK', Briar: 'AE',
  Diana: 'ET', Shaco: 'AK', Ivern: 'D', Kayn: 'L', Udyr: 'A', Nunu: 'EK', Fiddlesticks: 'TT', RekSai: 'AE', Skarner: 'EK',
  Garen: 'A', Darius: 'A', Malphite: 'EET', Mordekaiser: 'AK', Sett: 'AT', Nasus: 'LS', Teemo: 'PS', Fiora: 'SL', Camille: 'SK', Jax: 'SL', Gwen: 'LS',
  Gangplank: 'TL', Jayce: 'PA', Kennen: 'ET', Ornn: 'ETL', Shen: 'ED', Renekton: 'A', Aatrox: 'TA', Kled: 'EA', Gnar: 'ET', Rumble: 'T', Urgot: 'A',
  Volibear: 'AE', Illaoi: 'S', Yorick: 'SS', Trundle: 'SA', Tryndamere: 'SSL', Olaf: 'A', Kayle: 'LLL', Quinn: 'SA', Sion: 'ES', Chogath: 'L', DrMundo: 'L',
  KSante: 'ED', Ambessa: 'A', Irelia: 'AS', Riven: 'AS', Pantheon: 'AK', Poppy: 'DE', Singed: 'S', Gragas: 'E', Wukong: 'ET', MonkeyKing: 'ET',
  Soraka: 'DD', Sona: 'TD', Yuumi: 'D', Janna: 'DD', Lulu: 'DD', Nami: 'DA', Milio: 'DD', Karma: 'PD', Leona: 'EE', Nautilus: 'EK', Alistar: 'ED',
  Thresh: 'KD', Blitzcrank: 'KK', Pyke: 'K', Rakan: 'ET', Bard: 'K', Braum: 'DD', Rell: 'ET', Taric: 'D', Senna: 'PL', Zyra: 'PT', Morgana: 'KD',
  Renata: 'TD', Zilean: 'D', TahmKench: 'D', Maokai: 'E'
};
export const CAT = { P: ['poke', '🏹', 'Poke'], E: ['engage', '💥', 'Engage'], T: ['teamfight', '🌪', 'Teamfight'], A: ['early', '⚡', 'Early game'], L: ['late', '🕰', 'Late scaling'], K: ['pick', '🎯', 'Pick'], S: ['split', '🪓', 'Split push'], D: ['peel', '🛡', 'Ochrana (peel)'] };
export function compProfile(champs) {
  const o = Object.fromEntries(Object.keys(CAT).map(k => [k, 0]));
  for (const c of champs) for (const ch of COMP[c] || '') o[ch]++;
  return o;
}
