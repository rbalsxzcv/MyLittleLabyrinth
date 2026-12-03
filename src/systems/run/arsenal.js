// 소유 무기 (순수, 6단계): 런의 무기 목록 = 무기 id 배열 (같은 id 여러 개 = 여러 자루, 칸 수는 balance run.weaponSlots)
// 장착(loadout)은 소유한 자루 수 안에서만 — 한손 무기를 두 손에 들려면 2자루, 양손 무기는 1자루
// 장착 중인 무기는 버릴 수 없음 → 버리기 · 바꾸기는 '가방'(장착 안 한 무기) 칸만

/** 로드아웃의 무기를 자루 목록으로 (양손 무기 = 1자루, 한손 무기를 두 손에 = 2자루) */
export function weaponsOfLoadout(loadout, weapons) {
  const { left, right } = loadout;
  if (left && left === right && weapons.get(left)?.hands === 2) return [left];
  return [left, right].filter(Boolean);
}

const counts = (list) => list.reduce((m, id) => m.set(id, (m.get(id) || 0) + 1), new Map());

/** 이 로드아웃을 가진 무기로 맞출 수 있는지 */
export function loadoutFits(loadout, owned, weapons) {
  const have = counts(owned);
  for (const [id, n] of counts(weaponsOfLoadout(loadout, weapons))) if ((have.get(id) || 0) < n) return false;
  return true;
}

/** 가방 = 장착하지 않은 무기들 → [{id, index(소유 목록 자리)}] */
export function bagOf(owned, loadout, weapons) {
  const used = counts(weaponsOfLoadout(loadout, weapons));
  const out = [];
  owned.forEach((id, index) => {
    if (used.get(id) > 0) used.set(id, used.get(id) - 1);
    else out.push({ id, index });
  });
  return out;
}

/** 무기 얻기 → { list, result: 'added' | 'full' } (가득이면 그대로 → swapWeapon으로 고르게) */
export function gainWeapon(owned, id, max) {
  if (owned.length >= max) return { list: [...owned], result: 'full' };
  return { list: [...owned, id], result: 'added' };
}

/** index 자루를 버리고 그 자리에 새 무기 (장착 중이라 못 버리면 그대로) */
export function swapWeapon(owned, index, id, loadout, weapons) {
  if (!bagOf(owned, loadout, weapons).some((b) => b.index === index)) return [...owned];
  const next = [...owned];
  next[index] = id;
  return next;
}

/** index 자루 버리기 (장착 중이면 그대로) */
export function dropWeapon(owned, index, loadout, weapons) {
  if (!bagOf(owned, loadout, weapons).some((b) => b.index === index)) return [...owned];
  return owned.filter((_, i) => i !== index);
}
