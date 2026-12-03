// 피해: tgt에게 value × hits. 힘 · 약화 · 취약 · 무기 보너스를 더하고(ctx.attack), 방어도가 먼저 막음 (방어도 무시 무기 제외)
export function damage(ctx, eff, src, tgt, card) {
  if (!tgt || tgt.hp <= 0) return;
  const hits = Math.max(1, eff.hits || 1);
  // 가시 갑옷 등으로 때리는 쪽이 쓰러지거나 전투가 끝나면 남은 타수는 멈춤
  for (let i = 0; i < hits && tgt.hp > 0 && src.hp > 0 && !ctx.isOver(); i++) ctx.attack(src, tgt, eff.value, card);
}
