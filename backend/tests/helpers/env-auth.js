// Imported FIRST by auth.test.js. ES module imports run in order, so this sets the test database
// before config.js is read. (Setting process.env in the test file itself is too late: imports are hoisted.)
import { setTestDb } from './test-uri.js'
setTestDb('smriti_test_auth')
