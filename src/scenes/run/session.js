// 지금 진행 중인 런 (메모리 하나). 런 상태 자체는 순수 객체 — src/systems/run/run.js
// 7단계: setRun 때마다 saveStore로 자동 저장, 시작할 때 이어하기로 불러옴
import { isLocalHost } from '../battle/devAuto.js';

let current = null;

export const getRun = () => current;

export function setRun(run) {
  current = run;
  if (isLocalHost()) globalThis.__lab = { ...globalThis.__lab, run }; // 콘솔 확인용
  return run;
}

export function clearRun() {
  current = null;
}
