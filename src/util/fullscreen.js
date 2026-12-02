// 전체 화면 + 가로 고정(안드로이드 크롬만). iOS 사파리는 둘 다 안 됨 → 세로 안내 오버레이(index.html)와 홈 화면 추가로 대응
// 원본: MylittleGachaGame js/core/stage.js (전체 화면 함수만 — 화면 맞춤은 Phaser Scale.FIT이 함)

export function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

/** 전체화면 전환. 결과: {ok, reason?} — reason: 'unsupported' | 'denied' */
export async function enterFullscreen() {
  const el = document.documentElement;
  const request = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!request) return { ok: false, reason: 'unsupported' };
  try {
    await request.call(el, { navigationUI: 'hide' });
  } catch (e) {
    console.warn('[fullscreen] 전체화면 실패', e);
    return { ok: false, reason: 'denied' };
  }
  // 가로 고정은 안드로이드 크롬에서만 동작. 실패해도 문제 없음
  try {
    await screen.orientation?.lock?.('landscape');
  } catch (e) {
    console.info('[fullscreen] 화면 방향 고정 미지원', e?.message);
  }
  return { ok: true };
}

export async function exitFullscreen() {
  try {
    screen.orientation?.unlock?.();
  } catch {}
  try {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) await exit.call(document);
  } catch {}
}

export async function toggleFullscreen() {
  if (isFullscreen()) {
    await exitFullscreen();
    return { ok: true, exited: true };
  }
  return enterFullscreen();
}
