// 개발용 (localhost만): 새 런을 만들고 원하는 종류의 방으로 바로 — 헤드리스 확인용
//   ?scene=room&room=shop | rest | treasure | event | battle | elite | boss  (&seed · &starter · &event=<이벤트 id>)
//   &win=1 = 전투 방을 이긴 것으로 치고 보상 화면으로 (정예면 장신구/무기 보상까지)
//   &choose=<선택지 id> = 이벤트 선택지를 고른 상태로 (결과 · 덱 카드 고르기 창 확인)
import { createRun, enterNode, finishBattle } from '../../systems/run/run.js';
import { chooseEvent } from '../../systems/run/eventRoom.js';
import { randomSeed } from '../../systems/rng.js';
import { getGameData } from '../../util/gameData.js';
import { setRun } from './session.js';
import { goToRoom } from './flow.js';

export function startDevRoom(scene, dev, params) {
  const gd = getGameData();
  const starterId = gd.starters.has(dev.starter) ? dev.starter : [...gd.starters.keys()][0];
  let run = createRun({ data: gd, starterId, seed: dev.seed ?? randomSeed() });
  const type = params.get('room') || 'battle';
  const id = run.map.starts[0];
  // 첫 칸의 종류를 바꿔서 들어감
  run = { ...run, map: { ...run.map, nodes: { ...run.map.nodes, [id]: { ...run.map.nodes[id], type } } } };
  run = enterNode(run, gd, id);
  if (dev.event && run.room.type === 'event') run = { ...run, room: { ...run.room, event: dev.event } };
  if (params.get('choose')) run = chooseEvent(run, gd, params.get('choose'));
  if (params.get('win') && run.room.enemies) run = finishBattle(run, gd, { hp: run.hp, result: 'win' });
  setRun(run);
  goToRoom(scene);
}
