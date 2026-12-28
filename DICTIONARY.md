# Relay 电脑端词典 Beta

从 `stable/pre-dictionary` 分出的 `beta/dictionary` 使用独立预览域名。正式站和测试站的本地数据库互不共享。运行 `node serve.mjs` 后访问 `http://127.0.0.1:4173/#lex`，可用 PORT 环境变量选择端口。

## 第一次使用

在生词本按 D，指向例句中的 mitigate 或「绿色低碳转型」，点星标收藏。按 Esc 关闭。Alt 悬停临时忽略过滤。划选后右键直接收藏，或使用划选工具栏。电脑浏览器可能占用 Ctrl+Shift+K，在偏好中可修改。录音中从生词本入口打开抽屉以保留现场。

第一次使用会载入约 25 MB 压缩词库，浏览器会尝试缓存。索引驻留在专用 Worker。词典管理支持排序、停用、卸载个人词典、重新导入同名词典。预置词库随版本更新。个人文件只在浏览器中解析。表格首两列为词条和对应释义。MDict 支持未加密 v2 原始或 zlib 块，合计文件不超过 300 MB，每个文件正文解压不超过 384 MB。附件需与 MDX 一起选择。只显示纯文本与部分图片、音频，不执行脚本。

## 数据与导出

在词典管理点「完整备份」保存全部收藏、笔记、来源与掌握状态。在新站点的词典管理选择「恢复备份」，相同 ID 保留本地版本。导出面板的 JSON 只包含选中或筛选的记录。历史、AI 缓存、设置及个人词典不在备份内。清除站点数据前先备份。

AI 自动分类需要在偏好中开启，按 5 条或 15 秒合批。额度按浏览器本地自然日统计，未包含 Relay 其他功能的请求。模型调用使用现有标签页密钥。个人词典原始释义默认不参与 AI 汇总。PDF 通过桌面浏览器打印另存，打印横线或方格时启用背景图形。

## 知识库

Obsidian 在偏好填写仓库名。选中一条后在「导出与连接」里发送。系统需注册 obsidian URI，重复发送会追加。批量导出用 Markdown ZIP，解压到仓库根目录。手动单向发送，不会读取外部笔记。

Notion 可直接导入 CSV。启用直连时，请在 Notion 开发者门户创建 OAuth 应用并授予读取和插入内容权限。回调为 `https://<测试域名>/api/notion?op=callback`。仅在 Vercel Preview 环境配置以下变量，重新部署后从同一固定域名访问。

- NOTION_ORIGIN 为不带尾斜杠的 HTTPS 测试站来源。
- NOTION_CLIENT_ID 与 NOTION_CLIENT_SECRET 来自 OAuth 应用。
- NOTION_SESSION_KEY 为独立的至少 32 字符随机密钥。

首次点击发送完成授权，返回后重新选择条目发送，指定父页面以创建数据库。会话使用 24 小时加密 HttpOnly Cookie。重复 ID 跳过，修改 Notion 正文不自动回写。浏览器清除会话或更换域名后需重新连接。纯静态环境只提供文件导出。

## 数据和测试

词库来源见 dist/lex-data/NOTICE.txt。构建脚本 `node tests/build-lex.cjs <工具目录>` 使用工具目录中的 cedict.gz、ec.csv、wordnet-db 3.1.14 和 papaparse 5.7.2。浏览器表格依赖另见 dist/vendor/lex-licenses.txt。

- `node tests/lex-integrations.mjs` 使用合成的压缩 MDX/MDD 和模拟 Notion 服务。
- 设置 PLAYWRIGHT_MODULE 与 EDGE_PATH 后运行 `node tests/dictionary.mjs`。使用本地浏览器和模拟 DeepSeek，不需要付费凭据。SHOTS 可指向已有的截图目录。
- 发布前确认当前分支、文件清单和预览目标。若放弃测试，继续使用现有生产站即可。不要覆盖正式站数据或重置 main。
