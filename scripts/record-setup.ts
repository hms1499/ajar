// Creates the bucket of the record on Hippius, and locks every version that is written to it for this many days.
// Usage: npm run record:setup -- 365
// A locked version can never be deleted early, so try it first with 1 day and another HIPPIUS_BUCKET.
import { call } from '../src/record.ts'

const days = Number(process.argv[2])
if (!Number.isInteger(days) || days < 1 || days > 3650) throw new Error('Say for how many days, from 1 to 3650.')

await call('PUT', '', undefined, { 'x-amz-bucket-object-lock-enabled': 'true' }).catch(error => {
  if (!String(error).includes('409')) throw error // the bucket is there already
})
await call('PUT', '?object-lock', `<ObjectLockConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><ObjectLockEnabled>Enabled</ObjectLockEnabled><Rule><DefaultRetention><Mode>COMPLIANCE</Mode><Days>${days}</Days></DefaultRetention></Rule></ObjectLockConfiguration>`)
console.log(process.env.HIPPIUS_BUCKET, await (await call('GET', '?object-lock')).text())
