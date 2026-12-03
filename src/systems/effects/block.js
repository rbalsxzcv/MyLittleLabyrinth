// 방어도: 쓰는 쪽(src)이 얻음 (이 게임에서 방어도는 항상 자기 자신에게). 카드로 얻으면 무기 보너스(건틀릿 등)가 붙음
export function block(ctx, eff, src, tgt, card) {
  ctx.gainBlock(src, eff.value, card);
}
