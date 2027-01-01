# Daily Pack Generation Prompts (2027-01-01)

> Full Schema & Field Reference: `docs/04_DAILY_GENERATOR_SPEC.md`
> **Output JSON Top-Level Contract (EXACT 5 keys)**:
> `{ "readings": [R1, R2], "listenings": [L1, L2], "dramas": [D1], "grammar_drills": [...], "words": [...] }`

## 今日抽籤簡述（Scenario & Persona Brief）
- **R1 (DAILY)**：[跨文化衝擊與地方潛規則] 跨文化衝擊與地方潛規則（好心／優化反而搞砸 · 止血而非雙贏 · G20 · B1）
- **R2 (IELTS)**：[金錢心理、定價陷阱與風險盲區] 金錢心理、定價陷阱與風險盲區（權力／身分／預期反轉 · 明確劃清界線／各自退場 · G03 · B2+）
- **L1 (TOEIC)**：[幕後職人、技術故障與非白領現場] 🇬🇧 英國 × 🇦🇺 澳洲（London） ｜ 餐廳主廚（34–46歲）（傾向緩和氣氛） vs. 外送／快遞員（22–45歲）（實事求是直說） ｜ 規則漏洞／文字遊戲 → 無標準答案的兩難（B1）
- **L2 (CASUAL)**：[冷門歷史事件、誤判與時代趣聞] 🇬🇧 英國 × 🇮🇪 愛爾蘭（Edinburgh） ｜ 博物館策展人（36–48歲）（講話直接不繞彎） vs. 社區活動年輕企劃（24–32歲）（比較禮貌委婉） ｜ 資訊不對稱 → 徹底搞砸的真實教訓（B2）
- **D1 (微短劇)**：[真實商業、工程或營運翻車案例] 🇮🇳 印度 × 🇬🇧 英國（Bengaluru） ｜ 常飛科技業顧問（33–42歲）（講話直接不繞彎） vs. 甲方窗口（30–45歲）（比較禮貌委婉） ｜ 沉沒成本越陷越深 → 帶點荒謬感的烏龍反轉（B1）

### DO NOT REUSE (Last 21 Days Taboo List)
- 2026-12-31 | reading | social_dilemma | 2026 年底企業全力衝刺 Agentic AI 自動下單，但調查顯示只有約 15% 消費者願意把直接刷卡權交
- 2026-12-31 | reading | science_curiosity | 美國 CREST-H 臨床試驗推翻多年醫學直覺：替嚴重阻塞的頸動脈做手術疏通血流，認知分數卻沒有比單靠藥物更好
- 2026-12-31 | listening | everyday_social | 班加羅爾一個追求「隱形智慧家電」的家，爸媽為了極簡美感把開關全藏起來，青少年回家想插個充電器卻像玩密室逃脫，最
- 2026-12-31 | listening | travel_crisis | 波士頓跨年旅遊現場，顧問照 AI 排的「省時神行程」訂了晚餐與接駁，卻撞見隱藏的 85 美元未報到罰金與提前截
- 2026-12-31 | drama | body_fitness | 曼徹斯特高中長跑社賽前，社員為了照表防抽筋狂灌水，新教練卻改推「渴了再喝」，學長姐夾在隊友與規定之間兩邊不是人
- 2026-12-30 | reading | digital_media | 2026 年底 AI 算力熱潮出現兩極化：記憶體廠 Micron 訂單飆升，但 Oracle 的鉅額資料中心支
- 2026-12-30 | reading | architecture_urban | 考古團隊在埃及丹德拉教區出土橫跨古埃及、希臘與羅馬時期的泥磚建築群，改寫外界對當地只重視神廟祭儀的印象。
- 2026-12-30 | reading | real_blunder | 一座番茄溫室把手動通風換成自動溫控，卻因感測器讀到陰影平均溫度而整季開錯天窗；團隊砸下更多預算硬撐，不願承認應
- 2026-12-30 | reading | history_story | 一場暴風雨沖斷鐵路支線，讓一疊蓋著提前郵戳的拍賣帳本比原信早兩週出現，害港鎮文書誤判成交價、當場賤賣整批羊毛。
- 2026-12-30 | listening | general | 英籍旅客仿效「貨架探索」逛奧斯汀街角老店，打烊前八分鐘搶買當地麵包與雜貨，卻意外把老闆私藏的晚餐麵包掃回家。
- 2026-12-30 | listening | commute_transit | 布里斯本舊鐵道改造成健康城市線性公園，大學生卻鑽規則漏洞把伸展架塞進救護通道，導致開幕活動直接被退件罰款。
- 2026-12-30 | listening | culture_shock | 打烊前九分鐘，英籍客人在奧斯汀拒按修理小費平板，趕著結帳卻陰錯陽差把小費刷進前一筆牛仔靴保養單裡。
- 2026-12-30 | listening | architecture_urban | 大學生抓著人行道規定字面漏洞把活動長凳鎖在巷弄欄杆，結果卡住書店消防捲門、壓壞展示木牌，最後吞下兩百澳幣罰單。
- 2026-12-30 | drama | general | 租客拿先買後付拆四期搶買高價家電，打算賣舊機補差價，結果算盤打錯、當場被鑑定師退件並劃清界線。
- 2026-12-30 | drama | money_psychology | 租客貪小便宜搶下標價四百二砍到一百八的黃銅舊燈，回家還拿小蘇打刷亮想賺差價，結果毀掉古董價值、當場被鑑定師退件
- 2026-12-29 | reading | digital_media | 愈來愈多旅遊編輯不再只推銷隱藏秘境，反而開始在文章裡提醒旅人留意過度旅遊與脆弱生態，自己卻夾在贊助商與保育之間
- 2026-12-29 | reading | nature_ecology | 美國國會通過更嚴格的 AI 晶片出口管制法案並即將生效，表面上守住了技術門檻，卻讓全球企業、晶片廠與研究團隊陷
- 2026-12-29 | reading | science_curiosity | 許多乘客在地面從不買番茄汁，一上飛機卻偏偏點它；機艙低頻噪音與乾燥空氣會壓低甜鹹敏感度，反而放大鮮味。
- 2026-12-29 | reading | body_fitness | 高溫長跑後半段，血液被抽去散熱與供肌，跑者得在繼續吞膠引發胃絞痛，或停補保腸胃卻掉速之間二選一。
- 2026-12-29 | listening | culture_shock | 布里斯托老咖啡館外帶可頌看似只要兩秒，Sora 趕時間搶著先點餐，卻接連踩中低消刷卡與「空位不能先佔」的當地潛
- 2026-12-29 | listening | everyday_social | 愛丁堡伴侶為朋友順手代訂雲端實驗室用的 AI 加速卡，Liam 原本輕鬆開玩笑說不會有事，直到 Priya 拿
- 2026-12-29 | listening | travel_crisis | 顧問為求準時主動走奧克蘭機場申報通道，反因鞋底須拆檢耽擱；正要放行時，檢疫犬竟從她借來的外套聞出同事遺留的橘子
- 2026-12-29 | listening | backstage_craft | 芝加哥餐廳晚餐開餐前，冷鏈供應商好心改用真空封袋運送干貝想保水，反讓表面出水煎不出焦殼，主廚當場全數退貨並考慮
- 2026-12-29 | drama | money_psychology | 美國收緊 AI 晶片出口管制後，布魯克林一名客戶衝進拍賣室想趁熱賣掉手上的舊伺服器卡，被老練鑑定師點破「缺來源
- 2026-12-29 | drama | social_dilemma | 倫敦老街草地擬改建無障礙步道，退休父親夾在輪椅家庭與老友之間想微調空間配置折衷，女兒直言兩邊都不領情。
- 2026-12-28 | reading | real_blunder | 北歐漁港砸八百萬歐元建自動氨氣冷庫卻連月結霜，工程團隊怕承認失算連改三輪加熱閥把冷庫烤成溫室，最後發現真兇竟是
- 2026-12-28 | reading | culture_shock | 慕尼黑週日下午四點，新搬來的住戶抱著三個空橄欖油瓶到街角回收桶，二樓鄰居敲錶搖頭勸退，他低頭才看到市規把玻璃落
- 2026-12-28 | reading | office_project | The Psychology of One Small Tweak: Why Clients Expect E
- 2026-12-28 | reading | commute_transit | Between Stations and Piers: The Quiet Habits That Shape
- 2026-12-28 | listening | history_story | 雪梨策展人把一台號稱 1920 年代的黃銅測深儀排成特展頭牌，請南非籍品管工程師幫忙看防鏽，卻被對方一眼抓出 
- 2026-12-28 | listening | architecture_urban | 墨爾本暴雨警報剩十五分鐘，後巷共用滯洪箱鐵蓋被新鋪透水磚卡死，老鄰居催促硬撬卡榫，屋主卻顧忌新磚面一再拖延，最
- 2026-12-28 | listening | community_etiquette | Mat Space and Five-Minute Chats: Unwritten Rules at the
- 2026-12-28 | listening | office_project | Ten Minutes Before the Stand-Up: Rail Schedules and Mis
- 2026-12-28 | drama | money_psychology | 威靈頓理髮廳結帳時，退休長輩拿去年預付的十次剪髮卡折抵，才被告知系統故障且附加頭皮洗護另收二十五紐幣加價，只能
- 2026-12-28 | drama | billing_subscription | The Bundle Trap: Unpacking Community Subscriptions in J
- 2026-12-27 | reading | commute_transit | Japan Year-End Blizzard Disruption: Airline Cancellatio
- 2026-12-27 | reading | office_project | Cheaper Models, Cautious Firms: The Paradox Behind Slow
- 2026-12-27 | reading | community_etiquette | Slow Aisles, Full Baskets: The Quiet Trade-Off of Weeke
- 2026-12-27 | listening | commute_transit | Winter Gridlock in Japan: Aviation Recovery and Hub Tra
- 2026-12-27 | listening | general | Aisle Five Triage in Brisbane: Dinner Deals Before the 
- 2026-12-27 | listening | office_project | Last-Minute Pivot in Portland: Triage Before Tomorrow's
- 2026-12-27 | drama | community_etiquette | The December Power Bill: Space Heaters and Split Surcha
- 2026-12-26 | reading | office_project | Out of Sync: Why Cross-Time-Zone Meetings Exhaust Hybri
- 2026-12-26 | reading | general | The Seniorised Entry Level: What 2026 Revealed About AI
- 2026-12-26 | reading | culture_shock | Tap to Tip: How Contactless Readers Are Quietly Reshapi
- 2026-12-26 | listening | general | From Messy Tabs to Clear Handoffs: Rethinking Team Note
- 2026-12-26 | listening | everyday_social | Slow Coffee, Fast Podcasts: Trading Weekend Picks Near 
- 2026-12-26 | listening | office_project | Before the Six O'Clock Cutoff: Negotiating Pay and Scop
- 2026-12-26 | drama | general | Fifty Minutes to the Ferry: Salvaging Saturday in Auckl
- 2026-12-25 | reading | general | Beyond the Welcome Email: How Day-One Tool Access and T
- 2026-12-25 | reading | digital_media | The Fifteen-Second Blur: How Short-Video Feeds Quietly 
- 2026-12-25 | listening | community_etiquette | Flat Whites and Shortcut Paths: Scouting Ponsonby's New
- 2026-12-25 | listening | billing_subscription | Cutover Crisis on Wacker Drive: Patching the Billing Mi
- 2026-12-25 | drama | general | Blue Ticks at Ten Past Nine: Read Receipts and Closing 
- 2026-12-24 | reading | office_project | Holding the Line Politely: Managing Unfunded Scope Cree
- 2026-12-24 | reading | commute_transit | New Timetables, Fewer Familiar Faces: How City Commuter
- 2026-12-24 | listening | community_etiquette | Haggling Over a Cracked Dumbbell Clip in Johannesburg
- 2026-12-24 | listening | office_project | Rehearsing the Annual Appraisal in Manchester
- 2026-12-24 | drama | office_project | Ten Minutes to the Appraisal in Wellington
- 2026-12-23 | reading | office_project | The Eve of the Pivot: Coordinating Cross-Department Bri
- 2026-12-23 | reading | general | No Laptops After 11 AM: The Quiet Renegotiation Over Ca
- 2026-12-23 | reading | general | Shared Notes, Faster Teams: How Lightweight Documentati
- 2026-12-23 | reading | community_etiquette | Saturday Tomatoes and Quiet Corners: Why Local Markets 
- 2026-12-23 | listening | community_etiquette | Yoga Mats and Unspoken Rules in Galway
- 2026-12-23 | listening | office_project | Before the Team Huddle: Travel Rosters and the Spare Pr
- 2026-12-23 | listening | community_etiquette | Cold Radiators and Split Bills in London
- 2026-12-23 | listening | general | Juggling Time Zones Without Losing Friday in Bristol
- 2026-12-23 | drama | everyday_social | Equal Splits and Vet Receipts in Sydney
- 2026-12-23 | drama | social_dilemma | Tourist Tax and the Morning Swim Queue in Austin
- 2026-12-22 | reading | office_project | Beyond the Annual Review: Negotiating Pay and Scope Wit
- 2026-12-22 | reading | culture_shock | No Coins Left: How Street Performers Adapted to a Tap-t
- 2026-12-22 | listening | everyday_social | Flaked Out Again: A Cape Town Backup Braai
- 2026-12-22 | listening | office_project | Sorting Out the Vendor Slip Before Launch in Brooklyn
- 2026-12-22 | drama | general | Two Dashboards, One Missing Tuesday in Boston
- 2026-12-21 | reading | general | Beyond the Welcome Handbook: Account Setup and Team Lun
- 2026-12-21 | reading | general | Seen at 2:14 PM: Why Punctuality and Read Receipts Spli
- 2026-12-21 | listening | everyday_social | Cold Brew, Podcasts, and One Overhyped Tote Bag in Mumb
- 2026-12-21 | listening | office_project | Extra Churn Reports Before Friday in Brisbane
- 2026-12-21 | drama | community_etiquette | Midnight Scales and the Apartment Chat in Bengaluru
- 2026-12-20 | drama | billing_subscription | Forgotten Plans and Morning Swims in Auckland
- 2026-12-20 | drama | general | Flaked Out on Saturday: A Quick Portland Backup Plan
- 2026-12-20 | drama | general | Time Zones, Tea & One Dodgy Invite

### SHARPNESS_ANCHORS (ALL EXAMPLES & HOOK PARENTHETICALS ARE TREATED AS ALREADY USED — CALIBRATION ONLY, DO NOT COPY OR RESKIN)
- **drama / listening (social_dilemma + third_party_squeeze)**: 長途航班放倒椅背的權利大戰：前座堅持這是買票的合法權益、後座打開的筆電螢幕差點被壓裂，空服員夾在中間講哪邊都安撫不了。
- **listening (travel_crisis + countdown_pressure)**: 廉航登機口的尺寸鐵框修羅場：登機箱輪子卡住多出一公分面臨現場八十歐元罰款，登機門只剩十二分鐘關閉，旅客當場把三件大衣往身上套。
- **reading (real_blunder + counterintuitive_mechanism)**: 1999 年火星氣象軌道器因合作團隊沒對齊公制與英制單位而在大氣層燒毀，一點二五億美元蒸發在一個沒有任何複查機制攔住的數字上。
- **reading (architecture_urban + invisible_cost)**: 倫敦 Leinster Gardens 的 23、24 號看起來和左右鄰居一樣，其實只是一面假立面：後面沒有房子，是當年蒸汽地鐵留下的通風缺口。

## System Baseline (`coachProfile: 'full+'` Conversation Mode)
1. **ANTI-LITERAL THINKING**: Silently anticipate stiff Chinglish that a Taiwanese learner would translate first; contrast authentic native idioms/collocations with plain everyday equivalents.
2. **NATURAL TAIWANESE MANDARIN**: All Traditional Chinese translations and explanations MUST sound like everyday Taiwanese spoken Mandarin (never translate "mate" as 「夥伴」).
3. **STRICT ACCENT & LEXICAL ISOLATION**: Differentiate speakers' regions via authentic vocabulary, idioms, and spelling—do NOT restrict casual contractions by region.
4. **CONVERSATIONAL REALISM**: Avoid robotic Q&A symmetry, discourse-marker repetition, or uplifting moral endings; include concrete details (times, prices, tools).
5. **DUAL-LAYER TUTOR DEPTH**: Keep compact UI badges/cues (`acting_cue_zh`, `reason_badge`, `tone_tag`, `mnemonic_zh`) crisp (`<= 35` Traditional Chinese chars), while giving 1v1 tutor diagnostic fields (`why_used_zh`, `anti_literal_tip_zh`, `l2_anti_literal_hint`, `xray_highlights[].note_zh`, `grammar_drills.items[].why_zh`) **60–120 Traditional Chinese chars** covering: ① Chinglish trap -> ② native register/boundary -> ③ natural alternative. Optional `est_minutes` per module (weekday total target 35–55 min).

### TOPIC DEHOMOGENIZATION RULES (MANDATORY)

1. **TOPIC–VOCAB / GRAMMAR DECOUPLING（詞彙與文法嚴禁反向綁架題材）**
   - 主題與場景只由指派的 `Category` 決定。抽到的單字與文法要配合場景使用，可採用它在該領域的自然引申義。
   - **嚴禁**因為抽到商務／消費字彙或委婉語氣文法，就把題材拉回辦公室、帳單、通勤或社區禮儀。
   - 此規則同樣適用於 `words[].exampleEn` 與 `grammar_drills` 例句：情境要分散，不要集中在職場。

2. **DYNAMIC HOOK PROTOCOL（具體化＋守住 `keys[0]` 順序）**
   - 維持 `_angle_card` / `_scene_card` 為該物件的第一個頂層鍵（`keys[0]`）。
   - 在既有欄位之後附加 `topic_hook`（單句，繁中 30–65 字）、`tension_engine`（指派的 id）、`resolution_type`（指派的 `endingVariant` id）。
   - `topic_hook` 必須包含：① 具體的物件、數字、地點或現象；② 依指派的 Tension Engine 呈現張力。
   - 張力**不一定是兩人對立**，也可以是反直覺發現、資訊落差、時間壓力、兩難抉擇或系統失靈。科普、歷史、自然類不要硬編爭執。
   - 同一天五篇的張力形式要有差異；以金錢索賠或費用為核心的最多一篇。
   - Bad Hook（嚴禁）：`兩位旅客禮貌討論搭機禮儀並達成共識。`

3. **ENDING DIVERSITY & ANTI-COZY-RESOLUTION（禁止預設溫和雙贏）**
   - 每一篇必須**嚴格服從** seed 指派的 `Ending / Resolution Variant`。
   - 除非明確抽中 `pragmatic_compromise`，否則**嚴禁**滑回「高情商溝通 → 各自退一步 → 圓滿和解／學到寶貴一課」的安全模板。
   - 若指派為 `botched_lesson` / `unresolved_dilemma` / `absurd_twist` / `firm_boundary`，結尾就必須老實停在損失、僵局、荒謬反轉或硬界線，禁止補一段說教總結強行升華。

4. **DO NOT REUSE — 禁忌清單與換皮禁令**
   - 閱讀 `today_prompt.md` 中的 `DO NOT REUSE (Last 21 Days Taboo List)`。除了不得重複同一主題，也**禁止「換皮重寫」**：只要核心物件、衝突機制或場景屬於同一變體即屬違規（例如有「長途航班放倒椅背」，不得寫「高鐵後座踢椅背」；有「咖啡加列印綁定套餐」，不得寫「串流加健身綁定方案」）。

5. **ALL EXAMPLES ARE CALIBRATION ONLY**
   - 本文件與 `today_prompt.md` 中出現的所有範例情境（包含 `SHARPNESS_ANCHORS`、`Hook Direction` 括號例子、教學示範句）一律視為已用過，只參考細節密度與講解品質，嚴禁照抄或換皮。

6. **1v1 TUTOR FEW-SHOT QUALITY BAR (Apply across Reading / Listening / Drama)**:
   - **Reading `anti_literal_tip_zh`**:
     - ❌ Textbook: `"leave 後面受詞補語要用過去分詞 exposed 表被動。"`
     - ✅ 1v1 Tutor: `"台灣人常直譯成 make commuters feel no protection，又長又像翻譯腔；英文用 leave + 人 + exposed，一個過去分詞就把『被丟在沒有遮蔽的處境』畫面精準立起來，新聞評論極高頻。"`
   - **Listening `connected_speech` (bind acoustic rule to speaker's accent)**:
     - ❌ Generic: `"sort it out 連音唸很快要注意聽。"`
     - ✅ 1v1 Tutor: `"phrase": "sort it out", "sound_hint": "/ˈsɔːtɪtaʊt/ vs /ˈsɔːrɾɪɾaʊt/", "tip_zh": "英式 en-GB 把 sort 的 r 吃掉拉長母音 /ɔː/，尾音 t 緊黏 it out；若用美式耳等捲舌 r 與閃音 /ɾ/ 極易整組漏聽。"`
   - **Drama `l2_anti_literal_hint`**:
     - ❌ Generic: `"這裡不要直譯中文，要用 play it by ear。"`
     - ✅ 1v1 Tutor: `"別把『到時候看情況再說』直譯成 look at the situation then decide！母語者遇到行程還沒定案一律丟 Let's play it by ear，語氣輕鬆又不把話說死。"`

7. **CATEGORY OVERRIDES PERSONA SETTING**
   - `Persona Dynamic` 只代表說話者的身分與個性，不代表場景。場景以 `Category` 為準。
   - 身分與場景不搭時，讓角色以下班、旅行、旁觀或朋友轉述等身分接觸主題，不可為了配合角色而改掉主題。

8. **QUALITY CHECK BEFORE OUTPUT（輸出前必做常識與自然度自檢）**
   - 同一包的五篇標題句型要有變化，**最多一個**以數字或年份開頭。
   - 同一包**最多兩篇**以「發現隱藏規則／背後真相」推動劇情，其餘須靠時間壓力、資源取捨、機制拆解或人際拉鋸推進。
   - 文法與指定單字以**母語自然度為先**；若某句話為了硬塞文法或單字而顯得書面拗口、母語者不會這樣說，必須改寫或換成自然表達。
   - 技術機制、歷史年代與工具用途必須合理（例如 1970 年代工業銘牌用鋼印而非雷射雕刻、鉛筆不能「印」牌子）。**預設為虛構情境**：不限制戲劇細節，只需確保故事內部因果與物理邏輯說得通；寫**真實科普／歷史／建築（或 `NEWS MODE`）**時，能搜尋查證才寫確切事件與年代，不確定的細節直接省略或改用通稱，不要把不同城市或時代混寫成單一敘述。
   - `topic_hook` 裡的數字、比例與事實必須與內文／對話 100% 一致（若內文修改了金額或情節，必須回頭同步 `topic_hook`）。
   - 聽力填空題（`ielts_notes.bullets`）的整句敘述（`prefix + blank_answer + suffix`）必須忠實符合原文主詞與歸屬關係，不可張冠李戴。
   - 文法 `fix` 題的 `wrong_en` 必須是**確定不合文法或語意錯誤**的句子（不可拿本身合文法的句子硬判成錯）。
   - **禁止硬塞詞彙／慣用語與誤標地區**：`target_words`、`core_idiom` 與 `tone_tag` 若放進當下情節會語義走樣（例如把成本加成 `markup` 混作結帳臨時加價 `surcharge`、把 `give it a crack` 硬接不合邏輯的工具，或把通用強調語 `flat out of time` 誤標為特定地區俚語），寧可改寫受詞／換表達，不可硬貼。
   - **動詞搭配與器物一致性**：具體動作動詞須符合常識（`draft` / `write in pencil`，不用 `print in pencil`）；若劇情要玩「誤認器物 A 其實是 B」的反轉，必須在台詞點明誤認來源，否則統一器物名稱。
   - **中譯諧音與道具統一**：校對常見諧音錯字（例如「逼」儲值卡→「嗶」儲值卡）與道具名詞前後一致（感應儲值卡 vs. 剪格紙卡）。

9. **TEACHING-SENTENCE SAFETY（僅限教學句與考試版範例）**
   - `xray_sentences`（含 `sentence_evolution`、`portable_examples`）、`recall_drills`、`grammar_drills` 的示範句與正解，以及 `read_to_speak_models.exam`，只用標準、無爭議、可直接用於多益或雅思的句型；時間片語須與時態相配（例如 `By + 過去時間點` 多配過去完成式或狀態描述，背景進行＋突發事件改用 `In / One [時間]`）。有疑慮時**優先改選別句**；若改寫原句，須同步更新 `paragraphs`、`sentences`、`recall_drills` 與 `grammar_tip_zh`。
   - `formula` 只寫可安全套用的通用結構，不包含該句特有或有爭議的用法。
   - 俚語、地區用法與修辭性寫法可出現在聽力與短劇，但須在解析欄位（如 `xray_highlights[].note_zh`、`bonus_idioms[].zh`、`l2_anti_literal_hint`）註明是口語或地區用法。
   - 搭配詞不確定是否常見時，改用較常見的說法。
   - 不使用「考試最愛考」「高分必備」「出現頻率最高」「必考」這類無法查證的說法；改用「常見考點」「易混淆陷阱」或具體說明該結構的功能。
   - 以上限制不影響題材、情節與對話語氣，不要因此寫得保守平淡。

---

## 1. Readings (`readings[]` × 2)

### Shared Reading Rules (Apply to BOTH R1 & R2)
1. **ANGLE CARD FIRST**: Fill `_angle_card` first, then write `sentences`, and place `summary_zh` AFTER `sentences`. Do NOT output `paragraphs` or `meta_tags`.
2. **CHUNKS & ALIGNMENT**: Attach punctuation to the END of each chunk so `chunks.join(" ")` reconstructs the exact sentence. Mark ONLY core S+V chunk(s) in `core_idx` (never all chunks). `lit_zh` must have exactly `chunks.length - 1` slashes (`/`). Set `nat_zh: null` if virtually identical to `lit_zh`.
3. **HIGHLIGHTS & QUESTIONS**: Output 6–10 high-value `highlights` (no A1 function words) with `roles` from `["blocker", "glossary", "collocation", "curated"]` (2–3 `blocker`, 4–6 `curated` with `casual_alt`, `reason_badge`, `why_used_zh`; include `lemma` if inflected). Set `grammar_node_id: null` unless the phrase itself directly demonstrates the target grammar structure (do NOT copy-paste `grammar_ids[0]` onto unrelated vocabulary). For `B1` readings, keep C1/rare collocations to **<= 2** per passage with context clues. For `questions`, output 0-based `answerIndex` (balanced across A/B/C/D), `evidence_sentence_idx`, and verbatim `evidence_quote`.
4. **R1 X-RAY 3-STEP EVOLUTION (Anti-Laziness)**: Output 3–4 `xray_sentences` (0-based `sentence_idx`). `sentence_evolution.mid_version` MUST be a **structural/clause upgrade** from `basic_version` (e.g. combining clauses, adding participial/relative/concessive structure—NEVER just swapping synonyms while keeping the same syntax) AND must differ from both `basic_version` and the original sentence. Provide exactly 2 `upgrade_steps_zh` and optional `word_order_restore_zh`.
5. **R2 RECALL DRILLS (MANDATORY, 3 items per reading)**:
   - `prompt_zh`: Natural Taiwanese Mandarin full sentence (taken from `nat_zh`, **STRICTLY NO `/` slashes**).
   - `answer_en`: Verbatim equal to `sentences[sentence_idx].chunks.join(' ')`.
   - `key_chunks`: **2–4** multi-word key phrases/collocations from `answer_en`.
   - `scaffold_en`: For Q1 & Q2, blank out ONLY those `key_chunks` with `___` (must contain `___`, keep function words/anchor frame visible); for Q3, set `"scaffold_en": null`.
   - At least **2** of the 3 `recall_drills` MUST overlap with `xray_sentences[].sentence_idx`.
6. **R5 READ-TO-SPEAK (Anti-Laziness)**:
   - `read_to_speak_starter`: Use `[中文槽]` placeholders ONLY (NEVER `...`).
   - `read_to_speak_models`:
     - `casual`: 2 short spoken sentences (`<= 14` words each) using everyday conversational moves (e.g. `["直覺反應", "生活例子"]`).
     - `exam`: 2–3 structured formal sentences (**28–50 words total**) using real analytical moves (e.g. `["讓步", "核心觀點", "機制/後果"]`)—NOT a word-for-word synonym swap of `casual`. Every phrase listed in `used_collocations` MUST actually appear inside `models.exam.en`.

8. **GRAMMAR TAGGING DISCIPLINE (`G01–G27` vs `M01–M03`)**:
   - `sentences[].g` defaults to **syntax structures `G01–G27`** ONLY (0–2 most salient per sentence).
   - Add **`M01`** (articles/countability), **`M02`** (pronoun reference/`one` vs `that`), or **`M03`** (preposition meaning/transitivity/`to + V-ing`) **only** when a high-value, counter-intuitive trap appears (e.g. *This widening gap*, *contribute to V-ing*, *a number of*). Do NOT spam `M01–M03` on routine articles/prepositions.

### R1 (DAILY · B1 · **260-350 words**)
- Topic / Angle: 跨文化衝擊與地方潛規則（由 AI 動態生成具體鉤子）
- Category: [culture_shock] 跨文化衝擊與地方潛規則
- Hook Direction (括號內例子均視為已用過，僅校準具體度，嚴禁模仿或換皮): 聚焦「照母國常識做卻當場社死或踩雷」的具體規則反差（如結帳小費平板壓力、餐桌規矩、公共場所沉默規範、時間觀誤讀）。 (Avoid clichés: 異國咖啡廳閒聊天氣、籠統讚美多元文化)
- Tension Engine: [unintended_backfire] 好心／優化反而搞砸 — 原本為了省錢、提高效率、保護某物或討好用戶的善意設計，卻觸發意料之外的負面連鎖效應。
- Ending / Resolution Variant: [partial_damage_control] 止血而非雙贏 — 承認完美方案不存在，改呈現實務上「如何在兩個都不理想的結果中選較不痛的那個」來止血。
- CEFR Profile (from config.js): avg sentence length ~12-18 words · register `general_natural` · max phrasal verbs 3
- Target Grammar Node: G20 (學術與職場委婉語氣 (Hedging))
- Avoid Overlapping Recent Titles: Hands Off the Card: The Automation Trust Gap | Unblocking the Pipe, Missing the Cause: The CREST-H Rethink | Winners and Questions: The Growing Split Inside AI Infrastructure | Mudbrick Rooms Beneath Dendera: A Forgotten Everyday Quarter | When a Smart Thermostat Kept a Greenhouse Chilled All Winter
- **Required Spiral Review Words (weave naturally & list in `review_hits[]`)**: cutoff, linger
- Instruction:
  Generate a DAILY reading passage (B1 level, STRICTLY **260-350 words**, 3-4 paragraphs).
  Style: crisp magazine-style feature essay spanning science, history, ecology, urban design, physiology, or cultural paradoxes. Questions: 2-3 engaging comprehension MC questions testing main idea and nuance.
  Ground the angle in "跨文化衝擊與地方潛規則（由 AI 動態生成具體鉤子）" and naturally illustrate [G20] 學術與職場委婉語氣 (Hedging).

### R2 (IELTS · B2+ · **350-480 words**)
- Topic / Angle: 金錢心理、定價陷阱與風險盲區（由 AI 動態生成具體鉤子）
- Category: [money_psychology] 金錢心理、定價陷阱與風險盲區
- Hook Direction (括號內例子均視為已用過，僅校準具體度，嚴禁模仿或換皮): 剖析具體消費或風險行為背後的心理偏誤（價格錨點、湊免運進度條、沉沒成本不肯停損、二手來源鑑定、保固耗損文字遊戲、交易程式失控）。 (Avoid clichés: 存錢很重要的理財雞湯、重複舊的心理帳戶專案預算範例)
- Tension Engine: [status_reversal] 權力／身分／預期反轉 — 開場佔盡優勢或看似理直氣壯的一方，在中後段因一個具體證據或內行細節被逆轉，局勢翻盤。
- Ending / Resolution Variant: [firm_boundary] 明確劃清界線／各自退場 — 紀錄一方在評估代價後果斷止損或拒絕妥協，即使關係因此降溫也維持原則。
- CEFR Profile (from config.js): avg sentence length ~16-25 words · register `editorial_nonfiction` · max phrasal verbs 5
- Target Grammar Node: G03 (完成式時間軸 (have/had + p.p.))
- Avoid Overlapping Recent Titles: Hands Off the Card: The Automation Trust Gap | Unblocking the Pipe, Missing the Cause: The CREST-H Rethink | Winners and Questions: The Growing Split Inside AI Infrastructure | Mudbrick Rooms Beneath Dendera: A Forgotten Everyday Quarter | When a Smart Thermostat Kept a Greenhouse Chilled All Winter
- **Required Spiral Review Words (weave naturally & list in `review_hits[]`)**: deplete, transparent
- Instruction:
  Generate a IELTS reading passage (B2+ level, STRICTLY **350-480 words**, 3-4 paragraphs).
  Style: IELTS Academic/General reading passage with clear argumentative structure. Questions: 3 questions including at least 1 TFNG (TRUE/FALSE/NOT GIVEN) and paraphrase traps.
  Ground the angle in "金錢心理、定價陷阱與風險盲區（由 AI 動態生成具體鉤子）" and naturally illustrate [G03] 完成式時間軸 (have/had + p.p.).

---

## 2. Listenings (`listenings[]` × 2)

### Shared Listening Rules (Apply to BOTH L1 & L2)
1. Fill `_scene_card` FIRST; keep speakers' ages, roles, and relationship 100% consistent.
2. Open straight into concrete action/detail, escalate via the Tension Engine, and close strictly per the Ending / Resolution Variant; avoid repeating the same discourse-marker opener across turns (max 1 turn).
3. Each segment includes `zh` (everyday Taiwanese Mandarin) and `cloze_words` (2–3 exact 1-to-3-word verbatim substrings from `text`). Do NOT output `cloze_template` or `meta_tags`.
4. Every `exact_quote` in `xray_highlights` MUST appear VERBATIM inside its `seg_id` text.
5. Output 0-based `answerIndex` on `toeic_questions` and `part5_quiz` (balanced across options). **TOEIC track (`L1`) MUST include at least 1 `part5_quiz` item inside `segments[]`**.
6. Include `real_life_uses` (2–3 high-utility expressions with 2-line mini-dialogue), `connected_speech` (bind specific linking/assimilation/weak-form phenomenon to speaker's accent), and `turning_points`.
7. **EXACT DAILY LISTENING FIELD NAMES (DO NOT mix with Weekend `sets[]` schema!)**:
   - `speakers`: OBJECT keyed by `A`/`B` (NOT an array!): `{ "A": { "name": "...", "accent": "en-US", "accent_label": "🇺🇸 美國" }, "B": { "name": "...", "accent": "en-GB", "accent_label": "🇬🇧 英國" } }` (and `segments[].speaker` uses `"A"` or `"B"` or matches speaker key).
   - `ielts_notes` (**MANDATORY for non-TOEIC tracks like `CASUAL` / `IELTS`**; bullets MUST be objects, NOT strings!):
     `{ "topic_heading": "...", "bullets": [{ "b_id": "B1", "prefix": "... ", "blank_answer": "word", "accepted_variants": ["variant"], "suffix": " ...", "answer_seg_id": "s2" }] }`
   - `xray_highlights`: `[{ "seg_id": "s1", "type": "signpost|trap|paraphrase", "exact_quote": "...", "note_zh": "..." }]` (**use `note_zh`, NOT `tip_zh`!**)
   - `connected_speech`: `[{ "phrase": "...", "sound_hint": "/.../", "tip_zh": "..." }]` (**use `tip_zh` + `sound_hint`, NOT `tip`!**)
   - `real_life_uses`: `[{ "phrase": "<verbatim idiom/collocation>", "meaning_zh": "<3-8字繁中>", "tone_tag": "<語氣定位 ≤15字>", "plain_alt": "<everyday plain alternative>", "prompt_en": "<short A line>", "prompt_zh": "<自然繁中>", "reply_en": "<natural B reply using phrase>", "reply_zh": "<自然繁中>" }]`
   - `turning_points`: `[{ "signal": "<exact turning/self-correction cue>", "explanation_zh": "<考點或語氣轉折解析>" }]`
   - `toeic_questions`: `[{ "q_id": "Q1", "question": "...", "options": ["...","...","...","..."], "answerIndex": 0, "answer_seg_id": "s1" }]`

### L1 (TOEIC · B1)
- Speakers & Accents: Declan (en-GB) & Freya (en-AU)
- Setting / City: London (ground everyday details in this city naturally)
- Persona Dynamic: 餐廳主廚（34–46歲）（傾向緩和氣氛） vs. 外送／快遞員（22–45歲）（實事求是直說）
- Subtle Communication Style (optional, avoid national stereotypes): Freya (溝通偏好：講話直爽不拘小節、不愛過度客套)
- Topic / Angle: 幕後職人、技術故障與非白領現場（由 AI 動態生成具體鉤子）
- Category: [backstage_craft] 幕後職人、技術故障與非白領現場
- Hook Direction (括號內例子均視為已用過，僅校準具體度，嚴禁模仿或換皮): 徹底跳脫白領辦公室！設定在餐廳後廚、博物館庫房、劇院後台、維修站、拍賣／二手古物店、物流倉儲、獸醫診間等真實作業現場，帶有硬體故障或專業攻防。 (Avoid clichés: 把背景換成辦公室開會、寫成毫無專業細節的泛泛抱怨)
- Tension Engine: [rule_loophole] 規則漏洞／文字遊戲 — 衝突圍繞一條字面寫得很清楚、實際執行卻荒謬或卡死的條款／定義（保固除外條款、尺寸標準、退換資格、合約附註）。
- Ending / Resolution Variant: [unresolved_dilemma] 無標準答案的兩難 — 雙方各自講完最有力的理由後仍無法說服彼此，對話收在僵持或「這題真的無解」的沉默張力裡。
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): pop over (en-GB) | flat out (en-AU) | take it on board (en-GB) | give it a crack (en-AU)
- Target Grammar Node: G12 (讓步與對比結構 (While / Whereas))
- Avoid Overlapping Recent Titles: Hidden Switches in Bengaluru: Living Inside a Quiet-Tech Home | Hidden Fees in Boston: When an AI Itinerary Hits Reality | Shelf Discovery at 5:52 PM: Grabbing the Wrong Sourdough in Austin | The Wellness Rail Park in Brisbane: Blocked by a Rule Loophole | Tipping the Wrong Boots in Austin: Nine Minutes to Closing
- **Required Spiral Review Word (weave naturally & list in `review_hits[]`)**: stewardship
- Instruction:
  Generate a realistic TOEIC listening dialogue (B1 level) between Declan and Freya.
  Format: TOEIC Part 3 dialogue (4 segments, ~60-80 words each) with 3 challenging MC questions testing paraphrase & trap reversal (wrong options must reference details mentioned in the audio that were corrected or rejected).
  Ground in "幕後職人、技術故障與非白領現場（由 AI 動態生成具體鉤子）" (餐廳主廚（34–46歲）（傾向緩和氣氛） vs. 外送／快遞員（22–45歲）（實事求是直說）) and naturally weave in [G12] 讓步與對比結構 (While / Whereas).

### L2 (CASUAL · B2)
- Speakers & Accents: Sam (en-GB) & Nolan (en-IE)
- Setting / City: Edinburgh (ground everyday details in this city naturally)
- Persona Dynamic: 博物館策展人（36–48歲）（講話直接不繞彎） vs. 社區活動年輕企劃（24–32歲）（比較禮貌委婉）
- Subtle Communication Style (optional, avoid national stereotypes): Nolan (溝通偏好：善用輕鬆自嘲或簡短故事緩和尷尬氣氛)
- Topic / Angle: 冷門歷史事件、誤判與時代趣聞（由 AI 動態生成具體鉤子）
- Category: [history_story] 冷門歷史事件、誤判與時代趣聞
- Hook Direction (括號內例子均視為已用過，僅校準具體度，嚴禁模仿或換皮): 鎖定單一具體歷史插曲、地圖陷阱、制度烏龍、發明意外或荒謬誤判，講清楚當時資訊落差與後續連鎖反應。 (Avoid clichés: 泛談歷史很重要、沒有具體人物或事件年代的教科書總述)
- Tension Engine: [info_asymmetry] 資訊不對稱 — 關鍵事實只有一方知道（或直到後段才揭露），導致前期雙方基於不同前提做判斷或誤判彼此動機。
- Ending / Resolution Variant: [botched_lesson] 徹底搞砸的真實教訓 — 沒有神奇補救！對話結束時問題確實沒救回來，留下真實代價、尷尬或硬著頭皮接受損失的苦笑。
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): pop down (en-IE) | sort it out (en-IE) | keep tabs on (en-IE) | dead right (en-IE)
- Target Grammar Node: G23 (進階關係詞與長句銜接)
- Avoid Overlapping Recent Titles: Hidden Switches in Bengaluru: Living Inside a Quiet-Tech Home | Hidden Fees in Boston: When an AI Itinerary Hits Reality | Shelf Discovery at 5:52 PM: Grabbing the Wrong Sourdough in Austin | The Wellness Rail Park in Brisbane: Blocked by a Rule Loophole | Tipping the Wrong Boots in Austin: Nine Minutes to Closing
- **Required Spiral Review Word (weave naturally & list in `review_hits[]`)**: alienate
- Instruction:
  Generate a realistic CASUAL listening dialogue (B2 level) between Sam and Nolan.
  Format: Authentic native speaker spoken dialogue (4 natural segments, ~45-55 words each, with 4-5 dictation blanks; let topic_hook, city, and personas decide the physical setting). Put key spoken phrasal verbs / linked chunks into ielts_notes.bullets blanks, linking/idiom/nuance tips in xray_highlights ("trap" for reductions, "signpost" for transitions, "paraphrase" for idioms), and 2-3 MC questions in "toeic_questions" (0-based "answerIndex").
  Ground in "冷門歷史事件、誤判與時代趣聞（由 AI 動態生成具體鉤子）" (博物館策展人（36–48歲）（講話直接不繞彎） vs. 社區活動年輕企劃（24–32歲）（比較禮貌委婉）) and naturally weave in [G23] 進階關係詞與長句銜接.

---

## 3. Micro-Drama (`dramas[]` × 1)
### D1 (實境／高張力微短劇 · B1)
- Speakers & Accents: Role A = Clara (en-IN), Role B = Phoebe (en-GB)
- Setting / City: Bengaluru (ground everyday details in this city naturally)
- Persona Dynamic: 常飛科技業顧問（33–42歲）（講話直接不繞彎） vs. 甲方窗口（30–45歲）（比較禮貌委婉）
- Topic / Angle: 真實商業、工程或營運翻車案例（由 AI 動態生成具體鉤子）
- Category: [real_blunder] 真實商業、工程或營運翻車案例
- Hook Direction (括號內例子均視為已用過，僅校準具體度，嚴禁模仿或換皮): 以一個真實或高度寫實的失誤為核心（單位換算失誤、自動化規則失控、標錯價格、供應鏈連鎖停擺、安全檢查被忽略），強調原因鏈與真實損失。 (Avoid clichés: 無事發生的流程檢討、最後奇蹟補救零損失)
- Tension Engine: [sunk_cost_escalation] 沉沒成本越陷越深 — 主角或團隊因為已經投入太多時間、金錢或面子，明知繼續撐下去會更慘，卻仍難以立刻停損。
- Ending / Resolution Variant: [absurd_twist] 帶點荒謬感的烏龍反轉 — 在結尾拋出荒謬但合乎前文伏筆的冷反轉（例如查了半天才發現搞錯根本對象或規則自打臉）。
- Positive Regional Idiom Candidates (pick 1-2 if natural, optional): sorted (en-GB) | straightforward (en-GB) | ring a bell (en-GB) | bit of a faff (en-GB)
- Target Grammar Node: G20 (學術與職場委婉語氣 (Hedging))
- Avoid Overlapping Recent Titles: Two Bottles, One Track: Hydration Rules in Manchester | Four Easy Splits in Portland: The Pay-Later Trap | Scrubbed Clean in Portland: The Lamp That Lost Its Value | Export Hype in Brooklyn: Appraising Two Legacy Server Boards | Quiet Lawn or Step-Free Path: Caught Between Two Neighbours in London
- **Required Spiral Review Word (weave naturally & list in `review_hits[]`)**: recurring
- Instruction:
  Write a lively, ultra-natural English micro-drama dialogue (B1 level, exactly 6 dialogue turns alternating A, B, A, B..., total ~80-110 English words).
  Ground the scene in "真實商業、工程或營運翻車案例（由 AI 動態生成具體鉤子）" (常飛科技業顧問（33–42歲）（講話直接不繞彎） vs. 甲方窗口（30–45歲）（比較禮貌委婉）). Pick 3 practical B1–B2 target_words (outside the excluded normKeys below) and concentrate them in Speaker B (Phoebe), who MUST also naturally use [G20] 學術與職場委婉語氣 (Hedging) at least twice.
  DRAMA RULES:
  1. Fill "_scene_card" FIRST; place "episode_summary" (under 90 Chinese chars) AFTER "dialogue".
  2. Open straight into concrete action/detail, escalate via the Tension Engine, and close strictly per the Ending / Resolution Variant; avoid repeating the same discourse-marker opener across turns (max 1 turn).
  3. Pick 1 core spoken reaction from Role B as "core_idiom" AND 1-2 verbatim colloquialisms in "bonus_idioms" (exact casing from "dialogue[].en").
  4. Role A lines: fill "emotion_zh" only, set "acting_cue_zh": "" and "l2_anti_literal_hint": "". Role B lines: fill concrete "acting_cue_zh" (emotion, pace, stressed words) and "l2_anti_literal_hint".
  5. Include "bonus_improv_line" spoken by Speaker A at the end.
  6. Omit "used_target_words", "used_target_idioms", "has_target_grammar", and "meta_tags".

---

## 4. Grammar Drills (`grammar_drills[]` · R3 & R4/D3)
- **MANDATORY TOP-LEVEL ARRAY**: Must cover **100% union** of today's `grammar_ids` across `readings`, `listenings`, and `dramas`.
- Per node:
  - `logic_zh` (`60–110` chars): Core grammatical mechanism explaining WHY native speakers structure it this way vs. Taiwanese L1 habits.
  - `mnemonic_zh`: Punchy **8–16 char** memory slogan (hard cap `<= 25` chars; avoid bland prose).
  - `linked_refs` (`>= 1`): Point to today's actual sentence/segment (`{ "module": "reading|listening|drama", "index": 0, "sentence_idx": 0 }`).
  - `items` (2–3 items mixing `fix`, `choose`, `rewrite`): Give each `why_zh` **50–100 chars** diagnosing the L1 blindspot and the grammar boundary. For `fix`, `error_span` MUST be a verbatim substring of `wrong_en`. For `choose`, `stem_en` MUST contain `___`, and **vary `answerIndex` across A/B/C/D** (never put all answers in index 0).


---

## 5. New Vocabulary (`words[]` · Optional 0–15 B1–C1 Words · R7)
- **OPTIONAL (default `[]` or `3–5` focal words)**: Learners collect contextual words/chunks directly from readings, listenings, and dramas; do NOT pad extra disconnected words just to hit a quota. Focus AI quality budget on passage depth, dialogues, `highlights`, and `xray_sentences`.
- If you include words (up to **15**), keep them practical B1–C1 (~70% B1, ~20% B2, ~10% C1; NEVER A1–A2; omit `srsBox`/`nextReviewDate`/`modeLevel`).
- `register` MUST be one of `"口語" | "通用" | "正式"`.
- `synonyms`: **0–2** words strictly syntactically substitutable into `exampleEn` without breaking grammar or nuance; leave `""` if no true drop-in synonym exists (never force a rough match).
- `confusables`: Provide on **at least 4 words** in the pack (`word`, `diff_zh` `50–100` chars contrasting collocation/register boundary, `wrong_en`, `right_en`), plus optional `upgrade_from`. Only fill `wrong_en` / `right_en` when `wrong_en` is genuinely incorrect (collocation/grammar error); for nuance-only pairs where both sentences are valid, leave `wrong_en: ""` and `right_en: ""` and explain the nuance solely in `diff_zh`.
- **R6 Spiral Review Exclusion**: NEVER place any of today's `reviewWords` (recurring, cutoff, linger, deplete, transparent, stewardship, alienate) into `words[]`.
- **STRICT DEDUP — Do NOT include any of these existing normKeys**:
  receipt, etiquette, renegotiate, courtesy, align, unwritten, commuter, timetable, fare, amend, flaw, haggle, appraisal, workload, scope creep, concession, transparent, stipulate, fatigue, algorithm, fragment, scroll, onboarding, permission, sidelines, outage, patch, shortcut, acknowledge, understatement, preset, fleeting, displace, agile, cohort, hollow out, push back, cutoff, payroll, bail out, itinerary, refundable, linger, stall, savor, hesitant, skepticism, vulnerable, comprehensive, triage, revamp, bargain, surcharge, itemized, unwind, drift, anchor, tweak, buffer, bundle, perk, clutter, tactful, waive, embark, entice, ordinance, enforce, backfire, retrofit, seep, latch, corrode, inscribe, authentic, upfront, markup, hasty, nausea, cramp, dilute, deplete, mask, bland, subtle, soggy, declare, detour, accessible, feasible, alienate, restrict, supply chain, bottleneck, enforcement, overtourism, ecosystem, stewardship, caution, appraise, provenance, premium, workaround, blunder, battered, patina, resale, varnish, rogue, sprawling, scrutiny, outlay, instalment, overdraft, backfill, reopen, absorb, delegation, quota, slosh
