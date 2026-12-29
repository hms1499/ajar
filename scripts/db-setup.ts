// Creates the tables of db/schema.sql in the database of DATABASE_URL. Running it again changes nothing.
import { readFileSync } from 'node:fs'
import { withDb } from '../src/db.ts'

await withDb(async db => {
  await db.query(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))
  const { rows } = await db.query(`select table_name from information_schema.tables where table_schema = 'public' order by 1`)
  console.log('Tables:', rows.map(r => r.table_name).join(', '))
})
