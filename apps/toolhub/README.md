# 智投工具箱 / SmartTools Hub

Installable PWA hub for four live free tools:

- 美股交易台 / Stock Desk — https://stock-desk-aba4.apps.grok.bot
- 美股时光机 / StockTime — https://stocktime.apps.grok.bot
- AI 省钱计算器 / AI Cost Saver — https://ai-cost-saver.apps.grok.bot
- AI 搜索体检站 / GeoCheck — https://geocheck.apps.grok.bot

## Develop

```bash
npm install
npm run dev
```

## Production

```bash
npm run build
npm start
```

The live tools refuse cross-origin iframes, so the hub serves each one through a same-origin Next.js route at `/embed/<tool>`. That route fetches the upstream tool, drops framing headers, and rewrites root-relative assets and API paths. Opened tools stay mounted, so switching tabs does not reload them. Use **打开完整独立版 / Open Full Site** to visit the original URL. Press ⌘K or Ctrl+K for the command palette.

Default language is Simplified Chinese. Default theme is dark. No third-party fonts or CDNs are loaded.
