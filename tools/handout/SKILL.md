---
name: 英文講義
description: 當我提供每日／週末教材 JSON（dt_english_os_v6，如 data/packs/YYYY-MM-DD.json）並要求「製作今日講義」、「產出讀寫講義」或「產出口說講義」時啟用。採「確定性骨架預組裝（0 token）＋ 3 路平行角色微 Prompt ＋ linguistic_gate 自動守門」，預設輸出純 JSON 至 data/handout/*.json。
---

# 英文講義製作總則（v7.0 精簡版）

> **預設輸出**：純 JSON 寫入 `data/handout/YYYY-MM-DD-reading-writing.json` 與 `data/handout/YYYY-MM-DD-speaking.json`，執行 `node scripts/extract_handout_json.mjs` 更新 `manifest.json` 與審稿包 `evals/review_latest.md`。僅在使用者明確要求「離線單檔 HTML」時，另執行 `node scripts/bundle_handout_offline.mjs <handout.json>`。

## 標準製作流程（零遺漏 × 省額度）

1. **確定性骨架預組裝（0 AI Token）**：
   ```bash
   node scripts/build_handout_skeleton.mjs data/packs/<YYYY-MM-DD>.json
   ```
   自動從教材包與 `data/grammar_canon.json` 抽取全部文法核心（`code`/`name`/`core`/`formulas`/`coreBullets`/`contrast`/`whenToUse`）、單字基底、精讀文章段落、短劇與精聽逐字稿、閱讀與聽力附錄題庫，避免 AI 搬運漏字或抄錯公式。
2. **3 路平行補深度（各讀專屬微 Prompt，不讀整份長規格）**：
   - **Subagent A（文法教練）**：只讀 `scripts/prompts/handout_grammar.md` ＋ RW 骨架 `grammar[]`，專寫 `PART 01`（`forms`、`extraExamples`、`wrongRightPairs`、`detailChecks`、`usageNotes`、`compareWith`）。
   - **Subagent B（讀寫編輯）**：只讀 `scripts/prompts/handout_rw.md` ＋ RW 骨架 `vocab[]` / `reading[]` / `appendix`，補齊單字延伸、重型 `xray`、`microXray` / `blockerGloss`（週末）、寫作與讀後口說、附錄克漏字。
   - **Subagent C（口說教練）**：只讀 `scripts/prompts/handout_speaking.md` ＋ Speaking 骨架，專寫 `PART 01–04` 與 `appendix`。
3. **合併與自動防學錯守門（取代舊版 456 行內嵌 Python）**：
   ```bash
   node scripts/qa/linguistic_gate.mjs data/handout/<rw>.json --pack data/packs/<pack>.json --with-plugins
   node scripts/qa/linguistic_gate.mjs data/handout/<spk>.json --pack data/packs/<pack>.json --with-plugins
   node scripts/extract_handout_json.mjs
   ```
   - **`HARD_FAIL`（exit 1）**：Schema 缺漏、未閉合 HTML、Edge TTS 純英文欄混入中文、填空代回錯誤、`wrong === right`、週末 `blockerGloss`/`microXray` 重複、漏收閱讀／聽力題庫、內部 Prompt 外洩、禁用詞「夥伴」。**必須歸零才能交付。**
   - **`WARN`（exit 0）**：同語系桶英美拼寫混用、重複考題／重複例句（`pitfalls` 重複 `confusables`、`detailChecks` 重複 `wrongRightPairs`、`speakingUpgrades` 重複 `patternLab`）、秒數標示與字數不符、缺少重音標記。逐項覆核修正。
4. **選用雙盲答題自測**（長文或高難度包）：
   ```bash
   node scripts/qa/extract_blind_exam.mjs data/handout/<rw>.json --out /tmp/blind.json
   ```

---

## 五大絕對鐵律

1. **禁止原檔搬運與後半段縮水**：不得省略文章、縮減 `xray`、漏收短劇台詞、漏收單字或省略附錄題庫；主體 `PART 01–03` 純吸收，題庫統一收錄於 `APPENDIX`。
2. **Edge TTS 純英文欄位防卡頓**：所有英文例句／逐字稿／範本欄位**嚴禁夾雜中文括號註解**（如 `fare (車資)`），所有中文解析一律獨立寫在 `zh`、`tip`、`note`、`blindspot` 等中文欄位。
3. **去重與實感規範（2027-01-01 審稿定案）**：
   - `reviewWordsBanner` 已退場，**不再輸出**。
   - **RW `PART 02`**：`pitfalls` / `nuances` 改為**選填（0–2 條）**，僅寫跨字或整體語境陷阱，**嚴禁重複單字卡 `confusables` 已寫過的詞對**。
   - **RW `PART 01`**：`detailChecks` 須提供不同切角與例句，**嚴禁複製 `wrongRightPairs` 同句**。
   - **Speaking `PART 03`**：`speakingUpgrades` 與 `patternLab` 互補，**嚴禁重複已放進 `patternLab` 的同一個核心表達**。
   - **秒數誠實標註**：`adaptationCards` Step 3 若約 45–60 字，實際語速為 **20–25 秒核心骨幹**，勿硬寫「60 秒獨白」，請誠實標註秒數或補足篇幅至 110–130 字。
4. **最小變異造錯句與符號分工**：
   - `✗` 只標**確定文法／搭配錯誤**（由正確句只改壞 1 處考點，嚴禁偷渡逗號黏連或漏冠詞）；`≈` 標**皆正確但語氣／語域不同**；`✓` 標推薦說法；`💡` 標讀寫技巧；`⚠️` 標考題陷阱。
   - 嚴禁使用無法查證的誇飾話術（「考試最愛考」「高分必備」「出現頻率最高」「超道地」「一秒看懂」）與禁用詞「夥伴」。
   - 嚴禁在講義內外洩 Prompt 指令文字（如「避免把過去敘事的…」）。
5. **全站統一命名**：`英語實戰`、`長難句拆解`、`讀後口說`、`間隔複習`、`改錯實戰`、`泛聽泛讀`。單段中文解析控在 2 句內（65–85 字），超過 100 字改條列。

---

## 讀寫講義架構（`rw_data` → `rw_template.html`）

- **頂層**：`title`, `date`, `target` (`"TOEIC 900+ / IELTS 8.0"`), `intro`, `topWeapons` (固定 3 組), `dailyRoute` (固定 1 句), 選填 `strategyFocus` / `isWeekend`。
- **PART 01｜`grammar`**：以 `data/grammar_canon.json` 對應節點為底，維持 `formulas.length === coreBullets.length` 與 `contrast.title` 雙欄對齊；補 `forms`（選填 2–3 項）、`extraExamples`（日常／職場／學術 3 句，含 `<mark>`）、`wrongRightPairs`（2–3 組）、`detailChecks`（1–2 組不重複切角）、`usageNotes`（選填）、`compareWith`（今日原文出處句）。週末讀寫收齊 `W_READ` ＋ `W_LISTEN` 目標文法共 2–3 節點。
- **PART 02｜`vocab`**：依 `DAILY`（合併 `CASUAL`）／`TOEIC`／`IELTS` 分組，每字必填 `word`, `tier`, `meta` (`"{pos} · {level} · {register}"`), `sourceTag`, `zh`, `def`, `colloc`, `syn`, `family`, `ex` (含 `<mark>`), `exZh`，有則保留 `upgradeFrom` / `confusables`。`pitfalls` / `nuances` 為選填 0–2 條不重複跨字陷阱。
- **PART 03｜`reading`**：每篇含 `id`, `title`, `meta`, `structureFormula`, `paragraphs`（平日）或 `documents`（週末，皆含逐句自然繁中 `zh` 與 `sentences[].chunks/core_idx`）、`xray`（每篇至少 1 組簽名句寫完整 3 步 `steps`＋`stepNotes`，其餘採精簡 `trunk/formula/blocks/avoidPair/examples`）、週末選填 `blockerGloss`（不與 `PART 02` 重複）與 `microXray`（不與 `xray` 重複）、`recallDrills`、`paraphrases`、`upgrades`、`writingTask`、`prompt` (`{ question, starter, dailySample, examSample, avoid }`)、選填 `furtherInput`。
- **APPENDIX｜`appendix`**：`grammar`（每節點題＋精聽 `part5_quiz`＋文法練習包全數題目）、`vocabCloze`（8–12 題含 `_____`）、`reading`（分篇 `{ title, items[] }`，零漏收原包閱讀題）。

---

## 口說講義架構（`speaking_data` → `speaking_template.html`）

> 統一為 **PART 01–04 ＋ APPENDIX**（修正舊版 PART 03 重號與跳過 PART 04）。

- **頂層**：`title`, `date`, `target`, `intro`, `topWeapons`（固定 3 組）, `dailyRoute`（**固定必填**，對齊讀寫）, 選填 `reviewHits` / `strategyFocus`。
- **PART 01｜`patternLab`（萬用口說骨架）**：至少 3 組，每組含 `tag`, `name`, `whenToUse`, `formula`, `logic`, `avoid`, `soundTip`, 選填 `survival`（8–10 字保底句）, `drills`（3 句跨場景含 `<mark>`）。
- **PART 02｜`scripts`（實戰對戲腳本・微短劇 ＋ 精聽／長獨白全收錄）**：零刪減台詞。每句含 `speaker`, `en`, `zh`, `phonetic`, `tutorPoint`（1v1 家教語氣洞察，非翻譯腔）, `avoid`（統一 `✗ 錯句 → ✓ 正句（具體錯因）`）, `toneNote`（必含重音標記 `**粗體**` / 全大寫 / `ˈ`）；週末單人長獨白設 `isMonologue: true`，加 `signpost`、`trapAlert` 與選填 `blockerGloss`。
- **PART 03｜`speakingUpgrades` ＋ `adaptationCards`（表達升級 ＋ 獨白撐長任務卡）**：
  - `speakingUpgrades`：至少 5 組（不重複 `patternLab` 核心表達），`plain`（文法正確但平庸）→ `better`（含 `<mark>`）、`phonetic`, `register`, `note`, `pitfall`。
  - `adaptationCards`：至少 2 張，含 `title`, `context`, `timeLimit`（須與字數相符）, `scenario`, `mustUse`, `ideaPrompts`, `connectors`, `buyTimeLine`, `steps`（3 步，Step 1 壓在 8–10 字）, `stepNotes`, `upgradeSteps`, 選填 `examples` / `prepKeywords`。
- **PART 04｜`followUpDrills` ＋ `registerShifts`（追問接招 ＋ 語氣切換）**：
  - `followUpDrills`：至少 3 組 `{ context, pushback_en, pushback_zh, safeReply, upgradeReply, coachTip }`。
  - `registerShifts`：至少 3 組 `{ intent, casual, workplace, exam, note }`。
  - *（舊版 `pronunciationLab` / `accentRadar` 仍獲模板相容，預設以 `followUpDrills` ＋ `registerShifts` 為主。）*
- **APPENDIX｜`appendix`**：`quickDrills`（5–8 題 3 秒中翻英）、`rapidReplies`（優先吸收 `real_life_uses`）、`shadowingChecklist`（4 項）、`qaBank`（4 題）、`listeningQuiz`（零漏收原包全部聽力題）、選填 `ieltsNotes`（`string[]`）與 `paraphraseMap`。
- **v6.2 考場策略選填欄位**：兩份講義皆相容頂層 `strategyFocus`；讀寫 `appendix.reading[].items[]` 支援 `trapType`、`ngReason`、`paraphrasePair: { "text_quote", "option_phrase" }` 與 `distractorRationale`；口說 `adaptationCards[]` 支援 `"prepKeywords"`（4 個純英文關鍵字）。

---

## 交付前母語自檢 8 條

1. 所有標 `✗` 的錯句確實不合文法或搭配（語氣差異改標 `≈`）。
2. 所有選擇／填空題將正解代回空格後只有唯一正解，且通過 `linguistic_gate.mjs` 代回檢查。
3. 時間片語與時態一致（`by the time` / `since` / `ago` / `already`）。
4. `colloc`、`safeReply`、`upgradeReply`、`registerShifts` 皆為母語者真實高頻說法。
5. 音標標明 `(US)/(UK)/(AU)`，引用的單字與說話者確實存在於對應台詞。
6. `stepNotes` 宣稱的字數與秒數與內文一致。
7. `quickDrills` 中英文對齊，`rapidReplies` 問答邏輯自然接得上。
8. `pauseMark` 連續對應原句詞串，不跳字漏截。
