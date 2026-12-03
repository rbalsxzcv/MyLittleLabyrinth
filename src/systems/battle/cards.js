// 카드 정의 다루기 (순수): 강화 적용 · 설명 문구 인자 · 대상 필요 여부

/** 정의 + 강화 여부 → 실제로 쓸 카드 (upgraded의 칸이 덮어씀) */
export function resolveCard(def, upgraded = false) {
  if (!def) return null;
  const { upgraded: up, ...rest } = def;
  return { ...rest, ...(upgraded && up ? up : {}), upgraded: !!upgraded };
}

/**
 * 설명 문구 인자: 효과마다 처음 나오는 값 → { damage, hits, block, draw, energy, <상태 id>, spend }
 * 상태 걸기는 상태 id가 이름 (예: {bleed} {vulnerable} {mana_well}), 자원 소모는 {spend}
 * i18n 'card.<id>.desc' = "피해를 {damage} 줍니다." 처럼 씀 (강화하면 숫자만 바뀜)
 */
export function cardParams(card) {
  const p = {};
  for (const e of card?.effects || []) {
    const key = e.op === 'gainEnergy' ? 'energy' : e.op === 'applyStatus' ? e.status : e.op;
    if (p[key] === undefined) p[key] = e.value;
    if (e.op === 'damage' && p.hits === undefined) p.hits = e.hits || 1;
  }
  if (card?.spend) p.spend = card.spend.value;
  return p;
}

/** 대상(적)에게 가는 효과인지: 피해 · 대상에게 거는 상태 */
export const effectHitsTarget = (e) => e.op === 'damage' || (e.op === 'applyStatus' && e.to !== 'self');

/** 대상을 골라야 하는 카드인지 */
export const needsTarget = (card) => card?.target === 'enemy';

/**
 * 적 행동 → 머리 위 예고 (공격 수치 · 타수 · 방어도 · 강화/약화를 거는지). 수치는 기본값 —
 * 힘 · 약화 · 취약 보정은 battle.intentOf가 attackDamage로 덧씌움
 */
export function intentOf(action) {
  const out = { kind: action?.intent || 'unknown', damage: 0, hits: 0, block: 0, buff: false, debuff: false };
  for (const e of action?.effects || []) {
    if (e.op === 'damage') {
      out.damage = e.value;
      out.hits += Math.max(1, e.hits || 1);
    } else if (e.op === 'block') out.block += e.value;
    else if (e.op === 'applyStatus') out[e.to === 'self' ? 'buff' : 'debuff'] = true;
  }
  return out;
}
