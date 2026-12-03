// 전투 아이콘 (이모지 · 유니코드 기호 대신 그림 아이콘)
// 64px 흰색 벡터 아이콘을 장면 시작 때 코드로 그려 텍스처 'bicon:<이름>'으로 만듦 → 쓸 때 tint로 색
// 그림 파일로 바꾸려면 assets/ui/icons/<이름>.png(64px, 흰색 바탕 투명 권장)를 넣고 assets/ui/icons/index.json 목록에 이름 추가
//   → 목록에 있는 것만 불러오므로 404가 없음. 그림이 있으면 그 그림이 이김 (iconKey)
// 덱빌더용 아이콘(뽑기 · 카드 · 골드 · 탄환 · 마력 등)은 해당 단계에서 ICON_NAMES와 DRAW에 같이 추가
import { assetUrl } from './phaserHost.js';

const S = 64;
const C = S / 2;
const LIST_KEY = 'bicons-list';
const LIST_URL = 'assets/ui/icons/index.json';

/** 이름 목록 (그림 파일 이름과 같음) */
export const ICON_NAMES = [
  // 적 의도
  'attack', 'aoe', 'buff', 'debuff', 'heal', 'shield', 'stun', 'charge',
  // 상태
  'vulnerable', 'weak', 'strength', 'bleed', 'resist', 'taunt', 'mark', 'stack',
  // 자원 (4단계)
  'bullet', 'mana',
  // 화면 · 조작
  'hp', 'crystal', 'aim', 'passive', 'cycle', 'pause', 'speed', 'skip',
  // 런 (6단계): 골드 · 맵 칸 종류
  'coin', 'bag', 'chest', 'question',
];
/** preload 단계: 그림 파일 목록을 읽고, 목록에 있는 그림만 불러옴 */
export function preloadBattleIcons(scene) {
  if (scene.cache.json.exists(LIST_KEY)) return queuePngs(scene, scene.cache.json.get(LIST_KEY));
  scene.load.json(LIST_KEY, assetUrl(LIST_URL));
  scene.load.once(`filecomplete-json-${LIST_KEY}`, (key, type, data) => queuePngs(scene, data));
}
function queuePngs(scene, list) {
  for (const name of Array.isArray(list) ? list : []) {
    if (typeof name !== 'string' || !ICON_NAMES.includes(name)) continue;
    const key = `biconpng:${name}`;
    if (!scene.textures.exists(key)) scene.load.image(key, assetUrl(`assets/ui/icons/${name}.png`));
  }
}

/** 쓸 텍스처 키 (그림 파일이 있으면 그것) */
export function iconKey(scene, name) {
  const png = `biconpng:${name}`;
  if (scene.textures.exists(png)) return png;
  const key = `bicon:${name}`;
  return scene.textures.exists(key) ? key : 'bicon:attack';
}

// ── 그리기 도우미 ──
const star = (cx, cy, outer, inner, n, rot = -Math.PI / 2) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = rot + (i * Math.PI) / n;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
const SHIELD = [
  { x: 32, y: 5 },
  { x: 54, y: 13 },
  { x: 52, y: 34 },
  { x: 32, y: 59 },
  { x: 12, y: 34 },
  { x: 10, y: 13 },
];
const chevron = (g, cx, cy, w, h, t, up = true) => {
  const d = up ? 1 : -1; // up = 끝이 위 (원본은 반대로 그려졌음 — 4단계에서 고침)
  g.fillPoints(
    [
      { x: cx - w / 2, y: cy - (d * h) / 2 + d * h },
      { x: cx, y: cy - (d * h) / 2 },
      { x: cx + w / 2, y: cy - (d * h) / 2 + d * h },
      { x: cx + w / 2, y: cy - (d * h) / 2 + d * h + d * t },
      { x: cx, y: cy - (d * h) / 2 + d * t },
      { x: cx - w / 2, y: cy - (d * h) / 2 + d * h + d * t },
    ],
    true,
  );
};
const sword = (g) => {
  g.fillPoints([{ x: 54, y: 6 }, { x: 58, y: 10 }, { x: 26, y: 44 }, { x: 20, y: 38 }], true);
  g.fillPoints([{ x: 54, y: 6 }, { x: 60, y: 4 }, { x: 58, y: 10 }], true);
  g.lineStyle(7, 0xffffff, 1);
  g.lineBetween(12, 32, 32, 52);
  g.lineStyle(6, 0xffffff, 1);
  g.lineBetween(22, 42, 10, 54);
  g.fillCircle(9, 55, 5);
};
const shield = (g) => g.fillPoints(SHIELD, true);
const plus = (g, cx = C, cy = C, len = 48, t = 16) => {
  g.fillRoundedRect(cx - t / 2, cy - len / 2, t, len, 4);
  g.fillRoundedRect(cx - len / 2, cy - t / 2, len, t, 4);
};
const bolt = (g) => g.fillPoints([{ x: 38, y: 3 }, { x: 14, y: 36 }, { x: 30, y: 36 }, { x: 24, y: 61 }, { x: 50, y: 26 }, { x: 34, y: 26 }], true);
const crosshair = (g) => {
  g.lineStyle(6, 0xffffff, 1);
  g.strokeCircle(C, C, 20);
  g.lineStyle(6, 0xffffff, 1);
  for (const [x1, y1, x2, y2] of [[C, 2, C, 16], [C, 48, C, 62], [2, C, 16, C], [48, C, 62, C]]) g.lineBetween(x1, y1, x2, y2);
  g.fillCircle(C, C, 5);
};
const burst = (g) => g.fillPoints(star(C, C, 30, 13, 8), true);
const cycle = (g) => {
  g.lineStyle(7, 0xffffff, 1);
  g.beginPath();
  g.arc(C, C, 20, Math.PI * 0.95, Math.PI * 1.9);
  g.strokePath();
  g.beginPath();
  g.arc(C, C, 20, -Math.PI * 0.05, Math.PI * 0.9);
  g.strokePath();
  g.fillTriangle(48, 12, 58, 26, 42, 28);
  g.fillTriangle(16, 52, 6, 38, 22, 36);
};
const dark = (g) => g.fillStyle(0x000000, 1);
const white = (g) => g.fillStyle(0xffffff, 1);

const speedArrows = (g) => {
  g.fillTriangle(6, 10, 32, C, 6, 54);
  g.fillTriangle(32, 10, 58, C, 32, 54);
};

const DRAW = {
  attack: sword,
  aoe: burst,
  buff: (g) => {
    chevron(g, C, 22, 40, 16, 9, true);
    chevron(g, C, 42, 40, 16, 9, true);
  },
  debuff: (g) => {
    chevron(g, C, 22, 40, 16, 9, false);
    chevron(g, C, 42, 40, 16, 9, false);
  },
  heal: (g) => plus(g),
  shield,
  stun: (g) => {
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      g.fillPoints(star(C + Math.cos(a) * 18, C + Math.sin(a) * 18, 13, 5, 4), true);
    }
  },
  charge: bolt,
  // 취약: 금 간 방패 (받는 피해 증가)
  vulnerable: (g) => {
    shield(g);
    g.lineStyle(5, 0x000000, 1);
    g.lineBetween(30, 8, 36, 26);
    g.lineBetween(36, 26, 26, 40);
    g.lineBetween(26, 40, 34, 58);
  },
  // 약화: 검 + 아래 꺾쇠 (주는 피해 감소)
  weak: (g) => {
    sword(g);
    chevron(g, 48, 46, 18, 8, 5, false);
  },
  // 힘: 검 + 위 꺾쇠 (주는 피해 증가)
  strength: (g) => {
    sword(g);
    chevron(g, 48, 46, 18, 8, 5, true);
  },
  // 출혈: 핏방울
  bleed: (g) => {
    g.fillCircle(C, 40, 17);
    g.fillTriangle(C, 4, 16, 34, 48, 34);
  },
  resist: (g) => {
    g.lineStyle(6, 0xffffff, 1);
    g.strokePoints(SHIELD, true);
    g.fillCircle(C, 30, 7);
  },
  taunt: (g) => {
    g.fillRect(14, 22, 36, 36);
    for (const x of [14, 28, 42]) g.fillRect(x, 8, 8, 16);
    dark(g);
    g.fillRoundedRect(27, 38, 10, 20, 4);
  },
  mark: crosshair,
  stack: (g) => g.fillPoints([{ x: C, y: 4 }, { x: 54, y: C }, { x: C, y: 60 }, { x: 10, y: C }], true),
  // 탄환: 탄두(둥근 끝) + 탄피
  bullet: (g) => {
    g.fillRoundedRect(22, 26, 20, 32, 3);
    g.fillPoints([{ x: 22, y: 28 }, { x: 24, y: 14 }, { x: C, y: 4 }, { x: 40, y: 14 }, { x: 42, y: 28 }], true);
    g.fillStyle(0x000000, 0.35).fillRect(22, 26, 20, 4);
    white(g);
  },
  // 마력: 여섯 갈래 별 (출혈 핏방울과 헷갈리지 않게)
  mana: (g) => g.fillPoints(star(C, C, 29, 13, 6), true),
  hp: (g) => {
    g.fillCircle(21, 24, 14);
    g.fillCircle(43, 24, 14);
    g.fillTriangle(8, 30, 56, 30, C, 58);
  },
  crystal: (g) => {
    g.fillPoints([{ x: C, y: 2 }, { x: 52, y: 24 }, { x: C, y: 62 }, { x: 12, y: 24 }], true);
    g.lineStyle(2, 0x000000, 0.35);
    g.lineBetween(12, 24, 52, 24);
    g.lineBetween(C, 2, C, 62);
  },
  aim: crosshair,
  passive: (g) => g.fillPoints(star(C, C, 28, 8, 4, Math.PI / 4), true),
  cycle,
  pause: (g) => {
    g.fillRoundedRect(14, 10, 13, 44, 3);
    g.fillRoundedRect(37, 10, 13, 44, 3);
  },
  speed: speedArrows,
  skip: (g) => {
    g.fillTriangle(8, 10, 40, C, 8, 54);
    g.fillRoundedRect(44, 10, 11, 44, 3);
  },
  // 골드: 동전 (안쪽 테)
  coin: (g) => {
    g.fillCircle(C, C, 27);
    g.lineStyle(4, 0x000000, 0.35);
    g.strokeCircle(C, C, 18);
  },
  // 상점: 손잡이 달린 가방
  bag: (g) => {
    g.fillRoundedRect(10, 24, 44, 34, 7);
    g.lineStyle(6, 0xffffff, 1);
    g.beginPath();
    g.arc(C, 25, 11, Math.PI, Math.PI * 2);
    g.strokePath();
  },
  // 보물: 상자 (뚜껑 줄 + 자물쇠)
  chest: (g) => {
    g.fillRoundedRect(8, 18, 48, 38, 6);
    dark(g);
    g.fillRect(8, 31, 48, 4);
    g.fillRoundedRect(27, 28, 10, 14, 2);
  },
  // 이벤트: 물음표
  question: (g) => {
    g.lineStyle(9, 0xffffff, 1);
    g.beginPath();
    g.arc(C, 22, 13, Math.PI * 1.05, Math.PI * 2.5);
    g.strokePath();
    g.fillRect(C - 4.5, 33, 9, 12);
    g.fillCircle(C, 54, 6);
  },
};

/** 코드로 그린 아이콘 텍스처 만들기 (장면마다 부름, 이미 있으면 건너뜀) */
export function ensureBattleIcons(scene) {
  for (const name of ICON_NAMES) {
    const key = `bicon:${name}`;
    if (scene.textures.exists(key)) continue;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    white(g);
    DRAW[name](g);
    g.generateTexture(key, S, S);
    g.destroy();
  }
}

/** ICON_NAMES마다 그리는 함수가 있는지 (테스트용) */
export const missingIconDraws = () => ICON_NAMES.filter((n) => typeof DRAW[n] !== 'function');
