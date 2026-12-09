# 六份脱敏报价的实测结果

同一份样本清单下有 6 份合成报价和逐字段标注。本机真实 PaddleOCR 使用 PP-OCRv5 Mobile，每份的脱敏 OCR 文字经现有 `quotation_extraction` 适配器提交一次 DeepSeek，模型标识为 `deepseek-flash`。6 次请求均返回并通过候选 Schema。 [原样例与标注](../../04-开发实现/demo-data/steven-d0/) · [评测脚本](../../04-开发实现/scripts/evaluate_quotation_fields.py) · [逐份统计](quote-field-evaluation.json) · [DeepSeek 接口文档](https://api-docs.deepseek.com/)

| 字段 | OCR 文本覆盖 | 模型候选正确 | 缺失 | 与标注不同 |
| --- | ---: | ---: | ---: | ---: |
| 品名 | 29/29 | 5/29 | 0 | 24 |
| 币种 | 6/6 | 6/6 | 0 | 0 |
| 单价 | 29/29 | 29/29 | 0 | 0 |
| 有效期 | 6/6 | 6/6 | 0 | 0 |

OCR 文字覆盖表示标注值出现在当次识别文本中，单价按数字格式归一后匹配。模型字段按品项编号对齐后比较，品名采用严格匹配，金额和日期统一格式。模型把部分双语品名保留为「A4影印纸 / A4 Copy Paper」或只输出英文「A4 Copy Paper」，标注值为「A4 影印纸」。这些差异供人工确认时纠正。样本量为 6 份，OCR 文本覆盖也没有检查数字是否位于正确的表格单元。

在仓库的 API Python 环境，以已核验的 PP-OCRv5 模型目录运行评测。Windows 上使用短 ASCII 路径存放模型。

```powershell
python -B '04-开发实现/scripts/evaluate_quotation_fields.py' --models 'C:\StevenModels\official_models' --out 'C:\StevenEval\quotation.json'
```

真实评测增加 `--live --model deepseek-flash`。通过现有安全方式配置本机模型密钥，报告为每份报价保留样本、标注哈希与运行状态。
