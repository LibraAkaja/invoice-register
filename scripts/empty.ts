import { db } from "../src/lib/db";

db.exec("DELETE FROM payments; DELETE FROM invoices; DELETE FROM customers;");
db.exec("DELETE FROM sqlite_sequence WHERE name IN ('payments', 'invoices', 'customers');");
console.log("Emptied invoices, payments and customers (users kept).");
