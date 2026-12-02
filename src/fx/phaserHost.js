// Phaser 공용 도구: 글꼴 불러오기 · 에셋 주소 · 모션 줄이기 · 기기 성능별 효과 양
// 이 게임은 Phaser가 화면 전체라서(가챠 게임처럼 HTML 위에 뜨는 오버레이가 아님) Game 생성은 src/main.js(1단계)가 함.
// Phaser는 index.html의 <script src="js/vendor/phaser.min.js">로 먼저 불러와서 전역 Phaser로 씀.

/** 기준 해상도 (기획서 1장: 1280×720 FIT) */
export const GAME_W = 1280;
export const GAME_H = 720;
/** 글꼴 이름 (Phaser Text에 씀). 불러오기 실패해도 시스템 한글 글꼴로 대체 */
export const FONT = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

/** 게임 루트 주소 (index.html이 있는 곳) — 이 파일이 src/fx/에 있다는 전제 */
export const GAME_ROOT = new URL('../../', import.meta.url);
/** 상대 경로('assets/...') → 절대 주소 */
export const assetUrl = (path) => (path ? new URL(path, GAME_ROOT).href : '');

let fontsPromise = null;
/** 한국어 웹 글꼴 — Phaser Text를 만들기 전에 반드시 끝나야 글자가 대체 글꼴로 굳지 않음 */
export function loadFonts() {
  fontsPromise ??= (async () => {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return;
    const faces = [
      ['700', 'Pretendard-Bold.subset.woff2'],
      ['800', 'Pretendard-ExtraBold.subset.woff2'],
    ].map(([weight, file]) => new FontFace('Pretendard', `url(${assetUrl(`assets/fonts/${file}`)}) format('woff2')`, { weight, display: 'block' }));
    await Promise.all(
      faces.map(async (f) => {
        try {
          await f.load();
          document.fonts.add(f);
        } catch (e) {
          console.warn('[fx] 글꼴을 불러오지 못했어요 (시스템 글꼴 사용)', e);
        }
      }),
    );
  })();
  return fontsPromise;
}

/** 모션 줄이기 설정 (prefers-reduced-motion) */
export const prefersReducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** 기기 성능에 따른 효과 양 (1 = 보통, 0.45 = 가벼움, 0.3 = 캔버스 렌더러) */
export function fxQuality(game) {
  const nav = globalThis.navigator ?? {};
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  const webgl = game?.renderer?.type === globalThis.Phaser?.WEBGL;
  if (!webgl) return 0.3;
  return cores <= 4 || mem <= 2 ? 0.45 : 1;
}

/** '#d9a441' → 0xd9a441 (잘못되면 fallback) */
export function hexToInt(hex, fallback) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  return m ? parseInt(m[1], 16) : fallback;
}
