// 테스트용 실제 게임 데이터 (data/*.json → buildGameData). 브라우저 · Node 공용
// 원본 아이디어: MylittleGachaGame tests/lib/gameData.js (실제 데이터를 게임 검사 함수로 읽기)
import { loadJson } from './load.js';
import { buildGameData } from '../../src/systems/data.js';

const FILES = ['balance', 'tags', 'cards', 'weapons', 'enemies', 'starters'];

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
    balance: { player: { maxHp: 30, energy: 3, handSize: 5, handMax: 10 }, battle: { maxTurns: 20 } },
    tags: { tags: [{ id: 'sword', color: '#ff0000' }, { id: 'gun', color: '#00ff00' }] },
    weapons: {
      weapons: [
        { id: 'blade', hands: 1, tags: ['sword'] },
        { id: 'claymore', hands: 2, tags: ['sword'] },
        { id: 'revolver', hands: 1, tags: ['gun'] },
      ],
    },
    cards: {
      cards: [
        { id: 'hit', tag: 'sword', type: 'attack', cost: 1, target: 'enemy', rarity: 'basic', effects: [{ op: 'damage', value: 6 }], upgraded: { effects: [{ op: 'damage', value: 9 }] } },
        { id: 'big', tag: 'sword', type: 'attack', cost: 2, target: 'enemy', rarity: 'basic', effects: [{ op: 'damage', value: 3, hits: 3 }] },
        { id: 'wall', tag: null, type: 'skill', cost: 1, target: 'none', rarity: 'basic', effects: [{ op: 'block', value: 5 }] },
        { id: 'think', tag: null, type: 'skill', cost: 0, target: 'none', rarity: 'basic', effects: [{ op: 'draw', value: 2 }, { op: 'gainEnergy', value: 1 }] },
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
      ],
    },
    starters: { starters: [{ id: 's', loadout: { left: null, right: 'blade' }, deck: ['hit', 'wall'] }], testEncounter: ['dummy'] },
    ...over,
  });
}
