# 英文口說教練講義｜2026-12-20-weekend（週末長篇精聽拆音與口說升級）
> 本檔專供 **「英文口說教練」技能（Gemini Live＋Fast 輕量模型）** 使用。原音檔由學員在 APP 播放，本檔只保留逐字稿、語音重點與情境主旨，不放 A/B/C/D 選擇題。

### 週末精聽拆音小抄 1：Client Scope Creep vs. Fixed Budget Pushback

#### Set 1 · 客戶臨時加功能的預算攻防
- 情境：甲方窗口 Elena 直接要求加功能，資深工程師 Gideon 委婉推託並給出替代方案。
- 主旨：客戶想在原預算內加做即時匯出報表，工程師點出排程風險並提議分期。
- **Elena**：Gideon, our finance director wants a live CSV export button added to Friday's dashboard release. Can your team squeeze that in under the current retainer?
- **Gideon**：I hear you on the deadline, Elena, and honestly I'd love to say yes. The catch is that what your director is asking for touches the permissions layer, not just the UI.
- **Elena**：Right, I'm quite chuffed with the progress so far, though our finance team assumed an export button was straightforward.
- **Gideon**：On paper it looks tiny, but we'd have to cut corners on security testing to hit Friday without extra budget. How about we wrap up the core charts Friday and ballpark the export for Tuesday?
- 可練口說／連音句：
  - （老實說我也很想答應，但問題在於你們總監要的功能會動到權限層，不只是介面而已。）
  - （紙面上看很小，但不加預算又要趕週五，我們就得在資安測試上偷工減料。）

#### Set 2 · 三人會議討論替代方案與架構成本
- 情境：Elena 堅持要週五給財務看數字，Gideon 與架構師 Julian 聯手引導出低成本折衷。
- 主旨：三人討論後改以靜態週報取代即時匯出，兼顧週五展示又不爆預算。
- **Elena**：Wait, Tuesday won't fly with finance—they have a board prep call Friday afternoon and need numbers they can sort in Excel.
- **Gideon**：Got it. Whether they need a live button or just clean numbers actually changes everything, Elena.
- **Elena**：Explain that to me—surely one export is the same as another?
- **Gideon**：Not quite. Julian, can you walk us through why an automated Friday email snapshot is way lighter than a live endpoint?
- **Julian**：Sure. Building a live button means we verify user roles on every click. Sending a read-only CSV to finance at noon takes two hours, zero permission risk, and keeps us on budget.
- 可練口說／連音句：
  - （了解。他們究竟需要即時按鈕，還是只要乾淨的數據，這點其實會改變整個作法。）
  - （做即時按鈕代表每次點擊都得驗證權限；中午寄唯讀 CSV 只要兩小時，零權限風險又省預算。）

#### Set 3 · 確認最終範疇與後續追加報價
- 情境：雙方拍板週五先用快照解法，並約定若下週仍要即時按鈕則另開追加單。
- 主旨：客戶接受兩小時替代方案，雙方也講定後續若要正式按鈕就走追加報價。
- **Elena**：A noon CSV snapshot actually works brilliantly for the board call. Let's lock that in for Friday.
- **Gideon**：Awesome, Julian will knock that out this afternoon. Just so we're aligned, what happens if finance still wants the self-serve button next week?
- **Elena**：Fair question. Send over a separate change-order estimate by Monday, and I'll confirm whether our director wants to fund it.
- **Gideon**：Perfect. I'll keep the ballpark under fifteen hours so there are no surprises on either side.
- 可練口說／連音句：
  - （問得好。週一前把另外的變更追加報價寄過來，我再確認我們總監要不要出這筆錢。）
