import pg from 'pg'

export type Db = { query(text: string, params?: unknown[]): Promise<{ rows: any[] }> }

// shortcut: one new connection each time. Use a pool when many people write to the bot at once.
export async function withDb<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set.')
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 })
  // Without a listener, a connection that drops between two queries would end the whole process.
  client.on('error', error => console.error('The database connection was lost.', error))
  try {
    await client.connect()
    return await work(client)
  } finally {
    await client.end()
  }
}

// All of it or nothing, also when `work` talks to another service in between.
export async function transaction<T>(db: Db, work: () => Promise<T>): Promise<T> {
  await db.query('begin')
  try {
    const result = await work()
    await db.query('commit')
    return result
  } catch (error) {
    await db.query('rollback')
    throw error
  }
}
