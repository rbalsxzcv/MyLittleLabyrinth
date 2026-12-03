// 전투 로직 (순수 · 시드 난수 · Phaser 없음). 상태만 바꾸고 '이벤트' 목록을 돌려줌 → 씬이 그걸 보고 연출 (기획서 7장)
//
//   const b = createBattle({ data, deck: ['guard', …], enemies: ['enemy_skeleton_swordsman'], seed, loadout: {left, right} })
//   b.start()            → 이벤트 (첫 턴: 의도 · 에너지 · 뽑기)
//   b.play(uid, target)  → 이벤트 (카드 사용)
//   b.endTurn()          → 이벤트 (손패 버림 → 적 행동 → 다음 내 턴)
//
// 무기 (3단계): 장착 무기 태그에 없는 태그 카드는 '봉인' — 손패에 들어와도 못 쓰고 턴 끝에 다른 손패와 같이 버려짐 (기획서 3-3)
//
// 이벤트: turn{side,turn} · energy{value,max} · draw{uids} · shuffle{count} · play{uid,cardId,target,cost,hand} · discard{uids}
//         damage{target,amount,blocked,hp,block} · block{target,amount,total} · blockReset{target} · intent{enemy,intent}
//         enemyAction{enemy,action} · death{target} · end{result:'win'|'lose'}
//         play.hand = 움직일 손 'left'|'right'|'both'|null (src/systems/loadout.js handFor)
import { createRng } from '../rng.js';
import { createPiles, drawCards, takeFromHand, discardHand } from './deck.js';
import { resolveCard, needsTarget, intentOf } from './cards.js';
import { applyEffects } from '../effects/index.js';
import { activeTags, emptyLoadout, handFor, isSealed } from '../loadout.js';

/**
 * @param {object} o
 * @param {{cards:Map, weapons:Map, enemies:Map, balance:object}} o.data  (src/systems/data.js 결과)
 * @param {Array<string|{id:string, upgraded?:boolean}>} o.deck
 * @param {string[]} o.enemies 적 정의 id (최대 3)
 * @param {number} o.seed
 * @param {{hp?:number, maxHp?:number}} [o.player] 런에서 이어지는 체력 (없으면 balance 최대)
 * @param {{left:string|null, right:string|null}} [o.loadout] 장착 무기 (없으면 빈 손 → 태그 카드는 전부 봉인)
 */
export function createBattle({ data, deck, enemies, seed, player = {}, loadout = emptyLoadout() }) {
  const B = data.balance.player;
  const rng = createRng(seed);
  const cards = {};
  deck.forEach((c, i) => {
    const entry = typeof c === 'string' ? { id: c, upgraded: false } : { id: c.id, upgraded: !!c.upgraded };
    if (!data.cards.has(entry.id)) throw new Error(`unknown card: ${entry.id}`);
    cards[`c${i + 1}`] = { uid: `c${i + 1}`, ...entry };
  });
  const maxHp = player.maxHp ?? B.maxHp;
  const tags = activeTags(loadout, data.weapons);
  const state = {
    seed,
    loadout: { ...emptyLoadout(), ...loadout },
    tags: [...tags],
    turn: 0,
    phase: 'init', // init → player ⇄ enemy → won | lost
    player: { id: 'player', side: 'player', hp: Math.min(player.hp ?? maxHp, maxHp), maxHp, block: 0, energy: 0, maxEnergy: B.energy },
    enemies: enemies.map((defId, i) => {
      const def = data.enemies.get(defId);
      if (!def) throw new Error(`unknown enemy: ${defId}`);
      return { id: `e${i}`, defId, side: 'enemy', hp: def.hp, maxHp: def.hp, block: 0, step: 0, intent: def.pattern[0] };
    }),
    cards,
    piles: createPiles(Object.keys(cards), rng),
    result: null,
  };
  let events = [];
  const emit = (ev) => events.push(ev);
  const flush = () => {
    const out = events;
    events = [];
    return out;
  };

  const unitOf = (id) => (id === 'player' ? state.player : state.enemies.find((e) => e.id === id));
  const living = () => state.enemies.filter((e) => e.hp > 0);
  const cardOf = (uid) => {
    const c = state.cards[uid];
    return c ? resolveCard(data.cards.get(c.id), c.upgraded) : null;
  };
  const enemyAction = (e) => data.enemies.get(e.defId).actions[e.intent];

  function checkEnd() {
    if (state.result) return true;
    if (state.player.hp <= 0) state.result = 'lose';
    else if (!living().length) state.result = 'win';
    if (state.result) {
      state.phase = state.result === 'win' ? 'won' : 'lost';
      emit({ type: 'end', result: state.result });
    }
    return !!state.result;
  }

  // 효과 함수가 쓰는 도구 (src/systems/effects/*.js)
  const effectCtx = {
    rng,
    isOver: () => !!state.result,
    dealDamage(src, tgt, value) {
      const v = Math.max(0, Math.floor(value));
      const blocked = Math.min(tgt.block, v);
      tgt.block -= blocked;
      const amount = v - blocked;
      tgt.hp = Math.max(0, tgt.hp - amount);
      emit({ type: 'damage', source: src.id, target: tgt.id, amount, blocked, hp: tgt.hp, block: tgt.block });
      if (tgt.hp <= 0) {
        emit({ type: 'death', target: tgt.id });
        checkEnd();
      }
    },
    gainBlock(unit, value) {
      const v = Math.max(0, Math.floor(value));
      unit.block += v;
      emit({ type: 'block', target: unit.id, amount: v, total: unit.block });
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

  function resetBlock(unit) {
    if (unit.block > 0) {
      unit.block = 0;
      emit({ type: 'blockReset', target: unit.id });
    }
  }

  function startPlayerTurn() {
    state.turn += 1;
    state.phase = 'player';
    emit({ type: 'turn', side: 'player', turn: state.turn });
    resetBlock(state.player); // 방어도는 내 다음 턴 시작 시 사라짐 (기획서 3-5)
    state.player.energy = state.player.maxEnergy;
    emit({ type: 'energy', value: state.player.energy, max: state.player.maxEnergy });
    effectCtx.drawCards(B.handSize);
  }

  function runEnemyTurn() {
    state.phase = 'enemy';
    emit({ type: 'turn', side: 'enemy', turn: state.turn });
    for (const e of living()) {
      resetBlock(e);
      emit({ type: 'enemyAction', enemy: e.id, action: e.intent });
      applyEffects(effectCtx, enemyAction(e).effects, e, state.player);
      if (checkEnd()) return;
    }
    for (const e of living()) {
      const def = data.enemies.get(e.defId);
      e.step = (e.step + 1) % def.pattern.length;
      e.intent = def.pattern[e.step];
      emit({ type: 'intent', enemy: e.id, intent: intentOf(enemyAction(e)) });
    }
  }

  const api = {
    state,
    cardOf,
    needsTarget: (uid) => needsTarget(cardOf(uid)),
    isSealed: (uid) => isSealed(cardOf(uid), tags),
    intentOf: (enemyId) => {
      const e = unitOf(enemyId);
      return e && e.hp > 0 ? intentOf(enemyAction(e)) : null;
    },
    livingEnemies: () => living().map((e) => e.id),

    start() {
      if (state.phase !== 'init') return [];
      for (const e of state.enemies) emit({ type: 'intent', enemy: e.id, intent: intentOf(enemyAction(e)) });
      startPlayerTurn();
      return flush();
    },

    /** @returns {{ok:true} | {ok:false, reason:'phase'|'notInHand'|'sealed'|'energy'|'target'}} */
    canPlay(uid, target) {
      if (state.phase !== 'player') return { ok: false, reason: 'phase' };
      if (!state.piles.hand.includes(uid)) return { ok: false, reason: 'notInHand' };
      const card = cardOf(uid);
      if (isSealed(card, tags)) return { ok: false, reason: 'sealed' };
      if (card.cost > state.player.energy) return { ok: false, reason: 'energy' };
      if (target !== undefined && needsTarget(card) && !living().some((e) => e.id === target)) return { ok: false, reason: 'target' };
      return { ok: true };
    },

    /** 카드 사용. 대상이 필요한 카드는 target(적 id) 필수. 쓸 수 없으면 빈 목록 */
    play(uid, target = null) {
      const card = cardOf(uid);
      if (!card || (needsTarget(card) && !target) || !api.canPlay(uid, target ?? undefined).ok) return [];
      const tgt = needsTarget(card) ? unitOf(target) : null;
      state.player.energy -= card.cost;
      // 쓰는 동안은 어느 더미에도 없음 → 효과로 뽑기 · 섞기를 해도 이 카드는 안 섞임. 끝나면 버린 더미로
      takeFromHand(state.piles, uid);
      emit({ type: 'play', uid, cardId: card.id, target: tgt?.id ?? null, cost: card.cost, hand: handFor(card, state.loadout, data.weapons) });
      emit({ type: 'energy', value: state.player.energy, max: state.player.maxEnergy });
      applyEffects(effectCtx, card.effects, state.player, tgt);
      state.piles.discard.push(uid);
      emit({ type: 'discard', uids: [uid] });
      checkEnd();
      return flush();
    },

    endTurn() {
      if (state.phase !== 'player') return [];
      const gone = discardHand(state.piles);
      if (gone.length) emit({ type: 'discard', uids: gone });
      runEnemyTurn();
      if (!state.result) {
        if (state.turn >= data.balance.battle.maxTurns) {
          state.result = 'lose';
          state.phase = 'lost';
          emit({ type: 'end', result: 'lose' });
        } else startPlayerTurn();
      }
      return flush();
    },
  };
  return api;
}
