// WOFF2 글꼴 파일 → 들어 있는 글자(유니코드 코드 포인트) 집합 (Node 전용, 테스트용)
// WOFF2 = 머리말(48바이트) + 표 목록 + brotli로 한 번에 압축한 표 데이터. cmap 표는 변환되지 않으므로 풀어서 바로 읽음.
// 참고: W3C WOFF2 명세 · OpenType cmap 명세 (형식 4 = BMP, 형식 12 = 전체)

const KNOWN_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

function readBase128(buf, pos) {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const b = buf[pos.at++];
    value = value * 128 + (b & 0x7f);
    if (!(b & 0x80)) return value;
  }
  throw new Error('woff2: UIntBase128 too long');
}

/** woff2 바이트 → { tag: Buffer } (변환된 표는 변환된 그대로) */
export async function woff2Tables(bytes) {
  const { brotliDecompressSync } = await import('node:zlib');
  const buf = Buffer.from(bytes);
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('woff2: not a WOFF2 file');
  const numTables = buf.readUInt16BE(12);
  const totalCompressedSize = buf.readUInt32BE(20);
  const pos = { at: 48 };
  const dir = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[pos.at++];
    const tagIndex = flags & 0x3f;
    let tag;
    if (tagIndex === 0x3f) {
      tag = buf.toString('latin1', pos.at, pos.at + 4);
      pos.at += 4;
    } else {
      tag = KNOWN_TAGS[tagIndex];
    }
    const version = (flags >> 6) & 3;
    const origLength = readBase128(buf, pos);
    // glyf/loca는 version 0이 '변환됨', 나머지는 version 0이 '그대로'
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    const length = transformed ? readBase128(buf, pos) : origLength;
    dir.push({ tag, length, transformed });
  }
  const data = brotliDecompressSync(buf.subarray(pos.at, pos.at + totalCompressedSize));
  const tables = {};
  let off = 0;
  for (const t of dir) {
    tables[t.tag] = data.subarray(off, off + t.length);
    off += t.length;
  }
  return tables;
}

/** cmap 표 → 코드 포인트 Set (형식 4 · 12, 유니코드 인코딩만) */
export function cmapCodePoints(cmap) {
  const out = new Set();
  const n = cmap.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const rec = 4 + i * 8;
    const platform = cmap.readUInt16BE(rec);
    const encoding = cmap.readUInt16BE(rec + 2);
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!unicode) continue;
    const sub = cmap.readUInt32BE(rec + 4);
    const format = cmap.readUInt16BE(sub);
    if (format === 4) {
      const segX2 = cmap.readUInt16BE(sub + 6);
      const ends = sub + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const rangeOffs = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = cmap.readUInt16BE(ends + s * 2);
        const start = cmap.readUInt16BE(starts + s * 2);
        const delta = cmap.readInt16BE(deltas + s * 2);
        const ro = cmap.readUInt16BE(rangeOffs + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let glyph;
          if (ro === 0) glyph = (c + delta) & 0xffff;
          else {
            const at = rangeOffs + s * 2 + ro + (c - start) * 2;
            glyph = cmap.readUInt16BE(at);
            if (glyph) glyph = (glyph + delta) & 0xffff;
          }
          if (glyph) out.add(c);
        }
      }
    } else if (format === 12) {
      const groups = cmap.readUInt32BE(sub + 12);
      for (let g = 0; g < groups; g++) {
        const at = sub + 16 + g * 12;
        const start = cmap.readUInt32BE(at);
        const end = cmap.readUInt32BE(at + 4);
        for (let c = start; c <= end; c++) out.add(c);
      }
    }
  }
  return out;
}

/** woff2 파일 경로(저장소 루트 기준) → 코드 포인트 Set */
export async function fontCodePoints(path) {
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(new URL(`../../${path}`, import.meta.url));
  const tables = await woff2Tables(bytes);
  if (!tables.cmap) throw new Error(`${path}: cmap 표가 없음`);
  return cmapCodePoints(tables.cmap);
}
