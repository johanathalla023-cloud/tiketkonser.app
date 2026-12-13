import "../env.js";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pool } from "../db.js";

const migrationsDirectory = fileURLToPath(new URL("../../migrations/", import.meta.url));

try {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const [appliedRows] = await pool.execute("SELECT name FROM schema_migrations");
  const applied = new Set((appliedRows as Array<{ name: string }>).map((row) => row.name));
  const files = (await readdir(migrationsDirectory)).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(new URL(`../../migrations/${file}`, import.meta.url), "utf8");
    const connection = await pool.getConnection();
    try {
      for (const statement of sql
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)) {
        await connection.query(statement);
      }
      await connection.execute("INSERT INTO schema_migrations (name) VALUES (?)", [file]);
      console.log(`Applied migration: ${file}`);
    } finally {
      connection.release();
    }
  }
  console.log("Database migrations are up to date.");
} finally {
  await pool.end();
}
