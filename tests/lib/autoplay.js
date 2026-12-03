// 테스트용 자동 전투 (회귀 스냅샷 · 밸런스 확인) — 아주 단순한 규칙:
// 쓸 수 있는 카드 중 비용이 가장 높은 것부터(같으면 손패 순서), 대상은 체력이 가장 낮은 적. 쓸 게 없으면 턴 종료
import { createBattle } from '../../src/systems/battle/battle.js';

export function autoPlay(battle, maxSteps = 2000) {
  battle.start();
  for (let i = 0; i < maxSteps && !battle.state.result; i++) {
    const options = battle.state.piles.hand.filter((u) => battle.canPlay(u).ok).map((u) => ({ u, card: battle.cardOf(u) }));
    if (!options.length) {
      battle.endTurn();
      continue;
    }
    options.sort((a, b) => b.card.cost - a.card.cost);
    const pick = options[0];
    const target = battle.needsTarget(pick.u)
      ? battle.state.enemies.filter((e) => e.hp > 0).sort((a, b) => a.hp - b.hp)[0].id
      : null;
    battle.play(pick.u, target);
  }
  const s = battle.state;
  return `${s.result || 'timeout'} t${s.turn} hp${s.player.hp}`;
}

/** 스냅샷: { 'starter:적들': { auto: [시드마다 결과] } } — 시작 세트의 시작 장비로 */
export function computeBattleSnapshot(data, seeds) {
  const out = {};
  // 장신구 묶음: 데이터 순서대로 칸 수만큼씩 (5단계) — 없음 + 묶음마다
  const ids = [...(data.accessories?.keys() || [])];
  const size = data.balance.run?.accessorySlots || 3;
  const groups = [[]];
  for (let i = 0; i < ids.length; i += size) groups.push(ids.slice(i, i + size));
  for (const [sid, starter] of data.starters) {
    for (const accessories of groups) {
      const key = `${sid}:${data.testEncounter.join('+')}${accessories.length ? ` acc:${accessories.join(',')}` : ''}`;
      out[key] = { auto: seeds.map((seed) => autoPlay(createBattle({ data, deck: starter.deck, loadout: starter.loadout, accessories, enemies: data.testEncounter, seed }))) };
    }
  }
  return out;
}
