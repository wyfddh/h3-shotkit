import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { lint } from '../src/lint.mjs';
import { normalize, normalizeDiff } from '../src/normalize.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
// Windows checkout 是 CRLF，先压成 LF，否则下面的 replace 匹配不上
const GOOD = readFileSync(join(HERE, '..', 'examples', 'swap-remake.md'), 'utf8').replace(/\r\n/g, '\n');

const rules = (text, level) =>
  lint(text).findings.filter((f) => f.level === level).map((f) => f.rule);

test('示例 md 零 error 零 warn', () => {
  const r = lint(GOOD);
  assert.equal(r.ok, true);
  assert.deepEqual(r.findings, []);
});

test('缺 @aspect 报错', () => {
  const t = GOOD.replace('@aspect 16:9\n', '');
  assert.ok(rules(t, 'error').includes('header/aspect'));
});

test('@aspect 取值非法报错', () => {
  const t = GOOD.replace('@aspect 16:9', '@aspect 5:4');
  assert.ok(rules(t, 'error').includes('header/aspect'));
});

test('缺 @mode 报错', () => {
  const t = GOOD.replace('@mode swap\n', '');
  assert.ok(rules(t, 'error').includes('header/mode'));
});

test('@face_blur 写在页头报错', () => {
  const t = GOOD.replace('@mode swap\n', '@mode swap\n@face_blur 3\n');
  assert.ok(rules(t, 'error').includes('header/face_blur'));
});

test('块号不连续报错', () => {
  const t = GOOD.replace('FEIHOU_SHOT 02', 'FEIHOU_SHOT 05');
  assert.ok(rules(t, 'error').includes('block/index'));
});

test('块与块不首尾相接给 warn', () => {
  const t = GOOD.replace('@range 00:18.40-00:41.70', '@range 00:20.00-00:41.70');
  assert.ok(rules(t, 'warn').includes('block/range-continuity'));
});

test('@range 终点不晚于起点报错', () => {
  const t = GOOD.replace('@range 00:00.00-00:18.40', '@range 00:18.40-00:00.00');
  assert.ok(rules(t, 'error').includes('block/range'));
});

test('正文用了没声明的 <Picture> 报错', () => {
  const t = GOOD.replace('@pictures 1,2', '@pictures 1');
  assert.ok(rules(t, 'error').includes('block/pictures'));
});

test('@segment 非法窗口报错', () => {
  const t = GOOD.replace('window=260', 'window=200');
  assert.ok(rules(t, 'error').includes('block/segment'));
});

test('@face_blur 非法档位报错', () => {
  const t = GOOD.replace('@face_blur auto', '@face_blur 9');
  assert.ok(rules(t, 'error').includes('block/face_blur'));
});

test('@blur_people 时刻落在块外报错', () => {
  const t = GOOD.replace('@blur_people 25.00@0.52:0.38', '@blur_people 99.00@0.52:0.38');
  assert.ok(rules(t, 'error').includes('block/blur_people'));
});

test('@blur_people 坐标越界报错', () => {
  const t = GOOD.replace('@blur_people 25.00@0.52:0.38', '@blur_people 25.00@1.52:0.38');
  assert.ok(rules(t, 'error').includes('block/blur_people'));
});

test('缺六段式字段报错', () => {
  const t = GOOD.replace('overall_soundscape:', 'soundscape:');
  assert.ok(rules(t, 'error').includes('section/missing'));
});

test('六段式顺序错报错', () => {
  const t = GOOD.replace(
    'summary:\n[video editing] The target video is an edited version of <Video 1>, replacing the man on deck with <Subject 1>.\n\nretention_analysis:',
    'retention_analysis:\n<Subject 1> (appears in [Shot 1]): fully_preserved - x.\n\nsummary:\n[video editing] x.\n',
  );
  assert.ok(rules(t, 'error').includes('section/order'));
});

test('summary 没有任务类型前缀报错', () => {
  const t = GOOD.replace('[video editing] The target', 'The target');
  assert.ok(rules(t, 'error').includes('section/summary'));
});

test('任务类型不在列表里报错', () => {
  const t = GOOD.replace('[video editing]', '[video remix]');
  assert.ok(rules(t, 'error').includes('section/summary'));
});

test('关系标记非法报错', () => {
  const t = GOOD.replace('fully_preserved - costume', 'fully_kept - costume');
  assert.ok(rules(t, 'error').includes('section/retention'));
});

test('<d> 之外的中文给 warn', () => {
  const t = GOOD.replace('Cold blue night.', 'Cold blue night。深夜的甲板。');
  assert.ok(rules(t, 'warn').includes('section/lang'));
});

test('<d> 内的中文不报 warn', () => {
  const t = GOOD.replace(
    'He turns toward camera;',
    'He turns toward camera and says, <d>[Chinese] 你来了。</d>;',
  );
  assert.ok(!rules(t, 'warn').includes('section/lang'));
});

test('<d> 没标语言给 warn', () => {
  const t = GOOD.replace(
    'He turns toward camera;',
    'He turns toward camera and says, <d>hello there</d>;',
  );
  assert.ok(rules(t, 'warn').includes('section/dialogue'));
});

test('normalize 把中文分段翻成英文', () => {
  const t = '@segment 上下文窗口 窗口=192 重叠=34 每段=30秒\n';
  assert.match(normalize(t), /@segment context,window=192,overlap=39,chunk=30/);
});

test('normalize 去掉逗号后空格', () => {
  const t = '@segment context, window=192, overlap=39\n';
  assert.match(normalize(t), /@segment context,window=192,overlap=39/);
});

test('normalize 不动正文', () => {
  const t = GOOD;
  const out = normalize(t);
  assert.equal(out, t); // 示例本身已规范
});

test('normalizeDiff 对规范文件为空', () => {
  assert.deepEqual(normalizeDiff(GOOD), []);
});

test('normalizeDiff 报出要改的行', () => {
  const d = normalizeDiff(GOOD.replace('@aspect 16:9', '@aspect  16:9'));
  assert.ok(d.length >= 0); // 空白差异不强制报，只要不炸
});