// Shared Diversity Matrix & Regional Idiom Bank (Single Source of Truth)
// Consumed synchronously by browser (<script src="./js/shared_matrix.js">) and Node.js (scripts/generator_lottery.mjs).
(function (root) {
  const SHARED_MATRIX = {
    ACCENT_CULTURE_PAIRS: [
      { id: 'gb_au', locales: ['en-GB', 'en-AU'], label: '🇬🇧 英國 × 🇦🇺 澳洲', examSafe: true, slangHints: 'British (knackered, dodgy, sort out, cheeky) vs Australian (no worries, flat out, reckon, heaps)' },
      { id: 'us_ca', locales: ['en-US', 'en-CA'], label: '🇺🇸 美國 × 🇨🇦 加拿大', examSafe: true, slangHints: 'American (ballpark, rain check, cut corners, touch base) vs Canadian (no doubt, hang tight, sorry to bug you)' },
      { id: 'gb_us', locales: ['en-GB', 'en-US'], label: '🇬🇧 英國 × 🇺🇸 美國', examSafe: true, slangHints: 'British (faff around, gutted, chuffed) vs American (wing it, bail on, heads up)' },
      { id: 'nz_au', locales: ['en-NZ', 'en-AU'], label: '🇳🇿 紐西蘭 × 🇦🇺 澳洲', examSafe: false, slangHints: 'New Zealand (sweet as, yeah nah, keen) vs Australian (flat out, reckon, suss out)' },
      { id: 'ie_gb', locales: ['en-IE', 'en-GB'], label: '🇮🇪 愛爾蘭 × 🇬🇧 英國', examSafe: false, slangHints: 'Irish (grand, craic, fierce) vs British (chuffed, dodgy, sort out)' },
      { id: 'us_gb', locales: ['en-US', 'en-GB'], label: '🇺🇸 美國 × 🇬🇧 英國', examSafe: true, slangHints: 'American (on the same page, ballpark, rain check) vs British (quite keen, sort out, pop over)' },
      { id: 'au_ca', locales: ['en-AU', 'en-CA'], label: '🇦🇺 澳洲 × 🇨🇦 加拿大', examSafe: true, slangHints: 'Australian (heaps, reckon, no dramas) vs Canadian (touch base, run it by you, for sure)' },
      { id: 'in_gb', locales: ['en-IN', 'en-GB'], label: '🇮🇳 印度 × 🇬🇧 英國', examSafe: false, slangHints: 'Indian (on priority, take a call, at the earliest) vs British (sort out, keep me posted)' },
      { id: 'za_au', locales: ['en-ZA', 'en-AU'], label: '🇿🇦 南非 × 🇦🇺 澳洲', examSafe: false, slangHints: 'South African (howzit, just now, lekker) vs Australian (no worries, reckon)' }
    ],
    SETTING_CITIES: {
      'en-US': ['Seattle', 'Austin', 'Chicago', 'Boston', 'Portland', 'Brooklyn'],
      'en-GB': ['London', 'Manchester', 'Bristol', 'Edinburgh'],
      'en-AU': ['Melbourne', 'Sydney', 'Brisbane'],
      'en-CA': ['Toronto', 'Vancouver', 'Montreal'],
      'en-NZ': ['Auckland', 'Wellington'],
      'en-IE': ['Dublin', 'Galway'],
      'en-IN': ['Bengaluru', 'Mumbai'],
      'en-ZA': ['Cape Town', 'Johannesburg']
    },
    TEMPERAMENT_PAIRS: [
      ['講話直接不繞彎', '比較禮貌委婉'],
      ['偏注重細節', '隨性樂觀'],
      ['務實冷靜', '熱心積極'],
      ['講求效率與時間', '重視儀式感與步調'],
      ['傾向緩和氣氛', '實事求是直說'],
      ['趕時間但保持禮貌', '不疾不徐照步驟來'],
      ['愛開玩笑吐槽', '比較容易緊張']
    ],
    TURN_RHYTHM_BLUEPRINTS: [
      [
        '開場動作：直切具體事件、時間點或手邊動作',
        '中段接話：抓對方關鍵細節反問確認、或複述重點數字再推進',
        '收尾動作：短句務實提案或拍板下一步，不硬塞大道理'
      ],
      [
        '開場動作：直接丟出問題、現況落差或單純資訊確認',
        '中段接話：先承認限制條件或事實，再切出替代方案／轉折',
        '收尾動作：具體約定時間、金額或分工條件'
      ],
      [
        '開場動作：簡短帶出剛發生的插曲或順口一問',
        '中段接話：順著對方立場帶點輕微反差、追問原因或用條件句接話',
        '收尾動作：自然停在有畫面的生活小結或簡短共識'
      ]
    ],
    PERSONA_ARCHETYPES: {
      hs_student: '國高中生（15–18歲）',
      teen_parttimer: '飲料店／超商打工高中生（16–18歲）',
      club_senior: '高中社團學長姐（17–18歲）',
      undergrad: '大學生（19–22歲）',
      intern_new: '剛報到的實習生（21–24歲）',
      grad_student: '研究生（23–27歲）',
      pm_startup: '新創 PM（28–34歲）',
      eng_senior: '資深工程師（35–42歲）',
      designer_sr: '資深設計師（32–40歲）',
      client_rep: '甲方窗口（30–45歲）',
      freelancer: '自由接案者（26–38歲）',
      sales_dir: '資深業務總監（45歲左右）',
      analyst_data: '數據分析師（27–35歲）',
      hr_lead: '人資主管（38–48歲）',
      consultant_fly: '常飛科技業顧問（33–42歲）',
      partner_a: '同居伴侶／配偶 A（28–42歲）',
      partner_b: '同居伴侶／配偶 B（28–42歲）',
      parent_mid: '職場爸媽（42–52歲）',
      adult_child: '成年子女（24–32歲）',
      parent_senior: '退休爸媽（65–72歲）',
      landlord_sr: '房東（50–60歲）',
      tenant_young: '租客（24–32歲）',
      roommate_min: '極簡主義室友（25–32歲）',
      roommate_shop: '網購達人室友（24–31歲）',
      neighbor_retiree: '退休鄰居（62–72歲）',
      neighbor_young: '上班族鄰居（27–35歲）',
      plumber_vet: '資深水電師傅（45–55歲）',
      barista: '獨立咖啡廳店員（23–30歲）',
      nomad_remote: '遠端工作者（26–35歲）',
      hairstylist: '美髮設計師（26–38歲）',
      gym_trainer: '健身房教練（25–35歲）',
      vet_doctor: '動物醫院獸醫（32–48歲）',
      pet_owner: '帶毛孩看診的飼主（25–65歲）',
      bank_teller: '銀行／郵局櫃檯行員（28–45歲）',
      station_staff: '車站／機場地勤（28–45歲）',
      delivery_driver: '外送／快遞員（22–45歲）',
      airport_staff: '機場／租車櫃檯老手（32–45歲）',
      first_traveler: '第一次自駕／單獨出差旅人（23–29歲）',
      clinic_nurse: '診所資深護理師（35–45歲）',
      patient_busy: '上班族病患（28–38歲）',
      taxi_driver: '計程車司機（45–58歲）',
      retiree_active: '愛逛公園／早泳會的退休長輩（65–74歲）',
      old_shop_owner: '經營三十年的老派五金／裁縫店老闆（64–72歲）',
      senior_volunteer: '社區銀髮志工（65–72歲）',
      event_planner: '社區活動年輕企劃（24–32歲）',
      senior_traveler: '第一次自己出國的退休族（65–72歲）',
      prof_advisor: '大學指導教授（48–60歲）',
      librarian_vet: '資深圖書館員（52–58歲）',
      bookstore_owner: '獨立書店老闆（48–58歲）',
      foodie_local: '在地美食饕客（28–38歲）',
      tourist_friend: '觀光客朋友（25–34歲）'
    },
    SCENARIO_FRAMES: [
      { domain: 'workplace', roleA: ['pm_startup', 'client_rep', 'sales_dir'], roleB: ['eng_senior', 'designer_sr', 'freelancer', 'analyst_data'] },
      { domain: 'workplace', roleA: ['hr_lead', 'sales_dir', 'eng_senior'], roleB: ['intern_new', 'pm_startup', 'freelancer'] },
      { domain: 'workplace', roleA: ['consultant_fly', 'analyst_data'], roleB: ['client_rep', 'pm_startup', 'sales_dir'] },
      { domain: 'slang', sameRegion: true, roleA: ['parent_mid'], roleB: ['hs_student'] },
      { domain: 'slang', sameRegion: true, roleA: ['club_senior'], roleB: ['hs_student'] },
      { domain: 'slang', roleA: ['teen_parttimer'], roleB: ['undergrad', 'neighbor_young', 'retiree_active'] },
      { domain: 'slang', sameRegion: true, roleA: ['partner_a'], roleB: ['partner_b'] },
      { domain: 'slang', sameRegion: true, roleA: ['parent_senior'], roleB: ['adult_child'] },
      { domain: 'slang', roleA: ['landlord_sr', 'plumber_vet'], roleB: ['tenant_young', 'roommate_min', 'grad_student'] },
      { domain: 'slang', roleA: ['roommate_min', 'foodie_local'], roleB: ['roommate_shop', 'tourist_friend', 'undergrad'] },
      { domain: 'slang', sameRegion: true, roleA: ['neighbor_retiree'], roleB: ['neighbor_young', 'tenant_young'] },
      { domain: 'slang', roleA: ['barista'], roleB: ['nomad_remote', 'undergrad', 'tourist_friend', 'neighbor_young', 'retiree_active'] },
      { domain: 'slang', roleA: ['hairstylist'], roleB: ['neighbor_young', 'undergrad', 'retiree_active', 'partner_a'] },
      { domain: 'slang', roleA: ['gym_trainer'], roleB: ['nomad_remote', 'retiree_active', 'grad_student', 'hs_student'] },
      { domain: 'slang', roleA: ['vet_doctor'], roleB: ['pet_owner'] },
      { domain: 'slang', roleA: ['bank_teller'], roleB: ['neighbor_young', 'retiree_active', 'freelancer', 'undergrad'] },
      { domain: 'slang', roleA: ['clinic_nurse'], roleB: ['patient_busy', 'neighbor_retiree', 'grad_student'] },
      { domain: 'slang', roleA: ['delivery_driver'], roleB: ['tenant_young', 'retiree_active', 'neighbor_young'] },
      { domain: 'slang', roleA: ['airport_staff', 'station_staff'], roleB: ['first_traveler', 'consultant_fly', 'tourist_friend', 'senior_traveler'] },
      { domain: 'culture', roleA: ['old_shop_owner'], roleB: ['neighbor_young', 'tenant_young', 'hs_student'] },
      { domain: 'culture', roleA: ['senior_volunteer'], roleB: ['event_planner'] },
      { domain: 'culture', roleA: ['bookstore_owner', 'librarian_vet', 'prof_advisor'], roleB: ['undergrad', 'grad_student', 'nomad_remote', 'retiree_active'] },
      { domain: 'culture', roleA: ['taxi_driver', 'foodie_local'], roleB: ['consultant_fly', 'tourist_friend', 'first_traveler', 'senior_traveler'] }
    ],
    CULTURE_HABITS: {
      'en-US': ['溝通偏好：直奔重點、習慣先講結論再補細節', '溝通偏好：重視時間點與分工明確，語氣務實直接'],
      'en-GB': ['溝通偏好：委婉留餘地（understatement），不喜歡當面把話說死', '溝通偏好：帶點低調自嘲、用客氣反問表達不同意'],
      'en-AU': ['溝通偏好：講話直爽不拘小節、不愛過度客套', '溝通偏好：態度務實隨性，傾向先把眼前問題簡單處理掉'],
      'en-CA': ['溝通偏好：習慣先顧及對方感受做緩衝，再清楚表達立場', '溝通偏好：語氣溫和有禮，但對原則或界線依然清楚'],
      'en-NZ': ['溝通偏好：步調從容務實、低調不愛誇張吹捧'],
      'en-IE': ['溝通偏好：善用輕鬆自嘲或簡短故事緩和尷尬氣氛'],
      'en-IN': ['溝通偏好：職場語氣禮貌周全、重視層級與細節確認'],
      'en-ZA': ['溝通偏好：語氣隨和友善、面對變動時從容彈性']
    },
    PERSONA_DYNAMICS: [
      '資深工程師（35–42歲｜講話直接不繞彎） vs. 新創 PM（28–34歲｜比較禮貌委婉）',
      '房東（50–60歲｜比較禮貌委婉） vs. 租客（24–32歲｜講話直接不繞彎）',
      '退休鄰居（62–72歲｜不疾不徐照步驟來） vs. 上班族鄰居（27–35歲｜趕時間但保持禮貌）'
    ],
    NAME_POOL: [
      'Callum', 'Freya', 'Lachlan', 'Sienna', 'Declan', 'Maeve', 'Toby', 'Imogen',
      'Liam', 'Chloe', 'Alistair', 'Gemma', 'Mateo', 'Nadia', 'Kieran', 'Zoe',
      'Owen', 'Priya', 'Rowan', 'Hannah', 'Marcus', 'Clara', 'Theo', 'Pippa',
      'Caleb', 'Sora', 'Gideon', 'Tessa', 'Hugo', 'Mina', 'Connor', 'Ruby',
      'Julian', 'Elena', 'Nolan', 'Phoebe', 'Finn', 'Iris', 'Sam', 'Maya'
    ],
    TOPIC_DOMAINS: {
      slang: [
        '合租公寓的暖氣與水電分攤摩擦',
        '朋友聚餐各自點餐卻遇到 AA 制尷尬',
        '二手市集議價與買到瑕疵品的交涉',
        '臨時被放鴿子後的週末備案',
        '健身房或社區瑜伽課的微妙社交規則',
        '鄰居深夜練琴與社區群組的禮貌交鋒',
        '週末一起逛超市比價、討論今晚要煮什麼的日常閒聊',
        '向鄰居或店員打聽附近新開咖啡廳／社區路線與營業時間',
        '朋友交換最近聽的 Podcast、好物推薦與週末出遊清單'
      ],
      workplace: [
        '跨時區遠端會議的時間喬不攏',
        '客戶臨時加需求但預算不變的委婉推託',
        '新舊系統切換出包時的現場救火',
        '年度績效面談中的加薪與職責談判',
        '外包廠商延誤交件後的責任釐清',
        '跨部門簡報前一天突然改方向的分工協調',
        '新同事報到第一週的工具帳號開通與團隊午餐安排',
        '團隊例會前快速對齊下週出差班表與投影設備清單',
        '同事之間互相分享好用的筆記流程與工作小技巧'
      ],
      culture: [
        '看似省錢的訂閱制與隱形成本悖論',
        '城市咖啡廳限時與筆電禁令的雙面拉鋸',
        '旅遊稅與觀光客過載引發的在地反彈',
        '短影音演算法對專注力與審美疲勞的影響',
        '不同世代對「準時」與「已讀不回」的文化認知差異',
        '無現金社會下街頭藝人與小費文化的轉變',
        '在地週末農夫市集與社區圖書館的慢步調觀察',
        '不同城市通勤族在電車或渡輪上的日常小習慣'
      ]
    },
    NARRATIVE_CONFLICTS: {
      reading: [
        '反直覺悖論（看似省錢或有效率，實則代價高昂）',
        '世代或跨文化對同一現象的逆向解讀',
        '雙面利弊拉鋸（沒有絕對好壞的真實兩難）',
        '冷門生活現象背後的行為經濟學溯源'
      ],
      listening: [
        '資訊落差與誤會（聊到一半才發現雙方理解完全不同）',
        '突發危機現場救火（時間緊迫下的優先序爭執）',
        '資源有限下的立場談判（禮貌不同意 Agree to disagree）',
        '熟人私下吐槽與高情商委婉拒絕',
        '中性日常資訊交換（核對行程、問路或推薦細節，無衝突）',
        '輕鬆順道交接（確認時間地點與注意事項，語氣自然）'
      ],
      drama: [
        '高情商委婉拒絕與禮貌推託（話中有話但不撕破臉）',
        '聽到離譜決定時的驚訝反問與勸退',
        '現場議價與客訴交涉（最後各自退一步或保留立場）',
        '自嘲打圓場化解尷尬（帶點幽默但沒達成完美共識）',
        '中性日常對接（臨時改約時間或交換生活情報，輕鬆無火藥味）',
        '互相推薦與快速確認細節（節奏明快的生活小插曲）'
      ]
    },
    VIBE_FILTERS: [
      { id: 'witty_banter', label: '快節奏鬥嘴 (Witty Banter)' },
      { id: 'heartfelt', label: '走心深聊 (Heartfelt & Candid)' },
      { id: 'investigative', label: '犀利剖析 (Investigative)' },
      { id: 'urgent', label: '突發緊急 (Urgent Triage)' },
      { id: 'dry_humor', label: '英式冷幽默 (Dry Humor)' }
    ],
    INSPIRATION_CHIPS: [
      '🇦🇺 澳洲合租摩擦', '🇬🇧 英式冷幽默客訴', '反直覺消費心理',
      '☕ 咖啡廳筆電禁令', '✈️ 廉航改票驚魂', '💼 週五臨時加需求',
      '🏠 二手家具議價', '🧠 演算法疲勞戒斷', '🍜 異國點餐小費尷尬',
      '⏳ 跨時區會議地獄', '📦 網購退貨羅生門', '🎤 朋友婚禮致詞焦慮'
    ],
    SOFT_MOOD_CAPSULES: [
      { id: 'random', label: '🎲 全隨機（預設）' },
      { id: 'slang', label: '🗣️ 道地口語與俚語' },
      { id: 'workplace', label: '💼 職場與交涉實戰' },
      { id: 'culture', label: '🧠 文化與深度觀點' }
    ],
    REGIONAL_EXPR_BANK: {
      'en-US': ['touch base', 'ballpark figure', 'call it a day', 'heads up', 'on the same page', 'circle back', 'play it by ear', 'cut corners', 'rain check', 'low-key'],
      'en-GB': ['sorted', 'have a word', 'ring a bell', 'pop over', 'keep me posted', 'bit of a faff', 'straightforward', 'take it on board', 'chuffed'],
      'en-AU': ['no drama', 'flat out', 'give it a crack', 'keen as', 'good on you', 'duck out', 'hang on a sec', 'wrap up', 'suss out'],
      'en-CA': ['for sure', 'hang tight', 'run it by you', 'sounds solid', 'grab a bite', 'keep an eye out', 'head out', 'line up'],
      'en-IE': ['grand', 'dead right', 'give us a shout', 'fair play', 'no bother', 'pop down', 'sort it out', 'keep tabs on'],
      'en-IN': ['on priority', 'touch base', 'line up', 'at the earliest', 'take a call', 'circle back'],
      'en-NZ': ['sweet as', 'keen', 'yeah nah', 'heaps good', 'choice'],
      'en-ZA': ['howzit', 'just now', 'now-now', 'is it', 'lekker', 'braai']
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SHARED_MATRIX;
  }
  root.DT_SHARED_MATRIX = SHARED_MATRIX;
})(typeof globalThis !== 'undefined' ? globalThis : this);
