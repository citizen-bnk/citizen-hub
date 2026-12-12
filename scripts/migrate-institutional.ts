import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { DEFAULT_LICENSING_POSITIONS } from "../lib/licensing-catalog";

async function main(){
 // Production-only, additive institutional migrations. They never connect to the banking ledger.
 if (!process.env.VERCEL) {
  console.log("[hub-migrate] Skipped: local builds do not alter database schema.");
  return;
 }
 const connectionString = process.env.DATABASE_URL;
 if (!connectionString) throw new Error("[hub-migrate] DATABASE_URL is required for the Hub production build.");
 const sql = neon(connectionString);

 const targetRows = await sql.query(`
  SELECT current_database() AS database_name,
    to_regclass('public.hub_people') IS NOT NULL AS has_people,
    to_regclass('public.hub_settings') IS NOT NULL AS has_settings
 `) as unknown as { database_name: string; has_people: boolean; has_settings: boolean }[];
 const target=targetRows[0];
 if (!target?.has_people || !target?.has_settings) {
  throw new Error("[hub-migrate] The configured database is not the prepared institutional Hub database; no changes applied.");
 }
 console.log(`[hub-migrate] Applying additive Hub migrations to ${target.database_name}.`);

 await sql.query(`CREATE TABLE IF NOT EXISTS hub_schema_migrations (
  name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
)`);

 const directory = join(process.cwd(), "db", "migrations");
 const names = (await readdir(directory)).filter(name => /^\d{3}_[a-z_]+\.sql$/.test(name)).sort();
 for (const name of names) {
  const contents = (await readFile(join(directory, name), "utf8")).replace(/\r\n/g, "\n");
  const checksum = createHash("sha256").update(contents).digest("hex");
  const existing = await sql.query("SELECT checksum FROM hub_schema_migrations WHERE name=$1", [name]) as unknown as {checksum:string}[];
  if (existing[0]) {
    if (existing[0].checksum !== checksum) throw new Error(`[hub-migrate] Installed migration checksum differs: ${name}`);
    continue;
  }
  for (const statement of contents.split(";").map(part => part.trim()).filter(Boolean)) await sql.query(statement);
  await sql.query("INSERT INTO hub_schema_migrations(name,checksum) VALUES($1,$2)", [name, checksum]);
  console.log(`[hub-migrate] Applied ${name}.`);
 }

 for (const scope of ["live", "demonstration"] as const) {
  await sql.query(`INSERT INTO hub_licensing_positions
    (scope,code,title,position_group,reports_to,functional_reports_to,slots,phase,independent_required,cbl_review_required,source_reference)
    SELECT $1,p.code,p.title,p.position_group,p.reports_to,p.functional_reports_to,p.slots,p.phase,p.independent_required,p.cbl_review_required,p.source_reference
    FROM jsonb_to_recordset($2::jsonb) AS p(
      code text,title text,position_group text,reports_to text,functional_reports_to text,slots smallint,phase text,
      independent_required boolean,cbl_review_required boolean,source_reference text)
    ON CONFLICT(scope,code) DO NOTHING`, [scope, JSON.stringify(DEFAULT_LICENSING_POSITIONS)]);
 }
 console.log(`[hub-migrate] Draft catalogue ready: ${DEFAULT_LICENSING_POSITIONS.length} positions per scope; existing administrator edits preserved.`);
}
main().catch(error=>{console.error("[hub-migrate] Migration failed:",error instanceof Error?error.message:"Unknown error");process.exitCode=1;});
