import { describe, it, expect } from './lib/runner.js';
import { tinyData } from './lib/gameData.js';
import { createBattle } from '../src/systems/battle/battle.js';
import { createHooks } from '../src/systems/passives.js';

const data = tinyData();
const firstInHand = (b, id) => b.state.piles.hand.find((u) => b.state.cards[u].id === id);
const make = (deck, loadout, seed = 1) => {
  const b = createBattle({ data, deck, enemies: ['dummy'], seed, loadout });
  b.startEvents = b.start();
  return b;
};

describe('passives — 후크', () => {
  it('run · sum · any', () => {
    const h = createHooks();
    const seen = [];
    h.on('x', (v) => seen.push(v));
    h.on('n', () => 2);
    h.on('n', () => 3);
    h.on('p', () => false);
    h.on('p', () => true);
    h.run('x', 7);
    expect(seen).toEqual([7]);
    expect(h.sum('n')).toBe(5);
    expect(h.sum('없음')).toBe(0);
    expect(h.any('p')).toBe(true);
  });
});

describe('passives — 무기 고유 효과', () => {
  it('전투 시작 시 상태 (권총: 탄환) + 발동 이벤트(든 손)', () => {
    const b = make(['wall'], { left: null, right: 'holster' });
    expect(b.state.player.statuses.bullet).toBe(2);
    expect(b.startEvents.find((e) => e.type === 'passive')).toEqual({ type: 'passive', source: 'weapon', id: 'holster', hand: 'right' });
  });

  it('내 턴 시작마다 상태 (마도서: 마력)', () => {
    const b = make(['wall'], { left: 'tome', right: null });
    expect(b.state.player.statuses.bullet).toBe(1);
    b.endTurn();
    expect(b.state.player.statuses.bullet).toBe(2);
  });

  it('태그 카드 피해 + (양손검): 그 태그 카드만', () => {
    const b = make(['hit', 'wall'], { left: 'zweihander', right: 'zweihander' });
    b.play(firstInHand(b, 'hit'), 'e0');
    expect(b.state.enemies[0].hp).toBe(11); // 6 + 3
  });

  it('카드로 방어도를 얻을 때 + (건틀릿): 철갑 같은 상태 방어도는 제외', () => {
    const b = make(['wall', 'skin'], { left: 'blade', right: 'buckler' });
    b.play(firstInHand(b, 'wall'));
    expect(b.state.player.block).toBe(7);
    b.play(firstInHand(b, 'skin'));
    b.endTurn();
    expect(b.state.player.block).toBe(3);
  });

  it('방어도 무시 (저격 소총): 그 태그 카드만', () => {
    const b = make(['shot', 'reload', 'reload'], { left: 'rifle', right: 'rifle' });
    b.play(firstInHand(b, 'reload'));
    b.state.enemies[0].block = 6;
    b.play(firstInHand(b, 'shot'), 'e0');
    expect([b.state.enemies[0].hp, b.state.enemies[0].block]).toEqual([15, 6]);
  });

  it('턴마다 첫 0비용 카드 사용 시 뽑기 (단검): 한 턴에 한 번', () => {
    const deck = ['think', 'think', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall'];
    let b = null;
    for (let seed = 1; seed < 50; seed++) {
      b = make(deck, { left: 'knife', right: null }, seed);
      if (b.state.piles.hand.filter((u) => b.state.cards[u].id === 'think').length === 2) break;
    }
    const first = b.play(firstInHand(b, 'think'));
    expect(first.filter((e) => e.type === 'passive').length).toBe(1);
    expect(b.state.piles.hand.length).toBe(5 - 1 + 2 + 1);
    const second = b.play(firstInHand(b, 'think'));
    expect(second.some((e) => e.type === 'passive')).toBe(false);
  });
});
