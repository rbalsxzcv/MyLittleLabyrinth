// 런 화면 흐름: 새 런 → 맵 → 방(종류별 씬) → 맵 … → 결과
// 규칙(상태 바꾸기)은 src/systems/run/run.js, 여기서는 런을 세션에 넣고 알맞은 씬을 엶
import { randomSeed } from '../../systems/rng.js';
import { createRun, enterNode, leaveRoom } from '../../systems/run/run.js';
import { getGameData } from '../../util/gameData.js';
import { getRun, setRun } from './session.js';

// 방 종류 → 씬 (없는 종류는 아직 안 만든 방 — 맵이 안내하고 지나감). 보상이 놓인 방(room.rewards — 전투 뒤 · 보물)은 Reward
const SCENE_OF = { battle: 'Battle', elite: 'Battle', boss: 'Battle', shop: 'Shop', rest: 'Rest' };

export const hasRoomScene = (type) => !!SCENE_OF[type] || type === 'treasure';

/** 새 런을 만들고 맵으로 */
export function startRun(scene, starterId, seed = randomSeed()) {
  setRun(createRun({ data: getGameData(), starterId, seed }));
  scene.scene.start('Map');
}

/** 칸에 들어가기 → 성공하면 새 런 (못 가는 칸이면 null) */
export function enterRoom(nodeId) {
  const next = enterNode(getRun(), getGameData(), nodeId);
  return next ? setRun(next) : null;
}

/** 지금 방의 씬을 엶 (런이 끝났으면 결과, 방이 없으면 맵) */
export function goToRoom(scene) {
  const run = getRun();
  if (!run) return scene.scene.start('Title');
  if (run.result) return scene.scene.start('Result');
  const name = run.room && (run.room.rewards ? 'Reward' : SCENE_OF[run.room.type]);
  scene.scene.start(name || 'Map', { run: true });
}

/** 방을 나가 맵으로 */
export function backToMap(scene) {
  const run = getRun();
  if (run?.room) setRun(leaveRoom(run));
  scene.scene.start(run?.result ? 'Result' : 'Map');
}
