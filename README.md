# 铸景 VisualForge · Web 核心源码

VisualForge 是一套帮助 AI 做网页与游戏美术的工作流。这个仓库先公开 **0.6.0 开发预览的 Web 核心**：记录调研和素材来源、比较不同构图、组合视觉层，并为首屏和可操作的页面结果定义检查。

## 快速试用

需要 Node.js 22 或更新版本。不安装依赖，运行：

```sh
node --test tests/web-core.test.mjs
```

测试中的构图对象演示同一底图如何在原图与增强之间切换；无需图片即可验证构图计划。需要接到自己的网站或 Skill 时，从下列模块按需导入：

| 模块 | 用途 |
|---|---|
| `web-research.mjs` | 检查候选来源、观察证据和授权记录 |
| `web-creative.mjs` | 验证不同构图方向和交互证明 |
| `composition.mjs` | 计算分层构图方案与增强强度，保留原始底图 |
| `web-hero.mjs` | 检查首屏视觉的来源和浏览器观察结果 |

源码在 [Web 脚本目录](plugins/visualforge/skills/visualforge-studio/scripts/)；可参照[设计流程](plugins/visualforge/skills/visualforge-studio/references/web-production-gates.md)和[调研检查](plugins/visualforge/skills/visualforge-studio/references/web-research-gate.md)。

## 发布范围

这是可独立运行测试的源码子集，**不是 0.6.0 全量可安装插件**。未上传本机配置、日志、完整离线资源库、第三方图片、字体或 3D 模型。调研参考链接不授予素材再分发权限。公开源码保留原项目的 [MIT 许可证](LICENSE.txt)。自动检查验证记录与约束，不替代人工审美或版权判断。
