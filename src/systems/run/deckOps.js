// 런 덱 다루기 (순수, 6단계): 덱 = [{id, upgraded}] (순서 = 얻은 순서). 원본은 바꾸지 않고 새 배열을 돌려줌
// 강화는 카드 정의에 upgraded 칸이 있는 카드만, 한 번만 (기획서 3-3 '+' 버전)

export const addCard = (deck, id) => [...deck, { id, upgraded: false }];

/** 강화할 수 있는 카드인지 (아직 안 했고, 강화 정의가 있음) */
export const canUpgrade = (entry, cards) => !!entry && !entry.upgraded && !!cards.get(entry.id)?.upgraded;

/** index 카드 강화 (못 하면 그대로) */
export function upgradeCard(deck, index, cards) {
  if (!canUpgrade(deck[index], cards)) return [...deck];
  return deck.map((c, i) => (i === index ? { ...c, upgraded: true } : c));
}

/** index 카드 빼기 */
export const removeCard = (deck, index) => deck.filter((_, i) => i !== index);

/** 강화할 수 있는 카드 자리 목록 */
export const upgradableIndexes = (deck, cards) => deck.map((c, i) => (canUpgrade(c, cards) ? i : -1)).filter((i) => i >= 0);
