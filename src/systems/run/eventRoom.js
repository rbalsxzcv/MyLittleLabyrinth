// 이벤트 방 흐름 (순수 · 시드, 6단계): 선택지 고르기 → (덱 카드 고르기) → (보상 화면) → 맵
// room = { nodeId, type:'event', event: 이벤트 id, chosen: 고른 선택지 id | undefined, picks:['upgrade'|'remove'…], eventRewards:[…] }
import { createRng, deriveSeed } from '../rng.js';
import { applyOutcomes, canChoose, resolvePick } from './outcomes.js';

/** 이벤트 방의 이벤트 정의 (없으면 null) */
export const eventOf = (run, data) => (run.room?.type === 'event' ? data.events.get(run.room.event) || null : null);

/** 선택지 고르기 → 결과 적용 (이미 골랐거나 못 고르면 그대로) */
export function chooseEvent(run, data, choiceId) {
  const ev = eventOf(run, data);
  const choice = ev?.choices.find((c) => c.id === choiceId);
  if (!choice || run.room.chosen || !canChoose(run, choice)) return run;
  const rng = createRng(deriveSeed(run.seed, run.room.nodeId, 'event', choiceId));
  const r = applyOutcomes(run, data, choice.outcomes, rng);
  return { ...r.run, room: { ...run.room, chosen: choiceId, picks: r.picks, eventRewards: r.rewards } };
}

/** 지금 골라야 하는 일 ('upgrade' | 'remove' | null) */
export const pendingPick = (run) => run.room?.picks?.[0] ?? null;

/** 골라야 하는 일 처리 (index = 덱 자리, null = 건너뜀) */
export function finishPick(run, data, index) {
  const kind = pendingPick(run);
  if (!kind) return run;
  const next = index === null ? run : resolvePick(run, data, kind, index);
  return { ...next, room: { ...next.room, picks: run.room.picks.slice(1) } };
}

/** 이벤트 끝: 보상이 있으면 room.rewards로 (→ 보상 화면), 없으면 방을 나감 */
export function finishEvent(run) {
  if (!run.room) return run;
  const rewards = run.room.eventRewards || [];
  if (rewards.length) return { ...run, room: { ...run.room, picks: [], rewards } };
  return { ...run, room: null };
}
