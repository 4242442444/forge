# Web 组合与证据

展示项目在 `job.json` 声明相对文件，细节修复与旧项目可继续不声明。

- `webResearch`：网页研究板，先用 `web-research <root> [board.json]` 核验。抓取前需通过研究板结构检查；最终 `check` 另核对入选资产路径、来源与权利链接。脚本不代替实际查源。
- `compositionManifest` 与可选 `compositionPreferences`：用 `composition-plan <root> <manifest.json> [preferences.json]` 编译。记录基础素材路径、哈希、许可和来源；用户只能调整指定的光影、材质、曲线、注解等层，不改原始素材。支持 web/game3d，检查器会核对来源清单和工程路线；输出是组合配方，不会自动渲染。
- `webHero`：带 H1/CTA ID 的 `image-led` 或 `typography-led` 对象；前者需要可见的真实图、正确缩放、资产路径、最小源宽、最大字节数与像素比，后者要解释纯排版为什么适合题目。实际浏览器抓取保存证据，不以单张截图主观猜源。
- `webCreative`：结构不同的方向、真实参考、首个有效操作；如声明招牌动作，主操作与可访问回退要绑定不同的运行证据。形态必要时可实际验证 SVG 曲线，不把 CSS 圆角当作创意。此门槛查证动作结果和可见状态，不衡量审美、流畅度或原创性。

机械检查通过后把真实运行画面交给没参与制作的评审者。未看源或未完成独立评审时标记未验证。
