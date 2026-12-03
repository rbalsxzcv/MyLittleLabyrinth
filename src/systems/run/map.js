// 12층 갈림길 맵 생성 (순수 · 시드, 기획서 4장). 수치는 data/balance.json map
//
//   generateMap(rng, { floors:12, rows:7, paths:6, fixed:{'1':'battle', …}, weights:{battle:50, …}, minFloor:{elite:5, …} })
//   → { floors, rows, nodes:{ '<층>-<행>': {id, floor, row, type, next:[id…]} }, starts:[id…], boss:id }
//
// 만드는 법: 1층의 무작위 행에서 경로 paths개를 출발 → 한 층씩 (행 −1 · 그대로 · +1)로 이동, 같은 층의 다른 간선과 엇갈리면 직진
//   마지막 일반 층(floors − 1)의 칸은 전부 보스 한 칸(floors층, 가운데 행)으로 이어짐
// 종류: fixed 층은 고정, 나머지는 가중치 추첨 + minFloor 이상 층에서만 + 특수 칸(정예 · 휴식 · 상점)은 바로 앞 칸 · 바로 뒤 고정 층과 같은 종류 금지
//   (몇 번 다시 뽑아도 안 되면 전투)

export const NODE_TYPES = ['battle', 'elite', 'event', 'shop', 'rest', 'treasure', 'boss'];
const SPECIAL = new Set(['elite', 'rest', 'shop']);
const REROLL = 12;

export const nodeId = (floor, row) => `${floor}-${row}`;

/** 같은 층의 간선 a→b가 c→d와 엇갈리는지 */
const crosses = (a, b, c, d) => (a < c && b > d) || (a > c && b < d);

function weightedType(rng, weights, floor, minFloor, banned) {
  const list = Object.entries(weights).filter(([type, w]) => w > 0 && floor >= (minFloor[type] ?? 1) && !banned.has(type));
  const total = list.reduce((s, [, w]) => s + w, 0);
  if (!total) return 'battle';
  let r = rng() * total;
  for (const [type, w] of list) {
    r -= w;
    if (r < 0) return type;
  }
  return list[list.length - 1][0];
}

/**
 * @param {() => number} rng createRng 결과
 * @param {{floors:number, rows:number, paths:number, fixed?:Object<string,string>, weights:Object<string,number>, minFloor?:Object<string,number>}} cfg
 */
export function generateMap(rng, cfg) {
  const { floors, rows, paths } = cfg;
  const fixed = cfg.fixed || {};
  const minFloor = cfg.minFloor || {};
  const last = floors - 1; // 마지막 일반 층
  const edges = new Map(); // floor → [[from row, to row]]
  const next = new Map(); // id → Set(id)
  const rowsOf = new Map(); // floor → Set(row)
  const mark = (f, r) => {
    if (!rowsOf.has(f)) rowsOf.set(f, new Set());
    rowsOf.get(f).add(r);
    if (!next.has(nodeId(f, r))) next.set(nodeId(f, r), new Set());
  };

  const startRows = [];
  for (let p = 0; p < paths; p++) {
    let r = Math.floor(rng() * rows);
    // 출발점은 적어도 두 곳 (첫 갈림길)
    if (p === 1 && rows > 1) while (r === startRows[0]) r = Math.floor(rng() * rows);
    startRows.push(r);
    mark(1, r);
    for (let f = 1; f < last; f++) {
      let to = Math.min(rows - 1, Math.max(0, r + Math.floor(rng() * 3) - 1));
      const list = edges.get(f) || [];
      if (list.some(([c, d]) => crosses(r, to, c, d))) to = r; // 직진은 ±1 간선과 엇갈리지 않음
      if (!list.some(([c, d]) => c === r && d === to)) list.push([r, to]);
      edges.set(f, list);
      next.get(nodeId(f, r)).add(nodeId(f + 1, to));
      mark(f + 1, to);
      r = to;
    }
  }
  const bossRow = Math.floor(rows / 2);
  const boss = nodeId(floors, bossRow);
  for (const r of rowsOf.get(last) || []) next.get(nodeId(last, r)).add(boss);

  // 부모 목록 (종류 정할 때 연속 금지 확인)
  const parents = new Map();
  for (const [from, set] of next) for (const to of set) parents.set(to, [...(parents.get(to) || []), from]);

  const nodes = {};
  for (let f = 1; f <= last; f++) {
    const after = fixed[String(f + 1)];
    for (const r of [...(rowsOf.get(f) || [])].sort((a, b) => a - b)) {
      const id = nodeId(f, r);
      let type = fixed[String(f)];
      if (!type) {
        const banned = new Set(['boss', 'treasure']);
        if (SPECIAL.has(after)) banned.add(after);
        const parentTypes = new Set((parents.get(id) || []).map((p) => nodes[p]?.type));
        for (let i = 0; i < REROLL; i++) {
          type = weightedType(rng, cfg.weights, f, minFloor, banned);
          if (!(SPECIAL.has(type) && parentTypes.has(type))) break;
          type = 'battle';
        }
      }
      nodes[id] = { id, floor: f, row: r, type, next: [...next.get(id)].sort() };
    }
  }
  nodes[boss] = { id: boss, floor: floors, row: bossRow, type: 'boss', next: [] };
  const starts = [...new Set(startRows)].sort((a, b) => a - b).map((r) => nodeId(1, r));
  return { floors, rows, nodes, starts, boss };
}
