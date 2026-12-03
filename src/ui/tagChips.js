// 태그 칩: 둥근 띠 + 태그 이름 (색 = data/tags.json). 무기 아래 · 장비 화면에서 같이 씀
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { t } from '../util/i18n.js';

const CH = BT.chip;
const hex = (s) => parseInt(String(s).replace('#', ''), 16);

/**
 * 가운데 정렬 칩 줄 → 컨테이너 (빈 목록이면 빈 컨테이너)
 * @param {Phaser.Scene} scene
 * @param {string[]} tagIds
 * @param {Map<string,{color:string}>} tags getGameData().tags
 */
export function tagChips(scene, x, y, tagIds, tags, size = CH.size) {
  const c = scene.add.container(x, y);
  const items = tagIds.map((id) => {
    const color = tags.get(id)?.color || '#9a93ad';
    const label = scene.add
      .text(0, 0, t(`tag.${id}`), { fontFamily: FONT, fontSize: `${size}px`, fontStyle: BT.font.bold, color: BT.color.textStroke })
      .setOrigin(0.5);
    const w = label.width + CH.padX * 2;
    const bg = scene.add.graphics().fillStyle(hex(color), 1).fillRoundedRect(-w / 2, -CH.h / 2, w, CH.h, CH.h / 2);
    return { w, parts: [bg, label] };
  });
  const total = items.reduce((s, it) => s + it.w, 0) + CH.gap * Math.max(0, items.length - 1);
  let at = -total / 2;
  for (const it of items) {
    for (const p of it.parts) p.setX(at + it.w / 2);
    c.add(it.parts);
    at += it.w + CH.gap;
  }
  return c;
}
