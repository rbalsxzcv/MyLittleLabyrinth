import { describe, it, expect } from './lib/runner.js';
import { createRng, randomSeed, pickOne, random, deriveSeed, randInt, pickWeighted } from '../src/systems/rng.js';

describe('rng', () => {
  it('같은 시드 = 같은 수열', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const sa = Array.from({ length: 20 }, () => a());
    const sb = Array.from({ length: 20 }, () => b());
    expect(sa).toEqual(sb);
  });

  it('다른 시드 = 다른 수열', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a() === b() && a() === b()).toBeFalsy();
  });

  it('값은 0 이상 1 미만', () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v >= 0 && v < 1, `값 ${v}`).toBeTruthy();
    }
    for (let i = 0; i < 100; i++) {
      const v = random();
      expect(v >= 0 && v < 1).toBeTruthy();
    }
  });

  it('randomSeed는 32비트 부호 없는 정수', () => {
    const s = randomSeed();
    expect(Number.isInteger(s) && s >= 0 && s <= 0xffffffff).toBeTruthy();
  });

  it('pickOne: 시드 난수로 고르면 재현됨, 빈 배열은 undefined', () => {
    const list = ['a', 'b', 'c', 'd'];
    const a = createRng(99);
    const b = createRng(99);
    expect(Array.from({ length: 10 }, () => pickOne(list, a))).toEqual(Array.from({ length: 10 }, () => pickOne(list, b)));
    expect(pickOne([], a)).toBe(undefined);
  });

  it('deriveSeed: 같은 입력 = 같은 시드, 부분이 다르면 다른 시드', () => {
    expect(deriveSeed(5, 'map')).toBe(deriveSeed(5, 'map'));
    const all = new Set([deriveSeed(5, 'map'), deriveSeed(6, 'map'), deriveSeed(5, '1-2', 'room'), deriveSeed(5, '1-3', 'room'), deriveSeed(5, '1-2', 'battle')]);
    expect(all.size).toBe(5);
    expect(Number.isInteger(deriveSeed(1, 'x')) && deriveSeed(1, 'x') >= 0).toBeTruthy();
  });

  it('randInt · pickWeighted', () => {
    const r = createRng(3);
    const ints = Array.from({ length: 200 }, () => randInt(r, 2, 4));
    expect(Math.min(...ints)).toBe(2);
    expect(Math.max(...ints)).toBe(4);
    const picks = Array.from({ length: 300 }, () => pickWeighted(r, [['a', 3], ['b', 1], ['z', 0]]));
    expect(picks.includes('z')).toBeFalsy();
    expect(picks.filter((p) => p === 'a').length > picks.filter((p) => p === 'b').length).toBeTruthy();
    expect(pickWeighted(r, [['a', 0]])).toBe(undefined);
  });
});
