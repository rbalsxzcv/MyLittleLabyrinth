// data/*.json 불러오기 (브라우저) → src/systems/data.js buildGameData로 검사 · 정리
import { assetUrl } from '../fx/phaserHost.js';
import { buildGameData } from '../systems/data.js';

export const DATA_FILES = ['vocab', 'balance', 'tags', 'statuses', 'cards', 'weapons', 'accessories', 'enemies', 'encounters', 'events', 'starters'];

let gameData = null;

export async function loadGameData() {
  const entries = await Promise.all(
    DATA_FILES.map(async (name) => {
      const res = await fetch(assetUrl(`data/${name}.json`), { cache: 'no-cache' });
      if (!res.ok) throw new Error(`data/${name}.json: HTTP ${res.status}`);
      return [name, await res.json()];
    }),
  );
  gameData = buildGameData(Object.fromEntries(entries));
  for (const issue of gameData.issues) console.warn('[data]', issue);
  return gameData;
}

/** 불러온 게임 데이터 (main.js가 Game을 만들기 전에 loadGameData를 끝냄) */
export function getGameData() {
  if (!gameData) throw new Error('game data not loaded');
  return gameData;
}
