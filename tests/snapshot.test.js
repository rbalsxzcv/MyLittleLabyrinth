import { describe, it, expect } from './lib/runner.js';
import { diffSnapshot } from './lib/snapshot.js';

describe('snapshot diff', () => {
  it('같으면 빈 목록', () => {
    const s = { fight_a: { starter_sword: ['win 5t', 'win 6t'] } };
    expect(diffSnapshot(s, JSON.parse(JSON.stringify(s)))).toEqual([]);
  });

  it('바뀐 줄 · 새 케이스 · 없어진 케이스', () => {
    const before = { a: { deck: ['win 5t', 'win 6t'] }, gone: { deck: ['x'] } };
    const after = { a: { deck: ['win 5t', 'lose 9t'] }, added: { deck: ['y'] } };
    expect(diffSnapshot(before, after, [11, 22])).toEqual(['a [deck] seed 22: win 6t → lose 9t', '- gone (removed)', '+ added (new)']);
  });
});
