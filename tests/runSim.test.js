// 런 전체 자동 진행 (tests/lib/runSim.js): 시작 세트 × 시드로 보스까지 → 예외 없이 끝나는지 + 회귀 스냅샷 tests/snapshots/run.json
// 맵 · 보상 · 상점 · 이벤트 · 전투 수치가 바뀌면 실패 → 바뀐 줄을 보고 의도한 변경이면 `node tests/run.js --update`
import { describe, it, expect } from './lib/runner.js';
import { loadJson } from './lib/load.js';
import { loadGameData } from './lib/gameData.js';
import { simulateRun, computeRunSnapshot } from './lib/runSim.js';
import { diffSnapshot } from './lib/snapshot.js';

const SEEDS = [1, 2, 3];
const PATH = 'tests/snapshots/run.json';

const data = await loadGameData();
let current = null;
let error = null;
try {
  current = computeRunSnapshot(data, SEEDS);
  (globalThis.__labSnapshots ||= []).push({ current, path: PATH });
} catch (e) {
  error = e;
}
let saved = null;
try {
  saved = await loadJson(PATH);
} catch {
  saved = null;
}

describe('run simulation', () => {
  it('시작 세트마다 시드 1~3 런이 예외 없이 win / lose로 끝남', () => {
    expect(error ? String(error.stack || error) : null).toBe(null);
    for (const sid of Object.keys(current)) for (const line of current[sid].run) expect(/^(win|lose) /.test(line)).toBeTruthy();
  });

  it('같은 시드 = 같은 런', () => {
    const sid = [...data.starters.keys()][0];
    expect(JSON.stringify(simulateRun(data, sid, 7))).toBe(JSON.stringify(simulateRun(data, sid, 7)));
  });

  it(`${PATH}와 같음 (다르면 바뀐 줄 확인 후 --update)`, () => {
    expect(saved ? diffSnapshot(saved, current, SEEDS) : ['스냅샷 파일 없음 → node tests/run.js --update']).toEqual([]);
  });
});
