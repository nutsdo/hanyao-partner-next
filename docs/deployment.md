# 合作商平台部署与运维指南

更新时间：2026-12-03。本指南以 `hanyao-supplier-next` 当前 main 分支及配套 `huoyan-iam-bidding` 源码为准。生产域名、证书、部署目录、运行账户、容量及具体服务地址由实际环境确定；本文的 Linux/systemd/PM2/Nginx 配置是部署模板，不代表已上线。

## 1. 部署架构

```text
浏览器 ── HTTPS ── Nginx ── Next.js（页面、/api/partner/* BFF）
                                  │ 私有网络
                                  ▼
                         IAM Go-zero（/partner/*）
                            ├─ MySQL / Redis
                            └─ 邮件 / 文件存储
```

公开门户首页、招标公告、中标公示免登录；工作台须经过独立门户认证与企业资源授权。浏览器不直接持有 JWT，也不直接访问 IAM 内网地址。内部管理端接口仍由 IAM 权限体系控制，不向合作商门户开放。

当前 Next.js 未配置 standalone 或静态导出，生产使用标准 `next build` + `next start`，不使用 `next dev` 或纯静态站点托管。

## 2. 环境与发布准备

### 2.1 软件版本要求

| 项目 | 最低要求或部署约定 |
| --- | --- |
| 前端仓库 | `hanyao-supplier-next`，main |
| 后端仓库 | `huoyan-iam-bidding`，配套发布版本 |
| Next.js / React | 16.4.6 / 19.3.0，由 package.json 和 pnpm-lock.yaml 管理 |
| Node.js | Next.js 当前包的 engines.node 为 >=20.9.0；生产选用仍处于官方维护期的 LTS 版本，构建与运行固定为同一已验收版本（含补丁版本）。最低兼容版本不等于生产安全推荐版本 |
| pnpm | 当前锁文件 lockfileVersion 6.0；现有开发环境使用 8.12.1，构建优先沿用该版本或经验证的兼容版本；不得为部署擅自升级依赖或重写锁文件 |
| npm | 可用于安装固定版本的 pnpm、PM2；不是项目依赖安装工具 |
| PM2 | 仅选择第 6.2 节时安装，使用与 Node.js 兼容的已验收固定版本 |
| Nginx | 生产 HTTPS 和反向代理，按目标 Linux 发行版选用受维护版本 |
| systemd | 方案 A 必需；方案 B 使用其实现 PM2 开机自启 |
| 操作系统 | 本指南以 Linux 为例；构建产物、原生依赖须与目标 OS、CPU 架构、libc 兼容 |
| 监听端口 | 正式前端 3000、手动预验收 3001、后端开发默认 8880；生产按实际规划 |

### 2.2 构建与运行环境区别

| 软件或资源 | 构建环境（含服务器现场构建） | 独立生产运行环境（直接 next start） |
| --- | --- | --- |
| Node.js | 必须 | 必须 |
| pnpm | 必须 | 已交付完整可运行依赖且直接使用 Node.js CLI 启动时不必安装；现场安装依赖或 pnpm start 时必须 |
| npm | 安装工具时需要 | 安装 PM2 等工具时需要；应用直接运行不依赖 npm |
| Git | 使用 Git 源码发布流程时需要 | 仅接收已构建产物时不需要 |
| Next.js / React / node_modules | 冻结安装依赖，含 devDependencies | 当前标准模式必须交付完整、经过验收的运行依赖，不需全局安装 Next.js |
| TypeScript / ESLint | 构建、类型检查、Lint 所需，由项目依赖提供 | 按当前 next.config.ts 和标准运行方式保留经验证的依赖，无需全局安装 |
| systemd / PM2 | 不需要 | 按第 6 节选用一种应用进程管理方案 |
| Nginx / HTTPS 证书 | 不需要 | 在反向代理所在服务器配置 |
| IAM / MySQL / Redis / 邮件 / 文件存储 | 测试和构建按实际接口需求准备 | 配套后端必须正常运行；数据库等由后端访问，无须在前端服务器重复安装 |

**当前采用第 5 节现场构建方案时，生产服务器需要安装 Node.js 和 pnpm。** 如由 CI 或独立构建机交付完整标准 Next.js 运行目录，且采用 systemd 或 PM2 直接调用 Node.js 执行 next start，则生产运行服务器可以不安装 pnpm，但必须具备匹配的 Node.js、运行依赖及配置。

当前 next.config.ts 未启用 standalone。Standalone 属于可另行评估的独立产物模式，不能直接使用本项目现有产物执行 node server.js；若以后采用，须修改构建配置、打包规则并完成 SSR、BFF 和文件上传等专项验收。本次不改变现行部署方式。

### 2.3 安装与检查

在目标 Linux 环境通过可信的软件源或 Node.js 官方发行渠道安装已选定的 Node.js 版本，确保生产服务账户能够访问该可执行文件。Node.js 配套 npm 可用于安装固定版本的 pnpm（以现有兼容版本为示例）：

```sh
node --version
npm --version
# 构建机或需要现场安装依赖的生产服务器执行
npm install -g pnpm@8.12.1
pnpm --version
```

全局安装权限按目标环境管理；不得使用 root 账户运行 Next.js 业务服务。使用 nvm 时特别检查 systemd、PM2 开机启动时的绝对路径和 PATH，不依赖交互式 shell 自动初始化。部署前核对 Node.js 版本及官方维护周期，并记录实测版本；不同版本须先完成冻结安装、构建及业务验收，不把本机版本视为已验证的生产环境版本。

在前端 Git checkout 根目录执行（仅构建阶段）：

```sh
git status --short
git branch --show-current
git rev-parse HEAD
node --version
pnpm --version
node -p 'process.platform + " " + process.arch'
```

完成第 5.1 节运行账户准备后，检查该账户能否执行 Node.js；需要现场构建或 pnpm start 时，同时检查 pnpm。仅接收产物并使用 direct next start 的服务器可以跳过 Git、pnpm 检查。采用 PM2 时另按第 6.2 节检查 PM2。

锁定前后端提交、数据库版本，检查 DNS、HTTPS 证书、私网连通性、数据库和文件备份、邮件发送能力及磁盘空间。不要将开发机的配置、测试数据或真实密钥打包到生产环境。

## 3. 前端环境变量

当前 `.env.example` 与源码仅涉及以下三项业务配置：

| 变量 | 含义 | 生效方式 |
| --- | --- | --- |
| IAM_API_URL | IAM 服务内部根地址，必填；同机示例 http://127.0.0.1:8880 | 服务端按请求读取；修改后重启服务，无需重新构建 |
| NEXT_PUBLIC_SITE_ICP_RECORD | 实际有效 ICP 备案号 | 构建时提供，修改后重新构建 |
| NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD | 实际有效公安联网备案号（如适用） | 构建时提供，修改后重新构建 |

在发布目录创建不入库的 `.env.production.local`。备案变量在构建时提供（也可由 CI 注入）；IAM_API_URL 只需在运行时提供：

```dotenv
IAM_API_URL=http://127.0.0.1:8880
NEXT_PUBLIC_SITE_ICP_RECORD=
NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD=
```

备案号按实际填写，不使用示例号。生产未配置时源码仅展示版权信息。若站点依法需要备案，须完成备案及展示后才上线。IAM_API_URL 是唯一的后端 API 地址，浏览器通过本站 /api/partner/* 访问 BFF；未来 SSR 服务端取数也使用同一服务端配置。构建不要求 IAM 地址或后端联通。内部地址不使用 NEXT_PUBLIC_ 前缀；不填 /partner 或 /api/partner 后缀。容器中使用实际可达的服务名，而不是另一容器的 localhost。生产运行时独立 systemd 方案注入 IAM_API_URL，PM2 方案读取发布目录的 .env.production.local；不要依赖交互式 shell 的本地配置。

## 4. 配套 IAM 后端

首次部署参阅 [IAM 部署说明](../../huoyan-iam-bidding/docs/deployment.md)，已有系统按 [RBAC/ABAC 部署与迁移](../../huoyan-iam-bidding/docs/rbac-abac/deployment.md) 及 [招投标迁移说明](../../huoyan-iam-bidding/app/iam/sqls/tender-migrations.md) 审查目标库。以实际启动参数加载的 YAML 为准，开发配置位于 `app/iam/etc/iam-api.yaml`，不得把开发配置直接复制上线。

在目标 YAML 中配置独立门户签名密钥（示意，非真实值）：

```yaml
PortalAuth:
  AccessSecret: "<独立强随机密钥>"
```

使用安全的随机生成方式（如 openssl rand -hex 32），经受限配置渠道写入，不在 Git、日志或文档保存真实值。密钥至少 32 字节，且不得与 Auth.AccessSecret 相同；多实例配置一致。当前 PortalAuth 只有 AccessSecret 字段，没有独立 RefreshSecret 或可配置的门户 TTL 字段；不要增加无效参数。

当前门户 Access Token 有效期 2 小时、Refresh Token 固定有效期 7 天（app/iam/pkg/portalauth/jwt.go），刷新不延长原 Refresh Token 会话期限。BFF 在 Access 剩余不超过 60 秒且有请求时刷新；普通 JSON 请求遇到认证 401 可按实现最多重试一次，不重放网络失败、403 或已消费的 multipart 流。刷新无效清理会话，临时故障提示重试。两个 Cookie 为 hanyao_partner_session、hanyao_partner_refresh，HttpOnly、SameSite=Lax、Path=/，生产启用 Secure。退出当前实现仅清除浏览器 Cookie，不代表服务端逐 Token 撤销；修改或重置密码使此前签发的会话失效。密钥轮换会影响现有会话，应安排重新登录。

上线前确认：

- 数据库及 Redis 按当前后端配置可用，数据库迁移由部署人员按目标版本审核执行；make entgen 只是生成代码。
- 历史合作商 ID 对账完成后才可启用 Bidding.SupplierIDsReconciled；不得为绕过审核失败直接置 true。
- 邮件验证码、注册、忘记密码、成员激活使用的邮件服务可用；不输出验证码或邮箱凭据。
- 文件存储、私有文件鉴权、Upload.RootPath 持久化及 Upload.MaxFileSize、MaxBytes 等实际限制正确；对象存储的 STS、CORS 按实际上传方式配置。
- 保持 DeveloperSwitch.Enabled 为 false；管理端新增业务权限按后端发布流程同步，门户接口不接入员工 IAM 授权。
- 后端先启动并验收，Next.js 与后端时钟保持同步。不得将整个 IAM 服务通过门户域名转发出去。

## 5. 生产环境部署：构建、发布与启动

以下为 Linux 单机部署示例（Nginx 和 Next.js 同机，IAM 同机或私网可达）。首次部署按本节 → 第 6 节（systemd 或 PM2 二选一）→ 第 7 节 → 第 8 节顺序执行；已有服务升级按第 9 节切换，不能在运行目录覆盖构建。

### 5.1 准备专用账户及发布目录

本节为服务器现场构建流程，按第 2 节安装经过验收的 Node.js、兼容锁文件的 pnpm、Nginx、Git；确保 `hanyao` 运行账户也能通过 PATH 找到 Node.js 和 pnpm。以下命令中的目录、端口与第 6 节两种进程管理方式对应。

```sh
# 仅首次部署；已有专用账号时复用
id hanyao >/dev/null 2>&1 || sudo useradd --system --user-group --create-home --home-dir /var/lib/hanyao --shell /usr/sbin/nologin hanyao
sudo install -d -o hanyao -g hanyao -m 0750 /opt/hanyao/partner /opt/hanyao/partner/releases
sudo install -d -o root -g root -m 0750 /etc/hanyao
sudo -u hanyao -H node --version
sudo -u hanyao -H pnpm --version
```

目录约定：

```text
/opt/hanyao/partner/releases/<commit>/   # 每次发布使用独立目录
/opt/hanyao/partner/current -> releases/<commit>
/etc/hanyao/partner.env                 # 独立 systemd 运行配置
/opt/hanyao/partner/ecosystem.config.cjs # PM2 运行配置（备选）
```

### 5.2 准备发布源码和环境配置

在服务器上已取得的、经过审查的前端 Git checkout 根目录使用 Bash 执行；确认 HEAD 是待发布提交，未提交的文件不会被打包。下面以目标 Linux 服务器构建为例，也可在相同 OS/CPU 和 Node.js 版本的 CI 中构建后交付。

```sh
git status --short
RELEASE="$(git rev-parse HEAD)"
APP_ROOT=/opt/hanyao/partner
RELEASE_DIR="$APP_ROOT/releases/$RELEASE"

# 使用新版本目录，若已存在则停止并检查，不覆盖旧产物
(
  set -e -o pipefail
  sudo -u hanyao mkdir "$RELEASE_DIR"
  git archive --format=tar "$RELEASE" | sudo -u hanyao tar -xf - -C "$RELEASE_DIR"
)
```

随后进入专用运行账户的 shell，编辑生产构建配置（域名备案号和 IAM 地址按第 3 节填写）：

```sh
sudo -u hanyao -H sh
# 以下为 hanyao shell；将 <commit> 替换为上一步 RELEASE
cd "/opt/hanyao/partner/releases/<commit>"
umask 027
cp .env.example .env.production.local
chmod 600 .env.production.local
vi .env.production.local
```

仅选择独立 systemd 方案时，另开管理员终端，由部署管理员准备 `/etc/hanyao/partner.env`（root 所有，0600 权限，供 systemd 读取；已存在时只核对或编辑，不覆盖）：

```sh
# 在管理员 shell 执行
sudo test -f /etc/hanyao/partner.env || sudo install -o root -g root -m 0600 /dev/null /etc/hanyao/partner.env
sudoedit /etc/hanyao/partner.env
```

内容示例（必须与目标 IAM 地址一致）：

```dotenv
IAM_API_URL=http://127.0.0.1:8880
```

公开备案变量在构建时注入。独立 systemd 注入的运行环境变量优先于 Next.js 的 dotenv 文件；PM2 方案使用发布目录的 .env.production.local，避免继承冲突的同名环境变量。不得携带开发机 .env.local、Git 凭据或无关缓存。后端应已按第 4 节完成部署和联通检查。

### 5.3 安装依赖并生产构建

在新版本目录以 `hanyao` 账户执行：

```sh
pnpm install --frozen-lockfile --prod=false
pnpm lint
pnpm exec tsc --noEmit
node --test scripts/test-*.mjs
pnpm build
test -s .next/BUILD_ID
```

任何失败应停止发布并调查，不跳过检查或沿用旧产物。安装时包含开发依赖，以满足当前 TypeScript 配置和构建要求；本方案保留冻结安装的完整 node_modules，不在未经验证的情况下裁剪依赖。

标准 Next.js 运行目录保留完整 .next 构建产物（包括 .next/static）、public、package.json、pnpm-lock.yaml、next.config.ts、必要项目配置及 node_modules。不要仅发布静态文件、.next/static 或当前未启用的 standalone/server.js；也不要跨操作系统直接复制 node_modules。运行账号需要能写入 Next.js 的必要缓存目录。

### 5.4 手动启动生产服务（可选预验收）

仍在新版本目录，以 `hanyao` 账户执行：

```sh
NODE_ENV=production pnpm start --hostname 127.0.0.1 --port 3001
```

`pnpm start` 对应 package.json 中的 `next start`，运行已构建的生产产物，不启动开发服务器，也不重新构建。3001 为临时验收端口，须确认未被占用；正式服务使用 3000。

另开终端检查：

```sh
curl -fsS http://127.0.0.1:3001/ -o /dev/null
curl -fsS 'http://127.0.0.1:3001/api/partner/notices?page=1&limit=1'
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3001/api/partner/me
```

检查公告接口返回有效业务 JSON，未登录 me 接口返回 401。完成后在手动启动的终端按 Ctrl+C 停止临时服务。由于生产 Cookie 启用 Secure，完整登录、刷新、表单及上传验收必须在第 7 节 HTTPS 配置完成后执行，不能以本地 HTTP 测试代替。

### 5.5 首次发布与正式启动

首次部署时（尚无 current 指针），管理员在确认已验收的发布目录存在后执行：

```sh
APP_ROOT=/opt/hanyao/partner
RELEASE='<已验收的提交 SHA>'
test -s "$APP_ROOT/releases/$RELEASE/.next/BUILD_ID" &&
  sudo -u hanyao ln -s "releases/$RELEASE" "$APP_ROOT/current"
readlink "$APP_ROOT/current"
```

已有 current 时按第 9 节升级，不使用本首次建链命令。继续第 6 节选择 systemd 或 PM2 启动服务，再按第 7 节配置 Nginx 和 HTTPS。正式服务只运行一份，不同时启动手动 pnpm start、独立 systemd 服务和 PM2 应用。

生产服务支持 SSR、Server Components、客户端渲染与 BFF Route Handlers。当前公开门户的公告及公示业务数据主要由客户端请求加载，部署具备 SSR 能力不代表这些业务数据已实现 SSR。后续页面改为服务端取数时仍可使用同一部署方式，无需切换到静态托管。

## 6. 正式生产服务（Linux）

以下两种方案任选其一。

### 6.1 方案 A：systemd + next start

先创建非 root 运行账号及相应目录，确认 Node.js 安装路径。以下以 /usr/local/bin/node 为示例，按目标服务器实际路径替换。直接执行 Next CLI，与 pnpm start 等价，避免 systemd 找不到 nvm/pnpm。确保该 Node.js 与构建使用的版本一致，并确认 current 指向完整产物。将以下内容保存到指定 unit 文件（例如使用 sudoedit），已有服务先比较配置差异。

`/etc/systemd/system/hanyao-partner.service`：

```ini
[Unit]
Description=Hanyao Partner Platform
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=hanyao
Group=hanyao
WorkingDirectory=/opt/hanyao/partner/current
Environment=NODE_ENV=production
EnvironmentFile=/etc/hanyao/partner.env
ExecStart=/usr/local/bin/node /opt/hanyao/partner/current/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=5
TimeoutStopSec=30
NoNewPrivileges=true
UMask=0027

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now hanyao-partner
sudo systemctl status hanyao-partner --no-pager
sudo journalctl -u hanyao-partner -n 100 --no-pager
curl -fsS http://127.0.0.1:3000/ -o /dev/null
```

前端只监听本机，若 Nginx 与 Next.js 分机部署，则改为受防火墙保护的私网地址。后端 8880 不通过门户直接对公网开放。

### 6.2 方案 B：PM2 + next start（备选）

如果服务器已经使用 PM2 管理 Node.js 服务，可以选择此方案，不再创建或启动第 6.1 节的独立 systemd 应用服务。PM2 自身可通过 systemd 实现开机自启，这与同时运行两套 Next.js 进程不同。构建产物、Nginx、HTTPS、SSR、BFF 和验收步骤与方案 A 完全一致。

#### 安装与运行账户

在目标 Linux 服务器安装与 Node.js 版本兼容、已验证的 PM2 版本（不要把 PM2 加入项目依赖或修改 pnpm 锁文件）。管理员执行：

```sh
# 将 PM2_VERSION 替换为已验收的具体版本
PM2_VERSION='<已验收的版本>'
sudo npm install -g "pm2@$PM2_VERSION"
sudo -u hanyao -H sh -c 'command -v node; command -v pm2'
```

如使用 nvm，须保证实际安装路径及开机启动服务的 PATH 正确；不要混用 root 和 hanyao 的 PM2 进程列表。后续除生成系统启动单元的管理员命令外，所有 PM2 操作均以 hanyao 账户执行。

确认第 5 节已完成，current 指向完整生产产物，正式端口 3000 未被其他进程占用。若从独立 systemd 方案切换，先在维护窗口停止并禁用原应用服务，再启动 PM2；首次部署不执行这条切换命令。

```sh
# 仅从方案 A 切换时执行
sudo systemctl disable --now hanyao-partner
```

#### PM2 配置文件

在应用发布目录之外保存 `/opt/hanyao/partner/ecosystem.config.cjs`（管理员维护，hanyao 可读）。使用 CJS 避免模块类型歧义；Node.js 绝对路径按目标服务器实际安装路径修改。

```javascript
const fs = require("node:fs");
const path = require("node:path");

const release = fs.realpathSync("/opt/hanyao/partner/current");

module.exports = {
  apps: [
    {
      name: "hanyao-partner",
      cwd: release,
      script: path.join(release, "node_modules/next/dist/bin/next"),
      interpreter: "/usr/local/bin/node",
      args: "start --hostname 127.0.0.1 --port 3000",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      restart_delay: 5000,
      kill_timeout: 30000,
      time: true,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
```

上述配置直接运行 Next.js CLI，与 `pnpm start` 等价；不使用 pnpm 作为中间常驻进程。默认 fork 单实例，不默认开启 cluster；多实例部署须另行验证缓存一致性、资源占用及并发行为。cwd 和 script 解析至实际版本目录，避免软链接切换后旧进程混用新旧构建产物。

PM2 方案由 Next.js 读取当前发布版本的 `.env.production.local`，其中 IAM_API_URL 必须是实际生产内网地址；无需读取 systemd 专用的 root-only `/etc/hanyao/partner.env`。不要将密钥写入 ecosystem 配置或 PM2 dump。避免 shell/PM2 继承旧的同名环境变量（环境变量优先于 dotenv）；运行配置变更后按下方流程重新启动，公开备案配置变更仍需重新构建。

#### 启动、检查与开机自启

```sh
sudo -u hanyao -H pm2 start /opt/hanyao/partner/ecosystem.config.cjs --only hanyao-partner
sudo -u hanyao -H pm2 status hanyao-partner
sudo -u hanyao -H pm2 logs hanyao-partner --lines 100 --nostream
curl -fsS http://127.0.0.1:3000/ -o /dev/null
curl -fsS 'http://127.0.0.1:3000/api/partner/notices?page=1&limit=1'
```

确认服务运行正常后，生成 PM2 启动服务：

```sh
sudo -u hanyao -H pm2 startup systemd -u hanyao --hp /var/lib/hanyao
# 复制 PM2 输出的完整 sudo 命令，由管理员执行；
# 它包含实际 PATH 和 PM2 路径，不要盲目照抄其他机器的路径。
sudo -u hanyao -H pm2 save
sudo systemctl status pm2-hanyao --no-pager
```

若复用了已有账户，将 --hp 改为该账户真实 home 目录；不要覆盖已有 PM2 应用配置。重启验收时确认 pm2-hanyao 能恢复已保存的进程列表，Node.js 安装路径变更后须重新生成启动服务。继续第 7 节配置 Nginx 并执行第 8 节完整 HTTPS 验收。

#### 日常管理

```sh
sudo -u hanyao -H pm2 status
sudo -u hanyao -H pm2 describe hanyao-partner
sudo -u hanyao -H pm2 logs hanyao-partner --lines 100
# 同一版本重启（不用于切换发布版本）
sudo -u hanyao -H pm2 restart hanyao-partner
# 停止单个应用
sudo -u hanyao -H pm2 stop hanyao-partner
```

PM2 默认日志位于运行账户的 PM2_HOME 下（默认 ~/.pm2/logs），生产需配置日志轮转、权限和保留期限，可按已审核的运维规范使用 pm2-logrotate。不要执行针对所有应用的 restart all、delete all 或 flush，以免影响服务器上其他服务。应用退役时删除指定应用并保存进程列表；停止后若不更新持久化配置，重启服务器可能恢复旧服务。

### 6.3 两种正式部署方式对比

| 项目 | systemd + next start | PM2 + next start |
| --- | --- | --- |
| 适用环境 | Linux 原生服务管理 | 已使用 PM2 的 Node.js 服务环境 |
| SSR、BFF、HTTPS | 支持 | 支持 |
| 自动重启 / 开机自启 | systemd | PM2 + 启动单元 + pm2 save |
| 日志 | journalctl | pm2 logs，另配置轮转 |
| 默认进程 | 单实例 | fork 单实例 |
| 运行环境 | /etc/hanyao/partner.env + Next.js dotenv | 发布版本 .env.production.local |
| 版本升级 | 切换 current 后重启 | 切换 current 后删除指定应用、从配置重新启动并保存 |

同一套部署任选一种，不能同时占用 3000 端口。若从 PM2 切回独立 systemd，在维护窗口以 hanyao 执行 pm2 delete hanyao-partner 和 pm2 save（如列表已空则使用 pm2 save --force 保存空列表），确认端口释放，再启用第 6.1 节服务。若同一账户还有其他 PM2 应用，不停用整个 PM2 启动服务。

## 7. Nginx 与 HTTPS（生产模板）

将以下配置保存为 Nginx 已加载的虚拟主机配置文件（例如 /etc/nginx/conf.d/hanyao-partner.conf；以目标发行版配置为准），替换域名、证书路径、监听地址。确认 DNS 已指向正确入口并取得证书后再加载。100m 是请求体示例值，不是系统已确认的上传限额；以实际业务文件、multipart 开销及后端限制确定。普通 BFF JSON 请求上游超时 12 秒，本地上传 BFF 超时 120 秒，私有文件流按请求取消信号处理；调大 Nginx 超时不会改变 BFF 内部上限。

```nginx
server {
    listen 80;
    server_name partner.example.com;
    return 301 https://partner.example.com$request_uri;
}

server {
    listen 443 ssl;
    server_name partner.example.com;
    ssl_certificate     /etc/nginx/certs/partner/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/partner/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    client_max_body_size 100m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 10s;
        proxy_read_timeout 150s;
        proxy_send_timeout 150s;
        proxy_buffering off;
        proxy_request_buffering off;
        proxy_cache off;
    }
}
```

```sh
sudo nginx -t
sudo systemctl reload nginx
```

所有页面、/_next/ 静态资源和 /api/partner/* 统一交由 Next.js，不配置绕过 BFF 的 /api/ 或 /partner/ 直连规则。保留原始 Host（含非默认端口）和正确 HTTPS 协议；当前 sameOriginRequest 使用 Request.url 的协议及 Host 严格匹配浏览器 Origin。必须通过真实 HTTPS 域名实测登录、注册、保存和上传等 POST/PUT/DELETE；若出现“请求来源无效”，核对 Next.js 接收的 URL scheme、Host、代理头及 Origin，不关闭来源校验。

如另有 CDN 或 Cloudflare Tunnel，禁止缓存工作台、认证接口、私有附件和 Set-Cookie 响应；仅按已审核策略缓存公共资源，核查 DNS、TLS、上传大小及源站限制。禁止通过关闭鉴权或公开存储桶解决预览问题。

## 8. 上线验收

```sh
curl -fsS http://127.0.0.1:3000/ -o /dev/null
curl -fsS https://partner.example.com/ -o /dev/null
curl -sS -o /dev/null -w '%{http_code}\n' https://partner.example.com/api/partner/me
```

无会话的 /api/partner/me 预期 HTTP 401。首页 HTTP 200 仅证明页面响应，不代表业务可用。

| 检查 | 预期 |
| --- | --- |
| 门户 | 首页、招标公告、中标公示、公开详情及真实备案信息正确 |
| 认证 | 邮箱唯一、验证码、注册、登录、退出、忘记密码、成员激活正常；生产 Cookie 有 Secure、HttpOnly |
| 自动刷新 | Access 即将到期或失效时刷新，刷新过期返回登录，临时故障不误退出，改密后旧会话失效 |
| 权限隔离 | 未登录不能获取私有数据，跨企业资料、报价、合同、附件访问被拒绝 |
| 入驻及企业管理 | 入驻、资质、联系人、财务结算、合作类型、历史业绩、供货目录、成员等按现行规则 |
| 招投标 | 报名、分类投标、逐项报价、撤回、截止、答疑、澄清、补遗及中标通知、回执 |
| 合同及消息 | 已关联生效合同可查，消息及确认状态正确 |
| 文件 | 上传、缩略图、图片/PDF 预览、下载、Range 206、超限及跨企业拒绝 |
| 生产代理 | HTTPS 下实际表单提交成功；缓存、DNS、请求体、超时和重启恢复符合预期 |

使用专用测试企业和测试数据；正式业务操作在隔离环境联调，不向真实客户发出测试通知。实际联调结果与未完成事项记录到 [现行验收文档](../../huoyan-iam-bidding/docs/tender/合作商工作台整体收尾验收.md)，不得将本清单视为已验收。

## 9. 升级与回滚

1. 记录前后端提交、迁移版本及配置版本，备份数据库、文件及配置并确认恢复可行。
2. 审核迁移和接口兼容性，确定发布顺序及维护窗口；不兼容变更不能只回滚前端。
3. 在独立版本目录准备新产物，完成权限和配置核对，保留旧 current 指向。
4. Linux 示例：在同一目录创建临时软链接并原子替换 current（仅在 current 为软链接或不存在时执行）。
   ```sh
   cd /opt/hanyao/partner
   ln -s "releases/<已验收的新提交>" current.next
   mv -Tf current.next current
   ```
   切换后，根据实际采用的进程管理方案执行以下其中一组命令。

   systemd：

   ```sh
   sudo systemctl restart hanyao-partner
   ```

   PM2（重新解析 current，禁止仅 pm2 restart 旧进程）：

   ```sh
   sudo -u hanyao -H pm2 delete hanyao-partner
   sudo -u hanyao -H pm2 start /opt/hanyao/partner/ecosystem.config.cjs --only hanyao-partner
   sudo -u hanyao -H pm2 status hanyao-partner
   curl -fsS http://127.0.0.1:3000/ -o /dev/null
   ```

   PM2 在第 8 节完整验收通过后执行 sudo -u hanyao -H pm2 save，更新开机恢复列表；失败则先恢复旧 current 并以相同方式重建应用，验收后再保存。两种单实例方案升级均存在短暂服务中断，需安排维护窗口。
5. 执行上线验收；失败时以同样方式恢复旧版本软链接并重启。涉及后端或数据库时执行经审查的配套回滚方案，禁止恢复旧库覆盖上线后有效业务数据。
6. 按留存策略清理旧产物，保留可回滚版本及发布记录，不复制多份部署文档。

## 10. 常见故障与运维

| 现象 | 优先检查 |
| --- | --- |
| 502 / 504 | Next.js 服务状态、端口、BFF 到 IAM 内网连通性、上游超时 |
| 后端未配置 / 503 | IAM_API_URL 是否注入实际进程 |
| 门户密钥未配置 | PortalAuth.AccessSecret 长度、是否与员工密钥重复、实际 YAML |
| 登录后退出或刷新循环 | HTTPS Cookie、密钥一致性、时钟、刷新接口、Refresh Token 有效期 |
| 请求来源无效 403 | 原始 Host、协议、Origin 及反向代理转发，勿关闭校验 |
| 验证码无法收到 | 邮件服务、网络、发信频率及垃圾邮件 |
| 413 / 上传失败 | Nginx、后端 MaxBytes、Upload.MaxFileSize、BFF 超时、存储权限及 CORS |
| 私有文件预览失败 | 登录状态、业务授权、Range、Content-Type、存储可用性 |
| 静态资源 404 | .next/static、public、构建产物与当前运行版本是否一致 |
| 备案信息未更新 | 构建期公开变量、重新构建及 CDN 缓存 |
| 业务错误 | 配套后端版本、迁移、邮件及存储配置、业务日志 |

```sh
# systemd 方案
sudo journalctl -u hanyao-partner -f
sudo systemctl status hanyao-partner --no-pager
# PM2 方案
sudo -u hanyao -H pm2 status hanyao-partner
sudo -u hanyao -H pm2 logs hanyao-partner --lines 100
# 通用代理检查
sudo nginx -t
```

监控 HTTP 5xx、接口延迟、认证刷新/邮件/上传失败、重启次数、磁盘容量和证书有效期。日志不记录 Token、密码、验证码、身份证件、银行账户等敏感信息。定期复验备份恢复、证书续期、依赖安全更新和回滚流程。

## 11. 发布记录与核验边界

本指南已核对 package.json、pnpm-lock.yaml、next.config.ts、.env.example、iam-client、partner-session、partner-origin、上传路由及后端门户认证配置和 Token 常量；具体生产域名、服务器、文件限额、邮件及存储参数、真实 HTTPS 代理行为仍需部署人员实测。已通过 pnpm start --help 核对生产启动参数；PM2 为新增备选部署模板，须在实际 Linux 环境核验启动、重启、日志轮转和开机恢复。此次为文档更新，未执行生产部署或全量构建。
