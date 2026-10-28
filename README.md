# 星迹 · StarTrace

记录自己的经历，按年份回看，用星图呈现整体轨迹，并通过附有原文依据的 AI 洞察理解变化。

## 当前主要流程

- 填写出生年份和城市即可进入地图；时代背景与个人经历分开标记。
- 默认时间线，支持全文搜索、年份/来源筛选、星图和星系视图。
- 先保存原文草稿，再选择手动填写或 AI 整理；AI 结果需确认。
- 编辑标题、内容、年份/日期、城市、人物、来源、情绪及重要度；删除、合并可撤销。
- 游客在本机保存；登录后跨设备同步，合并冲突需明确处理。
- 分享仅包含预览选定的记录，生成固定快照，可撤销链接。
- 星图/星系默认满画布，使用悬浮导航；支持个性三维星球、人物卫星、时间轨道、逐星点亮环游和拾光重访。
- 主动开启约 15 秒人生回放，可暂停、拖动和重播；大量记忆按阶段展示代表星球，点开可查看完整记录。
- 星球详情可寻找同年同城的公开时空信号；发布需要明确同意，可修改或撤回。
- 设置中可手动播放「星际漂浮」背景音乐、调节音量；默认关闭，后台和语音输入时暂停。

## 运行

需要 Node.js、PostgreSQL。依赖由 `package-lock.json` 锁定。

```sh
npm install
# 复制 .env.example 为 .env.local，配置 DATABASE_URL 和 JWT_SECRET 等
npx prisma generate
# 新建空数据库后初始化表（不要用此命令强制重建已有生产数据库）
DOTENV_CONFIG_PATH=.env.local npx prisma db push
npm run dev
```

已有数据库升级到本次版本，使用增量升级脚本准备文档列和公开时空信号表：

```sh
node tools/migrate-memory-document.cjs
npx prisma generate
```

升级脚本读取 Next.js 环境配置，事务内增加文档列与时空信号表，保留旧表和旧记录。部署前先对目标数据库做备份；新增 SQL 位于 `prisma/migrations/`。仓库早期使用 `db push`，没有完整基线迁移历史，不应直接对既有环境运行 `migrate reset`。

## AI 配置

文字整理与洞察使用 `AI_PROVIDER`、`AI_API_KEY`、`AI_MODEL_FAST`、`AI_MODEL_SMART`，及可选的 `AI_BASE_URL`。使用普通文本完成接口生成 JSON，再由 Zod 校验，以兼容不支持结构化 response_format 的服务。

图片识别只有设置 `AI_MODEL_VISION` 后才调用，模型需由同一已配置服务提供且实际支持图片输入。未配置时照片仍可保存，并提示补充文字或手动整理。语音输入依赖浏览器 SpeechRecognition，可用性因浏览器而异。

## 保存协议

- 本地键 `startrace-map-v1:<userId 或 guest>` 存储完整地图、草稿、版本和未同步标志。
- 新版云端以 `LifeMap.snapshot` 为完整文档真源，`revision` 为并发版本。旧版关联表保持不变，读取时转换为文档。
- 文档包含 profile、nodes、connections、branches、composer、locale；照片引用、原文、来源、人物、日期和胶囊字段都随节点保存。
- 写入使用稳定 map ID 和乐观版本校验。不同设备同时修改会返回 409，用户可保留两份合并。
- 删除到空地图也会写入；照片较大或本地配额不足时显示保存错误并提供导出。
- 分享使用 `ShareLink.snapshot`，不会读取后来添加的私人内容。旧链接按兼容方式读取，建议重新选择内容生成快照链接。

## 验证

```sh
npm test
npx tsc --noEmit --incremental false
npm run build
# 另一个终端运行开发服务器后：
TEST_BASE_URL=http://127.0.0.1:3000 node tools/verify-memory-api.cjs
TEST_BASE_URL=http://127.0.0.1:3000 node tools/verify-memory-ui.cjs
TEST_BASE_URL=http://127.0.0.1:3000 node tools/verify-memory-planets.cjs
```

API 回归脚本仅允许本地目标，创建并清理自己产生的测试账号。浏览器回归使用独立、无用户资料的无头 Chrome，截图保存在 `.tmp/ui-verification/`。Chrome 需已安装。

本地行为统计只保存事件名、时间和数值状态，不采集原文、人物、城市或账号信息，也不自动上传；诊断键为 `startrace-product-events-v1`。

## 产品文档

- [功能与界面评估](docs/项目功能与界面评估-20261019.md)
- [本次优化实现与验证](docs/优化实现与验证-20261020.md)
- [后续功能创新方案](docs/功能创新与用户吸引力方案-20261019.md)
- [个人时空宇宙与同路人](docs/个人时空宇宙-轨道环游与同路人-20261022.md)
- [轻量星图与拾光体验](docs/轻量星图与拾光体验-20261022.md)
- [手机稀疏星图修正](docs/手机稀疏星图修正-20261023.md)
- [星图曲线与节点排布修正](docs/星图曲线与节点排布修正-20261026.md)
- [参考图效果优化与实测](docs/星图故事视角与参考效果对照-20261023.md)
- [第一轮实现与验收](docs/第一轮实现与验收-记忆星球与人生回放-20261022.md)
- [方案：记忆星球与人生回放](docs/下一步优化建议-记忆星球与人生回放-20261022.md)

日常功能与当前验收状态以实现记录为准；历史方案中尚未实现的支付、家庭协作等内容不代表当前能力。
