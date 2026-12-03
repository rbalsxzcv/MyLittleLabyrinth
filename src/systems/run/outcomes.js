// 이벤트 결과 처리기 (순수 · 시드, 6단계): data/events.json 선택지의 outcomes[].op를 해석하는 처리기 하나 (카드 효과 처리기와 같은 방식)
// 새 결과 op = 여기 OUTCOMES 한 줄 + data/vocab.json outcomes 항목(칸 규칙) + ko.json outcome.<op> + 테스트
//
// 처리기: (ctx, o) → ctx를 바꿈. ctx = { run, data, rng, picks:[], rewards:[] }
//   picks = 화면에서 덱 카드를 골라야 하는 일 ('upgrade' | 'remove') → resolvePick으로 처리
//   rewards = 보상 화면으로 넘길 항목 (cards · accessory · weapon — rewards.js 모양)
import { runCardChoices, pickAccessory, pickWeapon } from './rewards.js';
import { upgradeCard, removeCard, canUpgrade } from './deckOps.js';

const clampHp = (run, hp) => Math.max(1, Math.min(run.maxHp, hp));

export const OUTCOMES = {
  gold: (ctx, o) => {
    ctx.run = { ...ctx.run, gold: Math.max(0, ctx.run.gold + o.value) };
  },
  heal: (ctx, o) => {
    ctx.run = { ...ctx.run, hp: clampHp(ctx.run, ctx.run.hp + Math.floor((ctx.run.maxHp * o.pct) / 100)) };
  },
  loseHp: (ctx, o) => {
    ctx.run = { ...ctx.run, hp: clampHp(ctx.run, ctx.run.hp - o.value) }; // 이벤트로는 쓰러지지 않음
  },
  maxHp: (ctx, o) => {
    const maxHp = Math.max(1, ctx.run.maxHp + o.value);
    ctx.run = { ...ctx.run, maxHp, hp: Math.max(1, Math.min(maxHp, ctx.run.hp + Math.max(0, o.value))) };
  },
  upgradeCard: (ctx) => {
    if (ctx.run.deck.some((c) => canUpgrade(c, ctx.data.cards))) ctx.picks.push('upgrade');
  },
  removeCard: (ctx) => {
    if (ctx.run.deck.length > 1) ctx.picks.push('remove');
  },
  cardReward: (ctx) => {
    ctx.rewards.push({ kind: 'cards', choices: runCardChoices(ctx.rng, ctx.run, ctx.data, 'battle') });
  },
  accessory: (ctx) => {
    const id = pickAccessory(ctx.rng, ctx.data.accessories, ctx.run.accessories, ctx.data.balance.reward.accessoryRarity);
    if (id) ctx.rewards.push({ kind: 'accessory', id });
  },
  weapon: (ctx) => {
    const id = pickWeapon(ctx.rng, ctx.data.weapons, ctx.run.weapons);
    if (id) ctx.rewards.push({ kind: 'weapon', id });
  },
};

/** 선택지를 고를 수 있는지 (require: {gold}) */
export const canChoose = (run, choice) => !choice.require?.gold || run.gold >= choice.require.gold;

/** outcomes 차례로 → { run, picks, rewards } */
export function applyOutcomes(run, data, outcomes, rng) {
  const ctx = { run, data, rng, picks: [], rewards: [] };
  for (const o of outcomes || []) OUTCOMES[o.op]?.(ctx, o);
  return { run: ctx.run, picks: ctx.picks, rewards: ctx.rewards.map((r) => ({ ...r, taken: false })) };
}

/** 골라야 하는 일 하나 처리 ('upgrade' | 'remove', 덱 자리) → 새 런 (못 하면 그대로) */
export function resolvePick(run, data, kind, index) {
  if (kind === 'upgrade') return canUpgrade(run.deck[index], data.cards) ? { ...run, deck: upgradeCard(run.deck, index, data.cards) } : run;
  if (kind === 'remove') return run.deck[index] && run.deck.length > 1 ? { ...run, deck: removeCard(run.deck, index) } : run;
  return run;
}
