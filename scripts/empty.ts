import { db } from "../src/lib/db";

db.exec("DELETE FROM payments; DELETE FROM invoices;");
db.exec("DELETE FROM sqlite_sequence WHERE name IN ('payments','invoices');");
console.log("Emptied invoices and payments (users and customers kept).");