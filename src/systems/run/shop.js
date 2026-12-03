// 상점 (순수 · 시드, 기획서 4장 5번): 카드 · 무기 · 장신구 사기 + 카드 제거(방마다 한 번, 할 때마다 비싸짐)
// 재고는 방에 들어갈 때 rooms.js가 makeStock으로 만들어 room.stock에 둠 → 다시 그려도 같음. 수치는 data/balance.json shop
// 사기 함수는 { run, result } — result: 'bought' | 'gold'(골드 부족) | 'sold'(이미 팔림) | 'full'(칸 가득 → swapIndex로 다시) | 'none'
import { randInt } from '../rng.js';
import { runCardChoices, pickAccessory } from './rewards.js';
import { addCard, removeCard } from './deckOps.js';
import { gainAccessory, swapAccessory } from '../accessories.js';
import { gainWeapon, swapWeapon } from './arsenal.js';

/** 기준 가격 ± jitterPct % */
const jitter = (rng, base, pct) => Math.max(1, Math.round(base * (1 + ((rng() * 2 - 1) * pct) / 100)));

/** 상점 재고: { cards:[{id, price, sold}], weapons:[…], accessories:[…], removed:false } */
export function makeStock(rng, run, data) {
  const S = data.balance.shop;
  const P = S.price;
  const cards = runCardChoices(rng, run, data, 'battle', S.cards).map((id) => ({ id, price: jitter(rng, P.card[data.cards.get(id).rarity] ?? P.card.common, S.jitterPct), sold: false }));
  const weaponIds = [...data.weapons.keys()].filter((id) => !run.weapons.includes(id));
  const weapons = [];
  for (let i = 0; i < S.weapons && weaponIds.length; i++) {
    const id = weaponIds.splice(randInt(rng, 0, weaponIds.length - 1), 1)[0];
    weapons.push({ id, price: jitter(rng, P.weapon, S.jitterPct), sold: false });
  }
  const accessories = [];
  for (let i = 0; i < S.accessories; i++) {
    const id = pickAccessory(rng, data.accessories, [...run.accessories, ...accessories.map((a) => a.id)], data.balance.reward.accessoryRarity);
    if (!id) break;
    accessories.push({ id, price: jitter(rng, P.accessory[data.accessories.get(id).rarity], S.jitterPct), sold: false });
  }
  return { cards, weapons, accessories, removed: false };
}

/** 카드 제거 가격 (이번 런에서 제거한 횟수만큼 비싸짐) */
export const removePrice = (run, data) => data.balance.shop.removeBase + data.balance.shop.removeStep * (run.removals || 0);

const stockOf = (run) => run.room?.stock;

/** kind 칸 i를 팔림으로 + 골드 차감 */
function sell(run, kind, i, price, patch) {
  const stock = stockOf(run);
  const list = stock[kind].map((s, j) => (j === i ? { ...s, sold: true } : s));
  return { ...run, ...patch, gold: run.gold - price, room: { ...run.room, stock: { ...stock, [kind]: list } } };
}

/** 살 수 있는 칸인지 → 막는 이유 | null */
function check(run, kind, i) {
  const item = stockOf(run)?.[kind]?.[i];
  if (!item) return 'none';
  if (item.sold) return 'sold';
  if (run.gold < item.price) return 'gold';
  return null;
}

export function buyCard(run, i) {
  const bad = check(run, 'cards', i);
  if (bad) return { run, result: bad };
  const item = stockOf(run).cards[i];
  return { run: sell(run, 'cards', i, item.price, { deck: addCard(run.deck, item.id) }), result: 'bought' };
}

export function buyAccessory(run, i, max, swapIndex = null) {
  const bad = check(run, 'accessories', i);
  if (bad) return { run, result: bad };
  const item = stockOf(run).accessories[i];
  const g = gainAccessory(run.accessories, item.id, max);
  if (g.result === 'duplicate') return { run, result: 'sold' };
  if (g.result === 'full' && swapIndex === null) return { run, result: 'full' };
  const list = g.result === 'added' ? g.list : swapAccessory(run.accessories, swapIndex, item.id);
  return { run: sell(run, 'accessories', i, item.price, { accessories: list }), result: 'bought' };
}

export function buyWeapon(run, i, max, weapons, swapIndex = null) {
  const bad = check(run, 'weapons', i);
  if (bad) return { run, result: bad };
  const item = stockOf(run).weapons[i];
  const g = gainWeapon(run.weapons, item.id, max);
  if (g.result === 'full' && swapIndex === null) return { run, result: 'full' };
  const list = g.result === 'added' ? g.list : swapWeapon(run.weapons, swapIndex, item.id, run.loadout, weapons);
  if (list.every((id, j) => id === run.weapons[j]) && list.length === run.weapons.length) return { run, result: 'full' };
  return { run: sell(run, 'weapons', i, item.price, { weapons: list }), result: 'bought' };
}

/** 카드 제거 (방마다 한 번) → { run, result: 'removed' | 'gold' | 'sold' | 'none' } */
export function buyRemoval(run, data, deckIndex) {
  const stock = stockOf(run);
  if (!stock || !run.deck[deckIndex]) return { run, result: 'none' };
  if (stock.removed) return { run, result: 'sold' };
  const price = removePrice(run, data);
  if (run.gold < price) return { run, result: 'gold' };
  return {
    run: { ...run, gold: run.gold - price, deck: removeCard(run.deck, deckIndex), removals: (run.removals || 0) + 1, room: { ...run.room, stock: { ...stock, removed: true } } },
    result: 'removed',
  };
}
