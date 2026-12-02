// 피해: tgt에게 value × hits. 방어도가 먼저 막음
export function damage(ctx, eff, src, tgt) {
  if (!tgt || tgt.hp <= 0) return;
  const hits = Math.max(1, eff.hits || 1);
  for (let i = 0; i < hits && tgt.hp > 0; i++) ctx.dealDamage(src, tgt, eff.value);
}
