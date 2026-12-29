import { afterEach, expect, test, vi } from 'vitest'
import { withDb } from '../src/db.ts'

afterEach(() => { vi.unstubAllEnvs() })

test('says which setting is missing', async () => {
  vi.stubEnv('DATABASE_URL', '')
  await expect(withDb(async () => 1)).rejects.toThrow('DATABASE_URL is not set.')
})

test('fails, and does not hang, when the database cannot be reached', async () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://user:secret@127.0.0.1:1/none')
  const error = await withDb(async () => 1).catch(e => e)
  expect(error.code).toBe('ECONNREFUSED')
  expect(String(error)).not.toContain('secret')
})
