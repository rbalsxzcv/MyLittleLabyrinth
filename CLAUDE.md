# MyLittleLabyrinth — 작업 규칙

1인칭 로그라이트 덱빌더 (가제: 혼돈의 미궁). 기획 원문은 `GAME_PLAN_PROMPT.md`, 개발 단계는 그 문서 8장 순서대로.
정적 웹 게임(빌드 없음, ES 모듈 + Phaser 3.90) + 로컬 파이썬 개발 도구(`dev/`). GitHub Pages 배포.

## 작업 규칙
- 개발자는 HTML5는 알지만 Node.js · Git 협업에는 익숙하지 않음 → 단계마다 **바뀐 파일 목록 · 확인 방법 · 커밋 메시지 예시**를 알려 줌.
- 한 번에 전부 만들지 않음. 단계마다 브라우저에서 확인할 수 있는 상태로 끝내고 커밋.
- **빌드 도구 · npm 설치 없음.** `index.html` + `<script type="module">` + `js/vendor/phaser.min.js`(3.90.0, 전역 `Phaser`).
  `package.json`은 Node로 테스트를 돌릴 때 ES 모듈로 읽게 하려는 것뿐.
- 게임 데이터(카드 · 무기 · 장신구 · 적 · 이벤트 · 맵)는 코드에 쓰지 않고 `data/*.json`.
- **조정 수치는 `data/balance.json`에만** (체력 70 · 에너지 3 · 손패 5 같은 [기본값]). 코드는 불러온 값을 인자로 받아서 씀.
  연출 수치(크기 · 색 · 시간)는 `src/fx/theme.js`.
- **화면에 보이는 문구는 전부 `i18n/ko.json`**. 코드에 한국어 화면 문구를 직접 쓰지 않음 (주석 · 콘솔 로그 · 개발 도구는 예외).
  순수 로직이 사용자에게 알릴 오류는 i18n 키를 돌려줌 (예: `save.code.invalid`).
- 파일 하나는 **300줄 안쪽**. 길어지면 나눔.
- 특정 상업 게임의 카드 이름 · 텍스트 · 수치 · UI 배치를 그대로 가져오지 않음. 장르 문법만 쓰고 콘텐츠는 새로 설계.
- 에셋 프롬프트에 특정 게임 · 작품 · 작가 · 기존 캐릭터 이름을 넣지 않음.

## 원본(MylittleGachaGame)에서 이어받은 원칙
- **순수 로직**(전투 · 덱 · 효과 · 맵 생성 · 보상 · 세이브 정리)은 DOM / Date.now / Math.random을 쓰지 않음 → 시드 난수(`src/systems/rng.js createRng`)로 테스트.
  런 시드를 세이브에 넣어 같은 런을 재현할 수 있게.
- 전투 로직(`src/systems/battle`)은 Phaser와 분리: 로직은 상태만 바꾸고 이벤트를 남김 → 씬은 그 결과를 보고 연출.
- **새 카드 효과** = `src/systems/effects/<op>.js` 한 파일 + `effects/index.js` EFFECTS 한 줄 + `data/vocab.json` effects 항목(칸 규칙) + 테스트. 카드마다 함수를 만들지 않고 `effects[].op`를 해석하는 처리기 하나로 실행.
  **새 상태** = `data/statuses.json` 한 줄 + `src/systems/statuses.js` STATUS_RULES 한 줄 + ko.json `status.<id>.name/desc` + 테스트. **새 고유 효과 종류(무기 · 장신구 공용)** = `src/systems/passives.js` PASSIVES 한 줄 + vocab passives 항목 + 테스트.
  **새 장신구** = `data/accessories.json` 한 줄 (있는 kind 조합) + ko.json `accessory.<id>.name/desc` — 코드 변경 없음.
  처리기 ↔ vocab ↔ 데이터가 서로 빠짐없는지는 `buildGameData`가 검사 (문제 0개 = `tests/data.test.js`).
- **id는 읽기 쉬운 소문자_밑줄**(`sword_slash`, `enemy_skeleton_swordsman` — 2026-12-03 사용자 결정, 기획서 예시와 같음). 한 번 배포한 id는 바꾸지 않음 —
  정말 바꾸면 `data/id_aliases.json`에 남기고 세이브는 `src/systems/aliases.js remapSaveIds(raw, aliases, rules)`로 옮김. 세이브에 데이터에 없는 id가 있어도 지우지 않고 무시.
  그림 에셋 id = 적은 적 id 그대로, 카드는 `card_<카드 id>`, 무기는 `weapon_<무기 id>`, 장신구는 `accessory_<장신구 id>`, 배경은 `bg_<이름>`.
- 세이브는 `src/systems/saveStore.js createSaveStore` — 버전(`v`) + 한 칸씩 `migrations` + 깨지면 `_corrupt` 백업 + 500ms 디바운스.
  키: `labyrinth_save_v1`(진행 중인 런), `labyrinth_meta_v1`(해금). 구조를 바꾸면 version을 올리고 migration 추가 + 테스트.
- 원본 저장소(`../MylittleGachaGame`)는 **읽기 전용**. import 금지 — 필요한 건 복사하고 `REUSED.md`에 기록.

## 데이터 (data/*.json — 검사 `src/systems/data.js buildGameData`, 문제 0개를 `tests/data.test.js`가 확인)
```
vocab.json     { effects:{<op>:{target, params:{칸:{kind:int|enum|tag|status, min, max, optional}}}}, passives:{<kind>:{params}}, statusKinds, decay }
balance.json   { player:{maxHp, energy, handSize, handMax}, battle:{maxTurns}, status:{vulnerablePct, weakPct}, run:{accessorySlots} }   // 조정 수치는 여기에만
tags.json      { tags:[{id, color:'#rrggbb'}] }                                         // sword gun martial magic psi (이름은 ko.json tag.<id>)
statuses.json  { statuses:[{id, kind: buff|debuff|resource, decay: none|turnStart|turnEnd, icon(icons.js 이름), color}] }
cards.json     { cards:[{ id, tag: 태그 id | null(공용), type: attack|skill|power, cost 0–9, target: enemy|none,
                          rarity: basic|common|uncommon|rare, effects:[{op, …vocab 칸}], spend?:{status: resource 상태, value},
                          upgraded?:{cost?, effects?, spend?} }] }
weapons.json   { weapons:[{ id, hands: 1|2, tags:[태그 id 1~2개], passives:[{kind, …vocab 칸}] }] }
accessories.json { accessories:[{ id, rarity: common|uncommon|rare, passives:[{kind, …vocab 칸}] (1개 이상) }] }
enemies.json   { enemies:[{ id, hp, tier, actions:{ <id>:{ intent: attack|defend|attackDefend|buff|debuff, effects:[…] } }, pattern:[action id…] }] }
starters.json  { starters:[{id, loadout:{left, right}, deck:[카드 id ×10]}], testEncounter:[적 id] }  // 시험 전투용 (6단계에서 시작 장비 선택으로)
```
- 로드아웃 `{left, right}` = 무기 id | null. **양손 무기는 두 칸에 같은 id** (한손 무기 두 칸 같은 id = 쌍단검도 됨, `hands`로 구분).
  규칙은 `src/systems/loadout.js`: `equip / unequip`(양손 ↔ 한손 교체) · `activeTags`(장착 무기 태그 합) · `isSealed`(태그 카드인데 그 태그가 없음, 공용 카드는 항상 사용) · `handFor`(카드를 쓸 때 움직일 손).
  시작 세트는 시작 장비만으로 덱의 태그 카드를 다 쓸 수 있어야 함 (`tests/data.test.js`).
- 효과 op: `damage`(대상, value × hits) · `block`(쓰는 쪽) · `draw` · `gainEnergy`(플레이어만) · `applyStatus`(status, value, to: target(기본)|self).
  적에게 가는 효과(피해 · to target 상태)가 있는 카드는 target `enemy` 필수.
- 상태(`src/systems/statuses.js`): 힘(주는 공격 +n) · 취약(받는 공격 +50%) · 약화(주는 공격 −25%) · 출혈(자기 턴 시작에 n 잃고 1 감소, 방어도 무시) ·
  철갑 · 탄띠 · 마력 샘(자기 턴 시작마다 방어도 / 탄환 / 마력) · 자원 탄환 · 마력(카드 spend로 소모). 취약 · 약화는 자기 턴 끝에 1 감소.
  공격 피해 = `attackDamage`: (기본 + 무기 보너스 + 힘) × 약화 × 취약, 내림 → 방어도가 먼저 막음(방어도 무시 무기 제외).
- 고유 효과(`src/systems/passives.js` — 무기 · 장신구가 같은 kind 목록 · 후크를 씀, `attachPassives(owners, api, onNotify)`):
  후크 = 이벤트 battleStart · turnStart(turn) · cardPlayed(card, {unsealed}) · attacked({src, tgt}) · kill({unit}, 전투가 안 끝났을 때만)
  / 값 묻기 damageBonus · blockBonus · pierce · free({card}) → 비용 0 · unseal({card}) → 봉인 카드 사용 가능.
  무기: tagDamage(양손검) · zeroCostDraw(단검) · startStatus(권총) · turnStatus(마도서) · blockBonus(건틀릿, 카드로 얻는 방어도만) · pierce(저격 소총).
  장신구: tagFree(탄피 목걸이 — 공짜로 쓴 카드는 세지 않음) · tagCombo(이도류 수련증 → 예리함) · tagVariety(혼합 회로) · unsealOnce(봉인 해제 부적, 전투마다 1번) ·
  startStatus(숫돌 · 탄약 주머니 · 마력 결정) · thorns(가시 갑옷, damage kind 'thorns') · firstTurnDraw(모래시계) · killEnergy(사냥꾼의 증표).
  예리함(sharpen) = 다음 공격 카드 피해 + (그 카드를 쓰고 사라짐). 실제 비용 = `battle.cardOf(uid).cost`(free 반영), 원래 비용 `baseCost`.
- 장신구 칸(`src/systems/accessories.js`, 순수): `gainAccessory(list, id, max)` → added | full(그대로 → 바꾸기 창) | duplicate · `swapAccessory` · `dropAccessory` · `accessoryListIssues`.
  칸 수 = balance `run.accessorySlots`(기본 3). 전투는 `createBattle({…, accessories:[id…]})` (모르는 id는 무시).
- 문구: `card.<id>.name` / `card.<id>.desc`(`{damage} {hits} {block} {draw} {energy} {<상태 id>} {spend}` = 그 op의 첫 값, 강화하면 숫자만 바뀜 — `cards.js cardParams`),
  `enemy.<id>.name`, `weapon.<id>.name/desc` · `accessory.<id>.name/desc`(desc의 {자리} = passives 칸, {tag} {tag2}는 태그 이름으로), `starter.<id>.name`, `status.<id>.name/desc`, `tag.<id>`, `cardType.<type>`, 화면 문구 `battle.*` · `loadout.*` · `accessory.*`.
- 적: pattern 순서대로 행동하고 다음 행동을 머리 위에 예고(`battle.intentOf` → 공격 수치(힘 · 약화 · 취약 반영) · 타수 · 방어도 · 강화/약화 여부).
  내 턴에 상태가 바뀌어 예고 수치가 달라지면 intent 이벤트를 다시 냄.

## 전투 (`src/systems/battle/battle.js`, 순수 · 시드)
- `createBattle({data, deck, enemies, seed, player?, loadout?})` → `start() / play(uid, target) / endTurn()`이 **이벤트 목록**을 돌려줌 → 씬(`scenes/battle/BattleAnimator.js`)이 차례로 연출.
  이벤트: turn · energy · draw · shuffle · play(`hand` = 움직일 손 left|right|both|null) · discard · power · damage(`kind` = bleed · thorns 등) · block · blockReset ·
  status · intent · enemyAction · passive(`source` weapon → `hand`의 손이 반짝 / accessory → `id` 아이콘이 반짝) · death · end (파일 머리 주석). 효과 도구(피해 · 방어도 · 상태 · 뽑기)는 `battle/combat.js`.
- loadout을 안 주면 빈 손 → 태그 카드는 전부 봉인. `canPlay` 거절 이유: phase · notInHand · **sealed**(에너지보다 먼저) · energy · resource(+status, need) · target.
  봉인 카드는 손패에 회색 + '봉인' 도장으로 남았다가 턴 끝에 다른 손패와 같이 버려짐.
- 전투 시작 = 예고 → battleStart 후크(권총 탄환) → 내 턴.
  내 턴 시작 = 내 방어도 0 → 내 상태 turnStart(출혈 · 철갑 · 탄띠 · 마력 샘) → turnStart 후크(마도서) → 에너지 = 최대 → handSize장 뽑기.
  턴 종료 = 손패 전부 버림 → 내 상태 turnEnd(취약 · 약화 −1) → 적마다 (방어도 0 → 상태 turnStart → 예고한 행동 → 상태 turnEnd) → 다음 예고 → 내 턴.
  쓰는 카드는 자원 소모 → 효과 → 버린 더미로 (효과로 섞여도 안 들어감), **파워 카드는 piles.powers로** (이번 전투에서 다시 안 나옴). 그 뒤 cardPlayed 후크(단검).
  뽑을 더미가 비면 버린 더미를 섞음, 손패 최대 handMax.
- 회귀 스냅샷 `tests/snapshots/battle.json`: 시작 덱 × (장신구 없음 + accessories.json 순서로 3개씩 묶음) × 시험 조우 × 시드 1~5 자동 전투(`tests/lib/autoplay.js`, 비용 높은 카드 먼저) 결과. 다르면 바뀐 줄 확인 → `node tests/run.js --update`.

## 폴더
```
index.html            게임 진입점 (1단계)
src/main.js           Phaser 설정 · 씬 등록 (1단계)
src/scenes/           Boot, Title, Loadout(시험 장비 + 장신구 — 6단계 맵 무기 교체의 바탕), Battle, (Map, Reward, Shop, Rest, Event, Result)
src/systems/          rng, events, aliases, save(순수 부품), saveStore(저장소), data · dataRules(데이터 검사), loadout(무기 장착), statuses(상태), passives(후크 · 고유 효과),
                      accessories(장신구 칸) / battle(battle 흐름 · combat 효과 도구 · cards · deck), effects, (unlocks)
src/fx/               Phaser 연출 부품: phaserHost(글꼴 · 공용), theme(연출 수치), motion(트윈), textures, numberFont, battleFx, icons, TargetArrow
src/ui/               카드(cardFace), 손패(Hand), 적(EnemyView), 체력 · 에너지(PlayerHud), 무기 든 손(WeaponHands), 태그 칩(tagChips), 상태 아이콘 줄(StatusRow),
                      장신구: 전투 아이콘 줄(AccessoryBar) · 칸 줄(AccessorySlots) · 고르기/바꾸기 창(AccessoryOverlay — 6단계 보상 · 상점에서도) · 공용 그리기(accessoryTile)
src/util/             i18n(t · format · applyDom), assetLoader(manifest + 대체 도형 textureFor), fullscreen
data/  i18n/  assets/(manifest.json, fonts/)  js/vendor/  tools/asset-requests.json
dev/                  로컬 개발 도구 (127.0.0.1 전용) — dev/README.md
tests/                브라우저 + Node 공용 테스트
```

## 테스트
- Node: `node tests/run.js [이름 일부] [--update]` (`npm test`와 같음, npm 설치는 필요 없음).
- 브라우저: 저장소 루트에서 `python -m http.server` → `http://localhost:8000/tests/index.html` (`?filter=save`로 일부만).
- 게임 실행: 저장소 루트에서 `python -m http.server` → `http://localhost:8000/`. 콘솔 `__lab.game`(localhost만).
- 헤드리스 확인: 크롬 `--headless=new --virtual-time-budget=10000 --dump-dom "http://127.0.0.1:8000/?loop=timeout"` → `<body data-scene="Title">`.
  `?loop=timeout`(localhost만)은 Phaser 루프를 setTimeout으로 — 헤드리스는 requestAnimationFrame이 거의 안 돌아서. `--screenshot`도 같은 주소로.
- 전투 바로 열기(localhost만): `?scene=battle[&seed=5][&starter=caster][&hands=dagger,pistol][&acc=whetstone,hourglass][&auto=8|all]` — hands = [왼손,오른손] (하나면 양손 무기는 두 칸 · 한손은 오른손, `none` = 빈 손),
  auto = 장면 입력 경로 그대로 N수 자동 진행(`scenes/battle/devAuto.js`), 끝나면 `<body data-auto="done" data-result="win">`.
  시험 장비 화면 바로: `?scene=loadout[&acc=…][&open=picker | &gain=<장신구 id>]` (고르기 창 / 얻기 → 가득이면 바꾸기 창).
  헤드리스로 볼 때는 `?loop=timeout`도 같이. 콘솔 `__lab.battle`(상태) · `__lab.scene`.
- 문구 · 글꼴 검사(Node 전용): `tests/texts.test.js`(키 누락 · 코드 속 한국어 문구), `tests/font.test.js`(ko.json 글자 ⊂ 글꼴).
- 새 테스트 파일은 `tests/all.js`에 한 줄. 러너 `tests/lib/runner.js`(describe / it / expect), JSON 읽기 `tests/lib/load.js`, 스냅샷 비교 `tests/lib/snapshot.js`.
- 개발 도구: `python -m unittest discover -s dev/tests -t dev` (저장소 루트에서).
- 전투 결과가 바뀌는 변경은 회귀 스냅샷 차이를 확인하고 커밋 (스냅샷은 전투가 생기는 단계에서 추가).

## 단계 상태
| 단계 | 내용 | 상태 |
|---|---|---|
| 0 | 재사용 부품 가져오기 (REUSED.md) | ✅ |
| 1 | 뼈대: index.html, Boot → Title, 가로 화면 안내, i18n, 에셋 로더, Pages 배포 | ✅ |
| 2 | 전투 최소판 (시험 전투: 검사 덱 vs 해골 검사) | ✅ |
| 3 | 무기 태그 시스템 (두 손 · 태그 합산 · 봉인 · 손 연출, 시험 장비 화면) | ✅ |
| 4 | 효과 처리기 · 상태 이상 (취약 · 약화 · 출혈 · 힘 · 탄환 · 마력, 파워 카드, 무기 고유 효과, 견습 마녀) | ✅ |
| 5 | 장신구 (후크 구독 · 칸 3개 · 고르기/바꾸기 창, 10종) | ✅ |
| 6 | 런 구조 | |
| 7 | 저장 · 해금 | |
| 8 | 데브툴 (에셋 파이프라인 · 데이터 편집) | |
| 9 | 다듬기 | |

## 알아 둘 것
- 손패 카드의 누르는 자리(zone)는 카드 컨테이너 밖에 두고 들려도 손패 자리에 남김 — 같이 움직이면 마우스 아래에서 카드가 도망가 깜빡임(2단계에서 실제 입력 시험으로 확인).
- 헤드리스 크롬은 예전 JS 모듈을 캐시에서 씀 → 확인할 때 새 `--user-data-dir`. GitHub Pages도 10분 캐시라 배포 직후엔 새로고침이 필요할 수 있음.
- 글꼴 `assets/fonts/Pretendard-*.subset.woff2`는 Pretendard 공식 서브셋(상용 한글 2,780자 + 영문). `tests/font.test.js`가 ko.json 글자가 다 있는지 검사 —
  실패하면 그 글자를 바꾸거나 전체 글꼴로 교체.
- GitHub Pages: main 브랜치 루트를 그대로 배포(`.nojekyll`). `dev/` 파이썬 코드도 주소로 보이지만 실행은 안 되고 비밀 값은 `.gitignore`.
  배포 주소 https://rbalsxzcv.github.io/MyLittleLabyrinth/ — push하면 1~2분 뒤 반영. 모든 경로는 상대 경로(`assetUrl`)라 하위 주소에서도 동작.
- RMBG-2.0 배경 제거 모델은 비상업 라이선스 (`dev/README.md`).
