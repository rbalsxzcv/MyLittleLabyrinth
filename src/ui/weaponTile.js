// 무기 판 (장비 화면 가방 · 보상 · 상점 · 무기 바꾸기 창 공용): 그림 · 이름 · 한손/양손 · 태그 칩 (+ 자루 수)
// 그림 = 에셋 id 'weapon_<무기 id>' (없으면 대체 도형)
import { BT } from '../fx/theme.js';
import { textureFor } from '../util/assetLoader.js';
import { getGameData } from '../util/gameData.js';
import { t } from '../util/i18n.js';
import { tagChips } from './tagChips.js';
import { textStyle, drawPanel } from './accessoryTile.js';
import { openSwapOverlay } from './AccessoryOverlay.js';
import { weaponDesc } from './WeaponHands.js';

const L = BT.loadout;

/**
 * @param {{id:string, hands:number, tags:string[]}} def
 * @param {{x:number, y:number, on?:boolean, fresh?:boolean, count?:number, desc?:boolean, onTap?:()=>void}} o
 *   on = 금색 테두리(장착 중 · 고름), fresh = 초록 테두리(새로 얻는 것), count > 1이면 '×n', desc = 아래에 고유 효과 설명
 * @returns {Phaser.GameObjects.Container & {setOn:(on:boolean)=>void}}
 */
export function weaponTile(scene, def, o) {
  const c = scene.add.container(o.x, o.y);
  const bg = scene.add.graphics();
  const name = t(`weapon.${def.id}.name`);
  const a = L.tileArt;
  const h = L.tileH + (o.desc ? L.tileDescH : 0);
  const artY = -h / 2 + 10 + a / 2;
  c.add([
    bg,
    scene.add.image(0, artY, textureFor(scene, `weapon_${def.id}`, { category: 'weapon', label: name, w: a, h: a })).setDisplaySize(a, a),
    scene.add.text(0, artY + a / 2 + 16, `${name} · ${t(def.hands === 2 ? 'weapon.hands.two' : 'weapon.hands.one')}`, textStyle(17)).setOrigin(0.5),
    tagChips(scene, 0, artY + a / 2 + 40, def.tags, getGameData().tags, 14),
  ]);
  if (o.desc) {
    c.add(scene.add.text(0, artY + a / 2 + 62, weaponDesc(def), { ...textStyle(14, L.descColor, BT.font.body), align: 'center', wordWrap: { width: L.tileW - 16, useAdvancedWrap: true } }).setOrigin(0.5, 0));
  }
  if (o.count > 1) c.add(scene.add.text(L.tileW / 2 - 8, -h / 2 + 6, t('weapon.count', { count: o.count }), textStyle(16, '#7affb8')).setOrigin(1, 0));
  c.setOn = (on) => drawPanel(bg, L.tileW, h, on, o.fresh ? BT.accessory.owned : undefined);
  c.setOn(!!o.on);
  if (o.onTap) {
    c.setSize(L.tileW, h).setInteractive({ useHandCursor: true });
    c.on('pointerup', o.onTap);
  }
  return c;
}

/**
 * 무기 칸이 가득일 때: 새 무기 + 가방(장착 안 한 무기)들 → 버릴 것을 누르면 onSwap(소유 목록 자리), 포기하면 onGiveUp()
 * @param {{weapons:Map, bag:Array<{id:string, index:number}>, newId:string, onSwap:(index:number)=>void, onGiveUp:()=>void}} o
 */
export function openWeaponSwap(scene, motion, { weapons, bag, newId, onSwap, onGiveUp }) {
  return openSwapOverlay(scene, motion, {
    title: t('weapon.fullTitle'),
    hint: t('weapon.fullHint'),
    newLabel: t('weapon.new'),
    giveUp: t('weapon.giveUp'),
    gap: L.tileGap,
    newTile: (x, y) => weaponTile(scene, weapons.get(newId), { x, y, fresh: true, desc: true }),
    items: bag.map((b) => ({ key: b.index, tile: (x, y, onTap) => weaponTile(scene, weapons.get(b.id), { x, y, desc: true, onTap }) })),
    onSwap,
    onGiveUp,
  });
}
