// 방 내용 만들기 (순수 · 시드): 맵 칸에 들어갈 때 run.js enterNode가 부름
// 방 시드 = deriveSeed(런 시드, 칸 id, 'room') → 같은 런 · 같은 칸이면 언제나 같은 내용 (저장할 때 난수 상태가 필요 없음)
// room = { nodeId, type, … } — 전투 방은 { enemies:[적 id…], seed(전투 시드), pool }, 상점은 { stock }(shop.js), 보물은 { rewards }(바로 보상 화면),
//   이벤트는 { event: 이벤트 id }(이번 런에서 아직 안 본 것 먼저 — eventRoom.js)
import { createRng, deriveSeed } from '../rng.js';
import { makeStock } from './shop.js';
import { pickAccessory } from './rewards.js';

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

/** 이벤트 하나 (이번 런에서 안 본 것 먼저, 다 봤으면 아무거나) */
export function pickEvent(rng, events, seen) {
  const all = [...events.keys()];
  const fresh = all.filter((id) => !seen.includes(id));
  const list = fresh.length ? fresh : all;
  return list[Math.floor(rng() * list.length)];
}

/** 보물: 안 가진 장신구 하나 (다 가졌으면 골드) */
export function treasureReward(rng, run, data) {
  const R = data.balance.reward;
  const id = pickAccessory(rng, data.accessories, run.accessories, R.accessoryRarity);
  return id ? { kind: 'accessory', id, taken: false } : { kind: 'gold', value: R.treasureGold, taken: false };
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
  } else if (node.type === 'shop') {
    room.stock = makeStock(rng, run, data);
  } else if (node.type === 'treasure') {
    room.rewards = [treasureReward(rng, run, data)];
  } else if (node.type === 'event') {
    room.event = pickEvent(rng, data.events, run.seenEvents || []);
  }
  return room;
}
