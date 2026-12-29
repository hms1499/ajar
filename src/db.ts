import pg from 'pg'

export type Db = { query(text: string, params?: unknown[]): Promise<{ rows: any[] }> }

// One connection and no pool: the only user is a job that runs once an hour.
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
