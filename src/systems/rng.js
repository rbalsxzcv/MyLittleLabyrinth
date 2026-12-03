// 난수 유틸 — 브라우저의 암호학적 난수(crypto.getRandomValues)를 사용합니다.

const buf = new Uint32Array(1);

/** 0 이상 1 미만의 난수 */
export function random() {
  if (globalThis.crypto && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    return buf[0] / 4294967296; // 2^32
  }
  return Math.random(); // 아주 오래된 환경 대비
}

/** 배열에서 하나를 무작위로 고름 (빈 배열이면 undefined) */
export function pickOne(list, rand = random) {
  if (!list || list.length === 0) return undefined;
  return list[Math.floor(rand() * list.length)];
}

/**
 * 시드 난수 (mulberry32) — 같은 시드면 항상 같은 순서의 난수.
 * 전투 엔진의 재현(리플레이)과 밸런스 시뮬레이션에 씁니다.
 * @param {number} seed 32비트 정수
 * @returns {() => number} 0 이상 1 미만
 */
export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 새 전투용 무작위 시드 */
export function randomSeed() {
  return Math.floor(random() * 4294967296) >>> 0;
}

/**
 * 런 시드에서 갈라진 시드 — deriveSeed(seed, 'map'), deriveSeed(seed, '3-2', 'room')
 * 방마다 시드를 새로 만들어서 난수 진행 상태를 저장하지 않아도 같은 런을 재현 (FNV-1a + 섞기)
 */
export function deriveSeed(seed, ...parts) {
  const s = `${seed >>> 0}|${parts.join('|')}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** min 이상 max 이하 정수 */
export const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

/** 가중치 추첨: entries = [[값, 가중치], …] (가중치 0 이하는 빠짐, 다 0이면 undefined) */
export function pickWeighted(rng, entries) {
  const list = entries.filter(([, w]) => w > 0);
  const total = list.reduce((s, [, w]) => s + w, 0);
  if (!total) return undefined;
  let r = rng() * total;
  for (const [v, w] of list) {
    r -= w;
    if (r < 0) return v;
  }
  return list[list.length - 1][0];
}
