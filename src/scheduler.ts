// The endpoints that do work are only for our scheduler. Without a secret on the server they refuse everyone.
export function isScheduler(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  return Boolean(secret) && request.headers.get('authorization') === `Bearer ${secret}`
}
