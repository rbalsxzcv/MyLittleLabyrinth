import { describe, it, expect } from './lib/runner.js';
import { int, idList, idSeq, migrate, checkMigrations, createSlices, encodeCode, decodeCode } from '../src/systems/save.js';
import { createSaveStore, memoryStorage } from '../src/systems/saveStore.js';

// 시험용 세이브: v1 { gold } → v2 { gold, deck[] } → v3 { gold, deck[], hp }
const MIGRATIONS = [
  { from: 1, to: 2, run: (raw) => ({ raw: { ...raw, deck: [] } }) },
  { from: 2, to: 3, run: (raw) => ({ raw: { ...raw, hp: 70 }, healed: 1 }) },
];
const create = () => ({ v: 3, gold: 0, deck: [], hp: 70 });
const sanitize = (raw) => ({ v: 3, gold: int(raw?.gold, 0, 99999, 0), deck: idSeq(raw?.deck), hp: int(raw?.hp, 0, 999, 70) });

/** 손으로 돌리는 타이머 (디바운스 확인용) */
function fakeTimers() {
  let next = 1;
  const jobs = new Map();
  return {
    set: (fn) => (jobs.set(next, fn), next++),
    clear: (id) => jobs.delete(id),
    runAll: () => [...jobs.entries()].forEach(([id, fn]) => (jobs.delete(id), fn())),
    get size() {
      return jobs.size;
    },
  };
}
const makeStore = (storage, extra = {}) => createSaveStore({ key: 'test_save', version: 3, migrations: MIGRATIONS, create, sanitize, storage, ...extra });

describe('save — 도우미', () => {
  it('int / idList / idSeq', () => {
    expect(int('12.7', 0, 10, 5)).toBe(10);
    expect(int('abc', 0, 10, 5)).toBe(5);
    expect(idList(['a', 'a', 'b c', 3, 'b'])).toEqual(['a', 'b']);
    expect(idSeq(['strike', 'strike', 'bad id'])).toEqual(['strike', 'strike']);
  });

  it('마이그레이션: 한 칸씩 순서대로, 보고 값은 더함', () => {
    const m = migrate({ v: 1, gold: 5 }, MIGRATIONS);
    expect(m.applied).toEqual([2, 3]);
    expect(m.raw).toEqual({ v: 3, gold: 5, deck: [], hp: 70 });
    expect(m.report).toEqual({ healed: 1 });
    expect(migrate({ gold: 5 }, MIGRATIONS).applied).toEqual([2, 3]); // v 없음 = 1
    expect(migrate({ v: 3 }, MIGRATIONS).applied).toEqual([]);
  });

  it('beforeMigrate 훅이 먼저 돎', () => {
    const m = migrate({ v: 3, gold: 1 }, MIGRATIONS, { beforeMigrate: (r) => ({ ...r, gold: 42 }) });
    expect(m.raw.gold).toBe(42);
  });

  it('checkMigrations: 이어지지 않으면 문제', () => {
    expect(checkMigrations(MIGRATIONS, 3)).toEqual([]);
    expect(checkMigrations(MIGRATIONS, 4).length).toBe(1);
    expect(checkMigrations([{ from: 1, to: 3 }], 3).length > 0).toBeTruthy();
    expect(checkMigrations([], 1)).toEqual([]);
  });

  it('slices: 영역 하나가 깨져도 그 영역만 새로', () => {
    const s = createSlices();
    s.register('unlocks', { create: () => ({ cards: [] }), sanitize: (r) => ({ cards: idList(r.cards) }) });
    s.register('broken', { create: () => 0, sanitize: () => { throw new Error('x'); } });
    expect(s.createAll()).toEqual({ unlocks: { cards: [] }, broken: 0 });
    expect(s.sanitizeAll({ unlocks: { cards: ['a'] }, broken: 9 })).toEqual({ unlocks: { cards: ['a'] }, broken: 0 });
  });

  it('세이브 코드 왕복 (한글 포함) · 오류 키', () => {
    const save = { v: 3, gold: 7, note: '혼돈의 미궁' };
    const code = encodeCode(save, 'LAB1:');
    expect(decodeCode(code, { prefix: 'LAB1:', version: 3 })).toEqual({ ok: true, raw: save });
    expect(decodeCode('', { prefix: 'LAB1:', version: 3 }).error).toBe('save.code.empty');
    expect(decodeCode('TG2:abc', { prefix: 'LAB1:', version: 3 }).error).toBe('save.code.foreign');
    expect(decodeCode('LAB1:@@@', { prefix: 'LAB1:', version: 3 }).error).toBe('save.code.broken');
    expect(decodeCode(encodeCode({ v: 9 }, 'LAB1:'), { prefix: 'LAB1:', version: 3 }).error).toBe('save.code.invalid');
  });
});

describe('save — 저장소', () => {
  it('처음이면 새 세이브', () => {
    const r = makeStore(memoryStorage()).load();
    expect(r.isNew).toBeTruthy();
    expect(r.save).toEqual(create());
  });

  it('예전 버전을 옮겨서 불러옴', () => {
    const st = memoryStorage({ test_save: JSON.stringify({ v: 1, gold: 30 }) });
    const r = makeStore(st).load();
    expect(r.isNew).toBeFalsy();
    expect(r.save).toEqual({ v: 3, gold: 30, deck: [], hp: 70 });
    expect(r.migrated.applied).toEqual([2, 3]);
  });

  it('깨진 세이브는 _corrupt에 보관하고 새로 시작', () => {
    const st = memoryStorage({ test_save: '{not json' });
    const warn = console.warn;
    console.warn = () => {};
    let r;
    try {
      r = makeStore(st).load();
    } finally {
      console.warn = warn;
    }
    expect(r.corrupted).toBeTruthy();
    expect(st.getItem('test_save_corrupt')).toBe('{not json');
  });

  it('commit은 모아서 한 번, flush는 바로', () => {
    const st = memoryStorage();
    const timers = fakeTimers();
    const commits = [];
    const store = makeStore(st, { timers, onCommit: (s) => commits.push(s.gold) });
    store.load();
    store.commit({ ...store.save, gold: 1 });
    store.commit({ ...store.save, gold: 2 });
    expect(timers.size).toBe(1);
    expect(st.getItem('test_save')).toBe(null);
    timers.runAll();
    expect(JSON.parse(st.getItem('test_save')).gold).toBe(2);
    expect(commits).toEqual([1, 2]);
    store.commit({ ...store.save, gold: 3 });
    expect(store.pending).toBeTruthy();
    expect(store.flush()).toBeTruthy();
    expect(store.pending).toBeFalsy();
    expect(JSON.parse(st.getItem('test_save')).gold).toBe(3);
  });

  it('저장 실패하면 false + onWriteError', () => {
    const errors = [];
    const st = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    const store = makeStore(st, { onWriteError: (e) => errors.push(e.message) });
    store.load();
    const warn = console.warn;
    console.warn = () => {};
    try {
      expect(store.write()).toBeFalsy();
    } finally {
      console.warn = warn;
    }
    expect(errors).toEqual(['quota']);
  });

  it('reset은 지우고 새 세이브, parseCode는 지금 세이브를 안 바꿈', () => {
    const st = memoryStorage();
    const store = makeStore(st, { timers: fakeTimers() });
    store.load();
    store.commit({ ...store.save, gold: 50 });
    store.flush();
    const code = store.exportCode();
    store.reset();
    expect(st.getItem('test_save')).toBe(null);
    expect(store.save.gold).toBe(0);
    const p = store.parseCode(code);
    expect(p.ok).toBeTruthy();
    expect(p.save.gold).toBe(50);
    expect(store.save.gold).toBe(0);
    store.replace(p.save);
    expect(JSON.parse(st.getItem('test_save')).gold).toBe(50);
  });

  it('storage가 없어도 죽지 않음 (개인 정보 보호 모드)', () => {
    const store = makeStore(null);
    expect(store.load().isNew).toBeTruthy();
    expect(store.write()).toBeFalsy();
  });
});
