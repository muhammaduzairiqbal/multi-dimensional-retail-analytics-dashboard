import { openDb } from "./db.js";import { createApp } from "./app.js";import { seed } from "./service.js";
const db=openDb();seed(db);
const port=Number(process.env.PORT)||4000;
createApp(db).listen(port,()=>console.log(`RetailLens API on http://localhost:${port}`));
