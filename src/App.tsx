import { useCallback, useEffect, useMemo, useState } from "react";
import { api, fmtRs, fmtNum, fileToBase64 } from "./api";
import Assistant from "./Assistant";
import type { Screen } from "../shared/assistant";

interface Filters { from: string; to: string; branch: string; category: string }
const EMPTY: Filters = { from: "", to: "", branch: "", category: "" };
const qs = (f: Filters, extra: Record<string, string> = {}) => {
  const p = new URLSearchParams();
  if (f.from) p.set("from", f.from); if (f.to) p.set("to", f.to);
  if (f.branch) p.set("branch", f.branch); if (f.category) p.set("category", f.category);
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  const s = p.toString(); return s ? `?${s}` : "";
};
const NAV: [Screen, string, string][] = [
  ["dashboard", "Dashboard", "▦"], ["explorer", "Sales Explorer", "⛏"],
  ["branches", "Branch Comparison", "⚖"], ["products", "Products & Categories", "◈"],
  ["time", "Time & Busy Hours", "◷"], ["segments", "Customer Segments", "◎"],
  ["reports", "Reports / Saved Views", "▤"], ["data", "Data / Upload", "⇪"],
];
const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const monthName = (m: string) => new Date(m + "-02T00:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });

function Bars({ rows, value = "sales", color = "#2563eb" }: { rows: any[]; value?: string; color?: string }) {
  const max = Math.max(1, ...rows.map(r => r[value]));
  return <div className="bars">{rows.map((r, i) => (
    <div className="bar-row" key={i}><span className="bar-label">{r.name ?? r.month ?? r.hour}</span>
      <div className="bar-track"><div className="bar-fill" style={{ width: `${(100 * r[value]) / max}%`, background: color }} /></div>
      <span className="bar-val">{fmtRs(r[value])}</span></div>))}</div>;
}
function Trend({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <small className="muted">no previous period</small>;
  return <small className={v >= 0 ? "up" : "down"}>{v >= 0 ? "▲" : "▼"} {Math.abs(v)}% vs previous period</small>;
}
function AggTable({ rows, first = "Name", onPick }: { rows: any[]; first?: string; onPick?: (r: any) => void }) {
  if (!rows.length) return <p className="muted">No data for these filters.</p>;
  return <div className="table-wrap"><table><thead><tr><th>{first}</th><th>Sales</th><th>Profit</th>
    <th>Margin</th><th>Orders</th><th>Units</th><th>Avg basket</th>{onPick && <th></th>}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}><td><strong>{r.name}</strong>{r.category ? <small className="muted"> · {r.category}</small> : null}
      {r.share !== undefined ? <small className="muted"> · {r.share}% share</small> : null}</td>
      <td>{fmtRs(r.sales)}</td><td>{fmtRs(r.profit)}</td>
      <td><span className={r.margin >= 25 ? "pill good" : r.margin >= 15 ? "pill warn" : "pill bad"}>{r.margin}%</span></td>
      <td>{fmtNum(r.orders)}</td><td>{fmtNum(r.units)}</td><td>{fmtRs(r.basket)}</td>
      {onPick && <td><button className="btn small" onClick={() => onPick(r)}>Drill ↓</button></td>}</tr>)}</tbody></table></div>;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [meta, setMeta] = useState<any>(null);
  const [loaded, setLoaded] = useState<any>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dim1, setDim1] = useState("branch"); const [dim2, setDim2] = useState("month");
  const [drillBranch, setDrillBranch] = useState(""); const [drillCat, setDrillCat] = useState("");
  const [monthA, setMonthA] = useState(""); const [monthB, setMonthB] = useState("");
  const [compare, setCompare] = useState<any>(null);
  const [views, setViews] = useState<any[]>([]); const [viewName, setViewName] = useState("");
  const [upload, setUpload] = useState<any>(null); const [mapping, setMapping] = useState<Record<string, string>>({});

  const loadMeta = useCallback(async () => {
    const m = await api<any>("/api/meta"); setMeta(m);
    if (m.months?.length >= 2) { setMonthA(m.months[m.months.length - 2]); setMonthB(m.months[m.months.length - 1]); }
    return m;
  }, []);
  useEffect(() => { loadMeta().catch(e => setError(e.message)); }, [loadMeta]);

  const endpoint = useMemo(() => ({
    dashboard: `/api/overview${qs(filters)}`,
    explorer: `/api/explorer${qs(filters, { dim1, dim2 })}`,
    branches: `/api/branches${qs(filters)}`,
    products: `/api/products${qs(filters)}`,
    time: `/api/time${qs(filters)}`,
    segments: `/api/segments${qs(filters)}`,
    reports: `/api/overview${qs(filters)}`,
    data: `/api/data/summary`,
  }[screen]), [screen, filters, dim1, dim2]);

  const refresh = useCallback(async () => {
    try { setError(""); setLoaded({ endpoint, data: await api(endpoint) }); }
    catch (e: any) { setError(e.message); }
  }, [endpoint]);
  useEffect(() => { refresh(); }, [refresh]);
  const data = loaded?.endpoint === endpoint ? loaded.data : null;
  const loadViews = useCallback(async () => setViews(await api<any[]>("/api/views")), []);
  useEffect(() => { if (screen === "reports") loadViews().catch(() => {}); }, [screen, loadViews]);

  const drillData = useDrill(filters, drillBranch, drillCat, screen === "explorer");

  async function download(format: "csv" | "xlsx") {
    const res = await fetch(`/api/export${qs(filters, { format })}`);
    if (!res.ok) throw new Error("Export failed.");
    const blob = await res.blob(); const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `retail-summary.${format}`; a.click();
    URL.revokeObjectURL(a.href);
    return `Exported the current filtered summary as ${format.toUpperCase()} — check your downloads.`;
  }
  async function saveView(name: string) {
    await api("/api/views", { method: "POST", body: JSON.stringify({ name, screen, filters }) });
    await loadViews(); return `Saved view "${name}" (${NAV.find(n => n[0] === screen)?.[1]} with current filters). Find it in Reports / Saved Views.`;
  }
  const applyFilters = async (f: Filters, msg: string) => { setFilters(f); return msg; };

  const actions = {
    navigate: setScreen,
    filterBranch: (b: string) => applyFilters({ ...filters, branch: b }, `Showing ${b} only, on every screen. Say "clear filters" to see all branches.`),
    filterCategory: (c: string) => applyFilters({ ...filters, category: c }, `Showing ${c} only, on every screen.`),
    filterMonth: (m: string) => {
      const last = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
      return applyFilters({ ...filters, from: `${m}-01`, to: `${m}-${last}` }, `Showing ${monthName(m)} only.`);
    },
    clearFilters: () => applyFilters(EMPTY, "Filters cleared — showing all branches, categories and dates."),
    top: async (what: "branch" | "product" | "category") => {
      if (what === "branch") { const d = await api<any>(`/api/branches${qs(filters)}`); const r = d.rows[0];
        setScreen("branches"); return `${r.name} is the best branch: ${fmtRs(r.sales)} sales and ${fmtRs(r.profit)} profit (${r.margin}% margin, ${r.share}% of sales).`; }
      const d = await api<any>(`/api/products${qs(filters)}`);
      if (what === "product") { const r = d.byProfit[0]; setScreen("products");
        return `${r.name} (${r.category}) gives the most profit: ${fmtRs(r.profit)} profit on ${fmtRs(r.sales)} sales (${r.margin}% margin).`; }
      const r = [...d.categories].sort((a: any, b: any) => b.profit - a.profit)[0]; setScreen("products");
      return `${r.name} is the most profitable category: ${fmtRs(r.profit)} profit on ${fmtRs(r.sales)} sales (${r.margin}% margin).`;
    },
    profit: async () => { const d = await api<any>(`/api/overview${qs(filters)}`);
      return `Total profit is ${fmtRs(d.kpis.profit)} on ${fmtRs(d.kpis.sales)} sales — a ${d.kpis.margin}% margin, ${fmtRs(d.kpis.profitPerOrder)} profit per order.`; },
    sales: async () => { const d = await api<any>(`/api/overview${qs(filters)}`);
      return `Total sales are ${fmtRs(d.kpis.sales)} from ${fmtNum(d.kpis.orders)} orders (average basket ${fmtRs(d.kpis.basket)}), with ${fmtRs(d.kpis.profit)} profit.`; },
    busy: async () => { const d = await api<any>(`/api/time${qs(filters)}`); const p = d.peak;
      const topHour = [...d.byHour].sort((a: any, b: any) => b.orders - a.orders)[0];
      return `The busiest slot is ${DOW[p.dow]} around ${p.hour}:00 (${fmtNum(p.orders)} orders). Overall the peak hour is ${topHour.hour}:00. The heatmap on this screen shows every day and hour.`; },
    compare: async (a: string, b: string) => {
      setMonthA(a); setMonthB(b);
      const d = await api<any>(`/api/compare${qs(filters, { a, b })}`); setCompare(d);
      return `${monthName(b)} vs ${monthName(a)}: sales ${fmtRs(d.b.total.sales)} vs ${fmtRs(d.a.total.sales)} (${d.change.sales >= 0 ? "+" : ""}${d.change.sales}%), profit ${fmtRs(d.b.total.profit)} vs ${fmtRs(d.a.total.profit)} (${d.change.profit >= 0 ? "+" : ""}${d.change.profit}%). Full comparison is on this screen.`; },
    drill: async (b: string) => { setDrillBranch(b); setDrillCat("");
      const d = await api<any>(`/api/drill${qs(filters, { branch: b })}`);
      const top = d.rows[0];
      return `Drilled into ${b}: its biggest category is ${top.name} (${fmtRs(top.sales)} sales, ${fmtRs(top.profit)} profit). Click a category on this screen to go down to products.`; },
    saveView,
    exportData: download,
    loadSample: async () => { const r = await api<any>("/api/sample/load", { method: "POST", body: "{}" });
      await loadMeta(); await refresh();
      return `Sample data reset: ${fmtNum(r.loaded)} transaction lines across 4 branches and 12 months.`; },
    segments: async () => { const d = await api<any>(`/api/segments${qs(filters)}`);
      const champ = d.groups.find((g: any) => g.name === "Champions");
      const rep = d.newVsRepeat[1];
      return `${fmtNum(d.totalCustomers)} customers. Repeat customers bring ${fmtRs(rep.sales)} sales and ${fmtRs(rep.profit)} profit${champ ? `; ${fmtNum(champ.customers)} Champions alone give ${fmtRs(champ.profit)} profit` : ""}.`; },
    slow: async () => { const d = await api<any>(`/api/products${qs(filters)}`);
      return `Slowest movers: ${d.slowMovers.slice(0, 3).map((r: any) => `${r.name} (${fmtNum(r.units)} units)`).join(", ")}. They are listed on this screen.`; },
  };

  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">RL</div>
        <div><strong>RetailLens</strong><small>Multi-Dimensional Retail Analytics</small></div></div>
      <nav>{NAV.map(([s, label, icon]) =>
        <button key={s} className={screen === s ? "nav active" : "nav"} onClick={() => setScreen(s)}>
          <span>{icon}</span>{label}</button>)}</nav>
      <div className="side-note">{meta ? `${fmtNum(meta.lines)} transaction lines · ${fmtNum(meta.orders)} orders · ${meta.branches?.length} branches · ${meta.mn} → ${meta.mx}` : "Loading…"}</div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div><h1>{NAV.find(n => n[0] === screen)?.[1]}</h1>
          <p className="muted">Sales <strong>and profit</strong> by branch, category, product, month, day and hour.</p></div>
      </header>
      <section className="filters card">
        <label>From<input type="date" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} /></label>
        <label>To<input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} /></label>
        <label>Branch<select value={filters.branch} onChange={e => setFilters({ ...filters, branch: e.target.value })}>
          <option value="">All branches</option>{meta?.branches?.map((b: string) => <option key={b}>{b}</option>)}</select></label>
        <label>Category<select value={filters.category} onChange={e => setFilters({ ...filters, category: e.target.value })}>
          <option value="">All categories</option>{meta?.categories?.map((c: string) => <option key={c}>{c}</option>)}</select></label>
        <button className="btn" onClick={() => setFilters(EMPTY)}>Clear filters</button>
        <span className="muted">Filters apply to every screen.</span>
      </section>
      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert ok">{notice}</div>}
      {!data && !error && <p className="muted">Loading…</p>}
      {data && screen === "dashboard" && <Dashboard d={data} go={setScreen} />}
      {data && screen === "explorer" && <Explorer d={data} dim1={dim1} dim2={dim2} setDim1={setDim1} setDim2={setDim2}
        drill={drillData} drillBranch={drillBranch} drillCat={drillCat}
        setDrill={(b: string, c: string) => { setDrillBranch(b); setDrillCat(c); }} />}
      {data && screen === "branches" && <Branches d={data} />}
      {data && screen === "products" && <Products d={data} />}
      {data && screen === "time" && <TimePatterns d={data} />}
      {data && screen === "segments" && <Segments d={data} />}
      {data && screen === "reports" && <Reports d={data} meta={meta} monthA={monthA} monthB={monthB}
        setMonthA={setMonthA} setMonthB={setMonthB} compare={compare}
        runCompare={async () => { try { setCompare(await api(`/api/compare${qs(filters, { a: monthA, b: monthB })}`)); }
          catch (e: any) { setError(e.message); } }}
        views={views} viewName={viewName} setViewName={setViewName}
        saveView={async () => { setNotice(await saveView(viewName.trim() || "My view")); setViewName(""); }}
        applyView={(v: any) => { setFilters({ ...EMPTY, ...JSON.parse(v.filters) }); setScreen(v.screen); }}
        deleteView={async (id: number) => { await api(`/api/views/${id}`, { method: "DELETE" }); loadViews(); }}
        download={async (f: "csv" | "xlsx") => setNotice(await download(f))} />}
      {data && screen === "data" && <DataScreen d={data} upload={upload} setUpload={setUpload}
        mapping={mapping} setMapping={setMapping} setNotice={setNotice} setError={setError}
        reload={async () => { await loadMeta(); await refresh(); }} />}
    </main>
    <Assistant actions={actions} />
  </div>;
}

function useDrill(filters: Filters, branch: string, category: string, active: boolean) {
  const [d, setD] = useState<any>(null);
  useEffect(() => { if (!active) return;
    api(`/api/drill${qs(filters, { branch, category })}`).then(setD).catch(() => setD(null));
  }, [filters, branch, category, active]);
  return d;
}

function Dashboard({ d, go }: { d: any; go: (s: Screen) => void }) {
  const k = d.kpis;
  return <>
    <section className="kpis">
      {[["Total sales", fmtRs(k.sales), d.trends.sales], ["Total profit", fmtRs(k.profit), d.trends.profit],
        ["Orders", fmtNum(k.orders), d.trends.orders], ["Average basket", fmtRs(k.basket), d.trends.basket]]
        .map(([label, val, t]: any) => <div className="card kpi" key={label}><small>{label}</small>
          <strong>{val}</strong><Trend v={t} /></div>)}
      <div className="card kpi"><small>Profit margin</small><strong>{k.margin}%</strong>
        <small className="muted">{fmtRs(k.profitPerOrder)} profit per order</small></div>
      <div className="card kpi"><small>Best branch</small><strong className="small-strong">{d.byBranch[0]?.name || "—"}</strong>
        <small className="muted">{d.byBranch[0] ? `${fmtRs(d.byBranch[0].sales)} sales · ${fmtRs(d.byBranch[0].profit)} profit` : ""}</small></div>
    </section>
    <section className="grid2">
      <div className="card"><h2>Sales & profit by month</h2>
        <Bars rows={d.monthly.map((m: any) => ({ name: monthName(m.month).slice(0, 3) + " " + m.month.slice(2, 4), sales: m.sales }))} />
        <p className="muted">Profit each month: {d.monthly.map((m: any) => `${monthName(m.month).slice(0, 3)} ${fmtRs(m.profit)}`).join(" · ")}</p></div>
      <div className="card"><h2>Alerts & insights</h2>
        <ul className="alerts">{d.alerts.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul>
        <button className="btn" onClick={() => go("branches")}>Compare branches →</button>{" "}
        <button className="btn" onClick={() => go("time")}>Busy hours →</button></div>
    </section>
    <section className="grid2">
      <div className="card"><h2>Profit by branch</h2><Bars rows={d.byBranch} value="profit" color="#059669" /></div>
      <div className="card"><h2>Categories — sales, profit, margin</h2><AggTable rows={d.byCat} first="Category" /></div>
    </section>
  </>;
}

function Explorer({ d, dim1, dim2, setDim1, setDim2, drill, drillBranch, drillCat, setDrill }: any) {
  const dims = ["branch", "category", "product", "month", "day", "payment", "hour"];
  const aVals = [...new Set(d.rows.map((r: any) => r.a))].slice(0, 14);
  const bVals = [...new Set(d.rows.map((r: any) => r.b))].slice(0, 14);
  const cell = (a: string, b: string) => d.rows.find((r: any) => r.a === a && r.b === b);
  return <>
    <section className="card"><h2>Drill-down: branch → category → product</h2>
      <p className="crumbs"><button className="btn small" onClick={() => setDrill("", "")}>All branches</button>
        {drillBranch && <> → <button className="btn small" onClick={() => setDrill(drillBranch, "")}>{drillBranch}</button></>}
        {drillCat && <> → <strong>{drillCat}</strong></>}
        <span className="muted"> Click Drill to go one level deeper. Profit is shown at every level.</span></p>
      {drill && <AggTable rows={drill.rows} first={drill.level[0].toUpperCase() + drill.level.slice(1)}
        onPick={drill.level === "product" ? undefined : (r: any) =>
          drill.level === "branch" ? setDrill(r.name, "") : setDrill(drillBranch, r.name)} />}
    </section>
    <section className="card"><h2>Pivot explorer — any two dimensions</h2>
      <div className="row"><label>Rows<select value={dim1} onChange={e => setDim1(e.target.value)}>
        {dims.map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Columns<select value={dim2} onChange={e => setDim2(e.target.value)}>
          {dims.map(x => <option key={x}>{x}</option>)}</select></label>
        <span className="muted">Each cell: sales (profit). Total {fmtRs(d.total.sales)} sales · {fmtRs(d.total.profit)} profit.</span></div>
      <div className="table-wrap"><table><thead><tr><th>{dim1} \ {dim2}</th>{bVals.map((b: any) => <th key={b}>{b}</th>)}</tr></thead>
        <tbody>{aVals.map((a: any) => <tr key={a}><td><strong>{a}</strong></td>
          {bVals.map((b: any) => { const c = cell(a, b);
            return <td key={b}>{c ? <>{fmtRs(c.sales)}<br /><small className="up">{fmtRs(c.profit)} profit</small></> : "—"}</td>; })}</tr>)}</tbody></table></div>
    </section>
  </>;
}

function Branches({ d }: { d: any }) {
  const months = [...new Set(d.monthly.map((m: any) => m.month))].sort();
  return <>
    <section className="card"><h2>Branches side by side — sales, profit, share</h2>
      <AggTable rows={d.rows} first="Branch" />
      <p className="muted">Best by sales: <strong>{d.rows[0]?.name}</strong>. Most profitable:{" "}
        <strong>{[...d.rows].sort((a: any, b: any) => b.profit - a.profit)[0]?.name}</strong>.
        A branch can sell more but keep less — compare the margin pills.</p></section>
    <section className="grid2">
      <div className="card"><h2>Sales by branch</h2><Bars rows={d.rows} /></div>
      <div className="card"><h2>Profit by branch</h2><Bars rows={[...d.rows].sort((a: any, b: any) => b.profit - a.profit)} value="profit" color="#059669" /></div>
    </section>
    <section className="card"><h2>Monthly sales trend per branch</h2>
      <div className="table-wrap"><table><thead><tr><th>Branch</th>{months.map(m => <th key={m as string}>{monthName(m as string).slice(0, 3)}</th>)}</tr></thead>
        <tbody>{d.rows.map((r: any) => <tr key={r.name}><td><strong>{r.name}</strong></td>
          {months.map(m => { const c = d.monthly.find((x: any) => x.branch === r.name && x.month === m);
            return <td key={m as string}>{c ? fmtRs(c.sales) : "—"}</td>; })}</tr>)}</tbody></table></div></section>
  </>;
}

function Products({ d }: { d: any }) {
  return <>
    <section className="card"><h2>Profit Analysis — categories: sales vs profit</h2>
      <AggTable rows={d.categories} first="Category" />
      <p className="muted">Electronics and Grocery Staples move big sales on thin margins; Personal Care and
        Snacks keep far more of every rupee. That gap is why profit is shown everywhere in this dashboard.</p></section>
    <section className="grid2">
      <div className="card"><h2>Top products by profit</h2><Bars rows={d.byProfit.slice(0, 8)} value="profit" color="#059669" /></div>
      <div className="card"><h2>Top products by sales</h2><Bars rows={d.bySales.slice(0, 8)} /></div>
    </section>
    <section className="card"><h2>All products ranked by profit</h2><AggTable rows={d.byProfit} first="Product" /></section>
    <section className="card"><h2>Slow movers (fewest units)</h2><AggTable rows={d.slowMovers} first="Product" /></section>
  </>;
}

function TimePatterns({ d }: { d: any }) {
  const max = Math.max(1, ...d.heat.map((h: any) => h.orders));
  const hours = Array.from({ length: 18 }, (_, i) => i + 6);
  return <>
    <section className="kpis">
      <div className="card kpi"><small>Busiest slot</small>
        <strong className="small-strong">{d.peak ? `${DOW[d.peak.dow]} ${d.peak.hour}:00` : "—"}</strong>
        <small className="muted">{d.peak ? `${fmtNum(d.peak.orders)} orders · ${fmtRs(d.peak.sales)} sales · ${fmtRs(d.peak.profit)} profit` : ""}</small></div>
      <div className="card kpi"><small>Busiest day</small>
        <strong className="small-strong">{DOW[[...d.byDow].sort((a: any, b: any) => b.orders - a.orders)[0]?.dow]}</strong>
        <small className="muted">Staff up for this day and the evening peak.</small></div>
    </section>
    <section className="card"><h2>Busy-hours heatmap — orders by day × hour</h2>
      <div className="heat"><div className="heat-row heat-head"><span></span>
        {hours.map(h => <span key={h}>{h}</span>)}</div>
        {[1, 2, 3, 4, 5, 6, 0].map(dow => <div className="heat-row" key={dow}>
          <span className="heat-day">{DOW[dow].slice(0, 3)}</span>
          {hours.map(h => { const c = d.heat.find((x: any) => x.dow === dow && x.hour === h);
            const v = c ? c.orders / max : 0;
            return <span key={h} className="heat-cell" title={`${DOW[dow]} ${h}:00 — ${c?.orders || 0} orders, ${fmtRs(c?.sales || 0)} sales, ${fmtRs(c?.profit || 0)} profit`}
              style={{ background: `rgba(37,99,235,${0.06 + v * 0.94})`, color: v > 0.55 ? "#fff" : "#1e3a8a" }}>{c?.orders || ""}</span>; })}
        </div>)}</div>
      <p className="muted">Darker = busier. Hover a cell for sales and profit in that slot.</p></section>
    <section className="grid2">
      <div className="card"><h2>Sales by hour of day</h2>
        <Bars rows={d.byHour.filter((h: any) => h.hour >= 6).map((h: any) => ({ name: `${h.hour}:00`, sales: h.sales }))} /></div>
      <div className="card"><h2>Sales & profit by month</h2>
        <AggTable rows={d.monthly.map((m: any) => ({ ...m, name: monthName(m.month) }))} first="Month" /></div>
    </section>
    <section className="card"><h2>By day of week</h2>
      <AggTable rows={[1, 2, 3, 4, 5, 6, 0].map(i => { const r = d.byDow[i];
        return { name: DOW[i], sales: r.sales, profit: r.profit, orders: r.orders,
          units: 0, margin: r.sales ? +(100 * r.profit / r.sales).toFixed(1) : 0,
          basket: r.orders ? Math.round(r.sales / r.orders) : 0 }; })} first="Day" /></section>
  </>;
}

function Segments({ d }: { d: any }) {
  const seg = (rows: any[], first: string) => <div className="table-wrap"><table>
    <thead><tr><th>{first}</th><th>Customers</th><th>Orders</th><th>Sales</th><th>Profit</th><th>Margin</th><th>Avg spend</th></tr></thead>
    <tbody>{rows.map((r: any, i: number) => <tr key={i}><td><strong>{r.name}</strong></td>
      <td>{fmtNum(r.customers)}</td><td>{fmtNum(r.orders)}</td><td>{fmtRs(r.sales)}</td>
      <td>{fmtRs(r.profit)}</td><td>{r.margin}%</td><td>{fmtRs(r.avgSpend)}</td></tr>)}</tbody></table></div>;
  return <>
    <section className="kpis"><div className="card kpi"><small>Customers tracked</small>
      <strong>{fmtNum(d.totalCustomers)}</strong><small className="muted">in the current filters</small></div>
      <div className="card kpi"><small>Repeat share of profit</small>
        <strong>{d.newVsRepeat[0].profit + d.newVsRepeat[1].profit ? Math.round(100 * d.newVsRepeat[1].profit / (d.newVsRepeat[0].profit + d.newVsRepeat[1].profit)) : 0}%</strong>
        <small className="muted">from customers who bought 2+ times</small></div></section>
    <section className="card"><h2>New vs repeat customers</h2>{seg(d.newVsRepeat, "Segment")}</section>
    <section className="card"><h2>RFM-style segments (recency · frequency · spend)</h2>{seg(d.groups, "Segment")}
      <p className="muted">Champions buy often and recently; At risk bought before but not for 120+ days —
        a win-back offer list. Profit is shown per segment, not just sales.</p></section>
    <section className="card"><h2>Basket-size bands</h2>{seg(d.basketBands, "Average basket")}</section>
    <section className="card"><h2>Top customers by profit</h2>
      <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Orders</th><th>Sales</th><th>Profit</th><th>Margin</th><th>First</th><th>Last</th></tr></thead>
        <tbody>{d.topCustomers.map((c: any) => <tr key={c.customer_id}><td><strong>{c.customer_id}</strong></td>
          <td>{c.orders}</td><td>{fmtRs(c.sales)}</td><td>{fmtRs(c.profit)}</td><td>{c.margin}%</td>
          <td>{c.first}</td><td>{c.last}</td></tr>)}</tbody></table></div></section>
  </>;
}

function Reports(p: any) {
  const c = p.compare;
  return <>
    <section className="card"><h2>Compare any two months</h2>
      <div className="row"><label>Month A<select value={p.monthA} onChange={e => p.setMonthA(e.target.value)}>
        {p.meta?.months?.map((m: string) => <option key={m} value={m}>{monthName(m)}</option>)}</select></label>
        <label>Month B<select value={p.monthB} onChange={e => p.setMonthB(e.target.value)}>
          {p.meta?.months?.map((m: string) => <option key={m} value={m}>{monthName(m)}</option>)}</select></label>
        <button className="btn primary" onClick={p.runCompare}>Compare</button></div>
      {c && <><div className="table-wrap"><table><thead><tr><th>Measure</th><th>{monthName(c.a.month)}</th>
        <th>{monthName(c.b.month)}</th><th>Change</th></tr></thead><tbody>
        {[["Sales", c.a.total.sales, c.b.total.sales, c.change.sales, fmtRs],
          ["Profit", c.a.total.profit, c.b.total.profit, c.change.profit, fmtRs],
          ["Orders", c.a.total.orders, c.b.total.orders, c.change.orders, fmtNum],
          ["Average basket", c.a.total.basket, c.b.total.basket, c.change.basket, fmtRs]]
          .map(([label, a, b, ch, fmt]: any) => <tr key={label}><td><strong>{label}</strong></td>
            <td>{fmt(a)}</td><td>{fmt(b)}</td>
            <td className={ch >= 0 ? "up" : "down"}>{ch >= 0 ? "▲" : "▼"} {Math.abs(ch ?? 0)}%</td></tr>)}
        <tr><td><strong>Margin</strong></td><td>{c.a.total.margin}%</td><td>{c.b.total.margin}%</td>
          <td>{(c.b.total.margin - c.a.total.margin).toFixed(1)} pts</td></tr>
        </tbody></table></div>
        <div className="grid2"><div><h3>{monthName(c.a.month)} by branch</h3><AggTable rows={c.a.byBranch} first="Branch" /></div>
          <div><h3>{monthName(c.b.month)} by branch</h3><AggTable rows={c.b.byBranch} first="Branch" /></div></div></>}
    </section>
    <section className="card"><h2>Saved views</h2>
      <div className="row"><input placeholder="View name, e.g. March Beverages check" value={p.viewName}
        onChange={e => p.setViewName(e.target.value)} />
        <button className="btn primary" onClick={p.saveView}>Save current screen + filters</button></div>
      {p.views.length ? <ul className="views">{p.views.map((v: any) => <li key={v.id}>
        <strong>{v.name}</strong> <span className="muted">({v.screen})</span>
        <button className="btn small" onClick={() => p.applyView(v)}>Open</button>
        <button className="btn small danger" onClick={() => p.deleteView(v.id)}>Delete</button></li>)}</ul>
        : <p className="muted">No saved views yet. Set filters, name the view, save — or ask the assistant: "Save view as March check".</p>}
    </section>
    <section className="card"><h2>Export report</h2>
      <p className="muted">Month × branch × category × product summary with sales, profit and margin,
        for the current filters — ready for the internship file or an accountant.</p>
      <button className="btn primary" onClick={() => p.download("csv")}>Export CSV</button>{" "}
      <button className="btn" onClick={() => p.download("xlsx")}>Export Excel</button></section>
  </>;
}

function DataScreen(p: any) {
  const d = p.d;
  async function onFile(file: File) {
    try { p.setError("");
      const r = await api<any>("/api/upload/preview", { method: "POST",
        body: JSON.stringify({ filename: file.name, contentBase64: await fileToBase64(file) }) });
      p.setUpload(r); p.setMapping(r.mapping);
      p.setNotice(`Read ${fmtNum(r.rowCount)} rows from ${file.name}. Check the column mapping, then import.`);
    } catch (e: any) { p.setError(e.message); }
  }
  async function confirmImport() {
    try { const r = await api<any>("/api/upload/confirm", { method: "POST",
        body: JSON.stringify({ filename: p.upload.filename, rows: p.upload.rows, mapping: p.mapping }) });
      p.setNotice(`Imported ${fmtNum(r.imported)} rows (${r.skipped} skipped as invalid). Every screen now includes them.`);
      p.setUpload(null); await p.reload();
    } catch (e: any) { p.setError(e.message); }
  }
  const fields = ["date", "branch", "category", "product", "qty", "unit_price", "unit_cost", "customer_id", "hour"];
  return <>
    <section className="card"><h2>Built-in sample data (main)</h2>
      <p>{fmtNum(d.lines)} transaction lines · {fmtNum(d.orders)} orders · {fmtNum(d.customers)} customers ·{" "}
        {d.branches?.length} branches · {d.mn} → {d.mx}. No file needed — the dashboard is fully working
        on realistic 12-month sample data with seasonality, weekend peaks and evening rush hours.</p>
      <p className="muted">Sources: {d.bySource?.map((s: any) => `${s.source} ${fmtNum(s.lines)} lines`).join(" · ")}</p>
      <button className="btn" onClick={async () => {
        if (!confirm("Reset the sample data to the built-in 12 months? Uploaded rows are kept.")) return;
        const r = await api<any>("/api/sample/load", { method: "POST", body: "{}" });
        p.setNotice(`Sample reset: ${fmtNum(r.loaded)} lines.`); await p.reload(); }}>Reset sample data</button>
    </section>
    <section className="card"><h2>Upload your own sales (optional)</h2>
      <p className="muted">CSV, Excel or JSON transaction rows. Columns are matched automatically
        (date, branch/store, category, product, qty, price, cost…) — check the mapping before importing.
        If cost is missing, profit assumes cost = 75% of price.</p>
      <input type="file" accept=".csv,.xlsx,.xls,.json" aria-label="Upload sales file"
        onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
      {p.upload && <><h3>Column mapping for {p.upload.filename}</h3>
        <div className="mapping">{fields.map(f => <label key={f}>{f}
          <select value={p.mapping[f] || ""} onChange={e => p.setMapping({ ...p.mapping, [f]: e.target.value })}>
            <option value="">— not mapped —</option>
            {p.upload.headers.map((h: string) => <option key={h}>{h}</option>)}</select></label>)}</div>
        <button className="btn primary" onClick={confirmImport}>Import {fmtNum(p.upload.rowCount)} rows</button></>}
      {d.uploads?.length > 0 && <><h3>Upload history</h3><ul>{d.uploads.map((u: any) =>
        <li key={u.id}>{u.filename} — {fmtNum(u.rows)} rows</li>)}</ul></>}
    </section>
  </>;
}
