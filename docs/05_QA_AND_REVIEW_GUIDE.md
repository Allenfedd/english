# 05｜防學錯 QA 工具鏈與維護指南

> 本文件為 10 層防學錯語言閘門（`linguistic_gate.mjs`）、文法權威基準（`grammar_canon.json`）、講義骨架預組裝（`build_handout_skeleton.mjs`）、本機自動 QA（`harper-cli` + `nltk` WordNet）與異模型一鍵審稿包的唯一維護說明。

---

## 1. 工具與檔案清冊（Git 追蹤 vs 本機忽略）

| 路徑 | 類型 | 進 Git？ | 用途 |
|---|---|:---:|---|
| `data/grammar_canon.json` | 權威資料 | ✅ | 30 節點文法標準術語、易混對比、合法例外白名單與標準例句（供 Prompt 與講義共用） |
| `data/anti_mislearning_rules.json` | 權威資料 | ✅ | 禁用字詞、誇飾話術、語域對照與常見中式直譯黑名單 |
| `scripts/qa/linguistic_gate.mjs` + `gate_buckets.mjs` + `gate_checks.mjs` | 程式碼 | ✅ | 產包＋講義統一防學錯閘門，嚴格分級 `HARD_FAIL`（阻斷打包）與 `WARN`（提醒不阻斷），依語者口音隔離美/英/澳拼字 |
| `scripts/qa/extract_blind_exam.mjs` | 程式碼 | ✅ | 雙盲考題實測提取器（剝除答案與解析）與答案一致性比對器 |
| `scripts/qa/audit_all_history.mjs` | 程式碼 | ✅ | 歷史產包全量防學錯掃描腳本 |
| `scripts/build_handout_skeleton.mjs` | 程式碼 | ✅ | 由當日產包與 `grammar_canon.json` 確定性預組裝讀寫＋口說講義 JSON 骨架 |
| `scripts/bundle_handout_offline.mjs` | 程式碼 | ✅ | 按需將共用殼層（`handout_shell.{css,js}`）內聯為離線單檔 HTML |
| `scripts/qa/handout_qa.mjs` | 程式碼 | ✅ | 講義 JSON 分桶檢查（拼寫、重複題、重音標記、Comma Splice、誇飾詞）＋呼叫外掛 |
| `scripts/qa/pos_check.py` | 程式碼 | ✅ | 呼叫 `nltk` WordNet 比對 `syn` / `plain_alt` 與原字詞性交集 |
| `scripts/qa/extract_review_digest.mjs` | 程式碼 | ✅ | 將講義 JSON 壓縮並合併審稿 Prompt 產出單檔審稿包 |
| `scripts/sync_asset_versions.mjs` | 程式碼 | ✅ | HTML 本地 CSS/JS 資源 SHA-256 `?v=` 版本雜湊同步與 `--check` CI 守衛 |
| `scripts/prompts/qa_reviewer.md` | Prompt | ✅ | 6 項防學錯異模型審稿規則（假錯句、假同義詞、搭配、語域、自打臉、考題／主幹） |
| `scripts/prompts/deep_nuance.md` | Prompt | ✅ | 遇困惑句按需觸發的 4 段深度辨析模板 |
| `evals/golden_cases.yaml` | 測試基準 | ✅ | 實測抓到的 12 個真實防學錯回歸案例 |
| `evals/promptfooconfig.yaml` | 選配設定 | ✅ | 未來若需用 API 批次跑回歸時的設定檔（目前**未安裝** `promptfoo`） |
| `tests/anti_mislearning_pipeline.test.mjs` & `tests/handout_qa.test.mjs` | 單元測試 | ✅ | 鎖定 30 節點文法規範、閘門分級、講義骨架與 QA 規則 |
| `tools/bin/harper-cli.exe` | 本機執行檔 | ❌ | 離線英文文法／標點／大小寫檢查（Automattic Harper） |
| `tools/bin/nltk_data/` | 本機語料 | ❌ | WordNet (`wordnet` + `omw-1.4`) 離線詞典 |
| `evals/review_latest.md` | 自動產物 | ❌ | 每次更新講義自動重產的「異模型一鍵審稿包」（覆寫式，不會堆積） |

> `.gitignore` 已忽略 `tools/bin/` 與 `evals/review_latest.md`，不會把大型二進位檔或暫存審稿包推進 repo。

---

## 2. 閘門分級原則（`HARD_FAIL` vs `WARN`）

- **`HARD_FAIL`（`exit 1`，必阻斷打包）**：僅納入 100% 確定性錯誤——Schema 缺欄、漏題漏字、填空代回 `a/an` 冠詞錯誤、連續重複功能詞、HTML 標籤未閉合、錯句與正解完全相同、Prompt 指令外洩、禁用詞（如「夥伴」）。
- **`WARN`（僅印報告、不阻斷）**：口語省略、語域提醒、同一包題幹相似度偏高、字數／時間預算邊界提醒等需人工語感覆核項目，避免誤報造成重試死循環。

---

## 3. 日常使用流程

### A. 產包自動防學錯
```bash
node scripts/validate_and_pack.mjs [--weekend]
```
打包前自動執行 Schema 校驗、代回實測與 `linguistic_gate.mjs`（有 `HARD_FAIL` 立即阻斷，無則寫入 `data/packs/` 並印出 `WARN` 摘要）。

### B. 講義預組裝與自動 QA
```bash
node scripts/build_handout_skeleton.mjs --date YYYY-MM-DD
# AI 家教填入語感拆解後寫入 data/handout/*.json
node scripts/extract_handout_json.mjs
```
`extract_handout_json.mjs` 會依序：
1. 更新 `data/handout/manifest.json` 與基礎 schema 告警。
2. 對最新 2 份講義自動執行 `handout_qa.mjs`（含 `harper-cli.exe` ＋ `nltk` WordNet），印出 `[QA REPORT]`。
3. 自動把最新讀寫＋口說講義壓縮並連同審稿 Prompt 打包至 **`evals/review_latest.md`**。

### C. 異模型一鍵審稿與雙盲考題實測
1. 開啟 [review_latest.md](../evals/review_latest.md) 整份貼給不同模型，只取最小修正清單 JSON。
2. 單獨對某份講義跑完整 QA：
   ```bash
   node scripts/qa/handout_qa.mjs data/handout/<檔名>.json --with-plugins
   ```
3. 雙盲考題實測（針對高難度週末長篇或疑難題）：
   ```bash
   node scripts/qa/extract_blind_exam.mjs data/packs/<檔名>.json
   ```
4. 遇到口語細微差異，將 [deep_nuance.md](../scripts/prompts/deep_nuance.md) 填入問題句貼給 AI 即可。

---

## 4. 維護與換電腦重建

### 換新電腦或 `tools/bin/` 不見時
`handout_qa.mjs` 找不到外掛會自動優雅跳過（不報錯）。若要完整啟用：
1. **安裝 `nltk` 並下載 WordNet 到專案本機**：
   ```powershell
   pip install nltk
   python -c "import nltk, os; d = r'tools\bin\nltk_data'; os.makedirs(d, exist_ok=True); nltk.download('wordnet', download_dir=d); nltk.download('omw-1.4', download_dir=d)"
   ```
2. **下載 `harper-cli.exe`**：
   從 `https://github.com/Automattic/harper/releases/latest` 下載對應平台版本放入 `tools/bin/`。

### 規則維護與全量驗證
- 調整閘門規則：`scripts/qa/gate_checks.mjs` / `data/anti_mislearning_rules.json`，並跑 `node --test tests/anti_mislearning_pipeline.test.mjs`。
- 調整講義 QA：`scripts/qa/handout_qa.mjs` / `scripts/qa/pos_check.py`，並跑 `node --test tests/handout_qa.test.mjs`。
- 修改程式碼或靜態資源後必跑：
  ```bash
  node scripts/sync_asset_versions.mjs
  node scripts/gen_codemap.mjs
  node scripts/gen_contract_audit.mjs
  node --test --test-reporter=dot tests/*.test.mjs
  ```
