// 휴식 화면 (6단계, 기획서 4장 4번): 체력 회복 또는 카드 한 장 강화 (한 번) → 맵으로
// 규칙은 systems/run/rest.js, 강화할 카드는 덱 창(ui/DeckOverlay.js)에서 강화된 모습으로 미리 보며 고름
import { prefersReducedMotion } from '../fx/phaserHost.js';
import { BT } from '../fx/theme.js';
import { RT } from '../fx/runTheme.js';
import { createMotion } from '../fx/motion.js';
import { restHeal, restUpgrade, healAmount } from '../systems/run/rest.js';
import { canUpgrade, upgradableIndexes } from '../systems/run/deckOps.js';
import { getGameData } from '../util/gameData.js';
import { textureFor } from '../util/assetLoader.js';
import { t } from '../util/i18n.js';
import { Button } from '../ui/Button.js';
import { Toast } from '../ui/Toast.js';
import { RunHud } from '../ui/RunHud.js';
import { accessoryTip, textStyle } from '../ui/accessoryTile.js';
import { openDeckOverlay } from '../ui/DeckOverlay.js';
import { getRun, setRun } from './run/session.js';
import { backToMap } from './run/flow.js';
import { walkRoom } from './run/devWalk.js';

const R = RT.rest;

export class RestScene extends Phaser.Scene {
  constructor() {
    super('Rest');
  }

  create() {
    document.body.dataset.scene = 'Rest';
    const run = getRun();
    if (run?.room?.type !== 'rest') return backToMap(this);
    this.gd = getGameData();
    this.m = createMotion(this, { reduced: prefersReducedMotion() });
    this.overlay = null;
    this.add.image(BT.W / 2, BT.H / 2, textureFor(this, 'bg_rest', { category: 'bg', label: t('asset.bg_rest') })).setDisplaySize(BT.W, BT.H).setAlpha(0.35);
    this.toast = new Toast(this, this.m);
    this.hud = new RunHud(this, { onAccessory: (id) => this.toast.show(accessoryTip(this.gd.accessories.get(id))) }).set(run);
    this.add.text(BT.W / 2, R.titleY, t('rest.title'), textStyle(44)).setOrigin(0.5);
    this.hint = this.add.text(BT.W / 2, R.hintY, '', textStyle(20, BT.color.textMid, BT.font.body)).setOrigin(0.5);
    const pct = this.gd.balance.rest.healPct;
    this.healBtn = new Button(this, { x: BT.W / 2 - R.gap / 2, y: R.btnY, w: R.btnW, h: R.btnH, size: 24, text: t('rest.heal', { amount: healAmount(run, pct) }), onClick: (e) => !e.disabled && this.heal() });
    this.upBtn = new Button(this, { x: BT.W / 2 + R.gap / 2, y: R.btnY, w: R.btnW, h: R.btnH, size: 24, text: t('rest.upgrade'), onClick: (e) => !e.disabled && this.openUpgrade() });
    this.add.text(this.healBtn.x, R.btnY + R.btnH / 2 + 26, t('rest.healHint', { pct }), textStyle(16, BT.color.textDim, BT.font.body)).setOrigin(0.5);
    this.add.text(this.upBtn.x, R.btnY + R.btnH / 2 + 26, t('rest.upgradeHint'), textStyle(16, BT.color.textDim, BT.font.body)).setOrigin(0.5);
    new Button(this, { x: BT.W / 2, y: R.leaveY, w: 240, h: 64, size: 24, text: t('reward.continue'), onClick: () => !this.overlay && backToMap(this) });
    this.refresh();
    walkRoom(this, () => {
      this.heal();
      this.time.delayedCall(BT.motion.dramatic, () => backToMap(this));
    });
  }

  refresh() {
    const run = getRun();
    this.hud.set(run);
    const used = !!run.room.used;
    this.healBtn.setDisabled(used || run.hp >= run.maxHp);
    this.upBtn.setDisabled(used || !upgradableIndexes(run.deck, this.gd.cards).length);
    this.hint.setText(t(used ? 'rest.done' : 'rest.hint'));
  }

  heal() {
    const r = restHeal(getRun(), this.gd.balance.rest.healPct);
    if (!r.healed) return;
    setRun(r.run);
    this.toast.show(t('rest.healed', { amount: r.healed }));
    this.refresh();
  }

  openUpgrade() {
    if (this.overlay) return;
    const run = getRun();
    this.overlay = openDeckOverlay(this, this.m, {
      deck: run.deck,
      title: t('rest.pickTitle'),
      hint: t('rest.pickHint'),
      selectable: (entry) => canUpgrade(entry, this.gd.cards),
      face: (entry) => ({ ...entry, upgraded: true }),
      onPick: (i) => {
        this.overlay = null;
        const id = getRun().deck[i].id;
        setRun(restUpgrade(getRun(), i, this.gd.cards));
        this.toast.show(t('rest.upgraded', { name: t(`card.${id}.name`) }));
        this.refresh();
      },
      onClose: () => (this.overlay = null),
    });
  }
}
