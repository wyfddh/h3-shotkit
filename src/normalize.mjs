// src/normalize.mjs —— 把 md 改写成规范写法
//
// 只动指令行，正文一个字不改。典型用途：把旧的中文 @分段 翻成英文具名写法，
// 把 "@segment context, window=192" 这种逗号后带空格的压平。

import { parseShotMd } from './parse.mjs';
import { findDirectives, normalizeArg } from './directives.mjs';

/** 会原样保留、只重写参数的指令名。 */
const REWRITABLE = new Set(['segment', 'pictures', 'blur_people', 'range', 'aspect', 'mode', 'fps', 'sound', 'face_blur']);

/**
 * 规范化一份 md 的所有指令行。
 * @param {string} text
 * @returns {string}
 */
export function normalize(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  return lines
    .map((line) => {
      const dirs = findDirectives(line);
      if (!dirs.length) return line;
      let out = line;
      // 从后往前替换，避免偏移失效
      for (let i = dirs.length - 1; i >= 0; i--) {
        const d = dirs[i];
        if (!REWRITABLE.has(d.name)) continue;
        const norm = normalizeArg(d.name, d.arg);
        if (norm === d.arg && d.text === `@${d.name} ${d.arg}`) continue;
        const repl = `@${d.name}${norm ? ' ' + norm : ''}`;
        out = out.slice(0, d.start) + repl + out.slice(d.end);
      }
      return out;
    })
    .join('\n');
}

/**
 * 报告规范化会改哪些行。
 * @param {string} text
 * @returns {Array<{line:number, before:string, after:string}>}
 */
export function normalizeDiff(text) {
  const before = String(text).replace(/\r\n/g, '\n').split('\n');
  const after = normalize(text).split('\n');
  const out = [];
  for (let i = 0; i < before.length; i++) {
    if (before[i] !== after[i]) out.push({ line: i + 1, before: before[i], after: after[i] });
  }
  return out;
}

export { parseShotMd };