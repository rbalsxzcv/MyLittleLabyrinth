// 맵 그리기 (6단계): 층 = 왼쪽 → 오른쪽, 행 = 위 → 아래. 칸 = 둥근 판 + 종류 아이콘, 간선 = 선
//  - 갈 수 있는 칸: 밝게 + 숨 쉬듯 커졌다 작아짐 · 지금 칸: 금색 테두리 · 지나온 칸: 종류 색으로 채움
//  - 지난 층의 안 간 칸은 흐리게
// 칸을 누르면 onTap(칸 id). 칸 위치 흔들림은 런 시드로 (같은 런이면 같은 모양)
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { iconKey } from '../fx/icons.js';
import { createRng, deriveSeed } from '../systems/rng.js';

const M = RT.map;

/** 칸 → 화면 좌표 */
export function nodePos(map, node, seed) {
  if (node.type === 'boss') return { x: M.right, y: (M.top + M.bottom) / 2 };
  const stepX = (M.right - M.left) / (map.floors - 1);
  const stepY = map.rows > 1 ? (M.bottom - M.top) / (map.rows - 1) : 0;
  const rng = createRng(deriveSeed(seed, node.id, 'pos'));
  const j = () => (rng() * 2 - 1) * M.jitter;
  return { x: M.left + (node.floor - 1) * stepX + j(), y: (map.rows > 1 ? M.top + node.row * stepY : (M.top + M.bottom) / 2) + j() };
}

export class MapView {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} motion createMotion 결과
   * @param {{run:object, available:string[], onTap:(id:string)=>void}} o
   */
  constructor(scene, motion, { run, available, onTap }) {
    const map = run.map;
    const s = scene;
    this.m = motion;
    const pos = Object.fromEntries(Object.values(map.nodes).map((n) => [n.id, nodePos(map, n, run.seed)]));
    const visited = new Set(run.visited);
    const avail = new Set(available);
    const curFloor = run.pos ? map.nodes[run.pos].floor : 0;
    // 지나온 간선 = visited에서 연달아 간 칸끼리
    const pastEdges = new Set(run.visited.slice(1).map((id, i) => `${run.visited[i]}>${id}`));

    const g = s.add.graphics().setDepth(BT.depth.arrows);
    for (const n of Object.values(map.nodes)) {
      for (const to of n.next) {
        const past = pastEdges.has(`${n.id}>${to}`);
        const next = n.id === run.pos && avail.has(to);
        const color = past ? M.linePast : next ? M.lineNext : M.lineIdle;
        const alpha = past || next ? 0.95 : n.floor < curFloor ? M.pastAlpha : 0.7;
        g.lineStyle(past || next ? M.line : M.line - 1, color, alpha);
        g.lineBetween(pos[n.id].x, pos[n.id].y, pos[to].x, pos[to].y);
      }
    }

    this.pulses = [];
    for (const n of Object.values(map.nodes)) {
      const { x, y } = pos[n.id];
      const spec = RT.node[n.type];
      const boss = n.type === 'boss';
      const r = boss ? M.bossR : M.r;
      const c = s.add.container(x, y).setDepth(BT.depth.enemy);
      const disc = s.add.graphics();
      const seen = visited.has(n.id);
      disc.fillStyle(seen ? spec.color : BT.color.panel, 1).fillCircle(0, 0, r);
      const cur = n.id === run.pos;
      disc.lineStyle(cur ? M.ring : 3, cur ? BT.color.gold : spec.color, 1).strokeCircle(0, 0, r);
      const size = boss ? M.bossIcon : M.icon;
      const icon = s.add.image(0, 0, iconKey(s, spec.icon)).setDisplaySize(size, size).setTint(seen ? BT.color.dark : spec.color);
      c.add([disc, icon]);
      if (seen && !cur) c.setAlpha(M.visitedAlpha);
      else if (!avail.has(n.id) && !cur) c.setAlpha(n.floor <= curFloor ? M.pastAlpha : M.futureAlpha);
      if (avail.has(n.id)) this.pulses.push(c);
      const zone = s.add.zone(x, y, Math.max(r * 2, BT.minTouch * 0.7), Math.max(r * 2, BT.minTouch * 0.7)).setInteractive({ useHandCursor: avail.has(n.id) });
      zone.on('pointerup', () => onTap(n.id));
    }
    if (!motion.reduced) {
      for (const c of this.pulses) s.tweens.add({ targets: c, scale: M.pulse, duration: BT.motion.dramatic, yoyo: true, repeat: -1, ease: BT.ease.loop });
    }
  }
}
