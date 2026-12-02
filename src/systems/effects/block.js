// 방어도: 쓰는 쪽(src)이 얻음 (이 게임에서 방어도는 항상 자기 자신에게)
export function block(ctx, eff, src) {
  ctx.gainBlock(src, eff.value);
}
