# 美股实时交易台

一个用 Next.js 做的中文看板，用来查看：

- 美股实时走势和自选行情
- 模拟盘账户、风控上限和六岗位审核记录
- 新股日历、增发线索和 SEC 公告
- X 金融快讯专题、华尔街帖子和公开财经 RSS

## 数据原则

页面上的价格、成交量、新股和公告都来自公开市场数据：

- Yahoo Finance 图表、报价和搜索
- NYSE IPO Center
- SEC EDGAR
- Nasdaq IPO 日历（如果暂时连不上，页面会明确提示，不会编数字）
- X 金融快讯，以及 Yahoo / CNBC / MarketWatch 财经电讯

## 本地运行

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。

## 交易台数据

种子文件在 `data/paper_account.json` 和 `data/ledger.jsonl`。交易台页面可以粘贴或上传更新后的文件。
