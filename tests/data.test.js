import { describe, it, expect } from './lib/runner.js';
import { loadJson } from './lib/load.js';
import { loadGameData, tinyData } from './lib/gameData.js';
import { cardParams, resolveCard } from '../src/systems/battle/cards.js';

const data = await loadGameData();
const ko = await loadJson('i18n/ko.json');

describe('data — 실제 data/*.json', () => {
  it('검사 문제 0개', () => {
    expect(data.issues).toEqual([]);
  });

  it('카드마다 이름 · 설명 문구가 있고, 설명의 {자리}는 효과 값으로 다 채워짐 (강화 포함)', () => {
    const bad = [];
    for (const [id, def] of data.cards) {
      for (const k of [`card.${id}.name`, `card.${id}.desc`]) if (!(k in ko)) bad.push(`없는 문구 ${k}`);
      const desc = ko[`card.${id}.desc`] || '';
      for (const up of [false, true]) {
        const p = cardParams(resolveCard(def, up));
        for (const [, name] of desc.matchAll(/\{(\w+)\}/g)) if (p[name] === undefined) bad.push(`${id}${up ? '+' : ''}: {${name}} 값 없음`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('적 · 태그 이름 문구가 있음', () => {
    const keys = [...[...data.enemies.keys()].map((id) => `enemy.${id}.name`), ...[...data.tags.keys()].map((id) => `tag.${id}`)];
    expect(keys.filter((k) => !(k in ko))).toEqual([]);
  });

  it('시작 덱은 기획서 4장대로 10장 (공용 4 + 기술 6)', () => {
    for (const [, s] of data.starters) {
      expect(s.deck.length).toBe(10);
      expect(s.deck.filter((id) => data.cards.get(id).tag === null).length).toBe(4);
    }
  });
});

describe('data — 검사 규칙', () => {
  it('모르는 op · 태그 · 패턴은 빼고 문제 목록에', () => {
    const d = tinyData({
      cards: { cards: [{ id: 'x', tag: 'gun', type: 'attack', cost: 1, target: 'enemy', rarity: 'basic', effects: [{ op: 'explode', value: 1 }] }] },
      enemies: { enemies: [{ id: 'y', hp: 5, actions: { a: { intent: 'attack', effects: [{ op: 'damage', value: 1 }] } }, pattern: ['a', 'b'] }] },
    });
    expect(d.cards.size).toBe(0);
    expect(d.enemies.size).toBe(0);
    expect(d.issues.some((s) => s.includes('gun')) && d.issues.some((s) => s.includes('explode')) && d.issues.some((s) => s.includes('b'))).toBeTruthy();
  });

  it('피해 카드인데 대상이 없으면 문제', () => {
    const d = tinyData({ cards: { cards: [{ id: 'z', tag: null, type: 'attack', cost: 1, target: 'none', rarity: 'basic', effects: [{ op: 'damage', value: 3 }] }] } });
    expect(d.issues.some((s) => s.includes('card z'))).toBeTruthy();
  });
});
