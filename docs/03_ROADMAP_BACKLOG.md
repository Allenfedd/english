# 英語實戰 — 後續演進與暫緩項目規格（Roadmap Backlog）

> **定位**：本文件完整封存經使用者拍板暫緩之功能規格，保留資料結構與設計細節，待未來需要時可直接無縫啟動開發。

---

## 1. [暫緩] A1：口說 120 秒錄音轉錄批改 ＋ 45 秒縮時重講

### 1.1 設計目標與使用流程
1. **題目與 60 秒構思**：支援 IELTS Part 2（2 分鐘個人獨白）與職場／日常情境口說，先給予 60 秒關鍵字筆記（不給整句稿）。
2. **120 秒單次錄音**：沿用 `js/voice.js` 既有 `MediaRecorder` 與 `transcribeWithGemini`（`gemini-transcribe-1`）。
3. **保留贅詞與停頓之逐字轉錄**：
   - 轉錄指令必須明確禁止自動修飾文法或刪除口語填充詞（保留 `um`, `uh`, `like`, `you know`, `[pause 2.5s]` 與自我修正）。
4. **4 面向官方口說評分（FC / LR / GRA / PR）**：
   - `FC`（Fluency & Coherence）：依語速（WPM）、停頓次數與轉折連貫度評分。
   - `LR`（Lexical Resource）：同義替換與自然搭配詞使用。
   - `GRA`（Grammatical Range & Accuracy）：句型變化與實戰錯句。
   - `PR`（Pronunciation）：因純文字轉錄無法直接聽見音素與重音，**僅在直接上傳音檔給多模態模型時評分，否則標註「文字轉錄模式不估發音分」**。
5. **45 秒縮時重講（Immediate Retell）**：
   - 看完 3 個最關鍵修正點（`top_fixes`）後，強制提供「🎙️ 45 秒立刻重講一次」按鈕，並於介面並排顯示第 1 輪與第 2 輪的修正命中對比。

### 1.2 防幻覺 5 條硬規則
1. 所有 `evidence` 與 `wrong_en` 必須為逐字轉錄稿之子字串；前端執行正規化比對，未命中者標灰不計分。
2. 禁止將轉錄 ASR 常見同音誤植直接判定為文法錯誤（若信心低應標註「疑似辨識誤差」）。
3. 僅回饋最多 3 條最高影響力修正點，避免認知超載。
4. 單次口說範例只升級最關鍵的 2–3 句，保留學習者原意。
5. 分數以範圍區間（如 `[6.0, 6.5]`）呈現，並受全站「隱藏預估分數」開關控制。

### 1.3 資料結構（已預留於 `dt_output_log`）
```json
{
  "id": "out_spk_20261225_1",
  "date": "2026-12-25",
  "mode": "speaking_120s",
  "prompt_id": "ielts_p2_01",
  "duration_sec": 114,
  "transcript_raw": "...",
  "retell_transcript": "...",
  "overall_band_range": [6.0, 6.5],
  "bands": { "fc": {}, "lr": {}, "gra": {}, "pr": null },
  "top_fixes": [],
  "audio_blob_key": "audio_out_spk_20261225_1"
}
```

### 1.4 IndexedDB 音檔輪替策略
- 錄音檔（`webm`/`mp4`）獨立存於 IndexedDB，不寫入 `localStorage`，且**不納入 Gist 同步與一般 JSON 備份**。
- 採 LRU 上限輪替（最多保留最近 10 筆錄音或總容量 ≤ 25 MB），超額時自動刪除最舊音檔但保留文字轉錄與評分紀錄。
