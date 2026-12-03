// 1인칭 왼손 · 오른손 (기획서 2장): 화면 아래 양 끝에 무기를 든 손. 양손 무기는 한 자루를 두 주먹이 함께 쥠
// 무기 그림 = 에셋 id 'weapon_<무기 id>' (없으면 대체 도형). 손은 아직 그림이 없어서 팔 + 주먹 도형
// strike(hand) = 카드를 쓸 때 그 손이 화면 가운데 위로 나갔다 돌아옴 (전투 이벤트 play.hand)
// pulse(hand) = 무기 고유 효과 발동 (전투 이벤트 passive). 무기를 누르면 onTap(무기 id) → 장면이 설명 토스트
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { twoHanded } from '../systems/loadout.js';
import { tagChips } from './tagChips.js';

const WC = BT.battle.weapons;

/** 무기 고유 효과 설명 (ko.json weapon.<id>.desc, {자리} = passives 칸 · {tag}는 태그 이름으로) */
export function weaponDesc(weapon) {
  const p = Object.assign({}, ...(weapon.passives || []));
  if (p.tag) p.tag = t(`tag.${p.tag}`);
  return t(`weapon.${weapon.id}.desc`, p);
}

export class WeaponHands {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} motion createMotion 결과
   * @param {{loadout:{left:string|null, right:string|null}, weapons:Map, tags:Map, onTap?:(weaponId:string)=>void}} o
   */
  constructor(scene, motion, { loadout, weapons, tags, onTap }) {
    this.scene = scene;
    this.m = motion;
    this.onTap = onTap;
    this.slots = {}; // 'left' | 'right' | 'both' → { c, home }
    const two = twoHanded(loadout, weapons);
    if (two) {
      this.slots.both = this.build(WC.both, weapons.get(two), 2);
      tagChips(scene, WC.both.x, WC.chipsY, weapons.get(two).tags, tags).setDepth(BT.depth.hands);
      return;
    }
    for (const hand of ['left', 'right']) {
      const w = weapons.get(loadout[hand]) || null;
      this.slots[hand] = this.build(WC[hand], w, 1);
      if (w) tagChips(scene, WC[hand].x, WC.chipsY, w.tags, tags).setDepth(BT.depth.hands);
      else this.emptyLabel(WC[hand].x);
    }
  }

  /** 손 하나: 팔 · 무기 그림 · 주먹 (주먹 수 = fists) */
  build(pos, weapon, fists) {
    const s = this.scene;
    const size = WC.size;
    const gripY = size * WC.grip;
    const c = s.add.container(pos.x, pos.y).setAngle(pos.angle).setScale(pos.scale ?? 1).setDepth(BT.depth.hands);
    const F = WC.fist;
    const ys = fists === 2 ? [gripY - F.gap / 2, gripY + F.gap / 2] : [gripY];
    const arms = s.add.graphics();
    const hands = s.add.graphics();
    for (const y of ys) {
      arms.fillStyle(F.color, 1).fillRoundedRect(-WC.arm.w / 2, y, WC.arm.w, WC.arm.len, WC.arm.w / 2);
      arms.lineStyle(3, F.line, 1).strokeRoundedRect(-WC.arm.w / 2, y, WC.arm.w, WC.arm.len, WC.arm.w / 2);
      hands.fillStyle(F.color, 1).fillCircle(0, y, F.r).lineStyle(3, F.line, 1).strokeCircle(0, y, F.r);
    }
    c.add(arms);
    if (weapon) {
      const name = t(`weapon.${weapon.id}.name`);
      c.add(s.add.image(0, 0, textureFor(s, `weapon_${weapon.id}`, { category: 'weapon', label: name, w: size, h: size })).setDisplaySize(size, size));
      // 누르는 자리는 손 밖에 (찌르기 연출로 움직여도 제자리)
      const zone = s.add.zone(pos.x, pos.y, size * 0.8, size * 0.8).setInteractive({ useHandCursor: true }).setDepth(BT.depth.hands);
      zone.on('pointerdown', () => this.onTap?.(weapon.id));
    } else c.setAlpha(WC.emptyAlpha);
    c.add(hands);
    return { c, home: { x: pos.x, y: pos.y, angle: pos.angle, scale: pos.scale ?? 1 } };
  }

  emptyLabel(x) {
    this.scene.add
      .text(x, WC.chipsY, t('battle.emptyHand'), { fontFamily: FONT, fontSize: '16px', fontStyle: BT.font.bold, color: BT.color.textDim, stroke: BT.color.textStroke, strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(BT.depth.hands);
  }

  /** 고유 효과 발동: 그 손이 톡 커졌다 돌아옴 */
  async pulse(hand) {
    const slot = this.slots[hand];
    if (!slot || this.m.reduced) return;
    const { c, home } = slot;
    await this.m.tween(c, { scale: home.scale * WC.pulse }, 'fast', 'out');
    await this.m.tween(c, { scale: home.scale }, 'base', 'pop');
  }

  /** 카드를 쓴 손이 앞으로 (hand = 'left'|'right'|'both'|null, null이면 아무것도 안 함) */
  async strike(hand) {
    const slot = this.slots[hand];
    if (!slot || this.m.reduced) return;
    const { c, home } = slot;
    const S = WC.strike;
    this.m.kill(c);
    await this.m.tween(c, { x: home.x + (BT.W / 2 - home.x) * S.reach, y: home.y - S.lift, angle: home.angle * 0.3, scale: home.scale * S.scale }, 'fast', 'out');
    await this.m.tween(c, { x: home.x, y: home.y, angle: home.angle, scale: home.scale }, 'base', 'out');
  }
}
