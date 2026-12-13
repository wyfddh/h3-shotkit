// src/spec.mjs —— H3 分镜 md 的硬规则
//
// 这里只放"规范本身"：允许的值、字段的顺序、取值域。
// 解析在 parse.mjs，判定在 lint.mjs，改写在 normalize.mjs。
// 把规则集中在一处，是为了节点报错时能对着同一张表核。

/** 页头 @aspect 允许的画幅。 */
export const ASPECTS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'];

/** 预处理节点「操作」的取值。swap = 人物替换；auto = 跟着 md 走。 */
export const MODES = ['swap', 'auto'];

/** @face_blur 的取值：off / auto / 1-5 档。 */
export const FACE_BLUR = ['off', 'auto', '1', '2', '3', '4', '5'];

/** @sound 的取值。Remake 固定原声。 */
export const SOUNDS = ['source', 'none'];

/** 六段式字段，必须按这个顺序各出现一次。 */
export const SECTIONS = [
  'subject_definitions',
  'summary',
  'retention_analysis',
  'detailed_description',
  'overall_soundscape',
  'non_diegetic_music',
];

/** summary 方括号里的任务类型。 */
export const TASK_TYPES = [
  'keyframe completion',
  'reference generation',
  'video editing',
  'video continuation',
  'audio reuse',
  'audio reference',
];

/** retention_analysis 里可见内容（Subject/Picture/Video）的关系标记。 */
export const RETENTION_VISUAL = [
  'fully_preserved',
  'partially_preserved',
  'attribute_transfer',
  'weak_reference',
];

/** retention_analysis 里音频（Audio）的关系标记。 */
export const RETENTION_AUDIO = [
  'fully_copy',
  'partially_copy',
  'reference',
  'weak_reference',
];

/** 参考标签的形状：<Subject 1> / <Picture 2> / <Video 1> / <Audio 3>。 */
export const TAG_KINDS = ['Subject', 'Picture', 'Video', 'Audio'];

/**
 * 5 + 17N 这一族帧数。H3 的窗口长度必须是这个形状。
 * @param {number} min 下界（含）
 * @param {number} max 上界（含）
 * @returns {number[]}
 */
export function frameLadder(min, max) {
  const out = [];
  for (let n = 0; ; n++) {
    const v = 5 + 17 * n;
    if (v > max) break;
    if (v >= min) out.push(v);
  }
  return out;
}

/** @segment 各模式的合法取值。 */
export const SEGMENT_SPEC = {
  context: {
    // 窗口 124-362，重叠 5+17n，另有旧写法 34/68/102 等价于 39/73/107
    window: frameLadder(124, 362),
    overlap: [...frameLadder(22, 107), 34, 68, 102],
    chunk: [20, 30, 45, 60, 'all'],
    fade: [6, 12, 18, 24, 'all'],
    defaults: { window: 345, overlap: 73, chunk: 30 },
  },
  chain: {
    length: frameLadder(39, 497),
    overlap: [5, 22, 39],
    defaults: { length: 124, overlap: 22 },
  },
  whole: {},
};

/** 旧写法 -> 新写法。节点两种都读，但新 md 一律用英文具名参数。 */
export const LEGACY_OVERLAP = { 34: 39, 68: 73, 102: 107 };

/** 块标记：===== FEIHOU_SHOT 01 ===== */
export const SHOT_MARKER = /^={2,}\s*FEIHOU_SHOT\s+(\d+)\s*={2,}\s*$/;

/** 时间：00:41.70 或 41.7，允许小时位。 */
export const TIME = /^(?:(\d+):)?([0-5]?\d):([0-5]\d)(?:\.(\d{1,3}))?$/;