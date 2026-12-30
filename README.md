# 智投工具箱 / SmartTools Hub

**智投工具箱（SmartTools Hub）** 是一套面向中文用户的免费投资与 AI 工具合集。本仓库把 5 个独立 Web 应用整理成一个干净的 monorepo，方便一起浏览、本地开发和后续维护。

**SmartTools Hub** is a free toolkit of investing and AI utilities. This repository gathers the five standalone web apps into one monorepo so they can be reviewed, run locally, and maintained together.

每个应用都可以单独安装依赖并启动，互不依赖。  
Each app installs and runs on its own. There is no shared workspace package.

---

## 在线演示 / Live demos

| 应用 / App | 说明 / Description | 在线地址 / Live URL |
| --- | --- | --- |
| 智投工具箱 / SmartTools Hub (PWA) | 可安装的工具入口，聚合另外四个应用 | [https://toolhub.apps.grok.bot](https://toolhub.apps.grok.bot) |
| 美股实时交易台 / Stock Desk | 美股行情、自选、模拟盘与财经资讯 | [https://stock-desk-aba4.apps.grok.bot](https://stock-desk-aba4.apps.grok.bot) |
| 美股时光机 / StockTime | 定投回测、ETF 重叠与股息 FIRE 计算 | [https://stocktime.apps.grok.bot](https://stocktime.apps.grok.bot) |
| AI 省钱计算器 / AI Cost Saver | 订阅制与 API 按量计费对比 | [https://ai-cost-saver.apps.grok.bot](https://ai-cost-saver.apps.grok.bot) |
| AI 搜索体检站 / GeoCheck | 检查 robots.txt、llms.txt、结构化数据等 GEO 就绪度 | [https://geocheck.apps.grok.bot](https://geocheck.apps.grok.bot) |

---

## 目录结构 / Folder structure

```text
toolhub/
├── README.md
├── .gitignore
└── apps/
    ├── toolhub/          # 智投工具箱 PWA / SmartTools Hub
    ├── stock-desk/       # 美股实时交易台 / Stock Desk
    ├── stocktime/        # 美股时光机 / StockTime
    ├── ai-cost-saver/    # AI 省钱计算器 / AI Cost Saver
    └── geocheck/         # AI 搜索体检站 / GeoCheck
```

| 目录 / Path | 技术栈 / Stack | 本地端口 / Local port |
| --- | --- | --- |
| `apps/toolhub` | Next.js PWA | `4173` |
| `apps/stock-desk` | Next.js | `3000` |
| `apps/stocktime` | Next.js | `3000` |
| `apps/ai-cost-saver` | Vite + TypeScript | Vite default (`5173`) |
| `apps/geocheck` | Next.js | `43123` |

---

## 本地开发 / Local development

需要 Node.js 20 或更高版本。进入对应目录后执行同一组命令即可：

Node.js 20+ is required. Open the app folder and run the same two commands:

```bash
npm install && npm run dev
```

### 智投工具箱 / SmartTools Hub

```bash
cd apps/toolhub
npm install && npm run dev
```

打开 / Open [http://127.0.0.1:4173](http://127.0.0.1:4173)

### 美股实时交易台 / Stock Desk

```bash
cd apps/stock-desk
npm install && npm run dev
```

打开 / Open [http://localhost:3000](http://localhost:3000)

### 美股时光机 / StockTime

```bash
cd apps/stocktime
npm install && npm run dev
```

打开 / Open [http://127.0.0.1:3000](http://127.0.0.1:3000)

### AI 省钱计算器 / AI Cost Saver

```bash
cd apps/ai-cost-saver
npm install && npm run dev
```

打开终端里 Vite 打印的本地地址。  
Open the local URL printed by Vite.

### AI 搜索体检站 / GeoCheck

```bash
cd apps/geocheck
npm install && npm run dev
```

打开 / Open [http://localhost:43123](http://localhost:43123)

---

## 说明 / Notes

- 行情、回测和审计结果来自公开数据源，仅供学习与研究，不构成投资建议。  
  Market data, backtests, and audit results come from public sources and are for education only. They are not investment advice.
- 请勿把 `.env`、密钥或令牌提交进仓库。  
  Do not commit `.env` files, API keys, or tokens.
- 各应用自己的 README 里有更细的功能说明。  
  Each app README has more detail on features and production builds.
