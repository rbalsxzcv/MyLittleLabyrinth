// 화면 문구 규칙 검사 (Node 전용 — 파일 목록을 읽어야 해서. 브라우저에서는 등록 안 함)
// - 코드의 i18n 키 · index.html의 data-i18n 키가 ko.json에 다 있음
// - ko.json 값이 비어 있지 않음
// - 화면 코드(src/ 중 systems 제외)에 한국어 화면 문구를 직접 쓰지 않음 (주석 · console 줄은 괜찮음)
import { describe, it, expect } from './lib/runner.js';

const isNode = typeof window === 'undefined' && typeof process !== 'undefined';

if (isNode) {
  const { readFile, readdir } = await import('node:fs/promises');
  const root = new URL('../', import.meta.url);
  const read = (p) => readFile(new URL(p, root), 'utf8');
  const ko = JSON.parse(await read('i18n/ko.json'));
  const namespaces = new Set(Object.keys(ko).map((k) => k.split('.')[0]));

  const files = [];
  for (const e of await readdir(new URL('src/', root), { recursive: true, withFileTypes: true })) {
    if (e.isFile() && e.name.endsWith('.js')) files.push(`${e.parentPath ?? e.path}/${e.name}`.replace(/\\/g, '/'));
  }
  const sources = await Promise.all(files.map(async (f) => ({ file: f.slice(f.indexOf('/src/') + 1), text: await readFile(f, 'utf8') })));
  const html = await read('index.html');

  const stripComments = (s) =>
    s
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(/\r?\n/)
      .map((line) => line.replace(/(^|[^:'"`])\/\/.*$/, '$1'))
      .filter((line) => !/console\.(log|warn|error|info)/.test(line))
      .join('\n');

  describe('texts', () => {
    it('코드의 문구 키가 ko.json에 있음', () => {
      const missing = [];
      for (const { file, text } of sources) {
        // '이름공간.나머지' 꼴 문자열 중 ko.json에 있는 이름공간으로 시작하는 것 = i18n 키로 봄
        for (const m of stripComments(text).matchAll(/['"`]([a-z][a-zA-Z]*\.[a-zA-Z0-9_.]+)['"`]/g)) {
          if (namespaces.has(m[1].split('.')[0]) && !(m[1] in ko)) missing.push(`${file}: ${m[1]}`);
        }
      }
      expect(missing).toEqual([]);
    });

    it('index.html의 data-i18n 키가 ko.json에 있음', () => {
      const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]);
      expect(keys.length > 0).toBeTruthy();
      expect(keys.filter((k) => !(k in ko))).toEqual([]);
    });

    it('ko.json 값은 비어 있지 않은 문자열', () => {
      expect(Object.entries(ko).filter(([, v]) => typeof v !== 'string' || !v.trim()).map(([k]) => k)).toEqual([]);
    });

    // 화면을 그리는 코드만 (src/systems의 데이터 검사 메시지 · 오류는 개발자용이라 제외 — 화면에 알릴 건 i18n 키로 돌려줌)
    it('화면 코드(scenes · ui · util · fx · main)에 한국어 화면 문구를 직접 쓰지 않음 (주석 · console 제외)', () => {
      const bad = [];
      for (const { file, text } of sources.filter((s) => !s.file.startsWith('src/systems/'))) {
        stripComments(text)
          .split('\n')
          .forEach((line) => /[가-힣]/.test(line) && bad.push(`${file}: ${line.trim().slice(0, 80)}`));
      }
      expect(bad).toEqual([]);
    });
  });
}
