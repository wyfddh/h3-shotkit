// src/segment.mjs —— @segment 的校验与排程估算
//
// @segment 决定「动作迁移分段」节点怎么切窗口。写错节点会报错，
// 所以这里把取值域核一遍，并算出这块会跑几段、每段多长。

import { SEGMENT_SPEC } from './spec.mjs';

/**
 * 校验一条 @segment。
 * @param {{mode:string, params:Record<string,string>, bare:string[]}} seg
 * @returns {string[]} 问题列表，空表示合法
 */
export function checkSegment(seg) {
  const errs = [];
  if (!seg || !seg.mode) return ['@segment 缺少模式（context / chain / whole）'];

  const spec = SEGMENT_SPEC[seg.mode];
  if (!spec) return [`@segment 未知模式 "${seg.mode}"（应为 context / chain / whole）`];

  for (const b of seg.bare) {
    errs.push(`@segment ${seg.mode} 有裸参数 "${b}"，具名参数要写成 name=value`);
  }

  if (seg.mode === 'whole') return errs;

  for (const [key, val] of Object.entries(seg.params)) {
    const allowed = spec[key];
    if (!allowed) {
      errs.push(`@segment ${seg.mode} 不认识参数 "${key}"`);
      continue;
    }
    const num = Number(val);
    if (!Number.isFinite(num)) {
      if (!allowed.includes(val)) errs.push(`@segment ${key}="${val}" 不在允许值里`);
      continue;
    }
    if (!allowed.includes(num)) {
      errs.push(
        `@segment ${key}=${val} 不合法，允许：${allowed.slice(0, 8).join(', ')}${allowed.length > 8 ? ' …' : ''}`,
      );
    }
  }

  // 必填项缺失只提示，节点会用推荐值
  return errs;
}

/**
 * 补上没写的字段（用节点推荐值）。
 * @param {{mode:string, params:Record<string,string>}} seg
 * @returns {Record<string,string|number>}
 */
export function resolveSegment(seg) {
  const spec = SEGMENT_SPEC[seg.mode] || {};
  const out = { ...spec.defaults };
  for (const [k, v] of Object.entries(seg.params)) out[k] = v;
  return out;
}

/**
 * 估算一块视频会跑几次、每次多久。
 *
 * context：窗口从开头按 overlap 依次往后排，最后一个窗口只跑到块尾；
 *          单次运行最多 chunk 秒，超了就分成几段跑。
 * chain：  每段 length 帧，用上一段尾部 overlap 帧接。
 *
 * @param {{mode:string, params:Record<string,string>}} seg
 * @param {number} duration 块时长（秒）
 * @param {number} [fps] 帧率，默认 24
 * @returns {{runs:number, perRunSeconds:number|null, windows:number, note:string}}
 */
export function estimateRuns(seg, duration, fps = 24) {
  if (!seg || !seg.mode) return { runs: 0, perRunSeconds: null, windows: 0, note: '没有 @segment' };
  if (seg.mode === 'whole') {
    return { runs: 1, perRunSeconds: duration, windows: 1, note: '整块一次采样' };
  }

  const p = resolveSegment(seg);

  if (seg.mode === 'context') {
    const window = Number(p.window);
    const overlap = Number(p.overlap);
    const stride = Math.max(1, window - overlap);
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const windows = Math.max(1, Math.ceil((totalFrames - overlap) / stride));
    const chunk = p.chunk;
    let runs = 1;
    let perRun = null;
    if (chunk !== 'all') {
      const chunkSec = Number(chunk);
      runs = Math.max(1, Math.ceil(duration / chunkSec));
      perRun = duration / runs;
    }
    return {
      runs,
      perRunSeconds: perRun,
      windows,
      note:
        runs > 1
          ? `分成 ${runs} 次运行，每次约 ${perRun.toFixed(1)} 秒；共 ${windows} 个窗口`
          : `单次运行 ${duration.toFixed(1)} 秒；共 ${windows} 个窗口`,
    };
  }

  if (seg.mode === 'chain') {
    const length = Number(p.length);
    const overlap = Number(p.overlap);
    const stride = Math.max(1, length - overlap);
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const windows = Math.max(1, Math.ceil((totalFrames - overlap) / stride));
    return { runs: windows, perRunSeconds: length / fps, windows, note: `${windows} 段接续采样` };
  }

  return { runs: 0, perRunSeconds: null, windows: 0, note: '未知模式' };
}