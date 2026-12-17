# Dual-Track English OS v6 — Product & Technical Specification

> **Purpose**: Single source of truth for onboarding any AI agent or developer session onto **Dual-Track English OS v6** (`A2+ Warmup → TOEIC 900 + IELTS 8.0 + Natural Daily Fluency`).
> Also read [COACH_MANIFESTO.md](./COACH_MANIFESTO.md) before modifying prompts, vaults, or UI.

---

## 1. Architecture & Runtime Overview

- **Stack**: Zero-build, pure client-side HTML5 + Tailwind CSS (CDN) + Vanilla JavaScript (IIFE modules on `window.*`). Deployed on GitHub Pages and installable on iOS Safari ("Add to Home Screen" PWA via `manifest.json`).
- **Centralized Config (`js/config.js`)**: Single source of truth (`window.DTConfig`) for `LEVEL_PROFILES` (`A2+`, `B1`, `B2`, `C1`, `C1_PRO`), `SCAFFOLD_PROFILES` (`full`, `structure`, `highlight`), `MODULE_REGISTRY`, `API_TUNING`, and `UI_PREFS` with `localStorage` user overrides (`dt_coach_config_overrides_v1`).
- **Dual-Axis Progressive Reading**: Reading separates **Content Difficulty** (`A2+` / `B1` / `B2` / `C1`) from **Scaffolding Mode** (`全解` / `結構` / `亮點`) and supports 0-Token **Auto-Fading** based on SRS mastery (`state.words`) and 24-node Grammar Map mastery (`dt_grammar_map_state`).
- **Unified UI Patterns**:
  - Pure inline SVG icons via `DTCore.icon()`.
  - Unified error handling via `DTCore.renderApiErrorBanner(err, opts)`.
  - Scheme B zero-shift two-layer playback control card shared across Micro-Drama and Listening Stage 2.
- **Script Load Order** (in `index.html`, order matters, cache-busted with `?v=20261217c`):
  1. `./js/data.js` → `window.DTData`
  2. `./js/config.js` → `window.DTConfig`
  3. `./js/core.js` → `window.DTCore`
  4. `./js/voice.js` → `window.DTVoice`
  5. `./js/speaking.js` → `window.DTSpeaking`
  6. `./js/reading.js` → `window.DTReading`
  7. `./js/listening.js` → `window.DTListening`
  8. `./js/drama.js` → `window.DTDrama`
  9. `./js/vocab.js` → `window.DTVocab`
  10. `./js/grammar.js` → `window.DTGrammar`
  11. Inline `window.DTApp` in `index.html` (tab routing, drawer controls, AirDrop/JSON manual backup export & import, reset).

---

## 2. File Map

| File | Global | Responsibility |
| :--- | :--- | :--- |
| `index.html` | `DTApp` | App shell, Dark Lavender `:root` CSS variables, safe-area sticky header, mobile bottom nav (`grid-cols-4`), settings drawer (API key, model selector, accent strategy, `Transcribe 1` mic test, collapsible **⚙️ 教練微調面板** with 4 daily-feel knobs, storage diagnostics/cleanup, AirDrop/file manual **export + import** with preview), and modals (`#modal-drama`, `#modal-grammar`, `#modal-lookup`). |
| `manifest.json` | — | PWA manifest for mobile/iOS Web App installation. |
| `js/data.js` | `DTData` | Seed vocab (`INITIAL_TODAY_WORDS`, `RESERVE_POOL`, `A1_A2_BLOCKLIST`), `SPEAKING_MISSIONS`, `GRAMMAR_TAGS`, and `TOEIC_PART5_BANK`. |
| `js/config.js` | `DTConfig` | Centralized `LEVEL_PROFILES`, `SCAFFOLD_PROFILES`, `MODULE_REGISTRY`, `API_TUNING`, `UI_PREFS`, deep-merge overrides (`dt_coach_config_overrides_v1`), and `resetOverrides()`. |
| `js/core.js` | `DTCore` | State persistence (`dual_track_english_os_v6`), `storageAdapter` (IndexedDB `dt_english_data_v1` + `localStorage` `QuotaExceededError` auto-offload), `buildBackupPayload()` / `restoreBackupPayload()` / `reloadStateFromStorage()`, SRS scheduling, `GRAMMAR_MASTER_NODES` (`G01`–`G24`) + `openGrammarQuickDrawer()`, dual vaults (`dt_idiom_vault`, `dt_grammar_vault`), `dt_word_cache` (500-item LRU) + `lemmatizeWord()`, `GLOBAL_COACH_SYSTEM_PROMPT` (`A2+`–`C1`), `callGeminiJSON()` (2-stage Google Search, pre-parse `MAX_TOKENS` guard, 429/503 fallback), `transcribeAudioWithGemini()`, and `callDecision2()` (gated by `enableDecision2: false` + 404 circuit-breaker). |
| `js/voice.js` | `DTVoice` | Unified audio engine: Gemini `v1beta` Native TTS (4-model fallback + Multi-Speaker Batching in `playMultiSpeakerDialogue`), `HTMLAudioElement` primary playback with `preservesPitch = true` / `webkitPreservesPitch = true` and `URL.revokeObjectURL` cleanup, persistent IndexedDB audio cache (`dt_english_audio_cache_v1`), and Web Speech API fallback with `excludeVoiceNames`. |
| `js/speaking.js` | `DTSpeaking` | Home dashboard ("今日任務"): Vocab-First focus card, 6-module checklist, state-driven primary CTA ("一鍵備好今日學習素材"), Grammar Lab inline preview, 3-stage speaking quest, custom scenario generator, and speaking history. |
| `js/reading.js` | `DTReading` | 3-stage intensive reading ("精讀"): `A2+` / `B1` / `B2` / `C1` + Custom Paste (`processCustomArticle` upgraded to compact `sentences` schema with `24576` token buffer for >400w); Stage 1 (`全解` / `A2+` collapsible `🗺️ 讀前通關地圖`, `/` sense chunks + `core_idx`, blurred `lit_zh` tap-to-peek, WPM pressure hidden in `full`); Stage 2 (comprehension quiz + optional 1-sentence R2S in `A2+`); Stage 3 (3-mode `全解 / 結構 / 亮點` switcher, 0-Token sequential `SpeechSynthesis` reader with `ttsReaderEpoch` + iOS-safe pause/resume + voice lock, auto-fading `hl: 0` glosses & `Gxx` badges prioritizing `blindspot: true`, `nat_zh` toggle, `A2+` 1-sentence imitation vs IELTS micro-writing, collocations-to-drama duplicate guard + `confirm()`, and 4-layer tap-to-lookup including `key_blockers`, `sentences[].glosses`, and `meta_tags.characters`). |
| `js/listening.js` | `DTListening` | Multi-accent listening ("精聽"): AI generator (`B1`/`B2`/`C1`), Stage 1 Pre-Read, Stage 2 Scheme B playback card, Stage 3 X-Ray Transcript with zero-quota segment replay (`useGeminiTTS: false`), and history. |
| `js/drama.js` | `DTDrama` | Micro-drama modal (`#modal-drama`): Single episode / Sitcom modes, Broadcast Mode (single Gemini TTS synthesis + `playbackRate` speed rounds via `preservesPitch`), Acting Mode (L1 / L2 / L3), `_sourceLabel` tracking for Reading collocation linkage, and history. |
| `js/vocab.js` | `DTVocab` | 3-track SRS hub ("詞庫"): Vocabulary + `sentence_fix` + Idiom Vault + Grammar Vault, Top 3 Grammar Weakness Stats, list/swipe views, 5-Question Rapid Sprint, Quiz Modal, and restock panel (`speakSentenceFix` uses free system speech `useGeminiTTS: false`). |
| `js/grammar.js` | `DTGrammar` | Grammar Lab (`#modal-grammar`): 24-node Grammar Master Map (`Lv.1–Lv.3`), 8 Dual-Track Micro-Lessons, Focused Drill, Sentence Surgery & Combining, and 8-Category Mastery Radar. |

---

## 3. Storage Keys & Manual Backup / Restore

### `localStorage` & `IndexedDB` Keys
- `dual_track_english_os_v6`: Main app state JSON (lightweight `reading` history index points to IndexedDB via `idbKey`)
- `dt_coach_config_overrides_v1`: User overrides for `DTConfig`
- `dt_reading_scaffold_mode_v1`: Persisted Reading scaffold preference (`full` | `structure` | `highlight`)
- `dt_idiom_vault` / `dt_grammar_vault` / `dt_grammar_map_state` / `dt_gen_history` / `dt_word_cache`
- `dual_track_gemini_api_key` / `dual_track_gemini_model` / `dual_track_font_scale_v6`
- `dt_english_data_v1` (IndexedDB, store `kv_blobs`): Persistent large reading payloads (`storageAdapter`)
- `dt_english_audio_cache_v1` (IndexedDB, store `clips`): Persistent WAV/PCM audio cache (`voice.js`)

### Manual JSON Export / Import (`DTApp` + `DTCore`)
- **Export (`exportBackupJson`)**: `await C().buildBackupPayload()` gathers `dual_track_english_os_v6` (with `lookupCache` cleared), `_idbBlobs` from `dt_english_data_v1`, `_vaults`, and `_coachConfig`, stamped with `_backupFormat` and `_exportedAt`. Uses `navigator.canShare({ files })` on iPhone Safari (AirDrop / iCloud Drive, ignoring `AbortError`) with `<a download>` fallback (`dual-track-backup-YYYYMMDD-HHmm.json`).
- **Excluded from Backups**: `dual_track_gemini_api_key`, `dual_track_gemini_model`, and `dt_english_audio_cache_v1` (TTS WAV audio).
- **Import (`importBackupJson`)**: Validates JSON structure, shows a preview `confirm()` (export timestamp, word count, reading count), `await`s `restoreBackupPayload(parsed, { awaitBlobs: true, clearMissingConfig: true })`, calls `reloadStateFromStorage()`, and reloads the page to ensure zero stale in-memory `state` bleed.

---

## 4. AI & Voice Engines

### Gemini Text & Grounding (`DTCore.callGeminiJSON(promptText, opts)`)
- Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`.
- **Two-Stage Google Search**: When `opts.useGoogleSearch` is `true`, Stage 1 runs plain-text `google_search` (`maxOutputTokens: 1200`, `thinkingLevel: 'low'`) to extract verified facts + `_groundingSources`; Stage 2 injects those facts with `google_search` OFF and `responseMimeType: 'application/json'` ON (preventing syntax corruption).
- **Pre-Parse `MAX_TOKENS` Guard**: Checks `candidates[0].finishReason === 'MAX_TOKENS'` **before** `JSON.parse()` and logs `usageMetadata`.
- **Fallback**: Automatically falls back across `MODELS` (`gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash-lite`) only on HTTP 429 / 503.
- **Auxiliary Models**:
  - `gemini-transcribe-1`: Used by `DTCore.transcribeAudioWithGemini()` (mic test in Settings Drawer, `audio/mp4` on iOS Safari).
  - `gemini-decision-2`: Currently disabled via `DTConfig.API_TUNING.enableDecision2: false` (returns 404 on `v1beta` REST) with a session circuit-breaker.

### Voice Engine (`DTVoice` & Reading System Reader)
- **Gemini Native TTS**: `v1beta` `Multi-Speaker Batching` (`playMultiSpeakerDialogue`) using `HTMLAudioElement` with `preservesPitch = true` so Drama speed rounds reuse a single cached synthesis.
- **Reading Stage 3 System Reader**: Sequential sentence-by-sentence `SpeechSynthesisUtterance` (`s.chunks.join(' ')`, 360ms inter-sentence pause, `0.85x / 1.0x`), protected by `ttsReaderEpoch`, voice lock (`ttsReaderVoice`), iOS-safe `cancel()`-based pause/resume, and `stopSystemReader()` wired into `switchTab()`, `openDrawer()`, and `setStage()`.

---

## 5. Critical Invariants & Gotchas for Future Agents

1. **NEVER put `.fade-in` on top-level `root.innerHTML` wrappers** — causes full-screen black flashes on re-render.
2. **NEVER add `.hidden { display: none !important; }`** — Tailwind's `lg:flex` on the desktop topbar `<nav>` relies on overriding `.hidden`.
3. **Always guard `localStorage` and `IndexedDB` with `try/catch`** — required for Safari quota limits and private browsing.
4. **Always route API errors through `DTCore.renderApiErrorBanner`** — never display raw Google API error strings or long URLs directly.
5. **Never duplicate `paragraphs` in Reading prompts** — `normalizeCompactArticle()` reconstructs `paragraphs` (`text` and `zh`) and `vocab_glossary` (`hl: 1`) from `sentences`.
6. **Verify after edits**: Run `node --check` on all modified JS files.
