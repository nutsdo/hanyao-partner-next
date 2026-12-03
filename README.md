# 汉尧碳科供应商协作平台

基于 Next.js App Router、TypeScript 和 Semi UI 的独立供应商门户；与 `huoyan-iam-bidding`（IAM bidding worktree）配合开发。

## 业务边界

- **公开端**：展示经审核、允许公开的采购招标公告。
- **供应商端**：后续接入独立认证、企业身份验证、报名、投标、回执及结果查询。
- **内部服务商**：由 IAM 管理端直接维护，**不**注册或使用此门户，也不参与线上招投标。
- 与现有合同统一使用 `supplier_id`，但门户成员账号与业务合作方主体分离。
- **当前**：只有公开页面骨架，不含已接入的公告接口、身份认证或电子投标交易能力；不可用于正式电子招投标。

## 开发

### 网站版权与备案

全站页脚统一使用 `src/components/portal-footer.tsx`，展示版权声明、ICP 备案与公安联网备案。采用左右分栏与移动端换行布局。
复制 `.env.example` 到 `.env.local` 后，可按合作商平台**实际部署域名**填写以下公开配置：

- `NEXT_PUBLIC_SITE_ICP_RECORD`：该域名的有效 ICP 备案号，设置后展示备案号并链接工信部备案系统。
- `NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD`：可选，取得公安联网备案号后再填写。

没有配置正式备案号时，开发模式（`pnpm dev`）会展示明确标注为“示例”的 ICP 与公安备案号码，以便预览页脚版式；**生产模式不会显示示例号码**，只展示版权信息。取得实际部署域名对应的正式备案号后再配置，修改公开环境变量后需要重启或重新构建网站。

点击 ICP 备案号跳转至工信部备案查询网站，点击公安联网备案号跳转至公安联网备案查询网站，均在新标签页打开。开发模式的示例号码也可点击访问查询网站，但并不对应真实备案记录。

```sh
pnpm install
pnpm dev
pnpm lint
pnpm build
```

Node.js 版本按当前 Next.js 主版本要求配置。服务端接口应由 IAM 项目提供，禁止在浏览器端写入服务端密钥。

## 后端接入（已实现的内测接口）

后端目录 `../huoyan-iam-bidding`，开发端口默认 `8880`。

复制 `.env.example` 为 `.env.local`，设置 `IAM_API_INTERNAL_URL` 指向后端实际地址；变量仅在 Next.js 服务端使用，浏览器全部访问本站 `/api/partner/*` Route Handlers。

已接入的真实请求：公开公告 `/partner/notices` 及详情、门户入驻申请 `/partner/auth/register`、独立登录 `/partner/auth/login`、个人工作台 `/partner/me`。会话由 Next.js 通过 `HttpOnly` Cookie 保存，后端使用专用门户 JWT，不复用 IAM 员工 Token。

**部署前置**：后端需配置与内部 IAM JWT 不同的 `IAM_PORTAL_JWT_SECRET`（至少 32 字节随机值）；需由 DBA 确认 `partners` 主数据迁移及历史合同 `supplier_id`；门户入驻申请须经过管理人员审查，审核前不会创建正式合作方。未完成 OA 审批发布时，公开公告查询返回空列表，绝不使用模拟数据。报名、投标、评标等交易接口尚未上线。

账号注册通过 IAM 系统邮件配置发送邮箱验证码，验证后即可登录。企业资料从工作台另行提交审核。对公网开放前还需配置网关限流、安全审计与风控。

## 供应商工作台模块（第一阶段）

- `/workbench/company`：查看企业工商资料，提交企业资料变更审核申请。
- `/workbench/qualifications`：查看企业资质，登记资质草稿；上传证明文件和提交审核入口尚未开放。
- `/workbench/registrations`：查看企业报名记录，按公开招标轮次提交报名申请，由管理端人工审核。
- Next.js `/api/partner/company`、`/api/partner/company/revisions`、
  `/api/partner/qualifications`、`/api/partner/tender-registrations`
  使用 HttpOnly 门户会话转发到 Go 的 `/partner/*` 接口；浏览器不持有后端 JWT。
- 当前 Go 后端新增 Ent Schema 尚须成功生成、经数据库结构审核并完成迁移后才能联调。
  未配置资质证明文件归属和企业招标准入前，不应展示资质审核通过或可投标状态。
