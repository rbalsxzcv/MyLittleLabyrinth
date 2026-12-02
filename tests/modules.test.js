// 가져온 모듈이 원본 저장소 없이 혼자 불러와지는지 (import 경로 · 문법 확인)
// src/fx 모듈은 불러올 때 Phaser · DOM을 쓰지 않아서 Node에서도 import는 됨. 실제 그리기는 1단계 화면에서 확인.
import { describe, it, expect } from './lib/runner.js';

const MODULES = [
  '../src/systems/rng.js',
  '../src/systems/events.js',
  '../src/systems/aliases.js',
  '../src/systems/save.js',
  '../src/systems/saveStore.js',
  '../src/fx/phaserHost.js',
  '../src/fx/theme.js',
  '../src/fx/motion.js',
  '../src/fx/textures.js',
  '../src/fx/numberFont.js',
  '../src/fx/battleFx.js',
  '../src/fx/icons.js',
  '../src/fx/TargetArrow.js',
];

const loaded = {};
for (const path of MODULES) {
  try {
    loaded[path] = await import(path);
  } catch (e) {
    loaded[path] = e;
  }
}

describe('modules', () => {
  for (const path of MODULES) {
    it(`불러오기: ${path.replace('../', '')}`, () => {
      const m = loaded[path];
      expect(m instanceof Error ? `${m.name}: ${m.message}` : 'ok').toBe('ok');
    });
  }

  it('theme: 가져온 연출 파일이 쓰는 키가 다 있음', () => {
    const { BT } = loaded['../src/fx/theme.js'];
    const need = [
      'motion.base', 'ease.out', 'backOvershoot', 'speed2HitStopDiv', 'hit.shakeDur', 'hit.flash', 'hit.sparks', 'hit.critSparks',
      'flash.alpha', 'flash.dur', 'flash.bandAngle', 'flash.bandH', 'band.size', 'band.h', 'band.hold', 'absorb',
      'number.dmg.size', 'number.total.size', 'number.stroke', 'number.jitterX', 'number.stackDy',
      'particles.max', 'particles.burst', 'font.bold', 'color.text', 'color.textStroke', 'color.heal', 'color.debuff',
      'depth.fx', 'depth.numbers', 'depth.band', 'depth.drag', 'arrow.gap', 'arrow.speed', 'arrow.chevron', 'arrow.lift',
    ];
    const missing = need.filter((k) => k.split('.').reduce((o, p) => (o == null ? o : o[p]), BT) === undefined);
    expect(missing).toEqual([]);
  });

  it('battleFx: 숫자 자리 · 글자', () => {
    const { floatOffset, formatNum } = loaded['../src/fx/battleFx.js'];
    expect(floatOffset(0)).toEqual({ dx: 0, dy: 0 });
    expect(floatOffset(1).dy < 0).toBeTruthy();
    expect(formatNum(1234.6)).toBe('1,235');
    expect(formatNum(-5)).toBe('0');
  });

  it('icons: 이름마다 그리는 함수가 있음', () => {
    expect(loaded['../src/fx/icons.js'].missingIconDraws()).toEqual([]);
  });

  it('motion: dur 토큰', () => {
    const { dur } = loaded['../src/fx/motion.js'];
    expect(dur('fast')).toBe(140);
    expect(dur(333)).toBe(333);
    expect(dur('없는 토큰')).toBe(220);
  });
});
