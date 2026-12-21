import { openDb } from "./db.js";import { seed } from "./service.js";
console.log(seed(openDb(),true));
