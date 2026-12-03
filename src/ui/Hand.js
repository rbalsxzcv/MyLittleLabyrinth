// 손패: 화면 아래 가운데 부채꼴 (기획서 2장). 마우스 · 터치 같은 코드
// - 마우스를 올리면 카드가 커지며 올라옴 (터치는 누르면)
// - 대상 카드: 적 쪽으로 끌면 화살표 → 적 위에서 놓으면 사용 / 탭한 다음 적을 탭
// - 대상 없는 카드: 위(playLine)로 끌어 올려 놓으면 사용 / 탭 두 번
// - 쓸 수 없으면(에너지 부족 · 봉인 등) 흔들림 + onReject. 봉인 카드는 회색 + '봉인' 도장 (3단계)
// 원본 참고: MylittleGachaGame js/fx/ActionHand.js (콜백 계약 · 누름 → 끌기/탭 판정). 원본이 놓친 포인터 id 추적 · pointerupoutside 처리 추가
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { t } from '../util/i18n.js';

const HC = BT.battle.hand;
const C = BT.card;
const SL = BT.sealed;

export class Hand {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} motion createMotion 결과
   * @param {import('../fx/TargetArrow.js').TargetArrow} arrow
   * @param {object} o
   *   canAct(): 입력 받을 수 있는지 · check(uid): {ok, reason} · needsTarget(uid)
   *   aimAt(x, y): 손가락 아래 적 id | null · centerOf(id): {x, y}
   *   onCommit(uid, targetId|null) · onReject(uid, reason) · onArm(uid|null, targeted) · onAim(targetId|null)
   */
  constructor(scene, motion, arrow, o) {
    this.scene = scene;
    this.m = motion;
    this.arrow = arrow;
    this.o = o;
    this.cards = new Map(); // uid → { uid, c, face, glow, zone, home }
    this.order = []; // 왼쪽 → 오른쪽 uid
    this.press = null; // { uid, id, x, y, dragging, aim }
    this.armed = null; // 탭으로 고른 카드 uid
    this.hover = null;
    scene.input.on('pointermove', (p) => this.move(p));
    scene.input.on('pointerup', (p) => this.up(p));
    scene.input.on('pointerupoutside', (p) => this.up(p));
  }

  /** 카드 추가 (from = 뽑을 더미 위치에서 날아옴) */
  add(uid, texKey, from) {
    const s = this.scene;
    const c = s.add.container(from.x, from.y).setScale(0.3).setAlpha(0).setDepth(BT.depth.hand);
    const shadow = s.add.image(0, 8, 'bfx-soft-hand').setTint(0x000000).setAlpha(0.5);
    const glow = s.add.graphics();
    const face = s.add.image(0, 0, texKey).setScale(1 / C.res);
    const dim = s.add.graphics().fillStyle(0x000000, 0.45).fillRoundedRect(-C.w / 2, -C.h / 2, C.w, C.h, C.radius).setAlpha(0);
    // 누르는 자리(zone)는 카드 컨테이너 밖: 카드가 들려 올라가도 손패 자리에 남음 → 마우스 아래에서 카드가 도망가 깜빡이지 않음
    const zone = s.add.zone(from.x, from.y, C.w, C.h).setInteractive({ useHandCursor: true }).setDepth(BT.depth.hand);
    c.add([shadow, glow, face, dim]);
    const card = { uid, c, face, glow, dim, zone, home: { x: from.x, y: from.y, angle: 0 }, playable: false };
    zone.on('pointerdown', (p) => this.down(card, p));
    zone.on('pointerover', (p) => !p.wasTouch && this.setHover(card, true));
    zone.on('pointerout', () => this.setHover(card, false));
    this.cards.set(uid, card);
    this.order.push(uid);
    return card;
  }

  /** 손패에서 빼서 장면에 넘김 (사용 · 버리기 연출은 장면이) → 컨테이너 */
  take(uid) {
    const card = this.cards.get(uid);
    if (!card) return null;
    if (this.armed === uid) this.armed = null;
    if (this.press?.uid === uid) this.press = null;
    if (this.hover === card) this.hover = null;
    this.cards.delete(uid);
    this.order = this.order.filter((u) => u !== uid);
    card.zone.destroy();
    this.m.kill(card.c);
    return card.c;
  }

  has(uid) {
    return this.cards.has(uid);
  }

  /** 앞면 텍스처 바꾸기 (비용이 바뀐 카드 등). 같은 키면 아무것도 안 함 */
  setFace(uid, texKey) {
    const card = this.cards.get(uid);
    if (card && card.face.texture.key !== texKey) card.face.setTexture(texKey);
  }

  /** 쓸 수 있는 카드 = 초록 테두리, 못 쓰면 어둡게, 봉인이면 회색 + 도장 */
  setPlayable(uid, ok, sealed = false) {
    const card = this.cards.get(uid);
    if (!card) return;
    card.playable = ok;
    card.glow.clear();
    if (ok) card.glow.lineStyle(4, 0x7affb8, 0.9).strokeRoundedRect(-C.w / 2 - 3, -C.h / 2 - 3, C.w + 6, C.h + 6, C.radius + 2);
    card.dim.setAlpha(ok ? 0 : 1);
    if (sealed) card.face.setTint(SL.tint);
    else card.face.clearTint();
    if (sealed && !card.stamp) {
      card.stamp = this.scene.add
        .text(0, -C.h * 0.12, t('battle.sealedStamp'), { fontFamily: FONT, fontSize: `${SL.stampSize}px`, fontStyle: BT.font.bold, color: SL.stamp, stroke: BT.color.textStroke, strokeThickness: 6 })
        .setOrigin(0.5)
        .setAngle(SL.stampAngle);
      card.c.add(card.stamp);
    }
    card.stamp?.setVisible(sealed);
  }

  /** 부채꼴 자리 계산 + 이동 (stagger = 차례로 날아오는 간격) */
  layout(stagger = 0) {
    const n = this.order.length;
    const step = n > 1 ? Math.min(HC.spread, (HC.maxW - C.w) / (n - 1)) : 0;
    this.order.forEach((uid, i) => {
      const card = this.cards.get(uid);
      const off = i - (n - 1) / 2;
      card.home = { x: HC.cx + off * step, y: HC.y + Math.abs(off) * HC.arc + off * off * 1.2, angle: off * HC.fan };
      card.c.setDepth(BT.depth.hand + i);
      if (this.press?.uid === uid || this.armed === uid || this.hover === card) return this.placeZone(card, true);
      this.placeZone(card, false);
      this.m.tween(card.c, { x: card.home.x, y: card.home.y, angle: card.home.angle, scale: 1, alpha: 1 }, 'base', 'out', { delay: stagger * i });
    });
  }

  // ── 입력 ──
  down(card, p) {
    if (!this.o.canAct() || this.press) return;
    const res = this.o.check(card.uid);
    if (!res.ok) {
      this.shake(card);
      this.o.onReject(card.uid, res.reason);
      return;
    }
    const targeted = this.o.needsTarget(card.uid);
    if (this.armed === card.uid) {
      // 고른 카드를 한 번 더 탭: 대상 없는 카드는 사용, 대상 카드는 취소
      if (!targeted) return this.commit(card.uid, null);
      return this.cancel();
    }
    if (this.armed) this.cancel(true);
    this.press = { uid: card.uid, id: p.id, x: p.x, y: p.y, dragging: false, aim: null, targeted };
    this.lift(card, true);
    this.o.onArm(card.uid, targeted);
  }

  move(p) {
    const pr = this.press;
    if (!pr || p.id !== pr.id) return;
    const card = this.cards.get(pr.uid);
    if (!card) return;
    if (!pr.dragging && Math.hypot(p.x - pr.x, p.y - pr.y) > BT.press.slop) {
      pr.dragging = true;
      if (pr.targeted) this.arrow.show({ x: card.c.x, y: card.c.y - (C.h * HC.hoverScale) / 2 + 10 }, BT.arrow.attack);
    }
    if (!pr.dragging) return;
    if (pr.targeted) {
      const aim = this.o.aimAt(p.x, p.y);
      if (aim !== pr.aim) this.o.onAim(aim);
      pr.aim = aim;
      this.arrow.update(aim ? this.o.centerOf(aim) : { x: p.x, y: p.y });
    } else {
      this.m.kill(card.c);
      card.c.setPosition(p.x, p.y).setScale(HC.followScale).setAngle(0);
      card.face.setAlpha(p.y < HC.playLine ? 1 : 0.85);
    }
  }

  up(p) {
    const pr = this.press;
    if (!pr || p.id !== pr.id) return;
    this.press = null;
    const card = this.cards.get(pr.uid);
    if (!card) return;
    if (pr.dragging) {
      if (pr.targeted) {
        this.arrow.hide();
        this.o.onAim(null);
        if (pr.aim) return this.commit(pr.uid, pr.aim);
      } else if (p.y < HC.playLine) return this.commit(pr.uid, null);
      card.face.setAlpha(1);
      this.lift(card, false);
      this.o.onArm(null, false);
      return;
    }
    // 탭: 카드를 들어 둔 채 대상(또는 한 번 더 탭)을 기다림
    this.armed = pr.uid;
  }

  /** 장면: 적을 탭했을 때 → 고른 대상 카드가 있으면 사용. 썼으면 true */
  tapTarget(enemyId) {
    if (!this.armed || !this.o.needsTarget(this.armed)) return false;
    this.commit(this.armed, enemyId);
    return true;
  }

  commit(uid, target) {
    this.armed = null;
    this.press = null;
    this.o.onArm(null, false);
    this.o.onCommit(uid, target);
  }

  /** 들기 · 조준 취소 (silent = 장면에 안 알림). 뭔가 취소했으면 true */
  cancel(silent = false) {
    const was = this.armed || this.press;
    if (this.press?.dragging && this.press.targeted) this.arrow.hide();
    this.press = null;
    this.armed = null;
    for (const card of this.cards.values()) if (card.lifted) this.lift(card, false);
    if (was && !silent) this.o.onArm(null, false);
    return !!was;
  }

  setHover(card, on) {
    if (this.press || this.armed) return;
    this.hover = on ? card : null;
    this.lift(card, on);
  }

  /** 누르는 자리: 평소 = 손패 자리, 들렸을 때 = 손패 자리 ~ 들린 카드 위끝까지 (그 카드가 맨 위) */
  placeZone(card, raised) {
    const bottom = card.home.y + C.h / 2;
    const top = raised ? HC.hoverY - (C.h * HC.hoverScale) / 2 : card.home.y - C.h / 2;
    card.zone.setPosition(card.home.x, (top + bottom) / 2).setSize(C.w, bottom - top);
    card.zone.setDepth(BT.depth.hand + (raised ? 50 : Math.max(0, this.order.indexOf(card.uid))));
  }

  lift(card, on) {
    card.lifted = on;
    this.placeZone(card, on);
    if (on) {
      card.c.setDepth(BT.depth.hand + 50);
      return this.m.tween(card.c, { y: HC.hoverY, scale: HC.hoverScale, angle: 0, alpha: 1 }, 'fast', 'out');
    }
    card.c.setDepth(BT.depth.hand + this.order.indexOf(card.uid));
    return this.m.tween(card.c, { x: card.home.x, y: card.home.y, angle: card.home.angle, scale: 1, alpha: 1 }, 'base', 'out');
  }

  async shake(card) {
    if (this.m.reduced) return;
    const x = card.lifted ? card.c.x : card.home.x;
    for (const dx of [8, -8, 6, 0]) await this.m.tween(card.c, { x: x + dx }, BT.motion.instant / 2, 'out');
  }
}
