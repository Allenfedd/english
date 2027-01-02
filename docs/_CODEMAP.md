# Code Map（自動產生，勿手改）

> 由 `node scripts/gen_codemap.mjs` 自動生成，用來讓 AI 模型快速定位函式起訖行號與工廠依賴，避免整檔重讀大檔。
> 掃描範圍：`js/**/*.js`、`scripts/**/*.mjs`、`tools/handout/*.js`（共 52 檔、35,756 行）

## 檔案總覽

| 檔案 | 行數 | 讀取策略 | 全域物件 | API 數 |
|---|---:|---|---|---:|
| `js/chunk_srs.js` | 624 | 可整檔讀 | `DTChunkSRS` | 19 |
| `js/config.js` | 163 | 可整檔讀 | `DTConfig` | 4 |
| `js/core_ai.js` | 801 | 建議分段讀 | `__DTCoreModules` | 31 |
| `js/core_grammar_diversity.js` | 1388 | 建議分段讀 | `__DTCoreModules` | 40 |
| `js/core_sync.js` | 1021 | 建議分段讀 | `__DTCoreModules` | 14 |
| `js/core_ui.js` | 221 | 可整檔讀 | `_dtToast` | 8 |
| `js/core_vaults_logs.js` | 756 | 可整檔讀 | `__DTCoreModules` | 42 |
| `js/core.js` | 2020 | 禁整檔讀（先 rg/查區間） | `DTCore` | 202 |
| `js/data.js` | 647 | 可整檔讀 | `DTData` | 6 |
| `js/drama.js` | 2340 | 禁整檔讀（先 rg/查區間） | `DTDrama` | 46 |
| `js/exam_long_shared.js` | 39 | 可整檔讀 | `DTExamLongShared` | 2 |
| `js/extensive_input.js` | 434 | 可整檔讀 | `DTInput` | 9 |
| `js/grammar_lessons_data.js` | 297 | 可整檔讀 | `DTGrammarLessons` | 0 |
| `js/grammar.js` | 1475 | 建議分段讀 | `DTGrammar` | 36 |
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
| `js/speaking.js` | 2212 | 禁整檔讀（先 rg/查區間） | `DTSpeaking` | 54 |
| `js/strategy.js` | 984 | 建議分段讀 | `DTStrategy` | 0 |
| `js/vocab.js` | 1936 | 禁整檔讀（先 rg/查區間） | `DTVocab` | 56 |
| `js/voice.js` | 2083 | 禁整檔讀（先 rg/查區間） | `DTVoice` | 34 |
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
| `js/core_ai.js` | `__DTCoreModules.ai` | `_coreDeps` | 31 |
| `js/core_grammar_diversity.js` | `__DTCoreModules.grammarDiversity` | `_coreDeps` | 40 |
| `js/core_sync.js` | `__DTCoreModules.sync` | `_coreDeps` | 14 |
| `js/core_ui.js` | `__DTCoreModules.ui` | `_coreDeps` | 8 |
| `js/core_vaults_logs.js` | `__DTCoreModules.vaultsLogs` | `_coreDeps` | 42 |
| `js/listening_exam_long.js` | `__DTListeningModules.examLong` | `_ctx` | 26 |
| `js/listening_render.js` | `__DTListeningModules.render` | `_ctx` | 10 |
| `js/reading_exam_long.js` | `__DTReadingModules.examLong` | `_ctx` | 24 |
| `js/reading_lookup.js` | `__DTReadingModules.lookup` | `_ctx` | 14 |
| `js/reading_render.js` | `__DTReadingModules.render` | `_ctx` | 9 |

## 函式行號索引（`>=12L` 或小檔全列；`[LARGE]` 表 >150L）

- **`js/chunk_srs.js`** (624L): levenshtein:54-71 · gradeTypingAnswer:82-98 · applySm2Schedule:106-204 · addCard:206-248 · getDueQueue:250-292 · importFromVaults:315-370 · gradePatternAnswer:383-397 · submitCurrentAnswer:399-428 · checkPatternWithAI:430-453 · overrideLastGrade:455-472 · renderTab:486-600
- **`js/config.js`** (163L): get:133-144 · getLevelProfile:146-149 · getScaffoldProfile:151-154
- **`js/core_ai.js`** (801L): lemmatizeWord:100-123 · normalizeVocabItem:148-163 · setWordCacheItem:173-184 · cacheVocabGlossary:186-198 · callGeminiJSON:200-424[LARGE] · formatRetryInDuration:426-444 · mapApiError:446-496 · renderApiErrorBanner:498-552 · getWaitingStageText:554-569 · startActiveGen:594-617 · dismissActiveGen:636-648 · openActiveGenResult:650-672 · renderGlobalGenBar:680-728 · transcribeAudioWithGemini:730-759
- **`js/core_grammar_diversity.js`** (1388L): normalizeGrammarIds:373-385 · resolveGrammarIdFromTagOrText:403-426 · recordGrammarNodeOutput:480-491 · setActiveGrammarMission:520-535 · renderGrammarMissionBar:544-559 · renderGrammarNodeBadges:561-576 · openGrammarQuickDrawer:583-662 · _filterAndWeightCoachPicks:682-747 · renderCoachPicksBox:749-761 · _getTodayCollectedWordCount:765-778 · _buildCoachPicksInnerHtml:780-852 · collectCoachPicks:865-941 · recordGenHistory:964-988 · renderDiversityControls:1036-1085 · buildDiversityDirective:1087-1321[LARGE]
- **`js/core_sync.js`** (1021L): buildBackupPayload:80-146 · restoreBackupPayload:148-229 · mergeBackupPayload:231-467[LARGE] · syncStaticPacks:486-528 · resetAllLearningData:530-556 · buildSyncStateSnapshot:578-618 · buildCompactGeneratorState:620-746 · mergeSyncStateSnapshot:768-926[LARGE] · syncWithGist:928-1001
- **`js/core_ui.js`** (221L): renderVocabCard:24-72 · renderGrammarPatternCard:74-123 · icon:126-151 · getFontScale:154-156 · setFontScale:158-170 · hideToast:172-176 · showToast:178-185 · renderGlobalMetrics:187-208
- **`js/core_vaults_logs.js`** (756L): inferGrammarVaultTag:53-64 · addGrammarVaultItem:112-151 · reviewGrammarVaultItem:153-168 · addIdiomVaultItem:193-224 · reviewIdiomVaultItem:226-241 · shadowCheckSentence:262-332 · recordErrorLogEntry:364-408 · recordErrorLogHit:410-431 · _dedupChunkCards:435-446 · getChunkSrsStore:448-463 · loadFullChunkSrsStore:465-484 · saveChunkSrsStore:486-499 · addInputLogEntry:512-533 · mergeErrorLogData:558-591 · mergeChunkSrsData:593-638 · mergeByIdLog:640-653 · getAiQuotaStats:655-674
- **`js/core.js`** (2020L): normalizeVocabPayload:53-90 · makeWordRecord:92-122 · inferGrammarTag:142-153 · makeSentenceFixRecord:155-177 · buildInitialState:187-239 · loadState:244-320 · reloadStateFromStorage:322-335 · openDataDB:345-364 · offloadHeavyHistoryToIDB:470-487 · stampChangedWordStatuses:493-508 · scheduleGistPush:524-536 · saveState:538-556 · calcStreak:569-600 · getGrammarWeaknessStats:620-631 · markDailyTaskDone:633-644 · addSentenceFix:679-696 · addWordsWithDedup:698-751 · markItemStatus:753-782 · ensureLearningMetrics:792-803 · getLearningDashboardStats:852-870 · extractChineseGaps:872-891 · getDueBreakdown:920-937 · calcKeywordOverlap:960-972 · getStorageStats:975-1005 · cleanupLegacyAndCache:1007-1022 · pushRecentHistory:1087-1126 · togglePinRecentHistory:1128-1139 · getWeekendState:1184-1206 · markWeekendStep:1224-1242 · resetWeekendState:1244-1259 · getWeeklyReportStats:1261-1289 · saveIdbHistoryPatch:1291-1304 · shouldRemindBackup:1306-1317 · pickBalancedTrack:1330-1347 · buildPersonalizationBlock:1349-1421 · recordTtsUsage:1441-1456 · getGrammarMasteryStats:1488-1517 · resolveQuestionAnswerIndex:1520-1531 · fuzzyFindSentenceIndex:1533-1554 · normalizeHighlights:1556-1608 · buildClozeFromWords:1615-1627
- **`js/drama.js`** (2340L): getVocabPool:82-97 · pickTargetWords:99-129 · rerollTargetWords:131-142 · swapTargetWord:144-163 · checkDramaAudioCache:194-210 · closeModal:224-237 · generateFromExternal:248-287 · setDramaMode:289-300 · loadRecent:342-358 · cancelGeneration:372-387 · generateEpisode:389-732[LARGE] · highlightBroadcastLine:743-767 · dramaVoiceOpts:769-800 · buildDramaMultiSpec:802-820 · cancelTtsUpgrade:827-839 · upgradeToGeminiAudio:841-898 · playSinglePass:900-972 · playCommute3Rounds:974-1116 · speakLine:1118-1129 · resetActingState:1132-1146 · setActingTier:1148-1163 · playCurrentRoleATurn:1176-1224 · replayLastRoleA:1226-1238 · recordHitWords:1245-1264 · evaluateL3Improv:1266-1317 · handleRoleBSubmission:1319-1368 · startRoleBMic:1370-1405 · saveL3RewriteToSRS:1475-1491 · saveCoreIdiomToVault:1498-1519 · highlightWordsInText:1535-1559 · render:1561-1876[LARGE] · renderDramaUpgradeBtn:1878-1903 · renderBroadcastView:1905-2013 · renderActingView:2015-2180[LARGE] · renderSequelComposerCard:2182-2205 · continueExtensionEpisode:2228-2258 · flipPerspectiveReplay:2260-2289
- **`js/exam_long_shared.js`** (39L): formatBreakdownToNote:7-25 · scrollToNoteElement:27-32
- **`js/extensive_input.js`** (434L): loadSources:13-25 · getDifficultyAdvice:27-47 · getStats:49-114 · checkSummaryWithAI:116-141 · submitQuickLog:143-211 · setSubTab:213-216 · setFilters:218-222 · open:224-230 · close:232-235 · render:237-420[LARGE]
- **`js/grammar.js`** (1475L): renderDailyPackDrillsSection:60-125 · recordDailyDrillOutcome:127-150 · submitDailyDrillText:162-176 · open:184-216 · close:218-232 · getTodayFocusWordsHint:249-265 · getNodeEnrichment:289-319 · getHomePreview:321-335 · generateAINodeRefresh:337-380 · buildOfflineDrillPool:395-415 · startDrill:417-443 · generateAIDrill:445-506 · startQuestionTimer:510-524 · pickDrillAnswer:533-550 · saveDrillToSRS:561-583 · getSurgeryList:610-629 · micSurgeryInput:643-666 · submitSurgery:668-768 · saveSurgeryToSRS:770-794 · generateAISurgery:796-844 · render:846-1369[LARGE] · launchMissionToModule:1391-1419 · sendWeaknessToDrama:1423-1434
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
- **`js/speaking.js`** (2212L): getS3LearnedTargets:53-71 · getActiveMission:77-104 · pickStage3Starters:131-153 · resetStage3:155-170 · render:195-759[LARGE] · renderStageInner:761-1056[LARGE] · renderSettlementCard:1058-1147 · micShadowStage1:1150-1167 · s2Add:1177-1192 · s2HintNext:1207-1230 · s2ApplyAnswer:1231-1245 · updateRingBadgeDOM:1247-1259 · startStage3Countdown:1261-1276 · speakStage3Line:1278-1291 · playStage3FullReplay:1293-1345 · requestStarterChunks:1362-1382 · micStage3Input:1391-1409 · sendStage3:1411-1499 · savePendingFixToSRS:1511-1533 · runRespeakMic:1535-1551 · checkRespeakTyped:1553-1565 · finalizeStage3:1580-1602 · saveSelectedSettlementFixes:1604-1616 · _renderCustomPrefillInfo:1624-1640 · openCustomModal:1642-1668 · generateCustomScenario:1697-1855[LARGE] · renderDrillPanel:1927-1987 · openDrill:1989-2003 · micRapidAnswer:2013-2027 · toggleFluencyTimer:2037-2058 · switchDayMode:2091-2102 · saveTeacherPick:2104-2123 · loadRecent:2125-2141
- **`js/strategy.js`** (984L): sanitizeStore:87-103 · loadAssets:150-165 · getOrderedIds:184-203 · pickWeeklyCard:205-253 · buildRuleSummary:266-302 · recordDrillSession:304-394 · getDashboardStats:396-483 · getWeeklyStateCodeFragment:485-496 · buildSyncSnapshot:498-528 · mergeStore:530-573 · open:578-591 · renderCardTab:648-810[LARGE] · renderStatsTab:812-921 · render:923-943
- **`js/vocab.js`** (1936L): ensureTripletWords:52-73 · generateTripletDialogue:82-118 · renderTripletCard:120-160 · getSourceCounts:200-218 · getFilteredItems:220-255 · markStatus:337-356 · swipeAction:373-395 · buildDedupPreview:427-449 · confirmRestockPreview:451-465 · copyAllNormKeys:477-488 · restockFromGemini:506-578 · importManualJson:580-593 · openSprint5Modal:596-626 · savePart5ToSRS:661-683 · sprintSpeakWordBonus:685-712 · sprintCheckTypedFix:714-730 · answerSprint:732-747 · renderSprint5:749-928[LARGE] · openQuizModal:931-948 · pickQuizOption:962-977 · submitQuizSpell:979-997 · renderQuiz:1009-1093 · renderCard:1096-1243 · renderSwipeDeck:1245-1304 · render:1306-1766[LARGE] · speakSentenceFix:1802-1814 · startSourceReview:1836-1858
- **`js/voice.js`** (2083L): openAudioDB:29-46 · idbGetAudio:48-65 · idbPutAudio:67-82 · resumeOrRecreateAudioContext:107-122 · scoreVoice:124-137 · routeVoiceName:314-333 · sanitizePersona:335-358 · rollSequentialPersona:360-446 · unlockIOSAudio:449-463 · normalizeLocale:481-494 · pickVoiceForAccent:496-551 · stopActiveAudio:558-586 · stopAll:588-600 · pauseCurrent:602-622 · resumeCurrent:624-650 · splitSpeakChunks:660-677 · ensureWavArrayBuffer:688-716 · synthesizeGeminiTTS:771-927[LARGE] · synthesizeMultiSpeakerTTS:938-1151[LARGE] · playWavEntry:1153-1247 · speakWebSpeech:1249-1344 · speak:1346-1380 · playQueue:1386-1486 · runNext:1415-1464 · startMic:1495-1528 · _blobToBase64:1536-1547 · transcribeWithGemini:1549-1577 · startGeminiMic:1590-1640 · diffTranscript:1642-1677 · playMultiSpeakerDialogue:1704-1798 · findNearestSilenceSec:1800-1827 · findNearestSilenceWavSec:1829-1861 · sliceWavBuffer:1863-1885 · playMultiSpeakerSegment:1887-1985 · playCachedSegment:1987-2044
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
