// 카드 · 적 행동 효과 처리기: effects 배열의 op마다 함수 하나 (기획서 3-3 — 카드마다 함수를 만들지 않음)
// 새 효과 = 이 폴더에 <op>.js 한 파일 + 아래 EFFECTS에 한 줄 + 테스트 (4단계에서 vocab · 상태 이상 추가)
// 효과 함수: apply(ctx, eff, src, tgt) — ctx = 전투가 넘기는 도구 (battle.js effectCtx), src = 쓰는 쪽, tgt = 대상 (없으면 null)
import { damage } from './damage.js';
import { block } from './block.js';
import { draw } from './draw.js';
import { gainEnergy } from './gainEnergy.js';

export const EFFECTS = {
  damage,
  block,
  draw,
  gainEnergy,
};

/** 효과 목록을 차례로 실행 (대상이 쓰러지면 그 대상에게 가는 나머지 효과는 건너뜀) */
export function applyEffects(ctx, effects, src, tgt) {
  for (const eff of effects || []) {
    const fn = EFFECTS[eff.op];
    if (!fn) throw new Error(`unknown effect op: ${eff.op}`);
    if (ctx.isOver()) return;
    fn(ctx, eff, src, tgt);
  }
}
