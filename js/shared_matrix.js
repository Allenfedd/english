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
        '中段接話：抓對方關鍵細節反問確認、或指出盲點與矛盾',
        '收尾動作：一律依本篇指派的 Ending / Resolution Variant 自然收束'
      ],
      [
        '開場動作：直接丟出問題、現況落差或突發狀況',
        '中段接話：先攤開限制條件或誤判來源，再切出拉鋸／反轉',
        '收尾動作：一律依本篇指派的 Ending / Resolution Variant 自然收束'
      ],
      [
        '開場動作：簡短帶出剛發生的插曲、異常徵兆或順口一問',
        '中段接話：順著對方立場製造反差、揭開隱情或追問關鍵代價',
        '收尾動作：一律依本篇指派的 Ending / Resolution Variant 自然收束'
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
      tourist_friend: '觀光客朋友（25–34歲）',
      museum_curator: '博物館策展人（36–48歲）',
      conservator_lab: '文物修復師（30–42歲）',
      head_chef: '餐廳主廚（34–46歲）',
      supplier_rep: '冷鏈食材供應商（32–45歲）',
      lighting_tech: '劇院燈光技術總監（30–44歲）',
      stage_manager: '舞台監督（28–38歲）',
      physio_therapist: '物理治療師（29–40歲）',
      stubborn_client: '自以為懂的固執客戶（38–58歲）',
      warehouse_lead: '物流倉儲調度組長（35–50歲）',
      qc_engineer: '硬體品管工程師（31–44歲）',
      customs_officer: '機場海關人員（32–48歲）',
      hotel_mgr: '飯店夜班值班經理（30–42歲）',
      rental_agent: '租車櫃檯專員（25–36歲）',
      antique_appraiser: '古董拍賣鑑定師（44–62歲）'
    },
    SCENARIO_FRAMES: [
      { domain: 'workplace', categories: ['office_project', 'real_blunder', 'digital_media', 'billing_subscription'], roleA: ['pm_startup', 'client_rep', 'sales_dir'], roleB: ['eng_senior', 'designer_sr', 'freelancer', 'analyst_data'] },
      { domain: 'workplace', categories: ['office_project', 'real_blunder', 'money_psychology', 'social_dilemma'], roleA: ['hr_lead', 'sales_dir', 'eng_senior'], roleB: ['intern_new', 'pm_startup', 'freelancer'] },
      { domain: 'workplace', categories: ['office_project', 'billing_subscription', 'money_psychology', 'real_blunder', 'digital_media'], roleA: ['consultant_fly', 'analyst_data'], roleB: ['client_rep', 'pm_startup', 'sales_dir'] },
      { domain: 'workplace', categories: ['backstage_craft', 'history_story', 'architecture_urban', 'social_dilemma'], roleA: ['museum_curator'], roleB: ['conservator_lab', 'qc_engineer', 'event_planner'] },
      { domain: 'workplace', categories: ['backstage_craft', 'real_blunder', 'billing_subscription'], roleA: ['head_chef'], roleB: ['supplier_rep', 'delivery_driver'] },
      { domain: 'workplace', categories: ['backstage_craft', 'real_blunder', 'architecture_urban'], roleA: ['lighting_tech'], roleB: ['stage_manager', 'event_planner'] },
      { domain: 'workplace', categories: ['backstage_craft', 'real_blunder', 'commute_transit'], roleA: ['warehouse_lead'], roleB: ['qc_engineer', 'delivery_driver', 'supplier_rep'] },
      { domain: 'workplace', categories: ['backstage_craft', 'body_fitness', 'nature_ecology'], roleA: ['physio_therapist', 'vet_doctor'], roleB: ['stubborn_client', 'pet_owner'] },
      { domain: 'slang', sameRegion: true, categories: ['everyday_social', 'digital_media', 'social_dilemma'], roleA: ['parent_mid'], roleB: ['hs_student'] },
      { domain: 'slang', sameRegion: true, categories: ['everyday_social', 'community_etiquette', 'body_fitness'], roleA: ['club_senior'], roleB: ['hs_student'] },
      { domain: 'slang', categories: ['everyday_social', 'culture_shock', 'money_psychology'], roleA: ['teen_parttimer'], roleB: ['undergrad', 'neighbor_young', 'retiree_active'] },
      { domain: 'slang', sameRegion: true, categories: ['everyday_social', 'money_psychology', 'culture_shock', 'digital_media', 'body_fitness'], roleA: ['partner_a'], roleB: ['partner_b'] },
      { domain: 'slang', sameRegion: true, categories: ['everyday_social', 'digital_media', 'money_psychology', 'social_dilemma'], roleA: ['parent_senior'], roleB: ['adult_child'] },
      { domain: 'slang', categories: ['billing_subscription', 'community_etiquette', 'architecture_urban', 'backstage_craft'], roleA: ['landlord_sr', 'plumber_vet'], roleB: ['tenant_young', 'roommate_min', 'grad_student'] },
      { domain: 'slang', categories: ['everyday_social', 'money_psychology', 'culture_shock', 'community_etiquette'], roleA: ['roommate_min', 'foodie_local'], roleB: ['roommate_shop', 'tourist_friend', 'undergrad'] },
      { domain: 'slang', sameRegion: true, categories: ['community_etiquette', 'architecture_urban', 'social_dilemma', 'nature_ecology'], roleA: ['neighbor_retiree'], roleB: ['neighbor_young', 'tenant_young'] },
      { domain: 'slang', categories: ['culture_shock', 'community_etiquette', 'digital_media', 'money_psychology'], roleA: ['barista'], roleB: ['nomad_remote', 'undergrad', 'tourist_friend', 'neighbor_young', 'retiree_active'] },
      { domain: 'slang', categories: ['everyday_social', 'culture_shock', 'money_psychology'], roleA: ['hairstylist'], roleB: ['neighbor_young', 'undergrad', 'retiree_active', 'partner_a'] },
      { domain: 'slang', categories: ['body_fitness', 'community_etiquette', 'science_curiosity'], roleA: ['gym_trainer', 'physio_therapist'], roleB: ['nomad_remote', 'retiree_active', 'grad_student', 'stubborn_client'] },
      { domain: 'slang', categories: ['backstage_craft', 'nature_ecology', 'money_psychology'], roleA: ['vet_doctor'], roleB: ['pet_owner'] },
      { domain: 'slang', categories: ['billing_subscription', 'money_psychology', 'digital_media'], roleA: ['bank_teller'], roleB: ['neighbor_young', 'retiree_active', 'freelancer', 'undergrad'] },
      { domain: 'slang', categories: ['body_fitness', 'science_curiosity', 'social_dilemma'], roleA: ['clinic_nurse'], roleB: ['patient_busy', 'neighbor_retiree', 'grad_student'] },
      { domain: 'slang', categories: ['commute_transit', 'digital_media', 'backstage_craft'], roleA: ['delivery_driver'], roleB: ['tenant_young', 'retiree_active', 'neighbor_young'] },
      { domain: 'slang', categories: ['travel_crisis', 'commute_transit', 'culture_shock', 'billing_subscription'], roleA: ['airport_staff', 'station_staff', 'rental_agent', 'hotel_mgr', 'customs_officer'], roleB: ['first_traveler', 'consultant_fly', 'tourist_friend', 'senior_traveler'] },
      { domain: 'culture', categories: ['backstage_craft', 'money_psychology', 'history_story', 'culture_shock'], roleA: ['old_shop_owner', 'antique_appraiser'], roleB: ['neighbor_young', 'tenant_young', 'stubborn_client'] },
      { domain: 'culture', categories: ['community_etiquette', 'social_dilemma', 'architecture_urban'], roleA: ['senior_volunteer'], roleB: ['event_planner'] },
      { domain: 'culture', categories: ['science_curiosity', 'history_story', 'nature_ecology', 'architecture_urban', 'social_dilemma'], roleA: ['bookstore_owner', 'librarian_vet', 'prof_advisor', 'museum_curator'], roleB: ['undergrad', 'grad_student', 'nomad_remote', 'retiree_active'] },
      { domain: 'culture', categories: ['travel_crisis', 'commute_transit', 'culture_shock', 'architecture_urban', 'history_story'], roleA: ['taxi_driver', 'foodie_local'], roleB: ['consultant_fly', 'tourist_friend', 'first_traveler', 'senior_traveler'] }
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
    TOPIC_CATEGORIES: {
      // === A. 高頻舒適圈（語意：diffDays < cooldownDays，例如 5 代表隔 4 天不能再抽、第 5 天解鎖） ===
      commute_transit: {
        labelZh: '通勤交通與行程延誤',
        domainAffinity: ['culture', 'workplace', 'slang'],
        cooldownDays: 5,
        weight: 0.4,
        preferredModes: ['listening', 'drama'],
        hookDirectionZh: '避免單純的上班搭車放空或火車晚點；若抽到此類，須聚焦具體路線失誤、轉乘規則漏洞、尖峰硬體故障或票務爭議。',
        bannedClichesZh: ['搭電車滑手機放空', '火車延誤改開會時間', '單純抱怨通勤累']
      },
      billing_subscription: {
        labelZh: '訂閱帳單與費用談判',
        domainAffinity: ['culture', 'workplace'],
        cooldownDays: 5,
        weight: 0.4,
        preferredModes: ['listening', 'drama'],
        hookDirectionZh: '避免寫「忘記取消試用」或「咖啡加列印綁定套餐」；若抽到此類，聚焦商業合約條款盲區、自動續約舉證爭議或計費單位陷阱。',
        bannedClichesZh: ['綁定套餐小字陷阱', '禮貌打電話免除違約金', '首月折扣騙訂閱']
      },
      office_project: {
        labelZh: '辦公室專案、簡報與跨部門協作',
        domainAffinity: ['workplace'],
        cooldownDays: 4,
        weight: 0.45,
        preferredModes: ['reading', 'listening', 'drama'],
        hookDirectionZh: '嚴禁寫成溫和的「開會前確認清單」或「委婉拒絕客戶加需求」；須拉高利害關係（例如系統切換事故、交接遺漏、報價責任歸屬死局）。',
        bannedClichesZh: ['客戶臨時加一個小微調', '會議室少轉接線', '溫和確認專案進度']
      },
      community_etiquette: {
        labelZh: '社區、健身房與共享空間禮儀',
        domainAffinity: ['slang'],
        cooldownDays: 4,
        weight: 0.45,
        preferredModes: ['listening', 'drama'],
        hookDirectionZh: '避免寫成「瑜伽課早到搶位鬥嘴後和解」；須聚焦明確的共享規則衝突、佔用資源的僵局或現場難以開口的尷尬對峙。',
        bannedClichesZh: ['瑜伽館搶位與寒暄', '健身房或社區客套和解', '鄰居小誤會馬上說開']
      },
      // === B. 一般日常與文化象限（2 天冷卻） ===
      everyday_social: {
        labelZh: '人際摩擦、友情界線與家庭互動',
        domainAffinity: ['slang'],
        cooldownDays: 2,
        weight: 1.0,
        preferredModes: ['listening', 'drama'],
        hookDirectionZh: '抓住真實生活中「說真話傷感情、不說又害對方踩雷」的微刺痛瞬間，包含具體物件、金額、借貸或承諾落空。',
        bannedClichesZh: ['純閒聊推薦播客', '毫無代價的客套約飯']
      },
      digital_media: {
        labelZh: '演算法、平台設計與現代數位陷阱',
        domainAffinity: ['culture'],
        cooldownDays: 2,
        weight: 1.1,
        preferredModes: ['reading', 'listening', 'drama'],
        hookDirectionZh: '拆解具體的數位介面機制或商業運作（如外送幽靈廚房、動態定價、暗黑介面、AI 生成內容信任崩潰），不要空談「少滑手機對身體好」。',
        bannedClichesZh: ['睡前少滑手機', '短影音讓人分心的一般建議']
      },
      culture_shock: {
        labelZh: '跨文化衝擊與地方潛規則',
        domainAffinity: ['slang', 'culture'],
        cooldownDays: 2,
        weight: 1.1,
        preferredModes: ['reading', 'listening', 'drama'],
        hookDirectionZh: '聚焦「照母國常識做卻當場社死或踩雷」的具體規則反差（如結帳小費平板壓力、餐桌規矩、公共場所沉默規範、時間觀誤讀）。',
        bannedClichesZh: ['異國咖啡廳閒聊天氣', '籠統讚美多元文化']
      },
      // === C. 高張力非都會／實務象限（2 天冷卻，較高權重） ===
      science_curiosity: {
        labelZh: '反直覺科普與感官／認知機制',
        domainAffinity: ['culture'],
        cooldownDays: 2,
        weight: 1.25,
        preferredModes: ['reading', 'listening'],
        hookDirectionZh: '以「違反日常直覺的具體現象」開場，拆解背後的物理、生理或心理機制（感官錯覺、記憶偏差、聲音與環境效應、材料科學）。',
        bannedClichesZh: ['籠統介紹科技進步', '缺乏具體機制的雞湯科普']
      },
      history_story: {
        labelZh: '冷門歷史事件、誤判與時代趣聞',
        domainAffinity: ['culture'],
        cooldownDays: 2,
        weight: 1.25,
        preferredModes: ['reading', 'listening'],
        hookDirectionZh: '鎖定單一具體歷史插曲、地圖陷阱、制度烏龍、發明意外或荒謬誤判，講清楚當時資訊落差與後續連鎖反應。',
        bannedClichesZh: ['泛談歷史很重要', '沒有具體人物或事件年代的教科書總述']
      },
      nature_ecology: {
        labelZh: '自然生態、動物行為與極端環境',
        domainAffinity: ['culture'],
        cooldownDays: 2,
        weight: 1.2,
        preferredModes: ['reading'],
        hookDirectionZh: '從一個反常的生態適應、物種互動、都市野生動物或保育副作用切入（如保護單一物種反而打亂食物鏈）。',
        bannedClichesZh: ['空泛環保口號與少用塑膠', '溫馨可愛但無張力的動物介紹']
      },
      architecture_urban: {
        labelZh: '城市建築、基礎設施與隱藏空間設計',
        domainAffinity: ['culture', 'workplace'],
        cooldownDays: 2,
        weight: 1.2,
        preferredModes: ['reading', 'listening'],
        hookDirectionZh: '聚焦「街頭看得見但多數人不知道用途」的設計、敵意建築、假立面、地下排水／通風／防震工程或公共空間動線失誤。',
        bannedClichesZh: ['籠統讚美綠建築', '咖啡廳文青裝潢心得']
      },
      real_blunder: {
        labelZh: '真實商業、工程或營運翻車案例',
        domainAffinity: ['workplace', 'culture'],
        cooldownDays: 2,
        weight: 1.3,
        preferredModes: ['reading', 'listening', 'drama'],
        hookDirectionZh: '以一個真實或高度寫實的失誤為核心（單位換算失誤、自動化規則失控、標錯價格、供應鏈連鎖停擺、安全檢查被忽略），強調原因鏈與真實損失。',
        bannedClichesZh: ['無事發生的流程檢討', '最後奇蹟補救零損失']
      },
      social_dilemma: {
        labelZh: '無標準答案的社會／倫理兩難',
        domainAffinity: ['culture', 'slang'],
        cooldownDays: 2,
        weight: 1.25,
        preferredModes: ['reading', 'listening', 'drama'],
        hookDirectionZh: '雙方論點都合理、都有實際受損者，沒有任何中立解答（如機上權益衝突、觀光稅與當地房租、AI 代寫的情感真實性、演算法公平性）。',
        bannedClichesZh: ['強行得出大家都同意的折衷結論', '單邊說教式批判']
      },
      money_psychology: {
        labelZh: '金錢心理、定價陷阱與風險盲區',
        domainAffinity: ['culture', 'workplace', 'slang'],
        cooldownDays: 2,
        weight: 1.3,
        preferredModes: ['reading', 'listening', 'drama'],
        hookDirectionZh: '剖析具體消費或風險行為背後的心理偏誤（價格錨點、湊免運進度條、沉沒成本不肯停損、二手來源鑑定、保固耗損文字遊戲、交易程式失控）。',
        bannedClichesZh: ['存錢很重要的理財雞湯', '重複舊的心理帳戶專案預算範例']
      },
      travel_crisis: {
        labelZh: '海外旅遊突發危機與現場攻防',
        domainAffinity: ['workplace', 'slang'],
        cooldownDays: 2,
        weight: 1.3,
        preferredModes: ['listening', 'drama'],
        hookDirectionZh: '高時間壓力＋具體證據或規定衝突（取還車刮痕舉證、登機箱鐵框超規、飯店超賣降級、退稅拆箱、跨國代辦罰單費、轉機行李遺失）。',
        bannedClichesZh: ['順利辦好入住的日常對話', '單純問路找咖啡廳']
      },
      backstage_craft: {
        labelZh: '幕後職人、技術故障與非白領現場',
        domainAffinity: ['workplace', 'slang'],
        cooldownDays: 2,
        weight: 1.3,
        preferredModes: ['listening', 'drama', 'reading'],
        hookDirectionZh: '徹底跳脫白領辦公室！設定在餐廳後廚、博物館庫房、劇院後台、維修站、拍賣／二手古物店、物流倉儲、獸醫診間等真實作業現場，帶有硬體故障或專業攻防。',
        bannedClichesZh: ['把背景換成辦公室開會', '寫成毫無專業細節的泛泛抱怨']
      },
      body_fitness: {
        labelZh: '身體機制、耐力運動與飲食生理',
        domainAffinity: ['culture', 'slang'],
        cooldownDays: 2,
        weight: 1.15,
        preferredModes: ['reading', 'listening', 'drama'],
        hookDirectionZh: '拆解具體生理現象或運動現場反差（時差調整、陌生環境半腦守夜、午後斷電、久坐拉筋盲區、耐力賽撞牆期、教練／物理治療師現場抓包偷懶）。',
        bannedClichesZh: ['多喝水多睡覺的衛教宣導', '空泛稱讚運動有益健康']
      }
    },
    MODULE_CATEGORY_POOLS: {
      R1_DAILY: ['science_curiosity', 'history_story', 'nature_ecology', 'architecture_urban', 'body_fitness', 'digital_media', 'culture_shock'],
      R2_IELTS: ['money_psychology', 'real_blunder', 'social_dilemma', 'nature_ecology', 'architecture_urban', 'science_curiosity', 'history_story', 'office_project'],
      L1_TOEIC: ['office_project', 'billing_subscription', 'travel_crisis', 'backstage_craft', 'real_blunder', 'commute_transit'],
      L2_CASUAL: ['everyday_social', 'body_fitness', 'travel_crisis', 'culture_shock', 'social_dilemma', 'history_story', 'science_curiosity', 'community_etiquette'],
      D1_DRAMA: ['travel_crisis', 'backstage_craft', 'money_psychology', 'social_dilemma', 'culture_shock', 'real_blunder', 'everyday_social', 'body_fitness', 'billing_subscription', 'office_project']
    },
    TENSION_ENGINES: [
      { id: 'info_asymmetry', labelZh: '資訊不對稱', tier: 'mid', weight: 1.0, compatibleModes: ['reading', 'listening', 'drama'], promptRuleZh: '關鍵事實只有一方知道（或直到後段才揭露），導致前期雙方基於不同前提做判斷或誤判彼此動機。', incompatibleCategories: [] },
      { id: 'countdown_pressure', labelZh: '倒數壓力', tier: 'high', weight: 1.0, compatibleModes: ['listening', 'drama'], promptRuleZh: '必須設定明確且逼近的時間死線（例如關櫃前 10 分鐘、開幕前夜、出餐前 90 分鐘），逼出高壓取捨與不耐煩感。', incompatibleCategories: ['history_story'] },
      { id: 'third_party_squeeze', labelZh: '第三人夾心餅乾', tier: 'high', weight: 1.0, compatibleModes: ['listening', 'drama', 'reading'], promptRuleZh: '核心角色（如店員、空服員、工程師、策展人）夾在兩個互相衝突的規定／角色之間，安撫一邊就會得罪另一邊。', incompatibleCategories: ['science_curiosity', 'nature_ecology'] },
      { id: 'counterintuitive_mechanism', labelZh: '反直覺機制', tier: 'mid', weight: 1.0, compatibleModes: ['reading', 'listening'], promptRuleZh: '常識推測的結果與實際發生的結果正好相反；必須說清楚底層運作原理為何打破直覺。', incompatibleCategories: [] },
      { id: 'rule_loophole', labelZh: '規則漏洞／文字遊戲', tier: 'high', weight: 1.0, compatibleModes: ['reading', 'listening', 'drama'], promptRuleZh: '衝突圍繞一條字面寫得很清楚、實際執行卻荒謬或卡死的條款／定義（保固除外條款、尺寸標準、退換資格、合約附註）。', incompatibleCategories: ['nature_ecology'] },
      { id: 'sunk_cost_escalation', labelZh: '沉沒成本越陷越深', tier: 'high', weight: 1.0, compatibleModes: ['reading', 'drama', 'listening'], promptRuleZh: '主角或團隊因為已經投入太多時間、金錢或面子，明知繼續撐下去會更慘，卻仍難以立刻停損。', incompatibleCategories: ['science_curiosity'] },
      { id: 'unintended_backfire', labelZh: '好心／優化反而搞砸', tier: 'mid', weight: 1.0, compatibleModes: ['reading', 'listening', 'drama'], promptRuleZh: '原本為了省錢、提高效率、保護某物或討好用戶的善意設計，卻觸發意料之外的負面連鎖效應。', incompatibleCategories: [] },
      { id: 'status_reversal', labelZh: '權力／身分／預期反轉', tier: 'high', weight: 1.0, compatibleModes: ['listening', 'drama', 'reading'], promptRuleZh: '開場佔盡優勢或看似理直氣壯的一方，在中後段因一個具體證據或內行細節被逆轉，局勢翻盤。', incompatibleCategories: [] },
      { id: 'invisible_cost', labelZh: '看不見的隱藏代價', tier: 'mid', weight: 1.0, compatibleModes: ['reading', 'listening'], promptRuleZh: '表面免費、省事或划算的選項，實際把成本轉嫁到時間、健康、他人勞動、環境或未來維護費上。', incompatibleCategories: [] },
      { id: 'forced_choice', labelZh: '非此即彼的零和選擇', tier: 'high', weight: 1.0, compatibleModes: ['reading', 'listening', 'drama'], incompatibleEndings: ['pragmatic_compromise'], promptRuleZh: '明確封死「兩全其美」的逃生口——選 A 就確定失去 B，必須承受實際代價。', incompatibleCategories: [] },
      { id: 'no_tension', labelZh: '中性日常／無刻意衝突', tier: 'low', weight: 0.35, compatibleModes: ['reading', 'listening', 'drama'], promptRuleZh: '不硬造狗血衝突；聚焦自然的生活觀察、細節交換或輕鬆互動，保留真實日常呼吸感。', incompatibleCategories: ['travel_crisis', 'real_blunder', 'social_dilemma'] }
    ],
    ENDING_VARIANTS: [
      {
        id: 'botched_lesson', labelZh: '徹底搞砸的真實教訓', weight: 1.2, allowedTiers: ['high', 'mid'], compatibleModes: ['reading', 'listening', 'drama'],
        promptRuleZh: {
          reading: '不要寫成「問題順利解決」；結尾停在真實損失、錯失窗口或無法挽回的教訓上，冷靜點出盲點即可，禁止強行撒雞湯。',
          listening: '沒有神奇補救！對話結束時問題確實沒救回來，留下真實代價、尷尬或硬著頭皮接受損失的苦笑。',
          drama: '收尾停在「確定翻車」或必須吃下實際罰款／損失的瞬間，不要安排最後一秒奇蹟逆轉或皆大歡喜。'
        }
      },
      {
        id: 'unresolved_dilemma', labelZh: '無標準答案的兩難', weight: 1.25, allowedTiers: ['high', 'mid'], compatibleModes: ['reading', 'listening', 'drama'],
        promptRuleZh: {
          reading: '兩派證據與立場都站得住腳；結尾拒絕給出單一標準答案，精準點出兩者無法同時滿足的核心矛盾。',
          listening: '雙方各自講完最有力的理由後仍無法說服彼此，對話收在僵持或「這題真的無解」的沉默張力裡。',
          drama: '兩邊都覺得自己完全佔理，最終沒有誰認輸或折衷，留下略帶火藥味但寫實的懸而未決。'
        }
      },
      {
        id: 'absurd_twist', labelZh: '帶點荒謬感的烏龍反轉', weight: 1.2, allowedTiers: ['high', 'mid', 'low'], compatibleModes: ['reading', 'listening', 'drama'],
        promptRuleZh: {
          reading: '最後揭露一個令人哭笑不得的諷刺結果或歷史烏龍，用冷峻的敘事節奏呈現荒謬反差。',
          listening: '眼看原本的問題解決了一半，尾段卻冒出一個更離譜的新狀況或誤會，讓雙方同時傻眼。',
          drama: '在結尾拋出荒謬但合乎前文伏筆的冷反轉（例如查了半天才發現搞錯根本對象或規則自打臉）。'
        }
      },
      {
        id: 'firm_boundary', labelZh: '明確劃清界線／各自退場', weight: 1.0, allowedTiers: ['high', 'mid'], compatibleModes: ['reading', 'listening', 'drama'],
        promptRuleZh: {
          reading: '紀錄一方在評估代價後果斷止損或拒絕妥協，即使關係因此降溫也維持原則。',
          listening: '禮貌但毫無讓步——一方明確拒絕不合理條件或放棄這次合作，沒有假裝和氣圓場。',
          drama: '主角終於停止配合，用冷靜俐落的語氣劃下硬底線並各自走開，不強行塞入溫情和解。'
        }
      },
      {
        id: 'dry_humor_open', labelZh: '留白與冷幽默收尾', weight: 1.15, allowedTiers: ['low', 'mid', 'high'], compatibleModes: ['reading', 'listening', 'drama'],
        promptRuleZh: {
          reading: '用一個具體的小細節、對照畫面或微微自嘲的觀察收尾，不替讀者總結大道理。',
          listening: '用一句帶點冷幽默、反諷或無奈的短句自然切斷，留出餘韻，不要總結「今天學到什麼」。',
          drama: '停在一個微妙的眼神或一句乾脆的冷幽默吐槽，讓讀者自己回味餘波。'
        }
      },
      {
        id: 'partial_damage_control', labelZh: '止血而非雙贏', weight: 1.0, allowedTiers: ['mid', 'high'], compatibleModes: ['reading', 'listening', 'drama'],
        promptRuleZh: {
          reading: '承認完美方案不存在，改呈現實務上「如何在兩個都不理想的結果中選較不痛的那個」來止血。',
          listening: '問題只救回一半，雙方各承擔一部分不情願的麻煩或額外成本，勉強把事情撐下去。',
          drama: '沒有誰覺得賺到，最後只是在爛選項裡挑一個稍微能接受的權宜之計，帶著無奈收尾。'
        }
      },
      {
        id: 'pragmatic_compromise', labelZh: '理性對齊／務實折衷', weight: 0.45, allowedTiers: ['low', 'mid'], compatibleModes: ['reading', 'listening', 'drama'],
        promptRuleZh: {
          reading: '以清楚的條件交換與現實限制提出折衷方案，但仍須誠實保留該方案的缺點與代價。',
          listening: '各自讓出一小步並確認具體時間、條件或責任，語氣務實不誇張煽情。',
          drama: '在拉鋸後達成具體但有限度的交易，留下一點討價還價後的疲憊或幽默感。'
        }
      }
    ],
    LEGACY_CATEGORY_KEYWORDS: {
      commute_transit: ['通勤', '電車', '渡輪', '火車', '班表', '航空', '航班', '暴雪', '機場', '地鐵', 'commute', 'tram', 'ferry', 'train', 'rail', 'airline', 'flight', 'transit', 'schedule'],
      billing_subscription: ['訂閱', '綁定', '套餐', '月費', '帳單', '續約', '違約金', '退訂', 'subscription', 'bundle', 'billing', 'renewal', 'waive', 'fee', 'discount'],
      office_project: ['專案', '客戶', '需求', '預算', '例會', '簡報', '投影', '轉接', '績效', '外包', '新人', 'client', 'project', 'budget', 'stand-up', 'meeting', 'briefing', 'adapter', 'deadline', 'scope'],
      community_etiquette: ['瑜伽', '健身房', '合租', '室友', '鄰居', '二手市集', '圖書館', '社區', 'yoga', 'gym', 'roommate', 'neighbor', 'community', 'etiquette'],
      travel_crisis: ['租車', '刮痕', '超賣', '海關', '退稅', '行李', '登機', 'rental car', 'overbook', 'overbooked', 'customs', 'luggage'],
      backstage_craft: ['策展', '博物館', '後廚', '主廚', '冷凍庫', '劇院', '維修', '倉儲', 'curator', 'museum', 'kitchen', 'backstage', 'warehouse'],
      money_psychology: ['心理帳戶', '沉沒成本', '錨點', '保固', '免運', '理賠', '交易', 'mental accounting', 'sunk cost', 'anchoring', 'warranty'],
      digital_media: ['短影音', '演算法', '已讀不回', '幽靈廚房', 'ai', 'algorithm', 'push alert', 'ghost kitchen'],
      architecture_urban: ['建築', '通風井', '立面', '長椅', '排水', 'facade', 'architecture', 'urban'],
      science_curiosity: ['氣壓', '味覺', '睡眠', '生理', '物理', '壓電', '靜電', 'sensory', 'physiology'],
      body_fitness: ['物理治療', '拉筋', '重訓', '半馬', '時差', '午睡', 'stretch', 'marathon', 'jet lag'],
      real_blunder: ['翻車', '換算失誤', '失控', '當機', 'blunder', 'outage', 'unit error'],
      history_story: ['歷史', '地圖', '假街道', 'history', 'trap street', 'cartography'],
      nature_ecology: ['生態', '物種', '棲地', '食物鏈', 'ecology', 'species', 'habitat'],
      social_dilemma: ['旅遊稅', '觀光稅', '兩難', '權利', 'tourist tax', 'dilemma', 'dispute'],
      culture_shock: ['文化', '小費', '問路', 'culture', 'tipping'],
      everyday_social: ['放鴿子', 'AA 制', '冷場', 'Podcast', 'friend', 'split the bill']
    },
    SHARPNESS_ANCHORS: [
      { mode: 'drama / listening (social_dilemma + third_party_squeeze)', text: '長途航班放倒椅背的權利大戰：前座堅持這是買票的合法權益、後座打開的筆電螢幕差點被壓裂，空服員夾在中間講哪邊都安撫不了。' },
      { mode: 'listening (travel_crisis + countdown_pressure)', text: '廉航登機口的尺寸鐵框修羅場：登機箱輪子卡住多出一公分面臨現場八十歐元罰款，登機門只剩十二分鐘關閉，旅客當場把三件大衣往身上套。' },
      { mode: 'reading (real_blunder + counterintuitive_mechanism)', text: '1999 年火星氣象軌道器因合作團隊沒對齊公制與英制單位而在大氣層燒毀，一點二五億美元蒸發在一個沒有任何複查機制攔住的數字上。' },
      { mode: 'reading (architecture_urban + invisible_cost)', text: '倫敦 Leinster Gardens 的 23、24 號看起來和左右鄰居一樣，其實只是一面假立面：後面沒有房子，是當年蒸汽地鐵留下的通風缺口。' }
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
        '冷門現象背後的生理、物理或行為經濟學機制',
        '系統性翻車解剖（一個小誤判如何層層放大成災難）',
        '價值觀正面衝撞（雙方立場都站得住腳，無法折衷）'
      ],
      listening: [
        '資訊落差與誤會（聊到一半才發現雙方理解完全不同）',
        '現場突發危機與追責（硬體/行程/庫存當場出包，雙方在止血方式上意見相反）',
        '逐幀舉證與規則對質（一方堅持照章索賠或拒認，另一方翻出具體證據反擊）',
        '認知盲區被當場拆穿（一方以為佔了便宜或找了藉口，被內行細節一秒識破）',
        '價值觀與權益正面交鋒（雙方都合規且有理，但利益直接互斥）',
        '好心辦壞事引發連鎖烏龍（補救動作越修越亂，直到更離譜的真相曝光）',
        '不對等的客服／官僚拉鋸（一方被困在死板規則與行政費裡，無法輕鬆脫身）',
        '資源有限下的立場談判（禮貌不同意 Agree to disagree）',
        '中性日常資訊交換（核對細節與現況，無戲劇化衝突）'
      ],
      drama: [
        '高情商委婉拒絕與禮貌推託（話中有話但不撕破臉）',
        '現場突發危機與追責（硬體/行程/庫存當場出包，雙方在止血方式上意見相反）',
        '逐幀舉證與規則對質（一方堅持照章索賠或拒認，另一方翻出具體證據反擊）',
        '認知盲區被當場拆穿（一方以為佔了便宜或找了藉口，被內行細節一秒識破）',
        '價值觀與權益正面交鋒（雙方都合規且有理，但利益直接互斥）',
        '好心辦壞事引發連鎖烏龍（補救動作越修越亂，直到更離譜的真相曝光）',
        '不對等的客服／官僚拉鋸（一方被困在死板規則與行政費裡，無法輕鬆脫身）',
        '自嘲打圓場化解尷尬（帶點幽默但沒達成完美共識）',
        '中性日常對接（輕鬆交換情報，節奏明快）'
      ]
    },
    CONFLICT_TIERS: {
      '反直覺悖論（看似省錢或有效率，實則代價高昂）': 'high',
      '世代或跨文化對同一現象的逆向解讀': 'mid',
      '雙面利弊拉鋸（沒有絕對好壞的真實兩難）': 'high',
      '冷門現象背後的生理、物理或行為經濟學機制': 'mid',
      '系統性翻車解剖（一個小誤判如何層層放大成災難）': 'high',
      '價值觀正面衝撞（雙方立場都站得住腳，無法折衷）': 'high',
      '資訊落差與誤會（聊到一半才發現雙方理解完全不同）': 'mid',
      '現場突發危機與追責（硬體/行程/庫存當場出包，雙方在止血方式上意見相反）': 'high',
      '逐幀舉證與規則對質（一方堅持照章索賠或拒認，另一方翻出具體證據反擊）': 'high',
      '認知盲區被當場拆穿（一方以為佔了便宜或找了藉口，被內行細節一秒識破）': 'mid',
      '價值觀與權益正面交鋒（雙方都合規且有理，但利益直接互斥）': 'high',
      '好心辦壞事引發連鎖烏龍（補救動作越修越亂，直到更離譜的真相曝光）': 'mid',
      '不對等的客服／官僚拉鋸（一方被困在死板規則與行政費裡，無法輕鬆脫身）': 'high',
      '資源有限下的立場談判（禮貌不同意 Agree to disagree）': 'low',
      '中性日常資訊交換（核對細節與現況，無戲劇化衝突）': 'low',
      '高情商委婉拒絕與禮貌推託（話中有話但不撕破臉）': 'low',
      '自嘲打圓場化解尷尬（帶點幽默但沒達成完美共識）': 'low',
      '中性日常對接（輕鬆交換情報，節奏明快）': 'low'
    },
    VIBE_FILTERS: [
      { id: 'pragmatic_neutral', label: '務實中性 (Pragmatic & Neutral)' },
      { id: 'everyday_calm', label: '日常平實 (Everyday Calm)' },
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
      'en-IN': ['on priority', 'at the earliest', 'take a call', 'prepone', 'do the needful', 'kindly confirm'],
      'en-NZ': ['sweet as', 'keen', 'yeah nah', 'heaps good', 'choice'],
      'en-ZA': ['howzit', 'just now', 'now-now', 'is it', 'lekker', 'braai']
    },
    REGIONAL_EXPR_REGISTER: {
      workplace: ['touch base', 'ballpark figure', 'on the same page', 'circle back', 'keep me posted', 'take it on board', 'run it by you', 'on priority', 'at the earliest', 'take a call', 'prepone', 'do the needful', 'kindly confirm', 'wrap up', 'straightforward'],
      casual: ['call it a day', 'rain check', 'low-key', 'sorted', 'pop over', 'bit of a faff', 'chuffed', 'no drama', 'flat out', 'give it a crack', 'keen as', 'good on you', 'duck out', 'suss out', 'grab a bite', 'grand', 'dead right', 'fair play', 'no bother', 'sweet as', 'yeah nah', 'heaps good', 'howzit', 'lekker', 'braai']
    }
  };

  const PLURAL_ENGLISH_KWS = new Set([
    'fee', 'rail', 'client', 'friend', 'schedule', 'tram', 'ferry', 'train', 'flight',
    'airline', 'budget', 'meeting', 'deadline', 'gym', 'neighbor', 'roommate', 'habit',
    'dilemma', 'dispute', 'commute', 'project', 'briefing', 'adapter', 'customs', 'blunder', 'outage'
  ]);

  function parseUtcDateMs(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const ms = Date.UTC(y, mo - 1, d);
    if (!Number.isFinite(ms)) return null;
    const dt = new Date(ms);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return ms;
  }

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function matchKeyword(hay, kw) {
    const k = String(kw || '').toLowerCase().trim();
    if (!k) return false;
    if (/^[a-z0-9][a-z0-9\s-]*$/i.test(k)) {
      const pattern = PLURAL_ENGLISH_KWS.has(k) ? `\\b${escapeRe(k)}s?\\b` : `\\b${escapeRe(k)}\\b`;
      return new RegExp(pattern, 'i').test(hay);
    }
    return hay.includes(k);
  }

  function inferTopicCategory(text = '', fallbackCategory = '') {
    const hay = String(text || '').toLowerCase();
    if (!hay) return fallbackCategory;
    const kwMap = SHARED_MATRIX.LEGACY_CATEGORY_KEYWORDS || {};
    const matchedZh = [];
    for (const keywords of Object.values(kwMap)) {
      for (const kw of keywords) {
        if (!/^[a-z0-9][a-z0-9\s-]*$/i.test(kw) && hay.includes(kw.toLowerCase())) {
          matchedZh.push(kw.toLowerCase());
        }
      }
    }
    const isSuppressedZh = (kw) => {
      const k = kw.toLowerCase();
      return matchedZh.some(other => other.length > k.length && other.includes(k));
    };
    let bestCat = '';
    let bestScore = 0;
    let tied = false;
    for (const [cat, keywords] of Object.entries(kwMap)) {
      let score = 0;
      for (const kw of keywords) {
        if (!/^[a-z0-9][a-z0-9\s-]*$/i.test(kw) && isSuppressedZh(kw)) continue;
        if (matchKeyword(hay, kw)) score += 1;
      }
      if (score > bestScore) { bestScore = score; bestCat = cat; tied = false; }
      else if (score === bestScore && score > 0) { tied = true; }
    }
    if (tied) return fallbackCategory;
    return bestCat || fallbackCategory;
  }

  function getAllowedEndingsForTension(tensionObj, mode) {
    const allEndings = (SHARED_MATRIX.ENDING_VARIANTS || []).filter(e => (e.compatibleModes || []).includes(mode));
    if (!tensionObj) return allEndings;
    const tObj = typeof tensionObj === 'string'
      ? (SHARED_MATRIX.TENSION_ENGINES || []).find(t => t.id === tensionObj)
      : tensionObj;
    if (!tObj) return allEndings;
    const banned = new Set(tObj.incompatibleEndings || []);
    const tier = tObj.tier || '';
    const filtered = allEndings.filter(e => (!tier || (e.allowedTiers || []).includes(tier)) && !banned.has(e.id));
    return filtered.length ? filtered : allEndings.filter(e => !banned.has(e.id));
  }

  function getAllowedEndingsForConflict(conflictObj, mode) {
    if (!conflictObj) return (SHARED_MATRIX.ENDING_VARIANTS || []).filter(e => (e.compatibleModes || []).includes(mode));
    if (typeof conflictObj === 'object' && (conflictObj.incompatibleEndings || (SHARED_MATRIX.TENSION_ENGINES || []).some(t => t.id === conflictObj.id))) {
      return getAllowedEndingsForTension(conflictObj, mode);
    }
    const byTensionId = typeof conflictObj === 'string' && (SHARED_MATRIX.TENSION_ENGINES || []).find(t => t.id === conflictObj);
    if (byTensionId) return getAllowedEndingsForTension(byTensionId, mode);
    const allEndings = (SHARED_MATRIX.ENDING_VARIANTS || []).filter(e => (e.compatibleModes || []).includes(mode));
    const tier = typeof conflictObj === 'string'
      ? (SHARED_MATRIX.CONFLICT_TIERS?.[conflictObj] || '')
      : (conflictObj.tier || SHARED_MATRIX.CONFLICT_TIERS?.[conflictObj.text] || '');
    if (!tier) return allEndings;
    const filtered = allEndings.filter(e => (e.allowedTiers || []).includes(tier));
    return filtered.length ? filtered : allEndings;
  }

  function buildCooledCategories(ledger = {}, seedDateStr = '', opts = {}) {
    const refMs = parseUtcDateMs(seedDateStr);
    const ignoreDate = opts?.ignoreDate || '';
    const cooledCategories = new Set();
    const recentModuleEndings = new Map([['reading', new Map()], ['listening', new Map()], ['drama', new Map()]]);
    const recentTensions = new Map();
    const categoryLastSeen = new Map();
    if (refMs === null) {
      if (seedDateStr) console.warn(`[warn] buildCooledCategories: invalid seedDate "${seedDateStr}", cooldown skipped`);
      return { cooledCategories, recentModuleEndings, recentTensions, categoryLastSeen };
    }
    const rh = ledger?.recentHistory || {};
    for (const mod of ['reading', 'listening', 'drama']) {
      for (const item of (rh[mod] || [])) {
        if (!item?.savedAt || (ignoreDate && item.savedAt === ignoreDate)) continue;
        const itemMs = parseUtcDateMs(item.savedAt);
        if (itemMs === null) continue;
        const diffDays = Math.floor((refMs - itemMs) / 86400000);
        if (diffDays < 0) continue; // Ignore future entries
        if (item.topic_category === 'custom') continue; // Manual topics never cool any category/ending/tension
        const cat = (item.topic_category && SHARED_MATRIX.TOPIC_CATEGORIES[item.topic_category])
          ? item.topic_category
          : inferTopicCategory(`${item.topic_hook || ''} ${item.title || ''} ${item.topic || ''} ${item.topic_angle || ''}`);
        if (cat) {
          const prev = categoryLastSeen.get(cat);
          if (prev === undefined || diffDays < prev) categoryLastSeen.set(cat, diffDays);
          const cd = SHARED_MATRIX.TOPIC_CATEGORIES[cat]?.cooldownDays ?? 2;
          if (diffDays < cd) cooledCategories.add(cat);
        }
        if (item.ending_variant) {
          const modMap = recentModuleEndings.get(mod);
          const prevE = modMap.get(item.ending_variant);
          if (prevE === undefined || diffDays < prevE) modMap.set(item.ending_variant, diffDays);
        }
        if (item.tension_engine) {
          const prevT = recentTensions.get(item.tension_engine);
          if (prevT === undefined || diffDays < prevT) recentTensions.set(item.tension_engine, diffDays);
        }
      }
    }
    return { cooledCategories, recentModuleEndings, recentTensions, categoryLastSeen };
  }

  function buildRecentTabooHooks(ledger = {}, seedDateStr = '', { lookbackDays = 21, maxItems = 105, ignoreDate = '' } = {}) {
    const refMs = parseUtcDateMs(seedDateStr);
    if (refMs === null) {
      if (seedDateStr) console.warn(`[warn] buildRecentTabooHooks: invalid seedDate "${seedDateStr}", taboo hooks skipped`);
      return [];
    }
    const rh = ledger?.recentHistory || {};
    const collected = [];
    for (const mod of ['reading', 'listening', 'drama']) {
      for (const item of (rh[mod] || [])) {
        if (!item?.savedAt || (ignoreDate && item.savedAt === ignoreDate)) continue;
        const itemMs = parseUtcDateMs(item.savedAt);
        if (itemMs === null) continue;
        const diffDays = Math.floor((refMs - itemMs) / 86400000);
        if (diffDays < 0 || diffDays > lookbackDays) continue;
        const rawLabel = item.topic_hook || item.title || item.topic || item.topic_angle || '';
        const label = String(rawLabel).replace(/\s+/g, ' ').trim().slice(0, 55);
        if (!label) continue;
        const category = item.topic_category === 'custom'
          ? 'custom'
          : ((item.topic_category && SHARED_MATRIX.TOPIC_CATEGORIES[item.topic_category])
            ? item.topic_category
            : inferTopicCategory(`${item.topic_hook || ''} ${item.title || ''} ${item.topic || ''} ${item.topic_angle || ''}`));
        collected.push({ date: item.savedAt, mod, category: category || 'general', label });
      }
    }
    collected.sort((a, b) => b.date.localeCompare(a.date));
    const seen = new Set();
    const out = [];
    for (const row of collected) {
      const key = row.label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(row);
      if (out.length >= maxItems) break;
    }
    return out;
  }

  function pickWeighted(list, getWeight, rng = Math.random) {
    if (!Array.isArray(list) || !list.length) return null;
    const weights = list.map(x => Math.max(0.01, Number(getWeight(x)) || 0));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rng() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  function pickDailyTopicSlot({
    mode = 'reading',
    pool = [],
    domainAffinityHint = '',
    ledgerState = {},
    usedCategoriesToday = new Set(),
    usedEndingsToday = new Set(),
    usedTensionsToday = new Set(),
    rng = Math.random,
    manualTopic = ''
  } = {}) {
    if (manualTopic) {
      return {
        topicCategory: 'custom',
        categoryLabelZh: '自訂主題',
        hookDirectionZh: '',
        bannedClichesZh: [],
        tensionEngine: '',
        tensionLabelZh: '',
        tensionRuleZh: '',
        endingVariant: '',
        endingLabelZh: '',
        endingRuleZh: ''
      };
    }

    const cats = SHARED_MATRIX.TOPIC_CATEGORIES || {};
    const allCatIds = Object.keys(cats);
    const cooled = ledgerState.cooledCategories || new Set();
    const lastSeen = ledgerState.categoryLastSeen || new Map();
    const recentEndingsMap = ledgerState.recentModuleEndings?.get?.(mode);
    const recentTensions = ledgerState.recentTensions || new Map();

    const tier1 = pool.filter(c => cats[c] && !usedCategoriesToday.has(c) && !cooled.has(c));
    const tier2 = allCatIds.filter(c => (cats[c].preferredModes || []).includes(mode) && !usedCategoriesToday.has(c) && !cooled.has(c));
    const tier3 = pool.filter(c => cats[c] && !usedCategoriesToday.has(c));
    const fallbackPool = allCatIds.filter(c => !usedCategoriesToday.has(c));

    let topicCategory = '';
    if (tier1.length || tier2.length) {
      const chosenPool = tier1.length ? tier1 : tier2;
      topicCategory = pickWeighted(chosenPool, c => {
        const base = cats[c]?.weight ?? 1.0;
        const daysAgo = lastSeen.get(c);
        const lruMult = daysAgo === undefined ? 1.8 : Math.min(1.8, 0.7 + daysAgo * 0.15);
        const affinityMult = (domainAffinityHint && (cats[c]?.domainAffinity || []).includes(domainAffinityHint)) ? 1.3 : 1.0;
        return base * lruMult * affinityMult;
      }, rng);
    } else {
      const degPool = tier3.length ? tier3 : (fallbackPool.length ? fallbackPool : allCatIds);
      const ratioOf = (c) => {
        const daysAgo = lastSeen.get(c);
        const cd = cats[c]?.cooldownDays ?? 2;
        return daysAgo === undefined ? 999 : (daysAgo / cd);
      };
      const maxRatio = Math.max(...degPool.map(ratioOf));
      const best = degPool.filter(c => Math.abs(ratioOf(c) - maxRatio) < 1e-6);
      topicCategory = best[Math.floor(rng() * best.length)] || degPool[0];
    }
    if (topicCategory) usedCategoriesToday.add(topicCategory);

    const catMeta = cats[topicCategory] || { labelZh: topicCategory, hookDirectionZh: '', bannedClichesZh: [] };
    const tAll = (SHARED_MATRIX.TENSION_ENGINES || []).filter(t => (t.compatibleModes || []).includes(mode) && !(t.incompatibleCategories || []).includes(topicCategory));
    const tNotToday = tAll.filter(t => !usedTensionsToday.has(t.id));
    const tNotYesterday = tNotToday.filter(t => {
      const d = recentTensions.get(t.id);
      return d === undefined || d >= 2;
    });
    const tPool = tNotYesterday.length ? tNotYesterday : (tNotToday.length ? tNotToday : (tAll.length ? tAll : SHARED_MATRIX.TENSION_ENGINES));
    const tension = pickWeighted(tPool, t => {
      const base = t.weight ?? 1.0;
      const d = recentTensions.get(t.id);
      const lru = d === undefined ? 1.5 : Math.min(1.5, 0.4 + d * 0.25);
      return base * lru;
    }, rng);
    if (tension) usedTensionsToday.add(tension.id);

    const eAllowed = getAllowedEndingsForTension(tension, mode);
    const eNotToday = eAllowed.filter(e => !usedEndingsToday.has(e.id));
    const ePool = eNotToday.length ? eNotToday : eAllowed;
    const ending = pickWeighted(ePool, e => {
      const base = e.weight ?? 1.0;
      const d = recentEndingsMap instanceof Map ? recentEndingsMap.get(e.id) : undefined;
      const lru = d === undefined ? 1.8 : (d <= 1 ? 0.35 : Math.min(1.8, 0.7 + d * 0.2));
      return base * lru;
    }, rng);
    if (ending) usedEndingsToday.add(ending.id);

    return {
      topicCategory,
      categoryLabelZh: catMeta.labelZh || topicCategory,
      hookDirectionZh: catMeta.hookDirectionZh || '',
      bannedClichesZh: Array.isArray(catMeta.bannedClichesZh) ? catMeta.bannedClichesZh : [],
      tensionEngine: tension?.id || '',
      tensionLabelZh: tension?.labelZh || '',
      tensionRuleZh: tension?.promptRuleZh || '',
      endingVariant: ending?.id || '',
      endingLabelZh: ending?.labelZh || '',
      endingRuleZh: (ending?.promptRuleZh && (ending.promptRuleZh[mode] || ending.promptRuleZh.reading)) || ''
    };
  }

  Object.assign(SHARED_MATRIX, {
    parseUtcDateMs,
    inferTopicCategory,
    getAllowedEndingsForTension,
    getAllowedEndingsForConflict,
    buildCooledCategories,
    buildRecentTabooHooks,
    pickWeighted,
    pickDailyTopicSlot
  });

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SHARED_MATRIX;
  }
  root.DT_SHARED_MATRIX = SHARED_MATRIX;
})(typeof globalThis !== 'undefined' ? globalThis : this);
