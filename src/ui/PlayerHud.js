// 플레이어 쪽 화면 부품: 왼쪽 아래 체력 · 방어도 · 상태 줄 · 뽑을 더미, 오른쪽 아래 에너지 · 버린 더미 · 턴 종료 (기획서 2장)
import { FONT } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { iconKey } from '../fx/icons.js';
import { t } from '../util/i18n.js';
import { Button } from './Button.js';
import { StatusRow } from './StatusRow.js';

const L = BT.battle;
const textStyle = (size, color = BT.color.text) => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: BT.font.bold, color, stroke: BT.color.textStroke, strokeThickness: 5 });

export class PlayerHud {
  /** @param {{onEndTurn:Function, statusDefs:Map, onStatusTap:(id:string, value:number)=>void}} o */
  constructor(scene, motion, o) {
    this.scene = scene;
    this.m = motion;
    const s = scene;
    const d = BT.depth.top;
    // 체력
    const H = L.hp;
    s.add.image(H.x - 4, H.y, iconKey(s, 'hp')).setDisplaySize(36, 36).setTint(BT.color.hpLow).setDepth(d);
    this.hpBg = s.add.rectangle(H.x + 20, H.y, H.w, H.h, 0x1a1226).setOrigin(0, 0.5).setStrokeStyle(2, 0x000000).setDepth(d);
    this.hpFill = s.add.rectangle(H.x + 20, H.y, H.w, H.h, BT.color.hpLow).setOrigin(0, 0.5).setDepth(d);
    this.hpText = s.add.text(H.x + 20 + H.w / 2, H.y, '', textStyle(18)).setOrigin(0.5).setDepth(d);
    // 방어도
    const K = L.block;
    this.block = s.add.container(K.x, K.y).setDepth(d).setVisible(false);
    this.block.add([
      s.add.image(0, 0, iconKey(s, 'shield')).setDisplaySize(K.size, K.size).setTint(BT.color.shield),
      (this.blockText = s.add.text(0, 2, '', textStyle(22)).setOrigin(0.5)),
    ]);
    // 뽑을 더미 · 버린 더미 (개수)
    this.drawPile = this.pile(L.drawPile, 'battle.drawPile', d);
    this.discardPile = this.pile(L.discardPile, 'battle.discardPile', d);
    // 에너지 구슬
    const N = L.energy;
    this.energy = s.add.container(N.x, N.y).setDepth(d);
    const orb = s.add.graphics();
    orb.fillStyle(0x2a1d47, 1).fillCircle(0, 0, N.r).lineStyle(4, BT.color.gold, 1).strokeCircle(0, 0, N.r);
    this.energyText = s.add.text(0, 0, '', textStyle(32)).setOrigin(0.5);
    this.energy.add([orb, this.energyText]);
    // 턴 종료
    const T = L.endTurn;
    this.endTurn = new Button(s, { x: T.x, y: T.y, w: T.w, h: T.h, size: 24, text: t('battle.endTurn'), onClick: (e) => !e.disabled && o.onEndTurn() });
    this.endTurn.setDepth(d);
    // 내 상태 (탄환 · 마력 · 힘 · 취약 …)
    const P = L.playerStatus;
    this.statusRow = new StatusRow(s, motion, { x: P.x, y: P.y, depth: d, defs: o.statusDefs, onTap: o.onStatusTap });
  }

  setStatus(id, value) {
    this.statusRow.set(id, value);
  }

  pile(pos, labelKey, depth) {
    const s = this.scene;
    const c = s.add.container(pos.x, pos.y).setDepth(depth);
    const back = s.add.graphics();
    back.fillStyle(0x2a1d47, 1).fillRoundedRect(-24, -32, 48, 64, 6).lineStyle(2, 0x9a93ad, 1).strokeRoundedRect(-24, -32, 48, 64, 6);
    const count = s.add.text(0, 0, '0', textStyle(24)).setOrigin(0.5);
    const label = s.add.text(0, 44, t(labelKey), textStyle(14, BT.color.textMid)).setOrigin(0.5);
    c.add([back, count, label]);
    return { c, count, pos };
  }

  setHp(hp, max) {
    this.hpText.setText(t('battle.hp', { hp, max }));
    this.m.tween(this.hpFill, { width: Math.max(0, (L.hp.w * hp) / max) }, 'base');
  }

  setBlock(block) {
    this.block.setVisible(block > 0);
    this.blockText.setText(String(block));
    if (block > 0 && !this.m.reduced) this.m.tween(this.block, { scale: { from: 1.35, to: 1 } }, 'fast', 'pop');
  }

  setEnergy(value, max) {
    this.energyText.setText(`${value}/${max}`);
    this.energyText.setColor(value > 0 ? BT.color.text : BT.color.textDim);
  }

  setPiles(draw, discard) {
    this.drawPile.count.setText(String(draw));
    this.discardPile.count.setText(String(discard));
  }

  /** 내 턴이 아니거나 연출 중이면 턴 종료 버튼을 막음 */
  setTurnEnabled(on) {
    this.endTurn.setDisabled(!on);
  }

  /** 맞은 위치 (피해 숫자 · 방어도 숫자 자리) */
  hpCenter() {
    return { x: L.hp.x + 20 + L.hp.w / 2, y: L.hp.y - 40 };
  }
}
