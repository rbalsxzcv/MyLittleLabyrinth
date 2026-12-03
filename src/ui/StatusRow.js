// 상태 아이콘 줄: 아이콘(색 = data/statuses.json) + 수치. 적은 체력 막대 아래, 나는 체력 막대 위 (4단계)
// 누르면 onTap(id, 수치) → 장면이 이름 · 설명을 토스트로
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { iconKey } from '../fx/icons.js';

const SR = BT.statusRow;
const hex = (s) => parseInt(String(s).replace('#', ''), 16);

export class StatusRow {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} motion createMotion 결과
   * @param {{x:number, y:number, align?:'left'|'center', depth:number, defs:Map<string,{icon:string, color:string}>, onTap?:(id:string, value:number)=>void}} o
   */
  constructor(scene, motion, o) {
    this.scene = scene;
    this.m = motion;
    this.o = o;
    this.values = {};
    this.items = new Map(); // id → { c, zone }
  }

  /** 상태 하나 바꾸기 (0이면 지움) → 줄 다시 그림, 바뀐 아이콘은 톡 튐 */
  set(id, value) {
    if (value > 0) this.values[id] = value;
    else delete this.values[id];
    this.draw();
    const it = this.items.get(id);
    if (it && !this.m.reduced) this.m.tween(it.c, { scale: { from: 1.45, to: 1 } }, 'base', 'pop');
  }

  draw() {
    for (const it of this.items.values()) {
      it.c.destroy();
      it.zone.destroy();
    }
    this.items.clear();
    const ids = [...this.o.defs.keys()].filter((id) => this.values[id] > 0); // 데이터 순서대로
    const n = ids.length;
    ids.forEach((id, i) => {
      const x = this.o.align === 'center' ? this.o.x + (i - (n - 1) / 2) * SR.gap : this.o.x + i * SR.gap;
      const def = this.o.defs.get(id);
      const c = this.scene.add.container(x, this.o.y).setDepth(this.o.depth);
      c.add([
        this.scene.add.image(0, 0, iconKey(this.scene, def.icon)).setDisplaySize(SR.size, SR.size).setTint(hex(def.color)),
        this.scene.add
          .text(SR.size / 2 - 2, SR.size / 2 - 4, String(this.values[id]), { fontFamily: FONT, fontSize: `${SR.font}px`, fontStyle: BT.font.bold, color: BT.color.text, stroke: BT.color.textStroke, strokeThickness: 4 })
          .setOrigin(1, 0.5),
      ]);
      const zone = this.scene.add.zone(x, this.o.y, SR.gap, SR.size + 8).setInteractive({ useHandCursor: true }).setDepth(this.o.depth);
      zone.on('pointerdown', () => this.o.onTap?.(id, this.values[id]));
      this.items.set(id, { c, zone });
    });
  }
}
