# 汉尧碳科合作商平台

基于 Next.js App Router、TypeScript、React 和 Semi UI 的独立公开门户与合作商工作台，后端为相邻 `huoyan-iam-bidding` 项目（Go-zero、Ent、独立门户认证）。本文以当前实现为准（2026-12-03），不再维护分阶段旧版说明。

## 文档入口

- [合作商端文档](docs/README.md)：现行功能、接口、设计和验收入口。
- [部署与运维指南](docs/deployment.md)：生产配置、构建发布、反向代理、验收及升级回滚。
- [统一设计中心](../huoyan-iam-bidding/docs/tender/design/index.html)：合作商端全部现行 HTML 原型。
- [合作商平台业务与技术说明](../huoyan-iam-bidding/docs/tender/partner-workspace-implementation.md)：完整业务规则、数据及接口索引。
- [当前验收与待处理事项](../huoyan-iam-bidding/docs/tender/合作商工作台整体收尾验收.md)：区分已实施、离线验证和真实联调待办。

## 业务边界

公开门户免登录浏览招标公告、中标公示；登录后办理入驻、企业资料、资质、合作业务、业绩、供货目录、报名、分类投标与逐项报价、答疑澄清补遗、项目、中标通知及回执、已关联生效合同查询、消息、成员及账号管理。内部服务商由管理端维护，不使用门户。门户账号与 IAM 员工账号独立，企业归属和角色由服务端校验，不依赖前端传入的主体 ID。

## 本地开发

```sh
pnpm install
pnpm dev
pnpm lint
pnpm exec tsc --noEmit
node --test scripts/test-*.mjs
pnpm build
```

按 package.json 中的 Next.js 版本选择 Node.js。复制 .env.example 为 .env.local，设置仅服务端运行时使用的 IAM_API_URL（开发默认 http://127.0.0.1:8880）；浏览器经本站 /api/partner/* BFF 请求后端 /partner/*，不直接持有 JWT。修改 IAM_API_URL 后重启 Next.js 服务即可，无需重新构建；未来 SSR 服务端取数也使用同一配置。正式部署采用 HTTPS、真实域名和独立门户密钥，后端配置以 etc/iam-api.yaml 和 Config 定义为准，数据库迁移及权限元数据需按目标环境审查。

## 生产环境部署

在与生产平台兼容的独立构建环境执行 `pnpm install --frozen-lockfile` 和 `pnpm build:release`，得到 `release/partner-release-<platform>-<arch>.tar.gz`。生产服务器只上传并解压发布包，安装 Node.js（最低 20.9.0，使用受维护的 LTS），不保留项目源码、不安装 pnpm、不现场构建。通过 systemd（推荐）或 PM2 启动 `node server.js`，在服务配置中直接设置运行时 `IAM_API_URL`（推荐后端内网地址），Nginx 提供 HTTPS，支持 SSR 与 BFF。详见[生产部署指南](docs/deployment.md)。

## 会话与 UI

- 登录使用 HttpOnly Access / Refresh Cookie；Access 到期前自动刷新，后端认证拒绝时按 BFF 策略最多重试一次。刷新无效清理会话，临时服务故障提示重试；不重放网络错误或权限拒绝。
- 工作台使用公共 WorkspaceLayout、LoadingState、附件展示及 Semi UI 表单组件。侧栏受控展开，仅自动展开当前页面所属的可见分组，保留用户手动展开/收起。
- 图片预览统一 WorkbenchImagePreview，使用 Semi UI 原生 ImagePreview 默认尺寸及缩放；首次挂载后触发布局重算，不自定义缩放参数。PDF 保留安全预览，附件下载独立鉴权。
- 版权与备案使用 portal-footer.tsx；NEXT_PUBLIC_SITE_ICP_RECORD 和 NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD 必须填写实际有效备案号。开发可显示明确标注的示例，生产不展示示例；修改公开配置后重新构建。
- 主题色 #DC0020；正式页面使用真实业务数据，禁止把原型示例写入生产。

源码存在不等于已生产上线。真实三端联调、实际云存储及逐页视觉验收等未完成事项见现行验收文档。
