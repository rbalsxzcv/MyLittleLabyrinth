// 상태 걸기 / 얻기: to 'target'(기본) = 대상에게, 'self' = 쓰는 쪽에게. 수치만큼 더함 (data/statuses.json의 상태)
export function applyStatus(ctx, eff, src, tgt) {
  const unit = eff.to === 'self' ? src : tgt;
  if (!unit || unit.hp <= 0) return;
  ctx.addStatus(unit, eff.status, eff.value);
}
