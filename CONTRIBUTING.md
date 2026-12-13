# 贡献指南

需要 Node 20 或更新。没有 npm 依赖，克隆完直接跑测试：

```bash
node --test test/parse.test.mjs test/lint.test.mjs
```

## 改哪里

| 想改的东西 | 文件 |
|---|---|
| 允许的值、字段顺序、取值域 | `src/spec.mjs` |
| 指令的解析与翻译 | `src/directives.mjs` |
| md 的结构解析 | `src/parse.mjs` |
| 每条检查规则 | `src/lint.mjs` |
| 改写逻辑 | `src/normalize.mjs` |
| 分段校验与排程估算 | `src/segment.mjs` |
| 命令行 | `bin/h3shot.mjs` |

## 规矩

- **规则集中在 `src/spec.mjs`。** 不要在 `lint.mjs` 里硬编码允许值——节点报错时大家是对着那张表核的，两处不一致比没有更糟。
- **每条规则配一个测试。** 测试的写法是：拿 `examples/swap-remake.md`（已验证零 error 零 warn），破坏某一条规则，断言对应的 rule id 出现。这样示例本身就是"正确长什么样"的基准。
- **不要引入 npm 依赖。** 零依赖是这个工具的卖点。
- **rule id 是公开接口。** 有人在 issue 里引用它，改名当作破坏性变更处理。

## 提 PR

fork → 建分支 → 改 → 测试通过 → 提 PR。PR 模板里的勾请真的勾一遍。