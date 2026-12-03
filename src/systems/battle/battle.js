// 전투 로직 (순수 · 시드 난수 · Phaser 없음). 상태만 바꾸고 '이벤트' 목록을 돌려줌 → 씬이 그걸 보고 연출 (기획서 7장)
//
//   const b = createBattle({ data, deck: ['guard', …], enemies: ['enemy_skeleton_swordsman'], seed, loadout: {left, right} })
//   b.start()            → 이벤트 (전투 시작 효과 · 첫 턴: 의도 · 에너지 · 뽑기)
//   b.play(uid, target)  → 이벤트 (카드 사용)
//   b.endTurn()          → 이벤트 (손패 버림 → 내 상태 줄어듦 → 적 행동 → 다음 내 턴)
//
// 무기 (3단계): 장착 무기 태그에 없는 태그 카드는 '봉인' — 손패에 들어와도 못 쓰고 턴 끝에 다른 손패와 같이 버려짐 (기획서 3-3)
// 상태 · 자원 · 파워 (4단계): 유닛마다 statuses {id: 수치} (src/systems/statuses.js). 카드 spend {status, value} = 자원 소모(부족하면 못 씀)
//   파워 카드는 쓰면 버린 더미 대신 piles.powers로 (이번 전투에서 다시 안 나옴, 효과는 상태로 남음)
//   무기 · 장신구 고유 효과는 후크 (src/systems/passives.js). 장신구가 카드 비용을 0으로 만들거나(free) 봉인을 풀(unseal) 수 있음
//   → cardOf(uid).cost = 지금 실제 비용 (baseCost = 카드 원래 비용)
//
// 이벤트: turn{side,turn} · energy{value,max} · draw{uids} · shuffle{count} · play{uid,cardId,target,cost,hand} · discard{uids} · power{uid}
//         damage{source,target,amount,blocked,hp,block,kind?} · block{target,amount,total} · blockReset{target} · status{target,status,value,delta}
//         intent{enemy,intent} · enemyAction{enemy,action,intent} · passive{source:'weapon'|'accessory', id, hand?} · death{target} · end{result:'win'|'lose'}
//   play.hand = 움직일 손 'left'|'right'|'both'|null (loadout.js handFor) · damage.kind = 'bleed' 등 (공격이 아닌 피해)
import { createRng } from '../rng.js';
import { createPiles, takeFromHand, discardHand } from './deck.js';
import { resolveCard, needsTarget, intentOf } from './cards.js';
import { createCombat } from './combat.js';
import { applyEffects } from '../effects/index.js';
import { activeTags, emptyLoadout, handFor, isSealed, equippedWithHands } from '../loadout.js';
import { attackDamage, stacksOf, statusTurnStart, statusTurnEnd } from '../statuses.js';
import { createHooks, attachPassives } from '../passives.js';

/**
 * @param {object} o
 * @param {{cards:Map, weapons:Map, statuses:Map, enemies:Map, balance:object}} o.data  (src/systems/data.js 결과)
 * @param {Array<string|{id:string, upgraded?:boolean}>} o.deck
 * @param {string[]} o.enemies 적 정의 id (최대 3)
 * @param {number} o.seed
 * @param {{hp?:number, maxHp?:number}} [o.player] 런에서 이어지는 체력 (없으면 balance 최대)
 * @param {{left:string|null, right:string|null}} [o.loadout] 장착 무기 (없으면 빈 손 → 태그 카드는 전부 봉인)
 * @param {string[]} [o.accessories] 장신구 id (모르는 id는 무시)
 */
export function createBattle({ data, deck, enemies, seed, player = {}, loadout = emptyLoadout(), accessories = [] }) {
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
    accessories: accessories.filter((id) => data.accessories?.has(id)),
    turn: 0,
    phase: 'init', // init → player ⇄ enemy → won | lost
    player: { id: 'player', side: 'player', hp: Math.min(player.hp ?? maxHp, maxHp), maxHp, block: 0, energy: 0, maxEnergy: B.energy, statuses: {} },
    enemies: enemies.map((defId, i) => {
      const def = data.enemies.get(defId);
      if (!def) throw new Error(`unknown enemy: ${defId}`);
      return { id: `e${i}`, defId, side: 'enemy', hp: def.hp, maxHp: def.hp, block: 0, step: 0, intent: def.pattern[0], statuses: {}, shown: null };
    }),
    cards,
    piles: { ...createPiles(Object.keys(cards), rng), powers: [] },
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
  let hooks = null;
  /** 카드 정의 + 강화 + 지금 비용 (장신구가 0으로 만들 수 있음) */
  const cardOf = (uid) => {
    const c = state.cards[uid];
    if (!c) return null;
    const card = resolveCard(data.cards.get(c.id), c.upgraded);
    return { ...card, baseCost: card.cost, cost: hooks?.any('free', { card }) ? 0 : card.cost };
  };
  /** 봉인이지만 장신구로 쓸 수 있으면 false */
  const blockedBySeal = (card) => isSealed(card, tags) && !hooks.any('unseal', { card });
  const enemyAction = (e) => data.enemies.get(e.defId).actions[e.intent];
  /** 예고: 기본값 + 힘 · 약화 · 취약 보정 */
  const shownIntent = (e) => {
    const it = intentOf(enemyAction(e));
    if (it.damage > 0) it.damage = attackDamage(it.damage, e, state.player, data.balance.status);
    return it;
  };
  /** 예고가 바뀐 적만 intent 이벤트 (force = 바뀌지 않아도) */
  function refreshIntents(force = false) {
    for (const e of living()) {
      const it = shownIntent(e);
      const key = JSON.stringify(it);
      if (!force && key === e.shown) continue;
      e.shown = key;
      emit({ type: 'intent', enemy: e.id, intent: it });
    }
  }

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

  hooks = createHooks();
  // 내 턴에 상태가 바뀌면 (약화 · 취약 · 힘) 적 예고 수치를 다시 보여 줌
  const ctx = createCombat({ state, data, rng, emit, hooks, checkEnd, onStatus: () => state.phase === 'player' && refreshIntents() });
  const passiveApi = { hooks, player: state.player, addStatus: ctx.addStatus, drawCards: ctx.drawCards, gainEnergy: ctx.gainEnergy, loseHp: ctx.loseHp, isOver: ctx.isOver };
  for (const { weapon, hand } of equippedWithHands(state.loadout, data.weapons)) {
    attachPassives([weapon], passiveApi, () => emit({ type: 'passive', source: 'weapon', id: weapon.id, hand }));
  }
  attachPassives(
    state.accessories.map((id) => data.accessories.get(id)),
    passiveApi,
    (acc) => emit({ type: 'passive', source: 'accessory', id: acc.id }),
  );

  function startPlayerTurn() {
    state.turn += 1;
    state.phase = 'player';
    emit({ type: 'turn', side: 'player', turn: state.turn });
    ctx.resetBlock(state.player); // 방어도는 내 다음 턴 시작 시 사라짐 (기획서 3-5)
    statusTurnStart(state.player, data.statuses, ctx); // 출혈 · 철갑 · 탄띠 · 마력 샘
    if (checkEnd()) return;
    hooks.run('turnStart', state.turn);
    state.player.energy = state.player.maxEnergy;
    emit({ type: 'energy', value: state.player.energy, max: state.player.maxEnergy });
    ctx.drawCards(B.handSize);
    refreshIntents();
  }

  function runEnemyTurn() {
    state.phase = 'enemy';
    emit({ type: 'turn', side: 'enemy', turn: state.turn });
    for (const e of living()) {
      ctx.resetBlock(e);
      statusTurnStart(e, data.statuses, ctx);
      if (checkEnd()) return;
      if (e.hp <= 0) continue; // 출혈로 쓰러짐
      emit({ type: 'enemyAction', enemy: e.id, action: e.intent, intent: shownIntent(e) });
      applyEffects(ctx, enemyAction(e).effects, e, state.player, null);
      if (checkEnd()) return;
      statusTurnEnd(e, data.statuses, ctx);
    }
    for (const e of living()) {
      const def = data.enemies.get(e.defId);
      e.step = (e.step + 1) % def.pattern.length;
      e.intent = def.pattern[e.step];
    }
    refreshIntents(true);
  }

  const api = {
    state,
    cardOf,
    needsTarget: (uid) => needsTarget(cardOf(uid)),
    isSealed: (uid) => isSealed(cardOf(uid), tags),
    intentOf: (enemyId) => {
      const e = unitOf(enemyId);
      return e && e.hp > 0 ? shownIntent(e) : null;
    },
    livingEnemies: () => living().map((e) => e.id),

    start() {
      if (state.phase !== 'init') return [];
      refreshIntents(true);
      hooks.run('battleStart'); // 권총: 탄환 3 등
      startPlayerTurn();
      return flush();
    },

    /** @returns {{ok:true} | {ok:false, reason:'phase'|'notInHand'|'sealed'|'energy'|'resource'|'target', status?:string, need?:number}} */
    canPlay(uid, target) {
      if (state.phase !== 'player') return { ok: false, reason: 'phase' };
      if (!state.piles.hand.includes(uid)) return { ok: false, reason: 'notInHand' };
      const card = cardOf(uid);
      if (blockedBySeal(card)) return { ok: false, reason: 'sealed' };
      if (card.cost > state.player.energy) return { ok: false, reason: 'energy' };
      if (card.spend && stacksOf(state.player, card.spend.status) < card.spend.value) return { ok: false, reason: 'resource', status: card.spend.status, need: card.spend.value };
      if (target !== undefined && needsTarget(card) && !living().some((e) => e.id === target)) return { ok: false, reason: 'target' };
      return { ok: true };
    },

    /** 카드 사용. 대상이 필요한 카드는 target(적 id) 필수. 쓸 수 없으면 빈 목록 */
    play(uid, target = null) {
      const card = cardOf(uid);
      if (!card || (needsTarget(card) && !target) || !api.canPlay(uid, target ?? undefined).ok) return [];
      const tgt = needsTarget(card) ? unitOf(target) : null;
      state.player.energy -= card.cost;
      // 쓰는 동안은 어느 더미에도 없음 → 효과로 뽑기 · 섞기를 해도 이 카드는 안 섞임. 끝나면 버린 더미로 (파워는 powers로)
      takeFromHand(state.piles, uid);
      emit({ type: 'play', uid, cardId: card.id, target: tgt?.id ?? null, cost: card.cost, hand: handFor(card, state.loadout, data.weapons) });
      emit({ type: 'energy', value: state.player.energy, max: state.player.maxEnergy });
      const unsealed = isSealed(card, tags); // 봉인 해제 부적으로 쓰는 중
      const sharp = card.effects.some((e) => e.op === 'damage') ? stacksOf(state.player, 'sharpen') : 0;
      if (card.spend) ctx.addStatus(state.player, card.spend.status, -card.spend.value);
      applyEffects(ctx, card.effects, state.player, tgt, card);
      if (sharp) ctx.addStatus(state.player, 'sharpen', -sharp); // 예리함은 공격 카드 한 장에만
      if (card.type === 'power') {
        state.piles.powers.push(uid);
        emit({ type: 'power', uid });
      } else {
        state.piles.discard.push(uid);
        emit({ type: 'discard', uids: [uid] });
      }
      if (!checkEnd()) hooks.run('cardPlayed', card, { unsealed }); // 단검 · 탄피 목걸이 · 혼합 회로 …
      return flush();
    },

    endTurn() {
      if (state.phase !== 'player') return [];
      const gone = discardHand(state.piles);
      if (gone.length) emit({ type: 'discard', uids: gone });
      statusTurnEnd(state.player, data.statuses, ctx); // 내 취약 · 약화 1 감소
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
