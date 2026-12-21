# RetailLens — Multi-Dimensional Retail Analytics Dashboard

Internship Project 4. A dashboard where a store owner sees the same sales from
many sides — by **branch, category, product, month, day and hour** — with
**profit shown next to sales everywhere**, because "more sales but less
profit" is the mistake revenue-only reports hide.

Built-in sample data is the main data (no file needed): 4 branches × 12 months
of realistic transactions. Uploading your own CSV/Excel is optional, with
smart column mapping.

## Market research (summary)

Full study with sources: [MARKET-RESEARCH.md](MARKET-RESEARCH.md). Competitors
studied on 22 Dec 2026: **Microsoft Power BI** ($14/user/month Pro; every
viewer needs a licence; DAX learning curve), **Tableau** (~$75/Creator/month;
powerful drill-down but it must be authored/configured), **Shopify Analytics**
(included with Shopify, but profit stops at gross profit after entered cost,
multiple stores must be combined by hand, and it only sees Shopify data),
**Metabase** (free self-hosted, click-to-drill, but generic — retail measures
must be built) and **Looker Studio / Data Studio** (free, but cloud-only and
one builder owns the report canvas).

Needs that fell out of the research, and what we built for each: profit next
to sales everywhere; branch comparison in one view; drill-down with no
authoring; period/month comparison with KPI trends; a day × hour busy-hours
heatmap for staffing; customer segments with profit; no per-viewer licence
and no formula language; CSV/Excel export and saved views; a plain-language
voice/chat assistant that also acts; and realistic sample data so it works on
day one.

## Screens (8, left sidebar)

1. **Dashboard** — sales, profit, orders, average basket, margin and best
   branch KPI cards with trend vs the previous equal period; monthly
   sales/profit; alerts (e.g. high-sales/low-margin category).
2. **Sales Explorer** — drill-down branch → category → product with
   breadcrumbs, plus a pivot of any two dimensions (branch, category,
   product, month, day, payment, hour); every cell shows sales and profit.
3. **Branch Comparison** — branches side by side: sales, profit, margin,
   share %, orders, basket, customers, monthly trend per branch.
4. **Products & Categories** — Profit Analysis (category sales vs profit),
   top products by profit and by sales, all products ranked, slow movers.
5. **Time & Busy Hours** — busiest slot/day, day × hour heatmap, sales by
   hour, month table, day-of-week table (all with profit).
6. **Customer Segments** — new vs repeat, RFM-style Champions / Loyal /
   Occasional / At risk / One-time, basket-size bands, top customers by profit.
7. **Reports / Saved Views** — compare any two months side by side
   (sales/profit/orders/basket/margin + per-branch), saved views
   (screen + filters), CSV/Excel export of the filtered summary.
8. **Data / Upload** — built-in sample data summary and reset; optional
   CSV/Excel/JSON upload with smart mapping and row validation.

**Global filters** (date range, branch, category) sit above every screen and
apply everywhere, including exports and assistant answers.

## Voice/chat assistant

Floating assistant on every screen; manual controls always work. Spoken
(browser speech recognition, best in Chrome) or typed; replies can be spoken.
It performs tasks, not just answers: *"Which branch is best?"*, *"Top product
by profit"*, *"Show Beverages only"*, *"Filter Lahore"*, *"Show March 2026"*,
*"Drill into Karachi"*, *"Compare June and July"*, *"What are the busiest
hours?"*, *"Customer segments"*, *"Slow movers"*, *"Save view as March
check"*, *"Export Excel"* (asks confirmation first), *"Clear filters"*,
*"Open time patterns"*. Off-topic questions are refused politely; typed chat
is the fallback when voice is unavailable.

## Exact technologies

React 18 + TypeScript + Vite (frontend, charts built in-app as SVG/CSS —
no chart library), Express + TypeScript + Zod (API validation),
SQLite via better-sqlite3 (single-file database), SheetJS (`xlsx`) for
Excel upload/export, Vitest + Supertest (tests), GitHub Actions CI,
Docker + docker-compose. Assistant is a rule-based parser shared between UI
and tests (`shared/assistant.ts`) — no external AI service, no API keys.

## Architecture / methodology

```
React SPA (8 screens, global filters, assistant)
        │  JSON over /api/*
Express API (Zod-validated filters, parameterised SQL, dimension whitelist)
        │
SQLite: transactions (order lines with price AND cost), saved_views, uploads
```

Every transaction line stores unit price **and** unit cost, so profit and
margin are computed the same way in every aggregation. One shared
aggregation shape (sales, profit, margin, orders, units, basket) powers all
screens, the pivot, drill-down, comparison and export — numbers cannot drift
between screens. Sample data is generated deterministically (seeded RNG) with
branch sizes, category margins, Ramadan/Eid and December seasonality, weekend
lift, an evening rush hour and repeat-customer skew, so trends in the demo
are real patterns in the data, not hard-coded chart values.

## Measured results (built-in sample, verified 22 Dec 2026)

- **41,891** transaction lines · **23,276** orders · **3,953** customers ·
  4 branches · 7 categories · 28 products · Jul 2025 – Jun 2026.
- Total sales **Rs 37,799,631** · total profit **Rs 6,750,693** ·
  margin **17.9%** · average basket **Rs 1,624** · profit/order **Rs 290**.
- Best branch: **Karachi Clifton** (Rs 11,468,729 sales, Rs 2,066,937 profit,
  30.3% share). Most profitable product: **Shampoo 340ml** (Rs 531,642 profit).
- The profit-vs-sales story is visible: **Electronics** is the biggest
  category by sales at only **8% margin**; **Personal Care** keeps **44.3%**.
- Busiest slot: **Friday 20:00** (525 orders). March 2026 vs February 2026:
  sales **+65.6%**, profit **+59.9%** (Ramadan/Eid seasonality in the sample).
- Tests: **20/20 Vitest tests pass** (API, assistant parser, sample-data
  realism, smart mapping, hostile inputs). Browser audit: **18/18 checks
  pass**, no console errors, all 8 screens + assistant flow + mobile.

## Run it

```bash
npm install
npm run dev        # API on :4000, web on :5173 (proxied)
# or production:
npm run build && npm start    # serves app + API on :4000
# or Docker:
docker compose up --build     # http://localhost:4000
npm test           # Vitest suite
npm run typecheck
```

Environment (see `.env.example`): `PORT` (4000), `DATABASE_PATH`
(`./data/retail.db`), `MAX_UPLOAD_MB` (5). Sample data seeds automatically
on first start.

## Honest limits

- Profit is **gross profit** (sales − product cost). Rent, salaries, ad spend
  and payment fees are not deducted — the same limit Shopify Analytics has.
- Sample data is realistic but **simulated**; uploaded rows are real only if
  your file is. If an upload has no cost column, profit assumes cost = 75%
  of price and says so.
- Not a general BI platform: no arbitrary connectors, no drag-and-drop chart
  authoring, no user accounts/row-level security, no live POS streaming.
- Voice input needs a browser with speech recognition (Chrome) and
  microphone permission; typed chat always works.
- Single SQLite file — right for a small chain/demo, not for millions of
  rows a day across many concurrent writers.

## License

MIT — see [LICENSE](LICENSE).
