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
