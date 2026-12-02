// id 별칭: 콘텐츠 id가 바뀌었을 때(data/id_aliases.json: 종류 → {예전 id: 새 id}) 세이브를 새 id로 옮김
// - 세이브를 불러올 때마다 적용. 이미 새 id면 아무 일 없음 (몇 번 해도 같음)
// - 별칭이 이어져 있어도(a → b → c) 끝까지 따라감
// - 예전 id와 새 id 기록이 둘 다 있으면 규칙의 merge로 합침
// 순수 함수 (DOM 없음) — tests/aliases.test.js

const MAX_HOPS = 16;

/** 종류별 id 변환 함수 */
export function resolverOf(aliases, kind) {
  const map = aliases?.[kind];
  if (!map || typeof map !== 'object') return (id) => id;
  return (id) => {
    let cur = id;
    for (let i = 0; i < MAX_HOPS && typeof cur === 'string' && Object.prototype.hasOwnProperty.call(map, cur); i++) cur = map[cur];
    return cur;
  };
}

/** 객체의 키 바꾸기 (같은 키로 모이면 merge(앞, 뒤)) */
export function remapKeys(obj, fn, merge = (a) => a) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const nk = fn(k);
    out[nk] = nk in out ? merge(out[nk], v) : v;
  }
  return out;
}

/** 문자열 목록의 id 바꾸기 + 중복 제거 (keepDuplicates면 순서 · 개수 유지 — 덱처럼 같은 카드가 여러 장인 목록) */
export function remapList(list, fn, { keepDuplicates = false } = {}) {
  if (!Array.isArray(list)) return list;
  const mapped = list.map((x) => (typeof x === 'string' ? fn(x) : x));
  return keepDuplicates ? mapped : [...new Set(mapped)];
}

const getPath = (obj, path) => path.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);

function setPath(obj, path, value) {
  // 경로를 따라 얕은 사본을 만들어서 원본(raw)을 건드리지 않음
  const root = { ...obj };
  let cur = root;
  for (let i = 0; i < path.length - 1; i++) {
    const next = cur[path[i]];
    if (!next || typeof next !== 'object') return root;
    cur[path[i]] = Array.isArray(next) ? [...next] : { ...next };
    cur = cur[path[i]];
  }
  cur[path[path.length - 1]] = value;
  return root;
}

/**
 * 세이브(JSON 그대로, 정리 전) → 새 id로 옮긴 사본
 * 어떤 칸에 어떤 종류 id가 있는지는 게임이 규칙으로 알려 줌:
 *   { kind: 'cards', path: ['run', 'deck'], mode: 'list', keepDuplicates: true }
 *   { kind: 'cards', path: ['meta', 'seen'], mode: 'keys', merge: (a, b) => a + b }
 *   { kind: 'weapons', path: ['run', 'hands', 'left'], mode: 'value' }
 * @param {object} raw
 * @param {object} aliases data/id_aliases.json
 * @param {Array<{kind:string, path:string[], mode:'list'|'keys'|'value', merge?:Function, keepDuplicates?:boolean}>} rules
 * @returns {object}
 */
export function remapSaveIds(raw, aliases, rules = []) {
  if (!raw || typeof raw !== 'object' || !aliases || typeof aliases !== 'object') return raw;
  let out = { ...raw };
  for (const r of rules) {
    const fn = resolverOf(aliases, r.kind);
    const cur = getPath(out, r.path);
    if (cur === undefined) continue;
    let next = cur;
    if (r.mode === 'list') next = remapList(cur, fn, { keepDuplicates: !!r.keepDuplicates });
    else if (r.mode === 'keys') next = remapKeys(cur, fn, r.merge);
    else if (r.mode === 'value') next = typeof cur === 'string' ? fn(cur) : cur;
    if (next !== cur) out = setPath(out, r.path, next);
  }
  return out;
}

/** data/id_aliases.json 정리: { 종류: { 예전: 새 } } 문자열만 */
export function validateAliases(json, idOk) {
  const out = {};
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('aliases: not an object');
  for (const [kind, map] of Object.entries(json)) {
    if (!map || typeof map !== 'object' || Array.isArray(map)) continue;
    const clean = {};
    for (const [a, b] of Object.entries(map)) if (idOk(a) && idOk(b) && a !== b) clean[a] = b;
    out[kind] = clean;
  }
  return out;
}
