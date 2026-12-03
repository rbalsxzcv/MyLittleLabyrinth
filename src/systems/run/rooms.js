// 방 내용 만들기 (순수 · 시드): 맵 칸에 들어갈 때 run.js enterNode가 부름
// 방 시드 = deriveSeed(런 시드, 칸 id, 'room') → 같은 런 · 같은 칸이면 언제나 같은 내용 (저장할 때 난수 상태가 필요 없음)
// room = { nodeId, type, … } — 전투 방은 { enemies:[적 id…], seed(전투 시드), pool }
import { createRng, deriveSeed } from '../rng.js';

export const BATTLE_TYPES = new Set(['battle', 'elite', 'boss']);

/** 전투 칸의 조우 풀: 보스 · 정예 · 앞쪽 easyFloors층은 easy, 나머지 normal */
export function poolFor(type, floor, mapCfg) {
  if (type === 'boss' || type === 'elite') return type;
  return floor <= (mapCfg.easyFloors ?? 0) ? 'easy' : 'normal';
}

/** 풀에서 조우 하나 (바로 앞 조우와 같은 묶음은 피함 — 풀에 하나뿐이면 그대로) */
export function pickEncounter(rng, groups, last) {
  const key = (g) => g.join('+');
  const options = groups.length > 1 ? groups.filter((g) => key(g) !== last) : groups;
  return [...options[Math.floor(rng() * options.length)]];
}

/**
 * @param {object} run 런 상태 (run.js)
 * @param {{encounters:object, balance:object}} data
 * @param {{id:string, floor:number, type:string}} node
 */
export function makeRoom(run, data, node) {
  const rng = createRng(deriveSeed(run.seed, node.id, 'room'));
  const room = { nodeId: node.id, type: node.type };
  if (BATTLE_TYPES.has(node.type)) {
    const pool = poolFor(node.type, node.floor, data.balance.map);
    room.pool = pool;
    room.enemies = pickEncounter(rng, data.encounters[pool], run.lastEncounter);
    room.seed = deriveSeed(run.seed, node.id, 'battle');
  }
  return room;
}
