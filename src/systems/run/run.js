// 런 상태 (순수 · 시드, 기획서 4장). 평범한 객체 — 7단계에서 그대로 저장
// 함수는 받은 런을 바꾸지 않고 새 런을 돌려줌
//
//   run = { seed, starter, hp, maxHp, gold, deck:[{id, upgraded}], weapons:[소유 무기 id… (같은 id 여러 개 = 여러 자루)],
//           loadout:{left, right}, accessories:[id…], map(map.js), pos: 지금 칸 id | null(입구), visited:[칸 id…],
//           room: null | {nodeId, type, …}(rooms.js), lastEncounter, stats:{floor, battles, elites, bosses}, result: null | 'win' | 'lose' }
//
// 흐름: availableNodes → enterNode(칸) → (전투면) finishBattle → … → leaveRoom → 맵. 보스를 이기면 result 'win', 체력 0이면 'lose'
import { createRng, deriveSeed } from '../rng.js';
import { generateMap } from './map.js';
import { makeRoom, BATTLE_TYPES } from './rooms.js';

/** 로드아웃의 무기를 소유 목록으로 (양손 무기 = 1자루, 한손 무기를 두 손에 = 2자루) */
export function weaponsOfLoadout(loadout, weapons) {
  const { left, right } = loadout;
  if (left && left === right && weapons.get(left)?.hands === 2) return [left];
  return [left, right].filter(Boolean);
}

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
    stats: { ...run.stats, floor: node.floor },
  };
}

/** 전투가 끝남: 체력 반영 · 통계. 지면 런 끝, 보스를 이기면 클리어, 아니면 방을 나감 */
export function finishBattle(run, { hp, result }) {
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
  if (type === 'boss') next.result = 'win';
  return next;
}

/** 방을 나감 (맵으로) */
export const leaveRoom = (run) => ({ ...run, room: null });
