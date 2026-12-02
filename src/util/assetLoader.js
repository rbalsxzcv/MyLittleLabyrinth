// 에셋 불러오기: 게임 코드는 파일 경로를 모르고 에셋 id만 씀 (기획서 6-1)
// assets/manifest.json = { version, categories: { 카테고리: [가로, 세로] }, assets: { id: { path, category } } }
// 그림이 없거나 못 불러오면 '사각형 + 이름 텍스트' 대체 텍스처로 → 에셋이 하나도 없어도 게임이 끝까지 돎

import { assetUrl, FONT } from '../fx/phaserHost.js';

export const ID_RE = /^[a-z0-9_]{1,64}$/;
const PATH_RE = /^[a-z0-9_]+\/[a-z0-9_]+\.(png|jpg|jpeg|webp)$/; // '<카테고리>/<id>.png' 꼴, 상위 폴더(..) 금지
export const TEXTURE_PREFIX = 'asset:';

// 카테고리별 대체 도형 색 (어두운 바탕 · 밝은 테두리)
const PLACEHOLDER_COLORS = {
  enemy: { fill: '#3a1f2b', line: '#ff7a8a' },
  card: { fill: '#1f2b3a', line: '#7ab8ff' },
  weapon: { fill: '#2b2a1f', line: '#ffd27a' },
  accessory: { fill: '#1f3a2b', line: '#7affb8' },
  bg: { fill: '#14101e', line: '#4b3a78' },
  ui: { fill: '#22202a', line: '#c9c4d6' },
};
const DEFAULT_COLOR = { fill: '#222222', line: '#bbbbbb' };

/**
 * 순수: manifest 정리 + 문제 목록 (문제 있는 항목은 빼고 계속)
 * @returns {{version:number, categories:Map<string,[number,number]>, assets:Map<string,{path:string, category:string}>, issues:string[]}}
 */
export function validateManifest(json) {
  const issues = [];
  const categories = new Map();
  const assets = new Map();
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    return { version: 0, categories, assets, issues: ['manifest: not an object'] };
  }
  for (const [cat, size] of Object.entries(json.categories || {})) {
    const ok = Array.isArray(size) && size.length === 2 && size.every((n) => Number.isInteger(n) && n > 0 && n <= 4096);
    if (ok && ID_RE.test(cat)) categories.set(cat, [size[0], size[1]]);
    else issues.push(`category ${cat}: bad size`);
  }
  for (const [id, a] of Object.entries(json.assets || {})) {
    if (!ID_RE.test(id)) {
      issues.push(`asset ${id}: bad id`);
      continue;
    }
    if (!a || typeof a.path !== 'string' || !PATH_RE.test(a.path)) {
      issues.push(`asset ${id}: bad path`);
      continue;
    }
    if (!categories.has(a.category)) {
      issues.push(`asset ${id}: unknown category ${a.category}`);
      continue;
    }
    assets.set(id, { path: a.path, category: a.category });
  }
  return { version: Number(json.version) || 0, categories, assets, issues };
}

/** 순수: 대체 도형 모양 (색 · 글자) */
export function placeholderSpec(id, category, label) {
  const c = PLACEHOLDER_COLORS[category] || DEFAULT_COLOR;
  // 배경은 그 위에 다른 것이 올라가므로 이름을 왼쪽 아래 구석에 작게
  return { fill: c.fill, line: c.line, title: label || id, sub: label && label !== id ? id : category || '', corner: category === 'bg' };
}

let manifest = validateManifest({});

/** assets/manifest.json 불러오기 (실패해도 빈 manifest로 계속 — 전부 대체 도형) */
export async function loadManifest() {
  try {
    const res = await fetch(assetUrl('assets/manifest.json'), { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    manifest = validateManifest(await res.json());
  } catch (e) {
    console.warn('[assets] manifest를 못 불러와서 전부 대체 도형으로 그려요', e);
    manifest = validateManifest({});
  }
  for (const issue of manifest.issues) console.warn('[assets]', issue);
  return manifest;
}

export const getManifest = () => manifest;

/** 카테고리 기본 크기 [가로, 세로] */
export const categorySize = (category) => manifest.categories.get(category) || [256, 256];

/** Boot 씬 preload에서: manifest의 그림을 전부 대기열에 (못 불러온 것은 대체 도형) */
export function queueAssets(scene, m = manifest) {
  for (const [id, a] of m.assets) {
    const key = TEXTURE_PREFIX + id;
    if (!scene.textures.exists(key)) scene.load.image(key, assetUrl(`assets/${a.path}`));
  }
  scene.load.on('loaderror', (file) => {
    if (String(file.key).startsWith(TEXTURE_PREFIX)) console.warn(`[assets] 못 불러옴 → 대체 도형: ${file.key.slice(TEXTURE_PREFIX.length)}`);
  });
}

/**
 * 에셋 id → 쓸 텍스처 키. 그림이 있으면 그 그림, 없으면 대체 도형 텍스처(크기별로 한 번만 만듦)
 * @param {{w?:number, h?:number, label?:string, category?:string}} [opt] label = 대체 도형에 쓸 이름 (보통 t()로 받은 화면 이름)
 */
export function textureFor(scene, id, opt = {}) {
  const key = TEXTURE_PREFIX + id;
  if (scene.textures.exists(key)) return key;
  const category = opt.category || manifest.assets.get(id)?.category || '';
  const [dw, dh] = categorySize(category);
  const w = Math.round(opt.w || dw);
  const h = Math.round(opt.h || dh);
  const phKey = `ph:${id}:${w}x${h}`;
  if (!scene.textures.exists(phKey)) drawPlaceholder(scene, phKey, w, h, placeholderSpec(id, category, opt.label));
  return phKey;
}

function drawPlaceholder(scene, key, w, h, spec) {
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  ctx.fillStyle = spec.fill;
  ctx.fillRect(0, 0, w, h);
  const line = Math.max(2, Math.round(Math.min(w, h) / 64));
  ctx.strokeStyle = spec.line;
  ctx.lineWidth = line;
  ctx.strokeRect(line / 2, line / 2, w - line, h - line);
  // 대각선 두 줄 = '그림 자리' 표시
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, h);
  ctx.moveTo(w, 0);
  ctx.lineTo(0, h);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const size = spec.corner ? 22 : Math.max(14, Math.min(48, Math.round(Math.min(w, h) / 8)));
  const x = spec.corner ? line * 4 : w / 2;
  const y = spec.corner ? h - line * 4 - size * 1.4 : h / 2;
  ctx.textAlign = spec.corner ? 'left' : 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = spec.corner ? 0.5 : 1;
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.fillText(spec.title, x, y - (spec.sub ? size * 0.4 : 0), w - line * 4);
  if (spec.sub) {
    ctx.globalAlpha *= 0.6;
    ctx.font = `700 ${Math.round(size * 0.55)}px ${FONT}`;
    ctx.fillText(spec.sub, x, y + size * 0.6, w - line * 4);
  }
  ctx.globalAlpha = 1;
  tex.refresh();
}
