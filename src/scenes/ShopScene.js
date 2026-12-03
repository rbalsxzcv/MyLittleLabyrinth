// 상점 화면 (6단계, 기획서 4장 5번): 카드 · 무기 · 장신구 진열 + 카드 제거(한 번) → 떠나기
// 재고 · 가격 · 사기 규칙은 systems/run/shop.js (재고는 room.stock — 다시 들어와도 같음)
import { prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { buyCard, buyAccessory, buyWeapon, buyRemoval, removePrice } from '../systems/run/shop.js';
import { bagOf } from '../systems/run/arsenal.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { Button } from '../ui/Button.js';
import { Toast } from '../ui/Toast.js';
import { RunHud } from '../ui/RunHud.js';
import { accessoryTile, accessoryTip, textStyle } from '../ui/accessoryTile.js';
import { openAccessorySwap } from '../ui/AccessoryOverlay.js';
import { weaponTile, openWeaponSwap } from '../ui/weaponTile.js';
import { openDeckOverlay } from '../ui/DeckOverlay.js';
import { cardImage, entryFaceKey } from '../ui/cardView.js';
import { getRun, setRun } from './run/session.js';
import { backToMap } from './run/flow.js';
import { walkRoom } from './run/devWalk.js';

const S = RT.shop;
const FAIL = { gold: 'shop.noGold', sold: 'shop.soldOut' };

export class ShopScene extends Phaser.Scene {
  constructor() {
    super('Shop');
  }

  create() {
    document.body.dataset.scene = 'Shop';
    const run = getRun();
    if (!run?.room?.stock) return backToMap(this);
    this.gd = getGameData();
    this.m = createMotion(this, { reduced: prefersReducedMotion() });
    this.overlay = null;
    this.layer = null;
    this.add.image(BT.W / 2, BT.H / 2, textureFor(this, 'bg_shop', { category: 'bg', label: t('asset.bg_shop') })).setDisplaySize(BT.W, BT.H).setAlpha(0.3);
    this.toast = new Toast(this, this.m);
    this.hud = new RunHud(this, { onAccessory: (id) => this.toast.show(accessoryTip(this.gd.accessories.get(id))) });
    this.add.text(BT.W / 2, S.titleY, t('shop.title'), textStyle(36)).setOrigin(0.5);
    new Button(this, { x: BT.W - 150, y: S.leaveY, w: 240, h: 64, size: 24, text: t('shop.leave'), onClick: () => !this.overlay && backToMap(this) });
    this.draw();
    walkRoom(this, () => backToMap(this));
  }

  /** 가격표 (팔렸으면 '팔림', 골드가 모자라면 붉게) */
  price(x, y, item) {
    const run = getRun();
    const txt = item.sold ? t('shop.sold') : t('shop.price', { price: item.price });
    const color = item.sold ? BT.color.textDim : run.gold < item.price ? '#ff8a8a' : RT.gold;
    return this.add.text(x, y, txt, textStyle(18, color)).setOrigin(0.5);
  }

  draw() {
    this.layer?.destroy(true);
    this.layer = this.add.container(0, 0);
    const run = getRun();
    this.hud.set(run);
    const st = run.room.stock;
    const L = this.layer;
    L.add(this.add.text(S.cardX0 - 56, S.labelY, t('shop.cards'), textStyle(20, BT.color.textMid)).setOrigin(0, 0.5));
    st.cards.forEach((c, i) => {
      const x = S.cardX0 + i * S.cardGap;
      const img = cardImage(this, x, S.cardY, entryFaceKey(this, { id: c.id, upgraded: false }), S.cardScale).setAlpha(c.sold ? S.soldAlpha : 1);
      L.add([img, this.price(x, S.cardPriceY, c)]);
      if (!c.sold) img.setInteractive({ useHandCursor: true }).on('pointerup', () => this.buy(() => buyCard(getRun(), i), t(`card.${c.id}.name`)));
    });
    L.add(this.add.text(S.weaponX0 - 88, S.labelY, t('shop.weapons'), textStyle(20, BT.color.textMid)).setOrigin(0, 0.5));
    st.weapons.forEach((w, i) => {
      const x = S.weaponX0 + i * S.weaponGap;
      const tile = weaponTile(this, this.gd.weapons.get(w.id), { x, y: S.weaponY, desc: true, onTap: w.sold ? undefined : () => this.buyWeap(i) }).setAlpha(w.sold ? S.soldAlpha : 1);
      L.add([tile, this.price(x, S.weaponPriceY, w)]);
    });
    L.add(this.add.text(S.accX0 - 114, S.lowLabelY, t('shop.accessories'), textStyle(20, BT.color.textMid)).setOrigin(0, 0.5));
    st.accessories.forEach((a, i) => {
      const x = S.accX0 + i * S.accGap;
      const tile = accessoryTile(this, this.gd.accessories.get(a.id), { x, y: S.accY, onTap: a.sold ? undefined : () => this.buyAcc(i) }).setAlpha(a.sold ? S.soldAlpha : 1);
      L.add([tile, this.price(x, S.accPriceY, a)]);
    });
    // 카드 제거 (방마다 한 번)
    const price = removePrice(run, this.gd);
    const btn = new Button(this, {
      x: S.removeX,
      y: S.accY,
      w: 300,
      h: 72,
      size: 22,
      text: st.removed ? t('shop.removed') : t('shop.remove', { price }),
      disabled: st.removed || run.gold < price,
      onClick: (e) => !e.disabled && this.openRemove(),
    });
    L.add([btn, this.add.text(S.removeX, S.accY + 56, t('shop.removeHint'), textStyle(15, BT.color.textDim, BT.font.body)).setOrigin(0.5)]);
  }

  /** 사기 결과 처리: 샀으면 다시 그림 + 안내, 못 샀으면 이유 */
  buy(fn, name) {
    if (this.overlay) return null;
    const r = fn();
    if (r.result === 'bought') {
      setRun(r.run);
      this.draw();
      this.toast.show(t('shop.bought', { name }));
    } else if (FAIL[r.result]) this.toast.show(t(FAIL[r.result]));
    return r.result;
  }

  buyAcc(i, swap = null) {
    const id = getRun().room.stock.accessories[i].id;
    const res = this.buy(() => buyAccessory(getRun(), i, this.gd.balance.run.accessorySlots, swap), t(`accessory.${id}.name`));
    if (res !== 'full') return;
    this.overlay = openAccessorySwap(this, this.m, {
      defs: this.gd.accessories,
      list: getRun().accessories,
      newId: id,
      onSwap: (k) => {
        this.overlay = null;
        this.buyAcc(i, k);
      },
      onGiveUp: () => (this.overlay = null),
    });
  }

  buyWeap(i, swap = null) {
    const W = this.gd.weapons;
    const id = getRun().room.stock.weapons[i].id;
    const res = this.buy(() => buyWeapon(getRun(), i, this.gd.balance.run.weaponSlots, W, swap), t(`weapon.${id}.name`));
    if (res !== 'full') return;
    const run = getRun();
    this.overlay = openWeaponSwap(this, this.m, {
      weapons: W,
      bag: bagOf(run.weapons, run.loadout, W),
      newId: id,
      onSwap: (k) => {
        this.overlay = null;
        this.buyWeap(i, k);
      },
      onGiveUp: () => (this.overlay = null),
    });
  }

  openRemove() {
    if (this.overlay) return;
    this.overlay = openDeckOverlay(this, this.m, {
      deck: getRun().deck,
      title: t('shop.removeTitle'),
      hint: t('shop.pickRemove'),
      onPick: (i) => {
        this.overlay = null;
        const id = getRun().deck[i].id;
        const r = buyRemoval(getRun(), this.gd, i);
        if (r.result !== 'removed') return FAIL[r.result] && this.toast.show(t(FAIL[r.result]));
        setRun(r.run);
        this.draw();
        this.toast.show(t('shop.removedCard', { name: t(`card.${id}.name`) }));
      },
      onClose: () => (this.overlay = null),
    });
  }
}
