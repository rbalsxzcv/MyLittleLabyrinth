// 전투 이벤트 → 연출 (차례로 await). 전투 로직(src/systems/battle)이 돌려준 이벤트 목록을 받아 화면 부품을 움직임
// 타격감 (기획서 2장): 피격 번쩍임 → 피해 숫자 → 가벼운 흔들림. 적 공격 때는 화면 가장자리가 붉게 번쩍임
// 4단계: 상태 아이콘 줄 갱신(status) · 출혈 피해는 보라 숫자(damage.kind) · 파워 카드(power) · 무기 고유 효과 발동(passive)
// 5단계: 장신구 발동(passive source 'accessory' → 왼쪽 위 아이콘)
import { BT } from '../../fx/theme.js';
import { t } from '../../util/i18n.js';

const L = BT.battle;

export class BattleAnimator {
  /**
   * @param {Phaser.Scene} scene
   * @param {{m:object, fx:object, hud:import('../../ui/PlayerHud.js').PlayerHud, hand:import('../../ui/Hand.js').Hand, weapons:import('../../ui/WeaponHands.js').WeaponHands,
   *          accessories:import('../../ui/AccessoryBar.js').AccessoryBar,
   *          enemies:Map<string, import('../../ui/EnemyView.js').EnemyView>, battle:object, cardTexture:(uid:string)=>string, onEnd:(result:string)=>void}} ctx
   */
  constructor(scene, ctx) {
    this.scene = scene;
    this.c = ctx;
    this.hurt = scene.add.image(BT.W / 2, BT.H / 2, 'bfx-vignette').setDisplaySize(BT.W, BT.H).setTint(L.hurtFlash.color).setAlpha(0).setDepth(BT.depth.band - 1);
  }

  async play(events) {
    for (const ev of events) await this.step(ev);
    this.syncPiles();
  }

  syncPiles() {
    const p = this.c.battle.state.piles;
    this.c.hud.setPiles(p.draw.length, p.discard.length);
  }

  async step(ev) {
    const { m, fx, hud, hand, enemies, battle } = this.c;
    const view = enemies.get(ev.enemy ?? ev.target);
    switch (ev.type) {
      case 'intent':
        view?.setIntent(ev.intent);
        return;
      case 'turn':
        return fx.band(t(ev.side === 'player' ? 'battle.yourTurn' : 'battle.enemyTurn'), ev.side === 'player' ? BT.color.text : '#ff9a8a');
      case 'energy':
        hud.setEnergy(ev.value, ev.max);
        return;
      case 'shuffle':
        this.syncPiles();
        if (!m.reduced) await m.tween(hud.drawPile.c, { angle: { from: -12, to: 0 } }, 'base', 'pop');
        return;
      case 'draw': {
        for (const uid of ev.uids) {
          hand.add(uid, this.c.cardTexture(uid), L.drawPile);
          if (battle.isSealed(uid)) hand.setPlayable(uid, false, true); // 봉인은 들어올 때부터 회색
        }
        hand.layout(40);
        this.syncPiles();
        return m.wait(ev.uids.length > 1 ? 'slow' : 'base');
      }
      case 'play':
        return this.playCard(ev);
      case 'discard':
        return this.discard(ev.uids);
      case 'damage':
        return ev.target === 'player' ? this.hurtPlayer(ev) : this.hurtEnemy(view, ev);
      case 'status': {
        const unit = ev.target === 'player' ? hud : view;
        unit?.setStatus(ev.status, ev.value);
        return ev.delta > 0 ? m.wait('fast') : undefined;
      }
      case 'power':
        return m.wait('fast');
      case 'passive':
        if (ev.source === 'accessory') this.c.accessories?.pulse(ev.id);
        else this.c.weapons?.pulse(ev.hand);
        return m.wait('fast');
      case 'block':
        if (ev.target === 'player') {
          hud.setBlock(ev.total);
          fx.number('player-block', L.block.x + 40, L.block.y - 30, ev.amount, 'absorb');
        } else view?.setBlock(ev.total);
        return m.wait('fast');
      case 'blockReset':
        if (ev.target === 'player') hud.setBlock(0);
        else view?.setBlock(0);
        return;
      case 'enemyAction':
        if (ev.intent?.damage > 0) return view?.lunge();
        return m.wait('fast');
      case 'death':
        if (view) await view.die();
        return;
      case 'end':
        return this.c.onEnd(ev.result);
      default:
    }
  }

  /** 사용한 카드: 손패에서 화면 가운데로 떠올랐다가 사라짐 (다음 효과 연출과 겹침) + 그 무기를 든 손이 앞으로 */
  async playCard(ev) {
    const { m, hand, weapons } = this.c;
    weapons?.strike(ev.hand);
    const c = hand.take(ev.uid);
    hand.layout();
    if (!c) return;
    c.setDepth(BT.depth.band - 2);
    await m.tween(c, { x: BT.W / 2, y: 380, scale: 1.05, angle: 0, alpha: 1 }, 'fast', 'out');
    m.tween(c, { y: 340, alpha: 0, scale: 0.9 }, 'base', 'in').then(() => c.destroy());
  }

  /** 손패의 카드들을 버린 더미로 (사용 중인 카드는 이미 손패에 없으니 건너뜀) */
  async discard(uids) {
    const { m, hand } = this.c;
    const moving = uids.map((uid) => hand.take(uid)).filter(Boolean);
    if (!moving.length) return;
    hand.layout();
    const to = L.discardPile;
    await Promise.all(
      moving.map((c, i) => m.tween(c, { x: to.x, y: to.y, scale: 0.2, angle: 30, alpha: 0.4 }, 'base', 'in', { delay: i * 30 }).then(() => c.destroy())),
    );
  }

  async hurtEnemy(view, ev) {
    const { m, fx } = this.c;
    if (!view) return;
    const at = view.center();
    view.setHp(ev.hp, this.c.battle.state.enemies.find((e) => e.id === view.id).maxHp);
    view.setBlock(ev.block);
    if (ev.blocked > 0) fx.number(`${view.id}-block`, at.x - 90, at.y - 60, ev.blocked, 'absorb');
    if (ev.amount > 0) {
      fx.sparks(at.x, at.y);
      fx.number(view.id, at.x, at.y - 80, ev.amount, ev.kind === 'bleed' ? 'dot' : 'dmg');
      if (!m.reduced) m.shake(BT.hit.shake);
    }
    await view.hit();
    if (ev.amount > 0 && !m.reduced) await m.hitStop(BT.hit.stop);
  }

  async hurtPlayer(ev) {
    const { m, fx, hud } = this.c;
    const st = this.c.battle.state.player;
    hud.setHp(ev.hp, st.maxHp);
    hud.setBlock(ev.block);
    const at = hud.hpCenter();
    if (ev.blocked > 0) fx.number('player-block', L.block.x + 40, L.block.y - 30, ev.blocked, 'absorb');
    if (ev.amount <= 0) return m.wait('fast');
    fx.number('player', at.x, at.y, ev.amount, ev.kind === 'bleed' ? 'dot' : 'dmg');
    this.hurt.setAlpha(L.hurtFlash.alpha);
    m.tween(this.hurt, { alpha: 0 }, L.hurtFlash.dur, 'out');
    if (!m.reduced) m.shake(BT.hit.critShake);
    await m.wait('base');
  }
}
