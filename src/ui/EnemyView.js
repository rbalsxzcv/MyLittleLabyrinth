// 적 한 마리: 정면 일러스트(에셋 id = 적 정의 id, 없으면 대체 도형) + 머리 위 의도 + 이름 · 체력 막대 · 방어도 · 상태 줄
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { iconKey } from '../fx/icons.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { StatusRow } from './StatusRow.js';

const E = BT.battle.enemy;
const textStyle = (size, color = BT.color.text) => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: BT.font.bold, color, stroke: BT.color.textStroke, strokeThickness: 5 });

export class EnemyView {
  /**
   * @param {{id:string, defId:string, hp:number, maxHp:number, block:number}} unit 전투 상태의 적
   * @param {{defs:Map, onTap:(id:string, value:number)=>void}} status 상태 정의 · 상태 아이콘을 눌렀을 때
   */
  constructor(scene, motion, unit, x, status) {
    this.scene = scene;
    this.m = motion;
    this.id = unit.id;
    this.x = x;
    const name = t(`enemy.${unit.defId}.name`);
    this.root = scene.add.container(x, 0).setDepth(BT.depth.enemy);
    this.art = scene.add.image(0, E.y, textureFor(scene, unit.defId, { category: 'enemy', label: name })).setDisplaySize(E.size, E.size);
    this.artScale = { x: this.art.scaleX, y: this.art.scaleY };
    this.ring = scene.add.graphics().setAlpha(0); // 조준 표시
    this.ring.lineStyle(6, BT.arrow.attack, 1).strokeRoundedRect(-E.size / 2 - 6, E.y - E.size / 2 - 6, E.size + 12, E.size + 12, 16);
    this.nameText = scene.add.text(0, E.nameY, name, textStyle(26)).setOrigin(0.5);
    this.hpBg = scene.add.rectangle(-E.hpW / 2, E.hpY, E.hpW, E.hpH, 0x1a1226).setOrigin(0, 0.5).setStrokeStyle(2, 0x000000);
    this.hpFill = scene.add.rectangle(-E.hpW / 2, E.hpY, E.hpW, E.hpH, BT.color.hpLow).setOrigin(0, 0.5);
    this.hpText = scene.add.text(0, E.hpY, '', textStyle(16)).setOrigin(0.5);
    this.blockBadge = this.badge(-E.hpW / 2 - 26, E.hpY, 'shield', BT.color.shield);
    this.intent = scene.add.container(0, E.intentY);
    this.intentIcon = scene.add.image(-22, 0, iconKey(scene, 'attack')).setDisplaySize(48, 48);
    this.intentText = scene.add.text(10, 0, '', textStyle(32)).setOrigin(0, 0.5);
    // 곁들임 아이콘 (공격 + 방어 · 강화 · 약화) 최대 2개
    this.intentExtras = [0, 1].map(() => scene.add.image(0, 0, iconKey(scene, 'shield')).setDisplaySize(32, 32).setVisible(false));
    this.intent.add([this.intentIcon, this.intentText, ...this.intentExtras]);
    this.root.add([this.ring, this.art, this.nameText, this.hpBg, this.hpFill, this.hpText, this.blockBadge.c, this.intent]);
    // 탭 대상 (대상 카드를 고른 뒤 적을 탭)
    this.zone = scene.add.zone(x, E.y, E.size, E.size + 120).setInteractive().setDepth(BT.depth.enemy);
    this.statusRow = new StatusRow(scene, motion, { x, y: E.statusY, align: 'center', depth: BT.depth.enemy + 1, defs: status.defs, onTap: status.onTap });
    this.setHp(unit.hp, unit.maxHp);
    this.setBlock(unit.block);
  }

  setStatus(id, value) {
    this.statusRow.set(id, value);
  }

  badge(x, y, icon, tint) {
    const c = this.scene.add.container(x, y).setVisible(false);
    const img = this.scene.add.image(0, 0, iconKey(this.scene, icon)).setDisplaySize(40, 40).setTint(tint);
    const txt = this.scene.add.text(0, 1, '', textStyle(18)).setOrigin(0.5);
    c.add([img, txt]);
    return { c, txt };
  }

  center() {
    return { x: this.x, y: E.y };
  }

  contains(x, y) {
    return Math.abs(x - this.x) <= E.size / 2 && y >= E.y - E.size / 2 && y <= E.hpY + 20;
  }

  setHp(hp, maxHp) {
    this.hp = hp;
    this.hpText.setText(t('battle.hp', { hp, max: maxHp }));
    this.m.tween(this.hpFill, { width: Math.max(0, (E.hpW * hp) / maxHp) }, 'base');
  }

  setBlock(block) {
    this.blockBadge.c.setVisible(block > 0);
    this.blockBadge.txt.setText(String(block));
    if (block > 0 && !this.m.reduced) this.m.tween(this.blockBadge.c, { scale: { from: 1.4, to: 1 } }, 'fast', 'pop');
  }

  /**
   * 의도 표시: 공격 = 칼 + 수치(×타수), 방어 = 방패 + 수치, 강화 = 위 화살표(금색), 약화 = 아래 화살표(보라)
   * 여러 가지면 주 아이콘 하나 + 곁들임 작은 아이콘 (예: 공격 + 방패, 방어 + 강화)
   */
  setIntent(intent) {
    if (!intent) {
      this.intent.setVisible(false);
      return;
    }
    this.intent.setVisible(true);
    const parts = [];
    if (intent.damage > 0) parts.push({ icon: 'attack', tint: 0xff8a6a, text: intent.hits > 1 ? `${intent.damage}x${intent.hits}` : String(intent.damage) });
    if (intent.block > 0) parts.push({ icon: 'shield', tint: BT.color.shield, text: String(intent.block) });
    if (intent.buff) parts.push({ icon: 'buff', tint: BT.color.gold, text: '' });
    if (intent.debuff) parts.push({ icon: 'debuff', tint: BT.color.debuff, text: '' });
    const [main = { icon: 'buff', tint: BT.color.textDim, text: '?' }, ...extra] = parts;
    this.intentIcon.setTexture(iconKey(this.scene, main.icon)).setTint(main.tint);
    this.intentText.setText(main.text);
    let x = this.intentText.x + this.intentText.width + 22;
    this.intentExtras.forEach((img, i) => {
      const p = extra[i];
      img.setVisible(!!p);
      if (!p) return;
      img.setTexture(iconKey(this.scene, p.icon)).setTint(p.tint).setX(x);
      x += 36;
    });
    if (!this.m.reduced) this.m.tween(this.intent, { scale: { from: 1.3, to: 1 } }, 'base', 'pop');
  }

  setAimed(on) {
    this.m.tween(this.ring, { alpha: on ? 1 : 0 }, 'instant');
  }

  /** 맞음: 흰 번쩍임 + 뒤로 밀림 */
  async hit() {
    if (this.m.instant) return;
    this.art.setTintFill(0xffffff);
    this.scene.time.delayedCall(BT.hit.flash, () => this.art.clearTint());
    if (this.m.reduced) return;
    await this.m.tween(this.art, { y: E.y - 14, scaleX: this.artScale.x * 0.97, scaleY: this.artScale.y * 0.97 }, 'instant', 'out');
    await this.m.tween(this.art, { y: E.y, scaleX: this.artScale.x, scaleY: this.artScale.y }, 'base', 'out');
  }

  /** 공격: 앞으로 크게 다가옴 (1인칭 — 화면 쪽으로) */
  async lunge() {
    if (this.m.reduced || this.m.instant) return;
    await this.m.tween(this.art, { scaleX: this.artScale.x * 1.12, scaleY: this.artScale.y * 1.12, y: E.y + 20 }, 'fast', 'in');
    await this.m.tween(this.art, { scaleX: this.artScale.x, scaleY: this.artScale.y, y: E.y }, 'base', 'out');
  }

  async die() {
    this.zone.disableInteractive();
    this.intent.setVisible(false);
    for (const id of Object.keys(this.statusRow.values)) this.statusRow.set(id, 0);
    await this.m.tween(this.root, { alpha: 0, y: 30 }, 'slow', 'in');
  }
}
