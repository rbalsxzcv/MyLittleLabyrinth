// 시험 장비 화면 (3단계): 시작 덱 + 왼손 · 오른손 무기를 골라 시험 전투로. 같은 덱으로 무기만 바꿔 봉인이 달라지는 걸 확인
// 6단계에서 맵의 무기 교체 화면으로 이어짐 (장착 규칙은 src/systems/loadout.js equip · unequip 그대로)
// 조작: 손 칸을 눌러 고름 → 무기를 누르면 그 칸에 장착 (양손 무기는 두 칸). 고른 칸을 한 번 더 누르면 비움
// 5단계: 장신구 칸 줄 + '장신구 고르기' 창. 칸이 가득이면 바꾸기 창 (규칙은 src/systems/accessories.js)
// 개발 주소(localhost): &acc=whetstone,hourglass (가진 장신구) · &open=picker (고르기 창) · &gain=<id> (얻기 → 가득이면 바꾸기 창)
import { FONT, prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { createMotion } from '../fx/motion.js';
import { randomSeed } from '../systems/rng.js';
import { activeTags, equip, unequip, isSealed, validateLoadout, twoHanded } from '../systems/loadout.js';
import { gainAccessory, swapAccessory, dropAccessory, accessoryListIssues } from '../systems/accessories.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { Button } from '../ui/Button.js';
import { tagChips } from '../ui/tagChips.js';
import { weaponDesc } from '../ui/WeaponHands.js';
import { Toast } from '../ui/Toast.js';
import { AccessorySlots } from '../ui/AccessorySlots.js';
import { openAccessoryPicker, openAccessorySwap } from '../ui/AccessoryOverlay.js';
import { devParams } from './battle/devAuto.js';

const L = BT.loadout;
const text = (size, color = BT.color.text, weight = BT.font.bold) => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: weight, color, stroke: BT.color.textStroke, strokeThickness: 4 });

export class LoadoutScene extends Phaser.Scene {
  constructor() {
    super('Loadout');
  }

  /** @param {{starter?:string, loadout?:{left:string|null, right:string|null}, accessories?:string[]}} data 전투에서 '장비 바꾸기'로 오면 그때 장비 그대로 */
  create(data = {}) {
    document.body.dataset.scene = 'Loadout';
    const gd = getGameData();
    this.gd = gd;
    this.m = createMotion(this, { reduced: prefersReducedMotion() });
    const starter = gd.starters.get(data.starter) || [...gd.starters.values()][0];
    this.starterId = starter.id;
    this.loadout = data.loadout && !validateLoadout(data.loadout, gd.weapons).length ? { ...data.loadout } : { ...starter.loadout };
    this.sel = 'right';
    this.maxAcc = gd.balance.run.accessorySlots;
    const acc = data.accessories || [];
    this.accessories = accessoryListIssues(acc, gd.accessories, this.maxAcc).length ? [] : [...acc];
    this.overlay = null;

    this.add.image(BT.W / 2, BT.H / 2, textureFor(this, 'bg_title', { category: 'bg', label: t('asset.bg_title') })).setDisplaySize(BT.W, BT.H).setAlpha(0.35);
    this.add.text(BT.W / 2, L.titleY, t('loadout.title'), text(40)).setOrigin(0.5);
    this.add.text(BT.W / 2, L.hintY, t('loadout.hint'), text(18, BT.color.textMid, BT.font.body)).setOrigin(0.5);

    // 시작 덱 (덱 + 기본 장비)
    const starters = [...gd.starters.values()];
    const sx = (i) => BT.W / 2 + (i - (starters.length - 1) / 2) * L.starterGap;
    this.add.text(sx(0) - L.starterW / 2 - 20, L.starterY, t('loadout.starter'), text(20, BT.color.textMid)).setOrigin(1, 0.5);
    this.starterButtons = starters.map((s, i) => {
      const b = new Button(this, { x: sx(i), y: L.starterY, w: L.starterW, h: 60, size: 24, text: t(`starter.${s.id}.name`), onClick: () => this.pickStarter(s.id) });
      b.starterId = s.id;
      return b;
    });

    // 손 칸 두 개
    this.slots = {
      left: this.slot('left', BT.W / 2 - L.slotGap / 2),
      right: this.slot('right', BT.W / 2 + L.slotGap / 2),
    };

    // 무기 가방
    const weapons = [...gd.weapons.values()];
    this.add.text(BT.W / 2, L.bagY - L.tileH / 2 - 22, t('loadout.bag'), text(20, BT.color.textMid)).setOrigin(0.5);
    this.tiles = weapons.map((w, i) => this.tile(w, BT.W / 2 + (i - (weapons.length - 1) / 2) * L.tileGap, L.bagY));

    // 장신구 칸 줄 (누르면 빼기) + 고르기 창
    this.accSlots = new AccessorySlots(this, { y: L.accY, max: this.maxAcc, onSlot: (i) => this.dropAcc(i), onPick: () => this.openPicker() });
    this.toast = new Toast(this, this.m);

    // 아래: 타이틀로 · 요약 · 전투 시작
    new Button(this, { x: 150, y: L.bottomY, w: 220, h: 64, size: 24, text: t('loadout.back'), onClick: () => this.scene.start('Title') });
    new Button(this, { x: BT.W - 170, y: L.bottomY, w: 260, h: 64, size: 26, text: t('loadout.start'), onClick: () => this.start() });
    this.summary = null;

    this.input.keyboard?.on('keydown-ESC', () => (this.overlay ? this.closeOverlay() : this.scene.start('Title')));
    this.input.keyboard?.on('keydown-ENTER', () => !this.overlay && this.start());
    this.refresh();
    const dev = devParams();
    if (dev.open === 'picker') this.openPicker();
    else if (dev.gain) this.gainAcc(dev.gain);
  }

  start() {
    this.scene.start('Battle', { starter: this.starterId, loadout: this.loadout, accessories: this.accessories, seed: randomSeed() });
  }

  // ── 장신구 ──
  closeOverlay() {
    this.overlay?.close();
    this.overlay = null;
  }

  openPicker() {
    this.closeOverlay();
    this.overlay = openAccessoryPicker(this, this.m, {
      defs: this.gd.accessories,
      owned: this.accessories,
      onPick: (id) => this.gainAcc(id),
      onClose: () => (this.overlay = null),
    });
  }

  /** 얻기: 빈 칸이면 넣고 창 닫기 · 이미 있으면 안내 · 가득이면 바꾸기 창 */
  gainAcc(id) {
    if (!this.gd.accessories.has(id)) return;
    const r = gainAccessory(this.accessories, id, this.maxAcc);
    if (r.result === 'duplicate') return this.toast.show(t('accessory.duplicate'));
    this.closeOverlay();
    if (r.result === 'added') {
      this.accessories = r.list;
      return this.refresh();
    }
    this.overlay = openAccessorySwap(this, this.m, {
      defs: this.gd.accessories,
      list: this.accessories,
      newId: id,
      onSwap: (i) => {
        this.overlay = null;
        this.accessories = swapAccessory(this.accessories, i, id);
        this.refresh();
      },
      onGiveUp: () => (this.overlay = null),
    });
  }

  dropAcc(i) {
    if (this.overlay || !this.accessories[i]) return;
    this.accessories = dropAccessory(this.accessories, i);
    this.refresh();
  }

  pickStarter(id) {
    this.starterId = id;
    this.loadout = { ...this.gd.starters.get(id).loadout };
    this.refresh();
  }

  onSlot(hand) {
    if (this.sel === hand && this.loadout[hand]) this.loadout = unequip(this.loadout, hand, this.gd.weapons);
    this.sel = hand;
    this.refresh();
  }

  onTile(id) {
    this.loadout = equip(this.loadout, id, this.sel, this.gd.weapons);
    this.refresh();
  }

  /** 둥근 판 다시 그리기 (on = 골랐거나 장착 중 → 금색 테두리) */
  panel(g, w, h, on) {
    g.clear();
    g.fillStyle(BT.color.panel, 0.92).fillRoundedRect(-w / 2, -h / 2, w, h, BT.radius.panel);
    g.lineStyle(on ? 4 : 2, on ? BT.color.gold : BT.color.panelLine, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, BT.radius.panel);
  }

  slot(hand, x) {
    const c = this.add.container(x, L.slotY);
    const bg = this.add.graphics();
    const label = this.add.text(0, -L.slotH / 2 - 22, t(`loadout.${hand}`), text(22)).setOrigin(0.5);
    const content = this.add.container(0, 0);
    c.add([bg, label, content]);
    const zone = this.add.zone(x, L.slotY, L.slotW, L.slotH).setInteractive({ useHandCursor: true });
    zone.on('pointerup', () => this.onSlot(hand));
    return { c, bg, content };
  }

  /** 손 칸 안: 왼쪽 무기 그림 · 오른쪽 이름 / 한손·양손 / 태그, 아래 고유 효과 */
  fillSlot(view, hand) {
    view.content.removeAll(true);
    const w = this.gd.weapons.get(this.loadout[hand]);
    const art = 100;
    const artX = -L.slotW / 2 + 16 + art / 2;
    const colX = (artX + art / 2 + L.slotW / 2) / 2;
    if (!w) {
      view.content.add(this.add.text(0, 0, t('battle.emptyHand'), text(24, BT.color.textDim)).setOrigin(0.5));
      return;
    }
    const name = t(`weapon.${w.id}.name`);
    const top = -14; // 그림 · 이름 묶음 가운데 (아래 줄은 고유 효과 설명)
    view.content.add([
      this.add.image(artX, top, textureFor(this, `weapon_${w.id}`, { category: 'weapon', label: name, w: art, h: art })).setDisplaySize(art, art),
      this.add.text(colX, top - 34, name, text(26)).setOrigin(0.5),
      this.add.text(colX, top - 4, t(w.hands === 2 ? 'weapon.hands.two' : 'weapon.hands.one'), text(16, BT.color.textMid, BT.font.body)).setOrigin(0.5),
      tagChips(this, colX, top + 30, w.tags, this.gd.tags),
      this.add.text(0, L.slotH / 2 - 18, weaponDesc(w), text(15, BT.loadout.descColor, BT.font.body)).setOrigin(0.5),
    ]);
  }

  tile(w, x, y) {
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const name = t(`weapon.${w.id}.name`);
    const a = L.tileArt;
    const artY = -L.tileH / 2 + 10 + a / 2;
    c.add([
      bg,
      this.add.image(0, artY, textureFor(this, `weapon_${w.id}`, { category: 'weapon', label: name, w: a, h: a })).setDisplaySize(a, a),
      this.add.text(0, artY + a / 2 + 16, `${name} · ${t(w.hands === 2 ? 'weapon.hands.two' : 'weapon.hands.one')}`, text(17)).setOrigin(0.5),
      tagChips(this, 0, L.tileH / 2 - 20, w.tags, this.gd.tags, 14),
    ]);
    const zone = this.add.zone(x, y, L.tileW, L.tileH).setInteractive({ useHandCursor: true });
    zone.on('pointerup', () => this.onTile(w.id));
    return { id: w.id, bg };
  }

  refresh() {
    const gd = this.gd;
    for (const b of this.starterButtons) b.setFocus(b.starterId === this.starterId);
    for (const hand of ['left', 'right']) {
      this.panel(this.slots[hand].bg, L.slotW, L.slotH, this.sel === hand);
      this.fillSlot(this.slots[hand], hand);
    }
    const two = twoHanded(this.loadout, gd.weapons);
    for (const tile of this.tiles) {
      const on = two ? tile.id === two : tile.id === this.loadout.left || tile.id === this.loadout.right;
      this.panel(tile.bg, L.tileW, L.tileH, on);
    }
    this.accSlots.set(this.accessories);
    this.drawSummary();
  }

  /** 쓸 수 있는 태그 + 이 덱에서 봉인되는 카드 수 */
  drawSummary() {
    this.summary?.destroy();
    const gd = this.gd;
    const tags = activeTags(this.loadout, gd.weapons);
    const deck = gd.starters.get(this.starterId).deck;
    const sealed = deck.filter((id) => isSealed(gd.cards.get(id), tags)).length;
    const y = L.bottomY;
    const c = this.add.container(BT.W / 2, 0);
    c.add(this.add.text(0, y - 24, t('loadout.tags'), text(16, BT.color.textMid)).setOrigin(0.5));
    if (tags.size) c.add(tagChips(this, 0, y + 4, [...gd.tags.keys()].filter((id) => tags.has(id)), gd.tags));
    else c.add(this.add.text(0, y + 4, t('loadout.noTags'), text(16, BT.color.textDim)).setOrigin(0.5));
    c.add(this.add.text(0, y + 36, t('loadout.sealed', { count: sealed, total: deck.length }), text(18, sealed ? BT.sealed.stamp : BT.color.textMid)).setOrigin(0.5));
    this.summary = c;
  }
}
