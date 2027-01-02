# Code Map（自動產生，勿手改）

> 由 `node scripts/gen_codemap.mjs` 自動生成，快速定位函式起訖行號與工廠依賴。
> 掃描範圍：`js/**/*.js`、`scripts/**/*.mjs`、`tools/handout/*.js`（共 88 檔、35,103 行）

## 檔案總覽

| 檔案 | 行數 | 策略 | 全域物件 | API |
|---|---:|---|---|---:|
| `js/app.js` | 413 | 整檔 | `DTApp` | 21 |
| `js/chunk_srs.js` | 648 | 分段 | `DTChunkSRS` | 19 |
| `js/config.js` | 163 | 整檔 | `DTConfig` | 4 |
| `js/core/ai_helpers.js` | 359 | 整檔 | `__DTCoreModules` | 29 |
| `js/core/ai.js` | 278 | 整檔 | `__DTCoreModules` | 3 |
| `js/core/coach_picks.js` | 295 | 整檔 | `__DTCoreModules` | 5 |
| `js/core/diversity.js` | 417 | 整檔 | `__DTCoreModules` | 13 |
| `js/core/grammar_map.js` | 645 | 分段 | `__DTCoreModules` | 22 |
| `js/core/history_weekend.js` | 410 | 整檔 | `__DTCoreModules` | 21 |
| `js/core/logs_quota.js` | 398 | 整檔 | `__DTCoreModules` | 24 |
| `js/core/metrics_utils.js` | 478 | 整檔 | `__DTCoreModules` | 34 |
| `js/core/state_vocab.js` | 547 | 分段 | `__DTCoreModules` | 39 |
| `js/core/storage_registry.js` | 322 | 整檔 | `__DTCoreModules` | 34 |
| `js/core/sync_backup.js` | 579 | 分段 | `__DTCoreModules` | 9 |
| `js/core/sync_packs.js` | 275 | 整檔 | `__DTCoreModules` | 8 |
| `js/core/ui_components.js` | 221 | 整檔 | `_dtToast` | 8 |
| `js/core/vaults.js` | 352 | 整檔 | `__DTCoreModules` | 19 |
| `js/core.js` | 189 | 整檔 | `DTCore` | 0 |
| `js/data.js` | 647 | 分段 | `DTData` | 6 |
| `js/drama/acting.js` | 414 | 整檔 | `__DTDramaModules` | 18 |
| `js/drama/broadcast.js` | 490 | 整檔 | `__DTDramaModules` | 15 |
| `js/drama/gen.js` | 586 | 分段 | `__DTDramaModules` | 10 |
| `js/drama/render.js` | 685 | 分段 | `__DTDramaModules` | 6 |
| `js/drama.js` | 318 | 整檔 | `DTDrama` | 46 |
| `js/exam_long_shared.js` | 253 | 整檔 | `DTExamLongShared` | 8 |
| `js/extensive_input.js` | 442 | 整檔 | `DTInput` | 9 |
| `js/grammar/engines.js` | 690 | 分段 | `__DTGrammarModules` | 24 |
| `js/grammar/render.js` | 591 | 分段 | `__DTGrammarModules` | 1 |
| `js/grammar_lessons_data.js` | 297 | 整檔 | `DTGrammarLessons` | 0 |
| `js/grammar.js` | 240 | 整檔 | `DTGrammar` | 36 |
| `js/handout_reader.js` | 191 | 整檔 | `DTHandoutReader` | 6 |
| `js/listening/exam_long.js` | 699 | 分段 | `__DTListeningModules` | 26 |
| `js/listening/gen.js` | 462 | 整檔 | `__DTListeningModules` | 15 |
| `js/listening/render_s1_s2.js` | 335 | 整檔 | `__DTListeningModules` | 8 |
| `js/listening/render_s3.js` | 407 | 整檔 | `__DTListeningModules` | 2 |
| `js/listening.js` | 565 | 分段 | `DTListening` | 70 |
| `js/reading/actions.js` | 537 | 分段 | `__DTReadingModules` | 24 |
| `js/reading/exam_long.js` | 689 | 分段 | `__DTReadingModules` | 24 |
| `js/reading/gen.js` | 388 | 整檔 | `__DTReadingModules` | 5 |
| `js/reading/lookup.js` | 465 | 整檔 | `__DTReadingModules` | 14 |
| `js/reading/render_s1_s2.js` | 594 | 分段 | `__DTReadingModules` | 7 |
| `js/reading/render_s3.js` | 477 | 整檔 | `__DTReadingModules` | 2 |
| `js/reading.js` | 420 | 整檔 | `DTReading` | 88 |
| `js/shared_linguistic_guard.js` | 152 | 整檔 | — | 3 |
| `js/shared_matrix.js` | 573 | 分段 | — | 0 |
| `js/shared_text.js` | 184 | 整檔 | — | 0 |
| `js/speaking/custom_drills.js` | 386 | 整檔 | `__DTSpeakingModules` | 15 |
| `js/speaking/home_render.js` | 510 | 分段 | `__DTSpeakingModules` | 0 |
| `js/speaking/quest_render.js` | 504 | 分段 | `__DTSpeakingModules` | 3 |
| `js/speaking/quest.js` | 621 | 分段 | `__DTSpeakingModules` | 30 |
| `js/speaking.js` | 293 | 整檔 | `DTSpeaking` | 55 |
| `js/strategy/render.js` | 302 | 整檔 | `__DTStrategyModules` | 3 |
| `js/strategy.js` | 630 | 分段 | `DTStrategy` | 32 |
| `js/vocab/render.js` | 666 | 分段 | `__DTVocabModules` | 3 |
| `js/vocab/restock_triplet.js` | 317 | 整檔 | `__DTVocabModules` | 14 |
| `js/vocab/sprint_quiz.js` | 539 | 分段 | `__DTVocabModules` | 17 |
| `js/vocab.js` | 449 | 整檔 | `DTVocab` | 56 |
| `js/voice/multi_mic.js` | 385 | 整檔 | `__DTVoiceModules` | 9 |
| `js/voice/persona.js` | 612 | 分段 | `__DTVoiceModules` | 20 |
| `js/voice/player.js` | 568 | 分段 | `__DTVoiceModules` | 21 |
| `js/voice/tts_cache.js` | 580 | 分段 | `__DTVoiceModules` | 0 |
| `js/voice.js` | 86 | 整檔 | `DTVoice` | 37 |
| `js/weekend.js` | 321 | 整檔 | `DTWeekend` | 12 |
| `js/writing_coach_render.js` | 203 | 整檔 | `__DTWritingModules` | 1 |
| `js/writing_coach.js` | 597 | 分段 | `DTWriting` | 19 |
| `scripts/build_handout_skeleton.mjs` | 378 | 整檔 | — | 3 |
| `scripts/bundle_handout_offline.mjs` | 68 | 整檔 | — | 1 |
| `scripts/extract_handout_json.mjs` | 182 | 整檔 | — | 0 |
| `scripts/gen_codemap.mjs` | 588 | 分段 | — | 0 |
| `scripts/gen_contract_audit.mjs` | 646 | 分段 | — | 0 |
| `scripts/generator_lottery.mjs` | 618 | 分段 | — | 22 |
| `scripts/lib/lottery_matrix.mjs` | 354 | 整檔 | — | 10 |
| `scripts/lib/pack_writer.mjs` | 440 | 整檔 | — | 3 |
| `scripts/lib/prompt_renderer.mjs` | 333 | 整檔 | — | 4 |
| `scripts/migrations/migrate_legacy_json.mjs` | 94 | 整檔 | — | 0 |
| `scripts/qa/audit_all_history.mjs` | 60 | 整檔 | — | 0 |
| `scripts/qa/extract_blind_exam.mjs` | 149 | 整檔 | — | 2 |
| `scripts/qa/extract_review_digest.mjs` | 229 | 整檔 | — | 3 |
| `scripts/qa/gate_buckets.mjs` | 284 | 整檔 | — | 5 |
| `scripts/qa/gate_checks.mjs` | 441 | 整檔 | — | 11 |
| `scripts/qa/handout_qa.mjs` | 54 | 整檔 | — | 3 |
| `scripts/qa/linguistic_gate.mjs` | 250 | 整檔 | — | 4 |
| `scripts/sync_asset_versions.mjs` | 92 | 整檔 | — | 3 |
| `scripts/validate_and_pack.mjs` | 199 | 整檔 | — | 20 |
| `scripts/validators/daily.mjs` | 585 | 分段 | — | 10 |
| `scripts/validators/shared.mjs` | 319 | 整檔 | — | 28 |
| `scripts/validators/weekend.mjs` | 227 | 整檔 | — | 3 |
| `tools/handout/handout_shell.js` | 164 | 整檔 | — | 0 |

## 工廠模組與依賴契約（自動掃描）

| 子模組檔案 | 註冊鍵名 | 傳入 deps | API |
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
| `js/drama/acting.js` | `__DTDramaModules.acting` | `ctx` | 18 |
| `js/drama/broadcast.js` | `__DTDramaModules.broadcast` | `ctx` | 15 |
| `js/drama/gen.js` | `__DTDramaModules.gen` | `ctx` | 10 |
| `js/drama/render.js` | `__DTDramaModules.render` | `ctx` | 6 |
| `js/grammar/engines.js` | `__DTGrammarModules.engines` | `ctx` | 24 |
| `js/grammar/render.js` | `__DTGrammarModules.render` | `ctx` | 1 |
| `js/listening/exam_long.js` | `__DTListeningModules.examLong` | `_ctx` | 26 |
| `js/listening/gen.js` | `__DTListeningModules.gen` | `_ctx` | 15 |
| `js/listening/render_s1_s2.js` | `__DTListeningModules.renderS1S2` | `_ctx` | 8 |
| `js/listening/render_s3.js` | `__DTListeningModules.renderS3` | `_ctx` | 2 |
| `js/reading/actions.js` | `__DTReadingModules.actions` | `_ctx` | 24 |
| `js/reading/exam_long.js` | `__DTReadingModules.examLong` | `_ctx` | 24 |
| `js/reading/gen.js` | `__DTReadingModules.gen` | `_ctx` | 5 |
| `js/reading/lookup.js` | `__DTReadingModules.lookup` | `_ctx` | 14 |
| `js/reading/render_s1_s2.js` | `__DTReadingModules.renderS1S2` | `_ctx` | 7 |
| `js/reading/render_s3.js` | `__DTReadingModules.renderS3` | `_ctx` | 2 |
| `js/speaking/custom_drills.js` | `__DTSpeakingModules.customDrills` | `ctx` | 15 |
| `js/speaking/home_render.js` | `__DTSpeakingModules.homeRender` | `ctx` | 2 |
| `js/speaking/quest.js` | `__DTSpeakingModules.quest` | `ctx` | 30 |
| `js/speaking/quest_render.js` | `__DTSpeakingModules.questRender` | `ctx` | 3 |
| `js/strategy/render.js` | `__DTStrategyModules.render` | `esc`, `st`, `getCards`, `getCardById` (+4) | 3 |
| `js/vocab/render.js` | `__DTVocabModules.render` | `ctx` | 3 |
| `js/vocab/restock_triplet.js` | `__DTVocabModules.restockTriplet` | `ctx` | 14 |
| `js/vocab/sprint_quiz.js` | `__DTVocabModules.sprintQuiz` | `ctx` | 17 |
| `js/voice/multi_mic.js` | `__DTVoiceModules.multiMic` | `buildGeminiTTSCacheKey`, `getMultiSpeakerCacheKey`, `computeTurnBounds`, `findNearestSilenceSec` (+6) | 9 |
| `js/voice/persona.js` | `__DTVoiceModules.persona` | — | 20 |
| `js/voice/player.js` | `__DTVoiceModules.player` | `pickVoiceForAccent`, `buildGeminiTTSCacheKey`, `splitSpeakChunks`, `isGeminiTTSEnabled` (+4) | 21 |
| `js/voice/tts_cache.js` | `__DTVoiceModules.ttsCache` | `accentToStylePrompt`, `buildGeminiTTSCacheKey`, `getMultiSpeakerCacheKey`, `ensureWavArrayBuffer` (+2) | 17 |
| `js/writing_coach_render.js` | `__DTWritingModules.render` | `C`, `getStateSnapshot`, `getSelectedTierAndPrompt`, `getMovingAverage8` (+2) | 1 |

## 函式行號索引（`>=20L`；`[LARGE]` 表 >150L）

- `js/app.js` (413L): switchTab:21-51 · syncDrawerUI:53-116 · testTranscribe1:171-217 · importBackupJson:235-275 · exportBackupJson:277-312 · handleGlobalEscape:355-374
- `js/chunk_srs.js` (648L): applySm2Schedule:106-204 · addCard:206-248 · getDueQueue:250-292 · importFromVaults:315-370 · submitCurrentAnswer:399-428 · checkPatternWithAI:432-460 · overrideLastGrade:476-496 · renderTab:510-624
- `js/core/ai_helpers.js` (359L): renderApiErrorBanner:200-234 · runManagedAiTask:326-345
- `js/core/ai.js` (278L): parseGeminiJsonText:33-58 · callGeminiJSON:60-235[LARGE] · transcribeAudioWithGemini:237-269
- `js/core/coach_picks.js` (295L): _filterAndWeightCoachPicks:29-94 · _buildCoachPicksInnerHtml:127-199 · collectCoachPicks:212-288
- `js/core/diversity.js` (417L): recordGenHistory:29-53 · renderDiversityControls:101-150 · buildDiversityDirective:152-386[LARGE]
- `js/core/grammar_map.js` (645L): resolveGrammarIdFromTagOrText:373-396 · openGrammarQuickDrawer:553-632
- `js/core/history_weekend.js` (410L): pushRecentHistory:64-105 · createHistoryController:180-222 · getWeeklyReportStats:283-305 · buildPersonalizationBlock:343-384
- `js/core/logs_quota.js` (398L): recordErrorLogEntry:40-84 · recordErrorLogHit:86-107 · loadFullChunkSrsStore:141-160 · addInputLogEntry:188-209 · mergeErrorLogData:234-267 · mergeChunkSrsData:269-314 · getAiQuotaStats:331-350
- `js/core/metrics_utils.js` (478L): extractChineseGaps:95-114 · getStorageStats:198-228 · getGrammarMasteryStats:324-353 · fuzzyFindSentenceIndex:369-390 · normalizeHighlights:392-444
- `js/core/state_vocab.js` (547L): normalizeVocabPayload:97-128 · makeWordRecord:130-158 · makeSentenceFixRecord:160-181 · buildInitialState:190-234 · loadState:290-351 · calcStreak:372-393 · addWordsWithDedup:460-500 · markItemStatus:502-526
- `js/core/storage_registry.js` (322L): openDataDB:110-142
- `js/core/sync_backup.js` (579L): buildBackupPayload:35-97 · restoreBackupPayload:99-162 · mergeBackupPayload:164-345[LARGE] · buildSyncStateSnapshot:373-403 · mergeSyncStateSnapshot:405-510 · syncWithGist:512-572
- `js/core/sync_packs.js` (275L): fetchPackOnDemand:50-70 · syncStaticPacks:79-137 · buildCompactGeneratorState:139-242
- `js/core/ui_components.js` (221L): renderVocabCard:24-72 · renderGrammarPatternCard:74-123 · icon:126-151 · renderGlobalMetrics:187-208
- `js/core/vaults.js` (352L): addGrammarVaultItem:94-133 · addIdiomVaultItem:175-206 · shadowCheckSentence:244-314 · collectToVault:317-341
- `js/drama/acting.js` (414L): playCurrentRoleATurn:54-100 · recordHitWords:122-141 · evaluateL3Improv:143-195 · handleRoleBSubmission:197-248 · startRoleBMic:250-285 · saveCoreIdiomToVault:354-378
- `js/drama/broadcast.js` (490L): getTtsUpgradeCtrl:10-55 · highlightBroadcastLine:103-127 · dramaVoiceOpts:129-161 · checkDramaAudioCache:179-198 · upgradeToGeminiAudio:208-228 · playSinglePass:230-303 · playCommute3Rounds:305-452
- `js/drama/gen.js` (586L): pickTargetWords:26-54 · swapTargetWord:69-88 · generateFromExternal:99-140 · generateEpisode:159-504[LARGE] · continueExtensionEpisode:506-537 · flipPerspectiveReplay:539-571
- `js/drama/render.js` (685L): highlightWordsInText:9-32 · renderDramaUpgradeBtn:34-59 · renderSequelComposerCard:61-85 · renderBroadcastView:87-194 · renderActingView:196-359[LARGE] · render:361-674[LARGE]
- `js/drama.js` (318L): getHistoryCtrl:97-120 · loadRecent:202-222
- `js/exam_long_shared.js` (253L): formatBreakdownToNote:9-29 · handleVocabAttribution:47-98 · explainSentenceWithCache:101-163 · renderSentenceNoteBox:165-186 · renderQuestionFeedback:188-223
- `js/extensive_input.js` (442L): getDifficultyAdvice:28-48 · getStats:50-115 · checkSummaryWithAI:117-142 · submitQuickLog:144-213 · render:239-428[LARGE]
- `js/grammar/engines.js` (690L): recordDailyDrillOutcome:45-68 · getNodeEnrichment:121-151 · generateAINodeRefresh:168-212 · buildOfflineDrillPool:214-234 · startDrill:252-278 · generateAIDrill:280-341 · pickDrillAnswer:350-370 · saveDrillToSRS:381-403 · micSurgeryInput:462-485 · submitSurgery:487-585 · saveSurgeryToSRS:587-611 · generateAISurgery:613-661
- `js/grammar/render.js` (591L): renderDailyPackDrillsSection:9-74 · render:76-587[LARGE]
- `js/grammar.js` (240L): open:55-88 · launchMissionToModule:158-186
- `js/handout_reader.js` (191L): openHandouts:26-47 · renderHandoutList:59-89 · renderHandoutSidebar:91-114 · openHandoutItem:116-142
- `js/listening/exam_long.js` (699L): assignExamLongVoices:41-75 · buildExamLongSetBlocks:90-141 · startExamLongPlay:165-286 · buildListeningDrillPayload:308-331 · playExamLongSegment:361-394 · explainExamLongSentence:426-485 · renderExamLong:493-687[LARGE]
- `js/listening/gen.js` (462L): normalizeListeningPack:19-88 · generateExamListening:99-267[LARGE] · parseSmartCloze:283-313 · checkDictation:335-355 · saveSegmentToSRS:357-385
- `js/listening/render_s1_s2.js` (335L): renderUpgradeAudioBtn:13-38 · renderQuestionsBlock:61-98 · renderStage1PreRead:100-152 · renderStage2OneTake:154-191 · render:193-328
- `js/listening/render_s3.js` (407L): renderStage3Xray:9-384[LARGE]
- `js/listening.js` (565L): buildDialogueSpec:72-94 · assignSmartCasting:135-157 · loadPack:178-266 · startStage2Playback:268-346 · replaySegment:368-397
- `js/reading/actions.js` (537L): toggleStage1Zh:15-39 · submitR2S:83-132 · saveXrayToSRS:149-175 · submitXrayImitation:177-227 · submitMicroWrite:282-338 · buildReadingExtensionPayload:365-398 · sendCollocationsToDrama:400-429 · saveRecallMiss:483-508
- `js/reading/exam_long.js` (689L): getExamLongState:56-76 · buildReadingDrillPayload:115-152 · submitStrategyFlash:173-205 · submitExamLongQuiz:207-250 · showExamLongKeySentence:291-311 · showExamLongBreakdown:313-333 · explainExamLongSentence:335-370 · renderExamLong:383-660[LARGE]
- `js/reading/gen.js` (388L): normalizeCompactArticle:18-120 · generateAIArticle:131-320[LARGE] · processCustomArticle:322-378
- `js/reading/lookup.js` (465L): lookupWord:45-200[LARGE] · enhanceLookupWithAI:202-235 · renderLookupBody:237-265 · addLookupToVocab:285-315 · speakSentenceAt:348-398 · toggleSystemReader:400-422
- `js/reading/render_s1_s2.js` (594L): renderPreReadMapCard:23-52 · renderLanding:54-197 · renderStage1:199-321 · renderParagraphWithEvidence:323-351 · renderStage2:353-545[LARGE] · render:547-582
- `js/reading/render_s3.js` (477L): renderXrayDissectionCard:8-156 · renderStage3:158-473[LARGE]
- `js/reading.js` (420L): loadArticle:110-188
- `js/shared_linguistic_guard.js` (152L): checkArticleAgreement:47-75 · scanText:77-108 · inspectAiPayload:110-139
- `js/shared_text.js` (184L): levenshtein:65-85 · buildWordInflectionVariants:102-130
- `js/speaking/custom_drills.js` (386L): openCustomModal:27-53 · generateCustomScenario:82-234[LARGE] · toggleFluencyTimer:284-305 · saveTeacherPick:340-359
- `js/speaking/home_render.js` (510L): renderDrillPanel:13-73 · renderHomeView:75-506[LARGE]
- `js/speaking/quest_render.js` (504L): renderSettlementCard:9-97 · renderStageInner:99-390[LARGE] · renderQuestView:392-500
- `js/speaking/quest.js` (621L): getActiveMission:34-60 · pickStage3Starters:62-84 · s2HintNext:164-185 · playStage3FullReplay:252-309 · requestStarterChunks:327-347 · sendStage3:376-463 · savePendingFixToSRS:475-497 · finalizeStage3:544-567
- `js/speaking.js` (293L): getHistoryCtrl:89-115 · loadRecent:197-217
- `js/strategy/render.js` (302L): renderCardTab:9-165[LARGE] · renderStatsTab:167-276 · render:278-298
- `js/strategy.js` (630L): pickWeeklyCard:183-224 · buildRuleSummary:237-272 · recordDrillSession:274-370 · getDashboardStats:372-459 · buildSyncSnapshot:474-499 · mergeStore:501-539
- `js/vocab/render.js` (666L): renderCard:9-151 · renderSwipeDeck:153-209 · render:211-662[LARGE]
- `js/vocab/restock_triplet.js` (317L): generateTripletDialogue:46-82 · renderTripletCard:84-124 · buildDedupPreview:126-148 · restockFromGemini:205-283
- `js/vocab/sprint_quiz.js` (539L): openSprint5Modal:9-38 · savePart5ToSRS:73-95 · sprintSpeakWordBonus:97-124 · renderSprint5:161-339[LARGE] · openQuizModal:342-366 · renderQuiz:429-517
- `js/vocab.js` (449L): getFilteredItems:98-133 · swipeAction:246-268 · startSourceReview:322-344
- `js/voice/multi_mic.js` (385L): playMultiSpeakerDialogue:19-110 · playMultiSpeakerSegment:112-184 · playCachedSegment:186-218 · startMic:239-270 · startGeminiMic:307-371
- `js/voice/persona.js` (612L): sanitizePersona:208-229 · rollSequentialPersona:231-311 · pickVoiceForAccent:351-396 · ensureWavArrayBuffer:431-460 · _scanSilence:473-496 · sliceWavBuffer:515-537 · diffTranscript:553-587
- `js/voice/player.js` (568L): stopActiveAudio:107-133 · pauseCurrent:157-177 · resumeCurrent:179-205 · playWavEntry:207-305 · speakWebSpeech:307-404 · speak:406-444 · playQueue:446-542 · runNext:473-522
- `js/voice/tts_cache.js` (580L): openAudioDB:56-90 · _pruneIdbAudioLru:111-132 · _runGeminiTtsAttempts:204-356[LARGE] · synthesizeGeminiTTS:358-395 · synthesizeMultiSpeakerTTS:397-449 · createTtsUpgradeController:473-558 · start:505-549
- `js/weekend.js` (321L): renderPackList:94-141 · render:143-304[LARGE]
- `js/writing_coach_render.js` (203L): render:9-199[LARGE]
- `js/writing_coach.js` (597L): matchQuoteInEssay:116-172 · reconcileBandRange:174-198 · verifyAntiHallucination:200-244 · gradeEssayWithAI:336-394 · submitEssay:396-466 · runCalibration:486-527
- `scripts/build_handout_skeleton.mjs` (378L): collectPackGrammarIds:28-53 · buildRwSkeleton:61-238[LARGE] · buildSpeakingSkeleton:240-338 · main:340-373
- `scripts/bundle_handout_offline.mjs` (68L): bundleHandoutHtml:19-50
- `scripts/extract_handout_json.mjs` (182L): inferMeta:24-46 · main:74-179
- `scripts/gen_codemap.mjs` (588L): findClosingBraceLine:36-147 · skipTemplate:162-239 · skipRegex:252-280 · extractReturnKeys:307-345 · parseTopLevelObjectKeys:347-391 · scanFactoryCalls:406-431 · scanFile:433-494 · main:496-585
- `scripts/gen_contract_audit.mjs` (646L): scanRuntimeAiCalls:313-337 · scanGeneratorPromptSections:339-361 · scanPackDrifts:363-399 · scanTests:418-462 · main:478-643[LARGE]
- `scripts/generator_lottery.mjs` (618L): pickCombinatorialPersona:97-129 · assignReviewWordsByRegister:176-208 · ingestStatePayloadIntoLedger:210-243 · ingestBackupIntoLedger:260-288 · main:294-612[LARGE]
- `scripts/lib/lottery_matrix.mjs` (354L): SHARED_MATRIX:9-31 · inferTopicCategory:47-77 · buildCooledCategories:108-149 · buildRecentTabooHooks:151-188 · pickDailyTopicSlot:202-302 · collectSlidingAvoidWords:308-353
- `scripts/lib/pack_writer.mjs` (440L): resolveDailyPackSlot:7-26 · writeWeekendPack:28-183[LARGE] · writeDailyPack:185-439[LARGE]
- `scripts/lib/prompt_renderer.mjs` (333L): filterTabooHooksByCategories:29-53 · buildPromptMarkdown:55-258[LARGE] · buildWeekendPromptMarkdown:260-332
- `scripts/qa/audit_all_history.mjs` (60L): main:20-55
- `scripts/qa/extract_blind_exam.mjs` (149L): extractBlindExam:17-98 · main:117-144
- `scripts/qa/extract_review_digest.mjs` (229L): extractPackDigest:31-68 · extractReviewDigest:70-154
- `scripts/qa/gate_buckets.mjs` (284L): extractAllBuckets:49-283[LARGE]
- `scripts/qa/gate_checks.mjs` (441L): checkSchema:74-173 · checkDropInSubstitution:185-217 · checkSingleLocusDiff:219-265 · checkDialectSpelling:267-293 · checkDeDuplicationAndRealism:295-410 · checkPackCompleteness:412-440
- `scripts/qa/linguistic_gate.mjs` (250L): runExternalPlugins:55-136 · runLinguisticGate:138-195
- `scripts/sync_asset_versions.mjs` (92L): syncHtmlAssets:31-68
- `scripts/validate_and_pack.mjs` (199L): main:72-171
- `scripts/validators/daily.mjs` (585L): deriveReadingBlob:17-54 · validateReading:56-197 · validateWords:199-266 · validateRecallDrills:268-313 · validateGrammarDrills:315-356 · validateListening:358-454 · validateDrama:456-487 · validateReviewHitsAndErrors:489-535 · validateStrategyFlash:537-560 · checkWordDedupShrinkage:562-584
- `scripts/validators/shared.mjs` (319L): hasInflectedPhrase:140-159 · loadRecentOpeners:196-228 · checkDialogueOpeners:230-253 · validateStrategyQuestionMeta:278-318
- `scripts/validators/weekend.mjs` (227L): validateLongReading:13-88 · validateLongListening:90-157 · validateWeekendPack:159-226
- `tools/handout/handout_shell.js` (164L): loadHandoutData:92-121
