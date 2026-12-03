// 게임 데이터 검사 · 정리 (순수): data/*.json → Map + 문제 목록
// 문제 있는 항목은 빼고 계속 (게임은 돌아가게), 문제 목록은 테스트(tests/data.test.js)가 0개인지 확인
import { EFFECTS } from './effects/index.js';
import { validateLoadout } from './loadout.js';

export const ID_RE = /^[a-z0-9_]{1,64}$/;
const CARD_TYPES = ['attack', 'skill', 'power'];
const CARD_TARGETS = ['enemy', 'none'];
const RARITIES = ['basic', 'common', 'uncommon', 'rare'];
const INTENTS = ['attack', 'defend', 'attackDefend', 'buff', 'debuff', 'unknown'];

const isInt = (n, min = 0, max = 9999) => Number.isInteger(n) && n >= min && n <= max;

/** effects 배열 검사 → 문제 문구 목록 */
export function effectIssues(effects, where) {
  if (!Array.isArray(effects) || !effects.length) return [`${where}: effects 없음`];
  const out = [];
  effects.forEach((e, i) => {
    if (!e || !EFFECTS[e.op]) out.push(`${where}.effects[${i}]: 모르는 op ${e?.op}`);
    else if (!isInt(e.value, 0, 999)) out.push(`${where}.effects[${i}]: value는 0~999 정수`);
    else if (e.hits !== undefined && !isInt(e.hits, 1, 20)) out.push(`${where}.effects[${i}]: hits는 1~20`);
  });
  return out;
}

export function validateTags(json) {
  const issues = [];
  const tags = new Map();
  for (const t of json?.tags || []) {
    if (!t || !ID_RE.test(t.id)) issues.push(`tag ${t?.id}: bad id`);
    else if (!/^#[0-9a-fA-F]{6}$/.test(t.color || '')) issues.push(`tag ${t.id}: color는 #rrggbb`);
    else tags.set(t.id, { id: t.id, color: t.color });
  }
  return { tags, issues };
}

/** @param {Map} tags validateTags 결과 */
export function validateCards(json, tags) {
  const issues = [];
  const cards = new Map();
  for (const c of json?.cards || []) {
    const id = c?.id;
    const bad = [];
    if (!ID_RE.test(id || '')) bad.push('bad id');
    if (cards.has(id)) bad.push('중복 id');
    if (c.tag !== null && !tags.has(c.tag)) bad.push(`모르는 tag ${c.tag}`);
    if (!CARD_TYPES.includes(c.type)) bad.push(`type ${c.type}`);
    if (!CARD_TARGETS.includes(c.target)) bad.push(`target ${c.target}`);
    if (!RARITIES.includes(c.rarity)) bad.push(`rarity ${c.rarity}`);
    if (!isInt(c.cost, 0, 9)) bad.push('cost는 0~9');
    bad.push(...effectIssues(c.effects, 'effects').map((s) => s.replace(/^effects: /, '')));
    if (c.upgraded !== undefined) {
      const u = c.upgraded;
      if (!u || typeof u !== 'object') bad.push('upgraded는 객체');
      else {
        if (u.cost !== undefined && !isInt(u.cost, 0, 9)) bad.push('upgraded.cost');
        if (u.effects !== undefined) bad.push(...effectIssues(u.effects, 'upgraded'));
      }
    }
    // 대상 카드인데 피해가 없거나, 대상 없는 카드인데 피해가 있으면 실수일 가능성
    const hasDamage = c.effects?.some?.((e) => e.op === 'damage');
    if (hasDamage && c.target !== 'enemy') bad.push('damage가 있으면 target은 enemy');
    if (bad.length) issues.push(`card ${id}: ${bad.join(', ')}`);
    else cards.set(id, c);
  }
  return { cards, issues };
}

/** @param {Map} tags validateTags 결과 */
export function validateWeapons(json, tags) {
  const issues = [];
  const weapons = new Map();
  for (const w of json?.weapons || []) {
    const id = w?.id;
    const bad = [];
    if (!ID_RE.test(id || '')) bad.push('bad id');
    if (weapons.has(id)) bad.push('중복 id');
    if (w?.hands !== 1 && w?.hands !== 2) bad.push('hands는 1 또는 2');
    const t = Array.isArray(w?.tags) ? w.tags : [];
    if (t.length < 1 || t.length > 2) bad.push('tags는 1~2개');
    for (const tag of t) if (!tags.has(tag)) bad.push(`모르는 tag ${tag}`);
    if (new Set(t).size !== t.length) bad.push('tags 중복');
    if (bad.length) issues.push(`weapon ${id}: ${bad.join(', ')}`);
    else weapons.set(id, { id, hands: w.hands, tags: [...t] });
  }
  return { weapons, issues };
}

export function validateEnemies(json) {
  const issues = [];
  const enemies = new Map();
  for (const e of json?.enemies || []) {
    const id = e?.id;
    const bad = [];
    if (!ID_RE.test(id || '')) bad.push('bad id');
    if (!isInt(e.hp, 1, 9999)) bad.push('hp는 1~9999');
    const actions = e.actions && typeof e.actions === 'object' ? e.actions : {};
    if (!Object.keys(actions).length) bad.push('actions 없음');
    for (const [aid, a] of Object.entries(actions)) {
      if (!ID_RE.test(aid)) bad.push(`action ${aid}: bad id`);
      if (!INTENTS.includes(a?.intent)) bad.push(`action ${aid}: intent ${a?.intent}`);
      bad.push(...effectIssues(a?.effects, `action ${aid}`));
    }
    if (!Array.isArray(e.pattern) || !e.pattern.length) bad.push('pattern 없음');
    else for (const p of e.pattern) if (!actions[p]) bad.push(`pattern: 없는 action ${p}`);
    if (bad.length) issues.push(`enemy ${id}: ${bad.join(', ')}`);
    else enemies.set(id, e);
  }
  return { enemies, issues };
}

export function validateStarters(json, cards, enemies, weapons) {
  const issues = [];
  const starters = new Map();
  for (const s of json?.starters || []) {
    const missing = (s?.deck || []).filter((id) => !cards.has(id));
    const loadoutIssues = s?.loadout ? validateLoadout(s.loadout, weapons) : ['loadout 없음'];
    if (!ID_RE.test(s?.id || '') || !Array.isArray(s.deck) || !s.deck.length) issues.push(`starter ${s?.id}: bad`);
    else if (missing.length) issues.push(`starter ${s.id}: 없는 카드 ${missing.join(', ')}`);
    else if (loadoutIssues.length) issues.push(`starter ${s.id}: ${loadoutIssues.join(', ')}`);
    else starters.set(s.id, { ...s, loadout: { left: s.loadout.left ?? null, right: s.loadout.right ?? null } });
  }
  const testEncounter = (json?.testEncounter || []).filter((id) => enemies.has(id));
  if (!testEncounter.length) issues.push('testEncounter: 적 없음');
  return { starters, testEncounter, issues };
}

export function validateBalance(json) {
  const p = json?.player || {};
  const issues = [];
  for (const [k, min, max] of [['maxHp', 1, 999], ['energy', 0, 20], ['handSize', 1, 10], ['handMax', 1, 20]]) {
    if (!isInt(p[k], min, max)) issues.push(`balance.player.${k}: ${min}~${max}`);
  }
  if (!isInt(json?.battle?.maxTurns, 1, 999)) issues.push('balance.battle.maxTurns: 1~999');
  return { balance: json, issues };
}

/** 전부 한 번에: { cards, weapons, enemies, tags, starters, testEncounter, balance, issues } */
export function buildGameData(raw) {
  const t = validateTags(raw.tags);
  const c = validateCards(raw.cards, t.tags);
  const w = validateWeapons(raw.weapons, t.tags);
  const e = validateEnemies(raw.enemies);
  const s = validateStarters(raw.starters, c.cards, e.enemies, w.weapons);
  const b = validateBalance(raw.balance);
  return {
    tags: t.tags,
    cards: c.cards,
    weapons: w.weapons,
    enemies: e.enemies,
    starters: s.starters,
    testEncounter: s.testEncounter,
    balance: b.balance,
    issues: [...t.issues, ...c.issues, ...w.issues, ...e.issues, ...s.issues, ...b.issues],
  };
}
