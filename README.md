<h1 align="center">Steven · 校园行政 AI 助手</h1>

<p align="center"><strong>从扫描资料到审批归档，统一处理标书、采购比价和库存盘点</strong></p>

<p align="center">
  <a href="#三分钟演示">三分钟演示</a> ·
  <a href="#产品截图">产品截图</a> ·
  <a href="#系统设计">系统设计</a> ·
  <a href="#验收与源码">验收与源码</a>
</p>

<p align="center">
  <a href="https://nextjs.org/"><img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-173c3e?logo=nextdotjs&logoColor=white"></a>
  <a href="https://fastapi.tiangolo.com/"><img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-Python-087f73?logo=fastapi&logoColor=white"></a>
  <a href="https://www.postgresql.org/"><img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-336791?logo=postgresql&logoColor=white"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/License-MIT-526573"></a>
</p>

香港某中学的行政工作里，同一批资料常常要从扫描件抄到表格，再整理成审批单和正式文件。采购要核对几家供应商的报价是否齐全、有效，盘点要对照账面与实物，审批后还要找回当时确认的那一版。Steven 把这些操作放进同一个工作台，让操作员能看到待办、继续处理，并回查每次确认和导出。

<p align="center">
  <a href="05-测试验收/phase1-steven-dashboard-open-design.png"><img src="05-测试验收/phase1-steven-dashboard-open-design.png" alt="工作台显示待审文书、待补报价、低库存和最近导出" width="880"></a>
</p>

<p align="center"><sub>工作台实拍 · 待审文书、待补报价、低库存和最近活动</sub></p>

## 解决了什么问题

| 业务 | 手工处理的难点 | Steven 的做法 |
| --- | --- | --- |
| **标书与文书** | 扫描件要手抄，套用旧模板容易漏填日期、预算和条款。 | 提取字段并运行规则校验，逐条复核校对建议，审批后保存正式 Word 版本。 |
| **采购比价** | 各家报价格式不同，容易把过期、缺项和不同币种的报价一起比较。 | 对齐采购品项，校验报价状态，用确定性规则计算金额，保留人工推荐理由与审批意见。 |
| **库存盘点** | 账面与实物要逐项核对，补货建议和最后确认的数量容易混在一起。 | 预检导入表，计算账实差异和补货建议，独立记录人工确认量并导出盘点表。 |

## 三分钟演示

> Steven 为香港某中学把标书、比价和盘点放进同一个行政工作台。我们选择让 OCR 和 AI 处理资料提取与校对候选，让人负责确认与审批。以采购为例，系统会对齐多家报价、标出异常，再记录人工推荐和导出的每一版文件。

1. **30 秒看任务入口。** 从工作台指出三个模块和异常提醒，说明行政人员每天在哪继续处理事项。
2. **90 秒讲一次采购。** 打开 3 家供应商、5 个品项的比价案例，指出过期报价，再打开人工推荐表单，最后查看 Excel 版本历史。这个案例覆盖规则校验、人工决策和留档。
3. **60 秒解释工程设计。** 讲清 AI 候选如何经人工确认才写入、为什么提交人与审批人分开，以及应用重启后如何找回审批记录和导出版本。

从 GitHub 文件页下载 HTML 后，可直接在浏览器打开。采购原型内可点击一条事项，再操作「导入报价」「人工推荐」「版本」。页面数据为脱敏演示样例。 [采购比价原型](04-开发实现/docs/open-design/steven-s2-quote-prototype.html) · [工作台原型](04-开发实现/docs/open-design/steven-dashboard-prototype.html)

## 产品截图

### 标书与文书

文书可以从模板或扫描件开始。后端校验截止日期、预算、重复供应商和未替换占位字段。校对候选由操作员逐条接受或忽略，批准后生成正式 Word，并保留版本历史。

<p align="center">
  <a href="docs/showcase/tender-export.png"><img src="docs/showcase/tender-export.png" alt="审批后导出的脱敏文书，包含事项、预算、截止日期和供应商" width="820"></a>
</p>

<p align="center"><sub>正式 Word 导出节选 · 显示经过审批的文书字段与供应商范围</sub></p>

<details>
<summary>查看人工复核记录</summary>
<p align="center">
  <a href="05-测试验收/phase1-review-drawer.png"><img src="05-测试验收/phase1-review-drawer.png" alt="工作台提示人工复核动作已记入审计历史" width="700"></a>
</p>
<p align="center"><sub>早期工作台实拍 · 人工复核动作已写入历史记录</sub></p>
</details>

### 采购比价

采购事项先确定品项和规格，再把供应商报价对齐到同一张表。系统检查缺项、币种和有效期，计入供应商级运费与税费。出现阻断项时，由操作员修正后重新处理。推荐、审批和正式导出有各自的操作记录。

<p align="center">
  <a href="docs/showcase/quote-comparison.png"><img src="docs/showcase/quote-comparison.png" alt="采购比价原型显示三家供应商五个品项的报价矩阵和过期警告" width="880"></a>
</p>

<p align="center"><sub>原型截图 · 3 家供应商 × 5 个品项，过期报价触发完整比价阻断</sub></p>

<table>
  <tr>
    <th scope="col">导入预检</th>
    <th scope="col">人工推荐</th>
    <th scope="col">导出版本</th>
  </tr>
  <tr>
    <td align="center"><a href="docs/showcase/quote-import-check.png"><img src="docs/showcase/quote-import-check.png" alt="原型检查报价币种、有效期和运费" width="275"></a></td>
    <td align="center"><a href="docs/showcase/quote-human-review.png"><img src="docs/showcase/quote-human-review.png" alt="原型的人工推荐表单，供应商初始为空" width="275"></a></td>
    <td align="center"><a href="docs/showcase/quote-version-history.png"><img src="docs/showcase/quote-version-history.png" alt="原型列出 Excel 导出的 v1、v2 和 v3" width="275"></a></td>
  </tr>
</table>

<details>
<summary>查看 OCR 使用的双语扫描样本</summary>
<p align="center">
  <a href="05-测试验收/Steven_Demo_D0_样本预览/03_supplier_c_bilingual_table.png"><img src="05-测试验收/Steven_Demo_D0_样本预览/03_supplier_c_bilingual_table.png" alt="脱敏双语报价扫描件，含币种、有效期、五项报价及供应商级运费和税费" width="520"></a>
</p>
<p align="center"><sub>OCR 验收输入样本 · 品项、规格、数量、单价和金额分列</sub></p>
</details>

### 库存盘点

系统预检重复 SKU、非负整数和库位等字段，再按账面量、实盘量和安全库存计算差异及补货建议。验收样例中，白板笔账面 **15**、实盘 **7**、差异 **−8**。系统建议补货 **18**，操作员说明偏离原因后确认 **20**，两列都随正式盘点表导出。

<p align="center">
  <a href="docs/showcase/inventory-export.png"><img src="docs/showcase/inventory-export.png" alt="库存 Excel 导出含账面量、盘点量、差异、系统建议量和人工确认量" width="880"></a>
</p>

<p align="center"><sub>实际脱敏 Excel 导出节选 · 已审批，v1</sub></p>

## 系统设计

```mermaid
flowchart TD
    Workbench["Next.js 工作台"] --> API["FastAPI · 会话、权限与业务入口"]
    API --> Intake["PaddleOCR / DeepSeek · 提取与校对候选"]
    Intake --> Confirm["操作员确认 · 规则校验"]
    API --> Confirm
    Confirm --> Data["PostgreSQL · 业务状态与审计"]
    Data --> Approval["独立审批"]
    Approval --> Export["Word / Excel · 追加版本"]
```

| 工程问题 | 实现取舍 |
| --- | --- |
| **识别错误怎么控制？** | PaddleOCR 负责扫描件文字提取，DeepSeek 用于文书校对和报价字段结构化。候选先进入待复核区，报价 Schema 只接收允许的字段，确认时才写入业务记录。 |
| **双击提交或多人同时操作怎么办？** | 用数据库约束和事务保护正式写入。采购导入、审批和导出分别有并发测试，业务改动和审计写入一起处理。 |
| **怎么证明某份文件对应当时的决定？** | 服务端校验事项的审批状态，正式文件追加版本，保留生成记录。验收覆盖重启后读取业务状态、审批记录和历史导出。 |

## 验收与源码

这是使用脱敏数据完成的本机 Demo。公开仓库提供后端、设计原型与验收资料。完整工作台运行需要配套前端和本机环境。

| 已有验证 | 核对入口 |
| --- | --- |
| OCR 上传校验、报价结构字段约束和文书规则提取 | [OCR / AI 测试](04-开发实现/apps/api/tests/test_d2_ocr_ai_pipeline.py) |
| 采购导入并发、重复审批和导出版本唯一性 | [持久化与并发测试](04-开发实现/apps/api/tests/test_p0b_persistence_concurrency.py) |
| 库存差异计算、人工补货确认和追加式 Excel 导出 | [库存业务测试](04-开发实现/apps/api/tests/test_s3_inventory.py) |
| 三个业务模块的独立审批、PostgreSQL 持久化和应用重启恢复 | [项目验收报告](05-测试验收/Steven_全项目整体验收报告_v1_2026-07-17.md) |

[业务模块源码](04-开发实现/apps/api/app/modules/steven/) · [技术与运行说明](04-开发实现/README.md) · [许可证](LICENSE)
