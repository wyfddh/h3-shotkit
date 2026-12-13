## 这个 PR 做了什么

<!-- 一句话 -->

## 为什么

<!-- 对应哪个 issue，或者节点在什么情况下会读错 -->

## 怎么验证的

- [ ] `node --test "test/*.test.mjs"` 通过
- [ ] 新规则配了测试（破坏 `examples/swap-remake.md` 的某一条，断言 rule id）
- [ ] 允许值写在 `src/spec.mjs` 里，没有硬编码在 `lint.mjs`
- [ ] README 的规则表同步更新了

## 备注

<!-- rule id 改名算破坏性变更，请在这里说明 -->