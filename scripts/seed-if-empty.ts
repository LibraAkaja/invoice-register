import { db } from "../src/lib/db";

(async () => {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (n === 0) {
    console.log("Empty database: loading demo data...");
    await import("./seed");
  } else {
    console.log("Database already has data, skipping seed.");
  }
})();