// 런 화면 위 막대 (맵 · 보상 · 상점 · 휴식 · 이벤트): 체력 · 골드 · 층 · 장신구 아이콘 + 오른쪽 버튼(덱 · 장비 등)
// set(run)으로 다시 그림. 장신구 아이콘을 누르면 onAccessory(id)
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { iconKey } from '../fx/icons.js';
import { t } from '../util/i18n.js';
import { Button } from './Button.js';
import { accessoryArt, textStyle } from './accessoryTile.js';

const H = RT.hud;

export class RunHud {
  /**
   * @param {Phaser.Scene} scene
   * @param {{onAccessory?:(id:string)=>void, buttons?:Array<{text:string, onClick:Function}>}} o 버튼은 오른쪽부터
   */
  constructor(scene, o = {}) {
    this.scene = scene;
    this.o = o;
    const d = BT.depth.top;
    const s = scene;
    s.add.rectangle(BT.W / 2, H.y, BT.W, H.h, BT.color.dark, 0.85).setDepth(d - 1);
    s.add.image(H.hpX, H.y, iconKey(s, 'hp')).setDisplaySize(H.icon, H.icon).setTint(BT.color.hpLow).setDepth(d);
    this.hp = s.add.text(H.hpX + 24, H.y, '', textStyle(H.font)).setOrigin(0, 0.5).setDepth(d);
    s.add.image(H.goldX, H.y, iconKey(s, 'coin')).setDisplaySize(H.icon, H.icon).setTint(BT.color.gold).setDepth(d);
    this.gold = s.add.text(H.goldX + 24, H.y, '', textStyle(H.font, RT.gold)).setOrigin(0, 0.5).setDepth(d);
    this.floor = s.add.text(H.floorX, H.y, '', textStyle(H.font, BT.color.textMid)).setOrigin(0, 0.5).setDepth(d);
    this.acc = s.add.container(0, 0).setDepth(d);
    (o.buttons || []).forEach((b, i) => {
      new Button(s, { x: H.btnRight - H.btnW / 2 - i * H.btnGap, y: H.y, w: H.btnW, h: H.btnH, size: 20, text: b.text, onClick: b.onClick }).setDepth(d);
    });
  }

  set(run) {
    this.hp.setText(t('run.hp', { hp: run.hp, max: run.maxHp }));
    this.gold.setText(t('run.gold', { gold: run.gold }));
    this.floor.setText(run.stats.floor ? t('run.floor', { floor: run.stats.floor }) : t('run.entrance'));
    this.acc.removeAll(true);
    run.accessories.forEach((id, i) => {
      const x = H.accX + i * H.accGap;
      const icon = accessoryArt(this.scene, id, x, H.y, H.accSize);
      this.acc.add(icon);
      if (this.o.onAccessory) {
        icon.setInteractive({ useHandCursor: true });
        icon.on('pointerup', () => this.o.onAccessory(id));
      }
    });
    return this;
  }
}
