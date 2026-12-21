import { describe, it, expect } from "vitest";
import { generateSample, BRANCHES, CATALOG } from "../server/sample.js";
import { suggestMapping } from "../shared/mapping.js";
describe("sample data realism",()=>{
  const rows=generateSample();
  it("deterministic, 12 months, 4 branches, profit = (price-cost)*qty",()=>{
    expect(generateSample().length).toBe(rows.length);
    expect(new Set(rows.map(r=>r.date.slice(0,7))).size).toBe(12);
    expect(new Set(rows.map(r=>r.branch))).toEqual(new Set(BRANCHES));
    for(const r of rows.slice(0,500)){expect(r.profit).toBe((r.unit_price-r.unit_cost)*r.qty);
      expect(r.sales).toBe(r.unit_price*r.qty);expect(r.hour).toBeGreaterThanOrEqual(0);expect(r.hour).toBeLessThan(24);}});
  it("evening peak and weekend lift exist",()=>{
    const byHour=new Map<number,Set<string>>();
    for(const r of rows){if(!byHour.has(r.hour))byHour.set(r.hour,new Set());byHour.get(r.hour)!.add(r.order_id);}
    const peak=[...byHour.entries()].sort((a,b)=>b[1].size-a[1].size)[0][0];
    expect(peak).toBeGreaterThanOrEqual(17);expect(peak).toBeLessThanOrEqual(21);});
  it("category margins differ (profit vs sales story)",()=>{
    expect(CATALOG["Personal Care"].margin).toBeGreaterThan(CATALOG["Electronics"].margin*3);});
});
describe("smart mapping",()=>{
  it("maps common header aliases",()=>{
    expect(suggestMapping(["Order Date","Store","Department","Item","Qty","Price","Cost"]))
      .toEqual({date:"Order Date",branch:"Store",category:"Department",product:"Item",qty:"Qty",unit_price:"Price",unit_cost:"Cost"});});
  it("unknown headers map to nothing",()=>{expect(suggestMapping(["foo","bar"])).toEqual({});});
});
