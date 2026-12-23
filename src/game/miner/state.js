// Spielstand + abgeleitete Werte. Ohne DOM nutzbar (Simulation).
import { UPGRADES, upgradeCost, RELICS, SETS, RELIC_BONUS, SET_BONUS, PRESTIGE_BONUS, MILESTONE_STEP, DEEP_CHESTS, DEEP_CHEST_VALUE,
  CORE_UPGRADES, SKINS, ORES, ZONES, DAILY_MULT, QUEST_TYPES, coreDepth, MACHINES, PLANETS, planetFor, zoneIndexAt } from './config.js';

import { newBoost, sanitizeBoost, FAST_SECONDS } from './boost.js';
import { newStats, sanitizeStats } from './telemetry.js';

export function newState() {
  return {
    v: 2,
    money: 0,
    levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
    best: 0,
    bestEver: 0,        // Rekord über alle Bohrstellen (für Lackierungen)
    metres: 0,          // the records of the planets left behind, added up (see lifetimeMetres)
    runs: 0,
    lastFull: false,    // the last dive filled the cargo bay
    adUpRun: 0,         // the run whose finish already paid its one video upgrade (see adUpgradeOpen)
    adUpAt: 0,          // wall-clock ms of the last upgrade a video paid for (AD_UP_COOLDOWN_MS)
    winchTold: false,   // the winch lesson has been given
    relics: [],
    prestige: 0,
    coreReached: false,
    totalEarned: 0,
    milestone: 0,       // höchster ausgezahlter Meilenstein (m)
    lastSeen: Date.now(),
    mute: false,
    music: true,
    townIntro: false,   // the scripted dwarf town has been found
    moonSeen: false,    // the four-second look at the Moon has been shown
    freeRushUsed: false, // the first last dash is on the house
    rushTokens: 0,      // free last dashes earned from daily missions
    introT: 0,          // seconds since the first dive began, until then
    tut: 0,             // Tutorial-Bits: 1 = erster Lauf vorbei, 2 = Hinweis hartes Gestein, 8 = Hinweis Steinschicht -> Bohrkopf
    lang: null,
    shards: 0,          // Kernsplitter
    core: Object.fromEntries(CORE_UPGRADES.map(u => [u.id, 0])),
    skins: ['classic'],
    skin: 'classic',
    bestIncome: 0,      // record pay of a single run on this planet (prices the 1.5x boost)
    avgIncome: 0,       // gleitender Mittelwert des Ertrags pro Lauf (für Belohnungshöhe)
    daily: { last: null, streak: 0, claimed: null, qdate: null, quests: [] },
    machines: ['driller'],   // dauerhaft gekaufte Bergbau-Geräte
    machine: 'driller',
    boost: newBoost(),   // Tagesgeschenk und 1,5x-Schalter (boost.js)
    stats: newStats(),   // what the player does, for later personalised offers (telemetry.js)
  };
}

export function sanitize(s) {
  const d = newState();
  if (!s || typeof s !== 'object') return d;
  const out = { ...d, ...s };
  if (s.winchTold === undefined && s.runs > 1) out.winchTold = true;
  out.levels = { ...d.levels, ...(s.levels || {}) };
  for (const u of UPGRADES) out.levels[u.id] = Math.max(0, Math.min(u.max, out.levels[u.id] | 0));
  out.core = { ...d.core, ...(s.core || {}) };
  for (const u of CORE_UPGRADES) out.core[u.id] = Math.max(0, Math.min(u.max, out.core[u.id] | 0));
  out.relics = Array.isArray(s.relics) ? s.relics.filter(id => RELICS.some(r => r.id === id)) : [];
  out.skins = Array.isArray(s.skins) ? s.skins.filter(id => SKINS.some(k => k.id === id)) : ['classic'];
  if (!out.skins.includes('classic')) out.skins.unshift('classic');
  if (!out.skins.includes(out.skin)) out.skin = 'classic';
  out.machines = Array.isArray(s.machines) ? s.machines.filter(id => MACHINES.some(m => m.id === id)) : ['driller'];
  if (!out.machines.includes('driller')) out.machines.unshift('driller');
  if (!out.machines.includes(out.machine)) out.machine = 'driller';
  out.money = Number.isFinite(out.money) ? Math.max(0, out.money) : 0;
  out.rushTokens = Math.max(0, Math.min(9, out.rushTokens | 0));
  out.adUpRun = Math.max(0, Math.min(out.runs | 0, out.adUpRun | 0));
  out.adUpAt = Number.isFinite(out.adUpAt) && out.adUpAt > 0 ? Math.min(out.adUpAt, Date.now()) : 0;
  out.shards = Number.isFinite(out.shards) ? Math.max(0, out.shards | 0) : 0;
  out.bestEver = Math.max(out.bestEver || 0, out.best || 0);
  // saves from before the sum existed: every planet left behind was dug at least to its goal
  if (!Number.isFinite(s.metres)) {
    let sum = 0;
    for (let i = 0; i < Math.min(500, out.prestige | 0); i++) sum += coreDepth(i);
    out.metres = sum;
  } else out.metres = Math.max(0, s.metres);
  // a save that already dug past the goal gets its journey without another dive
  if ((out.best || 0) >= coreDepth(out.prestige)) out.coreReached = true;
  out.daily = { ...d.daily, ...(s.daily || {}) };
  if (!Array.isArray(out.daily.quests)) out.daily.quests = [];
  // Spielstände von vor dem Umbau der Zonen: Meilensteine bleiben, der Rest passt automatisch
  out.boost = sanitizeBoost(s.boost);
  out.stats = sanitizeStats(s.stats);
  // saves from before the record existed start from their average run
  out.bestIncome = Number.isFinite(s.bestIncome) ? Math.max(0, s.bestIncome) : Math.max(0, out.avgIncome || 0);
  // players from before the scripted find keep their game as it was
  if (s.townIntro === undefined) out.townIntro = (s.runs | 0) > 3;
  if (s.moonSeen === undefined) out.moonSeen = (s.runs | 0) > 0;
  out.v = 2;
  return out;
}

export function coreVal(s, id) {
  const u = CORE_UPGRADES.find(u => u.id === id);
  return u.value(s.core ? s.core[id] || 0 : 0);
}

export function completeSets(s) {
  return SETS.filter(set => RELICS.filter(r => r.set === set).every(r => s.relics.includes(r.id))).length;
}

export function valueMult(s) {
  return (1 + RELIC_BONUS * s.relics.length + SET_BONUS * completeSets(s))
    * (1 + PRESTIGE_BONUS * s.prestige) * coreVal(s, 'pValue') * planetFor(s.prestige).valueMult;
}

export function machineOf(s) { return MACHINES.find(m => m.id === s.machine) || MACHINES[0]; }
export function planetOf(s) { return planetFor(s.prestige); }

export function canBuyMachine(s, id) {
  const m = MACHINES.find(m => m.id === id);
  return m && !s.machines.includes(id) && Math.max(s.best, s.bestEver || 0) >= m.depth && s.money >= m.price;
}
export function buyMachine(s, id) {
  if (!canBuyMachine(s, id)) return false;
  const m = MACHINES.find(m => m.id === id);
  s.money -= m.price;
  s.machines.push(id);
  s.machine = id;
  return true;
}

/**
 * Heads without a price are earned by depth alone, ONE per dive (the shallowest first): a big dive that passes two marks
 * still gives two moments to celebrate, the second one on the very next dive.
 */
export function grantMachines(s) {
  const reached = Math.max(s.best, s.bestEver || 0);
  const next = MACHINES.filter(m => m.price === 0 && !s.machines.includes(m.id) && reached >= m.depth).sort((a, b) => a.depth - b.depth)[0];
  if (!next) return [];
  s.machines.push(next.id);
  return [next.id];
}

export function stats(s) {
  const L = s.levels, U = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
  const m = machineOf(s), p = planetOf(s);
  return {
    power: U.drill.value(L.drill) * U.engine.bore(L.engine) * coreVal(s, 'pPower') * m.power,
    speed: U.engine.value(L.engine) * m.speed,
    fuelMax: U.tank.value(L.tank) * coreVal(s, 'pFuel') * m.fuel,
    cargoMax: Math.round(U.cargo.value(L.cargo) * m.cargo),
    valueMult: valueMult(s),
    machine: m,
    gravity: p.gravity,
  };
}

// First-timer relief: the first runs carry extra fuel so a new player reaches ore, a haul and a first upgrade before the
// tank runs dry. Keyed on the run number in ONE place; it is 1 from the fourth run on, so veterans never see it.
export const FIRST_RUN_FUEL = [2.4, 1.8, 1.4, 1.15];
export function firstRunFuelMult(runs) {
  return FIRST_RUN_FUEL[runs - 1] ?? 1;
}

export function rigPerMin(s) {
  const u = UPGRADES.find(u => u.id === 'rig');
  return u.value(s.levels.rig) * valueMult(s);
}

export function canBuy(s, id) {
  const u = UPGRADES.find(u => u.id === id);
  const L = s.levels[id];
  return L < u.max && s.money >= upgradeCost(u, L);
}

export function buy(s, id) {
  const u = UPGRADES.find(u => u.id === id);
  const L = s.levels[id];
  if (L >= u.max) return false;
  const c = upgradeCost(u, L);
  if (s.money < c) return false;
  s.money -= c;
  s.levels[id] = L + 1;
  return true;
}

/** After a video paid for an upgrade, no other upgrade video is offered for this long, however short the next dive. */
export const AD_UP_COOLDOWN_MS = 20_000;

/** Milliseconds until the upgrade video may be offered again (0 = not cooling down). */
export function adUpCooldownLeft(s, now = Date.now()) {
  return Math.max(0, (s.adUpAt || 0) + AD_UP_COOLDOWN_MS - now);
}

/**
 * Every finished dive pays for one upgrade by video, on a row the player cannot afford yet. `runs` counts the dive the
 * moment it starts, and the workshop only opens between dives, so "this dive's video is unspent" is adUpRun < runs.
 * And never two within AD_UP_COOLDOWN_MS of each other: rewarded videos get a cooldown after a claim.
 */
export function adUpgradeOpen(s, now = Date.now()) {
  return (s.runs | 0) > 0 && (s.adUpRun | 0) < (s.runs | 0) && adUpCooldownLeft(s, now) === 0;
}

/** May the video pay for this upgrade: one is left for this dive, the upgrade is not maxed and the coins are short. */
export function canAdUpgrade(s, id) {
  const u = UPGRADES.find(u => u.id === id);
  if (!u || !adUpgradeOpen(s)) return false;
  const L = s.levels[id];
  return L < u.max && s.money < upgradeCost(u, L);
}

/** The level the video paid for: no coins change hands, and this dive's video is spent. */
export function adUpgrade(s, id) {
  if (!canAdUpgrade(s, id)) return false;
  s.levels[id] += 1;
  s.adUpRun = s.runs | 0;
  s.adUpAt = Date.now();
  return true;
}

/** The very first core upgrade costs one shard, so the first shard a player ever finds already buys something. */
export function coreCost(s, u) {
  const L = (s.core && s.core[u.id]) || 0;
  return CORE_UPGRADES.every(k => !((s.core && s.core[k.id]) || 0)) ? 1 : u.cost(L);
}

export function buyCore(s, id) {
  const u = CORE_UPGRADES.find(u => u.id === id);
  const L = s.core[id] || 0;
  if (L >= u.max) return false;
  const c = coreCost(s, u);
  if (s.shards < c) return false;
  s.shards -= c;
  s.core[id] = L + 1;
  return true;
}

export function earn(s, v) {
  s.money += v;
  s.totalEarned += v;
}

// Meilenstein-Bonus: neuer Rekord alle 50 m. Liefert Liste [{depth, bonus}]
export function milestones(s, depth) {
  const out = [];
  // half steps, so the chests between two round marks are met too
  const step = MILESTONE_STEP / 2;
  const reached = Math.floor(depth / step) * step;
  for (let m = s.milestone + step; m <= reached; m += step) {
    let bonus = m % MILESTONE_STEP === 0 ? 8 * Math.pow(m / 10, 1.6) : 0;
    if (DEEP_CHESTS.includes(m)) bonus += DEEP_CHEST_VALUE;
    if (bonus) out.push({ depth: m, bonus: Math.round(bonus * valueMult(s)) });
  }
  if (reached > s.milestone) s.milestone = reached;
  return out;
}

export function offlineEarnings(s, now = Date.now()) {
  const capH = coreVal(s, 'pOffline');
  const sec = Math.max(0, Math.min(capH * 3600, (now - (s.lastSeen || now)) / 1000));
  return { sec, amount: (rigPerMin(s) * sec) / 60 };
}

// Kernsplitter für eine neue Bohrstelle: Grundwert + Rekordtiefe + Fundstücke
export function shardGain(s) {
  return 10 + Math.floor(s.best / 100) + Math.floor(s.relics.length / 2);
}

/** The leaderboard's score: the depth record of every planet, the present one included, added up. */
export const lifetimeMetres = (s) => Math.floor((s?.metres || 0) + (s?.best || 0));

export function prestige(s) {
  s.shards += shardGain(s);
  s.metres = (s.metres || 0) + s.best;
  s.prestige += 1;
  s.money = coreVal(s, 'pStart');
  for (const k in s.levels) s.levels[k] = 0;
  s.best = 0;
  s.milestone = 0;
  s.bestIncome = 0; // a new planet starts a new record (the upgrades start over too)
  s.coreReached = false;
}

// ---------- Lackierungen ----------
export function skinUnlocked(s, skin) {
  const u = skin.unlock;
  switch (u.t) {
    case 'always': return true;
    case 'depth': return Math.max(s.bestEver || 0, s.best) >= u.v;
    case 'relics': return s.relics.length >= u.v;
    case 'sets': return completeSets(s) >= u.v;
    case 'streak': return (s.daily && s.daily.streak || 0) >= u.v;
    case 'prestige': return s.prestige >= u.v;
  }
  return false;
}
// Premium-Skins mit Kernsplittern kaufen
export function buySkin(s, id) {
  const k = SKINS.find(x => x.id === id);
  if (!k || k.unlock.t !== 'shards' || s.skins.includes(id) || s.shards < k.unlock.v) return false;
  s.shards -= k.unlock.v;
  s.skins.push(id);
  s.skin = id;
  return true;
}

// Prüft alle Lackierungen, schaltet neue frei und liefert die neu freigeschalteten
export function checkSkins(s) {
  const fresh = [];
  for (const k of SKINS) if (!s.skins.includes(k.id) && skinUnlocked(s, k)) { s.skins.push(k.id); fresh.push(k.id); }
  return fresh;
}

// ---------- Tagesbelohnung & Aufträge ----------
export function dayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function prevDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d - 1);
  return dayKey(dt);
}
// Basiswert für Belohnungen: an das aktuelle Einkommen gekoppelt, damit sie nie belanglos werden
export function rewardBase(s) {
  return Math.max(60, Math.round(s.avgIncome || 0));
}

// Liefert den Stand der Tagesbelohnung: { available, day (1..7), amount }
export function dailyStatus(s, today = dayKey()) {
  const d = s.daily;
  if (d.claimed === today) return { available: false, day: d.streak, amount: 0 };
  const continues = d.claimed && d.claimed === prevDayKey(today);
  const streak = continues ? d.streak + 1 : 1;
  const day = ((streak - 1) % 7) + 1;
  return { available: true, day, streak, amount: Math.round(rewardBase(s) * 2 * DAILY_MULT[day - 1]) };
}
export function claimDaily(s, mult = 1, today = dayKey()) {
  const st = dailyStatus(s, today);
  if (!st.available) return 0;
  s.daily.claimed = today;
  s.daily.streak = st.streak;
  const amt = st.amount * mult;
  earn(s, amt);
  return amt;
}

function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// Drei Aufträge pro Tag, passend zum Fortschritt (nur erreichbare Erze und Tiefen)
export function ensureQuests(s, today = dayKey()) {
  if (s.daily.qdate === today && s.daily.quests.length) { givePrizes(s.daily.quests); return false; }
  let h = hashStr(today + ':' + s.prestige);
  const R = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
  const maxZone = zoneIndexAt(Math.max(30, s.best));
  const reachableOres = ORES.filter(o => ZONES.slice(0, maxZone + 1).some(z => z.ores.some(([id]) => id === o.id)));
  const types = QUEST_TYPES.slice();
  const pick = [];
  while (pick.length < 3) { const t = types.splice(Math.floor(R() * types.length), 1)[0]; pick.push(t); }
  const base = rewardBase(s);
  s.daily.quests = pick.map((type, i) => {
    let target, extra = null, mult = 3;
    switch (type) {
      case 'ore': { const o = reachableOres[Math.max(0, reachableOres.length - 1 - Math.floor(R() * Math.min(3, reachableOres.length)))]; extra = o.id; target = 8 + Math.floor(R() * 3) * 6; mult = 3; break; }
      case 'depth': target = Math.max(30, Math.round(Math.min(coreDepth(s.prestige), Math.max(30, s.best) * (0.85 + R() * 0.2)) / 10) * 10); mult = 4; break;
      case 'runs': target = 4 + Math.floor(R() * 3) * 2; mult = 3; break;
      case 'fuel': target = 3 + Math.floor(R() * 3) * 2; mult = 2.5; break;
      case 'gas': target = maxZone >= 1 ? 2 + Math.floor(R() * 3) : 0; mult = 2.5; break;
      case 'combo': target = 4 + Math.floor(R() * 3); mult = 2.5; break;
      case 'earn': target = Math.max(200, Math.round(base * (3 + Math.floor(R() * 3)) / 10) * 10); mult = 3; break;
    }
    if (type === 'gas' && target === 0) { type = 'combo'; target = 3; }
    return { type, target, extra, progress: 0, reward: Math.round(base * mult), claimed: false };
  });
  givePrizes(s.daily.quests);
  s.daily.qdate = today;
  return true;
}

// Two of the day's three missions carry a prize on top of their coins: one a free 1.5x boost, one a free last dash.
export const QUEST_PRIZES = [null, 'fast', 'rush'];
function givePrizes(quests) {
  if (quests.some(q => q.prize)) return;
  quests.forEach((q, i) => { if (QUEST_PRIZES[i]) q.prize = QUEST_PRIZES[i]; });
}

// Fortschritt melden: kind = Auftragstyp; value = Menge (bei depth/combo: erreichter Wert)
export function questEvent(s, kind, value = 1, extra = null) {
  let done = [];
  for (const q of s.daily.quests) {
    if (q.claimed || q.type !== kind || q.progress >= q.target) continue;
    if (kind === 'ore' && q.extra !== extra) continue;
    if (kind === 'depth' || kind === 'combo') q.progress = Math.max(q.progress, Math.floor(value));
    else q.progress += value;
    if (q.progress >= q.target) { q.progress = q.target; done.push(q); }
  }
  return done;
}

/** Every mission that is done and not yet paid; returns what they paid together. */
export function claimAllQuests(s) {
  return s.daily.quests.reduce((sum, _, i) => sum + claimQuest(s, i), 0);
}

export function claimQuest(s, i) {
  const q = s.daily.quests[i];
  if (!q || q.claimed || q.progress < q.target) return 0;
  q.claimed = true;
  earn(s, q.reward);
  // a boost is banked as time on the 1.5x switch (switched on by the player), a dash as a free token
  if (q.prize === 'fast') s.boost.fastLeft = Math.min(FAST_SECONDS * 3, s.boost.fastLeft + FAST_SECONDS);
  if (q.prize === 'rush') s.rushTokens = (s.rushTokens || 0) + 1;
  return q.reward;
}
