// Rule-based assistant parser shared by UI and tests. No external AI service.
export type Screen="dashboard"|"explorer"|"branches"|"products"|"time"|"segments"|"reports"|"data";
export type Command=
 |{type:"help"}|{type:"confirm-yes"}|{type:"confirm-no"}|{type:"off-topic"}
 |{type:"navigate";screen:Screen}|{type:"filter-branch";branch:string}|{type:"filter-category";category:string}
 |{type:"filter-month";month:string}|{type:"clear-filters"}|{type:"top";what:"branch"|"product"|"category"}
 |{type:"profit"}|{type:"busy"}|{type:"compare";a:string;b:string}|{type:"drill";branch:string}
 |{type:"save-view";name:string}|{type:"export";format:"csv"|"xlsx"}|{type:"load-sample"}
 |{type:"segments"}|{type:"slow"}|{type:"sales"};
export const BRANCH_NAMES=["Karachi Clifton","Lahore Gulberg","Islamabad F-7","Faisalabad D-Ground"];
export const CATEGORY_NAMES=["Beverages","Snacks","Dairy & Bakery","Grocery Staples","Personal Care","Household","Electronics"];
const MONTHS:Record<string,string>={january:"01",february:"02",march:"03",april:"04",may:"05",june:"06",
  july:"07",august:"08",september:"09",october:"10",november:"11",december:"12",
  jan:"01",feb:"02",mar:"03",apr:"04",jun:"06",jul:"07",aug:"08",sep:"09",oct:"10",nov:"11",dec:"12"};
// Sample data runs Jul 2025 - Jun 2026; map a bare month name into that range.
export function monthKey(name:string,year?:string):string{
  const mm=MONTHS[name.toLowerCase()];if(!mm)return"";
  if(year)return`${year}-${mm}`;
  return`${+mm>=7?2025:2026}-${mm}`;}
const findMonths=(t:string)=>[...t.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b\s*(20\d{2})?/g)]
  .map(m=>monthKey(m[1],m[2]));
export function parseAssistantCommand(raw:string):Command{
  const t=" "+raw.toLowerCase().replace(/[?.!,]/g," ").replace(/\s+/g," ").trim()+" ";
  if(/^\s*(yes|yeah|confirm|do it|ok|okay|sure)\s*$/.test(t))return{type:"confirm-yes"};
  if(/^\s*(no|nope|cancel|stop|don't|do not)\s*$/.test(t))return{type:"confirm-no"};
  if(/\b(help|what can you do|examples)\b/.test(t))return{type:"help"};
  if(/\b(weather|joke|poem|song|movie|cricket|football|politics|recipe|homework|essay|translate|news)\b/.test(t))
    return{type:"off-topic"};
  const branch=BRANCH_NAMES.find(b=>t.includes(b.split(" ")[0].toLowerCase()));
  const category=CATEGORY_NAMES.find(c=>t.includes(c.toLowerCase().split(" ")[0])&&
    (c!=="Dairy & Bakery"||/dairy|bakery/.test(t))&&(c!=="Grocery Staples"||/grocery|staples/.test(t))&&
    (c!=="Personal Care"||/personal/.test(t)));
  if(/\b(export|download)\b/.test(t))return{type:"export",format:/excel|xlsx|spreadsheet/.test(t)?"xlsx":"csv"};
  if(/\b(load|reset|reload)\b.*\bsample\b|\bsample data\b/.test(t)&&/\b(load|reset|reload|restore)\b/.test(t))
    return{type:"load-sample"};
  const save=t.match(/\bsave (?:this )?view(?: as)? (.+)$/);
  if(save)return{type:"save-view",name:save[1].trim().slice(0,60)||"My view"};
  if(/\bsave\b.*\bview\b/.test(t))return{type:"save-view",name:"My view"};
  const months=findMonths(t);
  if(/\bcompare\b/.test(t)&&months.length>=2)return{type:"compare",a:months[0],b:months[1]};
  if(/\bcompare\b/.test(t))return{type:"navigate",screen:"reports"};
  if(/\b(busiest|busy|peak)\b.*\b(hour|time|day)/.test(t)||/\bbusy hours\b/.test(t))return{type:"busy"};
  if(/\b(slow|worst selling|least selling)\b/.test(t))return{type:"slow"};
  if(/\b(segment|repeat customer|loyal|champion|new customer)/.test(t))return{type:"segments"};
  if(/\b(best|top|highest|most profitable)\b.*\bbranch\b/.test(t)||/\bwhich branch\b/.test(t))return{type:"top",what:"branch"};
  if(/\b(best|top|highest|most profitable)\b.*\bproduct\b/.test(t)||/\bwhich product\b/.test(t))return{type:"top",what:"product"};
  if(/\b(best|top|highest|most profitable)\b.*\bcategor/.test(t)||/\bwhich category\b/.test(t))return{type:"top",what:"category"};
  if(/\b(profit|margin|earn)/.test(t))return{type:"profit"};
  if(/\b(clear|remove|reset)\b.*\bfilter/.test(t))return{type:"clear-filters"};
  if(branch&&/\b(drill|inside|breakdown|categories in|show)\b/.test(t)&&/\b(drill|inside|breakdown)\b/.test(t))
    return{type:"drill",branch};
  if(branch&&/\b(filter|only|show|for)\b/.test(t))return{type:"filter-branch",branch};
  if(category&&/\b(filter|only|show|for)\b/.test(t))return{type:"filter-category",category};
  if(months.length===1&&/\b(show|filter|only|for|in)\b/.test(t))return{type:"filter-month",month:months[0]};
  const nav:[RegExp,Screen][]=[[/\b(dashboard|overview|home)\b/,"dashboard"],
    [/\b(explorer|pivot|drill)/,"explorer"],[/\b(branch comparison|branches)\b/,"branches"],
    [/\b(products|categories)\b/,"products"],[/\b(time|heatmap|hours)\b/,"time"],
    [/\b(segments|customers)\b/,"segments"],[/\b(reports|saved views)\b/,"reports"],
    [/\b(data|upload)\b/,"data"]];
  if(/\b(open|go to|show|take me)\b/.test(t))for(const[re,s]of nav)if(re.test(t))return{type:"navigate",screen:s};
  if(/\b(sales|revenue|total|how much)\b/.test(t))return{type:"sales"};
  return{type:"off-topic"};
}
export const ASSISTANT_HELP=`I can do every task in this retail dashboard. Try: "Which branch is best?", "Top product by profit", "Show Beverages only", "Filter Lahore", "Show March 2026", "Compare June and July", "What are the busiest hours?", "Drill into Karachi", "Customer segments", "Slow movers", "Save view as March check", "Export Excel", "Clear filters", or "Open time patterns". I ask for confirmation before exporting or reloading sample data. Manual controls always work too.`;
