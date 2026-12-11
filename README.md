<h1 align="center">Steven · 校园行政 AI 助手</h1>

<p align="center"><strong>从扫描资料到审批归档，统一处理标书、采购比价和库存盘点</strong></p>

<p align="center">
  <a href="https://b30179.github.io/mzx-steven-admin/windows-demo/"><strong>看 Windows 完整演示</strong></a> ·
  <a href="https://github.com/b30179/mzx-steven-admin/releases/latest"><strong>下载 Windows 便携包</strong></a> ·
  <a href="#windows-首次启动">首次启动与证书</a> ·
  <a href="https://b30179.github.io/mzx-steven-admin/#demo">在线体验采购比价</a> ·
  <a href="#三分钟演示">三分钟演示</a> ·
  <a href="#产品截图">产品截图</a> ·
  <a href="#系统设计">系统设计</a> ·
  <a href="#项目怎么做出来的">开发过程</a> ·
  <a href="#开发难点与复盘">开发难点</a> ·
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

<p align="center">
  <a href="https://b30179.github.io/mzx-steven-admin/walkthrough/"><img src="docs/showcase/quote-walkthrough.jpg" alt="播放脱敏采购比价录屏，查看报价预检、人工推荐和 Excel 版本" width="760"></a>
</p>

<p align="center"><a href="https://b30179.github.io/mzx-steven-admin/walkthrough/">播放带字幕的采购比价演示</a> · 可按章节跳转</p>

> Steven 为香港某中学把标书、比价和盘点放进同一个行政工作台。我们选择让 OCR 和 AI 处理资料提取与校对候选，让人负责确认与审批。以采购为例，系统会对齐多家报价、标出异常，再记录人工推荐和导出的每一版文件。

1. **30 秒看任务入口。** 从工作台指出三个模块和异常提醒，说明行政人员每天在哪继续处理事项。
2. **90 秒讲一次采购。** 打开 3 家供应商、5 个品项的比价案例，指出过期报价，再打开人工推荐表单，最后查看 Excel 版本历史。这个案例覆盖规则校验、人工决策和留档。
3. **60 秒讲一个难点和验证结果。** 挑下文一个案例，讲清当时遇到了什么、采取了什么措施、用什么证据验证，再补一句自己负责的部分。

在线版直接打开采购样例。先用「导入报价」看币种和有效期拦截，再用「人工推荐」选择有效供应商并填写理由，最后在「版本」中模拟追加 v4 并核对 v1–v3。页面使用固定脱敏样例，刷新后重置。 [在线体验采购比价](https://b30179.github.io/mzx-steven-admin/#demo) · [工作台原型源码](04-开发实现/docs/open-design/steven-dashboard-prototype.html)

## Windows 验收实录

在全新的 GitHub Windows runner 上，用正式发布的 v1.1.0 便携 ZIP 复跑验收。下方是 Edge 在应用重启后打开的脱敏业务记录。点击图片看原图。完整演示带普通话旁白和中文字幕，从三个模块讲到 Codex 的开发协作、遇到的困难和验收。 [播放完整演示](https://b30179.github.io/mzx-steven-admin/windows-demo/) · [七张原图与验收记录](docs/showcase/windows-portable-validation.md#浏览器实拍)

<table>
  <tr>
    <th scope="col">标书 · 模板预览与审批</th>
    <th scope="col">采购 · 三家比价与人工推荐</th>
    <th scope="col">库存 · 盘点差异与人工补货</th>
  </tr>
  <tr>
    <td><a href="docs/showcase/windows-media/tender-detail.png"><img src="docs/showcase/windows-media/tender-detail.png" alt="Windows 标书模板预览与审批结果" width="280"></a></td>
    <td><a href="docs/showcase/windows-media/quote-detail.png"><img src="docs/showcase/windows-media/quote-detail.png" alt="Windows 采购比价矩阵和人工推荐" width="280"></a></td>
    <td><a href="docs/showcase/windows-media/inventory-detail.png"><img src="docs/showcase/windows-media/inventory-detail.png" alt="Windows 库存差异与人工确认的补货量" width="280"></a></td>
  </tr>
  <tr>
    <td><a href="docs/showcase/windows-media/tender-versions.png">Word v1 / v2</a></td>
    <td><a href="docs/showcase/windows-media/quote-scan-review.png">扫描复核</a> · <a href="docs/showcase/windows-media/quote-versions.png">Excel v1 / v2</a></td>
    <td><a href="docs/showcase/windows-media/inventory-versions.png">Excel v1 / v2</a></td>
  </tr>
</table>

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

## 项目怎么做出来的

团队先把校务处的实际操作写成需求和验收条件，再按阶段把开发任务交给 **Codex**。工作台的页面布局与交互先用 **Open Design** 做原型。Codex 根据原型实现 Next.js 页面，接上 FastAPI、业务规则和测试。每阶段的范围、业务取舍和验收结论由项目负责人确认。

| 阶段 | 我们怎么给工具派任务 | 这一阶段交付什么 |
| --- | --- | --- |
| **定义范围** | 给 Codex 项目规范、当前实施方案和本轮任务书，写清完成条件、业务限制及要提交的验证证据。首轮只做项目骨架和工作台。 | 可启动的前后端骨架，统一的 API、权限与审计边界，以及阶段测试记录。 |
| **设计与实现** | 给 Open Design 一份 brief，说明目标用户、页面入口、待办信息和复核交互。将产出的原型和组件说明交给 Codex 接入真实路由与数据。 | 工作台设计原型，以及接上 FastAPI 脱敏数据的 Next.js 页面。 |
| **逐模块交付** | 先建立共享底座，再分轮推进采购比价、标书文书和库存盘点。给 Codex 的每轮任务都从数据模型和 API 写到页面、审批、导出与审计。 | 能完整操作的模块、脱敏样例、自动化测试和阶段验收结果。 |
| **人工验收与迭代** | 人在浏览器里用脱敏样例走正常流程和异常流程。发现问题后，把触发步骤、实际结果、预期行为和回归范围交回 Codex。 | 可复现的修复记录，以及 PostgreSQL 持久化、独立审批和重启恢复等验收证据。 |

### 实际怎么把任务交给 Agent

以采购比价为例，在项目目录中把任务书和现有代码交给 Codex，再明确这一轮的范围、规则和验收方式。下面是根据项目任务书和验收记录整理的派工示例。

> 先读项目规范、采购比价阶段任务书和现有实现，检查可以复用的权限、审批与审计逻辑。这轮完成采购比价。用 3 家脱敏供应商、5 个品项演示统一比价，校验缺项、币种和有效期，并保留人工推荐的理由。覆盖正常审批、自审拒绝和未审批导出拒绝。完成后交付变更清单、测试结果和浏览器复核步骤。

一次实际回归中，工作台能打开，复核按钮却没有响应。实施记录定位到 Next.js 开发环境的来源限制，修复后用 Edge 重新走一遍「继续处理 → 打开复核抽屉 → 确认 → 出现已记录提示」。验收按这条用户可见的操作链复测。 [工作台回归记录](05-测试验收/Steven_Phase1_smoke_report_v1_2026-07-16.md)

**开发时**，Codex 根据任务书改代码、补测试和整理证据。**使用时**，Steven 的 FastAPI 后端调用 PaddleOCR 和 DeepSeek 辅助提取与校对，业务记录由操作员确认，审批由独立审批人完成。

[开工指令](02-实施任务/01-总规划/给Codex的开工指令_2026-07-16.md) · [Codex 实施任务书](02-实施任务/01-总规划/Steven_Codex实施任务书_v3_2026-07-16.md) · [Open Design Brief](04-开发实现/docs/open-design-steven-dashboard-brief.md) · [项目复盘](90-审计记录/Steven_项目收官经验蒸馏_v1_2026-07-19.md)

## 开发难点与复盘

### 扫描件能读出字，报价明细却可能归错供应商

复盘记录里出现过识别漏掉供应商、品名错字、把多家报价合成一份的情况。团队将处理拆成文字提取、业务字段映射和人工复核。PaddleOCR 保留识别文字与证据，报价结构化用专用 JSON Schema 限定字段，候选先进入待复核区。操作员确认后才写入正式报价，识别或模型调用失败则保留明确的失败状态。

验收分别检查文字提取和业务写入。一次本机脱敏 OCR 测试返回 **314 个字符和 14 条证据**，另有结构化字段约束与候选确认测试。这类案例的经验是，验收要核对品项、供应商归属和金额，单看文字识别结果容易漏掉业务错误。 [OCR／AI 增量验收](05-测试验收/Steven_全项目整体验收报告_v1_2026-07-17.md#82-d2-s1s2-ocrai-增量验收) · [OCR／AI 测试](04-开发实现/apps/api/tests/test_d2_ocr_ai_pipeline.py)

### 多次导出如何避免覆盖旧文件

同一事项可能被并发导出。版本号要保持唯一，文件写好但数据库登记失败时，也要能判断当前状态。实现先预留版本号，再写文件、校验摘要并标记可用。失败的版本号保留，已写出的文件可通过对账补全登记。

应用层合同测试模拟 **10 路并发导出**，得到 10 个唯一版本。故障注入还覆盖了文件写好后登记失败，经对账恢复为可用的情况。应用重启后读取审批和历史文件的结果另见本机 PostgreSQL 整体验收。 [并发与故障注入记录](05-测试验收/Steven_P0B_验收报告_v1_2026-07-16.md) · [整体验收报告](05-测试验收/Steven_全项目整体验收报告_v1_2026-07-17.md)

### Windows 上如何可靠地启动交付包

便携演示遇到过日志路径乱码、服务等待超时，以及部分运行组件的路径限制。启动脚本将中文路径处理和运行目录检查集中起来，按健康检查等待服务就绪，并在进程提前退出时保留诊断日志。重复启动时，脚本先检查已有实例的健康状态。

历史便携包在独立目录验证了初始化、重复启动和停止，也验证了运行状态文件缺失时的停止流程。这个案例说明，开发机能跑通之后，还需要从交付者视角检查一次解压、初始化、启停和错误恢复。 [交付复盘](90-审计记录/Steven_项目收官经验蒸馏_v1_2026-07-19.md) · [便携启动脚本](04-开发实现/scripts/portable/Start-StevenPortable.ps1)

<details>
<summary>常见追问与回答思路</summary>

**为什么把 AI 放在人工确认之前？** 扫描资料格式不统一，AI 能减少字段录入和初步校对工作。金额校验、审批权限与状态迁移用确定性的业务规则，选商、补货和审批由人负责。

**怎样证明交付结果有效？** 选一个完整案例，先展示正常流程，再展示一个失败分支，例如提交人尝试自审。最后打开测试或验收记录，说明在哪种环境、用什么样本验证了什么。

**如果再做一轮，优先改进什么？** 增加不同版式的脱敏扫描样本，把文字识别、供应商分组和字段映射分别验收。当前 Windows 包已用真实浏览器复验三模块审批、采购扫描确认和历史文件下载。

</details>

## 验收与源码

Windows x64 便携包使用「某中学」脱敏资料，自带独立 PostgreSQL 和离线 OCR 模型。v1.1.0 的独立 Windows runner 验收覆盖三个模块的审批、双版本导出和重启回查。 [下载最新版](https://github.com/b30179/mzx-steven-admin/releases/latest) · [历史验收与 SHA-256](docs/showcase/windows-portable-validation.md)

### Windows 首次启动

1. 从 Release 的 **Assets** 下载 `Steven-Portable-Windows-x64.zip`，解压到本机可写目录。双击 `Initialize.cmd`，完成后双击 `Start.cmd`。等窗口显示 `ready` 和登录地址。
2. 首次打开 [本机登录页](https://localhost:15443/login) 时，Edge 若显示「你的连接不是专用连接」或 `NET::ERR_CERT_AUTHORITY_INVALID`，先核对地址是 `https://localhost:15443/login`。在刚解压的同一目录运行 `TrustHttps.cmd`。如果 Windows 弹出证书确认，确认来源是刚启动的 Steven 便携包后再选择信任。脚本将本包生成的本机 CA 加入**当前 Windows 用户**的信任库。
3. 脚本显示证书已受信任后，重新打开登录页。如果仍提示证书错误，关闭浏览器后重开，确认脚本和启动服务来自同一份包。受管电脑禁止安装时，联系管理员处理，保留浏览器的证书保护。
4. 两个演示账号的登录信息在包内 `README.txt`。操作员提交文书，独立审批员批准，再切回操作员，在同一条文书中生成并下载正式 Word。

想核对 OCR 怎么验、哪些字段必须由人确认，可以先看一页验收证据。 [OCR 与人工确认验收](docs/showcase/quote-ocr-evidence.md)

这是使用脱敏数据运行的本机 Demo。仓库提供三模块工作台和后端源码，在线版提供采购原型。采购评测记录了六份样例的 PaddleOCR 文本覆盖和 DeepSeek 字段匹配，含需要人工修正的品名示例。 [工作台源码](04-开发实现/apps/web/) · [报价字段实测](docs/showcase/quote-field-evaluation.md)

| 已有验证 | 核对入口 |
| --- | --- |
| OCR 上传校验、报价结构字段约束和文书规则提取 | [OCR / AI 测试](04-开发实现/apps/api/tests/test_d2_ocr_ai_pipeline.py) |
| 采购导入并发、重复审批和导出版本唯一性 | [持久化与并发测试](04-开发实现/apps/api/tests/test_p0b_persistence_concurrency.py) |
| 库存差异计算、人工补货确认和追加式 Excel 导出 | [库存业务测试](04-开发实现/apps/api/tests/test_s3_inventory.py) |
| 历史全项目审批、PostgreSQL 持久化与恢复记录 | [项目验收报告](05-测试验收/Steven_全项目整体验收报告_v1_2026-07-17.md) |

[业务模块源码](04-开发实现/apps/api/app/modules/steven/) · [技术与运行说明](04-开发实现/README.md) · [许可证](LICENSE)
