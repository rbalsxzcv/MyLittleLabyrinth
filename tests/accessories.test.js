import { describe, it, expect } from './lib/runner.js';
import { tinyData } from './lib/gameData.js';
import { createBattle } from '../src/systems/battle/battle.js';
import { gainAccessory, swapAccessory, dropAccessory, accessoryListIssues } from '../src/systems/accessories.js';

const data = tinyData(); // 장신구 = 실제 data/accessories.json
const ALL = { left: 'combo', right: 'revolver' }; // 검술 · 체술 · 사격
const firstInHand = (b, id) => b.state.piles.hand.find((u) => b.state.cards[u].id === id);
const make = (deck, accessories, o = {}) => {
  const b = createBattle({ data: o.data || data, deck, enemies: o.enemies || ['dummy'], seed: 1, loadout: o.loadout || ALL, accessories });
  b.startEvents = b.start();
  return b;
};
const fired = (evs) => evs.filter((e) => e.type === 'passive' && e.source === 'accessory').map((e) => e.id);

describe('accessories — 칸', () => {
  it('얻기: 빈 칸이면 추가 · 가득이면 full(그대로) · 이미 있으면 duplicate', () => {
    expect(gainAccessory(['a'], 'b', 3)).toEqual({ list: ['a', 'b'], result: 'added' });
    expect(gainAccessory(['a', 'b', 'c'], 'd', 3)).toEqual({ list: ['a', 'b', 'c'], result: 'full' });
    expect(gainAccessory(['a'], 'a', 3).result).toBe('duplicate');
  });

  it('바꾸기 · 버리기 (원본은 그대로)', () => {
    const list = ['a', 'b', 'c'];
    expect(swapAccessory(list, 1, 'd')).toEqual(['a', 'd', 'c']);
    expect(swapAccessory(list, 5, 'd')).toEqual(list);
    expect(dropAccessory(list, 0)).toEqual(['b', 'c']);
    expect(list).toEqual(['a', 'b', 'c']);
  });

  it('검사: 모르는 id · 중복 · 칸 초과', () => {
    expect(accessoryListIssues(['whetstone'], data.accessories, 3)).toEqual([]);
    expect(accessoryListIssues(['nope', 'whetstone', 'whetstone', 'hourglass'], data.accessories, 3).length).toBe(3);
  });
});

describe('accessories — 전투 효과', () => {
  it('전투 시작 상태 (숫돌: 힘) + 발동 이벤트 · 모르는 id는 무시', () => {
    const b = make(['wall'], ['nope', 'whetstone']);
    expect(b.state.accessories).toEqual(['whetstone']);
    expect(b.state.player.statuses.strength).toBe(1);
    expect(fired(b.startEvents)).toEqual(['whetstone']);
  });

  it('탄피 목걸이: 사격 카드 2번 → 다음 사격 카드 비용 0, 공짜로 쓴 카드는 세지 않음', () => {
    const d = tinyData({ cards: { cards: [{ id: 'bang', tag: 'gun', type: 'attack', cost: 1, target: 'enemy', rarity: 'basic', effects: [{ op: 'damage', value: 1 }] }] }, starters: { starters: [], testEncounter: ['dummy'] } });
    const b = make(['bang', 'bang', 'bang', 'bang'], ['shell_necklace'], { data: d });
    const [w, x, y, z] = b.state.piles.hand;
    b.play(w, 'e0');
    const ev = b.play(x, 'e0');
    expect(fired(ev)).toEqual(['shell_necklace']);
    expect([b.cardOf(y).cost, b.cardOf(y).baseCost]).toEqual([0, 1]);
    b.play(y, 'e0');
    expect(b.state.player.energy).toBe(1); // 세 번째는 공짜
    expect(b.cardOf(z).cost).toBe(1); // 공짜 카드는 세지 않음 → 다시 2번 필요
  });

  it('이도류 수련증: 한 턴에 검술 + 체술 → 예리함 5, 다음 공격 카드에 더하고 사라짐', () => {
    const b = make(['hit', 'kick', 'hit', 'wall', 'wall'], ['dual_license']);
    b.play(firstInHand(b, 'kick'), 'e0'); // 3
    const ev = b.play(firstInHand(b, 'hit'), 'e0'); // 6 → 콤보 완성 (이 카드에는 예리함 없음)
    expect(fired(ev)).toEqual(['dual_license']);
    expect(b.state.player.statuses.sharpen).toBe(5);
    expect(b.state.enemies[0].hp).toBe(11);
    b.play(firstInHand(b, 'hit'), 'e0'); // 6 + 5
    expect(b.state.enemies[0].hp).toBe(0);
    expect(b.state.player.statuses.sharpen).toBe(undefined);
  });

  it('혼합 회로: 한 턴에 태그 3종류 → 에너지 1, 턴마다 한 번', () => {
    const b = make(['kick', 'hit', 'shot', 'reload', 'kick'], ['mixed_circuit'], { enemies: ['witch'] });
    b.play(firstInHand(b, 'reload'));
    b.play(firstInHand(b, 'kick'), 'e0');
    b.play(firstInHand(b, 'hit'), 'e0'); // 에너지 3 → 2
    const ev = b.play(firstInHand(b, 'shot'), 'e0'); // 3종류 → +1
    expect(fired(ev)).toEqual(['mixed_circuit']);
    expect(b.state.player.energy).toBe(3);
    expect(fired(b.play(firstInHand(b, 'kick'), 'e0'))).toEqual([]);
  });

  it('봉인 해제 부적: 전투마다 한 번 봉인 카드를 씀', () => {
    const b = make(['hit', 'hit', 'wall'], ['seal_charm'], { loadout: { left: null, right: 'revolver' } });
    const [h1, h2] = b.state.piles.hand.filter((u) => b.state.cards[u].id === 'hit');
    expect(b.isSealed(h1)).toBe(true);
    expect(b.canPlay(h1).ok).toBe(true);
    const ev = b.play(h1, 'e0');
    expect(fired(ev)).toEqual(['seal_charm']);
    expect(ev.find((e) => e.type === 'play').hand).toBe(null);
    expect(b.canPlay(h2).reason).toBe('sealed');
  });

  it('가시 갑옷: 공격받을 때마다 공격한 적에게 3 (방어도 무시)', () => {
    const b = make(['wall'], ['thorn_mail']);
    const ev = b.endTurn(); // dummy poke 4
    const back = ev.find((e) => e.type === 'damage' && e.kind === 'thorns');
    expect([back.target, back.amount]).toEqual(['e0', 3]);
    expect(b.state.enemies[0].hp).toBe(17);
  });

  it('모래시계: 첫 턴에만 2장 더', () => {
    const b = make(['wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall'], ['hourglass']);
    expect(b.state.piles.hand.length).toBe(7);
    b.endTurn();
    expect(b.state.piles.hand.length).toBe(5);
  });

  it('사냥꾼의 증표: 적을 쓰러뜨리면 에너지 1 (마지막 적이면 전투 끝)', () => {
    const d = tinyData({ enemies: { enemies: [{ id: 'mote', hp: 2, tier: 'normal', actions: { a: { intent: 'attack', effects: [{ op: 'damage', value: 1 }] } }, pattern: ['a'] }] } });
    const b = make(['kick', 'kick', 'wall'], ['hunter_token'], { data: d, enemies: ['mote', 'mote'] });
    const ev = b.play(firstInHand(b, 'kick'), 'e0');
    expect(fired(ev)).toEqual(['hunter_token']);
    expect(b.state.player.energy).toBe(4);
    const last = b.play(firstInHand(b, 'kick'), 'e1');
    expect(fired(last)).toEqual([]);
    expect(b.state.result).toBe('win');
  });
});
