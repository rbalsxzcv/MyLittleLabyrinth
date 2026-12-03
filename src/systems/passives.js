// 전투 후크 + 고유 효과 (순수, 기획서 3-2 무기 · 3-4 장신구 — 둘 다 같은 kind 목록과 후크를 씀)
//
// 후크 (전투가 부름):
//   battleStart() · turnStart(turn) (내 턴, 뽑기 전) · cardPlayed(card, {unsealed}) (효과가 끝난 뒤)
//   attacked({src, tgt}) (공격 한 타 뒤) · kill({unit}) (적이 쓰러짐, 전투가 안 끝났을 때)
//   damageBonus({src, tgt, card}) → 더할 피해 · blockBonus({unit, card}) → 더할 방어도 · pierce({card}) → 방어도 무시
//   free({card}) → 비용 0 · unseal({card}) → 봉인 카드를 쓸 수 있음  (이 둘은 상태를 바꾸지 않는 '묻기'만)
// 고유 효과 = passives[{kind, …}] → PASSIVES[kind](p, api)가 후크를 등록. 칸 규칙은 data/vocab.json passives

export function createHooks() {
  const map = new Map();
  const list = (name) => map.get(name) || [];
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(fn);
    },
    run(name, ...args) {
      for (const fn of list(name)) fn(...args);
    },
    sum(name, ...args) {
      return list(name).reduce((s, fn) => s + (fn(...args) || 0), 0);
    },
    any(name, ...args) {
      return list(name).some((fn) => fn(...args));
    },
  };
}

/** 이번 턴에 쓴 카드 태그 모음 (턴 시작에 비움) */
function turnTags(hooks) {
  const set = new Set();
  hooks.on('turnStart', () => set.clear());
  return set;
}

/**
 * kind → 등록 함수 (p = passives 항목, api = 전투가 넘기는 도구)
 * api: { hooks, player, addStatus(unit, id, n), drawCards(n), gainEnergy(n), loseHp(unit, n, kind), isOver(), notify() — 발동(아이콘 · 손 반짝) }
 */
export const PASSIVES = {
  tagDamage: (p, { hooks }) => hooks.on('damageBonus', ({ card }) => (card?.tag === p.tag ? p.value : 0)),
  pierce: (p, { hooks }) => hooks.on('pierce', ({ card }) => card?.tag === p.tag),
  blockBonus: (p, { hooks, player }) => hooks.on('blockBonus', ({ unit, card }) => (card && unit === player ? p.value : 0)),
  startStatus: (p, { hooks, player, addStatus, notify }) =>
    hooks.on('battleStart', () => {
      notify();
      addStatus(player, p.status, p.value);
    }),
  turnStatus: (p, { hooks, player, addStatus, notify }) =>
    hooks.on('turnStart', () => {
      notify();
      addStatus(player, p.status, p.value);
    }),
  zeroCostDraw: (p, { hooks, drawCards, notify }) => {
    let used = false;
    hooks.on('turnStart', () => {
      used = false;
    });
    hooks.on('cardPlayed', (card) => {
      if (used || card.cost !== 0) return;
      used = true;
      notify();
      drawCards(p.value);
    });
  },

  // ── 장신구 (5단계) ──
  /** 그 태그 카드를 every번 쓸 때마다 다음 그 태그 카드 비용 0 (공짜로 쓴 카드는 세지 않음, 턴을 넘어 이어짐) */
  tagFree: (p, { hooks, notify }) => {
    let count = 0;
    let armed = false;
    hooks.on('free', ({ card }) => armed && card?.tag === p.tag);
    hooks.on('cardPlayed', (card) => {
      if (card.tag !== p.tag) return;
      if (armed) {
        armed = false;
        return;
      }
      count += 1;
      if (count >= p.every) {
        count = 0;
        armed = true;
        notify();
      }
    });
  },
  /** 한 턴에 tag · tag2 카드를 모두 쓰면 예리함 value (다음 공격 카드 피해 +), 턴마다 한 번 */
  tagCombo: (p, { hooks, player, addStatus, notify }) => {
    const seen = turnTags(hooks);
    let done = false;
    hooks.on('turnStart', () => {
      done = false;
    });
    hooks.on('cardPlayed', (card) => {
      if (card.tag) seen.add(card.tag);
      if (done || !seen.has(p.tag) || !seen.has(p.tag2)) return;
      done = true;
      notify();
      addStatus(player, 'sharpen', p.value);
    });
  },
  /** 한 턴에 서로 다른 태그 카드 count종류 → 에너지 value, 턴마다 한 번 */
  tagVariety: (p, { hooks, gainEnergy, notify }) => {
    const seen = turnTags(hooks);
    let done = false;
    hooks.on('turnStart', () => {
      done = false;
    });
    hooks.on('cardPlayed', (card) => {
      if (card.tag) seen.add(card.tag);
      if (done || seen.size < p.count) return;
      done = true;
      notify();
      gainEnergy(p.value);
    });
  },
  /** 전투마다 한 번, 봉인 카드를 공용 카드처럼 씀 */
  unsealOnce: (p, { hooks, notify }) => {
    let used = false;
    hooks.on('unseal', () => !used);
    hooks.on('cardPlayed', (card, info) => {
      if (!info?.unsealed || used) return;
      used = true;
      notify();
    });
  },
  /** 공격받을 때마다 공격한 적에게 value (방어도 무시) */
  thorns: (p, { hooks, player, loseHp, isOver, notify }) =>
    hooks.on('attacked', ({ src, tgt }) => {
      if (tgt !== player || src.side !== 'enemy' || src.hp <= 0 || isOver()) return;
      notify();
      loseHp(src, p.value, 'thorns');
    }),
  /** 첫 턴에 카드 value장 더 */
  firstTurnDraw: (p, { hooks, drawCards, notify }) =>
    hooks.on('turnStart', (turn) => {
      if (turn !== 1) return;
      notify();
      drawCards(p.value);
    }),
  /** 적을 쓰러뜨릴 때마다 에너지 value (마지막 적이면 전투가 끝나서 없음) */
  killEnergy: (p, { hooks, gainEnergy, notify }) =>
    hooks.on('kill', () => {
      notify();
      gainEnergy(p.value);
    }),
};

/**
 * 고유 효과를 후크에 붙임 (무기 · 장신구 공용)
 * @param {{passives:object[]}[]} owners 무기 · 장신구 정의
 * @param {object} api 위 PASSIVES 설명의 도구 (notify 제외)
 * @param {(owner:object)=>void} onNotify 발동 이벤트를 남기는 함수
 */
export function attachPassives(owners, api, onNotify) {
  for (const owner of owners) {
    for (const p of owner.passives || []) {
      PASSIVES[p.kind]?.(p, { ...api, notify: () => onNotify(owner) });
    }
  }
}
