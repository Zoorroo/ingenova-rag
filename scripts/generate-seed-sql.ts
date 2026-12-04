import { writeFileSync } from "node:fs";
import { renderSeedSql } from "../src/lib/data/seed-sql";
import { createMemoryState } from "../src/lib/data/state";

const sql = renderSeedSql(createMemoryState());
writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql);
console.log(`Wrote supabase/seed.sql (${sql.length} bytes)`);
