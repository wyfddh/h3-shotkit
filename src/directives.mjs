// src/directives.mjs —— 指令的解析与规范化
//
// 指令长这样：@segment context,window=192,overlap=39,chunk=30
// 规则：字段名和取值写英文，多参数用英文逗号分隔且不加空格，
// 具名参数写成 name=value。旧的中文写法节点仍读，这里负责认出来并翻译。

import { LEGACY_OVERLAP } from './spec.mjs';

/** 一行里所有 @指令 的位置。返回 [{name, arg, start, end, line}]。 */
export function findDirectives(line) {
  const out = [];
  // 参数里允许出现 @（@blur_people 的时刻就写成 秒@x:y），
  // 但以 @ 开头的 token 是下一条指令，不能被吞进来。
  const re = /@([A-Za-z_㐀-鿿]+)((?:\s+(?!@)[^\s]+)*)/g;
  let m;
  while ((m = re.exec(line)) !== null) {
    out.push({
      name: m[1],
      arg: (m[2] || '').trim(),
      start: m.index,
      end: m.index + m[0].length,
      text: m[0],
    });
  }
  return out;
}

/**
 * 把 @segment 的参数串拆成 {mode, params}。
 * 只认具名参数；裸数字会被记下来供 lint 报错。
 * @param {string} arg
 * @returns {{mode:string, params:Record<string,string>, bare:string[]}}
 */
export function parseSegment(arg) {
  const parts = String(arg).split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { mode: '', params: {}, bare: [] };
  const mode = parts[0];
  const params = {};
  const bare = [];
  for (const p of parts.slice(1)) {
    const i = p.indexOf('=');
    if (i > 0) params[p.slice(0, i).trim()] = p.slice(i + 1).trim();
    else bare.push(p);
  }
  return { mode, params, bare };
}

/**
 * 把中文旧写法翻成英文具名写法。认不出来的原样返回。
 * 例：@分段 上下文窗口 窗口=192 重叠=39 每段=30秒
 *  -> context,window=192,overlap=39,chunk=30
 * @param {string} arg
 * @returns {string}
 */
export function normalizeSegment(arg) {
  const zhMode = { 上下文窗口: 'context', 帧窗口: 'chain', 整块: 'whole' };
  const zhKey = { 窗口: 'window', 重叠: 'overlap', 每段: 'chunk', 段长: 'length', 叠化: 'fade' };

  // 已经是英文具名写法：只去掉逗号后的空格
  if (!/[㐀-鿿]/.test(arg)) {
    return arg.split(',').map((s) => s.trim()).filter(Boolean).join(',');
  }

  const toks = arg.split(/\s+/).filter(Boolean);
  let mode = '';
  const params = {};
  for (const t of toks) {
    if (zhMode[t]) {
      mode = zhMode[t];
      continue;
    }
    const m = t.match(/^([㐀-鿿]+)=(.+)$/);
    if (m && zhKey[m[1]]) {
      let v = m[2].replace(/秒$/, '');
      if (m[1] === '重叠' && LEGACY_OVERLAP[Number(v)]) v = String(LEGACY_OVERLAP[Number(v)]);
      params[zhKey[m[1]]] = v;
      continue;
    }
    if (/^\d+$/.test(t) && !mode) mode = 'context';
  }
  const keys = Object.keys(params);
  if (!keys.length) return mode;
  return [mode, ...keys.map((k) => `${k}=${params[k]}`)].join(',');
}

/**
 * 把 parseSegment 的结果拼回规范串。
 * @param {string} mode
 * @param {Record<string,string>} params
 * @returns {string}
 */
export function formatSegment(mode, params) {
  const keys = Object.keys(params);
  if (!keys.length) return mode;
  return [mode, ...keys.map((k) => `${k}=${params[k]}`)].join(',');
}

/**
 * 通用指令规范化：去掉逗号后空格、压掉多余空白。
 * @param {string} name
 * @param {string} arg
 * @returns {string}
 */
export function normalizeArg(name, arg) {
  if (name === 'segment') return normalizeSegment(arg);
  return String(arg)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .join(',');
}