import { describe, it, expect } from './lib/runner.js';
import { loadJson } from './lib/load.js';
import { loadGameData, tinyData } from './lib/gameData.js';
import { cardParams, resolveCard } from '../src/systems/battle/cards.js';
import { activeTags } from '../src/systems/loadout.js';
import { ICON_NAMES } from '../src/fx/icons.js';
import { validateEncounters, runBalanceIssues } from '../src/systems/dataRun.js';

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

  it('상태마다 이름 · 설명 문구, 아이콘은 icons.js에 있는 것', () => {
    const bad = [];
    for (const [id, st] of data.statuses) {
      for (const k of [`status.${id}.name`, `status.${id}.desc`]) if (!(k in ko)) bad.push(`없는 문구 ${k}`);
      if (!ICON_NAMES.includes(st.icon)) bad.push(`${id}: 없는 아이콘 ${st.icon}`);
    }
    expect(bad).toEqual([]);
  });

  it('무기 설명 문구가 있고 {자리}는 고유 효과 칸으로 채워짐', () => {
    const bad = [];
    for (const [id, w] of data.weapons) {
      const desc = ko[`weapon.${id}.desc`];
      if (!desc) bad.push(`없는 문구 weapon.${id}.desc`);
      const p = Object.assign({}, ...w.passives);
      for (const [, name] of (desc || '').matchAll(/\{(\w+)\}/g)) if (p[name] === undefined) bad.push(`${id}: {${name}} 값 없음`);
    }
    expect(bad).toEqual([]);
  });

  it('장신구 이름 · 설명 문구가 있고 {자리}는 고유 효과 칸으로 채워짐', () => {
    const bad = [];
    expect(data.accessories.size > 0).toBeTruthy();
    for (const [id, a] of data.accessories) {
      for (const k of [`accessory.${id}.name`, `accessory.${id}.desc`]) if (!(k in ko)) bad.push(`없는 문구 ${k}`);
      const p = Object.assign({}, ...a.passives);
      for (const [, name] of (ko[`accessory.${id}.desc`] || '').matchAll(/\{(\w+)\}/g)) if (p[name] === undefined) bad.push(`${id}: {${name}} 값 없음`);
    }
    expect(bad).toEqual([]);
  });

  it('무기 · 시작 세트 이름 문구가 있음', () => {
    const keys = [...[...data.weapons.keys()].map((id) => `weapon.${id}.name`), ...[...data.starters.keys()].map((id) => `starter.${id}.name`)];
    expect(keys.filter((k) => !(k in ko))).toEqual([]);
  });

  it('시작 세트: 시작 장비만으로 덱의 태그 카드를 다 쓸 수 있음 (처음부터 봉인 없음)', () => {
    const bad = [];
    for (const [sid, s] of data.starters) {
      const tags = activeTags(s.loadout, data.weapons);
      for (const id of s.deck) {
        const tag = data.cards.get(id).tag;
        if (tag && !tags.has(tag)) bad.push(`${sid}: ${id}(${tag})`);
      }
    }
    expect(bad).toEqual([]);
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
      cards: { cards: [{ id: 'x', tag: 'laser', type: 'attack', cost: 1, target: 'enemy', rarity: 'basic', effects: [{ op: 'explode', value: 1 }] }] },
      enemies: { enemies: [{ id: 'y', hp: 5, actions: { a: { intent: 'attack', effects: [{ op: 'damage', value: 1 }] } }, pattern: ['a', 'b'] }] },
    });
    expect(d.cards.size).toBe(0);
    expect(d.enemies.size).toBe(0);
    expect(d.issues.some((s) => s.includes('laser')) && d.issues.some((s) => s.includes('explode')) && d.issues.some((s) => s.includes('b'))).toBeTruthy();
  });

  it('피해 카드인데 대상이 없으면 문제', () => {
    const d = tinyData({ cards: { cards: [{ id: 'z', tag: null, type: 'attack', cost: 1, target: 'none', rarity: 'basic', effects: [{ op: 'damage', value: 3 }] }] } });
    expect(d.issues.some((s) => s.includes('card z'))).toBeTruthy();
  });

  it('무기: hands 1|2 · 태그 1~2개 · 아는 태그만, 시작 세트 장비가 틀리면 문제', () => {
    const d = tinyData({
      weapons: {
        weapons: [
          { id: 'w1', hands: 3, tags: ['sword'] },
          { id: 'w2', hands: 1, tags: [] },
          { id: 'w3', hands: 1, tags: ['laser'] },
          { id: 'w4', hands: 2, tags: ['sword'] },
        ],
      },
      starters: { starters: [{ id: 's', loadout: { left: 'w4', right: null }, deck: ['hit'] }], testEncounter: ['dummy'] },
    });
    expect([...d.weapons.keys()]).toEqual(['w4']);
    expect(['w1', 'w2', 'w3', 'starter s'].every((k) => d.issues.some((s) => s.includes(k)))).toBeTruthy();
    expect(d.starters.size).toBe(0);
  });

  it('vocab: 처리기와 vocab 항목이 서로 빠짐없이', () => {
    const effects = { ...data.vocab.effects };
    delete effects.applyStatus;
    const d = tinyData({ vocab: { ...data.vocab, effects: { ...effects, explode: { params: {} } } } });
    expect(d.issues.some((s) => s.includes('vocab.effects.applyStatus'))).toBeTruthy();
    expect(d.issues.some((s) => s.includes('vocab.effects.explode'))).toBeTruthy();
  });

  it('효과 칸: 모르는 칸 · 모르는 상태 · 적에게 거는데 대상 없음 · 자원이 아닌 소모', () => {
    const card = (id, extra) => ({ id, tag: null, type: 'skill', cost: 1, target: 'none', rarity: 'basic', effects: [{ op: 'block', value: 1 }], ...extra });
    const d = tinyData({
      cards: {
        cards: [
          card('a', { effects: [{ op: 'block', value: 1, typo: 2 }] }),
          card('b', { effects: [{ op: 'applyStatus', status: 'nope', value: 1, to: 'self' }] }),
          card('c', { effects: [{ op: 'applyStatus', status: 'weak', value: 1 }] }),
          card('d', { spend: { status: 'weak', value: 1 } }),
          card('ok', { effects: [{ op: 'applyStatus', status: 'weak', value: 1, to: 'self' }], spend: { status: 'mana', value: 2 } }),
        ],
      },
      starters: { starters: [], testEncounter: ['dummy'] },
    });
    expect([...d.cards.keys()]).toEqual(['ok']);
    expect(['card a', 'card b', 'card c', 'card d'].every((k) => d.issues.some((s) => s.startsWith(k)))).toBeTruthy();
  });

  it('무기 고유 효과 칸 · 상태 정의 검사', () => {
    const d = tinyData({
      weapons: { weapons: [{ id: 'w', hands: 1, tags: ['sword'], passives: [{ kind: 'fly', value: 1 }] }, { id: 'v', hands: 1, tags: ['sword'], passives: [{ kind: 'tagDamage', tag: 'laser', value: 1 }] }] },
      statuses: { statuses: [{ id: 'mystery', kind: 'buff', decay: 'none', icon: 'buff', color: '#ffffff' }] },
      starters: { starters: [], testEncounter: ['dummy'] },
    });
    expect(d.weapons.size).toBe(0);
    expect(d.issues.some((s) => s.includes('status mystery'))).toBeTruthy(); // 동작 없음
    expect(d.issues.some((s) => s.includes('status bleed: statuses.json에 없음'))).toBeTruthy();
  });

  it('조우: 풀마다 묶음 · 모르는 적 · 풀에 안 맞는 tier · 정예/보스 풀에 정예/보스 없음 · 맵 설정', () => {
    const enemies = new Map([['n', { tier: 'normal' }], ['e', { tier: 'elite' }], ['b', { tier: 'boss' }]]);
    const ok = validateEncounters({ pools: { easy: [['n']], normal: [['n', 'n']], elite: [['e', 'n']], boss: [['b']] } }, enemies);
    expect(ok.issues).toEqual([]);
    const bad = validateEncounters({ pools: { easy: [['e']], normal: [['x'], ['n', 'n', 'n', 'n']], elite: [['n']] } }, enemies);
    expect(bad.issues.length).toBe(5);
    expect(bad.encounters.normal).toEqual([]);
    const map = { ...data.balance.map, fixed: { 12: 'battle', 3: 'castle' }, weights: { treasure: 5 } };
    expect(runBalanceIssues({ ...data.balance, map }).length).toBe(3); // 12층(보스 층) 고정 · 모르는 종류 · 보물 가중치
    expect(runBalanceIssues(data.balance)).toEqual([]);
  });
});
