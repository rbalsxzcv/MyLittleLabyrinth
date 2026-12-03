// 개발용 (localhost만): 주소 옵션으로 전투를 바로 열고 자동으로 진행 — 헤드리스 확인 · 연출 반복 보기
//   ?scene=battle            타이틀 건너뛰고 전투 (?scene=loadout = 시험 장비 화면)
//   &starter=caster          시작 세트 (덱 + 기본 장비)
//   &hands=dagger,pistol     장착 무기 [왼손,오른손] (하나면 양손 무기는 두 칸 · 한손은 오른손, 'none' = 빈 손)
//   &acc=whetstone,hourglass 가진 장신구 (전투 · 장비 화면), 장비 화면은 &open=picker · &gain=<장신구 id>도
//   &seed=5                  시드 고정
//   &auto=8 | &auto=all      카드/턴 종료를 N번 (all = 끝날 때까지) 장면의 입력 경로 그대로 실행
//   ?scene=starter | map     런 (6단계): 시작 장비 고르기 / 새 런의 맵 (&seed · &starter)
//   &walk=3 | &walk=all      런을 자동으로 N개 방만큼 진행 (맵 칸 고르기 · 전투 자동 · 계속) — scenes/run/devWalk.js
//   ?scene=room&room=<종류>   새 런의 첫 칸을 그 종류로 바꿔 바로 들어감 (&win=1 = 전투 이긴 뒤 보상, &event=<id> &choose=<선택지 id>) — scenes/run/devRun.js
// 고르는 규칙은 tests/lib/autoplay.js와 같음 (비용 높은 카드 → 체력 낮은 적, 없으면 턴 종료)

export const isLocalHost = () => ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);

export function devParams() {
  if (!isLocalHost()) return {};
  const q = new URLSearchParams(globalThis.location.search);
  const seed = Number(q.get('seed'));
  const list = (k) => (q.has(k) ? q.get(k).split(',').map((s) => s.trim()).filter(Boolean) : undefined);
  return {
    scene: q.get('scene'),
    seed: Number.isInteger(seed) && q.has('seed') ? seed : undefined,
    auto: q.get('auto'),
    starter: q.get('starter') || undefined,
    hands: list('hands'),
    accessories: list('acc'),
    open: q.get('open') || undefined,
    gain: q.get('gain') || undefined,
    walk: q.get('walk') || undefined,
    event: q.get('event') || undefined,
  };
}

/** 장면이 한가해질 때마다 한 수씩 */
export async function runDevAuto(scene, auto) {
  const limit = auto === 'all' ? 500 : Number(auto) || 0;
  const b = scene.battle;
  const idle = () => new Promise((resolve) => {
    const check = () => (scene.busy ? scene.time.delayedCall(50, check) : resolve());
    check();
  });
  for (let i = 0; i < limit && !b.state.result; i++) {
    await idle();
    if (b.state.result) break;
    const options = b.state.piles.hand.filter((u) => b.canPlay(u).ok).map((u) => ({ u, card: b.cardOf(u) }));
    if (!options.length) {
      scene.endTurn();
      continue;
    }
    options.sort((x, y) => y.card.cost - x.card.cost);
    const { u } = options[0];
    const target = b.needsTarget(u) ? b.state.enemies.filter((e) => e.hp > 0).sort((x, y) => x.hp - y.hp)[0].id : null;
    scene.playCard(u, target);
  }
  await idle();
  globalThis.document.body.dataset.auto = 'done';
}
