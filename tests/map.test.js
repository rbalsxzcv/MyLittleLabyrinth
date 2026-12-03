// 맵 생성 (src/systems/run/map.js): 시드 여러 개로 구조 규칙 확인
import { describe, it, expect } from './lib/runner.js';
import { loadGameData } from './lib/gameData.js';
import { createRng } from '../src/systems/rng.js';
import { generateMap, NODE_TYPES } from '../src/systems/run/map.js';

const data = await loadGameData();
const CFG = data.balance.map;
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
const maps = SEEDS.map((s) => generateMap(createRng(s), CFG));

/** 칸마다 부모 목록 */
function parentsOf(map) {
  const out = {};
  for (const n of Object.values(map.nodes)) for (const to of n.next) (out[to] ||= []).push(n.id);
  return out;
}

describe('map — 12층 갈림길', () => {
  it('같은 시드 = 같은 맵, 다른 시드 = 다른 맵', () => {
    expect(generateMap(createRng(7), CFG)).toEqual(generateMap(createRng(7), CFG));
    expect(JSON.stringify(generateMap(createRng(7), CFG)) === JSON.stringify(generateMap(createRng(8), CFG))).toBeFalsy();
  });

  it('층 · 행 범위, 간선은 다음 층으로 한 칸 이내, 출발점은 1층 두 곳 이상', () => {
    const bad = [];
    maps.forEach((m, i) => {
      if (m.starts.length < 2) bad.push(`seed ${SEEDS[i]}: 출발 ${m.starts.length}`);
      for (const n of Object.values(m.nodes)) {
        if (n.floor < 1 || n.floor > CFG.floors || n.row < 0 || n.row >= CFG.rows) bad.push(`${n.id} 범위`);
        if (!NODE_TYPES.includes(n.type)) bad.push(`${n.id} 종류 ${n.type}`);
        for (const to of n.next) {
          const t = m.nodes[to];
          if (!t || t.floor !== n.floor + 1) bad.push(`${n.id}→${to} 층`);
          else if (t.type !== 'boss' && Math.abs(t.row - n.row) > 1) bad.push(`${n.id}→${to} 행`);
        }
      }
    });
    expect(bad).toEqual([]);
  });

  it('모든 칸은 출발점에서 닿고 보스로 이어짐, 보스는 하나 (마지막 층)', () => {
    const bad = [];
    for (const m of maps) {
      const seen = new Set(m.starts);
      const stack = [...m.starts];
      while (stack.length) for (const to of m.nodes[stack.pop()].next) if (!seen.has(to)) seen.add(to) && stack.push(to);
      const all = Object.keys(m.nodes);
      if (seen.size !== all.length) bad.push(`닿지 않는 칸 ${all.filter((id) => !seen.has(id))}`);
      for (const n of Object.values(m.nodes)) if (n.type !== 'boss' && !n.next.length) bad.push(`${n.id} 막다른 칸`);
      const bosses = Object.values(m.nodes).filter((n) => n.type === 'boss');
      if (bosses.length !== 1 || bosses[0].id !== m.boss || bosses[0].floor !== CFG.floors) bad.push('보스');
    }
    expect(bad).toEqual([]);
  });

  it('같은 층 간선끼리 엇갈리지 않음', () => {
    const bad = [];
    for (const m of maps) {
      const byFloor = {};
      for (const n of Object.values(m.nodes)) for (const to of n.next) if (m.nodes[to].type !== 'boss') (byFloor[n.floor] ||= []).push([n.row, m.nodes[to].row]);
      for (const list of Object.values(byFloor))
        for (const [a, b] of list) for (const [c, d] of list) if ((a < c && b > d) || (a > c && b < d)) bad.push(`${a}→${b} × ${c}→${d}`);
    }
    expect(bad).toEqual([]);
  });

  it('고정 층 · 최소 층 · 특수 칸(정예 · 휴식 · 상점) 연속 금지', () => {
    const bad = [];
    for (const m of maps) {
      const parents = parentsOf(m);
      for (const n of Object.values(m.nodes)) {
        const fixed = CFG.fixed[String(n.floor)];
        if (fixed && n.type !== fixed) bad.push(`${n.id}: 고정 ${fixed}인데 ${n.type}`);
        if (n.floor < (CFG.minFloor[n.type] ?? 1)) bad.push(`${n.id}: ${n.type}는 ${CFG.minFloor[n.type]}층부터`);
        if (['elite', 'rest', 'shop'].includes(n.type)) for (const p of parents[n.id] || []) if (m.nodes[p].type === n.type) bad.push(`${p}→${n.id} ${n.type} 연속`);
        if (n.type === 'treasure' && !fixed) bad.push(`${n.id}: 보물은 고정 층에만`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('여러 시드를 합치면 뽑기 종류가 다 나옴', () => {
    const seen = new Set(maps.flatMap((m) => Object.values(m.nodes).map((n) => n.type)));
    expect(NODE_TYPES.filter((t) => !seen.has(t))).toEqual([]);
  });
});
