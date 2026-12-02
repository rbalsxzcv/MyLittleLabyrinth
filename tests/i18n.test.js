import { describe, it, expect } from './lib/runner.js';
import { format, setLocale, t, has } from '../src/util/i18n.js';

describe('i18n', () => {
  it('키 → 문구, {이름} 자리 채우기', () => {
    const d = { 'a.b': '골드 {n} 획득', 'x.y': '{who}의 {what}' };
    expect(format(d, 'a.b', { n: 30 })).toEqual({ text: '골드 30 획득', missing: false });
    expect(format(d, 'x.y', { who: '해골', what: '검' }).text).toBe('해골의 검');
    expect(format(d, 'a.b').text).toBe('골드 {n} 획득');
  });

  it('없는 인자는 자리를 그대로 둠, 0도 채움', () => {
    const d = { k: '{a}/{b}' };
    expect(format(d, 'k', { a: 0 }).text).toBe('0/{b}');
  });

  it('없는 키는 키 그대로 (missing 표시)', () => {
    expect(format({}, 'no.such')).toEqual({ text: 'no.such', missing: true });
    expect(format({ k: 5 }, 'k').missing).toBeTruthy(); // 문자열이 아니면 없는 것으로
  });

  it('t / has는 setLocale 사전을 씀, 없는 키 경고는 한 번만', () => {
    setLocale({ 'title.newRun': '새 런' }, 'ko');
    expect(t('title.newRun')).toBe('새 런');
    expect(has('title.newRun')).toBeTruthy();
    const warn = console.warn;
    let n = 0;
    console.warn = () => n++;
    try {
      t('missing.key');
      t('missing.key');
    } finally {
      console.warn = warn;
    }
    expect(n).toBe(1);
    setLocale({});
  });
});
