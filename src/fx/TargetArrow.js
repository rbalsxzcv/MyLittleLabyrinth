// 카드 조준 화살표 (손패에서 적 쪽으로 끌 때)
// 2차 베지어 위에 꺾쇠 조각(풀)이 대상 쪽으로 흐름(간격 28px, 초당 120px). 끄는 동안에만 갱신
// 필요한 텍스처: 'bfx-chevron' (textures.js ensureBattleTextures)
import { BT } from './theme.js';

const A = BT.arrow;
const quad = (p0, p1, p2, t) => ({
  x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x,
  y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y,
});
const control = (a, b, lift) => ({ x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift });

/** 곡선을 잘게 나눈 점과 누적 길이 */
function sample(p0, p1, p2, n = 28) {
  const pts = [p0];
  const acc = [0];
  for (let i = 1; i <= n; i++) {
    const p = quad(p0, p1, p2, i / n);
    acc.push(acc[i - 1] + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y));
    pts.push(p);
  }
  return { pts, acc, len: acc[n] };
}
function at(s, d) {
  const { pts, acc } = s;
  let i = 1;
  while (i < acc.length - 1 && acc[i] < d) i++;
  const t = (d - acc[i - 1]) / Math.max(0.0001, acc[i] - acc[i - 1]);
  const a = pts[i - 1];
  const b = pts[i];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, rot: Math.atan2(b.y - a.y, b.x - a.x) };
}

export class TargetArrow {
  constructor(scene, motion) {
    this.scene = scene;
    this.m = motion;
    this.layer = scene.add.container(0, 0).setDepth(BT.depth.drag);
    this.pool = Array.from({ length: 48 }, () => scene.add.image(0, 0, 'bfx-chevron').setDisplaySize(A.chevron, A.chevron).setVisible(false));
    this.head = scene.add.image(0, 0, 'bfx-chevron').setDisplaySize(A.chevron * 1.8, A.chevron * 1.8).setVisible(false);
    this.layer.add([...this.pool, this.head]);
    this.active = false;
    this.phase = 0;
    this.from = null;
    this.to = null;
    this.onUpdate = (time, delta) => this.tick(delta);
    // 끄는 도중에 장면이 끝나면 'update' 구독이 남지 않게 (scene.events는 장면을 다시 시작해도 살아 있음)
    scene.events.once('shutdown', () => {
      this.active = false;
      scene.events.off('update', this.onUpdate);
    });
  }
  show(from, color) {
    this.from = from;
    this.to = { ...from };
    this.color = color;
    for (const c of [...this.pool, this.head]) c.setTint(color);
    this.layer.setAlpha(0);
    this.m.tween(this.layer, { alpha: 1 }, 'instant');
    if (!this.active) this.scene.events.on('update', this.onUpdate);
    this.active = true;
    this.draw();
  }
  update(to) {
    this.to = to;
    this.draw();
  }
  hide() {
    if (!this.active) return;
    this.active = false;
    this.scene.events.off('update', this.onUpdate);
    this.m.tween(this.layer, { alpha: 0 }, 'fast').then(() => {
      if (!this.active) for (const c of [...this.pool, this.head]) c.setVisible(false);
    });
  }
  tick(delta) {
    if (!this.active) return;
    // 흐름은 배속과 상관없이 같은 속도 (조작 중 화면)
    this.phase = (this.phase + (A.speed * delta) / 1000) % A.gap;
    this.draw();
  }
  draw() {
    const p0 = this.from;
    const p2 = this.to;
    const dist = Math.hypot(p2.x - p0.x, p2.y - p0.y);
    const s = sample(p0, control(p0, p2, Math.min(A.lift, dist * 0.35)), p2);
    let k = 0;
    for (let d = this.phase; d < s.len - A.chevron * 1.2 && k < this.pool.length; d += A.gap, k++) {
      const p = at(s, d);
      this.pool[k].setPosition(p.x, p.y).setRotation(p.rot).setVisible(true).setAlpha(0.35 + 0.65 * (d / Math.max(1, s.len)));
    }
    for (; k < this.pool.length; k++) this.pool[k].setVisible(false);
    const end = at(s, Math.max(0, s.len - 1));
    this.head.setPosition(p2.x, p2.y).setRotation(end.rot).setVisible(dist > A.chevron);
  }
}
