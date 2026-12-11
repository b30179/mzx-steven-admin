# Steven Windows 便携包验收

在全新的 GitHub Actions Windows runner 上直接下载 Release 候选 ZIP。解压前校验 ZIP 的 SHA-256，解压时逐一校验清单中的 **42,183 个文件**。发布资产保留该 ZIP。 [Windows Release](https://github.com/b30179/mzx-steven-admin/releases/tag/v1.1.0) · [GitHub Actions 复验](https://github.com/b30179/mzx-steven-admin/actions/runs/48588382603) · [验收回执](https://github.com/b30179/mzx-steven-admin/releases/download/v1.1.0/windows-receipt.json)

| 运行项 | 验收值 |
| --- | --- |
| Windows 镜像 | `win25-vs2026` · `20261129.326.1` |
| 浏览器与登录 | Microsoft Edge · 受信任的本机 HTTPS · Secure / HttpOnly 会话 Cookie |
| 数据库 | 本包独立 PostgreSQL · Alembic `20260718_0016` |
| OCR 与结构化候选 | 离线 PaddleOCR · 默认演示候选 |
| ZIP SHA-256 | `10dff5e0f87be7abf335dc59740acd468efb0928d48133bef07ec4aa2d8bd3a4` |

## 浏览器走查

操作员和审批人分别登录。三模块都完成提交、退回、重提和审批。验收脚本通过同源会话检查自审和审批前正式导出均被服务端拒绝。审批后从界面各生成两版，通过下载逐份打开 Word 或 Excel 内容，核对业务标识。停止并重新启动应用后，再核对审批状态、审计和旧文件 SHA-256。

| 模块 | 完成的业务操作 | 下载检查 |
| --- | --- | --- |
| 标书 | 使用脱敏模板预览，退回后修订文本并重新预览、提交 | Word v1、v2 |
| 采购 | 三家供应商 × 五个品项，人工推荐后提交审批 | Excel v1、v2 |
| 库存 | 核对账面 15 与实盘 7 的差异，人工把补货量修订为 19 | Excel v1、v2 |

采购另验收了扫描复核。真实本机 PaddleOCR 生成待复核候选，正式报价为空。缺项和币种冲突均被拒绝，操作员从复核页确认后写入五条报价。再加入一份过期报价，确认完整比价被阻断。独立版本有各自的编号和下载文件名，相同的导出内容可以得到相同的文件哈希。 [验收脚本](../../04-开发实现/scripts/accept_windows_portable.py) · [六份报价的真实 OCR / DeepSeek 评测](quote-field-evaluation.md)

## 浏览器实拍

使用同一 SHA-256 的 v1.1.0 ZIP 在新 Windows runner 上复跑并采集。完整演示使用应用重启后的三段录屏，并加入普通话旁白与同步字幕。模块截图也拍摄于应用重启之后，另一次同包复拍记录了采购人工确认前的表单。 [观看带旁白和章节的完整演示](https://b30179.github.io/mzx-steven-admin/windows-demo/) · [三模块采集记录](https://github.com/b30179/mzx-steven-admin/actions/runs/48591792499) · [采购复核补拍记录](https://github.com/b30179/mzx-steven-admin/actions/runs/48592891933)

| 模块 | 浏览器原图 |
| --- | --- |
| 标书 | [模板预览与审批状态](windows-media/tender-detail.png) · [Word 版本](windows-media/tender-versions.png) |
| 采购 | [比价矩阵](windows-media/quote-detail.png) · [扫描待复核候选](windows-media/quote-scan-review.png) · [Excel 版本](windows-media/quote-versions.png) |
| 库存 | [盘点差异与补货](windows-media/inventory-detail.png) · [Excel 版本](windows-media/inventory-versions.png) |

## 本机运行

以下哈希对应 v1.1.0。首次安装、证书提示与操作员导出步骤见 [Windows 首次启动](../../README.md#windows-首次启动)。

1. 下载 Windows x64 ZIP，在 PowerShell 执行 `Get-FileHash .\Steven-Portable-Windows-x64.zip -Algorithm SHA256`，与上表核对。
2. 解压到本机可写目录，运行 `Initialize.cmd`，再运行 `Start.cmd`。如浏览器提示需要信任本包生成的回环证书，运行 `TrustHttps.cmd`，核对提示后手工确认。
3. 打开 `https://localhost:15443`。随包 `README.txt` 提供两个虚拟账号的操作说明。使用 `Verify.cmd` 自检，用 `Stop.cmd` 停止本包服务。
4. `samples/` 保留冻结样例及其标注。闭环演示使用独立的三份有效报价配套样例。超过演示有效期时，按原版式更新配套样例的有效期。

包内使用「某中学」合成资料。技术名、校名和账号字段在历史公开验收记录中也使用脱敏写法，已记录的原始哈希保留。发布验证范围为本机演示。
