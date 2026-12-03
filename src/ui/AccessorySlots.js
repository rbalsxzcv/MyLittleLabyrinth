// 장신구 칸 줄 (5단계, 장비 화면 — 6단계 맵 화면에서도 씀): '장신구 n/칸' + 칸 max개 + '장신구 고르기' 버튼
// 칸을 누르면 onSlot(index) (장비 화면 = 빼기), 버튼은 onPick()
import { BT } from '../fx/theme.js';
import { t } from '../util/i18n.js';
import { Button } from './Button.js';
import { accessoryArt, drawPanel, textStyle } from './accessoryTile.js';

const AS = BT.accessory.slot;

export class AccessorySlots {
  /** @param {Phaser.Scene} scene  @param {{y:number, max:number, onSlot:(index:number)=>void, onPick?:(()=>void)|null}} o  onPick 없음 = 보기만 (런의 장비 화면) */
  constructor(scene, o) {
    this.scene = scene;
    this.o = o;
    this.label = scene.add.text(AS.labelX, o.y - 12, '', textStyle(20)).setOrigin(1, 0.5);
    scene.add.text(AS.labelX, o.y + 14, t(o.onPick ? 'accessory.removeHint' : 'accessory.tapHint'), textStyle(14, BT.color.textDim, BT.font.body)).setOrigin(1, 0.5);
    this.slots = Array.from({ length: o.max }, (_, i) => {
      const x = BT.W / 2 + (i - (o.max - 1) / 2) * AS.gap;
      const bg = scene.add.graphics({ x, y: o.y });
      drawPanel(bg, AS.w, AS.h, false);
      const content = scene.add.container(x, o.y);
      const zone = scene.add.zone(x, o.y, AS.w, AS.h).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => o.onSlot(i));
      return content;
    });
    if (o.onPick) new Button(scene, { x: AS.pickX, y: o.y, w: 200, h: AS.h, size: 22, text: t('accessory.pick'), onClick: () => o.onPick() });
  }

  /** @param {string[]} list 장신구 id (칸 순서) */
  set(list) {
    this.label.setText(t('accessory.slots', { count: list.length, max: this.o.max }));
    this.slots.forEach((content, i) => {
      content.removeAll(true);
      const id = list[i];
      if (!id) {
        content.add(this.scene.add.text(0, 0, t('accessory.empty'), textStyle(18, BT.color.textDim)).setOrigin(0.5));
        return;
      }
      const artX = -AS.w / 2 + 10 + AS.art / 2;
      content.add([accessoryArt(this.scene, id, artX, 0, AS.art), this.scene.add.text(artX + AS.art / 2 + 10, 0, t(`accessory.${id}.name`), textStyle(19)).setOrigin(0, 0.5)]);
    });
  }
}
