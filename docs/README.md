# 合作商端现行文档

更新时间：2026-12-03。只维护以下现行入口，不在本仓库重复保存旧版设计或分阶段整改记录。

| 文档 | 用途 |
| --- | --- |
| [项目 README](../README.md) | 架构、开发、部署、会话与公共 UI 规范 |
| [部署与运维指南](deployment.md) | 生产部署、配置、systemd / PM2 服务管理、验收、升级回滚及故障排查 |
| [业务与技术说明](../../huoyan-iam-bidding/docs/tender/partner-workspace-implementation.md) | 现行模块、业务规则、数据模型及 API |
| [统一设计中心](../../huoyan-iam-bidding/docs/tender/design/index.html) | 现行 HTML 原型，设计示例不代表业务数据 |
| [设计清单](../../huoyan-iam-bidding/docs/tender/design/README.md) | 页面及状态索引 |
| [验收与待处理](../../huoyan-iam-bidding/docs/tender/合作商工作台整体收尾验收.md) | 已实施范围、实测记录和待确认事项 |

业务和界面变更时直接更新对应现行文档；接口以 Go .api 定义、数据库以 Ent Schema、页面以 Next.js 源码为准。不得另建“新版”“第 N 批”重复说明，也不得将未通过的联调或视觉核验写成已验收。
