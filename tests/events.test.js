import { describe, it, expect } from './lib/runner.js';
import { on, off, emit, clear } from '../src/systems/events.js';

describe('events', () => {
  it('구독 → 알림 → 해제', () => {
    clear();
    const got = [];
    const stop = on('x', (p) => got.push(p));
    emit('x', 1);
    stop();
    emit('x', 2);
    expect(got).toEqual([1]);
  });

  it('한 구독자의 오류가 다른 구독자를 막지 않음', () => {
    clear();
    const got = [];
    const warn = console.error;
    console.error = () => {};
    try {
      on('y', () => {
        throw new Error('boom');
      });
      on('y', (p) => got.push(p));
      emit('y', 'ok');
    } finally {
      console.error = warn;
    }
    expect(got).toEqual(['ok']);
  });

  it('off · clear(name) · clear()', () => {
    clear();
    const got = [];
    const fa = (p) => got.push(`a${p}`);
    on('a', fa);
    on('b', (p) => got.push(`b${p}`));
    off('a', fa);
    emit('a', 1);
    clear('b');
    emit('b', 2);
    on('c', (p) => got.push(`c${p}`));
    clear();
    emit('c', 3);
    expect(got).toEqual([]);
  });
});
