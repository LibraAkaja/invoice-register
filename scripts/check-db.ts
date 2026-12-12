import { db } from "../src/lib/db";
import { toCents, formatMoney } from "../src/lib/money";

console.log(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all());
console.log(toCents("1250.50"), toCents("0.10"), toCents("1.234"), toCents("abc"));
console.log(formatMoney(125050));
