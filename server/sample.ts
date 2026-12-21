// Deterministic realistic sample: 4 branches x 12 months (Jul 2025-Jun 2026).
// Category margins differ on purpose so "more sales, less profit" is visible.
export const BRANCHES=["Karachi Clifton","Lahore Gulberg","Islamabad F-7","Faisalabad D-Ground"];
export const CATALOG:Record<string,{margin:number;items:[string,number][]}>={
  "Beverages":{margin:.32,items:[["Cola 1.5L",180],["Mineral Water 1.5L",90],["Orange Juice 1L",320],["Energy Drink 250ml",250]]},
  "Snacks":{margin:.38,items:[["Potato Chips Large",150],["Salted Peanuts 200g",280],["Chocolate Bar",120],["Biscuits Family Pack",220]]},
  "Dairy & Bakery":{margin:.22,items:[["Fresh Milk 1L",210],["Yogurt 400g",160],["White Bread Loaf",130],["Cheese Slices 200g",450]]},
  "Grocery Staples":{margin:.14,items:[["Basmati Rice 5kg",1650],["Cooking Oil 3L",1450],["Atta Flour 10kg",1250],["Sugar 2kg",320]]},
  "Personal Care":{margin:.45,items:[["Shampoo 340ml",650],["Soap Pack of 3",330],["Toothpaste 150g",280],["Hand Wash 500ml",420]]},
  "Household":{margin:.28,items:[["Laundry Detergent 2kg",980],["Dishwash Liquid 750ml",350],["Floor Cleaner 1L",480],["Tissue Box Pack",260]]},
  "Electronics":{margin:.09,items:[["USB Cable",600],["Wireless Earbuds",3500],["LED Bulb 12W",450],["Power Bank 10000mAh",2800]]},
};
function rng(seed:number){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
export interface Tx{order_id:string;date:string;hour:number;branch:string;category:string;product:string;
  qty:number;unit_price:number;unit_cost:number;sales:number;profit:number;customer_id:string;payment:string;source:string}
const HOUR_W=[0,0,0,0,0,0,1,2,4,6,7,7,8,7,6,6,7,9,13,16,15,11,6,2]; // peak 18-20
export function generateSample():Tx[]{
  const r=rng(20261222),out:Tx[]=[];const cats=Object.keys(CATALOG);
  const branchMul=[1.25,1.1,0.95,0.8];
  const monthMul=[1.0,0.92,0.97,1.0,1.05,1.28,0.95,0.92,1.35,1.15,1.0,1.2]; // Jul..Jun: Dec holidays, Ramadan/Eid ~Mar, Eid ~Jun
  let order=0;
  for(let m=0;m<12;m++){
    const year=m<6?2025:2026,month=((6+m)%12)+1,days=new Date(Date.UTC(year,month,0)).getUTCDate();
    for(let d=1;d<=days;d++){
      const dow=new Date(Date.UTC(year,month-1,d)).getUTCDay();
      const date=`${year}-${String(month).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      for(let b=0;b<4;b++){
        const base=13*branchMul[b]*monthMul[m]*(dow===5||dow===6?1.35:dow===0?0.75:1);
        const orders=Math.max(3,Math.round(base*(0.75+r()*0.6)));
        for(let o=0;o<orders;o++){
          order++;const oid=`ORD-${order}`;
          const cust=`CUST-${1+Math.floor(Math.pow(r(),1.6)*4000)}`; // skew: loyal repeat buyers
          const pay=r()<0.55?"Cash":r()<0.7?"Card":"Mobile Wallet";
          let hw=r()*HOUR_W.reduce((a,c)=>a+c,0),hour=9;
          for(let h=0;h<24;h++){hw-=HOUR_W[h];if(hw<=0){hour=h;break;}}
          const lines=1+(r()<0.55?1:0)+(r()<0.25?1:0);
          for(let l=0;l<lines;l++){
            // summer (May-Aug) beverages up; winter staples up
            let cat=cats[Math.floor(r()*cats.length)];
            if((month>=5&&month<=8)&&r()<0.3)cat="Beverages";
            if((month===12||month===1)&&r()<0.2)cat="Grocery Staples";
            const [product,price]=CATALOG[cat].items[Math.floor(r()*4)];
            const qty=1+(r()<0.3?1:0)+(r()<0.08?2:0);
            const discount=r()<0.12?0.9:1; // promotions squeeze margin
            const up=Math.round(price*discount),uc=Math.round(price*(1-CATALOG[cat].margin));
            out.push({order_id:oid,date,hour,branch:BRANCHES[b],category:cat,product,qty,
              unit_price:up,unit_cost:uc,sales:up*qty,profit:(up-uc)*qty,customer_id:cust,payment:pay,source:"sample"});
          }
        }
      }
    }
  }
  return out;
}
