// 소유 무기 (src/systems/run/arsenal.js) · 런 덱 다루기 (deckOps.js)
import { describe, it, expect } from './lib/runner.js';
import { loadGameData } from './lib/gameData.js';
import { loadoutFits, bagOf, gainWeapon, swapWeapon, dropWeapon, weaponsOfLoadout } from '../src/systems/run/arsenal.js';
import { addCard, canUpgrade, upgradeCard, removeCard, upgradableIndexes } from '../src/systems/run/deckOps.js';

const data = await loadGameData();
const W = data.weapons;

describe('arsenal — 소유 무기', () => {
  it('loadoutFits: 가진 자루 수 안에서만 (한손 무기 두 손 = 2자루, 양손 무기 = 1자루)', () => {
    expect(loadoutFits({ left: 'dagger', right: 'pistol' }, ['dagger', 'pistol'], W)).toBeTruthy();
    expect(loadoutFits({ left: 'dagger', right: 'dagger' }, ['dagger', 'pistol'], W)).toBeFalsy();
    expect(loadoutFits({ left: 'dagger', right: 'dagger' }, ['dagger', 'dagger'], W)).toBeTruthy();
    expect(loadoutFits({ left: 'greatsword', right: 'greatsword' }, ['greatsword'], W)).toBeTruthy();
    expect(loadoutFits({ left: null, right: null }, [], W)).toBeTruthy();
    expect(loadoutFits({ left: 'grimoire', right: null }, ['dagger'], W)).toBeFalsy();
    expect(weaponsOfLoadout({ left: 'sniper_rifle', right: 'sniper_rifle' }, W)).toEqual(['sniper_rifle']);
  });

  it('bagOf: 장착 안 한 자루와 그 자리', () => {
    expect(bagOf(['dagger', 'pistol', 'dagger', 'grimoire'], { left: 'dagger', right: 'pistol' }, W)).toEqual([{ id: 'dagger', index: 2 }, { id: 'grimoire', index: 3 }]);
    expect(bagOf(['greatsword'], { left: 'greatsword', right: 'greatsword' }, W)).toEqual([]);
  });

  it('gain · swap · drop: 칸 수 · 장착 중인 무기는 못 버림', () => {
    expect(gainWeapon(['dagger'], 'pistol', 2)).toEqual({ list: ['dagger', 'pistol'], result: 'added' });
    expect(gainWeapon(['dagger', 'pistol'], 'grimoire', 2)).toEqual({ list: ['dagger', 'pistol'], result: 'full' });
    const lo = { left: 'dagger', right: null };
    expect(swapWeapon(['dagger', 'pistol'], 0, 'grimoire', lo, W)).toEqual(['dagger', 'pistol']);
    expect(swapWeapon(['dagger', 'pistol'], 1, 'grimoire', lo, W)).toEqual(['dagger', 'grimoire']);
    expect(dropWeapon(['dagger', 'pistol'], 0, lo, W)).toEqual(['dagger', 'pistol']);
    expect(dropWeapon(['dagger', 'pistol'], 1, lo, W)).toEqual(['dagger']);
  });
});

describe('deckOps — 런 덱', () => {
  const deck = [{ id: 'sword_slash', upgraded: false }, { id: 'guard', upgraded: true }, { id: 'sword_way', upgraded: false }];

  it('추가 · 빼기 (원본은 그대로)', () => {
    expect(addCard(deck, 'dodge').length).toBe(4);
    expect(removeCard(deck, 1).map((c) => c.id)).toEqual(['sword_slash', 'sword_way']);
    expect(deck.length).toBe(3);
  });

  it('강화: 강화 정의가 있고 아직 안 한 카드만, 한 번', () => {
    const withUp = [...data.cards.values()].find((c) => c.upgraded);
    const withoutUp = [...data.cards.values()].find((c) => !c.upgraded);
    const d = [{ id: withUp.id, upgraded: false }, { id: withUp.id, upgraded: true }, ...(withoutUp ? [{ id: withoutUp.id, upgraded: false }] : [])];
    expect(canUpgrade(d[0], data.cards)).toBeTruthy();
    expect(canUpgrade(d[1], data.cards)).toBeFalsy();
    if (withoutUp) expect(canUpgrade(d[2], data.cards)).toBeFalsy();
    expect(upgradableIndexes(d, data.cards)).toEqual([0]);
    expect(upgradeCard(d, 0, data.cards)[0].upgraded).toBeTruthy();
    expect(upgradeCard(d, 1, data.cards)).toEqual(d);
  });
});
