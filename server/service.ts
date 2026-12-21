import type { DB } from "./db.js";import { generateSample } from "./sample.js";
import * as XLSX from "xlsx";import { suggestMapping } from "../shared/mapping.js";
export interface Filters{from?:string;to?:string;branch?:string;category?:string}
const DATE=/^\d{4}-\d{2}-\d{2}$/;
export function validateFilters(f:Filters):Filters{
  for(const k of["from","to"]as const)if(f[k]&&!DATE.test(f[k]!))throw new Error(`Invalid ${k} date. Use YYYY-MM-DD.`);
  if(f.from&&f.to&&f.from>f.to)throw new Error("Start date must be before end date.");
  for(const k of["branch","category"]as const)if(f[k]&&f[k]!.length>80)throw new Error(`${k} filter too long.`);
  return f;
}
function where(f:Filters,alias=""){const c:string[]=[],p:any[]=[];
  if(f.from){c.push(`${alias}date>=?`);p.push(f.from);}if(f.to){c.push(`${alias}date<=?`);p.push(f.to);}
  if(f.branch){c.push(`${alias}branch=?`);p.push(f.branch);}
  if(f.category){c.push(`${alias}category=?`);p.push(f.category);}
  return{sql:c.length?`WHERE ${c.join(" AND ")}`:"",p};}
const AGG=`COALESCE(SUM(sales),0) sales,COALESCE(SUM(profit),0) profit,COUNT(DISTINCT order_id) orders,
  COALESCE(SUM(qty),0) units,COUNT(*) lines`;
const finish=(r:any)=>({...r,margin:r.sales?+(100*r.profit/r.sales).toFixed(1):0,
  basket:r.orders?Math.round(r.sales/r.orders):0,profitPerOrder:r.orders?Math.round(r.profit/r.orders):0});
export function seed(db:DB,force=false){
  const n=(db.prepare("SELECT COUNT(*) c FROM transactions").get() as any).c;
  if(n&&!force)return{loaded:0,total:n,note:"Sample data already loaded."};
  const rows=generateSample();const ins=db.prepare(`INSERT INTO transactions
    (order_id,date,hour,branch,category,product,qty,unit_price,unit_cost,sales,profit,customer_id,payment,source)
    VALUES(@order_id,@date,@hour,@branch,@category,@product,@qty,@unit_price,@unit_cost,@sales,@profit,@customer_id,@payment,@source)`);
  db.transaction(()=>{if(force)db.prepare("DELETE FROM transactions WHERE source='sample'").run();
    for(const r of rows)ins.run(r);})();
  return{loaded:rows.length,total:(db.prepare("SELECT COUNT(*) c FROM transactions").get() as any).c};
}
export function meta(db:DB){
  const r=db.prepare("SELECT MIN(date) mn,MAX(date) mx,COUNT(*) lines,COUNT(DISTINCT order_id) orders,COUNT(DISTINCT customer_id) customers FROM transactions").get() as any;
  return{...r,branches:(db.prepare("SELECT DISTINCT branch FROM transactions ORDER BY branch").all() as any[]).map(x=>x.branch),
    categories:(db.prepare("SELECT DISTINCT category FROM transactions ORDER BY category").all() as any[]).map(x=>x.category),
    months:(db.prepare("SELECT DISTINCT substr(date,1,7) m FROM transactions ORDER BY m").all() as any[]).map(x=>x.m)};
}
function agg(db:DB,f:Filters){const w=where(f);
  return finish(db.prepare(`SELECT ${AGG} FROM transactions ${w.sql}`).get(...w.p));}
function prevFilters(db:DB,f:Filters):Filters|null{
  const m=meta(db);const from=f.from||m.mn,to=f.to||m.mx;if(!from||!to)return null;
  const ms=864e5,days=Math.round((Date.parse(to)-Date.parse(from))/ms)+1;
  const pTo=new Date(Date.parse(from)-ms),pFrom=new Date(Date.parse(from)-days*ms);
  if(pTo.toISOString().slice(0,10)<(m.mn||""))return null;
  return{...f,from:pFrom.toISOString().slice(0,10),to:pTo.toISOString().slice(0,10)};}
const trend=(cur:number,prev?:number)=>prev?+((100*(cur-prev))/prev).toFixed(1):null;
export function overview(db:DB,f:Filters){
  const cur=agg(db,f),pf=prevFilters(db,f),prev=pf?agg(db,pf):null;
  const w=where(f);
  const monthly=(db.prepare(`SELECT substr(date,1,7) month,${AGG} FROM transactions ${w.sql} GROUP BY month ORDER BY month`).all(...w.p)as any[]).map(finish);
  const byBranch=(db.prepare(`SELECT branch name,${AGG} FROM transactions ${w.sql} GROUP BY branch ORDER BY sales DESC`).all(...w.p)as any[]).map(finish);
  const byCat=(db.prepare(`SELECT category name,${AGG} FROM transactions ${w.sql} GROUP BY category ORDER BY sales DESC`).all(...w.p)as any[]).map(finish);
  const alerts:string[]=[];
  const lowMargin=[...byCat].sort((a,b)=>a.margin-b.margin)[0];
  if(lowMargin)alerts.push(`${lowMargin.name} earns only ${lowMargin.margin}% margin — high sales, thin profit. Push higher-margin lines or review pricing.`);
  if(monthly.length>=2){const a=monthly[monthly.length-2],b=monthly[monthly.length-1];
    if(b.sales<a.sales)alerts.push(`Latest month sales fell ${Math.abs(trend(b.sales,a.sales)!)}% vs the month before — check Branch Comparison.`);
    else alerts.push(`Latest month sales grew ${trend(b.sales,a.sales)}% vs the month before.`);}
  const bestProfit=[...byBranch].sort((a,b)=>b.profit-a.profit)[0];
  if(bestProfit)alerts.push(`${bestProfit.name} is the most profitable branch (Rs ${bestProfit.profit.toLocaleString()}).`);
  return{kpis:cur,prev,trends:{sales:trend(cur.sales,prev?.sales),profit:trend(cur.profit,prev?.profit),
    orders:trend(cur.orders,prev?.orders),basket:trend(cur.basket,prev?.basket)},
    monthly,byBranch,byCat,alerts};
}
const DIMS:Record<string,string>={branch:"branch",category:"category",product:"product",
  month:"substr(date,1,7)",day:"date",payment:"payment",hour:"CAST(hour AS TEXT)"};
export function explorer(db:DB,f:Filters,dim1:string,dim2:string){
  if(!DIMS[dim1]||!DIMS[dim2])throw new Error("Choose valid dimensions: branch, category, product, month, day, payment, hour.");
  if(dim1===dim2)throw new Error("Pick two different dimensions.");
  const w=where(f);
  const rows=(db.prepare(`SELECT ${DIMS[dim1]} a,${DIMS[dim2]} b,${AGG} FROM transactions ${w.sql}
    GROUP BY a,b ORDER BY sales DESC LIMIT 400`).all(...w.p)as any[]).map(finish);
  return{dim1,dim2,rows,total:agg(db,f)};
}
export function drill(db:DB,f:Filters,branch?:string,category?:string){
  const ff={...f,...(branch?{branch}:{}),...(category?{category}:{})};const w=where(ff);
  const level=!branch?"branch":!category?"category":"product";
  const rows=(db.prepare(`SELECT ${level} name,${AGG} FROM transactions ${w.sql} GROUP BY ${level} ORDER BY sales DESC`).all(...w.p)as any[]).map(finish);
  return{level,branch:branch||null,category:category||null,rows,total:agg(db,ff)};
}
export function branches(db:DB,f:Filters){
  const w=where({...f,branch:undefined});
  const rows=(db.prepare(`SELECT branch name,${AGG},COUNT(DISTINCT customer_id) customers FROM transactions ${w.sql} GROUP BY branch ORDER BY sales DESC`).all(...w.p)as any[]).map(finish);
  const tot=rows.reduce((a,r)=>a+r.sales,0);
  const monthly=(db.prepare(`SELECT branch,substr(date,1,7) month,SUM(sales) sales,SUM(profit) profit FROM transactions ${w.sql} GROUP BY branch,month ORDER BY month`).all(...w.p)as any[]);
  return{rows:rows.map(r=>({...r,share:tot?+(100*r.sales/tot).toFixed(1):0})),monthly};
}
export function products(db:DB,f:Filters){
  const w=where(f);
  const rows=(db.prepare(`SELECT product name,category,${AGG} FROM transactions ${w.sql} GROUP BY product,category ORDER BY profit DESC`).all(...w.p)as any[]).map(finish);
  const cats=(db.prepare(`SELECT category name,${AGG} FROM transactions ${w.sql} GROUP BY category ORDER BY sales DESC`).all(...w.p)as any[]).map(finish);
  return{byProfit:rows,bySales:[...rows].sort((a,b)=>b.sales-a.sales),
    slowMovers:[...rows].sort((a,b)=>a.units-b.units).slice(0,8),categories:cats};
}
export function timePatterns(db:DB,f:Filters){
  const w=where(f);
  const monthly=(db.prepare(`SELECT substr(date,1,7) month,${AGG} FROM transactions ${w.sql} GROUP BY month ORDER BY month`).all(...w.p)as any[]).map(finish);
  const byHour=(db.prepare(`SELECT hour,${AGG} FROM transactions ${w.sql} GROUP BY hour ORDER BY hour`).all(...w.p)as any[]).map(finish);
  const heat=(db.prepare(`SELECT CAST(strftime('%w',date) AS INTEGER) dow,hour,COUNT(DISTINCT order_id) orders,SUM(sales) sales,SUM(profit) profit
    FROM transactions ${w.sql} GROUP BY dow,hour`).all(...w.p)as any[]);
  const byDow=[0,1,2,3,4,5,6].map(d=>{const hs=heat.filter(h=>h.dow===d);
    return{dow:d,orders:hs.reduce((a,h)=>a+h.orders,0),sales:hs.reduce((a,h)=>a+h.sales,0),profit:hs.reduce((a,h)=>a+h.profit,0)};});
  const peak=[...heat].sort((a,b)=>b.orders-a.orders)[0]||null;
  return{monthly,byHour,heat,byDow,peak};
}
export function segments(db:DB,f:Filters){
  const w=where(f);
  const cust=db.prepare(`SELECT customer_id,COUNT(DISTINCT order_id) orders,SUM(sales) sales,SUM(profit) profit,
    MIN(date) first,MAX(date) last FROM transactions ${w.sql} GROUP BY customer_id`).all(...w.p)as any[];
  const maxDate=(db.prepare("SELECT MAX(date) m FROM transactions").get()as any).m||"2026-06-30";
  const groups:Record<string,any>={};const basketBands:Record<string,any>={};
  for(const c of cust){
    const recency=Math.round((Date.parse(maxDate)-Date.parse(c.last))/864e5);
    const g=c.orders>=12&&recency<=60?"Champions":c.orders>=6?"Loyal":c.orders===1?"One-time":recency>120?"At risk":"Occasional";
    const t=groups[g]??={name:g,customers:0,orders:0,sales:0,profit:0};
    t.customers++;t.orders+=c.orders;t.sales+=c.sales;t.profit+=c.profit;
    const avg=c.sales/c.orders,band=avg<500?"Under Rs 500":avg<1500?"Rs 500–1,500":avg<3000?"Rs 1,500–3,000":"Over Rs 3,000";
    const b=basketBands[band]??={name:band,customers:0,orders:0,sales:0,profit:0};
    b.customers++;b.orders+=c.orders;b.sales+=c.sales;b.profit+=c.profit;
  }
  const newVsRepeat=[{name:"New (1 order)",...cust.filter(c=>c.orders===1).reduce((a,c)=>({customers:a.customers+1,orders:a.orders+c.orders,sales:a.sales+c.sales,profit:a.profit+c.profit}),{customers:0,orders:0,sales:0,profit:0})},
    {name:"Repeat (2+ orders)",...cust.filter(c=>c.orders>1).reduce((a,c)=>({customers:a.customers+1,orders:a.orders+c.orders,sales:a.sales+c.sales,profit:a.profit+c.profit}),{customers:0,orders:0,sales:0,profit:0})}];
  const fin=(r:any)=>({...r,margin:r.sales?+(100*r.profit/r.sales).toFixed(1):0,
    avgSpend:r.customers?Math.round(r.sales/r.customers):0});
  return{totalCustomers:cust.length,groups:Object.values(groups).map(fin).sort((a,b)=>b.sales-a.sales),
    basketBands:Object.values(basketBands).map(fin),newVsRepeat:newVsRepeat.map(fin),
    topCustomers:cust.sort((a,b)=>b.profit-a.profit).slice(0,10).map(c=>({...c,margin:+(100*c.profit/c.sales).toFixed(1)}))};
}
export function compareMonths(db:DB,a:string,b:string,f:Filters){
  if(!/^\d{4}-\d{2}$/.test(a)||!/^\d{4}-\d{2}$/.test(b))throw new Error("Months must look like 2026-03.");
  const one=(m:string)=>{const w=where({...f,from:`${m}-01`,to:`${m}-31`});
    const total=finish(db.prepare(`SELECT ${AGG} FROM transactions ${w.sql}`).get(...w.p));
    const byBranch=(db.prepare(`SELECT branch name,${AGG} FROM transactions ${w.sql} GROUP BY branch ORDER BY sales DESC`).all(...w.p)as any[]).map(finish);
    const byCat=(db.prepare(`SELECT category name,${AGG} FROM transactions ${w.sql} GROUP BY category ORDER BY sales DESC`).all(...w.p)as any[]).map(finish);
    return{month:m,total,byBranch,byCat};};
  const A=one(a),B=one(b);
  return{a:A,b:B,change:{sales:trend(B.total.sales,A.total.sales),profit:trend(B.total.profit,A.total.profit),
    orders:trend(B.total.orders,A.total.orders),basket:trend(B.total.basket,A.total.basket)}};
}
export function exportRows(db:DB,f:Filters){
  const w=where(f);
  return db.prepare(`SELECT substr(date,1,7) Month,branch Branch,category Category,product Product,
    COUNT(DISTINCT order_id) Orders,SUM(qty) Units,ROUND(SUM(sales)) "Sales (Rs)",ROUND(SUM(profit)) "Profit (Rs)",
    ROUND(100.0*SUM(profit)/NULLIF(SUM(sales),0),1) "Margin %" FROM transactions ${w.sql}
    GROUP BY Month,Branch,Category,Product ORDER BY Month,Branch,"Sales (Rs)" DESC`).all(...w.p)as any[];
}
export function uploadPreview(filename:string,buf:Buffer){
  let rows:any[]=[];
  if(/\.json$/i.test(filename)){const j=JSON.parse(buf.toString("utf8"));rows=Array.isArray(j)?j:j.rows||[];}
  else{const wb=XLSX.read(buf,{type:"buffer",cellDates:true});const ws=wb.Sheets[wb.SheetNames[0]];
    rows=XLSX.utils.sheet_to_json(ws,{defval:""});}
  if(!rows.length)throw new Error("No rows found in that file.");
  if(rows.length>20000)throw new Error("Too many rows. Maximum 20,000 per upload.");
  const headers=Object.keys(rows[0]);
  return{filename,headers,rowCount:rows.length,preview:rows.slice(0,5),
    mapping:suggestMapping(headers),rows:rows.slice(0,5000)};
}
export function confirmUpload(db:DB,filename:string,rows:any[],mapping:Record<string,string>){
  for(const req of["date","branch","category","product","unit_price"])
    if(!mapping[req])throw new Error(`Map the "${req}" column before importing.`);
  const ins=db.prepare(`INSERT INTO transactions(order_id,date,hour,branch,category,product,qty,unit_price,unit_cost,sales,profit,customer_id,payment,source)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'upload')`);
  let ok=0,skipped=0;
  db.transaction(()=>{rows.forEach((r,i)=>{
    const g=(k:string)=>mapping[k]?r[mapping[k]]:undefined;
    const rawDate=g("date");let date="";
    if(rawDate instanceof Date)date=rawDate.toISOString().slice(0,10);
    else{const s=String(rawDate||"").slice(0,10);if(DATE.test(s))date=s;
      else{const d=new Date(String(rawDate));if(!isNaN(+d))date=d.toISOString().slice(0,10);}}
    const price=Number(g("unit_price")),qty=Math.max(1,Math.round(Number(g("qty"))||1));
    const cost=mapping.unit_cost?Number(g("unit_cost")):Math.round(price*0.75);
    const branch=String(g("branch")||"").trim().slice(0,60),cat=String(g("category")||"").trim().slice(0,60),
      prod=String(g("product")||"").trim().slice(0,80);
    if(!date||!branch||!cat||!prod||!(price>0)||!(cost>=0)){skipped++;return;}
    const hour=Math.min(23,Math.max(0,Math.round(Number(g("hour"))||12)));
    ins.run(`UP-${Date.now()}-${i}`,date,hour,branch,cat,prod,qty,price,cost,price*qty,(price-cost)*qty,
      String(g("customer_id")||`UP-CUST-${i}`).slice(0,40),"Upload");ok++;
  });})();
  if(!ok)throw new Error("No valid rows could be imported. Check the date and price columns.");
  db.prepare("INSERT INTO uploads(filename,rows,created_at) VALUES(?,?,?)").run(filename.slice(0,120),ok,new Date().toISOString());
  return{imported:ok,skipped};
}
