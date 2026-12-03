// 덱 창 (6단계): 화면을 덮는 판 위에 덱 카드 격자 (한 쪽에 perRow × 2장, 이전/다음 쪽)
//  - 보기: 맵의 '덱' 버튼
//  - 고르기: 휴식 강화 · 상점 제거 · 이벤트 — selectable(항목)이 false인 카드는 흐리게, 누르면 onPick(덱 자리)
//  face(항목)로 보여 줄 모습을 바꿀 수 있음 (강화 고르기 = 강화된 모습 미리 보기)
// { close() }를 돌려줌
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { t } from '../util/i18n.js';
import { Button } from './Button.js';
import { overlay } from './AccessoryOverlay.js';
import { textStyle } from './accessoryTile.js';
import { entryFaceKey, cardImage } from './cardView.js';

const D = RT.deck;

/**
 * @param {{deck:Array<{id:string, upgraded:boolean}>, title:string, hint?:string, selectable?:(entry:object, index:number)=>boolean,
 *          face?:(entry:object)=>object, onPick?:(index:number)=>void, onClose?:()=>void, closeText?:string}} o
 */
export function openDeckOverlay(scene, motion, o) {
  const ov = overlay(scene, motion);
  const perPage = D.perRow * D.rowY.length;
  const pages = Math.max(1, Math.ceil(o.deck.length / perPage));
  let page = 0;
  let grid = null;
  ov.c.add(scene.add.text(BT.W / 2, D.titleY, o.title, textStyle(34)).setOrigin(0.5));
  if (o.hint) ov.c.add(scene.add.text(BT.W / 2, D.hintY, o.hint, textStyle(18, BT.color.textMid, BT.font.body)).setOrigin(0.5));
  const close = () => {
    ov.close();
    o.onClose?.();
  };

  const draw = () => {
    grid?.destroy();
    grid = scene.add.container(0, 0);
    ov.c.add(grid);
    const start = page * perPage;
    o.deck.slice(start, start + perPage).forEach((entry, k) => {
      const index = start + k;
      const row = Math.floor(k / D.perRow);
      const inRow = Math.min(D.perRow, o.deck.length - start - row * D.perRow);
      const x = BT.W / 2 + ((k % D.perRow) - (inRow - 1) / 2) * D.gapX;
      const ok = o.onPick ? (o.selectable ? o.selectable(entry, index) : true) : true;
      const img = cardImage(scene, x, D.rowY[row], entryFaceKey(scene, ok && o.face ? o.face(entry) : entry), D.scale).setAlpha(ok ? 1 : D.dimAlpha);
      grid.add(img);
      if (o.onPick && ok) {
        img.setInteractive({ useHandCursor: true });
        img.on('pointerover', () => img.setScale((D.scale * 1.08) / BT.card.res));
        img.on('pointerout', () => img.setScale(D.scale / BT.card.res));
        img.on('pointerup', () => {
          ov.close();
          o.onPick(index);
        });
      }
    });
    prev.setDisabled(page === 0);
    next.setDisabled(page >= pages - 1);
    pageText.setText(t('deck.page', { page: page + 1, pages }));
  };

  const prev = new Button(scene, { x: BT.W / 2 - D.btnGap, y: D.btnY, w: 180, h: 60, size: 22, text: t('deck.prev'), onClick: (e) => !e.disabled && (page--, draw()) });
  const next = new Button(scene, { x: BT.W / 2 + D.btnGap, y: D.btnY, w: 180, h: 60, size: 22, text: t('deck.next'), onClick: (e) => !e.disabled && (page++, draw()) });
  const pageText = scene.add.text(BT.W / 2 + D.btnGap * 1.75, D.btnY, '', textStyle(18, BT.color.textMid)).setOrigin(0.5);
  ov.c.add([prev, next, pageText, new Button(scene, { x: BT.W / 2, y: D.btnY, w: 220, h: 60, size: 22, text: o.closeText || t('deck.close'), onClick: close })]);
  prev.setVisible(pages > 1);
  next.setVisible(pages > 1);
  pageText.setVisible(pages > 1);
  draw();
  return { close: ov.close };
}
