import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { openDb } from "../server/db.js";
import { createApp } from "../server/app.js";
import { seed } from "../server/service.js";
const db=openDb(":memory:");seed(db);const app=createApp(db);
describe("retail analytics API",()=>{
  it("health + meta: 4 branches, 12 months",async()=>{
    expect((await request(app).get("/api/health")).body.ok).toBe(true);
    const m=(await request(app).get("/api/meta")).body;
    expect(m.branches).toHaveLength(4);expect(m.months).toHaveLength(12);
    expect(m.lines).toBeGreaterThan(20000);expect(m.orders).toBeGreaterThan(10000);});
  it("overview KPIs: profit < sales, margin sane, trends present",async()=>{
    const d=(await request(app).get("/api/overview?from=2026-03-01&to=2026-03-31")).body;
    expect(d.kpis.sales).toBeGreaterThan(0);expect(d.kpis.profit).toBeLessThan(d.kpis.sales);
    expect(d.kpis.margin).toBeGreaterThan(5);expect(d.kpis.margin).toBeLessThan(45);
    expect(d.trends.sales).not.toBeNull();expect(d.byBranch).toHaveLength(4);
    expect(d.alerts.length).toBeGreaterThan(0);});
  it("global filters actually filter",async()=>{
    const all=(await request(app).get("/api/overview")).body;
    const one=(await request(app).get("/api/overview?branch="+encodeURIComponent("Lahore Gulberg"))).body;
    expect(one.kpis.sales).toBeLessThan(all.kpis.sales);expect(one.byBranch).toHaveLength(1);
    const cat=(await request(app).get("/api/overview?category=Beverages")).body;
    expect(cat.byCat).toHaveLength(1);expect(cat.byCat[0].name).toBe("Beverages");});
  it("explorer pivot + drill-down levels",async()=>{
    const e=(await request(app).get("/api/explorer?dim1=branch&dim2=month")).body;
    expect(e.rows.length).toBe(48);
    const d1=(await request(app).get("/api/drill")).body;expect(d1.level).toBe("branch");
    const d2=(await request(app).get("/api/drill?branch="+encodeURIComponent("Karachi Clifton"))).body;
    expect(d2.level).toBe("category");expect(d2.rows.length).toBe(7);
    const d3=(await request(app).get("/api/drill?branch="+encodeURIComponent("Karachi Clifton")+"&category=Beverages")).body;
    expect(d3.level).toBe("product");expect(d3.rows.length).toBe(4);});
  it("branches share sums to ~100, products profit ranking, slow movers",async()=>{
    const b=(await request(app).get("/api/branches")).body;
    expect(Math.abs(b.rows.reduce((a:any,r:any)=>a+r.share,0)-100)).toBeLessThan(0.5);
    const p=(await request(app).get("/api/products")).body;
    expect(p.byProfit[0].profit).toBeGreaterThanOrEqual(p.byProfit[1].profit);
    expect(p.slowMovers[0].units).toBeLessThanOrEqual(p.slowMovers[7].units);
    const elec=p.categories.find((c:any)=>c.name==="Electronics");
    const care=p.categories.find((c:any)=>c.name==="Personal Care");
    expect(care.margin).toBeGreaterThan(elec.margin);});
  it("time patterns: heatmap peak is evening",async()=>{
    const t=(await request(app).get("/api/time")).body;
    expect(t.heat.length).toBeGreaterThan(100);expect(t.peak.hour).toBeGreaterThanOrEqual(17);
    expect(t.peak.hour).toBeLessThanOrEqual(21);expect(t.monthly).toHaveLength(12);});
  it("segments cover all customers",async()=>{
    const s=(await request(app).get("/api/segments")).body;
    expect(s.groups.reduce((a:any,g:any)=>a+g.customers,0)).toBe(s.totalCustomers);
    expect(s.newVsRepeat[1].customers).toBeGreaterThan(s.newVsRepeat[0].customers);});
  it("compare two months",async()=>{
    const c=(await request(app).get("/api/compare?a=2026-02&b=2026-03")).body;
    expect(c.b.total.sales).toBeGreaterThan(c.a.total.sales); // Ramadan/Eid spike in sample
    expect(c.change.sales).toBeGreaterThan(0);});
  it("export CSV and Excel contain profit + margin",async()=>{
    const csv=await request(app).get("/api/export?format=csv");
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.text).toContain("Profit (Rs)");expect(csv.text).toContain("Margin %");
    const x=await request(app).get("/api/export?format=xlsx").buffer(true)
      .parse((res,cb)=>{const c:any[]=[];res.on("data",(d:any)=>c.push(d));res.on("end",()=>cb(null,Buffer.concat(c)));});
    expect(x.body.slice(0,2).toString()).toBe("PK");});
  it("saved views CRUD",async()=>{
    const v=await request(app).post("/api/views").send({name:"March check",screen:"dashboard",filters:{branch:"Lahore Gulberg"}});
    expect(v.body.id).toBeGreaterThan(0);
    const list=(await request(app).get("/api/views")).body;expect(list).toHaveLength(1);
    await request(app).delete(`/api/views/${v.body.id}`);
    expect((await request(app).get("/api/views")).body).toHaveLength(0);});
  it("upload preview smart-maps and confirm imports, skipping bad rows",async()=>{
    const csv="Order Date,Store,Department,Item,Quantity,Selling Price,Cost,Customer\n"+
      "2026-06-15,Test Branch,Beverages,Cola 1.5L,2,180,122,C1\n"+
      "not-a-date,Test Branch,Beverages,Cola 1.5L,1,180,122,C2\n"+
      "2026-06-16,Test Branch,Snacks,Chips,1,-50,10,C3\n";
    const prev=await request(app).post("/api/upload/preview").send({filename:"sales.csv",
      contentBase64:Buffer.from(csv).toString("base64")});
    expect(prev.body.mapping).toMatchObject({date:"Order Date",branch:"Store",unit_price:"Selling Price"});
    const conf=await request(app).post("/api/upload/confirm").send({filename:"sales.csv",
      rows:prev.body.rows,mapping:prev.body.mapping});
    expect(conf.body).toEqual({imported:1,skipped:2});});
  it("hostile inputs are rejected safely",async()=>{
    expect((await request(app).get("/api/overview?from=2026-13-99x")).status).toBe(400);
    expect((await request(app).get("/api/overview?from=2026-05-01&to=2026-04-01")).status).toBe(400);
    expect((await request(app).get("/api/explorer?dim1=branch;DROP%20TABLE&dim2=month")).status).toBe(400);
    expect((await request(app).get("/api/explorer?dim1=branch&dim2=branch")).status).toBe(400);
    expect((await request(app).get("/api/compare?a=March&b=2026-03")).status).toBe(400);
    const inj=await request(app).get("/api/overview?branch="+encodeURIComponent("' OR 1=1 --"));
    expect(inj.body.kpis.sales).toBe(0);
    expect((await request(app).post("/api/views").send({name:"",screen:"x",filters:{}})).status).toBe(400);
    expect((await request(app).post("/api/upload/preview").send({filename:"evil.exe",contentBase64:"aGk="})).status).toBe(400);
    expect((await request(app).get("/api/meta")).body.lines).toBeGreaterThan(20000);});
});
