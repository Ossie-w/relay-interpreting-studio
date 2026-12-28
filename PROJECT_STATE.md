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

## 2026-12-10 自然语音断句与速度（本地）
- 当前 main，基于 82efaae。修改 dist/prosody.js：每次合成保留完整句子，不再拆分从句；句间 0.32 秒、段间 0.54 秒，不按目标时长单独伸缩停顿。最终整段时长适配仍保留。
- dist/app.js 增加 0.95×；dist/timed-narration.js 升级缓存命名，避免继续复用旧断句音频。
- DeepSeek 官方 TTS 接口没有 instructions/speed 参数，未发送未支持的字段，也未将指令混入朗读正文。模型内部语速波动仍待真实试听验证。
- Node 模拟 PCM 验证通过：英文缩写、中英文完整句、文本保留、句段停顿和 WAV 长度。readiness 浏览器测试受本地 Playwright 包读取权限限制未运行成功；未调用真实 API。
- 上述三个应用文件与本文件未提交，未推送、未发布。本地预览 http://127.0.0.1:4173/ 。下一步刷新并重新生成自然语音，试听句尾与节奏。

## 2026-12-10 连续语速滑块（本地）
- app.js/warm.css 将播放速度换成 0.5–2× 滑块，步进 0.01；input 即时变速、倍速读数、1× 重置及原生播放器 ratechange 同步。手机标签独占一行。
- Chrome readiness 通过；内置音频验证 1.07×、重置、原生 1.25× 同步通过；1440/390 无横向溢出并截图。未调用真实 API。技能引擎因缓存权限不可用，采用已安装 Chrome/Playwright 检查。
- main 基于 82efaae；本轮 app.js、warm.css、本文与上一轮语音改动仍未提交、未发布。预览 http://127.0.0.1:4173/ ，刷新即可拖动调速，无需重新合成。

## 2026-12-10 词汇、历史与视频语义分段（本地）
- 评分提示明确词汇库选择短词/搭配及主题拓展，不输出整句翻译。历史评分报告提供更新词汇按钮，可重新生成并保存已有报告词库。
- 删除历史页准备示例卡片。更新 readiness 检查为验证该卡片不再存在。
- 普通文稿翻译允许 DeepSeek 合并连续输入片段为语义段落；忽略原文空行作为强制边界。对话中分段/断句请求走重新分组路径；验证全部输入覆盖，原子替换 pairs/source/ideas/reference 并重绘；旧评分关联失效。
- 视频词汇存入草稿并恢复；Word 新增扩展词汇选项，支持单独导出或随文稿导出，未生成时给出提示。
- 测试：semantic-paragraphs、video-conversation、subtitles、Chrome readiness 通过；浏览器模拟分组、词汇草稿恢复、词汇单独 DOCX 下载及 1440/390 截图通过。真实 API 输出质量未验证。
- main 基于 82efaae；所有本轮与之前语音/滑块改动未提交未推送未发布。预览仍 http://127.0.0.1:4173/ 。现有文稿需重新点智能断句并翻译，或在对话发送重新分段请求。

## 2026-12-10 对照稿局部刷新与阅读排版
- 文稿上方新增“刷新对照稿”：重新渲染当前内存中的最新成功结果，不刷新页面、不调用 API、不覆盖笔记；AI 处理中禁用，完成后自动更新并显示状态。
- 原文/译文双语表头与内容列对齐；清除列表缩进。对话记录问题 15px/600、回答 14px/400，增加行距和记录分隔，状态文字 13px。
- Chrome 测试通过：局部刷新恢复被改动的显示、页面变量及笔记保留、中文表头、1440/390 无横向溢出；截图已查看。未调用真实 API。
- main 基于 82efaae；本轮 index.html/app.js/video.js/warm.css/本文与既有改动未提交未发布。用户首次刷新加载新控件，后续使用局部刷新即可。

## 2026-12-10 v5 评分评级、自评难度与实际原文结构编辑
- 阅读用户 D:/relay_ai_scoring_rating_manual_v5_bilingual.md；审阅补充保存在 SCORING_V5_REVIEW.md，原文件未修改。新版 rubric relay-level-5，修订号 v5-calibrated-20261210。
- 新 scoring-v5.js：全局长度权重、sqrt 尝试比例门控、40/25/15内容分、最多±2表达难度调节、A/B/C/D阈值与覆盖门槛。新报告同时显示数值、等级、自评难度、基础内容分和调节；无录音仅显示内容/80及内容等级。旧报告不重算。
- Studio、Video、历史待评重试均要求五档自评难度；保存到记录/草稿并纳入重试缓存标识。难度只微调准确但略生硬的表达，不豁免事实错误。
- 主审增加ASR容错、受控错误标签、数字/否定封顶、词库软恢复；扩展盲审范围及accuracyIds验证；证据归一化匹配仍返回实际原文片段；多批全局汇总和综合反馈。保留完整转写对齐，滑动窗口未实现；声学分仅长停顿估计，未声称完整口语质量测量。
- 对话新增结构编辑：标题/换行/分开等要求返回真实 source+translation 行。验证原文字符顺序与覆盖（只允许空白变动），失败或无实际修改不声称成功。重绘两列、保存草稿，失效旧评分，CSS保留换行。
- 验证通过：scoring-v5、v5-integration、semantic-paragraphs、video-conversation、audit-recovery、audit-long、assessment-recovery、Chrome readiness；模拟浏览器验证五档必选、标题拆行、评分评级、难度持久化、Studio必选提示与手机截图。没有真实API/录音质量测试。
- main 基于82efaae；本轮及之前本地改动未提交未推送未发布。下一步用户刷新预览，重新发送分行要求/选择难度评分。人工校准见审阅补充。

## 2026-12-10 评分短句对照
- 新 assessment-units.js 将评分与练习文稿分段解耦：视频和Studio均按句子生成评分单元；较长句子优先在自然分句标点拆开，不按固定字数截断、避免拆开数字千分位。原练习双语段落保留。
- 评分请求要求最短完整对应转写；报告增加原文/对应转写标签、未译出/部分缺失标记，超过240字符的旧/回退片段可展开全文。已有历史报告不伪造新的单句分数，需重新评分获取细粒度结果。
- 新评分修订号 v5-short-units-20261210。保存 paragraphIndex，把细分评分证据汇回原文段落后导出Word，保留旧报告回退。参考译文上下文按包含当前单元的原段落传入。
- 测试通过：assessment-units（中英切句、长句、文本保留、导出关联及旧报告兼容）、scoring-v5、v5-integration、audit-recovery；Chrome检查遗漏标记、完整片段展开、1440/390布局与截图。没有真实API评分质量验证。
- main 基于82efaae；本轮及以前改动均本地未提交未发布。用户刷新后新评分使用短句对照；现有报告只改变展示折叠。

## 2026-12-10 评语配色与 Word 失误定位
- 网页评分评语加独立 class、深紫文字、浅紫背景及“评语/Feedback”标签，原文与转写保持原样。
- Word 中所有学习者转写（分段对照及全文）使用6B3FA0紫色，参考译文保持原色。新增默认勾选的“AI加粗评分失误”选项，明确使用DeepSeek且需已有匹配评分；可取消仅导出配色。
- 新export-highlights.js按已有评分分批定位精确原文/转写子串，验证编号、原文存在性及遗漏不得产生转写标记；只加粗定位词句，不输出错误类型/评语。纯遗漏标在原文。以证据上下文定位重复词，未匹配不强标。
- 成功标记缓存到该评分报告；草稿恢复时只恢复id、source、pairs、transcript匹配的已保存评分供导出。导出处理中锁定改稿与评分，失败可关闭标记重试。
- tests/export-highlights.mjs通过；Chrome模拟DeepSeek定位、已有报告恢复、DOCX下载与XML颜色/加粗/无错误说明检查通过。用隐藏Word实例转PDF并查看全部1页测试文档；网页1440/390截图已查看。未调用真实API，真实定位质量待用户验证。
- main基于82efaae；本轮及此前修改均未提交未发布。刷新本地页面后重新导出即可。

## 2026-12-10 复选框同行与详细评语
- 导出失误标记label改为checkbox+翻译span的flex行，复选框固定尺寸并与第一行文字对齐；手机长文自然换行，点击文字可切换选中。
- 主审与复核均要求有错误时通常3–5句，覆盖保留信息、逐项遗漏/偏差/表达问题、对含义与扣分的影响及自然修正版。正确单元1–2句具体说明，不凑字数制造问题。
- 已有初评问题分析不再被复核覆盖，追加“复核补充”；初评原判全对但复核发现问题时使用复核最终说明，避免保留相互矛盾的满分表述。段落换行可见。
- assessmentRevision更新v5-short-units-detailed-20261210以隔离旧重试缓存。历史报告文字不自动改变，需重新评分。
- detailed-feedback、v5-integration、audit-recovery通过；Chrome验证1440/390复选框文字对齐及点击切换，已查看手机截图。未调用真实AI，评语实际详尽度待用户重评验证。
- main基于82efaae；所有修改仍本地未提交未发布。

## 2026-12-10 评语跟随界面语言
- 新feedback-language.js在评分完成后将既有评语翻译为en/zh两个版本（综合优缺点、建议、声学不可用说明、全部逐项评语），不重新评分，不改原文、证据或示范译法。逐批验证编号和字段，全部成功后原子保存。
- assessment-report按relay-lang显示对应版本；Video和历史详情监听relay-language-change即时重绘。旧报告首次打开补生成双语版本并存入历史，失败保留原评语并提供重试；新评分的本地化失败不丢弃有效评分。
- 缓存指纹绑定原评语内容；切换语言/刷新复用缓存，内容变更后重新生成。新版评分修订号v5-short-units-bilingual-20261210。
- feedback-language单测验证缓存、原文证据/分数不变、失败原子性；detailed-feedback和v5-integration通过。Chrome模拟旧报告翻译、Video中英即时切换、历史中英显示和刷新持久化通过，来回切换总计只调用一次模拟API。未调用真实DeepSeek。
- main基于82efaae；所有本地改动仍未提交未发布。用户刷新后旧报告首次准备双语版本可能要求API Key，此后直接切换。

## 2026-12-10 中文评语仍显示英文的修复
- 已确认实现缺陷：缺少有效双语缓存时renderAssessment回退原英文reason；缓存仅检查条数，zh字段误含英文也被视为有效。
- 新增解释文字语言启发式校验（排除明确引号内的原文/译法），检查逐项评语及综合文字；错误语言缓存失效。渲染不再将原英文作为中文评语，未完成位置显示明确中文等待/重试提示，数据仍保留。
- 翻译批次6降为3，完成批次逐批缓存并触发可见报告刷新；后续批次失败不丢失已完成结果，重试跳过完整批次。进度事件只处理实际已保存的报告，避免评分中的临时对象写入历史。
- 更新入口资源版本。feedback-language、feedback-language-regression通过；Chrome复现错误zh缓存与服务误返英文，验证拒绝错误语言、失败不回退英文、重试中文、双向切换与刷新缓存（共两次模拟请求）。未调用真实API；语言识别为启发式，保留引用原语言。
- main基于82efaae，所有改动本地未提交未发布。用户刷新一次加载修复，旧错误缓存会重新生成，失败时顶部有明确重试按钮。

## 2026-12-11 翻译状态与表现概览
- 原先整个双语报告以一个完成状态显示，逐项评语已可切换但概览/建议或另一语言缺项时仍显示泛化重试。新增feedbackMissing/feedbackFailureMessage，明确列出语言、概览/建议及缺失条数；完整后无提示，过期异步回调不改当前界面。
- 保存失败从翻译失败中分离，显示存储提示而非要求重译；已有译文仍可用。完整性检查逐条索引，修复稀疏缓存/多余条目判定不一致。
- 新评分提示要求strength 1–2句、weakness 2–3句最多两个优先问题，建议只给一个可执行练习，不重复逐项细节。
- 表现概览分为“做得好的地方/优先改进”，旧长文字按句子/阅读长度分段，默认只展开第一段，其余可展开完整概览，不删除原记录。逐项详细评语保留。
- feedback-status-summary、feedback-language回归通过。Chrome模拟仅英文概览缺失、失败后准确提示及重试成功清除通过；1440/390截图已查看，展开多段验证通过。未调用真实API。
- main基于82efaae，所有改动仍本地未提交未发布；刷新即可应用概览排版与状态修正，新生成摘要更简短。

## 2026-12-11 评语恢复重构与右键删除
- 上一版要求双语+概览+多条评语整批都通过，失败导致好结果也不提交；过度依赖二语全部完成。改为当前界面语言优先，字段级结果独立保存，失败批次拆成单字段补译，重试只发缺失项。已有原评语符合当前语言时直接复用并显示。另一语言在切换时按需生成。
- Promise先注册再开始任务，避免同步缓存/进度事件触发递归重入。未声称真实DeepSeek故障已复现；本轮没有读取用户密钥或发送真实报告。
- 历史记录右键菜单“删除这条记录”，支持Esc/外部点击关闭及删除后撤销。只删除所选历史条目；关联录音暂保留以支持撤销。墓碑ID阻止未完成的翻译后台任务复活记录；活动练习分配新ID，后续仍可重新评分保存。
- 测试：feedback-recovery-v2模拟18条长报告中单条失败，其他全部保留，重试仅请求该条；feedback-language及feedback-status-summary通过。Chrome模拟旧中文评语恢复、无重试循环、右键删除一条/其他不变/撤销/刷新持久化通过，无页面错误。
- 入口缓存版本20261211feedbackrecovery。main基于82efaae，全部修改未提交未发布。用户刷新后再次打开报告触发当前语言补译。

## 2026-12-11 实时评语状态与教师式反馈
- feedbackProgress按当前语言的3项概览/建议+逐项评语计算真实完成数；报告中只有一个带aria-live的状态节点，翻译进度事件重绘它，全部完成明确显示“中文评语已就绪/English feedback ready”。存储异常不阻断界面状态重绘。
- teacher-feedback.js统一主审和跨批综合的教师式反馈要求：直接对学生说你/you，优点2–3句含具体例子及有效原因；优先问题3–4句最多两个问题，说明语义/听众影响；练习2–3句给步骤与可检查目标。整体约250–400汉字或140–200英文词，仅作弹性指导，不为凑字数编造问题。
- 评分修订号v5-short-units-teacher-20261211隔离旧缓存。已有评语不重写，新的教师式内容需重新评分；旧报告状态立即适用。
- feedback-progress、feedback-recovery-v2、v5-integration通过。Chrome模拟0/4→3/4→已就绪、单一状态节点及刷新持久化通过。未调用真实API，不保证模型字数或教学质量已实测。
- main基于82efaae；所有修改仍本地未提交未发布。

## 2026-12-11 教师评语展开与逐项参考译文
- 评语改用第三人称“学习者/the learner”；旧中文评语显示时转换称呼并保留双引号内的原文及示例。概览默认完整分段显示，不再折叠；教师提示扩充为优点3–4句、重点问题4–6句、练习2–3句，弹性目标400–600汉字，要求例证、意义影响和可检查的练习目标，不凑字数。
- 逐项依据旁增加“查看参考译文”复选框，默认关闭；勾选后每条转写上方显示本单元译文，状态保存在该报告。新评分要求每行reference；旧报告按需分批补译，校验ID对应，保留部分成功结果，重试只请求缺失项。参考译文独立于界面语言，始终是目标口译语言。
- 新文件dist/assessment-references.js、tests/assessment-references.mjs；改动assessment-report/assessment/teacher-feedback/feedback-language/app/video/warm.css/index及summary测试。入口版本20261211references，评分缓存版本v5-short-units-reference-20261211。
- 测试：node tests/assessment-references.mjs、feedback-status-summary.mjs、feedback-progress.mjs、v5-integration.mjs、detailed-feedback.mjs、feedback-recovery-v2.mjs均通过。Chrome模拟参考译文开关、重新渲染保留选择、旧中文称呼转换、1280/390宽度检查通过；移动截图已检查。未调用真实DeepSeek，提示的教学质量仍需用户重新评分验证。
- main基于82efaae，所有修改仍本地未提交未发布。刷新应用新界面；新内容要求需重新评分，旧记录参考译文可直接勾选补齐。

## 2026-12-11 Word 失误标注定位恢复
- 用户截图显示引用位置不匹配导致整份Word无法导出。代码确认此前对任一非精确substring直接抛错；未读取真实用户文稿或声称复现其具体模型回复。
- export-highlights改为保守格式归一化定位：空白、NFKC全半角和弯引号映射回原始字符范围；不模糊匹配词义、不修补文本，重复不明确位置不标。有效位置独立保留，失败行单独自动重试一次。
- 仍未确认的定位不阻止下载：生成含可靠加粗标注的Word并显示中文/英文部分完成提示；下一次下载只请求失败行。exportLocationCache由原文/转写/分数/评语键绑定，改变报告后不会复用陈旧定位。未完成结果不写入最终exportMarks缓存。
- tests/export-highlights.mjs覆盖格式差异、虚构引用拒绝、单行重试、部分保留及恢复；通过。Chrome模拟真实导出按钮：一条可靠、一条虚构定位，首次实际下载并提示1条未完整定位；第二次只请求失败行并成功下载。DOCX XML检查ten/garden实际文字加粗、紫色转写、无虚构文字通过。真实DeepSeek质量未测试。
- 入口版本20261211exportfix。main基于82efaae，修改在本地未提交未发布。用户刷新后可保持勾选AI标注直接再次下载。

## 2026-12-11 发布准备（用户已授权 GitHub 与 Vercel）
- 发布范围：本轮评分评级、双语评语恢复、逐项参考译文、Word标注容错、语速与历史交互等全部已调试改动。README更新正式入口及版本说明；Sites不再更新，不删除旧站。
- 发布前16组相关Node测试和Chrome readiness冒烟测试通过；模拟Word实际下载及渲染检查已通过。未调用真实DeepSeek。
- Vercel现有项目relay-interpreting-studio，输出dist，Git自动部署关闭；本次显式授权手动正式发布。GitHub仓库可见性保留public，用户仅询问private可行性。
- 基线main/82efaae，发布结果待完成后追加。GitHub连接器只有读权限，使用本机Git凭据；首次fetch网络重置，正在重试。

## 2026-12-11 发布结果与课程提交
- GitHub main最终功能提交df0689b已推送。Vercel生产部署dpl_5voVmrEnQZkD95cuGiahuKsfPoJP为READY；正式域名https://relay-interpreting-studio.vercel.app/经未登录Chrome验证HTTP200、页面正常及20261211exportfix版本标识。
- 老师邮件明确要求GitHub Pages链接，已将同一dist树快进发布至已有gh-pages分支，提交d1836a033514ef995e28dbf2a9199e4fabaddffc。Pages站点HTTP200，发布刷新仍在验证。
- https://cutra-trans-tech.vercel.app/submit 要求10位学号登录并选择英文名；截止2026-12-11 23:59:59香港时间。未代用户登录或提交。用户明确选择自行邀请snowlet和nova-abbott，未发送任何邀请。
- 仓库保持public；考虑老师克隆与GitHub Pages免费公开托管，建议评分完成后再考虑private。Sites不再更新，未删除旧站。
- 首次Git提交因缺少作者信息失败，后以本次GitHub用户名及隐私noreply地址完成，未修改全局设置。Git直连及Vercel首次上传网络失败，经本机代理重试成功。
- 最终验证：GitHub Pages https://ossie-w.github.io/relay-interpreting-studio/ 返回HTTP200并包含20261211exportfix，已更新完成；Vercel同样为最新版本。README保留Vercel正式入口并列出课程作业GitHub Pages入口。

## 2026-12-11 近期记录分析可靠性修复（发布后本地修改）
- 用户报告Chrome分析近期记录连续失败三次。检查发现旧setupInsights为单次请求，未限制输入长度、无超时/重试、无结果缓存；未获取真实失败响应，因此不认定其三次故障具体原因。
- recent-insights.js：按日期选择最近6次有效评分，限制摘要及逐项评语长度，发送自评难度；提示区分重复评分与真实进步，输出短段落。网络/格式故障最多重试2次，认证、余额、取消不重试。
- learning.js：每次请求90秒上限（开始于密钥确认之后），明确进度与分类错误；已有结果不被重试过程覆盖；同一输入/语言共享进行中的任务，成功结果按输入与语言键缓存，刷新可恢复。存储失败不伪装成分析失败。
- node tests/recent-insights.mjs、tests/v5-integration.mjs、tests/feedback-recovery-v2.mjs通过。Chrome模拟503→空feedback→成功，验证三次请求、按钮恢复、刷新缓存且不重新请求通过。未使用真实密钥、真实记录或真实DeepSeek请求。
- 当前main基线94bccb9；本次修改未提交未部署，线上仍是此前已发布版本。入口版本20261211insights。用户可先刷新localhost检查。

## 2026-12-11 近期记录修复发布
- 用户明确授权同步GitHub、Vercel和GitHub Pages。发布前确认main与origin/main一致，相关三组Node测试及Chrome连续失败恢复/刷新缓存模拟测试通过。
- 发布入口版本20261211insights，包含recent-insights.js及其回归测试；未使用真实用户数据或真实DeepSeek请求。发布结果验证后追加。
- 发布完成：main功能提交dbdf0ca8ca85a9544c30d143132214156b322970；gh-pages为cf0c191fff7758aa2c2f325a639adc27566b6976。Vercel生产部署dpl_8nTzSjgZQRCh5MF6goHBKfBMDbLF状态READY，正式域名保持不变。
- 未登录Chrome验证Vercel和GitHub Pages均HTTP200，历史记录页面正常加载，入口含20261211insights；learning.js/recent-insights.js下载后统一CRLF/LF计算SHA256均与发布代码一致。无真实DeepSeek调用。老师继续使用原有链接即可。

## 2026-12-29 电脑端词典预览
- beta/dictionary 独立 worktree，稳定标签 stable/pre-dictionary 固定在 5b374fa，main / gh-pages / 正式 Vercel 均未更新。
- 功能提交 6855425。预览 https://relay-interpreting-studio-8qnfxk8ug-ossie-w.vercel.app/#lex，dpl_aucwq6s9PZkmUrWrqxtAFE4UfuHi 为 READY，保留 Vercel 登录保护。验证工具新增的自动化访问凭据已撤销并复核。使用、数据备份及集成配置见 DICTIONARY.md。
- 本地 Chrome tests/dictionary.mjs、readiness.mjs 通过。Node tests/lex-integrations.mjs、assessment-references.mjs、video-conversation.mjs 通过。合成 MDX/MDD、模拟 DeepSeek 与 Notion。未调用真实付费模型或用户笔记应用。英汉单索引预热后 100 次查询 P95 约 0.2 ms，不含加载、悬停和绘制。
- tests/video-draft.mjs:6、tests/browser.mjs:45 在基线和测试分支都超时。下一步检查旧语言断言与 examplesDir 选择器。实际商业词库、打印样式及外部账号待联调。提交本记录后无计划外文件。
