// 게임 데이터 검사 · 정리 (순수): data/*.json → Map + 문제 목록
// 문제 있는 항목은 빼고 계속 (게임은 돌아가게), 문제 목록은 테스트(tests/data.test.js)가 0개인지 확인
// 효과 op · 무기 고유 효과의 칸 규칙은 data/vocab.json (검사 도우미는 dataRules.js)
import { validateLoadout } from './loadout.js';
import { effectHitsTarget } from './battle/cards.js';
import { ID_RE, isInt, vocabIssues, effectIssues, passiveIssues, spendIssues, validateStatuses } from './dataRules.js';
import { validateEncounters, validateEvents, runBalanceIssues } from './dataRun.js';

export { ID_RE };
const CARD_TYPES = ['attack', 'skill', 'power'];
const CARD_TARGETS = ['enemy', 'none'];
const RARITIES = ['basic', 'common', 'uncommon', 'rare'];
const INTENTS = ['attack', 'defend', 'attackDefend', 'buff', 'debuff', 'unknown'];
const TIERS = ['normal', 'elite', 'boss'];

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

/** @param {{vocab:object, tags:Map, statuses:Map}} refs */
export function validateCards(json, refs) {
  const { tags, statuses } = refs;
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
    bad.push(...effectIssues(c.effects, 'effects', refs).map((s) => s.replace(/^effects: /, '')));
    bad.push(...spendIssues(c.spend, 'spend', statuses));
    const all = [...(Array.isArray(c.effects) ? c.effects : [])];
    if (c.upgraded !== undefined) {
      const u = c.upgraded;
      if (!u || typeof u !== 'object') bad.push('upgraded는 객체');
      else {
        if (u.cost !== undefined && !isInt(u.cost, 0, 9)) bad.push('upgraded.cost');
        if (u.effects !== undefined) bad.push(...effectIssues(u.effects, 'upgraded', refs));
        bad.push(...spendIssues(u.spend, 'upgraded.spend', statuses));
        if (Array.isArray(u.effects)) all.push(...u.effects);
      }
    }
    // 적에게 가는 효과(피해 · 대상 상태)가 있으면 대상을 골라야 함
    if (all.some((e) => e && effectHitsTarget(e)) && c.target !== 'enemy') bad.push('적에게 가는 효과가 있으면 target은 enemy');
    if (bad.length) issues.push(`card ${id}: ${bad.join(', ')}`);
    else cards.set(id, c);
  }
  return { cards, issues };
}

/** @param {{vocab:object, tags:Map, statuses:Map}} refs */
export function validateWeapons(json, refs) {
  const { tags } = refs;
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
    bad.push(...passiveIssues(w?.passives, 'passives', refs).map((s) => s.replace(/^passives: /, '')));
    if (bad.length) issues.push(`weapon ${id}: ${bad.join(', ')}`);
    else weapons.set(id, { id, hands: w.hands, tags: [...t], passives: w.passives || [] });
  }
  return { weapons, issues };
}

const ACC_RARITIES = ['common', 'uncommon', 'rare'];

/** data/accessories.json → { accessories: Map, issues } (고유 효과 칸은 vocab passives — 무기와 같은 kind) */
export function validateAccessories(json, refs) {
  const issues = [];
  const accessories = new Map();
  for (const a of json?.accessories || []) {
    const id = a?.id;
    const bad = [];
    if (!ID_RE.test(id || '')) bad.push('bad id');
    if (accessories.has(id)) bad.push('중복 id');
    if (!ACC_RARITIES.includes(a?.rarity)) bad.push(`rarity ${a?.rarity}`);
    if (!Array.isArray(a?.passives) || !a.passives.length) bad.push('passives 없음');
    else bad.push(...passiveIssues(a.passives, 'passives', refs).map((s) => s.replace(/^passives: /, '')));
    if (bad.length) issues.push(`accessory ${id}: ${bad.join(', ')}`);
    else accessories.set(id, { id, rarity: a.rarity, passives: a.passives });
  }
  return { accessories, issues };
}

export function validateEnemies(json, refs) {
  const issues = [];
  const enemies = new Map();
  for (const e of json?.enemies || []) {
    const id = e?.id;
    const bad = [];
    if (!ID_RE.test(id || '')) bad.push('bad id');
    if (!isInt(e.hp, 1, 9999)) bad.push('hp는 1~9999');
    if (!TIERS.includes(e.tier)) bad.push(`tier ${e.tier}`);
    const actions = e.actions && typeof e.actions === 'object' ? e.actions : {};
    if (!Object.keys(actions).length) bad.push('actions 없음');
    for (const [aid, a] of Object.entries(actions)) {
      if (!ID_RE.test(aid)) bad.push(`action ${aid}: bad id`);
      if (!INTENTS.includes(a?.intent)) bad.push(`action ${aid}: intent ${a?.intent}`);
      bad.push(...effectIssues(a?.effects, `action ${aid}`, refs));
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
  if (!isInt(json?.status?.vulnerablePct, 0, 500)) issues.push('balance.status.vulnerablePct: 0~500');
  if (!isInt(json?.status?.weakPct, 0, 100)) issues.push('balance.status.weakPct: 0~100');
  issues.push(...runBalanceIssues(json));
  return { balance: json, issues };
}

/** 전부 한 번에: { cards, weapons, accessories, statuses, enemies, encounters, events, tags, starters, testEncounter, balance, vocab, issues } */
export function buildGameData(raw) {
  const vocab = raw.vocab || {};
  const t = validateTags(raw.tags);
  const st = validateStatuses(raw.statuses, vocab);
  const refs = { vocab, tags: t.tags, statuses: st.statuses };
  const c = validateCards(raw.cards, refs);
  const w = validateWeapons(raw.weapons, refs);
  const a = validateAccessories(raw.accessories, refs);
  const e = validateEnemies(raw.enemies, refs);
  const s = validateStarters(raw.starters, c.cards, e.enemies, w.weapons);
  const en = validateEncounters(raw.encounters, e.enemies);
  const ev = validateEvents(raw.events, refs);
  const b = validateBalance(raw.balance);
  return {
    tags: t.tags,
    cards: c.cards,
    weapons: w.weapons,
    accessories: a.accessories,
    statuses: st.statuses,
    enemies: e.enemies,
    encounters: en.encounters,
    events: ev.events,
    starters: s.starters,
    testEncounter: s.testEncounter,
    balance: b.balance,
    vocab,
    issues: [...vocabIssues(vocab), ...t.issues, ...st.issues, ...c.issues, ...w.issues, ...a.issues, ...e.issues, ...en.issues, ...ev.issues, ...s.issues, ...b.issues],
  };
}
