# Relay · Interpreting Studio

英汉交替传译单人练习平台。学生选择口译方向、主题、难度和时长后生成练习稿件与自然语音，录音由 AI 转写并给出分项评分、逐句依据和下一次练习建议，全程无需教师，也无需自建服务器。

An English–Mandarin consecutive interpreting practice tool. Generate a speech and natural narration from a chosen direction, topic, difficulty and duration, then record your interpretation for AI transcription and graded feedback.

## 在线使用

- 正式地址（Vercel）：https://relay-interpreting-studio.vercel.app/
- 备用地址（ChatGPT Sites）：https://aussy-interpret-studio.aussy0828.chatgpt.site/
- GitHub Pages：https://ossie-w.github.io/relay-interpreting-studio/

生成稿件、自然语音、评分和云端转写使用你自己的 DeepSeek API Key。浏览器直接连接 DeepSeek，输入提交后立即清除，不落盘、不上传。

## 功能

- 练习室：英→中 / 中→英双向，自由选择主题、难度和目标时长，并可直接向 DeepSeek 提出稿件要求
- 自然语音：DeepSeek 语音合成，可选男声 / 女声，支持播放速度、重听和重新生成
- 录音与转写：浏览器录音或上传音频，自动转写可选 DeepSeek 云端或本地 Whisper
- AI 评分：综合等级加准确性 / 完整性 / 词汇分项，逐句对应原文，给出薄弱点、下一次练习建议和双语词库
- 视频长交传：粘贴字幕或文稿，AI 智能断句翻译，上传口译录音后逐句评分，可导出 Word 对照稿
- 数字练习：按三位分组练习 thousand、million、billion、trillion 与中文万、亿的转换
- 训练计划、历史记录、ZIP 备份与迁移、全站中英文切换

## 技术栈

- 静态单页应用，无构建步骤，直接编辑 `dist/` 后刷新即可
- DeepSeek API：文稿生成、语音合成、云端转写、AI 评分
- 本地 Whisper（Transformers.js）作为转写增强 / 轻量选项
- 浏览器原生 getUserMedia 录音，localStorage 保存记录，IndexedDB 保存录音
- Word 导出（docx.js）、备份打包（JSZip）

## 本地运行

```sh
git clone https://github.com/Ossie-w/relay-interpreting-studio.git
cd relay-interpreting-studio
node serve.mjs
```

打开 http://127.0.0.1:4173/ 。网站文件都在 `dist/` 中，改完刷新浏览器即可看到。

## 部署

- Vercel：`npx vercel deploy --prod`
- ChatGPT Sites：项目标识保存在 `.openai/hosting.json`
- GitHub Pages：`gh-pages` 分支包含 `dist/` 静态文件，在仓库 Settings → Pages 选择 `gh-pages` 分支即可

## 项目结构

| 路径 | 说明 |
| --- | --- |
| `dist/index.html`、`dist/style.css`、`dist/warm.css` | 页面结构与样式 |
| `dist/app.js` | 练习流程、训练计划、历史记录、录音控制 |
| `dist/ai.js` | 稿件生成 |
| `dist/assessment*.js` | AI 评分、细节核查与报告 |
| `dist/transcription*.js` | 本地 Whisper 转写 |
| `dist/video*.js`、`dist/learning.js`、`dist/subtitles.js` | 视频长交传 |
| `dist/numbers*.js` | 数字练习 |
| `dist/backup.js` | 备份与迁移 |
| `dist/vendor/` | 第三方库（docx、JSZip、WebLLM） |
| `tests/` | 自动化检查与浏览器冒烟测试 |
| `serve.mjs` | 本地静态服务器 |

## 测试

```sh
node tests/readiness.mjs
node tests/check-i18n-keys.mjs
node --test tests/rubric.test.mjs
```

浏览器测试需要 Playwright 和 Edge，可用 `EDGE_PATH` 与 `PLAYWRIGHT_MODULE` 环境变量指定路径。涉及模型下载的测试需要网络。

## 数据与隐私

- 练习记录、训练计划和历史保存在当前浏览器的 localStorage。
- 录音保存在 IndexedDB，可随备份 ZIP 导出后导入另一浏览器。
- API Key 只保存在当前标签页内存，页面关闭或刷新后清除，不写入存储。
- 只有在选择 DeepSeek 云端转写时，录音才会发送给 DeepSeek，其余分析都在本机完成。

## 详细说明

开发记录、评分规则和已知问题见 `PROJECT_STATE.md`、`DEVELOPMENT_HANDOFF.md` 与 `HISTORY.md`。
