import { describe, it, expect } from './lib/runner.js';
import { loadJson } from './lib/load.js';
import { validateManifest, placeholderSpec } from '../src/util/assetLoader.js';

const real = await loadJson('assets/manifest.json');

describe('assetLoader', () => {
  it('실제 assets/manifest.json에 문제 없음 + 기획서 6-2 기본 크기', () => {
    const m = validateManifest(real);
    expect(m.issues).toEqual([]);
    expect(m.categories.get('enemy')).toEqual([768, 768]);
    expect(m.categories.get('card')).toEqual([512, 384]);
    expect(m.categories.get('bg')).toEqual([1280, 720]);
  });

  it('잘못된 항목은 빼고 문제 목록에', () => {
    const m = validateManifest({
      version: 1,
      categories: { enemy: [768, 768], bad: [0, 5] },
      assets: {
        enemy_skeleton: { path: 'enemy/enemy_skeleton.png', category: 'enemy' },
        'Bad-Id': { path: 'enemy/x.png', category: 'enemy' },
        up: { path: '../secret.png', category: 'enemy' },
        nocat: { path: 'card/nocat.png', category: 'card' },
        txt: { path: 'enemy/readme.txt', category: 'enemy' },
      },
    });
    expect([...m.assets.keys()]).toEqual(['enemy_skeleton']);
    expect(m.issues.length).toBe(5);
    expect(m.categories.has('bad')).toBeFalsy();
  });

  it('객체가 아니면 빈 manifest (게임은 전부 대체 도형으로 계속)', () => {
    const m = validateManifest(null);
    expect(m.assets.size).toBe(0);
    expect(m.issues.length).toBe(1);
  });

  it('대체 도형: 이름(없으면 id) + 아래 줄', () => {
    expect(placeholderSpec('bg_title', 'bg', '타이틀 배경')).toEqual({ fill: '#14101e', line: '#4b3a78', title: '타이틀 배경', sub: 'bg_title', corner: true });
    const s = placeholderSpec('enemy_x', 'enemy');
    expect(s.title).toBe('enemy_x');
    expect(s.sub).toBe('enemy');
    expect(s.corner).toBe(false);
    expect(placeholderSpec('z', 'unknown').fill).toBe('#222222');
  });
});
