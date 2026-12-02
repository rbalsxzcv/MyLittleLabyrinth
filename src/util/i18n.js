// 화면 문구 (i18n/<언어>.json — 평평한 점 키: { "title.newRun": "새 런" })
// 코드에는 키만 쓰고 문구는 JSON에. `{name}` 자리는 params로 채움: t('reward.gold', { n: 30 })
// 없는 키는 키 그대로 보여 주고 콘솔에 한 번만 경고 (화면이 비지 않게)

import { assetUrl } from '../fx/phaserHost.js';

let dict = {};
let lang = 'ko';
const warned = new Set();

/**
 * 순수: 사전에서 키를 찾아 {이름} 자리를 채움
 * @returns {{text:string, missing:boolean}}
 */
export function format(d, key, params) {
  const raw = d && Object.prototype.hasOwnProperty.call(d, key) ? d[key] : undefined;
  if (typeof raw !== 'string') return { text: key, missing: true };
  if (!params) return { text: raw, missing: false };
  const text = raw.replace(/\{(\w+)\}/g, (m, name) => (params[name] === undefined || params[name] === null ? m : String(params[name])));
  return { text, missing: false };
}

/** 지금 언어로 문구 */
export function t(key, params) {
  const r = format(dict, key, params);
  if (r.missing && !warned.has(key)) {
    warned.add(key);
    console.warn(`[i18n] 없는 키: ${key}`);
  }
  return r.text;
}

/** 키가 있는지 */
export const has = (key) => Object.prototype.hasOwnProperty.call(dict, key);

/** 사전 직접 넣기 (테스트 · 불러오기 실패 대비) */
export function setLocale(d, l = lang) {
  dict = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  lang = l;
  warned.clear();
}

export const currentLang = () => lang;

/** i18n/<l>.json 불러오기 (index.html 기준 경로 → GitHub Pages 하위 주소에서도 맞음) */
export async function loadLocale(l = 'ko') {
  const res = await fetch(assetUrl(`i18n/${l}.json`), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`i18n/${l}.json: HTTP ${res.status}`);
  setLocale(await res.json(), l);
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

/** HTML의 data-i18n="키" 요소에 문구 채우기 (+ data-i18n-attr="aria-label" 등) */
export function applyDom(root = globalThis.document) {
  if (!root?.querySelectorAll) return;
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const text = t(el.dataset.i18n);
    const attr = el.dataset.i18nAttr;
    if (attr) el.setAttribute(attr, text);
    else el.textContent = text;
  }
}
