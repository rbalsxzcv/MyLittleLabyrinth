// 카드 앞면 텍스처 만들기 (전투 · 보상 · 덱 보기 · 상점 공용): 이름 · 설명은 ko.json, 숫자는 카드 효과 값 (cardFace.js가 그림)
import { BT } from '../fx/theme.js';
import { resolveCard, cardParams } from '../systems/battle/cards.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { cardTexture } from './cardFace.js';

/** 카드(resolveCard 결과) → 텍스처 키 */
export function cardFaceKey(scene, card) {
  const gd = getGameData();
  const name = t(`card.${card.id}.name`);
  return cardTexture(scene, card, {
    name,
    desc: t(`card.${card.id}.desc`, cardParams(card)),
    typeLabel: t(`cardType.${card.type}`),
    tagLabel: t(card.tag ? `tag.${card.tag}` : 'tag.none'),
    tagColor: card.tag ? gd.tags.get(card.tag)?.color ?? null : null,
    artKey: textureFor(scene, `card_${card.id}`, { category: 'card', label: name }),
  });
}

/** 덱 항목 {id, upgraded} → 텍스처 키 */
export const entryFaceKey = (scene, entry) => cardFaceKey(scene, resolveCard(getGameData().cards.get(entry.id), entry.upgraded));

/** 카드 그림 (scale 1 = 전투 손패 크기 BT.card.w × h) */
export const cardImage = (scene, x, y, key, scale = 1) => scene.add.image(x, y, key).setScale(scale / BT.card.res);
