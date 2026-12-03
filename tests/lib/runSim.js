// 테스트용 런 자동 진행 (6단계): 순수 로직만으로 시작 장비 → 맵 → 보스까지 한 판
// 아주 단순한 규칙 — 길: 체력이 반 아래면 휴식 칸, 아니면 첫 칸 / 전투: autoplay.js /
// 보상: 카드는 첫 후보 · 장신구 · 무기는 칸이 남으면 받음 / 휴식: 체력 70% 아래면 회복, 아니면 강화 /
// 상점: 살 수 있는 첫 카드 하나 / 이벤트: 고를 수 있는 첫 선택지, 강화는 첫 강화 가능 카드 · 제거는 첫 카드
import { createBattle } from '../../src/systems/battle/battle.js';
import { createRun, availableNodes, enterNode, finishBattle, leaveRoom } from '../../src/systems/run/run.js';
import { BATTLE_TYPES } from '../../src/systems/run/rooms.js';
import { takeCard, takeAccessory, takeWeapon, skipReward } from '../../src/systems/run/claim.js';
import { restHeal, restUpgrade } from '../../src/systems/run/rest.js';
import { buyCard } from '../../src/systems/run/shop.js';
import { canUpgrade } from '../../src/systems/run/deckOps.js';
import { canChoose } from '../../src/systems/run/outcomes.js';
import { eventOf, chooseEvent, pendingPick, finishPick, finishEvent } from '../../src/systems/run/eventRoom.js';
import { autoPlay } from './autoplay.js';

function pickNode(run) {
  const ids = availableNodes(run);
  if (run.hp * 2 < run.maxHp) return ids.find((id) => run.map.nodes[id].type === 'rest') || ids[0];
  return ids[0];
}

function battle(run, data) {
  const b = createBattle({ data, deck: run.deck, loadout: run.loadout, accessories: run.accessories, enemies: run.room.enemies, seed: run.room.seed, player: { hp: run.hp, maxHp: run.maxHp } });
  autoPlay(b);
  return finishBattle(run, data, { hp: b.state.player.hp, result: b.state.result === 'win' ? 'win' : 'lose' });
}

function claimAll(run, data) {
  const R = data.balance.run;
  run.room.rewards.forEach((r, i) => {
    if (r.taken) return;
    if (r.kind === 'cards') run = takeCard(run, i, r.choices[0]);
    else if (r.kind === 'accessory') run = takeAccessory(run, i, R.accessorySlots).run;
    else if (r.kind === 'weapon') run = takeWeapon(run, i, R.weaponSlots, data.weapons).run;
    if (!run.room.rewards[i].taken) run = skipReward(run, i);
  });
  return leaveRoom(run);
}

function rest(run, data) {
  if (run.hp < run.maxHp * 0.7) return leaveRoom(restHeal(run, data.balance.rest.healPct).run);
  const i = run.deck.findIndex((e) => canUpgrade(e, data.cards));
  return leaveRoom(i < 0 ? restHeal(run, data.balance.rest.healPct).run : restUpgrade(run, i, data.cards));
}

function shop(run) {
  const i = run.room.stock.cards.findIndex((c) => c.price <= run.gold);
  return leaveRoom(i < 0 ? run : buyCard(run, i).run);
}

function event(run, data) {
  const c = eventOf(run, data).choices.find((x) => canChoose(run, x));
  run = chooseEvent(run, data, c.id);
  while (pendingPick(run)) {
    const i = pendingPick(run) === 'upgrade' ? run.deck.findIndex((e) => canUpgrade(e, data.cards)) : 0;
    run = finishPick(run, data, i < 0 ? null : i);
  }
  run = finishEvent(run);
  return run.room ? claimAll(run, data) : run;
}

/** 런 한 판 → 끝난 런 (런이 끝나지 않으면 예외) */
export function simulateRun(data, starterId, seed, maxRooms = 40) {
  let run = createRun({ data, starterId, seed });
  for (let n = 0; n < maxRooms && !run.result; n++) {
    run = enterNode(run, data, pickNode(run));
    const type = run.room.type;
    if (BATTLE_TYPES.has(type)) run = battle(run, data);
    else if (type === 'rest') run = rest(run, data);
    else if (type === 'shop') run = shop(run);
    else if (type === 'event') run = event(run, data);
    if (run.room?.rewards) run = claimAll(run, data);
    else if (run.room) throw new Error(`room not finished: ${type}`);
  }
  if (!run.result) throw new Error(`run did not end (seed ${seed})`);
  return run;
}

/** 한 줄 요약: "win f12 hp31 g140 deck14 acc2 w3" */
export const runLine = (r) => `${r.result} f${r.stats.floor} hp${r.hp} g${r.gold} deck${r.deck.length} acc${r.accessories.length} w${r.weapons.length}`;

/** 스냅샷: { 시작 세트 id: { run: [시드마다 한 줄] } } */
export function computeRunSnapshot(data, seeds) {
  const out = {};
  for (const sid of data.starters.keys()) out[sid] = { run: seeds.map((seed) => runLine(simulateRun(data, sid, seed))) };
  return out;
}
