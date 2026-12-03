// 전투 왼쪽 위 장신구 아이콘 줄 (5단계). 누르면 onTap(장신구 id) → 장면이 이름 · 설명 토스트
// pulse(id) = 고유 효과 발동 (전투 이벤트 passive, source 'accessory')
import { BT } from '../fx/theme.js';
import { accessoryArt } from './accessoryTile.js';

const AB = BT.accessory.bar;

export class AccessoryBar {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} motion createMotion 결과
   * @param {{ids:string[], onTap?:(id:string)=>void}} o
   */
  constructor(scene, motion, { ids, onTap }) {
    this.m = motion;
    this.icons = new Map();
    ids.forEach((id, i) => {
      const x = AB.x + i * AB.gap;
      const icon = accessoryArt(scene, id, x, AB.y, AB.size).setDepth(BT.depth.top);
      this.icons.set(id, icon);
      const zone = scene.add.zone(x, AB.y, AB.gap, AB.size + 8).setInteractive({ useHandCursor: true }).setDepth(BT.depth.top);
      zone.on('pointerdown', () => onTap?.(id));
    });
  }

  /** 발동: 아이콘이 톡 커졌다 돌아옴 */
  async pulse(id) {
    const icon = this.icons.get(id);
    if (!icon || this.m.reduced) return;
    const s = AB.size / icon.width;
    this.m.kill(icon);
    await this.m.tween(icon, { scale: s * AB.pulse }, 'fast', 'out');
    await this.m.tween(icon, { scale: s }, 'base', 'pop');
  }
}
