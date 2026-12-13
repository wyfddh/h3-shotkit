// src/lint.mjs —— 对着规范核一份分镜 md
//
// 每条规则都有一个 id，方便在 issue 里引用。
// error = 节点会报错或读不到；warn = 能跑，但大概率不是你想要的。

import {
  ASPECTS, MODES, FACE_BLUR, SOUNDS, SECTIONS, TASK_TYPES,
  RETENTION_VISUAL, RETENTION_AUDIO, TAG_KINDS,
} from './spec.mjs';
import { parseShotMd, parseBlurPeople } from './parse.mjs';
import { parseSegment } from './directives.mjs';
import { checkSegment } from './segment.mjs';

const CJK = /[㐀-䶿一-鿿豈-﫿]/;
const TAG_RE = new RegExp(`<(${TAG_KINDS.join('|')})\\s+(\\d+)>`, 'g');
const D_RE = /<d>([\s\S]*?)<\/d>/g;

/** 去掉 <d>...</d> 里的内容，剩下的才该是英文。 */
function stripDialogue(text) {
  return String(text).replace(D_RE, '');
}

/**
 * 校验一份 md。
 * @param {string} text
 * @returns {{ok:boolean, findings:Array, doc:object}}
 */
export function lint(text) {
  const doc = parseShotMd(text);
  const f = [];
  const add = (level, rule, message, line, block) =>
    f.push({ level, rule, message, line: line ?? null, block: block ?? null });

  // ---------- 页头 ----------
  const hd = (n) => doc.header.directives.filter((d) => d.name === n);

  const aspect = hd('aspect')[0];
  if (!aspect) {
    add('error', 'header/aspect', '页头缺 @aspect，节点不会把画幅送进 Setup', null);
  } else if (!ASPECTS.includes(aspect.arg.trim())) {
    add('error', 'header/aspect', `@aspect "${aspect.arg}" 不在允许值里：${ASPECTS.join(' / ')}`, aspect.line);
  }

  const mode = hd('mode')[0];
  if (!mode) {
    add('error', 'header/mode', '页头缺 @mode，预处理节点会显示「关闭，不模糊」', null);
  } else if (!MODES.includes(mode.arg.trim())) {
    add('error', 'header/mode', `@mode "${mode.arg}" 不是 swap 或 auto`, mode.line);
  }

  const fps = hd('fps')[0];
  if (!fps) add('warn', 'header/fps', '页头没写 @fps，建议显式写 @fps 24', null);
  else if (fps.arg.trim() !== '24') add('warn', 'header/fps', `@fps ${fps.arg} 不是 24`, fps.line);

  if (hd('face_blur').length) {
    add('error', 'header/face_blur', '@face_blur 只能写在块里，写在页头不生效', hd('face_blur')[0].line);
  }

  for (const d of doc.header.directives) {
    if (d.name === 'segment') {
      for (const e of checkSegment(parseSegment(d.arg))) add('error', 'header/segment', e, d.line);
    }
  }

  // ---------- 块 ----------
  doc.blocks.forEach((b, i) => {
    const at = b.line;

    if (b.index !== i + 1) {
      add('error', 'block/index', `块号 ${b.index} 不连续，应从 ${String(i + 1).padStart(2, '0')} 开始递增`, at);
    }

    if (!b.range) {
      add('error', 'block/range', `块 ${b.index} 缺 @range`, at);
    } else {
      const { start, end } = b.range;
      if (start == null || end == null) {
        add('error', 'block/range', `块 ${b.index} 的 @range "${b.range.raw}" 解析不出来`, at);
      } else if (end <= start) {
        add('error', 'block/range', `块 ${b.index} 的 @range 终点不晚于起点`, at);
      } else {
        const prev = doc.blocks[i - 1];
        if (prev && prev.range && prev.range.end != null) {
          if (Math.abs(prev.range.end - start) > 0.001) {
            add(
              'warn',
              'block/range-continuity',
              `块 ${b.index} 与上一块不首尾相接（上一块止于 ${prev.range.end.toFixed(2)}s，本块始于 ${start.toFixed(2)}s）`,
              at,
            );
          }
        }
      }
    }

    const pics = (b.pictures || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    if (!b.pictures) {
      add('warn', 'block/pictures', `块 ${b.index} 没写 @pictures`, at);
    }
    const body = Object.values(b.sections).join('\n');
    const used = new Set();
    for (const m of body.matchAll(TAG_RE)) if (m[1] === 'Picture') used.add(Number(m[2]));
    for (const n of used) {
      if (!pics.includes(n)) {
        add('error', 'block/pictures', `块 ${b.index} 正文用了 <Picture ${n}>，但 @pictures 里没有它`, at);
      }
    }

    if (b.sound && !SOUNDS.includes(b.sound.trim())) {
      add('error', 'block/sound', `@sound "${b.sound}" 不是 source 或 none`, at);
    }

    if (b.segment) {
      for (const e of checkSegment(b.segment)) add('error', 'block/segment', e, at, b.index);
    }

    if (b.faceBlur != null && !FACE_BLUR.includes(String(b.faceBlur).trim())) {
      add('error', 'block/face_blur', `@face_blur "${b.faceBlur}" 不是 off / auto / 1-5`, at, b.index);
    }

    if (b.blurPeople) {
      for (const p of parseBlurPeople(b.blurPeople)) {
        if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) {
          add('error', 'block/blur_people', `@blur_people 坐标 ${p.x}:${p.y} 不在 0-1 之间`, at, b.index);
        }
        if (b.range && b.range.start != null && b.range.end != null) {
          if (p.t < b.range.start - 0.001 || p.t > b.range.end + 0.001) {
            add(
              'error',
              'block/blur_people',
              `@blur_people 时刻 ${p.t}s 落在本块 @range（${b.range.start.toFixed(2)}-${b.range.end.toFixed(2)}）之外`,
              at,
              b.index,
            );
          }
        }
      }
    }

    // 六段式
    const order = b.sectionOrder;
    for (const s of SECTIONS) {
      if (!order.includes(s)) add('error', 'section/missing', `块 ${b.index} 缺字段 ${s}:`, at, b.index);
    }
    for (const s of order) {
      if (order.filter((x) => x === s).length > 1) {
        add('error', 'section/duplicate', `块 ${b.index} 的 ${s}: 出现了多次`, at, b.index);
      }
    }
    const expected = SECTIONS.filter((s) => order.includes(s));
    if (JSON.stringify(order.filter((s) => SECTIONS.includes(s))) !== JSON.stringify(expected)) {
      add('error', 'section/order', `块 ${b.index} 的六段式顺序不对，应为 ${SECTIONS.join(' → ')}`, at, b.index);
    }

    const summary = b.sections.summary || '';
    const tm = summary.match(/^\[([^\]]+)\]/);
    if (!tm) {
      add('error', 'section/summary', `块 ${b.index} 的 summary 没有以 [任务类型] 开头`, at, b.index);
    } else {
      for (const t of tm[1].split('+').map((s) => s.trim())) {
        if (!TASK_TYPES.includes(t)) {
          add('error', 'section/summary', `块 ${b.index} 的任务类型 "${t}" 不在允许列表里`, at, b.index);
        }
      }
    }

    const ret = b.sections.retention_analysis || '';
    for (const m of ret.matchAll(new RegExp(`<(${TAG_KINDS.join('|')})\\s+(\\d+)>[^:]*:\\s*([a-z_]+)`, 'g'))) {
      const kind = m[1];
      const mark = m[3];
      const ok = kind === 'Audio' ? RETENTION_AUDIO : RETENTION_VISUAL;
      if (!ok.includes(mark)) {
        add(
          'error',
          'section/retention',
          `块 ${b.index} 的 <${kind} ${m[2]}> 关系标记 "${mark}" 不合法（${ok.join(' / ')}）`,
          at,
          b.index,
        );
      }
    }

    // 中文残留：<d> 之外不该有中文
    for (const [name, val] of Object.entries(b.sections)) {
      const outside = stripDialogue(val);
      if (CJK.test(outside)) {
        add('warn', 'section/lang', `块 ${b.index} 的 ${name}: 里有中文（<d> 内除外）`, at, b.index);
      }
    }

    // 对白要标语言
    for (const m of body.matchAll(D_RE)) {
      if (!/^\s*\[[A-Za-z ]+\]/.test(m[1])) {
        add('warn', 'section/dialogue', `块 ${b.index} 的 <d> 没有以 [语言] 开头`, at, b.index);
      }
    }
  });

  const errors = f.filter((x) => x.level === 'error');
  return { ok: errors.length === 0, findings: f, doc };
}