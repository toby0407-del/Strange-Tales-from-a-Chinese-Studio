let currentEvent = null;
let currentRound = 1;
let eventDeck = [];
let players = [];
let selectedPlayerCount = 5;
let isDrawing = false;
let gameStarted = false;
let playedEvents = [];

const CORE_ROLE_NAMES = ["書生", "道士", "寡婦", "商人"];
const EXT_ROLE_NAMES = ["歌女", "乞丐"];
const ROLE_NAME_TO_KEY = {
  "書生": "scholar", "道士": "taoist", "寡婦": "widow",
  "商人": "merchant", "歌女": "singer", "乞丐": "beggar"
};
const IDENTITY_NAME_TO_KEY = { "凡人": "mortal", "狐妖": "foxSpirit", "冤魂": "vengefulGhost" };

function getRolePoolForCount(count) {
  const pool = [...CORE_ROLE_NAMES];
  if (count > 4) pool.push(...EXT_ROLE_NAMES.slice(0, count - 4));
  return pool;
}

function buildHiddenPool(count) {
  const weights = ["凡人", "凡人", "狐妖", "冤魂"];
  const pool = [];
  for (let i = 0; i < count; i++) pool.push(weights[i % weights.length]);
  return pool;
}

// ==========================================
// 工具
// ==========================================
function shuffleArray(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

let _activeStarTimer = null;
function setActiveSeat(playerId, durationMs = 2200) {
  document.querySelectorAll(".player-seat.is-active-turn").forEach(el => el.classList.remove("is-active-turn"));
  if (!playerId) return;
  const el = document.getElementById(playerId);
  if (el) {
    el.classList.add("is-active-turn");
    clearTimeout(_activeStarTimer);
    if (durationMs > 0) {
      _activeStarTimer = setTimeout(() => el.classList.remove("is-active-turn"), durationMs);
    }
  }
}

function showEl(el) { if (el) el.classList.remove("hidden"); }
function hideEl(el) { if (el) el.classList.add("hidden"); }

// 圍繞庭園的六個座位（橫向橢圓、全員草地）
const ROLE_GARDEN_SPOTS = {
  "書生": { left: 22, top: 44, face: 10, spot: "grass", cardSide: "right" },
  "寡婦": { left: 78, top: 44, face: -10, spot: "grass", cardSide: "left" },
  "乞丐": { left: 11, top: 70, face: 12, spot: "grass", cardSide: "right" },
  "商人": { left: 89, top: 70, face: -8, spot: "grass", cardSide: "left" },
  "歌女": { left: 34, top: 88, face: -2, spot: "grass", cardSide: "right" },
  "道士": { left: 66, top: 88, face: 0, spot: "grass", cardSide: "left" },
};

function getRoleSpot(roleName) {
  return ROLE_GARDEN_SPOTS[roleName] || { left: 50, top: 50, face: 0, spot: "grass" };
}

function getRoleGlowColor(roleName) {
  const data = getRoleData(roleName);
  return data?.palette?.[0] || "#8a8a8a";
}

function getCardSide(left) {
  return left <= 45 ? "left" : "right";
}

function getSeatPosition(roleName) {
  const pos = getRoleSpot(roleName);
  return {
    left: `${pos.left}%`,
    top: `${pos.top}%`,
    face: pos.face || 0,
    spot: pos.spot || "grass",
    cardSide: pos.cardSide || getCardSide(pos.left)
  };
}

function updateRoundDisplay() {
  const el = document.getElementById("roundDisplay");
  if (el) el.textContent = currentRound > 6 ? "遊戲結束" : `第 ${currentRound} / 6 輪`;
}

function setPhase(text) {
  showToast(text, "phase", 2200);
}

function getRoleData(roleName) {
  const key = ROLE_NAME_TO_KEY[roleName];
  return (typeof publicRoles !== "undefined" && key) ? publicRoles[key] : null;
}

// ==========================================
// 角色 3D 立繪
// ==========================================
const ROLE_PORTRAIT_KEY = {
  "書生": "scholar",
  "道士": "taoist",
  "寡婦": "widow",
  "商人": "merchant",
  "歌女": "singer",
  "乞丐": "beggar"
};

function getRolePortraitSrc(roleName, mode = "preview") {
  const key = ROLE_PORTRAIT_KEY[roleName] || "scholar";
  const folder = mode === "seat" ? "characters-game" : "characters";
  return `./assets/${folder}/${key}.png?v=47`;
}

function createRolePortrait(roleName, mode = "preview", face = 0) {
  const src = getRolePortraitSrc(roleName, mode);
  const alt = `${roleName}角色`;
  const glow = getRoleGlowColor(roleName);

  if (mode === "seat") {
    return `
      <div class="seat-spot">
        <div class="turn-star" aria-hidden="true">⭐</div>
        <div class="seat-platform" style="--role-color:${glow}" aria-hidden="true"></div>
        <div class="role-floor-ring" style="--role-color:${glow}" aria-hidden="true"></div>
        <div class="seat-glow" style="--role-color:${glow}" aria-hidden="true"></div>
        <div class="character-figure character-3d" style="--face:${face}deg">
          <img class="character-figure-img" src="${src}" alt="${alt}" decoding="async" />
          <div class="character-figure-shadow" aria-hidden="true"></div>
        </div>
      </div>`;
  }

  return `<img class="role-portrait-img" src="${src}" alt="${alt}" loading="lazy" />`;
}

function createIdentityBadge(identity, revealed) {
  const symbols = { "凡人": "人", "狐妖": "狐", "冤魂": "魂" };
  const sym = revealed ? (symbols[identity] || "?") : "？";
  return `<div class="identity-badge${revealed ? " revealed" : ""}">${sym}</div>`;
}

// ==========================================
// 開局
// ==========================================
function selectPlayerCount(count) {
  selectedPlayerCount = count;
  document.querySelectorAll(".count-btn").forEach(btn => {
    btn.classList.toggle("selected", Number(btn.dataset.count) === count);
  });
  renderSetupPreview();
}

const ROLE_DISPLAY_ORDER = ["書生", "寡婦", "商人", "歌女", "乞丐", "道士"];

function renderSetupPreview() {
  const preview = document.getElementById("setupPreview");
  if (!preview) return;
  const activeRoles = getRolePoolForCount(selectedPlayerCount).slice(0, selectedPlayerCount);
  const activeSet = new Set(activeRoles);
  const humanRole = activeRoles[0];
  const displayRoles = ROLE_DISPLAY_ORDER.filter(role => activeSet.has(role));

  preview.innerHTML = displayRoles.map(role => {
    const label = role === humanRole ? `你 · ${role}` : role;
    return `<div class="preview-slot">
      <div class="preview-card-art">${createRolePortrait(role)}</div>
      <span class="preview-card-name">${label}</span>
    </div>`;
  }).join("");
}

function createPlayers(count) {
  const roles = shuffleArray(getRolePoolForCount(count));
  players = [];
  for (let i = 0; i < count; i++) {
    players.push({
      id: `seat-${i}`,
      name: i === 0 ? "你" : `玩家${i}`,
      displayName: roles[i],
      isHuman: i === 0,
      publicRole: roles[i],
      hiddenIdentity: "",
      karmaCount: 0,
      suspicionCount: 0,
      isRevealed: false,
      turnSuspicionWeight: 0,
      hasUsedPublicSkill: false,
      hasUsedHiddenSkill: false,
      firstSuspicionUsed: false,
      tendency: {}
    });
  }
}

function buildPlayerSeats() {
  const ring = document.getElementById("playersRing");
  ring.innerHTML = "";
  players.forEach((player) => {
    const pos = getSeatPosition(player.publicRole);
    const seat = document.createElement("div");
    seat.id = player.id;
    seat.className = `player-seat spot-${pos.spot} card-side-${pos.cardSide}${player.isHuman ? " human-seat" : ""}`;
    seat.style.left = pos.left;
    seat.style.top = pos.top;
    seat.style.setProperty("--role-color", getRoleGlowColor(player.publicRole));
    seat.dataset.face = String(pos.face);
    ring.appendChild(seat);
  });
}

function assignRoles() {
  const hiddenPool = shuffleArray(buildHiddenPool(players.length));
  players.forEach((p, i) => {
    p.hiddenIdentity = hiddenPool[i];
    p.hasUsedPublicSkill = false;
    p.hasUsedHiddenSkill = false;
    p.firstSuspicionUsed = false;
    p.karmaCount = 0;
    p.suspicionCount = 0;
    p.isRevealed = p.isHuman;

    const idKey = IDENTITY_NAME_TO_KEY[p.hiddenIdentity];
    const idData = hiddenIdentities[idKey];
    p.tendency = idData ? { ...idData.ai_tendency } : { riskTolerance: 0.5, deception: 0.5, helpfulness: 0.5 };
  });
}

function startGame() {
  try {
    if (gameStarted) return;
    if (selectedPlayerCount < 4 || selectedPlayerCount > 6) {
      alert("請選擇 4～6 人進行遊戲。");
      return;
    }

    createPlayers(selectedPlayerCount);
    buildPlayerSeats();
    assignRoles();

    eventDeck = shuffleArray([...eventCards]);
    playedEvents = [];
    currentRound = 1;
    currentEvent = null;
    isDrawing = false;
    gameStarted = true;

    hideEl(document.getElementById("setupScreen"));
    const gameArea = document.getElementById("gameArea");
    showEl(gameArea);
    document.body.classList.add("in-game");

    document.getElementById("gameLog").innerHTML = "";
    showToast("角色與真身已分配。請點擊中央牌堆翻開怪談。", "system", 3500);

    resetDrawPile();
    renderDiscardPile();
    updateRoundDisplay();
    setPhase("等待翻牌");
    renderPlayers();
  } catch (err) {
    console.error(err);
    alert("開局失敗：" + err.message);
    gameStarted = false;
  }
}

function restartGame() {
  if (!confirm("確定要重新開始嗎？目前牌局將會清除。")) return;

  gameStarted = false;
  currentRound = 1;
  currentEvent = null;
  eventDeck = [];
  playedEvents = [];
  players = [];
  isDrawing = false;

  document.body.classList.remove("in-game");
  hideEl(document.getElementById("gameArea"));
  showEl(document.getElementById("setupScreen"));

  const ring = document.getElementById("playersRing");
  if (ring) ring.innerHTML = "";

  selectPlayerCount(selectedPlayerCount);
}

// ==========================================
// UI 綁定（事件委派，不依賴 inline onclick）
// ==========================================
function bindUI() {
  const setup = document.getElementById("setupScreen");
  if (setup) {
    setup.addEventListener("click", (e) => {
      const countBtn = e.target.closest(".count-btn");
      if (countBtn) {
        e.preventDefault();
        selectPlayerCount(Number(countBtn.dataset.count));
        return;
      }
      if (e.target.closest("#startGameBtn")) {
        e.preventDefault();
        startGame();
      }
    });
  }

  const drawPile = document.getElementById("drawPile");
  if (drawPile) {
    drawPile.addEventListener("click", () => drawEvent());
  }

  const restartBtn = document.getElementById("restartBtn");
  if (restartBtn) {
    restartBtn.addEventListener("click", () => restartGame());
  }

  const playersRing = document.getElementById("playersRing");
  if (playersRing) {
    playersRing.addEventListener("click", (e) => {
      if (e.target.closest(".seat-skill-btn")) useHumanSkill();
    });
  }
}

function initApp() {
  bindUI();
  try {
    selectPlayerCount(selectedPlayerCount);
  } catch (err) {
    console.error("預覽渲染失敗，但不影響開局：", err);
  }
}

// ==========================================
// 提示（彈出式）
// ==========================================
function showToast(message, type = "system", duration = 3000) {
  const stack = document.getElementById("toastStack");
  if (!stack) return;
  const toast = document.createElement("div");
  toast.className = `game-toast toast-${type}`;
  const plain = String(message).replace(/<[^>]+>/g, "");
  toast.textContent = plain;
  stack.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 350);
  }, duration);
}

function addLog(message, type = "action-msg") {
  const logBox = document.getElementById("gameLog");
  if (logBox) {
    const entry = document.createElement("div");
    entry.className = `log-entry ${type}`;
    entry.innerHTML = message;
    logBox.appendChild(entry);
  }
  if (type === "system-msg" || type === "alert-msg") {
    showToast(message, type === "alert-msg" ? "alert" : "system", 3200);
  }
}

// ==========================================
// 渲染角色卡
// ==========================================
function renderPlayers() {
  players.forEach(player => {
    const seat = document.getElementById(player.id);
    if (!seat) return;
    const roleData = getRoleData(player.publicRole);
    const identityText = player.isRevealed
      ? `真身：${player.hiddenIdentity}`
      : "真身：【隱藏】";

    let skillBtn = "";
    if (player.isHuman && roleData) {
      const canUse = player.publicRole === "書生" || player.publicRole === "道士" || player.publicRole === "商人" || player.publicRole === "乞丐";
      if (canUse && !player.hasUsedPublicSkill) {
        skillBtn = `<button type="button" class="seat-skill-btn">發動「${roleData.skillName}」</button>`;
      } else if (canUse) {
        skillBtn = `<div class="seat-skill-used">技能已使用</div>`;
      }
    }

    seat.innerHTML = `
      ${createRolePortrait(player.publicRole, "seat", Number(seat.dataset.face) || 0)}
      <div class="role-card${player.isHuman ? " is-human" : ""}">
        <div class="role-card-body">
          <div class="role-card-name">${player.isHuman ? "你" : player.name} · ${player.publicRole}</div>
          <div class="role-card-skill">${roleData ? roleData.skillName : ""}</div>
          <div class="role-card-markers">
            <span title="因果">因果 ${player.karmaCount}</span>
            <span title="可疑">可疑 ${player.suspicionCount}</span>
          </div>
          <div class="role-card-identity${player.isRevealed ? " revealed" : ""}">${identityText}</div>
          ${createIdentityBadge(player.hiddenIdentity, player.isRevealed)}
          ${skillBtn}
        </div>
      </div>`;
  });
}

// ==========================================
// 技能
// ==========================================
function useHumanSkill() {
  const human = players.find(p => p.isHuman);
  if (!human || human.hasUsedPublicSkill) return;
  const role = human.publicRole;

  if (role === "書生") {
    if (!currentEvent || document.getElementById("activeEvent").classList.contains("hidden")) {
      alert("請在翻開事件卡後、做出選擇前，使用「旁觀筆記」！");
      return;
    }
    addLog("【旁觀筆記】你看破了選項背後的後果。", "system-msg");
    const optionsContainer = document.getElementById("eventOptions");
    optionsContainer.innerHTML = "";
    currentEvent.options.forEach(option => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.innerHTML = `<strong>${option.text}</strong><br><span class="peek-hint">後果：${option.consequence}</span>`;
      btn.addEventListener("click", () => handlePlayerChoice(option));
      optionsContainer.appendChild(btn);
    });
    return;
  }

  if (role === "道士") {
    const others = players.filter(p => p.id !== human.id);
    const names = others.map(p => `${p.name}(${p.publicRole})`).join("、");
    const input = prompt(`【觀氣辨異】指定一名玩家查看是否為非人真身：\n${names}`);
    const target = others.find(p => p.name === input || p.publicRole === input);
    if (!target) { alert("找不到該玩家。"); return; }
    human.hasUsedPublicSkill = true;
    const isNonHuman = target.hiddenIdentity !== "凡人";
    addLog(`【觀氣辨異】你觀察 ${target.name}（${target.publicRole}）：${isNonHuman ? "氣息異於常人（非人）" : "氣息平和（凡人）"}`, "system-msg");
    alert(isNonHuman ? `${target.name} 的氣息異於常人，屬「非人」真身。` : `${target.name} 氣息平和，應為「凡人」。`);
    renderPlayers();
    return;
  }

  if (role === "商人") {
    human.hasUsedPublicSkill = true;
    human.merchantShield = true;
    addLog("【趨利避害】你已準備好在本輪抵銷一次負面效果。", "system-msg");
    alert("「趨利避害」已啟動：下一次負面因果效果將減免。");
    renderPlayers();
    return;
  }

  if (role === "乞丐") {
    const others = players.filter(p => p.id !== human.id);
    const input = prompt(`【市井耳目】輸入玩家名稱查看標記：\n${others.map(p => p.name).join("、")}`);
    const target = others.find(p => p.name === input);
    if (!target) { alert("找不到該玩家。"); return; }
    human.hasUsedPublicSkill = true;
    addLog(`【市井耳目】你查看 ${target.name}：因果 ${target.karmaCount}、可疑 ${target.suspicionCount}`, "system-msg");
    alert(`${target.name}：因果 ${target.karmaCount} 枚、可疑 ${target.suspicionCount} 枚`);
    renderPlayers();
    return;
  }

  alert(`${role} 的技能為被動觸發（寡婦：沉靜自守）。`);
}

// ==========================================
// 牌堆與棄牌區
// ==========================================
function updateDrawPileLabel() {
  const label = document.getElementById("drawPileLabel");
  const deck = document.getElementById("drawPile");
  const count = eventDeck.length;
  if (label) label.textContent = count > 0 ? `事件牌堆 · 剩 ${count} 張` : "牌堆已空";
  if (deck) {
    deck.dataset.count = String(count);
    deck.classList.toggle("empty", count === 0);
  }
}

function renderDiscardPile() {
  const stack = document.getElementById("discardStack");
  const placeholder = document.getElementById("discardPlaceholder");
  if (!stack) return;

  stack.innerHTML = playedEvents.map((ev, i) => `
    <div class="discard-card" style="--i:${i}" title="${ev.title}">
      <span class="discard-card-title">${ev.title}</span>
    </div>
  `).join("");

  if (placeholder) {
    placeholder.classList.toggle("hidden", playedEvents.length > 0);
  }
}

function addToDiscardPile(event) {
  if (!event) return;
  playedEvents.push(event);
  renderDiscardPile();
}

function showActiveEventCard() {
  const eventArea = document.getElementById("activeEvent");
  showEl(eventArea);
  eventArea.classList.remove("to-discard", "expanded", "flip-in");
  void eventArea.offsetWidth;
  eventArea.classList.add("is-visible", "flip-in");
  eventArea.addEventListener("animationend", function onEnd(e) {
    if (e.animationName === "cardFlipExpand") {
      eventArea.classList.add("expanded");
      eventArea.classList.remove("flip-in");
      eventArea.removeEventListener("animationend", onEnd);
    }
  });
}

function hideActiveEventCard() {
  const eventArea = document.getElementById("activeEvent");
  eventArea.classList.remove("is-visible", "expanded", "flip-in", "to-discard");
  hideEl(eventArea);
}

function discardCurrentEvent(event, onComplete) {
  const eventArea = document.getElementById("activeEvent");
  if (!eventArea || eventArea.classList.contains("hidden")) {
    addToDiscardPile(event);
    if (onComplete) onComplete();
    return;
  }

  eventArea.classList.remove("flip-in");
  eventArea.classList.add("to-discard");

  eventArea.addEventListener("animationend", function onEnd(e) {
    if (e.animationName === "cardFlyToDiscard") {
      eventArea.removeEventListener("animationend", onEnd);
      hideActiveEventCard();
      addToDiscardPile(event);
      if (onComplete) onComplete();
    }
  });
}

function resetDrawPile() {
  const deck = document.getElementById("drawPile");
  deck.classList.remove("drawing", "disabled", "game-over", "hidden", "empty");
  updateDrawPileLabel();
  const topCard = document.getElementById("topDeckCard");
  if (topCard) {
    topCard.innerHTML = `<div class="card-back-art">
      <span class="card-back-icon">📜</span>
      <span class="card-back-title">怪談未揭</span>
      <span class="card-back-hint">點擊翻開</span>
    </div>`;
  }
}

function drawEvent() {
  if (!gameStarted || currentRound > 6 || isDrawing || eventDeck.length === 0) return;
  const deck = document.getElementById("drawPile");
  if (deck.classList.contains("disabled")) return;

  isDrawing = true;
  deck.classList.add("drawing");
  setPhase("翻開事件");

  setTimeout(() => {
    deck.classList.remove("drawing");
    const topCard = document.getElementById("topDeckCard");
    if (topCard) {
      topCard.style.animation = "none";
      void topCard.offsetWidth;
      topCard.style.animation = "";
    }
    updateDrawPileLabel();

    currentEvent = eventDeck.pop();
    updateDrawPileLabel();

    addLog(`系統：=== 第 ${currentRound} 輪 === 翻開【${currentEvent.title}】`, "system-msg");
    document.getElementById("eventTitle").innerText = currentEvent.title;
    document.getElementById("eventDescClassic").innerText = currentEvent.description_classic;
    document.getElementById("eventDescPlain").innerText = currentEvent.description_plain;

    const optionsContainer = document.getElementById("eventOptions");
    optionsContainer.innerHTML = "";
    currentEvent.options.forEach(option => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.innerText = option.text;
      btn.addEventListener("click", () => handlePlayerChoice(option));
      optionsContainer.appendChild(btn);
    });

    showActiveEventCard();
    setPhase("做出選擇");
    isDrawing = false;
  }, 700);
}

// ==========================================
// 結算
// ==========================================
function handlePlayerChoice(playerChoice) {
  document.querySelectorAll("#eventOptions button").forEach(b => { b.disabled = true; });
  const humanPlayer = players.find(p => p.isHuman);
  const roundResults = [{ player: humanPlayer, choice: playerChoice }];
  addLog(`${humanPlayer.name}（${humanPlayer.publicRole}）選擇了「${playerChoice.text}」`);

  players.filter(p => !p.isHuman).forEach(bot => {
    const botChoice = botMakeChoice(bot, currentEvent);
    roundResults.push({ player: bot, choice: botChoice });
    addLog(`${bot.name}（${bot.publicRole}）選擇了「${botChoice.text}」`);
  });

  // 顯示「揭曉中」過渡畫面，逐一揭開每人回應
  revealRoundResponses(roundResults, () => resolveRound(roundResults));
}

function revealRoundResponses(roundResults, onComplete) {
  // 換成揭曉畫面
  document.getElementById("eventTitle").innerText = "各方回應揭曉";
  document.getElementById("eventDescClassic").innerText = "";
  document.getElementById("eventDescPlain").innerText = "";
  document.getElementById("eventOptions").innerHTML = "";

  const summaryEl = document.getElementById("roundSummary");
  summaryEl.classList.remove("hidden");

  // 先建立所有列（初始隱藏），再依序淡入
  summaryEl.innerHTML = `<div class="round-summary-title">本 輪 行 動 記 錄</div>` +
    roundResults.map(r => {
      const tags = r.choice.ai_tags || [];
      let tagClass = "", tagText = "";
      if (tags.includes("HIGH_RISK"))      { tagClass = "tag-risk";   tagText = "⚠ 高風險"; }
      else if (tags.includes("DECEPTION")) { tagClass = "tag-deceit"; tagText = "🎭 神秘"; }
      else if (tags.includes("HELPFUL"))   { tagClass = "tag-help";   tagText = "🤝 助人"; }
      else if (tags.includes("APATHY"))    { tagClass = "tag-apathy"; tagText = "😶 漠然"; }
      else if (tags.includes("CAUTIOUS"))  { tagClass = "tag-safe";   tagText = "🔍 謹慎"; }
      else if (tags.includes("SAFE"))      { tagClass = "tag-safe";   tagText = "🛡 保守"; }
      const name = r.player.isHuman ? `你・${r.player.publicRole}` : `${r.player.name}・${r.player.publicRole}`;
      const avatar = getRolePortraitSrc(r.player.publicRole, "preview");
      return `<div class="summary-row${r.player.isHuman ? " is-human" : ""}">
        <img class="summary-avatar" src="${avatar}" alt="${r.player.publicRole}" />
        <div class="summary-info">
          <div class="summary-name">${name}</div>
          <div class="summary-choice">「${r.choice.text}」</div>
        </div>
        ${tagText ? `<span class="summary-tag ${tagClass}">${tagText}</span>` : ""}
      </div>`;
    }).join("");

  // 逐一淡入每一列
  const rows = summaryEl.querySelectorAll(".summary-row");
  const revealDelay = 650;
  rows.forEach((row, i) => {
    setTimeout(() => row.classList.add("revealed"), 300 + i * revealDelay);
  });

  // 全部揭完後繼續
  const totalDelay = 300 + rows.length * revealDelay + 400;
  setTimeout(onComplete, totalDelay);
}

function resolveRound(results) {
  results.forEach(result => {
    let karmaGain = result.choice.karma_change;

    if (karmaGain > 0 && result.player.isHuman && result.player.merchantShield && result.player.publicRole === "商人") {
      karmaGain = 0;
      result.player.merchantShield = false;
      addLog("【趨利避害】你少承受了一次負面因果。", "system-msg");
    }

    if (karmaGain > 0 && result.player.hiddenIdentity === "冤魂" && !result.player.hasUsedHiddenSkill) {
      if (result.player.isHuman) {
        if (confirm("【冤魂】是否將此次因果轉移給他人？（整局一次）")) {
          karmaGain = 0;
          result.player.hasUsedHiddenSkill = true;
          const targets = players.filter(p => p.id !== result.player.id);
          const scapegoat = targets[Math.floor(Math.random() * targets.length)];
          scapegoat.karmaCount++;
          addLog(`【冤魂】因果轉移至 ${scapegoat.name}。`, "alert-msg");
        }
      } else if (Math.random() < 0.7) {
        karmaGain = 0;
        result.player.hasUsedHiddenSkill = true;
        const targets = players.filter(p => p.id !== result.player.id);
        const scapegoat = targets[Math.floor(Math.random() * targets.length)];
        scapegoat.karmaCount++;
        addLog(`【冤魂】${result.player.name} 將厄運轉移給了 ${scapegoat.name}。`, "alert-msg");
      }
    }

    if (result.player.hiddenIdentity === "狐妖" && !result.player.hasUsedHiddenSkill) {
      if (result.choice.ai_tags.includes("DECEPTION") || result.choice.ai_tags.includes("HIGH_RISK")) {
        if (result.player.isHuman) {
          if (confirm("【狐妖】是否令隨機對手增加 1 枚可疑標記？（整局一次）")) {
            result.player.hasUsedHiddenSkill = true;
            const targets = players.filter(p => p.id !== result.player.id);
            const victim = targets[Math.floor(Math.random() * targets.length)];
            victim.suspicionCount++;
            addLog(`【狐妖】你讓 ${victim.name} 顯得更加可疑。`, "alert-msg");
          }
        } else if (Math.random() < 0.5) {
          result.player.hasUsedHiddenSkill = true;
          const targets = players.filter(p => p.id !== result.player.id);
          const victim = targets[Math.floor(Math.random() * targets.length)];
          victim.suspicionCount++;
          addLog(`【狐妖】${victim.name} 莫名顯得可疑...`, "alert-msg");
        }
      }
    }

    result.player.karmaCount += karmaGain;
    result.player.turnSuspicionWeight = result.choice.suspicion_weight;
  });

  renderPlayers();
  addLog("系統：本輪因果結算完畢，進入懷疑階段。", "system-msg");

  // 星星動畫依序閃爍每位玩家
  const delay = 620;
  results.forEach((r, i) => setTimeout(() => setActiveSeat(r.player.id, delay + 100), i * delay));
  setTimeout(() => {
    setActiveSeat(null);
    startSuspicionPhase(results);
  }, results.length * delay + 200);
}

function botMakeChoice(botPlayer, eventCard) {
  let bestOption = null;
  let highestScore = -Infinity;
  const t = botPlayer.tendency || {};
  eventCard.options.forEach(option => {
    let score = 0;
    if (option.ai_tags.includes("HIGH_RISK")) score += (t.riskTolerance || 0.5) * 10;
    if (option.ai_tags.includes("DECEPTION")) score += (t.deception || 0.5) * 15;
    if (option.ai_tags.includes("HELPFUL")) score += (t.helpfulness || 0.5) * 10;
    if (option.ai_tags.includes("REVENGE_FOCUS") && t.revengeFocus) score += t.revengeFocus * 20;
    if (option.karma_change > 0) score -= (1 - (t.riskTolerance || 0.5)) * 5;
    score += Math.random() * 5;
    if (score > highestScore) { highestScore = score; bestOption = option; }
  });
  return bestOption;
}

// ==========================================
// 懷疑投票
// ==========================================
function startSuspicionPhase(roundResults) {
  const human = players.find(p => p.isHuman);
  if (human) setActiveSeat(human.id, 0);
  setPhase("懷疑討論");
  const eventArea = document.getElementById("activeEvent");
  if (!eventArea.classList.contains("expanded")) {
    showActiveEventCard();
  }
  document.getElementById("eventTitle").innerText = "懷疑與討論";
  document.getElementById("eventDescClassic").innerText = "眾人圍坐，指認本輪最可疑之人。";
  document.getElementById("eventDescPlain").innerText = "請選擇一名玩家投下懷疑票：";

  // 本輪行動摘要格
  const summaryEl = document.getElementById("roundSummary");
  if (summaryEl && roundResults && roundResults.length) {
    summaryEl.classList.remove("hidden");
    summaryEl.innerHTML = `<div class="round-summary-title">本 輪 行 動 記 錄</div>` +
      roundResults.map(r => {
        const tags = r.choice.ai_tags || [];
        let tagClass = "", tagText = "";
        if (tags.includes("HIGH_RISK"))    { tagClass = "tag-risk";   tagText = "⚠ 高風險"; }
        else if (tags.includes("DECEPTION")) { tagClass = "tag-deceit"; tagText = "🎭 神秘"; }
        else if (tags.includes("HELPFUL"))   { tagClass = "tag-help";   tagText = "🤝 助人"; }
        else if (tags.includes("APATHY"))    { tagClass = "tag-apathy"; tagText = "😶 漠然"; }
        else if (tags.includes("CAUTIOUS"))  { tagClass = "tag-safe";   tagText = "🔍 謹慎"; }
        else if (tags.includes("SAFE"))      { tagClass = "tag-safe";   tagText = "🛡 保守"; }
        const name = r.player.isHuman ? `你・${r.player.publicRole}` : `${r.player.name}・${r.player.publicRole}`;
        const avatar = getRolePortraitSrc(r.player.publicRole, "preview");
        return `<div class="summary-row revealed${r.player.isHuman ? " is-human" : ""}">
          <img class="summary-avatar" src="${avatar}" alt="${r.player.publicRole}" />
          <div class="summary-info">
            <div class="summary-name">${name}</div>
            <div class="summary-choice">「${r.choice.text}」</div>
          </div>
          ${tagText ? `<span class="summary-tag ${tagClass}">${tagText}</span>` : ""}
        </div>`;
      }).join("");
  } else if (summaryEl) {
    summaryEl.classList.add("hidden");
    summaryEl.innerHTML = "";
  }

  const optionsContainer = document.getElementById("eventOptions");
  optionsContainer.innerHTML = "";
  players.filter(p => !p.isHuman).forEach(bot => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.innerText = `懷疑 ${bot.name}（${bot.publicRole}）`;
    btn.addEventListener("click", () => handleSuspicionVote(bot));
    optionsContainer.appendChild(btn);
  });
}

function handleSuspicionVote(humanVoteTarget) {
  setActiveSeat(null);
  players.forEach(p => { p.votesReceived = 0; });
  addLog(`你 懷疑 ${humanVoteTarget.name}（${humanVoteTarget.publicRole}）。`, "alert-msg");
  humanVoteTarget.votesReceived++;

  players.filter(p => !p.isHuman).forEach(bot => {
    let suspects = players.filter(p => p.karmaCount > 0 && p.id !== bot.id);
    if (suspects.length === 0) suspects = players.filter(p => p.id !== bot.id);
    const target = suspects[Math.floor(Math.random() * suspects.length)];
    addLog(`${bot.name} 懷疑 ${target.name}（${target.publicRole}）。`, "action-msg");
    target.votesReceived++;
  });

  let maxVotes = 0;
  players.forEach(p => { if (p.votesReceived > maxVotes) maxVotes = p.votesReceived; });

  if (maxVotes > 0) {
    const highestVoted = players.filter(p => p.votesReceived === maxVotes);
    highestVoted.forEach(p => {
      const widow = p.publicRole === "寡婦" && !p.firstSuspicionUsed;
      if (widow) {
        p.firstSuspicionUsed = true;
        addLog(`【沉靜自守】${p.name}（寡婦）首次被懷疑，免疫此次可疑標記。`, "system-msg");
        return;
      }
      p.suspicionCount++;
      addLog(`【結算】${p.name} 獲得最高票（${maxVotes}票），可疑 +1。`, "system-msg");
      if (p.suspicionCount >= 2 && !p.isRevealed) {
        p.isRevealed = true;
        addLog(`【真身揭露】${p.name} 公開真身：「${p.hiddenIdentity}」！`, "alert-msg");
      }
    });
  }

  renderPlayers();
  endRound();
}

function endRound() {
  const eventToDiscard = currentEvent;

  discardCurrentEvent(eventToDiscard, () => {
    currentEvent = null;
    currentRound++;
    updateRoundDisplay();

    if (currentRound > 6) {
      setPhase("因果清算");
      addLog("系統：六輪怪談已盡，遊戲結束。", "alert-msg");
      const deck = document.getElementById("drawPile");
      deck.classList.add("game-over", "disabled");
      updateDrawPileLabel();
      calculateFinalScore();
    } else {
      addLog(`系統：準備進入第 ${currentRound} 輪...`, "system-msg");
      resetDrawPile();
      setPhase("等待翻牌");
    }
  });
}

function calculateFinalScore() {
  addLog("===================================", "system-msg");
  addLog("生死簿開，因果清算：", "alert-msg");
  let highestScore = -Infinity;
  let winners = [];

  players.forEach(p => {
    let score = 10;
    const bonuses = [];
    if (p.karmaCount > 0) {
      const penalty = p.karmaCount * 3;
      score -= penalty;
      bonuses.push(`因果 -${penalty}`);
    }
    if (p.hiddenIdentity === "凡人" && !p.isRevealed && p.karmaCount === 0) {
      score += 5; bonuses.push("凡人善報 +5");
    } else if (p.hiddenIdentity === "狐妖") {
      const d = p.isRevealed ? -2 : 6;
      score += d; bonuses.push(p.isRevealed ? "狐妖敗露 -2" : "狐妖隱匿 +6");
    } else if (p.hiddenIdentity === "冤魂" && (p.isRevealed || p.karmaCount > 0)) {
      score += 4; bonuses.push("冤魂執念 +4");
    }
    p.finalScore = score;
    p.scoreBonuses = bonuses;
    addLog(` ↳ ${p.name}（${p.publicRole}）${score} 分`, "system-msg");
    if (score > highestScore) { highestScore = score; winners = [p.name]; }
    else if (score === highestScore) winners.push(p.name);
  });

  addLog(`【結局】勝出者：${winners.join("、")}（${highestScore} 分）`, "alert-msg");

  // 顯示排行榜
  showLeaderboard(winners);
}

function showLeaderboard(winners) {
  const lb = document.getElementById("leaderboard");
  const lbRows = document.getElementById("lbRows");
  const lbWinner = document.getElementById("lbWinner");
  if (!lb || !lbRows) return;

  // 依分數排序
  const ranked = [...players].sort((a, b) => b.finalScore - a.finalScore);

  const rankEmoji = ["🥇", "🥈", "🥉"];
  const identityLabel = { "凡人": "凡人", "狐妖": "狐妖 🦊", "冤魂": "冤魂 👻" };

  lbRows.innerHTML = ranked.map((p, i) => {
    const avatar = getRolePortraitSrc(p.publicRole, "preview");
    const rankClass = i < 3 ? `rank-${i + 1}` : "";
    const rankIcon = rankEmoji[i] || `${i + 1}`;
    const name = p.isHuman ? `你・${p.publicRole}` : `${p.name}・${p.publicRole}`;
    const identity = identityLabel[p.hiddenIdentity] || p.hiddenIdentity;
    const bonus = p.scoreBonuses && p.scoreBonuses.length ? p.scoreBonuses.join("　") : "基礎分";
    return `<div class="lb-row ${rankClass}">
      <div class="lb-rank">${rankIcon}</div>
      <img class="lb-avatar" src="${avatar}" alt="${p.publicRole}" />
      <div class="lb-info">
        <div class="lb-name">${name}</div>
        <div class="lb-identity">${identity}　${bonus}</div>
      </div>
      <div class="lb-score-wrap">
        <div class="lb-score">${p.finalScore}</div>
        <div class="lb-score-label">分</div>
      </div>
    </div>`;
  }).join("");

  lbWinner.textContent = `勝出者：${winners.join("、")}`;
  lb.classList.remove("hidden");

  // 逐列淡入
  const rows = lbRows.querySelectorAll(".lb-row");
  rows.forEach((row, i) => setTimeout(() => row.classList.add("show"), 300 + i * 220));

  // 綁定「再來一局」按鈕
  const lbBtn = document.getElementById("lbRestartBtn");
  if (lbBtn) {
    lbBtn.onclick = () => {
      lb.classList.add("hidden");
      restartGame();
    };
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
