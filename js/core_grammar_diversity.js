/* ============================================================================
   DTCore Sub-module: grammarDiversity — G01–G27/M01–M03 Map, Coach Picks & Diversity
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.grammarDiversity = (deps) => {
  const {
    getState,
    saveState,
    getTodayStr,
    normalizeKey,
    pickRandom,
    escapeHtml,
    escapeAttr,
    icon,
    showToast,
    safeStorageGet,
    safeStorageSet,
    safeReadJson,
    safeWriteJson,
    getErrorLog,
    getGrammarVault,
    getIdiomVault,
    hasGrammarVaultItem,
    hasIdiomVaultItem,
    getWordCacheItem,
    addWordsWithDedup,
    addGrammarVaultItem,
    addIdiomVaultItem,
    recordAiCall,
    scrubCoachPicksInBackground,
    renderGlobalMetrics,
    getRecentHistory,
    getApiKey,
    pickFamiliarGrammarItem,
    pickFamiliarIdiomItem
  } = deps;

  /* ============================================================================
     24-Node Grammar Master Map (GRAMMAR_MASTER_NODES), Quick Drawer & Coach Picks
     ============================================================================ */
  const GRAMMAR_MAP_STATE_KEY = 'dt_grammar_map_state';

  const GRAMMAR_MASTER_NODES = [
    {
      id: 'G01', level: 1, levelLabel: 'Lv.1 總文法', title: '五大基本骨架與受詞補語',
      examTags: ['基礎核心'], isToeic: false, isIelts: false, vaultTag: '#強調與平行結構',
      formula: 'S + V + O + OC (V-ing / adj. / p.p.)',
      logicZh: '英文一句只能有一個核心動詞。想表達「讓某人／某物保持某種狀態」，直接用 leave / keep / find + 受詞 + 形容詞或分詞當補語，不要連用兩個動詞。',
      wrongEn: 'The noise made me cannot focus.',
      rightEn: 'The noise left me unable to focus.',
      trapNoteZh: '避免中式連用兩個動詞（make me cannot）；leave / keep / find 後常接 adj. 或 V-ing 描述持續狀態。',
      quiz: { q: 'We found the new onboarding manual surprisingly _____.', opts: ['help', 'helpful', 'helpfully', 'helped'], ans: 'helpful', tip: 'find + O + OC（形容詞），描述手冊的狀態用 helpful。' }
    },
    {
      id: 'G02', level: 1, levelLabel: 'Lv.1 總文法', title: '基礎時態與進行式畫面感',
      examTags: ['基礎核心'], isToeic: false, isIelts: false, vaultTag: '#時態與完成式時間軸',
      formula: '常態事實 V / V-s ｜ 當下畫面 be + V-ing',
      logicZh: '現在簡單式表達長期事實與習慣；進行式則把鏡頭拉近到「此刻正在發生的畫面」。但表認知、擁有、感受的狀態動詞不放進行式。',
      wrongEn: 'I am knowing the answer to this question.',
      rightEn: 'I know the answer to this question.',
      trapNoteZh: '狀態動詞（know, belong, understand, consist）極少用進行式；若用進行式往往帶有「暫時性」特殊語氣。',
      quiz: { q: 'This heritage building _____ to the city council since 1985.', opts: ['is belonging', 'belongs', 'has belonged', 'was belong'], ans: 'has belonged', tip: 'belong 為狀態動詞不用進行式，且搭配 since 1985 需用完成式 has belonged。' }
    },
    {
      id: 'G03', level: 1, levelLabel: 'Lv.1 總文法', title: '完成式時間軸 (have/had + p.p.)',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#時態與完成式時間軸',
      formula: 'have/has + p.p.（累積至今） ｜ had + p.p.（過去的過去）',
      logicZh: '現在完成式不是「過去做過」，而是把「過去累積到現在的影響」綁在一起；過去完成式則是替兩個過去動作排出先後順序。',
      wrongEn: 'Remote work became a norm in the past decade.',
      rightEn: 'Remote work has emerged as a norm over the past decade.',
      trapNoteZh: '看到 over the past decade / since + 過去時間點，務必優先用現在完成式而非單純過去式。',
      quiz: { q: 'By the time the CEO arrived, the board _____ the merger terms.', opts: ['already approved', 'had already approved', 'has already approved', 'was approving'], ans: 'had already approved', tip: 'arrived 為過去時間點，在這之前已發生的動作須用過去完成式 had already approved。' }
    },
    {
      id: 'G04', level: 1, levelLabel: 'Lv.1 總文法', title: '主動 vs. 被動語態與焦點轉換',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'S(受影響者) + be + p.p. (by 執行者)',
      logicZh: '英文靠主詞決定資訊焦點：當執行者不重要、顯而易見或想客觀報告結果時，就把受影響的對象推到主詞位置改用被動。',
      wrongEn: 'A power outage was happened during the live stream.',
      rightEn: 'A power outage occurred during the live stream.',
      trapNoteZh: '微盲點：不及物動詞（happen, occur, arrive, consist of, belong to）沒有受詞，絕對不能寫成被動語態！',
      quiz: { q: 'Unexpected server downtime _____ right after the midnight update.', opts: ['was occurred', 'occurred', 'has been occurred', 'occurring'], ans: 'occurred', tip: 'occur 為不及物動詞，沒有被動語態，故選主動 occurred。' }
    },
    {
      id: 'G05', level: 1, levelLabel: 'Lv.1 總文法', title: '基本關係子句 (who / which / that)',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: 'N + who/which/that + 子句 ｜ N, who/which + 補充說明',
      logicZh: '關係子句就像名詞後方的「即時標籤」：沒逗號用來縮小範圍（限定），有逗號則是順便補充背景資訊（非限定，不可用 that）。',
      wrongEn: 'My manager, that works in Tokyo, will visit tomorrow.',
      rightEn: 'My manager, who works in Tokyo, will visit tomorrow.',
      trapNoteZh: '逗號後的非限定關係子句絕對不能用 that，人固定用 who，事物固定用 which。',
      quiz: { q: 'The quarterly audit, _____ took three weeks to complete, revealed no discrepancies.', opts: ['that', 'what', 'which', 'who'], ans: 'which', tip: '逗號後非限定修飾事物 audit，不可用 that 或 what，應選 which。' }
    },
    {
      id: 'G06', level: 1, levelLabel: 'Lv.1 總文法', title: '名詞子句 (that / what / whether)',
      examTags: ['🎯 多益'], isToeic: true, isIelts: false, vaultTag: '#分詞與名詞化精簡',
      formula: 'that + [完整句] ｜ what + [缺主詞或受詞的殘缺句]',
      logicZh: '把整件事包裝成一個大名詞當主詞或受詞。關鍵判斷：that 後面句子結構完整；what 自帶先行詞（= the thing that），後面必缺主詞或受詞。',
      wrongEn: 'That matters most is how quickly we adapt.',
      rightEn: 'What matters most is how quickly we adapt.',
      trapNoteZh: '破題秒判：空格前面沒名詞，後面又缺主詞／受詞（如 ___ matters / ___ he said），直接選 what。',
      quiz: { q: '_____ the client requested during the call has been added to the contract.', opts: ['That', 'What', 'Which', 'Whether'], ans: 'What', tip: 'requested 後面缺少受詞，且句首無先行詞，應選自帶先行詞的 What。' }
    },
    {
      id: 'G07', level: 1, levelLabel: 'Lv.1 總文法', title: '不定詞 (to V) vs. 動名詞 (V-ing)',
      examTags: ['🎯 多益'], isToeic: true, isIelts: false, vaultTag: '#分詞與名詞化精簡',
      formula: 'V + to V（未來目的） ｜ V + V-ing（已發生／抽象經驗）',
      logicZh: 'to V 指向「還沒發生的未來目的或意圖」；V-ing 則像把動作拍成一張靜態照片當名詞用，常搭配避開、考慮、承認等動詞。',
      wrongEn: 'We should avoid to make hasty promises to clients.',
      rightEn: 'We should avoid making hasty promises to clients.',
      trapNoteZh: '多益高頻固定接 V-ing 動詞：avoid, consider, suggest, postpone, admit, appreciate, look forward to。',
      quiz: { q: 'The committee is considering _____ the submission deadline by one week.', opts: ['extend', 'to extend', 'extending', 'extended'], ans: 'extending', tip: 'consider 後方習慣接動名詞 V-ing 作受詞，故選 extending。' }
    },
    {
      id: 'G08', level: 1, levelLabel: 'Lv.1 總文法', title: '情態助動詞與語氣分寸',
      examTags: ['🏆 雅思', '口說必備'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'could / might / would / should + 原形動詞',
      logicZh: '英文的禮貌與說服力不靠敬語，而靠「拉開距離」：用過去式形態的 could / might / would 軟化請求、提出建議或保留推測空間。',
      wrongEn: 'You must send me the file right now.',
      rightEn: 'Could you possibly send over the file when you get a chance?',
      trapNoteZh: '口說與寫作過度使用 must / will 會顯得武斷；改用 could / might / would 能瞬間提升專業度與語氣分寸。',
      quiz: { q: 'Given the tight budget, we _____ want to scale back the initial rollout.', opts: ['must', 'might', 'ought', 'shall'], ans: 'might', tip: '提出委婉、保留彈性的專業建議時，用 might want to 最自然得體。' }
    },
    {
      id: 'G09', level: 2, levelLabel: 'Lv.2 多益專攻', title: '詞性位置秒判（名／動／形／副）',
      examTags: ['🎯 多益必考'], isToeic: true, isIelts: false, vaultTag: '#強調與平行結構',
      formula: '限定詞 + [副詞] + [形容詞] + 名詞 ｜ 連綴動詞 + 形容詞',
      logicZh: '多益 Part 5 最快得分題：先看空格前後 2 個字判斷詞性需求。名詞前放形容詞，動詞或形容詞前放副詞；連綴動詞後接形容詞而非副詞。',
      wrongEn: 'The new workflow remains stably after the update.',
      rightEn: 'The new workflow remains stable after the update.',
      trapNoteZh: '連綴動詞（remain, seem, appear, become, feel）後面直接接形容詞當主詞補語，不可誤選 -ly 副詞；注意複合名詞（如 safety regulations）。',
      quiz: { q: 'Customer retention rates remained _____ high despite the price adjustment.', opts: ['remark', 'remarkable', 'remarkably', 'remarked'], ans: 'remarkably', tip: '空格修飾後方的形容詞 high，修飾形容詞需用副詞 remarkably。' }
    },
    {
      id: 'G10', level: 2, levelLabel: 'Lv.2 多益專攻', title: '長修飾語下的主詞動詞一致',
      examTags: ['🎯 多益高頻'], isToeic: true, isIelts: false, vaultTag: '#強調與平行結構',
      formula: '真主詞 + [介係詞片語 / 關係子句] + 對應單複數動詞',
      logicZh: '長句常在主詞後面塞滿介係詞片語干擾視線。把 of / in / with 開頭的修飾語括號刪掉，就能瞬間鎖定真主詞決定單複數。',
      wrongEn: 'The number of remote applicants have surged this year.',
      rightEn: 'The number of remote applicants has surged this year.',
      trapNoteZh: '微盲點：the number of + 複數名詞接「單數」動詞；a number of + 複數名詞（＝許多）接「複數」動詞；each / every / anyone 恆單數。',
      quiz: { q: 'A growing number of commuters _____ switching to electric scooters.', opts: ['is', 'are', 'has', 'was'], ans: 'are', tip: 'a number of 意為「許多」，主詞為複數 commuters，故動詞選複數 are。' }
    },
    {
      id: 'G11', level: 2, levelLabel: 'Lv.2 多益專攻', title: '介係詞 vs. 連接詞陷阱',
      examTags: ['🎯 多益必考'], isToeic: true, isIelts: false, vaultTag: '#轉折與對比',
      formula: 'Although / While / Because + [S + V] ｜ Despite / During / Because of + [N / V-ing]',
      logicZh: '中文都翻成「雖然／因為／在…期間」，但英文嚴格區分後方接「完整子句（有主詞動詞）」還是「名詞片語」。看懂空格後方有沒有動詞就秒解。',
      wrongEn: 'Despite the budget was cut, the team delivered.',
      rightEn: 'Despite the budget cut, the team delivered.',
      trapNoteZh: '高頻對照組：despite / in spite of vs. although；during vs. while；due to / because of vs. because / since。介係詞語意、誤加介係詞與 to + V-ing 搭配請見微觀地雷 M03。',
      quiz: { q: '_____ several minor delays, the construction wrapped up ahead of schedule.', opts: ['Although', 'Even though', 'Despite', 'Whereas'], ans: 'Despite', tip: '空格後方為名詞片語 several minor delays（無動詞），須選介係詞 Despite。' }
    },
    {
      id: 'G12', level: 2, levelLabel: 'Lv.2 多益專攻', title: '讓步與對比結構 (While / Whereas)',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#轉折與對比',
      formula: 'While / Whereas + 子句 A, 子句 B（絕不加 but）',
      logicZh: '想在同一句內呈現「兩邊張力或反差」，用 While 或 Whereas 放在句首或句中，比單調的 but 更有說服力與寫作層次。',
      wrongEn: 'Although the interface looks sleek, but it crashes often.',
      rightEn: 'While the interface looks sleek, it crashes under heavy load.',
      trapNoteZh: '鐵律：英文一句只能有一個連接詞，嚴禁 Although / While ..., but ... 連用！',
      quiz: { q: 'Eastern branches saw flat sales, _____ western outlets posted a 20% gain.', opts: ['despite', 'whereas', 'however', 'during'], ans: 'whereas', tip: '前後皆為完整子句且中間僅有逗號，須用對比連接詞 whereas（however 無法單獨連接兩子句）。' }
    },
    {
      id: 'G13', level: 2, levelLabel: 'Lv.2 多益專攻', title: '條件句與要求／建議假設語氣',
      examTags: ['🎯 多益必考', '🏆 雅思 7.0+'], isToeic: true, isIelts: true, vaultTag: '#因果與條件假設',
      formula: 'Should you need... ｜ 觸發字(suggest/insist/essential/imperative/requirement) + that S + (not) V原形 / be p.p.',
      logicZh: '商務書信常省略 If 將 should 提前倒裝；另外在要求／建議類動詞、形容詞（essential/vital/imperative/crucial）或名詞（recommendation/requirement）後的 that 子句，動詞必須保持原形，不受主詞單複數或過去式影響。',
      wrongEn: 'HR requires that every intern submits a weekly log; she suggested he doesn\'t rush.',
      rightEn: 'It is imperative that all data be encrypted and that the team not rush launch.',
      trapNoteZh: '微盲點：否定直接用 not + 原形（禁加 doesn\'t/didn\'t）；被動用 (not) + be + p.p.。',
      quiz: { q: '_____ you require any further assistance, please contact our support desk.', opts: ['If', 'Should', 'Were', 'Had'], ans: 'Should', tip: '後方條件句用原形動詞 require 且為真實未來條件，If you should require 省略 if 倒裝為 Should you require。' }
    },
    {
      id: 'G14', level: 2, levelLabel: 'Lv.2 多益專攻', title: '比較級、倍數與程度修飾',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'much / far / significantly + 比較級 ｜ The + 比較級..., the + 比較級...',
      logicZh: '想強調「好得多／快得多」，不能用 very 修飾比較級，必須換成 much / far / considerably / significantly；表達「越…越…」則用雙重比較級對稱。',
      wrongEn: 'This workflow is very faster than the old one.',
      rightEn: 'This workflow is significantly faster than the old one.',
      trapNoteZh: 'very 只能修飾原級形容詞（very fast），修飾比較級（faster）一定要用 much / far / even / significantly。',
      quiz: { q: 'The revised proposal is _____ more cost-effective than our initial draft.', opts: ['very', 'so', 'considerably', 'too'], ans: 'considerably', tip: '修飾比較級 more cost-effective 需用程度副詞 considerably，不可用 very/so/too。' }
    },
    {
      id: 'G15', level: 2, levelLabel: 'Lv.2 多益專攻', title: '分詞形容詞與使役動詞',
      examTags: ['🎯 多益高頻'], isToeic: true, isIelts: false, vaultTag: '#因果與條件假設',
      formula: 'V-ing（令人…） vs. V-ed（感到…） ｜ make/have/get + O + V / p.p.',
      logicZh: 'V-ing 與 V-ed 的本質是「主動發出影響」vs.「被動接受感受」；使役動詞則看受詞與動作的關係：主動執行用原形（get 用 to V），被動被處理用 p.p.。',
      wrongEn: 'I need to get my laptop repair before the trip.',
      rightEn: 'I need to get my laptop repaired before the trip.',
      trapNoteZh: 'laptop 是「被修理」，因此 make / have / get + 物體受詞時，後方一律用過去分詞 p.p.。',
      quiz: { q: 'We should have the legal team _____ the NDA before signing.', opts: ['review', 'to review', 'reviewed', 'reviewing'], ans: 'review', tip: 'the legal team 主動審閱文件，且使役動詞 have + 人 + 原形動詞，故選 review。' }
    },
    {
      id: 'G16', level: 2, levelLabel: 'Lv.2 多益專攻', title: '平行結構與對等連接詞',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'not only A but also B ｜ both A and B ｜ A rather than B（A、B 詞性對稱）',
      logicZh: '對等連接詞就像天平兩端：左邊放名詞、右邊就得放名詞；左邊是 V-ing、右邊也要是 V-ing，對稱齊整句子才有力道。',
      wrongEn: 'The app focuses on speed, security, and to save battery.',
      rightEn: 'The app focuses on speed, security, and battery efficiency.',
      trapNoteZh: '檢查清單：看到 and / or / rather than / not only... but also，立刻回頭核對前後詞性與不定詞/動名詞是否一致。',
      quiz: { q: 'The workshop aims to boost confidence rather than _____ grammar rules.', opts: ['memorize', 'memorizing', 'memorized', 'to memorizing'], ans: 'memorize', tip: 'rather than 連接前後對稱動詞，前方為 to boost（不定詞），後方對稱省略 to 用原形 memorize。' }
    },
    {
      id: 'G17', level: 3, levelLabel: 'Lv.3 雅思高分', title: '動名詞片語當主詞與名詞化',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: '[V-ing + O] + 單數動詞 ｜ 抽象名詞化主詞（如 The proliferation of...）',
      logicZh: '雅思 GRA 7.0+ 關鍵：少用冗長的 If you... 或 People who...，直接把動作打包成 V-ing 主詞或名詞化片語，句子立刻變得緊湊又有學術重量。',
      wrongEn: 'If you haul half your living room on a trip, it is exhausting.',
      rightEn: 'Hauling half your living room on a trip drains your energy.',
      trapNoteZh: '微盲點：動名詞片語當主詞接單數動詞；泛指複數可數名詞（如 commuters）不加 the，不可數抽象名詞（information, traffic）不可加 a/an 或 -s。',
      quiz: { q: '_____ public transit subsidies often encourages commuters to leave cars at home.', opts: ['Expand', 'Expanding', 'Expanded', 'To expanding'], ans: 'Expanding', tip: '句子需要名詞化的主詞片語，用動名詞 Expanding 當主詞接單數動詞 encourages。' }
    },
    {
      id: 'G18', level: 3, levelLabel: 'Lv.3 雅思高分', title: '分詞構句、獨立結構與 with 附帶狀況',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: 'V-ing / p.p., S + V ｜ S1 + V-ing/p.p., S2 + V2 ｜ With + O + V-ing / p.p. / adj. / 介片',
      logicZh: '同主詞省略主詞留下 V-ing/p.p.；若前後主詞不同，保留各自的主詞成為「獨立分詞構句」（Weather permitting / The contract having been signed），或用 With + O + 狀態補充大環境背景。',
      wrongEn: 'With inflation remained high, households cut spending.',
      rightEn: 'With inflation remaining stubbornly high, households cut discretionary spending.',
      trapNoteZh: '句首分詞構句須確保主詞一致避免懸垂分詞；主詞不同時務必補上各自 S1，或改用 With + O + V-ing/p.p.。',
      quiz: { q: '_____ in downtown Taipei, the coworking space attracts freelancers from across Asia.', opts: ['Locating', 'Located', 'To locate', 'Locate'], ans: 'Located', tip: '主詞 the coworking space 與 locate 為被動關係（座落於），故用過去分詞 Located。' }
    },
    {
      id: 'G19', level: 3, levelLabel: 'Lv.3 雅思高分', title: '非真實假設與遺憾語氣',
      examTags: ['🏆 雅思 7.0+', '口說高分'], isToeic: false, isIelts: true, vaultTag: '#因果與條件假設',
      formula: 'If S + had + p.p., S + would have + p.p. ｜ I wish S + had + p.p.',
      logicZh: '用「時態往後退一格」向聽者發出訊號：這不是真實發生過的事，而是腦中的反思、後悔或假想情境。',
      wrongEn: 'I wish I listened to your advice last month.',
      rightEn: "I wish I'd listened to your advice last month.",
      trapNoteZh: '對「過去」的遺憾要用 had + p.p.（I wish I had known / Had I checked earlier...），不能只用過去簡單式。',
      quiz: { q: 'If the team _____ the backup earlier, we wouldn’t have lost the client logs.', opts: ['tested', 'had tested', 'has tested', 'would test'], ans: 'had tested', tip: '與過去事實相反的第三類條件句（結果句為 wouldn\'t have lost），條件子句須用 had tested。' }
    },
    {
      id: 'G20', level: 3, levelLabel: 'Lv.3 雅思高分', title: '學術與職場委婉語氣 (Hedging)',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'tend to / is likely to / arguably / to some extent',
      logicZh: '高分寫作與成熟職場溝通忌諱「絕對化（always / proves that）」。用 Hedging 留出合理餘地，反而顯得論證嚴謹可信。',
      wrongEn: 'Social media definitely destroys everyone’s attention span.',
      rightEn: 'Heavy social media use tends to erode attention spans to some extent.',
      trapNoteZh: '把 always / everyone / definitely 換成 tends to / arguably / is likely to / in many cases，立馬符合雅思論說文語域。',
      quiz: { q: 'Urban greenery _____ improve mental well-being, though results vary by neighborhood.', opts: ['must always', 'tends to', 'forces to', 'never fails to'], ans: 'tends to', tip: '後方有 though results vary 保留彈性，前方用 tends to 表「往往傾向於…」最精準。' }
    },
    {
      id: 'G21', level: 3, levelLabel: 'Lv.3 雅思高分', title: '強調句與修辭焦點',
      examTags: ['🏆 雅思 7.0+'], isToeic: false, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'It is [焦點] that... ｜ What [主詞做的事] is... ｜ the very + N',
      logicZh: '把真正想打臉、反駁或強調的核心資訊放進 It is ... that 或 What ... is 框架裡，就像打上一盞聚光燈，製造強烈說服力。',
      wrongEn: 'Lack of trust caused the deal to collapse, not price.',
      rightEn: 'It was a lack of trust, rather than price, that sank the deal.',
      trapNoteZh: 'It is / was + 被強調部分 + that ...：即使強調時間或地點，連接詞仍常用 that（而非 when/where）。',
      quiz: { q: 'What most first-time founders underestimate _____ the cost of customer acquisition.', opts: ['are', 'is', 'were', 'being'], ans: 'is', tip: 'What 引導的名詞子句當主詞時，視為單數概念，動詞用 is。' }
    },
    {
      id: 'G22', level: 3, levelLabel: 'Lv.3 雅思高分', title: '否定副詞與強調倒裝',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#強調與平行結構',
      formula: 'Not only / Rarely / Seldom / Under no circumstances + 助動詞 + S + V',
      logicZh: '把否定或極端頻率副詞搬到句首，後面立刻像問句一樣把助動詞（do/did/have/should）提到主詞前，在寫作中適度使用 1 句即可拉高句型多樣性。',
      wrongEn: 'Rarely we see such a decisive shift in consumer habits.',
      rightEn: 'Rarely do we see such a decisive shift in consumer habits.',
      trapNoteZh: '注意時態與助動詞一致：一般動詞現在式要補 do/does，過去式補 did，後方動詞必須還原成原形。',
      quiz: { q: 'Under no circumstances _____ confidential client data be shared externally.', opts: ['should', 'must to', 'does', 'are'], ans: 'should', tip: '否定片語 Under no circumstances 置句首須倒裝，搭配被動原形 be shared 選情態助動詞 should。' }
    },
    {
      id: 'G23', level: 3, levelLabel: 'Lv.3 雅思高分', title: '進階關係詞與長句銜接',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#轉折與對比',
      formula: 'whereby / in which ｜ 數量詞 + of which / of whom',
      logicZh: '用「介係詞 + 關代」或「數量詞 + of which/whom」把兩個相關句子優雅縫合，徹底根除中式英文最常犯的「逗號直接連兩句（Comma Splice）」。',
      wrongEn: 'The city built 12 parks, most of them are near schools.',
      rightEn: 'The city built 12 parks, most of which are near schools.',
      trapNoteZh: '微盲點：逗號後面若直接寫 most of them are... 會造成兩句相撞；把 them 換成關代 which（人用 whom）才合法。',
      quiz: { q: 'The company runs a mentorship program, _____ new hires shadow senior leads.', opts: ['whereby', 'which', 'that', 'whom'], ans: 'whereby', tip: '表「藉此機制／系統…」連接完整子句說明制度運作方式，選關係副詞 whereby（= by which）。' }
    },
    {
      id: 'G24', level: 3, levelLabel: 'Lv.3 雅思口說', title: '口語自然省略與話語標記',
      examTags: ['🏆 雅思口說', '母語語感'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'Not that I mind... / Mind you, ... / Come to think of it, ...',
      logicZh: '真實母語對話不會每句都主詞動詞齊全。善用話語標記（Discourse Markers）與自然省略轉折，能讓口說流暢度與互動感瞬間逼近母語者。',
      wrongEn: 'Although I do not care about it, I still want to say that...',
      rightEn: 'Not that I mind, mind you—come to think of it, we should double-check.',
      trapNoteZh: '口說流暢關鍵在於「邊想邊銜接」：用 Come to think of it（話說回來）、Mind you（不過話說回來）爭取思考時間而不冷場。',
      quiz: { q: 'The café was pricey. _____, the espresso was worth every cent.', opts: ['Mind you', 'Whereby', 'Despite', 'In order that'], ans: 'Mind you', tip: '口語中用來補充「不過說真的／話雖如此」的轉折話語標記，選 Mind you 最道地。' }
    },
    {
      id: 'G25', level: 2, levelLabel: 'Lv.2 多益專攻', title: '間接引語與時態一致',
      examTags: ['🎯 多益', '🏆 雅思'], isToeic: true, isIelts: true, vaultTag: '#時態與完成式時間軸',
      formula: 'S + stated/argued (過去式) + that + 從屬子句時態往過去退一格（真理／現況／現在式引述例外）',
      logicZh: '轉述他人說法時，若主要動詞為過去式（said/stated/found），子句原則上須退一格（V→V-ed、V-ed/have p.p.→had p.p.、will→would）。但遇到普遍真理、至今成立的現況、或主要動詞用現在式／完成式引述研究時，不需退格。',
      wrongEn: 'The CEO stated that the firm achieved record growth and will expand next year.',
      rightEn: 'The CEO stated that the firm had achieved record growth and would expand into Europe.',
      trapNoteZh: '三大不退格例外：1) 客觀真理（chronic stress impairs memory）；2) 至今現況（works in Taipei）；3) 現在式引述研究（Recent findings suggest...）。',
      quiz: { q: 'The study confirmed that chronic stress _____ memory retention over time.', opts: ['impaired', 'impairs', 'had impaired', 'would impair'], ans: 'impairs', tip: '客觀科學事實屬於不需退格例外，維持現在簡單式 impairs。' }
    },
    {
      id: 'G26', level: 3, levelLabel: 'Lv.3 雅思高分', title: '同位語與同位語子句',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#分詞與名詞化精簡',
      formula: 'N, 同位語名詞片語, + V ｜ 抽象名詞(fact/belief/notion/concern/evidence) + that + 完整子句',
      logicZh: '同位語直接把補充名詞放在旁側省去 who/which is，拉高資訊密度；同位語子句用 that 連接主詞動詞齊全的完整句子來解釋抽象名詞內容。',
      wrongEn: 'There is mounting evidence which early intervention improves outcomes.',
      rightEn: 'There is mounting evidence that early intervention significantly improves outcomes.',
      trapNoteZh: '鐵律：抽象名詞後的同位語子句連接詞必須用 that，不可改用 which，且後方必須是完整句子。',
      quiz: { q: 'The belief _____ remote work always lowers output has been challenged by recent data.', opts: ['which', 'that', 'what', 'whose'], ans: 'that', tip: 'belief 後接完整子句 remote work always lowers output，為同位語子句，必選 that。' }
    },
    {
      id: 'G27', level: 3, levelLabel: 'Lv.3 雅思高分', title: '插入語與語氣限定',
      examTags: ['🏆 雅思 7.5+'], isToeic: false, isIelts: true, vaultTag: '#語氣與情態分寸',
      formula: 'S, while well-intentioned / to a large extent / if not impossible, + V',
      logicZh: '把讓步、程度評論或語氣遞進安插在主詞與動詞之間，能精準控制論點分寸並展現成熟議論文節奏。',
      wrongEn: 'This policy although well-intentioned it fails to solve the root cause.',
      rightEn: 'This policy, while well-intentioned, fails to address the structural root cause.',
      trapNoteZh: '插入語前後以成對逗號隔離，不可在插入語後方多補重複代名詞（it）；看懂主句時可先跳過插入語抓真主詞＋真動詞。',
      quiz: { q: 'AI tools, _____ a large extent, augment rather than replace human judgment.', opts: ['in', 'to', 'on', 'at'], ans: 'to', tip: '固定插入程度片語為 to a large extent（在很大程度上）。' }
    }
  ];

  const MICRO_TRAP_NODES = [
    {
      id: 'M01',
      track: 'micro',
      title: '冠詞與名詞可數性',
      badge: '防扣分 M01',
      formula: 'a/an（首次泛指單數）｜ the（已知／後有明確限定）｜ 零冠詞（複數／不可數泛指）',
      traps: [
        '超高頻不可數（禁加 a/an 或 -s）：equipment, information, advice, feedback, research, evidence, progress, furniture, luggage, homework, software',
        '集合名詞 staff 搭複數動詞（The staff are...），不加 -s；單一員工用 a staff member',
        '同字不同意：experience（經驗／一次經歷）、paper（紙張／論文）、work（工作／作品）',
        '數量詞：a number of + 複數動詞 vs. the number of + 單數動詞；few/little（幾乎沒有）vs. a few/a little（有一些）'
      ]
    },
    {
      id: 'M02',
      track: 'micro',
      title: '代名詞指代與一致性',
      badge: '防扣分 M02',
      formula: 'This + 抽象摘要名詞 ｜ one/ones（泛指可數）vs. that/those（特指 + 介片）',
      traps: [
        '避免孤立 This / It 回指整句複雜概念，改用 This widening gap / This trend 鎖定焦點',
        '比較句替代：泛指可數用 one/ones；特指名詞（常接 of / in）單數或不可數用 that，複數用 those',
        '四分法：another（無範圍再一個）、the other（兩者中另一個）、others（無範圍其他一些）、the others（限定範圍剩下全部）'
      ]
    },
    {
      id: 'M03',
      track: 'micro',
      title: '介係詞語意與固定搭配',
      badge: '防扣分 M03',
      formula: 'by（截止點完成）vs. until（持續到）｜ in（多久後）vs. within（範圍內）｜ to + V-ing',
      traps: [
        '及物動詞直接接受詞，禁多加介係詞：discuss (about)、emphasize (on)、approach (to)、reach (to)、address (to)、marry (with)',
        '因果方向勿顛倒：result in（導致結果）vs. result from（起因於）',
        '介係詞 to 後接 V-ing / N：be dedicated to、contribute to、object to、be accustomed to、lead to、look forward to',
        '職場學術高頻：comply with、attribute A to B、cope with、differ from'
      ]
    }
  ];

  const ALL_GRAMMAR_NODES = [...GRAMMAR_MASTER_NODES, ...MICRO_TRAP_NODES];
  const ALL_GRAMMAR_ID_SET = new Set(ALL_GRAMMAR_NODES.map(n => n.id));

  function getGrammarNodeById(nodeId) {
    const id = String(nodeId || '').trim().toUpperCase();
    return ALL_GRAMMAR_NODES.find(n => n.id === id) || null;
  }

  function isValidGrammarId(nodeId) {
    const id = String(nodeId || '').trim().toUpperCase();
    return ALL_GRAMMAR_ID_SET.has(id);
  }

  function getGrammarNode(nodeId) {
    return getGrammarNodeById(nodeId);
  }

  function normalizeGrammarIds(rawIds) {
    if (!Array.isArray(rawIds)) return [];
    const seen = new Set();
    const out = [];
    rawIds.forEach(raw => {
      const id = String(raw || '').trim().toUpperCase();
      if (isValidGrammarId(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    return out;
  }

  const LEGACY_TAG_TO_NODE_ID = {
    '#詞性與語態': 'G04',
    '#時態與假設': 'G03',
    '#假設與虛擬': 'G19',
    '#連接詞與子句': 'G05',
    '#關係子句與修飾': 'G06',
    '#轉折與對比': 'G12',
    '#分詞構句': 'G18',
    '#分詞與精簡句': 'G18',
    '#名詞化與抽象主詞': 'G21',
    '#倒裝與強調': 'G22',
    '#主詞動詞一致': 'G10',
    '#介係詞搭配': 'M03',
    '#Chinglish矯正': 'G01'
  };

  function resolveGrammarIdFromTagOrText(tagOrId, sampleText = '') {
    const raw = String(tagOrId || '').trim();
    const up = raw.toUpperCase();
    if (isValidGrammarId(up)) return up;
    const embedded = up.match(/\b(G(?:0[1-9]|1[0-9]|2[0-7])|M0[1-3])\b/);
    if (embedded && isValidGrammarId(embedded[1])) return embedded[1];
    const combined = `${raw} ${sampleText}`.toLowerCase();
    if (/\b(despite|in spite of|although|even though|because of)\b|介係詞 vs/.test(combined)) return 'G11';
    if (/\b(while|whereas)\b|讓步|對比/.test(combined)) return 'G12';
    if (/\b(not only|seldom|rarely|hardly|never|under no circumstances)\b|倒裝/.test(combined)) return 'G22';
    if (/\b(would have|could have|should have|had known|if .* had)\b|非真實假設/.test(combined)) return 'G19';
    if (/冠詞|可數|不可數|\b(informations|advices|equipments|furnitures)\b/.test(combined)) return 'M01';
    if (/代名詞|\b(those of|that of)\b/.test(combined)) return 'M02';
    if (/介係詞|contribute to|look forward to|\b(discuss about|marry with|face with)\b/.test(combined)) return 'M03';
    if (/分詞構句|\bwith\b.*附帶/.test(combined)) return 'G18';
    if (/使役|分詞形容詞|\b(bored|boring|tired|tiring|exposed|exposing)\b/.test(combined)) return 'G15';
    if (/被動/.test(combined)) return 'G04';
    if (/主詞動詞一致|單複數/.test(combined)) return 'G10';
    if (LEGACY_TAG_TO_NODE_ID[raw]) return LEGACY_TAG_TO_NODE_ID[raw];
    for (const [k, v] of Object.entries(LEGACY_TAG_TO_NODE_ID)) {
      if (raw.includes(k.slice(1))) return v;
    }
    return null;
  }

  function getGrammarMapState() {
    try {
      const raw = localStorage.getItem(GRAMMAR_MAP_STATE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveGrammarMapState(mapObj) {
    try {
      localStorage.setItem(GRAMMAR_MAP_STATE_KEY, JSON.stringify(mapObj || {}));
    } catch (e) {}
  }

  function getGrammarNodeState(nodeId) {
    const map = getGrammarMapState();
    const rec = map[nodeId];
    return {
      status: rec && ['unseen', 'concept', 'input', 'output'].includes(rec.status) ? rec.status : 'unseen',
      inputCount: Number(rec?.inputCount) || 0,
      outputCount: Number(rec?.outputCount) || 0,
      blindspot: Boolean(rec?.blindspot),
      lastPracticed: Number(rec?.lastPracticed) || 0
    };
  }

  function markGrammarNodeConcept(nodeId) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    if (cur.status === 'unseen') cur.status = 'concept';
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function recordGrammarNodeInput(nodeId, delta = 1) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    cur.inputCount = Math.max(0, cur.inputCount + delta);
    if (cur.status === 'unseen' || cur.status === 'concept') cur.status = 'input';
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function recordGrammarNodeOutput(nodeId, delta = 1) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    cur.outputCount = Math.max(0, cur.outputCount + delta);
    cur.status = 'output';
    cur.blindspot = false;
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function setGrammarNodeBlindspot(nodeId, isBlindspot) {
    if (!getGrammarNode(nodeId)) return null;
    const map = getGrammarMapState();
    const cur = getGrammarNodeState(nodeId);
    cur.blindspot = Boolean(isBlindspot);
    if (cur.status === 'unseen') cur.status = 'concept';
    cur.lastPracticed = Date.now();
    map[nodeId] = cur;
    saveGrammarMapState(map);
    return cur;
  }

  function getGrammarMapSummary() {
    const counts = { total: GRAMMAR_MASTER_NODES.length, output: 0, input: 0, concept: 0, unseen: 0, blindspot: 0 };
    GRAMMAR_MASTER_NODES.forEach(n => {
      const st = getGrammarNodeState(n.id);
      counts[st.status] = (counts[st.status] || 0) + 1;
      if (st.blindspot) counts.blindspot += 1;
    });
    return counts;
  }

  function getActiveGrammarMission() {
    const s = getState();
    return s.activeGrammarMission && s.activeGrammarMission.nodeId ? s.activeGrammarMission : null;
  }

  function setActiveGrammarMission(mission) {
    const s = getState();
    if (!mission || !mission.nodeId) {
      s.activeGrammarMission = null;
    } else {
      const node = getGrammarNode(mission.nodeId);
      s.activeGrammarMission = {
        nodeId: node ? node.id : mission.nodeId,
        title: mission.title || node?.title || '',
        formula: mission.formula || node?.formula || '',
        targetModule: mission.targetModule || ''
      };
    }
    saveState();
    return s.activeGrammarMission;
  }

  function clearActiveGrammarMission() {
    const s = getState();
    if (!s.activeGrammarMission) return;
    s.activeGrammarMission = null;
    saveState();
  }

  function renderGrammarMissionBar(clearFnExpr = 'DTCore.clearActiveGrammarMission()') {
    const m = getActiveGrammarMission();
    if (!m) return '';
    return `
      <div class="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs"
           style="background:rgba(139,92,246,0.12);border:1px solid rgba(139,92,246,0.34);">
        <div class="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="font-semibold" style="color:var(--accent-hover);">🎯 本次特訓目標：[${escapeHtml(m.nodeId)} ${escapeHtml(m.title)}]</span>
          <span class="font-en text-[11px] truncate" style="color:var(--fg-soft);">${escapeHtml(m.formula)}</span>
          <span class="text-[11px]" style="color:var(--muted);">｜ 完成復盤或造句即可推進地圖熟練度</span>
        </div>
        <button type="button" onclick="${clearFnExpr}" class="btn-press shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium"
                style="background:var(--elevated);color:var(--muted);border:1px solid var(--border);">× 結束特訓</button>
      </div>
    `;
  }

  function renderGrammarNodeBadges(rawIds, opts = {}) {
    const ids = normalizeGrammarIds(rawIds);
    if (!ids.length) return '';
    const mapState = getGrammarMapState();
    return `<div class="flex flex-wrap items-center gap-1.5 ${opts.className || ''}">` + ids.map(id => {
      const node = getGrammarNode(id);
      if (!node) return '';
      const st = mapState[id] || { status: 'unseen', blindspot: false };
      const examTag = Array.isArray(node.examTags) ? (node.examTags[0] || '') : (node.badge || '');
      const isBlind = Boolean(st.blindspot);
      const pillStyle = isBlind
        ? 'background:rgba(248,113,113,0.14);color:var(--error);border:1px solid rgba(248,113,113,0.35);'
        : 'background:rgba(139,92,246,0.12);color:var(--accent-hover);border:1px solid rgba(139,92,246,0.28);';
      return `<button type="button" onclick="DTCore.openGrammarQuickDrawer('${escapeAttr(id)}')" class="btn-press inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold" style="${pillStyle}" title="點擊開啟快速文法復習">${isBlind ? '🔥 ' : ''}${escapeHtml(id)} ${escapeHtml(node.title)}${examTag ? ` · ${escapeHtml(examTag)}` : ''}</button>`;
    }).join('') + `</div>`;
  }

  function closeGrammarQuickDrawer() {
    const el = document.getElementById('dt-grammar-quick-drawer');
    if (el) el.remove();
  }

  function openGrammarQuickDrawer(nodeId) {
    const node = getGrammarNode(nodeId);
    if (!node) return;
    const isMicro = node.track === 'micro' || !Array.isArray(node.examTags);
    if (!isMicro) markGrammarNodeConcept(node.id);
    const st = getGrammarNodeState(node.id);
    const statusLabels = {
      unseen: { text: '未解鎖', pct: 10, color: 'var(--muted)' },
      concept: { text: '概念理解', pct: 35, color: 'var(--info)' },
      input: { text: `實戰輸入 (${st.inputCount}次)`, pct: 70, color: 'var(--warning)' },
      output: { text: `輸出內化 (${st.outputCount}次)`, pct: 100, color: 'var(--success)' }
    };
    const meta = statusLabels[st.status] || statusLabels.concept;
    const tags = Array.isArray(node.examTags) ? node.examTags : (node.badge ? [node.badge] : []);
    const levelText = node.levelLabel || '微觀防扣分';
    const bodyBlocks = isMicro
      ? `
          <div class="rounded-xl p-3.5 space-y-2 text-xs leading-relaxed" style="background:var(--bg);border:1px solid var(--border);">
            <div class="font-semibold" style="color:var(--accent-hover);">🛡️ 核心規則公式</div>
            <div class="font-en text-[12px] font-semibold" style="color:var(--fg);">${escapeHtml(node.formula || '')}</div>
          </div>
          <div class="rounded-xl p-3.5 space-y-2 text-xs leading-relaxed" style="background:var(--bg);border:1px solid var(--border);">
            <div class="font-semibold" style="color:var(--warning);">⚠️ 高頻扣分地雷清單</div>
            <ul class="space-y-1.5 list-disc pl-4 font-zh" style="color:var(--fg-soft);">
              ${(Array.isArray(node.traps) ? node.traps : []).map(t => `<li>${escapeHtml(t)}</li>`).join('')}
            </ul>
          </div>`
      : `
          <div class="rounded-xl p-3 space-y-1.5" style="background:var(--elevated);border:1px solid var(--border);">
            <div class="flex items-center justify-between text-[11px]">
              <span style="color:var(--muted);">4 階熟練度</span>
              <span class="font-semibold" style="color:${meta.color};">${meta.text}</span>
            </div>
            <div class="h-1.5 rounded-full overflow-hidden" style="background:rgba(255,255,255,0.08);">
              <div class="h-full rounded-full transition-all" style="width:${meta.pct}%;background:${meta.color};"></div>
            </div>
          </div>
          <div class="rounded-xl p-3.5 space-y-2 text-xs leading-relaxed" style="background:var(--bg);border:1px solid var(--border);">
            <div class="font-semibold" style="color:var(--accent-hover);">💡 核心母語邏輯</div>
            <div class="font-zh" style="color:var(--fg-soft);">${escapeHtml(node.logicZh || '')}</div>
            <div class="pt-1 font-en text-[12px] font-semibold" style="color:var(--fg);">${escapeHtml(node.formula || '')}</div>
          </div>
          <div class="rounded-xl p-3.5 space-y-2 text-xs" style="background:var(--bg);border:1px solid var(--border);">
            <div class="font-en" style="color:var(--error);">❌ ${escapeHtml(node.wrongEn || '')}</div>
            <div class="font-en font-medium" style="color:var(--success);">✅ ${escapeHtml(node.rightEn || '')}</div>
            <div class="pt-1 font-zh text-[11.5px] leading-relaxed" style="color:var(--warning);">🛡️ ${escapeHtml(node.trapNoteZh || '')}</div>
          </div>`;

    closeGrammarQuickDrawer();
    const wrap = document.createElement('div');
    wrap.id = 'dt-grammar-quick-drawer';
    wrap.className = 'fixed inset-0 z-50 flex justify-end';
    wrap.style.background = 'rgba(0,0,0,0.58)';
    wrap.onclick = (e) => { if (e.target === wrap) closeGrammarQuickDrawer(); };
    wrap.innerHTML = `
      <aside class="w-full max-w-md h-full overflow-y-auto p-5 space-y-4 flex flex-col justify-between"
             style="background:var(--card);border-left:1px solid var(--border);box-shadow:-12px 0 36px rgba(0,0,0,0.45);">
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex flex-wrap items-center gap-1.5 text-[11px] mb-1">
                <span class="px-2 py-0.5 rounded-full font-bold" style="background:var(--accent-soft);color:var(--accent-hover);">${escapeHtml(node.id)} · ${escapeHtml(levelText)}</span>
                ${tags.map(t => `<span class="px-2 py-0.5 rounded-full" style="background:var(--elevated);color:var(--fg-soft);">${escapeHtml(t)}</span>`).join('')}
                ${st.blindspot ? `<span class="px-2 py-0.5 rounded-full font-semibold" style="background:rgba(248,113,113,0.16);color:var(--error);">🔥 實戰盲區</span>` : ''}
              </div>
              <h3 class="text-base font-bold font-zh" style="color:var(--fg);">${escapeHtml(node.title)}</h3>
            </div>
            <button type="button" onclick="DTCore.closeGrammarQuickDrawer()" class="btn-press w-8 h-8 rounded-xl text-sm shrink-0" style="background:var(--elevated);color:var(--muted);">✕</button>
          </div>
          ${bodyBlocks}
        </div>

        <div class="pt-3 border-t flex items-center justify-between gap-2" style="border-color:var(--border);">
          <button type="button" onclick="DTCore.closeGrammarQuickDrawer()" class="btn-press px-3 py-2 rounded-xl text-xs font-medium" style="background:var(--elevated);color:var(--muted);">繼續目前學習</button>
          <button type="button" onclick="DTCore.closeGrammarQuickDrawer();window.DTGrammar?.open('map','${escapeAttr(node.id)}')" class="btn-press px-4 py-2 rounded-xl text-xs font-semibold text-white" style="background:var(--accent);">進入完整文法實驗室 →</button>
        </div>
      </aside>
    `;
    document.body.appendChild(wrap);
  }

  /* ---- Coach Picks Box (3-layer filter + map weighting + Regional Slang Split + Atomic Triage) ---- */
  const COACH_PICK_BLACKLIST = new Set([
    'the very', 'such as', 'however', 'therefore', 'moreover', 'in addition',
    'for example', 'for instance', 'a lot of', 'lots of', 'kind of', 'sort of',
    'because of', 'in fact', 'of course', 'as well', 'and so on'
  ]);

  const _coachPicksRegistry = {};

  function _normalizePickTarget(pick) {
    const t = String(pick?.target_vault || '').toLowerCase().trim();
    if (t === 'word' || t === 'idiom' || t === 'grammar') return t;
    const badge = String(pick?.reason_badge || '');
    if (badge.includes('句型') || badge.includes('文法') || pick?.grammar_node_id || pick?.formula) return 'grammar';
    if (badge.includes('搭配') || badge.includes('口頭禪') || badge.includes('慣用')) return 'idiom';
    return 'word';
  }

  function _filterAndWeightCoachPicks(rawPicks) {
    if (!Array.isArray(rawPicks) || !rawPicks.length) return [];
    const s = getState();
    const existingWords = new Set((s.words || []).filter(w => w.type !== 'sentence_fix').map(w => normalizeKey(w.word)));
    const mapState = getGrammarMapState();
    const seenKeys = new Set();
    const processed = [];

    rawPicks.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const expr = String(raw.expr || raw.word || raw.phrase || raw.formula || '').trim();
      const nk = normalizeKey(expr);
      if (!nk || COACH_PICK_BLACKLIST.has(nk) || window.DTData?.A1_A2_BLOCKLIST?.has(nk)) return;
      if (seenKeys.has(nk)) return;

      const target = _normalizePickTarget(raw);
      if (target === 'word' && existingWords.has(nk)) return;
      if (target === 'idiom' && hasIdiomVaultItem(expr)) return;
      if (target === 'grammar' && hasGrammarVaultItem(raw.original_sentence || expr, raw.formula || expr)) return;

      seenKeys.add(nk);
      const nodeIdRaw = String(raw.grammar_node_id || '').trim().toUpperCase();
      const nodeId = isValidGrammarId(nodeIdRaw) ? nodeIdRaw : '';
      const nodeSt = nodeId ? (mapState[nodeId] || { status: 'unseen', blindspot: false }) : null;

      let priority = 2;
      let mapBadge = '';
      if (target === 'grammar' && nodeId) {
        if (nodeSt?.blindspot) {
          priority = 0;
          mapBadge = `🔥 補齊盲區 ${nodeId}`;
        } else if (!nodeSt || nodeSt.status === 'unseen') {
          priority = 1;
          mapBadge = `🆕 解鎖 ${nodeId}`;
        }
      }

      const isRegionalSlang = Boolean(raw.is_regional_slang);
      const isBlocker = Boolean(raw.is_blocker) || (Array.isArray(raw.roles) && raw.roles.includes('blocker'));
      const regionBadge = String(raw.region_badge || '').trim();

      processed.push({
        _idx: idx,
        target,
        expr,
        formula: String(raw.formula || (target === 'grammar' ? expr : '')).trim(),
        zh: String(raw.zh || raw.zh_def || raw.meaning_zh || '').trim(),
        casual_alt: String(raw.casual_alt || raw.register_contrast || '').trim(),
        reason_badge: String(raw.reason_badge || (target === 'word' ? '✨ 替換平庸詞' : target === 'idiom' ? '💬 母語口頭禪' : '📐 句型升級公式')).trim(),
        tag: String(raw.tag || '').trim(),
        grammar_node_id: nodeId,
        example_en: String(raw.example_en || raw.original_sentence || '').trim(),
        why_used_zh: String(raw.why_used_zh || raw.tip || '').trim(),
        anti_literal_tip_zh: String(raw.anti_literal_tip_zh || '').trim(),
        isRegionalSlang,
        isBlocker,
        regionBadge,
        mapBadge,
        priority,
        selected: false
      });
    });

    processed.sort((a, b) => a.priority - b.priority);
    return processed.slice(0, 8);
  }

  function renderCoachPicksBox(rawPicks, context = {}) {
    const boxId = String(context.boxId || ('cp_' + Math.random().toString(36).slice(2, 8)));
    const items = _filterAndWeightCoachPicks(rawPicks);
    if (!items.length) return '';

    _coachPicksRegistry[boxId] = {
      items,
      sourceLabel: String(context.sourceLabel || '實戰').trim(),
      doneSummary: null,
      scrubbed: false
    };

    if (getApiKey() && items.length >= 3) {
      setTimeout(() => scrubCoachPicksInBackground(boxId), 40);
    }

    return `<div id="coach-picks-${escapeAttr(boxId)}" class="rounded-2xl p-4 space-y-3" style="background:var(--elevated);border:1px solid var(--border);">${_buildCoachPicksInnerHtml(boxId)}</div>`;
  }

  const DAILY_COLLECT_SOFT_CAP = 8;

  function _getTodayCollectedWordCount() {
    try {
      const today = getTodayStr();
      const words = Array.isArray(getState()?.words) ? getState().words : [];
      return words.filter(w => {
        if (!w || w.type === 'sentence_fix') return false;
        if (w.addedDate !== today) return false;
        const srcs = Array.isArray(w.sources) ? w.sources : [];
        return !srcs.includes('vocab_daily');
      }).length;
    } catch {
      return 0;
    }
  }

  function _buildCoachPicksInnerHtml(boxId) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry) return '';
    if (entry.doneSummary) {
      return `
        <div class="flex items-center justify-between gap-2 text-xs font-medium" style="color:var(--success);">
          <span>${escapeHtml(entry.doneSummary)}</span>
        </div>
      `;
    }
    const items = entry.items;
    const selectedCount = items.filter(x => x.selected).length;
    const todayCount = _getTodayCollectedWordCount();
    const isAtSoftCap = todayCount >= DAILY_COLLECT_SOFT_CAP;
    const capBadgeStyle = isAtSoftCap
      ? 'background:rgba(251,191,36,0.14);color:var(--warning);border:1px solid rgba(251,191,36,0.35);'
      : 'background:rgba(139,92,246,0.12);color:var(--fg-soft);border:1px solid rgba(139,92,246,0.28);';
    const capBadgeText = isAtSoftCap
      ? `今日已收 ${todayCount}/${DAILY_COLLECT_SOFT_CAP}（其餘先看懂就好）`
      : `今日已收 ${todayCount}/${DAILY_COLLECT_SOFT_CAP} 個`;
    const groups = [
      { key: 'word', label: '單字片語' },
      { key: 'idiom', label: '口語語塊' },
      { key: 'grammar', label: '文法句型' }
    ];

    const groupsHtml = groups.map(g => {
      const list = items.filter(x => x.target === g.key);
      if (!list.length) return '';
      return `
        <div class="space-y-1.5">
          <div class="text-[11px] font-semibold" style="color:var(--muted);">${g.label}</div>
          <div class="flex flex-wrap gap-1.5">
            ${list.map(it => {
              const active = it.selected;
              const style = active
                ? 'background:rgba(139,92,246,0.16);border:1px solid rgba(139,92,246,0.45);color:var(--fg);'
                : 'background:var(--card);border:1px solid var(--border);color:var(--muted);opacity:0.82;';
              const modeBadge = it.isRegionalSlang
                ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(251,191,36,0.12);color:var(--warning);">👂 聽懂辨識</span>`
                : (it.isBlocker
                    ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(148,163,184,0.14);color:var(--muted);">👁️ 只認不背</span>`
                    : `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(255,255,255,0.06);color:var(--muted);">🎯 ${escapeHtml(it.reason_badge)}</span>`);
              return `
                <button type="button" onclick="DTCore.toggleCoachPick('${escapeAttr(boxId)}', ${it._idx})"
                        class="btn-press text-left px-2.5 py-1.5 rounded-xl text-[11.5px] flex flex-wrap items-center gap-1.5 transition-all" style="${style}">
                  <span style="color:${active ? 'var(--accent-hover)' : 'var(--muted)'};">${active ? '✓' : '☐'}</span>
                  <span class="font-en font-semibold">${escapeHtml(it.expr)}</span>
                  ${it.zh ? `<span class="font-zh text-[11px]" style="color:var(--fg-soft);">· ${escapeHtml(it.zh)}</span>` : ''}
                  ${it.regionBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full" style="background:rgba(255,255,255,0.06);color:var(--fg-soft);">${escapeHtml(it.regionBadge)}</span>` : ''}
                  ${modeBadge}
                  ${it.mapBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full font-semibold" style="background:rgba(248,113,113,0.16);color:var(--warning);">${escapeHtml(it.mapBadge)}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="text-xs font-bold" style="color:var(--fg);">⚡ 今日推薦收藏 <span class="font-normal text-[11px]" style="color:var(--muted);">（預設不自動入庫；建議挑 5–8 個想講的語塊，其餘只認不背）</span></div>
        <span class="text-[10.5px] px-2 py-0.5 rounded-full font-medium" style="${capBadgeStyle}">${escapeHtml(capBadgeText)}</span>
      </div>
      <div class="space-y-2.5">${groupsHtml}</div>
      <div class="pt-1 flex justify-end">
        <button type="button" onclick="DTCore.collectCoachPicks('${escapeAttr(boxId)}')" ${selectedCount === 0 ? 'disabled' : ''}
                class="btn-press px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all ${selectedCount === 0 ? 'opacity-40 cursor-not-allowed' : ''}"
                style="background:var(--accent);">⚡ 收藏已選（${selectedCount} 項）</button>
      </div>
    `;
  }

  function toggleCoachPick(boxId, itemIdx) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry || entry.doneSummary) return;
    const item = entry.items.find(x => x._idx === itemIdx);
    if (!item) return;
    item.selected = !item.selected;
    item._interacted = true;
    const el = document.getElementById(`coach-picks-${boxId}`);
    if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
  }

  function collectCoachPicks(boxId) {
    const entry = _coachPicksRegistry[boxId];
    if (!entry || entry.doneSummary) return;
    const chosen = entry.items.filter(x => x.selected);
    if (!chosen.length) return;

    const wordCandidates = [];
    let idiomCount = 0;
    let grammarCount = 0;
    const advancedNodes = [];

    const lbl = String(entry.sourceLabel || '');
    const pickSource = lbl.includes('精聽') ? 'listening' : (lbl.includes('微短劇') ? 'drama' : 'reading');

    chosen.forEach(it => {
      if (it.target === 'word') {
        wordCandidates.push({
          word: it.expr,
          zhDef: it.zh || '高階實戰詞彙',
          collocation: it.casual_alt || it.expr,
          exampleEn: it.example_en || '',
          context_sentence: it.example_en || '',
          source: pickSource,
          level: 'B2',
          track: getState().dayMode === 'toeic' ? 'TOEIC' : 'IELTS'
        });
      } else if (it.target === 'idiom') {
        const res = addIdiomVaultItem({
          word: it.expr,
          zh_def: it.zh,
          register_contrast: it.casual_alt,
          tag: it.tag,
          anti_literal_tip_zh: it.anti_literal_tip_zh,
          portable_examples: it.example_en ? [{ en: it.example_en, zh: it.zh }] : [],
          source: entry.sourceLabel
        });
        if (res.added) idiomCount += 1;
      } else if (it.target === 'grammar') {
        const res = addGrammarVaultItem({
          tag: it.tag,
          grammar_node_id: it.grammar_node_id,
          formula: it.formula || it.expr,
          original_sentence: it.example_en || it.expr,
          why_used_zh: it.why_used_zh || it.zh,
          anti_literal_tip_zh: it.anti_literal_tip_zh,
          source: entry.sourceLabel
        });
        if (res.added) grammarCount += 1;
        if (it.grammar_node_id) {
          recordGrammarNodeInput(it.grammar_node_id, 1);
          if (!advancedNodes.includes(it.grammar_node_id)) advancedNodes.push(it.grammar_node_id);
        }
      }
    });

    let wordCount = 0;
    if (wordCandidates.length) {
      const wRes = addWordsWithDedup(wordCandidates, getState().dayNumber, { source: pickSource });
      wordCount = wRes.added.length + (wRes.merged?.length || 0);
    }

    const parts = [];
    if (wordCount) parts.push(`${wordCount} 單字片語`);
    if (idiomCount) parts.push(`${idiomCount} 口語語塊`);
    if (grammarCount) parts.push(`${grammarCount} 文法句型`);
    const nodeNote = advancedNodes.length ? `，並推進文法地圖 [${advancedNodes.join('、')}]` : '';
    const afterTodayCount = _getTodayCollectedWordCount();
    const capNote = wordCount && afterTodayCount >= DAILY_COLLECT_SOFT_CAP
      ? `（今日主動單字已收 ${afterTodayCount}/${DAILY_COLLECT_SOFT_CAP}，其餘生字先看懂就好）`
      : '';
    entry.doneSummary = `✓ 已分流存入 ${parts.length ? parts.join('、') : '已選項目'}${nodeNote}${capNote}！`;

    const el = document.getElementById(`coach-picks-${boxId}`);
    if (el) el.innerHTML = _buildCoachPicksInnerHtml(boxId);
    showToast(entry.doneSummary);
    renderGlobalMetrics();
  }

  /* ============================================================================
     Multi-Cultural Diversity Engine (DIVERSITY_MATRIX + dt_gen_history)
     ============================================================================ */
  const GEN_HISTORY_KEY = 'dt_gen_history';

  const DIVERSITY_MATRIX = (typeof globalThis !== 'undefined' && globalThis.DT_SHARED_MATRIX)
    ? globalThis.DT_SHARED_MATRIX
    : {};

  function getGenHistory(module) {
    try {
      const raw = localStorage.getItem(GEN_HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const list = parsed && Array.isArray(parsed[module]) ? parsed[module] : [];
      return list;
    } catch (e) {
      return [];
    }
  }

  function recordGenHistory(module, metaTags = {}) {
    if (!module || !metaTags || typeof metaTags !== 'object') return;
    try {
      const raw = localStorage.getItem(GEN_HISTORY_KEY);
      const all = (raw && typeof JSON.parse(raw) === 'object') ? JSON.parse(raw) : {};
      const list = Array.isArray(all[module]) ? all[module] : [];
      const entry = {
        module,
        accent_pair: String(metaTags.accent_pair || '').trim(),
        voice_locales: Array.isArray(metaTags.voice_locales) ? metaTags.voice_locales.filter(Boolean) : [],
        persona_dynamic: String(metaTags.persona_dynamic || '').trim(),
        topic: String(metaTags.topic || '').trim(),
        topic_angle: String(metaTags.topic_angle || '').trim(),
        setting_city: String(metaTags.setting_city || '').trim(),
        conflict_type: String(metaTags.conflict_type || '').trim(),
        vibe: String(metaTags.vibe || '').trim(),
        characters: Array.isArray(metaTags.characters) ? metaTags.characters.filter(Boolean) : [],
        regional_idioms: Array.isArray(metaTags.regional_idioms) ? metaTags.regional_idioms.filter(Boolean) : [],
        grammar_ids: normalizeGrammarIds(metaTags.grammar_ids || []),
        ts: Date.now()
      };
      all[module] = [entry, ...list].slice(0, 20);
      localStorage.setItem(GEN_HISTORY_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  const _divUiState = {
    reading: { open: false, mood: 'random', customTopic: '', chipOffset: 0 },
    listening: { open: false, mood: 'random', customTopic: '', chipOffset: 0 },
    drama: { open: false, mood: 'random', customTopic: '', chipOffset: 0 }
  };

  function getDiversityOptions(module) {
    const st = _divUiState[module] || { mood: 'random', customTopic: '' };
    return { mood: st.mood || 'random', customTopic: String(st.customTopic || '').trim() };
  }

  function _rerenderModule(module) {
    if (module === 'reading') window.DTReading?.render?.();
    else if (module === 'listening') window.DTListening?.render?.();
    else if (module === 'drama') window.DTDrama?.render?.();
  }

  function toggleDiversityPanel(module) {
    if (!_divUiState[module]) return;
    _divUiState[module].open = !_divUiState[module].open;
    _rerenderModule(module);
  }

  function setDiversityMood(module, mood) {
    if (!_divUiState[module]) return;
    _divUiState[module].mood = mood || 'random';
    _rerenderModule(module);
  }

  function setDiversityTopic(module, val) {
    if (!_divUiState[module]) return;
    _divUiState[module].customTopic = String(val || '');
  }

  function rerollDiversityChips(module) {
    if (!_divUiState[module]) return;
    _divUiState[module].chipOffset = (_divUiState[module].chipOffset + 3) % DIVERSITY_MATRIX.INSPIRATION_CHIPS.length;
    _rerenderModule(module);
  }

  function pickDiversityChip(module, chipText) {
    if (!_divUiState[module]) return;
    _divUiState[module].customTopic = String(chipText || '').trim();
    _rerenderModule(module);
  }

  function renderDiversityControls(module) {
    const st = _divUiState[module] || { open: false, mood: 'random', customTopic: '', chipOffset: 0 };
    const chips = DIVERSITY_MATRIX.INSPIRATION_CHIPS;
    const shownChips = [0, 1, 2].map(i => chips[(st.chipOffset + i) % chips.length]);
    const hasCustom = Boolean(st.customTopic.trim() || st.mood !== 'random');

    return `
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <button type="button" onclick="DTCore.toggleDiversityPanel('${escapeAttr(module)}')"
                  class="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
                  style="background:${st.open || hasCustom ? 'var(--accent-soft)' : 'var(--elevated)'};color:${st.open || hasCustom ? 'var(--accent-hover)' : 'var(--muted)'};border:1px solid var(--border);">
            <span>✨ 自訂靈感／換口味</span>
            ${hasCustom ? `<span class="w-1.5 h-1.5 rounded-full" style="background:var(--accent);"></span>` : ''}
            <span class="text-[10px]">${st.open ? '▲' : '▼'}</span>
          </button>
          ${hasCustom && !st.open ? `<span class="text-[11px] truncate" style="color:var(--fg-soft);">${escapeHtml(st.customTopic.trim() || DIVERSITY_MATRIX.SOFT_MOOD_CAPSULES.find(c => c.id === st.mood)?.label || '')}</span>` : ''}
        </div>

        ${st.open ? `
          <div class="rounded-2xl p-3.5 space-y-3" style="background:var(--elevated);border:1px solid var(--border);">
            <div class="flex flex-wrap gap-1.5">
              ${DIVERSITY_MATRIX.SOFT_MOOD_CAPSULES.map(c => `
                <button type="button" onclick="DTCore.setDiversityMood('${escapeAttr(module)}','${escapeAttr(c.id)}')"
                        class="btn-press px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors"
                        style="${st.mood === c.id ? 'background:var(--accent);color:var(--accent-fg);' : 'background:var(--card);color:var(--muted);'}">${escapeHtml(c.label)}</button>
              `).join('')}
            </div>

            <input type="text" value="${escapeAttr(st.customTopic)}"
                   oninput="DTCore.setDiversityTopic('${escapeAttr(module)}', this.value)"
                   placeholder="輸入任何想聊的主題、國籍或情境，留空則全隨機…"
                   class="dt-field w-full h-9 px-3 text-xs outline-none" />

            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px]" style="color:var(--muted);">靈感：</span>
              ${shownChips.map(ch => `
                <button type="button" onclick="DTCore.pickDiversityChip('${escapeAttr(module)}','${escapeAttr(ch)}')"
                        class="btn-press px-2 py-0.5 rounded-lg text-[11px] font-medium"
                        style="background:var(--card);color:var(--fg-soft);border:1px solid var(--border);">${escapeHtml(ch)}</button>
              `).join('')}
              <button type="button" onclick="DTCore.rerollDiversityChips('${escapeAttr(module)}')"
                      class="btn-press px-2 py-0.5 rounded-lg text-[11px]"
                      style="background:var(--card);color:var(--accent-hover);" title="換一批靈感">🔄</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function buildDiversityDirective(module, options = {}) {
    const mod = ['reading', 'listening', 'drama', 'speaking'].includes(module) ? module : 'listening';
    const history = getGenHistory(mod);
    const recent8 = history.slice(0, 8);
    const s = getState();

    // 1. Respect options.examSafeOnly when picking accent pair
    let accentPool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
    if (options.examSafeOnly) {
      accentPool = accentPool.filter(p => p.examSafe);
    }
    const recentAccents = new Set(recent8.map(h => h.accent_pair).filter(Boolean));
    const freshAccents = accentPool.filter(p => !recentAccents.has(p.id));
    const homeSeed = (!options.flipFromMeta && _pinnedHomeSeed) ? _pinnedHomeSeed : null;
    const pickedAccent = (homeSeed && accentPool.find(p => p.id === homeSeed.accentPair?.id))
      || pickRandom(freshAccents.length ? freshAccents : accentPool, 1)[0]
      || accentPool[0];

    // 2. Pick persona, names, topic, conflict, vibe (or flip from previous meta_tags)
    const flip = options.flipFromMeta && typeof options.flipFromMeta === 'object' ? options.flipFromMeta : null;
    const recentTopics = recent8.map(h => h.topic_angle || h.topic).filter(Boolean);
    const recentCities = new Set(recent8.slice(0, 4).map(h => h.setting_city).filter(Boolean));
    const recentVibes = new Set(recent8.slice(0, 3).map(h => h.vibe).filter(Boolean));
    const recentConflicts = new Set(recent8.slice(0, 4).map(h => h.conflict_type).filter(Boolean));
    const recentChars = [...new Set(recent8.flatMap(h => h.characters || []).filter(Boolean))];
    const recentIdioms = [...new Set(recent8.flatMap(h => h.regional_idioms || []).filter(Boolean))];

    const mood = options.softMood || getDiversityOptions(mod).mood || 'random';
    const domainHint = options.domainHint || (mood === 'random' ? '' : mood);
    const customTopic = String(options.customTopic ?? getDiversityOptions(mod).customTopic ?? '').trim();
    const isFocusedRealTopic = Boolean(customTopic || options.useNews) && !flip;

    let personaSeed = '';
    let resolvedDomain = domainHint || 'slang';
    let pickedFrame = null;
    let pickedRoleA = '';
    if (isFocusedRealTopic) {
      personaSeed = '';
      resolvedDomain = domainHint || (mod === 'reading' ? 'culture' : 'slang');
    } else if (flip && flip.persona_dynamic) {
      personaSeed = `FLIPPED PERSONA DYNAMIC: Reverse the roles/stances from "${flip.persona_dynamic}" so Speaker B now holds the opposite side of the situation!`;
    } else {
      const frames = DIVERSITY_MATRIX.SCENARIO_FRAMES.filter(f => !domainHint || f.domain === domainHint);
      const framePool = frames.length ? frames : DIVERSITY_MATRIX.SCENARIO_FRAMES;
      const recentSet = new Set(recent8.map(h => h.persona_dynamic).filter(Boolean));
      for (let attempt = 0; attempt < 20; attempt++) {
        const fr = pickRandom(framePool, 1)[0];
        const rA = pickRandom(fr.roleA, 1)[0];
        const rB = pickRandom(fr.roleB, 1)[0];
        if (rA === rB) continue;
        const tp = pickRandom(DIVERSITY_MATRIX.TEMPERAMENT_PAIRS, 1)[0];
        const flipT = Math.random() < 0.5;
        const cand = `${DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rA]}（${flipT ? tp[0] : tp[1]}） vs. ${DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rB]}（${flipT ? tp[1] : tp[0]}）`;
        if (!recentSet.has(cand)) {
          personaSeed = cand;
          pickedFrame = fr;
          pickedRoleA = DIVERSITY_MATRIX.PERSONA_ARCHETYPES[rA] || '';
          resolvedDomain = fr.domain || resolvedDomain;
          break;
        }
      }
      if (!personaSeed) personaSeed = pickRandom(DIVERSITY_MATRIX.PERSONA_DYNAMICS, 1)[0];
    }

    const effectiveLocales = (pickedFrame?.sameRegion && pickedAccent.locales?.[0])
      ? [pickedAccent.locales[0], pickedAccent.locales[0]]
      : (pickedAccent.locales || ['en-US', 'en-GB']);

    let topicSeed = '';
    if (flip && flip.topic) {
      topicSeed = `SAME TOPIC, FLIPPED PERSPECTIVE: Keep the core topic "${flip.topic}" and weave in some of these expressions (${(flip.regional_idioms || []).join(', ') || 'natural situational phrasing'}), but COMPLETELY FLIP the perspective!`;
    } else if (options.useNews) {
      topicSeed = customTopic
        ? `Search recent real-world news (last 7-14 days) about "${customTopic}" and ground the content in a real event.`
        : `Search recent real-world international news (last 7-14 days) on tech, economy, lifestyle, or culture.`;
    } else if (customTopic) {
      topicSeed = `USER INSPIRATION SEED (HIGHEST PRIORITY): "${customTopic}". Build an authentic scenario around this.`;
    } else {
      const pool = DIVERSITY_MATRIX.TOPIC_DOMAINS[resolvedDomain] || DIVERSITY_MATRIX.TOPIC_DOMAINS.slang;
      const freshTopics = pool.filter(t => !recentTopics.includes(t));
      topicSeed = pickRandom(freshTopics.length ? freshTopics : pool, 1)[0];
    }

    const freshNames = DIVERSITY_MATRIX.NAME_POOL.filter(n => !recentChars.includes(n));
    const names = options.isSitcom
      ? (Array.isArray(s.sitcomCast) && s.sitcomCast.length >= 2 ? s.sitcomCast : (s.sitcomCast = pickRandom(DIVERSITY_MATRIX.NAME_POOL, 2)))
      : pickRandom(freshNames.length >= 2 ? freshNames : DIVERSITY_MATRIX.NAME_POOL, 2);

    const conflictPool = DIVERSITY_MATRIX.NARRATIVE_CONFLICTS[mod] || DIVERSITY_MATRIX.NARRATIVE_CONFLICTS.listening;
    const freshConflicts = conflictPool.filter(c => !recentConflicts.has(c));
    const conflict = pickRandom(freshConflicts.length ? freshConflicts : conflictPool, 1)[0];
    const vibePool = DIVERSITY_MATRIX.VIBE_FILTERS || [];
    const freshVibes = vibePool.filter(v => !recentVibes.has(v.id) && !recentVibes.has(v.label));
    const vibe = homeSeed?.vibe || pickRandom(freshVibes.length ? freshVibes : vibePool, 1)[0];
    if (homeSeed) _pinnedHomeSeed = null;

    // Main-theme = 1 guardrail: skip cultural habit cue when vibe already carries dry_humor; otherwise ~35% subtle cue
    const cultureCues = (vibe.id === 'dry_humor') ? [] : effectiveLocales.map((loc, idx) => {
      if (Math.random() > 0.35) return '';
      const pool = DIVERSITY_MATRIX.CULTURE_HABITS?.[loc] || [];
      if (!pool.length) return '';
      return `Speaker ${idx === 0 ? 'A' : 'B'} (${loc}) ${pickRandom(pool, 1)[0]}`;
    }).filter(Boolean);

    // 3. Constraint Budget = 1 (Grammar Mission OR 1 Map Blindspot/Unseen OR 1 Vault Familiar Item)
    const cityPool = DIVERSITY_MATRIX.SETTING_CITIES?.[effectiveLocales[0]] || ['Seattle', 'London'];
    const freshCities = cityPool.filter(c => !recentCities.has(c));
    const settingCity = pickRandom(freshCities.length ? freshCities : cityPool, 1)[0];
    const REGIONAL_EXPR_BANK = DIVERSITY_MATRIX.REGIONAL_EXPR_BANK || {};
    const pickedRegionalPool = effectiveLocales
      .flatMap(loc => REGIONAL_EXPR_BANK[loc] || REGIONAL_EXPR_BANK['en-US'] || []);
    const uniqueRegionalPool = Array.from(new Set(pickedRegionalPool)).filter(e => !recentIdioms.includes(e));
    const optionalRegionalCandidates = pickRandom(uniqueRegionalPool.length >= 3 ? uniqueRegionalPool : pickedRegionalPool, 3);

    const lvl = options.level || 'B2';
    const levelFilteredNodes = GRAMMAR_MASTER_NODES.filter(n => {
      if (lvl === 'A2+') return ['G01', 'G02', 'G03', 'G04', 'G07'].includes(n.id);
      if (lvl === 'B1') return n.level <= 2;
      return true;
    });

    let targetConstraintLine = '';
    const activeMission = getActiveGrammarMission();
    if (activeMission) {
      targetConstraintLine = `LANGUAGE TARGET (Constraint Budget = 1): Naturally weave [${activeMission.nodeId}] ${activeMission.title} (${activeMission.formula}) into the content${mod === 'drama' ? ' (especially Speaker B lines)' : ''}, and include "${activeMission.nodeId}" in "grammar_ids".`;
    } else if (history.length % 2 === 0) {
      // Even turn: pick 1 blindspot or unseen grammar node from dt_grammar_map_state (filtered by CEFR level)
      const mapSt = getGrammarMapState();
      const blindNodes = levelFilteredNodes.filter(n => mapSt[n.id]?.blindspot);
      const unseenNodes = levelFilteredNodes.filter(n => !mapSt[n.id] || mapSt[n.id].status === 'unseen');
      const pool = blindNodes.length ? blindNodes : (unseenNodes.length ? unseenNodes : levelFilteredNodes);
      const pickedNode = pickRandom(pool, 1)[0];
      if (pickedNode) {
        targetConstraintLine = `BACKGROUND GRAMMAR NOURISHMENT (Constraint Budget = 1): Naturally incorporate [${pickedNode.id}] ${pickedNode.title} (${pickedNode.formula}) into one natural moment without forcing textbook stiffness, and include "${pickedNode.id}" in "grammar_ids".`;
      }
    } else {
      // Odd turn: pick 1 familiar item from dt_idiom_vault or dt_grammar_vault
      const famIdiom = mod !== 'reading' ? pickFamiliarIdiomItem() : null;
      const famGrammar = mod === 'reading' ? pickFamiliarGrammarItem() : null;
      if (famIdiom) {
        targetConstraintLine = `FAMILIAR REAPPEARANCE (Constraint Budget = 1): Naturally weave previously saved idiom "${famIdiom.word}" into one line and mark "is_familiar_reappearance": true.`;
      } else if (famGrammar) {
        targetConstraintLine = `FAMILIAR REAPPEARANCE (Constraint Budget = 1): Naturally weave previously saved structure "${famGrammar.formula || famGrammar.original_sentence}" into one paragraph and mark "is_familiar_reappearance": true.`;
      }
    }

    const avoidLines = [];
    if (recentTopics.length) avoidLines.push(`Recent topics: ${recentTopics.slice(0, 6).join(' | ')}`);
    if (!options.isSitcom && recentChars.length) avoidLines.push(`Recent names: ${recentChars.slice(0, 10).join(', ')}`);
    if (recentIdioms.length) avoidLines.push(`Recent idioms: ${recentIdioms.slice(0, 10).join(', ')}`);

    const accentHintsLine = options.suppressRegionalSlang
      ? `- Accent & Culture Pair: ${pickedAccent.label} (${effectiveLocales.join(' / ')}). Hints: Clear everyday international English (NO obscure regional slang; max 1 common phrasal verb).`
      : `- Accent & Culture Pair: ${pickedAccent.label} (${effectiveLocales.join(' / ')}). Hints: ${pickedAccent.slangHints}`;

    const domainZhMap = { workplace: '職場', slang: '日常', culture: '文化' };
    const domainLabel = domainZhMap[resolvedDomain] || '綜合';
    const briefZh = `[${domainLabel}] ${personaSeed} ｜ 焦點：${conflict}`;

    const rhythmPlan = (mod === 'listening' || mod === 'drama' || mod === 'speaking')
      ? pickRandom(DIVERSITY_MATRIX.TURN_RHYTHM_BLUEPRINTS || [], 1)[0]
      : null;

    if (isFocusedRealTopic) {
      const focusedTopicLine = options.useNews
        ? (customTopic
          ? `Search recent real-world news (last 7-14 days) about "${customTopic}" and ground the content strictly in verified facts.`
          : `Search recent real-world international news (last 7-14 days) and ground the content strictly in verified facts.`)
        : `STRICT TOPIC FOCUS: Ground the content directly in real-world facts, logic, and practical trade-offs of "${customTopic}". Do NOT invent unrelated cities, fictional café dialogues, random character dramas, or forced behavioral-economics moralizing.`;
      const focusedBlock = [
        `[FOCUSED REAL-WORLD MODE — RANDOM DIVERSITY DISABLED]`,
        focusedTopicLine,
        accentHintsLine,
        targetConstraintLine ? `- ${targetConstraintLine}` : '',
        avoidLines.length ? `- Avoid repeating: ${avoidLines.join(' ; ')}` : ''
      ].filter(Boolean).join('\n');

      return {
        promptBlock: focusedBlock,
        pickedSeed: {
          domain: resolvedDomain,
          briefZh: customTopic ? `[自訂] ${customTopic}` : `[真實新聞] 依搜尋事實生成`,
          rhythmPlan: null,
          settingCity: '',
          speakerRoleA: '',
          accentPair: pickedAccent,
          locales: effectiveLocales,
          persona: '',
          cultureCues: [],
          names: [],
          topic: customTopic || 'recent news',
          conflict: '',
          vibe: '',
          regionalCandidates: []
        }
      };
    }

    const promptBlock = [
      `[MULTI-CULTURAL DIVERSITY SEED]`,
      accentHintsLine,
      `- Setting / City: ${settingCity} (ground everyday details in this city naturally)`,
      `- Persona Dynamic (Primary): ${personaSeed}`,
      mod === 'speaking' ? `- Role Assignment: AI plays Speaker A, User plays Speaker B.` : '',
      cultureCues.length ? `- Optional Cultural Nuance (do NOT stereotype): ${cultureCues.join(' ; ')}` : '',
      `- Character Names: ${names.join(' & ')}`,
      `- Topic / Scenario: ${topicSeed}`,
      `- Situational Dynamic: ${conflict}`,
      `- Vibe Filter: ${vibe.label}`,
      rhythmPlan ? `- Rhythm Guide: ${rhythmPlan.join(' | ')}` : '',
      targetConstraintLine ? `- ${targetConstraintLine}` : '',
      (!options.suppressRegionalSlang && optionalRegionalCandidates.length) ? `- Optional regional expressions you MAY naturally use mid-sentence if they fit (pick at most 1, do NOT force): ${optionalRegionalCandidates.join(', ')}` : '',
      avoidLines.length ? `- STRICTLY AVOID repeating: ${avoidLines.join(' ; ')}` : ''
    ].filter(Boolean).join('\n');

    return {
      promptBlock,
      pickedSeed: {
        domain: resolvedDomain,
        briefZh,
        rhythmPlan,
        settingCity,
        speakerRoleA: pickedRoleA,
        accentPair: pickedAccent,
        locales: effectiveLocales,
        persona: personaSeed,
        cultureCues,
        names,
        topic: topicSeed,
        conflict,
        vibe: vibe.id,
        regionalCandidates: optionalRegionalCandidates
      }
    };
  }

  let _pinnedHomeSeed = null;

  function getHomeDiversityPreview() {
    if (!_pinnedHomeSeed) {
      const pool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
      const accentPair = pickRandom(pool, 1)[0] || pool[0];
      const vibe = pickRandom(DIVERSITY_MATRIX.VIBE_FILTERS, 1)[0];
      _pinnedHomeSeed = { accentPair, vibe };
    }
    return _pinnedHomeSeed;
  }

  function swapHomeDiversityPreview() {
    const curId = _pinnedHomeSeed?.accentPair?.id;
    const pool = DIVERSITY_MATRIX.ACCENT_CULTURE_PAIRS;
    const others = pool.filter(p => p.id !== curId);
    const accentPair = pickRandom(others.length ? others : pool, 1)[0] || pool[0];
    const vibe = pickRandom(DIVERSITY_MATRIX.VIBE_FILTERS, 1)[0];
    _pinnedHomeSeed = { accentPair, vibe };
    return _pinnedHomeSeed;
  }

  return {
    GRAMMAR_MASTER_NODES,
    MICRO_TRAP_NODES,
    ALL_GRAMMAR_NODES,
    getGrammarNodeById,
    isValidGrammarId,
    getGrammarNode,
    normalizeGrammarIds,
    resolveGrammarIdFromTagOrText,
    getGrammarMapState,
    getGrammarNodeState,
    markGrammarNodeConcept,
    recordGrammarNodeInput,
    recordGrammarNodeOutput,
    setGrammarNodeBlindspot,
    getGrammarMapSummary,
    getActiveGrammarMission,
    setActiveGrammarMission,
    clearActiveGrammarMission,
    renderGrammarMissionBar,
    renderGrammarNodeBadges,
    openGrammarQuickDrawer,
    closeGrammarQuickDrawer,
    renderCoachPicksBox,
    toggleCoachPick,
    collectCoachPicks,
    DIVERSITY_MATRIX,
    getGenHistory,
    recordGenHistory,
    getDiversityOptions,
    toggleDiversityPanel,
    setDiversityMood,
    setDiversityTopic,
    rerollDiversityChips,
    pickDiversityChip,
    renderDiversityControls,
    buildDiversityDirective,
    getHomeDiversityPreview,
    swapHomeDiversityPreview,
    _coachPicksRegistry,
    _buildCoachPicksInnerHtml
  };
};
