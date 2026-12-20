# Dual-Track English OS v6 — 文件導覽（AI Onboarding Index）

> **專案宗旨**：專為台灣學習者打造的零後端、純前端雙語語感教練系統（`A2+ Warmup → TOEIC 900 + IELTS 8.0 + Natural Daily Fluency`）。
> 拒絕孤立死背與僵硬翻譯腔，透過 **24 節點文法總地圖（`G01`–`G24`）**、**三軌資產庫（高階單字／口語慣用／文法骨架）** 與 **零劇透沉浸練習閉環**，訓練母語者直覺與實戰輸出。

---

## 你該讀哪幾份文件？（AI 閱讀路由）

| 文件 | 適用對象 | 內容涵蓋 |
| :--- | :--- | :--- |
| **[01_PRODUCT_AND_ARCHITECTURE.md](./01_PRODUCT_AND_ARCHITECTURE.md)** | **程式開發／重構 AI Agent**（必讀） | 產品教學哲學、3 態單字狀態機、Zero-build 檔案地圖、`localStorage` / IndexedDB 鍵值、雲端同步（方案 C 靜態包 + 方案 B Gist）、AI/TTS 管線與工程禁忌。 |
| **[02_AI_PROMPTS_REFERENCE.md](./02_AI_PROMPTS_REFERENCE.md)** | **修改 App 內 Prompt／除錯的 AI** | App 內所有即時互動、批改、語音轉錄與生成函式的 `systemInstruction`、`userPrompt` 原文與 `thinkingLevel` 配置。 |
| **[03_EXTERNAL_AI_CONTENT_SPEC.md](./03_EXTERNAL_AI_CONTENT_SPEC.md)** | **互動批改與口說角色扮演** | 外部 AI 模型進行互動批改（R2S、X-ray 仿寫、微寫作、句子手術台、L3 即興）與客製化口說任務（`customMission`）之規格。 |
| **[04_DAILY_GENERATOR_SPEC.md](./04_DAILY_GENERATOR_SPEC.md)** | **會話教材生產器（唯一真實來源）** | 最新瘦身版每日標準包（`2 精讀 + 2 精聽 + 1 微短劇 + 10–15 新字`）與 `--weekend` 週末深讀包之 `full+` 生成規則、`G01`–`G24`、Schema 與 `scripts/` 校驗打包工作流。 |
