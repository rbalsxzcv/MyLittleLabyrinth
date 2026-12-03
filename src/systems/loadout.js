// 무기 장착 (순수): 두 손 칸 · 한손/양손 무기 · 태그 합산 · 봉인 판정 · 카드를 쓸 때 움직일 손 (기획서 3-2, 3-3)
//
// 로드아웃 = { left: 무기 id | null, right: 무기 id | null }
//   양손 무기는 두 칸에 같은 id. 한손 무기를 두 칸에 같은 id(쌍단검)로 넣는 것도 됨 — 무기 정의의 hands로 구분
// weapons = Map<id, {id, hands: 1|2, tags: string[]}> (src/systems/data.js validateWeapons 결과)

export const HANDS = ['left', 'right'];
const other = (hand) => (hand === 'left' ? 'right' : 'left');

export const emptyLoadout = () => ({ left: null, right: null });

/** 로드아웃 검사 → 문제 문구 목록 (빈 목록 = 괜찮음) */
export function validateLoadout(loadout, weapons) {
  if (!loadout || typeof loadout !== 'object') return ['loadout은 {left, right}'];
  const out = [];
  for (const hand of HANDS) {
    const id = loadout[hand] ?? null;
    if (id === null) continue;
    const w = weapons.get(id);
    if (!w) out.push(`${hand}: 모르는 무기 ${id}`);
    else if (w.hands === 2 && loadout[other(hand)] !== id) out.push(`${hand}: 양손 무기 ${id}는 두 칸 모두`);
  }
  return out;
}

/** 손에 든 무기 정의 목록 (같은 id는 한 번만 — 양손 무기 · 쌍단검) */
export function equippedWeapons(loadout, weapons) {
  const ids = [...new Set(HANDS.map((h) => loadout?.[h]).filter(Boolean))];
  return ids.map((id) => weapons.get(id)).filter(Boolean);
}

/** 지금 쓸 수 있는 태그 = 장착한 무기 태그의 합 */
export function activeTags(loadout, weapons) {
  return new Set(equippedWeapons(loadout, weapons).flatMap((w) => w.tags));
}

/** 봉인: 태그 카드인데 지금 그 태그가 없음. 공용 카드(tag null)는 항상 쓸 수 있음 */
export const isSealed = (card, tags) => !!card && card.tag !== null && card.tag !== undefined && !tags.has(card.tag);

/** 양손 무기를 들고 있는지 → 그 무기 id */
export function twoHanded(loadout, weapons) {
  const id = loadout?.left;
  return id && id === loadout.right && weapons.get(id)?.hands === 2 ? id : null;
}

/**
 * 카드를 쓸 때 움직일 손: 'left' | 'right' | 'both' | null
 * 카드 태그를 가진 무기를 든 손 (양손 무기 = both, 두 손 다 해당하면 오른손). 공용 카드 · 봉인 카드 = null
 */
export function handFor(card, loadout, weapons) {
  if (!card?.tag) return null;
  if (twoHanded(loadout, weapons)) return weapons.get(loadout.left).tags.includes(card.tag) ? 'both' : null;
  for (const hand of ['right', 'left']) {
    const w = weapons.get(loadout?.[hand]);
    if (w?.tags.includes(card.tag)) return hand;
  }
  return null;
}

/**
 * 무기 장착 → 새 로드아웃 (원본은 그대로)
 * - 양손 무기: 두 칸 모두
 * - 한손 무기: 그 칸만. 양손 무기를 들고 있었으면 다른 칸은 비움
 */
export function equip(loadout, weaponId, hand, weapons) {
  const w = weapons.get(weaponId);
  if (!w || !HANDS.includes(hand)) return { ...emptyLoadout(), ...loadout };
  if (w.hands === 2) return { left: weaponId, right: weaponId };
  const next = { ...emptyLoadout(), ...loadout };
  if (twoHanded(next, weapons)) next[other(hand)] = null;
  next[hand] = weaponId;
  return next;
}

/** 칸 비우기 (양손 무기면 두 칸 다) */
export function unequip(loadout, hand, weapons) {
  const next = { ...emptyLoadout(), ...loadout };
  if (twoHanded(next, weapons)) return emptyLoadout();
  next[hand] = null;
  return next;
}

/**
 * 무기 id 목록 → 로드아웃 (개발 주소 ?hands=dagger,pistol 등)
 * [왼손, 오른손] · 하나뿐이면 양손 무기는 두 칸, 한손 무기는 오른손. 모르는 id · 빈 값은 빈 손
 */
export function loadoutFromIds(ids, weapons) {
  const list = (ids || []).map((id) => (weapons.has(id) ? id : null));
  if (list.length === 1) return list[0] ? equip(emptyLoadout(), list[0], 'right', weapons) : emptyLoadout();
  let l = emptyLoadout();
  if (list[0]) l = equip(l, list[0], 'left', weapons);
  if (list[1]) l = equip(l, list[1], 'right', weapons);
  return l;
}

/** 장착 무기 + 든 손 (고유 효과 발동 연출용). 양손 무기 = both, 같은 한손 무기 두 자루는 한 번(오른손) */
export function equippedWithHands(loadout, weapons) {
  const two = twoHanded(loadout, weapons);
  if (two) return [{ weapon: weapons.get(two), hand: 'both' }];
  const out = [];
  for (const hand of ['right', 'left']) {
    const w = weapons.get(loadout?.[hand]);
    if (w && !out.some((e) => e.weapon.id === w.id)) out.push({ weapon: w, hand });
  }
  return out;
}
