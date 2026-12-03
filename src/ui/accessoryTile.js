// 장신구 공용 그리기 (5단계): 설명 문구 · 그림 · 고르기 판(타일)
// 그림 = 에셋 id 'accessory_<장신구 id>' (없으면 대체 도형 — assetLoader 'accessory' 색)
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';

const AT = BT.accessory.tile;

/** 장신구 고유 효과 설명 (ko.json accessory.<id>.desc, {자리} = passives 칸 · {tag} {tag2}는 태그 이름으로) */
export function accessoryDesc(def) {
  const p = Object.assign({}, ...(def.passives || []));
  for (const k of ['tag', 'tag2']) if (p[k]) p[k] = t(`tag.${p[k]}`);
  return t(`accessory.${def.id}.desc`, p);
}

export const accessoryTip = (def) => t('accessory.tip', { name: t(`accessory.${def.id}.name`), desc: accessoryDesc(def) });

/** 장신구 그림 (size × size) */
export function accessoryArt(scene, id, x, y, size) {
  const name = t(`accessory.${id}.name`);
  return scene.add.image(x, y, textureFor(scene, `accessory_${id}`, { category: 'accessory', label: name, w: size, h: size })).setDisplaySize(size, size);
}

export const textStyle = (size, color = BT.color.text, weight = BT.font.bold) => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: weight, color, stroke: BT.color.textStroke, strokeThickness: 4 });

/** 둥근 판 (on = 금색 테두리, line = 테두리 색 직접) */
export function drawPanel(g, w, h, on, line) {
  g.clear();
  g.fillStyle(BT.color.panel, 0.95).fillRoundedRect(-w / 2, -h / 2, w, h, BT.radius.panel);
  g.lineStyle(on || line ? 4 : 2, line ?? (on ? BT.color.gold : BT.color.panelLine), 1).strokeRoundedRect(-w / 2, -h / 2, w, h, BT.radius.panel);
}

/**
 * 고르기 판: 그림 · 이름 · 설명. 누르면 onTap
 * @param {{x:number, y:number, owned?:boolean, fresh?:boolean, onTap?:()=>void}} o owned = 이미 가진 것 (초록 테두리 + '가진 것'), fresh = 새로 얻는 것 (초록 테두리만)
 * @returns {Phaser.GameObjects.Container}
 */
export function accessoryTile(scene, def, o) {
  const c = scene.add.container(o.x, o.y);
  const bg = scene.add.graphics();
  drawPanel(bg, AT.w, AT.h, false, o.owned || o.fresh ? BT.accessory.owned : undefined);
  const artY = -AT.h / 2 + 10 + AT.art / 2;
  c.add([
    bg,
    accessoryArt(scene, def.id, 0, artY, AT.art),
    scene.add.text(0, artY + AT.art / 2 + 14, t(`accessory.${def.id}.name`), textStyle(19)).setOrigin(0.5),
    scene.add
      .text(0, artY + AT.art / 2 + 30, accessoryDesc(def), { ...textStyle(AT.desc, BT.loadout.descColor, BT.font.body), align: 'center', wordWrap: { width: AT.wrap, useAdvancedWrap: true } })
      .setOrigin(0.5, 0),
  ]);
  if (o.owned) c.add(scene.add.text(AT.w / 2 - 8, -AT.h / 2 + 6, t('accessory.owned'), textStyle(14, '#7affb8')).setOrigin(1, 0));
  if (o.onTap) {
    c.setSize(AT.w, AT.h).setInteractive({ useHandCursor: true });
    c.on('pointerup', o.onTap);
  }
  return c;
}
