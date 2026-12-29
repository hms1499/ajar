import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import type { Db } from '../src/db.ts'

// A real PostgreSQL inside the test process, so the SQL is tested and no test touches the live database.
export async function testDb(): Promise<Db> {
  const db = new PGlite()
  await db.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))
  return db
}
