import { describe, it, expect } from './lib/runner.js';
import { resolverOf, remapKeys, remapList, remapSaveIds, validateAliases } from '../src/systems/aliases.js';

const ALIASES = {
  cards: { card_0001: 'card_0002', card_0002: 'card_0003' }, // 이어진 별칭
  weapons: { weapon_0001: 'weapon_0009' },
};

const RULES = [
  { kind: 'cards', path: ['run', 'deck'], mode: 'list', keepDuplicates: true },
  { kind: 'cards', path: ['meta', 'seen'], mode: 'keys', merge: (a, b) => a + b },
  { kind: 'cards', path: ['meta', 'unlocked'], mode: 'list' },
  { kind: 'weapons', path: ['run', 'hands', 'left'], mode: 'value' },
];

describe('aliases', () => {
  it('별칭을 끝까지 따라감, 없는 종류는 그대로', () => {
    expect(resolverOf(ALIASES, 'cards')('card_0001')).toBe('card_0003');
    expect(resolverOf(ALIASES, 'cards')('card_0099')).toBe('card_0099');
    expect(resolverOf(ALIASES, 'relics')('x')).toBe('x');
  });

  it('순환 별칭이어도 멈춤', () => {
    const f = resolverOf({ cards: { a: 'b', b: 'a' } }, 'cards');
    expect(['a', 'b'].includes(f('a'))).toBeTruthy();
  });

  it('remapKeys: 같은 키로 모이면 merge', () => {
    expect(remapKeys({ card_0001: 2, card_0003: 5 }, resolverOf(ALIASES, 'cards'), (a, b) => a + b)).toEqual({ card_0003: 7 });
  });

  it('remapList: 덱은 중복 유지, 목록은 중복 제거', () => {
    const f = resolverOf(ALIASES, 'cards');
    expect(remapList(['card_0001', 'card_0003', 'card_0001'], f, { keepDuplicates: true })).toEqual(['card_0003', 'card_0003', 'card_0003']);
    expect(remapList(['card_0001', 'card_0003'], f)).toEqual(['card_0003']);
  });

  it('remapSaveIds: 규칙대로 옮기고 원본은 건드리지 않음', () => {
    const raw = {
      v: 1,
      run: { deck: ['card_0001', 'strike'], hands: { left: 'weapon_0001', right: null } },
      meta: { seen: { card_0002: 1, card_0003: 2 }, unlocked: ['card_0001', 'card_0003'] },
    };
    const snapshot = JSON.stringify(raw);
    const out = remapSaveIds(raw, ALIASES, RULES);
    expect(out.run.deck).toEqual(['card_0003', 'strike']);
    expect(out.run.hands).toEqual({ left: 'weapon_0009', right: null });
    expect(out.meta.seen).toEqual({ card_0003: 3 });
    expect(out.meta.unlocked).toEqual(['card_0003']);
    expect(JSON.stringify(raw)).toBe(snapshot);
  });

  it('remapSaveIds: 몇 번 해도 같음, 칸이 없으면 건너뜀', () => {
    const raw = { run: { deck: ['card_0001'] } };
    const once = remapSaveIds(raw, ALIASES, RULES);
    expect(remapSaveIds(once, ALIASES, RULES)).toEqual(once);
    expect(once.meta).toBe(undefined);
  });

  it('validateAliases: 문자열 · 형식 맞는 것만', () => {
    const idOk = (s) => /^[a-z0-9_]+$/.test(s);
    expect(validateAliases({ cards: { a: 'b', 'BAD!': 'c', d: 'd' }, weapons: [] }, idOk)).toEqual({ cards: { a: 'b' } });
    expect(() => validateAliases([], idOk)).toThrow();
  });
});
