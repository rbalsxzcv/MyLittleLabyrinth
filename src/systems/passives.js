// 전투 후크 + 무기 고유 효과 (순수, 기획서 3-2). 5단계 장신구도 같은 후크에 붙임
//
// 후크 (전투가 부름):
//   battleStart() · turnStart() (내 턴, 뽑기 전) · cardPlayed(card) (효과가 끝난 뒤)
//   damageBonus({src, tgt, card}) → 더할 피해 · blockBonus({unit, card}) → 더할 방어도 · pierce({card}) → 방어도 무시 여부
// 고유 효과 = weapons.json passives[{kind, …}] → PASSIVES[kind](p, api)가 후크를 등록. 칸 규칙은 data/vocab.json passives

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

/**
 * kind → 등록 함수 (p = passives 항목, api = 전투가 넘기는 도구)
 * api: { hooks, player, addStatus(unit, id, n), drawCards(n), notify() — 눈에 보이게 발동했음(무기 손 반짝) }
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
};

/**
 * 장착 무기의 고유 효과를 후크에 붙임
 * @param {{weapon:object, hand:'left'|'right'|'both'}[]} equipped 무기 정의 + 든 손
 * @param {(weaponId:string, hand:string)=>void} onNotify 발동 이벤트를 남기는 함수
 */
export function attachWeaponPassives(equipped, api, onNotify) {
  for (const { weapon, hand } of equipped) {
    for (const p of weapon.passives || []) {
      PASSIVES[p.kind]?.(p, { ...api, notify: () => onNotify(weapon.id, hand) });
    }
  }
}
