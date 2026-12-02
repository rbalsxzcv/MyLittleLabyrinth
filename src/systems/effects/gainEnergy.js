// 에너지 얻기 (플레이어만)
export function gainEnergy(ctx, eff, src) {
  if (src.side === 'player') ctx.gainEnergy(eff.value);
}
