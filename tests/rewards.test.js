// 보상 (src/systems/run/rewards.js · claim.js)
import { describe, it, expect } from './lib/runner.js';
import { loadGameData } from './lib/gameData.js';
import { createRng } from '../src/systems/rng.js';
import { cardChoices, battleRewards, pickAccessory, pickWeapon } from '../src/systems/run/rewards.js';
import { createRun, enterNode, finishBattle } from '../src/systems/run/run.js';
import { takeCard, skipReward, takeAccessory, takeWeapon, hasRewardsLeft, takeGold } from '../src/systems/run/claim.js';

const data = await loadGameData();
const R = data.balance.reward;

/** 보상 방 하나를 직접 만든 런 */
function runWith(rewards, over = {}) {
  const run = createRun({ data, starterId: 'gunslinger', seed: 1 });
  return { ...run, ...over, room: { nodeId: 'x', type: 'battle', done: true, rewards: rewards.map((r) => ({ ...r, taken: false })) } };
}

describe('rewards — 카드 후보', () => {
  it('겹치지 않고 기본 카드 없음, 같은 시드 = 같은 후보', () => {
    const o = { cards: data.cards, tags: new Set(['sword']), rarity: R.rarity.battle, equippedTagPct: R.equippedTagPct, count: 3 };
    for (let s = 1; s <= 60; s++) {
      const list = cardChoices(createRng(s), o);
      expect(list.length).toBe(3);
      expect(new Set(list).size).toBe(3);
      expect(list.some((id) => data.cards.get(id).rarity === 'basic')).toBeFalsy();
    }
    expect(cardChoices(createRng(5), o)).toEqual(cardChoices(createRng(5), o));
  });

  it('장착 태그 카드가 equippedTagPct 근처 비율로 나옴 (다른 태그도 섞임)', () => {
    const tags = new Set(['gun']);
    let match = 0;
    let total = 0;
    for (let s = 1; s <= 400; s++) {
      for (const id of cardChoices(createRng(s), { cards: data.cards, tags, rarity: R.rarity.battle, equippedTagPct: 75, count: 1 })) {
        total++;
        const tag = data.cards.get(id).tag;
        if (tag === null || tags.has(tag)) match++;
      }
    }
    const pct = (match / total) * 100;
    expect(pct > 60 && pct < 90).toBeTruthy();
  });

  it('후보가 모자라면 있는 만큼, 0%면 전부 다른 태그', () => {
    expect(cardChoices(createRng(1), { cards: data.cards, tags: new Set(), rarity: R.rarity.battle, equippedTagPct: 0, count: 99 }).length)
      .toBe([...data.cards.values()].filter((c) => c.rarity !== 'basic').length);
    const other = cardChoices(createRng(2), { cards: data.cards, tags: new Set(['sword']), rarity: R.rarity.battle, equippedTagPct: 0, count: 3 });
    expect(other.every((id) => data.cards.get(id).tag !== 'sword')).toBeTruthy();
  });

  it('장신구 · 무기 고르기: 가진 것은 빼고, 다 가졌으면 null', () => {
    const all = [...data.accessories.keys()];
    expect(all.includes(pickAccessory(createRng(1), data.accessories, all.slice(1), R.accessoryRarity))).toBeTruthy();
    expect(pickAccessory(createRng(1), data.accessories, all.slice(1), R.accessoryRarity)).toBe(all[0]);
    expect(pickAccessory(createRng(1), data.accessories, all, R.accessoryRarity)).toBe(null);
    expect(pickWeapon(createRng(1), data.weapons, [...data.weapons.keys()])).toBe(null);
  });

  it('전투 보상: 골드(범위 안) + 카드, 정예는 무기나 장신구 하나 더', () => {
    const run = createRun({ data, starterId: 'swordsman', seed: 4 });
    for (let s = 1; s <= 30; s++) {
      const normal = battleRewards(createRng(s), run, data, 'battle');
      expect(normal.map((r) => r.kind)).toEqual(['gold', 'cards']);
      expect(normal[0].value >= R.gold.battle[0] && normal[0].value <= R.gold.battle[1]).toBeTruthy();
      const elite = battleRewards(createRng(s), run, data, 'elite');
      expect(elite.length).toBe(3);
      expect(['weapon', 'accessory'].includes(elite[2].kind)).toBeTruthy();
      if (elite[2].kind === 'weapon') expect(run.weapons.includes(elite[2].id)).toBeFalsy();
    }
  });
});

describe('claim — 보상 받기', () => {
  it('카드: 후보 중 하나만 덱에, 다른 id는 거절 · 건너뛰기', () => {
    const run = runWith([{ kind: 'cards', choices: ['sword_thrust', 'gun_load', 'magic_ward'] }]);
    expect(takeCard(run, 0, 'psi_dread')).toBe(run);
    const took = takeCard(run, 0, 'gun_load');
    expect(took.deck.length).toBe(run.deck.length + 1);
    expect(took.deck[took.deck.length - 1]).toEqual({ id: 'gun_load', upgraded: false });
    expect(hasRewardsLeft(took)).toBeFalsy();
    expect(takeCard(took, 0, 'gun_load')).toBe(took); // 이미 받음
    const skipped = skipReward(run, 0);
    expect([skipped.deck.length, hasRewardsLeft(skipped)]).toEqual([run.deck.length, false]);
  });

  it('골드 받기', () => {
    const run = runWith([{ kind: 'gold', value: 30 }]);
    expect(takeGold(run, 0).gold).toBe(run.gold + 30);
  });

  it('장신구: 빈 칸 → 추가, 가득 → full (그대로) → 바꿀 칸 고르면 바꿈, 이미 있으면 받은 것으로', () => {
    const max = data.balance.run.accessorySlots;
    const a = takeAccessory(runWith([{ kind: 'accessory', id: 'hourglass' }]), 0, max);
    expect([a.result, a.run.accessories]).toEqual(['added', ['hourglass']]);
    const full = runWith([{ kind: 'accessory', id: 'hourglass' }], { accessories: ['whetstone', 'ammo_pouch', 'mana_crystal'] });
    const f = takeAccessory(full, 0, max);
    expect([f.result, f.run]).toEqual(['full', full]);
    const s = takeAccessory(full, 0, max, 1);
    expect([s.result, s.run.accessories, hasRewardsLeft(s.run)]).toEqual(['swapped', ['whetstone', 'hourglass', 'mana_crystal'], false]);
    const d = takeAccessory(runWith([{ kind: 'accessory', id: 'whetstone' }], { accessories: ['whetstone'] }), 0, max);
    expect([d.result, d.run.accessories]).toEqual(['duplicate', ['whetstone']]);
  });

  it('무기: 빈 칸 → 가방에, 가득이면 장착 안 한 칸과만 바꿈', () => {
    const max = data.balance.run.weaponSlots;
    const a = takeWeapon(runWith([{ kind: 'weapon', id: 'grimoire' }]), 0, max, data.weapons);
    expect([a.result, a.run.weapons]).toEqual(['added', ['dagger', 'pistol', 'grimoire']]);
    const full = runWith([{ kind: 'weapon', id: 'grimoire' }], { weapons: ['dagger', 'pistol', 'gauntlet', 'greatsword'] });
    expect(takeWeapon(full, 0, max, data.weapons).result).toBe('full');
    expect(takeWeapon(full, 0, max, data.weapons, 0).result).toBe('full'); // 단검은 장착 중
    const s = takeWeapon(full, 0, max, data.weapons, 2);
    expect([s.result, s.run.weapons]).toEqual(['swapped', ['dagger', 'pistol', 'grimoire', 'greatsword']]);
  });

  it('실제 흐름: 전투에서 이긴 방의 카드 보상을 받음', () => {
    let run = createRun({ data, starterId: 'caster', seed: 8 });
    run = finishBattle(enterNode(run, data, run.map.starts[0]), data, { hp: 50, result: 'win' });
    const i = run.room.rewards.findIndex((r) => r.kind === 'cards');
    run = takeCard(run, i, run.room.rewards[i].choices[1]);
    expect(run.deck.length).toBe(11);
    expect(hasRewardsLeft(run)).toBeFalsy();
  });
});
