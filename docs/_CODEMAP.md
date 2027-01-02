# Code Map（自動產生，勿手改）

> 由 `node scripts/gen_codemap.mjs` 自動生成，用來讓 AI 模型快速定位函式起訖行號與工廠依賴，避免整檔重讀大檔。
> 掃描範圍：`js/**/*.js`、`scripts/**/*.mjs`、`tools/handout/*.js`（共 36 檔、34,931 行）

## 檔案總覽

| 檔案 | 行數 | 讀取策略 | 全域物件 | API 數 |
|---|---:|---|---|---:|
| `js/chunk_srs.js` | 628 | 可整檔讀 | `DTChunkSRS` | 19 |
| `js/config.js` | 179 | 可整檔讀 | `DTConfig` | 4 |
| `js/core_ai.js` | 932 | 建議分段讀 | `__DTCoreModules` | 36 |
| `js/core_grammar_diversity.js` | 1394 | 建議分段讀 | `__DTCoreModules` | 40 |
| `js/core_sync.js` | 1021 | 建議分段讀 | `__DTCoreModules` | 14 |
| `js/core_ui.js` | 226 | 可整檔讀 | `_dtToast` | 8 |
| `js/core_vaults_logs.js` | 756 | 可整檔讀 | `__DTCoreModules` | 42 |
| `js/core.js` | 2038 | 禁整檔讀（先 rg/查區間） | `DTCore` | 207 |
| `js/data.js` | 647 | 可整檔讀 | `DTData` | 6 |
| `js/drama.js` | 2361 | 禁整檔讀（先 rg/查區間） | `DTDrama` | 48 |
| `js/exam_long_shared.js` | 39 | 可整檔讀 | `DTExamLongShared` | 2 |
| `js/extensive_input.js` | 434 | 可整檔讀 | `DTInput` | 9 |
| `js/grammar_lessons_data.js` | 297 | 可整檔讀 | `DTGrammarLessons` | 0 |
| `js/grammar.js` | 1785 | 禁整檔讀（先 rg/查區間） | `DTGrammar` | 40 |
| `js/listening_exam_long.js` | 1011 | 建議分段讀 | `__DTListeningModules` | 26 |
| `js/listening_render.js` | 1079 | 建議分段讀 | `__DTListeningModules` | 10 |
| `js/listening.js` | 1424 | 建議分段讀 | `DTListening` | 72 |
| `js/reading_exam_long.js` | 776 | 可整檔讀 | `__DTReadingModules` | 24 |
| `js/reading_lookup.js` | 457 | 可整檔讀 | `__DTReadingModules` | 14 |
| `js/reading_render.js` | 1360 | 建議分段讀 | `__DTReadingModules` | 9 |
| `js/reading.js` | 1790 | 禁整檔讀（先 rg/查區間） | `DTReading` | 90 |
| `js/shared_matrix.js` | 858 | 建議分段讀 | — | 10 |
| `js/speaking.js` | 2338 | 禁整檔讀（先 rg/查區間） | `DTSpeaking` | 57 |
| `js/strategy.js` | 988 | 建議分段讀 | `DTStrategy` | 0 |
| `js/vocab.js` | 1941 | 禁整檔讀（先 rg/查區間） | `DTVocab` | 56 |
| `js/voice.js` | 2095 | 禁整檔讀（先 rg/查區間） | `DTVoice` | 35 |
| `js/weekend.js` | 321 | 可整檔讀 | `DTWeekend` | 12 |
| `js/writing_coach.js` | 755 | 可整檔讀 | `DTWriting` | 19 |
| `scripts/extract_handout_json.mjs` | 301 | 可整檔讀 | — | 0 |
| `scripts/gen_codemap.mjs` | 574 | 可整檔讀 | — | 0 |
| `scripts/gen_contract_audit.mjs` | 526 | 可整檔讀 | — | 0 |
| `scripts/generator_lottery.mjs` | 1012 | 建議分段讀 | — | 13 |
| `scripts/pack.mjs` | 113 | 可整檔讀 | — | 0 |
| `scripts/qa/extract_review_digest.mjs` | 177 | 可整檔讀 | — | 3 |
| `scripts/qa/handout_qa.mjs` | 540 | 可整檔讀 | — | 3 |
| `scripts/validate_and_pack.mjs` | 1758 | 禁整檔讀（先 rg/查區間） | — | 20 |

## 工廠模組與依賴契約（自動掃描）

| 子模組檔案 | 註冊鍵名 | 傳入 deps | 匯出 API 數 |
|---|---|---|---:|
| `js/core_ai.js` | `__DTCoreModules.ai` | `_coreDeps` | 36 |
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

- **`js/chunk_srs.js`** (628L): levenshtein:54-71 · gradeTypingAnswer:82-102 · applySm2Schedule:110-208 · addCard:210-252 · getDueQueue:254-296 · importFromVaults:319-374 · gradePatternAnswer:387-401 · submitCurrentAnswer:403-432 · checkPatternWithAI:434-457 · overrideLastGrade:459-476 · renderTab:490-604
- **`js/config.js`** (179L): get:149-160 · getLevelProfile:162-165 · getScaffoldProfile:167-170
- **`js/core_ai.js`** (932L): lemmatizeWord:101-124 · normalizeVocabItem:149-164 · setWordCacheItem:174-185 · cacheVocabGlossary:187-199 · callGeminiJSON:201-425[LARGE] · formatRetryInDuration:427-445 · mapApiError:447-497 · renderApiErrorBanner:499-553 · getWaitingStageText:555-570 · startActiveGen:595-618 · dismissActiveGen:637-649 · openActiveGenResult:651-673 · renderGlobalGenBar:681-729 · callDecision2:733-772 · scrubCoachPicksInBackground:774-804 · scrubHighlightsWithDecision2:806-829 · transcribeAudioWithGemini:831-860 · classifyGrammarNodesWithDecision2:862-885
- **`js/core_grammar_diversity.js`** (1394L): normalizeGrammarIds:374-386 · resolveGrammarIdFromTagOrText:404-427 · recordGrammarNodeOutput:481-492 · setActiveGrammarMission:521-536 · renderGrammarMissionBar:545-560 · renderGrammarNodeBadges:562-577 · openGrammarQuickDrawer:584-663 · _filterAndWeightCoachPicks:683-748 · renderCoachPicksBox:750-767 · _getTodayCollectedWordCount:771-784 · _buildCoachPicksInnerHtml:786-858 · collectCoachPicks:871-947 · recordGenHistory:970-994 · renderDiversityControls:1042-1091 · buildDiversityDirective:1093-1327[LARGE]
- **`js/core_sync.js`** (1021L): buildBackupPayload:80-146 · restoreBackupPayload:148-229 · mergeBackupPayload:231-467[LARGE] · syncStaticPacks:486-528 · resetAllLearningData:530-556 · buildSyncStateSnapshot:578-618 · buildCompactGeneratorState:620-746 · mergeSyncStateSnapshot:768-926[LARGE] · syncWithGist:928-1001
- **`js/core_ui.js`** (226L): renderVocabCard:24-72 · renderGrammarPatternCard:74-123 · icon:126-151 · getFontScale:154-156 · setFontScale:158-170 · hideToast:172-176 · showToast:178-185 · renderGlobalMetrics:187-213
- **`js/core_vaults_logs.js`** (756L): inferGrammarVaultTag:53-64 · addGrammarVaultItem:112-151 · reviewGrammarVaultItem:153-168 · addIdiomVaultItem:193-224 · reviewIdiomVaultItem:226-241 · shadowCheckSentence:262-332 · recordErrorLogEntry:364-408 · recordErrorLogHit:410-431 · _dedupChunkCards:435-446 · getChunkSrsStore:448-463 · loadFullChunkSrsStore:465-484 · saveChunkSrsStore:486-499 · addInputLogEntry:512-533 · mergeErrorLogData:558-591 · mergeChunkSrsData:593-638 · mergeByIdLog:640-653 · getAiQuotaStats:655-674
- **`js/core.js`** (2038L): normalizeVocabPayload:53-90 · makeWordRecord:92-122 · inferGrammarTag:142-153 · makeSentenceFixRecord:155-177 · buildInitialState:187-239 · loadState:244-320 · reloadStateFromStorage:322-335 · openDataDB:345-364 · offloadHeavyHistoryToIDB:470-487 · stampChangedWordStatuses:493-508 · scheduleGistPush:524-536 · saveState:538-556 · calcStreak:569-600 · getGrammarWeaknessStats:630-641 · markDailyTaskDone:643-654 · addSentenceFix:689-706 · addWordsWithDedup:708-761 · markItemStatus:763-792 · ensureLearningMetrics:802-813 · getLearningDashboardStats:862-880 · extractChineseGaps:882-901 · getDueBreakdown:930-947 · calcKeywordOverlap:970-982 · getStorageStats:985-1015 · cleanupLegacyAndCache:1017-1032 · pushRecentHistory:1097-1136 · togglePinRecentHistory:1138-1149 · getWeekendState:1194-1216 · markWeekendStep:1234-1252 · resetWeekendState:1254-1269 · getWeeklyReportStats:1271-1299 · saveIdbHistoryPatch:1301-1314 · shouldRemindBackup:1316-1327 · pickBalancedTrack:1340-1357 · buildPersonalizationBlock:1359-1431 · recordTtsUsage:1451-1466 · getGrammarMasteryStats:1498-1527 · resolveQuestionAnswerIndex:1530-1541 · fuzzyFindSentenceIndex:1543-1564 · normalizeHighlights:1566-1618 · buildClozeFromWords:1625-1637
- **`js/drama.js`** (2361L): getVocabPool:82-97 · pickTargetWords:99-129 · rerollTargetWords:131-142 · swapTargetWord:144-163 · checkDramaAudioCache:194-210 · closeModal:224-237 · generateFromExternal:248-287 · setDramaMode:289-300 · loadRecent:342-358 · cancelGeneration:372-387 · generateEpisode:389-732[LARGE] · prepareForToday:738-751 · highlightBroadcastLine:762-786 · dramaVoiceOpts:788-819 · buildDramaMultiSpec:821-839 · cancelTtsUpgrade:846-858 · upgradeToGeminiAudio:860-917 · playSinglePass:919-991 · playCommute3Rounds:993-1135 · speakLine:1137-1148 · resetActingState:1151-1165 · setActingTier:1167-1182 · playCurrentRoleATurn:1195-1243 · replayLastRoleA:1245-1257 · recordHitWords:1264-1283 · evaluateL3Improv:1285-1336 · handleRoleBSubmission:1338-1387 · startRoleBMic:1389-1424 · saveL3RewriteToSRS:1494-1510 · saveCoreIdiomToVault:1517-1538 · highlightWordsInText:1554-1578 · render:1580-1895[LARGE] · renderDramaUpgradeBtn:1897-1922 · renderBroadcastView:1924-2032 · renderActingView:2034-2199[LARGE] · renderSequelComposerCard:2201-2224 · continueExtensionEpisode:2247-2277 · flipPerspectiveReplay:2279-2308
- **`js/exam_long_shared.js`** (39L): formatBreakdownToNote:7-25 · scrollToNoteElement:27-32
- **`js/extensive_input.js`** (434L): loadSources:13-25 · getDifficultyAdvice:27-47 · getStats:49-114 · checkSummaryWithAI:116-141 · submitQuickLog:143-211 · setSubTab:213-216 · setFilters:218-222 · open:224-230 · close:232-235 · render:237-420[LARGE]
- **`js/grammar.js`** (1785L): renderDailyPackDrillsSection:143-208 · recordDailyDrillOutcome:210-233 · submitDailyDrillText:245-259 · open:267-299 · close:301-315 · getTodayFocusWordsHint:332-348 · getActiveLesson:372-383 · getNodeEnrichment:385-417 · getHomePreview:419-433 · generateAINodeRefresh:435-477 · answerLessonCheck:502-513 · saveLessonCheckToSRS:515-538 · buildOfflineDrillPool:547-567 · startDrill:569-595 · generateAIDrill:597-658 · startQuestionTimer:662-676 · pickDrillAnswer:685-702 · saveDrillToSRS:713-735 · getSurgeryList:762-781 · micSurgeryInput:795-818 · submitSurgery:820-920 · saveSurgeryToSRS:922-946 · generateAISurgery:948-996 · render:998-1675[LARGE] · launchMissionToModule:1697-1725 · sendWeaknessToDrama:1729-1740
- **`js/listening_exam_long.js`** (1011L): initForPack:27-44 · assignExamLongVoices:63-106 · buildExamLongSetBlocks:108-166 · getExamLongSpeakOpts:173-190 · startExamLongPlay:193-366[LARGE] · buildListeningDrillPayload:388-420 · setExamLongAttribution:422-442 · submitExamLongQuiz:450-462 · playExamLongSegment:464-500 · saveExamLongLineToVocab:530-548 · explainExamLongSentence:550-660 · renderExamLong:668-975[LARGE]
- **`js/listening_render.js`** (1079L): render:9-246[LARGE] · renderClickableStem:248-258 · renderQuestionsBlock:261-304 · getRemainingTtsCount:306-308 · renderUpgradeAudioBtn:310-340 · renderTtsErrorBanner:342-350 · renderStage1PreRead:352-416 · renderStage2OneTake:418-474 · renderStage3Xray:476-1041[LARGE] · updateReplaySegmentUI:1043-1064
- **`js/listening.js`** (1424L): buildDialogueSpec:81-108 · assignSmartCasting:120-156 · normalizeListeningPack:177-237 · loadPack:239-308 · cancelGeneration:315-328 · generateExamListening:330-557[LARGE] · startStage2Playback:571-670 · cancelTtsUpgrade:672-684 · upgradeToGeminiAudio:686-738 · togglePauseStage2:740-759 · submitStage2:761-773 · replaySegment:795-846 · saveSegmentToSRS:848-893 · saveRealLifeToSRS:904-934 · saveAllTeacherPicks:936-947 · loadRecent:949-960 · markSegUnderstood:1037-1048 · revealSegment:1050-1065 · saveSegVocabToIdiomVault:1117-1128 · savePatternToGrammarVault:1130-1145 · parseSmartCloze:1147-1193 · checkSmartCloze:1200-1226 · checkDictation:1233-1260 · gradeLongBlankAnswer:1277-1290
- **`js/reading_exam_long.js`** (776L): initForArticle:27-44 · getExamLongState:46-65 · buildReadingDrillPayload:105-142 · setExamLongAttribution:144-163 · submitStrategyFlash:171-203 · submitExamLongQuiz:205-249 · locateExamLongEvidence:268-284 · showExamLongKeySentence:292-311 · showExamLongBreakdown:313-333 · explainExamLongSentence:335-392 · renderExamLong:400-742[LARGE]
- **`js/reading_lookup.js`** (457L): lookupWord:43-195[LARGE] · enhanceLookupWithAI:198-232 · renderLookupBody:234-262 · addLookupToVocab:276-310 · saveLookupToIdiomVault:312-326 · pickEnglishSystemVoice:328-340 · speakSentenceAt:342-391 · toggleSystemReader:393-415 · toggleSystemReaderPause:417-429
- **`js/reading_render.js`** (1360L): render:9-63 · renderLanding:65-228[LARGE] · splitIntoSenseChunks:230-246 · renderPreReadMapCard:248-277 · renderStage1:279-427 · renderParagraphWithEvidence:429-457 · renderStage2:459-716[LARGE] · renderStage3:718-1180[LARGE] · renderXrayDissectionCard:1182-1346[LARGE]
- **`js/reading.js`** (1790L): normalizeCompactArticle:123-237 · upgradeLegacyArticleIfNeeded:239-298 · loadArticle:301-366 · cancelGeneration:377-390 · generateAIArticle:392-657[LARGE] · processCustomArticle:672-788 · finishBlindRead:790-801 · setStage:803-820 · toggleStage1Zh:823-845 · submitR2S:878-936 · saveR2SToSRS:938-949 · saveXrayToSRS:952-977 · submitXrayImitation:979-1039 · saveImitationToSRS:1041-1056 · saveAllCollocationsToSRS:1058-1080 · loadRecent:1082-1094 · saveHighlightGloss:1171-1195 · toggleChunkPacer:1220-1232 · stepPacer:1252-1275 · submitMicroWrite:1303-1369 · buildReadingExtensionPayload:1401-1445 · sendCollocationsToDrama:1447-1493 · sendToSpeakingMission:1495-1519 · normalizeRecallText:1537-1557 · evaluateRecallAttempt:1559-1570 · submitRecall:1576-1591 · saveRecallMiss:1593-1618
- **`js/shared_matrix.js`** (858L): parseUtcDateMs:560-569 · escapeRe:571-573 · matchKeyword:575-583 · inferTopicCategory:585-615 · getAllowedEndingsForTension:617-628 · getAllowedEndingsForConflict:630-644 · buildCooledCategories:646-687 · buildRecentTabooHooks:689-726 · pickWeighted:728-738 · pickDailyTopicSlot:740-840
- **`js/speaking.js`** (2338L): getS3LearnedTargets:53-71 · getMissingPrepModules:83-107 · prepareAllToday:120-184 · getActiveMission:189-216 · pickStage3Starters:243-265 · resetStage3:267-282 · render:307-871[LARGE] · renderStageInner:873-1168[LARGE] · renderSettlementCard:1170-1259 · micShadowStage1:1262-1279 · s2Add:1289-1304 · s2HintNext:1319-1342 · s2ApplyAnswer:1343-1357 · updateRingBadgeDOM:1359-1371 · startStage3Countdown:1373-1388 · speakStage3Line:1390-1403 · playStage3FullReplay:1405-1457 · requestStarterChunks:1474-1494 · micStage3Input:1503-1521 · sendStage3:1523-1611 · savePendingFixToSRS:1623-1645 · runRespeakMic:1647-1663 · checkRespeakTyped:1665-1677 · finalizeStage3:1692-1714 · saveSelectedSettlementFixes:1716-1728 · _renderCustomPrefillInfo:1736-1752 · openCustomModal:1754-1780 · generateCustomScenario:1809-1967[LARGE] · renderDrillPanel:2039-2099 · openDrill:2101-2115 · micRapidAnswer:2125-2139 · toggleFluencyTimer:2149-2170 · switchDayMode:2203-2214 · saveTeacherPick:2227-2246 · loadRecent:2248-2264
- **`js/strategy.js`** (988L): sanitizeStore:87-103 · loadAssets:150-169 · getOrderedIds:188-207 · pickWeeklyCard:209-257 · buildRuleSummary:270-306 · recordDrillSession:308-398 · getDashboardStats:400-487 · getWeeklyStateCodeFragment:489-500 · buildSyncSnapshot:502-532 · mergeStore:534-577 · open:582-595 · renderCardTab:652-814[LARGE] · renderStatsTab:816-925 · render:927-947
- **`js/vocab.js`** (1941L): ensureTripletWords:52-73 · generateTripletDialogue:82-118 · renderTripletCard:120-160 · getSourceCounts:200-218 · getFilteredItems:220-255 · markStatus:342-361 · swipeAction:378-400 · buildDedupPreview:432-454 · confirmRestockPreview:456-470 · copyAllNormKeys:482-493 · restockFromGemini:511-583 · importManualJson:585-598 · openSprint5Modal:601-631 · savePart5ToSRS:666-688 · sprintSpeakWordBonus:690-717 · sprintCheckTypedFix:719-735 · answerSprint:737-752 · renderSprint5:754-933[LARGE] · openQuizModal:936-953 · pickQuizOption:967-982 · submitQuizSpell:984-1002 · renderQuiz:1014-1098 · renderCard:1101-1248 · renderSwipeDeck:1250-1309 · render:1311-1771[LARGE] · speakSentenceFix:1807-1819 · startSourceReview:1841-1863
- **`js/voice.js`** (2095L): openAudioDB:29-46 · idbGetAudio:48-65 · idbPutAudio:67-82 · resumeOrRecreateAudioContext:107-122 · scoreVoice:124-137 · routeVoiceName:314-333 · sanitizePersona:335-358 · rollSequentialPersona:360-446 · unlockIOSAudio:449-463 · normalizeLocale:483-496 · pickVoiceForAccent:498-558 · stopActiveAudio:565-593 · stopAll:595-607 · pauseCurrent:609-629 · resumeCurrent:631-657 · splitSpeakChunks:667-684 · ensureWavArrayBuffer:695-723 · synthesizeGeminiTTS:778-936[LARGE] · synthesizeMultiSpeakerTTS:947-1162[LARGE] · playWavEntry:1164-1258 · speakWebSpeech:1260-1355 · speak:1357-1391 · playQueue:1397-1497 · runNext:1426-1475 · startMic:1506-1539 · _blobToBase64:1547-1558 · transcribeWithGemini:1560-1588 · startGeminiMic:1601-1651 · diffTranscript:1653-1688 · playMultiSpeakerDialogue:1715-1809 · findNearestSilenceSec:1811-1838 · findNearestSilenceWavSec:1840-1872 · sliceWavBuffer:1874-1896 · playMultiSpeakerSegment:1898-1996 · playCachedSegment:1998-2055
- **`js/weekend.js`** (321L): startVocabClear:43-54 · openLongPack:56-68 · renderPackList:94-141 · render:143-304[LARGE]
- **`js/writing_coach.js`** (755L): levenshtein:97-114 · matchQuoteInEssay:116-172 · reconcileBandRange:174-198 · verifyAntiHallucination:200-244 · loadPrompts:254-265 · toggleTimer:304-317 · gradeEssayWithAI:330-388 · submitEssay:390-460 · addUpgradedChunkToSRS:462-478 · runCalibration:480-521 · open:523-534 · render:542-731[LARGE]
- **`scripts/extract_handout_json.mjs`** (301L): extractEmbeddedJson:11-21 · inferMeta:23-48 · validateRwSchema:50-113 · validateSpeakingSchema:115-164 · main:166-298
- **`scripts/gen_codemap.mjs`** (574L): walkDir:12-23 · findClosingBraceLine:36-147 · skipQuoted:149-160 · skipTemplate:162-239 · skipRegex:252-280 · extractReturnKeys:307-345 · parseTopLevelObjectKeys:347-391 · scanFactoryRegistrations:393-404 · scanFactoryCalls:406-431 · scanFile:433-494 · main:496-571
- **`scripts/gen_contract_audit.mjs`** (526L): scanStorageKeys:210-227 · scanRuntimeAiCalls:229-256 · scanGeneratorPromptSections:258-282 · scanPackDrifts:284-320 · scanTests:322-345 · main:360-523[LARGE]
- **`scripts/generator_lottery.mjs`** (1012L): SHARED_MATRIX:14-30 · LEVEL_PROFILES:21-37 · resolveAccentAndCity:98-114 · pickCombinatorialPersona:116-148 · assignReviewWordsByRegister:210-250 · ingestStatePayloadIntoLedger:252-300 · decideStrategyFlashDay:302-319 · ingestBackupIntoLedger:321-349 · main:351-716[LARGE] · renderTemplate:719-730 · buildPromptMarkdown:732-926[LARGE] · buildWeekendPromptMarkdown:928-1004
- **`scripts/pack.mjs`** (113L): cleanTempFiles:44-50
- **`scripts/qa/extract_review_digest.mjs`** (177L): stripHtml:19-21 · extractReviewDigest:23-102 · buildReviewBundle:104-116 · findLatestHandoutFiles:118-134
- **`scripts/qa/handout_qa.mjs`** (540L): stripHtml:66-68 · contentTokens:70-73 · tokenOverlapRatio:75-82 · extractBuckets:87-176 · auditHandoutData:181-500[LARGE]
- **`scripts/validate_and_pack.mjs`** (1758L): loadRecentOpeners:40-72 · checkDialogueOpeners:74-99 · deriveReadingBlob:138-181 · validateReading:183-338[LARGE] · validateWords:340-409 · validateRecallDrills:411-461 · validateGrammarDrills:463-530 · validateListening:532-630 · validateDrama:632-663 · expandWordInflections:719-731 · hasInflectedPhrase:733-754 · validateReviewHitsAndErrors:756-819 · r4ContentOverlapRatio:821-834 · validateStrategyQuestionMeta:875-915 · validateStrategyFlash:917-940 · validateLongReading:942-1018 · validateLongListening:1020-1085 · resolveDailyPackSlot:1087-1106 · checkWordDedupShrinkage:1108-1131 · main:1133-1728[LARGE]
