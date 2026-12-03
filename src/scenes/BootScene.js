// Boot: manifest 그림 · 아이콘을 불러오고 공용 텍스처(입자 · 아이콘 · 숫자 글꼴)를 만든 뒤 Title로
// 글꼴 · 문구 · manifest는 src/main.js가 Game을 만들기 전에 이미 불러옴
import { BT } from '../fx/theme.js';
import { ensureFxTextures, ensureBattleTextures } from '../fx/textures.js';
import { ensureNumberFonts } from '../fx/numberFont.js';
import { preloadBattleIcons, ensureBattleIcons } from '../fx/icons.js';
import { queueAssets } from '../util/assetLoader.js';
import { devParams } from './battle/devAuto.js';
import { startRun } from './run/flow.js';
import { startDevRoom } from './run/devRun.js';
import { getGameData } from '../util/gameData.js';

const BAR = { w: 480, h: 10 };

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // 진행 막대 (그림이 많아지면 의미가 생김 — 지금은 거의 바로 끝남)
    const x = (BT.W - BAR.w) / 2;
    const y = BT.H / 2;
    this.add.rectangle(x, y, BAR.w, BAR.h, BT.color.panel).setOrigin(0, 0.5);
    const fill = this.add.rectangle(x, y, 0, BAR.h, BT.color.gold).setOrigin(0, 0.5);
    this.load.on('progress', (p) => fill.setSize(BAR.w * p, BAR.h));

    queueAssets(this);
    preloadBattleIcons(this);
  }

  create() {
    ensureFxTextures(this);
    ensureBattleTextures(this, { hand: { w: BT.card.w, h: BT.card.h } }, { radius: BT.card.radius });
    ensureBattleIcons(this);
    ensureNumberFonts(this);
    const dev = devParams(); // localhost: ?scene=battle → 바로 전투
    if (dev.scene === 'battle') this.scene.start('Battle', { seed: dev.seed, starter: dev.starter, hands: dev.hands, accessories: dev.accessories });
    else if (dev.scene === 'loadout') this.scene.start('Loadout', { starter: dev.starter, accessories: dev.accessories });
    else if (dev.scene === 'starter') this.scene.start('Starter');
    else if (dev.scene === 'room') startDevRoom(this, dev, new URLSearchParams(location.search));
    else if (dev.scene === 'map') startRun(this, getGameData().starters.has(dev.starter) ? dev.starter : [...getGameData().starters.keys()][0], dev.seed);
    else this.scene.start('Title');
  }
}
