# 当前项目状态

更新日期：2026-11-30（Asia/Shanghai）。每次开发收尾更新本文件。

## 当前发布结果（覆盖下方旧记录）
- 2026-11-30 本地视觉第一阶段：Studio 首页与全局壳层换成“活力学院风”（奶油底、靛蓝、亮黄、珊瑚、绿，Nunito 圆体、胶囊导航、靛蓝 Hero 波形、轻快动效），其余视图沿用统一令牌。重写 dist/warm.css 并更新 index.html 缓存版本与 theme-color。本地预览 1440/390 无横向溢出，readiness.mjs 通过；browser.mjs 在第 91 行生成流程等待超时，尚未判定与视觉改动相关。仅本地，未提交未发布。
- Sites 已按用户本轮明确要求发布第 42 版，源码 8355dcb8125abf252c2c746b2c140ff4682cc1bb；部署 appgdep_6b0c470241788191b6a17932daacec93 succeeded。网址 https://aussy-interpret-studio.aussy0828.chatgpt.site/ ，公开权限保留；应用文件与 Vercel 同版。Netlify 停用。
- 2026-11-29：Vercel 已发布应用 b631034，正式网址 https://relay-interpreting-studio.vercel.app/ 。部署 dpl_AFGsa2cHh3EnyQVbNh4zmCg1ghzk，状态 READY。
- 匿名 HTTP 检查首页、numbers.js、backup.js 均 200，无登录跳转；本机通过代理检查，不代表大陆所有网络可达。未调用真实 AI。
- 用户明确弃用 Netlify：删除无前端调用的 netlify/functions/video-captions.mjs，移除 README 旧入口及部署指引。未删除 Netlify 账号或托管项目。
- 当前 main；本轮配置及文档同步 GitHub。Sites 仍为 bb7e267，Netlify 未发布。以后仍本地优先，明确发布才部署。

## 最新本地视觉改动
- 2026-12-01：加入 Persona 式可折叠抽屉（76/264px，状态存 relay-drawer-open）、Bento 总览首页（默认 #home）、移动端汉堡抽屉、中英切换（relay-lang）和右侧滑出评分面板。路由加入 home，详情由 dialog 样式改为侧滑面板；新增样式在 dist/warm.css，逻辑在 dist/app.js，壳层在 dist/index.html。验证：1440/900/600/390 无横向溢出，六入口路由正常；readiness.mjs 已同步 #studio 起始页并重新通过。未提交未发布。
## Ink Editorial 视觉重建（本地）
- 2026-12-01：在分支 visual/ink-editorial 上完成 Ink Editorial 重做。令牌改为浅石灰画布、墨色、靛蓝强调；Instrument Serif 标题 + Inter 正文，字体已本地打包到 dist/fonts。侧栏 active 改为细靛蓝斜切条，收起只显示图标；Bento 卡片统一白底发丝线，大卡为墨色；评分详情保持右侧滑出。验证 1440/1024/768/390 无横向溢出，readiness.mjs 通过。仅本地，未提交未发布。
## 游戏机视觉皮肤（本地分支 visual/game-console）
- 2026-12-01：在原功能基础上套用复古掌机皮肤，不改练习逻辑。新增日夜切换（relay-theme）、左下角成长积分（按练习时长累计）、Pixel/VT323 字体；原有中英切换保留并默认英文。验证：home 可见、花园显示、日夜切换生效、1440 无横向溢出，readiness.mjs 通过。回退点：tag backup-before-console 与分支 visual/ink-editorial。未提交未发布。
## 顶部导航调整（分支 visual/game-console）
- 2026-12-01：移除侧边栏，改为顶部导航；去掉总览页，默认进入练习室；日夜与语言切换移到顶栏；修复日期被扫描线覆盖。验证：默认 studio、home 隐藏、抽屉 display none、5 个顶部入口、日期可见，readiness.mjs 通过。未提交未发布。
## Air Studio 清新重建（分支 visual/game-console 后续工作）
- 2026-12-01：整体换为天空蓝/白/珊瑚的 Air Studio 风格，Nunito 标题 + Inter 正文；删除侧栏、总览、种子积分、日夜模式，只保留五个功能与顶部导航、中英切换。验证：默认 Studio、无 drawer/garden、背景 #F3F8FD、5 个顶部入口、readiness.mjs 通过。待发布 Vercel/Sites/GitHub。
## 最新工作约定
- 2026-11-29 最新发布目标：用户指定 Vercel，Netlify 不部署。应用提交 b631034 已成功推送 GitHub main；尚未部署到 Vercel（等待用户 GitHub 注册/官方设备授权）。CLI 68.0.0 已准备。vercel.json 指向 dist、关闭 Git 自动部署；.vercelignore 限制上传范围、.gitignore 排除 .vercel 和环境密钥文件。大陆实际可达性未验证，不保证 vercel.app 域名稳定可达。
- 本地历史页新增 ZIP 导入/导出（backup.js，vendor/jszip.min.js 及许可证）。明确白名单存储项：历史、计划、方向、每日练习、视频草稿；历史关联 IndexedDB 录音随包导出，不含未保存录音及 API Key。重复跳过、冲突另存副本、已有草稿与设置不覆盖，导入后手动刷新。隔离 Chrome 环境验证导出下载、导入、音频字节、密钥字段排除、重复跳过通过；截图 `../backup-preview.png`。250MB 文件/解压限制、10MB 清单限制。未发布未推送；全部应用修改仍本地未提交。
- 数字练习第五轮：答案改为目标语言完整文字读法 textarea，移除单位选择。`number-answer.js` 采用标准读法规范化比较，兼容英文大小写/and/连字符/标点及中文两二/萬億，拒绝纯数字和错误语言；不承诺识别所有非标准表达、不评价发音。`tests/number-answer.mjs` 和 Chrome 答题/390px 布局验证通过，截图 `../numbers-reading.png`。本地预览仍 4180，未发布未推送。
- 数字练习第四轮：按用户示例改为完整三位分组英文读法，不再将整数缩写为小数 million；支持 trillion、3–13 位范围、完整数字/逗号答案、分组和中英文读法反馈。16790、5374784870000、跨零组单元测试通过，Chrome 万亿显示/完整答案/手机宽度检查通过。系统真实朗读待用户试听；仍仅本地，不提交推送发布。
- 数字练习第三轮按用户澄清改为难度：初级一位有效数字、中级三位有效数字、高级到十位、挑战到个位（非零尾数），小数独立加练，范围扩到 3–10 位。异步等待系统声音最多 3 秒，缺少匹配语言时不错误回退。局部缩小选择框为 40px 并成组布局。`tests/number-difficulty.mjs` 通过；Chrome 770px/390px 尺寸检查通过，截图 `../numbers-compact.png`。仅本地未发布未推送。
- 数字练习第二轮：`number-language.js` 将数字转成全英文/全中文朗读文本，显式选择语言匹配的系统声音，缺失声音时提示而非错误回退。新增 4–10 位整数部分范围与整数/小数/混合类型。`node tests/number-language.mjs` 与 Chrome 模拟语音选择、390px 宽度检查通过；真实设备发音仍需试听。仍仅本地、未提交未推送未发布。
- 本地新增 `#numbers` 数字听辨/单位换算练习：双向、范围选择、系统语音/慢速、答案拆解、本轮错题重练。无需 AI Key，系统声音可用性需用户设备验证；不评价口头发音。
- 本地预览 `http://127.0.0.1:4180/#numbers`；Chrome 自动化验证等值单位判题及 390px 宽度无溢出，截图 `../numbers-preview.png`。尚未发布或推送。代码在 dist/numbers.js、app.js、index.html，当前本地修改未提交。
- 每次网站更新先保存本地并启动本地预览，让用户调试；收到明确“发布”指示后才更新公开网站。此约定优先于旧版自动发布说明。
- 本轮仅在本地更新 AGENTS.md、DEVELOPMENT_HANDOFF.md 和本文件；未推送、未发布，未改应用代码，无需应用测试。

## 最新发布状态
- 2026-11-29 用户明确要求发布；Sites 已成功部署 `bb7e267132791b81dca2cbb97f03d7de7c41c51d`。GitHub main 已同步。Netlify 未更新。
- 当前分支 main；本条覆盖下方此前“未发布”的历史状态。发布前 Chrome 模拟测试通过，未进行真实 DeepSeek 质量验证。

## 最新开发进展
- `105d017` 修正视频对话旧提示；文稿、译文、笔记、确认稿与对话自动保存在当前浏览器 `relay-video-draft-v1`，刷新恢复，不存 API Key 或录音文件。
- `node tests/video-conversation.mjs` 通过；`tests/video-draft.mjs` 在 Chrome 使用模拟 AI 响应通过改译更新、刷新恢复和密钥不落盘验证。未测试真实模型质量。
- 当前开发分支 `codex/deepseek-next`；本次未发布 Sites 或 Netlify。发布流程在上传前停止，本地 main 已恢复原提交。公开网站仍为下述 fe2cf85 版本。
- 用户需要明确要求发布才能将此修复上线。刷新只能恢复本版本成功保存过的草稿；无法找回旧版本未保存的内容。录音重评需重选文件或使用历史记录。

## 当前目标
建立 Codex 与 DeepSeek Harness 交替开发流程；继续提高长视频交传评分稳定性及翻译对话体验。

## 分支与版本
- 当前开发分支：`codex/deepseek-next`，远程同名分支。
- 本轮之前的开发提交：`76b8180`（交接文档）。本轮文档提交号通过 `git log -1` 获取，避免自引用。
- 最后确认的网站代码版本：`fe2cf85114123c4e4061ce57f222c2440a5d355e`。
- Sites：已成功发布上述代码。公开网址 https://aussy-interpret-studio.aussy0828.chatgpt.site/
- Netlify：暂停更新，必须等用户明确要求正式发布。
- 本轮仅增加协作说明，不发布网站、不合并 main。

## 本轮完成
- `AGENTS.md`：接手、单写入者、测试、收尾和同步规则。
- `PLATFORM_SWITCH.md`：用户可复制到另一个工具的接手/收尾提示。
- `DEVELOPMENT_HANDOFF.md`：现有架构、功能、隐私及已知技术限制。
- Codex 的 DeepSeek 提供商配置未由本助手修改；是否经其他途径配置须另行核实。

## 验证记录
- 本轮仅文档变更，未运行应用测试。
- 上一轮已通过 `node tests/assessment-recovery.mjs`、`node tests/audit-recovery.mjs`、`node tests/audit-long.mjs`，均为模拟或纯逻辑测试。
- `tests/video-conversation.mjs`：先前模拟测试通过整稿改写、指定段落、失败保留原稿和问答。
- 先前 `tests/score-flow.mjs` 浏览器测试使用模拟 AI 响应，覆盖保存、401、断网、重试、刷新后读取报告。最新恢复逻辑加入后未再运行该浏览器测试。

## 未解决与下一步
1. 用户曾报告评分第一次失败、第二次成功。已增加有界重试和标签页内分段结果复用，但缺少真实长录音验证，不能标记为已彻底解决。
2. 用用户允许的、脱敏的中英长稿测试真实 DeepSeek 输出完整性、证据配对与首次成功率；不擅自使用密钥或上传真实录音。
3. 记录实际错误类型、耗时和失败阶段，再按证据改进。留意每个评分批次仍携带完整转写的性能成本。
4. 对话改译目前是分批完成后统一更新，不是逐 token 流式显示；可另立任务改进。
5. 当前没有账号/跨设备练习数据同步。Git 同步代码，不同步浏览器 localStorage 和 IndexedDB 的练习/录音。

## 未提交与同步
本文件随本轮协作规则一起提交推送。接手时必须重新检查 `git status` 和远程状态，不能把这句话当作实时状态证明。
