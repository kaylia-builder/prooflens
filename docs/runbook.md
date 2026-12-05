# 本地运行与测试网上线

## 启动

推荐 Node.js 24。
`.env.example` 仅列出可配置项；当前启动命令不自动加载 `.env`，请通过 shell 或部署平台设置环境变量。

```bash
npm ci
npm test
npm run start:lucid
```

打开 `http://127.0.0.1:4174`。端口占用时使用 `LUCID_PORT=4175 npm run start:lucid`。
启动命令编译浏览器脚本。原支付策略演示仍通过 `npm start` 在 4173 运行。

订单、签名密钥、注册 Card 和已验证链上记录写入 `.prooflens/`。
目录权限 0700，文件权限 0600，已加入 Git/Docker 忽略列表。数据未加密，
备份时应作为私密运行数据处理。当前持久化只支持单写进程；不要共用数据目录启动多个实例。

## 钱包设置：需要本人完成

1. 在 Chrome/Edge 按[官方说明](https://docs.concordium.com/en/mainnet/docs/browser-wallet/setup-browser-wallet.html)
   安装 Concordium Wallet for Web。
2. 选择 Testnet，完成账户设置并领取测试 CCD。
3. 在同一浏览器打开工作台，点击“连接测试网钱包”，在扩展中允许本站连接。

不要把助记词、私钥或钱包导出文件发到聊天或填入应用。连接账户不提交交易，
每笔交易仍需在钱包内签名。工作台拒绝主网、未设置账户和账户切换后的旧签名请求。

## 第一笔证据存证

完成“约定 → 失败交付 → 请求重做 → 验收通过”，连接钱包，点击“签名并提交存证”。
钱包中核对网络为 Testnet、交易类型为 RegisterData、内容为
`prooflens:v1:<orderId>:<SHA-256>`。交易消耗测试 CCD 手续费，不向卖家付款。

钱包返回哈希后只显示“等待链上确认”。点击“查询链上确认”，后端从官方节点
`grpc.testnet.concordium.com:20000` 检查网络 genesis、finalized、交易类型、
发送账户与登记数据字节。全部匹配才显示“链上已核验”。

未确认的哈希保存在本浏览器，刷新后可继续查询；仅成功核验结果写入服务数据。
原签名快照保持固定，链上确认单独保存，避免循环哈希。

## 公开部署与 Agent 注册

当前公网版本已部署到 [Cloudflare Workers + D1](cloudflare/setup.md)，
源码位于 https://github.com/kaylia-builder/prooflens。以下 Docker 流程是可选的本地托管路径。
部署需要公开 HTTPS 域名、持久磁盘、单副本，以及到官方 MCP/测试网 RPC 的出站网络。

```bash
docker build -t prooflens .
docker run --rm -p 4174:4174 -v prooflens-data:/data \
  -e PUBLIC_BASE_URL=https://your-actual-public-host prooflens
```

替换为真实域名。Docker 监听 0.0.0.0，本地直接运行默认只监听 loopback。
公开演示前应限制访问或隔离实例；单订单令牌与容量上限并非多用户权限系统。

设置真实 `PUBLIC_BASE_URL` 后重启服务：

1. 连接钱包，点击“准备注册资料”。官方 MCP 生成 Card，原始字节保存到 UUID URL。
2. 服务重新抓取公开 Card，确认字节与哈希，才允许钱包签名。
3. 点击“在钱包中注册”，使用官方 schema 编码 CIS-8004.register。
4. 取得注册 Token ID，填写后核验 owner、Active、Card URL 与 metadata_hash_hex。
5. 完整 Badge 还需在新版本 Card 中绑定铸造后的 token address、更新 URI/hash，并调用
   官方 `check_badge`。当前界面不会将注册记录核验称为完整 Badge 核验。

2026-12-03 官方测试网合约查询结果为 `12802,0`。构造交易使用官方 MCP 返回配置，
不混用主网合约。当前注册页面需要手动填写 Token ID，未自动解析铸造事件。

## 当前边界

卖家是浏览器内确定性 fixture；未接入支付、退款、来源真实性核实或双方独立身份认证。
单订单令牌管理双方演示操作，协调服务签名不是双方不可抵赖签名。
公网演示使用 D1 持久化；公开发布、真实测试网存证、Agent 注册与完整 Badge 核验均已完成。
生产密钥管理、双方独立权限和生产身份核验仍需进一步实施。

资料：[Agent Registry](https://docs.concordium.com/en/mainnet/how-to/integrations/agent-registry.html)、
[官方 MCP](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/mcp-service.html)、
[Concordium SDK](https://github.com/Concordium/concordium-node-sdk-js)。
