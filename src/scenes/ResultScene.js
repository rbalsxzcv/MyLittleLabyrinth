// 런 결과 (6단계 최소판): 클리어 / 쓰러짐 · 도달 층 · 이긴 전투 · 정예 · 보스 · 덱 수 → 타이틀로
// 7단계에서 해금 처리 · 저장 지우기가 붙음
import { prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { t } from '../util/i18n.js';
import { Button } from '../ui/Button.js';
import { textStyle } from '../ui/accessoryTile.js';
import { getRun, clearRun } from './run/session.js';

const R = RT.result;

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  create() {
    document.body.dataset.scene = 'Result';
    const run = getRun();
    if (!run) return this.scene.start('Title');
    const m = createMotion(this, { reduced: prefersReducedMotion() });
    const win = run.result === 'win';
    document.body.dataset.result = run.result || '';
    const title = this.add
      .text(BT.W / 2, R.titleY, t(win ? 'result.winTitle' : 'result.loseTitle'), { ...textStyle(68, win ? '#ffd27a' : '#ff8a8a'), strokeThickness: 10 })
      .setOrigin(0.5);
    this.add.text(BT.W / 2, R.hintY, t(win ? 'result.winHint' : 'result.loseHint'), textStyle(24, BT.color.textMid, BT.font.body)).setOrigin(0.5);
    const lines = [
      t('result.floor', { floor: run.stats.floor }),
      t('result.battles', { count: run.stats.battles }),
      t('result.elites', { count: run.stats.elites }),
      t('result.bosses', { count: run.stats.bosses }),
      t('result.deck', { count: run.deck.length }),
    ];
    lines.forEach((s, i) => this.add.text(BT.W / 2, R.statY + i * R.statGap, s, textStyle(26)).setOrigin(0.5));
    const toTitle = () => {
      clearRun();
      this.scene.start('Title');
    };
    new Button(this, { x: BT.W / 2, y: R.btnY, w: 300, h: 72, text: t('result.toTitle'), onClick: toTitle });
    this.input.keyboard?.on('keydown-ENTER', toTitle);
    if (!m.reduced) m.tween(title, { scale: { from: 1.4, to: 1 } }, 'slow', 'pop');
  }
}
