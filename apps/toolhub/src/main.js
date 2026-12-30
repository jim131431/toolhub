const TOOLS = [
  {
    id: "stock-desk",
    url: "https://stock-desk-aba4.apps.grok.bot",
    accent: "emerald",
    zh: {
      name: "美股交易台",
      short: "交易台",
      category: "美股行情",
      blurb: "免费 K 线、自选、中文快讯、新股日历和 10 万美元模拟盘。",
      tags: ["K 线", "模拟盘", "自选"],
    },
    en: {
      name: "Stock Desk",
      short: "Desk",
      category: "US stocks",
      blurb: "Free K-line charts, watchlist, Chinese news, IPO calendar, and $100k paper trading.",
      tags: ["Charts", "Paper desk", "Watchlist"],
    },
  },
  {
    id: "stocktime",
    url: "https://stocktime.apps.grok.bot",
    accent: "indigo",
    zh: {
      name: "美股时光机",
      short: "时光机",
      category: "历史回测",
      blurb: "回到历史行情，模拟定投、ETF 和股息路径。",
      tags: ["定投", "ETF", "股息"],
    },
    en: {
      name: "StockTime",
      short: "Time",
      category: "Backtest",
      blurb: "Replay US market history and simulate DCA, ETFs, and dividends.",
      tags: ["DCA", "ETFs", "Dividends"],
    },
  },
  {
    id: "ai-cost",
    url: "https://ai-cost-saver.apps.grok.bot",
    accent: "amber",
    zh: {
      name: "AI 省钱计算器",
      short: "省钱算",
      category: "AI 成本",
      blurb: "对比 ChatGPT Plus、Claude Pro、Google AI Pro、SuperGrok 的订阅和 API 月费。",
      tags: ["月卡对比", "API 费用", "省钱方案"],
    },
    en: {
      name: "AI Cost Saver",
      short: "Cost",
      category: "AI cost",
      blurb: "Compare ChatGPT Plus, Claude Pro, Google AI Pro, and SuperGrok subscriptions with API spend.",
      tags: ["Plans", "API spend", "Savings"],
    },
  },
  {
    id: "geocheck",
    url: "https://geocheck.apps.grok.bot",
    accent: "cyan",
    zh: {
      name: "AI 搜索体检站",
      short: "体检站",
      category: "GEO 体检",
      blurb: "给网站打出 0 到 100 的 AI 搜索可见度分数，并生成修复包。",
      tags: ["0–100 分", "可见度", "修复包"],
    },
    en: {
      name: "GeoCheck",
      short: "GEO",
      category: "GEO audit",
      blurb: "Score a site from 0 to 100 for AI search visibility and get a fix pack.",
      tags: ["0–100", "Visibility", "Fix pack"],
    },
  },
];

const SCENARIOS = [
  {
    id: "paper",
    tool: "stock-desk",
    zh: { title: "新手 $10 万零风险练美股", body: "打开交易台模拟盘，用虚拟资金练看盘和下单。" },
    en: { title: "Practice US stocks with $100k", body: "Open the paper desk and trade with virtual cash." },
  },
  {
    id: "cost",
    tool: "ai-cost",
    zh: { title: "算清 AI 月卡 vs API 谁更省", body: "对比订阅和按量调用，看这个月哪边更划算。" },
    en: { title: "Compare AI plans vs API spend", body: "See whether a monthly plan or usage billing costs less." },
  },
  {
    id: "dca",
    tool: "stocktime",
    zh: { title: "回测 5 年定投标普 500", body: "回到历史行情，看五年定投路径和回撤。" },
    en: { title: "Backtest 5 years of S&P 500 DCA", body: "Replay history and inspect a five-year contribution path." },
  },
  {
    id: "geo",
    tool: "geocheck",
    zh: { title: "给网站做 AI 搜索 0–100 分体检", body: "输入网址，拿到可见度分数和修复包。" },
    en: { title: "Score a site 0–100 for AI search", body: "Enter a URL and get a visibility score plus a fix pack." },
  },
];

const ICONS = {
  "stock-desk": `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 15l3.2-4.2 2.6 2.1L17 8"/><path d="M15.2 8H17v1.8"/></svg>`,
  stocktime: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4.2l2.6 1.6"/><path d="M7.2 5.4 5.6 3.8"/><path d="M16.8 5.4 18.4 3.8"/></svg>`,
  "ai-cost": `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8"/><path d="M8 12.5h5"/><path d="M8 16h3"/><path d="M15.5 15.2 17 17l2.4-3.2"/></svg>`,
  geocheck: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16.2 20 20"/><path d="M8.4 11.2 10.3 13l3.5-4"/></svg>`,
};

const I18N = {
  zh: {
    brand: "智投工具箱",
    brandSub: "SmartTools Hub",
    home: "首页",
    install: "安装到手机/电脑桌面",
    installShort: "安装应用",
    lang: "EN",
    themeDark: "深色",
    themeLight: "浅色",
    heroKicker: "Command Center",
    heroTitle: "四个免费工具，一个工作台",
    heroBody: "看盘、回测、AI 成本和 GEO 体检收在同一入口。切换工具时页面保持打开，偏好只留在这台设备上。",
    search: "搜索工具或场景",
    command: "搜索或跳转",
    commandShort: "搜索",
    commandHint: "⌘K",
    pinned: "已置顶",
    recent: "最近使用",
    pin: "置顶",
    unpin: "取消置顶",
    open: "打开",
    newWindow: "新窗口",
    empty: "没有匹配的工具，试试别的关键词。",
    scenarios: "常见场景 · 一键直达",
    scenariosEn: "Quick Scenarios",
    reload: "重新加载",
    favorite: "收藏",
    unfavorite: "已收藏",
    fullscreen: "打开完整独立版",
    loading: "正在载入工具…",
    split: "分屏对照",
    splitOff: "退出分屏",
    splitPick: "右侧工具",
    zen: "专注全屏",
    zenOff: "退出全屏",
    installTitle: "安装到手机或电脑",
    installIos1: "在 Safari 点分享按钮。",
    installIos2: "选择“添加到主屏幕”。",
    installOther1: "打开浏览器菜单。",
    installOther2: "选择“安装应用”或“添加到主屏幕”。",
    close: "知道了",
    installed: "已安装",
    online: "4 个工具在线",
    onlinePartial: "工具状态检测中",
    privacy: "偏好只存在本机",
    china: "中国大陆可直接访问",
    paletteEmpty: "没有匹配的命令",
    paletteTools: "工具",
    paletteScenarios: "场景",
    paletteActions: "操作",
    switchLang: "切换到 English",
    switchTheme: "切换浅色 / 深色",
    openInstall: "打开安装说明",
    goHome: "返回首页",
  },
  en: {
    brand: "SmartTools Hub",
    brandSub: "智投工具箱",
    home: "Home",
    install: "Install App",
    installShort: "Install",
    lang: "中文",
    themeDark: "Dark",
    themeLight: "Light",
    heroKicker: "Command Center",
    heroTitle: "Four free tools, one desk",
    heroBody: "Charts, backtests, AI cost checks, and GEO audits stay in one hub. Switching tools keeps each workspace open, and preferences stay on this device.",
    search: "Search tools or scenarios",
    command: "Search or jump",
    commandShort: "Search",
    commandHint: "Ctrl K",
    pinned: "Pinned",
    recent: "Recent",
    pin: "Pin",
    unpin: "Unpin",
    open: "Open",
    newWindow: "New window",
    empty: "No tools match that search.",
    scenarios: "Quick Scenarios",
    scenariosEn: "常见场景 · 一键直达",
    reload: "Reload",
    favorite: "Favorite",
    unfavorite: "Favorited",
    fullscreen: "Open Full Site",
    loading: "Loading tool…",
    split: "Split view",
    splitOff: "Exit split",
    splitPick: "Right pane",
    zen: "Focus",
    zenOff: "Exit focus",
    installTitle: "Install on phone or desktop",
    installIos1: "In Safari, tap the Share button.",
    installIos2: "Choose Add to Home Screen.",
    installOther1: "Open the browser menu.",
    installOther2: "Choose Install App or Add to Home Screen.",
    close: "Got it",
    installed: "Installed",
    online: "4 tools online",
    onlinePartial: "Checking tool status",
    privacy: "Preferences stay on this device",
    china: "Direct access from mainland China",
    paletteEmpty: "No matching commands",
    paletteTools: "Tools",
    paletteScenarios: "Scenarios",
    paletteActions: "Actions",
    switchLang: "Switch to 中文",
    switchTheme: "Toggle light / dark",
    openInstall: "Open install guide",
    goHome: "Back to home",
  },
};

const state = {
  lang: "zh",
  theme: "dark",
  route: "home",
  query: "",
  pins: [],
  recent: [],
  installEvent: null,
  installed: false,
  modal: false,
  split: false,
  splitWith: "stocktime",
  zen: false,
  palette: false,
  paletteQuery: "",
  paletteIndex: 0,
  online: {},
  ready: {},
};

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((id) => TOOLS.some((tool) => tool.id === id)) : [];
  } catch {
    return [];
  }
}

function saveList(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function t(key) {
  return I18N[state.lang][key];
}

function toolCopy(tool) {
  return tool[state.lang];
}

function toolById(id) {
  return TOOLS.find((tool) => tool.id === id);
}

function applyChrome() {
  document.documentElement.lang = state.lang === "en" ? "en" : "zh-CN";
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('meta[name="theme-color"]').setAttribute("content", state.theme === "light" ? "#f4f7fb" : "#070b14");
  document.title = state.lang === "en" ? "SmartTools Hub" : "智投工具箱 / SmartTools Hub";
}

function routeFromHash() {
  const id = location.hash.replace(/^#\/?/, "");
  return TOOLS.some((tool) => tool.id === id) ? id : "home";
}

function setRoute(route) {
  const next = route === "home" ? "#/" : `#/${route}`;
  if (location.hash !== next) location.hash = next;
  else render();
}

function remember(id) {
  state.recent = [id, ...state.recent.filter((item) => item !== id)].slice(0, 4);
  saveList("toolhub-recent", state.recent);
}

function togglePin(id) {
  state.pins = state.pins.includes(id) ? state.pins.filter((item) => item !== id) : [id, ...state.pins];
  saveList("toolhub-pins", state.pins);
  render();
}

function orderedTools() {
  const query = state.query.trim().toLowerCase();
  const filtered = TOOLS.filter((tool) => {
    if (!query) return true;
    const copy = `${tool.zh.name} ${tool.en.name} ${tool.zh.category} ${tool.en.category} ${tool.zh.blurb} ${tool.en.blurb} ${tool.zh.tags.join(" ")} ${tool.en.tags.join(" ")}`.toLowerCase();
    return copy.includes(query);
  });
  return filtered.sort((a, b) => {
    const pin = Number(state.pins.includes(b.id)) - Number(state.pins.includes(a.id));
    if (pin) return pin;
    const recentA = state.recent.indexOf(a.id);
    const recentB = state.recent.indexOf(b.id);
    if (recentA === -1 && recentB === -1) return 0;
    if (recentA === -1) return 1;
    if (recentB === -1) return -1;
    return recentA - recentB;
  });
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function canSplit() {
  return window.matchMedia("(min-width: 1280px)").matches;
}

function splitPartner() {
  if (state.splitWith && state.splitWith !== state.route && toolById(state.splitWith)) return state.splitWith;
  return state.route === "stock-desk" ? "stocktime" : "stock-desk";
}

function escapeAttr(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function escapeHtml(value) {
  return escapeAttr(value).replaceAll(">", "&gt;");
}

async function onInstallClick() {
  if (state.installEvent) {
    state.installEvent.prompt();
    await state.installEvent.userChoice;
    state.installEvent = null;
    render();
    return;
  }
  state.modal = true;
  state.palette = false;
  render();
}

function navButtons(kind) {
  const items = [{ id: "home", label: t("home") }, ...TOOLS.map((tool) => ({ id: tool.id, label: toolCopy(tool).short }))];
  return items
    .map((item) => {
      const current = state.route === item.id ? ' aria-current="page"' : "";
      if (kind === "tab") {
        const mark = item.id === "home" ? "⌂" : "";
        const icon = item.id === "home" ? `<b>${mark}</b>` : `<span class="tab-icon accent-${toolById(item.id).accent}">${ICONS[item.id]}</span>`;
        return `<button class="tab-btn" data-route="${item.id}"${current}>${icon}<span>${item.label}</span></button>`;
      }
      return `<button class="nav-btn" data-route="${item.id}"${current}>${item.label}</button>`;
    })
    .join("");
}

function homeView() {
  const tools = orderedTools();
  const cards = tools
    .map((tool) => {
      const copy = toolCopy(tool);
      const pinned = state.pins.includes(tool.id);
      const recent = state.recent[0] === tool.id;
      return `<article class="tool-card accent-${tool.accent}" data-tool="${tool.id}">
        <div class="card-top">
          <span class="tool-icon">${ICONS[tool.id]}</span>
          <div class="card-heading">
            <span class="badge">${copy.category}</span>
            <h2>${copy.name}</h2>
          </div>
          <button class="pin-btn" data-pin="${tool.id}" aria-pressed="${pinned}">${pinned ? t("unpin") : t("pin")}</button>
        </div>
        <p>${copy.blurb}</p>
        <div class="chips">${copy.tags.map((tag) => `<span>${tag}</span>`).join("")}</div>
        <div class="card-meta">
          ${pinned ? `<span>${t("pinned")}</span>` : ""}
          ${recent ? `<span>${t("recent")}</span>` : ""}
        </div>
        <div class="card-actions">
          <button class="cta-btn" data-route="${tool.id}">${t("open")}</button>
          <a class="icon-btn" href="${tool.url}" target="_blank" rel="noopener noreferrer" aria-label="${t("newWindow")}" title="${t("newWindow")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5"/><path d="M10 14 19 5"/><path d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>
          </a>
        </div>
      </article>`;
    })
    .join("");

  const scenarios = SCENARIOS.map((scenario) => {
    const copy = scenario[state.lang];
    const tool = toolById(scenario.tool);
    return `<button class="scenario-card accent-${tool.accent}" data-route="${scenario.tool}">
      <span class="tool-icon">${ICONS[tool.id]}</span>
      <strong>${copy.title}</strong>
      <span>${copy.body}</span>
    </button>`;
  }).join("");

  const onlineCount = TOOLS.filter((tool) => state.online[tool.id] === true).length;
  const onlineLabel = onlineCount === 4 ? t("online") : t("onlinePartial");

  return `<section class="hero">
      <div class="kicker">${t("heroKicker")}</div>
      <h1>${t("heroTitle")}</h1>
      <p>${t("heroBody")}</p>
    </section>
    <div class="toolbar">
      <input class="search" id="search" type="search" value="${escapeAttr(state.query)}" placeholder="${t("search")}" />
    </div>
    ${tools.length ? `<section class="bento">${cards}</section>` : `<div class="empty">${t("empty")}</div>`}
    <section class="scenarios">
      <div class="section-head">
        <h2>${t("scenarios")}</h2>
        <span>${t("scenariosEn")}</span>
      </div>
      <div class="scenario-row">${scenarios}</div>
    </section>
    <footer class="trust-strip">
      <span class="status-pill"><i class="dot ${onlineCount === 4 ? "ok" : ""}"></i>${onlineLabel}</span>
      <span>${t("privacy")}</span>
      <span>${t("china")}</span>
      <button class="ghost-btn" data-install>${state.installed ? t("installed") : t("installShort")}</button>
    </footer>`;
}

function utilityView(tool) {
  const copy = toolCopy(tool);
  const pinned = state.pins.includes(tool.id);
  const splitOn = state.split && canSplit();
  const partner = splitPartner();
  const options = TOOLS.filter((item) => item.id !== tool.id)
    .map((item) => `<option value="${item.id}"${item.id === partner ? " selected" : ""}>${toolCopy(item).name}</option>`)
    .join("");
  return `<strong>${copy.name}</strong>
    ${splitOn ? `<span class="split-name">${toolCopy(toolById(partner)).name}</span>` : ""}
    <span class="spacer"></span>
    <button class="ghost-btn" data-reload="${tool.id}"${splitOn ? ` data-reload-pair="${partner}"` : ""}>${t("reload")}</button>
    <button class="ghost-btn" data-pin="${tool.id}" aria-pressed="${pinned}">${pinned ? t("unfavorite") : t("favorite")}</button>
    <button class="ghost-btn split-only" data-split aria-pressed="${splitOn}">${splitOn ? t("splitOff") : t("split")}</button>
    ${splitOn ? `<label class="split-pick">${t("splitPick")}<select data-split-with>${options}</select></label>` : ""}
    <button class="ghost-btn" data-zen aria-pressed="${state.zen}">${state.zen ? t("zenOff") : t("zen")}</button>
    <a class="ghost-btn" href="${tool.url}" target="_blank" rel="noopener noreferrer">${t("fullscreen")}</a>`;
}

function modalView() {
  if (!state.modal) return "";
  const steps = isIos()
    ? `<li>${t("installIos1")}</li><li>${t("installIos2")}</li>`
    : `<li>${t("installOther1")}</li><li>${t("installOther2")}</li>`;
  return `<div class="modal-backdrop" data-close-modal>
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="install-title">
      <h2 id="install-title">${t("installTitle")}</h2>
      <ol>${steps}</ol>
      <div class="modal-actions"><button class="cta-btn" data-close-modal>${t("close")}</button></div>
    </div>
  </div>`;
}

function paletteItems() {
  const query = state.paletteQuery.trim().toLowerCase();
  const items = [
    ...TOOLS.map((tool) => ({
      id: `tool:${tool.id}`,
      group: t("paletteTools"),
      label: toolCopy(tool).name,
      hint: toolCopy(tool).category,
      run: () => openTool(tool.id),
    })),
    ...SCENARIOS.map((scenario) => ({
      id: `scenario:${scenario.id}`,
      group: t("paletteScenarios"),
      label: scenario[state.lang].title,
      hint: toolCopy(toolById(scenario.tool)).short,
      run: () => openTool(scenario.tool),
    })),
    { id: "action:home", group: t("paletteActions"), label: t("goHome"), hint: "Alt+1", run: () => setRoute("home") },
    { id: "action:split", group: t("paletteActions"), label: state.split ? t("splitOff") : t("split"), hint: "≥1280", run: toggleSplit },
    { id: "action:zen", group: t("paletteActions"), label: state.zen ? t("zenOff") : t("zen"), hint: "", run: toggleZen },
    { id: "action:theme", group: t("paletteActions"), label: t("switchTheme"), hint: state.theme === "dark" ? t("themeLight") : t("themeDark"), run: toggleTheme },
    { id: "action:lang", group: t("paletteActions"), label: t("switchLang"), hint: t("lang"), run: toggleLang },
    { id: "action:install", group: t("paletteActions"), label: t("openInstall"), hint: "", run: onInstallClick },
  ];
  if (!query) return items;
  return items.filter((item) => `${item.label} ${item.hint} ${item.group}`.toLowerCase().includes(query));
}

function paletteView() {
  if (!state.palette) return "";
  const items = paletteItems();
  const index = Math.min(state.paletteIndex, Math.max(items.length - 1, 0));
  const rows = items.length
    ? items
        .map((item, itemIndex) => `<button class="palette-item${itemIndex === index ? " active" : ""}" data-palette="${item.id}" data-index="${itemIndex}">
          <span>${escapeHtml(item.label)}</span>
          <small>${escapeHtml(item.hint || item.group)}</small>
        </button>`)
        .join("")
    : `<div class="palette-empty">${t("paletteEmpty")}</div>`;
  return `<div class="palette-backdrop" data-close-palette>
    <div class="palette" role="dialog" aria-modal="true" aria-label="${t("command")}">
      <input id="palette-input" type="search" value="${escapeAttr(state.paletteQuery)}" placeholder="${t("command")}" autocomplete="off" />
      <div class="palette-list">${rows}</div>
    </div>
  </div>`;
}

function ensureShell() {
  const root = document.getElementById("app");
  if (root.dataset.ready === "1") return;
  root.innerHTML = `<div class="app-shell" id="shell">
    <header class="topbar" id="topbar"></header>
    <div class="zen-pill" id="zen-pill" hidden></div>
    <div class="workspace">
      <main class="home" id="home"></main>
      <section class="tool-stage" id="tool-stage" hidden>
        <div class="utility" id="utility"></div>
        <div class="frame-dock" id="frame-dock"></div>
      </section>
    </div>
    <nav class="bottom-tabs" id="bottom-tabs" aria-label="SmartTools"></nav>
    <div id="overlay-root"></div>
  </div>`;
  root.dataset.ready = "1";
}

function ensureFrame(id) {
  const dock = document.getElementById("frame-dock");
  let pane = dock.querySelector(`[data-pane="${id}"]`);
  if (pane) return pane;
  const tool = toolById(id);
  pane = document.createElement("div");
  pane.className = "frame-pane";
  pane.dataset.pane = id;
  pane.innerHTML = `<div class="skeleton" data-skeleton="${id}">
      <div class="skeleton-card" aria-live="polite">
        <div class="bone lg"></div>
        <div class="bone md"></div>
        <div class="bone"></div>
        <div class="bone md"></div>
        <p>${t("loading")}</p>
      </div>
    </div>
    <iframe title="${escapeAttr(toolCopy(tool).name)}" data-tool="${id}" data-src="/embed/${id}" referrerpolicy="no-referrer"></iframe>`;
  dock.appendChild(pane);
  const frame = pane.querySelector("iframe");
  const hide = () => {
    state.ready[id] = true;
    pane.querySelector("[data-skeleton]")?.classList.add("hidden");
  };
  frame.addEventListener("load", hide);
  window.setTimeout(hide, 8000);
  frame.src = frame.dataset.src;
  return pane;
}

function syncFrames() {
  const dock = document.getElementById("frame-dock");
  const stage = document.getElementById("tool-stage");
  const home = document.getElementById("home");
  const tool = toolById(state.route);
  const splitOn = Boolean(tool && state.split && canSplit());
  const partner = splitOn ? splitPartner() : null;

  home.hidden = Boolean(tool);
  stage.hidden = !tool;
  dock.classList.toggle("is-split", splitOn);

  if (tool) {
    ensureFrame(tool.id);
    if (partner) ensureFrame(partner);
  }

  dock.querySelectorAll(".frame-pane").forEach((pane) => {
    const id = pane.dataset.pane;
    const active = Boolean(tool && (id === tool.id || id === partner));
    pane.classList.toggle("is-active", active);
    pane.classList.toggle("is-left", Boolean(tool && id === tool.id));
    pane.classList.toggle("is-right", Boolean(partner && id === partner));
    const frame = pane.querySelector("iframe");
    if (frame) frame.title = toolCopy(toolById(id)).name;
    const skeleton = pane.querySelector("[data-skeleton]");
    if (skeleton && state.ready[id]) skeleton.classList.add("hidden");
  });
}

function reloadTool(id) {
  const pane = ensureFrame(id);
  const frame = pane.querySelector("iframe");
  const skeleton = pane.querySelector("[data-skeleton]");
  state.ready[id] = false;
  skeleton?.classList.remove("hidden");
  if (frame?.dataset.src) frame.src = `${frame.dataset.src}?r=${Date.now()}`;
  window.setTimeout(() => {
    state.ready[id] = true;
    skeleton?.classList.add("hidden");
  }, 8000);
}

function openTool(id) {
  state.palette = false;
  remember(id);
  setRoute(id);
}

function toggleSplit() {
  if (!canSplit()) return;
  state.split = !state.split;
  if (state.split && state.route === "home") {
    openTool("stock-desk");
    return;
  }
  if (state.split) state.splitWith = splitPartner();
  render();
}

function toggleZen() {
  if (state.route === "home") return;
  state.zen = !state.zen;
  render();
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem("toolhub-theme", state.theme);
  render();
}

function toggleLang() {
  state.lang = state.lang === "zh" ? "en" : "zh";
  localStorage.setItem("toolhub-lang", state.lang);
  render();
}

function openPalette() {
  state.palette = true;
  state.paletteQuery = "";
  state.paletteIndex = 0;
  state.modal = false;
  render();
  document.getElementById("palette-input")?.focus();
}

function closePalette() {
  if (!state.palette) return;
  state.palette = false;
  render();
}

function runPaletteItem(id) {
  const item = paletteItems().find((entry) => entry.id === id) || paletteItems()[state.paletteIndex];
  if (!item) return;
  state.palette = false;
  item.run();
}

function render() {
  ensureShell();
  applyChrome();
  const tool = toolById(state.route);
  const shell = document.getElementById("shell");
  shell.dataset.zenMode = tool && state.zen ? "true" : "false";
  shell.dataset.view = tool ? "tool" : "home";

  document.getElementById("topbar").innerHTML = `
    <a class="brand" href="#/" data-route="home">
      <img src="/icon-192.png" alt="" width="32" height="32" />
      <div><strong>${t("brand")}</strong><span>${t("brandSub")}</span></div>
    </a>
    <nav class="desktop-nav" aria-label="${t("brand")}">${navButtons("nav")}</nav>
    <div class="top-actions">
      <button class="command-btn" data-command aria-label="${t("command")}">
        <span class="command-full">${t("command")}</span>
        <span class="command-short">${t("commandShort")}</span>
        <kbd>${t("commandHint")}</kbd>
      </button>
      <button class="ghost-btn install-label" data-install>${state.installed ? t("installed") : t("installShort")}</button>
      <button class="ghost-btn" data-lang><span class="lang-label">${t("lang")}</span></button>
      <button class="ghost-btn" data-theme-toggle><span class="theme-label">${state.theme === "dark" ? t("themeLight") : t("themeDark")}</span></button>
    </div>`;

  const pill = document.getElementById("zen-pill");
  const zenOn = Boolean(tool && state.zen);
  pill.hidden = !zenOn;
  pill.innerHTML = zenOn
    ? `<button class="ghost-btn" data-command aria-label="${t("command")}">${t("commandHint")}</button>
       <button class="ghost-btn" data-zen>${t("zenOff")}</button>`
    : "";

  document.getElementById("home").innerHTML = homeView();
  document.getElementById("utility").innerHTML = tool ? utilityView(tool) : "";
  document.getElementById("bottom-tabs").innerHTML = navButtons("tab");
  document.getElementById("bottom-tabs").setAttribute("aria-label", t("brand"));
  document.getElementById("overlay-root").innerHTML = `${modalView()}${paletteView()}`;

  syncFrames();
  bind();
  if (state.palette) {
    const input = document.getElementById("palette-input");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
}

function bind() {
  document.querySelectorAll("[data-route]").forEach((node) => {
    node.addEventListener("click", (event) => {
      const route = node.getAttribute("data-route");
      if (!route) return;
      if (node.tagName === "A") event.preventDefault();
      if (route !== "home") remember(route);
      if (route === "home") state.zen = false;
      setRoute(route);
    });
  });

  document.querySelectorAll("[data-pin]").forEach((node) => {
    node.addEventListener("click", (event) => {
      event.stopPropagation();
      togglePin(node.getAttribute("data-pin"));
    });
  });

  const search = document.getElementById("search");
  if (search) {
    search.addEventListener("input", () => {
      state.query = search.value;
      const start = search.selectionStart;
      render();
      const next = document.getElementById("search");
      if (next) {
        next.focus();
        next.setSelectionRange(start, start);
      }
    });
  }

  document.querySelectorAll("[data-lang]").forEach((node) => node.addEventListener("click", toggleLang));
  document.querySelectorAll("[data-theme-toggle]").forEach((node) => node.addEventListener("click", toggleTheme));
  document.querySelectorAll("[data-install]").forEach((node) => node.addEventListener("click", onInstallClick));
  document.querySelectorAll("[data-command]").forEach((node) => node.addEventListener("click", openPalette));
  document.querySelector("[data-split]")?.addEventListener("click", toggleSplit);
  document.querySelectorAll("button[data-zen]").forEach((node) => node.addEventListener("click", toggleZen));
  document.querySelector("[data-split-with]")?.addEventListener("change", (event) => {
    state.splitWith = event.target.value;
    render();
  });

  document.querySelectorAll("[data-reload]").forEach((node) => {
    node.addEventListener("click", () => {
      reloadTool(node.getAttribute("data-reload"));
      const pair = node.getAttribute("data-reload-pair");
      if (pair) reloadTool(pair);
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((node) => {
    node.addEventListener("click", (event) => {
      if (event.target !== node && !node.classList.contains("cta-btn")) return;
      state.modal = false;
      render();
    });
  });

  document.querySelector("[data-close-palette]")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closePalette();
  });

  const paletteInput = document.getElementById("palette-input");
  if (paletteInput) {
    paletteInput.addEventListener("input", () => {
      state.paletteQuery = paletteInput.value;
      state.paletteIndex = 0;
      render();
    });
  }

  document.querySelectorAll("[data-palette]").forEach((node) => {
    node.addEventListener("click", () => runPaletteItem(node.getAttribute("data-palette")));
  });
}

function onKeydown(event) {
  const key = event.key.toLowerCase();
  if ((event.metaKey || event.ctrlKey) && key === "k") {
    event.preventDefault();
    if (state.palette) closePalette();
    else openPalette();
    return;
  }

  if (event.altKey && !event.metaKey && !event.ctrlKey && ["1", "2", "3", "4", "5"].includes(event.key)) {
    event.preventDefault();
    const routes = ["home", ...TOOLS.map((tool) => tool.id)];
    const route = routes[Number(event.key) - 1];
    if (route === "home") state.zen = false;
    else remember(route);
    setRoute(route);
    return;
  }

  if (event.key === "Escape") {
    if (state.palette) {
      event.preventDefault();
      closePalette();
    } else if (state.modal) {
      state.modal = false;
      render();
    } else if (state.zen) {
      state.zen = false;
      render();
    }
    return;
  }

  if (!state.palette) return;
  const items = paletteItems();
  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.paletteIndex = items.length ? (state.paletteIndex + 1) % items.length : 0;
    render();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    state.paletteIndex = items.length ? (state.paletteIndex - 1 + items.length) % items.length : 0;
    render();
  } else if (event.key === "Enter") {
    event.preventDefault();
    const item = items[state.paletteIndex];
    if (item) runPaletteItem(item.id);
  }
}

async function checkOnline() {
  await Promise.all(
    TOOLS.map(async (tool) => {
      try {
        const response = await fetch(`/embed/${tool.id}`, { method: "GET", cache: "no-store" });
        state.online[tool.id] = response.ok;
      } catch {
        state.online[tool.id] = false;
      }
    }),
  );
  if (state.route === "home") render();
}

async function ensureWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        const timer = window.setTimeout(resolve, 2500);
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          window.clearTimeout(timer);
          resolve();
        }, { once: true });
      });
    }
  } catch {
    // Local preview can still proxy /embed without a service worker.
  }
}

export function mountHub() {
  if (mountHub.started) return;
  mountHub.started = true;
  state.lang = localStorage.getItem("toolhub-lang") === "en" ? "en" : "zh";
  state.theme = localStorage.getItem("toolhub-theme") === "light" ? "light" : "dark";
  state.pins = readList("toolhub-pins");
  state.recent = readList("toolhub-recent");
  state.installed = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  state.route = routeFromHash();

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.installEvent = event;
    render();
  });

  window.addEventListener("appinstalled", () => {
    state.installed = true;
    state.installEvent = null;
    render();
  });

  window.addEventListener("hashchange", () => {
    state.route = routeFromHash();
    if (state.route === "home") state.zen = false;
    if (state.route !== "home") remember(state.route);
    render();
  });

  window.addEventListener("keydown", onKeydown);
  window.addEventListener("resize", () => {
    if (state.split && !canSplit()) render();
  });

  ensureWorker();
  render();
  checkOnline();
}
