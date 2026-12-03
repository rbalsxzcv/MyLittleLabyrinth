// 런 데이터 검사 (순수, 6단계): 조우 묶음(encounters.json) · 이벤트(events.json) · balance의 run · map · reward · rest · shop 칸
// data.js buildGameData가 씀. 문제는 문구 목록으로 (개발자용 — 화면 문구 아님)
import { ID_RE, isInt, outcomeIssues } from './dataRules.js';
import { NODE_TYPES } from './run/map.js';

export const POOLS = ['easy', 'normal', 'elite', 'boss'];
// 풀마다 들어갈 수 있는 적 tier (보스 풀에는 보스가 꼭 하나, 정예 풀에는 정예가 꼭 하나)
const POOL_TIERS = { easy: ['normal'], normal: ['normal'], elite: ['normal', 'elite'], boss: ['normal', 'boss'] };
const MUST = { elite: 'elite', boss: 'boss' };
const MAX_ENEMIES = 3;

/** data/encounters.json → { encounters:{easy:[[id…]…], …}, issues } */
export function validateEncounters(json, enemies) {
  const issues = [];
  const encounters = {};
  for (const pool of POOLS) {
    const groups = json?.pools?.[pool];
    encounters[pool] = [];
    if (!Array.isArray(groups) || !groups.length) {
      issues.push(`encounters.${pool}: 묶음 없음`);
      continue;
    }
    groups.forEach((g, i) => {
      const where = `encounters.${pool}[${i}]`;
      if (!Array.isArray(g) || g.length < 1 || g.length > MAX_ENEMIES) return issues.push(`${where}: 적 1~${MAX_ENEMIES}`);
      const unknown = g.filter((id) => !enemies.has(id));
      if (unknown.length) return issues.push(`${where}: 모르는 적 ${unknown.join(', ')}`);
      const tiers = g.map((id) => enemies.get(id).tier);
      const wrong = tiers.filter((t) => !POOL_TIERS[pool].includes(t));
      if (wrong.length) return issues.push(`${where}: ${pool} 풀에 ${wrong.join(', ')} 적`);
      if (MUST[pool] && !tiers.includes(MUST[pool])) return issues.push(`${where}: ${MUST[pool]} 적이 없음`);
      encounters[pool].push([...g]);
    });
  }
  return { encounters, issues };
}

const MAX_CHOICES = 4;

/** data/events.json → { events: Map, issues } (선택지 1~4개, require.gold, outcomes는 vocab outcomes 규칙) */
export function validateEvents(json, refs) {
  const issues = [];
  const events = new Map();
  for (const e of json?.events || []) {
    const id = e?.id;
    const bad = [];
    if (!ID_RE.test(id || '')) bad.push('bad id');
    if (events.has(id)) bad.push('중복 id');
    const choices = Array.isArray(e?.choices) ? e.choices : [];
    if (choices.length < 1 || choices.length > MAX_CHOICES) bad.push(`선택지 1~${MAX_CHOICES}개`);
    const seen = new Set();
    choices.forEach((c, i) => {
      const w = `choices[${i}]`;
      if (!ID_RE.test(c?.id || '') || seen.has(c.id)) bad.push(`${w}: id`);
      seen.add(c?.id);
      if (c?.require !== undefined && !isInt(c.require?.gold, 1, 9999)) bad.push(`${w}: require.gold는 1~9999`);
      bad.push(...outcomeIssues(c?.outcomes, w, refs));
    });
    if (bad.length) issues.push(`event ${id}: ${bad.join(', ')}`);
    else events.set(id, e);
  }
  if (!events.size) issues.push('events: 이벤트 없음');
  return { events, issues };
}

/** balance.run · balance.map 칸 검사 → 문제 목록 */
export function runBalanceIssues(b) {
  const out = [];
  const R = b?.run || {};
  if (!isInt(R.accessorySlots, 1, 6)) out.push('balance.run.accessorySlots: 1~6');
  if (!isInt(R.startGold, 0, 9999)) out.push('balance.run.startGold: 0~9999');
  if (!isInt(R.weaponSlots, 2, 8)) out.push('balance.run.weaponSlots: 2~8');
  const M = b?.map || {};
  if (!isInt(M.floors, 3, 30)) out.push('balance.map.floors: 3~30');
  if (!isInt(M.rows, 1, 9)) out.push('balance.map.rows: 1~9');
  if (!isInt(M.paths, 1, 12)) out.push('balance.map.paths: 1~12');
  if (!isInt(M.easyFloors, 0, 30)) out.push('balance.map.easyFloors: 0~30');
  const types = NODE_TYPES.filter((t) => t !== 'boss');
  for (const [k, type] of Object.entries(M.fixed || {})) {
    if (!isInt(Number(k), 1, (M.floors || 1) - 1)) out.push(`balance.map.fixed.${k}: 층은 1~${(M.floors || 1) - 1}`);
    if (!types.includes(type)) out.push(`balance.map.fixed.${k}: 모르는 종류 ${type}`);
  }
  const w = M.weights || {};
  for (const [type, n] of Object.entries(w)) {
    if (!types.includes(type) || type === 'treasure') out.push(`balance.map.weights.${type}: 뽑을 수 없는 종류`);
    else if (!isInt(n, 0, 1000)) out.push(`balance.map.weights.${type}: 0~1000`);
  }
  if (!Object.values(w).some((n) => n > 0)) out.push('balance.map.weights: 가중치가 전부 0');
  for (const [type, n] of Object.entries(M.minFloor || {})) {
    if (!types.includes(type)) out.push(`balance.map.minFloor.${type}: 모르는 종류`);
    else if (!isInt(n, 1, 30)) out.push(`balance.map.minFloor.${type}: 1~30`);
  }
  out.push(...rewardBalanceIssues(b?.reward), ...shopBalanceIssues(b));
  return out;
}

const RARITY_KEYS = ['common', 'uncommon', 'rare'];
const TIER_KEYS = ['battle', 'elite', 'boss']; // 방 종류

/** 가중치 표 {키: 0~1000} — 키는 keys 안, 하나는 0보다 커야 */
function weightIssues(w, keys, where) {
  if (!w || typeof w !== 'object') return [`${where}: 없음`];
  const out = [];
  for (const [k, n] of Object.entries(w)) {
    if (!keys.includes(k)) out.push(`${where}.${k}: 모르는 키`);
    else if (!isInt(n, 0, 1000)) out.push(`${where}.${k}: 0~1000`);
  }
  if (!Object.values(w).some((n) => n > 0)) out.push(`${where}: 가중치가 전부 0`);
  return out;
}

/** balance.reward 칸 검사 */
function rewardBalanceIssues(R) {
  if (!R) return ['balance.reward: 없음'];
  const out = [];
  if (!isInt(R.cardChoices, 1, 5)) out.push('balance.reward.cardChoices: 1~5');
  if (!isInt(R.equippedTagPct, 0, 100)) out.push('balance.reward.equippedTagPct: 0~100');
  if (!isInt(R.eliteWeaponPct, 0, 100)) out.push('balance.reward.eliteWeaponPct: 0~100');
  for (const t of TIER_KEYS) {
    out.push(...weightIssues(R.rarity?.[t], RARITY_KEYS, `balance.reward.rarity.${t}`));
    const g = R.gold?.[t];
    if (!Array.isArray(g) || g.length !== 2 || !isInt(g[0], 0, 9999) || !isInt(g[1], g[0], 9999)) out.push(`balance.reward.gold.${t}: [최소, 최대]`);
  }
  out.push(...weightIssues(R.accessoryRarity, RARITY_KEYS, 'balance.reward.accessoryRarity'));
  if (!isInt(R.treasureGold, 0, 9999)) out.push('balance.reward.treasureGold: 0~9999');
  return out;
}

/** balance.rest · balance.shop 칸 검사 */
function shopBalanceIssues(b) {
  const out = [];
  if (!isInt(b?.rest?.healPct, 0, 100)) out.push('balance.rest.healPct: 0~100');
  const S = b?.shop;
  if (!S) return [...out, 'balance.shop: 없음'];
  for (const [k, max] of [['cards', 8], ['weapons', 4], ['accessories', 4], ['jitterPct', 50], ['removeBase', 9999], ['removeStep', 9999]]) {
    if (!isInt(S[k], 0, max)) out.push(`balance.shop.${k}: 0~${max}`);
  }
  if (!isInt(S.price?.weapon, 0, 9999)) out.push('balance.shop.price.weapon: 0~9999');
  for (const part of ['card', 'accessory']) for (const r of RARITY_KEYS) if (!isInt(S.price?.[part]?.[r], 0, 9999)) out.push(`balance.shop.price.${part}.${r}: 0~9999`);
  return out;
}
