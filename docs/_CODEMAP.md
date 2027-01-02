# Code Map（自動產生，勿手改）

> 由 `node scripts/gen_codemap.mjs` 自動生成，用來讓 AI 模型快速定位函式起訖行號與工廠依賴，避免整檔重讀大檔。
> 掃描範圍：`js/**/*.js`、`scripts/**/*.mjs`、`tools/handout/*.js`（共 67 檔、36,280 行）

## 檔案總覽

| 檔案 | 行數 | 讀取策略 | 全域物件 | API 數 |
|---|---:|---|---|---:|
| `js/app.js` | 412 | 可整檔讀 | `DTApp` | 21 |
| `js/chunk_srs.js` | 624 | 可整檔讀 | `DTChunkSRS` | 19 |
| `js/config.js` | 163 | 可整檔讀 | `DTConfig` | 4 |
| `js/core/ai_helpers.js` | 359 | 可整檔讀 | `__DTCoreModules` | 29 |
| `js/core/ai.js` | 278 | 可整檔讀 | `__DTCoreModules` | 3 |
| `js/core/coach_picks.js` | 295 | 可整檔讀 | `__DTCoreModules` | 5 |
| `js/core/diversity.js` | 417 | 可整檔讀 | `__DTCoreModules` | 13 |
| `js/core/grammar_map.js` | 645 | 可整檔讀 | `__DTCoreModules` | 22 |
| `js/core/history_weekend.js` | 404 | 可整檔讀 | `__DTCoreModules` | 21 |
| `js/core/logs_quota.js` | 398 | 可整檔讀 | `__DTCoreModules` | 24 |
| `js/core/metrics_utils.js` | 478 | 可整檔讀 | `__DTCoreModules` | 34 |
| `js/core/state_vocab.js` | 546 | 可整檔讀 | `__DTCoreModules` | 39 |
| `js/core/storage_registry.js` | 320 | 可整檔讀 | `__DTCoreModules` | 34 |
| `js/core/sync_backup.js` | 579 | 可整檔讀 | `__DTCoreModules` | 9 |
| `js/core/sync_packs.js` | 275 | 可整檔讀 | `__DTCoreModules` | 8 |
| `js/core/ui_components.js` | 221 | 可整檔讀 | `_dtToast` | 8 |
| `js/core/vaults.js` | 352 | 可整檔讀 | `__DTCoreModules` | 19 |
| `js/core.js` | 189 | 可整檔讀 | `DTCore` | 0 |
| `js/data.js` | 647 | 可整檔讀 | `DTData` | 6 |
| `js/drama.js` | 2342 | 禁整檔讀（先 rg/查區間） | `DTDrama` | 46 |
| `js/exam_long_shared.js` | 253 | 可整檔讀 | `DTExamLongShared` | 8 |
| `js/extensive_input.js` | 434 | 可整檔讀 | `DTInput` | 9 |
| `js/grammar_lessons_data.js` | 297 | 可整檔讀 | `DTGrammarLessons` | 0 |
| `js/grammar.js` | 1475 | 建議分段讀 | `DTGrammar` | 36 |
| `js/handout_reader.js` | 191 | 可整檔讀 | `DTHandoutReader` | 6 |
| `js/listening_exam_long.js` | 1011 | 建議分段讀 | `__DTListeningModules` | 26 |
| `js/listening_render.js` | 1079 | 建議分段讀 | `__DTListeningModules` | 10 |
| `js/listening.js` | 1410 | 建議分段讀 | `DTListening` | 70 |
| `js/reading_exam_long.js` | 776 | 可整檔讀 | `__DTReadingModules` | 24 |
| `js/reading_lookup.js` | 457 | 可整檔讀 | `__DTReadingModules` | 14 |
| `js/reading_render.js` | 1360 | 建議分段讀 | `__DTReadingModules` | 9 |
| `js/reading.js` | 1709 | 禁整檔讀（先 rg/查區間） | `DTReading` | 88 |
| `js/shared_linguistic_guard.js` | 152 | 可整檔讀 | — | 3 |
| `js/shared_matrix.js` | 573 | 可整檔讀 | — | 0 |
| `js/shared_text.js` | 184 | 可整檔讀 | — | 0 |
| `js/speaking.js` | 2214 | 禁整檔讀（先 rg/查區間） | `DTSpeaking` | 54 |
| `js/strategy.js` | 990 | 建議分段讀 | `DTStrategy` | 0 |
| `js/vocab.js` | 1936 | 禁整檔讀（先 rg/查區間） | `DTVocab` | 56 |
| `js/voice/multi_mic.js` | 385 | 可整檔讀 | `__DTVoiceModules` | 9 |
| `js/voice/persona.js` | 612 | 可整檔讀 | `__DTVoiceModules` | 20 |
| `js/voice/player.js` | 568 | 可整檔讀 | `__DTVoiceModules` | 21 |
| `js/voice/tts_cache.js` | 580 | 可整檔讀 | `__DTVoiceModules` | 0 |
| `js/voice.js` | 86 | 可整檔讀 | `DTVoice` | 37 |
| `js/weekend.js` | 321 | 可整檔讀 | `DTWeekend` | 12 |
| `js/writing_coach.js` | 755 | 可整檔讀 | `DTWriting` | 19 |
| `scripts/build_handout_skeleton.mjs` | 378 | 可整檔讀 | — | 3 |
| `scripts/bundle_handout_offline.mjs` | 68 | 可整檔讀 | — | 1 |
| `scripts/extract_handout_json.mjs` | 182 | 可整檔讀 | — | 0 |
| `scripts/gen_codemap.mjs` | 574 | 可整檔讀 | — | 0 |
| `scripts/gen_contract_audit.mjs` | 526 | 可整檔讀 | — | 0 |
| `scripts/generator_lottery.mjs` | 618 | 可整檔讀 | — | 22 |
| `scripts/lib/lottery_matrix.mjs` | 354 | 可整檔讀 | — | 10 |
| `scripts/lib/pack_writer.mjs` | 440 | 可整檔讀 | — | 3 |
| `scripts/lib/prompt_renderer.mjs` | 333 | 可整檔讀 | — | 4 |
| `scripts/migrations/migrate_legacy_json.mjs` | 94 | 可整檔讀 | — | 0 |
| `scripts/qa/audit_all_history.mjs` | 60 | 可整檔讀 | — | 0 |
| `scripts/qa/extract_blind_exam.mjs` | 149 | 可整檔讀 | — | 2 |
| `scripts/qa/extract_review_digest.mjs` | 229 | 可整檔讀 | — | 3 |
| `scripts/qa/gate_buckets.mjs` | 284 | 可整檔讀 | — | 5 |
| `scripts/qa/gate_checks.mjs` | 441 | 可整檔讀 | — | 11 |
| `scripts/qa/handout_qa.mjs` | 54 | 可整檔讀 | — | 3 |
| `scripts/qa/linguistic_gate.mjs` | 250 | 可整檔讀 | — | 4 |
| `scripts/validate_and_pack.mjs` | 199 | 可整檔讀 | — | 20 |
| `scripts/validators/daily.mjs` | 585 | 可整檔讀 | — | 10 |
| `scripts/validators/shared.mjs` | 319 | 可整檔讀 | — | 28 |
| `scripts/validators/weekend.mjs` | 227 | 可整檔讀 | — | 3 |
| `tools/handout/handout_shell.js` | 164 | 可整檔讀 | — | 0 |

## 工廠模組與依賴契約（自動掃描）

| 子模組檔案 | 註冊鍵名 | 傳入 deps | 匯出 API 數 |
|---|---|---|---:|
| `js/core/ai.js` | `__DTCoreModules.ai` | `_deps` | 3 |
| `js/core/ai_helpers.js` | `__DTCoreModules.aiHelpers` | `_deps` | 29 |
| `js/core/coach_picks.js` | `__DTCoreModules.coachPicks` | `_deps` | 5 |
| `js/core/diversity.js` | `__DTCoreModules.diversity` | `_deps` | 13 |
| `js/core/grammar_map.js` | `__DTCoreModules.grammarMap` | `_deps` | 22 |
| `js/core/history_weekend.js` | `__DTCoreModules.historyWeekend` | `_deps` | 21 |
| `js/core/logs_quota.js` | `__DTCoreModules.logsQuota` | `_deps` | 24 |
| `js/core/metrics_utils.js` | `__DTCoreModules.metricsUtils` | `_deps` | 34 |
| `js/core/state_vocab.js` | `__DTCoreModules.stateVocab` | `_deps` | 39 |
| `js/core/storage_registry.js` | `__DTCoreModules.storage` | — | 34 |
| `js/core/sync_backup.js` | `__DTCoreModules.syncBackup` | `_deps` | 9 |
| `js/core/sync_packs.js` | `__DTCoreModules.syncPacks` | `_deps` | 8 |
| `js/core/ui_components.js` | `__DTCoreModules.ui` | `_deps` | 8 |
| `js/core/vaults.js` | `__DTCoreModules.vaults` | `_deps` | 19 |
| `js/listening_exam_long.js` | `__DTListeningModules.examLong` | `_ctx` | 26 |
| `js/listening_render.js` | `__DTListeningModules.render` | `_ctx` | 10 |
| `js/reading_exam_long.js` | `__DTReadingModules.examLong` | `_ctx` | 24 |
| `js/reading_lookup.js` | `__DTReadingModules.lookup` | `_ctx` | 14 |
| `js/reading_render.js` | `__DTReadingModules.render` | `_ctx` | 9 |
| `js/voice/multi_mic.js` | `__DTVoiceModules.multiMic` | `buildGeminiTTSCacheKey`, `getMultiSpeakerCacheKey`, `computeTurnBounds`, `findNearestSilenceSec`, `sliceWavByWeightedSegments`, `isGeminiTTSEnabled` (+4) | 9 |
| `js/voice/persona.js` | `__DTVoiceModules.persona` | — | 20 |
| `js/voice/player.js` | `__DTVoiceModules.player` | `pickVoiceForAccent`, `buildGeminiTTSCacheKey`, `splitSpeakChunks`, `isGeminiTTSEnabled`, `memCacheGet`, `synthesizeGeminiTTS` (+2) | 21 |
| `js/voice/tts_cache.js` | `__DTVoiceModules.ttsCache` | `accentToStylePrompt`, `buildGeminiTTSCacheKey`, `getMultiSpeakerCacheKey`, `ensureWavArrayBuffer`, `getEnsureAudioContext`, `getUpdateVoiceDiagUI` | 17 |

## 函式行號索引（`>=12L` 或小檔全列；`[LARGE]` 表 >150L）

- **`js/app.js`** (412L): switchTab:20-50 · syncDrawerUI:52-115 · saveApiKeyFromDrawer:140-152 · testGeminiConnection:154-167 · testTranscribe1:170-216 · importBackupJson:234-274 · exportBackupJson:276-311 · handleGlobalEscape:354-373
- **`js/chunk_srs.js`** (624L): levenshtein:54-71 · gradeTypingAnswer:82-98 · applySm2Schedule:106-204 · addCard:206-248 · getDueQueue:250-292 · importFromVaults:315-370 · gradePatternAnswer:383-397 · submitCurrentAnswer:399-428 · checkPatternWithAI:430-453 · overrideLastGrade:455-472 · renderTab:486-600
- **`js/config.js`** (163L): get:133-144 · getLevelProfile:146-149 · getScaffoldProfile:151-154
- **`js/core/ai_helpers.js`** (359L): lemmatizeWord:78-95 · normalizeVocabItem:116-130 · setWordCacheItem:139-150 · cacheVocabGlossary:152-164 · formatRetryInDuration:166-178 · mapApiError:180-198 · renderApiErrorBanner:200-234 · startActiveGen:252-263 · renderGlobalGenBar:304-320 · runManagedAiTask:326-345
- **`js/core/ai.js`** (278L): extractJsonBlock:20-31 · parseGeminiJsonText:33-58 · callGeminiJSON:60-235[LARGE] · transcribeAudioWithGemini:237-269 · renderFallbackBadge:271-274
- **`js/core/coach_picks.js`** (295L): _normalizePickTarget:20-27 · _filterAndWeightCoachPicks:29-94 · renderCoachPicksBox:96-108 · _getTodayCollectedWordCount:112-125 · _buildCoachPicksInnerHtml:127-199 · toggleCoachPick:201-210 · collectCoachPicks:212-288
- **`js/core/diversity.js`** (417L): recordGenHistory:29-53 · renderDiversityControls:101-150 · buildDiversityDirective:152-386[LARGE]
- **`js/core/grammar_map.js`** (645L): normalizeGrammarIds:343-355 · resolveGrammarIdFromTagOrText:373-396 · recordGrammarNodeOutput:450-461 · setActiveGrammarMission:490-505 · renderGrammarMissionBar:514-529 · renderGrammarNodeBadges:531-546 · openGrammarQuickDrawer:553-632
- **`js/core/history_weekend.js`** (404L): pushRecentHistory:64-105 · saveIdbHistoryPatch:146-158 · createHistoryController:175-216 · getWeeklyReportStats:277-299 · pickBalancedTrack:322-335 · buildPersonalizationBlock:337-378
- **`js/core/logs_quota.js`** (398L): recordErrorLogEntry:40-84 · recordErrorLogHit:86-107 · _dedupChunkCards:111-122 · getChunkSrsStore:124-139 · loadFullChunkSrsStore:141-160 · saveChunkSrsStore:162-175 · addInputLogEntry:188-209 · mergeErrorLogData:234-267 · mergeChunkSrsData:269-314 · mergeByIdLog:316-329 · getAiQuotaStats:331-350
- **`js/core/metrics_utils.js`** (478L): ensureLearningMetrics:15-26 · getLearningDashboardStats:75-93 · extractChineseGaps:95-114 · getDueBreakdown:143-160 · calcKeywordOverlap:183-195 · getStorageStats:198-228 · cleanupLegacyAndCache:230-245 · recordTtsUsage:277-292 · getGrammarMasteryStats:324-353 · resolveQuestionAnswerIndex:356-367 · fuzzyFindSentenceIndex:369-390 · normalizeHighlights:392-444 · buildClozeFromWords:451-463
- **`js/core/state_vocab.js`** (546L): inferGrammarTag:84-95 · normalizeVocabPayload:97-128 · makeWordRecord:130-158 · makeSentenceFixRecord:160-181 · buildInitialState:190-234 · stampChangedWordStatuses:236-249 · saveState:270-288 · loadState:290-350 · calcStreak:371-392 · addSentenceFix:443-457 · addWordsWithDedup:459-499 · markItemStatus:501-525
- **`js/core/storage_registry.js`** (320L): lsGet:64-69 · lsSet:71-76 · lsRemove:78-83 · lsGetJson:85-92 · lsSetJson:94-99 · openDataDB:108-140 · isQuotaExceeded:237-246 · offloadHeavyHistoryToIDB:253-270 · migrateLocalStateV6ToV7:272-281
- **`js/core/sync_backup.js`** (579L): buildBackupPayload:35-97 · restoreBackupPayload:99-162 · mergeBackupPayload:164-345[LARGE] · resetAllLearningData:347-353 · getGistConfig:356-364 · saveGistConfig:366-371 · buildSyncStateSnapshot:373-403 · mergeSyncStateSnapshot:405-510 · syncWithGist:512-572
- **`js/core/sync_packs.js`** (275L): getLoadedPackIds:25-31 · saveLoadedPackIds:33-35 · listAvailableStaticPacks:37-48 · fetchPackOnDemand:50-70 · syncStaticPacks:79-137 · buildCompactGeneratorState:139-242 · setDifficultyTier:244-250 · copyGeneratorStateCode:252-262
- **`js/core/ui_components.js`** (221L): renderVocabCard:24-72 · renderGrammarPatternCard:74-123 · icon:126-151 · getFontScale:154-156 · setFontScale:158-170 · hideToast:172-176 · showToast:178-185 · renderGlobalMetrics:187-208
- **`js/core/vaults.js`** (352L): inferGrammarVaultTag:35-46 · addGrammarVaultItem:94-133 · reviewGrammarVaultItem:135-150 · addIdiomVaultItem:175-206 · reviewIdiomVaultItem:208-223 · shadowCheckSentence:244-314 · collectToVault:317-341
- **`js/drama.js`** (2342L): getVocabPool:82-97 · pickTargetWords:99-129 · rerollTargetWords:131-142 · swapTargetWord:144-163 · checkDramaAudioCache:194-210 · closeModal:224-237 · generateFromExternal:248-287 · setDramaMode:289-300 · loadRecent:342-360 · cancelGeneration:374-389 · generateEpisode:391-734[LARGE] · highlightBroadcastLine:745-769 · dramaVoiceOpts:771-802 · buildDramaMultiSpec:804-822 · cancelTtsUpgrade:829-841 · upgradeToGeminiAudio:843-900 · playSinglePass:902-974 · playCommute3Rounds:976-1118 · speakLine:1120-1131 · resetActingState:1134-1148 · setActingTier:1150-1165 · playCurrentRoleATurn:1178-1226 · replayLastRoleA:1228-1240 · recordHitWords:1247-1266 · evaluateL3Improv:1268-1319 · handleRoleBSubmission:1321-1370 · startRoleBMic:1372-1407 · saveL3RewriteToSRS:1477-1493 · saveCoreIdiomToVault:1500-1521 · highlightWordsInText:1537-1561 · render:1563-1878[LARGE] · renderDramaUpgradeBtn:1880-1905 · renderBroadcastView:1907-2015 · renderActingView:2017-2182[LARGE] · renderSequelComposerCard:2184-2207 · continueExtensionEpisode:2230-2260 · flipPerspectiveReplay:2262-2291
- **`js/exam_long_shared.js`** (253L): formatBreakdownToNote:9-29 · scrollToNoteElement:31-36 · normalizeSentenceKey:38-44 · handleVocabAttribution:47-98 · explainSentenceWithCache:101-163 · renderSentenceNoteBox:165-186 · renderQuestionFeedback:188-223 · renderMobileTabs:225-240
- **`js/extensive_input.js`** (434L): loadSources:13-25 · getDifficultyAdvice:27-47 · getStats:49-114 · checkSummaryWithAI:116-141 · submitQuickLog:143-211 · setSubTab:213-216 · setFilters:218-222 · open:224-230 · close:232-235 · render:237-420[LARGE]
- **`js/grammar.js`** (1475L): renderDailyPackDrillsSection:60-125 · recordDailyDrillOutcome:127-150 · submitDailyDrillText:162-176 · open:184-216 · close:218-232 · getTodayFocusWordsHint:249-265 · getNodeEnrichment:289-319 · getHomePreview:321-335 · generateAINodeRefresh:337-380 · buildOfflineDrillPool:395-415 · startDrill:417-443 · generateAIDrill:445-506 · startQuestionTimer:510-524 · pickDrillAnswer:533-550 · saveDrillToSRS:561-583 · getSurgeryList:610-629 · micSurgeryInput:643-666 · submitSurgery:668-768 · saveSurgeryToSRS:770-794 · generateAISurgery:796-844 · render:846-1369[LARGE] · launchMissionToModule:1391-1419 · sendWeaknessToDrama:1423-1434
- **`js/handout_reader.js`** (191L): openHandouts:26-47 · renderHandoutList:59-89 · renderHandoutSidebar:91-114 · openHandoutItem:116-142 · showHandoutList:144-159
- **`js/listening_exam_long.js`** (1011L): initForPack:27-44 · assignExamLongVoices:63-106 · buildExamLongSetBlocks:108-166 · getExamLongSpeakOpts:173-190 · startExamLongPlay:193-366[LARGE] · buildListeningDrillPayload:388-420 · setExamLongAttribution:422-442 · submitExamLongQuiz:450-462 · playExamLongSegment:464-500 · saveExamLongLineToVocab:530-548 · explainExamLongSentence:550-660 · renderExamLong:668-975[LARGE]
- **`js/listening_render.js`** (1079L): render:9-246[LARGE] · renderClickableStem:248-258 · renderQuestionsBlock:261-304 · getRemainingTtsCount:306-308 · renderUpgradeAudioBtn:310-340 · renderTtsErrorBanner:342-350 · renderStage1PreRead:352-416 · renderStage2OneTake:418-474 · renderStage3Xray:476-1041[LARGE] · updateReplaySegmentUI:1043-1064
- **`js/listening.js`** (1410L): buildDialogueSpec:81-108 · assignSmartCasting:120-156 · normalizeListeningPack:177-237 · loadPack:239-308 · cancelGeneration:315-328 · generateExamListening:330-557[LARGE] · startStage2Playback:559-658 · cancelTtsUpgrade:660-672 · upgradeToGeminiAudio:674-726 · togglePauseStage2:728-747 · submitStage2:749-761 · replaySegment:783-834 · saveSegmentToSRS:836-881 · saveRealLifeToSRS:892-922 · saveAllTeacherPicks:924-935 · loadRecent:937-948 · markSegUnderstood:1025-1036 · revealSegment:1038-1053 · saveSegVocabToIdiomVault:1105-1116 · savePatternToGrammarVault:1118-1133 · parseSmartCloze:1135-1181 · checkSmartCloze:1188-1214 · checkDictation:1221-1248 · gradeLongBlankAnswer:1265-1278
- **`js/reading_exam_long.js`** (776L): initForArticle:27-44 · getExamLongState:46-65 · buildReadingDrillPayload:105-142 · setExamLongAttribution:144-163 · submitStrategyFlash:171-203 · submitExamLongQuiz:205-249 · locateExamLongEvidence:268-284 · showExamLongKeySentence:292-311 · showExamLongBreakdown:313-333 · explainExamLongSentence:335-392 · renderExamLong:400-742[LARGE]
- **`js/reading_lookup.js`** (457L): lookupWord:43-195[LARGE] · enhanceLookupWithAI:198-232 · renderLookupBody:234-262 · addLookupToVocab:276-310 · saveLookupToIdiomVault:312-326 · pickEnglishSystemVoice:328-340 · speakSentenceAt:342-391 · toggleSystemReader:393-415 · toggleSystemReaderPause:417-429
- **`js/reading_render.js`** (1360L): render:9-63 · renderLanding:65-228[LARGE] · splitIntoSenseChunks:230-246 · renderPreReadMapCard:248-277 · renderStage1:279-427 · renderParagraphWithEvidence:429-457 · renderStage2:459-716[LARGE] · renderStage3:718-1180[LARGE] · renderXrayDissectionCard:1182-1346[LARGE]
- **`js/reading.js`** (1709L): normalizeCompactArticle:123-237 · loadArticle:239-304 · cancelGeneration:315-328 · generateAIArticle:330-595[LARGE] · processCustomArticle:598-710 · finishBlindRead:712-723 · setStage:725-742 · toggleStage1Zh:745-767 · submitR2S:800-858 · saveR2SToSRS:860-871 · saveXrayToSRS:874-899 · submitXrayImitation:901-961 · saveImitationToSRS:963-978 · saveAllCollocationsToSRS:980-1002 · loadRecent:1004-1016 · saveHighlightGloss:1093-1117 · toggleChunkPacer:1142-1154 · stepPacer:1174-1197 · submitMicroWrite:1225-1291 · buildReadingExtensionPayload:1323-1367 · sendCollocationsToDrama:1369-1415 · sendToSpeakingMission:1417-1441 · normalizeRecallText:1459-1479 · evaluateRecallAttempt:1481-1492 · submitRecall:1498-1513 · saveRecallMiss:1515-1540
- **`js/shared_linguistic_guard.js`** (152L): setRules:33-41 · stripHtml:43-45 · checkArticleAgreement:47-75 · scanText:77-108 · inspectAiPayload:110-139
- **`js/shared_matrix.js`** (573L): parseUtcDateMs:554-563
- **`js/shared_text.js`** (184L): levenshtein:65-85 · buildWordInflectionVariants:102-130 · buildClozeFromWords:149-161
- **`js/speaking.js`** (2214L): getS3LearnedTargets:53-71 · getActiveMission:77-104 · pickStage3Starters:131-153 · resetStage3:155-170 · render:195-759[LARGE] · renderStageInner:761-1056[LARGE] · renderSettlementCard:1058-1147 · micShadowStage1:1150-1167 · s2Add:1177-1192 · s2HintNext:1207-1230 · s2ApplyAnswer:1231-1245 · updateRingBadgeDOM:1247-1259 · startStage3Countdown:1261-1276 · speakStage3Line:1278-1291 · playStage3FullReplay:1293-1345 · requestStarterChunks:1362-1382 · micStage3Input:1391-1409 · sendStage3:1411-1499 · savePendingFixToSRS:1511-1533 · runRespeakMic:1535-1551 · checkRespeakTyped:1553-1565 · finalizeStage3:1580-1602 · saveSelectedSettlementFixes:1604-1616 · _renderCustomPrefillInfo:1624-1640 · openCustomModal:1642-1668 · generateCustomScenario:1697-1855[LARGE] · renderDrillPanel:1927-1987 · openDrill:1989-2003 · micRapidAnswer:2013-2027 · toggleFluencyTimer:2037-2058 · switchDayMode:2091-2102 · saveTeacherPick:2104-2123 · loadRecent:2125-2143
- **`js/strategy.js`** (990L): sanitizeStore:87-103 · loadAssets:150-165 · getOrderedIds:184-203 · pickWeeklyCard:205-253 · buildRuleSummary:266-302 · recordDrillSession:304-400 · getDashboardStats:402-489 · getWeeklyStateCodeFragment:491-502 · buildSyncSnapshot:504-534 · mergeStore:536-579 · open:584-597 · renderCardTab:654-816[LARGE] · renderStatsTab:818-927 · render:929-949
- **`js/vocab.js`** (1936L): ensureTripletWords:52-73 · generateTripletDialogue:82-118 · renderTripletCard:120-160 · getSourceCounts:200-218 · getFilteredItems:220-255 · markStatus:337-356 · swipeAction:373-395 · buildDedupPreview:427-449 · confirmRestockPreview:451-465 · copyAllNormKeys:477-488 · restockFromGemini:506-578 · importManualJson:580-593 · openSprint5Modal:596-626 · savePart5ToSRS:661-683 · sprintSpeakWordBonus:685-712 · sprintCheckTypedFix:714-730 · answerSprint:732-747 · renderSprint5:749-928[LARGE] · openQuizModal:931-948 · pickQuizOption:962-977 · submitQuizSpell:979-997 · renderQuiz:1009-1093 · renderCard:1096-1243 · renderSwipeDeck:1245-1304 · render:1306-1766[LARGE] · speakSentenceFix:1802-1814 · startSourceReview:1836-1858
- **`js/voice/multi_mic.js`** (385L): playMultiSpeakerDialogue:19-110 · playMultiSpeakerSegment:112-184 · playCachedSegment:186-218 · hasActiveMic:228-230 · stopMic:232-237 · startMic:239-270 · _blobToBase64:272-283 · transcribeWithGemini:285-293 · stopGeminiMic:295-305 · startGeminiMic:307-371
- **`js/voice/persona.js`** (612L): scoreVoice:9-22 · routeVoiceName:189-206 · sanitizePersona:208-229 · rollSequentialPersona:231-311 · normalizeLocale:324-337 · pickVoiceForAccent:351-396 · splitSpeakChunks:413-429 · ensureWavArrayBuffer:431-460 · _scanSilence:473-496 · sliceWavBuffer:515-537 · sliceWavByWeightedSegments:540-551 · diffTranscript:553-587
- **`js/voice/player.js`** (568L): resumeOrRecreateAudioContext:45-60 · unlockIOSAudio:62-76 · stopActiveAudio:107-133 · stopAll:135-149 · pauseCurrent:157-177 · resumeCurrent:179-205 · playWavEntry:207-305 · speakWebSpeech:307-404 · speak:406-444 · playQueue:446-542 · runNext:473-522
- **`js/voice/tts_cache.js`** (580L): openAudioDB:56-90 · idbGetAudio:92-109 · _pruneIdbAudioLru:111-132 · idbPutAudio:134-151 · _runGeminiTtsAttempts:204-356[LARGE] · synthesizeGeminiTTS:358-395 · synthesizeMultiSpeakerTTS:397-449 · createTtsUpgradeController:473-558 · start:505-549
- **`js/weekend.js`** (321L): startVocabClear:43-54 · openLongPack:56-68 · renderPackList:94-141 · render:143-304[LARGE]
- **`js/writing_coach.js`** (755L): levenshtein:97-114 · matchQuoteInEssay:116-172 · reconcileBandRange:174-198 · verifyAntiHallucination:200-244 · loadPrompts:254-265 · toggleTimer:304-317 · gradeEssayWithAI:330-388 · submitEssay:390-460 · addUpgradedChunkToSRS:462-478 · runCalibration:480-521 · open:523-534 · render:542-731[LARGE]
- **`scripts/build_handout_skeleton.mjs`** (378L): loadGrammarCanonMap:19-26 · collectPackGrammarIds:28-53 · resolveRecData:55-59 · buildRwSkeleton:61-238[LARGE] · buildSpeakingSkeleton:240-338 · main:340-373
- **`scripts/bundle_handout_offline.mjs`** (68L): bundleHandoutHtml:19-50
- **`scripts/extract_handout_json.mjs`** (182L): extractEmbeddedJson:12-22 · inferMeta:24-46 · resolvePackFile:48-62 · selectIncrementalTargets:64-72 · main:74-179
- **`scripts/gen_codemap.mjs`** (574L): walkDir:12-23 · findClosingBraceLine:36-147 · skipQuoted:149-160 · skipTemplate:162-239 · skipRegex:252-280 · extractReturnKeys:307-345 · parseTopLevelObjectKeys:347-391 · scanFactoryRegistrations:393-404 · scanFactoryCalls:406-431 · scanFile:433-494 · main:496-571
- **`scripts/gen_contract_audit.mjs`** (526L): scanStorageKeys:210-227 · scanRuntimeAiCalls:229-256 · scanGeneratorPromptSections:258-282 · scanPackDrifts:284-320 · scanTests:322-345 · main:360-523[LARGE]
- **`scripts/generator_lottery.mjs`** (618L): LEVEL_PROFILES:29-45 · ALL_GRAMMAR_NODES:47-58 · resolveAccentAndCity:79-95 · pickCombinatorialPersona:97-129 · assignReviewWordsByRegister:176-208 · ingestStatePayloadIntoLedger:210-243 · decideStrategyFlashDay:245-258 · ingestBackupIntoLedger:260-288 · main:294-612[LARGE]
- **`scripts/lib/lottery_matrix.mjs`** (354L): SHARED_MATRIX:9-31 · inferTopicCategory:47-77 · getAllowedEndingsForTension:79-90 · getAllowedEndingsForConflict:92-106 · buildCooledCategories:108-149 · buildRecentTabooHooks:151-188 · pickDailyTopicSlot:202-302 · collectSlidingAvoidWords:308-353
- **`scripts/lib/pack_writer.mjs`** (440L): resolveDailyPackSlot:7-26 · writeWeekendPack:28-183[LARGE] · writeDailyPack:185-439[LARGE]
- **`scripts/lib/prompt_renderer.mjs`** (333L): renderTemplate:11-22 · filterTabooHooksByCategories:29-53 · buildPromptMarkdown:55-258[LARGE] · buildWeekendPromptMarkdown:260-332
- **`scripts/qa/audit_all_history.mjs`** (60L): main:20-55
- **`scripts/qa/extract_blind_exam.mjs`** (149L): extractBlindExam:17-98 · compareBlindAnswers:100-115 · main:117-144
- **`scripts/qa/extract_review_digest.mjs`** (229L): stripHtml:20-22 · buildSynonymDropIn:24-29 · extractPackDigest:31-68 · extractReviewDigest:70-154 · buildReviewBundle:156-168 · findLatestHandoutFiles:170-186
- **`scripts/qa/gate_buckets.mjs`** (284L): stripHtml:18-20 · contentTokens:22-25 · tokenOverlapRatio:27-34 · normSentence:36-38 · inferDialectBucket:40-47 · extractAllBuckets:49-283[LARGE]
- **`scripts/qa/gate_checks.mjs`** (441L): checkBalancedHtml:40-57 · checkEdgeTtsEnOnly:59-72 · checkSchema:74-173 · resolveChoiceAnswer:175-183 · checkDropInSubstitution:185-217 · checkSingleLocusDiff:219-265 · checkDialectSpelling:267-293 · checkDeDuplicationAndRealism:295-410 · checkPackCompleteness:412-440
- **`scripts/qa/handout_qa.mjs`** (54L): auditHandoutData:15-25
- **`scripts/qa/linguistic_gate.mjs`** (250L): detectArtifactType:47-53 · runExternalPlugins:55-136 · runLinguisticGate:138-195 · parseCliArgs:199-212
- **`scripts/validate_and_pack.mjs`** (199L): scanAnswerBounds:41-55 · checkAnswerDistribution:57-70 · main:72-171
- **`scripts/validators/daily.mjs`** (585L): deriveReadingBlob:17-54 · validateReading:56-197 · validateWords:199-266 · validateRecallDrills:268-313 · validateGrammarDrills:315-356 · validateListening:358-454 · validateDrama:456-487 · validateReviewHitsAndErrors:489-535 · validateStrategyFlash:537-560 · checkWordDedupShrinkage:562-584
- **`scripts/validators/shared.mjs`** (319L): expandWordInflections:126-138 · hasInflectedPhrase:140-159 · r4ContentOverlapRatio:168-181 · loadRecentOpeners:196-228 · checkDialogueOpeners:230-253 · validateStrategyQuestionMeta:278-318
- **`scripts/validators/weekend.mjs`** (227L): validateLongReading:13-88 · validateLongListening:90-157 · validateWeekendPack:159-226
- **`tools/handout/handout_shell.js`** (164L): esc:6-14 · escapeHtmlAttr:16-22 · allowMark:24-26 · allowPauseMark:28-33 · buildBlockerPatterns:35-49 · highlightBlockers:51-62 · parseStepParts:64-70 · loadHandoutData:92-121 · mountBackLink:123-131 · createPrefsStore:133-145
