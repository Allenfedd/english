# Dual-Track English OS v6 — Product & Technical Specification

> **Purpose**: This document is the single source of truth for onboarding any AI agent or developer session onto **Dual-Track English OS v6** (`TOEIC 900 + IELTS 8.0 + Natural Daily/Podcast Fluency`).

---

## 1. Architecture & Runtime Overview

- **Stack**: Zero-build, pure client-side HTML5 + Tailwind CSS (CDN) + Vanilla JavaScript (IIFE modules on `window.*`). Ready for static hosting (GitHub Pages) and iOS Safari "Add to Home Screen" PWA (`manifest.json`).
- **Offline-First**: Every module works **without** a Gemini API key using curated offline seed data (`js/data.js`). When a user supplies their own Gemini API key (stored only in `localStorage`), AI generation, Google Search Grounding, and Gemini Native TTS unlock automatically.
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
  10. Inline `window.DTApp` in `index.html` (tab routing, drawer controls, TTS quota panel, backup/reset).

---

## 2. File Map

| File | Global | Responsibility |
| :--- | :--- | :--- |
| `index.html` | `DTApp` | App shell, Dark Lavender `:root` CSS variables, 3-font typography, responsive header (`lg:flex`) & mobile bottom nav (`lg:hidden`), settings drawer (incl. **TTS Quota Tracker & Priority Allocation**), and all modals (`#modal-drawer`, `#modal-custom-scenario`, `#modal-lookup`, `#modal-drama`, `#modal-sprint5`, `#modal-quiz`, `#modal-grammar`). |
| `manifest.json` | — | PWA manifest for mobile/iOS Web App installation. |
| `js/data.js` | `DTData` | Offline seed vocab (`INITIAL_TODAY_WORDS`, `RESERVE_POOL`, `A1_A2_BLOCKLIST`), `SPEAKING_MISSIONS`, `OFFLINE_READINGS`, `OFFLINE_LONG_LISTENING`, `OFFLINE_DRAMA`, `GRAMMAR_TAGS` (8 categories), and `TOEIC_PART5_BANK` (12 questions). |
| `js/core.js` | `DTCore` | State persistence (`dual_track_english_os_v6`), SRS scheduling, `recentHistory` (retained with manual pin & delete), `todayDone` (6 modules), `dailyCounts` optimal caps, `inferGrammarTag`, `getGrammarWeaknessStats`, `getGrammarMasteryStats`, `ttsQuotaStats` (Pacific Time daily tracking), `buildPersonalizationBlock`, and `callGeminiJSON` (dynamic `thinkingLevel` + Google Search Grounding). |
| `js/voice.js` | `DTVoice` | Unified audio engine: Gemini `v1beta` Native TTS (4-model fallback + `preferredTtsModel` pinning + 429 cooldown + **Multi-Speaker Batching** via `multiSpeakerVoiceConfig`), **30-Voice Registry + 7-Dimension Sequential Persona Engine** (`rollSequentialPersona`, `sanitizePersona`, `routeVoiceName`), persistent **IndexedDB** audio cache (`dt_english_audio_cache_v1`) + Web Audio API `AudioBuffer` caching, and Web Speech API fallback. |
| `js/speaking.js` | `DTSpeaking` | Home dashboard ("今日任務"), **6-module completion checklist** + daily optimal load bar, **Grammar Lab quick-launch card**, 3-stage speaking quest (Stage 1 Shadowing + Teacher Pick, Stage 2 Chunk Assembly, Stage 3 AI Roleplay with instant free voice + **end-of-chat 1-call Multi-Speaker Replay**), custom scenario generator, full speaking history (pin/delete), and collapsible sprint/drill tools. |
| `js/listening.js` | `DTListening` | Multi-accent listening ("精聽"): Quick Start (3 offline packs) + AI Custom mode (TOEIC / IELTS / Casual Podcast, 7D sequential casting, topic pool + keyword + `📰 近期真實新聞` Search Grounding), 3-stage flow (15s Pre-Read → One-Take Playback via **Multi-Speaker Batching** → X-Ray Transcript with 7D persona reveal, `🎲 重骰選角`, `connected_speech`, `turning_points`, Teacher Picks), and full history (pin/delete). |
| `js/reading.js` | `DTReading` | 3-stage intensive reading ("精讀"): AI Passage (IELTS / TOEIC / Daily Column, topic pool + keyword + `📰 近期真實新聞`) + Paste Custom Article (original or B2 simplify), Stage 1 Timed Blind Read (WPM), Stage 2 Quiz (with verbatim evidence highlight) or Read-to-Speak, Stage 3 X-Ray Dissection (`grammar_tag`, core trunk, chunks, **✍️ 1-sentence imitation micro-practice**, tap-to-lookup word modal), and full history (pin/delete). |
| `js/drama.js` | `DTDrama` | Micro-drama modal (`#modal-drama`): generates 2-speaker sitcoms using today's due review words, supporting Broadcast Mode (single pass / commute loop via **1-call Multi-Speaker Batching**) and Acting Mode (L1 / L2 / L3 improv). |
| `js/vocab.js` | `DTVocab` | Dual-track SRS hub ("詞庫"): Vocabulary + `sentence_fix` cards, **Top 3 Grammar Weakness Stats** + `grammarTagFilter`, list/swipe views, **⚡ 5-Question Rapid Sprint** (mixes SRS items + 2 `TOEIC_PART5_BANK` grammar questions), **📝 Quiz Modal** (MC & Cloze Spelling), **📘 Grammar Lab** launcher, and restock panel. |
| `js/grammar.js` | `DTGrammar` | Grammar Lab (`#modal-grammar`): **8 Dual-Track Micro-Lessons** (formula, TOEIC 3s eye, IELTS Band 6→8 upgrade, Chinglish traps + 2 instant checks), **Focused Timed/AI Drill**, **Sentence Surgery (Error Spotting) & Sentence Combining**, and **8-Category Mastery Radar**. |

---

## 3. Design System (Dark Lavender Theme)

- **Single Theme**: Deep Midnight Dark with Lavender Accent defined in `:root` in `index.html`.
  - `--bg: #0A0A10`, `--card: #14141D`, `--elevated: #1C1C28`
  - `--fg: #F4F3FA`, `--fg-soft: #D2D0E2`, `--muted: #9A98B0`
  - `--accent: #A08FFF` (Lavender), `--accent-hover: #B8ABFF`, `--accent-fg: #0A0A10`, `--accent-soft: rgba(160, 143, 255, 0.15)`
  - Semantic tokens: `--success` / `--success-bg`, `--error` / `--error-bg`, `--warning` / `--warning-bg`, `--info` / `--info-bg`, `--core-bg` / `--core-fg`, `--mod-bg` / `--mod-fg`, `--conn-bg` / `--conn-fg`.
- **Typography**:
  - `.font-en`: `Plus Jakarta Sans` (`line-height: 1.65`)
  - `.font-zh`, `.font-serif-zh`: `Noto Sans TC` (`line-height: 1.8`)
  - `.font-reading`: `Lora` serif for long-form reading passages
- **Radii & Tactile States**:
  - `.v5-card`: `20px` (`--radius-card`) with `--glass-sheen`, `.v5-elevated`: `14px` (`--radius-elev`)
  - `.btn-press`: `@media (hover: hover)` brightness/saturation hover, `:active` `scale(0.97)`, `:focus-visible` 2px `--accent` outline, `:disabled` opacity `0.42`.

---

## 4. State Schema & Business Rules (`DTCore`)

### `localStorage` & `IndexedDB` Keys
- `dual_track_english_os_v6`: Main app state JSON
- `dual_track_gemini_api_key`: User Gemini API key (client-side only; never hardcoded or exported in backups)
- `dual_track_gemini_model`: Selected Gemini text model (default `gemini-4-hydrogen`)
- `dual_track_font_scale_v6`: `normal` | `large`
- `dt_english_audio_cache_v1` (IndexedDB, store `clips`): Persistent WAV/PCM audio cache surviving page reloads

### Key State Fields
- `todayDone`: `{ date, listening, reading, vocab, quiz, drama }` (Speaking completion is tracked via `stageDone: { 1, 2, 3 }` all `true`).
  - **Strict Completion Rules** (no premature check-offs):
    - **Speaking**: All 3 stages (`1, 2, 3`) completed.
    - **Listening**: Entering Stage 3 via `submitStage2()` with `currentSegIdx >= 1 || Object.keys(userAnswers).length > 0`.
    - **Reading**: Completing Stage 1 blind read (`lastWPM > 0`) AND reaching Stage 3 (`setStage(3)`).
    - **Vocab / Sprint 5**: Completing a full 5-question Sprint (`sprintIdx >= sprintItems.length`) OR clearing all due items (`dueAfter.fixCount + dueAfter.wordCount === 0`).
    - **Quiz**: Completing a full Quiz round (`quizIdx >= quizItems.length`).
    - **Drama**: Finishing a broadcast pass/loop OR completing an acting round.
- `dailyCounts`: `{ date, newSaved, reviewed }` compared against `DAILY_LIMITS = { newSaved: 12, reviewed: 25 }` to prevent SRS snowball burnout.
- `recentHistory`: `{ listening: [], reading: [], speaking: [] }` — retains all generated records with manual pin (`togglePinRecentHistory`) and manual delete (`deleteRecentHistory`).
- `ttsTierLimit` (`15` | `100`), `ttsAllowModules` (`{ listening, speaking, drama, vocab }`), `ttsQuotaStats` (`{ datePT, models }` keyed by Pacific Time `America/Los_Angeles`).
- `grammarStats` & `grammarLessonRead`: Tracks per-tag accuracy across `DTData.GRAMMAR_TAGS` for the Grammar Lab Mastery Radar.
- `words`: Array of `word` records and `sentence_fix` records (`subtype`: `speaking | listening | reading | teacher | part5`; `grammarTag`: one of `DTData.GRAMMAR_TAGS`).

---

## 5. AI & Voice Engines

### Gemini Text & Grounding (`DTCore.callGeminiJSON(promptText, opts)`)
- Uses `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`.
- Supports `opts.thinkingLevel` (`low` | `medium` | `high`) and `opts.systemInstruction`.
- When `opts.useGoogleSearch === true`: attaches `tools: [{ google_search: {} }]`, omits `responseMimeType: 'application/json'` (to allow grounding), extracts up to 2 web links into `parsed._groundingSources`, and automatically retries once without search if grounding fails.
- `buildPersonalizationBlock(kind, topicPref, customKeyword, useNews)`: injects topic pool diversity, anti-repeat recent titles, optional keyword, and 2–3 due/review SRS words into AI prompts.

### Voice Engine (`DTVoice`)
- **Gemini Native TTS**: `v1beta` with `responseModalities: ["AUDIO"]`, 4-model fallback (`gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`, `gemini-3.1-flash-tts-preview`, `gemini-2.5-flash-preview-tts`), pins working model in `preferredTtsModel`, skips 429-exhausted models for the PT day, and activates a 5-minute cooldown if all models fail.
- **Multi-Speaker Batching (`playMultiSpeakerDialogue`)**: Synthesizes 2-speaker dialogues in **1 API request** via `multiSpeakerVoiceConfig` across Listening Stage 2, Drama Broadcast/Commute, and Speaking Stage 3 end-of-chat replay (with automatic fallback to `playQueue` if >2 speakers or quota exhausted).
- **Persistent Audio & iOS Safari Resilience**: Single shared `AudioContext` unlocked on user gesture (`unlockAudio`); WAV buffers persisted in **IndexedDB** (`dt_english_audio_cache_v1`) and decoded `AudioBuffer` cached in memory (`geminiAudioCache`) for zero-quota, zero-flicker replay.
- **30-Voice 7-Dimension Sequential Persona (`rollSequentialPersona`)**: Sequentially resolves Nationality → Region → Gender → Age → Whitelisted Role (with acoustic prompt) → 30-Voice Texture Routing (`GEMINI_VOICES`) → Pace (`rate` + `playbackRate`) & Phonetic Clarity (`connected speech`, `weak forms`, `elision`, `glottal stops`).

---

## 6. Critical Invariants & Gotchas for Future Agents

1. **NEVER put `.fade-in` on top-level `root.innerHTML` wrappers** — doing so causes full-screen black flashes on re-render (especially during audio playback). Only use `.fade-in` on small inline sub-cards/popovers.
2. **NEVER add `.hidden { display: none !important; }`** — Tailwind's responsive `lg:flex` on the desktop topbar `<nav>` relies on `lg:flex` overriding `.hidden`.
3. **Always guard `localStorage` and `IndexedDB` with `try/catch`** — required for sandboxed iframe previews and private browsing modes.
4. **Always preserve offline fallbacks** — every AI button must fall back gracefully to `DTData` / `DTGrammar` offline demos/fallbacks when no API key is set.
5. **Verify after edits**: Run `node --check js/*.js` on all modified JS files and test in a real browser with 0 console errors.
