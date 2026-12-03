import { describe, it, expect } from './lib/runner.js';
import { tinyData } from './lib/gameData.js';
import { activeTags, equip, unequip, handFor, isSealed, validateLoadout, twoHanded, emptyLoadout, loadoutFromIds } from '../src/systems/loadout.js';

const { weapons } = tinyData(); // blade(1, sword) · claymore(2, sword) · revolver(1, gun)
const card = (tag) => ({ id: 'x', tag });

describe('loadout — 장착', () => {
  it('한손 무기는 그 칸만, 양손 무기는 두 칸', () => {
    let l = equip(emptyLoadout(), 'blade', 'left', weapons);
    expect(l).toEqual({ left: 'blade', right: null });
    l = equip(l, 'revolver', 'right', weapons);
    expect(l).toEqual({ left: 'blade', right: 'revolver' });
    l = equip(l, 'claymore', 'left', weapons);
    expect(l).toEqual({ left: 'claymore', right: 'claymore' });
    expect(twoHanded(l, weapons)).toBe('claymore');
  });

  it('양손 무기를 든 채 한손 무기를 끼우면 다른 칸은 비움 · 원본은 그대로', () => {
    const two = { left: 'claymore', right: 'claymore' };
    expect(equip(two, 'revolver', 'right', weapons)).toEqual({ left: null, right: 'revolver' });
    expect(two).toEqual({ left: 'claymore', right: 'claymore' });
  });

  it('비우기: 한 칸 / 양손 무기는 두 칸 다', () => {
    expect(unequip({ left: 'blade', right: 'revolver' }, 'left', weapons)).toEqual({ left: null, right: 'revolver' });
    expect(unequip({ left: 'claymore', right: 'claymore' }, 'right', weapons)).toEqual(emptyLoadout());
  });

  it('모르는 무기 · 잘못된 손은 그대로', () => {
    expect(equip({ left: 'blade', right: null }, 'nope', 'right', weapons)).toEqual({ left: 'blade', right: null });
    expect(equip({ left: 'blade', right: null }, 'revolver', 'middle', weapons)).toEqual({ left: 'blade', right: null });
  });

  it('검사: 양손 무기가 한 칸만 · 모르는 무기는 문제', () => {
    expect(validateLoadout({ left: 'blade', right: 'blade' }, weapons)).toEqual([]); // 쌍검 OK
    expect(validateLoadout({ left: 'claymore', right: null }, weapons).length).toBe(1);
    expect(validateLoadout({ left: 'nope', right: null }, weapons).length).toBe(1);
    expect(validateLoadout(null, weapons).length).toBe(1);
  });
});

describe('loadout — 태그 · 봉인 · 손', () => {
  it('쓸 수 있는 태그 = 장착 무기 태그의 합', () => {
    expect([...activeTags({ left: 'blade', right: 'revolver' }, weapons)].sort()).toEqual(['gun', 'sword']);
    expect([...activeTags(emptyLoadout(), weapons)]).toEqual([]);
  });

  it('봉인: 태그가 없을 때만, 공용 카드는 항상 사용', () => {
    const tags = new Set(['sword']);
    expect(isSealed(card('sword'), tags)).toBe(false);
    expect(isSealed(card('gun'), tags)).toBe(true);
    expect(isSealed(card(null), new Set())).toBe(false);
  });

  it('움직일 손: 그 태그 무기 손 · 둘 다면 오른손 · 양손 = both · 공용/봉인 = null', () => {
    expect(handFor(card('sword'), { left: 'blade', right: 'revolver' }, weapons)).toBe('left');
    expect(handFor(card('gun'), { left: 'blade', right: 'revolver' }, weapons)).toBe('right');
    expect(handFor(card('sword'), { left: 'blade', right: 'blade' }, weapons)).toBe('right');
    expect(handFor(card('sword'), { left: 'claymore', right: 'claymore' }, weapons)).toBe('both');
    expect(handFor(card('gun'), { left: 'claymore', right: 'claymore' }, weapons)).toBe(null);
    expect(handFor(card(null), { left: 'blade', right: 'revolver' }, weapons)).toBe(null);
  });

  it('id 목록 → 로드아웃 (개발 주소): [왼손, 오른손] · 하나면 양손 무기는 두 칸, 한손은 오른손', () => {
    expect(loadoutFromIds(['blade', 'revolver'], weapons)).toEqual({ left: 'blade', right: 'revolver' });
    expect(loadoutFromIds(['claymore'], weapons)).toEqual({ left: 'claymore', right: 'claymore' });
    expect(loadoutFromIds(['revolver'], weapons)).toEqual({ left: null, right: 'revolver' });
    expect(loadoutFromIds(['', 'nope'], weapons)).toEqual(emptyLoadout());
  });
});
