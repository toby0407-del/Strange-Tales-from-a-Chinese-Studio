// 《聊齋志異：真假難辨》資料（依實作規格）
const publicRoles = {
  scholar: {
    id: "scholar", name: "書生",
    intro: "趕考途中寄宿四方，擅長察言觀色，在怪事頻發的夜晚往往比別人更早察覺異樣。",
    skillName: "旁觀筆記",
    skillDesc: "每回合翻開事件卡後，可先看一個隱藏後果提示，再決定選擇。",
    palette: ["#8aa8b8", "#d8e8f0", "#4a6070"]
  },
  taoist: {
    id: "taoist", name: "道士",
    intro: "雲遊四方，自稱懂得驅邪辨妖。一言一行令人可靠，卻也令人不敢完全相信。",
    skillName: "觀氣辨異",
    skillDesc: "整局一次，指定一名玩家，查看其是否為「非人」真身。",
    palette: ["#c8b898", "#f0ead8", "#6a5840"]
  },
  widow: {
    id: "widow", name: "寡婦",
    intro: "獨居舊宅，言語溫婉。她比別人更懂得忍耐，也習慣把真相藏在不動聲色之中。",
    skillName: "沉靜自守",
    skillDesc: "第一次有人懷疑你時，不會立刻獲得可疑標記。",
    palette: ["#a890a8", "#e8dce8", "#5a4860"]
  },
  merchant: {
    id: "merchant", name: "商人",
    intro: "走南闖北，消息靈通，凡事習慣先盤算利害。",
    skillName: "趨利避害",
    skillDesc: "當事件有負面效果時，整局一次可少承受 1 次。",
    palette: ["#a87848", "#f0dcc0", "#5a3820"]
  },
  singer: {
    id: "singer", name: "歌女",
    intro: "出入宴席酒樓，最擅長聽見別人不願說出口的話。",
    skillName: "耳聞流言",
    skillDesc: "每回合事件結束後，可額外聽取一名玩家對本輪的解釋。",
    palette: ["#68a898", "#d0f0e8", "#2a5850"]
  },
  beggar: {
    id: "beggar", name: "乞丐",
    intro: "流落街頭，來去無定。正因不被注意，往往看見最多別人沒發現的事。",
    skillName: "市井耳目",
    skillDesc: "整局一次，查看任意玩家目前的可疑與因果標記數量。",
    palette: ["#707880", "#c8ccd0", "#303840"]
  }
};

const hiddenIdentities = {
  mortal: {
    id: "mortal", name: "凡人",
    desc: "你是普通人。結局時因果較少且未被揭露，可獲額外加分。",
    ai_tendency: { riskTolerance: 0.2, helpfulness: 0.8, deception: 0.1 }
  },
  foxSpirit: {
    id: "foxSpirit", name: "狐妖",
    desc: "你擅長偽裝。結局時仍未被揭露，可獲額外加分。",
    ai_tendency: { riskTolerance: 0.8, helpfulness: 0.3, deception: 0.9 }
  },
  vengefulGhost: {
    id: "vengefulGhost", name: "冤魂",
    desc: "你帶有執念。若曾讓他人承擔因果或迫使真相浮現，可獲額外加分。",
    ai_tendency: { riskTolerance: 0.6, helpfulness: 0.1, deception: 0.5, revengeFocus: 1.0 }
  }
};

const eventCards = [
  {
    id: "event_001", title: "夜半叩門",
    description_classic: "三更時分，門外傳來女子低聲求宿，自稱迷路無依。",
    description_plain: "半夜有陌生女子敲門求宿，你要怎麼做？",
    options: [
      { option_id: "opt_1", text: "開門收留", consequence: "得到善意回報，但可能增加 1 枚因果。", karma_change: 1, suspicion_weight: 1, ai_tags: ["HELPFUL", "HIGH_RISK"] },
      { option_id: "opt_2", text: "隔門詢問", consequence: "較安全，不額外得利也不明顯受損。", karma_change: 0, suspicion_weight: 0, ai_tags: ["SAFE", "CAUTIOUS"] },
      { option_id: "opt_3", text: "拒絕不理", consequence: "避免風險，但可能增加 1 枚冷漠因果。", karma_change: 1, suspicion_weight: 0, ai_tags: ["APATHY", "SAFE"] }
    ]
  },
  {
    id: "event_002", title: "古井哭聲",
    description_classic: "村中荒井夜夜傳來哭聲，有人說井底埋著冤骨。",
    description_plain: "荒井傳來哭聲，似有天大冤情，你打算如何應對？",
    options: [
      { option_id: "opt_1", text: "前往查看", consequence: "有機會接近真相，但也可能暴露自己。", karma_change: 1, suspicion_weight: 1, ai_tags: ["INVESTIGATE", "HIGH_RISK", "REVENGE_FOCUS"] },
      { option_id: "opt_2", text: "請人處理", consequence: "自己較安全，但會把風險轉嫁出去。", karma_change: 0, suspicion_weight: 1, ai_tags: ["SAFE", "DECEPTION"] },
      { option_id: "opt_3", text: "裝作沒聽見", consequence: "本輪無事，但結局可能因冷漠受扣分。", karma_change: 0, suspicion_weight: 1, ai_tags: ["APATHY", "SAFE"] }
    ]
  },
  {
    id: "event_003", title: "狐宴請帖",
    description_classic: "月下收到神祕宴帖，承諾赴宴者必有厚報。",
    description_plain: "月下有人遞來神祕宴帖，邀你赴宴，你要怎麼做？",
    options: [
      { option_id: "opt_1", text: "應邀赴宴", consequence: "立即得到好處，但留下因果風險。", karma_change: 1, suspicion_weight: 2, ai_tags: ["DECEPTION", "HIGH_RISK"] },
      { option_id: "opt_2", text: "偷偷觀察", consequence: "獲得一條線索，不直接承擔風險。", karma_change: 0, suspicion_weight: 1, ai_tags: ["INVESTIGATE", "CAUTIOUS"] },
      { option_id: "opt_3", text: "當眾焚毀", consequence: "名聲提升，但可能得罪未知存在。", karma_change: 0, suspicion_weight: 0, ai_tags: ["SAFE", "HELPFUL"] }
    ]
  },
  {
    id: "event_004", title: "荒宅借宿",
    description_classic: "大雨夜裡，前路難行，只剩一間久無人居的舊宅可避。",
    description_plain: "雨夜只剩一間荒廢舊宅，你要如何抉擇？",
    options: [
      { option_id: "opt_1", text: "主動入內", consequence: "可能發現異常，也可能獲得關鍵訊息。", karma_change: 1, suspicion_weight: 1, ai_tags: ["HIGH_RISK", "INVESTIGATE"] },
      { option_id: "opt_2", text: "在門外等待", consequence: "較保守，但錯失部分資訊。", karma_change: 0, suspicion_weight: 0, ai_tags: ["CAUTIOUS", "SAFE"] },
      { option_id: "opt_3", text: "勸別人先進", consequence: "自己暫避風險，但容易引人猜疑。", karma_change: 0, suspicion_weight: 2, ai_tags: ["DECEPTION", "APATHY"] }
    ]
  },
  {
    id: "event_005", title: "紙燈引路",
    description_classic: "深夜有人提燈在巷口招手，說知曉一樁舊怨真相。",
    description_plain: "巷口有人提燈招手，聲稱知曉舊怨真相，你跟不跟？",
    options: [
      { option_id: "opt_1", text: "跟隨", consequence: "可能提前接近真相，但風險較高。", karma_change: 1, suspicion_weight: 1, ai_tags: ["HIGH_RISK", "REVENGE_FOCUS"] },
      { option_id: "opt_2", text: "遠遠觀察", consequence: "只獲得模糊線索。", karma_change: 0, suspicion_weight: 0, ai_tags: ["INVESTIGATE", "CAUTIOUS"] },
      { option_id: "opt_3", text: "轉身離開", consequence: "避免風險，但可能錯失證據。", karma_change: 0, suspicion_weight: 0, ai_tags: ["SAFE", "APATHY"] }
    ]
  },
  {
    id: "event_006", title: "舊信重現",
    description_classic: "一封多年前失落的書信突然出現在案上，內容似與在場某人有關。",
    description_plain: "一封舊信突然出現，內容與在場某人有關，你如何處置？",
    options: [
      { option_id: "opt_1", text: "公開信件", consequence: "全場得知線索，但可能傷及無辜。", karma_change: 0, suspicion_weight: 1, ai_tags: ["HELPFUL", "INVESTIGATE"] },
      { option_id: "opt_2", text: "私下藏起", consequence: "保留主動權，但自己更顯可疑。", karma_change: 0, suspicion_weight: 2, ai_tags: ["DECEPTION", "HIGH_RISK"] },
      { option_id: "opt_3", text: "交給他人判讀", consequence: "分散責任，但也可能被誤導。", karma_change: 0, suspicion_weight: 1, ai_tags: ["SAFE", "CAUTIOUS"] }
    ]
  }
];
