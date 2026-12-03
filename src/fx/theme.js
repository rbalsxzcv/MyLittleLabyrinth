// 연출 수치 한곳 (크기 · 색 · 움직임 · 그리는 순서)
// 장면/컴포넌트 코드에는 숫자를 직접 쓰지 않고 여기서 가져옴. 게임 규칙 수치(체력 · 에너지 등)는 data/balance.json.
// 시간은 전부 1배속 기준 ms (2배속은 장면의 timeScale이 처리, 히트스톱만 motion.js가 보정)
// 원본: MylittleGachaGame js/fx/battleTheme.js 에서 공용 키만 남김. 1인칭 전투 배치(area)는 2단계에서 추가.

export const BT = Object.freeze({
  W: 1280,
  H: 720,
  minText: 20, // 기준 해상도에서 글자 최소 크기
  minTouch: 88, // 터치 대상 최소 크기

  // ── 모션 토큰 ──
  motion: { instant: 80, fast: 140, base: 220, slow: 360, dramatic: 600 },
  ease: {
    out: 'Cubic.easeOut',
    in: 'Cubic.easeIn',
    pop: 'Back.easeOut',
    loop: 'Sine.easeInOut',
    linear: 'Linear', // 진행 막대 같은 예외만
  },
  backOvershoot: 1.6,
  speed2HitStopDiv: 1.5, // 2배속에서 히트스톱은 ÷1.5만

  // ── 타격 ──
  hit: {
    stop: 60,
    critStop: 90,
    flash: 60,
    shakeDur: 120,
    shake: 0.004,
    critShake: 0.008,
    sparks: 10,
    critSparks: 16,
  },
  // 큰 섬광 + 비스듬한 띠 (보스 큰 공격 · 강한 카드)
  flash: { alpha: 0.6, dur: 80, bandAngle: -12, bandH: 120 },
  // 화면 가운데 띠 ("내 턴" / "보스 등장")
  band: { size: 52, sub: 24, h: 110, hold: 520 },
  // 흡수 연출 (카드 → 손, 방어도 얻기)
  absorb: 200,

  // ── 떠오르는 숫자 ──
  number: {
    dmg: { size: 34, color: 0xffffff },
    crit: { size: 46, color: 0xffc23d, angle: -6 },
    dot: { size: 26, color: 0xc58cff },
    heal: { size: 30, color: 0x6ff0a0 },
    absorb: { size: 26, color: 0x9fd8ff }, // 방어도
    total: { size: 64, color: 0xffc23d },
    stroke: 6,
    popFrom: 0.6,
    popPeak: 1.15,
    pop: 160,
    rise: 40,
    riseDur: 600,
    stackDy: 26,
    jitterX: 18,
    poolSize: 24,
  },

  // ── 1인칭 전투 배치 (기획서 2장) ──
  // 위 ~ 가운데: 적(최대 3), 아래 가운데: 손패 부채꼴, 왼쪽 아래: 체력 · 방어도 · 뽑을 더미, 오른쪽 아래: 에너지 · 버린 더미 · 턴 종료
  battle: {
    enemy: { y: 228, size: 330, gap: 360, nameY: 418, hpY: 448, hpW: 260, hpH: 16, intentY: 42, statusY: 380 }, // statusY = 상태 줄 (이름 위 — 아래는 손패에 가려짐)
    // 카드 가운데 y=606 → 설명 줄까지 화면 안에 보임. maxW = 손패 전체 폭 (왼쪽 체력 · 오른쪽 에너지와 겹치지 않게)
    hand: { cx: 640, y: 606, spread: 128, maxW: 700, fan: 4, arc: 7, hoverY: 500, hoverScale: 1.3, playLine: 430, followScale: 0.85 },
    hp: { x: 30, y: 690, w: 220, h: 22 },
    block: { x: 52, y: 640, size: 52 },
    drawPile: { x: 70, y: 556 },
    discardPile: { x: 1214, y: 640 },
    energy: { x: 1200, y: 536, r: 46 },
    endTurn: { x: 1150, y: 428, w: 200, h: 64 },
    playerStatus: { x: 100, y: 646 }, // 내 상태 아이콘 줄 (방어도 오른쪽 · 체력 막대 위)
    banner: { y: 300 },
    // 적 공격 때 화면 가장자리 붉은 번쩍임
    hurtFlash: { color: 0xff2030, alpha: 0.75, dur: 320 },
    // 아래 양 끝 왼손 · 오른손 무기 (3단계). 양손 무기는 both 자리에 하나 크게 + 두 주먹
    weapons: {
      left: { x: 205, y: 566, angle: 14 },
      right: { x: 1072, y: 566, angle: -14 },
      both: { x: 1046, y: 594, angle: -26, scale: 1.1 },
      size: 170, // 무기 그림 한 변
      grip: 0.32, // 주먹 자리 = 그림 가운데에서 아래로 size × grip
      fist: { r: 24, color: 0xd9a47a, line: 0x6a4430, gap: 30 }, // gap = 양손 무기 두 주먹 사이
      arm: { w: 40, len: 220 },
      chipsY: 482, // 무기 위쪽 태그 칩 (아래는 내 상태 줄 자리)
      emptyAlpha: 0.35,
      // 카드를 쓰면 그 손이 화면 가운데 위로 찌르듯 나갔다 돌아옴
      strike: { reach: 0.22, lift: 90, scale: 1.12 },
      pulse: 1.18, // 고유 효과 발동 때 톡 커짐
    },
  },
  // 봉인 카드: 얼굴을 회색으로 + 가운데 비스듬한 도장
  sealed: { tint: 0x77727f, stamp: '#ff8a8a', stampSize: 40, stampAngle: -14 },
  // 상태 아이콘 줄 (적 · 나)
  statusRow: { size: 34, gap: 46, font: 17 },
  // 태그 칩 (무기 · 장비 화면)
  chip: { h: 26, gap: 6, padX: 10, size: 15 },
  // 시험 장비 화면 (3단계, 6단계 맵 무기 교체의 바탕)
  loadout: {
    titleY: 40,
    hintY: 80,
    starterY: 136,
    starterW: 200,
    starterGap: 220,
    slotY: 288,
    slotW: 320,
    slotH: 170,
    slotGap: 480,
    bagY: 472,
    tileW: 176,
    tileH: 124,
    tileGap: 192,
    tileArt: 56,
    tileDescH: 40, // 판 아래 고유 효과 설명 줄 (보상 · 상점 · 바꾸기 창)
    accY: 588, // 장신구 칸 줄 (5단계)
    bottomY: 668,
    descColor: '#ffd27a', // 무기 · 장신구 고유 효과 설명
  },
  // 장신구 (5단계): 전투 왼쪽 위 아이콘 줄 · 장비 화면 칸 줄 · 고르기/바꾸기 창
  accessory: {
    bar: { x: 44, y: 66, size: 52, gap: 62, pulse: 1.3 },
    slot: { w: 210, h: 56, gap: 224, art: 40, labelX: 290, pickX: 1100 },
    tile: { w: 228, h: 150, gap: 238, art: 52, desc: 14, wrap: 210 },
    picker: { titleY: 96, hintY: 138, rowY: [290, 456], closeY: 620 },
    swap: { titleY: 110, hintY: 156, newLabelY: 204, newY: 296, listY: 474, giveUpY: 622 },
    dim: 0.82,
    owned: 0x7affb8,
  },
  card: { w: 180, h: 252, res: 2, radius: 14, artH: 0.42, nameSize: 22, descSize: 18, costR: 22 },

  // ── 조작 ──
  press: { long: 400, ringDelay: 150, slop: 12, ringR: 30, ringW: 5 },
  arrow: { gap: 28, speed: 120, snap: 20, chevron: 22, attack: 0xff6a4d, support: 0x6ff0a0, lift: 120 },

  // ── 색 ──
  color: {
    bg: 0x0b0812,
    text: '#ffffff',
    textMid: '#c9c4d6',
    textDim: '#8a8499',
    textStroke: '#140c22',
    enemy: 0xff7a4d, // 적 강조
    gold: 0xffc23d, // 치명타 · 강화에만
    heal: 0x6ff0a0, // 회복에만
    debuff: 0xb06cff, // 약화 · 지속 피해에만
    shield: 0x9fd8ff, // 방어도
    hpMid: 0xffb13d,
    hpLow: 0xff4d5e,
    panel: 0x161026,
    panelLine: 0x4b3a78,
    white: 0xffffff,
    black: 0x000000,
    dark: 0x07040f,
  },
  radius: { card: 14, badge: 10, panel: 10 },

  // 그리는 순서
  depth: { bg: 0, arrows: 5, enemy: 10, hands: 30, hand: 40, fx: 50, numbers: 60, top: 80, band: 90, drag: 95, info: 1000, pause: 1100, end: 1200 },

  // ── 성능 ──
  particles: { burst: 16, max: 150 },
  font: { body: '700', bold: '800' }, // 불러오는 글꼴 두 벌(700 · 800)에 맞춤
});

export const MOTION = BT.motion;
