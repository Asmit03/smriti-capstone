// Points a test file at its own database on the same Atlas cluster as MONGO_URI (from backend/.env),
// for example .../smriti -> .../smriti_test_auth. Must run before config.js is imported.
export function setTestDb(dbName) {
  const base = process.env.MONGO_URI
  if (!base) {
    throw new Error('MONGO_URI is not set. Create backend/.env first (see backend/README.md, "Database setup").')
  }
  const u = new URL(base)
  u.pathname = `/${dbName}`
  process.env.MONGO_URI = u.toString()
}
