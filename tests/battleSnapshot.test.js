// 회귀 스냅샷: 시작 덱 × 시험 조우 × 시드 자동 전투 결과가 tests/snapshots/battle.json과 같은지
// 전투 결과가 바뀌는 변경(카드 · 적 수치 · 규칙)을 하면 실패 → 바뀐 줄을 보고 의도한 변경이면 `node tests/run.js --update`
import { describe, it, expect } from './lib/runner.js';
import { loadJson } from './lib/load.js';
import { loadGameData } from './lib/gameData.js';
import { computeBattleSnapshot } from './lib/autoplay.js';
import { diffSnapshot } from './lib/snapshot.js';

const SEEDS = [1, 2, 3, 4, 5];
const PATH = 'tests/snapshots/battle.json';

const data = await loadGameData();
const current = computeBattleSnapshot(data, SEEDS);
(globalThis.__labSnapshots ||= []).push({ current, path: PATH });
let saved = null;
try {
  saved = await loadJson(PATH);
} catch {
  saved = null;
}

describe('battle snapshot', () => {
  it(`${PATH}와 같음 (다르면 바뀐 줄 확인 후 --update)`, () => {
    expect(saved ? diffSnapshot(saved, current, SEEDS) : ['스냅샷 파일 없음 → node tests/run.js --update']).toEqual([]);
  });
});
