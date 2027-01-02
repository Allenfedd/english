# 英語實戰 v6.1+ — 產品宗旨與系統架構規格書

> **定位**：本文件為 **英語實戰 v6.1+**（底層格式 `dt_english_os_v6`）的產品與架構唯一真實來源（Single Source of Truth）。任何 AI Coding Agent 修改程式碼前，應先完整閱讀本文件。

---

## 1. 核心產品宗旨與教學哲學

* **母語者語感教練，而非傳統文法書**：
  * 拒絕孤立死背單字與機械式刷題。所有高階單字、語塊或長難句解析，必須提供 **「自然台灣口語中文語意 ＋ 💬 日常口語平替（`casual_alt`）＋ ❌ 中式直譯地雷 / ✅ 母語道地寫法」**。
* **四股均衡學習閉環（Four Strands）**：
  * 首頁保留全部原學習任務，並以「近 7 天四股均衡診斷條」提醒四股比例：① **精學輸入**（精讀／精聽／文法）、② **泛量輸入**（泛聽泛讀）、③ **主動產出**（主動回想／改錯實戰／讀後口說／寫作／微短劇）、④ **間隔複習**（語塊排程）。
* **交錯波浪難度（Interleaved Wave CEFR）**：
  * 同日交錯「流暢舒適區（`i`）」與「微挑戰伸展區（`i+1`）」，跨 4 單元滾動佇列呈波浪推進（Tier 1 穩健打底 / Tier 2 進階交錯 / Tier 3 高分衝刺），週末進行本週螺旋總驗收與 B2–C1 長篇耐力模擬考。
* **沉浸階段零干擾原則（Zero-Spoiler Rule）**：
  * 在精讀第 1 階段限時閱讀、精聽盲聽答題、微短劇廣播模式期間，維持純淨沉浸；僅於復盤階段點亮結構解析與推薦收藏。

### 1.1 實戰使用場景與串聯玩法（使用者視角）

| 玩法主線 | 適用情境與痛點 | 模組串聯與下一步 |
| :--- | :--- | :--- |
| **日常 15–20 分鐘閉環** | 平日穩健維持讀聽說與語塊手感 | 精讀 → 精聽 → 微短劇（通勤三輪／演戲）→ 語塊 SRS 複習 |
| **週末深讀耐力賽** | 模擬 TOEIC／IELTS 長篇閱讀與獨白抗壓 | 長篇精讀（段落主旨＋重點句拆解）＋ 長篇獨白精聽（原音單段快取＋零額度拆解） |
| **真實生活預演（自定義／外媒）** | 把下週真的會遇到的情境提前練成反射（旅遊改簽、財經新聞、客服報修） | 週末 `--topic` 或貼上外媒文章（`_isCustom`）→ **延伸微短劇（10 輪 5-Beat 拉鋸，可一鍵續拍 EP 1 → EP 2 → EP 3）**＋**延伸口說（3 主攻＋2 加分）** |
| **深度複習講義（`handout`）** | 週末總複習或離線平板／列印精讀 | 匯出 JSON → 產出含 1v1 家教語感拆解、避開直譯、語氣重音、連音提示與談判路標（`signpost`）的 HTML 講義 |

---

## 2. 雙軌文法架構：`G01–G27` 句法主軸 + `M01–M03` 防扣分微觀地雷

> - **句法主軸（`GRAMMAR_MASTER_NODES`：`G01`–`G27`）**：用於進度分母、Placement 測驗與每日例行輪抽；每個節點追蹤 4 階熟練度（`unseen` → `concept` → `input` → `output`）與實戰盲區（`blindspot`）。
> - **微觀地雷軌（`MICRO_TRAP_NODES`：`M01`–`M03`）**：獨立於 27 節點進度之外，專供防扣分速查、`writing_coach.js` 批改歸類與錯題追蹤；統一透過 `getGrammarNodeById(id)` / `isValidGrammarId(id)` 查詢。

| ID | 層級 | 節點標題（`title`） | 核心公式（`formula`） | 預設分類標籤（`vaultTag`） |
| :--- | :--- | :--- | :--- | :--- |
| `G01` | Lv.1 總文法 | 五大基本骨架與受詞補語 | `S + V + O + OC (V-ing / adj. / p.p.)` | `#強調與平行結構` |
| `G02` | Lv.1 總文法 | 基礎時態與進行式畫面感 | `常態事實 V / V-s ｜ 當下畫面 be + V-ing` | `#時態與完成式時間軸` |
| `G03` | Lv.1 總文法 | 完成式時間軸 (`have/had + p.p.`) | `have/has + p.p.（累積至今） ｜ had + p.p.（過去的過去）` | `#時態與完成式時間軸` |
| `G04` | Lv.1 總文法 | 主動 vs. 被動語態與焦點轉換 | `S(受影響者) + be + p.p. (by 執行者)` | `#語氣與情態分寸` |
| `G05` | Lv.1 總文法 | 基本關係子句 (`who / which / that`) | `N + who/which/that + 子句 ｜ N, who/which + 補充說明` | `#分詞與名詞化精簡` |
| `G06` | Lv.1 總文法 | 名詞子句 (`that / what / whether`) | `that + [完整句] ｜ what + [缺主詞或受詞的殘缺句]` | `#分詞與名詞化精簡` |
| `G07` | Lv.1 總文法 | 不定詞 (`to V`) vs. 動名詞 (`V-ing`) | `V + to V（未來目的） ｜ V + V-ing（已發生／抽象經驗）` | `#分詞與名詞化精簡` |
| `G08` | Lv.1 總文法 | 情態助動詞與語氣分寸 | `could / might / would / should + 原形動詞` | `#語氣與情態分寸` |
| `G09` | Lv.2 多益專攻 | 詞性位置秒判（名／動／形／副） | `限定詞 + [副詞] + [形容詞] + 名詞 ｜ 連綴動詞 + 形容詞` | `#強調與平行結構` |
| `G10` | Lv.2 多益專攻 | 長修飾語下的主詞動詞一致 | `真主詞 + [介係詞片語 / 關係子句] + 對應單複數動詞` | `#強調與平行結構` |
| `G11` | Lv.2 多益專攻 | 介係詞 vs. 連接詞陷阱 | `Although / While / Because + [S + V] ｜ Despite / During / Because of + [N / V-ing]`（語意與搭配見 `M03`） | `#轉折與對比` |
| `G12` | Lv.2 多益專攻 | 讓步與對比結構 (`While / Whereas`) | `While / Whereas + 子句 A, 子句 B`（絕不加 `but`） | `#轉折與對比` |
| `G13` | Lv.2 多益專攻 | 條件句與要求／建議假設語氣 | `Should you need... ｜ 觸發字(動詞/形容詞/名詞) + that S + (not) V原形 / be p.p.` | `#因果與條件假設` |
| `G14` | Lv.2 多益專攻 | 比較級、倍數與程度修飾 | `much / far / significantly + 比較級 ｜ The + 比較級..., the + 比較級...` | `#強調與平行結構` |
| `G15` | Lv.2 多益專攻 | 分詞形容詞與使役動詞 | `V-ing（令人…） vs. V-ed（感到…） ｜ make/have/get + O + V / p.p.` | `#因果與條件假設` |
| `G16` | Lv.2 多益專攻 | 平行結構與對等連接詞 | `not only A but also B ｜ both A and B ｜ A rather than B` | `#強調與平行結構` |
| `G17` | Lv.3 雅思高分 | 動名詞片語當主詞與名詞化 | `[V-ing + O] + 單數動詞 ｜ 抽象名詞化主詞` | `#分詞與名詞化精簡` |
| `G18` | Lv.3 雅思高分 | 分詞構句、獨立結構與 `with` 附帶狀況 | `V-ing / p.p., S + V ｜ S1 + V-ing/p.p., S2 + V2 ｜ With + O + V-ing/p.p./adj./介片` | `#分詞與名詞化精簡` |
| `G19` | Lv.3 雅思高分 | 非真實假設與遺憾語氣 | `If S + had + p.p., S + would have + p.p. ｜ I wish S + had + p.p.` | `#因果與條件假設` |
| `G20` | Lv.3 雅思高分 | 學術與職場委婉語氣 (`Hedging`) | `tend to / is likely to / arguably / to some extent` | `#語氣與情態分寸` |
| `G21` | Lv.3 雅思高分 | 強調句與修辭焦點 | `It is [焦點] that... ｜ What [主詞做的事] is... ｜ the very + N` | `#強調與平行結構` |
| `G22` | Lv.3 雅思高分 | 否定副詞與強調倒裝 | `Not only / Rarely / Seldom / Under no circumstances + 助動詞 + S + V` | `#強調與平行結構` |
| `G23` | Lv.3 雅思高分 | 進階關係詞與長句銜接 | `whereby / in which ｜ 數量詞 + of which / of whom` | `#轉折與對比` |
| `G24` | Lv.3 雅思口說 | 口語自然省略與話語標記 | `Not that I mind... / Mind you, ... / Come to think of it, ...` | `#語氣與情態分寸` |
| `G25` | Lv.2 多益專攻 | 間接引語與時態一致 | `S + stated/argued (過去式) + that + 時態退一格`（真理／現況／現在式引述例外） | `#時態與完成式時間軸` |
| `G26` | Lv.3 雅思高分 | 同位語與同位語子句 | `N, 同位語, + V ｜ 抽象名詞 + that + 完整子句`（禁 `which`） | `#分詞與名詞化精簡` |
| `G27` | Lv.3 雅思高分 | 插入語與語氣限定 | `S, while well-intentioned / to a large extent / if not impossible, + V` | `#語氣與情態分寸` |

### 防扣分微觀地雷軌（`MICRO_TRAP_NODES`：`M01`–`M03`）

| ID | 標題 | 核心規則摘要 |
| :--- | :--- | :--- |
| `M01` | 冠詞與名詞可數性 | `a/an/the/零冠詞`、高頻不可數誤加 `-s`、`staff` 集合名詞、同字不同意、`a/the number of`、`few/little` |
| `M02` | 代名詞指代與一致性 | `This + 抽象摘要名詞`、比較替代詞 `one/ones` vs. `that/those`、`another/the other/others/the others` |
| `M03` | 介係詞語意與固定搭配 | `by/until`、`in/within`、及物動詞禁多加介係詞、`result in/from`、介係詞 `to + V-ing`、職場固定搭配 |

---

## 3. 全站定案命名 ↔ 底層技術鍵對照表

> 表現層全面採用自然中文命名；底層 `localStorage` 鍵名、函式名稱與 JSON 格式維持原名以確保 100% 向下相容。

| UI 與文件定案命名 | 原生技術術語 | 底層保留技術鍵名 / 接口 |
| :--- | :--- | :--- |
| **`英語實戰`** | Dual-Track English OS | `dual_track_english_os_v6`, `dt_*`, `DT*` |
| **`間隔複習`** | SRS / 記憶排程 | `dt_chunk_srs`, `DTChunkSRS` |
| **`長難句拆解`** | X-ray（閱讀） | `xray_sentences`, `rd-xray-inspector` |
| **`考點與語流拆解`** | X-ray（聽力） | `xray_highlights` |
| **`讀後口說`** | R2S / 讀後口述 | `read_to_speak_*`, `submitR2S()` |
| **`改錯實戰`** | Error Surgery / 句子手術台 | `surgeryMode`, `submitSurgery()`, `grammar_drills` |
| **`常忘卡`** | Leech（頑固卡） | `sched.state === 'suspended'`, `lapses >= 4` |
| **`泛聽泛讀`** | Extensive Input | `dt_input_log`, `DTInput`, `data/input_sources.json` |
| **`5 題快測`** | Sprint 5 | `#modal-sprint5` |
| **`語感與句型雙層解析`** | 雙軌深度解析 | internal coach prompt constants |

---

## 4. 系統架構與檔案地圖（v7.0 分層架構，全檔 `<= 700L`）

* **Runtime**：Zero-build 純前端 HTML5 + Tailwind CSS（CDN）+ 外部化 `css/app.css` + Vanilla JS（IIFE 門面＋子模組工廠 `window.__DT*Modules.*`），部署於 GitHub Pages，支援 iOS Safari PWA。
* **快取版本同步**：所有 HTML 本地 CSS/JS 均以 `node scripts/sync_asset_versions.mjs` 自動寫入 8 碼 SHA-256 `?v=<hash>` 並由 CI 守衛檢查。
* **腳本載入順序（`index.html`，子模組嚴格先於門面載入；完整清單與函式行號見 `docs/_CODEMAP.md`）**：
  `js/data.js` → `js/config.js` → `js/shared_matrix.js` → `js/shared_text.js` → `js/shared_linguistic_guard.js` → `js/core/*.js` (14 檔) → `js/core.js` → `js/strategy/render.js` → `js/strategy.js` → `js/chunk_srs.js` → `js/voice/*.js` (4 檔) → `js/voice.js` → `js/speaking/*.js` (4 檔) → `js/speaking.js` → `js/exam_long_shared.js` → `js/reading/*.js` (6 檔) → `js/reading.js` → `js/listening/*.js` (4 檔) → `js/listening.js` → `js/drama/*.js` (4 檔) → `js/drama.js` → `js/vocab/*.js` (3 檔) → `js/vocab.js` → `js/grammar_lessons_data.js` → `js/grammar/*.js` (2 檔) → `js/grammar.js` → `js/extensive_input.js` → `js/writing_coach_render.js` → `js/writing_coach.js` → `js/weekend.js` → `js/handout_reader.js` → `js/app.js`。

| 檔案 / 目錄 | 全域物件 | 核心職責 |
| :--- | :--- | :--- |
| `index.html` + `css/app.css` + `js/app.js` + `js/handout_reader.js` | `DTApp` / `DTHandoutReader` | App Shell、Dark Lavender 主題樣式、導覽列、設定抽屜（API Key、隱藏分數、AI 額度摘要列、匯出/輕量備份/覆蓋/合併）、共用 Modals、內建講義閱讀器。 |
| `js/data.js` | `DTData` | 靜態種子資料（`INITIAL_TODAY_WORDS`、`RESERVE_POOL`、`A1_A2_BLOCKLIST`、`SPEAKING_MISSIONS`、`TOEIC_PART5_BANK`）。 |
| `js/config.js` | `DTConfig` | `LEVEL_PROFILES`（統一字數：`B1 [260,350]`、`B2 [350,480]`、`C1 [450,600]`）、`SCAFFOLD_PROFILES`、`MODULE_REGISTRY`、`API_TUNING`。 |
| `js/shared_matrix.js` + `js/shared_text.js` + `js/shared_linguistic_guard.js` | `DT_SHARED_MATRIX` / `DTSharedText` / `DTLinguisticGuard` | 前後端共用之多樣性矩陣、純文字詞幹與正規化工具、語言防學錯守衛。 |
| `js/core.js` + `js/core/*.js`（14 檔） | `DTCore`（210 鍵） | 23 鍵宣告式儲存清冊（`STORAGE_REGISTRY`）、V6→V7 IDB 自動遷移、單字清空防護、21 天滑動教材包同步與舊包按需懶載入、原子還原與完整合併、Gist 同步、Gemini API／配額、30 節點文法地圖、`collectToVault` 與共用 UI 元件。 |
| `js/chunk_srs.js` | `DTChunkSRS` | 語塊／句型間隔複習引擎（3 題型、改良 SM-2、每日 8/30 上限、常忘卡寫入錯誤日誌與覆寫回滾、防重入鎖）。 |
| `js/voice.js` + `js/voice/*.js`（4 檔） | `DTVoice`（37 鍵） | 配音選角、Gemini Native TTS（4 模型備援 + 多角色合成 + 配額記帳）、IndexedDB 音訊快取、播放佇列／MediaSession 與多引擎麥克風輸入。 |
| `js/speaking.js` + `js/speaking/*.js`（4 檔） | `DTSpeaking`（55 鍵） | 首頁儀表（近 7 天四股均衡診斷條、常忘卡快捷）、3 關口說任務（Stage 3 Turn 1 倒數與播放復原）、自訂情境與語塊拆分訓練。 |
| `js/exam_long_shared.js` | `DTExamLongShared` | 週末長篇閱讀／聽力共用輔助（breakdown 格式化、捲動定位、題型統計與計時輔助）。 |
| `js/reading.js` + `js/reading/*.js`（6 檔） | `DTReading`（88 鍵） | 3 階段精讀（長難句 3 步拆解、主動回想、讀後口說雙層示範）、4 層點字查詞、週末長篇閱讀。 |
| `js/listening.js` + `js/listening/*.js`（4 檔） | `DTListening`（70 鍵） | 多國口音精聽（Stage 3 附 `🎙️ 跟讀`）、週末長篇聽力（含 `ielts_monologue` 與精準 `blank` 判分）。 |
| `js/drama.js` + `js/drama/*.js`（4 檔） | `DTDrama`（46 鍵） | 微短劇 AI 生成、5-Beat 延伸續拍（EP 1→2→3）、通勤 3 輪 Pimsleur 廣播與 L1/L2/L3 演戲計時模式。 |
| `js/vocab.js` + `js/vocab/*.js`（3 檔） | `DTVocab`（56 鍵） | 詞庫中心（整合間隔複習、三元組、滑卡鍵盤防護、預洗牌 5 題快測、慣用語庫與文法庫）。 |
| `js/grammar.js` + `js/grammar/*.js`（2 檔）+ `js/grammar_lessons_data.js` | `DTGrammar`（36 鍵） / `DTGrammarLessons` | 30 節點文法總地圖（`G01`–`G27` + `M01`–`M03`）、靜態微講義與 `DTGrammarSurgeryBank`、當日連動 `grammar_drills`、改錯手術台與雷達圖。 |
| `js/strategy.js` + `js/strategy/render.js` | `DTStrategy`（32 鍵） | v6.2 考試策略層（20 張策略卡、計時訓練、快閃模式與去重錯題寫入）。 |
| `js/extensive_input.js` | `DTInput` | 泛聽泛讀中心（`data/input_sources.json` 分級來源、自訂來源聽/讀分類、30 秒快登、週/季 25h 儀表板）。 |
| `js/writing_coach.js` + `js/writing_coach_render.js` | `DTWriting` | 寫作批改中心（10m PEEL / 20m / 40m 三階計時與即時讀秒、官方 Rubric、前端防幻覺標灰、單段 +1 band 升級、3 篇範文校準）。 |
| `js/weekend.js` | `DTWeekend` | 週末深讀 5 步深度閉環（清倉間隔複習與錯題 → 長篇聽力 → 長篇閱讀 → 每週限時寫作 → 本週週報與備份）。 |

---

## 5. 資料儲存、備份合併與雲端同步（23 個 `localStorage` 鍵 + 2 座 IndexedDB）

> 唯一事實來源：`js/core/storage_registry.js` 的 `STORAGE_REGISTRY`（受 `tests/refactor_export_guard.test.mjs` CI 守衛驗證，禁止未登記之 `localStorage` 字面鍵）。

### 5.1 學習資料與暫存（`resetAllLearningData()` 清空，17 鍵）
| Key | 用途 | 所在模組 |
| --- | --- | --- |
| `dual_track_english_os_v6` | 主學習狀態 JSON（單字庫、輕量歷史清單、統計、`weekendState`、AI 額度、`_storageSchemaVer: 7`） | `js/core/state_vocab.js` |
| `dt_loaded_packs` | 已匯入之靜態教材包 ID 清單 | `js/core/sync_packs.js` |
| `dt_grammar_vault` | 文法句型收藏庫 | `js/core/vaults.js` |
| `dt_idiom_vault` | 口語語塊收藏庫 | `js/core/vaults.js` |
| `dt_grammar_map_state` | 30 節點文法總地圖進度與 `blindspot` | `js/core/grammar_map.js` |
| `dt_gen_history` | 精讀／精聽／微短劇生成冷卻歷史 | `js/core/diversity.js` |
| `dt_word_cache` | 點字查字典快取（上限 500 筆） | `js/core/ai_helpers.js` |
| `dt_ai_quota_v1` | AI 呼叫次數與 TTS 額度統計 | `js/core/logs_quota.js` |
| `dt_gist_last_sync` | 上次 Gist 同步時間戳（24h 節流） | `js/core/sync_backup.js` |
| `dt_exam_strategy_v1` | 考試策略卡熟練度與陷阱熱力圖紀錄 | `js/strategy.js` |
| `dt_recent_speaking_missions` | 口說近期任務冷卻 | `js/speaking/quest.js` |
| `dt_s3_recent_starters` | 口說 Stage 3 近期開場句型冷卻 | `js/speaking/quest.js` |
| `dt_error_log` | App 擁有之個人化錯誤日誌（3 連對畢業 + 30 天複驗） | `js/core/logs_quota.js` |
| `dt_chunk_srs` | 語塊／句型間隔複習卡片庫 | `js/core/logs_quota.js` |
| `dt_chunk_srs_overflow` | 超過 2,000 張卡時之 IDB 溢出索引與雙向讀寫備份鍵 | `js/core/logs_quota.js` |
| `dt_input_log` | 泛聽泛讀紀錄（來源、分鐘、難度體感、摘要、語塊） | `js/core/logs_quota.js` |
| `dt_output_log` | 寫作（及未來口說）產出與批改紀錄 | `js/core/logs_quota.js` |

*(註：`dt_blob_fb_*` 為 IndexedDB 不可用時由 `storageAdapter` 管理的臨時降級前綴，重置時同步清空。)*

### 5.2 憑證與同步設定（重置保留、不納入備份匯出，3 鍵）
`dual_track_gemini_api_key`、`dt_gist_sync_id`、`dt_gist_sync_token`

### 5.3 偏好設定（重置保留，3 鍵）
`dual_track_font_scale_v6`、`dt_hide_estimated_score`、`dt_reading_scaffold_mode_v1`

### 5.4 IndexedDB（2 座資料庫）
- `dt_english_data_v1` (`kv_blobs`)：精讀／精聽／微短劇／口說大本文（V6→V7 開機自動離載）、`hist_grammar_drills_*`、超量 `dt_chunk_srs_overflow`、長篇筆記 `exam_note_*`（重置會清空）。
- `dt_english_audio_cache_v1` (`clips`)：離線 AI TTS 語音 WAV 快取（重置保留）。

### 5.5 備份合併、21 天滑動同步與雲端同步
* **21 天滑動教材包同步與按需懶載入**：開機僅同步近 21 天內的新包並快取輕量歷史 metadata；超過 21 天之舊包保留於 `data/packs/` 清單中，使用者點開時才按需 `fetch` 載入並寫入 IDB。
* **輕量備份 / 原子還原 / 完整合併**：支援「輕量個人資料備份」（排除可重建之靜態包內文）；覆蓋還原採交易式快照回滾（寫入異常自動復原，不留半殘狀態）；`mergeBackupPayload()` 完整合併 `words`、`recentHistory`、4 大日誌、`dt_grammar_vault`、`dt_idiom_vault`、`dt_grammar_map_state`、`dt_gen_history`、`dt_chunk_srs_overflow` 與 `hist_grammar_drills_*`。
* **Gist `dt_sync_state_v1`**：同步單字 `status`、`customWords`、`dt_grammar_map_state`、`grammarStats`、`dt_gen_history`、`dt_error_log`（僅 `active`）、`dt_input_log`（近 90 天）、`dt_chunk_srs`（僅 `id` + `sched`）；不同步 `dt_output_log`。
* **輕量產包狀態碼 `dt_gen_state_v1`（硬上限 `< 2.8 KB`）**：含 `grammarMapState`、`grammarStats`、`extraNormKeys`、`targetErrors`（同 `grammar_id` 根因聚類最多 1 條代表錯句，共 3–4 條）、`dueChunks`、`inputThemes`、`difficultyTier`（`1|2|3`）。

---

## 6. 工程禁忌（Critical Invariants）

1. **禁止在頂層 `root.innerHTML` 容器加上 `.fade-in`**：會導致重繪時全螢幕閃黑。
2. **禁止覆寫 `.hidden { display: none !important; }`**：桌面版頂部導覽列依賴 Tailwind `lg:flex` 覆蓋 `.hidden`。
3. **所有 `localStorage` 與 `IndexedDB` 讀寫必須包在 `try/catch` 中**：因應 iOS Safari 私密瀏覽與配額限制，且新鍵須於 `STORAGE_REGISTRY` 註冊。
4. **資料安全底線**：新增功能絕不可破壞或清空既有的 `state.words` 與歷史紀錄結構（包含使用者清空單字後重整不應被初始種子覆蓋）。
