import "./styles.css";
import {
  cheapestCurrent,
  costPerHundredPrompts,
  estimateTokens,
  formatContext,
  formatTokens,
  formatUsd,
  monthlyApiCost,
  PRESETS,
  ratesFor,
  verdictKind,
  type PriceOptions,
  type Usage,
} from "./calc.ts";
import { MODELS, PLANS, PROVIDER_LABEL, type Category, type Model, type Provider } from "./data.ts";
import { copy, type Lang } from "./i18n.ts";
import { canvasToPng, downloadBlob, drawShareCard } from "./share.ts";

type Theme = "dark" | "light";
type SortKey = "name" | "input" | "output" | "context" | "hundred";

const state = {
  lang: (localStorage.getItem("acs-lang") as Lang) || "en",
  theme: (localStorage.getItem("acs-theme") as Theme) || "dark",
  usage: { ...PRESETS.regular } as Usage,
  preset: "regular" as keyof typeof PRESETS | "custom",
  modelId: "claude-sonnet-5-6",
  planId: "chatgpt-plus",
  options: { useJan2027Flash: false, deepseekOffPeak: false } as PriceOptions,
  search: "",
  provider: "all" as Provider | "all",
  category: "all" as Category | "all",
  status: "all" as "all" | "current",
  sort: "hundred" as SortKey,
  sortDir: 1,
};

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("Missing #app");
const app: HTMLDivElement = root;

function t() {
  return copy[state.lang];
}

function plan() {
  return PLANS.find((item) => item.id === state.planId) ?? PLANS[0];
}

function model() {
  return MODELS.find((item) => item.id === state.modelId) ?? MODELS[0];
}

function planName() {
  const item = plan();
  return state.lang === "zh" ? item.nameZh : item.nameEn;
}

function categoryLabel(category: Category): string {
  const text = t();
  return { coding: text.codingCat, writing: text.writingCat, reasoning: text.reasoningCat, budget: text.budgetCat }[
    category
  ];
}

function statusLabel(modelItem: Model): string {
  const text = t();
  return {
    current: text.statusCurrent,
    legacy: text.statusLegacy,
    retired: text.statusRetired,
    "third-party": text.statusThird,
  }[modelItem.status];
}

function applyChrome(): void {
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  document.documentElement.dataset.theme = state.theme;
  document.title = t().appNameLong;
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

function render(): void {
  applyChrome();
  const text = t();
  const selected = model();
  const selectedPlan = plan();
  const apiCost = monthlyApiCost(selected, state.usage, state.options);
  const tokens = estimateTokens(state.usage);
  const kind = verdictKind(apiCost, selectedPlan.price);
  const cheapest = cheapestCurrent(state.usage, state.options);
  const delta = selectedPlan.price - apiCost;
  const headline =
    kind === "save"
      ? fill(text.verdictSave, { amount: formatUsd(delta) })
      : kind === "keep"
        ? fill(text.verdictKeep, { plan: planName(), api: formatUsd(apiCost) })
        : text.verdictClose;
  const body =
    kind === "save"
      ? fill(text.verdictSaveBody, {
          model: selected.name,
          api: formatUsd(apiCost),
          plan: planName(),
          planPrice: formatUsd(selectedPlan.price),
        })
      : kind === "keep"
        ? fill(text.verdictKeepBody, {
            model: selected.name,
            api: formatUsd(apiCost),
            plan: planName(),
            planPrice: formatUsd(selectedPlan.price),
          })
        : fill(text.verdictCloseBody, {
            model: selected.name,
            api: formatUsd(apiCost),
            plan: planName(),
            planPrice: formatUsd(selectedPlan.price),
          });

  app.innerHTML = `
    <header class="top">
      <a class="brand" href="#simulator">
        <span class="mark" aria-hidden="true"></span>
        <span>
          <strong>${text.appName}</strong>
          <em>${text.tagline}</em>
        </span>
      </a>
      <nav>
        <a href="#simulator">${text.navSim}</a>
        <a href="#table">${text.navTable}</a>
        <a href="#share">${text.navShare}</a>
      </nav>
      <div class="chrome">
        <button type="button" data-action="theme">${state.theme === "dark" ? text.themeLight : text.themeDark}</button>
        <button type="button" data-action="lang">${text.langToggle}</button>
      </div>
    </header>

    <main>
      <section class="hero" id="simulator">
        <p class="kicker">${text.heroKicker}</p>
        <h1>${text.heroTitle}</h1>
        <p class="lede">${text.heroBody}</p>
        <p class="badge">${text.pricingBadge}</p>
      </section>

      <section class="layout">
        <form class="panel" id="usage-form">
          <h2>${text.presets}</h2>
          <div class="presets">
            ${(["light", "regular", "power"] as const)
              .map(
                (key) => `
              <button type="button" class="preset ${state.preset === key ? "on" : ""}" data-preset="${key}">
                <strong>${text[key]}</strong>
                <span>${text[`${key}Hint`]}</span>
              </button>`,
              )
              .join("")}
          </div>

          ${slider("dailyMessages", text.dailyChats, text.dailyChatsHint, 0, 200, 1, state.usage.dailyMessages)}
          ${slider("codingPerWeek", text.coding, text.codingHint, 0, 20, 1, state.usage.codingPerWeek)}
          ${slider("docsPerWeek", text.docs, text.docsHint, 0, 14, 1, state.usage.docsPerWeek)}

          <label class="toggle">
            <span>
              <strong>${text.heavy}</strong>
              <em>${text.heavyHint}</em>
            </span>
            <input type="checkbox" data-field="heavy" ${state.usage.heavy ? "checked" : ""} />
            <b>${state.usage.heavy ? text.heavyOn : text.heavyOff}</b>
          </label>

          <label class="field">
            <span>${text.compareModel}</span>
            <select data-field="modelId">
              ${MODELS.map(
                (item) =>
                  `<option value="${item.id}" ${item.id === state.modelId ? "selected" : ""}>${item.name}</option>`,
              ).join("")}
            </select>
          </label>
          <label class="field">
            <span>${text.comparePlan}</span>
            <select data-field="planId">
              ${PLANS.map(
                (item) =>
                  `<option value="${item.id}" ${item.id === state.planId ? "selected" : ""}>${
                    state.lang === "zh" ? item.nameZh : item.nameEn
                  } · ${formatUsd(item.price)}</option>`,
              ).join("")}
            </select>
          </label>

          <label class="toggle compact">
            <span>
              <strong>${text.flashToggle}</strong>
              <em>${text.flashHint}</em>
            </span>
            <input type="checkbox" data-field="useJan2027Flash" ${state.options.useJan2027Flash ? "checked" : ""} />
          </label>
          <label class="toggle compact">
            <span>
              <strong>${text.deepseekToggle}</strong>
              <em>${text.deepseekHint}</em>
            </span>
            <input type="checkbox" data-field="deepseekOffPeak" ${state.options.deepseekOffPeak ? "checked" : ""} />
          </label>
        </form>

        <aside class="verdict ${kind}">
          <p class="kicker">${text.appNameLong}</p>
          <h2>${headline}</h2>
          <p>${body}</p>
          <div class="meters">
            <div>
              <span>${text.apiBill}</span>
              <strong>${formatUsd(apiCost)}</strong>
            </div>
            <div>
              <span>${text.planBill}</span>
              <strong>${formatUsd(selectedPlan.price)}</strong>
            </div>
            <div>
              <span>${text.difference}</span>
              <strong>${formatUsd(delta)}</strong>
            </div>
          </div>
          <p class="cheap">${text.cheapest}: <b>${cheapest.model.name}</b> · ${formatUsd(cheapest.cost)}${text.perMonth}</p>
          <p class="tokens">${text.tokensUsed}: ${text.inputTokens} ${formatTokens(tokens.inputTokens)} · ${text.outputTokens} ${formatTokens(tokens.outputTokens)}</p>
          <p class="fine">${state.lang === "zh" ? selected.noteZh : selected.noteEn}</p>
          <p class="fine">${text.disclaimer}</p>
        </aside>
      </section>

      <section class="panel table-panel" id="table">
        <div class="section-head">
          <div>
            <h2>${text.tableTitle}</h2>
            <p>${text.tableBody}</p>
          </div>
        </div>
        <div class="filters">
          <input type="search" data-field="search" value="${escapeAttr(state.search)}" placeholder="${text.search}" />
          <select data-field="provider">
            <option value="all">${text.allProviders}</option>
            ${Object.entries(PROVIDER_LABEL)
              .map(
                ([id, label]) =>
                  `<option value="${id}" ${state.provider === id ? "selected" : ""}>${state.lang === "zh" ? label.zh : label.en}</option>`,
              )
              .join("")}
          </select>
          <select data-field="category">
            <option value="all">${text.allCategories}</option>
            <option value="coding" ${state.category === "coding" ? "selected" : ""}>${text.codingCat}</option>
            <option value="writing" ${state.category === "writing" ? "selected" : ""}>${text.writingCat}</option>
            <option value="reasoning" ${state.category === "reasoning" ? "selected" : ""}>${text.reasoningCat}</option>
            <option value="budget" ${state.category === "budget" ? "selected" : ""}>${text.budgetCat}</option>
          </select>
          <select data-field="status">
            <option value="all">${text.allStatus}</option>
            <option value="current" ${state.status === "current" ? "selected" : ""}>${text.currentOnly}</option>
          </select>
          <select data-field="sort">
            <option value="name" ${state.sort === "name" ? "selected" : ""}>${text.sortName}</option>
            <option value="input" ${state.sort === "input" ? "selected" : ""}>${text.sortInput}</option>
            <option value="output" ${state.sort === "output" ? "selected" : ""}>${text.sortOutput}</option>
            <option value="context" ${state.sort === "context" ? "selected" : ""}>${text.sortContext}</option>
            <option value="hundred" ${state.sort === "hundred" ? "selected" : ""}>${text.sortHundred}</option>
          </select>
        </div>
        <div id="table-results">${renderTable()}</div>
      </section>

      <section class="panel share-panel" id="share">
        <div>
          <h2>${text.shareTitle}</h2>
          <p>${text.shareBody}</p>
          <div class="share-actions">
            <button type="button" class="primary" data-action="download">${text.downloadCard}</button>
            <button type="button" data-action="share">${text.shareNative}</button>
          </div>
        </div>
        <canvas id="share-canvas" width="1200" height="630" aria-label="${text.cardTitle}"></canvas>
      </section>

      <section class="notes">
        <article>
          <h2>${text.methodTitle}</h2>
          <p>${text.methodBody}</p>
        </article>
        <article>
          <h2>${text.sourcesTitle}</h2>
          <p>${text.sourcesBody}</p>
        </article>
      </section>
    </main>

    <footer>
      <p>${text.footerNote}</p>
      <nav class="tools" aria-label="${text.moreTools}">
        <span>${text.moreTools}</span>
        <a href="https://stock-desk-aba4.apps.grok.bot" target="_blank" rel="noopener noreferrer">${text.stockDesk}</a>
        <a href="https://stocktime.apps.grok.bot" target="_blank" rel="noopener noreferrer">${text.stockTime}</a>
        <a href="https://geocheck.apps.grok.bot" target="_blank" rel="noopener noreferrer">${text.geoCheck}</a>
      </nav>
    </footer>
  `;

  paintShareCard();
}

function currentQuote() {
  const selected = model();
  const selectedPlan = plan();
  const apiCost = monthlyApiCost(selected, state.usage, state.options);
  return { selected, selectedPlan, apiCost, kind: verdictKind(apiCost, selectedPlan.price) };
}

function refreshResults(): void {
  const text = t();
  const { selected, selectedPlan, apiCost, kind } = currentQuote();
  const tokens = estimateTokens(state.usage);
  const cheapest = cheapestCurrent(state.usage, state.options);
  const delta = selectedPlan.price - apiCost;
  const verdict = document.querySelector<HTMLElement>(".verdict");
  if (!verdict) {
    render();
    return;
  }
  const headline =
    kind === "save"
      ? fill(text.verdictSave, { amount: formatUsd(delta) })
      : kind === "keep"
        ? fill(text.verdictKeep, { plan: planName(), api: formatUsd(apiCost) })
        : text.verdictClose;
  const body =
    kind === "save"
      ? fill(text.verdictSaveBody, {
          model: selected.name,
          api: formatUsd(apiCost),
          plan: planName(),
          planPrice: formatUsd(selectedPlan.price),
        })
      : kind === "keep"
        ? fill(text.verdictKeepBody, {
            model: selected.name,
            api: formatUsd(apiCost),
            plan: planName(),
            planPrice: formatUsd(selectedPlan.price),
          })
        : fill(text.verdictCloseBody, {
            model: selected.name,
            api: formatUsd(apiCost),
            plan: planName(),
            planPrice: formatUsd(selectedPlan.price),
          });
  verdict.className = `verdict ${kind}`;
  const heading = verdict.querySelector("h2");
  const paragraphs = verdict.querySelectorAll("p");
  if (heading) heading.textContent = headline;
  if (paragraphs[1]) paragraphs[1].textContent = body;
  const meters = verdict.querySelectorAll(".meters strong");
  if (meters[0]) meters[0].textContent = formatUsd(apiCost);
  if (meters[1]) meters[1].textContent = formatUsd(selectedPlan.price);
  if (meters[2]) meters[2].textContent = formatUsd(delta);
  const cheap = verdict.querySelector(".cheap");
  if (cheap) cheap.innerHTML = `${text.cheapest}: <b>${cheapest.model.name}</b> · ${formatUsd(cheapest.cost)}${text.perMonth}`;
  const tokenLine = verdict.querySelector(".tokens");
  if (tokenLine) {
    tokenLine.textContent = `${text.tokensUsed}: ${text.inputTokens} ${formatTokens(tokens.inputTokens)} · ${text.outputTokens} ${formatTokens(tokens.outputTokens)}`;
  }
  paintShareCard();
}

function paintShareCard(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#share-canvas");
  if (!canvas) return;
  const { selected, selectedPlan, apiCost, kind } = currentQuote();
  drawShareCard(canvas, {
    lang: state.lang,
    modelName: selected.name,
    planName: planName(),
    planPrice: selectedPlan.price,
    apiCost,
    dailyMessages: state.usage.dailyMessages,
    codingPerWeek: state.usage.codingPerWeek,
    docsPerWeek: state.usage.docsPerWeek,
    heavy: state.usage.heavy,
    verdict: kind,
  });
}

function slider(
  field: keyof Usage,
  label: string,
  hint: string,
  min: number,
  max: number,
  step: number,
  value: number,
): string {
  return `
    <label class="slider">
      <span>
        <strong>${label}</strong>
        <em>${hint}</em>
      </span>
      <output>${value}</output>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-field="${field}" />
    </label>
  `;
}

function renderTable(): string {
  const text = t();
  const rows = filteredModels();
  if (!rows.length) return `<p class="empty">${text.emptyTable}</p>`;
  return `
    <div class="model-cards">
      ${rows
        .map((item) => {
          const rates = ratesFor(item, state.options);
          return `
            <article class="model-card">
              <header>
                <strong>${item.name}</strong>
                <span class="pill ${item.status}">${statusLabel(item)}</span>
              </header>
              <p>${state.lang === "zh" ? PROVIDER_LABEL[item.provider].zh : PROVIDER_LABEL[item.provider].en} · ${categoryLabel(item.category)}</p>
              <dl>
                <div><dt>${text.colInput}</dt><dd>${formatUsd(rates.input)}</dd></div>
                <div><dt>${text.colOutput}</dt><dd>${formatUsd(rates.output)}</dd></div>
                <div><dt>${text.colContext}</dt><dd>${formatContext(item.context)}</dd></div>
                <div><dt>${text.colHundred}</dt><dd>${formatUsd(costPerHundredPrompts(item, state.options), 3)}</dd></div>
              </dl>
              <small>${state.lang === "zh" ? item.noteZh : item.noteEn}</small>
            </article>
          `;
        })
        .join("")}
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${text.colModel}</th>
            <th>${text.colProvider}</th>
            <th>${text.colInput}</th>
            <th>${text.colOutput}</th>
            <th>${text.colContext}</th>
            <th>${text.colBest}</th>
            <th>${text.colHundred}</th>
            <th>${text.colStatus}</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map((item) => {
              const rates = ratesFor(item, state.options);
              return `
                <tr>
                  <td>
                    <strong>${item.name}</strong>
                    <small>${state.lang === "zh" ? item.noteZh : item.noteEn}</small>
                  </td>
                  <td>${state.lang === "zh" ? PROVIDER_LABEL[item.provider].zh : PROVIDER_LABEL[item.provider].en}</td>
                  <td>${formatUsd(rates.input)}</td>
                  <td>${formatUsd(rates.output)}</td>
                  <td>${formatContext(item.context)}</td>
                  <td>${categoryLabel(item.category)}</td>
                  <td>${formatUsd(costPerHundredPrompts(item, state.options), 3)}</td>
                  <td><span class="pill ${item.status}">${statusLabel(item)}</span></td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function filteredModels(): Model[] {
  const q = state.search.trim().toLowerCase();
  const rows = MODELS.filter((item) => {
    if (state.provider !== "all" && item.provider !== state.provider) return false;
    if (state.category !== "all" && item.category !== state.category) return false;
    if (state.status === "current" && item.status !== "current") return false;
    if (!q) return true;
    return `${item.name} ${item.provider} ${item.category}`.toLowerCase().includes(q);
  });
  const dir = state.sortDir;
  return rows.sort((a, b) => {
    const ratesA = ratesFor(a, state.options);
    const ratesB = ratesFor(b, state.options);
    const value = (item: Model, rates: { input: number; output: number }) => {
      if (state.sort === "name") return item.name;
      if (state.sort === "input") return rates.input;
      if (state.sort === "output") return rates.output;
      if (state.sort === "context") return item.context;
      return costPerHundredPrompts(item, state.options);
    };
    const left = value(a, ratesA);
    const right = value(b, ratesB);
    if (typeof left === "string" && typeof right === "string") return left.localeCompare(right) * dir;
    return ((left as number) - (right as number)) * dir;
  });
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function matchingPreset(): keyof typeof PRESETS | "custom" {
  for (const key of ["light", "regular", "power"] as const) {
    const preset = PRESETS[key];
    if (
      state.usage.dailyMessages === preset.dailyMessages &&
      state.usage.codingPerWeek === preset.codingPerWeek &&
      state.usage.docsPerWeek === preset.docsPerWeek &&
      state.usage.heavy === preset.heavy
    ) {
      return key;
    }
  }
  return "custom";
}

function persist(): void {
  localStorage.setItem("acs-lang", state.lang);
  localStorage.setItem("acs-theme", state.theme);
}

app.addEventListener("click", async (event) => {
  const target = event.target as HTMLElement;
  const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
  const preset = target.closest<HTMLElement>("[data-preset]")?.dataset.preset as keyof typeof PRESETS | undefined;
  if (preset) {
    state.usage = { ...PRESETS[preset] };
    state.preset = preset;
    render();
    return;
  }
  if (action === "lang") {
    state.lang = state.lang === "en" ? "zh" : "en";
    persist();
    render();
    return;
  }
  if (action === "theme") {
    state.theme = state.theme === "dark" ? "light" : "dark";
    persist();
    render();
    return;
  }
  if (action === "download" || action === "share") {
    const canvas = document.querySelector<HTMLCanvasElement>("#share-canvas");
    if (!canvas) return;
    const blob = await canvasToPng(canvas);
    if (action === "download") {
      downloadBlob(blob, "ai-cost-saver-bill.png");
      return;
    }
    const file = new File([blob], "ai-cost-saver-bill.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: t().cardTitle, text: t().tagline });
    } else {
      downloadBlob(blob, "ai-cost-saver-bill.png");
    }
  }
});

app.addEventListener("input", (event) => {
  const target = event.target as HTMLInputElement | HTMLSelectElement;
  const field = target.dataset.field;
  if (!field) return;
  if (field === "dailyMessages" || field === "codingPerWeek" || field === "docsPerWeek") {
    state.usage[field] = Number(target.value);
    state.preset = matchingPreset();
    const output = target.closest(".slider")?.querySelector("output");
    if (output) output.textContent = target.value;
    document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((button) => {
      button.classList.toggle("on", button.dataset.preset === state.preset);
    });
    refreshResults();
    return;
  }
  if (field === "search") {
    state.search = target.value;
    const results = document.querySelector("#table-results");
    if (results) results.innerHTML = renderTable();
  }
});

app.addEventListener("change", (event) => {
  const target = event.target as HTMLInputElement | HTMLSelectElement;
  const field = target.dataset.field;
  if (!field) return;
  if (field === "heavy") {
    state.usage.heavy = (target as HTMLInputElement).checked;
    state.preset = matchingPreset();
    render();
    return;
  }
  if (field === "useJan2027Flash" || field === "deepseekOffPeak") {
    state.options[field] = (target as HTMLInputElement).checked;
    render();
    return;
  }
  if (field === "modelId" || field === "planId") {
    state[field] = target.value;
    render();
    return;
  }
  if (field === "provider") {
    state.provider = target.value as Provider | "all";
    render();
    return;
  }
  if (field === "category") {
    state.category = target.value as Category | "all";
    render();
    return;
  }
  if (field === "status") {
    state.status = target.value as "all" | "current";
    render();
    return;
  }
  if (field === "sort") {
    state.sort = target.value as SortKey;
    render();
  }
});

render();
