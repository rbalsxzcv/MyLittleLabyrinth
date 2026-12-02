// 카드 앞면을 캔버스에 한 번 그려 텍스처로 (2배 해상도 — 확대 화면에서도 선명). 같은 카드 · 같은 문구면 다시 안 그림
// 배치: 위 = 그림 창(에셋 'card_<id>', 없으면 대체 도형), 왼쪽 위 = 비용 구슬, 가운데 = 이름 띠, 아래 = 종류 · 태그 + 설명
// 원본 참고: MylittleGachaGame js/fx/ActionHand.js handTexture (캔버스에 굽기 · 이름 크기 자동 맞춤)
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';

const TYPE_COLOR = { attack: '#5a2430', skill: '#24395a', power: '#5a4a24' };
const NEUTRAL_EDGE = '#9a93ad';

/** 글자 줄바꿈: 띄어쓰기 기준, 한 단어가 너무 길면 글자 단위 */
export function wrapText(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const tryLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(tryLine).width <= maxW) {
      line = tryLine;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const ch of word) {
      if (ctx.measureText(line + ch).width > maxW && line) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

/**
 * @param {Phaser.Scene} scene
 * @param {{id:string, type:string, cost:number, upgraded:boolean}} card resolveCard 결과
 * @param {{name:string, desc:string, typeLabel:string, tagLabel:string, tagColor:string|null, artKey:string}} view 화면 문구 (t()로 만든 것)
 * @returns {string} 텍스처 키 (표시 크기 = BT.card.w × h, setScale(1 / BT.card.res))
 */
export function cardTexture(scene, card, view) {
  const C = BT.card;
  const key = `cardface:${card.id}:${card.upgraded ? 1 : 0}:${card.cost}:${hash(view.name + view.desc + view.typeLabel + view.tagLabel)}`;
  if (scene.textures.exists(key)) return key;
  const r = C.res;
  const W = C.w * r;
  const H = C.h * r;
  const tex = scene.textures.createCanvas(key, W, H);
  const ctx = tex.getContext();
  ctx.scale(r, r);
  const w = C.w;
  const h = C.h;
  const edge = view.tagColor || NEUTRAL_EDGE;

  // 바탕 · 테두리 (테두리 색 = 태그 색, 공용 카드는 회색)
  roundRect(ctx, 1, 1, w - 2, h - 2, C.radius);
  ctx.fillStyle = TYPE_COLOR[card.type] || '#333';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = edge;
  ctx.stroke();

  // 그림 창
  const art = { x: 12, y: 12, w: w - 24, h: Math.round(h * C.artH) };
  ctx.save();
  roundRect(ctx, art.x, art.y, art.w, art.h, 8);
  ctx.clip();
  const src = scene.textures.exists(view.artKey) ? scene.textures.get(view.artKey).getSourceImage() : null;
  if (src) drawCover(ctx, src, art);
  ctx.restore();

  // 이름 띠 (강화 카드는 이름 뒤 '+', 초록)
  const nameY = art.y + art.h + 18;
  let size = C.nameSize;
  const name = view.name + (card.upgraded ? '+' : '');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  do {
    ctx.font = `${BT.font.bold} ${size}px ${FONT}`;
  } while (ctx.measureText(name).width > w - 24 && --size > 14);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = BT.color.textStroke;
  ctx.strokeText(name, w / 2, nameY);
  ctx.fillStyle = card.upgraded ? '#8dffb0' : BT.color.text;
  ctx.fillText(name, w / 2, nameY);

  // 종류 · 태그
  ctx.font = `${BT.font.body} 14px ${FONT}`;
  ctx.fillStyle = edge;
  ctx.fillText(`${view.typeLabel} · ${view.tagLabel}`, w / 2, nameY + 22);

  // 설명
  ctx.font = `${BT.font.body} ${C.descSize}px ${FONT}`;
  ctx.fillStyle = BT.color.text;
  const lines = wrapText(ctx, view.desc, w - 28).slice(0, 4);
  const lineH = C.descSize + 5;
  const top = nameY + 40 + Math.max(0, (3 - lines.length) * lineH * 0.5);
  lines.forEach((ln, i) => ctx.fillText(ln, w / 2, top + i * lineH));

  // 비용 구슬 (그림 창 왼쪽 위에 걸침)
  const cr = C.costR;
  ctx.beginPath();
  ctx.arc(cr + 4, cr + 4, cr, 0, Math.PI * 2);
  ctx.fillStyle = '#1a1030';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffc23d';
  ctx.stroke();
  ctx.font = `${BT.font.bold} 26px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(card.cost), cr + 4, cr + 5);

  tex.refresh();
  return key;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 그림을 창에 꽉 차게 (비율 유지, 넘치는 부분은 잘림) */
function drawCover(ctx, img, box) {
  const iw = img.width || box.w;
  const ih = img.height || box.h;
  const s = Math.max(box.w / iw, box.h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
}
