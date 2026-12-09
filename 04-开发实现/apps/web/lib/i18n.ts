export type Locale = "zh-TW" | "zh-CN";

export const defaultLocale: Locale = "zh-TW";
export const localeStorageKey = "steven.locale";

const messages = {
  "zh-TW": {
    overview: "總覽", tenders: "標書與文書", quotes: "採購比價", inventory: "消耗品庫存",
    notifications: "通知中心", history: "歷史記錄", settings: "個人設定", workspace: "Steven 工作臺",
    demoBoundary: "本機脫敏演示", logout: "登出", language: "語言", traditional: "繁體", simplified: "簡體",
    loading: "載入中…", close: "關閉", retry: "重試", noData: "暫無資料", loginTitle: "行政助手登入",
    loginIntro: "請使用由管理員建立的本機帳戶登入。審批人與管理員權限由後端 RBAC 決定。",
    username: "使用者名稱", password: "密碼", loggingIn: "登入中…", login: "登入",
    sessionNote: "Session 僅透過 HttpOnly Cookie 保存；前端不保存角色、權限或 Token。",
    unreadNotifications: "未讀通知", markAllRead: "全部標示已讀", allModules: "全部模組",
    s1: "S1 文書", s2: "S2 比價", s3: "S3 庫存", displayName: "顯示名稱", saveSettings: "儲存設定",
    oldPassword: "舊密碼", newPassword: "新密碼", confirmPassword: "確認新密碼", changePassword: "修改密碼",
    aiProofreading: "AI 校對", startProofreading: "開始 AI 校對", accept: "接受建議", ignore: "忽略",
    confirmReview: "確認人工覆核",
    helpGuide: "使用引導",
  },
  "zh-CN": {
    overview: "总览", tenders: "标书与文书", quotes: "采购比价", inventory: "消耗品库存",
    notifications: "通知中心", history: "历史记录", settings: "个人设置", workspace: "Steven 工作台",
    demoBoundary: "本机脱敏演示", logout: "登出", language: "语言", traditional: "繁體", simplified: "簡體",
    loading: "加载中…", close: "关闭", retry: "重试", noData: "暂无数据", loginTitle: "行政助手登录",
    loginIntro: "请使用由管理员建立的本地账户登录。审批人与管理员权限由后端 RBAC 决定。",
    username: "用户名", password: "密码", loggingIn: "登录中…", login: "登录",
    sessionNote: "Session 仅通过 HttpOnly Cookie 保存；前端不保存角色、权限或 Token。",
    unreadNotifications: "未读通知", markAllRead: "全部标为已读", allModules: "全部模块",
    s1: "S1 文书", s2: "S2 比价", s3: "S3 库存", displayName: "显示名称", saveSettings: "保存设置",
    oldPassword: "旧密码", newPassword: "新密码", confirmPassword: "确认新密码", changePassword: "修改密码",
    aiProofreading: "AI 校对", startProofreading: "开始 AI 校对", accept: "接受建议", ignore: "忽略",
    confirmReview: "确认人工复核",
    helpGuide: "使用引导",
  },
} as const;

export type MessageKey = keyof typeof messages["zh-TW"];
export function translate(locale: Locale, key: MessageKey): string { return messages[locale][key]; }
export function isLocale(value: string | null | undefined): value is Locale { return value === "zh-TW" || value === "zh-CN"; }
export function ui(locale: Locale, traditional: string, simplified: string): string { return locale === "zh-TW" ? traditional : simplified; }


const fixedPhraseMap: Array<[string, string]> = [
  ["人工复核", "人工覆核"], ["复核", "覆核"], ["恢复", "恢復"], ["重复", "重複"],
  ["在线", "線上"], ["缓存", "快取"], ["服务端", "服務端"], ["客户端", "客戶端"],
  ["供应商", "供應商"], ["采购", "採購"], ["报价", "報價"], ["审批", "審批"],
  ["导入", "匯入"], ["导出", "匯出"], ["数据", "資料"], ["文件", "檔案"],
  ["创建", "建立"], ["保存", "儲存"], ["载入", "載入"], ["设置", "設定"],
  ["登录", "登入"], ["用户", "使用者"], ["账号", "帳號"], ["模块", "模組"],
  ["当前", "目前"], ["默认", "預設"], ["链接", "連結"], ["跳转", "跳轉"],
  ["抽屉", "抽屜"], ["显示", "顯示"], ["点击", "點擊"], ["关闭", "關閉"],
  ["开启", "開啟"], ["打开", "開啟"], ["处理", "處理"], ["记录", "記錄"],
  ["历史", "歷史"], ["状态", "狀態"], ["错误", "錯誤"], ["警告", "警告"],
  ["备注", "備註"], ["类别", "類別"], ["库位", "庫位"], ["库存", "庫存"],
  ["盘点", "盤點"], ["数量", "數量"], ["建议", "建議"], ["确认", "確認"],
  ["筛选", "篩選"], ["搜索", "搜尋"], ["编号", "編號"], ["标题", "標題"],
  ["事项", "事項"], ["草稿", "草稿"], ["正式版", "正式版"], ["变量", "變數"],
  ["预算", "預算"], ["地点", "地點"], ["条款", "條款"], ["脱敏", "脫敏"],
  ["演示", "演示"], ["写入", "寫入"], ["读取", "讀取"], ["规则", "規則"],
  ["系统", "系統"], ["价格", "價格"], ["金额", "金額"], ["币种", "幣種"],
  ["填写", "填寫"], ["选择", "選擇"], ["生成", "生成"], ["下载", "下載"],
  ["上传", "上傳"], ["执行", "執行"], ["异常", "異常"], ["详情", "詳情"],
  ["品项", "品項"], ["单位", "單位"], ["单价", "單價"], ["运费", "運費"],
  ["税费", "稅費"], ["唯一", "唯一"], ["完整性", "完整性"], ["阻断", "阻斷"],
  ["人工录入", "人工錄入"], ["人工修订", "人工修訂"], ["退回", "退回"],
  ["本地", "本機"], ["新建", "新增"], ["打印", "列印"], ["模板", "範本"],
  ["支持", "支援"], ["字段", "欄位"], ["加载", "載入"], ["账户", "帳戶"],
  ["网络", "網路"], ["接口", "介面"], ["采纳", "採納"], ["置信度", "信心度"],
];

const fixedCharacterMap: Record<string, string> = {
  "与": "與", "业": "業", "两": "兩", "严": "嚴", "个": "個", "为": "為", "义": "義", "书": "書",
  "仅": "僅", "从": "從", "价": "價", "优": "優", "会": "會", "传": "傳", "伪": "偽", "体": "體",
  "关": "關", "养": "養", "内": "內", "写": "寫", "决": "決", "准": "準", "击": "擊", "则": "則",
  "创": "創", "删": "刪", "别": "別", "办": "辦", "务": "務", "动": "動", "单": "單", "历": "歷",
  "参": "參", "发": "發", "变": "變", "台": "臺", "号": "號", "启": "啟", "员": "員", "围": "圍",
  "图": "圖", "块": "塊", "处": "處", "备": "備", "复": "復", "头": "頭", "实": "實", "审": "審",
  "对": "對", "导": "導", "将": "將", "屉": "屜", "属": "屬", "币": "幣", "库": "庫", "应": "應",
  "开": "開", "异": "異", "张": "張", "当": "當", "录": "錄", "径": "徑", "态": "態", "总": "總",
  "户": "戶", "执": "執", "扫": "掃", "护": "護", "报": "報", "择": "擇", "换": "換", "据": "據",
  "数": "數", "断": "斷", "无": "無", "旧": "舊", "时": "時", "显": "顯", "暂": "暫", "术": "術",
  "机": "機", "权": "權", "条": "條", "构": "構", "标": "標", "栏": "欄", "样": "樣", "档": "檔",
  "检": "檢", "没": "沒", "测": "測", "浏": "瀏", "点": "點", "状": "狀", "独": "獨", "环": "環",
  "现": "現", "画": "畫", "盖": "蓋", "盘": "盤", "码": "碼", "确": "確", "离": "離", "种": "種",
  "称": "稱", "税": "稅", "笔": "筆", "筛": "篩", "简": "簡", "类": "類", "级": "級", "纳": "納",
  "纸": "紙", "线": "線", "终": "終", "经": "經", "结": "結", "给": "給", "绝": "絕", "统": "統",
  "继": "繼", "续": "續", "维": "維", "缓": "緩", "编": "編", "联": "聯", "脱": "脫", "荐": "薦",
  "补": "補", "装": "裝", "见": "見", "规": "規", "览": "覽", "计": "計", "订": "訂", "认": "認",
  "议": "議", "记": "記", "设": "設", "证": "證", "识": "識", "词": "詞", "试": "試", "话": "話",
  "询": "詢", "详": "詳", "语": "語", "误": "誤", "请": "請", "读": "讀", "调": "調", "败": "敗",
  "账": "賬", "货": "貨", "购": "購", "贴": "貼", "费": "費", "资": "資", "转": "轉", "载": "載",
  "辑": "輯", "输": "輸", "边": "邊", "过": "過", "运": "運", "还": "還", "这": "這", "进": "進",
  "连": "連", "选": "選", "链": "鏈", "销": "銷", "错": "錯", "键": "鍵", "闭": "閉", "问": "問",
  "际": "際", "随": "隨", "页": "頁", "项": "項", "须": "須", "预": "預", "题": "題", "额": "額",
  "验": "驗", "骤": "驟", "后": "後", "并": "並", "于": "於", "里": "裡", "产": "產",
  "归": "歸", "约": "約", "细": "細", "职": "職", "论": "論", "负": "負", "责": "責",
  "较": "較", "钮": "鈕", "阵": "陣", "频": "頻",
};


const statusLabels: Record<string, [string, string]> = {
  draft: ["草稿", "草稿"], draft_error: ["草稿錯誤", "草稿错误"], incomplete: ["資料不完整", "数据不完整"],
  ready_for_review: ["待人工覆核", "待人工复核"], pending_approval: ["待審批", "待审批"], submitted: ["待審批", "待审批"],
  approved: ["已批准", "已批准"], returned: ["已退回", "已退回"], rejected: ["已拒絕", "已拒绝"], exported: ["已匯出", "已导出"],
  ready: ["已就緒", "已就绪"], reserved: ["已預留", "已预留"], failed: ["失敗", "失败"], needs_review: ["待人工覆核", "待人工复核"],
  confirmed: ["已確認", "已确认"], pending: ["待處理", "待处理"], running: ["處理中", "处理中"], active: ["已啟用", "已启用"],
  inactive: ["已停用", "已停用"], success: ["成功", "成功"], error: ["錯誤", "错误"], warning: ["警告", "警告"], info: ["資訊", "信息"],
};

const systemMessageLabels: Record<string, [string, string]> = {
  history_unavailable: ["歷史記錄暫時無法載入。", "历史记录暂时无法加载。"],
  notifications_unavailable: ["通知暫時無法載入。", "通知暂时无法加载。"],
  notification_update_failed: ["通知狀態更新失敗。", "通知状态更新失败。"],
  settings_unavailable: ["個人設定暫時無法載入。", "个人设置暂时无法加载。"],
  settings_update_failed: ["個人設定儲存失敗。", "个人设置保存失败。"],
  password_change_failed: ["密碼修改失敗。", "密码修改失败。"],
  proofreading_unavailable: ["AI 校對暫時無法使用。", "AI 校对暂时无法使用。"],
  proofreading_apply_failed: ["AI 校對建議套用失敗。", "AI 校对建议应用失败。"],
  review_failed: ["人工覆核操作失敗。", "人工复核操作失败。"],
  confirm_failed: ["人工覆核確認失敗。", "人工复核确认失败。"],
};

const auditActionLabels: Record<string, [string, string]> = {
  "auth.login": ["登入", "登录"], "auth.logout": ["登出", "登出"], "auth.password_changed": ["修改密碼", "修改密码"],
  "profile.update": ["更新個人設定", "更新个人设置"], "dashboard.view": ["查看工作臺", "查看工作台"],
  "tender.create": ["建立文書", "创建文书"], "tender.update": ["修訂文書", "修订文书"], "tender.delete": ["刪除文書", "删除文书"],
  "tender.preview": ["預覽文書", "预览文书"], "tender.submit": ["提交文書審批", "提交文书审批"], "tender.approve": ["批准文書", "批准文书"],
  "tender.return": ["退回文書", "退回文书"], "tender.export": ["匯出文書版本", "导出文书版本"], "tender.batch_export": ["批量匯出文書", "批量导出文书"],
  "tender.proofreading_requested": ["發起 AI 校對", "发起 AI 校对"], "tender.proofreading_failed": ["AI 校對失敗", "AI 校对失败"],
  "tender.proofreading_reviewed": ["覆核 AI 校對建議", "复核 AI 校对建议"], "tender.proofreading_confirmed": ["確認 AI 校對", "确认 AI 校对"],
  "tender.proofreading_issue_applied": ["套用 AI 校對建議", "应用 AI 校对建议"], "tender.scan_candidate_created": ["建立文書掃描候選", "创建文书扫描候选"],
  "tender.scan_candidate_confirm": ["確認文書掃描候選", "确认文书扫描候选"],
  "quote.create": ["建立採購比價", "创建采购比价"], "quote.delete": ["刪除採購比價", "删除采购比价"], "quote.item_write": ["更新比價品項", "更新比价品项"],
  "quote.supplier_write": ["更新報價供應商", "更新报价供应商"], "quote.offer_line_write": ["更新報價明細", "更新报价明细"],
  "quote.recommend": ["人工推薦供應商", "人工推荐供应商"], "quote.submit": ["提交比價審批", "提交比价审批"],
  "quote.approve": ["批准採購比價", "批准采购比价"], "quote.reject": ["退回採購比價", "退回采购比价"], "quote.export": ["匯出比價版本", "导出比价版本"],
  "quote.import_precheck": ["預檢報價匯入", "预检报价导入"], "quote.import_confirm": ["確認報價匯入", "确认报价导入"],
  "quote.scan_candidate_created": ["建立報價掃描候選", "创建报价扫描候选"], "quote.scan_candidate_revised": ["修訂報價掃描候選", "修订报价扫描候选"],
  "quote.scan_candidate_confirm": ["確認報價掃描候選", "确认报价扫描候选"], "quote.scan_candidate_rejected": ["拒絕報價掃描候選", "拒绝报价扫描候选"],
  "inventory.item.create": ["建立庫存品項", "创建库存品项"], "inventory.item.update": ["更新庫存品項", "更新库存品项"],
  "inventory.count.create": ["建立盤點單", "创建盘点单"], "inventory.count.update": ["修訂盤點單", "修订盘点单"],
  "inventory.count.submit": ["提交盤點審批", "提交盘点审批"], "inventory.count.approve": ["批准盤點單", "批准盘点单"],
  "inventory.count.return": ["退回盤點單", "退回盘点单"], "inventory.export": ["匯出盤點版本", "导出盘点版本"],
  "inventory.items.export_all": ["匯出全部庫存", "导出全部库存"],
  "inventory.import.preflight": ["預檢庫存匯入", "预检库存导入"], "inventory.import.confirm": ["確認庫存匯入", "确认库存导入"],
};

export function fixedCopy(locale: Locale, simplified: string): string {
  if (locale === "zh-CN") return simplified;
  let result = simplified;
  for (const [source, target] of fixedPhraseMap) result = result.replaceAll(source, target);
  return Array.from(result, (character) => fixedCharacterMap[character] ?? character).join("");
}


export function statusCopy(locale: Locale, status: string): string {
  const translated = statusLabels[status];
  return translated ? ui(locale, translated[0], translated[1]) : fixedCopy(locale, status);
}

export function auditActionCopy(locale: Locale, action: string): string {
  const translated = auditActionLabels[action];
  return translated ? ui(locale, translated[0], translated[1]) : fixedCopy(locale, action);
}


export function systemMessageCopy(locale: Locale, message: string): string {
  const translated = systemMessageLabels[message];
  return translated ? ui(locale, translated[0], translated[1]) : fixedCopy(locale, message);
}
