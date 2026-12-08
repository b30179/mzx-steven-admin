<h1 align="center">Steven · 校园行政 AI 助手</h1>

<p align="center"><strong>处理标书、供应商报价和库存盘点，并保留复核、审批与导出记录</strong></p>

<p align="center">
  <a href="https://nextjs.org/"><img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-173c3e?logo=nextdotjs&logoColor=white"></a>
  <a href="https://fastapi.tiangolo.com/"><img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-Python-087f73?logo=fastapi&logoColor=white"></a>
  <a href="https://www.postgresql.org/"><img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-336791?logo=postgresql&logoColor=white"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/License-MIT-526573"></a>
</p>

<p align="center">
  <a href="#解决了什么问题">解决了什么问题</a> ·
  <a href="#功能截图">功能截图</a> ·
  <a href="#关键设计">关键设计</a> ·
  <a href="#演示与源码">演示与源码</a>
</p>

## 解决了什么问题

香港某中学的行政人员收到扫描件、Word 文书和供应商报价后，要逐份抄录字段、核对不同表格，再整理成可审批的材料。盘点时还要对照账面与实物数量，确认哪里缺货。审批完成后，需要查得出当时确认了哪些内容、对应哪一版文件。

Steven 把资料录入、业务校验、人工复核、独立审批和文件导出放进同一个工作台。操作员可以看到待审文书、未补齐的报价和低库存提醒，并从同一入口继续处理。

<p align="center">
  <img src="05-测试验收/phase1-steven-dashboard-open-design.png" alt="工作台总览，显示待审文书、待补报价、低库存和最近导出" width="880">
</p>

<p align="center"><sub>工作台实拍 · 待办、异常提醒和最近活动</sub></p>

## 功能截图

### 标书与文书

套用旧模板容易漏填日期、预算或占位字段，扫描件里的条款也需要逐项核对。Steven 用 OCR 提取文书信息，校验必填项与业务规则，再给出逐条可接受或忽略的 AI 校对建议。审批通过后生成正式 Word，历次导出均可回查。

<p align="center">
  <img src="05-测试验收/phase1-review-drawer.png" alt="工作台提示人工复核已记入审计历史" width="756">
</p>

<p align="center"><sub>工作台实拍 · 文书人工复核后，界面提示结果已记入审计历史</sub></p>

### 采购比价

供应商的报价表格式不同，有时还缺项、过期或币种不一致。Steven 把报价整理为统一品项的对照表，按规则计算金额并提示异常。演示案例把 **3 家供应商的 5 个品项**放在同一张矩阵里。操作员填写推荐和依据，审批后导出 Excel。

<p align="center">
  <img src="docs/showcase/quote-comparison.png" alt="采购比价原型，显示三家供应商五个品项的报价矩阵及过期报价提示" width="880">
</p>

<p align="center"><sub>交互原型截图 · 过期报价会阻断完整比价，界面保留人工推荐入口</sub></p>

### 库存盘点

手工对照库存表和实物数量容易漏记差异，补货数量也需要有人确认。Steven 预检导入的 Excel，计算账实差异、标记低库存并给出补货建议。演示盘点里，白板笔账面 **15**、实盘 **7**，系统建议订货 **18**，操作员确认补货 **20**。系统记录两个数量，审批后随盘点表导出。

<p align="center">
  <img src="docs/showcase/inventory-export.png" alt="盘点导出节选，显示账面量、实盘量、差异和人工确认补货量" width="880">
</p>

<p align="center"><sub>实际脱敏 Excel 导出节选 · 已审批，第 1 版</sub></p>

## 关键设计

```mermaid
flowchart LR
    A["扫描件 / 表格"] --> B["提取字段 / 导入预检"]
    B --> C["人工复核与入库"]
    C --> D["独立审批"]
    D --> E["版本化导出"]
```

- **AI 输出先进入待复核区。** PaddleOCR 用于文书和报价扫描件，DeepSeek 辅助文书校对和报价结构化。操作员可以修订或拒绝候选，供应商推荐和补货确认由人工完成。
- **审批权限由服务端校验。** Next.js 工作台通过 FastAPI 访问业务模块。三个模块共用 PostgreSQL 会话、角色权限和审计记录，提交人与审批人职责分离。
- **记录在重启后可恢复。** 验收报告记录了应用重启后从 PostgreSQL 恢复业务状态、审批记录和导出历史的结果。

## 演示与源码

这是使用脱敏样本的本机 Demo。公开仓库提供后端、设计原型和文档，完整工作台演示需要配套的前端和本机运行环境。

| 入口 | 内容 |
| --- | --- |
| [工作台原型](04-开发实现/docs/open-design/steven-dashboard-prototype.html) · [采购比价原型](04-开发实现/docs/open-design/steven-s2-quote-prototype.html) | 下载 HTML 后用浏览器打开。比价原型支持查看异常、试填人工推荐和查看版本。 |
| [FastAPI 业务模块](04-开发实现/apps/api/app/modules/steven/) · [后端测试](04-开发实现/apps/api/tests/) | 文书、比价、库存和人工确认流程的实现及测试。 |
| [技术与运行说明](04-开发实现/README.md) · [整体验收报告](05-测试验收/Steven_全项目整体验收报告_v1_2026-07-17.md) | 本地环境配置、业务流程及验证记录。 |
