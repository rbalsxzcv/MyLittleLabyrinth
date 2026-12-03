// 전투 도구 (순수): 효과 함수(src/systems/effects) · 상태 · 무기 고유 효과가 쓰는 '피해 · 방어도 · 상태 · 뽑기 · 에너지'
// battle.js가 만들어 넘김. 상태만 바꾸고 이벤트를 남김 (emit)
import { drawCards } from './deck.js';
import { attackDamage, changeStatus } from '../statuses.js';

/**
 * @param {object} o
 * @param {object} o.state 전투 상태 · o.data 게임 데이터 · o.rng · o.emit(ev) · o.hooks (passives.js createHooks)
 * @param {()=>boolean} o.checkEnd 끝났는지 확인 (승패 이벤트도 남김)
 * @param {(unit)=>void} o.onStatus 상태가 바뀐 뒤 (적 예고 다시 계산)
 */
export function createCombat({ state, data, rng, emit, hooks, checkEnd, onStatus }) {
  const B = data.balance.player;
  const pct = data.balance.status;

  /** 체력 깎기 (방어도 계산이 끝난 값). source = 때린 유닛 id 또는 'bleed' 같은 원인 */
  function hit(source, tgt, value, pierce, kind) {
    const v = Math.max(0, Math.floor(value));
    const blocked = pierce ? 0 : Math.min(tgt.block, v);
    tgt.block -= blocked;
    const amount = v - blocked;
    tgt.hp = Math.max(0, tgt.hp - amount);
    emit({ type: 'damage', source, target: tgt.id, amount, blocked, hp: tgt.hp, block: tgt.block, ...(kind ? { kind } : {}) });
    if (tgt.hp <= 0) {
      emit({ type: 'death', target: tgt.id });
      if (!checkEnd() && tgt.side === 'enemy') hooks.run('kill', { unit: tgt }); // 사냥꾼의 증표 등
    }
  }

  const ctx = {
    rng,
    isOver: () => !!state.result,

    /** 공격 피해 (카드 · 적 행동): 힘 · 약화 · 취약 + 플레이어 카드면 무기 보너스 · 방어도 무시 */
    attack(src, tgt, base, card = null) {
      if (!tgt || tgt.hp <= 0) return;
      const mine = src.side === 'player' && card;
      const bonus = mine ? hooks.sum('damageBonus', { src, tgt, card }) : 0;
      const pierce = mine ? hooks.any('pierce', { card }) : false;
      hit(src.id, tgt, attackDamage(base, src, tgt, pct, bonus), pierce);
      hooks.run('attacked', { src, tgt }); // 가시 갑옷 등
    },

    /** 방어도로 못 막는 체력 감소 (출혈 등) */
    loseHp(unit, n, kind) {
      if (unit.hp > 0 && n > 0) hit(kind, unit, n, true, kind);
    },

    gainBlock(unit, value, card = null) {
      const bonus = hooks.sum('blockBonus', { unit, card });
      const v = Math.max(0, Math.floor(value + bonus));
      unit.block += v;
      emit({ type: 'block', target: unit.id, amount: v, total: unit.block });
    },

    resetBlock(unit) {
      if (unit.block > 0) {
        unit.block = 0;
        emit({ type: 'blockReset', target: unit.id });
      }
    },

    /** 상태 수치 더하기/빼기 (모르는 상태 · 0은 무시) */
    addStatus(unit, id, delta) {
      if (!delta || !data.statuses.has(id) || unit.hp <= 0) return;
      const value = changeStatus(unit, id, delta);
      emit({ type: 'status', target: unit.id, status: id, value, delta });
      onStatus(unit);
    },

    drawCards(n) {
      const r = drawCards(state.piles, n, rng, B.handMax);
      if (r.shuffled) emit({ type: 'shuffle', count: state.piles.draw.length + r.drawn.length });
      if (r.drawn.length) emit({ type: 'draw', uids: r.drawn });
    },

    gainEnergy(n) {
      state.player.energy += n;
      emit({ type: 'energy', value: state.player.energy, max: state.player.maxEnergy });
    },
  };
  return ctx;
}
