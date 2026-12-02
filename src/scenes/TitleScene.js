// 타이틀: 이어하기 / 새 런 / 해금 목록 / 설정 (기획서 5장). 기능은 뒤 단계에서 연결 — 지금은 안내 토스트
// 배치: 왼쪽에 제목 · 메뉴, 오른쪽 위 전체 화면. 배경은 에셋 id 'bg_title' (없으면 대체 도형)
import { FONT, prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { createMotion } from '../fx/motion.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { toggleFullscreen } from '../util/fullscreen.js';
import { Button } from '../ui/Button.js';
import { Toast } from '../ui/Toast.js';
import { VERSION } from '../version.js';
import { randomSeed } from '../systems/rng.js';

const MENU = { x: 300, top: 330, gap: 92, w: 360, h: 72 };

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    document.body.dataset.scene = 'Title';
    const m = createMotion(this, { reduced: prefersReducedMotion() });
    this.toast = new Toast(this, m);

    this.add.image(BT.W / 2, BT.H / 2, textureFor(this, 'bg_title', { category: 'bg', label: t('asset.bg_title') })).setDisplaySize(BT.W, BT.H);

    const title = this.add
      .text(120, 150, t('game.title'), { fontFamily: FONT, fontSize: '84px', fontStyle: BT.font.bold, color: BT.color.text, stroke: BT.color.textStroke, strokeThickness: 10 })
      .setOrigin(0, 0.5);
    const sub = this.add
      .text(124, 222, t('game.subtitle'), { fontFamily: FONT, fontSize: '26px', fontStyle: BT.font.body, color: BT.color.textMid, stroke: BT.color.textStroke, strokeThickness: 4 })
      .setOrigin(0, 0.5);

    const soon = () => this.toast.show(t('title.comingSoon'));
    const items = [
      { key: 'title.continue', disabled: true, onClick: () => this.toast.show(t('title.noSave')) },
      // 2단계: 새 런 = 시험 전투 (런 구조는 6단계)
      { key: 'title.newRun', onClick: () => this.scene.start('Battle', { seed: randomSeed() }) },
      { key: 'title.unlocks', onClick: soon },
      { key: 'title.settings', onClick: soon },
    ];
    this.menu = items.map(
      (it, i) => new Button(this, { x: MENU.x, y: MENU.top + i * MENU.gap, w: MENU.w, h: MENU.h, text: t(it.key), disabled: it.disabled, onClick: it.onClick }),
    );

    if (document.fullscreenEnabled || document.webkitFullscreenEnabled) {
      new Button(this, {
        x: BT.W - 130,
        y: 56,
        w: 200,
        h: 56,
        size: 22,
        text: t('title.fullscreen'),
        onClick: async () => {
          const r = await toggleFullscreen();
          if (!r.ok) this.toast.show(t('title.fullscreenFail'));
        },
      });
    }

    this.add
      .text(BT.W - 24, BT.H - 20, t('title.version', { version: VERSION }), { fontFamily: FONT, fontSize: '20px', fontStyle: BT.font.body, color: BT.color.textDim })
      .setOrigin(1, 1);

    this.setupKeys();
    this.intro(m, [title, sub], this.menu);
  }

  /** 등장: 제목은 위에서, 메뉴는 왼쪽에서 차례로 (모션 줄이기면 바로) */
  intro(m, heads, buttons) {
    if (m.reduced) return;
    for (const o of heads) {
      const y = o.y;
      o.setAlpha(0).setY(y - 24);
      m.tween(o, { alpha: 1, y }, 'slow');
    }
    buttons.forEach((b, i) => {
      const x = b.x;
      const alpha = b.alpha;
      b.setAlpha(0).setX(x - 40);
      m.tween(b, { alpha, x }, 'base', 'out', { delay: 120 + i * 60 });
    });
  }

  /** 키보드: ↑↓로 고르고 Enter/Space로 실행 (비활성 메뉴는 건너뜀) */
  setupKeys() {
    let focus = -1;
    const enabled = () => this.menu.map((b, i) => (b.disabled ? -1 : i)).filter((i) => i >= 0);
    const move = (dir) => {
      const list = enabled();
      if (!list.length) return;
      const at = list.indexOf(focus);
      focus = at < 0 ? list[0] : list[(at + dir + list.length) % list.length];
      this.menu.forEach((b, i) => b.setFocus(i === focus));
    };
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on('keydown-UP', () => move(-1));
    kb.on('keydown-DOWN', () => move(1));
    const run = () => (focus >= 0 ? this.menu[focus].press() : move(1));
    kb.on('keydown-ENTER', run);
    kb.on('keydown-SPACE', run);
  }
}
