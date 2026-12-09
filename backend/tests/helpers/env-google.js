// Same idea as env-auth.js, with a separate database so test files can run in parallel.
import { setTestDb } from './test-uri.js'
setTestDb('smriti_test_google')
