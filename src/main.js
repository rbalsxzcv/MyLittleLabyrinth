// 게임 시작점: 글꼴 · 문구 · 에셋 목록 · 게임 데이터를 먼저 불러온 뒤 Phaser.Game 생성 (1280×720, Scale.FIT + 가운데 정렬)
// Phaser는 index.html의 <script src="js/vendor/phaser.min.js">가 전역으로 먼저 불러옴
import { GAME_W, GAME_H, loadFonts } from './fx/phaserHost.js';
import { BT } from './fx/theme.js';
import { loadLocale, applyDom, t } from './util/i18n.js';
import { loadManifest } from './util/assetLoader.js';
import { loadGameData } from './util/gameData.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { BattleScene } from './scenes/BattleScene.js';
import { LoadoutScene } from './scenes/LoadoutScene.js';
import { StarterScene } from './scenes/StarterScene.js';
import { MapScene } from './scenes/MapScene.js';
import { ResultScene } from './scenes/ResultScene.js';
import { RewardScene } from './scenes/RewardScene.js';
import { ShopScene } from './scenes/ShopScene.js';
import { RestScene } from './scenes/RestScene.js';
import { EventScene } from './scenes/EventScene.js';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const params = new URLSearchParams(location.search);

function showBootError(e) {
  console.error('[boot] 시작 실패', e);
  document.getElementById('boot-screen')?.classList.add('done');
  const el = document.getElementById('boot-error');
  if (!el) return;
  // 문구 파일을 못 읽었으면 키가 그대로 나오므로 영어 한 줄로 대신
  const text = t('boot.error');
  el.textContent = text === 'boot.error' ? 'Failed to load the game. Please reload.' : text;
  el.hidden = false;
}

async function start() {
  await Promise.all([loadFonts(), loadLocale('ko'), loadManifest(), loadGameData()]);
  applyDom();
  document.title = t('game.title');

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: BT.color.bg,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 2 },
    render: { antialias: true, roundPixels: false },
    disableContextMenu: true,
    banner: false,
    // 헤드리스 브라우저 자동 확인용 (requestAnimationFrame이 안 도는 환경) — 내 컴퓨터에서만
    fps: isLocal && params.get('loop') === 'timeout' ? { forceSetTimeOut: true, target: 60 } : undefined,
    scene: [BootScene, TitleScene, StarterScene, MapScene, BattleScene, RewardScene, ShopScene, RestScene, EventScene, ResultScene, LoadoutScene],
  });
  game.events.once('ready', () => document.getElementById('boot-screen')?.classList.add('done'));

  // 회전 직후 크기가 늦게 반영되는 기기가 있어 한 번 더 맞춤 (원본: MylittleGachaGame js/core/stage.js refit)
  const refit = () => setTimeout(() => game.scale.refresh(), 250);
  window.addEventListener('orientationchange', refit);
  window.visualViewport?.addEventListener('resize', refit);
  document.addEventListener('fullscreenchange', refit);

  if (isLocal) globalThis.__lab = { game }; // 콘솔에서 확인용
}

start().catch(showBootError);
