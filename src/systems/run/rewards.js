// 보상 (순수 · 시드, 기획서 4장 3번): 골드 + 카드 3장 중 1장(건너뛰기 가능), 정예는 장신구나 무기를 더
// 카드는 지금 장착한 무기의 태그(+ 공용) 카드가 equippedTagPct % 확률로, 나머지는 다른 태그 카드 → 무기 교체를 고민하게
// 수치는 data/balance.json reward
import { activeTags } from '../loadout.js';
import { pickWeighted, randInt } from '../rng.js';

const RARITY_ORDER = ['common', 'uncommon', 'rare'];

/** 뽑힌 희귀도에 카드가 없으면 가까운 희귀도부터 (아래 먼저) */
function rarityFallback(r) {
  const i = RARITY_ORDER.indexOf(r);
  const out = [r];
  for (let d = 1; d < RARITY_ORDER.length; d++) {
    if (RARITY_ORDER[i - d]) out.push(RARITY_ORDER[i - d]);
    if (RARITY_ORDER[i + d]) out.push(RARITY_ORDER[i + d]);
  }
  return out;
}

/**
 * 카드 후보 count장 (겹치지 않음, 기본 카드 제외)
 * @param {() => number} rng
 * @param {{cards:Map, tags:Set<string>, rarity:Object<string,number>, equippedTagPct:number, count:number, exclude?:string[]}} o
 * @returns {string[]} 카드 id
 */
export function cardChoices(rng, { cards, tags, rarity, equippedTagPct, count, exclude = [] }) {
  const pool = [...cards.values()].filter((c) => c.rarity !== 'basic' && !exclude.includes(c.id));
  const picked = [];
  for (let i = 0; i < count; i++) {
    const left = pool.filter((c) => !picked.includes(c.id));
    if (!left.length) break;
    const r = pickWeighted(rng, Object.entries(rarity)) || 'common';
    const matching = rng() * 100 < equippedTagPct;
    const fits = (c) => (matching ? c.tag === null || tags.has(c.tag) : c.tag !== null && !tags.has(c.tag));
    let options = [];
    for (const rr of rarityFallback(r)) {
      options = left.filter((c) => c.rarity === rr && fits(c));
      if (options.length) break;
    }
    if (!options.length) options = left;
    picked.push(options[Math.floor(rng() * options.length)].id);
  }
  return picked;
}

/** 안 가진 장신구 하나 (희귀도 가중치, 다 가졌으면 null) */
export function pickAccessory(rng, accessories, owned, weights) {
  const left = [...accessories.values()].filter((a) => !owned.includes(a.id));
  if (!left.length) return null;
  const r = pickWeighted(rng, Object.entries(weights).filter(([k]) => left.some((a) => a.rarity === k)));
  const options = r ? left.filter((a) => a.rarity === r) : left;
  return options[Math.floor(rng() * options.length)].id;
}

/** 안 가진 무기 하나 (다 가졌으면 null) */
export function pickWeapon(rng, weapons, owned) {
  const left = [...weapons.keys()].filter((id) => !owned.includes(id));
  return left.length ? left[Math.floor(rng() * left.length)] : null;
}

/** 이번 런의 카드 후보 (장착 무기 태그 기준) */
export function runCardChoices(rng, run, data, tier, count) {
  const R = data.balance.reward;
  return cardChoices(rng, {
    cards: data.cards,
    tags: activeTags(run.loadout, data.weapons),
    rarity: R.rarity[tier] || R.rarity.battle,
    equippedTagPct: R.equippedTagPct,
    count: count ?? R.cardChoices,
  });
}

/**
 * 전투 보상 목록 — [{kind:'gold', value}, {kind:'cards', choices:[id…]}, 정예면 {kind:'weapon'|'accessory', id}]
 * 받았는지는 항목의 taken (true = 받음/건너뜀)
 */
export function battleRewards(rng, run, data, tier) {
  const R = data.balance.reward;
  const [min, max] = R.gold[tier] || R.gold.battle;
  const list = [{ kind: 'gold', value: randInt(rng, min, max) }, { kind: 'cards', choices: runCardChoices(rng, run, data, tier) }];
  if (tier === 'elite') {
    const wantWeapon = rng() * 100 < R.eliteWeaponPct;
    const weapon = pickWeapon(rng, data.weapons, run.weapons);
    const acc = pickAccessory(rng, data.accessories, run.accessories, R.accessoryRarity);
    if ((wantWeapon || !acc) && weapon) list.push({ kind: 'weapon', id: weapon });
    else if (acc) list.push({ kind: 'accessory', id: acc });
  }
  return list.map((r) => ({ ...r, taken: false }));
}
