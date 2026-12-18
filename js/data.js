/* ============================================================================
   Dual-Track English OS v6 — Rich Offline Seed Data & Demo Modules
   ============================================================================ */
window.DTData = (() => {
  const A1_A2_BLOCKLIST = new Set([
    'apple','book','cat','dog','good','bad','happy','sad','big','small','hot','cold',
    'go','come','make','do','have','get','important','nice','very','many','much',
    'people','time','day','work','home','food','water','car','house','friend',
    'family','school','money','year','week','month'
  ]);

  const INITIAL_TODAY_WORDS = [
    { word: "figure out", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to finally understand or solve something", zhDef: "搞懂、想出辦法", collocation: "figure out a workaround", synonyms: "understand ➔ figure out (口語) / determine (正式)", exampleEn: "Give me an hour—I'll figure out why the report numbers don't match.", exampleZh: "給我一小時，我會搞懂為什麼報表數字對不上。" },
    { word: "catch up", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to reach the same level or get updated", zhDef: "趕上進度、同步近況", collocation: "catch up on emails", synonyms: "update ➔ catch up (口語) / bring up to speed", exampleEn: "I took two days off, so I'm still catching up on Slack messages.", exampleZh: "我請了兩天假，現在還在努力把 Slack 訊息補看完。" },
    { word: "turn down", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to politely refuse an offer or request", zhDef: "婉拒、拒絕", collocation: "turn down a job offer", synonyms: "refuse ➔ turn down (口語) / decline (正式)", exampleEn: "She turned down the offer because the commute was over an hour each way.", exampleZh: "她婉拒了那個工作機會，因為單程通勤就要一小時以上。" },
    { word: "deadline", pos: "n.", level: "B1", track: "TOEIC", register: "通用", enDef: "the latest time something must be finished", zhDef: "截止期限", collocation: "meet a tight deadline", synonyms: "due date ➔ tight deadline / cutoff (正式)", exampleEn: "Honestly, we can hit Friday's deadline if we skip the extra slides.", exampleZh: "老實說，如果把多餘的簡報頁省掉，我們趕得上週五的死線。" },
    { word: "budget", pos: "n./v.", level: "B1", track: "TOEIC", register: "通用", enDef: "the money set aside for a specific plan", zhDef: "預算、編列預算", collocation: "stay within budget", synonyms: "money plan ➔ budget / funding allocation (正式)", exampleEn: "We're running a bit tight on budget this quarter, so let's keep travel minimal.", exampleZh: "這季預算有點緊，所以差旅能省就省吧。" },
    { word: "commute", pos: "v./n.", level: "B1", track: "IELTS", register: "通用", enDef: "to travel regularly between home and work", zhDef: "通勤", collocation: "a brutal daily commute", synonyms: "go to work ➔ commute / daily transit (正式)", exampleEn: "Cutting out a two-hour commute honestly gave me my evenings back.", exampleZh: "省掉兩小時通勤，老實說真的把晚上還給我了。" },
    { word: "depend on", pos: "phr. v.", level: "B1", track: "IELTS", register: "通用", enDef: "to be decided by or rely on something", zhDef: "取決於、依賴", collocation: "heavily depend on", synonyms: "need ➔ depend on / be contingent on (正式 C1)", exampleEn: "Whether we launch next week really depends on how QA goes tomorrow.", exampleZh: "下週能不能上線，真的取決於明天測試順不順利。" },
    { word: "afford", pos: "v.", level: "B1", track: "IELTS", register: "通用", enDef: "to have enough money or time for something", zhDef: "負擔得起", collocation: "can't afford to miss", synonyms: "pay for ➔ afford / sustain the cost of (正式)", exampleEn: "With rent jumping again, young folks can barely afford to live near downtown.", exampleZh: "房租又漲一波，年輕人幾乎負擔不起住在市中心附近。" },
    { word: "efficient", pos: "adj.", level: "B1", track: "TOEIC", register: "通用", enDef: "getting good results without wasting time", zhDef: "有效率的", collocation: "a more efficient workflow", synonyms: "fast ➔ efficient / streamlined (進階)", exampleEn: "Batching all my replies twice a day turned out to be way more efficient.", exampleZh: "把所有回覆集中成一天兩次處理，結果有效率多了。" },
    { word: "feedback", pos: "n.", level: "B1", track: "TOEIC", register: "通用", enDef: "helpful comments on how to improve", zhDef: "回饋意見、建議", collocation: "get honest feedback", synonyms: "opinion ➔ feedback / constructive critique (正式)", exampleEn: "Mind taking a quick look at my draft and giving me some honest feedback?", exampleZh: "介意快速看一下我的草稿，給我一點老實的建議嗎？" },
    { word: "habit", pos: "n.", level: "B1", track: "IELTS", register: "通用", enDef: "something you do regularly, often automatically", zhDef: "習慣", collocation: "break a bad habit", synonyms: "routine ➔ habit / ingrained behavior (C1)", exampleEn: "Checking my phone the second I wake up is the hardest habit to break.", exampleZh: "一醒來馬上滑手機是最難戒掉的習慣。" },
    { word: "flexible", pos: "adj.", level: "B1", track: "TOEIC", register: "通用", enDef: "able to adjust easily to changes", zhDef: "彈性的、靈活的", collocation: "flexible working hours", synonyms: "easy to change ➔ flexible / adaptable", exampleEn: "I'm pretty flexible on Thursday—just shoot me a calendar invite whenever.", exampleZh: "我週四時間蠻彈性的，隨時丟個行事曆邀請給我就好。" },
    { word: "convenient", pos: "adj.", level: "B1", track: "IELTS", register: "通用", enDef: "easy to use and saving time or effort", zhDef: "方便的、便利的", collocation: "super convenient for", synonyms: "easy ➔ convenient / accessible", exampleEn: "Food delivery is super convenient, though those service fees add up fast.", exampleZh: "外送超級方便，但那些服務費累積起來也超快。" },
    { word: "cut down on", pos: "phr. v.", level: "B1", track: "IELTS", register: "口語", enDef: "to reduce the amount of something you use", zhDef: "減少、縮減用量", collocation: "cut down on screen time", synonyms: "use less ➔ cut down on (口語) / curb (正式)", exampleEn: "I'm trying to cut down on coffee after 2 p.m. so I actually sleep well.", exampleZh: "我正試著下午兩點後少喝咖啡，這樣晚上才睡得好。" },
    { word: "come up with", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to think of a fresh idea or solution", zhDef: "想出點子／方案", collocation: "come up with a backup plan", synonyms: "think of ➔ come up with (口語) / devise (正式)", exampleEn: "Let's brainstorm for ten minutes and come up with a simpler onboarding flow.", exampleZh: "我們腦力激盪十分鐘，想出一個更簡單的新手引導流程吧。" },
    { word: "worthwhile", pos: "adj.", level: "B1", track: "IELTS", register: "通用", enDef: "useful and worth the time spent", zhDef: "值得花時間心力的", collocation: "a worthwhile investment", synonyms: "good value ➔ worthwhile / rewarding", exampleEn: "Spending twenty minutes reviewing notes at night is honestly super worthwhile.", exampleZh: "晚上花二十分鐘複習筆記，老實說超級值得。" },
    { word: "reliable", pos: "adj.", level: "B1", track: "TOEIC", register: "通用", enDef: "consistently good and able to be trusted", zhDef: "可靠的、穩定的", collocation: "a reliable backup supplier", synonyms: "safe ➔ reliable / dependable", exampleEn: "We need a reliable internet backup before we run another live webinar.", exampleZh: "下次辦線上研討會前，我們需要一條可靠的備援網路。" },
    { word: "put off", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to delay doing something until later", zhDef: "拖延、推遲", collocation: "stop putting it off", synonyms: "delay ➔ put off (口語) / postpone / defer (正式)", exampleEn: "I kept putting off my dentist appointment until my tooth actually started hurting.", exampleZh: "我一直拖著不預約牙醫，結果拖到牙齒真的開始痛。" },
    { word: "crucial", pos: "adj.", level: "B2", track: "IELTS", register: "通用", enDef: "extremely important for success", zhDef: "至關重要的、關鍵的", collocation: "play a crucial role in", synonyms: "important (A1) ➔ crucial / key (B2) ➔ pivotal (C1)", exampleEn: "Getting clear sleep boundaries is crucial if you work remotely from home.", exampleZh: "如果你居家遠端工作，劃清睡眠界線至關重要。" },
    { word: "push back", pos: "phr. v.", level: "B2", track: "TOEIC", register: "口語", enDef: "to resist a request or delay a deadline", zhDef: "委婉拒絕、往後延", collocation: "push back on the timeline", synonyms: "delay ➔ push back (口語) / defer (正式)", exampleEn: "Honestly, we need to push back on that Friday deadline—scope creep ate two days.", exampleZh: "老實說，我們得把週五的死線往後延，需求膨脹吃掉兩天了。" },
    { word: "trade-off", pos: "n.", level: "B2", track: "IELTS", register: "通用", enDef: "a balance where you give up one thing for another", zhDef: "取捨、權衡", collocation: "a fair trade-off", synonyms: "give and take ➔ trade-off / compromise (正式)", exampleEn: "Trading a bit of data privacy for instant convenience is a trade-off most people accept.", exampleZh: "交出一點資料隱私換取即時便利，是多數人默認的取捨。" },
    { word: "bandwidth", pos: "n.", level: "B2", track: "TOEIC", register: "口語", enDef: "time and mental capacity to take on more work", zhDef: "精力與時間餘裕", collocation: "don't have the bandwidth", synonyms: "busy ➔ out of bandwidth (口語) / at full capacity (正式)", exampleEn: "I'd love to help with the deck, I just don't have the bandwidth before Friday.", exampleZh: "我很想幫忙做簡報，只是週五前真的沒多餘精力了。" },
    { word: "double-edged sword", pos: "n. phr.", level: "B2", track: "IELTS", register: "口語", enDef: "something with both major upsides and downsides", zhDef: "雙面刃（有利有弊）", collocation: "a classic double-edged sword", synonyms: "good and bad ➔ double-edged sword / mixed blessing", exampleEn: "Honestly, AI at work is a classic double-edged sword—it saves hours, yet makes junior skills harder to build.", exampleZh: "老實說，職場 AI 是標準雙面刃，省下大把時間卻讓新人更難練基本功。" },
    { word: "mitigate", pos: "v.", level: "C1", track: "TOEIC", register: "正式", enDef: "to reduce the severity of a risk or problem", zhDef: "減輕、降低風險", collocation: "mitigate compliance risk", synonyms: "reduce ➔ ease (B1) ➔ mitigate (C1 正式)", exampleEn: "Adding an automated check upfront will substantially mitigate our risk of billing errors.", exampleZh: "在前端加上自動檢查，能大幅降低我們開錯帳單的風險。" },
    { word: "take a toll on", pos: "v. phr.", level: "C1", track: "IELTS", register: "口語", enDef: "to gradually cause harm or exhaustion over time", zhDef: "造成慢性消耗與損害", collocation: "take a heavy toll on", synonyms: "hurt ➔ wear down (B2) ➔ take a toll on (C1)", exampleEn: "Being glued to Slack after 9 p.m. really takes a heavy toll on your sleep and focus.", exampleZh: "晚上九點後還黏在 Slack 上，真的會嚴重消耗你的睡眠和專注力。" }
  ];

  const RESERVE_POOL = [
    { word: "look into", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to investigate or check details", zhDef: "調查、深入查看", collocation: "look into the bug", synonyms: "check ➔ look into (口語) / investigate (正式)", exampleEn: "Thanks for flagging that—I'll look into the billing glitch right after lunch.", exampleZh: "謝啦先提醒，我午飯後馬上來查那個計費異常。" },
    { word: "run out of", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to use up all of something", zhDef: "用完、耗盡", collocation: "run out of time", synonyms: "have no more ➔ run out of / exhaust (C1)", exampleEn: "We're running out of time, so let's quickly lock in the next steps.", exampleZh: "我們時間快不夠了，趕快把下一步定下來吧。" },
    { word: "deal with", pos: "phr. v.", level: "B1", track: "TOEIC", register: "通用", enDef: "to handle or manage a problem", zhDef: "處理、應付", collocation: "deal with angry clients", synonyms: "handle ➔ deal with / address (正式)", exampleEn: "I spent the whole morning dealing with a shipping mix-up.", exampleZh: "我整個早上都在處理一筆出貨搞混的狀況。" },
    { word: "get used to", pos: "phr. v.", level: "B1", track: "IELTS", register: "口語", enDef: "to gradually become comfortable with", zhDef: "習慣、適應", collocation: "get used to remote work", synonyms: "adapt ➔ get used to / acclimate to (C1)", exampleEn: "It took me a month to get used to speaking English on daily stand-ups.", exampleZh: "我花了一個月才習慣每天站會講英文。" },
    { word: "keep track of", pos: "v. phr.", level: "B1", track: "TOEIC", register: "通用", enDef: "to monitor and stay informed", zhDef: "追蹤、掌握紀錄", collocation: "keep track of expenses", synonyms: "follow ➔ keep track of / monitor (正式)", exampleEn: "Using one shared sheet makes it way easier to keep track of every vendor invoice.", exampleZh: "用同一張共用表單，追蹤每張廠商發票輕鬆多了。" },
    { word: "make sense", pos: "v. phr.", level: "B1", track: "TOEIC", register: "口語", enDef: "to be clear, logical, or reasonable", zhDef: "合理、有道理", collocation: "totally makes sense", synonyms: "logical ➔ make sense / justifiable (正式)", exampleEn: "Yeah, pushing the launch back a week totally makes sense given the holidays.", exampleZh: "考量到連假，把上線往後延一週完全合理。" },
    { word: "drawback", pos: "n.", level: "B1", track: "IELTS", register: "通用", enDef: "a disadvantage or negative side", zhDef: "缺點、不利之處", collocation: "the main drawback is", synonyms: "bad point ➔ drawback / downside (口語)", exampleEn: "The only drawback of living downtown is the nonstop street noise at night.", exampleZh: "住市中心唯一的缺點就是晚上馬路噪音沒停過。" },
    { word: "priority", pos: "n.", level: "B1", track: "TOEIC", register: "通用", enDef: "something treated as more urgent", zhDef: "優先事項", collocation: "top priority this week", synonyms: "most important ➔ top priority / primary objective", exampleEn: "Fixing the checkout crash is our number-one priority right now.", exampleZh: "修好結帳當機是我們現在第一優先事項。" },
    { word: "follow up", pos: "phr. v.", level: "B1", track: "TOEIC", register: "口語", enDef: "to check back in after a message", zhDef: "追蹤回覆、後續跟進", collocation: "follow up with the vendor", synonyms: "ask again ➔ follow up / pursue (正式)", exampleEn: "I'll follow up with accounting tomorrow if the refund hasn't come through.", exampleZh: "如果明天退款還沒進來，我再去跟會計追蹤。" },
    { word: "work out", pos: "phr. v.", level: "B1", track: "IELTS", register: "口語", enDef: "to succeed or end up fine", zhDef: "順利解決、結果圓滿", collocation: "hope everything works out", synonyms: "go well ➔ work out (B1) ➔ pan out (B2)", exampleEn: "Don't stress too much—once we split the workload, everything's gonna work out.", exampleZh: "別壓力太大，把工作量拆開後一切都會順利的。" },
    { word: "pan out", pos: "phr. v.", level: "B2", track: "IELTS", register: "口語", enDef: "to turn out well in the end", zhDef: "最後有好結果、順利發展", collocation: "see how things pan out", synonyms: "turn out ➔ pan out (口語) / materialize (C1)", exampleEn: "Remote-first sounded amazing at first, so let's see how it pans out over five years.", exampleZh: "全遠端一開始聽起來超棒，我們就看未來五年怎麼發展。" },
    { word: "iron out", pos: "phr. v.", level: "B2", track: "TOEIC", register: "口語", enDef: "to smooth away small remaining issues", zhDef: "理順細節、排除小毛病", collocation: "iron out the contract terms", synonyms: "fix issues ➔ iron out (口語) / finalize (正式)", exampleEn: "We're super close to signing—just need one quick call to iron out the payment terms.", exampleZh: "我們離簽約超近了，只要開個短會把付款條款理順就好。" },
    { word: "loop in", pos: "phr. v.", level: "B2", track: "TOEIC", register: "口語", enDef: "to include someone in a discussion", zhDef: "拉進討論、副本通知", collocation: "loop legal in early", synonyms: "add someone ➔ loop in (口語) / consult (正式)", exampleEn: "Let's loop legal in before we promise that SLA to the client, just to be safe.", exampleZh: "在跟客戶承諾那個服務協議前，先把法務拉進來比較保險。" },
    { word: "bottleneck", pos: "n.", level: "B2", track: "TOEIC", register: "通用", enDef: "a narrow point slowing the whole system", zhDef: "瓶頸、卡關點", collocation: "the biggest bottleneck right now", synonyms: "slow part ➔ bottleneck / impediment (正式)", exampleEn: "Clean energy tech is cheap now—the biggest bottleneck is honestly getting permits.", exampleZh: "綠能技術現在很便宜，老實說最大的瓶頸在於拿到許可。" },
    { word: "backfire", pos: "v.", level: "B2", track: "IELTS", register: "口語", enDef: "to have the exact opposite result", zhDef: "適得其反、弄巧成拙", collocation: "backfire badly", synonyms: "go wrong ➔ backfire / prove counterproductive (C1)", exampleEn: "Forcing everyone back five days a week totally backfired—their best engineers quit.", exampleZh: "硬逼大家每週五天進辦公室徹底弄巧成拙，最優秀的工程師全走了。" },
    { word: "wrap up", pos: "phr. v.", level: "B2", track: "TOEIC", register: "口語", enDef: "to finish a meeting cleanly", zhDef: "收尾、結束", collocation: "wrap up the Q4 audit", synonyms: "finish ➔ wrap up (口語) / conclude (正式)", exampleEn: "We've got five minutes left, so let's wrap up with clear owners for each item.", exampleZh: "我們剩五分鐘，把每個待辦事項的負責人定下來就收尾吧。" },
    { word: "streamline", pos: "v.", level: "B2", track: "TOEIC", register: "通用", enDef: "to simplify a workflow by cutting steps", zhDef: "精簡流程、提升效率", collocation: "streamline the onboarding flow", synonyms: "make simpler ➔ streamline / optimize (正式)", exampleEn: "We streamlined approvals from five sign-offs down to two, and deals close twice as fast.", exampleZh: "我們把簽核從五關精簡到兩關，成交速度快了一倍。" },
    { word: "viable", pos: "adj.", level: "B2", track: "IELTS", register: "通用", enDef: "practical and able to work long-term", zhDef: "切實可行的", collocation: "a viable alternative", synonyms: "workable ➔ viable / feasible (正式)", exampleEn: "High-speed rail is honestly the only viable alternative to short-haul flights.", exampleZh: "老實說，高鐵是唯一能真正取代短程航班的可行方案。" },
    { word: "ubiquitous", pos: "adj.", level: "C1", track: "IELTS", register: "正式", enDef: "seeming to be everywhere at once", zhDef: "無所不在的", collocation: "become ubiquitous in daily life", synonyms: "everywhere ➔ widespread (B2) ➔ ubiquitous (C1)", exampleEn: "Short-form video has become so ubiquitous that people barely sit through long clips.", exampleZh: "短影音已經無所不在，大家現在連長影片都很難耐心看完。" },
    { word: "erode", pos: "v.", level: "C1", track: "IELTS", register: "正式", enDef: "to slowly weaken or wear away", zhDef: "逐漸侵蝕、削弱", collocation: "erode public trust", synonyms: "weaken ➔ eat away at (口語) ➔ erode (C1)", exampleEn: "Deepfakes are starting to erode public trust in pretty much anything online.", exampleZh: "深偽技術已經開始侵蝕大眾對網路上幾乎所有內容的信任感。" },
    { word: "defer", pos: "v.", level: "C1", track: "TOEIC", register: "正式", enDef: "to formally postpone an action", zhDef: "延後、推遲（正式）", collocation: "defer the rollout", synonyms: "delay ➔ push back (口語) ➔ defer (C1 正式)", exampleEn: "We recommend deferring the migration until legal completes its compliance review.", exampleZh: "我們建議將遷移作業延後至法務完成合規審查後再進行。" },
    { word: "substantial", pos: "adj.", level: "C1", track: "TOEIC", register: "正式", enDef: "large in amount or importance", zhDef: "可觀的、大幅度的", collocation: "a substantial reduction in cost", synonyms: "huge ➔ significant (B2) ➔ substantial (C1)", exampleEn: "Automating invoice checks delivered a substantial reduction in quarterly errors.", exampleZh: "將發票檢查自動化後，季度錯誤率出現了大幅下降。" },
    { word: "stipulate", pos: "v.", level: "C1", track: "TOEIC", register: "正式", enDef: "to specify an exact contract requirement", zhDef: "明文規定、載明條款", collocation: "stipulate in the agreement", synonyms: "require ➔ spell out (口語) ➔ stipulate (C1)", exampleEn: "The MSA stipulates a 30-day notice period, so we can't pull the plug overnight.", exampleZh: "主服務協議明文規定要提前 30 天通知，所以我們不能說停就停。" },
    { word: "maximize", pos: "v.", level: "C1", track: "TOEIC", register: "通用", enDef: "to make something as great as possible", zhDef: "放到最大、最大化", collocation: "maximize the positives", synonyms: "make biggest ➔ boost (口語) ➔ maximize (C1)", exampleEn: "You're trying to maximize the positives and mitigate against the negatives.", exampleZh: "你要把好處放到最大，把壞處降到最低。" }
  ];

  // Offline Speaking Missions (with Stage 1-3 + dynamic speaker accent metadata)
  const SPEAKING_MISSIONS = {
    ielts: {
      id: "default_ielts",
      title: "AI 讓工作變快，卻暗藏代價？",
      track: "IELTS",
      level: "B2",
      chunks: ["double-edged sword", "take a toll on", "crucial"],
      speaker: { name: "Maya", accent: "en-GB", accent_label: "🇬🇧 英國" },
      s1: {
        title: "情境 A · AI 工具的隱性代價",
        parts: [
          { type: "pattern", text: "At work, AI is a" },
          { type: "chunk", text: "double-edged sword" },
          { type: "pattern", text: "since the nonstop pace can" },
          { type: "chunk", text: "take a toll on" },
          { type: "plain", text: "your focus." }
        ],
        fullEn: "At work, AI is a double-edged sword since the nonstop pace can take a toll on your focus.",
        zh: "職場上的 AI 是把雙面刃，因為停不下來的節奏會消耗你的專注力。"
      },
      s2: {
        title: "全新情境 B · 遠端工作與睡眠界線",
        zhPrompt: "遠端工作是把雙面刃，因為半夜回訊息會嚴重消耗你的睡眠。",
        answer: ["Remote work is a", "double-edged sword", "since late-night messages can", "take a toll on", "your sleep."],
        chips: ["take a toll on", "Furthermore,", "Remote work is a", "your sleep.", "double-edged sword", "very important", "since late-night messages can"]
      },
      s3: {
        title: "真實應用 C · 咖啡廳聊社群媒體與專注力",
        roleDesc: "倫敦同事咖啡廳閒聊（2 回合）",
        turn1Ai: "Cheers for grabbing coffee! I've been trying to bin short videos lately—do you reckon social media actually helps you unwind, or does it just drain your focus?",
        turn1Zh: "謝啦一起喝咖啡！我最近想戒掉短影音——你覺得社群媒體真的能讓你放鬆，還是只會消耗專注力？",
        turn2AiFallback: "Spot on, mate! So what's one practical habit you think is crucial for keeping your head clear at night?",
        turn2ZhFallback: "完全同意！那你覺得晚上要保持腦袋清醒，哪一個實用習慣最關鍵？",
        ideas1: [
          { zh: "它是把雙面刃", en: "It's a double-edged sword because..." },
          { zh: "消耗專注與睡眠", en: "To be fair, late-night scrolling takes a toll on..." }
        ],
        ideas2: [
          { zh: "睡前關通知很關鍵", en: "For me, it's crucial to silence notifications..." },
          { zh: "減少螢幕時間", en: "I'm trying to cut down on screen time by..." }
        ],
        fallbackSpoken: "Social media is a total double-edged sword—it's fun for ten minutes, yet doomscrolling really takes a toll on my sleep, so cutting down on screen time is crucial.",
        fallbackFormal: "While social media platforms offer convenient entertainment, excessive usage can erode cognitive focus; consequently, establishing deliberate digital boundaries remains crucial."
      }
    },
    toeic: {
      id: "default_toeic",
      title: "跨部門臨時加需求，優雅踩煞車",
      track: "TOEIC",
      level: "B2",
      chunks: ["push back", "bandwidth", "figure out"],
      speaker: { name: "Alex", accent: "en-US", accent_label: "🇺🇸 美國" },
      s1: {
        title: "情境 A · 委婉延後週五死線",
        parts: [
          { type: "pattern", text: "We need to" },
          { type: "chunk", text: "push back on" },
          { type: "plain", text: "Friday's deadline" },
          { type: "pattern", text: "since we don't have the" },
          { type: "chunk", text: "bandwidth" },
          { type: "plain", text: "right now." }
        ],
        fullEn: "We need to push back on Friday's deadline since we don't have the bandwidth right now.",
        zh: "我們得把週五的死線往後延，因為目前團隊真的沒有多餘精力。"
      },
      s2: {
        title: "全新情境 B · 把客戶會議改期並理順細節",
        zhPrompt: "我們得把客戶會議往後延，因為我們還沒搞定最終報價。",
        answer: ["We need to", "push back on", "the client call", "since we haven't figured out", "the final quote."],
        chips: ["the client call", "Furthermore,", "push back on", "the final quote.", "We need to", "since we haven't figured out", "I would like to"]
      },
      s3: {
        title: "真實應用 C · 行銷同事在 Slack 臨時加碼",
        roleDesc: "矽谷同事 Zoom 協商（2 回合）",
        turn1Ai: "Hey, quick ask—can engineering squeeze two extra promo banners into Friday's release?",
        turn1Zh: "嘿，快速問一下——工程端能在週五上線前多塞兩組促銷橫幅嗎？",
        turn2AiFallback: "Totally fair, we definitely don't want checkout breaking! When can we sync to figure out Monday's priorities?",
        turn2ZhFallback: "完全合理，我們絕對不想結帳掛掉！我們什麼時候可以碰個頭搞定週一的優先順序？",
        ideas1: [
          { zh: "委婉擋回週五", en: "We'll have to push back on Friday because..." },
          { zh: "這週沒多餘精力", en: "The team just doesn't have the bandwidth to..." }
        ],
        ideas2: [
          { zh: "下午三點搞定優先級", en: "Let's hop on a quick call at three to figure out..." },
          { zh: "降低上線風險", en: "Moving it to Monday helps us mitigate..." }
        ],
        fallbackSpoken: "To be fair, we'll have to push back on Friday—we're out of bandwidth this week, so let's sync at three to figure out what ships Monday.",
        fallbackFormal: "Given our current resource constraints, we recommend deferring the additional banners to Monday to mitigate delivery risk; please let us know your availability to finalize priorities."
      }
    },
    sunday: {
      id: "default_sunday",
      title: "週日總驗收 · 精煉觀點與取捨",
      track: "IELTS",
      level: "B2",
      chunks: ["trade-off", "cut down on", "mitigate"],
      speaker: { name: "Liam", accent: "en-AU", accent_label: "🇦🇺 澳洲" },
      s1: {
        title: "情境 A · 精煉總結取捨與防過勞",
        parts: [
          { type: "pattern", text: "Long story short, every shortcut has a" },
          { type: "chunk", text: "trade-off" },
          { type: "pattern", text: "—so we need to" },
          { type: "chunk", text: "cut down on" },
          { type: "plain", text: "late-night pings." }
        ],
        fullEn: "Long story short, every shortcut has a trade-off—so we need to cut down on late-night pings.",
        zh: "長話短說，每個捷徑都有代價，所以我們必須減少深夜訊息轟炸。"
      },
      s2: {
        title: "全新情境 B · 減少無效會議以降低過勞風險",
        zhPrompt: "長話短說，我們需要減少無效會議，才能降低團隊過勞的風險。",
        answer: ["Long story short, we need to", "cut down on", "pointless meetings", "to mitigate", "team burnout."],
        chips: ["pointless meetings", "In conclusion,", "cut down on", "team burnout.", "Long story short, we need to", "to mitigate", "moreover"]
      },
      s3: {
        title: "真實應用 C · 回顧本週工作與生活平衡",
        roleDesc: "墨爾本朋友週日閒聊（2 回合）",
        turn1Ai: "No worries if you're wiped out—looking back at your week, what's one thing that chewed up way too much of your energy?",
        turn1Zh: "如果你累壞了也沒關係——回顧這週，有哪件事吃掉你太多精力？",
        turn2AiFallback: "Fair enough! What's one realistic trade-off you're willing to make next week to protect your focus?",
        turn2ZhFallback: "說得有道理！那下週你願意做哪一個務實的取捨來保護專注力？",
        ideas1: [
          { zh: "太多零碎會議", en: "I really need to cut down on..." },
          { zh: "隱藏的取捨代價", en: "The hidden trade-off this week was..." }
        ],
        ideas2: [
          { zh: "降低過勞風險", en: "To mitigate burnout, I'm planning to..." },
          { zh: "晚上關通知", en: "I'll accept the trade-off of replying slower so..." }
        ],
        fallbackSpoken: "Long story short, every shortcut has a hidden trade-off—if I wanna mitigate burnout next week, I seriously need to cut down on late-night pings.",
        fallbackFormal: "Expedited measures invariably entail hidden trade-offs; consequently, curbing after-hours communications represents a practical approach to mitigating chronic burnout."
      }
    },
    commute: {
      id: "default_commute",
      title: "通勤與遠距工作的節奏切換",
      track: "TOEIC",
      level: "A2+",
      chunks: ["work from home", "save time", "stay focused"],
      speaker: { name: "Chloe", accent: "en-US", accent_label: "🇺🇸 美國" },
      s1: {
        title: "情境 A · 遠距工作省下通勤時間",
        parts: [
          { type: "pattern", text: "When I" },
          { type: "chunk", text: "work from home" },
          { type: "plain", text: ", I" },
          { type: "chunk", text: "save time" },
          { type: "pattern", text: "on the train and" },
          { type: "chunk", text: "stay focused" },
          { type: "plain", text: "all morning." }
        ],
        fullEn: "When I work from home, I save time on the train and stay focused all morning.",
        zh: "當我在家工作時，我省下搭火車的時間，整個早上都能保持專注。"
      },
      s2: {
        title: "情境 B · 搭捷運前先聽英文廣播",
        zhPrompt: "當我早點出門時，我省下等車時間，也比較容易保持專注。",
        answer: ["When I leave early,", "I save time", "at the station", "and stay focused", "for work."],
        chips: ["I save time", "When I leave early,", "and stay focused", "Furthermore,", "at the station", "for work.", "very convenient"]
      },
      s3: {
        title: "真實應用 C · 跟同事聊這週進辦公室幾天",
        roleDesc: "同事茶水間閒聊（2 回合）",
        turn1Ai: "Hey! How many days are you coming into the office this week?",
        turn1Zh: "嘿！你這週打算進辦公室幾天？",
        turn2AiFallback: "Nice! What helps you stay focused when your home feels too quiet?",
        turn2ZhFallback: "不錯耶！家裡太安靜的時候，你都怎麼保持專注？",
        ideas1: [
          { zh: "每週在家工作兩天", en: "I usually work from home two days a week so..." },
          { zh: "省下通勤時間", en: "Staying home helps me save time on..." }
        ],
        ideas2: [
          { zh: "泡杯咖啡開工", en: "I make a quick coffee and stay focused by..." },
          { zh: "列出三件小事", en: "Writing down three tasks helps me..." }
        ],
        fallbackSpoken: "I work from home twice a week so I save time on the commute and stay focused on deep tasks.",
        fallbackFormal: "Adopting a hybrid schedule reduces my daily commute and allows me to maintain stronger concentration."
      }
    },
    weekend: {
      id: "default_weekend",
      title: "週末計畫與低耗電放鬆",
      track: "IELTS",
      level: "A2+",
      chunks: ["catch up on", "hang out", "recharge"],
      speaker: { name: "Ben", accent: "en-GB", accent_label: "🇬🇧 英國" },
      s1: {
        title: "情境 A · 週末補眠與充電",
        parts: [
          { type: "pattern", text: "This weekend I just want to" },
          { type: "chunk", text: "catch up on" },
          { type: "plain", text: "sleep and" },
          { type: "chunk", text: "recharge" },
          { type: "plain", text: "before Monday." }
        ],
        fullEn: "This weekend I just want to catch up on sleep and recharge before Monday.",
        zh: "這個週末我只想在週一前補個眠、好好充個電。"
      },
      s2: {
        title: "情境 B · 週六下午跟朋友喝咖啡",
        zhPrompt: "週六下午我想跟老朋友碰面，順便補聊最近的生活。",
        answer: ["On Saturday I'll", "hang out with", "old friends", "and catch up on", "life."],
        chips: ["hang out with", "On Saturday I'll", "and catch up on", "In conclusion,", "old friends", "life.", "moreover"]
      },
      s3: {
        title: "真實應用 C · 週五下班聊週末安排",
        roleDesc: "朋友週五下班聊天（2 回合）",
        turn1Ai: "Happy Friday! Got any fun plans for the weekend, or are you taking it easy?",
        turn1Zh: "週五快樂！週末有什麼好玩計畫，還是打算輕鬆過？",
        turn2AiFallback: "Sounds super chill! What's your favorite way to recharge on Sunday night?",
        turn2ZhFallback: "聽起來超愜意！你週日晚上最喜歡怎麼充電？",
        ideas1: [
          { zh: "只想補眠休息", en: "I'm taking it easy to catch up on..." },
          { zh: "跟朋友吃早午餐", en: "I'm going to hang out with..." }
        ],
        ideas2: [
          { zh: "散步聽音樂", en: "A slow walk outside really helps me recharge..." },
          { zh: "早點睡覺", en: "Turning off my phone early helps me..." }
        ],
        fallbackSpoken: "I'm taking it easy this weekend—just gonna catch up on sleep, hang out at a quiet cafe, and recharge.",
        fallbackFormal: "I intend to keep my weekend schedule light so I can rest adequately and restore my energy."
      }
    },
    dining: {
      id: "default_dining",
      title: "點餐客製化與日常推薦",
      track: "TOEIC",
      level: "A2+",
      chunks: ["go with", "on the side", "worth trying"],
      speaker: { name: "Mia", accent: "en-US", accent_label: "🇺🇸 美國" },
      s1: {
        title: "情境 A · 請店員把醬料另外放",
        parts: [
          { type: "pattern", text: "I'll" },
          { type: "chunk", text: "go with" },
          { type: "plain", text: "the grilled chicken salad, with the dressing" },
          { type: "chunk", text: "on the side" },
          { type: "plain", text: "." }
        ],
        fullEn: "I'll go with the grilled chicken salad, with the dressing on the side.",
        zh: "我要點烤雞沙拉，醬料請幫我另外放。"
      },
      s2: {
        title: "情境 B · 推薦招牌湯品給朋友",
        zhPrompt: "我要點這道義大利麵，而且他們家的番茄湯很值得一試。",
        answer: ["I'll go with", "the pasta,", "and the tomato soup", "is definitely", "worth trying."],
        chips: ["I'll go with", "and the tomato soup", "worth trying.", "Furthermore,", "the pasta,", "is definitely", "very delicious"]
      },
      s3: {
        title: "真實應用 C · 第一次去同事推薦的餐廳",
        roleDesc: "同事一起吃午餐點餐（2 回合）",
        turn1Ai: "Everything looks good here! Have you decided what you want to order yet?",
        turn1Zh: "這裡每道看起來都不錯！你決定好要點什麼了嗎？",
        turn2AiFallback: "Good choice! Want to share an appetizer or grab an iced tea too?",
        turn2ZhFallback: "很棒的選擇！要一起分一份前菜，還是也點杯冰茶？",
        ideas1: [
          { zh: "點三明治少醬", en: "I'll go with the turkey sandwich, maybe sauce on the side..." },
          { zh: "問招牌菜", en: "Is the pasta here worth trying?" }
        ],
        ideas2: [
          { zh: "點無糖冰茶", en: "I'll go with an iced tea, no sugar..." },
          { zh: "分一份薯條", en: "Sure, let's share fries on the side..." }
        ],
        fallbackSpoken: "I'll go with the chicken wrap and keep the sauce on the side—the soup looks worth trying too.",
        fallbackFormal: "I would like to order the grilled chicken wrap with the dressing served separately."
      }
    },
    tech_tool: {
      id: "default_tech_tool",
      title: "分享好用的 App 與小工具",
      track: "IELTS",
      level: "B1",
      chunks: ["keep track of", "user-friendly", "save a lot of"],
      speaker: { name: "Noah", accent: "en-US", accent_label: "🇺🇸 美國" },
      s1: {
        title: "情境 A · 用簡單工具追蹤進度",
        parts: [
          { type: "pattern", text: "This app is super" },
          { type: "chunk", text: "user-friendly" },
          { type: "pattern", text: "and helps me" },
          { type: "chunk", text: "keep track of" },
          { type: "plain", text: "my daily habits." }
        ],
        fullEn: "This app is super user-friendly and helps me keep track of my daily habits.",
        zh: "這個 App 非常直覺好用，還能幫我追蹤每天的習慣。"
      },
      s2: {
        title: "情境 B · 省下大量整理筆記的時間",
        zhPrompt: "這套新工具很好上手，幫我們省下很多開會時間。",
        answer: ["This new tool", "is user-friendly", "and helps us", "save a lot of", "meeting time."],
        chips: ["is user-friendly", "This new tool", "save a lot of", "In conclusion,", "and helps us", "meeting time.", "very good"]
      },
      s3: {
        title: "真實應用 C · 朋友問你怎麼管理待辦事項",
        roleDesc: "朋友聊手機生產力工具（2 回合）",
        turn1Ai: "You always seem so organized! What app do you use to manage your tasks?",
        turn1Zh: "你看起來總是很有條理！你都用哪個 App 管理待辦事項？",
        turn2AiFallback: "Oh nice! Is it easy to set up, or does it take forever to learn?",
        turn2ZhFallback: "喔不錯耶！它好設定嗎，還是要花很久才能上手？",
        ideas1: [
          { zh: "追蹤每日清單", en: "I use a simple notes app to keep track of..." },
          { zh: "介面很直覺", en: "I like it because it's super user-friendly..." }
        ],
        ideas2: [
          { zh: "五分鐘就上手", en: "It's really user-friendly and saves a lot of..." },
          { zh: "不用複雜功能", en: "You only need three buttons to keep track of..." }
        ],
        fallbackSpoken: "I use a lightweight checklist app to keep track of my week—it's super user-friendly and saves a lot of hassle.",
        fallbackFormal: "I rely on an intuitive task-tracking application that streamlines my schedule and improves efficiency."
      }
    },
    hiccup: {
      id: "default_hiccup",
      title: "處理突發小狀況與替代方案",
      track: "TOEIC",
      level: "B1",
      chunks: ["ran into", "sort out", "backup plan"],
      speaker: { name: "Grace", accent: "en-GB", accent_label: "🇬🇧 英國" },
      s1: {
        title: "情境 A · 遇到小狀況先提備案",
        parts: [
          { type: "pattern", text: "We" },
          { type: "chunk", text: "ran into" },
          { type: "plain", text: "a small tech issue, so let's" },
          { type: "chunk", text: "sort out" },
          { type: "plain", text: "a" },
          { type: "chunk", text: "backup plan" },
          { type: "plain", text: "." }
        ],
        fullEn: "We ran into a small tech issue, so let's sort out a backup plan.",
        zh: "我們遇到了一點技術小狀況，先來整理一個備案吧。"
      },
      s2: {
        title: "情境 B · 投影機故障改用分享螢幕",
        zhPrompt: "我們遇到投影機問題，還好我有準備一份備案。",
        answer: ["We ran into", "a projector issue,", "so I'm glad", "we have a", "backup plan."],
        chips: ["We ran into", "a projector issue,", "backup plan.", "Moreover,", "so I'm glad", "we have a", "very bad"]
      },
      s3: {
        title: "真實應用 C · 線上會議前音訊突然連不上",
        roleDesc: "會議前五分鐘排除狀況（2 回合）",
        turn1Ai: "Hey, the client joins in five minutes, and the meeting room mic isn't working!",
        turn1Zh: "嘿，客戶五分鐘後就要進來了，但會議室麥克風沒反應！",
        turn2AiFallback: "Smart! Should I message the client now just in case we switch rooms?",
        turn2ZhFallback: "聰明！那我要先傳訊息給客戶嗎，以防我們要換會議室？",
        ideas1: [
          { zh: "改用筆電開會", en: "No worries—since we ran into this issue, let's use our backup plan..." },
          { zh: "先測試備用耳機", en: "Let's sort out the audio on my laptop..." }
        ],
        ideas2: [
          { zh: "傳連結就好", en: "Yes, let's sort out a quick link so..." },
          { zh: "兩分鐘搞定", en: "Good call—we'll sort it out in two minutes..." }
        ],
        fallbackSpoken: "Since we ran into a mic issue, let's use our backup plan and join from my laptop while we sort out the room.",
        fallbackFormal: "As we encountered a technical issue with the audio system, we will proceed with our contingency plan."
      }
    },
    travel: {
      id: "default_travel",
      title: "旅遊規劃與避開人潮",
      track: "IELTS",
      level: "A2+",
      chunks: ["book in advance", "get around", "off the beaten path"],
      speaker: { name: "Ethan", accent: "en-AU", accent_label: "🇦🇺 澳洲" },
      s1: {
        title: "情境 A · 提早訂票並找安靜景點",
        parts: [
          { type: "pattern", text: "It's smart to" },
          { type: "chunk", text: "book in advance" },
          { type: "pattern", text: "and use the train to" },
          { type: "chunk", text: "get around" },
          { type: "plain", text: "the city." }
        ],
        fullEn: "It's smart to book in advance and use the train to get around the city.",
        zh: "提早訂票並搭火車在城市裡移動是很聰明的做法。"
      },
      s2: {
        title: "情境 B · 找人少一點的巷弄小店",
        zhPrompt: "我們喜歡搭公車移動，去一些比較少遊客的地方。",
        answer: ["We like to", "get around", "by bus", "and visit places", "off the beaten path."],
        chips: ["get around", "We like to", "by bus", "off the beaten path.", "Furthermore,", "and visit places", "very famous"]
      },
      s3: {
        title: "真實應用 C · 聊下次出國想去哪裡玩",
        roleDesc: "朋友聊旅遊偏好（2 回合）",
        turn1Ai: "If you had four days off next month, where would you go for a quick trip?",
        turn1Zh: "如果下個月有四天連假，你會想去哪裡來趟小旅行？",
        turn2AiFallback: "Love that idea! Do you prefer famous landmarks or quiet local streets?",
        turn2ZhFallback: "我喜歡這點子！你比較喜歡知名地標，還是安靜的在地街道？",
        ideas1: [
          { zh: "去京都或台南", en: "I'd pick a walkable city where it's easy to get around..." },
          { zh: "先訂好車票", en: "I'd book in advance so I don't..." }
        ],
        ideas2: [
          { zh: "喜歡安靜小巷", en: "I prefer spots off the beaten path because..." },
          { zh: "早上去逛市場", en: "Walking around local cafes off the beaten path is..." }
        ],
        fallbackSpoken: "I'd book a train ticket in advance to a coastal town—it's easy to get around and has great cafes off the beaten path.",
        fallbackFormal: "I prefer reserving transport early and exploring lesser-known neighborhoods rather than crowded tourist hubs."
      }
    },
    routine: {
      id: "default_routine",
      title: "運動與作息習慣調整",
      track: "IELTS",
      level: "A2+",
      chunks: ["stick to", "wind down", "make time for"],
      speaker: { name: "Sara", accent: "en-US", accent_label: "🇺🇸 美國" },
      s1: {
        title: "情境 A · 固定作息讓自己更好睡",
        parts: [
          { type: "pattern", text: "Even on busy days, I try to" },
          { type: "chunk", text: "make time for" },
          { type: "plain", text: "a short walk to" },
          { type: "chunk", text: "wind down" },
          { type: "plain", text: "." }
        ],
        fullEn: "Even on busy days, I try to make time for a short walk to wind down.",
        zh: "就算在忙碌的日子，我也會試著抽空散個步放鬆一下。"
      },
      s2: {
        title: "情境 B · 維持每週運動兩次的習慣",
        zhPrompt: "雖然工作很忙，但我還是努力維持一週運動兩次。",
        answer: ["Even when I'm busy,", "I try to", "stick to", "working out", "twice a week."],
        chips: ["stick to", "Even when I'm busy,", "I try to", "twice a week.", "Moreover,", "working out", "very healthy"]
      },
      s3: {
        title: "真實應用 C · 聊下班後怎麼保持運動習慣",
        roleDesc: "健身房／朋友聊天（2 回合）",
        turn1Ai: "I always skip workouts when work gets busy. How do you stay consistent?",
        turn1Zh: "我每次工作一忙就偷懶不運動。你都怎麼維持下去的？",
        turn2AiFallback: "That makes sense! Do you work out in the morning or after dinner?",
        turn2ZhFallback: "有道理！你習慣早上運動，還是晚餐後？",
        ideas1: [
          { zh: "固定二十分鐘就好", en: "I stick to a short 20-minute routine so..." },
          { zh: "先把時間空下來", en: "I make time for a quick walk right after..." }
        ],
        ideas2: [
          { zh: "晚上散步放鬆", en: "Evening walks help me wind down before..." },
          { zh: "早上比較有精神", en: "Morning workouts help me..." }
        ],
        fallbackSpoken: "I stick to a 20-minute walk after dinner—it's easy to make time for and helps me wind down.",
        fallbackFormal: "Maintaining a brief, consistent evening routine allows me to stay active and unwind effectively."
      }
    }
  };

  const GRAMMAR_TAGS = [
    '#關係子句',
    '#分詞構句',
    '#時態完成式',
    '#假設與語氣',
    '#轉折連接',
    '#介係詞與搭配',
    '#Chinglish矯正',
    '#詞性與語態'
  ];

  const TOEIC_PART5_BANK = [
    {
      id: 'p5_1',
      grammarTag: '#詞性與語態',
      question: 'The regional director emphasized that all expense reports must be submitted _______ to avoid delays in reimbursement.',
      options: ['prompt', 'promptly', 'promptness', 'prompted'],
      answer: 'promptly',
      natural_sentence: 'All expense reports must be submitted promptly to avoid delays in reimbursement.',
      tip_zh: '修飾過去分詞動詞 submitted 須用副詞 promptly（迅速地／準時地）。'
    },
    {
      id: 'p5_2',
      grammarTag: '#轉折連接',
      question: '_______ the unexpected supply chain disruption, our Taipei branch managed to ship every pre-order on schedule.',
      options: ['Although', 'Despite', 'However', 'Whereas'],
      answer: 'Despite',
      natural_sentence: 'Despite the unexpected supply chain disruption, our Taipei branch managed to ship every pre-order on schedule.',
      tip_zh: '後方接名詞片語（the unexpected... disruption）而非完整子句，須用介係詞 Despite；Although 與 Whereas 後方須接完整子句。'
    },
    {
      id: 'p5_3',
      grammarTag: '#時態完成式',
      question: 'Ever since the company _______ the hybrid work policy last April, employee retention has improved noticeably.',
      options: ['implements', 'implemented', 'has implemented', 'will implement'],
      answer: 'implemented',
      natural_sentence: 'Ever since the company implemented the hybrid work policy last April, employee retention has improved noticeably.',
      tip_zh: 'Since / Ever since 引導過去時間點子句（last April），子句用簡單過去式 implemented，主要子句用現在完成式 has improved。'
    },
    {
      id: 'p5_4',
      grammarTag: '#假設與語氣',
      question: '_______ you need any technical assistance during the webinar, please message the support channel directly.',
      options: ['Should', 'Were', 'Had', 'Would'],
      answer: 'Should',
      natural_sentence: 'Should you need any technical assistance during the webinar, please message the support channel directly.',
      tip_zh: '商業書信高頻倒裝：Should you need... = If you should need...（萬一您需要……），後方接原形動詞 need。'
    },
    {
      id: 'p5_5',
      grammarTag: '#關係子句',
      question: 'The quarterly audit, _______ was originally scheduled for Tuesday, has been pushed back to next Monday.',
      options: ['that', 'which', 'what', 'where'],
      answer: 'which',
      natural_sentence: 'The quarterly audit, which was originally scheduled for Tuesday, has been pushed back to next Monday.',
      tip_zh: '逗號後的「非限定關係子句」補充說明前面名詞，不可用 that，必須用 which。'
    },
    {
      id: 'p5_6',
      grammarTag: '#分詞構句',
      question: '_______ by the positive beta feedback, the product team decided to roll out the feature two weeks early.',
      options: ['Encourage', 'Encouraging', 'Encouraged', 'To encourage'],
      answer: 'Encouraged',
      natural_sentence: 'Encouraged by the positive beta feedback, the product team decided to roll out the feature two weeks early.',
      tip_zh: '主詞 the product team 是「受到鼓舞」（被動），分詞構句開頭須用過去分詞 Encouraged。'
    },
    {
      id: 'p5_7',
      grammarTag: '#介係詞與搭配',
      question: 'We would appreciate it if you could confirm your attendance _______ Friday at 5:00 p.m.',
      options: ['until', 'by', 'within', 'since'],
      answer: 'by',
      natural_sentence: 'We would appreciate it if you could confirm your attendance by Friday at 5:00 p.m.',
      tip_zh: 'confirm 等「瞬間完成動作」搭配截止時間須用 by（不晚於……）；until 用於持續性動作（如 wait until）。'
    },
    {
      id: 'p5_8',
      grammarTag: '#Chinglish矯正',
      question: 'During the kickoff meeting, the project manager asked us to _______ the updated timeline in detail.',
      options: ['discuss about', 'discuss', 'discuss on', 'discussing'],
      answer: 'discuss',
      natural_sentence: 'The project manager asked us to discuss the updated timeline in detail.',
      tip_zh: '台灣學習者高頻盲點：discuss 為及物動詞，後面直接接受詞，不可加 about 或 on。'
    },
    {
      id: 'p5_9',
      grammarTag: '#詞性與語態',
      question: 'The new onboarding portal is significantly more _______ than the legacy spreadsheet we used last year.',
      options: ['rely', 'reliable', 'reliably', 'reliability'],
      answer: 'reliable',
      natural_sentence: 'The new onboarding portal is significantly more reliable than the legacy spreadsheet we used last year.',
      tip_zh: 'be 動詞 + more _______ 須填入形容詞原級 reliable 構成比較級。'
    },
    {
      id: 'p5_10',
      grammarTag: '#Chinglish矯正',
      question: 'Thank you for sending over such _______ on our prototype; we will incorporate your suggestions this sprint.',
      options: ['a helpful feedback', 'helpful feedbacks', 'helpful feedback', 'many feedbacks'],
      answer: 'helpful feedback',
      natural_sentence: 'Thank you for sending over such helpful feedback on our prototype.',
      tip_zh: 'feedback、advice、information、equipment 皆為不可數名詞，不可加 a 或字尾 s。'
    },
    {
      id: 'p5_11',
      grammarTag: '#轉折連接',
      question: '_______ the new software reduces manual entry by 40%, staff still need two weeks of training to adopt it.',
      options: ['Despite', 'While', 'Because of', 'Unless'],
      answer: 'While',
      natural_sentence: 'While the new software reduces manual entry by 40%, staff still need two weeks of training to adopt it.',
      tip_zh: 'While 放句首常表「雖然、儘管」（讓步語氣），後面連接完整子句；Despite 後只能接名詞片語。'
    },
    {
      id: 'p5_12',
      grammarTag: '#介係詞與搭配',
      question: 'To mitigate compliance risks, all vendor contracts are subject _______ annual legal review.',
      options: ['to', 'for', 'with', 'at'],
      answer: 'to',
      natural_sentence: 'All vendor contracts are subject to annual legal review.',
      tip_zh: '固定高頻搭配：be subject to + N（須經……、受……約束），TOEIC Part 5/6 必考介係詞。'
    }
  ];

  return {
    A1_A2_BLOCKLIST,
    INITIAL_TODAY_WORDS,
    RESERVE_POOL,
    SPEAKING_MISSIONS,
    GRAMMAR_TAGS,
    TOEIC_PART5_BANK
  };
})();
