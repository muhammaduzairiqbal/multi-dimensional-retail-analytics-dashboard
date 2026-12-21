# Market Research — Multi-Dimensional Retail Analytics Dashboard

Research date: 22 December 2026. Sources are listed at the end; every claim
below comes from those pages, checked on the research date. Prices change —
treat them as the prices those sources reported, not a quote.

## Who this is for

A small or mid-sized multi-branch retailer (the internship scenario: a general
store chain with a few branches) whose owner/manager asks questions like
"which branch sold most this month?", "which products give profit, not just
sales?", "what are our busiest hours?" and "how does this month compare with
last month?" — without hiring an analyst or learning a BI modelling language.

## Competitors studied

### 1. Microsoft Power BI
- **Has:** hundreds of connectors (Excel, SQL Server, Shopify, Dynamics 365),
  store/region/category filters on shared dashboards, drag-and-drop report
  builder, Power Query data cleaning, row-level security, mobile app,
  AI Q&A in plain English. Pro is reported at **$14/user/month** billed
  annually (raised from $10 in April 2025); Premium Per User $24.
- **Lacks / friction:** every person who *views* a shared report needs their
  own paid Pro licence (a 50-person team ≈ $700/month in one comparison);
  the DAX formula language is the most common learning-curve complaint for
  small businesses and modelling mistakes can silently produce wrong numbers;
  free Desktop cannot share reports; best fit is shops already inside
  Microsoft 365.
- **Lesson for us:** filters by branch/category and plain-language questions
  are expected features; per-viewer licensing and a formula language are the
  pain to avoid.

### 2. Tableau
- **Has:** deepest visual analysis, drag-and-drop analytics, hierarchies for
  drill-down (e.g. Category → Sub-Category → Product, Year → Quarter →
  Month), dashboard filter/navigation actions (click a bar, other charts
  filter), heat maps, maps, calculated fields and parameters, connects to
  POS/e-commerce/warehouse data. Reported at about **$75/Creator/month** in
  the retail-chain comparison.
- **Lacks / friction:** drill-down is powerful but must be *configured* —
  hierarchies, filter actions and URL actions are building blocks an author
  assembles, and invisible filter actions confuse viewers unless hint text
  is added; price is the highest of the tools compared; it is a general BI
  canvas, so a retail owner starts from a blank sheet, not from retail
  answers.
- **Lesson for us:** one-click drill-down branch → category → product must
  work out of the box with visible breadcrumbs, no authoring step.

### 3. Shopify Analytics (built into Shopify admin)
- **Has:** customisable dashboard of metric cards (total sales, average order
  value, sales by channel), prebuilt reports grouped by category (sales,
  customers, profit margin, inventory, retail…), new vs returning customers,
  cohort/RFM-style customer reports, gross profit by product/variant/POS
  location, exports. Included with every Shopify plan.
- **Lacks / friction:** profit stops at gross profit after entered product
  cost — ad spend, most shipping, payment/app fees and overheads are not in
  it, and products without a recorded cost are missing from profit reports;
  several stores or currencies must be exported and combined by hand;
  reports show up to 1,000 rows on screen; it only sees Shopify's own store
  data, so a physical multi-branch shop not on Shopify gets nothing.
- **Lesson for us:** profit must sit next to sales everywhere (not in one
  report), cost must be part of every transaction line, and multiple
  branches must be first-class, comparable in one screen.

### 4. Metabase
- **Has:** open-source edition free to self-host with unlimited users;
  point-and-click question builder plus SQL; drill-throughs out of the box
  (click a chart/table row to break down by category or time); dashboards,
  alerts and scheduled subscriptions; plain-language AI questions (Metabot)
  in every edition including open source.
- **Lacks / friction:** starts from a database — someone technical must
  connect and model tables first; paid Cloud plans start around
  $100/month and row-level security/SSO need a paid plan; lighter data
  modelling than Power BI/Tableau; generic, so retail measures (basket,
  margin, busy hours) must be built by the user.
- **Lesson for us:** self-hosting, no per-viewer licence and click-to-drill
  are the right model for a small chain; we pre-build the retail questions.

### 5. Looker Studio (Google; renamed back to Data Studio in April 2026)
- **Has:** free with a Google account, nothing to install, strong Google
  connectors (Sheets, GA4, Ads, BigQuery), shareable/embeddable reports,
  drag-and-drop canvas. Pro reported at $9/user/project/month.
- **Lacks / friction:** cloud-only (data passes through Google, no
  self-hosting); one report builder owns the canvas — every new question
  means editing or copying a shared report; blends of sources are fragile;
  large/blended datasets can be slow; non-Google sources often need paid
  third-party connectors.
- **Lesson for us:** free and shareable is the bar, but the data and the
  questions should live with the shop, and anyone should be able to ask a
  new question without editing someone else's report.

## User / market needs that fall out of this

1. **Profit next to sales, everywhere** — the single most repeated gap
   (Shopify especially): rising sales with falling margin is invisible in
   revenue-only reports.
2. **Branch comparison in one view** for chains, without combining exports
   by hand.
3. **Drill-down without authoring** — click branch → category → product.
4. **Period comparison** (this month vs last, any two months) with trend
   percentages on KPI cards.
5. **Busy-time patterns** (day × hour) for staffing — a heatmap is the
   standard visual in Tableau-style retail dashboards.
6. **Customer segments** (new vs repeat, basket size, RFM-style groups).
7. **No per-viewer licence, no formula language, data stays local.**
8. **Export to CSV/Excel** for the file/accountant; saved views so a good
   question is one click next time.
9. **Plain-language questions** (Power BI Q&A, Metabot, Shopify Sidekick all
   point this way) — here: a voice/chat assistant that also *acts*
   (filters, drills, compares, exports after confirmation).
10. **Works with no data file on day one** — built-in realistic sample data,
    optional CSV/Excel upload with smart column mapping for real data.

## What we included, and why

| Need from research | Included in RetailLens |
|---|---|
| Profit everywhere | Sales **and** profit + margin % on every KPI card, table, chart and export; dedicated Profit Analysis view inside Products & Categories and Dashboard alerts for high-sales/low-margin categories |
| Branch comparison | Branch Comparison screen: side-by-side sales/profit/orders/basket, share %, best/worst, month trend per branch |
| Drill-down, no authoring | Sales Explorer pivot (any two dimensions) + click drill branch → category → product with breadcrumbs |
| Period comparison | KPI trend vs previous equal period; Compare any two months side by side |
| Busy hours | Time Patterns screen: month trend, day-of-week, hour curve, day × hour heatmap |
| Segments | Customer Segments: new vs repeat, basket bands, RFM-style Champion/Loyal/At-risk/Occasional groups with profit |
| No licence/formula | Self-hosted single app (Docker), global filters instead of DAX/SQL |
| Export + saved views | CSV/Excel export of the current filtered summary; saved views (screen + filters) in Reports |
| Plain-language assistant | Floating voice/chat assistant on every screen; manual controls always available |
| Day-one data | Built-in sample: 4 branches × 12 months of realistic transactions; optional upload with smart mapping |

## Honest limits versus the competitors

RetailLens is not a general BI platform: no arbitrary data-source
connectors, no drag-and-drop chart authoring, no row-level security or
multi-user accounts, no real-time POS streaming, and profit is gross profit
(sales − product cost) — like Shopify, it does not deduct rent, salaries,
ad spend or payment fees. Those are stated in the README too.

## Sources

- Power BI for SMBs (pricing, features, limitations): https://www.aistackforsmb.com/tools/power-bi
- Best self-service BI for retail chains 2026 (Power BI/Tableau/Looker Studio pricing): https://www.serplark.com/blog/best-self-service-bi-software-retail/
- Microsoft Power BI review 2026 (viewer licensing, DAX): https://saascritique.com/reviews/microsoft-power-bi/
- Tableau in retail & e-commerce (dashboard contents, drill-down): https://mldatahouse.com/blogs/Tableau-retail-industry-8.html
- Tableau drill-down mechanisms vs Power BI: https://techetips.com/can-tableau-drill-into-another-visual-like-power-bi/
- Shopify Analytics reports and limits: https://roasaurus.com/guides/shopify-analytics
- Shopify analytics gaps (profit, cohorts): https://ecomappreviews.com/guides/shopify-analytics
- Shopify Analytics dashboard limits: https://www.greyfielddata.com/blog/shopify-analytics-dashboard
- Metabase vs Looker Studio (vendor comparison): https://www.metabase.com/lp/metabase-vs-looker-studio
- Looker Studio vs Metabase for small teams: https://yieveberlins.com/blogs/looker-studio-vs-metabase-small-teams/
- Data Studio vs Metabase pricing/hosting: https://appbreakup.com/compare/looker-studio-vs-metabase
