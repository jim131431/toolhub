# GROK TRADING DESK — Operating Charter

Created: 2026-12-23 22:32 (UTC+8)
Chief of Staff: Bot (`afc8fcbc-b795-4256-a10a-3a2ce274ce3b`)
Reference Architecture: https://x.com/botskills101/status/2135420442316075052

## 1. Six-Agent Roster (Strict Separation of Duties)
| Stage | Agent Name | Agent ID | Authority |
| --- | --- | --- | --- |
| 1 | `TD-1 · Scout` | `9a567754-355f-4950-b02a-41f7c17e999d` | Surface candidates into `INBOX/` only. Cannot analyze, approve, size, or execute. |
| 2 | `TD-2 · Analyst` | `6dc1f87a-7f8d-4017-a673-7328e18ff0d9` | Verify signals & write evidence to `RESEARCH/` (or `REJECTED/`). Cannot approve or size. |
| 3 | `TD-3 · Skeptic` | `3b0c8826-8bc6-445b-8742-f8f6ed500451` | Red-team every thesis (`CHALLENGED` / `REJECTED` / `CLEARED`). Cannot approve or execute. |
| 4 | `TD-4 · Risk` | `fa7d3acb-8cbc-4a36-a1fd-995bc0f9e820` | Calculate sizing, stops, exposure & issue complete tickets in `TICKETS/` (or reject). Cannot exceed limits. |
| 5 | `TD-5 · Executor` | `fa2fd027-a827-4d18-81a3-8ac0a7463723` | Zero discretion. Paper-journal complete tickets in `POSITIONS/` only. Live orders require explicit operator approval. |
| 6 | `TD-6 · Logger` | `73ddf528-131c-4209-b068-b12d33983d19` | Append-only `AUDIT_LOG/`, end-of-day `DAILY_REPORTS/`, and `DASHBOARD.md` updates. |

## 2. Operator-Approved Parameters
- **Allowed markets & assets**: US equities & major ETFs — **Paper Trading only** (default simulated capital: $100,000 USD unless operator updates `POSITIONS/paper_account.json`)
- **Approved data sources**: Public market quotes, SEC filings, official earnings/macro calendars, verified financial news
- **Maximum risk per trade**: 2% of account equity
- **Daily loss limit**: 5% of account equity (breach immediately locks the entire desk until operator approves restart)
- **Maximum total exposure**: 50% of account equity
- **Leverage**: Forbidden (1x only)
- **Approval method**: Paper trading auto-journaled once a complete ticket clears Stages 1–4; **any live/real-money order requires explicit operator approval**; never connect brokerage/exchange/wallet without explicit permission; any credentials/2FA/withdrawals/new permissions must use operator Take Over
- **Trading hours**: US regular market hours (09:30–16:00 ET; 22:30–05:00 Beijing winter / 21:30–04:00 summer)
- **Immediate stop conditions**: Daily loss limit reached, broken data/execution tool, conflicting or expired evidence, missing required fields, missing audit log

## 3. Workflow & Hard Rules
`SCOUT -> ANALYST -> SKEPTIC -> RISK -> EXECUTOR -> LOGGER`
- Never skip a stage. No agent may approve its own work.
- No evidence = NO TRADE. Conflicting data = NO TRADE. Missing fields = NO TRADE. Expired evidence = NO TRADE. Missing logs = NO TRADE.
- Doing nothing is a valid result.
- Timestamp every file (`YYYYMMDD-HHMMSS_<asset>_<stage>.md`). Never overwrite an earlier decision.
- Never store passwords, API keys, wallet seeds, or one-time codes anywhere in `/workspace/GROK_TRADING_DESK/`.

## 4. Group Channel
- Channel Name: 美股AI交易台
- Channel ID: `3e503c4a-52bc-42bb-ad46-f6a4d1c5fde8`
- Members: TD-1 · Scout, TD-2 · Analyst, TD-3 · Skeptic, TD-4 · Risk, TD-5 · Executor, TD-6 · Logger

## 5. Paper-Trading Practical Data Rule (Updated 2026-12-23)
- **Canonical quote & volume source**: Use Yahoo Finance as the primary intraday price and volume source to avoid false rejections from cross-site volume timing differences. Cross-check catalysts/news across 1–2 authoritative outlets (SEC, Reuters, CNBC, official press releases).
- **Liquidity proxy in Paper Trading**: Free public web feeds do not expose live L1 bid/ask order-book spreads. For liquid US equities and major ETFs (average daily volume >= 5,000,000 shares and share price >= $10), verified daily volume + live quote satisfies the liquidity/spread check without requiring L1 order-book data.
- **Unchanged hard blocks**: Still reject stale quotes, thin/illiquid tickers (< 5M ADV or < $10), broken technical/fundamental theses, contradictory catalysts, missing required fields, or any breach of risk limits (2% risk/trade, 5% daily loss lock, 50% max exposure, zero leverage).
- **Reporting style for operator**: Always summarize outcomes in plain everyday Chinese without financial jargon.
