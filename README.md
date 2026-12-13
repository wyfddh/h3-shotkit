# h3-shotkit

给 MiniMax H3（Ref2VA）的**分镜 md** 做校验和规范化。零依赖 CLI，只用 Node 内置模块。

分镜 md 是「FeiHou Easy H3 分镜提示词」节点读的文件：页头放全片指令，之后每块 `===== FEIHOU_SHOT nn =====` 放一个时间段加一份六段式提示词。格式规则不少——`@aspect` 只能是八种画幅、`@segment` 的窗口必须是 5+17N、`@blur_people` 的时刻必须落在本块 `@range` 里、六段式字段必须按固定顺序各出现一次——写错了节点要么报错，要么安静地按默认值跑，你事后才发现。

h3-shotkit 把这些规则变成一条命令。

## 装

需要 Node 20 或更新。没有 npm 依赖。

```bash
git clone https://github.com/wyfddh/h3-shotkit.git
cd h3-shotkit
node bin/h3shot.mjs --help
```

当全局命令用：

```bash
npm link
h3shot --help
```

## 用

### 核规范

```bash
h3shot lint 分镜.md
```

逐条打印，`ERROR` 是节点会报错或读不到的，`warn` 是能跑但大概率不是你想要的。有 error 时退出码 1，可以直接挂进 pre-commit 或 CI。

每条规则都有一个 id（`header/aspect`、`block/segment`、`section/order`……），提 issue 时引用它就行。

### 看结构

```bash
h3shot parse 分镜.md
```

打印标题、页头指令、每块的块号、`@range`、`@pictures`、分段模式和六段式完成度。

### 规范化

```bash
h3shot normalize 分镜.md            # 只看会改什么
h3shot normalize 分镜.md --in-place # 写回
```

只动指令行，正文一个字不改。典型用途是把旧的中文写法翻成英文具名写法：

```
@segment 上下文窗口 窗口=192 重叠=34 每段=30秒
→ @segment context,window=192,overlap=39,chunk=30
```

旧的重叠值 34 / 68 / 102 会被翻成等价的 39 / 73 / 107。

### 估运行次数

```bash
h3shot estimate 分镜.md
```

按 `@segment` 和每块时长算出会跑几次、每次多久、共几个窗口。显存不够时先看这个。

## 它检查什么

**页头**

| 规则 | 说明 |
|---|---|
| `header/aspect` | 必须有，且是 `1:1 / 2:3 / 3:2 / 3:4 / 4:3 / 9:16 / 16:9 / 21:9` 之一 |
| `header/mode` | 必须有，且是 `swap` 或 `auto`；不写节点显示「关闭，不模糊」 |
| `header/fps` | 建议显式写 `@fps 24` |
| `header/face_blur` | `@face_blur` 只能写在块里，写在页头不生效 |
| `header/segment` | 取值域见下 |

**块**

| 规则 | 说明 |
|---|---|
| `block/index` | 块号从 01 连续递增 |
| `block/range` | 必须有，终点晚于起点；与上一块首尾相接（不接给 warn） |
| `block/pictures` | 正文里出现的每个 `<Picture N>` 都必须在 `@pictures` 里 |
| `block/sound` | 只能是 `source` 或 `none` |
| `block/segment` | 取值域见下 |
| `block/face_blur` | 只能是 `off / auto / 1-5` |
| `block/blur_people` | 坐标在 0-1 之间，时刻落在本块 `@range` 内 |

**六段式**

| 规则 | 说明 |
|---|---|
| `section/missing` | 六个字段各出现一次 |
| `section/order` | 顺序必须是 `subject_definitions → summary → retention_analysis → detailed_description → overall_soundscape → non_diegetic_music` |
| `section/summary` | 以 `[任务类型]` 开头，类型在允许列表里 |
| `section/retention` | 关系标记按标签类型取自合法集合 |
| `section/lang` | `<d>` 之外不该有中文（warn） |
| `section/dialogue` | `<d>` 应以 `[语言]` 开头（warn） |

**`@segment` 取值域**

- `context`：`window` 是 5+17N 且落在 124–362；`overlap` 是 5+17n（22/39/56/73/90/107，另认旧值 34/68/102）；`chunk` 只能 20/30/45/60 或 `all`；`fade` 可选 6/12/18/24 或 `all`
- `chain`：`length` 是 5+17N 且落在 39–497；`overlap` 只能 5/22/39
- `whole`：整块一次，无参数

没写的字段节点会用推荐值（context 345/73/30，chain 124/22），h3-shotkit 不报错，只在 `estimate` 里按推荐值算。

## 作为库使用

```js
import { lint } from './src/lint.mjs';
import { parseShotMd } from './src/parse.mjs';
import { normalize } from './src/normalize.mjs';
import { estimateRuns } from './src/segment.mjs';

const { ok, findings } = lint(mdText);
if (!ok) console.table(findings);
```

`parseShotMd` 返回结构化对象（页头指令、每块的指令与六段式正文），`estimateRuns(seg, duration, fps)` 单独可用。

## 开发

```bash
node --test test/parse.test.mjs test/lint.test.mjs
```

49 个测试，覆盖时间解析、指令翻译、分段取值域、排程估算，以及对着 `examples/swap-remake.md` 逐条破坏规则验证 lint。CI 在 Ubuntu / Windows / macOS 上跑 Node 20、22、24。

## 许可

MIT，见 [LICENSE](LICENSE)。