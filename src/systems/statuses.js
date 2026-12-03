// 상태 이상 · 강화 · 자원 (순수, 기획서 3-5): 유닛마다 statuses = { 상태 id: 수치 }
// 데이터(data/statuses.json)는 id · 종류(buff · debuff · resource) · 줄어드는 때(decay) · 아이콘 · 색, 동작은 여기 STATUS_RULES
//   decay: none = 전투 내내 / turnStart = 자기 턴 시작 효과 뒤 1 감소 / turnEnd = 자기 턴 끝에 1 감소
// 새 상태 = statuses.json 한 줄 + 여기 한 줄(동작 없으면 {}) + ko.json status.<id>.name/desc + 테스트
// 수치(취약 · 약화 %)는 data/balance.json status

/**
 * 동작: turnStart(unit, n, ctx) = 자기 턴 시작에 (ctx = 전투 도구: loseHp · gainBlock · addStatus)
 * 피해 보정은 attackDamage가 id로 직접 봄 (strength · weak · vulnerable)
 */
export const STATUS_RULES = {
  strength: {},
  sharpen: {}, // 다음 공격 카드 피해 +n (그 카드를 쓰고 나면 사라짐 — battle.js play)
  vulnerable: {},
  weak: {},
  bullet: {},
  mana: {},
  bleed: { turnStart: (unit, n, ctx) => ctx.loseHp(unit, n, 'bleed') },
  plating: { turnStart: (unit, n, ctx) => ctx.gainBlock(unit, n, null) },
  ammo_belt: { turnStart: (unit, n, ctx) => ctx.addStatus(unit, 'bullet', n) },
  mana_well: { turnStart: (unit, n, ctx) => ctx.addStatus(unit, 'mana', n) },
};

export const stacksOf = (unit, id) => unit?.statuses?.[id] || 0;

/**
 * 공격 피해 = (기본 + 보너스 + 힘 + 예리함) × (약화면 1 − weakPct%) × (대상이 취약이면 1 + vulnerablePct%), 내림, 0 이상
 * @param {{vulnerablePct:number, weakPct:number}} pct balance.status
 */
export function attackDamage(base, src, tgt, pct, bonus = 0) {
  let v = base + bonus + stacksOf(src, 'strength') + stacksOf(src, 'sharpen');
  if (stacksOf(src, 'weak') > 0) v *= (100 - pct.weakPct) / 100;
  if (stacksOf(tgt, 'vulnerable') > 0) v *= (100 + pct.vulnerablePct) / 100;
  return Math.max(0, Math.floor(v));
}

/** 수치 더하기 (0 이하가 되면 지움) → 새 수치 */
export function changeStatus(unit, id, delta) {
  const next = Math.max(0, stacksOf(unit, id) + delta);
  if (next > 0) unit.statuses[id] = next;
  else delete unit.statuses[id];
  return next;
}

/**
 * 자기 턴 시작: 데이터 순서대로 동작(출혈 · 철갑 · 생성) → decay turnStart인 것 1 감소
 * @param {Map<string,{decay:string}>} defs data.statuses
 */
export function statusTurnStart(unit, defs, ctx) {
  for (const [id, def] of defs) {
    const n = stacksOf(unit, id);
    if (!n || unit.hp <= 0) continue;
    STATUS_RULES[id]?.turnStart?.(unit, n, ctx);
    if (def.decay === 'turnStart' && unit.hp > 0) ctx.addStatus(unit, id, -1);
  }
}

/** 자기 턴 끝: decay turnEnd인 것 1 감소 */
export function statusTurnEnd(unit, defs, ctx) {
  for (const [id, def] of defs) {
    if (def.decay === 'turnEnd' && stacksOf(unit, id) > 0) ctx.addStatus(unit, id, -1);
  }
}
