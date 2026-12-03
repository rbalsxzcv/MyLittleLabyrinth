// 장신구 창 (5단계): 화면 전체를 덮는 어두운 판 위에
//  - 고르기(openAccessoryPicker): 모든 장신구 판 → 누르면 onPick(id). 장비 화면의 시험용 (6단계 보상 · 상점은 후보 몇 개만 넘겨서 씀)
//  - 바꾸기(openAccessorySwap): 칸이 가득일 때 새 장신구 + 지금 장신구들 → 버릴 것을 누르면 onSwap(index), 포기하면 onGiveUp()
//    바꾸기 창 틀은 openSwapOverlay — 무기 바꾸기(ui/weaponTile.js openWeaponSwap)도 같이 씀
// 둘 다 { close() }를 돌려줌. 아래 화면은 어두운 판이 입력을 막음
import { BT } from '../fx/theme.js';
import { t } from '../util/i18n.js';
import { Button } from './Button.js';
import { accessoryTile, textStyle } from './accessoryTile.js';

const AC = BT.accessory;

export function overlay(scene, motion) {
  const c = scene.add.container(0, 0).setDepth(BT.depth.info);
  c.add(scene.add.rectangle(BT.W / 2, BT.H / 2, BT.W, BT.H, BT.color.black, AC.dim).setInteractive());
  if (!motion.reduced) motion.tween(c, { alpha: { from: 0, to: 1 } }, 'fast', 'out');
  return { c, close: () => c.destroy() };
}

/** 한 줄에 n개 가운데 정렬 x */
const rowX = (i, n) => BT.W / 2 + (i - (n - 1) / 2) * AC.tile.gap;

/**
 * @param {{defs:Map<string,object>, owned:string[], onPick:(id:string)=>void, onClose?:()=>void}} o
 */
export function openAccessoryPicker(scene, motion, { defs, owned, onPick, onClose }) {
  const ov = overlay(scene, motion);
  const P = AC.picker;
  ov.c.add([
    scene.add.text(BT.W / 2, P.titleY, t('accessory.pickTitle'), textStyle(36)).setOrigin(0.5),
    scene.add.text(BT.W / 2, P.hintY, t('accessory.pickHint'), textStyle(18, BT.color.textMid, BT.font.body)).setOrigin(0.5),
  ]);
  const list = [...defs.values()];
  const perRow = Math.ceil(list.length / P.rowY.length);
  list.forEach((def, i) => {
    const row = Math.floor(i / perRow);
    const n = Math.min(perRow, list.length - row * perRow);
    ov.c.add(accessoryTile(scene, def, { x: rowX(i % perRow, n), y: P.rowY[row], owned: owned.includes(def.id), onTap: () => onPick(def.id) }));
  });
  const close = () => {
    ov.close();
    onClose?.();
  };
  ov.c.add(new Button(scene, { x: BT.W / 2, y: P.closeY, w: 240, h: 64, size: 24, text: t('accessory.close'), onClick: close }));
  return { close: ov.close };
}

/**
 * @param {{defs:Map<string,object>, list:string[], newId:string, onSwap:(index:number)=>void, onGiveUp:()=>void}} o
 */
export function openAccessorySwap(scene, motion, { defs, list, newId, onSwap, onGiveUp }) {
  return openSwapOverlay(scene, motion, {
    title: t('accessory.fullTitle'),
    hint: t('accessory.fullHint'),
    newLabel: t('accessory.new'),
    giveUp: t('accessory.giveUp'),
    gap: AC.tile.gap,
    newTile: (x, y) => accessoryTile(scene, defs.get(newId), { x, y, fresh: true }),
    items: list.map((id, i) => ({ key: i, tile: (x, y, onTap) => accessoryTile(scene, defs.get(id), { x, y, onTap }) })),
    onSwap,
    onGiveUp,
  });
}

/**
 * 바꾸기 창 틀: 제목 · 안내 · 새 것(newTile) · 지금 것들(items) · 포기 버튼
 * @param {{title:string, hint:string, newLabel:string, giveUp:string, gap:number, newTile:(x:number, y:number)=>object,
 *          items:Array<{key:any, tile:(x:number, y:number, onTap:()=>void)=>object}>, onSwap:(key:any)=>void, onGiveUp:()=>void}} o
 */
export function openSwapOverlay(scene, motion, o) {
  const ov = overlay(scene, motion);
  const S = AC.swap;
  ov.c.add([
    scene.add.text(BT.W / 2, S.titleY, o.title, textStyle(36)).setOrigin(0.5),
    scene.add.text(BT.W / 2, S.hintY, o.hint, textStyle(18, BT.color.textMid, BT.font.body)).setOrigin(0.5),
    scene.add.text(BT.W / 2, S.newLabelY, o.newLabel, textStyle(20, '#7affb8')).setOrigin(0.5),
    o.newTile(BT.W / 2, S.newY),
  ]);
  const n = o.items.length;
  o.items.forEach((it, i) => {
    const x = BT.W / 2 + (i - (n - 1) / 2) * o.gap;
    ov.c.add(
      it.tile(x, S.listY, () => {
        ov.close();
        o.onSwap(it.key);
      }),
    );
  });
  const giveUp = () => {
    ov.close();
    o.onGiveUp();
  };
  ov.c.add(new Button(scene, { x: BT.W / 2, y: S.giveUpY, w: 280, h: 64, size: 24, text: o.giveUp, onClick: giveUp }));
  return { close: ov.close };
}
