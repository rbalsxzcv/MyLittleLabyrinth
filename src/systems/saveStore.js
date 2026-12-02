// 세이브 저장소: localStorage 읽기/쓰기 + 버전 마이그레이션 + 손상 백업 + 디바운스 저장 + 세이브 코드
// 기획서 5장: 'labyrinth_save_v1'(진행 중인 런), 'labyrinth_meta_v1'(해금) — 키마다 createSaveStore를 하나씩 만든다.
// storage · 타이머를 주입할 수 있어서 Node 테스트에서도 돌아감 (tests/save.test.js)

import { migrate, encodeCode, decodeCode } from './save.js';

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // 사파리 개인 정보 보호 모드 등에서 접근만 해도 예외
  }
}

/**
 * @param {object} o
 * @param {string} o.key localStorage 키
 * @param {number} o.version 최신 세이브 버전 (세이브 안의 versionKey 칸)
 * @param {Array} [o.migrations] [{from, to, run}] — save.js migrate 참고
 * @param {() => object} o.create 새 세이브 (version 칸 포함)
 * @param {(raw:object) => object} o.sanitize 어떤 값이 와도 올바른 세이브로 (예외 금지)
 * @param {string} [o.codePrefix] 세이브 코드 접두사 (예: 'LAB1:')
 * @param {(raw:object)=>boolean} [o.validateShape] 세이브 코드 모양 검사
 * @param {(raw:object)=>object} [o.beforeMigrate] 예: id 별칭 옮기기
 * @param {Storage|null} [o.storage]
 * @param {number} [o.debounceMs] 연속 변경을 모아서 한 번 쓰는 시간
 * @param {(save:object)=>void} [o.onCommit] commit 때마다 (화면 갱신 알림 등)
 * @param {(err:unknown)=>void} [o.onWriteError] 저장 실패 (화면이 토스트를 띄움)
 * @param {{set:Function, clear:Function}} [o.timers] 테스트용
 */
export function createSaveStore(o) {
  const {
    key,
    version,
    migrations = [],
    create,
    sanitize,
    codePrefix = 'LAB1:',
    validateShape,
    beforeMigrate,
    storage = defaultStorage(),
    debounceMs = 500,
    onCommit,
    onWriteError,
    versionKey = 'v',
    timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (t) => clearTimeout(t) },
  } = o;
  const env = { beforeMigrate };
  let current = null;
  let timer = null;

  const fresh = () => sanitize(create());
  const upgrade = (raw) => {
    const m = migrate(raw, migrations, env, versionKey);
    return { save: sanitize(m.raw), applied: m.applied, report: m.report };
  };

  const store = {
    key,
    /** 지금 세이브 (load 전이면 null) */
    get save() {
      return current;
    },

    /**
     * 불러오기. 없으면 새 세이브, 깨졌으면 원본을 `${key}_corrupt`에 보관하고 새 세이브
     * @returns {{save:object, isNew:boolean, corrupted:boolean, migrated:null|{applied:number[], report:object}}}
     */
    load() {
      let text = null;
      try {
        text = storage?.getItem(key) ?? null;
      } catch (e) {
        console.warn('[save] storage 접근 불가', e);
      }
      if (!text) {
        current = fresh();
        return { save: current, isNew: true, corrupted: false, migrated: null };
      }
      try {
        const u = upgrade(JSON.parse(text));
        current = u.save;
        const migrated = u.applied.length ? { applied: u.applied, report: u.report } : null;
        return { save: current, isNew: false, corrupted: false, migrated };
      } catch (e) {
        console.warn('[save] 세이브가 손상되어 새로 시작합니다', e);
        try {
          storage?.setItem(`${key}_corrupt`, text);
        } catch {}
        current = fresh();
        return { save: current, isNew: true, corrupted: true, migrated: null };
      }
    },

    /** 지금 세이브를 바로 씀. 실패하면 false */
    write(save = current) {
      if (!storage || save == null) return false;
      try {
        storage.setItem(key, JSON.stringify(save));
        return true;
      } catch (e) {
        console.warn('[save] 저장 실패', e);
        onWriteError?.(e);
        return false;
      }
    },

    /** 세이브 변경 알림 + 저장 예약 (debounceMs 모아서 한 번) */
    commit(save = current) {
      current = save;
      timers.clear(timer);
      timer = timers.set(() => store.flush(), debounceMs);
      onCommit?.(current);
    },

    /** 예약된 저장을 지금 바로 (화면 숨김 · 페이지 떠남 · 세이브 교체) */
    flush() {
      timers.clear(timer);
      timer = null;
      return store.write(current);
    },

    /** 저장 예약이 남아 있는지 */
    get pending() {
      return timer !== null;
    },

    /** 세이브 삭제 (전투 패배로 런 종료, 설정의 저장 초기화) → 새 세이브 */
    reset() {
      timers.clear(timer);
      timer = null;
      try {
        storage?.removeItem(key);
      } catch {}
      current = fresh();
      return current;
    },

    /** 다른 세이브로 교체 (세이브 코드 불러오기) — 바로 저장 */
    replace(save) {
      current = save;
      onCommit?.(current);
      return store.flush();
    },

    exportCode(save = current) {
      return encodeCode(save, codePrefix);
    },

    /** 코드 → 정리된 세이브. 지금 세이브는 건드리지 않음 (교체는 replace로) */
    parseCode(code) {
      const r = decodeCode(code, { prefix: codePrefix, version, versionKey, validateShape });
      if (!r.ok) return r;
      return { ok: true, save: upgrade(r.raw).save };
    },

    /**
     * 화면이 숨겨지거나 페이지를 떠날 때 예약된 저장을 바로 씀. 해제 함수를 돌려줌
     * (브라우저에서만 — document/window가 없으면 아무 일도 안 함)
     */
    bindPageLifecycle(win = globalThis.window, doc = globalThis.document) {
      if (!win || !doc) return () => {};
      const flushIfPending = () => store.pending && store.flush();
      const onVis = () => doc.visibilityState === 'hidden' && flushIfPending();
      doc.addEventListener('visibilitychange', onVis);
      win.addEventListener('pagehide', flushIfPending);
      return () => {
        doc.removeEventListener('visibilitychange', onVis);
        win.removeEventListener('pagehide', flushIfPending);
      };
    },
  };
  return store;
}

/** 테스트 · 개인 정보 보호 모드용 메모리 storage (localStorage와 같은 4개 메서드) */
export function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    _dump: () => Object.fromEntries(m),
  };
}
