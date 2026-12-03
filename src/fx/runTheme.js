// 런 화면 연출 수치 (6단계): 시작 장비 · 맵 · 위 막대(HUD) · 결과. 전투 화면 수치는 theme.js
// 게임 규칙 수치(층 수 · 골드 등)는 data/balance.json

export const RT = Object.freeze({
  // 런 화면 위 막대: 체력 · 골드 · 층 · 장신구 (+ 덱 · 장비 버튼)
  hud: { y: 36, h: 72, icon: 30, hpX: 36, goldX: 210, floorX: 340, accX: 470, accSize: 40, accGap: 48, font: 22, btnW: 140, btnH: 52, btnGap: 152, btnRight: 1200 },
  // 맵: 층은 왼쪽 → 오른쪽 (left ~ right), 행은 위 → 아래 (top ~ bottom). 칸 위치는 시드로 살짝 흔들림 (jitter)
  map: {
    left: 80,
    right: 1196,
    top: 158,
    bottom: 590,
    jitter: 12,
    r: 24,
    bossR: 42,
    icon: 30,
    bossIcon: 50,
    ring: 5,
    pulse: 1.16,
    line: 4,
    hintY: 108,
    legendY: 676,
    legendGap: 150,
    legendIcon: 26,
    lineIdle: 0x4b3a78,
    linePast: 0xffc23d,
    lineNext: 0xffffff,
    futureAlpha: 0.75,
    pastAlpha: 0.3,
    visitedAlpha: 0.85,
  },
  // 칸 종류별 색 · 아이콘 (icons.js 이름)
  node: {
    battle: { color: 0xd9d4e6, icon: 'attack' },
    elite: { color: 0xff7a4d, icon: 'strength' },
    event: { color: 0x6fc8ff, icon: 'question' },
    shop: { color: 0xffc23d, icon: 'bag' },
    rest: { color: 0x6ff0a0, icon: 'heal' },
    treasure: { color: 0xffe14d, icon: 'chest' },
    boss: { color: 0xff4d5e, icon: 'aoe' },
  },
  // 시작 장비 고르기: 세트 판 3개
  starter: { titleY: 62, hintY: 106, y: 390, w: 360, h: 460, gap: 400, nameY: 34, artY: 112, art: 84, artGap: 110, chipsY: 210, deckY: 244, lineY: 272, lineH: 24, btnY: 662 },
  // 덱 창 (보기 · 강화 · 제거): 카드 격자 쪽 넘김
  deck: { titleY: 84, hintY: 124, perRow: 8, rowY: [282, 462], gapX: 140, scale: 0.64, btnY: 640, btnGap: 260, dimAlpha: 0.3 },
  // 보상 화면: 위 골드 줄 · 가운데 카드 3장 · 오른쪽 장신구/무기
  reward: { titleY: 112, goldY: 160, hintY: 200, cardY: 404, cardGap: 210, cardX: 540, skipY: 568, extraX: 1080, extraLabelY: 280, extraBtnY: 520, btnY: 650, takenAlpha: 0.25 },
  // 휴식: 가운데 큰 버튼 두 개 (회복 · 강화)
  rest: { titleY: 150, hintY: 206, btnY: 360, btnW: 420, btnH: 110, gap: 480, leaveY: 620 },
  // 상점: 위 줄 = 카드 5장 · 무기 2개, 아래 줄 = 장신구 2개 · 카드 제거
  shop: {
    titleY: 104, labelY: 140, lowLabelY: 404,
    cardX0: 130, cardGap: 138, cardY: 250, cardScale: 0.66, cardPriceY: 352,
    weaponX0: 880, weaponGap: 196, weaponY: 250, weaponPriceY: 352,
    accX0: 250, accGap: 248, accY: 500, accPriceY: 594,
    removeX: 800, leaveY: 650, soldAlpha: 0.3,
  },
  // 이벤트: 왼쪽 그림 · 오른쪽 제목 · 본문 · 선택지
  event: { artX: 330, artY: 390, artW: 500, artH: 420, textX: 640, textW: 580, titleY: 130, bodyY: 168, choiceY0: 400, choiceGap: 94, choiceH: 80, continueY: 640 },
  // 결과 화면
  result: { titleY: 170, hintY: 240, statY: 320, statGap: 46, btnY: 620 },
  gold: '#ffd27a',
  devWalkSpeed: 8, // 개발용 자동 진행(?walk) 때 연출 배속
});
