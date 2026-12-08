# 合作商平台生产部署

正式环境只部署 Standalone 运行产物，不上传项目源码，不在生产服务器安装依赖或构建。推荐 Node.js + systemd + Nginx，PM2 为备选。两种方式均支持 SSR、BFF 和登录刷新。

## 1. 环境要求

| 软件 | 独立构建机（Linux / CI） | 生产服务器 |
| --- | --- | --- |
| Node.js | >=20.9.0，使用受维护的 LTS | 同构建机版本 |
| pnpm | 推荐 8.12.1 | 不需要 |
| Git、TypeScript、ESLint | 构建或检查时使用 | 不需要 |
| tar | 打包 | 解压 |
| Nginx | 不需要 | HTTPS 反向代理 |
| systemd / PM2 | 不需要 | 任选一种 |

构建环境的 OS、CPU 架构、libc 与生产运行环境保持兼容（如 Linux x86_64）。不要把 macOS 构建包直接发布到 Linux。安装 Node.js 后，仅在构建机安装 pnpm：

```sh
node -v
npm install -g pnpm@8.12.1
pnpm -v
```

## 2. 后端与数据库

先按 [IAM 发布及迁移说明](../../huoyan-iam/docs/deployment.md) 和 [SQL 使用入口](../../huoyan-iam/app/iam/sqls/README.md) 发布配套后端。已有库升级先备份并核对迁移状态，首次发布招投标时，在 Ent 自动迁移后执行 `20261203_tender_initialize.sql`；项目协作及审批字段迁移按实际数据库状态处理。

在后端实际使用的 `iam-api.yaml` 中配置：

```yaml
PortalAuth:
  AccessSecret: "<至少32字节的独立随机密钥>"
```

密钥可用 `openssl rand -hex 32` 生成，不得与员工 IAM 的 Auth.AccessSecret 相同，不写入 Git；已有密钥不随意轮换。确认邮件验证码、文件存储及 IAM 权限目录正常；历史供应商 ID 对账完成后才可启用 Bidding.SupplierIDsReconciled。

## 3. 构建、打包与上传

### 构建机

在已确认版本的项目根目录执行。按实际备案信息设置构建期公开环境变量（或构建机专用 .env.production.local）：

```sh
export NEXT_PUBLIC_SITE_ICP_RECORD='实际ICP备案号'
export NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD='实际公安备案号'
pnpm install --frozen-lockfile --prod=false
pnpm lint
pnpm exec tsc --noEmit
node --test scripts/test-*.mjs
pnpm build:release
```

未办理公安备案时该变量留空；不得使用示例备案号。检查失败停止发布。修改备案信息须重新构建；IAM_API_URL 在生产运行时设置，不需要构建时提供。

Linux x86_64 的发布包：`release/partner-release-linux-x64.tar.gz`（ARM64 为 linux-arm64）。`pnpm build:release` 自动构建并打包；已有本次构建产物时可单独执行 `pnpm package:release`。压缩包内容：

```text
server.js
package.json
node_modules/     # Next.js 追踪得到的必要运行依赖
.next/            # 编译后的服务端及静态产物
public/           # 静态资源
```

发布脚本仅复制必要运行文件，不包含项目 src、Git、构建脚本、dotenv 文件及应用 source map。编译后的 JavaScript 和第三方运行依赖仍可读取，不等于加密源码。打包前必须使用对应目标平台构建，文件名的平台标识仅用于区分，不能转换二进制。

### 上传与解压

在构建机上传压缩包（替换服务器账户和地址）：

```sh
scp release/partner-release-linux-x64.tar.gz deploy@server:/tmp/
```

生产服务器准备非 root 服务账户（示例 hanyao），按已发布版本设置目录名，例如 20261204-01。已有账号及目录复用，禁止覆盖正在运行的版本。

```sh
id hanyao >/dev/null 2>&1 || sudo useradd --system --user-group --create-home --home-dir /var/lib/hanyao --shell /usr/sbin/nologin hanyao
sudo install -d -o hanyao -g hanyao -m 0750 /opt/hanyao/partner/releases
RELEASE=20261204-01
RELEASE_DIR="/opt/hanyao/partner/releases/$RELEASE"
sudo -u hanyao mkdir "$RELEASE_DIR" &&
  sudo -u hanyao tar -xzf /tmp/partner-release-linux-x64.tar.gz -C "$RELEASE_DIR"
test -f "$RELEASE_DIR/server.js"
```

首次部署（current 尚不存在）：

```sh
cd /opt/hanyao/partner
sudo -u hanyao ln -s "releases/$RELEASE" current
```

已有 current 按第 6 节切换。正式环境无需源码、pnpm install、pnpm build 或 pnpm start。

## 4. 启动生产服务（任选一种）

IAM_API_URL 为后端根地址，仅由 Next.js 服务端在请求时读取，不暴露给浏览器，不加 /partner 或 /api 后缀。生产推荐使用内网地址：

| 部署场景 | IAM_API_URL 示例 |
| --- | --- |
| 同一台服务器 | http://127.0.0.1:8880 |
| 不同服务器（同一内网或 VPC） | http://192.168.1.100:8880 |
| 内网域名 | http://iam.internal:8880 |

确保 Next.js 所在服务器可以访问后端地址，后端监听对应网卡，安全组或防火墙仅向需要访问的服务开放端口。可信私网可使用 HTTP，跨不可信网络使用 HTTPS。修改地址后重启服务即可，无需重新构建或上传发布包。

### 4.1 systemd（推荐）

保存 /etc/systemd/system/hanyao-partner.service（按实际 Node.js 绝对路径及后端内网地址调整）。环境变量直接写入服务配置，无需额外创建环境变量文件。

```ini
[Unit]
Description=Hanyao Partner Platform
After=network-online.target

[Service]
User=hanyao
Group=hanyao
WorkingDirectory=/opt/hanyao/partner/current
Environment=NODE_ENV=production
Environment=HOSTNAME=127.0.0.1
Environment=PORT=3000
Environment=IAM_API_URL=http://127.0.0.1:8880
ExecStart=/usr/local/bin/node server.js
Restart=on-failure
RestartSec=5
UMask=0027
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now hanyao-partner
sudo systemctl status hanyao-partner --no-pager
sudo journalctl -u hanyao-partner -n 100 --no-pager
```

后续修改 IAM_API_URL 时，编辑上述服务配置后执行：

```sh
sudo systemctl daemon-reload
sudo systemctl restart hanyao-partner
```

### 4.2 PM2 + node server.js（备选）

仅选择 PM2 时安装兼容且已验收的固定版本。原有独立 systemd 应用服务须先停止并禁用，避免端口冲突。Standalone 不使用 next start。

```sh
sudo npm install -g "pm2@<version>"
```

保存 /opt/hanyao/partner/ecosystem.config.cjs：

```javascript
const fs = require("node:fs");
const cwd = fs.realpathSync("/opt/hanyao/partner/current");
module.exports = {
  apps: [{
    name: "hanyao-partner",
    cwd,
    script: cwd + "/server.js",
    interpreter: "/usr/local/bin/node",
    exec_mode: "fork",
    instances: 1,
    autorestart: true,
    restart_delay: 5000,
    env: {
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: "3000",
      IAM_API_URL: "http://127.0.0.1:8880",
    },
  }],
};
```

替换 Node.js 路径和后端内网地址，不写入认证密钥。修改 IAM_API_URL 后，以同一运行账户执行 pm2 restart /opt/hanyao/partner/ecosystem.config.cjs --only hanyao-partner --update-env，验收后执行 pm2 save。所有应用管理命令使用同一非 root 账户：

```sh
sudo -u hanyao -H pm2 start /opt/hanyao/partner/ecosystem.config.cjs --only hanyao-partner
sudo -u hanyao -H pm2 status
sudo -u hanyao -H pm2 logs hanyao-partner --lines 100 --nostream
sudo -u hanyao -H pm2 startup systemd
# 管理员执行 PM2 输出的完整 sudo 命令
sudo -u hanyao -H pm2 save
```

核验开机恢复和日志轮转。切回 systemd 时先删除该 PM2 应用并保存列表，不能同时运行两种方案。

## 5. Nginx、HTTPS 与验收

在 Nginx 虚拟主机配置中替换真实域名及证书路径：

```nginx
server {
    listen 80;
    server_name partner.example.com;
    return 301 https://partner.example.com$request_uri;
}

server {
    listen 443 ssl;
    server_name partner.example.com;
    ssl_certificate /etc/nginx/certs/partner/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/partner/privkey.pem;
    client_max_body_size 100m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 150s;
        proxy_send_timeout 150s;
        proxy_buffering off;
        proxy_request_buffering off;
        proxy_cache off;
    }
}
```

100m 为示例，按后端文件限制调整。所有路径均转发至 Next.js，不能将 /api/partner/* 直接转发 IAM。保留 Host 和 HTTPS 协议，不公开内部 API 端口，不缓存认证响应或私有文件。真实 HTTPS 下验证来源校验与 Secure Cookie，不通过关闭安全校验解决错误。

```sh
sudo nginx -t
sudo systemctl reload nginx
curl -fsS https://partner.example.com/ -o /dev/null
curl -fsS 'https://partner.example.com/api/partner/notices?page=1&limit=1'
curl -sS -o /dev/null -w '%{http_code}\n' https://partner.example.com/api/partner/me
```

未登录 me 接口应返回 401。使用测试企业验收公告、登录注册及自动刷新、入驻、报价投标、合同消息、文件上传预览和跨企业访问拒绝。首页正常不代表业务验收通过。

## 6. 版本升级与回滚

先备份数据库、文件和配置，核对前后端及迁移版本。按第 3 节上传并解压新版本，完成后在维护窗口切换 current（仅当 current 是软链接，current.next 不存在时执行）：

```sh
cd /opt/hanyao/partner
sudo -u hanyao ln -s "releases/<新commit>" current.next
sudo -u hanyao mv -Tf current.next current
```

systemd：

```sh
sudo systemctl restart hanyao-partner
```

PM2（重新读取 current 对应版本，不直接重启旧进程）：

```sh
sudo -u hanyao -H pm2 delete hanyao-partner
sudo -u hanyao -H pm2 start /opt/hanyao/partner/ecosystem.config.cjs --only hanyao-partner
```

按第 5 节验收，PM2 验收通过后执行 pm2 save（同一运行账户）。失败则将 current 切回原版本并按对应方式重启；后端与数据库不兼容时需配套回滚，不覆盖新产生的生产数据。

常见问题：502 检查服务及 IAM_API_URL，403 检查权限与代理来源，413 检查请求体/文件限制，静态资源 404 检查完整构建产物。后端数据库迁移、生产配置和真实联调均需实际验收；本文为部署模板，不代表已上线。
