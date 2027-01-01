# 05｜防學錯 QA 工具鏈與維護指南

> 本文件為本機自動 QA 工具（`harper-cli` + `nltk` WordNet）、異模型一鍵審稿包與 `rw_template_v4.html` 的唯一維護說明。

---

## 1. 工具與檔案清冊（Git 追蹤 vs 本機忽略）

| 路徑 | 類型 | 進 Git？ | 用途 |
|---|---|:---:|---|
| `scripts/qa/handout_qa.mjs` | 程式碼 | ✅ | 純 Node 零依賴分桶檢查（拼寫混用、重複題、重音標記、Comma Splice、誇飾詞）＋呼叫外掛 |
| `scripts/qa/pos_check.py` | 程式碼 | ✅ | 呼叫 `nltk` WordNet 比對 `syn` / `plain_alt` 與原字詞性交集 |
| `scripts/qa/extract_review_digest.mjs` | 程式碼 | ✅ | 將講義 JSON 壓縮 ~75% 並合併 Prompt 產出單檔審稿包 |
| `scripts/prompts/qa_reviewer.md` | Prompt | ✅ | 6 項防學錯異模型審稿規則（假錯句、假同義詞、搭配、語域、自打臉、考題／主幹） |
| `scripts/prompts/deep_nuance.md` | Prompt | ✅ | 遇困惑句按需觸發的 4 段深度辨析模板 |
| `evals/golden_cases.yaml` | 測試基準 | ✅ | 實測抓到的 12 個真實防學錯回歸案例 |
| `evals/promptfooconfig.yaml` | 選配設定 | ✅ | 未來若需用 API 批次跑回歸時的設定檔（目前**未安裝** `promptfoo`） |
| `tests/handout_qa.test.mjs` | 單元測試 | ✅ | 鎖定 QA 規則與分桶行為 |
| `tools/handout/rw_template_v4.html` | 預覽模板 | ✅ | Workbench v4 三欄讀寫講義預覽版（確認後可覆蓋 `rw_template.html`） |
| `tools/bin/harper-cli.exe` | 本機執行檔 | ❌ | 離線英文文法／標點／大小寫檢查（Automattic Harper v3.5.0，約 61 MB） |
| `tools/bin/nltk_data/` | 本機語料 | ❌ | WordNet (`wordnet` + `omw-1.4`) 離線詞典 |
| `evals/review_latest.md` | 自動產物 | ❌ | 每次更新講義自動重產的「異模型一鍵審稿包」（覆寫式，不會堆積） |

> `.gitignore` 已忽略 `tools/bin/` 與 `evals/review_latest.md`，不會把大型二進位檔或暫存審稿包推進 repo。

---

## 2. 日常使用流程

### A. 全自動（免下指令）
產出或更新 `data/handout/*.json` 後執行：
```powershell
node scripts/extract_handout_json.mjs
```
會自動依序完成 3 件事：
1. 更新 `data/handout/manifest.json` 與基礎 schema 告警。
2. 對最新 2 份講義自動執行 `handout_qa.mjs`（含 `harper-cli.exe` ＋ `nltk` WordNet），印出 `[QA REPORT]`（**只回報、不阻斷**）。
3. 自動把最新讀寫＋口說講義壓縮並連同審稿 Prompt 打包至 **`evals/review_latest.md`**。

### B. 異模型一鍵審稿（手動貼給不同 agent）
1. 直接開啟 [review_latest.md](../evals/review_latest.md)，**整份複製貼給另一個模型（或拖入對話）**。
2. 對方會只回傳「確定會讓學習者學錯」的最小修正清單 JSON。
3. 將修正清單交回本專案做精準微調。

- 想單獨重產某份舊講義的審稿包：
  ```powershell
  node scripts/qa/extract_review_digest.mjs data/handout/<檔名>.json --bundle
  ```
- 想單獨對某份講義跑完整 QA：
  ```powershell
  node scripts/qa/handout_qa.mjs data/handout/<檔名>.json --with-plugins
  ```

### C. 困惑句按需辨析
遇到口語細微差異（如 `do you really drink?` vs `are you really about to finish...?`），將 [deep_nuance.md](../scripts/prompts/deep_nuance.md) 填入問題句貼給 AI 即可。

---

## 3. 維護與換電腦重建

### 換新電腦或 `tools/bin/` 不見時
`handout_qa.mjs` 找不到外掛會自動優雅跳過（不報錯）。若要完整啟用：
1. **安裝 `nltk` 並下載 WordNet 到專案本機**：
   ```powershell
   pip install nltk
   python -c "import nltk, os; d = r'tools\bin\nltk_data'; os.makedirs(d, exist_ok=True); nltk.download('wordnet', download_dir=d); nltk.download('omw-1.4', download_dir=d)"
   ```
2. **下載 `harper-cli.exe`**：
   從 `https://github.com/Automattic/harper/releases/latest` 下載 `harper-cli-x86_64-pc-windows-msvc.zip`，解壓出 `harper-cli.exe` 放入 `tools/bin/`。

### 什麼時候要更新或清理？
- **`evals/review_latest.md`**：每次跑 `extract_handout_json.mjs` 會自動覆寫，**不用手動清**。
- **`harper-cli.exe`**：純離線文法工具，平常**不用常更新**；半年～一年或遇到明確誤報時再抓最新 release 覆蓋即可。
- **`nltk_data/`**：WordNet 語料極少變動，**裝一次即可永久使用**。
- **規則誤報微調**：
  - 拼寫／重複題／重音／Comma Splice 規則：直接改 [handout_qa.mjs](../scripts/qa/handout_qa.mjs)，並跑 `node --test tests/handout_qa.test.mjs`。
  - 詞性錯配特例片語（如 `on purpose`）：直接加進 [pos_check.py](../scripts/qa/pos_check.py) 的片語白名單。
- **未來若不再需要這些本機工具**：直接刪除 `tools/bin/` 資料夾即可，不影響 APP 或任何既有測試。

---

## 4. `rw_template_v4.html` 預覽與轉正

- **預覽方式**：以本機靜態伺服器開啟 `tools/handout/rw_template_v4.html?id=2026-12-31-reading-writing`（或週末 JSON）。
- **確認滿意後轉正**：
  ```powershell
  Copy-Item tools/handout/rw_template_v4.html tools/handout/rw_template.html -Force
  ```
- **若需回退**：`git checkout -- tools/handout/rw_template.html`。
