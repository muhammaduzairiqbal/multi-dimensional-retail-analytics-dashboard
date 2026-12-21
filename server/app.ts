import express from "express";import path from "node:path";import fs from "node:fs";
import { z } from "zod";import type { DB } from "./db.js";import * as S from "./service.js";
import * as XLSX from "xlsx";
const wrap=(fn:(req:any,res:any)=>any)=>(req:any,res:any)=>{try{const r=fn(req,res);
  if(r?.catch)r.catch((e:any)=>res.status(400).json({error:e.message}));}
  catch(e:any){res.status(400).json({error:e.message||"Something went wrong"});}};
const F=(q:any)=>S.validateFilters({from:q.from||undefined,to:q.to||undefined,
  branch:q.branch||undefined,category:q.category||undefined});
export function createApp(db:DB){
  const app=express();app.use(express.json({limit:"12mb"}));
  app.get("/api/health",(_req,res)=>res.json({ok:true,app:"retail-analytics"}));
  app.get("/api/meta",wrap((_req,res)=>res.json(S.meta(db))));
  app.get("/api/overview",wrap((req,res)=>res.json(S.overview(db,F(req.query)))));
  app.get("/api/explorer",wrap((req,res)=>res.json(S.explorer(db,F(req.query),
    String(req.query.dim1||"branch"),String(req.query.dim2||"month")))));
  app.get("/api/drill",wrap((req,res)=>res.json(S.drill(db,F(req.query),
    req.query.branch?String(req.query.branch):undefined,
    req.query.category?String(req.query.category):undefined))));
  app.get("/api/branches",wrap((req,res)=>res.json(S.branches(db,F(req.query)))));
  app.get("/api/products",wrap((req,res)=>res.json(S.products(db,F(req.query)))));
  app.get("/api/time",wrap((req,res)=>res.json(S.timePatterns(db,F(req.query)))));
  app.get("/api/segments",wrap((req,res)=>res.json(S.segments(db,F(req.query)))));
  app.get("/api/compare",wrap((req,res)=>res.json(S.compareMonths(db,
    String(req.query.a||""),String(req.query.b||""),F(req.query)))));
  app.get("/api/export",wrap((req,res)=>{
    const rows=S.exportRows(db,F(req.query));const format=String(req.query.format||"csv");
    if(format==="xlsx"){const ws=XLSX.utils.json_to_sheet(rows);const wb=XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb,ws,"Retail summary");
      const buf=XLSX.write(wb,{type:"buffer",bookType:"xlsx"});
      res.setHeader("Content-Type","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition",'attachment; filename="retail-summary.xlsx"');return res.send(buf);}
    const head=Object.keys(rows[0]||{Month:""});const esc=(v:any)=>`"${String(v??"").replace(/"/g,'""')}"`;
    const csv=[head.join(","),...rows.map(r=>head.map(h=>esc(r[h])).join(","))].join("\n");
    res.setHeader("Content-Type","text/csv");
    res.setHeader("Content-Disposition",'attachment; filename="retail-summary.csv"');res.send(csv);}));
  app.get("/api/views",wrap((_req,res)=>res.json(db.prepare(
    "SELECT * FROM saved_views ORDER BY id DESC").all())));
  app.post("/api/views",wrap((req,res)=>{
    const v=z.object({name:z.string().trim().min(1).max(60),screen:z.string().max(30),
      filters:z.record(z.string().max(80))}).parse(req.body);
    const id=db.prepare("INSERT INTO saved_views(name,screen,filters,created_at) VALUES(?,?,?,?)")
      .run(v.name,v.screen,JSON.stringify(v.filters),new Date().toISOString()).lastInsertRowid;
    res.json({id,...v});}));
  app.delete("/api/views/:id",wrap((req,res)=>{
    db.prepare("DELETE FROM saved_views WHERE id=?").run(Number(req.params.id));res.json({ok:true});}));
  app.post("/api/sample/load",wrap((_req,res)=>res.json(S.seed(db,true))));
  app.get("/api/data/summary",wrap((_req,res)=>res.json({...S.meta(db),
    bySource:db.prepare("SELECT source,COUNT(*) lines FROM transactions GROUP BY source").all(),
    uploads:db.prepare("SELECT * FROM uploads ORDER BY id DESC LIMIT 10").all()})));
  app.post("/api/upload/preview",wrap((req,res)=>{
    const{filename,contentBase64}=z.object({filename:z.string().min(1).max(160),
      contentBase64:z.string().min(1)}).parse(req.body);
    const buf=Buffer.from(contentBase64,"base64");
    const max=(Number(process.env.MAX_UPLOAD_MB)||5)*1024*1024;
    if(buf.length>max)throw new Error(`File too large. Maximum ${max/1024/1024} MB.`);
    if(!/\.(csv|xlsx|xls|json)$/i.test(filename))throw new Error("Please upload a CSV, Excel or JSON file.");
    res.json(S.uploadPreview(filename,buf));}));
  app.post("/api/upload/confirm",wrap((req,res)=>{
    const{filename,rows,mapping}=z.object({filename:z.string().max(160),
      rows:z.array(z.record(z.unknown())).min(1).max(5000),
      mapping:z.record(z.string())}).parse(req.body);
    res.json(S.confirmUpload(db,filename,rows,mapping));}));
  const dist=path.resolve("dist");
  if(fs.existsSync(dist)){app.use(express.static(dist));
    app.get("*",(req,res)=>{if(req.path.startsWith("/api/"))return res.status(404).json({error:"Not found"});
      res.sendFile(path.join(dist,"index.html"));});}
  return app;
}
