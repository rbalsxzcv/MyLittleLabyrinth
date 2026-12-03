// 런 상태 (순수 · 시드, 기획서 4장). 평범한 객체 — 7단계에서 그대로 저장
// 함수는 받은 런을 바꾸지 않고 새 런을 돌려줌
//
//   run = { seed, starter, hp, maxHp, gold, deck:[{id, upgraded}], weapons:[소유 무기 id… (같은 id 여러 개 = 여러 자루)],
//           loadout:{left, right}, accessories:[id…], map(map.js), pos: 지금 칸 id | null(입구), visited:[칸 id…],
//           room: null | {nodeId, type, …, rewards?:[…]}(rooms.js · rewards.js), lastEncounter, stats:{floor, battles, elites, bosses}, removals, seenEvents, result: null | 'win' | 'lose' }
//
// 흐름: availableNodes → enterNode(칸) → (전투면) finishBattle → 보상(room.rewards, claim.js) → leaveRoom → 맵
//   보스를 이기면 result 'win', 지면 'lose'
import { createRng, deriveSeed } from '../rng.js';
import { generateMap } from './map.js';
import { makeRoom, BATTLE_TYPES } from './rooms.js';
import { battleRewards } from './rewards.js';
import { weaponsOfLoadout } from './arsenal.js';

export { weaponsOfLoadout };

/**
 * @param {{data:object, starterId:string, seed:number}} o
 */
export function createRun({ data, starterId, seed }) {
  const starter = data.starters.get(starterId);
  if (!starter) throw new Error(`unknown starter: ${starterId}`);
  const B = data.balance;
  return {
    seed: seed >>> 0,
    starter: starter.id,
    hp: B.player.maxHp,
    maxHp: B.player.maxHp,
    gold: B.run.startGold,
    deck: starter.deck.map((id) => ({ id, upgraded: false })),
    weapons: weaponsOfLoadout(starter.loadout, data.weapons),
    loadout: { ...starter.loadout },
    accessories: [],
    map: generateMap(createRng(deriveSeed(seed, 'map')), B.map),
    pos: null,
    visited: [],
    room: null,
    lastEncounter: null,
    stats: { floor: 0, battles: 0, elites: 0, bosses: 0 },
    removals: 0, // 상점 카드 제거 횟수 (제거 가격이 오름)
    seenEvents: [], // 이번 런에서 본 이벤트 (같은 이벤트가 덜 나오게)
    result: null,
  };
}

/** 지금 갈 수 있는 칸 id (방 안이거나 런이 끝났으면 없음) */
export function availableNodes(run) {
  if (run.result || run.room) return [];
  return run.pos ? run.map.nodes[run.pos].next : run.map.starts;
}

/** 칸에 들어감 → 방 내용 생성. 갈 수 없는 칸이면 null */
export function enterNode(run, data, nodeId) {
  if (!availableNodes(run).includes(nodeId)) return null;
  const node = run.map.nodes[nodeId];
  const room = makeRoom(run, data, node);
  return {
    ...run,
    pos: nodeId,
    visited: [...run.visited, nodeId],
    room,
    lastEncounter: room.enemies ? room.enemies.join('+') : run.lastEncounter,
    seenEvents: room.event ? [...(run.seenEvents || []), room.event] : run.seenEvents || [],
    stats: { ...run.stats, floor: node.floor },
  };
}

/**
 * 전투가 끝남: 체력 반영 · 통계. 지면 런 끝, 보스를 이기면 클리어,
 * 아니면 방에 보상 목록(room.rewards)을 놓음 — 골드는 바로 더하고 받은 것으로 표시 (나머지는 claim.js로)
 */
export function finishBattle(run, data, { hp, result }) {
  if (!run.room || !BATTLE_TYPES.has(run.room.type)) return run;
  if (result !== 'win') return { ...run, hp: 0, room: null, result: 'lose' };
  const type = run.room.type;
  const stats = {
    ...run.stats,
    battles: run.stats.battles + 1,
    elites: run.stats.elites + (type === 'elite' ? 1 : 0),
    bosses: run.stats.bosses + (type === 'boss' ? 1 : 0),
  };
  const next = { ...run, hp: Math.max(1, Math.min(hp, run.maxHp)), stats, room: null };
  if (type === 'boss') return { ...next, result: 'win' };
  const rewards = battleRewards(createRng(deriveSeed(run.seed, run.room.nodeId, 'reward')), next, data, type);
  const gold = rewards.filter((r) => r.kind === 'gold').reduce((s, r) => s + r.value, 0);
  return { ...next, gold: next.gold + gold, room: { ...run.room, done: true, rewards: rewards.map((r) => (r.kind === 'gold' ? { ...r, taken: true } : r)) } };
}

/** 방을 나감 (맵으로) */
export const leaveRoom = (run) => ({ ...run, room: null });
