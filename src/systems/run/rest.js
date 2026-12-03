// 휴식 (순수, 기획서 4장 4번): 체력 회복 또는 카드 강화 중 하나 (방마다 한 번). 회복량 = 최대 체력 × balance rest.healPct %
// room.used = true면 이미 쉼 → 맵으로만
import { upgradeCard, canUpgrade } from './deckOps.js';

export const healAmount = (run, pct) => Math.max(1, Math.floor((run.maxHp * pct) / 100));

/** 체력 회복 → { run, healed } */
export function restHeal(run, pct) {
  if (!run.room || run.room.used) return { run, healed: 0 };
  const hp = Math.min(run.maxHp, run.hp + healAmount(run, pct));
  return { run: { ...run, hp, room: { ...run.room, used: true } }, healed: hp - run.hp };
}

/** 카드 강화 (강화할 수 있는 카드만) → 새 런 (못 하면 그대로) */
export function restUpgrade(run, index, cards) {
  if (!run.room || run.room.used || !canUpgrade(run.deck[index], cards)) return run;
  return { ...run, deck: upgradeCard(run.deck, index, cards), room: { ...run.room, used: true } };
}
