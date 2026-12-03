// 데이터 칸 규칙 검사 (순수): data/vocab.json이 정한 효과 op · 무기 고유 효과 kind의 칸을 확인 + 상태 정의 검사
// data.js buildGameData가 씀. 문제는 문구 목록으로 (개발자용 — 화면 문구 아님)
import { EFFECTS } from './effects/index.js';
import { PASSIVES } from './passives.js';
import { STATUS_RULES } from './statuses.js';
import { OUTCOMES } from './run/outcomes.js';

export const ID_RE = /^[a-z0-9_]{1,64}$/;
export const isInt = (n, min = 0, max = 9999) => Number.isInteger(n) && n >= min && n <= max;

/** vocab 자체: 처리기(EFFECTS · PASSIVES · OUTCOMES)마다 vocab 항목이 있고, vocab 항목마다 처리기가 있음 */
export function vocabIssues(vocab) {
  const out = [];
  for (const [part, impl] of [['effects', EFFECTS], ['passives', PASSIVES], ['outcomes', OUTCOMES]]) {
    const spec = vocab?.[part] || {};
    for (const k of Object.keys(impl)) if (!spec[k]) out.push(`vocab.${part}.${k} 없음`);
    for (const k of Object.keys(spec)) if (!impl[k]) out.push(`vocab.${part}.${k}: 처리기 없음`);
  }
  return out;
}

/** 칸 하나 → 문제 문구 | null. refs = { tags:Map, statuses:Map } */
function paramIssue(v, p, refs) {
  if (p.kind === 'int') return isInt(v, p.min, p.max) ? null : `${p.min}~${p.max} 정수`;
  if (p.kind === 'enum') return p.of.includes(v) ? null : p.of.join('|');
  if (p.kind === 'tag') return refs.tags.has(v) ? null : `모르는 tag ${v}`;
  if (p.kind === 'status') return refs.statuses.has(v) ? null : `모르는 status ${v}`;
  return `vocab kind ${p.kind}?`;
}

/** 항목 하나를 vocab 규칙(spec.params)으로 검사. keyField(op · kind)는 빼고, 모르는 칸도 문제 */
function paramsIssues(obj, spec, refs, where, keyField) {
  const out = [];
  const params = spec.params || {};
  for (const [k, p] of Object.entries(params)) {
    if (obj[k] === undefined) {
      if (!p.optional) out.push(`${where}: ${k} 없음`);
      continue;
    }
    const bad = paramIssue(obj[k], p, refs);
    if (bad) out.push(`${where}.${k}: ${bad}`);
  }
  for (const k of Object.keys(obj)) if (k !== keyField && !params[k]) out.push(`${where}: 모르는 칸 ${k}`);
  return out;
}

/** effects 배열 → 문제 목록. refs = { vocab, tags, statuses } */
export function effectIssues(effects, where, refs) {
  if (!Array.isArray(effects) || !effects.length) return [`${where}: effects 없음`];
  const out = [];
  effects.forEach((e, i) => {
    const w = `${where}.effects[${i}]`;
    const spec = refs.vocab?.effects?.[e?.op];
    if (!e || !spec || !EFFECTS[e.op]) out.push(`${w}: 모르는 op ${e?.op}`);
    else out.push(...paramsIssues(e, spec, refs, w, 'op'));
  });
  return out;
}

/** 무기 passives 배열 → 문제 목록 */
export function passiveIssues(list, where, refs) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) return [`${where}: passives는 배열`];
  const out = [];
  list.forEach((p, i) => {
    const w = `${where}.passives[${i}]`;
    const spec = refs.vocab?.passives?.[p?.kind];
    if (!p || !spec || !PASSIVES[p.kind]) out.push(`${w}: 모르는 kind ${p?.kind}`);
    else out.push(...paramsIssues(p, spec, refs, w, 'kind'));
  });
  return out;
}

/** 이벤트 결과 outcomes 배열 → 문제 목록 (빈 배열 = 아무 일 없음, 괜찮음) */
export function outcomeIssues(list, where, refs) {
  if (!Array.isArray(list)) return [`${where}: outcomes는 배열`];
  const out = [];
  list.forEach((o, i) => {
    const w = `${where}.outcomes[${i}]`;
    const spec = refs.vocab?.outcomes?.[o?.op];
    if (!o || !spec || !OUTCOMES[o.op]) out.push(`${w}: 모르는 op ${o?.op}`);
    else out.push(...paramsIssues(o, spec, refs, w, 'op'));
  });
  return out;
}

/** 카드 자원 소모 {status: 자원 종류 상태, value} → 문제 목록 */
export function spendIssues(spend, where, statuses) {
  if (spend === undefined) return [];
  if (!spend || statuses.get(spend.status)?.kind !== 'resource') return [`${where}: spend.status는 resource 상태`];
  return isInt(spend.value, 1, 99) ? [] : [`${where}: spend.value는 1~99`];
}

/** data/statuses.json → { statuses: Map(데이터 순서), issues }. 동작(STATUS_RULES)과 서로 빠짐없이 */
export function validateStatuses(json, vocab) {
  const issues = [];
  const statuses = new Map();
  for (const s of json?.statuses || []) {
    const id = s?.id;
    const bad = [];
    if (!ID_RE.test(id || '')) bad.push('bad id');
    if (statuses.has(id)) bad.push('중복 id');
    if (!STATUS_RULES[id]) bad.push('동작 없음 (statuses.js STATUS_RULES)');
    if (!(vocab?.statusKinds || []).includes(s?.kind)) bad.push(`kind ${s?.kind}`);
    if (!(vocab?.decay || []).includes(s?.decay)) bad.push(`decay ${s?.decay}`);
    if (!ID_RE.test(s?.icon || '')) bad.push('icon');
    if (!/^#[0-9a-fA-F]{6}$/.test(s?.color || '')) bad.push('color는 #rrggbb');
    if (bad.length) issues.push(`status ${id}: ${bad.join(', ')}`);
    else statuses.set(id, { id, kind: s.kind, decay: s.decay, icon: s.icon, color: s.color });
  }
  for (const id of Object.keys(STATUS_RULES)) if (!statuses.has(id)) issues.push(`status ${id}: statuses.json에 없음`);
  return { statuses, issues };
}
