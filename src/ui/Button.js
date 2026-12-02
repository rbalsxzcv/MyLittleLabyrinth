// 글자 버튼 (둥근 사각형 + 글자). 마우스 · 터치는 Phaser 포인터 하나로 같이 처리
// - 누른 채로 버튼 밖으로 나가서 떼면 취소 (실수 방지)
// - setFocus(true)로 키보드 선택 표시, press()로 키보드 Enter 실행
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';

const STYLE = {
  fill: 0x1d1530,
  fillHover: 0x2a1f45,
  line: 0x4b3a78,
  lineFocus: 0xffc23d,
  disabledAlpha: 0.45,
};

export class Button extends Phaser.GameObjects.Container {
  /**
   * @param {Phaser.Scene} scene
   * @param {{x:number, y:number, w?:number, h?:number, text:string, size?:number, onClick?:Function, disabled?:boolean}} o
   */
  constructor(scene, o) {
    super(scene, o.x, o.y);
    this.w = o.w ?? 320;
    this.h = o.h ?? 72;
    this.onClick = o.onClick;
    this.disabled = !!o.disabled;
    this.hover = false;
    this.focused = false;
    this.pressed = false;

    this.bg = scene.add.graphics();
    this.label = scene.add
      .text(0, 0, o.text, { fontFamily: FONT, fontSize: `${o.size ?? 28}px`, fontStyle: BT.font.bold, color: BT.color.text, stroke: BT.color.textStroke, strokeThickness: 4 })
      .setOrigin(0.5);
    this.add([this.bg, this.label]);
    // 터치 대상은 보이는 크기보다 작아지지 않게 (최소 BT.minTouch)
    const hitH = Math.max(this.h, BT.minTouch);
    this.setSize(this.w, hitH);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => this.setHover(true));
    this.on('pointerout', () => {
      this.setHover(false);
      this.pressed = false;
      this.draw();
    });
    this.on('pointerdown', () => {
      if (this.disabled) return;
      this.pressed = true;
      this.draw();
    });
    this.on('pointerup', () => {
      const was = this.pressed;
      this.pressed = false;
      this.draw();
      if (was) this.press();
    });
    this.draw();
    scene.add.existing(this);
  }

  setHover(on) {
    this.hover = on;
    this.draw();
  }

  setFocus(on) {
    this.focused = on;
    this.draw();
    return this;
  }

  setDisabled(on) {
    this.disabled = on;
    this.draw();
    return this;
  }

  setText(text) {
    this.label.setText(text);
    return this;
  }

  /** 실행 (클릭 · 키보드 Enter 공용). 비활성이면 onClick에 disabled 표시만 넘김 */
  press() {
    this.onClick?.({ disabled: this.disabled, button: this });
  }

  draw() {
    const g = this.bg;
    const active = !this.disabled && (this.hover || this.focused);
    g.clear();
    g.fillStyle(active ? STYLE.fillHover : STYLE.fill, 0.92);
    g.fillRoundedRect(-this.w / 2, -this.h / 2, this.w, this.h, BT.radius.panel);
    g.lineStyle(this.focused && !this.disabled ? 3 : 2, this.focused && !this.disabled ? STYLE.lineFocus : STYLE.line, 1);
    g.strokeRoundedRect(-this.w / 2, -this.h / 2, this.w, this.h, BT.radius.panel);
    this.setAlpha(this.disabled ? STYLE.disabledAlpha : 1);
    this.setScale(this.pressed ? 0.97 : 1);
  }
}
