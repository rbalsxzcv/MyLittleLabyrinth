import { describe, it, expect } from './lib/runner.js';
import { tinyData } from './lib/gameData.js';
import { createBattle } from '../src/systems/battle/battle.js';
import { shuffle, createPiles, drawCards, discardHand } from '../src/systems/battle/deck.js';
import { resolveCard, cardParams, intentOf } from '../src/systems/battle/cards.js';
import { createRng } from '../src/systems/rng.js';

const data = tinyData();
const types = (evs) => evs.map((e) => e.type);
const handOf = (b) => b.state.piles.hand.map((u) => b.state.cards[u].id);
const firstInHand = (b, id) => b.state.piles.hand.find((u) => b.state.cards[u].id === id);

describe('battle — 더미', () => {
  it('섞기는 시드로 재현, 원본은 그대로', () => {
    const list = ['a', 'b', 'c', 'd', 'e'];
    expect(shuffle(list, createRng(3))).toEqual(shuffle(list, createRng(3)));
    expect(list).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('뽑을 더미가 비면 버린 더미를 섞어 채움, 손패 최대에서 멈춤', () => {
    const rng = createRng(1);
    const p = createPiles(['a', 'b', 'c'], rng);
    expect(drawCards(p, 3, rng, 10).drawn.length).toBe(3);
    discardHand(p);
    const r = drawCards(p, 2, rng, 10);
    expect(r.shuffled).toBeTruthy();
    expect(p.hand.length + p.draw.length).toBe(3);
    expect(drawCards(p, 5, rng, 2).drawn.length).toBe(0); // 손패 2장 = 최대
  });
});

describe('battle — 카드 정의', () => {
  it('강화는 upgraded 칸이 덮어씀, 문구 인자', () => {
    const def = data.cards.get('hit');
    expect(resolveCard(def, false).effects[0].value).toBe(6);
    expect(resolveCard(def, true).effects[0].value).toBe(9);
    expect(resolveCard(def, true).upgraded).toBe(true);
    expect(cardParams(resolveCard(data.cards.get('big')))).toEqual({ damage: 3, hits: 3 });
    expect(cardParams(resolveCard(data.cards.get('think')))).toEqual({ draw: 2, energy: 1 });
  });

  it('적 의도: 공격 수치 · 타수 · 방어도', () => {
    expect(intentOf({ intent: 'attackDefend', effects: [{ op: 'block', value: 5 }, { op: 'damage', value: 3, hits: 2 }] })).toEqual({ kind: 'attackDefend', damage: 3, hits: 2, block: 5 });
  });
});

describe('battle — 흐름', () => {
  const make = (deck = ['hit', 'hit', 'hit', 'wall', 'wall', 'big', 'think'], seed = 7) => createBattle({ data, deck, enemies: ['dummy'], seed });

  it('시작: 의도 → 내 턴 → 에너지 3 → 5장 뽑기', () => {
    const b = make();
    const ev = b.start();
    expect(types(ev)).toEqual(['intent', 'turn', 'energy', 'draw']);
    expect(b.state.player.energy).toBe(3);
    expect(b.state.piles.hand.length).toBe(5);
    expect(b.start()).toEqual([]); // 두 번 시작해도 그대로
  });

  it('같은 시드 = 같은 손패', () => {
    const a = make();
    const c = make();
    a.start();
    c.start();
    expect(handOf(a)).toEqual(handOf(c));
  });

  it('공격 카드: 에너지를 쓰고 적 체력이 줄고 버린 더미로', () => {
    const b = make(['hit', 'hit', 'hit', 'hit', 'hit']);
    b.start();
    const uid = b.state.piles.hand[0];
    expect(b.play(uid)).toEqual([]); // 대상 없이는 못 씀
    const ev = b.play(uid, 'e0');
    expect(types(ev)).toEqual(['play', 'energy', 'damage', 'discard']);
    expect(b.state.enemies[0].hp).toBe(14);
    expect(b.state.player.energy).toBe(2);
    expect(b.state.piles.discard).toEqual([uid]);
    expect(b.play(uid, 'e0')).toEqual([]); // 이미 쓴 카드
  });

  it('에너지가 모자라면 못 씀', () => {
    const b = make(['big', 'big', 'big', 'big', 'big']);
    b.start();
    b.play(b.state.piles.hand[0], 'e0');
    expect(b.canPlay(b.state.piles.hand[0])).toEqual({ ok: false, reason: 'energy' });
  });

  it('여러 번 때리기 · 방어도가 먼저 막음 · 방어도는 내 다음 턴 시작에 사라짐', () => {
    const b = make(['wall', 'wall', 'wall', 'wall', 'wall']);
    b.start();
    b.play(b.state.piles.hand[0]);
    expect(b.state.player.block).toBe(5);
    const ev = b.endTurn(); // 적: poke 4 → 방어도 5가 막음
    const hit = ev.find((e) => e.type === 'damage');
    expect([hit.amount, hit.blocked]).toEqual([0, 4]);
    expect(b.state.player.hp).toBe(30);
    expect(ev.some((e) => e.type === 'blockReset' && e.target === 'player')).toBeTruthy();
    expect(b.state.player.block).toBe(0);
    expect(b.state.turn).toBe(2);
  });

  it('턴 종료: 손패 버림 → 적 행동 → 의도 바뀜 → 새 손패', () => {
    const b = make();
    b.start();
    const ev = b.endTurn();
    expect(types(ev).slice(0, 4)).toEqual(['discard', 'turn', 'enemyAction', 'damage']);
    expect(ev.find((e) => e.type === 'intent').intent.kind).toBe('defend');
    expect(b.state.player.hp).toBe(26);
    expect(b.state.piles.hand.length).toBe(5);
  });

  it('뽑기 · 에너지 얻기 효과', () => {
    const b = make(['think', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall']);
    b.start();
    const uid = firstInHand(b, 'think') ?? b.state.piles.hand[0];
    if (b.state.cards[uid].id === 'think') {
      const before = b.state.piles.hand.length;
      b.play(uid);
      expect(b.state.piles.hand.length).toBe(before - 1 + 2);
      expect(b.state.player.energy).toBe(4);
    }
  });

  it('적 체력 0 → 승리, 그 뒤로는 아무것도 안 됨', () => {
    const b = make(['big', 'big', 'big', 'big', 'big', 'hit', 'hit']);
    b.start();
    let guard = 0;
    while (!b.state.result && guard++ < 50) {
      const uid = b.state.piles.hand.find((u) => b.canPlay(u).ok);
      if (uid) b.play(uid, 'e0');
      else b.endTurn();
    }
    expect(b.state.result).toBe('win');
    expect(b.state.phase).toBe('won');
    expect(b.endTurn()).toEqual([]);
  });

  it('내 체력 0 → 패배', () => {
    const b = createBattle({ data, deck: ['wall'], enemies: ['dummy'], seed: 1, player: { hp: 4 } });
    b.start();
    const ev = b.endTurn();
    expect(ev[ev.length - 1]).toEqual({ type: 'end', result: 'lose' });
    expect(b.state.player.hp).toBe(0);
  });
});
