---
name: 英文講義v2
description: 將英語實戰 v6.1+ 每日標準包或週末深讀包 JSON 轉化為雙份高密度互動 HTML 講義（讀寫講義 rw_template_v2.html ＋ 口說與聽力講義 speaking_template_v2.html），內建 MS Edge 導讀模式與 Python 雙回合品質檢核。
---

# 英文講義 v2.1（對齊 英語實戰 v6.1+ 與週末深讀模式）

## 1. 模式自動識別與雙回合交付
- **平日標準包**（偵測到 `readings` / `listenings` / `dramas` / `words`）：
  - **Turn 1（讀寫講義）**：套用 `rw_template_v2.html` 產出 PART 01 文法（含 `grammar_drills` 底層邏輯與口訣）→ PART 02 單字（含 `register` 三分法、`confusables`、`upgrade_from`、`reviewWordsBanner`）→ PART 03 精讀（含 3 步長難句拆解＋語序還原、`recall_drills` 主動回想、`read_to_speak_models` 雙層示範、`furtherInput`）→ APPENDIX（整合原題庫＋全部 `grammar_drills`）。
  - **Turn 2（口說與聽力講義）**：套用 `speaking_template_v2.html` 產出多篇 `scripts`（微短劇 ＋ 精聽 L1/L2 全句逐句精講、音標連音與跟讀骨架、`reviewHits` 重現舊字）。
- **週末深讀包**（偵測到 `_examLong: true` 或 `longReadings` / `longListenings`）：
  - **Turn 1**：多文件長篇閱讀排版（支援 `Document 1–3` 標籤列、`MATCH_HEADING` 段落標題配對、跨篇雙證據標籤與 `weekReviewWords`）。
  - **Turn 2**：多組長聽力與 IELTS Section 4 單人長獨白（設 `isMonologue: true`，切換為分段演講精講卡＋轉折訊號詞 `signpost`）。

## 2. 全站命名與 MS Edge 導讀寫作鐵律
1. 全面採用定案中文命名：`英語實戰`、`長難句拆解`、`讀後口說`、`間隔複習`、`改錯實戰`、`泛聽泛讀`。
2. **禁止在英文例句內夾雜中文括號註解**（如 `I took a fare (車資)`）；所有中文說明獨立放置於 `note` / `tip` / `zh` 欄位，確保 MS Edge 朗讀英文句不卡頓。
3. 所有英文內容容器皆具 `lang="en"`，中文區塊維持 `lang="zh-Hant"`。

## 2.5 雙模板注入 JSON Schema 精確契約
- **讀寫講義 (`rw_template_v2.html`, `__HANDOUT_DATA__`)**：
  - 頂層：`title`, `isWeekend` (bool), `reviewWordsBanner: string[]`, `grammar: [{ id, title, logic_zh, mnemonic_zh, examples: [{ en, zh }] }]`, `words: [{ word, register, upgradeFrom, zhDef, exampleEn, exampleZh, confusables: [{ word, diff_zh, wrong_en, right_en }] }]`, `readings: [{ title, level, documents?: [{ label, paragraphs: string[] }], paragraphs?: [{ en, zh } | string], xrays: [{ basic, mid, advanced, wordOrderRestore }], recallDrills: [{ prompt_zh, scaffold_en, answer_en }], readToSpeak: { casual: { en }, exam: { en } }, furtherInput?: { search_keywords, why_zh } }]`, `appendixQuiz: [{ question | stem_en | wrong_en, answer | correct_en, why_zh }]`。
- **口說與精聽講義 (`speaking_template_v2.html`, `__HANDOUT_DATA__`)**：
  - 頂層：`title`, `reviewHits: string[]`, `scripts: [{ title, isMonologue?: bool, lines: [{ role?, signpost?, en, phonetic?, zh, tutorPoint }], quickQA?: [{ q, a }] }]`。

## 3. Python 品質檢核閘道（Quality Gate）

```python
import json, re

EN_STR_KEYS = {
    "en", "exampleEn", "basic", "mid", "advanced", "answer_en", "right_en",
    "wrong_en", "word", "upgradeFrom", "scaffold_en", "question", "stem_en",
    "answer", "correct_en", "search_keywords", "signpost", "q", "a"
}
EN_LIST_KEYS = {"paragraphs", "reviewWordsBanner", "reviewHits"}

def run_common_gate(data: dict) -> list[str]:
    errors = []
    if not isinstance(data, dict):
        return ["Root payload must be a JSON object"]
    if not str(data.get("title") or "").strip():
        errors.append("Missing top-level title")
    # 檢查所有英文欄位（含 19 個字串鍵與 3 個陣列鍵）是否誤夾中文括號註解
    def scan_en(obj, path=""):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in EN_STR_KEYS and isinstance(v, str):
                    if re.search(r"[\u4e00-\u9fff]", v):
                        errors.append(f"{path}.{k} contains Chinese characters (breaks Edge TTS)")
                elif k in EN_LIST_KEYS and isinstance(v, list):
                    for i, item in enumerate(v):
                        if isinstance(item, str) and re.search(r"[\u4e00-\u9fff]", item):
                            errors.append(f"{path}.{k}[{i}] contains Chinese characters (breaks Edge TTS)")
                        elif isinstance(item, (dict, list)):
                            scan_en(item, f"{path}.{k}[{i}]")
                else:
                    scan_en(v, f"{path}.{k}")
        elif isinstance(obj, list):
            for i, it in enumerate(obj):
                scan_en(it, f"{path}[{i}]")
    scan_en(data, "root")
    return errors

def run_rw_gate(data: dict) -> list[str]:
    errors = run_common_gate(data)
    is_weekend = bool(data.get("isWeekend"))
    readings = data.get("readings") or []
    if not readings:
        errors.append("rw: readings[] cannot be empty")
    for idx, r in enumerate(readings):
        if not is_weekend:
            for xi, x in enumerate(r.get("xrays") or []):
                if not x.get("basic") or not x.get("mid") or not x.get("advanced"):
                    errors.append(f"rw: readings[{idx}].xrays[{xi}] must have basic, mid, advanced")
            recalls = r.get("recallDrills") or []
            if len(recalls) < 1:
                errors.append(f"rw: readings[{idx}] missing recallDrills")
    for wi, w in enumerate(data.get("words") or []):
        if w.get("register") not in ("口語", "通用", "正式"):
            errors.append(f"rw: words[{wi}] invalid register {w.get('register')}")
    return errors

def run_speaking_gate(data: dict) -> list[str]:
    """支援多篇 scripts 陣列並向下相容單數 script，修正舊版第 301 行單複數檢核 Bug。"""
    errors = run_common_gate(data)
    scripts = data.get("scripts")
    if scripts is None and data.get("script") is not None:
        scripts = [data.get("script")]
    if not isinstance(scripts, list) or len(scripts) == 0:
        errors.append("speaking: scripts[] (or script) must be non-empty")
        return errors
    total_lines = 0
    for si, sc in enumerate(scripts):
        lines = sc.get("lines") or []
        if not lines:
            errors.append(f"speaking: scripts[{si}].lines cannot be empty")
            continue
        is_mono = bool(sc.get("isMonologue"))
        for li, line in enumerate(lines):
            total_lines += 1
            if not is_mono and not str(line.get("role") or "").strip():
                errors.append(f"speaking: scripts[{si}].lines[{li}] missing role")
            if not str(line.get("en") or "").strip():
                errors.append(f"speaking: scripts[{si}].lines[{li}] missing en")
            if not str(line.get("zh") or "").strip():
                errors.append(f"speaking: scripts[{si}].lines[{li}] missing zh")
            if not is_mono and not str(line.get("phonetic") or "").strip():
                errors.append(f"speaking: scripts[{si}].lines[{li}] missing phonetic")
            if not str(line.get("tutorPoint") or "").strip():
                errors.append(f"speaking: scripts[{si}].lines[{li}] missing tutorPoint")
    if total_lines == 0:
        errors.append("speaking: total lines must be > 0")
    return errors

def inject_template(template_html: str, payload: dict, marker: str = "__HANDOUT_DATA__") -> str:
    return template_html.replace(marker, json.dumps(payload, ensure_ascii=False))
```
