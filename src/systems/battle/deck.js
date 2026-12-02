// 카드 더미 (순수 · 시드 난수): 뽑을 더미 / 손패 / 버린 더미 / 소멸
// 더미는 카드 uid 배열. 뽑을 더미의 '맨 위' = 배열 끝 (pop)

/** Fisher–Yates 섞기 (rng: 0 이상 1 미만, 시드 난수) — 새 배열 */
export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createPiles(uids, rng) {
  return { draw: shuffle(uids, rng), hand: [], discard: [], exhaust: [] };
}

/**
 * n장 뽑기. 뽑을 더미가 비면 버린 더미를 섞어서 채움. 손패가 handMax면 멈춤
 * @returns {{drawn:string[], shuffled:boolean}}
 */
export function drawCards(piles, n, rng, handMax) {
  const drawn = [];
  let shuffled = false;
  for (let i = 0; i < n; i++) {
    if (piles.hand.length >= handMax) break;
    if (!piles.draw.length) {
      if (!piles.discard.length) break;
      piles.draw = shuffle(piles.discard, rng);
      piles.discard = [];
      shuffled = true;
    }
    const uid = piles.draw.pop();
    piles.hand.push(uid);
    drawn.push(uid);
  }
  return { drawn, shuffled };
}

/** 손패에서 카드 하나를 빼냄 — 어느 더미에도 넣지 않음 (사용 중인 카드). 없으면 false */
export function takeFromHand(piles, uid) {
  const i = piles.hand.indexOf(uid);
  if (i < 0) return false;
  piles.hand.splice(i, 1);
  return true;
}

/** 손패의 카드 하나를 다른 더미로 (없으면 false) */
export function moveFromHand(piles, uid, to = 'discard') {
  if (!takeFromHand(piles, uid)) return false;
  piles[to].push(uid);
  return true;
}

/** 손패 전부 버리기 → 버린 uid 목록 */
export function discardHand(piles) {
  const out = [...piles.hand];
  piles.discard.push(...out);
  piles.hand = [];
  return out;
}
