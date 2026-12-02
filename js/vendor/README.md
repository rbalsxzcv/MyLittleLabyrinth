# 외부 라이브러리 (빌드 없이 그대로 포함)

| 파일 | 버전 | 출처 | 라이선스 |
|---|---|---|---|
| `phaser.min.js` | Phaser 3.90.0 | https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js | MIT (https://github.com/phaserjs/phaser/blob/master/LICENSE.md) |

`index.html`이 `<script src="js/vendor/phaser.min.js">`로 먼저 불러와서 전역 `Phaser`로 씀 (1단계).
글꼴은 `assets/fonts/` (Pretendard 1.3.9 subset, SIL OFL 1.1 — `assets/fonts/OFL.txt`), `src/fx/phaserHost.js loadFonts()`가 불러옴.
