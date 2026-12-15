# Dual-Track English OS v6 — Product & Technical Specification

> **Purpose**: This document is the single source of truth for onboarding any AI agent or developer session onto **Dual-Track English OS v6** (`TOEIC 900 + IELTS 8.0 + Natural Daily/Podcast Fluency`).

---

## 1. Architecture & Runtime Overview

- **Stack**: Zero-build, pure client-side HTML5 + Tailwind CSS (CDN) + Vanilla JavaScript (IIFE modules on `window.*`). Ready for static hosting (GitHub Pages) and iOS Safari "Add to Home Screen" PWA (`manifest.json`).
- **Vocab-First & AI-Driven**: Vocabulary & `sentence_fix` items in `localStorage` anchor daily Speaking, Listening, Reading, Micro-Drama, and Grammar generation. Built-in seed data (`js/data.js`) powers Vocab, Grammar, and Speaking missions offline; Listening, Reading, and Micro-Drama rely on Gemini AI generation + `recentHistory` (static repetitive demo packs were removed).
- **Unified UI Patterns**:
  - Pure inline SVG icons via `DTCore.icon()` (no decorative emojis on interactive buttons).
  - Unified error handling via `DTCore.renderApiErrorBanner(err, opts)` (429 `retry in` parsing, Timeout, Network/5xx, `NO_API_KEY`, collapsible technical details with `word-break: break-all`).
  - Scheme B zero-shift two-layer playback control card (`min-height: 68px`, pulsing dot, `2px` bottom progress bar, Pause/Resume in-place + Reset `↺`, Ghost auxiliary toolbar) shared across Micro-Drama and Listening Stage 2.
- **Script Load Order** (in `index.html`, order matters):
  1. `./js/data.js` → `window.DTData`
  2. `./js/core.js` → `window.DTCore`
  3. `./js/voice.js` → `window.DTVoice`
  4. `./js/speaking.js` → `window.DTSpeaking`
  5. `./js/reading.js` → `window.DTReading`
  6. `./js/listening.js` → `window.DTListening`
  7. `./js/drama.js` → `window.DTDrama`
  8. `./js/vocab.js` → `window.DTVocab`
  9. `./js/grammar.js` → `window.DTGrammar`
  10. Inline `window.DTApp` in `index.html` (tab routing, streamlined drawer controls, backup export/import, reset).

---

## 2. File Map

| File | Global | Responsibility |
| :--- | :--- | :--- |
| `index.html` | `DTApp` | App shell, Dark Lavender `:root` CSS variables, safe-area sticky header (`max(12px, env(safe-area-inset-top))`), equal-width mobile bottom nav (`grid-cols-4`), streamlined settings drawer (API key + AI Studio link, model selector, accent strategy, 1-click cache/archive cleanup, IndexedDB audio cleanup, backup **export + import**, reset), and modals (`#modal-drama` & `#modal-grammar` with non-bleeding `backdrop-filter: blur(12px)` sticky headers). |
| `manifest.json` | — | PWA manifest for mobile/iOS Web App installation. |
| `js/data.js` | `DTData` | Seed vocab (`INITIAL_TODAY_WORDS`, `RESERVE_POOL`, `A1_A2_BLOCKLIST`), `SPEAKING_MISSIONS`, `GRAMMAR_TAGS` (8 categories), and `TOEIC_PART5_BANK` (12 questions). |
| `js/core.js` | `DTCore` | State persistence (`dual_track_english_os_v6`), SRS scheduling, `recentHistory` (listening/reading/speaking/drama with pin/delete), `hasTodayHistory`, `pickBalancedTrack` (least-recently-used track rotation), `todayDone` (6 modules), `dailyCounts`, `getGrammarMasteryStats`, `buildPersonalizationBlock`, `callGeminiJSON` (120s timeout, `AbortController`, 429/503 automatic model fallback), `icon()`, `mapApiError()`, `renderApiErrorBanner()`, and `getWaitingStageText()`. |
| `js/voice.js` | `DTVoice` | Unified audio engine: Gemini `v1beta` Native TTS (4-model fallback + 429 cooldown + **Multi-Speaker Batching** with turn-level subtitle sync in `playMultiSpeakerDialogue`), **30-Voice Registry + 7-Dimension Sequential Persona Engine**, persistent **IndexedDB** audio cache (`dt_english_audio_cache_v1`), `queuePaused` timer lock for inter-sentence pauses, and Web Speech API fallback with same-dialogue anti-collision (`excludeVoiceNames`). |
| `js/speaking.js` | `DTSpeaking` | Home dashboard ("今日任務"): **Vocab-First 今日焦點單字** anchor card, 6-module checklist, **state-driven primary CTA** ("一鍵備好今日學習素材（剩 X 篇）" sequential background prep across Listening/Reading/Drama → transitions to smart next-step CTA), **Grammar Lab inline formula + 1-question quick check**, 3-stage speaking quest, custom scenario generator, and speaking history. |
| `js/listening.js` | `DTListening` | Multi-accent listening ("精聽"): AI generator (TOEIC / IELTS / Casual Podcast, 120s timeout, staged waiting card + immediate cancel, `renderApiErrorBanner`), `hasPreparedToday`/`prepareForToday`, Stage 1 Pre-Read (hides system-voice button when `isGeminiCached` is true), Stage 2 Scheme B playback card, Stage 3 X-Ray Transcript with instant zero-quota segment replay (`useGeminiTTS: false`), and history. |
| `js/reading.js` | `DTReading` | 3-stage intensive reading ("精讀"): AI Passage (IELTS / TOEIC / Daily Column, 120s timeout, staged waiting card + immediate cancel, `renderApiErrorBanner`) + Paste Custom Article, `hasPreparedToday`/`prepareForToday`, Stage 1 WPM Blind Read, Stage 2 Quiz / Read-to-Speak, Stage 3 X-Ray Dissection & tap-to-lookup word modal, and history. |
| `js/drama.js` | `DTDrama` | Micro-drama modal (`#modal-drama`): **3-layer IA** (Segmented Control `單集快刷` / `連續劇` → auto-collapsing condition panel with 2×2 scene grid & sitcom episode switcher → **Scheme B** zero-shift player card), explicit `speakers.*.gender` schema, Broadcast Mode (with turn-synced subtitles in both single & commute rounds), Acting Mode (L1 / L2 / L3), `hasPreparedToday`/`prepareForToday`, and history. |
| `js/vocab.js` | `DTVocab` | Dual-track SRS hub ("詞庫"): Vocabulary + `sentence_fix` cards, Top 3 Grammar Weakness Stats + `grammarTagFilter`, list/swipe views, 5-Question Rapid Sprint, Quiz Modal, Grammar Lab launcher, and restock panel. |
| `js/grammar.js` | `DTGrammar` | Grammar Lab (`#modal-grammar`): **8 Dual-Track Micro-Lessons** (persisted `grammarCustomLessons`, weaves today's focus words, **real `sentence_fix` error linkage**), **Focused Timed/AI Drill**, **Sentence Surgery & Combining** (with real user fixes + **mic voice input**), **8-Category Mastery Radar**, and `getHomePreview()` for homepage inline card. |

---

## 3. Design System (Dark Lavender Theme)

- **Single Theme**: Deep Midnight Dark with Lavender Accent defined in `:root` in `index.html`.
  - `--bg: #0A0A10`, `--card: #14141D`, `--elevated: #1C1C28`
  - `--fg: #F4F3FA`, `--fg-soft: #D8D6E8`, `--muted: #A3A0BA`
  - `--accent: #A08FFF` (Lavender), `--accent-hover: #C4B5FD`, `--accent-fg: #0A0A10`, `--accent-soft: rgba(160, 143, 255, 0.15)`
  - Semantic tokens: `--success` / `--success-bg`, `--error` / `--error-bg`, `--warning` / `--warning-bg`, `--info` / `--info-bg`, `--core-bg` / `--core-fg`, `--mod-bg` / `--mod-fg`, `--conn-bg` / `--conn-fg`.
- **Typography**:
  - `.font-en`: `Plus Jakarta Sans` (`line-height: 1.65`)
  - `.font-zh`, `.font-serif-zh`: `Noto Sans TC` (`line-height: 1.8`)
  - `.font-reading`: `Lora` serif for long-form reading passages
- **Button Hierarchy**: At most 1 solid `--accent` Primary button visible per screen/view; auxiliary actions use subtle borders or borderless Ghost buttons.

---

## 4. State Schema & Business Rules (`DTCore`)

### `localStorage` & `IndexedDB` Keys
- `dual_track_english_os_v6`: Main app state JSON
- `dual_track_gemini_api_key`: User Gemini API key (client-side only; never hardcoded or exported in backups)
- `dual_track_gemini_model`: Selected Gemini text model (default `gemini-4-hydrogen`)
- `dual_track_font_scale_v6`: `normal` | `large`
- `dt_english_audio_cache_v1` (IndexedDB, store `clips`): Persistent WAV/PCM audio cache surviving page reloads

### Key State Fields
- `todayDone` / `dailyModulesDone`: Tracks completion of the 6 modules (`speaking`, `listening`, `reading`, `vocab`, `quiz`, `drama`).
- `dailyCounts`: `{ date, newSaved, reviewed }` compared against `DAILY_LIMITS = { newSaved: 12, reviewed: 25 }`.
- `recentHistory`: `{ listening: [], reading: [], speaking: [], drama: [] }` — retains generated records with manual pin (`togglePinRecentHistory`) and delete (`deleteRecentHistory`). Used by `hasTodayHistory()` (prevents duplicate generation in 1-click prepare) and `pickBalancedTrack()` (balances tracks).
- `grammarCustomLessons`: Persisted AI-refreshed micro-lesson examples per grammar tag.
- `grammarStats` & `grammarLessonRead`: Tracks per-tag accuracy across `DTData.GRAMMAR_TAGS` for the Mastery Radar.
- `words`: Array of `word` records and `sentence_fix` records (`subtype`: `speaking | listening | reading | teacher | part5`; `grammarTag`: one of `DTData.GRAMMAR_TAGS`).

---

## 5. AI & Voice Engines

### Gemini Text & Grounding (`DTCore.callGeminiJSON(promptText, opts)`)
- Uses `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`.
- **Timeout & Fallback**: Default `120000ms` (120s). Automatically falls back across `MODELS` (`gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash-lite`) **only on HTTP 429 / 503** (quota/overload), keeping the user's selected primary model on timeout and never overwriting `localStorage` model preference.
- Supports `opts.signal` (`AbortController`), `opts.thinkingLevel`, `opts.systemInstruction`, and `opts.useGoogleSearch`.

### Voice Engine (`DTVoice`)
- **Gemini Native TTS**: `v1beta` with `responseModalities: ["AUDIO"]`, 4-model fallback, `Multi-Speaker Batching` (`playMultiSpeakerDialogue`) with weighted turn-level `onItemStart` subtitle synchronization.
- **Web Speech Fallback**: `playQueue` pre-assigns distinct `SpeechSynthesisVoice` instances per `speakerIndex` (`excludeVoiceNames`) to prevent A/B voice collisions, and `queuePaused` / `pendingQueueNext` locks inter-sentence timers during Pause.

---

## 6. Critical Invariants & Gotchas for Future Agents

1. **NEVER put `.fade-in` on top-level `root.innerHTML` wrappers** — causes full-screen black flashes on re-render.
2. **NEVER add `.hidden { display: none !important; }`** — Tailwind's `lg:flex` on the desktop topbar `<nav>` relies on overriding `.hidden`.
3. **Always guard `localStorage` and `IndexedDB` with `try/catch`** — required for sandboxed previews and private browsing.
4. **Always route API errors through `DTCore.renderApiErrorBanner`** — never display raw Google API error strings or long URLs directly.
5. **Verify after edits**: Run `node --check js/*.js` on all modified JS files.
