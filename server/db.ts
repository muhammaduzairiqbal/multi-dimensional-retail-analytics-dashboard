import Database from "better-sqlite3";import fs from "node:fs";import path from "node:path";
export type DB=InstanceType<typeof Database>;
export function openDb(file=process.env.DATABASE_PATH||"./data/retail.db"):DB{
  if(file!==":memory:")fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});
  const db=new Database(file);db.pragma("journal_mode=WAL");
  db.exec(`CREATE TABLE IF NOT EXISTS transactions(
    id INTEGER PRIMARY KEY, order_id TEXT NOT NULL, date TEXT NOT NULL, hour INTEGER NOT NULL,
    branch TEXT NOT NULL, category TEXT NOT NULL, product TEXT NOT NULL,
    qty INTEGER NOT NULL, unit_price REAL NOT NULL, unit_cost REAL NOT NULL,
    sales REAL NOT NULL, profit REAL NOT NULL, customer_id TEXT NOT NULL, payment TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'sample');
    CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date);
    CREATE INDEX IF NOT EXISTS idx_tx_branch ON transactions(branch);
    CREATE INDEX IF NOT EXISTS idx_tx_cat ON transactions(category);
    CREATE TABLE IF NOT EXISTS saved_views(id INTEGER PRIMARY KEY,name TEXT NOT NULL,screen TEXT NOT NULL,
      filters TEXT NOT NULL,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS uploads(id INTEGER PRIMARY KEY,filename TEXT NOT NULL,rows INTEGER NOT NULL,created_at TEXT NOT NULL);`);
  return db;
}
