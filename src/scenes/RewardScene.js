// 보상 화면 (6단계, 기획서 4장 3번): room.rewards를 하나씩 받음 → 맵으로
//  골드(전투 보상은 이미 더해짐 — 줄로만 보여 줌) · 카드 3장 중 1장(건너뛰기 가능) · 장신구 / 무기(칸이 가득이면 바꾸기 창)
// 규칙은 systems/run/claim.js. 보물 · 이벤트 보상도 같은 씬 (room.rewards만 있으면 됨)
import { prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { takeCard, skipReward, takeAccessory, takeWeapon, takeGold } from '../systems/run/claim.js';
import { bagOf } from '../systems/run/arsenal.js';
import { getGameData } from '../util/gameData.js';
import { t } from '../util/i18n.js';
import { Button } from '../ui/Button.js';
import { Toast } from '../ui/Toast.js';
import { RunHud } from '../ui/RunHud.js';
import { accessoryTile, accessoryTip, textStyle } from '../ui/accessoryTile.js';
import { openAccessorySwap } from '../ui/AccessoryOverlay.js';
import { weaponTile, openWeaponSwap } from '../ui/weaponTile.js';
import { cardImage, entryFaceKey } from '../ui/cardView.js';
import { getRun, setRun } from './run/session.js';
import { backToMap } from './run/flow.js';
import { walkRoom } from './run/devWalk.js';

const R = RT.reward;

export class RewardScene extends Phaser.Scene {
  constructor() {
    super('Reward');
  }

  create() {
    document.body.dataset.scene = 'Reward';
    const run = getRun();
    if (!run?.room?.rewards) return backToMap(this);
    this.gd = getGameData();
    this.m = createMotion(this, { reduced: prefersReducedMotion() });
    this.toast = new Toast(this, this.m);
    this.hud = new RunHud(this, { onAccessory: (id) => this.toast.show(accessoryTip(this.gd.accessories.get(id))) }).set(run);
    const type = run.room.type;
    this.add.text(BT.W / 2, R.titleY, t(`reward.title.${type}`), textStyle(40)).setOrigin(0.5);
    this.layer = null;
    this.overlay = null;
    new Button(this, { x: BT.W / 2, y: R.btnY, w: 260, h: 64, size: 24, text: t('reward.continue'), onClick: () => !this.overlay && backToMap(this) });
    this.draw();
    walkRoom(this, () => this.autoTake());
  }

  /** 지금 런의 보상 목록으로 다시 그림 */
  draw() {
    this.layer?.destroy(true);
    this.layer = this.add.container(0, 0);
    const run = getRun();
    this.hud.set(run);
    const list = run.room.rewards;
    const gold = list.filter((r) => r.kind === 'gold');
    // 골드: 이미 받은 것은 줄로, 남은 것은 누르면 받음
    gold.forEach((r) => {
      const i = list.indexOf(r);
      const txt = this.add.text(BT.W / 2, R.goldY, t('reward.gold', { value: r.value }), textStyle(26, RT.gold)).setOrigin(0.5);
      if (!r.taken) txt.setInteractive({ useHandCursor: true }).on('pointerup', () => this.apply(takeGold(getRun(), i)));
      this.layer.add(txt);
    });
    const extra = list.find((r) => r.kind === 'accessory' || r.kind === 'weapon');
    const cards = list.find((r) => r.kind === 'cards');
    if (cards) this.drawCards(list.indexOf(cards), cards, extra ? R.cardX : BT.W / 2);
    if (extra) this.drawExtra(list.indexOf(extra), extra, cards ? R.extraX : BT.W / 2);
  }

  drawCards(i, r, cx) {
    this.layer.add(this.add.text(cx, R.hintY, t(r.taken ? 'reward.cardDone' : 'reward.pickCard'), textStyle(20, BT.color.textMid, BT.font.body)).setOrigin(0.5));
    const n = r.choices.length;
    r.choices.forEach((id, k) => {
      const x = cx + (k - (n - 1) / 2) * R.cardGap;
      const img = cardImage(this, x, R.cardY, entryFaceKey(this, { id, upgraded: false }));
      this.layer.add(img);
      if (r.taken) return img.setAlpha(R.takenAlpha);
      img.setInteractive({ useHandCursor: true });
      img.on('pointerover', () => img.setScale(1.06 / BT.card.res));
      img.on('pointerout', () => img.setScale(1 / BT.card.res));
      img.on('pointerup', () => this.pickCard(i, id));
    });
    if (!r.taken) this.layer.add(new Button(this, { x: cx, y: R.skipY, w: 220, h: 56, size: 20, text: t('reward.skipCard'), onClick: () => this.apply(skipReward(getRun(), i)) }));
  }

  drawExtra(i, r, x) {
    this.layer.add(this.add.text(x, R.extraLabelY, t(`reward.${r.kind}`), textStyle(22, '#7affb8')).setOrigin(0.5));
    const y = R.cardY;
    const tile =
      r.kind === 'accessory'
        ? accessoryTile(this, this.gd.accessories.get(r.id), { x, y, fresh: !r.taken })
        : weaponTile(this, this.gd.weapons.get(r.id), { x, y, fresh: !r.taken, desc: true });
    this.layer.add(tile);
    if (r.taken) return tile.setAlpha(R.takenAlpha);
    this.layer.add(new Button(this, { x, y: R.extraBtnY, w: 180, h: 56, size: 20, text: t('reward.take'), onClick: () => (r.kind === 'accessory' ? this.takeAcc(i) : this.takeWeap(i)) }));
  }

  apply(run) {
    setRun(run);
    this.draw();
  }

  pickCard(i, id) {
    if (this.overlay) return;
    this.apply(takeCard(getRun(), i, id));
    this.toast.show(t('reward.cardTaken', { name: t(`card.${id}.name`) }));
  }

  takeAcc(i, swap = null) {
    const max = this.gd.balance.run.accessorySlots;
    const res = takeAccessory(getRun(), i, max, swap);
    if (res.result !== 'full') {
      if (res.result === 'duplicate') this.toast.show(t('accessory.duplicate'));
      return this.apply(res.run);
    }
    const run = getRun();
    this.overlay = openAccessorySwap(this, this.m, {
      defs: this.gd.accessories,
      list: run.accessories,
      newId: run.room.rewards[i].id,
      onSwap: (k) => {
        this.overlay = null;
        this.takeAcc(i, k);
      },
      onGiveUp: () => (this.overlay = null),
    });
  }

  takeWeap(i, swap = null) {
    const W = this.gd.weapons;
    const res = takeWeapon(getRun(), i, this.gd.balance.run.weaponSlots, W, swap);
    if (res.result !== 'full') {
      this.apply(res.run);
      return this.toast.show(t('reward.weaponAdded'));
    }
    const run = getRun();
    this.overlay = openWeaponSwap(this, this.m, {
      weapons: W,
      bag: bagOf(run.weapons, run.loadout, W),
      newId: run.room.rewards[i].id,
      onSwap: (k) => {
        this.overlay = null;
        this.takeWeap(i, k);
      },
      onGiveUp: () => (this.overlay = null),
    });
  }

  /** 개발용 자동 진행: 첫 카드 · 장신구/무기(가득이면 포기) 받고 맵으로 */
  autoTake() {
    const list = getRun().room.rewards;
    list.forEach((r, i) => {
      if (r.taken) return;
      if (r.kind === 'cards') this.apply(takeCard(getRun(), i, r.choices[0]));
      else if (r.kind === 'gold') this.apply(takeGold(getRun(), i));
      else {
        const res = r.kind === 'accessory' ? takeAccessory(getRun(), i, this.gd.balance.run.accessorySlots) : takeWeapon(getRun(), i, this.gd.balance.run.weaponSlots, this.gd.weapons);
        this.apply(res.result === 'full' ? skipReward(getRun(), i) : res.run);
      }
    });
    this.time.delayedCall(BT.motion.dramatic, () => backToMap(this));
  }
}
