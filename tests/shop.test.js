// 상점 · 휴식 (src/systems/run/shop.js · rest.js)
import { describe, it, expect } from './lib/runner.js';
import { loadGameData } from './lib/gameData.js';
import { createRng } from '../src/systems/rng.js';
import { createRun } from '../src/systems/run/run.js';
import { makeStock, buyCard, buyAccessory, buyWeapon, buyRemoval, removePrice } from '../src/systems/run/shop.js';
import { restHeal, restUpgrade, healAmount } from '../src/systems/run/rest.js';

const data = await loadGameData();
const S = data.balance.shop;

/** 상점 방에 들어간 런 (재고는 시드로) */
function shopRun(over = {}, seed = 1) {
  const run = { ...createRun({ data, starterId: 'gunslinger', seed }), ...over };
  return { ...run, room: { nodeId: 'x', type: 'shop', stock: makeStock(createRng(seed), run, data) } };
}

describe('shop — 상점', () => {
  it('재고: 칸 수 · 같은 시드 = 같은 재고 · 가진 무기/장신구는 안 나옴 · 가격은 기준 ± jitter', () => {
    const run = shopRun({ accessories: ['whetstone'] });
    const st = run.room.stock;
    expect([st.cards.length, st.weapons.length, st.accessories.length, st.removed]).toEqual([S.cards, S.weapons, S.accessories, false]);
    expect(makeStock(createRng(1), run, data)).toEqual(makeStock(createRng(1), run, data));
    expect(st.weapons.some((w) => run.weapons.includes(w.id))).toBeFalsy();
    expect(st.accessories.some((a) => a.id === 'whetstone')).toBeFalsy();
    expect(new Set(st.accessories.map((a) => a.id)).size).toBe(st.accessories.length);
    for (const c of st.cards) {
      const base = S.price.card[data.cards.get(c.id).rarity];
      expect(Math.abs(c.price - base) <= Math.ceil((base * S.jitterPct) / 100)).toBeTruthy();
    }
  });

  it('카드 사기: 골드 차감 · 덱에 추가 · 두 번은 못 삼 · 골드 부족이면 거절', () => {
    const run = shopRun({ gold: 999 });
    const a = buyCard(run, 0);
    expect(a.result).toBe('bought');
    expect(a.run.gold).toBe(999 - run.room.stock.cards[0].price);
    expect(a.run.deck[a.run.deck.length - 1].id).toBe(run.room.stock.cards[0].id);
    expect(buyCard(a.run, 0).result).toBe('sold');
    expect(buyCard(shopRun({ gold: 0 }), 0).result).toBe('gold');
    expect(buyCard(run, 99).result).toBe('none');
  });

  it('장신구 · 무기 사기: 칸이 가득이면 full → 바꿀 칸을 주면 삼', () => {
    const max = data.balance.run.accessorySlots;
    const full = shopRun({ gold: 999, accessories: ['whetstone', 'ammo_pouch', 'mana_crystal'] });
    expect(buyAccessory(full, 0, max).result).toBe('full');
    const s = buyAccessory(full, 0, max, 2);
    expect([s.result, s.run.accessories[2]]).toEqual(['bought', full.room.stock.accessories[0].id]);
    const wmax = data.balance.run.weaponSlots;
    const w = buyWeapon(shopRun({ gold: 999 }), 0, wmax, data.weapons);
    expect([w.result, w.run.weapons.length]).toEqual(['bought', 3]);
    const wf = shopRun({ gold: 999, weapons: ['dagger', 'pistol', 'grimoire', 'gauntlet'] });
    expect(buyWeapon(wf, 0, wmax, data.weapons).result).toBe('full');
    expect(buyWeapon(wf, 0, wmax, data.weapons, 0).result).toBe('full'); // 장착 중인 단검
    expect(buyWeapon(wf, 0, wmax, data.weapons, 3).result).toBe('bought');
  });

  it('카드 제거: 방마다 한 번, 할 때마다 비싸짐', () => {
    const run = shopRun({ gold: 999 });
    const p0 = removePrice(run, data);
    expect(p0).toBe(S.removeBase);
    const r = buyRemoval(run, data, 0);
    expect([r.result, r.run.deck.length, r.run.gold, r.run.removals]).toEqual(['removed', run.deck.length - 1, 999 - p0, 1]);
    expect(buyRemoval(r.run, data, 0).result).toBe('sold');
    expect(removePrice(r.run, data)).toBe(S.removeBase + S.removeStep);
    expect(buyRemoval(shopRun({ gold: 1 }), data, 0).result).toBe('gold');
  });
});

describe('rest — 휴식', () => {
  const restRun = (over = {}) => ({ ...createRun({ data, starterId: 'swordsman', seed: 2 }), ...over, room: { nodeId: 'x', type: 'rest' } });
  const pct = data.balance.rest.healPct;

  it('회복: 최대 체력 × healPct % (최대 체력 넘지 않음), 한 번만', () => {
    const r = restHeal(restRun({ hp: 10 }), pct);
    expect([r.healed, r.run.hp, r.run.room.used]).toEqual([healAmount(r.run, pct), 10 + healAmount(r.run, pct), true]);
    expect(restHeal(r.run, pct).healed).toBe(0);
    expect(restHeal(restRun({ hp: 69 }), pct).run.hp).toBe(70);
  });

  it('강화: 강화할 수 있는 카드만, 한 번만', () => {
    const run = restRun();
    const i = run.deck.findIndex((c) => data.cards.get(c.id).upgraded);
    const up = restUpgrade(run, i, data.cards);
    expect([up.deck[i].upgraded, up.room.used]).toEqual([true, true]);
    expect(restUpgrade(up, (i + 1) % up.deck.length, data.cards)).toBe(up);
  });
});
