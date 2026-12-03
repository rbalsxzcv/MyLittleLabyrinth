// 전투 ↔ 런 연결 (6단계): 런 전투면 덱 · 체력 · 무기 · 장신구 · 조우 · 시드를 런에서 가져오고,
// 끝나면 결과를 런에 반영(finishBattle)한 뒤 알맞은 버튼(계속 / 결과 보기)을 돌려줌
import { finishBattle } from '../../systems/run/run.js';
import { t } from '../../util/i18n.js';
import { getRun, setRun } from '../run/session.js';
import { goToRoom } from '../run/flow.js';
import { getGameData } from '../../util/gameData.js';

/** 런 전투 설정 (런이 없거나 전투 방이 아니면 null) */
export function runBattleSetup() {
  const run = getRun();
  if (!run?.room?.enemies || run.room.done) return null;
  return {
    deck: run.deck,
    loadout: run.loadout,
    accessories: run.accessories,
    enemies: run.room.enemies,
    seed: run.room.seed,
    player: { hp: run.hp, maxHp: run.maxHp },
    label: t('battle.floor', { floor: run.stats.floor, room: t(`node.${run.room.type}`) }),
  };
}

/** 전투가 끝남 → 런에 반영하고 결과 창 버튼 [[문구 키, 누르면]] */
export function runEndButtons(scene, battle) {
  const s = battle.state;
  const run = setRun(finishBattle(getRun(), getGameData(), { hp: s.player.hp, result: s.result }));
  if (run.result) return [['battle.seeResult', () => scene.scene.start('Result')]];
  return [['battle.continue', () => goToRoom(scene)]]; // 보상 화면으로
}
