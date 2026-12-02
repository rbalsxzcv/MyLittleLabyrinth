// 세이브 공용 부품 (순수 · DOM/localStorage 없음): 값 검증 도우미 / 버전 마이그레이션 실행기 / 세이브 코드(UTF-8 base64)
// 실제 저장소(localStorage) · 디바운스 저장은 saveStore.js.
// 게임 세이브 모양(런 · 해금)은 7단계에서 이 부품으로 만든다: create / sanitize / migrations를 게임 쪽이 넘김.

export const DEFAULT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const MAX_IDS = 5000; // 비정상적으로 큰 세이브 방지

// ── 작은 검증 도우미 ───────────────────────────────────────
/** 정수로 정리 (범위 밖이면 자르고, 숫자가 아니면 def) */
export function int(value, min, max, def) {
  const n = Number(value);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, Math.floor(n)));
}
/** ISO 시각 문자열이면 그대로, 아니면 def */
export function isoString(value, def) {
  return typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? value : def;
}
/** id 문자열 목록 (형식이 틀린 값 · 중복 제거, 최대 MAX_IDS) */
export function idList(value, pattern = DEFAULT_ID_PATTERN) {
  if (!Array.isArray(value)) return [];
  const set = new Set();
  for (const id of value) {
    if (typeof id === 'string' && pattern.test(id)) set.add(id);
    if (set.size >= MAX_IDS) break;
  }
  return [...set];
}
/** 덱처럼 순서 · 중복이 의미 있는 id 목록 (형식만 검사, 최대 max개) */
export function idSeq(value, pattern = DEFAULT_ID_PATTERN, max = MAX_IDS) {
  if (!Array.isArray(value)) return [];
  return value.filter((id) => typeof id === 'string' && pattern.test(id)).slice(0, max);
}

// ── 확장용 영역(slice) ──────────────────────────────────────
// 새 시스템이 자기 몫의 세이브 영역을 등록: slices.register('unlocks', { create: () => ({...}), sanitize: (raw) => ({...}) })
// 게임의 create/sanitize 안에서 slices.createAll() / slices.sanitizeAll(raw)를 부름.
export function createSlices() {
  const map = new Map();
  return {
    register(name, def) {
      map.set(name, def);
    },
    createAll() {
      const out = {};
      for (const [name, def] of map) out[name] = def.create();
      return out;
    },
    /** 영역 하나가 예외를 던지면 그 영역만 새로 만듦 (세이브 전체는 살림) */
    sanitizeAll(raw) {
      const out = {};
      for (const [name, def] of map) {
        try {
          out[name] = def.sanitize(raw?.[name]);
        } catch {
          out[name] = def.create();
        }
      }
      return out;
    },
  };
}

// ── 마이그레이션 ────────────────────────────────────────────
/**
 * 옛 세이브(JSON)를 최신 버전으로. 버전 칸(versionKey, 기본 'v')이 없거나 이상하면 1로 봄. 최신보다 높으면 그대로
 * migrations: [{ from, to, run(raw, env) → { raw, ...보고용 값 } }] — 한 칸씩, 순서대로
 * env.beforeMigrate(raw)가 있으면 먼저 (예: id 별칭 옮기기 — 버전과 상관없이 매번, 몇 번 해도 같아야 함)
 * @returns {{raw:object, applied:number[], report:object}} report = 각 단계 보고용 값(raw 제외)을 숫자는 더하고 나머지는 덮어씀
 */
export function migrate(raw, migrations, env = {}, versionKey = 'v') {
  let cur = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  if (typeof env.beforeMigrate === 'function') cur = env.beforeMigrate(cur) || cur;
  let v = Number.isInteger(cur[versionKey]) && cur[versionKey] >= 1 ? cur[versionKey] : 1;
  const applied = [];
  const report = {};
  for (const m of migrations) {
    if (m.from !== v) continue;
    const { raw: next, ...rest } = m.run(cur, env) || {};
    cur = { ...(next || cur), [versionKey]: m.to };
    for (const [k, val] of Object.entries(rest)) {
      report[k] = typeof val === 'number' && typeof report[k] === 'number' ? report[k] + val : val;
    }
    applied.push(m.to);
    v = m.to;
  }
  return { raw: cur, applied, report };
}

/** 마이그레이션 목록 검사: from → to가 1씩 이어지고 마지막 to = version 이어야 함 (테스트 · 개발용) */
export function checkMigrations(migrations, version) {
  const problems = [];
  let expect = 1;
  for (const m of migrations) {
    if (m.from !== expect || m.to !== m.from + 1) problems.push(`${m.from}->${m.to}`);
    expect = m.to;
  }
  if (migrations.length && expect !== version) problems.push(`last ${expect} != version ${version}`);
  if (!migrations.length && version !== 1) problems.push(`no migrations but version ${version}`);
  return problems;
}

// ── 세이브 코드 (UTF-8 안전 base64) ──────────────────────────
export function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
export function base64ToUtf8(b64) {
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** 세이브 → 코드 문자열 */
export function encodeCode(save, prefix) {
  return prefix + utf8ToBase64(JSON.stringify(save));
}

/**
 * 코드 문자열 → 세이브 JSON (정리 전). 형식이 틀리면 ok:false + 오류 i18n 키 (화면이 ko.json에서 문구를 찾음)
 * @param {{prefix:string, version:number, versionKey?:string, validateShape?:(raw:object)=>boolean}} opt
 * @returns {{ok:true, raw:object} | {ok:false, error:'save.code.empty'|'save.code.foreign'|'save.code.invalid'|'save.code.broken'}}
 */
export function decodeCode(code, { prefix, version, versionKey = 'v', validateShape }) {
  const cleaned = String(code || '').replace(/\s+/g, '');
  if (!cleaned) return { ok: false, error: 'save.code.empty' };
  if (!cleaned.startsWith(prefix)) return { ok: false, error: 'save.code.foreign' };
  try {
    const raw = JSON.parse(base64ToUtf8(cleaned.slice(prefix.length)));
    const v = raw?.[versionKey];
    const versionOk = Number.isInteger(v) && v >= 1 && v <= version;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !versionOk || (validateShape && !validateShape(raw))) {
      return { ok: false, error: 'save.code.invalid' };
    }
    return { ok: true, raw };
  } catch {
    return { ok: false, error: 'save.code.broken' };
  }
}
