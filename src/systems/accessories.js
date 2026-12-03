// 장신구 칸 (순수, 기획서 3-4): 칸 수는 data/balance.json run.accessorySlots (기본 3)
// 얻을 때 칸이 가득이면 → 하나를 버리고 바꾸거나(swap) 새 장신구를 포기 (화면: src/ui/AccessorySwap.js)
// 목록 = 장신구 id 배열 (앞에서부터 칸 순서). 원본 배열은 바꾸지 않고 새 배열을 돌려줌

/**
 * 장신구 얻기
 * @returns {{list:string[], result:'added'|'full'|'duplicate'}} full이면 list는 그대로 → swapAccessory로 고르게
 */
export function gainAccessory(list, id, max) {
  if (list.includes(id)) return { list: [...list], result: 'duplicate' };
  if (list.length >= max) return { list: [...list], result: 'full' };
  return { list: [...list, id], result: 'added' };
}

/** index 칸을 버리고 그 자리에 새 장신구 */
export function swapAccessory(list, index, id) {
  if (index < 0 || index >= list.length || list.includes(id)) return [...list];
  const next = [...list];
  next[index] = id;
  return next;
}

/** index 칸 버리기 */
export const dropAccessory = (list, index) => list.filter((_, i) => i !== index);

/** 목록 검사 → 문제 문구 (모르는 id · 중복 · 칸 초과) */
export function accessoryListIssues(list, accessories, max) {
  if (!Array.isArray(list)) return ['accessories는 배열'];
  const out = [];
  if (list.length > max) out.push(`장신구 ${list.length}개 > 칸 ${max}`);
  if (new Set(list).size !== list.length) out.push('장신구 중복');
  for (const id of list) if (!accessories.has(id)) out.push(`모르는 장신구 ${id}`);
  return out;
}
