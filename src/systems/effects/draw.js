// 카드 뽑기 (플레이어만 의미 있음)
export function draw(ctx, eff, src) {
  if (src.side === 'player') ctx.drawCards(eff.value);
}
