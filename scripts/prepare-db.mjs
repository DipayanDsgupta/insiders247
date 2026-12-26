import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sqliteSchema = path.join(root, "prisma", "schema.prisma");
const postgresSchema = path.join(root, "prisma", "schema.postgres.prisma");
const dbUrl = (process.env.DATABASE_URL || "").trim();
const isPostgres =
  dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://");

if (isPostgres && fs.existsSync(postgresSchema)) {
  const pgContent = fs.readFileSync(postgresSchema, "utf8");
  const curContent = fs.existsSync(sqliteSchema)
    ? fs.readFileSync(sqliteSchema, "utf8")
    : "";
  if (pgContent !== curContent) {
    fs.copyFileSync(postgresSchema, sqliteSchema);
    console.log("[prepare-db] Activated PostgreSQL Prisma schema.");
  }
} else {
  console.log("[prepare-db] Using SQLite Prisma schema for local environment.");
}
