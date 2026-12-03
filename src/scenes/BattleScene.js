// 전투 화면 — 런 전투(6단계, {run:true}: 런의 덱 · 체력 · 장비 vs 칸의 조우) 또는 시험 전투(시작 덱 + 장착 무기 vs 시험 조우). 로직은 src/systems/battle/battle.js, 연출은 battle/BattleAnimator.js
// 이 파일은 화면 부품을 만들고 입력(카드 사용 · 턴 종료)을 로직에 넘기는 일만 함
import { FONT, prefersReducedMotion, fxQuality } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { createBattleFx } from '../fx/battleFx.js';
import { TargetArrow } from '../fx/TargetArrow.js';
import { randomSeed } from '../systems/rng.js';
import { createBattle } from '../systems/battle/battle.js';
import { cardParams } from '../systems/battle/cards.js';
import { loadoutFromIds, validateLoadout } from '../systems/loadout.js';
import { accessoryListIssues } from '../systems/accessories.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { cardTexture } from '../ui/cardFace.js';
import { Hand } from '../ui/Hand.js';
import { EnemyView } from '../ui/EnemyView.js';
import { PlayerHud } from '../ui/PlayerHud.js';
import { WeaponHands, weaponDesc } from '../ui/WeaponHands.js';
import { AccessoryBar } from '../ui/AccessoryBar.js';
import { accessoryTip } from '../ui/accessoryTile.js';
import { Toast } from '../ui/Toast.js';
import { Button } from '../ui/Button.js';
import { BattleAnimator } from './battle/BattleAnimator.js';
import { devParams, isLocalHost, runDevAuto } from './battle/devAuto.js';
import { runBattleSetup, runEndButtons } from './battle/runLink.js';
import { isWalking, walkRoom } from './run/devWalk.js';

const REJECT_TEXT = { energy: 'battle.notEnoughEnergy', target: 'battle.needTarget', sealed: 'battle.sealed' };

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  /** @param {{run?:boolean, seed?:number, starter?:string, loadout?:{left:string|null, right:string|null}, hands?:string[], accessories?:string[], restarted?:boolean}} data */
  create(data = {}) {
    document.body.dataset.scene = 'Battle';
    delete document.body.dataset.result;
    const gd = getGameData();
    const starter = gd.starters.get(data.starter) || [...gd.starters.values()][0];
    // 장착 무기: 장비 화면에서 고른 것 → 개발 주소 ?hands= → 시작 세트 기본 장비
    let loadout = data.loadout ?? (data.hands ? loadoutFromIds(data.hands, gd.weapons) : starter.loadout);
    if (validateLoadout(loadout, gd.weapons).length) loadout = starter.loadout;
    // 장신구: 장비 화면에서 고른 것 (개발 주소 ?acc=). 틀리면 없이
    let accessories = data.accessories || [];
    if (accessoryListIssues(accessories, gd.accessories, gd.balance.run.accessorySlots).length) accessories = [];
    this.starterId = starter.id;
    // 런 전투: 덱 · 체력 · 장비 · 조우 · 시드 모두 런에서 (scenes/battle/runLink.js)
    const run = data.run ? runBattleSetup() : null;
    this.runMode = !!run;
    if (run) ({ loadout, accessories } = run);
    this.loadout = loadout;
    this.accessories = accessories;
    this.seed = run?.seed ?? data.seed ?? randomSeed();
    const setup = run ? { deck: run.deck, enemies: run.enemies, player: run.player } : { deck: starter.deck, enemies: gd.testEncounter };
    this.battle = createBattle({ data: gd, ...setup, loadout, accessories, seed: this.seed });
    this.busy = true;

    const m = createMotion(this, { reduced: prefersReducedMotion() });
    this.m = m;
    this.add.image(BT.W / 2, BT.H / 2, textureFor(this, 'bg_battle', { category: 'bg', label: t('asset.bg_battle') })).setDisplaySize(BT.W, BT.H).setAlpha(0.6);
    this.toast = new Toast(this, m);
    const fx = createBattleFx(this, m, fxQuality(this.game));
    const arrow = new TargetArrow(this, m);

    // 적 (최대 3마리, 가운데 정렬). 상태 아이콘을 누르면 이름 · 설명 토스트
    const status = { defs: gd.statuses, onTap: (id, value) => this.toast.show(this.statusTip(id, value)) };
    const list = this.battle.state.enemies;
    this.enemies = new Map(list.map((e, i) => [e.id, new EnemyView(this, m, e, BT.W / 2 + (i - (list.length - 1) / 2) * BT.battle.enemy.gap, status)]));
    for (const v of this.enemies.values()) v.zone.on('pointerdown', () => this.hand.tapTarget(v.id));

    const weaponTip = (id) => this.toast.show(t('weapon.tip', { name: t(`weapon.${id}.name`), desc: weaponDesc(gd.weapons.get(id)) }));
    this.weapons = new WeaponHands(this, m, { loadout, weapons: gd.weapons, tags: gd.tags, onTap: weaponTip });
    this.accessoryBar = new AccessoryBar(this, m, { ids: accessories, onTap: (id) => this.toast.show(accessoryTip(gd.accessories.get(id))) });
    this.hud = new PlayerHud(this, m, { onEndTurn: () => this.endTurn(), statusDefs: gd.statuses, onStatusTap: status.onTap });
    this.hud.setHp(this.battle.state.player.hp, this.battle.state.player.maxHp);
    this.hand = new Hand(this, m, arrow, {
      canAct: () => !this.busy && this.battle.state.phase === 'player',
      check: (uid) => this.battle.canPlay(uid),
      needsTarget: (uid) => this.battle.needsTarget(uid),
      aimAt: (x, y) => [...this.enemies.values()].find((v) => v.hp > 0 && v.contains(x, y))?.id ?? null,
      centerOf: (id) => this.enemies.get(id).center(),
      onCommit: (uid, target) => this.playCard(uid, target),
      onReject: (uid, reason) => this.toast.show(this.rejectText(uid, reason)),
      onArm: (uid, targeted) => this.enemies.forEach((v) => v.setAimed(!!uid && targeted && v.hp > 0)),
      onAim: (id) => this.enemies.forEach((v) => v.setAimed(v.id === id)),
    });
    // 빈 곳을 탭하면 고른 카드 취소, Esc도
    this.input.on('pointerdown', (p, over) => !over.length && this.hand.cancel());
    this.input.keyboard?.on('keydown-ESC', () => this.hand.cancel());
    this.input.keyboard?.on('keydown-E', () => this.endTurn());

    this.anim = new BattleAnimator(this, {
      m,
      fx,
      hud: this.hud,
      hand: this.hand,
      weapons: this.weapons,
      accessories: this.accessoryBar,
      enemies: this.enemies,
      battle: this.battle,
      cardTexture: (uid) => this.cardTexture(uid),
      onEnd: (result) => this.showResult(result),
    });

    this.add
      .text(16, 12, run ? run.label : t('battle.testRun', { count: starter.deck.length }), { fontFamily: FONT, fontSize: '18px', fontStyle: BT.font.body, color: BT.color.textDim })
      .setDepth(BT.depth.top);
    if (isLocalHost()) globalThis.__lab = { ...globalThis.__lab, battle: this.battle, scene: this };
    this.run(this.battle.start());
    const dev = devParams();
    if (dev.auto && !data.restarted) runDevAuto(this, dev.auto);
    else if (this.runMode && isWalking()) {
      this.tweens.timeScale = this.time.timeScale = RT.devWalkSpeed; // 헤드리스 확인을 빨리
      runDevAuto(this, 'all');
    }
  }

  /** 카드를 못 쓰는 이유 문구 (봉인 = 필요한 태그, 자원 = 필요한 수 · 지금 수) */
  rejectText(uid, reason) {
    if (reason === 'resource') {
      const r = this.battle.canPlay(uid);
      const have = this.battle.state.player.statuses[r.status] || 0;
      return t('battle.notEnoughResource', { name: t(`status.${r.status}.name`), need: r.need, have });
    }
    return t(REJECT_TEXT[reason] || 'battle.needTarget', { tag: t(`tag.${this.battle.cardOf(uid)?.tag}`) });
  }

  /** 상태 이름 · 수치 · 설명 (취약 · 약화는 balance의 %) */
  statusTip(id, value) {
    const S = getGameData().balance.status;
    const pct = { vulnerable: S.vulnerablePct, weak: S.weakPct }[id];
    return t('status.tip', { name: t(`status.${id}.name`), value, desc: t(`status.${id}.desc`, { value, pct }) });
  }

  /** 카드 앞면 텍스처 (이름 · 설명은 ko.json, 숫자는 카드 효과 값) */
  cardTexture(uid) {
    const gd = getGameData();
    const card = this.battle.cardOf(uid);
    const name = t(`card.${card.id}.name`);
    return cardTexture(this, card, {
      name,
      desc: t(`card.${card.id}.desc`, cardParams(card)),
      typeLabel: t(`cardType.${card.type}`),
      tagLabel: t(card.tag ? `tag.${card.tag}` : 'tag.none'),
      tagColor: card.tag ? gd.tags.get(card.tag)?.color ?? null : null,
      artKey: textureFor(this, `card_${card.id}`, { category: 'card', label: name }),
    });
  }

  /** 이벤트 연출을 차례로 → 끝나면 입력 다시 받음 */
  async run(events) {
    this.busy = true;
    this.hud.setTurnEnabled(false);
    try {
      await this.anim.play(events);
    } finally {
      this.busy = false;
      this.refresh();
    }
  }

  refresh() {
    const s = this.battle.state;
    for (const uid of s.piles.hand) {
      this.hand.setFace(uid, this.cardTexture(uid)); // 비용이 바뀌었으면 (탄피 목걸이 등) 새 앞면
      this.hand.setPlayable(uid, this.battle.canPlay(uid).ok, this.battle.isSealed(uid));
    }
    this.hud.setTurnEnabled(s.phase === 'player' && !this.busy);
  }

  playCard(uid, target) {
    if (this.busy) return;
    const events = this.battle.play(uid, target);
    if (!events.length) {
      this.hand.cancel();
      return;
    }
    this.run(events);
  }

  endTurn() {
    if (this.busy || this.battle.state.phase !== 'player') return;
    this.hand.cancel(true);
    this.run(this.battle.endTurn());
  }

  showResult(result) {
    const win = result === 'win';
    const d = BT.depth.end;
    this.add.rectangle(BT.W / 2, BT.H / 2, BT.W, BT.H, 0x000000, 0.7).setDepth(d).setInteractive();
    const title = this.add
      .text(BT.W / 2, 250, t(win ? 'battle.victory' : 'battle.defeat'), { fontFamily: FONT, fontSize: '72px', fontStyle: BT.font.bold, color: win ? '#ffd27a' : '#ff8a8a', stroke: BT.color.textStroke, strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(d);
    this.add
      .text(BT.W / 2, 330, win ? t('battle.victoryHint', { turn: this.battle.state.turn }) : t('battle.defeatHint'), { fontFamily: FONT, fontSize: '26px', fontStyle: BT.font.body, color: BT.color.textMid })
      .setOrigin(0.5)
      .setDepth(d);
    const keep = { starter: this.starterId, loadout: this.loadout, accessories: this.accessories };
    const buttons = this.runMode
      ? runEndButtons(this, this.battle)
      : [
          ['battle.retry', () => this.scene.restart({ ...keep, seed: randomSeed(), restarted: true })],
          ['battle.changeLoadout', () => this.scene.start('Loadout', keep)],
          ['battle.toTitle', () => this.scene.start('Title')],
        ];
    const n = buttons.length;
    buttons.forEach(([key, onClick], i) => new Button(this, { x: BT.W / 2 + (i - (n - 1) / 2) * 320, y: 450, w: 290, h: 72, text: t(key), onClick }).setDepth(d + 1));
    if (this.runMode) walkRoom(this, buttons[0][1]);
    if (!this.m.reduced) this.m.tween(title, { scale: { from: 1.4, to: 1 } }, 'slow', 'pop');
    document.body.dataset.result = result;
  }
}
