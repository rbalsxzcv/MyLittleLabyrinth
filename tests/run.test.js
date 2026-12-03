// 런 상태 (src/systems/run/run.js · rooms.js)
import { describe, it, expect } from './lib/runner.js';
import { loadGameData } from './lib/gameData.js';
import { createRun, availableNodes, enterNode, finishBattle, leaveRoom, weaponsOfLoadout } from '../src/systems/run/run.js';
import { poolFor, pickEncounter } from '../src/systems/run/rooms.js';
import { createRng } from '../src/systems/rng.js';

const data = await loadGameData();
const B = data.balance;

describe('run — 런 상태', () => {
  it('createRun: 시작 세트의 덱 · 무기 · 체력 · 골드, 입구에서 출발', () => {
    const run = createRun({ data, starterId: 'gunslinger', seed: 11 });
    const starter = data.starters.get('gunslinger');
    expect(run.deck.map((c) => c.id)).toEqual(starter.deck);
    expect(run.deck.every((c) => c.upgraded === false)).toBeTruthy();
    expect(run.loadout).toEqual(starter.loadout);
    expect(run.weapons).toEqual(['dagger', 'pistol']);
    expect([run.hp, run.maxHp, run.gold]).toEqual([B.player.maxHp, B.player.maxHp, B.run.startGold]);
    expect(run.pos).toBe(null);
    expect(availableNodes(run)).toEqual(run.map.starts);
    expect(createRun({ data, starterId: 'gunslinger', seed: 11 })).toEqual(run);
    expect(() => createRun({ data, starterId: 'nobody', seed: 1 })).toThrow();
  });

  it('weaponsOfLoadout: 양손 무기 1자루, 같은 한손 무기를 두 손에 = 2자루', () => {
    expect(weaponsOfLoadout({ left: 'greatsword', right: 'greatsword' }, data.weapons)).toEqual(['greatsword']);
    expect(weaponsOfLoadout({ left: 'dagger', right: 'dagger' }, data.weapons)).toEqual(['dagger', 'dagger']);
    expect(weaponsOfLoadout({ left: null, right: 'pistol' }, data.weapons)).toEqual(['pistol']);
  });

  it('enterNode: 갈 수 있는 칸만, 1층은 easy 조우 전투 · 같은 런 같은 칸 = 같은 조우', () => {
    const run = createRun({ data, starterId: 'swordsman', seed: 3 });
    const far = Object.values(run.map.nodes).find((n) => n.floor === 5).id;
    expect(enterNode(run, data, far)).toBe(null);
    const id = run.map.starts[0];
    const a = enterNode(run, data, id);
    expect([a.pos, a.room.type, a.room.pool, a.stats.floor]).toEqual([id, 'battle', 'easy', 1]);
    expect(data.encounters.easy.map((g) => g.join('+')).includes(a.room.enemies.join('+'))).toBeTruthy();
    expect(enterNode(run, data, id).room).toEqual(a.room);
    expect(availableNodes(a)).toEqual([]); // 방 안에서는 못 움직임
    expect(run.pos).toBe(null); // 원래 런은 그대로
  });

  it('finishBattle: 이기면 체력 · 통계 반영 후 맵으로 (다음 칸), 지면 런 끝', () => {
    const run = enterNode(createRun({ data, starterId: 'swordsman', seed: 3 }), data, null) || null;
    expect(run).toBe(null);
    const r0 = createRun({ data, starterId: 'swordsman', seed: 3 });
    const r1 = enterNode(r0, data, r0.map.starts[0]);
    const won = finishBattle(r1, data, { hp: 41, result: 'win' });
    expect([won.hp, won.result, won.stats.battles]).toEqual([41, null, 1]);
    // 보상: 골드는 바로 더하고 받은 것으로, 카드 후보는 남음 → 방을 나가야 다음 칸
    const [gold, cards] = won.room.rewards;
    expect([gold.kind, gold.taken, cards.kind, cards.taken, cards.choices.length]).toEqual(['gold', true, 'cards', false, B.reward.cardChoices]);
    expect(won.gold).toBe(r0.gold + gold.value);
    expect(availableNodes(won)).toEqual([]);
    expect(availableNodes(leaveRoom(won))).toEqual(r0.map.nodes[r0.map.starts[0]].next);
    const lost = finishBattle(r1, data, { hp: 0, result: 'lose' });
    expect([lost.hp, lost.result, availableNodes(lost)]).toEqual([0, 'lose', []]);
    expect(finishBattle(leaveRoom(won), data, { hp: 1, result: 'win' })).toEqual(leaveRoom(won)); // 전투 방이 아니면 그대로
  });

  it('보스를 이기면 클리어 · 정예/보스 통계', () => {
    let run = createRun({ data, starterId: 'caster', seed: 9 });
    // 첫 출발점부터 next[0]으로 끝까지 걸어감 (전투는 바로 이김, 나머지 방은 그냥 나감)
    while (!run.result) {
      run = enterNode(run, data, availableNodes(run)[0]);
      if (['battle', 'elite', 'boss'].includes(run.room.type)) run = finishBattle(run, data, { hp: run.hp, result: 'win' });
      if (run.room) run = leaveRoom(run);
    }
    expect(run.result).toBe('win');
    expect(run.stats.floor).toBe(B.map.floors);
    expect(run.stats.bosses).toBe(1);
    expect(run.visited.length).toBe(B.map.floors);
  });

  it('조우 풀 · 바로 앞 조우 피하기', () => {
    expect([poolFor('battle', 1, B.map), poolFor('battle', B.map.easyFloors + 1, B.map), poolFor('elite', 1, B.map), poolFor('boss', 12, B.map)]).toEqual(['easy', 'normal', 'elite', 'boss']);
    const rng = createRng(1);
    const groups = [['a'], ['b']];
    expect(Array.from({ length: 20 }, () => pickEncounter(rng, groups, 'a')[0]).every((x) => x === 'b')).toBeTruthy();
    expect(pickEncounter(rng, [['a']], 'a')).toEqual(['a']);
  });

  it('방 내용: 상점 = 재고, 보물 = 장신구 보상(다 가졌으면 골드), 휴식 = 빈 방', () => {
    const base = createRun({ data, starterId: 'swordsman', seed: 6 });
    const id = base.map.starts[0];
    const as = (type, over = {}) => enterNode({ ...base, ...over, map: { ...base.map, nodes: { ...base.map.nodes, [id]: { ...base.map.nodes[id], type } } } }, data, id).room;
    const shop = as('shop');
    expect(shop.stock.cards.length).toBe(B.shop.cards);
    const tr = as('treasure');
    expect([tr.rewards.length, tr.rewards[0].kind, tr.rewards[0].taken]).toEqual([1, 'accessory', false]);
    const all = [...data.accessories.keys()];
    expect(as('treasure', { accessories: all }).rewards[0]).toEqual({ kind: 'gold', value: B.reward.treasureGold, taken: false });
    expect(as('rest')).toEqual({ nodeId: id, type: 'rest' });
  });
});

