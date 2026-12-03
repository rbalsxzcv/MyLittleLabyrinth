// 런 데이터 검사 (순수, 6단계): 조우 묶음(encounters.json) · balance의 run · map 칸
// data.js buildGameData가 씀. 문제는 문구 목록으로 (개발자용 — 화면 문구 아님)
import { isInt } from './dataRules.js';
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
  return out;
}
