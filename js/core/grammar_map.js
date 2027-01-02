/* ============================================================================
   Core Sub-Module: 30 Canonical Grammar Nodes (G01-G27 + M01-M03) & Map State
   Registers on window.__DTCoreModules.grammarMap
   ============================================================================ */
window.__DTCoreModules = window.__DTCoreModules || {};
window.__DTCoreModules.grammarMap = (deps) => {
  const {
    getState, saveState, getTodayStr, normalizeKey, escapeHtml, escapeAttr, showToast
  } = deps;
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

  return {
    GRAMMAR_MASTER_NODES, MICRO_TRAP_NODES, ALL_GRAMMAR_NODES,
    getGrammarNodeById, isValidGrammarId, getGrammarNode,
    normalizeGrammarIds, resolveGrammarIdFromTagOrText,
    getGrammarMapState, getGrammarNodeState, markGrammarNodeConcept,
    recordGrammarNodeInput, recordGrammarNodeOutput, setGrammarNodeBlindspot,
    getGrammarMapSummary, getActiveGrammarMission, setActiveGrammarMission,
    clearActiveGrammarMission, renderGrammarMissionBar, renderGrammarNodeBadges,
    openGrammarQuickDrawer, closeGrammarQuickDrawer
  };
};
