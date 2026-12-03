// 맵 화면 (6단계): 12층 갈림길에서 다음 칸을 골라 들어감. 그리기는 ui/MapView.js, 규칙은 systems/run/run.js
// 위 막대 = 체력 · 골드 · 층 · 장신구, 아래 = 칸 종류 범례
import { FONT, prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { iconKey } from '../fx/icons.js';
import { availableNodes } from '../systems/run/run.js';
import { NODE_TYPES } from '../systems/run/map.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { Toast } from '../ui/Toast.js';
import { RunHud } from '../ui/RunHud.js';
import { MapView } from '../ui/MapView.js';
import { accessoryTip } from '../ui/accessoryTile.js';
import { openDeckOverlay } from '../ui/DeckOverlay.js';
import { getRun } from './run/session.js';
import { enterRoom, goToRoom, hasRoomScene, backToMap } from './run/flow.js';
import { walkMap } from './run/devWalk.js';
import { devParams } from './battle/devAuto.js';

const M = RT.map;
let devOpened = false;

export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create() {
    document.body.dataset.scene = 'Map';
    const run = getRun();
    if (!run || run.result || run.room) return goToRoom(this); // 런 없음 → 타이틀, 끝 → 결과, 방 안 → 그 방
    const gd = getGameData();
    this.m = createMotion(this, { reduced: prefersReducedMotion() });
    this.busy = false;
    this.add.image(BT.W / 2, BT.H / 2, textureFor(this, 'bg_map', { category: 'bg', label: t('asset.bg_map') })).setDisplaySize(BT.W, BT.H).setAlpha(0.35);
    this.toast = new Toast(this, this.m);
    this.overlay = null;
    const buttons = [
      { text: t('map.loadout'), onClick: () => !this.overlay && this.scene.start('Loadout', { mode: 'run' }) },
      { text: t('map.deck'), onClick: () => this.openDeck() },
    ];
    this.hud = new RunHud(this, { onAccessory: (id) => this.toast.show(accessoryTip(gd.accessories.get(id))), buttons }).set(run);
    this.add.text(BT.W / 2, M.hintY, t('map.hint'), { fontFamily: FONT, fontSize: '20px', fontStyle: BT.font.body, color: BT.color.textMid }).setOrigin(0.5);

    this.available = availableNodes(run);
    this.view = new MapView(this, this.m, { run, available: this.available, onTap: (id) => this.tap(id) });
    this.legend();
    walkMap(this, () => this.tap(this.available[0]));
    const dev = devParams(); // localhost: &open=deck | loadout
    if (dev.open && !devOpened) {
      devOpened = true; // 한 번만 (장비 화면에서 돌아와도 다시 안 엶)
      if (dev.open === 'deck') this.openDeck();
      else if (dev.open === 'loadout') this.scene.start('Loadout', { mode: 'run' });
    }
  }

  openDeck() {
    if (this.overlay) return;
    const run = getRun();
    this.overlay = openDeckOverlay(this, this.m, { deck: run.deck, title: t('deck.title', { count: run.deck.length }), onClose: () => (this.overlay = null) });
  }

  tap(id) {
    if (this.busy || this.overlay) return;
    const node = getRun().map.nodes[id];
    const room = t(`node.${node.type}`);
    if (!this.available.includes(id)) return this.toast.show(t('map.cantGo', { room }));
    this.busy = true;
    const run = enterRoom(id);
    if (!run) return (this.busy = false);
    if (hasRoomScene(run.room.type)) return goToRoom(this);
    // 아직 안 만든 방: 안내하고 지나감
    this.toast.show(t('map.notYet', { room }));
    this.time.delayedCall(BT.motion.dramatic, () => backToMap(this));
  }

  /** 아래 범례: 아이콘 + 종류 이름 */
  legend() {
    const n = NODE_TYPES.length;
    NODE_TYPES.forEach((type, i) => {
      const x = BT.W / 2 + (i - (n - 1) / 2) * M.legendGap;
      const spec = RT.node[type];
      this.add.image(x - 30, M.legendY, iconKey(this, spec.icon)).setDisplaySize(M.legendIcon, M.legendIcon).setTint(spec.color);
      this.add.text(x - 12, M.legendY, t(`node.${type}`), { fontFamily: FONT, fontSize: '18px', fontStyle: BT.font.body, color: BT.color.textMid }).setOrigin(0, 0.5);
    });
  }
}
