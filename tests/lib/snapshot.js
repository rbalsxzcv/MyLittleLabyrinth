// 회귀 스냅샷 비교 — { 케이스 id: { 묶음: [시드마다 결과 한 줄] } } 두 개를 비교해서 바뀐 줄 목록
// 스냅샷 만들기(computeSnapshot)는 전투가 생기는 단계에서 이 게임용으로 새로 씀 (예: 조우 × 시작 덱 × 시드 → "승 7턴 HP42")

/**
 * 두 스냅샷 비교 → 바뀐 줄 목록 (비면 같음)
 * @param {object} before
 * @param {object} after
 * @param {number[]} [seeds] 줄 이름에 쓸 시드 목록 (없으면 1부터 번호)
 */
export function diffSnapshot(before, after, seeds = []) {
  const lines = [];
  const ids = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  for (const id of ids) {
    if (!before?.[id]) {
      lines.push(`+ ${id} (new)`);
      continue;
    }
    if (!after?.[id]) {
      lines.push(`- ${id} (removed)`);
      continue;
    }
    for (const group of new Set([...Object.keys(before[id]), ...Object.keys(after[id])])) {
      const a = before[id][group] || [];
      const b = after[id][group] || [];
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (a[i] !== b[i]) lines.push(`${id} [${group}] seed ${seeds[i] ?? i + 1}: ${a[i] ?? '-'} → ${b[i] ?? '-'}`);
      }
    }
  }
  return lines;
}
