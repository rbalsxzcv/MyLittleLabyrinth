// 보상 받기 (순수, 6단계): room.rewards[i]를 받거나 건너뜀 → 새 런. 받은 항목은 taken: true
// 보상 종류: gold(전투 보상은 finishBattle이 바로 더함) · cards(choices 중 하나) · accessory · weapon
// 장신구 · 무기 칸이 가득이면 { result: 'full' } → 화면이 바꾸기 창을 띄우고 swapIndex를 넣어 다시 부름
import { addCard } from './deckOps.js';
import { gainAccessory, swapAccessory } from '../accessories.js';
import { gainWeapon, swapWeapon } from './arsenal.js';

const rewardAt = (run, i) => {
  const r = run.room?.rewards?.[i];
  return r && !r.taken ? r : null;
};

const mark = (run, i) => ({ ...run, room: { ...run.room, rewards: run.room.rewards.map((r, j) => (j === i ? { ...r, taken: true } : r)) } });

/** 남은(안 받은) 보상이 있는지 */
export const hasRewardsLeft = (run) => !!run.room?.rewards?.some((r) => !r.taken);

/** i번 보상 건너뛰기 */
export const skipReward = (run, i) => (rewardAt(run, i) ? mark(run, i) : run);

/** 골드 받기 */
export function takeGold(run, i) {
  const r = rewardAt(run, i);
  if (r?.kind !== 'gold') return run;
  return mark({ ...run, gold: run.gold + r.value }, i);
}

/** 카드 후보 중 하나를 덱에 */
export function takeCard(run, i, cardId) {
  const r = rewardAt(run, i);
  if (r?.kind !== 'cards' || !r.choices.includes(cardId)) return run;
  return mark({ ...run, deck: addCard(run.deck, cardId) }, i);
}

/**
 * 장신구 받기 → { run, result: 'added' | 'full' | 'duplicate' | 'swapped' }
 * full이면 런은 그대로 — swapIndex(버릴 칸)를 넣어 다시 부르면 바꿈. duplicate면 받은 것으로 치고 넘어감
 */
export function takeAccessory(run, i, max, swapIndex = null) {
  const r = rewardAt(run, i);
  if (r?.kind !== 'accessory') return { run, result: 'none' };
  const g = gainAccessory(run.accessories, r.id, max);
  if (g.result === 'duplicate') return { run: mark(run, i), result: 'duplicate' };
  if (g.result === 'added') return { run: mark({ ...run, accessories: g.list }, i), result: 'added' };
  if (swapIndex === null) return { run, result: 'full' };
  return { run: mark({ ...run, accessories: swapAccessory(run.accessories, swapIndex, r.id) }, i), result: 'swapped' };
}

/** 무기 받기 → { run, result } (장신구와 같음. 바꿀 수 있는 건 장착하지 않은 무기만 — arsenal.js) */
export function takeWeapon(run, i, max, weapons, swapIndex = null) {
  const r = rewardAt(run, i);
  if (r?.kind !== 'weapon') return { run, result: 'none' };
  const g = gainWeapon(run.weapons, r.id, max);
  if (g.result === 'added') return { run: mark({ ...run, weapons: g.list }, i), result: 'added' };
  if (swapIndex === null) return { run, result: 'full' };
  const list = swapWeapon(run.weapons, swapIndex, r.id, run.loadout, weapons);
  if (list.every((id, j) => id === run.weapons[j])) return { run, result: 'full' }; // 장착 중인 칸이라 못 바꿈
  return { run: mark({ ...run, weapons: list }, i), result: 'swapped' };
}
