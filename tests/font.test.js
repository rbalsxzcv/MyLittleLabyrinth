// 글꼴 글자 검사 (Node 전용 — woff2를 풀려면 Node 내장 brotli가 필요)
// assets/fonts의 Pretendard는 상용 한글(KS X 1001) 서브셋 → ko.json에 쓴 글자가 다 들어 있는지 확인
// 실패하면: 그 글자를 다른 말로 바꾸거나, 전체 Pretendard(또는 그 글자를 넣은 서브셋)로 교체
import { describe, it, expect } from './lib/runner.js';

const isNode = typeof window === 'undefined' && typeof process !== 'undefined';

if (isNode) {
  const { fontCodePoints } = await import('./lib/woff2Cmap.js');
  const { loadJson } = await import('./lib/load.js');
  const FONTS = ['assets/fonts/Pretendard-Bold.subset.woff2', 'assets/fonts/Pretendard-ExtraBold.subset.woff2'];
  const sets = await Promise.all(FONTS.map((f) => fontCodePoints(f)));
  const ko = await loadJson('i18n/ko.json');
  // {이름} 자리는 실행 때 숫자 · 이름으로 바뀌므로 빼고, 숫자는 따로 넣음
  const used = new Set([...Object.values(ko).join('').replace(/\{\w+\}/g, ''), ...'0123456789.,+-%']);
  used.delete(' ');
  used.delete('\n');

  describe('font', () => {
    it('글꼴 파일을 읽을 수 있음 (한글 · 영문 포함)', () => {
      for (const s of sets) {
        expect(s.has('가'.codePointAt(0)) && s.has('A'.codePointAt(0)) && s.has('…'.codePointAt(0))).toBeTruthy();
      }
    });

    FONTS.forEach((f, i) => {
      it(`ko.json 글자가 모두 들어 있음: ${f.split('/').pop()}`, () => {
        const missing = [...used].filter((ch) => !sets[i].has(ch.codePointAt(0)));
        expect(missing.join('')).toBe('');
      });
    });
  });
}
