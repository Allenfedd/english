/* ============================================================================
   DTGrammarLessons — Static Grammar Lessons Data (G-Tag Reference Bank)
   ============================================================================ */
window.DTGrammarLessons = {
    '#詞性與語態': {
      title: '詞性位置與主被動語態',
      formula: '冠詞/所有格 + [副詞] + [形容詞] + 名詞 ｜ S + be + V-ed (by...)',
      toeicEye: '先看空格前後詞性！空格在「介係詞/冠詞/所有格」後且後方無名詞 → 填名詞；修飾動詞或形容詞 → 填副詞 -ly；人當主詞表「感到…」用 -ed，事物表「令人…」用 -ing。',
      ieltsUpgrade: 'Band 6: The new policy affects employees. → Band 8: Employees are disproportionately affected by the newly enacted policy.（善用被動語態把焦點放在受影響對象）',
      chinglishTrap: '❌ The report is very satisfy. / The meeting was happened yesterday.\n✅ The report is very satisfactory. / The meeting happened yesterday.（happen/occur 為不及物動詞，絕無被動）',
      register_tone: '💼 商業書信、TOEIC Part 5 與 IELTS 正式報告高頻',
      chinglishBlindspot: '中文「感到滿意／發生了」沒有詞性與及物/不及物標記，導致台灣學習者常把名詞或動詞直接當形容詞，或對不及物動詞誤加 be + p.p.。',
      checks: [
        {
          q: 'All regional managers are required to submit their _____ projections before Friday.',
          opts: ['finance', 'financial', 'financially', 'finances'],
          ans: 'financial',
          tip: '空格後有名詞 projections，前面需要形容詞修飾，故選 financial。'
        },
        {
          q: 'Several unexpected technical issues _____ during the live software migration.',
          opts: ['were occurred', 'occurred', 'occurring', 'have been occurred'],
          ans: 'occurred',
          tip: 'occur 為不及物動詞，不能用被動語態 (were occurred)，直接用主動過去式 occurred。'
        }
      ]
    },
    '#轉折連接': {
      title: '轉折語氣：介係詞 vs 連接詞',
      formula: 'Although / Even though + [完整子句 S+V] ｜ Despite / In spite of + [名詞/V-ing]',
      toeicEye: '看到空格後面「只有名詞片語（沒有動詞）」直接秒選 Despite / Due to / Because of；若後面有「主詞＋動詞」則選 Although / Because / Whereas。',
      ieltsUpgrade: 'Band 6: Although it is expensive, but it works well. → Band 8: Costly though it may be, the system delivers measurable returns.（絕不連用 although + but）',
      chinglishTrap: '❌ Although the budget was tight, but we launched on time.\n✅ Although the budget was tight, we launched on time.（英文「雖然…但是…」二擇一）',
      register_tone: '📰 議論文轉折、跨部門立場表達與 IELTS Task 2 必備',
      chinglishBlindspot: '中文習慣「雖然…但是…」成對出現，直譯進英文就會犯 although + but 雙重連接詞的大忌。',
      checks: [
        {
          q: '_____ the heavy rainfall in the southern district, the outdoor expo proceeded as scheduled.',
          opts: ['Although', 'Despite', 'Even though', 'However'],
          ans: 'Despite',
          tip: '空格後只有名詞片語 the heavy rainfall（無動詞），必須選介係詞 Despite。'
        },
        {
          q: 'Sales in Europe dipped slightly; _____, demand across Asia-Pacific surged by 22%.',
          opts: ['despite', 'although', 'however', 'whereas'],
          ans: 'however',
          tip: '分號 (;) 與逗號 (,) 之間需要副詞連接詞 however；although/whereas 不能單獨夾在分號與逗號之間。'
        }
      ]
    },
    '#時態完成式': {
      title: '時態一致性與完成式家族',
      formula: 'since + 過去時間點 → 現在完成式 (have/has V-ed) ｜ by + 未來時間 → 未來完成式 (will have V-ed)',
      toeicEye: '看到「by the time + 現在式」或「by next quarter」，主句常考未來完成式 will have + V-ed；看到「since + 過去年份/子句」，主句必用 have/has + V-ed。',
      ieltsUpgrade: 'Band 6: I work here for 3 years. → Band 8: I have been overseeing regional operations here for the past three years.（用現在完成進行式展現持續感）',
      chinglishTrap: '❌ By the time you arrive tomorrow, I will finish the deck.\n✅ By the time you arrive tomorrow, I will have finished the deck.（強調在未來某時間點「已經完成」）',
      register_tone: '📅 專案進度追蹤、職場交期承諾與履歷成果描述',
      chinglishBlindspot: '中文只用「已經／了」表達完成，不靠動詞型態區分時間軸，常讓人忽略英文必須用完成式交代「動作到某時間點為止的累積或完成」。',
      checks: [
        {
          q: 'Since the new inventory tracker was installed in March, warehouse errors _____ by 40%.',
          opts: ['drop', 'dropped', 'have dropped', 'will drop'],
          ans: 'have dropped',
          tip: 'Since + 過去時間子句，表示「從三月一路持續至今的結果」，主句用現在完成式 have dropped。'
        },
        {
          q: 'By the end of next month, the engineering team _____ the server migration.',
          opts: ['completes', 'completed', 'will have completed', 'has completed'],
          ans: 'will have completed',
          tip: 'By + 未來時間 (the end of next month) 表示「到那時為止已經完成」，選未來完成式 will have completed。'
        }
      ]
    },
    '#假設與語氣': {
      title: '條件假設與正式倒裝語氣',
      formula: '與現在相反：If S + V-ed/were, S + would V ｜ 與過去相反：If S + had V-ed, S + would have V-ed',
      toeicEye: 'TOEIC 最愛考「省略 If 的倒裝」：看到句首是 Should / Were / Had + 主詞，立刻判斷這是條件句，對應後面主句時態！',
      ieltsUpgrade: 'Band 6: If the government does not act, pollution will worsen. → Band 8: Were the government to delay intervention, urban air quality would deteriorate sharply.',
      chinglishTrap: '❌ If I would have known earlier, I would help you.\n✅ Had I known earlier, I would have helped you.（if 子句內不放 would）',
      register_tone: '🤝 職場委婉提案、風險假設與高階談判語氣',
      chinglishBlindspot: '中文「如果我早知道就會…」前後都像假設，容易把兩邊都塞進 would，忘記英文條件子句本身已經負責表達假設。',
      checks: [
        {
          q: '_____ any unexpected shipping delays occur, please notify our client liaison team immediately.',
          opts: ['If', 'Should', 'Were', 'Had'],
          ans: 'Should',
          tip: '動詞 occur 是原形，代表省略 If 的未來假設倒裝：Should + S + V（= If any delays should occur）。'
        },
        {
          q: '_____ the team tested the backup generator earlier, the outage would not have disrupted service.',
          opts: ['If', 'Had', 'Were', 'Should'],
          ans: 'Had',
          tip: '後面主句是 would not have disrupted（與過去事實相反），前面條件句沒有 if，故選倒裝 Had（= If the team had tested）。'
        }
      ]
    },
    '#關係子句': {
      title: '關係代名詞、介係詞+which 與逗號限定',
      formula: '先行詞 + who/which/that (缺主/受詞) ｜ 先行詞 + 介係詞 + which/whom ｜ , which (修飾整件事)',
      toeicEye: '「逗號後面」絕對不能用 that；「介係詞後面」絕對不能用 that 或 who（只能用 which / whom）；空格後缺「所有格」時（如 ___ employees），秒選 whose。',
      ieltsUpgrade: 'Band 6: The plan failed. This surprised everyone. → Band 8: The proposal fell through, which caught the entire committee off guard.（用「, which」串接整句評論）',
      chinglishTrap: '❌ The client which we met yesterday wants a discount. / The hotel where we stayed at was clean.\n✅ The client whom/that we met... / The hotel where we stayed (or which we stayed at)...',
      register_tone: '💼 商業書信與 IELTS 寫作核心句型（精準補充說明）',
      chinglishBlindspot: '中文習慣說「我們昨天見的那個客戶」，直接把「的」翻成萬用 which，而忽略英文指人只能用 who/whom/that，或重複保留介係詞。',
      checks: [
        {
          q: 'The vendor _____ proposal offered the shortest turnaround time was awarded the contract.',
          opts: ['who', 'which', 'whose', 'that'],
          ans: 'whose',
          tip: '空格後接名詞 proposal（供應商「的」提案），需要關係所有格，故選 whose。'
        },
        {
          q: 'The quarterly audit revealed several discrepancies, _____ prompted an immediate policy review.',
          opts: ['that', 'which', 'what', 'who'],
          ans: 'which',
          tip: '逗號後面不能用 that，此處為非限定用法修飾前面整件事，故選 which。'
        }
      ]
    },
    '#分詞構句': {
      title: '分詞構句與簡化修飾（V-ing / V-ed）',
      formula: '[V-ing / V-ed...], S + V... （前後主詞必須一致！）',
      toeicEye: '句首考 V-ing 還是 V-ed，直接看「逗號後的主詞」是主動執行動作還是被動承受！主詞若是人主動「審查」選 Reviewing；主詞若是「報告」被審查選 Reviewed。',
      ieltsUpgrade: 'Band 6: Because the firm lacked funding, it scaled back R&D. → Band 8: Facing severe budget constraints, the firm scaled back its R&D initiatives.',
      chinglishTrap: '❌ Walking into the office, the phone started ringing.（電話自己走進辦公室？）\n✅ Walking into the office, I heard the phone start ringing.（主詞必須是同一個人）',
      register_tone: '📄 精簡報告敘事、新聞評論與 C1 寫作加分句構',
      chinglishBlindspot: '中文常省略主詞（「走進辦公室，電話就響了」），直譯成英文分詞構句時就會出現「電話自己走進辦公室」的懸垂修飾語。',
      checks: [
        {
          q: '_____ in downtown Taipei for over two decades, the bookstore has become a cultural landmark.',
          opts: ['Locating', 'Located', 'To locate', 'Locate'],
          ans: 'Located',
          tip: '逗號後的主詞是 the bookstore（書店「被坐落/位於」市中心），被動語意選過去分詞 Located。'
        },
        {
          q: '_____ the revised terms carefully, the supplier agreed to sign the three-year agreement.',
          opts: ['Review', 'Reviewed', 'Having reviewed', 'To be reviewed'],
          ans: 'Having reviewed',
          tip: '主詞 the supplier 主動「審閱完畢」條款後才簽約，選主動完成分詞構句 Having reviewed。'
        }
      ]
    },
    '#介係詞與搭配': {
      title: '高頻介係詞與固定動詞搭配',
      formula: 'look forward to + V-ing ｜ be dedicated to + N/V-ing ｜ comply with / adhere to + N',
      toeicEye: '「to」不一定後接原形動詞！看到 look forward to / be committed to / be subject to / prior to / object to，後面全部要接「名詞或 V-ing」。',
      ieltsUpgrade: 'Band 6: We need to discuss about the issue and solve it. → Band 8: We must address the underlying issue and adhere to strict timelines.（去掉多餘介係詞）',
      chinglishTrap: '❌ discuss about the plan / emphasize on quality / marry with him\n✅ discuss the plan / emphasize quality / marry him（及物動詞直接加受詞，不加介係詞）',
      register_tone: '🗣️ 職場會議討論、正式 Email 動詞搭配精準度',
      chinglishBlindspot: '受中文「討論『關於』…／強調『在』…」影響，常在英文及物動詞後面多補一個無意義的 about 或 on。',
      checks: [
        {
          q: 'We are committed to _____ transparent communication with all stakeholders.',
          opts: ['maintain', 'maintaining', 'maintained', 'maintenance of'],
          ans: 'maintaining',
          tip: 'be committed to 中的 to 是介係詞，後面有受詞 communication，故選動名詞 maintaining。'
        },
        {
          q: 'All temporary passes are subject _____ verification at the main security desk.',
          opts: ['for', 'with', 'to', 'by'],
          ans: 'to',
          tip: '固定高頻搭配：be subject to + N（須經……、受……規範）。'
        }
      ]
    },
    '#Chinglish矯正': {
      title: '中式英文（Chinglish）地雷總整理',
      formula: '去冗詞 ｜ 換掉萬用動詞 (do/make/very) ｜ 主詞改為人或具體事物',
      toeicEye: 'TOEIC / IELTS 常考「語意重複」或「不及物動詞誤用」，例如：return back (多餘 back)、afford to buy（不能說 I am affordable）。',
      ieltsUpgrade: 'Band 6: The price is very cheap and my English is poor. → Band 8: The pricing is highly competitive, and I am working on refining my spoken fluency.',
      chinglishTrap: '❌ I very like coffee. / There are many people wait in line. / The price is very cheap.\n✅ I really like coffee. / There are many people waiting in line. / The price is very low (or The item is inexpensive).',
      register_tone: '💬 日常口說與跨文化溝通必除直譯地雷',
      chinglishBlindspot: '中文習慣「很喜歡／價格很便宜／有很多人排隊」，逐字對應成 very + 動詞、price + cheap 或一串雙動詞句。',
      checks: [
        {
          q: 'There are several experienced candidates _____ for the senior analyst position.',
          opts: ['apply', 'applied', 'applying', 'are applying'],
          ans: 'applying',
          tip: 'There are + N 已有主要動詞 are，後面不可再放原形 apply 或 are applying，需改用分詞 applying 修飾 candidates。'
        },
        {
          q: 'Ms. Chen _____ that we postpone the product launch until the QA audit concludes.',
          opts: ['suggested us to', 'suggested', 'recommended us', 'told that'],
          ans: 'suggested',
          tip: '英文沒有 suggest someone to do！正確用法為 suggest that + S + (should) V。'
        }
      ]
    }
  };

  window.DTGrammarSurgeryBank = {
    spot: [
      {
        tag: '#轉折連接',
        sentence: 'Although the prototype passed all initial safety tests, but the board postponed the launch.',
        errorPart: 'but',
        fixPart: '(刪除 but)',
        corrected: 'Although the prototype passed all initial safety tests, the board postponed the launch.',
        tip: '英文雖然 (Although) 與但是 (but) 只能二選一，不可同時出現。'
      },
      {
        tag: '#Chinglish矯正',
        sentence: 'There are over thirty international delegates attend the sustainability summit today.',
        errorPart: 'attend',
        fixPart: 'attending',
        corrected: 'There are over thirty international delegates attending the sustainability summit today.',
        tip: '一句話只能有一個主要動詞 (are)，後面修飾 delegates 的動作必須用分詞 attending。'
      },
      {
        tag: '#Chinglish矯正',
        sentence: 'The marketing director suggested us to revise the campaign slogan before Monday.',
        errorPart: 'suggested us to revise',
        fixPart: 'suggested that we revise',
        corrected: 'The marketing director suggested that we revise the campaign slogan before Monday.',
        tip: 'suggest 不能接 sb to do，必須用 suggest that sb (should) V 或 suggest + V-ing。'
      },
      {
        tag: '#介係詞與搭配',
        sentence: 'Our team looks forward to meet your regional representatives next Tuesday morning.',
        errorPart: 'meet',
        fixPart: 'meeting',
        corrected: 'Our team looks forward to meeting your regional representatives next Tuesday morning.',
        tip: 'look forward to 的 to 是介係詞，後方動詞須改為動名詞 meeting。'
      },
      {
        tag: '#分詞構句',
        sentence: 'Walking into the conference room, the projector was already displaying our quarterly slides.',
        errorPart: 'the projector was',
        fixPart: 'we saw the projector',
        corrected: 'Walking into the conference room, we saw the projector already displaying our quarterly slides.',
        tip: '分詞構句前後主詞必須一致，不能讓「投影機」自己走進會議室。'
      },
      {
        tag: '#詞性與語態',
        sentence: 'A minor power outage was occurred in the east wing right before the keynote.',
        errorPart: 'was occurred',
        fixPart: 'occurred',
        corrected: 'A minor power outage occurred in the east wing right before the keynote.',
        tip: 'occur / happen 皆為不及物動詞，沒有被動語態。'
      },
      {
        tag: '#關係子句',
        sentence: 'The keynote speaker, that has published four books on AI ethics, arrived early.',
        errorPart: 'that',
        fixPart: 'who',
        corrected: 'The keynote speaker, who has published four books on AI ethics, arrived early.',
        tip: '逗號後的非限定關係子句絕不可使用 that，先行詞為人應改用 who。'
      },
      {
        tag: '#時態完成式',
        sentence: 'Since the company relocated to Hsinchu in 2022, productivity increased steadily.',
        errorPart: 'increased',
        fixPart: 'has increased',
        corrected: 'Since the company relocated to Hsinchu in 2022, productivity has increased steadily.',
        tip: 'Since + 過去時間點，主句表達持續至今的趨勢，應使用現在完成式 has increased。'
      }
    ],
    combine: [
      {
        tag: '#關係子句',
        s1: 'The new billing software reduced processing errors by 35%.',
        s2: 'This impressed the finance committee.',
        promptHint: '請用非限定關係子句（, which）合併成 1 句：',
        sample: 'The new billing software reduced processing errors by 35%, which impressed the finance committee.',
        keywords: [', which'],
        tip: '用「, which」直接指代前面整件事，是 IELTS 寫作最實用的加分句型。'
      },
      {
        tag: '#分詞構句',
        s1: 'The logistics team anticipated severe port congestion.',
        s2: 'They rerouted two cargo shipments a week early.',
        promptHint: '請用現在分詞構句（Anticipating...）合併成 1 句：',
        sample: 'Anticipating severe port congestion, the logistics team rerouted two cargo shipments a week early.',
        keywords: ['anticipating'],
        tip: '前後主詞都是 the logistics team，將第一句動詞改為 Anticipating 放句首即可。'
      },
      {
        tag: '#轉折連接',
        s1: 'The downtown office has higher rent.',
        s2: 'It offers unmatched access to public transit.',
        promptHint: '請用 Although 或 Despite 合併成 1 句對比句：',
        sample: 'Although the downtown office has higher rent, it offers unmatched access to public transit.',
        keywords: ['although', 'despite', 'even though'],
        tip: '用 Although + 子句，或 Despite the higher rent, the downtown office offers...（注意絕不加 but）。'
      },
      {
        tag: '#假設與語氣',
        s1: 'We did not automate our inventory checks last year.',
        s2: 'We spent hundreds of extra hours on manual audits.',
        promptHint: '請用過去假設倒裝（Had we...）改寫成 1 句：',
        sample: 'Had we automated our inventory checks last year, we would not have spent hundreds of extra hours on manual audits.',
        keywords: ['had we', 'would'],
        tip: '與過去事實相反：Had + S + V-ed, S + would (not) have + V-ed。'
      }
    ]
  };
