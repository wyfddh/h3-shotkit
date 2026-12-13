import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTime, parseRange, parsePictures, parseBlurPeople, parseShotMd } from '../src/parse.mjs';
import { normalizeSegment, parseSegment, formatSegment, findDirectives } from '../src/directives.mjs';
import { checkSegment, estimateRuns, resolveSegment } from '../src/segment.mjs';

test('parseTime 认 MM:SS.xx', () => {
  assert.equal(parseTime('00:41.70'), 41.7);
  assert.equal(parseTime('01:02:03.5'), 3723.5);
});

test('parseTime 认纯秒数', () => {
  assert.equal(parseTime('41.7'), 41.7);
  assert.equal(parseTime('abc'), null);
});

test('parseRange 拆起点终点', () => {
  const r = parseRange('00:00.00-00:18.40');
  assert.equal(r.start, 0);
  assert.equal(r.end, 18.4);
});

test('parseRange 没有连字符时返回 null', () => {
  const r = parseRange('00:18.40');
  assert.equal(r.start, null);
  assert.equal(r.end, null);
});

test('parsePictures 过滤非数字', () => {
  assert.deepEqual(parsePictures('1, 2,x,3'), [1, 2, 3]);
});

test('parseBlurPeople 解析时刻与坐标', () => {
  const p = parseBlurPeople('80.00@0.69:0.31,90.00@0.5:0.4');
  assert.equal(p.length, 2);
  assert.equal(p[0].t, 80);
  assert.equal(p[0].x, 0.69);
});

test('findDirectives 找出所有指令', () => {
  const d = findDirectives('@fps 24 @aspect 16:9');
  assert.deepEqual(d.map((x) => x.name), ['fps', 'aspect']);
});

test('中文 @分段 翻成英文具名写法', () => {
  assert.equal(
    normalizeSegment('上下文窗口 窗口=192 重叠=39 每段=30秒'),
    'context,window=192,overlap=39,chunk=30',
  );
});

test('旧重叠值 34/68/102 翻成 39/73/107', () => {
  assert.equal(normalizeSegment('上下文窗口 窗口=192 重叠=34'), 'context,window=192,overlap=39');
  assert.equal(normalizeSegment('上下文窗口 重叠=68'), 'context,overlap=73');
  assert.equal(normalizeSegment('上下文窗口 重叠=102'), 'context,overlap=107');
});

test('已规范的串只去掉逗号后空格', () => {
  assert.equal(normalizeSegment('context, window=192, overlap=39'), 'context,window=192,overlap=39');
});

test('parseSegment 记下裸参数', () => {
  const s = parseSegment('context,192,window=192');
  assert.deepEqual(s.bare, ['192']);
  assert.equal(s.params.window, '192');
});

test('formatSegment 拼回规范串', () => {
  assert.equal(formatSegment('context', { window: '192', overlap: '39' }), 'context,window=192,overlap=39');
  assert.equal(formatSegment('whole', {}), 'whole');
});

test('checkSegment 放过合法值', () => {
  assert.deepEqual(checkSegment(parseSegment('context,window=192,overlap=39,chunk=30')), []);
  assert.deepEqual(checkSegment(parseSegment('whole')), []);
  assert.deepEqual(checkSegment(parseSegment('chain,length=124,overlap=22')), []);
});

test('checkSegment 抓非法窗口', () => {
  const errs = checkSegment(parseSegment('context,window=200'));
  assert.equal(errs.length, 1);
  assert.match(errs[0], /window=200/);
});

test('checkSegment 抓未知参数与未知模式', () => {
  assert.match(checkSegment(parseSegment('context,foo=1'))[0], /不认识参数/);
  assert.match(checkSegment(parseSegment('spiral'))[0], /未知模式/);
});

test('checkSegment 抓裸数字', () => {
  assert.match(checkSegment(parseSegment('context,192'))[0], /裸参数/);
});

test('resolveSegment 补推荐值', () => {
  const r = resolveSegment(parseSegment('context,window=192'));
  assert.equal(r.window, '192');
  assert.equal(r.overlap, 73);
  assert.equal(r.chunk, 30);
});

test('estimateRuns：整块一次', () => {
  const e = estimateRuns(parseSegment('whole'), 20);
  assert.equal(e.runs, 1);
  assert.equal(e.windows, 1);
});

test('estimateRuns：超过 chunk 就分次', () => {
  const e = estimateRuns(parseSegment('context,window=192,overlap=39,chunk=30'), 75);
  assert.equal(e.runs, 3);
  assert.ok(e.perRunSeconds < 30);
});

test('estimateRuns：chunk=all 不分次', () => {
  const e = estimateRuns(parseSegment('context,window=192,overlap=39,chunk=all'), 75);
  assert.equal(e.runs, 1);
  assert.ok(e.windows > 1);
});

test('estimateRuns：chain 按段数算', () => {
  const e = estimateRuns(parseSegment('chain,length=124,overlap=22'), 20);
  assert.ok(e.runs >= 3);
});

test('parseShotMd 读出页头与块', () => {
  const doc = parseShotMd(
    [
      '# 片名',
      '@fps 24',
      '@aspect 16:9',
      '===== FEIHOU_SHOT 01 =====',
      '@range 00:00.00-00:10.00',
      '@pictures 1',
      'subject_definitions:',
      'x',
    ].join('\n'),
  );
  assert.equal(doc.blocks.length, 1);
  assert.equal(doc.blocks[0].index, 1);
  assert.equal(doc.blocks[0].range.end, 10);
  assert.deepEqual(doc.blocks[0].sectionOrder, ['subject_definitions']);
});

test('parseShotMd 认出 @continue', () => {
  const doc = parseShotMd('===== FEIHOU_SHOT 01 =====\n@continue\n');
  assert.equal(doc.blocks[0].cont, true);
});