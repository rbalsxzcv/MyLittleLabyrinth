// 이벤트 화면 (6단계): 왼쪽 그림 · 오른쪽 제목 · 본문 · 선택지 → 결과 요약 → (덱 카드 고르기) → 계속(보상 화면 또는 맵)
// 이벤트 = data/events.json, 문구 = ko.json event.<id>.title / body / choice.<선택지 id>, 결과 요약 = outcome.<op>
// 규칙은 systems/run/eventRoom.js · outcomes.js
import { prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { eventOf, chooseEvent, pendingPick, finishPick, finishEvent } from '../systems/run/eventRoom.js';
import { canChoose } from '../systems/run/outcomes.js';
import { canUpgrade } from '../systems/run/deckOps.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { Button } from '../ui/Button.js';
import { Toast } from '../ui/Toast.js';
import { RunHud } from '../ui/RunHud.js';
import { accessoryTip, textStyle, drawPanel } from '../ui/accessoryTile.js';
import { openDeckOverlay } from '../ui/DeckOverlay.js';
import { getRun, setRun } from './run/session.js';
import { goToRoom } from './run/flow.js';
import { walkRoom } from './run/devWalk.js';

const E = RT.event;
const signed = (v) => `${v > 0 ? '+' : ''}${v}`;

/** 결과 요약 한 줄 (outcome.<op> — {value} = 부호 붙은 값, {n} = 값 그대로, {pct}) */
export function outcomeText(outcomes) {
  if (!outcomes?.length) return t('outcome.none');
  return outcomes.map((o) => t(`outcome.${o.op}`, { value: signed(o.value), n: o.value, pct: o.pct })).join(' · ');
}

export class EventScene extends Phaser.Scene {
  constructor() {
    super('Event');
  }

  create() {
    document.body.dataset.scene = 'Event';
    const gd = getGameData();
    const ev = eventOf(getRun(), gd);
    if (!ev) return goToRoom(this);
    this.gd = gd;
    this.ev = ev;
    this.m = createMotion(this, { reduced: prefersReducedMotion() });
    this.overlay = null;
    this.toast = new Toast(this, this.m);
    this.hud = new RunHud(this, { onAccessory: (id) => this.toast.show(accessoryTip(gd.accessories.get(id))) }).set(getRun());
    const title = t(`event.${ev.id}.title`);
    const art = this.add.image(E.artX, E.artY, textureFor(this, `bg_event_${ev.id}`, { category: 'bg', label: title, w: E.artW, h: E.artH })).setDisplaySize(E.artW, E.artH);
    const frame = this.add.graphics({ x: E.artX, y: E.artY });
    drawPanel(frame, E.artW + 8, E.artH + 8, false);
    frame.setDepth(art.depth - 1);
    this.add.text(E.textX, E.titleY, title, textStyle(36)).setOrigin(0, 0.5);
    this.add.text(E.textX, E.bodyY, t(`event.${ev.id}.body`), { ...textStyle(20, BT.color.textMid, BT.font.body), wordWrap: { width: E.textW, useAdvancedWrap: true }, lineSpacing: 6 }).setOrigin(0, 0);
    this.layer = null;
    this.draw();
    walkRoom(this, () => this.autoPlay());
  }

  draw() {
    this.layer?.destroy(true);
    this.layer = this.add.container(0, 0);
    const run = getRun();
    this.hud.set(run);
    const chosen = run.room.chosen;
    if (!chosen) return this.drawChoices(run);
    const choice = this.ev.choices.find((c) => c.id === chosen);
    const x = E.textX + E.textW / 2;
    this.layer.add([
      this.add.text(x, E.choiceY0 - 10, t(`event.${this.ev.id}.choice.${chosen}`), textStyle(24)).setOrigin(0.5),
      this.add.text(x, E.choiceY0 + 30, outcomeText(choice.outcomes), textStyle(20, RT.gold, BT.font.body)).setOrigin(0.5),
    ]);
    if (pendingPick(run)) return this.openPick();
    this.layer.add(new Button(this, { x, y: E.continueY, w: 260, h: 64, size: 24, text: t('event.continue'), onClick: () => !this.overlay && this.leave() }));
  }

  drawChoices(run) {
    this.ev.choices.forEach((c, i) => {
      const ok = canChoose(run, c);
      const y = E.choiceY0 + i * E.choiceGap;
      const b = new Button(this, { x: E.textX + E.textW / 2, y, w: E.textW, h: E.choiceH, size: 22, text: t(`event.${this.ev.id}.choice.${c.id}`), disabled: !ok, onClick: (e) => this.choose(c, e.disabled) });
      b.label.setY(-12);
      const hint = ok ? outcomeText(c.outcomes) : t('event.needGold', { gold: c.require.gold });
      b.add(this.add.text(0, 16, hint, textStyle(16, ok ? RT.gold : '#ff8a8a', BT.font.body)).setOrigin(0.5));
      this.layer.add(b);
    });
  }

  choose(c, disabled) {
    if (this.overlay) return;
    if (disabled) return this.toast.show(t('event.needGold', { gold: c.require.gold }));
    setRun(chooseEvent(getRun(), this.gd, c.id));
    this.draw();
  }

  /** 덱에서 강화 · 제거할 카드 고르기 (닫으면 건너뜀) */
  openPick() {
    const kind = pendingPick(getRun());
    const upgrade = kind === 'upgrade';
    this.overlay = openDeckOverlay(this, this.m, {
      deck: getRun().deck,
      title: t(upgrade ? 'rest.pickTitle' : 'shop.removeTitle'),
      hint: t(upgrade ? 'rest.pickHint' : 'event.removeHint'),
      selectable: upgrade ? (entry) => canUpgrade(entry, this.gd.cards) : undefined,
      face: upgrade ? (entry) => ({ ...entry, upgraded: true }) : undefined,
      closeText: t('event.skipPick'),
      onPick: (i) => this.pick(i),
      onClose: () => this.pick(null),
    });
  }

  pick(index) {
    this.overlay = null;
    setRun(finishPick(getRun(), this.gd, index));
    this.draw();
  }

  leave() {
    setRun(finishEvent(getRun()));
    goToRoom(this); // 보상이 있으면 보상 화면, 없으면 맵
  }

  /** 개발용 자동 진행: 고를 수 있는 첫 선택지 → 고르기는 첫 카드 → 계속 */
  autoPlay() {
    const run = getRun();
    const c = this.ev.choices.find((x) => canChoose(run, x));
    this.overlay?.close();
    this.overlay = null;
    setRun(chooseEvent(run, this.gd, c.id));
    while (pendingPick(getRun())) {
      const deck = getRun().deck;
      const i = pendingPick(getRun()) === 'upgrade' ? deck.findIndex((e) => canUpgrade(e, this.gd.cards)) : 0;
      setRun(finishPick(getRun(), this.gd, i < 0 ? null : i));
    }
    this.time.delayedCall(BT.motion.dramatic, () => this.leave());
  }
}
