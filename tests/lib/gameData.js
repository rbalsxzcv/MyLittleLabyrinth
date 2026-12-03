// 테스트용 실제 게임 데이터 (data/*.json → buildGameData). 브라우저 · Node 공용
// 원본 아이디어: MylittleGachaGame tests/lib/gameData.js (실제 데이터를 게임 검사 함수로 읽기)
import { loadJson } from './load.js';
import { buildGameData } from '../../src/systems/data.js';

const FILES = ['vocab', 'balance', 'tags', 'statuses', 'cards', 'weapons', 'accessories', 'enemies', 'encounters', 'events', 'starters'];

// 작은 데이터도 효과 칸 규칙(vocab) · 상태 정의는 실제 파일을 씀 (동작 코드와 짝이라서)
const VOCAB = await loadJson('data/vocab.json');
const STATUSES = await loadJson('data/statuses.json');
const ACCESSORIES = await loadJson('data/accessories.json'); // 장신구는 실제 것을 그대로 (고유 효과 시험용)

let cached = null;
export async function loadGameData() {
  if (cached) return cached;
  const entries = await Promise.all(FILES.map(async (n) => [n, await loadJson(`data/${n}.json`)]));
  cached = buildGameData(Object.fromEntries(entries));
  return cached;
}

/** 단위 테스트용 작은 데이터 (실제 데이터가 바뀌어도 깨지지 않게) */
export function tinyData(over = {}) {
  return buildGameData({
    vocab: VOCAB,
    statuses: STATUSES,
    accessories: ACCESSORIES,
    balance: { player: { maxHp: 30, energy: 3, handSize: 5, handMax: 10 }, battle: { maxTurns: 20 }, status: { vulnerablePct: 50, weakPct: 25 }, run: { accessorySlots: 3 } },
    tags: { tags: ['sword', 'gun', 'martial', 'magic', 'psi'].map((id) => ({ id, color: '#808080' })) }, // 실제 장신구가 쓰는 태그 전부
    weapons: {
      weapons: [
        { id: 'blade', hands: 1, tags: ['sword'] },
        { id: 'claymore', hands: 2, tags: ['sword'] },
        { id: 'revolver', hands: 1, tags: ['gun'] },
        // 고유 효과 시험용
        { id: 'holster', hands: 1, tags: ['gun'], passives: [{ kind: 'startStatus', status: 'bullet', value: 2 }] },
        { id: 'zweihander', hands: 2, tags: ['sword'], passives: [{ kind: 'tagDamage', tag: 'sword', value: 3 }] },
        { id: 'knife', hands: 1, tags: ['sword'], passives: [{ kind: 'zeroCostDraw', value: 1 }] },
        { id: 'buckler', hands: 1, tags: ['gun'], passives: [{ kind: 'blockBonus', value: 2 }] },
        { id: 'fist', hands: 1, tags: ['martial'] },
        { id: 'combo', hands: 1, tags: ['sword', 'martial'] },
        { id: 'rifle', hands: 2, tags: ['gun'], passives: [{ kind: 'pierce', tag: 'gun' }] },
        { id: 'tome', hands: 1, tags: ['gun'], passives: [{ kind: 'turnStatus', status: 'bullet', value: 1 }] },
      ],
    },
    cards: {
      cards: [
        { id: 'hit', tag: 'sword', type: 'attack', cost: 1, target: 'enemy', rarity: 'basic', effects: [{ op: 'damage', value: 6 }], upgraded: { effects: [{ op: 'damage', value: 9 }] } },
        { id: 'big', tag: 'sword', type: 'attack', cost: 2, target: 'enemy', rarity: 'basic', effects: [{ op: 'damage', value: 3, hits: 3 }] },
        { id: 'wall', tag: null, type: 'skill', cost: 1, target: 'none', rarity: 'basic', effects: [{ op: 'block', value: 5 }] },
        { id: 'think', tag: null, type: 'skill', cost: 0, target: 'none', rarity: 'basic', effects: [{ op: 'draw', value: 2 }, { op: 'gainEnergy', value: 1 }] },
        // 상태 · 자원 · 파워 시험용
        { id: 'cut', tag: 'sword', type: 'attack', cost: 1, target: 'enemy', rarity: 'basic', effects: [{ op: 'damage', value: 2 }, { op: 'applyStatus', status: 'bleed', value: 3 }] },
        { id: 'rage', tag: null, type: 'power', cost: 1, target: 'none', rarity: 'basic', effects: [{ op: 'applyStatus', status: 'strength', value: 2, to: 'self' }] },
        { id: 'skin', tag: null, type: 'power', cost: 1, target: 'none', rarity: 'basic', effects: [{ op: 'applyStatus', status: 'plating', value: 3, to: 'self' }] },
        { id: 'shot', tag: 'gun', type: 'attack', cost: 0, target: 'enemy', rarity: 'basic', spend: { status: 'bullet', value: 1 }, effects: [{ op: 'damage', value: 5 }] },
        { id: 'reload', tag: null, type: 'skill', cost: 0, target: 'none', rarity: 'basic', effects: [{ op: 'applyStatus', status: 'bullet', value: 2, to: 'self' }] },
        { id: 'expose', tag: null, type: 'skill', cost: 0, target: 'enemy', rarity: 'basic', effects: [{ op: 'applyStatus', status: 'vulnerable', value: 2 }] },
        { id: 'kick', tag: 'martial', type: 'attack', cost: 0, target: 'enemy', rarity: 'basic', effects: [{ op: 'damage', value: 3 }] },
        { id: 'sap', tag: null, type: 'skill', cost: 0, target: 'enemy', rarity: 'basic', effects: [{ op: 'applyStatus', status: 'weak', value: 1 }] },
      ],
    },
    enemies: {
      enemies: [
        {
          id: 'dummy',
          hp: 20,
          tier: 'normal',
          actions: { poke: { intent: 'attack', effects: [{ op: 'damage', value: 4 }] }, hide: { intent: 'defend', effects: [{ op: 'block', value: 6 }] } },
          pattern: ['poke', 'hide'],
        },
        {
          id: 'witch',
          hp: 40,
          tier: 'normal',
          actions: {
            hex: { intent: 'debuff', effects: [{ op: 'applyStatus', status: 'vulnerable', value: 1 }] },
            zap: { intent: 'attack', effects: [{ op: 'damage', value: 10 }] },
            pump: { intent: 'buff', effects: [{ op: 'applyStatus', status: 'strength', value: 2, to: 'self' }] },
          },
          pattern: ['hex', 'zap', 'pump'],
        },
      ],
    },
    starters: { starters: [{ id: 's', loadout: { left: null, right: 'blade' }, deck: ['hit', 'wall'] }], testEncounter: ['dummy'] },
    ...over,
  });
}
