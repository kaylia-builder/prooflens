# ProofLens × Lucid：交付验收与重做

## 定位

在已有的 Agent 数字服务交易上增加交付验收和补救流程。第一版只做研究报告的
结构化来源数量和声明日期检查，不判定报告事实是否正确，也不声称解决自动仲裁。

Lucid 已有预算、支付策略和交易追踪，新增价值集中在购买约定、交付不符、重做和证据。
这是一项待验证的产品假设；开源框架的存在不代表客户付费意愿已得到验证。

## 运行

```bash
npm ci
npm run demo:lucid
npm test
npm run start:lucid
```

`demo:lucid` 使用 Hono 的 in-process HTTP 请求，经过真实 Lucid 路由、输入验证和
entrypoint handler。它不启动监听端口。`start:lucid` 启动 `127.0.0.1:4174`，
可通过 `LUCID_PORT` 改端口。浏览器工作台运行在该端口首页；4173 仍为原有支付策略演示。
钱包设置、RegisterData 存证与公开部署步骤见 `runbook.md`。

## 接口

| 方法与路径 | 用途 |
| --- | --- |
| `GET /health` | Lucid 健康检查 |
| `GET /.well-known/agent-card.json` | Lucid 服务发现；不代表已在 Concordium 注册 |
| `GET /assurance/public-key` | 当前进程的 Ed25519 公钥 |
| `POST /entrypoints/agree-contract/invoke` | 固定验收约定并创建订单 |
| `POST /entrypoints/deliver-report/invoke` | 提交初次或重做报告，执行验收 |
| `POST /entrypoints/request-rework/invoke` | 首次验收失败后请求一次重做 |
| `POST /entrypoints/inspect-order/invoke` | 导出签名证据快照 |

所有调用体使用 Lucid 格式 `{"input": {...}}`；返回结果位于 `output`。

创建约定示例：

```json
{
  "input": {
    "topic": "Agent commerce research",
    "minimumSources": 3,
    "publishedOnOrAfter": "2026-11-01"
  }
}
```

返回 `orderId`、`accessToken` 和 `proof`。后续请求均需携带这两个访问字段。
`deliver-report` 另外需要 `report`：

```json
{
  "title": "Research report",
  "summary": "Report body",
  "sources": [
    { "url": "https://example.com/a", "publishedOn": "2026-11-20" }
  ]
}
```

这是一个故意不足三个来源的报告。演示脚本包含完整的失败和修正案例。

## 状态与验收

1. `AWAITING_DELIVERY`：等待初次交付。
2. 初次合格 → `ACCEPTED`；不合格 → `REWORK_AVAILABLE`。
3. 请求重做 → `REWORK_REQUESTED`。
4. 重做合格 → `ACCEPTED`；仍不合格 → `ESCALATED`，等待人工处理。

每个订单最多一次重做。禁止在接受后覆盖报告、在请求重做前再次交付，以及重复请求重做。
来源 URL 去掉 fragment 后去重；不同 URL 不保证来自独立出版方。
声明日期必须是真实日历日期，并且大于等于约定的最早日期。报告主题只记录，不自动检验相关性。

## 证据和信任边界

- 快照覆盖约定、约定哈希、报告、验收结果、状态和带前序哈希的事件序列。
- Ed25519 签名证明持有对应密钥的协调服务签署了快照，不证明双方 Agent 各自签署，
  也不证明内容属实或未删去其他历史。独立核验必须事先可信地固定公钥；不能仅信任快照自带公钥。
- CLI 演示/默认内存工厂使用临时密钥；正式本地服务将密钥和最多 1000 个订单持久化到
  `.prooflens/`，权限 0700/0600。仅支持单写进程；目前未加密。
- `accessToken` 是单订单管理令牌，演示客户端模拟买卖双方，并未实施双方独立身份与权限。
  不要公开分享令牌。服务默认只监听 loopback，响应禁止缓存，请求体上限 100 KB。
- 所有 entrypoint 当前免费。没有真实收款或退款。现已实现钱包辅助的测试网摘要存证与
  Registry 注册和 Badge 核验；真实测试网交易已完成，见 `testnet-anchor.md`、
  `agent-registration.md` 和 `badge-upgrade.md`。
  fixture 使用 `example.com`，未抓取来源内容；声明日期可被卖家伪造。

## 依赖与源码依据

独立应用使用 npm 稳定版，未修改上游 SDK：

- `@lucid-agents/core` 5.0.0
- `@lucid-agents/http` 4.0.0
- `@lucid-agents/hono` 1.0.2

检查过的上游提交：`3d9fa1d2ffef98efe4a0490e2434561799de41f4`。
源码参考保存在临时目录，项目通过 package-lock 固定实际 npm 依赖。
Lucid 采用 MIT 许可，保留安装包中的许可证。

上游固定的旧 Hono/Zod 以及 viem 引入的 ws 触发了 npm audit。
本项目通过明确 overrides 使用 Hono 4.13.23、Zod 4.6.7、ws 8.23.1，
并使用 Node adapter 2.1.11。Concordium SDK 引入的 uuid 已 override 至 11.1.1。
升级后的兼容性由本项目演示和测试验证，
不表示上游所有 SDK 功能均已覆盖。

## 接下来优先做

1. 已完成公开部署、钱包设置、真实测试网存证、Agent 注册和完整 Badge 核验。
2. 分离买家/卖家身份和权限，改用多进程事务存储和生产密钥管理。
   Lucid 自带的 ERC-8004 身份能力不等同于 Concordium 注册。
3. 增加独立的卖家 Agent，通过 HTTP 完成重做；当前卖家由确定性 fixture 模拟。
4. 在现有可视化演示上连接一条明确支持的测试网支付路径。
   Lucid 当前支付文档列出 EVM/Solana，不能仅修改 network 字段就宣称支持 Concordium。

验收通过是本地工作流事件，不自动触发退款或释放托管资金。
