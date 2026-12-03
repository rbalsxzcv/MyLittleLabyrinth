import { describe, it, expect } from './lib/runner.js';
import { tinyData } from './lib/gameData.js';
import { createBattle } from '../src/systems/battle/battle.js';
import { attackDamage, changeStatus } from '../src/systems/statuses.js';

const data = tinyData();
const PCT = { vulnerablePct: 50, weakPct: 25 };
const SWORD_GUN = { left: 'blade', right: 'revolver' };
const firstInHand = (b, id) => b.state.piles.hand.find((u) => b.state.cards[u].id === id);
/** 덱 5장 이하 → 첫 손패에 전부 */
const make = (deck, o = {}) => {
  const b = createBattle({ data: o.data || data, deck, enemies: o.enemies || ['dummy'], seed: 1, loadout: o.loadout || SWORD_GUN, player: o.player });
  b.startEvents = b.start();
  return b;
};
const e0 = (b) => b.state.enemies[0];

describe('statuses — 계산', () => {
  it('공격 피해 = (기본 + 힘) × 약화 × 취약, 내림', () => {
    const u = (statuses) => ({ statuses });
    expect(attackDamage(10, u({}), u({}), PCT)).toBe(10);
    expect(attackDamage(10, u({ strength: 2 }), u({}), PCT)).toBe(12);
    expect(attackDamage(12, u({ weak: 1 }), u({}), PCT)).toBe(9);
    expect(attackDamage(10, u({}), u({ vulnerable: 1 }), PCT)).toBe(15);
    expect(attackDamage(10, u({ weak: 2 }), u({ vulnerable: 1 }), PCT)).toBe(11);
    expect(attackDamage(10, u({}), u({}), PCT, 3)).toBe(13); // 무기 보너스
  });

  it('수치가 0이 되면 지움', () => {
    const unit = { statuses: { bleed: 1 } };
    expect(changeStatus(unit, 'bleed', -1)).toBe(0);
    expect(unit.statuses).toEqual({});
    expect(changeStatus(unit, 'weak', 2)).toBe(2);
  });
});

describe('statuses — 전투 안', () => {
  it('출혈: 적 턴 시작에 방어도 무시 피해 후 1 감소', () => {
    const b = make(['cut', 'wall']);
    const ev = b.play(firstInHand(b, 'cut'), 'e0');
    expect(ev.some((e) => e.type === 'status' && e.target === 'e0' && e.status === 'bleed' && e.value === 3)).toBeTruthy();
    expect(e0(b).hp).toBe(18);
    const end = b.endTurn();
    const bleed = end.find((e) => e.type === 'damage' && e.kind === 'bleed');
    expect([bleed.amount, bleed.target]).toEqual([3, 'e0']);
    expect(e0(b).hp).toBe(15);
    expect(e0(b).statuses.bleed).toBe(2);
  });

  it('출혈로 쓰러지면 행동하지 않고 승리', () => {
    const d = tinyData({ enemies: { enemies: [{ id: 'frail', hp: 4, tier: 'normal', actions: { poke: { intent: 'attack', effects: [{ op: 'damage', value: 9 }] } }, pattern: ['poke'] }] } });
    const b = make(['cut'], { data: d, enemies: ['frail'] });
    b.play(firstInHand(b, 'cut'), 'e0');
    const end = b.endTurn();
    expect(end.some((e) => e.type === 'enemyAction')).toBe(false);
    expect(b.state.result).toBe('win');
  });

  it('취약: 받는 피해 ×1.5, 적 턴 끝에 1 감소', () => {
    const b = make(['expose', 'hit']);
    b.play(firstInHand(b, 'expose'), 'e0');
    b.play(firstInHand(b, 'hit'), 'e0');
    expect(e0(b).hp).toBe(11); // 6 × 1.5 = 9
    b.endTurn();
    expect(e0(b).statuses.vulnerable).toBe(1);
  });

  it('약화를 걸면 적 예고 수치가 바로 바뀜', () => {
    const b = make(['sap']);
    const ev = b.play(firstInHand(b, 'sap'), 'e0');
    const intent = ev.find((e) => e.type === 'intent');
    expect(intent.intent.damage).toBe(3); // 4 × 0.75
    expect(b.intentOf('e0').damage).toBe(3);
  });

  it('적이 거는 취약: 예고에 반영, 내 턴 끝에 1 감소', () => {
    const b = make(['wall'], { enemies: ['witch'] });
    const end1 = b.endTurn(); // hex → 나에게 취약 1
    expect(b.state.player.statuses.vulnerable).toBe(1);
    const next = end1.filter((e) => e.type === 'intent').pop();
    expect(next.intent.damage).toBe(15); // zap 10 × 1.5
    b.endTurn(); // 내 턴 끝에 취약 0 → zap 10
    expect(b.state.player.hp).toBe(20);
  });

  it('적 강화(힘): 자기에게 걸고 다음 공격부터 셈', () => {
    const b = make(['wall'], { enemies: ['witch'] });
    b.endTurn();
    b.endTurn();
    b.endTurn(); // pump
    expect(e0(b).statuses.strength).toBe(2);
  });
});

describe('파워 · 자원', () => {
  it('파워 카드: 버린 더미 대신 powers로, 효과는 상태로 남음', () => {
    const b = make(['rage', 'hit']);
    const uid = firstInHand(b, 'rage');
    const ev = b.play(uid);
    expect(ev.some((e) => e.type === 'power' && e.uid === uid)).toBeTruthy();
    expect(ev.some((e) => e.type === 'discard')).toBe(false);
    expect(b.state.piles.powers).toEqual([uid]);
    b.play(firstInHand(b, 'hit'), 'e0');
    expect(e0(b).hp).toBe(12); // 6 + 힘 2
  });

  it('철갑: 내 턴 시작마다 방어도', () => {
    const b = make(['skin', 'wall']);
    b.play(firstInHand(b, 'skin'));
    b.endTurn();
    expect(b.state.player.block).toBe(3);
  });

  it('자원 소모: 부족하면 못 씀(이유 · 필요 수), 쓰면 줄어듦', () => {
    const b = make(['shot', 'reload']);
    const shot = firstInHand(b, 'shot');
    expect(b.canPlay(shot)).toEqual({ ok: false, reason: 'resource', status: 'bullet', need: 1 });
    b.play(firstInHand(b, 'reload'));
    expect(b.state.player.statuses.bullet).toBe(2);
    b.play(shot, 'e0');
    expect(b.state.player.statuses.bullet).toBe(1);
    expect(e0(b).hp).toBe(15);
  });
});
