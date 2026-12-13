// src/parse.mjs —— 把分镜 md 解析成结构化对象
//
// 一个 md = 一条参考视频。页头（第一个块标记之前）放全片默认指令，
// 之后每个 ===== FEIHOU_SHOT nn ===== 开一块，块里是指令 + 六段式正文。
// 解析只负责"读出写了什么"，判断对错交给 lint.mjs。

import { SHOT_MARKER, TIME, SECTIONS } from './spec.mjs';
import { findDirectives, parseSegment } from './directives.mjs';

/**
 * 把 00:41.70 / 41.7 / 1:02:03.5 解析成秒。
 * @param {string} s
 * @returns {number|null}
 */
export function parseTime(s) {
  const m = String(s).trim().match(TIME);
  if (!m) {
    // 纯秒数
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  const h = m[1] ? Number(m[1]) : 0;
  const frac = m[4] ? Number('0.' + m[4]) : 0;
  return h * 3600 + Number(m[2]) * 60 + Number(m[3]) + frac;
}

/**
 * 解析 @range 起-止。
 * @param {string} arg
 * @returns {{start:number|null, end:number|null, raw:string}}
 */
export function parseRange(arg) {
  const raw = String(arg).trim();
  const i = raw.indexOf('-');
  if (i < 0) return { start: null, end: null, raw };
  return { start: parseTime(raw.slice(0, i)), end: parseTime(raw.slice(i + 1)), raw };
}

/**
 * 解析 @pictures 1,2 -> [1,2]
 * @param {string} arg
 * @returns {number[]}
 */
export function parsePictures(arg) {
  return String(arg)
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

/**
 * 解析 @blur_people 80.00@0.69:0.31,90.00@0.5:0.4
 * @param {string} arg
 * @returns {Array<{t:number,x:number,y:number}>}
 */
export function parseBlurPeople(arg) {
  const out = [];
  for (const part of String(arg).split(',')) {
    const m = part.trim().match(/^([0-9.]+)@([0-9.]+):([0-9.]+)$/);
    if (m) out.push({ t: Number(m[1]), x: Number(m[2]), y: Number(m[3]) });
  }
  return out;
}

/** 把一段正文按六段式字段切开。 */
function splitSections(body) {
  const sections = {};
  const found = [];
  const re = new RegExp(`^(${SECTIONS.join('|')}):[ \\t]*$`, 'gm');
  let m;
  let last = null;
  while ((m = re.exec(body)) !== null) {
    if (last) sections[last.name] = body.slice(last.end, m.index).trim();
    found.push(m[1]);
    last = { name: m[1], end: m.index + m[0].length };
  }
  if (last) sections[last.name] = body.slice(last.end).trim();
  return { sections, found };
}

/** 收集一组行里的指令，返回 {byName: [{name,arg,line}], lines: [...]}。 */
function collectDirectives(lines) {
  const byName = [];
  for (const line of lines) {
    for (const d of findDirectives(line)) byName.push({ ...d, line });
  }
  return byName;
}

/**
 * 解析整份 md。
 * @param {string} text
 * @returns {{
 *   title: string,
 *   header: {directives: Array, lines: string[]},
 *   blocks: Array,
 *   preamble: string[]
 * }}
 */
export function parseShotMd(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');

  const marks = [];
  lines.forEach((line, i) => {
    const m = line.match(SHOT_MARKER);
    if (m) marks.push({ index: Number(m[1]), line: i });
  });

  const headerLines = marks.length ? lines.slice(0, marks[0].line) : lines;
  const preamble = headerLines.filter((l) => l.startsWith('#')).map((l) => l.replace(/^#\s*/, ''));

  const blocks = [];
  for (let b = 0; b < marks.length; b++) {
    const from = marks[b].line + 1;
    const to = b + 1 < marks.length ? marks[b + 1].line : lines.length;
    const body = lines.slice(from, to);

    const dirLines = [];
    const bodyLines = [];
    let inBody = false;
    for (const line of body) {
      if (!inBody && findDirectives(line).length) {
        dirLines.push(line);
        continue;
      }
      inBody = true;
      bodyLines.push(line);
    }

    const dirs = collectDirectives(dirLines);
    const byName = (n) => dirs.filter((d) => d.name === n);

    const range = byName('range')[0];
    const seg = byName('segment')[0];
    const blocksDirs = {
      range: range ? parseRange(range.arg) : null,
      pictures: byName('pictures')[0]?.arg ?? null,
      sound: byName('sound')[0]?.arg ?? null,
      cont: byName('continue').length > 0,
      segment: seg ? parseSegment(seg.arg) : null,
      faceBlur: byName('face_blur')[0]?.arg ?? null,
      blurPeople: byName('blur_people')[0]?.arg ?? null,
    };

    const { sections, found } = splitSections(bodyLines.join('\n'));

    blocks.push({
      index: marks[b].line >= 0 ? marks[b].index : b + 1,
      line: marks[b].line + 1,
      directives: dirs,
      ...blocksDirs,
      sections,
      sectionOrder: found,
    });
  }

  const title = preamble[0] || '';

  return {
    title,
    header: { directives: collectDirectives(headerLines), lines: headerLines },
    blocks,
    preamble,
  };
}