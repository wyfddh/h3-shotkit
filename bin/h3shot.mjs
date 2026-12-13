#!/usr/bin/env node
// bin/h3shot.mjs —— 命令行入口
//
//   h3shot lint     <file.md>          核规范，有问题退出码 1
//   h3shot parse    <file.md>          打印结构摘要
//   h3shot normalize <file.md> [--in-place]
//   h3shot estimate <file.md>          估每块的运行次数

import { readFileSync, writeFileSync } from 'node:fs';
import { lint } from '../src/lint.mjs';
import { parseShotMd } from '../src/parse.mjs';
import { parseSegment } from '../src/directives.mjs';
import { normalize, normalizeDiff } from '../src/normalize.mjs';
import { estimateRuns } from '../src/segment.mjs';

const argv = process.argv.slice(2);
const cmd = argv[0];
const file = argv[1];
const inPlace = argv.includes('--in-place');

function fail(msg) {
  console.error('h3shot: ' + msg);
  process.exit(1);
}

function usage() {
  console.log(`h3shot —— MiniMax H3 (Ref2VA) 分镜 md 的校验与规范化

用法:
  h3shot lint      <file.md>            核规范；有 error 时退出码 1
  h3shot parse     <file.md>            打印页头指令与每块摘要
  h3shot normalize <file.md> [--in-place]
                                        把指令改写成规范写法
  h3shot estimate  <file.md>            估每块会跑几次、每次多久

退出码: 0 正常 / 1 用法错误或 lint 有 error`);
}

if (!cmd || cmd === '-h' || cmd === '--help') {
  usage();
  process.exit(cmd ? 0 : 1);
}
if (!file) fail('缺少文件参数');

let text;
try {
  text = readFileSync(file, 'utf8');
} catch (e) {
  fail(`读不到 ${file}: ${e.message}`);
}

if (cmd === 'lint') {
  const { ok, findings } = lint(text);
  const errs = findings.filter((f) => f.level === 'error');
  const warns = findings.filter((f) => f.level === 'warn');
  for (const f of findings) {
    const where = f.line ? `${f.line}` : '-';
    console.log(`${f.level === 'error' ? 'ERROR' : 'warn '} ${where.padStart(4)}  [${f.rule}] ${f.message}`);
  }
  console.log(`\n${errs.length} 个 error，${warns.length} 个 warn`);
  process.exit(ok ? 0 : 1);
}

if (cmd === 'parse') {
  const doc = parseShotMd(text);
  console.log(`标题: ${doc.title || '(无)'}`);
  console.log(`页头指令: ${doc.header.directives.map((d) => '@' + d.name).join(' ') || '(无)'}`);
  console.log(`块数: ${doc.blocks.length}`);
  for (const b of doc.blocks) {
    const r = b.range ? `${b.range.raw}` : '(无 @range)';
    console.log(
      `  ${String(b.index).padStart(2, '0')}  行${b.line}  ${r}  pics=${b.pictures || '-'}  ` +
        `段=${b.segment ? b.segment.mode : '-'}  六段式=${b.sectionOrder.length}/6`,
    );
  }
  process.exit(0);
}

if (cmd === 'normalize') {
  const diff = normalizeDiff(text);
  if (!diff.length) {
    console.log('已经规范，无需改动');
    process.exit(0);
  }
  for (const d of diff) {
    console.log(`行${d.line}\n  - ${d.before}\n  + ${d.after}`);
  }
  if (inPlace) {
    writeFileSync(file, normalize(text));
    console.log(`\n已写回 ${file}`);
  } else {
    console.log(`\n${diff.length} 行可改。加 --in-place 写回。`);
  }
  process.exit(0);
}

if (cmd === 'estimate') {
  const doc = parseShotMd(text);
  const hd = doc.header.directives.find((d) => d.name === 'segment');
  const fps = Number(doc.header.directives.find((d) => d.name === 'fps')?.arg) || 24;
  let total = 0;
  for (const b of doc.blocks) {
    const seg = b.segment || (hd ? parseSegment(hd.arg) : null);
    const dur = b.range && b.range.start != null && b.range.end != null ? b.range.end - b.range.start : 0;
    const e = estimateRuns(seg, dur, fps);
    total += e.runs;
    console.log(`块 ${String(b.index).padStart(2, '0')}  ${dur.toFixed(1)}s  ${e.note}`);
  }
  console.log(`\n合计 ${total} 次运行`);
  process.exit(0);
}

fail(`未知命令 "${cmd}"`);