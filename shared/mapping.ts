// Smart column mapping for uploaded CSV/Excel retail transaction files.
export const FIELDS=["date","branch","category","product","qty","unit_price","unit_cost","customer_id","hour"] as const;
export type Field=typeof FIELDS[number];
const ALIASES:Record<Field,string[]>={date:["date","orderdate","transactiondate","day","saledate"],
  branch:["branch","store","shop","location","outlet","city"],category:["category","department","group","type"],
  product:["product","item","sku","productname","itemname"],qty:["qty","quantity","units","count"],
  unit_price:["unitprice","price","saleprice","rate","sellingprice"],unit_cost:["unitcost","cost","purchaseprice","buyingprice","cogs"],
  customer_id:["customer","customerid","client","buyer"],hour:["hour","time","hourofday"]};
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
export function suggestMapping(headers:string[]):Record<string,string>{
  const out:Record<string,string>={};
  for(const f of FIELDS){const hit=headers.find(h=>ALIASES[f].includes(norm(h)));
    if(hit)out[f]=hit;}
  return out;
}
