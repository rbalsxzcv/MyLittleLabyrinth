// 개발용 (localhost만): ?walk=N | ?walk=all — 런을 자동으로 진행 (헤드리스 확인용)
//   맵: 갈 수 있는 첫 칸으로 · 전투: 자동 전투(auto all) → '계속' · 아직 없는 방: 지나감
//   N개 방을 지나면 멈추고 <body data-walk="done">
import { devParams } from '../battle/devAuto.js';

const DELAY = 250;
let left = null;
let inRoom = false;

function remaining() {
  if (left === null) {
    const w = devParams().walk;
    left = w === 'all' ? 999 : Number(w) || 0;
  }
  return left;
}

/** 자동 진행 중인지 (남은 방이 있거나 방 하나를 진행 중) */
export const isWalking = () => left !== null && (left > 0 || inRoom);
/** 맵에서: 남은 방이 있으면 하나 줄이고 잠시 뒤 pick() — 없으면 끝 표시 */
export function walkMap(scene, pick) {
  inRoom = false;
  if (remaining() <= 0) {
    if (devParams().walk) globalThis.document.body.dataset.walk = 'done';
    return;
  }
  left--;
  inRoom = true;
  scene.time.delayedCall(DELAY, pick);
}

/** 방 안에서: 자동 진행 중이면 잠시 뒤 act() */
export function walkRoom(scene, act) {
  if (!isWalking()) return;
  scene.time.delayedCall(DELAY, act);
}
