// 화면 아래쪽 짧은 안내 ("다음 단계에서 열려요" 등). 장면마다 하나, 새 안내가 오면 앞의 것을 바꿈
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';

const HOLD_MS = 1600;

export class Toast {
  /** @param {Phaser.Scene} scene  @param {ReturnType<import('../fx/motion.js').createMotion>} motion */
  constructor(scene, motion) {
    this.scene = scene;
    this.m = motion;
    this.box = scene.add.container(BT.W / 2, BT.H - 72).setDepth(BT.depth.top).setAlpha(0);
    this.bg = scene.add.graphics();
    this.text = scene.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '24px', fontStyle: BT.font.body, color: BT.color.text, align: 'center' })
      .setOrigin(0.5);
    this.box.add([this.bg, this.text]);
    this.timer = null;
  }

  show(message) {
    this.text.setText(message);
    const w = Math.min(BT.W - 80, this.text.width + 64);
    const h = this.text.height + 28;
    this.bg.clear();
    this.bg.fillStyle(BT.color.panel, 0.94);
    this.bg.fillRoundedRect(-w / 2, -h / 2, w, h, BT.radius.panel);
    this.bg.lineStyle(2, BT.color.panelLine, 1);
    this.bg.strokeRoundedRect(-w / 2, -h / 2, w, h, BT.radius.panel);
    this.timer?.remove();
    this.box.setY(BT.H - 60);
    this.m.tween(this.box, { alpha: 1, y: BT.H - 72 }, 'fast');
    this.timer = this.scene.time.delayedCall(HOLD_MS, () => this.m.tween(this.box, { alpha: 0 }, 'base'));
  }
}
