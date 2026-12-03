// 시작 장비 고르기 (6단계, 기획서 4장 1번): 시작 세트(무기 + 덱) 3개 중 하나 → 새 런 → 맵
// 세트 = data/starters.json (이름 starter.<id>.name). 판마다 무기 그림 · 태그 · 덱 목록
import { prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { activeTags } from '../systems/loadout.js';
import { weaponsOfLoadout } from '../systems/run/arsenal.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { Button } from '../ui/Button.js';
import { tagChips } from '../ui/tagChips.js';
import { textStyle, drawPanel } from '../ui/accessoryTile.js';
import { startRun } from './run/flow.js';
import { devParams } from './battle/devAuto.js';

const S = RT.starter;

export class StarterScene extends Phaser.Scene {
  constructor() {
    super('Starter');
  }

  create() {
    document.body.dataset.scene = 'Starter';
    const gd = getGameData();
    this.m = createMotion(this, { reduced: prefersReducedMotion() });
    this.add.image(BT.W / 2, BT.H / 2, textureFor(this, 'bg_title', { category: 'bg', label: t('asset.bg_title') })).setDisplaySize(BT.W, BT.H).setAlpha(0.35);
    this.add.text(BT.W / 2, S.titleY, t('starterPick.title'), textStyle(40)).setOrigin(0.5);
    this.add.text(BT.W / 2, S.hintY, t('starterPick.hint'), textStyle(18, BT.color.textMid, BT.font.body)).setOrigin(0.5);
    new Button(this, { x: 110, y: S.titleY, w: 180, h: 56, size: 22, text: t('starterPick.back'), onClick: () => this.scene.start('Title') });

    const list = [...gd.starters.values()];
    this.buttons = list.map((s, i) => this.panel(gd, s, BT.W / 2 + (i - (list.length - 1) / 2) * S.gap));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Title'));
    if (!this.m.reduced) this.buttons.forEach((b, i) => this.m.tween(b.panel, { alpha: { from: 0, to: 1 }, y: { from: S.y + 30, to: S.y } }, 'base', 'out', { delay: i * 80 }));
  }

  pick(id) {
    const dev = devParams();
    startRun(this, id, dev.seed);
  }

  /** 세트 판: 이름 · 무기 그림 · 태그 · 덱 목록 + 시작 버튼 */
  panel(gd, starter, x) {
    const c = this.add.container(x, S.y);
    const bg = this.add.graphics();
    drawPanel(bg, S.w, S.h, false);
    const top = -S.h / 2;
    c.add([bg, this.add.text(0, top + S.nameY, t(`starter.${starter.id}.name`), textStyle(32)).setOrigin(0.5)]);

    const ws = weaponsOfLoadout(starter.loadout, gd.weapons);
    ws.forEach((id, i) => {
      const wx = (i - (ws.length - 1) / 2) * S.artGap;
      const name = t(`weapon.${id}.name`);
      c.add([
        this.add.image(wx, top + S.artY, textureFor(this, `weapon_${id}`, { category: 'weapon', label: name, w: S.art, h: S.art })).setDisplaySize(S.art, S.art),
        this.add.text(wx, top + S.artY + S.art / 2 + 16, name, textStyle(18)).setOrigin(0.5),
      ]);
    });
    const tags = activeTags(starter.loadout, gd.weapons);
    c.add(tagChips(this, 0, top + S.chipsY, [...gd.tags.keys()].filter((id) => tags.has(id)), gd.tags));

    c.add(this.add.text(0, top + S.deckY, t('starterPick.deck', { count: starter.deck.length }), textStyle(18, BT.color.textMid)).setOrigin(0.5));
    const counts = new Map();
    for (const id of starter.deck) counts.set(id, (counts.get(id) || 0) + 1);
    [...counts].forEach(([id, count], i) => {
      const card = gd.cards.get(id);
      const color = card.tag ? gd.tags.get(card.tag)?.color ?? BT.color.text : BT.color.textMid;
      c.add(this.add.text(0, top + S.lineY + i * S.lineH, t('starterPick.cardLine', { name: t(`card.${id}.name`), count }), textStyle(17, color, BT.font.body)).setOrigin(0.5));
    });
    c.setSize(S.w, S.h).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => this.pick(starter.id));
    const b = new Button(this, { x, y: S.btnY, w: 260, h: 60, size: 22, text: t('starterPick.start'), onClick: () => this.pick(starter.id) });
    b.panel = c;
    return b;
  }
}
