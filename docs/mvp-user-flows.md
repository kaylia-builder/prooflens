# Agent 售后 CRM｜MVP 用户流程

> **下一步：** 确认完整流程与案件状态；确认后再画页面线框图。

**可编辑视觉版：** [在 FigJam 查看完整流程](https://www.figma.com/board/SAeD5W6QRXW7qN01znpMDm)

| 项目 | 已确认边界 |
| --- | --- |
| 产品职责 | 只做售后协调，不负责真实购物能力 |
| 买家侧 | MVP 使用 Demo 买家 Agent |
| 商家侧 | 平台提供商家售后 Agent 与 Shopify 应用 |
| 用户设备 | 手机优先 |
| 商家设备 | 桌面优先，手机可应急审批 |

## 1. 用户端 MVP 流程

```mermaid
flowchart LR
    start(["提出购买要求"])
    buyerAgent["Demo 买家 Agent"]
    structureIntent["生成结构化意图"]
    mandate["生成授权范围"]
    signMandate{"确认并签名?"}
    placeOrder["Agent 完成下单"]
    importEvidence["导入意图与订单"]
    orderMatches{"订单符合意图?"}
    normalOrder(["订单正常"])
    showError["展示错误与证据"]
    showOptions["展示补救方案"]
    withinMandate{"在授权范围内?"}
    autoApprove["Agent 自动确认"]
    userApprove[/"用户手动批准"/]
    trackCase["跟踪退款或换货"]
    finalReceipt(["查看最终凭证"])

    start --> buyerAgent
    buyerAgent --> structureIntent
    structureIntent --> mandate
    mandate --> signMandate
    signMandate -->|"确认"| placeOrder
    placeOrder --> importEvidence
    importEvidence --> orderMatches
    orderMatches -->|"是"| normalOrder
    orderMatches -->|"否"| showError
    showError --> showOptions
    showOptions --> withinMandate
    withinMandate -->|"是"| autoApprove
    withinMandate -->|"否"| userApprove
    autoApprove --> trackCase
    userApprove --> trackCase
    trackCase --> finalReceipt
```

### 用户端关键页面

1. **购买要求：** 在 Demo 买家 Agent 中输入商品、预算、规格和时间。
2. **授权确认：** 查看结构化意图，签名 PurchaseIntent Mandate。
3. **错误通知：** 对比“要求 2TB”与“实际购买 1TB”。
4. **方案批准：** 查看退款、换货和补差价方案，只批准超出授权的动作。
5. **处理结果：** 跟踪状态，查看平台凭证与 Concordium 锚定结果。

## 2. 商家端 MVP 流程

```mermaid
flowchart LR
    install(["安装 Shopify 应用"])
    connectStore["连接测试商店"]
    setRules["设置售后规则"]
    receiveCase["收到售后案件"]
    verifyAgent["验证买家 Agent"]
    verifyMandate["验证用户授权"]
    inspectOrder["检查订单与库存"]
    checkPolicy["匹配退货政策"]
    generateOptions["生成补救方案"]
    riskGate{"需要人工审批?"}
    autoProcess["自动执行"]
    staffApprove[/"客服审批"/]
    updateShopify["更新 Shopify"]
    createReceipt["生成平台凭证"]
    anchorHash(["锚定摘要哈希"])

    install --> connectStore
    connectStore --> setRules
    setRules --> receiveCase
    receiveCase --> verifyAgent
    verifyAgent --> verifyMandate
    verifyMandate --> inspectOrder
    inspectOrder --> checkPolicy
    checkPolicy --> generateOptions
    generateOptions --> riskGate
    riskGate -->|"否"| autoProcess
    riskGate -->|"是"| staffApprove
    autoProcess --> updateShopify
    staffApprove --> updateShopify
    updateShopify --> createReceipt
    createReceipt --> anchorHash
```

### 商家端关键页面

1. **商店连接：** 安装应用并授权读取订单、商品、库存和售后数据。
2. **规则设置：** 设置自动退款金额、补差价上限和人工审批条件。
3. **案件队列：** 按金额、时限、风险和状态排序 Agent 售后请求。
4. **案件详情：** 查看购买意图、订单差异、授权范围和推荐方案。
5. **审计记录：** 查看 Shopify 执行结果、平台签名和 Concordium 哈希。

## 3. 双方交接点

| 交接点 | 买家侧提供 | 商家侧返回 |
| --- | --- | --- |
| 创建案件 | Agent Badge、PurchaseIntent Mandate、订单证据 | 案件编号与受理状态 |
| 提出方案 | 用户授权范围 | 退款、换货或补差价选项 |
| 确认执行 | 自动确认或用户批准 | Shopify 执行结果 |
| 完成案件 | 接收最终状态 | 平台审计凭证 |
| 验证结果 | 校验凭证内容 | Concordium 摘要哈希 |

## 4. 异常与争议流程

完整流程拆成三张图，避免身份、物流和支付恢复互相遮挡。

### 4.1 身份与授权失败

```mermaid
flowchart TD
    validationStart(["案件进入验证"])
    agentValid{"Agent 身份有效?"}
    blockAgent["阻止售后动作"]
    retryIdentity{"可重新验证?"}
    identityFix["更新 Agent 身份"]
    securityClose(["安全关闭案件"])
    mandateValid{"Mandate 有效?"}
    stopAction["停止自动执行"]
    requestSignature["请求用户重新签名"]
    userSigns{"用户完成签名?"}
    authClose(["授权取消案件"])
    readyReview(["进入方案评估"])

    validationStart --> agentValid
    agentValid -->|"否"| blockAgent
    blockAgent --> retryIdentity
    retryIdentity -->|"是"| identityFix
    identityFix --> agentValid
    retryIdentity -->|"否"| securityClose
    agentValid -->|"是"| mandateValid
    mandateValid -->|"否"| stopAction
    stopAction --> requestSignature
    requestSignature --> userSigns
    userSigns -->|"是"| mandateValid
    userSigns -->|"否"| authClose
    mandateValid -->|"是"| readyReview
```

处理原则：身份失败时不接触订单；授权失败时不执行任何退款、换货或补差价。

### 4.2 物流限制与商家争议

```mermaid
flowchart TD
    remedyStart(["请求补救"])
    canCancel{"仍可取消?"}
    cancelOption["提出取消退款"]
    shipped{"已经发货?"}
    returnEligible{"符合退货政策?"}
    waitDelivery["等待商品送达"]
    returnOption["提出退货换货"]
    policyException[/"客服例外审核"/]
    merchantAccepts{"商家接受?"}
    executeRemedy["执行补救方案"]
    requestEvidence["要求补充证据"]
    humanDispute[/"人工争议审核"/]
    disputeOutcome{"争议结果"}
    fullRemedy["完整退款或换货"]
    partialRemedy["部分退款或优惠"]
    rejectRemedy["维持拒绝"]
    recordOutcome(["记录最终结果"])

    remedyStart --> canCancel
    canCancel -->|"是"| cancelOption
    canCancel -->|"否"| shipped
    shipped -->|"是"| returnEligible
    shipped -->|"否"| policyException
    returnEligible -->|"是"| waitDelivery
    waitDelivery --> returnOption
    returnEligible -->|"否"| policyException
    cancelOption --> merchantAccepts
    returnOption --> merchantAccepts
    policyException --> merchantAccepts
    merchantAccepts -->|"是"| executeRemedy
    merchantAccepts -->|"否"| requestEvidence
    requestEvidence --> humanDispute
    humanDispute --> disputeOutcome
    disputeOutcome -->|"接受"| fullRemedy
    disputeOutcome -->|"部分接受"| partialRemedy
    disputeOutcome -->|"拒绝"| rejectRemedy
    executeRemedy --> recordOutcome
    fullRemedy --> recordOutcome
    partialRemedy --> recordOutcome
    rejectRemedy --> recordOutcome
```

处理原则：商家拒绝后不自动判责，必须保留原始购买意图、商品页面、实际 SKU、授权范围和沟通记录。

### 4.3 支付与 Shopify 状态不一致

```mermaid
flowchart TD
    executionStart(["开始执行方案"])
    topUpNeeded{"需要补差价?"}
    x402Payment["发起 x402 支付"]
    paymentConfirmed{"支付已确认?"}
    paymentRetry["等待或安全重试"]
    stopExecution(["停止执行"])
    shopifyAction["提交 Shopify 动作"]
    shopifyUpdated{"Shopify 已更新?"}
    freezeDuplicate["冻结重复操作"]
    idempotentRetry["幂等重试"]
    retrySucceeded{"重试成功?"}
    operationsReview[/"运营人工对账"/]
    reconcileRecords["修正双方状态"]
    createReceipt["生成平台凭证"]
    anchorReceipt(["锚定摘要哈希"])

    executionStart --> topUpNeeded
    topUpNeeded -->|"是"| x402Payment
    topUpNeeded -->|"否"| shopifyAction
    x402Payment --> paymentConfirmed
    paymentConfirmed -->|"否"| paymentRetry
    paymentRetry --> stopExecution
    paymentConfirmed -->|"是"| shopifyAction
    shopifyAction --> shopifyUpdated
    shopifyUpdated -->|"是"| createReceipt
    shopifyUpdated -->|"否"| freezeDuplicate
    freezeDuplicate --> idempotentRetry
    idempotentRetry --> retrySucceeded
    retrySucceeded -->|"是"| createReceipt
    retrySucceeded -->|"否"| operationsReview
    operationsReview --> reconcileRecords
    reconcileRecords --> createReceipt
    createReceipt --> anchorReceipt
```

处理原则：一旦支付成功但 Shopify 未更新，先冻结重复支付和重复退款，再用同一个幂等键恢复，不能让 Agent 自行重试付款。

## 5. 案件生命周期

| 阶段 | 状态 | 离开条件 |
| --- | --- | --- |
| 接收 | `RECEIVED`、`EVIDENCE_IMPORTED` | 订单与购买意图已齐全 |
| 验证 | `IDENTITY_BLOCKED`、`AUTH_BLOCKED`、`VALIDATED` | 身份与 Mandate 均有效 |
| 协商 | `OPTIONS_READY`、`WAITING_USER`、`WAITING_MERCHANT`、`DISPUTED` | 双方接受方案或争议结束 |
| 执行 | `PAYMENT_PENDING`、`SHOPIFY_PENDING`、`RECONCILIATION` | 支付与 Shopify 状态一致 |
| 结束 | `RESOLVED`、`REJECTED`、`CANCELLED` | 凭证已生成并完成哈希锚定 |

