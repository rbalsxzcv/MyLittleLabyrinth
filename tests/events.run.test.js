// 이벤트 결과 처리기 (src/systems/run/outcomes.js) · 이벤트 방 흐름 (eventRoom.js)
import { describe, it, expect } from './lib/runner.js';
import { loadJson } from './lib/load.js';
import { loadGameData } from './lib/gameData.js';
import { createRng } from '../src/systems/rng.js';
import { createRun, enterNode } from '../src/systems/run/run.js';
import { OUTCOMES, applyOutcomes, canChoose, resolvePick } from '../src/systems/run/outcomes.js';
import { chooseEvent, pendingPick, finishPick, finishEvent, eventOf } from '../src/systems/run/eventRoom.js';
import { pickEvent } from '../src/systems/run/rooms.js';

const data = await loadGameData();
const ko = await loadJson('i18n/ko.json');
const base = () => createRun({ data, starterId: 'swordsman', seed: 12 });

/** 첫 칸을 이벤트 방(그 이벤트)으로 바꿔 들어간 런 */
function eventRun(eventId, over = {}) {
  const run = { ...base(), ...over };
  const id = run.map.starts[0];
  const r = enterNode({ ...run, map: { ...run.map, nodes: { ...run.map.nodes, [id]: { ...run.map.nodes[id], type: 'event' } } } }, data, id);
  return { ...r, room: { ...r.room, event: eventId } };
}

describe('outcomes — 이벤트 결과', () => {
  it('골드 · 회복 · 체력 잃기(1 아래로 안 감) · 최대 체력', () => {
    const run = { ...base(), hp: 20 };
    const r = applyOutcomes(run, data, [{ op: 'gold', value: -500 }, { op: 'heal', pct: 10 }, { op: 'loseHp', value: 99 }, { op: 'maxHp', value: 5 }], createRng(1)).run;
    expect([r.gold, r.hp, r.maxHp]).toEqual([0, 6, 75]); // 20 + 7 → 1 → +5
    const down = applyOutcomes({ ...run, hp: 70 }, data, [{ op: 'maxHp', value: -10 }], createRng(1)).run;
    expect([down.maxHp, down.hp]).toEqual([60, 60]);
  });

  it('고르기(강화 · 제거)는 picks로, 보상(카드 · 장신구 · 무기)은 rewards로', () => {
    const r = applyOutcomes(base(), data, [{ op: 'upgradeCard' }, { op: 'removeCard' }, { op: 'cardReward' }, { op: 'accessory' }, { op: 'weapon' }], createRng(3));
    expect(r.picks).toEqual(['upgrade', 'remove']);
    expect(r.rewards.map((x) => x.kind)).toEqual(['cards', 'accessory', 'weapon']);
    expect(r.rewards.every((x) => x.taken === false)).toBeTruthy();
  });

  it('resolvePick: 강화할 수 없는 카드 · 마지막 한 장 제거는 거절', () => {
    const run = base();
    const i = run.deck.findIndex((c) => data.cards.get(c.id).upgraded);
    expect(resolvePick(run, data, 'upgrade', i).deck[i].upgraded).toBeTruthy();
    expect(resolvePick({ ...run, deck: [run.deck[0]] }, data, 'remove', 0).deck.length).toBe(1);
  });

  it('처리기 목록 = vocab outcomes', () => {
    expect(Object.keys(OUTCOMES).sort()).toEqual(Object.keys(data.vocab.outcomes).sort());
  });
});

describe('eventRoom — 이벤트 흐름', () => {
  it('require.gold가 모자라면 못 고름', () => {
    const ev = data.events.get('wandering_smith');
    const pay = ev.choices.find((c) => c.id === 'pay');
    expect(canChoose({ gold: 0 }, pay)).toBeFalsy();
    const run = eventRun('wandering_smith', { gold: 0 });
    expect(chooseEvent(run, data, 'pay')).toBe(run);
  });

  it('고름 → 결과 적용 → 강화 고르기 → 끝 (보상 없으면 방을 나감)', () => {
    let run = eventRun('wandering_smith', { gold: 100 });
    run = chooseEvent(run, data, 'pay');
    expect([run.gold, run.room.chosen, pendingPick(run)]).toEqual([65, 'pay', 'upgrade']);
    expect(chooseEvent(run, data, 'borrow')).toBe(run); // 한 번만
    const i = run.deck.findIndex((c) => data.cards.get(c.id).upgraded);
    run = finishPick(run, data, i);
    expect([run.deck[i].upgraded, pendingPick(run)]).toEqual([true, null]);
    expect(finishEvent(run).room).toBe(null);
  });

  it('보상이 있는 선택지 → finishEvent가 room.rewards로 (보상 화면)', () => {
    let run = chooseEvent(eventRun('rusted_armory'), data, 'dig');
    expect(run.hp).toBe(60);
    run = finishEvent(run);
    expect([run.room.rewards.length, run.room.rewards[0].kind]).toEqual([1, 'weapon']);
  });

  it('고르기 건너뛰기 (null)', () => {
    const run = chooseEvent(eventRun('whispering_mirror'), data, 'shatter');
    const skipped = finishPick(run, data, null);
    expect([skipped.deck.length, pendingPick(skipped)]).toEqual([run.deck.length, null]);
  });

  it('이벤트 방: 안 본 이벤트 먼저, 본 이벤트는 seenEvents에', () => {
    const all = [...data.events.keys()];
    expect(pickEvent(createRng(1), data.events, all.slice(1))).toBe(all[0]);
    expect(all.includes(pickEvent(createRng(1), data.events, all))).toBeTruthy();
    const run = base();
    const id = run.map.starts[0];
    const r = enterNode({ ...run, map: { ...run.map, nodes: { ...run.map.nodes, [id]: { ...run.map.nodes[id], type: 'event' } } } }, data, id);
    expect(r.seenEvents).toEqual([r.room.event]);
    expect(eventOf(r, data).id).toBe(r.room.event);
  });

  it('이벤트 문구: 제목 · 본문 · 선택지마다, outcome.<op>마다', () => {
    const missing = [];
    for (const [id, ev] of data.events) {
      for (const k of [`event.${id}.title`, `event.${id}.body`, ...ev.choices.map((c) => `event.${id}.choice.${c.id}`)]) if (!(k in ko)) missing.push(k);
    }
    for (const op of Object.keys(OUTCOMES)) if (!(`outcome.${op}` in ko)) missing.push(`outcome.${op}`);
    expect(missing).toEqual([]);
  });
});
